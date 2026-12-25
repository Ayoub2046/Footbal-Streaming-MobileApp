import { Injectable } from '@nestjs/common';
import { encryptProviderCredential, hashPassword } from '../common/crypto.util';
import {
  ChannelProviderRecord,
  ChannelRecord,
  DeviceRecord,
  DownloadRecord,
  FavoriteRecord,
  MediaAssetRecord,
  MovieRecord,
  NotificationRecord,
  PasswordResetRecord,
  PaymentEventRecord,
  PaymentRecord,
  PaymentSettingsRecord,
  PlaybackEntitlementRecord,
  ProfileRecord,
  RoleRecord,
  SeriesRecord,
  SportsMatchRecord,
  SubscriptionPlanRecord,
  SubscriptionRecord,
  UserSessionRecord,
  WatchHistoryRecord,
} from '../common/types';

const SAMPLE_MEDIA_URLS = {
  bigBuckBunny:
    'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
  forBiggerBlazes:
    'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
  forBiggerEscapes:
    'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
  sintel:
    'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4',
};

@Injectable()
export class DataStoreService {
  readonly roles: RoleRecord[] = [
    { id: 'role_super_admin', slug: 'super_admin', name: 'Super Admin', permissions: ['*'] },
    {
      id: 'role_admin',
      slug: 'admin',
      name: 'Admin',
      permissions: ['users:*', 'channels:*', 'movies:*', 'series:*', 'payments:read', 'analytics:read'],
    },
    {
      id: 'role_content_mgr',
      slug: 'content_manager',
      name: 'Content Manager',
      permissions: ['movies:*', 'series:*', 'episodes:*', 'uploads:*', 'categories:*'],
    },
    {
      id: 'role_support_agent',
      slug: 'support_agent',
      name: 'Support Agent',
      permissions: ['users:read', 'users:suspend', 'payments:read', 'subscriptions:read'],
    },
    {
      id: 'role_customer',
      slug: 'customer',
      name: 'Customer',
      permissions: ['catalog:read', 'playback:authorize', 'downloads:authorize'],
    },
  ];

  readonly channelCategories: string[] = [
    'Sports',
    'News',
    'Entertainment',
    'Kids',
    'Documentary',
  ];

  readonly movieCategories: string[] = [
    'Action',
    'Drama',
    'Comedy',
    'Documentary',
    'Adventure',
    'Animation',
  ];

  readonly subscriptionPlans: SubscriptionPlanRecord[] = [
    {
      id: 'plan_free',
      code: 'free',
      name: 'Free Tier',
      description: 'Watch free TV channels and admin-uploaded FREE movies.',
      priceCents: 0,
      currency: 'USD',
      durationDays: null,
      maxOfflineDownloads: 3,
      maxConcurrentDevices: 1,
      features: [
        'Free Live TV channels',
        'Full FREE MOVIES section',
        'Offline downloads on free-eligible titles',
      ],
      isActive: true,
    },
    {
      id: 'plan_weekly',
      code: 'weekly',
      name: 'Weekly Pass',
      description: 'Full live sports and premium catalog for 7 days.',
      priceCents: 299,
      currency: 'USD',
      durationDays: 7,
      maxOfflineDownloads: 5,
      maxConcurrentDevices: 2,
      features: ['All Live Sports & TV', 'Premium Movies & Series', 'Up to 5 offline downloads'],
      isActive: true,
    },
    {
      id: 'plan_monthly',
      code: 'monthly',
      name: 'Monthly Premium',
      description: 'Complete live sports, movies, series, and offline freedom.',
      priceCents: 899,
      currency: 'USD',
      durationDays: 30,
      maxOfflineDownloads: 25,
      maxConcurrentDevices: 3,
      features: ['All Live TV & Sports', 'Full HD/4K Cinema', 'Up to 25 offline downloads'],
      isActive: true,
    },
    {
      id: 'plan_yearly',
      code: 'yearly',
      name: 'Yearly VIP',
      description: 'Save 26% with annual access and family sharing.',
      priceCents: 7999,
      currency: 'USD',
      durationDays: 365,
      maxOfflineDownloads: 50,
      maxConcurrentDevices: 4,
      features: ['Everything in Monthly', '4 concurrent devices', 'Extended offline windows'],
      isActive: true,
    },
  ];

