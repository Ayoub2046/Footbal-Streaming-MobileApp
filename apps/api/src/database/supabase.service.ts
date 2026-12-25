import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { createPublicKey, KeyObject, verify as cryptoVerify } from 'crypto';

export interface SupabaseJwtClaims {
  sub: string;
  email?: string;
  phone?: string;
  role?: string;
  aud?: string | string[];
  iss?: string;
  exp: number;
  iat?: number;
  session_id?: string;
  user_metadata?: Record<string, unknown>;
}

interface JwkKey {
  kid?: string;
  kty: string;
  crv?: string;
  alg?: string;
  x?: string;
  y?: string;
  n?: string;
  e?: string;
}

export interface SchemaCapabilities {
  profilesHasPhone: boolean;
  moviesHasStreamUrl: boolean;
  episodesHasStreamUrl: boolean;
  channelsHasLicenseType: boolean;
  hasOtpTable: boolean;
  hasSmsLogsTable: boolean;
  hasPlaylistsTable: boolean;
  hasUserPreferencesTable: boolean;
  hasUserReportsTable: boolean;
}

/**
 * Server-side Supabase PostgreSQL & Auth service.
 * - Uses SUPABASE_SECRET_KEY (or legacy SUPABASE_SERVICE_ROLE_KEY) exclusively on the server.
 * - Uses SUPABASE_PUBLISHABLE_KEY for user signInWithPassword / refreshSession.
 * - Verifies Supabase Auth JWTs locally using ES256 JWKS (SUPABASE_JWKS_URL) with key-rotation refresh.
 * NEVER import or replicate secret-key code in apps/mobile or apps/admin.
 */
@Injectable()
export class SupabaseService implements OnModuleInit {
  private readonly logger = new Logger(SupabaseService.name);
  private adminClient: SupabaseClient | null = null;
  private authClient: SupabaseClient | null = null;
  private jwksCache = new Map<string, { key: KeyObject; alg: string }>();
  private jwksLastFetchedMs = 0;

  readonly capabilities: SchemaCapabilities = {
    profilesHasPhone: false,
    moviesHasStreamUrl: false,
    episodesHasStreamUrl: false,
    channelsHasLicenseType: false,
    hasOtpTable: false,
    hasSmsLogsTable: false,
    hasPlaylistsTable: false,
    hasUserPreferencesTable: false,
    hasUserReportsTable: false,
  };

