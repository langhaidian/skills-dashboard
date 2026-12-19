require('../scripts/register-ts.cjs');

const test = require('node:test');
const assert = require('node:assert/strict');
const cheerio = require('cheerio');

const {
  __test,
  parseSkillsFromHtml,
  dedupeSkills,
  parseTotalSkillsCount,
  parseSkillDetailFromHtml,
  parseSkillSlug,
  formatSkillSlug,
  getSkillHref,
  getSkillExternalUrl,
  getSkillInstallCommand,
  findSkillBySlug,
  computeTopSkillsForChart,
  computeOwnerDistribution,
  computeSkillsMetrics,
  getAllSkills,
  getTrendingSkills,
  getHotSkills,
  getSkillsMetrics,
  getDashboardData,
  getSkillDetail,
} = require('../lib/skills.ts');
const {
  FALLBACK_TOTAL_SKILLS,
  getFallbackAllSkills,
  getFallbackTrendingSkills,
  getFallbackHotSkills,
  searchFallbackSkills,
} = require('../lib/skills-fallback.ts');

// Deterministic local HTML fixtures mimicking skills.sh markup
const HOME_HTML_FIXTURE = `
<!doctype html>
<html>
  <body>
    <header>
      <a href="/">Home</a>
      <a href="/docs/getting-started">Docs</a>
      <a href="/agents">Agents</a>
      <a href="/all">All Time (47,117)</a>
    </header>
    <main>
      <a href="/vercel-labs/agent-skills/find-skills">
        <div>2</div>
        <div><h3>find-skills</h3><span>vercel-labs/agent-skills</span></div>
        <div>184.2K</div>
      </a>
      <a href="https://skills.sh/anthropics/skills/frontend-design">
        <div>1</div>
        <div><h3>frontend-design</h3><span>anthropics/skills</span></div>
        <div>210.5K</div>
      </a>
      <!-- Duplicate with trailing slash and query string -->
      <a href="/vercel-labs/agent-skills/find-skills/?ref=hero#top">
        <div>99</div>
        <div><h3>find-skills</h3></div>
        <div>1K</div>
      </a>
      <!-- Duplicate with different casing -->
      <a href="/ANTHROPICS/Skills/Frontend-Design">
        <div>50</div>
        <div><h3>frontend-design</h3></div>
        <div>500</div>
      </a>
      <!-- Non-skill and external links inside main -->
      <a href="/docs/cli"><div>3</div><div>CLI Docs</div><div>0</div></a>
      <a href="/agents/claude"><div>4</div><div>Claude</div><div>0</div></a>
      <a href="https://example.com/vercel-labs/agent-skills/external"><div>5</div><div>Ext</div><div>9K</div></a>
      <a href="/supabase/agent-skills/postgres-tuning">
        <div>3</div>
        <div><h3>postgres-tuning</h3><span>supabase/agent-skills</span></div>
        <div>65.3K</div>
      </a>
    </main>
  </body>
</html>
`;

const TRENDING_HTML_FIXTURE = `
<html>
  <body>
    <main>
      <a href="/openai/skills/skill-creator">
        <div>1</div>
        <div><h3>skill-creator</h3></div>
        <div>12.4K</div>
      </a>
      <a href="/vercel-labs/agent-skills/find-skills">
        <div>2</div>
        <div><h3>find-skills</h3></div>
        <div>9.8K</div>
      </a>
    </main>
  </body>
</html>
`;

const HOT_HTML_FIXTURE = `
<html>
  <body>
    <main>
      <a href="/remotion-dev/skills/remotion-best-practices">
        <div>1</div>
        <div><h3>remotion-best-practices</h3></div>
        <div>98%</div>
      </a>
    </main>
  </body>
</html>
`;

const DETAIL_HTML_META_FIXTURE = `
<html>
  <head>
    <meta name="description" content="Meta description for find-skills." />
  </head>
  <body>
    <main><p>Paragraph description.</p></main>
  </body>
</html>
`;

const DETAIL_HTML_PARAGRAPH_FIXTURE = `
<html>
  <body>
    <main><p>  Fallback paragraph description.  </p></main>
  </body>
</html>
`;

