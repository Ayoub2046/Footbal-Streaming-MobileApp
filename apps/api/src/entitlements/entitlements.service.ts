import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { createSignedMediaUrl } from '../common/crypto.util';
import { AuthenticatedUser, DownloadRecord } from '../common/types';
import { DataStoreService } from '../database/data-store.service';
import { AuthorizeDownloadDto, AuthorizePlaybackDto } from './entitlements.dto';

const PLAYBACK_CDN_BASE =
  process.env.PLAYBACK_CDN_BASE_URL ?? 'https://cdn.somstream.example/signed';

@Injectable()
export class EntitlementsService {
  constructor(
    private readonly store: DataStoreService,
    private readonly audit: AuditService
  ) {}

  private registerOrVerifyDevice(
    user: AuthenticatedUser,
    fingerprint?: string,
    platform: 'android' | 'ios' | 'web' = 'android'
  ): string | null {
    if (!fingerprint) return null;
    const { plan } = this.store.getActiveSubscription(user.id);
    const activeDevices = this.store.devices.filter(
      (d) => d.profileId === user.id && !d.isRevoked
    );

    const existing = activeDevices.find((d) => d.deviceFingerprint === fingerprint);
    if (existing) {
      existing.lastActiveAt = new Date().toISOString();
      return existing.id;
    }

    if (activeDevices.length >= plan.maxConcurrentDevices) {
      throw new ForbiddenException(
        `Device limit reached (${plan.maxConcurrentDevices} max device(s) on ${plan.name}). Revoke an old device or upgrade your plan.`
      );
    }

    const created = {
      id: `dev_${Date.now()}`,
      profileId: user.id,
      deviceFingerprint: fingerprint,
      deviceName: `${platform.toUpperCase()} Client`,
      platform,
      lastActiveAt: new Date().toISOString(),
      isRevoked: false,
    };
    this.store.devices.push(created);
    return created.id;
  }

  private assertAvailabilityWindow(availableFrom: string, availableUntil?: string) {
    const now = Date.now();
    const fromMs = Date.parse(availableFrom);
    if (Number.isFinite(fromMs) && now < fromMs) {
      throw new ForbiddenException(`Content becomes available on ${availableFrom}.`);
    }
    if (availableUntil) {
      const untilMs = Date.parse(availableUntil);
      if (Number.isFinite(untilMs) && now > untilMs) {
        throw new ForbiddenException(
          `Content availability window expired on ${availableUntil}.`
        );
      }
    }
  }

