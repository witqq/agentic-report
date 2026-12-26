import { createHash } from 'node:crypto';
import { lstat, mkdir, readFile, readdir, rm, symlink, writeFile } from 'node:fs/promises';
import path from 'node:path';

import type { Link } from 'mdast';
import remarkParse from 'remark-parse';
import { unified } from 'unified';
import { visit } from 'unist-util-visit';
import { beforeAll, describe, expect, it } from 'vitest';
import { parse as parseYaml } from 'yaml';

import { stageSite } from '../../scripts/build-site.js';
import { buildReport } from '../../src/core/compiler.js';

interface SiteRoute {
  readonly id: string;
  readonly href: string;
  readonly source: string;
  readonly review?: string;
  readonly kind: 'page' | 'copy' | 'generated';
}

interface ReleaseFile {
  readonly path: string;
  readonly bytes: number;
  readonly sha256: string;
}

interface ReleaseRoute {
  readonly id: string;
  readonly href: string;
  readonly bytes: number;
  readonly sha256: string;
}

interface ReleaseMetadata {
  readonly contractVersion: 1;
  readonly package: {
    readonly name: string;
    readonly version: string;
    readonly engines: { readonly node: string };
  };
  readonly sourceRevision: string;
  readonly skill: {
    readonly version: string;
    readonly license: string;
    readonly compatibility: string;
    readonly href: string;
    readonly sha256: string;
  };
  readonly routes: readonly ReleaseRoute[];
  readonly files: readonly ReleaseFile[];
}

const repositoryRoot = path.resolve(import.meta.dirname, '../..');
const firstSite = path.join(repositoryRoot, 'test-results/site-unit-first');
const secondSite = path.join(repositoryRoot, 'test-results/site-unit-second');
const failureFixtureRoot = path.join(repositoryRoot, 'test-results/site-failure-fixtures');
const standalonePage = path.join(repositoryRoot, 'test-results/site-unit-standalone.html');
const revision = 'fd9b4b3721c5c33ca94e5df239e3480cf3b39b8e';

const repositoryPackageMetadata = JSON.parse(
  await readFile(path.join(repositoryRoot, 'package.json'), 'utf8'),
) as {
  readonly name: string;
  readonly version: string;
  readonly homepage: string;
  readonly engines: { readonly node: string };
};

const sha256 = (value: Buffer | string): string => createHash('sha256').update(value).digest('hex');

const listFiles = async (root: string, current = root): Promise<string[]> => {
  const entries = await readdir(current, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries.sort((left, right) => left.name.localeCompare(right.name))) {
    const absolute = path.join(current, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await listFiles(root, absolute)));
    } else if (entry.isFile()) {
      files.push(path.relative(root, absolute).split(path.sep).join('/'));
    }
  }
  return files;
};

const readRoutes = async (): Promise<readonly SiteRoute[]> => {
  const manifest = JSON.parse(
    await readFile(path.join(repositoryRoot, 'website/routes.json'), 'utf8'),
  ) as { readonly routes: readonly SiteRoute[] };
  return manifest.routes;
};

const readRelease = async (root = firstSite): Promise<ReleaseMetadata> =>
  JSON.parse(await readFile(path.join(root, 'release.json'), 'utf8')) as ReleaseMetadata;

const fixtureSkillRoute: SiteRoute = {
  id: 'skill',
  href: 'skills/agentic-report/SKILL.md',
  source: '../skills/agentic-report/SKILL.md',
  kind: 'copy',
};
const fixtureReleaseRoute: SiteRoute = {
  id: 'release',
  href: 'release.json',
  source: 'generated',
  kind: 'generated',
};
const baseFixtureRoutes: readonly SiteRoute[] = [fixtureSkillRoute, fixtureReleaseRoute];

const createSiteFixture = async (
  name: string,
  options: {
    readonly routes?: readonly SiteRoute[];
    readonly packageVersion?: string;
    readonly skillVersion?: string;
  } = {},
): Promise<string> => {
  const root = path.join(failureFixtureRoot, name);
  await rm(root, { recursive: true, force: true });
  await mkdir(path.join(root, 'website'), { recursive: true });
  await mkdir(path.join(root, 'skills/agentic-report'), { recursive: true });
  await writeFile(
    path.join(root, 'package.json'),
    `${JSON.stringify({
      name: 'agentic-report',
      version: options.packageVersion ?? '0.10.0',
      engines: { node: '>=24.18.0' },
    })}\n`,
  );
  await writeFile(
    path.join(root, 'skills/agentic-report/SKILL.md'),
    `---\nname: agentic-report\nlicense: MIT\nmetadata:\n  version: '${options.skillVersion ?? '0.10.0'}'\n  compatibility: Requires Node.js 24.18.0 or newer.\n---\n\n# Fixture skill\n`,
  );
  await writeFile(
    path.join(root, 'website/routes.json'),
    `${JSON.stringify({
      contractVersion: 1,
      origin: 'https://example.com',
      routes: options.routes ?? baseFixtureRoutes,
    })}\n`,
  );
  return root;
};

