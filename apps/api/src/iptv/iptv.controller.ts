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
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { AuditService } from '../audit/audit.service';
import { RequestWithUser } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { ChannelRecord } from '../common/types';
import { DataStoreService } from '../database/data-store.service';
import { IptvParserService } from './iptv-parser.service';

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
}

class ValidateStreamDto {
  @IsString()
  streamUrl: string;
}

@Controller('admin/iptv')
export class IptvController {
  constructor(
    private readonly parser: IptvParserService,
    private readonly store: DataStoreService,
    private readonly audit: AuditService
  ) {}

  @Roles('super_admin', 'admin', 'channel_ops')
  @Post('preview')
  async previewPlaylist(@Body() dto: PreviewM3uDto) {
    if (dto.rawM3uContent?.trim()) {
      const parsed = this.parser.parseM3u(dto.rawM3uContent, dto.limit ?? 50);
      return {
        ...parsed,
        sourceUrl: 'inline-m3u-upload',
        licensingNotice:
          'DEVELOPMENT/TESTING SOURCE ONLY: Validate streams and confirm commercial licensing before approving channels.',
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

  @Roles('super_admin', 'admin', 'channel_ops')
  @Post('validate-url')
  async validateSingleUrl(@Body() dto: ValidateStreamDto) {
    return this.parser.validateStreamUrl(dto.streamUrl);
  }

  @Roles('super_admin', 'admin', 'channel_ops')
  @Post('import')
  async importEntries(
    @Body() dto: ImportM3uBatchDto,
    @Req() req: RequestWithUser
  ) {
    if (!dto.entries.length) {
      throw new BadRequestException('Provide at least one M3U channel entry to import.');
    }

    const existingUrls = new Set(
      this.store.channels.map((c) => c.streamUrl).filter(Boolean)
    );
    const created: ChannelRecord[] = [];
    let skippedDuplicates = 0;
    let skippedInvalid = 0;

    for (const [idx, item] of dto.entries.entries()) {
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

      const slug = `${item.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')}-${Date.now().toString().slice(-4)}${idx}`;

      const ch: ChannelRecord = {
        id: `ch_m3u_${Date.now()}_${idx}`,
        slug,
        providerId: 'prov_iptv_org_dev',
        category: item.category,
        name: item.name.trim(),
        shortCode: item.name
          .split(/\s+/)
          .map((w) => w[0])
          .join('')
          .slice(0, 4)
          .toUpperCase() || 'TV',
        logoUrl: item.logoUrl,
        brandColor: '#7C3AED',
        secondaryColor: '#2563EB',
        country: item.country || 'International',
        language: item.language || 'International',
        groupTitle: item.groupTitle || item.category,
        accessTier: item.accessTier ?? 'FREE',
        availableTerritories: ['Global'],
        upstreamChannelKey: `iptv/${slug}/stream.m3u8`,
        streamUrl: item.streamUrl,
        sourceType: dto.sourceType ?? 'IPTV_ORG_DEV',
        channelStatus: 'UNTESTED', // Must be tested and approved before appearing to mobile users
        enabled: false,
        isLive: false,
        streamHealth: 'offline',
        lastHttpStatus: null,
        lastValidationError: null,
        lastTestedAt: null,
        bitrateKbps: 0,
        viewerCount: 0,
        currentProgram: `${item.name.trim()} — Live Stream`,
        epg: [],
      };

      created.push(ch);
      this.store.channels.unshift(ch);
    }

    await this.audit.log({
      actor: req.user,
      action: 'admin.iptv.import',
      resourceType: 'channel',
      metadata: {
        importedCount: created.length,
        skippedDuplicates,
        skippedInvalid,
        sourceType: dto.sourceType ?? 'IPTV_ORG_DEV',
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

  @Roles('super_admin', 'admin', 'channel_ops')
  @Post('channels/:id/test')
  async testChannel(@Param('id') id: string, @Req() req: RequestWithUser) {
    const channel = this.store.channels.find((c) => c.id === id);
    if (!channel) throw new NotFoundException(`Channel "${id}" not found.`);

    const targetUrl = channel.streamUrl;
    if (!targetUrl) {
      throw new BadRequestException('Channel has no configured stream URL to probe.');
    }

    const probe = await this.parser.validateStreamUrl(targetUrl);
    channel.channelStatus = probe.channelStatus;
    channel.streamHealth = probe.streamHealth;
    channel.lastHttpStatus = probe.httpStatus;
    channel.lastValidationError = probe.error;
    channel.lastTestedAt = new Date().toISOString();
    channel.bitrateKbps = probe.channelStatus === 'ACTIVE' ? 4800 : 0;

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

    return { channel, probe };
  }

  @Roles('super_admin', 'admin', 'channel_ops')
  @Post('channels/:id/approve')
  async approveChannel(@Param('id') id: string, @Req() req: RequestWithUser) {
    const channel = this.store.channels.find((c) => c.id === id);
    if (!channel) throw new NotFoundException(`Channel "${id}" not found.`);

    channel.channelStatus = 'ACTIVE';
    channel.enabled = true;
    channel.isLive = true;
    channel.streamHealth = 'healthy';

    await this.audit.log({
      actor: req.user,
      action: 'admin.channels.approve',
      resourceType: 'channel',
      resourceId: channel.id,
      ipAddress: req.ip ?? null,
    });

    return channel;
  }

  @Roles('super_admin', 'admin', 'channel_ops')
  @Post('channels/:id/block')
  async blockChannel(@Param('id') id: string, @Req() req: RequestWithUser) {
    const channel = this.store.channels.find((c) => c.id === id);
    if (!channel) throw new NotFoundException(`Channel "${id}" not found.`);

    channel.channelStatus = 'BLOCKED';
    channel.enabled = false;
    channel.isLive = false;
    channel.streamHealth = 'offline';

    await this.audit.log({
      actor: req.user,
      action: 'admin.channels.block',
      resourceType: 'channel',
      resourceId: channel.id,
      ipAddress: req.ip ?? null,
    });

    return channel;
  }

  @Roles('super_admin', 'admin', 'channel_ops')
  @Delete('channels/invalid')
  async removeInvalidChannels(@Req() req: RequestWithUser) {
    const before = this.store.channels.length;
    for (let i = this.store.channels.length - 1; i >= 0; i--) {
      const ch = this.store.channels[i];
      if (ch.channelStatus === 'OFFLINE' || ch.channelStatus === 'BLOCKED') {
        this.store.channels.splice(i, 1);
      }
    }
    const removed = before - this.store.channels.length;

    await this.audit.log({
      actor: req.user,
      action: 'admin.channels.purge_invalid',
      resourceType: 'channel',
      metadata: { removed },
      ipAddress: req.ip ?? null,
    });

    return { removed };
  }

  @Roles('super_admin', 'admin', 'channel_ops')
  @Get('health-summary')
  getHealthSummary() {
    const counts = {
      ACTIVE: 0,
      OFFLINE: 0,
      UNTESTED: 0,
      BLOCKED: 0,
      NEEDS_REVIEW: 0,
    };
    for (const ch of this.store.channels) {
      counts[ch.channelStatus] += 1;
    }
    return {
      total: this.store.channels.length,
      counts,
      channels: this.store.channels,
    };
  }
}
