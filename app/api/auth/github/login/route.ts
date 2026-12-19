import { NextResponse } from 'next/server';
import {
    OAUTH_STATE_COOKIE_NAME,
    OAUTH_STATE_TTL_MS,
    buildGitHubAuthorizeUrl,
    createOAuthStateCookieValue,
    generateOAuthState,
    getAuthCookieOptions,
    getGitHubAuthConfig,
    resolveAppOrigin,
    sanitizeReturnTo,
} from '../../../../../lib/github-auth';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
    const { searchParams } = new URL(request.url);
    const returnTo = sanitizeReturnTo(searchParams.get('returnTo'));
    const origin = resolveAppOrigin(request);
    const config = getGitHubAuthConfig();

    if (!config) {
        const fallbackUrl = new URL(returnTo, origin);
        fallbackUrl.searchParams.set('auth_error', 'not_configured');
        return NextResponse.redirect(fallbackUrl);
    }

    const state = generateOAuthState();
    const stateCookieValue = createOAuthStateCookieValue(
        state,
        returnTo,
        config.authSecret
    );
    const redirectUri = `${origin}/api/auth/github/callback`;
    const authorizeUrl = buildGitHubAuthorizeUrl({
        clientId: config.clientId,
        redirectUri,
        state,
    });

    const response = NextResponse.redirect(authorizeUrl);
    response.cookies.set(
        OAUTH_STATE_COOKIE_NAME,
        stateCookieValue,
        getAuthCookieOptions(Math.floor(OAUTH_STATE_TTL_MS / 1000))
    );
    return response;
}
