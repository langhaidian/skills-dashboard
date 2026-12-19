import { NextRequest, NextResponse } from 'next/server';
import {
    SESSION_COOKIE_NAME,
    decryptSession,
    getGitHubAuthConfig,
} from '../../../../lib/github-auth';
import {
    GistSyncError,
    areWorkspaceStatesEqual,
    mergeWorkspaceStates,
    parseWorkspaceJson,
    pullWorkspaceFromGist,
    pushWorkspaceToGist,
} from '../../../../lib/gist-sync';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' };

function authenticateRequest(request: NextRequest) {
    const config = getGitHubAuthConfig();
    if (!config) {
        return {
            errorResponse: NextResponse.json(
                {
                    ok: false,
                    configured: false,
                    error: 'GitHub OAuth is not configured. Running in local-only mode.',
                },
                { status: 503, headers: NO_STORE_HEADERS }
            ),
        };
    }

    const cookieValue = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    const session = decryptSession(cookieValue, config.authSecret);
    if (!session) {
        return {
            errorResponse: NextResponse.json(
                { ok: false, error: 'Not authenticated. Please sign in with GitHub.' },
                { status: 401, headers: NO_STORE_HEADERS }
            ),
        };
    }

    return { session };
}

export async function GET(request: NextRequest) {
    const auth = authenticateRequest(request);
    if (auth.errorResponse) {
        return auth.errorResponse;
    }

    try {
        const result = await pullWorkspaceFromGist(auth.session.accessToken);
        return NextResponse.json(
            {
                ok: true,
                found: result.found,
                gistId: result.gistId,
                gistUrl: result.gistUrl,
                updatedAt: result.updatedAt,
                state: result.state,
            },
            { headers: NO_STORE_HEADERS }
        );
    } catch (err) {
        if (err instanceof GistSyncError) {
            return NextResponse.json(
                { ok: false, error: err.message },
                { status: err.status, headers: NO_STORE_HEADERS }
            );
        }
        return NextResponse.json(
            { ok: false, error: 'Failed to pull workspace from GitHub Gist.' },
            { status: 502, headers: NO_STORE_HEADERS }
        );
    }
}

export async function POST(request: NextRequest) {
    const auth = authenticateRequest(request);
    if (auth.errorResponse) {
        return auth.errorResponse;
    }

    let body: {
        state?: unknown;
        gistId?: string | null;
        mergeWithRemote?: boolean;
    };

    try {
        body = (await request.json()) as {
            state?: unknown;
            gistId?: string | null;
            mergeWithRemote?: boolean;
        };
    } catch {
        return NextResponse.json(
            { ok: false, error: 'Invalid JSON request body.' },
            { status: 400, headers: NO_STORE_HEADERS }
        );
    }

    const parsed = parseWorkspaceJson(JSON.stringify(body.state ?? null));
    if (!parsed.ok) {
        return NextResponse.json(
            { ok: false, error: `Invalid workspace payload: ${parsed.error}` },
            { status: 400, headers: NO_STORE_HEADERS }
        );
    }

    try {
        let stateToPush = parsed.state;
        let targetGistId = typeof body.gistId === 'string' && body.gistId.trim() ? body.gistId.trim() : null;

        if (body.mergeWithRemote) {
            const pulled = await pullWorkspaceFromGist(auth.session.accessToken);
            if (pulled.gistId) {
                targetGistId = pulled.gistId;
            }
            if (pulled.found && pulled.state) {
                stateToPush = mergeWorkspaceStates(parsed.state, pulled.state);
                if (areWorkspaceStatesEqual(stateToPush, pulled.state) && pulled.gistId) {
                    return NextResponse.json(
                        {
                            ok: true,
                            gistId: pulled.gistId,
                            gistUrl: pulled.gistUrl,
                            syncedAt: pulled.updatedAt ?? new Date().toISOString(),
                            created: false,
                            state: stateToPush,
                        },
                        { headers: NO_STORE_HEADERS }
                    );
                }
            }
        }

        const pushed = await pushWorkspaceToGist(
            auth.session.accessToken,
            stateToPush,
            targetGistId
        );

        return NextResponse.json(
            {
                ok: true,
                gistId: pushed.gistId,
                gistUrl: pushed.gistUrl,
                syncedAt: pushed.updatedAt,
                created: pushed.created,
                state: stateToPush,
            },
            { headers: NO_STORE_HEADERS }
        );
    } catch (err) {
        if (err instanceof GistSyncError) {
            return NextResponse.json(
                { ok: false, error: err.message },
                { status: err.status, headers: NO_STORE_HEADERS }
            );
        }
        return NextResponse.json(
            { ok: false, error: 'Failed to sync workspace to GitHub Gist.' },
            { status: 502, headers: NO_STORE_HEADERS }
        );
    }
}
