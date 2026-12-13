import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildReport } from '../../dist/node/index.js';
import { expect, test } from './fixtures.js';

const content = `---
title: A walk to the platform
theme: calm-paper
motion: expressive
---
# A walk to the platform

::::::section{title="From the street to the tram" width="wide"}
:::::composition{id="route" kind="pipeline" layout="row" density="compact"}
:::object{id="gate" title="Street" treatment="bare"}
East entrance
:::
:::object{id="lift" title="Station" treatment="panel"}
Platform 2
:::
::cue{at="0" action="connect" target="gate" to="lift" value="6 min" placement="end"}
::cue{at="5" action="focus" target="gate" emphasis="outline"}
:::::

:::::chart{title="Walking time" description="Time to reach the platform." type="bar" y-label="min"}
::::series{label="Walk"}
::point{label="East" value="6"}
::point{label="West" value="12"}
::::
:::::
::::::
`;

test('a local surface, a destination label and a shared comparison scale survive reflow', async ({
  page,
}, info) => {
  const root = path.resolve('test-results/visual-surface', info.project.name);
  await mkdir(root, { recursive: true });
  const input = path.join(root, 'report.md'),
    output = path.join(root, 'page.html');
  await writeFile(input, content);
  await buildReport({ input, output });
  await page.addInitScript(() => {
    window.__agenticReportClock = 'manual';
  });
  await page.goto(pathToFileURL(output).href);
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 940 });
    await page.evaluate(async () => {
      await document.fonts.ready;
      window.__clock?.seek(2);
    });
    const first = page.locator('[data-composition-object="gate"]');
    await expect(first).toHaveCSS('box-shadow', 'none');
    await expect(page.locator('[data-composition-object="lift"]')).not.toHaveCSS(
      'border-top-width',
      '0px',
    );
    const label = page.locator('.composition-connections text');
    await expect(label).toHaveText('6 min');
    const bars = page.locator('svg:visible .visualization-bar');
    await expect(bars).toHaveCount(2);
    const heights = await bars.evaluateAll((bs) => bs.map((b) => b.getBoundingClientRect().height));
    expect(Number(heights[1]) / Number(heights[0])).toBeCloseTo(2, 1);
    await expect(page.locator('svg:visible text').filter({ hasText: /^min$/ })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
  }
  await page.setViewportSize({ width: 1440, height: 940 });
  await page.evaluate(() => window.__clock?.seek(3));
  const distance = await page.locator('.composition-connections').evaluate((s) => {
    const p = s.querySelector('path'),
      l = s.querySelector('text')?.getBoundingClientRect(),
      matrix = p?.getScreenCTM();
    if (!p || !l || !matrix) throw new Error('Missing connection or label');
    const point = (at: number) =>
      p.getPointAtLength(p.getTotalLength() * at).matrixTransform(matrix);
    const d = (at: number) =>
      Math.hypot(l.x + l.width / 2 - point(at).x, l.y + l.height / 2 - point(at).y);
    return d(1) - d(0);
  });
  expect(distance).toBeLessThan(0);
  await page.evaluate(() => window.__clock?.seek(6));
  await expect(page.locator('[data-composition-object="gate"]')).not.toHaveCSS(
    'box-shadow',
    'none',
  );
  await page.addStyleTag({
    content: '.composition-stage > .semantic-object{grid-column:1!important;grid-row:1!important}',
  });
  await page.evaluate(() => window.__clock?.seek(4));
  await expect(page.locator('.composition-stage')).toHaveAttribute(
    'data-unrouted',
    /gate.*lift.*no-clear-path/,
  );
});
test('lifecycle preserves local surfaces and shows the outline on a bare result', async ({
  page,
}, info) => {
  const root = path.resolve('test-results/visual-lifecycle', info.project.name);
  await mkdir(root, { recursive: true });
  const input = path.join(root, 'report.md'),
    output = path.join(root, 'page.html');
  await writeFile(
    input,
    content
      .replace('kind="pipeline"', 'kind="lifecycle"')
      .replace('title="Street"', 'title="Street" role="result"'),
  );
  await buildReport({ input, output });
  await page.addInitScript(() => {
    window.__agenticReportClock = 'manual';
  });
  await page.goto(pathToFileURL(output).href);
  await page.evaluate(() => window.__clock?.seek(6));
  const result = page.locator('[data-composition-object="gate"]');
  await expect(result).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(result).toHaveCSS('border-left-width', '0px');
  await expect(result).not.toHaveCSS('box-shadow', 'none');
  await expect(page.locator('[data-composition-object="lift"]')).toHaveCSS(
    'border-left-width',
    '1px',
  );
});
