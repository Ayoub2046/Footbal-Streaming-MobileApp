-- ============================================================================
-- SomStream — Migration 0004:
-- Phone OTP Verification, Hormuud SMS Logs, Playlist Sources & Import History,
-- User Preferences, Playback Sessions, Subscription History, Reports, and RLS
-- Run in Supabase SQL Editor after 0001, 0002, and 0003.
-- ============================================================================

-- 1. Extend roles to support both canonical and alias slugs
INSERT INTO public.roles (slug, name, permissions) VALUES
  ('super_admin', 'Super Admin', '["*"]'::jsonb),
  ('admin', 'Admin', '["users:*","channels:*","movies:*","series:*","payments:read","analytics:read","notifications:*"]'::jsonb),
  ('content_manager', 'Content Manager', '["movies:*","series:*","episodes:*","uploads:*","categories:*","playlists:*"]'::jsonb),
  ('support', 'Support', '["users:read","users:suspend","payments:read","subscriptions:read","notifications:send","reports:read"]'::jsonb),
  ('user', 'User', '["catalog:read","playback:authorize","downloads:authorize","profile:self"]'::jsonb)
ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, permissions = EXCLUDED.permissions;

-- 2. Extend profiles for E.164 phone verification and login telemetry
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS phone_number TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS phone_verified BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_profiles_phone_number ON public.profiles(phone_number);

-- Prevent authenticated customers from spoofing phone_verified or role_id directly via PostgREST
CREATE OR REPLACE FUNCTION public.prevent_customer_privilege_escalation()
RETURNS TRIGGER AS $$
BEGIN
  IF current_setting('request.jwt.claim.role', true) = 'authenticated' THEN
    IF NEW.role_id IS DISTINCT FROM OLD.role_id THEN
      RAISE EXCEPTION 'Customers cannot change their own role.';
    END IF;
    IF NEW.account_status IS DISTINCT FROM OLD.account_status THEN
      RAISE EXCEPTION 'Customers cannot change their own account status.';
    END IF;
    IF NEW.phone_verified IS DISTINCT FROM OLD.phone_verified THEN
      RAISE EXCEPTION 'Customers cannot directly modify phone verification status.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3. Extend movies, episodes, and channels with streaming metadata and playlist source distinction
ALTER TABLE public.movies
  ADD COLUMN IF NOT EXISTS stream_url TEXT,
  ADD COLUMN IF NOT EXISTS age_rating TEXT NOT NULL DEFAULT 'PG-13',
  ADD COLUMN IF NOT EXISTS file_size_mb INTEGER NOT NULL DEFAULT 0;

ALTER TABLE public.episodes
  ADD COLUMN IF NOT EXISTS stream_url TEXT;

-- 4. Playlist repositories & import history (separating GitHub test sources vs licensed providers)
CREATE TABLE IF NOT EXISTS public.channel_playlists (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  source_label TEXT NOT NULL DEFAULT 'GitHub Playlist Source',
  playlist_url TEXT,
  source_kind TEXT NOT NULL DEFAULT 'GITHUB_TEST' CHECK (source_kind IN ('GITHUB_TEST', 'LICENSED_PROVIDER', 'MANUAL_UPLOAD')),
  license_type TEXT NOT NULL DEFAULT 'TEST_CHANNEL' CHECK (license_type IN ('TEST_CHANNEL', 'LICENSED_CHANNEL')),
  is_active BOOLEAN NOT NULL DEFAULT true,
  channel_count INTEGER NOT NULL DEFAULT 0,
  last_imported_at TIMESTAMPTZ,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.playlist_imports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  playlist_id UUID REFERENCES public.channel_playlists(id) ON DELETE SET NULL,
  source_url TEXT,
  status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('pending', 'completed', 'partial', 'failed')),
  total_entries INTEGER NOT NULL DEFAULT 0,
  imported_count INTEGER NOT NULL DEFAULT 0,
  duplicate_count INTEGER NOT NULL DEFAULT 0,
  invalid_count INTEGER NOT NULL DEFAULT 0,
  error_summary JSONB NOT NULL DEFAULT '[]'::jsonb,
  imported_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.channels
  ADD COLUMN IF NOT EXISTS playlist_id UUID REFERENCES public.channel_playlists(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS is_published BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS license_type TEXT NOT NULL DEFAULT 'TEST_CHANNEL'
    CHECK (license_type IN ('TEST_CHANNEL', 'LICENSED_CHANNEL'));

CREATE INDEX IF NOT EXISTS idx_channels_playlist_id ON public.channels(playlist_id);
CREATE INDEX IF NOT EXISTS idx_channels_license_published ON public.channels(license_type, is_published);

CREATE TABLE IF NOT EXISTS public.channel_access_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  channel_id UUID NOT NULL REFERENCES public.channels(id) ON DELETE CASCADE,
  allowed_plan_codes TEXT[] NOT NULL DEFAULT ARRAY['free', 'weekly', 'monthly', 'yearly'],
  allowed_countries TEXT[] NOT NULL DEFAULT ARRAY['Global'],
  requires_verified_phone BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (channel_id)
);

