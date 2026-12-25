import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Post,
  Req,
} from '@nestjs/common';
import {
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { AuditService } from '../audit/audit.service';
import { RequestWithUser } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { ChannelRecord } from '../common/types';
import { SupabaseRepositoryService } from '../database/supabase-repository.service';
import { IptvParserService } from './iptv-parser.service';

class CreatePlaylistSourceDto {
  @IsString()
  @MinLength(2)
  name: string;

  @IsString()
  @MinLength(2)
  sourceLabel: string;

  @IsOptional()
  @IsString()
  playlistUrl?: string;

  @IsIn(['GITHUB_TEST', 'LICENSED_PROVIDER', 'MANUAL_UPLOAD'])
  sourceKind: 'GITHUB_TEST' | 'LICENSED_PROVIDER' | 'MANUAL_UPLOAD';

  @IsIn(['TEST_CHANNEL', 'LICENSED_CHANNEL'])
  licenseType: 'TEST_CHANNEL' | 'LICENSED_CHANNEL';
}

class PreviewM3uDto {
  @IsOptional()
  @IsString()
  playlistUrl?: string;

  @IsOptional()
  @IsString()
  rawM3uContent?: string;

  @IsOptional()
  @IsString()
  country?: string;

  @IsOptional()
  @IsString()
  language?: string;

  @IsOptional()
  @IsString()
  category?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(200)
  limit?: number;
}

class ImportM3uChannelDto {
  @IsString()
  name: string;

  @IsString()
  streamUrl: string;

  @IsIn(['Sports', 'News', 'Entertainment', 'Kids', 'Documentary'])
  category: 'Sports' | 'News' | 'Entertainment' | 'Kids' | 'Documentary';

  @IsString()
  country: string;

  @IsString()
  language: string;

  @IsOptional()
  @IsString()
  groupTitle?: string;

  @IsOptional()
  @IsString()
  logoUrl?: string;

  @IsOptional()
  @IsIn(['FREE', 'PREMIUM'])
  accessTier?: 'FREE' | 'PREMIUM';
}

class ImportM3uBatchDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ImportM3uChannelDto)
  entries: ImportM3uChannelDto[];

  @IsOptional()
  @IsIn(['LICENSED_PROVIDER', 'IPTV_ORG_DEV'])
  sourceType?: 'LICENSED_PROVIDER' | 'IPTV_ORG_DEV';

  @IsOptional()
  @IsIn(['TEST_CHANNEL', 'LICENSED_CHANNEL'])
  licenseType?: 'TEST_CHANNEL' | 'LICENSED_CHANNEL';

  @IsOptional()
  @IsString()
  playlistId?: string;
}

class ValidateStreamDto {
  @IsString()
  streamUrl: string;
}

@Controller('admin/iptv')
export class IptvController {
  constructor(
    private readonly parser: IptvParserService,
    private readonly repo: SupabaseRepositoryService,
    private readonly audit: AuditService
  ) {}

  @Roles('super_admin', 'admin', 'content_manager', 'channel_ops')
  @Get('playlists')
  async listPlaylists() {
    const items = await this.repo.listPlaylists();
    return {
      total: items.length,
      items,
      licensingNotice:
        'Public GitHub M3U repositories are for development/testing ONLY. Always separate TEST CHANNEL entries from LICENSED CHANNEL sources.',
    };
  }

