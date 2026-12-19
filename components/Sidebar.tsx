'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import clsx from 'clsx';
import { SKILL_CATEGORIES } from '../lib/categories';
import { getCategoryDescription, getCategoryLabel, type TranslationKey } from '../lib/i18n';
import { useWorkspace } from '../lib/workspace-store';
import { useLocale } from './LocaleProvider';

export interface SidebarProps {
    collapsed: boolean;
    mobileOpen: boolean;
    onCloseMobile: () => void;
    onToggleCollapse: () => void;
}

interface NavItem {
    href: string;
    labelKey: TranslationKey;
    icon: string;
    matchPath: string;
    matchParam?: { key: string; value: string };
}

const EXPLORER_ITEMS: readonly NavItem[] = [
    { href: '/', labelKey: 'nav.dashboard', icon: 'dashboard', matchPath: '/' },
    { href: '/all', labelKey: 'nav.allSkills', icon: 'apps', matchPath: '/all' },
    { href: '/trending', labelKey: 'nav.trending', icon: 'trending_up', matchPath: '/trending' },
    { href: '/hot', labelKey: 'nav.hot', icon: 'local_fire_department', matchPath: '/hot' },
];

const WORKSPACE_ITEMS: readonly NavItem[] = [
    { href: '/workspace', labelKey: 'nav.overview', icon: 'workspaces', matchPath: '/workspace' },
    {
        href: '/workspace?tab=favorites',
        labelKey: 'nav.favorites',
        icon: 'star_outline',
        matchPath: '/workspace',
        matchParam: { key: 'tab', value: 'favorites' },
    },
    {
        href: '/workspace?tab=custom',
        labelKey: 'nav.customSkills',
        icon: 'code',
        matchPath: '/workspace',
        matchParam: { key: 'tab', value: 'custom' },
    },
    {
        href: '/workspace?tab=stacks',
        labelKey: 'nav.skillStacks',
        icon: 'layers',
        matchPath: '/workspace',
        matchParam: { key: 'tab', value: 'stacks' },
    },
];

