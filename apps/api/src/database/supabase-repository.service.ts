import { Injectable, Logger } from '@nestjs/common';
import {
  AuditLogRecord,
  ChannelProviderRecord,
  ChannelRecord,
  DeviceRecord,
  DownloadRecord,
  EpisodeRecord,
  FavoriteRecord,
  MediaAssetRecord,
  MovieRecord,
  NotificationRecord,
  PaymentEventRecord,
  PaymentRecord,
  PaymentSettingsRecord,
  PaymentStatus,
  PlaybackEntitlementRecord,
  ProfileRecord,
  RoleSlug,
  SeriesRecord,
  SportsMatchRecord,
  SubscriptionPlanRecord,
  SubscriptionRecord,
  WatchHistoryRecord,
} from '../common/types';
import { SupabaseService } from './supabase.service';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const DEFAULT_SAMPLE_STREAM =
  'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4';

export interface OtpLogRecord {
  id: string;
  profileId: string | null;
  phoneNumber: string;
  purpose: 'phone_verification' | 'password_reset';
  otpHash: string;
  otpSalt: string;
  attempts: number;
  maxAttempts: number;
  expiresAt: string;
  usedAt: string | null;
  createdAt: string;
}

export interface PlaylistSourceRecord {
  id: string;
  name: string;
  sourceLabel: string;
  playlistUrl: string | null;
  sourceKind: 'GITHUB_TEST' | 'LICENSED_PROVIDER' | 'MANUAL_UPLOAD';
  licenseType: 'TEST_CHANNEL' | 'LICENSED_CHANNEL';
  isActive: boolean;
  channelCount: number;
  lastImportedAt: string | null;
  createdAt: string;
}

@Injectable()
export class SupabaseRepositoryService {
  private readonly logger = new Logger(SupabaseRepositoryService.name);
  private roleIdBySlug = new Map<string, string>();
  private roleSlugById = new Map<string, RoleSlug>();
  private channelCategoryIdByName = new Map<string, string>();
  private channelCategoryNameById = new Map<string, string>();
  private movieCategoryIdByName = new Map<string, string>();

  constructor(private readonly supabase: SupabaseService) {}

  isUuid(value: string): boolean {
    return UUID_REGEX.test(value);
  }

  private get db() {
    return this.supabase.getRequiredClient();
  }

  private async ensureLookups() {
    if (this.roleIdBySlug.size === 0) {
      const { data } = await this.db.from('roles').select('id,slug');
      for (const r of data ?? []) {
        this.roleIdBySlug.set(r.slug, r.id);
        this.roleSlugById.set(r.id, r.slug as RoleSlug);
      }
    }
    if (this.channelCategoryIdByName.size === 0) {
      const { data } = await this.db.from('channel_categories').select('id,slug,name');
      for (const c of data ?? []) {
        this.channelCategoryIdByName.set(String(c.name).toLowerCase(), c.id);
        this.channelCategoryNameById.set(c.id, c.name);
      }
    }
    if (this.movieCategoryIdByName.size === 0) {
      const { data } = await this.db.from('movie_categories').select('id,slug,name');
      for (const c of data ?? []) {
        this.movieCategoryIdByName.set(String(c.name).toLowerCase(), c.id);
      }
    }
  }

  async resolveRoleId(slug: RoleSlug): Promise<string> {
    await this.ensureLookups();
    const direct = this.roleIdBySlug.get(slug);
    if (direct) return direct;
    if (slug === 'user') return this.roleIdBySlug.get('customer') ?? '';
    if (slug === 'support') return this.roleIdBySlug.get('support_agent') ?? '';
    return this.roleIdBySlug.get('customer') ?? '';
  }

  private mapProfileRow(row: any, metaPhone?: string | null, metaPhoneVerified?: boolean): ProfileRecord {
    const roleSlug =
      (row.roles?.slug as RoleSlug | undefined) ??
      this.roleSlugById.get(row.role_id) ??
      'customer';
    return {
      id: row.id,
      authUserId: row.auth_user_id ?? null,
      roleSlug,
      fullName: row.full_name,
      username: row.username,
      email: row.email,
      phoneNumber: row.phone_number ?? metaPhone ?? null,
      phoneVerified:
        typeof row.phone_verified === 'boolean'
          ? row.phone_verified
          : Boolean(metaPhoneVerified ?? row.email_verified),
      passwordHash: row.password_hash ?? '',
      avatarUrl: row.avatar_url ?? '/images/avatar-default.jpg',
      countryCode: row.country_code ?? 'SO',
      languageCode: row.language_code ?? 'en',
      accountStatus: row.account_status === 'suspended' ? 'suspended' : 'active',
      emailVerified: Boolean(row.email_verified),
      lastLoginAt: row.last_login_at ?? null,
      createdAt: row.created_at,
    };
  }

  private async enrichProfileWithAuthMetadata(profile: ProfileRecord): Promise<ProfileRecord> {
    if (this.supabase.capabilities.profilesHasPhone || !profile.authUserId) {
      return profile;
    }
    try {
      const { data } = await this.db.auth.admin.getUserById(profile.authUserId);
      const meta = data?.user?.user_metadata ?? {};
      return {
        ...profile,
        phoneNumber: (meta.phone_number as string) ?? profile.phoneNumber ?? null,
        phoneVerified:
          typeof meta.phone_verified === 'boolean'
            ? Boolean(meta.phone_verified)
            : Boolean(profile.phoneVerified),
      };
    } catch {
      return profile;
    }
  }

  // ---------------------------------------------------------------------------
  // PROFILES & ROLES
  // ---------------------------------------------------------------------------

  async findProfileById(id: string): Promise<ProfileRecord | null> {
    if (!this.isUuid(id)) return null;
    await this.ensureLookups();
    const { data, error } = await this.db
      .from('profiles')
      .select('*, roles(slug)')
      .eq('id', id)
      .maybeSingle();
    if (error || !data) return null;
    return this.enrichProfileWithAuthMetadata(this.mapProfileRow(data));
  }

  async findProfileByAuthUserId(authUserId: string): Promise<ProfileRecord | null> {
    if (!this.isUuid(authUserId)) return null;
    await this.ensureLookups();
    const { data, error } = await this.db
      .from('profiles')
      .select('*, roles(slug)')
      .eq('auth_user_id', authUserId)
      .maybeSingle();
    if (error || !data) return null;
    return this.enrichProfileWithAuthMetadata(this.mapProfileRow(data));
  }

  async findProfileByEmail(email: string): Promise<ProfileRecord | null> {
    await this.ensureLookups();
    const { data, error } = await this.db
      .from('profiles')
      .select('*, roles(slug)')
      .ilike('email', email.trim())
      .maybeSingle();
    if (error || !data) return null;
    return this.enrichProfileWithAuthMetadata(this.mapProfileRow(data));
  }

  async findProfileByPhone(phoneE164: string): Promise<ProfileRecord | null> {
    await this.ensureLookups();
    const normalized = phoneE164.trim();

    if (this.supabase.capabilities.profilesHasPhone) {
      const { data } = await this.db
        .from('profiles')
        .select('*, roles(slug)')
        .eq('phone_number', normalized)
        .maybeSingle();
      if (data) return this.mapProfileRow(data);
    }

    // Fallback when migration 0004 has not yet added profiles.phone_number:
    // search Supabase Auth user_metadata.phone_number
    const { data: listed } = await this.db.auth.admin.listUsers({ page: 1, perPage: 500 });
    const matchedAuthUser = listed?.users?.find(
      (u) =>
        u.user_metadata?.phone_number === normalized ||
        u.phone === normalized ||
        (u.phone && `+${u.phone.replace(/^\+/, '')}` === normalized)
    );
    if (!matchedAuthUser) return null;
    return this.findProfileByAuthUserId(matchedAuthUser.id);
  }

  async listProfiles(search?: string): Promise<ProfileRecord[]> {
    await this.ensureLookups();
    let query = this.db
      .from('profiles')
      .select('*, roles(slug)')
      .order('created_at', { ascending: false })
      .limit(200);

    if (search?.trim()) {
      const q = search.trim();
      query = query.or(`full_name.ilike.%${q}%,email.ilike.%${q}%,username.ilike.%${q}%`);
    }

    const { data, error } = await query;
    if (error) {
      this.logger.error(`listProfiles failed: ${error.message}`);
      return [];
    }

    // Batch-enrich phone metadata if 0004 columns aren't applied yet
    const authMetaMap = new Map<string, { phone?: string; verified?: boolean }>();
    if (!this.supabase.capabilities.profilesHasPhone) {
      const { data: listed } = await this.db.auth.admin.listUsers({ page: 1, perPage: 500 });
      for (const u of listed?.users ?? []) {
        authMetaMap.set(u.id, {
          phone: u.user_metadata?.phone_number as string | undefined,
          verified: Boolean(u.user_metadata?.phone_verified),
        });
      }
    }

    return (data ?? []).map((row: any) => {
      const meta = row.auth_user_id ? authMetaMap.get(row.auth_user_id) : undefined;
      return this.mapProfileRow(row, meta?.phone ?? null, meta?.verified);
    });
  }

  async createProfile(input: {
    authUserId: string;
    roleSlug: RoleSlug;
    fullName: string;
    username: string;
    email: string;
    phoneNumber: string | null;
    phoneVerified: boolean;
    countryCode: string;
    languageCode?: string;
    emailVerified?: boolean;
  }): Promise<ProfileRecord> {
    const roleId = await this.resolveRoleId(input.roleSlug);
    const payload: Record<string, unknown> = {
      auth_user_id: input.authUserId,
      role_id: roleId,
      full_name: input.fullName,
      username: input.username,
      email: input.email.toLowerCase(),
      avatar_url: '/images/avatar-default.jpg',
      country_code: input.countryCode.toUpperCase(),
      language_code: input.languageCode ?? 'en',
      account_status: 'active',
      email_verified: input.emailVerified ?? false,
    };
    if (this.supabase.capabilities.profilesHasPhone) {
      payload.phone_number = input.phoneNumber;
      payload.phone_verified = input.phoneVerified;
    }

    const { data, error } = await this.db
      .from('profiles')
      .insert(payload)
      .select('*, roles(slug)')
      .single();
    if (error) throw new Error(`Failed creating profile in Supabase: ${error.message}`);
    return this.mapProfileRow(data, input.phoneNumber, input.phoneVerified);
  }

  async updateProfile(
    profileId: string,
    patch: {
      fullName?: string;
      languageCode?: string;
      countryCode?: string;
      accountStatus?: 'active' | 'suspended';
      roleSlug?: RoleSlug;
      phoneNumber?: string;
      phoneVerified?: boolean;
      lastLoginAt?: string;
    }
  ): Promise<ProfileRecord | null> {
    const existing = await this.findProfileById(profileId);
    if (!existing) return null;

    const updateRow: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (patch.fullName !== undefined) updateRow.full_name = patch.fullName;
    if (patch.languageCode !== undefined) updateRow.language_code = patch.languageCode;
    if (patch.countryCode !== undefined) updateRow.country_code = patch.countryCode;
    if (patch.accountStatus !== undefined) updateRow.account_status = patch.accountStatus;
    if (patch.roleSlug !== undefined) {
      updateRow.role_id = await this.resolveRoleId(patch.roleSlug);
    }
    if (this.supabase.capabilities.profilesHasPhone) {
      if (patch.phoneNumber !== undefined) updateRow.phone_number = patch.phoneNumber;
      if (patch.phoneVerified !== undefined) updateRow.phone_verified = patch.phoneVerified;
      if (patch.lastLoginAt !== undefined) updateRow.last_login_at = patch.lastLoginAt;
    }

    // Mirror phone_number / phone_verified into Supabase Auth user_metadata so both stay in sync
    if (
      existing.authUserId &&
      (patch.phoneNumber !== undefined || patch.phoneVerified !== undefined || patch.fullName !== undefined)
    ) {
      const { data: authData } = await this.db.auth.admin.getUserById(existing.authUserId);
      const currentMeta = authData?.user?.user_metadata ?? {};
      await this.db.auth.admin.updateUserById(existing.authUserId, {
        user_metadata: {
          ...currentMeta,
          ...(patch.fullName !== undefined ? { full_name: patch.fullName } : {}),
          ...(patch.phoneNumber !== undefined ? { phone_number: patch.phoneNumber } : {}),
          ...(patch.phoneVerified !== undefined ? { phone_verified: patch.phoneVerified } : {}),
        },
      });
    }

    const { data, error } = await this.db
      .from('profiles')
      .update(updateRow)
      .eq('id', profileId)
      .select('*, roles(slug)')
      .single();
    if (error) throw new Error(`Failed updating profile: ${error.message}`);
    return this.enrichProfileWithAuthMetadata(this.mapProfileRow(data));
  }

