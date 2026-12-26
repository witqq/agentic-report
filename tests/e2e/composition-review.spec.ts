import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Page } from '@playwright/test';
import { buildReport } from '../../dist/node/index.js';
import type { ReviewArtifact } from '../../src/review/contract.js';
import { expect, test } from './fixtures.js';

async function open(
  page: Page,
  name: string,
  after = 'An ordinary paragraph after the scene.',
): Promise<void> {
  const root = path.resolve('test-results/composition-review', name);
  await mkdir(root, { recursive: true });
  const input = path.join(root, 'report.md');
  const output = path.join(root, 'page.html');
  await writeFile(
    input,
    `---
title: Review changing regions
language: en
review: true
motion: expressive
---
# Review changing regions

An ordinary paragraph before the scene.

::::composition{id="review-scene"}
:::object{id="source" title="Source region"}
Original source value.
:::
:::object{id="result" title="Receiving region"}
Inherited value.
:::
::cue{at="1" action="replace" target="result" value="Changed value"}
::cue{at="3" action="copy" target="source" to="result"}
::::

${after}
`,
  );
  await buildReport({ input, output });
  await page.addInitScript(() => {
    window.__agenticReportClock = 'manual';
  });
  await page.goto(pathToFileURL(output).href);
  await expect(page.locator('[data-review-toggle]')).toBeEnabled();
}

async function exportReview(page: Page): Promise<Buffer> {
  if ((await page.locator('[data-review-dialog]').getAttribute('open')) === null)
    await page.locator('[data-review-toggle]').click();
  const download = page.waitForEvent('download');
  await page.locator('[data-review-export]').click();
  const stream = await (await download).createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks);
}

for (const [kind, selector] of [
  ['quote', '.report-content article > p:first-of-type'],
  ['region', '[data-composition-object="result"] [data-composition-content] p'],
] as const) {
  // Reselecting first used to fork the thread. The old row then showed only the new messages.
  test(`a prior ${kind} keeps its thread through reselection and list replies in either order`, async ({
    page,
  }, info) => {
    const choose = async () => {
      await page.locator(selector).scrollIntoViewIfNeeded();
      await page.locator(selector).evaluate((element) => {
        const range = document.createRange();
        range.selectNodeContents(element);
        const selection = window.getSelection();
        selection?.removeAllRanges();
        selection?.addRange(range);
      });
      await page.locator('[data-review-selection-action]').click();
    };
    const reply = async (message: string) => {
      await page.locator('[data-review-message]').fill(message);
      await page.locator('[data-review-add-message]').click();
      await page.locator('[data-review-popover-close]').click();
    };
    const load = async (buffer: Buffer) => {
      await page.locator('[data-review-toggle]').click();
      await page
        .locator('[data-review-import]')
        .setInputFiles({ name: 'review.json', mimeType: 'application/json', buffer });
    };
    const name = `${info.project.name}-prior-${kind}`;
    await open(page, name);
    await choose();
    await reply('Original');
    const bytes = await exportReview(page);
    const original = JSON.parse(bytes.toString('utf8')) as ReviewArtifact;
    await open(page, name + '-edited', 'Only this paragraph changed.');
    const messages = page.locator('[data-review-thread-messages] li p');
    const old = page.locator('[data-review-prior-open]');
    const current = page.locator('[data-review-thread-open]');
    let split: Buffer | undefined;
    for (const first of ['selection', 'list'] as const) {
      await load(bytes);
      await expect(old).toHaveCount(1);
      if (first === 'selection') {
        await page.locator('[data-review-close]').click();
        await choose();
      } else await old.click();
      await expect(messages).toHaveText(['Original']);
      await reply('First reply');
      if (first === 'selection') {
        await page.locator('[data-review-toggle]').click();
        await expect(old).toHaveCount(0);
        await current.click();
      } else await choose();
      await expect(messages).toHaveText(['Original', 'First reply']);
      await reply('Second reply');
      const result = JSON.parse((await exportReview(page)).toString('utf8')) as ReviewArtifact;
      expect(result.threads).toHaveLength(1);
      const thread = result.threads[0];
      expect(thread?.id).toBe(original.threads[0]?.id);
      expect(thread?.segments).toHaveLength(2);
      expect(thread?.segments[0]).toEqual(original.threads[0]?.segments[0]);
      expect(thread?.segments[1]?.messages.map((m) => m.message)).toEqual([
        'First reply',
        'Second reply',
      ]);
      split = Buffer.from(
        JSON.stringify({
          ...result,
          threads: [...original.threads, { id: 'separate', segments: [thread?.segments[1]] }],
        }),
      );
      await page.reload();
    }
    // A file may already contain two threads for the same mapped subject.
    // Keep the old row readable and prevent it from addressing the other one.
    if (!split) throw new Error('Missing split review fixture.');
    await load(split);
    await expect(page.locator('[data-review-prior-list]')).toContainText('ambiguous');
    await expect(page.locator('[data-review-prior-list]')).toContainText('Original');
    await expect(old).toHaveCount(0);
    await current.click();
    await expect(messages).toHaveText(['First reply', 'Second reply']);
  });
}

