import { copyFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildReport, validateReport } from '../../dist/node/index.js';
import { expect, test } from './fixtures.js';

const deck = [
  ':::::deck{id="lesson"}',
  ':::slide',
  '## First',
  ':::',
  '::::slide{id="rings"}',
  '## Question',
  '',
  ':::appear{reduced="step"}',
  '## Buried answer',
  '',
  '{{include: note.md#answer}}',
  ':::',
  '::::',
  ':::::',
].join('\n');
const lead = [
  '---',
  'layout: slides',
  '---',
  '# Course',
  '',
  '::::::section{title="Puzzle" id="puzzle"}',
];
const inside = [...lead, '[By position](#lesson%2F2)', '', deck, '::::::'].join('\n');
const note = (text: string) => '<!-- fragment: answer -->\n' + text + '\n<!-- /fragment -->';

for (const slides of [false, true]) {
  test(
    'a counter increment never reveals a later answer in ' + (slides ? 'a presentation' : 'a deck'),
    async ({ page }, info) => {
      const input = info.outputPath('counter.md');
      const body = [
        ':::demo{title="Try it" start="2" step="3"}',
        '## Try counting',
        'Count first.',
        ':::',
        ':::appear{reduced="step"}',
        '## Hidden result',
        'Answer.',
        ':::',
      ];
      const link = '[Try the counter](#try-counting)';
      await writeFile(
        input,
        (slides
          ? [
              '---',
              'layout: slides',
              '---',
              '# Course',
              '',
              link,
              '',
              '::::section{id="question" title="Probe"}',
              ...body,
              '::::',
            ]
          : [
              '# Course',
              '',
              '## Overview',
              '',
              link,
              '',
              '::contents',
              '',
              ':::::deck{id="tour"}',
              '::::slide{id="question"}',
              ...body,
              '::::',
              ':::::',
            ]
        ).join('\n'),
      );
      const output = info.outputPath('counter.html');
      await buildReport({ input, output });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(pathToFileURL(output).href);
      if (!slides) {
        const contents = page.locator('[data-in-flow-contents]');
        await expect(contents).toContainText('Try counting');
        await expect(contents).not.toContainText('Hidden result');
      }
      await page.getByRole('link', { name: 'Try the counter' }).click();
      const answer = page.getByText('Answer.', { exact: true });
      await expect(answer).toBeHidden();
      await page.getByRole('button', { name: 'Increment' }).press('Enter');
      await expect(page.locator('[data-demo-output]')).toHaveText('5');
      await expect(answer).toBeHidden();
      await page.getByRole('button', { name: 'Next slide' }).click();
      await expect(answer).toBeVisible();
    },
  );

  test(
    'a written step link and changes reopen the inner slide in ' +
      (slides ? 'a presentation' : 'a document'),
    async ({ page }, info) => {
      const input = info.outputPath('source');
      await mkdir(input, { recursive: true });
      const file = path.join(input, 'report.md');
      const partial = path.join(input, 'note.md');
      const links =
        '[See the result](#rings/1)\n\n:::actions\n::action[Show answer]{href="#rings/1"}\n:::';
      await writeFile(
        file,
        slides
          ? inside.replace('# Course', '# Course\n\n' + links)
          : [
              '# Course',
              links,
              '::contents',
              deck,
              '## Details',
              '{{include: note.md#answer}}',
            ].join('\n\n'),
      );
      await writeFile(partial, note('Initial finding.'));
      await validateReport({ input });
      const output = info.outputPath('page.html');
      await buildReport({ input, output });
      const url = pathToFileURL(output).href;
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(url);
      await expect(page.getByText('Buried answer', { exact: true })).toHaveCount(1);
      await expect(page.getByText('Buried answer', { exact: true })).toBeHidden();
      const answer = page.locator('#rings .semantic-appear p');
      await page.getByRole('link', { name: 'See the result' }).click();
      await expect(answer).toBeVisible();
      await page.reload();
      await expect(answer).toBeVisible();
      await page.goBack();
      await page.getByRole('link', { name: 'Show answer' }).click();
      await expect(answer).toBeVisible();
      await page.goto(url + '#lesson%2F2');
      await expect(page.locator('#rings')).toBeVisible();
      await expect(answer).toBeHidden();
      if (slides) {
        // The inner deck leaves the outer URL alone. Scrolling to its stage
        // without actually selecting the second slide would be insufficient.
        await page.locator('#lesson [data-deck-stage]').press('ArrowLeft');
        await expect(page.locator('#rings')).toBeHidden();
        await expect(page).toHaveURL(/#lesson%2F2$/u);
        await page.getByRole('link', { name: 'By position' }).press('Enter');
        await expect(page.locator('#lesson [data-deck-stage]')).toBeFocused();
        await expect(page.locator('#rings')).toBeVisible();
        await expect(answer).toBeHidden();
      }
      await page.goto(url + '#rings%2F1');
      await expect(answer).toBeVisible();
      await page.goto(url + '#%ZZ');
      await writeFile(partial, note('Updated finding.'));
      const next = info.outputPath('updated.html');
      await buildReport({ input, output: next, since: output });
      await page.goto(pathToFileURL(next).href);
      await page.locator('[data-edition-list-toggle]').click();
      const changes = page.locator('[data-edition-jump]').filter({ hasText: 'Updated finding.' });
      await expect(changes).toHaveCount(slides ? 1 : 2);
      await changes.first().click();
      await expect(answer).toBeVisible();
      await expect(answer).toBeFocused();
      if (!slides) {
        await page.locator('[data-edition-list-toggle]').click();
        await changes.last().click();
        await expect(page.locator('article > p').filter({ hasText: 'Updated' })).toBeFocused();
      }
    },
  );
}

test('explicit vertical flow survives a single picture and an invalid step fails before delivery', async ({
  page,
}, info) => {
  const input = info.outputPath('source');
  await mkdir(input, { recursive: true });
  const report = path.join(input, 'report.md');
  await copyFile('examples/cinematic-story/assets/richat.jpg', path.join(input, 'art.jpg'));
  const body = 'Text.\n\n![Image](art.jpg)';
  await writeFile(
    report,
    [
      ...lead,
      body,
      '::::::',
      ':::section{title="Explicit" composition="flow" id="stacked"}',
      body,
      ':::',
    ].join('\n'),
  );
  const output = info.outputPath('page.html');
  await buildReport({ input, output });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(pathToFileURL(output).href + '#stacked');
  const art = page.locator('#stacked img');
  await expect(art).toBeVisible();
  expect(await art.evaluate((el) => el.getBoundingClientRect().top)).toBeGreaterThanOrEqual(
    await page.locator('#stacked h2').evaluate((el) => el.getBoundingClientRect().bottom),
  );
  await writeFile(path.join(input, 'note.md'), note('A'));
  await writeFile(report, ['# Page', '[Invalid](#rings/2)', deck].join('\n\n'));
  await expect(validateReport({ input })).rejects.toMatchObject({
    diagnostic: { code: 'MISSING_ANCHOR_TARGET' },
  });
});

test('a slide cannot silently yield its anchor to a heading, section or deck', async ({
  browserName,
}, info) => {
  test.skip(browserName !== 'chromium' || info.project.name !== 'desktop-chromium');
  const input = info.outputPath('source');
  await mkdir(input, { recursive: true });
  await writeFile(path.join(input, 'note.md'), note('A'));
  for (const other of [
    '## Rings',
    ':::section{title="Heading" id="rings"}\nB\n:::',
    '::::deck{id="rings"}\n:::slide\nEarlier\n:::\n::::',
  ]) {
    for (const parts of [
      [other, deck],
      [deck, other],
    ]) {
      await writeFile(path.join(input, 'report.md'), ['# Page', ...parts].join('\n\n'));
      await expect(validateReport({ input })).rejects.toMatchObject({
        diagnostic: { code: 'DUPLICATE_SLIDE_ID', source: { line: expect.any(Number) } },
      });
    }
  }
  const form = [
    ':::::response{title="Review" id="review"}',
    '::::question{id="rank" kind="order" title="Choose"}',
    '::item{id="one" label="One" note="First" meta="A" href="#rings/1"}',
    '::item{id="two" label="Two" note="Second" meta="B" href="#lesson/2"}',
    '::::',
    ':::::',
  ].join('\n');
  await writeFile(path.join(input, 'report.md'), [form, deck].join('\n\n'));
  await validateReport({ input });
  await writeFile(
    path.join(input, 'report.md'),
    [form.replace('rings/1', 'rings/99'), deck].join('\n\n'),
  );
  await expect(validateReport({ input })).rejects.toMatchObject({
    diagnostic: { code: 'MISSING_ANCHOR_TARGET', source: { line: 3 } },
  });
});
