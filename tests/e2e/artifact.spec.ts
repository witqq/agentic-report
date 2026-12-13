import { existsSync } from 'node:fs';
import { mkdir, readdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import type { Locator, Page } from '@playwright/test';

import { resolveBuiltInTheme, type ThemeColors } from '../../src/authoring/themes.js';
import { listExamples } from '../../src/discovery.js';
import { PAGE_MOTION_POLICY } from '../../src/page-motion.js';
import { test, expect } from './fixtures.js';
import { addBuiltInThemes, BUILT_IN_THEME_ATTRIBUTES } from './themes.js';

const artifactUrl = pathToFileURL(path.resolve('test-results/e2e-artifact/report.html')).href;
const directoryArtifactUrl = pathToFileURL(
  path.resolve('test-results/e2e-generated/directory-artifact/index.html'),
).href;
const layoutArtifactUrl = (name: string): string =>
  pathToFileURL(path.resolve('test-results/e2e-generated', `${name}.html`)).href;

const interactiveArtifactUrl = layoutArtifactUrl('interactive-catalog');
const starterArtifactUrl = (id: string): string => layoutArtifactUrl(`starter-${id}`);
const landingSectionArtifacts = [
  { format: 'single-file', url: starterArtifactUrl('landing') },
  {
    format: 'directory',
    url: pathToFileURL(
      path.resolve('test-results/e2e-generated/starter-landing-directory/index.html'),
    ).href,
  },
] as const;
const visualizationArtifacts = [
  { format: 'single-file', url: layoutArtifactUrl('visualization-catalog') },
  {
    format: 'directory',
    url: pathToFileURL(
      path.resolve('test-results/e2e-generated/visualization-catalog-directory/index.html'),
    ).href,
  },
] as const;
const incidentReviewArtifacts = [
  { format: 'single-file', url: layoutArtifactUrl('incident-review') },
  {
    format: 'directory',
    url: pathToFileURL(
      path.resolve('test-results/e2e-generated/incident-review-directory/index.html'),
    ).href,
  },
] as const;
const vendorDecisionArtifacts = [
  { format: 'single-file', url: layoutArtifactUrl('vendor-decision') },
  {
    format: 'directory',
    url: pathToFileURL(
      path.resolve('test-results/e2e-generated/vendor-decision-directory/index.html'),
    ).href,
  },
] as const;
const launchReadinessArtifacts = [
  { format: 'single-file', url: layoutArtifactUrl('launch-readiness') },
  {
    format: 'directory',
    url: pathToFileURL(
      path.resolve('test-results/e2e-generated/launch-readiness-directory/index.html'),
    ).href,
  },
] as const;
const portfolioArtifacts = listExamples().map((example) => ({
  id: example.id,
  scene: example.classes.includes('directed-composition'),
  russian: existsSync(path.resolve('examples', example.path, 'report.ru.md')),
  url: layoutArtifactUrl(example.starter === undefined ? example.id : `starter-${example.id}`),
}));
const navigationArtifacts = [
  { format: 'single-file', url: layoutArtifactUrl('navigation') },
  {
    format: 'directory',
    url: pathToFileURL(path.resolve('test-results/e2e-generated/navigation-directory/index.html'))
      .href,
  },
] as const;
const sectionProseArtifacts = [
  { format: 'single-file', url: layoutArtifactUrl('section-prose') },
  {
    format: 'directory',
    url: pathToFileURL(
      path.resolve('test-results/e2e-generated/section-prose-directory/index.html'),
    ).href,
  },
] as const;
const defaultMotionArtifacts = [
  { format: 'single-file', url: artifactUrl },
  { format: 'directory', url: directoryArtifactUrl },
] as const;
const glossaryCodeArtifacts = [
  { format: 'single-file', url: layoutArtifactUrl('glossary-code') },
  {
    format: 'directory',
    url: pathToFileURL(
      path.resolve('test-results/e2e-generated/glossary-code-directory/index.html'),
    ).href,
  },
] as const;
const diagramTourArtifacts = [
  { format: 'single-file', url: layoutArtifactUrl('diagram-tour') },
  {
    format: 'directory',
    url: pathToFileURL(path.resolve('test-results/e2e-generated/diagram-tour-directory/index.html'))
      .href,
  },
] as const;
const russianChromeArtifacts = [
  { format: 'single-file', url: layoutArtifactUrl('russian-chrome') },
  {
    format: 'directory',
    url: pathToFileURL(
      path.resolve('test-results/e2e-generated/russian-chrome-directory/index.html'),
    ).href,
  },
] as const;
const russianPriorArtifacts = [
  { format: 'single-file', url: layoutArtifactUrl('russian-prior') },
  {
    format: 'directory',
    url: pathToFileURL(
      path.resolve('test-results/e2e-generated/russian-prior-directory/index.html'),
    ).href,
  },
] as const;
const fallbackChromeArtifacts = [
  { format: 'single-file', url: layoutArtifactUrl('fallback-chrome') },
  {
    format: 'directory',
    url: pathToFileURL(
      path.resolve('test-results/e2e-generated/fallback-chrome-directory/index.html'),
    ).href,
  },
] as const;

for (const artifact of fallbackChromeArtifacts) {
  test(`${artifact.format} keeps English fallback under a Russian browser locale`, async ({
    page,
  }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'language', { configurable: true, value: 'ru-RU' });
      Object.defineProperty(navigator, 'languages', { configurable: true, value: ['ru-RU', 'ru'] });
    });
    await page.goto(artifact.url);
    await expect(page.locator('html')).toHaveAttribute('lang', 'und');
    await expect(page.locator('html')).toHaveAttribute('data-package-locale', 'en');
    await expect(page.getByRole('link', { name: 'Skip to content' })).toBeAttached();
    await expect(page.getByRole('button', { name: 'Switch light and dark scheme' })).toBeVisible();
    await expect(page.locator('[data-copy-code]').first()).toContainText('Copy');
    expect(await page.evaluate(() => navigator.language)).toBe('ru-RU');
    expect(await page.locator('body').innerText()).not.toContain('Перейти к содержимому');
  });
}

for (const artifact of russianChromeArtifacts) {
  test(`${artifact.format} derives all reader chrome from Russian source language`, async ({
    page,
  }, testInfo) => {
    await page.addInitScript(() => {
      Reflect.set(globalThis, '__copyShouldFail', false);
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: async () => {
            if (Reflect.get(globalThis, '__copyShouldFail') === true) {
              throw new Error('Controlled clipboard failure');
            }
          },
        },
      });
    });
    await page.goto(artifact.url);
    await expect(page.locator('html')).toHaveAttribute('lang', 'ru-RU');
    await expect(page.locator('html')).toHaveAttribute('data-package-locale', 'ru');
    await expect(page.getByRole('link', { name: 'Перейти к содержимому' })).toBeAttached();
    await expect(
      page.getByRole('button', { name: 'Переключить светлую и тёмную схему' }),
    ).toBeVisible();

    const navigation = page.locator('[data-nav-toggle]');
    await expect(navigation).toHaveAccessibleName(/Скрыть содержание|Открыть содержание/);
    await navigation.click();
    await expect(navigation).toHaveAccessibleName(/Показать содержание|Закрыть содержание/);
    if ((await navigation.getAttribute('aria-label')) === 'Закрыть содержание') {
      await page.locator('[data-nav-close]').click();
      await expect(navigation).toHaveAccessibleName('Открыть содержание');
    }

    const filter = page.getByRole('searchbox', { name: 'Фильтр' });
    await expect(filter).toHaveAttribute('placeholder', 'Фильтровать элементы');
    await filter.fill('Копирование');
    await expect(page.locator('[data-filter-count]')).toHaveText('1 элемент');

    const copy = page.locator('[data-copy-code]').first();
    await expect(copy).toContainText('Копировать');
    await copy.click();
    await expect(copy).toContainText('Скопировано');
    await expect(copy).toContainText('Копировать');
    await page.evaluate(() => Reflect.set(globalThis, '__copyShouldFail', true));
    await copy.click();
    await expect(copy).toContainText('Копирование недоступно');

    const glossaryTrigger = page.locator('[data-glossary-trigger]').first();
    await glossaryTrigger.click();
    await expect(page.locator('[data-glossary-definition-link]').first()).toHaveText(
      'Открыть полное определение',
    );
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-glossary-panel]').first()).toBeHidden();
    await page.getByRole('button', { name: 'Открыть диалог' }).click();
    await expect(page.getByRole('dialog', { name: 'Проверка модального окна' })).toBeVisible();
    await page.getByRole('button', { name: 'Закрыть', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Показать подробности' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Увеличить' })).toBeVisible();
    await expect(page.locator('[aria-label="Легенда"]')).toBeVisible();
    await expect(page.locator('[data-chart-type="bar"] desc')).toContainText(
      'Результат, А: 1 234,5',
    );
    await expect(
      page.locator('[data-diagram-type="flow"] [data-layout-default] desc'),
    ).toContainText(
      'Узлов: 2, слоёв потока: 2. Слои по потоку: 1. Первый. 2. Второй. Связи по потоку: Первый → Второй: переход.',
    );

    const review = page.locator('[data-review-toggle]');
    const dialog = page.locator('[data-review-dialog]');
    const target = page
      .locator('p[data-review-target]')
      .filter({ hasText: 'Пакет локализует собственные элементы' });
    await target.scrollIntoViewIfNeeded();
    await target.evaluate((owner) => {
      const node = owner.firstChild;
      if (!(node instanceof Text)) throw new Error('Missing localized review text.');
      const start = node.data.indexOf('локализует');
      const range = document.createRange();
      range.setStart(node, start);
      range.setEnd(node, start + 'локализует'.length);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
      document.dispatchEvent(new Event('selectionchange'));
    });
    await page.getByRole('button', { name: 'Создать заметку' }).click();
    const popover = page.locator('[data-review-popover]');
    await expect(popover).toBeVisible();
    await expect(dialog).not.toBeVisible();

    await page.locator('[data-review-add-message]').click();
    await expect(page.locator('[data-review-popover-error]')).toHaveText(
      'Введите сообщение для выделенного текста.',
    );
    await page.locator('[data-review-message]').fill('Первоначальный комментарий.');
    await page.locator('[data-review-add-message]').click();
    await expect(page.locator('[data-review-thread-messages]')).toContainText(
      'Первоначальный комментарий.',
    );
    await expect(page.locator('[data-review-thread-messages]')).toContainText('Вы');
    await page.getByRole('button', { name: 'Изменить' }).click();
    await expect(page.locator('[data-review-add-message]')).toHaveText('Сохранить сообщение');
    await page.locator('[data-review-message]').fill('Исправленный комментарий.');
    await page.locator('[data-review-add-message]').click();
    await expect(page.locator('[data-review-thread-messages]')).toContainText(
      'Исправленный комментарий.',
    );
    const resolution = page.locator('[data-review-resolve-thread]');
    await expect(resolution).toHaveText('Закрыть обсуждение');
    await resolution.click();
    await expect(resolution).toHaveText('Возобновить обсуждение');
    await resolution.click();
    await expect(resolution).toHaveText('Закрыть обсуждение');
    await review.click();
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText('Пространство ревью');
    await expect(dialog).toContainText('1 обсуждение · открыто: 1');
    await page.locator('[data-review-import]').setInputFiles({
      name: 'invalid.json',
      mimeType: 'application/json',
      buffer: Buffer.from('{'),
    });
    await expect(page.locator('[data-review-error]')).toHaveText('Не удалось импортировать ревью.');

    const packageEnglish = [
      'Skip to content',
      'Copy unavailable',
      'Review workspace',
      'No discussion threads yet',
      'Filter items',
    ];
    const chrome = await page.locator('body').innerText();
    for (const label of packageEnglish) expect(chrome).not.toContain(label);
    const capturePath = path.resolve(
      'test-results/captures/localization',
      `${artifact.format}-${testInfo.project.name}.png`,
    );
    await mkdir(path.dirname(capturePath), { recursive: true });
    await page.screenshot({ path: capturePath, fullPage: true });
  });
}

for (const artifact of russianPriorArtifacts) {
  test(`${artifact.format} localizes stale prior-review classifications`, async ({ page }) => {
    await page.goto(artifact.url);
    await page.locator('[data-review-toggle]').click();
    const prior = page.locator('[data-review-prior-section]');
    await expect(prior).toBeVisible();
    await expect(prior).toContainText('Предыдущее · изменено · открыто');
    await expect(prior).toContainText('Предыдущее · точно · закрыто');
    await expect(prior).toContainText('Вы: Изменено.');
    await expect(prior).toContainText('Агент: Без изменений.');
    expect(await prior.innerText()).not.toMatch(/\b(?:exact|changed|missing|ambiguous)\b/u);
  });
}

for (const artifact of defaultMotionArtifacts) {
  test(`${artifact.format} source link opens the loopback helper without replacing the file report`, async ({
    page,
  }, testInfo) => {
    const helperUrl =
      'http://127.0.0.1:7789/open?path=%2Fworkspace%2Fagentic-report%2Fsrc%2Frender%2Fdirectives.ts&line=42';
    await page.context().route('http://127.0.0.1:7789/**', async (route) => {
      await route.fulfill({ status: 200, contentType: 'text/plain', body: '' });
    });
    await page.goto(artifact.url);
    const reportUrl = page.url();
    const link = page.getByRole('link', { name: 'src/render/directives.ts:42' });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute('href', helperUrl);
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(await link.evaluate((element) => getComputedStyle(element).fontFamily)).toContain(
      'Martian Mono',
    );

    const capturePath = path.resolve(
      'test-results/captures/source-link',
      `${artifact.format}-${testInfo.project.name}.png`,
    );
    await mkdir(path.dirname(capturePath), { recursive: true });
    await page.screenshot({ path: capturePath });

    const popupPromise = page.waitForEvent('popup');
    if (artifact.format === 'single-file' && testInfo.project.name === 'desktop-chromium') {
      expect(await link.evaluate((element) => element.tabIndex)).toBe(0);
      await link.focus();
      await page.keyboard.press('Shift+Tab');
      await page.keyboard.press('Tab');
      await expect(link).toBeFocused();
      expect(
        await link.evaluate((element) => Number.parseFloat(getComputedStyle(element).outlineWidth)),
      ).toBeGreaterThan(0);
      await page.keyboard.press('Enter');
    } else if (testInfo.project.name.startsWith('mobile')) await link.tap();
    else await link.click();
    const popup = await popupPromise;
    await popup.waitForLoadState();
    expect(popup.url()).toBe(helperUrl);
    await popup.close();
    expect(page.url()).toBe(reportUrl);
    await expect(page.getByRole('heading', { name: 'Architecture report' })).toBeVisible();
  });
}

