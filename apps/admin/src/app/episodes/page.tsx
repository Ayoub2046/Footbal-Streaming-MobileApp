'use client';

import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  ListVideo,
  Loader2,
  Plus,
  UploadCloud,
  X,
} from 'lucide-react';
import Image from 'next/image';
import React, { useMemo, useRef, useState } from 'react';
import { StatusBadge } from '@/components/StatusBadge';
import { adminUploadMediaFile } from '@/services/apiClient';
import { useAdmin } from '@/state/AdminContext';

export default function EpisodesAdminPage() {
  const { series, episodes, addEpisode, toggleEpisodePublish } = useAdmin();

  const videoInputRef = useRef<HTMLInputElement>(null);
  const [selectedSeriesId, setSelectedSeriesId] = useState<string>('ALL');
  const [showAdd, setShowAdd] = useState(false);

  const [formSeriesId, setFormSeriesId] = useState(series[0]?.id ?? '');
  const [seasonNumber, setSeasonNumber] = useState(1);
  const [episodeNumber, setEpisodeNumber] = useState(4);
  const [title, setTitle] = useState('');
  const [durationLabel, setDurationLabel] = useState('46m');
  const [description, setDescription] = useState('');
  const [streamUrl, setStreamUrl] = useState('');
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const visibleEpisodes = useMemo(() => {
    if (selectedSeriesId === 'ALL') return episodes;
    return episodes.filter((e) => e.seriesId === selectedSeriesId);
  }, [episodes, selectedSeriesId]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetSeries = series.find((s) => s.id === formSeriesId) ?? series[0];
    if (!targetSeries || !title.trim()) return;

    setSaving(true);
    setBanner(null);
    try {
      let finalStreamUrl =
        streamUrl.trim() ||
        'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4';

      if (videoFile) {
        const uploaded = await adminUploadMediaFile(videoFile, 'movies');
        finalStreamUrl = uploaded.publicUrl;
      }

      const res = await addEpisode({
        seriesId: targetSeries.id,
        seriesTitle: targetSeries.title,
        seasonNumber,
        episodeNumber,
        title: title.trim(),
        description: description.trim() || 'New episode added via Admin Panel.',
        durationLabel,
        thumbnailUrl:
          targetSeries.posterUrl && targetSeries.posterUrl !== '/images/poster-stadium.jpg'
            ? targetSeries.posterUrl
            : '/images/poster-mogadishu.jpg',
        streamUrl: finalStreamUrl,
        published: true,
      });

      if (!res.ok) {
        setBanner({ type: 'err', text: res.error ?? 'Failed saving episode.' });
        return;
      }

      setBanner({
        type: 'ok',
        text: `Published "${title.trim()}" (S${seasonNumber} E${episodeNumber}) live to Supabase! Pull down to refresh in the SomStream Mobile App to watch it immediately.`,
      });
      setTitle('');
      setDescription('');
      setStreamUrl('');
      setVideoFile(null);
      setShowAdd(false);
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Upload failed.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">Episodes</h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Upload video clips or paste YouTube / Facebook / MP4 / HLS links for SomStream series
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setFormSeriesId(series[0]?.id ?? '');
            setShowAdd(true);
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl som-gradient-btn text-xs font-bold text-white cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add Episode
        </button>
      </div>

      {banner ? (
        <div
          className={`p-3.5 rounded-2xl border text-xs flex items-center gap-2 font-semibold ${
            banner.type === 'ok'
              ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-200'
              : 'bg-red-500/15 border-red-500/35 text-red-200'
          }`}
        >
          {banner.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
          )}
          <span>{banner.text}</span>
        </div>
      ) : null}

      {/* Series Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSelectedSeriesId('ALL')}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
            selectedSeriesId === 'ALL'
              ? 'bg-violet-600 border-violet-500 text-white'
              : 'bg-[#171D35] border-white/10 text-slate-300'
          }`}
        >
          All Series ({episodes.length})
        </button>
        {series.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setSelectedSeriesId(s.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
              selectedSeriesId === s.id
                ? 'bg-violet-600 border-violet-500 text-white'
                : 'bg-[#171D35] border-white/10 text-slate-300'
            }`}
          >
            {s.title}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {visibleEpisodes.map((ep) => {
          const safeThumb =
            ep.thumbnailUrl && ep.thumbnailUrl !== '/images/poster-stadium.jpg'
              ? ep.thumbnailUrl
              : '/images/poster-mogadishu.jpg';
          return (
            <div
              key={ep.id}
              className="rounded-2xl bg-[#171D35] border border-white/[0.08] p-4 flex gap-4 items-center"
            >
              <Image
                src={safeThumb}
                alt={ep.title}
                width={112}
                height={80}
                unoptimized
                className="w-28 h-20 rounded-xl object-cover border border-white/10 shrink-0"
              />
              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-violet-300">
                    {ep.seriesTitle} • S{ep.seasonNumber} E{ep.episodeNumber}
                  </span>
                  <span className="text-[11px] text-slate-400">{ep.durationLabel}</span>
                </div>
                <h3 className="text-sm font-bold text-white truncate">{ep.title}</h3>
                <p className="text-xs text-slate-400 line-clamp-2">{ep.description}</p>

                <div className="flex items-center justify-between pt-2">
                  <span className="text-[11px] text-slate-400 flex items-center gap-1">
                    <Eye className="w-3.5 h-3.5 text-sky-400" />
                    {ep.viewsCount.toLocaleString()} views
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleEpisodePublish(ep.id)}
                    className="cursor-pointer"
                  >
                    <StatusBadge
                      label={ep.published ? 'Published' : 'Unpublished'}
                      tone={ep.published ? 'success' : 'neutral'}
                    />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form
            onSubmit={handleAdd}
            className="w-full max-w-md rounded-2xl bg-[#11162A] border border-white/15 p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <ListVideo className="w-5 h-5 text-violet-400" />
                Add Episode
              </h2>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <select
              value={formSeriesId || series[0]?.id || ''}
              onChange={(e) => setFormSeriesId(e.target.value)}
              className="w-full rounded-xl bg-[#171D35] border border-white/10 px-3 py-2.5 text-sm text-white"
            >
              {series.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Season #</label>
                <input
                  type="number"
                  min={1}
                  value={seasonNumber}
                  onChange={(e) => setSeasonNumber(Number(e.target.value) || 1)}
                  className="w-full rounded-xl bg-[#171D35] border border-white/10 px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Episode #</label>
                <input
                  type="number"
                  min={1}
                  value={episodeNumber}
                  onChange={(e) => setEpisodeNumber(Number(e.target.value) || 1)}
                  className="w-full rounded-xl bg-[#171D35] border border-white/10 px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Duration</label>
                <input
                  type="text"
                  value={durationLabel}
                  onChange={(e) => setDurationLabel(e.target.value)}
                  className="w-full rounded-xl bg-[#171D35] border border-white/10 px-3 py-2 text-xs text-white"
                />
              </div>
            </div>

            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Episode Title"
              className="w-full rounded-xl bg-[#171D35] border border-white/10 px-3.5 py-2.5 text-sm text-white"
              required
            />

            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Episode synopsis..."
              className="w-full rounded-xl bg-[#171D35] border border-white/10 px-3.5 py-2.5 text-sm text-white"
            />

            <div className="space-y-2">
              <label className="block text-[11px] text-slate-400 font-semibold">
                Video Source (Upload MP4 Clip OR Paste YouTube / Facebook / HLS URL)
              </label>
              <input
                type="url"
                value={streamUrl}
                onChange={(e) => setStreamUrl(e.target.value)}
                placeholder="https://youtube.com/watch?v=... or https://...mp4"
                className="w-full rounded-xl bg-[#171D35] border border-white/10 px-3 py-2 text-xs text-white"
              />
              <input
                ref={videoInputRef}
                type="file"
                accept="video/mp4,video/webm,video/quicktime"
                className="hidden"
                onChange={(e) => setVideoFile(e.target.files?.[0] ?? null)}
              />
              <button
                type="button"
                onClick={() => videoInputRef.current?.click()}
                className="w-full px-3 py-2 rounded-xl bg-[#171D35] border border-dashed border-violet-500/45 text-xs font-semibold text-violet-200 flex items-center justify-center gap-2 cursor-pointer"
              >
                <UploadCloud className="w-4 h-4" />
                {videoFile
                  ? `Selected: ${videoFile.name} (${(videoFile.size / (1024 * 1024)).toFixed(1)} MB)`
                  : 'Or Upload Video Clip (MP4/WebM/MOV up to 50 MB)'}
              </button>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full som-gradient-btn rounded-xl py-2.5 text-sm font-bold text-white cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              {saving ? 'Publishing to Supabase...' : 'Publish Episode Live'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
