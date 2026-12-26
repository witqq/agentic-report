import { cp, mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import type { Page } from '@playwright/test';

import { buildReport } from '../../dist/node/index.js';
import { expect, test } from './fixtures.js';

/**
 * Видео продукта в собранной странице: настоящий ролик agentic-screencast с тремя кодировками
 * играет, браузер берёт первую кодировку, которую умеет, главы переносят к своему началу, фон
 * останавливается кнопкой, ручной ролик ждёт читателя, а при уменьшенном движении ничего не играет.
 */
async function buildPage(project: string, format: 'single-file' | 'directory'): Promise<string> {
  const root = path.resolve('test-results/e2e-video-modes', project, format);
  await rm(root, { recursive: true, force: true });
  await mkdir(path.join(root, 'source'), { recursive: true });
  await cp(path.resolve('examples/presentation/assets'), path.join(root, 'source'), {
    recursive: true,
  });
  await writeFile(
    path.join(root, 'source', 'two.chapters.vtt'),
    'WEBVTT\n\n00:00.000 --> 00:06.000\nSource\n\n00:06.000 --> 00:18.000\nResult\n',
  );
  await writeFile(
    path.join(root, 'source', 'start.vtt'),
    'WEBVTT\n\n00:01.001 --> 00:17.000\nOpening\n',
  );
  await writeFile(
    path.join(root, 'source', 'text.vtt'),
    'WEBVTT\n\n00:00.000 --> 00:01.001\nBefore\n\n00:01.001 --> 00:17.000\nAfter\n',
  );
  const clip = 'src="demo.h264.mp4" sources="demo.av1.mp4, demo.vp9.webm" poster="demo.poster.jpg"';
  await writeFile(
    path.join(root, 'source', 'report.md'),
    [
      '---',
      'title: Video modes',
      'language: en',
      '---',
      '',
      '# Video modes',
      '',
      `::video{${clip} chapters="two.chapters.vtt" caption="Clip."}`,
      '',
      `::video{${clip} mode="background" caption="Background."}`,
      '',
      `::video{${clip} mode="manual" chapters="start.vtt" captions="text.vtt" caption="Manual."}`,
      '',
    ].join('\n'),
  );
  const output = path.join(root, format === 'directory' ? 'site' : 'page.html');
  await buildReport({ input: path.join(root, 'source'), output, format });
  return pathToFileURL(format === 'directory' ? path.join(output, 'index.html') : output).href;
}

const player = (page: Page, caption: string) =>
  page.locator('figure.semantic-video').filter({ hasText: caption }).locator('video');

for (const format of ['single-file', 'directory'] as const) {
  test(
    format + ' plays captions from disk at the chapter selected on the keyboard',
    async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== 'desktop-chromium');
      const output = testInfo.outputPath(format === 'directory' ? 'reader' : 'reader.html');
      await buildReport({ input: path.resolve('examples/presentation/reader.md'), output, format });
      const requests: string[] = [];
      page.on('request', (req) => {
        if (/^https?:/u.test(req.url())) requests.push(req.url());
      });
      await page.goto(
        pathToFileURL(format === 'directory' ? path.join(output, 'index.html') : output).href,
      );
      const video = page.locator('figure.semantic-video video');
      await expect(video).toHaveJSProperty('paused', true);
      await expect(page.locator('.video-print-poster')).toHaveCount(0);
      await page.getByRole('button', { name: /The build/u }).focus();
      await page.keyboard.press('Enter');
      await expect
        .poll(() =>
          video.evaluate((v: HTMLVideoElement) => {
            const captions = Array.from(v.textTracks).find((t) => t.kind === 'captions');
            // The previous cue must disappear at this exact cut, not cover the new caption.
            const cues = Array.from(captions?.activeCues ?? [], (cue) => (cue as VTTCue).text);
            return [
              v.paused,
              v.currentTime >= 6 && v.currentTime < 7,
              captions?.mode,
              captions?.language,
              ...cues,
            ];
          }),
        )
        .toEqual([
          false,
          true,
          'showing',
          'en',
          'The draft goes through checks\nbefore it becomes a page.',
        ]);
      expect(requests).toEqual([]);
      await page.emulateMedia({ media: 'print' });
      await expect(video).toBeHidden();
      const poster = page.locator('figure.semantic-video .video-print-poster');
      await expect(poster).toBeVisible();
      await expect(poster).toHaveJSProperty(
        'src',
        await video.evaluate((v: HTMLVideoElement) => v.poster),
      );
      await page.emulateMedia({ media: 'screen' });
      await expect(poster).toHaveCount(0);
      await expect(video).toBeVisible();
    },
  );
  test(`${format} clip plays the encoding the browser can decode first and jumps to chapters`, async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium');
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(await buildPage(testInfo.project.name, format));
    const clip = player(page, 'Clip.');
    await clip.scrollIntoViewIfNeeded();
    await expect
      .poll(() => clip.evaluate((video: HTMLVideoElement) => video.currentTime))
      .toBeGreaterThan(0.5);
    const choice = await clip.evaluate((video: HTMLVideoElement) => {
      const sources = [...video.querySelectorAll('source')];
      const expected = sources.find((source) => video.canPlayType(source.type) !== '');
      return { current: video.currentSrc, expected: expected?.src, count: sources.length };
    });
    expect(choice.count).toBe(format === 'directory' ? 3 : 1);
    expect(choice.current).toBe(choice.expected);
    if (format === 'single-file') expect(choice.current).toMatch(/^data:video\/mp4;base64,/u);

    await page.getByRole('button', { name: /Result/u }).click();
    await expect
      .poll(() => clip.evaluate((video: HTMLVideoElement) => video.currentTime))
      .toBeGreaterThanOrEqual(6);
  });
}