// A syntactically valid current-frame quote is not a portable source anchor. This creates notes
// through real selection, then imports them on different frames of the same unchanged revision.
test('selected changed and copied values export stable region discussions across backward seeking', async ({
  page,
}, info) => {
  await open(page, `${info.project.name}-dynamic`);
  const result = page.locator('[data-composition-object="result"]');
  for (const [time, text, message] of [
    [2, 'Changed value', 'Check this changed value.'],
    [4, 'Original source value.', 'Check the copied value too.'],
  ] as const) {
    await page.evaluate((time) => window.__clock?.seek(time), time);
    const passage = result.locator('[data-composition-content] p');
    await expect(passage).toHaveText(text);
    await passage.evaluate(
      (element) =>
        new Promise<void>((resolve) => {
          document.addEventListener('selectionchange', () => resolve(), { once: true });
          const range = document.createRange();
          range.selectNodeContents(element);
          const selection = window.getSelection();
          selection?.removeAllRanges();
          selection?.addRange(range);
        }),
    );
    const action = page.locator('[data-review-selection-action]');
    await expect(action).toBeVisible();
    await expect(action).toHaveText('Open discussion for Receiving region');
    await action.click();
    await expect(page.locator('[data-review-editor-title]')).toHaveText(
      'Discussion for selected block',
    );
    await page.locator('[data-review-message]').fill(message);
    await page.locator('[data-review-add-message]').click();
    await page.locator('[data-review-popover-close]').click();
  }
  const bytes = await exportReview(page);
  const artifact = JSON.parse(bytes.toString('utf8')) as ReviewArtifact;
  expect(artifact.threads).toHaveLength(1);
  const segment = artifact.threads[0]?.segments[0];
  // The bounded scoped identity is SHA256 of the canonical ["review-scene", "result"] tuple.
  expect(segment?.target.stableKey).toBe(
    'directive:object:scoped-e16671fee49621af30b88f99305a6b37c2f5020448b4ae494b332cbe30a9cd2c',
  );
  expect(segment?.selection).toBeUndefined();
  expect(segment?.messages.map((message) => message.message)).toEqual([
    'Check this changed value.',
    'Check the copied value too.',
  ]);
  for (const time of [0, 2, 4, 0]) {
    await page.evaluate((time) => window.__clock?.seek(time), time);
    await page.locator('[data-review-import]').setInputFiles({
      name: 'region-discussion.json',
      mimeType: 'application/json',
      buffer: bytes,
    });
    await expect(page.locator('[data-review-error]')).toBeHidden();
    await page.locator('[data-review-thread-open]').click();
    await expect(page.locator('[data-review-thread-messages]')).toContainText('copied value too');
    await expect(page.locator('[data-review-editor-title]')).toHaveText(
      'Discussion for selected block',
    );
    await page.locator('[data-review-popover-close]').click();
    if ((await page.locator('[data-review-dialog]').getAttribute('open')) === null)
      await page.locator('[data-review-toggle]').click();
  }
});

