'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import clsx from 'clsx';
import type { Skill } from '../lib/skills';
import {
    formatSkillSlug,
    getSkillHref,
    getSkillInstallCommand,
    normalizeSkillKey,
    parseDownloads,
} from '../lib/skill-slug';
import {
    getSkillPersonalMeta,
    toggleFavorite,
    useWorkspace,
} from '../lib/workspace-store';
import {
    SKILL_CATEGORIES,
    getMatchingCategories,
    getSkillCategory,
    matchesSkillCategory,
} from '../lib/categories';
import { EmptyState } from './EmptyState';
import { CopyCommandButton } from './CopyCommandButton';
import { SkillInspector, type ExplorerVariant } from './SkillInspector';
import { useLocale } from './LocaleProvider';
import { getCategoryLabel } from '../lib/i18n';

export type ExplorerViewMode = 'list' | 'cards' | 'split';
export type ExplorerSortKey = 'rank' | 'downloads' | 'name';

export interface SkillsExplorerProps {
    skills: Skill[];
    variant?: ExplorerVariant;
    defaultView?: ExplorerViewMode;
    initialCategory?: string;
    syncCategoryToUrl?: boolean;
}

const VARIANT_ACCENT: Record<
    ExplorerVariant,
    {
        rankText: string;
        activeRowBorder: string;
        hoverText: string;
        cardHoverBorder: string;
        icon: string | null;
    }
> = {
    all: {
        rankText: 'text-text-muted',
        activeRowBorder: 'border-l-accent',
        hoverText: 'group-hover:text-accent',
        cardHoverBorder: 'hover:border-accent',
        icon: null,
    },
    trending: {
        rankText: 'text-status-emerald',
        activeRowBorder: 'border-l-status-emerald',
        hoverText: 'group-hover:text-status-emerald',
        cardHoverBorder: 'hover:border-status-emerald',
        icon: 'trending_up',
    },
    hot: {
        rankText: 'text-status-orange',
        activeRowBorder: 'border-l-status-orange',
        hoverText: 'group-hover:text-status-orange',
        cardHoverBorder: 'hover:border-status-orange',
        icon: 'local_fire_department',
    },
};

function isEditableTarget(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    const tag = target.tagName;
    return (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        target.isContentEditable
    );
}

function isCommandPaletteOpen(): boolean {
    return Boolean(document.querySelector('[data-command-palette="true"]'));
}

