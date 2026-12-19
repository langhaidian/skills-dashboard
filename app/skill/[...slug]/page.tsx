import Link from 'next/link';
import {
    findSkillBySlug,
    formatSkillSlug,
    getAllSkills,
    getSkillDetail,
    getSkillHref,
    normalizeSkillKey,
    parseSkillSlug,
} from '../../../lib/skills';
import { getMatchingCategories } from '../../../lib/categories';
import { PageHeader } from '../../../components/PageHeader';
import { EmptyState } from '../../../components/EmptyState';
import { CopyCommandButton } from '../../../components/CopyCommandButton';
import { SkillWorkspacePanel } from '../../../components/SkillWorkspacePanel';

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

    const [skill, catalogSkills] = await Promise.all([
        getSkillDetail(parsedSlug.owner, parsedSlug.repo, parsedSlug.name),
        getAllSkills(),
    ]);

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

    const canonicalSlug = formatSkillSlug(skill);
    const currentKey = normalizeSkillKey(skill);
    const catalogMatch = findSkillBySlug(catalogSkills, skill);
    const matchedCategories = getMatchingCategories(skill);

    // Related skills: prioritize same owner/repo, then same owner, then top catalog recommendations
    const otherSkills = catalogSkills.filter((item) => normalizeSkillKey(item) !== currentKey);
    const sameRepoSkills = otherSkills.filter(
        (item) => item.owner === skill.owner && item.repo === skill.repo
    );
    const sameOwnerSkills = otherSkills.filter(
        (item) => item.owner === skill.owner && item.repo !== skill.repo
    );
    const remainingTopSkills = otherSkills.filter((item) => item.owner !== skill.owner);
    const relatedSkills = [...sameRepoSkills, ...sameOwnerSkills, ...remainingTopSkills].slice(0, 6);
    const hasSameOwnerRelated = sameRepoSkills.length > 0 || sameOwnerSkills.length > 0;

    return (
        <main className="flex-1 flex flex-col min-h-0 overflow-hidden">
            <PageHeader
                title={skill.name}
                icon="extension"
                iconClassName="text-accent"
                badge={`${skill.owner}/${skill.repo}`}
                actions={
                    <>
                        <Link
                            href="/all"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-surface border border-border hover:border-border-strong hover:bg-surface-hover text-xs font-mono text-text-secondary hover:text-text-primary transition-colors shrink-0"
                        >
                            <span className="material-icons-outlined text-[14px]" aria-hidden="true">
                                arrow_back
                            </span>
                            <span className="hidden sm:inline">All Skills</span>
                        </Link>
                        <a
                            href={skill.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-accent hover:bg-accent-hover text-accent-fg text-xs font-medium rounded-md transition-colors shrink-0"
                        >
                            <span>skills.sh</span>
                            <span className="material-icons-outlined text-[14px]" aria-hidden="true">
                                open_in_new
                            </span>
                        </a>
                    </>
                }
            />

            <div className="flex-1 overflow-y-auto p-5">
                <div className="max-w-6xl mx-auto w-full space-y-5">
                    {/* IDE Editor + Right-Hand Metadata Inspector Grid */}
                    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-4 items-start">
                        {/* Main Editor / Documentation Column */}
                        <div className="space-y-4 min-w-0">
                            {/* Overview & Documentation Panel */}
                            <section className="tech-card rounded-md overflow-hidden">
                                <div className="flex items-center justify-between gap-2 px-4 py-2 border-b border-border bg-chrome/60">
                                    <div className="flex items-center gap-2 min-w-0">
                                        <span className="material-icons-outlined text-[15px] text-accent shrink-0" aria-hidden="true">
                                            description
                                        </span>
                                        <span className="mono-label text-text-secondary truncate">
                                            SKILL.MD · OVERVIEW
                                        </span>
                                    </div>
                                    {catalogMatch && (
                                        <span className="mono-num text-[11px] text-text-muted shrink-0">
                                            RANK #{catalogMatch.rank}
                                        </span>
                                    )}
                                </div>

                                <div className="p-5 space-y-4">
                                    <div>
                                        <h2 className="text-xl font-bold tracking-tight text-text-primary break-words">
                                            {skill.name}
                                        </h2>
                                        <p className="text-xs font-mono text-text-secondary mt-1 break-all">
                                            {canonicalSlug}
                                        </p>
                                    </div>

                                    <p className="text-sm text-text-secondary leading-relaxed">
                                        {skill.description}
                                    </p>

                                    {matchedCategories.length > 0 && (
                                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                                            {matchedCategories.map((cat) => (
                                                <Link
                                                    key={cat.key}
                                                    href={`/all?category=${cat.key}`}
                                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-background border border-border hover:border-border-strong text-[11px] font-mono text-text-secondary hover:text-text-primary transition-colors"
                                                >
                                                    <span className="material-icons-outlined text-[12px] text-text-muted" aria-hidden="true">
                                                        {cat.icon}
                                                    </span>
                                                    {cat.label}
                                                </Link>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </section>

                            {/* Interactive Install Terminal Block */}
                            <section className="tech-card rounded-md overflow-hidden">
                                <div className="flex items-center justify-between gap-2 px-4 py-2 border-b border-border bg-chrome/60">
                                    <div className="flex items-center gap-2">
                                        <span className="material-icons-outlined text-[15px] text-status-emerald" aria-hidden="true">
                                            terminal
                                        </span>
                                        <h3 className="mono-label text-text-secondary">
                                            Terminal · Installation
                                        </h3>
                                    </div>
                                    <span className="mono-label text-text-muted">CLI</span>
                                </div>

                                <div className="p-4 space-y-3">
                                    <p className="text-xs text-text-secondary">
                                        Run the command below in your project root to install this skill into your agent environment:
                                    </p>
                                    <CopyCommandButton
                                        command={skill.installCommand}
                                        variant="terminal"
                                    />
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                                        <div className="bg-background/60 border border-border rounded px-3 py-2">
                                            <div className="mono-label text-text-muted mb-1">Verify Installed</div>
                                            <code className="text-xs font-mono text-text-secondary">
                                                npx skills list
                                            </code>
                                        </div>
                                        <div className="bg-background/60 border border-border rounded px-3 py-2">
                                            <div className="mono-label text-text-muted mb-1">Keep Updated</div>
                                            <code className="text-xs font-mono text-text-secondary">
                                                npx skills update
                                            </code>
                                        </div>
                                    </div>
                                </div>
                            </section>
                        </div>

                        {/* Right-Hand Metadata Inspector & Personal Workspace Column */}
                        <div className="space-y-4">
                            <aside className="tech-card rounded-md overflow-hidden">
                                <div className="flex items-center gap-2 px-4 py-2 border-b border-border bg-chrome/60">
                                    <span className="material-icons-outlined text-[15px] text-text-muted" aria-hidden="true">
                                        info
                                    </span>
                                    <h3 className="mono-label text-text-secondary">
                                        Metadata Inspector
                                    </h3>
                                </div>

                            <div className="p-4 space-y-4">
                                {catalogMatch && (
                                    <div className="grid grid-cols-2 gap-2">
                                        <div className="bg-background border border-border rounded-md px-3 py-2">
                                            <div className="mono-label text-text-muted">Rank</div>
                                            <div className="text-sm font-semibold mono-num text-accent mt-0.5">
                                                #{catalogMatch.rank}
                                            </div>
                                        </div>
                                        <div className="bg-background border border-border rounded-md px-3 py-2">
                                            <div className="mono-label text-text-muted">Downloads</div>
                                            <div className="text-sm font-semibold mono-num text-text-primary mt-0.5">
                                                {catalogMatch.downloads}
                                            </div>
                                        </div>
                                    </div>
                                )}

                                <dl className="divide-y divide-border border border-border rounded-md bg-background/60 text-xs">
                                    <div className="px-3 py-2.5">
                                        <dt className="mono-label text-text-muted">Owner</dt>
                                        <dd className="font-mono text-text-primary mt-0.5 break-all">
                                            {skill.owner}
                                        </dd>
                                    </div>
                                    <div className="px-3 py-2.5">
                                        <dt className="mono-label text-text-muted">Repository</dt>
                                        <dd className="font-mono text-text-primary mt-0.5 break-all">
                                            {skill.repo}
                                        </dd>
                                    </div>
                                    <div className="px-3 py-2.5">
                                        <dt className="mono-label text-text-muted">Canonical Slug</dt>
                                        <dd className="font-mono text-text-secondary mt-0.5 break-all">
                                            {canonicalSlug}
                                        </dd>
                                    </div>
                                    <div className="px-3 py-2.5">
                                        <dt className="mono-label text-text-muted">Source URL</dt>
                                        <dd className="mt-1 space-y-1.5">
                                            <a
                                                href={skill.url}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="inline-flex items-center gap-1 font-mono text-accent hover:underline break-all"
                                            >
                                                <span>skills.sh/{canonicalSlug}</span>
                                                <span className="material-icons-outlined text-[13px] shrink-0" aria-hidden="true">
                                                    open_in_new
                                                </span>
                                            </a>
                                            <div>
                                                <a
                                                    href={`https://github.com/${skill.owner}/${skill.repo}`}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="inline-flex items-center gap-1 font-mono text-text-secondary hover:text-text-primary hover:underline break-all"
                                                >
                                                    <span>github.com/{skill.owner}/{skill.repo}</span>
                                                    <span className="material-icons-outlined text-[13px] shrink-0" aria-hidden="true">
                                                        open_in_new
                                                    </span>
                                                </a>
                                            </div>
                                        </dd>
                                    </div>
                                </dl>
                            </div>
                        </aside>

                            <SkillWorkspacePanel
                                skill={{
                                    owner: skill.owner,
                                    repo: skill.repo,
                                    name: skill.name,
                                    downloads: catalogMatch?.downloads,
                                    rank: catalogMatch?.rank,
                                    url: skill.url,
                                    description: skill.description,
                                }}
                                variant="card"
                            />
                        </div>
                    </div>

                    {/* Related Skills Section */}
                    {relatedSkills.length > 0 && (
                        <section className="space-y-3 pt-2 border-t border-border">
                            <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                    <span className="material-icons-outlined text-[16px] text-text-muted" aria-hidden="true">
                                        hub
                                    </span>
                                    <h3 className="text-xs font-semibold text-text-primary">
                                        {hasSameOwnerRelated
                                            ? `Related Skills & More from ${skill.owner}`
                                            : 'Recommended from Catalog'}
                                    </h3>
                                </div>
                                <Link
                                    href="/all"
                                    className="text-xs font-mono text-text-secondary hover:text-accent transition-colors"
                                >
                                    Browse catalog →
                                </Link>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                                {relatedSkills.map((related) => (
                                    <Link
                                        key={formatSkillSlug(related)}
                                        href={getSkillHref(related)}
                                        className="group tech-card rounded-md p-3.5 flex flex-col justify-between hover:border-accent hover:bg-surface-hover/40 transition-colors"
                                    >
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0">
                                                <div className="text-xs font-semibold text-text-primary group-hover:text-accent truncate transition-colors">
                                                    {related.name}
                                                </div>
                                                <div className="text-[11px] font-mono text-text-secondary truncate mt-0.5">
                                                    {related.owner}/{related.repo}
                                                </div>
                                            </div>
                                            <span className="mono-num text-[11px] text-text-muted shrink-0">
                                                #{related.rank}
                                            </span>
                                        </div>
                                        <div className="flex items-center justify-between mt-3 pt-2 border-t border-border/60">
                                            <span className="mono-num text-xs text-text-secondary flex items-center gap-1">
                                                <span className="material-icons-outlined text-[13px] text-text-muted" aria-hidden="true">
                                                    download
                                                </span>
                                                {related.downloads}
                                            </span>
                                            <span className="text-[11px] font-mono text-text-muted group-hover:text-accent transition-colors">
                                                Open →
                                            </span>
                                        </div>
                                    </Link>
                                ))}
                            </div>
                        </section>
                    )}
                </div>
            </div>
        </main>
    );
}
