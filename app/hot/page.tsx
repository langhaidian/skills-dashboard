import { Suspense } from 'react';
import { getHotSkills } from '../../lib/skills';
import { PageHeader } from '../../components/PageHeader';
import { SkillsExplorer } from '../../components/SkillsExplorer';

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
                description="High-momentum community favorites ranked by recent installation velocity."
                metadata={`${skills.length} HOT`}
            />

            <Suspense
                fallback={
                    <div className="flex-1 flex items-center justify-center text-xs font-mono text-text-muted">
                        Loading hot skills...
                    </div>
                }
            >
                <SkillsExplorer
                    skills={skills}
                    variant="hot"
                    defaultView="cards"
                />
            </Suspense>
        </main>
    );
}
