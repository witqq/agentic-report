import { copyFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildReport, inspectReview } from '../../dist/node/index.js';
import { expect, test } from './fixtures.js';

test('changing the first playable file invalidates the recording even when the fallback remains identical', async ({
  page,
}, info) => {
  const input = info.outputPath('sources');
  await mkdir(input, { recursive: true });
  const take = path.join(input, 'first.webm');
  await copyFile('tests/fixtures/video/codecs/vp9-opus.webm', take);
  await copyFile('tests/fixtures/video/codecs/h264-aac.mp4', path.join(input, 'last.mp4'));
  await writeFile(
    path.join(input, 'report.md'),
    '---\nreview: true\n---\n# Recordings\n\n::video{src="last.mp4" sources="first.webm" mode="manual" id="take" caption="Tower"}',
  );
  const since = info.outputPath('before');
  await buildReport({ input, output: since, format: 'directory' });
  await page.goto(pathToFileURL(path.join(since, 'index.html')).href);
  await expect
    .poll(() => page.locator('video').evaluate((node) => (node as HTMLVideoElement).currentSrc))
    .toMatch(/first\..*\.webm$/u);
  await page.locator('[data-review-media=video]').click();
  await page.locator('[data-review-message]').fill('Watch the first frame.');
  await page.locator('[data-review-add-message]').click();
  await page.locator('[data-review-popover-close]').click();
  await page.locator('[data-review-toggle]').click();
  const download = page.waitForEvent('download');
  await page.locator('[data-review-export]').click();
  const review = 'review.json';
  const file = path.join(input, review);
  await (await download).saveAs(file);
  expect((await inspectReview({ input, review })).threads[0]?.binding).toBe('exact');
  await copyFile('tests/fixtures/video/codecs/vp9-silent-opus.webm', take);
  const output = info.outputPath('after.html');
  const result = await buildReport({ input, output, since });
  expect.soft((await inspectReview({ input, review })).threads[0]?.binding).toBe('missing');
  expect.soft(result.changes?.totals.changed).toBe(1);
  await page.goto(pathToFileURL(output).href);
  await page.locator('[data-review-toggle]').click();
  await page.locator('[data-review-import]').setInputFiles(file);
  await expect(page.locator('[data-review-prior-list]')).toContainText('Watch the first frame.');
  await expect(page.locator('[data-review-prior-open]')).toHaveCount(0);
});
