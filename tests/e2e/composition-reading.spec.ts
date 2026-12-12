import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildReport } from '../../dist/node/index.js';
import { test, expect } from './fixtures.js';

test('a keyboard reader can revisit the actual condition, resize and print both results', async ({
  page,
}, info) => {
  const root = path.resolve('test-results/reading', info.project.name);
  await mkdir(root, { recursive: true });
  const output = path.join(root, 'price.html');
  await buildReport({
    input: path.resolve('examples/directed-change-event/technical-views/policy.md'),
    output,
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(pathToFileURL(output).href);
  const scene = page.locator('[data-composition-id="boundary"]');
  const previous = scene.getByRole('button', { name: 'Предыдущий шаг' });
  const next = scene.getByRole('button', { name: 'Следующий шаг' });
  const code = scene.locator('pre code');
  const initial = await code.textContent();
  await previous.focus();
  await page.keyboard.press('Enter');
  const selected = scene.locator('[data-code-expression]');
  const expression = () =>
    selected.evaluateAll((marks) => marks.map((m) => m.textContent).join(''));
  await expect.poll(expression).toBe('count >= 20');
  await page.setViewportSize({ width: 320, height: 780 });
  await expect.poll(expression).toBe('count >= 20');
  await expect(code).toHaveText(initial ?? '', { useInnerText: false });
  await next.press('Enter');
  await expect(selected).toHaveCount(0);
  await expect(scene.locator('[data-composition-focus]')).toHaveCount(2);
  await page.emulateMedia({ media: 'print' });
  await expect(previous).toBeHidden();
  await expect(scene).toContainText('20 × 3 = 60');
  await expect(page.locator('.composition-relations').first()).toContainText('данные');
});

test('a reader can stop on either route of K7 without changing its owners', async ({
  page,
}, info) => {
  const root = path.resolve('test-results/reading', info.project.name);
  await mkdir(root, { recursive: true });
  const output = path.join(root, 'queue.html');
  await buildReport({
    input: path.resolve('examples/directed-change-event/technical-views/dispatch.md'),
    output,
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(pathToFileURL(output).href);
  const scene = page.locator('[data-composition-id="handoff"]');
  const previous = scene.getByRole('button', { name: 'Предыдущий шаг' });
  await previous.press('Enter');
  await expect(
    scene.locator('[data-trace-from="pending"][data-trace-to="current"]').first(),
  ).toBeVisible();
  await previous.press('Enter');
  await expect(scene.locator('[data-trace-from="receive"][data-trace-to="pending"]')).toBeVisible();
  await expect(scene.locator('[data-trace-to="current"]')).toHaveCount(0);
  await expect(scene.locator('[data-composition-empty]')).toHaveCount(0);
});

test('a long edge token fits a compact scene and an earlier step survives a print round trip', async ({
  page,
}, info) => {
  const root = path.resolve('test-results/reading', info.project.name);
  await mkdir(root, { recursive: true });
  const input = path.join(root, 'report.md');
  const output = path.join(root, 'route.html');
  const label = 'longUnbrokenEventIdentifier'.repeat(3);
  await writeFile(
    input,
    `---
title: Queue
language: en
---
::::composition{id="work"}
:::object{id="one" title="Queue"}
First
:::
:::object{id="two" title="Worker"}
Waiting
:::
::cue{at="0" action="connect" target="one" to="two" value="${label}"}
::cue{at="0" action="trace" target="one" to="two"}
::cue{at="b2" action="transfer" target="one" to="two"}
::::`,
  );
  await buildReport({ input, output });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto(pathToFileURL(output).href);
  const source = page.locator('[data-scene-target="one"] > .composition-content');
  await expect(source).toBeEmpty();
  await page.getByRole('button', { name: 'Previous step' }).press('Enter');
  await expect(source).toHaveText('First');
  await expect(page.locator('.composition-connections text')).toHaveText(label);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.composition-history ol')).toBeVisible();
  await expect(source).toBeEmpty();
  await page.emulateMedia({ media: 'screen' });
  await expect(source).toHaveText('First');
  await page.getByRole('button', { name: 'Previous step' }).press('Enter');
  await expect(page.locator('[data-trace-from="one"][data-trace-to="two"]')).toBeVisible();
});
