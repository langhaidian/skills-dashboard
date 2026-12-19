'use client';

import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
} from 'react';
import type { GitHubUser } from '../lib/github-auth';
import {
    areWorkspaceStatesEqual,
    getWorkspaceDataFingerprint,
    hasWorkspaceContent,
    mergeWorkspaceStates,
} from '../lib/gist-sync';
import {
    getWorkspaceSnapshot,
    importWorkspaceState,
    useWorkspace,
    type WorkspaceState,
} from '../lib/workspace-store';

export type CloudSyncStatus =
    | 'loading'
    | 'unconfigured'
    | 'local'
    | 'syncing'
    | 'synced'
    | 'error';

export interface CloudSyncContextValue {
    configured: boolean;
    authenticated: boolean;
    user: GitHubUser | null;
    syncStatus: CloudSyncStatus;
    lastSyncedAt: string | null;
    gistId: string | null;
    gistUrl: string | null;
    error: string | null;
    syncNow: () => Promise<void>;
    signOut: () => Promise<void>;
}

const AUTO_SYNC_DEBOUNCE_MS = 1500;

const CloudSyncContext = createContext<CloudSyncContextValue | null>(null);

interface SessionApiResponse {
    configured: boolean;
    authenticated: boolean;
    user?: GitHubUser;
}

interface PullApiResponse {
    ok: boolean;
    found?: boolean;
    gistId?: string | null;
    gistUrl?: string | null;
    updatedAt?: string | null;
    state?: WorkspaceState | null;
    error?: string;
}

interface PushApiResponse {
    ok: boolean;
    gistId?: string | null;
    gistUrl?: string | null;
    syncedAt?: string | null;
    state?: WorkspaceState | null;
    error?: string;
}

