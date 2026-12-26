import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { randomBytes, randomInt, timingSafeEqual } from 'crypto';
import { AuditService } from '../audit/audit.service';
import { sha256Hex } from '../common/crypto.util';
import { AuthenticatedUser, ProfileRecord } from '../common/types';
import { SupabaseRepositoryService } from '../database/supabase-repository.service';
import { SupabaseService } from '../database/supabase.service';
import { SmsService } from '../modules/sms/sms.service';
import {
  ChangePasswordDto,
  ForgotPasswordDto,
  LoginDto,
  RefreshTokenDto,
  RegisterDto,
  ResendPhoneOtpDto,
  ResetPasswordDto,
  VerifyPhoneOtpDto,
} from './auth.dto';

interface LoginAttemptRecord {
  failures: number;
  lockedUntilMs: number;
  windowStartMs: number;
}

const OTP_TTL_MS = 5 * 60_000; // 5 minutes
const OTP_MAX_ATTEMPTS = 5;
const OTP_RESEND_COOLDOWN_MS = 45_000; // 45s cooldown between resends
const OTP_MAX_PER_HOUR = 6;

@Injectable()
export class AuthService {
  private readonly loginAttempts = new Map<string, LoginAttemptRecord>();

  constructor(
    private readonly supabase: SupabaseService,
    private readonly repo: SupabaseRepositoryService,
    private readonly smsService: SmsService,
    private readonly audit: AuditService
  ) {}

  /**
   * Normalizes Somali and international numbers to strict E.164 format (+<country><number>).
   * Examples: "0615123456" -> "+252615123456", "252615123456" -> "+252615123456", "+447700900123" -> "+447700900123".
   */
  normalizeE164Phone(raw: string): string {
    const cleaned = raw.trim().replace(/[\s\-().]/g, '');
    if (cleaned.startsWith('+')) {
      const digits = cleaned.slice(1);
      if (!/^[1-9][0-9]{7,14}$/.test(digits)) {
        throw new BadRequestException(
          'Invalid international phone number. Use E.164 format (e.g. +252615123456).'
        );
      }
      return `+${digits}`;
    }

    const digitsOnly = cleaned.replace(/[^0-9]/g, '');
    if (digitsOnly.startsWith('00') && digitsOnly.length >= 10) {
      return `+${digitsOnly.slice(2)}`;
    }
    if (digitsOnly.startsWith('252') && digitsOnly.length >= 11 && digitsOnly.length <= 13) {
      return `+${digitsOnly}`;
    }
    // Local Somali mobile format (061..., 61..., 063..., 63..., 090...)
    if (/^0?[679][0-9]{7,8}$/.test(digitsOnly)) {
      const local = digitsOnly.startsWith('0') ? digitsOnly.slice(1) : digitsOnly;
      return `+252${local}`;
    }

    throw new BadRequestException(
      'Invalid phone number. Include country code (e.g. +252615123456).'
    );
  }

  private maskPhone(phoneE164: string): string {
    if (phoneE164.length <= 6) return '****';
    return `${phoneE164.slice(0, 6)}****${phoneE164.slice(-2)}`;
  }

  private checkBruteForce(key: string) {
    const rec = this.loginAttempts.get(key);
    const now = Date.now();
    if (!rec) return;
    if (rec.lockedUntilMs > now) {
      const waitSec = Math.ceil((rec.lockedUntilMs - now) / 1000);
      throw new HttpException(
        `Too many failed login attempts. Try again in ${waitSec} seconds.`,
        HttpStatus.TOO_MANY_REQUESTS
      );
    }
    if (now - rec.windowStartMs > 15 * 60_000) {
      this.loginAttempts.delete(key);
    }
  }

  private recordFailedLogin(key: string) {
    const now = Date.now();
    const rec = this.loginAttempts.get(key);
    if (!rec || now - rec.windowStartMs > 15 * 60_000) {
      this.loginAttempts.set(key, { failures: 1, lockedUntilMs: 0, windowStartMs: now });
      return;
    }
    rec.failures += 1;
    if (rec.failures >= 5) {
      rec.lockedUntilMs = now + 5 * 60_000;
    }
  }

  private hashOtp(otpCode: string, salt: string): string {
    return sha256Hex(`${salt}:${otpCode}`);
  }

