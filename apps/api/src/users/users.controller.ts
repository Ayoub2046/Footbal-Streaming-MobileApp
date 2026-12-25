import {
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
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Min,
  MinLength,
} from 'class-validator';
import { AuditService } from '../audit/audit.service';
import { AuthService } from '../auth/auth.service';
import { RequestWithUser } from '../auth/jwt-auth.guard';
import { Public, Roles } from '../auth/roles.decorator';
import { RoleSlug } from '../common/types';
import { DataStoreService } from '../database/data-store.service';

class UpdateSelfProfileDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  fullName?: string;

  @IsOptional()
  @IsIn(['en', 'so'])
  languageCode?: string;
}

class ToggleFavoriteDto {
  @IsIn(['movie', 'series', 'channel', 'team'])
  itemType: 'movie' | 'series' | 'channel' | 'team';

  @IsString()
  itemId: string;
}

class UpsertWatchHistoryDto {
  @IsIn(['movie', 'episode', 'channel'])
  contentType: 'movie' | 'episode' | 'channel';

  @IsString()
  contentId: string;

  @IsString()
  title: string;

  @IsOptional()
  @IsString()
  subtitle?: string;

  @IsOptional()
  @IsString()
  imageUrl?: string;

  @IsInt()
  @Min(0)
  progressSeconds: number;

  @IsInt()
  @Min(1)
  durationSeconds: number;
}

class UpdateUserStatusDto {
  @IsIn(['active', 'suspended'])
  accountStatus: 'active' | 'suspended';
}

class UpdateUserRoleDto {
  @IsIn([
    'super_admin',
    'admin',
    'content_manager',
    'support_agent',
    'customer',
    'channel_ops',
    'moderator',
    'subscriber',
  ])
  role: RoleSlug;
}

class BroadcastNotificationDto {
  @IsString()
  @MinLength(3)
  title: string;

  @IsString()
  @MinLength(5)
  body: string;

  @IsIn(['match', 'episode', 'free_movie', 'team', 'subscription', 'system'])
  category: 'match' | 'episode' | 'free_movie' | 'team' | 'subscription' | 'system';

  @IsOptional()
  @IsString()
  targetRoute?: string;
}

class UpdatePlanDto {
  @IsOptional()
  @IsInt()
  @Min(0)
  priceCents?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  maxOfflineDownloads?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  maxConcurrentDevices?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

@Controller()
export class UsersController {
  constructor(
    private readonly store: DataStoreService,
    private readonly authService: AuthService,
    private readonly audit: AuditService
  ) {}

  @Get('users/me')
  getCurrentUser(@Req() req: RequestWithUser) {
    const profile = this.store.profiles.find((p) => p.id === req.user!.id);
    if (!profile) {
      throw new NotFoundException('User profile not found.');
    }
    return this.authService.sanitizeProfile(profile);
  }

  @Patch('users/me')
  updateCurrentUser(@Body() dto: UpdateSelfProfileDto, @Req() req: RequestWithUser) {
    const profile = this.store.profiles.find((p) => p.id === req.user!.id);
    if (!profile) throw new NotFoundException('User profile not found.');
    if (dto.fullName) profile.fullName = dto.fullName.trim();
    if (dto.languageCode) profile.languageCode = dto.languageCode;
    return this.authService.sanitizeProfile(profile);
  }

  @Get('users/me/downloads')
  getCurrentUserDownloads(@Req() req: RequestWithUser) {
    const items = this.store.downloads.filter((d) => d.profileId === req.user!.id);
    const { plan } = this.store.getActiveSubscription(req.user!.id);
    return {
      total: items.length,
      quotaLimit: plan.maxOfflineDownloads,
      items,
    };
  }

  @Delete('users/me/downloads/:id')
  deleteMyDownload(@Param('id') id: string, @Req() req: RequestWithUser) {
    const idx = this.store.downloads.findIndex(
      (d) => d.id === id && d.profileId === req.user!.id
    );
    if (idx === -1) throw new NotFoundException('Download not found for this account.');
    this.store.downloads.splice(idx, 1);
    return { deleted: true, id };
  }

