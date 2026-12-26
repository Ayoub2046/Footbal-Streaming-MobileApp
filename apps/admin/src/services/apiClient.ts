/**
 * SomStream Web Admin -> NestJS Backend API Client
 */
export const API_BASE =
  process.env.NEXT_PUBLIC_SOMSTREAM_API_URL ?? 'http://127.0.0.1:4000';

let cachedAdminToken: string | null = null;

export interface AppBrandingConfig {
  welcomeBackgroundUrl: string;
  homeBackgroundUrl: string;
  heroTitle: string;
  heroSubtitle: string;
  updatedAt: string;
}

export async function ensureAdminToken(
  email = 'ayoubadamupdy@gmail.com',
  password = '12345678'
): Promise<string> {
  if (cachedAdminToken) return cachedAdminToken;

  const res = await fetch(`${API_BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, deviceName: 'SomStream Web Admin' }),
  });

  if (!res.ok) {
    throw new Error(`Admin API login failed (HTTP ${res.status})`);
  }

  const data = (await res.json()) as { accessToken: string };
  cachedAdminToken = data.accessToken;
  return cachedAdminToken;
}

export function clearAdminToken() {
  cachedAdminToken = null;
}

export async function adminApiFetch<T>(
  path: string,
  options?: { method?: string; token?: string; body?: unknown; requireAuth?: boolean }
): Promise<T> {
  const token =
    options?.token ?? (options?.requireAuth !== false ? await ensureAdminToken() : undefined);

  const res = await fetch(`${API_BASE}${path}`, {
    method: options?.method ?? 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`API ${res.status}: ${errText}`);
  }

  return (await res.json()) as T;
}

/**
 * Uploads a real video clip or image file directly to Supabase Storage (`somstream-media`)
 * through the authenticated NestJS `/api/admin/storage/upload` binary endpoint.
 */
export async function adminUploadMediaFile(
  file: File,
  folder: 'movies' | 'posters' | 'branding'
): Promise<{ publicUrl: string; storagePath: string; sizeBytes: number; contentType: string }> {
  const token = await ensureAdminToken();
  const contentType = file.type || (folder === 'movies' ? 'video/mp4' : 'image/jpeg');
  const url = `${API_BASE}/api/admin/storage/upload?folder=${encodeURIComponent(folder)}&fileName=${encodeURIComponent(file.name)}`;

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': contentType,
      Authorization: `Bearer ${token}`,
    },
    body: file,
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Storage upload failed (HTTP ${res.status}): ${errText}`);
  }

  return (await res.json()) as {
    publicUrl: string;
    storagePath: string;
    sizeBytes: number;
    contentType: string;
  };
}

export async function fetchAdminAppBranding(): Promise<AppBrandingConfig> {
  return adminApiFetch<AppBrandingConfig>('/api/app-config', { requireAuth: false });
}

export async function updateAdminAppBranding(
  patch: Partial<Pick<AppBrandingConfig, 'welcomeBackgroundUrl' | 'homeBackgroundUrl' | 'heroTitle' | 'heroSubtitle'>>
): Promise<AppBrandingConfig> {
  return adminApiFetch<AppBrandingConfig>('/api/admin/app-config', {
    method: 'PATCH',
    body: patch,
  });
}
