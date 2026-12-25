-- ============================================================================
-- SomStream — Migration 0003: RBAC Permissions, EVC Plus Payments,
-- IPTV Channel Lifecycle States, Sessions, and Hardened Supabase RLS
-- ============================================================================

-- 1. Granular permissions table
CREATE TABLE IF NOT EXISTS public.permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL,
  description TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.role_permissions (
  role_id UUID NOT NULL REFERENCES public.roles(id) ON DELETE CASCADE,
  permission_id UUID NOT NULL REFERENCES public.permissions(id) ON DELETE CASCADE,
  PRIMARY KEY (role_id, permission_id)
);

-- Seed standardized production roles
INSERT INTO public.roles (slug, name, permissions) VALUES
  ('super_admin', 'Super Admin', '["*"]'::jsonb),
  ('admin', 'Admin', '["users:*","channels:*","movies:*","series:*","payments:read","analytics:read","notifications:*"]'::jsonb),
  ('content_manager', 'Content Manager', '["movies:*","series:*","episodes:*","uploads:*","categories:*"]'::jsonb),
  ('support_agent', 'Support Agent', '["users:read","users:suspend","payments:read","subscriptions:read","notifications:send"]'::jsonb),
  ('customer', 'Customer', '["catalog:read","playback:authorize","downloads:authorize","profile:self"]'::jsonb)
ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, permissions = EXCLUDED.permissions;

INSERT INTO public.permissions (code, description) VALUES
  ('platform:settings', 'Manage platform & EVC merchant configuration'),
  ('roles:manage', 'Assign and revoke administrator roles'),
  ('channels:manage', 'Import, test, approve, and disable TV channels'),
  ('movies:manage', 'Upload, publish, and configure movie access/offline permissions'),
  ('series:manage', 'Create and manage series, seasons, and episodes'),
  ('payments:read', 'View customer transactions and reconciliation logs'),
  ('users:manage', 'Inspect and suspend/reactivate customer accounts'),
  ('audit:read', 'Inspect immutable security audit logs')
ON CONFLICT (code) DO NOTHING;

-- 2. User sessions (refresh token rotation & server-side session revocation)
CREATE TABLE IF NOT EXISTS public.user_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  refresh_token_hash TEXT UNIQUE NOT NULL,
  device_name TEXT NOT NULL DEFAULT 'Unknown Device',
  ip_address TEXT,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.password_reset_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  code_hash TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Configurable EVC Plus merchant settings (Super Admin only; never exposed with secrets)
CREATE TABLE IF NOT EXISTS public.payment_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_code TEXT UNIQUE NOT NULL DEFAULT 'hormuud_evc_plus',
  merchant_business_name TEXT NOT NULL DEFAULT 'SomStream Media Ltd',
  merchant_receiving_number TEXT NOT NULL DEFAULT '252610000000',
  merchant_id TEXT NOT NULL DEFAULT 'MERCHANT_UNCONFIGURED',
  currency TEXT NOT NULL DEFAULT 'USD',
  merchant_status TEXT NOT NULL DEFAULT 'active' CHECK (merchant_status IN ('active', 'paused', 'disabled')),
  api_integration_status TEXT NOT NULL DEFAULT 'test_mode' CHECK (api_integration_status IN ('not_configured', 'test_mode', 'live_verified')),
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.payment_settings (
  provider_code, merchant_business_name, merchant_receiving_number, merchant_id, currency, merchant_status, api_integration_status
) VALUES (
  'hormuud_evc_plus', 'SomStream Media Ltd', '252610000000', 'MERCHANT_PENDING_HORMUUD', 'USD', 'active', 'test_mode'
) ON CONFLICT (provider_code) DO NOTHING;

-- 4. Extend payments for Hormuud EVC Plus state machine, idempotency & immutable merchant snapshots
ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS idempotency_key TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS payer_phone TEXT,
  ADD COLUMN IF NOT EXISTS provider_transaction_id TEXT,
  ADD COLUMN IF NOT EXISTS merchant_business_name_snapshot TEXT,
  ADD COLUMN IF NOT EXISTS merchant_receiving_number_snapshot TEXT,
  ADD COLUMN IF NOT EXISTS merchant_id_snapshot TEXT,
  ADD COLUMN IF NOT EXISTS is_test_mode BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS failure_reason TEXT,
  ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ;

