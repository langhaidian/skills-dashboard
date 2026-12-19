import { Suspense } from 'react';
import { WorkspaceManager } from '../../components/WorkspaceManager';
import { PageHeader } from '../../components/PageHeader';
import { DEFAULT_LOCALE, translate } from '../../lib/i18n';

function WorkspaceLoadingFallback() {
    return (
        <main className="flex-1 flex flex-col min-h-0 overflow-hidden">
            <PageHeader
                title={translate(DEFAULT_LOCALE, 'nav.myWorkspace')}
                icon="workspaces"
                iconClassName="text-accent"
                description={translate(DEFAULT_LOCALE, 'workspace.loadingDesc')}
            />
            <div className="flex-1 p-6">
                <div className="max-w-6xl mx-auto grid grid-cols-2 lg:grid-cols-4 gap-3">
                    {Array.from({ length: 4 }).map((_, i) => (
                        <div
                            key={i}
                            className="h-20 rounded-md bg-surface border border-border animate-pulse"
                        />
                    ))}
                </div>
            </div>
        </main>
    );
}

export default function WorkspacePage() {
    return (
        <Suspense fallback={<WorkspaceLoadingFallback />}>
            <WorkspaceManager />
        </Suspense>
    );
}
