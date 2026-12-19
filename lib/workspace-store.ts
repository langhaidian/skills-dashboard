import { useSyncExternalStore } from 'react';
import {
    formatSkillSlug,
    getSkillExternalUrl,
    getSkillInstallCommand,
    normalizeSkillKey,
    parseSkillSlug,
    type SkillSlug,
} from './skill-slug';

export const WORKSPACE_SCHEMA_VERSION = 1 as const;
export const WORKSPACE_STORAGE_KEY = 'skills-dashboard:workspace:v1';

export type InstallStatus = 'not_installed' | 'installed' | 'pinned';

export interface FavoriteSkill {
    key: string;
    slug: string;
    owner: string;
    repo: string;
    name: string;
    downloads?: string;
    rank?: number;
    url?: string;
    description?: string;
    addedAt: string;
}

export interface CustomSkill {
    id: string;
    name: string;
    owner: string;
    repo: string;
    sourceUrl?: string;
    installCommand: string;
    category: string;
    tags: string[];
    description: string;
    createdAt: string;
    updatedAt: string;
}

export interface StackCatalogItem {
    kind: 'catalog';
    key: string;
    slug: string;
    owner: string;
    repo: string;
    name: string;
    installCommand?: string;
}

export interface StackCustomItem {
    kind: 'custom';
    customSkillId: string;
}

export type StackSkillItem = StackCatalogItem | StackCustomItem;

export interface SkillStack {
    id: string;
    name: string;
    description: string;
    items: StackSkillItem[];
    createdAt: string;
    updatedAt: string;
}

export interface SkillPersonalMeta {
    status: InstallStatus;
    note: string;
    updatedAt: string;
}

export interface WorkspaceState {
    version: typeof WORKSPACE_SCHEMA_VERSION;
    updatedAt: string;
    favorites: Record<string, FavoriteSkill>;
    customSkills: CustomSkill[];
    stacks: SkillStack[];
    skillMeta: Record<string, SkillPersonalMeta>;
}

export interface WorkspaceBackupPayload extends WorkspaceState {
    exportedAt: string;
}

export type ParseWorkspaceBackupResult =
    | { ok: true; state: WorkspaceState }
    | { ok: false; error: string };

export interface FavoriteSkillInput {
    owner: string;
    repo: string;
    name: string;
    downloads?: string;
    rank?: number;
    url?: string;
    description?: string;
}

export interface CustomSkillInput {
    name: string;
    owner: string;
    repo: string;
    sourceUrl?: string;
    installCommand?: string;
    category?: string;
    tags?: string[];
    description?: string;
}

export interface SkillStackInput {
    name: string;
    description?: string;
    items?: StackSkillItem[];
}

export type BatchCommandFormat = 'chained' | 'multiline';

const VALID_INSTALL_STATUSES = new Set<InstallStatus>([
    'not_installed',
    'installed',
    'pinned',
]);

const DEFAULT_EPOCH = '1970-01-01T00:00:00.000Z';

export const EMPTY_WORKSPACE_STATE: WorkspaceState = Object.freeze({
    version: WORKSPACE_SCHEMA_VERSION,
    updatedAt: DEFAULT_EPOCH,
    favorites: Object.freeze({}),
    customSkills: Object.freeze([]) as unknown as CustomSkill[],
    stacks: Object.freeze([]) as unknown as SkillStack[],
    skillMeta: Object.freeze({}),
});

export function createEmptyWorkspaceState(now = new Date().toISOString()): WorkspaceState {
    return {
        version: WORKSPACE_SCHEMA_VERSION,
        updatedAt: now,
        favorites: {},
        customSkills: [],
        stacks: [],
        skillMeta: {},
    };
}

function generateId(prefix: string): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return `${prefix}_${crypto.randomUUID()}`;
    }
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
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

export function resolveSkillKey(slugOrKey: string | SkillSlug): string {
    if (typeof slugOrKey !== 'string') {
        return normalizeSkillKey(slugOrKey);
    }
    const parsed = parseSkillSlug(slugOrKey);
    if (parsed) {
        return normalizeSkillKey(parsed);
    }
    return slugOrKey.trim().toLowerCase();
}

