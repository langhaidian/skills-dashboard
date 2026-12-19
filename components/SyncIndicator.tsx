'use client';

import { useEffect, useState } from 'react';

function formatRelativeTime(syncedAt: string): string {
    const timestamp = new Date(syncedAt).getTime();
    if (Number.isNaN(timestamp)) return 'live';
    const diff = Math.max(0, Date.now() - timestamp);
    const minutes = Math.floor(diff / 60000);
    if (minutes < 1) return 'just now';
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    return `${hours}h ago`;
}

export function SyncIndicator({ syncedAt }: { syncedAt?: string }) {
    const [relativeTime, setRelativeTime] = useState<string>(() =>
        syncedAt ? 'just now' : ''
    );

    useEffect(() => {
        if (!syncedAt) return;
        const timer = setInterval(() => {
            setRelativeTime(formatRelativeTime(syncedAt));
        }, 30000);
        return () => clearInterval(timer);
    }, [syncedAt]);

    const label = syncedAt ? `SYNCED ${relativeTime}` : 'LIVE';

    return (
        <div
            className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-surface border border-border mono-num text-[11px] text-text-secondary select-none"
            title={syncedAt ? `Last synced at ${syncedAt}` : 'Connected to skills catalog'}
        >
            <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-status-emerald opacity-60" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-status-emerald" />
            </span>
            <span className="hidden sm:inline">{label}</span>
        </div>
    );
}
