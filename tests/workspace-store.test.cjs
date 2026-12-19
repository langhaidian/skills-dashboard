require('../scripts/register-ts.cjs');

const test = require('node:test');
const assert = require('node:assert/strict');

const {
  WORKSPACE_SCHEMA_VERSION,
  createEmptyWorkspaceState,
  toggleFavoriteInState,
  createCustomSkillInState,
  updateCustomSkillInState,
  deleteCustomSkillInState,
  createStackInState,
  updateStackInState,
  deleteStackInState,
  createCatalogStackItem,
  addSkillToStackInState,
  removeSkillFromStackInState,
  setSkillInstallStatusInState,
  setSkillNoteInState,
  getSkillPersonalMeta,
  generateStackInstallCommand,
  exportWorkspaceBackup,
  parseWorkspaceBackup,
  mergeOrReplaceWorkspaceState,
} = require('../lib/workspace-store.ts');

test('toggleFavoriteInState adds and removes canonical favorites with metadata snapshot', () => {
  let state = createEmptyWorkspaceState('2026-12-19T00:00:00.000Z');

  state = toggleFavoriteInState(
    state,
    {
      owner: 'Vercel-Labs',
      repo: 'Agent-Skills',
      name: 'Find-Skills',
      downloads: '184.2K',
      rank: 1,
      description: 'Search skills quickly.',
    },
    '2026-12-19T01:00:00.000Z'
  );

  const key = 'vercel-labs/agent-skills/find-skills';
  assert.ok(state.favorites[key]);
  assert.equal(state.favorites[key].slug, 'Vercel-Labs/Agent-Skills/Find-Skills');
  assert.equal(state.favorites[key].downloads, '184.2K');
  assert.equal(state.favorites[key].rank, 1);
  assert.equal(state.favorites[key].url, 'https://skills.sh/Vercel-Labs/Agent-Skills/Find-Skills');

  // Toggling again with different casing removes the same canonical key
  state = toggleFavoriteInState(
    state,
    {
      owner: 'vercel-labs',
      repo: 'agent-skills',
      name: 'find-skills',
    },
    '2026-12-19T02:00:00.000Z'
  );
  assert.equal(state.favorites[key], undefined);
  assert.equal(Object.keys(state.favorites).length, 0);
});

test('custom skills CRUD and cleanup of stack references on delete', () => {
  let state = createEmptyWorkspaceState('2026-12-19T00:00:00.000Z');

  const created = createCustomSkillInState(
    state,
    {
      name: 'internal-deploy',
      owner: 'acme',
      repo: 'agent-tools',
      category: 'devops',
      tags: ['Deploy', 'deploy', 'CI'],
      description: 'Internal deployment workflow',
    },
    '2026-12-19T01:00:00.000Z',
    'custom_1'
  );
  state = created.state;
  assert.equal(state.customSkills.length, 1);
  assert.equal(created.skill.installCommand, 'npx skills add acme/agent-tools/internal-deploy');
  assert.deepEqual(created.skill.tags, ['Deploy', 'CI']);

  // Update
  state = updateCustomSkillInState(
    state,
    'custom_1',
    {
      name: 'internal-deploy-v2',
      installCommand: 'npx skills add git@github.com:acme/agent-tools.git#v2',
      tags: ['release', 'prod'],
    },
    '2026-12-19T02:00:00.000Z'
  );
  assert.equal(state.customSkills[0].name, 'internal-deploy-v2');
  assert.equal(
    state.customSkills[0].installCommand,
    'npx skills add git@github.com:acme/agent-tools.git#v2'
  );
  assert.deepEqual(state.customSkills[0].tags, ['release', 'prod']);

  // Add to a stack, then delete custom skill and confirm stack reference is cleaned up
  const stackRes = createStackInState(
    state,
    { name: 'Ops Stack', items: [{ kind: 'custom', customSkillId: 'custom_1' }] },
    '2026-12-19T02:30:00.000Z',
    'stack_1'
  );
  state = stackRes.state;
  assert.equal(state.stacks[0].items.length, 1);

  state = deleteCustomSkillInState(state, 'custom_1', '2026-12-19T03:00:00.000Z');
  assert.equal(state.customSkills.length, 0);
  assert.equal(state.stacks[0].items.length, 0);
});

