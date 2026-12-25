'use client';

import { CreditCard, ShieldCheck, Smartphone, Wallet } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { StatusBadge } from '@/components/StatusBadge';
import { useAdmin } from '@/state/AdminContext';

export default function PaymentsAdminPage() {
  const { payments, plans } = useAdmin();
  const [statusFilter, setStatusFilter] = useState<'All' | 'Succeeded' | 'Refunded'>('All');

  const filtered = useMemo(() => {
    if (statusFilter === 'All') return payments;
    return payments.filter((p) => p.status === statusFilter);
  }, [payments, statusFilter]);

  const totalMrr = plans.reduce((s, p) => s + p.monthlyRevenueUsd, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">Payments</h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Subscription billing ledger and approved payment gateway integration readiness
          </p>
        </div>

        <div className="px-4 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-xs font-bold text-emerald-300">
          Estimated Monthly Revenue: ${totalMrr.toLocaleString()}
        </div>
      </div>

      {/* Approved Payment Providers Interface Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          {
            name: 'Somali Mobile Money',
            detail: 'EVC Plus • Zaad • Sahal (Webhook Ready)',
            icon: Smartphone,
            status: 'INTERFACE READY',
          },
          {
            name: 'Stripe International Cards',
            detail: 'Visa • Mastercard • Apple Pay (Phase 3)',
            icon: CreditCard,
            status: 'INTERFACE READY',
          },
          {
            name: 'Google Play & App Store Billing',
            detail: 'Receipt verification via NestJS API',
            icon: Wallet,
            status: 'INTERFACE READY',
          },
        ].map((gw) => {
          const Icon = gw.icon;
          return (
            <div
              key={gw.name}
              className="rounded-2xl bg-[#171D35] border border-white/[0.08] p-4 space-y-2"
            >
              <div className="flex items-center justify-between">
                <Icon className="w-5 h-5 text-violet-300" />
                <StatusBadge label={gw.status} tone="info" />
              </div>
              <h2 className="text-sm font-bold text-white">{gw.name}</h2>
              <p className="text-xs text-slate-400">{gw.detail}</p>
            </div>
          );
        })}
      </div>

      <div className="rounded-2xl bg-violet-600/10 border border-violet-500/30 p-4 flex items-center gap-3 text-xs text-slate-300">
        <ShieldCheck className="w-5 h-5 text-violet-300 shrink-0" />
        <span>
          No raw card processing occurs client-side. Payment webhooks and receipt validation
          connect in Phase 3 via NestJS &amp; Supabase PostgreSQL.
        </span>
      </div>

      {/* Filter Buttons */}
      <div className="flex gap-2">
        {(['All', 'Succeeded', 'Refunded'] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
              statusFilter === st
                ? 'bg-violet-600 border-violet-500 text-white'
                : 'bg-[#171D35] border-white/10 text-slate-300'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {/* Transactions Table */}
      <div className="rounded-2xl bg-[#171D35] border border-white/[0.08] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/[0.08] bg-[#11162A] text-[11px] font-bold uppercase tracking-wider text-slate-400">
                <th className="py-3.5 px-4">Reference</th>
                <th className="py-3.5 px-4">Customer</th>
                <th className="py-3.5 px-4">Plan</th>
                <th className="py-3.5 px-4">Method</th>
                <th className="py-3.5 px-4">Amount</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] text-sm">
              {filtered.map((tx) => (
                <tr key={tx.id} className="hover:bg-white/[0.02]">
                  <td className="py-3.5 px-4 font-mono text-xs text-violet-300">
                    {tx.referenceId}
                  </td>
                  <td className="py-3.5 px-4">
                    <p className="font-bold text-white">{tx.userName}</p>
                    <p className="text-xs text-slate-400">{tx.userEmail}</p>
                  </td>
                  <td className="py-3.5 px-4 text-xs font-semibold text-slate-200">
                    {tx.planName}
                  </td>
                  <td className="py-3.5 px-4 text-xs text-slate-300">{tx.method}</td>
                  <td className="py-3.5 px-4 font-bold text-white">
                    ${tx.amountUsd.toFixed(2)}
                  </td>
                  <td className="py-3.5 px-4">
                    <StatusBadge
                      label={tx.status}
                      tone={tx.status === 'Succeeded' ? 'success' : 'warning'}
                    />
                  </td>
                  <td className="py-3.5 px-4 text-right text-xs text-slate-400">
                    {tx.createdAt}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
