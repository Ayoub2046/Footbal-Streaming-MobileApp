'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  INITIAL_ADMIN_SETTINGS,
  INITIAL_BROADCASTS,
  INITIAL_CHANNELS,
  INITIAL_EPISODES,
  INITIAL_MATCHES,
  INITIAL_MOVIES,
  INITIAL_PAYMENTS,
  INITIAL_PLANS,
  INITIAL_PROVIDERS,
  INITIAL_RECENT_ACTIVITY,
  INITIAL_SERIES,
  INITIAL_UPLOAD_JOBS,
  INITIAL_USERS,
} from '@/data/adminMockData';
import { adminApiFetch } from '@/services/apiClient';
import {
  AccessTier,
  AdminActivityEvent,
  AdminChannel,
  AdminEpgProgram,
  AdminEpisode,
  AdminMovie,
  AdminNotificationBroadcast,
  AdminRole,
  AdminSeries,
  AdminSettingsState,
  AdminSportsMatch,
  AdminSubscriptionPlan,
  AdminUser,
  ChannelCategory,
  ChannelProvider,
  MovieAccessRules,
  MovieUploadJob,
  PaymentTransaction,
} from '@/types/admin';

export interface LiveDatabaseAnalytics {
  source: string;
  totalUsers: number;
  activeUsers: number;
  verifiedUsers: number;
  premiumSubscribers: number;
  activeSubscriptions: number;
  expiredSubscriptions: number;
  freeUsers: number;
  totalMovies: number;
  freeMovies: number;
  totalSeries: number;
  activeChannels: number;
  totalChannels: number;
  testChannels: number;
  licensedChannels: number;
  totalDownloads: number;
  activeStreamingViewers: number;
  totalTransactions: number;
  verifiedRevenueUsd: number;
}

interface ApiMovieItem {
  id: string;
  title: string;
  description?: string;
  posterUrl?: string;
  backdropUrl?: string;
  genre?: string;
  genres?: string[];
  releaseYear?: number;
  durationMinutes?: number;
  language?: string;
  subtitles?: string[];
  trailerUrl?: string;
  streamUrl?: string;
  accessTier?: string;
  published?: boolean;
  fileSizeMb?: number;
  uploadedBy?: string;
  createdAt?: string;
  viewsCount?: number;
  downloadsCount?: number;
  freeOnlineAllowed?: boolean;
  freeOfflineDownloadAllowed?: boolean;
  premiumOnlineAllowed?: boolean;
  premiumOfflineDownloadAllowed?: boolean;
  downloadExpirationDays?: number | null;
  availableTerritories?: string[];
  availableFrom?: string;
  availableUntil?: string;
  drmProtected?: boolean;
}

interface ApiChannelItem {
  id: string;
  name: string;
  shortCode?: string;
  brandColor?: string;
  secondaryColor?: string;
  logoUrl?: string;
  streamUrl?: string;
  language?: string;
  category?: ChannelCategory;
  country?: string;
  providerId?: string;
  sourceType?: string;
  licenseType?: string;
  accessTier?: string;
  availableTerritories?: string[];
  enabled?: boolean;
  isLive?: boolean;
  viewerCount?: number;
  bitrateKbps?: number;
  streamHealth?: 'healthy' | 'degraded' | 'offline';
  lastTestedAt?: string | null;
  currentProgram?: string;
  epg?: AdminEpgProgram[];
}

interface ApiUserItem {
  id: string;
  fullName: string;
  username: string;
  email: string;
  avatarUrl?: string;
  role: string;
  accountStatus?: string;
  countryCode?: string;
  createdAt?: string;
  lastLoginAt?: string | null;
  subscription?: {
    planCode?: string;
    status?: string;
  };
}

interface ApiSeriesItem {
  id: string;
  title: string;
  description?: string;
  posterUrl?: string;
  backdropUrl?: string;
  genre?: string;
  genres?: string[];
  releaseYear?: number;
  rating?: number;
  accessTier?: string;
  published?: boolean;
  seasons?: {
    seasonNumber: number;
    episodes?: {
      id: string;
      episodeNumber: number;
      title: string;
      description?: string;
      durationMinutes?: number;
      thumbnailUrl?: string;
      streamUrl?: string;
      published?: boolean;
    }[];
  }[];
}

interface ApiProviderItem {
  id: string;
  name: string;
  vendorType: string;
  endpointHost: string;
  status: string;
  maskedKeyHint?: string;
  uptimePercent?: number;
  latencyMs?: number;
  supportsEpg?: boolean;
  supportsAbr?: boolean;
  lastSyncedAt?: string | null;
}

interface ApiPaymentItem {
  id: string;
  referenceId: string;
  userName?: string;
  userEmail?: string;
  planCode?: string;
  amountCents?: number;
  provider?: string;
  status?: string;
  createdAt?: string;
}

interface ApiAuditItem {
  id: string;
  action: string;
  actorEmail?: string | null;
  resourceType: string;
  resourceId?: string | null;
  createdAt?: string;
}

export interface NewMovieUploadInput {
  title: string;
  description: string;
  posterUrl: string;
  backdropUrl: string;
  genre: string;
  genres: string[];
  releaseYear: number;
  durationMinutes: number;
  language: string;
  subtitles: string[];
  trailerUrl: string;
  streamUrl?: string;
  accessTier: AccessTier;
  published: boolean;
  accessRules: MovieAccessRules;
  fileName: string;
  fileSizeMb: number;
  simulateError?: boolean;
}

export interface PendingQuickFile {
  name: string;
  sizeMb: number;
}

