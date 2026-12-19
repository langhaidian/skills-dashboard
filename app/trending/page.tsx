import Link from 'next/link';
import { formatSkillSlug, getSkillHref, getTrendingSkills } from '../../lib/skills';
import { PageHeader } from '../../components/PageHeader';
import { EmptyState } from '../../components/EmptyState';

export default async function TrendingSkillsPage() {
    const skills = await getTrendingSkills();

    return (
        <main className="flex-1 flex flex-col min-h-0 overflow-hidden">
            <PageHeader
                title="Trending Skills"
                icon="trending_up"
                iconClassName="text-status-emerald"
                badge={
                    <span className="mono-num text-[11px] text-status-emerald bg-status-emerald-soft border border-status-emerald-border px-1.5 py-0.5 rounded">
                        24h
                    </span>
                }
                metadata={`${skills.length} TRENDING`}
            />

            {/* Ranked List */}
            <div className="flex-1 overflow-y-auto">
                {skills.length > 0 ? (
                    <div className="divide-y divide-border">
                        {skills.map((skill) => (
                            <Link
                                key={formatSkillSlug(skill)}
                                href={getSkillHref(skill)}
                                className="flex items-center gap-4 px-5 py-2.5 hover:bg-surface-hover/60 transition-colors group"
                            >
                                {/* Rank */}
                                <span className="text-xs mono-num font-semibold text-status-emerald w-8 text-right shrink-0">
                                    #{skill.rank}
                                </span>

                                {/* Trend icon */}
                                <span
                                    className="material-icons-outlined text-status-emerald/75 text-[16px] shrink-0"
                                    aria-hidden="true"
                                >
                                    trending_up
                                </span>

                                {/* Name + Owner */}
                                <div className="flex-1 min-w-0">
                                    <span className="text-sm font-semibold text-text-primary group-hover:text-status-emerald transition-colors truncate block">
                                        {skill.name}
                                    </span>
                                    <span className="text-xs text-text-secondary font-mono truncate block">
                                        {skill.owner}/{skill.repo}
                                    </span>
                                </div>

                                {/* Downloads */}
                                <span className="text-xs mono-num text-text-secondary shrink-0 flex items-center gap-1">
                                    <span className="material-icons-outlined text-[14px] text-text-muted" aria-hidden="true">
                                        download
                                    </span>
                                    {skill.downloads}
                                </span>

                                {/* Arrow */}
                                <span
                                    className="material-icons-outlined text-[16px] text-text-muted group-hover:text-text-primary transition-colors shrink-0"
                                    aria-hidden="true"
                                >
                                    chevron_right
                                </span>
                            </Link>
                        ))}
                    </div>
                ) : (
                    <div className="p-6 flex items-center justify-center">
                        <EmptyState
                            icon="trending_up"
                            title="No trending skills available"
                            description="Trending rankings could not be loaded right now. Browse the full catalog instead."
                            action={
                                <Link
                                    href="/all"
                                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-accent hover:bg-accent-hover text-accent-fg text-xs font-medium transition-colors"
                                >
                                    Browse All Skills
                                </Link>
                            }
                        />
                    </div>
                )}
            </div>
        </main>
    );
}
