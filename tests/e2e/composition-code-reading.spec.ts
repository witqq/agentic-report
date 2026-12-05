import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildReport } from '../../dist/node/index.js';
import { expect, test } from './fixtures.js';

// A page can avoid overflow while a filmed code block still has undersized letters
// and enough unused line height to force its last lines beneath the captions.
test('composition code keeps its declared type size and a compact readable line grid', async ({
  page,
}, info) => {
  const root = path.resolve('test-results/composition-code-reading', info.project.name);
  await mkdir(root, { recursive: true });
  const input = path.join(root, 'report.md');
  const output = path.join(root, 'page.html');
  const code = Array.from({ length: 18 }, (_, index) => `const value${index} = ${index};`).join(
    '\n',
  );
  await writeFile(
    input,
    `---\ntitle: Complete code reading\nlayout: dashboard\ntopbar: false\n---\nAn inline \`value\` remains an inline label.\n\n::::composition{id="code-reading" layout="column"}\n:::object{id="code" role="code"}\n\`\`\`ts\n${code}\n\`\`\`\n:::\n::::\n`,
  );
  await buildReport({ input, output });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(pathToFileURL(output).href);
  await page.evaluate(() => document.fonts.ready);
  const shape = await page.locator('[data-role="code"] pre').evaluate((pre) => {
    const code = pre.querySelector('code');
    if (code === null) throw new Error('The authored code is absent.');
    const type = getComputedStyle(code);
    const declared = getComputedStyle(pre);
    const range = document.createRange();
    range.selectNodeContents(code);
    const box = range.getBoundingClientRect();
    const rows = [...code.querySelectorAll('.line')].map((line) => line.getBoundingClientRect());
    const first = rows[0];
    const last = rows.at(-1);
    if (!first || !last) throw new Error('The code has no measurable rows.');
    return {
      font: parseFloat(type.fontSize),
      declaredFont: parseFloat(declared.fontSize),
      line: parseFloat(type.lineHeight),
      face: type.fontFamily,
      parentFace: declared.fontFamily,
      heightInLetters: box.height / parseFloat(type.fontSize),
      rows: rows.length,
      pitchInLetters: (last.top - first.top) / (rows.length - 1) / parseFloat(type.fontSize),
      text: code.textContent,
    };
  });
  expect(shape.font).toBeCloseTo(shape.declaredFont, 2);
  expect(shape.line / shape.font).toBeGreaterThanOrEqual(1.25);
  expect(shape.line / shape.font).toBeLessThanOrEqual(1.4);
  // Measure the actual row pitch. The outer glyph range also includes the
  // chosen face's ascenders/descenders, which do not measure row spacing.
  expect(shape.rows).toBeGreaterThanOrEqual(18);
  expect(shape.pitchInLetters, JSON.stringify(shape)).toBeLessThanOrEqual(1.4);
  expect(shape.text?.trim()).toBe(code);
  const inline = await page.locator('.report-content p > code').evaluate((node) => {
    const parent = node.parentElement;
    if (!parent) throw new Error('The inline code has no parent.');
    return {
      font: parseFloat(getComputedStyle(node).fontSize),
      parentFont: parseFloat(getComputedStyle(parent).fontSize),
    };
  });
  expect(inline.font / inline.parentFont).toBeCloseTo(0.88, 2);
  await page.locator('[data-role="code"]').scrollIntoViewIfNeeded();
  await page.screenshot({ path: path.join(root, 'reading.png') });
});
