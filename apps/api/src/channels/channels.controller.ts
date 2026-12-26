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
import { encryptProviderCredential } from '../common/crypto.util';
import { ChannelRecord } from '../common/types';
import { SupabaseRepositoryService } from '../database/supabase-repository.service';
import { IptvParserService } from '../iptv/iptv-parser.service';
import {
  CreateChannelDto,
  CreateProviderDto,
  ImportChannelsDto,
  UpdateChannelDto,
} from './channels.dto';

@Controller()
export class ChannelsController {
  constructor(
    private readonly repo: SupabaseRepositoryService,
    private readonly parser: IptvParserService,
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
      licenseType: ch.licenseType ?? (ch.sourceType === 'LICENSED_PROVIDER' ? 'LICENSED_CHANNEL' : 'TEST_CHANNEL'),
      ...(ch.accessTier === 'FREE' && ch.streamUrl ? { streamUrl: ch.streamUrl } : {}),
      isLive: ch.isLive,
      viewerCount: ch.viewerCount,
      currentProgram: ch.currentProgram,
      epg: ch.epg,
    };
  }

  @Public()
  @Get('channels')
  async listChannels(
    @Query('category') category?: string,
    @Query('country') country?: string,
    @Query('language') language?: string,
    @Query('search') search?: string
  ) {
    const channels = await this.repo.listChannels({
      publicOnly: true,
      category,
      country,
      language,
      search,
    });
    const items = channels.map((ch) => this.toPublicChannel(ch));
    return { total: items.length, items };
  }

  @Public()
  @Get('channels/:id')
  async getChannel(@Param('id') id: string) {
    const ch = await this.repo.getChannelByIdOrSlug(id, true);
    if (!ch) {
      throw new NotFoundException(`Channel "${id}" not found.`);
    }
    return this.toPublicChannel(ch);
  }

  @Roles('super_admin', 'admin', 'content_manager', 'channel_ops')
  @Get('admin/channels')
  async listAllChannelsAdmin(
    @Query('category') category?: string,
    @Query('country') country?: string,
    @Query('language') language?: string,
    @Query('search') search?: string,
    @Query('sourceType') sourceType?: string,
    @Query('licenseType') licenseType?: string,
    @Query('playlistId') playlistId?: string
  ) {
    const items = await this.repo.listChannels({
      publicOnly: false,
      category,
      country,
      language,
      search,
      sourceType,
      licenseType,
      playlistId,
    });
    return { total: items.length, items };
  }

  @Roles('super_admin', 'admin', 'content_manager', 'channel_ops')
  @Post('admin/channels')
  async createChannel(@Body() dto: CreateChannelDto, @Req() req: RequestWithUser) {
    if (dto.streamUrl) {
      const safe = this.parser.isSafePublicStreamUrl(dto.streamUrl);
      if (!safe.safe) {
        throw new BadRequestException(safe.reason ?? 'Unsafe stream URL.');
      }
    }

    const licenseType = dto.licenseType ?? 'TEST_CHANNEL';
    const created = await this.repo.createChannel({
      name: dto.name,
      shortCode: dto.shortCode,
      category: dto.category,
      country: dto.country,
      language: dto.language,
      logoUrl: dto.logoUrl,
      streamUrl: dto.streamUrl,
      accessTier: dto.accessTier,
      playlistId: dto.playlistId ?? null,
      sourceType: licenseType === 'LICENSED_CHANNEL' ? 'LICENSED_PROVIDER' : 'IPTV_ORG_DEV',
      licenseType,
      enabled: dto.enabled ?? true,
      channelStatus: (dto.enabled ?? true) ? 'ACTIVE' : 'UNTESTED',
      brandColor: dto.brandColor,
    });

    await this.audit.log({
      actor: req.user,
      action: 'admin.channels.create',
      resourceType: 'channel',
      resourceId: created.id,
      metadata: { name: created.name, licenseType: created.licenseType },
      ipAddress: req.ip ?? null,
    });

    return created;
  }

  @Roles('super_admin', 'admin', 'channel_ops')
  @Get('admin/providers')
  async listProviders() {
    const providers = await this.repo.listProviders();
    return {
      items: providers.map((p) => ({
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
    const provider = await this.repo.createProvider({
      name: dto.name.trim(),
      vendorType: dto.vendorType.trim(),
      endpointHost: dto.endpointHost.trim(),
      encryptedApiCredentials: encrypted.ciphertext,
      maskedKeyHint: encrypted.maskedHint,
      supportsEpg: dto.supportsEpg ?? true,
      supportsAbr: dto.supportsAbr ?? true,
    });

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
    const provider = await this.repo.getProviderById(dto.providerId);
    if (!provider) {
      throw new NotFoundException(`Channel provider "${dto.providerId}" not found.`);
    }

    const created: ChannelRecord[] = [];
    for (const item of dto.channels) {
      const ch = await this.repo.createChannel({
        name: item.name,
        shortCode: item.shortCode,
        category: item.category,
        country: item.country,
        accessTier: item.accessTier,
        providerId: provider.id,
        upstreamChannelKey: item.upstreamChannelKey,
        streamUrl: item.streamUrl,
        sourceType: 'LICENSED_PROVIDER',
        licenseType: 'LICENSED_CHANNEL',
        channelStatus: 'ACTIVE',
        enabled: true,
      });
      created.push(ch);
    }

    await this.repo.touchProviderSynced(provider.id);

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

  @Roles('super_admin', 'admin', 'content_manager', 'channel_ops')
  @Patch('admin/channels/:id')
  async updateChannel(
    @Param('id') id: string,
    @Body() dto: UpdateChannelDto,
    @Req() req: RequestWithUser
  ) {
    if (dto.streamUrl) {
      const safe = this.parser.isSafePublicStreamUrl(dto.streamUrl);
      if (!safe.safe) {
        throw new BadRequestException(safe.reason ?? 'Unsafe stream URL.');
      }
    }

    const cleanPatch = Object.fromEntries(
      Object.entries(dto).filter(([, v]) => v !== undefined)
    );
    const channel = await this.repo.updateChannel(id, cleanPatch);
    if (!channel) {
      throw new NotFoundException(`Channel "${id}" not found.`);
    }

    await this.audit.log({
      actor: req.user,
      action: 'admin.channels.update',
      resourceType: 'channel',
      resourceId: channel.id,
      metadata: { updatedFields: Object.keys(cleanPatch) },
      ipAddress: req.ip ?? null,
    });

    return this.toPublicChannel(channel);
  }

  @Roles('super_admin', 'admin', 'content_manager', 'channel_ops')
  @Delete('admin/channels/:id')
  async deleteChannel(@Param('id') id: string, @Req() req: RequestWithUser) {
    const removed = await this.repo.deleteChannel(id);
    if (!removed) throw new NotFoundException(`Channel "${id}" not found.`);

    await this.audit.log({
      actor: req.user,
      action: 'admin.channels.delete',
      resourceType: 'channel',
      resourceId: removed.id,
      metadata: { name: removed.name },
      ipAddress: req.ip ?? null,
    });

    return { deleted: true, id: removed.id };
  }
}
