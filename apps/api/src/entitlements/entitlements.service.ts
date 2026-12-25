import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { createSignedMediaUrl } from '../common/crypto.util';
import { AuthenticatedUser } from '../common/types';
import { SupabaseRepositoryService } from '../database/supabase-repository.service';
import { AuthorizeDownloadDto, AuthorizePlaybackDto } from './entitlements.dto';

const PLAYBACK_CDN_BASE =
  process.env.PLAYBACK_CDN_BASE_URL ?? 'https://cdn.somstream.example/signed';

@Injectable()
export class EntitlementsService {
  constructor(
    private readonly repo: SupabaseRepositoryService,
    private readonly audit: AuditService
  ) {}

  private async registerOrVerifyDevice(
    user: AuthenticatedUser,
    fingerprint?: string,
    platform: 'android' | 'ios' | 'web' = 'android'
  ): Promise<string | null> {
    if (!fingerprint) return null;
    const [{ plan }, activeDevices] = await Promise.all([
      this.repo.getActiveSubscription(user.id),
      this.repo.listDevices(user.id),
    ]);

    const existing = activeDevices.find((d) => d.deviceFingerprint === fingerprint);
    if (existing) {
      const updated = await this.repo.upsertDevice(user.id, fingerprint, platform);
      return updated.id;
    }

    if (activeDevices.length >= plan.maxConcurrentDevices) {
      throw new ForbiddenException(
        `Device limit reached (${plan.maxConcurrentDevices} max device(s) on ${plan.name}). Revoke an old device or upgrade your plan.`
      );
    }

    const created = await this.repo.upsertDevice(user.id, fingerprint, platform);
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
    const { plan, isPremiumActive } = await this.repo.getActiveSubscription(user.id);
    const deviceId = await this.registerOrVerifyDevice(
      user,
      dto.deviceFingerprint,
      dto.platform ?? 'android'
    );

    let resourcePath = '';
    let playableMediaUrl = '';
    let ttlSeconds = 1800;
    let drmProtected = false;
    let adaptiveBitrate = true;
    let canonicalContentId = dto.contentId;

    if (dto.contentType === 'movie') {
      const movie = await this.repo.getMovieByIdOrSlug(dto.contentId, true);
      if (!movie) {
        throw new NotFoundException('Movie not found or not published.');
      }

      canonicalContentId = movie.id;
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

      const asset = movie.mediaAssetId
        ? await this.repo.getMediaAsset(movie.mediaAssetId)
        : null;
      resourcePath = asset?.hlsManifestKey ?? `vod/${movie.id}/master.m3u8`;
      playableMediaUrl =
        movie.streamUrl ??
        'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4';
      drmProtected = movie.drmProtected;
      ttlSeconds = 3600;
      await this.repo.incrementMovieCounter(movie.id, 'views_count');
    } else if (dto.contentType === 'channel') {
      const channel = await this.repo.getChannelByIdOrSlug(dto.contentId, true);
      if (!channel) {
        throw new NotFoundException('Channel not found, disabled, or not approved.');
      }

      canonicalContentId = channel.id;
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
      const found = await this.repo.findEpisodeWithSeries(dto.contentId);
      if (!found || !found.series.published || !found.episode.published) {
        throw new NotFoundException('Episode not found or unpublished.');
      }
      canonicalContentId = found.episode.id;
      if (found.series.accessTier === 'PREMIUM' && !isPremiumActive) {
        throw new ForbiddenException(
          `An active Premium subscription is required to stream ${found.series.title}.`
        );
      }
      resourcePath = found.episode.mediaAssetKey;
      playableMediaUrl =
        found.episode.streamUrl ??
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

    const entitlement = await this.repo.createPlaybackEntitlement({
      profileId: user.id,
      deviceId,
      contentType: dto.contentType,
      contentId: canonicalContentId,
      entitlementMode: 'stream',
      signedTokenHash: signed.signatureHash,
      territoryCode: territory,
      expiresAt: signed.expiresAt,
    });

    await this.audit.log({
      actor: user,
      action: 'playback.authorize',
      resourceType: dto.contentType,
      resourceId: canonicalContentId,
      metadata: { territory, plan: plan.code, entitlementId: entitlement.id },
      ipAddress: ip ?? null,
    });

    return {
      authorized: true,
      entitlementId: entitlement.id,
      contentType: dto.contentType,
      contentId: canonicalContentId,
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

    const movie = await this.repo.getMovieByIdOrSlug(dto.contentId, true);
    if (!movie) {
      throw new NotFoundException('Movie not found or not published.');
    }

    const territory = (dto.territoryCode ?? user.countryCode ?? 'SO').toUpperCase();
    const { plan, isPremiumActive } = await this.repo.getActiveSubscription(user.id);
    const deviceId = await this.registerOrVerifyDevice(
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

    const userDownloads = await this.repo.listDownloads(user.id);
    const activeUserDownloads = userDownloads.filter(
      (d) =>
        d.status === 'authorized' || d.status === 'downloading' || d.status === 'completed'
    );

    const alreadyOwned = activeUserDownloads.find((d) => d.movieId === movie.id);
    if (!alreadyOwned && activeUserDownloads.length >= plan.maxOfflineDownloads) {
      throw new ForbiddenException(
        `Offline download quota reached (${plan.maxOfflineDownloads} max downloads on ${plan.name}).`
      );
    }

    const asset = movie.mediaAssetId
      ? await this.repo.getMediaAsset(movie.mediaAssetId)
      : null;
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

    const entitlement = await this.repo.createPlaybackEntitlement({
      profileId: user.id,
      deviceId,
      contentType: 'movie',
      contentId: movie.id,
      entitlementMode: 'offline_download',
      signedTokenHash: signed.signatureHash,
      territoryCode: territory,
      expiresAt: licenseExpiresAt ?? signed.expiresAt,
    });

    let downloadId = alreadyOwned?.id;
    if (!alreadyOwned) {
      const createdDl = await this.repo.createDownload({
        profileId: user.id,
        deviceId,
        movieId: movie.id,
        movieTitle: movie.title,
        posterUrl: movie.posterUrl,
        entitlementId: entitlement.id,
        fileSizeMb: movie.fileSizeMb,
        drmLicenseExpiresAt: licenseExpiresAt,
      });
      downloadId = createdDl.id;
      await this.repo.incrementMovieCounter(movie.id, 'downloads_count');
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
      downloadId,
      entitlementId: entitlement.id,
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