  @Get('users/me/favorites')
  getMyFavorites(@Req() req: RequestWithUser) {
    const items = this.store.favorites.filter((f) => f.profileId === req.user!.id);
    return { total: items.length, items };
  }

  @Post('users/me/favorites/toggle')
  toggleFavorite(@Body() dto: ToggleFavoriteDto, @Req() req: RequestWithUser) {
    const idx = this.store.favorites.findIndex(
      (f) =>
        f.profileId === req.user!.id &&
        f.itemType === dto.itemType &&
        f.itemId === dto.itemId
    );
    if (idx >= 0) {
      this.store.favorites.splice(idx, 1);
      return { saved: false, itemType: dto.itemType, itemId: dto.itemId };
    }
    const created = {
      id: `fav_${Date.now()}`,
      profileId: req.user!.id,
      itemType: dto.itemType,
      itemId: dto.itemId,
      createdAt: new Date().toISOString(),
    };
    this.store.favorites.unshift(created);
    return { saved: true, favorite: created };
  }

  @Get('users/me/watch-history')
  getMyWatchHistory(@Req() req: RequestWithUser) {
    const items = this.store.watchHistory.filter((w) => w.profileId === req.user!.id);
    return { total: items.length, items };
  }

  @Post('users/me/watch-history')
  upsertWatchHistory(@Body() dto: UpsertWatchHistoryDto, @Req() req: RequestWithUser) {
    const existing = this.store.watchHistory.find(
      (w) =>
        w.profileId === req.user!.id &&
        w.contentType === dto.contentType &&
        w.contentId === dto.contentId
    );
    const completed = dto.progressSeconds / Math.max(1, dto.durationSeconds) >= 0.92;
    if (existing) {
      existing.progressSeconds = dto.progressSeconds;
      existing.durationSeconds = dto.durationSeconds;
      existing.completed = completed;
      existing.watchedAt = new Date().toISOString();
      return existing;
    }
    const created = {
      id: `wh_${Date.now()}`,
      profileId: req.user!.id,
      contentType: dto.contentType,
      contentId: dto.contentId,
      title: dto.title,
      subtitle: dto.subtitle ?? '',
      imageUrl: dto.imageUrl ?? '/images/poster-mogadishu.jpg',
      progressSeconds: dto.progressSeconds,
      durationSeconds: dto.durationSeconds,
      completed,
      watchedAt: new Date().toISOString(),
    };
    this.store.watchHistory.unshift(created);
    return created;
  }

  @Get('users/me/notifications')
  getMyNotifications(@Req() req: RequestWithUser) {
    const items = this.store.notifications.filter(
      (n) => n.profileId === null || n.profileId === req.user!.id
    );
    return { total: items.length, items };
  }

  @Public()
  @Get('categories')
  getCategories() {
    return {
      channelCategories: this.store.channelCategories,
      movieCategories: this.store.movieCategories,
    };
  }

  @Public()
  @Get('plans')
  getPlans() {
    return { items: this.store.subscriptionPlans };
  }

  @Roles('super_admin', 'admin')
  @Patch('admin/plans/:code')
  async updatePlan(
    @Param('code') code: string,
    @Body() dto: UpdatePlanDto,
    @Req() req: RequestWithUser
  ) {
    const plan = this.store.subscriptionPlans.find((p) => p.code === code);
    if (!plan) throw new NotFoundException(`Plan "${code}" not found.`);
    const cleanPatch = Object.fromEntries(
      Object.entries(dto).filter(([, v]) => v !== undefined)
    );
    Object.assign(plan, cleanPatch);

    await this.audit.log({
      actor: req.user,
      action: 'admin.plans.update',
      resourceType: 'subscription_plan',
      resourceId: code,
      metadata: { ...dto },
      ipAddress: req.ip ?? null,
    });
    return plan;
  }

  @Roles('super_admin', 'admin', 'support_agent', 'moderator')
  @Get('admin/users')
  listUsers(@Query('search') search?: string) {
    const q = (search ?? '').trim().toLowerCase();
    const items = this.store.profiles
      .filter(
        (p) =>
          !q ||
          p.fullName.toLowerCase().includes(q) ||
          p.email.toLowerCase().includes(q) ||
          p.username.toLowerCase().includes(q)
      )
      .map((p) => this.authService.sanitizeProfile(p));
    return { total: items.length, items };
  }