  readonly profiles: ProfileRecord[] = [
    {
      id: 'usr_admin_01',
      roleSlug: 'super_admin',
      fullName: 'SomStream Super Admin',
      username: '@somstream_admin',
      email: 'admin@somstream.demo',
      passwordHash: hashPassword('Admin123!'),
      avatarUrl: '/images/avatar-default.jpg',
      countryCode: 'SO',
      languageCode: 'en',
      accountStatus: 'active',
      emailVerified: true,
      createdAt: '2026-01-05T08:00:00.000Z',
    },
    {
      id: 'usr_content_01',
      roleSlug: 'content_manager',
      fullName: 'Halima Warsame',
      username: '@halima_w',
      email: 'content@somstream.demo',
      passwordHash: hashPassword('Content123!'),
      avatarUrl: '/images/avatar-default.jpg',
      countryCode: 'UK',
      languageCode: 'en',
      accountStatus: 'active',
      emailVerified: true,
      createdAt: '2026-02-04T09:00:00.000Z',
    },
    {
      id: 'usr_member_01',
      roleSlug: 'customer',
      fullName: 'Ayuob Adan Abdi',
      username: '@ayuob2046',
      email: 'ayuob@somstream.demo',
      passwordHash: hashPassword('Stream123!'),
      avatarUrl: '/images/avatar-default.jpg',
      countryCode: 'SO',
      languageCode: 'en',
      accountStatus: 'active',
      emailVerified: true,
      createdAt: '2026-01-12T10:30:00.000Z',
    },
    {
      id: 'usr_free_01',
      roleSlug: 'customer',
      fullName: 'Mohamed Farah Duale',
      username: '@mfarah99',
      email: 'free@somstream.demo',
      passwordHash: hashPassword('Free123!'),
      avatarUrl: '/images/avatar-default.jpg',
      countryCode: 'SO',
      languageCode: 'so',
      accountStatus: 'active',
      emailVerified: true,
      createdAt: '2026-05-19T14:20:00.000Z',
    },
  ];

  readonly sessions: UserSessionRecord[] = [];
  readonly passwordResets: PasswordResetRecord[] = [];

  readonly subscriptions: SubscriptionRecord[] = [
    {
      id: 'sub_admin_01',
      profileId: 'usr_admin_01',
      planCode: 'yearly',
      status: 'active',
      startedAt: '2026-01-05T08:00:00.000Z',
      expiresAt: '2027-12-31T23:59:59.000Z',
      autoRenew: true,
    },
    {
      id: 'sub_member_01',
      profileId: 'usr_member_01',
      planCode: 'monthly',
      status: 'active',
      startedAt: '2026-12-01T00:00:00.000Z',
      expiresAt: '2027-01-30T23:59:59.000Z',
      autoRenew: true,
    },
    {
      id: 'sub_free_01',
      profileId: 'usr_free_01',
      planCode: 'free',
      status: 'free',
      startedAt: '2026-05-19T14:20:00.000Z',
      expiresAt: null,
      autoRenew: false,
    },
  ];

  paymentSettings: PaymentSettingsRecord = {
    providerCode: 'hormuud_evc_plus',
    merchantBusinessName:
      process.env.EVC_MERCHANT_NAME ?? 'SomStream Media Ltd',
    merchantReceivingNumber:
      process.env.EVC_MERCHANT_NUMBER ?? '252610000000',
    merchantId:
      process.env.EVC_MERCHANT_ID ?? 'MERCHANT_PENDING_HORMUUD',
    currency: 'USD',
    merchantStatus: 'active',
    apiIntegrationStatus:
      process.env.EVC_API_BASE_URL && process.env.EVC_API_KEY
        ? 'live_verified'
        : 'test_mode',
    updatedBy: 'usr_admin_01',
    updatedAt: '2026-12-25T00:00:00.000Z',
  };

