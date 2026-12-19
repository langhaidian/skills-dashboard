import { NextRequest, NextResponse } from 'next/server';
import {
    OAUTH_STATE_COOKIE_NAME,
    SESSION_COOKIE_NAME,
    SESSION_TTL_MS,
    createSessionPayload,
    encryptSession,
    exchangeCodeForAccessToken,
    fetchGitHubUser,
    getAuthCookieOptions,
    getGitHubAuthConfig,
    resolveAppOrigin,
    verifyOAuthStateCookie,
} from '../../../../../lib/github-auth';

export const dynamic = 'force-dynamic';

function redirectWithError(origin: string, returnTo: string, errorCode: string): NextResponse {
    const url = new URL(returnTo, origin);
    url.searchParams.set('auth_error', errorCode);
    const response = NextResponse.redirect(url);
    response.cookies.set(OAUTH_STATE_COOKIE_NAME, '', getAuthCookieOptions(0));
    return response;
}

export async function GET(request: NextRequest) {
    const origin = resolveAppOrigin(request);
    const config = getGitHubAuthConfig();

    if (!config) {
        return redirectWithError(origin, '/workspace', 'not_configured');
    }

    const { searchParams } = new URL(request.url);
    const oauthError = searchParams.get('error');
    const code = searchParams.get('code')?.trim() || '';
    const state = searchParams.get('state')?.trim() || '';
    const stateCookie = request.cookies.get(OAUTH_STATE_COOKIE_NAME)?.value;

    const stateCheck = verifyOAuthStateCookie(stateCookie, state, config.authSecret);

    if (oauthError) {
        const target = stateCheck.valid ? stateCheck.returnTo : '/workspace';
        return redirectWithError(origin, target, oauthError === 'access_denied' ? 'access_denied' : 'oauth_failed');
    }

    if (!stateCheck.valid) {
        return redirectWithError(origin, '/workspace', 'invalid_state');
    }

    if (!code) {
        return redirectWithError(origin, stateCheck.returnTo, 'missing_code');
    }

    try {
        const redirectUri = `${origin}/api/auth/github/callback`;
        const accessToken = await exchangeCodeForAccessToken({
            clientId: config.clientId,
            clientSecret: config.clientSecret,
            code,
            redirectUri,
        });

        const user = await fetchGitHubUser(accessToken);
        const sessionPayload = createSessionPayload(accessToken, user);
        const sealedSession = encryptSession(sessionPayload, config.authSecret);

        const destination = new URL(stateCheck.returnTo, origin);
        const response = NextResponse.redirect(destination);

        response.cookies.set(
            SESSION_COOKIE_NAME,
            sealedSession,
            getAuthCookieOptions(Math.floor(SESSION_TTL_MS / 1000))
        );
        response.cookies.set(OAUTH_STATE_COOKIE_NAME, '', getAuthCookieOptions(0));

        return response;
    } catch {
        return redirectWithError(origin, stateCheck.returnTo, 'oauth_failed');
    }
}
