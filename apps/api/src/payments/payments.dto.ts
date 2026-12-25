import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Min,
  MinLength,
} from 'class-validator';

export class InitiateEvcPaymentDto {
  @IsIn(['weekly', 'monthly', 'yearly'])
  planCode: 'weekly' | 'monthly' | 'yearly';

  @IsString()
  @Matches(/^(\+?252)?(61|62|63|65|66|68|77)\d{7}$/, {
    message:
      'Enter a valid Somali EVC Plus phone number (e.g., 252615000111 or 615000111). Never enter your EVC PIN.',
  })
  payerPhone: string;

  @IsString()
  @MinLength(8)
  idempotencyKey: string;

  /**
   * TEST MODE ONLY — strictly ignored/rejected when NODE_ENV === 'production'.
   */
  @IsOptional()
  @IsIn([
    'success',
    'pending_delayed',
    'insufficient_balance',
    'user_cancelled',
    'provider_timeout',
    'failed',
  ])
  testScenario?:
    | 'success'
    | 'pending_delayed'
    | 'insufficient_balance'
    | 'user_cancelled'
    | 'provider_timeout'
    | 'failed';
}

export class EvcWebhookDto {
  @IsString()
  referenceId: string;

  @IsString()
  providerTransactionId: string;

  @IsIn(['PENDING', 'SUCCESS', 'FAILED', 'CANCELLED', 'EXPIRED', 'REFUNDED'])
  status: 'PENDING' | 'SUCCESS' | 'FAILED' | 'CANCELLED' | 'EXPIRED' | 'REFUNDED';

  @IsInt()
  @Min(0)
  amountCents: number;

  @IsString()
  currency: string;

  @IsString()
  merchantId: string;

  @IsString()
  merchantReceivingNumber: string;

  @IsOptional()
  @IsString()
  failureReason?: string;
}

export class UpdateEvcMerchantSettingsDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  merchantBusinessName?: string;

  @IsOptional()
  @IsString()
  @Matches(/^(\+?252)?\d{8,12}$/, {
    message: 'Merchant receiving number must be a valid phone/account identifier.',
  })
  merchantReceivingNumber?: string;

  @IsOptional()
  @IsString()
  @MinLength(3)
  merchantId?: string;

  @IsOptional()
  @IsIn(['USD', 'SOS'])
  currency?: string;

  @IsOptional()
  @IsIn(['active', 'paused', 'disabled'])
  merchantStatus?: 'active' | 'paused' | 'disabled';

  @IsOptional()
  @IsIn(['not_configured', 'test_mode', 'live_verified'])
  apiIntegrationStatus?: 'not_configured' | 'test_mode' | 'live_verified';
}
