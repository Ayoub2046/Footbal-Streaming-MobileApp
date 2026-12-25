'use client';

import { CheckCircle2, MessageSquare, RefreshCw, ShieldAlert, XCircle } from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import { StatusBadge } from '@/components/StatusBadge';
import { adminApiFetch } from '@/services/apiClient';

interface SmsGatewayStatus {
  provider: string;
  isMockMode: boolean;
  productionReady: boolean;
  missingCredentials: string[];
  notice: string;
}

interface SmsLogItem {
  id: string;
  profileId: string | null;
  recipientPhone: string;
  purpose: string;
  providerName: string;
  isMockMode: boolean;
  status: 'queued' | 'sent' | 'mock_sent' | 'failed';
  providerMessageId: string | null;
  errorMessage: string | null;
  createdAt: string;
}

export default function SmsLogsPage() {
  const [gateway, setGateway] = useState<SmsGatewayStatus | null>(null);
  const [logs, setLogs] = useState<SmsLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchSmsLogs = useCallback(async () => {
    const data = await adminApiFetch<{
      total: number;
      gateway: SmsGatewayStatus;
      items: SmsLogItem[];
    }>('/api/admin/sms/logs?limit=100');
    return data;
  }, []);

  const handleRefresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchSmsLogs();
      setGateway(data.gateway);
      setLogs(data.items ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load SMS delivery logs.');
    } finally {
      setLoading(false);
    }
  }, [fetchSmsLogs]);

  useEffect(() => {
    let active = true;
    fetchSmsLogs()
      .then((data) => {
        if (!active) return;
        setGateway(data.gateway);
        setLogs(data.items ?? []);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load SMS delivery logs.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchSmsLogs]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight flex items-center gap-2">
            <MessageSquare className="w-6 h-6 text-violet-400" />
            Hormuud SMS &amp; Phone OTP Logs
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Audit trail for phone verification and password-reset OTP dispatches (OTP values are never stored or logged)
          </p>
        </div>

        <button
          onClick={handleRefresh}
          disabled={loading}
          className="px-4 py-2 rounded-xl bg-[#171D35] border border-white/10 text-xs font-semibold text-white hover:border-violet-500/50 transition flex items-center gap-2"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh Logs
        </button>
      </div>

      {gateway && (
        <div
          className={`rounded-2xl p-4 border ${
            gateway.isMockMode
              ? 'bg-amber-500/10 border-amber-500/30 text-amber-200'
              : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              {gateway.isMockMode ? (
                <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0" />
              ) : (
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
              )}
              <div>
                <p className="text-sm font-bold">{gateway.notice}</p>
                <p className="text-xs opacity-80 mt-0.5">
                  Active provider: <span className="font-mono">{gateway.provider}</span>
                  {gateway.missingCredentials.length > 0
                    ? ` • Missing env vars: ${gateway.missingCredentials.join(', ')}`
                    : ''}
                </p>
              </div>
            </div>
            <StatusBadge
              label={gateway.isMockMode ? 'MOCK SMS DEV' : 'HORMUUD LIVE'}
              tone={gateway.isMockMode ? 'warning' : 'free'}
            />
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-xl bg-red-500/10 border border-red-500/30 p-3 text-xs text-red-300 flex items-center gap-2">
          <XCircle className="w-4 h-4 shrink-0" />
          {error}
        </div>
      )}

      <div className="rounded-2xl bg-[#171D35] border border-white/[0.08] overflow-hidden">
        <div className="p-4 border-b border-white/[0.06] flex items-center justify-between">
          <h2 className="text-sm font-bold text-white">Recent SMS Dispatches ({logs.length})</h2>
          <span className="text-[11px] text-slate-400">Phone numbers masked for user privacy</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#11162A] text-slate-400 uppercase text-[10px]">
              <tr>
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Recipient (Masked)</th>
                <th className="px-4 py-3">Purpose</th>
                <th className="px-4 py-3">Provider</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Message Ref</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    {loading
                      ? 'Loading SMS logs from Supabase...'
                      : 'No SMS dispatches recorded yet. Register a user with a phone number or request a password reset OTP.'}
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="hover:bg-white/[0.02]">
                    <td className="px-4 py-3 text-slate-300 whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 font-mono text-white">{log.recipientPhone}</td>
                    <td className="px-4 py-3 text-slate-300">{log.purpose}</td>
                    <td className="px-4 py-3 font-mono text-slate-400">{log.providerName}</td>
                    <td className="px-4 py-3">
                      <StatusBadge
                        label={log.status.toUpperCase()}
                        tone={
                          log.status === 'sent'
                            ? 'free'
                            : log.status === 'mock_sent'
                            ? 'warning'
                            : log.status === 'failed'
                            ? 'live'
                            : 'neutral'
                        }
                      />
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-400">
                      {log.providerMessageId ?? '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
