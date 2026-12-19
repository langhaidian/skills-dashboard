import crypto from 'node:crypto';

export const SESSION_COOKIE_NAME = 'skills_gh_session';
export const OAUTH_STATE_COOKIE_NAME = 'skills_gh_oauth_state';
export const GITHUB_OAUTH_SCOPE = 'read:user gist';

export const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 days
export const OAUTH_STATE_TTL_MS = 1000 * 60 * 10; // 10 minutes

const TOKEN_VERSION_PREFIX = 'v1.';
const IV_BYTES = 12;
const AUTH_TAG_BYTES = 16;
const SESSION_AAD = Buffer.from('skills-dashboard-session-v1', 'utf8');
const OAUTH_STATE_AAD = Buffer.from('skills-dashboard-oauth-state-v1', 'utf8');

export interface GitHubUser {
    id: number;
    login: string;
    name: string | null;
    avatarUrl: string;
}

export interface GitHubSessionPayload {
    accessToken: string;
    user: GitHubUser;
    issuedAt: number;
    expiresAt: number;
}

export interface OAuthStatePayload {
    state: string;
    returnTo: string;
    expiresAt: number;
}

export interface GitHubAuthEnv {
    GITHUB_CLIENT_ID?: string;
    GITHUB_CLIENT_SECRET?: string;
    AUTH_SECRET?: string;
    APP_URL?: string;
    NEXT_PUBLIC_APP_URL?: string;
    NODE_ENV?: string;
}

export interface GitHubAuthConfig {
    clientId: string;
    clientSecret: string;
    authSecret: string;
}

function readTrimmed(value: string | undefined): string {
    return typeof value === 'string' ? value.trim() : '';
}

export function getGitHubAuthConfig(env: GitHubAuthEnv = process.env): GitHubAuthConfig | null {
    const clientId = readTrimmed(env.GITHUB_CLIENT_ID);
    const clientSecret = readTrimmed(env.GITHUB_CLIENT_SECRET);
    const authSecret = readTrimmed(env.AUTH_SECRET);

    if (!clientId || !clientSecret || !authSecret) {
        return null;
    }

    return { clientId, clientSecret, authSecret };
}

export function isGitHubAuthConfigured(env: GitHubAuthEnv = process.env): boolean {
    return getGitHubAuthConfig(env) !== null;
}

export function deriveEncryptionKey(secret: string): Buffer {
    return crypto.createHash('sha256').update(secret, 'utf8').digest();
}

function sealJson(payload: unknown, secret: string, aad: Buffer): string {
    const key = deriveEncryptionKey(secret);
    const iv = crypto.randomBytes(IV_BYTES);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    cipher.setAAD(aad);

    const plaintext = Buffer.from(JSON.stringify(payload), 'utf8');
    const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
    const authTag = cipher.getAuthTag();

    const combined = Buffer.concat([iv, authTag, ciphertext]);
    return `${TOKEN_VERSION_PREFIX}${combined.toString('base64url')}`;
}

