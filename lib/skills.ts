import * as cheerio from 'cheerio';
import type { Element } from 'domhandler';
import {
    SKILLS_BASE_URL,
    type SkillSlug,
    type ParseSkillSlugOptions,
    parseSkillSlug,
    formatSkillSlug,
    normalizeSkillKey,
    getSkillHref,
    getSkillExternalUrl,
    getSkillInstallCommand,
} from './skill-slug';
import {
    FALLBACK_TOTAL_SKILLS,
    getFallbackAllSkills,
    getFallbackHotSkills,
    getFallbackTrendingSkills,
} from './skills-fallback';

export {
    SKILLS_BASE_URL,
    type SkillSlug,
    type ParseSkillSlugOptions,
    parseSkillSlug,
    formatSkillSlug,
    normalizeSkillKey,
    getSkillHref,
    getSkillExternalUrl,
    getSkillInstallCommand,
};

export type DataSource = 'live' | 'fallback';

export interface SkillsMetrics {
    totalSkills: string;
    trendingCount: string;
    trendingSkillName: string;
    hottestSkillName: string;
    hottestSkillPopularity: string;
}

export interface Skill {
    rank: number;
    name: string;
    owner: string;
    repo: string;
    downloads: string;
    url: string;
    description?: string;
}

export interface SkillDetail {
    name: string;
    owner: string;
    repo: string;
    url: string;
    description: string;
    installCommand: string;
}

export interface ChartSkill {
    name: string;
    downloads: number;
    downloadsFormatted: string;
    url: string;
}

export interface OwnerDistribution {
    owner: string;
    count: number;
    percentage: number;
}

export interface DashboardData {
    metrics: SkillsMetrics;
    topSkills: ChartSkill[];
    ownerDist: OwnerDistribution[];
    allSkills: Skill[];
    trendingSkills: Skill[];
    hotSkills: Skill[];
    source: DataSource;
}

export interface FetchHtmlOptions {
    timeoutMs?: number;
    fetcher?: typeof fetch;
    allowRemote?: boolean;
}

const REVALIDATE_SECONDS = 3600;
const DEFAULT_FETCH_TIMEOUT_MS = 8000;

function isRemoteAllowed(override?: boolean): boolean {
    if (typeof override === 'boolean') return override;
    if (process.env.SKILLS_ALLOW_REMOTE === '0') return false;
    return true;
}

export async function fetchHtml(
    url: string,
    options?: FetchHtmlOptions
): Promise<string | null> {
    if (!isRemoteAllowed(options?.allowRemote)) return null;

    const fetcher = options?.fetcher ?? globalThis.fetch;
    if (typeof fetcher !== 'function') return null;

    const timeoutMs = options?.timeoutMs ?? DEFAULT_FETCH_TIMEOUT_MS;
    const controller = new AbortController();
    const timer = timeoutMs > 0
        ? setTimeout(() => controller.abort(), timeoutMs)
        : null;

    try {
        const res = await fetcher(url, {
            signal: controller.signal,
            next: { revalidate: REVALIDATE_SECONDS },
        } as RequestInit);

        if (!res.ok) return null;
        const text = await res.text();
        return text.trim().length > 0 ? text : null;
    } catch {
        return null;
    } finally {
        if (timer) clearTimeout(timer);
    }
}

function selectSkillAnchors($: cheerio.CheerioAPI) {
    const scoped = $('main a');
    return scoped.length > 0 ? scoped : $('a');
}

function normalizeSkillUrl(href: string): string | null {
    const trimmed = href.trim();
    if (!trimmed) return null;
    if (trimmed.startsWith('/')) return `${SKILLS_BASE_URL}${trimmed}`;
    if (trimmed.startsWith(`${SKILLS_BASE_URL}/`) || trimmed === SKILLS_BASE_URL) {
        return trimmed;
    }
    return null;
}

function isSkillUrl(href: string): boolean {
    return parseSkillSlug(href) !== null;
}