  @Roles('super_admin', 'admin', 'content_manager', 'channel_ops')
  @Post('playlists')
  async createPlaylist(
    @Body() dto: CreatePlaylistSourceDto,
    @Req() req: RequestWithUser
  ) {
    if (dto.playlistUrl) {
      const safe = this.parser.isSafePublicStreamUrl(dto.playlistUrl);
      if (!safe.safe) {
        throw new BadRequestException(safe.reason ?? 'Unsafe playlist URL blocked by SSRF policy.');
      }
    }
    const created = await this.repo.createPlaylist({
      name: dto.name.trim(),
      sourceLabel: dto.sourceLabel.trim(),
      playlistUrl: dto.playlistUrl?.trim() ?? null,
      sourceKind: dto.sourceKind,
      licenseType: dto.licenseType,
      createdBy: req.user?.id ?? null,
    });
    await this.audit.log({
      actor: req.user,
      action: 'admin.iptv.playlist_create',
      resourceType: 'channel_playlist',
      resourceId: created.id,
      metadata: { name: created.name, licenseType: created.licenseType },
      ipAddress: req.ip ?? null,
    });
    return created;
  }

  @Roles('super_admin', 'admin', 'content_manager', 'channel_ops')
  @Post('preview')
  async previewPlaylist(@Body() dto: PreviewM3uDto) {
    if (dto.rawM3uContent?.trim()) {
      if (dto.rawM3uContent.length > 5_000_000) {
        throw new BadRequestException('Uploaded M3U content exceeds maximum allowed 5MB limit.');
      }
      const parsed = this.parser.parseM3u(dto.rawM3uContent, dto.limit ?? 50);
      return {
        ...parsed,
        sourceUrl: 'inline-m3u-upload',
        licensingNotice:
          'TEST CHANNEL SOURCE ONLY: Validate streams and confirm commercial licensing before publishing.',
      };
    }

    const url = dto.playlistUrl?.trim() || 'https://iptv-org.github.io/iptv/index.m3u';
    return this.parser.fetchAndParseRemotePlaylist(url, {
      country: dto.country,
      language: dto.language,
      category: dto.category,
      limit: dto.limit ?? 40,
    });
  }

  @Roles('super_admin', 'admin', 'content_manager', 'channel_ops')
  @Post('validate-url')
  async validateSingleUrl(@Body() dto: ValidateStreamDto) {
    return this.parser.validateStreamUrl(dto.streamUrl);
  }

  @Roles('super_admin', 'admin', 'content_manager', 'channel_ops')
  @Post('import')
  async importEntries(
    @Body() dto: ImportM3uBatchDto,
    @Req() req: RequestWithUser
  ) {
    if (!dto.entries.length) {
      throw new BadRequestException('Provide at least one M3U channel entry to import.');
    }

    const existingChannels = await this.repo.listChannels({ publicOnly: false });
    const existingUrls = new Set(
      existingChannels.map((c) => c.streamUrl).filter(Boolean)
    );
    const created: ChannelRecord[] = [];
    let skippedDuplicates = 0;
    let skippedInvalid = 0;

    const sourceType = dto.sourceType ?? 'IPTV_ORG_DEV';
    const licenseType =
      dto.licenseType ??
      (sourceType === 'LICENSED_PROVIDER' ? 'LICENSED_CHANNEL' : 'TEST_CHANNEL');

    for (const item of dto.entries) {
      const check = this.parser.isSafePublicStreamUrl(item.streamUrl);
      if (!check.safe) {
        skippedInvalid += 1;
        continue;
      }
      if (existingUrls.has(item.streamUrl)) {
        skippedDuplicates += 1;
        continue;
      }
      existingUrls.add(item.streamUrl);

      const ch = await this.repo.createChannel({
        name: item.name,
        category: item.category,
        country: item.country || 'International',
        language: item.language || 'International',
        groupTitle: item.groupTitle || item.category,
        logoUrl: item.logoUrl,
        accessTier: item.accessTier ?? 'FREE',
        playlistId: dto.playlistId ?? null,
        streamUrl: item.streamUrl,
        sourceType,
        licenseType,
        channelStatus: 'UNTESTED', // Must be tested and approved before publishing to mobile
        enabled: false,
      });

      created.push(ch);
    }

    await this.audit.log({
      actor: req.user,
      action: 'admin.iptv.import',
      resourceType: 'channel',
      metadata: {
        importedCount: created.length,
        skippedDuplicates,
        skippedInvalid,
        sourceType,
        licenseType,
      },
      ipAddress: req.ip ?? null,
    });

    return {
      importedCount: created.length,
      skippedDuplicates,
      skippedInvalid,
      items: created,
    };
  }

