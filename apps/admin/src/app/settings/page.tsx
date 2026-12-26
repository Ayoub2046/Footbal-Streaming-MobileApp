'use client';

import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Image as ImageIcon,
  Loader2,
  Settings as SettingsIcon,
  ShieldCheck,
  Sparkles,
  UploadCloud,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { StatusBadge } from '@/components/StatusBadge';
import {
  adminUploadMediaFile,
  fetchAdminAppBranding,
  updateAdminAppBranding,
} from '@/services/apiClient';
import { useAdmin } from '@/state/AdminContext';

export default function SettingsAdminPage() {
  const { settings, updateSettings, apiSynced } = useAdmin();
  const [savedNotice, setSavedNotice] = useState(false);

  // Dynamic Mobile Welcome & Home Background Branding State
  const welcomeFileRef = useRef<HTMLInputElement>(null);
  const homeFileRef = useRef<HTMLInputElement>(null);
  const [welcomeBgUrl, setWelcomeBgUrl] = useState('/images/welcome-stadium.jpg');
  const [homeBgUrl, setHomeBgUrl] = useState('/images/hero-champions.jpg');
  const [heroTitle, setHeroTitle] = useState('World Football Superstars Live');
  const [heroSubtitle, setHeroSubtitle] = useState(
    'Ronaldo, Messi, Mbappe & Yamal — Watch Live M3U TV & Movies'
  );
  const [uploadingSlot, setUploadingSlot] = useState<'welcome' | 'home' | null>(null);
  const [savingBranding, setSavingBranding] = useState(false);
  const [brandingBanner, setBrandingBanner] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  useEffect(() => {
    fetchAdminAppBranding()
      .then((cfg) => {
        if (cfg.welcomeBackgroundUrl) setWelcomeBgUrl(cfg.welcomeBackgroundUrl);
        if (cfg.homeBackgroundUrl) setHomeBgUrl(cfg.homeBackgroundUrl);
        if (cfg.heroTitle) setHeroTitle(cfg.heroTitle);
        if (cfg.heroSubtitle) setHeroSubtitle(cfg.heroSubtitle);
      })
      .catch(() => {});
  }, []);

  const handleUploadBrandingImage = async (
    file: File | undefined,
    slot: 'welcome' | 'home'
  ) => {
    if (!file) return;
    setUploadingSlot(slot);
    setBrandingBanner(null);
    try {
      const uploaded = await adminUploadMediaFile(file, 'branding');
      const cacheBustedUrl = `${uploaded.publicUrl}?v=${Date.now()}`;
      if (slot === 'welcome') {
        setWelcomeBgUrl(cacheBustedUrl);
      } else {
        setHomeBgUrl(cacheBustedUrl);
      }
      setBrandingBanner({
        type: 'ok',
        text: `Uploaded ${file.name} to Supabase Storage! Click "Publish Background Live to Mobile App" to apply immediately.`,
      });
    } catch (err) {
      setBrandingBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed uploading branding image.',
      });
    } finally {
      setUploadingSlot(null);
    }
  };

  const handlePublishBranding = async () => {
    setSavingBranding(true);
    setBrandingBanner(null);
    try {
      const updated = await updateAdminAppBranding({
        welcomeBackgroundUrl: welcomeBgUrl.trim(),
        homeBackgroundUrl: homeBgUrl.trim(),
        heroTitle: heroTitle.trim(),
        heroSubtitle: heroSubtitle.trim(),
      });
      setWelcomeBgUrl(updated.welcomeBackgroundUrl);
      setHomeBgUrl(updated.homeBackgroundUrl);
      setBrandingBanner({
        type: 'ok',
        text: 'Published live to Supabase! Pull down to refresh or reopen the SomStream Mobile APK to see the updated Welcome & Home backgrounds immediately.',
      });
    } catch (err) {
      setBrandingBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed saving branding settings.',
      });
    } finally {
      setSavingBranding(false);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-extrabold text-white tracking-tight">Settings</h1>
        <p className="text-sm text-slate-400 mt-0.5">
          Mobile App Home &amp; Welcome background branding, platform policies, offline download
          defaults, and live Supabase backend status
        </p>
      </div>

      {/* Live Mobile Home & Welcome Background Editor */}
      <div className="rounded-2xl bg-[#171D35] border border-violet-500/30 p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-violet-400" />
              Mobile First Page (Welcome) &amp; Home Hero Background
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Changes publish directly to Supabase Storage and update the Android APK live without
              rebuilding.
            </p>
          </div>
          <StatusBadge label="LIVE SYNC TO APK" tone="success" />
        </div>

        {brandingBanner ? (
          <div
            className={`p-3.5 rounded-xl border text-xs flex items-center gap-2 font-semibold ${
              brandingBanner.type === 'ok'
                ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-200'
                : 'bg-red-500/15 border-red-500/35 text-red-200'
            }`}
          >
            {brandingBanner.type === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
            )}
            <span>{brandingBanner.text}</span>
          </div>
        ) : null}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Welcome First Page Background */}
          <div className="rounded-xl bg-[#11162A] border border-white/[0.08] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-white flex items-center gap-1.5">
                <ImageIcon className="w-3.5 h-3.5 text-violet-400" />
                First Page (Welcome) Poster
              </span>
              <input
                ref={welcomeFileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => void handleUploadBrandingImage(e.target.files?.[0], 'welcome')}
              />
              <button
                type="button"
                disabled={uploadingSlot !== null}
                onClick={() => welcomeFileRef.current?.click()}
                className="px-3 py-1.5 rounded-lg bg-violet-600/20 border border-violet-500/40 text-[11px] font-bold text-violet-200 hover:bg-violet-600/30 flex items-center gap-1.5 cursor-pointer"
              >
                {uploadingSlot === 'welcome' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <UploadCloud className="w-3.5 h-3.5" />
                )}
                Upload New Image
              </button>
            </div>
            <div className="relative h-52 rounded-xl overflow-hidden bg-[#080B18] border border-white/10">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={welcomeBgUrl}
                alt="Welcome background preview"
                className="w-full h-full object-cover"
              />
            </div>
            <input
              type="text"
              value={welcomeBgUrl}
              onChange={(e) => setWelcomeBgUrl(e.target.value)}
              placeholder="https://... image URL"
              className="w-full rounded-lg bg-[#080B18] border border-white/10 px-3 py-2 text-xs font-mono text-slate-300"
            />
          </div>

          {/* Home Hero Banner Background */}
          <div className="rounded-xl bg-[#11162A] border border-white/[0.08] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-white flex items-center gap-1.5">
                <ImageIcon className="w-3.5 h-3.5 text-blue-400" />
                Home Page Hero Banner
              </span>
              <input
                ref={homeFileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => void handleUploadBrandingImage(e.target.files?.[0], 'home')}
              />
              <button
                type="button"
                disabled={uploadingSlot !== null}
                onClick={() => homeFileRef.current?.click()}
                className="px-3 py-1.5 rounded-lg bg-blue-600/20 border border-blue-500/40 text-[11px] font-bold text-blue-200 hover:bg-blue-600/30 flex items-center gap-1.5 cursor-pointer"
              >
                {uploadingSlot === 'home' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <UploadCloud className="w-3.5 h-3.5" />
                )}
                Upload New Image
              </button>
            </div>
            <div className="relative h-52 rounded-xl overflow-hidden bg-[#080B18] border border-white/10">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={homeBgUrl}
                alt="Home hero background preview"
                className="w-full h-full object-cover"
              />
            </div>
            <input
              type="text"
              value={homeBgUrl}
              onChange={(e) => setHomeBgUrl(e.target.value)}
              placeholder="https://... image URL"
              className="w-full rounded-lg bg-[#080B18] border border-white/10 px-3 py-2 text-xs font-mono text-slate-300"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block text-slate-300 font-semibold mb-1.5">Home Hero Title</label>
            <input
              type="text"
              value={heroTitle}
              onChange={(e) => setHeroTitle(e.target.value)}
              className="w-full rounded-xl bg-[#11162A] border border-white/10 px-3.5 py-2.5 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-slate-300 font-semibold mb-1.5">Home Hero Subtitle</label>
            <input
              type="text"
              value={heroSubtitle}
              onChange={(e) => setHeroSubtitle(e.target.value)}
              className="w-full rounded-xl bg-[#11162A] border border-white/10 px-3.5 py-2.5 text-sm text-white"
            />
          </div>
        </div>

        <button
          type="button"
          disabled={savingBranding || uploadingSlot !== null}
          onClick={() => void handlePublishBranding()}
          className="px-6 py-2.5 rounded-xl som-gradient-btn text-sm font-bold text-white cursor-pointer flex items-center gap-2 disabled:opacity-60"
        >
          {savingBranding ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
          {savingBranding
            ? 'Publishing to Supabase...'
            : 'Publish Background Live to Mobile App'}
        </button>
      </div>

      {savedNotice && (
        <div className="p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-500/35 text-xs text-emerald-200 flex items-center gap-2 font-semibold">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          Admin platform settings saved.
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-5">
        <div className="rounded-2xl bg-[#171D35] border border-white/[0.08] p-5 space-y-4">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <SettingsIcon className="w-4 h-4 text-violet-400" />
            Platform &amp; Offline Licensing Defaults
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block text-slate-300 font-semibold mb-1.5">
                Platform Name
              </label>
              <input
                type="text"
                value={settings.platformName}
                onChange={(e) => updateSettings({ platformName: e.target.value })}
                className="w-full rounded-xl bg-[#11162A] border border-white/10 px-3.5 py-2.5 text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-slate-300 font-semibold mb-1.5">
                Support Email
              </label>
              <input
                type="email"
                value={settings.supportEmail}
                onChange={(e) => updateSettings({ supportEmail: e.target.value })}
                className="w-full rounded-xl bg-[#11162A] border border-white/10 px-3.5 py-2.5 text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-slate-300 font-semibold mb-1.5">
                Default Free Movie Offline Expiration (days)
              </label>
              <input
                type="number"
                value={settings.defaultFreeOfflineDays}
                onChange={(e) =>
                  updateSettings({ defaultFreeOfflineDays: Number(e.target.value) || 30 })
                }
                className="w-full rounded-xl bg-[#11162A] border border-white/10 px-3.5 py-2.5 text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-slate-300 font-semibold mb-1.5">
                Video Storage &amp; Transcoding Pipeline
              </label>
              <select
                value={settings.storagePipeline}
                onChange={(e) =>
                  updateSettings({
                    storagePipeline: e.target.value as typeof settings.storagePipeline,
                  })
                }
                className="w-full rounded-xl bg-[#11162A] border border-white/10 px-3.5 py-2.5 text-sm text-white"
              >
                <option value="Supabase Storage + Transcoder Worker">
                  Supabase Storage (Live Bucket: somstream-media)
                </option>
                <option value="S3 + Cloudflare Stream (Pre-signed)">
                  S3 + Cloudflare Stream (Pre-signed)
                </option>
              </select>
            </div>
          </div>

          <div className="space-y-2.5 pt-2 border-t border-white/[0.06] text-xs">
            {[
              {
                label: 'Enforce DRM & Protected Local Vault for Offline Downloads',
                val: settings.enforceDrmForDownloads,
                key: 'enforceDrmForDownloads' as const,
              },
              {
                label: 'Allow Free Tier Users to Download Eligible Free Movies',
                val: settings.allowFreeTierDownloads,
                key: 'allowFreeTierDownloads' as const,
              },
              {
                label: 'Require Email Verification for New Accounts',
                val: settings.requireEmailVerification,
                key: 'requireEmailVerification' as const,
              },
              {
                label: 'Maintenance Mode (Show Maintenance Notice on Mobile)',
                val: settings.maintenanceMode,
                key: 'maintenanceMode' as const,
              },
            ].map((item) => (
              <label
                key={item.key}
                className="flex items-center justify-between py-1 cursor-pointer"
              >
                <span className="text-slate-200 font-medium">{item.label}</span>
                <input
                  type="checkbox"
                  checked={item.val}
                  onChange={(e) => updateSettings({ [item.key]: e.target.checked })}
                  className="accent-violet-600 w-4 h-4"
                />
              </label>
            ))}
          </div>
        </div>

        {/* Live Supabase & NestJS Connection Status */}
        <div className="rounded-2xl bg-[#171D35] border border-white/[0.08] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Database className="w-4 h-4 text-emerald-400" />
              Live NestJS &amp; Supabase PostgreSQL Backend
            </h2>
            <StatusBadge
              label={apiSynced ? 'LIVE SUPABASE CONNECTED' : 'API OFFLINE'}
              tone={apiSynced ? 'success' : 'warning'}
            />
          </div>

          <div>
            <label className="block text-xs text-slate-300 font-semibold mb-1.5">
              NestJS Backend API Endpoint
            </label>
            <input
              type="text"
              value={settings.apiBaseUrl}
              onChange={(e) => updateSettings({ apiBaseUrl: e.target.value })}
              className="w-full rounded-xl bg-[#11162A] border border-white/10 px-3.5 py-2.5 text-sm font-mono text-violet-300"
            />
          </div>

          <div className="p-3.5 rounded-xl bg-[#11162A] border border-white/[0.06] flex items-start gap-3 text-xs text-slate-300">
            <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            <span>
              Supabase <code className="text-emerald-300">secret</code> keys, payment webhook
              secrets, and external channel provider keys live strictly in server-side environment
              variables and are never bundled into the mobile app.
            </span>
          </div>
        </div>

        <button
          type="submit"
          className="px-6 py-2.5 rounded-xl som-gradient-btn text-sm font-bold text-white cursor-pointer"
        >
          Save Platform Settings
        </button>
      </form>
    </div>
  );
}
