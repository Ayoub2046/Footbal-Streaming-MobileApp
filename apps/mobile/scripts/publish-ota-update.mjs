/**
 * SomStream Over-The-Air (OTA) Publisher
 * Exports the Android JS bundle + assets via `npx expo export --platform android`,
 * uploads them to Supabase Storage (`somstream-media/ota/<updateId>/`),
 * and updates `somstream-media/ota/latest-android.json` in Expo Updates v1 format.
 *
 * Usage:
 *   node apps/mobile/scripts/publish-ota-update.mjs
 *
 * Required env vars (loaded automatically from apps/api/.env if present):
 *   SUPABASE_URL
 *   SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY)
 */
import { execSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const MOBILE_DIR = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(MOBILE_DIR, '..', '..');

function loadEnvFromApiIfMissing() {
  const envPath = path.join(REPO_ROOT, 'apps', 'api', '.env');
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, 'utf8');
  for (const line of content.split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m && !process.env[m[1]]) {
      process.env[m[1]] = m[2].trim();
    }
  }
}

loadEnvFromApiIfMissing();

const SUPABASE_URL = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
const SUPABASE_KEY = (
  process.env.SUPABASE_SECRET_KEY ||
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  ''
).trim();

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error('Missing SUPABASE_URL or SUPABASE_SECRET_KEY environment variable.');
  process.exit(1);
}

const BUCKET = 'somstream-media';
const appJson = JSON.parse(fs.readFileSync(path.join(MOBILE_DIR, 'app.json'), 'utf8'));
const RUNTIME_VERSION = String(appJson.expo.runtimeVersion || appJson.expo.version || '1.0.0');
const DIST_DIR = path.join(MOBILE_DIR, 'dist-ota');

function sha256Base64Url(buf) {
  return createHash('sha256').update(buf).digest('base64url');
}

function md5Hex(buf) {
  return createHash('md5').update(buf).digest('hex');
}

function guessContentType(ext) {
  const map = {
    '.js': 'application/javascript',
    '.hbc': 'application/javascript',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.ttf': 'font/ttf',
    '.otf': 'font/otf',
    '.json': 'application/json',
  };
  return map[ext.toLowerCase()] || 'application/octet-stream';
}

async function uploadToStorage(remotePath, buffer, contentType) {
  const res = await fetch(`${SUPABASE_URL}/storage/v1/object/${BUCKET}/${remotePath}`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
      'Content-Type': contentType,
      'x-upsert': 'true',
    },
    body: buffer,
  });
  if (!res.ok) {
    throw new Error(`Upload failed for ${remotePath} (${res.status}): ${await res.text()}`);
  }
  return `${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${remotePath}`;
}

async function main() {
  console.log(`1. Exporting Android OTA bundle (runtimeVersion=${RUNTIME_VERSION})...`);
  fs.rmSync(DIST_DIR, { recursive: true, force: true });
  execSync('npx expo export --platform android --output-dir dist-ota', {
    cwd: MOBILE_DIR,
    stdio: 'inherit',
    env: {
      ...process.env,
      EXPO_PUBLIC_API_URL: process.env.EXPO_PUBLIC_API_URL || 'https://api.somstream.com',
      EXPO_PUBLIC_SUPABASE_URL: SUPABASE_URL,
      EXPO_PUBLIC_SUPABASE_ANON_KEY:
        process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
        'sb_publishable_5ZZ5yHLsDfjKFYOuMVeIXA_TzTN57r6',
      EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
        process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
        'sb_publishable_5ZZ5yHLsDfjKFYOuMVeIXA_TzTN57r6',
    },
  });

  const metadataPath = path.join(DIST_DIR, 'metadata.json');
  const metadata = JSON.parse(fs.readFileSync(metadataPath, 'utf8'));
  const androidMeta = metadata.fileMetadata?.android;
  if (!androidMeta?.bundle) {
    throw new Error('Could not locate exported Android bundle in dist-ota/metadata.json.');
  }

  const updateId = randomUUID();
  const prefix = `ota/${updateId}`;
  console.log(`2. Uploading OTA update ${updateId} to Supabase Storage (${BUCKET}/${prefix})...`);

  const bundleDiskPath = path.join(DIST_DIR, androidMeta.bundle);
  const bundleBuf = fs.readFileSync(bundleDiskPath);
  const bundleExt = path.extname(bundleDiskPath) || '.hbc';
  const bundleUrl = await uploadToStorage(
    `${prefix}/bundle${bundleExt}`,
    bundleBuf,
    'application/javascript'
  );

  const launchAsset = {
    hash: sha256Base64Url(bundleBuf),
    key: md5Hex(bundleBuf),
    contentType: 'application/javascript',
    url: bundleUrl,
  };

  const assets = [];
  for (const asset of androidMeta.assets || []) {
    const assetDiskPath = path.join(DIST_DIR, asset.path);
    if (!fs.existsSync(assetDiskPath)) continue;
    const buf = fs.readFileSync(assetDiskPath);
    const ext = asset.ext ? (asset.ext.startsWith('.') ? asset.ext : `.${asset.ext}`) : '';
    const key = path.basename(asset.path);
    const contentType = guessContentType(ext);
    const url = await uploadToStorage(`${prefix}/assets/${key}${ext}`, buf, contentType);
    assets.push({
      hash: sha256Base64Url(buf),
      key,
      contentType,
      fileExtension: ext || undefined,
      url,
    });
  }

  const manifest = {
    id: updateId,
    createdAt: new Date().toISOString(),
    runtimeVersion: RUNTIME_VERSION,
    launchAsset,
    assets,
    metadata: {
      branch: 'production',
      platform: 'android',
    },
    extra: {
      expoClient: appJson.expo,
    },
  };

  await uploadToStorage(
    'ota/latest-android.json',
    Buffer.from(JSON.stringify(manifest, null, 2), 'utf8'),
    'application/json'
  );

  fs.rmSync(DIST_DIR, { recursive: true, force: true });
  console.log(`3. OTA Update ${updateId} published live! Installed APKs will auto-update on next open.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
