import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { AuditService } from '../audit/audit.service';
import { RequestWithUser } from '../auth/jwt-auth.guard';
import { Public, Roles } from '../auth/roles.decorator';
import { sanitizeSafeFilename } from '../common/crypto.util';
import { SupabaseService } from '../database/supabase.service';

const BUCKET_NAME = 'somstream-media';
const CONFIG_PATH = 'config/branding.json';
const MAX_UPLOAD_BYTES = 50 * 1024 * 1024; // 50 MB Supabase bucket cap

const ALLOWED_MIMES = new Set([
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

const ALLOWED_FOLDERS = new Set(['movies', 'posters', 'branding']);

export interface AppBrandingConfig {
  welcomeBackgroundUrl: string;
  homeBackgroundUrl: string;
  heroTitle: string;
  heroSubtitle: string;
  updatedAt: string;
}

export class UpdateAppBrandingDto {
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  welcomeBackgroundUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  homeBackgroundUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  heroTitle?: string;

  @IsOptional()
  @IsString()
  @MaxLength(220)
  heroSubtitle?: string;
}

@Controller()
export class MediaController {
  constructor(
    private readonly supabase: SupabaseService,
    private readonly audit: AuditService
  ) {}

  private getPublicBaseUrl(): string {
    const base = (process.env.SUPABASE_URL ?? '').trim().replace(/\/+$/, '');
    return `${base}/storage/v1/object/public/${BUCKET_NAME}`;
  }

  private getDefaultBranding(): AppBrandingConfig {
    const base = this.getPublicBaseUrl();
    return {
      welcomeBackgroundUrl: `${base}/branding/welcome-hero.jpg`,
      homeBackgroundUrl: `${base}/branding/home-hero.jpg`,
      heroTitle: 'World Football Superstars Live',
      heroSubtitle: 'Ronaldo, Messi, Mbappe & Yamal — Watch Live M3U TV & Movies',
      updatedAt: new Date().toISOString(),
    };
  }

  private async readBrandingFromStorage(): Promise<AppBrandingConfig> {
    const defaults = this.getDefaultBranding();
    try {
      const client = this.supabase.getRequiredClient();
      const { data, error } = await client.storage.from(BUCKET_NAME).download(CONFIG_PATH);
      if (error || !data) return defaults;
      const text = await data.text();
      const parsed = JSON.parse(text) as Partial<AppBrandingConfig>;
      return {
        welcomeBackgroundUrl: parsed.welcomeBackgroundUrl || defaults.welcomeBackgroundUrl,
        homeBackgroundUrl: parsed.homeBackgroundUrl || defaults.homeBackgroundUrl,
        heroTitle: parsed.heroTitle || defaults.heroTitle,
        heroSubtitle: parsed.heroSubtitle || defaults.heroSubtitle,
        updatedAt: parsed.updatedAt || defaults.updatedAt,
      };
    } catch {
      return defaults;
    }
  }

  @Public()
  @Get('app-config')
  async getAppConfig() {
    return this.readBrandingFromStorage();
  }

  @Roles('super_admin', 'admin', 'content_manager')
  @Patch('admin/app-config')
  async updateAppConfig(
    @Body() dto: UpdateAppBrandingDto,
    @Req() req: RequestWithUser
  ) {
    const current = await this.readBrandingFromStorage();
    const next: AppBrandingConfig = {
      welcomeBackgroundUrl:
        dto.welcomeBackgroundUrl?.trim() || current.welcomeBackgroundUrl,
      homeBackgroundUrl:
        dto.homeBackgroundUrl?.trim() || current.homeBackgroundUrl,
      heroTitle: dto.heroTitle?.trim() || current.heroTitle,
      heroSubtitle: dto.heroSubtitle?.trim() || current.heroSubtitle,
      updatedAt: new Date().toISOString(),
    };

    const client = this.supabase.getRequiredClient();
    const payload = Buffer.from(JSON.stringify(next, null, 2), 'utf8');
    const { error } = await client.storage.from(BUCKET_NAME).upload(CONFIG_PATH, payload, {
      contentType: 'application/json',
      upsert: true,
    });
    if (error) {
      throw new BadRequestException(`Failed saving branding config: ${error.message}`);
    }

    await this.audit.log({
      actor: req.user,
      action: 'admin.branding.update',
      resourceType: 'app_config',
      resourceId: 'branding',
      metadata: {
        heroTitle: next.heroTitle,
        welcomeBackgroundUrl: next.welcomeBackgroundUrl,
        homeBackgroundUrl: next.homeBackgroundUrl,
      },
      ipAddress: req.ip ?? null,
    });

    return next;
  }

  /**
   * Direct binary upload to Supabase Storage (`somstream-media`).
   * Admin frontend sends raw file bytes with Content-Type: video/mp4 or image/jpeg|png|webp.
   */
  @Roles('super_admin', 'admin', 'content_manager')
  @Post('admin/storage/upload')
  async uploadMediaBinary(
    @Req() req: RequestWithUser & { body: Buffer | Record<string, unknown> },
    @Query('folder') folderQuery = 'movies',
    @Query('fileName') fileNameQuery = 'upload.bin',
    @Headers('content-type') contentTypeHeader = 'application/octet-stream'
  ) {
    const folder = ALLOWED_FOLDERS.has(folderQuery) ? folderQuery : 'movies';
    const cleanContentType = contentTypeHeader.split(';')[0].trim().toLowerCase();

    if (!ALLOWED_MIMES.has(cleanContentType)) {
      throw new BadRequestException(
        `Unsupported media type "${cleanContentType}". Allowed: mp4, webm, mov, jpg, png, webp.`
      );
    }

    const { safeName, hadTraversalAttempt } = sanitizeSafeFilename(fileNameQuery);
    if (hadTraversalAttempt) {
      throw new BadRequestException('Invalid filename.');
    }

    const fileBuffer = Buffer.isBuffer(req.body) ? req.body : null;
    if (!fileBuffer || fileBuffer.length === 0) {
      throw new BadRequestException(
        'Empty file payload. Send raw binary video/image bytes with matching Content-Type header.'
      );
    }
    if (fileBuffer.length > MAX_UPLOAD_BYTES) {
      throw new BadRequestException('File exceeds 50 MB storage upload limit.');
    }

    const normalizedMime =
      cleanContentType === 'image/jpg' ? 'image/jpeg' : cleanContentType;
    const storagePath = `${folder}/${Date.now()}-${safeName}`;

    const client = this.supabase.getRequiredClient();
    const { error } = await client.storage
      .from(BUCKET_NAME)
      .upload(storagePath, fileBuffer, {
        contentType: normalizedMime,
        upsert: true,
      });

    if (error) {
      throw new BadRequestException(`Supabase Storage upload failed: ${error.message}`);
    }

    const publicUrl = `${this.getPublicBaseUrl()}/${storagePath}`;

    await this.audit.log({
      actor: req.user,
      action: 'admin.storage.upload',
      resourceType: 'storage_object',
      resourceId: storagePath,
      metadata: {
        folder,
        fileName: safeName,
        contentType: normalizedMime,
        sizeBytes: fileBuffer.length,
      },
      ipAddress: req.ip ?? null,
    });

    return {
      publicUrl,
      storagePath,
      sizeBytes: fileBuffer.length,
      contentType: normalizedMime,
    };
  }
}
