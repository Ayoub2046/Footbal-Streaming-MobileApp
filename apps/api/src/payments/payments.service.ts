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
import { SupabaseRepositoryService } from '../database/supabase-repository.service';
import { EvcProviderAdapter } from './evc-provider.adapter';
import {
  EvcWebhookDto,
  InitiateEvcPaymentDto,
  UpdateEvcMerchantSettingsDto,
} from './payments.dto';

@Injectable()
export class PaymentsService {
  constructor(
    private readonly repo: SupabaseRepositoryService,
    private readonly evcAdapter: EvcProviderAdapter,
    private readonly audit: AuditService
  ) {}

  private normalizeSomaliPhone(phone: string): string {
    const digits = phone.replace(/[^0-9]/g, '');
    if (digits.startsWith('252')) return digits;
    return `252${digits}`;
  }

  async getCheckoutConfig() {
    const [merchant, plans] = await Promise.all([
      this.repo.getPaymentSettings(),
      this.repo.listSubscriptionPlans(true),
    ]);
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
      plans,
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

    const merchant = await this.repo.getPaymentSettings();
    if (merchant.merchantStatus !== 'active') {
      throw new ServiceUnavailableException(
        'EVC Plus merchant checkout is temporarily paused by administrator.'
      );
    }

    // 1. Idempotency check (duplicate request protection)
    const existingByKey = await this.repo.findPaymentByIdempotencyKey(dto.idempotencyKey);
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

    // 2. Authoritative plan lookup from Supabase (never trust client-supplied price)
    const plan = await this.repo.getPlanByCode(dto.planCode);
    if (!plan || !plan.isActive || plan.priceCents <= 0) {
      throw new BadRequestException(`Invalid paid subscription plan "${dto.planCode}".`);
    }

    const normalizedPhone = this.normalizeSomaliPhone(dto.payerPhone);

    // 3. Guard against duplicate rapid pending transaction for same user + plan within 60 seconds
    const recentPending = await this.repo.findRecentPendingPayment(user.id, dto.planCode);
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

    // 4. Create transaction record in Supabase with immutable merchant snapshot
    let payment = await this.repo.createPayment({
      profileId: user.id,
      planId: plan.id,
      planCode: dto.planCode,
      referenceId,
      idempotencyKey: dto.idempotencyKey,
      payerPhone: normalizedPhone,
      amountCents: plan.priceCents,
      currency: merchant.currency,
      merchantBusinessNameSnapshot: merchant.merchantBusinessName,
      merchantReceivingNumberSnapshot: merchant.merchantReceivingNumber,
      merchantIdSnapshot: merchant.merchantId,
      isTestMode: this.evcAdapter.isTestMode,
      expiresAt: new Date(now + 15 * 60_000).toISOString(),
    });

    await this.repo.createPaymentEvent({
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
    payment =
      (await this.repo.updatePayment(payment.id, {
        providerTransactionId: adapterRes.providerTransactionId,
        status: adapterRes.status,
        failureReason: adapterRes.failureReason ?? null,
      })) ?? payment;

    await this.repo.createPaymentEvent({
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

    // TEST MODE simulated verification ONLY in non-production
    if (
      this.evcAdapter.isTestMode &&
      process.env.NODE_ENV !== 'production' &&
      dto.testScenario === 'success' &&
      payment.providerTransactionId
    ) {
      const res = await this.finalizeVerifiedSuccess(payment, true, {
        testModeSimulatedConfirmation: true,
      });
      if (res.updatedPayment) payment = res.updatedPayment;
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
      return { alreadyActivated: true, updatedPayment: payment };
    }

    const prev = payment.status;
    const plan = await this.repo.getPlanByCode(payment.planCode);
    const durationDays = plan?.durationDays ?? 30;
    const expiresAt = new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000).toISOString();

    const subscription = await this.repo.upsertActiveSubscription(
      payment.profileId,
      payment.planCode,
      expiresAt
    );

    const updatedPayment = await this.repo.updatePayment(payment.id, {
      status: 'SUCCESS',
      verifiedAt: new Date().toISOString(),
      failureReason: null,
      subscriptionId: subscription.id,
    });

    await this.repo.createPaymentEvent({
      paymentId: payment.id,
      eventType: 'payment.verified_success',
      previousStatus: prev,
      newStatus: 'SUCCESS',
      providerPayload,
      signatureVerified,
    });

    return { alreadyActivated: false, subscription, updatedPayment };
  }

  async handleEvcWebhook(
    dto: EvcWebhookDto,
    rawBody: string,
    signatureHeader?: string,
    ip?: string
  ) {
    const signatureOk = this.evcAdapter.verifyWebhookSignature(rawBody, signatureHeader);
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

    const payment = await this.repo.findPaymentByReference(dto.referenceId);
    if (!payment) {
      throw new NotFoundException(`Transaction "${dto.referenceId}" not found.`);
    }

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

    if (
      dto.status === 'SUCCESS' &&
      payment.status !== 'SUCCESS' &&
      Date.parse(payment.expiresAt) < Date.now()
    ) {
      const prev = payment.status;
      await this.repo.updatePayment(payment.id, {
        status: 'EXPIRED',
        failureReason: 'CALLBACK_RECEIVED_AFTER_EXPIRATION',
      });
      await this.repo.createPaymentEvent({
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
      await this.repo.updatePayment(payment.id, {
        providerTransactionId: dto.providerTransactionId,
      });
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
      return { received: true, status: 'SUCCESS', alreadyActivated: res.alreadyActivated };
    }

    const prev = payment.status;
    let nextStatus: PaymentStatus = prev;
    if (prev !== 'SUCCESS' || dto.status === 'REFUNDED') {
      nextStatus = dto.status;
      await this.repo.updatePayment(payment.id, {
        status: dto.status,
        failureReason: dto.failureReason ?? payment.failureReason,
      });
      await this.repo.createPaymentEvent({
        paymentId: payment.id,
        eventType: 'evc.webhook.status_update',
        previousStatus: prev,
        newStatus: dto.status,
        providerPayload: { ...dto },
        signatureVerified: true,
      });
    }

    return { received: true, status: nextStatus };
  }

  async getPaymentStatusForUser(user: AuthenticatedUser, referenceId: string) {
    let payment = await this.repo.findPaymentByReference(referenceId);
    if (!payment) {
      throw new NotFoundException(`Transaction "${referenceId}" not found.`);
    }

    const isAdmin =
      user.role === 'super_admin' ||
      user.role === 'admin' ||
      user.role === 'support_agent' ||
      user.role === 'support';
    if (!isAdmin && payment.profileId !== user.id) {
      throw new ForbiddenException('You do not have permission to view this payment.');
    }

    if (payment.status === 'PENDING' && Date.parse(payment.expiresAt) < Date.now()) {
      payment =
        (await this.repo.updatePayment(payment.id, {
          status: 'EXPIRED',
          failureReason: 'CHECKOUT_WINDOW_EXPIRED',
        })) ?? payment;
      await this.repo.createPaymentEvent({
        paymentId: payment.id,
        eventType: 'payment.auto_expired',
        previousStatus: 'PENDING',
        newStatus: 'EXPIRED',
      });
    }

    const events = await this.repo.listPaymentEvents(payment.id);
    return { payment, events };
  }

  async listUserPayments(user: AuthenticatedUser) {
    const items = await this.repo.listPayments(user.id);
    return { total: items.length, items };
  }

  async listAllPaymentsAdmin() {
    const [payments, profiles] = await Promise.all([
      this.repo.listPayments(),
      this.repo.listProfiles(),
    ]);
    const profMap = new Map(profiles.map((p) => [p.id, p]));
    return {
      total: payments.length,
      items: payments.map((p) => {
        const owner = profMap.get(p.profileId);
        return {
          ...p,
          userName: owner?.fullName ?? 'Unknown',
          userEmail: owner?.email ?? 'unknown',
        };
      }),
    };
  }

  async reconcilePayment(admin: AuthenticatedUser, paymentId: string, ip?: string) {
    const all = await this.repo.listPayments();
    let payment = all.find((p) => p.id === paymentId || p.referenceId === paymentId);
    if (!payment) {
      throw new NotFoundException(`Payment "${paymentId}" not found.`);
    }

    if (payment.status === 'PENDING' && Date.parse(payment.expiresAt) < Date.now()) {
      payment =
        (await this.repo.updatePayment(payment.id, {
          status: 'EXPIRED',
          failureReason: 'EXPIRED_DURING_RECONCILIATION',
        })) ?? payment;
      await this.repo.createPaymentEvent({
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

    const events = await this.repo.listPaymentEvents(payment.id);
    return { reconciled: true, payment, events };
  }

  async getMerchantSettings() {
    const settings = await this.repo.getPaymentSettings();
    return {
      ...settings,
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
    const previous = await this.repo.getPaymentSettings();
    const cleanPatch = Object.fromEntries(
      Object.entries(dto).filter(([, v]) => v !== undefined)
    ) as Partial<UpdateEvcMerchantSettingsDto>;

    const updated = await this.repo.updatePaymentSettings(cleanPatch, admin.id);

    await this.audit.log({
      actor: admin,
      action: 'admin.payment_settings.update',
      resourceType: 'payment_settings',
      resourceId: 'hormuud_evc_plus',
      metadata: {
        previousMerchantNumber: previous.merchantReceivingNumber,
        newMerchantNumber: updated.merchantReceivingNumber,
        previousStatus: previous.merchantStatus,
        newStatus: updated.merchantStatus,
      },
      ipAddress: ip ?? null,
    });

    return this.getMerchantSettings();
  }
}