// --- Existing baseline tests ---

test('normalizeSkillUrl and isSkillUrl', () => {
  const normalized = __test.normalizeSkillUrl('/owner/repo/skill');
  assert.equal(normalized, 'https://skills.sh/owner/repo/skill');
  assert.equal(__test.normalizeSkillUrl('https://skills.sh/owner/repo/skill'), 'https://skills.sh/owner/repo/skill');
  assert.equal(__test.normalizeSkillUrl('https://example.com/owner/repo/skill'), null);

  assert.equal(__test.isSkillUrl('https://skills.sh/'), false);
  assert.equal(__test.isSkillUrl('https://skills.sh/docs'), false);
  assert.equal(__test.isSkillUrl('https://skills.sh/agents'), false);
  assert.equal(__test.isSkillUrl('https://skills.sh/owner/repo/skill'), true);
});

test('parseSkillParts', () => {
  assert.deepEqual(
    __test.parseSkillParts('https://skills.sh/owner/repo/skill'),
    { owner: 'owner', repo: 'repo', name: 'skill' }
  );
  assert.equal(__test.parseSkillParts('https://skills.sh/owner/repo'), null);
});

test('parseDownloads', () => {
  assert.equal(__test.parseDownloads('106.9K'), 106900);
  assert.equal(__test.parseDownloads('1,200'), 1200);
  assert.equal(__test.parseDownloads('1.2M'), 1200000);
  assert.equal(__test.parseDownloads('100K+'), 100000);
  assert.equal(__test.parseDownloads('?'), 0);
});

test('parseRankAndDownloads', () => {
  const $ = cheerio.load('<main><a><div>1</div><div>Name</div><div>106.9K</div></a></main>');
  const anchor = $('a').first();
  const parsed = __test.parseRankAndDownloads(anchor, 99);
  assert.equal(parsed.rank, 1);
  assert.equal(parsed.downloads, '106.9K');

  const $empty = cheerio.load('<main><a><div>Name</div></a></main>');
  const parsedEmpty = __test.parseRankAndDownloads($empty('a').first(), 5);
  assert.equal(parsedEmpty.rank, 5);
  assert.equal(parsedEmpty.downloads, '?');
});

test('selectSkillAnchors prefers main', () => {
  const $ = cheerio.load('<main><a id="main">A</a></main><a id="outside">B</a>');
  const anchors = __test.selectSkillAnchors($);
  assert.equal(anchors.length, 1);
  assert.equal(anchors.attr('id'), 'main');
});

// --- Unified HTML parsing & deduplication tests ---

test('parseSkillsFromHtml extracts, deduplicates, filters non-skills, and sorts by rank', () => {
  const skills = parseSkillsFromHtml(HOME_HTML_FIXTURE);

  assert.equal(skills.length, 3);
  assert.deepEqual(
    skills.map((s) => ({
      rank: s.rank,
      owner: s.owner,
      repo: s.repo,
      name: s.name,
      downloads: s.downloads,
      url: s.url,
    })),
    [
      {
        rank: 1,
        owner: 'anthropics',
        repo: 'skills',
        name: 'frontend-design',
        downloads: '210.5K',
        url: 'https://skills.sh/anthropics/skills/frontend-design',
      },
      {
        rank: 2,
        owner: 'vercel-labs',
        repo: 'agent-skills',
        name: 'find-skills',
        downloads: '184.2K',
        url: 'https://skills.sh/vercel-labs/agent-skills/find-skills',
      },
      {
        rank: 3,
        owner: 'supabase',
        repo: 'agent-skills',
        name: 'postgres-tuning',
        downloads: '65.3K',
        url: 'https://skills.sh/supabase/agent-skills/postgres-tuning',
      },
    ]
  );

  assert.deepEqual(parseSkillsFromHtml(''), []);
  assert.deepEqual(parseSkillsFromHtml('   '), []);
});

