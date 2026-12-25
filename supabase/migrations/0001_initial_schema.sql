-- ============================================================================
-- SomStream — Phase 3 Database Schema (Supabase PostgreSQL)
-- Covers all 21 required core tables + audit_logs & sports tables
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. roles
CREATE TABLE IF NOT EXISTS public.roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL, -- super_admin, content_manager, channel_ops, moderator, subscriber
  name TEXT NOT NULL,
  permissions JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. profiles
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id UUID UNIQUE, -- references auth.users(id) on Supabase
  role_id UUID REFERENCES public.roles(id),
  full_name TEXT NOT NULL,
  username TEXT UNIQUE NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT, -- only used when local auth fallback is active
  avatar_url TEXT,
  country_code TEXT NOT NULL DEFAULT 'SO',
  language_code TEXT NOT NULL DEFAULT 'en',
  account_status TEXT NOT NULL DEFAULT 'active' CHECK (account_status IN ('active', 'suspended', 'deleted')),
  email_verified BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. subscription_plans
CREATE TABLE IF NOT EXISTS public.subscription_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL CHECK (code IN ('free', 'weekly', 'monthly', 'yearly')),
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  price_cents INTEGER NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'USD',
  duration_days INTEGER, -- NULL for free tier
  max_offline_downloads INTEGER NOT NULL DEFAULT 3,
  max_concurrent_devices INTEGER NOT NULL DEFAULT 1,
  features JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. subscriptions
CREATE TABLE IF NOT EXISTS public.subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  plan_id UUID NOT NULL REFERENCES public.subscription_plans(id),
  status TEXT NOT NULL CHECK (status IN ('active', 'expired', 'cancelled', 'past_due', 'free')),
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ,
  auto_renew BOOLEAN NOT NULL DEFAULT true,
  provider_subscription_ref TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 5. payments
CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  subscription_id UUID REFERENCES public.subscriptions(id) ON DELETE SET NULL,
  plan_id UUID REFERENCES public.subscription_plans(id),
  reference_id TEXT UNIQUE NOT NULL,
  provider TEXT NOT NULL, -- evc_plus, zaad, stripe, google_play, apple_iap
  amount_cents INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  status TEXT NOT NULL CHECK (status IN ('pending', 'succeeded', 'failed', 'refunded')),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 6. channel_providers (credentials strictly server-side encrypted; never exposed to mobile)
CREATE TABLE IF NOT EXISTS public.channel_providers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  vendor_type TEXT NOT NULL,
  endpoint_host TEXT NOT NULL,
  encrypted_api_credentials TEXT, -- AES-256-GCM server-vaulted ciphertext
  masked_key_hint TEXT NOT NULL DEFAULT 'Not configured',
  status TEXT NOT NULL DEFAULT 'awaiting_credentials' CHECK (status IN ('connected', 'degraded', 'awaiting_credentials', 'disabled')),
  supports_epg BOOLEAN NOT NULL DEFAULT true,
  supports_abr BOOLEAN NOT NULL DEFAULT true,
  uptime_percent NUMERIC(5,2) NOT NULL DEFAULT 99.90,
  latency_ms INTEGER NOT NULL DEFAULT 50,
  last_synced_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 7. channel_categories
