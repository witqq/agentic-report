import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, test } from './fixtures.js';
import { buildReport } from '../../dist/node/index.js';

const site = path.resolve('test-results/e2e-site');
const demo = 'extensions/linked-views/index.html';

// A direct first sample must already locate a visible line. A preceding untargeted
// sample gives the frame time to grow and would conceal an early acknowledgement.
test('the first recorded line fits the frame, including when a locale returns', async ({
  page,
}, info) => {
  const first = info.project.name === 'mobile-chromium' ? 'ru' : 'en';
  await page.addInitScript((language) => {
    Object.defineProperty(navigator, 'languages', { value: [language] });
  }, first);
  await page.goto(pathToFileURL(path.join(site, demo)).href);
  for (const [i, locale] of [first, first === 'en' ? 'ru' : 'en', first].entries()) {
    if (i) await page.locator('[data-language-select]').selectOption(locale);
    const box = await page.locator('figure.semantic-island').evaluate(async (el) => {
      const result = await window.__reportIslands?.sample(el as HTMLElement, {
        t: 5,
        target: 'line-router',
        moments: [
          { name: 'decide', start: 2, end: 4 },
          { name: 'receive', start: 4, end: 7 },
        ],
      });
      if (result?.status !== 'box') throw new Error(JSON.stringify(result));
      return result;
    });
    expect.soft(box.rect.y).toBeGreaterThanOrEqual(0);
    expect.soft(box.rect.y + box.rect.height).toBeLessThanOrEqual(box.viewport.height);
    const frame = page.frameLocator('iframe.semantic-island-frame');
    await expect(frame.locator('html')).toHaveAttribute('lang', locale);
    await expect(frame.locator('[data-island-target="line-router"]')).toContainText(
      'return standard',
    );
    await frame
      .getByRole('button', { name: locale === 'ru' ? 'Строго меньше' : 'Strict limit' })
      .click();
    await expect(frame.locator('[data-island-target="line-router"]')).toContainText('return heavy');
  }
});

test('both gallery languages lead to a working transfer, including the answer without scripts', async ({
  page,
  browser,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const locale of ['en', 'ru']) {
    await page.goto(pathToFileURL(path.join(site, 'index.html')).href);
    if (locale === 'ru') await page.getByRole('combobox', { name: 'Language' }).selectOption('ru');
    await expect(page.locator('html')).toHaveAttribute('lang', locale);
    const link = page.locator(`a[href="${demo}"]`).first();
    await expect(link).toBeVisible();
    await link.click();
    await page.waitForURL(pathToFileURL(path.join(site, demo)).href);
    // The public demo itself must offer both languages, even on an English system.
    await expect(page.locator('[data-language-select] option')).toHaveCount(2);
    await page.locator('[data-language-select]').selectOption(locale);
    const frame = page.frameLocator('iframe.semantic-island-frame');
    const ru = locale === 'ru';
    await frame.getByRole('button', { name: ru ? 'Ответ' : 'Receive', exact: true }).click();
    await expect(frame.locator('output')).toContainText(ru ? 'Обычный' : 'Standard');
    await frame.getByRole('button', { name: ru ? 'Строго меньше' : 'Strict limit' }).click();
    await expect(frame.locator('output')).toContainText(ru ? 'тяжёлых' : 'Heavy');
    await expect(frame.locator('[data-island-target="line-router"]')).toContainText('return heavy');
  }
  const plain = await browser.newPage({ javaScriptEnabled: false });
  try {
    await plain.goto(pathToFileURL(path.join(site, demo)).href);
    const answer = plain.locator('.semantic-island-static');
    await expect(answer).toBeVisible();
    await expect(answer).toContainText('Only the 10 kg parcel changes route');
  } finally {
    await plain.close();
  }
});