test('Skill Stacks CRUD and batch install command generation (chained & multiline)', () => {
  let state = createEmptyWorkspaceState('2026-12-19T00:00:00.000Z');

  const customRes = createCustomSkillInState(
    state,
    {
      name: 'team-lint',
      owner: 'myorg',
      repo: 'rules',
      installCommand: 'npx skills add myorg/rules/team-lint --local',
    },
    '2026-12-19T00:10:00.000Z',
    'custom_lint'
  );
  state = customRes.state;

  const stackRes = createStackInState(
    state,
    { name: 'Next.js Full-Stack', description: 'Core starter stack' },
    '2026-12-19T00:20:00.000Z',
    'stack_next'
  );
  state = stackRes.state;

  const catalogItem = createCatalogStackItem({
    owner: 'vercel-labs',
    repo: 'agent-skills',
    name: 'vercel-react-best-practices',
  });
  state = addSkillToStackInState(state, 'stack_next', catalogItem);
  // Adding duplicate should be a no-op
  state = addSkillToStackInState(state, 'stack_next', catalogItem);
  state = addSkillToStackInState(state, 'stack_next', {
    kind: 'custom',
    customSkillId: 'custom_lint',
  });

  assert.equal(state.stacks[0].items.length, 2);

  const chained = generateStackInstallCommand(state.stacks[0], state.customSkills, 'chained');
  assert.equal(
    chained,
    'npx skills add vercel-labs/agent-skills/vercel-react-best-practices && npx skills add myorg/rules/team-lint --local'
  );

  const multiline = generateStackInstallCommand(state.stacks[0], state.customSkills, 'multiline');
  assert.equal(
    multiline,
    'npx skills add vercel-labs/agent-skills/vercel-react-best-practices\nnpx skills add myorg/rules/team-lint --local'
  );

  // Rename stack
  state = updateStackInState(state, 'stack_next', { name: 'Next.js 16 Stack' });
  assert.equal(state.stacks[0].name, 'Next.js 16 Stack');

  // Remove item
  state = removeSkillFromStackInState(state, 'stack_next', catalogItem);
  assert.equal(state.stacks[0].items.length, 1);
  assert.equal(
    generateStackInstallCommand(state.stacks[0], state.customSkills),
    'npx skills add myorg/rules/team-lint --local'
  );

  // Delete stack
  state = deleteStackInState(state, 'stack_next');
  assert.equal(state.stacks.length, 0);
});

test('install status and personal notes update and prune empty entries', () => {
  let state = createEmptyWorkspaceState();
  const slug = 'anthropics/skills/frontend-design';

  assert.equal(getSkillPersonalMeta(state, slug).status, 'not_installed');
  assert.equal(getSkillPersonalMeta(state, slug).note, '');

  state = setSkillInstallStatusInState(state, slug, 'installed');
  state = setSkillNoteInState(state, slug, 'Use for dashboard refactors');
  assert.deepEqual(
    {
      status: getSkillPersonalMeta(state, slug).status,
      note: getSkillPersonalMeta(state, slug).note,
    },
    { status: 'installed', note: 'Use for dashboard refactors' }
  );

  state = setSkillInstallStatusInState(state, slug, 'pinned');
  assert.equal(getSkillPersonalMeta(state, slug).status, 'pinned');
  assert.equal(getSkillPersonalMeta(state, slug).note, 'Use for dashboard refactors');

  // Clearing both status and note removes the entry from skillMeta
  state = setSkillNoteInState(state, slug, '   ');
  state = setSkillInstallStatusInState(state, slug, 'not_installed');
  assert.equal(state.skillMeta[slug], undefined);
});

