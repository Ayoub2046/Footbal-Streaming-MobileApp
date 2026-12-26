'use client';

import {
  AlertTriangle,
  CheckCircle2,
  Clapperboard,
  Clock,
  FileVideo,
  Image as ImageIcon,
  Layers,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  UploadCloud,
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import React, { useEffect, useRef, useState } from 'react';
import { StatusBadge } from '@/components/StatusBadge';
import { adminUploadMediaFile } from '@/services/apiClient';
import {
  allocateMockPresignedSession,
  formatMb,
  validateVideoFile,
} from '@/services/uploadPipeline';
import { useAdmin } from '@/state/AdminContext';
import { AccessTier } from '@/types/admin';

const GENRE_OPTIONS = [
  'Action',
  'Drama',
  'Adventure',
  'Comedy',
  'Documentary',
  'Animation',
];

const SUBTITLE_OPTIONS = ['English', 'Somali', 'Arabic', 'French'];
const TERRITORY_OPTIONS = ['Global', 'SO', 'KE', 'UK', 'AE', 'US', 'ET', 'DJ'];

const POSTER_PRESETS = [
  { label: 'Banadir Nights Art', url: '/images/poster-mogadishu.jpg' },
  { label: 'Horizon Eclipse Art', url: '/images/poster-horizon.jpg' },
  { label: 'Red Dune Art', url: '/images/poster-desert.jpg' },
  { label: 'Abyssal Reef Art', url: '/images/poster-abyssal.jpg' },
  { label: 'Cyber Meridian Art', url: '/images/poster-cyber.jpg' },
];

export default function MovieUploadsPage() {
  const {
    uploadJobs,
    pendingQuickFile,
    setPendingQuickFile,
    startMovieUpload,
    retryUploadJob,
  } = useAdmin();

  const videoInputRef = useRef<HTMLInputElement>(null);
  const posterInputRef = useRef<HTMLInputElement>(null);
  const backdropInputRef = useRef<HTMLInputElement>(null);

  const [dragging, setDragging] = useState(false);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [posterFile, setPosterFile] = useState<File | null>(null);
  const [backdropFile, setBackdropFile] = useState<File | null>(null);
  const [uploadingNow, setUploadingNow] = useState(false);
  const [selectedFile, setSelectedFile] = useState<{ name: string; sizeMb: number }>(
    () =>
      pendingQuickFile ?? {
        name: 'No video selected yet (pick an MP4/WebM/MOV clip)',
        sizeMb: 1,
      }
  );
  const [fileError, setFileError] = useState('');

  const [title, setTitle] = useState(() => {
    if (!pendingQuickFile) return '';
    return pendingQuickFile.name
      .replace(/\.[^/.]+$/, '')
      .replace(/[_-]+/g, ' ')
      .trim()
      .replace(/\b\w/g, (c) => c.toUpperCase());
  });
  const [description, setDescription] = useState('');
  const [genre, setGenre] = useState('Drama');
  const [releaseYear, setReleaseYear] = useState(2026);
  const [durationMinutes, setDurationMinutes] = useState(114);
  const [language, setLanguage] = useState('Somali / English');
  const [subtitles, setSubtitles] = useState<string[]>(['English', 'Somali']);
  const [trailerUrl, setTrailerUrl] = useState(
    'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4'
  );
  const [posterUrl, setPosterUrl] = useState('/images/poster-mogadishu.jpg');
  const [backdropUrl, setBackdropUrl] = useState('/images/poster-horizon.jpg');

  // Access & Licensing Settings
  const [accessTier, setAccessTier] = useState<AccessTier>('FREE');
  const [freeOnline, setFreeOnline] = useState(true);
  const [freeOfflineDownload, setFreeOfflineDownload] = useState(true);
  const [premiumOnline, setPremiumOnline] = useState(true);
  const [premiumOfflineDownload, setPremiumOfflineDownload] = useState(true);
  const [downloadExpirationDays, setDownloadExpirationDays] = useState<number | null>(30);
  const [territories, setTerritories] = useState<string[]>(['Global', 'SO', 'KE', 'UK']);
  const [availableFrom, setAvailableFrom] = useState('2026-12-25');
  const [availableUntil, setAvailableUntil] = useState('2027-12-31');
  const [drmProtected, setDrmProtected] = useState(true);
  const [published, setPublished] = useState(true);
  const [simulateError, setSimulateError] = useState(false);

  const [formBanner, setFormBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  useEffect(() => {
    return () => {
      setPendingQuickFile(null);
    };
  }, [setPendingQuickFile]);

  const handleVideoFilePicked = (file?: File) => {
    if (!file) return;
    const validation = validateVideoFile(file);
    if (!validation.valid) {
      setFileError(validation.error ?? 'Invalid video file.');
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      setFileError('Direct Supabase Storage clip upload supports files up to 50 MB.');
      return;
    }
    setFileError('');
    setVideoFile(file);
    const sizeMb = Math.max(1, Math.round(file.size / (1024 * 1024)));
    setSelectedFile({ name: file.name, sizeMb });
    if (!title.trim()) {
      const cleaned = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ');
      setTitle(cleaned.replace(/\b\w/g, (c) => c.toUpperCase()));
    }
  };

  const handleImageFilePicked = (
    file: File | undefined,
    target: 'poster' | 'backdrop'
  ) => {
    if (!file) return;
    if (target === 'poster') setPosterFile(file);
    else setBackdropFile(file);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        if (target === 'poster') setPosterUrl(reader.result);
        else setBackdropUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const toggleItem = (list: string[], value: string, setter: (v: string[]) => void) => {
    if (list.includes(value)) {
      if (list.length === 1) return;
      setter(list.filter((i) => i !== value));
    } else {
      setter([...list, value]);
    }
  };

  const handleTierChange = (tier: AccessTier) => {
    setAccessTier(tier);
    if (tier === 'FREE') {
      setFreeOnline(true);
      setFreeOfflineDownload(true);
    } else {
      setFreeOnline(false);
      setFreeOfflineDownload(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormBanner({ type: 'err', text: 'Movie title is required before starting upload.' });
      return;
    }
    const cleanDescription =
      description.trim().length >= 5
        ? description.trim()
        : `${title.trim()} — Uploaded via SomStream Admin Dashboard.`;
    if (fileError) {
      setFormBanner({ type: 'err', text: fileError });
      return;
    }

    setUploadingNow(true);
    setFormBanner(null);

    try {
      let finalStreamUrl = trailerUrl.trim();
      if (videoFile) {
        setFormBanner({
          type: 'ok',
          text: `Uploading "${videoFile.name}" (${(videoFile.size / (1024 * 1024)).toFixed(1)} MB) directly to Supabase Storage...`,
        });
        const uploadedVideo = await adminUploadMediaFile(videoFile, 'movies');
        finalStreamUrl = uploadedVideo.publicUrl;
      }

      let finalPosterUrl = posterUrl;
      if (posterFile) {
        const uploadedPoster = await adminUploadMediaFile(posterFile, 'posters');
        finalPosterUrl = uploadedPoster.publicUrl;
      } else if (finalPosterUrl.startsWith('data:')) {
        finalPosterUrl = '/images/poster-mogadishu.jpg';
      }

      let finalBackdropUrl = backdropUrl;
      if (backdropFile) {
        const uploadedBackdrop = await adminUploadMediaFile(backdropFile, 'posters');
        finalBackdropUrl = uploadedBackdrop.publicUrl;
      } else if (finalBackdropUrl.startsWith('data:')) {
        finalBackdropUrl = finalPosterUrl;
      }

      const res = await startMovieUpload({
        title,
        description: cleanDescription,
        posterUrl: finalPosterUrl,
        backdropUrl: finalBackdropUrl,
        genre,
        genres: [genre],
        releaseYear,
        durationMinutes: Math.max(1, durationMinutes),
        language,
        subtitles,
        trailerUrl: finalStreamUrl,
        streamUrl: finalStreamUrl,
        accessTier,
        published,
        fileName: videoFile?.name ?? selectedFile.name,
        fileSizeMb: videoFile
          ? Math.max(1, Math.round(videoFile.size / (1024 * 1024)))
          : selectedFile.sizeMb,
        simulateError,
        accessRules: {
          freeOnline,
          freeOfflineDownload,
          premiumOnline,
          premiumOfflineDownload,
          downloadExpirationDays,
          availableTerritories: territories,
          availableFrom,
          availableUntil: availableUntil || undefined,
          drmProtected,
        },
      });

      if (!res.ok) {
        setFormBanner({
          type: 'err',
          text: res.error ?? 'Failed saving uploaded movie to Supabase.',
        });
        return;
      }

      setFormBanner({
        type: 'ok',
        text: `Published "${title}" live to Supabase Storage & Database! Pull down to refresh in the SomStream Mobile App to watch it immediately.`,
      });
      setTitle('');
      setDescription('');
      setVideoFile(null);
      setPosterFile(null);
      setBackdropFile(null);
      setSimulateError(false);
    } catch (err) {
      setFormBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Upload failed. Check that the NestJS API is running on port 4000.',
      });
    } finally {
      setUploadingNow(false);
    }
  };

  const presignedPreview = allocateMockPresignedSession(selectedFile.name);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">
            Admin Movie Upload System
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Upload free or premium movies directly to background video storage &amp; HLS encoding
          </p>
        </div>
        <Link
          href="/movies"
          className="px-4 py-2 rounded-xl bg-[#171D35] border border-white/10 text-xs font-semibold text-slate-200 hover:border-violet-500/50 transition"
        >
          View Movies Catalog →
        </Link>
      </div>

      {/* Architecture Rule Notice */}
      <div className="rounded-2xl bg-violet-600/10 border border-violet-500/30 p-4 flex flex-wrap items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-violet-300 shrink-0 mt-0.5" />
        <div className="text-xs text-slate-300 space-y-1">
          <p className="font-bold text-white">
            Direct Pre-Signed Storage Pipeline (Zero Large Video Payloads Through API Body)
          </p>
          <p className="text-slate-300">
            Selected files stream in 16 MB chunks directly to{' '}
            <code className="text-violet-300 font-mono">{presignedPreview.storageKey}</code>.
            Background workers generate 1080p/720p/480p HLS renditions, thumbnail sprites, and
            DRM-protected offline packages.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Left 2 Columns: Video File + Metadata + Artwork */}
        <div className="xl:col-span-2 space-y-5">
          {/* Drag & Drop Video Uploader */}
          <div className="rounded-2xl bg-[#171D35] border border-white/[0.08] p-5 space-y-4">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <FileVideo className="w-4 h-4 text-violet-400" />
              1. Source Video Asset
            </h2>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                handleVideoFilePicked(e.dataTransfer.files?.[0]);
              }}
              onClick={() => videoInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') videoInputRef.current?.click();
              }}
              className={`rounded-2xl border-2 border-dashed p-7 text-center cursor-pointer transition ${
                dragging
                  ? 'border-violet-400 bg-violet-600/15'
                  : 'border-white/15 bg-[#11162A] hover:border-violet-500/60'
              }`}
            >
              <input
                ref={videoInputRef}
                type="file"
                accept="video/*,.mp4,.mov,.mkv,.webm"
                className="hidden"
                onChange={(e) => handleVideoFilePicked(e.target.files?.[0])}
              />
              <div className="w-12 h-12 rounded-2xl bg-violet-600/20 border border-violet-500/35 flex items-center justify-center mx-auto mb-3">
                <UploadCloud className="w-6 h-6 text-violet-300" />
              </div>
              <p className="text-sm font-bold text-white">
                Drag &amp; drop master movie file here, or click to browse
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Supported: MP4, MOV, MKV, WEBM • Max 10 GB • Chunked multipart upload
              </p>

              <div className="mt-4 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-[#171D35] border border-white/10 text-xs">
                <Clapperboard className="w-3.5 h-3.5 text-emerald-400" />
                <span className="font-semibold text-white">{selectedFile.name}</span>
                <span className="text-slate-400">({formatMb(selectedFile.sizeMb)})</span>
              </div>
            </div>

            {fileError ? (
              <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/35 text-xs text-red-300 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{fileError}</span>
              </div>
            ) : null}
          </div>

          {/* Movie Metadata */}
          <div className="rounded-2xl bg-[#171D35] border border-white/[0.08] p-5 space-y-4">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-sky-400" />
              2. Movie Metadata &amp; Artwork
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Movie Title *
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Mogadishu Starlight"
                  className="w-full rounded-xl bg-[#11162A] border border-white/10 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-violet-500"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Description *
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Write an engaging editorial synopsis for mobile users..."
                  className="w-full rounded-xl bg-[#11162A] border border-white/10 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-violet-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Primary Genre
                </label>
                <select
                  value={genre}
                  onChange={(e) => setGenre(e.target.value)}
                  className="w-full rounded-xl bg-[#11162A] border border-white/10 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-violet-500"
                >
                  {GENRE_OPTIONS.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Release Year
                  </label>
                  <input
                    type="number"
                    value={releaseYear}
                    onChange={(e) => setReleaseYear(Number(e.target.value) || 2026)}
                    className="w-full rounded-xl bg-[#11162A] border border-white/10 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-violet-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Duration (min)
                  </label>
                  <input
                    type="number"
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(Number(e.target.value) || 90)}
                    className="w-full rounded-xl bg-[#11162A] border border-white/10 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-violet-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Audio Language
                </label>
                <input
                  type="text"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="w-full rounded-xl bg-[#11162A] border border-white/10 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-violet-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Trailer URL / Asset
                </label>
                <input
                  type="text"
                  value={trailerUrl}
                  onChange={(e) => setTrailerUrl(e.target.value)}
                  className="w-full rounded-xl bg-[#11162A] border border-white/10 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-violet-500"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-300 mb-2">
                  Subtitle Tracks
                </label>
                <div className="flex flex-wrap gap-2">
                  {SUBTITLE_OPTIONS.map((sub) => {
                    const active = subtitles.includes(sub);
                    return (
                      <button
                        key={sub}
                        type="button"
                        onClick={() => toggleItem(subtitles, sub, setSubtitles)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer transition ${
                          active
                            ? 'bg-violet-600/25 border-violet-500 text-violet-200'
                            : 'bg-[#11162A] border-white/10 text-slate-400 hover:text-white'
                        }`}
                      >
                        {sub}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Poster & Backdrop Pickers */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-2">
                  Poster Image
                </label>
                <div className="flex items-center gap-3 p-3 rounded-xl bg-[#11162A] border border-white/10">
                  <Image
                    src={posterUrl}
                    alt="Poster preview"
                    width={56}
                    height={80}
                    unoptimized
                    className="w-14 h-20 rounded-lg object-cover border border-white/10 shrink-0"
                  />
                  <div className="flex-1 space-y-2">
                    <select
                      value={POSTER_PRESETS.some((p) => p.url === posterUrl) ? posterUrl : ''}
                      onChange={(e) => e.target.value && setPosterUrl(e.target.value)}
                      className="w-full rounded-lg bg-[#171D35] border border-white/10 px-2.5 py-1.5 text-xs text-white"
                    >
                      <option value="">Custom uploaded image</option>
                      {POSTER_PRESETS.map((p) => (
                        <option key={p.url} value={p.url}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                    <input
                      ref={posterInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleImageFilePicked(e.target.files?.[0], 'poster')}
                    />
                    <button
                      type="button"
                      onClick={() => posterInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-semibold text-slate-200 cursor-pointer"
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                      Browse Poster
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-2">
                  Backdrop Image
                </label>
                <div className="flex items-center gap-3 p-3 rounded-xl bg-[#11162A] border border-white/10">
                  <Image
                    src={backdropUrl}
                    alt="Backdrop preview"
                    width={96}
                    height={64}
                    unoptimized
                    className="w-24 h-16 rounded-lg object-cover border border-white/10 shrink-0"
                  />
                  <div className="flex-1 space-y-2">
                    <select
                      value={
                        POSTER_PRESETS.some((p) => p.url === backdropUrl) ? backdropUrl : ''
                      }
                      onChange={(e) => e.target.value && setBackdropUrl(e.target.value)}
                      className="w-full rounded-lg bg-[#171D35] border border-white/10 px-2.5 py-1.5 text-xs text-white"
                    >
                      <option value="">Custom uploaded image</option>
                      {POSTER_PRESETS.map((p) => (
                        <option key={p.url} value={p.url}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                    <input
                      ref={backdropInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleImageFilePicked(e.target.files?.[0], 'backdrop')}
                    />
                    <button
                      type="button"
                      onClick={() => backdropInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-semibold text-slate-200 cursor-pointer"
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                      Browse Backdrop
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Access Rules + Publish + Submit */}
        <div className="space-y-5">
          <div className="rounded-2xl bg-[#171D35] border border-white/[0.08] p-5 space-y-4">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-400" />
              3. Access &amp; Offline Licensing
            </h2>

            {/* Free vs Premium Selector */}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => handleTierChange('FREE')}
                className={`p-3 rounded-xl border text-left cursor-pointer transition ${
                  accessTier === 'FREE'
                    ? 'bg-emerald-500/15 border-emerald-500 text-white'
                    : 'bg-[#11162A] border-white/10 text-slate-400'
                }`}
              >
                <p className="text-xs font-extrabold text-emerald-400">FREE MOVIE</p>
                <p className="text-[11px] text-slate-300 mt-0.5">
                  Watch without subscription
                </p>
              </button>

              <button
                type="button"
                onClick={() => handleTierChange('PREMIUM')}
                className={`p-3 rounded-xl border text-left cursor-pointer transition ${
                  accessTier === 'PREMIUM'
                    ? 'bg-violet-600/20 border-violet-500 text-white'
                    : 'bg-[#11162A] border-white/10 text-slate-400'
                }`}
              >
                <p className="text-xs font-extrabold text-violet-300">PREMIUM</p>
                <p className="text-[11px] text-slate-300 mt-0.5">
                  Requires active plan
                </p>
              </button>
            </div>

            {/* Granular Rules */}
            <div className="space-y-2.5 pt-1">
              <ToggleRow
                label="Allow Free Online Playback"
                checked={freeOnline}
                onChange={setFreeOnline}
              />
              <ToggleRow
                label="Allow Free Offline Downloads"
                checked={freeOfflineDownload}
                onChange={setFreeOfflineDownload}
              />
              <ToggleRow
                label="Allow Premium Online Playback"
                checked={premiumOnline}
                onChange={setPremiumOnline}
              />
              <ToggleRow
                label="Allow Premium Offline Downloads"
                checked={premiumOfflineDownload}
                onChange={setPremiumOfflineDownload}
              />
              <ToggleRow
                label="DRM & Encrypted Vault Protection"
                checked={drmProtected}
                onChange={setDrmProtected}
              />
              <ToggleRow
                label="Publish Immediately After Ready"
                checked={published}
                onChange={setPublished}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Offline Download Expiration
              </label>
              <select
                value={downloadExpirationDays === null ? 'none' : String(downloadExpirationDays)}
                onChange={(e) =>
                  setDownloadExpirationDays(
                    e.target.value === 'none' ? null : Number(e.target.value)
                  )
                }
                className="w-full rounded-xl bg-[#11162A] border border-white/10 px-3 py-2 text-xs text-white"
              >
                <option value="7">7 Days after download</option>
                <option value="14">14 Days after download</option>
                <option value="30">30 Days after download</option>
                <option value="90">90 Days after download</option>
                <option value="none">No expiration while licensed</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Available From
                </label>
                <input
                  type="date"
                  value={availableFrom}
                  onChange={(e) => setAvailableFrom(e.target.value)}
                  className="w-full rounded-xl bg-[#11162A] border border-white/10 px-2.5 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Available Until
                </label>
                <input
                  type="date"
                  value={availableUntil}
                  onChange={(e) => setAvailableUntil(e.target.value)}
                  className="w-full rounded-xl bg-[#11162A] border border-white/10 px-2.5 py-2 text-xs text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-2">
                Available Territories
              </label>
              <div className="flex flex-wrap gap-1.5">
                {TERRITORY_OPTIONS.map((code) => {
                  const active = territories.includes(code);
                  return (
                    <button
                      key={code}
                      type="button"
                      onClick={() => toggleItem(territories, code, setTerritories)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                        active
                          ? 'bg-blue-500/20 border-blue-500/50 text-blue-300'
                          : 'bg-[#11162A] border-white/10 text-slate-400'
                      }`}
                    >
                      {code}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-2 border-t border-white/10">
              <ToggleRow
                label="Simulate Upload Error (Test Retry UI)"
                checked={simulateError}
                onChange={setSimulateError}
              />
            </div>

            {formBanner ? (
              <div
                className={`p-3 rounded-xl border text-xs ${
                  formBanner.type === 'ok'
                    ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-200'
                    : 'bg-red-500/15 border-red-500/35 text-red-200'
                }`}
              >
                {formBanner.text}
              </div>
            ) : null}

            <button
              type="submit"
              disabled={uploadingNow}
              className="w-full som-gradient-btn rounded-xl py-3 text-sm font-bold text-white shadow-lg shadow-violet-700/25 cursor-pointer transition disabled:opacity-60 flex items-center justify-center gap-2"
            >
              {uploadingNow ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              {uploadingNow
                ? 'Uploading to Supabase Storage...'
                : 'Upload & Publish Movie Live'}
            </button>
          </div>
        </div>
      </form>

      {/* Background Processing & Transcoding Queue */}
      <div className="rounded-2xl bg-[#171D35] border border-white/[0.08] p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-white">
              Background Video Processing &amp; Encoding Queue
            </h2>
            <p className="text-xs text-slate-400">
              Live upload progress, HLS encoding status, thumbnail generation, and playback readiness
            </p>
          </div>
          <span className="text-xs font-semibold text-slate-400">
            {uploadJobs.length} job(s)
          </span>
        </div>

        <div className="space-y-3">
          {uploadJobs.map((job) => (
            <div
              key={job.id}
              className="p-4 rounded-2xl bg-[#11162A] border border-white/[0.07] space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h3 className="text-sm font-bold text-white">{job.title}</h3>
                    <StatusBadge
                      label={job.accessTier}
                      tone={job.accessTier === 'FREE' ? 'free' : 'premium'}
                    />
                    <StatusBadge
                      label={job.published ? 'Auto-Publish' : 'Draft'}
                      tone={job.published ? 'info' : 'neutral'}
                    />
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {job.fileName} • {formatMb(job.fileSizeMb)} • Started {job.startedAt}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {job.stage === 'ready' ? (
                    <StatusBadge label="Playback Ready" tone="success" dot />
                  ) : job.stage === 'failed' ? (
                    <StatusBadge label="Upload Failed" tone="danger" dot />
                  ) : (
                    <StatusBadge label={job.stage.toUpperCase()} tone="warning" dot />
                  )}

                  {job.stage === 'failed' && (
                    <button
                      type="button"
                      onClick={() => retryUploadJob(job.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl som-gradient-btn text-xs font-bold text-white cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Retry Upload
                    </button>
                  )}
                </div>
              </div>

              {/* Progress Bar */}
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] font-semibold">
                  <span className="text-slate-300">
                    Storage Upload: {job.progress}%
                  </span>
                  <span className="text-violet-300">
                    HLS ABR Encoding: {job.encodingProgress}%
                  </span>
                </div>
                <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      job.stage === 'failed'
                        ? 'bg-red-500'
                        : job.stage === 'ready'
                        ? 'bg-emerald-500'
                        : 'bg-gradient-to-r from-fuchsia-500 via-violet-500 to-blue-500'
                    }`}
                    style={{
                      width: `${
                        job.stage === 'ready'
                          ? 100
                          : Math.round(job.progress * 0.55 + job.encodingProgress * 0.45)
                      }%`,
                    }}
                  />
                </div>
              </div>

              {/* Pipeline Stage Chips */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                <PipelineChip
                  label="Chunked Upload"
                  done={job.progress === 100}
                  active={job.stage === 'uploading'}
                  failed={job.stage === 'failed'}
                />
                <PipelineChip
                  label="HLS ABR Encoding"
                  done={job.encodingProgress === 100}
                  active={job.stage === 'encoding'}
                  failed={job.stage === 'failed'}
                />
                <PipelineChip
                  label="Thumbnails & Sprites"
                  done={job.thumbnailGenerated}
                  active={job.stage === 'thumbnails'}
                  failed={job.stage === 'failed'}
                />
                <PipelineChip
                  label="Playback Readiness"
                  done={job.playbackReady}
                  active={false}
                  failed={job.stage === 'failed'}
                />
              </div>

              {job.errorMessage ? (
                <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/30 text-xs text-red-200 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
                  <span>{job.errorMessage}</span>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function ToggleRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (val: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-3 py-1 cursor-pointer select-none">
      <span className="text-xs font-medium text-slate-200">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`w-10 h-5.5 rounded-full transition relative ${
          checked ? 'bg-violet-600' : 'bg-slate-700'
        }`}
      >
        <span
          className={`block w-4 h-4 rounded-full bg-white transition-transform absolute top-[3px] ${
            checked ? 'translate-x-5' : 'translate-x-1'
          }`}
        />
      </button>
    </label>
  );
}

function PipelineChip({
  label,
  done,
  active,
  failed,
}: {
  label: string;
  done: boolean;
  active: boolean;
  failed: boolean;
}) {
  return (
    <div
      className={`px-3 py-2 rounded-xl border text-[11px] font-semibold flex items-center gap-2 ${
        done
          ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
          : failed
          ? 'bg-red-500/10 border-red-500/25 text-red-300'
          : active
          ? 'bg-violet-600/15 border-violet-500/35 text-violet-200'
          : 'bg-[#171D35] border-white/[0.06] text-slate-400'
      }`}
    >
      {done ? (
        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
      ) : active ? (
        <Loader2 className="w-3.5 h-3.5 text-violet-300 animate-spin shrink-0" />
      ) : failed ? (
        <AlertTriangle className="w-3.5 h-3.5 text-red-400 shrink-0" />
      ) : (
        <Clock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
      )}
      <span className="truncate">{label}</span>
    </div>
  );
}
