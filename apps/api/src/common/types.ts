export type RoleSlug =
  | 'super_admin'
  | 'admin'
  | 'content_manager'
  | 'support_agent'
  | 'support'
  | 'customer'
  | 'user'
  // legacy aliases preserved for compatibility
  | 'channel_ops'
  | 'moderator'
  | 'subscriber';

export type AccessTier = 'FREE' | 'PREMIUM';

export type ChannelLifecycleStatus =
  | 'ACTIVE'
  | 'OFFLINE'
  | 'UNTESTED'
  | 'BLOCKED'
  | 'NEEDS_REVIEW';

export type PaymentStatus =
  | 'CREATED'
  | 'PENDING'
  | 'SUCCESS'
  | 'FAILED'
  | 'CANCELLED'
  | 'EXPIRED'
  | 'REFUNDED';

export interface RoleRecord {
  id: string;
  slug: RoleSlug;
  name: string;
  permissions: string[];
}

export interface ProfileRecord {
  id: string;
  authUserId?: string | null;
  roleSlug: RoleSlug;
  fullName: string;
  username: string;
  email: string;
  phoneNumber?: string | null;
  phoneVerified?: boolean;
  passwordHash: string;
  avatarUrl: string;
  countryCode: string;
  languageCode: string;
  accountStatus: 'active' | 'suspended';
  emailVerified: boolean;
  lastLoginAt?: string | null;
  createdAt: string;
}

export interface UserSessionRecord {
  id: string;
  profileId: string;
  refreshTokenHash: string;
  deviceName: string;
  ipAddress: string | null;
  expiresAt: string;
  revokedAt: string | null;
  createdAt: string;
}

export interface PasswordResetRecord {
  id: string;
  profileId: string;
  email: string;
  codeHash: string;
  expiresAt: string;
  usedAt: string | null;
}

export interface SubscriptionPlanRecord {
  id: string;
  code: 'free' | 'weekly' | 'monthly' | 'yearly';
  name: string;
  description: string;
  priceCents: number;
  currency: string;
  durationDays: number | null;
  maxOfflineDownloads: number;
  maxConcurrentDevices: number;
  features: string[];
  isActive: boolean;
}

export interface SubscriptionRecord {
  id: string;
  profileId: string;
  planCode: 'free' | 'weekly' | 'monthly' | 'yearly';
  status: 'active' | 'expired' | 'cancelled' | 'free';
  startedAt: string;
  expiresAt: string | null;
  autoRenew: boolean;
}

export interface PaymentSettingsRecord {
  providerCode: 'hormuud_evc_plus';
  merchantBusinessName: string;
  merchantReceivingNumber: string;
  merchantId: string;
  currency: string;
  merchantStatus: 'active' | 'paused' | 'disabled';
  apiIntegrationStatus: 'not_configured' | 'test_mode' | 'live_verified';
  updatedBy: string | null;
  updatedAt: string;
}

export interface PaymentRecord {
  id: string;
  profileId: string;
  planCode: 'weekly' | 'monthly' | 'yearly';
  referenceId: string;
  idempotencyKey: string;
  provider: 'hormuud_evc_plus' | 'stripe' | 'google_play' | 'apple_iap';
  payerPhone: string;
  providerTransactionId: string | null;
  amountCents: number;
  currency: string;
  status: PaymentStatus;
  merchantBusinessNameSnapshot: string;
  merchantReceivingNumberSnapshot: string;
  merchantIdSnapshot: string;
  isTestMode: boolean;
  failureReason: string | null;
  expiresAt: string;
  verifiedAt: string | null;
  createdAt: string;
}

export interface PaymentEventRecord {
  id: string;
  paymentId: string;
  eventType: string;
  previousStatus: PaymentStatus | null;
  newStatus: PaymentStatus;
  providerPayload: Record<string, unknown>;
  signatureVerified: boolean;
  createdAt: string;
}

export interface ChannelProviderRecord {
  id: string;
  name: string;
  vendorType: string;
  endpointHost: string;
  encryptedApiCredentials: string | null;
  maskedKeyHint: string;
  status: 'connected' | 'degraded' | 'awaiting_credentials' | 'disabled';
  supportsEpg: boolean;
  supportsAbr: boolean;
  uptimePercent: number;
  latencyMs: number;
  lastSyncedAt: string | null;
}

export interface ChannelProgramRecord {
  id: string;
  channelId: string;
  title: string;
  description: string;
  startTime: string;
  endTime: string;
  isLiveNow: boolean;
}

export interface ChannelRecord {
  id: string;
  slug: string;
  providerId: string;
  category: 'Sports' | 'News' | 'Entertainment' | 'Kids' | 'Documentary';
  name: string;
  shortCode: string;
  logoUrl?: string;
  brandColor: string;
  secondaryColor: string;
  country: string;
  language: string;
  groupTitle?: string;
  accessTier: AccessTier;
  availableTerritories: string[];
  upstreamChannelKey: string;
  streamUrl?: string;
  sourceType: 'LICENSED_PROVIDER' | 'IPTV_ORG_DEV';
  licenseType?: 'TEST_CHANNEL' | 'LICENSED_CHANNEL';
  playlistId?: string | null;
  playlistName?: string | null;
  channelStatus: ChannelLifecycleStatus;
  enabled: boolean;
  isPublished?: boolean;
  isLive: boolean;
  streamHealth: 'healthy' | 'degraded' | 'offline';
  lastHttpStatus?: number | null;
  lastValidationError?: string | null;
  lastTestedAt?: string | null;
  bitrateKbps: number;
  viewerCount: number;
  currentProgram: string;
  epg: ChannelProgramRecord[];
}