function unsealJson(token: string, secret: string, aad: Buffer): unknown | null {
    if (typeof token !== 'string' || !token.startsWith(TOKEN_VERSION_PREFIX)) {
        return null;
    }

    const encoded = token.slice(TOKEN_VERSION_PREFIX.length);
    if (!encoded) {
        return null;
    }

    let combined: Buffer;
    try {
        combined = Buffer.from(encoded, 'base64url');
    } catch {
        return null;
    }

    if (combined.toString('base64url') !== encoded) {
        return null;
    }

    if (combined.length <= IV_BYTES + AUTH_TAG_BYTES) {
        return null;
    }

    const iv = combined.subarray(0, IV_BYTES);
    const authTag = combined.subarray(IV_BYTES, IV_BYTES + AUTH_TAG_BYTES);
    const ciphertext = combined.subarray(IV_BYTES + AUTH_TAG_BYTES);

    try {
        const key = deriveEncryptionKey(secret);
        const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
        decipher.setAAD(aad);
        decipher.setAuthTag(authTag);

        const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
        return JSON.parse(decrypted.toString('utf8'));
    } catch {
        return null;
    }
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function createSessionPayload(
    accessToken: string,
    user: GitHubUser,
    nowMs = Date.now(),
    ttlMs = SESSION_TTL_MS
): GitHubSessionPayload {
    return {
        accessToken,
        user: {
            id: user.id,
            login: user.login,
            name: user.name ?? null,
            avatarUrl: user.avatarUrl,
        },
        issuedAt: nowMs,
        expiresAt: nowMs + ttlMs,
    };
}

export function encryptSession(payload: GitHubSessionPayload, secret: string): string {
    return sealJson(payload, secret, SESSION_AAD);
}

export function decryptSession(
    token: string | undefined | null,
    secret: string,
    nowMs = Date.now()
): GitHubSessionPayload | null {
    if (!token || !secret) {
        return null;
    }

    const parsed = unsealJson(token, secret, SESSION_AAD);
    if (!isRecord(parsed)) {
        return null;
    }

    if (
        typeof parsed.accessToken !== 'string' ||
        !parsed.accessToken.trim() ||
        typeof parsed.issuedAt !== 'number' ||
        typeof parsed.expiresAt !== 'number' ||
        !Number.isFinite(parsed.expiresAt) ||
        !isRecord(parsed.user)
    ) {
        return null;
    }

    const { user } = parsed;
    if (
        typeof user.id !== 'number' ||
        !Number.isFinite(user.id) ||
        typeof user.login !== 'string' ||
        !user.login.trim() ||
        (user.name !== null && typeof user.name !== 'string') ||
        typeof user.avatarUrl !== 'string'
    ) {
        return null;
    }

    if (nowMs >= parsed.expiresAt) {
        return null;
    }

    return {
        accessToken: parsed.accessToken,
        user: {
            id: user.id,
            login: user.login,
            name: user.name,
            avatarUrl: user.avatarUrl,
        },
        issuedAt: parsed.issuedAt,
        expiresAt: parsed.expiresAt,
    };
}

export function sanitizeReturnTo(raw?: string | null): string {
    if (typeof raw !== 'string') {
        return '/workspace';
    }
    const trimmed = raw.trim();
    if (!trimmed.startsWith('/')) {
        return '/workspace';
    }
    // Reject protocol-relative URLs (//evil.com), backslashes, or control characters
    if (trimmed.startsWith('//') || trimmed.startsWith('/\\') || /[\r\n]/.test(trimmed)) {
        return '/workspace';
    }
    return trimmed;
}

export function generateOAuthState(): string {
    return crypto.randomBytes(32).toString('base64url');
}

export function createOAuthStateCookieValue(
    state: string,
    returnTo: string,
    secret: string,
    nowMs = Date.now(),
    ttlMs = OAUTH_STATE_TTL_MS
): string {
    const payload: OAuthStatePayload = {
        state,
        returnTo: sanitizeReturnTo(returnTo),
        expiresAt: nowMs + ttlMs,
    };
    return sealJson(payload, secret, OAUTH_STATE_AAD);
}

export function timingSafeEqualStrings(a: string, b: string): boolean {
    const bufA = Buffer.from(a, 'utf8');
    const bufB = Buffer.from(b, 'utf8');
    if (bufA.length !== bufB.length) {
        return false;
    }
    return crypto.timingSafeEqual(bufA, bufB);
}

export function verifyOAuthStateCookie(
    cookieValue: string | undefined | null,
    providedState: string | undefined | null,
    secret: string,
    nowMs = Date.now()
): { valid: true; returnTo: string } | { valid: false; reason: string } {
    if (!cookieValue || !providedState || !secret) {
        return { valid: false, reason: 'Missing OAuth state or cookie.' };
    }

    const parsed = unsealJson(cookieValue, secret, OAUTH_STATE_AAD);
    if (!isRecord(parsed)) {
        return { valid: false, reason: 'Invalid or tampered OAuth state cookie.' };
    }

    if (
        typeof parsed.state !== 'string' ||
        typeof parsed.returnTo !== 'string' ||
        typeof parsed.expiresAt !== 'number'
    ) {
        return { valid: false, reason: 'Malformed OAuth state payload.' };
    }

    if (nowMs >= parsed.expiresAt) {
        return { valid: false, reason: 'OAuth state has expired.' };
    }

    if (!timingSafeEqualStrings(parsed.state, providedState)) {
        return { valid: false, reason: 'OAuth state mismatch.' };
    }

    return {
        valid: true,
        returnTo: sanitizeReturnTo(parsed.returnTo),
    };
}

export function getAuthCookieOptions(
    maxAgeSeconds: number,
    env: GitHubAuthEnv = process.env
): {
    httpOnly: true;
    sameSite: 'lax';
    secure: boolean;
    path: '/';
    maxAge: number;
} {
    return {
        httpOnly: true,
        sameSite: 'lax',
        secure: env.NODE_ENV === 'production',
        path: '/',
        maxAge: maxAgeSeconds,
    };
}

export function resolveAppOrigin(request: Request, env: GitHubAuthEnv = process.env): string {
    const configured = readTrimmed(env.APP_URL) || readTrimmed(env.NEXT_PUBLIC_APP_URL);
    if (configured) {
        return configured.replace(/\/+$/, '');
    }

    const forwardedHost = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim();
    const forwardedProto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim();
    if (forwardedHost) {
        const proto = forwardedProto || 'https';
        return `${proto}://${forwardedHost}`;
    }

    return new URL(request.url).origin;
}

export function buildGitHubAuthorizeUrl(params: {
    clientId: string;
    redirectUri: string;
    state: string;
}): string {
    const url = new URL('https://github.com/login/oauth/authorize');
    url.searchParams.set('client_id', params.clientId);
    url.searchParams.set('redirect_uri', params.redirectUri);
    url.searchParams.set('scope', GITHUB_OAUTH_SCOPE);
    url.searchParams.set('state', params.state);
    return url.toString();
}

export async function exchangeCodeForAccessToken(
    params: {
        clientId: string;
        clientSecret: string;
        code: string;
        redirectUri: string;
    },
    fetchImpl: typeof fetch = fetch
): Promise<string> {
    const res = await fetchImpl('https://github.com/login/oauth/access_token', {
        method: 'POST',
        headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            'User-Agent': 'skills-dashboard',
        },
        body: JSON.stringify({
            client_id: params.clientId,
            client_secret: params.clientSecret,
            code: params.code,
            redirect_uri: params.redirectUri,
        }),
    });

    if (!res.ok) {
        throw new Error(`GitHub token exchange failed with HTTP ${res.status}`);
    }

    const data = (await res.json()) as {
        access_token?: string;
        error?: string;
        error_description?: string;
    };

    if (data.error || !data.access_token) {
        throw new Error(data.error_description || data.error || 'Missing GitHub access token');
    }

    return data.access_token;
}

export async function fetchGitHubUser(
    accessToken: string,
    fetchImpl: typeof fetch = fetch
): Promise<GitHubUser> {
    const res = await fetchImpl('https://api.github.com/user', {
        headers: {
            Authorization: `Bearer ${accessToken}`,
            Accept: 'application/vnd.github+json',
            'X-GitHub-Api-Version': '2022-11-28',
            'User-Agent': 'skills-dashboard',
        },
    });

    if (!res.ok) {
        throw new Error(`GitHub user profile fetch failed with HTTP ${res.status}`);
    }

    const data = (await res.json()) as {
        id?: number;
        login?: string;
        name?: string | null;
        avatar_url?: string;
    };

    if (typeof data.id !== 'number' || typeof data.login !== 'string' || !data.login) {
        throw new Error('Invalid GitHub user profile payload');
    }

    return {
        id: data.id,
        login: data.login,
        name: typeof data.name === 'string' && data.name.trim() ? data.name.trim() : null,
        avatarUrl: typeof data.avatar_url === 'string' ? data.avatar_url : '',
    };
}
