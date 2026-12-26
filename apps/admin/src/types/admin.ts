export type AccessTier = 'FREE' | 'PREMIUM';

export type AdminRole =
  | 'Super Admin'
  | 'Content Manager'
  | 'Channel Ops'
  | 'Moderator'
  | 'Subscriber';

export interface MovieAccessRules {
  freeOnline: boolean;
  freeOfflineDownload: boolean;
  premiumOnline: boolean;
  premiumOfflineDownload: boolean;
  downloadExpirationDays: number | null;
  availableTerritories: string[];
  availableFrom: string;
  availableUntil?: string;
  drmProtected: boolean;
}

export type UploadStage =
  | 'queued'
  | 'uploading'
  | 'encoding'
  | 'thumbnails'
  | 'ready'
  | 'failed';

export interface AdminMovie {
  id: string;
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
  streamUrl: string;
  accessTier: AccessTier;
  published: boolean;
  fileSizeMb: number;
  uploadedBy: string;
  uploadedAt: string;
  encodingStatus: 'Completed' | 'Encoding HLS' | 'Pending' | 'Failed';
  thumbnailStatus: 'Generated' | 'Processing' | 'Failed';
  playbackReady: boolean;
  viewsCount: number;
  downloadsCount: number;
  accessRules: MovieAccessRules;
}

export interface MovieUploadJob {
  id: string;
  movieId: string;
  title: string;
  fileName: string;
  fileSizeMb: number;
  progress: number;
  stage: UploadStage;
  encodingProgress: number;
  thumbnailGenerated: boolean;
  playbackReady: boolean;
  errorMessage?: string;
  startedAt: string;
  accessTier: AccessTier;
  published: boolean;
}

export interface AdminEpisode {
  id: string;
  seriesId: string;
  seriesTitle: string;
  seasonNumber: number;
  episodeNumber: number;
  title: string;
  description: string;
  durationLabel: string;
  thumbnailUrl: string;
  streamUrl: string;
  published: boolean;
  viewsCount: number;
}

export interface AdminSeries {
  id: string;
  title: string;
  description: string;
  posterUrl: string;
  backdropUrl: string;
  genre: string;
  genres: string[];
  releaseYear: number;
  rating: number;
  accessTier: AccessTier;
  seasonsCount: number;
  episodesCount: number;
  published: boolean;
  updatedAt: string;
}

export type ChannelCategory =
  | 'Sports'
  | 'News'
  | 'Entertainment'
  | 'Kids'
  | 'Documentary';

export interface AdminEpgProgram {
  id: string;
  title: string;
  startTime: string;
  endTime: string;
  description: string;
  isLiveNow?: boolean;
}

export interface AdminChannel {
  id: string;
  name: string;
  shortCode: string;
  brandColor: string;
  secondaryColor: string;
  logoUrl?: string;
  streamUrl?: string;
  language?: string;
  category: ChannelCategory;
  country: string;
  providerId: string;
  providerName: string;
  accessTier: AccessTier;
  availableTerritories: string[];
  enabled: boolean;
  isLive: boolean;
  viewerCount: number;
  bitrateKbps: number;
  streamHealth: 'healthy' | 'degraded' | 'offline';
  lastTestedAt: string;
  currentProgram: string;
  epg: AdminEpgProgram[];
}

export interface ChannelProvider {
  id: string;
  name: string;
  vendorType: 'REST + HLS Aggregator' | 'Broadcast CDN' | 'Sports Rights Feed' | 'Public News API';
  endpointHost: string;
  status: 'connected' | 'degraded' | 'awaiting_credentials';
  credentialsConfigured: boolean;
  maskedKeyHint: string;
  uptimePercent: number;
  latencyMs: number;
  importedChannelsCount: number;
  availableCatalogCount: number;
  supportsEpg: boolean;
  supportsAdaptiveBitrate: boolean;
  lastSyncAt: string;
}

export type SportType = 'Football' | 'Basketball' | 'Tennis' | 'Other';
export type MatchStatus = 'LIVE' | 'UPCOMING' | 'FINISHED';

export interface AdminSportsMatch {
  id: string;
  sport: SportType;
  competition: string;
  venue: string;
  status: MatchStatus;
  minuteOrTime: string;
  dateLabel: string;
  homeTeamName: string;
  homeShort: string;
  homeColor: string;
  awayTeamName: string;
  awayShort: string;
  awayColor: string;
  homeScore: number | null;
  awayScore: number | null;
  hasLicensedVideoBroadcast: boolean;
  licensedChannelId?: string;
  statsProvider: string;
}

export interface AdminUser {
  id: string;
  fullName: string;
  username: string;
  email: string;
  avatarUrl: string;
  role: AdminRole;
  subscriptionTier: 'Free' | 'Weekly' | 'Monthly' | 'Yearly';
  subscriptionStatus: 'Active' | 'Free Tier' | 'Expired';
  accountStatus: 'Active' | 'Suspended';
  downloadsCount: number;
  streamsThisMonth: number;
  country: string;
  joinedAt: string;
  lastActiveAt: string;
  recentActivity: string[];
}

export interface AdminSubscriptionPlan {
  id: 'free' | 'weekly' | 'monthly' | 'yearly';
  name: string;
  priceUsd: number;
  periodLabel: string;
  activeSubscribers: number;
  monthlyRevenueUsd: number;
  maxOfflineDownloads: number;
  maxDevices: number;
  features: string[];
  active: boolean;
}

export interface PaymentTransaction {
  id: string;
  referenceId: string;
  userName: string;
  userEmail: string;
  planName: string;
  amountUsd: number;
  method: 'EVC Plus / Zaad' | 'Stripe Card' | 'Google Play Billing' | 'Apple In-App Purchase';
  status: 'Succeeded' | 'Pending' | 'Refunded' | 'Failed';
  createdAt: string;
}

export interface AdminNotificationBroadcast {
  id: string;
  title: string;
  body: string;
  category: 'free_movie' | 'match' | 'episode' | 'subscription' | 'system';
  audience: 'All Users' | 'Free Tier Users' | 'Premium Subscribers' | 'Sports Followers';
  sentAt: string;
  deliveredCount: number;
}

export interface AdminActivityEvent {
  id: string;
  type: 'upload' | 'channel' | 'user' | 'payment' | 'alert';
  title: string;
  detail: string;
  timeAgo: string;
}

export interface AdminSettingsState {
  platformName: string;
  supportEmail: string;
  defaultFreeOfflineDays: number;
  enforceDrmForDownloads: boolean;
  allowFreeTierDownloads: boolean;
  requireEmailVerification: boolean;
  maxUploadSizeGb: number;
  storagePipeline: 'S3 + Cloudflare Stream (Pre-signed)' | 'Supabase Storage + Transcoder Worker';
  supabaseConfigured: boolean;
  apiBaseUrl: string;
  maintenanceMode: boolean;
}
