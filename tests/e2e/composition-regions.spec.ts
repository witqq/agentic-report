import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildReport } from '../../dist/node/index.js';
import { expect, test } from './fixtures.js';
const body = `::::::composition{id="stable" title="An operation changes data, not responsibilities" layout="column"}
:::::scene-group{id="owners" title="Independent owners" layout="row"}
::::object{id="source" title="Original owner"}
Keeps the shared original.
:::slot{id="payload" title="Concrete value"}
Glow
:::
::::
::::object{id="local" title="Local owner"}
Stores an independent edited value.
:::slot{id="payload" title="Concrete value"}
Waiting
:::
::::
:::::
:::object{id="code" role="code" title="Actual operation"}
\`\`\`ts
const local = patch(original, delta);
\`\`\`
:::
::cue{at="1" action="copy" target="source" slot="payload" to="local" toSlot="payload" duration="1"}
::cue{at="3" action="replace" target="local" slot="payload" value="Glow with an independent shadow and a second line that must not move either owner."}
::cue{at="0" action="connect" target="source" to="local" value="copies value"}
::::::`;
async function build(name: string) {
  const root = path.resolve('test-results/composition-regions', name);
  await mkdir(root, { recursive: true });
  const input = path.join(root, 'report.md'),
    output = path.join(root, 'page.html');
  await writeFile(
    input,
    `---\ntitle: Stable explanation\ntheme: midnight\nscheme: dark\nlayout: dashboard\nmotion: expressive\ntopbar: false\n---\n${body}`,
  );
  await buildReport({ input, output });
  return pathToFileURL(output).href;
}
test('stable owners keep their content and positions while slot values copy, change and seek', async ({
  page,
}, info) => {
  await page.addInitScript(() => {
    window.__agenticReportClock = 'manual';
  });
  await page.goto(await build(info.project.name));
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => window.dispatchEvent(new Event('resize')));
  const seek = (time: number) => page.evaluate((t) => window.__clock?.seek(t), time);
  const slot = page.locator('[data-composition-slot="local:payload"] > [data-composition-content]');
  const geometry = () =>
    page.locator('[data-composition-object]').evaluateAll((nodes) =>
      nodes.map((node) => {
        const r = node.getBoundingClientRect();
        return { left: r.left, top: r.top, width: r.width, height: r.height };
      }),
    );
  await seek(0);
  const before = await geometry();
  await seek(1.5);
  await expect(page.locator('.composition-travel')).toHaveCount(1);
  await seek(2.1);
  await expect(slot).toHaveText('Glow');
  await seek(4);
  await expect(slot).toContainText('independent shadow');
  await expect(
    page.locator('[data-composition-object="local"] > [data-composition-content]'),
  ).toHaveText('Stores an independent edited value.');
  await expect(
    page.locator('[data-composition-object="source"] > [data-composition-content]'),
  ).toHaveText('Keeps the shared original.');
  const after = await geometry();
  for (let i = 0; i < before.length; i++)
    for (const key of ['left', 'top', 'width', 'height'] as const)
      expect(Math.abs((after[i]?.[key] ?? 0) - (before[i]?.[key] ?? 0))).toBeLessThan(1);
  await seek(0);
  await expect(slot).toHaveText('Waiting');
  await seek(4);
  await expect(slot).toContainText('independent shadow');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({
    path: path.resolve('test-results/composition-regions', info.project.name, 'stable.png'),
  });
});
test('reduced motion retains final data in the same named group and stable owner', async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(await build(`${info.project.name}-still`));
  await expect(page.locator('[data-composition-slot="local:payload"]')).toContainText(
    'independent shadow',
  );
  await expect(page.locator('[data-semantic="scene-group"] [data-composition-object]')).toHaveCount(
    2,
  );
  await expect(page.locator('.composition-travel')).toHaveCount(0);
});

