import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { APP_IMAGES, SAFE_SAMPLE_STREAMS } from '../data/assets';
import {
  MOCK_INITIAL_DOWNLOADS,
  MOCK_NOTIFICATIONS,
  MOCK_SERIES,
  MOCK_USER,
  MOCK_WATCH_HISTORY,
} from '../data/mockData';
import { AppLanguage, getCopy } from '../i18n/translations';
import {
  API_ENDPOINTS,
  AppBrandingConfig,
  apiClient,
  BackendUserProfile,
} from '../services/api/client';
import {
  checkOfflineDownloadEntitlement,
  createProtectedDownloadRecord,
} from '../services/downloads/downloadManager';
import {
  buildLocalMediaPath,
  deleteLocalOfflineFile,
  getDeviceFreeStorageMb,
  pauseNativeOfflineDownload,
  resumeNativeOfflineDownload,
  startNativeOfflineDownload,
} from '../services/downloads/offlineStorage';
import {
  getRefreshToken,
  getSecureToken,
  loadAppPreference,
  removeAppPreference,
  saveAppPreference,
  saveSecureToken,
} from '../services/storage/secureStorage';
import { AppThemeProvider } from '../theme/ThemeContext';
import {
  Channel,
  DownloadItem,
  Movie,
  NotificationItem,
  Series,
  UserProfile,
  WatchHistoryEntry,
} from '../types/domain';

export type FavoriteType = 'movie' | 'series' | 'channel' | 'team';

export interface AppSettings {
  language: AppLanguage;
  darkMode: boolean;
  notificationsEnabled: boolean;
  matchAlerts: boolean;
  freeMovieAlerts: boolean;
  preferredQuality: 'Auto' | '1080p' | '720p' | '480p';
  mobileDataMode: 'Ask' | 'Standard' | 'Data Saver';
  wifiOnlyDownloads: boolean;
  analyticsConsent: boolean;
  personalizedRecommendations: boolean;
}

const DEFAULT_SETTINGS: AppSettings = {
  language: 'en',
  darkMode: true,
  notificationsEnabled: true,
  matchAlerts: true,
  freeMovieAlerts: true,
  preferredQuality: 'Auto',
  mobileDataMode: 'Standard',
  wifiOnlyDownloads: true,
  analyticsConsent: true,
  personalizedRecommendations: true,
};

export interface AuthActionResult {
  ok: boolean;
  error?: string;
  requiresPhoneVerification?: boolean;
  requiresEmailConfirmation?: boolean;
  phoneNumber?: string;
  maskedPhone?: string;
  testModeOtpCode?: string;
}

