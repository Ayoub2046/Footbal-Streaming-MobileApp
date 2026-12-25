import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import {
  AuthenticatedUser,
  PaymentRecord,
  PaymentStatus,
} from '../common/types';
import { DataStoreService } from '../database/data-store.service';
import { EvcProviderAdapter } from './evc-provider.adapter';
import {
  EvcWebhookDto,
  InitiateEvcPaymentDto,
  UpdateEvcMerchantSettingsDto,
} from './payments.dto';

@Injectable()
export class PaymentsService {
  constructor(
    private readonly store: DataStoreService,
    private readonly evcAdapter: EvcProviderAdapter,
    private readonly audit: AuditService
  ) {}

  private normalizeSomaliPhone(phone: string): string {
    const digits = phone.replace(/[^0-9]/g, '');
    if (digits.startsWith('252')) return digits;
    return `252${digits}`;
  }

  private recordEvent(params: {
    paymentId: string;
    eventType: string;
    previousStatus: PaymentStatus | null;
    newStatus: PaymentStatus;
    providerPayload?: Record<string, unknown>;
    signatureVerified?: boolean;
  }) {
    this.store.paymentEvents.unshift({
      id: `pe_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      paymentId: params.paymentId,
      eventType: params.eventType,
      previousStatus: params.previousStatus,
      newStatus: params.newStatus,
      providerPayload: params.providerPayload ?? {},
      signatureVerified: params.signatureVerified ?? false,
      createdAt: new Date().toISOString(),
    });
  }

  getCheckoutConfig() {
    const merchant = this.store.paymentSettings;
    return {
      provider: 'hormuud_evc_plus',
      isTestMode: this.evcAdapter.isTestMode,
      modeBanner: this.evcAdapter.isTestMode
        ? 'TEST MODE — Simulated Hormuud EVC Plus checkout awaiting official merchant credentials'
        : 'LIVE — Hormuud EVC Plus Merchant Gateway',
      merchant: {
        businessName: merchant.merchantBusinessName,
        receivingNumber: merchant.merchantReceivingNumber,
        currency: merchant.currency,
        status: merchant.merchantStatus,
        apiIntegrationStatus: merchant.apiIntegrationStatus,
      },
      plans: this.store.subscriptionPlans.filter((p) => p.isActive),
    };
  }

  async initiateEvcPayment(
    user: AuthenticatedUser,
    dto: InitiateEvcPaymentDto,
    ip?: string
  ) {
    if (process.env.NODE_ENV === 'production' && dto.testScenario) {
      throw new BadRequestException(
        'Test payment scenarios are forbidden in production.'
      );
    }

    const merchant = this.store.paymentSettings;
    if (merchant.merchantStatus !== 'active') {
      throw new ServiceUnavailableException(
        'EVC Plus merchant checkout is temporarily paused by administrator.'
      );
    }

    // 1. Idempotency check (duplicate request protection)
    const existingByKey = this.store.payments.find(
      (p) => p.idempotencyKey === dto.idempotencyKey
    );
    if (existingByKey) {
      if (existingByKey.profileId !== user.id) {
        throw new ForbiddenException('Idempotency key belongs to another account.');
      }
      return {
        duplicatePrevented: true,
        payment: existingByKey,
        authorizationPrompt:
          'Duplicate payment prevented using idempotency key. Returning existing transaction.',
      };
    }

    // 2. Authoritative plan lookup (never trust client-supplied price)
    const plan = this.store.subscriptionPlans.find(
      (p) => p.code === dto.planCode && p.isActive
    );
    if (!plan || plan.priceCents <= 0) {
      throw new BadRequestException(`Invalid paid subscription plan "${dto.planCode}".`);
    }

    const normalizedPhone = this.normalizeSomaliPhone(dto.payerPhone);

    // 3. Guard against duplicate rapid pending transaction for same user + plan within 60 seconds
    const recentPending = this.store.payments.find(
      (p) =>
        p.profileId === user.id &&
        p.planCode === dto.planCode &&
        p.status === 'PENDING' &&
        Date.now() - Date.parse(p.createdAt) < 60_000
    );
    if (recentPending) {
      return {
        duplicatePrevented: true,
        payment: recentPending,
        authorizationPrompt:
          'A pending EVC Plus transaction for this plan is already awaiting authorization.',
      };
    }

    const now = Date.now();
    const referenceId = `EVC-${new Date(now).toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(
      10000 + Math.random() * 90000
    )}`;

    // 4. Create transaction record in CREATED state with immutable merchant snapshot
    const payment: PaymentRecord = {
      id: `pay_${now}_${Math.random().toString(36).slice(2, 6)}`,
      profileId: user.id,
      planCode: dto.planCode,
      referenceId,
      idempotencyKey: dto.idempotencyKey,
      provider: 'hormuud_evc_plus',
      payerPhone: normalizedPhone,
      providerTransactionId: null,
      amountCents: plan.priceCents,
      currency: merchant.currency,
      status: 'CREATED',
      merchantBusinessNameSnapshot: merchant.merchantBusinessName,
      merchantReceivingNumberSnapshot: merchant.merchantReceivingNumber,
      merchantIdSnapshot: merchant.merchantId,
      isTestMode: this.evcAdapter.isTestMode,
      failureReason: null,
      expiresAt: new Date(now + 15 * 60_000).toISOString(), // 15-minute checkout TTL
      verifiedAt: null,
      createdAt: new Date(now).toISOString(),
    };

    this.store.payments.unshift(payment);
    this.recordEvent({
      paymentId: payment.id,
      eventType: 'payment.created',
      previousStatus: null,
      newStatus: 'CREATED',
      providerPayload: { planCode: dto.planCode, amountCents: plan.priceCents },
    });

    // 5. Call Hormuud EVC Plus Provider Adapter
    const adapterRes = await this.evcAdapter.initiatePayment({
      referenceId: payment.referenceId,
      payerPhone: normalizedPhone,
      amountCents: payment.amountCents,
      currency: payment.currency,
      merchantId: payment.merchantIdSnapshot,
      merchantBusinessName: payment.merchantBusinessNameSnapshot,
      merchantReceivingNumber: payment.merchantReceivingNumberSnapshot,
      description: `SomStream ${plan.name}`,
      testScenario: dto.testScenario,
    });

    const prevStatus = payment.status;
    payment.providerTransactionId = adapterRes.providerTransactionId;
    payment.status = adapterRes.status;
    payment.failureReason = adapterRes.failureReason ?? null;

    this.recordEvent({
      paymentId: payment.id,
      eventType: 'evc.initiate.response',
      previousStatus: prevStatus,
      newStatus: payment.status,
      providerPayload: {
        providerTransactionId: adapterRes.providerTransactionId,
        isTestMode: adapterRes.isTestMode,
        failureReason: adapterRes.failureReason ?? null,
      },
    });

    // If TEST MODE explicit 'success' scenario was requested (non-production ONLY),
    // simulate verified provider confirmation cleanly through our server verification routine.
    if (
      this.evcAdapter.isTestMode &&
      process.env.NODE_ENV !== 'production' &&
      dto.testScenario === 'success' &&
      payment.providerTransactionId
    ) {
      await this.finalizeVerifiedSuccess(payment, true, {
        testModeSimulatedConfirmation: true,
      });
    }

    await this.audit.log({
      actor: user,
      action: 'payments.evc.initiate',
      resourceType: 'payment',
      resourceId: payment.id,
      metadata: {
        referenceId: payment.referenceId,
        planCode: payment.planCode,
        amountCents: payment.amountCents,
        status: payment.status,
        isTestMode: payment.isTestMode,
      },
      ipAddress: ip ?? null,
    });

    return {
      duplicatePrevented: false,
      isTestMode: payment.isTestMode,
      payment,
      authorizationPrompt: adapterRes.authorizationPrompt,
    };
  }

  private async finalizeVerifiedSuccess(
    payment: PaymentRecord,
    signatureVerified: boolean,
    providerPayload: Record<string, unknown>
  ) {
    if (payment.status === 'SUCCESS') {
      // Idempotent guard: never activate subscription twice for the same payment
      return { alreadyActivated: true };
    }

    const prev = payment.status;
    payment.status = 'SUCCESS';
    payment.verifiedAt = new Date().toISOString();
    payment.failureReason = null;

    this.recordEvent({
      paymentId: payment.id,
      eventType: 'payment.verified_success',
      previousStatus: prev,
      newStatus: 'SUCCESS',
      providerPayload,
      signatureVerified,
    });

    const subscription = this.store.activateSubscriptionForPayment(
      payment.profileId,
      payment.planCode
    );

    return { alreadyActivated: false, subscription };
  }

  /**
   * Handles signed Hormuud EVC Plus asynchronous callback/webhook.
   * Rejects forged signatures, mismatched amounts, mismatched merchants, and expired orders.
   */
  async handleEvcWebhook(
    dto: EvcWebhookDto,
    rawBody: string,
    signatureHeader?: string,
    ip?: string
  ) {
    const signatureOk = this.evcAdapter.verifyWebhookSignature(
      rawBody,
      signatureHeader
    );
    if (!signatureOk) {
      await this.audit.log({
        action: 'payments.evc.webhook_forged_rejected',
        resourceType: 'payment',
        resourceId: dto.referenceId,
        metadata: { reason: 'INVALID_HMAC_SIGNATURE' },
        ipAddress: ip ?? null,
      });
      throw new UnauthorizedException('Invalid EVC Plus webhook signature.');
    }

    const payment = this.store.payments.find(
      (p) => p.referenceId === dto.referenceId
    );
    if (!payment) {
      throw new NotFoundException(`Transaction "${dto.referenceId}" not found.`);
    }

    // Verify amount and currency integrity
    if (
      dto.amountCents !== payment.amountCents ||
      dto.currency.toUpperCase() !== payment.currency.toUpperCase()
    ) {
      await this.audit.log({
        action: 'payments.evc.webhook_amount_mismatch',
        resourceType: 'payment',
        resourceId: payment.id,
        metadata: {
          expectedAmount: payment.amountCents,
          receivedAmount: dto.amountCents,
          expectedCurrency: payment.currency,
          receivedCurrency: dto.currency,
        },
        ipAddress: ip ?? null,
      });
      throw new BadRequestException(
        'Webhook payment amount or currency does not match original order.'
      );
    }

    // Verify merchant snapshot integrity
    if (
      dto.merchantId !== payment.merchantIdSnapshot ||
      dto.merchantReceivingNumber !== payment.merchantReceivingNumberSnapshot
    ) {
      await this.audit.log({
        action: 'payments.evc.webhook_merchant_mismatch',
        resourceType: 'payment',
        resourceId: payment.id,
        metadata: {
          expectedMerchantId: payment.merchantIdSnapshot,
          receivedMerchantId: dto.merchantId,
        },
        ipAddress: ip ?? null,
      });
      throw new BadRequestException(
        'Webhook merchant identity does not match transaction merchant snapshot.'
      );
    }

    // Reject late success on expired transaction (flag for manual reconciliation)
    if (
      dto.status === 'SUCCESS' &&
      payment.status !== 'SUCCESS' &&
      Date.parse(payment.expiresAt) < Date.now()
    ) {
      const prev = payment.status;
      payment.status = 'EXPIRED';
      payment.failureReason = 'CALLBACK_RECEIVED_AFTER_EXPIRATION';
      this.recordEvent({
        paymentId: payment.id,
        eventType: 'evc.webhook.expired_late_callback',
        previousStatus: prev,
        newStatus: 'EXPIRED',
        providerPayload: { ...dto },
        signatureVerified: true,
      });
      throw new BadRequestException(
        'Transaction has expired and cannot auto-activate subscription.'
      );
    }

    if (dto.status === 'SUCCESS') {
      payment.providerTransactionId = dto.providerTransactionId;
      const res = await this.finalizeVerifiedSuccess(payment, true, { ...dto });
      await this.audit.log({
        action: 'payments.evc.webhook_verified_success',
        resourceType: 'payment',
        resourceId: payment.id,
        metadata: {
          referenceId: payment.referenceId,
          alreadyActivated: res.alreadyActivated,
        },
        ipAddress: ip ?? null,
      });
      return { received: true, status: payment.status, alreadyActivated: res.alreadyActivated };
    }

    // Non-success state transition (FAILED, CANCELLED, EXPIRED, REFUNDED, PENDING)
    const prev = payment.status;
    if (prev !== 'SUCCESS' || dto.status === 'REFUNDED') {
      payment.status = dto.status;
      payment.failureReason = dto.failureReason ?? payment.failureReason;
      this.recordEvent({
        paymentId: payment.id,
        eventType: 'evc.webhook.status_update',
        previousStatus: prev,
        newStatus: dto.status,
        providerPayload: { ...dto },
        signatureVerified: true,
      });
    }

    return { received: true, status: payment.status };
  }

  getPaymentStatusForUser(user: AuthenticatedUser, referenceId: string) {
    const payment = this.store.payments.find((p) => p.referenceId === referenceId);
    if (!payment) {
      throw new NotFoundException(`Transaction "${referenceId}" not found.`);
    }
    // Strict IDOR prevention: customers can only read their own payments
    const isAdmin =
      user.role === 'super_admin' ||
      user.role === 'admin' ||
      user.role === 'support_agent';
    if (!isAdmin && payment.profileId !== user.id) {
      throw new ForbiddenException('You do not have permission to view this payment.');
    }

    // Expire stale pending payments on read
    if (payment.status === 'PENDING' && Date.parse(payment.expiresAt) < Date.now()) {
      payment.status = 'EXPIRED';
      payment.failureReason = 'CHECKOUT_WINDOW_EXPIRED';
      this.recordEvent({
        paymentId: payment.id,
        eventType: 'payment.auto_expired',
        previousStatus: 'PENDING',
        newStatus: 'EXPIRED',
      });
    }

    return {
      payment,
      events: this.store.paymentEvents.filter((e) => e.paymentId === payment.id),
    };
  }

  listUserPayments(user: AuthenticatedUser) {
    const items = this.store.payments.filter((p) => p.profileId === user.id);
    return { total: items.length, items };
  }

  listAllPaymentsAdmin() {
    return {
      total: this.store.payments.length,
      items: this.store.payments.map((p) => {
        const owner = this.store.profiles.find((u) => u.id === p.profileId);
        return {
          ...p,
          userName: owner?.fullName ?? 'Unknown',
          userEmail: owner?.email ?? 'unknown',
        };
      }),
    };
  }

  async reconcilePayment(admin: AuthenticatedUser, paymentId: string, ip?: string) {
    const payment = this.store.payments.find(
      (p) => p.id === paymentId || p.referenceId === paymentId
    );
    if (!payment) {
      throw new NotFoundException(`Payment "${paymentId}" not found.`);
    }

    if (payment.status === 'PENDING' && Date.parse(payment.expiresAt) < Date.now()) {
      payment.status = 'EXPIRED';
      payment.failureReason = 'EXPIRED_DURING_RECONCILIATION';
      this.recordEvent({
        paymentId: payment.id,
        eventType: 'admin.reconcile.expired',
        previousStatus: 'PENDING',
        newStatus: 'EXPIRED',
      });
    } else if (payment.providerTransactionId && payment.status === 'PENDING') {
      await this.evcAdapter.queryStatus(
        payment.providerTransactionId,
        payment.amountCents,
        payment.currency
      );
    }

    await this.audit.log({
      actor: admin,
      action: 'admin.payments.reconcile',
      resourceType: 'payment',
      resourceId: payment.id,
      metadata: { status: payment.status },
      ipAddress: ip ?? null,
    });

    return {
      reconciled: true,
      payment,
      events: this.store.paymentEvents.filter((e) => e.paymentId === payment.id),
    };
  }

  getMerchantSettings() {
    return {
      ...this.store.paymentSettings,
      credentialsConfigured: this.evcAdapter.isProductionConfigured,
      isTestMode: this.evcAdapter.isTestMode,
      envRequirements: [
        'EVC_API_BASE_URL',
        'EVC_API_KEY',
        'EVC_MERCHANT_ID',
        'EVC_MERCHANT_NUMBER',
        'EVC_WEBHOOK_SECRET',
      ],
    };
  }

  async updateMerchantSettings(
    admin: AuthenticatedUser,
    dto: UpdateEvcMerchantSettingsDto,
    ip?: string
  ) {
    const previous = { ...this.store.paymentSettings };
    const cleanPatch = Object.fromEntries(
      Object.entries(dto).filter(([, v]) => v !== undefined)
    ) as Partial<UpdateEvcMerchantSettingsDto>;

    this.store.paymentSettings = {
      ...this.store.paymentSettings,
      ...cleanPatch,
      updatedBy: admin.id,
      updatedAt: new Date().toISOString(),
    };

    // Historical transactions preserve their original merchant snapshots untouched.
    await this.audit.log({
      actor: admin,
      action: 'admin.payment_settings.update',
      resourceType: 'payment_settings',
      resourceId: 'hormuud_evc_plus',
      metadata: {
        previousMerchantNumber: previous.merchantReceivingNumber,
        newMerchantNumber: this.store.paymentSettings.merchantReceivingNumber,
        previousStatus: previous.merchantStatus,
        newStatus: this.store.paymentSettings.merchantStatus,
      },
      ipAddress: ip ?? null,
    });

    return this.getMerchantSettings();
  }
}
