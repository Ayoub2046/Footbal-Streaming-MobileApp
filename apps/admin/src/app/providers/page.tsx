'use client';

import {
  DownloadCloud,
  KeyRound,
  Lock,
  Plus,
  RefreshCw,
  Server,
  ShieldAlert,
  X,
} from 'lucide-react';
import React, { useState } from 'react';
import { StatusBadge } from '@/components/StatusBadge';
import { useAdmin } from '@/state/AdminContext';
import { AccessTier, ChannelCategory, ChannelProvider } from '@/types/admin';

const SAMPLE_PROVIDER_FEED: {
  name: string;
  category: ChannelCategory;
  country: string;
  accessTier: AccessTier;
}[] = [
  { name: 'SomSport HD 3', category: 'Sports', country: 'Somalia', accessTier: 'PREMIUM' },
  { name: 'East Africa Docu+', category: 'Documentary', country: 'Kenya', accessTier: 'FREE' },
  { name: 'Banadir Family TV', category: 'Entertainment', country: 'Somalia', accessTier: 'FREE' },
  { name: 'Arena Basketball Live', category: 'Sports', country: 'International', accessTier: 'PREMIUM' },
];

export default function ChannelProvidersPage() {
  const {
    providers,
    addProvider,
    updateProviderCredentials,
    syncProvider,
    importChannelsFromProvider,
  } = useAdmin();

  const [showAdd, setShowAdd] = useState(false);
  const [credProvider, setCredProvider] = useState<ChannelProvider | null>(null);
  const [importProvider, setImportProvider] = useState<ChannelProvider | null>(null);
  const [selectedImportNames, setSelectedImportNames] = useState<string[]>([
    'SomSport HD 3',
    'Banadir Family TV',
  ]);
  const [notice, setNotice] = useState('');

  // Add provider fields
  const [name, setName] = useState('');
  const [vendorType, setVendorType] =
    useState<ChannelProvider['vendorType']>('REST + HLS Aggregator');
  const [endpointHost, setEndpointHost] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [supportsEpg, setSupportsEpg] = useState(true);
  const [supportsAbr, setSupportsAbr] = useState(true);

  // Rotate credentials field
  const [newApiKey, setNewApiKey] = useState('');

  const handleAddProvider = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !endpointHost.trim()) return;
    addProvider({
      name,
      vendorType,
      endpointHost,
      apiKey,
      supportsEpg,
      supportsAdaptiveBitrate: supportsAbr,
    });
    setNotice(`Added provider "${name}" with write-only server credential isolation.`);
    setName('');
    setEndpointHost('');
    setApiKey('');
    setShowAdd(false);
  };

  const handleSaveCredentials = (e: React.FormEvent) => {
    e.preventDefault();
    if (!credProvider || !newApiKey.trim()) return;
    updateProviderCredentials(credProvider.id, newApiKey);
    setNotice(`Updated vaulted API credentials for ${credProvider.name}.`);
    setNewApiKey('');
    setCredProvider(null);
  };

  const handleImport = () => {
    if (!importProvider) return;
    const chosen = SAMPLE_PROVIDER_FEED.filter((item) =>
      selectedImportNames.includes(item.name)
    );
    importChannelsFromProvider(importProvider.id, chosen);
    setNotice(
      `Imported ${chosen.length} authorized channel(s) from ${importProvider.name} into TV Channels.`
    );
    setImportProvider(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">
            Channel Providers
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Connect licensed external streaming APIs, manage vaulted credentials, and import channels
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAdd(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl som-gradient-btn text-xs font-bold text-white cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add Channel Provider
        </button>
      </div>

      {/* Security Isolation Banner */}
      <div className="rounded-2xl bg-amber-500/10 border border-amber-500/30 p-4 flex items-start gap-3">
        <ShieldAlert className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
        <div className="text-xs text-slate-200 space-y-1">
          <p className="font-bold text-white">
            Zero-Exposure Credential Policy (Mobile App Isolation)
          </p>
          <p className="text-slate-300">
            Provider API keys and upstream stream tokens are write-only and stored strictly on the
            server. The mobile application never receives raw provider secrets—only short-lived
            signed playback URLs via <code className="text-amber-300 font-mono">POST /api/playback/authorize</code>.
          </p>
        </div>
      </div>

      {notice ? (
        <div className="p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-500/35 text-xs text-emerald-200 flex items-center justify-between">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice('')}
            className="text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ) : null}

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {providers.map((prov) => (
          <div
            key={prov.id}
            className="rounded-2xl bg-[#171D35] border border-white/[0.08] p-5 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-violet-600/20 border border-violet-500/35 flex items-center justify-center">
                  <Server className="w-5 h-5 text-violet-300" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-white">{prov.name}</h2>
                  <p className="text-xs text-slate-400">
                    {prov.vendorType} • <span className="font-mono">{prov.endpointHost}</span>
                  </p>
                </div>
              </div>

              <StatusBadge
                label={
                  prov.status === 'connected'
                    ? 'CONNECTED'
                    : prov.status === 'degraded'
                    ? 'DEGRADED'
                    : 'AWAITING KEYS'
                }
                tone={
                  prov.status === 'connected'
                    ? 'success'
                    : prov.status === 'degraded'
                    ? 'warning'
                    : 'danger'
                }
                dot
              />
            </div>

            <div className="grid grid-cols-3 gap-3 p-3.5 rounded-xl bg-[#11162A] border border-white/[0.06] text-xs">
              <div>
                <p className="text-slate-400 text-[11px]">Uptime</p>
                <p className="font-bold text-white mt-0.5">{prov.uptimePercent}%</p>
              </div>
              <div>
                <p className="text-slate-400 text-[11px]">API Latency</p>
                <p className="font-bold text-white mt-0.5">
                  {prov.latencyMs ? `${prov.latencyMs} ms` : '—'}
                </p>
              </div>
              <div>
                <p className="text-slate-400 text-[11px]">Imported Channels</p>
                <p className="font-bold text-white mt-0.5">
                  {prov.importedChannelsCount} / {prov.availableCatalogCount}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 text-slate-300">
                <Lock className="w-3.5 h-3.5 text-emerald-400" />
                Vault Key: <code className="text-violet-300 font-mono">{prov.maskedKeyHint}</code>
              </span>
              <span className="text-slate-400">
                EPG: {prov.supportsEpg ? 'Yes' : 'No'} • ABR:{' '}
                {prov.supportsAdaptiveBitrate ? 'Yes' : 'No'} • Synced {prov.lastSyncAt}
              </span>
            </div>

            <div className="flex flex-wrap gap-2 pt-2 border-t border-white/[0.06]">
              <button
                type="button"
                onClick={() => setCredProvider(prov)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#11162A] border border-white/10 text-xs font-semibold text-slate-200 hover:border-violet-500/50 cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5 text-amber-300" />
                Configure Credentials
              </button>

              <button
                type="button"
                onClick={() => {
                  syncProvider(prov.id);
                  setNotice(`Synchronized provider health and EPG feed for ${prov.name}.`);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#11162A] border border-white/10 text-xs font-semibold text-slate-200 hover:border-violet-500/50 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5 text-sky-400" />
                Sync Status
              </button>

              <button
                type="button"
                onClick={() => setImportProvider(prov)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl som-gradient-btn text-xs font-bold text-white cursor-pointer ml-auto"
              >
                <DownloadCloud className="w-3.5 h-3.5" />
                Import Channels
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Add Provider Modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form
            onSubmit={handleAddProvider}
            className="w-full max-w-md rounded-2xl bg-[#11162A] border border-white/15 p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">Add Channel Provider</h2>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Provider Name (e.g., Horizon Licensed TV)"
              className="w-full rounded-xl bg-[#171D35] border border-white/10 px-3.5 py-2.5 text-sm text-white"
              required
            />
            <select
              value={vendorType}
              onChange={(e) => setVendorType(e.target.value as ChannelProvider['vendorType'])}
              className="w-full rounded-xl bg-[#171D35] border border-white/10 px-3.5 py-2.5 text-sm text-white"
            >
              <option value="REST + HLS Aggregator">REST + HLS Aggregator</option>
              <option value="Broadcast CDN">Broadcast CDN</option>
              <option value="Sports Rights Feed">Sports Rights Feed</option>
              <option value="Public News API">Public News API</option>
            </select>
            <input
              type="text"
              value={endpointHost}
              onChange={(e) => setEndpointHost(e.target.value)}
              placeholder="API Host (e.g., api.licensed-tv.example)"
              className="w-full rounded-xl bg-[#171D35] border border-white/10 px-3.5 py-2.5 text-sm text-white"
              required
            />
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="Write-only API Key / Secret (stored in server vault)"
              className="w-full rounded-xl bg-[#171D35] border border-white/10 px-3.5 py-2.5 text-sm text-white"
            />
            <div className="flex gap-4 text-xs text-slate-300">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={supportsEpg}
                  onChange={(e) => setSupportsEpg(e.target.checked)}
                  className="accent-violet-600"
                />
                Supports EPG
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={supportsAbr}
                  onChange={(e) => setSupportsAbr(e.target.checked)}
                  className="accent-violet-600"
                />
                Adaptive Bitrate
              </label>
            </div>

            <button
              type="submit"
              className="w-full som-gradient-btn rounded-xl py-2.5 text-sm font-bold text-white cursor-pointer"
            >
              Save Provider
            </button>
          </form>
        </div>
      )}

      {/* Rotate / Configure Credentials Modal */}
      {credProvider && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveCredentials}
            className="w-full max-w-md rounded-2xl bg-[#11162A] border border-white/15 p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">Configure API Credentials</h2>
              <button
                type="button"
                onClick={() => setCredProvider(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-400">
              Provider: <strong className="text-white">{credProvider.name}</strong>
            </p>
            <input
              type="password"
              value={newApiKey}
              onChange={(e) => setNewApiKey(e.target.value)}
              placeholder="Enter new API secret or signing key..."
              className="w-full rounded-xl bg-[#171D35] border border-white/10 px-3.5 py-2.5 text-sm text-white"
              required
            />
            <p className="text-[11px] text-slate-400">
              Write-only field: once saved, only the last 4 characters are shown in the UI.
            </p>
            <button
              type="submit"
              className="w-full som-gradient-btn rounded-xl py-2.5 text-sm font-bold text-white cursor-pointer"
            >
              Vault Credentials Securely
            </button>
          </form>
        </div>
      )}

      {/* Import Authorized Channels Modal */}
      {importProvider && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#11162A] border border-white/15 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-white">Import Authorized Channels</h2>
                <p className="text-xs text-slate-400">{importProvider.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setImportProvider(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2">
              {SAMPLE_PROVIDER_FEED.map((item) => {
                const checked = selectedImportNames.includes(item.name);
                return (
                  <label
                    key={item.name}
                    className="flex items-center justify-between p-3 rounded-xl bg-[#171D35] border border-white/[0.08] cursor-pointer"
                  >
                    <div>
                      <p className="text-xs font-bold text-white">{item.name}</p>
                      <p className="text-[11px] text-slate-400">
                        {item.category} • {item.country} • {item.accessTier}
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setSelectedImportNames((prev) =>
                          prev.includes(item.name)
                            ? prev.filter((n) => n !== item.name)
                            : [...prev, item.name]
                        )
                      }
                      className="accent-violet-600 w-4 h-4"
                    />
                  </label>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleImport}
              className="w-full som-gradient-btn rounded-xl py-2.5 text-sm font-bold text-white cursor-pointer"
            >
              Import Selected Channels ({selectedImportNames.length})
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
