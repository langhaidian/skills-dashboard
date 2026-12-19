import { Suspense } from 'react';
import { getTrendingSkills } from '../../lib/skills';
import { PageHeader } from '../../components/PageHeader';
import { SkillsExplorer } from '../../components/SkillsExplorer';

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
                description="Fastest rising agent skills across the ecosystem over the last 24 hours."
                metadata={`${skills.length} TRENDING`}
            />

            <Suspense
                fallback={
                    <div className="flex-1 flex items-center justify-center text-xs font-mono text-text-muted">
                        Loading trending skills...
                    </div>
                }
            >
                <SkillsExplorer
                    skills={skills}
                    variant="trending"
                    defaultView="list"
                />
            </Suspense>
        </main>
    );
}