  readonly payments: PaymentRecord[] = [
    {
      id: 'pay_seed_01',
      profileId: 'usr_member_01',
      planCode: 'monthly',
      referenceId: 'EVC-20261224-98412',
      idempotencyKey: 'idem_seed_01',
      provider: 'hormuud_evc_plus',
      payerPhone: '252615000111',
      providerTransactionId: 'HRM-TEST-98412',
      amountCents: 899,
      currency: 'USD',
      status: 'SUCCESS',
      merchantBusinessNameSnapshot: 'SomStream Media Ltd',
      merchantReceivingNumberSnapshot: '252610000000',
      merchantIdSnapshot: 'MERCHANT_PENDING_HORMUUD',
      isTestMode: true,
      failureReason: null,
      expiresAt: '2026-12-24T21:29:00.000Z',
      verifiedAt: '2026-12-24T21:14:22.000Z',
      createdAt: '2026-12-24T21:14:00.000Z',
    },
  ];

  readonly paymentEvents: PaymentEventRecord[] = [
    {
      id: 'pe_seed_01',
      paymentId: 'pay_seed_01',
      eventType: 'evc.webhook.verified',
      previousStatus: 'PENDING',
      newStatus: 'SUCCESS',
      providerPayload: { testMode: true, providerTransactionId: 'HRM-TEST-98412' },
      signatureVerified: true,
      createdAt: '2026-12-24T21:14:22.000Z',
    },
  ];

  readonly channelProviders: ChannelProviderRecord[] = (() => {
    const sportsCred = encryptProviderCredential('mock-licensed-sports-secret-9f4a');
    const newsCred = encryptProviderCredential('mock-public-news-secret-31c2');
    return [
      {
        id: 'prov_licensed_sports',
        name: 'Global Sports Rights Hub',
        vendorType: 'Sports Rights Feed',
        endpointHost: 'api.licensed-sports-hub.example',
        encryptedApiCredentials: sportsCred.ciphertext,
        maskedKeyHint: sportsCred.maskedHint,
        status: 'connected',
        supportsEpg: true,
        supportsAbr: true,
        uptimePercent: 99.94,
        latencyMs: 42,
        lastSyncedAt: new Date().toISOString(),
      },
      {
        id: 'prov_public_news',
        name: 'East Africa & World News Syndicator',
        vendorType: 'Public News API',
        endpointHost: 'feeds.eastafrica-news.example',
        encryptedApiCredentials: newsCred.ciphertext,
        maskedKeyHint: newsCred.maskedHint,
        status: 'connected',
        supportsEpg: true,
        supportsAbr: true,
        uptimePercent: 99.81,
        latencyMs: 68,
        lastSyncedAt: new Date().toISOString(),
      },
      {
        id: 'prov_iptv_org_dev',
        name: 'IPTV-org Development Playlist (Test Only)',
        vendorType: 'M3U Playlist Importer (DEV/TEST)',
        endpointHost: 'iptv-org.github.io',
        encryptedApiCredentials: null,
        maskedKeyHint: 'Public Dev Playlist (No Commercial Rights)',
        status: 'connected',
        supportsEpg: false,
        supportsAbr: true,
        uptimePercent: 98.5,
        latencyMs: 95,
        lastSyncedAt: new Date().toISOString(),
      },
    ];
  })();

