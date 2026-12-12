import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildReport } from '../../dist/node/index.js';
import { MANUAL_CLOCK_INIT_SCRIPT } from '../../dist/node/page-clock.js';
import { expect, test } from './fixtures.js';

test('the composition camera approaches its target within the scene at any scroll position', async ({
  page,
}, info) => {
  const width = info.project.name === 'desktop-chromium' ? 1440 : 390;
  await page.setViewportSize({ width, height: width === 390 ? 844 : 720 });
  await page.addInitScript({ content: MANUAL_CLOCK_INIT_SCRIPT });
  const file = path.resolve('test-results/e2e-site/examples/directed-change-event/index.html');
  await page.goto(pathToFileURL(file).href);
  await page.evaluate(() => document.fonts.ready);
  const scene = page.locator('[data-composition-id="change-event"]');
  const frame = (time: number) =>
    scene.evaluate((root, at) => {
      window.__clock?.seek(at);
      const box = (selector: string) => {
        const element = root.querySelector(selector);
        if (!element) throw new Error(`Missing ${selector}`);
        return element.getBoundingClientRect();
      };
      const bounds = root.getBoundingClientRect();
      const stage = box('[data-composition-stage]');
      const target = box('[data-composition-object="consumer"]');
      return {
        width: target.width,
        centreX: stage.left + stage.width / 2 - bounds.left,
        centreY: stage.top + stage.height / 2 - bounds.top,
        x: target.left + target.width / 2 - bounds.left,
        y: target.top + target.height / 2 - bounds.top,
        clearance: Math.min(
          stage.left - bounds.left,
          bounds.right - stage.right,
          stage.top - box(':scope > .semantic-title').bottom,
          box('.composition-relations').top - stage.bottom,
        ),
      };
    }, time);

  // The fourth beat starts at 9 s. A disabled camera would fit but never approach the receiver.
  const start = await frame(8.9);
  const middle = await frame(9.3);
  const end = await frame(10);
  for (const sample of [start, middle, end]) expect(sample.clearance).toBeGreaterThanOrEqual(-1);
  expect(middle.width).toBeGreaterThan(start.width);
  expect(end.width).toBeGreaterThan(middle.width);
  const distance = (sample: typeof start) =>
    Math.hypot(sample.x - start.centreX, sample.y - start.centreY);
  expect(distance(end)).toBeLessThan(distance(start));

  // Seeking again forces the camera to recompute the frame after the viewport moves.
  await page.evaluate(() => scrollBy({ top: 220, behavior: 'instant' }));
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(0);
  const replay = await frame(10);
  expect(replay.x).toBeCloseTo(end.x, 1);
  expect(replay.y).toBeCloseTo(end.y, 1);
  expect(replay.width).toBeCloseTo(end.width, 1);
  await page.screenshot({ path: info.outputPath('camera.png'), scale: 'css' });
});

test('a page with motion disabled keeps the full stage width even with a camera cue', async ({
  page,
}, info) => {
  const input = info.outputPath('report.md');
  const output = info.outputPath('page.html');
  await writeFile(
    input,
    `---
title: Static composition
motion: none
---
::::composition{id="still"}
:::object{id="value"}
A value that needs the available space.
:::
::cue{at="0" action="camera" target="value"}
::::`,
  );
  await buildReport({ input, output });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto(pathToFileURL(output).href);
  const scene = page.locator('[data-composition-id="still"]');
  const stage = scene.locator('[data-composition-stage]');
  await expect(stage).toHaveCSS('transform', 'none');
  expect(await stage.evaluate((node) => node.clientWidth)).toBe(
    await scene.evaluate((node) => node.clientWidth),
  );
});
