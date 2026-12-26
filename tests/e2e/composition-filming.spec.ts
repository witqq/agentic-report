import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildReport } from '../../dist/node/index.js';
import { expect, test } from './fixtures.js';

test('only a whole, externally bound composition loses its reader controls, including a copied body', async ({
  page,
}, info) => {
  const root = info.outputPath('film');
  await mkdir(root, { recursive: true });
  const input = path.join(root, 'report.md'),
    output = path.join(root, 'page.html');
  const scene = (id: string) =>
    [
      ':::::composition{id="' + id + '"}',
      '::::object{id="sample"}',
      '```ts',
      'const answer = 42;',
      '```',
      ':::copyable',
      'Read this.',
      ':::',
      '::::',
      '::::object{id="result"}',
      'Waiting.',
      '::::',
      '::cue{at="1" action="copy" target="sample" to="result"}',
      ':::::',
    ].join('\n');
  await writeFile(
    input,
    '---\nreview: true\n---\n# Objects\n\n' + scene('first') + '\n\n' + scene('other'),
  );
  await buildReport({ input, output });
  await page.addInitScript(() => {
    window.__clock = {
      seek: (seconds) => window.renderAt?.(seconds),
      now: () => 0,
      realNow: () => performance.now(),
    };
  });
  await page.goto(pathToFileURL(output).href);
  const first = page.locator('[data-composition-id="first"]');
  const other = page.locator('[data-composition-id="other"]');
  await expect(first.locator('[data-copy-code]').first()).toBeVisible();
  await page.evaluate(() => {
    window.__reportComposition?.bind(Number, 'first', true);
    window.__clock?.seek(2);
  });
  await expect(first.locator('[data-copy-code]')).toHaveCount(2);
  await expect(first.locator('[data-copy-prose]')).toHaveCount(2);
  await expect(
    first.locator(':is([data-copy-code],[data-copy-prose],[data-review-media]):visible'),
  ).toHaveCount(0);
  await expect(other.locator('[data-copy-code]').first()).toBeVisible();
  await page.evaluate(() => window.__reportComposition?.bind(Number, 'other', true));
  await expect(first.locator('[data-copy-prose]').first()).toBeVisible();
  await page.evaluate(() => window.__reportComposition?.bind(Number, 'other'));
  await expect(other.locator('[data-copy-code]').first()).toBeVisible();
});
