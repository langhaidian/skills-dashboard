'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import clsx from 'clsx';
import { GIST_FILENAME } from '../lib/gist-sync';
import type { Locale, TranslationKey, TranslationParams } from '../lib/i18n';
import { useCloudSync } from './CloudSyncProvider';
import { useLocale } from './LocaleProvider';

function GitHubMark({ className = 'w-3.5 h-3.5' }: { className?: string }) {
    return (
        <svg
            viewBox="0 0 24 24"
            fill="currentColor"
            className={className}
            aria-hidden="true"
        >
            <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
        </svg>
    );
}

function formatSyncTime(
    iso: string | null,
    t: (key: TranslationKey, params?: TranslationParams) => string,
    locale: Locale
): string {
    if (!iso) return t('cloudSync.ready');
    const ms = Date.parse(iso);
    if (Number.isNaN(ms)) return t('cloudSync.statusSynced');
    const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
    if (diffSec < 60) return t('sync.justNow');
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return t('sync.minutesAgo', { count: diffMin });
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return t('sync.hoursAgo', { count: diffHr });
    return new Date(ms).toLocaleDateString(locale === 'zh' ? 'zh-CN' : 'en-US');
}

const AUTH_ERROR_KEYS: Record<string, TranslationKey> = {
    not_configured: 'cloudSync.authErrorNotConfigured',
    access_denied: 'cloudSync.authErrorAccessDenied',
    invalid_state: 'cloudSync.authErrorInvalidState',
    missing_code: 'cloudSync.authErrorMissingCode',
    oauth_failed: 'cloudSync.authErrorOauthFailed',
};

function buildLoginHref(returnTo: string): string {
    return `/api/auth/github/login?returnTo=${encodeURIComponent(returnTo || '/workspace')}`;
}

/**
 * Compact Cursor IDE-style account & cloud sync control for the TopBar.
 */
