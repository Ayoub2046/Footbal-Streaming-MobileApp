/**
 * SomStream — Live Supabase PostgreSQL & ES256 JWKS End-to-End Verification Suite
 * Tests real database reads/writes, Phone OTP registration/verification/reset,
 * Hormuud SMS logs, RBAC/IDOR/RLS security, IPTV SSRF & TEST_CHANNEL workflow,
 * Movie CRUD, Favorites/WatchHistory, Playback/Download entitlements, and EVC Plus TEST MODE.
 *
 * Run: node --env-file-if-exists=.env test/live-supabase-e2e.mjs
 */
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

const API = process.env.TEST_API_URL || 'http://127.0.0.1:4000/api';
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SECRET_KEY =
  process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
const SUPABASE_PUBLISHABLE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY;

assert.ok(SUPABASE_URL && SUPABASE_SECRET_KEY, 'SUPABASE_URL and SUPABASE_SECRET_KEY must be set');

const sbAdmin = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const sbPublic = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

let passed = 0;
let failed = 0;

async function req(path, { method = 'GET', token, body, headers = {} } = {}) {
  const rawBody = body !== undefined ? JSON.stringify(body) : undefined;
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: rawBody,
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }
  return { status: res.status, json, rawBody };
}

async function test(name, fn) {
  try {
    await fn();
    passed += 1;
    console.log(`  [PASS] ${name}`);
  } catch (err) {
    failed += 1;
    console.error(`  [FAIL] ${name} -> ${err.message}`);
  }
}

const ts = Date.now();
const testEmail = `e2e_${ts}@somstream.test`;
const testPhone = `+25261${String(ts).slice(-7)}`;
const testPass1 = 'TestPass123!';
const testPass2 = 'NewPass456!';
let testUserToken = '';
let testUserRefresh = '';
let testUserId = '';
let testUserAuthId = '';
let adminToken = '';
let createdMovieId = '';
let createdChannelId = '';

console.log(`\nRunning SomStream Live Supabase E2E Suite against ${API} ...\n`);

