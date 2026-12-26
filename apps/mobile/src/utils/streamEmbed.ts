export type ExternalStreamKind = 'youtube' | 'facebook' | 'native';

export interface ParsedStreamSource {
  kind: ExternalStreamKind;
  originalUrl: string;
  embedUrl: string;
  label: string;
}

/**
 * Extracts a YouTube video/live ID from watch, live, shorts, embed, or youtu.be URLs.
 */
export function extractYouTubeVideoId(rawUrl: string): string | null {
  try {
    const u = new URL(rawUrl.trim());
    const host = u.hostname.replace(/^www\./, '').toLowerCase();

    if (host === 'youtu.be') {
      const id = u.pathname.replace(/^\/+/, '').split('/')[0];
      return id && id.length >= 6 ? id : null;
    }

    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com') {
      const vParam = u.searchParams.get('v');
      if (vParam && vParam.length >= 6) return vParam;

      const parts = u.pathname.replace(/^\/+/, '').split('/');
      if (
        (parts[0] === 'live' || parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'v') &&
        parts[1] &&
        parts[1].length >= 6
      ) {
        return parts[1];
      }
    }
  } catch {
    return null;
  }
  return null;
}

export function isFacebookVideoUrl(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl.trim());
    const host = u.hostname.replace(/^www\./, '').toLowerCase();
    return (
      host === 'fb.watch' ||
      host === 'facebook.com' ||
      host === 'm.facebook.com' ||
      host === 'web.facebook.com' ||
      host === 'fb.com'
    );
  } catch {
    return false;
  }
}

export function parseExternalLiveUrl(rawUrl?: string | null): ParsedStreamSource {
  const clean = (rawUrl ?? '').trim();
  if (!clean) {
    return { kind: 'native', originalUrl: '', embedUrl: '', label: 'HLS / Direct' };
  }

  const ytId = extractYouTubeVideoId(clean);
  if (ytId) {
    return {
      kind: 'youtube',
      originalUrl: clean,
      embedUrl: `https://www.youtube.com/embed/${encodeURIComponent(ytId)}?autoplay=1&playsinline=1&rel=0&modestbranding=1`,
      label: 'YouTube Live',
    };
  }

  if (isFacebookVideoUrl(clean)) {
    return {
      kind: 'facebook',
      originalUrl: clean,
      embedUrl: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(clean)}&show_text=false&autoplay=true&allowfullscreen=true`,
      label: 'Facebook Live',
    };
  }

  return {
    kind: 'native',
    originalUrl: clean,
    embedUrl: clean,
    label: clean.toLowerCase().includes('.m3u8') ? 'HLS Live' : 'Direct Video',
  };
}