  async onModuleInit() {
    const url = process.env.SUPABASE_URL?.trim();
    const secretKey =
      process.env.SUPABASE_SECRET_KEY?.trim() ||
      process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
    const publishableKey =
      process.env.SUPABASE_PUBLISHABLE_KEY?.trim() ||
      process.env.SUPABASE_ANON_KEY?.trim() ||
      secretKey;

    if (url && secretKey) {
      this.adminClient = createClient(url, secretKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      this.authClient = createClient(url, publishableKey!, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      this.logger.log(`Supabase PostgreSQL server client initialized (${url}).`);

      await this.detectSchemaCapabilities();
      await this.refreshJwks().catch((err) =>
        this.logger.warn(`Initial JWKS prefetch deferred: ${String(err)}`)
      );
    } else {
      this.logger.warn(
        'SUPABASE_URL / SUPABASE_SECRET_KEY not configured — running in fallback mode.'
      );
    }
  }

  private async hasColumn(table: string, col: string): Promise<boolean> {
    if (!this.adminClient) return false;
    const { error } = await this.adminClient.from(table).select(col).limit(1);
    return !error;
  }

  private async hasTable(table: string): Promise<boolean> {
    if (!this.adminClient) return false;
    const { error } = await this.adminClient.from(table).select('*').limit(1);
    return !error;
  }

  async detectSchemaCapabilities(): Promise<SchemaCapabilities> {
    if (!this.adminClient) return this.capabilities;
    const [
      profilesHasPhone,
      moviesHasStreamUrl,
      episodesHasStreamUrl,
      channelsHasLicenseType,
      hasOtpTable,
      hasSmsLogsTable,
      hasPlaylistsTable,
      hasUserPreferencesTable,
      hasUserReportsTable,
    ] = await Promise.all([
      this.hasColumn('profiles', 'phone_number'),
      this.hasColumn('movies', 'stream_url'),
      this.hasColumn('episodes', 'stream_url'),
      this.hasColumn('channels', 'license_type'),
      this.hasTable('otp_verification_logs'),
      this.hasTable('sms_delivery_logs'),
      this.hasTable('channel_playlists'),
      this.hasTable('user_preferences'),
      this.hasTable('user_reports'),
    ]);

    Object.assign(this.capabilities, {
      profilesHasPhone,
      moviesHasStreamUrl,
      episodesHasStreamUrl,
      channelsHasLicenseType,
      hasOtpTable,
      hasSmsLogsTable,
      hasPlaylistsTable,
      hasUserPreferencesTable,
      hasUserReportsTable,
    });

    this.logger.log(`Supabase schema capabilities: ${JSON.stringify(this.capabilities)}`);
    return this.capabilities;
  }

  isConfigured(): boolean {
    return this.adminClient !== null;
  }

  getClient(): SupabaseClient | null {
    return this.adminClient;
  }

  getRequiredClient(): SupabaseClient {
    if (!this.adminClient) {
      throw new Error('Supabase server client is not configured.');
    }
    return this.adminClient;
  }

  /**
   * Returns a publishable-key Supabase client for user-facing auth calls
   * (signInWithPassword, refreshSession) without mutating admin client session state.
   */
  createEphemeralAuthClient(): SupabaseClient {
    const url = process.env.SUPABASE_URL?.trim();
    const pub =
      process.env.SUPABASE_PUBLISHABLE_KEY?.trim() ||
      process.env.SUPABASE_ANON_KEY?.trim() ||
      process.env.SUPABASE_SECRET_KEY?.trim() ||
      process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
    if (!url || !pub) {
      throw new Error('Supabase auth client configuration is missing.');
    }
    return createClient(url, pub, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }

  getAuthClient(): SupabaseClient | null {
    return this.authClient;
  }

  getJwksUrl(): string | null {
    const explicit = process.env.SUPABASE_JWKS_URL?.trim();
    if (explicit) return explicit;
    const url = process.env.SUPABASE_URL?.trim();
    return url ? `${url.replace(/\/+$/, '')}/auth/v1/.well-known/jwks.json` : null;
  }

  private async refreshJwks(): Promise<void> {
    const jwksUrl = this.getJwksUrl();
    if (!jwksUrl) return;
    const res = await fetch(jwksUrl, { signal: AbortSignal.timeout(6000) });
    if (!res.ok) {
      throw new Error(`JWKS fetch failed with HTTP ${res.status}`);
    }
    const body = (await res.json()) as { keys?: JwkKey[] };
    const nextMap = new Map<string, { key: KeyObject; alg: string }>();
    for (const jwk of body.keys ?? []) {
      const keyObj = createPublicKey({ key: jwk as any, format: 'jwk' });
      const kid = jwk.kid ?? 'default';
      nextMap.set(kid, { key: keyObj, alg: jwk.alg ?? 'ES256' });
    }
    if (nextMap.size > 0) {
      this.jwksCache = nextMap;
      this.jwksLastFetchedMs = Date.now();
    }
  }

  private base64UrlToBuffer(input: string): Buffer {
    const padded = input.replace(/-/g, '+').replace(/_/g, '/');
    const padLen = (4 - (padded.length % 4)) % 4;
    return Buffer.from(padded + '='.repeat(padLen), 'base64');
  }

  /**
   * Verifies a Supabase Auth JWT using the project's JWKS endpoint (ES256 / RS256).
   * Falls back to `supabase.auth.getUser(token)` if JWKS key lookup misses or network hiccups.
   */
  async verifySupabaseJwt(token: string): Promise<SupabaseJwtClaims | null> {
    try {
      const parts = token.split('.');
      if (parts.length !== 3) return null;
      const [headerB64, payloadB64, sigB64] = parts;
      const header = JSON.parse(this.base64UrlToBuffer(headerB64).toString('utf8')) as {
        alg?: string;
        kid?: string;
      };
      const payload = JSON.parse(
        this.base64UrlToBuffer(payloadB64).toString('utf8')
      ) as SupabaseJwtClaims;

      const nowSec = Math.floor(Date.now() / 1000);
      if (!payload.sub || !payload.exp || payload.exp <= nowSec) {
        return null;
      }

      const expectedIss = process.env.SUPABASE_URL
        ? `${process.env.SUPABASE_URL.replace(/\/+$/, '')}/auth/v1`
        : null;
      if (expectedIss && payload.iss && payload.iss !== expectedIss) {
        return null;
      }

      // Asymmetric JWKS verification (Supabase ES256 / RS256)
      if (header.alg === 'ES256' || header.alg === 'RS256') {
        const kid = header.kid ?? 'default';
        if (
          !this.jwksCache.has(kid) &&
          Date.now() - this.jwksLastFetchedMs > 10_000
        ) {
          await this.refreshJwks().catch(() => undefined);
        }
        const entry = this.jwksCache.get(kid) ?? this.jwksCache.values().next().value;
        if (entry) {
          const signingInput = Buffer.from(`${headerB64}.${payloadB64}`, 'utf8');
          const sigBuf = this.base64UrlToBuffer(sigB64);
          const verified =
            header.alg === 'ES256'
              ? cryptoVerify(
                  'sha256',
                  signingInput,
                  { key: entry.key, dsaEncoding: 'ieee-p1363' },
                  sigBuf
                )
              : cryptoVerify('sha256', signingInput, entry.key, sigBuf);
          if (verified) {
            return payload;
          }
          return null;
        }
      }

      // Fallback verification via Supabase Auth API
      if (this.adminClient) {
        const { data, error } = await this.adminClient.auth.getUser(token);
        if (!error && data?.user) {
          return {
            sub: data.user.id,
            email: data.user.email,
            phone: data.user.phone,
            exp: payload.exp,
            user_metadata: data.user.user_metadata,
          };
        }
      }
      return null;
    } catch {
      return null;
    }
  }
}