test('decision separates sibling outcomes while lifecycle keeps successive states on one rail', async ({
  page,
}, info) => {
  const root = path.resolve('test-results/composition-regions', info.project.name, 'views');
  await mkdir(root, { recursive: true });
  const scene = (kind: string) => `::::composition{id="${kind}" title="${kind}" kind="${kind}"}
:::object{id="input" role="source" title="Input"}
42
:::
:::object{id="first" role="result" title="First"}
A
:::
:::object{id="second" role="result" title="Second"}
B
:::
::cue{at="0" action="connect" target="input" to="first" value="${kind === 'decision' ? 'yes' : 'start'}"}
::cue{at="0" action="connect" target="${kind === 'decision' ? 'input' : 'first'}" to="second" value="${kind === 'decision' ? 'no' : 'finish'}"}
::::`;
  const input = path.join(root, 'report.md');
  const output = path.join(root, 'page.html');
  await writeFile(
    input,
    `---\ntitle: Views\nlayout: dashboard\n---\n${scene('decision')}\n\n${scene('lifecycle')}`,
  );
  await buildReport({ input, output });
  await page.addInitScript(() => {
    window.__agenticReportClock = 'manual';
  });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(pathToFileURL(output).href);
  await page.evaluate(() => document.fonts.ready);
  const boxes = (kind: string) =>
    page.locator(`[data-composition-id="${kind}"] .semantic-object`).evaluateAll((nodes) =>
      nodes.map((node) => {
        const r = node.getBoundingClientRect();
        return { x: r.x, y: r.y, bottom: r.bottom, right: r.right };
      }),
    );
  const checkConnections = async () => {
    await page.evaluate(() => {
      window.dispatchEvent(new Event('resize'));
      window.__clock?.seek(2);
    });
    for (const kind of ['decision', 'lifecycle']) {
      const scene = page.locator(`[data-composition-id="${kind}"]`);
      const edges = await scene.evaluate((node) => {
        const cards = [...node.querySelectorAll('.semantic-object')].map((n) =>
          n.getBoundingClientRect(),
        );
        const labels = [...node.querySelectorAll('.composition-connections text')];
        return labels.map((label, index) => {
          const box = label.getBoundingClientRect();
          const arrow = node.querySelectorAll<SVGPolygonElement>(
            '.composition-connections polygon',
          )[index];
          const matrix = arrow?.getScreenCTM();
          const dest = cards[index + 1];
          if (!arrow || !matrix || !dest) throw new Error('Missing arrow geometry or destination');
          const pt = arrow.points.getItem(0).matrixTransform(matrix);
          return {
            label: label.textContent,
            legible:
              box.width > 0 &&
              box.height > 0 &&
              cards.every(
                (c) =>
                  box.right <= c.left ||
                  box.left >= c.right ||
                  box.bottom <= c.top ||
                  box.top >= c.bottom,
              ),
            reaches:
              pt.x >= dest.left - 2 &&
              pt.x <= dest.right + 2 &&
              pt.y >= dest.top - 2 &&
              pt.y <= dest.bottom + 2,
          };
        });
      });
      const names = kind === 'decision' ? ['yes', 'no'] : ['start', 'finish'];
      expect(edges).toEqual(names.map((label) => ({ label, legible: true, reaches: true })));
    }
  };
  await checkConnections();
  const [predicate, yes, no] = await boxes('decision');
  if (!predicate || !yes || !no) throw new Error('Missing decision nodes');
  expect(yes.y).toBeGreaterThan(predicate.bottom);
  expect(no.y).toBe(yes.y);
  expect(no.x).toBeGreaterThan(yes.right);
  const labelCentres = await page
    .locator('[data-composition-id="decision"] .composition-connections text')
    .evaluateAll((nodes) =>
      nodes.map((n) => {
        const r = n.getBoundingClientRect();
        return r.left + r.width / 2;
      }),
    );
  expect(labelCentres[0]).toBeLessThan(yes.right);
  expect(labelCentres[1]).toBeGreaterThan(no.x);
  const [initial, middle, final] = await boxes('lifecycle');
  if (!initial || !middle || !final) throw new Error('Missing lifecycle states');
  expect(middle.y).toBeGreaterThan(initial.bottom);
  expect(final.y).toBeGreaterThan(middle.bottom);
  expect(final.x).toBe(initial.x);
  await page.setViewportSize({ width: 390, height: 800 });
  await checkConnections();
  const [, narrowYes, narrowNo] = await boxes('decision');
  if (!narrowYes || !narrowNo) throw new Error('Missing mobile outcomes');
  expect(narrowNo.y).toBeGreaterThan(narrowYes.bottom);
  expect(narrowNo.right).toBeLessThanOrEqual(390);
  const secondLabel = await page
    .locator('[data-composition-id="decision"] .composition-connections text')
    .nth(1)
    .boundingBox();
  if (!secondLabel) throw new Error('Missing mobile branch label');
  expect(secondLabel.y + secondLabel.height).toBeLessThan(narrowNo.bottom);
});

test('the queue shows both incoming arrows clear of their labels', async ({ page }, info) => {
  const root = path.resolve('test-results/composition-regions', info.project.name, 'dispatch');
  await mkdir(root, { recursive: true });
  const output = path.join(root, 'page.html');
  await buildReport({
    input: path.resolve('examples/directed-change-event/technical-views/dispatch.md'),
    output,
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(pathToFileURL(output).href);
  const overlay = page.locator('[data-composition-id="architecture"] .composition-connections');
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate(() => document.fonts.ready);
    await expect(overlay.locator('[data-composition-complete]')).toHaveCount(2);
    const clear = await overlay.evaluate((svg) => {
      const boxes = (selector: string) =>
        [...svg.querySelectorAll(selector)].map((e) => e.getBoundingClientRect());
      const heads = boxes('polygon');
      const plates = boxes('.composition-edge-label');
      const separate = (a: DOMRect, b: DOMRect) =>
        a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom;
      return (
        heads.length === 2 &&
        plates.length === 2 &&
        heads.every((head, i) =>
          [...plates, ...heads.slice(i + 1)].every((box) => separate(head, box)),
        )
      );
    });
    expect(clear).toBe(true);
  }
});