export function CloudSyncProvider({ children }: { children: React.ReactNode }) {
    const workspace = useWorkspace();

    const [configured, setConfigured] = useState(false);
    const [authenticated, setAuthenticated] = useState(false);
    const [user, setUser] = useState<GitHubUser | null>(null);
    const [syncStatus, setSyncStatus] = useState<CloudSyncStatus>('loading');
    const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
    const [gistId, setGistId] = useState<string | null>(null);
    const [gistUrl, setGistUrl] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    const initialSyncDoneRef = useRef(false);
    const lastSyncedFingerprintRef = useRef<string | null>(null);
    const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const syncInFlightRef = useRef(false);
    const gistIdRef = useRef<string | null>(null);

    const clearDebounceTimer = useCallback(() => {
        if (debounceTimerRef.current !== null) {
            clearTimeout(debounceTimerRef.current);
            debounceTimerRef.current = null;
        }
    }, []);

    const pushStateToCloud = useCallback(
        async (
            stateToPush: WorkspaceState,
            options: { mergeWithRemote?: boolean } = {}
        ): Promise<void> => {
            if (syncInFlightRef.current) return;
            syncInFlightRef.current = true;
            setSyncStatus('syncing');
            setError(null);

            try {
                const res = await fetch('/api/workspace/sync', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        state: stateToPush,
                        gistId: gistIdRef.current,
                        mergeWithRemote: Boolean(options.mergeWithRemote),
                    }),
                });

                const data = (await res.json()) as PushApiResponse;

                if (res.status === 401) {
                    setAuthenticated(false);
                    setUser(null);
                    initialSyncDoneRef.current = false;
                    setSyncStatus('error');
                    setError(data.error || 'GitHub session expired. Please sign in again.');
                    return;
                }

                if (!res.ok || !data.ok) {
                    throw new Error(data.error || `Sync failed (HTTP ${res.status})`);
                }

                const finalState = data.state ?? stateToPush;
                const finalFingerprint = getWorkspaceDataFingerprint(finalState);
                lastSyncedFingerprintRef.current = finalFingerprint;

                if (options.mergeWithRemote && data.state) {
                    const currentLocal = getWorkspaceSnapshot();
                    if (!areWorkspaceStatesEqual(currentLocal, data.state)) {
                        importWorkspaceState(data.state, 'replace');
                    }
                }

                if (data.gistId) {
                    gistIdRef.current = data.gistId;
                    setGistId(data.gistId);
                }
                if (data.gistUrl) {
                    setGistUrl(data.gistUrl);
                }
                setLastSyncedAt(data.syncedAt ?? new Date().toISOString());
                setSyncStatus('synced');
                setError(null);
            } catch (err) {
                setSyncStatus('error');
                setError(err instanceof Error ? err.message : 'Cloud sync failed.');
            } finally {
                syncInFlightRef.current = false;
            }
        },
        []
    );

    const runInitialPullAndMerge = useCallback(async () => {
        if (syncInFlightRef.current) return;
        syncInFlightRef.current = true;
        setSyncStatus('syncing');
        setError(null);

        try {
            const res = await fetch('/api/workspace/sync', { cache: 'no-store' });
            const data = (await res.json()) as PullApiResponse;

            if (res.status === 401) {
                setAuthenticated(false);
                setUser(null);
                setSyncStatus('error');
                setError(data.error || 'GitHub session expired. Please sign in again.');
                return;
            }

            if (!res.ok || !data.ok) {
                throw new Error(data.error || `Cloud pull failed (HTTP ${res.status})`);
            }

            const localState = getWorkspaceSnapshot();

            if (data.gistId) {
                gistIdRef.current = data.gistId;
                setGistId(data.gistId);
            }
            if (data.gistUrl) {
                setGistUrl(data.gistUrl);
            }

            if (data.found && data.state) {
                const merged = mergeWorkspaceStates(localState, data.state);
                const mergedFingerprint = getWorkspaceDataFingerprint(merged);
                lastSyncedFingerprintRef.current = mergedFingerprint;

                if (!areWorkspaceStatesEqual(localState, merged)) {
                    importWorkspaceState(merged, 'replace');
                }

                if (!areWorkspaceStatesEqual(merged, data.state)) {
                    // Local had additions or newer updates — push merged state back to Gist
                    const pushRes = await fetch('/api/workspace/sync', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            state: merged,
                            gistId: data.gistId ?? gistIdRef.current,
                            mergeWithRemote: false,
                        }),
                    });
                    const pushData = (await pushRes.json()) as PushApiResponse;
                    if (!pushRes.ok || !pushData.ok) {
                        throw new Error(pushData.error || `Sync push failed (HTTP ${pushRes.status})`);
                    }
                    if (pushData.gistId) {
                        gistIdRef.current = pushData.gistId;
                        setGistId(pushData.gistId);
                    }
                    if (pushData.gistUrl) {
                        setGistUrl(pushData.gistUrl);
                    }
                    setLastSyncedAt(pushData.syncedAt ?? new Date().toISOString());
                } else {
                    setLastSyncedAt(data.updatedAt ?? new Date().toISOString());
                }

                initialSyncDoneRef.current = true;
                setSyncStatus('synced');
                setError(null);
                return;
            }

            // Remote Gist does not exist yet
            if (hasWorkspaceContent(localState)) {
                const pushRes = await fetch('/api/workspace/sync', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        state: localState,
                        gistId: null,
                        mergeWithRemote: false,
                    }),
                });
                const pushData = (await pushRes.json()) as PushApiResponse;
                if (!pushRes.ok || !pushData.ok) {
                    throw new Error(pushData.error || `Failed to create private Gist (HTTP ${pushRes.status})`);
                }
                if (pushData.gistId) {
                    gistIdRef.current = pushData.gistId;
                    setGistId(pushData.gistId);
                }
                if (pushData.gistUrl) {
                    setGistUrl(pushData.gistUrl);
                }
                lastSyncedFingerprintRef.current = getWorkspaceDataFingerprint(localState);
                setLastSyncedAt(pushData.syncedAt ?? new Date().toISOString());
            } else {
                lastSyncedFingerprintRef.current = getWorkspaceDataFingerprint(localState);
            }

            initialSyncDoneRef.current = true;
            setSyncStatus('synced');
            setError(null);
        } catch (err) {
            setSyncStatus('error');
            setError(err instanceof Error ? err.message : 'Initial cloud sync failed.');
        } finally {
            syncInFlightRef.current = false;
        }
    }, []);

    // Load session status on mount
    useEffect(() => {
        let cancelled = false;

        async function bootstrapSession() {
            try {
                const res = await fetch('/api/auth/session', { cache: 'no-store' });
                if (!res.ok) {
                    throw new Error(`Session check failed (HTTP ${res.status})`);
                }
                const data = (await res.json()) as SessionApiResponse;
                if (cancelled) return;

                setConfigured(Boolean(data.configured));

                if (!data.configured) {
                    setAuthenticated(false);
                    setUser(null);
                    setSyncStatus('unconfigured');
                    return;
                }

                if (!data.authenticated || !data.user) {
                    setAuthenticated(false);
                    setUser(null);
                    setSyncStatus('local');
                    return;
                }

                setAuthenticated(true);
                setUser(data.user);
                await runInitialPullAndMerge();
            } catch {
                if (cancelled) return;
                setConfigured(false);
                setAuthenticated(false);
                setUser(null);
                setSyncStatus('unconfigured');
            }
        }

        void bootstrapSession();

        return () => {
            cancelled = true;
            clearDebounceTimer();
        };
    }, [clearDebounceTimer, runInitialPullAndMerge]);

    // Debounced auto-sync whenever local workspace changes while authenticated
    useEffect(() => {
        if (!authenticated || !initialSyncDoneRef.current) {
            return;
        }

        const currentFingerprint = getWorkspaceDataFingerprint(workspace);
        if (currentFingerprint === lastSyncedFingerprintRef.current) {
            return;
        }

        clearDebounceTimer();
        debounceTimerRef.current = setTimeout(() => {
            debounceTimerRef.current = null;
            const latestState = getWorkspaceSnapshot();
            if (getWorkspaceDataFingerprint(latestState) === lastSyncedFingerprintRef.current) {
                return;
            }
            void pushStateToCloud(latestState, { mergeWithRemote: false });
        }, AUTO_SYNC_DEBOUNCE_MS);

        return () => {
            clearDebounceTimer();
        };
    }, [authenticated, workspace, clearDebounceTimer, pushStateToCloud]);

    const syncNow = useCallback(async () => {
        if (!authenticated) return;
        clearDebounceTimer();
        const latestState = getWorkspaceSnapshot();
        await pushStateToCloud(latestState, { mergeWithRemote: true });
        initialSyncDoneRef.current = true;
    }, [authenticated, clearDebounceTimer, pushStateToCloud]);

    const signOut = useCallback(async () => {
        clearDebounceTimer();
        try {
            await fetch('/api/auth/logout', { method: 'POST' });
        } finally {
            setAuthenticated(false);
            setUser(null);
            setGistId(null);
            setGistUrl(null);
            gistIdRef.current = null;
            setLastSyncedAt(null);
            setError(null);
            initialSyncDoneRef.current = false;
            lastSyncedFingerprintRef.current = null;
            setSyncStatus(configured ? 'local' : 'unconfigured');
        }
    }, [clearDebounceTimer, configured]);

    const value = useMemo<CloudSyncContextValue>(
        () => ({
            configured,
            authenticated,
            user,
            syncStatus,
            lastSyncedAt,
            gistId,
            gistUrl,
            error,
            syncNow,
            signOut,
        }),
        [
            configured,
            authenticated,
            user,
            syncStatus,
            lastSyncedAt,
            gistId,
            gistUrl,
            error,
            syncNow,
            signOut,
        ]
    );

    return (
        <CloudSyncContext.Provider value={value}>
            {children}
        </CloudSyncContext.Provider>
    );
}

export function useCloudSync(): CloudSyncContextValue {
    const context = useContext(CloudSyncContext);
    if (!context) {
        throw new Error('useCloudSync must be used within a CloudSyncProvider');
    }
    return context;
}