export function SyncAccountMenu() {
    const pathname = usePathname();
    const { locale, t } = useLocale();
    const {
        configured,
        authenticated,
        user,
        syncStatus,
        lastSyncedAt,
        gistUrl,
        error,
        syncNow,
        signOut,
    } = useCloudSync();

    const [menuOpen, setMenuOpen] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!menuOpen) return;

        const handleOutsideClick = (event: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
                setMenuOpen(false);
            }
        };
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setMenuOpen(false);
            }
        };

        document.addEventListener('mousedown', handleOutsideClick);
        document.addEventListener('keydown', handleKeyDown);
        return () => {
            document.removeEventListener('mousedown', handleOutsideClick);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [menuOpen]);

    const handleSignInClick = () => {
        const currentPath =
            typeof window !== 'undefined'
                ? `${window.location.pathname}${window.location.search}`
                : pathname || '/workspace';
        window.location.assign(buildLoginHref(currentPath));
    };

    // Loading state
    if (syncStatus === 'loading') {
        return (
            <div
                className="h-7 w-20 rounded-md bg-surface border border-border animate-pulse"
                aria-label={t('cloudSync.checkingSessionAria')}
            />
        );
    }

    // Configured & signed out -> direct GitHub Sign In button
    if (configured && !authenticated) {
        return (
            <button
                type="button"
                onClick={handleSignInClick}
                className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md bg-surface border border-border hover:border-border-strong hover:bg-surface-hover text-xs font-mono text-text-primary transition-colors cursor-pointer whitespace-nowrap"
                title={t('cloudSync.signInTitle')}
            >
                <GitHubMark className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden md:inline">{t('cloudSync.signInShort')}</span>
            </button>
        );
    }

    // Unconfigured OR Authenticated -> compact pill with dropdown popover
    const statusDotClass =
        syncStatus === 'synced'
            ? 'bg-status-emerald'
            : syncStatus === 'syncing'
                ? 'bg-accent animate-pulse'
                : syncStatus === 'error'
                    ? 'bg-status-red'
                    : 'bg-text-muted';

    const statusShortLabel =
        syncStatus === 'unconfigured'
            ? t('cloudSync.localOnly')
            : syncStatus === 'syncing'
                ? t('cloudSync.statusSyncing')
                : syncStatus === 'error'
                    ? t('cloudSync.statusError')
                    : t('cloudSync.statusSynced');

    return (
        <div ref={containerRef} className="relative">
            <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                title={
                    syncStatus === 'unconfigured'
                        ? t('cloudSync.localOnlyTitle')
                        : authenticated && user
                            ? `@${user.login} · ${statusShortLabel}`
                            : statusShortLabel
                }
                className={clsx(
                    'inline-flex items-center gap-1.5 h-7 px-2 rounded-md border text-xs font-mono transition-colors cursor-pointer whitespace-nowrap',
                    syncStatus === 'error'
                        ? 'bg-status-red-soft border-status-red-border text-status-red'
                        : 'bg-surface border-border hover:border-border-strong hover:bg-surface-hover text-text-secondary hover:text-text-primary'
                )}
            >
                {authenticated && user?.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                        src={user.avatarUrl}
                        alt={user.login}
                        width={16}
                        height={16}
                        referrerPolicy="no-referrer"
                        className="w-4 h-4 rounded-full border border-border shrink-0"
                    />
                ) : (
                    <span className={clsx('h-2 w-2 rounded-full shrink-0', statusDotClass)} aria-hidden="true" />
                )}

                {authenticated && user ? (
                    <>
                        <span className="hidden lg:inline text-text-primary max-w-[100px] truncate">
                            @{user.login}
                        </span>
                        <span className={clsx('h-1.5 w-1.5 rounded-full shrink-0', statusDotClass)} aria-hidden="true" />
                    </>
                ) : (
                    <span className="hidden md:inline text-[11px]">{statusShortLabel}</span>
                )}
            </button>

            {menuOpen && (
                <div
                    role="menu"
                    className="absolute right-0 mt-1.5 w-72 rounded-md bg-surface-elevated border border-border-strong shadow-xl z-50 overflow-hidden"
                >
                    {authenticated && user ? (
                        <>
                            <div className="px-3 py-2.5 border-b border-border bg-chrome/60 flex items-center gap-2.5">
                                {user.avatarUrl ? (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img
                                        src={user.avatarUrl}
                                        alt={user.login}
                                        width={28}
                                        height={28}
                                        referrerPolicy="no-referrer"
                                        className="w-7 h-7 rounded-full border border-border shrink-0"
                                    />
                                ) : (
                                    <div className="w-7 h-7 rounded-full bg-accent-soft text-accent border border-accent/30 flex items-center justify-center font-mono text-xs font-bold shrink-0">
                                        {user.login.slice(0, 1).toUpperCase()}
                                    </div>
                                )}
                                <div className="min-w-0 flex-1">
                                    <div className="text-xs font-semibold text-text-primary truncate">
                                        {user.name || user.login}
                                    </div>
                                    <div className="text-[11px] font-mono text-text-secondary truncate">
                                        @{user.login}
                                    </div>
                                </div>
                                <span
                                    className={clsx(
                                        'px-1.5 py-0.5 rounded border text-[10px] font-mono shrink-0 whitespace-nowrap',
                                        syncStatus === 'synced'
                                            ? 'bg-status-emerald-soft border-status-emerald-border text-status-emerald'
                                            : syncStatus === 'syncing'
                                                ? 'bg-accent-soft border-accent/30 text-accent'
                                                : 'bg-status-red-soft border-status-red-border text-status-red'
                                    )}
                                >
                                    {statusShortLabel}
                                </span>
                            </div>

                            <div className="px-3 py-2.5 space-y-2 border-b border-border text-[11px]">
                                <div className="flex items-center justify-between gap-2 font-mono text-text-secondary">
                                    <span>{t('cloudSync.privateGist')}</span>
                                    <span className="text-text-muted">{formatSyncTime(lastSyncedAt, t, locale)}</span>
                                </div>
                                <div className="text-[11px] font-mono text-text-muted truncate" title={GIST_FILENAME}>
                                    {GIST_FILENAME}
                                </div>
                                {error && (
                                    <div className="p-2 rounded bg-status-red-soft border border-status-red-border text-status-red text-[11px] leading-snug">
                                        {error}
                                    </div>
                                )}
                                {gistUrl && (
                                    <a
                                        href={gistUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 text-[11px] font-mono text-accent hover:underline"
                                    >
                                        <span>{t('cloudSync.viewPrivateGist')}</span>
                                        <span className="material-icons-outlined text-[13px]" aria-hidden="true">
                                            open_in_new
                                        </span>
                                    </a>
                                )}
                            </div>

                            <div className="p-1.5 space-y-1">
                                <button
                                    type="button"
                                    disabled={syncStatus === 'syncing'}
                                    onClick={() => {
                                        void syncNow();
                                    }}
                                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded text-xs font-mono text-text-primary hover:bg-surface-hover disabled:opacity-50 transition-colors cursor-pointer"
                                >
                                    <span
                                        className={clsx(
                                            'material-icons-outlined text-[15px]',
                                            syncStatus === 'syncing' && 'animate-spin'
                                        )}
                                        aria-hidden="true"
                                    >
                                        sync
                                    </span>
                                    <span>{syncStatus === 'error' ? t('cloudSync.retrySync') : t('cloudSync.syncNow')}</span>
                                </button>

                                <Link
                                    href="/workspace"
                                    onClick={() => setMenuOpen(false)}
                                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded text-xs font-mono text-text-secondary hover:text-text-primary hover:bg-surface-hover transition-colors"
                                >
                                    <span className="material-icons-outlined text-[15px]" aria-hidden="true">
                                        workspaces
                                    </span>
                                    <span>{t('nav.myWorkspace')}</span>
                                </Link>

                                <button
                                    type="button"
                                    onClick={() => {
                                        setMenuOpen(false);
                                        void signOut();
                                    }}
                                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded text-xs font-mono text-status-red hover:bg-status-red-soft transition-colors cursor-pointer"
                                >
                                    <span className="material-icons-outlined text-[15px]" aria-hidden="true">
                                        logout
                                    </span>
                                    <span>{t('cloudSync.signOut')}</span>
                                </button>
                            </div>
                        </>
                    ) : (
                        <div className="p-3 space-y-2.5">
                            <div className="flex items-center justify-between gap-2">
                                <span className="mono-label text-text-secondary">{t('cloudSync.title')}</span>
                                <span className="px-1.5 py-0.5 rounded border border-border bg-background text-[10px] font-mono text-text-muted whitespace-nowrap">
                                    {t('cloudSync.localOnly')}
                                </span>
                            </div>
                            <p className="text-xs text-text-secondary leading-relaxed">
                                {t('cloudSync.unconfiguredDescPrefix')}
                                <code className="font-mono text-text-primary">GITHUB_CLIENT_ID</code>,{' '}
                                <code className="font-mono text-text-primary">GITHUB_CLIENT_SECRET</code>
                                {t('cloudSync.unconfiguredDescAnd')}
                                <code className="font-mono text-text-primary">AUTH_SECRET</code>
                                {t('cloudSync.unconfiguredDescSuffix')}
                            </p>
                            <Link
                                href="/workspace"
                                onClick={() => setMenuOpen(false)}
                                className="inline-flex items-center gap-1.5 text-xs font-mono text-accent hover:underline"
                            >
                                <span>{t('cloudSync.manageLocalLink')}</span>
                            </Link>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}

/**
 * Compact Cursor IDE-style Cloud Sync status bar for the /workspace page.
 */
export function WorkspaceCloudSyncBar() {
    const searchParams = useSearchParams();
    const { locale, t } = useLocale();
    const authErrorCode = searchParams.get('auth_error');
    const [dismissedError, setDismissedError] = useState<string | null>(null);

    const {
        configured,
        authenticated,
        user,
        syncStatus,
        lastSyncedAt,
        gistUrl,
        error,
        syncNow,
        signOut,
    } = useCloudSync();

    const visibleAuthError =
        authErrorCode && authErrorCode !== dismissedError
            ? t(AUTH_ERROR_KEYS[authErrorCode] ?? 'cloudSync.authErrorFallback')
            : null;

    return (
        <section aria-label={t('cloudSync.statusBarAria')} className="space-y-2">
            {visibleAuthError && (
                <div
                    role="alert"
                    className="flex items-center justify-between gap-3 px-3.5 py-2 rounded-md border bg-status-amber-soft border-status-amber-border text-status-amber text-xs font-mono"
                >
                    <div className="flex items-center gap-2 min-w-0">
                        <span className="material-icons-outlined text-[15px] shrink-0" aria-hidden="true">
                            warning_amber
                        </span>
                        <span className="truncate">{visibleAuthError}</span>
                    </div>
                    <button
                        type="button"
                        onClick={() => setDismissedError(authErrorCode)}
                        aria-label={t('cloudSync.dismissAuthErrorAria')}
                        className="opacity-80 hover:opacity-100 cursor-pointer shrink-0"
                    >
                        <span className="material-icons-outlined text-[15px]" aria-hidden="true">
                            close
                        </span>
                    </button>
                </div>
            )}

            <div className="tech-card rounded-md px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3">
                {syncStatus === 'loading' ? (
                    <div className="flex items-center gap-2 text-xs font-mono text-text-muted">
                        <span className="h-2 w-2 rounded-full bg-text-muted animate-pulse" aria-hidden="true" />
                        <span>{t('cloudSync.checkingStatus')}</span>
                    </div>
                ) : !configured ? (
                    <>
                        <div className="flex items-center gap-2.5 min-w-0">
                            <span
                                className="material-icons-outlined text-[18px] text-text-muted shrink-0"
                                aria-hidden="true"
                            >
                                cloud_off
                            </span>
                            <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-xs font-semibold text-text-primary">
                                        {t('cloudSync.localModeTitle')}
                                    </span>
                                    <span className="px-1.5 py-0.5 rounded border border-border bg-background text-[10px] font-mono text-text-muted whitespace-nowrap">
                                        {t('cloudSync.unconfiguredBadge')}
                                    </span>
                                </div>
                                <p className="text-[11px] text-text-secondary mt-0.5">
                                    {t('cloudSync.localModeDesc')}
                                </p>
                            </div>
                        </div>
                    </>
                ) : !authenticated ? (
                    <>
                        <div className="flex items-center gap-2.5 min-w-0">
                            <span
                                className="material-icons-outlined text-[18px] text-accent shrink-0"
                                aria-hidden="true"
                            >
                                cloud_sync
                            </span>
                            <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-xs font-semibold text-text-primary">
                                        {t('cloudSync.gistSyncTitle')}
                                    </span>
                                    <span className="px-1.5 py-0.5 rounded border border-border bg-background text-[10px] font-mono text-text-muted whitespace-nowrap">
                                        {t('cloudSync.localOnly')}
                                    </span>
                                </div>
                                <p className="text-[11px] text-text-secondary mt-0.5">
                                    {t('cloudSync.signInPrompt', { filename: GIST_FILENAME })}
                                </p>
                            </div>
                        </div>
                        <a
                            href={buildLoginHref('/workspace')}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-accent hover:bg-accent-hover text-accent-fg text-xs font-mono font-medium transition-colors shrink-0 whitespace-nowrap"
                        >
                            <GitHubMark className="w-3.5 h-3.5 shrink-0" />
                            <span>{t('cloudSync.signInWithGitHub')}</span>
                        </a>
                    </>
                ) : (
                    <>
                        <div className="flex items-center gap-2.5 min-w-0">
                            {user?.avatarUrl ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                    src={user.avatarUrl}
                                    alt={user.login}
                                    width={28}
                                    height={28}
                                    referrerPolicy="no-referrer"
                                    className="w-7 h-7 rounded-full border border-border shrink-0"
                                />
                            ) : (
                                <span
                                    className="material-icons-outlined text-[18px] text-status-emerald shrink-0"
                                    aria-hidden="true"
                                >
                                    cloud_done
                                </span>
                            )}
                            <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-xs font-semibold text-text-primary">
                                        @{user?.login}
                                    </span>
                                    <span
                                        className={clsx(
                                            'inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-mono whitespace-nowrap',
                                            syncStatus === 'synced'
                                                ? 'bg-status-emerald-soft border-status-emerald-border text-status-emerald'
                                                : syncStatus === 'syncing'
                                                    ? 'bg-accent-soft border-accent/30 text-accent'
                                                    : 'bg-status-red-soft border-status-red-border text-status-red'
                                        )}
                                    >
                                        <span
                                            className={clsx(
                                                'h-1.5 w-1.5 rounded-full',
                                                syncStatus === 'synced'
                                                    ? 'bg-status-emerald'
                                                    : syncStatus === 'syncing'
                                                        ? 'bg-accent animate-pulse'
                                                        : 'bg-status-red'
                                            )}
                                            aria-hidden="true"
                                        />
                                        <span>
                                            {syncStatus === 'syncing'
                                                ? t('cloudSync.statusSyncing')
                                                : syncStatus === 'error'
                                                    ? t('cloudSync.statusError')
                                                    : t('cloudSync.syncedAt', {
                                                        time: formatSyncTime(lastSyncedAt, t, locale),
                                                    })}
                                        </span>
                                    </span>
                                </div>
                                <div className="text-[11px] font-mono text-text-secondary mt-0.5 flex flex-wrap items-center gap-2">
                                    {error ? (
                                        <span className="text-status-red">{error}</span>
                                    ) : (
                                        <>
                                            <span>{t('cloudSync.privateGistFile', { filename: GIST_FILENAME })}</span>
                                            {gistUrl && (
                                                <a
                                                    href={gistUrl}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="text-accent hover:underline inline-flex items-center gap-0.5"
                                                >
                                                    <span>{t('common.open')}</span>
                                                    <span className="material-icons-outlined text-[12px]" aria-hidden="true">
                                                        open_in_new
                                                    </span>
                                                </a>
                                            )}
                                        </>
                                    )}
                                </div>
                            </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                            <button
                                type="button"
                                disabled={syncStatus === 'syncing'}
                                onClick={() => {
                                    void syncNow();
                                }}
                                className={clsx(
                                    'inline-flex items-center gap-1 px-2.5 py-1 text-xs font-mono rounded-md border transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap',
                                    syncStatus === 'error'
                                        ? 'bg-status-red-soft border-status-red-border text-status-red hover:opacity-90'
                                        : 'bg-surface border-border hover:border-border-strong hover:bg-surface-hover text-text-primary'
                                )}
                            >
                                <span
                                    className={clsx(
                                        'material-icons-outlined text-[14px]',
                                        syncStatus === 'syncing' && 'animate-spin'
                                    )}
                                    aria-hidden="true"
                                >
                                    sync
                                </span>
                                <span>{syncStatus === 'error' ? t('cloudSync.retry') : t('cloudSync.syncNow')}</span>
                            </button>

                            <button
                                type="button"
                                onClick={() => {
                                    void signOut();
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-mono rounded-md bg-surface border border-border hover:border-status-red-border hover:bg-status-red-soft text-text-secondary hover:text-status-red transition-colors cursor-pointer whitespace-nowrap"
                            >
                                <span className="material-icons-outlined text-[14px]" aria-hidden="true">
                                    logout
                                </span>
                                <span>{t('cloudSync.signOut')}</span>
                            </button>
                        </div>
                    </>
                )}
            </div>
        </section>
    );
}
