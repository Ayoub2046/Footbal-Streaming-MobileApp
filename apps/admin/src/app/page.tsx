'use client';

import {
  Activity,
  Crown,
  Database,
  Download,
  Film,
  PlayCircle,
  Radio,
  RefreshCw,
  Tv,
  Users,
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import React from 'react';
import { ActivityChart } from '@/components/ActivityChart';
import { QuickUploadWidget } from '@/components/QuickUploadWidget';
import { StatCard } from '@/components/StatCard';
import { StatusBadge } from '@/components/StatusBadge';
import { useAdmin } from '@/state/AdminContext';

export default function AdminDashboardPage() {
  const {
    movies,
    channels,
    users,
    recentActivity,
    liveAnalytics,
    apiSynced,
    refreshFromDatabase,
  } = useAdmin();

  const totalUsers = liveAnalytics?.totalUsers ?? users.length;
  const activeUsers =
    liveAnalytics?.activeUsers ??
    users.filter((u) => u.accountStatus === 'Active').length;
  const verifiedUsers = liveAnalytics?.verifiedUsers ?? activeUsers;
  const activeChannelsCount =
    liveAnalytics?.activeChannels ?? channels.filter((c) => c.enabled).length;
  const totalChannelsCount = liveAnalytics?.totalChannels ?? channels.length;
  const totalMoviesCount = liveAnalytics?.totalMovies ?? movies.length;
  const freeMoviesCount =
    liveAnalytics?.freeMovies ??
    movies.filter((m) => m.accessTier === 'FREE').length;
  const activeSubscriptions =
    liveAnalytics?.activeSubscriptions ??
    users.filter((u) => u.subscriptionTier !== 'Free').length;
  const expiredSubscriptions = liveAnalytics?.expiredSubscriptions ?? 0;
  const totalDownloads =
    liveAnalytics?.totalDownloads ??
    movies.reduce((sum, m) => sum + m.downloadsCount, 0);
  const verifiedRevenueUsd = liveAnalytics?.verifiedRevenueUsd ?? 0;

  return (
    <div className="space-y-6">
      {/* Page Title */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-extrabold text-white tracking-tight">
              Dashboard
            </h1>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                apiSynced
                  ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                  : 'bg-amber-500/15 border-amber-500/30 text-amber-300'
              }`}
            >
              <Database className="w-3 h-3" />
              {apiSynced ? 'Supabase PostgreSQL Live' : 'Reconnecting to API...'}
            </span>
          </div>
          <p className="text-sm text-slate-400 mt-0.5">
            Live database metrics for SomStream Users, Live TV, Movies, Series, and Subscriptions
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => refreshFromDatabase()}
            className="px-3.5 py-2 rounded-xl bg-[#171D35] border border-white/10 text-xs font-semibold text-slate-200 hover:border-violet-500/50 transition flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Sync DB
          </button>
          <Link
            href="/m3u-import"
            className="px-3.5 py-2 rounded-xl bg-[#171D35] border border-white/10 text-xs font-semibold text-slate-200 hover:border-violet-500/50 transition"
          >
            Playlists &amp; M3U
          </Link>
          <Link
            href="/uploads"
            className="px-4 py-2 rounded-xl som-gradient-btn text-xs font-bold text-white shadow-md shadow-violet-700/25 transition"
          >
            + Upload New Movie
          </Link>
        </div>
      </div>

      {/* Top 4 KPI Stat Cards — 100% Real Database Statistics (No Fake Numbers) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Registered Users"
          value={totalUsers.toLocaleString()}
          trend={`${verifiedUsers} verified`}
          subtitle={`${activeUsers} active in Supabase`}
          icon={<Users className="w-6 h-6 text-violet-300" />}
          accentBg="bg-violet-600/20 border border-violet-500/35"
        />
        <StatCard
          label="Live TV Channels"
          value={activeChannelsCount.toLocaleString()}
          trend={`${totalChannelsCount} total`}
          subtitle={`${liveAnalytics?.licensedChannels ?? 0} licensed • ${liveAnalytics?.testChannels ?? 0} test`}
          icon={<Tv className="w-6 h-6 text-emerald-300" />}
          accentBg="bg-emerald-500/20 border border-emerald-500/35"
        />
        <StatCard
          label="Movies & Series"
          value={totalMoviesCount.toLocaleString()}
          trend={`${liveAnalytics?.totalSeries ?? 0} series`}
          subtitle={`${freeMoviesCount} FREE movies published`}
          icon={<Film className="w-6 h-6 text-sky-300" />}
          accentBg="bg-blue-500/20 border border-blue-500/35"
        />
        <StatCard
          label="Active Subscriptions"
          value={activeSubscriptions.toLocaleString()}
          trend={`${expiredSubscriptions} expired`}
          subtitle={`$${verifiedRevenueUsd.toFixed(2)} verified revenue`}
          icon={<Crown className="w-6 h-6 text-amber-300" />}
          accentBg="bg-amber-500/20 border border-amber-500/35"
        />
      </div>

      {/* Main Chart + Upload Movie Dropzone Row */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="xl:col-span-2">
          <ActivityChart />
        </div>
        <div>
          <QuickUploadWidget />
        </div>
      </div>

      {/* Secondary Pulse Row: Live Channels, Movies, Recent Registrations & Audit */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Live Channel Monitor */}
        <div className="rounded-2xl bg-[#171D35] border border-white/[0.08] p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Radio className="w-4 h-4 text-red-400" />
              Live Broadcast Monitor
            </h2>
            <Link href="/channels" className="text-xs font-semibold text-violet-400 hover:text-violet-300">
              See All →
            </Link>
          </div>

          <div className="space-y-2.5">
            {channels.slice(0, 4).map((ch) => (
              <div
                key={ch.id}
                className="p-3 rounded-xl bg-[#11162A] border border-white/[0.06] flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center text-[11px] font-extrabold text-white shrink-0"
                    style={{
                      background: `linear-gradient(135deg, ${ch.brandColor}, ${ch.secondaryColor})`,
                    }}
                  >
                    {ch.shortCode}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white truncate">{ch.name}</p>
                    <p className="text-[11px] text-slate-400 truncate">
                      {ch.category} • {ch.country}
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <StatusBadge
                    label={
                      !ch.enabled
                        ? 'DISABLED'
                        : ch.streamHealth === 'degraded'
                        ? 'DEGRADED'
                        : 'LIVE'
                    }
                    tone={
                      !ch.enabled
                        ? 'neutral'
                        : ch.streamHealth === 'degraded'
                        ? 'warning'
                        : 'live'
                    }
                    dot={ch.enabled}
                  />
                  <p className="text-[10px] text-slate-400 mt-1">
                    {ch.viewerCount.toLocaleString()} viewers
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Movies & Offline Downloads Snapshot */}
        <div className="rounded-2xl bg-[#171D35] border border-white/[0.08] p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <PlayCircle className="w-4 h-4 text-violet-400" />
              Database Movies &amp; Free Releases
            </h2>
            <Link href="/movies" className="text-xs font-semibold text-violet-400 hover:text-violet-300">
              Catalog →
            </Link>
          </div>

          <div className="space-y-2.5">
            {movies.slice(0, 4).map((mov) => (
              <div
                key={mov.id}
                className="p-2.5 rounded-xl bg-[#11162A] border border-white/[0.06] flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Image
                    src={mov.posterUrl}
                    alt={mov.title}
                    width={40}
                    height={48}
                    unoptimized
                    className="w-10 h-12 rounded-lg object-cover shrink-0 border border-white/10"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white truncate">{mov.title}</p>
                    <p className="text-[11px] text-slate-400">
                      {mov.genre} • {mov.durationMinutes}m
                    </p>
                    <p className="text-[10px] text-slate-400 flex items-center gap-1 mt-0.5">
                      <Download className="w-3 h-3 text-violet-400" />
                      {mov.downloadsCount.toLocaleString()} offline saves
                    </p>
                  </div>
                </div>

                <div className="flex flex-col items-end gap-1 shrink-0">
                  <StatusBadge
                    label={mov.accessTier}
                    tone={mov.accessTier === 'FREE' ? 'free' : 'premium'}
                  />
                  <span className="text-[10px] text-slate-400">
                    {mov.published ? 'Published' : 'Unpublished'}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-3 pt-3 border-t border-white/[0.06] flex items-center justify-between text-xs">
            <span className="text-slate-400">Total Authorized Downloads</span>
            <span className="font-bold text-emerald-400">
              {totalDownloads.toLocaleString()} files
            </span>
          </div>
        </div>

        {/* Recent Audit & Platform Activity */}
        <div className="rounded-2xl bg-[#171D35] border border-white/[0.08] p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Activity className="w-4 h-4 text-sky-400" />
              Recent Database Activity
            </h2>
            <Link href="/audit-logs" className="text-xs font-semibold text-violet-400 hover:text-violet-300">
              Audit Logs →
            </Link>
          </div>

          <div className="space-y-2.5">
            {recentActivity.slice(0, 5).map((ev) => (
              <div
                key={ev.id}
                className="p-3 rounded-xl bg-[#11162A] border border-white/[0.06]"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-white truncate">{ev.title}</p>
                  <span className="text-[10px] text-slate-500 shrink-0">{ev.timeAgo}</span>
                </div>
                <p className="text-[11px] text-slate-400 mt-1 line-clamp-2">{ev.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