  readonly channels: ChannelRecord[] = [
    {
      id: 'ch_somsport_1',
      slug: 'somsport-hd-1',
      providerId: 'prov_licensed_sports',
      category: 'Sports',
      name: 'SomSport HD 1',
      shortCode: 'SS1',
      brandColor: '#7C3AED',
      secondaryColor: '#2563EB',
      country: 'Somalia',
      language: 'Somali',
      groupTitle: 'Sports',
      accessTier: 'PREMIUM',
      availableTerritories: ['SO', 'KE', 'UK', 'AE', 'US', 'Global'],
      upstreamChannelKey: 'live/somsport_hd_1/index.m3u8',
      streamUrl: SAMPLE_MEDIA_URLS.bigBuckBunny,
      sourceType: 'LICENSED_PROVIDER',
      channelStatus: 'ACTIVE',
      enabled: true,
      isLive: true,
      streamHealth: 'healthy',
      lastHttpStatus: 200,
      lastValidationError: null,
      lastTestedAt: new Date().toISOString(),
      bitrateKbps: 6400,
      viewerCount: 12540,
      currentProgram: 'Continental Champions Cup — Live Matchday',
      epg: [
        {
          id: 'epg_1',
          channelId: 'ch_somsport_1',
          title: 'Continental Champions Cup: Pre-Match Build-up',
          description: 'Tactical preview and confirmed starting XI analysis.',
          startTime: '19:00',
          endTime: '19:45',
          isLiveNow: false,
        },
        {
          id: 'epg_2',
          channelId: 'ch_somsport_1',
          title: 'Continental Champions Cup — Live Matchday',
          description: 'Live 1080p HD broadcast with Somali & English commentary.',
          startTime: '19:45',
          endTime: '21:45',
          isLiveNow: true,
        },
      ],
    },
    {
      id: 'ch_somsport_2',
      slug: 'somsport-hd-2',
      providerId: 'prov_licensed_sports',
      category: 'Sports',
      name: 'SomSport HD 2',
      shortCode: 'SS2',
      brandColor: '#2563EB',
      secondaryColor: '#0EA5E9',
      country: 'Somalia',
      language: 'Somali',
      groupTitle: 'Sports',
      accessTier: 'FREE',
      availableTerritories: ['Global'],
      upstreamChannelKey: 'live/somsport_hd_2/index.m3u8',
      streamUrl: SAMPLE_MEDIA_URLS.forBiggerBlazes,
      sourceType: 'LICENSED_PROVIDER',
      channelStatus: 'ACTIVE',
      enabled: true,
      isLive: true,
      streamHealth: 'healthy',
      lastHttpStatus: 200,
      lastValidationError: null,
      lastTestedAt: new Date().toISOString(),
      bitrateKbps: 4800,
      viewerCount: 8210,
      currentProgram: 'Somali Premier Cup — Evening Match',
      epg: [
        {
          id: 'epg_4',
          channelId: 'ch_somsport_2',
          title: 'Somali Premier Cup — Live Fixture',
          description: 'Free-to-air domestic league showcase live from Banadir Arena.',
          startTime: '19:30',
          endTime: '21:30',
          isLiveNow: true,
        },
      ],
    },
    {
      id: 'ch_horn_news',
      slug: 'horn-news-24',
      providerId: 'prov_public_news',
      category: 'News',
      name: 'Horn News 24',
      shortCode: 'HN24',
      brandColor: '#EF4444',
      secondaryColor: '#991B1B',
      country: 'Somalia',
      language: 'Somali',
      groupTitle: 'News',
      accessTier: 'FREE',
      availableTerritories: ['Global'],
      upstreamChannelKey: 'live/horn_news_24/index.m3u8',
      streamUrl: SAMPLE_MEDIA_URLS.forBiggerEscapes,
      sourceType: 'LICENSED_PROVIDER',
      channelStatus: 'ACTIVE',
      enabled: true,
      isLive: true,
      streamHealth: 'healthy',
      lastHttpStatus: 200,
      lastValidationError: null,
      lastTestedAt: new Date().toISOString(),
      bitrateKbps: 3600,
      viewerCount: 6420,
      currentProgram: 'East Africa Evening Headlines',
      epg: [
        {
          id: 'epg_6',
          channelId: 'ch_horn_news',
          title: 'East Africa Evening Headlines',
          description: 'Live regional news, technology updates, and community stories.',
          startTime: '19:00',
          endTime: '20:00',
          isLiveNow: true,
        },
      ],
    },
    {
      id: 'ch_global_arena',
      slug: 'global-arena-uk',
      providerId: 'prov_licensed_sports',
      category: 'Sports',
      name: 'Global Arena UK',
      shortCode: 'GAUK',
      brandColor: '#059669',
      secondaryColor: '#10B981',
      country: 'UK',
      language: 'English',
      groupTitle: 'Sports',
      accessTier: 'PREMIUM',
      availableTerritories: ['Global'],
      upstreamChannelKey: 'live/global_arena_uk/index.m3u8',
      streamUrl: SAMPLE_MEDIA_URLS.sintel,
      sourceType: 'LICENSED_PROVIDER',
      channelStatus: 'ACTIVE',
      enabled: true,
      isLive: true,
      streamHealth: 'healthy',
      lastHttpStatus: 200,
      lastValidationError: null,
      lastTestedAt: new Date().toISOString(),
      bitrateKbps: 6000,
      viewerCount: 9840,
      currentProgram: 'Premier Football Review & Studio Live',
      epg: [],
    },
  ];

