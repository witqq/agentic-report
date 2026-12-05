import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { isCliEntry } from './cli-entry.mjs';

async function loadChromium() {
  for (const root of [import.meta.url, pathToFileURL(path.resolve('package.json'))]) {
    const require = createRequire(root);
    for (const name of ['playwright', '@playwright/test', 'playwright-core']) {
      let entry;
      try {
        entry = require.resolve(name);
      } catch {
        continue;
      }
      return require(entry).chromium;
    }
  }
  throw new Error('Install Playwright and its Chromium in the Report environment.');
}

export async function checkCodePage(file) {
  const chromium = await loadChromium();
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.goto(pathToFileURL(path.resolve(file)).href);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    const results = [];
    for (const element of await page.locator('pre code, pre.code').all()) {
      if (!(await element.isVisible())) continue;
      await element.scrollIntoViewIfNeeded();
      const measure = await element.evaluate((block) => {
        const colours = new Set(),
          syntax = new Set();
        const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
          const node = walker.currentNode;
          const el = node.parentElement;
          if (!el || !node.textContent.trim() || el.closest('[aria-hidden=true]')) continue;
          const range = document.createRange();
          range.selectNodeContents(node);
          const rect = range.getBoundingClientRect();
          let left = Math.max(0, rect.left),
            right = Math.min(innerWidth, rect.right);
          let top = Math.max(0, rect.top),
            bottom = Math.min(innerHeight, rect.bottom);
          for (let ancestor = el; ancestor; ancestor = ancestor.parentElement) {
            const css = getComputedStyle(ancestor);
            if (
              css.visibility === 'hidden' ||
              css.display === 'none' ||
              Number(css.opacity) === 0
            ) {
              right = left;
              break;
            }
            const bounds = ancestor.getBoundingClientRect();
            const sx = ancestor.offsetWidth ? bounds.width / ancestor.offsetWidth : 1;
            const sy = ancestor.offsetHeight ? bounds.height / ancestor.offsetHeight : 1;
            const x = bounds.left + ancestor.clientLeft * sx,
              y = bounds.top + ancestor.clientTop * sy;
            if (css.overflowX !== 'visible') {
              left = Math.max(left, x);
              right = Math.min(right, x + ancestor.clientWidth * sx);
            }
            if (css.overflowY !== 'visible') {
              top = Math.max(top, y);
              bottom = Math.min(bottom, y + ancestor.clientHeight * sy);
            }
          }
          if (left >= right || top >= bottom) continue;
          const colour = getComputedStyle(el).color;
          if (/^rgba\(.*?,\s*0\)$/.test(colour)) continue;
          colours.add(colour);
          if (el.closest('.shiki span[style], [data-token], .token')) syntax.add(colour);
        }
        const rgb = (s) =>
          s
            .match(/[\d.]+/g)
            ?.slice(0, 3)
            .map(Number) ?? [];
        const distinct = [...syntax].some((a) =>
          [...colours].some((b) => rgb(a).some((value, i) => Math.abs(value - rgb(b)[i]) >= 32)),
        );
        return { distinct, colours: [...colours] };
      });
      results.push(measure);
    }
    return {
      passed: results.length > 0 && results.every((block) => block.distinct),
      blocks: results,
    };
  } finally {
    await browser.close();
  }
}

if (isCliEntry(import.meta.url)) {
  if (!process.argv[2]) throw new Error('Usage: node scripts/check-code-page.mjs <compiled.html>');
  const result = await checkCodePage(process.argv[2]);
  console.log(JSON.stringify(result));
  if (!result.passed) process.exitCode = 1;
}