for (const artifact of glossaryCodeArtifacts) {
  test(`${artifact.format} glossary keeps authored prose forms and first highlighted code references`, async ({
    page,
  }, testInfo) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: async (value: string) => {
            Reflect.set(globalThis, '__copiedCode', value);
          },
        },
      });
    });
    await page.goto(artifact.url);
    if (artifact.format === 'directory') {
      await page.locator('html').evaluate((element) => {
        element.dataset.scheme = 'dark';
      });
    }

    const prose = page.getByRole('button', { name: 'concepts' });
    await expect(prose).toBeVisible();
    await prose.focus();
    const proseDialog = page.getByRole('dialog', { name: 'concept' });
    await expect(proseDialog).toBeVisible();
    await expect(proseDialog).toContainText('Canonical prose definition.');
    await page.keyboard.press('Escape');
    await expect(prose).toBeFocused();

    const marked = page.locator('pre').nth(0);
    const plain = page.locator('pre').nth(1);
    const decorator = marked.getByRole('button', { name: '@d.def' });
    const nodeType = marked.getByRole('button', { name: 'Node' });
    await expect(decorator).toHaveCount(1);
    await expect(nodeType).toHaveCount(1);
    await expect(marked.locator('[data-term-reference="own-field"]')).toHaveCount(1);
    await expect(marked.locator('[data-term-reference="node-type"]')).toHaveCount(1);
    const characterColors = async (code: Locator): Promise<readonly string[]> =>
      code.locator('code').evaluate((element) => {
        const colors: string[] = [];
        const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
        let current = walker.nextNode();
        while (current !== null) {
          const parent = current.parentElement;
          if (parent !== null && parent.closest('[data-glossary-panel]') === null) {
            for (const character of current.textContent ?? '') {
              colors.push(`${character}:${getComputedStyle(parent).color}`);
            }
          }
          current = walker.nextNode();
        }
        return colors;
      });
    const markedColors = await characterColors(marked);
    const plainColors = await characterColors(plain);
    expect(markedColors).toEqual(plainColors);

    if (testInfo.project.name.startsWith('mobile')) await decorator.tap();
    else await decorator.hover();
    const codeDialogId = await decorator.getAttribute('aria-controls');
    if (codeDialogId === null) throw new Error('Code glossary control is unlabelled.');
    const codeDialog = page.locator(`#${codeDialogId}`);
    await expect(page.getByRole('dialog', { name: '@d.def' })).toBeVisible();
    await expect(codeDialog).toBeVisible();
    await expect(codeDialog).toContainText('Field ownership decorator.');
    expect(
      await codeDialog.evaluate((panel) => ({
        inBody: panel.parentElement === document.body,
        portaled: panel.hasAttribute('data-glossary-portal'),
      })),
    ).toEqual({ inBody: true, portaled: true });
    const tooltipGeometry = await decorator.evaluate((trigger) => {
      const controlled = trigger.getAttribute('aria-controls');
      const panel = controlled === null ? null : document.getElementById(controlled);
      if (!(panel instanceof HTMLElement)) throw new Error('Code glossary panel is missing.');
      const triggerRect = trigger.getBoundingClientRect();
      const panelRect = panel.getBoundingClientRect();
      return {
        attached:
          Math.abs(panelRect.top - triggerRect.bottom) <= 1 ||
          Math.abs(panelRect.bottom - triggerRect.top) <= 1,
        overlapsInline: panelRect.left <= triggerRect.right && panelRect.right >= triggerRect.left,
        contained:
          panelRect.top >= 0 &&
          panelRect.left >= 0 &&
          panelRect.right <= innerWidth &&
          panelRect.bottom <= innerHeight,
      };
    });
    expect(tooltipGeometry).toEqual({ attached: true, overlapsInline: true, contained: true });
    await decorator.focus();
    await page.evaluate(() => window.scrollBy(0, 80));
    await expect(codeDialog).toBeVisible();
    expect(
      await decorator.evaluate((trigger) => {
        const panel = document.getElementById(trigger.getAttribute('aria-controls') ?? '');
        if (!(panel instanceof HTMLElement)) return false;
        const triggerRect = trigger.getBoundingClientRect();
        const panelRect = panel.getBoundingClientRect();
        return (
          Math.abs(panelRect.top - triggerRect.bottom) <= 1 ||
          Math.abs(panelRect.bottom - triggerRect.top) <= 1
        );
      }),
    ).toBe(true);
    await page.keyboard.press('Escape');
    await expect(codeDialog).toBeHidden();
    await expect(decorator).toBeFocused();
    expect(
      await codeDialog.evaluate((panel) => panel.closest('.semantic-code-term') !== null),
    ).toBe(true);

    await marked.getByRole('button', { name: 'Copy' }).click();
    expect(await page.evaluate(() => Reflect.get(globalThis, '__copiedCode'))).toBe(
      '@d.def(Node) accessor child!: Node;\n@d.def(Node) accessor sibling!: Node;',
    );

    await decorator.click();
    const definitionLink = codeDialog.getByRole('link', { name: 'View full definition' });
    await expect(definitionLink).toHaveAttribute('href', '#glossary-own-field');
    await definitionLink.click();
    await expect(page).toHaveURL(/#glossary-own-field$/u);
    await expect(page.locator('#glossary-own-field')).toBeInViewport();
    await expect(page.locator('[data-navigation] a')).toHaveText([
      'Prose forms',
      'Highlighted code',
    ]);
    await expect(page.locator('[data-glossary-appendix]')).toContainText('Canonical node type.');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );

    const capturePath = path.resolve(
      'test-results/captures/code-glossary',
      `${artifact.format}-${testInfo.project.name}.png`,
    );
    await mkdir(path.dirname(capturePath), { recursive: true });
    await page.screenshot({ path: capturePath, fullPage: true });
  });
}

for (const artifact of diagramTourArtifacts) {
  test(`${artifact.format} grouped flow and sequence remain readable and contained from file URL`, async ({
    page,
  }, testInfo) => {
    await page.goto(artifact.url);
    if (artifact.format === 'directory') {
      await page.locator('html').evaluate((element) => {
        element.dataset.scheme = 'dark';
      });
    }

    const phone = testInfo.project.name.startsWith('mobile');
    const flow = page.getByRole('img', { name: 'Code tour grouped flow' });
    const sequence = page.getByRole('img', {
      name: 'Compile request sequence',
      includeHidden: phone,
    });
    await expect(flow).toBeVisible();
    await expectSequenceForm(page, phone);
    await expect(flow).toHaveAccessibleDescription(
      /Groups: “Authentication and authorization services”: Step 1 detail, Step 2 detail.*“Reader artifact”: Step 13 detail.*Connections back against the flow: Step 18 detail → Step 3 detail: reverse feedback/u,
    );
    await expect(sequence).toHaveAccessibleDescription(
      /Participants from left to right: Authoring agent.*Messages in order: 1\. Authoring agent → Source loader: load source\. 2\. Source loader → Compiler: validated graph\. 3\. Compiler → Browser: write artifact\. 4\. Browser → Authoring agent: review result/u,
    );
    // Вид автора несёт два рисунка — полный и узкий, сверху вниз (`data-diagram-compact`), — и показывает
    // тот, что помещается; считается показанный рисунок.
    const shownDrawing = page.locator(
      '[data-diagram-type="flow"] [data-layout-default] svg.visualization-diagram:not([hidden])',
    );
    await expect(shownDrawing).toHaveCount(1);
    await expect(shownDrawing.locator('[data-group-id]')).toHaveCount(3);
    await expect(shownDrawing.locator('[data-node-id]')).toHaveCount(18);
    // Слои идут по потоку: цепочка шагов спускается слой за слоем, а связь назад описана отдельно.
    const layers: [string, number][] = await shownDrawing
      .locator('[data-node-id]')
      .evaluateAll((nodes) =>
        nodes.map((node): [string, number] => [
          node.getAttribute('data-node-id') ?? '',
          Number(node.getAttribute('data-layer')),
        ]),
      );
    const layerOf = new Map(layers);
    for (let step = 1; step < 18; step += 1) {
      expect(layerOf.get(`step-${step + 1}`) ?? 0).toBeGreaterThan(
        layerOf.get(`step-${step}`) ?? 0,
      );
    }
    // Читатель переключает раскладку, а печать всё равно отдаёт вид автора и прячет переключатель.
    const flowFigure = page.locator('[data-diagram-type="flow"]');
    await flowFigure.getByRole('tab', { name: 'Left to right' }).click();
    await expect(flowFigure.locator('[data-layout-view="right"]')).toBeVisible();
    await page.emulateMedia({ media: 'print' });
    await expect(flowFigure.locator('[data-layout-default]')).toBeVisible();
    await expect(flowFigure.locator('[data-layout-view="right"]')).toBeHidden();
    await expect(flowFigure.getByRole('tablist')).toBeHidden();
    await page.emulateMedia({ media: 'screen' });
    await flowFigure.getByRole('tab', { name: 'Top to bottom' }).click();
    const transcript = page.locator('[data-diagram-type="flow"] .visualization-transcript');
    // «Схема словами» открыта с самого начала на телефоне (`diagram-forms.ts`); на широком экране её
    // открывает читатель.
    if (phone) await expect(transcript).toHaveAttribute('open', '');
    else await transcript.locator('summary').click();
    await expect(
      transcript.getByText('Step 18 detail → Step 3 detail: reverse feedback'),
    ).toBeVisible();
    await expectDiagramEdgesAvoidNodes(flow);
    await expect(page.locator('[data-diagram-type="sequence"] [data-participant]')).toHaveCount(4);
    await expect(page.locator('[data-diagram-type="sequence"] [data-message-order]')).toHaveCount(
      4,
    );
    expect(
      await page
        .locator('[data-diagram-type="sequence"] [data-message-order]')
        .evaluateAll((elements) =>
          elements.map((element) => element.getAttribute('data-message-order')),
        ),
    ).toEqual(['1', '2', '3', '4']);

    const groupContainment = await shownDrawing.evaluate((root) => {
      const groups = [...root.querySelectorAll<SVGGElement>('[data-group-id]')];
      return groups.every((group) => {
        const id = group.getAttribute('data-group-id');
        const boundary = group.querySelector<SVGRectElement>('.visualization-group')?.getBBox();
        if (boundary === undefined) return false;
        const members = [...root.querySelectorAll<SVGGElement>(`[data-group="${id}"]`)];
        const labels = [...group.querySelectorAll<SVGTextElement>('.visualization-group-label')];
        return (
          members.length > 0 &&
          labels.length > 0 &&
          // Заголовок стоит в своей группе и не заходит ни на один её узел.
          labels.every((label) => {
            const box = label.getBBox();
            return (
              box.x >= boundary.x &&
              box.y >= boundary.y &&
              box.x + box.width <= boundary.x + boundary.width &&
              box.y + box.height <= boundary.y + boundary.height &&
              members.every((member) => {
                const node = member.getBBox();
                return (
                  box.x + box.width <= node.x ||
                  node.x + node.width <= box.x ||
                  box.y + box.height <= node.y ||
                  node.y + node.height <= box.y
                );
              })
            );
          }) &&
          members.every((member) => {
            const box = member.getBBox();
            return (
              box.x >= boundary.x &&
              box.y >= boundary.y &&
              box.x + box.width <= boundary.x + boundary.width &&
              box.y + box.height <= boundary.y + boundary.height
            );
          })
        );
      });
    });
    expect(groupContainment).toBe(true);

    const geometry = await page.locator('[data-visualization="diagram"]').evaluateAll((figures) =>
      figures.map((figure) => {
        const frame = figure.querySelector<HTMLElement>('.visualization-frame');
        // У флоу несколько видов раскладки; измеряется тот, что показан по умолчанию.
        const view = figure.querySelector<HTMLElement>('[data-layout-default]') ?? figure;
        const svg = view.querySelector<SVGSVGElement>('svg');
        const label = view.querySelector<SVGTextElement>('.visualization-node-label');
        if (frame === null || svg === null || label === null)
          throw new Error('Diagram geometry missing.');
        const scale = svg.getBoundingClientRect().width / svg.viewBox.baseVal.width;
        return {
          frameContained: frame.scrollWidth <= frame.clientWidth,
          effectiveLabelSize: Number.parseFloat(getComputedStyle(label).fontSize) * scale,
        };
      }),
    );
    if (testInfo.project.name.startsWith('desktop')) {
      expect(geometry.every((item) => item.frameContained)).toBe(true);
      expect(geometry.every((item) => item.effectiveLabelSize >= 11)).toBe(true);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );

    const groupFill = page.locator('.visualization-group').first();
    const before = await groupFill.evaluate((element) => getComputedStyle(element).fill);
    await page.getByRole('button', { name: 'Switch light and dark scheme' }).click();
    const after = await groupFill.evaluate((element) => getComputedStyle(element).fill);
    expect(after).not.toBe(before);
    await page.getByRole('button', { name: 'Switch light and dark scheme' }).click();

    const capturePath = path.resolve(
      'test-results/captures/diagram-tour',
      `${artifact.format}-${testInfo.project.name}.png`,
    );
    await mkdir(path.dirname(capturePath), { recursive: true });
    await page.screenshot({ path: capturePath, fullPage: true });
  });
}

const presetShowcases = [
  {
    name: 'landing',
    theme: 'neutral',
    heading: 'From Markdown to a page worth sharing',
    artifacts: landingSectionArtifacts,
  },
  {
    name: 'launch-readiness',
    theme: 'beta-launch',
    heading: 'Regional beta launch readiness',
    artifacts: launchReadinessArtifacts,
  },
  {
    name: 'vendor-decision',
    theme: 'calm-paper',
    heading: 'AI support vendor decision packet',
    artifacts: vendorDecisionArtifacts,
  },
  {
    name: 'incident-review',
    theme: 'incident-signal',
    heading: 'OrbitDesk P1 incident review',
    artifacts: incidentReviewArtifacts,
  },
] as const;

const presetRepresentatives = [presetShowcases[0], presetShowcases[2], presetShowcases[3]] as const;

const presetFixtureExpectations = [
  { preset: 'midnight', fontFamily: 'IBM Plex Sans' },
  { preset: 'calm-paper', fontFamily: 'Literata' },
  { preset: 'blueprint', fontFamily: 'Fira Sans' },
] as const;

const expectedPresetCapturePaths = [
  'calm-paper/directory/dark/desktop.png',
  'calm-paper/directory/dark/mobile.png',
  'calm-paper/directory/light/desktop.png',
  'calm-paper/directory/light/mobile.png',
  'calm-paper/single-file/dark/desktop.png',
  'calm-paper/single-file/dark/mobile.png',
  'calm-paper/single-file/light/desktop.png',
  'calm-paper/single-file/light/mobile.png',
  'incident-signal/directory/dark/desktop.png',
  'incident-signal/directory/dark/mobile.png',
  'incident-signal/directory/light/desktop.png',
  'incident-signal/directory/light/mobile.png',
  'incident-signal/single-file/dark/desktop.png',
  'incident-signal/single-file/dark/mobile.png',
  'incident-signal/single-file/light/desktop.png',
  'incident-signal/single-file/light/mobile.png',
  'neutral/directory/dark/desktop.png',
  'neutral/directory/dark/mobile.png',
  'neutral/directory/light/desktop.png',
  'neutral/directory/light/mobile.png',
  'neutral/single-file/dark/desktop.png',
  'neutral/single-file/dark/mobile.png',
  'neutral/single-file/light/desktop.png',
  'neutral/single-file/light/mobile.png',
] as const;

const starters = [
  {
    id: 'document',
    preset: 'release-report',
    heading: 'Release decision report',
    layout: 'document',
    component: '.semantic-timeline',
    image: 'Evidence moving from source through verification to a release decision',
  },
  {
    id: 'research',
    preset: 'aurora',
    heading: 'Assisted authoring research synthesis',
    layout: 'mixed',
    component: '.semantic-chart',
    image: 'Research inputs converging into a recommendation',
  },
  {
    id: 'architecture',
    preset: 'blueprint',
    heading: 'Portable page architecture',
    layout: 'document',
    component: '.semantic-diagram',
    image: 'The source, compiler, artifact, and browser boundary',
  },
  {
    id: 'tutorial',
    preset: 'daylight',
    heading: 'Build your first portable page',
    layout: 'document',
    component: '.semantic-demo',
  },
  {
    id: 'dashboard',
    preset: 'blueprint',
    heading: 'Delivery control room',
    layout: 'dashboard',
    component: '.semantic-filter',
  },
  {
    id: 'landing',
    preset: 'neutral',
    heading: 'From Markdown to a page worth sharing',
    layout: 'landing',
    component: '.semantic-timeline',
  },
  {
    id: 'answer',
    preset: 'calm-paper',
    heading: 'Which search should the help centre use?',
    layout: 'document',
    component: '.semantic-response',
  },
  {
    id: 'code-review',
    preset: 'midnight',
    heading: 'Review: idempotent webhook retries',
    layout: 'document',
    component: '.semantic-findings',
  },
] as const;

/** Стартеры категорий собираются под своим именем с префиксом, остальные примеры — под своим. */
const CATEGORY_STARTERS: ReadonlySet<string> = new Set([
  'document',
  'landing',
  'dashboard',
  'answer',
]);
const pageArtifactUrl = (id: string): string =>
  CATEGORY_STARTERS.has(id) ? starterArtifactUrl(id) : layoutArtifactUrl(id);

/**
 * The compile-request sequence is drawn on a wide screen; on a phone it is shown as its list of steps
 * (`src/browser/diagram-forms.ts`), because the drawing would have to shrink below readable text and it stays
 * one tap away in the full-screen viewer. Catches a drawing squeezed on a phone, or the list shown in place of
 * a drawing that fits.
 */
