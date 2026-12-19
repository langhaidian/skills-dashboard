import Link from 'next/link';
import { formatSkillSlug, getAllSkills } from '../../lib/skills';
import { getSkillCategory, matchesSkillCategory } from '../../lib/categories';
import { SkillCard } from '../../components/SkillCard';
import { PageHeader } from '../../components/PageHeader';
import { EmptyState } from '../../components/EmptyState';

const ITEMS_PER_PAGE = 20;

function buildAllHref(page: number, categoryKey?: string) {
    const query = new URLSearchParams();
    if (categoryKey) query.set('category', categoryKey);
    if (page > 1) query.set('page', String(page));
    const qs = query.toString();
    return qs ? `/all?${qs}` : '/all';
}

export default async function AllSkillsPage({
    searchParams,
}: {
    searchParams: Promise<{ page?: string; category?: string }>;
}) {
    const params = await searchParams;
    const parsedPage = Number.parseInt(params.page || '1', 10);
    const activeCategory = getSkillCategory(params.category);

    const allSkills = await getAllSkills();
    const filteredSkills = activeCategory
        ? allSkills.filter((skill) => matchesSkillCategory(skill, activeCategory.key))
        : allSkills;

    const totalPages = Math.max(1, Math.ceil(filteredSkills.length / ITEMS_PER_PAGE));
    const currentPage = Math.min(totalPages, Math.max(1, Number.isNaN(parsedPage) ? 1 : parsedPage));

    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    const endIndex = Math.min(startIndex + ITEMS_PER_PAGE, filteredSkills.length);
    const displayStart = filteredSkills.length === 0 ? 0 : startIndex + 1;
    const skills = filteredSkills.slice(startIndex, endIndex);

    return (
        <main className="flex-1 flex flex-col min-h-0 overflow-hidden">
            <PageHeader
                title={activeCategory ? `All Skills · ${activeCategory.label}` : 'All Skills'}
                icon={activeCategory ? activeCategory.icon : 'apps'}
                iconClassName={activeCategory ? 'text-accent' : 'text-text-secondary'}
                badge={filteredSkills.length}
                description={activeCategory ? activeCategory.description : undefined}
                metadata={`${displayStart}–${endIndex} of ${filteredSkills.length} · PAGE ${currentPage}/${totalPages}`}
                actions={
                    activeCategory ? (
                        <Link
                            href="/all"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-surface border border-border hover:border-border-strong hover:bg-surface-hover text-xs font-mono text-text-secondary hover:text-text-primary transition-colors"
                        >
                            <span className="material-icons-outlined text-[14px]" aria-hidden="true">
                                close
                            </span>
                            Clear filter
                        </Link>
                    ) : undefined
                }
            />

            {/* Content */}
            <div className="flex-1 overflow-y-auto p-4 min-h-0 flex flex-col">
                {skills.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 auto-rows-fr">
                        {skills.map((skill) => (
                            <SkillCard
                                key={formatSkillSlug(skill)}
                                name={skill.name}
                                owner={skill.owner}
                                repo={skill.repo}
                                rank={skill.rank}
                                downloads={skill.downloads}
                            />
                        ))}
                    </div>
                ) : (
                    <div className="flex-1 flex items-center justify-center py-8">
                        <EmptyState
                            icon="search_off"
                            title={`No ${activeCategory?.label ?? ''} skills found`}
                            description="No skills in the current catalog match this category filter."
                            action={
                                <Link
                                    href="/all"
                                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-accent hover:bg-accent-hover text-accent-fg text-xs font-medium transition-colors"
                                >
                                    View All Skills
                                </Link>
                            }
                        />
                    </div>
                )}
            </div>

            {/* Pagination */}
            {filteredSkills.length > ITEMS_PER_PAGE && (
                <div className="flex items-center justify-center gap-2 py-2.5 px-5 border-t border-border bg-chrome/60 shrink-0">
                    <Link
                        href={buildAllHref(currentPage - 1, activeCategory?.key)}
                        aria-disabled={currentPage <= 1}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs mono-num rounded-md border border-border transition-colors ${
                            currentPage <= 1
                                ? 'opacity-40 pointer-events-none text-text-muted'
                                : 'bg-surface text-text-primary hover:bg-surface-hover hover:border-border-strong'
                        }`}
                    >
                        <span className="material-icons-outlined text-[15px]" aria-hidden="true">
                            chevron_left
                        </span>
                        PREV
                    </Link>

                    <div className="flex items-center gap-1">
                        {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                            let pageNum: number;
                            if (totalPages <= 5) {
                                pageNum = i + 1;
                            } else if (currentPage <= 3) {
                                pageNum = i + 1;
                            } else if (currentPage >= totalPages - 2) {
                                pageNum = totalPages - 4 + i;
                            } else {
                                pageNum = currentPage - 2 + i;
                            }

                            return (
                                <Link
                                    key={pageNum}
                                    href={buildAllHref(pageNum, activeCategory?.key)}
                                    aria-current={pageNum === currentPage ? 'page' : undefined}
                                    className={`w-7 h-7 flex items-center justify-center text-xs mono-num rounded-md border transition-colors ${
                                        pageNum === currentPage
                                            ? 'bg-accent text-accent-fg border-accent font-semibold'
                                            : 'bg-surface border-border text-text-secondary hover:border-border-strong hover:text-text-primary hover:bg-surface-hover'
                                    }`}
                                >
                                    {pageNum}
                                </Link>
                            );
                        })}
                    </div>

                    <Link
                        href={buildAllHref(currentPage + 1, activeCategory?.key)}
                        aria-disabled={currentPage >= totalPages}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs mono-num rounded-md border border-border transition-colors ${
                            currentPage >= totalPages
                                ? 'opacity-40 pointer-events-none text-text-muted'
                                : 'bg-surface text-text-primary hover:bg-surface-hover hover:border-border-strong'
                        }`}
                    >
                        NEXT
                        <span className="material-icons-outlined text-[15px]" aria-hidden="true">
                            chevron_right
                        </span>
                    </Link>
                </div>
            )}
        </main>
    );
}
