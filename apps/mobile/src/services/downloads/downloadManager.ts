import { DownloadItem, Movie, UserProfile } from '../../types/domain';

export interface OfflineEntitlementResult {
  allowed: boolean;
  reason?: string;
  requiresPremium?: boolean;
  expirationDays: number | null;
  drmRequired: boolean;
}

/**
 * Validates licensing, territory, subscription, and admin offline rules
 * before initiating or playing an offline download.
 */
export function checkOfflineDownloadEntitlement(
  movie: Movie,
  user: UserProfile,
  userTerritory = 'SO'
): OfflineEntitlementResult {
  const rules = movie.accessRules;
  const isPremiumUser =
    user.subscriptionTier !== 'Free' && user.subscriptionStatus === 'Active';

  const territoryAllowed =
    rules.availableTerritories.includes('Global') ||
    rules.availableTerritories.includes(userTerritory);

  if (!territoryAllowed) {
    return {
      allowed: false,
      reason: 'Offline download is not licensed in your current region.',
      expirationDays: null,
      drmRequired: rules.drmProtected,
    };
  }

  const nowMs = Date.now();
  const fromMs = Date.parse(rules.availableFrom);
  if (Number.isFinite(fromMs) && nowMs < fromMs) {
    return {
      allowed: false,
      reason: `This title becomes available on ${rules.availableFrom}.`,
      expirationDays: null,
      drmRequired: rules.drmProtected,
    };
  }
  if (rules.availableUntil) {
    const untilMs = Date.parse(rules.availableUntil);
    if (Number.isFinite(untilMs) && nowMs > untilMs) {
      return {
        allowed: false,
        reason: `Content availability window ended on ${rules.availableUntil}.`,
        expirationDays: null,
        drmRequired: rules.drmProtected,
      };
    }
  }

  if (movie.accessTier === 'FREE') {
    if (rules.freeOfflineDownload) {
      return {
        allowed: true,
        expirationDays: rules.downloadExpirationDays,
        drmRequired: rules.drmProtected,
      };
    }
    if (rules.premiumOfflineDownload && isPremiumUser) {
      return {
        allowed: true,
        expirationDays: rules.downloadExpirationDays,
        drmRequired: rules.drmProtected,
      };
    }
    return {
      allowed: false,
      requiresPremium: rules.premiumOfflineDownload,
      reason: rules.premiumOfflineDownload
        ? 'Free online streaming is enabled. Upgrade to Premium for offline download.'
        : 'Offline downloads are disabled by administrator licensing rules for this title.',
      expirationDays: null,
      drmRequired: rules.drmProtected,
    };
  }

  // Premium title
  if (!isPremiumUser) {
    return {
      allowed: false,
      requiresPremium: true,
      reason: 'An active Weekly, Monthly, or Yearly subscription is required to download this title.',
      expirationDays: null,
      drmRequired: rules.drmProtected,
    };
  }

  if (!rules.premiumOfflineDownload) {
    return {
      allowed: false,
      reason: 'Offline download is currently disabled for this title.',
      expirationDays: null,
      drmRequired: rules.drmProtected,
    };
  }

  return {
    allowed: true,
    expirationDays: rules.downloadExpirationDays,
    drmRequired: rules.drmProtected,
  };
}

export function canPlayOfflineDownload(item: DownloadItem): {
  playable: boolean;
  reason?: string;
} {
  if (item.status === 'expired' || !item.drmLicenseVerified) {
    return {
      playable: false,
      reason: 'Offline license has expired. Reconnect to renew or remove this file.',
    };
  }
  if (item.status !== 'completed') {
    return {
      playable: false,
      reason: 'Download is still in progress.',
    };
  }
  return { playable: true };
}

export function createProtectedDownloadRecord(
  movie: Movie,
  expirationDays: number | null
): DownloadItem {
  return {
    id: `dl_${movie.id}_${Date.now()}`,
    movieId: movie.id,
    title: movie.title,
    poster: movie.poster,
    fileSizeLabel:
      movie.fileSizeMb >= 1000
        ? `${(movie.fileSizeMb / 1000).toFixed(2)} GB`
        : `${movie.fileSizeMb} MB`,
    fileSizeMb: movie.fileSizeMb,
    progress: 0.08,
    status: 'downloading',
    downloadedAt: 'Dec 24, 2026',
    expiresAtLabel: expirationDays
      ? `Expires in ${expirationDays} days`
      : 'No expiration while authorized',
    localProtectedUri: `somstream://secure-vault/${movie.id}.enc`,
    drmLicenseVerified: true,
  };
}
