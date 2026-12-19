'use client';

import { useLocale } from './LocaleProvider';

interface OwnerStat {
    owner: string;
    count: number;
    percentage: number;
}

const AVATARS = ['🧑‍💻', '🤖', '🚀', '⚡', '🔮', '🎯', '💎', '🌟', '🔥', '🧬'];
const BADGE_COLORS = [
    'bg-status-amber-soft text-status-amber border-status-amber-border',
    'bg-accent-soft text-accent border-accent/25',
    'bg-status-orange-soft text-status-orange border-status-orange-border',
];

export function TopOwners({ owners }: { owners: OwnerStat[] }) {
    const { t } = useLocale();
    const top = owners.slice(0, 8);

    return (
        <div className="tech-card p-3 rounded-md shrink-0">
            <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-semibold text-text-primary">{t('topOwners.title')}</h3>
                <span className="mono-label text-text-muted">{t('topOwners.badge')}</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {top.map((item, i) => (
                    <a
                        key={item.owner}
                        href={`https://skills.sh/${item.owner}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 p-2 rounded-md bg-background/60 border border-border hover:bg-surface-hover transition-colors group cursor-pointer"
                    >
                        {/* Rank badge or avatar */}
                        <div className="shrink-0">
                            {i < 3 ? (
                                <span className={`inline-flex items-center justify-center w-7 h-7 rounded-full text-xs mono-num font-bold border ${BADGE_COLORS[i]}`}>
                                    #{i + 1}
                                </span>
                            ) : (
                                <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-surface border border-border text-sm">
                                    {AVATARS[i % AVATARS.length]}
                                </span>
                            )}
                        </div>

                        {/* Info */}
                        <div className="min-w-0 flex-1">
                            <div className="text-xs font-mono text-text-secondary truncate group-hover:text-text-primary transition-colors">
                                {item.owner}
                            </div>
                            <div className="text-[10px] mono-num text-text-muted">
                                {t('common.skillsCount', { count: item.count })}
                            </div>
                        </div>
                    </a>
                ))}
            </div>
        </div>
    );
}
