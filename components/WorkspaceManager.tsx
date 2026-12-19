'use client';

import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import clsx from 'clsx';
import { SKILL_CATEGORIES, getSkillCategory } from '../lib/categories';
import {
    getSkillHref,
    getSkillInstallCommand,
    parseSkillSlug,
} from '../lib/skill-slug';
import {
    addSkillToStack,
    createCatalogStackItem,
    createCustomSkill,
    createStack,
    deleteCustomSkill,
    deleteStack,
    exportWorkspaceBackup,
    generateStackInstallCommand,
    getDefaultCustomInstallCommand,
    getSkillPersonalMeta,
    importWorkspaceState,
    parseWorkspaceBackup,
    removeSkillFromStack,
    setSkillInstallStatus,
    setSkillNote,
    toggleFavorite,
    updateCustomSkill,
    updateStack,
    useWorkspace,
    type BatchCommandFormat,
    type CustomSkill,
    type FavoriteSkill,
    type InstallStatus,
    type SkillStack,
    type StackSkillItem,
} from '../lib/workspace-store';
import { PageHeader } from './PageHeader';
import { EmptyState } from './EmptyState';
import { CopyCommandButton } from './CopyCommandButton';
import { WorkspaceCloudSyncBar } from './SyncAccountMenu';

type WorkspaceTabKey = 'overview' | 'favorites' | 'custom' | 'stacks';

interface TabMeta {
    key: WorkspaceTabKey;
    href: string;
    label: string;
    title: string;
    icon: string;
    description: string;
}

const WORKSPACE_TABS: readonly TabMeta[] = [
    {
        key: 'overview',
        href: '/workspace',
        label: 'Overview',
        title: 'My Workspace',
        icon: 'workspaces',
        description: 'Manage saved favorites, private skills, reusable stacks, and local JSON backups.',
    },
    {
        key: 'favorites',
        href: '/workspace?tab=favorites',
        label: 'Favorites',
        title: 'Favorites',
        icon: 'star_outline',
        description: 'Quick-access bookmarks, install status tracking, and personal skill notes.',
    },
    {
        key: 'custom',
        href: '/workspace?tab=custom',
        label: 'Custom Skills',
        title: 'Custom Skills',
        icon: 'code',
        description: 'Author and manage private, team-specific, or local agent skill entries.',
    },
    {
        key: 'stacks',
        href: '/workspace?tab=stacks',
        label: 'Skill Stacks',
        title: 'Skill Stacks',
        icon: 'layers',
        description: 'Bundle catalog and custom skills into one-click batch CLI install presets.',
    },
];

const STATUS_BADGE: Record<InstallStatus, { label: string; icon: string; cls: string }> = {
    not_installed: {
        label: 'Not Installed',
        icon: 'radio_button_unchecked',
        cls: 'bg-background border-border text-text-muted',
    },
    installed: {
        label: 'Installed',
        icon: 'check_circle',
        cls: 'bg-status-emerald-soft border-status-emerald-border text-status-emerald',
    },
    pinned: {
        label: 'Pinned',
        icon: 'push_pin',
        cls: 'bg-accent-soft border-accent/35 text-accent',
    },
};

interface CustomSkillFormState {
    editingId: string | null;
    name: string;
    owner: string;
    repo: string;
    sourceUrl: string;
    installCommand: string;
    category: string;
    tagsInput: string;
    description: string;
}

const EMPTY_CUSTOM_FORM: CustomSkillFormState = {
    editingId: null,
    name: '',
    owner: 'local',
    repo: 'custom-skills',
    sourceUrl: '',
    installCommand: '',
    category: 'ai',
    tagsInput: '',
    description: '',
};

function parseTabKey(raw: string | null): WorkspaceTabKey {
    if (raw === 'favorites' || raw === 'custom' || raw === 'stacks') {
        return raw;
    }
    return 'overview';
}

