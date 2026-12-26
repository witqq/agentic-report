import { createHash } from 'node:crypto';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildReport, inspectReview } from '../../dist/node/index.js';
import { expect, test } from './fixtures.js';

const address = 'a'.repeat(64) + '.' + 'b'.repeat(64) + ':' + 'c'.repeat(64);

// The sample window starts on scene two. Shifting the event changes both clocks and leaves
// a different sample at the old local time. A shared scrub position or a time-only join fails.
async function cut(root: string, name: string, start: number) {
  const directory = path.join(root, name + '-frames');
  await mkdir(directory, { recursive: true });
  const png = await readFile('tests/fixtures/video/poster.png');
  const digest = createHash('sha256').update(png).digest('hex');
  const cue = {
    scene: 'move',
    kind: 'event',
    id: 'swap',
    start: start + 0.4,
    end: start + 1.2,
    timing: 'scheduled',
  };
  const frames = [];
  for (const frame of [0, 5, 10, 15, 20, 25, 30, 35, 40]) {
    const at = frame / 25;
    const time = Number((0.4 + at).toFixed(2));
    const file = 'move-' + String(frame).padStart(6, '0') + '.png';
    await writeFile(path.join(directory, file), png);
    frames.push({
      scene: 'move',
      frame,
      at,
      time,
      source: 5 + at,
      objects: [{ id: address }],
      file,
      digest,
      active: time >= cue.start - 1e-9 && time < cue.end - 1e-9 ? [cue] : [],
    });
  }
  const scenes = [
    { id: 'opening', start: 0, end: 0.4, estimated: false },
    { id: 'move', start: 0.4, end: 2.44, estimated: false },
  ];
  await writeFile(
    path.join(root, name + '.json'),
    JSON.stringify({
      contract: 'frame-strip/1',
      timebase: 'film',
      estimated: false,
      fps: 25,
      total: 2.44,
      from: 0.4,
      to: 2.2,
      width: 160,
      height: 90,
      frames,
      scenes,
      cues: [cue],
    }),
  );
}

test('sample, film and review follow the chosen side, event and object after insertion and reverse seek', async ({
  page,
}, info) => {
  const root = info.outputPath('strip');
  const input = path.join(root, 'source');
  await cut(input, 'old', 0.2);
  await cut(input, 'new', 0.6);
  await copyFile('tests/fixtures/video/playback.webm', path.join(input, 'film.webm'));
  await writeFile(
    path.join(input, 'report.md'),
    '---\ntitle: Passage\nlanguage: en\nreview: true\n---\n# Passage\n\n:::toggle{label="Compare"}\n::strip{id="cut" src="new.json" compare="old.json" title="The handoff" video="film.webm"}\n:::\n',
  );
  const output = path.join(root, 'single.html');
  await buildReport({ input, output });
  await page.context().setOffline(true);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(pathToFileURL(output).href);
  const old = page.locator('[data-strip-side="previous"]');
  const now = page.locator('[data-strip-side="current"]');
  const video = page.locator('video');
  const toggle = page.locator('[data-toggle-control]');
  await toggle.click();
  await expect(page.locator('[data-review-media="strip"]')).toBeEnabled();
  await old.locator('[data-strip-range]').press('ArrowRight');
  await old.locator('[data-strip-range]').press('ArrowRight');
  await old.locator('[data-strip-object]').selectOption(address);
  await expect(now.locator('[data-strip-selected]')).toHaveAttribute('data-strip-frame', '4');
  await expect(now.locator('[data-strip-info]')).toContainText('Clip 5.8');
  await old.locator('[data-figure-open]').click();
  await expect(page.locator('[data-figure-viewer] img')).toHaveAttribute('alt', /Previous.*#10/u);
  await page.locator('[data-viewer-zoom-in]').click();
  // A native image drag can steal the pointer after the first few pixels.
  const image = page.locator('[data-figure-viewer] img');
  const box = await image.boundingBox();
  if (!box) throw new Error('Missing enlarged sample');
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 100, y, { steps: 5 });
  await page.mouse.up();
  expect((await image.boundingBox())?.x).toBeCloseTo(box.x - 100, 0);
  await page.keyboard.press('Escape');
  await expect(old.locator('[data-figure-open]')).toBeFocused();
  await expect(old.locator('[data-strip-object]')).toHaveValue(address);
  await expect
    .poll(() => video.evaluate((v) => (v as HTMLVideoElement).currentTime))
    .toBeCloseTo(1.2);
  await page.locator('[data-review-media=strip]').click();
  await page.locator('[data-review-message]').fill('Check the handoff.');
  await page.locator('[data-review-add-message]').click();
  await page.locator('[data-review-popover-close]').click();
  await video.evaluate((v) => {
    (v as HTMLVideoElement).currentTime = 0.4;
  });
  await expect(now.locator('[data-strip-selected]')).toHaveAttribute('data-strip-frame', '0');
  // An address can resolve while the player and sample stay hidden.
  await toggle.click();
  await expect(old).toBeHidden();
  await page.locator('[data-review-toggle]').click();
  await page.locator('[data-review-thread-open]').press('Enter');
  await expect(old.locator('[data-strip-selected]')).toBeVisible();
  await expect(old.locator('[data-strip-object]')).toHaveValue(address);
  await expect(old.locator('[data-strip-pick]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('[data-review-popover-close]').click();
  await page.locator('[data-review-toggle]').click();
  const download = page.waitForEvent('download');
  await page.locator('[data-review-export]').click();
  const review = 'note.json';
  const file = path.join(input, review);
  await (await download).saveAs(file);
  await cut(input, 'old', 0.4);
  const bound = await inspectReview({ input, review });
  const segment = bound.threads[0]?.segments[0];
  expect(segment).toMatchObject({
    binding: 'changed',
    segment: {
      media: {
        scene: 'move',
        frame: 10,
        side: 'previous',
        time: 0.8,
        at: 0.4,
        kind: 'event',
        id: 'swap',
        object: address,
        progress: expect.closeTo(0.25),
      },
    },
    currentMedia: { frame: 15, side: 'previous', time: 1, at: 0.6, object: address },
  });
  const next = path.join(root, 'next');
  await buildReport({ input, output: next, format: 'directory' });
  await page.goto(pathToFileURL(path.join(next, 'index.html')).href);
  await page.locator('[data-review-toggle]').click();
  await page.locator('[data-review-import]').setInputFiles(file);
  await expect(page.locator('[data-review-summary]')).toHaveText('1 thread · unresolved: 1');
  await expect(page.locator('[data-review-toggle-count]')).toHaveText('1');
  await page.locator('[data-review-prior-open]').press('Enter');
  await expect(old.locator('[data-strip-selected]')).toBeVisible();
  await expect(toggle).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByRole('list', { name: 'Messages in order' })).toContainText(
    'Check the handoff.',
  );
  await expect(old.locator('[data-strip-selected]')).toHaveAttribute('data-strip-frame', '3');
  await expect(now.locator('[data-strip-selected]')).toHaveAttribute('data-strip-frame', '4');
  await expect(old.locator('[data-strip-object]')).toHaveValue(address);
  await expect(old.locator('[data-strip-pick]')).toHaveAttribute('aria-pressed', 'true');
});
