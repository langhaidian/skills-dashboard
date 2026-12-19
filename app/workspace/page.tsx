import Link from 'next/link';
import { PageHeader } from '../../components/PageHeader';
import { EmptyState } from '../../components/EmptyState';

interface WorkspaceTabConfig {
    key: string;
    title: string;
    icon: string;
    badge: string;
    description: string;
    emptyTitle: string;
    emptyDescription: string;
}

const WORKSPACE_TABS: Record<string, WorkspaceTabConfig> = {
    overview: {
        key: 'overview',
        title: 'My Workspace',
        icon: 'workspaces',
        badge: 'Phase 4',
        description: 'Organize saved favorites, custom skills, and reusable skill stacks.',
        emptyTitle: 'Your Workspace is ready for Phase 4',
        emptyDescription:
            'Favorites, custom local skills, reusable skill stacks, and JSON import/export are coming next. Explore the catalog in the meantime.',
    },
    favorites: {
        key: 'favorites',
        title: 'Favorites',
        icon: 'star_outline',
        badge: 'Phase 4',
        description: 'Quick-access bookmarks for your most-used agent skills.',
        emptyTitle: 'No favorited skills yet',
        emptyDescription:
            'Persistent favorites and one-click bookmarking will arrive in Phase 4. Browse All Skills or Trending to discover skills to track.',
    },
    custom: {
        key: 'custom',
        title: 'Custom Skills',
        icon: 'code',
        badge: 'Phase 4',
        description: 'Define and test private or team-specific skill entries.',
        emptyTitle: 'No custom skills configured',
        emptyDescription:
            'Custom skill authoring and local persistence will be enabled in Phase 4. Explore community skills to see common patterns.',
    },
    stacks: {
        key: 'stacks',
        title: 'Skill Stacks',
        icon: 'layers',
        badge: 'Phase 4',
        description: 'Bundle multiple skills into shareable project presets.',
        emptyTitle: 'No skill stacks created yet',
        emptyDescription:
            'Bundle creation, CLI install scripts, and JSON export will launch in Phase 4. Start exploring the catalog to plan your stack.',
    },
};

export default async function WorkspacePage({
    searchParams,
}: {
    searchParams: Promise<{ tab?: string }>;
}) {
    const params = await searchParams;
    const activeTab = WORKSPACE_TABS[params.tab || 'overview'] ?? WORKSPACE_TABS.overview;

    return (
        <main className="flex-1 flex flex-col min-h-0 overflow-hidden">
            <PageHeader
                title={activeTab.title}
                icon={activeTab.icon}
                iconClassName="text-accent"
                badge={activeTab.badge}
                description={activeTab.description}
                actions={
                    <div className="flex items-center gap-1">
                        {[
                            { href: '/workspace', key: 'overview', label: 'Overview' },
                            { href: '/workspace?tab=favorites', key: 'favorites', label: 'Favorites' },
                            { href: '/workspace?tab=custom', key: 'custom', label: 'Custom' },
                            { href: '/workspace?tab=stacks', key: 'stacks', label: 'Stacks' },
                        ].map((tab) => {
                            const isCurrent = tab.key === activeTab.key;
                            return (
                                <Link
                                    key={tab.key}
                                    href={tab.href}
                                    className={`px-2.5 py-1 text-xs font-mono rounded-md border transition-colors ${
                                        isCurrent
                                            ? 'bg-accent-soft text-accent border-accent/30'
                                            : 'bg-surface text-text-secondary border-border hover:text-text-primary hover:bg-surface-hover'
                                    }`}
                                >
                                    {tab.label}
                                </Link>
                            );
                        })}
                    </div>
                }
            />

            <div className="flex-1 overflow-y-auto p-6 flex items-center justify-center">
                <EmptyState
                    icon={activeTab.icon}
                    badge="Coming in Phase 4"
                    title={activeTab.emptyTitle}
                    description={activeTab.emptyDescription}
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
            </div>
        </main>
    );
}
