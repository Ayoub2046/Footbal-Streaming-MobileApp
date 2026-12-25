'use client';

import { Clapperboard, Plus, Star, X } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import React, { useState } from 'react';
import { StatusBadge } from '@/components/StatusBadge';
import { useAdmin } from '@/state/AdminContext';
import { AccessTier } from '@/types/admin';

export default function SeriesAdminPage() {
  const { series, addSeries, toggleSeriesPublish } = useAdmin();
  const [showCreate, setShowCreate] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [genre, setGenre] = useState('Drama');
  const [releaseYear, setReleaseYear] = useState(2026);
  const [accessTier, setAccessTier] = useState<AccessTier>('FREE');
  const [seasonsCount, setSeasonsCount] = useState(1);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    addSeries({
      title: title.trim(),
      description: description.trim() || 'Original SomStream multi-season series.',
      posterUrl: '/images/poster-abyssal.jpg',
      backdropUrl: '/images/poster-horizon.jpg',
      genre,
      genres: [genre],
      releaseYear,
      rating: 4.8,
      accessTier,
      seasonsCount,
      episodesCount: 0,
      published: true,
    });
    setTitle('');
    setDescription('');
    setShowCreate(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">Series</h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Manage multi-season TV series, access tiers, and catalog visibility
          </p>
        </div>

        <div className="flex gap-2.5">
          <Link
            href="/episodes"
            className="px-4 py-2 rounded-xl bg-[#171D35] border border-white/10 text-xs font-semibold text-slate-200 hover:border-violet-500/50"
          >
            Manage Episodes →
          </Link>
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl som-gradient-btn text-xs font-bold text-white cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            New Series
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {series.map((item) => (
          <div
            key={item.id}
            className="rounded-2xl bg-[#171D35] border border-white/[0.08] overflow-hidden flex flex-col"
          >
            <div className="relative h-44">
              <Image
                src={item.backdropUrl}
                alt={item.title}
                width={480}
                height={176}
                unoptimized
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#171D35] via-black/35 to-transparent" />
              <div className="absolute top-3 left-3 flex gap-2">
                <StatusBadge
                  label={item.accessTier}
                  tone={item.accessTier === 'FREE' ? 'free' : 'premium'}
                />
                <StatusBadge
                  label={item.published ? 'Published' : 'Draft'}
                  tone={item.published ? 'success' : 'neutral'}
                />
              </div>
              <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between">
                <div>
                  <h2 className="text-lg font-extrabold text-white">{item.title}</h2>
                  <p className="text-xs text-slate-300">
                    {item.genre} • {item.releaseYear}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-black/50 text-xs font-bold text-amber-300">
                  <Star className="w-3.5 h-3.5 fill-amber-300" />
                  {item.rating}
                </span>
              </div>
            </div>

            <div className="p-4 flex-1 flex flex-col justify-between gap-4">
              <p className="text-xs text-slate-300 leading-relaxed line-clamp-2">
                {item.description}
              </p>

              <div className="flex items-center justify-between pt-3 border-t border-white/[0.06] text-xs">
                <span className="text-slate-400">
                  <strong className="text-white">{item.seasonsCount}</strong> Seasons •{' '}
                  <strong className="text-white">{item.episodesCount}</strong> Episodes
                </span>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => toggleSeriesPublish(item.id)}
                    className="px-3 py-1.5 rounded-lg bg-[#11162A] border border-white/10 font-semibold text-slate-200 hover:border-violet-500/40 cursor-pointer"
                  >
                    {item.published ? 'Unpublish' : 'Publish'}
                  </button>
                  <Link
                    href="/episodes"
                    className="px-3 py-1.5 rounded-lg bg-violet-600/20 border border-violet-500/35 font-semibold text-violet-200"
                  >
                    Episodes
                  </Link>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {showCreate && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreate}
            className="w-full max-w-md rounded-2xl bg-[#11162A] border border-white/15 p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Clapperboard className="w-5 h-5 text-violet-400" />
                Create Series
              </h2>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Series Title"
              className="w-full rounded-xl bg-[#171D35] border border-white/10 px-3.5 py-2.5 text-sm text-white"
              required
            />
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Series description..."
              className="w-full rounded-xl bg-[#171D35] border border-white/10 px-3.5 py-2.5 text-sm text-white"
            />
            <div className="grid grid-cols-3 gap-2.5">
              <input
                type="text"
                value={genre}
                onChange={(e) => setGenre(e.target.value)}
                placeholder="Genre"
                className="rounded-xl bg-[#171D35] border border-white/10 px-3 py-2 text-xs text-white"
              />
              <input
                type="number"
                value={releaseYear}
                onChange={(e) => setReleaseYear(Number(e.target.value) || 2026)}
                className="rounded-xl bg-[#171D35] border border-white/10 px-3 py-2 text-xs text-white"
              />
              <input
                type="number"
                min={1}
                value={seasonsCount}
                onChange={(e) => setSeasonsCount(Number(e.target.value) || 1)}
                className="rounded-xl bg-[#171D35] border border-white/10 px-3 py-2 text-xs text-white"
              />
            </div>
            <select
              value={accessTier}
              onChange={(e) => setAccessTier(e.target.value as AccessTier)}
              className="w-full rounded-xl bg-[#171D35] border border-white/10 px-3 py-2 text-xs text-white"
            >
              <option value="FREE">FREE Series</option>
              <option value="PREMIUM">PREMIUM Series</option>
            </select>

            <button
              type="submit"
              className="w-full som-gradient-btn rounded-xl py-2.5 text-sm font-bold text-white cursor-pointer"
            >
              Create Series
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