  private verifyOtpHash(providedCode: string, salt: string, storedHash: string): boolean {
    const candidate = Buffer.from(this.hashOtp(providedCode, salt), 'hex');
    const expected = Buffer.from(storedHash, 'hex');
    if (candidate.length !== expected.length) return false;
    return timingSafeEqual(candidate, expected);
  }

  private async issuePhoneOtp(params: {
    profileId: string;
    phoneE164: string;
    purpose: 'phone_verification' | 'password_reset';
    ip?: string;
    skipCooldownCheck?: boolean;
  }): Promise<{
    expiresInSeconds: number;
    smsStatus: string;
    isMockSms: boolean;
    devTestOtpCode?: string;
  }> {
    const oneHourAgo = new Date(Date.now() - 60 * 60_000).toISOString();
    const recent = await this.repo.countRecentOtps(
      params.phoneE164,
      params.purpose,
      oneHourAgo
    );

    if (recent.count >= OTP_MAX_PER_HOUR) {
      throw new HttpException(
        'Too many verification codes requested. Please wait before trying again.',
        HttpStatus.TOO_MANY_REQUESTS
      );
    }

    if (
      !params.skipCooldownCheck &&
      recent.latestCreatedAt &&
      Date.now() - Date.parse(recent.latestCreatedAt) < OTP_RESEND_COOLDOWN_MS
    ) {
      const waitSec = Math.ceil(
        (OTP_RESEND_COOLDOWN_MS - (Date.now() - Date.parse(recent.latestCreatedAt))) / 1000
      );
      throw new HttpException(
        `Please wait ${waitSec} seconds before requesting a new OTP code.`,
        HttpStatus.TOO_MANY_REQUESTS
      );
    }

    const otpCode = String(randomInt(100000, 1000000));
    const otpSalt = randomBytes(16).toString('hex');
    const otpHash = this.hashOtp(otpCode, otpSalt);
    const expiresAt = new Date(Date.now() + OTP_TTL_MS).toISOString();

    await this.repo.createOtpRecord({
      profileId: params.profileId,
      phoneNumber: params.phoneE164,
      purpose: params.purpose,
      otpHash,
      otpSalt,
      expiresAt,
      maxAttempts: OTP_MAX_ATTEMPTS,
      ipAddress: params.ip ?? null,
    });

    const smsResult =
      params.purpose === 'phone_verification'
        ? await this.smsService.sendPhoneVerificationOtp({
            toPhoneE164: params.phoneE164,
            otpCode,
            profileId: params.profileId,
          })
        : await this.smsService.sendPasswordResetOtp({
            toPhoneE164: params.phoneE164,
            otpCode,
            profileId: params.profileId,
          });

    return {
      expiresInSeconds: Math.floor(OTP_TTL_MS / 1000),
      smsStatus: smsResult.status,
      isMockSms: smsResult.isMockMode,
      // Returned ONLY in non-production when mock SMS mode is active for automated/dev QA
      ...(process.env.NODE_ENV !== 'production' && smsResult.isMockMode
        ? { devTestOtpCode: otpCode }
        : {}),
    };
  }