test('dedupeSkills removes case-insensitive duplicates and sorts by rank', () => {
  const deduped = dedupeSkills([
    {
      rank: 3,
      owner: 'vercel-labs',
      repo: 'agent-skills',
      name: 'find-skills',
      downloads: '100K',
      url: 'https://skills.sh/vercel-labs/agent-skills/find-skills',
    },
    {
      rank: 1,
      owner: 'anthropics',
      repo: 'skills',
      name: 'mcp-builder',
      downloads: '200K',
      url: 'https://skills.sh/anthropics/skills/mcp-builder',
    },
    {
      rank: 99,
      owner: 'VERCEL-LABS',
      repo: 'Agent-Skills',
      name: 'Find-Skills',
      downloads: '1K',
      url: 'https://skills.sh/VERCEL-LABS/Agent-Skills/Find-Skills',
    },
  ]);

  assert.equal(deduped.length, 2);
  assert.equal(deduped[0].name, 'mcp-builder');
  assert.equal(deduped[1].name, 'find-skills');
  assert.equal(deduped[1].rank, 3);
});

test('parseTotalSkillsCount and parseSkillDetailFromHtml', () => {
  assert.equal(parseTotalSkillsCount(HOME_HTML_FIXTURE), '47,117');
  assert.equal(parseTotalSkillsCount('<html><body>No count</body></html>'), null);

  const slug = { owner: 'vercel-labs', repo: 'agent-skills', name: 'find-skills' };
  const fromMeta = parseSkillDetailFromHtml(DETAIL_HTML_META_FIXTURE, slug);
  assert.equal(fromMeta.description, 'Meta description for find-skills.');
  assert.equal(fromMeta.installCommand, 'npx skills add vercel-labs/agent-skills/find-skills');
  assert.equal(fromMeta.url, 'https://skills.sh/vercel-labs/agent-skills/find-skills');

  const fromParagraph = parseSkillDetailFromHtml(DETAIL_HTML_PARAGRAPH_FIXTURE, slug);
  assert.equal(fromParagraph.description, 'Fallback paragraph description.');

  const fromEmpty = parseSkillDetailFromHtml('<html><body><main></main></body></html>', slug);
  assert.equal(fromEmpty.description, 'No description available.');
});

// --- Unified owner/repo/name slug parsing, formatting & lookup tests ---

test('parseSkillSlug handles URLs, paths, route arrays, nested names, and edge cases', () => {
  assert.deepEqual(
    parseSkillSlug('https://skills.sh/vercel-labs/agent-skills/find-skills?utm=1#top'),
    { owner: 'vercel-labs', repo: 'agent-skills', name: 'find-skills' }
  );
  assert.deepEqual(
    parseSkillSlug('/skill/vercel-labs/agent-skills/find-skills/'),
    { owner: 'vercel-labs', repo: 'agent-skills', name: 'find-skills' }
  );
  assert.deepEqual(
    parseSkillSlug('vercel-labs/agent-skills/find-skills'),
    { owner: 'vercel-labs', repo: 'agent-skills', name: 'find-skills' }
  );
  assert.deepEqual(
    parseSkillSlug(['vercel-labs', 'agent-skills', 'nested', 'find%20skills']),
    { owner: 'vercel-labs', repo: 'agent-skills', name: 'nested/find skills' }
  );

  // Two-part opt-in for search IDs
  assert.equal(parseSkillSlug('vercel-labs/agent-skills'), null);
  assert.deepEqual(
    parseSkillSlug('vercel-labs/agent-skills', { allowTwoPart: true }),
    { owner: 'vercel-labs', repo: 'agent-skills', name: 'agent-skills' }
  );

  // Invalid / reserved inputs
  assert.equal(parseSkillSlug(''), null);
  assert.equal(parseSkillSlug('   '), null);
  assert.equal(parseSkillSlug('https://other.example.com/a/b/c'), null);
  assert.equal(parseSkillSlug('/docs/a/b'), null);
  assert.equal(parseSkillSlug('/agents/a/b'), null);
  assert.equal(parseSkillSlug('/trending/a/b'), null);
  assert.equal(parseSkillSlug('owner//name'), null);
  assert.equal(parseSkillSlug(['owner', '', 'name']), null);
});