test('selecting a chapter brings its player back below the sticky bar only when needed', async ({
  page,
}, testInfo) => {
  await page.goto(await buildPage(`${testInfo.project.name}-chapters`, 'directory'));
  const clip = player(page, 'Clip.');
  const chapter = page.getByRole('button', { name: /Result/u });
  const bar = page.locator('.topbar');
  await expect.poll(() => clip.evaluate((v: HTMLVideoElement) => v.videoHeight)).toBeGreaterThan(0);

  for (const height of [800, 390, 240]) {
    await page.setViewportSize({ width: height === 800 ? 1280 : 844, height });
    const edge = await bar.evaluate((el) => el.getBoundingClientRect().bottom);
    if (height === 800) {
      // Even the gap between the bar and the usual anchor position is visible.
      await clip.evaluate((el, y) => {
        window.scrollBy({ top: el.getBoundingClientRect().top - y, behavior: 'instant' });
      }, edge + 4);
      const before = await page.evaluate(() => window.scrollY);
      await chapter.click();
      expect(await page.evaluate(() => window.scrollY)).toBe(before);
    }

    // Playback can start entirely above the viewport while the chapter list is in view.
    await chapter.evaluate((el) => el.scrollIntoView({ block: 'start', behavior: 'instant' }));
    expect(await clip.evaluate((el) => el.getBoundingClientRect().bottom)).toBeLessThan(edge);
    await chapter.click();
    const frame = await clip.evaluate((el) => {
      const { top, bottom, height } = el.getBoundingClientRect();
      return { top, bottom, height };
    });
    expect(frame.bottom).toBeLessThanOrEqual(height + 1);
    // In a very short window keep the controls and as much of the picture as fits.
    expect(frame.bottom - Math.max(edge, frame.top)).toBeGreaterThanOrEqual(
      Math.min(frame.height, height - edge) - 1,
    );
    await expect(clip).toHaveJSProperty('paused', false);
  }
});

