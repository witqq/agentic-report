import { copyFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Locator, Page } from '@playwright/test';
import { buildReport, inspectReview, parseReviewArtifact } from '../../dist/node/index.js';
import { expect, test } from './fixtures.js';

async function discuss(page: Page, control: Locator, message: string) {
  await control.click();
  await page.locator('[data-review-message]').fill(message);
  await page.locator('[data-review-add-message]').click();
  await page.locator('[data-review-popover-close]').click();
}

async function exportNotes(page: Page) {
  await page.locator('[data-review-toggle]').click();
  const download = page.waitForEvent('download');
  await page.locator('[data-review-export]').click();
  const stream = await (await download).createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks);
}

// Reordering views swaps the occurrence numbers and repeats the same source line.
// The original slide must open, with two separate moments on the recording.
test('review finds the right image and video moments after a repeated fragment switches order', async ({
  page,
}, info) => {
  const input = info.outputPath('source');
  await mkdir(input, { recursive: true });
  for (const file of ['poster.png', 'playback.webm'])
    await copyFile('tests/fixtures/video/' + file, path.join(input, file));
  const ref = '{{include: media.md#sample}}';
  const details = [':::section{title="Details" id="details"}', ref, ':::'].join('\n');
  const show = [
    ':::::deck{id="show"}',
    '::::slide{id="sample"}',
    'Discuss the still.',
    '',
    ref,
    '',
    ':::popover{title="Detail"}',
    'Check the angle.',
    ':::',
    '::::',
    ':::slide{id="next"}',
    'Second slide',
    ':::',
    ':::::',
  ].join('\n');
  const write = async (edited: boolean) => {
    await writeFile(
      path.join(input, 'report.md'),
      [
        '---',
        'review: true',
        'language: en',
        '---',
        '# Samples',
        '',
        edited ? details : show,
        '',
        edited ? show : details,
      ].join('\n'),
    );
    await writeFile(
      path.join(input, 'media.md'),
      [
        '<!-- fragment: sample -->',
        '![Still](poster.png)',
        '',
        `::video{id="recording" src="playback.webm" mode="manual" caption="${edited ? 'Updated' : 'Original'}"}`,
        '<!-- /fragment -->',
      ].join('\n'),
    );
  };
  await write(false);
  const output = info.outputPath('before.html');
  await buildReport({ input, output });
  await page.goto(pathToFileURL(output).href);
  const slide = page.locator('#sample');
  const player = slide.locator('video');
  // A focused textarea can sit behind the deck. Exercise the native top
  // layer and the mobile fallback, including hit testing and focus return.
  const fallback = info.project.name === 'mobile-chromium';
  if (fallback)
    await page.evaluate(() =>
      Object.defineProperty(document, 'fullscreenEnabled', { value: false }),
    );
  const full = page.locator('[data-deck-full-screen]');
  await full.click();
  await expect(
    page.locator(fallback ? '#show[data-deck-expanded]' : '#show:fullscreen'),
  ).toBeVisible();
  const imageButton = slide.locator('[data-review-media="image"]');
  await imageButton.press('Enter');
  const message = page.locator('[data-review-message]');
  await expect(message).toBeFocused();
  await message.click();
  await page.keyboard.type('Slide image');
  await page.locator('[data-review-add-message]').click();
  await page.locator('[data-review-popover-close]').click();
  await expect(imageButton).toBeFocused();
  await expect(slide).toBeVisible();
  await slide
    .getByText('Discuss the still.')
    .evaluate((el) => window.getSelection()?.selectAllChildren(el));
  await page.locator('[data-review-selection-action]').click();
  await message.click();
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-review-popover]')).toBeHidden();
  await expect(slide).toBeVisible();
  const trigger = slide.locator('[data-popover-trigger]');
  await trigger.click();
  const detail = page.getByText('Check the angle.');
  await detail.click({ trial: true });
  await trigger.press('ArrowRight');
  await expect(page.locator('#next')).toBeVisible();
  await expect(detail).toBeHidden();
  await page.locator('[data-deck-stage]').press('ArrowLeft');
  await expect(slide).toBeVisible();
  await full.click();
  await expect(full).toBeFocused();
  await discuss(page, page.locator('#details [data-review-media="image"]'), 'Details image');
  for (const time of [0.1, 0.3]) {
    await player.evaluate((video: HTMLVideoElement, at) => {
      video.currentTime = at;
    }, time);
    await discuss(page, slide.locator('[data-review-media="video"]'), 'Cut at ' + time);
  }
  const bytes = await exportNotes(page);
  const review = 'prior.json';
  await writeFile(path.join(input, review), bytes);
  const exported = parseReviewArtifact(JSON.parse(bytes.toString('utf8')));
  expect(exported.threads).toHaveLength(4);
  await copyFile(
    'tests/fixtures/authoring/corpus/landing-page/preview.png',
    path.join(input, 'poster.png'),
  );
  await write(true);
  const resolved = await inspectReview({ input, review });
  expect(resolved.reportStatus).toBe('stale');
  for (const thread of resolved.threads) {
    const part = thread.segments[0];
    expect(part?.currentMedia).toEqual(part?.segment.media);
    expect(part?.currentTarget?.stableKey).toBe(part?.segment.target.stableKey);
    expect(part?.currentTarget?.id).not.toBe(part?.segment.target.id);
  }
  const directory = info.outputPath('after');
  await buildReport({ input, output: directory, format: 'directory' });
  await page.goto(pathToFileURL(path.join(directory, 'index.html')).href);
  await page.locator('[data-review-toggle]').click();
  await page.locator('[data-review-import]').setInputFiles(path.join(input, review));
  const prior = page.locator('[data-review-prior-open]');
  await expect(prior).toHaveCount(4);
  for (const time of [0.3, 0.1]) {
    const text = 'Cut at ' + time;
    await prior.filter({ hasText: text }).click();
    await expect
      .poll(() => player.evaluate((el: HTMLVideoElement) => el.currentTime))
      .toBeCloseTo(time, 3);
    await expect(page.locator('[data-review-thread-messages] li')).toHaveCount(1);
    await expect(page.locator('[data-review-thread-messages]')).toContainText(text);
    await page.locator('[data-review-popover-close]').click();
    await page.locator('[data-review-toggle]').click();
  }
  await prior.filter({ hasText: 'Slide image' }).click();
  await expect(page.locator('[data-review-thread-messages]')).toContainText('Slide image');
  await page.locator('[data-review-message]').fill('New slide reply');
  await page.locator('[data-review-add-message]').click();
  await page.locator('[data-review-popover-close]').click();
  const after = parseReviewArtifact(JSON.parse((await exportNotes(page)).toString('utf8')));
  const continued = after.threads.find(
    (t) => t.segments[0]?.messages[0]?.message === 'Slide image',
  );
  expect(continued?.segments).toHaveLength(2);
  expect(continued?.segments[1]?.target.id).toBe(
    await slide.locator('p:has(img)').getAttribute('data-review-target'),
  );
  await page.locator('[data-review-import]').setInputFiles(path.join(input, review));
  await expect(page.locator('[data-review-error]')).toContainText('different report revision');
  await page.locator('[data-review-thread-open]').click();
  await expect(page.locator('[data-review-thread-messages]')).toContainText('New slide reply');
});

