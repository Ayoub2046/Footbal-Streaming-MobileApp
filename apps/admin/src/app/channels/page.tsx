'use client';

import {
  Activity,
  CalendarClock,
  CheckCircle2,
  Loader2,
  Plus,
  Radio,
  Search,
  Tv,
  X,
} from 'lucide-react';
import Link from 'next/link';
import React, { useMemo, useState } from 'react';
import { StatusBadge } from '@/components/StatusBadge';
import { useAdmin } from '@/state/AdminContext';
import { AccessTier, AdminChannel, ChannelCategory } from '@/types/admin';

const CATEGORIES: ('All' | ChannelCategory)[] = [
  'All',
  'Sports',
  'News',
  'Entertainment',
  'Kids',
  'Documentary',
];

export default function ChannelsAdminPage() {
  const {
    channels,
    providers,
    toggleChannelEnabled,
    testChannelStream,
    addChannel,
    updateChannel,
    addEpgProgram,
  } = useAdmin();

  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | ChannelCategory>('All');
  const [testingId, setTestingId] = useState<string | null>(null);
  const [probeBanner, setProbeBanner] = useState<string>('');
  const [epgChannel, setEpgChannel] = useState<AdminChannel | null>(null);
  const [editingChannel, setEditingChannel] = useState<AdminChannel | null>(null);
  const [showAdd, setShowAdd] = useState(false);

  // EPG form state
  const [epgTitle, setEpgTitle] = useState('');
  const [epgStart, setEpgStart] = useState('20:30');
  const [epgEnd, setEpgEnd] = useState('22:00');
  const [epgDesc, setEpgDesc] = useState('');
  const [epgNow, setEpgNow] = useState(false);

  // Add channel form state (supports M3U8, YouTube Live, and Facebook Live!)
  const [newName, setNewName] = useState('');
  const [newCode, setNewCode] = useState('');
  const [newCat, setNewCat] = useState<ChannelCategory>('Sports');
  const [newCountry, setNewCountry] = useState('Somalia');
  const [newLanguage, setNewLanguage] = useState('Somali');
  const [newStreamUrl, setNewStreamUrl] = useState('');
  const [newColor, setNewColor] = useState('#DC2626');
  const [newTier, setNewTier] = useState<AccessTier>('FREE');
  const [newProviderId, setNewProviderId] = useState(providers[0]?.id ?? '');
  const [savingChannel, setSavingChannel] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return channels.filter((c) => {
      const qOk =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.country.toLowerCase().includes(q) ||
        c.providerName.toLowerCase().includes(q);
      const catOk = categoryFilter === 'All' || c.category === categoryFilter;
      return qOk && catOk;
    });
  }, [categoryFilter, channels, query]);

  const handleTestStream = async (ch: AdminChannel) => {
    setTestingId(ch.id);
    const res = await testChannelStream(ch.id);
    setTestingId(null);
    setProbeBanner(`${ch.name}: ${res.message}`);
  };

  const handleAddEpg = (e: React.FormEvent) => {
    e.preventDefault();
    if (!epgChannel || !epgTitle.trim()) return;
    addEpgProgram(epgChannel.id, {
      title: epgTitle.trim(),
      startTime: epgStart,
      endTime: epgEnd,
      description: epgDesc.trim() || 'Scheduled broadcast program.',
      isLiveNow: epgNow,
    });
    setEpgTitle('');
    setEpgDesc('');
    setEpgChannel(null);
  };

  const handleAddChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setSavingChannel(true);
    const prov = providers.find((p) => p.id === newProviderId) ?? providers[0];
    const cleanUrl = newStreamUrl.trim();
    const autoColor = cleanUrl.includes('youtube') || cleanUrl.includes('youtu.be')
      ? '#DC2626'
      : cleanUrl.includes('facebook') || cleanUrl.includes('fb.watch')
      ? '#1877F2'
      : newColor;
    const res = await addChannel({
      name: newName.trim(),
      shortCode:
        newCode.trim().toUpperCase() ||
        newName
          .split(' ')
          .map((w) => w[0])
          .join('')
          .slice(0, 4)
          .toUpperCase(),
      brandColor: autoColor,
      secondaryColor: '#1E293B',
      category: newCat,
      country: newCountry,
      language: newLanguage,
      streamUrl: cleanUrl || undefined,
      providerId: prov?.id ?? 'prov_licensed_sports',
      providerName: prov?.name ?? 'Authorized Provider',
      accessTier: newTier,
      availableTerritories: ['Global'],
      enabled: true,
      isLive: true,
      bitrateKbps: 5400,
      streamHealth: 'healthy',
      currentProgram: `${newName.trim()} — Live Broadcast`,
      epg: [
        {
          id: `epg_${Date.now()}`,
          title: `${newName.trim()} Live Feed`,
          startTime: '19:00',
          endTime: '22:00',
          description: 'Live broadcast.',
          isLiveNow: true,
        },
      ],
    });
    setSavingChannel(false);
    if (res.ok) {
      setProbeBanner(
        `Published "${newName.trim()}" live to Supabase! Pull down to refresh in SomStream Mobile Live TV.`
      );
      setNewName('');
      setNewCode('');
      setNewStreamUrl('');
      setShowAdd(false);
    } else {
      setProbeBanner(`Error: ${res.error ?? 'Failed saving channel.'}`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">
            TV Channels
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Manage live channels, categories, stream health tests, availability, and EPG schedules
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Link
            href="/providers"
            className="px-4 py-2 rounded-xl bg-[#171D35] border border-white/10 text-xs font-semibold text-slate-200 hover:border-violet-500/50"
          >
            Import from Providers
          </Link>
          <button
            type="button"
            onClick={() => setShowAdd(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl som-gradient-btn text-xs font-bold text-white cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Channel
          </button>
        </div>
      </div>

      {probeBanner ? (
        <div className="p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-500/35 text-xs text-emerald-200 flex items-center justify-between gap-3">
          <span className="flex items-center gap-2 font-medium">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            {probeBanner}
          </span>
          <button
            type="button"
            onClick={() => setProbeBanner('')}
            className="text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ) : null}

      {/* Search & Category Chips */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search channels, country, or provider..."
            className="w-full rounded-xl bg-[#171D35] border border-white/10 pl-10 pr-4 py-2 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-violet-500"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                categoryFilter === cat
                  ? 'bg-violet-600 border-violet-500 text-white'
                  : 'bg-[#171D35] border-white/10 text-slate-300'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Channels List */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {filtered.map((ch) => (
          <div
            key={ch.id}
            className="rounded-2xl bg-[#171D35] border border-white/[0.08] p-4 space-y-3.5"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3.5 min-w-0">
                <div
                  className="w-12 h-12 rounded-2xl flex items-center justify-center text-xs font-extrabold text-white shrink-0 border border-white/15"
                  style={{
                    background: `linear-gradient(135deg, ${ch.brandColor}, ${ch.secondaryColor})`,
                  }}
                >
                  {ch.shortCode}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-sm font-bold text-white truncate">{ch.name}</h2>
                    <StatusBadge
                      label={ch.accessTier}
                      tone={ch.accessTier === 'FREE' ? 'free' : 'premium'}
                    />
                  </div>
                  <p className="text-xs text-slate-400">
                    {ch.category} • {ch.country} • {ch.providerName}
                  </p>
                </div>
              </div>

              <label className="flex items-center gap-2 cursor-pointer shrink-0">
                <span className="text-[11px] font-semibold text-slate-400">
                  {ch.enabled ? 'Enabled' : 'Disabled'}
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={ch.enabled}
                  onClick={() => toggleChannelEnabled(ch.id)}
                  className={`w-10 h-5.5 rounded-full transition relative cursor-pointer ${
                    ch.enabled ? 'bg-emerald-500' : 'bg-slate-700'
                  }`}
                >
                  <span
                    className={`block w-4 h-4 rounded-full bg-white transition-transform absolute top-[3px] ${
                      ch.enabled ? 'translate-x-5' : 'translate-x-1'
                    }`}
                  />
                </button>
              </label>
            </div>

            <div className="p-3 rounded-xl bg-[#11162A] border border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="min-w-0">
                <p className="text-[10px] uppercase tracking-wider text-slate-500 font-bold">
                  Now Playing (EPG)
                </p>
                <p className="text-slate-200 font-medium truncate">{ch.currentProgram}</p>
              </div>
              <StatusBadge
                label={
                  ch.streamHealth === 'healthy'
                    ? `HEALTHY • ${ch.bitrateKbps} kbps`
                    : ch.streamHealth === 'degraded'
                    ? 'DEGRADED'
                    : 'OFFLINE'
                }
                tone={
                  ch.streamHealth === 'healthy'
                    ? 'success'
                    : ch.streamHealth === 'degraded'
                    ? 'warning'
                    : 'neutral'
                }
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
              <span className="text-slate-400">
                Territories: <strong className="text-slate-200">{ch.availableTerritories.join(', ')}</strong> • Tested {ch.lastTestedAt}
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleTestStream(ch)}
                  disabled={testingId === ch.id}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#11162A] border border-white/10 font-semibold text-slate-200 hover:border-violet-500/50 cursor-pointer"
                >
                  {testingId === ch.id ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-violet-400" />
                  ) : (
                    <Activity className="w-3.5 h-3.5 text-emerald-400" />
                  )}
                  Test Stream
                </button>

                <button
                  type="button"
                  onClick={() => setEpgChannel(ch)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#11162A] border border-white/10 font-semibold text-slate-200 hover:border-violet-500/50 cursor-pointer"
                >
                  <CalendarClock className="w-3.5 h-3.5 text-sky-400" />
                  EPG ({ch.epg.length})
                </button>

                <button
                  type="button"
                  onClick={() => setEditingChannel(ch)}
                  className="px-3 py-1.5 rounded-xl bg-violet-600/20 border border-violet-500/35 font-semibold text-violet-200 cursor-pointer"
                >
                  Configure
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* EPG Modal */}
      {epgChannel && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-[#11162A] border border-white/15 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-white">EPG Schedule — {epgChannel.name}</h2>
                <p className="text-xs text-slate-400">
                  Manage Electronic Program Guide slots shown in mobile player
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEpgChannel(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2 max-h-48 overflow-y-auto">
              {epgChannel.epg.length === 0 ? (
                <p className="text-xs text-slate-400 py-3">No EPG slots configured yet.</p>
              ) : (
                epgChannel.epg.map((slot) => (
                  <div
                    key={slot.id}
                    className="p-3 rounded-xl bg-[#171D35] border border-white/[0.06] flex items-center justify-between gap-2"
                  >
                    <div>
                      <p className="text-xs font-bold text-white">{slot.title}</p>
                      <p className="text-[11px] text-slate-400">
                        {slot.startTime} – {slot.endTime}
                      </p>
                    </div>
                    {slot.isLiveNow ? <StatusBadge label="ON AIR" tone="live" dot /> : null}
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handleAddEpg} className="space-y-3 pt-2 border-t border-white/10">
              <p className="text-xs font-bold text-violet-300">Add EPG Slot</p>
              <input
                type="text"
                value={epgTitle}
                onChange={(e) => setEpgTitle(e.target.value)}
                placeholder="Program title"
                className="w-full rounded-xl bg-[#171D35] border border-white/10 px-3 py-2 text-xs text-white"
                required
              />
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={epgStart}
                  onChange={(e) => setEpgStart(e.target.value)}
                  placeholder="Start (e.g. 20:00)"
                  className="rounded-xl bg-[#171D35] border border-white/10 px-3 py-2 text-xs text-white"
                />
                <input
                  type="text"
                  value={epgEnd}
                  onChange={(e) => setEpgEnd(e.target.value)}
                  placeholder="End (e.g. 21:30)"
                  className="rounded-xl bg-[#171D35] border border-white/10 px-3 py-2 text-xs text-white"
                />
              </div>
              <input
                type="text"
                value={epgDesc}
                onChange={(e) => setEpgDesc(e.target.value)}
                placeholder="Short description"
                className="w-full rounded-xl bg-[#171D35] border border-white/10 px-3 py-2 text-xs text-white"
              />
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={epgNow}
                  onChange={(e) => setEpgNow(e.target.checked)}
                  className="accent-violet-600"
                />
                Set as currently On Air program
              </label>
              <button
                type="submit"
                className="w-full som-gradient-btn rounded-xl py-2.5 text-xs font-bold text-white cursor-pointer"
              >
                Save EPG Program
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Channel Configure Modal */}
      {editingChannel && (
        <ChannelConfigModal
          channel={editingChannel}
          onClose={() => setEditingChannel(null)}
          onSave={(patch) => {
            updateChannel(editingChannel.id, patch);
            setEditingChannel(null);
          }}
        />
      )}

      {/* Add Channel Modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form
            onSubmit={handleAddChannel}
            className="w-full max-w-md rounded-2xl bg-[#11162A] border border-white/15 p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Tv className="w-5 h-5 text-violet-400" />
                Add Live Channel (YouTube / Facebook / M3U8)
              </h2>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-400">
              Paste a <strong className="text-red-400">YouTube Live</strong> link,{' '}
              <strong className="text-blue-400">Facebook Live</strong> video link (e.g. Somalia 18
              Regions Football with Somali commentary), or an <strong className="text-emerald-400">.m3u8</strong> HLS stream URL.
            </p>

            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Title (e.g. Tartanka 18-ka Gobol — Banaadir vs Puntland)"
              className="w-full rounded-xl bg-[#171D35] border border-white/10 px-3.5 py-2.5 text-sm text-white"
              required
            />

            <input
              type="url"
              value={newStreamUrl}
              onChange={(e) => setNewStreamUrl(e.target.value)}
              placeholder="https://youtube.com/live/... or https://facebook.com/.../videos/... or .m3u8"
              className="w-full rounded-xl bg-[#171D35] border border-violet-500/40 px-3.5 py-2.5 text-xs font-mono text-white"
              required
            />

            <div className="grid grid-cols-3 gap-2.5">
              <input
                type="text"
                value={newCode}
                onChange={(e) => setNewCode(e.target.value)}
                placeholder="Code (e.g. SOM)"
                className="rounded-xl bg-[#171D35] border border-white/10 px-3 py-2 text-xs text-white"
              />
              <input
                type="text"
                value={newCountry}
                onChange={(e) => setNewCountry(e.target.value)}
                placeholder="Country"
                className="rounded-xl bg-[#171D35] border border-white/10 px-3 py-2 text-xs text-white"
              />
              <input
                type="text"
                value={newLanguage}
                onChange={(e) => setNewLanguage(e.target.value)}
                placeholder="Language"
                className="rounded-xl bg-[#171D35] border border-white/10 px-3 py-2 text-xs text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={newCat}
                onChange={(e) => setNewCat(e.target.value as ChannelCategory)}
                className="rounded-xl bg-[#171D35] border border-white/10 px-3 py-2 text-xs text-white"
              >
                {CATEGORIES.filter((c) => c !== 'All').map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <select
                value={newTier}
                onChange={(e) => setNewTier(e.target.value as AccessTier)}
                className="rounded-xl bg-[#171D35] border border-white/10 px-3 py-2 text-xs text-white"
              >
                <option value="FREE">FREE Channel</option>
                <option value="PREMIUM">PREMIUM Channel</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2.5 items-center">
              <select
                value={newProviderId}
                onChange={(e) => setNewProviderId(e.target.value)}
                className="rounded-xl bg-[#171D35] border border-white/10 px-3 py-2 text-xs text-white"
              >
                {providers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <div className="flex items-center gap-2 text-xs text-slate-300">
                <span>Logo Color:</span>
                <input
                  type="color"
                  value={newColor}
                  onChange={(e) => setNewColor(e.target.value)}
                  className="w-8 h-8 rounded bg-transparent cursor-pointer"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingChannel}
              className="w-full som-gradient-btn rounded-xl py-2.5 text-sm font-bold text-white cursor-pointer disabled:opacity-60"
            >
              {savingChannel ? 'Publishing Live...' : 'Publish Live Channel to Mobile App'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

function ChannelConfigModal({
  channel,
  onClose,
  onSave,
}: {
  channel: AdminChannel;
  onClose: () => void;
  onSave: (patch: Partial<AdminChannel>) => void;
}) {
  const [name, setName] = useState(channel.name);
  const [shortCode, setShortCode] = useState(channel.shortCode);
  const [brandColor, setBrandColor] = useState(channel.brandColor);
  const [category, setCategory] = useState<ChannelCategory>(channel.category);
  const [country, setCountry] = useState(channel.country);
  const [language, setLanguage] = useState(channel.language ?? 'Somali');
  const [streamUrl, setStreamUrl] = useState(channel.streamUrl ?? '');
  const [accessTier, setAccessTier] = useState<AccessTier>(channel.accessTier);
  const [territories, setTerritories] = useState(channel.availableTerritories.join(', '));

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-[#11162A] border border-white/15 p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Radio className="w-5 h-5 text-violet-400" />
            Configure Channel
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full rounded-xl bg-[#171D35] border border-white/10 px-3.5 py-2.5 text-sm text-white"
        />

        <div className="grid grid-cols-3 gap-2.5">
          <input
            type="text"
            value={shortCode}
            onChange={(e) => setShortCode(e.target.value.toUpperCase())}
            className="rounded-xl bg-[#171D35] border border-white/10 px-3 py-2 text-xs text-white"
          />
          <input
            type="text"
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            className="rounded-xl bg-[#171D35] border border-white/10 px-3 py-2 text-xs text-white"
          />
          <input
            type="color"
            value={brandColor}
            onChange={(e) => setBrandColor(e.target.value)}
            className="w-full h-9 rounded-xl bg-[#171D35] border border-white/10 p-1 cursor-pointer"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as ChannelCategory)}
            className="rounded-xl bg-[#171D35] border border-white/10 px-3 py-2 text-xs text-white"
          >
            {CATEGORIES.filter((c) => c !== 'All').map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            value={accessTier}
            onChange={(e) => setAccessTier(e.target.value as AccessTier)}
            className="rounded-xl bg-[#171D35] border border-white/10 px-3 py-2 text-xs text-white"
          >
            <option value="FREE">FREE</option>
            <option value="PREMIUM">PREMIUM</option>
          </select>
        </div>

        <div>
          <label className="block text-xs text-slate-400 mb-1">
            Stream URL (YouTube Live, Facebook Live, or HLS .m3u8)
          </label>
          <input
            type="url"
            value={streamUrl}
            onChange={(e) => setStreamUrl(e.target.value)}
            placeholder="https://youtube.com/live/... or https://facebook.com/.../videos/..."
            className="w-full rounded-xl bg-[#171D35] border border-white/10 px-3 py-2 text-xs font-mono text-white"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Language</label>
            <input
              type="text"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full rounded-xl bg-[#171D35] border border-white/10 px-3 py-2 text-xs text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">
              Available Territories
            </label>
            <input
              type="text"
              value={territories}
              onChange={(e) => setTerritories(e.target.value)}
              className="w-full rounded-xl bg-[#171D35] border border-white/10 px-3 py-2 text-xs text-white"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-white/5 text-xs font-semibold text-slate-300 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() =>
              onSave({
                name,
                shortCode,
                brandColor,
                category,
                country,
                language,
                streamUrl: streamUrl.trim() || undefined,
                accessTier,
                availableTerritories: territories
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean),
              })
            }
            className="px-4 py-2 rounded-xl som-gradient-btn text-xs font-bold text-white cursor-pointer"
          >
            Save Changes
          </button>
        </div>
      </div>
    </div>
  );
}
