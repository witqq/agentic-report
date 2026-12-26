import { writeFile, readFile } from 'node:fs/promises';
import path from 'node:path';
import { beforeEach, afterEach, it, expect } from 'vitest';
import { buildReport, inspectReport, inspectReview, validateReport } from '../../src/index.js';
import { prepareReport } from '../../src/core/prepare-report.js';
import { createTestWorkspace, removeTestWorkspace } from '../helpers/workspace.js';

let input: string;
beforeEach(async () => {
  input = await createTestWorkspace('fragment');
});
afterEach(async () => {
  await removeTestWorkspace(input);
});

const part = (key: string, value: string) =>
  ['<!-- fragment: ' + key + ' -->', value, '<!-- /fragment -->'].join('\r\n');
const ref = '{{include: notes.md#entry}}';
const first = '::::deck{id="tour"}\n:::slide{id="offer"}\n' + ref + '\n:::\n::::';
const second = ':::section{title="More" id="details"}\n' + ref + '\n:::';
const source = (blocks: string[]) =>
  writeFile(
    path.join(input, 'report.md'),
    ['---', 'review: true', '---', '# Entry', '', blocks.join('\n\n')].join('\n'),
  );
const notes = (value: string) => writeFile(path.join(input, 'notes.md'), value);

async function reviewNotes(review: string) {
  const prior = (await prepareReport({ input })).variants[0]?.reviewManifest;
  if (!prior) throw new Error('No review manifest.');
  const selected = prior.targets.filter((t) => t.source.file === 'notes.md');
  await writeFile(
    path.join(input, review),
    JSON.stringify({
      contractVersion: 3,
      report: { revision: prior.reportRevision },
      threads: selected.map((target, i) => ({
        id: 'thread-' + i,
        segments: [
          {
            id: 'segment-' + i,
            reportRevision: prior.reportRevision,
            target,
            resolved: false,
            messages: [{ id: 'ask-' + i, author: 'user', message: 'What changed?' }],
          },
        ],
      })),
    }),
  );
  return selected;
}

it('keeps the same paragraph distinct in a named slide and details through insertion, revision and reordering', async () => {
  await source([first, second]);
  await notes(
    [
      '~~~md',
      part('entry', 'Example'),
      '~~~',
      'Hidden {{include: missing.md}}',
      part('entry', 'The first offer.'),
    ].join('\r\n'),
  );
  const output = path.join(input, 'page.html');
  await buildReport({ input, output });
  const html = await readFile(output, 'utf8');
  expect(html.match(/>The first offer\.<\/p>/gu)).toHaveLength(2);
  expect(html).not.toContain('missing.md');
  const review = 'previous.json';
  const selected = await reviewNotes(review);
  expect(selected).toHaveLength(2);
  await source([second, first]);
  await notes(['An inserted line.', part('entry', 'The new offer.')].join('\r\n'));
  const result = await inspectReview({ input, review });
  expect(result.threads.map((thread) => thread.binding)).toEqual(['changed', 'changed']);
  expect(result.threads.map((thread) => thread.currentTarget?.stableKey)).toEqual(
    selected.map((t) => t.stableKey),
  );
  expect(result.threads.map((thread) => thread.currentTarget?.source.line)).toEqual([3, 3]);
  const changes = (await inspectReport({ input, since: output })).changes;
  expect(changes?.unchanged).toBe(false);
  await notes(part('entry', '::not-a-block'));
  await expect(validateReport({ input })).rejects.toMatchObject({
    diagnostic: { source: { file: path.join(input, 'notes.md'), line: 2 } },
  });
});

it('follows the unique paragraph in each view when its neighbour is added and removed', async () => {
  await source([first, second]);
  await notes(part('entry', 'The first offer.'));
  const original = await reviewNotes('one.json');
  expect(original).toHaveLength(2);
  await source([second, first]);
  await notes(part('entry', 'Other terms.\n\nThe first offer.'));
  const inserted = await inspectReview({ input, review: 'one.json' });
  expect(inserted.threads.map((t) => [t.binding, t.currentTarget?.source.line])).toEqual([
    ['exact', 4],
    ['exact', 4],
  ]);
  const both = await reviewNotes('two.json');
  expect(both).toHaveLength(4);
  // Removing one view must never send its discussion to the other copy of the paragraph.
  await source([first]);
  const oneView = await inspectReview({ input, review: 'one.json' });
  expect(oneView.threads.map((t) => t.binding).sort()).toEqual(['exact', 'missing']);
  await source([second, first]);
  await notes(part('entry', 'The first offer.\n\nThe first offer.'));
  const duplicate = await inspectReview({ input, review: 'one.json' });
  expect(duplicate.threads.map((t) => t.binding)).toEqual(['ambiguous', 'ambiguous']);
  await notes(part('entry', 'The first offer.'));
  const removed = await inspectReview({ input, review: 'two.json' });
  expect(removed.threads.map((t) => [t.binding, t.currentTarget?.stableKey])).toEqual(
    both.map((t) => {
      const index = inserted.threads.findIndex((thread) => thread.currentTarget?.id === t.id);
      return index < 0 ? ['missing', undefined] : ['exact', original[index]?.stableKey];
    }),
  );
});

it.each([
  [part('entry', 'A') + '\n' + part('entry', 'B'), 'INVALID_MARKDOWN_FRAGMENT'],
  [part('entry', part('inside', 'B')), 'INVALID_MARKDOWN_FRAGMENT'],
  ['<!-- fragment: entry -->\nUnclosed', 'INVALID_MARKDOWN_FRAGMENT'],
  [part('other', 'A'), 'INVALID_MARKDOWN_FRAGMENT'],
  [part('entry', '{{include: report.md}}'), 'PARTIAL_CYCLE'],
  [part('entry', '{{include: ../outside.md#entry}}'), 'PARTIAL_OUTSIDE_SOURCE'],
])('refuses invalid or unsafe selection %s', async (value, code) => {
  await source([ref]);
  await notes(value);
  await expect(validateReport({ input })).rejects.toMatchObject({ diagnostic: { code } });
});
