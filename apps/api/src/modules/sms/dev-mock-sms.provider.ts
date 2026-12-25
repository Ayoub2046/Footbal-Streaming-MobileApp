import { Injectable, Logger } from '@nestjs/common';
import { randomBytes } from 'crypto';
import {
  ISmsProvider,
  SmsSendRequest,
  SmsSendResult,
} from './sms.provider.interface';

/**
 * Development-only Mock SMS provider used ONLY when NODE_ENV !== 'production'
 * and official Hormuud SMS credentials are not yet configured.
 *
 * SECURITY: Never logs plaintext OTP codes or sensitive message bodies.
 */
@Injectable()
export class DevMockSmsProvider implements ISmsProvider {
  private readonly logger = new Logger(DevMockSmsProvider.name);
  readonly providerName = 'hormuud_sms_mock_dev';
  readonly isMockMode = true;

  isConfigured(): boolean {
    return process.env.NODE_ENV !== 'production';
  }

  async sendSms(request: SmsSendRequest): Promise<SmsSendResult> {
    const maskedPhone =
      request.toPhoneE164.length > 6
        ? `${request.toPhoneE164.slice(0, 5)}****${request.toPhoneE164.slice(-3)}`
        : '****';
    const messageId = `mock_sms_${Date.now()}_${randomBytes(3).toString('hex')}`;

    // Never log request.messageBody so OTP values never appear in logs
    this.logger.log(
      `[MOCK_SMS_DEV] Simulated SMS dispatch id=${messageId} to=${maskedPhone} purpose=${request.purpose}`
    );

    return {
      providerName: this.providerName,
      isMockMode: true,
      status: 'mock_sent',
      providerMessageId: messageId,
      errorMessage: null,
    };
  }
}
