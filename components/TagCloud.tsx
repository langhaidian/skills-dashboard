'use client';

import { useMemo } from 'react';
import { useLocale } from './LocaleProvider';

interface TagCloudProps {
    skillNames: string[];
}

// Common keywords to extract from skill names
const STOP_WORDS = new Set(['the', 'a', 'an', 'and', 'or', 'for', 'to', 'in', 'of', 'with', 'on', 'at', 'by', 'is', 'it', 'as', 'do', 'no', 'my', 'up', 'if', 'so', 'be', 'we', 'he', 'me', 'us']);

function extractKeywords(names: string[]): Map<string, number> {
    const counts = new Map<string, number>();
    names.forEach(name => {
        // Split by common separators
        const words = name.toLowerCase().split(/[-_.\s/]+/);
        words.forEach(word => {
            if (word.length > 2 && !STOP_WORDS.has(word) && !/^\d+$/.test(word)) {
                counts.set(word, (counts.get(word) || 0) + 1);
            }
        });
    });
    return counts;
}

const TAG_COLORS = [
    'text-accent hover:text-accent-hover',
    'text-status-emerald',
    'text-status-orange',
    'text-status-amber',
    'text-text-primary',
    'text-text-secondary hover:text-text-primary',
];

export function TagCloud({ skillNames }: TagCloudProps) {
    const { t } = useLocale();
    const tags = useMemo(() => {
        const counts = extractKeywords(skillNames);
        return Array.from(counts.entries())
            .sort((a, b) => b[1] - a[1])
            .slice(0, 30);
    }, [skillNames]);

    if (tags.length === 0) return null;

    const maxCount = tags[0][1];
    const minCount = tags[tags.length - 1][1];

    return (
        <div className="tech-card p-4 rounded-md">
            <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-semibold text-text-primary">{t('tagCloud.title')}</h3>
                <span className="mono-label text-text-muted">{t('tagCloud.badge')}</span>
            </div>
            <div className="flex flex-wrap gap-2 items-center justify-center py-2">
                {tags.map(([word, count], i) => {
                    const ratio = maxCount === minCount ? 0.5 : (count - minCount) / (maxCount - minCount);
                    const fontSize = 0.7 + ratio * 0.8; // 0.7rem to 1.5rem
                    const opacity = 0.5 + ratio * 0.5;
                    return (
                        <span
                            key={word}
                            className={`font-mono cursor-default transition-all duration-200 hover:scale-110 ${TAG_COLORS[i % TAG_COLORS.length]}`}
                            style={{ fontSize: `${fontSize}rem`, opacity }}
                            title={t('common.skillsCount', { count })}
                        >
                            {word}
                        </span>
                    );
                })}
            </div>
        </div>
    );
}