  @Roles('super_admin', 'admin', 'content_manager', 'channel_ops')
  @Post('channels/:id/test')
  async testChannel(@Param('id') id: string, @Req() req: RequestWithUser) {
    const channel = await this.repo.getChannelByIdOrSlug(id, false);
    if (!channel) throw new NotFoundException(`Channel "${id}" not found.`);

    const targetUrl = channel.streamUrl;
    if (!targetUrl) {
      throw new BadRequestException('Channel has no configured stream URL to probe.');
    }

    const probe = await this.parser.validateStreamUrl(targetUrl);
    const updated = await this.repo.updateChannel(channel.id, {
      channelStatus: probe.channelStatus,
      streamHealth: probe.streamHealth,
      lastHttpStatus: probe.httpStatus,
      lastValidationError: probe.error,
      lastTestedAt: new Date().toISOString(),
      bitrateKbps: probe.channelStatus === 'ACTIVE' ? 4800 : 0,
    });

    await this.audit.log({
      actor: req.user,
      action: 'admin.channels.health_test',
      resourceType: 'channel',
      resourceId: channel.id,
      metadata: {
        channelStatus: probe.channelStatus,
        httpStatus: probe.httpStatus,
        latencyMs: probe.latencyMs,
      },
      ipAddress: req.ip ?? null,
    });

    return { channel: updated ?? channel, probe };
  }

  @Roles('super_admin', 'admin', 'content_manager', 'channel_ops')
  @Post('channels/:id/approve')
  async approveChannel(@Param('id') id: string, @Req() req: RequestWithUser) {
    const updated = await this.repo.updateChannel(id, {
      channelStatus: 'ACTIVE',
      enabled: true,
      streamHealth: 'healthy',
    });
    if (!updated) throw new NotFoundException(`Channel "${id}" not found.`);

    await this.audit.log({
      actor: req.user,
      action: 'admin.channels.approve',
      resourceType: 'channel',
      resourceId: updated.id,
      ipAddress: req.ip ?? null,
    });

    return updated;
  }

  @Roles('super_admin', 'admin', 'content_manager', 'channel_ops')
  @Post('channels/:id/block')
  async blockChannel(@Param('id') id: string, @Req() req: RequestWithUser) {
    const updated = await this.repo.updateChannel(id, {
      channelStatus: 'BLOCKED',
      enabled: false,
      streamHealth: 'offline',
    });
    if (!updated) throw new NotFoundException(`Channel "${id}" not found.`);

    await this.audit.log({
      actor: req.user,
      action: 'admin.channels.block',
      resourceType: 'channel',
      resourceId: updated.id,
      ipAddress: req.ip ?? null,
    });

    return updated;
  }

  @Roles('super_admin', 'admin', 'content_manager', 'channel_ops')
  @Delete('channels/invalid')
  async removeInvalidChannels(@Req() req: RequestWithUser) {
    const removed = await this.repo.purgeInvalidChannels();

    await this.audit.log({
      actor: req.user,
      action: 'admin.channels.purge_invalid',
      resourceType: 'channel',
      metadata: { removed },
      ipAddress: req.ip ?? null,
    });

    return { removed };
  }

  @Roles('super_admin', 'admin', 'content_manager', 'channel_ops')
  @Get('health-summary')
  async getHealthSummary() {
    const channels = await this.repo.listChannels({ publicOnly: false });
    const counts = {
      ACTIVE: 0,
      OFFLINE: 0,
      UNTESTED: 0,
      BLOCKED: 0,
      NEEDS_REVIEW: 0,
    };
    for (const ch of channels) {
      counts[ch.channelStatus] += 1;
    }
    return {
      total: channels.length,
      counts,
      channels,
    };
  }
}