test('slug formatting and findSkillBySlug lookup', () => {
  const slug = { owner: 'vercel-labs', repo: 'agent-skills', name: 'find-skills' };
  assert.equal(formatSkillSlug(slug), 'vercel-labs/agent-skills/find-skills');
  assert.equal(getSkillHref(slug), '/skill/vercel-labs/agent-skills/find-skills');
  assert.equal(getSkillExternalUrl(slug), 'https://skills.sh/vercel-labs/agent-skills/find-skills');
  assert.equal(getSkillInstallCommand(slug), 'npx skills add vercel-labs/agent-skills/find-skills');

  const skills = parseSkillsFromHtml(HOME_HTML_FIXTURE);
  const foundByString = findSkillBySlug(skills, 'VERCEL-LABS/agent-skills/FIND-SKILLS');
  assert.equal(foundByString?.name, 'find-skills');

  const foundByArray = findSkillBySlug(skills, ['anthropics', 'skills', 'frontend-design']);
  assert.equal(foundByArray?.downloads, '210.5K');

  assert.equal(findSkillBySlug(skills, 'missing/repo/skill'), undefined);
  assert.equal(findSkillBySlug(skills, 'invalid'), undefined);
});

// --- Analytics & dashboard consolidation tests ---

test('computeTopSkillsForChart, computeOwnerDistribution, and computeSkillsMetrics', () => {
  const allSkills = parseSkillsFromHtml(HOME_HTML_FIXTURE);
  const trendingSkills = parseSkillsFromHtml(TRENDING_HTML_FIXTURE);
  const hotSkills = parseSkillsFromHtml(HOT_HTML_FIXTURE);

  const top = computeTopSkillsForChart(allSkills, 2);
  assert.equal(top.length, 2);
  assert.equal(top[0].name, 'frontend-design');
  assert.equal(top[0].downloads, 210500);

  const owners = computeOwnerDistribution(allSkills, 6);
  assert.equal(owners.length, 3);
  assert.equal(owners[0].percentage, 33);
  assert.deepEqual(computeOwnerDistribution([]), []);

  const metrics = computeSkillsMetrics({
    homeHtml: HOME_HTML_FIXTURE,
    allSkills,
    trendingSkills,
    hotSkills,
  });
  assert.deepEqual(metrics, {
    totalSkills: '47,117',
    trendingCount: '2',
    trendingSkillName: 'skill-creator',
    hottestSkillName: 'remotion-best-practices',
    hottestSkillPopularity: '98%',
  });
});

test('getDashboardData consolidates upstream requests to 3 calls and prefers live data', async () => {
  const requestedUrls = [];
  const mockFetch = async (url) => {
    requestedUrls.push(String(url));
    if (String(url).endsWith('/trending')) {
      return new Response(TRENDING_HTML_FIXTURE, { status: 200 });
    }
    if (String(url).endsWith('/hot')) {
      return new Response(HOT_HTML_FIXTURE, { status: 200 });
    }
    return new Response(HOME_HTML_FIXTURE, { status: 200 });
  };

  const data = await getDashboardData({
    topLimit: 2,
    ownerLimit: 3,
    fetchOptions: { fetcher: mockFetch, allowRemote: true },
  });

  assert.equal(requestedUrls.length, 3);
  assert.deepEqual(requestedUrls.sort(), [
    'https://skills.sh',
    'https://skills.sh/hot',
    'https://skills.sh/trending',
  ]);
  assert.equal(data.source, 'live');
  assert.equal(data.metrics.totalSkills, '47,117');
  assert.equal(data.metrics.trendingSkillName, 'skill-creator');
  assert.equal(data.metrics.hottestSkillName, 'remotion-best-practices');
  assert.equal(data.topSkills.length, 2);
  assert.equal(data.allSkills.length, 3);
});

// --- Fallback & error handling tests ---

