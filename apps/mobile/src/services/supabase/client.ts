/**
 * Supabase Integration Preparation (Phase 1 Stub)
 *
 * Security rule: Only public anon key and project URL belong in mobile env vars
 * (`EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`).
 * Never store service_role keys, admin secrets, or channel provider secrets here.
 */

export interface SupabaseEnvConfig {
  url: string | null;
  anonKey: string | null;
  isConfigured: boolean;
}

export function getSupabaseConfig(): SupabaseEnvConfig {
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? null;
  const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? null;
  return {
    url,
    anonKey,
    isConfigured: Boolean(url && anonKey),
  };
}

export interface SupabaseSessionStub {
  accessToken: string;
  refreshToken: string;
  userId: string;
  expiresAt: number;
}
