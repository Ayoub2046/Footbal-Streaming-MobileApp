'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  INITIAL_ADMIN_SETTINGS,
  INITIAL_BROADCASTS,
  INITIAL_CHANNELS,
  INITIAL_EPISODES,
  INITIAL_MATCHES,
  INITIAL_MOVIES,
  INITIAL_PAYMENTS,
  INITIAL_PLANS,
  INITIAL_PROVIDERS,
  INITIAL_RECENT_ACTIVITY,
  INITIAL_SERIES,
  INITIAL_UPLOAD_JOBS,
  INITIAL_USERS,
} from '@/data/adminMockData';
import {
  AccessTier,
  AdminActivityEvent,
  AdminChannel,
  AdminEpgProgram,
  AdminEpisode,
  AdminMovie,
  AdminNotificationBroadcast,
  AdminRole,
  AdminSeries,
  AdminSettingsState,
  AdminSportsMatch,
  AdminSubscriptionPlan,
  AdminUser,
  ChannelCategory,
  ChannelProvider,
  MovieAccessRules,
  MovieUploadJob,
  PaymentTransaction,
} from '@/types/admin';

export interface NewMovieUploadInput {
  title: string;
  description: string;
  posterUrl: string;
  backdropUrl: string;
  genre: string;
  genres: string[];
  releaseYear: number;
  durationMinutes: number;
  language: string;
  subtitles: string[];
  trailerUrl: string;
  accessTier: AccessTier;
  published: boolean;
  accessRules: MovieAccessRules;
  fileName: string;
  fileSizeMb: number;
  simulateError?: boolean;
}

export interface PendingQuickFile {
  name: string;
  sizeMb: number;
}

interface AdminContextValue {
  isAuthenticated: boolean;
  currentAdmin: {
    name: string;
    email: string;
    role: AdminRole;
    avatarUrl: string;
  };
  movies: AdminMovie[];
  uploadJobs: MovieUploadJob[];
  series: AdminSeries[];
  episodes: AdminEpisode[];
  channels: AdminChannel[];
  providers: ChannelProvider[];
  matches: AdminSportsMatch[];
  users: AdminUser[];
  plans: AdminSubscriptionPlan[];
  payments: PaymentTransaction[];
  broadcasts: AdminNotificationBroadcast[];
  recentActivity: AdminActivityEvent[];
  settings: AdminSettingsState;
  pendingQuickFile: PendingQuickFile | null;
  setPendingQuickFile: (file: PendingQuickFile | null) => void;

  signInAdmin: (email: string) => void;
  signOutAdmin: () => void;
  switchAdminRole: (role: AdminRole) => void;

  startMovieUpload: (input: NewMovieUploadInput) => MovieUploadJob;
  retryUploadJob: (jobId: string) => void;
  updateMovie: (movieId: string, patch: Partial<AdminMovie>) => void;
  toggleMoviePublish: (movieId: string) => void;
  deleteMovie: (movieId: string) => void;

  addSeries: (series: Omit<AdminSeries, 'id' | 'updatedAt'>) => void;
  toggleSeriesPublish: (seriesId: string) => void;
  addEpisode: (episode: Omit<AdminEpisode, 'id' | 'viewsCount'>) => void;
  toggleEpisodePublish: (episodeId: string) => void;

  toggleChannelEnabled: (channelId: string) => void;
  testChannelStream: (channelId: string) => Promise<{ ok: boolean; latencyMs: number; message: string }>;
  addChannel: (channel: Omit<AdminChannel, 'id' | 'viewerCount' | 'lastTestedAt'>) => void;
  updateChannel: (channelId: string, patch: Partial<AdminChannel>) => void;
  addEpgProgram: (channelId: string, program: Omit<AdminEpgProgram, 'id'>) => void;