async function expectSequenceForm(page: Page, phone: boolean): Promise<void> {
  const figure = page.locator('[data-diagram-type="sequence"]').first();
  const drawing = figure.getByRole('img', {
    name: /Compile request sequence/u,
    includeHidden: true,
  });
  const list = figure.locator('[data-sequence-list]');
  await expect(figure).toHaveAttribute('data-diagram-form', phone ? 'list' : 'drawing');
  if (!phone) {
    await expect(drawing).toBeVisible();
    await expect(list).toBeHidden();
    return;
  }
  await expect(drawing).toBeHidden();
  await expect(list).toBeVisible();
  await expect(list.locator('.visualization-sequence-step')).toHaveText([
    'Authoring agent → Source loader: load source',
    'Source loader → Compiler: validated graph',
    'Compiler → Browser: write artifact',
    'Browser → Authoring agent: review result',
  ]);
}

/**
 * On a phone a prose table that cannot fit readably is laid out as labelled cards (`src/render/tables.ts`,
 * the table rules of `src/blocks/table.css`) instead of scrolling sideways. Catches a squeezed grid or a sideways
 * scroll on a phone, and header text broken inside words.
 */
async function expectPhoneTableCards(table: Locator): Promise<void> {
  const form = await table.evaluate((element) => ({
    row: getComputedStyle(element.querySelector('tbody tr') as Element).display,
    overflow: element.scrollWidth - element.clientWidth,
    headerWrap: getComputedStyle(element.querySelector('th') as Element).overflowWrap,
  }));
  expect(form).toEqual({ row: 'block', overflow: 0, headerWrap: 'normal' });
}

async function expectCurrentNavigation(page: Page, targetId: string): Promise<void> {
  const current = page.locator('[data-navigation] a[aria-current="location"]');
  await expect(current).toHaveCount(1);
  await expect(current).toHaveAttribute('href', `#${targetId}`);
}

interface MotionEvidence {
  readonly rafRequests: number;
  readonly documentScrollAdds: number;
  readonly documentScrollRemoves: number;
  readonly windowResizeAdds: number;
  readonly windowResizeRemoves: number;
  readonly observers: number;
  readonly observerDisconnects: number;
  readonly revealTargets: number;
  readonly revealUnobserves: number;
}

async function readMotionEvidence(page: Page): Promise<MotionEvidence> {
  return page.evaluate(
    () =>
      (
        window as unknown as {
          readonly __motionEvidence: MotionEvidence;
        }
      ).__motionEvidence,
  );
}

for (const starter of starters) {
  test(`starter ${starter.id} is useful, responsive, and interactive from file URL`, async ({
    page,
  }, testInfo) => {
    await page.goto(pageArtifactUrl(starter.id));
    await expect(page.locator('html')).toHaveAttribute('data-layout', starter.layout);
    await expect(page.locator('html')).toHaveAttribute('data-theme', starter.preset);
    await expect(page.getByRole('heading', { name: starter.heading, level: 1 })).toBeVisible();
    await expect(page.locator(starter.component).first()).toBeVisible();
    await expect(page.locator('body')).not.toContainText(/lorem ipsum|todo|placeholder/iu);
    if ('image' in starter) await expectLoadedImage(page.getByRole('img', { name: starter.image }));

    switch (starter.id) {
      case 'document': {
        const disclosure = page.locator('[data-disclosure]');
        await disclosure.getByText('Open the residual-risk register', { exact: true }).click();
        await expect(disclosure).toHaveAttribute('open', '');
        break;
      }
      case 'research': {
        const constraints = page.getByRole('tab', { name: 'Constraints' });
        await constraints.click();
        await expect(constraints).toHaveAttribute('aria-selected', 'true');
        break;
      }
      case 'architecture': {
        const opener = page.getByRole('button', { name: 'Open review checklist' });
        await opener.click();
        await expect(
          page.getByRole('dialog', { name: 'Architecture review checklist' }),
        ).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(opener).toBeFocused();
        break;
      }
      case 'tutorial': {
        const output = page.locator('[data-demo-output]');
        await expect(output).toHaveText('0');
        await page.getByRole('button', { name: 'Increment' }).click();
        await expect(output).toHaveText('1');
        break;
      }
      case 'dashboard': {
        const search = page.getByRole('searchbox', { name: 'Filter' });
        await search.fill('Product');
        await expect(page.locator('[data-filter-count]')).toHaveText('1 item');
        const toggle = page.getByRole('switch', { name: 'Show external release boundary' });
        await toggle.click();
        await expect(toggle).toHaveAttribute('aria-checked', 'true');
        break;
      }
      case 'landing': {
        const trigger = page.getByRole('button', { name: 'Why does file:// matter?' });
        await trigger.click();
        await expect(page.getByRole('dialog', { name: 'Portability details' })).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(trigger).toBeFocused();
        break;
      }
      case 'answer': {
        const choice = page.getByRole('radio', { name: 'Hybrid ranking' });
        await choice.check();
        await expect(choice).toBeChecked();
        break;
      }
      case 'code-review': {
        await expect(page.locator('.semantic-findings-summary li')).toHaveText([
          'Blocking 1',
          'Major 1',
          'Minor 1',
        ]);
        await expect(page.locator('.semantic-diff .line[data-diff="add"]')).toHaveCount(7);
        break;
      }
    }

    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    const captureDirectory = path.resolve('test-results/starter-captures', testInfo.project.name);
    await mkdir(captureDirectory, { recursive: true });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({
      path: path.join(captureDirectory, `${starter.id}.png`),
      fullPage: true,
    });
  });
}

test('every shipped example stays substantial, localized, and contained on large and mobile screens', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');

  // Standalone scenes have no toolbar. Their language follows the browser.
  const russian = await page.context().newPage();
  await russian.addInitScript(() => {
    Object.defineProperty(navigator, 'languages', { get: () => ['ru-RU'] });
  });
  for (const artifact of portfolioArtifacts) {
    for (const viewport of [
      { width: 2560, height: 1440 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(viewport);
      await page.goto(artifact.url);
      await expect(page.locator('h1')).toBeVisible();
      const section = artifact.scene ? 'section.semantic-composition' : 'section.semantic-section';
      await expect(page.locator(section).first()).toBeVisible();
      await expect(page.locator('main p').filter({ hasText: /^:{3,}$/u })).toHaveCount(0);

      const geometry = await page.evaluate(() => {
        const heading = document.querySelector<HTMLElement>('h1');
        if (heading === null) throw new Error('Example heading is absent.');
        return {
          headingHeight: heading.getBoundingClientRect().height,
          documentHeight: document.documentElement.scrollHeight,
          contained: document.documentElement.scrollWidth <= document.documentElement.clientWidth,
        };
      });
      expect(geometry.contained, `${artifact.id} at ${viewport.width}px`).toBe(true);
      expect(geometry.headingHeight, `${artifact.id} at ${viewport.width}px`).toBeLessThan(
        viewport.height * 0.45,
      );
      // Презентация не прокручивается: её объём — слайды, а не высота документа.
      if (artifact.scene) {
        // A short scene has its own structure and need not fill a second screen.
        await expect(page.locator('[data-composition-object]').nth(1)).toBeVisible();
        await expect(page.locator('html')).toHaveAttribute('lang', 'en');
        await russian.setViewportSize(viewport);
        await russian.goto(artifact.url);
        await expect(russian.locator('html')).toHaveAttribute(
          'lang',
          artifact.russian ? 'ru' : 'en',
        );
        await expect(russian.locator('[data-composition-object]').nth(1)).toBeVisible();
        expect(
          await russian.evaluate(
            () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
          ),
          artifact.id,
        ).toBe(true);
        continue;
      }
      if ((await page.locator('html').getAttribute('data-layout')) === 'slides') {
        expect(await page.locator('section[data-slide]').count()).toBeGreaterThanOrEqual(4);
      } else {
        expect(geometry.documentHeight, `${artifact.id} at ${viewport.width}px`).toBeGreaterThan(
          viewport.height * 1.2,
        );
      }

      const language = page.locator('[data-language-select]');
      await expect(language).toHaveValue('en');
      await language.selectOption('ru');
      await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
        ),
        `${artifact.id} Russian at ${viewport.width}px`,
      ).toBe(true);
    }
  }
  await russian.close();
});

for (const artifact of landingSectionArtifacts) {
  test(`${artifact.format} section and action contract is semantic and responsive from file URL`, async ({
    page,
  }, testInfo) => {
    await page.goto(artifact.url);
    const sections = page.locator('section.semantic-section');
    await expect(sections).toHaveCount(5);
    await expect(page.locator('#demo')).toHaveAttribute('data-place', 'opening');
    await expect(page.locator('#workflow')).toHaveAttribute('aria-labelledby', 'workflow-title');
    await expect(
      page.getByRole('heading', { name: 'Start with the work, not the framework', level: 2 }),
    ).toHaveAttribute('id', 'workflow-title');
    await expect(page.locator('#workflow')).toHaveAttribute('data-recipe', 'hero');
    await expect(page.locator('#proof')).toHaveAttribute('data-recipe', 'evidence');
    await expect(page.locator('#boundaries')).toHaveAttribute('data-align', 'center');
    await expect(page.locator('#boundaries')).toHaveAttribute('data-recipe', 'hero');

    const navigation = page.locator('[data-navigation]');
    await expect(navigation.locator('a')).toHaveCount(5);
    await expect(navigation.locator('a', { hasText: 'Workflow' })).toHaveAttribute(
      'href',
      '#workflow',
    );
    await expect(navigation.locator('a', { hasText: 'Proof' })).toHaveAttribute('href', '#proof');

    const primary = page.locator('.semantic-action[data-kind="primary"]').first();
    const secondary = page.locator('.semantic-action[data-kind="secondary"]').first();
    const quiet = page.locator('.semantic-action[data-kind="quiet"]').first();
    await expect(primary).toHaveAttribute('href', '#workflow');
    await expect(secondary).toHaveAttribute('href', '#proof');
    await expect(quiet).toHaveAttribute('href', '#boundaries');
    await primary.focus();
    await expect(primary).toBeFocused();
    expect(
      await primary.evaluate((element) =>
        Number.parseFloat(getComputedStyle(element).outlineWidth),
      ),
    ).toBeGreaterThan(0);

    const contrastActions = page.locator('#boundaries .semantic-action');
    await expect(contrastActions).toHaveCount(3);
    const themeVariants = [
      { theme: 'light', colorScheme: 'light' },
      { theme: 'dark', colorScheme: 'dark' },
      { theme: 'system', colorScheme: 'light' },
      { theme: 'system', colorScheme: 'dark' },
    ] as const;
    await addBuiltInThemes(page);
    for (const variant of themeVariants) {
      await page.emulateMedia({ colorScheme: variant.colorScheme });
      // Каждая встроенная тема приносит свой акцент: индиго, бирюзу, коралл, фосфор.
      for (const { name: accent, attributes } of BUILT_IN_THEME_ATTRIBUTES) {
        await page.locator('html').evaluate(
          (root, state) => {
            for (const [name, value] of Object.entries(state.attributes))
              root.setAttribute(name, value);
            root.dataset.scheme = state.theme;
          },
          { theme: variant.theme, attributes },
        );
        for (const tone of ['plain', 'soft', 'accent', 'contrast'] as const) {
          await page.locator('#boundaries').evaluate((section, value) => {
            section.dataset.tone = value;
          }, tone);
          for (const kind of ['primary', 'secondary', 'quiet'] as const) {
            const action = page.locator(`#boundaries .semantic-action[data-kind="${kind}"]`);
            await action.focus();
            const contrast = await action.evaluate((element) => {
              const section = element.closest<HTMLElement>('.semantic-section');
              if (section === null) throw new Error('Action has no owning section.');
              const actionStyle = getComputedStyle(element);
              const sectionStyle = getComputedStyle(section);
              const parseRgb = (value: string): readonly [number, number, number] => {
                const channels = value
                  .match(/[\d.]+/gu)
                  ?.slice(0, 3)
                  .map(Number);
                if (channels?.length !== 3) throw new Error(`Unsupported computed color: ${value}`);
                return channels as unknown as readonly [number, number, number];
              };
              const luminance = (value: string): number => {
                const linearize = (channel: number): number => {
                  const normalized = channel / 255;
                  return normalized <= 0.04045
                    ? normalized / 12.92
                    : ((normalized + 0.055) / 1.055) ** 2.4;
                };
                const [red, green, blue] = parseRgb(value);
                return (
                  0.2126 * linearize(red) + 0.7152 * linearize(green) + 0.0722 * linearize(blue)
                );
              };
              const ratio = (first: string, second: string): number => {
                const firstLuminance = luminance(first);
                const secondLuminance = luminance(second);
                const lighter = Math.max(firstLuminance, secondLuminance);
                const darker = Math.min(firstLuminance, secondLuminance);
                return (lighter + 0.05) / (darker + 0.05);
              };
              const transparent = (value: string): boolean => value.endsWith(', 0)');
              const sectionBackground = transparent(sectionStyle.backgroundColor)
                ? getComputedStyle(document.body).backgroundColor
                : sectionStyle.backgroundColor;
              const ownBackground = actionStyle.backgroundColor;
              const textBackground = transparent(ownBackground) ? sectionBackground : ownBackground;
              return {
                text: ratio(actionStyle.color, textBackground),
                focus: ratio(actionStyle.outlineColor, sectionBackground),
                outlineWidth: Number.parseFloat(actionStyle.outlineWidth),
              };
            });
            expect(
              contrast.text,
              `${artifact.format}/${variant.theme}/${accent}/${tone}/${kind}/text`,
            ).toBeGreaterThanOrEqual(4.5);
            expect(
              contrast.focus,
              `${artifact.format}/${variant.theme}/${accent}/${tone}/${kind}/focus`,
            ).toBeGreaterThanOrEqual(3);
            expect(
              contrast.outlineWidth,
              `${artifact.format}/${variant.theme}/${accent}/${tone}/${kind}/outline`,
            ).toBeGreaterThan(0);
          }
        }
      }
    }

    await page.emulateMedia({ colorScheme: 'light' });
    await page.locator('html').evaluate(
      (root, attributes) => {
        for (const [name, value] of Object.entries(attributes)) root.setAttribute(name, value);
        root.dataset.scheme = 'light';
      },
      BUILT_IN_THEME_ATTRIBUTES.find((theme) => theme.name === 'synthwave')?.attributes ?? {},
    );
    await page.locator('#boundaries').evaluate((section) => {
      section.dataset.tone = 'contrast';
    });
    await page.locator('#boundaries .semantic-action[data-kind="quiet"]').focus();
    await page.evaluate(() => scrollTo(0, 0));
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );

    const captureDirectory = path.resolve('test-results/step-1-captures', testInfo.project.name);
    await mkdir(captureDirectory, { recursive: true });
    await page.screenshot({
      path: path.join(captureDirectory, `${artifact.format}-landing.png`),
      fullPage: true,
    });
  });
}

test('generated artifact is navigable and interactive from file URL', async ({ page }) => {
  await page.goto(artifactUrl);

  await expect(page).toHaveTitle('Portable architecture report');
  await expect(page.getByRole('heading', { name: 'Architecture report' })).toBeVisible();
  const navigation = page.locator('[data-navigation]');
  await expect(navigation).toBeAttached();
  await expect(navigation.getByText('Decision branches', { exact: true })).toHaveAttribute(
    'href',
    '#decision-branches',
  );
  await expect(page.locator('pre code')).toContainText("const output = 'single-file';");
  const embeddedImage = page.getByRole('img', { name: 'Runtime placement' });
  await expect(embeddedImage).toHaveAttribute('src', /^data:image\/svg\+xml;base64,/u);
  await expectLoadedImage(embeddedImage);

  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeVisible();

  const demoOutput = page.locator('[data-demo-output]');
  await expect(demoOutput).toHaveText('1');
  await page.getByRole('button', { name: 'Increment' }).click();
  await expect(demoOutput).toHaveText('3');

  const theme = page.locator('html');
  const before = await theme.getAttribute('data-scheme');
  await page.getByRole('button', { name: 'Switch light and dark scheme' }).click();
  await expect(theme).not.toHaveAttribute('data-scheme', before ?? '');
});

