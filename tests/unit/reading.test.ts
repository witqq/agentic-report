import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildReport, inspectReport } from '../../src/index.js';
import { createTestWorkspace, removeTestWorkspace } from '../helpers/workspace.js';

async function page(text: string, run: (input: string, output: string) => Promise<void>) {
  const root = await createTestWorkspace('reading');
  try {
    const input = path.join(root, 'report.md');
    await writeFile(input, `---\ntitle: Reading\n---\n${text}\n`);
    await run(input, path.join(root, 'index.html'));
  } finally {
    await removeTestWorkspace(root);
  }
}

describe('composition inspection', () => {
  it('points to the actual lines of both functions in the shipped module', async () => {
    const input = 'examples/directed-code-execution/report.md';
    const module = (await readFile('dist/node/composition.js', 'utf8')).split('\n');
    const source = await readFile(input, 'utf8');
    for (const [composition, operation] of [
      ['address', 'return slot'],
      ['source-lines', 'Number(n) + lineStart - 1'],
    ] as const) {
      const { state } = await inspectReport({ input, composition, at: 'b2+1' });
      const selected = state.objects.find((o) => o.focus);
      expect(source).toContain(`dist/node/composition.js:${selected?.lineStart}`);
      expect(module[Number(selected?.sourceLines?.slice(1)) - 1]).toContain(operation);
    }
  });
  it('resolves an excerpt to its original line without returning the full source or unrelated stages', async () => {
    await page(
      `::::composition{id="branch" kind="decision"}
:::object{id="rule" role="code" lineStart="6"}

\`\`\`js
const rate = count >= 20 ? 3 : 4;
return count * rate;
\`\`\`
:::
::cue{at="b2" action="focus" target="rule" lines="1" expression="count >= 20"}
::::
::::composition{id="elsewhere"}
:::object{id="irrelevant"}
Private
:::
::::`,
      async (input) => {
        const result = await inspectReport({ input, composition: 'branch', at: 'b2+1' });
        expect(result).toMatchObject({
          basis: 'source',
          composition: { id: 'branch', kind: 'decision' },
          state: {
            seconds: 4,
            objects: [
              {
                address: 'rule',
                role: 'code',
                focus: true,
                sourceLines: 'L6',
                expression: 'count >= 20',
              },
            ],
          },
        });
        expect(JSON.stringify(result)).not.toMatch(/irrelevant|count \* rate|catalog/);
        await expect(inspectReport({ input, composition: 'missing' })).rejects.toMatchObject({
          diagnostic: { code: 'COMPOSITION_NOT_FOUND' },
        });
      },
    );
  });
  it('shows which owner keeps the original after a trace, a copy and a transfer', async () => {
    await page(
      `:::::composition{id="example"}
::::object{id="owner"}
:::slot{id="token"}
A private value
:::
::::
:::object{id="peer"}
Waiting
:::
::cue{at="0" action="trace" target="owner" to="peer"}
::cue{at="2" action="copy" target="owner" slot="token" to="peer"}
::cue{at="4" action="transfer" target="owner" slot="token" to="peer"}
:::::`,
      async (input) => {
        for (const [at, initial, destination] of [
          ['1', true, 'peer'],
          ['3', true, 'owner:token'],
          ['final', false, 'owner:token'],
        ] as const) {
          const result = await inspectReport({ input, composition: 'example', at });
          expect(result.state.objects).toMatchObject([
            { address: 'owner' },
            {
              address: 'owner:token',
              content: initial ? { source: 'owner:token' } : { empty: true },
            },
            { address: 'peer', content: { source: destination } },
          ]);
          expect(JSON.stringify(result)).not.toContain('private value');
        }
      },
    );
  });
});

it('leaves a gap between measurements while retaining a measured zero in the drawing and table', async () => {
  const chart = `::::chart{title="Meter" description="Readings" type="line" y-label="L"}
:::series{label="Tank"}
::point{label="Early" value="0"}
::point{label="Middle" missing="true"}
::point{label="Late" value="10"}
:::
::::`;
  await page(chart, async (input, output) => {
    await buildReport({ input, output });
    const html = await readFile(output, 'utf8');
    expect(html).toMatch(/<td[^>]*>0<\/td>/u);
    expect(html).toMatch(/<td[^>]*>No data<\/td>/u);
    expect(html.match(/<circle[^>]*semantic-point/gu)).toHaveLength(2);
    expect(html).not.toContain('<polyline');
    const gap = await readFile(input, 'utf8');
    await writeFile(input, gap.replace('missing="true"', 'value="0"'));
    await buildReport({ input, output, since: output });
    expect(await readFile(output, 'utf8')).toContain('No data → 0');
    await writeFile(input, gap);
    await buildReport({ input, output, since: output });
    expect(await readFile(output, 'utf8')).toContain('0 → No data');
  });
  for (const invalid of [
    chart.replace('missing="true"', 'missing="true" value="0"'),
    chart.replace('type="line"', 'type="pie"'),
    chart.replace('missing="true"', ''),
  ]) {
    await page(invalid, async (input) => {
      await expect(inspectReport({ input })).rejects.toMatchObject({
        diagnostic: { code: 'INVALID_VISUALIZATION_DATA' },
      });
    });
  }
});