ALTER TABLE public.payments DROP CONSTRAINT IF EXISTS payments_status_check;
ALTER TABLE public.payments
  ADD CONSTRAINT payments_status_check
  CHECK (status IN ('CREATED', 'PENDING', 'SUCCESS', 'FAILED', 'CANCELLED', 'EXPIRED', 'REFUNDED', 'pending', 'succeeded', 'failed', 'refunded'));

-- 5. Immutable payment_events ledger (webhooks, retries, reconciliations)
CREATE TABLE IF NOT EXISTS public.payment_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id UUID NOT NULL REFERENCES public.payments(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  previous_status TEXT,
  new_status TEXT NOT NULL,
  provider_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  signature_verified BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 6. Extend channels for IPTV-org M3U parsing & health lifecycle states
ALTER TABLE public.channels
  ADD COLUMN IF NOT EXISTS channel_status TEXT NOT NULL DEFAULT 'UNTESTED'
    CHECK (channel_status IN ('ACTIVE', 'OFFLINE', 'UNTESTED', 'BLOCKED', 'NEEDS_REVIEW')),
  ADD COLUMN IF NOT EXISTS language TEXT NOT NULL DEFAULT 'Somali',
  ADD COLUMN IF NOT EXISTS group_title TEXT,
  ADD COLUMN IF NOT EXISTS stream_url TEXT,
  ADD COLUMN IF NOT EXISTS source_type TEXT NOT NULL DEFAULT 'LICENSED_PROVIDER'
    CHECK (source_type IN ('LICENSED_PROVIDER', 'IPTV_ORG_DEV')),
  ADD COLUMN IF NOT EXISTS last_http_status INTEGER,
  ADD COLUMN IF NOT EXISTS last_validation_error TEXT;

-- 7. Hardened Row Level Security (RLS) across all sensitive tables
ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.password_reset_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.series ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seasons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.episodes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_plans ENABLE ROW LEVEL SECURITY;

-- Public catalog reads (only approved/active/published items)
DROP POLICY IF EXISTS "Enabled channels readable" ON public.channels;
CREATE POLICY "Active approved channels readable" ON public.channels
  FOR SELECT USING (is_enabled = true AND channel_status = 'ACTIVE');

CREATE POLICY "Published series readable" ON public.series
  FOR SELECT USING (is_published = true);

CREATE POLICY "Published episodes readable" ON public.episodes
  FOR SELECT USING (is_published = true);

CREATE POLICY "Active subscription plans readable" ON public.subscription_plans
  FOR SELECT USING (is_active = true);

-- Customer self-access policies (read-only on subscriptions & payments; NO self-promotion)
CREATE POLICY "Users read own subscriptions" ON public.subscriptions
  FOR SELECT USING (
    profile_id IN (SELECT id FROM public.profiles WHERE auth_user_id = auth.uid())
  );

CREATE POLICY "Users read own payments" ON public.payments
  FOR SELECT USING (
    profile_id IN (SELECT id FROM public.profiles WHERE auth_user_id = auth.uid())
  );

CREATE POLICY "Users read own notifications" ON public.notifications
  FOR SELECT USING (
    profile_id IS NULL OR profile_id IN (SELECT id FROM public.profiles WHERE auth_user_id = auth.uid())
  );

CREATE POLICY "Users read own devices" ON public.devices
  FOR SELECT USING (
    profile_id IN (SELECT id FROM public.profiles WHERE auth_user_id = auth.uid())
  );

-- Explicit safe profile update policy: customer can update full_name/language_code ONLY,
-- never role_id or account_status (enforced via trigger below)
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
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_prevent_profile_escalation ON public.profiles;
CREATE TRIGGER trg_prevent_profile_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_customer_privilege_escalation();

-- Note: payment_settings, payment_events, user_sessions, password_reset_tokens,
-- channel_providers, media_assets, playback_entitlements, and audit_logs have RLS enabled
-- with NO anon/authenticated policies. Only trusted NestJS server-side services using
-- service_role credentials can read/write them.

CREATE INDEX IF NOT EXISTS idx_payments_profile_status ON public.payments(profile_id, status);
CREATE INDEX IF NOT EXISTS idx_payment_events_payment_id ON public.payment_events(payment_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_channels_status_lang ON public.channels(channel_status, language);
CREATE INDEX IF NOT EXISTS idx_user_sessions_profile ON public.user_sessions(profile_id, revoked_at);
