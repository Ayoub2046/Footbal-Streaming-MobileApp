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
import { AuditService } from '../audit/audit.service';
import { RequestWithUser } from '../auth/jwt-auth.guard';
import { Public, Roles } from '../auth/roles.decorator';
import { encryptProviderCredential } from '../common/crypto.util';
import { ChannelRecord } from '../common/types';
import { DataStoreService } from '../database/data-store.service';
import {
  CreateProviderDto,
  ImportChannelsDto,
  UpdateChannelDto,
} from './channels.dto';

@Controller()
export class ChannelsController {
  constructor(
    private readonly store: DataStoreService,
    private readonly audit: AuditService
  ) {}

  private toPublicChannel(ch: ChannelRecord) {
    // Never expose upstreamChannelKey or provider secrets to public/mobile APIs.
    return {
      id: ch.id,
      slug: ch.slug,
      name: ch.name,
      shortCode: ch.shortCode,
      logoUrl: ch.logoUrl,
      brandColor: ch.brandColor,
      secondaryColor: ch.secondaryColor,
      category: ch.category,
      country: ch.country,
      language: ch.language,
      groupTitle: ch.groupTitle,
      accessTier: ch.accessTier,
      availableTerritories: ch.availableTerritories,
      channelStatus: ch.channelStatus,
      sourceType: ch.sourceType,
      isLive: ch.isLive,
      viewerCount: ch.viewerCount,
      currentProgram: ch.currentProgram,
      epg: ch.epg,
    };
  }