interface AdminContextValue {
  isAuthenticated: boolean;
  apiSynced: boolean;
  liveAnalytics: LiveDatabaseAnalytics | null;
  refreshFromDatabase: () => Promise<void>;
  currentAdmin: {
    name: string;
    email: string;
    role: AdminRole;
    avatarUrl: string;
  };
  movies: AdminMovie[];
  uploadJobs: MovieUploadJob[];
  series: AdminSeries[];
  episodes: AdminEpisode[];
  channels: AdminChannel[];
  providers: ChannelProvider[];
  matches: AdminSportsMatch[];
  users: AdminUser[];
  plans: AdminSubscriptionPlan[];
  payments: PaymentTransaction[];
  broadcasts: AdminNotificationBroadcast[];
  recentActivity: AdminActivityEvent[];
  settings: AdminSettingsState;
  pendingQuickFile: PendingQuickFile | null;
  setPendingQuickFile: (file: PendingQuickFile | null) => void;

  signInAdmin: (email: string) => void;
  signOutAdmin: () => void;
  switchAdminRole: (role: AdminRole) => void;

  startMovieUpload: (
    input: NewMovieUploadInput
  ) => Promise<{ ok: boolean; error?: string; job: MovieUploadJob }>;
  retryUploadJob: (jobId: string) => void;
  updateMovie: (movieId: string, patch: Partial<AdminMovie>) => void;
  toggleMoviePublish: (movieId: string) => void;
  deleteMovie: (movieId: string) => void;

  addSeries: (series: Omit<AdminSeries, 'id' | 'updatedAt'>) => void;
  toggleSeriesPublish: (seriesId: string) => void;
  addEpisode: (
    episode: Omit<AdminEpisode, 'id' | 'viewsCount'>
  ) => Promise<{ ok: boolean; error?: string }>;
  toggleEpisodePublish: (episodeId: string) => void;

  toggleChannelEnabled: (channelId: string) => void;
  testChannelStream: (channelId: string) => Promise<{ ok: boolean; latencyMs: number; message: string }>;
  addChannel: (
    channel: Omit<AdminChannel, 'id' | 'viewerCount' | 'lastTestedAt'>
  ) => Promise<{ ok: boolean; error?: string }>;
  updateChannel: (channelId: string, patch: Partial<AdminChannel>) => void;
  addEpgProgram: (channelId: string, program: Omit<AdminEpgProgram, 'id'>) => void;

  addProvider: (provider: {
    name: string;
    vendorType: ChannelProvider['vendorType'];
    endpointHost: string;
    apiKey: string;
    supportsEpg: boolean;
    supportsAdaptiveBitrate: boolean;
  }) => void;
  updateProviderCredentials: (providerId: string, apiKey: string) => void;
  syncProvider: (providerId: string) => void;
  importChannelsFromProvider: (
    providerId: string,
    selectedNames: { name: string; category: ChannelCategory; country: string; accessTier: AccessTier }[]
  ) => void;

  updateMatch: (matchId: string, patch: Partial<AdminSportsMatch>) => void;
  addMatch: (match: Omit<AdminSportsMatch, 'id'>) => void;

  toggleUserSuspend: (userId: string) => void;
  updateUserRole: (userId: string, role: AdminRole) => void;

  updatePlan: (planId: AdminSubscriptionPlan['id'], patch: Partial<AdminSubscriptionPlan>) => void;
  sendBroadcast: (input: Omit<AdminNotificationBroadcast, 'id' | 'sentAt' | 'deliveredCount'>) => void;
  updateSettings: (patch: Partial<AdminSettingsState>) => void;
}

const AdminContext = createContext<AdminContextValue | null>(null);

function mapRoleSlugToDisplay(slug: string): AdminRole {
  if (slug === 'super_admin') return 'Super Admin';
  if (slug === 'content_manager') return 'Content Manager';
  if (slug === 'channel_ops' || slug === 'admin') return 'Channel Ops';
  if (slug === 'moderator' || slug === 'support' || slug === 'support_agent') return 'Moderator';
  return 'Subscriber';
}

function mapDisplayRoleToSlug(role: AdminRole): string {
  if (role === 'Super Admin') return 'super_admin';
  if (role === 'Content Manager') return 'content_manager';
  if (role === 'Channel Ops') return 'admin';
  if (role === 'Moderator') return 'support_agent';
  return 'customer';
}

function mapVendorType(raw: string): ChannelProvider['vendorType'] {
  if (raw === 'Broadcast CDN' || raw === 'Sports Rights Feed' || raw === 'Public News API') {
    return raw;
  }
  return 'REST + HLS Aggregator';
}

function mapPaymentMethod(provider?: string): PaymentTransaction['method'] {
  if (provider === 'stripe') return 'Stripe Card';
  if (provider === 'google_play') return 'Google Play Billing';
  if (provider === 'apple_iap') return 'Apple In-App Purchase';
  return 'EVC Plus / Zaad';
}

