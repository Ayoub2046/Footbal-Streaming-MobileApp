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
 * SomStream Production Backend API Client.
 * - Production/Release uses EXPO_PUBLIC_API_URL (HTTPS).
 * - Local Dev defaults to http://10.0.2.2:4000 on Android emulator or http://127.0.0.1:4000 on iOS/Web.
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
  role: string;
  countryCode: string;
  subscription?: {
    planCode: string;
    planName: string;
    status: string;
    expiresAt: string | null;
  };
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

export class SomStreamApiClient {
  public readonly baseUrl: string;

  constructor(baseUrl = resolveDefaultApiUrl()) {
    this.baseUrl = baseUrl;
  }

  public isConnected(): boolean {
    return this.baseUrl.startsWith('http://') || this.baseUrl.startsWith('https://');
  }

  public async request<T>(
    path: string,
    init?: RequestInit & { timeoutMs?: number; skipAuth?: boolean }
  ): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), init?.timeoutMs ?? 10000);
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
        throw new Error(msg);
      }

      return parsed as T;
    } finally {
      clearTimeout(timer);
    }
  }

  async login(identifier: string, password: string): Promise<AuthResponsePayload> {
    const clean = identifier.trim();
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
  }

  async register(
    fullName: string,
    email: string,
    phoneNumber: string,
    password: string
  ): Promise<RegisterOtpResponsePayload> {
    return this.request<RegisterOtpResponsePayload>(API_ENDPOINTS.register, {
      method: 'POST',
      skipAuth: true,
      body: JSON.stringify({
        fullName: fullName.trim(),
        email: email.trim(),
        phoneNumber: phoneNumber.trim(),
        password,
        deviceName: `SomStream ${Platform.OS}`,
      }),
    });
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

  async logout(): Promise<void> {
    try {
      await this.request(API_ENDPOINTS.logout, { method: 'POST', timeoutMs: 3000 });
    } catch {
      // Clear local credentials even if offline
    }
    await deleteSecureToken();
    await deleteRefreshToken();
  }

  async refreshTokens(): Promise<boolean> {
    const refreshToken = await getRefreshToken();
    if (!refreshToken) return false;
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
      await saveRefreshToken(data.refreshToken);
      return true;
    } catch {
      return false;
    }
  }

  async fetchMe() {
    return this.request<BackendUserProfile>(API_ENDPOINTS.currentUser);
  }

  async forgotPassword(phoneOrEmail: string) {
    const clean = phoneOrEmail.trim();
    return this.request<{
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
    return this.request<EvcCheckoutConfig>(API_ENDPOINTS.evcCheckoutConfig, {
      skipAuth: true,
    });
  }

  async initiateEvcPayment(params: {
    planCode: 'weekly' | 'monthly' | 'yearly';
    payerPhone: string;
    idempotencyKey: string;
    testScenario?: string;
  }) {
    return this.request<{
      duplicatePrevented: boolean;
      isTestMode: boolean;
      payment: EvcPaymentRecordDto;
      authorizationPrompt: string;
    }>(API_ENDPOINTS.evcInitiate, {
      method: 'POST',
      body: JSON.stringify(params),
    });
  }

  async getEvcPaymentStatus(referenceId: string) {
    return this.request<{ payment: EvcPaymentRecordDto }>(
      API_ENDPOINTS.evcStatus(referenceId)
    );
  }

  async fetchMyPayments() {
    return this.request<{ total: number; items: EvcPaymentRecordDto[] }>(
      API_ENDPOINTS.userPayments
    );
  }

  async fetchLiveChannels(filters?: { category?: string; country?: string; language?: string }) {
    const params = new URLSearchParams();
    if (filters?.category && filters.category !== 'All') params.set('category', filters.category);
    if (filters?.country && filters.country !== 'All Countries') params.set('country', filters.country);
    if (filters?.language && filters.language !== 'All Languages') params.set('language', filters.language);
    const qs = params.toString();
    return this.request<{ total: number; items: any[] }>(
      `${API_ENDPOINTS.channels}${qs ? `?${qs}` : ''}`,
      { skipAuth: true }
    );
  }

  async fetchMovies() {
    return this.request<{ total: number; items: any[] }>(`${API_ENDPOINTS.movies}?limit=50`, {
      skipAuth: true,
    });
  }

  async fetchSeries() {
    return this.request<{ total: number; items: any[] }>(API_ENDPOINTS.series, {
      skipAuth: true,
    });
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
