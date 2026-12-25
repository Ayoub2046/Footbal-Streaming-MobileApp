/**
 * SomStream — Idempotent Live Supabase Database Seed Script
 * Populates real Auth users, profiles, subscriptions, channel providers,
 * Live TV channels (clearly separating TEST vs LICENSED), movies, series,
 * seasons, episodes, sports matches, and notifications in Supabase PostgreSQL.
 *
 * Usage:
 *   node --env-file-if-exists=.env scripts/seed-supabase.mjs
 */
import { createClient } from '@supabase/supabase-js';

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !key) {
  console.error('ERROR: SUPABASE_URL and SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY) must be set.');
  process.exit(1);
}

const sb = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const SAMPLE_MEDIA = {
  bigBuckBunny: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
  forBiggerBlazes: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
  forBiggerEscapes: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
  sintel: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4',
};

async function hasColumn(table, col) {
  const { error } = await sb.from(table).select(col).limit(1);
  return !error;
}

async function ensureAuthUser({ email, password, fullName, phoneNumber }) {
  const { data: listed } = await sb.auth.admin.listUsers({ page: 1, perPage: 200 });
  const existing = listed?.users?.find((u) => u.email?.toLowerCase() === email.toLowerCase());
  if (existing) {
    return existing;
  }
  const { data, error } = await sb.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName, phone_number: phoneNumber, phone_verified: true },
  });
  if (error) throw new Error(`Failed creating auth user ${email}: ${error.message}`);
  return data.user;
}