interface AppContextValue {
  authHydrated: boolean;
  isAuthenticated: boolean;
  backendConnected: boolean;
  hasSeenOnboarding: boolean;
  user: UserProfile;
  movies: Movie[];
  seriesList: Series[];
  liveChannels: Channel[];
  appBranding: AppBrandingConfig | null;
  catalogLoading: boolean;
  refreshCatalog: () => Promise<void>;
  settings: AppSettings;
  copy: ReturnType<typeof getCopy>;
  downloads: DownloadItem[];
  notifications: NotificationItem[];
  unreadNotificationCount: number;
  watchHistory: WatchHistoryEntry[];
  recentSearches: string[];
  favoriteMovieIds: string[];
  favoriteSeriesIds: string[];
  favoriteChannelIds: string[];
  favoriteTeamIds: string[];
  reminderMatchIds: string[];
  usedStorageMb: number;
  availableStorageMb: number;
  completeOnboarding: () => void;
  signIn: (identifier: string, password: string) => Promise<AuthActionResult>;
  register: (
    fullName: string,
    email: string,
    phoneNumber: string,
    password: string
  ) => Promise<AuthActionResult>;
  verifyPhoneOtp: (
    phoneNumber: string,
    otpCode: string,
    password?: string
  ) => Promise<AuthActionResult>;
  refreshUserFromBackend: () => Promise<void>;
  logout: () => Promise<void>;
  updateUserProfile: (
    patch: Partial<
      Pick<
        UserProfile,
        'fullName' | 'username' | 'email' | 'phoneNumber' | 'country' | 'bio' | 'favoriteClubId' | 'avatarUrl'
      >
    >
  ) => Promise<{ ok: boolean; error?: string }>;
  updateSettings: (patch: Partial<AppSettings>) => void;
  toggleFavorite: (type: FavoriteType, id: string) => void;
  isFavorite: (type: FavoriteType, id: string) => boolean;
  toggleMatchReminder: (matchId: string) => void;
  startMovieDownload: (movie: Movie) => { started: boolean; message: string };
  pauseDownload: (downloadId: string) => void;
  resumeDownload: (downloadId: string) => void;
  cancelDownload: (downloadId: string) => void;
  deleteDownload: (downloadId: string) => void;
  clearExpiredDownloads: () => void;
  clearAllDownloads: () => void;
  renewDownload: (movieId: string) => { started: boolean; message: string };
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  addRecentSearch: (query: string) => void;
  removeRecentSearch: (query: string) => void;
  clearRecentSearches: () => void;
  recordWatchHistory: (entry: Omit<WatchHistoryEntry, 'id' | 'watchedAt'>) => void;
  clearWatchHistory: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const FALLBACK_DEVICE_STORAGE_MB = 32768;

function mapPlanCodeToTier(code?: string): UserProfile['subscriptionTier'] {
  if (code === 'weekly') return 'Weekly';
  if (code === 'monthly') return 'Monthly';
  if (code === 'yearly') return 'Yearly';
  return 'Free';
}

function mapBackendUserToProfile(
  backendUser: BackendUserProfile,
  prev: UserProfile
): UserProfile {
  const tier = mapPlanCodeToTier(backendUser.subscription?.planCode);
  const rawStatus = backendUser.subscription?.status;
  const subscriptionStatus: UserProfile['subscriptionStatus'] =
    rawStatus === 'active' && tier !== 'Free'
      ? 'Active'
      : rawStatus === 'expired'
      ? 'Expired'
      : 'Free Tier';

  const expiresIso = backendUser.subscription?.expiresAt;
  const expiresLabel = expiresIso
    ? new Date(expiresIso).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : undefined;

  const resolvedAvatarUrl = backendUser.avatarUrl ?? prev.avatarUrl;
  return {
    ...prev,
    id: backendUser.id,
    fullName: backendUser.fullName || prev.fullName,
    username: backendUser.username || prev.username,
    email: backendUser.email || prev.email,
    phoneNumber: backendUser.phoneNumber ?? prev.phoneNumber,
    phoneVerified: backendUser.phoneVerified ?? prev.phoneVerified,
    avatarUrl: resolvedAvatarUrl ?? undefined,
    avatar:
      resolvedAvatarUrl && resolvedAvatarUrl.startsWith('http')
        ? { uri: resolvedAvatarUrl }
        : prev.avatar || MOCK_USER.avatar,
    bio: backendUser.bio ?? prev.bio,
    country: backendUser.countryCode || prev.country,
    favoriteClubId: backendUser.favoriteClubId ?? prev.favoriteClubId,
    subscriptionTier: tier,
    subscriptionStatus,
    subscriptionExpiresAt: expiresLabel,
  };
}

function resolveRemoteOrFallbackPoster(url?: string) {
  if (!url) return APP_IMAGES.posterMogadishu;
  if (url.startsWith('http://') || url.startsWith('https://')) {
    return { uri: url };
  }
  if (url.includes('desert')) return APP_IMAGES.posterDesert;
  if (url.includes('horizon')) return APP_IMAGES.posterHorizon;
  if (url.includes('stadium')) return APP_IMAGES.welcomeStadium;
  return APP_IMAGES.posterMogadishu;
}

function mapApiMovieToDomain(raw: any): Movie {
  const durationMins = Number(raw.durationMinutes ?? 100);
  const hrs = Math.floor(durationMins / 60);
  const mins = durationMins % 60;
  return {
    id: String(raw.id),
    title: String(raw.title ?? 'SomStream Movie'),
    description: String(raw.description ?? ''),
    poster: resolveRemoteOrFallbackPoster(raw.posterUrl),
    backdrop: resolveRemoteOrFallbackPoster(raw.backdropUrl ?? raw.posterUrl),
    genre: String(raw.genre ?? raw.genres?.[0] ?? 'Drama'),
    genres: Array.isArray(raw.genres) && raw.genres.length ? raw.genres : ['Drama'],
    releaseYear: Number(raw.releaseYear ?? 2026),
    durationMinutes: durationMins,
    durationLabel: hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`,
    rating: Number(raw.rating ?? 4.6),
    language: String(raw.language ?? 'Somali / English'),
    subtitles: Array.isArray(raw.subtitles) ? raw.subtitles : ['English', 'Somali'],
    accessTier: raw.accessTier === 'PREMIUM' ? 'PREMIUM' : 'FREE',
    isFreeFeatured: raw.accessTier === 'FREE',
    fileSizeMb: Number(raw.fileSizeMb ?? 320),
    trailerUrl: String(raw.trailerUrl ?? SAFE_SAMPLE_STREAMS.forBiggerBlazes),
    streamUrl: String(
      raw.streamUrl ||
        (typeof raw.trailerUrl === 'string' && raw.trailerUrl.startsWith('http')
          ? raw.trailerUrl
          : SAFE_SAMPLE_STREAMS.bigBuckBunny)
    ),
    uploadedByAdmin: true,
    accessRules: {
      freeOnline: Boolean(raw.freeOnlineAllowed ?? raw.accessTier === 'FREE'),
      freeOfflineDownload: Boolean(raw.freeOfflineDownloadAllowed ?? raw.accessTier === 'FREE'),
      premiumOnline: Boolean(raw.premiumOnlineAllowed ?? true),
      premiumOfflineDownload: Boolean(raw.premiumOfflineDownloadAllowed ?? true),
      downloadExpirationDays: raw.downloadExpirationDays ?? 30,
      availableTerritories: Array.isArray(raw.availableTerritories)
        ? raw.availableTerritories
        : ['Global'],
      availableFrom: String(raw.availableFrom ?? '2026-01-01'),
      availableUntil: raw.availableUntil ?? undefined,
      drmProtected: Boolean(raw.drmProtected),
    },
    isMockData: false,
  };
}

function mapApiSeriesToDomain(raw: any): Series {
  const seasons = Array.isArray(raw.seasons)
    ? raw.seasons.map((sn: any) => ({
        seasonNumber: Number(sn.seasonNumber ?? 1),
        title: String(sn.title ?? `Season ${sn.seasonNumber ?? 1}`),
        episodes: Array.isArray(sn.episodes)
          ? sn.episodes.map((ep: any) => ({
              id: String(ep.id),
              seriesId: String(raw.id),
              seasonNumber: Number(sn.seasonNumber ?? 1),
              episodeNumber: Number(ep.episodeNumber ?? 1),
              title: String(ep.title ?? 'Episode'),
              description: String(ep.description ?? ''),
              durationLabel: `${Number(ep.durationMinutes ?? 45)}m`,
              thumbnail: resolveRemoteOrFallbackPoster(ep.thumbnailUrl ?? raw.posterUrl),
              streamUrl: String(ep.streamUrl ?? SAFE_SAMPLE_STREAMS.bigBuckBunny),
            }))
          : [],
      }))
    : [];
  return {
    id: String(raw.id),
    title: String(raw.title ?? 'SomStream Series'),
    description: String(raw.description ?? ''),
    poster: resolveRemoteOrFallbackPoster(raw.posterUrl),
    backdrop: resolveRemoteOrFallbackPoster(raw.backdropUrl ?? raw.posterUrl),
    genre: String(raw.genre ?? raw.genres?.[0] ?? 'Drama'),
    genres: Array.isArray(raw.genres) && raw.genres.length ? raw.genres : ['Drama'],
    releaseYear: Number(raw.releaseYear ?? 2026),
    rating: Number(raw.rating ?? 4.7),
    accessTier: raw.accessTier === 'PREMIUM' ? 'PREMIUM' : 'FREE',
    seasonsCount: Math.max(1, seasons.length),
    seasons,
    isMockData: false,
  };
}

function mapApiChannelToDomain(raw: any): Channel {
  const validCats = new Set(['Sports', 'News', 'Entertainment', 'Kids', 'Documentary']);
  const category = validCats.has(raw.category) ? raw.category : 'Entertainment';
  return {
    id: String(raw.id),
    name: String(raw.name ?? 'Live TV'),
    shortCode: String(raw.shortCode ?? 'TV'),
    brandColor: String(raw.brandColor ?? '#7C3AED'),
    secondaryColor: String(raw.secondaryColor ?? '#2563EB'),
    category,
    country: String(raw.country ?? 'Somalia'),
    language: String(raw.language ?? 'Somali'),
    isLive: raw.isLive !== false,
    viewerCountLabel: raw.viewerCount ? `${raw.viewerCount}` : 'LIVE',
    providerId: String(raw.providerId ?? 'supabase'),
    streamUrl: String(raw.streamUrl ?? SAFE_SAMPLE_STREAMS.bigBuckBunny),
    currentProgram: String(raw.currentProgram ?? `${raw.name} — Live`),
    epg: Array.isArray(raw.epg) ? raw.epg : [],
    accessTier: raw.accessTier === 'PREMIUM' ? 'PREMIUM' : 'FREE',
    sourceType: raw.sourceType === 'IPTV_ORG_DEV' ? 'IPTV_ORG_DEV' : 'LICENSED_PROVIDER',
    isMockData: false,
  };
}

function isNetworkFailure(error: unknown): boolean {
  const msg = error instanceof Error ? error.message.toLowerCase() : '';
  return (
    msg.includes('network request failed') ||
    msg.includes('failed to fetch') ||
    msg.includes('abort') ||
    msg.includes('timed out') ||
    msg.includes('econnrefused')
  );
}

const AUTH_SESSION_PREF_KEY = 'auth_session_active_v1';
const AUTH_PROFILE_PREF_KEY = 'auth_user_profile_v1';

type CachedUserProfile = Omit<UserProfile, 'avatar'>;

function serializeUserProfile(profile: UserProfile): CachedUserProfile {
  const { avatar: _avatar, ...rest } = profile;
  return rest;
}

async function persistAuthenticatedSession(profile: UserProfile): Promise<void> {
  await Promise.all([
    saveAppPreference(AUTH_SESSION_PREF_KEY, true),
    saveAppPreference(AUTH_PROFILE_PREF_KEY, serializeUserProfile(profile)),
    saveAppPreference('onboarded', true),
  ]);
}

async function clearPersistedSession(): Promise<void> {
  await Promise.all([
    removeAppPreference(AUTH_SESSION_PREF_KEY),
    removeAppPreference(AUTH_PROFILE_PREF_KEY),
  ]);
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [authHydrated, setAuthHydrated] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [backendConnected, setBackendConnected] = useState(false);
  const [hasSeenOnboarding, setHasSeenOnboarding] = useState(false);
  const [user, setUser] = useState<UserProfile>(MOCK_USER);
  const [movies, setMovies] = useState<Movie[]>([]);
  const [seriesList, setSeriesList] = useState<Series[]>(MOCK_SERIES);
  const [liveChannels, setLiveChannels] = useState<Channel[]>([]);
  const [appBranding, setAppBranding] = useState<AppBrandingConfig | null>(null);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [downloads, setDownloads] = useState<DownloadItem[]>(MOCK_INITIAL_DOWNLOADS);
  const [deviceFreeStorageMb, setDeviceFreeStorageMb] = useState<number | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>(MOCK_NOTIFICATIONS);
  const [watchHistory, setWatchHistory] = useState<WatchHistoryEntry[]>(MOCK_WATCH_HISTORY);
  const [recentSearches, setRecentSearches] = useState<string[]>([
    'Banadir Nights',
    'SomSport HD 1',
    'Champions Cup',
  ]);
  const [favoriteMovieIds, setFavoriteMovieIds] = useState<string[]>([
    'mov_mogadishu_nights',
    'mov_horizon_eclipse',
  ]);
  const [favoriteSeriesIds, setFavoriteSeriesIds] = useState<string[]>(['ser_coastal_signal']);
  const [favoriteChannelIds, setFavoriteChannelIds] = useState<string[]>([
    'ch_somsport_1',
    'ch_horn_news',
  ]);
  const [favoriteTeamIds, setFavoriteTeamIds] = useState<string[]>(['tm_benadir', 'tm_north_madrid']);
  const [reminderMatchIds, setReminderMatchIds] = useState<string[]>(['match_eng_1']);

  const hydratedDownloadsRef = useRef(false);

  const refreshCatalog = useCallback(async () => {
    setCatalogLoading(true);
    try {
      const [movRes, serRes, chRes, brandingRes] = await Promise.all([
        apiClient.fetchMovies().catch(() => null),
        apiClient.fetchSeries().catch(() => null),
        apiClient.fetchLiveChannels().catch(() => null),
        apiClient.fetchAppBranding().catch(() => null),
      ]);
      if (movRes && Array.isArray(movRes.items)) {
        setMovies(movRes.items.map(mapApiMovieToDomain));
      }
      if (serRes && Array.isArray(serRes.items) && serRes.items.length > 0) {
        setSeriesList(serRes.items.map(mapApiSeriesToDomain));
      }
      if (chRes && Array.isArray(chRes.items)) {
        setLiveChannels(chRes.items.map(mapApiChannelToDomain));
      }
      if (brandingRes) {
        setAppBranding(brandingRes);
      }
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  const refreshUserFromBackend = useCallback(async () => {
    try {
      const me = await apiClient.fetchMe();
      setUser((prev) => {
        const next = mapBackendUserToProfile(me, prev);
        void persistAuthenticatedSession(next);
        return next;
      });
      setBackendConnected(true);
      setIsAuthenticated(true);
      setHasSeenOnboarding(true);
    } catch {
      const refreshStatus = await apiClient.refreshTokensDetailed();
      if (refreshStatus === 'refreshed') {
        try {
          const me = await apiClient.fetchMe();
          setUser((prev) => {
            const next = mapBackendUserToProfile(me, prev);
            void persistAuthenticatedSession(next);
            return next;
          });
          setBackendConnected(true);
          setIsAuthenticated(true);
          setHasSeenOnboarding(true);
        } catch {
          // Keep locally restored session intact while offline or on transient server error
        }
      }
      // Never force-logout the user on startup due to offline / network failure;
      // the user stays logged in until they explicitly tap Logout.
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const [
        savedSettings,
        onboarded,
        savedDownloads,
        savedSessionActive,
        cachedProfile,
        token,
        refreshToken,
      ] = await Promise.all([
        loadAppPreference<AppSettings>('settings', DEFAULT_SETTINGS),
        loadAppPreference<boolean>('onboarded', false),
        loadAppPreference<DownloadItem[] | null>('downloads_v1', null),
        loadAppPreference<boolean>(AUTH_SESSION_PREF_KEY, false),
        loadAppPreference<CachedUserProfile | null>(AUTH_PROFILE_PREF_KEY, null),
        getSecureToken(),
        getRefreshToken(),
      ]);

      if (!active) return;

      setSettings(savedSettings);
      if (Array.isArray(savedDownloads)) {
        setDownloads(savedDownloads);
      }
      hydratedDownloadsRef.current = true;

      const hasRealToken = Boolean(
        (token && !token.startsWith('mock_')) ||
          (refreshToken && !refreshToken.startsWith('mock_'))
      );
      const hasDevToken = Boolean(__DEV__ && token?.startsWith('mock_'));
      const shouldRestoreSession =
        hasRealToken || hasDevToken || (savedSessionActive && Boolean(cachedProfile?.email));

      if (shouldRestoreSession) {
        if (cachedProfile) {
          setUser((prev) => ({
            ...prev,
            ...cachedProfile,
            avatar:
              cachedProfile.avatarUrl && cachedProfile.avatarUrl.startsWith('http')
                ? { uri: cachedProfile.avatarUrl }
                : MOCK_USER.avatar,
          }));
        }
        setIsAuthenticated(true);
        setHasSeenOnboarding(true);
      } else {
        setHasSeenOnboarding(onboarded);
      }

      // Unblock Splash Screen immediately once local session state is known
      setAuthHydrated(true);

      // Run storage check, silent token/profile sync, and catalog refresh in the background
      getDeviceFreeStorageMb()
        .then((freeMb) => {
          if (active && freeMb !== null) {
            setDeviceFreeStorageMb(freeMb);
          }
        })
        .catch(() => {});

      if (hasRealToken) {
        void refreshUserFromBackend();
      }
      void refreshCatalog();
    })();
    return () => {
      active = false;
    };
  }, [refreshCatalog, refreshUserFromBackend]);

  // Persist offline downloads metadata across app restarts
  useEffect(() => {
    if (!hydratedDownloadsRef.current) return;
    saveAppPreference('downloads_v1', downloads);
  }, [downloads]);

  // Simulated progression ONLY for non-native (Web or legacy mock) downloads
  useEffect(() => {
    const hasActiveNonNative = downloads.some(
      (d) => d.status === 'downloading' && !d.isNativeFile
    );
    if (!hasActiveNonNative) return;

    const timer = setInterval(() => {
      setDownloads((prev) =>
        prev.map((item) => {
          if (item.status !== 'downloading' || item.isNativeFile) return item;
          const nextProgress = Math.min(1, item.progress + 0.12);
          if (nextProgress >= 1) {
            return {
              ...item,
              progress: 1,
              status: 'completed',
              downloadedAt: 'Just now',
              localProtectedUri: item.localProtectedUri.replace('.part', '.enc'),
            };
          }
          return { ...item, progress: nextProgress };
        })
      );
    }, 900);

    return () => clearInterval(timer);
  }, [downloads]);

  const completeOnboarding = useCallback(() => {
    setHasSeenOnboarding(true);
    saveAppPreference('onboarded', true);
  }, []);

  const signIn = useCallback(
    async (email: string, password: string): Promise<AuthActionResult> => {
      const trimmedEmail = email.trim();
      try {
        const res = await apiClient.login(trimmedEmail, password);
        let nextProfile = mapBackendUserToProfile(res.user, MOCK_USER);
        setUser((prev) => {
          nextProfile = mapBackendUserToProfile(res.user, prev);
          return nextProfile;
        });
        await persistAuthenticatedSession(nextProfile);
        setHasSeenOnboarding(true);
        setIsAuthenticated(true);
        setBackendConnected(true);
        return { ok: true };
      } catch (err) {
        // Only allow offline dev fallback in __DEV__ when backend is unreachable
        if (__DEV__ && isNetworkFailure(err)) {
          await saveSecureToken('mock_dev_session_token');
          let nextProfile: UserProfile = {
            ...MOCK_USER,
            email: trimmedEmail || MOCK_USER.email,
          };
          setUser((prev) => {
            nextProfile = {
              ...prev,
              email: trimmedEmail || prev.email,
            };
            return nextProfile;
          });
          await persistAuthenticatedSession(nextProfile);
          setHasSeenOnboarding(true);
          setIsAuthenticated(true);
          setBackendConnected(false);
          return { ok: true };
        }
        const message =
          err instanceof Error
            ? err.message
            : 'Unable to sign in. Please check your credentials and connection.';
        return { ok: false, error: message };
      }
    },
    []
  );

  const register = useCallback(
    async (
      fullName: string,
      email: string,
      phoneNumber: string,
      password: string
    ): Promise<AuthActionResult> => {
      const cleanName = fullName.trim() || 'SomStream Member';
      const cleanEmail = email.trim();
      const cleanPhone = phoneNumber.trim();
      try {
        const res = await apiClient.register(cleanName, cleanEmail, cleanPhone, password);
        let nextProfile = mapBackendUserToProfile(res.user, MOCK_USER);
        setUser((prev) => {
          nextProfile = mapBackendUserToProfile(res.user, prev);
          return nextProfile;
        });
        setBackendConnected(true);
        if (!res.requiresPhoneVerification && res.accessToken) {
          await persistAuthenticatedSession(nextProfile);
          setHasSeenOnboarding(true);
          setIsAuthenticated(true);
        }
        return {
          ok: true,
          requiresPhoneVerification:
            res.smsDeliveryStatus === 'supabase_direct' ? false : res.requiresPhoneVerification,
          requiresEmailConfirmation:
            res.smsDeliveryStatus === 'supabase_direct' && !res.accessToken,
          phoneNumber: res.phoneNumber,
          maskedPhone: res.maskedPhone,
          testModeOtpCode: res.testModeOtpCode,
        };
      } catch (err) {
        if (__DEV__ && isNetworkFailure(err)) {
          const handle = '@' + cleanName.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12);
          setUser((prev) => ({
            ...prev,
            fullName: cleanName,
            email: cleanEmail || prev.email,
            phoneNumber: cleanPhone,
            username: handle || prev.username,
            subscriptionTier: 'Free',
            subscriptionStatus: 'Free Tier',
            subscriptionExpiresAt: undefined,
          }));
          setBackendConnected(false);
          return {
            ok: true,
            requiresPhoneVerification: true,
            phoneNumber: cleanPhone,
            maskedPhone: cleanPhone,
          };
        }
        const message =
          err instanceof Error
            ? err.message
            : 'Unable to create your account right now. Please try again.';
        return { ok: false, error: message };
      }
    },
    []
  );

  const verifyPhoneOtp = useCallback(
    async (
      phoneNumber: string,
      otpCode: string,
      password?: string
    ): Promise<AuthActionResult> => {
      try {
        const res = await apiClient.verifyPhoneOtp(phoneNumber, otpCode, password);
        let nextProfile = mapBackendUserToProfile(res.user, MOCK_USER);
        setUser((prev) => {
          nextProfile = mapBackendUserToProfile(res.user, prev);
          return nextProfile;
        });
        await persistAuthenticatedSession(nextProfile);
        setHasSeenOnboarding(true);
        setIsAuthenticated(true);
        setBackendConnected(true);
        return { ok: true };
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Invalid or expired verification code.';
        return { ok: false, error: message };
      }
    },
    []
  );

  const logout = useCallback(async () => {
    await apiClient.logout();
    await clearPersistedSession();
    setIsAuthenticated(false);
    setBackendConnected(false);
  }, []);

  const updateUserProfile = useCallback(
    async (
      patch: Partial<
        Pick<
          UserProfile,
          | 'fullName'
          | 'username'
          | 'email'
          | 'phoneNumber'
          | 'country'
          | 'bio'
          | 'favoriteClubId'
          | 'avatarUrl'
        >
      >
    ): Promise<{ ok: boolean; error?: string }> => {
      const normalizedAvatarUrl = patch.avatarUrl?.trim();
      const applyLocal = (prev: UserProfile): UserProfile => ({
        ...prev,
        ...patch,
        ...(patch.username
          ? {
              username: patch.username.trim().startsWith('@')
                ? patch.username.trim()
                : `@${patch.username.trim()}`,
            }
          : {}),
        ...(patch.avatarUrl !== undefined
          ? {
              avatarUrl: normalizedAvatarUrl || undefined,
              avatar:
                normalizedAvatarUrl && normalizedAvatarUrl.startsWith('http')
                  ? { uri: normalizedAvatarUrl }
                  : MOCK_USER.avatar,
            }
          : {}),
      });

      let localNext = applyLocal(user);
      setUser((prev) => {
        localNext = applyLocal(prev);
        return localNext;
      });
      if (isAuthenticated) {
        await persistAuthenticatedSession(localNext);
      }

      try {
        const synced = await apiClient.updateProfile({
          fullName: patch.fullName,
          username: patch.username,
          phoneNumber: patch.phoneNumber,
          countryCode: patch.country,
          bio: patch.bio,
          favoriteClubId: patch.favoriteClubId,
          avatarUrl: patch.avatarUrl,
        });
        let merged = mapBackendUserToProfile(synced, localNext);
        setUser((prev) => {
          merged = mapBackendUserToProfile(synced, { ...prev, ...localNext });
          return merged;
        });
        if (isAuthenticated) {
          await persistAuthenticatedSession(merged);
        }
        return { ok: true };
      } catch (err) {
        if (isNetworkFailure(err)) {
          // Local update already saved; notify caller gracefully
          return { ok: true };
        }
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Unable to save profile right now.',
        };
      }
    },
    [isAuthenticated, user]
  );

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveAppPreference('settings', next);
      return next;
    });
  }, []);

  const toggleFavorite = useCallback(
    (type: FavoriteType, id: string) => {
      const updater = (list: string[]) =>
        list.includes(id) ? list.filter((item) => item !== id) : [id, ...list];

      if (type === 'movie') setFavoriteMovieIds(updater);
      else if (type === 'series') setFavoriteSeriesIds(updater);
      else if (type === 'channel') setFavoriteChannelIds(updater);
      else setFavoriteTeamIds(updater);

      if (isAuthenticated && backendConnected) {
        apiClient
          .request(API_ENDPOINTS.userFavoritesToggle, {
            method: 'POST',
            body: JSON.stringify({ itemType: type, itemId: id }),
          })
          .catch(() => {});
      }
    },
    [backendConnected, isAuthenticated]
  );

  const isFavorite = useCallback(
    (type: FavoriteType, id: string) => {
      if (type === 'movie') return favoriteMovieIds.includes(id);
      if (type === 'series') return favoriteSeriesIds.includes(id);
      if (type === 'channel') return favoriteChannelIds.includes(id);
      return favoriteTeamIds.includes(id);
    },
    [favoriteChannelIds, favoriteMovieIds, favoriteSeriesIds, favoriteTeamIds]
  );

  const toggleMatchReminder = useCallback((matchId: string) => {
    setReminderMatchIds((prev) =>
      prev.includes(matchId) ? prev.filter((id) => id !== matchId) : [matchId, ...prev]
    );
  }, []);

  const launchNativeDownload = useCallback(
    async (record: DownloadItem, movie: Movie) => {
      let mediaUrl = movie.streamUrl;

      if (isAuthenticated && backendConnected) {
        try {
          const auth = await apiClient.authorizeDownload(movie.id);
          if (auth.downloadMediaUrl) {
            mediaUrl = auth.downloadMediaUrl;
          }
        } catch (err) {
          if (!isNetworkFailure(err)) {
            // Backend explicitly rejected download entitlement (403/400)
            setDownloads((prev) => prev.filter((d) => d.id !== record.id));
            return;
          }
        }
      }

      const startedNative = await startNativeOfflineDownload({
        downloadId: record.id,
        movieId: movie.id,
        mediaUrl,
        onProgress: (ratio) => {
          setDownloads((prev) =>
            prev.map((item) =>
              item.id === record.id
                ? { ...item, progress: Math.max(0.02, ratio), isNativeFile: true }
                : item
            )
          );
        },
        onComplete: (localUri, actualBytes) => {
          const actualMb =
            actualBytes > 0 ? Math.max(1, Math.round(actualBytes / (1024 * 1024))) : movie.fileSizeMb;
          const sizeLabel =
            actualMb >= 1000 ? `${(actualMb / 1000).toFixed(2)} GB` : `${actualMb} MB`;
          setDownloads((prev) =>
            prev.map((item) =>
              item.id === record.id
                ? {
                    ...item,
                    progress: 1,
                    status: 'completed',
                    downloadedAt: 'Just now',
                    localProtectedUri: localUri,
                    fileSizeMb: actualMb,
                    fileSizeLabel: sizeLabel,
                    isNativeFile: true,
                    drmLicenseVerified: true,
                  }
                : item
            )
          );
          getDeviceFreeStorageMb()
            .then((free) => {
              if (free !== null) setDeviceFreeStorageMb(free);
            })
            .catch(() => {});
        },
        onError: () => {
          setDownloads((prev) =>
            prev.map((item) =>
              item.id === record.id ? { ...item, status: 'paused', isNativeFile: true } : item
            )
          );
        },
      });

      if (startedNative) {
        setDownloads((prev) =>
          prev.map((item) =>
            item.id === record.id ? { ...item, isNativeFile: true } : item
          )
        );
      }
    },
    [backendConnected, isAuthenticated]
  );

  const startMovieDownload = useCallback(
    (movie: Movie) => {
      const existing = downloads.find((d) => d.movieId === movie.id);
      if (existing) {
        if (existing.status === 'paused') {
          setDownloads((prev) =>
            prev.map((d) => (d.id === existing.id ? { ...d, status: 'downloading' } : d))
          );
          resumeNativeOfflineDownload(
            existing.id,
            (localUri) => {
              setDownloads((prev) =>
                prev.map((item) =>
                  item.id === existing.id
                    ? {
                        ...item,
                        progress: 1,
                        status: 'completed',
                        downloadedAt: 'Just now',
                        localProtectedUri: localUri,
                      }
                    : item
                )
              );
            },
            () => {
              setDownloads((prev) =>
                prev.map((item) =>
                  item.id === existing.id ? { ...item, status: 'paused' } : item
                )
              );
            }
          ).catch(() => {});
          return { started: true, message: `Resumed downloading ${movie.title}.` };
        }
        if (existing.status === 'completed') {
          return { started: false, message: `${movie.title} is already downloaded offline.` };
        }
        if (existing.status === 'downloading') {
          return { started: false, message: `${movie.title} is already downloading.` };
        }
      }

      const entitlement = checkOfflineDownloadEntitlement(movie, user);
      if (!entitlement.allowed) {
        return {
          started: false,
          message: entitlement.reason ?? 'Offline download is not authorized for this title.',
        };
      }

      const baseRecord = createProtectedDownloadRecord(movie, entitlement.expirationDays);
      const record: DownloadItem = {
        ...baseRecord,
        localProtectedUri: buildLocalMediaPath(movie.id),
      };
      setDownloads((prev) => [record, ...prev.filter((d) => d.movieId !== movie.id)]);

      void launchNativeDownload(record, movie);

      return {
        started: true,
        message: `App-private offline download started for ${movie.title}.`,
      };
    },
    [downloads, launchNativeDownload, user]
  );

  const pauseDownload = useCallback((downloadId: string) => {
    void pauseNativeOfflineDownload(downloadId);
    setDownloads((prev) =>
      prev.map((d) => (d.id === downloadId ? { ...d, status: 'paused' } : d))
    );
  }, []);

  const resumeDownload = useCallback(
    (downloadId: string) => {
      const target = downloads.find((d) => d.id === downloadId);
      setDownloads((prev) =>
        prev.map((d) => (d.id === downloadId ? { ...d, status: 'downloading' } : d))
      );

      if (target) {
        resumeNativeOfflineDownload(
          downloadId,
          (localUri) => {
            setDownloads((prev) =>
              prev.map((item) =>
                item.id === downloadId
                  ? {
                      ...item,
                      progress: 1,
                      status: 'completed',
                      downloadedAt: 'Just now',
                      localProtectedUri: localUri,
                    }
                  : item
              )
            );
          },
          () => {
            setDownloads((prev) =>
              prev.map((item) =>
                item.id === downloadId ? { ...item, status: 'paused' } : item
              )
            );
          }
        )
          .then((resumed) => {
            if (!resumed && target.isNativeFile) {
              const movie = movies.find((m) => m.id === target.movieId);
              if (movie) {
                void launchNativeDownload(target, movie);
              }
            }
          })
          .catch(() => {});
      }
    },
    [downloads, launchNativeDownload, movies]
  );

  const cancelDownload = useCallback(
    (downloadId: string) => {
      const target = downloads.find((d) => d.id === downloadId);
      if (target) {
        void deleteLocalOfflineFile(target.localProtectedUri, downloadId);
      }
      setDownloads((prev) => prev.filter((d) => d.id !== downloadId));
    },
    [downloads]
  );

  const deleteDownload = useCallback(
    (downloadId: string) => {
      const target = downloads.find((d) => d.id === downloadId);
      if (target) {
        void deleteLocalOfflineFile(target.localProtectedUri, downloadId);
      }
      setDownloads((prev) => prev.filter((d) => d.id !== downloadId));
    },
    [downloads]
  );

  const clearExpiredDownloads = useCallback(() => {
    downloads
      .filter((d) => d.status === 'expired')
      .forEach((d) => {
        void deleteLocalOfflineFile(d.localProtectedUri, d.id);
      });
    setDownloads((prev) => prev.filter((d) => d.status !== 'expired'));
  }, [downloads]);

  const clearAllDownloads = useCallback(() => {
    downloads.forEach((d) => {
      void deleteLocalOfflineFile(d.localProtectedUri, d.id);
    });
    setDownloads([]);
  }, [downloads]);

  const renewDownload = useCallback(
    (movieId: string) => {
      const movie = movies.find((m) => m.id === movieId);
      if (!movie) {
        return { started: false, message: 'Title is no longer available in the catalog.' };
      }
      const entitlement = checkOfflineDownloadEntitlement(movie, user);
      if (!entitlement.allowed) {
        return {
          started: false,
          message: entitlement.reason ?? 'Offline renewal is not authorized for this title.',
        };
      }
      const base = createProtectedDownloadRecord(movie, entitlement.expirationDays);
      const refreshed: DownloadItem = {
        ...base,
        localProtectedUri: buildLocalMediaPath(movie.id),
      };
      setDownloads((prev) => [refreshed, ...prev.filter((d) => d.movieId !== movie.id)]);
      void launchNativeDownload(refreshed, movie);
      return { started: true, message: `Renewed offline license for ${movie.title}.` };
    },
    [launchNativeDownload, movies, user]
  );

  const markNotificationRead = useCallback((id: string) => {
    setNotifications((prev) =>
      prev.map((item) => (item.id === id ? { ...item, isRead: true } : item))
    );
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((item) => ({ ...item, isRead: true })));
  }, []);

  const addRecentSearch = useCallback((query: string) => {
    const trimmed = query.trim();
    if (!trimmed) return;
    setRecentSearches((prev) => [trimmed, ...prev.filter((q) => q !== trimmed)].slice(0, 8));
  }, []);

  const removeRecentSearch = useCallback((query: string) => {
    setRecentSearches((prev) => prev.filter((q) => q !== query));
  }, []);

  const clearRecentSearches = useCallback(() => {
    setRecentSearches([]);
  }, []);

  const recordWatchHistory = useCallback(
    (entry: Omit<WatchHistoryEntry, 'id' | 'watchedAt'>) => {
      setWatchHistory((prev) => [
        {
          ...entry,
          id: `wh_${Date.now()}`,
          watchedAt: 'Just now',
        },
        ...prev.filter((w) => w.contentId !== entry.contentId),
      ]);

      if (isAuthenticated && backendConnected) {
        apiClient
          .request(API_ENDPOINTS.userWatchHistory, {
            method: 'POST',
            body: JSON.stringify({
              contentType: entry.contentType,
              contentId: entry.contentId,
              title: entry.title,
              progress: entry.progress,
            }),
          })
          .catch(() => {});
      }
    },
    [backendConnected, isAuthenticated]
  );

  const clearWatchHistory = useCallback(() => {
    setWatchHistory([]);
  }, []);

  const usedStorageMb = useMemo(
    () =>
      downloads.reduce(
        (sum, d) => sum + Math.round(d.fileSizeMb * (d.status === 'completed' ? 1 : d.progress)),
        0
      ),
    [downloads]
  );

  const availableStorageMb =
    deviceFreeStorageMb !== null
      ? Math.max(0, deviceFreeStorageMb)
      : Math.max(1024, FALLBACK_DEVICE_STORAGE_MB - usedStorageMb);

  const unreadNotificationCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );

  const copy = useMemo(() => getCopy(settings.language), [settings.language]);

  const value = useMemo<AppContextValue>(
    () => ({
      authHydrated,
      isAuthenticated,
      backendConnected,
      hasSeenOnboarding,
      user,
      movies,
      seriesList,
      liveChannels,
      appBranding,
      catalogLoading,
      refreshCatalog,
      settings,
      copy,
      downloads,
      notifications,
      unreadNotificationCount,
      watchHistory,
      recentSearches,
      favoriteMovieIds,
      favoriteSeriesIds,
      favoriteChannelIds,
      favoriteTeamIds,
      reminderMatchIds,
      usedStorageMb,
      availableStorageMb,
      completeOnboarding,
      signIn,
      register,
      verifyPhoneOtp,
      refreshUserFromBackend,
      logout,
      updateUserProfile,
      updateSettings,
      toggleFavorite,
      isFavorite,
      toggleMatchReminder,
      startMovieDownload,
      pauseDownload,
      resumeDownload,
      cancelDownload,
      deleteDownload,
      clearExpiredDownloads,
      clearAllDownloads,
      renewDownload,
      markNotificationRead,
      markAllNotificationsRead,
      addRecentSearch,
      removeRecentSearch,
      clearRecentSearches,
      recordWatchHistory,
      clearWatchHistory,
    }),
    [
      addRecentSearch,
      appBranding,
      authHydrated,
      availableStorageMb,
      backendConnected,
      cancelDownload,
      catalogLoading,
      clearAllDownloads,
      clearExpiredDownloads,
      clearRecentSearches,
      clearWatchHistory,
      completeOnboarding,
      copy,
      deleteDownload,
      downloads,
      favoriteChannelIds,
      favoriteMovieIds,
      favoriteSeriesIds,
      favoriteTeamIds,
      hasSeenOnboarding,
      isAuthenticated,
      isFavorite,
      liveChannels,
      logout,
      markAllNotificationsRead,
      markNotificationRead,
      movies,
      notifications,
      pauseDownload,
      recentSearches,
      recordWatchHistory,
      refreshCatalog,
      refreshUserFromBackend,
      register,
      reminderMatchIds,
      removeRecentSearch,
      renewDownload,
      resumeDownload,
      seriesList,
      settings,
      signIn,
      startMovieDownload,
      toggleFavorite,
      toggleMatchReminder,
      unreadNotificationCount,
      updateSettings,
      updateUserProfile,
      usedStorageMb,
      user,
      verifyPhoneOtp,
      watchHistory,
    ]
  );

  return (
    <AppContext.Provider value={value}>
      <AppThemeProvider isDark={settings.darkMode}>{children}</AppThemeProvider>
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}

export { MOCK_SERIES };