  readonly mediaAssets: MediaAssetRecord[] = [
    {
      id: 'asset_banadir_01',
      ownerType: 'movie',
      ownerId: 'mov_mogadishu_nights',
      storageProvider: 's3_presigned',
      rawStorageKey: 'raw-uploads/mov_mogadishu_nights/master.mp4',
      hlsManifestKey: 'vod/mov_mogadishu_nights/master.m3u8',
      offlinePackageKey: 'offline-drm/mov_mogadishu_nights/protected.mp4',
      fileName: 'banadir_nights_master.mp4',
      fileSizeMb: 1240,
      uploadStatus: 'uploaded',
      encodingStatus: 'completed',
      thumbnailStatus: 'generated',
      playbackReady: true,
      drmKeyId: null, // Honest: commercial Widevine/PlayReady DRM requires external license server
      createdBy: 'usr_admin_01',
      createdAt: '2026-12-18T14:22:00.000Z',
    },
    {
      id: 'asset_cyber_01',
      ownerType: 'movie',
      ownerId: 'mov_cyber_meridian',
      storageProvider: 's3_presigned',
      rawStorageKey: 'raw-uploads/mov_cyber_meridian/master.mp4',
      hlsManifestKey: 'vod/mov_cyber_meridian/master.m3u8',
      offlinePackageKey: 'offline-drm/mov_cyber_meridian/protected.mp4',
      fileName: 'cyber_meridian_1080p.mp4',
      fileSizeMb: 1740,
      uploadStatus: 'uploaded',
      encodingStatus: 'completed',
      thumbnailStatus: 'generated',
      playbackReady: true,
      drmKeyId: null,
      createdBy: 'usr_admin_01',
      createdAt: '2026-12-22T09:10:00.000Z',
    },
  ];

