require('../scripts/register-ts.cjs');

const test = require('node:test');
const assert = require('node:assert/strict');

const {
  GITHUB_OAUTH_SCOPE,
  isGitHubAuthConfigured,
  getGitHubAuthConfig,
  createSessionPayload,
  encryptSession,
  decryptSession,
  generateOAuthState,
  createOAuthStateCookieValue,
  verifyOAuthStateCookie,
  sanitizeReturnTo,
  buildGitHubAuthorizeUrl,
  getAuthCookieOptions,
  resolveAppOrigin,
} = require('../lib/github-auth.ts');

const TEST_SECRET = 'super-secret-auth-key-for-unit-tests-1234567890';

test('isGitHubAuthConfigured gracefully detects missing or incomplete env configuration', () => {
  assert.equal(isGitHubAuthConfigured({}), false);
  assert.equal(
    isGitHubAuthConfigured({
      GITHUB_CLIENT_ID: 'cid',
      GITHUB_CLIENT_SECRET: 'csec',
    }),
    false
  );
  assert.equal(
    isGitHubAuthConfigured({
      GITHUB_CLIENT_ID: 'cid',
      GITHUB_CLIENT_SECRET: '   ',
      AUTH_SECRET: 'sec',
    }),
    false
  );
  assert.equal(
    isGitHubAuthConfigured({
      GITHUB_CLIENT_ID: 'cid',
      GITHUB_CLIENT_SECRET: 'csec',
      AUTH_SECRET: 'sec',
    }),
    true
  );

  const cfg = getGitHubAuthConfig({
    GITHUB_CLIENT_ID: ' cid ',
    GITHUB_CLIENT_SECRET: ' csec ',
    AUTH_SECRET: ' sec ',
  });
  assert.deepEqual(cfg, {
    clientId: 'cid',
    clientSecret: 'csec',
    authSecret: 'sec',
  });
});

test('encryptSession and decryptSession roundtrip preserves token and user profile', () => {
  const now = 1_750_000_000_000;
  const payload = createSessionPayload(
    'gho_secret_token_abc123',
    {
      id: 42,
      login: 'octocat',
      name: 'The Octocat',
      avatarUrl: 'https://avatars.githubusercontent.com/u/42?v=4',
    },
    now,
    60_000
  );

  const sealed = encryptSession(payload, TEST_SECRET);
  assert.ok(sealed.startsWith('v1.'));
  assert.equal(sealed.includes('gho_secret_token_abc123'), false);
  assert.equal(sealed.includes('octocat'), false);

  const decrypted = decryptSession(sealed, TEST_SECRET, now + 30_000);
  assert.deepEqual(decrypted, payload);
});

test('decryptSession rejects tampered ciphertext, wrong secret, malformed tokens, and expired sessions', () => {
  const now = 1_750_000_000_000;
  const payload = createSessionPayload(
    'gho_secret_token_xyz',
    {
      id: 7,
      login: 'alice',
      name: null,
      avatarUrl: 'https://avatars.githubusercontent.com/u/7?v=4',
    },
    now,
    10_000
  );

  const sealed = encryptSession(payload, TEST_SECRET);

  // Wrong secret
  assert.equal(decryptSession(sealed, 'different-secret', now + 1000), null);

  // Expired session
  assert.equal(decryptSession(sealed, TEST_SECRET, now + 10_000), null);
  assert.equal(decryptSession(sealed, TEST_SECRET, now + 20_000), null);

  // Tampered payload byte
  const rawBuf = Buffer.from(sealed.slice('v1.'.length), 'base64url');
  rawBuf[rawBuf.length - 1] ^= 0xff;
  const tampered = `v1.${rawBuf.toString('base64url')}`;
  assert.equal(decryptSession(tampered, TEST_SECRET, now + 1000), null);

  // Tampered authTag byte
  const tagBuf = Buffer.from(sealed.slice('v1.'.length), 'base64url');
  tagBuf[14] ^= 0x01;
  const tamperedTag = `v1.${tagBuf.toString('base64url')}`;
  assert.equal(decryptSession(tamperedTag, TEST_SECRET, now + 1000), null);

  // Malformed / empty tokens
  assert.equal(decryptSession('', TEST_SECRET, now), null);
  assert.equal(decryptSession('v2.abc', TEST_SECRET, now), null);
  assert.equal(decryptSession('not-a-valid-token', TEST_SECRET, now), null);
});

