import Link from 'next/link';
import { getSkillDetail, parseSkillSlug } from '../../../lib/skills';
import { PageHeader } from '../../../components/PageHeader';
import { EmptyState } from '../../../components/EmptyState';

export default async function SkillDetailPage({
    params,
}: {
    params: Promise<{ slug: string[] }>;
}) {
    const { slug } = await params;
    const parsedSlug = parseSkillSlug(slug);

    if (!parsedSlug) {
        return (
            <main className="flex-1 flex flex-col min-h-0 overflow-hidden">
                <PageHeader title="Invalid Skill URL" icon="error_outline" iconClassName="text-status-red" />
                <div className="flex-1 overflow-y-auto p-6 flex items-center justify-center">
                    <EmptyState
                        icon="link_off"
                        title="Invalid Skill URL"
                        description="Skill URLs must follow the /skill/<owner>/<repo>/<name> format."
                        action={
                            <Link
                                href="/all"
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-accent hover:bg-accent-hover text-accent-fg text-xs font-medium transition-colors"
                            >
                                Browse All Skills
                            </Link>
                        }
                    />
                </div>
            </main>
        );
    }

    const skill = await getSkillDetail(parsedSlug.owner, parsedSlug.repo, parsedSlug.name);

    if (!skill) {
        return (
            <main className="flex-1 flex flex-col min-h-0 overflow-hidden">
                <PageHeader title="Skill Not Found" icon="search_off" iconClassName="text-status-amber" />
                <div className="flex-1 overflow-y-auto p-6 flex items-center justify-center">
                    <EmptyState
                        icon="search_off"
                        title="Skill Not Found"
                        description={`We could not find "${parsedSlug.owner}/${parsedSlug.repo}/${parsedSlug.name}" in the skills catalog.`}
                        action={
                            <Link
                                href="/all"
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-accent hover:bg-accent-hover text-accent-fg text-xs font-medium transition-colors"
                            >
                                Back to All Skills
                            </Link>
                        }
                    />
                </div>
            </main>
        );
    }

    return (
        <main className="flex-1 flex flex-col min-h-0 overflow-hidden">
            <PageHeader
                title={skill.name}
                icon="extension"
                iconClassName="text-accent"
                badge={`${skill.owner}/${skill.repo}`}
                actions={
                    <a
                        href={skill.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-accent hover:bg-accent-hover text-accent-fg text-xs font-medium rounded-md transition-colors shrink-0"
                    >
                        <span className="material-icons-outlined text-[15px]" aria-hidden="true">
                            open_in_new
                        </span>
                        View on skills.sh
                    </a>
                }
            />

            <div className="flex-1 overflow-y-auto p-6">
                <div className="max-w-3xl mx-auto w-full space-y-5">
                    {/* Overview Card */}
                    <section className="tech-card rounded-md p-5">
                        <div className="flex items-start justify-between gap-4 mb-3">
                            <div className="min-w-0">
                                <h2 className="text-xl font-bold tracking-tight text-text-primary truncate">
                                    {skill.name}
                                </h2>
                                <p className="text-text-secondary font-mono text-xs mt-1">
                                    {skill.owner}/{skill.repo}
                                </p>
                            </div>
                        </div>
                        <p className="text-text-secondary text-sm leading-relaxed">
                            {skill.description}
                        </p>
                    </section>

                    {/* Install Command */}
                    <section className="tech-card rounded-md p-5">
                        <h3 className="text-xs font-semibold text-text-primary mb-2.5 flex items-center gap-2">
                            <span className="material-icons-outlined text-[16px] text-text-muted" aria-hidden="true">
                                terminal
                            </span>
                            Installation
                        </h3>
                        <div className="bg-code-bg border border-border rounded-md px-4 py-3 overflow-x-auto">
                            <code className="text-xs sm:text-sm font-mono text-status-emerald whitespace-nowrap">
                                {skill.installCommand}
                            </code>
                        </div>
                    </section>

                    {/* Quick Metadata Grid */}
                    <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="tech-card rounded-md p-4 text-center">
                            <span className="material-icons-outlined text-text-muted text-[20px] mb-1.5 block" aria-hidden="true">
                                person
                            </span>
                            <div className="mono-label text-text-secondary">Owner</div>
                            <div className="font-semibold font-mono text-xs text-text-primary mt-1 truncate">
                                {skill.owner}
                            </div>
                        </div>
                        <div className="tech-card rounded-md p-4 text-center">
                            <span className="material-icons-outlined text-text-muted text-[20px] mb-1.5 block" aria-hidden="true">
                                folder
                            </span>
                            <div className="mono-label text-text-secondary">Repository</div>
                            <div className="font-semibold font-mono text-xs text-text-primary mt-1 truncate">
                                {skill.repo}
                            </div>
                        </div>
                        <div className="tech-card rounded-md p-4 text-center">
                            <span className="material-icons-outlined text-text-muted text-[20px] mb-1.5 block" aria-hidden="true">
                                link
                            </span>
                            <div className="mono-label text-text-secondary">Source</div>
                            <a
                                href={`https://github.com/${skill.owner}/${skill.repo}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-semibold font-mono text-xs mt-1 text-accent hover:underline block"
                            >
                                GitHub
                            </a>
                        </div>
                    </section>

                    {/* Back Link */}
                    <div>
                        <Link
                            href="/all"
                            className="inline-flex items-center gap-1.5 text-xs text-text-secondary hover:text-text-primary transition-colors font-mono"
                        >
                            <span className="material-icons-outlined text-[15px]" aria-hidden="true">
                                arrow_back
                            </span>
                            Back to All Skills
                        </Link>
                    </div>
                </div>
            </div>
        </main>
    );
}