  readonly movies: MovieRecord[] = [
    {
      id: 'mov_mogadishu_nights',
      slug: 'banadir-nights',
      mediaAssetId: 'asset_banadir_01',
      title: 'Banadir Nights',
      description:
        'An investigative harbour pilot uncovers a maritime signal mystery along the illuminated East African coast.',
      posterUrl: '/images/poster-mogadishu.jpg',
      backdropUrl: '/images/poster-mogadishu.jpg',
      trailerUrl: SAMPLE_MEDIA_URLS.forBiggerBlazes,
      streamUrl: SAMPLE_MEDIA_URLS.forBiggerBlazes,
      genre: 'Drama',
      genres: ['Drama', 'Action'],
      releaseYear: 2026,
      durationMinutes: 118,
      rating: 4.8,
      language: 'Somali / English',
      subtitles: ['English', 'Somali', 'Arabic'],
      accessTier: 'FREE',
      fileSizeMb: 24,
      freeOnlineAllowed: true,
      freeOfflineDownloadAllowed: true,
      premiumOnlineAllowed: true,
      premiumOfflineDownloadAllowed: true,
      downloadExpirationDays: 30,
      availableTerritories: ['Global', 'SO', 'KE', 'UK', 'AE', 'US'],
      availableFrom: '2026-01-15',
      availableUntil: '2027-12-31',
      drmProtected: false,
      published: true,
      uploadedBy: 'usr_admin_01',
      viewsCount: 48210,
      downloadsCount: 19450,
      createdAt: '2026-12-18T14:22:00.000Z',
    },
    {
      id: 'mov_horizon_eclipse',
      slug: 'horizon-eclipse',
      mediaAssetId: 'asset_banadir_01',
      title: 'Horizon Eclipse',
      description:
        'Stranded beyond the outer relay station, a deep-space cartographer must decode an ancient cosmic pulse.',
      posterUrl: '/images/poster-horizon.jpg',
      backdropUrl: '/images/poster-horizon.jpg',
      trailerUrl: SAMPLE_MEDIA_URLS.forBiggerEscapes,
      streamUrl: SAMPLE_MEDIA_URLS.forBiggerEscapes,
      genre: 'Adventure',
      genres: ['Adventure', 'Action'],
      releaseYear: 2026,
      durationMinutes: 134,
      rating: 4.9,
      language: 'English',
      subtitles: ['English', 'Somali', 'Arabic'],
      accessTier: 'FREE',
      fileSizeMb: 28,
      freeOnlineAllowed: true,
      freeOfflineDownloadAllowed: true,
      premiumOnlineAllowed: true,
      premiumOfflineDownloadAllowed: true,
      downloadExpirationDays: 14,
      availableTerritories: ['Global'],
      availableFrom: '2026-03-01',
      availableUntil: '2027-06-30',
      drmProtected: false,
      published: true,
      uploadedBy: 'usr_admin_01',
      viewsCount: 39400,
      downloadsCount: 14820,
      createdAt: '2026-12-20T12:00:00.000Z',
    },
    {
      id: 'mov_cyber_meridian',
      slug: 'cyber-meridian',
      mediaAssetId: 'asset_cyber_01',
      title: 'Cyber Meridian',
      description:
        'In a rain-soaked neon metropolis, an encrypted courier discovers a digital key that controls the orbital satellite grid.',
      posterUrl: '/images/poster-cyber.jpg',
      backdropUrl: '/images/poster-cyber.jpg',
      trailerUrl: SAMPLE_MEDIA_URLS.sintel,
      streamUrl: SAMPLE_MEDIA_URLS.bigBuckBunny,
      genre: 'Action',
      genres: ['Action', 'Drama'],
      releaseYear: 2026,
      durationMinutes: 128,
      rating: 4.8,
      language: 'English',
      subtitles: ['English', 'Somali', 'Arabic'],
      accessTier: 'PREMIUM',
      fileSizeMb: 158,
      freeOnlineAllowed: false,
      freeOfflineDownloadAllowed: false,
      premiumOnlineAllowed: true,
      premiumOfflineDownloadAllowed: true,
      downloadExpirationDays: 30,
      availableTerritories: ['Global'],
      availableFrom: '2026-05-01',
      drmProtected: false,
      published: true,
      uploadedBy: 'usr_admin_01',
      viewsCount: 61540,
      downloadsCount: 18300,
      createdAt: '2026-12-22T09:10:00.000Z',
    },
  ];

