import { copyFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { it, expect } from 'vitest';
import { prepareReport } from '../../src/core/prepare-report.js';
import { inspectReview, parseReviewArtifact } from '../../src/index.js';
import { createTestWorkspace, removeTestWorkspace } from '../helpers/workspace.js';

it('does not guess which identical image survived when one unnamed occurrence is deleted', async () => {
  const input = await createTestWorkspace('image-review');
  try {
    await copyFile('tests/fixtures/video/poster.png', path.join(input, 'poster.png'));
    const row = '![Result](poster.png)';
    const source = path.join(input, 'report.md');
    await writeFile(source, ['# Results', row, row].join('\n\n'));
    const manifest = (await prepareReport({ input })).variants[0]?.reviewManifest;
    const target = manifest?.targets.find((t) => t.source.line === 3);
    if (!target?.mediaSource || !manifest) throw new Error('Image target missing');
    const review = 'image.json';
    await writeFile(
      path.join(input, review),
      JSON.stringify({
        contractVersion: 3,
        report: { revision: manifest.reportRevision },
        threads: [
          {
            id: 'question',
            segments: [
              {
                id: 'before',
                reportRevision: manifest.reportRevision,
                target,
                media: { image: target.mediaSource },
                resolved: false,
                messages: [{ id: 'note', author: 'user', message: 'Replace the first image.' }],
              },
            ],
          },
        ],
      }),
    );
    await writeFile(source, ['# Results', row].join('\n\n'));
    const result = await inspectReview({ input, review });
    expect(result.threads[0]?.binding).toBe('ambiguous');
    expect(result.threads[0]?.currentTarget).toBeUndefined();
  } finally {
    await removeTestWorkspace(input);
  }
});

it('refuses to attach moments to a replacement recording or changed object timing under the same IDs', async () => {
  const input = await createTestWorkspace('media-rebinding');
  try {
    const media = path.join(input, 'take.webm');
    await copyFile('tests/fixtures/video/playback.webm', media);
    const write = (at: number) =>
      writeFile(
        path.join(input, 'report.md'),
        [
          '---',
          'review: true',
          '---',
          '# Transfer',
          '',
          '::video{id="take" src="take.webm" mode="manual"}',
          '',
          '::::composition{id="transfer"}',
          ':::object{id="parcel"}',
          'Waiting',
          ':::',
          `::cue{at="${at}" action="replace" target="parcel" value="In transit"}`,
          '::::',
        ].join('\n'),
      );
    await write(1);
    const manifest = (await prepareReport({ input })).variants[0]?.reviewManifest;
    if (!manifest) throw new Error('Missing review manifest');
    const review = 'prior.json';
    const prior = {
      contractVersion: 3,
      report: { revision: manifest.reportRevision },
      threads: ['video', 'object'].map((kind) => ({
        id: 'thread-' + kind,
        segments: [
          {
            id: 'part',
            reportRevision: manifest.reportRevision,
            target: manifest.targets.find((t) => t.kind === 'directive:' + kind),
            media: kind === 'video' ? { time: 0.1 } : { object: 'parcel', time: 1.6 },
            resolved: false,
            messages: [{ id: 'question', author: 'user', message: 'Is the parcel still here?' }],
          },
        ],
      })),
    };
    await writeFile(path.join(input, review), JSON.stringify(prior));
    const bindings = async () =>
      (await inspectReview({ input, review })).threads.map((t) => t.binding);
    expect(await bindings()).toEqual(['exact', 'exact']);
    await write(2);
    expect(await bindings()).toEqual(['exact', 'missing']);
    await copyFile('tests/fixtures/video/codecs/vp9-silent-opus.webm', media);
    expect(await bindings()).toEqual(['missing', 'missing']);

    const first = prior.threads[0]?.segments[0];
    for (const invalid of [
      { time: -0.5 },
      { time: 0, object: 'parcel' },
      { time: 0.1, file: 'private' },
    ]) {
      expect(() =>
        parseReviewArtifact({
          ...prior,
          threads: [{ id: 'invalid', segments: [{ ...first, media: invalid }] }],
        }),
      ).toThrow();
    }
  } finally {
    await removeTestWorkspace(input);
  }
});
