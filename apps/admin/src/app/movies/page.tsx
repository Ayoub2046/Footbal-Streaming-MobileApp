'use client';

import {
  CheckCircle2,
  Download,
  Edit3,
  Eye,
  Film,
  Globe,
  Search,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import React, { useMemo, useState } from 'react';
import { StatusBadge } from '@/components/StatusBadge';
import { useAdmin } from '@/state/AdminContext';
import { AccessTier, AdminMovie } from '@/types/admin';

export default function MoviesAdminPage() {
  const { movies, toggleMoviePublish, updateMovie, deleteMovie } = useAdmin();

  const [query, setQuery] = useState('');
  const [tierFilter, setTierFilter] = useState<'ALL' | AccessTier | 'UNPUBLISHED'>('ALL');
  const [editingMovie, setEditingMovie] = useState<AdminMovie | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return movies.filter((m) => {
      const matchesQ =
        !q ||
        m.title.toLowerCase().includes(q) ||
        m.genre.toLowerCase().includes(q) ||
        m.language.toLowerCase().includes(q);
      const matchesTier =
        tierFilter === 'ALL'
          ? true
          : tierFilter === 'UNPUBLISHED'
          ? !m.published
          : m.accessTier === tierFilter;
      return matchesQ && matchesTier;
    });
  }, [movies, query, tierFilter]);

  const freeCount = movies.filter((m) => m.accessTier === 'FREE').length;
  const offlineCount = movies.filter((m) => m.accessRules.freeOfflineDownload).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">
            Movies &amp; Free Catalog
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            {movies.length} total movies • {freeCount} Free Movies • {offlineCount} Free-Offline enabled
          </p>
        </div>

        <Link
          href="/uploads"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl som-gradient-btn text-xs font-bold text-white shadow-lg shadow-violet-700/25"
        >
          <UploadCloud className="w-4 h-4" />
          Upload New Movie
        </Link>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search movies by title, genre, or language..."
            className="w-full rounded-xl bg-[#171D35] border border-white/10 pl-10 pr-4 py-2 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-violet-500"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              { key: 'ALL', label: 'All Movies' },
              { key: 'FREE', label: 'FREE Movies' },
              { key: 'PREMIUM', label: 'Premium' },
              { key: 'UNPUBLISHED', label: 'Drafts' },
            ] as const
          ).map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setTierFilter(f.key)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer transition ${
                tierFilter === f.key
                  ? 'bg-violet-600 border-violet-500 text-white'
                  : 'bg-[#171D35] border-white/10 text-slate-300 hover:text-white'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Movies Table */}
      <div className="rounded-2xl bg-[#171D35] border border-white/[0.08] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/[0.08] bg-[#11162A] text-[11px] font-bold uppercase tracking-wider text-slate-400">
                <th className="py-3.5 px-4">Movie</th>
                <th className="py-3.5 px-4">Tier</th>
                <th className="py-3.5 px-4">Online / Offline Rules</th>
                <th className="py-3.5 px-4">Pipeline</th>
                <th className="py-3.5 px-4">Performance</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] text-sm">
              {filtered.map((mov) => (
                <tr key={mov.id} className="hover:bg-white/[0.02] transition">
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-3">
                      <Image
                        src={mov.posterUrl}
                        alt={mov.title}
                        width={44}
                        height={60}
                        unoptimized
                        className="w-11 h-15 rounded-lg object-cover border border-white/10 shrink-0"
                      />
                      <div>
                        <p className="font-bold text-white">{mov.title}</p>
                        <p className="text-xs text-slate-400">
                          {mov.genre} • {mov.releaseYear} • {mov.durationMinutes}m
                        </p>
                        <p className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                          <Globe className="w-3 h-3" />
                          {mov.accessRules.availableTerritories.join(', ')}
                        </p>
                      </div>
                    </div>
                  </td>

                  <td className="py-3.5 px-4">
                    <StatusBadge
                      label={mov.accessTier}
                      tone={mov.accessTier === 'FREE' ? 'free' : 'premium'}
                    />
                  </td>

                  <td className="py-3.5 px-4 text-xs text-slate-300 space-y-1">
                    <p>
                      Online:{' '}
                      <span className="font-semibold text-white">
                        {mov.accessRules.freeOnline ? 'Free & Premium' : 'Premium Only'}
                      </span>
                    </p>
                    <p>
                      Offline:{' '}
                      <span
                        className={`font-semibold ${
                          mov.accessRules.freeOfflineDownload
                            ? 'text-emerald-400'
                            : mov.accessRules.premiumOfflineDownload
                            ? 'text-violet-300'
                            : 'text-slate-400'
                        }`}
                      >
                        {mov.accessRules.freeOfflineDownload
                          ? `Free (${mov.accessRules.downloadExpirationDays ?? '∞'}d)`
                          : mov.accessRules.premiumOfflineDownload
                          ? `Premium (${mov.accessRules.downloadExpirationDays ?? '∞'}d)`
                          : 'Disabled'}
                      </span>
                    </p>
                  </td>

                  <td className="py-3.5 px-4">
                    <div className="space-y-1">
                      <StatusBadge
                        label={mov.playbackReady ? 'Playback Ready' : mov.encodingStatus}
                        tone={mov.playbackReady ? 'success' : 'warning'}
                      />
                      <p className="text-[10px] text-slate-400">
                        {mov.accessRules.drmProtected ? 'DRM Vault Enabled' : 'Standard'}
                      </p>
                    </div>
                  </td>

                  <td className="py-3.5 px-4 text-xs text-slate-300 space-y-1">
                    <p className="flex items-center gap-1.5">
                      <Eye className="w-3.5 h-3.5 text-sky-400" />
                      {mov.viewsCount.toLocaleString()} views
                    </p>
                    <p className="flex items-center gap-1.5">
                      <Download className="w-3.5 h-3.5 text-violet-400" />
                      {mov.downloadsCount.toLocaleString()} downloads
                    </p>
                  </td>

                  <td className="py-3.5 px-4">
                    <button
                      type="button"
                      onClick={() => toggleMoviePublish(mov.id)}
                      className="cursor-pointer"
                    >
                      <StatusBadge
                        label={mov.published ? 'Published' : 'Unpublished'}
                        tone={mov.published ? 'success' : 'neutral'}
                        dot={mov.published}
                      />
                    </button>
                  </td>

                  <td className="py-3.5 px-4 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingMovie(mov)}
                        className="p-2 rounded-lg bg-[#11162A] border border-white/10 text-slate-300 hover:text-white hover:border-violet-500/50 cursor-pointer"
                        title="Edit access & licensing rules"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteMovie(mov.id)}
                        className="p-2 rounded-lg bg-[#11162A] border border-white/10 text-slate-300 hover:text-red-400 hover:border-red-500/40 cursor-pointer"
                        title="Delete movie"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {filtered.length === 0 && (
            <div className="py-12 text-center text-slate-400 text-sm">
              <Film className="w-8 h-8 mx-auto mb-2 text-slate-500" />
              No movies match your filter.
            </div>
          )}
        </div>
      </div>

      {/* Access Rules Edit Modal */}
      {editingMovie && (
        <MovieRulesModal
          movie={editingMovie}
          onClose={() => setEditingMovie(null)}
          onSave={(patch) => {
            updateMovie(editingMovie.id, patch);
            setEditingMovie(null);
          }}
        />
      )}
    </div>
  );
}

