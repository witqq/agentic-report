import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, test } from '@playwright/test';
import { buildReport } from '../../dist/node/index.js';

for (const [source, base, equal, changed, fixedReason, firstReason, otherReason] of [
  ['capacity', 'Start now', 'Start now', 'Enqueue', '3 < 4', '5 > 4', '4 = 4 · allowed'],
  [
    'walk',
    'Catch the train',
    'Catch the train',
    'Miss the train',
    '6 < 12',
    '12 = 12 · excluded',
    '10 < 12',
  ],
] as const) {
  test(`two cases share a step and preserve the reader's choice — ${source}`, async ({
    page,
  }, info) => {
    const output = info.outputPath('comparison.html');
    await buildReport({
      input: path.resolve('extensions/compare-cases/' + source + '.md'),
      output,
    });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(pathToFileURL(output).href);
    const frame = page.frameLocator('iframe.semantic-island-frame');
    const left = frame.locator('[data-island-target="baseline"]');
    const right = frame.locator('[data-island-target="alternative"]');
    await expect(right).not.toContainText(changed);
    const last = frame.getByRole('button', { name: 'Outcome' });
    await last.press('Enter');
    await expect(left).toContainText(base);
    await expect(right).toContainText(changed);
    await expect(left.locator('.reason')).toHaveText(fixedReason);
    await expect(right.locator('.reason')).toHaveText(firstReason);
    await frame
      .getByRole('button', { name: source === 'capacity' ? 'Running 2' : 'Wait 6' })
      .press('Space');
    await expect(left).toContainText(base);
    await expect(right).toContainText(equal);
    await expect(left.locator('.reason')).toHaveText(fixedReason);
    await expect(right.locator('.reason')).toHaveText(otherReason);
    await frame.getByRole('button', { name: 'Inputs' }).click();
    await expect(right).not.toContainText(equal);
    await last.click();
    await expect(right).toContainText(equal);
    await expect(left.locator('.reason')).toHaveText(fixedReason);
    await expect(right.locator('.reason')).toHaveText(otherReason);
    expect(await frame.locator('body').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
      true,
    );
    // A seek must override manual choices and work backwards.
    const bounds = () =>
      frame
        .locator('.pair > section')
        .evaluateAll((nodes) => nodes.map((n) => n.getBoundingClientRect().toJSON()));
    const reference = await bounds();
    const seek = (t: number) =>
      page.locator('figure.semantic-island').evaluate(async (el, time) => {
        const host = window as unknown as {
          __reportIslands: {
            sample: (
              figure: Element,
              s: { t: number; target: string },
            ) => Promise<{ status: string }>;
          };
        };
        return (await host.__reportIslands.sample(el, { t: time, target: 'alternative' })).status;
      }, t);
    expect(await seek(9)).toBe('box');
    expect(await bounds()).toEqual(reference);
    await expect(right).toContainText(changed);
    await expect(left.locator('.reason')).toHaveText(fixedReason);
    await expect(right.locator('.reason')).toHaveText(firstReason);
    expect(await seek(0)).toBe('box');
    expect(await bounds()).toEqual(reference);
    await expect(right).not.toContainText(changed);
    await page.emulateMedia({ media: 'print' });
    const fallback = page.locator('.semantic-island-static');
    await expect(fallback).toBeVisible();
    await expect(fallback).toContainText(changed);
    await expect(fallback).toContainText(equal);
  });
}

test('changing the owner can abort work even when a subscriber remains', async ({ page }, info) => {
  const output = info.outputPath('group.html');
  await buildReport({ input: path.resolve('extensions/compare-cases/subscription.md'), output });
  await page.goto(pathToFileURL(output).href);
  const frame = page.frameLocator('iframe.semantic-island-frame');
  const right = frame.locator('#alternative');
  // Wrapped outcome text used to resize the island and invalidate target coordinates during a seek.
  const geometry = () =>
    frame.locator('main').evaluate(async (root) => {
      await document.fonts.ready;
      return [root, ...root.querySelectorAll('[data-island-target]')].map((node) => {
        const { x, y, width, height } = node.getBoundingClientRect();
        return { x, y, width, height };
      });
    });
  const initial = await geometry();
  await frame.getByRole('button', { name: 'Detach' }).click();
  await expect(right).toContainText('abort()');
  expect(await geometry()).toEqual(initial);
  await frame.getByRole('button', { name: 'Outcome' }).click();
  await expect(frame.locator('#baseline')).toContainText('Keep running');
  await expect(right).toContainText('B is still waiting');
  expect(await geometry()).toEqual(initial);
  await frame.getByRole('button', { name: 'Group · one' }).click();
  await expect(right).toContainText('Nobody is waiting');
  await expect(right).toContainText('Abort');
  expect(await geometry()).toEqual(initial);
});
