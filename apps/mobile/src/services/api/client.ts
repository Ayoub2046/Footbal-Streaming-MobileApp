import { Platform } from 'react-native';
import {
  deleteRefreshToken,
  deleteSecureToken,
  getRefreshToken,
  getSecureToken,
  saveRefreshToken,
  saveSecureToken,
} from '../storage/secureStorage';

/**
 * SomStream Production Backend API Client with Direct Live Supabase HTTPS Fallback.
 * - Uses NestJS Backend API (`EXPO_PUBLIC_API_URL`) first when reachable.
 * - If the custom API domain is unreachable (e.g. UnknownHostException on a physical device
 *   before custom domain deployment), transparently falls back to the live Supabase HTTPS API
 *   using ONLY the public publishable key (`EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`).
 * - Never embeds admin secrets, Supabase secret/service_role keys, SMS keys, or EVC secrets.
 */
function resolveDefaultApiUrl(): string {
  const configured = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (configured) return configured.replace(/\/+$/, '');
  if (__DEV__) {
    return Platform.OS === 'android'
      ? 'http://10.0.2.2:4000'
      : 'http://127.0.0.1:4000';
  }
  return 'https://api.somstream.com';
}

function getSupabasePublicConfig(): { url: string; key: string } | null {
  const url = (
    process.env.EXPO_PUBLIC_SUPABASE_URL ?? 'https://lrwtahissaolbizahafj.supabase.co'
  )
    .trim()
    .replace(/\/+$/, '');
  const key = (
    process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ??
    'sb_publishable_5ZZ5yHLsDfjKFYOuMVeIXA_TzTN57r6'
  ).trim();
  if (!url || !key) return null;
  return { url, key };
}

function isHostUnreachableError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  return (
    msg.includes('unknownhostexception') ||
    msg.includes('unable to resolve host') ||
    msg.includes('fetch failed') ||
    msg.includes('network request failed') ||
    msg.includes('failed to fetch') ||
    msg.includes('econnrefused') ||
    msg.includes('enotfound') ||
    msg.includes('aborted') ||
    msg.includes('abort') ||
    msg.includes('timed out')
  );
}

export const API_ENDPOINTS = {
  health: '/api/health',
  login: '/api/auth/login',
  register: '/api/auth/register',
  verifyPhoneOtp: '/api/auth/verify-phone-otp',
  resendPhoneOtp: '/api/auth/resend-phone-otp',
  refresh: '/api/auth/refresh',
  logout: '/api/auth/logout',
  forgotPassword: '/api/auth/forgot-password',
  resetPassword: '/api/auth/reset-password',
  changePassword: '/api/auth/change-password',
  appConfig: '/api/app-config',
  channels: '/api/channels',
  channelById: (id: string) => `/api/channels/${id}`,
  movies: '/api/movies',
  freeMovies: '/api/movies/free',
  movieById: (id: string) => `/api/movies/${id}`,
  series: '/api/series',
  sportsMatches: '/api/sports/matches',
  currentUser: '/api/users/me',
  userDownloads: '/api/users/me/downloads',
  userFavorites: '/api/users/me/favorites',
  userFavoritesToggle: '/api/users/me/favorites/toggle',
  userWatchHistory: '/api/users/me/watch-history',
  userNotifications: '/api/users/me/notifications',
  userPayments: '/api/users/me/payments',
  authorizePlayback: '/api/playback/authorize',
  authorizeDownload: '/api/downloads/authorize',
  evcCheckoutConfig: '/api/payments/evc/checkout-config',
  evcInitiate: '/api/payments/evc/initiate',
  evcStatus: (ref: string) => `/api/payments/evc/status/${encodeURIComponent(ref)}`,
} as const;

export interface BackendUserProfile {
  id: string;
  fullName: string;
  username: string;
  email: string;
  phoneNumber?: string | null;
  phoneVerified?: boolean;
  avatarUrl?: string | null;
  bio?: string | null;
  favoriteClubId?: string | null;
  role: string;
  countryCode: string;
  subscription?: {
    planCode: string;
    planName: string;
    status: string;
    expiresAt: string | null;
  };
}

export interface UpdateProfilePayload {
  fullName?: string;
  username?: string;
  phoneNumber?: string;
  countryCode?: string;
  bio?: string;
  favoriteClubId?: string;
  avatarUrl?: string;
}

export interface AppBrandingConfig {
  welcomeBackgroundUrl: string;
  homeBackgroundUrl: string;
  heroTitle: string;
  heroSubtitle: string;
  updatedAt: string;
}

export interface AuthResponsePayload {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  user: BackendUserProfile;
}

export interface RegisterOtpResponsePayload {
  requiresPhoneVerification: boolean;
  phoneNumber: string;
  maskedPhone: string;
  otpExpiresInSeconds: number;
  smsDeliveryStatus: string;
  isMockSmsMode: boolean;
  testModeOtpCode?: string;
  accessToken?: string;
  refreshToken?: string;
  user: BackendUserProfile;
}

export interface VerifyPhoneOtpResponsePayload {
  phoneVerified: boolean;
  accessToken?: string;
  refreshToken?: string;
  tokenType?: string;
  user: BackendUserProfile;
}

export interface PlaybackAuthorizationResponse {
  authorized: boolean;
  entitlementId: string;
  signedStreamUrl: string;
  playableStreamUrl?: string;
  expiresAt: string;
  adaptiveBitrate: boolean;
  drmProtected: boolean;
}

