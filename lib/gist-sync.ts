import {
    formatSkillSlug,
    getSkillExternalUrl,
    getSkillInstallCommand,
    normalizeSkillKey,
    parseSkillSlug,
    type SkillSlug,
} from './skill-slug';
import type {
    CustomSkill,
    FavoriteSkill,
    InstallStatus,
    ParseWorkspaceBackupResult,
    SkillPersonalMeta,
    SkillStack,
    StackCatalogItem,
    StackCustomItem,
    StackSkillItem,
    WorkspaceBackupPayload,
    WorkspaceState,
} from './workspace-store';

export const WORKSPACE_SCHEMA_VERSION = 1 as const;
export const GIST_FILENAME = 'skills-dashboard-workspace.json';
export const GIST_DESCRIPTION = 'Skills Dashboard Workspace Sync';

const VALID_INSTALL_STATUSES = new Set<InstallStatus>([
    'not_installed',
    'installed',
    'pinned',
]);

function isPlainRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asNonEmptyString(value: unknown): string | null {
    return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;
}

function normalizeTags(tags?: readonly string[]): string[] {
    if (!tags) return [];
    const seen = new Set<string>();
    const result: string[] = [];
    for (const raw of tags) {
        const cleaned = raw.trim();
        if (!cleaned) continue;
        const lower = cleaned.toLowerCase();
        if (seen.has(lower)) continue;
        seen.add(lower);
        result.push(cleaned);
    }
    return result;
}

function resolveKey(rawKey: string): string {
    const parsed = parseSkillSlug(rawKey);
    return parsed ? normalizeSkillKey(parsed) : rawKey.trim().toLowerCase();
}

export function serializeWorkspaceJson(
    state: WorkspaceState,
    exportedAt = new Date().toISOString()
): string {
    const payload: WorkspaceBackupPayload = {
        version: WORKSPACE_SCHEMA_VERSION,
        updatedAt: state.updatedAt || exportedAt,
        exportedAt,
        favorites: state.favorites,
        customSkills: state.customSkills,
        stacks: state.stacks,
        skillMeta: state.skillMeta,
    };
    return JSON.stringify(payload, null, 2);
}

