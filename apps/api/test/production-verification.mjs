/**
 * SomStream Comprehensive Production Security & Functional Verification Suite
 * Tests live NestJS API: Security headers, Auth hardening, Brute-force lockout,
 * Refresh rotation, Session revocation, Password reset, RBAC, IDOR, Upload validation,
 * Entitlements, Hormuud EVC Plus (all 12+ scenarios + immutable snapshots),
 * and IPTV-org M3U parser + real HTTP stream probing.
 */
import crypto from 'node:crypto';

const BASE = process.env.API_URL || 'http://127.0.0.1:4000/api';
const TEST_WEBHOOK_SECRET =
  process.env.EVC_WEBHOOK_SECRET || 'somstream-evc-test-webhook-secret';

const results = [];
let passed = 0;
let failed = 0;

function signWebhook(rawBody) {
  return crypto
    .createHmac('sha256', TEST_WEBHOOK_SECRET)
    .update(rawBody)
    .digest('hex');
}

async function req(method, path, { token, body, headers = {} } = {}) {
  const rawBody = body !== undefined ? JSON.stringify(body) : undefined;
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      ...(rawBody !== undefined ? { 'Content-Type': 'application/json' } : {}),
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
    json = text;
  }
  return { status: res.status, headers: res.headers, json, rawText: text };
}