function MovieRulesModal({
  movie,
  onClose,
  onSave,
}: {
  movie: AdminMovie;
  onClose: () => void;
  onSave: (patch: Partial<AdminMovie>) => void;
}) {
  const [accessTier, setAccessTier] = useState<AccessTier>(movie.accessTier);
  const [published, setPublished] = useState(movie.published);
  const [freeOnline, setFreeOnline] = useState(movie.accessRules.freeOnline);
  const [freeOfflineDownload, setFreeOfflineDownload] = useState(
    movie.accessRules.freeOfflineDownload
  );
  const [premiumOnline, setPremiumOnline] = useState(movie.accessRules.premiumOnline);
  const [premiumOfflineDownload, setPremiumOfflineDownload] = useState(
    movie.accessRules.premiumOfflineDownload
  );
  const [expirationDays, setExpirationDays] = useState<number | null>(
    movie.accessRules.downloadExpirationDays
  );
  const [territoriesText, setTerritoriesText] = useState(
    movie.accessRules.availableTerritories.join(', ')
  );
  const [availableFrom, setAvailableFrom] = useState(movie.accessRules.availableFrom);
  const [availableUntil, setAvailableUntil] = useState(movie.accessRules.availableUntil ?? '');

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl bg-[#11162A] border border-white/15 p-6 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-white">Edit Licensing Rules</h2>
            <p className="text-xs text-slate-400">{movie.title}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => {
              setAccessTier('FREE');
              setFreeOnline(true);
            }}
            className={`p-3 rounded-xl border text-xs font-bold cursor-pointer ${
              accessTier === 'FREE'
                ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300'
                : 'bg-[#171D35] border-white/10 text-slate-400'
            }`}
          >
            FREE TIER
          </button>
          <button
            type="button"
            onClick={() => {
              setAccessTier('PREMIUM');
              setFreeOnline(false);
              setFreeOfflineDownload(false);
            }}
            className={`p-3 rounded-xl border text-xs font-bold cursor-pointer ${
              accessTier === 'PREMIUM'
                ? 'bg-violet-600/25 border-violet-500 text-violet-200'
                : 'bg-[#171D35] border-white/10 text-slate-400'
            }`}
          >
            PREMIUM TIER
          </button>
        </div>

        <div className="space-y-2 rounded-xl bg-[#171D35] border border-white/[0.06] p-3.5 text-xs">
          {[
            { label: 'Free Online Viewing', val: freeOnline, set: setFreeOnline },
            {
              label: 'Free Offline Download',
              val: freeOfflineDownload,
              set: setFreeOfflineDownload,
            },
            { label: 'Premium Online Viewing', val: premiumOnline, set: setPremiumOnline },
            {
              label: 'Premium Offline Download',
              val: premiumOfflineDownload,
              set: setPremiumOfflineDownload,
            },
            { label: 'Published in Mobile Catalog', val: published, set: setPublished },
          ].map((row) => (
            <label
              key={row.label}
              className="flex items-center justify-between py-1 cursor-pointer"
            >
              <span className="text-slate-200 font-medium">{row.label}</span>
              <input
                type="checkbox"
                checked={row.val}
                onChange={(e) => row.set(e.target.checked)}
                className="accent-violet-600 w-4 h-4"
              />
            </label>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block text-slate-400 mb-1 font-semibold">
              Download Expiration (days)
            </label>
            <input
              type="number"
              value={expirationDays ?? ''}
              placeholder="Never"
              onChange={(e) =>
                setExpirationDays(e.target.value ? Number(e.target.value) : null)
              }
              className="w-full rounded-xl bg-[#171D35] border border-white/10 px-3 py-2 text-white"
            />
          </div>
          <div>
            <label className="block text-slate-400 mb-1 font-semibold">
              Territories (comma-sep)
            </label>
            <input
              type="text"
              value={territoriesText}
              onChange={(e) => setTerritoriesText(e.target.value)}
              className="w-full rounded-xl bg-[#171D35] border border-white/10 px-3 py-2 text-white"
            />
          </div>
          <div>
            <label className="block text-slate-400 mb-1 font-semibold">Available From</label>
            <input
              type="date"
              value={availableFrom}
              onChange={(e) => setAvailableFrom(e.target.value)}
              className="w-full rounded-xl bg-[#171D35] border border-white/10 px-3 py-2 text-white"
            />
          </div>
          <div>
            <label className="block text-slate-400 mb-1 font-semibold">Available Until</label>
            <input
              type="date"
              value={availableUntil}
              onChange={(e) => setAvailableUntil(e.target.value)}
              className="w-full rounded-xl bg-[#171D35] border border-white/10 px-3 py-2 text-white"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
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
                accessTier,
                published,
                accessRules: {
                  ...movie.accessRules,
                  freeOnline,
                  freeOfflineDownload,
                  premiumOnline,
                  premiumOfflineDownload,
                  downloadExpirationDays: expirationDays,
                  availableTerritories: territoriesText
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean),
                  availableFrom,
                  availableUntil: availableUntil || undefined,
                },
              })
            }
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl som-gradient-btn text-xs font-bold text-white cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            Save Access Rules
          </button>
        </div>
      </div>
    </div>
  );
}
