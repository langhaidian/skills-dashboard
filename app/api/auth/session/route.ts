import { NextRequest, NextResponse } from 'next/server';
import {
    SESSION_COOKIE_NAME,
    decryptSession,
    getGitHubAuthConfig,
} from '../../../../lib/github-auth';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
    const config = getGitHubAuthConfig();
    const headers = { 'Cache-Control': 'no-store' };

    if (!config) {
        return NextResponse.json(
            { configured: false, authenticated: false },
            { headers }
        );
    }

    const sessionCookie = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    const session = decryptSession(sessionCookie, config.authSecret);

    if (!session) {
        return NextResponse.json(
            { configured: true, authenticated: false },
            { headers }
        );
    }

    // Never expose accessToken to the frontend client
    return NextResponse.json(
        {
            configured: true,
            authenticated: true,
            user: {
                id: session.user.id,
                login: session.user.login,
                name: session.user.name,
                avatarUrl: session.user.avatarUrl,
            },
        },
        { headers }
    );
}
