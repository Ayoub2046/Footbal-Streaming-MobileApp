import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { AuditService } from '../../audit/audit.service';
import { SupabaseService } from '../../database/supabase.service';
import { DevMockSmsProvider } from './dev-mock-sms.provider';
import { HormuudSmsProvider } from './hormuud-sms.provider';
import { SmsPurpose, SmsSendResult } from './sms.provider.interface';

export interface SmsDeliveryLogRecord {
  id: string;
  profileId: string | null;
  recipientPhone: string;
  purpose: string;
  providerName: string;
  isMockMode: boolean;
  status: 'queued' | 'sent' | 'mock_sent' | 'failed';
  providerMessageId: string | null;
  errorMessage: string | null;
  createdAt: string;
}

@Injectable()
export class SmsService {
  private readonly memoryLogs: SmsDeliveryLogRecord[] = [];

  constructor(
    private readonly hormuudProvider: HormuudSmsProvider,
    private readonly devMockProvider: DevMockSmsProvider,
    private readonly supabase: SupabaseService,
    private readonly audit: AuditService
  ) {}

  getStatus() {
    const configured = this.hormuudProvider.isConfigured();
    return {
      provider: configured
        ? this.hormuudProvider.providerName
        : this.devMockProvider.providerName,
      isMockMode: !configured,
      productionReady: configured,
      missingCredentials: this.hormuudProvider.getMissingConfigKeys(),
      notice: configured
        ? 'Hormuud SMS gateway configured via server environment variables.'
        : 'DEVELOPMENT MOCK MODE — Official Hormuud SMS API credentials are not yet configured. Real SMS delivery is disabled.',
    };
  }

  private maskPhone(phoneE164: string): string {
    if (phoneE164.length <= 6) return '****';
    return `${phoneE164.slice(0, 6)}****${phoneE164.slice(-2)}`;
  }

  async sendTransactionalSms(params: {
    toPhoneE164: string;
    messageBody: string;
    purpose: SmsPurpose;
    profileId?: string | null;
  }): Promise<SmsSendResult> {
    const isProd = process.env.NODE_ENV === 'production';
    const provider = this.hormuudProvider.isConfigured()
      ? this.hormuudProvider
      : !isProd
        ? this.devMockProvider
        : null;

    if (!provider) {
      throw new ServiceUnavailableException(
        `Hormuud SMS gateway is required in production. Missing: ${this.hormuudProvider
          .getMissingConfigKeys()
          .join(', ')}.`
      );
    }

    const result = await provider.sendSms(params);

    const logRow: SmsDeliveryLogRecord = {
      id: `sms_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      profileId: params.profileId ?? null,
      recipientPhone: this.maskPhone(params.toPhoneE164),
      purpose: params.purpose,
      providerName: result.providerName,
      isMockMode: result.isMockMode,
      status: result.status,
      providerMessageId: result.providerMessageId,
      errorMessage: result.errorMessage,
      createdAt: new Date().toISOString(),
    };
    this.memoryLogs.unshift(logRow);
    if (this.memoryLogs.length > 300) this.memoryLogs.pop();

    const sb = this.supabase.getClient();
    if (sb && this.supabase.capabilities.hasSmsLogsTable) {
      await sb.from('sms_delivery_logs').insert({
        profile_id: params.profileId ?? null,
        recipient_phone: logRow.recipientPhone,
        purpose: params.purpose,
        provider_name: result.providerName,
        is_mock_mode: result.isMockMode,
        status: result.status,
        provider_message_id: result.providerMessageId,
        error_message: result.errorMessage,
      });
    } else {
      await this.audit.log({
        action: 'sms.dispatch',
        resourceType: 'sms_delivery',
        resourceId: result.providerMessageId,
        metadata: {
          recipientPhone: logRow.recipientPhone,
          purpose: params.purpose,
          providerName: result.providerName,
          isMockMode: result.isMockMode,
          status: result.status,
        },
      });
    }

    return result;
  }

  async sendPhoneVerificationOtp(params: {
    toPhoneE164: string;
    otpCode: string;
    profileId?: string | null;
  }) {
    return this.sendTransactionalSms({
      toPhoneE164: params.toPhoneE164,
      messageBody: `SomStream verification code: ${params.otpCode}. Expires in 5 minutes. Do not share this code.`,
      purpose: 'phone_verification',
      profileId: params.profileId,
    });
  }

  async sendPasswordResetOtp(params: {
    toPhoneE164: string;
    otpCode: string;
    profileId?: string | null;
  }) {
    return this.sendTransactionalSms({
      toPhoneE164: params.toPhoneE164,
      messageBody: `SomStream password reset code: ${params.otpCode}. Expires in 5 minutes. If you did not request this, ignore it.`,
      purpose: 'password_reset',
      profileId: params.profileId,
    });
  }

  async listDeliveryLogs(limit = 50): Promise<SmsDeliveryLogRecord[]> {
    const safeLimit = Math.max(1, Math.min(200, limit));
    const sb = this.supabase.getClient();
    if (sb && this.supabase.capabilities.hasSmsLogsTable) {
      const { data, error } = await sb
        .from('sms_delivery_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(safeLimit);
      if (!error && data) {
        return data.map((row: any) => ({
          id: row.id,
          profileId: row.profile_id,
          recipientPhone: row.recipient_phone,
          purpose: row.purpose,
          providerName: row.provider_name,
          isMockMode: Boolean(row.is_mock_mode),
          status: row.status,
          providerMessageId: row.provider_message_id,
          errorMessage: row.error_message,
          createdAt: row.created_at,
        }));
      }
    }

    if (sb) {
      const { data } = await sb
        .from('audit_logs')
        .select('*')
        .eq('action', 'sms.dispatch')
        .order('created_at', { ascending: false })
        .limit(safeLimit);
      if (data?.length) {
        return data.map((row: any) => ({
          id: row.id,
          profileId: row.actor_profile_id,
          recipientPhone: String(row.metadata?.recipientPhone ?? '****'),
          purpose: String(row.metadata?.purpose ?? 'otp'),
          providerName: String(row.metadata?.providerName ?? 'hormuud_sms_mock_dev'),
          isMockMode: Boolean(row.metadata?.isMockMode ?? true),
          status: (row.metadata?.status ?? 'mock_sent') as SmsDeliveryLogRecord['status'],
          providerMessageId: row.resource_id,
          errorMessage: null,
          createdAt: row.created_at,
        }));
      }
    }

    return this.memoryLogs.slice(0, safeLimit);
  }
}
