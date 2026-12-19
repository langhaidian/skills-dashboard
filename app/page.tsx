import Link from 'next/link';
import {
    formatSkillSlug,
    getDashboardData,
    getSkillHref,
    parseSkillSlug,
} from '../lib/skills';
import { CategoryPieChart } from '../components/CategoryPieChart';
import { PageHeader } from '../components/PageHeader';

const OWNER_BAR_TOKENS = [
    'bg-accent',
    'bg-status-emerald',
    'bg-status-orange',
    'bg-status-amber',
    'bg-accent/70',
    'bg-text-secondary',
] as const;

export default async function Home() {
    const {
        metrics,
        topSkills,
        ownerDist,
        allSkills,
        trendingSkills,
        hotSkills,
        source,
    } = await getDashboardData({
        topLimit: 8,
        ownerLimit: 6,
    });

    const maxDownloads = topSkills[0]?.downloads || 1;
    const skillNames = allSkills.map((s) => `${s.owner}/${s.name}`);
    const trendingPreview = trendingSkills.slice(0, 6);
    const hotPreview = hotSkills.slice(0, 6);
    const isLive = source === 'live';

    return (
        <main className="flex-1 flex flex-col min-h-0 overflow-hidden">
            <PageHeader
                title="Dashboard"
                icon="dashboard"
                iconClassName="text-accent"
                badge={
                    <span
                        className={
                            isLive
                                ? 'mono-label text-status-emerald bg-status-emerald-soft border border-status-emerald-border px-1.5 py-0.5 rounded inline-flex items-center gap-1'
                                : 'mono-label text-status-amber bg-status-amber-soft border border-status-amber-border px-1.5 py-0.5 rounded inline-flex items-center gap-1'
                        }
                    >
                        <span
                            className={
                                isLive
                                    ? 'w-1.5 h-1.5 rounded-full bg-status-emerald'
                                    : 'w-1.5 h-1.5 rounded-full bg-status-amber'
                            }
                            aria-hidden="true"
                        />
                        {isLive ? 'LIVE' : 'FALLBACK'}
                    </span>
                }
                description="Overview of the skills.sh ecosystem, download leaders, and real-time momentum."
                actions={
                    <Link
                        href="/all"
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-surface border border-border hover:border-border-strong hover:bg-surface-hover text-xs font-mono text-text-primary transition-colors"
                    >
                        <span className="material-icons-outlined text-[14px] text-text-muted" aria-hidden="true">
                            apps
                        </span>
                        Explore All
                    </Link>
                }
            />

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
                {/* Section 1: Compact KPI Metric Strip */}
                <section aria-label="Key Metrics" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
                    {/* Total Skills */}
                    <Link
                        href="/all"
                        className="tech-card p-3.5 rounded-md flex flex-col justify-between min-h-[88px] group hover:border-accent transition-colors"
                    >
                        <div className="flex justify-between items-center gap-2">
                            <span className="mono-label text-text-secondary group-hover:text-text-primary transition-colors">
                                Total Skills
                            </span>
                            <span
                                className="material-icons-outlined text-[16px] text-text-muted group-hover:text-accent transition-colors"
                                aria-hidden="true"
                            >
                                library_books
                            </span>
                        </div>
                        <div className="mt-2 flex items-baseline justify-between gap-2">
                            <span className="text-2xl font-bold mono-num text-text-primary">
                                {metrics.totalSkills || '47,000+'}
                            </span>
                            <span className="mono-num text-[11px] text-text-muted">
                                {allSkills.length} indexed
                            </span>
                        </div>
                    </Link>

                    {/* Trending 24h */}
                    <Link
                        href="/trending"
                        className="tech-card p-3.5 rounded-md flex flex-col justify-between min-h-[88px] group hover:border-status-emerald transition-colors"
                    >
                        <div className="flex justify-between items-center gap-2">
                            <span className="mono-label text-text-secondary group-hover:text-text-primary transition-colors">
                                Trending (24h)
                            </span>
                            <span className="mono-num text-[11px] text-status-emerald bg-status-emerald-soft border border-status-emerald-border px-1.5 py-0.5 rounded">
                                {metrics.trendingCount} rising
                            </span>
                        </div>
                        <div className="mt-2 flex items-center justify-between gap-2">
                            <span
                                className="text-sm font-bold font-mono text-text-primary group-hover:text-status-emerald truncate transition-colors"
                                title={metrics.trendingSkillName}
                            >
                                {metrics.trendingSkillName}
                            </span>
                            <span
                                className="material-icons-outlined text-[15px] text-status-emerald shrink-0"
                                aria-hidden="true"
                            >
                                trending_up
                            </span>
                        </div>
                    </Link>

                    {/* Hottest Skill */}
                    <Link
                        href="/hot"
                        className="tech-card p-3.5 rounded-md flex flex-col justify-between min-h-[88px] group hover:border-status-orange transition-colors"
                    >
                        <div className="flex justify-between items-center gap-2">
                            <span className="mono-label text-text-secondary group-hover:text-text-primary transition-colors">
                                Hottest Skill
                            </span>
                            <span className="mono-num text-[11px] text-status-orange bg-status-orange-soft border border-status-orange-border px-1.5 py-0.5 rounded">
                                {metrics.hottestSkillPopularity}
                            </span>
                        </div>
                        <div className="mt-2 flex items-center justify-between gap-2">
                            <span
                                className="text-sm font-bold font-mono text-text-primary group-hover:text-status-orange truncate transition-colors"
                                title={metrics.hottestSkillName}
                            >
                                {metrics.hottestSkillName}
                            </span>
                            <span
                                className="material-icons-outlined text-[15px] text-status-orange shrink-0"
                                aria-hidden="true"
                            >
                                local_fire_department
                            </span>
                        </div>
                    </Link>

                    {/* Data Source Status */}
                    <div className="tech-card p-3.5 rounded-md flex flex-col justify-between min-h-[88px]">
                        <div className="flex justify-between items-center gap-2">
                            <span className="mono-label text-text-secondary">
                                Data Source
                            </span>
                            <span
                                className={
                                    isLive
                                        ? 'mono-label text-status-emerald bg-status-emerald-soft border border-status-emerald-border px-1.5 py-0.5 rounded'
                                        : 'mono-label text-status-amber bg-status-amber-soft border border-status-amber-border px-1.5 py-0.5 rounded'
                                }
                            >
                                {isLive ? 'LIVE FEED' : 'OFFLINE CACHE'}
                            </span>
                        </div>
                        <div className="mt-2 flex items-center justify-between gap-2">
                            <span className="text-xs font-mono text-text-secondary truncate">
                                {isLive ? 'skills.sh synced' : 'Bundled snapshot'}
                            </span>
                            <span className="mono-num text-[11px] text-text-muted shrink-0">
                                {hotSkills.length} hot
                            </span>
                        </div>
                    </div>
                </section>

                {/* Section 2: High-Density Trending & Hot Preview Panels */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                    {/* Trending Now Preview */}
                    <section className="tech-card rounded-md overflow-hidden flex flex-col">
                        <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-border bg-chrome/50">
                            <div className="flex items-center gap-2 min-w-0">
                                <span
                                    className="material-icons-outlined text-[16px] text-status-emerald shrink-0"
                                    aria-hidden="true"
                                >
                                    trending_up
                                </span>
                                <h2 className="text-xs font-semibold text-text-primary truncate">
                                    Trending Now
                                </h2>
                                <span className="mono-num text-[10px] text-status-emerald bg-status-emerald-soft border border-status-emerald-border px-1.5 py-0.2 rounded">
                                    24h
                                </span>
                            </div>
                            <Link
                                href="/trending"
                                className="inline-flex items-center gap-1 text-[11px] font-mono text-text-secondary hover:text-status-emerald transition-colors shrink-0"
                            >
                                <span>View all</span>
                                <span className="material-icons-outlined text-[13px]" aria-hidden="true">
                                    arrow_forward
                                </span>
                            </Link>
                        </div>

                        <div className="divide-y divide-border/70">
                            {trendingPreview.map((skill) => (
                                <Link
                                    key={formatSkillSlug(skill)}
                                    href={getSkillHref(skill)}
                                    className="group flex items-center gap-3 px-4 py-2 hover:bg-surface-hover/50 transition-colors"
                                >
                                    <span className="mono-num text-xs font-semibold text-status-emerald w-6 text-right shrink-0">
                                        #{skill.rank}
                                    </span>
                                    <div className="min-w-0 flex-1">
                                        <div className="text-xs font-semibold text-text-primary group-hover:text-status-emerald truncate transition-colors">
                                            {skill.name}
                                        </div>
                                        <div className="text-[11px] font-mono text-text-muted truncate">
                                            {skill.owner}/{skill.repo}
                                        </div>
                                    </div>
                                    <span className="mono-num text-xs text-text-secondary shrink-0">
                                        {skill.downloads}
                                    </span>
                                    <span
                                        className="material-icons-outlined text-[14px] text-text-muted group-hover:text-text-primary transition-colors shrink-0"
                                        aria-hidden="true"
                                    >
                                        chevron_right
                                    </span>
                                </Link>
                            ))}
                        </div>
                    </section>

                    {/* Hot Skills Preview */}
                    <section className="tech-card rounded-md overflow-hidden flex flex-col">
                        <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-border bg-chrome/50">
                            <div className="flex items-center gap-2 min-w-0">
                                <span
                                    className="material-icons-outlined text-[16px] text-status-orange shrink-0"
                                    aria-hidden="true"
                                >
                                    local_fire_department
                                </span>
                                <h2 className="text-xs font-semibold text-text-primary truncate">
                                    Hot Skills
                                </h2>
                                <span className="mono-label text-status-orange bg-status-orange-soft border border-status-orange-border px-1.5 py-0.2 rounded">
                                    HOT
                                </span>
                            </div>
                            <Link
                                href="/hot"
                                className="inline-flex items-center gap-1 text-[11px] font-mono text-text-secondary hover:text-status-orange transition-colors shrink-0"
                            >
                                <span>View all</span>
                                <span className="material-icons-outlined text-[13px]" aria-hidden="true">
                                    arrow_forward
                                </span>
                            </Link>
                        </div>

                        <div className="divide-y divide-border/70">
                            {hotPreview.map((skill) => (
                                <Link
                                    key={formatSkillSlug(skill)}
                                    href={getSkillHref(skill)}
                                    className="group flex items-center gap-3 px-4 py-2 hover:bg-surface-hover/50 transition-colors"
                                >
                                    <span className="mono-num text-xs font-semibold text-status-orange w-6 text-right shrink-0">
                                        #{skill.rank}
                                    </span>
                                    <div className="min-w-0 flex-1">
                                        <div className="text-xs font-semibold text-text-primary group-hover:text-status-orange truncate transition-colors">
                                            {skill.name}
                                        </div>
                                        <div className="text-[11px] font-mono text-text-muted truncate">
                                            {skill.owner}/{skill.repo}
                                        </div>
                                    </div>
                                    <span className="mono-num text-xs text-text-secondary shrink-0">
                                        {skill.downloads}
                                    </span>
                                    <span
                                        className="material-icons-outlined text-[14px] text-text-muted group-hover:text-text-primary transition-colors shrink-0"
                                        aria-hidden="true"
                                    >
                                        chevron_right
                                    </span>
                                </Link>
                            ))}
                        </div>
                    </section>
                </div>

                {/* Section 3: Top Skills Chart & Owner Distribution */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                    {/* Top Skills by Downloads */}
                    <section className="tech-card p-4 rounded-md flex flex-col">
                        <div className="flex items-center justify-between mb-3">
                            <h2 className="text-xs font-semibold text-text-primary">
                                Top Skills by Downloads
                            </h2>
                            <span className="mono-label text-text-muted">TOP {topSkills.length}</span>
                        </div>

                        <div className="space-y-2.5">
                            {topSkills.map((skill, i) => {
                                const parsed = parseSkillSlug(skill.url);
                                const href = parsed ? getSkillHref(parsed) : '/all';
                                const pct = Math.max(4, Math.round((skill.downloads / maxDownloads) * 100));

                                return (
                                    <div key={`${skill.name}-${i}`} className="group">
                                        <div className="flex items-center justify-between gap-2 mb-1">
                                            <Link
                                                href={href}
                                                className="text-xs mono-num text-text-secondary truncate hover:text-accent transition-colors"
                                                title={skill.name}
                                            >
                                                <span className="text-text-muted mr-1.5">
                                                    {String(i + 1).padStart(2, '0')}
                                                </span>
                                                <span className="font-mono text-text-primary group-hover:text-accent transition-colors">
                                                    {skill.name}
                                                </span>
                                            </Link>
                                            <span className="text-xs mono-num text-text-secondary shrink-0">
                                                {skill.downloadsFormatted}
                                            </span>
                                        </div>
                                        <div className="h-1.5 bg-background border border-border/60 rounded-full overflow-hidden">
                                            <div
                                                className="h-full bg-accent group-hover:bg-accent-hover transition-colors rounded-full"
                                                style={{ width: `${pct}%` }}
                                            />
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </section>

                    {/* Owner Distribution */}
                    <section className="tech-card p-4 rounded-md flex flex-col">
                        <div className="flex items-center justify-between mb-3">
                            <h2 className="text-xs font-semibold text-text-primary">
                                Skills by Organization
                            </h2>
                            <span className="mono-label text-text-muted">TOP {ownerDist.length}</span>
                        </div>

                        <div className="space-y-2.5">
                            {ownerDist.map((item, i) => (
                                <div key={item.owner} className="group">
                                    <div className="flex items-center justify-between gap-2 mb-1">
                                        <a
                                            href={`https://skills.sh/${item.owner}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="text-xs font-mono text-text-primary truncate hover:text-accent transition-colors"
                                        >
                                            {item.owner}
                                        </a>
                                        <span className="text-xs mono-num text-text-secondary shrink-0">
                                            {item.count} skills ({item.percentage}%)
                                        </span>
                                    </div>
                                    <div className="h-1.5 bg-background border border-border/60 rounded-full overflow-hidden">
                                        <div
                                            className={`h-full ${OWNER_BAR_TOKENS[i % OWNER_BAR_TOKENS.length]} rounded-full`}
                                            style={{ width: `${Math.max(4, item.percentage)}%` }}
                                        />
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>
                </div>

                {/* Section 4: Category Distribution */}
                <CategoryPieChart skillNames={skillNames} />

                {/* Section 5: Quick Start CLI */}
                <section className="border-t border-border pt-4">
                    <h2 className="text-xs font-semibold text-text-primary mb-2.5 flex items-center gap-1.5">
                        <span className="material-icons-outlined text-[16px] text-text-muted" aria-hidden="true">
                            terminal
                        </span>
                        <span>Quick Start CLI</span>
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                        <div className="tech-card rounded-md p-3">
                            <div className="flex items-center justify-between mb-1.5">
                                <span className="text-text-secondary text-xs font-mono">Install a skill</span>
                                <span className="material-icons-outlined text-text-muted text-[15px]" aria-hidden="true">
                                    download
                                </span>
                            </div>
                            <code className="text-xs font-mono text-status-emerald block bg-code-bg border border-border rounded px-2.5 py-1.5 truncate">
                                npx skills add &lt;name&gt;
                            </code>
                        </div>

                        <div className="tech-card rounded-md p-3">
                            <div className="flex items-center justify-between mb-1.5">
                                <span className="text-text-secondary text-xs font-mono">Search skills</span>
                                <span className="material-icons-outlined text-text-muted text-[15px]" aria-hidden="true">
                                    search
                                </span>
                            </div>
                            <code className="text-xs font-mono text-accent block bg-code-bg border border-border rounded px-2.5 py-1.5 truncate">
                                npx skills search &lt;query&gt;
                            </code>
                        </div>

                        <div className="tech-card rounded-md p-3">
                            <div className="flex items-center justify-between mb-1.5">
                                <span className="text-text-secondary text-xs font-mono">List installed</span>
                                <span className="material-icons-outlined text-text-muted text-[15px]" aria-hidden="true">
                                    list
                                </span>
                            </div>
                            <code className="text-xs font-mono text-status-orange block bg-code-bg border border-border rounded px-2.5 py-1.5 truncate">
                                npx skills list
                            </code>
                        </div>

                        <div className="tech-card rounded-md p-3">
                            <div className="flex items-center justify-between mb-1.5">
                                <span className="text-text-secondary text-xs font-mono">Update skills</span>
                                <span className="material-icons-outlined text-text-muted text-[15px]" aria-hidden="true">
                                    update
                                </span>
                            </div>
                            <code className="text-xs font-mono text-status-amber block bg-code-bg border border-border rounded px-2.5 py-1.5 truncate">
                                npx skills update
                            </code>
                        </div>
                    </div>
                </section>
            </div>
        </main>
    );
}