export interface MediaAssetRecord {
  id: string;
  ownerType: 'movie' | 'episode' | 'trailer';
  ownerId: string | null;
  storageProvider: string;
  rawStorageKey: string;
  hlsManifestKey: string | null;
  offlinePackageKey: string | null;
  fileName: string;
  fileSizeMb: number;
  uploadStatus: 'queued' | 'uploading' | 'uploaded' | 'failed';
  encodingStatus: 'pending' | 'encoding' | 'completed' | 'failed';
  thumbnailStatus: 'pending' | 'processing' | 'generated' | 'failed';
  playbackReady: boolean;
  drmKeyId: string | null;
  errorMessage?: string;
  createdBy: string;
  createdAt: string;
}

export interface MovieRecord {
  id: string;
  slug: string;
  mediaAssetId: string | null;
  title: string;
  description: string;
  posterUrl: string;
  backdropUrl: string;
  trailerUrl: string;
  streamUrl?: string;
  genre: string;
  genres: string[];
  releaseYear: number;
  durationMinutes: number;
  rating: number;
  language: string;
  subtitles: string[];
  accessTier: AccessTier;
  fileSizeMb: number;
  freeOnlineAllowed: boolean;
  freeOfflineDownloadAllowed: boolean;
  premiumOnlineAllowed: boolean;
  premiumOfflineDownloadAllowed: boolean;
  downloadExpirationDays: number | null;
  availableTerritories: string[];
  availableFrom: string;
  availableUntil?: string;
  drmProtected: boolean;
  published: boolean;
  uploadedBy: string;
  viewsCount: number;
  downloadsCount: number;
  createdAt: string;
}

export interface EpisodeRecord {
  id: string;
  seriesId: string;
  seasonNumber: number;
  episodeNumber: number;
  title: string;
  description: string;
  durationMinutes: number;
  thumbnailUrl: string;
  mediaAssetKey: string;
  streamUrl?: string;
  published: boolean;
}

export interface SeasonRecord {
  seasonNumber: number;
  title: string;
  episodes: EpisodeRecord[];
}

export interface SeriesRecord {
  id: string;
  slug: string;
  title: string;
  description: string;
  posterUrl: string;
  backdropUrl: string;
  genre: string;
  genres: string[];
  releaseYear: number;
  rating: number;
  accessTier: AccessTier;
  published: boolean;
  seasons: SeasonRecord[];
}

export interface SportsMatchRecord {
  id: string;
  sport: 'Football' | 'Basketball' | 'Tennis' | 'Other';
  competition: string;
  venue: string;
  status: 'LIVE' | 'UPCOMING' | 'FINISHED';
  minuteOrTime: string;
  dateLabel: string;
  homeTeam: { name: string; shortName: string; primaryColor: string };
  awayTeam: { name: string; shortName: string; primaryColor: string };
  homeScore: number | null;
  awayScore: number | null;
  hasLicensedVideoBroadcast: boolean;
  licensedChannelId?: string;
  isMockScheduleData: boolean;
  stats?: Record<string, number>;
}

export interface DeviceRecord {
  id: string;
  profileId: string;
  deviceFingerprint: string;
  deviceName: string;
  platform: 'android' | 'ios' | 'web';
  lastActiveAt: string;
  isRevoked: boolean;
}

export interface PlaybackEntitlementRecord {
  id: string;
  profileId: string;
  deviceId: string | null;
  contentType: 'movie' | 'episode' | 'channel';
  contentId: string;
  entitlementMode: 'stream' | 'offline_download';
  signedTokenHash: string;
  territoryCode: string;
  expiresAt: string;
  revoked: boolean;
  createdAt: string;
}

export interface DownloadRecord {
  id: string;
  profileId: string;
  deviceId: string | null;
  movieId: string;
  movieTitle: string;
  posterUrl: string;
  entitlementId: string;
  status: 'authorized' | 'downloading' | 'completed' | 'expired' | 'revoked';
  fileSizeMb: number;
  drmLicenseExpiresAt: string | null;
  downloadedAt: string;
}

export interface FavoriteRecord {
  id: string;
  profileId: string;
  itemType: 'movie' | 'series' | 'channel' | 'team';
  itemId: string;
  createdAt: string;
}

export interface WatchHistoryRecord {
  id: string;
  profileId: string;
  contentType: 'movie' | 'episode' | 'channel';
  contentId: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  progressSeconds: number;
  durationSeconds: number;
  completed: boolean;
  watchedAt: string;
}

export interface NotificationRecord {
  id: string;
  profileId: string | null;
  category: 'match' | 'episode' | 'free_movie' | 'team' | 'subscription' | 'system';
  title: string;
  body: string;
  targetRoute?: string;
  isRead: boolean;
  createdAt: string;
}

export interface AuditLogRecord {
  id: string;
  actorProfileId: string | null;
  actorEmail: string | null;
  actorRole: string | null;
  action: string;
  resourceType: string;
  resourceId: string | null;
  metadata: Record<string, unknown>;
  ipAddress: string | null;
  createdAt: string;
}

export interface AuthenticatedUser {
  id: string;
  authUserId?: string;
  email: string;
  phoneNumber?: string | null;
  phoneVerified?: boolean;
  fullName: string;
  username: string;
  role: RoleSlug;
  sessionId?: string;
  countryCode: string;
  accountStatus: 'active' | 'suspended';
}