test('JSON backup export, valid parse, and merge vs replace import', () => {
  let base = createEmptyWorkspaceState('2026-12-19T00:00:00.000Z');
  base = toggleFavoriteInState(base, {
    owner: 'vercel-labs',
    repo: 'agent-skills',
    name: 'find-skills',
    downloads: '184.2K',
    rank: 1,
  });
  base = createCustomSkillInState(
    base,
    { name: 'existing-custom', owner: 'local', repo: 'skills' },
    '2026-12-19T00:00:00.000Z',
    'custom_existing'
  ).state;
  base = setSkillInstallStatusInState(base, 'vercel-labs/agent-skills/find-skills', 'installed');

  let incoming = createEmptyWorkspaceState('2026-12-19T01:00:00.000Z');
  incoming = toggleFavoriteInState(incoming, {
    owner: 'anthropics',
    repo: 'skills',
    name: 'mcp-builder',
    downloads: '92K',
    rank: 5,
  });
  incoming = createCustomSkillInState(
    incoming,
    { name: 'imported-custom', owner: 'team', repo: 'skills' },
    '2026-12-19T01:00:00.000Z',
    'custom_imported'
  ).state;
  incoming = createStackInState(
    incoming,
    {
      name: 'AI Agent Starter',
      items: [
        createCatalogStackItem({
          owner: 'anthropics',
          repo: 'skills',
          name: 'mcp-builder',
        }),
      ],
    },
    '2026-12-19T01:00:00.000Z',
    'stack_ai'
  ).state;
  incoming = setSkillNoteInState(incoming, 'anthropics/skills/mcp-builder', 'Great for MCP servers');

  const exportedJson = exportWorkspaceBackup(incoming, '2026-12-19T01:05:00.000Z');
  const parsed = parseWorkspaceBackup(exportedJson);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.state.version, WORKSPACE_SCHEMA_VERSION);
  assert.equal(Object.keys(parsed.state.favorites).length, 1);
  assert.equal(parsed.state.customSkills.length, 1);
  assert.equal(parsed.state.stacks.length, 1);

  // Merge mode preserves both existing and incoming
  const merged = mergeOrReplaceWorkspaceState(base, parsed.state, 'merge');
  assert.equal(Object.keys(merged.favorites).length, 2);
  assert.equal(merged.customSkills.length, 2);
  assert.equal(merged.stacks.length, 1);
  assert.equal(
    getSkillPersonalMeta(merged, 'vercel-labs/agent-skills/find-skills').status,
    'installed'
  );
  assert.equal(
    getSkillPersonalMeta(merged, 'anthropics/skills/mcp-builder').note,
    'Great for MCP servers'
  );

  // Replace mode keeps only incoming
  const replaced = mergeOrReplaceWorkspaceState(base, parsed.state, 'replace');
  assert.equal(Object.keys(replaced.favorites).length, 1);
  assert.equal(replaced.customSkills.length, 1);
  assert.equal(replaced.customSkills[0].id, 'custom_imported');
  assert.equal(
    getSkillPersonalMeta(replaced, 'vercel-labs/agent-skills/find-skills').status,
    'not_installed'
  );
});

test('parseWorkspaceBackup rejects malformed or corrupted JSON with clear errors', () => {
  const emptyRes = parseWorkspaceBackup('   ');
  assert.equal(emptyRes.ok, false);
  assert.match(emptyRes.error, /empty/i);

  const syntaxRes = parseWorkspaceBackup('{ not valid json');
  assert.equal(syntaxRes.ok, false);
  assert.match(syntaxRes.error, /Malformed JSON/i);

  const wrongVersion = parseWorkspaceBackup(
    JSON.stringify({ version: 99, favorites: {}, customSkills: [], stacks: [], skillMeta: {} })
  );
  assert.equal(wrongVersion.ok, false);
  assert.match(wrongVersion.error, /schema version/i);

  const badFavorites = parseWorkspaceBackup(
    JSON.stringify({ version: 1, favorites: [], customSkills: [], stacks: [], skillMeta: {} })
  );
  assert.equal(badFavorites.ok, false);
  assert.match(badFavorites.error, /favorites/i);

  const badStatus = parseWorkspaceBackup(
    JSON.stringify({
      version: 1,
      favorites: {},
      customSkills: [],
      stacks: [],
      skillMeta: { 'a/b/c': { status: 'bogus', note: '' } },
    })
  );
  assert.equal(badStatus.ok, false);
  assert.match(badStatus.error, /status/i);

  const badCustomSkill = parseWorkspaceBackup(
    JSON.stringify({
      version: 1,
      favorites: {},
      customSkills: [{ id: 'c1', name: '' }],
      stacks: [],
      skillMeta: {},
    })
  );
  assert.equal(badCustomSkill.ok, false);
  assert.match(badCustomSkill.error, /customSkills\[0\]/i);
});