export interface DownloadAuthorizationResponse {
  authorized: boolean;
  downloadId: string;
  entitlementId: string;
  movieId: string;
  signedDownloadUrl: string;
  downloadMediaUrl: string;
  transferUrlExpiresAt: string;
  drmProtected: boolean;
  drmLicenseExpiresAt: string | null;
  fileSizeMb: number;
}

export interface EvcCheckoutConfig {
  provider: string;
  isTestMode: boolean;
  modeBanner: string;
  merchant: {
    businessName: string;
    receivingNumber: string;
    currency: string;
    status: string;
    apiIntegrationStatus: string;
  };
  plans: {
    id: string;
    code: 'free' | 'weekly' | 'monthly' | 'yearly';
    name: string;
    description: string;
    priceCents: number;
    currency: string;
    durationDays: number | null;
    features: string[];
  }[];
}

export interface EvcPaymentRecordDto {
  id: string;
  planCode: 'weekly' | 'monthly' | 'yearly';
  referenceId: string;
  payerPhone: string;
  amountCents: number;
  currency: string;
  status: 'CREATED' | 'PENDING' | 'SUCCESS' | 'FAILED' | 'CANCELLED' | 'EXPIRED' | 'REFUNDED';
  merchantBusinessNameSnapshot: string;
  merchantReceivingNumberSnapshot: string;
  isTestMode: boolean;
  failureReason: string | null;
  expiresAt: string;
  verifiedAt: string | null;
  createdAt: string;
}

class HttpStatusError extends Error {
  public readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'HttpStatusError';
    this.status = status;
  }
}

export function isAuthInvalidError(err: unknown): boolean {
  if (err instanceof HttpStatusError && (err.status === 401 || err.status === 403)) {
    return true;
  }
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  return (
    msg.includes('invalid_grant') ||
    msg.includes('refresh_token_not_found') ||
    msg.includes('invalid refresh token') ||
    msg.includes('jwt expired') ||
    msg.includes('invalid jwt') ||
    msg.includes('session_not_found') ||
    msg.includes('user_not_found')
  );
}

export class SomStreamApiClient {
  public readonly baseUrl: string;
  private refreshInFlight: Promise<'refreshed' | 'invalid' | 'offline'> | null = null;

  constructor(baseUrl = resolveDefaultApiUrl()) {
    this.baseUrl = baseUrl;
  }

  public isConnected(): boolean {
    return this.baseUrl.startsWith('http://') || this.baseUrl.startsWith('https://');
  }