// A note made with the state control must restore that state, even if a later
// note concerns the same object. Selecting text still discusses the whole region.
test('two state notes on one object restore different values after export and backward seeking', async ({
  page,
}, info) => {
  await open(page, `${info.project.name}-states`);
  const result = page.locator('[data-composition-object="result"]');
  for (const [time, message] of [
    [0, 'Check initial'],
    [2, 'Check replacement'],
  ] as const) {
    await page.evaluate((at) => window.__clock?.seek(at), time);
    await result.locator('[data-review-media="object"]').click();
    await page.locator('[data-review-message]').fill(message);
    await page.locator('[data-review-add-message]').click();
    await page.locator('[data-review-popover-close]').click();
  }
  const bytes = await exportReview(page);
  const artifact = JSON.parse(bytes.toString('utf8')) as ReviewArtifact;
  expect(artifact.threads.map((t) => t.segments[0]?.media)).toEqual([
    { object: 'result', time: 0 },
    { object: 'result', time: 2 },
  ]);
  await page.reload();
  await page.evaluate(() => window.__clock?.seek(4));
  await page.locator('[data-review-toggle]').click();
  await page
    .locator('[data-review-import]')
    .setInputFiles({ name: 'states.json', mimeType: 'application/json', buffer: bytes });
  for (const [index, text, message] of [
    [1, 'Changed value', 'Check replacement'],
    [0, 'Inherited value.', 'Check initial'],
  ] as const) {
    await page.locator('[data-review-thread-open]').nth(index).click();
    await expect(result.locator('[data-composition-content] p')).toHaveText(text);
    await expect(page.locator('[data-review-thread-messages] li')).toHaveCount(1);
    await expect(page.locator('[data-review-thread-messages]')).toContainText(message);
    await page.locator('[data-review-popover-close]').click();
    await page.locator('[data-review-toggle]').click();
  }
});

// Crossing a changing region cannot be described by one static quote, while ordinary prose keeps
// the existing precise selection contract and must not silently degrade to a whole-block note.
test('cross-region selections make no false anchor while ordinary prose retains exact selection', async ({
  page,
}, info) => {
  await open(page, `${info.project.name}-crossing`);
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        document.addEventListener('selectionchange', () => resolve(), { once: true });
        window.__clock?.seek(2);
        const start = document.querySelector(
          '[data-composition-object="result"] [data-composition-content] p',
        )?.firstChild;
        const end = [...document.querySelectorAll('.report-content article > p')].at(
          -1,
        )?.firstChild;
        if (!start || !end) throw new Error('Cross-region endpoints are absent.');
        const range = document.createRange();
        range.setStart(start, 0);
        range.setEnd(end, end.textContent?.length ?? 0);
        const selection = window.getSelection();
        selection?.removeAllRanges();
        selection?.addRange(range);
      }),
  );
  await expect(page.locator('[data-review-selection-action]')).toBeHidden();
  const paragraph = page.locator('.report-content article > p').first();
  await paragraph.evaluate(
    (element) =>
      new Promise<void>((resolve) => {
        document.addEventListener('selectionchange', () => resolve(), { once: true });
        const range = document.createRange();
        range.selectNodeContents(element);
        const selection = window.getSelection();
        selection?.removeAllRanges();
        selection?.addRange(range);
      }),
  );
  await page.locator('[data-review-selection-action]').click();
  await page.locator('[data-review-message]').fill('Ordinary precise note.');
  await page.locator('[data-review-add-message]').click();
  await page.locator('[data-review-popover-close]').click();
  const artifact = JSON.parse((await exportReview(page)).toString('utf8')) as ReviewArtifact;
  const segment = artifact.threads[0]?.segments[0];
  expect(segment?.selection?.quote).toBe('An ordinary paragraph before the scene.');
  expect(segment?.selection?.start.target.kind).toBe('markdown:paragraph');
  expect(segment?.selection?.end.offset).toBeGreaterThan(segment?.selection?.start.offset ?? -1);
});