  readonly series: SeriesRecord[] = [
    {
      id: 'ser_coastal_signal',
      slug: 'coastal-signal',
      title: 'Coastal Signal',
      description:
        'A high-stakes engineering crew connects Mogadishu and Berbera with a new undersea communications line.',
      posterUrl: '/images/poster-abyssal.jpg',
      backdropUrl: '/images/poster-abyssal.jpg',
      genre: 'Drama',
      genres: ['Drama', 'Adventure'],
      releaseYear: 2026,
      rating: 4.9,
      accessTier: 'FREE',
      published: true,
      seasons: [
        {
          seasonNumber: 1,
          title: 'Season 1',
          episodes: [
            {
              id: 'ep_cs_1_1',
              seriesId: 'ser_coastal_signal',
              seasonNumber: 1,
              episodeNumber: 1,
              title: 'First Landfall',
              description: 'The subsea cable ship arrives off the coast as storm clouds gather.',
              durationMinutes: 46,
              thumbnailUrl: '/images/poster-mogadishu.jpg',
              mediaAssetKey: 'vod/ser_coastal_signal/s1e1/master.m3u8',
              streamUrl: SAMPLE_MEDIA_URLS.bigBuckBunny,
              published: true,
            },
            {
              id: 'ep_cs_1_2',
              seriesId: 'ser_coastal_signal',
              seasonNumber: 1,
              episodeNumber: 2,
              title: 'Frequency Zero',
              description: 'An unexpected signal interference forces a midnight harbor dive.',
              durationMinutes: 44,
              thumbnailUrl: '/images/poster-abyssal.jpg',
              mediaAssetKey: 'vod/ser_coastal_signal/s1e2/master.m3u8',
              streamUrl: SAMPLE_MEDIA_URLS.forBiggerBlazes,
              published: true,
            },
          ],
        },
      ],
    },
    {
      id: 'ser_cyber_nexus',
      slug: 'protocol-zero',
      title: 'Protocol Zero',
      description:
        'An elite cybersecurity unit protects live global stadium broadcasts from coordinated signal hijacks.',
      posterUrl: '/images/poster-cyber.jpg',
      backdropUrl: '/images/poster-cyber.jpg',
      genre: 'Action',
      genres: ['Action', 'Drama'],
      releaseYear: 2026,
      rating: 4.7,
      accessTier: 'PREMIUM',
      published: true,
      seasons: [
        {
          seasonNumber: 1,
          title: 'Season 1',
          episodes: [
            {
              id: 'ep_pz_1_1',
              seriesId: 'ser_cyber_nexus',
              seasonNumber: 1,
              episodeNumber: 1,
              title: 'Uplink Breach',
              description: 'Ninety seconds before kickoff, telemetry flags an unauthorized relay.',
              durationMinutes: 49,
              thumbnailUrl: '/images/poster-cyber.jpg',
              mediaAssetKey: 'vod/ser_cyber_nexus/s1e1/master.m3u8',
              streamUrl: SAMPLE_MEDIA_URLS.sintel,
              published: true,
            },
          ],
        },
      ],
    },
  ];

  readonly sportsMatches: SportsMatchRecord[] = [
    {
      id: 'match_ucl_1',
      sport: 'Football',
      competition: 'Continental Champions Cup (Demo Schedule)',
      venue: 'Horizon National Stadium',
      status: 'UPCOMING',
      minuteOrTime: '20:00 EAT',
      dateLabel: 'Scheduled',
      homeTeam: { name: 'Royal Madrid FC', shortName: 'RMD', primaryColor: '#FBBF24' },
      awayTeam: { name: 'Manchester Sky', shortName: 'MSKY', primaryColor: '#38BDF8' },
      homeScore: null,
      awayScore: null,
      hasLicensedVideoBroadcast: true,
      licensedChannelId: 'ch_somsport_1',
      isMockScheduleData: true,
    },
    {
      id: 'match_som_1',
      sport: 'Football',
      competition: 'Somali Premier Cup (Demo Schedule)',
      venue: 'Mogadishu Stadium',
      status: 'UPCOMING',
      minuteOrTime: '18:30 EAT',
      dateLabel: 'Scheduled',
      homeTeam: { name: 'Benadir United', shortName: 'BEN', primaryColor: '#7C3AED' },
      awayTeam: { name: 'Hargeisa City', shortName: 'HRG', primaryColor: '#2563EB' },
      homeScore: null,
      awayScore: null,
      hasLicensedVideoBroadcast: true,
      licensedChannelId: 'ch_somsport_2',
      isMockScheduleData: true,
    },
  ];

  readonly devices: DeviceRecord[] = [
    {
      id: 'dev_01',
      profileId: 'usr_member_01',
      deviceFingerprint: 'android-emu-5554',
      deviceName: 'Medium Phone API 37.0',
      platform: 'android',
      lastActiveAt: new Date().toISOString(),
      isRevoked: false,
    },
  ];

  readonly playbackEntitlements: PlaybackEntitlementRecord[] = [];

  readonly downloads: DownloadRecord[] = [
    {
      id: 'dl_seed_01',
      profileId: 'usr_member_01',
      deviceId: 'dev_01',
      movieId: 'mov_mogadishu_nights',
      movieTitle: 'Banadir Nights',
      posterUrl: '/images/poster-mogadishu.jpg',
      entitlementId: 'ent_seed_01',
      status: 'completed',
      fileSizeMb: 24,
      drmLicenseExpiresAt: '2027-01-24T00:00:00.000Z',
      downloadedAt: '2026-12-22T18:30:00.000Z',
    },
  ];