function parseSkillParts(href: string): SkillSlug | null {
    return parseSkillSlug(href);
}

function parseRankAndDownloads(
    $el: cheerio.Cheerio<Element>,
    fallbackRank: number
): { rank: number; downloads: string } {
    const divs = $el.find('div');
    let downloads = '?';
    let rank = fallbackRank;

    if (divs.length >= 2) {
        const rankText = divs.eq(0).text().trim();
        const rankInt = Number.parseInt(rankText.replace(/[^\d]/g, ''), 10);
        if (!Number.isNaN(rankInt) && rankInt > 0) {
            rank = rankInt;
        }

        const lastText = divs.eq(divs.length - 1).text().trim();
        if (lastText) {
            downloads = lastText;
        }
    }

    return { rank, downloads };
}

export function dedupeSkills(skills: readonly Skill[]): Skill[] {
    const seen = new Set<string>();
    const deduped: Skill[] = [];

    for (const skill of skills) {
        const key = normalizeSkillKey(skill);
        if (seen.has(key)) continue;
        seen.add(key);
        deduped.push(skill);
    }

    return deduped.sort((a, b) => a.rank - b.rank);
}

export function parseSkillsFromHtml(html: string): Skill[] {
    if (!html || !html.trim()) return [];

    const $ = cheerio.load(html);
    const extracted: Skill[] = [];
    const seen = new Set<string>();

    selectSkillAnchors($).each((_, el) => {
        const rawHref = $(el).attr('href');
        if (!rawHref) return;

        const normalized = normalizeSkillUrl(rawHref);
        if (!normalized) return;

        const slug = parseSkillSlug(normalized);
        if (!slug) return;

        const key = normalizeSkillKey(slug);
        if (seen.has(key)) return;
        seen.add(key);

        const { rank, downloads } = parseRankAndDownloads($(el), extracted.length + 1);

        extracted.push({
            rank,
            name: slug.name,
            owner: slug.owner,
            repo: slug.repo,
            downloads,
            url: getSkillExternalUrl(slug),
        });
    });

    return extracted.sort((a, b) => a.rank - b.rank);
}

export function parseTotalSkillsCount(html: string): string | null {
    if (!html || !html.trim()) return null;

    const $ = cheerio.load(html);
    let totalSkills: string | null = null;

    $('a').each((_, el) => {
        if (totalSkills) return;
        const text = $(el).text();
        const match = text.match(/All Time \(([\d,]+)\)/);
        if (match?.[1]) {
            totalSkills = match[1];
        }
    });

    return totalSkills;
}

export function parseSkillDetailFromHtml(html: string, slug: SkillSlug): SkillDetail {
    const $ = cheerio.load(html);

    let description = $('meta[name="description"]').attr('content')?.trim() || '';
    if (!description) {
        description = $('main p').first().text().trim() || 'No description available.';
    }

    return {
        name: slug.name,
        owner: slug.owner,
        repo: slug.repo,
        url: getSkillExternalUrl(slug),
        description,
        installCommand: getSkillInstallCommand(slug),
    };
}

// Helper to parse download count strings like "106.9K" to numbers
export function parseDownloads(str: string): number {
    if (!str || str === '?') return 0;
    const cleaned = str.trim().toUpperCase().replace(/\+/g, '').replace(/,/g, '');
    const match = cleaned.match(/^([\d.]+)([KMB])?$/);
    if (!match) return Number.parseInt(cleaned, 10) || 0;

    const num = Number.parseFloat(match[1]);
    const suffix = match[2];

    switch (suffix) {
        case 'K': return num * 1000;
        case 'M': return num * 1000000;
        case 'B': return num * 1000000000;
        default: return num;
    }
}

