import { BadRequestException, Injectable } from '@nestjs/common';
import { ChannelLifecycleStatus } from '../common/types';

export interface ParsedM3uEntry {
  name: string;
  streamUrl: string;
  country: string;
  category: 'Sports' | 'News' | 'Entertainment' | 'Kids' | 'Documentary';
  groupTitle: string;
  logoUrl?: string;
  language: string;
  tvgId?: string;
}

export interface M3uParseSummary {
  totalLines: number;
  validCount: number;
  duplicateCount: number;
  invalidUrlCount: number;
  entries: ParsedM3uEntry[];
}

export interface StreamValidationResult {
  streamUrl: string;
  channelStatus: ChannelLifecycleStatus;
  streamHealth: 'healthy' | 'degraded' | 'offline';
  httpStatus: number | null;
  contentType: string | null;
  isHlsManifest: boolean;
  latencyMs: number;
  error: string | null;
}

@Injectable()
export class IptvParserService {
  /**
   * Blocks non-HTTP(S) schemes and private/loopback/cloud-metadata IP ranges (SSRF protection).
   */
  isSafePublicStreamUrl(rawUrl: string): { safe: boolean; reason?: string } {
    try {
      const u = new URL(rawUrl.trim());
      if (u.protocol !== 'http:' && u.protocol !== 'https:') {
        return { safe: false, reason: `Unsupported protocol "${u.protocol}".` };
      }
      const host = u.hostname.toLowerCase();
      if (
        host === 'localhost' ||
        host === '127.0.0.1' ||
        host === '::1' ||
        host === '0.0.0.0' ||
        host.startsWith('169.254.') ||
        host.startsWith('10.') ||
        host.startsWith('192.168.') ||
        /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
        host.endsWith('.internal') ||
        host.endsWith('.local')
      ) {
        return { safe: false, reason: 'Private or loopback host blocked by SSRF policy.' };
      }
      return { safe: true };
    } catch {
      return { safe: false, reason: 'Malformed URL syntax.' };
    }
  }

  private mapGroupToCategory(
    groupTitle: string
  ): 'Sports' | 'News' | 'Entertainment' | 'Kids' | 'Documentary' {
    const g = groupTitle.toLowerCase();
    if (g.includes('sport') || g.includes('football') || g.includes('soccer')) return 'Sports';
    if (g.includes('news') || g.includes('business') || g.includes('weather')) return 'News';
    if (g.includes('kid') || g.includes('anim') || g.includes('family')) return 'Kids';
    if (g.includes('doc') || g.includes('science') || g.includes('nature') || g.includes('history')) {
      return 'Documentary';
    }
    return 'Entertainment';
  }

  private extractAttr(extinfLine: string, attrName: string): string {
    const regex = new RegExp(`${attrName}="([^"]*)"`, 'i');
    const match = extinfLine.match(regex);
    return match ? match[1].trim() : '';
  }

  parseM3u(rawText: string, maxEntries = 200): M3uParseSummary {
    const lines = rawText.split(/\r?\n/);
    const seenUrls = new Set<string>();
    const entries: ParsedM3uEntry[] = [];
    let duplicateCount = 0;
    let invalidUrlCount = 0;

    let currentExtinf: string | null = null;

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;

      if (line.startsWith('#EXTINF')) {
        currentExtinf = line;
        continue;
      }

      if (line.startsWith('#')) {
        continue;
      }

      if (currentExtinf) {
        const urlCheck = this.isSafePublicStreamUrl(line);
        if (!urlCheck.safe) {
          invalidUrlCount += 1;
          currentExtinf = null;
          continue;
        }

        const normalizedUrl = line.trim();
        if (seenUrls.has(normalizedUrl)) {
          duplicateCount += 1;
          currentExtinf = null;
          continue;
        }
        seenUrls.add(normalizedUrl);

        const commaIdx = currentExtinf.lastIndexOf(',');
        const name =
          commaIdx >= 0
            ? currentExtinf.slice(commaIdx + 1).trim() || 'Unnamed Channel'
            : 'Unnamed Channel';

        const groupTitle = this.extractAttr(currentExtinf, 'group-title') || 'General';
        const country =
          this.extractAttr(currentExtinf, 'tvg-country') ||
          this.extractAttr(currentExtinf, 'country') ||
          'International';
        const language =
          this.extractAttr(currentExtinf, 'tvg-language') ||
          this.extractAttr(currentExtinf, 'language') ||
          'International';
        const logoRaw = this.extractAttr(currentExtinf, 'tvg-logo');
        const logoUrl =
          logoRaw && this.isSafePublicStreamUrl(logoRaw).safe ? logoRaw : undefined;
        const tvgId = this.extractAttr(currentExtinf, 'tvg-id') || undefined;

        if (entries.length < maxEntries) {
          entries.push({
            name,
            streamUrl: normalizedUrl,
            country,
            category: this.mapGroupToCategory(groupTitle),
            groupTitle,
            logoUrl,
            language,
            tvgId,
          });
        }
        currentExtinf = null;
      }
    }