-- 5. User preferences, playback sessions, subscription history, and user reports
CREATE TABLE IF NOT EXISTS public.user_preferences (
  profile_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  preferred_language TEXT NOT NULL DEFAULT 'en' CHECK (preferred_language IN ('en', 'so')),
  video_quality TEXT NOT NULL DEFAULT 'auto' CHECK (video_quality IN ('auto', '1080p', '720p', '480p')),
  wifi_only_downloads BOOLEAN NOT NULL DEFAULT true,
  data_saver BOOLEAN NOT NULL DEFAULT false,
  push_notifications_enabled BOOLEAN NOT NULL DEFAULT true,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.playback_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  content_type TEXT NOT NULL CHECK (content_type IN ('movie', 'episode', 'channel')),
  content_id TEXT NOT NULL,
  device_name TEXT,
  ip_address TEXT,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ended_at TIMESTAMPTZ,
  watch_seconds INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.subscription_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  plan_code TEXT NOT NULL,
  event_type TEXT NOT NULL CHECK (event_type IN ('activated', 'renewed', 'upgraded', 'cancelled', 'expired')),
  payment_id UUID REFERENCES public.payments(id) ON DELETE SET NULL,
  effective_from TIMESTAMPTZ NOT NULL DEFAULT now(),
  effective_until TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.user_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  target_type TEXT NOT NULL CHECK (target_type IN ('channel', 'movie', 'series', 'playback', 'account', 'other')),
  target_id TEXT,
  reason TEXT NOT NULL,
  details TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_review', 'resolved', 'dismissed')),
  resolved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 6. Phone OTP Verification Logs (NEVER store plaintext OTP — hash only!) & Hormuud SMS Delivery Logs
CREATE TABLE IF NOT EXISTS public.otp_verification_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  phone_number TEXT NOT NULL,
  purpose TEXT NOT NULL CHECK (purpose IN ('phone_verification', 'password_reset', 'security_alert')),
  otp_hash TEXT NOT NULL,
  otp_salt TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 5,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  ip_address TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_otp_phone_purpose_created
  ON public.otp_verification_logs(phone_number, purpose, created_at DESC);

CREATE TABLE IF NOT EXISTS public.sms_delivery_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  recipient_phone TEXT NOT NULL,
  purpose TEXT NOT NULL,
  provider_name TEXT NOT NULL,
  is_mock_mode BOOLEAN NOT NULL DEFAULT true,
  status TEXT NOT NULL CHECK (status IN ('queued', 'sent', 'mock_sent', 'failed')),
  provider_message_id TEXT,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sms_logs_created ON public.sms_delivery_logs(created_at DESC);

CREATE TABLE IF NOT EXISTS public.notification_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  notification_id UUID REFERENCES public.notifications(id) ON DELETE CASCADE,
  profile_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  delivery_channel TEXT NOT NULL CHECK (delivery_channel IN ('in_app', 'push', 'sms')),
  status TEXT NOT NULL DEFAULT 'sent',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 7. Strict Row Level Security on all new tables
ALTER TABLE public.channel_playlists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.playlist_imports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.channel_access_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.playback_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.otp_verification_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sms_delivery_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_logs ENABLE ROW LEVEL SECURITY;

-- Users can manage only their own preferences & submit/read their own reports & read own history
DROP POLICY IF EXISTS "Users manage own preferences" ON public.user_preferences;
CREATE POLICY "Users manage own preferences" ON public.user_preferences
  FOR ALL USING (
    profile_id IN (SELECT id FROM public.profiles WHERE auth_user_id = auth.uid())
  )
  WITH CHECK (
    profile_id IN (SELECT id FROM public.profiles WHERE auth_user_id = auth.uid())
  );

DROP POLICY IF EXISTS "Users read own playback sessions" ON public.playback_sessions;
CREATE POLICY "Users read own playback sessions" ON public.playback_sessions
  FOR SELECT USING (
    profile_id IN (SELECT id FROM public.profiles WHERE auth_user_id = auth.uid())
  );

DROP POLICY IF EXISTS "Users read own subscription history" ON public.subscription_history;
CREATE POLICY "Users read own subscription history" ON public.subscription_history
  FOR SELECT USING (
    profile_id IN (SELECT id FROM public.profiles WHERE auth_user_id = auth.uid())
  );

DROP POLICY IF EXISTS "Users manage own reports" ON public.user_reports;
CREATE POLICY "Users manage own reports" ON public.user_reports
  FOR ALL USING (
    profile_id IN (SELECT id FROM public.profiles WHERE auth_user_id = auth.uid())
  )
  WITH CHECK (
    profile_id IN (SELECT id FROM public.profiles WHERE auth_user_id = auth.uid())
  );

-- otp_verification_logs, sms_delivery_logs, channel_playlists, playlist_imports,
-- channel_access_rules, notification_logs have NO anon/authenticated policies:
-- only trusted server-side NestJS services using SUPABASE_SECRET_KEY can access them.
