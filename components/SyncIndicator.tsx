'use client';

import { useEffect, useState } from 'react';
import { useLocale } from './LocaleProvider';
import type { TranslationKey, TranslationParams } from '../lib/i18n';

function formatRelativeTime(
    syncedAt: string,
    t: (key: TranslationKey, params?: TranslationParams) => string
): string {
    const timestamp = new Date(syncedAt).getTime();
    if (Number.isNaN(timestamp)) return t('sync.live').toLowerCase();
    const diff = Math.max(0, Date.now() - timestamp);
    const minutes = Math.floor(diff / 60000);
    if (minutes < 1) return t('sync.justNow');
    if (minutes < 60) return t('sync.minutesAgo', { count: minutes });
    const hours = Math.floor(minutes / 60);
    return t('sync.hoursAgo', { count: hours });
}

export function SyncIndicator({ syncedAt }: { syncedAt?: string }) {
    const { t } = useLocale();
    const [, setTick] = useState(0);

    useEffect(() => {
        if (!syncedAt) return;
        const timer = setInterval(() => {
            setTick((prev) => prev + 1);
        }, 30000);
        return () => clearInterval(timer);
    }, [syncedAt]);

    const relativeTime = syncedAt ? formatRelativeTime(syncedAt, t) : '';
    const label = syncedAt ? t('sync.synced', { time: relativeTime }) : t('sync.live');

    return (
        <div
            className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-surface border border-border mono-num text-[11px] text-text-secondary select-none whitespace-nowrap"
            title={
                syncedAt
                    ? t('sync.lastSyncedTitle', { time: syncedAt })
                    : t('sync.connectedTitle')
            }
        >
            <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-status-emerald opacity-60" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-status-emerald" />
            </span>
            <span className="hidden sm:inline">{label}</span>
        </div>
    );
}