// Native modal dialogs make outside editors inert. A contextual panel moves its
// content out of the page and closes on outside clicks, including a misplaced editor.
test('commenting and reopening a picture keeps its panel available', async ({ page }, info) => {
  const folder = info.outputPath('panels');
  await mkdir(folder, { recursive: true });
  await copyFile('tests/fixtures/video/poster.png', path.join(folder, 'poster.png'));
  const input = path.join(folder, 'report.md');
  await writeFile(
    input,
    [
      '---',
      'language: en',
      'review: true',
      '---',
      '# Alternatives',
      '',
      ':::modal{title="First"}',
      '![Day](poster.png)',
      ':::',
      '',
      ':::::tabs{title="View"}',
      '::::tab{label="Preview"}',
      ':::popover{title="Second"}',
      '![Night](poster.png)',
      ':::',
      '::::',
      ':::tab{label="Another"}',
      'Other view',
      ':::',
      ':::::',
    ].join('\n'),
  );
  const output = info.outputPath('panels.html');
  await buildReport({ input, output });
  await page.goto(pathToFileURL(output).href);
  for (const [trigger, panel, alt] of [
    ['[data-modal-open]', '[data-modal-dialog]', 'Day'],
    ['[data-popover-trigger]', '[data-popover-panel]', 'Night'],
  ] as const) {
    // A URL alone must not move targets out of the page during Review setup.
    const title = await page.locator(panel).getAttribute('aria-labelledby');
    expect(title).toBeTruthy();
    await page.goto(pathToFileURL(output).href + '?source=' + alt + '#' + title);
    await expect(page.locator(panel)).toBeHidden();
    await expect(page.locator('[data-review-toggle]')).toBeEnabled();
    await page.locator(trigger).click();
    const button = page.locator(panel).locator('[data-review-media]');
    await button.press('Enter');
    const editor = page.locator('[data-review-message]');
    await expect(editor).toBeFocused();
    await editor.click();
    await page.keyboard.type(alt);
    await page.locator('[data-review-add-message]').click();
    await page.locator('[data-review-popover-close]').click();
    await expect(button).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.locator(panel)).toBeHidden();
    await page.locator('[data-review-toggle]').click();
    await page.locator('[data-review-thread-open]').filter({ hasText: alt }).press('Enter');
    await expect(page.getByAltText(alt)).toBeVisible();
    await expect(page.locator('[data-review-thread-messages]')).toContainText(alt);
    await expect(editor).toBeFocused();
    await editor.click();
    await page.locator('[data-review-popover-close]').click();
    await expect(button).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.locator(panel)).toBeHidden();
  }
  // Keyboard tab changes do not dispatch an outside click.
  const trigger = page.locator('[data-popover-trigger]');
  await trigger.click();
  await page.getByRole('tab', { name: 'Preview' }).press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Another' })).toBeFocused();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('[data-popover-panel]')).toBeHidden();
});