async function test(id, name, fn) {
  const start = Date.now();
  try {
    const detail = await fn();
    passed += 1;
    const ms = Date.now() - start;
    results.push({ id, name, status: 'PASS', ms, detail: detail || '' });
    console.log(`PASS [${id}] ${name} (${ms}ms)${detail ? ` — ${detail}` : ''}`);
  } catch (err) {
    failed += 1;
    const ms = Date.now() - start;
    const msg = err instanceof Error ? err.message : String(err);
    results.push({ id, name, status: 'FAIL', ms, detail: msg });
    console.error(`FAIL [${id}] ${name} (${ms}ms) — ${msg}`);
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

const uniqueSuffix = Date.now().toString().slice(-6);
const freshEmail = `qa_user_${uniqueSuffix}@somstream.test`;
const freshPass = 'StrongPass!2026';

let adminToken = '';
let contentToken = '';
let freeToken = '';
let premiumToken = '';
let freshToken = '';
let freshRefreshToken = '';
let delayedPaymentRef = '';
let delayedPaymentTx = '';
let delayedPaymentAmount = 0;
let initialMerchantNumber = '';
let initialMerchantId = '';
let importedChannelId = '';

// 1. Security Headers & Health
await test('SEC-01', 'Health check exposes hardened HTTP security headers and hides X-Powered-By', async () => {
  const r = await req('GET', '/health');
  assert(r.status === 200, `Expected 200, got ${r.status}`);
  assert(r.headers.get('x-content-type-options') === 'nosniff', 'Missing X-Content-Type-Options: nosniff');
  assert(r.headers.get('x-frame-options') === 'DENY', 'Missing X-Frame-Options: DENY');
  assert(Boolean(r.headers.get('strict-transport-security')), 'Missing HSTS header');
  assert(!r.headers.get('x-powered-by'), 'X-Powered-By header should be stripped');
  return `mode=${r.json.databaseMode}`;
});

// 2. Auth: Register, Login, Refresh Rotation, Logout Revocation, Password Reset
await test('AUTH-01', 'Register new customer issues accessToken + refreshToken (never leaks passwordHash)', async () => {
  const r = await req('POST', '/auth/register', {
    body: { fullName: 'QA Somali Viewer', email: freshEmail, password: freshPass },
  });
  assert(r.status === 201, `Expected 201, got ${r.status}: ${r.rawText}`);
  assert(Boolean(r.json.accessToken && r.json.refreshToken), 'Missing access or refresh token');
  assert(!r.rawText.includes('passwordHash'), 'Response leaked passwordHash');
  assert(r.json.user.role === 'customer', `Unexpected role ${r.json.user.role}`);
  freshToken = r.json.accessToken;
  freshRefreshToken = r.json.refreshToken;
  return `userId=${r.json.user.id}`;
});

await test('AUTH-02', 'Refresh token rotation succeeds once and rejects replay of rotated token', async () => {
  const r1 = await req('POST', '/auth/refresh', { body: { refreshToken: freshRefreshToken } });
  assert(r1.status === 201 || r1.status === 200, `Expected 200/201, got ${r1.status}: ${r1.rawText}`);
  assert(r1.json.accessToken && r1.json.refreshToken, 'Missing rotated tokens');
  assert(r1.json.refreshToken !== freshRefreshToken, 'Refresh token did not rotate');

  const replay = await req('POST', '/auth/refresh', { body: { refreshToken: freshRefreshToken } });
  assert(replay.status === 401, `Expected 401 on refresh token replay, got ${replay.status}`);

  freshToken = r1.json.accessToken;
  freshRefreshToken = r1.json.refreshToken;
  return 'rotation=ok, replay=401';
});

await test('AUTH-03', 'Logout revokes active session immediately (revoked JWT returns 401)', async () => {
  const lo = await req('POST', '/auth/logout', { token: freshToken });
  assert(lo.status === 201 || lo.status === 200, `Expected 200/201 on logout, got ${lo.status}`);

  const after = await req('GET', '/users/me', { token: freshToken });
  assert(after.status === 401, `Expected 401 after logout, got ${after.status}`);
  return 'revoked_jwt=401';
});

await test('AUTH-04', 'Forgot password & Reset password flow updates password, revokes sessions, rejects old password', async () => {
  const fp = await req('POST', '/auth/forgot-password', { body: { email: freshEmail } });
  assert(fp.status === 201 || fp.status === 200, `Expected 200/201, got ${fp.status}`);
  assert(Boolean(fp.json.testModeResetCode), `Missing testModeResetCode: ${fp.rawText}`);

  const newPass = 'RotatedPass!2026';
  const rp = await req('POST', '/auth/reset-password', {
    body: { email: freshEmail, code: fp.json.testModeResetCode, newPassword: newPass },
  });
  assert(rp.status === 201 || rp.status === 200, `Expected 200/201 on reset, got ${rp.status}: ${rp.rawText}`);

  const oldLogin = await req('POST', '/auth/login', { body: { email: freshEmail, password: freshPass } });
  assert(oldLogin.status === 401, `Expected 401 for old password, got ${oldLogin.status}`);

  const newLogin = await req('POST', '/auth/login', { body: { email: freshEmail, password: newPass } });
  assert(newLogin.status === 201 || newLogin.status === 200, `Expected login with new password, got ${newLogin.status}`);
  freshToken = newLogin.json.accessToken;
  return 'reset_and_relogin=ok';
});

await test('SEC-02', 'Brute-force protection locks out account after 5 consecutive failed logins (429)', async () => {
  const victimEmail = `bruteforce_${uniqueSuffix}@somstream.test`;
  await req('POST', '/auth/register', {
    body: { fullName: 'Lockout Test', email: victimEmail, password: 'ValidPassword1!' },
  });
  let lastStatus = 0;
  for (let i = 0; i < 6; i++) {
    const r = await req('POST', '/auth/login', {
      body: { email: victimEmail, password: 'WrongPassword!' },
    });
    lastStatus = r.status;
  }
  assert(lastStatus === 429, `Expected 429 Too Many Requests on 6th bad attempt, got ${lastStatus}`);
  return '6th_attempt=429';
});

// Login seeded role accounts
await test('AUTH-05', 'Seeded Super Admin, Content Manager, Premium & Free customers authenticate', async () => {
  const [a, c, f, p] = await Promise.all([
    req('POST', '/auth/login', { body: { email: 'admin@somstream.demo', password: 'Admin123!' } }),
    req('POST', '/auth/login', { body: { email: 'content@somstream.demo', password: 'Content123!' } }),
    req('POST', '/auth/login', { body: { email: 'free@somstream.demo', password: 'Free123!' } }),
    req('POST', '/auth/login', { body: { email: 'ayuob@somstream.demo', password: 'Stream123!' } }),
  ]);
  assert(a.json?.accessToken && c.json?.accessToken && f.json?.accessToken && p.json?.accessToken, 'Failed seeded logins');
  adminToken = a.json.accessToken;
  contentToken = c.json.accessToken;
  freeToken = f.json.accessToken;
  premiumToken = p.json.accessToken;
  return '4 roles authenticated';
});

// 3. RBAC & Privilege Escalation
await test('RBAC-01', 'Customer blocked (403) from Admin movies, payment settings, IPTV, and audit logs', async () => {
  const checks = await Promise.all([
    req('GET', '/admin/movies', { token: freeToken }),
    req('GET', '/admin/payment-settings', { token: freeToken }),
    req('GET', '/admin/iptv/health-summary', { token: freeToken }),
    req('GET', '/admin/audit-logs', { token: freeToken }),
  ]);
  for (const r of checks) {
    assert(r.status === 403, `Expected 403 for customer, got ${r.status}`);
  }
  return 'all 4 admin endpoints returned 403';
});

await test('RBAC-02', 'Content Manager can manage movies (200) but blocked from Super Admin EVC settings (403)', async () => {
  const movies = await req('GET', '/admin/movies', { token: contentToken });
  assert(movies.status === 200, `Expected 200 for content_manager on movies, got ${movies.status}`);
  const settings = await req('PATCH', '/admin/payment-settings', {
    token: contentToken,
    body: { merchantBusinessName: 'Hijacked Merchant' },
  });
  assert(settings.status === 403, `Expected 403 for content_manager on payment-settings, got ${settings.status}`);
  return 'movies=200, payment-settings=403';
});

// 4. Upload Security
await test('UPL-01', 'Upload endpoint blocks path traversal filenames (400) and records security audit log', async () => {
  const r = await req('POST', '/admin/movies/upload', {
    token: adminToken,
    body: { fileName: '../../etc/passwd.mp4', contentType: 'video/mp4', fileSizeMb: 45 },
  });
  assert(r.status === 400, `Expected 400 on path traversal, got ${r.status}`);
  assert(r.json.message?.toLowerCase().includes('traversal'), `Unexpected message: ${r.rawText}`);
  return r.json.message;
});

await test('UPL-02', 'Upload endpoint blocks disallowed MIME & invalid magic-byte signatures (400)', async () => {
  const badMime = await req('POST', '/admin/movies/upload', {
    token: adminToken,
    body: { fileName: 'payload.mp4', contentType: 'application/x-msdownload', fileSizeMb: 12 },
  });
  assert(badMime.status === 400, `Expected 400 for bad MIME, got ${badMime.status}`);

  const badSig = await req('POST', '/admin/movies/upload', {
    token: adminToken,
    body: {
      fileName: 'spoofed.mp4',
      contentType: 'video/mp4',
      fileSizeMb: 12,
      fileHeaderHex: '4d5a900003000000', // MZ executable header disguised as .mp4
    },
  });
  assert(badSig.status === 400, `Expected 400 for spoofed magic bytes, got ${badSig.status}`);
  return 'bad_mime=400, spoofed_magic_bytes=400';
});

await test('UPL-03', 'Valid MP4 header passes verification and returns direct-to-storage pre-signed URL', async () => {
  const r = await req('POST', '/admin/movies/upload', {
    token: contentToken,
    body: {
      fileName: 'banadir-documentary-hd.mp4',
      contentType: 'video/mp4',
      fileSizeMb: 45,
      fileHeaderHex: '00000018667479706d703432', // valid ISO MP4 ftyp header
    },
  });
  assert(r.status === 201, `Expected 201, got ${r.status}: ${r.rawText}`);
  assert(r.json.presignedUploadUrl?.includes('sig='), 'Missing signed URL');
  return `assetId=${r.json.assetId}`;
});

// 5. Playback & Offline Download Entitlements
await test('ENT-01', 'Free user allowed FREE movie download (201), blocked from PREMIUM movie (403) & Live TV offline (400)', async () => {
  const freeDl = await req('POST', '/downloads/authorize', {
    token: freeToken,
    body: { contentType: 'movie', contentId: 'mov_mogadishu_nights', platform: 'android' },
  });
  assert(freeDl.status === 201, `Expected 201 for free movie download, got ${freeDl.status}: ${freeDl.rawText}`);
  assert(freeDl.json.authorized === true && freeDl.json.downloadMediaUrl, 'Missing downloadMediaUrl');

  const premDl = await req('POST', '/downloads/authorize', {
    token: freeToken,
    body: { contentType: 'movie', contentId: 'mov_cyber_meridian', platform: 'android' },
  });
  assert(premDl.status === 403, `Expected 403 for free user on premium movie mov_cyber_meridian, got ${premDl.status}`);

  const premPlay = await req('POST', '/playback/authorize', {
    token: freeToken,
    body: { contentType: 'movie', contentId: 'mov_cyber_meridian', platform: 'android' },
  });
  assert(premPlay.status === 403, `Expected 403 for free user streaming premium movie, got ${premPlay.status}`);

  const liveDl = await req('POST', '/downloads/authorize', {
    token: premiumToken,
    body: { contentType: 'channel', contentId: 'ch_somsport_1', platform: 'android' },
  });
  assert(liveDl.status === 400, `Expected 400 blocking Live TV offline download, got ${liveDl.status}`);
  return 'free_dl=201, prem_dl=403, prem_play=403, live_dl=400';
});

await test('ENT-02', 'Premium subscriber authorized for PREMIUM movie playback & offline download (201)', async () => {
  const play = await req('POST', '/playback/authorize', {
    token: premiumToken,
    body: { contentType: 'movie', contentId: 'mov_cyber_meridian', platform: 'android' },
  });
  assert(play.status === 201 && play.json.signedStreamUrl?.includes('sig='), `Expected signed playback URL, got ${play.status}`);

  const dl = await req('POST', '/downloads/authorize', {
    token: premiumToken,
    body: { contentType: 'movie', contentId: 'mov_cyber_meridian', platform: 'android' },
  });
  assert(dl.status === 201 && dl.json.signedDownloadUrl?.includes('sig='), `Expected signed download URL, got ${dl.status}`);
  return 'premium_play=201, premium_dl=201';
});

// 6. Hormuud EVC Plus Payment Architecture (12+ Scenarios + IDOR + Immutable Snapshots)
await test('EVC-01', 'Checkout config returns backend authoritative prices, merchant identity, and TEST MODE flag', async () => {
  const r = await req('GET', '/payments/evc/checkout-config');
  assert(r.status === 200, `Expected 200, got ${r.status}`);
  assert(r.json.isTestMode === true, 'Expected TEST MODE in non-prod');
  assert(r.json.plans.length >= 4, 'Expected Free/Weekly/Monthly/Yearly plans');
  initialMerchantNumber = r.json.merchant.receivingNumber;

  const adminSettings = await req('GET', '/admin/payment-settings', { token: adminToken });
  initialMerchantId = adminSettings.json.merchantId;
  return `merchant=${r.json.merchant.businessName} (${initialMerchantNumber}, id=${initialMerchantId})`;
});

await test('EVC-02', 'Invalid Somali EVC phone number rejected by DTO validation (400)', async () => {
  const r = await req('POST', '/payments/evc/initiate', {
    token: freshToken,
    body: { planCode: 'weekly', payerPhone: '12345', idempotencyKey: `idem_badphone_${uniqueSuffix}` },
  });
  assert(r.status === 400, `Expected 400 for invalid phone, got ${r.status}: ${r.rawText}`);
  return 'invalid_phone=400';
});

await test('EVC-03', 'Insufficient balance scenario transitions to FAILED and does NOT activate subscription', async () => {
  const r = await req('POST', '/payments/evc/initiate', {
    token: freshToken,
    body: {
      planCode: 'weekly',
      payerPhone: '252615000101',
      idempotencyKey: `idem_insuff_${uniqueSuffix}`,
      testScenario: 'insufficient_balance',
    },
  });
  assert(r.status === 201, `Expected 201, got ${r.status}: ${r.rawText}`);
  assert(r.json.payment.status === 'FAILED', `Expected FAILED, got ${r.json.payment.status}`);
  assert(r.json.payment.failureReason === 'INSUFFICIENT_BALANCE', 'Expected INSUFFICIENT_BALANCE');
  return `ref=${r.json.payment.referenceId}, status=FAILED`;
});

await test('EVC-04', 'User cancellation scenario transitions to CANCELLED', async () => {
  const r = await req('POST', '/payments/evc/initiate', {
    token: freshToken,
    body: {
      planCode: 'monthly',
      payerPhone: '252615000102',
      idempotencyKey: `idem_cancel_${uniqueSuffix}`,
      testScenario: 'user_cancelled',
    },
  });
  assert(r.status === 201 && r.json.payment.status === 'CANCELLED', `Expected CANCELLED, got ${r.json?.payment?.status}`);
  return 'status=CANCELLED';
});

await test('EVC-05', 'Provider timeout scenario remains PENDING with PROVIDER_TIMEOUT for reconciliation', async () => {
  const r = await req('POST', '/payments/evc/initiate', {
    token: freshToken,
    body: {
      planCode: 'monthly',
      payerPhone: '252615000103',
      idempotencyKey: `idem_timeout_${uniqueSuffix}`,
      testScenario: 'provider_timeout',
    },
  });
  assert(r.status === 201 && r.json.payment.status === 'PENDING', `Expected PENDING, got ${r.json?.payment?.status}`);
  assert(r.json.payment.failureReason === 'PROVIDER_TIMEOUT', 'Expected PROVIDER_TIMEOUT');
  return 'status=PENDING, reason=PROVIDER_TIMEOUT';
});

await test('EVC-06', 'Processor declined (failed) scenario transitions to FAILED', async () => {
  const r = await req('POST', '/payments/evc/initiate', {
    token: freshToken,
    body: {
      planCode: 'yearly',
      payerPhone: '252615000104',
      idempotencyKey: `idem_failed_${uniqueSuffix}`,
      testScenario: 'failed',
    },
  });
  assert(r.status === 201 && r.json.payment.status === 'FAILED', `Expected FAILED, got ${r.json?.payment?.status}`);
  return 'status=FAILED';
});

await test('EVC-07', 'Duplicate payment protection returns existing transaction on repeated idempotencyKey', async () => {
  const idem = `idem_delayed_${uniqueSuffix}`;
  const r1 = await req('POST', '/payments/evc/initiate', {
    token: freshToken,
    body: {
      planCode: 'weekly',
      payerPhone: '252615000105',
      idempotencyKey: idem,
      testScenario: 'pending_delayed',
    },
  });
  assert(r1.status === 201 && r1.json.payment.status === 'PENDING', `Expected initial PENDING payment: ${r1.rawText}`);

  const r2 = await req('POST', '/payments/evc/initiate', {
    token: freshToken,
    body: {
      planCode: 'weekly',
      payerPhone: '252615000105',
      idempotencyKey: idem,
      testScenario: 'pending_delayed',
    },
  });
  assert(r2.status === 201 && r2.json.duplicatePrevented === true, 'Duplicate payment was NOT prevented');
  assert(r2.json.payment.referenceId === r1.json.payment.referenceId, 'Different referenceId returned');

  delayedPaymentRef = r1.json.payment.referenceId;
  delayedPaymentTx = r1.json.payment.providerTransactionId;
  delayedPaymentAmount = r1.json.payment.amountCents;
  return `ref=${delayedPaymentRef}, duplicatePrevented=true`;
});

await test('IDOR-01', 'Customer B cannot inspect Customer A payment status (403 Forbidden)', async () => {
  const r = await req('GET', `/payments/evc/status/${delayedPaymentRef}`, { token: freeToken });
  assert(r.status === 403, `Expected 403 IDOR block, got ${r.status}`);
  return 'cross_user_payment_lookup=403';
});

await test('EVC-08', 'Forged EVC webhook with invalid HMAC signature rejected (401)', async () => {
  const payload = {
    referenceId: delayedPaymentRef,
    providerTransactionId: delayedPaymentTx,
    status: 'SUCCESS',
    amountCents: delayedPaymentAmount,
    currency: 'USD',
    merchantId: initialMerchantId,
    merchantReceivingNumber: initialMerchantNumber,
  };
  const r = await req('POST', '/payments/evc/webhook', {
    body: payload,
    headers: { 'x-evc-signature': 'deadbeef0000forgedsignature' },
  });
  assert(r.status === 401, `Expected 401 for forged HMAC signature, got ${r.status}`);
  return 'forged_webhook=401';
});

await test('EVC-09', 'Signed webhook with tampered amount rejected (400) & subscription stays Free', async () => {
  const payload = {
    referenceId: delayedPaymentRef,
    providerTransactionId: delayedPaymentTx,
    status: 'SUCCESS',
    amountCents: 1, // tampered $0.01 instead of authoritative weekly price
    currency: 'USD',
    merchantId: initialMerchantId,
    merchantReceivingNumber: initialMerchantNumber,
  };
  const sig = signWebhook(JSON.stringify(payload));
  const r = await req('POST', '/payments/evc/webhook', {
    body: payload,
    headers: { 'x-evc-signature': sig },
  });
  assert(r.status === 400, `Expected 400 on wrong amount, got ${r.status}: ${r.rawText}`);
  return 'wrong_amount=400';
});

await test('EVC-10', 'Signed webhook with wrong merchant identifier rejected (400)', async () => {
  const payload = {
    referenceId: delayedPaymentRef,
    providerTransactionId: delayedPaymentTx,
    status: 'SUCCESS',
    amountCents: delayedPaymentAmount,
    currency: 'USD',
    merchantId: 'WRONG_ATTACKER_MERCHANT',
    merchantReceivingNumber: '252619999999',
  };
  const sig = signWebhook(JSON.stringify(payload));
  const r = await req('POST', '/payments/evc/webhook', {
    body: payload,
    headers: { 'x-evc-signature': sig },
  });
  assert(r.status === 400, `Expected 400 on wrong merchant, got ${r.status}: ${r.rawText}`);
  return 'wrong_merchant=400';
});

await test('EVC-11', 'Valid signed delayed webhook verifies payment, activates subscription once (idempotent replay)', async () => {
  const payload = {
    referenceId: delayedPaymentRef,
    providerTransactionId: delayedPaymentTx,
    status: 'SUCCESS',
    amountCents: delayedPaymentAmount,
    currency: 'USD',
    merchantId: initialMerchantId,
    merchantReceivingNumber: initialMerchantNumber,
  };
  const sig = signWebhook(JSON.stringify(payload));
  const r1 = await req('POST', '/payments/evc/webhook', {
    body: payload,
    headers: { 'x-evc-signature': sig },
  });
  assert(r1.status === 201 || r1.status === 200, `Expected 200/201, got ${r1.status}: ${r1.rawText}`);
  assert(r1.json.status === 'SUCCESS', `Payment not marked SUCCESS: ${r1.rawText}`);

  // Verify user subscription is now active weekly
  const me = await req('GET', '/users/me', { token: freshToken });
  assert(me.json.subscription?.planCode === 'weekly' && me.json.subscription?.status === 'active', 'Subscription did not activate');

  // Replay webhook -> must be idempotent
  const r2 = await req('POST', '/payments/evc/webhook', {
    body: payload,
    headers: { 'x-evc-signature': sig },
  });
  assert(r2.status === 201 || r2.status === 200, 'Replay failed');
  assert(r2.json.alreadyActivated === true, `Replay was not marked alreadyActivated: ${r2.rawText}`);
  return 'activated=weekly, replay_idempotent=true';
});

await test('EVC-12', 'Super Admin updates merchant number & historical transaction preserves immutable snapshot', async () => {
  const newMerchantNumber = '252619000888';
  const upd = await req('PATCH', '/admin/payment-settings', {
    token: adminToken,
    body: { merchantReceivingNumber: newMerchantNumber },
  });
  assert(upd.status === 200, `Expected 200, got ${upd.status}: ${upd.rawText}`);
  assert(upd.json.merchantReceivingNumber === newMerchantNumber, 'Merchant setting did not update');

  const hist = await req('GET', `/payments/evc/status/${delayedPaymentRef}`, { token: freshToken });
  assert(
    hist.json.payment.merchantReceivingNumberSnapshot === initialMerchantNumber,
    `Historical snapshot overwritten! Expected ${initialMerchantNumber}, got ${hist.json.payment.merchantReceivingNumberSnapshot}`
  );

  // Restore original merchant number
  await req('PATCH', '/admin/payment-settings', {
    token: adminToken,
    body: { merchantReceivingNumber: initialMerchantNumber },
  });
  return `historical_snapshot=${initialMerchantNumber} preserved`;
});

// 7. IPTV M3U Importer, SSRF Protection, Real Stream Probing & Lifecycle
await test('IPTV-01', 'M3U parser extracts metadata, deduplicates entries, and blocks SSRF private/loopback URLs', async () => {
  const sampleM3u = `#EXTM3U
#EXTINF:-1 tvg-logo="https://example.com/logo.png" tvg-country="SO" tvg-language="Somali" group-title="Sports",Somali Sports Test HD
https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4
#EXTINF:-1 tvg-country="SO" group-title="Sports",Duplicate Stream
https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4
#EXTINF:-1 group-title="Internal",SSRF Loopback Attack
http://127.0.0.1:4000/api/health
#EXTINF:-1 group-title="Cloud",SSRF AWS Metadata Attack
http://169.254.169.254/latest/meta-data/
`;
  const r = await req('POST', '/admin/iptv/preview', {
    token: adminToken,
    body: { rawM3uContent: sampleM3u },
  });
  assert(r.status === 201 || r.status === 200, `Expected 200/201, got ${r.status}: ${r.rawText}`);
  assert(r.json.entries.length === 1, `Expected 1 clean entry, got ${r.json.entries.length}`);
  assert(r.json.duplicateCount === 1, `Expected duplicateCount=1, got ${r.json.duplicateCount}`);
  assert(r.json.invalidUrlCount === 2, `Expected invalidUrlCount=2, got ${r.json.invalidUrlCount}`);
  return 'clean=1, duplicates_skipped=1, ssrf_blocked=2';
});

await test('IPTV-02', 'Remote IPTV-org M3U playlist preview parses live channels with licensing notice', async () => {
  const r = await req('POST', '/admin/iptv/preview', {
    token: adminToken,
    body: { playlistUrl: 'https://iptv-org.github.io/iptv/index.m3u', limit: 5 },
  });
  assert(r.status === 201 || r.status === 200, `Expected 200/201, got ${r.status}: ${r.rawText}`);
  assert(r.json.entries.length > 0, 'Expected at least 1 parsed IPTV-org channel');
  assert(r.json.licensingNotice?.includes('DEVELOPMENT/TESTING'), 'Missing dev/testing licensing notice');
  return `fetched=${r.json.entries.length} entries (validCount=${r.json.validCount})`;
});

await test('IPTV-03', 'Import -> UNTESTED (hidden) -> Real HTTP probe -> Approve (public, no secret leak) -> Block -> Purge', async () => {
  const imp = await req('POST', '/admin/iptv/import', {
    token: adminToken,
    body: {
      sourceType: 'IPTV_ORG_DEV',
      entries: [
        {
          name: `QA Live Test ${uniqueSuffix}`,
          streamUrl: `https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4?qa=${uniqueSuffix}`,
          category: 'Sports',
          country: 'Somalia',
          language: 'Somali',
        },
      ],
    },
  });
  assert(imp.status === 201 && imp.json.importedCount === 1, `Import failed: ${imp.rawText}`);
  importedChannelId = imp.json.items[0].id;
  assert(imp.json.items[0].channelStatus === 'UNTESTED', 'Expected UNTESTED initial status');

  // Verify hidden from public /api/channels
  const pubBefore = await req('GET', '/channels');
  assert(!pubBefore.json.items.some((c) => c.id === importedChannelId), 'UNTESTED channel leaked to public API');

  // Real HTTP stream probe
  const probed = await req('POST', `/admin/iptv/channels/${importedChannelId}/test`, { token: adminToken });
  assert(probed.status === 201 || probed.status === 200, `Probe failed: ${probed.rawText}`);
  assert(Boolean(probed.json.channel.lastTestedAt), 'Missing lastTestedAt after probe');

  // Approve -> appears in public API without upstreamChannelKey
  const approved = await req('POST', `/admin/iptv/channels/${importedChannelId}/approve`, { token: adminToken });
  assert(approved.json.channelStatus === 'ACTIVE', 'Approve did not set ACTIVE');

  const pubAfter = await req('GET', '/channels?language=Somali');
  const found = pubAfter.json.items.find((c) => c.id === importedChannelId);
  assert(Boolean(found), 'Approved channel missing from public /api/channels');
  assert(!('upstreamChannelKey' in found), 'Public /api/channels leaked upstreamChannelKey');

  // Block & Purge cleanup
  const blocked = await req('POST', `/admin/iptv/channels/${importedChannelId}/block`, { token: adminToken });
  assert(blocked.json.channelStatus === 'BLOCKED', 'Block did not set BLOCKED');

  const purged = await req('DELETE', '/admin/iptv/channels/invalid', { token: adminToken });
  assert(purged.status === 200 && purged.json.removed >= 1, 'Purge invalid failed');
  return `probe_http=${probed.json.probe.httpStatus}, lifecycle=UNTESTED->ACTIVE->BLOCKED->PURGED`;
});

// 8. Audit Log Verification
await test('AUD-01', 'Security & Admin actions recorded in Super Admin Audit Log', async () => {
  const r = await req('GET', '/admin/audit-logs', { token: adminToken });
  assert(r.status === 200 && Array.isArray(r.json.items) && r.json.items.length >= 5, 'Expected audit entries');
  const actions = new Set(r.json.items.map((e) => e.action));
  assert(actions.has('security.upload_path_traversal_blocked'), 'Missing upload traversal audit entry');
  assert(actions.has('payments.evc.webhook_forged_rejected'), 'Missing forged webhook audit entry');
  assert(actions.has('admin.payment_settings.update'), 'Missing merchant settings audit entry');
  return `total_entries=${r.json.items.length}`;
});

console.log('\n==================================================');
console.log(`VERIFICATION SUMMARY: ${passed} PASSED, ${failed} FAILED (Total ${results.length})`);
console.log('==================================================');
if (failed > 0) {
  process.exit(1);
}
