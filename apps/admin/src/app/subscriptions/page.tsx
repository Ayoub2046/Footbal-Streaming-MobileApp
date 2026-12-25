'use client';

import { CheckCircle2, Crown, DollarSign, Users } from 'lucide-react';
import React, { useState } from 'react';
import { StatusBadge } from '@/components/StatusBadge';
import { useAdmin } from '@/state/AdminContext';

export default function SubscriptionsAdminPage() {
  const { plans, updatePlan } = useAdmin();
  const [savedId, setSavedId] = useState<string | null>(null);

  const totalSubscribers = plans.reduce((s, p) => s + p.activeSubscribers, 0);
  const totalMrr = plans.reduce((s, p) => s + p.monthlyRevenueUsd, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">
            Subscriptions
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Configure Free, Weekly, Monthly, and Yearly plans, device limits, and offline download quotas
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <div className="px-3.5 py-2 rounded-xl bg-[#171D35] border border-white/10">
            <span className="text-slate-400 mr-1.5">Total Subscribers:</span>
            <strong className="text-white">{totalSubscribers.toLocaleString()}</strong>
          </div>
          <div className="px-3.5 py-2 rounded-xl bg-[#171D35] border border-white/10">
            <span className="text-slate-400 mr-1.5">Monthly Recurring:</span>
            <strong className="text-emerald-400">${totalMrr.toLocaleString()}</strong>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {plans.map((plan) => (
          <div
            key={plan.id}
            className="rounded-2xl bg-[#171D35] border border-white/[0.08] p-5 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Crown
                    className={`w-4 h-4 ${
                      plan.id === 'free' ? 'text-emerald-400' : 'text-amber-300'
                    }`}
                  />
                  <h2 className="text-lg font-extrabold text-white">{plan.name}</h2>
                  <StatusBadge
                    label={plan.active ? 'ACTIVE' : 'PAUSED'}
                    tone={plan.active ? 'success' : 'neutral'}
                  />
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  <Users className="w-3.5 h-3.5 inline mr-1 text-violet-400" />
                  {plan.activeSubscribers.toLocaleString()} users •{' '}
                  <DollarSign className="w-3.5 h-3.5 inline text-emerald-400" />
                  {plan.monthlyRevenueUsd.toLocaleString()}/mo MRR
                </p>
              </div>

              <button
                type="button"
                onClick={() => updatePlan(plan.id, { active: !plan.active })}
                className="px-3 py-1.5 rounded-xl bg-[#11162A] border border-white/10 text-xs font-semibold text-slate-200 hover:border-violet-500/50 cursor-pointer"
              >
                {plan.active ? 'Pause Plan' : 'Activate'}
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block text-slate-400 mb-1">Price (USD)</label>
                <input
                  type="number"
                  step="0.01"
                  value={plan.priceUsd}
                  disabled={plan.id === 'free'}
                  onChange={(e) => {
                    updatePlan(plan.id, { priceUsd: Number(e.target.value) || 0 });
                    setSavedId(plan.id);
                  }}
                  className="w-full rounded-xl bg-[#11162A] border border-white/10 px-3 py-2 text-white disabled:opacity-50"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Max Downloads</label>
                <input
                  type="number"
                  value={plan.maxOfflineDownloads}
                  onChange={(e) => {
                    updatePlan(plan.id, {
                      maxOfflineDownloads: Number(e.target.value) || 0,
                    });
                    setSavedId(plan.id);
                  }}
                  className="w-full rounded-xl bg-[#11162A] border border-white/10 px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Max Devices</label>
                <input
                  type="number"
                  min={1}
                  value={plan.maxDevices}
                  onChange={(e) => {
                    updatePlan(plan.id, { maxDevices: Number(e.target.value) || 1 });
                    setSavedId(plan.id);
                  }}
                  className="w-full rounded-xl bg-[#11162A] border border-white/10 px-3 py-2 text-white"
                />
              </div>
            </div>

            <ul className="space-y-1.5 pt-2 border-t border-white/[0.06]">
              {plan.features.map((feat) => (
                <li key={feat} className="text-xs text-slate-300 flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>

            {savedId === plan.id && (
              <p className="text-[11px] font-semibold text-emerald-400">
                Plan configuration updated in session.
              </p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
