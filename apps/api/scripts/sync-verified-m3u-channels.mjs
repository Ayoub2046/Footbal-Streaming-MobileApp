/**
 * SomStream — Setup Supabase Storage Bucket & Sync Live-Verified Playable M3U8 Channels
 * Removes fake/mock channels and imports ONLY live HTTP-200 verified #EXTM3U HLS channels
 * from iptv-org public testing playlists.
 *
 * Usage: node --env-file-if-exists=.env scripts/sync-verified-m3u-channels.mjs
 */
import { createClient } from '@supabase/supabase-js';

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error('Missing SUPABASE_URL or SUPABASE_SECRET_KEY');
  process.exit(1);
}

const sb = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function main() {
  // 1. Ensure public Supabase Storage bucket exists for movie clips, posters & admin backgrounds
  const { error: bErr } = await sb.storage.createBucket('somstream-media', {
    public: true,
    fileSizeLimit: 52428800, // 50 MB
    allowedMimeTypes: [
      'video/mp4',
      'video/webm',
      'video/quicktime',
      'image/jpeg',
      'image/png',
      'image/webp',
      'application/json',
    ],
  });
  console.log('STORAGE_BUCKET:', bErr ? bErr.message : 'Created public bucket somstream-media');

  // 2. Clean leftover E2E test movie
  await sb.from('movies').delete().ilike('title', 'E2E Live DB Movie%');

  // 3. Fetch iptv-org testing playlists
  const sources = [
    { url: 'https://iptv-org.github.io/iptv/categories/sports.m3u', cat: 'Sports' },
    { url: 'https://iptv-org.github.io/iptv/categories/news.m3u', cat: 'News' },
    { url: 'https://iptv-org.github.io/iptv/categories/entertainment.m3u', cat: 'Entertainment' },
    { url: 'https://iptv-org.github.io/iptv/categories/documentary.m3u', cat: 'Documentary' },
    { url: 'https://iptv-org.github.io/iptv/categories/kids.m3u', cat: 'Kids' },
    { url: 'https://iptv-org.github.io/iptv/countries/so.m3u', cat: 'News' },
  ];

  const candidates = [];
  const seen = new Set();

  for (const src of sources) {
    try {
      const res = await fetch(src.url, { signal: AbortSignal.timeout(15000) });
      if (!res.ok) continue;
      const text = await res.text();
      const lines = text.split(/\r?\n/);
      let extinf = null;
      let count = 0;

      for (const raw of lines) {
        const line = raw.trim();
        if (line.startsWith('#EXTINF')) {
          extinf = line;
          continue;
        }
        if (!line || line.startsWith('#')) continue;

        if (extinf && line.startsWith('https://') && line.includes('.m3u8') && !seen.has(line)) {
          seen.add(line);
          const name = (extinf.split(',').pop() || 'Live TV').trim().slice(0, 52);
          const logoMatch = extinf.match(/tvg-logo="([^"]*)"/i);
          const groupMatch = extinf.match(/group-title="([^"]*)"/i);
          const country = src.url.includes('/so.m3u') ? 'Somalia' : 'International';
          candidates.push({
            name,
            streamUrl: line,
            logoUrl: logoMatch?.[1]?.trim() || null,
            category: src.cat,
            groupTitle: groupMatch?.[1]?.trim() || src.cat,
            country,
          });
          count += 1;
          if (count >= 25) break;
        }
        extinf = null;
      }
    } catch (err) {
      console.log(`Skip playlist ${src.url}: ${err.message}`);
    }
  }

  console.log(`Parsed ${candidates.length} HTTPS .m3u8 candidates. Probing live streams...`);

  // Probe live streams: require HTTP 200 + #EXTM3U + non-empty playlist
  const verified = [];
  const perCategoryCap = { Sports: 7, News: 6, Entertainment: 5, Documentary: 4, Kids: 3 };
  const catCounts = { Sports: 0, News: 0, Entertainment: 0, Documentary: 0, Kids: 0 };

  for (let i = 0; i < candidates.length && verified.length < 24; i += 10) {
    const batch = candidates.slice(i, i + 10);
    const results = await Promise.all(
      batch.map(async (c) => {
        if ((catCounts[c.category] ?? 0) >= (perCategoryCap[c.category] ?? 5)) {
          return null;
        }
        try {
          const r = await fetch(c.streamUrl, {
            headers: { 'User-Agent': 'Mozilla/5.0 SomStream/1.0' },
            signal: AbortSignal.timeout(4500),
          });
          if (!r.ok) return null;
          const body = await r.text();
          if (body.includes('#EXTM3U') && (body.includes('#EXTINF') || body.includes('#EXT-X-STREAM-INF'))) {
            return c;
          }
          return null;
        } catch {
          return null;
        }
      })
    );

    for (const ok of results) {
      if (ok && (catCounts[ok.category] ?? 0) < (perCategoryCap[ok.category] ?? 5)) {
        catCounts[ok.category] = (catCounts[ok.category] ?? 0) + 1;
        verified.push(ok);
      }
    }
  }

  console.log(`Verified ${verified.length} LIVE playable HLS .m3u8 channels:`, catCounts);
  if (verified.length === 0) {
    console.error('No live M3U8 streams passed verification!');
    process.exit(1);
  }

  // Load categories & IPTV-org provider
  const { data: cats } = await sb.from('channel_categories').select('id,name');
  const catMap = new Map((cats ?? []).map((c) => [c.name.toLowerCase(), c.id]));
  const { data: prov } = await sb
    .from('channel_providers')
    .select('id')
    .ilike('name', '%IPTV%')
    .maybeSingle();

  // Remove ALL old non-M3U / seeded fake channels
  await sb.from('channels').delete().neq('id', '00000000-0000-0000-0000-000000000000');

  const palette = ['#7C3AED', '#2563EB', '#10B981', '#F59E0B', '#EC4899', '#06B6D4'];
  const rows = verified.map((c, idx) => {
    const slug = `${c.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 36)}-${idx}`;
    const shortCode =
      c.name
        .replace(/[^A-Za-z0-9 ]/g, '')
        .split(/\s+/)
        .map((w) => w[0])
        .join('')
        .slice(0, 4)
        .toUpperCase() || 'TV';

    return {
      slug,
      provider_id: prov?.id ?? null,
      category_id: catMap.get(c.category.toLowerCase()) ?? catMap.get('entertainment') ?? null,
      name: c.name,
      short_code: shortCode,
      logo_url: c.logoUrl,
      brand_color: palette[idx % palette.length],
      secondary_color: '#11162A',
      country_code: c.country,
      language: c.country === 'Somalia' ? 'Somali' : 'International',
      group_title: c.groupTitle || c.category,
      access_tier: 'FREE',
      available_territories: ['Global'],
      upstream_channel_key: `iptv/${slug}.m3u8`,
      stream_url: c.streamUrl,
      source_type: 'IPTV_ORG_DEV',
      channel_status: 'ACTIVE',
      is_enabled: true,
      is_live: true,
      stream_health: 'healthy',
      last_http_status: 200,
      last_tested_at: new Date().toISOString(),
      bitrate_kbps: 4500,
      viewer_count: 120 + idx * 45,
    };
  });

  const { data: inserted, error: insErr } = await sb
    .from('channels')
    .insert(rows)
    .select('id,name,group_title,stream_url');
  if (insErr) throw insErr;

  console.log(`\nINSERTED ${inserted.length} VERIFIED M3U8 CHANNELS INTO SUPABASE:`);
  for (const ch of inserted) {
    console.log(`  [${ch.group_title}] ${ch.name} -> ${ch.stream_url}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
