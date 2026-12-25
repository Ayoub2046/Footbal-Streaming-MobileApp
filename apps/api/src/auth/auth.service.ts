import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import {
  generateOpaqueToken,
  hashPassword,
  sha256Hex,
  signJwt,
  verifyPassword,
} from '../common/crypto.util';
import { AuthenticatedUser, ProfileRecord } from '../common/types';
import { DataStoreService } from '../database/data-store.service';
import {
  ForgotPasswordDto,
  LoginDto,
  RefreshTokenDto,
  RegisterDto,
  ResetPasswordDto,
} from './auth.dto';

interface LoginAttemptRecord {
  failures: number;
  lockedUntilMs: number;
  windowStartMs: number;
}

@Injectable()
export class AuthService {
  private readonly loginAttempts = new Map<string, LoginAttemptRecord>();

  constructor(
    private readonly store: DataStoreService,
    private readonly audit: AuditService
  ) {}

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
      rec.lockedUntilMs = now + 5 * 60_000; // 5-minute lockout
    }
  }

  private issueSession(profile: ProfileRecord, deviceName?: string, ip?: string) {
    const sessionId = `ses_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const refreshToken = generateOpaqueToken(32);
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

    this.store.sessions.push({
      id: sessionId,
      profileId: profile.id,
      refreshTokenHash: sha256Hex(refreshToken),
      deviceName: deviceName ?? 'SomStream Client',
      ipAddress: ip ?? null,
      expiresAt,
      revokedAt: null,
      createdAt: new Date().toISOString(),
    });

    const accessToken = signJwt({
      sub: profile.id,
      email: profile.email,
      role: profile.roleSlug,
      sid: sessionId,
    });

    return { accessToken, refreshToken, sessionId, expiresAt };
  }

  async register(dto: RegisterDto, ip?: string) {
    const email = dto.email.trim().toLowerCase();
    if (this.store.profiles.some((p) => p.email.toLowerCase() === email)) {
      throw new ConflictException('An account with this email already exists.');
    }

    const id = `usr_${Date.now()}`;
    const handleBase = dto.fullName
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .slice(0, 12);

    const profile: ProfileRecord = {
      id,
      roleSlug: 'customer', // NEVER accept role from client input
      fullName: dto.fullName.trim(),
      username: `@${handleBase || 'member'}${Math.floor(100 + Math.random() * 900)}`,
      email,
      passwordHash: hashPassword(dto.password),
      avatarUrl: '/images/avatar-default.jpg',
      countryCode: (dto.countryCode ?? 'SO').toUpperCase(),
      languageCode: 'en',
      accountStatus: 'active',
      emailVerified: false,
      createdAt: new Date().toISOString(),
    };

    this.store.profiles.push(profile);
    this.store.subscriptions.push({
      id: `sub_${Date.now()}`,
      profileId: profile.id,
      planCode: 'free',
      status: 'free',
      startedAt: new Date().toISOString(),
      expiresAt: null,
      autoRenew: false,
    });

    const session = this.issueSession(profile, dto.deviceName, ip);

    await this.audit.log({
      actor: {
        id: profile.id,
        email: profile.email,
        fullName: profile.fullName,
        username: profile.username,
        role: profile.roleSlug,
        countryCode: profile.countryCode,
        accountStatus: profile.accountStatus,
      },
      action: 'auth.register',
      resourceType: 'profile',
      resourceId: profile.id,
      ipAddress: ip ?? null,
    });

    return {
      accessToken: session.accessToken,
      refreshToken: session.refreshToken,
      tokenType: 'Bearer',
      user: this.sanitizeProfile(profile),
    };
  }

  async login(dto: LoginDto, ip?: string) {
    const email = dto.email.trim().toLowerCase();
    const attemptKey = `${email}|${ip ?? 'local'}`;
    this.checkBruteForce(attemptKey);

    const profile = this.store.profiles.find((p) => p.email.toLowerCase() === email);
    if (!profile || !verifyPassword(dto.password, profile.passwordHash)) {
      this.recordFailedLogin(attemptKey);
      await this.audit.log({
        action: 'auth.login_failed',
        resourceType: 'profile',
        metadata: { email },
        ipAddress: ip ?? null,
      });
      throw new UnauthorizedException('Invalid email or password.');
    }

    if (profile.accountStatus === 'suspended') {
      throw new ForbiddenException('Account is suspended. Contact SomStream support.');
    }

    this.loginAttempts.delete(attemptKey);
    const session = this.issueSession(profile, dto.deviceName, ip);

    await this.audit.log({
      actor: {
        id: profile.id,
        email: profile.email,
        fullName: profile.fullName,
        username: profile.username,
        role: profile.roleSlug,
        sessionId: session.sessionId,
        countryCode: profile.countryCode,
        accountStatus: profile.accountStatus,
      },
      action: 'auth.login',
      resourceType: 'session',
      resourceId: session.sessionId,
      ipAddress: ip ?? null,
    });

    return {
      accessToken: session.accessToken,
      refreshToken: session.refreshToken,
      tokenType: 'Bearer',
      user: this.sanitizeProfile(profile),
    };
  }

  async refresh(dto: RefreshTokenDto, ip?: string) {
    const hash = sha256Hex(dto.refreshToken);
    const existing = this.store.sessions.find((s) => s.refreshTokenHash === hash);
    if (!existing || existing.revokedAt || Date.parse(existing.expiresAt) < Date.now()) {
      throw new UnauthorizedException('Refresh token is invalid, expired, or revoked.');
    }

    const profile = this.store.profiles.find((p) => p.id === existing.profileId);
    if (!profile || profile.accountStatus === 'suspended') {
      throw new ForbiddenException('Account unavailable.');
    }

    // Rotate refresh token: revoke old session and issue a fresh pair
    existing.revokedAt = new Date().toISOString();
    const rotated = this.issueSession(profile, existing.deviceName, ip);

    await this.audit.log({
      actor: {
        id: profile.id,
        email: profile.email,
        fullName: profile.fullName,
        username: profile.username,
        role: profile.roleSlug,
        sessionId: rotated.sessionId,
        countryCode: profile.countryCode,
        accountStatus: profile.accountStatus,
      },
      action: 'auth.refresh_rotated',
      resourceType: 'session',
      resourceId: rotated.sessionId,
      metadata: { revokedSessionId: existing.id },
      ipAddress: ip ?? null,
    });

    return {
      accessToken: rotated.accessToken,
      refreshToken: rotated.refreshToken,
      tokenType: 'Bearer',
    };
  }

  async logout(user: AuthenticatedUser, ip?: string) {
    const now = new Date().toISOString();
    if (user.sessionId) {
      const target = this.store.sessions.find((s) => s.id === user.sessionId);
      if (target) target.revokedAt = now;
    } else {
      this.store.sessions
        .filter((s) => s.profileId === user.id && !s.revokedAt)
        .forEach((s) => {
          s.revokedAt = now;
        });
    }

    await this.audit.log({
      actor: user,
      action: 'auth.logout',
      resourceType: 'session',
      resourceId: user.sessionId ?? user.id,
      ipAddress: ip ?? null,
    });

    return { loggedOut: true };
  }

  async forgotPassword(dto: ForgotPasswordDto, ip?: string) {
    const email = dto.email.trim().toLowerCase();
    const profile = this.store.profiles.find((p) => p.email.toLowerCase() === email);
    // Avoid user enumeration: always return generic confirmation
    let devResetCode: string | undefined;
    if (profile) {
      const code = String(Math.floor(100000 + Math.random() * 900000));
      this.store.passwordResets.push({
        id: `rst_${Date.now()}`,
        profileId: profile.id,
        email,
        codeHash: sha256Hex(code),
        expiresAt: new Date(Date.now() + 15 * 60_000).toISOString(),
        usedAt: null,
      });
      if (process.env.NODE_ENV !== 'production') {
        devResetCode = code;
      }
      await this.audit.log({
        action: 'auth.forgot_password_requested',
        resourceType: 'profile',
        resourceId: profile.id,
        ipAddress: ip ?? null,
      });
    }

    return {
      message: 'If an account matches this email, a 6-digit password reset code has been issued.',
      ...(devResetCode ? { testModeResetCode: devResetCode } : {}),
    };
  }

  async resetPassword(dto: ResetPasswordDto, ip?: string) {
    const email = dto.email.trim().toLowerCase();
    const codeHash = sha256Hex(dto.code.trim());
    const resetRec = this.store.passwordResets.find(
      (r) =>
        r.email === email &&
        r.codeHash === codeHash &&
        !r.usedAt &&
        Date.parse(r.expiresAt) > Date.now()
    );
    if (!resetRec) {
      throw new BadRequestException('Invalid or expired verification code.');
    }

    const profile = this.store.profiles.find((p) => p.id === resetRec.profileId);
    if (!profile) {
      throw new BadRequestException('Account not found.');
    }

    profile.passwordHash = hashPassword(dto.newPassword);
    resetRec.usedAt = new Date().toISOString();

    // Revoke all existing sessions on password reset
    const now = new Date().toISOString();
    this.store.sessions
      .filter((s) => s.profileId === profile.id && !s.revokedAt)
      .forEach((s) => {
        s.revokedAt = now;
      });

    await this.audit.log({
      action: 'auth.password_reset_completed',
      resourceType: 'profile',
      resourceId: profile.id,
      ipAddress: ip ?? null,
    });

    return { passwordUpdated: true };
  }

  sanitizeProfile(profile: ProfileRecord) {
    const { subscription, plan } = this.store.getActiveSubscription(profile.id);
    return {
      id: profile.id,
      fullName: profile.fullName,
      username: profile.username,
      email: profile.email,
      role: profile.roleSlug,
      avatarUrl: profile.avatarUrl,
      countryCode: profile.countryCode,
      languageCode: profile.languageCode,
      accountStatus: profile.accountStatus,
      emailVerified: profile.emailVerified,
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
