export const SKILLS_BASE_URL = 'https://skills.sh';

export interface SkillSlug {
    owner: string;
    repo: string;
    name: string;
}

export interface ParseSkillSlugOptions {
    /**
     * When true, two-segment identifiers like "owner/repo" are accepted
     * and normalized as { owner, repo, name: repo }.
     */
    allowTwoPart?: boolean;
}

const RESERVED_ROOT_SEGMENTS = new Set([
    'docs',
    'agents',
    'trending',
    'hot',
    'all',
    'api',
]);

function safeDecodeURIComponent(segment: string): string {
    try {
        return decodeURIComponent(segment);
    } catch {
        return segment;
    }
}

function parseSlugSegments(
    rawSegments: readonly string[],
    options?: ParseSkillSlugOptions
): SkillSlug | null {
    const segments = rawSegments.map((segment) => safeDecodeURIComponent(segment).trim());
    if (segments.length === 0 || segments.some((segment) => segment.length === 0)) {
        return null;
    }

    if (RESERVED_ROOT_SEGMENTS.has(segments[0].toLowerCase())) {
        return null;
    }

    if (segments.length >= 3) {
        const [owner, repo, ...nameParts] = segments;
        return {
            owner,
            repo,
            name: nameParts.join('/'),
        };
    }

    if (options?.allowTwoPart && segments.length === 2) {
        const [owner, repo] = segments;
        return {
            owner,
            repo,
            name: repo,
        };
    }

    return null;
}

/**
 * Parses a skill identifier from a full skills.sh URL, relative path,
 * `/skill/owner/repo/name` route path, bare `owner/repo/name` slug,
 * or Next.js catch-all `string[]` slug segments.
 */
export function parseSkillSlug(
    input: string | readonly string[],
    options?: ParseSkillSlugOptions
): SkillSlug | null {
    if (typeof input !== 'string') {
        return parseSlugSegments(input, options);
    }

    const trimmed = input.trim();
    if (!trimmed) return null;

    let pathname = trimmed;

    if (/^https?:\/\//i.test(trimmed)) {
        try {
            const parsedUrl = new URL(trimmed);
            if (parsedUrl.origin !== SKILLS_BASE_URL) {
                return null;
            }
            pathname = parsedUrl.pathname;
        } catch {
            return null;
        }
    } else {
        pathname = trimmed.split(/[?#]/, 1)[0];
    }

    const stripped = pathname.replace(/^\/+|\/+$/g, '');
    if (!stripped) return null;

    const withoutSkillPrefix = stripped.startsWith('skill/')
        ? stripped.slice('skill/'.length)
        : stripped;

    if (!withoutSkillPrefix) return null;

    return parseSlugSegments(withoutSkillPrefix.split('/'), options);
}

export function formatSkillSlug(slug: SkillSlug): string {
    return `${slug.owner}/${slug.repo}/${slug.name}`;
}

export function normalizeSkillKey(slug: SkillSlug): string {
    return formatSkillSlug(slug).toLowerCase();
}

export function getSkillHref(slug: SkillSlug): string {
    const encodedName = slug.name
        .split('/')
        .map((segment) => encodeURIComponent(segment))
        .join('/');
    return `/skill/${encodeURIComponent(slug.owner)}/${encodeURIComponent(slug.repo)}/${encodedName}`;
}

export function getSkillExternalUrl(slug: SkillSlug): string {
    return `${SKILLS_BASE_URL}/${formatSkillSlug(slug)}`;
}

export function getSkillInstallCommand(slug: SkillSlug): string {
    return `npx skills add ${formatSkillSlug(slug)}`;
}

/**
 * Parses formatted download strings like "106.9K", "1.2M", "420" into numeric values.
 * Kept in skill-slug.ts so client components can sort without importing server-only modules.
 */
export function parseDownloads(str: string): number {
    if (!str || str === '?') return 0;
    const cleaned = str.trim().toUpperCase().replace(/\+/g, '').replace(/,/g, '');
    const match = cleaned.match(/^([\d.]+)([KMB])?$/);
    if (!match) return Number.parseInt(cleaned, 10) || 0;

    const num = Number.parseFloat(match[1]);
    const suffix = match[2];

    switch (suffix) {
        case 'K':
            return num * 1000;
        case 'M':
            return num * 1000000;
        case 'B':
            return num * 1000000000;
        default:
            return num;
    }
}