export function parseWorkspaceJson(rawJson: string): ParseWorkspaceBackupResult {
    if (typeof rawJson !== 'string' || !rawJson.trim()) {
        return { ok: false, error: 'Workspace JSON is empty.' };
    }

    let parsed: unknown;
    try {
        parsed = JSON.parse(rawJson);
    } catch (err) {
        const message = err instanceof Error ? err.message : 'Invalid JSON syntax';
        return { ok: false, error: `Malformed JSON: ${message}` };
    }

    if (!isPlainRecord(parsed)) {
        return { ok: false, error: 'Invalid workspace format: root value must be an object.' };
    }

    if (parsed.version !== WORKSPACE_SCHEMA_VERSION) {
        return {
            ok: false,
            error: `Unsupported workspace schema version "${String(parsed.version)}".`,
        };
    }

    if (!isPlainRecord(parsed.favorites)) {
        return { ok: false, error: 'Invalid workspace format: "favorites" must be an object map.' };
    }
    if (!Array.isArray(parsed.customSkills)) {
        return { ok: false, error: 'Invalid workspace format: "customSkills" must be an array.' };
    }
    if (!Array.isArray(parsed.stacks)) {
        return { ok: false, error: 'Invalid workspace format: "stacks" must be an array.' };
    }
    if (!isPlainRecord(parsed.skillMeta)) {
        return { ok: false, error: 'Invalid workspace format: "skillMeta" must be an object map.' };
    }

    const now = new Date().toISOString();
    const updatedAt = asNonEmptyString(parsed.updatedAt) ?? now;

    const favorites: Record<string, FavoriteSkill> = {};
    for (const [rawKey, rawVal] of Object.entries(parsed.favorites)) {
        if (!isPlainRecord(rawVal)) {
            return { ok: false, error: `Invalid favorite entry for "${rawKey}".` };
        }
        const owner = asNonEmptyString(rawVal.owner);
        const repo = asNonEmptyString(rawVal.repo);
        const name = asNonEmptyString(rawVal.name);
        if (!owner || !repo || !name) {
            return { ok: false, error: `Invalid favorite entry for "${rawKey}": missing fields.` };
        }
        const slugObj: SkillSlug = { owner, repo, name };
        const key = normalizeSkillKey(slugObj);
        favorites[key] = {
            key,
            slug: formatSkillSlug(slugObj),
            owner,
            repo,
            name,
            downloads: typeof rawVal.downloads === 'string' ? rawVal.downloads : undefined,
            rank: typeof rawVal.rank === 'number' && Number.isFinite(rawVal.rank) ? rawVal.rank : undefined,
            url: typeof rawVal.url === 'string' && rawVal.url.trim() ? rawVal.url.trim() : getSkillExternalUrl(slugObj),
            description: typeof rawVal.description === 'string' ? rawVal.description : undefined,
            addedAt: asNonEmptyString(rawVal.addedAt) ?? now,
        };
    }

    const customSkills: CustomSkill[] = [];
    const seenCustomIds = new Set<string>();
    for (let i = 0; i < parsed.customSkills.length; i += 1) {
        const entry = parsed.customSkills[i];
        if (!isPlainRecord(entry)) {
            return { ok: false, error: `Invalid customSkills[${i}]: expected an object.` };
        }
        const id = asNonEmptyString(entry.id);
        const name = asNonEmptyString(entry.name);
        const owner = asNonEmptyString(entry.owner);
        const repo = asNonEmptyString(entry.repo);
        if (!id || !name || !owner || !repo) {
            return { ok: false, error: `Invalid customSkills[${i}]: id, name, owner, and repo are required.` };
        }
        if (seenCustomIds.has(id)) continue;
        seenCustomIds.add(id);

        const tags = Array.isArray(entry.tags)
            ? normalizeTags(entry.tags.filter((t): t is string => typeof t === 'string'))
            : [];

        customSkills.push({
            id,
            name,
            owner,
            repo,
            sourceUrl: asNonEmptyString(entry.sourceUrl) ?? undefined,
            installCommand:
                asNonEmptyString(entry.installCommand) ?? `npx skills add ${owner}/${repo}/${name}`,
            category: asNonEmptyString(entry.category) ?? 'ai',
            tags,
            description: typeof entry.description === 'string' ? entry.description : '',
            createdAt: asNonEmptyString(entry.createdAt) ?? now,
            updatedAt: asNonEmptyString(entry.updatedAt) ?? now,
        });
    }

    const stacks: SkillStack[] = [];
    const seenStackIds = new Set<string>();
    for (let i = 0; i < parsed.stacks.length; i += 1) {
        const entry = parsed.stacks[i];
        if (!isPlainRecord(entry)) {
            return { ok: false, error: `Invalid stacks[${i}]: expected an object.` };
        }
        const id = asNonEmptyString(entry.id);
        const name = asNonEmptyString(entry.name);
        if (!id || !name || !Array.isArray(entry.items)) {
            return { ok: false, error: `Invalid stacks[${i}]: id, name, and items are required.` };
        }
        if (seenStackIds.has(id)) continue;
        seenStackIds.add(id);

        const items: StackSkillItem[] = [];
        for (let j = 0; j < entry.items.length; j += 1) {
            const rawItem = entry.items[j];
            if (!isPlainRecord(rawItem)) {
                return { ok: false, error: `Invalid stacks[${i}].items[${j}]: expected an object.` };
            }
            if (rawItem.kind === 'custom') {
                const customSkillId = asNonEmptyString(rawItem.customSkillId);
                if (!customSkillId) {
                    return { ok: false, error: `Invalid stacks[${i}].items[${j}]: customSkillId required.` };
                }
                const nextItem: StackCustomItem = { kind: 'custom', customSkillId };
                if (!items.some((existing) => isSameStackItem(existing, nextItem))) {
                    items.push(nextItem);
                }
            } else if (rawItem.kind === 'catalog') {
                const owner = asNonEmptyString(rawItem.owner);
                const repo = asNonEmptyString(rawItem.repo);
                const itemName = asNonEmptyString(rawItem.name);
                if (!owner || !repo || !itemName) {
                    return { ok: false, error: `Invalid stacks[${i}].items[${j}]: catalog fields required.` };
                }
                const slugObj: SkillSlug = { owner, repo, name: itemName };
                const nextItem: StackCatalogItem = {
                    kind: 'catalog',
                    key: normalizeSkillKey(slugObj),
                    slug: formatSkillSlug(slugObj),
                    owner,
                    repo,
                    name: itemName,
                    installCommand:
                        asNonEmptyString(rawItem.installCommand) ?? getSkillInstallCommand(slugObj),
                };
                if (!items.some((existing) => isSameStackItem(existing, nextItem))) {
                    items.push(nextItem);
                }
            } else {
                return { ok: false, error: `Invalid stacks[${i}].items[${j}]: unknown kind.` };
            }
        }

        stacks.push({
            id,
            name,
            description: typeof entry.description === 'string' ? entry.description : '',
            items,
            createdAt: asNonEmptyString(entry.createdAt) ?? now,
            updatedAt: asNonEmptyString(entry.updatedAt) ?? now,
        });
    }

    const skillMeta: Record<string, SkillPersonalMeta> = {};
    for (const [rawKey, rawVal] of Object.entries(parsed.skillMeta)) {
        if (!isPlainRecord(rawVal)) {
            return { ok: false, error: `Invalid skillMeta entry for "${rawKey}".` };
        }
        const status = rawVal.status;
        if (typeof status !== 'string' || !VALID_INSTALL_STATUSES.has(status as InstallStatus)) {
            return { ok: false, error: `Invalid skillMeta["${rawKey}"].status.` };
        }
        const note = typeof rawVal.note === 'string' ? rawVal.note : '';
        const key = resolveKey(rawKey);
        if (!key) continue;
        if (status === 'not_installed' && !note.trim()) continue;
        skillMeta[key] = {
            status: status as InstallStatus,
            note,
            updatedAt: asNonEmptyString(rawVal.updatedAt) ?? now,
        };
    }

    return {
        ok: true,
        state: {
            version: WORKSPACE_SCHEMA_VERSION,
            updatedAt,
            favorites,
            customSkills,
            stacks,
            skillMeta,
        },
    };
}