export function AdminProvider({ children }: { children: React.ReactNode }) {
  const [isAuthenticated, setIsAuthenticated] = useState(true);
  const [apiSynced, setApiSynced] = useState(false);
  const [liveAnalytics, setLiveAnalytics] = useState<LiveDatabaseAnalytics | null>(null);

  const [currentAdmin, setCurrentAdmin] = useState({
    name: 'Ayub Adan Abdi',
    email: 'ayoubadamupdy@gmail.com',
    role: 'Super Admin' as AdminRole,
    avatarUrl: '/images/avatar-default.jpg',
  });

  const [movies, setMovies] = useState<AdminMovie[]>(INITIAL_MOVIES);
  const [uploadJobs, setUploadJobs] = useState<MovieUploadJob[]>(INITIAL_UPLOAD_JOBS);
  const [series, setSeries] = useState<AdminSeries[]>(INITIAL_SERIES);
  const [episodes, setEpisodes] = useState<AdminEpisode[]>(INITIAL_EPISODES);
  const [channels, setChannels] = useState<AdminChannel[]>(INITIAL_CHANNELS);
  const [providers, setProviders] = useState<ChannelProvider[]>(INITIAL_PROVIDERS);
  const [matches, setMatches] = useState<AdminSportsMatch[]>(INITIAL_MATCHES);
  const [users, setUsers] = useState<AdminUser[]>(INITIAL_USERS);
  const [plans, setPlans] = useState<AdminSubscriptionPlan[]>(INITIAL_PLANS);
  const [payments, setPayments] = useState<PaymentTransaction[]>(INITIAL_PAYMENTS);
  const [broadcasts, setBroadcasts] = useState<AdminNotificationBroadcast[]>(INITIAL_BROADCASTS);
  const [recentActivity, setRecentActivity] = useState<AdminActivityEvent[]>(INITIAL_RECENT_ACTIVITY);
  const [settings, setSettings] = useState<AdminSettingsState>(INITIAL_ADMIN_SETTINGS);
  const [pendingQuickFile, setPendingQuickFile] = useState<PendingQuickFile | null>(null);

  const pushActivity = useCallback((event: Omit<AdminActivityEvent, 'id' | 'timeAgo'>) => {
    setRecentActivity((prev) => [
      { ...event, id: `act_${Date.now()}`, timeAgo: 'Just now' },
      ...prev.slice(0, 14),
    ]);
  }, []);

  const refreshFromDatabase = useCallback(async () => {
    try {
      const [
        analyticsRes,
        moviesRes,
        channelsRes,
        usersRes,
        seriesRes,
        providersRes,
        paymentsRes,
        auditRes,
      ] = await Promise.all([
        adminApiFetch<LiveDatabaseAnalytics>('/api/admin/analytics'),
        adminApiFetch<{ items: ApiMovieItem[] }>('/api/admin/movies'),
        adminApiFetch<{ items: ApiChannelItem[] }>('/api/admin/channels'),
        adminApiFetch<{ items: ApiUserItem[] }>('/api/admin/users'),
        adminApiFetch<{ items: ApiSeriesItem[] }>('/api/admin/series'),
        adminApiFetch<{ items: ApiProviderItem[] }>('/api/admin/providers'),
        adminApiFetch<{ items: ApiPaymentItem[] }>('/api/admin/payments'),
        adminApiFetch<{ items: ApiAuditItem[] }>('/api/admin/audit-logs?limit=15'),
      ]);

      setLiveAnalytics(analyticsRes);
      setApiSynced(true);

      if (Array.isArray(moviesRes.items)) {
        setMovies(
          moviesRes.items.map((m) => ({
            id: m.id,
            title: m.title,
            description: m.description ?? '',
            posterUrl: m.posterUrl ?? '/images/poster-mogadishu.jpg',
            backdropUrl: m.backdropUrl ?? m.posterUrl ?? '/images/poster-horizon.jpg',
            genre: m.genre ?? m.genres?.[0] ?? 'Drama',
            genres: Array.isArray(m.genres) ? m.genres : ['Drama'],
            releaseYear: Number(m.releaseYear ?? 2026),
            durationMinutes: Number(m.durationMinutes ?? 90),
            language: m.language ?? 'Somali / English',
            subtitles: Array.isArray(m.subtitles) ? m.subtitles : ['English', 'Somali'],
            trailerUrl: m.trailerUrl ?? '',
            streamUrl: m.streamUrl ?? '',
            accessTier: m.accessTier === 'PREMIUM' ? 'PREMIUM' : 'FREE',
            published: Boolean(m.published),
            fileSizeMb: Number(m.fileSizeMb ?? 320),
            uploadedBy: m.uploadedBy ?? 'Admin',
            uploadedAt: m.createdAt ? new Date(m.createdAt).toLocaleDateString() : 'Synced',
            encodingStatus: 'Completed',
            thumbnailStatus: 'Generated',
            playbackReady: true,
            viewsCount: Number(m.viewsCount ?? 0),
            downloadsCount: Number(m.downloadsCount ?? 0),
            accessRules: {
              freeOnline: Boolean(m.freeOnlineAllowed),
              freeOfflineDownload: Boolean(m.freeOfflineDownloadAllowed),
              premiumOnline: Boolean(m.premiumOnlineAllowed),
              premiumOfflineDownload: Boolean(m.premiumOfflineDownloadAllowed),
              downloadExpirationDays: m.downloadExpirationDays ?? 30,
              availableTerritories: Array.isArray(m.availableTerritories)
                ? m.availableTerritories
                : ['Global'],
              availableFrom: m.availableFrom ?? '2026-01-01',
              availableUntil: m.availableUntil,
              drmProtected: Boolean(m.drmProtected),
            },
          }))
        );
      }

      if (Array.isArray(channelsRes.items)) {
        setChannels(
          channelsRes.items.map((c) => ({
            id: c.id,
            name: c.name,
            shortCode: c.shortCode ?? 'TV',
            brandColor: c.brandColor ?? '#7C3AED',
            secondaryColor: c.secondaryColor ?? '#2563EB',
            logoUrl: c.logoUrl,
            streamUrl: c.streamUrl,
            language: c.language ?? 'Somali',
            category: c.category ?? 'Entertainment',
            country: c.country ?? 'Somalia',
            providerId: c.providerId ?? '',
            providerName:
              c.licenseType === 'LICENSED_CHANNEL' || c.sourceType === 'LICENSED_PROVIDER'
                ? 'LICENSED CHANNEL'
                : 'TEST CHANNEL',
            accessTier: c.accessTier === 'PREMIUM' ? 'PREMIUM' : 'FREE',
            availableTerritories: Array.isArray(c.availableTerritories)
              ? c.availableTerritories
              : ['Global'],
            enabled: Boolean(c.enabled),
            isLive: Boolean(c.isLive),
            viewerCount: Number(c.viewerCount ?? 0),
            bitrateKbps: Number(c.bitrateKbps ?? 4800),
            streamHealth: c.streamHealth ?? 'healthy',
            lastTestedAt: c.lastTestedAt
              ? new Date(c.lastTestedAt).toLocaleTimeString()
              : 'Not tested',
            currentProgram: c.currentProgram ?? `${c.name} — Live`,
            epg: Array.isArray(c.epg) ? c.epg : [],
          }))
        );
      }

      if (Array.isArray(usersRes.items)) {
        setUsers(
          usersRes.items.map((u) => ({
            id: u.id,
            fullName: u.fullName,
            username: u.username,
            email: u.email,
            avatarUrl: u.avatarUrl ?? '/images/avatar-default.jpg',
            role: mapRoleSlugToDisplay(u.role),
            subscriptionTier:
              u.subscription?.planCode === 'yearly'
                ? 'Yearly'
                : u.subscription?.planCode === 'monthly'
                ? 'Monthly'
                : u.subscription?.planCode === 'weekly'
                ? 'Weekly'
                : 'Free',
            subscriptionStatus:
              u.subscription?.status === 'active'
                ? 'Active'
                : u.subscription?.status === 'expired'
                ? 'Expired'
                : 'Free Tier',
            accountStatus: u.accountStatus === 'suspended' ? 'Suspended' : 'Active',
            country: u.countryCode ?? 'SO',
            joinedAt: u.createdAt ? new Date(u.createdAt).toLocaleDateString() : '—',
            lastActiveAt: u.lastLoginAt
              ? new Date(u.lastLoginAt).toLocaleString()
              : 'Synced',
            downloadsCount: 0,
            streamsThisMonth: 0,
            recentActivity: [],
          }))
        );
      }

      if (Array.isArray(seriesRes.items)) {
        const mappedSeries: AdminSeries[] = [];
        const mappedEps: AdminEpisode[] = [];
        for (const s of seriesRes.items) {
          const seasonsArr = Array.isArray(s.seasons) ? s.seasons : [];
          let totalEps = 0;
          for (const sn of seasonsArr) {
            for (const ep of sn.episodes ?? []) {
              totalEps += 1;
              mappedEps.push({
                id: ep.id,
                seriesId: s.id,
                seriesTitle: s.title,
                seasonNumber: sn.seasonNumber,
                episodeNumber: ep.episodeNumber,
                title: ep.title,
                description: ep.description ?? '',
                durationLabel: `${Number(ep.durationMinutes ?? 45)}m`,
                thumbnailUrl:
                  ep.thumbnailUrl && ep.thumbnailUrl !== '/images/poster-stadium.jpg'
                    ? ep.thumbnailUrl
                    : s.posterUrl && s.posterUrl !== '/images/poster-stadium.jpg'
                      ? s.posterUrl
                      : '/images/poster-mogadishu.jpg',
                streamUrl: ep.streamUrl ?? '',
                published: Boolean(ep.published),
                viewsCount: 0,
              });
            }
          }
          const genres = Array.isArray(s.genres) && s.genres.length ? s.genres : [s.genre ?? 'Drama'];
          mappedSeries.push({
            id: s.id,
            title: s.title,
            description: s.description ?? '',
            posterUrl:
              s.posterUrl && s.posterUrl !== '/images/poster-stadium.jpg'
                ? s.posterUrl
                : '/images/poster-mogadishu.jpg',
            backdropUrl:
              s.backdropUrl && s.backdropUrl !== '/images/poster-stadium.jpg'
                ? s.backdropUrl
                : '/images/poster-horizon.jpg',
            genre: genres[0],
            genres,
            releaseYear: Number(s.releaseYear ?? 2026),
            rating: Number(s.rating ?? 4.7),
            accessTier: s.accessTier === 'PREMIUM' ? 'PREMIUM' : 'FREE',
            seasonsCount: Math.max(1, seasonsArr.length),
            episodesCount: totalEps,
            published: Boolean(s.published),
            updatedAt: 'Synced',
          });
        }
        setSeries(mappedSeries);
        setEpisodes(mappedEps);
      }

      if (Array.isArray(providersRes.items)) {
        setProviders(
          providersRes.items.map((p) => ({
            id: p.id,
            name: p.name,
            vendorType: mapVendorType(p.vendorType),
            endpointHost: p.endpointHost,
            status:
              p.status === 'connected' || p.status === 'degraded'
                ? p.status
                : 'awaiting_credentials',
            credentialsConfigured: p.status === 'connected',
            maskedKeyHint: p.maskedKeyHint ?? 'Not configured',
            uptimePercent: Number(p.uptimePercent ?? 99.9),
            latencyMs: Number(p.latencyMs ?? 50),
            importedChannelsCount: 0,
            availableCatalogCount: 0,
            supportsEpg: Boolean(p.supportsEpg),
            supportsAdaptiveBitrate: Boolean(p.supportsAbr),
            lastSyncAt: p.lastSyncedAt
              ? new Date(p.lastSyncedAt).toLocaleString()
              : 'Never',
          }))
        );
      }

      if (Array.isArray(paymentsRes.items)) {
        setPayments(
          paymentsRes.items.map((p) => ({
            id: p.id,
            referenceId: p.referenceId,
            userName: p.userName ?? 'Customer',
            userEmail: p.userEmail ?? '',
            planName: `${String(p.planCode ?? 'monthly').toUpperCase()} Plan`,
            amountUsd: Number(((p.amountCents ?? 0) / 100).toFixed(2)),
            method: mapPaymentMethod(p.provider),
            status:
              p.status === 'SUCCESS'
                ? 'Succeeded'
                : p.status === 'PENDING' || p.status === 'CREATED'
                ? 'Pending'
                : p.status === 'REFUNDED'
                ? 'Refunded'
                : 'Failed',
            createdAt: p.createdAt ? new Date(p.createdAt).toLocaleString() : '—',
          }))
        );
      }

      if (Array.isArray(auditRes.items) && auditRes.items.length > 0) {
        setRecentActivity(
          auditRes.items.map((a) => ({
            id: a.id,
            type: a.action.includes('channel')
              ? 'channel'
              : a.action.includes('user') || a.action.includes('auth')
              ? 'user'
              : a.action.includes('movie')
              ? 'upload'
              : a.action.includes('payment')
              ? 'payment'
              : 'alert',
            title: a.action,
            detail: `${a.actorEmail ?? 'system'} • ${a.resourceType}${a.resourceId ? ` (${a.resourceId.slice(0, 8)})` : ''}`,
            timeAgo: a.createdAt ? new Date(a.createdAt).toLocaleTimeString() : 'Live',
          }))
        );
      }
    } catch {
      setApiSynced(false);
    }
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;
    const timer = setTimeout(() => {
      void refreshFromDatabase();
    }, 0);
    return () => clearTimeout(timer);
  }, [isAuthenticated, refreshFromDatabase]);

  useEffect(() => {
    const hasActive = uploadJobs.some(
      (j) =>
        j.stage === 'queued' ||
        j.stage === 'uploading' ||
        j.stage === 'encoding' ||
        j.stage === 'thumbnails'
    );
    if (!hasActive) return;

    const timer = setInterval(() => {
      const newlyReadyMovieIds: string[] = [];
      setUploadJobs((prevJobs) =>
        prevJobs.map((job) => {
          if (job.stage === 'ready' || job.stage === 'failed') return job;
          if (job.stage === 'queued') return { ...job, stage: 'uploading', progress: 12 };
          if (job.stage === 'uploading') {
            const nextProg = Math.min(100, job.progress + 22);
            if (nextProg >= 100) {
              return { ...job, progress: 100, stage: 'encoding', encodingProgress: 18 };
            }
            return { ...job, progress: nextProg };
          }
          if (job.stage === 'encoding') {
            const nextEnc = Math.min(100, job.encodingProgress + 28);
            if (nextEnc >= 100) {
              return { ...job, encodingProgress: 100, stage: 'thumbnails' };
            }
            return { ...job, encodingProgress: nextEnc };
          }
          if (job.stage === 'thumbnails') {
            newlyReadyMovieIds.push(job.movieId);
            return {
              ...job,
              stage: 'ready',
              thumbnailGenerated: true,
              playbackReady: true,
            };
          }
          return job;
        })
      );

      if (newlyReadyMovieIds.length > 0) {
        const readySet = new Set(newlyReadyMovieIds);
        setMovies((prev) =>
          prev.map((m) =>
            readySet.has(m.id)
              ? {
                  ...m,
                  encodingStatus: 'Completed',
                  thumbnailStatus: 'Generated',
                  playbackReady: true,
                }
              : m
          )
        );
      }
    }, 650);

    return () => clearInterval(timer);
  }, [uploadJobs]);

  const signInAdmin = useCallback((email: string) => {
    setCurrentAdmin((prev) => ({ ...prev, email: email.trim() || prev.email }));
    setIsAuthenticated(true);
  }, []);

  const signOutAdmin = useCallback(() => {
    setIsAuthenticated(false);
  }, []);

  const switchAdminRole = useCallback((role: AdminRole) => {
    setCurrentAdmin((prev) => ({ ...prev, role }));
  }, []);

  const startMovieUpload = useCallback(
    async (
      input: NewMovieUploadInput
    ): Promise<{ ok: boolean; error?: string; job: MovieUploadJob }> => {
      const movieId = `mov_${Date.now()}`;
      const jobId = `job_${Date.now()}`;
      const resolvedStreamUrl =
        input.streamUrl ||
        input.trailerUrl ||
        'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4';

      const job: MovieUploadJob = {
        id: jobId,
        movieId,
        title: input.title.trim(),
        fileName: input.fileName,
        fileSizeMb: input.fileSizeMb,
        progress: input.simulateError ? 44 : 100,
        stage: input.simulateError ? 'failed' : 'ready',
        encodingProgress: input.simulateError ? 0 : 100,
        thumbnailGenerated: !input.simulateError,
        playbackReady: !input.simulateError,
        errorMessage: input.simulateError
          ? 'Storage chunk checksum mismatch during multipart upload (simulated failure).'
          : undefined,
        startedAt: 'Just now',
        accessTier: input.accessTier,
        published: input.published,
      };

      if (input.simulateError) {
        setUploadJobs((prev) => [job, ...prev]);
        return { ok: false, error: job.errorMessage, job };
      }

      try {
        await adminApiFetch('/api/admin/movies', {
          method: 'POST',
          body: {
            title: input.title.trim(),
            description: input.description.trim(),
            posterUrl: input.posterUrl || '/images/poster-mogadishu.jpg',
            backdropUrl: input.backdropUrl || input.posterUrl || '/images/poster-horizon.jpg',
            genre: input.genre,
            genres: input.genres.length ? input.genres : [input.genre],
            releaseYear: input.releaseYear,
            durationMinutes: Math.max(1, Number(input.durationMinutes) || 1),
            language: input.language,
            subtitles: input.subtitles,
            trailerUrl: input.trailerUrl || resolvedStreamUrl,
            streamUrl: resolvedStreamUrl,
            accessTier: input.accessTier,
            fileSizeMb: Math.max(1, Math.round(input.fileSizeMb)),
            freeOnlineAllowed: input.accessRules.freeOnline,
            freeOfflineDownloadAllowed: input.accessRules.freeOfflineDownload,
            premiumOnlineAllowed: input.accessRules.premiumOnline,
            premiumOfflineDownloadAllowed: input.accessRules.premiumOfflineDownload,
            downloadExpirationDays: input.accessRules.downloadExpirationDays,
            availableTerritories: input.accessRules.availableTerritories,
            drmProtected: input.accessRules.drmProtected,
            published: input.published,
          },
        });
        setUploadJobs((prev) => [job, ...prev]);
        await refreshFromDatabase();
        return { ok: true, job };
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Failed saving movie to Supabase database.';
        const failedJob: MovieUploadJob = {
          ...job,
          stage: 'failed',
          playbackReady: false,
          errorMessage: message,
        };
        setUploadJobs((prev) => [failedJob, ...prev]);
        setMovies((prev) => prev.filter((m) => m.id !== movieId));
        return { ok: false, error: message, job: failedJob };
      }
    },
    [currentAdmin.name, refreshFromDatabase]
  );

  const retryUploadJob = useCallback((jobId: string) => {
    setUploadJobs((prev) =>
      prev.map((j) =>
        j.id === jobId
          ? { ...j, stage: 'uploading', progress: 35, encodingProgress: 0, errorMessage: undefined }
          : j
      )
    );
  }, []);

  const updateMovie = useCallback(
    (movieId: string, patch: Partial<AdminMovie>) => {
      setMovies((prev) => prev.map((m) => (m.id === movieId ? { ...m, ...patch } : m)));
      adminApiFetch(`/api/admin/movies/${movieId}`, {
        method: 'PATCH',
        body: {
          title: patch.title,
          description: patch.description,
          accessTier: patch.accessTier,
          published: patch.published,
          freeOnlineAllowed: patch.accessRules?.freeOnline,
          freeOfflineDownloadAllowed: patch.accessRules?.freeOfflineDownload,
        },
      })
        .then(() => refreshFromDatabase())
        .catch(() => undefined);
    },
    [refreshFromDatabase]
  );

  const toggleMoviePublish = useCallback(
    (movieId: string) => {
      const target = movies.find((m) => m.id === movieId);
      if (!target) return;
      const next = !target.published;
      setMovies((prev) => prev.map((m) => (m.id === movieId ? { ...m, published: next } : m)));
      adminApiFetch(`/api/admin/movies/${movieId}`, {
        method: 'PATCH',
        body: { published: next },
      })
        .then(() => refreshFromDatabase())
        .catch(() => undefined);
    },
    [movies, refreshFromDatabase]
  );

  const deleteMovie = useCallback(
    (movieId: string) => {
      setMovies((prev) => prev.filter((m) => m.id !== movieId));
      setUploadJobs((prev) => prev.filter((j) => j.movieId !== movieId));
      adminApiFetch(`/api/admin/movies/${movieId}`, { method: 'DELETE' })
        .then(() => refreshFromDatabase())
        .catch(() => undefined);
    },
    [refreshFromDatabase]
  );

  const addSeries = useCallback(
    (input: Omit<AdminSeries, 'id' | 'updatedAt'>) => {
      adminApiFetch('/api/admin/series', {
        method: 'POST',
        body: {
          title: input.title,
          description: input.description,
          posterUrl: input.posterUrl,
          backdropUrl: input.backdropUrl,
          genres: input.genres?.length ? input.genres : [input.genre],
          releaseYear: input.releaseYear,
          accessTier: input.accessTier,
          published: input.published,
        },
      })
        .then(() => refreshFromDatabase())
        .catch(() => {
          setSeries((prev) => [{ ...input, id: `ser_${Date.now()}`, updatedAt: 'Just now' }, ...prev]);
        });
    },
    [refreshFromDatabase]
  );

  const toggleSeriesPublish = useCallback((seriesId: string) => {
    setSeries((prev) =>
      prev.map((s) => (s.id === seriesId ? { ...s, published: !s.published } : s))
    );
  }, []);

  const addEpisode = useCallback(
    async (
      input: Omit<AdminEpisode, 'id' | 'viewsCount'>
    ): Promise<{ ok: boolean; error?: string }> => {
      const parsedMins = parseInt(input.durationLabel.replace(/[^0-9]/g, ''), 10) || 45;
      try {
        await adminApiFetch(`/api/admin/series/${input.seriesId}/episodes`, {
          method: 'POST',
          body: {
            seasonNumber: input.seasonNumber,
            episodeNumber: input.episodeNumber,
            title: input.title,
            description: input.description,
            durationMinutes: parsedMins,
            thumbnailUrl: input.thumbnailUrl,
            streamUrl: input.streamUrl,
            published: input.published,
          },
        });
        await refreshFromDatabase();
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Failed saving episode to Supabase.',
        };
      }
    },
    [refreshFromDatabase]
  );

  const toggleEpisodePublish = useCallback(
    (episodeId: string) => {
      const target = episodes.find((e) => e.id === episodeId);
      if (!target) return;
      const next = !target.published;
      setEpisodes((prev) =>
        prev.map((e) => (e.id === episodeId ? { ...e, published: next } : e))
      );
      adminApiFetch(`/api/admin/episodes/${episodeId}`, {
        method: 'PATCH',
        body: { published: next },
      })
        .then(() => refreshFromDatabase())
        .catch(() => undefined);
    },
    [episodes, refreshFromDatabase]
  );

  const toggleChannelEnabled = useCallback(
    (channelId: string) => {
      const ch = channels.find((c) => c.id === channelId);
      if (!ch) return;
      const next = !ch.enabled;
      setChannels((prev) =>
        prev.map((c) =>
          c.id === channelId
            ? { ...c, enabled: next, isLive: next, streamHealth: next ? 'healthy' : 'offline' }
            : c
        )
      );
      adminApiFetch(`/api/admin/channels/${channelId}`, {
        method: 'PATCH',
        body: { enabled: next },
      })
        .then(() => refreshFromDatabase())
        .catch(() => undefined);
    },
    [channels, refreshFromDatabase]
  );

  const testChannelStream = useCallback(
    async (channelId: string) => {
      try {
        const res = await adminApiFetch<{
          probe: {
            channelStatus: string;
            httpStatus: number | null;
            latencyMs: number;
            error: string | null;
          };
        }>(`/api/admin/iptv/channels/${channelId}/test`, { method: 'POST' });
        await refreshFromDatabase();
        const ok = res.probe.channelStatus === 'ACTIVE';
        return {
          ok,
          latencyMs: res.probe.latencyMs ?? 0,
          message: ok
            ? `HTTP ${res.probe.httpStatus ?? 200} OK • ${res.probe.latencyMs}ms latency`
            : res.probe.error ?? `Probe returned status ${res.probe.channelStatus}`,
        };
      } catch (err) {
        return {
          ok: false,
          latencyMs: 0,
          message: err instanceof Error ? err.message : 'Stream probe failed.',
        };
      }
    },
    [refreshFromDatabase]
  );

  const addChannel = useCallback(
    async (
      input: Omit<AdminChannel, 'id' | 'viewerCount' | 'lastTestedAt'>
    ): Promise<{ ok: boolean; error?: string }> => {
      try {
        await adminApiFetch('/api/admin/channels', {
          method: 'POST',
          body: {
            name: input.name,
            shortCode: input.shortCode,
            category: input.category,
            country: input.country,
            language: input.language || 'Somali',
            streamUrl: input.streamUrl,
            brandColor: input.brandColor,
            accessTier: input.accessTier,
            enabled: input.enabled,
            licenseType: 'TEST_CHANNEL',
          },
        });
        await refreshFromDatabase();
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Failed saving live channel to Supabase.',
        };
      }
    },
    [refreshFromDatabase]
  );

  const updateChannel = useCallback(
    (channelId: string, patch: Partial<AdminChannel>) => {
      setChannels((prev) => prev.map((c) => (c.id === channelId ? { ...c, ...patch } : c)));
      adminApiFetch(`/api/admin/channels/${channelId}`, {
        method: 'PATCH',
        body: {
          name: patch.name,
          category: patch.category,
          country: patch.country,
          language: patch.language,
          streamUrl: patch.streamUrl,
          brandColor: patch.brandColor,
          accessTier: patch.accessTier,
          enabled: patch.enabled,
        },
      })
        .then(() => refreshFromDatabase())
        .catch(() => undefined);
    },
    [refreshFromDatabase]
  );

  const addEpgProgram = useCallback(
    (channelId: string, program: Omit<AdminEpgProgram, 'id'>) => {
      setChannels((prev) =>
        prev.map((c) =>
          c.id === channelId
            ? {
                ...c,
                epg: [...c.epg, { ...program, id: `epg_${Date.now()}` }],
                currentProgram: program.isLiveNow ? program.title : c.currentProgram,
              }
            : c
        )
      );
    },
    []
  );

  const addProvider = useCallback(
    (input: {
      name: string;
      vendorType: ChannelProvider['vendorType'];
      endpointHost: string;
      apiKey: string;
      supportsEpg: boolean;
      supportsAdaptiveBitrate: boolean;
    }) => {
      adminApiFetch('/api/admin/providers', {
        method: 'POST',
        body: {
          name: input.name,
          vendorType: input.vendorType,
          endpointHost: input.endpointHost,
          apiSecret: input.apiKey || 'awaiting_secret_key',
          supportsEpg: input.supportsEpg,
          supportsAbr: input.supportsAdaptiveBitrate,
        },
      })
        .then(() => refreshFromDatabase())
        .catch(() => undefined);
    },
    [refreshFromDatabase]
  );

  const updateProviderCredentials = useCallback((providerId: string, apiKey: string) => {
    const tail = apiKey.trim().slice(-4) || '0000';
    setProviders((prev) =>
      prev.map((p) =>
        p.id === providerId
          ? {
              ...p,
              credentialsConfigured: true,
              status: 'connected',
              maskedKeyHint: `vault_••••••${tail}`,
            }
          : p
      )
    );
  }, []);

  const syncProvider = useCallback(() => {
    void refreshFromDatabase();
  }, [refreshFromDatabase]);

  const importChannelsFromProvider = useCallback(
    (
      providerId: string,
      selected: { name: string; category: ChannelCategory; country: string; accessTier: AccessTier }[]
    ) => {
      if (!selected.length) return;
      adminApiFetch('/api/admin/channels/import', {
        method: 'POST',
        body: { providerId, channels: selected },
      })
        .then(() => refreshFromDatabase())
        .catch(() => undefined);
    },
    [refreshFromDatabase]
  );

  const updateMatch = useCallback((matchId: string, patch: Partial<AdminSportsMatch>) => {
    setMatches((prev) => prev.map((m) => (m.id === matchId ? { ...m, ...patch } : m)));
  }, []);

  const addMatch = useCallback(
    (input: Omit<AdminSportsMatch, 'id'>) => {
      setMatches((prev) => [{ ...input, id: `match_${Date.now()}` }, ...prev]);
      pushActivity({
        type: 'channel',
        title: `Sports Fixture Added: ${input.homeTeamName} vs ${input.awayTeamName}`,
        detail: `${input.sport} • ${input.competition}`,
      });
    },
    [pushActivity]
  );

  const toggleUserSuspend = useCallback(
    (userId: string) => {
      const target = users.find((u) => u.id === userId);
      if (!target) return;
      const nextStatus = target.accountStatus === 'Active' ? 'suspended' : 'active';
      setUsers((prev) =>
        prev.map((u) =>
          u.id === userId
            ? { ...u, accountStatus: nextStatus === 'suspended' ? 'Suspended' : 'Active' }
            : u
        )
      );
      adminApiFetch(`/api/admin/users/${userId}/status`, {
        method: 'PATCH',
        body: { accountStatus: nextStatus },
      })
        .then(() => refreshFromDatabase())
        .catch(() => undefined);
    },
    [users, refreshFromDatabase]
  );

  const updateUserRole = useCallback(
    (userId: string, role: AdminRole) => {
      setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, role } : u)));
      adminApiFetch(`/api/admin/users/${userId}/role`, {
        method: 'PATCH',
        body: { role: mapDisplayRoleToSlug(role) },
      })
        .then(() => refreshFromDatabase())
        .catch(() => undefined);
    },
    [refreshFromDatabase]
  );

  const updatePlan = useCallback(
    (planId: AdminSubscriptionPlan['id'], patch: Partial<AdminSubscriptionPlan>) => {
      setPlans((prev) => prev.map((p) => (p.id === planId ? { ...p, ...patch } : p)));
      adminApiFetch(`/api/admin/plans/${planId}`, {
        method: 'PATCH',
        body: {
          priceCents: patch.priceUsd !== undefined ? Math.round(patch.priceUsd * 100) : undefined,
          maxOfflineDownloads: patch.maxOfflineDownloads,
          maxConcurrentDevices: patch.maxDevices,
          isActive: patch.active,
        },
      })
        .then(() => refreshFromDatabase())
        .catch(() => undefined);
    },
    [refreshFromDatabase]
  );

  const sendBroadcast = useCallback(
    (input: Omit<AdminNotificationBroadcast, 'id' | 'sentAt' | 'deliveredCount'>) => {
      adminApiFetch('/api/admin/notifications/broadcast', {
        method: 'POST',
        body: {
          title: input.title,
          body: input.body,
          category: input.category,
        },
      })
        .then(() => refreshFromDatabase())
        .catch(() => undefined);

      setBroadcasts((prev) => [
        {
          ...input,
          id: `bc_${Date.now()}`,
          sentAt: 'Just now',
          deliveredCount: liveAnalytics?.totalUsers ?? users.length,
        },
        ...prev,
      ]);
    },
    [liveAnalytics?.totalUsers, refreshFromDatabase, users.length]
  );

  const updateSettings = useCallback((patch: Partial<AdminSettingsState>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const value = useMemo<AdminContextValue>(
    () => ({
      isAuthenticated,
      apiSynced,
      liveAnalytics,
      refreshFromDatabase,
      currentAdmin,
      movies,
      uploadJobs,
      series,
      episodes,
      channels,
      providers,
      matches,
      users,
      plans,
      payments,
      broadcasts,
      recentActivity,
      settings,
      pendingQuickFile,
      setPendingQuickFile,
      signInAdmin,
      signOutAdmin,
      switchAdminRole,
      startMovieUpload,
      retryUploadJob,
      updateMovie,
      toggleMoviePublish,
      deleteMovie,
      addSeries,
      toggleSeriesPublish,
      addEpisode,
      toggleEpisodePublish,
      toggleChannelEnabled,
      testChannelStream,
      addChannel,
      updateChannel,
      addEpgProgram,
      addProvider,
      updateProviderCredentials,
      syncProvider,
      importChannelsFromProvider,
      updateMatch,
      addMatch,
      toggleUserSuspend,
      updateUserRole,
      updatePlan,
      sendBroadcast,
      updateSettings,
    }),
    [
      addChannel,
      addEpgProgram,
      addEpisode,
      addMatch,
      addProvider,
      addSeries,
      apiSynced,
      broadcasts,
      channels,
      currentAdmin,
      deleteMovie,
      episodes,
      importChannelsFromProvider,
      isAuthenticated,
      liveAnalytics,
      matches,
      movies,
      payments,
      pendingQuickFile,
      plans,
      providers,
      recentActivity,
      refreshFromDatabase,
      retryUploadJob,
      sendBroadcast,
      series,
      settings,
      signInAdmin,
      signOutAdmin,
      startMovieUpload,
      switchAdminRole,
      syncProvider,
      testChannelStream,
      toggleChannelEnabled,
      toggleEpisodePublish,
      toggleMoviePublish,
      toggleSeriesPublish,
      toggleUserSuspend,
      updateChannel,
      updateMatch,
      updateMovie,
      updatePlan,
      updateProviderCredentials,
      updateSettings,
      updateUserRole,
      uploadJobs,
      users,
    ]
  );

  return <AdminContext.Provider value={value}>{children}</AdminContext.Provider>;
}

export function useAdmin(): AdminContextValue {
  const ctx = useContext(AdminContext);
  if (!ctx) {
    throw new Error('useAdmin must be used within AdminProvider');
  }
  return ctx;
}