test('code copy control handles file URL clipboard behavior without runtime errors', async ({
  page,
}) => {
  await page.goto(artifactUrl);
  const copy = page.getByRole('button', { name: 'Copy' });
  await copy.focus();
  await page.keyboard.press('Enter');
  await expect(copy).toHaveText(/Copied|Copy unavailable/);
});

test('directory artifact loads external assets directly from file URL', async ({ page }) => {
  await page.goto(directoryArtifactUrl);
  await expect(page.getByRole('heading', { name: 'Architecture report' })).toBeVisible();
  await expect(page.locator('pre code')).toContainText("const output = 'single-file';");
  const externalImage = page.getByRole('img', { name: 'Runtime placement' });
  await expect(externalImage).toHaveAttribute(
    'src',
    /^assets\/runtime-placement\.[a-f0-9]{12}\.svg$/u,
  );
  await expectLoadedImage(externalImage);

  const before = await page.locator('html').getAttribute('data-scheme');
  await page.getByRole('button', { name: 'Switch light and dark scheme' }).click();
  await expect(page.locator('html')).not.toHaveAttribute('data-scheme', before ?? '');
  await page.getByRole('button', { name: 'Increment' }).click();
  await expect(page.locator('[data-demo-output]')).toHaveText('3');
});

for (const fixture of [
  { file: 'code-tutorial.html', heading: 'Code tutorial', selector: '[data-demo-counter]' },
  { file: 'work-report.html', heading: 'Weekly work report', selector: '.semantic-callout' },
  { file: 'landing.html', heading: 'Portable reports for agents', selector: '.semantic-cards' },
] as const) {
  test(`representative ${fixture.file} artifact is semantic and portable`, async ({ page }) => {
    const url = pathToFileURL(path.resolve('test-results/e2e-generated', fixture.file)).href;
    await page.goto(url);
    await expect(page.getByRole('heading', { name: fixture.heading, level: 1 })).toBeVisible();
    await expect(page.locator(fixture.selector)).toBeVisible();
    await expect(page.locator('.report-shell')).toHaveAttribute('data-has-navigation', 'false');
    expect(
      await page.locator('.report-shell').evaluate((shell) => {
        const content = shell.querySelector<HTMLElement>('.report-content');
        return content === null
          ? 0
          : content.getBoundingClientRect().width / shell.getBoundingClientRect().width;
      }),
    ).toBeGreaterThan(0.75);
    if (fixture.file === 'landing.html') {
      await expect(page.getByRole('button', { name: 'Contents' })).toHaveCount(0);
      await expect(page.locator('[data-navigation]')).toHaveCount(0);
    }
  });
}

test('in-flow contents keeps exact section headings and remains visible with the mobile drawer closed', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  const captureRoot = path.resolve('test-results/step-7-captures/in-flow-contents');
  await rm(captureRoot, { recursive: true, force: true });
  await mkdir(captureRoot, { recursive: true });
  for (const artifact of navigationArtifacts) {
    await page.setViewportSize({ width: 1200, height: 900 });
    await page.goto(artifact.url);
    const inFlow = page.locator('[data-in-flow-contents]');
    await expect(inFlow).toBeVisible();
    await expect(inFlow.locator('a')).toHaveText([
      'Alpha section',
      'Beta section asks a deliberately long question about final target ownership',
      'Gamma section',
    ]);
    await expect(inFlow.locator('a').nth(1)).toHaveAttribute('href', '#beta');
    await expect(page.locator('[data-navigation] a')).toHaveText(['Alpha', 'Beta', 'Gamma']);
    await inFlow.screenshot({ path: path.join(captureRoot, `${artifact.format}-desktop.png`) });

    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.locator('[data-nav-dialog]')).toBeHidden();
    await expect(inFlow).toBeVisible();
    await inFlow.screenshot({ path: path.join(captureRoot, `${artifact.format}-mobile.png`) });
    await inFlow.locator('a[href="#beta"]').click();
    await expect(page).toHaveURL(/#beta$/u);
    await expect(page.locator('#beta-title')).toBeVisible();
    await expect(inFlow).toBeVisible();
  }
});

test('section lead stays prose and nearby definitions retain their appendix route in every visual profile', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  const captureRoot = path.resolve('test-results/step-8-captures/section-prose');
  await rm(captureRoot, { recursive: true, force: true });
  await mkdir(captureRoot, { recursive: true });
  for (const artifact of sectionProseArtifacts) {
    await page.setViewportSize({ width: 1200, height: 900 });
    await page.goto(artifact.url);
    const lead = page.locator('#thesis > .semantic-lead');
    const appendix = page.locator('[data-glossary-appendix]');
    await expect(lead).toBeVisible();
    await expect(lead).toHaveJSProperty('tagName', 'P');
    await expect(lead).toContainText('begins as emphasized prose without becoming a callout');
    await expect(page.locator('#thesis > .semantic-callout')).toHaveCount(0);
    await expect(page.locator('#thesis > .semantic-glossary')).toHaveCount(0);
    await expect(appendix.locator('#glossary-nearby')).toHaveCount(1);
    const term = lead.locator('[data-glossary-trigger]');
    await term.focus();
    const fullDefinition = page.getByRole('link', { name: 'View full definition' });
    await expect(fullDefinition).toBeVisible();
    await fullDefinition.click();
    await expect(page).toHaveURL(/#glossary-nearby$/u);
    await expect(appendix.locator('#glossary-nearby')).toBeVisible();

    await page.goto(artifact.url);
    for (const theme of ['light', 'dark'] as const) {
      if (theme === 'dark') {
        await page.locator('[data-scheme-toggle]').click();
        await expect(page.locator('html')).toHaveAttribute('data-scheme', 'dark');
      }
      for (const viewport of [
        { name: 'desktop', width: 1200, height: 900 },
        { name: 'mobile', width: 390, height: 844 },
      ] as const) {
        await page.setViewportSize({ width: viewport.width, height: viewport.height });
        await expect(lead).toBeVisible();
        await expect(appendix).toBeVisible();
        await page.screenshot({
          fullPage: true,
          path: path.join(captureRoot, `${artifact.format}-${theme}-${viewport.name}.png`),
        });
      }
    }
  }
});

test('desktop navigation has one total current state and a non-modal session collapse in both formats', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const artifact of navigationArtifacts) {
    await page.goto(artifact.url);
    const navigation = page.locator('[data-navigation]');
    await expect(navigation.locator('a')).toHaveCount(3);
    await expect(navigation).not.toContainText('Alpha detail');
    await expect(page.locator('[role="menu"]')).toHaveCount(0);
    await expect(navigation.locator('[aria-live]')).toHaveCount(0);
    await expectCurrentNavigation(page, 'alpha');

    expect(
      await page.evaluate(() => {
        let geometryReads = 0;
        for (const heading of document.querySelectorAll<HTMLElement>(
          '[data-navigation] a[href^="#"]',
        )) {
          const target = document.querySelector<HTMLElement>(heading.getAttribute('href') ?? '');
          const ownedHeading = target?.querySelector<HTMLElement>(':scope > h2') ?? target;
          if (ownedHeading === null) continue;
          const getBoundingClientRect = ownedHeading.getBoundingClientRect.bind(ownedHeading);
          ownedHeading.getBoundingClientRect = () => {
            geometryReads += 1;
            return getBoundingClientRect();
          };
        }
        for (let index = 0; index < 5; index += 1) dispatchEvent(new Event('scroll'));
        return geometryReads;
      }),
    ).toBe(0);

    const toggle = page.locator('[data-nav-toggle]');
    await expect(toggle).toHaveAccessibleName('Hide contents');
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('[data-nav-outside][inert]')).toHaveCount(0);
    const expandedColumns = await page
      .locator('.report-shell')
      .evaluate((element) => getComputedStyle(element).gridTemplateColumns);
    await toggle.click();
    await expect(toggle).toHaveAccessibleName('Show contents');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(navigation).toBeHidden();
    await expect(toggle).toBeFocused();
    const collapsedColumns = await page
      .locator('.report-shell')
      .evaluate((element) => getComputedStyle(element).gridTemplateColumns);
    expect(expandedColumns).not.toBe(collapsedColumns);
    expect(collapsedColumns.trim().split(/\s+/u)).toHaveLength(1);
    await toggle.press('Enter');
    await expect(toggle).toHaveAccessibleName('Hide contents');
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(navigation).toBeVisible();
    expect(
      await page
        .locator('.report-shell')
        .evaluate((element) => getComputedStyle(element).gridTemplateColumns),
    ).toBe(expandedColumns);
    await toggle.press('Enter');
    await expect(toggle).toHaveAccessibleName('Show contents');
    await expect(navigation).toBeHidden();
    await page.keyboard.press('Tab');
    await expect(page.locator('.topbar-title')).toBeFocused();
    await page.reload();
    await expect(toggle).toHaveAccessibleName('Hide contents');
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(navigation).toBeVisible();

    for (const [hash, owner] of [
      ['#alpha', 'alpha'],
      ['#alpha-detail', 'alpha'],
      ['#beta-detail', 'beta'],
      ['#modal-1', 'beta'],
      ['#navigation-runtime-fixture', 'alpha'],
      ['#appendix-outside-navigation', 'gamma'],
    ] as const) {
      await page.evaluate((value) => {
        location.hash = value;
      }, hash);
      await expectCurrentNavigation(page, owner);
    }

    await page.evaluate(() => {
      history.replaceState(null, '', '#missing-target');
      scrollTo({ top: 0, behavior: 'instant' });
      dispatchEvent(new Event('resize'));
    });
    await expectCurrentNavigation(page, 'alpha');
    await page.evaluate(() => dispatchEvent(new Event('resize')));
    await expectCurrentNavigation(page, 'alpha');

    await page.evaluate(() => {
      const heading = document.getElementById('beta-title');
      if (heading === null) throw new Error('Missing Beta heading.');
      scrollTo({ top: scrollY + heading.getBoundingClientRect().top - 70, behavior: 'instant' });
    });
    await expectCurrentNavigation(page, 'beta');
    await page.evaluate(() => {
      location.hash = '#another-missing-target';
    });
    await expectCurrentNavigation(page, 'beta');
    await page.evaluate(() => {
      history.replaceState(null, '', location.pathname);
      dispatchEvent(new HashChangeEvent('hashchange'));
    });
    await expectCurrentNavigation(page, 'beta');
    await page.evaluate(() => {
      const heading = document.getElementById('alpha-title');
      if (heading === null) throw new Error('Missing Alpha heading.');
      scrollTo({ top: scrollY + heading.getBoundingClientRect().top - 70, behavior: 'instant' });
    });
    await expectCurrentNavigation(page, 'alpha');

    await page.evaluate(() => {
      const heading = document.getElementById('beta-title');
      if (heading === null) throw new Error('Missing Beta heading.');
      scrollTo({ top: scrollY + heading.getBoundingClientRect().top - 70, behavior: 'instant' });
      dispatchEvent(new Event('resize'));
    });
    await expectCurrentNavigation(page, 'beta');

    await page.evaluate(() => {
      scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
      dispatchEvent(new Event('scroll'));
    });
    await expectCurrentNavigation(page, 'gamma');

    await page.evaluate(() => {
      scrollTo({ top: 0, behavior: 'instant' });
      const tops: Readonly<Record<string, number>> = {
        'alpha-title': 70,
        'beta-title': 70,
        'gamma-title': 500,
      };
      for (const [id, top] of Object.entries(tops)) {
        const heading = document.getElementById(id);
        if (heading === null) throw new Error(`Missing ${id}.`);
        Object.defineProperty(heading, 'getBoundingClientRect', {
          configurable: true,
          value: () => new DOMRect(0, top, 400, 40),
        });
      }
      dispatchEvent(new Event('resize'));
    });
    await expectCurrentNavigation(page, 'beta');
  }
});

test('mobile contents drawer uses native modal focus and closes safely in both formats', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  for (const artifact of navigationArtifacts) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(artifact.url);
    const toggle = page.locator('[data-nav-toggle]');
    await expect(toggle).toHaveAccessibleName('Open contents');
    const dialog = page.locator('[data-nav-dialog]');
    await expect(dialog).toBeHidden();
    await toggle.click();
    await expect(dialog).toBeVisible();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByRole('button', { name: 'Close', exact: true })).toBeFocused();
    await expect(page.locator('[data-nav-outside][inert]')).toHaveCount(2);
    await page.keyboard.press('Shift+Tab');
    expect(await dialog.evaluate((element) => element.contains(document.activeElement))).toBe(true);
    await page.keyboard.press('Tab');
    expect(await dialog.evaluate((element) => element.contains(document.activeElement))).toBe(true);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(toggle).toBeFocused();
    await expect(page.locator('[data-nav-outside][inert]')).toHaveCount(0);

    await toggle.click();
    await page.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(toggle).toBeFocused();

    await toggle.click();
    await dialog.evaluate((element) =>
      element.dispatchEvent(new MouseEvent('click', { bubbles: true })),
    );
    await expect(dialog).toBeHidden();
    await expect(toggle).toBeFocused();

    await toggle.click();
    await page.locator('[data-navigation] a[href="#beta"]').click();
    await expect(dialog).toBeHidden();
    await expect(page.locator('#beta-title')).toBeFocused();
    await expectCurrentNavigation(page, 'beta');

    await toggle.click();
    await page.setViewportSize({ width: 1200, height: 900 });
    await expect(dialog).toBeHidden();
    await expect(toggle).toBeFocused();
    await expect(toggle).toHaveAccessibleName('Hide contents');
    await expect(page.locator('[data-nav-desktop-host] [data-navigation]')).toBeVisible();
  }
});