  private async supabaseFetch<T>(
    path: string,
    init?: RequestInit & { accessToken?: string | null }
  ): Promise<T> {
    const cfg = getSupabasePublicConfig();
    if (!cfg) {
      throw new Error('Supabase connection is not configured.');
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const bearer = init?.accessToken || cfg.key;
      const response = await fetch(`${cfg.url}${path}`, {
        ...init,
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          apikey: cfg.key,
          Authorization: `Bearer ${bearer}`,
          ...(init?.headers ?? {}),
        },
      });
      const text = await response.text();
      const parsed = text ? JSON.parse(text) : null;
      if (!response.ok) {
        const msg =
          parsed?.error_description ||
          parsed?.msg ||
          parsed?.message ||
          `Supabase error (HTTP ${response.status})`;
        throw new HttpStatusError(String(msg), response.status);
      }
      return parsed as T;
    } finally {
      clearTimeout(timer);
    }
  }

  public async request<T>(
    path: string,
    init?: RequestInit & { timeoutMs?: number; skipAuth?: boolean }
  ): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), init?.timeoutMs ?? 6500);
    try {
      const token = init?.skipAuth ? null : await getSecureToken();
      const response = await fetch(`${this.baseUrl}${path}`, {
        ...init,
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(init?.headers ?? {}),
        },
      });

      const text = await response.text();
      const parsed = text ? JSON.parse(text) : null;

      if (!response.ok) {
        const msg = parsed?.message
          ? Array.isArray(parsed.message)
            ? parsed.message.join('. ')
            : String(parsed.message)
          : `Request failed (HTTP ${response.status})`;
        throw new HttpStatusError(msg, response.status);
      }

      return parsed as T;
    } finally {
      clearTimeout(timer);
    }
  }

  private buildProfileFromSupabaseUser(
    sbUser: any,
    dbProfile?: any,
    dbSub?: any
  ): BackendUserProfile {
    const meta = sbUser?.user_metadata ?? {};
    const email = dbProfile?.email ?? sbUser?.email ?? '';
    const fullName =
      meta.full_name ?? dbProfile?.full_name ?? email.split('@')[0] ?? 'SomStream Member';
    const rawHandle =
      meta.username ??
      dbProfile?.username ??
      `@${fullName.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12)}`;
    const username = rawHandle.startsWith('@') ? rawHandle : `@${rawHandle}`;
    const planCode = dbSub?.subscription_plans?.code ?? 'free';
    const planName = dbSub?.subscription_plans?.name ?? 'Free Tier';
    return {
      id: dbProfile?.id ?? sbUser?.id ?? 'usr_live',
      fullName,
      username,
      email,
      phoneNumber: meta.phone_number ?? dbProfile?.phone_number ?? null,
      phoneVerified: Boolean(meta.phone_verified ?? true),
      avatarUrl: meta.avatar_url ?? dbProfile?.avatar_url ?? null,
      bio: meta.bio ?? null,
      favoriteClubId: meta.favorite_club_id ?? null,
      role: 'customer',
      countryCode: meta.country_code ?? dbProfile?.country_code ?? 'SO',
      subscription: {
        planCode,
        planName,
        status: dbSub?.status ?? 'free',
        expiresAt: dbSub?.expires_at ?? null,
      },
    };
  }

  async login(identifier: string, password: string): Promise<AuthResponsePayload> {
    const clean = identifier.trim();
    try {
      const data = await this.request<AuthResponsePayload>(API_ENDPOINTS.login, {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify({
          identifier: clean,
          ...(clean.includes('@') ? { email: clean } : { phoneNumber: clean }),
          password,
          deviceName: `SomStream ${Platform.OS}`,
        }),
      });
      await saveSecureToken(data.accessToken);
      if (data.refreshToken) {
        await saveRefreshToken(data.refreshToken);
      }
      return data;
    } catch (err) {
      if (!isHostUnreachableError(err)) throw err;

      // Direct Live Supabase Auth HTTPS fallback when custom NestJS domain is not deployed yet
      if (!clean.includes('@')) {
        throw new Error(
          'Please sign in with your email address (e.g. ayoubadamupdy@gmail.com) while connecting directly to Supabase.'
        );
      }

      const authRes = await this.supabaseFetch<any>('/auth/v1/token?grant_type=password', {
        method: 'POST',
        body: JSON.stringify({ email: clean.toLowerCase(), password }),
      });

      const accessToken: string = authRes.access_token;
      const refreshToken: string = authRes.refresh_token;
      await saveSecureToken(accessToken);
      if (refreshToken) await saveRefreshToken(refreshToken);

      let dbProf: any = null;
      let dbSub: any = null;
      try {
        const profRows = await this.supabaseFetch<any[]>(
          `/rest/v1/profiles?auth_user_id=eq.${encodeURIComponent(authRes.user.id)}&select=*`,
          { accessToken }
        );
        dbProf = profRows?.[0] ?? null;
        if (dbProf?.id) {
          const subRows = await this.supabaseFetch<any[]>(
            `/rest/v1/subscriptions?profile_id=eq.${encodeURIComponent(dbProf.id)}&select=*,subscription_plans(code,name)&order=created_at.desc&limit=1`,
            { accessToken }
          );
          dbSub = subRows?.[0] ?? null;
        }
      } catch {
        // Use auth metadata if profile query is unavailable
      }

      return {
        accessToken,
        refreshToken,
        tokenType: 'Bearer',
        user: this.buildProfileFromSupabaseUser(authRes.user, dbProf, dbSub),
      };
    }
  }

  async register(
    fullName: string,
    email: string,
    phoneNumber: string,
    password: string
  ): Promise<RegisterOtpResponsePayload> {
    const cleanEmail = email.trim().toLowerCase();
    const cleanPhone = phoneNumber.trim();
    const cleanName = fullName.trim();

    try {
      return await this.request<RegisterOtpResponsePayload>(API_ENDPOINTS.register, {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify({
          fullName: cleanName,
          email: cleanEmail,
          phoneNumber: cleanPhone,
          password,
          deviceName: `SomStream ${Platform.OS}`,
        }),
      });
    } catch (err) {
      if (!isHostUnreachableError(err)) throw err;

      // Direct Live Supabase Auth Sign-Up fallback when NestJS backend host isn't deployed yet
      const signUpRes = await this.supabaseFetch<any>('/auth/v1/signup', {
        method: 'POST',
        body: JSON.stringify({
          email: cleanEmail,
          password,
          data: {
            full_name: cleanName,
            phone_number: cleanPhone,
            phone_verified: false,
          },
        }),
      });

      const accessToken: string | undefined = signUpRes.access_token;
      const refreshToken: string | undefined = signUpRes.refresh_token;
      if (accessToken) await saveSecureToken(accessToken);
      if (refreshToken) await saveRefreshToken(refreshToken);

      const userObj = signUpRes.user ?? signUpRes;
      return {
        requiresPhoneVerification: !accessToken,
        phoneNumber: cleanPhone,
        maskedPhone: cleanPhone,
        otpExpiresInSeconds: 300,
        smsDeliveryStatus: 'supabase_direct',
        isMockSmsMode: false,
        accessToken,
        refreshToken,
        user: this.buildProfileFromSupabaseUser(userObj),
      };
    }
  }

  async verifyPhoneOtp(
    phoneNumber: string,
    otpCode: string,
    password?: string
  ): Promise<VerifyPhoneOtpResponsePayload> {
    const data = await this.request<VerifyPhoneOtpResponsePayload>(
      API_ENDPOINTS.verifyPhoneOtp,
      {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify({
          phoneNumber: phoneNumber.trim(),
          otpCode: otpCode.trim(),
          ...(password ? { password } : {}),
        }),
      }
    );
    if (data.accessToken) {
      await saveSecureToken(data.accessToken);
    }
    if (data.refreshToken) {
      await saveRefreshToken(data.refreshToken);
    }
    return data;
  }

  async resendPhoneOtp(phoneNumber: string) {
    return this.request<{
      message: string;
      otpExpiresInSeconds?: number;
      isMockSmsMode?: boolean;
      testModeOtpCode?: string;
    }>(API_ENDPOINTS.resendPhoneOtp, {
      method: 'POST',
      skipAuth: true,
      body: JSON.stringify({ phoneNumber: phoneNumber.trim() }),
    });
  }

  async resendEmailConfirmation(email: string): Promise<{ sent: boolean; message: string }> {
    const cleanEmail = email.trim().toLowerCase();
    await this.supabaseFetch<any>('/auth/v1/resend', {
      method: 'POST',
      body: JSON.stringify({ type: 'signup', email: cleanEmail }),
    });
    return {
      sent: true,
      message: `Confirmation email resent to ${cleanEmail}. Check your inbox and spam folder.`,
    };
  }

  async logout(): Promise<void> {
    try {
      await this.request(API_ENDPOINTS.logout, { method: 'POST', timeoutMs: 3000 });
    } catch {
      // Clear local credentials even if offline
    }
    await deleteSecureToken();
    await deleteRefreshToken();
  }

  async refreshTokensDetailed(): Promise<'refreshed' | 'invalid' | 'offline'> {
    if (this.refreshInFlight) {
      return this.refreshInFlight;
    }

    const runner = (async (): Promise<'refreshed' | 'invalid' | 'offline'> => {
      const refreshToken = await getRefreshToken();
      if (!refreshToken) return 'invalid';

      try {
        const data = await this.request<{ accessToken: string; refreshToken: string }>(
          API_ENDPOINTS.refresh,
          {
            method: 'POST',
            skipAuth: true,
            body: JSON.stringify({ refreshToken }),
          }
        );
        await saveSecureToken(data.accessToken);
        if (data.refreshToken) await saveRefreshToken(data.refreshToken);
        return 'refreshed';
      } catch (err) {
        if (!isHostUnreachableError(err)) {
          return isAuthInvalidError(err) ? 'invalid' : 'offline';
        }
        try {
          const res = await this.supabaseFetch<any>('/auth/v1/token?grant_type=refresh_token', {
            method: 'POST',
            body: JSON.stringify({ refresh_token: refreshToken }),
          });
          if (res?.access_token) {
            await saveSecureToken(res.access_token);
            if (res.refresh_token) await saveRefreshToken(res.refresh_token);
            return 'refreshed';
          }
          return 'invalid';
        } catch (sbErr) {
          if (isHostUnreachableError(sbErr)) return 'offline';
          return isAuthInvalidError(sbErr) ? 'invalid' : 'offline';
        }
      }
    })();

    this.refreshInFlight = runner;
    try {
      return await runner;
    } finally {
      this.refreshInFlight = null;
    }
  }

  async refreshTokens(): Promise<boolean> {
    return (await this.refreshTokensDetailed()) === 'refreshed';
  }

  private async fetchMeDirectSupabase(): Promise<BackendUserProfile> {
    let token = await getSecureToken();
    if (!token) {
      const refreshed = await this.refreshTokens();
      if (refreshed) {
        token = await getSecureToken();
      }
    }
    if (!token) {
      throw new HttpStatusError('Not authenticated.', 401);
    }

    let sbUser: any;
    try {
      sbUser = await this.supabaseFetch<any>('/auth/v1/user', { accessToken: token });
    } catch (err) {
      if (isAuthInvalidError(err)) {
        const refreshed = await this.refreshTokens();
        if (refreshed) {
          const freshToken = await getSecureToken();
          if (freshToken) {
            token = freshToken;
            sbUser = await this.supabaseFetch<any>('/auth/v1/user', { accessToken: token });
          } else {
            throw err;
          }
        } else {
          throw err;
        }
      } else {
        throw err;
      }
    }

    const profRows = await this.supabaseFetch<any[]>(
      `/rest/v1/profiles?auth_user_id=eq.${encodeURIComponent(sbUser.id)}&select=*`,
      { accessToken: token }
    ).catch(() => []);
    const dbProf = profRows?.[0] ?? null;
    let dbSub: any = null;
    if (dbProf?.id) {
      const subRows = await this.supabaseFetch<any[]>(
        `/rest/v1/subscriptions?profile_id=eq.${encodeURIComponent(dbProf.id)}&select=*,subscription_plans(code,name)&order=created_at.desc&limit=1`,
        { accessToken: token }
      ).catch(() => []);
      dbSub = subRows?.[0] ?? null;
    }
    return this.buildProfileFromSupabaseUser(sbUser, dbProf, dbSub);
  }

  async fetchMe() {
    try {
      return await this.request<BackendUserProfile>(API_ENDPOINTS.currentUser);
    } catch (err) {
      if (isHostUnreachableError(err)) {
        return this.fetchMeDirectSupabase();
      }
      if (isAuthInvalidError(err)) {
        const refreshed = await this.refreshTokens();
        if (refreshed) {
          return this.request<BackendUserProfile>(API_ENDPOINTS.currentUser);
        }
      }
      throw err;
    }
  }

  async updateProfile(patch: UpdateProfilePayload): Promise<BackendUserProfile> {
    try {
      return await this.request<BackendUserProfile>(API_ENDPOINTS.currentUser, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
    } catch (err) {
      if (!isHostUnreachableError(err)) throw err;

      // Direct Live Supabase Profile Sync (Auth user_metadata + profiles table)
      let token = await getSecureToken();
      if (!token) {
        const refreshed = await this.refreshTokens();
        if (refreshed) token = await getSecureToken();
      }
      if (!token) {
        throw new HttpStatusError('Please sign in again to update your profile.', 401);
      }

      const metaUpdate: Record<string, unknown> = {};
      if (patch.fullName !== undefined) metaUpdate.full_name = patch.fullName.trim();
      if (patch.username !== undefined) {
        const cleanUser = patch.username.trim();
        metaUpdate.username = cleanUser.startsWith('@') ? cleanUser : `@${cleanUser}`;
      }
      if (patch.phoneNumber !== undefined) metaUpdate.phone_number = patch.phoneNumber.trim();
      if (patch.countryCode !== undefined) metaUpdate.country_code = patch.countryCode.trim();
      if (patch.bio !== undefined) metaUpdate.bio = patch.bio.trim();
      if (patch.favoriteClubId !== undefined) metaUpdate.favorite_club_id = patch.favoriteClubId;
      if (patch.avatarUrl !== undefined) metaUpdate.avatar_url = patch.avatarUrl.trim();

      let updatedSbUser: any;
      try {
        updatedSbUser = await this.supabaseFetch<any>('/auth/v1/user', {
          method: 'PUT',
          accessToken: token,
          body: JSON.stringify({ data: metaUpdate }),
        });
      } catch (updateErr) {
        if (isAuthInvalidError(updateErr)) {
          const refreshed = await this.refreshTokens();
          const freshToken = refreshed ? await getSecureToken() : null;
          if (!freshToken) throw updateErr;
          token = freshToken;
          updatedSbUser = await this.supabaseFetch<any>('/auth/v1/user', {
            method: 'PUT',
            accessToken: token,
            body: JSON.stringify({ data: metaUpdate }),
          });
        } else {
          throw updateErr;
        }
      }

      const dbPatch: Record<string, unknown> = {};
      if (patch.fullName !== undefined) dbPatch.full_name = patch.fullName.trim();
      if (patch.countryCode !== undefined) dbPatch.country_code = patch.countryCode.trim();
      if (patch.avatarUrl !== undefined) dbPatch.avatar_url = patch.avatarUrl.trim();

      if (Object.keys(dbPatch).length > 0 && updatedSbUser?.id) {
        await this.supabaseFetch(
          `/rest/v1/profiles?auth_user_id=eq.${encodeURIComponent(updatedSbUser.id)}`,
          {
            method: 'PATCH',
            accessToken: token,
            body: JSON.stringify(dbPatch),
          }
        ).catch(() => {
          // Auth metadata already succeeded; ignore optional RLS/column mismatch
        });
      }

      return this.buildProfileFromSupabaseUser(updatedSbUser);
    }
  }

  async uploadAvatarImage(dataUrl: string): Promise<string> {
    let token = await getSecureToken();
    if (!token) {
      const refreshed = await this.refreshTokens();
      if (refreshed) token = await getSecureToken();
    }
    if (!token) {
      throw new HttpStatusError('Please sign in again to upload a profile photo.', 401);
    }

    const doUpload = async (bearer: string) =>
      this.supabaseFetch<{ uploaded: boolean; avatarUrl: string }>('/functions/v1/upload-avatar', {
        method: 'POST',
        accessToken: bearer,
        body: JSON.stringify({ dataUrl }),
      });

    try {
      const res = await doUpload(token);
      if (!res?.avatarUrl) throw new Error('Avatar upload did not return a URL.');
      return res.avatarUrl;
    } catch (err) {
      if (isAuthInvalidError(err)) {
        const refreshed = await this.refreshTokens();
        const freshToken = refreshed ? await getSecureToken() : null;
        if (freshToken) {
          const retryRes = await doUpload(freshToken);
          if (retryRes?.avatarUrl) return retryRes.avatarUrl;
        }
      }
      throw err;
    }
  }

  async forgotPassword(phoneOrEmail: string) {
    const clean = phoneOrEmail.trim();
    try {
      return await this.request<{
        message: string;
        otpExpiresInSeconds?: number;
        isMockSmsMode?: boolean;
        testModeResetCode?: string;
      }>(API_ENDPOINTS.forgotPassword, {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify(
          clean.includes('@') ? { email: clean } : { phoneNumber: clean }
        ),
      });
    } catch (err) {
      if (!isHostUnreachableError(err)) throw err;
      if (clean.includes('@')) {
        await this.supabaseFetch('/auth/v1/recover', {
          method: 'POST',
          body: JSON.stringify({ email: clean.toLowerCase() }),
        });
      }
      return {
        message: 'If an account matches, a password recovery notification has been sent.',
      };
    }
  }

  async resetPassword(phoneOrEmail: string, code: string, newPassword: string) {
    const clean = phoneOrEmail.trim();
    return this.request<{ passwordUpdated: boolean }>(API_ENDPOINTS.resetPassword, {
      method: 'POST',
      skipAuth: true,
      body: JSON.stringify({
        ...(clean.includes('@') ? { email: clean } : { phoneNumber: clean }),
        code: code.trim(),
        newPassword,
      }),
    });
  }

  async changePassword(
    currentPassword: string,
    newPassword: string,
    userEmail?: string
  ): Promise<{ passwordUpdated: boolean }> {
    try {
      const res = await this.request<{
        passwordUpdated: boolean;
        accessToken?: string;
        refreshToken?: string;
      }>(API_ENDPOINTS.changePassword, {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      if (res.accessToken) await saveSecureToken(res.accessToken);
      if (res.refreshToken) await saveRefreshToken(res.refreshToken);
      return { passwordUpdated: Boolean(res.passwordUpdated) };
    } catch (err) {
      if (!isHostUnreachableError(err)) throw err;

      // Direct Live Supabase Auth HTTPS password update fallback
      const storedToken = await getSecureToken();
      let email = userEmail?.trim().toLowerCase() ?? '';
      if (!email && storedToken) {
        const sbUser = await this.supabaseFetch<any>('/auth/v1/user', {
          accessToken: storedToken,
        });
        email = String(sbUser?.email ?? '').toLowerCase();
      }
      if (!email) {
        throw new Error('Please sign in again before changing your password.');
      }

      // 1. Verify current password directly with Supabase Auth
      let verifiedToken = '';
      try {
        const verifyRes = await this.supabaseFetch<any>(
          '/auth/v1/token?grant_type=password',
          {
            method: 'POST',
            body: JSON.stringify({ email, password: currentPassword }),
          }
        );
        verifiedToken = verifyRes.access_token;
      } catch {
        throw new Error('Current password is incorrect.');
      }

      // 2. Update the user password in Supabase Auth
      await this.supabaseFetch<any>('/auth/v1/user', {
        method: 'PUT',
        accessToken: verifiedToken,
        body: JSON.stringify({ password: newPassword }),
      });

      // 3. Re-authenticate with the new password so stored session tokens stay valid
      const freshRes = await this.supabaseFetch<any>(
        '/auth/v1/token?grant_type=password',
        {
          method: 'POST',
          body: JSON.stringify({ email, password: newPassword }),
        }
      );
      if (freshRes?.access_token) await saveSecureToken(freshRes.access_token);
      if (freshRes?.refresh_token) await saveRefreshToken(freshRes.refresh_token);

      return { passwordUpdated: true };
    }
  }

  async fetchAppBranding(): Promise<AppBrandingConfig | null> {
    try {
      return await this.request<AppBrandingConfig>(API_ENDPOINTS.appConfig, {
        skipAuth: true,
        timeoutMs: 5000,
      });
    } catch (err) {
      if (!isHostUnreachableError(err)) return null;
      const cfg = getSupabasePublicConfig();
      if (!cfg) return null;
      try {
        const res = await fetch(
          `${cfg.url}/storage/v1/object/public/somstream-media/config/branding.json?t=${Date.now()}`
        );
        if (!res.ok) return null;
        return (await res.json()) as AppBrandingConfig;
      } catch {
        return null;
      }
    }
  }

  async authorizePlayback(
    contentType: 'movie' | 'episode' | 'channel',
    contentId: string,
    preferredQuality?: string
  ): Promise<PlaybackAuthorizationResponse> {
    return this.request<PlaybackAuthorizationResponse>(API_ENDPOINTS.authorizePlayback, {
      method: 'POST',
      body: JSON.stringify({
        contentType,
        contentId,
        preferredQuality,
        platform: Platform.OS === 'ios' ? 'ios' : Platform.OS === 'android' ? 'android' : 'web',
      }),
    });
  }

  async authorizeDownload(movieId: string): Promise<DownloadAuthorizationResponse> {
    return this.request<DownloadAuthorizationResponse>(API_ENDPOINTS.authorizeDownload, {
      method: 'POST',
      body: JSON.stringify({
        contentType: 'movie',
        contentId: movieId,
        platform: Platform.OS === 'ios' ? 'ios' : Platform.OS === 'android' ? 'android' : 'web',
      }),
    });
  }

  async getEvcCheckoutConfig(): Promise<EvcCheckoutConfig> {
    try {
      return await this.request<EvcCheckoutConfig>(API_ENDPOINTS.evcCheckoutConfig, {
        skipAuth: true,
        timeoutMs: 5000,
      });
    } catch (err) {
      if (!isHostUnreachableError(err)) throw err;

      // Live Supabase fallback: read authoritative subscription_plans + public evc-checkout.json (zero secrets)
      const cfg = getSupabasePublicConfig();
      const [planRows, storageCfg] = await Promise.all([
        this.supabaseFetch<any[]>(
          '/rest/v1/subscription_plans?is_active=eq.true&select=*&order=price_cents.asc'
        ).catch(() => []),
        cfg
          ? fetch(
              `${cfg.url}/storage/v1/object/public/somstream-media/config/evc-checkout.json?t=${Date.now()}`
            )
              .then((r) => (r.ok ? r.json() : null))
              .catch(() => null)
          : Promise.resolve(null),
      ]);

      const plans =
        Array.isArray(planRows) && planRows.length > 0
          ? planRows.map((p: any) => ({
              code: String(p.code),
              name: String(p.name),
              priceCents: Number(p.price_cents ?? 0),
              currency: String(p.currency ?? 'USD'),
              durationDays: p.duration_days !== null ? Number(p.duration_days) : null,
            }))
          : storageCfg?.plans ?? [
              { code: 'free', name: 'Free Tier', priceCents: 0, currency: 'USD', durationDays: null },
              { code: 'weekly', name: 'Weekly Pass', priceCents: 299, currency: 'USD', durationDays: 7 },
              { code: 'monthly', name: 'Monthly Premium', priceCents: 300, currency: 'USD', durationDays: 30 },
              { code: 'yearly', name: 'Yearly VIP', priceCents: 500, currency: 'USD', durationDays: 365 },
            ];

      return {
        provider: storageCfg?.provider ?? 'Hormuud EVC Plus',
        isTestMode: storageCfg?.isTestMode !== false,
        modeBanner:
          storageCfg?.modeBanner ??
          'TEST MODE — Official Hormuud EVC Plus Merchant API pending activation. Use USSD dial code below or wait for live merchant confirmation.',
        merchant: {
          businessName: storageCfg?.merchant?.businessName ?? 'SomStream Media Ltd',
          receivingNumber: storageCfg?.merchant?.receivingNumber ?? '252610000000',
          currency: storageCfg?.merchant?.currency ?? 'USD',
          status: storageCfg?.merchant?.status ?? 'active',
          apiIntegrationStatus:
            storageCfg?.merchant?.apiIntegrationStatus ??
            (storageCfg?.isTestMode === false ? 'live_verified' : 'test_mode'),
        },
        plans,
      };
    }
  }

  async initiateEvcPayment(params: {
    planCode: 'weekly' | 'monthly' | 'yearly';
    payerPhone: string;
    idempotencyKey: string;
    testScenario?: string;
  }) {
    try {
      return await this.request<{
        duplicatePrevented: boolean;
        isTestMode: boolean;
        payment: EvcPaymentRecordDto;
        authorizationPrompt: string;
      }>(API_ENDPOINTS.evcInitiate, {
        method: 'POST',
        body: JSON.stringify(params),
      });
    } catch (err) {
      if (!isHostUnreachableError(err)) throw err;

      // Direct Supabase fallback: NEVER fake SUCCESS — create an honest PENDING checkout reference with live plan amount & USSD dial instructions
      const cfg = await this.getEvcCheckoutConfig();
      const matchedPlan = cfg.plans.find((p) => p.code === params.planCode);
      const amountCents = matchedPlan?.priceCents ?? (params.planCode === 'weekly' ? 299 : params.planCode === 'monthly' ? 300 : 500);
      const amountStr = (amountCents / 100).toFixed(2);
      const referenceId = `SOM-EVC-${Date.now().toString(36).toUpperCase()}`;
      const nowIso = new Date().toISOString();
      const expiresIso = new Date(Date.now() + 15 * 60_000).toISOString();

      const payment: EvcPaymentRecordDto = {
        id: referenceId,
        referenceId,
        planCode: params.planCode,
        payerPhone: params.payerPhone,
        amountCents,
        currency: cfg.merchant.currency || 'USD',
        status: 'PENDING',
        merchantBusinessNameSnapshot: cfg.merchant.businessName,
        merchantReceivingNumberSnapshot: cfg.merchant.receivingNumber,
        isTestMode: true,
        failureReason: null,
        expiresAt: expiresIso,
        verifiedAt: null,
        createdAt: nowIso,
      };

      const ussdShortNumber = cfg.merchant.receivingNumber.replace(/^252/, '');
      return {
        duplicatePrevented: false,
        isTestMode: true,
        payment,
        authorizationPrompt: `EVC Plus Checkout Request Created (Ref: ${referenceId}). Dial *712*${ussdShortNumber}*${amountStr}# from ${params.payerPhone} to pay ${cfg.merchant.businessName} ($${amountStr}). Subscription activates only after verified Hormuud confirmation.`,
      };
    }
  }

  async getEvcPaymentStatus(referenceId: string) {
    try {
      return await this.request<{ payment: EvcPaymentRecordDto }>(
        API_ENDPOINTS.evcStatus(referenceId)
      );
    } catch (err) {
      if (!isHostUnreachableError(err)) throw err;
      const token = await getSecureToken();
      if (token) {
        const rows = await this.supabaseFetch<any[]>(
          `/rest/v1/payments?reference_id=eq.${encodeURIComponent(referenceId)}&select=*&limit=1`,
          { accessToken: token }
        ).catch(() => []);
        if (rows?.[0]) {
          const r = rows[0];
          return {
            payment: {
              id: r.id,
              referenceId: r.reference_id,
              planCode: r.metadata?.planCode ?? 'monthly',
              payerPhone: r.payer_phone ?? '',
              amountCents: Number(r.amount_cents ?? 0),
              currency: r.currency ?? 'USD',
              status: r.status,
              merchantBusinessNameSnapshot:
                r.merchant_business_name_snapshot ?? 'SomStream Media Ltd',
              merchantReceivingNumberSnapshot:
                r.merchant_receiving_number_snapshot ?? '252610000000',
              isTestMode: Boolean(r.is_test_mode ?? true),
              failureReason: r.failure_reason ?? null,
              expiresAt: r.expires_at ?? new Date().toISOString(),
              verifiedAt: r.verified_at ?? null,
              createdAt: r.created_at ?? new Date().toISOString(),
            },
          };
        }
      }
      throw new Error(
        `Transaction ${referenceId} is PENDING. Subscription activates automatically once Hormuud EVC Plus confirms payment.`
      );
    }
  }

  async fetchMyPayments() {
    try {
      return await this.request<{ total: number; items: EvcPaymentRecordDto[] }>(
        API_ENDPOINTS.userPayments
      );
    } catch (err) {
      if (!isHostUnreachableError(err)) throw err;
      const token = await getSecureToken();
      if (!token) return { total: 0, items: [] };
      const rows = await this.supabaseFetch<any[]>(
        '/rest/v1/payments?select=*&order=created_at.desc&limit=30',
        { accessToken: token }
      ).catch(() => []);
      const items: EvcPaymentRecordDto[] = (rows ?? []).map((r: any) => ({
        id: r.id,
        referenceId: r.reference_id,
        planCode: r.metadata?.planCode ?? 'monthly',
        payerPhone: r.payer_phone ?? '',
        amountCents: Number(r.amount_cents ?? 0),
        currency: r.currency ?? 'USD',
        status: r.status,
        merchantBusinessNameSnapshot:
          r.merchant_business_name_snapshot ?? 'SomStream Media Ltd',
        merchantReceivingNumberSnapshot:
          r.merchant_receiving_number_snapshot ?? '252610000000',
        isTestMode: Boolean(r.is_test_mode ?? true),
        failureReason: r.failure_reason ?? null,
        expiresAt: r.expires_at ?? new Date().toISOString(),
        verifiedAt: r.verified_at ?? null,
        createdAt: r.created_at ?? new Date().toISOString(),
      }));
      return { total: items.length, items };
    }
  }

  async fetchLiveChannels(filters?: { category?: string; country?: string; language?: string }) {
    const params = new URLSearchParams();
    if (filters?.category && filters.category !== 'All') params.set('category', filters.category);
    if (filters?.country && filters.country !== 'All Countries') params.set('country', filters.country);
    if (filters?.language && filters.language !== 'All Languages') params.set('language', filters.language);
    const qs = params.toString();
    try {
      return await this.request<{ total: number; items: any[] }>(
        `${API_ENDPOINTS.channels}${qs ? `?${qs}` : ''}`,
        { skipAuth: true }
      );
    } catch (err) {
      if (!isHostUnreachableError(err)) throw err;
      const rows = await this.supabaseFetch<any[]>(
        '/rest/v1/channels?is_enabled=eq.true&channel_status=eq.ACTIVE&select=*,channel_categories(name)&order=created_at.desc'
      );
      const items = (rows ?? []).map((r) => ({
        id: r.id,
        slug: r.slug,
        name: r.name,
        shortCode: r.short_code,
        brandColor: r.brand_color,
        secondaryColor: r.secondary_color,
        category: r.channel_categories?.name ?? r.group_title ?? 'Entertainment',
        country: r.country_code ?? 'Somalia',
        language: r.language ?? 'Somali',
        accessTier: r.access_tier,
        streamUrl: r.stream_url,
        sourceType: r.source_type,
        isLive: r.is_live,
        viewerCount: r.viewer_count,
        currentProgram: `${r.name} — Live Broadcast`,
        epg: [],
      }));
      return { total: items.length, items };
    }
  }

  async fetchMovies() {
    try {
      return await this.request<{ total: number; items: any[] }>(`${API_ENDPOINTS.movies}?limit=50`, {
        skipAuth: true,
      });
    } catch (err) {
      if (!isHostUnreachableError(err)) throw err;
      const rows = await this.supabaseFetch<any[]>(
        '/rest/v1/movies?is_published=eq.true&select=*&order=created_at.desc&limit=50'
      );
      const items = (rows ?? []).map((r) => ({
        id: r.id,
        title: r.title,
        description: r.description,
        posterUrl: r.poster_url,
        backdropUrl: r.backdrop_url,
        trailerUrl: r.trailer_url,
        streamUrl:
          r.stream_url ||
          (typeof r.trailer_url === 'string' && r.trailer_url.startsWith('http')
            ? r.trailer_url
            : undefined),
        genre: r.genres?.[0] ?? 'Drama',
        genres: r.genres ?? ['Drama'],
        releaseYear: r.release_year,
        durationMinutes: r.duration_minutes,
        rating: r.rating,
        language: r.language,
        subtitles: r.subtitles,
        accessTier: r.access_tier,
        fileSizeMb: r.file_size_mb ?? 320,
        freeOnlineAllowed: r.free_online_allowed,
        freeOfflineDownloadAllowed: r.free_offline_download_allowed,
        premiumOnlineAllowed: r.premium_online_allowed,
        premiumOfflineDownloadAllowed: r.premium_offline_download_allowed,
        downloadExpirationDays: r.download_expiration_days,
        availableTerritories: r.available_territories,
        availableFrom: r.available_from,
        availableUntil: r.available_until,
        drmProtected: r.drm_protected,
      }));
      return { total: items.length, items };
    }
  }

  async fetchSeries() {
    try {
      return await this.request<{ total: number; items: any[] }>(API_ENDPOINTS.series, {
        skipAuth: true,
      });
    } catch (err) {
      if (!isHostUnreachableError(err)) throw err;

      // Primary live fallback: read published series+seasons+episodes snapshot synced to Supabase Storage
      const cfg = getSupabasePublicConfig();
      if (cfg) {
        try {
          const snapRes = await fetch(
            `${cfg.url}/storage/v1/object/public/somstream-media/config/series-catalog.json?t=${Date.now()}`
          );
          if (snapRes.ok) {
            const snap = (await snapRes.json()) as { total?: number; items?: any[] };
            if (Array.isArray(snap.items) && snap.items.length > 0) {
              return { total: snap.items.length, items: snap.items };
            }
          }
        } catch {
          // Fall through to direct Supabase REST query
        }
      }

      const rows = await this.supabaseFetch<any[]>(
        '/rest/v1/series?is_published=eq.true&select=*,seasons(*,episodes(*))&order=created_at.desc'
      );
      const items = (rows ?? []).map((r) => ({
        id: r.id,
        title: r.title,
        description: r.description,
        posterUrl: r.poster_url,
        backdropUrl: r.backdrop_url,
        genre: r.genres?.[0] ?? 'Drama',
        genres: r.genres ?? ['Drama'],
        releaseYear: r.release_year,
        rating: r.rating,
        accessTier: r.access_tier,
        seasons: (r.seasons ?? []).map((sn: any) => ({
          seasonNumber: sn.season_number,
          title: sn.title,
          episodes: (sn.episodes ?? []).map((ep: any) => ({
            id: ep.id,
            episodeNumber: ep.episode_number,
            title: ep.title,
            description: ep.description,
            durationMinutes: ep.duration_minutes,
            thumbnailUrl: ep.thumbnail_url,
            streamUrl: ep.stream_url,
          })),
        })),
      }));
      return { total: items.length, items };
    }
  }

  async fetchSportsMatches() {
    return this.request<{ total: number; items: any[] }>(API_ENDPOINTS.sportsMatches, {
      skipAuth: true,
    });
  }

  async fetchMyFavorites() {
    return this.request<{ total: number; items: { itemType: string; itemId: string }[] }>(
      API_ENDPOINTS.userFavorites
    );
  }

  async fetchMyNotifications() {
    return this.request<{ total: number; items: any[] }>(API_ENDPOINTS.userNotifications);
  }
}

export const apiClient = new SomStreamApiClient();