test('one step controls the map, both listings and the values', async ({ page }, info) => {
  const output = info.outputPath('model.html');
  await buildReport({ input: path.resolve('extensions/linked-views/parcel.md'), output });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(pathToFileURL(output).href);
  const frame = page.frameLocator('iframe.semantic-island-frame');
  const target = (name: string) => frame.locator(`[data-island-target="${name}"]`);
  const button = (name: string) => frame.getByRole('button', { name, exact: true });
  await expect(target('result')).toContainText('Which conveyor');
  await button('Compare').press('Enter');
  await target('source').press('Space');
  await expect(target('detail')).toContainText('Sends the weight');
  await target('receiver').click();
  await expect(target('detail')).toContainText('Chooses the conveyor');
  await button('Receive').click();
  await expect(target('line-router')).toContainText('return standard');
  await expect(target('source')).toHaveAttribute('aria-pressed', 'true');
  await expect(target('detail')).toContainText('Chooses the conveyor');
  await button('Compare').click();
  await expect(target('receiver')).toHaveAttribute('aria-pressed', 'true');
  await target('link').click();
  await expect(target('detail')).toContainText('Check the boundary');
  await expect(target('values')).toContainText('10 ≤ 10');
  await button('Strict limit').click();
  await expect(button('Compare')).toHaveAttribute('aria-pressed', 'true');
  await expect(target('line-router')).toContainText('kg < 10');
  await expect(target('values')).toContainText('10 < 10');
  await button('Receive').click();
  await expect(target('source')).toContainText('Router');
  await expect(target('line-router')).toContainText('return heavy');
  await expect(target('line-order')).toContainText('send(route)');
  await expect(target('result')).toContainText('Heavy');
  await button('9 kg').click();
  await expect(target('values')).toContainText('9 < 10 · true');
  await expect(target('line-router')).toContainText('return standard');
  await expect(target('result')).toContainText('Standard');
  await button('Weigh').click();
  await expect(target('values')).not.toContainText('true');
  await button('Receive').click();
  await expect(target('result')).toContainText('Standard');
  // Rechecking only equality would miss a reversed inequality at both neighbouring weights.
  for (const [weight, strict, inclusive] of [
    ['9 kg', 'Standard', 'Standard'],
    ['10 kg', 'Heavy', 'Standard'],
    ['11 kg', 'Heavy', 'Heavy'],
  ] as const) {
    await button(weight).click();
    for (const [label, route] of [
      ['Limit included', inclusive],
      ['Strict limit', strict],
    ] as const) {
      await button(label).click();
      await expect(button('Receive')).toHaveAttribute('aria-pressed', 'true');
      await expect(target('values').locator('td')).toHaveText([weight, /true|false/, route]);
      await expect(target('result')).toContainText(route);
      await expect(target('line-router')).toContainText(`return ${route.toLowerCase()}`);
    }
  }
  const seek = (t: number) =>
    page.locator('figure.semantic-island').evaluate(async (el, time) => {
      const host = window as unknown as {
        __reportIslands: {
          sample: (
            figure: Element,
            s: {
              t: number;
              target: string;
              moments: { name: string; start: number; end: number }[];
            },
          ) => Promise<{ status: string }>;
        };
      };
      return (
        await host.__reportIslands.sample(el, {
          t: time,
          target: 'line-router',
          moments: [
            { name: 'decide', start: 2, end: 4 },
            { name: 'receive', start: 4, end: 7 },
          ],
        })
      ).status;
    }, t);
  expect(await seek(5)).toBe('box');
  await expect(target('values')).toContainText('10 ≤ 10 · true');
  const boxes = () =>
    frame
      .locator('article,table,output')
      .evaluateAll((nodes) => nodes.map((el) => el.getBoundingClientRect().toJSON()));
  const reference = await boxes();
  expect(await seek(2)).toBe('box');
  await expect(target('receiver')).toContainText('Router');
  await expect(target('values').locator('td')).toHaveText(['10 kg', '10 ≤ 10', 'Pending']);
  await expect(target('line-router')).toContainText('kg ≤ 10');
  await expect(target('result')).not.toContainText('Standard');
  expect(await boxes()).toEqual(reference);
  expect(await seek(5)).toBe('box');
  expect(await boxes()).toEqual(reference);
  expect(await frame.locator('body').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.semantic-island-static')).toBeVisible();
  await expect(page.locator('.semantic-island-static')).toContainText(
    'Only the 10 kg parcel changes route',
  );
});