  // ---------------------------------------------------------------------------
  // SUBSCRIPTION PLANS & SUBSCRIPTIONS
  // ---------------------------------------------------------------------------

  private mapPlanRow(row: any): SubscriptionPlanRecord {
    return {
      id: row.id,
      code: row.code,
      name: row.name,
      description: row.description ?? '',
      priceCents: Number(row.price_cents ?? 0),
      currency: row.currency ?? 'USD',
      durationDays: row.duration_days !== null ? Number(row.duration_days) : null,
      maxOfflineDownloads: Number(row.max_offline_downloads ?? 3),
      maxConcurrentDevices: Number(row.max_concurrent_devices ?? 1),
      features: Array.isArray(row.features) ? row.features : [],
      isActive: Boolean(row.is_active),
    };
  }

  async listSubscriptionPlans(activeOnly = false): Promise<SubscriptionPlanRecord[]> {
    let q = this.db.from('subscription_plans').select('*').order('price_cents', { ascending: true });
    if (activeOnly) q = q.eq('is_active', true);
    const { data, error } = await q;
    if (error) {
      this.logger.error(`listSubscriptionPlans failed: ${error.message}`);
      return [];
    }
    return (data ?? []).map((r: any) => this.mapPlanRow(r));
  }

  async getPlanByCode(code: string): Promise<SubscriptionPlanRecord | null> {
    const { data } = await this.db
      .from('subscription_plans')
      .select('*')
      .eq('code', code)
      .maybeSingle();
    return data ? this.mapPlanRow(data) : null;
  }

  async updatePlan(
    code: string,
    patch: Partial<{
      priceCents: number;
      maxOfflineDownloads: number;
      maxConcurrentDevices: number;
      isActive: boolean;
    }>
  ): Promise<SubscriptionPlanRecord | null> {
    const updateRow: Record<string, unknown> = {};
    if (patch.priceCents !== undefined) updateRow.price_cents = patch.priceCents;
    if (patch.maxOfflineDownloads !== undefined)
      updateRow.max_offline_downloads = patch.maxOfflineDownloads;
    if (patch.maxConcurrentDevices !== undefined)
      updateRow.max_concurrent_devices = patch.maxConcurrentDevices;
    if (patch.isActive !== undefined) updateRow.is_active = patch.isActive;

    const { data, error } = await this.db
      .from('subscription_plans')
      .update(updateRow)
      .eq('code', code)
      .select('*')
      .maybeSingle();
    if (error) throw new Error(`Failed updating plan: ${error.message}`);
    void this.syncPublicEvcCheckoutToStorage();
    return data ? this.mapPlanRow(data) : null;
  }

  async getActiveSubscription(profileId: string): Promise<{
    subscription: SubscriptionRecord;
    plan: SubscriptionPlanRecord;
    isPremiumActive: boolean;
  }> {
    const plans = await this.listSubscriptionPlans();
    const freePlan =
      plans.find((p) => p.code === 'free') ?? {
        id: 'free',
        code: 'free' as const,
        name: 'Free Tier',
        description: 'Free TV channels and admin-uploaded FREE movies.',
        priceCents: 0,
        currency: 'USD',
        durationDays: null,
        maxOfflineDownloads: 3,
        maxConcurrentDevices: 1,
        features: ['Free Live TV', 'Free Movies'],
        isActive: true,
      };

    const { data: subs } = await this.db
      .from('subscriptions')
      .select('*, subscription_plans(*)')
      .eq('profile_id', profileId)
      .order('created_at', { ascending: false })
      .limit(5);

    const activeRow = (subs ?? []).find(
      (s: any) =>
        s.status === 'active' &&
        (!s.expires_at || Date.parse(s.expires_at) > Date.now())
    );
    const chosen = activeRow ?? subs?.[0];

    if (!chosen) {
      return {
        subscription: {
          id: `free_${profileId}`,
          profileId,
          planCode: 'free',
          status: 'free',
          startedAt: new Date().toISOString(),
          expiresAt: null,
          autoRenew: false,
        },
        plan: freePlan,
        isPremiumActive: false,
      };
    }

    const plan = chosen.subscription_plans
      ? this.mapPlanRow(chosen.subscription_plans)
      : plans.find((p) => p.id === chosen.plan_id) ?? freePlan;

    const expired = Boolean(chosen.expires_at && Date.parse(chosen.expires_at) <= Date.now());
    const effectiveStatus: SubscriptionRecord['status'] = expired
      ? 'expired'
      : chosen.status === 'active' || chosen.status === 'free' || chosen.status === 'cancelled'
        ? chosen.status
        : 'expired';

    const subscription: SubscriptionRecord = {
      id: chosen.id,
      profileId: chosen.profile_id,
      planCode: plan.code,
      status: effectiveStatus,
      startedAt: chosen.started_at,
      expiresAt: chosen.expires_at,
      autoRenew: Boolean(chosen.auto_renew),
    };

    const isPremiumActive = plan.code !== 'free' && effectiveStatus === 'active';
    return { subscription, plan, isPremiumActive };
  }