export function getDefaultCustomInstallCommand(input: {
    owner: string;
    repo: string;
    name: string;
}): string {
    const owner = input.owner.trim() || 'local';
    const repo = input.repo.trim() || 'skills';
    const name = input.name.trim() || 'skill';
    return `npx skills add ${owner}/${repo}/${name}`;
}

export function getSkillPersonalMeta(
    state: WorkspaceState,
    slugOrKey: string | SkillSlug
): SkillPersonalMeta {
    const key = resolveSkillKey(slugOrKey);
    return (
        state.skillMeta[key] ?? {
            status: 'not_installed',
            note: '',
            updatedAt: '',
        }
    );
}

// ============================================================================
// Pure State Transitions
// ============================================================================

export function toggleFavoriteInState(
    state: WorkspaceState,
    skill: FavoriteSkillInput,
    now = new Date().toISOString()
): WorkspaceState {
    const owner = skill.owner.trim();
    const repo = skill.repo.trim();
    const name = skill.name.trim();
    if (!owner || !repo || !name) return state;

    const slugObj: SkillSlug = { owner, repo, name };
    const key = normalizeSkillKey(slugObj);
    const nextFavorites = { ...state.favorites };

    if (nextFavorites[key]) {
        delete nextFavorites[key];
    } else {
        nextFavorites[key] = {
            key,
            slug: formatSkillSlug(slugObj),
            owner,
            repo,
            name,
            downloads: skill.downloads,
            rank: typeof skill.rank === 'number' ? skill.rank : undefined,
            url: skill.url || getSkillExternalUrl(slugObj),
            description: skill.description,
            addedAt: now,
        };
    }

    return {
        ...state,
        updatedAt: now,
        favorites: nextFavorites,
    };
}

export function createCustomSkillInState(
    state: WorkspaceState,
    input: CustomSkillInput,
    now = new Date().toISOString(),
    id = generateId('custom')
): { state: WorkspaceState; skill: CustomSkill } {
    const name = input.name.trim();
    const owner = input.owner.trim() || 'local';
    const repo = input.repo.trim() || 'custom-skills';
    const installCommand =
        input.installCommand?.trim() || getDefaultCustomInstallCommand({ owner, repo, name });

    const skill: CustomSkill = {
        id,
        name,
        owner,
        repo,
        sourceUrl: input.sourceUrl?.trim() || undefined,
        installCommand,
        category: input.category?.trim() || 'ai',
        tags: normalizeTags(input.tags),
        description: input.description?.trim() || '',
        createdAt: now,
        updatedAt: now,
    };

    return {
        skill,
        state: {
            ...state,
            updatedAt: now,
            customSkills: [skill, ...state.customSkills],
        },
    };
}

export function updateCustomSkillInState(
    state: WorkspaceState,
    id: string,
    patch: Partial<CustomSkillInput>,
    now = new Date().toISOString()
): WorkspaceState {
    let changed = false;
    const nextSkills = state.customSkills.map((existing) => {
        if (existing.id !== id) return existing;
        changed = true;
        const name = patch.name !== undefined ? patch.name.trim() : existing.name;
        const owner = patch.owner !== undefined ? patch.owner.trim() || 'local' : existing.owner;
        const repo = patch.repo !== undefined ? patch.repo.trim() || 'custom-skills' : existing.repo;
        const installCommand =
            patch.installCommand !== undefined
                ? patch.installCommand.trim() || getDefaultCustomInstallCommand({ owner, repo, name })
                : existing.installCommand;

        return {
            ...existing,
            name,
            owner,
            repo,
            sourceUrl:
                patch.sourceUrl !== undefined
                    ? patch.sourceUrl.trim() || undefined
                    : existing.sourceUrl,
            installCommand,
            category:
                patch.category !== undefined
                    ? patch.category.trim() || existing.category
                    : existing.category,
            tags: patch.tags !== undefined ? normalizeTags(patch.tags) : existing.tags,
            description:
                patch.description !== undefined ? patch.description.trim() : existing.description,
            updatedAt: now,
        };
    });

    if (!changed) return state;

    return {
        ...state,
        updatedAt: now,
        customSkills: nextSkills,
    };
}