  async register(dto: RegisterDto, ip?: string) {
    const email = dto.email.trim().toLowerCase();
    const phoneE164 = this.normalizeE164Phone(dto.phoneNumber);

    const [existingEmail, existingPhone] = await Promise.all([
      this.repo.findProfileByEmail(email),
      this.repo.findProfileByPhone(phoneE164),
    ]);

    if (existingEmail) {
      throw new ConflictException('An account with this email already exists.');
    }
    if (existingPhone) {
      throw new ConflictException('An account with this phone number already exists.');
    }

    const sbAdmin = this.supabase.getRequiredClient();
    const { data: createdAuth, error: authError } = await sbAdmin.auth.admin.createUser({
      email,
      password: dto.password,
      email_confirm: true,
      user_metadata: {
        full_name: dto.fullName.trim(),
        phone_number: phoneE164,
        phone_verified: false,
      },
    });

    if (authError || !createdAuth?.user) {
      if (authError?.message?.toLowerCase().includes('already')) {
        throw new ConflictException('An account with this email already exists.');
      }
      throw new BadRequestException(
        authError?.message ?? 'Unable to create Supabase Auth account.'
      );
    }

    const handleBase = dto.fullName
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .slice(0, 12);
    const username = `@${handleBase || 'member'}${randomInt(100, 9999)}`;

    let profile: ProfileRecord;
    try {
      profile = await this.repo.createProfile({
        authUserId: createdAuth.user.id,
        roleSlug: 'customer', // NEVER accept role from client input
        fullName: dto.fullName.trim(),
        username,
        email,
        phoneNumber: phoneE164,
        phoneVerified: false,
        countryCode: (dto.countryCode ?? 'SO').toUpperCase(),
        languageCode: 'en',
        emailVerified: false,
      });

      await this.repo.upsertActiveSubscription(profile.id, 'free', null);
    } catch (err) {
      // Roll back Auth user if profile creation fails
      await sbAdmin.auth.admin.deleteUser(createdAuth.user.id).catch(() => undefined);
      throw err;
    }

    const otpInfo = await this.issuePhoneOtp({
      profileId: profile.id,
      phoneE164,
      purpose: 'phone_verification',
      ip,
      skipCooldownCheck: true,
    });

    await this.audit.log({
      actor: {
        id: profile.id,
        authUserId: createdAuth.user.id,
        email: profile.email,
        phoneNumber: phoneE164,
        phoneVerified: false,
        fullName: profile.fullName,
        username: profile.username,
        role: profile.roleSlug,
        countryCode: profile.countryCode,
        accountStatus: profile.accountStatus,
      },
      action: 'auth.register_pending_phone_otp',
      resourceType: 'profile',
      resourceId: profile.id,
      metadata: { maskedPhone: this.maskPhone(phoneE164), smsMockMode: otpInfo.isMockSms },
      ipAddress: ip ?? null,
    });

    return {
      requiresPhoneVerification: true,
      phoneNumber: phoneE164,
      maskedPhone: this.maskPhone(phoneE164),
      otpExpiresInSeconds: otpInfo.expiresInSeconds,
      smsDeliveryStatus: otpInfo.smsStatus,
      isMockSmsMode: otpInfo.isMockSms,
      ...(otpInfo.devTestOtpCode ? { testModeOtpCode: otpInfo.devTestOtpCode } : {}),
      user: await this.sanitizeProfile(profile),
    };
  }

  async verifyPhoneOtp(dto: VerifyPhoneOtpDto, ip?: string) {
    const phoneE164 = this.normalizeE164Phone(dto.phoneNumber);
    const otpRec = await this.repo.findLatestActiveOtp(phoneE164, 'phone_verification');

    if (!otpRec) {
      throw new BadRequestException('Invalid or expired verification code.');
    }

    if (otpRec.usedAt) {
      throw new BadRequestException('Verification code has already been used.');
    }

    if (Date.parse(otpRec.expiresAt) <= Date.now()) {
      throw new BadRequestException('Verification code has expired. Please request a new OTP.');
    }

    if (otpRec.attempts >= otpRec.maxAttempts) {
      throw new HttpException(
        'Maximum OTP verification attempts exceeded. Please request a new code.',
        HttpStatus.TOO_MANY_REQUESTS
      );
    }

    const valid = this.verifyOtpHash(dto.otpCode.trim(), otpRec.otpSalt, otpRec.otpHash);
    if (!valid) {
      const nextAttempts = await this.repo.incrementOtpAttempts(otpRec);
      const remaining = Math.max(0, otpRec.maxAttempts - nextAttempts);
      throw new BadRequestException(
        remaining > 0
          ? `Invalid verification code. ${remaining} attempt(s) remaining.`
          : 'Maximum OTP verification attempts exceeded. Request a new verification code.'
      );
    }

    await this.repo.markOtpUsed(otpRec.id);

    const profile = otpRec.profileId
      ? await this.repo.findProfileById(otpRec.profileId)
      : await this.repo.findProfileByPhone(phoneE164);

    if (!profile) {
      throw new BadRequestException('Account associated with this phone was not found.');
    }

    const updatedProfile =
      (await this.repo.updateProfile(profile.id, {
        phoneVerified: true,
        phoneNumber: phoneE164,
      })) ?? profile;

    await this.audit.log({
      actor: {
        id: updatedProfile.id,
        authUserId: updatedProfile.authUserId ?? undefined,
        email: updatedProfile.email,
        phoneNumber: phoneE164,
        phoneVerified: true,
        fullName: updatedProfile.fullName,
        username: updatedProfile.username,
        role: updatedProfile.roleSlug,
        countryCode: updatedProfile.countryCode,
        accountStatus: updatedProfile.accountStatus,
      },
      action: 'auth.phone_otp_verified',
      resourceType: 'profile',
      resourceId: updatedProfile.id,
      metadata: { maskedPhone: this.maskPhone(phoneE164) },
      ipAddress: ip ?? null,
    });

    // If caller supplied password during registration verification, issue Supabase Auth tokens immediately
    let tokens: { accessToken: string; refreshToken: string; tokenType: string } | null = null;
    if (dto.password) {
      const authClient = this.supabase.createEphemeralAuthClient();
      const { data: signInData } = await authClient.auth.signInWithPassword({
        email: updatedProfile.email,
        password: dto.password,
      });
      if (signInData?.session) {
        tokens = {
          accessToken: signInData.session.access_token,
          refreshToken: signInData.session.refresh_token,
          tokenType: 'Bearer',
        };
      }
    }

    return {
      phoneVerified: true,
      ...(tokens ?? {}),
      user: await this.sanitizeProfile(updatedProfile),
    };
  }

