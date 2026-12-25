import {
  createCipheriv,
  createHash,
  createHmac,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from 'crypto';

const IS_PROD = process.env.NODE_ENV === 'production';

function resolveSecret(envKey: string, devFallback: string): string {
  const val = process.env[envKey];
  if (val && val.length >= 16) return val;
  if (IS_PROD) {
    throw new Error(
      `FATAL SECURITY CONFIG: Environment variable ${envKey} must be set (>= 16 chars) in production.`
    );
  }
  return devFallback;
}

const JWT_SECRET = resolveSecret(
  'JWT_SECRET',
  'somstream-dev-jwt-secret-change-in-production'
);
const PLAYBACK_SECRET = resolveSecret(
  'PLAYBACK_SIGNING_SECRET',
  'somstream-dev-playback-hmac-secret'
);
const PROVIDER_VAULT_KEY = resolveSecret(
  'PROVIDER_VAULT_SECRET',
  'somstream-dev-provider-vault-key-32b'
);

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(password, salt, 32).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const derived = scryptSync(password, salt, 32);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return timingSafeEqual(derived, keyBuf);
}

export function sha256Hex(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

export function generateOpaqueToken(bytes = 32): string {
  return randomBytes(bytes).toString('hex');
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(input: string): string {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64').toString('utf8');
}

export interface JwtPayload {
  sub: string;
  email: string;
  role: string;
  sid?: string;
  iat: number;
  exp: number;
}

export function signJwt(
  payload: Omit<JwtPayload, 'iat' | 'exp'>,
  expiresInSeconds = 60 * 60 * 2 // 2 hours access token TTL; pair with refresh token
): string {
  const now = Math.floor(Date.now() / 1000);
  const fullPayload: JwtPayload = {
    ...payload,
    iat: now,
    exp: now + expiresInSeconds,
  };
  const headerB64 = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payloadB64 = base64UrlEncode(JSON.stringify(fullPayload));
  const data = `${headerB64}.${payloadB64}`;
  const sig = base64UrlEncode(
    createHmac('sha256', JWT_SECRET).update(data).digest()
  );
  return `${data}.${sig}`;
}

export function verifyJwt(token: string): JwtPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [headerB64, payloadB64, sigB64] = parts;
    const expected = base64UrlEncode(
      createHmac('sha256', JWT_SECRET)
        .update(`${headerB64}.${payloadB64}`)
        .digest()
    );
    const sigBuf = Buffer.from(sigB64);
    const expBuf = Buffer.from(expected);
    if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    const decoded = JSON.parse(base64UrlDecode(payloadB64)) as JwtPayload;
    if (!decoded.exp || decoded.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export function signWebhookHmac(rawBody: string, secret: string): string {
  return createHmac('sha256', secret).update(rawBody).digest('hex');
}

export function verifyWebhookHmac(
  rawBody: string,
  providedSignature: string | undefined,
  secret: string
): boolean {
  if (!providedSignature || !secret) return false;
  const expected = signWebhookHmac(rawBody, secret);
  const providedClean = providedSignature.replace(/^sha256=/i, '').trim();
  const a = Buffer.from(providedClean, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function createSignedMediaUrl(params: {
  baseUrl: string;
  resourcePath: string;
  userId: string;
  mode: 'stream' | 'offline_download' | 'upload';
  ttlSeconds: number;
}): { signedUrl: string; signatureHash: string; expiresAt: string } {
  const expUnix = Math.floor(Date.now() / 1000) + params.ttlSeconds;
  const nonce = randomBytes(8).toString('hex');
  const message = `${params.resourcePath}|${params.userId}|${params.mode}|${expUnix}|${nonce}`;
  const signature = createHmac('sha256', PLAYBACK_SECRET)
    .update(message)
    .digest('hex');

  const cleanBase = params.baseUrl.replace(/\/+$/, '');
  const cleanPath = params.resourcePath.replace(/^\/+/, '');
  const signedUrl = `${cleanBase}/${cleanPath}?mode=${params.mode}&uid=${encodeURIComponent(
    params.userId
  )}&exp=${expUnix}&nonce=${nonce}&sig=${signature}`;

  return {
    signedUrl,
    signatureHash: createHmac('sha256', PLAYBACK_SECRET)
      .update(signature)
      .digest('hex')
      .slice(0, 32),
    expiresAt: new Date(expUnix * 1000).toISOString(),
  };
}

export function encryptProviderCredential(plainSecret: string): {
  ciphertext: string;
  maskedHint: string;
} {
  const key = scryptSync(PROVIDER_VAULT_KEY, 'somstream-provider-salt', 32);
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([
    cipher.update(plainSecret, 'utf8'),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  const tail = plainSecret.trim().slice(-4) || '0000';
  return {
    ciphertext: `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`,
    maskedHint: `vault_••••••${tail}`,
  };
}

/**
 * Strips path traversal sequences and generates safe deterministic storage filenames.
 */
export function sanitizeSafeFilename(originalName: string): {
  safeName: string;
  extension: string;
  hadTraversalAttempt: boolean;
} {
  const hadTraversalAttempt =
    originalName.includes('..') ||
    originalName.includes('/') ||
    originalName.includes('\\') ||
    originalName.includes('\0');

  const baseOnly = originalName
    .replace(/\\/g, '/')
    .split('/')
    .pop() ?? 'asset.mp4';
  const parts = baseOnly.split('.');
  const extension = (parts.length > 1 ? parts.pop() : '')?.toLowerCase().replace(/[^a-z0-9]/g, '') ?? '';
  const stem = parts
    .join('_')
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '_')
    .slice(0, 64);

  return {
    safeName: `${stem || 'media'}_${randomBytes(4).toString('hex')}${extension ? `.${extension}` : ''}`,
    extension,
    hadTraversalAttempt,
  };
}

/**
 * Validates optional hex magic-byte header signatures for video/image uploads.
 */
export function verifyFileHeaderHex(
  extension: string,
  headerHex?: string
): { valid: boolean; reason?: string } {
  if (!headerHex) return { valid: true };
  const clean = headerHex.replace(/\s+/g, '').toLowerCase();
  if (extension === 'mp4' || extension === 'mov') {
    // ISO Base Media File Format contains 'ftyp' (66747970) at byte offset 4
    if (!clean.includes('66747970')) {
      return { valid: false, reason: 'File header does not match MP4/MOV ISO-BMFF magic signature (ftyp).' };
    }
  } else if (extension === 'mkv' || extension === 'webm') {
    // EBML header starts with 1a45dfa3
    if (!clean.startsWith('1a45dfa3')) {
      return { valid: false, reason: 'File header does not match MKV/WEBM EBML signature.' };
    }
  }
  return { valid: true };
}
