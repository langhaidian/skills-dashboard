import Link from 'next/link';
import { getDashboardData } from '../lib/skills';
import { CategoryPieChart } from '../components/CategoryPieChart';
import { PageHeader } from '../components/PageHeader';

export default async function Home() {
    const { metrics, topSkills, ownerDist, allSkills, source } = await getDashboardData({
        topLimit: 8,
        ownerLimit: 6,
    });

    const maxDownloads = topSkills[0]?.downloads || 1;
    const skillNames = allSkills.map((s) => `${s.owner}/${s.name}`);

    return (
        <main className="flex-1 flex flex-col min-h-0 overflow-hidden">
            <PageHeader
                title="Dashboard"
                icon="dashboard"
                iconClassName="text-accent"
                badge={source === 'live' ? 'LIVE' : 'OFFLINE CACHE'}
                description="Overview of the skills.sh ecosystem, download leaders, and category distribution."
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
                {/* Section: KPI Stats */}
                <section aria-label="Key Metrics" className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {/* Total Skills */}
                    <Link
                        href="/all"
                        className="tech-card p-4 rounded-md flex flex-col justify-between min-h-[92px] group hover:border-accent transition-colors"
                    >
                        <div className="flex justify-between items-start">
                            <span className="mono-label text-text-secondary group-hover:text-text-primary transition-colors">
                                Total Skills
                            </span>
                            <span className="material-icons-outlined text-[18px] text-text-muted group-hover:text-accent transition-colors" aria-hidden="true">
                                library_books
                            </span>
                        </div>
                        <div className="flex items-end gap-2.5 mt-2">
                            <span className="text-2xl font-bold mono-num text-text-primary">
                                {metrics.totalSkills || '47,000+'}
                            </span>
                            <span className="mono-num text-[11px] text-status-emerald flex items-center gap-0.5 mb-0.5">
                                <span className="material-icons-outlined text-[12px]" aria-hidden="true">
                                    arrow_upward
                                </span>
                                LIVE
                            </span>
                        </div>
                    </Link>

                    {/* Trending (24h) */}
                    <Link
                        href="/trending"
                        className="tech-card p-4 rounded-md flex flex-col justify-between min-h-[92px] group hover:border-status-emerald transition-colors"
                    >
                        <div className="flex justify-between items-start">
                            <span className="mono-label text-text-secondary group-hover:text-text-primary transition-colors">
                                Trending (24h)
                            </span>
                            <span className="material-icons-outlined text-[18px] text-text-muted group-hover:text-status-emerald transition-colors" aria-hidden="true">
                                trending_up
                            </span>
                        </div>
                        <div className="mt-2">
                            <span className="text-lg font-bold font-mono text-text-primary truncate block">
                                {metrics.trendingSkillName || 'Loading...'}
                            </span>
                        </div>
                    </Link>

                    {/* Hottest Skill */}
                    <Link
                        href="/hot"
                        className="tech-card p-4 rounded-md flex flex-col justify-between min-h-[92px] group hover:border-status-orange transition-colors"
                    >
                        <div className="flex justify-between items-start">
                            <span className="mono-label text-text-secondary group-hover:text-text-primary transition-colors">
                                Hottest Skill
                            </span>
                            <span className="material-icons-outlined text-[18px] text-text-muted group-hover:text-status-orange transition-colors" aria-hidden="true">
                                local_fire_department
                            </span>
                        </div>
                        <div className="mt-2">
                            <span className="text-lg font-bold font-mono text-text-primary truncate block">
                                {metrics.hottestSkillName || 'Agentic AI'}
                            </span>
                        </div>
                    </Link>
                </section>

                {/* Section: Charts */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                    {/* Top Skills by Downloads */}
                    <section className="tech-card p-4 rounded-md flex flex-col">
                        <div className="flex items-center justify-between mb-3">
                            <h2 className="text-xs font-semibold text-text-primary">
                                Top Skills by Downloads
                            </h2>
                            <span className="mono-label text-text-muted">TOP 8</span>
                        </div>

                        <div className="space-y-2.5">
                            {topSkills.map((skill, i) => (
                                <div key={skill.name} className="group">
                                    <div className="flex items-center justify-between gap-2 mb-1">
                                        <a
                                            href={skill.url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="text-xs mono-num text-text-secondary truncate hover:text-accent transition-colors"
                                            title={skill.name}
                                        >
                                            {i + 1}. {skill.name}
                                        </a>
                                        <span className="text-xs mono-num text-text-primary shrink-0">
                                            {skill.downloadsFormatted}
                                        </span>
                                    </div>
                                    <div className="h-1.5 bg-background border border-border/60 rounded-full overflow-hidden">
                                        <div
                                            className="h-full bg-accent group-hover:bg-accent-hover transition-colors rounded-full"
                                            style={{ width: `${(skill.downloads / maxDownloads) * 100}%` }}
                                        />
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>

                    {/* Owner Distribution */}
                    <section className="tech-card p-4 rounded-md flex flex-col">
                        <div className="flex items-center justify-between mb-3">
                            <h2 className="text-xs font-semibold text-text-primary">
                                Skills by Organization
                            </h2>
                            <span className="mono-label text-text-muted">TOP 6</span>
                        </div>

                        <div className="space-y-2.5">
                            {ownerDist.map((item, i) => {
                                const colors = [
                                    'from-purple-500 to-purple-400',
                                    'from-emerald-500 to-emerald-400',
                                    'from-orange-500 to-orange-400',
                                    'from-pink-500 to-pink-400',
                                    'from-cyan-500 to-cyan-400',
                                    'from-amber-500 to-amber-400',
                                ];
                                return (
                                    <div key={item.owner} className="group">
                                        <div className="flex items-center justify-between gap-2 mb-1">
                                            <a
                                                href={`https://skills.sh/${item.owner}`}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="text-xs font-mono text-text-secondary truncate hover:text-text-primary transition-colors"
                                            >
                                                {item.owner}
                                            </a>
                                            <span className="text-xs mono-num text-text-primary shrink-0">
                                                {item.count} skills ({item.percentage}%)
                                            </span>
                                        </div>
                                        <div className="h-1.5 bg-background border border-border/60 rounded-full overflow-hidden">
                                            <div
                                                className={`h-full bg-gradient-to-r ${colors[i % colors.length]} rounded-full`}
                                                style={{ width: `${item.percentage}%` }}
                                            />
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </section>
                </div>

                {/* Section: Category Distribution */}
                <CategoryPieChart skillNames={skillNames} />

                {/* Section: Quick Start CLI */}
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