  @Public()
  @Get('channels')
  listChannels(
    @Query('category') category?: string,
    @Query('country') country?: string,
    @Query('language') language?: string,
    @Query('search') search?: string
  ) {
    const q = (search ?? '').trim().toLowerCase();
    const items = this.store.channels
      .filter((ch) => {
        if (!ch.enabled || ch.channelStatus !== 'ACTIVE') return false;
        if (category && ch.category.toLowerCase() !== category.toLowerCase()) {
          return false;
        }
        if (country && ch.country.toLowerCase() !== country.toLowerCase()) {
          return false;
        }
        if (language && ch.language.toLowerCase() !== language.toLowerCase()) {
          return false;
        }
        if (
          q &&
          !ch.name.toLowerCase().includes(q) &&
          !ch.country.toLowerCase().includes(q) &&
          !ch.language.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .map((ch) => this.toPublicChannel(ch));

    return { total: items.length, items };
  }

  @Public()
  @Get('channels/:id')
  getChannel(@Param('id') id: string) {
    const ch = this.store.channels.find(
      (c) => c.id === id && c.enabled && c.channelStatus === 'ACTIVE'
    );
    if (!ch) {
      throw new NotFoundException(`Channel "${id}" not found.`);
    }
    return this.toPublicChannel(ch);
  }

  @Roles('super_admin', 'admin', 'channel_ops')
  @Get('admin/channels')
  listAllChannelsAdmin() {
    return {
      total: this.store.channels.length,
      items: this.store.channels,
    };
  }

  @Roles('super_admin', 'admin', 'channel_ops')
  @Get('admin/providers')
  listProviders() {
    // Always omit encryptedApiCredentials ciphertext from API responses; return masked hint only
    return {
      items: this.store.channelProviders.map((p) => ({
        id: p.id,
        name: p.name,
        vendorType: p.vendorType,
        endpointHost: p.endpointHost,
        maskedKeyHint: p.maskedKeyHint,
        status: p.status,
        supportsEpg: p.supportsEpg,
        supportsAbr: p.supportsAbr,
        uptimePercent: p.uptimePercent,
        latencyMs: p.latencyMs,
        lastSyncedAt: p.lastSyncedAt,
      })),
    };
  }

  @Roles('super_admin', 'admin', 'channel_ops')
  @Post('admin/providers')
  async createProvider(
    @Body() dto: CreateProviderDto,
    @Req() req: RequestWithUser
  ) {
    const encrypted = encryptProviderCredential(dto.apiSecret);
    const provider = {
      id: `prov_${Date.now()}`,
      name: dto.name.trim(),
      vendorType: dto.vendorType.trim(),
      endpointHost: dto.endpointHost.trim(),
      encryptedApiCredentials: encrypted.ciphertext,
      maskedKeyHint: encrypted.maskedHint,
      status: 'connected' as const,
      supportsEpg: dto.supportsEpg ?? true,
      supportsAbr: dto.supportsAbr ?? true,
      uptimePercent: 99.9,
      latencyMs: 48,
      lastSyncedAt: new Date().toISOString(),
    };
    this.store.channelProviders.unshift(provider);

    await this.audit.log({
      actor: req.user,
      action: 'admin.providers.create',
      resourceType: 'channel_provider',
      resourceId: provider.id,
      metadata: { name: provider.name, endpointHost: provider.endpointHost },
      ipAddress: req.ip ?? null,
    });

    return {
      id: provider.id,
      name: provider.name,
      vendorType: provider.vendorType,
      endpointHost: provider.endpointHost,
      maskedKeyHint: provider.maskedKeyHint,
      status: provider.status,
    };
  }

  @Roles('super_admin', 'admin', 'channel_ops')
  @Post('admin/channels/import')
  async importChannels(
    @Body() dto: ImportChannelsDto,
    @Req() req: RequestWithUser
  ) {
    const provider = this.store.channelProviders.find(
      (p) => p.id === dto.providerId
    );
    if (!provider) {
      throw new NotFoundException(`Channel provider "${dto.providerId}" not found.`);
    }

    const created: ChannelRecord[] = dto.channels.map((item, idx) => {
      const slug = `${item.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')}-${Date.now().toString().slice(-3)}${idx}`;

      return {
        id: `ch_${Date.now()}_${idx}`,
        slug,
        providerId: provider.id,
        category: item.category,
        name: item.name.trim(),
        shortCode:
          item.shortCode?.toUpperCase() ||
          item.name
            .split(' ')
            .map((w) => w[0])
            .join('')
            .slice(0, 4)
            .toUpperCase(),
        brandColor: '#7C3AED',
        secondaryColor: '#2563EB',
        country: item.country.trim(),
        language: 'Somali',
        groupTitle: item.category,
        accessTier: item.accessTier,
        availableTerritories: ['Global'],
        upstreamChannelKey:
          item.upstreamChannelKey ?? `live/${slug}/index.m3u8`,
        sourceType: 'LICENSED_PROVIDER',
        channelStatus: 'ACTIVE',
        enabled: true,
        isLive: true,
        streamHealth: 'healthy',
        bitrateKbps: 5200,
        viewerCount: 0,
        currentProgram: `${item.name.trim()} — Live Broadcast`,
        epg: [],
      };
    });

    this.store.channels.unshift(...created);
    provider.lastSyncedAt = new Date().toISOString();

    await this.audit.log({
      actor: req.user,
      action: 'admin.channels.import',
      resourceType: 'channel_provider',
      resourceId: provider.id,
      metadata: {
        importedCount: created.length,
        channelNames: created.map((c) => c.name),
      },
      ipAddress: req.ip ?? null,
    });

    return {
      providerId: provider.id,
      importedCount: created.length,
      items: created.map((c) => this.toPublicChannel(c)),
    };
  }

  @Roles('super_admin', 'admin', 'channel_ops')
  @Patch('admin/channels/:id')
  async updateChannel(
    @Param('id') id: string,
    @Body() dto: UpdateChannelDto,
    @Req() req: RequestWithUser
  ) {
    const channel = this.store.channels.find((c) => c.id === id);
    if (!channel) {
      throw new NotFoundException(`Channel "${id}" not found.`);
    }

    const cleanPatch = Object.fromEntries(
      Object.entries(dto).filter(([, v]) => v !== undefined)
    );
    Object.assign(channel, cleanPatch);
    if (typeof dto.enabled === 'boolean') {
      channel.isLive = dto.enabled;
      channel.channelStatus = dto.enabled ? 'ACTIVE' : 'OFFLINE';
      channel.streamHealth = dto.enabled ? 'healthy' : 'offline';
    }

    await this.audit.log({
      actor: req.user,
      action: 'admin.channels.update',
      resourceType: 'channel',
      resourceId: channel.id,
      metadata: { updatedFields: Object.keys(dto) },
      ipAddress: req.ip ?? null,
    });

    return this.toPublicChannel(channel);
  }
}
