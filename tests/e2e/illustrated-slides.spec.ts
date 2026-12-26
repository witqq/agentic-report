import { copyFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildReport, inspectReview, parseReviewTargetManifest } from '../../dist/node/index.js';
import { expect, test } from './fixtures.js';

for (const format of ['single-file', 'directory'] as const) {
  test(
    'a named illustrated slide keeps its answer private under reduced motion in ' + format,
    async ({ page }, info) => {
      const folder = info.outputPath('source');
      await mkdir(folder, { recursive: true });
      await copyFile('examples/cinematic-story/assets/richat.jpg', path.join(folder, 'art.jpg'));
      await writeFile(
        path.join(folder, 'story.md'),
        [
          'Do not include this.',
          '<!-- fragment: cause -->',
          'Erosion exposed the rings.',
          '<!-- /fragment -->',
        ].join('\n'),
      );
      const body = [
        '## What made these rings?',
        '',
        '![Rings in the Sahara](art.jpg)',
        '',
        ':::appear{reduced="step"}',
        '{{include: story.md#cause}}',
        ...(format === 'directory' ? ['', '[Explore](#detail)'] : []),
        ':::',
      ].join('\n');
      const presentation = format === 'single-file';
      const text = presentation
        ? [
            '---',
            'layout: slides',
            '---',
            '# A view from above',
            '',
            '::::section{title="Richat" id="rings"}',
            body,
            '::::',
          ]
        : [
            '# A view from above',
            '',
            '[Open](#rings)',
            '',
            ':::::deck{id="tour"}',
            ':::slide',
            '## From orbit',
            ':::',
            '::::slide{id="rings"}',
            body,
            '::::',
            ':::slide{id="finish"}',
            '## Next stop',
            ':::',
            ':::::',
            '',
            ':::section{title="Detail" id="detail"}',
            '{{include: story.md#cause}}',
            '',
            '[Back](#rings/1)',
            ':::',
          ];
      await writeFile(path.join(folder, 'report.md'), text.join('\n'));
      const built = await buildReport({
        input: folder,
        format,
        output: info.outputPath(presentation ? 'one.html' : 'folder'),
      });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.setViewportSize({ width: 1280, height: 830 });
      const url = pathToFileURL(built.outputPath).href;
      await page.goto(presentation ? url + '#rings' : url);
      if (!presentation) await page.getByRole('link', { name: 'Open' }).click();
      const slide = page.locator('#rings');
      await expect(slide).toBeVisible();
      await expect(slide.locator('.semantic-appear')).toBeHidden();
      await expect(page.getByText('Do not include this.')).toHaveCount(0);
      const image = slide.locator('img');
      await expect(image).toBeVisible();
      expect(await image.evaluate((el) => el.getBoundingClientRect().left)).toBeGreaterThan(
        await slide
          .locator('h2')
          .last()
          .evaluate((el) => el.getBoundingClientRect().right),
      );
      await page.getByRole('button', { name: 'Next slide' }).click();
      await expect(slide.locator('.semantic-appear')).toBeVisible();
      await expect(page).toHaveURL(/#rings\/1$/u);
      if (!presentation) {
        // A late video above the addressed step can push the whole deck below the fold.
        await page.goto(url + '?from-mail#rings/1');
        await page.locator('article').evaluate((article) => {
          document.documentElement.style.overflowAnchor = 'none';
          article.style.paddingTop = '1100px';
        });
        await expect(slide.locator('.semantic-appear')).toBeInViewport();
        // Manual scrolling keeps the fragment. A hashchange-only controller
        // leaves the reader at the link and ignores the next arrow key.
        const back = page.getByRole('link', { name: 'Back' });
        await page.locator('#detail').evaluate((detail) => {
          detail.style.marginTop = '120vh';
        });
        const historyLength = await page.evaluate(() => history.length);
        for (const width of [1280, 375]) {
          await page.setViewportSize({ width, height: 700 });
          for (const byKey of [true, false]) {
            await back.scrollIntoViewIfNeeded();
            await expect(slide).not.toBeInViewport();
            await expect(page).toHaveURL(/#rings\/1$/u);
            if (byKey) await back.press('Enter');
            else await back.click();
            await expect(page.locator('#tour [data-deck-stage]')).toBeFocused();
            await expect(slide.locator('.semantic-appear')).toBeInViewport();
            await page.keyboard.press('ArrowRight');
            await expect(page.locator('#finish')).toBeVisible();
            await page.keyboard.press('ArrowLeft');
            await expect(slide.locator('.semantic-appear')).toBeVisible();
          }
        }
        expect(await page.evaluate(() => history.length)).toBe(historyLength);
        // A later instant scroll can silently cancel the page's motion policy.
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        await back.scrollIntoViewIfNeeded();
        const positions = await back.evaluate(async (link: HTMLAnchorElement) => {
          const samples = [window.scrollY];
          link.click();
          while (document.documentElement.hasAttribute('data-reading-travel')) {
            await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
            samples.push(window.scrollY);
          }
          return samples;
        });
        expect(new Set(positions).size).toBeGreaterThan(2);
        await expect(slide.locator('.semantic-appear')).toBeInViewport();
        await expect(page.locator('#tour [data-deck-stage]')).toBeFocused();
        await page.emulateMedia({ reducedMotion: 'reduce' });
      }
      await page.setViewportSize({ width: 375, height: 700 });
      await page.reload();
      await expect(slide.locator('.semantic-appear')).toBeVisible();
      expect(await image.evaluate((el) => el.getBoundingClientRect().top)).toBeGreaterThanOrEqual(
        await slide
          .locator('h2')
          .last()
          .evaluate((el) => el.getBoundingClientRect().bottom),
      );
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        375,
      );
      expect(await image.evaluate((el) => el.getBoundingClientRect().left)).toBeCloseTo(
        await slide
          .locator('h2')
          .last()
          .evaluate((el) => el.getBoundingClientRect().left),
        0,
      );
      if (!presentation) {
        // A changed hash alone can leave the deck covering the requested detail.
        if (info.project.name === 'mobile-chromium') {
          await page.evaluate(() =>
            Object.defineProperty(document, 'fullscreenEnabled', { value: false }),
          );
        }
        await page.setViewportSize({ width: 844, height: 390 });
        await page.locator('#tour [data-deck-full-screen]').click();
        await expect(page.locator('#tour')).toHaveAttribute('data-deck-covering', '');
        const explore = page.getByRole('link', { name: 'Explore' });
        await expect(explore).toBeInViewport({ ratio: 0.95 });
        await explore.press('Enter');
        await expect(page.locator('#tour')).not.toHaveAttribute('data-deck-covering', '');
        await expect(page.locator('#detail')).toBeFocused();
        await expect(page.getByRole('link', { name: 'Back' })).toBeInViewport();
        await page.getByRole('link', { name: 'Back' }).press('Enter');
        await expect(page.locator('#tour [data-deck-stage]')).toBeFocused();
        await expect(slide.locator('.semantic-appear')).toBeVisible();
        await page.keyboard.press('ArrowRight');
        await expect(page.locator('#finish')).toBeVisible();
        await page.keyboard.press('ArrowLeft');
        await expect(slide.locator('.semantic-appear')).toBeVisible();
        // Repeating a question must close its answer even on the very same slide.
        await page.getByRole('link', { name: 'Open' }).press('Enter');
        await expect(slide.locator('.semantic-appear')).toBeHidden();
        await page.keyboard.press('ArrowRight');
        await expect(slide.locator('.semantic-appear')).toBeVisible();
      }
      await page.getByRole('button', { name: 'Previous slide' }).click();
      await expect(slide.locator('.semantic-appear')).toBeHidden();
      await page.emulateMedia({ media: 'print' });
      await expect(slide.locator('.semantic-appear')).toBeVisible();
    },
  );
}

test('a discussion follows the named slide after the wording and order change', async ({
  page,
}, info) => {
  const folder = info.outputPath('discussion');
  await mkdir(folder, { recursive: true });
  const ref = '{{include: notes.md#choice}}';
  const slide = '::::slide{id="choice"}\n:::appear{reduced="step"}\n' + ref + '\n:::\n::::';
  const intro = '::::slide{id="intro"}\n## Introduction\n::::';
  const write = async (first: boolean) => {
    await writeFile(
      path.join(folder, 'report.md'),
      [
        '---',
        'review: true',
        '---',
        '# Decision',
        '',
        ':::::deck{id="show"}',
        first ? slide : intro,
        first ? intro : slide,
        ':::::',
        '',
        ':::section{title="More" id="details"}',
        ref,
        ':::',
      ].join('\n'),
    );
    await writeFile(
      path.join(folder, 'notes.md'),
      ['<!-- fragment: choice -->', first ? 'Before.' : 'After.', '<!-- /fragment -->'].join('\n'),
    );
  };
  await write(true);
  const output = info.outputPath('discussion.html');
  await buildReport({ input: folder, output });
  await page.goto(pathToFileURL(output).href);
  const id = await page.locator('#choice p').getAttribute('data-review-target');
  const manifest = parseReviewTargetManifest(
    JSON.parse(
      await page
        .locator('template[data-review-manifest]')
        .evaluate((el) => (el as HTMLTemplateElement).content.textContent ?? ''),
    ),
  );
  const revision = manifest.reportRevision;
  const target = manifest.targets.find((t) => t.id === id);
  const review = 'notes.json';
  await writeFile(
    path.join(folder, review),
    JSON.stringify({
      contractVersion: 3,
      report: { revision },
      threads: [
        {
          id: 'ask',
          segments: [
            {
              id: 'question',
              target,
              reportRevision: revision,
              resolved: false,
              messages: [{ id: 'note', message: 'Why?', author: 'user' }],
            },
          ],
        },
      ],
    }),
  );
  await write(false);
  const bound = await inspectReview({ input: folder, review });
  await buildReport({ input: folder, output, review });
  await page.reload();
  const paragraph = page.locator('#choice p');
  await expect(paragraph).toBeHidden();
  await page.locator('[data-review-toggle]').click();
  await page.locator('[data-review-prior-open]').click();
  await expect(paragraph).toBeVisible();
  await expect(paragraph).toHaveAttribute(
    'data-review-target',
    bound.threads[0]?.currentTarget?.id ?? 'missing',
  );
  await expect(page.locator('[data-review-thread-messages]')).toContainText('Why?');
});

test('a clip plays only on its own slide and returns from the large player at the chosen time', async ({
  page,
}, info) => {
  const folder = info.outputPath('player');
  await mkdir(folder, { recursive: true });
  await copyFile('examples/presentation/assets/demo.h264.mp4', path.join(folder, 'clip.mp4'));
  await writeFile(
    path.join(folder, 'report.md'),
    [
      '# Meeting',
      '',
      '::::deck',
      ':::slide',
      '## Title',
      ':::',
      ':::slide',
      '::video{src="clip.mp4" mode="clip" expand="true" caption="Recording"}',
      ':::',
      '::::',
    ].join('\n'),
  );
  const output = info.outputPath('movie.html');
  await buildReport({ input: folder, output });
  await page.setViewportSize({ width: 1280, height: 920 });
  await page.goto(pathToFileURL(output).href);
  const video = page.locator('article video');
  await expect(video).toHaveJSProperty('paused', true);
  await page.getByRole('button', { name: 'Next slide' }).click();
  await expect(video).toHaveJSProperty('paused', false);
  await page.locator('[data-video-expand]').click();
  const full = page.locator('[data-video-expand-dialog] video');
  await expect(full).toHaveJSProperty('paused', false);
  await full.evaluate((v: HTMLVideoElement) => {
    v.pause();
    v.currentTime = 7;
  });
  await page.keyboard.press('Escape');
  await expect(video).toHaveJSProperty('currentTime', 7);
  await video.evaluate((v: HTMLVideoElement) => v.play());
  await page.getByRole('button', { name: 'Previous slide' }).click();
  await expect(video).toHaveJSProperty('paused', true);
});