test('OAuth state cookie validates matching state and rejects CSRF mismatch, tampering, or expiration', () => {
  const now = 1_750_000_000_000;
  const state1 = generateOAuthState();
  const state2 = generateOAuthState();
  assert.notEqual(state1, state2);
  assert.ok(state1.length >= 32);

  const cookieVal = createOAuthStateCookieValue(
    state1,
    '/workspace?tab=stacks',
    TEST_SECRET,
    now,
    60_000
  );

  // Valid
  const ok = verifyOAuthStateCookie(cookieVal, state1, TEST_SECRET, now + 5_000);
  assert.deepEqual(ok, { valid: true, returnTo: '/workspace?tab=stacks' });

  // CSRF state mismatch
  const mismatch = verifyOAuthStateCookie(cookieVal, state2, TEST_SECRET, now + 5_000);
  assert.equal(mismatch.valid, false);

  // Expired state
  const expired = verifyOAuthStateCookie(cookieVal, state1, TEST_SECRET, now + 60_001);
  assert.equal(expired.valid, false);

  // Tampered cookie
  const tampered = `${cookieVal}A`;
  const tamperedRes = verifyOAuthStateCookie(tampered, state1, TEST_SECRET, now + 5_000);
  assert.equal(tamperedRes.valid, false);

  // Cross-purpose replay (using session token as OAuth state cookie fails due to AAD)
  const sessionToken = encryptSession(
    createSessionPayload(
      'gho_tok',
      { id: 1, login: 'bob', name: null, avatarUrl: '' },
      now,
      60_000
    ),
    TEST_SECRET
  );
  const crossReplay = verifyOAuthStateCookie(sessionToken, state1, TEST_SECRET, now + 1000);
  assert.equal(crossReplay.valid, false);
});

test('sanitizeReturnTo blocks open redirects and preserves valid relative paths', () => {
  assert.equal(sanitizeReturnTo('/workspace'), '/workspace');
  assert.equal(sanitizeReturnTo('/workspace?tab=favorites'), '/workspace?tab=favorites');
  assert.equal(sanitizeReturnTo('/all?category=ai'), '/all?category=ai');
  assert.equal(sanitizeReturnTo('https://evil.example.com/phish'), '/workspace');
  assert.equal(sanitizeReturnTo('//evil.example.com/phish'), '/workspace');
  assert.equal(sanitizeReturnTo('/\\evil.example.com'), '/workspace');
  assert.equal(sanitizeReturnTo('javascript:alert(1)'), '/workspace');
  assert.equal(sanitizeReturnTo(''), '/workspace');
  assert.equal(sanitizeReturnTo(null), '/workspace');
});

test('buildGitHubAuthorizeUrl, cookie options, and origin resolution follow security defaults', () => {
  const authorizeUrl = new URL(
    buildGitHubAuthorizeUrl({
      clientId: 'client_123',
      redirectUri: 'https://skills.example.com/api/auth/github/callback',
      state: 'state_xyz',
    })
  );
  assert.equal(authorizeUrl.origin, 'https://github.com');
  assert.equal(authorizeUrl.pathname, '/login/oauth/authorize');
  assert.equal(authorizeUrl.searchParams.get('client_id'), 'client_123');
  assert.equal(
    authorizeUrl.searchParams.get('redirect_uri'),
    'https://skills.example.com/api/auth/github/callback'
  );
  assert.equal(authorizeUrl.searchParams.get('scope'), GITHUB_OAUTH_SCOPE);
  assert.equal(authorizeUrl.searchParams.get('state'), 'state_xyz');

  const prodCookie = getAuthCookieOptions(3600, { NODE_ENV: 'production' });
  assert.equal(prodCookie.httpOnly, true);
  assert.equal(prodCookie.sameSite, 'lax');
  assert.equal(prodCookie.secure, true);

  const devCookie = getAuthCookieOptions(3600, { NODE_ENV: 'development' });
  assert.equal(devCookie.secure, false);

  const req = new Request('http://localhost:3000/api/auth/github/login', {
    headers: {
      'x-forwarded-host': 'dashboard.example.com',
      'x-forwarded-proto': 'https',
    },
  });
  assert.equal(resolveAppOrigin(req, {}), 'https://dashboard.example.com');
  assert.equal(
    resolveAppOrigin(req, { APP_URL: 'https://custom.example.com/' }),
    'https://custom.example.com'
  );
});