const extractInternalLinks = (source: string, route: string): string[] => {
  const links: string[] = [];
  if (route.endsWith('.md')) {
    const tree = unified().use(remarkParse).parse(source);
    visit(tree, 'link', (node: Link) => {
      links.push(node.url);
    });
  } else if (route.endsWith('.html')) {
    links.push(
      ...[...source.matchAll(/\bhref="([^"]+)"/gu)].flatMap((match) =>
        match[1] === undefined ? [] : [match[1]],
      ),
    );
  }
  return links
    .filter((href) => !href.startsWith('#') && !/^[a-z][a-z0-9+.-]*:/iu.test(href))
    .map((href) => {
      const withoutFragment = href.split('#', 1)[0] ?? '';
      return path.posix.normalize(path.posix.join(path.posix.dirname(route), withoutFragment));
    });
};

const isPageAsset = (link: string): boolean =>
  /(?:^|\/)assets\/[^/]+\.[0-9a-f]{12}\.[^/]+$/u.test(link);

const crawlRoutes = async (
  root: string,
  declaredRoutes: ReadonlySet<string>,
  navigableRoutes: ReadonlySet<string>,
  initial = 'index.html',
): Promise<Set<string>> => {
  const visited = new Set<string>();
  const queue = [initial];
  while (queue.length > 0) {
    const route = queue.shift();
    if (route === undefined || visited.has(route)) {
      continue;
    }
    if (!declaredRoutes.has(route)) {
      throw new Error(`Undeclared internal route: ${route}`);
    }
    const absolute = path.join(root, ...route.split('/'));
    const fileStat = await lstat(absolute);
    if (!fileStat.isFile()) {
      throw new Error(`Internal route is not a regular file: ${route}`);
    }
    visited.add(route);
    if (navigableRoutes.has(route)) {
      const allLinks = extractInternalLinks(await readFile(absolute, 'utf8'), route);
      // Хешированные ресурсы directory-страницы — её файлы, а не маршруты сайта: они обязаны лежать
      // рядом со страницей, но в перечень маршрутов не входят.
      const assetLinks = allLinks.filter(isPageAsset);
      for (const asset of assetLinks) {
        if (!(await lstat(path.join(root, ...asset.split('/')))).isFile()) {
          throw new Error(`Page asset is not a regular file: ${asset}`);
        }
      }
      const links = allLinks.filter((link) => !isPageAsset(link));
      queue.push(...links.filter((link) => declaredRoutes.has(link)));
      const undeclaredExistingLinks = links.filter((link) => !declaredRoutes.has(link));
      if (undeclaredExistingLinks.length > 0) {
        throw new Error(`Undeclared internal route: ${undeclaredExistingLinks[0] ?? ''}`);
      }
    }
  }
  return visited;
};

// Две независимые полные сборки сайта (21 страница в directory-выводе плюс индекс для поисковиков) и
// одна страница — около шести секунд одного прогона и больше десяти под параллельной нагрузкой, где
// неявный бюджет хука Vitest исчерпывался раньше работы. Бюджет задан от замера с запасом.
beforeAll(async () => {
  await rm(firstSite, { recursive: true, force: true });
  await rm(secondSite, { recursive: true, force: true });
  await rm(failureFixtureRoot, { recursive: true, force: true });
  await rm(standalonePage, { force: true });
  await stageSite({ output: firstSite, revision, repositoryRoot });
  await stageSite({ output: secondSite, revision, repositoryRoot });
  await buildReport({
    input: path.join(repositoryRoot, 'website/docs/agent/index.md'),
    output: standalonePage,
  });
}, 60_000);