const GITHUB_API_BASE = 'https://api.github.com';
const MAX_GIST_LIST_PAGES = 5;

export class GistSyncError extends Error {
    readonly status: number;

    constructor(message: string, status = 502) {
        super(message);
        this.name = 'GistSyncError';
        this.status = status;
    }
}

export interface GistSummary {
    id: string;
    htmlUrl: string;
    description: string;
    updatedAt: string;
    public: boolean;
}

export interface PullWorkspaceResult {
    found: boolean;
    gistId: string | null;
    gistUrl: string | null;
    updatedAt: string | null;
    state: WorkspaceState | null;
}

export interface PushWorkspaceResult {
    gistId: string;
    gistUrl: string;
    updatedAt: string;
    created: boolean;
}

// ============================================================================
// Pure Workspace Merge Logic (Newest-Wins + Deduplication)
// ============================================================================

function parseTimestamp(iso?: string): number {
    if (!iso) return Number.NEGATIVE_INFINITY;
    const ms = Date.parse(iso);
    return Number.isNaN(ms) ? Number.NEGATIVE_INFINITY : ms;
}

function compareIsoDesc(a?: string, b?: string): number {
    const ta = parseTimestamp(a);
    const tb = parseTimestamp(b);
    if (ta === tb) return 0;
    return tb > ta ? 1 : -1;
}

function pickLatestIso(a?: string, b?: string, fallback = new Date().toISOString()): string {
    const ta = parseTimestamp(a);
    const tb = parseTimestamp(b);
    if (ta === Number.NEGATIVE_INFINITY && tb === Number.NEGATIVE_INFINITY) {
        return fallback;
    }
    return ta >= tb ? (a as string) : (b as string);
}

function pickEarliestIso(a?: string, b?: string, fallback = new Date().toISOString()): string {
    const ta = parseTimestamp(a);
    const tb = parseTimestamp(b);
    if (ta === Number.NEGATIVE_INFINITY && tb === Number.NEGATIVE_INFINITY) {
        return fallback;
    }
    if (ta === Number.NEGATIVE_INFINITY) return b as string;
    if (tb === Number.NEGATIVE_INFINITY) return a as string;
    return ta <= tb ? (a as string) : (b as string);
}

function isSameStackItem(a: StackSkillItem, b: StackSkillItem): boolean {
    if (a.kind !== b.kind) return false;
    if (a.kind === 'custom' && b.kind === 'custom') {
        return a.customSkillId === b.customSkillId;
    }
    if (a.kind === 'catalog' && b.kind === 'catalog') {
        return a.key === b.key;
    }
    return false;
}