CREATE TABLE IF NOT EXISTS public.channel_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 8. channels
CREATE TABLE IF NOT EXISTS public.channels (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  provider_id UUID REFERENCES public.channel_providers(id) ON DELETE SET NULL,
  category_id UUID REFERENCES public.channel_categories(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  short_code TEXT NOT NULL,
  logo_url TEXT,
  brand_color TEXT NOT NULL DEFAULT '#7C3AED',
  secondary_color TEXT NOT NULL DEFAULT '#2563EB',
  country_code TEXT NOT NULL DEFAULT 'SO',
  access_tier TEXT NOT NULL DEFAULT 'FREE' CHECK (access_tier IN ('FREE', 'PREMIUM')),
  available_territories TEXT[] NOT NULL DEFAULT ARRAY['Global'],
  upstream_channel_key TEXT, -- provider-side identifier (never raw secrets)
  is_enabled BOOLEAN NOT NULL DEFAULT true,
  is_live BOOLEAN NOT NULL DEFAULT true,
  stream_health TEXT NOT NULL DEFAULT 'healthy' CHECK (stream_health IN ('healthy', 'degraded', 'offline')),
  bitrate_kbps INTEGER NOT NULL DEFAULT 4800,
  viewer_count INTEGER NOT NULL DEFAULT 0,
  last_tested_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 9. channel_programs (EPG schedule)
CREATE TABLE IF NOT EXISTS public.channel_programs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  channel_id UUID NOT NULL REFERENCES public.channels(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  is_live_now BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 10. movie_categories
CREATE TABLE IF NOT EXISTS public.movie_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 11. media_assets (direct-to-storage background upload & HLS transcoding pipeline)
CREATE TABLE IF NOT EXISTS public.media_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_type TEXT NOT NULL CHECK (owner_type IN ('movie', 'episode', 'trailer', 'highlight')),
  owner_id UUID,
  storage_provider TEXT NOT NULL DEFAULT 's3_presigned',
  raw_storage_key TEXT NOT NULL,
  hls_manifest_key TEXT,
  offline_package_key TEXT,
  file_name TEXT NOT NULL,
  file_size_mb INTEGER NOT NULL DEFAULT 0,
  upload_status TEXT NOT NULL DEFAULT 'queued' CHECK (upload_status IN ('queued', 'uploading', 'uploaded', 'failed')),
  encoding_status TEXT NOT NULL DEFAULT 'pending' CHECK (encoding_status IN ('pending', 'encoding', 'completed', 'failed')),
  thumbnail_status TEXT NOT NULL DEFAULT 'pending' CHECK (thumbnail_status IN ('pending', 'processing', 'generated', 'failed')),
  playback_ready BOOLEAN NOT NULL DEFAULT false,
  drm_key_id TEXT,
  error_message TEXT,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 12. movies
CREATE TABLE IF NOT EXISTS public.movies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  category_id UUID REFERENCES public.movie_categories(id) ON DELETE SET NULL,
  media_asset_id UUID REFERENCES public.media_assets(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  poster_url TEXT,
  backdrop_url TEXT,
  trailer_url TEXT,
  genres TEXT[] NOT NULL DEFAULT ARRAY['Drama'],
  release_year INTEGER NOT NULL DEFAULT 2026,
  duration_minutes INTEGER NOT NULL DEFAULT 90,
  rating NUMERIC(3,1) NOT NULL DEFAULT 4.5,
  language TEXT NOT NULL DEFAULT 'Somali / English',
  subtitles TEXT[] NOT NULL DEFAULT ARRAY['English', 'Somali'],
  access_tier TEXT NOT NULL DEFAULT 'FREE' CHECK (access_tier IN ('FREE', 'PREMIUM')),
  free_online_allowed BOOLEAN NOT NULL DEFAULT true,
  free_offline_download_allowed BOOLEAN NOT NULL DEFAULT true,
  premium_online_allowed BOOLEAN NOT NULL DEFAULT true,
  premium_offline_download_allowed BOOLEAN NOT NULL DEFAULT true,
  download_expiration_days INTEGER DEFAULT 30,
  available_territories TEXT[] NOT NULL DEFAULT ARRAY['Global'],
  available_from DATE NOT NULL DEFAULT CURRENT_DATE,
  available_until DATE,
  drm_protected BOOLEAN NOT NULL DEFAULT true,
  is_published BOOLEAN NOT NULL DEFAULT false,
  uploaded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  views_count INTEGER NOT NULL DEFAULT 0,
  downloads_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 13. series
CREATE TABLE IF NOT EXISTS public.series (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  poster_url TEXT,
  backdrop_url TEXT,
  genres TEXT[] NOT NULL DEFAULT ARRAY['Drama'],
  release_year INTEGER NOT NULL DEFAULT 2026,
  rating NUMERIC(3,1) NOT NULL DEFAULT 4.7,
  access_tier TEXT NOT NULL DEFAULT 'FREE' CHECK (access_tier IN ('FREE', 'PREMIUM')),
  is_published BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 14. seasons
CREATE TABLE IF NOT EXISTS public.seasons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  series_id UUID NOT NULL REFERENCES public.series(id) ON DELETE CASCADE,
  season_number INTEGER NOT NULL,
  title TEXT NOT NULL,
  release_year INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (series_id, season_number)
);

-- 15. episodes
CREATE TABLE IF NOT EXISTS public.episodes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  series_id UUID NOT NULL REFERENCES public.series(id) ON DELETE CASCADE,
  season_id UUID NOT NULL REFERENCES public.seasons(id) ON DELETE CASCADE,
  media_asset_id UUID REFERENCES public.media_assets(id) ON DELETE SET NULL,
  episode_number INTEGER NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  duration_minutes INTEGER NOT NULL DEFAULT 45,
  thumbnail_url TEXT,
  is_published BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (season_id, episode_number)
);

-- 16. devices
CREATE TABLE IF NOT EXISTS public.devices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  device_fingerprint TEXT NOT NULL,
  device_name TEXT NOT NULL,
  platform TEXT NOT NULL CHECK (platform IN ('android', 'ios', 'web')),
  push_token TEXT,
  last_active_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  is_revoked BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (profile_id, device_fingerprint)
);

-- 17. playback_entitlements
CREATE TABLE IF NOT EXISTS public.playback_entitlements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  device_id UUID REFERENCES public.devices(id) ON DELETE SET NULL,
  content_type TEXT NOT NULL CHECK (content_type IN ('movie', 'episode', 'channel')),
  content_id TEXT NOT NULL,
  entitlement_mode TEXT NOT NULL CHECK (entitlement_mode IN ('stream', 'offline_download')),
  signed_token_hash TEXT NOT NULL,
  territory_code TEXT NOT NULL DEFAULT 'SO',
  expires_at TIMESTAMPTZ NOT NULL,
  revoked BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 18. downloads
CREATE TABLE IF NOT EXISTS public.downloads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  device_id UUID REFERENCES public.devices(id) ON DELETE SET NULL,
  movie_id UUID NOT NULL REFERENCES public.movies(id) ON DELETE CASCADE,
  entitlement_id UUID REFERENCES public.playback_entitlements(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'authorized' CHECK (status IN ('authorized', 'downloading', 'completed', 'expired', 'revoked')),
  file_size_mb INTEGER NOT NULL DEFAULT 0,
  drm_license_expires_at TIMESTAMPTZ,
  downloaded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 19. favorites
CREATE TABLE IF NOT EXISTS public.favorites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  item_type TEXT NOT NULL CHECK (item_type IN ('movie', 'series', 'channel', 'team')),
  item_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (profile_id, item_type, item_id)
);

-- 20. watch_history
CREATE TABLE IF NOT EXISTS public.watch_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  content_type TEXT NOT NULL CHECK (content_type IN ('movie', 'episode', 'channel')),
  content_id TEXT NOT NULL,
  progress_seconds INTEGER NOT NULL DEFAULT 0,
  duration_seconds INTEGER NOT NULL DEFAULT 0,
  completed BOOLEAN NOT NULL DEFAULT false,
  watched_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (profile_id, content_type, content_id)
);

-- 21. notifications
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE, -- NULL means global broadcast
  category TEXT NOT NULL CHECK (category IN ('match', 'episode', 'free_movie', 'team', 'subscription', 'system')),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  target_route TEXT,
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Supporting: sports_matches & audit_logs
CREATE TABLE IF NOT EXISTS public.sports_matches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sport TEXT NOT NULL CHECK (sport IN ('Football', 'Basketball', 'Tennis', 'Other')),
  competition TEXT NOT NULL,
  venue TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL CHECK (status IN ('LIVE', 'UPCOMING', 'FINISHED')),
  kickoff_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  minute_or_time TEXT NOT NULL DEFAULT '',
  home_team_name TEXT NOT NULL,
  home_team_short TEXT NOT NULL,
  away_team_name TEXT NOT NULL,
  away_team_short TEXT NOT NULL,
  home_score INTEGER,
  away_score INTEGER,
  has_licensed_video_broadcast BOOLEAN NOT NULL DEFAULT false,
  licensed_channel_id UUID REFERENCES public.channels(id) ON DELETE SET NULL,
  stats_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_profile_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_email TEXT,
  actor_role TEXT,
  action TEXT NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  ip_address TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Helpful Indexes
CREATE INDEX IF NOT EXISTS idx_channels_category ON public.channels(category_id);
CREATE INDEX IF NOT EXISTS idx_channels_enabled ON public.channels(is_enabled);
CREATE INDEX IF NOT EXISTS idx_movies_tier_published ON public.movies(access_tier, is_published);
CREATE INDEX IF NOT EXISTS idx_downloads_profile ON public.downloads(profile_id, status);
CREATE INDEX IF NOT EXISTS idx_entitlements_profile ON public.playback_entitlements(profile_id, expires_at);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs(created_at DESC);
