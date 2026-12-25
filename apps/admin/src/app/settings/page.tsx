'use client';

import { CheckCircle2, Database, Settings as SettingsIcon, ShieldCheck } from 'lucide-react';
import React, { useState } from 'react';
import { StatusBadge } from '@/components/StatusBadge';
import { useAdmin } from '@/state/AdminContext';

export default function SettingsAdminPage() {
  const { settings, updateSettings } = useAdmin();
  const [savedNotice, setSavedNotice] = useState(false);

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
          Platform policies, offline download DRM defaults, storage pipeline, and Phase 3 backend integration config
        </p>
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
                <option value="S3 + Cloudflare Stream (Pre-signed)">
                  S3 + Cloudflare Stream (Pre-signed)
                </option>
                <option value="Supabase Storage + Transcoder Worker">
                  Supabase Storage + Transcoder Worker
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

        {/* Phase 3 Backend & Database Readiness */}
        <div className="rounded-2xl bg-[#171D35] border border-white/[0.08] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Database className="w-4 h-4 text-emerald-400" />
              Phase 3 NestJS &amp; Supabase PostgreSQL Readiness
            </h2>
            <StatusBadge label="MOCK MODE (PHASE 2)" tone="info" />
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
              Supabase <code className="text-emerald-300">service_role</code> keys, payment webhook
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