export function findSkillBySlug(
    skills: readonly Skill[],
    input: string | readonly string[] | SkillSlug
): Skill | undefined {
    const slug: SkillSlug | null =
        typeof input === 'string'
            ? parseSkillSlug(input)
            : Array.isArray(input)
                ? parseSkillSlug(input)
                : (input as SkillSlug);
    if (!slug) return undefined;

    const targetKey = normalizeSkillKey(slug);
    return skills.find((skill) => normalizeSkillKey(skill) === targetKey);
}

export function computeTopSkillsForChart(
    skills: readonly Skill[],
    limit: number = 8
): ChartSkill[] {
    return skills
        .map((skill) => ({
            name: skill.name,
            downloads: parseDownloads(skill.downloads),
            downloadsFormatted: skill.downloads,
            url: skill.url,
        }))
        .sort((a, b) => b.downloads - a.downloads)
        .slice(0, limit);
}

export function computeOwnerDistribution(
    skills: readonly Skill[],
    limit: number = 6
): OwnerDistribution[] {
    const total = skills.length;
    if (total === 0) return [];

    const ownerCounts = new Map<string, number>();
    for (const skill of skills) {
        ownerCounts.set(skill.owner, (ownerCounts.get(skill.owner) || 0) + 1);
    }

    return Array.from(ownerCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, limit)
        .map(([owner, count]) => ({
            owner,
            count,
            percentage: Math.round((count / total) * 100),
        }));
}

export function computeSkillsMetrics(params: {
    homeHtml?: string | null;
    allSkills: readonly Skill[];
    trendingSkills: readonly Skill[];
    hotSkills: readonly Skill[];
}): SkillsMetrics {
    const parsedTotal = params.homeHtml
        ? parseTotalSkillsCount(params.homeHtml)
        : null;
    const totalSkills =
        parsedTotal ||
        (params.allSkills.length > 0 ? FALLBACK_TOTAL_SKILLS : '0');

    const topTrending = params.trendingSkills[0];
    const topHot = params.hotSkills[0];

    return {
        totalSkills,
        trendingCount: params.trendingSkills.length.toString(),
        trendingSkillName: topTrending?.name || 'Unknown',
        hottestSkillName: topHot?.name || 'Unknown',
        hottestSkillPopularity: topHot?.downloads || '0%',
    };
}

function toSkillsList(records: readonly Skill[]): Skill[] {
    return records.map((record) => ({
        rank: record.rank,
        name: record.name,
        owner: record.owner,
        repo: record.repo,
        downloads: record.downloads,
        url: record.url,
        description: record.description,
    }));
}

async function fetchSkillListWithFallback(
    path: '' | '/trending' | '/hot',
    fallbackProvider: () => Skill[],
    options?: FetchHtmlOptions
): Promise<{ skills: Skill[]; html: string | null; source: DataSource }> {
    const html = await fetchHtml(`${SKILLS_BASE_URL}${path}`, options);
    if (html) {
        const parsed = parseSkillsFromHtml(html);
        if (parsed.length > 0) {
            return { skills: parsed, html, source: 'live' };
        }
    }

    return {
        skills: toSkillsList(fallbackProvider()),
        html: null,
        source: 'fallback',
    };
}

/**
 * Fetches `/`, `/trending`, and `/hot` once in parallel and derives all
 * homepage dashboard metrics, charts, and lists without redundant requests.
 */
