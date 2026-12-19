'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import type { Skill } from '../lib/skills';
import { getSkillCategory } from '../lib/categories';
import { getCategoryDescription, getCategoryLabel } from '../lib/i18n';
import { PageHeader } from './PageHeader';
import { SkillsExplorer, type ExplorerViewMode } from './SkillsExplorer';
import type { ExplorerVariant } from './SkillInspector';
import { useLocale } from './LocaleProvider';

export interface ExplorerPageViewProps {
    variant: ExplorerVariant;
    skills: Skill[];
    defaultView?: ExplorerViewMode;
    initialCategory?: string;
    syncCategoryToUrl?: boolean;
}

export function ExplorerPageView({
    variant,
    skills,
    defaultView = 'list',
    initialCategory = '',
    syncCategoryToUrl = false,
}: ExplorerPageViewProps) {
    const { locale, t } = useLocale();
    const activeCategory = variant === 'all' ? getSkillCategory(initialCategory) : null;

    if (variant === 'trending') {
        return (
            <main className="flex-1 flex flex-col min-h-0 overflow-hidden">
                <PageHeader
                    title={t('explorerPage.trendingTitle')}
                    icon="trending_up"
                    iconClassName="text-status-emerald"
                    badge={
                        <span className="mono-num text-[11px] text-status-emerald bg-status-emerald-soft border border-status-emerald-border px-1.5 py-0.5 rounded">
                            24h
                        </span>
                    }
                    description={t('explorerPage.trendingDescription')}
                    metadata={t('explorerPage.trendingMeta', { count: skills.length })}
                />

                <Suspense
                    fallback={
                        <div className="flex-1 flex items-center justify-center text-xs font-mono text-text-muted">
                            {t('explorerPage.loadingTrending')}
                        </div>
                    }
                >
                    <SkillsExplorer
                        skills={skills}
                        variant="trending"
                        defaultView={defaultView}
                    />
                </Suspense>
            </main>
        );
    }

    if (variant === 'hot') {
        return (
            <main className="flex-1 flex flex-col min-h-0 overflow-hidden">
                <PageHeader
                    title={t('explorerPage.hotTitle')}
                    icon="local_fire_department"
                    iconClassName="text-status-orange"
                    badge={
                        <span className="mono-label text-status-orange bg-status-orange-soft border border-status-orange-border px-1.5 py-0.5 rounded">
                            {t('dashboard.badgeHot')}
                        </span>
                    }
                    description={t('explorerPage.hotDescription')}
                    metadata={t('explorerPage.hotMeta', { count: skills.length })}
                />

                <Suspense
                    fallback={
                        <div className="flex-1 flex items-center justify-center text-xs font-mono text-text-muted">
                            {t('explorerPage.loadingHot')}
                        </div>
                    }
                >
                    <SkillsExplorer
                        skills={skills}
                        variant="hot"
                        defaultView={defaultView}
                    />
                </Suspense>
            </main>
        );
    }

    const categoryLabel = activeCategory
        ? getCategoryLabel(locale, activeCategory.key, activeCategory.label)
        : '';
    const categoryDescription = activeCategory
        ? getCategoryDescription(locale, activeCategory.key, activeCategory.description)
        : '';

    return (
        <main className="flex-1 flex flex-col min-h-0 overflow-hidden">
            <PageHeader
                title={
                    activeCategory
                        ? t('explorerPage.allCategoryTitle', { category: categoryLabel })
                        : t('explorerPage.allTitle')
                }
                icon={activeCategory ? activeCategory.icon : 'apps'}
                iconClassName={activeCategory ? 'text-accent' : 'text-text-secondary'}
                badge={skills.length}
                description={
                    activeCategory
                        ? categoryDescription
                        : t('explorerPage.allDescription')
                }
                actions={
                    activeCategory ? (
                        <Link
                            href="/all"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-surface border border-border hover:border-border-strong hover:bg-surface-hover text-xs font-mono text-text-secondary hover:text-text-primary transition-colors whitespace-nowrap"
                        >
                            <span className="material-icons-outlined text-[14px]" aria-hidden="true">
                                close
                            </span>
                            {t('explorerPage.clearCategory')}
                        </Link>
                    ) : undefined
                }
            />

            <Suspense
                fallback={
                    <div className="flex-1 flex items-center justify-center text-xs font-mono text-text-muted">
                        {t('explorerPage.loadingAll')}
                    </div>
                }
            >
                <SkillsExplorer
                    skills={skills}
                    variant="all"
                    defaultView={defaultView}
                    initialCategory={activeCategory?.key ?? ''}
                    syncCategoryToUrl={syncCategoryToUrl}
                />
            </Suspense>
        </main>
    );
}
