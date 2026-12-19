import Link from 'next/link';
import { formatSkillSlug, getHotSkills, getSkillHref } from '../../lib/skills';
import { PageHeader } from '../../components/PageHeader';
import { EmptyState } from '../../components/EmptyState';

export default async function HotSkillsPage() {
    const skills = await getHotSkills();

    return (
        <main className="flex-1 flex flex-col min-h-0 overflow-hidden">
            <PageHeader
                title="Hot Skills"
                icon="local_fire_department"
                iconClassName="text-status-orange"
                badge={
                    <span className="mono-label text-status-orange bg-status-orange-soft border border-status-orange-border px-1.5 py-0.5 rounded">
                        HOT
                    </span>
                }
                metadata={`${skills.length} HOT`}
            />

            {/* Content — 2 column cards */}
            <div className="flex-1 overflow-y-auto p-4">
                {skills.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {skills.map((skill) => (
                            <Link
                                key={formatSkillSlug(skill)}
                                href={getSkillHref(skill)}
                                className="group tech-card rounded-md p-4 hover:border-status-orange transition-colors"
                            >
                                <div className="flex items-start justify-between gap-2">
                                    <div className="min-w-0">
                                        <h2 className="font-semibold text-text-primary group-hover:text-status-orange transition-colors text-sm truncate">
                                            {skill.name}
                                        </h2>
                                        <p className="text-xs text-text-secondary font-mono mt-0.5 truncate">
                                            {skill.owner}/{skill.repo}
                                        </p>
                                    </div>
                                    <span className="text-xs mono-num text-status-orange shrink-0 flex items-center gap-0.5">
                                        <span className="material-icons-outlined text-[13px]" aria-hidden="true">
                                            local_fire_department
                                        </span>
                                        #{skill.rank}
                                    </span>
                                </div>

                                <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-border/70">
                                    <span className="text-xs mono-num font-semibold text-text-primary flex items-center gap-1.5">
                                        <span className="material-icons-outlined text-[15px] text-text-muted" aria-hidden="true">
                                            download
                                        </span>
                                        {skill.downloads}
                                    </span>
                                    <span
                                        className="material-icons-outlined text-[16px] text-text-muted group-hover:text-status-orange transition-colors"
                                        aria-hidden="true"
                                    >
                                        arrow_forward
                                    </span>
                                </div>
                            </Link>
                        ))}
                    </div>
                ) : (
                    <div className="p-6 flex items-center justify-center">
                        <EmptyState
                            icon="local_fire_department"
                            title="No hot skills available"
                            description="Hot rankings could not be loaded right now. Browse the full catalog instead."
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
