import {
  IsEmail,
  IsOptional,
  IsString,
  Matches,
  MinLength,
} from 'class-validator';

export class RegisterDto {
  @IsString()
  @MinLength(2)
  fullName: string;

  @IsEmail()
  email: string;

  @IsString()
  @MinLength(7)
  @Matches(/^\+?[0-9\s\-()]{7,20}$/, {
    message: 'Enter a valid Somali (+252...) or international E.164 phone number.',
  })
  phoneNumber: string;

  @IsString()
  @MinLength(6)
  password: string;

  @IsOptional()
  @IsString()
  countryCode?: string;

  @IsOptional()
  @IsString()
  deviceName?: string;
}

export class VerifyPhoneOtpDto {
  @IsString()
  @MinLength(7)
  phoneNumber: string;

  @IsString()
  @Matches(/^[0-9]{6}$/, { message: 'OTP code must be a 6-digit number.' })
  otpCode: string;

  @IsOptional()
  @IsString()
  password?: string;
}

export class ResendPhoneOtpDto {
  @IsString()
  @MinLength(7)
  phoneNumber: string;
}

export class LoginDto {
  @IsOptional()
  @IsString()
  identifier?: string;

  @IsOptional()
  @IsString()
  email?: string;

  @IsOptional()
  @IsString()
  phoneNumber?: string;

  @IsString()
  @MinLength(4)
  password: string;

  @IsOptional()
  @IsString()
  deviceName?: string;
}

export class RefreshTokenDto {
  @IsString()
  @MinLength(10)
  refreshToken: string;
}

export class ForgotPasswordDto {
  @IsOptional()
  @IsString()
  phoneNumber?: string;

  @IsOptional()
  @IsEmail()
  email?: string;
}

export class ResetPasswordDto {
  @IsOptional()
  @IsString()
  phoneNumber?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsString()
  @Matches(/^[0-9]{6}$/, { message: 'Verification code must be a 6-digit number.' })
  code: string;

  @IsString()
  @MinLength(6)
  newPassword: string;
}

export class ChangePasswordDto {
  @IsString()
  @MinLength(4)
  currentPassword: string;

  @IsString()
  @MinLength(6)
  newPassword: string;
}
