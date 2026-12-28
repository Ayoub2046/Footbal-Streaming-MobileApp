// SomStream Authenticated Profile Avatar Uploader (Supabase Edge Function)
// Deploy with: npx --yes supabase functions deploy upload-avatar --remote=lrwtahissaolbizahafj --no-verify-jwt --use-api --yes
// Verifies the caller's Supabase Auth JWT, validates image signature & size (<= 3MB),
// uploads to `somstream-media/avatars/<authUserId>/avatar.<ext>`, and returns the public URL.

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? 'https://lrwtahissaolbizahafj.supabase.co';
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const BUCKET = 'somstream-media';
const MAX_BYTES = 3 * 1024 * 1024; // 3 MB

const CORS_HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type',
  'access-control-allow-methods': 'POST, OPTIONS',
};

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json',
      ...CORS_HEADERS,
    },
  });
}

function detectImageType(bytes: Uint8Array): { ext: string; contentType: string } | null {
  if (bytes.length < 12) return null;
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { ext: 'jpg', contentType: 'image/jpeg' };
  }
  // PNG: 89 50 4E 47
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return { ext: 'png', contentType: 'image/png' };
  }
  // WEBP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { ext: 'webp', contentType: 'image/webp' };
  }
  return null;
}

function decodeBase64ToBytes(input: string): Uint8Array {
  const cleaned = input.includes(',') ? input.slice(input.indexOf(',') + 1) : input;
  const bin = atob(cleaned.replace(/\s+/g, ''));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }
  if (!SERVICE_ROLE_KEY) {
    return jsonResponse({ error: 'Server storage credentials are not configured.' }, 500);
  }

  // 1. Verify caller's Supabase Auth JWT
  const authHeader = req.headers.get('authorization') ?? '';
  const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!bearer) {
    return jsonResponse({ error: 'Missing Authorization token.' }, 401);
  }

  const userRes = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: {
      apikey: SERVICE_ROLE_KEY,
      Authorization: `Bearer ${bearer}`,
    },
  });
  if (!userRes.ok) {
    return jsonResponse({ error: 'Invalid or expired session token.' }, 401);
  }
  const authUser = await userRes.json();
  const userId = String(authUser?.id ?? '').replace(/[^a-zA-Z0-9_-]/g, '');
  if (!userId) {
    return jsonResponse({ error: 'Could not determine authenticated user.' }, 401);
  }

  // 2. Parse and validate image payload
  let body: { dataUrl?: string; base64?: string };
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
  }

  const rawData = body.dataUrl || body.base64;
  if (!rawData || typeof rawData !== 'string') {
    return jsonResponse({ error: 'Image payload (dataUrl or base64) is required.' }, 400);
  }

  let bytes: Uint8Array;
  try {
    bytes = decodeBase64ToBytes(rawData);
  } catch {
    return jsonResponse({ error: 'Invalid base64 image encoding.' }, 400);
  }

  if (bytes.length === 0 || bytes.length > MAX_BYTES) {
    return jsonResponse({ error: 'Image must be smaller than 3 MB.' }, 400);
  }

  const detected = detectImageType(bytes);
  if (!detected) {
    return jsonResponse({ error: 'Only JPEG, PNG, and WebP images are allowed.' }, 400);
  }

  // 3. Upload safely to `somstream-media/avatars/<userId>/avatar.<ext>`
  const objectPath = `avatars/${userId}/avatar.${detected.ext}`;
  const uploadRes = await fetch(`${SUPABASE_URL}/storage/v1/object/${BUCKET}/${objectPath}`, {
    method: 'POST',
    headers: {
      apikey: SERVICE_ROLE_KEY,
      Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
      'Content-Type': detected.contentType,
      'x-upsert': 'true',
      'cache-control': '3600',
    },
    body: bytes,
  });

  if (!uploadRes.ok) {
    const errText = await uploadRes.text();
    return jsonResponse({ error: `Storage upload failed: ${errText}` }, 502);
  }

  const publicUrl = `${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${objectPath}?v=${Date.now()}`;

  // 4. Persist avatar_url into Supabase Auth user_metadata & profiles table
  await fetch(`${SUPABASE_URL}/auth/v1/admin/users/${encodeURIComponent(userId)}`, {
    method: 'PUT',
    headers: {
      apikey: SERVICE_ROLE_KEY,
      Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      user_metadata: {
        ...(authUser?.user_metadata ?? {}),
        avatar_url: publicUrl,
      },
    }),
  }).catch(() => {});

  await fetch(
    `${SUPABASE_URL}/rest/v1/profiles?auth_user_id=eq.${encodeURIComponent(userId)}`,
    {
      method: 'PATCH',
      headers: {
        apikey: SERVICE_ROLE_KEY,
        Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ avatar_url: publicUrl }),
    }
  ).catch(() => {});

  return jsonResponse({
    uploaded: true,
    avatarUrl: publicUrl,
    sizeBytes: bytes.length,
    contentType: detected.contentType,
  });
});