  async resendPhoneOtp(dto: ResendPhoneOtpDto, ip?: string) {
    const phoneE164 = this.normalizeE164Phone(dto.phoneNumber);
    const profile = await this.repo.findProfileByPhone(phoneE164);

    if (!profile || profile.phoneVerified) {
      // Generic non-enumerating response
      return {
        message: 'If this phone number requires verification, a new 6-digit OTP has been sent.',
      };
    }

    const otpInfo = await this.issuePhoneOtp({
      profileId: profile.id,
      phoneE164,
      purpose: 'phone_verification',
      ip,
    });

    return {
      message: 'A new 6-digit verification code has been sent via SMS.',
      otpExpiresInSeconds: otpInfo.expiresInSeconds,
      isMockSmsMode: otpInfo.isMockSms,
      ...(otpInfo.devTestOtpCode ? { testModeOtpCode: otpInfo.devTestOtpCode } : {}),
    };
  }

  async login(dto: LoginDto, ip?: string) {
    const rawIdentifier = (dto.identifier ?? dto.email ?? dto.phoneNumber ?? '').trim();
    if (!rawIdentifier) {
      throw new BadRequestException('Provide an email address or phone number to sign in.');
    }

    const attemptKey = `${rawIdentifier.toLowerCase()}|${ip ?? 'local'}`;
    this.checkBruteForce(attemptKey);

    let profile: ProfileRecord | null = null;
    if (rawIdentifier.includes('@')) {
      profile = await this.repo.findProfileByEmail(rawIdentifier.toLowerCase());
    } else {
      let phoneE164: string;
      try {
        phoneE164 = this.normalizeE164Phone(rawIdentifier);
      } catch {
        this.recordFailedLogin(attemptKey);
        throw new UnauthorizedException('Invalid login credentials.');
      }
      profile = await this.repo.findProfileByPhone(phoneE164);
    }

    if (!profile) {
      this.recordFailedLogin(attemptKey);
      throw new UnauthorizedException('Invalid login credentials.');
    }

    if (profile.accountStatus === 'suspended') {
      throw new ForbiddenException(
        'This account is suspended. Please contact SomStream support.'
      );
    }

    // Authenticate directly against Supabase Auth so genuine ES256 JWTs are issued
    const authClient = this.supabase.createEphemeralAuthClient();
    const { data, error } = await authClient.auth.signInWithPassword({
      email: profile.email,
      password: dto.password,
    });

    if (error || !data?.session) {
      this.recordFailedLogin(attemptKey);
      throw new UnauthorizedException('Invalid login credentials.');
    }

    // Enforce phone verification before granting authenticated session
    if (profile.phoneNumber && !profile.phoneVerified) {
      throw new ForbiddenException(
        'Phone verification is required before signing in. Please verify your SMS OTP code.'
      );
    }

    this.loginAttempts.delete(attemptKey);
    await this.repo.updateProfile(profile.id, { lastLoginAt: new Date().toISOString() });

    await this.audit.log({
      actor: {
        id: profile.id,
        authUserId: data.user.id,
        email: profile.email,
        phoneNumber: profile.phoneNumber,
        phoneVerified: profile.phoneVerified,
        fullName: profile.fullName,
        username: profile.username,
        role: profile.roleSlug,
        countryCode: profile.countryCode,
        accountStatus: profile.accountStatus,
      },
      action: 'auth.login',
      resourceType: 'session',
      resourceId: data.user.id,
      metadata: {
        deviceName: dto.deviceName ?? 'SomStream Client',
        loginMethod: rawIdentifier.includes('@') ? 'email' : 'phone',
      },
      ipAddress: ip ?? null,
    });

    return {
      accessToken: data.session.access_token,
      refreshToken: data.session.refresh_token,
      expiresAt: data.session.expires_at,
      tokenType: 'Bearer',
      user: await this.sanitizeProfile(profile),
    };
  }

