'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { getSkillCategory } from '../lib/categories';
import { ThemeToggleButton } from './ThemeProvider';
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

const WORKSPACE_TAB_LABELS: Record<string, string> = {
    favorites: 'Favorites',
    custom: 'Custom Skills',
    stacks: 'Skill Stacks',
};

function RouteBreadcrumb() {
    const pathname = usePathname();
    const searchParams = useSearchParams();

    const segments: BreadcrumbSegment[] = [{ label: 'skills.sh', href: '/' }];

    if (pathname === '/') {
        segments.push({ label: 'Dashboard' });
    } else if (pathname === '/all') {
        const categoryKey = searchParams.get('category');
        const category = getSkillCategory(categoryKey);
        if (category) {
            segments.push({ label: 'All Skills', href: '/all' });
            segments.push({ label: category.label });
        } else {
            segments.push({ label: 'All Skills' });
        }
    } else if (pathname === '/trending') {
        segments.push({ label: 'Trending (24h)' });
    } else if (pathname === '/hot') {
        segments.push({ label: 'Hot Skills' });
    } else if (pathname === '/workspace') {
        const tab = searchParams.get('tab');
        if (tab && WORKSPACE_TAB_LABELS[tab]) {
            segments.push({ label: 'My Workspace', href: '/workspace' });
            segments.push({ label: WORKSPACE_TAB_LABELS[tab] });
        } else {
            segments.push({ label: 'My Workspace' });
        }
    } else if (pathname.startsWith('/skill/')) {
        const rawParts = pathname.slice('/skill/'.length).split('/').filter(Boolean);
        segments.push({ label: 'All Skills', href: '/all' });
        if (rawParts.length >= 3) {
            const owner = decodeURIComponent(rawParts[0]);
            const name = rawParts.slice(2).map((p) => decodeURIComponent(p)).join('/');
            segments.push({ label: owner });
            segments.push({ label: name });
        } else {
            segments.push({ label: 'Skill' });
        }
    } else {
        segments.push({ label: pathname.replace(/^\//, '') || 'Dashboard' });
    }

    return (
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 min-w-0 text-xs font-mono">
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
    return (
        <header className="h-12 border-b border-border bg-chrome px-3 flex items-center justify-between gap-3 shrink-0 z-20">
            {/* Left: Sidebar Toggle + Breadcrumb */}
            <div className="flex items-center gap-2 min-w-0 flex-1">
                {/* Mobile drawer trigger */}
                <button
                    type="button"
                    onClick={onOpenMobileSidebar}
                    className="lg:hidden inline-flex items-center justify-center h-7 w-7 rounded-md border border-transparent text-text-secondary hover:text-text-primary hover:bg-surface-hover hover:border-border transition-colors shrink-0"
                    aria-label="Open navigation sidebar"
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
                    aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                    title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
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
                    aria-label="Open Command Palette (Cmd+K or Ctrl+K)"
                    className="w-full h-8 px-2.5 rounded-md bg-surface border border-border hover:border-border-strong hover:bg-surface-hover/60 transition-colors flex items-center justify-between gap-3 text-xs text-text-secondary"
                >
                    <span className="flex items-center gap-2 min-w-0">
                        <span className="material-icons-outlined text-[16px] text-text-muted shrink-0" aria-hidden="true">
                            search
                        </span>
                        <span className="hidden sm:inline truncate">
                            Search skills or run a command...
                        </span>
                        <span className="sm:hidden">Search</span>
                    </span>
                    <kbd className="kbd-chip shrink-0">⌘K</kbd>
                </button>
            </div>

            {/* Right: Sync Status + Account + Theme Toggle */}
            <div className="flex items-center justify-end gap-2 shrink-0 flex-1">
                <SyncIndicator />
                <SyncAccountMenu />
                <ThemeToggleButton />
            </div>
        </header>
    );
}
