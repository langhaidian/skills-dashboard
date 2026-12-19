'use client';

import { useMemo } from 'react';
import { useLocale } from './LocaleProvider';
import type { TranslationKey } from '../lib/i18n';

interface CategoryPieChartProps {
    skillNames: string[];
}

const CATEGORIES: { key: string; keywords: string[]; color: string; labelKey: TranslationKey }[] = [
    {
        key: 'ai',
        keywords: ['ai', 'agent', 'llm', 'gpt', 'openai', 'anthropic', 'claude', 'gemini', 'model', 'ml', 'machine', 'learning', 'whisper', 'sam', 'vision', 'copilot', 'chat'],
        color: '#8b5cf6',
        labelKey: 'chart.catAi',
    },
    {
        key: 'web',
        keywords: ['react', 'vue', 'next', 'nuxt', 'svelte', 'angular', 'css', 'html', 'frontend', 'front-end', 'tailwind', 'web', 'dom', 'browser', 'vite'],
        color: '#3b82f6',
        labelKey: 'chart.catWeb',
    },
    {
        key: 'design',
        keywords: ['design', 'ui', 'ux', 'figma', 'style', 'layout', 'animation', 'motion', 'typography', 'color', 'theme'],
        color: '#ec4899',
        labelKey: 'chart.catDesign',
    },
    {
        key: 'dev',
        keywords: ['cli', 'terminal', 'git', 'docker', 'dev', 'build', 'test', 'debug', 'lint', 'format', 'tool', 'script', 'deploy', 'ci', 'cd'],
        color: '#10b981',
        labelKey: 'chart.catDev',
    },
    {
        key: 'data',
        keywords: ['data', 'database', 'sql', 'api', 'rest', 'graphql', 'json', 'csv', 'scrape', 'fetch', 'analytics'],
        color: '#f59e0b',
        labelKey: 'chart.catData',
    },
    {
        key: 'docs',
        keywords: ['doc', 'readme', 'markdown', 'write', 'content', 'blog', 'seo', 'text', 'guide', 'tutorial', 'best-practice', 'guidelines', 'practices'],
        color: '#06b6d4',
        labelKey: 'chart.catDocs',
    },
];

interface CategoryItem {
    key: string;
    labelKey: TranslationKey;
    color: string;
    count: number;
    pct: number;       // exact percentage for gradient
    display: string;   // display string e.g. "32%"
}

function classifySkills(names: string[]): CategoryItem[] {
    const counts: Record<string, number> = {};
    let otherCount = 0;
    const total = names.length || 1;

    for (const name of names) {
        const lower = name.toLowerCase();
        let matched = false;

        for (const cat of CATEGORIES) {
            if (cat.keywords.some(kw => lower.includes(kw))) {
                counts[cat.key] = (counts[cat.key] || 0) + 1;
                matched = true;
                break;
            }
        }

        if (!matched) otherCount++;
    }

    const result: CategoryItem[] = CATEGORIES
        .filter(cat => counts[cat.key])
        .map(cat => ({
            key: cat.key,
            labelKey: cat.labelKey,
            color: cat.color,
            count: counts[cat.key],
            pct: (counts[cat.key] / total) * 100,
            display: `${Math.round((counts[cat.key] / total) * 100)}%`,
        }))
        .sort((a, b) => b.count - a.count);

    if (otherCount > 0) {
        result.push({
            key: 'other',
            labelKey: 'chart.catOther',
            color: '#6b7280',
            count: otherCount,
            pct: (otherCount / total) * 100,
            display: `${Math.round((otherCount / total) * 100)}%`,
        });
    }

    return result;
}

export function CategoryPieChart({ skillNames }: CategoryPieChartProps) {
    const { t } = useLocale();
    const categories = useMemo(() => classifySkills(skillNames), [skillNames]);

    // Build conic-gradient with exact (non-rounded) percentages
    const gradient = useMemo(() => {
        let acc = 0;
        const stops: string[] = [];
        for (const cat of categories) {
            stops.push(`${cat.color} ${acc}% ${acc + cat.pct}%`);
            acc += cat.pct;
        }
        return `conic-gradient(from 0deg, ${stops.join(', ')})`;
    }, [categories]);

    return (
        <div className="tech-card p-4 rounded-md shrink-0">
            <div className="flex items-center justify-between mb-3">
                <h2 className="text-xs font-semibold text-text-primary">{t('chart.skillCategories')}</h2>
                <span className="mono-label text-text-muted">{t('chart.distribution')}</span>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-5">
                {/* Pie */}
                <div
                    className="w-[72px] h-[72px] rounded-full shrink-0"
                    style={{
                        background: gradient,
                        boxShadow: '0 0 0 1px var(--color-border-strong)',
                    }}
                />

                {/* Legend */}
                <div className="flex-1 grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-1.5">
                    {categories.map(cat => (
                        <div key={cat.key} className="flex items-center gap-1.5 min-w-0">
                            <span
                                className="w-2.5 h-2.5 rounded-sm shrink-0"
                                style={{ backgroundColor: cat.color }}
                            />
                            <span className="text-xs font-mono text-text-secondary truncate">
                                {t(cat.labelKey)}
                            </span>
                            <span className="text-xs mono-num text-text-muted ml-auto shrink-0">
                                {cat.display}
                            </span>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}
