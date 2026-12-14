/**
 * Page data (`data` in the manifest): values and repeated blocks from confined JSON files, settled when
 * the page builds, and control values that fail the build at their line. Each test names the defect it
 * catches.
 */
import { cp, mkdir, readFile, symlink, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { buildReport } from '../../src/core/compiler.js';
import { inspectReport, validateReport } from '../../src/core/analyze-report.js';
import type { Diagnostic } from '../../src/contracts.js';
import { AgenticReportError } from '../../src/diagnostics.js';
import { createTestWorkspace, removeTestWorkspace } from '../helpers/workspace.js';

const workspaces: string[] = [];

afterEach(async () => {
  await Promise.all(workspaces.splice(0).map(removeTestWorkspace));
});

const RUN = {
  id: 96,
  status: 'done',
  title: 'Nightly <b>run</b> :::callout',
  findings: 0,
  empty: null,
  blocks: [
    { title: 'Plan', items: 3, status: 'accepted' },
    { title: 'Review', items: 9, status: 'returned' },
  ],
  tags: ['api', 'web'],
};

async function page(
  body: string,
  data: Readonly<Record<string, unknown>> = { 'data/run.json': RUN },
  frontmatter = 'data: [data/run.json]',
): Promise<string> {
  const workspace = await createTestWorkspace('page-data');
  workspaces.push(workspace);
  for (const [file, value] of Object.entries(data)) {
    await mkdir(path.dirname(path.join(workspace, file)), { recursive: true });
    await writeFile(
      path.join(workspace, file),
      typeof value === 'string' ? value : `${JSON.stringify(value, null, 2)}\n`,
    );
  }
  await writeFile(
    path.join(workspace, 'report.md'),
    `---\ntitle: Data page\n${frontmatter}\n---\n\n${body}`,
  );
  return workspace;
}

async function html(workspace: string): Promise<string> {
  const output = path.join(workspace, 'out.html');
  await buildReport({ input: workspace, output });
  const text = await readFile(output, 'utf8');
  const start = text.indexOf('<main');
  return text.slice(start === -1 ? 0 : start);
}

async function failure(workspace: string): Promise<readonly Diagnostic[]> {
  try {
    await validateReport({ input: workspace });
  } catch (error) {
    if (error instanceof AgenticReportError)
      return [error.diagnostic, ...(error.diagnostic.related ?? [])];
    throw error;
  }
  throw new Error('The page validated.');
}

describe('page data', () => {
  it('does not validate a failed repetition as a point or slide, but keeps independent errors', async () => {
    const source = [
      ':::::chart{title="Run" description="Counts" type="bar"}',
      '::::series{label="Rows"}',
      ':::each{in="run.rows" as="row"}',
      '::point{label="{{row.name}}" value="{{row.minutes}}"}',
      ':::',
      '::::',
      ':::::',
      '',
      ':::::deck{title="Summary"}',
      '::::each{in="run.rows" as="row"}',
      ':::slide',
      '## Heading',
      'Text.',
      ':::',
      '::::',
      ':::::',
      '',
      '::expect{data="run.absent" equals="x"}',
    ].join('\n');
    const issues = await failure(await page(source));
    const extra =
      source.replace(
        '::::\n:::::\n',
        '::::\n::::series{label="Other"}\n::point{label="A"}\n::::\n:::::\n',
      ) +
      '\n\n:::section{title="Time" transition="staged"}\n::plot{title="Time" description="Times" data="run.rows" label="name" value="minutes"}\n:::';
    const independent = await failure(await page(extra));
    expect(
      independent.filter((issue) => issue.code !== 'DATA_PATH_MISSING').map((issue) => issue.code),
    ).toEqual(['INVALID_VISUALIZATION_DATA', 'INVALID_DIRECTIVE_ATTRIBUTE']);
    expect(issues.map((issue) => issue.code)).toEqual([
      'DATA_PATH_MISSING',
      'DATA_PATH_MISSING',
      'DATA_PATH_MISSING',
    ]);
    await validateReport({
      input: await page(source, {
        'data/run.json': {
          rows: [
            { name: 'Plan', minutes: 1 },
            { name: 'Review', minutes: 2 },
          ],
          absent: 'x',
        },
      }),
    });
  });
  it('reports both languages without turning the caption under a rejected plot into a new error', async () => {
    const root = await createTestWorkspace('localized-data');
    workspaces.push(root);
    await cp(path.resolve('examples/run-report'), root, { recursive: true });
    const output = path.join(root, 'out.html');
    await buildReport({ input: root, output });
    const before = await readFile(output);
    const file = path.join(root, 'data/run.json');
    const data = JSON.parse(await readFile(file, 'utf8'));
    delete data.stages[0].title.en;
    delete data.stages[1].title.ru;
    delete data.stages[2].minutes;
    await writeFile(file, JSON.stringify(data));
    const issues = await failure(root);
    expect(
      issues
        .filter((issue) => issue.code === 'PLOT_FIELD_INVALID')
        .map((issue) => [path.basename(issue.source?.file ?? ''), issue.details?.path]),
    ).toEqual([
      ['report.md', 'run.stages.0.title.en'],
      ['report.md', 'run.stages.2.minutes'],
      ['report.ru.md', 'run.stages.1.title.ru'],
      ['report.ru.md', 'run.stages.2.minutes'],
    ]);
    expect(issues.some((issue) => issue.code === 'SOURCE_LINE_WITHOUT_BLOCK')).toBe(false);
    await expect(buildReport({ input: root, output })).rejects.toBeInstanceOf(AgenticReportError);
    expect(await readFile(output)).toEqual(before);
    const orphan = await failure(await page('::source-line[Local export]\n'));
    expect(orphan.map((issue) => issue.code)).toContain('SOURCE_LINE_WITHOUT_BLOCK');
  });
  it('updates a plot from data, keeps zero and refuses a missing row field before replacement', async () => {
    const source =
      '::plot{title="Run" description="Minutes at each step" data="run.blocks" label="title" value="items" unit="min"}';
    const workspace = await page(source);
    const file = path.join(workspace, 'data/run.json');
    const before = await html(workspace);
    expect(before).toMatch(/data-chart-point="2"[^>]*>9<\/td>/u);
    await writeFile(file, JSON.stringify({ blocks: [{ title: '<b>{{run.id}}</b>', items: 0 }] }));
    const updated = await html(workspace);
    expect(updated).toMatch(/data-chart-point="1"[^>]*>0<\/td>/u);
    expect(updated).toContain('&lt;b&gt;{{run.id}}&lt;/b&gt;');
    await writeFile(
      file,
      JSON.stringify({ blocks: [{ title: 'first' }, { title: 'second', items: null }] }),
    );
    const errors = await failure(workspace);
    expect(errors.map((d) => d.details?.path)).toEqual([
      'run.blocks.0.items',
      'run.blocks.1.items',
    ]);
    expect(errors[0]).toMatchObject({ source: { line: 6 }, details: { dataFile: file } });
    await expect(html(workspace)).rejects.toMatchObject({
      diagnostic: { code: 'PLOT_FIELD_INVALID' },
    });
    expect(await readFile(path.join(workspace, 'out.html'), 'utf8')).toContain(updated);
  });
  it('locates invalid measures across repeated plots without echoing JSON values', async () => {
    const report = await page(
      [
        '::expect{data="run.private" equals="valid"}',
        '::plot{title="Run" description="Test" data="run.groups" label="name" value="{{run.private}}"}',
        '',
        ':::each{in="run.groups" as="group"}',
        '::plot{title="Run" description="Test" data="group.rows" label="name" value="minutes"}',
        ':::',
      ].join('\n'),
      {
        'data/run.json': {
          private: 'privateMarker',
          groups: [
            { rows: [{ name: 'a', minutes: 1.12345 }, { name: 'b' }] },
            { rows: [{ name: 'c' }] },
          ],
        },
      },
    );
    const errors = await failure(report);
    expect(JSON.stringify(errors)).not.toContain('privateMarker');
    expect(errors.map((error) => error.details?.path)).toEqual([
      'run.private',
      undefined,
      'run.groups.0.rows.0.minutes',
      'run.groups.0.rows.1.minutes',
      'run.groups.1.rows.0.minutes',
    ]);
  });

  it('locates repeated labels, negative slices and all-zero data after chart expansion', async () => {
    const root = await page(
      ':::each{in="run.groups" as="item"}\n::plot{title="Run" description="Times" data="item.rows" label="name" value="minutes" type="pie"}\n:::',
      {
        'data/run.json': {
          groups: [
            {
              rows: [
                { name: 'privateMarker', minutes: -1 },
                { name: 'privateMarker', minutes: 1 },
              ],
            },
            { rows: [{ name: 'privateMarker', minutes: 0 }] },
          ],
        },
      },
    );
    const errors = await failure(root);
    expect(JSON.stringify(errors)).not.toContain('privateMarker');
    expect(errors.map((error) => error.details?.path).sort()).toEqual([
      'run.groups.0.rows.0.minutes',
      'run.groups.0.rows.0.name',
      'run.groups.0.rows.1.name',
      'run.groups.1.rows',
    ]);
    for (const error of errors)
      expect(error.details?.dataFile).toBe(path.join(root, 'data/run.json'));
  });

  it('preserves the data address of each failing control in repeated groups', async () => {
    const root = await page(
      ':::each{in="run.blocks" as="row"}\n::expect{data="row.items" min="10"}\n\n{{row.absent}}\n:::\n',
    );
    const issues = await failure(root);
    expect(issues.map((issue) => issue.details?.path).sort()).toEqual([
      'run.blocks.0.absent',
      'run.blocks.0.items',
      'run.blocks.1.absent',
      'run.blocks.1.items',
    ]);
    expect(issues.map((issue) => issue.details?.dataFile)).toEqual(
      Array(4).fill(path.join(root, 'data/run.json')),
    );
  });
  it('keeps long Markdown bodies and anchors inside their own cards', async () => {
    const result = await html(
      await page(
        ':::cards\n### First\nA paragraph.\n\nAnother **point**.\n\n### Last\n- One\n- Two\n:::\n',
      ),
    );
    const cards = [
      ...result.matchAll(/<article class="semantic-card"[^>]*>([\s\S]*?)<\/article>/gu),
    ].map((match) => match[1]);
    expect(cards).toHaveLength(2);
    expect(cards[0]).toContain('id="first"');
    expect(cards[0]).toContain('<strong>point</strong>');
    expect(cards[1]).toContain('id="last"');
    expect(cards[1]).toContain('Two');
    const changed = await page(':::cards\n### First\nOne\n:::\n');
    const before = await html(changed);
    await writeFile(
      path.join(changed, 'report.md'),
      '---\ntitle: Data page\ndata: [data/run.json]\n---\n\n:::cards\n### First\nTwo\n:::\n',
    );
    const id = (s: string) => s.match(/data-semantic="card" data-review-target="([^"]+)"/u)?.[1];
    expect(id(before)).toBeDefined();
    expect(id(await html(changed))).not.toEqual(id(before));
  });
  // Defect: values never reach the page, or reach it only in text and not in attributes and code.
  it('substitutes values into text, directive attributes, code and link targets', async () => {
    const body = [
      'Run {{run.id}} is {{run.status}}; `id={{run.id}}`.',
      '',
      ':::callout{title="Run {{run.id}}"}',
      'Findings: {{ run.findings }}. First tag: {{run.tags.0}}.',
      ':::',
      '',
      '[Open run {{run.id}}](https://example.com/runs/{{run.id}})',
      '',
    ].join('\n');
    const out = await html(await page(body));
    expect(out).toContain('Run 96 is done; <code>id=96</code>.');
    expect(out).toContain('Run 96</p>');
    expect(out).toContain('Findings: 0. First tag: api.');
    expect(out).toContain('href="https://example.com/runs/96"');
    expect(out).not.toContain('{{');
  });

  // Defect: a value is parsed as Markdown, so data could open a directive or insert HTML.
  it('places a value as text: markup in the data stays literal and cannot inject', async () => {
    const out = await html(
      await page('Title: {{run.title}}\n\n:::callout{title="{{run.title}}"}\nBody.\n:::\n'),
    );
    expect(out).toContain('Title: Nightly &#x3C;b>run&#x3C;/b> :::callout');
    expect(out).not.toContain('<b>run</b>');
    // The only callout on the page is the authored one, carrying the value as its title text.
    expect(out.match(/semantic-callout/gu)?.length).toBe(1);
  });

  // Defect: each repeats nothing, repeats outside the list, or breaks the table into pieces.
  it('repeats a body per item, keeping one list and one table whole', async () => {
    const body = [
      ':::each{in="run.blocks" as="block"}',
      '1. **{{block.title}}**: {{block.items}} items',
      ':::',
      '',
      ':::each{in="run.blocks" as="block"}',
      '| Stage | Status |',
      '| --- | --- |',
      '| {{block.title}} | {{block.status}} |',
      ':::',
      '',
      ':::each{in="run.tags" as="tag"}',
      'Tag {{tag}}.',
      ':::',
      '',
    ].join('\n');
    const out = await html(await page(body));
    expect(out.match(/<ol[\s>]/gu)?.length).toBe(1);
    expect(out).toContain('<strong>Plan</strong>: 3 items');
    expect(out).toContain('<strong>Review</strong>: 9 items');
    expect(out.match(/<table/gu)?.length).toBe(1);
    expect(out.match(/<tr/gu)?.length).toBe(3);
    expect(out).toMatch(/<td[^>]*>returned<\/td>/u);
    expect(out).toContain('Tag api.');
    expect(out).toContain('Tag web.');
    expect(out).not.toContain('semantic-each');
  });

  // Defect: an expectation that never fails, or fails somewhere other than its own line.
  it('fails the build at the expectation when the data diverge, and passes when they agree', async () => {
    const agreeing = await page(
      '::expect{data="run.blocks" count="2"}\n::expect{data="run.status" equals="done"}\n::expect{data="run.tags" min="1"}\n::expect{data="run.findings" max="0"}\n\nText.\n',
    );
    await expect(validateReport({ input: agreeing })).resolves.toBeDefined();
    const diverging = await page(
      'Text.\n\n::expect{data="run.blocks" count="7"}\n\n::expect{data="run.status" equals="running"}\n',
    );
    const found = await failure(diverging);
    expect(found.map((diagnostic) => diagnostic.code)).toEqual([
      'DATA_EXPECTATION_FAILED',
      'DATA_EXPECTATION_FAILED',
    ]);
    expect(found[0]?.message).toContain('has 2 items; the page expects 7');
    expect(found[0]?.source?.line).toBe(8);
    expect(found[1]?.source?.line).toBe(10);
  });

  // Defect: a typo in a path or a missing field prints the placeholder or an empty string.
  it('refuses unknown names, missing fields, values without text and lists that are not lists', async () => {
    const found = await failure(
      await page(
        '{{rn.id}} {{run.nothing}} {{run.empty}} {{run.blocks}}\n\n:::each{in="run.status" as="x"}\nX\n:::\n',
      ),
    );
    expect(found.map((diagnostic) => diagnostic.code).sort()).toEqual([
      'DATA_NOT_A_LIST',
      'DATA_PATH_MISSING',
      'DATA_PATH_UNKNOWN',
      'DATA_VALUE_NOT_TEXT',
      'DATA_VALUE_NOT_TEXT',
    ]);
  });

  // Defect: code that shows the template syntax of another tool is rewritten or refused.
  it('leaves an unknown name in code as written', async () => {
    const out = await html(
      await page('```yaml\nimage: {{ .Values.image }}\nrun: {{run.id}}\n```\n'),
    );
    // The highlighter splits the line into spans; the braces and the name survive between them.
    expect(out).toMatch(/\{\{ <\/span><span[^>]*>\.Values\.image<\/span><span[^>]*> \}\}/u);
    expect(out).toMatch(/> 96</u);
  });

  // Defect: data read from outside the source root, or a file the page cannot address by name.
  it('confines data files to the source root and names them by their file name', async () => {
    const outside = await page('Text.\n', {}, 'data: [../run.json]');
    expect((await failure(outside))[0]?.code).toBe('INVALID_MANIFEST');
    const workspace = await page('Text.\n', { 'data/run.json': RUN });
    await symlink('/etc/hosts', path.join(workspace, 'data', 'link.json'));
    await writeFile(
      path.join(workspace, 'report.md'),
      '---\ntitle: Data page\ndata: [data/link.json]\n---\n\nText.\n',
    );
    expect((await failure(workspace))[0]?.code).toBe('DATA_OUTSIDE_SOURCE');
    const badName = await page('Text.\n', { 'data/Run_1.json': RUN }, 'data: [data/Run_1.json]');
    expect((await failure(badName))[0]?.code).toBe('DATA_FILE_INVALID');
    const invalid = await page('Text.\n', { 'data/run.json': '{"a": }' });
    const [broken] = await failure(invalid);
    expect(broken?.code).toBe('DATA_JSON_INVALID');
    expect(broken?.source?.file).toContain('run.json');
    const invalidText = await page('Text.', { 'data/run.json': 'privateMarker' });
    expect(JSON.stringify(await failure(invalidText))).not.toContain('privateMarker');
  });

  // Defect: each or expect silently render nothing on a page that forgot to declare its data.
  it('refuses each and expect on a page without data', async () => {
    const found = await failure(
      await page('::expect{data="run.blocks" count="2"}\n', {}, 'language: en'),
    );
    expect(found[0]?.code).toBe('DATA_NOT_DECLARED');
  });

  // Defect: a data file outside the source graph — its change would not change the report revision,
  // and a build could overwrite it as output.
  it('counts data files in the source graph', async () => {
    const workspace = await page('Run {{run.id}}.\n');
    const inspected = await inspectReport({ input: workspace });
    expect(JSON.stringify(inspected.sourceFiles)).toContain('data/run.json');
  });
});
