'use client';

import { RefreshCw, Search, ShieldCheck } from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { StatusBadge } from '@/components/StatusBadge';
import { adminApiFetch } from '@/services/apiClient';

interface AuditLogItem {
  id: string;
  actorEmail: string | null;
  actorRole: string | null;
  action: string;
  resourceType: string;
  resourceId: string | null;
  metadata: Record<string, unknown>;
  ipAddress: string | null;
  createdAt: string;
}

export default function AuditLogsPage() {
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await adminApiFetch<{ items: AuditLogItem[] }>(
        '/api/admin/audit-logs?limit=100'
      );
      setLogs(data.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load audit logs from API.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    adminApiFetch<{ items: AuditLogItem[] }>('/api/admin/audit-logs?limit=100')
      .then((data) => {
        if (active) setLogs(data.items);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load audit logs from API.');
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter(
      (l) =>
        l.action.toLowerCase().includes(q) ||
        (l.actorEmail ?? '').toLowerCase().includes(q) ||
        l.resourceType.toLowerCase().includes(q)
    );
  }, [logs, query]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">
            Security Audit Logs
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Immutable backend ledger of admin mutations, authentication events, EVC webhooks, and security blocks
          </p>
        </div>

        <button
          type="button"
          onClick={loadLogs}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#171D35] border border-white/10 text-xs font-semibold text-slate-200 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh Logs
        </button>
      </div>

      {error && (
        <div className="p-3.5 rounded-2xl bg-red-500/15 border border-red-500/35 text-xs text-red-200">
          {error}
        </div>
      )}

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filter by action, email, or resource..."
          className="w-full rounded-xl bg-[#171D35] border border-white/10 pl-10 pr-4 py-2 text-sm text-white"
        />
      </div>

      <div className="rounded-2xl bg-[#171D35] border border-white/[0.08] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#11162A] border-b border-white/[0.08] text-[11px] uppercase tracking-wider text-slate-400">
                <th className="py-3.5 px-4">Timestamp</th>
                <th className="py-3.5 px-4">Action</th>
                <th className="py-3.5 px-4">Actor</th>
                <th className="py-3.5 px-4">Resource</th>
                <th className="py-3.5 px-4">Metadata</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {filtered.map((ev) => {
                const isAlert =
                  ev.action.includes('failed') ||
                  ev.action.includes('forged') ||
                  ev.action.includes('blocked') ||
                  ev.action.includes('mismatch');
                return (
                  <tr key={ev.id} className="hover:bg-white/[0.02]">
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-400 whitespace-nowrap">
                      {new Date(ev.createdAt).toLocaleString()}
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge
                        label={ev.action}
                        tone={isAlert ? 'danger' : ev.action.startsWith('admin.') ? 'premium' : 'info'}
                      />
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-white">
                        {ev.actorEmail ?? 'system / unauthenticated'}
                      </p>
                      <p className="text-[10px] text-slate-400">
                        {ev.actorRole ?? '—'} {ev.ipAddress ? `• ${ev.ipAddress}` : ''}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-slate-300">
                      {ev.resourceType}
                      {ev.resourceId ? (
                        <span className="text-slate-500 font-mono"> ({ev.resourceId})</span>
                      ) : null}
                    </td>
                    <td className="py-3 px-4 font-mono text-[10px] text-slate-400 max-w-xs truncate">
                      {JSON.stringify(ev.metadata)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {filtered.length === 0 && (
            <div className="py-12 text-center text-slate-400">
              <ShieldCheck className="w-7 h-7 mx-auto mb-2 text-slate-500" />
              No audit log entries recorded yet.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
