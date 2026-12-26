import { copyFile, readFile, rename, symlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { afterEach, describe, it, expect } from 'vitest';
import { buildReport, validateReport } from '../../src/index.js';
import { copyStrip } from '../helpers/strip.js';
import { createTestWorkspace, removeTestWorkspace } from '../helpers/workspace.js';

const workspaces: string[] = [];
afterEach(async () => {
  await Promise.all(workspaces.splice(0).map(removeTestWorkspace));
});

async function example(video = false) {
  const input = await createTestWorkspace('frame-strip');
  workspaces.push(input);
  await copyStrip(input);
  const file = path.join(input, 'cut.json');
  const png = path.join(input, 'cut-frames/square-000000.png');
  const output = path.join(input, 'page.html');
  await writeFile(
    path.join(input, 'report.md'),
    `# Playback\n\n::strip{id="cut" title="Playback" src="cut.json"${video ? ' video="recording.webm"' : ''}}\n`,
  );
  const data = JSON.parse(await readFile(file, 'utf8'));
  return { input, output, data, file, png };
}

describe('a local frame-strip/1', () => {
  it('describes only actual pictures as images when video and a strip are removed', async () => {
    const { input, output } = await example(true);
    await copyFile('tests/fixtures/video/playback.webm', path.join(input, 'recording.webm'));
    const entry = path.join(input, 'report.md');
    await writeFile(
      entry,
      (await readFile(entry, 'utf8')) +
        '\n::video{id="take" src="recording.webm" caption="Tower"}\n\n![Ocean](cut-frames/square-000000.png)\n',
    );
    await buildReport({ input, output });
    await writeFile(entry, '# Playback\n');
    const after = path.join(input, 'removed.html');
    await buildReport({ input, output: after, since: output });
    const html = await readFile(after, 'utf8');
    const removed = html.match(/<div class="edition-ghost-body">.*?<\/div>/gu)?.join(' ') ?? '';
    expect(removed).toContain('Tower');
    expect(removed).toContain('Playback');
    expect(removed.match(/image “[^”]*”/gu)?.sort()).toEqual([
      'image “Current · square · #0 · 0 s”',
      'image “Ocean”',
    ]);
  });

  it('marks a renamed event but ignores private text in --since even with identical PNGs', async () => {
    const { input, output, file, data } = await example();
    const write = async (id: string, text: string) => {
      const cue = {
        scene: 'square',
        kind: 'event',
        id,
        text,
        start: 0,
        end: 1,
        timing: 'scheduled',
      };
      data.frames[0].active = [cue];
      await writeFile(file, JSON.stringify({ ...data, cues: [cue] }));
    };
    await write('start', 'One');
    await buildReport({ input, output });
    const change = () =>
      buildReport({ input, output: path.join(input, 'after.html'), since: output });
    await write('start', 'Two');
    expect((await change()).changes?.unchanged).toBe(true);
    await write('finish', 'One');
    expect((await change()).changes?.totals.changed).toBe(1);
  });
  it('moves strips using adjacent PNGs without shipping speech, warnings, paths or implicit sound and beat names', async () => {
    const { input, output, file, data } = await example();
    const cues = [
      { kind: 'voice', id: 'line', text: 'Private line', speaker: 'Private actor' },
      { kind: 'beat', id: 'b1' },
      { kind: 'beat', id: 'landing' },
      { kind: 'beat', id: 'b2', named: true },
      { kind: 'beat', id: 'landing', named: true },
      { kind: 'sound', id: 'private-track.wav' },
      { kind: 'sound', id: 'bell', named: true },
    ].map((c) => ({ ...c, scene: 'square', start: 0, end: 1, timing: 'scheduled' }));
    data.frames[0].file = '/private/studio/moved-frames/square-000000.png';
    data.frames[0].warnings = ['Private warning'];
    data.frames[0].active = cues;
    data.cues = cues;
    await writeFile(file, JSON.stringify(data));
    await buildReport({ input, output });
    const html = await readFile(output, 'utf8');
    const model = html.match(/ data-strip="([^"]+)"/u)?.[1]?.replaceAll('&#x22;', '"') ?? '';
    expect(JSON.parse(model).current.cues.map((cue: { id: string }) => cue.id)).toEqual([
      'line',
      'b2',
      'landing',
      'bell',
    ]);
    expect(html).toContain('data:image/png;base64,');
    expect(html).not.toMatch(
      /Private line|Private actor|Private warning|private-track|private\/studio/u,
    );
  });
  it.each(['scene', 'estimated'])(
    'rejects video sync with a %s clock before looking for a recording',
    async (mode) => {
      const { input, file, data } = await example(true);
      if (mode === 'estimated') data.estimated = true;
      else data.timebase = 'scene';
      await writeFile(file, JSON.stringify(data));
      await expect(validateReport({ input })).rejects.toMatchObject({
        diagnostic: { code: 'INVALID_STRIP_VIDEO', source: { line: 3 } },
      });
    },
  );
  it('rejects directory escapes, swaps and clock mismatches without touching the old page', async () => {
    const { input, output, file, png, data } = await example();
    await buildReport({ input, output });
    const before = await readFile(output);
    const frame = data.frames[0];
    for (const change of [
      { file: '../square-000000.png' },
      { digest: '0'.repeat(64) },
      { time: 0.5 },
      { at: 0.3 },
    ]) {
      await writeFile(file, JSON.stringify({ ...data, frames: [{ ...frame, ...change }] }));
      await expect(buildReport({ input, output })).rejects.toMatchObject({
        diagnostic: {
          code: 'INVALID_FRAME_STRIP',
          source: { line: 3 },
          remediation: expect.any(String),
        },
      });
    }
    await writeFile(file, JSON.stringify(data));
    await rename(png, path.join(input, 'other.png'));
    await symlink(path.join(input, 'other.png'), png);
    await expect(buildReport({ input, output })).rejects.toMatchObject({
      diagnostic: { code: 'INVALID_FRAME_STRIP' },
    });
    expect((await readFile(output)).equals(before)).toBe(true);
  });
  it('rejects a valid digest for a PNG whose dimensions disagree with the manifest', async () => {
    const { input, file, data } = await example();
    await writeFile(file, JSON.stringify({ ...data, width: 999 }));
    await expect(validateReport({ input })).rejects.toMatchObject({
      diagnostic: { message: expect.stringContaining('width') },
    });
  });
});
