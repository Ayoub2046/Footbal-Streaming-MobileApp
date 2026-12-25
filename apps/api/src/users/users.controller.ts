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
import { SupabaseRepositoryService } from '../database/supabase-repository.service';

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
    'support',
    'customer',
    'user',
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
    private readonly repo: SupabaseRepositoryService,
    private readonly authService: AuthService,
    private readonly audit: AuditService
  ) {}

  @Get('users/me')
  async getCurrentUser(@Req() req: RequestWithUser) {
    const profile = await this.repo.findProfileById(req.user!.id);
    if (!profile) {
      throw new NotFoundException('User profile not found.');
    }
    return this.authService.sanitizeProfile(profile);
  }

  @Patch('users/me')
  async updateCurrentUser(
    @Body() dto: UpdateSelfProfileDto,
    @Req() req: RequestWithUser
  ) {
    const updated = await this.repo.updateProfile(req.user!.id, {
      ...(dto.fullName ? { fullName: dto.fullName.trim() } : {}),
      ...(dto.languageCode ? { languageCode: dto.languageCode } : {}),
    });
    if (!updated) throw new NotFoundException('User profile not found.');
    return this.authService.sanitizeProfile(updated);
  }

  @Get('users/me/downloads')
  async getCurrentUserDownloads(@Req() req: RequestWithUser) {
    const [items, { plan }] = await Promise.all([
      this.repo.listDownloads(req.user!.id),
      this.repo.getActiveSubscription(req.user!.id),
    ]);
    return {
      total: items.length,
      quotaLimit: plan.maxOfflineDownloads,
      items,
    };
  }

  @Delete('users/me/downloads/:id')
  async deleteMyDownload(@Param('id') id: string, @Req() req: RequestWithUser) {
    const deleted = await this.repo.deleteDownload(req.user!.id, id);
    if (!deleted) throw new NotFoundException('Download not found for this account.');
    return { deleted: true, id };
  }

  @Get('users/me/favorites')
  async getMyFavorites(@Req() req: RequestWithUser) {
    const items = await this.repo.listFavorites(req.user!.id);
    return { total: items.length, items };
  }

  @Post('users/me/favorites/toggle')
  async toggleFavorite(@Body() dto: ToggleFavoriteDto, @Req() req: RequestWithUser) {
    const res = await this.repo.toggleFavorite(req.user!.id, dto.itemType, dto.itemId);
    return {
      saved: res.saved,
      itemType: dto.itemType,
      itemId: dto.itemId,
      ...(res.favorite ? { favorite: res.favorite } : {}),
    };
  }

  @Get('users/me/watch-history')
  async getMyWatchHistory(@Req() req: RequestWithUser) {
    const items = await this.repo.listWatchHistory(req.user!.id);
    return { total: items.length, items };
  }

  @Post('users/me/watch-history')
  async upsertWatchHistory(
    @Body() dto: UpsertWatchHistoryDto,
    @Req() req: RequestWithUser
  ) {
    return this.repo.upsertWatchHistory(req.user!.id, dto);
  }

  @Get('users/me/notifications')
  async getMyNotifications(@Req() req: RequestWithUser) {
    const items = await this.repo.listNotifications(req.user!.id);
    return { total: items.length, items };
  }

  @Public()
  @Get('plans')
  async listSubscriptionPlans() {
    const items = await this.repo.listSubscriptionPlans(true);
    return { total: items.length, items };
  }

  @Roles('super_admin', 'admin')
  @Patch('admin/plans/:code')
  async updatePlan(
    @Param('code') code: string,
    @Body() dto: UpdatePlanDto,
    @Req() req: RequestWithUser
  ) {
    const cleanPatch = Object.fromEntries(
      Object.entries(dto).filter(([, v]) => v !== undefined)
    );
    const plan = await this.repo.updatePlan(code, cleanPatch);
    if (!plan) throw new NotFoundException(`Plan "${code}" not found.`);

    await this.audit.log({
      actor: req.user,
      action: 'admin.plans.update',
      resourceType: 'subscription_plan',
      resourceId: code,
      metadata: cleanPatch,
      ipAddress: req.ip ?? null,
    });
    return plan;
  }

  @Roles('super_admin', 'admin', 'support_agent', 'support', 'moderator')
  @Get('admin/users')
  async listUsers(@Query('search') search?: string) {
    const profiles = await this.repo.listProfiles(search);
    const items = await Promise.all(
      profiles.map((p) => this.authService.sanitizeProfile(p))
    );
    return { total: items.length, items };
  }

  @Roles('super_admin', 'admin', 'support_agent', 'support', 'moderator')
  @Patch('admin/users/:id/status')
  async updateUserStatus(
    @Param('id') id: string,
    @Body() dto: UpdateUserStatusDto,
    @Req() req: RequestWithUser
  ) {
    const updated = await this.repo.updateProfile(id, {
      accountStatus: dto.accountStatus,
    });
    if (!updated) throw new NotFoundException(`User "${id}" not found.`);

    await this.audit.log({
      actor: req.user,
      action: 'admin.users.status_update',
      resourceType: 'profile',
      resourceId: updated.id,
      metadata: { accountStatus: dto.accountStatus },
      ipAddress: req.ip ?? null,
    });

    return this.authService.sanitizeProfile(updated);
  }

  @Roles('super_admin')
  @Patch('admin/users/:id/role')
  async updateUserRole(
    @Param('id') id: string,
    @Body() dto: UpdateUserRoleDto,
    @Req() req: RequestWithUser
  ) {
    const updated = await this.repo.updateProfile(id, { roleSlug: dto.role });
    if (!updated) throw new NotFoundException(`User "${id}" not found.`);

    await this.audit.log({
      actor: req.user,
      action: 'admin.users.role_update',
      resourceType: 'profile',
      resourceId: updated.id,
      metadata: { role: dto.role },
      ipAddress: req.ip ?? null,
    });

    return this.authService.sanitizeProfile(updated);
  }

  @Roles('super_admin', 'admin', 'support_agent', 'support')
  @Post('admin/notifications/broadcast')
  async sendBroadcast(
    @Body() dto: BroadcastNotificationDto,
    @Req() req: RequestWithUser
  ) {
    const item = await this.repo.createBroadcastNotification({
      category: dto.category,
      title: dto.title.trim(),
      body: dto.body.trim(),
      targetRoute: dto.targetRoute,
    });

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

  @Roles('super_admin', 'admin', 'support_agent', 'support', 'moderator')
  @Get('admin/audit-logs')
  async getAuditLogs(@Query('limit') limit = '50') {
    const items = await this.audit.list(Number(limit) || 50);
    return { total: items.length, items };
  }

  @Roles('super_admin', 'admin', 'content_manager', 'channel_ops')
  @Get('admin/analytics')
  async getAnalytics() {
    return this.repo.getAnalytics();
  }
}
