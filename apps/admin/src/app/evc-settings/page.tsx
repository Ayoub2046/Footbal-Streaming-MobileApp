'use client';

import { CheckCircle2, Lock, ShieldAlert, Smartphone } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { StatusBadge } from '@/components/StatusBadge';
import { adminApiFetch } from '@/services/apiClient';

interface MerchantSettingsResponse {
  providerCode: string;
  merchantBusinessName: string;
  merchantReceivingNumber: string;
  merchantId: string;
  currency: string;
  merchantStatus: 'active' | 'paused' | 'disabled';
  apiIntegrationStatus: 'not_configured' | 'test_mode' | 'live_verified';
  credentialsConfigured: boolean;
  isTestMode: boolean;
  updatedAt: string;
  envRequirements: string[];
}

export default function EvcMerchantSettingsPage() {
  const [form, setForm] = useState<MerchantSettingsResponse | null>(null);
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    adminApiFetch<MerchantSettingsResponse>('/api/admin/payment-settings')
      .then((data) => setForm(data))
      .catch((err) =>
        setBanner({
          type: 'err',
          text: err instanceof Error ? err.message : 'Unable to load EVC merchant settings.',
        })
      );
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    setBanner(null);
    try {
      const updated = await adminApiFetch<MerchantSettingsResponse>(
        '/api/admin/payment-settings',
        {
          method: 'PATCH',
          body: {
            merchantBusinessName: form.merchantBusinessName,
            merchantReceivingNumber: form.merchantReceivingNumber,
            merchantId: form.merchantId,
            currency: form.currency,
            merchantStatus: form.merchantStatus,
            apiIntegrationStatus: form.apiIntegrationStatus,
          },
        }
      );
      setForm(updated);
      setBanner({
        type: 'ok',
        text: 'Hormuud EVC Plus merchant settings updated & audit-logged. Historical transaction snapshots remain unchanged.',
      });
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to save merchant settings.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">
            Hormuud EVC Plus Merchant Settings
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Super Admin configuration for merchant receiving identity, currency, and integration status
          </p>
        </div>
        {form && (
          <StatusBadge
            label={form.isTestMode ? 'TEST MODE' : 'LIVE VERIFIED'}
            tone={form.isTestMode ? 'warning' : 'success'}
            dot
          />
        )}
      </div>

      <div className="rounded-2xl bg-amber-500/10 border border-amber-500/30 p-4 flex items-start gap-3 text-xs text-slate-200">
        <ShieldAlert className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-bold text-white">
            Immutable Historical Accounting &amp; Secret Isolation
          </p>
          <p className="text-slate-300">
            Changing the receiving number or business name applies only to future checkout
            orders; historical payment records preserve their original merchant snapshot.
            Sensitive API keys and webhook secrets live strictly in backend server environment
            variables (never in this browser UI or the mobile APK).
          </p>
        </div>
      </div>

      {banner && (
        <div
          className={`p-3.5 rounded-2xl border text-xs font-semibold flex items-center gap-2 ${
            banner.type === 'ok'
              ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-200'
              : 'bg-red-500/15 border-red-500/35 text-red-200'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{banner.text}</span>
        </div>
      )}

      {form && (
        <form onSubmit={handleSave} className="space-y-5">
          <div className="rounded-2xl bg-[#171D35] border border-white/[0.08] p-5 space-y-4">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-violet-400" />
              Merchant Receiving Identity
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block text-slate-300 font-semibold mb-1.5">
                  Merchant Business Name
                </label>
                <input
                  type="text"
                  value={form.merchantBusinessName}
                  onChange={(e) =>
                    setForm({ ...form, merchantBusinessName: e.target.value })
                  }
                  className="w-full rounded-xl bg-[#11162A] border border-white/10 px-3.5 py-2.5 text-sm text-white"
                  required
                />
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1.5">
                  Merchant Receiving Number (EVC Plus)
                </label>
                <input
                  type="text"
                  value={form.merchantReceivingNumber}
                  onChange={(e) =>
                    setForm({ ...form, merchantReceivingNumber: e.target.value })
                  }
                  className="w-full rounded-xl bg-[#11162A] border border-white/10 px-3.5 py-2.5 text-sm font-mono text-white"
                  required
                />
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1.5">
                  Hormuud Merchant ID
                </label>
                <input
                  type="text"
                  value={form.merchantId}
                  onChange={(e) => setForm({ ...form, merchantId: e.target.value })}
                  className="w-full rounded-xl bg-[#11162A] border border-white/10 px-3.5 py-2.5 text-sm font-mono text-violet-300"
                  required
                />
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1.5">
                  Settlement Currency
                </label>
                <select
                  value={form.currency}
                  onChange={(e) => setForm({ ...form, currency: e.target.value })}
                  className="w-full rounded-xl bg-[#11162A] border border-white/10 px-3.5 py-2.5 text-sm text-white"
                >
                  <option value="USD">USD ($)</option>
                  <option value="SOS">SOS</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1.5">
                  Merchant Status
                </label>
                <select
                  value={form.merchantStatus}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      merchantStatus: e.target.value as MerchantSettingsResponse['merchantStatus'],
                    })
                  }
                  className="w-full rounded-xl bg-[#11162A] border border-white/10 px-3.5 py-2.5 text-sm text-white"
                >
                  <option value="active">Active (Accepting Checkout)</option>
                  <option value="paused">Paused</option>
                  <option value="disabled">Disabled</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1.5">
                  API Integration Status
                </label>
                <select
                  value={form.apiIntegrationStatus}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      apiIntegrationStatus: e.target
                        .value as MerchantSettingsResponse['apiIntegrationStatus'],
                    })
                  }
                  className="w-full rounded-xl bg-[#11162A] border border-white/10 px-3.5 py-2.5 text-sm text-white"
                >
                  <option value="not_configured">Not Configured</option>
                  <option value="test_mode">Test Mode (Non-Production Only)</option>
                  <option value="live_verified">Live Verified (Official Hormuud API)</option>
                </select>
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-[#171D35] border border-white/[0.08] p-5 space-y-3">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Lock className="w-4 h-4 text-emerald-400" />
              Backend Server Environment Variables Required for Go-Live
            </h2>
            <div className="flex flex-wrap gap-2">
              {form.envRequirements.map((envVar) => (
                <code
                  key={envVar}
                  className="px-3 py-1.5 rounded-xl bg-[#11162A] border border-white/10 text-xs font-mono text-violet-300"
                >
                  {envVar}
                </code>
              ))}
            </div>
            <p className="text-xs text-slate-400">
              Server credentials configured:{' '}
              <strong className={form.credentialsConfigured ? 'text-emerald-400' : 'text-amber-300'}>
                {form.credentialsConfigured ? 'Yes' : 'Pending official Hormuud credentials'}
              </strong>
            </p>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2.5 rounded-xl som-gradient-btn text-sm font-bold text-white cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save EVC Merchant Settings (Audited)'}
          </button>
        </form>
      )}
    </div>
  );
}