describe('deterministic public site staging', () => {
  it('produces identical complete bytes for identical source, package, and revision inputs', async () => {
    const firstFiles = await listFiles(firstSite);
    const secondFiles = await listFiles(secondSite);
    expect(firstFiles).toEqual(secondFiles);
    await Promise.all(
      firstFiles.map(async (file) => {
        const [first, second] = await Promise.all([
          readFile(path.join(firstSite, file)),
          readFile(path.join(secondSite, file)),
        ]);
        expect(first.equals(second), file).toBe(true);
      }),
    );
  });

  it('crawls every declared route from the landing through exact case-sensitive file targets', async () => {
    const routes = await readRoutes();
    const declared = new Set(routes.map((route) => route.href));
    const navigable = new Set(
      routes
        .filter(
          (route) =>
            route.kind === 'page' ||
            route.href.startsWith('docs/') ||
            (route.href.startsWith('skills/agentic-report/references/') &&
              route.href.endsWith('.md')) ||
            ['llms.txt', 'skills/agentic-report/SKILL.md'].includes(route.href),
        )
        .map((route) => route.href),
    );
    expect(await crawlRoutes(firstSite, declared, navigable)).toEqual(declared);
    const declaredWithMissing = new Set([...declared, 'docs/deliberately-missing.md']);
    await expect(
      crawlRoutes(
        firstSite,
        declaredWithMissing,
        new Set([...navigable, 'docs/deliberately-missing.md']),
        'docs/deliberately-missing.md',
      ),
    ).rejects.toThrow(/ENOENT/u);
  });

  it('stages every page as an indexable public page with its canonical URL, sitemap, and robots file', async () => {
    const manifest = JSON.parse(
      await readFile(path.join(repositoryRoot, 'website/routes.json'), 'utf8'),
    ) as { readonly origin: string; readonly routes: readonly SiteRoute[] };
    const pageRoutes = manifest.routes.filter((route) => route.kind === 'page');
    const expectedUrl = (href: string): string =>
      `${manifest.origin}/${href.slice(0, -'index.html'.length)}`;

    // Каждая страница несёт адрес своего места в дереве: корень — `/`, вложенная — `/dir/`.
    for (const route of pageRoutes) {
      const html = await readFile(path.join(firstSite, ...route.href.split('/')), 'utf8');
      expect(html, route.href).toContain(
        `<link rel="canonical" href="${expectedUrl(route.href)}"/>`,
      );
    }
    expect(expectedUrl('index.html')).toBe('https://agentic-report.witqq.dev/');
    expect(expectedUrl('examples/document/index.html')).toBe(
      'https://agentic-report.witqq.dev/examples/document/',
    );

    const sitemap = await readFile(path.join(firstSite, 'sitemap.xml'), 'utf8');
    expect([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/gu)].map((match) => match[1])).toEqual(
      pageRoutes.map((route) => expectedUrl(route.href)).sort(),
    );
    expect(await readFile(path.join(firstSite, 'robots.txt'), 'utf8')).toBe(
      'User-agent: *\nAllow: /\n\nSitemap: https://agentic-report.witqq.dev/sitemap.xml\n',
    );
    expect((await readRelease()).files.map((file) => file.path)).toEqual(
      expect.arrayContaining(['robots.txt', 'sitemap.xml']),
    );

    // Лендинг несёт десятки картинок на двух языках; поисковик читает первые 2 097 152 байта HTML.
    const landing = await readFile(path.join(firstSite, 'index.html'));
    expect(landing.byteLength).toBeLessThan(2_097_152);
    expect(landing.toString('utf8')).not.toContain('data:image/');
    expect(landing.toString('utf8')).toMatch(
      /<meta property="og:image" content="https:\/\/agentic-report\.witqq\.dev\/assets\/social-preview\.[0-9a-f]{12}\.png"\/>/u,
    );
  });

  it('follows real Markdown links while ignoring illustrative links in fenced code', () => {
    expect(
      extractInternalLinks(
        '```md\n[Illustrative only](missing.md)\n```\n\n[Follow this](present.md)\n',
        'docs/reference.md',
      ),
    ).toEqual(['docs/present.md']);
    expect(
      extractInternalLinks(
        '<a href="data:image/svg+xml;base64,PHN2Zz4=">download</a><a href="page.md">page</a>',
        'examples/index.html',
      ),
    ).toEqual(['examples/page.md']);
  });

  it('adds one linked Moira attribution footer to every public HTML page only', async () => {
    const routes = await readRoutes();
    for (const route of routes.filter((candidate) => candidate.kind === 'page')) {
      const source = await readFile(path.join(firstSite, route.href), 'utf8');
      expect(source.match(/data-site-attribution(?:[ >])/gu), route.href).toHaveLength(1);
      expect(source, route.href).toContain(
        '<a href="https://moira-mcp.com/" aria-label="Made with Moira">Made with Moira</a>',
      );
      expect(source.indexOf('<footer class="site-attribution"'), route.href).toBeGreaterThan(
        source.lastIndexOf('</main>'),
      );
    }
    for (const route of routes.filter((candidate) => candidate.kind === 'copy')) {
      const source = await readFile(path.join(firstSite, route.href), 'utf8');
      expect(source, route.href).not.toContain('data-site-attribution');
    }
    expect(await readFile(standalonePage, 'utf8')).not.toContain('data-site-attribution');
  });

  it('stages the public repeat-review route with its declared prior handoff', async () => {
    const html = await readFile(
      path.join(firstSite, 'examples/review-workspace/index.html'),
      'utf8',
    );
    expect(html).toContain('data-prior-review="true"');
    expect(html).toContain('&quot;reportStatus&quot;:&quot;stale&quot;');
    expect(html).toContain('Explain why this evidence supports the release conclusion.');
    expect(html).toContain('Added the missing comparison and linked it to the conclusion.');
    const [stagedReview, canonicalReview] = await Promise.all([
      readFile(path.join(firstSite, 'examples/review-workspace/prior-review.json')),
      readFile(path.join(repositoryRoot, 'examples/review-workspace/prior-review.json')),
    ]);
    expect(stagedReview.equals(canonicalReview), 'prior-review.json').toBe(true);
  });

  it('stages a page with its previous edition named by since as a page with the change layer', async () => {
    const [first, second] = await Promise.all(
      ['edition-1', 'edition-2'].map((edition) =>
        readFile(path.join(firstSite, `examples/capability-tour/${edition}/index.html`), 'utf8'),
      ),
    );
    // Ловит: маршрут с `since` собирается как обычная страница, и слоя изменений на сайте нет.
    expect(second).toContain('data-edition-change');
    expect(first).not.toContain('data-edition-change');
  });

  it('rejects since on a route that is not a page build', async () => {
    const root = await createSiteFixture('since-on-copy', {
      routes: [
        { ...fixtureSkillRoute, since: '../skills/agentic-report/SKILL.md' } as SiteRoute,
        fixtureReleaseRoute,
      ],
    });
    await expect(
      stageSite({ output: path.join(root, 'public-site'), revision, repositoryRoot: root }),
    ).rejects.toThrow(/may use since only for a page build/u);
  });

  it('copies direct documentation and skill bytes and records every staged hash', async () => {
    const routes = await readRoutes();
    const release = await readRelease();
    expect(release).toMatchObject({
      contractVersion: 1,
      package: {
        name: repositoryPackageMetadata.name,
        version: repositoryPackageMetadata.version,
        engines: repositoryPackageMetadata.engines,
      },
      sourceRevision: revision,
      skill: { version: repositoryPackageMetadata.version, license: 'MIT' },
    });
    expect(release.routes).toHaveLength(routes.length - 1);
    const actualFiles = (await listFiles(firstSite)).filter((file) => file !== 'release.json');
    expect(release.files.map((file) => file.path)).toEqual(actualFiles);

    for (const file of release.files) {
      const bytes = await readFile(path.join(firstSite, ...file.path.split('/')));
      expect(file.bytes).toBe(bytes.byteLength);
      expect(file.sha256).toBe(sha256(bytes));
    }
    for (const route of routes.filter((candidate) => candidate.kind === 'copy')) {
      const canonical = path.resolve(repositoryRoot, 'website', route.source);
      const [stagedBytes, canonicalBytes] = await Promise.all([
        readFile(path.join(firstSite, route.href)),
        readFile(canonical),
      ]);
      expect(stagedBytes.equals(canonicalBytes), route.href).toBe(true);
    }
    expect(release.skill.sha256).toBe(
      sha256(await readFile(path.join(repositoryRoot, 'skills/agentic-report/SKILL.md'))),
    );
  }, 20_000);

  it('keeps package, skill, OpenAI, Claude, and community distribution identity synchronized', async () => {
    const packageMetadata = repositoryPackageMetadata;
    const skillSource = await readFile(
      path.join(repositoryRoot, 'skills/agentic-report/SKILL.md'),
      'utf8',
    );
    const skillFrontmatter = parseYaml(
      skillSource.match(/^---\n([\s\S]*?)\n---\n/u)?.[1] ?? '',
    ) as {
      readonly name: string;
      readonly license: string;
      readonly metadata: {
        readonly version: string;
        readonly homepage: string;
        readonly compatibility: string;
      };
    };
    const openAiPlugin = JSON.parse(
      await readFile(path.join(repositoryRoot, '.codex-plugin/plugin.json'), 'utf8'),
    ) as {
      readonly name: string;
      readonly version: string;
      readonly license: string;
      readonly skills: string;
    };
    const claudePlugin = JSON.parse(
      await readFile(path.join(repositoryRoot, '.claude-plugin/plugin.json'), 'utf8'),
    ) as {
      readonly name: string;
      readonly version: string;
      readonly license: string;
      readonly skills: string;
    };
    const marketplace = JSON.parse(
      await readFile(path.join(repositoryRoot, '.claude-plugin/marketplace.json'), 'utf8'),
    ) as {
      readonly version: string;
      readonly plugins: readonly {
        readonly name: string;
        readonly version: string;
        readonly source: string;
      }[];
    };

    expect(skillFrontmatter).toMatchObject({
      name: 'agentic-report',
      license: 'MIT',
      metadata: { version: packageMetadata.version, homepage: packageMetadata.homepage },
    });
    expect(packageMetadata.version).toMatch(/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/u);
    const minimumNodeVersion = packageMetadata.engines.node.match(/^>=(\d+\.\d+\.\d+)$/u)?.[1];
    expect(minimumNodeVersion).toBeDefined();
    expect(skillFrontmatter.metadata.compatibility).toContain(
      `Node.js ${minimumNodeVersion} or newer`,
    );
    for (const plugin of [openAiPlugin, claudePlugin]) {
      expect(plugin).toMatchObject({
        name: 'agentic-report',
        version: packageMetadata.version,
        license: 'MIT',
        skills: './skills/',
      });
    }
    expect(marketplace.version).toBe(packageMetadata.version);
    expect(marketplace.plugins).toEqual([
      expect.objectContaining({
        name: 'agentic-report',
        version: packageMetadata.version,
        source: './',
      }),
    ]);
    for (const [publicSource, source] of [
      ['skills/agentic-report/SKILL.md', skillSource],
      [
        'website/docs/agent/index.md',
        await readFile(path.join(repositoryRoot, 'website/docs/agent/index.md'), 'utf8'),
      ],
      ['website/llms.txt', await readFile(path.join(repositoryRoot, 'website/llms.txt'), 'utf8')],
    ] as const) {
      // A runnable quick start may use the installed CLI. An explicit pin must never select a different release.
      expect(source, publicSource).toMatch(/\bagentic-report(?:@[\w.-]+)? build /u);
      for (const pin of source.matchAll(/\bagentic-report@(\d+\.\d+\.\d+)/gu)) {
        expect(pin[1], publicSource).toBe(packageMetadata.version);
      }
    }
  });

  it('publishes every reference and script of the skill beside SKILL.md', async () => {
    const published = new Set(await listFiles(firstSite));
    for (const folder of ['references', 'scripts']) {
      const files = await readdir(path.join(repositoryRoot, 'skills/agentic-report', folder));
      expect(files.length, folder).toBeGreaterThan(0);
      for (const file of files) {
        const href = `skills/agentic-report/${folder}/${file}`;
        expect(published.has(href), href).toBe(true);
        expect(await readFile(path.join(firstSite, ...href.split('/')), 'utf8')).toBe(
          await readFile(path.join(repositoryRoot, href), 'utf8'),
        );
      }
    }
  });

  it('contains no internal workflow paths, workstation paths, credential assignments, or authority claims', async () => {
    // Public variable names explain attachment; assigning a concrete identity exposes a session.
    const sessionAssignment = /\bCODEX_(?:THREAD|SESSION)_ID["'`]*\s*[:=]\s*["'`]*[^\s"'`]+/u;
    expect('Use CODEX_THREAD_ID or CODEX_SESSION_ID from the current environment.').not.toMatch(
      sessionAssignment,
    );
    for (const exposed of [
      'CODEX_THREAD_ID=private-session',
      '"CODEX_SESSION_ID": "private-session"',
      '`CODEX_THREAD_ID` = `private-session`',
    ]) {
      expect(exposed).toMatch(sessionAssignment);
    }
    const publicFiles = await listFiles(firstSite);
    for (const file of publicFiles) {
      const source = await readFile(path.join(firstSite, ...file.split('/')), 'utf8');
      expect(source).not.toMatch(/(?:\/Users\/|moira-ws|agent_temp_files_local)/u);
      expect(source).not.toMatch(sessionAssignment);
      expect(source).not.toMatch(/(?:api[_-]?key|token|password|secret)\s*[:=]\s*[^\s"']+/iu);
      expect(source).not.toMatch(
        /(?:official|curated|verified)\s+(?:OpenAI|Anthropic|skills\.sh)/iu,
      );
    }
  });

  it('rejects route and source escapes and direct-file symlinks at the production staging boundary', async () => {
    const hostileCases: readonly {
      readonly name: string;
      readonly route: SiteRoute;
      readonly expected: RegExp;
      readonly prepare?: (root: string) => Promise<void>;
    }[] = [
      {
        name: 'route-workflow-field',
        route: { ...fixtureSkillRoute, owner: 'unit-5' } as SiteRoute,
        expected: /not a complete public route declaration/u,
      },
      {
        name: 'route-escape',
        route: { ...fixtureSkillRoute, href: '../escaped.md' },
        expected: /href escapes its root/u,
      },
      {
        name: 'source-escape',
        route: { ...fixtureSkillRoute, source: '../../outside.md' },
        expected: /source escapes the repository root/u,
      },
      {
        name: 'direct-symlink',
        route: { ...fixtureSkillRoute, source: 'direct-skill.md' },
        expected: /Direct source is not a regular file/u,
        prepare: async (root) =>
          symlink(
            '../skills/agentic-report/SKILL.md',
            path.join(root, 'website/direct-skill.md'),
            'file',
          ),
      },
      {
        name: 'page-source-symlink-escape',
        route: {
          id: 'external-page',
          href: 'external/index.html',
          source: 'external-page',
          kind: 'page',
        },
        expected: /source resolves outside the repository root/u,
        prepare: async (root) => {
          const external = `${root}-outside`;
          await rm(external, { recursive: true, force: true });
          await mkdir(external, { recursive: true });
          await writeFile(
            path.join(external, 'report.md'),
            '---\ncontractVersion: 2\ntitle: External page\n---\n\n# External page\n',
          );
          await symlink(external, path.join(root, 'website/external-page'), 'dir');
        },
      },
    ];

    for (const hostileCase of hostileCases) {
      const routes =
        hostileCase.route.kind === 'page'
          ? [fixtureSkillRoute, hostileCase.route, fixtureReleaseRoute]
          : [hostileCase.route, fixtureReleaseRoute];
      const root = await createSiteFixture(hostileCase.name, {
        routes,
      });
      await hostileCase.prepare?.(root);
      const output = path.join(root, 'public-site');
      await expect(stageSite({ output, revision, repositoryRoot: root })).rejects.toThrow(
        hostileCase.expected,
      );
      await expect(lstat(output)).rejects.toMatchObject({ code: 'ENOENT' });
    }
  });

  it('preserves an existing destination instead of merging or replacing it', async () => {
    const root = await createSiteFixture('existing-destination');
    const output = path.join(root, 'public-site');
    const marker = path.join(output, 'owner.txt');
    await mkdir(output);
    await writeFile(marker, 'preserve me\n');

    await expect(stageSite({ output, revision, repositoryRoot: root })).rejects.toThrow(
      /must not already exist/u,
    );
    expect(await readFile(marker, 'utf8')).toBe('preserve me\n');
    expect(await readdir(output)).toEqual(['owner.txt']);
  });

  it('rejects divergent package and skill versions before creating a staging candidate', async () => {
    const root = await createSiteFixture('version-mismatch', { skillVersion: '9.9.9' });
    const output = path.join(root, 'public-site');

    await expect(stageSite({ output, revision, repositoryRoot: root })).rejects.toThrow(
      /Skill and package versions differ/u,
    );
    expect((await readdir(root)).filter((entry) => entry.includes('agentic-report-site'))).toEqual(
      [],
    );
  });

  it('removes its private candidate when a generated-route contract fails after staging begins', async () => {
    const invalidGenerated = {
      ...fixtureReleaseRoute,
      id: 'not-release',
      href: 'other.json',
    } as SiteRoute;
    const root = await createSiteFixture('generated-route-failure', {
      routes: [fixtureSkillRoute, invalidGenerated],
    });
    const output = path.join(root, 'public-site');

    await expect(stageSite({ output, revision, repositoryRoot: root })).rejects.toThrow(
      /Unknown generated route/u,
    );
    await expect(lstat(output)).rejects.toMatchObject({ code: 'ENOENT' });
    expect((await readdir(root)).filter((entry) => entry.includes('agentic-report-site'))).toEqual(
      [],
    );
  });
});
