import type { ImageProps } from 'expo-image';

export type MediaImageSource = ImageProps['source'];

export type AccessTier = 'FREE' | 'PREMIUM';

export interface UserProfile {
  id: string;
  fullName: string;
  username: string;
  email: string;
  phoneNumber?: string;
  phoneVerified?: boolean;
  avatar: MediaImageSource;
  subscriptionTier: 'Free' | 'Weekly' | 'Monthly' | 'Yearly';
  subscriptionStatus: 'Active' | 'Free Tier' | 'Expired';
  subscriptionExpiresAt?: string;
  followersCount: number;
  followingCount: number;
  likesCount: number;
}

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

export interface Movie {
  id: string;
  title: string;
  description: string;
  poster: MediaImageSource;
  backdrop: MediaImageSource;
  genre: string;
  genres: string[];
  releaseYear: number;
  durationMinutes: number;
  durationLabel: string;
  rating: number;
  language: string;
  subtitles: string[];
  accessTier: AccessTier;
  isFreeFeatured?: boolean;
  fileSizeMb: number;
  trailerUrl: string;
  streamUrl: string;
  uploadedByAdmin: boolean;
  accessRules: MovieAccessRules;
  continueProgress?: number; // 0 to 1
  isMockData?: boolean;
}

export interface Episode {
  id: string;
  seriesId: string;
  seasonNumber: number;
  episodeNumber: number;
  title: string;
  description: string;
  durationLabel: string;
  thumbnail: MediaImageSource;
  streamUrl: string;
  progress?: number;
}

export interface Season {
  seasonNumber: number;
  title: string;
  episodes: Episode[];
}

export interface Series {
  id: string;
  title: string;
  description: string;
  poster: MediaImageSource;
  backdrop: MediaImageSource;
  genre: string;
  genres: string[];
  releaseYear: number;
  rating: number;
  accessTier: AccessTier;
  seasonsCount: number;
  seasons: Season[];
  isMockData?: boolean;
}

export type ChannelCategory = 'Sports' | 'News' | 'Entertainment' | 'Kids' | 'Documentary';

export interface EpgProgram {
  id: string;
  title: string;
  startTime: string;
  endTime: string;
  description: string;
  isLiveNow?: boolean;
  progress?: number;
}

export interface Channel {
  id: string;
  name: string;
  shortCode: string;
  brandColor: string;
  secondaryColor: string;
  category: ChannelCategory;
  country: string;
  language?: string;
  isLive: boolean;
  viewerCountLabel: string;
  providerId: string;
  streamUrl: string;
  currentProgram: string;
  epg: EpgProgram[];
  accessTier: AccessTier;
  sourceType?: 'LICENSED_PROVIDER' | 'IPTV_ORG_DEV';
  isMockData?: boolean;
}

export type SportType = 'Football' | 'Basketball' | 'Tennis' | 'Other';
export type MatchStatus = 'LIVE' | 'UPCOMING' | 'FINISHED';

export interface TeamInfo {
  id: string;
  name: string;
  shortName: string;
  primaryColor: string;
  secondaryColor: string;
  league: string;
  country: string;
  form?: string[];
}

export interface SportsMatch {
  id: string;
  sport: SportType;
  competition: string;
  venue: string;
  status: MatchStatus;
  minuteOrTime: string;
  dateLabel: string;
  homeTeam: TeamInfo;
  awayTeam: TeamInfo;
  homeScore: number | null;
  awayScore: number | null;
  hasLicensedVideoBroadcast: boolean;
  licensedChannelId?: string;
  backdrop: MediaImageSource;
  stats?: {
    possessionHome: number;
    possessionAway: number;
    shotsHome: number;
    shotsAway: number;
    shotsOnTargetHome: number;
    shotsOnTargetAway: number;
  };
  isMockData: true;
}

export interface HighlightClip {
  id: string;
  title: string;
  competition: string;
  durationLabel: string;
  viewsLabel: string;
  thumbnail: MediaImageSource;
  streamUrl: string;
  isMockData: true;
}

export type DownloadStatus = 'downloading' | 'paused' | 'completed' | 'expired';

export interface DownloadItem {
  id: string;
  movieId: string;
  title: string;
  poster: MediaImageSource;
  fileSizeLabel: string;
  fileSizeMb: number;
  progress: number; // 0 to 1
  status: DownloadStatus;
  downloadedAt: string;
  expiresAtLabel?: string;
  localProtectedUri: string;
  drmLicenseVerified: boolean;
  isNativeFile?: boolean;
}

export type NotificationCategory = 'match' | 'episode' | 'free_movie' | 'team' | 'subscription';

export interface NotificationItem {
  id: string;
  category: NotificationCategory;
  title: string;
  body: string;
  timeAgo: string;
  isRead: boolean;
  targetRoute?: string;
}

export interface SubscriptionPlan {
  id: 'free' | 'weekly' | 'monthly' | 'yearly';
  name: string;
  priceLabel: string;
  periodLabel: string;
  description: string;
  badge?: string;
  features: string[];
  highlighted?: boolean;
}

export interface WatchHistoryEntry {
  id: string;
  contentType: 'movie' | 'series' | 'channel';
  contentId: string;
  title: string;
  subtitle: string;
  image: MediaImageSource;
  watchedAt: string;
  progress: number;
}
