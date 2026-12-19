'use client';

import { useState } from 'react';
import Link from 'next/link';
import clsx from 'clsx';
import { normalizeSkillKey } from '../lib/skill-slug';
import {
    addSkillToStack,
    createCatalogStackItem,
    createStack,
    getSkillPersonalMeta,
    removeSkillFromStack,
    setSkillInstallStatus,
    setSkillNote,
    toggleFavorite,
    useWorkspace,
    type InstallStatus,
} from '../lib/workspace-store';

import { useLocale } from './LocaleProvider';
import type { TranslationKey } from '../lib/i18n';

export interface SkillWorkspacePanelProps {
    skill: {
        owner: string;
        repo: string;
        name: string;
        downloads?: string;
        rank?: number;
        url?: string;
        description?: string;
    };
    variant?: 'card' | 'inspector';
}

const STATUS_OPTIONS: readonly {
    value: InstallStatus;
    labelKey: TranslationKey;
    icon: string;
    activeClass: string;
}[] = [
    {
        value: 'not_installed',
        labelKey: 'workspacePanel.statusNotInstalled',
        icon: 'radio_button_unchecked',
        activeClass: 'bg-surface-elevated border-border-strong text-text-primary',
    },
    {
        value: 'installed',
        labelKey: 'workspacePanel.statusInstalled',
        icon: 'check_circle',
        activeClass: 'bg-status-emerald-soft border-status-emerald-border text-status-emerald',
    },
    {
        value: 'pinned',
        labelKey: 'workspacePanel.statusPinned',
        icon: 'push_pin',
        activeClass: 'bg-accent-soft border-accent/35 text-accent',
    },
];

