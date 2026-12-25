/**
 * SomStream Web Admin -> NestJS Backend API Client
 */
export const API_BASE =
  process.env.NEXT_PUBLIC_SOMSTREAM_API_URL ?? 'http://127.0.0.1:4000';

let cachedAdminToken: string | null = null;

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