function mergeFavoriteEntry(local: FavoriteSkill, remote: FavoriteSkill): FavoriteSkill {
    const localTime = parseTimestamp(local.addedAt);
    const remoteTime = parseTimestamp(remote.addedAt);
    const primary = localTime >= remoteTime ? local : remote;
    const secondary = primary === local ? remote : local;

    return {
        ...primary,
        downloads: primary.downloads ?? secondary.downloads,
        rank: primary.rank ?? secondary.rank,
        url: primary.url || secondary.url,
        description: primary.description ?? secondary.description,
    };
}

function mergeStackEntries(local: SkillStack, remote: SkillStack, now: string): SkillStack {
    const localTime = parseTimestamp(local.updatedAt);
    const remoteTime = parseTimestamp(remote.updatedAt);
    const primary = localTime >= remoteTime ? local : remote;
    const secondary = primary === local ? remote : local;

    const mergedItems: StackSkillItem[] = [];
    for (const item of [...primary.items, ...secondary.items]) {
        if (!mergedItems.some((existing) => isSameStackItem(existing, item))) {
            mergedItems.push({ ...item });
        }
    }

    return {
        id: primary.id,
        name: primary.name || secondary.name,
        description: primary.description || secondary.description,
        items: mergedItems,
        createdAt: pickEarliestIso(local.createdAt, remote.createdAt, now),
        updatedAt: pickLatestIso(local.updatedAt, remote.updatedAt, now),
    };
}

function mergeSkillMetaEntry(
    local: SkillPersonalMeta,
    remote: SkillPersonalMeta
): SkillPersonalMeta {
    const localTime = parseTimestamp(local.updatedAt);
    const remoteTime = parseTimestamp(remote.updatedAt);

    if (localTime > remoteTime) {
        return { ...local };
    }
    if (remoteTime > localTime) {
        return { ...remote };
    }

    // Exact timestamp tie: prefer local, backfilling non-empty status/note from remote
    return {
        status: local.status !== 'not_installed' ? local.status : remote.status,
        note: local.note.trim() ? local.note : remote.note,
        updatedAt: local.updatedAt || remote.updatedAt,
    };
}

/**
 * Safely merges local and remote WorkspaceState:
 * - Favorites: union by canonical key, newest `addedAt` wins with metadata backfill.
 * - Custom Skills: deduplicated by `id`, newest `updatedAt` wins.
 * - Skill Stacks: deduplicated by `id`, stack items unioned without duplicates, newest metadata wins.
 * - Skill Meta (statuses & notes): union by key, newest `updatedAt` wins.
 */
export function mergeWorkspaceStates(
    local: WorkspaceState,
    remote: WorkspaceState,
    now = new Date().toISOString()
): WorkspaceState {
    // 1. Favorites
    const favorites: Record<string, FavoriteSkill> = {};
    const favoriteKeys = new Set([
        ...Object.keys(local.favorites),
        ...Object.keys(remote.favorites),
    ]);
    for (const key of favoriteKeys) {
        const l = local.favorites[key];
        const r = remote.favorites[key];
        if (l && r) {
            favorites[key] = mergeFavoriteEntry(l, r);
        } else if (l) {
            favorites[key] = { ...l };
        } else if (r) {
            favorites[key] = { ...r };
        }
    }

    // 2. Custom Skills
    const customById = new Map<string, CustomSkill>();
    for (const skill of local.customSkills) {
        customById.set(skill.id, { ...skill, tags: [...skill.tags] });
    }
    for (const remoteSkill of remote.customSkills) {
        const existing = customById.get(remoteSkill.id);
        if (!existing) {
            customById.set(remoteSkill.id, { ...remoteSkill, tags: [...remoteSkill.tags] });
        } else if (parseTimestamp(remoteSkill.updatedAt) > parseTimestamp(existing.updatedAt)) {
            customById.set(remoteSkill.id, { ...remoteSkill, tags: [...remoteSkill.tags] });
        }
    }
    const customSkills = Array.from(customById.values()).sort((a, b) => {
        const cmp = compareIsoDesc(a.updatedAt, b.updatedAt);
        return cmp !== 0 ? cmp : a.id.localeCompare(b.id);
    });

    // 3. Skill Stacks
    const stackById = new Map<string, SkillStack>();
    for (const stack of local.stacks) {
        stackById.set(stack.id, { ...stack, items: stack.items.map((item) => ({ ...item })) });
    }
    for (const remoteStack of remote.stacks) {
        const existing = stackById.get(remoteStack.id);
        if (!existing) {
            stackById.set(remoteStack.id, {
                ...remoteStack,
                items: remoteStack.items.map((item) => ({ ...item })),
            });
        } else {
            stackById.set(remoteStack.id, mergeStackEntries(existing, remoteStack, now));
        }
    }
    const stacks = Array.from(stackById.values()).sort((a, b) => {
        const cmp = compareIsoDesc(a.updatedAt, b.updatedAt);
        return cmp !== 0 ? cmp : a.id.localeCompare(b.id);
    });

    // 4. Skill Personal Meta (statuses & notes)
    const skillMeta: Record<string, SkillPersonalMeta> = {};
    const metaKeys = new Set([
        ...Object.keys(local.skillMeta),
        ...Object.keys(remote.skillMeta),
    ]);
    for (const key of metaKeys) {
        const l = local.skillMeta[key];
        const r = remote.skillMeta[key];
        if (l && r) {
            skillMeta[key] = mergeSkillMetaEntry(l, r);
        } else if (l) {
            skillMeta[key] = { ...l };
        } else if (r) {
            skillMeta[key] = { ...r };
        }
    }

    return {
        version: WORKSPACE_SCHEMA_VERSION,
        updatedAt: pickLatestIso(local.updatedAt, remote.updatedAt, now),
        favorites,
        customSkills,
        stacks,
        skillMeta,
    };
}

