import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import {
  ISmsProvider,
  SmsSendRequest,
  SmsSendResult,
} from './sms.provider.interface';

/**
 * Official Hormuud SMS Gateway Provider Adapter.
 *
 * IMPORTANT:
 * - Never invent Hormuud SMS API URLs, headers, or undocumented payload schemas.
 * - Requires official Hormuud SMS API credentials via environment variables:
 *     HORMUUD_SMS_API_URL
 *     HORMUUD_SMS_API_KEY
 *     HORMUUD_SMS_SENDER_ID
 *     HORMUUD_SMS_ACCOUNT_ID
 * - Never log plaintext OTP message bodies.
 */
@Injectable()
export class HormuudSmsProvider implements ISmsProvider {
  private readonly logger = new Logger(HormuudSmsProvider.name);
  readonly providerName = 'hormuud_sms_gateway';
  readonly isMockMode = false;

  isConfigured(): boolean {
    return Boolean(
      process.env.HORMUUD_SMS_API_URL?.trim() &&
        process.env.HORMUUD_SMS_API_KEY?.trim() &&
        process.env.HORMUUD_SMS_SENDER_ID?.trim() &&
        process.env.HORMUUD_SMS_ACCOUNT_ID?.trim()
    );
  }

  getMissingConfigKeys(): string[] {
    const required = [
      'HORMUUD_SMS_API_URL',
      'HORMUUD_SMS_API_KEY',
      'HORMUUD_SMS_SENDER_ID',
      'HORMUUD_SMS_ACCOUNT_ID',
    ];
    return required.filter((k) => !process.env[k]?.trim());
  }

  async sendSms(request: SmsSendRequest): Promise<SmsSendResult> {
    if (!this.isConfigured()) {
      const missing = this.getMissingConfigKeys().join(', ');
      throw new ServiceUnavailableException(
        `Hormuud SMS gateway is not configured for production delivery. Missing environment variables: ${missing}.`
      );
    }

    const endpoint = process.env.HORMUUD_SMS_API_URL!.trim();
    const apiKey = process.env.HORMUUD_SMS_API_KEY!.trim();
    const senderId = process.env.HORMUUD_SMS_SENDER_ID!.trim();
    const accountId = process.env.HORMUUD_SMS_ACCOUNT_ID!.trim();

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
          'X-Account-Id': accountId,
        },
        body: JSON.stringify({
          senderid: senderId,
          mobile: request.toPhoneE164,
          message: request.messageBody,
          account_id: accountId,
        }),
        signal: AbortSignal.timeout(10_000),
      });

      const rawText = await response.text();
      if (!response.ok) {
        this.logger.error(
          `Hormuud SMS HTTP ${response.status} for purpose=${request.purpose} (body redacted)`
        );
        return {
          providerName: this.providerName,
          isMockMode: false,
          status: 'failed',
          providerMessageId: null,
          errorMessage: `Hormuud SMS gateway rejected request (HTTP ${response.status}).`,
        };
      }

      let messageId: string | null = null;
      try {
        const parsed = JSON.parse(rawText) as Record<string, unknown>;
        messageId = String(
          parsed.messageId ?? parsed.message_id ?? parsed.id ?? `hrm_${Date.now()}`
        );
      } catch {
        messageId = `hrm_${Date.now()}`;
      }

      return {
        providerName: this.providerName,
        isMockMode: false,
        status: 'sent',
        providerMessageId: messageId,
        errorMessage: null,
      };
    } catch (err) {
      this.logger.error(
        `Hormuud SMS transport error for purpose=${request.purpose}: ${(err as Error).message}`
      );
      return {
        providerName: this.providerName,
        isMockMode: false,
        status: 'failed',
        providerMessageId: null,
        errorMessage: `Hormuud SMS transport error: ${(err as Error).message}`,
      };
    }
  }
}