  readonly favorites: FavoriteRecord[] = [
    {
      id: 'fav_seed_1',
      profileId: 'usr_member_01',
      itemType: 'movie',
      itemId: 'mov_mogadishu_nights',
      createdAt: '2026-12-20T10:00:00.000Z',
    },
    {
      id: 'fav_seed_2',
      profileId: 'usr_member_01',
      itemType: 'channel',
      itemId: 'ch_somsport_1',
      createdAt: '2026-12-20T10:05:00.000Z',
    },
  ];

  readonly watchHistory: WatchHistoryRecord[] = [
    {
      id: 'wh_seed_1',
      profileId: 'usr_member_01',
      contentType: 'movie',
      contentId: 'mov_mogadishu_nights',
      title: 'Banadir Nights',
      subtitle: '1h 58m • 42% watched',
      imageUrl: '/images/poster-mogadishu.jpg',
      progressSeconds: 2970,
      durationSeconds: 7080,
      completed: false,
      watchedAt: '2026-12-24T19:00:00.000Z',
    },
  ];

  readonly notifications: NotificationRecord[] = [
    {
      id: 'nt_seed_1',
      profileId: null,
      category: 'free_movie',
      title: 'New Free Movie: Banadir Nights',
      body: 'Watch online free or download for offline playback — no subscription required.',
      targetRoute: '/movie/mov_mogadishu_nights',
      isRead: false,
      createdAt: '2026-12-24T12:00:00.000Z',
    },
    {
      id: 'nt_seed_2',
      profileId: null,
      category: 'episode',
      title: 'Coastal Signal Episodes Live',
      body: 'Stream Season 1 episodes now on SomStream.',
      targetRoute: '/series/ser_coastal_signal',
      isRead: false,
      createdAt: '2026-12-23T16:00:00.000Z',
    },
  ];

  getActiveSubscription(profileId: string): {
    subscription: SubscriptionRecord;
    plan: SubscriptionPlanRecord;
    isPremiumActive: boolean;
  } {
    const sub =
      this.subscriptions.find((s) => s.profileId === profileId) ??
      ({
        id: `sub_default_${profileId}`,
        profileId,
        planCode: 'free',
        status: 'free',
        startedAt: new Date().toISOString(),
        expiresAt: null,
        autoRenew: false,
      } as SubscriptionRecord);

    const plan =
      this.subscriptionPlans.find((p) => p.code === sub.planCode) ??
      this.subscriptionPlans[0];

    const notExpired = !sub.expiresAt || Date.parse(sub.expiresAt) > Date.now();
    const isPremiumActive =
      sub.planCode !== 'free' && sub.status === 'active' && notExpired;

    return { subscription: sub, plan, isPremiumActive };
  }

  activateSubscriptionForPayment(
    profileId: string,
    planCode: 'weekly' | 'monthly' | 'yearly'
  ): SubscriptionRecord {
    const plan = this.subscriptionPlans.find((p) => p.code === planCode);
    const days = plan?.durationDays ?? 30;
    const existing = this.subscriptions.find((s) => s.profileId === profileId);

    const nowMs = Date.now();
    const baseMs =
      existing && existing.status === 'active' && existing.expiresAt && Date.parse(existing.expiresAt) > nowMs
        ? Date.parse(existing.expiresAt)
        : nowMs;

    const expiresAt = new Date(baseMs + days * 24 * 60 * 60 * 1000).toISOString();

    if (existing) {
      existing.planCode = planCode;
      existing.status = 'active';
      existing.expiresAt = expiresAt;
      existing.autoRenew = true;
      return existing;
    }

    const created: SubscriptionRecord = {
      id: `sub_${Date.now()}`,
      profileId,
      planCode,
      status: 'active',
      startedAt: new Date(nowMs).toISOString(),
      expiresAt,
      autoRenew: true,
    };
    this.subscriptions.push(created);
    return created;
  }
}