export function SkillsExplorer({
    skills,
    variant = 'all',
    defaultView = 'list',
    initialCategory = '',
    syncCategoryToUrl = false,
}: SkillsExplorerProps) {
    const router = useRouter();
    const searchParams = useSearchParams();
    const accent = VARIANT_ACCENT[variant];
    const workspace = useWorkspace();
    const { locale, t } = useLocale();

    const [viewMode, setViewMode] = useState<ExplorerViewMode>(defaultView);
    const [searchQuery, setSearchQuery] = useState('');
    const [localCategory, setLocalCategory] = useState(
        () => getSkillCategory(initialCategory)?.key ?? ''
    );
    const [selectedOwner, setSelectedOwner] = useState('');
    const [sortBy, setSortBy] = useState<ExplorerSortKey>('rank');
    const [activeIndex, setActiveIndex] = useState(0);
    const [inspectedSlug, setInspectedSlug] = useState<string | null>(null);

    const searchInputRef = useRef<HTMLInputElement>(null);
    const listContainerRef = useRef<HTMLDivElement>(null);

    const urlCategory = syncCategoryToUrl
        ? getSkillCategory(searchParams.get('category'))?.key ?? ''
        : '';
    const selectedCategory = syncCategoryToUrl ? urlCategory : localCategory;

    const handleCategoryChange = useCallback(
        (nextKey: string) => {
            setActiveIndex(0);
            if (syncCategoryToUrl) {
                const params = new URLSearchParams(searchParams.toString());
                if (nextKey) {
                    params.set('category', nextKey);
                } else {
                    params.delete('category');
                }
                params.delete('page');
                const qs = params.toString();
                router.replace(qs ? `/all?${qs}` : '/all', { scroll: false });
            } else {
                setLocalCategory(nextKey);
            }
        },
        [router, searchParams, syncCategoryToUrl]
    );

    // Precompute owners with counts sorted by count desc, then alphabetically
    const ownerOptions = useMemo(() => {
        const counts = new Map<string, number>();
        for (const skill of skills) {
            counts.set(skill.owner, (counts.get(skill.owner) ?? 0) + 1);
        }
        return Array.from(counts.entries())
            .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
            .map(([owner, count]) => ({ owner, count }));
    }, [skills]);

    // Precompute category counts for the current dataset
    const categoryCounts = useMemo(() => {
        const counts: Record<string, number> = {};
        for (const cat of SKILL_CATEGORIES) {
            counts[cat.key] = skills.filter((skill) => matchesSkillCategory(skill, cat.key)).length;
        }
        return counts;
    }, [skills]);

    // Filter + sort skills
    const filteredSkills = useMemo(() => {
        const trimmed = searchQuery.trim().toLowerCase();

        const filtered = skills.filter((skill) => {
            if (selectedCategory && !matchesSkillCategory(skill, selectedCategory)) {
                return false;
            }
            if (selectedOwner && skill.owner !== selectedOwner) {
                return false;
            }
            if (trimmed) {
                const slug = formatSkillSlug(skill).toLowerCase();
                const haystack = `${skill.name} ${skill.owner} ${skill.repo} ${slug} ${skill.description ?? ''}`.toLowerCase();
                if (!haystack.includes(trimmed)) {
                    return false;
                }
            }
            return true;
        });

        const sorted = [...filtered];
        if (sortBy === 'downloads') {
            sorted.sort((a, b) => parseDownloads(b.downloads) - parseDownloads(a.downloads) || a.rank - b.rank);
        } else if (sortBy === 'name') {
            sorted.sort((a, b) => a.name.localeCompare(b.name) || a.rank - b.rank);
        } else {
            sorted.sort((a, b) => a.rank - b.rank);
        }
        return sorted;
    }, [skills, searchQuery, selectedCategory, selectedOwner, sortBy]);

    // Active filter count
    const activeFilterCount =
        (searchQuery.trim() ? 1 : 0) +
        (selectedCategory ? 1 : 0) +
        (selectedOwner ? 1 : 0) +
        (sortBy !== 'rank' ? 1 : 0);

    const handleResetFilters = useCallback(() => {
        setSearchQuery('');
        setSelectedOwner('');
        setSortBy('rank');
        setActiveIndex(0);
        if (selectedCategory) {
            handleCategoryChange('');
        }
    }, [handleCategoryChange, selectedCategory]);

    // Derived clamped active index (hydration-safe, zero setState in useEffect)
    const clampedActiveIndex =
        filteredSkills.length === 0 ? -1 : Math.min(activeIndex, filteredSkills.length - 1);

    // Derived inspected skill for Drawer (list/cards) and Split Preview pane
    const drawerSkill = useMemo(() => {
        if (!inspectedSlug) return null;
        return filteredSkills.find((s) => formatSkillSlug(s) === inspectedSlug) ?? null;
    }, [filteredSkills, inspectedSlug]);

    const splitSelectedSkill = useMemo(() => {
        if (drawerSkill) return drawerSkill;
        if (clampedActiveIndex >= 0) return filteredSkills[clampedActiveIndex] ?? null;
        return filteredSkills[0] ?? null;
    }, [drawerSkill, clampedActiveIndex, filteredSkills]);

    // Scroll active keyboard row into view
    useEffect(() => {
        if (clampedActiveIndex < 0) return;
        const activeEl = listContainerRef.current?.querySelector<HTMLElement>(
            `[data-skill-index="${clampedActiveIndex}"]`
        );
        activeEl?.scrollIntoView({ block: 'nearest' });
    }, [clampedActiveIndex, viewMode]);

    // Keyboard navigation: j/k, ArrowDown/ArrowUp, Enter, Escape, /
    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.metaKey || event.ctrlKey || event.altKey) return;
            if (isCommandPaletteOpen()) return;

            if (event.key === 'Escape') {
                if (document.activeElement === searchInputRef.current) {
                    searchInputRef.current?.blur();
                    return;
                }
                if (inspectedSlug) {
                    event.preventDefault();
                    setInspectedSlug(null);
                }
                return;
            }

            if (isEditableTarget(event.target)) return;

            if (event.key === '/') {
                event.preventDefault();
                searchInputRef.current?.focus();
                searchInputRef.current?.select();
                return;
            }

            if (filteredSkills.length === 0) return;

            if (event.key === 'j' || event.key === 'ArrowDown') {
                event.preventDefault();
                setActiveIndex((prev) => {
                    const next = prev < 0 ? 0 : (prev + 1) % filteredSkills.length;
                    if (viewMode === 'split' && filteredSkills[next]) {
                        setInspectedSlug(formatSkillSlug(filteredSkills[next]));
                    }
                    return next;
                });
                return;
            }

            if (event.key === 'k' || event.key === 'ArrowUp') {
                event.preventDefault();
                setActiveIndex((prev) => {
                    const next = prev <= 0 ? filteredSkills.length - 1 : prev - 1;
                    if (viewMode === 'split' && filteredSkills[next]) {
                        setInspectedSlug(formatSkillSlug(filteredSkills[next]));
                    }
                    return next;
                });
                return;
            }

            if (event.key === 'Enter') {
                // Allow focused native buttons/links to handle their own Enter activation
                if (
                    event.target instanceof HTMLElement &&
                    event.target.closest('a, button') &&
                    !event.target.hasAttribute('data-skill-row')
                ) {
                    return;
                }

                const activeSkill =
                    clampedActiveIndex >= 0 ? filteredSkills[clampedActiveIndex] : null;
                if (!activeSkill) return;

                event.preventDefault();
                const slug = formatSkillSlug(activeSkill);

                if (viewMode === 'split' || inspectedSlug === slug) {
                    router.push(getSkillHref(activeSkill));
                } else {
                    setInspectedSlug(slug);
                }
            }
        };

        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [clampedActiveIndex, filteredSkills, inspectedSlug, router, viewMode]);

    const handleSelectSkill = useCallback((skill: Skill, index: number) => {
        setActiveIndex(index);
        setInspectedSlug(formatSkillSlug(skill));
    }, []);

    return (
        <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
            {/* Explorer Toolbar */}
            <div className="border-b border-border bg-chrome/50 px-4 py-2.5 space-y-2 shrink-0">
                {/* Row 1: Search, Owner, Sort, View Switcher, Reset */}
                <div className="flex flex-wrap items-center gap-2">
                    {/* Inline Filter Input */}
                    <div className="relative flex-1 min-w-[200px] max-w-md">
                        <span
                            className="material-icons-outlined text-[16px] text-text-muted absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                            aria-hidden="true"
                        >
                            filter_list
                        </span>
                        <input
                            ref={searchInputRef}
                            type="text"
                            value={searchQuery}
                            onChange={(e) => {
                                setSearchQuery(e.target.value);
                                setActiveIndex(0);
                            }}
                            placeholder={t('explorer.filterPlaceholder')}
                            aria-label={t('explorer.filterAria')}
                            className="w-full h-8 pl-8 pr-12 rounded-md bg-background border border-border focus:border-accent text-xs font-mono text-text-primary placeholder:text-text-muted focus:outline-none transition-colors"
                        />
                        {searchQuery ? (
                            <button
                                type="button"
                                onClick={() => {
                                    setSearchQuery('');
                                    setActiveIndex(0);
                                    searchInputRef.current?.focus();
                                }}
                                aria-label={t('explorer.clearFilterAria')}
                                className="absolute right-2 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary cursor-pointer"
                            >
                                <span className="material-icons-outlined text-[15px]" aria-hidden="true">
                                    close
                                </span>
                            </button>
                        ) : (
                            <kbd className="kbd-chip absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none">
                                /
                            </kbd>
                        )}
                    </div>

                    {/* Owner Filter Dropdown */}
                    <div className="flex items-center">
                        <label htmlFor={`owner-filter-${variant}`} className="sr-only">
                            {t('explorer.filterByOwner')}
                        </label>
                        <select
                            id={`owner-filter-${variant}`}
                            value={selectedOwner}
                            onChange={(e) => {
                                setSelectedOwner(e.target.value);
                                setActiveIndex(0);
                            }}
                            aria-label={t('explorer.filterByOwner')}
                            className="h-8 px-2.5 rounded-md bg-background border border-border hover:border-border-strong text-xs font-mono text-text-primary focus:outline-none focus:border-accent cursor-pointer"
                        >
                            <option value="">{t('explorer.allOwners', { count: ownerOptions.length })}</option>
                            {ownerOptions.map(({ owner, count }) => (
                                <option key={owner} value={owner}>
                                    {owner} ({count})
                                </option>
                            ))}
                        </select>
                    </div>

                    {/* Sort Selector */}
                    <div className="flex items-center">
                        <label htmlFor={`sort-select-${variant}`} className="sr-only">
                            {t('explorer.sortSkills')}
                        </label>
                        <select
                            id={`sort-select-${variant}`}
                            value={sortBy}
                            onChange={(e) => {
                                setSortBy(e.target.value as ExplorerSortKey);
                                setActiveIndex(0);
                            }}
                            aria-label={t('explorer.sortSkills')}
                            className="h-8 px-2.5 rounded-md bg-background border border-border hover:border-border-strong text-xs font-mono text-text-primary focus:outline-none focus:border-accent cursor-pointer"
                        >
                            <option value="rank">{t('explorer.sortRank')}</option>
                            <option value="downloads">{t('explorer.sortDownloads')}</option>
                            <option value="name">{t('explorer.sortName')}</option>
                        </select>
                    </div>

                    {/* Reset Filters Button */}
                    {activeFilterCount > 0 && (
                        <button
                            type="button"
                            onClick={handleResetFilters}
                            className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md bg-surface border border-border hover:border-border-strong hover:bg-surface-hover text-xs font-mono text-text-secondary hover:text-text-primary transition-colors cursor-pointer whitespace-nowrap"
                        >
                            <span className="material-icons-outlined text-[14px]" aria-hidden="true">
                                restart_alt
                            </span>
                            <span>{t('common.reset')}</span>
                            <span className="mono-num text-[10px] px-1 py-0.2 rounded bg-accent-soft text-accent border border-accent/25">
                                {activeFilterCount}
                            </span>
                        </button>
                    )}

                    {/* Multi-View Switcher */}
                    <div
                        role="group"
                        aria-label={t('explorer.viewModeAria')}
                        className="ml-auto inline-flex items-center rounded-md bg-background border border-border p-0.5 shrink-0"
                    >
                        {(
                            [
                                { id: 'list', label: t('explorer.viewList'), icon: 'view_list' },
                                { id: 'cards', label: t('explorer.viewCards'), icon: 'grid_view' },
                                { id: 'split', label: t('explorer.viewSplit'), icon: 'vertical_split' },
                            ] as const
                        ).map((mode) => {
                            const active = viewMode === mode.id;
                            return (
                                <button
                                    key={mode.id}
                                    type="button"
                                    onClick={() => setViewMode(mode.id)}
                                    aria-pressed={active}
                                    className={clsx(
                                        'inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-mono transition-colors cursor-pointer whitespace-nowrap',
                                        active
                                            ? 'bg-surface-elevated text-text-primary border border-border-strong shadow-xs'
                                            : 'text-text-secondary hover:text-text-primary border border-transparent'
                                    )}
                                >
                                    <span className="material-icons-outlined text-[14px]" aria-hidden="true">
                                        {mode.icon}
                                    </span>
                                    <span className="hidden sm:inline">{mode.label}</span>
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* Row 2: Category Quick-Filter Pills */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                    <button
                        type="button"
                        onClick={() => handleCategoryChange('')}
                        aria-pressed={selectedCategory === ''}
                        className={clsx(
                            'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-mono border transition-colors shrink-0 cursor-pointer whitespace-nowrap',
                            selectedCategory === ''
                                ? 'bg-accent-soft border-accent/40 text-accent font-medium'
                                : 'bg-surface border-border text-text-secondary hover:border-border-strong hover:text-text-primary'
                        )}
                    >
                        <span>{t('common.all')}</span>
                        <span className="mono-num text-[11px] opacity-75">{skills.length}</span>
                    </button>

                    {SKILL_CATEGORIES.map((category) => {
                        const active = selectedCategory === category.key;
                        const count = categoryCounts[category.key] ?? 0;
                        return (
                            <button
                                key={category.key}
                                type="button"
                                onClick={() => handleCategoryChange(active ? '' : category.key)}
                                aria-pressed={active}
                                className={clsx(
                                    'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-mono border transition-colors shrink-0 cursor-pointer whitespace-nowrap',
                                    active
                                        ? 'bg-accent-soft border-accent/40 text-accent font-medium'
                                        : 'bg-surface border-border text-text-secondary hover:border-border-strong hover:text-text-primary'
                                )}
                            >
                                <span className="material-icons-outlined text-[13px]" aria-hidden="true">
                                    {category.icon}
                                </span>
                                <span>{getCategoryLabel(locale, category.key, category.label)}</span>
                                <span className="mono-num text-[11px] opacity-75">{count}</span>
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Main Explorer Content Area */}
            <div className="flex-1 flex min-h-0 overflow-hidden relative">
                {filteredSkills.length === 0 ? (
                    <div className="flex-1 overflow-y-auto p-6 flex items-center justify-center">
                        <EmptyState
                            icon="search_off"
                            title={t('explorer.emptyTitle')}
                            description={t('explorer.emptyDescription')}
                            action={
                                activeFilterCount > 0 ? (
                                    <button
                                        type="button"
                                        onClick={handleResetFilters}
                                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-accent hover:bg-accent-hover text-accent-fg text-xs font-medium transition-colors cursor-pointer"
                                    >
                                        <span className="material-icons-outlined text-[15px]" aria-hidden="true">
                                            restart_alt
                                        </span>
                                        {t('common.resetFilters')}
                                    </button>
                                ) : undefined
                            }
                        />
                    </div>
                ) : viewMode === 'split' ? (
                    <div className="flex-1 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_390px] min-h-0 overflow-hidden">
                        {/* Left Scrollable Skill List */}
                        <div
                            ref={listContainerRef}
                            role="listbox"
                            aria-label={t('explorer.skillsListAria')}
                            className="overflow-y-auto divide-y divide-border min-h-0"
                        >
                            {filteredSkills.map((skill, index) => {
                                const slug = formatSkillSlug(skill);
                                const skillKey = normalizeSkillKey(skill);
                                const isFavorited = Boolean(workspace.favorites[skillKey]);
                                const meta = getSkillPersonalMeta(workspace, skillKey);
                                const hasNote = meta.note.trim().length > 0;
                                const isActive = index === clampedActiveIndex;
                                const isInspected =
                                    splitSelectedSkill && formatSkillSlug(splitSelectedSkill) === slug;
                                const categories = getMatchingCategories(skill).slice(0, 1);

                                return (
                                    <div
                                        key={slug}
                                        role="option"
                                        aria-selected={Boolean(isInspected)}
                                        tabIndex={isActive ? 0 : -1}
                                        data-skill-index={index}
                                        data-skill-row="true"
                                        onClick={() => handleSelectSkill(skill, index)}
                                        className={clsx(
                                            'group flex items-center gap-3 px-4 py-2.5 cursor-pointer border-l-2 transition-colors',
                                            isInspected
                                                ? clsx('bg-accent-soft/70', accent.activeRowBorder)
                                                : isActive
                                                    ? 'bg-surface-hover/70 border-l-border-strong'
                                                    : 'border-l-transparent hover:bg-surface-hover/40'
                                        )}
                                    >
                                        <span
                                            className={clsx(
                                                'mono-num text-xs font-semibold w-8 text-right shrink-0',
                                                accent.rankText
                                            )}
                                        >
                                            #{skill.rank}
                                        </span>
                                        <div className="min-w-0 flex-1">
                                            <div className="flex items-center gap-1.5 min-w-0">
                                                <span
                                                    className={clsx(
                                                        'text-xs font-semibold text-text-primary truncate',
                                                        accent.hoverText
                                                    )}
                                                >
                                                    {skill.name}
                                                </span>
                                                {meta.status === 'installed' && (
                                                    <span
                                                        title={t('explorer.statusInstalled')}
                                                        className="material-icons-outlined text-[13px] text-status-emerald shrink-0"
                                                        aria-label={t('explorer.statusInstalled')}
                                                    >
                                                        check_circle
                                                    </span>
                                                )}
                                                {meta.status === 'pinned' && (
                                                    <span
                                                        title={t('explorer.statusPinned')}
                                                        className="material-icons-outlined text-[13px] text-accent shrink-0"
                                                        aria-label={t('explorer.statusPinned')}
                                                    >
                                                        push_pin
                                                    </span>
                                                )}
                                                {hasNote && (
                                                    <span
                                                        title={t('explorer.hasNote')}
                                                        className="material-icons-outlined text-[13px] text-text-muted shrink-0"
                                                        aria-label={t('explorer.hasNote')}
                                                    >
                                                        sticky_note_2
                                                    </span>
                                                )}
                                                {categories[0] && (
                                                    <span className="hidden sm:inline-flex px-1.5 py-0.2 rounded bg-background border border-border text-[10px] font-mono text-text-muted shrink-0">
                                                        {getCategoryLabel(locale, categories[0].key, categories[0].label)}
                                                    </span>
                                                )}
                                            </div>
                                            <div className="text-[11px] font-mono text-text-secondary truncate">
                                                {skill.owner}/{skill.repo}
                                            </div>
                                        </div>
                                        <span className="mono-num text-xs text-text-secondary shrink-0">
                                            {skill.downloads}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                toggleFavorite(skill);
                                            }}
                                            aria-pressed={isFavorited}
                                            aria-label={
                                                isFavorited
                                                    ? t('explorer.removeSkillFromFavoritesAria', { name: skill.name })
                                                    : t('explorer.addSkillToFavoritesAria', { name: skill.name })
                                            }
                                            title={isFavorited ? t('explorer.removeFromFavorites') : t('explorer.addToFavorites')}
                                            className={clsx(
                                                'inline-flex items-center justify-center p-1 rounded border transition-colors cursor-pointer shrink-0',
                                                isFavorited
                                                    ? 'bg-status-amber-soft border-status-amber-border text-status-amber'
                                                    : 'bg-background/70 border-border hover:border-border-strong hover:bg-surface-hover text-text-muted hover:text-status-amber'
                                            )}
                                        >
                                            <span className="material-icons-outlined text-[14px]" aria-hidden="true">
                                                {isFavorited ? 'star' : 'star_outline'}
                                            </span>
                                        </button>
                                        <CopyCommandButton command={getSkillInstallCommand(skill)} />
                                    </div>
                                );
                            })}
                        </div>

                        {/* Right Live Inspector Pane (Docked on Desktop) */}
                        <div className="hidden lg:flex flex-col min-h-0 overflow-hidden">
                            <SkillInspector
                                skill={splitSelectedSkill}
                                variant={variant}
                                mode="pane"
                            />
                        </div>

                        {/* Narrow viewport drawer fallback when clicking a row in Split mode */}
                        {drawerSkill && (
                            <div className="lg:hidden">
                                <SkillInspector
                                    skill={drawerSkill}
                                    variant={variant}
                                    mode="drawer"
                                    onClose={() => setInspectedSlug(null)}
                                />
                            </div>
                        )}
                    </div>
                ) : viewMode === 'cards' ? (
                    <div
                        ref={listContainerRef}
                        className="flex-1 overflow-y-auto p-4 min-h-0"
                    >
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                            {filteredSkills.map((skill, index) => {
                                const slug = formatSkillSlug(skill);
                                const skillKey = normalizeSkillKey(skill);
                                const isFavorited = Boolean(workspace.favorites[skillKey]);
                                const meta = getSkillPersonalMeta(workspace, skillKey);
                                const hasNote = meta.note.trim().length > 0;
                                const isActive = index === clampedActiveIndex;
                                const isInspected = inspectedSlug === slug;
                                const categories = getMatchingCategories(skill).slice(0, 2);

                                return (
                                    <div
                                        key={slug}
                                        role="button"
                                        tabIndex={isActive ? 0 : -1}
                                        data-skill-index={index}
                                        data-skill-row="true"
                                        onClick={() => handleSelectSkill(skill, index)}
                                        className={clsx(
                                            'group tech-card rounded-md p-3.5 flex flex-col justify-between text-left cursor-pointer transition-colors',
                                            accent.cardHoverBorder,
                                            isInspected
                                                ? 'border-accent bg-accent-soft/30'
                                                : isActive
                                                    ? 'border-border-strong bg-surface-hover/50'
                                                    : 'hover:bg-surface-hover/40'
                                        )}
                                    >
                                        <div>
                                            <div className="flex items-start justify-between gap-2">
                                                <div className="min-w-0">
                                                    <div className="flex items-center gap-1.5 min-w-0">
                                                        <h3
                                                            className={clsx(
                                                                'font-semibold text-sm text-text-primary truncate transition-colors',
                                                                accent.hoverText
                                                            )}
                                                            title={skill.name}
                                                        >
                                                            {skill.name}
                                                        </h3>
                                                        {meta.status === 'installed' && (
                                                            <span
                                                                title={t('explorer.statusInstalled')}
                                                                className="material-icons-outlined text-[13px] text-status-emerald shrink-0"
                                                            >
                                                                check_circle
                                                            </span>
                                                        )}
                                                        {meta.status === 'pinned' && (
                                                            <span
                                                                title={t('explorer.statusPinned')}
                                                                className="material-icons-outlined text-[13px] text-accent shrink-0"
                                                            >
                                                                push_pin
                                                            </span>
                                                        )}
                                                        {hasNote && (
                                                            <span
                                                                title={t('explorer.hasNote')}
                                                                className="material-icons-outlined text-[13px] text-text-muted shrink-0"
                                                            >
                                                                sticky_note_2
                                                            </span>
                                                        )}
                                                    </div>
                                                    <p className="text-xs font-mono text-text-secondary truncate mt-0.5">
                                                        {skill.owner}/{skill.repo}
                                                    </p>
                                                </div>
                                                <span
                                                    className={clsx(
                                                        'mono-num text-xs font-semibold shrink-0 flex items-center gap-0.5',
                                                        accent.rankText
                                                    )}
                                                >
                                                    {accent.icon && (
                                                        <span className="material-icons-outlined text-[12px]" aria-hidden="true">
                                                            {accent.icon}
                                                        </span>
                                                    )}
                                                    #{skill.rank}
                                                </span>
                                            </div>

                                            {categories.length > 0 && (
                                                <div className="flex flex-wrap gap-1 mt-2.5">
                                                    {categories.map((cat) => (
                                                        <span
                                                            key={cat.key}
                                                            className="px-1.5 py-0.5 rounded bg-background border border-border text-[10px] font-mono text-text-muted"
                                                        >
                                                            {getCategoryLabel(locale, cat.key, cat.label)}
                                                        </span>
                                                    ))}
                                                </div>
                                            )}
                                        </div>

                                        <div className="flex items-center justify-between gap-2 mt-3 pt-2.5 border-t border-border/70">
                                            <span className="mono-num text-xs font-semibold text-text-primary flex items-center gap-1">
                                                <span className="material-icons-outlined text-[14px] text-text-muted" aria-hidden="true">
                                                    download
                                                </span>
                                                {skill.downloads}
                                            </span>
                                            <div className="flex items-center gap-1.5">
                                                <button
                                                    type="button"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        toggleFavorite(skill);
                                                    }}
                                                    aria-pressed={isFavorited}
                                                    aria-label={
                                                        isFavorited
                                                            ? t('explorer.removeSkillFromFavoritesAria', { name: skill.name })
                                                            : t('explorer.addSkillToFavoritesAria', { name: skill.name })
                                                    }
                                                    title={isFavorited ? t('explorer.removeFromFavorites') : t('explorer.addToFavorites')}
                                                    className={clsx(
                                                        'inline-flex items-center justify-center p-1 rounded border transition-colors cursor-pointer shrink-0',
                                                        isFavorited
                                                            ? 'bg-status-amber-soft border-status-amber-border text-status-amber'
                                                            : 'bg-background/70 border-border hover:border-border-strong hover:bg-surface-hover text-text-muted hover:text-status-amber'
                                                    )}
                                                >
                                                    <span className="material-icons-outlined text-[13px]" aria-hidden="true">
                                                        {isFavorited ? 'star' : 'star_outline'}
                                                    </span>
                                                </button>
                                                <CopyCommandButton command={getSkillInstallCommand(skill)} />
                                                <span
                                                    className="inline-flex items-center gap-0.5 text-[11px] font-mono text-text-muted group-hover:text-text-primary transition-colors whitespace-nowrap"
                                                    aria-hidden="true"
                                                >
                                                    <span>{t('explorer.inspect')}</span>
                                                    <span className="material-icons-outlined text-[14px]">
                                                        chevron_right
                                                    </span>
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                ) : (
                    /* Dense List View (IDE Table / Tree-Row Style) */
                    <div ref={listContainerRef} className="flex-1 overflow-y-auto min-h-0">
                        {/* Sticky Table Header */}
                        <div className="sticky top-0 z-10 grid grid-cols-[48px_minmax(0,1fr)_auto] md:grid-cols-[48px_minmax(0,2fr)_minmax(0,1.4fr)_140px_92px_118px] gap-3 items-center px-4 py-1.5 border-b border-border bg-chrome text-text-muted mono-label">
                            <span className="text-right">{t('explorer.colRank')}</span>
                            <span>{t('explorer.colSkill')}</span>
                            <span className="hidden md:block">{t('explorer.colRepository')}</span>
                            <span className="hidden lg:block">{t('explorer.colCategory')}</span>
                            <span className="hidden md:block text-right">{t('explorer.colDownloads')}</span>
                            <span className="text-right">{t('explorer.colActions')}</span>
                        </div>

                        <div role="listbox" aria-label={t('explorer.skillsTableAria')} className="divide-y divide-border/70">
                            {filteredSkills.map((skill, index) => {
                                const slug = formatSkillSlug(skill);
                                const skillKey = normalizeSkillKey(skill);
                                const isFavorited = Boolean(workspace.favorites[skillKey]);
                                const meta = getSkillPersonalMeta(workspace, skillKey);
                                const hasNote = meta.note.trim().length > 0;
                                const isActive = index === clampedActiveIndex;
                                const isInspected = inspectedSlug === slug;
                                const primaryCategory = getMatchingCategories(skill)[0];

                                return (
                                    <div
                                        key={slug}
                                        role="option"
                                        aria-selected={isInspected || isActive}
                                        tabIndex={isActive ? 0 : -1}
                                        data-skill-index={index}
                                        data-skill-row="true"
                                        onClick={() => handleSelectSkill(skill, index)}
                                        className={clsx(
                                            'group grid grid-cols-[48px_minmax(0,1fr)_auto] md:grid-cols-[48px_minmax(0,2fr)_minmax(0,1.4fr)_140px_92px_118px] gap-3 items-center px-4 py-2 cursor-pointer border-l-2 transition-colors',
                                            isInspected
                                                ? clsx('bg-accent-soft/70', accent.activeRowBorder)
                                                : isActive
                                                    ? 'bg-surface-hover/70 border-l-border-strong'
                                                    : 'border-l-transparent hover:bg-surface-hover/40'
                                        )}
                                    >
                                        {/* Rank */}
                                        <span
                                            className={clsx(
                                                'mono-num text-xs font-semibold text-right flex items-center justify-end gap-0.5',
                                                accent.rankText
                                            )}
                                        >
                                            {accent.icon && (
                                                <span className="material-icons-outlined text-[12px]" aria-hidden="true">
                                                    {accent.icon}
                                                </span>
                                            )}
                                            #{skill.rank}
                                        </span>

                                        {/* Skill Name (+ status indicators + repo on mobile) */}
                                        <div className="min-w-0">
                                            <div className="flex items-center gap-1.5 min-w-0">
                                                <span
                                                    className={clsx(
                                                        'text-xs font-semibold text-text-primary truncate transition-colors',
                                                        accent.hoverText
                                                    )}
                                                    title={skill.name}
                                                >
                                                    {skill.name}
                                                </span>
                                                {meta.status === 'installed' && (
                                                    <span
                                                        title={t('explorer.statusInstalled')}
                                                        className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded bg-status-emerald-soft border border-status-emerald-border text-[10px] font-mono text-status-emerald shrink-0 whitespace-nowrap"
                                                    >
                                                        <span className="material-icons-outlined text-[11px]" aria-hidden="true">
                                                            check_circle
                                                        </span>
                                                        <span className="hidden xl:inline">{t('explorer.statusInstalled')}</span>
                                                    </span>
                                                )}
                                                {meta.status === 'pinned' && (
                                                    <span
                                                        title={t('explorer.statusPinned')}
                                                        className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded bg-accent-soft border border-accent/30 text-[10px] font-mono text-accent shrink-0 whitespace-nowrap"
                                                    >
                                                        <span className="material-icons-outlined text-[11px]" aria-hidden="true">
                                                            push_pin
                                                        </span>
                                                        <span className="hidden xl:inline">{t('explorer.statusPinned')}</span>
                                                    </span>
                                                )}
                                                {hasNote && (
                                                    <span
                                                        title={t('explorer.hasNote')}
                                                        className="material-icons-outlined text-[13px] text-text-muted shrink-0"
                                                        aria-label={t('explorer.hasNote')}
                                                    >
                                                        sticky_note_2
                                                    </span>
                                                )}
                                            </div>
                                            <div className="md:hidden text-[11px] font-mono text-text-secondary truncate">
                                                {skill.owner}/{skill.repo}
                                            </div>
                                        </div>

                                        {/* Owner/Repo (desktop) */}
                                        <div className="hidden md:block text-xs font-mono text-text-secondary truncate" title={`${skill.owner}/${skill.repo}`}>
                                            {skill.owner}/{skill.repo}
                                        </div>

                                        {/* Category Pill (lg+) */}
                                        <div className="hidden lg:flex items-center min-w-0">
                                            {primaryCategory ? (
                                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-background border border-border text-[11px] font-mono text-text-secondary truncate">
                                                    <span className="material-icons-outlined text-[12px] text-text-muted shrink-0" aria-hidden="true">
                                                        {primaryCategory.icon}
                                                    </span>
                                                    <span className="truncate">{getCategoryLabel(locale, primaryCategory.key, primaryCategory.label)}</span>
                                                </span>
                                            ) : (
                                                <span className="text-[11px] font-mono text-text-muted">—</span>
                                            )}
                                        </div>

                                        {/* Downloads */}
                                        <div className="hidden md:block mono-num text-xs text-text-primary text-right">
                                            {skill.downloads}
                                        </div>

                                        {/* Quick Actions */}
                                        <div className="flex items-center justify-end gap-1.5">
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    toggleFavorite(skill);
                                                }}
                                                aria-pressed={isFavorited}
                                                aria-label={
                                                    isFavorited
                                                        ? t('explorer.removeSkillFromFavoritesAria', { name: skill.name })
                                                        : t('explorer.addSkillToFavoritesAria', { name: skill.name })
                                                }
                                                title={isFavorited ? t('explorer.removeFromFavorites') : t('explorer.addToFavorites')}
                                                className={clsx(
                                                    'inline-flex items-center justify-center p-1 rounded border transition-colors cursor-pointer',
                                                    isFavorited
                                                        ? 'bg-status-amber-soft border-status-amber-border text-status-amber'
                                                        : 'bg-background/70 border-border hover:border-border-strong hover:bg-surface-hover text-text-muted hover:text-status-amber'
                                                )}
                                            >
                                                <span className="material-icons-outlined text-[14px]" aria-hidden="true">
                                                    {isFavorited ? 'star' : 'star_outline'}
                                                </span>
                                            </button>
                                            <CopyCommandButton command={getSkillInstallCommand(skill)} />
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    handleSelectSkill(skill, index);
                                                }}
                                                aria-label={t('explorer.inspectSkillAria', { name: skill.name })}
                                                title={t('explorer.inspectSkill')}
                                                className="inline-flex items-center justify-center p-1 rounded border border-border bg-background/70 hover:border-border-strong hover:bg-surface-hover text-text-muted hover:text-text-primary transition-colors cursor-pointer"
                                            >
                                                <span className="material-icons-outlined text-[14px]" aria-hidden="true">
                                                    view_sidebar
                                                </span>
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}

                {/* Right-Side Inspector Drawer for List & Cards modes */}
                {viewMode !== 'split' && (
                    <SkillInspector
                        skill={drawerSkill}
                        variant={variant}
                        mode="drawer"
                        onClose={() => setInspectedSlug(null)}
                    />
                )}
            </div>

            {/* IDE Status Footer with Keyboard Shortcut Hints */}
            <footer className="px-4 py-1.5 border-t border-border bg-chrome flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-text-muted shrink-0">
                <div className="flex flex-wrap items-center gap-3">
                    <span className="inline-flex items-center gap-1">
                        <kbd className="kbd-chip">j</kbd>
                        <kbd className="kbd-chip">k</kbd>
                        <span>{t('explorer.footerNavigate')}</span>
                    </span>
                    <span className="inline-flex items-center gap-1">
                        <kbd className="kbd-chip">↵</kbd>
                        <span>{viewMode === 'split' ? t('explorer.footerOpenDetail') : t('explorer.footerInspectOrOpen')}</span>
                    </span>
                    <span className="inline-flex items-center gap-1">
                        <kbd className="kbd-chip">/</kbd>
                        <span>{t('explorer.footerFilter')}</span>
                    </span>
                    <span className="inline-flex items-center gap-1">
                        <kbd className="kbd-chip">ESC</kbd>
                        <span>{t('explorer.footerClose')}</span>
                    </span>
                </div>
                <div className="mono-num text-text-secondary">
                    {t('explorer.footerCount', { filtered: filteredSkills.length, total: skills.length })}
                </div>
            </footer>
        </div>
    );
}