export function deleteCustomSkillInState(
    state: WorkspaceState,
    id: string,
    now = new Date().toISOString()
): WorkspaceState {
    const nextSkills = state.customSkills.filter((skill) => skill.id !== id);
    if (nextSkills.length === state.customSkills.length) return state;

    const nextStacks = state.stacks.map((stack) => {
        const filteredItems = stack.items.filter(
            (item) => !(item.kind === 'custom' && item.customSkillId === id)
        );
        if (filteredItems.length === stack.items.length) return stack;
        return {
            ...stack,
            items: filteredItems,
            updatedAt: now,
        };
    });

    return {
        ...state,
        updatedAt: now,
        customSkills: nextSkills,
        stacks: nextStacks,
    };
}

export function createStackInState(
    state: WorkspaceState,
    input: SkillStackInput,
    now = new Date().toISOString(),
    id = generateId('stack')
): { state: WorkspaceState; stack: SkillStack } {
    const stack: SkillStack = {
        id,
        name: input.name.trim(),
        description: input.description?.trim() || '',
        items: input.items ? [...input.items] : [],
        createdAt: now,
        updatedAt: now,
    };

    return {
        stack,
        state: {
            ...state,
            updatedAt: now,
            stacks: [stack, ...state.stacks],
        },
    };
}

export function updateStackInState(
    state: WorkspaceState,
    id: string,
    patch: { name?: string; description?: string },
    now = new Date().toISOString()
): WorkspaceState {
    let changed = false;
    const nextStacks = state.stacks.map((stack) => {
        if (stack.id !== id) return stack;
        changed = true;
        return {
            ...stack,
            name: patch.name !== undefined ? patch.name.trim() || stack.name : stack.name,
            description:
                patch.description !== undefined ? patch.description.trim() : stack.description,
            updatedAt: now,
        };
    });

    if (!changed) return state;

    return {
        ...state,
        updatedAt: now,
        stacks: nextStacks,
    };
}