function SidebarNavTree({
    collapsed,
    onNavigate,
}: {
    collapsed: boolean;
    onNavigate: () => void;
}) {
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const activeCategory = pathname === '/all' ? searchParams.get('category') : null;
    const activeWorkspaceTab = pathname === '/workspace' ? searchParams.get('tab') : null;
    const workspace = useWorkspace();
    const { locale, t } = useLocale();

    const workspaceCounts: Record<string, number> = {
        favorites: Object.keys(workspace.favorites).length,
        custom: workspace.customSkills.length,
        stacks: workspace.stacks.length,
    };

    const [openSections, setOpenSections] = useState({
        explorer: true,
        workspace: true,
        categories: true,
    });

    const toggleSection = (key: keyof typeof openSections) => {
        setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
    };

    const isExplorerActive = (item: NavItem) => {
        if (item.matchPath === '/all') {
            return pathname === '/all' && !activeCategory;
        }
        return pathname === item.matchPath;
    };

    const isWorkspaceActive = (item: NavItem) => {
        if (pathname !== '/workspace') return false;
        if (!item.matchParam) {
            return !activeWorkspaceTab;
        }
        return activeWorkspaceTab === item.matchParam.value;
    };

    return (
        <nav aria-label={t('sidebar.navAriaLabel')} className="flex-1 overflow-y-auto px-2 py-2 space-y-3">
            {/* Section 1: Explorer */}
            <div>
                {!collapsed && (
                    <button
                        type="button"
                        onClick={() => toggleSection('explorer')}
                        aria-expanded={openSections.explorer}
                        className="w-full flex items-center gap-1 px-2 py-1 text-text-muted hover:text-text-secondary transition-colors mono-label"
                    >
                        <span className="material-icons-outlined text-[14px]" aria-hidden="true">
                            {openSections.explorer ? 'expand_more' : 'chevron_right'}
                        </span>
                        <span>{t('sidebar.sectionExplorer')}</span>
                    </button>
                )}
                {(collapsed || openSections.explorer) && (
                    <div className="mt-0.5 space-y-0.5">
                        {EXPLORER_ITEMS.map((item) => {
                            const active = isExplorerActive(item);
                            const label = t(item.labelKey);
                            return (
                                <Link
                                    key={item.href}
                                    href={item.href}
                                    onClick={onNavigate}
                                    title={collapsed ? label : undefined}
                                    aria-current={active ? 'page' : undefined}
                                    className={clsx(
                                        'flex items-center rounded-md text-xs font-medium transition-colors border',
                                        collapsed
                                            ? 'justify-center h-8 w-full px-0'
                                            : 'gap-2.5 px-2.5 py-1.5',
                                        active
                                            ? 'bg-accent-soft text-accent border-accent/25'
                                            : 'text-text-secondary hover:text-text-primary hover:bg-surface-hover border-transparent'
                                    )}
                                >
                                    <span
                                        className={clsx(
                                            'material-icons-outlined text-[17px] shrink-0',
                                            active ? 'text-accent' : 'text-text-muted'
                                        )}
                                        aria-hidden="true"
                                    >
                                        {item.icon}
                                    </span>
                                    {!collapsed && <span className="truncate">{label}</span>}
                                </Link>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* Section 2: My Workspace */}
            <div>
                {!collapsed ? (
                    <button
                        type="button"
                        onClick={() => toggleSection('workspace')}
                        aria-expanded={openSections.workspace}
                        className="w-full flex items-center justify-between px-2 py-1 text-text-muted hover:text-text-secondary transition-colors mono-label"
                    >
                        <span className="flex items-center gap-1">
                            <span className="material-icons-outlined text-[14px]" aria-hidden="true">
                                {openSections.workspace ? 'expand_more' : 'chevron_right'}
                            </span>
                            <span>{t('sidebar.sectionWorkspace')}</span>
                        </span>
                    </button>
                ) : (
                    <div className="my-2 border-t border-border" />
                )}
                {(collapsed || openSections.workspace) && (
                    <div className="mt-0.5 space-y-0.5">
                        {WORKSPACE_ITEMS.map((item) => {
                            const active = isWorkspaceActive(item);
                            const countKey = item.matchParam?.value;
                            const count = countKey ? workspaceCounts[countKey] ?? 0 : 0;
                            const label = t(item.labelKey);
                            return (
                                <Link
                                    key={item.href}
                                    href={item.href}
                                    onClick={onNavigate}
                                    title={collapsed ? label : undefined}
                                    aria-current={active ? 'page' : undefined}
                                    className={clsx(
                                        'flex items-center rounded-md text-xs font-medium transition-colors border',
                                        collapsed
                                            ? 'justify-center h-8 w-full px-0'
                                            : 'gap-2.5 px-2.5 py-1.5',
                                        active
                                            ? 'bg-accent-soft text-accent border-accent/25'
                                            : 'text-text-secondary hover:text-text-primary hover:bg-surface-hover border-transparent'
                                    )}
                                >
                                    <span
                                        className={clsx(
                                            'material-icons-outlined text-[17px] shrink-0',
                                            active ? 'text-accent' : 'text-text-muted'
                                        )}
                                        aria-hidden="true"
                                    >
                                        {item.icon}
                                    </span>
                                    {!collapsed && (
                                        <>
                                            <span className="truncate flex-1">{label}</span>
                                            {count > 0 && (
                                                <span
                                                    className={clsx(
                                                        'mono-num text-[10px] px-1.5 py-0.2 rounded border shrink-0',
                                                        active
                                                            ? 'bg-accent/15 text-accent border-accent/30'
                                                            : 'bg-background text-text-muted border-border'
                                                    )}
                                                >
                                                    {count}
                                                </span>
                                            )}
                                        </>
                                    )}
                                </Link>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* Section 3: Categories */}
            <div>
                {!collapsed ? (
                    <button
                        type="button"
                        onClick={() => toggleSection('categories')}
                        aria-expanded={openSections.categories}
                        className="w-full flex items-center gap-1 px-2 py-1 text-text-muted hover:text-text-secondary transition-colors mono-label"
                    >
                        <span className="material-icons-outlined text-[14px]" aria-hidden="true">
                            {openSections.categories ? 'expand_more' : 'chevron_right'}
                        </span>
                        <span>{t('sidebar.sectionCategories')}</span>
                    </button>
                ) : (
                    <div className="my-2 border-t border-border" />
                )}
                {(collapsed || openSections.categories) && (
                    <div className="mt-0.5 space-y-0.5">
                        {SKILL_CATEGORIES.map((category) => {
                            const active = activeCategory === category.key;
                            const label = getCategoryLabel(locale, category.key, category.label);
                            const description = getCategoryDescription(locale, category.key, category.description);
                            return (
                                <Link
                                    key={category.key}
                                    href={`/all?category=${category.key}`}
                                    onClick={onNavigate}
                                    title={collapsed ? label : description}
                                    aria-current={active ? 'page' : undefined}
                                    className={clsx(
                                        'flex items-center rounded-md text-xs font-medium transition-colors border',
                                        collapsed
                                            ? 'justify-center h-8 w-full px-0'
                                            : 'gap-2.5 px-2.5 py-1.5',
                                        active
                                            ? 'bg-accent-soft text-accent border-accent/25'
                                            : 'text-text-secondary hover:text-text-primary hover:bg-surface-hover border-transparent'
                                    )}
                                >
                                    <span
                                        className={clsx(
                                            'material-icons-outlined text-[16px] shrink-0',
                                            active ? 'text-accent' : 'text-text-muted'
                                        )}
                                        aria-hidden="true"
                                    >
                                        {category.icon}
                                    </span>
                                    {!collapsed && <span className="truncate">{label}</span>}
                                </Link>
                            );
                        })}
                    </div>
                )}
            </div>
        </nav>
    );
}

function SidebarNavFallback({ collapsed }: { collapsed: boolean }) {
    return (
        <div className="flex-1 px-2 py-2 space-y-2">
            {EXPLORER_ITEMS.map((item) => (
                <div
                    key={item.href}
                    className={clsx(
                        'h-7 rounded-md bg-surface-hover/40',
                        collapsed ? 'w-8 mx-auto' : 'w-full'
                    )}
                />
            ))}
        </div>
    );
}

export function Sidebar({
    collapsed,
    mobileOpen,
    onCloseMobile,
    onToggleCollapse,
}: SidebarProps) {
    const { t } = useLocale();

    return (
        <>
            {/* Mobile drawer backdrop */}
            {mobileOpen && (
                <div
                    className="fixed inset-0 bg-backdrop z-40 lg:hidden backdrop-blur-[1px]"
                    onClick={onCloseMobile}
                    aria-hidden="true"
                />
            )}

            <aside
                aria-label={t('sidebar.ariaLabel')}
                className={clsx(
                    'border-r border-border bg-sidebar flex flex-col shrink-0 z-50 transition-[width,transform] duration-200 ease-out',
                    'fixed lg:relative inset-y-0 left-0 h-full',
                    collapsed ? 'w-60 lg:w-14' : 'w-60',
                    mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
                )}
            >
                {/* Brand Header */}
                <div
                    className={clsx(
                        'h-12 border-b border-border flex items-center shrink-0',
                        collapsed ? 'justify-between lg:justify-center px-3 lg:px-0' : 'justify-between px-3.5'
                    )}
                >
                    <Link
                        href="/"
                        onClick={onCloseMobile}
                        className="flex items-center gap-2.5 min-w-0 hover:opacity-90 transition-opacity"
                        title="Skills.sh Dashboard"
                    >
                        <div className="h-7 w-7 rounded bg-accent text-accent-fg flex items-center justify-center font-bold font-mono text-sm shrink-0">
                            S
                        </div>
                        <div className={clsx('min-w-0', collapsed && 'lg:hidden')}>
                            <div className="font-bold text-xs tracking-tight text-text-primary leading-none">
                                SKILLS.SH
                            </div>
                            <div className="mono-num text-[10px] text-text-muted mt-0.5 leading-none">
                                {t('sidebar.subtitle')}
                            </div>
                        </div>
                    </Link>

                    {/* Mobile close button */}
                    <button
                        type="button"
                        onClick={onCloseMobile}
                        className="lg:hidden inline-flex items-center justify-center h-7 w-7 rounded-md text-text-secondary hover:text-text-primary hover:bg-surface-hover transition-colors"
                        aria-label={t('sidebar.closeSidebar')}
                    >
                        <span className="material-icons-outlined text-[18px]" aria-hidden="true">
                            close
                        </span>
                    </button>
                </div>

                {/* IDE Tree Sections */}
                <Suspense fallback={<SidebarNavFallback collapsed={collapsed} />}>
                    <SidebarNavTree collapsed={collapsed} onNavigate={onCloseMobile} />
                </Suspense>

                {/* Footer */}
                <div className="border-t border-border p-2 shrink-0 space-y-1">
                    {!collapsed ? (
                        <>
                            <div className="flex items-center justify-between px-2 py-1">
                                <div className="flex items-center gap-3">
                                    <a
                                        href="https://skills.sh"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="flex items-center gap-1 text-[11px] font-mono text-text-secondary hover:text-text-primary transition-colors"
                                    >
                                        <span className="material-icons-outlined text-[14px]" aria-hidden="true">
                                            language
                                        </span>
                                        skills.sh
                                    </a>
                                    <a
                                        href="https://github.com/langhaidian/skills-dashboard"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="flex items-center gap-1 text-[11px] font-mono text-text-secondary hover:text-text-primary transition-colors"
                                    >
                                        <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                                            <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
                                        </svg>
                                        GitHub
                                    </a>
                                </div>
                                <span className="mono-num text-[10px] text-text-muted">v0.2</span>
                            </div>
                        </>
                    ) : (
                        <button
                            type="button"
                            onClick={onToggleCollapse}
                            className="hidden lg:flex items-center justify-center h-8 w-full rounded-md text-text-secondary hover:text-text-primary hover:bg-surface-hover transition-colors"
                            title={t('sidebar.expandSidebar')}
                            aria-label={t('sidebar.expandSidebar')}
                        >
                            <span className="material-icons-outlined text-[18px]" aria-hidden="true">
                                chevron_right
                            </span>
                        </button>
                    )}
                </div>
            </aside>
        </>
    );
}