export function SkillWorkspacePanel({
    skill,
    variant = 'card',
}: SkillWorkspacePanelProps) {
    const { t } = useLocale();
    const workspace = useWorkspace();
    const [stackMenuOpen, setStackMenuOpen] = useState(false);
    const [newStackName, setNewStackName] = useState('');

    const skillKey = normalizeSkillKey(skill);
    const isFavorited = Boolean(workspace.favorites[skillKey]);
    const meta = getSkillPersonalMeta(workspace, skillKey);
    const catalogItem = createCatalogStackItem(skill);

    const containingStacks = workspace.stacks.filter((stack) =>
        stack.items.some((item) => item.kind === 'catalog' && item.key === skillKey)
    );

    const handleToggleFavorite = () => {
        toggleFavorite({
            owner: skill.owner,
            repo: skill.repo,
            name: skill.name,
            downloads: skill.downloads,
            rank: skill.rank,
            url: skill.url,
            description: skill.description,
        });
    };

    const handleToggleStackMembership = (stackId: string, isMember: boolean) => {
        if (isMember) {
            removeSkillFromStack(stackId, catalogItem);
        } else {
            addSkillToStack(stackId, catalogItem);
        }
    };

    const handleQuickCreateStack = (event: React.FormEvent) => {
        event.preventDefault();
        const trimmed = newStackName.trim();
        if (!trimmed) return;
        createStack({
            name: trimmed,
            items: [catalogItem],
        });
        setNewStackName('');
    };

    const content = (
        <div className={clsx('space-y-3.5', variant === 'card' ? 'p-4' : '')}>
            {/* Row 1: Favorite + Add to Stack */}
            <div className="flex items-center gap-2">
                <button
                    type="button"
                    onClick={handleToggleFavorite}
                    aria-pressed={isFavorited}
                    className={clsx(
                        'flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-mono transition-colors cursor-pointer whitespace-nowrap',
                        isFavorited
                            ? 'bg-status-amber-soft border-status-amber-border text-status-amber font-medium'
                            : 'bg-background border-border hover:border-border-strong hover:bg-surface-hover text-text-secondary hover:text-text-primary'
                    )}
                >
                    <span className="material-icons-outlined text-[15px]" aria-hidden="true">
                        {isFavorited ? 'star' : 'star_outline'}
                    </span>
                    <span>{isFavorited ? t('workspacePanel.favorited') : t('workspacePanel.favorite')}</span>
                </button>

                <button
                    type="button"
                    onClick={() => setStackMenuOpen((open) => !open)}
                    aria-expanded={stackMenuOpen}
                    className={clsx(
                        'flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-mono transition-colors cursor-pointer whitespace-nowrap',
                        containingStacks.length > 0
                            ? 'bg-accent-soft border-accent/35 text-accent font-medium'
                            : 'bg-background border-border hover:border-border-strong hover:bg-surface-hover text-text-secondary hover:text-text-primary'
                    )}
                >
                    <span className="material-icons-outlined text-[15px]" aria-hidden="true">
                        layers
                    </span>
                    <span>
                        {containingStacks.length > 0
                            ? t('workspacePanel.stacksCount', { count: containingStacks.length })
                            : t('workspacePanel.addToStack')}
                    </span>
                </button>
            </div>

            {/* Expandable Stack Picker */}
            {stackMenuOpen && (
                <div className="rounded-md border border-border bg-background/80 p-2.5 space-y-2">
                    <div className="flex items-center justify-between">
                        <span className="mono-label text-text-muted">{t('workspacePanel.assignToStack')}</span>
                        <Link
                            href="/workspace?tab=stacks"
                            className="text-[11px] font-mono text-accent hover:underline whitespace-nowrap"
                        >
                            {t('workspacePanel.manageLink')}
                        </Link>
                    </div>

                    {workspace.stacks.length > 0 ? (
                        <div className="space-y-1 max-h-36 overflow-y-auto">
                            {workspace.stacks.map((stack) => {
                                const isMember = stack.items.some(
                                    (item) => item.kind === 'catalog' && item.key === skillKey
                                );
                                return (
                                    <button
                                        key={stack.id}
                                        type="button"
                                        onClick={() => handleToggleStackMembership(stack.id, isMember)}
                                        className={clsx(
                                            'w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded text-xs font-mono border transition-colors cursor-pointer text-left',
                                            isMember
                                                ? 'bg-accent-soft border-accent/30 text-accent'
                                                : 'bg-surface border-border hover:border-border-strong text-text-secondary hover:text-text-primary'
                                        )}
                                    >
                                        <span className="truncate">{stack.name}</span>
                                        <span className="material-icons-outlined text-[14px] shrink-0" aria-hidden="true">
                                            {isMember ? 'check_box' : 'check_box_outline_blank'}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    ) : (
                        <p className="text-[11px] text-text-muted">
                            {t('workspacePanel.noStacks')}
                        </p>
                    )}

                    <form onSubmit={handleQuickCreateStack} className="flex items-center gap-1.5 pt-1 border-t border-border/70">
                        <input
                            type="text"
                            value={newStackName}
                            onChange={(e) => setNewStackName(e.target.value)}
                            placeholder={t('workspacePanel.newStackPlaceholder')}
                            aria-label={t('workspacePanel.newStackAria')}
                            className="flex-1 min-w-0 h-7 px-2 rounded bg-surface border border-border focus:border-accent text-xs font-mono text-text-primary placeholder:text-text-muted focus:outline-none"
                        />
                        <button
                            type="submit"
                            disabled={!newStackName.trim()}
                            className="h-7 px-2 rounded bg-accent hover:bg-accent-hover disabled:opacity-40 text-accent-fg text-[11px] font-mono transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                        >
                            {t('workspacePanel.quickAdd')}
                        </button>
                    </form>
                </div>
            )}

            {/* Install Status Selector */}
            <div>
                <div className="mono-label text-text-muted mb-1.5">{t('workspacePanel.installStatus')}</div>
                <div role="group" aria-label={t('workspacePanel.installStatusAria')} className="grid grid-cols-[1.35fr_1fr_0.9fr] gap-1">
                    {STATUS_OPTIONS.map((option) => {
                        const active = meta.status === option.value;
                        return (
                            <button
                                key={option.value}
                                type="button"
                                onClick={() => setSkillInstallStatus(skillKey, option.value)}
                                aria-pressed={active}
                                className={clsx(
                                    'inline-flex items-center justify-center gap-1 px-1.5 py-1.5 rounded border text-[11px] font-mono transition-colors cursor-pointer whitespace-nowrap',
                                    active
                                        ? option.activeClass
                                        : 'bg-background border-border text-text-muted hover:text-text-primary hover:border-border-strong'
                                )}
                            >
                                <span className="material-icons-outlined text-[13px] shrink-0" aria-hidden="true">
                                    {option.icon}
                                </span>
                                <span>{t(option.labelKey)}</span>
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Personal Notes */}
            <div>
                <div className="flex items-center justify-between mb-1.5">
                    <label
                        htmlFor={`skill-note-${variant}-${skillKey}`}
                        className="mono-label text-text-muted"
                    >
                        {t('workspacePanel.personalNotes')}
                    </label>
                    {meta.note.trim().length > 0 && (
                        <span className="text-[10px] font-mono text-status-emerald">
                            {t('workspacePanel.savedLocally')}
                        </span>
                    )}
                </div>
                <textarea
                    id={`skill-note-${variant}-${skillKey}`}
                    value={meta.note}
                    onChange={(e) => setSkillNote(skillKey, e.target.value)}
                    rows={3}
                    placeholder={t('workspacePanel.notePlaceholder')}
                    className="w-full rounded-md bg-background border border-border focus:border-accent px-2.5 py-2 text-xs font-mono text-text-primary placeholder:text-text-muted focus:outline-none resize-y transition-colors"
                />
            </div>
        </div>
    );

    if (variant === 'inspector') {
        return (
            <div className="border-t border-border pt-3.5">
                <div className="flex items-center justify-between mb-2.5">
                    <div className="flex items-center gap-1.5">
                        <span className="material-icons-outlined text-[14px] text-accent" aria-hidden="true">
                            workspaces
                        </span>
                        <span className="mono-label text-text-secondary">{t('nav.myWorkspace')}</span>
                    </div>
                    <Link
                        href="/workspace?tab=favorites"
                        className="text-[11px] font-mono text-text-muted hover:text-accent transition-colors whitespace-nowrap"
                    >
                        {t('workspacePanel.openWorkspace')}
                    </Link>
                </div>
                {content}
            </div>
        );
    }

    return (
        <section className="tech-card rounded-md overflow-hidden" aria-label={t('workspacePanel.ariaLabel')}>
            <div className="flex items-center justify-between gap-2 px-4 py-2 border-b border-border bg-chrome/60">
                <div className="flex items-center gap-2">
                    <span className="material-icons-outlined text-[15px] text-accent" aria-hidden="true">
                        workspaces
                    </span>
                    <h3 className="mono-label text-text-secondary">{t('nav.myWorkspace')}</h3>
                </div>
                <Link
                    href="/workspace"
                    className="text-[11px] font-mono text-text-muted hover:text-accent transition-colors whitespace-nowrap"
                >
                    {t('workspacePanel.console')}
                </Link>
            </div>
            {content}
        </section>
    );
}
