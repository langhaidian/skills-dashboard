'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { getSkillCategory } from '../lib/categories';
import { getCategoryLabel, type TranslationKey } from '../lib/i18n';
import { ThemeToggleButton } from './ThemeProvider';
import { LanguageSwitcher, useLocale } from './LocaleProvider';
import { SyncIndicator } from './SyncIndicator';
import { SyncAccountMenu } from './SyncAccountMenu';

export interface TopBarProps {
    sidebarCollapsed: boolean;
    onToggleSidebar: () => void;
    onOpenMobileSidebar: () => void;
    onOpenCommandPalette: () => void;
}

interface BreadcrumbSegment {
    label: string;
    href?: string;
}

const WORKSPACE_TAB_KEYS: Record<string, TranslationKey> = {
    favorites: 'nav.favorites',
    custom: 'nav.customSkills',
    stacks: 'nav.skillStacks',
};

function RouteBreadcrumb() {
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const { locale, t } = useLocale();

    const segments: BreadcrumbSegment[] = [{ label: 'skills.sh', href: '/' }];

    if (pathname === '/') {
        segments.push({ label: t('nav.dashboard') });
    } else if (pathname === '/all') {
        const categoryKey = searchParams.get('category');
        const category = getSkillCategory(categoryKey);
        if (category) {
            segments.push({ label: t('nav.allSkills'), href: '/all' });
            segments.push({ label: getCategoryLabel(locale, category.key, category.label) });
        } else {
            segments.push({ label: t('nav.allSkills') });
        }
    } else if (pathname === '/trending') {
        segments.push({ label: t('nav.trending') });
    } else if (pathname === '/hot') {
        segments.push({ label: t('nav.hotSkills') });
    } else if (pathname === '/workspace') {
        const tab = searchParams.get('tab');
        const tabKey = tab ? WORKSPACE_TAB_KEYS[tab] : undefined;
        if (tabKey) {
            segments.push({ label: t('nav.myWorkspace'), href: '/workspace' });
            segments.push({ label: t(tabKey) });
        } else {
            segments.push({ label: t('nav.myWorkspace') });
        }
    } else if (pathname.startsWith('/skill/')) {
        const rawParts = pathname.slice('/skill/'.length).split('/').filter(Boolean);
        segments.push({ label: t('nav.allSkills'), href: '/all' });
        if (rawParts.length >= 3) {
            const owner = decodeURIComponent(rawParts[0]);
            const name = rawParts.slice(2).map((p) => decodeURIComponent(p)).join('/');
            segments.push({ label: owner });
            segments.push({ label: name });
        } else {
            segments.push({ label: t('nav.skill') });
        }
    } else {
        segments.push({ label: pathname.replace(/^\//, '') || t('nav.dashboard') });
    }

    return (
        <nav aria-label={t('topbar.breadcrumbAria')} className="flex items-center gap-1.5 min-w-0 text-xs font-mono">
            {segments.map((segment, index) => {
                const isLast = index === segments.length - 1;
                return (
                    <div key={`${segment.label}-${index}`} className="flex items-center gap-1.5 min-w-0">
                        {index > 0 && (
                            <span className="text-text-muted select-none" aria-hidden="true">
                                /
                            </span>
                        )}
                        {segment.href && !isLast ? (
                            <Link
                                href={segment.href}
                                className="text-text-secondary hover:text-text-primary transition-colors truncate"
                            >
                                {segment.label}
                            </Link>
                        ) : (
                            <span
                                className={
                                    isLast
                                        ? 'text-text-primary font-medium truncate'
                                        : 'text-text-secondary truncate'
                                }
                            >
                                {segment.label}
                            </span>
                        )}
                    </div>
                );
            })}
        </nav>
    );
}

export function TopBar({
    sidebarCollapsed,
    onToggleSidebar,
    onOpenMobileSidebar,
    onOpenCommandPalette,
}: TopBarProps) {
    const { t } = useLocale();
    const sidebarToggleLabel = sidebarCollapsed
        ? t('sidebar.expandSidebar')
        : t('sidebar.collapseSidebar');

    return (
        <header className="h-12 border-b border-border bg-chrome px-3 flex items-center justify-between gap-3 shrink-0 z-20">
            {/* Left: Sidebar Toggle + Breadcrumb */}
            <div className="flex items-center gap-2 min-w-0 flex-1">
                {/* Mobile drawer trigger */}
                <button
                    type="button"
                    onClick={onOpenMobileSidebar}
                    className="lg:hidden inline-flex items-center justify-center h-7 w-7 rounded-md border border-transparent text-text-secondary hover:text-text-primary hover:bg-surface-hover hover:border-border transition-colors shrink-0"
                    aria-label={t('sidebar.openMobileSidebar')}
                >
                    <span className="material-icons-outlined text-[18px]" aria-hidden="true">
                        menu
                    </span>
                </button>

                {/* Desktop sidebar collapse/expand toggle */}
                <button
                    type="button"
                    onClick={onToggleSidebar}
                    aria-expanded={!sidebarCollapsed}
                    aria-label={sidebarToggleLabel}
                    title={sidebarToggleLabel}
                    className="hidden lg:inline-flex items-center justify-center h-7 w-7 rounded-md border border-transparent text-text-secondary hover:text-text-primary hover:bg-surface-hover hover:border-border transition-colors shrink-0"
                >
                    <span className="material-icons-outlined text-[18px]" aria-hidden="true">
                        {sidebarCollapsed ? 'menu_open' : 'view_sidebar'}
                    </span>
                </button>

                <div className="h-4 w-px bg-border hidden sm:block shrink-0" aria-hidden="true" />

                <Suspense
                    fallback={
                        <span className="text-xs font-mono text-text-secondary truncate">
                            skills.sh
                        </span>
                    }
                >
                    <RouteBreadcrumb />
                </Suspense>
            </div>

            {/* Center: Command Palette Trigger */}
            <div className="flex items-center justify-center shrink-0 sm:flex-1 sm:max-w-md">
                <button
                    type="button"
                    onClick={onOpenCommandPalette}
                    aria-label={t('topbar.openPaletteAria')}
                    className="w-full h-8 px-2.5 rounded-md bg-surface border border-border hover:border-border-strong hover:bg-surface-hover/60 transition-colors flex items-center justify-between gap-3 text-xs text-text-secondary cursor-pointer"
                >
                    <span className="flex items-center gap-2 min-w-0">
                        <span className="material-icons-outlined text-[16px] text-text-muted shrink-0" aria-hidden="true">
                            search
                        </span>
                        <span className="hidden sm:inline truncate">
                            {t('topbar.searchPlaceholder')}
                        </span>
                        <span className="sm:hidden whitespace-nowrap">{t('topbar.searchShort')}</span>
                    </span>
                    <kbd className="kbd-chip shrink-0">⌘K</kbd>
                </button>
            </div>

            {/* Right: Sync Status + Account + Language Switcher + Theme Toggle */}
            <div className="flex items-center justify-end gap-2 shrink-0 flex-1">
                <SyncIndicator />
                <SyncAccountMenu />
                <LanguageSwitcher />
                <ThemeToggleButton />
            </div>
        </header>
    );
}
