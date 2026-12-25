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
import { SupabaseRepositoryService } from '../database/supabase-repository.service';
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
    private readonly repo: SupabaseRepositoryService,
    private readonly audit: AuditService
  ) {}

  @Public()
  @Get('movies')
  async listMovies(
    @Query('tier') tier?: string,
    @Query('genre') genre?: string,
    @Query('search') search?: string,
    @Query('page') page = '1',
    @Query('limit') limit = '20'
  ) {
    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.max(1, Math.min(50, Number(limit) || 20));
    const { items, total } = await this.repo.listMovies({
      publishedOnly: true,
      tier,
      genre,
      search,
      page: pageNum,
      limit: limitNum,
    });

    return {
      items,
      total,
      page: pageNum,
      limit: limitNum,
    };
  }

  @Public()
  @Get('movies/free')
  async listFreeMovies() {
    const items = await this.repo.listFreeMovies();
    return {
      sectionTitle: 'FREE MOVIES — Watch Without Subscription',
      total: items.length,
      items,
    };
  }

  @Public()
  @Get('movies/:id')
  async getMovie(@Param('id') id: string) {
    const movie = await this.repo.getMovieByIdOrSlug(id, true);
    if (!movie) {
      throw new NotFoundException(`Movie "${id}" not found.`);
    }
    const asset = movie.mediaAssetId
      ? await this.repo.getMediaAsset(movie.mediaAssetId)
      : null;
    return {
      ...movie,
      playbackReady: asset?.playbackReady ?? true,
    };
  }

  @Roles('super_admin', 'admin', 'content_manager')
  @Get('admin/movies')
  async listAllMoviesAdmin() {
    const { items, total } = await this.repo.listMovies({ publishedOnly: false });
    return { total, items };
  }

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

    const rawStorageKey = `raw-uploads/${Date.now()}/${safeName}`;
    const asset = await this.repo.createMediaAsset({
      ownerType: 'movie',
      ownerId: dto.movieId ?? null,
      rawStorageKey,
      hlsManifestKey: `hls/${Date.now()}/master.m3u8`,
      offlinePackageKey: `offline-drm/${Date.now()}/protected.mp4`,
      fileName: safeName,
      fileSizeMb: dto.fileSizeMb,
      createdBy: req.user!.id,
    });

    const signed = createSignedMediaUrl({
      baseUrl: STORAGE_UPLOAD_BASE,
      resourcePath: rawStorageKey,
      userId: req.user!.id,
      mode: 'upload',
      ttlSeconds: 3600,
    });

    await this.audit.log({
      actor: req.user,
      action: 'admin.movies.upload_authorized',
      resourceType: 'media_asset',
      resourceId: asset.id,
      metadata: {
        fileName: safeName,
        fileSizeMb: dto.fileSizeMb,
        contentType: dto.contentType,
      },
      ipAddress: req.ip ?? null,
    });

    return {
      assetId: asset.id,
      uploadStrategy: 'direct_to_object_storage',
      signedUploadUrl: signed.signedUrl,
      expiresAt: signed.expiresAt,
      rawStorageKey,
      pipeline: {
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
    const movie = await this.repo.createMovie(dto, req.user!.id);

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
    const cleanPatch = Object.fromEntries(
      Object.entries(dto).filter(([, v]) => v !== undefined)
    );
    const movie = await this.repo.updateMovie(id, cleanPatch);
    if (!movie) {
      throw new NotFoundException(`Movie "${id}" not found.`);
    }

    await this.audit.log({
      actor: req.user,
      action: 'admin.movies.update',
      resourceType: 'movie',
      resourceId: movie.id,
      metadata: { updatedFields: Object.keys(cleanPatch) },
      ipAddress: req.ip ?? null,
    });

    return movie;
  }

  @Roles('super_admin', 'admin', 'content_manager')
  @Delete('admin/movies/:id')
  async deleteMovie(@Param('id') id: string, @Req() req: RequestWithUser) {
    const removed = await this.repo.deleteMovie(id);
    if (!removed) throw new NotFoundException(`Movie "${id}" not found.`);

    await this.audit.log({
      actor: req.user,
      action: 'admin.movies.delete',
      resourceType: 'movie',
      resourceId: removed.id,
      metadata: { title: removed.title },
      ipAddress: req.ip ?? null,
    });

    return { deleted: true, id: removed.id };
  }

  @Roles('super_admin', 'admin', 'content_manager')
  @Patch('admin/media-assets/:id/status')
  async updateMediaAssetStatus(
    @Param('id') id: string,
    @Body() dto: UpdateMediaAssetStatusDto,
    @Req() req: RequestWithUser
  ) {
    const cleanPatch = Object.fromEntries(
      Object.entries(dto).filter(([, v]) => v !== undefined)
    );
    const asset = await this.repo.updateMediaAsset(id, cleanPatch);
    if (!asset) {
      throw new NotFoundException(`Media asset "${id}" not found.`);
    }

    await this.audit.log({
      actor: req.user,
      action: 'admin.media_asset.status_update',
      resourceType: 'media_asset',
      resourceId: asset.id,
      metadata: cleanPatch,
      ipAddress: req.ip ?? null,
    });
    return asset;
  }
}
