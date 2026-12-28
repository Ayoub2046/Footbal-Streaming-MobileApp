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
  avatarUrl?: string;
  bio?: string;
  country?: string;
  favoriteClubId?: string;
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

export type PlayerPosition = 'GK' | 'DEF' | 'MID' | 'FWD';

export interface LineupPlayer {
  id: string;
  number: number;
  name: string;
  shortName: string;
  position: PlayerPosition;
  rating: number;
  nationality: string;
  age: number;
  goals?: number;
  assists?: number;
  isCaptain?: boolean;
  /** Pitch horizontal position 0..100 (left to right) */
  x?: number;
  /** Pitch vertical position 0..100 (0 = opponent goal, 100 = own goalkeeper) */
  y?: number;
}

export interface TeamRecentMatch {
  id: string;
  date: string;
  competition: string;
  opponentName: string;
  opponentShort: string;
  isHome: boolean;
  goalsFor: number;
  goalsAgainst: number;
  result: 'W' | 'D' | 'L';
}

export interface TeamSeasonStats {
  played: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  cleanSheets: number;
  points: number;
  leagueRank: number;
}

export interface TeamInfo {
  id: string;
  name: string;
  shortName: string;
  primaryColor: string;
  secondaryColor: string;
  league: string;
  country: string;
  form?: ('W' | 'D' | 'L' | string)[];
  city?: string;
  stadium?: string;
  stadiumCapacity?: string;
  foundedYear?: number;
  manager?: string;
  formation?: string;
  trophiesSummary?: string;
  regionGroup?: 'Europe & World' | 'Somalia Regions';
  seasonStats?: TeamSeasonStats;
  startingXI?: LineupPlayer[];
  substitutes?: LineupPlayer[];
  recentMatches?: TeamRecentMatch[];
}

export interface MatchEvent {
  id: string;
  minute: string;
  team: 'home' | 'away';
  type: 'goal' | 'yellow' | 'red' | 'sub';
  playerName: string;
  assistOrDetail?: string;
}

export interface MatchHeadToHead {
  homeWins: number;
  draws: number;
  awayWins: number;
  lastMeetings: {
    date: string;
    competition: string;
    homeShort: string;
    awayShort: string;
    homeScore: number;
    awayScore: number;
  }[];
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
    cornersHome?: number;
    cornersAway?: number;
    passAccuracyHome?: number;
    passAccuracyAway?: number;
    foulsHome?: number;
    foulsAway?: number;
  };
  events?: MatchEvent[];
  headToHead?: MatchHeadToHead;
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