export async function getDashboardData(options?: {
    topLimit?: number;
    ownerLimit?: number;
    fetchOptions?: FetchHtmlOptions;
}): Promise<DashboardData> {
    const topLimit = options?.topLimit ?? 8;
    const ownerLimit = options?.ownerLimit ?? 6;

    const [allResult, trendingResult, hotResult] = await Promise.all([
        fetchSkillListWithFallback('', getFallbackAllSkills, options?.fetchOptions),
        fetchSkillListWithFallback('/trending', getFallbackTrendingSkills, options?.fetchOptions),
        fetchSkillListWithFallback('/hot', getFallbackHotSkills, options?.fetchOptions),
    ]);

    const source: DataSource =
        allResult.source === 'live' &&
        trendingResult.source === 'live' &&
        hotResult.source === 'live'
            ? 'live'
            : 'fallback';

    const metrics = computeSkillsMetrics({
        homeHtml: allResult.html,
        allSkills: allResult.skills,
        trendingSkills: trendingResult.skills,
        hotSkills: hotResult.skills,
    });

    return {
        metrics,
        topSkills: computeTopSkillsForChart(allResult.skills, topLimit),
        ownerDist: computeOwnerDistribution(allResult.skills, ownerLimit),
        allSkills: allResult.skills,
        trendingSkills: trendingResult.skills,
        hotSkills: hotResult.skills,
        source,
    };
}

export async function getSkillsMetrics(options?: FetchHtmlOptions): Promise<SkillsMetrics> {
    const [allResult, trendingResult, hotResult] = await Promise.all([
        fetchSkillListWithFallback('', getFallbackAllSkills, options),
        fetchSkillListWithFallback('/trending', getFallbackTrendingSkills, options),
        fetchSkillListWithFallback('/hot', getFallbackHotSkills, options),
    ]);

    return computeSkillsMetrics({
        homeHtml: allResult.html,
        allSkills: allResult.skills,
        trendingSkills: trendingResult.skills,
        hotSkills: hotResult.skills,
    });
}

export async function getAllSkills(options?: FetchHtmlOptions): Promise<Skill[]> {
    const result = await fetchSkillListWithFallback('', getFallbackAllSkills, options);
    return result.skills;
}

export async function getTrendingSkills(options?: FetchHtmlOptions): Promise<Skill[]> {
    const result = await fetchSkillListWithFallback('/trending', getFallbackTrendingSkills, options);
    return result.skills;
}

export async function getHotSkills(options?: FetchHtmlOptions): Promise<Skill[]> {
    const result = await fetchSkillListWithFallback('/hot', getFallbackHotSkills, options);
    return result.skills;
}

export async function getSkillDetail(
    owner: string,
    repo: string,
    name: string,
    options?: FetchHtmlOptions
): Promise<SkillDetail | null> {
    const slug = parseSkillSlug([owner, repo, name]);
    if (!slug) return null;

    const url = getSkillExternalUrl(slug);
    const html = await fetchHtml(url, options);
    if (html) {
        return parseSkillDetailFromHtml(html, slug);
    }

    const fallbackMatch = findSkillBySlug(getFallbackAllSkills(), slug);
    return {
        name: slug.name,
        owner: slug.owner,
        repo: slug.repo,
        url,
        description:
            fallbackMatch?.description ||
            'Skill details are temporarily unavailable while offline from skills.sh.',
        installCommand: getSkillInstallCommand(slug),
    };
}

export async function getTopSkillsForChart(
    limit: number = 8,
    options?: FetchHtmlOptions
): Promise<ChartSkill[]> {
    const skills = await getAllSkills(options);
    return computeTopSkillsForChart(skills, limit);
}

export async function getOwnerDistribution(
    limit: number = 6,
    options?: FetchHtmlOptions
): Promise<OwnerDistribution[]> {
    const skills = await getAllSkills(options);
    return computeOwnerDistribution(skills, limit);
}

export const __test = {
    normalizeSkillUrl,
    isSkillUrl,
    parseSkillParts,
    parseSkillSlug,
    formatSkillSlug,
    normalizeSkillKey,
    getSkillHref,
    getSkillExternalUrl,
    getSkillInstallCommand,
    parseRankAndDownloads,
    parseDownloads,
    selectSkillAnchors,
    parseSkillsFromHtml,
    dedupeSkills,
    parseTotalSkillsCount,
    parseSkillDetailFromHtml,
    findSkillBySlug,
    computeTopSkillsForChart,
    computeOwnerDistribution,
    computeSkillsMetrics,
    fetchHtml,
};