  @Roles('super_admin', 'admin', 'support_agent', 'moderator')
  @Patch('admin/users/:id/status')
  async updateUserStatus(
    @Param('id') id: string,
    @Body() dto: UpdateUserStatusDto,
    @Req() req: RequestWithUser
  ) {
    const profile = this.store.profiles.find((p) => p.id === id);
    if (!profile) throw new NotFoundException(`User "${id}" not found.`);
    profile.accountStatus = dto.accountStatus;

    await this.audit.log({
      actor: req.user,
      action: 'admin.users.status_update',
      resourceType: 'profile',
      resourceId: profile.id,
      metadata: { accountStatus: dto.accountStatus },
      ipAddress: req.ip ?? null,
    });

    return this.authService.sanitizeProfile(profile);
  }

  @Roles('super_admin')
  @Patch('admin/users/:id/role')
  async updateUserRole(
    @Param('id') id: string,
    @Body() dto: UpdateUserRoleDto,
    @Req() req: RequestWithUser
  ) {
    const profile = this.store.profiles.find((p) => p.id === id);
    if (!profile) throw new NotFoundException(`User "${id}" not found.`);
    profile.roleSlug = dto.role;

    await this.audit.log({
      actor: req.user,
      action: 'admin.users.role_update',
      resourceType: 'profile',
      resourceId: profile.id,
      metadata: { role: dto.role },
      ipAddress: req.ip ?? null,
    });

    return this.authService.sanitizeProfile(profile);
  }

  @Roles('super_admin', 'admin', 'support_agent')
  @Post('admin/notifications/broadcast')
  async sendBroadcast(
    @Body() dto: BroadcastNotificationDto,
    @Req() req: RequestWithUser
  ) {
    const item = {
      id: `nt_${Date.now()}`,
      profileId: null,
      category: dto.category,
      title: dto.title.trim(),
      body: dto.body.trim(),
      targetRoute: dto.targetRoute,
      isRead: false,
      createdAt: new Date().toISOString(),
    };
    this.store.notifications.unshift(item);

    await this.audit.log({
      actor: req.user,
      action: 'admin.notifications.broadcast',
      resourceType: 'notification',
      resourceId: item.id,
      metadata: { title: item.title, category: item.category },
      ipAddress: req.ip ?? null,
    });
    return item;
  }

  @Roles('super_admin', 'admin', 'support_agent', 'moderator')
  @Get('admin/audit-logs')
  getAuditLogs(@Query('limit') limit = '50') {
    const items = this.audit.list(Number(limit) || 50);
    return { total: items.length, items };
  }

  @Roles('super_admin', 'admin', 'content_manager', 'channel_ops')
  @Get('admin/analytics')
  getAnalytics() {
    const totalUsers = this.store.profiles.length;
    const activeUsers = this.store.profiles.filter((p) => p.accountStatus === 'active').length;
    const premiumSubscribers = this.store.subscriptions.filter(
      (s) => s.planCode !== 'free' && s.status === 'active'
    ).length;
    const freeUsers = totalUsers - premiumSubscribers;
    const totalDownloads = this.store.movies.reduce((sum, m) => sum + m.downloadsCount, 0);
    const totalRevenueCents = this.store.payments
      .filter((p) => p.status === 'SUCCESS')
      .reduce((sum, p) => sum + p.amountCents, 0);

    return {
      totalUsers,
      activeUsers,
      premiumSubscribers,
      freeUsers,
      totalMovies: this.store.movies.length,
      freeMovies: this.store.movies.filter((m) => m.accessTier === 'FREE').length,
      activeChannels: this.store.channels.filter(
        (c) => c.enabled && c.channelStatus === 'ACTIVE'
      ).length,
      totalChannels: this.store.channels.length,
      totalDownloads,
      activeStreamingViewers: this.store.channels.reduce((sum, c) => sum + c.viewerCount, 0),
      verifiedRevenueUsd: Number((totalRevenueCents / 100).toFixed(2)),
      recentAuditEvents: this.audit.list(10),
    };
  }
}
