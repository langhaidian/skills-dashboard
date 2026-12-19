require('../scripts/register-ts.cjs');

const test = require('node:test');
const assert = require('node:assert/strict');

const {
  createEmptyWorkspaceState,
  toggleFavoriteInState,
  createCustomSkillInState,
  updateCustomSkillInState,
  createStackInState,
  createCatalogStackItem,
  addSkillToStackInState,
  setSkillInstallStatusInState,
  setSkillNoteInState,
  exportWorkspaceBackup,
} = require('../lib/workspace-store.ts');

const {
  GIST_FILENAME,
  GIST_DESCRIPTION,
  GistSyncError,
  mergeWorkspaceStates,
  areWorkspaceStatesEqual,
  findWorkspaceGist,
  pullWorkspaceFromGist,
  pushWorkspaceToGist,
} = require('../lib/gist-sync.ts');

function mockJsonResponse(body, status = 200) {
  return new Response(typeof body === 'string' ? body : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

test('mergeWorkspaceStates safely merges favorites, custom skills, stacks, and skillMeta using newest-wins and deduplication', () => {
  // Build local state
  let local = createEmptyWorkspaceState('2026-12-19T01:00:00.000Z');
  local = toggleFavoriteInState(
    local,
    {
      owner: 'vercel-labs',
      repo: 'agent-skills',
      name: 'find-skills',
      downloads: '184K',
    },
    '2026-12-19T01:00:00.000Z'
  );
  local = toggleFavoriteInState(
    local,
    {
      owner: 'local-org',
      repo: 'tools',
      name: 'local-only-fav',
    },
    '2026-12-19T02:00:00.000Z'
  );

  // Shared custom skill (local is older)
  local = createCustomSkillInState(
    local,
    { name: 'Shared Skill (old)', owner: 'team', repo: 'skills', tags: ['v1'] },
    '2026-12-19T01:00:00.000Z',
    'custom_shared'
  ).state;
  // Local-only custom skill
  local = createCustomSkillInState(
    local,
    { name: 'Local Skill', owner: 'local', repo: 'skills' },
    '2026-12-19T02:00:00.000Z',
    'custom_local'
  ).state;

  // Shared stack (local has newer name + item A)
  local = createStackInState(
    local,
    {
      name: 'Core Stack (Local Renamed)',
      description: 'Updated locally',
      items: [
        createCatalogStackItem({
          owner: 'vercel-labs',
          repo: 'agent-skills',
          name: 'find-skills',
        }),
      ],
    },
    '2026-12-19T03:00:00.000Z',
    'stack_shared'
  ).state;

  // SkillMeta: local newer for skill A, remote newer for skill B
  local = setSkillInstallStatusInState(
    local,
    'vercel-labs/agent-skills/find-skills',
    'pinned',
    '2026-12-19T04:00:00.000Z'
  );
  local = setSkillNoteInState(
    local,
    'vercel-labs/agent-skills/find-skills',
    'Local newer note',
    '2026-12-19T04:00:00.000Z'
  );
  local = setSkillInstallStatusInState(
    local,
    'anthropics/skills/mcp-builder',
    'installed',
    '2026-12-19T01:00:00.000Z'
  );

  // Build remote state
  let remote = createEmptyWorkspaceState('2026-12-19T02:30:00.000Z');
  remote = toggleFavoriteInState(
    remote,
    {
      owner: 'vercel-labs',
      repo: 'agent-skills',
      name: 'find-skills',
      rank: 1,
      description: 'Remote richer description',
    },
    '2026-12-19T02:00:00.000Z'
  );
  remote = toggleFavoriteInState(
    remote,
    {
      owner: 'anthropics',
      repo: 'skills',
      name: 'mcp-builder',
    },
    '2026-12-19T02:30:00.000Z'
  );

  // Shared custom skill (remote is newer)
  remote = createCustomSkillInState(
    remote,
    { name: 'Shared Skill (old)', owner: 'team', repo: 'skills', tags: ['v1'] },
    '2026-12-19T01:00:00.000Z',
    'custom_shared'
  ).state;
  remote = updateCustomSkillInState(
    remote,
    'custom_shared',
    { name: 'Shared Skill (remote v2)', tags: ['v2', 'cloud'] },
    '2026-12-19T05:00:00.000Z'
  );
  // Remote-only custom skill
  remote = createCustomSkillInState(
    remote,
    { name: 'Remote Skill', owner: 'remote', repo: 'skills' },
    '2026-12-19T02:00:00.000Z',
    'custom_remote'
  ).state;

  // Shared stack (remote older metadata, has duplicate item A + unique item B)
  remote = createStackInState(
    remote,
    {
      name: 'Core Stack (Old Remote)',
      description: 'Older remote desc',
      items: [
        createCatalogStackItem({
          owner: 'vercel-labs',
          repo: 'agent-skills',
          name: 'find-skills',
        }),
      ],
    },
    '2026-12-19T01:00:00.000Z',
    'stack_shared'
  ).state;
  remote = addSkillToStackInState(
    remote,
    'stack_shared',
    { kind: 'custom', customSkillId: 'custom_remote' },
    '2026-12-19T01:30:00.000Z'
  );

  // SkillMeta: remote older for skill A, remote newer for skill B
  remote = setSkillInstallStatusInState(
    remote,
    'vercel-labs/agent-skills/find-skills',
    'installed',
    '2026-12-19T01:00:00.000Z'
  );
  remote = setSkillNoteInState(
    remote,
    'vercel-labs/agent-skills/find-skills',
    'Remote older note',
    '2026-12-19T01:00:00.000Z'
  );
  remote = setSkillInstallStatusInState(
    remote,
    'anthropics/skills/mcp-builder',
    'pinned',
    '2026-12-19T06:00:00.000Z'
  );
  remote = setSkillNoteInState(
    remote,
    'anthropics/skills/mcp-builder',
    'Remote newer MCP note',
    '2026-12-19T06:00:00.000Z'
  );

  const merged = mergeWorkspaceStates(local, remote);

  // Favorites: union of all 3, shared entry keeps newest + backfills missing fields
  assert.equal(Object.keys(merged.favorites).length, 3);
  const sharedFav = merged.favorites['vercel-labs/agent-skills/find-skills'];
  assert.equal(sharedFav.rank, 1);
  assert.equal(sharedFav.downloads, '184K');
  assert.equal(sharedFav.description, 'Remote richer description');

  // Custom skills: deduplicated (3 total), shared picks remote v2
  assert.equal(merged.customSkills.length, 3);
  const sharedCustom = merged.customSkills.find((s) => s.id === 'custom_shared');
  assert.equal(sharedCustom.name, 'Shared Skill (remote v2)');
  assert.deepEqual(sharedCustom.tags, ['v2', 'cloud']);

  // Stacks: 1 merged stack, local newer name wins, items deduplicated & unioned (2 items)
  assert.equal(merged.stacks.length, 1);
  assert.equal(merged.stacks[0].name, 'Core Stack (Local Renamed)');
  assert.equal(merged.stacks[0].items.length, 2);
  assert.equal(merged.stacks[0].createdAt, '2026-12-19T01:00:00.000Z');
  assert.equal(merged.stacks[0].updatedAt, '2026-12-19T03:00:00.000Z');

  // SkillMeta: newest-wins per skill
  assert.equal(merged.skillMeta['vercel-labs/agent-skills/find-skills'].status, 'pinned');
  assert.equal(merged.skillMeta['vercel-labs/agent-skills/find-skills'].note, 'Local newer note');
  assert.equal(merged.skillMeta['anthropics/skills/mcp-builder'].status, 'pinned');
  assert.equal(merged.skillMeta['anthropics/skills/mcp-builder'].note, 'Remote newer MCP note');

  // Identical state comparison ignores updatedAt
  const clonedWithLaterTimestamp = { ...merged, updatedAt: '2026-12-20T00:00:00.000Z' };
  assert.equal(areWorkspaceStatesEqual(merged, clonedWithLaterTimestamp), true);
});

test('findWorkspaceGist ignores public gists and locates private workspace gist', async () => {
  const calls = [];
  const fakeFetch = async (url) => {
    calls.push(url);
    return mockJsonResponse([
      {
        id: 'gist_public_decoy',
        html_url: 'https://gist.github.com/user/gist_public_decoy',
        description: GIST_DESCRIPTION,
        public: true,
        updated_at: '2026-12-19T01:00:00.000Z',
        files: { [GIST_FILENAME]: { filename: GIST_FILENAME } },
      },
      {
        id: 'gist_private_target',
        html_url: 'https://gist.github.com/user/gist_private_target',
        description: GIST_DESCRIPTION,
        public: false,
        updated_at: '2026-12-19T02:00:00.000Z',
        files: { [GIST_FILENAME]: { filename: GIST_FILENAME } },
      },
    ]);
  };

  const found = await findWorkspaceGist('gho_token', fakeFetch);
  assert.ok(found);
  assert.equal(found.id, 'gist_private_target');
  assert.equal(found.public, false);
  assert.equal(calls.length, 1);
});

test('pullWorkspaceFromGist reads private gist content including truncated raw_url fallback', async () => {
  let sampleState = createEmptyWorkspaceState('2026-12-19T01:00:00.000Z');
  sampleState = toggleFavoriteInState(sampleState, {
    owner: 'vercel-labs',
    repo: 'agent-skills',
    name: 'find-skills',
  });
  const backupJson = exportWorkspaceBackup(sampleState);

  const fakeFetch = async (url) => {
    if (url.includes('/gists?per_page=100')) {
      return mockJsonResponse([
        {
          id: 'gist_123',
          html_url: 'https://gist.github.com/user/gist_123',
          description: GIST_DESCRIPTION,
          public: false,
          updated_at: '2026-12-19T03:00:00.000Z',
          files: { [GIST_FILENAME]: { filename: GIST_FILENAME } },
        },
      ]);
    }
    if (url.endsWith('/gists/gist_123')) {
      return mockJsonResponse({
        id: 'gist_123',
        html_url: 'https://gist.github.com/user/gist_123',
        description: GIST_DESCRIPTION,
        public: false,
        updated_at: '2026-12-19T03:00:00.000Z',
        files: {
          [GIST_FILENAME]: {
            filename: GIST_FILENAME,
            truncated: true,
            content: 'truncated...',
            raw_url: 'https://gist.githubusercontent.com/user/gist_123/raw/file.json',
          },
        },
      });
    }
    if (url.startsWith('https://gist.githubusercontent.com/')) {
      return new Response(backupJson, { status: 200 });
    }
    throw new Error(`Unexpected URL: ${url}`);
  };

  const pulled = await pullWorkspaceFromGist('gho_token', fakeFetch);
  assert.equal(pulled.found, true);
  assert.equal(pulled.gistId, 'gist_123');
  assert.ok(pulled.state.favorites['vercel-labs/agent-skills/find-skills']);
});

test('pushWorkspaceToGist creates a private (public: false) gist when none exists and patches when it does', async () => {
  const state = createEmptyWorkspaceState('2026-12-19T01:00:00.000Z');
  const requests = [];

  // 1. Create path when no existing gist found
  const createFetch = async (url, init = {}) => {
    requests.push({ url, method: init.method || 'GET', body: init.body ? JSON.parse(init.body) : null });
    if (url.includes('/gists?per_page=100')) {
      return mockJsonResponse([]);
    }
    if (url.endsWith('/gists') && init.method === 'POST') {
      return mockJsonResponse(
        {
          id: 'gist_new_private',
          html_url: 'https://gist.github.com/user/gist_new_private',
          description: GIST_DESCRIPTION,
          public: false,
          updated_at: '2026-12-19T04:00:00.000Z',
        },
        201
      );
    }
    throw new Error(`Unexpected request: ${init.method} ${url}`);
  };

  const created = await pushWorkspaceToGist('gho_token', state, null, createFetch);
  assert.equal(created.created, true);
  assert.equal(created.gistId, 'gist_new_private');

  const postReq = requests.find((r) => r.method === 'POST');
  assert.ok(postReq);
  assert.equal(postReq.body.public, false);
  assert.equal(postReq.body.description, GIST_DESCRIPTION);
  assert.ok(postReq.body.files[GIST_FILENAME].content);

  // 2. Patch path when existingGistId is provided
  let patched = false;
  const patchFetch = async (url, init = {}) => {
    if (url.endsWith('/gists/gist_new_private') && init.method === 'PATCH') {
      patched = true;
      return mockJsonResponse({
        id: 'gist_new_private',
        html_url: 'https://gist.github.com/user/gist_new_private',
        description: GIST_DESCRIPTION,
        public: false,
        updated_at: '2026-12-19T05:00:00.000Z',
      });
    }
    throw new Error(`Unexpected request: ${init.method} ${url}`);
  };

  const updated = await pushWorkspaceToGist('gho_token', state, 'gist_new_private', patchFetch);
  assert.equal(patched, true);
  assert.equal(updated.created, false);
  assert.equal(updated.gistId, 'gist_new_private');
});

test('Gist sync maps 401/403/500 GitHub errors into GistSyncError with appropriate status', async () => {
  const unauthorizedFetch = async () => mockJsonResponse({ message: 'Bad credentials' }, 401);
  await assert.rejects(
    () => findWorkspaceGist('expired_token', unauthorizedFetch),
    (err) => err instanceof GistSyncError && err.status === 401
  );

  const forbiddenFetch = async () => mockJsonResponse({ message: 'Forbidden' }, 403);
  await assert.rejects(
    () => findWorkspaceGist('limited_token', forbiddenFetch),
    (err) => err instanceof GistSyncError && err.status === 403
  );

  const serverErrFetch = async () => mockJsonResponse({ message: 'Internal Error' }, 500);
  await assert.rejects(
    () => findWorkspaceGist('valid_token', serverErrFetch),
    (err) => err instanceof GistSyncError && err.status === 502
  );
});