  async refresh(dto: RefreshTokenDto, ip?: string) {
    const authClient = this.supabase.createEphemeralAuthClient();
    const { data, error } = await authClient.auth.refreshSession({
      refresh_token: dto.refreshToken.trim(),
    });

    if (error || !data?.session || !data?.user) {
      throw new UnauthorizedException('Refresh token is invalid, expired, or revoked.');
    }

    const profile = await this.repo.findProfileByAuthUserId(data.user.id);
    if (!profile || profile.accountStatus === 'suspended') {
      throw new ForbiddenException('Account unavailable.');
    }

    await this.audit.log({
      actor: {
        id: profile.id,
        authUserId: data.user.id,
        email: profile.email,
        fullName: profile.fullName,
        username: profile.username,
        role: profile.roleSlug,
        countryCode: profile.countryCode,
        accountStatus: profile.accountStatus,
      },
      action: 'auth.refresh_rotated',
      resourceType: 'session',
      resourceId: data.user.id,
      ipAddress: ip ?? null,
    });

    return {
      accessToken: data.session.access_token,
      refreshToken: data.session.refresh_token,
      expiresAt: data.session.expires_at,
      tokenType: 'Bearer',
    };
  }

  async logout(user: AuthenticatedUser, ip?: string) {
    await this.audit.log({
      actor: user,
      action: 'auth.logout',
      resourceType: 'session',
      resourceId: user.authUserId ?? user.id,
      ipAddress: ip ?? null,
    });
    return { loggedOut: true };
  }

  async forgotPassword(dto: ForgotPasswordDto, ip?: string) {
    let profile: ProfileRecord | null = null;
    let targetPhone: string | null = null;

    if (dto.phoneNumber?.trim()) {
      try {
        targetPhone = this.normalizeE164Phone(dto.phoneNumber);
        profile = await this.repo.findProfileByPhone(targetPhone);
      } catch {
        // Generic response — never reveal format/existence differences to attackers
        return {
          message:
            'If an account matches the provided phone number, a 6-digit SMS reset code has been sent.',
        };
      }
    } else if (dto.email?.trim()) {
      profile = await this.repo.findProfileByEmail(dto.email.trim().toLowerCase());
      targetPhone = profile?.phoneNumber ?? null;
    } else {
      throw new BadRequestException('Provide your registered phone number to reset your password.');
    }

    let devResetCode: string | undefined;
    let isMockSmsMode = false;

    if (profile && targetPhone) {
      const otpInfo = await this.issuePhoneOtp({
        profileId: profile.id,
        phoneE164: targetPhone,
        purpose: 'password_reset',
        ip,
      });
      devResetCode = otpInfo.devTestOtpCode;
      isMockSmsMode = otpInfo.isMockSms;

      await this.audit.log({
        action: 'auth.forgot_password_requested',
        resourceType: 'profile',
        resourceId: profile.id,
        metadata: { channel: 'sms', maskedPhone: this.maskPhone(targetPhone) },
        ipAddress: ip ?? null,
      });
    }

    return {
      message:
        'If an account matches the provided phone number, a 6-digit SMS reset code has been sent.',
      otpExpiresInSeconds: Math.floor(OTP_TTL_MS / 1000),
      ...(isMockSmsMode ? { isMockSmsMode: true } : {}),
      ...(devResetCode ? { testModeResetCode: devResetCode } : {}),
    };
  }

