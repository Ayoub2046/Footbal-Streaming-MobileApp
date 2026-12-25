export type SmsPurpose =
  | 'phone_verification'
  | 'password_reset'
  | 'security_alert'
  | 'account_verification'
  | 'subscription_notice';

export interface SmsSendRequest {
  toPhoneE164: string;
  messageBody: string;
  purpose: SmsPurpose;
  profileId?: string | null;
}

export interface SmsSendResult {
  providerName: string;
  isMockMode: boolean;
  status: 'sent' | 'mock_sent' | 'failed';
  providerMessageId: string | null;
  errorMessage: string | null;
}

export interface ISmsProvider {
  readonly providerName: string;
  readonly isMockMode: boolean;
  isConfigured(): boolean;
  sendSms(request: SmsSendRequest): Promise<SmsSendResult>;
}
