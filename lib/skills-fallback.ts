import { formatSkillSlug, getSkillExternalUrl } from './skill-slug';

export interface FallbackSkillRecord {
    rank: number;
    name: string;
    owner: string;
    repo: string;
    downloads: string;
    installs: number;
    description: string;
    url: string;
}

export const FALLBACK_TOTAL_SKILLS = '47,117';

const FALLBACK_CATALOG: ReadonlyArray<Omit<FallbackSkillRecord, 'url'>> = [
    {
        rank: 1,
        name: 'find-skills',
        owner: 'vercel-labs',
        repo: 'agent-skills',
        downloads: '184.2K',
        installs: 184200,
        description: 'Discover and search community AI agent skills directly from the terminal.',
    },
    {
        rank: 2,
        name: 'vercel-react-best-practices',
        owner: 'vercel-labs',
        repo: 'agent-skills',
        downloads: '142.6K',
        installs: 142600,
        description: 'React and Next.js performance, rendering, and bundle optimization guidelines.',
    },
    {
        rank: 3,
        name: 'web-design-guidelines',
        owner: 'vercel-labs',
        repo: 'agent-skills',
        downloads: '118.4K',
        installs: 118400,
        description: 'Audit web interfaces for accessibility, layout precision, and UX best practices.',
    },
    {
        rank: 4,
        name: 'frontend-design',
        owner: 'anthropics',
        repo: 'skills',
        downloads: '96.8K',
        installs: 96800,
        description: 'Build distinctive, production-grade frontend interfaces with cohesive design systems.',
    },
    {
        rank: 5,
        name: 'mcp-builder',
        owner: 'anthropics',
        repo: 'skills',
        downloads: '84.1K',
        installs: 84100,
        description: 'Design, implement, and test Model Context Protocol (MCP) servers and tools.',
    },
    {
        rank: 6,
        name: 'remotion-best-practices',
        owner: 'remotion-dev',
        repo: 'skills',
        downloads: '71.5K',
        installs: 71500,
        description: 'Author programmatic videos in React with Remotion compositions and rendering workflows.',
    },
    {
        rank: 7,
        name: 'supabase-postgres-best-practices',
        owner: 'supabase',
        repo: 'agent-skills',
        downloads: '65.3K',
        installs: 65300,
        description: 'PostgreSQL schema design, indexing, RLS policies, and query tuning guidance.',
    },
    {
        rank: 8,
        name: 'webapp-testing',
        owner: 'anthropics',
        repo: 'skills',
        downloads: '58.9K',
        installs: 58900,
        description: 'Automated browser testing and verification patterns for full-stack web applications.',
    },
    {
        rank: 9,
        name: 'vercel-composition-patterns',
        owner: 'vercel-labs',
        repo: 'agent-skills',
        downloads: '52.4K',
        installs: 52400,
        description: 'Scalable React component composition patterns for maintainable design systems.',
    },
    {
        rank: 10,
        name: 'expo-app-design',
        owner: 'expo',
        repo: 'skills',
        downloads: '46.7K',
        installs: 46700,
        description: 'Build cross-platform mobile apps with Expo Router, animations, and native APIs.',
    },
    {
        rank: 11,
        name: 'skill-creator',
        owner: 'openai',
        repo: 'skills',
        downloads: '41.2K',
        installs: 41200,
        description: 'Scaffold, structure, and validate reusable agent skill packages.',
    },
    {
        rank: 12,
        name: 'playwright-cli',
        owner: 'microsoft',
        repo: 'playwright-skills',
        downloads: '37.9K',
        installs: 37900,
        description: 'Drive headless browsers, inspect DOM state, and capture screenshots via Playwright.',
    },
];

function hydrateRecord(record: Omit<FallbackSkillRecord, 'url'>, rankOverride?: number): FallbackSkillRecord {
    return {
        ...record,
        rank: rankOverride ?? record.rank,
        url: getSkillExternalUrl(record),
    };
}

export function getFallbackAllSkills(): FallbackSkillRecord[] {
    return FALLBACK_CATALOG.map((item) => hydrateRecord(item));
}

export function getFallbackTrendingSkills(): FallbackSkillRecord[] {
    const order = [0, 3, 1, 5, 6, 4, 10, 11];
    return order
        .map((idx, position) => {
            const item = FALLBACK_CATALOG[idx];
            return item ? hydrateRecord(item, position + 1) : null;
        })
        .filter((item): item is FallbackSkillRecord => item !== null);
}

export function getFallbackHotSkills(): FallbackSkillRecord[] {
    const order = [1, 0, 4, 2, 7, 5, 8, 9];
    return order
        .map((idx, position) => {
            const item = FALLBACK_CATALOG[idx];
            return item ? hydrateRecord(item, position + 1) : null;
        })
        .filter((item): item is FallbackSkillRecord => item !== null);
}

export interface FallbackSearchSkill {
    id: string;
    name: string;
    installs: number;
}

export function searchFallbackSkills(query: string, limit: number = 10): FallbackSearchSkill[] {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return [];

    const safeLimit = Number.isFinite(limit) && limit > 0 ? Math.min(limit, 50) : 10;

    return FALLBACK_CATALOG.filter((item) => {
        const slug = formatSkillSlug(item).toLowerCase();
        return (
            slug.includes(normalized) ||
            item.name.toLowerCase().includes(normalized) ||
            item.description.toLowerCase().includes(normalized)
        );
    })
        .slice(0, safeLimit)
        .map((item) => ({
            id: formatSkillSlug(item),
            name: item.name,
            installs: item.installs,
        }));
}
