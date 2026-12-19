import Link from 'next/link';
import { getSkillHref } from '../lib/skill-slug';

type SkillCardVariant = 'default' | 'trending' | 'hot';

interface SkillCardProps {
    name: string;
    owner: string;
    repo: string;
    rank: number;
    downloads: string | number;
    variant?: SkillCardVariant;
}

const VARIANT_CONFIG = {
    default: {
        hoverBorder: 'hover:border-accent',
        hoverText: 'group-hover:text-accent',
        badgeColor: 'text-text-muted',
        icon: null as string | null,
    },
    trending: {
        hoverBorder: 'hover:border-status-emerald',
        hoverText: 'group-hover:text-status-emerald',
        badgeColor: 'text-status-emerald',
        icon: 'trending_up',
    },
    hot: {
        hoverBorder: 'hover:border-status-orange',
        hoverText: 'group-hover:text-status-orange',
        badgeColor: 'text-status-orange',
        icon: 'local_fire_department',
    },
};

export function SkillCard({
    name,
    owner,
    repo,
    rank,
    downloads,
    variant = 'default',
}: SkillCardProps) {
    const config = VARIANT_CONFIG[variant];

    return (
        <Link
            href={getSkillHref({ owner, repo, name })}
            className={`group tech-card rounded-md p-3.5 flex flex-col justify-between ${config.hoverBorder} hover:bg-surface-hover/40 transition-colors`}
        >
            {/* Top: Name + Rank */}
            <div className="flex justify-between items-start gap-2">
                <div className="min-w-0">
                    <h3
                        className={`font-semibold text-text-primary ${config.hoverText} transition-colors truncate text-sm`}
                        title={name}
                    >
                        {name}
                    </h3>
                    <p className="text-xs text-text-secondary truncate font-mono mt-0.5">
                        {owner}/{repo}
                    </p>
                </div>
                <span className={`text-xs mono-num ${config.badgeColor} shrink-0 flex items-center gap-0.5`}>
                    {config.icon && (
                        <span className="material-icons-outlined text-[12px]" aria-hidden="true">
                            {config.icon}
                        </span>
                    )}
                    #{rank}
                </span>
            </div>

            {/* Bottom: Downloads + Arrow */}
            <div className="flex items-center justify-between mt-3 pt-2 border-t border-border/60">
                <span className="text-xs mono-num font-semibold text-text-primary flex items-center gap-1">
                    <span className="material-icons-outlined text-[14px] text-text-muted" aria-hidden="true">
                        download
                    </span>
                    {downloads}
                </span>

                <span
                    className="material-icons-outlined text-[15px] text-text-muted group-hover:text-text-primary transition-colors"
                    aria-hidden="true"
                >
                    arrow_forward
                </span>
            </div>
        </Link>
    );
}
