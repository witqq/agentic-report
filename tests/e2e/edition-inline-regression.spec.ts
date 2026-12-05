import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import { buildReport } from '../../dist/node/index.js';
import { measureReport } from '../../dist/node/core/snapshot.js';
import { expect, test } from './fixtures.js';

const OLD_PATH = 'apps/board/src/hitTesting/legacyBoardPointHitTest.ts';
const NEW_PATH = 'apps/board/src/services/SelectionHitTester.ts';
let root: string;
let changed: string;

test.beforeAll(async () => {
  root = path.resolve('test-results/e2e-edition-inline', test.info().project.name);
  await rm(root, { recursive: true, force: true });
  for (const edition of ['first', 'second']) {
    await mkdir(path.join(root, edition), { recursive: true });
    const old = edition === 'first';
    await writeFile(
      path.join(root, edition, 'report.md'),
      [
        '---',
        'title: Code tour',
        'language: ru',
        'theme: calm-paper',
        '---',
        '',
        '# Code tour',
        '',
        '::::section{title="Маршрут" id="route"}',
        '',
        ...Array.from(
          { length: 6 },
          (_, index) => `- Соседний модуль ${index} сохраняет свою ответственность.`,
        ),
        old
          ? `- \`${OLD_PATH}\`, см. прежние реализации. Этот модуль запускает поиск по точке в документе.`
          : `- \`${NEW_PATH}\`. Этот модуль запускает поиск по точке в документе.`,
        '',
        ...(old
          ? [
              '| Файл | Назначение |',
              '| --- | --- |',
              '| Первый | Короткое описание. |',
              '| Второй | Подробное описание прежнего подхода: длинная строка должна оставаться читаемой на телефоне и сохранять название столбца рядом со значением. |',
              '',
            ]
          : []),
        old
          ? 'Откройте [реестр прежних проверок](https://example.com/checks), чтобы найти полный список условий и результатов.'
          : 'Откройте [реестр всех последних проверок](https://example.com/checks), чтобы найти полный список условий и результатов.',
        '',
        '| Этап | Итог |',
        '| --- | --- |',
        '| Первый этап | Сохраняется после обновления. |',
        '| Второй этап | Сохраняется после обновления. |',
        ...(old
          ? []
          : [
              '| [Дополнительная проверка](https://example.com/extra) | Выполнена в текущем состоянии. |',
            ]),
        '',
        'Текущий маршрут остаётся доступным после изменения реализации.',
        '',
        '::::',
        '',
      ].join('\n'),
    );
  }
  const previous = path.join(root, 'first.html');
  await buildReport({ input: path.join(root, 'first'), output: previous });
  changed = path.join(root, 'changed.html');
  await buildReport({ input: path.join(root, 'second'), output: changed, since: previous });
});

test('a word diff never inserts deleted prose inside the current inline code', async ({ page }) => {
  await page.goto(pathToFileURL(changed).href);
  const code = page.locator('main li code').filter({ hasText: 'SelectionHitTester' });
  await expect(code).toHaveText(NEW_PATH);
  await expect(code.locator('del, ins')).toHaveCount(0);
  await expect(page.locator('.edition-ghost-list')).toContainText(OLD_PATH);
});

test('removed tables retain responsive table semantics and readable column labels', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto(pathToFileURL(changed).href);
  const ghost = page
    .locator('.edition-ghost')
    .filter({ has: page.locator('.edition-ghost-table') });
  await ghost.locator('summary').click();
  await expect(ghost.locator('table')).toHaveAttribute('role', 'table');
  await expect(ghost.locator('td').first()).toHaveAttribute('data-label', 'Файл');
  expect(
    await ghost
      .locator('tbody tr')
      .first()
      .evaluate((row) => getComputedStyle(row).display),
  ).not.toBe('table-row');
});

test('the comparison of code and a removed long table has no phone layout defects', async () => {
  test.skip(test.info().project.name !== 'desktop-chromium');
  const result = await measureReport({
    input: path.join(root, 'second'),
    output: path.join(root, 'measure'),
    since: path.join(root, 'first.html'),
    widths: [320],
    schemes: ['light'],
    motions: ['reduce'],
  });
  expect(
    result.measurements.map((measurement) => ({
      defects: measurement.defects,
      tables: measurement.tables,
      codeBreaks: measurement.codeBreaks,
    })),
  ).toEqual(
    result.measurements.map((measurement) => ({
      defects: 0,
      tables: measurement.tables,
      codeBreaks: measurement.codeBreaks,
    })),
  );
});

test('changed link words and archived prose tables remain readable at 390px', async ({ page }) => {
  test.skip(test.info().project.name !== 'desktop-chromium');
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto(pathToFileURL(changed).href);
  await expect(page.locator('a ins.edition-ins').first()).toBeVisible();
  const result = await measureReport({
    input: path.join(root, 'second'),
    output: path.join(root, 'measure-390'),
    since: path.join(root, 'first.html'),
    widths: [390],
    schemes: ['light'],
    motions: ['reduce'],
  });
  expect(
    result.measurements.map((measurement) => ({
      lowContrast: measurement.lowContrast.count,
      sparse: measurement.tables.sparse.count,
    })),
  ).toEqual([{ lowContrast: 0, sparse: 0 }]);
  const ghost = page
    .locator('.edition-ghost')
    .filter({ has: page.locator('.edition-ghost-table') });
  await ghost.locator('summary').click();
  expect(
    await ghost
      .locator('tbody tr')
      .first()
      .evaluate((row) => getComputedStyle(row).display),
  ).not.toBe('table-row');
});