test('upstream network failure falls back gracefully without throwing', async () => {
  const failingFetch = async () => {
    throw new Error('ECONNREFUSED');
  };
  const fetchOptions = { fetcher: failingFetch, allowRemote: true };

  const [all, trending, hot, metrics, dashboard, detail] = await Promise.all([
    getAllSkills(fetchOptions),
    getTrendingSkills(fetchOptions),
    getHotSkills(fetchOptions),
    getSkillsMetrics(fetchOptions),
    getDashboardData({ fetchOptions }),
    getSkillDetail('vercel-labs', 'agent-skills', 'find-skills', fetchOptions),
  ]);

  assert.equal(all.length, getFallbackAllSkills().length);
  assert.equal(trending.length, getFallbackTrendingSkills().length);
  assert.equal(hot.length, getFallbackHotSkills().length);
  assert.equal(metrics.totalSkills, FALLBACK_TOTAL_SKILLS);
  assert.equal(dashboard.source, 'fallback');
  assert.ok(dashboard.topSkills.length > 0);
  assert.ok(dashboard.ownerDist.length > 0);
  assert.ok(detail);
  assert.equal(detail.name, 'find-skills');
  assert.match(detail.description, /Discover and search/i);
  assert.equal(detail.installCommand, 'npx skills add vercel-labs/agent-skills/find-skills');
});

test('upstream HTTP 500, empty HTML, and timeout fall back gracefully', async () => {
  const status500Fetch = async () => new Response('Server Error', { status: 500 });
  const emptyHtmlFetch = async () => new Response('<html><body></body></html>', { status: 200 });
  const slowTimeoutFetch = async (_url, init) =>
    new Promise((_resolve, reject) => {
      init.signal.addEventListener('abort', () => {
        const err = new Error('The operation was aborted');
        err.name = 'AbortError';
        reject(err);
      });
    });

  const from500 = await getAllSkills({ fetcher: status500Fetch, allowRemote: true });
  assert.equal(from500.length, getFallbackAllSkills().length);

  const fromEmpty = await getTrendingSkills({ fetcher: emptyHtmlFetch, allowRemote: true });
  assert.equal(fromEmpty.length, getFallbackTrendingSkills().length);

  const fromTimeout = await getHotSkills({
    fetcher: slowTimeoutFetch,
    timeoutMs: 25,
    allowRemote: true,
  });
  assert.equal(fromTimeout.length, getFallbackHotSkills().length);
});

test('getSkillDetail returns null for invalid slug and uses fallback for unknown offline skill', async () => {
  const failingFetch = async () => {
    throw new Error('offline');
  };

  const invalid = await getSkillDetail('docs', 'intro', 'page', {
    fetcher: failingFetch,
    allowRemote: true,
  });
  assert.equal(invalid, null);

  const unknownOffline = await getSkillDetail('custom-org', 'custom-repo', 'my-skill', {
    fetcher: failingFetch,
    allowRemote: true,
  });
  assert.ok(unknownOffline);
  assert.equal(unknownOffline.installCommand, 'npx skills add custom-org/custom-repo/my-skill');
  assert.match(unknownOffline.description, /offline/i);
});

test('searchFallbackSkills filters fallback catalog deterministically', () => {
  const reactMatches = searchFallbackSkills('react', 5);
  assert.ok(reactMatches.length >= 1);
  assert.ok(reactMatches.some((s) => s.name === 'vercel-react-best-practices'));

  assert.deepEqual(searchFallbackSkills('', 5), []);
  assert.deepEqual(searchFallbackSkills('nonexistent-xyz-123', 5), []);
});

test('getMatchingCategories and client-safe parseDownloads work consistently', () => {
  const { getMatchingCategories } = require('../lib/categories.ts');
  const { parseDownloads: clientParseDownloads } = require('../lib/skill-slug.ts');

  const reactSkillCats = getMatchingCategories({
    name: 'vercel-react-best-practices',
    owner: 'vercel-labs',
    repo: 'agent-skills',
  });
  const keys = reactSkillCats.map((c) => c.key);
  assert.ok(keys.includes('frontend'));
  assert.ok(keys.includes('devops'));

  assert.equal(clientParseDownloads('184.2K'), 184200);
  assert.equal(clientParseDownloads('1.5M'), 1500000);
  assert.equal(clientParseDownloads('?'), 0);
});
