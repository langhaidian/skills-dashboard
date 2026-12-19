'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import clsx from 'clsx';
import { getSkillHref, parseSkillSlug } from '../lib/skill-slug';
import { SKILL_CATEGORIES } from '../lib/categories';
import { useTheme } from './ThemeProvider';

interface SearchSkillResult {
    id: string;
    name: string;
    installs?: number;
}

interface PaletteItem {
    id: string;
    group: 'Skills' | 'Navigation' | 'Actions' | 'Categories';
    title: string;
    subtitle?: string;
    icon: string;
    badge?: string;
    keywords?: string;
    onSelect: () => void;
}

export interface CommandPaletteProps {
    isOpen: boolean;
    onClose: () => void;
    sidebarCollapsed: boolean;
    onToggleSidebar: () => void;
}

function CommandPaletteDialog({
    onClose,
    sidebarCollapsed,
    onToggleSidebar,
}: Omit<CommandPaletteProps, 'isOpen'>) {
    const router = useRouter();
    const { theme, toggleTheme } = useTheme();
    const [query, setQuery] = useState('');
    const [skills, setSkills] = useState<SearchSkillResult[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [selectedIndex, setSelectedIndex] = useState(0);
    const inputRef = useRef<HTMLInputElement>(null);
    const listRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        inputRef.current?.focus();
    }, []);

    useEffect(() => {
        const trimmed = query.trim();
        if (!trimmed) {
            return;
        }

        const controller = new AbortController();
        const timer = setTimeout(async () => {
            setIsLoading(true);
            try {
                const res = await fetch(
                    `/api/search?q=${encodeURIComponent(trimmed)}&limit=12`,
                    { signal: controller.signal }
                );
                if (!res.ok) {
                    setSkills([]);
                    return;
                }
                const data = await res.json();
                setSkills(Array.isArray(data.skills) ? data.skills : []);
            } catch (error) {
                if ((error as Error)?.name !== 'AbortError') {
                    setSkills([]);
                }
            } finally {
                if (!controller.signal.aborted) {
                    setIsLoading(false);
                }
            }
        }, 200);

        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [query]);

    const items = useMemo<PaletteItem[]>(() => {
        const navigate = (href: string) => {
            onClose();
            router.push(href);
        };

        const navigationItems: PaletteItem[] = [
            {
                id: 'nav-dashboard',
                group: 'Navigation',
                title: 'Dashboard',
                subtitle: 'Overview metrics, top skills, and distributions',
                icon: 'dashboard',
                badge: '/',
                keywords: 'home overview stats metrics',
                onSelect: () => navigate('/'),
            },
            {
                id: 'nav-all',
                group: 'Navigation',
                title: 'All Skills',
                subtitle: 'Browse the full skills catalog',
                icon: 'apps',
                badge: '/all',
                keywords: 'catalog directory list browse',
                onSelect: () => navigate('/all'),
            },
            {
                id: 'nav-trending',
                group: 'Navigation',
                title: 'Trending (24h)',
                subtitle: 'Fastest rising skills in the last 24 hours',
                icon: 'trending_up',
                badge: '/trending',
                keywords: 'rising popular 24h',
                onSelect: () => navigate('/trending'),
            },
            {
                id: 'nav-hot',
                group: 'Navigation',
                title: 'Hot Skills',
                subtitle: 'High-momentum community favorites',
                icon: 'local_fire_department',
                badge: '/hot',
                keywords: 'fire popular top',
                onSelect: () => navigate('/hot'),
            },
            {
                id: 'nav-workspace',
                group: 'Navigation',
                title: 'My Workspace',
                subtitle: 'Favorites, custom skills, and skill stacks',
                icon: 'workspaces',
                badge: '/workspace',
                keywords: 'favorites custom stacks saved',
                onSelect: () => navigate('/workspace'),
            },
        ];

        const actionItems: PaletteItem[] = [
            {
                id: 'action-toggle-theme',
                group: 'Actions',
                title: theme === 'dark' ? 'Switch to Soft Light Theme' : 'Switch to Cursor Dark Theme',
                subtitle: `Current theme: ${theme === 'dark' ? 'Cursor Dark' : 'Soft Light'}`,
                icon: theme === 'dark' ? 'light_mode' : 'dark_mode',
                badge: 'Theme',
                keywords: 'theme dark light appearance color mode',
                onSelect: () => {
                    toggleTheme();
                    onClose();
                },
            },
            {
                id: 'action-toggle-sidebar',
                group: 'Actions',
                title: sidebarCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar',
                subtitle: 'Toggle the left IDE Explorer sidebar',
                icon: sidebarCollapsed ? 'menu_open' : 'view_sidebar',
                badge: 'Layout',
                keywords: 'sidebar collapse expand layout panel explorer',
                onSelect: () => {
                    onToggleSidebar();
                    onClose();
                },
            },
        ];

        const categoryItems: PaletteItem[] = SKILL_CATEGORIES.map((category) => ({
            id: `cat-${category.key}`,
            group: 'Categories',
            title: `Category: ${category.label}`,
            subtitle: category.description,
            icon: category.icon,
            badge: category.key,
            keywords: category.keywords.join(' '),
            onSelect: () => navigate(`/all?category=${category.key}`),
        }));

        const trimmed = query.trim().toLowerCase();
        if (!trimmed) {
            return [...navigationItems, ...actionItems, ...categoryItems];
        }

        const skillItems: PaletteItem[] = skills.map((skill) => {
            const parsed = parseSkillSlug(skill.id, { allowTwoPart: true });
            const href = parsed ? getSkillHref(parsed) : `/skill/${skill.id}`;
            return {
                id: `skill-${skill.id}`,
                group: 'Skills',
                title: skill.name,
                subtitle: parsed ? `${parsed.owner}/${parsed.repo}` : skill.id,
                icon: 'extension',
                badge:
                    typeof skill.installs === 'number'
                        ? skill.installs.toLocaleString()
                        : undefined,
                onSelect: () => navigate(href),
            };
        });

        const matchesCommand = (item: PaletteItem) => {
            const haystack = `${item.title} ${item.subtitle ?? ''} ${item.keywords ?? ''}`.toLowerCase();
            return haystack.includes(trimmed);
        };

        return [
            ...skillItems,
            ...navigationItems.filter(matchesCommand),
            ...actionItems.filter(matchesCommand),
            ...categoryItems.filter(matchesCommand),
        ];
    }, [onClose, onToggleSidebar, query, router, sidebarCollapsed, skills, theme, toggleTheme]);

    const clampedIndex = items.length === 0 ? -1 : Math.min(selectedIndex, items.length - 1);

    useEffect(() => {
        if (clampedIndex < 0) return;
        const activeEl = listRef.current?.querySelector<HTMLElement>(
            `[data-palette-index="${clampedIndex}"]`
        );
        activeEl?.scrollIntoView({ block: 'nearest' });
    }, [clampedIndex]);

    const handleKeyDown = (event: React.KeyboardEvent) => {
        if (event.key === 'Escape') {
            event.preventDefault();
            onClose();
            return;
        }
        if (items.length === 0) return;

        if (event.key === 'ArrowDown') {
            event.preventDefault();
            setSelectedIndex((prev) => (prev + 1) % items.length);
        } else if (event.key === 'ArrowUp') {
            event.preventDefault();
            setSelectedIndex((prev) => (prev <= 0 ? items.length - 1 : prev - 1));
        } else if (event.key === 'Enter' && clampedIndex >= 0) {
            event.preventDefault();
            items[clampedIndex]?.onSelect();
        }
    };

    const handleQueryChange = (nextValue: string) => {
        setQuery(nextValue);
        setSelectedIndex(0);
        if (!nextValue.trim()) {
            setSkills([]);
            setIsLoading(false);
        }
    };

    // Group items while preserving flat index for keyboard navigation
    const grouped = useMemo(() => {
        const groups: { name: PaletteItem['group']; entries: { item: PaletteItem; flatIndex: number }[] }[] = [];
        items.forEach((item, flatIndex) => {
            const existing = groups.find((g) => g.name === item.group);
            if (existing) {
                existing.entries.push({ item, flatIndex });
            } else {
                groups.push({ name: item.group, entries: [{ item, flatIndex }] });
            }
        });
        return groups;
    }, [items]);

    const activeItemId = clampedIndex >= 0 ? `palette-option-${items[clampedIndex]?.id}` : undefined;

    return (
        <div
            className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4 bg-backdrop backdrop-blur-[2px]"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget) {
                    onClose();
                }
            }}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-label="Command Palette"
                onKeyDown={handleKeyDown}
                className="w-full max-w-xl bg-surface-elevated border border-border-strong rounded-lg shadow-2xl overflow-hidden flex flex-col max-h-[70vh]"
            >
                {/* Input Header */}
                <div className="flex items-center gap-2.5 px-3.5 py-3 border-b border-border">
                    <span className="material-icons-outlined text-[18px] text-accent shrink-0" aria-hidden="true">
                        search
                    </span>
                    <input
                        ref={inputRef}
                        type="text"
                        value={query}
                        onChange={(e) => handleQueryChange(e.target.value)}
                        placeholder="Search skills, jump to routes, or run commands..."
                        aria-label="Search skills and commands"
                        aria-controls="command-palette-listbox"
                        aria-activedescendant={activeItemId}
                        role="combobox"
                        aria-expanded="true"
                        aria-autocomplete="list"
                        className="flex-1 bg-transparent text-sm text-text-primary placeholder:text-text-muted focus:outline-none font-mono"
                    />
                    {isLoading && (
                        <span
                            className="material-icons-outlined text-[16px] text-text-muted animate-spin shrink-0"
                            aria-label="Searching"
                        >
                            refresh
                        </span>
                    )}
                    <button
                        type="button"
                        onClick={onClose}
                        className="kbd-chip hover:border-text-secondary hover:text-text-primary transition-colors cursor-pointer"
                        aria-label="Close Command Palette"
                    >
                        ESC
                    </button>
                </div>

                {/* Results Listbox */}
                <div
                    ref={listRef}
                    id="command-palette-listbox"
                    role="listbox"
                    aria-label="Command Palette results"
                    className="flex-1 overflow-y-auto py-1.5"
                >
                    {grouped.length > 0 ? (
                        grouped.map((group) => (
                            <div key={group.name} className="mb-1.5 last:mb-0">
                                <div className="px-3.5 py-1 mono-label text-text-muted">
                                    {group.name}
                                </div>
                                {group.entries.map(({ item, flatIndex }) => {
                                    const active = flatIndex === clampedIndex;
                                    return (
                                        <button
                                            key={item.id}
                                            id={`palette-option-${item.id}`}
                                            type="button"
                                            role="option"
                                            aria-selected={active}
                                            data-palette-index={flatIndex}
                                            onMouseEnter={() => setSelectedIndex(flatIndex)}
                                            onClick={item.onSelect}
                                            className={clsx(
                                                'w-full text-left px-3.5 py-2 flex items-center justify-between gap-3 transition-colors',
                                                active
                                                    ? 'bg-accent-soft text-text-primary'
                                                    : 'text-text-secondary hover:bg-surface-hover'
                                            )}
                                        >
                                            <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                                <span
                                                    className={clsx(
                                                        'material-icons-outlined text-[17px] shrink-0',
                                                        active ? 'text-accent' : 'text-text-muted'
                                                    )}
                                                    aria-hidden="true"
                                                >
                                                    {item.icon}
                                                </span>
                                                <div className="min-w-0 flex-1">
                                                    <div className="text-xs font-medium text-text-primary truncate font-mono">
                                                        {item.title}
                                                    </div>
                                                    {item.subtitle && (
                                                        <div className="text-[11px] text-text-muted truncate">
                                                            {item.subtitle}
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                            {item.badge && (
                                                <span className="mono-num text-[11px] text-text-secondary bg-background border border-border px-1.5 py-0.5 rounded shrink-0">
                                                    {item.badge}
                                                </span>
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                        ))
                    ) : (
                        <div className="px-4 py-8 text-center text-xs font-mono text-text-secondary">
                            {isLoading ? 'Searching skills catalog...' : `No skills or commands matching "${query.trim()}"`}
                        </div>
                    )}
                </div>

                {/* Keyboard Hints Footer */}
                <div className="px-3.5 py-2 border-t border-border bg-chrome flex items-center justify-between text-[11px] text-text-muted font-mono">
                    <div className="flex items-center gap-3">
                        <span className="flex items-center gap-1">
                            <kbd className="kbd-chip">↑↓</kbd>
                            <span>Navigate</span>
                        </span>
                        <span className="flex items-center gap-1">
                            <kbd className="kbd-chip">↵</kbd>
                            <span>Select</span>
                        </span>
                        <span className="flex items-center gap-1">
                            <kbd className="kbd-chip">ESC</kbd>
                            <span>Close</span>
                        </span>
                    </div>
                    <span className="mono-num">{items.length} items</span>
                </div>
            </div>
        </div>
    );
}

export function CommandPalette({
    isOpen,
    onClose,
    sidebarCollapsed,
    onToggleSidebar,
}: CommandPaletteProps) {
    if (!isOpen) return null;

    return (
        <CommandPaletteDialog
            onClose={onClose}
            sidebarCollapsed={sidebarCollapsed}
            onToggleSidebar={onToggleSidebar}
        />
    );
}