async function main() {
  console.log(`Seeding SomStream live Supabase PostgreSQL at ${url} ...`);

  const profilesHasPhone = await hasColumn('profiles', 'phone_number');
  const moviesHasStreamUrl = await hasColumn('movies', 'stream_url');
  const channelsHasLicenseType = await hasColumn('channels', 'license_type');
  console.log('Schema capabilities:', { profilesHasPhone, moviesHasStreamUrl, channelsHasLicenseType });

  // 1. Load roles & plans
  const { data: roles, error: rolesErr } = await sb.from('roles').select('id,slug');
  if (rolesErr) throw rolesErr;
  const roleMap = new Map(roles.map((r) => [r.slug, r.id]));

  const { data: plans, error: plansErr } = await sb.from('subscription_plans').select('id,code');
  if (plansErr) throw plansErr;
  const planMap = new Map(plans.map((p) => [p.code, p.id]));

  const { data: chCats } = await sb.from('channel_categories').select('id,slug,name');
  const chCatMap = new Map((chCats ?? []).map((c) => [c.name.toLowerCase(), c.id]));

  const { data: movCats } = await sb.from('movie_categories').select('id,slug,name');
  const movCatMap = new Map((movCats ?? []).map((c) => [c.name.toLowerCase(), c.id]));

  // 2. Seed real Supabase Auth users + public.profiles + subscriptions
  const seedUsers = [
    {
      email: 'admin@somstream.demo',
      password: 'Admin123!',
      fullName: 'SomStream Super Admin',
      username: '@somstream_admin',
      phoneNumber: '+252615000001',
      roleSlug: 'super_admin',
      countryCode: 'SO',
      languageCode: 'en',
      planCode: 'yearly',
      subStatus: 'active',
    },
    {
      email: 'content@somstream.demo',
      password: 'Content123!',
      fullName: 'Halima Warsame',
      username: '@halima_w',
      phoneNumber: '+252615000002',
      roleSlug: 'content_manager',
      countryCode: 'UK',
      languageCode: 'en',
      planCode: 'monthly',
      subStatus: 'active',
    },
    {
      email: 'ayuob@somstream.demo',
      password: 'Stream123!',
      fullName: 'Ayuob Adan Abdi',
      username: '@ayuob2046',
      phoneNumber: '+252615000003',
      roleSlug: 'customer',
      countryCode: 'SO',
      languageCode: 'en',
      planCode: 'monthly',
      subStatus: 'active',
    },
    {
      email: 'free@somstream.demo',
      password: 'Free123!',
      fullName: 'Mohamed Farah Duale',
      username: '@mfarah99',
      phoneNumber: '+252615000004',
      roleSlug: 'customer',
      countryCode: 'SO',
      languageCode: 'so',
      planCode: 'free',
      subStatus: 'free',
    },
  ];

  const profileIds = new Map();
  for (const u of seedUsers) {
    const authUser = await ensureAuthUser(u);
    const { data: existingProf } = await sb
      .from('profiles')
      .select('id')
      .eq('email', u.email)
      .maybeSingle();

    let profId = existingProf?.id;
    if (!profId) {
      const insertRow = {
        auth_user_id: authUser.id,
        role_id: roleMap.get(u.roleSlug) ?? roleMap.get('customer'),
        full_name: u.fullName,
        username: u.username,
        email: u.email,
        avatar_url: '/images/avatar-default.jpg',
        country_code: u.countryCode,
        language_code: u.languageCode,
        account_status: 'active',
        email_verified: true,
        ...(profilesHasPhone ? { phone_number: u.phoneNumber, phone_verified: true } : {}),
      };
      const { data: inserted, error } = await sb
        .from('profiles')
        .insert(insertRow)
        .select('id')
        .single();
      if (error) throw new Error(`Profile insert ${u.email}: ${error.message}`);
      profId = inserted.id;
    }
    profileIds.set(u.email, profId);

    // Ensure subscription
    const { data: existingSub } = await sb
      .from('subscriptions')
      .select('id')
      .eq('profile_id', profId)
      .limit(1);

    if (!existingSub?.length) {
      const expiresAt =
        u.planCode === 'free'
          ? null
          : new Date(Date.now() + (u.planCode === 'yearly' ? 365 : 30) * 86400_000).toISOString();
      const { error: subErr } = await sb.from('subscriptions').insert({
        profile_id: profId,
        plan_id: planMap.get(u.planCode),
        status: u.subStatus,
        expires_at: expiresAt,
        auto_renew: u.planCode !== 'free',
      });
      if (subErr) throw new Error(`Subscription insert ${u.email}: ${subErr.message}`);
    }
  }
  console.log(`Seeded ${profileIds.size} Auth users + profiles + subscriptions.`);

  const adminId = profileIds.get('admin@somstream.demo');

  // 3. Seed channel_providers
  const seedProviders = [
    {
      name: 'SomStream Licensed Sports Feed',
      vendor_type: 'HLS/DASH Licensed Broadcast Partner',
      endpoint_host: 'api.sports-partner.somstream.example',
      masked_key_hint: 'Not configured',
      status: 'awaiting_credentials',
      supports_epg: true,
      supports_abr: true,
      uptime_percent: 99.95,
      latency_ms: 42,
    },
    {
      name: 'IPTV-org Public Dev Playlist',
      vendor_type: 'M3U8 Development Testing Source (Non-Commercial)',
      endpoint_host: 'iptv-org.github.io',
      masked_key_hint: 'Public M3U Dev Source',
      status: 'connected',
      supports_epg: false,
      supports_abr: true,
      uptime_percent: 98.5,
      latency_ms: 85,
    },
  ];

  const providerMap = new Map();
  for (const p of seedProviders) {
    const { data: existing } = await sb
      .from('channel_providers')
      .select('id,name')
      .eq('name', p.name)
      .maybeSingle();
    if (existing) {
      providerMap.set(p.name, existing.id);
    } else {
      const { data: ins, error } = await sb
        .from('channel_providers')
        .insert(p)
        .select('id')
        .single();
      if (error) throw new Error(`Provider insert ${p.name}: ${error.message}`);
      providerMap.set(p.name, ins.id);
    }
  }
  console.log(`Seeded ${providerMap.size} channel_providers.`);

  // 4. Seed channels (distinguishing TEST_CHANNEL vs LICENSED_CHANNEL)
  const seedChannels = [
    {
      slug: 'somsport-hd-1',
      provider_id: providerMap.get('SomStream Licensed Sports Feed'),
      category_id: chCatMap.get('sports'),
      name: 'SomSport HD 1',
      short_code: 'SS1',
      brand_color: '#7C3AED',
      secondary_color: '#2563EB',
      country_code: 'Somalia',
      language: 'Somali',
      group_title: 'Sports',
      access_tier: 'PREMIUM',
      available_territories: ['Global'],
      upstream_channel_key: 'live/somsport-hd-1/master.m3u8',
      stream_url: SAMPLE_MEDIA.bigBuckBunny,
      source_type: 'LICENSED_PROVIDER',
      channel_status: 'ACTIVE',
      is_enabled: true,
      is_live: true,
      stream_health: 'healthy',
      bitrate_kbps: 6200,
      viewer_count: 1420,
      ...(channelsHasLicenseType ? { license_type: 'LICENSED_CHANNEL', is_published: true } : {}),
    },
    {
      slug: 'sntv-mogadishu',
      provider_id: providerMap.get('IPTV-org Public Dev Playlist'),
      category_id: chCatMap.get('news'),
      name: 'SNTV Somalia (Test Feed)',
      short_code: 'SNTV',
      brand_color: '#2563EB',
      secondary_color: '#1E40AF',
      country_code: 'Somalia',
      language: 'Somali',
      group_title: 'News',
      access_tier: 'FREE',
      available_territories: ['Global'],
      upstream_channel_key: 'live/sntv-test/master.m3u8',
      stream_url: SAMPLE_MEDIA.forBiggerBlazes,
      source_type: 'IPTV_ORG_DEV',
      channel_status: 'ACTIVE',
      is_enabled: true,
      is_live: true,
      stream_health: 'healthy',
      bitrate_kbps: 4200,
      viewer_count: 890,
      ...(channelsHasLicenseType ? { license_type: 'TEST_CHANNEL', is_published: true } : {}),
    },
    {
      slug: 'horn-sports-2',
      provider_id: providerMap.get('SomStream Licensed Sports Feed'),
      category_id: chCatMap.get('sports'),
      name: 'Horn Arena HD 2',
      short_code: 'HA2',
      brand_color: '#9333EA',
      secondary_color: '#4F46E5',
      country_code: 'Kenya',
      language: 'English',
      group_title: 'Sports',
      access_tier: 'PREMIUM',
      available_territories: ['Global'],
      upstream_channel_key: 'live/horn-arena-2/master.m3u8',
      stream_url: SAMPLE_MEDIA.forBiggerEscapes,
      source_type: 'LICENSED_PROVIDER',
      channel_status: 'ACTIVE',
      is_enabled: true,
      is_live: true,
      stream_health: 'healthy',
      bitrate_kbps: 5400,
      viewer_count: 740,
      ...(channelsHasLicenseType ? { license_type: 'LICENSED_CHANNEL', is_published: true } : {}),
    },
    {
      slug: 'som-family-kids',
      provider_id: providerMap.get('IPTV-org Public Dev Playlist'),
      category_id: chCatMap.get('kids'),
      name: 'SomKids Family (Test Feed)',
      short_code: 'KIDS',
      brand_color: '#10B981',
      secondary_color: '#059669',
      country_code: 'Somalia',
      language: 'Somali',
      group_title: 'Kids',
      access_tier: 'FREE',
      available_territories: ['Global'],
      upstream_channel_key: 'live/somkids/master.m3u8',
      stream_url: SAMPLE_MEDIA.sintel,
      source_type: 'IPTV_ORG_DEV',
      channel_status: 'ACTIVE',
      is_enabled: true,
      is_live: true,
      stream_health: 'healthy',
      bitrate_kbps: 3600,
      viewer_count: 410,
      ...(channelsHasLicenseType ? { license_type: 'TEST_CHANNEL', is_published: true } : {}),
    },
    {
      slug: 'global-docu-hd',
      provider_id: providerMap.get('IPTV-org Public Dev Playlist'),
      category_id: chCatMap.get('documentary'),
      name: 'East Africa Documentary (Test)',
      short_code: 'DOCU',
      brand_color: '#F59E0B',
      secondary_color: '#D97706',
      country_code: 'International',
      language: 'English',
      group_title: 'Documentary',
      access_tier: 'FREE',
      available_territories: ['Global'],
      upstream_channel_key: 'live/eastafrica-docu/master.m3u8',
      stream_url: SAMPLE_MEDIA.bigBuckBunny,
      source_type: 'IPTV_ORG_DEV',
      channel_status: 'ACTIVE',
      is_enabled: true,
      is_live: true,
      stream_health: 'healthy',
      bitrate_kbps: 4100,
      viewer_count: 325,
      ...(channelsHasLicenseType ? { license_type: 'TEST_CHANNEL', is_published: true } : {}),
    },
  ];

  const channelMap = new Map();
  for (const ch of seedChannels) {
    const { data: existing } = await sb.from('channels').select('id').eq('slug', ch.slug).maybeSingle();
    if (existing) {
      channelMap.set(ch.slug, existing.id);
    } else {
      const { data: ins, error } = await sb.from('channels').insert(ch).select('id').single();
      if (error) throw new Error(`Channel insert ${ch.slug}: ${error.message}`);
      channelMap.set(ch.slug, ins.id);
    }
  }
  console.log(`Seeded ${channelMap.size} live channels.`);

  // 5. Seed movies (Free & Premium — admin uploaded catalog in Supabase)
  const seedMovies = [
    {
      slug: 'banadir-nights',
      category_id: movCatMap.get('drama'),
      title: 'Banadir Nights',
      description:
        'A sweeping coastal drama following a young maritime engineer returning to Mogadishu to rebuild his family shipyard.',
      poster_url: '/images/poster-mogadishu.jpg',
      backdrop_url: '/images/poster-horizon.jpg',
      trailer_url: SAMPLE_MEDIA.forBiggerBlazes,
      genres: ['Drama', 'Adventure'],
      release_year: 2026,
      duration_minutes: 118,
      rating: 4.8,
      language: 'Somali / English',
      subtitles: ['English', 'Somali', 'Arabic'],
      access_tier: 'FREE',
      free_online_allowed: true,
      free_offline_download_allowed: true,
      premium_online_allowed: true,
      premium_offline_download_allowed: true,
      download_expiration_days: 30,
      available_territories: ['Global'],
      drm_protected: false,
      is_published: true,
      uploaded_by: adminId,
      views_count: 4280,
      downloads_count: 912,
      ...(moviesHasStreamUrl ? { stream_url: SAMPLE_MEDIA.bigBuckBunny, file_size_mb: 320, age_rating: 'PG-13' } : {}),
    },
    {
      slug: 'sands-of-hargeisa',
      category_id: movCatMap.get('documentary'),
      title: 'Sands of Hargeisa',
      description:
        'An intimate documentary capturing artists, poets, and football academies shaping modern culture across the Horn of Africa.',
      poster_url: '/images/poster-desert.jpg',
      backdrop_url: '/images/poster-desert.jpg',
      trailer_url: SAMPLE_MEDIA.forBiggerEscapes,
      genres: ['Documentary'],
      release_year: 2025,
      duration_minutes: 92,
      rating: 4.7,
      language: 'Somali / English',
      subtitles: ['English', 'Somali'],
      access_tier: 'FREE',
      free_online_allowed: true,
      free_offline_download_allowed: true,
      premium_online_allowed: true,
      premium_offline_download_allowed: true,
      download_expiration_days: 30,
      available_territories: ['Global'],
      drm_protected: false,
      is_published: true,
      uploaded_by: adminId,
      views_count: 3110,
      downloads_count: 685,
      ...(moviesHasStreamUrl ? { stream_url: SAMPLE_MEDIA.sintel, file_size_mb: 245, age_rating: 'G' } : {}),
    },
    {
      slug: 'indian-ocean-horizon',
      category_id: movCatMap.get('action'),
      title: 'Indian Ocean Horizon',
      description:
        'High-stakes maritime rescue thriller filmed along the Indian Ocean coast featuring cutting-edge sound design.',
      poster_url: '/images/poster-horizon.jpg',
      backdrop_url: '/images/poster-horizon.jpg',
      trailer_url: SAMPLE_MEDIA.forBiggerBlazes,
      genres: ['Action', 'Thriller'],
      release_year: 2026,
      duration_minutes: 134,
      rating: 4.9,
      language: 'English / Somali',
      subtitles: ['English', 'Somali'],
      access_tier: 'PREMIUM',
      free_online_allowed: false,
      free_offline_download_allowed: false,
      premium_online_allowed: true,
      premium_offline_download_allowed: true,
      download_expiration_days: 14,
      available_territories: ['Global'],
      drm_protected: true,
      is_published: true,
      uploaded_by: adminId,
      views_count: 7840,
      downloads_count: 1420,
      ...(moviesHasStreamUrl ? { stream_url: SAMPLE_MEDIA.forBiggerBlazes, file_size_mb: 580, age_rating: 'PG-13' } : {}),
    },
    {
      slug: 'golden-boot-dreams',
      category_id: movCatMap.get('adventure'),
      title: 'Golden Boot Dreams',
      description:
        'Follow an underdog youth football squad from Banadir Stadium all the way to the East African championship final.',
      poster_url: '/images/poster-stadium.jpg',
      backdrop_url: '/images/poster-stadium.jpg',
      trailer_url: SAMPLE_MEDIA.forBiggerEscapes,
      genres: ['Adventure', 'Drama'],
      release_year: 2025,
      duration_minutes: 106,
      rating: 4.6,
      language: 'Somali',
      subtitles: ['English', 'Somali'],
      access_tier: 'FREE',
      free_online_allowed: true,
      free_offline_download_allowed: true,
      premium_online_allowed: true,
      premium_offline_download_allowed: true,
      download_expiration_days: 30,
      available_territories: ['Global'],
      drm_protected: false,
      is_published: true,
      uploaded_by: adminId,
      views_count: 2590,
      downloads_count: 540,
      ...(moviesHasStreamUrl ? { stream_url: SAMPLE_MEDIA.forBiggerEscapes, file_size_mb: 290, age_rating: 'PG' } : {}),
    },
  ];

  let movieCount = 0;
  for (const m of seedMovies) {
    const { data: existing } = await sb.from('movies').select('id').eq('slug', m.slug).maybeSingle();
    if (!existing) {
      const { error } = await sb.from('movies').insert(m);
      if (error) throw new Error(`Movie insert ${m.slug}: ${error.message}`);
    }
    movieCount += 1;
  }
  console.log(`Seeded ${movieCount} movies.`);

  // 6. Seed Series + Seasons + Episodes
  const { data: existingSeries } = await sb
    .from('series')
    .select('id')
    .eq('slug', 'mogadishu-fc-chronicles')
    .maybeSingle();

  let seriesId = existingSeries?.id;
  if (!seriesId) {
    const { data: sIns, error: sErr } = await sb
      .from('series')
      .insert({
        slug: 'mogadishu-fc-chronicles',
        title: 'Mogadishu FC Chronicles',
        description:
          'All-access docuseries inside the dressing room of East Africa’s most passionate football club across a dramatic title chase.',
        poster_url: '/images/poster-stadium.jpg',
        backdrop_url: '/images/poster-stadium.jpg',
        genres: ['Documentary', 'Drama'],
        release_year: 2026,
        rating: 4.9,
        access_tier: 'FREE',
        is_published: true,
      })
      .select('id')
      .single();
    if (sErr) throw sErr;
    seriesId = sIns.id;

    const { data: snIns, error: snErr } = await sb
      .from('seasons')
      .insert({ series_id: seriesId, season_number: 1, title: 'Season 1: Kickoff', release_year: 2026 })
      .select('id')
      .single();
    if (snErr) throw snErr;

    const episodesHasStream = await hasColumn('episodes', 'stream_url');
    const eps = [
      {
        series_id: seriesId,
        season_id: snIns.id,
        episode_number: 1,
        title: 'Opening Whistle',
        description: 'Pre-season training begins under floodlights as new signings arrive.',
        duration_minutes: 44,
        thumbnail_url: '/images/poster-stadium.jpg',
        is_published: true,
        ...(episodesHasStream ? { stream_url: SAMPLE_MEDIA.bigBuckBunny } : {}),
      },
      {
        series_id: seriesId,
        season_id: snIns.id,
        episode_number: 2,
        title: 'Derby Night',
        description: 'Tensions rise ahead of the biggest fixture of the autumn calendar.',
        duration_minutes: 48,
        thumbnail_url: '/images/poster-horizon.jpg',
        is_published: true,
        ...(episodesHasStream ? { stream_url: SAMPLE_MEDIA.forBiggerBlazes } : {}),
      },
    ];
    const { error: epErr } = await sb.from('episodes').insert(eps);
    if (epErr) throw epErr;
  }
  console.log('Seeded series, seasons, and episodes.');

  // 7. Seed Sports Matches (clearly flagged in stats_json as schedule fixtures)
  const { count: matchCount } = await sb
    .from('sports_matches')
    .select('id', { count: 'exact', head: true });
  if (!matchCount) {
    const { error: mErr } = await sb.from('sports_matches').insert([
      {
        sport: 'Football',
        competition: 'SomStream Premier Showcase',
        venue: 'Mogadishu National Stadium',
        status: 'UPCOMING',
        kickoff_at: new Date(Date.now() + 3600_000 * 3).toISOString(),
        minute_or_time: '20:00 EAT',
        home_team_name: 'Banadir Stars FC',
        home_team_short: 'BAN',
        away_team_name: 'Hargeisa United',
        away_team_short: 'HAR',
        home_score: null,
        away_score: null,
        has_licensed_video_broadcast: true,
        licensed_channel_id: channelMap.get('somsport-hd-1') ?? null,
        stats_json: { isMockScheduleData: true, homeColor: '#7C3AED', awayColor: '#2563EB' },
      },
      {
        sport: 'Football',
        competition: 'East Africa Cup',
        venue: 'Kasarani Arena',
        status: 'UPCOMING',
        kickoff_at: new Date(Date.now() + 3600_000 * 6).toISOString(),
        minute_or_time: '23:00 EAT',
        home_team_name: 'Nairobi Athletic',
        home_team_short: 'NAI',
        away_team_name: 'Djibouti Port FC',
        away_team_short: 'DJI',
        home_score: null,
        away_score: null,
        has_licensed_video_broadcast: true,
        licensed_channel_id: channelMap.get('horn-sports-2') ?? null,
        stats_json: { isMockScheduleData: true, homeColor: '#10B981', awayColor: '#F59E0B' },
      },
    ]);
    if (mErr) throw mErr;
  }

  // 8. Seed global welcome notification if none exist
  const { count: notifCount } = await sb
    .from('notifications')
    .select('id', { count: 'exact', head: true });
  if (!notifCount) {
    await sb.from('notifications').insert([
      {
        profile_id: null,
        category: 'free_movie',
        title: 'New FREE Movies Available Offline',
        body: 'Watch Banadir Nights and Sands of Hargeisa free with offline download support.',
        target_route: '/free-movies',
        is_read: false,
      },
      {
        profile_id: null,
        category: 'system',
        title: 'Welcome to SomStream',
        body: 'Live TV, movies, series, and sports are now synced directly from Supabase.',
        target_route: '/(tabs)',
        is_read: false,
      },
    ]);
  }

  console.log('DONE: Live Supabase database seeded successfully!');
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