test('navigation fallback keeps hash ownership deterministic without IntersectionObserver', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  await page.addInitScript(() => {
    Reflect.deleteProperty(window, 'IntersectionObserver');
  });
  for (const artifact of navigationArtifacts) {
    const pageErrors: string[] = [];
    const recordPageError = (error: Error): void => {
      pageErrors.push(error.message);
    };
    page.on('pageerror', recordPageError);
    const initialHashes = [
      ['#beta', 'beta'],
      ['#beta-detail', 'beta'],
      ['#modal-1', 'beta'],
      ['#navigation-runtime-fixture', 'alpha'],
      ['#appendix-outside-navigation', 'gamma'],
      ['#missing-target', 'alpha'],
      ['#%E0%A4%A', 'alpha'],
      ['', 'alpha'],
    ] as const;
    for (const [hash, expectedOwner] of initialHashes) {
      // Каждый якорь — начальный, то есть новая загрузка. Переход на тот же адрес с другим якорем —
      // переход внутри документа: плавная прокрутка (`scroll-behavior: smooth`) идёт от места прошлого
      // якоря по настоящему времени, и глава, выбранная по геометрии для отсутствующего якоря, зависела
      // от того, сколько этой прокрутки успело пройти; под нагрузкой машины — другая глава.
      await page.goto('about:blank');
      await page.goto(`${artifact.url}${hash}`);
      await expectCurrentNavigation(page, expectedOwner);
      await expect(page.locator('[data-reveal-pending]')).toHaveCount(0);
      // Её `scrollend`, пришедший позже, выбирает главу поверх следующего шага: шаг начинается с покоя.
      await settleVisualState(page);
    }
    expect(pageErrors).toEqual([]);
    page.off('pageerror', recordPageError);

    await page.goto(`${artifact.url}#beta-detail`);
    expect(await page.evaluate(() => 'onscrollend' in window)).toBe(true);
    await expectCurrentNavigation(page, 'beta');
    await settleVisualState(page);
    // Меняется только высота окна: так проверяется сам проход геометрии после resize, а не то, как
    // шрифт страницы переносит текст выше места чтения при другой ширине.
    const width = page.viewportSize()?.width ?? 1280;
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate(() => dispatchEvent(new Event('resize')));
    await expectCurrentNavigation(page, 'beta');
    await page.evaluate(() => {
      history.replaceState(null, '', '#beta-detail');
      dispatchEvent(new HashChangeEvent('hashchange'));
    });
    await expectCurrentNavigation(page, 'beta');
    await page.evaluate(() => {
      history.replaceState(null, '', '#navigation-runtime-fixture');
      dispatchEvent(new HashChangeEvent('hashchange'));
    });
    await expectCurrentNavigation(page, 'alpha');
    await page.evaluate(() => {
      history.replaceState(null, '', '#appendix-outside-navigation');
      dispatchEvent(new HashChangeEvent('hashchange'));
    });
    await expectCurrentNavigation(page, 'gamma');
    await page.evaluate(() => {
      const appendix = document.getElementById('appendix-outside-navigation');
      if (appendix === null) throw new Error('Missing appendix heading.');
      scrollTo({
        top: scrollY + appendix.getBoundingClientRect().top - 70,
        behavior: 'instant',
      });
      dispatchEvent(new Event('scroll'));
      dispatchEvent(new Event('scrollend'));
    });
    await expectCurrentNavigation(page, 'gamma');
    await page.evaluate(() => {
      history.replaceState(null, '', location.pathname);
      dispatchEvent(new HashChangeEvent('hashchange'));
    });
    await expectCurrentNavigation(page, 'gamma');
    await page.evaluate(() => {
      history.replaceState(null, '', '#beta-detail');
      dispatchEvent(new HashChangeEvent('hashchange'));
    });
    await expectCurrentNavigation(page, 'beta');
    await page.evaluate(() => {
      scrollTo({ top: 0, behavior: 'instant' });
      dispatchEvent(new Event('scroll'));
      dispatchEvent(new Event('scrollend'));
    });
    await expectCurrentNavigation(page, 'alpha');

    await page.evaluate(() => {
      const heading = document.getElementById('beta-title');
      if (heading === null) throw new Error('Missing Beta heading.');
      scrollTo({ top: scrollY + heading.getBoundingClientRect().top - 70, behavior: 'instant' });
      dispatchEvent(new Event('scroll'));
      dispatchEvent(new Event('scrollend'));
    });
    await expectCurrentNavigation(page, 'beta');
    await page.evaluate(() => {
      history.replaceState(null, '', '#missing-at-beta');
      dispatchEvent(new HashChangeEvent('hashchange'));
    });
    await expectCurrentNavigation(page, 'beta');
    await page.evaluate(() => {
      history.replaceState(null, '', location.pathname);
      dispatchEvent(new HashChangeEvent('hashchange'));
    });
    await expectCurrentNavigation(page, 'beta');

    await page.evaluate(() => {
      const tops: Readonly<Record<string, number>> = {
        'alpha-title': 70,
        'beta-title': 70,
        'gamma-title': 500,
      };
      for (const [id, top] of Object.entries(tops)) {
        const heading = document.getElementById(id);
        if (heading === null) throw new Error(`Missing ${id}.`);
        Object.defineProperty(heading, 'getBoundingClientRect', {
          configurable: true,
          value: () => new DOMRect(0, top, 400, 40),
        });
      }
      dispatchEvent(new Event('resize'));
    });
    await expectCurrentNavigation(page, 'beta');
    await page.evaluate(() => {
      for (const id of ['alpha-title', 'beta-title', 'gamma-title']) {
        const heading = document.getElementById(id);
        if (heading === null) throw new Error(`Missing ${id}.`);
        Reflect.deleteProperty(heading, 'getBoundingClientRect');
      }
    });

    const geometryReads = await page.evaluate(() => {
      let reads = 0;
      for (const link of document.querySelectorAll<HTMLAnchorElement>(
        '[data-navigation] a[href^="#"]',
      )) {
        const target = document.querySelector<HTMLElement>(link.hash);
        const heading = target?.querySelector<HTMLElement>(':scope > h2') ?? target;
        if (heading === null || heading === undefined) continue;
        const getBoundingClientRect = heading.getBoundingClientRect.bind(heading);
        heading.getBoundingClientRect = () => {
          reads += 1;
          return getBoundingClientRect();
        };
      }
      for (let index = 0; index < 5; index += 1) dispatchEvent(new Event('scroll'));
      const duringScroll = reads;
      dispatchEvent(new Event('scrollend'));
      return { duringScroll, afterScrollEnd: reads };
    });
    expect(geometryReads).toEqual({ duringScroll: 0, afterScrollEnd: 3 });

    await page.locator('[data-navigation] a[href="#gamma"]').click();
    await expectCurrentNavigation(page, 'gamma');
    await settleVisualState(page);
    await expectCurrentNavigation(page, 'gamma');
    await page.evaluate(() => {
      history.replaceState(null, '', location.pathname);
      dispatchEvent(new HashChangeEvent('hashchange'));
      scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
      dispatchEvent(new Event('scroll'));
    });
    await expectCurrentNavigation(page, 'gamma');
  }
});

test('navigation coalesces geometry without IntersectionObserver or scrollend', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  await page.addInitScript(() => {
    Reflect.deleteProperty(window, 'IntersectionObserver');
    Reflect.deleteProperty(window, 'onscrollend');
    Reflect.deleteProperty(Window.prototype, 'onscrollend');
  });
  for (const artifact of navigationArtifacts) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${artifact.url}#beta-detail`);
    expect(
      await page.evaluate(() => !('IntersectionObserver' in window) && !('onscrollend' in window)),
    ).toBe(true);
    await expect(page.locator('[data-reveal-pending]')).toHaveCount(0);
    await expectCurrentNavigation(page, 'beta');
    await settleVisualState(page);
    await expectCurrentNavigation(page, 'beta');

    const immediateOwner = await page.evaluate(() => {
      const evidence = { headingReads: 0 };
      (
        window as unknown as { __combinedFallbackEvidence: typeof evidence }
      ).__combinedFallbackEvidence = evidence;
      for (const link of document.querySelectorAll<HTMLAnchorElement>(
        '[data-navigation] a[href^="#"]',
      )) {
        const target = document.querySelector<HTMLElement>(link.hash);
        const heading = target?.querySelector<HTMLElement>(':scope > h2') ?? target;
        if (heading === null || heading === undefined) continue;
        const getBoundingClientRect = heading.getBoundingClientRect.bind(heading);
        heading.getBoundingClientRect = () => {
          evidence.headingReads += 1;
          return getBoundingClientRect();
        };
      }
      scrollTo({ top: 0, behavior: 'instant' });
      for (let index = 0; index < 5; index += 1) dispatchEvent(new Event('scroll'));
      return document
        .querySelector<HTMLAnchorElement>('[data-navigation] a[aria-current="location"]')
        ?.getAttribute('href');
    });
    expect(immediateOwner).toBe('#beta');
    await expectCurrentNavigation(page, 'alpha');
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            (
              window as unknown as {
                readonly __combinedFallbackEvidence: { readonly headingReads: number };
              }
            ).__combinedFallbackEvidence.headingReads,
        ),
      )
      .toBe(3);

    const readsBeforeBetaBurst = await page.evaluate(() => {
      const heading = document.getElementById('beta-title');
      if (heading === null) throw new Error('Missing Beta heading.');
      scrollTo({ top: scrollY + heading.getBoundingClientRect().top - 70, behavior: 'instant' });
      const reads = (
        window as unknown as {
          readonly __combinedFallbackEvidence: { readonly headingReads: number };
        }
      ).__combinedFallbackEvidence.headingReads;
      for (let index = 0; index < 5; index += 1) dispatchEvent(new Event('scroll'));
      return reads;
    });
    await expectCurrentNavigation(page, 'beta');
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            (
              window as unknown as {
                readonly __combinedFallbackEvidence: { readonly headingReads: number };
              }
            ).__combinedFallbackEvidence.headingReads,
        ),
      )
      .toBe(readsBeforeBetaBurst + 3);
  }
});

test('navigation returns from hash ownership to geometry when scrollend is unavailable', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  await page.addInitScript(() => {
    Reflect.deleteProperty(window, 'onscrollend');
    Reflect.deleteProperty(Window.prototype, 'onscrollend');
  });
  for (const artifact of navigationArtifacts) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(artifact.url);
    expect(await page.evaluate(() => 'onscrollend' in window)).toBe(false);
    await page.evaluate(() => {
      location.hash = '#beta';
    });
    await expectCurrentNavigation(page, 'beta');
    await settleVisualState(page);
    await expectCurrentNavigation(page, 'beta');
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    await expectCurrentNavigation(page, 'alpha');
    await page.evaluate(() => {
      const heading = document.getElementById('beta-title');
      if (heading === null) throw new Error('Missing Beta heading.');
      scrollTo({ top: scrollY + heading.getBoundingClientRect().top - 70, behavior: 'instant' });
    });
    await expectCurrentNavigation(page, 'beta');
    await page.evaluate(() => {
      const evidence = { headingReads: 0 };
      (
        window as unknown as { __fallbackScrollEvidence: typeof evidence }
      ).__fallbackScrollEvidence = evidence;
      for (const link of document.querySelectorAll<HTMLAnchorElement>(
        '[data-navigation] a[href^="#"]',
      )) {
        const target = document.querySelector<HTMLElement>(link.hash);
        const heading = target?.querySelector<HTMLElement>(':scope > h2') ?? target;
        if (heading === null || heading === undefined) continue;
        const getBoundingClientRect = heading.getBoundingClientRect.bind(heading);
        heading.getBoundingClientRect = () => {
          evidence.headingReads += 1;
          return getBoundingClientRect();
        };
      }
      for (let index = 0; index < 5; index += 1) dispatchEvent(new Event('scroll'));
    });
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            (
              window as unknown as {
                readonly __fallbackScrollEvidence: { readonly headingReads: number };
              }
            ).__fallbackScrollEvidence.headingReads,
        ),
      )
      .toBe(3);
  }
});

test('navigation visual evidence covers every required state, theme, motion profile, and format', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  const captureRoot = path.resolve('test-results/step-3-captures');
  await rm(captureRoot, { recursive: true, force: true });
  let captures = 0;

  for (const artifact of navigationArtifacts) {
    for (const theme of ['light', 'dark'] as const) {
      for (const motion of ['normal', 'reduced'] as const) {
        await page.goto('about:blank');
        await page.emulateMedia({
          colorScheme: theme,
          reducedMotion: motion === 'reduced' ? 'reduce' : 'no-preference',
        });
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto(`${artifact.url}#beta`);
        await page.locator('html').evaluate((element, value) => {
          element.dataset.scheme = value;
        }, theme);
        await expect(page.locator('html')).toHaveAttribute('data-scheme', theme);
        await expectCurrentNavigation(page, 'beta');
        await settleVisualState(page);
        await expectCurrentNavigation(page, 'beta');
        const anchorClearance = await page.evaluate(() => {
          const topbar = document.querySelector('.topbar');
          const heading = document.getElementById('beta-title');
          if (!(topbar instanceof HTMLElement) || !(heading instanceof HTMLElement)) {
            throw new Error('Expected the sticky topbar and Beta heading');
          }
          return heading.getBoundingClientRect().top - topbar.getBoundingClientRect().bottom;
        });
        expect(anchorClearance).toBeGreaterThanOrEqual(0);
        const captureDirectory = path.join(captureRoot, artifact.format, theme, motion);
        await mkdir(captureDirectory, { recursive: true });
        await page.screenshot({ path: path.join(captureDirectory, 'expanded-current-1440.png') });
        captures += 1;

        await page.setViewportSize({ width: 1280, height: 800 });
        const toggle = page.locator('[data-nav-toggle]');
        await expect(toggle).toHaveAccessibleName('Hide contents');
        await toggle.click();
        await expect(page.locator('[data-navigation]')).toBeHidden();
        await settleVisualState(page);
        await page.screenshot({ path: path.join(captureDirectory, 'collapsed-1280.png') });
        captures += 1;

        await page.setViewportSize({ width: 390, height: 844 });
        const dialog = page.locator('[data-nav-dialog]');
        await expect(dialog).toBeHidden();
        await settleVisualState(page);
        await page.screenshot({ path: path.join(captureDirectory, 'drawer-closed-390.png') });
        captures += 1;
        await toggle.click();
        await expect(dialog).toBeVisible();
        await settleVisualState(page);
        await page.screenshot({ path: path.join(captureDirectory, 'drawer-open-390.png') });
        captures += 1;
      }
    }
  }

  expect(captures).toBe(32);
});