  async upsertActiveSubscription(
    profileId: string,
    planCode: 'free' | 'weekly' | 'monthly' | 'yearly',
    expiresAt: string | null
  ): Promise<SubscriptionRecord> {
    const plan = await this.getPlanByCode(planCode);
    if (!plan) throw new Error(`Plan "${planCode}" not found in Supabase.`);

    const status = planCode === 'free' ? 'free' : 'active';
    const nowIso = new Date().toISOString();

    const { data: existing } = await this.db
      .from('subscriptions')
      .select('id')
      .eq('profile_id', profileId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (existing) {
      const { data, error } = await this.db
        .from('subscriptions')
        .update({
          plan_id: plan.id,
          status,
          started_at: nowIso,
          expires_at: expiresAt,
          auto_renew: planCode !== 'free',
          updated_at: nowIso,
        })
        .eq('id', existing.id)
        .select('*')
        .single();
      if (error) throw new Error(`Failed updating subscription: ${error.message}`);
      return {
        id: data.id,
        profileId: data.profile_id,
        planCode,
        status,
        startedAt: data.started_at,
        expiresAt: data.expires_at,
        autoRenew: Boolean(data.auto_renew),
      };
    }

    const { data, error } = await this.db
      .from('subscriptions')
      .insert({
        profile_id: profileId,
        plan_id: plan.id,
        status,
        started_at: nowIso,
        expires_at: expiresAt,
        auto_renew: planCode !== 'free',
      })
      .select('*')
      .single();
    if (error) throw new Error(`Failed inserting subscription: ${error.message}`);
    return {
      id: data.id,
      profileId: data.profile_id,
      planCode,
      status,
      startedAt: data.started_at,
      expiresAt: data.expires_at,
      autoRenew: Boolean(data.auto_renew),
    };
  }

  // ---------------------------------------------------------------------------
  // MOVIES & MEDIA ASSETS
  // ---------------------------------------------------------------------------

  private mapMovieRow(row: any): MovieRecord {
    const genres: string[] = Array.isArray(row.genres) && row.genres.length ? row.genres : ['Drama'];
    return {
      id: row.id,
      slug: row.slug,
      mediaAssetId: row.media_asset_id ?? null,
      title: row.title,
      description: row.description ?? '',
      posterUrl: row.poster_url ?? '/images/poster-mogadishu.jpg',
      backdropUrl: row.backdrop_url ?? row.poster_url ?? '/images/poster-horizon.jpg',
      trailerUrl: row.trailer_url ?? '',
      streamUrl:
        row.stream_url ||
        (typeof row.trailer_url === 'string' && row.trailer_url.startsWith('http')
          ? row.trailer_url
          : DEFAULT_SAMPLE_STREAM),
      genre: genres[0],
      genres,
      releaseYear: Number(row.release_year ?? 2026),
      durationMinutes: Number(row.duration_minutes ?? 90),
      rating: Number(row.rating ?? 4.5),
      language: row.language ?? 'Somali / English',
      subtitles: Array.isArray(row.subtitles) ? row.subtitles : ['English', 'Somali'],
      accessTier: row.access_tier === 'PREMIUM' ? 'PREMIUM' : 'FREE',
      fileSizeMb: Number(row.file_size_mb ?? 320),
      freeOnlineAllowed: Boolean(row.free_online_allowed),
      freeOfflineDownloadAllowed: Boolean(row.free_offline_download_allowed),
      premiumOnlineAllowed: Boolean(row.premium_online_allowed),
      premiumOfflineDownloadAllowed: Boolean(row.premium_offline_download_allowed),
      downloadExpirationDays:
        row.download_expiration_days !== null ? Number(row.download_expiration_days) : null,
      availableTerritories: Array.isArray(row.available_territories)
        ? row.available_territories
        : ['Global'],
      availableFrom: row.available_from ?? new Date().toISOString().slice(0, 10),
      availableUntil: row.available_until ?? undefined,
      drmProtected: Boolean(row.drm_protected),
      published: Boolean(row.is_published),
      uploadedBy: row.uploaded_by ?? '',
      viewsCount: Number(row.views_count ?? 0),
      downloadsCount: Number(row.downloads_count ?? 0),
      createdAt: row.created_at,
    };
  }

  async listMovies(opts?: {
    publishedOnly?: boolean;
    tier?: string;
    genre?: string;
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<{ items: MovieRecord[]; total: number }> {
    let q = this.db.from('movies').select('*').order('created_at', { ascending: false });
    if (opts?.publishedOnly) q = q.eq('is_published', true);
    if (opts?.tier) q = q.eq('access_tier', opts.tier.toUpperCase());

    const { data, error } = await q;
    if (error) {
      this.logger.error(`listMovies failed: ${error.message}`);
      return { items: [], total: 0 };
    }

    let mapped = (data ?? []).map((r: any) => this.mapMovieRow(r));
    if (opts?.genre) {
      const g = opts.genre.toLowerCase();
      mapped = mapped.filter((m) => m.genres.some((x) => x.toLowerCase() === g));
    }
    if (opts?.search?.trim()) {
      const s = opts.search.trim().toLowerCase();
      mapped = mapped.filter(
        (m) => m.title.toLowerCase().includes(s) || m.description.toLowerCase().includes(s)
      );
    }

    const total = mapped.length;
    if (opts?.page && opts?.limit) {
      const start = (opts.page - 1) * opts.limit;
      mapped = mapped.slice(start, start + opts.limit);
    }
    return { items: mapped, total };
  }

  async listFreeMovies(): Promise<MovieRecord[]> {
    const { data, error } = await this.db
      .from('movies')
      .select('*')
      .eq('is_published', true)
      .eq('access_tier', 'FREE')
      .eq('free_online_allowed', true)
      .order('created_at', { ascending: false });
    if (error) return [];
    return (data ?? []).map((r: any) => this.mapMovieRow(r));
  }

  async getMovieByIdOrSlug(idOrSlug: string, publishedOnly = false): Promise<MovieRecord | null> {
    let q = this.db.from('movies').select('*');
    if (this.isUuid(idOrSlug)) {
      q = q.eq('id', idOrSlug);
    } else {
      q = q.eq('slug', idOrSlug);
    }
    if (publishedOnly) q = q.eq('is_published', true);
    const { data } = await q.maybeSingle();
    return data ? this.mapMovieRow(data) : null;
  }

  async createMovie(input: Record<string, any>, uploadedById: string): Promise<MovieRecord> {
    await this.ensureLookups();
    const slug = `${String(input.title)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')}-${Date.now().toString().slice(-4)}`;
    const genre = String(input.genre ?? 'Drama');
    const genres = Array.isArray(input.genres) && input.genres.length ? input.genres : [genre];

    const row: Record<string, unknown> = {
      slug,
      category_id: this.movieCategoryIdByName.get(genre.toLowerCase()) ?? null,
      media_asset_id:
        input.mediaAssetId && this.isUuid(input.mediaAssetId) ? input.mediaAssetId : null,
      title: String(input.title).trim(),
      description: String(input.description ?? '').trim(),
      poster_url: input.posterUrl ?? '/images/poster-mogadishu.jpg',
      backdrop_url: input.backdropUrl ?? input.posterUrl ?? '/images/poster-horizon.jpg',
      trailer_url:
        input.streamUrl && !this.supabase.capabilities.moviesHasStreamUrl
          ? input.streamUrl
          : input.trailerUrl ?? '',
      genres,
      release_year: Number(input.releaseYear ?? 2026),
      duration_minutes: Number(input.durationMinutes ?? 90),
      rating: 4.5,
      language: input.language ?? 'Somali / English',
      subtitles: Array.isArray(input.subtitles) && input.subtitles.length ? input.subtitles : ['English', 'Somali'],
      access_tier: input.accessTier === 'PREMIUM' ? 'PREMIUM' : 'FREE',
      free_online_allowed: input.freeOnlineAllowed ?? input.accessTier !== 'PREMIUM',
      free_offline_download_allowed: input.freeOfflineDownloadAllowed ?? input.accessTier !== 'PREMIUM',
      premium_online_allowed: input.premiumOnlineAllowed ?? true,
      premium_offline_download_allowed: input.premiumOfflineDownloadAllowed ?? true,
      download_expiration_days: input.downloadExpirationDays ?? 30,
      available_territories:
        Array.isArray(input.availableTerritories) && input.availableTerritories.length
          ? input.availableTerritories
          : ['Global'],
      available_from: input.availableFrom ?? new Date().toISOString().slice(0, 10),
      available_until: input.availableUntil ?? null,
      drm_protected: Boolean(input.drmProtected ?? false),
      is_published: input.published ?? true,
      uploaded_by: this.isUuid(uploadedById) ? uploadedById : null,
    };

    if (this.supabase.capabilities.moviesHasStreamUrl) {
      row.stream_url = input.streamUrl ?? DEFAULT_SAMPLE_STREAM;
      row.file_size_mb = Number(input.fileSizeMb ?? 240);
      row.age_rating = input.ageRating ?? 'PG-13';
    }

    const { data, error } = await this.db.from('movies').insert(row).select('*').single();
    if (error) throw new Error(`Failed creating movie in Supabase: ${error.message}`);

    if (row.media_asset_id) {
      await this.db
        .from('media_assets')
        .update({ owner_id: data.id, updated_at: new Date().toISOString() })
        .eq('id', row.media_asset_id);
    }

    return this.mapMovieRow(data);
  }

  async updateMovie(id: string, dto: Record<string, any>): Promise<MovieRecord | null> {
    const existing = await this.getMovieByIdOrSlug(id, false);
    if (!existing) return null;

    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (dto.title !== undefined) patch.title = dto.title;
    if (dto.description !== undefined) patch.description = dto.description;
    if (dto.posterUrl !== undefined) patch.poster_url = dto.posterUrl;
    if (dto.backdropUrl !== undefined) patch.backdrop_url = dto.backdropUrl;
    if (dto.trailerUrl !== undefined) patch.trailer_url = dto.trailerUrl;
    if (dto.streamUrl !== undefined) {
      if (this.supabase.capabilities.moviesHasStreamUrl) {
        patch.stream_url = dto.streamUrl;
      } else {
        patch.trailer_url = dto.streamUrl;
      }
    }
    if (dto.genres !== undefined) patch.genres = dto.genres;
    if (dto.genre !== undefined && dto.genres === undefined) patch.genres = [dto.genre];
    if (dto.releaseYear !== undefined) patch.release_year = dto.releaseYear;
    if (dto.durationMinutes !== undefined) patch.duration_minutes = dto.durationMinutes;
    if (dto.language !== undefined) patch.language = dto.language;
    if (dto.subtitles !== undefined) patch.subtitles = dto.subtitles;
    if (dto.accessTier !== undefined) patch.access_tier = dto.accessTier;
    if (dto.freeOnlineAllowed !== undefined) patch.free_online_allowed = dto.freeOnlineAllowed;
    if (dto.freeOfflineDownloadAllowed !== undefined)
      patch.free_offline_download_allowed = dto.freeOfflineDownloadAllowed;
    if (dto.premiumOnlineAllowed !== undefined)
      patch.premium_online_allowed = dto.premiumOnlineAllowed;
    if (dto.premiumOfflineDownloadAllowed !== undefined)
      patch.premium_offline_download_allowed = dto.premiumOfflineDownloadAllowed;
    if (dto.downloadExpirationDays !== undefined)
      patch.download_expiration_days = dto.downloadExpirationDays;
    if (dto.availableTerritories !== undefined)
      patch.available_territories = dto.availableTerritories;
    if (dto.availableFrom !== undefined) patch.available_from = dto.availableFrom;
    if (dto.availableUntil !== undefined) patch.available_until = dto.availableUntil;
    if (dto.drmProtected !== undefined) patch.drm_protected = dto.drmProtected;
    if (dto.published !== undefined) patch.is_published = dto.published;
    if (this.supabase.capabilities.moviesHasStreamUrl) {
      if (dto.streamUrl !== undefined) patch.stream_url = dto.streamUrl;
      if (dto.fileSizeMb !== undefined) patch.file_size_mb = dto.fileSizeMb;
    }

    const { data, error } = await this.db
      .from('movies')
      .update(patch)
      .eq('id', existing.id)
      .select('*')
      .single();
    if (error) throw new Error(`Failed updating movie: ${error.message}`);
    return this.mapMovieRow(data);
  }

  async deleteMovie(id: string): Promise<MovieRecord | null> {
    const existing = await this.getMovieByIdOrSlug(id, false);
    if (!existing) return null;
    const { error } = await this.db.from('movies').delete().eq('id', existing.id);
    if (error) throw new Error(`Failed deleting movie: ${error.message}`);
    return existing;
  }

  async incrementMovieCounter(movieId: string, field: 'views_count' | 'downloads_count') {
    const existing = await this.getMovieByIdOrSlug(movieId, false);
    if (!existing) return;
    const nextVal = field === 'views_count' ? existing.viewsCount + 1 : existing.downloadsCount + 1;
    await this.db.from('movies').update({ [field]: nextVal }).eq('id', existing.id);
  }

  private mapMediaAssetRow(row: any): MediaAssetRecord {
    return {
      id: row.id,
      ownerType: row.owner_type,
      ownerId: row.owner_id,
      storageProvider: row.storage_provider,
      rawStorageKey: row.raw_storage_key,
      hlsManifestKey: row.hls_manifest_key,
      offlinePackageKey: row.offline_package_key,
      fileName: row.file_name,
      fileSizeMb: Number(row.file_size_mb ?? 0),
      uploadStatus: row.upload_status,
      encodingStatus: row.encoding_status,
      thumbnailStatus: row.thumbnail_status,
      playbackReady: Boolean(row.playback_ready),
      drmKeyId: row.drm_key_id,
      errorMessage: row.error_message ?? undefined,
      createdBy: row.created_by ?? '',
      createdAt: row.created_at,
    };
  }

  async createMediaAsset(input: {
    ownerType: 'movie' | 'episode' | 'trailer';
    ownerId: string | null;
    rawStorageKey: string;
    hlsManifestKey: string | null;
    offlinePackageKey: string | null;
    fileName: string;
    fileSizeMb: number;
    createdBy: string;
  }): Promise<MediaAssetRecord> {
    const { data, error } = await this.db
      .from('media_assets')
      .insert({
        owner_type: input.ownerType,
        owner_id: input.ownerId && this.isUuid(input.ownerId) ? input.ownerId : null,
        storage_provider: 's3_presigned',
        raw_storage_key: input.rawStorageKey,
        hls_manifest_key: input.hlsManifestKey,
        offline_package_key: input.offlinePackageKey,
        file_name: input.fileName,
        file_size_mb: input.fileSizeMb,
        upload_status: 'queued',
        encoding_status: 'pending',
        thumbnail_status: 'pending',
        playback_ready: false,
        created_by: this.isUuid(input.createdBy) ? input.createdBy : null,
      })
      .select('*')
      .single();
    if (error) throw new Error(`Failed creating media asset: ${error.message}`);
    return this.mapMediaAssetRow(data);
  }

  async getMediaAsset(id: string): Promise<MediaAssetRecord | null> {
    if (!this.isUuid(id)) return null;
    const { data } = await this.db.from('media_assets').select('*').eq('id', id).maybeSingle();
    return data ? this.mapMediaAssetRow(data) : null;
  }

  async updateMediaAsset(id: string, dto: Record<string, any>): Promise<MediaAssetRecord | null> {
    if (!this.isUuid(id)) return null;
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (dto.uploadStatus !== undefined) patch.upload_status = dto.uploadStatus;
    if (dto.encodingStatus !== undefined) patch.encoding_status = dto.encodingStatus;
    if (dto.thumbnailStatus !== undefined) patch.thumbnail_status = dto.thumbnailStatus;
    if (dto.playbackReady !== undefined) patch.playback_ready = dto.playbackReady;
    if (dto.errorMessage !== undefined) patch.error_message = dto.errorMessage;
    const { data, error } = await this.db
      .from('media_assets')
      .update(patch)
      .eq('id', id)
      .select('*')
      .maybeSingle();
    if (error) throw new Error(`Failed updating media asset: ${error.message}`);
    return data ? this.mapMediaAssetRow(data) : null;
  }

  // ---------------------------------------------------------------------------
  // SERIES, SEASONS & EPISODES
  // ---------------------------------------------------------------------------

  async listSeries(opts?: {
    publishedOnly?: boolean;
    tier?: string;
    genre?: string;
  }): Promise<SeriesRecord[]> {
    let q = this.db.from('series').select('*').order('created_at', { ascending: false });
    if (opts?.publishedOnly) q = q.eq('is_published', true);
    if (opts?.tier) q = q.eq('access_tier', opts.tier.toUpperCase());
    const { data: seriesRows, error } = await q;
    if (error || !seriesRows?.length) return [];

    const seriesIds = seriesRows.map((s: any) => s.id);
    const [{ data: seasonRows }, { data: epRows }] = await Promise.all([
      this.db
        .from('seasons')
        .select('*')
        .in('series_id', seriesIds)
        .order('season_number', { ascending: true }),
      this.db
        .from('episodes')
        .select('*')
        .in('series_id', seriesIds)
        .order('episode_number', { ascending: true }),
    ]);

    let result: SeriesRecord[] = seriesRows.map((s: any) => {
      const genres: string[] = Array.isArray(s.genres) && s.genres.length ? s.genres : ['Drama'];
      const sSeasons = (seasonRows ?? []).filter((sn: any) => sn.series_id === s.id);
      return {
        id: s.id,
        slug: s.slug,
        title: s.title,
        description: s.description ?? '',
        posterUrl:
          s.poster_url && s.poster_url !== '/images/poster-stadium.jpg'
            ? s.poster_url
            : '/images/poster-mogadishu.jpg',
        backdropUrl:
          (s.backdrop_url && s.backdrop_url !== '/images/poster-stadium.jpg'
            ? s.backdrop_url
            : s.poster_url && s.poster_url !== '/images/poster-stadium.jpg'
              ? s.poster_url
              : '/images/poster-horizon.jpg'),
        genre: genres[0],
        genres,
        releaseYear: Number(s.release_year ?? 2026),
        rating: Number(s.rating ?? 4.7),
        accessTier: s.access_tier === 'PREMIUM' ? 'PREMIUM' : 'FREE',
        published: Boolean(s.is_published),
        seasons: sSeasons.map((sn: any) => ({
          seasonNumber: Number(sn.season_number),
          title: sn.title,
          episodes: (epRows ?? [])
            .filter((e: any) => e.season_id === sn.id && (!opts?.publishedOnly || e.is_published))
            .map((e: any) => ({
              id: e.id,
              seriesId: e.series_id,
              seasonNumber: Number(sn.season_number),
              episodeNumber: Number(e.episode_number),
              title: e.title,
              description: e.description ?? '',
              durationMinutes: Number(e.duration_minutes ?? 45),
              thumbnailUrl:
                e.thumbnail_url && e.thumbnail_url !== '/images/poster-stadium.jpg'
                  ? e.thumbnail_url
                  : s.poster_url && s.poster_url !== '/images/poster-stadium.jpg'
                    ? s.poster_url
                    : '/images/poster-mogadishu.jpg',
              mediaAssetKey: `vod/series/${s.slug}/s${sn.season_number}e${e.episode_number}/master.m3u8`,
              streamUrl: e.stream_url ?? DEFAULT_SAMPLE_STREAM,
              published: Boolean(e.is_published),
            })),
        })),
      };
    });

    if (opts?.genre) {
      const g = opts.genre.toLowerCase();
      result = result.filter((s) => s.genres.some((x) => x.toLowerCase() === g));
    }
    return result;
  }

  async getSeriesByIdOrSlug(idOrSlug: string, publishedOnly = false): Promise<SeriesRecord | null> {
    const all = await this.listSeries({ publishedOnly });
    return all.find((s) => s.id === idOrSlug || s.slug === idOrSlug) ?? null;
  }

  async createSeries(input: {
    title: string;
    description: string;
    posterUrl?: string;
    backdropUrl?: string;
    genres?: string[];
    releaseYear?: number;
    accessTier?: 'FREE' | 'PREMIUM';
    published?: boolean;
  }): Promise<SeriesRecord> {
    const slug = `${input.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')}-${Date.now().toString().slice(-4)}`;
    const { data, error } = await this.db
      .from('series')
      .insert({
        slug,
        title: input.title.trim(),
        description: input.description.trim(),
        poster_url: input.posterUrl ?? '/images/poster-mogadishu.jpg',
        backdrop_url: input.backdropUrl ?? input.posterUrl ?? '/images/poster-horizon.jpg',
        genres: input.genres?.length ? input.genres : ['Drama'],
        release_year: input.releaseYear ?? 2026,
        rating: 4.6,
        access_tier: input.accessTier ?? 'FREE',
        is_published: input.published ?? true,
      })
      .select('*')
      .single();
    if (error) throw new Error(`Failed creating series: ${error.message}`);

    await this.db.from('seasons').insert({
      series_id: data.id,
      season_number: 1,
      title: 'Season 1',
      release_year: data.release_year,
    });

    await this.syncPublicSeriesCatalogToStorage();
    return (await this.getSeriesByIdOrSlug(data.id, false))!;
  }

  async createEpisode(
    seriesId: string,
    input: {
      seasonNumber: number;
      episodeNumber: number;
      title: string;
      description?: string;
      durationMinutes?: number;
      thumbnailUrl?: string;
      streamUrl?: string;
      published?: boolean;
    }
  ): Promise<EpisodeRecord> {
    let { data: season } = await this.db
      .from('seasons')
      .select('id')
      .eq('series_id', seriesId)
      .eq('season_number', input.seasonNumber)
      .maybeSingle();

    if (!season) {
      const { data: createdSeason, error: snErr } = await this.db
        .from('seasons')
        .insert({
          series_id: seriesId,
          season_number: input.seasonNumber,
          title: `Season ${input.seasonNumber}`,
        })
        .select('id')
        .single();
      if (snErr) throw new Error(`Failed creating season: ${snErr.message}`);
      season = createdSeason;
    }

    const row: Record<string, unknown> = {
      series_id: seriesId,
      season_id: season.id,
      episode_number: input.episodeNumber,
      title: input.title.trim(),
      description: input.description?.trim() ?? '',
      duration_minutes: input.durationMinutes ?? 45,
      thumbnail_url:
        input.thumbnailUrl && input.thumbnailUrl !== '/images/poster-stadium.jpg'
          ? input.thumbnailUrl
          : '/images/poster-mogadishu.jpg',
      is_published: input.published ?? true,
    };
    if (this.supabase.capabilities.episodesHasStreamUrl && input.streamUrl) {
      row.stream_url = input.streamUrl;
    }

    const { data, error } = await this.db.from('episodes').insert(row).select('*').single();
    if (error) throw new Error(`Failed creating episode: ${error.message}`);

    await this.syncPublicSeriesCatalogToStorage();

    return {
      id: data.id,
      seriesId: data.series_id,
      seasonNumber: input.seasonNumber,
      episodeNumber: Number(data.episode_number),
      title: data.title,
      description: data.description ?? '',
      durationMinutes: Number(data.duration_minutes ?? 45),
      thumbnailUrl: data.thumbnail_url ?? '/images/poster-mogadishu.jpg',
      mediaAssetKey: `vod/series/${seriesId}/s${input.seasonNumber}e${data.episode_number}/master.m3u8`,
      streamUrl: data.stream_url ?? input.streamUrl ?? DEFAULT_SAMPLE_STREAM,
      published: Boolean(data.is_published),
    };
  }

  async updateEpisode(
    episodeId: string,
    patch: {
      title?: string;
      description?: string;
      thumbnailUrl?: string;
      streamUrl?: string;
      published?: boolean;
    }
  ): Promise<boolean> {
    if (!this.isUuid(episodeId)) return false;
    const row: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (patch.title !== undefined) row.title = patch.title.trim();
    if (patch.description !== undefined) row.description = patch.description.trim();
    if (patch.thumbnailUrl !== undefined) row.thumbnail_url = patch.thumbnailUrl;
    if (patch.published !== undefined) row.is_published = patch.published;
    if (patch.streamUrl !== undefined && this.supabase.capabilities.episodesHasStreamUrl) {
      row.stream_url = patch.streamUrl;
    }
    const { error } = await this.db.from('episodes').update(row).eq('id', episodeId);
    if (error) throw new Error(`Failed updating episode: ${error.message}`);
    await this.syncPublicSeriesCatalogToStorage();
    return true;
  }

  async syncPublicSeriesCatalogToStorage(): Promise<void> {
    try {
      const items = await this.listSeries({ publishedOnly: true });
      const payload = Buffer.from(
        JSON.stringify({ total: items.length, items, updatedAt: new Date().toISOString() }, null, 2),
        'utf8'
      );
      await this.db.storage.from('somstream-media').upload('config/series-catalog.json', payload, {
        contentType: 'application/json',
        upsert: true,
      });
    } catch (err) {
      this.logger.warn(`syncPublicSeriesCatalogToStorage skipped: ${(err as Error).message}`);
    }
  }

  async syncPublicEvcCheckoutToStorage(): Promise<void> {
    try {
      const [settings, plans] = await Promise.all([
        this.getPaymentSettings(),
        this.listSubscriptionPlans(true),
      ]);
      const isTestMode = settings.apiIntegrationStatus !== 'live_verified';
      const payload = Buffer.from(
        JSON.stringify(
          {
            provider: 'Hormuud EVC Plus',
            isTestMode,
            modeBanner: isTestMode
              ? 'TEST MODE — Official Hormuud EVC Plus Merchant API integration pending live activation.'
              : 'LIVE MODE — Official Hormuud EVC Plus Merchant Gateway.',
            merchant: {
              businessName: settings.merchantBusinessName,
              receivingNumber: settings.merchantReceivingNumber,
              currency: settings.currency,
              status: settings.merchantStatus,
            },
            plans: plans.map((p) => ({
              code: p.code,
              name: p.name,
              priceCents: p.priceCents,
              currency: p.currency,
              durationDays: p.durationDays,
            })),
            updatedAt: new Date().toISOString(),
          },
          null,
          2
        ),
        'utf8'
      );
      await this.db.storage.from('somstream-media').upload('config/evc-checkout.json', payload, {
        contentType: 'application/json',
        upsert: true,
      });
    } catch (err) {
      this.logger.warn(`syncPublicEvcCheckoutToStorage skipped: ${(err as Error).message}`);
    }
  }

  async findEpisodeWithSeries(
    episodeId: string
  ): Promise<{ series: SeriesRecord; episode: EpisodeRecord } | null> {
    const all = await this.listSeries({ publishedOnly: false });
    for (const s of all) {
      for (const sn of s.seasons) {
        const ep = sn.episodes.find((e) => e.id === episodeId);
        if (ep) return { series: s, episode: ep };
      }
    }
    return null;
  }

  // ---------------------------------------------------------------------------
  // LIVE TV CHANNELS, PROVIDERS & PLAYLISTS
  // ---------------------------------------------------------------------------

  private mapChannelRow(row: any): ChannelRecord {
    const catName =
      row.channel_categories?.name ??
      this.channelCategoryNameById.get(row.category_id) ??
      row.group_title ??
      'Entertainment';
    const validCat = ['Sports', 'News', 'Entertainment', 'Kids', 'Documentary'].includes(catName)
      ? (catName as ChannelRecord['category'])
      : 'Entertainment';
    const sourceType =
      row.source_type === 'IPTV_ORG_DEV' ? 'IPTV_ORG_DEV' : 'LICENSED_PROVIDER';
    const licenseType: 'TEST_CHANNEL' | 'LICENSED_CHANNEL' =
      row.license_type === 'LICENSED_CHANNEL' ||
      (!row.license_type && sourceType === 'LICENSED_PROVIDER')
        ? 'LICENSED_CHANNEL'
        : 'TEST_CHANNEL';

    return {
      id: row.id,
      slug: row.slug,
      providerId: row.provider_id ?? '',
      category: validCat,
      name: row.name,
      shortCode: row.short_code ?? 'TV',
      logoUrl: row.logo_url ?? undefined,
      brandColor: row.brand_color ?? '#7C3AED',
      secondaryColor: row.secondary_color ?? '#2563EB',
      country: row.country_code ?? 'Somalia',
      language: row.language ?? 'Somali',
      groupTitle: row.group_title ?? validCat,
      accessTier: row.access_tier === 'PREMIUM' ? 'PREMIUM' : 'FREE',
      availableTerritories: Array.isArray(row.available_territories)
        ? row.available_territories
        : ['Global'],
      upstreamChannelKey: row.upstream_channel_key ?? `live/${row.slug}/master.m3u8`,
      streamUrl: row.stream_url ?? undefined,
      sourceType,
      licenseType,
      playlistId: row.playlist_id ?? null,
      channelStatus: (row.channel_status ?? 'UNTESTED') as ChannelRecord['channelStatus'],
      enabled: Boolean(row.is_enabled),
      isPublished: typeof row.is_published === 'boolean' ? row.is_published : Boolean(row.is_enabled),
      isLive: Boolean(row.is_live),
      streamHealth: (row.stream_health ?? 'healthy') as ChannelRecord['streamHealth'],
      lastHttpStatus: row.last_http_status ?? null,
      lastValidationError: row.last_validation_error ?? null,
      lastTestedAt: row.last_tested_at ?? null,
      bitrateKbps: Number(row.bitrate_kbps ?? 4800),
      viewerCount: Number(row.viewer_count ?? 0),
      currentProgram: `${row.name} — Live Broadcast`,
      epg: [],
    };
  }

  async listChannels(opts?: {
    publicOnly?: boolean;
    category?: string;
    country?: string;
    language?: string;
    search?: string;
    sourceType?: string;
    licenseType?: string;
    playlistId?: string;
  }): Promise<ChannelRecord[]> {
    await this.ensureLookups();
    let q = this.db
      .from('channels')
      .select('*, channel_categories(name)')
      .order('created_at', { ascending: false });

    if (opts?.publicOnly) {
      q = q.eq('is_enabled', true).eq('channel_status', 'ACTIVE');
    }

    const { data, error } = await q;
    if (error) {
      this.logger.error(`listChannels failed: ${error.message}`);
      return [];
    }

    let items = (data ?? []).map((r: any) => this.mapChannelRow(r));
    if (opts?.category) {
      const c = opts.category.toLowerCase();
      items = items.filter((ch) => ch.category.toLowerCase() === c);
    }
    if (opts?.country) {
      const c = opts.country.toLowerCase();
      items = items.filter((ch) => ch.country.toLowerCase() === c);
    }
    if (opts?.language) {
      const l = opts.language.toLowerCase();
      items = items.filter((ch) => ch.language.toLowerCase() === l);
    }
    if (opts?.sourceType) {
      items = items.filter((ch) => ch.sourceType === opts.sourceType);
    }
    if (opts?.licenseType) {
      items = items.filter((ch) => ch.licenseType === opts.licenseType);
    }
    if (opts?.playlistId) {
      items = items.filter((ch) => ch.playlistId === opts.playlistId);
    }
    if (opts?.search?.trim()) {
      const s = opts.search.trim().toLowerCase();
      items = items.filter(
        (ch) =>
          ch.name.toLowerCase().includes(s) ||
          ch.country.toLowerCase().includes(s) ||
          ch.language.toLowerCase().includes(s) ||
          ch.category.toLowerCase().includes(s)
      );
    }
    return items;
  }

  async getChannelByIdOrSlug(idOrSlug: string, publicOnly = false): Promise<ChannelRecord | null> {
    await this.ensureLookups();
    let q = this.db.from('channels').select('*, channel_categories(name)');
    if (this.isUuid(idOrSlug)) {
      q = q.eq('id', idOrSlug);
    } else {
      q = q.eq('slug', idOrSlug);
    }
    if (publicOnly) {
      q = q.eq('is_enabled', true).eq('channel_status', 'ACTIVE');
    }
    const { data } = await q.maybeSingle();
    if (!data) return null;

    const channel = this.mapChannelRow(data);
    const { data: epgRows } = await this.db
      .from('channel_programs')
      .select('*')
      .eq('channel_id', channel.id)
      .order('starts_at', { ascending: true });
    channel.epg = (epgRows ?? []).map((p: any) => ({
      id: p.id,
      channelId: p.channel_id,
      title: p.title,
      description: p.description ?? '',
      startTime: p.starts_at,
      endTime: p.ends_at,
      isLiveNow: Boolean(p.is_live_now),
    }));
    const liveProg = channel.epg.find((p) => p.isLiveNow);
    if (liveProg) channel.currentProgram = liveProg.title;
    return channel;
  }

  async createChannel(input: {
    name: string;
    category: string;
    country: string;
    language?: string;
    groupTitle?: string;
    logoUrl?: string;
    shortCode?: string;
    accessTier?: 'FREE' | 'PREMIUM';
    providerId?: string | null;
    playlistId?: string | null;
    streamUrl?: string;
    upstreamChannelKey?: string;
    sourceType?: 'LICENSED_PROVIDER' | 'IPTV_ORG_DEV';
    licenseType?: 'TEST_CHANNEL' | 'LICENSED_CHANNEL';
    channelStatus?: ChannelRecord['channelStatus'];
    enabled?: boolean;
    brandColor?: string;
  }): Promise<ChannelRecord> {
    await this.ensureLookups();
    const slug = `${input.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')}-${Date.now().toString().slice(-4)}${Math.floor(Math.random() * 90 + 10)}`;

    const catId =
      this.channelCategoryIdByName.get(input.category.toLowerCase()) ??
      this.channelCategoryIdByName.get('entertainment') ??
      null;

    const enabled = input.enabled ?? false;
    const status = input.channelStatus ?? (enabled ? 'ACTIVE' : 'UNTESTED');
    const sourceType = input.sourceType ?? 'IPTV_ORG_DEV';
    const licenseType =
      input.licenseType ??
      (sourceType === 'LICENSED_PROVIDER' ? 'LICENSED_CHANNEL' : 'TEST_CHANNEL');

    const row: Record<string, unknown> = {
      slug,
      provider_id: input.providerId && this.isUuid(input.providerId) ? input.providerId : null,
      category_id: catId,
      name: input.name.trim(),
      short_code:
        input.shortCode?.toUpperCase() ||
        input.name
          .split(/\s+/)
          .map((w) => w[0])
          .join('')
          .slice(0, 4)
          .toUpperCase() ||
        'TV',
      logo_url: input.logoUrl ?? null,
      brand_color: input.brandColor ?? '#7C3AED',
      secondary_color: '#2563EB',
      country_code: input.country.trim() || 'International',
      language: input.language?.trim() || 'International',
      group_title: input.groupTitle || input.category,
      access_tier: input.accessTier ?? 'FREE',
      available_territories: ['Global'],
      upstream_channel_key: input.upstreamChannelKey ?? `live/${slug}/master.m3u8`,
      stream_url: input.streamUrl ?? null,
      source_type: sourceType,
      channel_status: status,
      is_enabled: enabled,
      is_live: enabled,
      stream_health: enabled ? 'healthy' : 'offline',
      bitrate_kbps: enabled ? 4800 : 0,
      viewer_count: 0,
    };

    if (this.supabase.capabilities.channelsHasLicenseType) {
      row.license_type = licenseType;
      row.is_published = enabled;
      if (input.playlistId && this.isUuid(input.playlistId)) {
        row.playlist_id = input.playlistId;
      }
    }

    const { data, error } = await this.db
      .from('channels')
      .insert(row)
      .select('*, channel_categories(name)')
      .single();
    if (error) throw new Error(`Failed creating channel in Supabase: ${error.message}`);
    return this.mapChannelRow(data);
  }

  async updateChannel(id: string, dto: Record<string, any>): Promise<ChannelRecord | null> {
    await this.ensureLookups();
    const existing = await this.getChannelByIdOrSlug(id, false);
    if (!existing) return null;

    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (dto.name !== undefined) patch.name = dto.name;
    if (dto.logoUrl !== undefined) patch.logo_url = dto.logoUrl;
    if (dto.country !== undefined) patch.country_code = dto.country;
    if (dto.language !== undefined) patch.language = dto.language;
    if (dto.streamUrl !== undefined) patch.stream_url = dto.streamUrl;
    if (dto.accessTier !== undefined) patch.access_tier = dto.accessTier;
    if (dto.availableTerritories !== undefined)
      patch.available_territories = dto.availableTerritories;
    if (dto.category !== undefined) {
      patch.category_id = this.channelCategoryIdByName.get(String(dto.category).toLowerCase()) ?? null;
      patch.group_title = dto.category;
    }
    if (dto.channelStatus !== undefined) patch.channel_status = dto.channelStatus;
    if (dto.streamHealth !== undefined) patch.stream_health = dto.streamHealth;
    if (dto.lastHttpStatus !== undefined) patch.last_http_status = dto.lastHttpStatus;
    if (dto.lastValidationError !== undefined)
      patch.last_validation_error = dto.lastValidationError;
    if (dto.lastTestedAt !== undefined) patch.last_tested_at = dto.lastTestedAt;
    if (dto.bitrateKbps !== undefined) patch.bitrate_kbps = dto.bitrateKbps;
    if (dto.sourceType !== undefined) patch.source_type = dto.sourceType;
    if (typeof dto.enabled === 'boolean') {
      patch.is_enabled = dto.enabled;
      patch.is_live = dto.enabled;
      if (dto.channelStatus === undefined) {
        patch.channel_status = dto.enabled ? 'ACTIVE' : 'OFFLINE';
      }
      if (dto.streamHealth === undefined) {
        patch.stream_health = dto.enabled ? 'healthy' : 'offline';
      }
    }
    if (this.supabase.capabilities.channelsHasLicenseType) {
      if (dto.licenseType !== undefined) patch.license_type = dto.licenseType;
      if (typeof dto.enabled === 'boolean') patch.is_published = dto.enabled;
      if (dto.playlistId !== undefined) patch.playlist_id = dto.playlistId;
    }

    const { data, error } = await this.db
      .from('channels')
      .update(patch)
      .eq('id', existing.id)
      .select('*, channel_categories(name)')
      .single();
    if (error) throw new Error(`Failed updating channel: ${error.message}`);
    return this.mapChannelRow(data);
  }

  async deleteChannel(id: string): Promise<ChannelRecord | null> {
    const existing = await this.getChannelByIdOrSlug(id, false);
    if (!existing) return null;
    const { error } = await this.db.from('channels').delete().eq('id', existing.id);
    if (error) throw new Error(`Failed deleting channel: ${error.message}`);
    return existing;
  }

  async purgeInvalidChannels(): Promise<number> {
    const { data, error } = await this.db
      .from('channels')
      .delete()
      .in('channel_status', ['OFFLINE', 'BLOCKED'])
      .select('id');
    if (error) throw new Error(`Failed purging channels: ${error.message}`);
    return data?.length ?? 0;
  }

  private mapProviderRow(row: any): ChannelProviderRecord {
    return {
      id: row.id,
      name: row.name,
      vendorType: row.vendor_type,
      endpointHost: row.endpoint_host,
      encryptedApiCredentials: row.encrypted_api_credentials ?? null,
      maskedKeyHint: row.masked_key_hint ?? 'Not configured',
      status: row.status,
      supportsEpg: Boolean(row.supports_epg),
      supportsAbr: Boolean(row.supports_abr),
      uptimePercent: Number(row.uptime_percent ?? 99.9),
      latencyMs: Number(row.latency_ms ?? 50),
      lastSyncedAt: row.last_synced_at ?? null,
    };
  }

  async listProviders(): Promise<ChannelProviderRecord[]> {
    const { data, error } = await this.db
      .from('channel_providers')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) return [];
    return (data ?? []).map((r: any) => this.mapProviderRow(r));
  }

  async getProviderById(id: string): Promise<ChannelProviderRecord | null> {
    if (!this.isUuid(id)) return null;
    const { data } = await this.db
      .from('channel_providers')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    return data ? this.mapProviderRow(data) : null;
  }

  async createProvider(input: {
    name: string;
    vendorType: string;
    endpointHost: string;
    encryptedApiCredentials: string;
    maskedKeyHint: string;
    supportsEpg?: boolean;
    supportsAbr?: boolean;
  }): Promise<ChannelProviderRecord> {
    const { data, error } = await this.db
      .from('channel_providers')
      .insert({
        name: input.name,
        vendor_type: input.vendorType,
        endpoint_host: input.endpointHost,
        encrypted_api_credentials: input.encryptedApiCredentials,
        masked_key_hint: input.maskedKeyHint,
        status: 'connected',
        supports_epg: input.supportsEpg ?? true,
        supports_abr: input.supportsAbr ?? true,
        uptime_percent: 99.9,
        latency_ms: 48,
        last_synced_at: new Date().toISOString(),
      })
      .select('*')
      .single();
    if (error) throw new Error(`Failed creating provider: ${error.message}`);
    return this.mapProviderRow(data);
  }

  async touchProviderSynced(id: string) {
    if (!this.isUuid(id)) return;
    await this.db
      .from('channel_providers')
      .update({ last_synced_at: new Date().toISOString() })
      .eq('id', id);
  }

  async listPlaylists(): Promise<PlaylistSourceRecord[]> {
    if (this.supabase.capabilities.hasPlaylistsTable) {
      const { data } = await this.db
        .from('channel_playlists')
        .select('*')
        .order('created_at', { ascending: false });
      return (data ?? []).map((r: any) => ({
        id: r.id,
        name: r.name,
        sourceLabel: r.source_label,
        playlistUrl: r.playlist_url,
        sourceKind: r.source_kind,
        licenseType: r.license_type,
        isActive: Boolean(r.is_active),
        channelCount: Number(r.channel_count ?? 0),
        lastImportedAt: r.last_imported_at,
        createdAt: r.created_at,
      }));
    }
    // Derive from channel_providers when migration 0004 hasn't been applied yet
    const providers = await this.listProviders();
    return providers.map((p) => ({
      id: p.id,
      name: p.name,
      sourceLabel: p.vendorType,
      playlistUrl: p.endpointHost.startsWith('http') ? p.endpointHost : `https://${p.endpointHost}`,
      sourceKind: p.endpointHost.includes('iptv-org') ? 'GITHUB_TEST' : 'LICENSED_PROVIDER',
      licenseType: p.endpointHost.includes('iptv-org') ? 'TEST_CHANNEL' : 'LICENSED_CHANNEL',
      isActive: p.status !== 'disabled',
      channelCount: 0,
      lastImportedAt: p.lastSyncedAt,
      createdAt: p.lastSyncedAt ?? new Date().toISOString(),
    }));
  }

  async createPlaylist(input: {
    name: string;
    sourceLabel: string;
    playlistUrl?: string | null;
    sourceKind: 'GITHUB_TEST' | 'LICENSED_PROVIDER' | 'MANUAL_UPLOAD';
    licenseType: 'TEST_CHANNEL' | 'LICENSED_CHANNEL';
    createdBy?: string | null;
  }): Promise<PlaylistSourceRecord> {
    if (this.supabase.capabilities.hasPlaylistsTable) {
      const { data, error } = await this.db
        .from('channel_playlists')
        .insert({
          name: input.name,
          source_label: input.sourceLabel,
          playlist_url: input.playlistUrl ?? null,
          source_kind: input.sourceKind,
          license_type: input.licenseType,
          created_by: input.createdBy && this.isUuid(input.createdBy) ? input.createdBy : null,
        })
        .select('*')
        .single();
      if (error) throw new Error(`Failed creating playlist: ${error.message}`);
      return {
        id: data.id,
        name: data.name,
        sourceLabel: data.source_label,
        playlistUrl: data.playlist_url,
        sourceKind: data.source_kind,
        licenseType: data.license_type,
        isActive: Boolean(data.is_active),
        channelCount: Number(data.channel_count ?? 0),
        lastImportedAt: data.last_imported_at,
        createdAt: data.created_at,
      };
    }

    const prov = await this.createProvider({
      name: input.name,
      vendorType: `${input.sourceLabel} (${input.licenseType})`,
      endpointHost: input.playlistUrl ?? 'manual-upload',
      encryptedApiCredentials: '',
      maskedKeyHint: input.licenseType,
    });
    return {
      id: prov.id,
      name: prov.name,
      sourceLabel: input.sourceLabel,
      playlistUrl: input.playlistUrl ?? null,
      sourceKind: input.sourceKind,
      licenseType: input.licenseType,
      isActive: true,
      channelCount: 0,
      lastImportedAt: prov.lastSyncedAt,
      createdAt: new Date().toISOString(),
    };
  }

  // ---------------------------------------------------------------------------
  // SPORTS MATCHES
  // ---------------------------------------------------------------------------

  private mapSportsRow(row: any): SportsMatchRecord {
    const stats = (row.stats_json ?? {}) as Record<string, any>;
    return {
      id: row.id,
      sport: row.sport,
      competition: row.competition,
      venue: row.venue ?? '',
      status: row.status,
      minuteOrTime: row.minute_or_time ?? '',
      dateLabel: row.kickoff_at ? new Date(row.kickoff_at).toDateString() : 'Upcoming',
      homeTeam: {
        name: row.home_team_name,
        shortName: row.home_team_short,
        primaryColor: String(stats.homeColor ?? '#7C3AED'),
      },
      awayTeam: {
        name: row.away_team_name,
        shortName: row.away_team_short,
        primaryColor: String(stats.awayColor ?? '#2563EB'),
      },
      homeScore: row.home_score !== null ? Number(row.home_score) : null,
      awayScore: row.away_score !== null ? Number(row.away_score) : null,
      hasLicensedVideoBroadcast: Boolean(row.has_licensed_video_broadcast),
      licensedChannelId: row.licensed_channel_id ?? undefined,
      isMockScheduleData: Boolean(stats.isMockScheduleData ?? true),
    };
  }

  async listSportsMatches(opts?: { sport?: string; status?: string }): Promise<SportsMatchRecord[]> {
    let q = this.db.from('sports_matches').select('*').order('kickoff_at', { ascending: true });
    if (opts?.sport) q = q.ilike('sport', opts.sport);
    if (opts?.status) q = q.eq('status', opts.status.toUpperCase());
    const { data, error } = await q;
    if (error) return [];
    return (data ?? []).map((r: any) => this.mapSportsRow(r));
  }

  async getSportsMatchById(id: string): Promise<SportsMatchRecord | null> {
    if (!this.isUuid(id)) return null;
    const { data } = await this.db.from('sports_matches').select('*').eq('id', id).maybeSingle();
    return data ? this.mapSportsRow(data) : null;
  }

  // ---------------------------------------------------------------------------
  // FAVORITES, WATCH HISTORY, DOWNLOADS, DEVICES, ENTITLEMENTS, NOTIFICATIONS
  // ---------------------------------------------------------------------------

  async listFavorites(profileId: string): Promise<FavoriteRecord[]> {
    const { data } = await this.db
      .from('favorites')
      .select('*')
      .eq('profile_id', profileId)
      .order('created_at', { ascending: false });
    return (data ?? []).map((r: any) => ({
      id: r.id,
      profileId: r.profile_id,
      itemType: r.item_type,
      itemId: r.item_id,
      createdAt: r.created_at,
    }));
  }

  async toggleFavorite(
    profileId: string,
    itemType: 'movie' | 'series' | 'channel' | 'team',
    itemId: string
  ): Promise<{ saved: boolean; favorite?: FavoriteRecord }> {
    const { data: existing } = await this.db
      .from('favorites')
      .select('*')
      .eq('profile_id', profileId)
      .eq('item_type', itemType)
      .eq('item_id', itemId)
      .maybeSingle();

    if (existing) {
      await this.db.from('favorites').delete().eq('id', existing.id);
      return { saved: false };
    }

    const { data, error } = await this.db
      .from('favorites')
      .insert({ profile_id: profileId, item_type: itemType, item_id: itemId })
      .select('*')
      .single();
    if (error) throw new Error(`Failed saving favorite: ${error.message}`);
    return {
      saved: true,
      favorite: {
        id: data.id,
        profileId: data.profile_id,
        itemType: data.item_type,
        itemId: data.item_id,
        createdAt: data.created_at,
      },
    };
  }

  async listWatchHistory(profileId: string): Promise<WatchHistoryRecord[]> {
    const { data } = await this.db
      .from('watch_history')
      .select('*')
      .eq('profile_id', profileId)
      .order('watched_at', { ascending: false })
      .limit(50);

    return (data ?? []).map((r: any) => ({
      id: r.id,
      profileId: r.profile_id,
      contentType: r.content_type,
      contentId: r.content_id,
      title: r.content_id,
      subtitle: r.content_type,
      imageUrl: '/images/poster-mogadishu.jpg',
      progressSeconds: Number(r.progress_seconds ?? 0),
      durationSeconds: Number(r.duration_seconds ?? 1),
      completed: Boolean(r.completed),
      watchedAt: r.watched_at,
    }));
  }

  async upsertWatchHistory(
    profileId: string,
    input: {
      contentType: 'movie' | 'episode' | 'channel';
      contentId: string;
      title: string;
      subtitle?: string;
      imageUrl?: string;
      progressSeconds: number;
      durationSeconds: number;
    }
  ): Promise<WatchHistoryRecord> {
    const completed = input.progressSeconds / input.durationSeconds >= 0.92;
    const nowIso = new Date().toISOString();
    const { data, error } = await this.db
      .from('watch_history')
      .upsert(
        {
          profile_id: profileId,
          content_type: input.contentType,
          content_id: input.contentId,
          progress_seconds: input.progressSeconds,
          duration_seconds: input.durationSeconds,
          completed,
          watched_at: nowIso,
        },
        { onConflict: 'profile_id,content_type,content_id' }
      )
      .select('*')
      .single();
    if (error) throw new Error(`Failed saving watch history: ${error.message}`);
    return {
      id: data.id,
      profileId: data.profile_id,
      contentType: data.content_type,
      contentId: data.content_id,
      title: input.title,
      subtitle: input.subtitle ?? '',
      imageUrl: input.imageUrl ?? '/images/poster-mogadishu.jpg',
      progressSeconds: Number(data.progress_seconds),
      durationSeconds: Number(data.duration_seconds),
      completed: Boolean(data.completed),
      watchedAt: data.watched_at,
    };
  }

  async listDownloads(profileId: string): Promise<DownloadRecord[]> {
    const { data } = await this.db
      .from('downloads')
      .select('*, movies(title, poster_url)')
      .eq('profile_id', profileId)
      .order('downloaded_at', { ascending: false });
    return (data ?? []).map((r: any) => ({
      id: r.id,
      profileId: r.profile_id,
      deviceId: r.device_id,
      movieId: r.movie_id,
      movieTitle: r.movies?.title ?? 'SomStream Movie',
      posterUrl: r.movies?.poster_url ?? '/images/poster-mogadishu.jpg',
      entitlementId: r.entitlement_id ?? '',
      status: r.status,
      fileSizeMb: Number(r.file_size_mb ?? 0),
      drmLicenseExpiresAt: r.drm_license_expires_at ?? null,
      downloadedAt: r.downloaded_at,
    }));
  }

  async createDownload(input: {
    profileId: string;
    deviceId: string | null;
    movieId: string;
    movieTitle: string;
    posterUrl: string;
    entitlementId: string;
    fileSizeMb: number;
    drmLicenseExpiresAt: string | null;
  }): Promise<DownloadRecord> {
    const { data, error } = await this.db
      .from('downloads')
      .insert({
        profile_id: input.profileId,
        device_id: input.deviceId && this.isUuid(input.deviceId) ? input.deviceId : null,
        movie_id: input.movieId,
        entitlement_id: this.isUuid(input.entitlementId) ? input.entitlementId : null,
        status: 'authorized',
        file_size_mb: input.fileSizeMb,
        drm_license_expires_at: input.drmLicenseExpiresAt,
      })
      .select('*')
      .single();
    if (error) throw new Error(`Failed creating download record: ${error.message}`);
    return {
      id: data.id,
      profileId: data.profile_id,
      deviceId: data.device_id,
      movieId: data.movie_id,
      movieTitle: input.movieTitle,
      posterUrl: input.posterUrl,
      entitlementId: data.entitlement_id ?? input.entitlementId,
      status: data.status,
      fileSizeMb: Number(data.file_size_mb),
      drmLicenseExpiresAt: data.drm_license_expires_at,
      downloadedAt: data.downloaded_at,
    };
  }

  async deleteDownload(profileId: string, downloadId: string): Promise<boolean> {
    if (!this.isUuid(downloadId)) return false;
    const { data, error } = await this.db
      .from('downloads')
      .delete()
      .eq('id', downloadId)
      .eq('profile_id', profileId)
      .select('id');
    if (error) return false;
    return (data?.length ?? 0) > 0;
  }

  async listDevices(profileId: string): Promise<DeviceRecord[]> {
    const { data } = await this.db
      .from('devices')
      .select('*')
      .eq('profile_id', profileId)
      .eq('is_revoked', false);
    return (data ?? []).map((r: any) => ({
      id: r.id,
      profileId: r.profile_id,
      deviceFingerprint: r.device_fingerprint,
      deviceName: r.device_name,
      platform: r.platform,
      lastActiveAt: r.last_active_at,
      isRevoked: Boolean(r.is_revoked),
    }));
  }

  async upsertDevice(
    profileId: string,
    fingerprint: string,
    platform: 'android' | 'ios' | 'web'
  ): Promise<DeviceRecord> {
    const nowIso = new Date().toISOString();
    const { data, error } = await this.db
      .from('devices')
      .upsert(
        {
          profile_id: profileId,
          device_fingerprint: fingerprint,
          device_name: `${platform.toUpperCase()} Client`,
          platform,
          last_active_at: nowIso,
          is_revoked: false,
        },
        { onConflict: 'profile_id,device_fingerprint' }
      )
      .select('*')
      .single();
    if (error) throw new Error(`Failed registering device: ${error.message}`);
    return {
      id: data.id,
      profileId: data.profile_id,
      deviceFingerprint: data.device_fingerprint,
      deviceName: data.device_name,
      platform: data.platform,
      lastActiveAt: data.last_active_at,
      isRevoked: Boolean(data.is_revoked),
    };
  }

  async createPlaybackEntitlement(input: {
    profileId: string;
    deviceId: string | null;
    contentType: 'movie' | 'episode' | 'channel';
    contentId: string;
    entitlementMode: 'stream' | 'offline_download';
    signedTokenHash: string;
    territoryCode: string;
    expiresAt: string;
  }): Promise<PlaybackEntitlementRecord> {
    const { data, error } = await this.db
      .from('playback_entitlements')
      .insert({
        profile_id: input.profileId,
        device_id: input.deviceId && this.isUuid(input.deviceId) ? input.deviceId : null,
        content_type: input.contentType,
        content_id: input.contentId,
        entitlement_mode: input.entitlementMode,
        signed_token_hash: input.signedTokenHash,
        territory_code: input.territoryCode,
        expires_at: input.expiresAt,
        revoked: false,
      })
      .select('*')
      .single();
    if (error) throw new Error(`Failed recording playback entitlement: ${error.message}`);
    return {
      id: data.id,
      profileId: data.profile_id,
      deviceId: data.device_id,
      contentType: data.content_type,
      contentId: data.content_id,
      entitlementMode: data.entitlement_mode,
      signedTokenHash: data.signed_token_hash,
      territoryCode: data.territory_code,
      expiresAt: data.expires_at,
      revoked: Boolean(data.revoked),
      createdAt: data.created_at,
    };
  }

  async listNotifications(profileId: string): Promise<NotificationRecord[]> {
    const { data } = await this.db
      .from('notifications')
      .select('*')
      .or(`profile_id.is.null,profile_id.eq.${profileId}`)
      .order('created_at', { ascending: false })
      .limit(50);
    return (data ?? []).map((r: any) => ({
      id: r.id,
      profileId: r.profile_id,
      category: r.category,
      title: r.title,
      body: r.body,
      targetRoute: r.target_route ?? undefined,
      isRead: Boolean(r.is_read),
      createdAt: r.created_at,
    }));
  }

  async createBroadcastNotification(input: {
    category: NotificationRecord['category'];
    title: string;
    body: string;
    targetRoute?: string;
  }): Promise<NotificationRecord> {
    const { data, error } = await this.db
      .from('notifications')
      .insert({
        profile_id: null,
        category: input.category,
        title: input.title,
        body: input.body,
        target_route: input.targetRoute ?? null,
        is_read: false,
      })
      .select('*')
      .single();
    if (error) throw new Error(`Failed creating notification: ${error.message}`);
    return {
      id: data.id,
      profileId: data.profile_id,
      category: data.category,
      title: data.title,
      body: data.body,
      targetRoute: data.target_route ?? undefined,
      isRead: Boolean(data.is_read),
      createdAt: data.created_at,
    };
  }

  // ---------------------------------------------------------------------------
  // PAYMENTS, PAYMENT EVENTS & PAYMENT SETTINGS
  // ---------------------------------------------------------------------------

  async getPaymentSettings(): Promise<PaymentSettingsRecord> {
    const { data } = await this.db
      .from('payment_settings')
      .select('*')
      .eq('provider_code', 'hormuud_evc_plus')
      .maybeSingle();

    if (!data) {
      return {
        providerCode: 'hormuud_evc_plus',
        merchantBusinessName: process.env.EVC_MERCHANT_NAME ?? 'SomStream Media Ltd',
        merchantReceivingNumber: process.env.EVC_MERCHANT_NUMBER ?? '252610000000',
        merchantId: process.env.EVC_MERCHANT_ID ?? 'MERCHANT_PENDING_HORMUUD',
        currency: 'USD',
        merchantStatus: 'active',
        apiIntegrationStatus: 'test_mode',
        updatedBy: null,
        updatedAt: new Date().toISOString(),
      };
    }

    return {
      providerCode: 'hormuud_evc_plus',
      merchantBusinessName: data.merchant_business_name,
      merchantReceivingNumber: data.merchant_receiving_number,
      merchantId: data.merchant_id,
      currency: data.currency,
      merchantStatus: data.merchant_status,
      apiIntegrationStatus: data.api_integration_status,
      updatedBy: data.updated_by,
      updatedAt: data.updated_at,
    };
  }

  async updatePaymentSettings(
    patch: Partial<{
      merchantBusinessName: string;
      merchantReceivingNumber: string;
      merchantId: string;
      currency: string;
      merchantStatus: 'active' | 'paused' | 'disabled';
      apiIntegrationStatus: 'not_configured' | 'test_mode' | 'live_verified';
    }>,
    updatedBy: string
  ): Promise<PaymentSettingsRecord> {
    const updateRow: Record<string, unknown> = {
      updated_by: this.isUuid(updatedBy) ? updatedBy : null,
      updated_at: new Date().toISOString(),
    };
    if (patch.merchantBusinessName !== undefined)
      updateRow.merchant_business_name = patch.merchantBusinessName;
    if (patch.merchantReceivingNumber !== undefined)
      updateRow.merchant_receiving_number = patch.merchantReceivingNumber;
    if (patch.merchantId !== undefined) updateRow.merchant_id = patch.merchantId;
    if (patch.currency !== undefined) updateRow.currency = patch.currency;
    if (patch.merchantStatus !== undefined) updateRow.merchant_status = patch.merchantStatus;
    if (patch.apiIntegrationStatus !== undefined)
      updateRow.api_integration_status = patch.apiIntegrationStatus;

    const { error } = await this.db
      .from('payment_settings')
      .update(updateRow)
      .eq('provider_code', 'hormuud_evc_plus');
    if (error) throw new Error(`Failed updating payment_settings: ${error.message}`);
    void this.syncPublicEvcCheckoutToStorage();
    return this.getPaymentSettings();
  }

  private mapPaymentRow(row: any): PaymentRecord {
    const planCode = (row.subscription_plans?.code ?? row.metadata?.planCode ?? 'monthly') as
      | 'weekly'
      | 'monthly'
      | 'yearly';
    return {
      id: row.id,
      profileId: row.profile_id,
      planCode,
      referenceId: row.reference_id,
      idempotencyKey: row.idempotency_key ?? row.reference_id,
      provider: row.provider,
      payerPhone: row.payer_phone ?? '',
      providerTransactionId: row.provider_transaction_id ?? null,
      amountCents: Number(row.amount_cents ?? 0),
      currency: row.currency ?? 'USD',
      status: String(row.status).toUpperCase() as PaymentStatus,
      merchantBusinessNameSnapshot: row.merchant_business_name_snapshot ?? 'SomStream Media Ltd',
      merchantReceivingNumberSnapshot: row.merchant_receiving_number_snapshot ?? '',
      merchantIdSnapshot: row.merchant_id_snapshot ?? '',
      isTestMode: Boolean(row.is_test_mode),
      failureReason: row.failure_reason ?? null,
      expiresAt: row.expires_at ?? row.created_at,
      verifiedAt: row.verified_at ?? null,
      createdAt: row.created_at,
    };
  }

  async listPayments(profileId?: string): Promise<PaymentRecord[]> {
    let q = this.db
      .from('payments')
      .select('*, subscription_plans(code)')
      .order('created_at', { ascending: false })
      .limit(200);
    if (profileId) q = q.eq('profile_id', profileId);
    const { data, error } = await q;
    if (error) return [];
    return (data ?? []).map((r: any) => this.mapPaymentRow(r));
  }

  async findPaymentByIdempotencyKey(key: string): Promise<PaymentRecord | null> {
    const { data } = await this.db
      .from('payments')
      .select('*, subscription_plans(code)')
      .eq('idempotency_key', key)
      .maybeSingle();
    return data ? this.mapPaymentRow(data) : null;
  }

  async findPaymentByReference(referenceId: string): Promise<PaymentRecord | null> {
    const { data } = await this.db
      .from('payments')
      .select('*, subscription_plans(code)')
      .eq('reference_id', referenceId)
      .maybeSingle();
    return data ? this.mapPaymentRow(data) : null;
  }

  async findRecentPendingPayment(
    profileId: string,
    planCode: string
  ): Promise<PaymentRecord | null> {
    const sinceIso = new Date(Date.now() - 60_000).toISOString();
    const { data } = await this.db
      .from('payments')
      .select('*, subscription_plans(code)')
      .eq('profile_id', profileId)
      .eq('status', 'PENDING')
      .gte('created_at', sinceIso)
      .order('created_at', { ascending: false })
      .limit(5);
    const matched = (data ?? []).find(
      (r: any) => (r.subscription_plans?.code ?? r.metadata?.planCode) === planCode
    );
    return matched ? this.mapPaymentRow(matched) : null;
  }

  async createPayment(input: {
    profileId: string;
    planId: string;
    planCode: 'weekly' | 'monthly' | 'yearly';
    referenceId: string;
    idempotencyKey: string;
    payerPhone: string;
    amountCents: number;
    currency: string;
    merchantBusinessNameSnapshot: string;
    merchantReceivingNumberSnapshot: string;
    merchantIdSnapshot: string;
    isTestMode: boolean;
    expiresAt: string;
  }): Promise<PaymentRecord> {
    const { data, error } = await this.db
      .from('payments')
      .insert({
        profile_id: input.profileId,
        plan_id: input.planId,
        reference_id: input.referenceId,
        idempotency_key: input.idempotencyKey,
        provider: 'hormuud_evc_plus',
        payer_phone: input.payerPhone,
        amount_cents: input.amountCents,
        currency: input.currency,
        status: 'CREATED',
        merchant_business_name_snapshot: input.merchantBusinessNameSnapshot,
        merchant_receiving_number_snapshot: input.merchantReceivingNumberSnapshot,
        merchant_id_snapshot: input.merchantIdSnapshot,
        is_test_mode: input.isTestMode,
        expires_at: input.expiresAt,
        metadata: { planCode: input.planCode },
      })
      .select('*, subscription_plans(code)')
      .single();
    if (error) throw new Error(`Failed creating payment in Supabase: ${error.message}`);
    return this.mapPaymentRow(data);
  }

  async updatePayment(
    paymentId: string,
    patch: Partial<{
      status: PaymentStatus;
      providerTransactionId: string | null;
      failureReason: string | null;
      verifiedAt: string | null;
      subscriptionId: string | null;
    }>
  ): Promise<PaymentRecord | null> {
    const updateRow: Record<string, unknown> = {};
    if (patch.status !== undefined) updateRow.status = patch.status;
    if (patch.providerTransactionId !== undefined)
      updateRow.provider_transaction_id = patch.providerTransactionId;
    if (patch.failureReason !== undefined) updateRow.failure_reason = patch.failureReason;
    if (patch.verifiedAt !== undefined) updateRow.verified_at = patch.verifiedAt;
    if (patch.subscriptionId !== undefined) updateRow.subscription_id = patch.subscriptionId;

    const { data, error } = await this.db
      .from('payments')
      .update(updateRow)
      .eq('id', paymentId)
      .select('*, subscription_plans(code)')
      .maybeSingle();
    if (error) throw new Error(`Failed updating payment: ${error.message}`);
    return data ? this.mapPaymentRow(data) : null;
  }

  async createPaymentEvent(input: {
    paymentId: string;
    eventType: string;
    previousStatus: PaymentStatus | null;
    newStatus: PaymentStatus;
    providerPayload?: Record<string, unknown>;
    signatureVerified?: boolean;
  }): Promise<void> {
    await this.db.from('payment_events').insert({
      payment_id: input.paymentId,
      event_type: input.eventType,
      previous_status: input.previousStatus,
      new_status: input.newStatus,
      provider_payload: input.providerPayload ?? {},
      signature_verified: input.signatureVerified ?? false,
    });
  }

  async listPaymentEvents(paymentId: string): Promise<PaymentEventRecord[]> {
    const { data } = await this.db
      .from('payment_events')
      .select('*')
      .eq('payment_id', paymentId)
      .order('created_at', { ascending: false });
    return (data ?? []).map((r: any) => ({
      id: r.id,
      paymentId: r.payment_id,
      eventType: r.event_type,
      previousStatus: r.previous_status,
      newStatus: r.new_status,
      providerPayload: r.provider_payload ?? {},
      signatureVerified: Boolean(r.signature_verified),
      createdAt: r.created_at,
    }));
  }

  // ---------------------------------------------------------------------------
  // PHONE OTP STORAGE (NEVER stores plaintext OTP — salted SHA-256 hash only)
  // ---------------------------------------------------------------------------

  async createOtpRecord(input: {
    profileId: string;
    phoneNumber: string;
    purpose: 'phone_verification' | 'password_reset';
    otpHash: string;
    otpSalt: string;
    expiresAt: string;
    maxAttempts: number;
    ipAddress?: string | null;
  }): Promise<OtpLogRecord> {
    if (this.supabase.capabilities.hasOtpTable) {
      const { data, error } = await this.db
        .from('otp_verification_logs')
        .insert({
          profile_id: input.profileId,
          phone_number: input.phoneNumber,
          purpose: input.purpose,
          otp_hash: input.otpHash,
          otp_salt: input.otpSalt,
          attempts: 0,
          max_attempts: input.maxAttempts,
          expires_at: input.expiresAt,
          ip_address: input.ipAddress ?? null,
        })
        .select('*')
        .single();
      if (error) throw new Error(`Failed storing OTP hash: ${error.message}`);
      return {
        id: data.id,
        profileId: data.profile_id,
        phoneNumber: data.phone_number,
        purpose: data.purpose,
        otpHash: data.otp_hash,
        otpSalt: data.otp_salt,
        attempts: Number(data.attempts),
        maxAttempts: Number(data.max_attempts),
        expiresAt: data.expires_at,
        usedAt: data.used_at,
        createdAt: data.created_at,
      };
    }

    // Fallback onto live `password_reset_tokens` table (stores ONLY salted hash + metadata, NEVER plaintext!)
    const packed = JSON.stringify({
      purpose: input.purpose,
      phone: input.phoneNumber,
      salt: input.otpSalt,
      hash: input.otpHash,
      attempts: 0,
      maxAttempts: input.maxAttempts,
    });
    const { data, error } = await this.db
      .from('password_reset_tokens')
      .insert({
        profile_id: input.profileId,
        code_hash: packed,
        expires_at: input.expiresAt,
      })
      .select('*')
      .single();
    if (error) throw new Error(`Failed storing OTP record: ${error.message}`);
    return {
      id: data.id,
      profileId: data.profile_id,
      phoneNumber: input.phoneNumber,
      purpose: input.purpose,
      otpHash: input.otpHash,
      otpSalt: input.otpSalt,
      attempts: 0,
      maxAttempts: input.maxAttempts,
      expiresAt: data.expires_at,
      usedAt: data.used_at,
      createdAt: data.created_at,
    };
  }

  async findLatestActiveOtp(
    phoneNumber: string,
    purpose: 'phone_verification' | 'password_reset'
  ): Promise<OtpLogRecord | null> {
    if (this.supabase.capabilities.hasOtpTable) {
      const { data } = await this.db
        .from('otp_verification_logs')
        .select('*')
        .eq('phone_number', phoneNumber)
        .eq('purpose', purpose)
        .is('used_at', null)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (!data) return null;
      return {
        id: data.id,
        profileId: data.profile_id,
        phoneNumber: data.phone_number,
        purpose: data.purpose,
        otpHash: data.otp_hash,
        otpSalt: data.otp_salt,
        attempts: Number(data.attempts),
        maxAttempts: Number(data.max_attempts),
        expiresAt: data.expires_at,
        usedAt: data.used_at,
        createdAt: data.created_at,
      };
    }

    const { data } = await this.db
      .from('password_reset_tokens')
      .select('*')
      .is('used_at', null)
      .order('created_at', { ascending: false })
      .limit(50);

    for (const row of data ?? []) {
      try {
        const parsed = JSON.parse(row.code_hash);
        if (parsed.phone === phoneNumber && parsed.purpose === purpose) {
          return {
            id: row.id,
            profileId: row.profile_id,
            phoneNumber: parsed.phone,
            purpose: parsed.purpose,
            otpHash: parsed.hash,
            otpSalt: parsed.salt,
            attempts: Number(parsed.attempts ?? 0),
            maxAttempts: Number(parsed.maxAttempts ?? 5),
            expiresAt: row.expires_at,
            usedAt: row.used_at,
            createdAt: row.created_at,
          };
        }
      } catch {
        continue;
      }
    }
    return null;
  }

  async countRecentOtps(
    phoneNumber: string,
    purpose: 'phone_verification' | 'password_reset',
    sinceIso: string
  ): Promise<{ count: number; latestCreatedAt: string | null }> {
    if (this.supabase.capabilities.hasOtpTable) {
      const { data } = await this.db
        .from('otp_verification_logs')
        .select('created_at')
        .eq('phone_number', phoneNumber)
        .eq('purpose', purpose)
        .gte('created_at', sinceIso)
        .order('created_at', { ascending: false });
      return {
        count: data?.length ?? 0,
        latestCreatedAt: data?.[0]?.created_at ?? null,
      };
    }

    const { data } = await this.db
      .from('password_reset_tokens')
      .select('code_hash, created_at')
      .gte('created_at', sinceIso)
      .order('created_at', { ascending: false })
      .limit(100);

    const matched = (data ?? []).filter((r: any) => {
      try {
        const p = JSON.parse(r.code_hash);
        return p.phone === phoneNumber && p.purpose === purpose;
      } catch {
        return false;
      }
    });
    return {
      count: matched.length,
      latestCreatedAt: matched[0]?.created_at ?? null,
    };
  }

  async incrementOtpAttempts(otp: OtpLogRecord): Promise<number> {
    const nextAttempts = otp.attempts + 1;
    if (this.supabase.capabilities.hasOtpTable) {
      await this.db
        .from('otp_verification_logs')
        .update({ attempts: nextAttempts })
        .eq('id', otp.id);
      return nextAttempts;
    }

    const packed = JSON.stringify({
      purpose: otp.purpose,
      phone: otp.phoneNumber,
      salt: otp.otpSalt,
      hash: otp.otpHash,
      attempts: nextAttempts,
      maxAttempts: otp.maxAttempts,
    });
    await this.db
      .from('password_reset_tokens')
      .update({ code_hash: packed })
      .eq('id', otp.id);
    return nextAttempts;
  }

  async markOtpUsed(otpId: string): Promise<void> {
    const nowIso = new Date().toISOString();
    if (this.supabase.capabilities.hasOtpTable) {
      await this.db
        .from('otp_verification_logs')
        .update({ used_at: nowIso })
        .eq('id', otpId);
      return;
    }
    await this.db
      .from('password_reset_tokens')
      .update({ used_at: nowIso })
      .eq('id', otpId);
  }

  // ---------------------------------------------------------------------------
  // AUDIT LOGS & REAL DATABASE ANALYTICS
  // ---------------------------------------------------------------------------

  async listAuditLogs(limit = 50): Promise<AuditLogRecord[]> {
    const safeLimit = Math.max(1, Math.min(200, limit));
    const { data, error } = await this.db
      .from('audit_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(safeLimit);
    if (error) return [];
    return (data ?? []).map((r: any) => ({
      id: r.id,
      actorProfileId: r.actor_profile_id,
      actorEmail: r.actor_email,
      actorRole: r.actor_role,
      action: r.action,
      resourceType: r.resource_type,
      resourceId: r.resource_id,
      metadata: r.metadata ?? {},
      ipAddress: r.ip_address,
      createdAt: r.created_at,
    }));
  }

  async getAnalytics() {
    const [profiles, { items: movies }, series, channels, payments, auditLogs, { data: subs }] =
      await Promise.all([
        this.listProfiles(),
        this.listMovies({ publishedOnly: false }),
        this.listSeries({ publishedOnly: false }),
        this.listChannels({ publicOnly: false }),
        this.listPayments(),
        this.listAuditLogs(10),
        this.db.from('subscriptions').select('status, expires_at, subscription_plans(code)'),
      ]);

    const totalUsers = profiles.length;
    const activeUsers = profiles.filter((p) => p.accountStatus === 'active').length;
    const verifiedUsers = profiles.filter((p) => p.phoneVerified || p.emailVerified).length;

    const activeSubscriptions = (subs ?? []).filter(
      (s: any) =>
        s.status === 'active' &&
        s.subscription_plans?.code !== 'free' &&
        (!s.expires_at || Date.parse(s.expires_at) > Date.now())
    ).length;

    const expiredSubscriptions = (subs ?? []).filter(
      (s: any) =>
        s.status === 'expired' ||
        (s.expires_at && Date.parse(s.expires_at) <= Date.now())
    ).length;

    const freeUsers = Math.max(0, totalUsers - activeSubscriptions);
    const totalDownloads = movies.reduce((sum, m) => sum + m.downloadsCount, 0);
    const totalRevenueCents = payments
      .filter((p) => p.status === 'SUCCESS')
      .reduce((sum, p) => sum + p.amountCents, 0);

    return {
      source: 'supabase_postgresql_live',
      totalUsers,
      activeUsers,
      verifiedUsers,
      premiumSubscribers: activeSubscriptions,
      activeSubscriptions,
      expiredSubscriptions,
      freeUsers,
      totalMovies: movies.length,
      freeMovies: movies.filter((m) => m.accessTier === 'FREE').length,
      totalSeries: series.length,
      activeChannels: channels.filter((c) => c.enabled && c.channelStatus === 'ACTIVE').length,
      totalChannels: channels.length,
      testChannels: channels.filter((c) => c.licenseType === 'TEST_CHANNEL').length,
      licensedChannels: channels.filter((c) => c.licenseType === 'LICENSED_CHANNEL').length,
      totalDownloads,
      activeStreamingViewers: channels.reduce((sum, c) => sum + c.viewerCount, 0),
      totalTransactions: payments.length,
      verifiedRevenueUsd: Number((totalRevenueCents / 100).toFixed(2)),
      recentRegistrations: profiles.slice(0, 5).map((p) => ({
        id: p.id,
        fullName: p.fullName,
        email: p.email,
        role: p.roleSlug,
        phoneVerified: p.phoneVerified,
        createdAt: p.createdAt,
      })),
      recentAuditEvents: auditLogs,
    };
  }
}