  addProvider: (provider: {
    name: string;
    vendorType: ChannelProvider['vendorType'];
    endpointHost: string;
    apiKey: string;
    supportsEpg: boolean;
    supportsAdaptiveBitrate: boolean;
  }) => void;
  updateProviderCredentials: (providerId: string, apiKey: string) => void;
  syncProvider: (providerId: string) => void;
  importChannelsFromProvider: (
    providerId: string,
    selectedNames: { name: string; category: ChannelCategory; country: string; accessTier: AccessTier }[]
  ) => void;

  updateMatch: (matchId: string, patch: Partial<AdminSportsMatch>) => void;
  addMatch: (match: Omit<AdminSportsMatch, 'id'>) => void;

  toggleUserSuspend: (userId: string) => void;
  updateUserRole: (userId: string, role: AdminRole) => void;

  updatePlan: (planId: AdminSubscriptionPlan['id'], patch: Partial<AdminSubscriptionPlan>) => void;
  sendBroadcast: (input: Omit<AdminNotificationBroadcast, 'id' | 'sentAt' | 'deliveredCount'>) => void;
  updateSettings: (patch: Partial<AdminSettingsState>) => void;
}

const AdminContext = createContext<AdminContextValue | null>(null);

export function AdminProvider({ children }: { children: React.ReactNode }) {
  const [isAuthenticated, setIsAuthenticated] = useState(true);
  const [currentAdmin, setCurrentAdmin] = useState({
    name: 'Ayuob Adan',
    email: 'admin@somstream.demo',
    role: 'Super Admin' as AdminRole,
    avatarUrl: '/images/avatar-default.jpg',
  });

  const [movies, setMovies] = useState<AdminMovie[]>(INITIAL_MOVIES);
  const [uploadJobs, setUploadJobs] = useState<MovieUploadJob[]>(INITIAL_UPLOAD_JOBS);
  const [series, setSeries] = useState<AdminSeries[]>(INITIAL_SERIES);
  const [episodes, setEpisodes] = useState<AdminEpisode[]>(INITIAL_EPISODES);
  const [channels, setChannels] = useState<AdminChannel[]>(INITIAL_CHANNELS);
  const [providers, setProviders] = useState<ChannelProvider[]>(INITIAL_PROVIDERS);
  const [matches, setMatches] = useState<AdminSportsMatch[]>(INITIAL_MATCHES);
  const [users, setUsers] = useState<AdminUser[]>(INITIAL_USERS);
  const [plans, setPlans] = useState<AdminSubscriptionPlan[]>(INITIAL_PLANS);
  const [payments] = useState<PaymentTransaction[]>(INITIAL_PAYMENTS);
  const [broadcasts, setBroadcasts] = useState<AdminNotificationBroadcast[]>(INITIAL_BROADCASTS);
  const [recentActivity, setRecentActivity] = useState<AdminActivityEvent[]>(INITIAL_RECENT_ACTIVITY);
  const [settings, setSettings] = useState<AdminSettingsState>(INITIAL_ADMIN_SETTINGS);
  const [pendingQuickFile, setPendingQuickFile] = useState<PendingQuickFile | null>(null);

  const pushActivity = useCallback((event: Omit<AdminActivityEvent, 'id' | 'timeAgo'>) => {
    setRecentActivity((prev) => [
      { ...event, id: `act_${Date.now()}`, timeAgo: 'Just now' },
      ...prev.slice(0, 14),
    ]);
  }, []);

  // Background upload & transcoding simulation loop
  useEffect(() => {
    const hasActive = uploadJobs.some(
      (j) =>
        j.stage === 'queued' ||
        j.stage === 'uploading' ||
        j.stage === 'encoding' ||
        j.stage === 'thumbnails'
    );
    if (!hasActive) return;

    const timer = setInterval(() => {
      const newlyReadyMovieIds: string[] = [];
      setUploadJobs((prevJobs) =>
        prevJobs.map((job) => {
          if (job.stage === 'ready' || job.stage === 'failed') return job;

          if (job.stage === 'queued') {
            return { ...job, stage: 'uploading', progress: 12 };
          }

          if (job.stage === 'uploading') {
            const nextProg = Math.min(100, job.progress + 22);
            if (nextProg >= 100) {
              return { ...job, progress: 100, stage: 'encoding', encodingProgress: 18 };
            }
            return { ...job, progress: nextProg };
          }

          if (job.stage === 'encoding') {
            const nextEnc = Math.min(100, job.encodingProgress + 28);
            if (nextEnc >= 100) {
              return { ...job, encodingProgress: 100, stage: 'thumbnails' };
            }
            return { ...job, encodingProgress: nextEnc };
          }

          if (job.stage === 'thumbnails') {
            newlyReadyMovieIds.push(job.movieId);
            return {
              ...job,
              stage: 'ready',
              thumbnailGenerated: true,
              playbackReady: true,
            };
          }

          return job;
        })
      );

      if (newlyReadyMovieIds.length > 0) {
        const readySet = new Set(newlyReadyMovieIds);
        setMovies((prev) =>
          prev.map((m) =>
            readySet.has(m.id)
              ? {
                  ...m,
                  encodingStatus: 'Completed',
                  thumbnailStatus: 'Generated',
                  playbackReady: true,
                }
              : m
          )
        );
      }
    }, 650);

    return () => clearInterval(timer);
  }, [uploadJobs]);

  const signInAdmin = useCallback((email: string) => {
    setCurrentAdmin((prev) => ({ ...prev, email: email.trim() || prev.email }));
    setIsAuthenticated(true);
  }, []);

  const signOutAdmin = useCallback(() => {
    setIsAuthenticated(false);
  }, []);

  const switchAdminRole = useCallback((role: AdminRole) => {
    setCurrentAdmin((prev) => ({ ...prev, role }));
  }, []);

  const startMovieUpload = useCallback(
    (input: NewMovieUploadInput): MovieUploadJob => {
      const movieId = `mov_${Date.now()}`;
      const jobId = `job_${Date.now()}`;

      const newMovie: AdminMovie = {
        id: movieId,
        title: input.title.trim(),
        description: input.description.trim(),
        posterUrl: input.posterUrl || '/images/poster-mogadishu.jpg',
        backdropUrl: input.backdropUrl || input.posterUrl || '/images/poster-horizon.jpg',
        genre: input.genre,
        genres: input.genres.length ? input.genres : [input.genre],
        releaseYear: input.releaseYear,
        durationMinutes: input.durationMinutes,
        language: input.language,
        subtitles: input.subtitles,
        trailerUrl: input.trailerUrl,
        streamUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
        accessTier: input.accessTier,
        published: input.published,
        fileSizeMb: input.fileSizeMb,
        uploadedBy: currentAdmin.name,
        uploadedAt: 'Today',
        encodingStatus: input.simulateError ? 'Failed' : 'Encoding HLS',
        thumbnailStatus: input.simulateError ? 'Failed' : 'Processing',
        playbackReady: false,
        viewsCount: 0,
        downloadsCount: 0,
        accessRules: input.accessRules,
      };

      const job: MovieUploadJob = {
        id: jobId,
        movieId,
        title: input.title.trim(),
        fileName: input.fileName,
        fileSizeMb: input.fileSizeMb,
        progress: input.simulateError ? 44 : 5,
        stage: input.simulateError ? 'failed' : 'queued',
        encodingProgress: 0,
        thumbnailGenerated: false,
        playbackReady: false,
        errorMessage: input.simulateError
          ? 'Storage chunk checksum mismatch during multipart upload (simulated failure). Click Retry to recover.'
          : undefined,
        startedAt: 'Just now',
        accessTier: input.accessTier,
        published: input.published,
      };

      setMovies((prev) => [newMovie, ...prev]);
      setUploadJobs((prev) => [job, ...prev]);
      pushActivity({
        type: input.simulateError ? 'alert' : 'upload',
        title: `${input.simulateError ? 'Upload Interrupted' : 'Movie Upload Started'}: ${input.title}`,
        detail: `${input.accessTier} • ${input.fileName} (${Math.round(input.fileSizeMb)} MB) via pre-signed background storage`,
      });
      return job;
    },
    [currentAdmin.name, pushActivity]
  );

  const retryUploadJob = useCallback((jobId: string) => {
    setUploadJobs((prev) =>
      prev.map((j) =>
        j.id === jobId
          ? {
              ...j,
              stage: 'uploading',
              progress: 35,
              encodingProgress: 0,
              errorMessage: undefined,
            }
          : j
      )
    );
  }, []);

  const updateMovie = useCallback((movieId: string, patch: Partial<AdminMovie>) => {
    setMovies((prev) => prev.map((m) => (m.id === movieId ? { ...m, ...patch } : m)));
  }, []);

  const toggleMoviePublish = useCallback(
    (movieId: string) => {
      setMovies((prev) =>
        prev.map((m) => {
          if (m.id !== movieId) return m;
          const next = !m.published;
          pushActivity({
            type: 'upload',
            title: `${next ? 'Published' : 'Unpublished'} Movie: ${m.title}`,
            detail: `${m.accessTier} access • Offline download: ${
              m.accessRules.freeOfflineDownload || m.accessRules.premiumOfflineDownload
                ? 'Enabled'
                : 'Disabled'
            }`,
          });
          return { ...m, published: next };
        })
      );
    },
    [pushActivity]
  );

  const deleteMovie = useCallback((movieId: string) => {
    setMovies((prev) => prev.filter((m) => m.id !== movieId));
    setUploadJobs((prev) => prev.filter((j) => j.movieId !== movieId));
  }, []);

  const addSeries = useCallback(
    (input: Omit<AdminSeries, 'id' | 'updatedAt'>) => {
      const created: AdminSeries = {
        ...input,
        id: `ser_${Date.now()}`,
        updatedAt: 'Just now',
      };
      setSeries((prev) => [created, ...prev]);
      pushActivity({
        type: 'upload',
        title: `Series Created: ${input.title}`,
        detail: `${input.accessTier} • ${input.seasonsCount} Season(s)`,
      });
    },
    [pushActivity]
  );

  const toggleSeriesPublish = useCallback((seriesId: string) => {
    setSeries((prev) =>
      prev.map((s) => (s.id === seriesId ? { ...s, published: !s.published } : s))
    );
  }, []);

  const addEpisode = useCallback(
    (input: Omit<AdminEpisode, 'id' | 'viewsCount'>) => {
      const created: AdminEpisode = {
        ...input,
        id: `ep_${Date.now()}`,
        viewsCount: 0,
      };
      setEpisodes((prev) => [created, ...prev]);
      setSeries((prev) =>
        prev.map((s) =>
          s.id === input.seriesId
            ? {
                ...s,
                episodesCount: s.episodesCount + 1,
                seasonsCount: Math.max(s.seasonsCount, input.seasonNumber),
                updatedAt: 'Just now',
              }
            : s
        )
      );
      pushActivity({
        type: 'upload',
        title: `Episode Added: ${input.seriesTitle} S${input.seasonNumber}E${input.episodeNumber}`,
        detail: input.title,
      });
    },
    [pushActivity]
  );

  const toggleEpisodePublish = useCallback((episodeId: string) => {
    setEpisodes((prev) =>
      prev.map((e) => (e.id === episodeId ? { ...e, published: !e.published } : e))
    );
  }, []);

  const toggleChannelEnabled = useCallback(
    (channelId: string) => {
      setChannels((prev) =>
        prev.map((c) => {
          if (c.id !== channelId) return c;
          const next = !c.enabled;
          pushActivity({
            type: 'channel',
            title: `Channel ${next ? 'Enabled' : 'Disabled'}: ${c.name}`,
            detail: `${c.category} • ${c.country}`,
          });
          return {
            ...c,
            enabled: next,
            isLive: next,
            streamHealth: next ? 'healthy' : 'offline',
            viewerCount: next ? Math.max(1200, c.viewerCount) : 0,
          };
        })
      );
    },
    [pushActivity]
  );

  const testChannelStream = useCallback(async (channelId: string) => {
    await new Promise((res) => setTimeout(res, 550));
    const latencyMs = 36 + Math.floor(Math.random() * 48);
    setChannels((prev) =>
      prev.map((c) =>
        c.id === channelId
          ? {
              ...c,
              streamHealth: c.enabled ? 'healthy' : 'offline',
              lastTestedAt: 'Just now',
              bitrateKbps: c.enabled ? Math.max(c.bitrateKbps, 4800) : 0,
            }
          : c
      )
    );
    return {
      ok: true,
      latencyMs,
      message: `HLS manifest HTTP 200 OK • ${latencyMs}ms latency • ABR 1080p/720p/480p verified`,
    };
  }, []);

  const addChannel = useCallback(
    (input: Omit<AdminChannel, 'id' | 'viewerCount' | 'lastTestedAt'>) => {
      const created: AdminChannel = {
        ...input,
        id: `ch_${Date.now()}`,
        viewerCount: input.enabled ? 1400 : 0,
        lastTestedAt: 'Just now',
      };
      setChannels((prev) => [created, ...prev]);
      pushActivity({
        type: 'channel',
        title: `Channel Added: ${input.name}`,
        detail: `${input.category} • ${input.country} (${input.accessTier})`,
      });
    },
    [pushActivity]
  );

  const updateChannel = useCallback((channelId: string, patch: Partial<AdminChannel>) => {
    setChannels((prev) => prev.map((c) => (c.id === channelId ? { ...c, ...patch } : c)));
  }, []);

  const addEpgProgram = useCallback(
    (channelId: string, program: Omit<AdminEpgProgram, 'id'>) => {
      setChannels((prev) =>
        prev.map((c) =>
          c.id === channelId
            ? {
                ...c,
                epg: [...c.epg, { ...program, id: `epg_${Date.now()}` }],
                currentProgram: program.isLiveNow ? program.title : c.currentProgram,
              }
            : c
        )
      );
    },
    []
  );

  const addProvider = useCallback(
    (input: {
      name: string;
      vendorType: ChannelProvider['vendorType'];
      endpointHost: string;
      apiKey: string;
      supportsEpg: boolean;
      supportsAdaptiveBitrate: boolean;
    }) => {
      const tail = input.apiKey.trim().slice(-4) || '0000';
      const created: ChannelProvider = {
        id: `prov_${Date.now()}`,
        name: input.name.trim(),
        vendorType: input.vendorType,
        endpointHost: input.endpointHost.trim(),
        status: input.apiKey.trim() ? 'connected' : 'awaiting_credentials',
        credentialsConfigured: Boolean(input.apiKey.trim()),
        maskedKeyHint: input.apiKey.trim() ? `sec_••••••${tail}` : 'Not configured',
        uptimePercent: input.apiKey.trim() ? 99.9 : 0,
        latencyMs: input.apiKey.trim() ? 52 : 0,
        importedChannelsCount: 0,
        availableCatalogCount: 12,
        supportsEpg: input.supportsEpg,
        supportsAdaptiveBitrate: input.supportsAdaptiveBitrate,
        lastSyncAt: input.apiKey.trim() ? 'Just now' : 'Never synced',
      };
      setProviders((prev) => [created, ...prev]);
      pushActivity({
        type: 'channel',
        title: `Provider Registered: ${created.name}`,
        detail: 'Credentials vaulted server-side (never exposed to mobile client)',
      });
    },
    [pushActivity]
  );

  const updateProviderCredentials = useCallback(
    (providerId: string, apiKey: string) => {
      const tail = apiKey.trim().slice(-4) || '0000';
      setProviders((prev) =>
        prev.map((p) =>
          p.id === providerId
            ? {
                ...p,
                credentialsConfigured: true,
                status: 'connected',
                maskedKeyHint: `sec_••••••${tail}`,
                uptimePercent: 99.92,
                latencyMs: 49,
                lastSyncAt: 'Just now',
              }
            : p
        )
      );
      pushActivity({
        type: 'channel',
        title: 'Provider API Credentials Rotated',
        detail: 'Stored in encrypted server vault; mobile receives signed playback tokens only.',
      });
    },
    [pushActivity]
  );

  const syncProvider = useCallback((providerId: string) => {
    setProviders((prev) =>
      prev.map((p) =>
        p.id === providerId
          ? {
              ...p,
              status: p.credentialsConfigured ? 'connected' : 'awaiting_credentials',
              latencyMs: p.credentialsConfigured ? 38 + Math.floor(Math.random() * 25) : 0,
              lastSyncAt: 'Just now',
            }
          : p
      )
    );
  }, []);

  const importChannelsFromProvider = useCallback(
    (
      providerId: string,
      selected: { name: string; category: ChannelCategory; country: string; accessTier: AccessTier }[]
    ) => {
      const prov = providers.find((p) => p.id === providerId);
      if (!prov || selected.length === 0) return;

      const palette = ['#7C3AED', '#2563EB', '#059669', '#D97706', '#EF4444'];
      const imported: AdminChannel[] = selected.map((item, idx) => ({
        id: `ch_imp_${Date.now()}_${idx}`,
        name: item.name,
        shortCode: item.name
          .split(' ')
          .map((w) => w[0])
          .join('')
          .slice(0, 4)
          .toUpperCase(),
        brandColor: palette[idx % palette.length],
        secondaryColor: '#1E293B',
        category: item.category,
        country: item.country,
        providerId: prov.id,
        providerName: prov.name,
        accessTier: item.accessTier,
        availableTerritories: ['Global'],
        enabled: true,
        isLive: true,
        viewerCount: 950 + idx * 320,
        bitrateKbps: 5200,
        streamHealth: 'healthy',
        lastTestedAt: 'Just now',
        currentProgram: `${item.name} — Live Provider Feed`,
        epg: [
          {
            id: `epg_imp_${Date.now()}_${idx}`,
            title: `${item.name} Live Program`,
            startTime: '19:00',
            endTime: '21:00',
            description: `Authorized channel imported from ${prov.name}.`,
            isLiveNow: true,
          },
        ],
      }));

      setChannels((prev) => [...imported, ...prev]);
      setProviders((prev) =>
        prev.map((p) =>
          p.id === providerId
            ? {
                ...p,
                importedChannelsCount: p.importedChannelsCount + imported.length,
                lastSyncAt: 'Just now',
              }
            : p
        )
      );
      pushActivity({
        type: 'channel',
        title: `Imported ${imported.length} Channel(s) from ${prov.name}`,
        detail: imported.map((c) => c.name).join(', '),
      });
    },
    [providers, pushActivity]
  );

  const updateMatch = useCallback((matchId: string, patch: Partial<AdminSportsMatch>) => {
    setMatches((prev) => prev.map((m) => (m.id === matchId ? { ...m, ...patch } : m)));
  }, []);

  const addMatch = useCallback(
    (input: Omit<AdminSportsMatch, 'id'>) => {
      setMatches((prev) => [{ ...input, id: `match_${Date.now()}` }, ...prev]);
      pushActivity({
        type: 'channel',
        title: `Sports Fixture Added: ${input.homeTeamName} vs ${input.awayTeamName}`,
        detail: `${input.sport} • ${input.competition}`,
      });
    },
    [pushActivity]
  );

  const toggleUserSuspend = useCallback(
    (userId: string) => {
      setUsers((prev) =>
        prev.map((u) => {
          if (u.id !== userId) return u;
          const nextStatus = u.accountStatus === 'Active' ? 'Suspended' : 'Active';
          pushActivity({
            type: 'user',
            title: `User ${nextStatus}: ${u.fullName}`,
            detail: u.email,
          });
          return { ...u, accountStatus: nextStatus };
        })
      );
    },
    [pushActivity]
  );

  const updateUserRole = useCallback(
    (userId: string, role: AdminRole) => {
      setUsers((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, role } : u))
      );
      pushActivity({
        type: 'user',
        title: `Role Updated to ${role}`,
        detail: `Assigned to user ID ${userId}`,
      });
    },
    [pushActivity]
  );

  const updatePlan = useCallback(
    (planId: AdminSubscriptionPlan['id'], patch: Partial<AdminSubscriptionPlan>) => {
      setPlans((prev) => prev.map((p) => (p.id === planId ? { ...p, ...patch } : p)));
    },
    []
  );

  const sendBroadcast = useCallback(
    (input: Omit<AdminNotificationBroadcast, 'id' | 'sentAt' | 'deliveredCount'>) => {
      const deliveredCount =
        input.audience === 'All Users'
          ? 12500
          : input.audience === 'Premium Subscribers'
          ? 2300
          : input.audience === 'Free Tier Users'
          ? 10200
          : 6840;
      const item: AdminNotificationBroadcast = {
        ...input,
        id: `bc_${Date.now()}`,
        sentAt: 'Just now',
        deliveredCount,
      };
      setBroadcasts((prev) => [item, ...prev]);
      pushActivity({
        type: 'alert',
        title: `Notification Sent: ${input.title}`,
        detail: `Delivered to ${deliveredCount.toLocaleString()} devices (${input.audience})`,
      });
    },
    [pushActivity]
  );

  const updateSettings = useCallback((patch: Partial<AdminSettingsState>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const value = useMemo<AdminContextValue>(
    () => ({
      isAuthenticated,
      currentAdmin,
      movies,
      uploadJobs,
      series,
      episodes,
      channels,
      providers,
      matches,
      users,
      plans,
      payments,
      broadcasts,
      recentActivity,
      settings,
      pendingQuickFile,
      setPendingQuickFile,
      signInAdmin,
      signOutAdmin,
      switchAdminRole,
      startMovieUpload,
      retryUploadJob,
      updateMovie,
      toggleMoviePublish,
      deleteMovie,
      addSeries,
      toggleSeriesPublish,
      addEpisode,
      toggleEpisodePublish,
      toggleChannelEnabled,
      testChannelStream,
      addChannel,
      updateChannel,
      addEpgProgram,
      addProvider,
      updateProviderCredentials,
      syncProvider,
      importChannelsFromProvider,
      updateMatch,
      addMatch,
      toggleUserSuspend,
      updateUserRole,
      updatePlan,
      sendBroadcast,
      updateSettings,
    }),
    [
      addChannel,
      addEpgProgram,
      addEpisode,
      addMatch,
      addProvider,
      addSeries,
      broadcasts,
      channels,
      currentAdmin,
      deleteMovie,
      episodes,
      importChannelsFromProvider,
      isAuthenticated,
      matches,
      movies,
      payments,
      pendingQuickFile,
      plans,
      providers,
      recentActivity,
      retryUploadJob,
      sendBroadcast,
      series,
      settings,
      signInAdmin,
      signOutAdmin,
      startMovieUpload,
      switchAdminRole,
      syncProvider,
      testChannelStream,
      toggleChannelEnabled,
      toggleEpisodePublish,
      toggleMoviePublish,
      toggleSeriesPublish,
      toggleUserSuspend,
      updateChannel,
      updateMatch,
      updateMovie,
      updatePlan,
      updateProviderCredentials,
      updateSettings,
      updateUserRole,
      uploadJobs,
      users,
    ]
  );

  return <AdminContext.Provider value={value}>{children}</AdminContext.Provider>;
}

export function useAdmin(): AdminContextValue {
  const ctx = useContext(AdminContext);
  if (!ctx) {
    throw new Error('useAdmin must be used within AdminProvider');
  }
  return ctx;
}