test('reduced motion omits progress and reveal machinery while normal motion stays bounded', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  await page.addInitScript(() => {
    const evidence = {
      rafRequests: 0,
      documentScrollAdds: 0,
      documentScrollRemoves: 0,
      windowResizeAdds: 0,
      windowResizeRemoves: 0,
      observers: 0,
      observerDisconnects: 0,
      revealTargets: 0,
      revealUnobserves: 0,
    };
    Object.defineProperty(window, '__motionEvidence', { value: evidence, configurable: true });
    window.requestAnimationFrame = new Proxy(window.requestAnimationFrame, {
      apply(target, thisArg, argumentsList: Parameters<typeof window.requestAnimationFrame>) {
        evidence.rafRequests += 1;
        return Reflect.apply(target, thisArg, argumentsList) as number;
      },
    });
    document.addEventListener = new Proxy(document.addEventListener, {
      apply(target, thisArg, argumentsList: Parameters<typeof document.addEventListener>) {
        if (argumentsList[0] === 'scroll') evidence.documentScrollAdds += 1;
        Reflect.apply(target, thisArg, argumentsList);
        return undefined;
      },
    });
    document.removeEventListener = new Proxy(document.removeEventListener, {
      apply(target, thisArg, argumentsList: Parameters<typeof document.removeEventListener>) {
        if (argumentsList[0] === 'scroll') evidence.documentScrollRemoves += 1;
        Reflect.apply(target, thisArg, argumentsList);
        return undefined;
      },
    });
    window.addEventListener = new Proxy(window.addEventListener, {
      apply(target, thisArg, argumentsList: Parameters<typeof window.addEventListener>) {
        if (argumentsList[0] === 'resize') evidence.windowResizeAdds += 1;
        Reflect.apply(target, thisArg, argumentsList);
        return undefined;
      },
    });
    window.removeEventListener = new Proxy(window.removeEventListener, {
      apply(target, thisArg, argumentsList: Parameters<typeof window.removeEventListener>) {
        if (argumentsList[0] === 'resize') evidence.windowResizeRemoves += 1;
        Reflect.apply(target, thisArg, argumentsList);
        return undefined;
      },
    });
    const NativeObserver = window.IntersectionObserver;
    window.IntersectionObserver = new Proxy(NativeObserver, {
      construct(target, argumentsList) {
        evidence.observers += 1;
        const observer = Reflect.construct(target, argumentsList) as IntersectionObserver;
        observer.observe = new Proxy(observer.observe, {
          apply(observe, observerThis, observeArguments: [Element]) {
            if (observeArguments[0].matches('[data-transition="reveal"]')) {
              evidence.revealTargets += 1;
            }
            Reflect.apply(observe, observerThis, observeArguments);
            return undefined;
          },
        });
        observer.unobserve = new Proxy(observer.unobserve, {
          apply(unobserve, observerThis, unobserveArguments: [Element]) {
            if (unobserveArguments[0].matches('[data-transition="reveal"]')) {
              evidence.revealUnobserves += 1;
            }
            Reflect.apply(unobserve, observerThis, unobserveArguments);
            return undefined;
          },
        });
        observer.disconnect = new Proxy(observer.disconnect, {
          apply(disconnect, observerThis, disconnectArguments: []) {
            evidence.observerDisconnects += 1;
            Reflect.apply(disconnect, observerThis, disconnectArguments);
            return undefined;
          },
        });
        return observer;
      },
    });
  });

  await page.emulateMedia({ reducedMotion: 'no-preference' });
  for (const artifact of defaultMotionArtifacts) {
    await page.goto(artifact.url);
    await expect(page.locator('[data-scroll-progress-indicator]')).toHaveCount(0);
    const disabledEvidence = await readMotionEvidence(page);
    expect(disabledEvidence.rafRequests).toBe(0);
    expect(disabledEvidence.documentScrollAdds).toBe(0);
    // Обычная страница ревью не заказывала, поэтому слушателей на изменение окна стало на один
    // меньше: рабочее место ревью свой не ставит.
    expect(disabledEvidence.windowResizeAdds).toBe(1);
  }

  for (const artifact of navigationArtifacts) {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(artifact.url);
    await expect(page.locator('[data-scroll-progress-indicator]')).toHaveCount(0);
    await expect(page.locator('[data-reveal-pending], [data-reveal-motion]')).toHaveCount(0);
    const reducedEvidence = await readMotionEvidence(page);
    expect(reducedEvidence).toEqual({
      rafRequests: 0,
      documentScrollAdds: 0,
      documentScrollRemoves: 0,
      windowResizeAdds: 1,
      windowResizeRemoves: 0,
      observers: 1,
      observerDisconnects: 0,
      revealTargets: 0,
      revealUnobserves: 0,
    });
    expect(
      await page.locator('#beta').evaluate((element) => ({
        opacity: getComputedStyle(element).opacity,
        transform: getComputedStyle(element).transform,
      })),
    ).toEqual({ opacity: '1', transform: 'none' });

    await page.goto('about:blank');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto(artifact.url);
    const progress = page.locator('[data-scroll-progress-indicator]');
    await expect(progress).toBeAttached();
    expect(
      await page.locator('html').evaluate((element) => ({
        duration: element.style.getPropertyValue('--motion-reveal-duration'),
        translation: element.style.getPropertyValue('--motion-reveal-translation'),
      })),
    ).toEqual({
      duration: `${PAGE_MOTION_POLICY.sectionReveal.durationMs}ms`,
      translation: `${PAGE_MOTION_POLICY.sectionReveal.translationPx}px`,
    });
    const beta = page.locator('#beta');
    await expect(beta).toHaveAttribute('data-reveal-pending', '');
    const initialMotion = await beta.evaluate((element) => {
      const moving = element.firstElementChild;
      if (!(moving instanceof HTMLElement)) throw new Error('Expected reveal content.');
      const style = getComputedStyle(moving);
      return {
        ownerTransform: getComputedStyle(element).transform,
        opacity: style.opacity,
        translationY: new DOMMatrix(style.transform).m42,
        duration: style.transitionDuration,
        properties: style.transitionProperty,
      };
    });
    expect(initialMotion.ownerTransform).toBe('none');
    expect(Number.parseFloat(initialMotion.opacity)).toBeLessThan(1);
    expect(initialMotion.translationY).toBeGreaterThan(0);
    expect(initialMotion.translationY).toBeLessThanOrEqual(
      PAGE_MOTION_POLICY.sectionReveal.translationPx,
    );
    expect(initialMotion.duration).toContain(
      `${PAGE_MOTION_POLICY.sectionReveal.durationMs / 1000}s`,
    );
    expect(Number.parseFloat(initialMotion.duration)).toBeGreaterThan(0);
    expect(initialMotion.properties).toBe('opacity, transform');
    await beta.scrollIntoViewIfNeeded();
    await expect(beta).not.toHaveAttribute('data-reveal-pending', '');
    await expect(beta).toHaveAttribute('data-reveal-shown', '');
    await page.evaluate(() =>
      scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }),
    );
    await expect
      .poll(() => progress.evaluate((element) => (element as HTMLElement).style.transform))
      .toBe('scaleX(1)');
    expect(await progress.getAttribute('style')).toBe('transform: scaleX(1);');

    const afterReveal = await readMotionEvidence(page);
    expect(afterReveal.documentScrollAdds).toBe(1);
    expect(afterReveal.observers).toBe(2);
    expect(afterReveal.revealTargets).toBe(2);
    expect(afterReveal.revealUnobserves).toBeGreaterThanOrEqual(1);

    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    await expect(beta).toHaveAttribute('data-reveal-shown', '');
    await expect(beta).not.toHaveAttribute('data-reveal-pending', '');
    await beta.scrollIntoViewIfNeeded();
    const afterReentry = await readMotionEvidence(page);
    expect(afterReentry.revealTargets).toBe(afterReveal.revealTargets);
    expect(afterReentry.revealUnobserves).toBe(afterReveal.revealUnobserves);

    await page.setViewportSize({ width: 1200, height: 700 });
    await page.evaluate(() => scrollTo({ top: 1000, behavior: 'instant' }));
    const progressRatio = async (): Promise<number> =>
      Number.parseFloat(
        (await progress.evaluate((element) => (element as HTMLElement).style.transform)).slice(
          'scaleX('.length,
          -1,
        ),
      );
    await expect.poll(progressRatio).toBeGreaterThan(0);
    const ratioBeforeResize = await progressRatio();
    const scrollBeforeResize = await page.evaluate(() => scrollY);
    await page.setViewportSize({ width: 1200, height: 900 });
    await expect
      .poll(async () => {
        const rendered = await progressRatio();
        const expected = await page.evaluate(() => {
          const maximum =
            document.documentElement.scrollHeight - document.documentElement.clientHeight;
          return maximum <= 0 ? 0 : Math.min(1, Math.max(0, scrollY / maximum));
        });
        return Math.abs(rendered - expected);
      })
      .toBeLessThan(0.000_001);
    expect(await progressRatio()).not.toBe(ratioBeforeResize);
    expect(await page.evaluate(() => scrollY)).toBe(scrollBeforeResize);

    const beforeBurst = (await readMotionEvidence(page)).rafRequests;
    await page.evaluate(() => {
      for (let index = 0; index < 5; index += 1) dispatchEvent(new Event('resize'));
    });
    await expect
      .poll(async () => (await readMotionEvidence(page)).rafRequests)
      .toBe(beforeBurst + 1);

    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
        }),
    );
    const beforeScrollBurst = (await readMotionEvidence(page)).rafRequests;
    await page.evaluate(() => {
      for (let index = 0; index < 5; index += 1) document.dispatchEvent(new Event('scroll'));
    });
    await expect
      .poll(async () => (await readMotionEvidence(page)).rafRequests)
      .toBe(beforeScrollBurst + 1);

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(progress).toHaveCount(0);
    await expect(page.locator('[data-reveal-pending], [data-reveal-motion]')).toHaveCount(0);
    const afterPreferenceReduction = await readMotionEvidence(page);
    expect(afterPreferenceReduction.documentScrollRemoves).toBe(1);
    expect(afterPreferenceReduction.windowResizeRemoves).toBe(1);
    expect(afterPreferenceReduction.observerDisconnects).toBeGreaterThanOrEqual(1);
    const reducedRafCount = afterPreferenceReduction.rafRequests;
    await page.evaluate(() => {
      for (let index = 0; index < 3; index += 1) document.dispatchEvent(new Event('scroll'));
    });
    expect((await readMotionEvidence(page)).rafRequests).toBe(reducedRafCount);
    expect(
      await beta.evaluate((element) => ({
        opacity: getComputedStyle(element).opacity,
        transform: getComputedStyle(element).transform,
      })),
    ).toEqual({ opacity: '1', transform: 'none' });

    const revealedBeforeRestore = afterPreferenceReduction.revealTargets;
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await expect(page.locator('[data-scroll-progress-indicator]')).toBeAttached();
    await expect(page.locator('[data-reveal-pending]')).toHaveCount(0);
    const restoredEvidence = await readMotionEvidence(page);
    expect(restoredEvidence.documentScrollAdds).toBe(2);
    expect(restoredEvidence.windowResizeAdds).toBe(3);
    expect(restoredEvidence.revealTargets).toBe(revealedBeforeRestore);
  }
});

test('reduced-motion preference disables smooth scrolling and transitions', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(artifactUrl);

  expect(
    await page.locator('html').evaluate((element) => getComputedStyle(element).scrollBehavior),
  ).toBe('auto');
  const transitionDuration = await page
    .getByRole('button', { name: 'Switch light and dark scheme' })
    .evaluate((element) => getComputedStyle(element).transitionDuration);
  expect(Number.parseFloat(transitionDuration)).toBeLessThanOrEqual(0.00001);
});

test('mobile navigation opens without a hardcoded server URL', async ({ page }, testInfo) => {
  test.skip(!testInfo.project.name.startsWith('mobile'));
  await page.goto(artifactUrl);
  const toggle = page.locator('[data-nav-toggle]');
  await expect(toggle).toHaveAccessibleName('Open contents');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('[data-navigation]')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Close', exact: true })).toBeFocused();
});

