'use client';

import {
  Activity,
  Ban,
  CheckCircle2,
  DownloadCloud,
  Loader2,
  Radio,
  RefreshCw,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import { StatusBadge } from '@/components/StatusBadge';
import { adminApiFetch } from '@/services/apiClient';

interface ParsedEntry {
  name: string;
  streamUrl: string;
  country: string;
  category: 'Sports' | 'News' | 'Entertainment' | 'Kids' | 'Documentary';
  groupTitle: string;
  logoUrl?: string;
  language: string;
}

interface HealthChannel {
  id: string;
  name: string;
  country: string;
  language: string;
  category: string;
  sourceType: 'LICENSED_PROVIDER' | 'IPTV_ORG_DEV';
  channelStatus: 'ACTIVE' | 'OFFLINE' | 'UNTESTED' | 'BLOCKED' | 'NEEDS_REVIEW';
  enabled: boolean;
  lastHttpStatus?: number | null;
  lastValidationError?: string | null;
  lastTestedAt?: string | null;
}

interface HealthSummary {
  total: number;
  counts: Record<HealthChannel['channelStatus'], number>;
  channels: HealthChannel[];
}

const DEFAULT_M3U_URL = 'https://iptv-org.github.io/iptv/index.m3u';

export default function M3uImportAndHealthPage() {
  const [playlistUrl, setPlaylistUrl] = useState(DEFAULT_M3U_URL);
  const [countryFilter, setCountryFilter] = useState('');
  const [languageFilter, setLanguageFilter] = useState('');
  const [rawM3u, setRawM3u] = useState('');
  const [limit, setLimit] = useState(25);

  const [previewEntries, setPreviewEntries] = useState<ParsedEntry[]>([]);
  const [selectedUrls, setSelectedUrls] = useState<Set<string>>(new Set());
  const [previewStats, setPreviewStats] = useState<string>('');
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [importing, setImporting] = useState(false);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [health, setHealth] = useState<HealthSummary | null>(null);
  const [loadingHealth, setLoadingHealth] = useState(false);

  const refreshHealth = useCallback(async () => {
    setLoadingHealth(true);
    try {
      const data = await adminApiFetch<HealthSummary>('/api/admin/iptv/health-summary');
      setHealth(data);
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to reach NestJS API on port 4000.',
      });
    } finally {
      setLoadingHealth(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    adminApiFetch<HealthSummary>('/api/admin/iptv/health-summary')
      .then((data) => {
        if (active) setHealth(data);
      })
      .catch((err) => {
        if (active) {
          setBanner({
            type: 'err',
            text: err instanceof Error ? err.message : 'Unable to reach NestJS API on port 4000.',
          });
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const handlePreview = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoadingPreview(true);
    setBanner(null);
    try {
      const data = await adminApiFetch<{
        validCount: number;
        duplicateCount: number;
        invalidUrlCount: number;
        entries: ParsedEntry[];
      }>('/api/admin/iptv/preview', {
        method: 'POST',
        body: {
          playlistUrl: rawM3u.trim() ? undefined : playlistUrl,
          rawM3uContent: rawM3u.trim() || undefined,
          country: countryFilter.trim() || undefined,
          language: languageFilter.trim() || undefined,
          limit,
        },
      });
      setPreviewEntries(data.entries);
      setSelectedUrls(new Set(data.entries.slice(0, 8).map((x) => x.streamUrl)));
      setPreviewStats(
        `Parsed ${data.validCount} valid channel(s) • Skipped ${data.duplicateCount} duplicate(s) and ${data.invalidUrlCount} invalid/blocked URL(s).`
      );
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to parse M3U playlist.',
      });
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleImportSelected = async () => {
    const chosen = previewEntries.filter((e) => selectedUrls.has(e.streamUrl));
    if (!chosen.length) return;
    setImporting(true);
    try {
      const res = await adminApiFetch<{
        importedCount: number;
        skippedDuplicates: number;
        skippedInvalid: number;
      }>('/api/admin/iptv/import', {
        method: 'POST',
        body: { entries: chosen, sourceType: 'IPTV_ORG_DEV' },
      });
      setBanner({
        type: 'ok',
        text: `Imported ${res.importedCount} channel(s) as UNTESTED (skipped ${res.skippedDuplicates} duplicates, ${res.skippedInvalid} invalid). Test and Approve channels below before exposing them to mobile users.`,
      });
      await refreshHealth();
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Import failed.',
      });
    } finally {
      setImporting(false);
    }
  };

  const handleChannelAction = async (
    channelId: string,
    action: 'test' | 'approve' | 'block'
  ) => {
    setTestingId(channelId);
    try {
      await adminApiFetch(`/api/admin/iptv/channels/${channelId}/${action}`, {
        method: 'POST',
      });
      setBanner({
        type: 'ok',
        text: `Channel ${action.toUpperCase()} completed and logged in audit trail.`,
      });
      await refreshHealth();
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : `Channel ${action} failed.`,
      });
    } finally {
      setTestingId(null);
    }
  };

  const handlePurgeInvalid = async () => {
    try {
      const res = await adminApiFetch<{ removed: number }>(
        '/api/admin/iptv/channels/invalid',
        { method: 'DELETE' }
      );
      setBanner({
        type: 'ok',
        text: `Removed ${res.removed} OFFLINE/BLOCKED channel(s).`,
      });
      await refreshHealth();
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Purge failed.',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">
            M3U Playlist Importer &amp; Channel Health
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Parse IPTV-org M3U playlists for dev/testing, validate HLS streams live, and approve healthy channels
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={refreshHealth}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#171D35] border border-white/10 text-xs font-semibold text-slate-200 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingHealth ? 'animate-spin' : ''}`} />
            Refresh Health
          </button>
          <button
            type="button"
            onClick={handlePurgeInvalid}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-500/15 border border-red-500/35 text-xs font-bold text-red-300 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Remove Broken / Blocked
          </button>
        </div>
      </div>

      {/* Licensing Warning */}
      <div className="rounded-2xl bg-amber-500/10 border border-amber-500/30 p-4 flex items-start gap-3">
        <ShieldAlert className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
        <p className="text-xs text-slate-200 leading-relaxed">
          <strong className="text-white">Development &amp; Testing Source Notice:</strong>{' '}
          <code className="text-amber-300">https://iptv-org.github.io/iptv/index.m3u</code> is for
          development and streaming-engine testing only. Public availability does not confer
          commercial redistribution rights. Every imported stream starts as{' '}
          <strong>UNTESTED</strong> and is hidden from mobile users until tested and explicitly
          approved.
        </p>
      </div>

      {banner && (
        <div
          className={`p-3.5 rounded-2xl border text-xs font-semibold ${
            banner.type === 'ok'
              ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-200'
              : 'bg-red-500/15 border-red-500/35 text-red-200'
          }`}
        >
          {banner.text}
        </div>
      )}

      {/* Channel Lifecycle Counts */}
      {health && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {(
            [
              { key: 'ACTIVE', tone: 'text-emerald-400 border-emerald-500/30' },
              { key: 'UNTESTED', tone: 'text-sky-300 border-blue-500/30' },
              { key: 'NEEDS_REVIEW', tone: 'text-amber-300 border-amber-500/30' },
              { key: 'OFFLINE', tone: 'text-red-400 border-red-500/30' },
              { key: 'BLOCKED', tone: 'text-slate-400 border-white/10' },
            ] as const
          ).map((item) => (
            <div
              key={item.key}
              className={`rounded-2xl bg-[#171D35] border p-4 ${item.tone}`}
            >
              <p className="text-2xl font-extrabold text-white">
                {health.counts[item.key] ?? 0}
              </p>
              <p className="text-[11px] font-bold uppercase tracking-wider mt-1">
                {item.key.replace('_', ' ')}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* M3U Fetch & Parse Form */}
      <form
        onSubmit={handlePreview}
        className="rounded-2xl bg-[#171D35] border border-white/[0.08] p-5 space-y-4"
      >
        <h2 className="text-sm font-bold text-white flex items-center gap-2">
          <DownloadCloud className="w-4 h-4 text-violet-400" />
          Fetch &amp; Preview M3U Playlist
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
          <div className="md:col-span-2">
            <label className="block text-slate-300 font-semibold mb-1">Playlist URL</label>
            <input
              type="url"
              value={playlistUrl}
              onChange={(e) => setPlaylistUrl(e.target.value)}
              className="w-full rounded-xl bg-[#11162A] border border-white/10 px-3 py-2 text-white"
            />
          </div>
          <div>
            <label className="block text-slate-300 font-semibold mb-1">Country Filter</label>
            <input
              type="text"
              value={countryFilter}
              onChange={(e) => setCountryFilter(e.target.value)}
              placeholder="e.g., SO, UK, US"
              className="w-full rounded-xl bg-[#11162A] border border-white/10 px-3 py-2 text-white"
            />
          </div>
          <div>
            <label className="block text-slate-300 font-semibold mb-1">
              Language / Limit
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={languageFilter}
                onChange={(e) => setLanguageFilter(e.target.value)}
                placeholder="Somali/English"
                className="flex-1 min-w-0 rounded-xl bg-[#11162A] border border-white/10 px-3 py-2 text-white"
              />
              <input
                type="number"
                min={1}
                max={200}
                value={limit}
                onChange={(e) => setLimit(Number(e.target.value) || 25)}
                className="w-16 rounded-xl bg-[#11162A] border border-white/10 px-2 py-2 text-white"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs text-slate-400 mb-1">
            Or paste raw #EXTM3U content directly (overrides URL)
          </label>
          <textarea
            rows={2}
            value={rawM3u}
            onChange={(e) => setRawM3u(e.target.value)}
            placeholder="#EXTM3U&#10;#EXTINF:-1 tvg-country=&quot;SO&quot; tvg-language=&quot;Somali&quot; group-title=&quot;News&quot;,Sample News TV&#10;https://example.com/live/stream.m3u8"
            className="w-full rounded-xl bg-[#11162A] border border-white/10 px-3 py-2 text-xs font-mono text-slate-200"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="submit"
            disabled={loadingPreview}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl som-gradient-btn text-xs font-bold text-white cursor-pointer"
          >
            {loadingPreview ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Radio className="w-4 h-4" />
            )}
            Parse &amp; Preview Channels
          </button>

          {previewEntries.length > 0 && (
            <button
              type="button"
              onClick={handleImportSelected}
              disabled={importing || selectedUrls.size === 0}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white cursor-pointer"
            >
              {importing ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              Import Selected ({selectedUrls.size}) as UNTESTED
            </button>
          )}
        </div>

        {previewStats && <p className="text-xs text-violet-300 font-semibold">{previewStats}</p>}

        {previewEntries.length > 0 && (
          <div className="max-h-64 overflow-y-auto rounded-xl border border-white/[0.08] divide-y divide-white/[0.06]">
            {previewEntries.map((entry) => {
              const checked = selectedUrls.has(entry.streamUrl);
              return (
                <label
                  key={entry.streamUrl}
                  className="flex items-center justify-between gap-3 p-3 bg-[#11162A] hover:bg-white/[0.03] cursor-pointer text-xs"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => {
                        const next = new Set(selectedUrls);
                        if (next.has(entry.streamUrl)) next.delete(entry.streamUrl);
                        else next.add(entry.streamUrl);
                        setSelectedUrls(next);
                      }}
                      className="accent-violet-600"
                    />
                    <div className="min-w-0">
                      <p className="font-bold text-white truncate">{entry.name}</p>
                      <p className="text-[11px] text-slate-400 truncate">
                        {entry.category} • {entry.country} • {entry.language} •{' '}
                        <span className="font-mono text-slate-500">{entry.streamUrl}</span>
                      </p>
                    </div>
                  </div>
                </label>
              );
            })}
          </div>
        )}
      </form>

      {/* Channel Health Monitoring Table */}
      <div className="rounded-2xl bg-[#171D35] border border-white/[0.08] overflow-hidden">
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <Activity className="w-4 h-4 text-emerald-400" />
            Live Channel Health Monitor ({health?.total ?? 0})
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#11162A] border-b border-white/[0.08] text-[11px] uppercase tracking-wider text-slate-400">
                <th className="py-3 px-4">Channel</th>
                <th className="py-3 px-4">Source</th>
                <th className="py-3 px-4">Lifecycle State</th>
                <th className="py-3 px-4">Last Probe</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {(health?.channels ?? []).map((ch) => (
                <tr key={ch.id} className="hover:bg-white/[0.02]">
                  <td className="py-3 px-4">
                    <p className="font-bold text-white">{ch.name}</p>
                    <p className="text-slate-400">
                      {ch.category} • {ch.country} • {ch.language}
                    </p>
                  </td>
                  <td className="py-3 px-4">
                    <StatusBadge
                      label={
                        ch.sourceType === 'IPTV_ORG_DEV'
                          ? 'TEST CHANNEL'
                          : 'LICENSED CHANNEL'
                      }
                      tone={ch.sourceType === 'IPTV_ORG_DEV' ? 'warning' : 'info'}
                    />
                  </td>
                  <td className="py-3 px-4">
                    <StatusBadge
                      label={ch.channelStatus}
                      tone={
                        ch.channelStatus === 'ACTIVE'
                          ? 'success'
                          : ch.channelStatus === 'OFFLINE' || ch.channelStatus === 'BLOCKED'
                          ? 'danger'
                          : 'warning'
                      }
                      dot={ch.channelStatus === 'ACTIVE'}
                    />
                  </td>
                  <td className="py-3 px-4 text-slate-300">
                    {ch.lastHttpStatus ? `HTTP ${ch.lastHttpStatus}` : 'Not probed'}
                    {ch.lastValidationError ? (
                      <p className="text-[10px] text-red-300 truncate max-w-[200px]">
                        {ch.lastValidationError}
                      </p>
                    ) : null}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={testingId === ch.id}
                        onClick={() => handleChannelAction(ch.id, 'test')}
                        className="px-2.5 py-1.5 rounded-lg bg-[#11162A] border border-white/10 font-semibold text-slate-200 hover:border-violet-500 cursor-pointer"
                      >
                        {testingId === ch.id ? 'Testing...' : 'Test Stream'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleChannelAction(ch.id, 'approve')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/35 font-bold text-emerald-300 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => handleChannelAction(ch.id, 'block')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-500/15 border border-red-500/35 font-bold text-red-300 cursor-pointer"
                      >
                        <Ban className="w-3.5 h-3.5" />
                        Block
                      </button>
                    </div>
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