  async authorizePlayback(
    user: AuthenticatedUser,
    dto: AuthorizePlaybackDto,
    ip?: string
  ) {
    const territory = (dto.territoryCode ?? user.countryCode ?? 'SO').toUpperCase();
    const { plan, isPremiumActive } = this.store.getActiveSubscription(user.id);
    const deviceId = this.registerOrVerifyDevice(
      user,
      dto.deviceFingerprint,
      dto.platform ?? 'android'
    );

    let resourcePath = '';
    let playableMediaUrl = '';
    let ttlSeconds = 1800;
    let drmProtected = false;
    let adaptiveBitrate = true;

    if (dto.contentType === 'movie') {
      const movie = this.store.movies.find((m) => m.id === dto.contentId);
      if (!movie || !movie.published) {
        throw new NotFoundException('Movie not found or not published.');
      }

      this.assertAvailabilityWindow(movie.availableFrom, movie.availableUntil);

      const territoryAllowed =
        movie.availableTerritories.includes('Global') ||
        movie.availableTerritories.includes(territory);
      if (!territoryAllowed) {
        throw new ForbiddenException(
          `Streaming is not licensed in territory "${territory}".`
        );
      }

      const canPlay =
        (movie.accessTier === 'FREE' && movie.freeOnlineAllowed) ||
        (isPremiumActive && movie.premiumOnlineAllowed);
      if (!canPlay) {
        throw new ForbiddenException(
          'An active SomStream Premium subscription is required to stream this movie.'
        );
      }

      const asset = this.store.mediaAssets.find((a) => a.id === movie.mediaAssetId);
      resourcePath = asset?.hlsManifestKey ?? `vod/${movie.id}/master.m3u8`;
      playableMediaUrl =
        movie.streamUrl ??
        'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4';
      drmProtected = movie.drmProtected;
      ttlSeconds = 3600;
      movie.viewsCount += 1;
    } else if (dto.contentType === 'channel') {
      const channel = this.store.channels.find((c) => c.id === dto.contentId);
      if (!channel || !channel.enabled || channel.channelStatus !== 'ACTIVE') {
        throw new NotFoundException('Channel not found, disabled, or not approved.');
      }

      const territoryAllowed =
        channel.availableTerritories.includes('Global') ||
        channel.availableTerritories.includes(territory);
      if (!territoryAllowed) {
        throw new ForbiddenException(
          `Channel "${channel.name}" is not licensed in territory "${territory}".`
        );
      }

      if (channel.accessTier === 'PREMIUM' && !isPremiumActive) {
        throw new ForbiddenException(
          `An active Premium subscription is required to watch ${channel.name}.`
        );
      }

      resourcePath = channel.upstreamChannelKey;
      playableMediaUrl =
        channel.streamUrl ??
        'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4';
      ttlSeconds = 900;
      adaptiveBitrate = true;
    } else {
      const parentSeries = this.store.series.find((s) =>
        s.seasons.some((sn) => sn.episodes.some((e) => e.id === dto.contentId))
      );
      if (!parentSeries || !parentSeries.published) {
        throw new NotFoundException('Episode not found.');
      }
      const ep = parentSeries.seasons
        .flatMap((sn) => sn.episodes)
        .find((e) => e.id === dto.contentId);
      if (!ep || !ep.published) {
        throw new NotFoundException('Episode is unpublished.');
      }
      if (parentSeries.accessTier === 'PREMIUM' && !isPremiumActive) {
        throw new ForbiddenException(
          `An active Premium subscription is required to stream ${parentSeries.title}.`
        );
      }
      resourcePath = ep.mediaAssetKey;
      playableMediaUrl =
        ep.streamUrl ??
        'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4';
      ttlSeconds = 3600;
    }

    const signed = createSignedMediaUrl({
      baseUrl: PLAYBACK_CDN_BASE,
      resourcePath,
      userId: user.id,
      mode: 'stream',
      ttlSeconds,
    });

    const entitlement = {
      id: `ent_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      profileId: user.id,
      deviceId,
      contentType: dto.contentType,
      contentId: dto.contentId,
      entitlementMode: 'stream' as const,
      signedTokenHash: signed.signatureHash,
      territoryCode: territory,
      expiresAt: signed.expiresAt,
      revoked: false,
      createdAt: new Date().toISOString(),
    };
    this.store.playbackEntitlements.unshift(entitlement);

    await this.audit.log({
      actor: user,
      action: 'playback.authorize',
      resourceType: dto.contentType,
      resourceId: dto.contentId,
      metadata: { territory, plan: plan.code, entitlementId: entitlement.id },
      ipAddress: ip ?? null,
    });

    return {
      authorized: true,
      entitlementId: entitlement.id,
      contentType: dto.contentType,
      contentId: dto.contentId,
      signedStreamUrl: signed.signedUrl,
      playableStreamUrl: playableMediaUrl,
      expiresAt: signed.expiresAt,
      adaptiveBitrate,
      drmProtected,
      preferredQuality: dto.preferredQuality ?? 'Auto',
    };
  }

  async authorizeDownload(
    user: AuthenticatedUser,
    dto: AuthorizeDownloadDto,
    ip?: string
  ) {
    if (dto.contentType !== 'movie') {
      throw new BadRequestException(
        'Offline downloads are strictly restricted to authorized on-demand movies. Live TV and Live Sports require an internet connection.'
      );
    }

    const movie = this.store.movies.find((m) => m.id === dto.contentId);
    if (!movie || !movie.published) {
      throw new NotFoundException('Movie not found or not published.');
    }

    const territory = (dto.territoryCode ?? user.countryCode ?? 'SO').toUpperCase();
    const { plan, isPremiumActive } = this.store.getActiveSubscription(user.id);
    const deviceId = this.registerOrVerifyDevice(
      user,
      dto.deviceFingerprint,
      dto.platform ?? 'android'
    );

    this.assertAvailabilityWindow(movie.availableFrom, movie.availableUntil);

    const territoryAllowed =
      movie.availableTerritories.includes('Global') ||
      movie.availableTerritories.includes(territory);
    if (!territoryAllowed) {
      throw new ForbiddenException(
        `Offline download for "${movie.title}" is not licensed in territory "${territory}".`
      );
    }

    const offlineEntitled =
      (movie.accessTier === 'FREE' && movie.freeOfflineDownloadAllowed) ||
      (isPremiumActive && movie.premiumOfflineDownloadAllowed);

    if (!offlineEntitled) {
      throw new ForbiddenException(
        movie.accessTier === 'FREE' && movie.premiumOfflineDownloadAllowed
          ? 'Free online streaming is available, but offline download requires an active Premium plan.'
          : 'Offline downloads are not authorized for this title under your current plan.'
      );
    }

    const activeUserDownloads = this.store.downloads.filter(
      (d) =>
        d.profileId === user.id &&
        (d.status === 'authorized' || d.status === 'downloading' || d.status === 'completed')
    );

    const alreadyOwned = activeUserDownloads.find((d) => d.movieId === movie.id);
    if (!alreadyOwned && activeUserDownloads.length >= plan.maxOfflineDownloads) {
      throw new ForbiddenException(
        `Offline download quota reached (${plan.maxOfflineDownloads} max downloads on ${plan.name}).`
      );
    }

    const asset = this.store.mediaAssets.find((a) => a.id === movie.mediaAssetId);
    const packagePath =
      asset?.offlinePackageKey ?? `offline-drm/${movie.id}/protected.mp4`;

    const signed = createSignedMediaUrl({
      baseUrl: PLAYBACK_CDN_BASE,
      resourcePath: packagePath,
      userId: user.id,
      mode: 'offline_download',
      ttlSeconds: 3600 * 6,
    });

    const licenseExpiresAt = movie.downloadExpirationDays
      ? new Date(
          Date.now() + movie.downloadExpirationDays * 24 * 60 * 60 * 1000
        ).toISOString()
      : null;

    const entitlementId = `ent_dl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    this.store.playbackEntitlements.unshift({
      id: entitlementId,
      profileId: user.id,
      deviceId,
      contentType: 'movie',
      contentId: movie.id,
      entitlementMode: 'offline_download',
      signedTokenHash: signed.signatureHash,
      territoryCode: territory,
      expiresAt: licenseExpiresAt ?? signed.expiresAt,
      revoked: false,
      createdAt: new Date().toISOString(),
    });

    const downloadRecord: DownloadRecord = {
      id: `dl_${Date.now()}`,
      profileId: user.id,
      deviceId,
      movieId: movie.id,
      movieTitle: movie.title,
      posterUrl: movie.posterUrl,
      entitlementId,
      status: 'authorized',
      fileSizeMb: movie.fileSizeMb,
      drmLicenseExpiresAt: licenseExpiresAt,
      downloadedAt: new Date().toISOString(),
    };

    if (!alreadyOwned) {
      this.store.downloads.unshift(downloadRecord);
      movie.downloadsCount += 1;
    }

    await this.audit.log({
      actor: user,
      action: 'downloads.authorize',
      resourceType: 'movie',
      resourceId: movie.id,
      metadata: {
        territory,
        plan: plan.code,
        drmProtected: movie.drmProtected,
        licenseExpiresAt,
      },
      ipAddress: ip ?? null,
    });

    return {
      authorized: true,
      downloadId: alreadyOwned?.id ?? downloadRecord.id,
      entitlementId,
      movieId: movie.id,
      signedDownloadUrl: signed.signedUrl,
      downloadMediaUrl:
        movie.streamUrl ??
        'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
      transferUrlExpiresAt: signed.expiresAt,
      drmProtected: movie.drmProtected,
      drmLicenseExpiresAt: licenseExpiresAt,
      fileSizeMb: movie.fileSizeMb,
    };
  }
}
