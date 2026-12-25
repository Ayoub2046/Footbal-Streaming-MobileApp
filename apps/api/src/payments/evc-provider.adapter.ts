import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { verifyWebhookHmac } from '../common/crypto.util';
import { PaymentStatus } from '../common/types';

export interface EvcInitiationRequest {
  referenceId: string;
  payerPhone: string;
  amountCents: number;
  currency: string;
  merchantId: string;
  merchantBusinessName: string;
  merchantReceivingNumber: string;
  description: string;
  testScenario?: string;
}

export interface EvcInitiationResult {
  providerTransactionId: string | null;
  status: PaymentStatus;
  authorizationPrompt: string;
  isTestMode: boolean;
  failureReason?: string;
}

export interface EvcStatusQueryResult {
  providerTransactionId: string;
  status: PaymentStatus;
  amountCents: number;
  currency: string;
  failureReason?: string;
  isTestMode: boolean;
}

export interface IEvcProviderAdapter {
  readonly isTestMode: boolean;
  initiatePayment(request: EvcInitiationRequest): Promise<EvcInitiationResult>;
  queryStatus(
    providerTransactionId: string,
    expectedAmountCents: number,
    expectedCurrency: string
  ): Promise<EvcStatusQueryResult>;
  verifyWebhookSignature(rawBody: string, signatureHeader?: string): boolean;
}

/**
 * Modular Hormuud EVC Plus Merchant API Adapter.
 *
 * Production behavior:
 * - Requires official Hormuud API documentation and environment credentials:
 *   EVC_API_BASE_URL, EVC_API_KEY, EVC_MERCHANT_ID, EVC_MERCHANT_NUMBER, EVC_WEBHOOK_SECRET.
 * - Never fabricates unverified Hormuud endpoints or activates subscriptions without
 *   verified transaction confirmation.
 * - Mock/simulated test responses are strictly disabled when NODE_ENV === 'production'.
 */
@Injectable()
export class EvcProviderAdapter implements IEvcProviderAdapter {
  private get webhookSecret(): string {
    const configured = process.env.EVC_WEBHOOK_SECRET;
    if (configured && configured.length >= 12) return configured;
    if (process.env.NODE_ENV === 'production') {
      return '';
    }
    return 'somstream-evc-test-webhook-secret';
  }

  get isProductionConfigured(): boolean {
    return Boolean(
      process.env.EVC_API_BASE_URL &&
        process.env.EVC_API_KEY &&
        process.env.EVC_MERCHANT_ID &&
        process.env.EVC_WEBHOOK_SECRET
    );
  }

  get isTestMode(): boolean {
    return process.env.NODE_ENV !== 'production' && !this.isProductionConfigured;
  }

  async initiatePayment(request: EvcInitiationRequest): Promise<EvcInitiationResult> {
    if (process.env.NODE_ENV === 'production' && !this.isProductionConfigured) {
      throw new ServiceUnavailableException(
        'Hormuud EVC Plus live merchant API credentials are not configured in production environment.'
      );
    }

    if (this.isProductionConfigured) {
      // Production integration point: wire official Hormuud endpoint schema once provided by Hormuud Telecom.
      throw new ServiceUnavailableException(
        'Official Hormuud EVC Plus API request payload mapping awaits Hormuud Telecom official API documentation.'
      );
    }

    // TEST MODE ONLY (non-production)
    const providerTxId = `HRM-TEST-${Date.now().toString().slice(-8)}`;
    const scenario = request.testScenario ?? 'pending_delayed';

    if (scenario === 'provider_timeout') {
      return {
        providerTransactionId: null,
        status: 'PENDING',
        authorizationPrompt:
          '[TEST MODE] Provider gateway timed out waiting for immediate acknowledgement. Transaction remains PENDING for reconciliation.',
        isTestMode: true,
        failureReason: 'PROVIDER_TIMEOUT',
      };
    }

    if (scenario === 'insufficient_balance') {
      return {
        providerTransactionId: providerTxId,
        status: 'FAILED',
        authorizationPrompt:
          '[TEST MODE] Payment declined due to insufficient EVC Plus balance.',
        isTestMode: true,
        failureReason: 'INSUFFICIENT_BALANCE',
      };
    }

    if (scenario === 'user_cancelled') {
      return {
        providerTransactionId: providerTxId,
        status: 'CANCELLED',
        authorizationPrompt:
          '[TEST MODE] Customer cancelled the EVC Plus authorization prompt on handset.',
        isTestMode: true,
        failureReason: 'USER_CANCELLED',
      };
    }

    if (scenario === 'failed') {
      return {
        providerTransactionId: providerTxId,
        status: 'FAILED',
        authorizationPrompt: '[TEST MODE] EVC Plus processor rejected transaction.',
        isTestMode: true,
        failureReason: 'PROCESSOR_DECLINED',
      };
    }

    // Both 'pending_delayed' and 'success' start as PENDING until verified (server verifies before activation)
    return {
      providerTransactionId: providerTxId,
      status: 'PENDING',
      authorizationPrompt:
        `[TEST MODE] USSD authorization request sent to ${request.payerPhone} for $${(
          request.amountCents / 100
        ).toFixed(2)} ${request.currency} payable to ${request.merchantBusinessName} (${request.merchantReceivingNumber}). Never share your EVC PIN inside SomStream.`,
      isTestMode: true,
    };
  }

  async queryStatus(
    providerTransactionId: string,
    expectedAmountCents: number,
    expectedCurrency: string
  ): Promise<EvcStatusQueryResult> {
    if (process.env.NODE_ENV === 'production' && !this.isProductionConfigured) {
      throw new ServiceUnavailableException(
        'Hormuud EVC Plus status verification requires live credentials in production.'
      );
    }

    // In TEST MODE, status query confirms pending test transactions only when explicitly reconciled
    return {
      providerTransactionId,
      status: 'PENDING',
      amountCents: expectedAmountCents,
      currency: expectedCurrency,
      isTestMode: true,
    };
  }

  verifyWebhookSignature(rawBody: string, signatureHeader?: string): boolean {
    if (!this.webhookSecret) return false;
    return verifyWebhookHmac(rawBody, signatureHeader, this.webhookSecret);
  }
}
