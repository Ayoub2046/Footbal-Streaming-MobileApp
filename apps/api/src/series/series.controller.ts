import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Min,
  MinLength,
} from 'class-validator';
import { AuditService } from '../audit/audit.service';
import { RequestWithUser } from '../auth/jwt-auth.guard';
import { Public, Roles } from '../auth/roles.decorator';
import { SupabaseRepositoryService } from '../database/supabase-repository.service';

class CreateSeriesDto {
  @IsString()
  @MinLength(2)
  title: string;

  @IsString()
  @MinLength(5)
  description: string;

  @IsOptional()
  @IsString()
  posterUrl?: string;

  @IsOptional()
  @IsString()
  backdropUrl?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  genres?: string[];

  @IsOptional()
  @IsInt()
  @Min(1950)
  releaseYear?: number;

  @IsOptional()
  @IsIn(['FREE', 'PREMIUM'])
  accessTier?: 'FREE' | 'PREMIUM';

  @IsOptional()
  @IsBoolean()
  published?: boolean;
}

class CreateEpisodeDto {
  @IsInt()
  @Min(1)
  seasonNumber: number;

  @IsInt()
  @Min(1)
  episodeNumber: number;

  @IsString()
  @MinLength(2)
  title: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  durationMinutes?: number;

  @IsOptional()
  @IsString()
  thumbnailUrl?: string;

  @IsOptional()
  @IsString()
  streamUrl?: string;

  @IsOptional()
  @IsBoolean()
  published?: boolean;
}

@Controller()
export class SeriesController {
  constructor(
    private readonly repo: SupabaseRepositoryService,
    private readonly audit: AuditService
  ) {}

  @Public()
  @Get('series')
  async listSeries(@Query('tier') tier?: string, @Query('genre') genre?: string) {
    const items = await this.repo.listSeries({ publishedOnly: true, tier, genre });
    return { total: items.length, items };
  }

  @Public()
  @Get('series/:id')
  async getSeries(@Param('id') id: string) {
    const item = await this.repo.getSeriesByIdOrSlug(id, true);
    if (!item) {
      throw new NotFoundException(`Series "${id}" not found.`);
    }
    return item;
  }

  @Roles('super_admin', 'admin', 'content_manager')
  @Get('admin/series')
  async listAllSeriesAdmin() {
    const items = await this.repo.listSeries({ publishedOnly: false });
    return { total: items.length, items };
  }

  @Roles('super_admin', 'admin', 'content_manager')
  @Post('admin/series')
  async createSeries(@Body() dto: CreateSeriesDto, @Req() req: RequestWithUser) {
    const created = await this.repo.createSeries(dto);
    await this.audit.log({
      actor: req.user,
      action: 'admin.series.create',
      resourceType: 'series',
      resourceId: created.id,
      metadata: { title: created.title, accessTier: created.accessTier },
      ipAddress: req.ip ?? null,
    });
    return created;
  }

  @Roles('super_admin', 'admin', 'content_manager')
  @Post('admin/series/:id/episodes')
  async createEpisode(
    @Param('id') seriesId: string,
    @Body() dto: CreateEpisodeDto,
    @Req() req: RequestWithUser
  ) {
    const series = await this.repo.getSeriesByIdOrSlug(seriesId, false);
    if (!series) throw new NotFoundException(`Series "${seriesId}" not found.`);
    const created = await this.repo.createEpisode(series.id, dto);
    await this.audit.log({
      actor: req.user,
      action: 'admin.episodes.create',
      resourceType: 'episode',
      resourceId: created.id,
      metadata: {
        seriesId: series.id,
        seasonNumber: dto.seasonNumber,
        episodeNumber: dto.episodeNumber,
      },
      ipAddress: req.ip ?? null,
    });
    return created;
  }

  @Roles('super_admin', 'admin', 'content_manager')
  @Patch('admin/episodes/:id')
  async updateEpisode(
    @Param('id') episodeId: string,
    @Body()
    dto: {
      title?: string;
      description?: string;
      thumbnailUrl?: string;
      streamUrl?: string;
      published?: boolean;
    },
    @Req() req: RequestWithUser
  ) {
    const updated = await this.repo.updateEpisode(episodeId, dto);
    if (!updated) throw new NotFoundException(`Episode "${episodeId}" not found.`);
    await this.audit.log({
      actor: req.user,
      action: 'admin.episodes.update',
      resourceType: 'episode',
      resourceId: episodeId,
      metadata: dto,
      ipAddress: req.ip ?? null,
    });
    return { updated: true, id: episodeId };
  }
}