test('a background video has no controls and a pause button; a manual video waits for the reader', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(await buildPage(`${testInfo.project.name}-modes`, 'directory'));
  const background = player(page, 'Background.');
  await background.scrollIntoViewIfNeeded();
  expect(await background.evaluate((video: HTMLVideoElement) => video.controls)).toBe(false);
  await expect
    .poll(() => background.evaluate((video: HTMLVideoElement) => video.paused))
    .toBe(false);
  const toggle = page.locator('figure.semantic-video[data-mode="background"] [data-video-toggle]');
  await expect(toggle).toHaveAccessibleName('Pause video');
  await toggle.click();
  await expect
    .poll(() => background.evaluate((video: HTMLVideoElement) => video.paused))
    .toBe(true);
  await expect(toggle).toHaveAccessibleName('Play video');
  await toggle.click();
  await expect
    .poll(() => background.evaluate((video: HTMLVideoElement) => video.paused))
    .toBe(false);

  const manual = player(page, 'Manual.');
  await manual.scrollIntoViewIfNeeded();
  await page.waitForTimeout(600);
  expect(
    await manual.evaluate((video: HTMLVideoElement) => ({
      paused: video.paused,
      muted: video.muted,
      time: video.currentTime,
    })),
  ).toEqual({
    paused: true,
    muted: false,
    time: 0,
  });
  const sought = await page
    .getByRole('button', { name: /Opening/u })
    .evaluate((button: HTMLButtonElement) => {
      button.click();
      return button.closest('figure')?.querySelector('video')?.currentTime;
    });
  expect(sought).toBeGreaterThanOrEqual(1.001);
  expect(sought).toBeLessThan(1.002);
  await expect
    .poll(() =>
      manual.evaluate((v: HTMLVideoElement) => {
        const captions = Array.from(v.textTracks).find((t) => t.kind === 'captions');
        return Array.from(captions?.activeCues ?? [], (cue) => (cue as VTTCue).text);
      }),
    )
    .toEqual(['After']);
});

test('hiding a tab pauses its player in place and leaves other players running', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  const root = testInfo.outputPath('source');
  await mkdir(root, { recursive: true });
  await cp(path.resolve('examples/presentation/assets/demo.h264.mp4'), path.join(root, 'demo.mp4'));
  const input = path.join(root, 'report.md');
  await writeFile(
    input,
    `---
title: Compare readings
language: en
---

# Compare readings

::video{src="demo.mp4" mode="manual" caption="Reference"}

::::tabs{title="Recordings"}
:::tab{label="First"}
::video{src="demo.mp4" mode="manual" caption="Reading"}
:::
:::tab{label="Second"}
Another passage.
:::
::::
`,
  );
  const output = testInfo.outputPath('reader.html');
  await buildReport({ input, output, format: 'single-file' });
  await page.goto(pathToFileURL(output).href);
  const inside = player(page, 'Reading');
  const outside = player(page, 'Reference');
  await page.locator('figure.semantic-video video').evaluateAll(async (videos) => {
    await Promise.all(
      videos.map(async (element) => {
        const video = element as HTMLVideoElement;
        await video.play();
        video.currentTime = 2;
      }),
    );
  });
  // A hidden player can still be audible. Check playback itself, including on return.
  await page.getByRole('tab', { name: 'First' }).press('ArrowRight');
  await expect(inside).toBeHidden();
  await expect(inside).toHaveJSProperty('paused', true);
  await expect(outside).toHaveJSProperty('paused', false);
  const position = await inside.evaluate((video: HTMLVideoElement) => video.currentTime);
  expect(position).toBeGreaterThanOrEqual(2);
  await page.getByRole('tab', { name: 'First' }).click();
  await expect(inside).toBeVisible();
  await expect(inside).toHaveJSProperty('paused', true);
  await expect(inside).toHaveJSProperty('currentTime', position);
});

test('under reduced motion no video plays by itself', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(await buildPage(`${testInfo.project.name}-reduced`, 'single-file'));
  for (const caption of ['Clip.', 'Background.']) {
    const video = player(page, caption);
    await video.scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    expect(await video.evaluate((element: HTMLVideoElement) => element.paused), caption).toBe(true);
  }
  const toggle = page.locator('[data-video-toggle]');
  await expect(toggle).toHaveAccessibleName('Play video');
  await toggle.press('Enter');
  await expect(toggle).toHaveAccessibleName('Pause video');
  await page.emulateMedia({ media: 'print' });
  await expect(toggle).toBeHidden();
});
