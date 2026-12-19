'use client';

import Link from 'next/link';
import clsx from 'clsx';
import type { Skill } from '../lib/skills';
import {
    formatSkillSlug,
    getSkillExternalUrl,
    getSkillHref,
    getSkillInstallCommand,
} from '../lib/skill-slug';
import { getMatchingCategories } from '../lib/categories';
import { getCategoryLabel, type TranslationKey } from '../lib/i18n';
import { CopyCommandButton } from './CopyCommandButton';
import { SkillWorkspacePanel } from './SkillWorkspacePanel';
import { useLocale } from './LocaleProvider';

export type ExplorerVariant = 'all' | 'trending' | 'hot';

export interface SkillInspectorProps {
    skill: Skill | null;
    variant?: ExplorerVariant;
    mode?: 'pane' | 'drawer';
    onClose?: () => void;
}

const VARIANT_META: Record<
    ExplorerVariant,
    { labelKey: TranslationKey; icon: string; badgeClass: string; rankClass: string }
> = {
    all: {
        labelKey: 'inspector.badgeCatalog',
        icon: 'extension',
        badgeClass: 'text-accent bg-accent-soft border-accent/25',
        rankClass: 'text-accent',
    },
    trending: {
        labelKey: 'inspector.badgeTrending',
        icon: 'trending_up',
        badgeClass: 'text-status-emerald bg-status-emerald-soft border-status-emerald-border',
        rankClass: 'text-status-emerald',
    },
    hot: {
        labelKey: 'inspector.badgeHot',
        icon: 'local_fire_department',
        badgeClass: 'text-status-orange bg-status-orange-soft border-status-orange-border',
        rankClass: 'text-status-orange',
    },
};

