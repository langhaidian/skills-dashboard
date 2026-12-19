export interface SkillCategory {
    key: string;
    label: string;
    icon: string;
    description: string;
    keywords: readonly string[];
}

export const SKILL_CATEGORIES: readonly SkillCategory[] = [
    {
        key: 'frontend',
        label: 'Frontend',
        icon: 'web',
        description: 'React, Next.js, Vue, CSS, and browser UI skills',
        keywords: [
            'react',
            'next',
            'vue',
            'nuxt',
            'svelte',
            'angular',
            'frontend',
            'front-end',
            'css',
            'html',
            'tailwind',
            'vite',
            'web',
            'browser',
            'dom',
            'composition',
        ],
    },
    {
        key: 'backend',
        label: 'Backend',
        icon: 'dns',
        description: 'APIs, databases, Postgres, auth, and server architecture',
        keywords: [
            'backend',
            'back-end',
            'api',
            'rest',
            'graphql',
            'postgres',
            'sql',
            'database',
            'supabase',
            'prisma',
            'node',
            'express',
            'fastapi',
            'python',
            'server',
            'auth',
            'stripe',
            'data',
        ],
    },
    {
        key: 'ai',
        label: 'AI & Agents',
        icon: 'smart_toy',
        description: 'LLMs, agent workflows, prompts, MCP, and AI engineering',
        keywords: [
            'ai',
            'agent',
            'llm',
            'gpt',
            'openai',
            'anthropic',
            'claude',
            'gemini',
            'model',
            'mcp',
            'prompt',
            'skill',
            'copilot',
            'chat',
            'rag',
            'whisper',
        ],
    },
    {
        key: 'testing',
        label: 'Testing',
        icon: 'bug_report',
        description: 'Unit tests, E2E automation, Playwright, and quality assurance',
        keywords: [
            'test',
            'testing',
            'playwright',
            'cypress',
            'jest',
            'vitest',
            'qa',
            'e2e',
            'debug',
            'lint',
            'audit',
            'verify',
            'systematic',
        ],
    },
    {
        key: 'devops',
        label: 'DevOps',
        icon: 'cloud_queue',
        description: 'CLI tools, Docker, CI/CD, Git workflows, and cloud deployment',
        keywords: [
            'devops',
            'docker',
            'kubernetes',
            'k8s',
            'ci',
            'cd',
            'deploy',
            'vercel',
            'aws',
            'cloud',
            'git',
            'github',
            'cli',
            'terminal',
            'shell',
            'infra',
            'terraform',
        ],
    },
    {
        key: 'design',
        label: 'Design',
        icon: 'palette',
        description: 'Design systems, UX patterns, Figma, motion, and typography',
        keywords: [
            'design',
            'ui',
            'ux',
            'figma',
            'style',
            'theme',
            'layout',
            'animation',
            'motion',
            'typography',
            'color',
            'icon',
            'brand',
            'remotion',
            'video',
        ],
    },
];

export function getSkillCategory(key?: string | null): SkillCategory | null {
    if (!key) return null;
    const normalized = key.trim().toLowerCase();
    return SKILL_CATEGORIES.find((cat) => cat.key === normalized) ?? null;
}

export function matchesSkillCategory(
    skill: { name: string; owner?: string; repo?: string; description?: string },
    categoryKey?: string | null
): boolean {
    const category = getSkillCategory(categoryKey);
    if (!category) return true;
    const haystack = [skill.name, skill.owner, skill.repo, skill.description]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
    return category.keywords.some((kw) => haystack.includes(kw));
}

export function getMatchingCategories(
    skill: { name: string; owner?: string; repo?: string; description?: string }
): SkillCategory[] {
    const haystack = [skill.name, skill.owner, skill.repo, skill.description]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
    return SKILL_CATEGORIES.filter((category) =>
        category.keywords.some((kw) => haystack.includes(kw))
    );
}