export function hasWorkspaceContent(state: WorkspaceState): boolean {
    return (
        Object.keys(state.favorites).length > 0 ||
        state.customSkills.length > 0 ||
        state.stacks.length > 0 ||
        Object.keys(state.skillMeta).length > 0
    );
}

export function getWorkspaceDataFingerprint(state: WorkspaceState): string {
    const sortedFavorites = Object.keys(state.favorites)
        .sort()
        .map((key) => [key, state.favorites[key]]);
    const sortedCustom = [...state.customSkills].sort((a, b) => a.id.localeCompare(b.id));
    const sortedStacks = [...state.stacks].sort((a, b) => a.id.localeCompare(b.id));
    const sortedMeta = Object.keys(state.skillMeta)
        .sort()
        .map((key) => [key, state.skillMeta[key]]);

    return JSON.stringify({
        favorites: sortedFavorites,
        customSkills: sortedCustom,
        stacks: sortedStacks,
        skillMeta: sortedMeta,
    });
}

export function areWorkspaceStatesEqual(a: WorkspaceState, b: WorkspaceState): boolean {
    return getWorkspaceDataFingerprint(a) === getWorkspaceDataFingerprint(b);
}

// ============================================================================
// GitHub Private Gist API Client
// ============================================================================

interface RawGistFile {
    filename?: string;
    content?: string;
    raw_url?: string;
    truncated?: boolean;
}

interface RawGistResponse {
    id: string;
    html_url: string;
    description: string | null;
    public: boolean;
    updated_at: string;
    files?: Record<string, RawGistFile>;
}