function InspectorBody({
    skill,
    variant = 'all',
    mode = 'pane',
    onClose,
}: SkillInspectorProps) {
    const { locale, t } = useLocale();
    const meta = VARIANT_META[variant];

    if (!skill) {
        return (
            <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
                <div className="h-10 w-10 rounded-md bg-background border border-border flex items-center justify-center mb-3 text-text-muted">
                    <span className="material-icons-outlined text-[20px]" aria-hidden="true">
                        preview
                    </span>
                </div>
                <p className="text-xs font-semibold text-text-primary">{t('inspector.noSelectionTitle')}</p>
                <p className="text-xs text-text-muted mt-1 max-w-[220px]">
                    {t('inspector.noSelectionDescPrefix')} <kbd className="kbd-chip">↵</kbd> {t('inspector.noSelectionDescSuffix')}
                </p>
            </div>
        );
    }

    const slug = formatSkillSlug(skill);
    const detailHref = getSkillHref(skill);
    const externalUrl = skill.url || getSkillExternalUrl(skill);
    const installCommand = getSkillInstallCommand(skill);
    const categories = getMatchingCategories(skill);

    return (
        <div className="flex flex-col h-full min-h-0">
            {/* Inspector Header */}
            <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-border bg-chrome/70 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                    <span className="material-icons-outlined text-[15px] text-text-muted shrink-0" aria-hidden="true">
                        view_sidebar
                    </span>
                    <span className="mono-label text-text-secondary whitespace-nowrap">{t('inspector.title')}</span>
                    <span className={clsx('mono-label px-1.5 py-0.5 rounded border whitespace-nowrap', meta.badgeClass)}>
                        {t(meta.labelKey)}
                    </span>
                </div>
                {mode === 'drawer' && onClose && (
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label={t('inspector.closeAria')}
                        className="inline-flex items-center gap-1.5 px-1.5 py-1 rounded text-text-secondary hover:text-text-primary hover:bg-surface-hover transition-colors cursor-pointer"
                    >
                        <kbd className="kbd-chip">ESC</kbd>
                        <span className="material-icons-outlined text-[16px]" aria-hidden="true">
                            close
                        </span>
                    </button>
                )}
            </div>

            {/* Scrollable Inspector Content */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {/* Identity */}
                <div>
                    <div className="flex items-start justify-between gap-2">
                        <h2 className="text-base font-semibold tracking-tight text-text-primary break-words">
                            {skill.name}
                        </h2>
                        <span className={clsx('mono-num text-xs font-semibold shrink-0 flex items-center gap-0.5 mt-0.5', meta.rankClass)}>
                            <span className="material-icons-outlined text-[13px]" aria-hidden="true">
                                {meta.icon}
                            </span>
                            #{skill.rank}
                        </span>
                    </div>
                    <p className="text-xs font-mono text-text-secondary mt-0.5 break-all">
                        {skill.owner}/{skill.repo}
                    </p>
                </div>

                {/* Stats Pair */}
                <div className="grid grid-cols-2 gap-2">
                    <div className="bg-background border border-border rounded-md px-3 py-2">
                        <div className="mono-label text-text-muted">{t('common.rank')}</div>
                        <div className={clsx('text-sm font-semibold mono-num mt-0.5', meta.rankClass)}>
                            #{skill.rank}
                        </div>
                    </div>
                    <div className="bg-background border border-border rounded-md px-3 py-2">
                        <div className="mono-label text-text-muted">{t('common.downloads')}</div>
                        <div className="text-sm font-semibold mono-num text-text-primary mt-0.5 flex items-center gap-1">
                            <span className="material-icons-outlined text-[14px] text-text-muted" aria-hidden="true">
                                download
                            </span>
                            {skill.downloads}
                        </div>
                    </div>
                </div>

                {/* Categories */}
                {categories.length > 0 && (
                    <div>
                        <div className="mono-label text-text-muted mb-1.5">{t('common.categories')}</div>
                        <div className="flex flex-wrap gap-1.5">
                            {categories.map((cat) => (
                                <Link
                                    key={cat.key}
                                    href={`/all?category=${cat.key}`}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-background border border-border hover:border-border-strong text-[11px] font-mono text-text-secondary hover:text-text-primary transition-colors"
                                >
                                    <span className="material-icons-outlined text-[12px] text-text-muted" aria-hidden="true">
                                        {cat.icon}
                                    </span>
                                    {getCategoryLabel(locale, cat.key, cat.label)}
                                </Link>
                            ))}
                        </div>
                    </div>
                )}

                {/* Description */}
                <div>
                    <div className="mono-label text-text-muted mb-1.5">{t('common.overview')}</div>
                    <p className="text-xs text-text-secondary leading-relaxed bg-background/60 border border-border rounded-md p-3">
                        {skill.description ||
                            t('inspector.fallbackDesc', {
                                name: skill.name,
                                owner: skill.owner,
                                repo: skill.repo,
                            })}
                    </p>
                </div>

                {/* Install Command */}
                <div>
                    <div className="mono-label text-text-muted mb-1.5">{t('inspector.installCommand')}</div>
                    <CopyCommandButton command={installCommand} variant="terminal" />
                </div>

                {/* Personal Workspace Controls */}
                <SkillWorkspacePanel
                    skill={{
                        owner: skill.owner,
                        repo: skill.repo,
                        name: skill.name,
                        downloads: skill.downloads,
                        rank: skill.rank,
                        url: externalUrl,
                        description: skill.description,
                    }}
                    variant="inspector"
                />

                {/* Metadata Key-Value Table */}
                <div>
                    <div className="mono-label text-text-muted mb-1.5">{t('common.metadata')}</div>
                    <dl className="divide-y divide-border border border-border rounded-md bg-background/60 text-xs">
                        <div className="flex items-center justify-between gap-3 px-3 py-2">
                            <dt className="text-text-muted font-mono shrink-0">{t('common.owner')}</dt>
                            <dd className="text-text-primary font-mono truncate">{skill.owner}</dd>
                        </div>
                        <div className="flex items-center justify-between gap-3 px-3 py-2">
                            <dt className="text-text-muted font-mono shrink-0">{t('common.repository')}</dt>
                            <dd className="text-text-primary font-mono truncate">{skill.repo}</dd>
                        </div>
                        <div className="flex items-center justify-between gap-3 px-3 py-2">
                            <dt className="text-text-muted font-mono shrink-0">{t('common.slug')}</dt>
                            <dd className="text-text-secondary font-mono truncate" title={slug}>
                                {slug}
                            </dd>
                        </div>
                    </dl>
                </div>
            </div>

            {/* Footer Actions */}
            <div className="p-3.5 border-t border-border bg-chrome/70 space-y-2 shrink-0">
                <Link
                    href={detailHref}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md bg-accent hover:bg-accent-hover text-accent-fg text-xs font-medium transition-colors"
                >
                    <span>{t('inspector.openFullDetail')}</span>
                    <span className="material-icons-outlined text-[15px]" aria-hidden="true">
                        arrow_forward
                    </span>
                </Link>
                <div className="grid grid-cols-2 gap-2">
                    <a
                        href={externalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-md bg-surface border border-border hover:border-border-strong hover:bg-surface-hover text-xs font-mono text-text-secondary hover:text-text-primary transition-colors"
                    >
                        <span>skills.sh</span>
                        <span className="material-icons-outlined text-[13px]" aria-hidden="true">
                            open_in_new
                        </span>
                    </a>
                    <a
                        href={`https://github.com/${skill.owner}/${skill.repo}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-md bg-surface border border-border hover:border-border-strong hover:bg-surface-hover text-xs font-mono text-text-secondary hover:text-text-primary transition-colors"
                    >
                        <span>GitHub</span>
                        <span className="material-icons-outlined text-[13px]" aria-hidden="true">
                            open_in_new
                        </span>
                    </a>
                </div>
            </div>
        </div>
    );
}

export function SkillInspector(props: SkillInspectorProps) {
    const { t } = useLocale();
    const { skill, mode = 'pane', onClose } = props;

    if (mode === 'drawer') {
        if (!skill) return null;
        return (
            <>
                <div
                    className="fixed inset-0 z-30 bg-backdrop/50 backdrop-blur-[1px]"
                    onClick={onClose}
                    aria-hidden="true"
                />
                <aside
                    role="complementary"
                    aria-label={t('inspector.ariaLabelWithName', { name: skill.name })}
                    className="fixed inset-y-0 right-0 z-40 w-full max-w-[400px] bg-surface-elevated border-l border-border-strong shadow-2xl flex flex-col"
                >
                    <InspectorBody {...props} />
                </aside>
            </>
        );
    }

    return (
        <aside
            role="complementary"
            aria-label={skill ? t('inspector.ariaLabelWithName', { name: skill.name }) : t('inspector.ariaLabel')}
            className="h-full bg-surface border-l border-border flex flex-col min-h-0"
        >
            <InspectorBody {...props} />
        </aside>
    );
}