  async resetPassword(dto: ResetPasswordDto, ip?: string) {
    let targetPhone: string | null = null;
    let profile: ProfileRecord | null = null;

    if (dto.phoneNumber?.trim()) {
      targetPhone = this.normalizeE164Phone(dto.phoneNumber);
      profile = await this.repo.findProfileByPhone(targetPhone);
    } else if (dto.email?.trim()) {
      profile = await this.repo.findProfileByEmail(dto.email.trim().toLowerCase());
      targetPhone = profile?.phoneNumber ?? null;
    }

    if (!profile || !targetPhone || !profile.authUserId) {
      throw new BadRequestException('Invalid or expired verification code.');
    }

    const otpRec = await this.repo.findLatestActiveOtp(targetPhone, 'password_reset');
    if (!otpRec || otpRec.usedAt) {
      throw new BadRequestException('Invalid or expired verification code.');
    }

    if (Date.parse(otpRec.expiresAt) <= Date.now()) {
      throw new BadRequestException('Verification code has expired. Request a new code.');
    }

    if (otpRec.attempts >= otpRec.maxAttempts) {
      throw new HttpException(
        'Too many invalid OTP attempts. Please request a new password reset code.',
        HttpStatus.TOO_MANY_REQUESTS
      );
    }

    const valid = this.verifyOtpHash(dto.code.trim(), otpRec.otpSalt, otpRec.otpHash);
    if (!valid) {
      await this.repo.incrementOtpAttempts(otpRec);
      throw new BadRequestException('Invalid or expired verification code.');
    }

    await this.repo.markOtpUsed(otpRec.id);

    const sbAdmin = this.supabase.getRequiredClient();
    const { error } = await sbAdmin.auth.admin.updateUserById(profile.authUserId, {
      password: dto.newPassword,
    });
    if (error) {
      throw new BadRequestException(`Failed updating password: ${error.message}`);
    }

    await this.audit.log({
      action: 'auth.password_reset_completed',
      resourceType: 'profile',
      resourceId: profile.id,
      metadata: { maskedPhone: this.maskPhone(targetPhone) },
      ipAddress: ip ?? null,
    });

    return { passwordUpdated: true };
  }

  async changePassword(
    user: AuthenticatedUser,
    dto: ChangePasswordDto,
    ip?: string
  ) {
    if (dto.currentPassword === dto.newPassword) {
      throw new BadRequestException(
        'New password must be different from your current password.'
      );
    }

    const profile = await this.repo.findProfileById(user.id);
    const authUserId = profile?.authUserId ?? user.authUserId;
    const email = profile?.email ?? user.email;
    if (!authUserId || !email) {
      throw new UnauthorizedException('User authentication record not found.');
    }

    // 1. Verify current password against Supabase Auth
    const verifyClient = this.supabase.createEphemeralAuthClient();
    const { error: verifyErr } = await verifyClient.auth.signInWithPassword({
      email,
      password: dto.currentPassword,
    });
    if (verifyErr) {
      throw new BadRequestException('Current password is incorrect.');
    }

    // 2. Update password in Supabase Auth via Admin API
    const sbAdmin = this.supabase.getRequiredClient();
    const { error: updateErr } = await sbAdmin.auth.admin.updateUserById(authUserId, {
      password: dto.newPassword,
    });
    if (updateErr) {
      throw new BadRequestException(`Failed updating password: ${updateErr.message}`);
    }

    // 3. Issue a fresh session signed with the new password
    const refreshClient = this.supabase.createEphemeralAuthClient();
    const { data: freshSession } = await refreshClient.auth.signInWithPassword({
      email,
      password: dto.newPassword,
    });

    await this.audit.log({
      actor: user,
      action: 'auth.password_changed',
      resourceType: 'profile',
      resourceId: user.id,
      metadata: { email },
      ipAddress: ip ?? null,
    });

    return {
      passwordUpdated: true,
      accessToken: freshSession?.session?.access_token,
      refreshToken: freshSession?.session?.refresh_token,
    };
  }

  async sanitizeProfile(profile: ProfileRecord) {
    const { subscription, plan } = await this.repo.getActiveSubscription(profile.id);
    return {
      id: profile.id,
      fullName: profile.fullName,
      username: profile.username,
      email: profile.email,
      phoneNumber: profile.phoneNumber ?? null,
      phoneVerified: Boolean(profile.phoneVerified),
      role: profile.roleSlug,
      avatarUrl: profile.avatarUrl,
      countryCode: profile.countryCode,
      languageCode: profile.languageCode,
      accountStatus: profile.accountStatus,
      emailVerified: profile.emailVerified,
      lastLoginAt: profile.lastLoginAt ?? null,
      createdAt: profile.createdAt,
      subscription: {
        planCode: subscription.planCode,
        planName: plan.name,
        status: subscription.status,
        expiresAt: subscription.expiresAt,
        maxOfflineDownloads: plan.maxOfflineDownloads,
        maxConcurrentDevices: plan.maxConcurrentDevices,
      },
    };
  }
}