test('declarative interactions preserve scoped state, focus, and responsive file behavior', async ({
  page,
}, testInfo) => {
  await page.goto(interactiveArtifactUrl);
  await addBuiltInThemes(page);
  await page.locator('html').evaluate(
    (element, attributes) => {
      for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
    },
    BUILT_IN_THEME_ATTRIBUTES.find((theme) => theme.name === 'calm-paper')?.attributes ?? {},
  );
  const activate = async (locator: Locator): Promise<void> => {
    if (testInfo.project.name.startsWith('mobile')) await locator.tap();
    else await locator.click();
  };
  const expectCompactControl = async (locator: Locator, name: string): Promise<void> => {
    const metrics = await locator.evaluate((element) => {
      const style = getComputedStyle(element);
      return {
        height: element.getBoundingClientRect().height,
        coarsePointer: matchMedia('(pointer: coarse)').matches,
        compactOperation:
          element.hasAttribute('data-package-operation') &&
          matchMedia('(max-width: 48rem)').matches,
        paddingLeft: Number.parseFloat(style.paddingLeft),
        paddingRight: Number.parseFloat(style.paddingRight),
      };
    });
    const touchTarget = metrics.coarsePointer || metrics.compactOperation;
    expect(metrics.height, name).toBeGreaterThanOrEqual(touchTarget ? 44 : 32);
    expect(metrics.height, name).toBeLessThanOrEqual(touchTarget ? 48 : 40);
    expect(metrics.paddingLeft, name).toBeLessThanOrEqual(12);
    expect(metrics.paddingRight, name).toBeLessThanOrEqual(12);
  };

  const terms = page
    .locator('article > p [data-term-reference="decision-packet"]')
    .getByRole('button', { name: 'Decision packet' });
  await expect(terms).toHaveCount(2);
  const term = terms.first();
  await expect(term.locator('xpath=ancestor::p')).toContainText(
    'keeps a reusable definition close to the exact language',
  );
  await expect(page.locator('#glossary-decision-packet')).toContainText(
    'A compact bundle of evidence',
  );
  const termPanelId = await term.getAttribute('aria-controls');
  if (termPanelId === null) throw new Error('Decision packet term has no controlled panel.');
  const termExplanation = page.locator(`#${termPanelId}`);
  if (!testInfo.project.name.startsWith('mobile')) {
    await term.hover();
    await expect(termExplanation).toBeVisible();
    await page.getByRole('heading', { name: 'Interactive component catalog' }).hover();
    await expect(termExplanation).toBeHidden();
  }
  await term.focus();
  await expect(termExplanation).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(termExplanation).toBeHidden();
  await expect(term).toBeFocused();
  await activate(term);
  await expect(termExplanation).toBeVisible();
  const fullDefinitionLink = termExplanation.getByRole('link', { name: 'View full definition' });
  await expect(fullDefinitionLink).toHaveAttribute('href', '#glossary-decision-packet');
  await activate(fullDefinitionLink);
  await expect(page).toHaveURL(/#glossary-decision-packet$/u);
  await expect(page.locator('#glossary-decision-packet')).toBeInViewport();
  await page.getByRole('heading', { name: 'Progressive detail' }).click();
  await expect(termExplanation).toBeHidden();
  const secondTerm = terms.nth(1);
  const secondPanelId = await secondTerm.getAttribute('aria-controls');
  if (secondPanelId === null)
    throw new Error('Second decision packet term has no controlled panel.');
  const secondExplanation = page.locator(`#${secondPanelId}`);
  await expect(secondExplanation).toBeHidden();
  await activate(secondTerm);
  await expect(secondExplanation).toBeVisible();
  await expect(termExplanation).toBeHidden();
  await expect(term).toHaveAttribute('aria-expanded', 'false');
  await expect(secondTerm).toHaveAttribute('aria-expanded', 'true');
  expect(await term.getAttribute('aria-controls')).not.toBe(
    await secondTerm.getAttribute('aria-controls'),
  );
  await page.keyboard.press('Escape');
  await expect(secondExplanation).toBeHidden();
  await expect(secondTerm).toBeFocused();

  const disclosure = page.locator('[data-disclosure]');
  await expect(disclosure).toHaveAttribute('open', '');
  await activate(disclosure.getByText('Why the source stays declarative', { exact: true }));
  await expect(disclosure).not.toHaveAttribute('open', '');

  const tabGroups = page.locator('[data-tabs]');
  await expect(tabGroups).toHaveCount(2);
  const deliveryTabs = tabGroups.nth(0);
  const independentTabs = tabGroups.nth(1);
  await expectCompactControl(deliveryTabs.getByRole('tab', { name: 'Directory' }), 'tab');
  await activate(deliveryTabs.getByRole('tab', { name: 'Directory' }));
  await expect(deliveryTabs.getByRole('tab', { name: 'Directory' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(
    deliveryTabs.getByRole('tabpanel').filter({ hasText: 'content-addressed' }),
  ).toBeVisible();
  await expect(independentTabs.getByRole('tab', { name: 'Requirements' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await deliveryTabs.getByRole('tab', { name: 'Directory' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(deliveryTabs.getByRole('tab', { name: 'Review' })).toBeFocused();
  await expect(deliveryTabs.getByRole('tab', { name: 'Review' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await page.keyboard.press('ArrowRight');
  await expect(deliveryTabs.getByRole('tab', { name: 'Single file' })).toBeFocused();
  await expect(deliveryTabs.getByRole('tab', { name: 'Single file' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await page.keyboard.press('ArrowLeft');
  await expect(deliveryTabs.getByRole('tab', { name: 'Review' })).toBeFocused();
  await page.keyboard.press('Home');
  await expect(deliveryTabs.getByRole('tab', { name: 'Single file' })).toBeFocused();
  await page.keyboard.press('End');
  await expect(deliveryTabs.getByRole('tab', { name: 'Review' })).toBeFocused();
  await expect(deliveryTabs.getByRole('tab', { name: 'Review' })).toHaveAttribute(
    'aria-selected',
    'true',
  );

  const modalOpener = page.getByRole('button', { name: 'Open release checklist' });
  await expectCompactControl(modalOpener, 'modal opener');
  await activate(modalOpener);
  const dialog = page.getByRole('dialog', { name: 'Release checklist' });
  await expect(dialog).toBeVisible();
  await expectCompactControl(
    dialog.getByRole('button', { name: 'Close', exact: true }),
    'modal close',
  );
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(modalOpener).toBeFocused();
  await activate(modalOpener);
  await activate(dialog.getByRole('button', { name: 'Close', exact: true }));
  await expect(modalOpener).toBeFocused();

  const popoverTrigger = page.getByRole('button', { name: 'Show portability note' });
  await activate(popoverTrigger);
  const popover = page.getByRole('dialog', { name: 'Portability note' });
  await expect(popover).toBeVisible();
  await expect(popoverTrigger).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Escape');
  await expect(popover).toBeHidden();
  await expect(popoverTrigger).toBeFocused();

  const filter = page.getByRole('searchbox', { name: 'Filter' });
  const filterRoot = page.locator('[data-filter]');
  const directFilterItems = filterRoot.locator(':scope > ul > li');
  const nestedFilterItem = filterRoot.getByText('Nested keyboard route', { exact: true });
  await filter.fill('NESTED KEYBOARD ROUTE');
  await expect(page.locator('[data-filter-count]')).toHaveText('1 item');
  await expect(directFilterItems).toHaveCount(5);
  await expect(directFilterItems.filter({ hasText: 'Focus-restoring modal' })).toBeVisible();
  await expect(nestedFilterItem).toBeVisible();
  await expect(nestedFilterItem).not.toHaveAttribute('hidden', '');
  await expect(directFilterItems.filter({ hasText: 'Native disclosure' })).toBeHidden();

  const hiddenToggle = page.getByRole('switch', { name: 'Show verification evidence' });
  const visibleToggle = page.getByRole('switch', { name: 'Show authoring note' });
  await expect(hiddenToggle).toHaveAttribute('aria-checked', 'false');
  await expect(visibleToggle).toHaveAttribute('aria-checked', 'true');
  await activate(hiddenToggle);
  await expect(hiddenToggle).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByText('The generated artifact was opened', { exact: false })).toBeVisible();
  await expect(visibleToggle).toHaveAttribute('aria-checked', 'true');

  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
});

for (const artifact of visualizationArtifacts) {
  test(`${artifact.format} declarative visualizations are labelled, themed, and responsive from file URL`, async ({
    page,
  }, testInfo) => {
    await page.goto(artifact.url);
    await expect(
      page.getByRole('heading', { name: 'Product signal atlas', level: 1 }),
    ).toBeVisible();
    await expect(page.locator('[data-visualization="chart"]')).toHaveCount(3);
    await expect(page.locator('[data-chart-type="bar"]')).toBeVisible();
    await expect(page.locator('[data-chart-type="line"]')).toBeVisible();
    await expect(page.locator('[data-chart-type="pie"]')).toBeVisible();
    const adoptionChart = page.getByRole('img', { name: /Weekly active agents/u });
    await expect(adoptionChart).toBeVisible();
    await expect(adoptionChart).toHaveAccessibleDescription(/Assisted, W1: 42/u);
    await expect(page.getByRole('img', { name: /Successful first builds/u })).toBeVisible();
    await expect(page.getByRole('img', { name: /Generated page mix/u })).toBeVisible();
    const flowDiagram = page.getByRole('img', { name: /Offline compilation flow/u });
    await expect(flowDiagram).toBeVisible();
    await expect(flowDiagram).toHaveAccessibleDescription(
      /Groups: “Authoring graph”: Declarative source.*Connections along the flow: Declarative source → Validate data: parse/u,
    );
    await expect(
      page.locator('[data-diagram-type="flow"] [data-layout-default] [data-group-id]'),
    ).toHaveCount(3);
    await expect(
      page.locator('[data-diagram-type="flow"] [data-layout-default] [data-node-id]'),
    ).toHaveCount(15);
    await expect(page.locator('[data-layout-default] [data-node-id="source"]')).toBeAttached();
    await expect(
      page.locator('[data-layout-default] [data-from="source"][data-to="validate"]'),
    ).toBeAttached();
    await expectDiagramEdgesAvoidNodes(flowDiagram);
    const phone = testInfo.project.name.startsWith('mobile');
    const sequenceDiagram = page.getByRole('img', {
      name: /Compile request sequence/u,
      includeHidden: phone,
    });
    await expectSequenceForm(page, phone);
    await expect(sequenceDiagram).toHaveAccessibleDescription(
      /Messages in order: 1\. Authoring agent → Source loader: load source.*4\. Browser → Authoring agent: review result/u,
    );
    await expect(page.locator('.visualization-timeline-event')).toHaveCount(4);
    await expect(page.getByText('Compile offline', { exact: true })).toBeVisible();

    const firstBar = page.locator('.visualization-bar').first();
    const before = await firstBar.evaluate((element) => getComputedStyle(element).fill);
    await page.getByRole('button', { name: 'Switch light and dark scheme' }).click();
    const after = await firstBar.evaluate((element) => getComputedStyle(element).fill);
    expect(after).not.toBe(before);

    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    expect(
      await page
        .locator('.visualization-frame')
        .first()
        .evaluate((element) => element.scrollWidth >= element.clientWidth),
    ).toBe(true);
  });
}

for (const artifact of incidentReviewArtifacts) {
  test(`${artifact.format} incident review is decision-ready and interactive from file URL`, async ({
    page,
  }, testInfo) => {
    await page.goto(artifact.url);
    await expect(page.locator('html')).toHaveAttribute('data-layout', 'mixed');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'incident-signal');
    await expect(
      page.getByRole('heading', { name: 'OrbitDesk P1 incident review', level: 1 }),
    ).toBeVisible();
    await expect(page.getByText('Fictional showcase', { exact: false })).toBeVisible();
    await expectLoadedImage(
      page.getByRole('img', {
        name: 'Sample topology showing traffic entering checkout, billing, and the payment provider',
      }),
    );
    await expect(page.getByRole('img', { name: /Failed checkout attempts/u })).toBeVisible();
    await expect(page.getByRole('img', { name: /Causal chain/u })).toBeVisible();
    await expect(page.locator('.visualization-timeline-event')).toHaveCount(5);

    const filter = page.getByRole('searchbox', { name: 'Filter' });
    await filter.fill('Reliability');
    await expect(page.locator('[data-filter-count]')).toHaveText('1 item');
    await expect(page.getByText('Amplification alert', { exact: true })).toBeVisible();
    await expect(page.getByText('Pool reservation', { exact: false })).toBeHidden();

    const tab = page.getByRole('tab', { name: 'Ruled out' });
    await tab.click();
    await expect(tab).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByText('Ledger and order-store writes', { exact: false })).toBeVisible();

    await tab.focus();
    await expect(tab).toBeFocused();
    expect(
      await tab.evaluate((element) => Number.parseFloat(getComputedStyle(element).outlineWidth)),
    ).toBeGreaterThan(0);

    const disclosure = page.locator('[data-disclosure]');
    await disclosure.getByText('Open the customer communication draft', { exact: true }).click();
    await expect(disclosure).toHaveAttribute('open', '');

    if (testInfo.project.name.startsWith('mobile')) {
      const navigationToggle = page.locator('[data-nav-toggle]');
      await expect(navigationToggle).toHaveAccessibleName('Open contents');
      await navigationToggle.focus();
      await page.keyboard.press('Enter');
      await expect(navigationToggle).toHaveAttribute('aria-expanded', 'true');
      await expect(page.locator('[data-navigation]')).toBeVisible();
      const navigationClose = page.getByRole('button', { name: 'Close', exact: true });
      await expect(navigationClose).toBeFocused();
      expect(
        await navigationClose.evaluate((element) =>
          Number.parseFloat(getComputedStyle(element).outlineWidth),
        ),
      ).toBeGreaterThan(0);
    }

    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  });
}

for (const artifact of vendorDecisionArtifacts) {
  test(`${artifact.format} vendor decision keeps hard gates ahead of scoring from file URL`, async ({
    page,
  }, testInfo) => {
    await page.goto(artifact.url);
    await expect(page.locator('html')).toHaveAttribute('data-layout', 'document');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'calm-paper');
    await expect(
      page.getByRole('heading', { name: 'AI support vendor decision packet', level: 1 }),
    ).toBeVisible();
    await expect(page.getByText('Fictional showcase', { exact: false })).toBeVisible();
    await expectLoadedImage(
      page.getByRole('img', {
        name: 'Sample evidence map connecting requirements, vendor evidence, gates, scoring, and a conditional decision',
      }),
    );
    await expect(
      page.getByRole('img', { name: /Weighted score after evidence review/u }),
    ).toBeVisible();
    await expect(page.getByText('Fail · global support telemetry', { exact: true })).toBeVisible();
    await expect(page.getByText('Meridian Reply · 89/100', { exact: true })).toBeVisible();
    await expect(
      page.getByText('Approve Cedar Assist for a reversible pilot', { exact: true }),
    ).toBeVisible();

    const term = page.getByRole('button', { name: /hard gate/iu }).first();
    await term.focus();
    await page.keyboard.press('Enter');
    const glossaryDialog = page.getByRole('dialog', { name: 'Hard gate' });
    await expect(glossaryDialog).toBeVisible();
    await expect(glossaryDialog).toContainText('disqualifies a candidate');
    await page.keyboard.press('Escape');
    await expect(glossaryDialog).toBeHidden();
    await expect(term).toBeFocused();
    expect(
      await term.evaluate((element) => Number.parseFloat(getComputedStyle(element).outlineWidth)),
    ).toBeGreaterThan(0);

    const residualRisk = page.getByRole('tab', { name: 'Residual risks' });
    await residualRisk.click();
    await expect(residualRisk).toHaveAttribute('aria-selected', 'true');
    await expect(
      page.getByRole('tabpanel').filter({ hasText: 'Cedar must prove deletion propagation' }),
    ).toBeVisible();

    const rankingTrigger = page.getByRole('button', { name: 'Why not the top score?' });
    await rankingTrigger.click();
    const rankingDialog = page.getByRole('dialog', { name: 'Ranking exception' });
    await expect(rankingDialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(rankingDialog).toBeHidden();
    await expect(rankingTrigger).toBeFocused();

    const checklistTrigger = page.getByRole('button', { name: 'Open the evidence checklist' });
    await checklistTrigger.focus();
    await page.keyboard.press('Enter');
    const checklist = page.getByRole('dialog', { name: 'Reviewer evidence checklist' });
    await expect(checklist).toBeVisible();
    await expect(rankingDialog).toBeHidden();
    await page.keyboard.press('Escape');
    await expect(checklist).toBeHidden();
    await expect(checklistTrigger).toBeFocused();

    if (testInfo.project.name.startsWith('mobile')) {
      const comparison = page.getByRole('table').filter({ hasText: 'Weighted criterion' });
      expect(
        await comparison.evaluate((element) => element.scrollWidth > element.clientWidth),
      ).toBe(true);
      const navigationToggle = page.locator('[data-nav-toggle]');
      await expect(navigationToggle).toHaveAccessibleName('Open contents');
      await navigationToggle.focus();
      await page.keyboard.press('Enter');
      await expect(navigationToggle).toHaveAttribute('aria-expanded', 'true');
      await expect(page.locator('[data-navigation]')).toBeVisible();
    }

    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  });
}

for (const artifact of launchReadinessArtifacts) {
  test(`${artifact.format} launch readiness keeps evidence and hold conditions actionable from file URL`, async ({
    page,
  }, testInfo) => {
    await page.goto(artifact.url);
    await expect(page.locator('html')).toHaveAttribute('data-layout', 'landing');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'beta-launch');
    await expect(
      page.getByRole('heading', { name: 'Regional beta launch readiness', level: 1 }),
    ).toBeVisible();
    await expect(page.getByText('Fictional showcase', { exact: false })).toBeVisible();
    await expectLoadedImage(
      page.getByRole('img', {
        name: 'Sample beta learning loop connecting a bounded audience, collaborative value, evidence, and a governed rollout',
      }),
    );
    await expect(
      page.getByRole('img', { name: /Activated workspace rate by cohort/u }),
    ).toBeVisible();
    await expect(page.getByRole('img', { name: /Design-partner funnel/u })).toBeVisible();
    await expect(page.getByText('64% · target ≥ 60%', { exact: true })).toBeVisible();
    await expect(
      page.getByText('Go: bounded European Economic Area beta', { exact: true }),
    ).toBeVisible();

    const residualRisk = page.getByRole('tab', { name: 'Residual risk' });
    await residualRisk.click();
    await expect(residualRisk).toHaveAttribute('aria-selected', 'true');
    await expect(
      page.getByRole('tabpanel').filter({ hasText: 'Single-participant rooms' }),
    ).toBeVisible();

    const regionTrigger = page.getByRole('button', { name: 'Why not launch globally?' });
    await regionTrigger.focus();
    await page.keyboard.press('Enter');
    const regionDialog = page.getByRole('dialog', { name: 'Regional boundary' });
    await expect(regionDialog).toBeVisible();
    await expect(regionDialog).toContainText('invalidate the current capacity');
    await page.keyboard.press('Escape');
    await expect(regionDialog).toBeHidden();
    await expect(regionTrigger).toBeFocused();

    const holdToggle = page.getByRole('switch', { name: 'Show the automatic hold condition' });
    await expect(holdToggle).toHaveAttribute('aria-checked', 'false');
    await holdToggle.focus();
    await page.keyboard.press('Enter');
    await expect(holdToggle).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByText('Pause new invitations', { exact: false })).toBeVisible();
    expect(
      await holdToggle.evaluate((element) =>
        Number.parseFloat(getComputedStyle(element).outlineWidth),
      ),
    ).toBeGreaterThan(0);

    const limits = page
      .locator('[data-disclosure]')
      .filter({ hasText: 'Read the experiment limits' });
    await limits.getByText('Read the experiment limits', { exact: true }).click();
    await expect(limits).toHaveAttribute('open', '');

    if (testInfo.project.name.startsWith('mobile')) {
      await expectPhoneTableCards(
        page.getByRole('table').filter({ hasText: 'Mandatory condition' }),
      );
      const navigationToggle = page.locator('[data-nav-toggle]');
      await expect(navigationToggle).toHaveAccessibleName('Open contents');
      await navigationToggle.focus();
      await page.keyboard.press('Enter');
      await expect(navigationToggle).toHaveAttribute('aria-expanded', 'true');
      await expect(page.locator('[data-navigation]')).toBeVisible();
    }

    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  });
}

for (const showcase of presetShowcases) {
  test(`${showcase.name} preset remains contained with reachable controls at every required width`, async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium');
    for (const artifact of showcase.artifacts) {
      for (const viewport of [
        { name: 'desktop', width: 1280, height: 900 },
        { name: 'intermediate', width: 768, height: 900 },
        { name: 'mobile', width: 390, height: 844 },
        { name: 'dense', width: 320, height: 800 },
      ] as const) {
        await page.setViewportSize(viewport);
        await page.goto(artifact.url);
        const root = page.locator('html');
        await expect(root).toHaveAttribute('data-theme', showcase.theme);
        await expect(page.getByRole('heading', { name: showcase.heading, level: 1 })).toBeVisible();
        const containment = await page.evaluate(() => {
          const visibleControls = [
            ...document.querySelectorAll<HTMLElement>('button, a[href], input, summary'),
          ].filter((element) => {
            const style = getComputedStyle(element);
            const rect = element.getBoundingClientRect();
            return style.display !== 'none' && style.visibility !== 'hidden' && rect.height > 0;
          });
          const reachableThroughLocalScroller = (element: HTMLElement): boolean => {
            let ancestor = element.parentElement;
            while (ancestor !== null && ancestor !== document.body) {
              const style = getComputedStyle(ancestor);
              if (
                (style.overflowX === 'auto' || style.overflowX === 'scroll') &&
                ancestor.scrollWidth > ancestor.clientWidth
              ) {
                const rect = ancestor.getBoundingClientRect();
                return rect.left >= -0.5 && rect.right <= innerWidth + 0.5;
              }
              ancestor = ancestor.parentElement;
            }
            return false;
          };
          return {
            overflow: document.documentElement.scrollWidth - innerWidth,
            unreachable: visibleControls
              .filter((element) => {
                const rect = element.getBoundingClientRect();
                return (
                  (rect.left < -0.5 || rect.right > innerWidth + 0.5) &&
                  !reachableThroughLocalScroller(element)
                );
              })
              .map((element) => element.textContent?.trim() || element.getAttribute('aria-label')),
          };
        });
        expect(containment.overflow, `${artifact.format} at ${viewport.name}`).toBeLessThanOrEqual(
          0,
        );
        expect(containment.unreachable, `${artifact.format} at ${viewport.name}`).toEqual([]);
      }
    }
  });
}

test('same-layout preset families retain their coordinated styles in both formats and every color mode', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  const remoteRequests: string[] = [];
  page.on('request', (request) => {
    if (/^https?:/u.test(request.url())) remoteRequests.push(request.url());
  });
  const crossFormatStates = new Map<string, string>();
  const presetSignatures = new Map<string, string>();
  const backgrounds = new Map<string, string>();
  await page.setViewportSize({ width: 1280, height: 900 });
  for (const expected of presetFixtureExpectations) {
    for (const artifact of [
      { format: 'single-file', url: layoutArtifactUrl(`preset-${expected.preset}`) },
      {
        format: 'directory',
        url: pathToFileURL(
          path.resolve(
            'test-results/e2e-generated',
            `preset-${expected.preset}-directory/index.html`,
          ),
        ).href,
      },
    ] as const) {
      for (const mode of ['light', 'dark', 'system'] as const) {
        await page.emulateMedia({ colorScheme: mode === 'light' ? 'light' : 'dark' });
        await page.goto(artifact.url);
        await page.locator('html').evaluate((element, value) => {
          element.dataset.scheme = value;
        }, mode);
        const state = await page.evaluate(() => {
          const root = document.documentElement;
          const bodyStyle = getComputedStyle(document.body);
          const heading = document.querySelector<HTMLElement>('h1');
          const surface = document.querySelector<HTMLElement>('.semantic-card');
          const section = document.querySelector<HTMLElement>('.semantic-section');
          return {
            preset: root.dataset.theme,
            fontFamily: bodyStyle.fontFamily,
            lineHeight: Number.parseFloat(bodyStyle.lineHeight),
            headingFamily: heading === null ? undefined : getComputedStyle(heading).fontFamily,
            headingWeight: heading === null ? undefined : getComputedStyle(heading).fontWeight,
            surfaceRadius: surface === null ? undefined : getComputedStyle(surface).borderRadius,
            sectionMargin:
              section === null ? undefined : Number.parseFloat(getComputedStyle(section).marginTop),
            background: bodyStyle.backgroundColor,
          };
        });
        expect(state, `${expected.preset}/${artifact.format}/${mode}`).toMatchObject({
          preset: expected.preset,
        });
        expect(state.fontFamily).toContain(expected.fontFamily);
        const visualState = JSON.stringify({
          fontFamily: state.fontFamily,
          lineHeight: state.lineHeight,
          headingFamily: state.headingFamily,
          headingWeight: state.headingWeight,
          surfaceRadius: state.surfaceRadius,
          sectionMargin: state.sectionMargin,
          background: state.background,
        });
        const crossFormatKey = `${expected.preset}/${mode}`;
        const previous = crossFormatStates.get(crossFormatKey);
        if (previous === undefined) crossFormatStates.set(crossFormatKey, visualState);
        else expect(visualState, crossFormatKey).toBe(previous);
        presetSignatures.set(
          crossFormatKey,
          JSON.stringify({
            lineHeight: state.lineHeight,
            headingFamily: state.headingFamily,
            headingWeight: state.headingWeight,
            surfaceRadius: state.surfaceRadius,
            sectionMargin: state.sectionMargin,
          }),
        );
        backgrounds.set(crossFormatKey, state.background);
      }
    }
  }
  for (const mode of ['light', 'dark', 'system'] as const) {
    expect(
      new Set(
        presetFixtureExpectations.map((expected) =>
          presetSignatures.get(`${expected.preset}/${mode}`),
        ),
      ).size,
      mode,
    ).toBe(presetFixtureExpectations.length);
  }
  for (const expected of presetFixtureExpectations) {
    expect(backgrounds.get(`${expected.preset}/light`)).not.toBe(
      backgrounds.get(`${expected.preset}/dark`),
    );
  }
  expect(remoteRequests).toEqual([]);
});

test('captures light and dark preset evidence in both formats and viewport families', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  const captureRoot = path.resolve('test-results/step-2-captures/preset-matrix');
  await rm(captureRoot, { recursive: true, force: true });
  for (const showcase of presetRepresentatives) {
    for (const artifact of showcase.artifacts) {
      for (const theme of ['light', 'dark'] as const) {
        for (const viewport of [
          { name: 'desktop', width: 1280, height: 900 },
          { name: 'mobile', width: 390, height: 844 },
        ] as const) {
          await page.setViewportSize(viewport);
          await page.goto(artifact.url);
          await expect(page.locator('html')).toHaveAttribute('data-theme', showcase.theme);
          await page.locator('html').evaluate((element, value) => {
            element.dataset.scheme = value;
          }, theme);
          await page.evaluate(() => window.scrollTo(0, 0));
          const directory = path.join(captureRoot, showcase.theme, artifact.format, theme);
          await mkdir(directory, { recursive: true });
          await page.screenshot({
            path: path.join(directory, `${viewport.name}.png`),
            fullPage: true,
          });
        }
      }
    }
  }
  expect(await relativeFiles(captureRoot)).toEqual(expectedPresetCapturePaths);
});

test('captures exactly six 320 by 800 dense preset states', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  const captureRoot = path.resolve('test-results/step-2-captures/dense-320');
  await rm(captureRoot, { recursive: true, force: true });
  await mkdir(captureRoot, { recursive: true });
  await page.setViewportSize({ width: 320, height: 800 });
  for (const showcase of presetRepresentatives) {
    for (const theme of ['light', 'dark'] as const) {
      await page.goto(showcase.artifacts[0].url);
      await page.locator('html').evaluate((element, value) => {
        element.dataset.scheme = value;
      }, theme);
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({
        path: path.join(captureRoot, `${showcase.theme}-${theme}.png`),
      });
    }
  }
  expect((await readdir(captureRoot)).sort()).toEqual([
    'calm-paper-dark.png',
    'calm-paper-light.png',
    'incident-signal-dark.png',
    'incident-signal-light.png',
    'neutral-dark.png',
    'neutral-light.png',
  ]);
});

for (const example of [
  {
    name: 'layout-document',
    theme: 'long-read',
    layout: 'document',
    scheme: 'system',
    fontFamily: 'Literata',
    headingFontFamily: 'Playfair',
    heading: 'Architecture decision record',
    component: '.semantic-decision',
    image: 'A layered page model',
    table: true,
  },
  {
    name: 'layout-dashboard',
    theme: 'delivery-console',
    layout: 'dashboard',
    scheme: 'dark',
    fontFamily: 'Fira Sans',
    heading: 'Delivery health dashboard',
    component: '.semantic-card',
    table: true,
  },
  {
    name: 'layout-landing',
    theme: 'launch-coral',
    layout: 'landing',
    scheme: 'light',
    fontFamily: 'Rubik',
    heading: 'Pages agents can finish',
    component: '.semantic-card',
  },
  {
    name: 'layout-mixed',
    theme: 'catalog',
    layout: 'mixed',
    scheme: 'system',
    fontFamily: 'IBM Plex Sans',
    heading: 'Complete visual language catalog',
    component: '.semantic-card',
    image: 'Four page layouts sharing one foundation',
    table: true,
  },
] as const) {
  test(`${example.layout} page applies registry-owned layout and theme without viewport overflow`, async ({
    page,
  }, testInfo) => {
    await page.goto(layoutArtifactUrl(example.name));
    const root = page.locator('html');
    await expect(root).toHaveAttribute('data-layout', example.layout);
    await expect(root).toHaveAttribute('data-theme', example.theme);
    await expect(root).toHaveAttribute('data-scheme', example.scheme);
    await expect(page.getByRole('heading', { name: example.heading, level: 1 })).toBeVisible();
    await expect(page.locator(example.component).first()).toBeVisible();

    const themeToggle = page.getByRole('button', { name: 'Switch light and dark scheme' });
    await themeToggle.focus();
    const visualState = await page.evaluate((componentSelector) => {
      const shell = document.querySelector<HTMLElement>('.report-shell');
      const surface = document.querySelector<HTMLElement>(componentSelector);
      const focused = document.querySelector<HTMLElement>('[data-scheme-toggle]');
      return {
        shell: shell?.getBoundingClientRect().width,
        viewport: window.innerWidth,
        fontFamily: getComputedStyle(document.body).fontFamily,
        headingFontFamily: (() => {
          const level1 = document.querySelector('h1');
          return level1 === null ? '' : getComputedStyle(level1).fontFamily;
        })(),
        focusVisible:
          focused !== null &&
          getComputedStyle(focused).outlineStyle !== 'none' &&
          Number.parseFloat(getComputedStyle(focused).outlineWidth) > 0,
        surfaceVisible:
          surface !== null &&
          surface.getBoundingClientRect().width > 0 &&
          surface.getBoundingClientRect().height > 0,
      };
    }, example.component);
    expect(visualState.shell).toBeDefined();
    expect(visualState.shell ?? 0).toBeGreaterThan(visualState.viewport * 0.75);
    expect(visualState.shell ?? Number.POSITIVE_INFINITY).toBeLessThanOrEqual(visualState.viewport);
    expect(visualState.fontFamily).toContain(example.fontFamily);
    if ('headingFontFamily' in example) {
      expect(visualState.headingFontFamily).toContain(example.headingFontFamily);
    }
    expect(visualState.focusVisible).toBe(true);
    expect(visualState.surfaceVisible).toBe(true);

    if ('image' in example) {
      await expectLoadedImage(page.getByRole('img', { name: example.image }).first());
    }

    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    expect(
      await themeToggle.evaluate((element) =>
        Number.parseFloat(getComputedStyle(element).outlineWidth),
      ),
    ).toBeGreaterThan(0);

    const navigation = page.locator('[data-navigation]');
    await expect(navigation).toBeAttached();
    // На лендинге оглавление открывается из верхней панели при любой ширине: над первым экраном нет
    // рамки навигации. На узком экране так ведут себя все компоновки.
    const dialogNavigation =
      testInfo.project.name.startsWith('mobile') || example.layout === 'landing';
    if (dialogNavigation) {
      if ('table' in example && testInfo.project.name.startsWith('mobile')) {
        await expectPhoneTableCards(page.locator('table').first());
      }
      const toggle = page.locator('[data-nav-toggle]');
      await expect(toggle).toHaveAccessibleName('Open contents');
      await expect(navigation).toBeHidden();
      await toggle.click();
      await expect(toggle).toHaveAttribute('aria-expanded', 'true');
      await expect(navigation).toBeVisible();
    } else {
      await expect(navigation).toBeVisible();
    }
  });
}

test('theme selector swaps the whole theme and leaves the colour scheme alone', async ({
  page,
}) => {
  await page.goto(layoutArtifactUrl('layout-mixed'));
  const root = page.locator('html');
  await expect(root).toHaveAttribute('data-theme', 'catalog');

  // Схема переводится читателем и обязана пережить смену темы.
  await page.getByRole('button', { name: 'Switch light and dark scheme' }).click();
  const chosenScheme = await root.getAttribute('data-scheme');
  expect(chosenScheme).toBe('dark');

  const background = async (): Promise<string> =>
    page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const before = await background();

  await page.locator('[data-theme-select]').selectOption('terminal');
  await expect(root).toHaveAttribute('data-theme', 'terminal');
  await expect(root).toHaveAttribute('data-theme-heading-prefix', 'on');
  await expect(root).toHaveAttribute('data-theme-linked-card', 'edge');
  await expect(root).toHaveAttribute('data-scheme', chosenScheme ?? 'dark');
  expect(await background()).not.toBe(before);
  expect(await page.evaluate(() => getComputedStyle(document.body).fontFamily)).toContain(
    'monospace',
  );

  await page.locator('[data-theme-select]').selectOption('calm-paper');
  await expect(root).toHaveAttribute('data-theme', 'calm-paper');
  await expect(root).toHaveAttribute('data-theme-heading-prefix', 'none');
  await expect(root).toHaveAttribute('data-theme-navigation', 'numbered');
  await expect(root).toHaveAttribute('data-scheme', chosenScheme ?? 'dark');
});

test('system scheme follows dark preference and becomes an explicit scheme after activation', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto(layoutArtifactUrl('layout-document'));
  const root = page.locator('html');
  await expect(root).toHaveAttribute('data-scheme', 'system');
  const before = await page
    .locator('body')
    .evaluate((element) => getComputedStyle(element).backgroundColor);
  const darkCode = await codeThemeState(page.locator('pre.shiki'));
  // Код красится темой страницы: фон и токены — цвета кода тёмной схемы calm-paper.
  const palette = resolveBuiltInTheme('calm-paper').colors;
  expect(darkCode.background).toBe(rgb(palette.dark.codeBackground));
  expect(new Set(darkCode.tokens).size).toBeGreaterThan(1);
  for (const token of darkCode.tokens) expect(codeColours(palette.dark)).toContain(token);
  await page.getByRole('button', { name: 'Switch light and dark scheme' }).click();
  await expect(root).toHaveAttribute('data-scheme', 'light');
  const after = await page
    .locator('body')
    .evaluate((element) => getComputedStyle(element).backgroundColor);
  expect(after).not.toBe(before);
  const lightCode = await codeThemeState(page.locator('pre.shiki'));
  expect(lightCode.background).toBe(rgb(palette.light.codeBackground));
  expect(new Set(lightCode.tokens).size).toBeGreaterThan(1);
  for (const token of lightCode.tokens) expect(codeColours(palette.light)).toContain(token);
  expect(lightCode.tokens).not.toEqual(darkCode.tokens);
  await page.getByRole('button', { name: 'Switch light and dark scheme' }).click();
  await expect(root).toHaveAttribute('data-scheme', 'dark');
  expect(await codeThemeState(page.locator('pre.shiki'))).toEqual(darkCode);
});

async function expectDiagramEdgesAvoidNodes(diagram: Locator): Promise<void> {
  const intersections = await diagram.evaluate((svg) => {
    const nodes = [...svg.querySelectorAll<SVGGElement>('[data-node-id]')].map((node) => ({
      id: node.getAttribute('data-node-id') ?? '',
      bounds: node.getBBox(),
    }));
    return [...svg.querySelectorAll<SVGGeometryElement>('.visualization-edge')].flatMap((edge) => {
      const from = edge.getAttribute('data-from');
      const to = edge.getAttribute('data-to');
      const length = edge.getTotalLength();
      for (let offset = 2; offset < length - 2; offset += 2) {
        const point = edge.getPointAtLength(offset);
        const collision = nodes.find(({ id, bounds }) => {
          if (id === from || id === to) return false;
          return (
            point.x > bounds.x + 1 &&
            point.x < bounds.x + bounds.width - 1 &&
            point.y > bounds.y + 1 &&
            point.y < bounds.y + bounds.height - 1
          );
        });
        if (collision !== undefined) {
          return [
            `${from ?? '?'}->${to ?? '?'} intersects ${collision.id} at ${Math.round(point.x)},${Math.round(point.y)}`,
          ];
        }
      }
      return [];
    });
  });
  expect(intersections).toEqual([]);
}

/** Цвет темы в записи `getComputedStyle`: `#rrggbb` → `rgb(r, g, b)`. */
function rgb(hex: string): string {
  const value = Number.parseInt(hex.slice(1, 7), 16);
  return `rgb(${(value >> 16) & 255}, ${(value >> 8) & 255}, ${value & 255})`;
}

function codeColours(colors: ThemeColors): readonly string[] {
  return [
    colors.codeText,
    colors.codeKeyword,
    colors.codeString,
    colors.codeNumber,
    colors.codeFunction,
    colors.codeType,
    colors.codeComment,
    colors.codePunctuation,
  ].map(rgb);
}

async function codeThemeState(
  block: Locator,
): Promise<{ readonly background: string; readonly tokens: readonly string[] }> {
  return block.evaluate((element) => ({
    background: getComputedStyle(element).backgroundColor,
    tokens: [...element.querySelectorAll<HTMLElement>('code span[style]')]
      .slice(0, 3)
      .map((token) => getComputedStyle(token).color),
  }));
}

async function settleVisualState(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await new Promise<void>((resolve) => {
      let previous = window.scrollY;
      let stableFrames = 0;
      let sampledFrames = 0;
      const sample = (): void => {
        const current = window.scrollY;
        stableFrames = Math.abs(current - previous) < 0.5 ? stableFrames + 1 : 0;
        previous = current;
        sampledFrames += 1;
        if (stableFrames >= 3 || sampledFrames >= 240) resolve();
        else window.requestAnimationFrame(sample);
      };
      window.requestAnimationFrame(sample);
    });
    await Promise.all(
      document.getAnimations().map((animation) => animation.finished.catch(() => undefined)),
    );
    await new Promise<void>((resolve) => {
      window.requestAnimationFrame(() => window.requestAnimationFrame(() => resolve()));
    });
  });
}

async function expectLoadedImage(image: Locator): Promise<void> {
  await expect
    .poll(async () =>
      image.evaluate((element) => {
        const rendered = element as HTMLImageElement;
        return rendered.complete && rendered.naturalWidth > 0;
      }),
    )
    .toBe(true);
}

async function relativeFiles(root: string, directory = root): Promise<readonly string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = await Promise.all(
    entries.map(async (entry) => {
      const absolutePath = path.join(directory, entry.name);
      return entry.isDirectory()
        ? relativeFiles(root, absolutePath)
        : [path.relative(root, absolutePath)];
    }),
  );
  return files.flat().sort();
}