export function WorkspaceManager() {
    const searchParams = useSearchParams();
    const activeTabKey = parseTabKey(searchParams.get('tab'));
    const activeTab = WORKSPACE_TABS.find((t) => t.key === activeTabKey) ?? WORKSPACE_TABS[0];

    const workspace = useWorkspace();

    // Global banner feedback for export/import/stack actions
    const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; message: string } | null>(
        null
    );

    // Import Backup Modal state
    const [importOpen, setImportOpen] = useState(false);
    const [importRawJson, setImportRawJson] = useState('');
    const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
    const fileInputRef = useRef<HTMLInputElement>(null);

    // Favorites tab state
    const [favSearch, setFavSearch] = useState('');
    const [favStatusFilter, setFavStatusFilter] = useState<'all' | InstallStatus>('all');
    const [expandedNotes, setExpandedNotes] = useState<Record<string, boolean>>({});
    const [favStackTarget, setFavStackTarget] = useState<Record<string, string>>({});

    // Custom Skills tab state
    const [customSearch, setCustomSearch] = useState('');
    const [customCategoryFilter, setCustomCategoryFilter] = useState('');
    const [customFormOpen, setCustomFormOpen] = useState(false);
    const [customForm, setCustomForm] = useState<CustomSkillFormState>(EMPTY_CUSTOM_FORM);
    const [customFormError, setCustomFormError] = useState('');
    const [customStackTarget, setCustomStackTarget] = useState<Record<string, string>>({});

    // Skill Stacks tab state
    const [newStackName, setNewStackName] = useState('');
    const [newStackDesc, setNewStackDesc] = useState('');
    const [editingStackId, setEditingStackId] = useState<string | null>(null);
    const [editStackName, setEditStackName] = useState('');
    const [editStackDesc, setEditStackDesc] = useState('');
    const [manualSlugByStack, setManualSlugByStack] = useState<Record<string, string>>({});
    const [manualSlugErrorByStack, setManualSlugErrorByStack] = useState<Record<string, string>>({});
    const [batchFormatByStack, setBatchFormatByStack] = useState<
        Record<string, BatchCommandFormat>
    >({});

    // Derived workspace collections
    const favoritesList = useMemo(
        () =>
            Object.values(workspace.favorites).sort((a, b) =>
                b.addedAt.localeCompare(a.addedAt)
            ),
        [workspace.favorites]
    );

    const installedOrNotedCount = useMemo(() => {
        return Object.values(workspace.skillMeta).filter(
            (meta) => meta.status !== 'not_installed' || meta.note.trim().length > 0
        ).length;
    }, [workspace.skillMeta]);

    const filteredFavorites = useMemo(() => {
        const q = favSearch.trim().toLowerCase();
        return favoritesList.filter((fav) => {
            const meta = getSkillPersonalMeta(workspace, fav.key);
            if (favStatusFilter !== 'all' && meta.status !== favStatusFilter) {
                return false;
            }
            if (q) {
                const haystack = `${fav.name} ${fav.owner} ${fav.repo} ${fav.slug} ${fav.description ?? ''} ${meta.note}`.toLowerCase();
                if (!haystack.includes(q)) return false;
            }
            return true;
        });
    }, [favoritesList, favSearch, favStatusFilter, workspace]);

    const filteredCustomSkills = useMemo(() => {
        const q = customSearch.trim().toLowerCase();
        return workspace.customSkills.filter((skill) => {
            if (customCategoryFilter && skill.category !== customCategoryFilter) {
                return false;
            }
            if (q) {
                const haystack = `${skill.name} ${skill.owner} ${skill.repo} ${skill.installCommand} ${skill.description} ${skill.tags.join(' ')}`.toLowerCase();
                if (!haystack.includes(q)) return false;
            }
            return true;
        });
    }, [workspace.customSkills, customSearch, customCategoryFilter]);

    const customSkillsById = useMemo(
        () => new Map(workspace.customSkills.map((s) => [s.id, s])),
        [workspace.customSkills]
    );

    const parsedImport = useMemo(() => {
        if (!importRawJson.trim()) return null;
        return parseWorkspaceBackup(importRawJson);
    }, [importRawJson]);

    // Handlers: Export & Import
    const handleExportBackup = () => {
        const json = exportWorkspaceBackup(workspace);
        const dateStamp = new Date().toISOString().slice(0, 10);
        const filename = `skills-workspace-backup-${dateStamp}.json`;
        const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = filename;
        document.body.appendChild(anchor);
        anchor.click();
        document.body.removeChild(anchor);
        URL.revokeObjectURL(url);
        setFeedback({ kind: 'success', message: `Exported workspace backup to ${filename}.` });
    };

    const handleImportFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
            setImportRawJson(typeof reader.result === 'string' ? reader.result : '');
        };
        reader.readAsText(file);
        event.target.value = '';
    };

    const handleConfirmImport = () => {
        const parsed = parseWorkspaceBackup(importRawJson);
        if (!parsed.ok) {
            setFeedback({ kind: 'error', message: parsed.error });
            return;
        }
        importWorkspaceState(parsed.state, importMode);
        setImportOpen(false);
        setImportRawJson('');
        setFeedback({
            kind: 'success',
            message:
                importMode === 'replace'
                    ? 'Workspace replaced from JSON backup.'
                    : 'Workspace merged with JSON backup.',
        });
    };

    // Handlers: Custom Skills CRUD
    const openCreateCustomForm = () => {
        setCustomForm(EMPTY_CUSTOM_FORM);
        setCustomFormError('');
        setCustomFormOpen(true);
    };

    const openEditCustomForm = (skill: CustomSkill) => {
        setCustomForm({
            editingId: skill.id,
            name: skill.name,
            owner: skill.owner,
            repo: skill.repo,
            sourceUrl: skill.sourceUrl ?? '',
            installCommand: skill.installCommand,
            category: skill.category,
            tagsInput: skill.tags.join(', '),
            description: skill.description,
        });
        setCustomFormError('');
        setCustomFormOpen(true);
    };

    const handleSaveCustomSkill = (event: React.FormEvent) => {
        event.preventDefault();
        const name = customForm.name.trim();
        if (!name) {
            setCustomFormError('Skill name is required.');
            return;
        }

        const tags = customForm.tagsInput
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean);

        const payload = {
            name,
            owner: customForm.owner.trim() || 'local',
            repo: customForm.repo.trim() || 'custom-skills',
            sourceUrl: customForm.sourceUrl.trim() || undefined,
            installCommand: customForm.installCommand.trim() || undefined,
            category: customForm.category || 'ai',
            tags,
            description: customForm.description.trim(),
        };

        if (customForm.editingId) {
            updateCustomSkill(customForm.editingId, payload);
            setFeedback({ kind: 'success', message: `Updated custom skill "${name}".` });
        } else {
            createCustomSkill(payload);
            setFeedback({ kind: 'success', message: `Created custom skill "${name}".` });
        }

        setCustomFormOpen(false);
        setCustomForm(EMPTY_CUSTOM_FORM);
        setCustomFormError('');
    };

    const handleDeleteCustomSkill = (skill: CustomSkill) => {
        deleteCustomSkill(skill.id);
        if (customForm.editingId === skill.id) {
            setCustomFormOpen(false);
            setCustomForm(EMPTY_CUSTOM_FORM);
        }
        setFeedback({ kind: 'success', message: `Deleted custom skill "${skill.name}".` });
    };

    // Handlers: Skill Stacks CRUD
    const handleCreateStack = (event: React.FormEvent) => {
        event.preventDefault();
        const name = newStackName.trim();
        if (!name) return;
        createStack({ name, description: newStackDesc.trim() });
        setNewStackName('');
        setNewStackDesc('');
        setFeedback({ kind: 'success', message: `Created stack "${name}".` });
    };

    const startEditingStack = (stack: SkillStack) => {
        setEditingStackId(stack.id);
        setEditStackName(stack.name);
        setEditStackDesc(stack.description);
    };

    const handleSaveStackEdit = (stackId: string) => {
        if (!editStackName.trim()) return;
        updateStack(stackId, { name: editStackName.trim(), description: editStackDesc.trim() });
        setEditingStackId(null);
    };

    const handleAddManualSlug = (stackId: string) => {
        const raw = (manualSlugByStack[stackId] ?? '').trim();
        const parsed = parseSkillSlug(raw);
        if (!parsed) {
            setManualSlugErrorByStack((prev) => ({
                ...prev,
                [stackId]: 'Enter a valid owner/repo/name slug or skills.sh URL.',
            }));
            return;
        }
        addSkillToStack(stackId, createCatalogStackItem(parsed));
        setManualSlugByStack((prev) => ({ ...prev, [stackId]: '' }));
        setManualSlugErrorByStack((prev) => ({ ...prev, [stackId]: '' }));
    };

    const handleAddFavoriteToSelectedStack = (fav: FavoriteSkill) => {
        const targetId = favStackTarget[fav.key] || workspace.stacks[0]?.id;
        if (!targetId) return;
        addSkillToStack(targetId, createCatalogStackItem(fav));
        const stackName = workspace.stacks.find((s) => s.id === targetId)?.name ?? 'stack';
        setFeedback({ kind: 'success', message: `Added "${fav.name}" to ${stackName}.` });
    };

    const handleAddCustomToSelectedStack = (skill: CustomSkill) => {
        const targetId = customStackTarget[skill.id] || workspace.stacks[0]?.id;
        if (!targetId) return;
        addSkillToStack(targetId, { kind: 'custom', customSkillId: skill.id });
        const stackName = workspace.stacks.find((s) => s.id === targetId)?.name ?? 'stack';
        setFeedback({ kind: 'success', message: `Added "${skill.name}" to ${stackName}.` });
    };

    const activeTabCount =
        activeTabKey === 'favorites'
            ? favoritesList.length
            : activeTabKey === 'custom'
                ? workspace.customSkills.length
                : activeTabKey === 'stacks'
                    ? workspace.stacks.length
                    : undefined;

    return (
        <main className="flex-1 flex flex-col min-h-0 overflow-hidden">
            <PageHeader
                title={activeTab.title}
                icon={activeTab.icon}
                iconClassName="text-accent"
                badge={activeTabCount !== undefined ? activeTabCount : 'Local v1'}
                description={activeTab.description}
                actions={
                    <div className="flex flex-wrap items-center gap-1.5">
                        <div className="flex items-center gap-1 mr-1">
                            {WORKSPACE_TABS.map((tab) => {
                                const isCurrent = tab.key === activeTabKey;
                                return (
                                    <Link
                                        key={tab.key}
                                        href={tab.href}
                                        className={clsx(
                                            'px-2.5 py-1 text-xs font-mono rounded-md border transition-colors',
                                            isCurrent
                                                ? 'bg-accent-soft text-accent border-accent/30'
                                                : 'bg-surface text-text-secondary border-border hover:text-text-primary hover:bg-surface-hover'
                                        )}
                                    >
                                        {tab.label}
                                    </Link>
                                );
                            })}
                        </div>

                        <button
                            type="button"
                            onClick={handleExportBackup}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-mono rounded-md bg-surface border border-border hover:border-border-strong hover:bg-surface-hover text-text-secondary hover:text-text-primary transition-colors cursor-pointer"
                            title="Export workspace as JSON backup"
                        >
                            <span className="material-icons-outlined text-[14px]" aria-hidden="true">
                                download
                            </span>
                            <span>Export</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => {
                                setImportOpen(true);
                                setFeedback(null);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-mono rounded-md bg-surface border border-border hover:border-border-strong hover:bg-surface-hover text-text-secondary hover:text-text-primary transition-colors cursor-pointer"
                            title="Import workspace from JSON backup"
                        >
                            <span className="material-icons-outlined text-[14px]" aria-hidden="true">
                                upload
                            </span>
                            <span>Import</span>
                        </button>
                    </div>
                }
            />

            <div className="flex-1 overflow-y-auto p-5">
                <div className="max-w-6xl mx-auto w-full space-y-5">
                    {/* Feedback Toast Banner */}
                    {feedback && (
                        <div
                            role="status"
                            className={clsx(
                                'flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-md border text-xs font-mono',
                                feedback.kind === 'success'
                                    ? 'bg-status-emerald-soft border-status-emerald-border text-status-emerald'
                                    : 'bg-status-red-soft border-status-red-border text-status-red'
                            )}
                        >
                            <div className="flex items-center gap-2 min-w-0">
                                <span className="material-icons-outlined text-[15px] shrink-0" aria-hidden="true">
                                    {feedback.kind === 'success' ? 'check_circle' : 'error_outline'}
                                </span>
                                <span className="truncate">{feedback.message}</span>
                            </div>
                            <button
                                type="button"
                                onClick={() => setFeedback(null)}
                                aria-label="Dismiss notification"
                                className="opacity-80 hover:opacity-100 cursor-pointer"
                            >
                                <span className="material-icons-outlined text-[15px]" aria-hidden="true">
                                    close
                                </span>
                            </button>
                        </div>
                    )}

                    {/* Cloud Sync Status Bar */}
                    <WorkspaceCloudSyncBar />

                    {/* Overview / Summary Strip */}
                    <section
                        aria-label="Workspace Summary"
                        className="grid grid-cols-2 lg:grid-cols-4 gap-3"
                    >
                        <Link
                            href="/workspace?tab=favorites"
                            className={clsx(
                                'tech-card rounded-md p-3.5 flex items-center justify-between gap-3',
                                activeTabKey === 'favorites' && 'border-accent bg-accent-soft/20'
                            )}
                        >
                            <div>
                                <div className="mono-label text-text-muted">Favorites</div>
                                <div className="text-xl font-bold mono-num text-text-primary mt-1">
                                    {favoritesList.length}
                                </div>
                            </div>
                            <span className="material-icons-outlined text-[20px] text-status-amber" aria-hidden="true">
                                star
                            </span>
                        </Link>

                        <Link
                            href="/workspace?tab=custom"
                            className={clsx(
                                'tech-card rounded-md p-3.5 flex items-center justify-between gap-3',
                                activeTabKey === 'custom' && 'border-accent bg-accent-soft/20'
                            )}
                        >
                            <div>
                                <div className="mono-label text-text-muted">Custom Skills</div>
                                <div className="text-xl font-bold mono-num text-text-primary mt-1">
                                    {workspace.customSkills.length}
                                </div>
                            </div>
                            <span className="material-icons-outlined text-[20px] text-accent" aria-hidden="true">
                                code
                            </span>
                        </Link>

                        <Link
                            href="/workspace?tab=stacks"
                            className={clsx(
                                'tech-card rounded-md p-3.5 flex items-center justify-between gap-3',
                                activeTabKey === 'stacks' && 'border-accent bg-accent-soft/20'
                            )}
                        >
                            <div>
                                <div className="mono-label text-text-muted">Skill Stacks</div>
                                <div className="text-xl font-bold mono-num text-text-primary mt-1">
                                    {workspace.stacks.length}
                                </div>
                            </div>
                            <span className="material-icons-outlined text-[20px] text-status-emerald" aria-hidden="true">
                                layers
                            </span>
                        </Link>

                        <Link
                            href="/workspace?tab=favorites"
                            className="tech-card rounded-md p-3.5 flex items-center justify-between gap-3"
                        >
                            <div>
                                <div className="mono-label text-text-muted">Installed / Noted</div>
                                <div className="text-xl font-bold mono-num text-text-primary mt-1">
                                    {installedOrNotedCount}
                                </div>
                            </div>
                            <span className="material-icons-outlined text-[20px] text-status-orange" aria-hidden="true">
                                task_alt
                            </span>
                        </Link>
                    </section>

                    {/* ================================================================ */}
                    {/* TAB: OVERVIEW                                                    */}
                    {/* ================================================================ */}
                    {activeTabKey === 'overview' && (
                        <div className="space-y-5">
                            {favoritesList.length === 0 &&
                            workspace.customSkills.length === 0 &&
                            workspace.stacks.length === 0 &&
                            installedOrNotedCount === 0 ? (
                                <EmptyState
                                    icon="workspaces"
                                    badge="Local Workspace Ready"
                                    title="Start building your personal skills workspace"
                                    description="Favorite catalog skills, author private custom skills, or bundle reusable stacks with one-click batch CLI install commands. Everything persists locally in your browser."
                                    action={
                                        <Link
                                            href="/all"
                                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-accent hover:bg-accent-hover text-accent-fg text-xs font-medium transition-colors"
                                        >
                                            <span className="material-icons-outlined text-[15px]" aria-hidden="true">
                                                apps
                                            </span>
                                            Browse All Skills
                                        </Link>
                                    }
                                    secondaryAction={
                                        <Link
                                            href="/workspace?tab=custom"
                                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-surface hover:bg-surface-hover border border-border text-text-primary text-xs font-medium transition-colors"
                                        >
                                            <span className="material-icons-outlined text-[15px] text-accent" aria-hidden="true">
                                                add
                                            </span>
                                            Create Custom Skill
                                        </Link>
                                    }
                                />
                            ) : (
                                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                                    {/* Recent Favorites */}
                                    <section className="tech-card rounded-md overflow-hidden">
                                        <div className="flex items-center justify-between px-4 py-2.5 border-b border-border bg-chrome/60">
                                            <div className="flex items-center gap-2">
                                                <span className="material-icons-outlined text-[15px] text-status-amber" aria-hidden="true">
                                                    star
                                                </span>
                                                <h2 className="mono-label text-text-secondary">
                                                    Saved Favorites
                                                </h2>
                                            </div>
                                            <Link
                                                href="/workspace?tab=favorites"
                                                className="text-[11px] font-mono text-accent hover:underline"
                                            >
                                                View all ({favoritesList.length}) →
                                            </Link>
                                        </div>
                                        <div className="divide-y divide-border/70">
                                            {favoritesList.length === 0 ? (
                                                <div className="p-4 text-xs text-text-muted">
                                                    No favorited skills yet. Star any skill in the Explorer to bookmark it here.
                                                </div>
                                            ) : (
                                                favoritesList.slice(0, 4).map((fav) => {
                                                    const meta = getSkillPersonalMeta(workspace, fav.key);
                                                    const badge = STATUS_BADGE[meta.status];
                                                    return (
                                                        <div
                                                            key={fav.key}
                                                            className="px-4 py-2.5 flex items-center justify-between gap-2"
                                                        >
                                                            <div className="min-w-0">
                                                                <Link
                                                                    href={getSkillHref(fav)}
                                                                    className="text-xs font-semibold text-text-primary hover:text-accent truncate block"
                                                                >
                                                                    {fav.name}
                                                                </Link>
                                                                <div className="text-[11px] font-mono text-text-secondary truncate">
                                                                    {fav.owner}/{fav.repo}
                                                                </div>
                                                            </div>
                                                            <div className="flex items-center gap-1.5 shrink-0">
                                                                {meta.status !== 'not_installed' && (
                                                                    <span
                                                                        className={clsx(
                                                                            'px-1.5 py-0.5 rounded border text-[10px] font-mono',
                                                                            badge.cls
                                                                        )}
                                                                    >
                                                                        {badge.label}
                                                                    </span>
                                                                )}
                                                                <CopyCommandButton
                                                                    command={getSkillInstallCommand(fav)}
                                                                />
                                                            </div>
                                                        </div>
                                                    );
                                                })
                                            )}
                                        </div>
                                    </section>

                                    {/* Skill Stacks Preview */}
                                    <section className="tech-card rounded-md overflow-hidden">
                                        <div className="flex items-center justify-between px-4 py-2.5 border-b border-border bg-chrome/60">
                                            <div className="flex items-center gap-2">
                                                <span className="material-icons-outlined text-[15px] text-status-emerald" aria-hidden="true">
                                                    layers
                                                </span>
                                                <h2 className="mono-label text-text-secondary">
                                                    Skill Stacks
                                                </h2>
                                            </div>
                                            <Link
                                                href="/workspace?tab=stacks"
                                                className="text-[11px] font-mono text-accent hover:underline"
                                            >
                                                Manage ({workspace.stacks.length}) →
                                            </Link>
                                        </div>
                                        <div className="divide-y divide-border/70">
                                            {workspace.stacks.length === 0 ? (
                                                <div className="p-4 text-xs text-text-muted">
                                                    No skill stacks yet. Create a stack to generate batch CLI install commands.
                                                </div>
                                            ) : (
                                                workspace.stacks.slice(0, 3).map((stack) => {
                                                    const batchCmd = generateStackInstallCommand(
                                                        stack,
                                                        workspace.customSkills,
                                                        'chained'
                                                    );
                                                    return (
                                                        <div key={stack.id} className="p-3.5 space-y-2">
                                                            <div className="flex items-center justify-between gap-2">
                                                                <span className="text-xs font-semibold text-text-primary truncate">
                                                                    {stack.name}
                                                                </span>
                                                                <span className="mono-num text-[11px] text-text-muted shrink-0">
                                                                    {stack.items.length} skills
                                                                </span>
                                                            </div>
                                                            {batchCmd ? (
                                                                <CopyCommandButton
                                                                    command={batchCmd}
                                                                    variant="terminal"
                                                                />
                                                            ) : (
                                                                <p className="text-[11px] font-mono text-text-muted">
                                                                    Empty stack — add skills in the Stacks tab.
                                                                </p>
                                                            )}
                                                        </div>
                                                    );
                                                })
                                            )}
                                        </div>
                                    </section>

                                    {/* Custom Skills Preview */}
                                    <section className="tech-card rounded-md overflow-hidden lg:col-span-2">
                                        <div className="flex items-center justify-between px-4 py-2.5 border-b border-border bg-chrome/60">
                                            <div className="flex items-center gap-2">
                                                <span className="material-icons-outlined text-[15px] text-accent" aria-hidden="true">
                                                    code
                                                </span>
                                                <h2 className="mono-label text-text-secondary">
                                                    Custom & Private Skills
                                                </h2>
                                            </div>
                                            <Link
                                                href="/workspace?tab=custom"
                                                className="text-[11px] font-mono text-accent hover:underline"
                                            >
                                                Manage ({workspace.customSkills.length}) →
                                            </Link>
                                        </div>
                                        {workspace.customSkills.length === 0 ? (
                                            <div className="p-4 text-xs text-text-muted">
                                                No custom skills authored yet. Add private or team-specific skills in the Custom Skills tab.
                                            </div>
                                        ) : (
                                            <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-border/70">
                                                {workspace.customSkills.slice(0, 4).map((skill) => (
                                                    <div
                                                        key={skill.id}
                                                        className="p-3.5 flex items-center justify-between gap-3"
                                                    >
                                                        <div className="min-w-0">
                                                            <div className="text-xs font-semibold text-text-primary truncate">
                                                                {skill.name}
                                                            </div>
                                                            <div className="text-[11px] font-mono text-text-secondary truncate">
                                                                {skill.owner}/{skill.repo}
                                                            </div>
                                                        </div>
                                                        <CopyCommandButton command={skill.installCommand} />
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </section>
                                </div>
                            )}
                        </div>
                    )}

                    {/* ================================================================ */}
                    {/* TAB: FAVORITES                                                   */}
                    {/* ================================================================ */}
                    {activeTabKey === 'favorites' && (
                        <div className="space-y-4">
                            {favoritesList.length === 0 ? (
                                <EmptyState
                                    icon="star_outline"
                                    title="No favorited skills yet"
                                    description="Click the star icon on any skill in All Skills, Trending, Hot, or the Skill Inspector to bookmark it here."
                                    action={
                                        <Link
                                            href="/all"
                                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-accent hover:bg-accent-hover text-accent-fg text-xs font-medium transition-colors"
                                        >
                                            <span className="material-icons-outlined text-[15px]" aria-hidden="true">
                                                apps
                                            </span>
                                            Browse All Skills
                                        </Link>
                                    }
                                    secondaryAction={
                                        <Link
                                            href="/trending"
                                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-surface hover:bg-surface-hover border border-border text-text-primary text-xs font-medium transition-colors"
                                        >
                                            <span className="material-icons-outlined text-[15px] text-status-emerald" aria-hidden="true">
                                                trending_up
                                            </span>
                                            View Trending
                                        </Link>
                                    }
                                />
                            ) : (
                                <>
                                    {/* Search & Status Filter Bar */}
                                    <div className="flex flex-wrap items-center gap-2">
                                        <div className="relative flex-1 min-w-[220px] max-w-md">
                                            <span
                                                className="material-icons-outlined text-[15px] text-text-muted absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                                                aria-hidden="true"
                                            >
                                                search
                                            </span>
                                            <input
                                                type="text"
                                                value={favSearch}
                                                onChange={(e) => setFavSearch(e.target.value)}
                                                placeholder="Search favorites or personal notes..."
                                                aria-label="Search favorites"
                                                className="w-full h-8 pl-8 pr-3 rounded-md bg-background border border-border focus:border-accent text-xs font-mono text-text-primary placeholder:text-text-muted focus:outline-none"
                                            />
                                        </div>

                                        <div className="flex items-center gap-1">
                                            {(
                                                [
                                                    { key: 'all', label: 'All' },
                                                    { key: 'installed', label: 'Installed' },
                                                    { key: 'pinned', label: 'Pinned' },
                                                    { key: 'not_installed', label: 'Not Installed' },
                                                ] as const
                                            ).map((f) => (
                                                <button
                                                    key={f.key}
                                                    type="button"
                                                    onClick={() => setFavStatusFilter(f.key)}
                                                    aria-pressed={favStatusFilter === f.key}
                                                    className={clsx(
                                                        'px-2.5 py-1 rounded-md border text-xs font-mono transition-colors cursor-pointer',
                                                        favStatusFilter === f.key
                                                            ? 'bg-accent-soft border-accent/35 text-accent'
                                                            : 'bg-surface border-border text-text-secondary hover:text-text-primary'
                                                    )}
                                                >
                                                    {f.label}
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    {filteredFavorites.length === 0 ? (
                                        <EmptyState
                                            icon="filter_alt_off"
                                            title="No favorites match your filter"
                                            description="Try clearing the search query or selecting a different install status."
                                            action={
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setFavSearch('');
                                                        setFavStatusFilter('all');
                                                    }}
                                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-accent hover:bg-accent-hover text-accent-fg text-xs font-medium cursor-pointer"
                                                >
                                                    Reset Filter
                                                </button>
                                            }
                                        />
                                    ) : (
                                        <div className="space-y-3">
                                            {filteredFavorites.map((fav) => {
                                                const meta = getSkillPersonalMeta(workspace, fav.key);
                                                const noteOpen =
                                                    expandedNotes[fav.key] ?? meta.note.trim().length > 0;
                                                const installCmd = getSkillInstallCommand(fav);

                                                return (
                                                    <article
                                                        key={fav.key}
                                                        className="tech-card rounded-md p-4 space-y-3"
                                                    >
                                                        <div className="flex flex-wrap items-start justify-between gap-3">
                                                            <div className="min-w-0 flex-1">
                                                                <div className="flex flex-wrap items-center gap-2">
                                                                    <Link
                                                                        href={getSkillHref(fav)}
                                                                        className="text-sm font-semibold text-text-primary hover:text-accent transition-colors"
                                                                    >
                                                                        {fav.name}
                                                                    </Link>
                                                                    {fav.rank !== undefined && (
                                                                        <span className="mono-num text-[11px] text-text-muted">
                                                                            #{fav.rank}
                                                                        </span>
                                                                    )}
                                                                    {fav.downloads && (
                                                                        <span className="mono-num text-[11px] text-text-secondary inline-flex items-center gap-0.5">
                                                                            <span className="material-icons-outlined text-[12px] text-text-muted" aria-hidden="true">
                                                                                download
                                                                            </span>
                                                                            {fav.downloads}
                                                                        </span>
                                                                    )}
                                                                </div>
                                                                <div className="text-xs font-mono text-text-secondary mt-0.5">
                                                                    {fav.owner}/{fav.repo}
                                                                </div>
                                                            </div>

                                                            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                                                <select
                                                                    aria-label={`Install status for ${fav.name}`}
                                                                    value={meta.status}
                                                                    onChange={(e) =>
                                                                        setSkillInstallStatus(
                                                                            fav.key,
                                                                            e.target.value as InstallStatus
                                                                        )
                                                                    }
                                                                    className="h-7 px-2 rounded bg-background border border-border text-xs font-mono text-text-primary focus:outline-none focus:border-accent cursor-pointer"
                                                                >
                                                                    <option value="not_installed">Not Installed</option>
                                                                    <option value="installed">Installed</option>
                                                                    <option value="pinned">Pinned</option>
                                                                </select>

                                                                {workspace.stacks.length > 0 && (
                                                                    <div className="inline-flex items-center gap-1">
                                                                        <select
                                                                            aria-label={`Select stack for ${fav.name}`}
                                                                            value={
                                                                                favStackTarget[fav.key] ??
                                                                                workspace.stacks[0].id
                                                                            }
                                                                            onChange={(e) =>
                                                                                setFavStackTarget((prev) => ({
                                                                                    ...prev,
                                                                                    [fav.key]: e.target.value,
                                                                                }))
                                                                            }
                                                                            className="h-7 px-2 rounded bg-background border border-border text-xs font-mono text-text-secondary focus:outline-none focus:border-accent cursor-pointer max-w-[140px]"
                                                                        >
                                                                            {workspace.stacks.map((st) => (
                                                                                <option key={st.id} value={st.id}>
                                                                                    {st.name}
                                                                                </option>
                                                                            ))}
                                                                        </select>
                                                                        <button
                                                                            type="button"
                                                                            onClick={() =>
                                                                                handleAddFavoriteToSelectedStack(fav)
                                                                            }
                                                                            className="h-7 px-2 rounded bg-surface border border-border hover:border-border-strong hover:bg-surface-hover text-[11px] font-mono text-text-primary cursor-pointer"
                                                                        >
                                                                            + Stack
                                                                        </button>
                                                                    </div>
                                                                )}

                                                                <CopyCommandButton command={installCmd} label="Copy" />

                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        setExpandedNotes((prev) => ({
                                                                            ...prev,
                                                                            [fav.key]: !noteOpen,
                                                                        }))
                                                                    }
                                                                    className="h-7 px-2 rounded bg-background border border-border hover:border-border-strong text-[11px] font-mono text-text-secondary hover:text-text-primary cursor-pointer inline-flex items-center gap-1"
                                                                >
                                                                    <span className="material-icons-outlined text-[13px]" aria-hidden="true">
                                                                        sticky_note_2
                                                                    </span>
                                                                    <span>Note</span>
                                                                </button>

                                                                <button
                                                                    type="button"
                                                                    onClick={() => toggleFavorite(fav)}
                                                                    aria-label={`Unfavorite ${fav.name}`}
                                                                    title="Remove from favorites"
                                                                    className="h-7 px-2 rounded bg-status-amber-soft border border-status-amber-border text-status-amber hover:opacity-90 cursor-pointer inline-flex items-center"
                                                                >
                                                                    <span className="material-icons-outlined text-[14px]" aria-hidden="true">
                                                                        star
                                                                    </span>
                                                                </button>
                                                            </div>
                                                        </div>

                                                        {noteOpen && (
                                                            <div className="pt-2 border-t border-border/60">
                                                                <label
                                                                    htmlFor={`fav-note-${fav.key}`}
                                                                    className="mono-label text-text-muted block mb-1"
                                                                >
                                                                    Personal Note
                                                                </label>
                                                                <textarea
                                                                    id={`fav-note-${fav.key}`}
                                                                    value={meta.note}
                                                                    onChange={(e) =>
                                                                        setSkillNote(fav.key, e.target.value)
                                                                    }
                                                                    rows={2}
                                                                    placeholder="Write personal usage notes for this skill..."
                                                                    className="w-full rounded-md bg-background border border-border focus:border-accent px-2.5 py-1.5 text-xs font-mono text-text-primary placeholder:text-text-muted focus:outline-none resize-y"
                                                                />
                                                            </div>
                                                        )}
                                                    </article>
                                                );
                                            })}
                                        </div>
                                    )}
                                </>
                            )}
                        </div>
                    )}

                    {/* ================================================================ */}
                    {/* TAB: CUSTOM SKILLS                                               */}
                    {/* ================================================================ */}
                    {activeTabKey === 'custom' && (
                        <div className="space-y-4">
                            {/* Toolbar */}
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="relative flex-1 min-w-[220px] max-w-md">
                                    <span
                                        className="material-icons-outlined text-[15px] text-text-muted absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                                        aria-hidden="true"
                                    >
                                        search
                                    </span>
                                    <input
                                        type="text"
                                        value={customSearch}
                                        onChange={(e) => setCustomSearch(e.target.value)}
                                        placeholder="Search custom skills, tags, commands..."
                                        aria-label="Search custom skills"
                                        className="w-full h-8 pl-8 pr-3 rounded-md bg-background border border-border focus:border-accent text-xs font-mono text-text-primary placeholder:text-text-muted focus:outline-none"
                                    />
                                </div>

                                <button
                                    type="button"
                                    onClick={openCreateCustomForm}
                                    className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md bg-accent hover:bg-accent-hover text-accent-fg text-xs font-medium transition-colors cursor-pointer"
                                >
                                    <span className="material-icons-outlined text-[15px]" aria-hidden="true">
                                        add
                                    </span>
                                    <span>New Custom Skill</span>
                                </button>
                            </div>

                            {/* Category Filter Pills */}
                            {workspace.customSkills.length > 0 && (
                                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                                    <button
                                        type="button"
                                        onClick={() => setCustomCategoryFilter('')}
                                        className={clsx(
                                            'px-2.5 py-1 rounded-md border text-xs font-mono shrink-0 cursor-pointer transition-colors',
                                            customCategoryFilter === ''
                                                ? 'bg-accent-soft border-accent/35 text-accent'
                                                : 'bg-surface border-border text-text-secondary hover:text-text-primary'
                                        )}
                                    >
                                        All ({workspace.customSkills.length})
                                    </button>
                                    {SKILL_CATEGORIES.map((cat) => {
                                        const count = workspace.customSkills.filter(
                                            (s) => s.category === cat.key
                                        ).length;
                                        return (
                                            <button
                                                key={cat.key}
                                                type="button"
                                                onClick={() =>
                                                    setCustomCategoryFilter(
                                                        customCategoryFilter === cat.key ? '' : cat.key
                                                    )
                                                }
                                                className={clsx(
                                                    'inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-xs font-mono shrink-0 cursor-pointer transition-colors',
                                                    customCategoryFilter === cat.key
                                                        ? 'bg-accent-soft border-accent/35 text-accent'
                                                        : 'bg-surface border-border text-text-secondary hover:text-text-primary'
                                                )}
                                            >
                                                <span className="material-icons-outlined text-[13px]" aria-hidden="true">
                                                    {cat.icon}
                                                </span>
                                                <span>{cat.label}</span>
                                                <span className="mono-num text-[10px] opacity-75">{count}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                            )}

                            {/* Inline IDE Create / Edit Form */}
                            {customFormOpen && (
                                <form
                                    onSubmit={handleSaveCustomSkill}
                                    className="tech-card rounded-md overflow-hidden border-accent/50"
                                >
                                    <div className="flex items-center justify-between px-4 py-2.5 border-b border-border bg-chrome/60">
                                        <span className="mono-label text-accent">
                                            {customForm.editingId
                                                ? 'Edit Custom Skill'
                                                : 'New Custom / Private Skill'}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => setCustomFormOpen(false)}
                                            aria-label="Close form"
                                            className="text-text-muted hover:text-text-primary cursor-pointer"
                                        >
                                            <span className="material-icons-outlined text-[16px]" aria-hidden="true">
                                                close
                                            </span>
                                        </button>
                                    </div>

                                    <div className="p-4 space-y-3">
                                        {customFormError && (
                                            <div className="px-3 py-2 rounded bg-status-red-soft border border-status-red-border text-xs font-mono text-status-red">
                                                {customFormError}
                                            </div>
                                        )}

                                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                            <div>
                                                <label
                                                    htmlFor="custom-skill-name"
                                                    className="mono-label text-text-muted block mb-1"
                                                >
                                                    Skill Name *
                                                </label>
                                                <input
                                                    id="custom-skill-name"
                                                    type="text"
                                                    required
                                                    value={customForm.name}
                                                    onChange={(e) =>
                                                        setCustomForm((f) => ({
                                                            ...f,
                                                            name: e.target.value,
                                                        }))
                                                    }
                                                    placeholder="e.g. internal-api-audit"
                                                    className="w-full h-8 px-2.5 rounded bg-background border border-border focus:border-accent text-xs font-mono text-text-primary focus:outline-none"
                                                />
                                            </div>
                                            <div>
                                                <label
                                                    htmlFor="custom-skill-owner"
                                                    className="mono-label text-text-muted block mb-1"
                                                >
                                                    Owner / Namespace
                                                </label>
                                                <input
                                                    id="custom-skill-owner"
                                                    type="text"
                                                    value={customForm.owner}
                                                    onChange={(e) =>
                                                        setCustomForm((f) => ({
                                                            ...f,
                                                            owner: e.target.value,
                                                        }))
                                                    }
                                                    placeholder="local"
                                                    className="w-full h-8 px-2.5 rounded bg-background border border-border focus:border-accent text-xs font-mono text-text-primary focus:outline-none"
                                                />
                                            </div>
                                            <div>
                                                <label
                                                    htmlFor="custom-skill-repo"
                                                    className="mono-label text-text-muted block mb-1"
                                                >
                                                    Repository / Path
                                                </label>
                                                <input
                                                    id="custom-skill-repo"
                                                    type="text"
                                                    value={customForm.repo}
                                                    onChange={(e) =>
                                                        setCustomForm((f) => ({
                                                            ...f,
                                                            repo: e.target.value,
                                                        }))
                                                    }
                                                    placeholder="custom-skills"
                                                    className="w-full h-8 px-2.5 rounded bg-background border border-border focus:border-accent text-xs font-mono text-text-primary focus:outline-none"
                                                />
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                            <div>
                                                <label
                                                    htmlFor="custom-skill-cmd"
                                                    className="mono-label text-text-muted block mb-1"
                                                >
                                                    Custom Install Command
                                                </label>
                                                <input
                                                    id="custom-skill-cmd"
                                                    type="text"
                                                    value={customForm.installCommand}
                                                    onChange={(e) =>
                                                        setCustomForm((f) => ({
                                                            ...f,
                                                            installCommand: e.target.value,
                                                        }))
                                                    }
                                                    placeholder={getDefaultCustomInstallCommand({
                                                        owner: customForm.owner,
                                                        repo: customForm.repo,
                                                        name: customForm.name || 'my-skill',
                                                    })}
                                                    className="w-full h-8 px-2.5 rounded bg-background border border-border focus:border-accent text-xs font-mono text-text-primary focus:outline-none"
                                                />
                                            </div>
                                            <div>
                                                <label
                                                    htmlFor="custom-skill-url"
                                                    className="mono-label text-text-muted block mb-1"
                                                >
                                                    Source URL (Optional)
                                                </label>
                                                <input
                                                    id="custom-skill-url"
                                                    type="url"
                                                    value={customForm.sourceUrl}
                                                    onChange={(e) =>
                                                        setCustomForm((f) => ({
                                                            ...f,
                                                            sourceUrl: e.target.value,
                                                        }))
                                                    }
                                                    placeholder="https://github.com/org/private-skills"
                                                    className="w-full h-8 px-2.5 rounded bg-background border border-border focus:border-accent text-xs font-mono text-text-primary focus:outline-none"
                                                />
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                            <div>
                                                <label
                                                    htmlFor="custom-skill-category"
                                                    className="mono-label text-text-muted block mb-1"
                                                >
                                                    Category
                                                </label>
                                                <select
                                                    id="custom-skill-category"
                                                    value={customForm.category}
                                                    onChange={(e) =>
                                                        setCustomForm((f) => ({
                                                            ...f,
                                                            category: e.target.value,
                                                        }))
                                                    }
                                                    className="w-full h-8 px-2.5 rounded bg-background border border-border focus:border-accent text-xs font-mono text-text-primary focus:outline-none"
                                                >
                                                    {SKILL_CATEGORIES.map((cat) => (
                                                        <option key={cat.key} value={cat.key}>
                                                            {cat.label}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>
                                            <div>
                                                <label
                                                    htmlFor="custom-skill-tags"
                                                    className="mono-label text-text-muted block mb-1"
                                                >
                                                    Tags (comma-separated)
                                                </label>
                                                <input
                                                    id="custom-skill-tags"
                                                    type="text"
                                                    value={customForm.tagsInput}
                                                    onChange={(e) =>
                                                        setCustomForm((f) => ({
                                                            ...f,
                                                            tagsInput: e.target.value,
                                                        }))
                                                    }
                                                    placeholder="internal, security, cli"
                                                    className="w-full h-8 px-2.5 rounded bg-background border border-border focus:border-accent text-xs font-mono text-text-primary focus:outline-none"
                                                />
                                            </div>
                                        </div>

                                        <div>
                                            <label
                                                htmlFor="custom-skill-desc"
                                                className="mono-label text-text-muted block mb-1"
                                            >
                                                Description
                                            </label>
                                            <textarea
                                                id="custom-skill-desc"
                                                rows={2}
                                                value={customForm.description}
                                                onChange={(e) =>
                                                    setCustomForm((f) => ({
                                                        ...f,
                                                        description: e.target.value,
                                                    }))
                                                }
                                                placeholder="What does this private skill do?"
                                                className="w-full rounded bg-background border border-border focus:border-accent px-2.5 py-1.5 text-xs font-mono text-text-primary focus:outline-none resize-y"
                                            />
                                        </div>

                                        <div className="flex items-center justify-end gap-2 pt-1">
                                            <button
                                                type="button"
                                                onClick={() => setCustomFormOpen(false)}
                                                className="px-3 py-1.5 rounded-md bg-surface border border-border hover:bg-surface-hover text-xs font-mono text-text-secondary cursor-pointer"
                                            >
                                                Cancel
                                            </button>
                                            <button
                                                type="submit"
                                                className="px-3.5 py-1.5 rounded-md bg-accent hover:bg-accent-hover text-accent-fg text-xs font-medium cursor-pointer"
                                            >
                                                {customForm.editingId
                                                    ? 'Save Changes'
                                                    : 'Create Custom Skill'}
                                            </button>
                                        </div>
                                    </div>
                                </form>
                            )}

                            {/* Custom Skills List or EmptyState */}
                            {workspace.customSkills.length === 0 && !customFormOpen ? (
                                <EmptyState
                                    icon="code"
                                    title="No custom skills configured"
                                    description="Author private, internal, or local agent skills with custom install commands and bundle them into your Skill Stacks."
                                    action={
                                        <button
                                            type="button"
                                            onClick={openCreateCustomForm}
                                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-accent hover:bg-accent-hover text-accent-fg text-xs font-medium cursor-pointer"
                                        >
                                            <span className="material-icons-outlined text-[15px]" aria-hidden="true">
                                                add
                                            </span>
                                            Create Custom Skill
                                        </button>
                                    }
                                />
                            ) : filteredCustomSkills.length === 0 && !customFormOpen ? (
                                <EmptyState
                                    icon="search_off"
                                    title="No matching custom skills"
                                    description="Clear your search query or category filter to view all custom skills."
                                    action={
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setCustomSearch('');
                                                setCustomCategoryFilter('');
                                            }}
                                            className="px-3 py-1.5 rounded-md bg-accent hover:bg-accent-hover text-accent-fg text-xs font-medium cursor-pointer"
                                        >
                                            Reset Filter
                                        </button>
                                    }
                                />
                            ) : (
                                <div className="space-y-3">
                                    {filteredCustomSkills.map((skill) => {
                                        const cat = getSkillCategory(skill.category);
                                        return (
                                            <article
                                                key={skill.id}
                                                className="tech-card rounded-md p-4 space-y-3"
                                            >
                                                <div className="flex flex-wrap items-start justify-between gap-3">
                                                    <div className="min-w-0 flex-1">
                                                        <div className="flex flex-wrap items-center gap-2">
                                                            <h3 className="text-sm font-semibold text-text-primary">
                                                                {skill.name}
                                                            </h3>
                                                            <span className="px-1.5 py-0.5 rounded bg-accent-soft border border-accent/30 text-[10px] font-mono text-accent">
                                                                PRIVATE
                                                            </span>
                                                            {cat && (
                                                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-background border border-border text-[10px] font-mono text-text-secondary">
                                                                    <span className="material-icons-outlined text-[12px] text-text-muted" aria-hidden="true">
                                                                        {cat.icon}
                                                                    </span>
                                                                    {cat.label}
                                                                </span>
                                                            )}
                                                        </div>
                                                        <div className="text-xs font-mono text-text-secondary mt-0.5 flex flex-wrap items-center gap-2">
                                                            <span>
                                                                {skill.owner}/{skill.repo}
                                                            </span>
                                                            {skill.sourceUrl && (
                                                                <a
                                                                    href={skill.sourceUrl}
                                                                    target="_blank"
                                                                    rel="noopener noreferrer"
                                                                    className="text-accent hover:underline inline-flex items-center gap-0.5"
                                                                >
                                                                    <span>Source</span>
                                                                    <span className="material-icons-outlined text-[12px]" aria-hidden="true">
                                                                        open_in_new
                                                                    </span>
                                                                </a>
                                                            )}
                                                        </div>
                                                        {skill.description && (
                                                            <p className="text-xs text-text-secondary mt-1.5 leading-relaxed">
                                                                {skill.description}
                                                            </p>
                                                        )}
                                                        {skill.tags.length > 0 && (
                                                            <div className="flex flex-wrap gap-1 mt-2">
                                                                {skill.tags.map((tag) => (
                                                                    <span
                                                                        key={tag}
                                                                        className="px-1.5 py-0.5 rounded bg-background border border-border text-[10px] font-mono text-text-muted"
                                                                    >
                                                                        #{tag}
                                                                    </span>
                                                                ))}
                                                            </div>
                                                        )}
                                                    </div>

                                                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                                        {workspace.stacks.length > 0 && (
                                                            <div className="inline-flex items-center gap-1">
                                                                <select
                                                                    aria-label={`Select stack for ${skill.name}`}
                                                                    value={
                                                                        customStackTarget[skill.id] ??
                                                                        workspace.stacks[0].id
                                                                    }
                                                                    onChange={(e) =>
                                                                        setCustomStackTarget((prev) => ({
                                                                            ...prev,
                                                                            [skill.id]: e.target.value,
                                                                        }))
                                                                    }
                                                                    className="h-7 px-2 rounded bg-background border border-border text-xs font-mono text-text-secondary focus:outline-none focus:border-accent cursor-pointer max-w-[140px]"
                                                                >
                                                                    {workspace.stacks.map((st) => (
                                                                        <option key={st.id} value={st.id}>
                                                                            {st.name}
                                                                        </option>
                                                                    ))}
                                                                </select>
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        handleAddCustomToSelectedStack(skill)
                                                                    }
                                                                    className="h-7 px-2 rounded bg-surface border border-border hover:border-border-strong hover:bg-surface-hover text-[11px] font-mono text-text-primary cursor-pointer"
                                                                >
                                                                    + Stack
                                                                </button>
                                                            </div>
                                                        )}

                                                        <button
                                                            type="button"
                                                            onClick={() => openEditCustomForm(skill)}
                                                            aria-label={`Edit ${skill.name}`}
                                                            className="h-7 px-2 rounded bg-background border border-border hover:border-border-strong text-[11px] font-mono text-text-secondary hover:text-text-primary cursor-pointer inline-flex items-center gap-1"
                                                        >
                                                            <span className="material-icons-outlined text-[13px]" aria-hidden="true">
                                                                edit
                                                            </span>
                                                            <span>Edit</span>
                                                        </button>

                                                        <button
                                                            type="button"
                                                            onClick={() => handleDeleteCustomSkill(skill)}
                                                            aria-label={`Delete ${skill.name}`}
                                                            className="h-7 px-2 rounded bg-status-red-soft border border-status-red-border text-[11px] font-mono text-status-red hover:opacity-90 cursor-pointer inline-flex items-center gap-1"
                                                        >
                                                            <span className="material-icons-outlined text-[13px]" aria-hidden="true">
                                                                delete_outline
                                                            </span>
                                                            <span>Delete</span>
                                                        </button>
                                                    </div>
                                                </div>

                                                <CopyCommandButton
                                                    command={skill.installCommand}
                                                    variant="terminal"
                                                />
                                            </article>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    )}

                    {/* ================================================================ */}
                    {/* TAB: SKILL STACKS                                                */}
                    {/* ================================================================ */}
                    {activeTabKey === 'stacks' && (
                        <div className="space-y-4">
                            {/* Create New Stack Form */}
                            <form
                                onSubmit={handleCreateStack}
                                className="tech-card rounded-md p-3.5 flex flex-wrap items-end gap-2.5"
                            >
                                <div className="flex-1 min-w-[200px]">
                                    <label
                                        htmlFor="new-stack-name"
                                        className="mono-label text-text-muted block mb-1"
                                    >
                                        Stack Name
                                    </label>
                                    <input
                                        id="new-stack-name"
                                        type="text"
                                        value={newStackName}
                                        onChange={(e) => setNewStackName(e.target.value)}
                                        placeholder="e.g. Next.js Full-Stack, AI Agent Starter"
                                        className="w-full h-8 px-2.5 rounded bg-background border border-border focus:border-accent text-xs font-mono text-text-primary placeholder:text-text-muted focus:outline-none"
                                    />
                                </div>
                                <div className="flex-1 min-w-[220px]">
                                    <label
                                        htmlFor="new-stack-desc"
                                        className="mono-label text-text-muted block mb-1"
                                    >
                                        Description (Optional)
                                    </label>
                                    <input
                                        id="new-stack-desc"
                                        type="text"
                                        value={newStackDesc}
                                        onChange={(e) => setNewStackDesc(e.target.value)}
                                        placeholder="Preset skills for new project bootstrapping"
                                        className="w-full h-8 px-2.5 rounded bg-background border border-border focus:border-accent text-xs font-mono text-text-primary placeholder:text-text-muted focus:outline-none"
                                    />
                                </div>
                                <button
                                    type="submit"
                                    disabled={!newStackName.trim()}
                                    className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-md bg-accent hover:bg-accent-hover disabled:opacity-40 text-accent-fg text-xs font-medium transition-colors cursor-pointer shrink-0"
                                >
                                    <span className="material-icons-outlined text-[15px]" aria-hidden="true">
                                        add
                                    </span>
                                    <span>Create Stack</span>
                                </button>
                            </form>

                            {workspace.stacks.length === 0 ? (
                                <EmptyState
                                    icon="layers"
                                    title="No skill stacks created yet"
                                    description="Create a named stack above to bundle catalog skills and custom skills into a one-click batch CLI install command."
                                />
                            ) : (
                                <div className="space-y-4">
                                    {workspace.stacks.map((stack) => {
                                        const isEditing = editingStackId === stack.id;
                                        const format = batchFormatByStack[stack.id] ?? 'chained';
                                        const batchCmd = generateStackInstallCommand(
                                            stack,
                                            workspace.customSkills,
                                            format
                                        );

                                        const availableFavorites = favoritesList.filter(
                                            (fav) =>
                                                !stack.items.some(
                                                    (item) =>
                                                        item.kind === 'catalog' && item.key === fav.key
                                                )
                                        );
                                        const availableCustoms = workspace.customSkills.filter(
                                            (cs) =>
                                                !stack.items.some(
                                                    (item) =>
                                                        item.kind === 'custom' &&
                                                        item.customSkillId === cs.id
                                                )
                                        );

                                        return (
                                            <section
                                                key={stack.id}
                                                className="tech-card rounded-md overflow-hidden"
                                            >
                                                {/* Stack Header */}
                                                <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-border bg-chrome/60">
                                                    {isEditing ? (
                                                        <div className="flex flex-wrap items-center gap-2 flex-1">
                                                            <input
                                                                type="text"
                                                                value={editStackName}
                                                                onChange={(e) =>
                                                                    setEditStackName(e.target.value)
                                                                }
                                                                aria-label="Edit stack name"
                                                                className="h-7 px-2 rounded bg-background border border-accent text-xs font-mono text-text-primary focus:outline-none"
                                                            />
                                                            <input
                                                                type="text"
                                                                value={editStackDesc}
                                                                onChange={(e) =>
                                                                    setEditStackDesc(e.target.value)
                                                                }
                                                                aria-label="Edit stack description"
                                                                placeholder="Description"
                                                                className="h-7 px-2 rounded bg-background border border-border text-xs font-mono text-text-secondary focus:outline-none flex-1 min-w-[160px]"
                                                            />
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    handleSaveStackEdit(stack.id)
                                                                }
                                                                className="h-7 px-2.5 rounded bg-accent text-accent-fg text-xs font-mono cursor-pointer"
                                                            >
                                                                Save
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => setEditingStackId(null)}
                                                                className="h-7 px-2 rounded bg-surface border border-border text-xs font-mono text-text-secondary cursor-pointer"
                                                            >
                                                                Cancel
                                                            </button>
                                                        </div>
                                                    ) : (
                                                        <div className="min-w-0">
                                                            <div className="flex items-center gap-2">
                                                                <span className="material-icons-outlined text-[16px] text-status-emerald" aria-hidden="true">
                                                                    layers
                                                                </span>
                                                                <h3 className="text-sm font-semibold text-text-primary truncate">
                                                                    {stack.name}
                                                                </h3>
                                                                <span className="mono-num text-[11px] px-1.5 py-0.2 rounded bg-background border border-border text-text-secondary">
                                                                    {stack.items.length} skills
                                                                </span>
                                                            </div>
                                                            {stack.description && (
                                                                <p className="text-xs text-text-secondary mt-0.5">
                                                                    {stack.description}
                                                                </p>
                                                            )}
                                                        </div>
                                                    )}

                                                    {!isEditing && (
                                                        <div className="flex items-center gap-1.5 shrink-0">
                                                            <button
                                                                type="button"
                                                                onClick={() => startEditingStack(stack)}
                                                                className="h-7 px-2 rounded bg-background border border-border hover:border-border-strong text-[11px] font-mono text-text-secondary hover:text-text-primary cursor-pointer inline-flex items-center gap-1"
                                                            >
                                                                <span className="material-icons-outlined text-[13px]" aria-hidden="true">
                                                                    edit
                                                                </span>
                                                                <span>Rename</span>
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    deleteStack(stack.id);
                                                                    setFeedback({
                                                                        kind: 'success',
                                                                        message: `Deleted stack "${stack.name}".`,
                                                                    });
                                                                }}
                                                                aria-label={`Delete stack ${stack.name}`}
                                                                className="h-7 px-2 rounded bg-status-red-soft border border-status-red-border text-[11px] font-mono text-status-red cursor-pointer inline-flex items-center gap-1"
                                                            >
                                                                <span className="material-icons-outlined text-[13px]" aria-hidden="true">
                                                                    delete_outline
                                                                </span>
                                                                <span>Delete</span>
                                                            </button>
                                                        </div>
                                                    )}
                                                </div>

                                                <div className="p-4 space-y-4">
                                                    {/* Stack Items List */}
                                                    {stack.items.length > 0 ? (
                                                        <div className="divide-y divide-border/70 border border-border rounded-md bg-background/60">
                                                            {stack.items.map((item) => {
                                                                if (item.kind === 'catalog') {
                                                                    return (
                                                                        <div
                                                                            key={`cat:${item.key}`}
                                                                            className="flex items-center justify-between gap-2 px-3 py-2"
                                                                        >
                                                                            <div className="min-w-0 flex items-center gap-2">
                                                                                <span className="px-1.5 py-0.2 rounded bg-surface border border-border text-[10px] font-mono text-text-muted shrink-0">
                                                                                    CATALOG
                                                                                </span>
                                                                                <Link
                                                                                    href={getSkillHref(item)}
                                                                                    className="text-xs font-semibold text-text-primary hover:text-accent truncate"
                                                                                >
                                                                                    {item.name}
                                                                                </Link>
                                                                                <span className="text-[11px] font-mono text-text-secondary truncate hidden sm:inline">
                                                                                    {item.owner}/{item.repo}
                                                                                </span>
                                                                            </div>
                                                                            <button
                                                                                type="button"
                                                                                onClick={() =>
                                                                                    removeSkillFromStack(
                                                                                        stack.id,
                                                                                        item
                                                                                    )
                                                                                }
                                                                                aria-label={`Remove ${item.name} from ${stack.name}`}
                                                                                className="text-text-muted hover:text-status-red cursor-pointer p-0.5"
                                                                            >
                                                                                <span className="material-icons-outlined text-[15px]" aria-hidden="true">
                                                                                    close
                                                                                </span>
                                                                            </button>
                                                                        </div>
                                                                    );
                                                                }

                                                                const custom = customSkillsById.get(
                                                                    item.customSkillId
                                                                );
                                                                if (!custom) return null;
                                                                return (
                                                                    <div
                                                                        key={`cus:${item.customSkillId}`}
                                                                        className="flex items-center justify-between gap-2 px-3 py-2"
                                                                    >
                                                                        <div className="min-w-0 flex items-center gap-2">
                                                                            <span className="px-1.5 py-0.2 rounded bg-accent-soft border border-accent/30 text-[10px] font-mono text-accent shrink-0">
                                                                                CUSTOM
                                                                            </span>
                                                                            <span className="text-xs font-semibold text-text-primary truncate">
                                                                                {custom.name}
                                                                            </span>
                                                                            <span className="text-[11px] font-mono text-text-secondary truncate hidden sm:inline">
                                                                                {custom.owner}/{custom.repo}
                                                                            </span>
                                                                        </div>
                                                                        <button
                                                                            type="button"
                                                                            onClick={() =>
                                                                                removeSkillFromStack(
                                                                                    stack.id,
                                                                                    item
                                                                                )
                                                                            }
                                                                            aria-label={`Remove ${custom.name} from ${stack.name}`}
                                                                            className="text-text-muted hover:text-status-red cursor-pointer p-0.5"
                                                                        >
                                                                            <span className="material-icons-outlined text-[15px]" aria-hidden="true">
                                                                                close
                                                                            </span>
                                                                        </button>
                                                                    </div>
                                                                );
                                                            })}
                                                        </div>
                                                    ) : (
                                                        <p className="text-xs text-text-muted font-mono bg-background/50 border border-dashed border-border rounded-md px-3 py-2.5">
                                                            No skills in this stack yet. Add from favorites, custom skills, or by slug below.
                                                        </p>
                                                    )}

                                                    {/* Add Skills Controls */}
                                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                                                        {/* Add from Favorites */}
                                                        <select
                                                            aria-label={`Add favorite to ${stack.name}`}
                                                            value=""
                                                            disabled={availableFavorites.length === 0}
                                                            onChange={(e) => {
                                                                const fav = workspace.favorites[e.target.value];
                                                                if (fav) {
                                                                    addSkillToStack(
                                                                        stack.id,
                                                                        createCatalogStackItem(fav)
                                                                    );
                                                                }
                                                            }}
                                                            className="h-8 px-2.5 rounded bg-background border border-border text-xs font-mono text-text-secondary focus:outline-none focus:border-accent disabled:opacity-50 cursor-pointer"
                                                        >
                                                            <option value="">
                                                                {availableFavorites.length > 0
                                                                    ? '+ Add from Favorites...'
                                                                    : 'No remaining favorites'}
                                                            </option>
                                                            {availableFavorites.map((fav) => (
                                                                <option key={fav.key} value={fav.key}>
                                                                    {fav.name} ({fav.owner}/{fav.repo})
                                                                </option>
                                                            ))}
                                                        </select>

                                                        {/* Add from Custom Skills */}
                                                        <select
                                                            aria-label={`Add custom skill to ${stack.name}`}
                                                            value=""
                                                            disabled={availableCustoms.length === 0}
                                                            onChange={(e) => {
                                                                const customId = e.target.value;
                                                                if (customId) {
                                                                    const item: StackSkillItem = {
                                                                        kind: 'custom',
                                                                        customSkillId: customId,
                                                                    };
                                                                    addSkillToStack(stack.id, item);
                                                                }
                                                            }}
                                                            className="h-8 px-2.5 rounded bg-background border border-border text-xs font-mono text-text-secondary focus:outline-none focus:border-accent disabled:opacity-50 cursor-pointer"
                                                        >
                                                            <option value="">
                                                                {availableCustoms.length > 0
                                                                    ? '+ Add Custom Skill...'
                                                                    : 'No remaining custom skills'}
                                                            </option>
                                                            {availableCustoms.map((cs) => (
                                                                <option key={cs.id} value={cs.id}>
                                                                    {cs.name} ({cs.owner}/{cs.repo})
                                                                </option>
                                                            ))}
                                                        </select>

                                                        {/* Add Manual Slug */}
                                                        <div className="flex items-center gap-1">
                                                            <input
                                                                type="text"
                                                                value={manualSlugByStack[stack.id] ?? ''}
                                                                onChange={(e) => {
                                                                    setManualSlugByStack((prev) => ({
                                                                        ...prev,
                                                                        [stack.id]: e.target.value,
                                                                    }));
                                                                    if (manualSlugErrorByStack[stack.id]) {
                                                                        setManualSlugErrorByStack((prev) => ({
                                                                            ...prev,
                                                                            [stack.id]: '',
                                                                        }));
                                                                    }
                                                                }}
                                                                onKeyDown={(e) => {
                                                                    if (e.key === 'Enter') {
                                                                        e.preventDefault();
                                                                        handleAddManualSlug(stack.id);
                                                                    }
                                                                }}
                                                                placeholder="owner/repo/name"
                                                                aria-label={`Add manual skill slug to ${stack.name}`}
                                                                className="flex-1 min-w-0 h-8 px-2.5 rounded bg-background border border-border focus:border-accent text-xs font-mono text-text-primary placeholder:text-text-muted focus:outline-none"
                                                            />
                                                            <button
                                                                type="button"
                                                                onClick={() => handleAddManualSlug(stack.id)}
                                                                className="h-8 px-2.5 rounded bg-surface border border-border hover:border-border-strong hover:bg-surface-hover text-xs font-mono text-text-primary cursor-pointer shrink-0"
                                                            >
                                                                Add
                                                            </button>
                                                        </div>
                                                    </div>

                                                    {manualSlugErrorByStack[stack.id] && (
                                                        <p className="text-[11px] font-mono text-status-red">
                                                            {manualSlugErrorByStack[stack.id]}
                                                        </p>
                                                    )}

                                                    {/* Live Batch Install Command Block */}
                                                    <div className="space-y-1.5 pt-2 border-t border-border/60">
                                                        <div className="flex items-center justify-between gap-2">
                                                            <span className="mono-label text-text-muted">
                                                                Batch Install Command
                                                            </span>
                                                            <div
                                                                role="group"
                                                                aria-label="Batch command format"
                                                                className="inline-flex items-center rounded bg-background border border-border p-0.5"
                                                            >
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        setBatchFormatByStack((prev) => ({
                                                                            ...prev,
                                                                            [stack.id]: 'chained',
                                                                        }))
                                                                    }
                                                                    className={clsx(
                                                                        'px-2 py-0.5 rounded text-[10px] font-mono cursor-pointer transition-colors',
                                                                        format === 'chained'
                                                                            ? 'bg-surface-elevated text-text-primary border border-border-strong'
                                                                            : 'text-text-muted hover:text-text-primary border border-transparent'
                                                                    )}
                                                                >
                                                                    Chained (&&)
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        setBatchFormatByStack((prev) => ({
                                                                            ...prev,
                                                                            [stack.id]: 'multiline',
                                                                        }))
                                                                    }
                                                                    className={clsx(
                                                                        'px-2 py-0.5 rounded text-[10px] font-mono cursor-pointer transition-colors',
                                                                        format === 'multiline'
                                                                            ? 'bg-surface-elevated text-text-primary border border-border-strong'
                                                                            : 'text-text-muted hover:text-text-primary border border-transparent'
                                                                    )}
                                                                >
                                                                    Multi-line
                                                                </button>
                                                            </div>
                                                        </div>

                                                        {batchCmd ? (
                                                            <CopyCommandButton
                                                                command={batchCmd}
                                                                variant="terminal"
                                                                label="Copy Batch"
                                                            />
                                                        ) : (
                                                            <div className="bg-code-bg border border-border rounded-md px-3 py-2 text-xs font-mono text-text-muted">
                                                                $ # Add skills to this stack to generate a batch install command
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            </section>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>

            {/* ================================================================ */}
            {/* JSON BACKUP IMPORT MODAL                                         */}
            {/* ================================================================ */}
            {importOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                    <div
                        className="fixed inset-0 bg-backdrop backdrop-blur-[1px]"
                        onClick={() => setImportOpen(false)}
                        aria-hidden="true"
                    />
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-label="Import Workspace JSON Backup"
                        className="relative z-10 w-full max-w-lg rounded-md bg-surface-elevated border border-border-strong shadow-2xl overflow-hidden"
                    >
                        <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-chrome">
                            <div className="flex items-center gap-2">
                                <span className="material-icons-outlined text-[16px] text-accent" aria-hidden="true">
                                    upload_file
                                </span>
                                <h2 className="mono-label text-text-primary">
                                    Import Workspace Backup (JSON)
                                </h2>
                            </div>
                            <button
                                type="button"
                                onClick={() => setImportOpen(false)}
                                aria-label="Close import dialog"
                                className="text-text-muted hover:text-text-primary cursor-pointer"
                            >
                                <span className="material-icons-outlined text-[16px]" aria-hidden="true">
                                    close
                                </span>
                            </button>
                        </div>

                        <div className="p-4 space-y-3.5">
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-xs text-text-secondary">
                                    Choose a `.json` backup file or paste JSON below:
                                </span>
                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept=".json,application/json"
                                    onChange={handleImportFileChange}
                                    className="hidden"
                                />
                                <button
                                    type="button"
                                    onClick={() => fileInputRef.current?.click()}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-surface border border-border hover:border-border-strong text-xs font-mono text-text-primary cursor-pointer shrink-0"
                                >
                                    <span className="material-icons-outlined text-[14px]" aria-hidden="true">
                                        folder_open
                                    </span>
                                    <span>Choose File</span>
                                </button>
                            </div>

                            <textarea
                                value={importRawJson}
                                onChange={(e) => setImportRawJson(e.target.value)}
                                rows={7}
                                aria-label="Backup JSON content"
                                placeholder='{"version": 1, "favorites": {}, "customSkills": [], "stacks": [], "skillMeta": {}}'
                                className="w-full rounded-md bg-code-bg border border-border focus:border-accent px-3 py-2 text-xs font-mono text-text-primary placeholder:text-text-muted focus:outline-none resize-y"
                            />

                            {/* Live Schema Validation Status */}
                            {parsedImport && (
                                <div
                                    className={clsx(
                                        'px-3 py-2 rounded border text-xs font-mono',
                                        parsedImport.ok
                                            ? 'bg-status-emerald-soft border-status-emerald-border text-status-emerald'
                                            : 'bg-status-red-soft border-status-red-border text-status-red'
                                    )}
                                >
                                    {parsedImport.ok
                                        ? `Valid v1 backup: ${Object.keys(parsedImport.state.favorites).length} favorites, ${parsedImport.state.customSkills.length} custom skills, ${parsedImport.state.stacks.length} stacks, ${Object.keys(parsedImport.state.skillMeta).length} notes/statuses.`
                                        : parsedImport.error}
                                </div>
                            )}

                            {/* Merge vs Replace Mode */}
                            <div className="space-y-1.5">
                                <div className="mono-label text-text-muted">Import Mode</div>
                                <div className="grid grid-cols-2 gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setImportMode('merge')}
                                        aria-pressed={importMode === 'merge'}
                                        className={clsx(
                                            'p-2.5 rounded-md border text-left transition-colors cursor-pointer',
                                            importMode === 'merge'
                                                ? 'bg-accent-soft border-accent/40 text-accent'
                                                : 'bg-background border-border text-text-secondary hover:border-border-strong'
                                        )}
                                    >
                                        <div className="text-xs font-mono font-semibold">Merge</div>
                                        <div className="text-[11px] opacity-80 mt-0.5">
                                            Keep current items and add or update imported entries.
                                        </div>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => setImportMode('replace')}
                                        aria-pressed={importMode === 'replace'}
                                        className={clsx(
                                            'p-2.5 rounded-md border text-left transition-colors cursor-pointer',
                                            importMode === 'replace'
                                                ? 'bg-status-amber-soft border-status-amber-border text-status-amber'
                                                : 'bg-background border-border text-text-secondary hover:border-border-strong'
                                        )}
                                    >
                                        <div className="text-xs font-mono font-semibold">Replace</div>
                                        <div className="text-[11px] opacity-80 mt-0.5">
                                            Overwrite your entire local workspace with this backup.
                                        </div>
                                    </button>
                                </div>
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
                                <button
                                    type="button"
                                    onClick={() => setImportOpen(false)}
                                    className="px-3 py-1.5 rounded-md bg-surface border border-border hover:bg-surface-hover text-xs font-mono text-text-secondary cursor-pointer"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    onClick={handleConfirmImport}
                                    disabled={!parsedImport || !parsedImport.ok}
                                    className="px-3.5 py-1.5 rounded-md bg-accent hover:bg-accent-hover disabled:opacity-40 text-accent-fg text-xs font-medium cursor-pointer"
                                >
                                    {importMode === 'replace'
                                        ? 'Replace Workspace'
                                        : 'Merge Backup'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </main>
    );
}
