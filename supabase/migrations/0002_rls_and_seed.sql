-- ============================================================================
-- SomStream — Row Level Security (RLS) & Seed Data
-- Enforces strict isolation: provider credentials and admin audit logs are
-- NEVER readable by anon or regular authenticated mobile users.
-- ============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.channel_providers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.channels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.movies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.downloads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.favorites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.watch_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.playback_entitlements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Public catalog read policies (published/enabled items only; no secret columns)
CREATE POLICY "Published movies readable" ON public.movies
  FOR SELECT USING (is_published = true);

CREATE POLICY "Enabled channels readable" ON public.channels
  FOR SELECT USING (is_enabled = true);

-- User-owned data policies
CREATE POLICY "Users read own profile" ON public.profiles
  FOR SELECT USING (auth.uid() = auth_user_id);

CREATE POLICY "Users read own downloads" ON public.downloads
  FOR SELECT USING (
    profile_id IN (SELECT id FROM public.profiles WHERE auth_user_id = auth.uid())
  );

CREATE POLICY "Users manage own favorites" ON public.favorites
  FOR ALL USING (
    profile_id IN (SELECT id FROM public.profiles WHERE auth_user_id = auth.uid())
  );

CREATE POLICY "Users manage own watch history" ON public.watch_history
  FOR ALL USING (
    profile_id IN (SELECT id FROM public.profiles WHERE auth_user_id = auth.uid())
  );

-- Note: channel_providers, payments writes, playback_entitlements writes, and audit_logs
-- intentionally have NO anon/authenticated policies; access is mediated strictly through
-- the NestJS backend using Supabase service_role credentials and RBAC guards.

-- Seed Roles
INSERT INTO public.roles (slug, name, permissions) VALUES
  ('super_admin', 'Super Admin', '["*"]'::jsonb),
  ('content_manager', 'Content Manager', '["movies:*","series:*","episodes:*","uploads:*"]'::jsonb),
  ('channel_ops', 'Channel Ops', '["channels:*","providers:*","epg:*","sports:*"]'::jsonb),
  ('moderator', 'Moderator', '["users:read","users:suspend","notifications:send"]'::jsonb),
  ('subscriber', 'Subscriber', '["catalog:read","playback:authorize","downloads:authorize"]'::jsonb)
ON CONFLICT (slug) DO NOTHING;

-- Seed Subscription Plans
INSERT INTO public.subscription_plans (code, name, description, price_cents, duration_days, max_offline_downloads, max_concurrent_devices, features) VALUES
  ('free', 'Free Tier', 'Watch free Live TV and admin-uploaded FREE movies.', 0, NULL, 3, 1, '["Free Live TV","FREE MOVIES section","Eligible free offline downloads"]'::jsonb),
  ('weekly', 'Weekly Pass', 'Full live sports and premium catalog for 7 days.', 299, 7, 5, 2, '["All Live Sports & TV","Premium Movies & Series","Up to 5 offline downloads"]'::jsonb),
  ('monthly', 'Monthly Premium', 'Complete live sports, movies, series, and offline freedom.', 899, 30, 25, 3, '["All Live TV & Sports","Full HD/4K Cinema","Up to 25 offline downloads","3 devices"]'::jsonb),
  ('yearly', 'Yearly VIP', 'Best value annual access with family sharing.', 7999, 365, 50, 4, '["Everything in Monthly","4 concurrent devices","Extended offline license windows"]'::jsonb)
ON CONFLICT (code) DO NOTHING;

-- Seed Categories
INSERT INTO public.channel_categories (slug, name, sort_order) VALUES
  ('sports', 'Sports', 1),
  ('news', 'News', 2),
  ('entertainment', 'Entertainment', 3),
  ('kids', 'Kids', 4),
  ('documentary', 'Documentary', 5)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.movie_categories (slug, name) VALUES
  ('action', 'Action'),
  ('drama', 'Drama'),
  ('comedy', 'Comedy'),
  ('documentary', 'Documentary'),
  ('adventure', 'Adventure'),
  ('animation', 'Animation')
ON CONFLICT (slug) DO NOTHING;
