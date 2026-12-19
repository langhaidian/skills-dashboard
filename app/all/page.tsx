import { Suspense } from 'react';
import Link from 'next/link';
import { getAllSkills } from '../../lib/skills';
import { getSkillCategory } from '../../lib/categories';
import { PageHeader } from '../../components/PageHeader';
import { SkillsExplorer } from '../../components/SkillsExplorer';

export default async function AllSkillsPage({
    searchParams,
}: {
    searchParams: Promise<{ category?: string }>;
}) {
    const params = await searchParams;
    const activeCategory = getSkillCategory(params.category);
    const allSkills = await getAllSkills();

    return (
        <main className="flex-1 flex flex-col min-h-0 overflow-hidden">
            <PageHeader
                title={activeCategory ? `All Skills · ${activeCategory.label}` : 'All Skills'}
                icon={activeCategory ? activeCategory.icon : 'apps'}
                iconClassName={activeCategory ? 'text-accent' : 'text-text-secondary'}
                badge={allSkills.length}
                description={
                    activeCategory
                        ? activeCategory.description
                        : 'Browse, filter, and inspect the complete skills.sh catalog.'
                }
                actions={
                    activeCategory ? (
                        <Link
                            href="/all"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-surface border border-border hover:border-border-strong hover:bg-surface-hover text-xs font-mono text-text-secondary hover:text-text-primary transition-colors"
                        >
                            <span className="material-icons-outlined text-[14px]" aria-hidden="true">
                                close
                            </span>
                            Clear category
                        </Link>
                    ) : undefined
                }
            />

            <Suspense
                fallback={
                    <div className="flex-1 flex items-center justify-center text-xs font-mono text-text-muted">
                        Loading skills explorer...
                    </div>
                }
            >
                <SkillsExplorer
                    skills={allSkills}
                    variant="all"
                    defaultView="list"
                    initialCategory={activeCategory?.key ?? ''}
                    syncCategoryToUrl
                />
            </Suspense>
        </main>
    );
}