function buildGitHubHeaders(accessToken: string): Record<string, string> {
    return {
        Authorization: `Bearer ${accessToken}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'skills-dashboard',
    };
}

function mapGitHubErrorStatus(status: number, action: string): GistSyncError {
    if (status === 401) {
        return new GistSyncError('GitHub session expired or revoked. Please sign in again.', 401);
    }
    if (status === 403) {
        return new GistSyncError(
            'GitHub Gist permission denied or rate limit reached. Re-authenticate with gist scope.',
            403
        );
    }
    return new GistSyncError(`GitHub Gist ${action} failed (HTTP ${status}).`, 502);
}

export async function findWorkspaceGist(
    accessToken: string,
    fetchImpl: typeof fetch = fetch
): Promise<GistSummary | null> {
    let fallbackMatch: GistSummary | null = null;

    for (let page = 1; page <= MAX_GIST_LIST_PAGES; page += 1) {
        const res = await fetchImpl(
            `${GITHUB_API_BASE}/gists?per_page=100&page=${page}`,
            {
                headers: buildGitHubHeaders(accessToken),
                cache: 'no-store',
            }
        );

        if (!res.ok) {
            throw mapGitHubErrorStatus(res.status, 'list');
        }

        const gists = (await res.json()) as RawGistResponse[];
        if (!Array.isArray(gists) || gists.length === 0) {
            break;
        }

        for (const gist of gists) {
            // Strictly require private Gists (public === false)
            if (gist.public !== false) continue;
            if (!gist.files || !Object.prototype.hasOwnProperty.call(gist.files, GIST_FILENAME)) {
                continue;
            }

            const summary: GistSummary = {
                id: gist.id,
                htmlUrl: gist.html_url,
                description: gist.description ?? '',
                updatedAt: gist.updated_at,
                public: false,
            };

            if ((gist.description ?? '').trim() === GIST_DESCRIPTION) {
                return summary;
            }

            if (!fallbackMatch) {
                fallbackMatch = summary;
            }
        }

        if (gists.length < 100) {
            break;
        }
    }

    return fallbackMatch;
}

export async function pullWorkspaceFromGist(
    accessToken: string,
    fetchImpl: typeof fetch = fetch
): Promise<PullWorkspaceResult> {
    const foundGist = await findWorkspaceGist(accessToken, fetchImpl);
    if (!foundGist) {
        return {
            found: false,
            gistId: null,
            gistUrl: null,
            updatedAt: null,
            state: null,
        };
    }

    const detailRes = await fetchImpl(`${GITHUB_API_BASE}/gists/${encodeURIComponent(foundGist.id)}`, {
        headers: buildGitHubHeaders(accessToken),
        cache: 'no-store',
    });

    if (!detailRes.ok) {
        throw mapGitHubErrorStatus(detailRes.status, 'fetch');
    }

    const detail = (await detailRes.json()) as RawGistResponse;
    const file = detail.files?.[GIST_FILENAME];
    if (!file) {
        return {
            found: false,
            gistId: foundGist.id,
            gistUrl: detail.html_url || foundGist.htmlUrl,
            updatedAt: detail.updated_at || foundGist.updatedAt,
            state: null,
        };
    }

    let rawContent = file.content ?? '';
    if (file.truncated && file.raw_url) {
        const rawRes = await fetchImpl(file.raw_url, {
            headers: buildGitHubHeaders(accessToken),
            cache: 'no-store',
        });
        if (!rawRes.ok) {
            throw mapGitHubErrorStatus(rawRes.status, 'raw fetch');
        }
        rawContent = await rawRes.text();
    }

    const parsed = parseWorkspaceJson(rawContent);
    if (!parsed.ok) {
        throw new GistSyncError(
            `Cloud Gist "${GIST_FILENAME}" contains invalid workspace data: ${parsed.error}`,
            422
        );
    }

    return {
        found: true,
        gistId: detail.id,
        gistUrl: detail.html_url,
        updatedAt: detail.updated_at,
        state: parsed.state,
    };
}

export async function pushWorkspaceToGist(
    accessToken: string,
    state: WorkspaceState,
    existingGistId?: string | null,
    fetchImpl: typeof fetch = fetch
): Promise<PushWorkspaceResult> {
    const content = serializeWorkspaceJson(state);
    let targetGistId = existingGistId?.trim() || null;

    if (!targetGistId) {
        const existing = await findWorkspaceGist(accessToken, fetchImpl);
        targetGistId = existing?.id ?? null;
    }

    if (targetGistId) {
        const patchRes = await fetchImpl(
            `${GITHUB_API_BASE}/gists/${encodeURIComponent(targetGistId)}`,
            {
                method: 'PATCH',
                headers: {
                    ...buildGitHubHeaders(accessToken),
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    description: GIST_DESCRIPTION,
                    files: {
                        [GIST_FILENAME]: { content },
                    },
                }),
            }
        );

        if (patchRes.ok) {
            const updated = (await patchRes.json()) as RawGistResponse;
            return {
                gistId: updated.id,
                gistUrl: updated.html_url,
                updatedAt: updated.updated_at,
                created: false,
            };
        }

        // If the Gist was deleted externally, fall through and create a new private Gist
        if (patchRes.status !== 404) {
            throw mapGitHubErrorStatus(patchRes.status, 'update');
        }
    }

    const createRes = await fetchImpl(`${GITHUB_API_BASE}/gists`, {
        method: 'POST',
        headers: {
            ...buildGitHubHeaders(accessToken),
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            description: GIST_DESCRIPTION,
            public: false,
            files: {
                [GIST_FILENAME]: { content },
            },
        }),
    });

    if (!createRes.ok) {
        throw mapGitHubErrorStatus(createRes.status, 'create');
    }

    const created = (await createRes.json()) as RawGistResponse;
    return {
        gistId: created.id,
        gistUrl: created.html_url,
        updatedAt: created.updated_at,
        created: true,
    };
}