try {
  await test('1. Health endpoint reports live Supabase PostgreSQL + JWKS + SMS status', async () => {
    const r = await req('/health');
    assert.equal(r.status, 200);
    assert.equal(r.json.databaseMode, 'supabase-postgresql-live');
    assert.equal(r.json.jwksConfigured, true);
    assert.ok(r.json.smsGateway);
  });

  await test('2. Supabase RLS blocks publishable/anon key from sensitive tables', async () => {
    for (const tbl of ['payment_settings', 'audit_logs', 'password_reset_tokens', 'channel_providers']) {
      const { data } = await sbPublic.from(tbl).select('*');
      assert.equal((data ?? []).length, 0, `Table ${tbl} leaked rows to anon key!`);
    }
  });

  let regOtp = '';
  await test('3. Phone-OTP Registration creates real Supabase Auth user & profile and dispatches OTP', async () => {
    const r = await req('/auth/register', {
      method: 'POST',
      body: {
        fullName: 'E2E Somali Tester',
        email: testEmail,
        phoneNumber: testPhone,
        password: testPass1,
      },
    });
    assert.equal(r.status, 201, JSON.stringify(r.json));
    assert.equal(r.json.requiresPhoneVerification, true);
    assert.equal(r.json.phoneNumber, testPhone);
    assert.ok(r.json.testModeOtpCode, 'Expected dev testModeOtpCode in non-prod mock SMS mode');
    regOtp = r.json.testModeOtpCode;
    testUserId = r.json.user.id;

    // Verify directly in Supabase PostgreSQL
    const { data: dbProf } = await sbAdmin
      .from('profiles')
      .select('id,email,auth_user_id')
      .eq('id', testUserId)
      .single();
    assert.equal(dbProf.email, testEmail);
    testUserAuthId = dbProf.auth_user_id;
  });

  await test('4. Unverified account is blocked from logging in before Phone OTP verification', async () => {
    const r = await req('/auth/login', {
      method: 'POST',
      body: { identifier: testEmail, password: testPass1 },
    });
    assert.equal(r.status, 403, `Expected 403 for unverified phone, got ${r.status}`);
  });

  await test('5. Wrong OTP code is rejected and increments attempt counter', async () => {
    const wrongCode = regOtp === '111111' ? '222222' : '111111';
    const r = await req('/auth/verify-phone-otp', {
      method: 'POST',
      body: { phoneNumber: testPhone, otpCode: wrongCode },
    });
    assert.equal(r.status, 400);
    assert.match(r.json.message, /attempt/i);
  });

  await test('6. Valid 6-digit OTP verifies phone and issues real Supabase ES256 JWT', async () => {
    const r = await req('/auth/verify-phone-otp', {
      method: 'POST',
      body: { phoneNumber: testPhone, otpCode: regOtp, password: testPass1 },
    });
    assert.equal(r.status, 201, JSON.stringify(r.json));
    assert.equal(r.json.phoneVerified, true);
    assert.ok(r.json.accessToken, 'Expected Supabase ES256 accessToken');
    const header = JSON.parse(Buffer.from(r.json.accessToken.split('.')[0], 'base64url').toString());
    assert.equal(header.alg, 'ES256', `Expected ES256 Supabase token, got ${header.alg}`);
    testUserToken = r.json.accessToken;
    testUserRefresh = r.json.refreshToken;
  });

  await test('7. Reusing the same OTP code is strictly rejected (single-use enforcement)', async () => {
    const r = await req('/auth/verify-phone-otp', {
      method: 'POST',
      body: { phoneNumber: testPhone, otpCode: regOtp },
    });
    assert.equal(r.status, 400);
  });

  await test('8. Login works with Phone Number + Password and /users/me verifies ES256 JWKS', async () => {
    const r = await req('/auth/login', {
      method: 'POST',
      body: { identifier: testPhone, password: testPass1 },
    });
    assert.equal(r.status, 201, JSON.stringify(r.json));
    testUserToken = r.json.accessToken;
    testUserRefresh = r.json.refreshToken;

    const me = await req('/users/me', { token: testUserToken });
    assert.equal(me.status, 200, JSON.stringify(me.json));
    assert.equal(me.json.email, testEmail);
    assert.equal(me.json.phoneVerified, true);
    assert.equal(me.json.role, 'customer');
  });

  await test('9. Session refresh rotates Supabase tokens', async () => {
    const r = await req('/auth/refresh', {
      method: 'POST',
      body: { refreshToken: testUserRefresh },
    });
    assert.equal(r.status, 201, JSON.stringify(r.json));
    assert.ok(r.json.accessToken);
    testUserToken = r.json.accessToken;
  });

  await test('10. Forgot Password + Reset Password via Phone OTP updates Supabase Auth password', async () => {
    const fp = await req('/auth/forgot-password', {
      method: 'POST',
      body: { phoneNumber: testPhone },
    });
    assert.equal(fp.status, 201);
    assert.ok(fp.json.testModeResetCode);

    const rp = await req('/auth/reset-password', {
      method: 'POST',
      body: {
        phoneNumber: testPhone,
        code: fp.json.testModeResetCode,
        newPassword: testPass2,
      },
    });
    assert.equal(rp.status, 201, JSON.stringify(rp.json));
    assert.equal(rp.json.passwordUpdated, true);

    const loginNew = await req('/auth/login', {
      method: 'POST',
      body: { identifier: testEmail, password: testPass2 },
    });
    assert.equal(loginNew.status, 201, JSON.stringify(loginNew.json));
    testUserToken = loginNew.json.accessToken;
  });

  await test('11. Ordinary customer is denied all Admin endpoints (RBAC enforcement)', async () => {
    for (const [method, path] of [
      ['GET', '/admin/users'],
      ['GET', '/admin/analytics'],
      ['GET', '/admin/sms/logs'],
      ['GET', '/admin/payment-settings'],
    ]) {
      const r = await req(path, { method, token: testUserToken });
      assert.equal(r.status, 403, `Expected 403 for ${method} ${path}, got ${r.status}`);
    }
  });

  await test('12. Super Admin login & real DB overview analytics + SMS logs', async () => {
    const login = await req('/auth/login', {
      method: 'POST',
      body: { identifier: 'admin@somstream.demo', password: 'Admin123!' },
    });
    assert.equal(login.status, 201, JSON.stringify(login.json));
    assert.equal(login.json.user.role, 'super_admin');
    adminToken = login.json.accessToken;

    const analytics = await req('/admin/analytics', { token: adminToken });
    assert.equal(analytics.status, 200);
    assert.equal(analytics.json.source, 'supabase_postgresql_live');
    assert.ok(analytics.json.totalUsers >= 5);
    assert.ok(analytics.json.totalMovies >= 4);
    assert.ok(analytics.json.totalChannels >= 5);

    const smsLogs = await req('/admin/sms/logs', { token: adminToken });
    assert.equal(smsLogs.status, 200);
    assert.ok(smsLogs.json.total >= 2, 'Expected SMS logs from OTP dispatches');
  });

  await test('13. Admin creates FREE movie -> immediately visible in Mobile /movies/free -> persisted in Supabase', async () => {
    const created = await req('/admin/movies', {
      method: 'POST',
      token: adminToken,
      body: {
        title: `E2E Live DB Movie ${ts}`,
        description: 'Created during live Supabase E2E verification test.',
        genre: 'Drama',
        releaseYear: 2026,
        durationMinutes: 95,
        language: 'Somali',
        accessTier: 'FREE',
        freeOnlineAllowed: true,
        freeOfflineDownloadAllowed: true,
        published: true,
      },
    });
    assert.equal(created.status, 201, JSON.stringify(created.json));
    createdMovieId = created.json.id;

    const freeList = await req('/movies/free');
    assert.equal(freeList.status, 200);
    assert.ok(
      freeList.json.items.some((m) => m.id === createdMovieId),
      'Newly created admin movie did not appear immediately in /movies/free'
    );
  });

  await test('14. Free user can authorize FREE movie download, blocked on PREMIUM movie & Live TV offline download', async () => {
    const dlFree = await req('/downloads/authorize', {
      method: 'POST',
      token: testUserToken,
      body: { contentType: 'movie', contentId: createdMovieId, platform: 'android' },
    });
    assert.equal(dlFree.status, 201, JSON.stringify(dlFree.json));
    assert.equal(dlFree.json.authorized, true);

    const movies = await req('/movies');
    const premiumMovie = movies.json.items.find((m) => m.accessTier === 'PREMIUM');
    assert.ok(premiumMovie, 'Expected seeded PREMIUM movie');
    const dlPrem = await req('/downloads/authorize', {
      method: 'POST',
      token: testUserToken,
      body: { contentType: 'movie', contentId: premiumMovie.id, platform: 'android' },
    });
    assert.equal(dlPrem.status, 403);

    const dlLive = await req('/downloads/authorize', {
      method: 'POST',
      token: testUserToken,
      body: { contentType: 'channel', contentId: 'any', platform: 'android' },
    });
    assert.equal(dlLive.status, 400);
  });

  await test('15. IPTV SSRF protection + M3U parse + import TEST_CHANNEL + approve -> visible in Mobile /channels', async () => {
    const ssrf = await req('/admin/iptv/validate-url', {
      method: 'POST',
      token: adminToken,
      body: { streamUrl: 'http://127.0.0.1:4000/api/health' },
    });
    assert.equal(ssrf.status, 201);
    assert.equal(ssrf.json.channelStatus, 'BLOCKED');

    const rawM3u = `#EXTM3U\n#EXTINF:-1 tvg-country="Somalia" tvg-language="Somali" group-title="News",E2E Test TV ${ts}\nhttps://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4\n`;
    const prev = await req('/admin/iptv/preview', {
      method: 'POST',
      token: adminToken,
      body: { rawM3uContent: rawM3u },
    });
    assert.equal(prev.status, 201);
    assert.equal(prev.json.validCount, 1);

    const imp = await req('/admin/iptv/import', {
      method: 'POST',
      token: adminToken,
      body: {
        sourceType: 'IPTV_ORG_DEV',
        licenseType: 'TEST_CHANNEL',
        entries: [
          {
            name: `E2E Test TV ${ts}`,
            streamUrl: `https://example.com/e2e-${ts}/master.m3u8`,
            category: 'News',
            country: 'Somalia',
            language: 'Somali',
          },
        ],
      },
    });
    assert.equal(imp.status, 201, JSON.stringify(imp.json));
    assert.equal(imp.json.importedCount, 1);
    createdChannelId = imp.json.items[0].id;
    assert.equal(imp.json.items[0].channelStatus, 'UNTESTED');

    const appr = await req(`/admin/iptv/channels/${createdChannelId}/approve`, {
      method: 'POST',
      token: adminToken,
    });
    assert.equal(appr.status, 201);
    assert.equal(appr.json.channelStatus, 'ACTIVE');

    const pubChannels = await req('/channels');
    assert.ok(pubChannels.json.items.some((c) => c.id === createdChannelId));
  });

  await test('16. Favorites & Watch History persist in Supabase PostgreSQL', async () => {
    const fav = await req('/users/me/favorites/toggle', {
      method: 'POST',
      token: testUserToken,
      body: { itemType: 'movie', itemId: createdMovieId },
    });
    assert.equal(fav.status, 201);
    assert.equal(fav.json.saved, true);

    const favList = await req('/users/me/favorites', { token: testUserToken });
    assert.ok(favList.json.items.some((f) => f.itemId === createdMovieId));

    const wh = await req('/users/me/watch-history', {
      method: 'POST',
      token: testUserToken,
      body: {
        contentType: 'movie',
        contentId: createdMovieId,
        title: 'E2E Movie',
        progressSeconds: 120,
        durationSeconds: 3600,
      },
    });
    assert.equal(wh.status, 201);
  });

  await test('17. EVC Plus TEST MODE payment, idempotency, forged webhook rejection, and HMAC verified activation', async () => {
    const idem = `idem_e2e_${ts}`;
    const init1 = await req('/payments/evc/initiate', {
      method: 'POST',
      token: testUserToken,
      body: { planCode: 'weekly', payerPhone: testPhone, idempotencyKey: idem },
    });
    assert.equal(init1.status, 201, JSON.stringify(init1.json));
    assert.equal(init1.json.isTestMode, true);
    const payment = init1.json.payment;

    // Duplicate idempotency key returns same transaction
    const init2 = await req('/payments/evc/initiate', {
      method: 'POST',
      token: testUserToken,
      body: { planCode: 'weekly', payerPhone: testPhone, idempotencyKey: idem },
    });
    assert.equal(init2.json.duplicatePrevented, true);
    assert.equal(init2.json.payment.referenceId, payment.referenceId);

    // Forged webhook rejected
    const webhookPayload = {
      referenceId: payment.referenceId,
      providerTransactionId: payment.providerTransactionId || `TXN_${ts}`,
      status: 'SUCCESS',
      amountCents: payment.amountCents,
      currency: payment.currency,
      merchantId: payment.merchantIdSnapshot,
      merchantReceivingNumber: payment.merchantReceivingNumberSnapshot,
    };
    const forged = await req('/payments/evc/webhook', {
      method: 'POST',
      body: webhookPayload,
      headers: { 'x-evc-signature': 'deadbeef0000' },
    });
    assert.equal(forged.status, 401);

    // Verified HMAC webhook activates Weekly subscription in Supabase
    const webhookSecret =
      process.env.EVC_WEBHOOK_SECRET || 'somstream-evc-test-webhook-secret';
    const raw = JSON.stringify(webhookPayload);
    const sig = createHmac('sha256', webhookSecret).update(raw).digest('hex');
    const verified = await req('/payments/evc/webhook', {
      method: 'POST',
      body: webhookPayload,
      headers: { 'x-evc-signature': sig },
    });
    assert.equal(verified.status, 201, JSON.stringify(verified.json));
    assert.equal(verified.json.status, 'SUCCESS');

    const meAfter = await req('/users/me', { token: testUserToken });
    assert.equal(meAfter.json.subscription.planCode, 'weekly');
    assert.equal(meAfter.json.subscription.status, 'active');
  });
} finally {
  // Clean up temporary E2E records from live Supabase
  if (createdMovieId && adminToken) {
    await req(`/admin/movies/${createdMovieId}`, { method: 'DELETE', token: adminToken }).catch(() => {});
  }
  if (createdChannelId && adminToken) {
    await req(`/admin/channels/${createdChannelId}`, { method: 'DELETE', token: adminToken }).catch(() => {});
  }
  if (testUserId) {
    await sbAdmin.from('profiles').delete().eq('id', testUserId);
  }
  if (testUserAuthId) {
    await sbAdmin.auth.admin.deleteUser(testUserAuthId).catch(() => {});
  }
}

console.log(`\n========================================`);
console.log(`Live Supabase E2E Results: ${passed} passed, ${failed} failed`);
console.log(`========================================\n`);

if (failed > 0) process.exit(1);