export function deleteStackInState(
    state: WorkspaceState,
    id: string,
    now = new Date().toISOString()
): WorkspaceState {
    const nextStacks = state.stacks.filter((stack) => stack.id !== id);
    if (nextStacks.length === state.stacks.length) return state;
    return {
        ...state,
        updatedAt: now,
        stacks: nextStacks,
    };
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

export function createCatalogStackItem(skill: {
    owner: string;
    repo: string;
    name: string;
    installCommand?: string;
}): StackCatalogItem {
    const slugObj: SkillSlug = {
        owner: skill.owner.trim(),
        repo: skill.repo.trim(),
        name: skill.name.trim(),
    };
    return {
        kind: 'catalog',
        key: normalizeSkillKey(slugObj),
        slug: formatSkillSlug(slugObj),
        owner: slugObj.owner,
        repo: slugObj.repo,
        name: slugObj.name,
        installCommand: skill.installCommand?.trim() || getSkillInstallCommand(slugObj),
    };
}

export function addSkillToStackInState(
    state: WorkspaceState,
    stackId: string,
    item: StackSkillItem,
    now = new Date().toISOString()
): WorkspaceState {
    let changed = false;
    const nextStacks = state.stacks.map((stack) => {
        if (stack.id !== stackId) return stack;
        if (stack.items.some((existing) => isSameStackItem(existing, item))) {
            return stack;
        }
        changed = true;
        return {
            ...stack,
            items: [...stack.items, item],
            updatedAt: now,
        };
    });

    if (!changed) return state;

    return {
        ...state,
        updatedAt: now,
        stacks: nextStacks,
    };
}

export function removeSkillFromStackInState(
    state: WorkspaceState,
    stackId: string,
    item: StackSkillItem,
    now = new Date().toISOString()
): WorkspaceState {
    let changed = false;
    const nextStacks = state.stacks.map((stack) => {
        if (stack.id !== stackId) return stack;
        const filtered = stack.items.filter((existing) => !isSameStackItem(existing, item));
        if (filtered.length === stack.items.length) return stack;
        changed = true;
        return {
            ...stack,
            items: filtered,
            updatedAt: now,
        };
    });

    if (!changed) return state;

    return {
        ...state,
        updatedAt: now,
        stacks: nextStacks,
    };
}

export function setSkillInstallStatusInState(
    state: WorkspaceState,
    slugOrKey: string | SkillSlug,
    status: InstallStatus,
    now = new Date().toISOString()
): WorkspaceState {
    if (!VALID_INSTALL_STATUSES.has(status)) return state;
    const key = resolveSkillKey(slugOrKey);
    if (!key) return state;

    const existing = state.skillMeta[key];
    const note = existing?.note ?? '';
    const nextMeta = { ...state.skillMeta };

    if (status === 'not_installed' && !note.trim()) {
        if (!existing) return state;
        delete nextMeta[key];
    } else {
        nextMeta[key] = {
            status,
            note,
            updatedAt: now,
        };
    }

    return {
        ...state,
        updatedAt: now,
        skillMeta: nextMeta,
    };
}

export function setSkillNoteInState(
    state: WorkspaceState,
    slugOrKey: string | SkillSlug,
    note: string,
    now = new Date().toISOString()
): WorkspaceState {
    const key = resolveSkillKey(slugOrKey);
    if (!key) return state;

    const existing = state.skillMeta[key];
    const status = existing?.status ?? 'not_installed';
    const nextMeta = { ...state.skillMeta };

    if (status === 'not_installed' && !note.trim()) {
        if (!existing) return state;
        delete nextMeta[key];
    } else {
        nextMeta[key] = {
            status,
            note,
            updatedAt: now,
        };
    }

    return {
        ...state,
        updatedAt: now,
        skillMeta: nextMeta,
    };
}

export function generateStackInstallCommand(
    stack: SkillStack,
    customSkills: readonly CustomSkill[],
    format: BatchCommandFormat = 'chained'
): string {
    const customById = new Map(customSkills.map((skill) => [skill.id, skill]));
    const commands: string[] = [];
    const seen = new Set<string>();

    for (const item of stack.items) {
        let cmd = '';
        if (item.kind === 'catalog') {
            cmd =
                item.installCommand?.trim() ||
                getSkillInstallCommand({
                    owner: item.owner,
                    repo: item.repo,
                    name: item.name,
                });
        } else {
            const custom = customById.get(item.customSkillId);
            if (!custom) continue;
            cmd = custom.installCommand.trim();
        }

        if (!cmd || seen.has(cmd)) continue;
        seen.add(cmd);
        commands.push(cmd);
    }

    if (commands.length === 0) return '';
    if (format === 'multiline') {
        return commands.join('\n');
    }
    return commands.join(' && ');
}

// ============================================================================
// Export / Import Backup & Schema Validation
// ============================================================================

function isPlainRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asNonEmptyString(value: unknown): string | null {
    return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;
}

export function exportWorkspaceBackup(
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

export function parseWorkspaceBackup(rawJson: string): ParseWorkspaceBackupResult {
    if (typeof rawJson !== 'string' || !rawJson.trim()) {
        return { ok: false, error: 'Backup input is empty. Provide a valid JSON backup.' };
    }

    let parsed: unknown;
    try {
        parsed = JSON.parse(rawJson);
    } catch (err) {
        const message = err instanceof Error ? err.message : 'Invalid JSON syntax';
        return { ok: false, error: `Malformed JSON: ${message}` };
    }

    if (!isPlainRecord(parsed)) {
        return { ok: false, error: 'Invalid backup format: root value must be a JSON object.' };
    }

    if (parsed.version !== WORKSPACE_SCHEMA_VERSION) {
        return {
            ok: false,
            error: `Unsupported workspace schema version "${String(parsed.version)}". Expected version ${WORKSPACE_SCHEMA_VERSION}.`,
        };
    }

    if (!isPlainRecord(parsed.favorites)) {
        return { ok: false, error: 'Invalid backup format: "favorites" must be an object map.' };
    }

    if (!Array.isArray(parsed.customSkills)) {
        return { ok: false, error: 'Invalid backup format: "customSkills" must be an array.' };
    }

    if (!Array.isArray(parsed.stacks)) {
        return { ok: false, error: 'Invalid backup format: "stacks" must be an array.' };
    }

    if (!isPlainRecord(parsed.skillMeta)) {
        return { ok: false, error: 'Invalid backup format: "skillMeta" must be an object map.' };
    }

    const now = new Date().toISOString();
    const updatedAt = asNonEmptyString(parsed.updatedAt) ?? now;

    // Validate favorites
    const favorites: Record<string, FavoriteSkill> = {};
    for (const [rawKey, rawVal] of Object.entries(parsed.favorites)) {
        if (!isPlainRecord(rawVal)) {
            return {
                ok: false,
                error: `Invalid favorite entry for "${rawKey}": expected an object.`,
            };
        }
        const owner = asNonEmptyString(rawVal.owner);
        const repo = asNonEmptyString(rawVal.repo);
        const name = asNonEmptyString(rawVal.name);
        if (!owner || !repo || !name) {
            return {
                ok: false,
                error: `Invalid favorite entry for "${rawKey}": missing owner, repo, or name.`,
            };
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

    // Validate customSkills
    const customSkills: CustomSkill[] = [];
    const seenCustomIds = new Set<string>();
    for (let i = 0; i < parsed.customSkills.length; i += 1) {
        const entry = parsed.customSkills[i];
        if (!isPlainRecord(entry)) {
            return {
                ok: false,
                error: `Invalid customSkills[${i}]: expected an object.`,
            };
        }
        const id = asNonEmptyString(entry.id);
        const name = asNonEmptyString(entry.name);
        const owner = asNonEmptyString(entry.owner);
        const repo = asNonEmptyString(entry.repo);
        if (!id || !name || !owner || !repo) {
            return {
                ok: false,
                error: `Invalid customSkills[${i}]: id, name, owner, and repo are required.`,
            };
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
                asNonEmptyString(entry.installCommand) ??
                getDefaultCustomInstallCommand({ owner, repo, name }),
            category: asNonEmptyString(entry.category) ?? 'ai',
            tags,
            description: typeof entry.description === 'string' ? entry.description : '',
            createdAt: asNonEmptyString(entry.createdAt) ?? now,
            updatedAt: asNonEmptyString(entry.updatedAt) ?? now,
        });
    }

    // Validate stacks
    const stacks: SkillStack[] = [];
    const seenStackIds = new Set<string>();
    for (let i = 0; i < parsed.stacks.length; i += 1) {
        const entry = parsed.stacks[i];
        if (!isPlainRecord(entry)) {
            return {
                ok: false,
                error: `Invalid stacks[${i}]: expected an object.`,
            };
        }
        const id = asNonEmptyString(entry.id);
        const name = asNonEmptyString(entry.name);
        if (!id || !name || !Array.isArray(entry.items)) {
            return {
                ok: false,
                error: `Invalid stacks[${i}]: id, name, and items array are required.`,
            };
        }
        if (seenStackIds.has(id)) continue;
        seenStackIds.add(id);

        const items: StackSkillItem[] = [];
        for (let j = 0; j < entry.items.length; j += 1) {
            const rawItem = entry.items[j];
            if (!isPlainRecord(rawItem)) {
                return {
                    ok: false,
                    error: `Invalid stacks[${i}].items[${j}]: expected an object.`,
                };
            }
            if (rawItem.kind === 'custom') {
                const customSkillId = asNonEmptyString(rawItem.customSkillId);
                if (!customSkillId) {
                    return {
                        ok: false,
                        error: `Invalid stacks[${i}].items[${j}]: customSkillId is required.`,
                    };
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
                    return {
                        ok: false,
                        error: `Invalid stacks[${i}].items[${j}]: catalog item requires owner, repo, and name.`,
                    };
                }
                const nextItem = createCatalogStackItem({
                    owner,
                    repo,
                    name: itemName,
                    installCommand: asNonEmptyString(rawItem.installCommand) ?? undefined,
                });
                if (!items.some((existing) => isSameStackItem(existing, nextItem))) {
                    items.push(nextItem);
                }
            } else {
                return {
                    ok: false,
                    error: `Invalid stacks[${i}].items[${j}]: unknown kind "${String(rawItem.kind)}".`,
                };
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

    // Validate skillMeta
    const skillMeta: Record<string, SkillPersonalMeta> = {};
    for (const [rawKey, rawVal] of Object.entries(parsed.skillMeta)) {
        if (!isPlainRecord(rawVal)) {
            return {
                ok: false,
                error: `Invalid skillMeta entry for "${rawKey}": expected an object.`,
            };
        }
        const status = rawVal.status;
        if (typeof status !== 'string' || !VALID_INSTALL_STATUSES.has(status as InstallStatus)) {
            return {
                ok: false,
                error: `Invalid skillMeta["${rawKey}"].status: "${String(status)}".`,
            };
        }
        const note = typeof rawVal.note === 'string' ? rawVal.note : '';
        const key = resolveSkillKey(rawKey);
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

export function mergeOrReplaceWorkspaceState(
    current: WorkspaceState,
    incoming: WorkspaceState,
    mode: 'merge' | 'replace',
    now = new Date().toISOString()
): WorkspaceState {
    if (mode === 'replace') {
        return {
            version: WORKSPACE_SCHEMA_VERSION,
            updatedAt: now,
            favorites: { ...incoming.favorites },
            customSkills: incoming.customSkills.map((skill) => ({
                ...skill,
                tags: [...skill.tags],
            })),
            stacks: incoming.stacks.map((stack) => ({
                ...stack,
                items: [...stack.items],
            })),
            skillMeta: { ...incoming.skillMeta },
        };
    }

    // Merge favorites
    const favorites: Record<string, FavoriteSkill> = {
        ...current.favorites,
        ...incoming.favorites,
    };

    // Merge customSkills by id (incoming updates existing ids, new ids appended)
    const customMap = new Map<string, CustomSkill>();
    for (const skill of current.customSkills) {
        customMap.set(skill.id, skill);
    }
    for (const skill of incoming.customSkills) {
        customMap.set(skill.id, { ...skill, tags: [...skill.tags] });
    }
    const customSkills = Array.from(customMap.values());

    // Merge stacks by id (merge items without duplicates when same id)
    const stackMap = new Map<string, SkillStack>();
    for (const stack of current.stacks) {
        stackMap.set(stack.id, { ...stack, items: [...stack.items] });
    }
    for (const incomingStack of incoming.stacks) {
        const existing = stackMap.get(incomingStack.id);
        if (!existing) {
            stackMap.set(incomingStack.id, {
                ...incomingStack,
                items: [...incomingStack.items],
            });
        } else {
            const mergedItems = [...existing.items];
            for (const item of incomingStack.items) {
                if (!mergedItems.some((m) => isSameStackItem(m, item))) {
                    mergedItems.push(item);
                }
            }
            stackMap.set(incomingStack.id, {
                ...existing,
                name: incomingStack.name || existing.name,
                description: incomingStack.description || existing.description,
                items: mergedItems,
                updatedAt: now,
            });
        }
    }
    const stacks = Array.from(stackMap.values());

    // Merge skillMeta
    const skillMeta: Record<string, SkillPersonalMeta> = { ...current.skillMeta };
    for (const [key, meta] of Object.entries(incoming.skillMeta)) {
        const existing = skillMeta[key];
        if (!existing) {
            skillMeta[key] = { ...meta };
        } else {
            skillMeta[key] = {
                status: meta.status !== 'not_installed' ? meta.status : existing.status,
                note: meta.note.trim() ? meta.note : existing.note,
                updatedAt: now,
            };
        }
    }

    return {
        version: WORKSPACE_SCHEMA_VERSION,
        updatedAt: now,
        favorites,
        customSkills,
        stacks,
        skillMeta,
    };
}

// ============================================================================
// Client-Side localStorage Store & useSyncExternalStore Hook
// ============================================================================

const workspaceListeners = new Set<() => void>();

let cachedRawSnapshot: string | null | undefined = undefined;
let cachedParsedSnapshot: WorkspaceState = EMPTY_WORKSPACE_STATE;

function notifyWorkspaceListeners(): void {
    workspaceListeners.forEach((listener) => listener());
}

function readWorkspaceFromStorage(): WorkspaceState {
    if (typeof window === 'undefined') {
        return EMPTY_WORKSPACE_STATE;
    }
    try {
        const raw = window.localStorage.getItem(WORKSPACE_STORAGE_KEY);
        if (raw === cachedRawSnapshot) {
            return cachedParsedSnapshot;
        }
        cachedRawSnapshot = raw;
        if (!raw) {
            cachedParsedSnapshot = EMPTY_WORKSPACE_STATE;
            return cachedParsedSnapshot;
        }
        const parsed = parseWorkspaceBackup(raw);
        cachedParsedSnapshot = parsed.ok ? parsed.state : EMPTY_WORKSPACE_STATE;
        return cachedParsedSnapshot;
    } catch {
        return EMPTY_WORKSPACE_STATE;
    }
}

function writeWorkspaceToStorage(nextState: WorkspaceState): void {
    if (typeof window === 'undefined') return;
    try {
        const serialized = JSON.stringify(nextState);
        window.localStorage.setItem(WORKSPACE_STORAGE_KEY, serialized);
        cachedRawSnapshot = serialized;
        cachedParsedSnapshot = nextState;
    } catch {
        // Fallback to in-memory cache if storage is unavailable/full
        cachedParsedSnapshot = nextState;
    }
    notifyWorkspaceListeners();
}

export function subscribeWorkspace(listener: () => void): () => void {
    workspaceListeners.add(listener);
    if (typeof window === 'undefined') {
        return () => {
            workspaceListeners.delete(listener);
        };
    }

    const onStorage = (event: StorageEvent) => {
        if (event.key === WORKSPACE_STORAGE_KEY || event.key === null) {
            cachedRawSnapshot = undefined;
            listener();
        }
    };
    window.addEventListener('storage', onStorage);
    return () => {
        workspaceListeners.delete(listener);
        window.removeEventListener('storage', onStorage);
    };
}

export function getWorkspaceSnapshot(): WorkspaceState {
    return readWorkspaceFromStorage();
}

export function getServerWorkspaceSnapshot(): WorkspaceState {
    return EMPTY_WORKSPACE_STATE;
}

function updateWorkspace(updater: (current: WorkspaceState) => WorkspaceState): WorkspaceState {
    const current = readWorkspaceFromStorage();
    const next = updater(current);
    if (next !== current) {
        writeWorkspaceToStorage(next);
    }
    return next;
}

export function toggleFavorite(skill: FavoriteSkillInput): WorkspaceState {
    return updateWorkspace((state) => toggleFavoriteInState(state, skill));
}

export function createCustomSkill(input: CustomSkillInput): CustomSkill {
    let created!: CustomSkill;
    updateWorkspace((state) => {
        const res = createCustomSkillInState(state, input);
        created = res.skill;
        return res.state;
    });
    return created;
}

export function updateCustomSkill(id: string, patch: Partial<CustomSkillInput>): WorkspaceState {
    return updateWorkspace((state) => updateCustomSkillInState(state, id, patch));
}

export function deleteCustomSkill(id: string): WorkspaceState {
    return updateWorkspace((state) => deleteCustomSkillInState(state, id));
}

export function createStack(input: SkillStackInput): SkillStack {
    let created!: SkillStack;
    updateWorkspace((state) => {
        const res = createStackInState(state, input);
        created = res.stack;
        return res.state;
    });
    return created;
}

export function updateStack(
    id: string,
    patch: { name?: string; description?: string }
): WorkspaceState {
    return updateWorkspace((state) => updateStackInState(state, id, patch));
}

export function deleteStack(id: string): WorkspaceState {
    return updateWorkspace((state) => deleteStackInState(state, id));
}

export function addSkillToStack(stackId: string, item: StackSkillItem): WorkspaceState {
    return updateWorkspace((state) => addSkillToStackInState(state, stackId, item));
}

export function removeSkillFromStack(stackId: string, item: StackSkillItem): WorkspaceState {
    return updateWorkspace((state) => removeSkillFromStackInState(state, stackId, item));
}

export function setSkillInstallStatus(
    slugOrKey: string | SkillSlug,
    status: InstallStatus
): WorkspaceState {
    return updateWorkspace((state) => setSkillInstallStatusInState(state, slugOrKey, status));
}

export function setSkillNote(slugOrKey: string | SkillSlug, note: string): WorkspaceState {
    return updateWorkspace((state) => setSkillNoteInState(state, slugOrKey, note));
}

export function importWorkspaceState(
    incoming: WorkspaceState,
    mode: 'merge' | 'replace'
): WorkspaceState {
    return updateWorkspace((state) => mergeOrReplaceWorkspaceState(state, incoming, mode));
}

export function resetWorkspaceState(): WorkspaceState {
    const empty = createEmptyWorkspaceState();
    writeWorkspaceToStorage(empty);
    return empty;
}

export function useWorkspace(): WorkspaceState {
    return useSyncExternalStore(
        subscribeWorkspace,
        getWorkspaceSnapshot,
        getServerWorkspaceSnapshot
    );
}
