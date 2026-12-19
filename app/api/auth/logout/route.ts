import { NextResponse } from 'next/server';
import {
    OAUTH_STATE_COOKIE_NAME,
    SESSION_COOKIE_NAME,
    getAuthCookieOptions,
} from '../../../../lib/github-auth';

export const dynamic = 'force-dynamic';

export async function POST() {
    const response = NextResponse.json(
        { ok: true },
        { headers: { 'Cache-Control': 'no-store' } }
    );
    response.cookies.set(SESSION_COOKIE_NAME, '', getAuthCookieOptions(0));
    response.cookies.set(OAUTH_STATE_COOKIE_NAME, '', getAuthCookieOptions(0));
    return response;
}