    return {
      totalLines: lines.length,
      validCount: entries.length,
      duplicateCount,
      invalidUrlCount,
      entries,
    };
  }

  async fetchAndParseRemotePlaylist(
    playlistUrl: string,
    filters?: { country?: string; language?: string; category?: string; limit?: number }
  ): Promise<M3uParseSummary & { sourceUrl: string; licensingNotice: string }> {
    const check = this.isSafePublicStreamUrl(playlistUrl);
    if (!check.safe) {
      throw new BadRequestException(`Invalid playlist URL: ${check.reason}`);
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12_000);
    let text = '';
    try {
      const res = await fetch(playlistUrl, {
        signal: controller.signal,
        headers: { 'User-Agent': 'SomStream-Admin-M3U-Importer/1.0' },
      });
      if (!res.ok) {
        throw new BadRequestException(`Failed to fetch playlist (HTTP ${res.status}).`);
      }
      text = await res.text();
    } catch (err) {
      if (err instanceof BadRequestException) throw err;
      throw new BadRequestException(
        `Unable to reach remote M3U playlist: ${err instanceof Error ? err.message : 'timeout'}`
      );
    } finally {
      clearTimeout(timer);
    }

    const parsed = this.parseM3u(text, 2500);
    const limit = Math.max(1, Math.min(200, filters?.limit ?? 40));

    const filteredEntries = parsed.entries
      .filter((entry) => {
        if (
          filters?.country &&
          !entry.country.toLowerCase().includes(filters.country.toLowerCase())
        ) {
          return false;
        }
        if (
          filters?.language &&
          !entry.language.toLowerCase().includes(filters.language.toLowerCase())
        ) {
          return false;
        }
        if (
          filters?.category &&
          entry.category.toLowerCase() !== filters.category.toLowerCase()
        ) {
          return false;
        }
        return true;
      })
      .slice(0, limit);

    return {
      ...parsed,
      validCount: filteredEntries.length,
      entries: filteredEntries,
      sourceUrl: playlistUrl,
      licensingNotice:
        'DEVELOPMENT/TESTING SOURCE ONLY: Public M3U playlists (such as IPTV-org) do not establish commercial broadcast rights. Review and license every production channel.',
    };
  }

  async validateStreamUrl(streamUrl: string): Promise<StreamValidationResult> {
    const start = Date.now();
    const safety = this.isSafePublicStreamUrl(streamUrl);
    if (!safety.safe) {
      return {
        streamUrl,
        channelStatus: 'BLOCKED',
        streamHealth: 'offline',
        httpStatus: null,
        contentType: null,
        isHlsManifest: false,
        latencyMs: Date.now() - start,
        error: safety.reason ?? 'Blocked URL',
      };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const res = await fetch(streamUrl, {
        method: 'GET',
        signal: controller.signal,
        headers: {
          'User-Agent': 'SomStream-StreamValidator/1.0',
          Range: 'bytes=0-4095',
        },
      });
      const latencyMs = Date.now() - start;
      const contentType = res.headers.get('content-type');

      if (!res.ok) {
        return {
          streamUrl,
          channelStatus: 'OFFLINE',
          streamHealth: 'offline',
          httpStatus: res.status,
          contentType,
          isHlsManifest: false,
          latencyMs,
          error: `Upstream returned HTTP ${res.status}`,
        };
      }

      const lowerCt = (contentType ?? '').toLowerCase();
      const lowerUrl = streamUrl.toLowerCase();
      let isHlsManifest = false;

      if (
        lowerUrl.includes('.m3u8') ||
        lowerCt.includes('mpegurl') ||
        lowerCt.includes('text/plain')
      ) {
        const snippet = (await res.text()).slice(0, 1024);
        isHlsManifest = snippet.includes('#EXTM3U');
        if (lowerUrl.includes('.m3u8') && !isHlsManifest) {
          return {
            streamUrl,
            channelStatus: 'NEEDS_REVIEW',
            streamHealth: 'degraded',
            httpStatus: res.status,
            contentType,
            isHlsManifest: false,
            latencyMs,
            error: 'URL returned HTTP 200 but body did not contain valid #EXTM3U HLS manifest.',
          };
        }
      } else {
        // Abort remaining body for binary video streams
        controller.abort();
      }

      const isVideoOrHls =
        isHlsManifest ||
        lowerCt.includes('video/') ||
        lowerCt.includes('mpegurl') ||
        lowerCt.includes('dash+xml') ||
        lowerCt.includes('octet-stream');

      return {
        streamUrl,
        channelStatus: isVideoOrHls ? 'ACTIVE' : 'NEEDS_REVIEW',
        streamHealth: isVideoOrHls ? (latencyMs > 1800 ? 'degraded' : 'healthy') : 'degraded',
        httpStatus: res.status,
        contentType,
        isHlsManifest,
        latencyMs,
        error: isVideoOrHls ? null : `Unexpected content-type "${contentType ?? 'unknown'}"`,
      };
    } catch (err) {
      return {
        streamUrl,
        channelStatus: 'OFFLINE',
        streamHealth: 'offline',
        httpStatus: null,
        contentType: null,
        isHlsManifest: false,
        latencyMs: Date.now() - start,
        error: err instanceof Error ? err.message : 'Stream probe failed or timed out.',
      };
    } finally {
      clearTimeout(timer);
    }
  }
}
