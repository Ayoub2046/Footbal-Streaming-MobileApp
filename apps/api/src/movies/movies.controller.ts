import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { RequestWithUser } from '../auth/jwt-auth.guard';
import { Public, Roles } from '../auth/roles.decorator';
import {
  createSignedMediaUrl,
  sanitizeSafeFilename,
  verifyFileHeaderHex,
} from '../common/crypto.util';
import { MediaAssetRecord, MovieRecord } from '../common/types';
import { DataStoreService } from '../database/data-store.service';
import {
  CreateMovieDto,
  RequestMovieUploadDto,
  UpdateMediaAssetStatusDto,
  UpdateMovieDto,
} from './movies.dto';

const STORAGE_UPLOAD_BASE =
  process.env.STORAGE_UPLOAD_BASE_URL ?? 'https://storage-vault.somstream.example/upload';

const ALLOWED_VIDEO_MIMES = new Set([
  'video/mp4',
  'video/quicktime',
  'video/x-matroska',
  'video/webm',
]);

@Controller()
export class MoviesController {
  constructor(
    private readonly store: DataStoreService,
    private readonly audit: AuditService
  ) {}

  @Public()
  @Get('movies')
  listMovies(
    @Query('tier') tier?: string,
    @Query('genre') genre?: string,
    @Query('search') search?: string,
    @Query('page') page = '1',
    @Query('limit') limit = '20'
  ) {
    const q = (search ?? '').trim().toLowerCase();
    const filtered = this.store.movies.filter((m) => {
      if (!m.published) return false;
      if (tier && m.accessTier !== tier.toUpperCase()) return false;
      if (genre && !m.genres.some((g) => g.toLowerCase() === genre.toLowerCase())) {
        return false;
      }
      if (q && !m.title.toLowerCase().includes(q) && !m.description.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.max(1, Math.min(50, Number(limit) || 20));
    const start = (pageNum - 1) * limitNum;

    return {
      items: filtered.slice(start, start + limitNum),
      total: filtered.length,
      page: pageNum,
      limit: limitNum,
    };
  }

  @Public()
  @Get('movies/free')
  listFreeMovies() {
    const items = this.store.movies.filter(
      (m) => m.published && m.accessTier === 'FREE' && m.freeOnlineAllowed
    );
    return {
      sectionTitle: 'FREE MOVIES — Watch Without Subscription',
      total: items.length,
      items,
    };
  }

  @Public()
  @Get('movies/:id')
  getMovie(@Param('id') id: string) {
    const movie = this.store.movies.find((m) => m.id === id && m.published);
    if (!movie) {
      throw new NotFoundException(`Movie "${id}" not found.`);
    }
    const asset = this.store.mediaAssets.find((a) => a.id === movie.mediaAssetId);
    return {
      ...movie,
      playbackReady: asset?.playbackReady ?? true,
    };
  }

  @Roles('super_admin', 'admin', 'content_manager')
  @Get('admin/movies')
  listAllMoviesAdmin() {
    return {
      total: this.store.movies.length,
      items: this.store.movies,
    };
  }

  /**
   * Secure direct-to-storage video upload authorization with path-traversal protection,
   * MIME whitelist, and optional magic-byte header signature verification.
   */
  @Roles('super_admin', 'admin', 'content_manager')
  @Post('admin/movies/upload')
  async requestMovieUpload(
    @Body() dto: RequestMovieUploadDto,
    @Req() req: RequestWithUser
  ) {
    const { safeName, extension, hadTraversalAttempt } = sanitizeSafeFilename(
      dto.fileName
    );
    if (hadTraversalAttempt) {
      await this.audit.log({
        actor: req.user,
        action: 'security.upload_path_traversal_blocked',
        resourceType: 'media_asset',
        metadata: { fileName: dto.fileName },
        ipAddress: req.ip ?? null,
      });
      throw new BadRequestException(
        'Invalid filename: path traversal or directory separators are forbidden.'
      );
    }

    const allowedExts = ['mp4', 'mov', 'mkv', 'webm'];
    if (!allowedExts.includes(extension)) {
      throw new BadRequestException(
        `Unsupported video format ".${extension}". Allowed: ${allowedExts.join(', ')}.`
      );
    }

    if (!ALLOWED_VIDEO_MIMES.has(dto.contentType.toLowerCase())) {
      throw new BadRequestException(
        `Unsupported MIME type "${dto.contentType}". Allowed: ${Array.from(ALLOWED_VIDEO_MIMES).join(', ')}.`
      );
    }

    const sigCheck = verifyFileHeaderHex(extension, dto.fileHeaderHex);
    if (!sigCheck.valid) {
      throw new BadRequestException(sigCheck.reason);
    }

    const assetId = `asset_${Date.now()}`;
    const rawStorageKey = `raw-uploads/${assetId}/${safeName}`;

    const signed = createSignedMediaUrl({
      baseUrl: STORAGE_UPLOAD_BASE,
      resourcePath: rawStorageKey,
      userId: req.user!.id,
      mode: 'upload',
      ttlSeconds: 3600,
    });

    const asset: MediaAssetRecord = {
      id: assetId,
      ownerType: 'movie',
      ownerId: dto.movieId ?? null,
      storageProvider: 's3_presigned',
      rawStorageKey,
      hlsManifestKey: `vod/${assetId}/master.m3u8`,
      offlinePackageKey: `offline-drm/${assetId}/protected.mp4`,
      fileName: safeName,
      fileSizeMb: dto.fileSizeMb,
      uploadStatus: 'queued',
      encodingStatus: 'pending',
      thumbnailStatus: 'pending',
      playbackReady: false,
      drmKeyId: null,
      createdBy: req.user!.id,
      createdAt: new Date().toISOString(),
    };

    this.store.mediaAssets.unshift(asset);

    await this.audit.log({
      actor: req.user,
      action: 'admin.movies.upload.authorize',
      resourceType: 'media_asset',
      resourceId: asset.id,
      metadata: { safeName, fileSizeMb: dto.fileSizeMb, mime: dto.contentType },
      ipAddress: req.ip ?? null,
    });

    return {
      mediaAssetId: asset.id,
      generatedStorageFileName: safeName,
      uploadMethod: 'PUT_MULTIPART_DIRECT_TO_STORAGE',
      presignedUploadUrl: signed.signedUrl,
      expiresAt: signed.expiresAt,
      recommendedChunkSizeMb: 16,
      rawStorageKey,
      pipelineStatus: {
        uploadStatus: asset.uploadStatus,
        encodingStatus: asset.encodingStatus,
        thumbnailStatus: asset.thumbnailStatus,
        playbackReady: asset.playbackReady,
      },
    };
  }

  @Roles('super_admin', 'admin', 'content_manager')
  @Post('admin/movies')
  async createMovie(@Body() dto: CreateMovieDto, @Req() req: RequestWithUser) {
    const id = `mov_${Date.now()}`;
    const slug = `${dto.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')}-${Date.now().toString().slice(-4)}`;

    const movie: MovieRecord = {
      id,
      slug,
      mediaAssetId: dto.mediaAssetId ?? null,
      title: dto.title.trim(),
      description: dto.description.trim(),
      posterUrl: dto.posterUrl ?? '/images/poster-mogadishu.jpg',
      backdropUrl: dto.backdropUrl ?? dto.posterUrl ?? '/images/poster-horizon.jpg',
      trailerUrl: dto.trailerUrl ?? '',
      streamUrl:
        'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
      genre: dto.genre,
      genres: dto.genres?.length ? dto.genres : [dto.genre],
      releaseYear: dto.releaseYear,
      durationMinutes: dto.durationMinutes,
      rating: 4.5,
      language: dto.language,
      subtitles: dto.subtitles?.length ? dto.subtitles : ['English', 'Somali'],
      accessTier: dto.accessTier,
      fileSizeMb: dto.fileSizeMb ?? 24,
      freeOnlineAllowed: dto.freeOnlineAllowed ?? dto.accessTier === 'FREE',
      freeOfflineDownloadAllowed:
        dto.freeOfflineDownloadAllowed ?? dto.accessTier === 'FREE',
      premiumOnlineAllowed: dto.premiumOnlineAllowed ?? true,
      premiumOfflineDownloadAllowed: dto.premiumOfflineDownloadAllowed ?? true,
      downloadExpirationDays: dto.downloadExpirationDays ?? 30,
      availableTerritories: dto.availableTerritories?.length
        ? dto.availableTerritories
        : ['Global'],
      availableFrom: dto.availableFrom ?? new Date().toISOString().slice(0, 10),
      availableUntil: dto.availableUntil,
      drmProtected: dto.drmProtected ?? false,
      published: dto.published ?? true,
      uploadedBy: req.user!.id,
      viewsCount: 0,
      downloadsCount: 0,
      createdAt: new Date().toISOString(),
    };

    this.store.movies.unshift(movie);

    if (dto.mediaAssetId) {
      const asset = this.store.mediaAssets.find((a) => a.id === dto.mediaAssetId);
      if (asset) asset.ownerId = movie.id;
    }

    await this.audit.log({
      actor: req.user,
      action: 'admin.movies.create',
      resourceType: 'movie',
      resourceId: movie.id,
      metadata: {
        title: movie.title,
        accessTier: movie.accessTier,
        published: movie.published,
      },
      ipAddress: req.ip ?? null,
    });

    return movie;
  }

  @Roles('super_admin', 'admin', 'content_manager')
  @Patch('admin/movies/:id')
  async updateMovie(
    @Param('id') id: string,
    @Body() dto: UpdateMovieDto,
    @Req() req: RequestWithUser
  ) {
    const movie = this.store.movies.find((m) => m.id === id);
    if (!movie) {
      throw new NotFoundException(`Movie "${id}" not found.`);
    }

    const cleanPatch = Object.fromEntries(
      Object.entries(dto).filter(([, v]) => v !== undefined)
    );
    Object.assign(movie, cleanPatch);

    await this.audit.log({
      actor: req.user,
      action: 'admin.movies.update',
      resourceType: 'movie',
      resourceId: movie.id,
      metadata: { updatedFields: Object.keys(dto) },
      ipAddress: req.ip ?? null,
    });

    return movie;
  }

  @Roles('super_admin', 'admin', 'content_manager')
  @Delete('admin/movies/:id')
  async deleteMovie(@Param('id') id: string, @Req() req: RequestWithUser) {
    const idx = this.store.movies.findIndex((m) => m.id === id);
    if (idx === -1) throw new NotFoundException(`Movie "${id}" not found.`);
    const [removed] = this.store.movies.splice(idx, 1);

    await this.audit.log({
      actor: req.user,
      action: 'admin.movies.delete',
      resourceType: 'movie',
      resourceId: id,
      metadata: { title: removed.title },
      ipAddress: req.ip ?? null,
    });

    return { deleted: true, id };
  }

  @Roles('super_admin', 'admin', 'content_manager')
  @Patch('admin/media-assets/:id/status')
  async updateMediaAssetStatus(
    @Param('id') id: string,
    @Body() dto: UpdateMediaAssetStatusDto,
    @Req() req: RequestWithUser
  ) {
    const asset = this.store.mediaAssets.find((a) => a.id === id);
    if (!asset) {
      throw new NotFoundException(`Media asset "${id}" not found.`);
    }
    const cleanPatch = Object.fromEntries(
      Object.entries(dto).filter(([, v]) => v !== undefined)
    );
    Object.assign(asset, cleanPatch);
    await this.audit.log({
      actor: req.user,
      action: 'admin.media_asset.status_update',
      resourceType: 'media_asset',
      resourceId: asset.id,
      metadata: { ...dto },
      ipAddress: req.ip ?? null,
    });
    return asset;
  }
}
