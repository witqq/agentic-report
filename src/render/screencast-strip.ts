import { createHash } from 'node:crypto';
import { open, realpath, stat } from 'node:fs/promises';
import path from 'node:path';
import type { Element } from 'hast';
import { z } from 'zod';

import { AgenticReportError } from '../diagnostics.js';
import { resolveLocalPath } from '../source/load-source.js';
import {
  isStripName,
  STRIP_LIMITS,
  type StripCue,
  type StripFrame,
  type StripTrack,
} from '../strip-model.js';

const MANIFEST_BYTES = 4 * 1024 * 1024;
const IMAGE_BYTES = 32 * 1024 * 1024;
const TRACK_BYTES = 128 * 1024 * 1024;

const name = z.string().refine(isStripName);
const seconds = z.number().nonnegative();
const cueSchema = z.object({
  scene: name.optional(),
  kind: z.enum(['event', 'voice', 'beat', 'caption', 'mark', 'sound', 'music']),
  id: z.string().min(1),
  named: z.boolean().optional(),
  start: seconds,
  end: seconds,
  timing: z.enum(['estimated', 'measured', 'scheduled']),
});
const manifest = z.object({
  contract: z.literal('frame-strip/1'),
  timebase: z.enum(['film', 'scene']),
  estimated: z.boolean(),
  fps: z.number().positive(),
  width: z.int().positive().max(8192),
  height: z.int().positive().max(8192),
  total: seconds,
  from: seconds,
  to: seconds,
  scenes: z
    .array(z.object({ id: name, start: seconds, end: seconds, estimated: z.boolean() }))
    .min(1),
  cues: z.array(cueSchema).max(STRIP_LIMITS.cues),
  frames: z
    .array(
      z.object({
        scene: name,
        frame: z.int().nonnegative(),
        at: seconds,
        time: seconds,
        source: seconds.optional(),
        file: z.string().min(1),
        digest: z.string().regex(/^[a-f0-9]{64}$/u),
        active: z.array(cueSchema).max(STRIP_LIMITS.active),
        objects: z.array(z.object({ id: name })).max(STRIP_LIMITS.objects),
      }),
    )
    .min(1)
    .max(STRIP_LIMITS.frames),
});
type Manifest = z.infer<typeof manifest>;
type Sample = Manifest['frames'][number];

function invalid(
  reference: string,
  issue: string,
  fix = 'Copy the JSON and its sibling <name>-frames directory from one frames --strip run.',
): never {
  throw new AgenticReportError({
    level: 'error',
    code: 'INVALID_FRAME_STRIP',
    message: `Cannot use ${reference} as a frame-strip/1 sequence. ${issue}`,
    remediation: fix,
  });
}

// Read the bytes we actually publish, from one ordinary file, up to the declared bound.
async function readBounded(file: string, limit: number, reference: string): Promise<Buffer> {
  try {
    if (!(await stat(file)).isFile()) return invalid(reference, 'Expected an ordinary file.');
    const handle = await open(file, 'r');
    try {
      const info = await handle.stat();
      if (!info.isFile() || info.size > limit)
        return invalid(
          reference,
          `File exceeds the remaining limit of ${limit} bytes.`,
          'Sample a shorter window or smaller frames.',
        );
      const bytes = Buffer.alloc(info.size);
      let offset = 0;
      while (offset < bytes.length) {
        const part = await handle.read(bytes, offset, bytes.length - offset, offset);
        if (!part.bytesRead) return invalid(reference, 'File changed while reading.');
        offset += part.bytesRead;
      }
      return bytes;
    } finally {
      await handle.close();
    }
  } catch (error) {
    if (error instanceof AgenticReportError) throw error;
    return invalid(reference, 'File is missing or unreadable.');
  }
}

// Sound and music file names, ordinal beats, speech and all other producer fields stay private.
function projectCue(cue: z.infer<typeof cueSchema>): StripCue | undefined {
  const { scene, kind, id, start, end } = cue;
  if (!scene || kind === 'music' || ((kind === 'sound' || kind === 'beat') && !cue.named)) return;
  return { scene, kind, id, start, end };
}

function project(data: Manifest, reference: string): StripTrack {
  const { timebase, estimated, total, from, to, fps } = data;
  const scenes = new Map(data.scenes.map((scene) => [scene.id, scene]));
  if (
    scenes.size !== data.scenes.length ||
    (timebase === 'scene' && scenes.size !== 1) ||
    !(from < to && to <= total + 1e-8) ||
    data.scenes.some(
      (scene) =>
        !(scene.start < scene.end) || scene.end > total + 1e-7 || (!estimated && scene.estimated),
    ) ||
    data.cues.some((cue) => cue.end < cue.start || (!estimated && cue.timing === 'estimated'))
  )
    invalid(reference, 'The sample window, scenes or event times disagree.');
  const cues: StripCue[] = [];
  for (const row of data.cues) {
    const cue = projectCue(row);
    if (!cue) continue;
    if (!isStripName(cue.id) || !scenes.has(cue.scene))
      invalid(reference, 'An event has an invalid name or an unknown scene.');
    cues.push(cue);
  }
  const seen = new Set<string>();
  const frames = data.frames.map((row, index): StripFrame => {
    const { scene, frame, time, at, source } = row;
    const owner = scenes.get(scene);
    const key = JSON.stringify([scene, frame]);
    if (
      seen.has(key) ||
      !owner ||
      Math.abs(at - frame / fps) > 1e-7 ||
      Math.abs(time - owner.start - at) > 1e-7 ||
      time < from - 1e-7 ||
      time >= to ||
      time >= owner.end
    )
      invalid(reference, `frames[${index}] repeats a sample or disagrees with its scene clock.`);
    seen.add(key);
    const active: number[] = [];
    for (const [i, cue] of cues.entries()) {
      if (
        cue.scene === scene &&
        time >= cue.start - 1e-9 &&
        time < (cue.start === cue.end ? cue.start + 1 / fps : cue.end) - 1e-9
      )
        active.push(i);
    }
    const listed = row.active.map(projectCue).filter((c) => c?.scene === scene);
    if (JSON.stringify(listed) !== JSON.stringify(active.map((i) => cues[i])))
      invalid(reference, `frames[${index}].active disagrees with the event intervals.`);
    return {
      scene,
      frame,
      time,
      at,
      ...(source === undefined ? {} : { source }),
      active,
      objects: row.objects.map((item) => item.id),
    };
  });
  return {
    timebase,
    estimated,
    total,
    from,
    to,
    fps,
    cues,
    frames,
    scenes: data.scenes.map(({ id, start, end }) => ({ id, start, end })),
  };
}

function checkPng(bytes: Buffer, data: Manifest, sample: Sample, file: string): void {
  if (
    bytes.length < 45 ||
    bytes.toString('hex', 0, 16) !== '89504e470d0a1a0a0000000d49484452' ||
    bytes.readUInt32BE(16) !== data.width ||
    bytes.readUInt32BE(20) !== data.height ||
    bytes.toString('hex', bytes.length - 12) !== '0000000049454e44ae426082'
  )
    invalid(file, 'Expected a PNG with the declared width and height.');
  if (createHash('sha256').update(bytes).digest('hex') !== sample.digest)
    invalid(file, 'PNG digest does not match the manifest.');
}

interface StripResources {
  readonly root: string;
  readonly ru: boolean;
  readonly includeManifest: (file: string, sha256: string) => void;
  readonly includeImage: (file: string, bytes: Buffer, sha256: string) => string;
}

export async function readScreencastStrip(
  reference: string,
  side: 'current' | 'previous',
  options: StripResources,
): Promise<{ track: StripTrack; panel: Element }> {
  const file = await resolveLocalPath(options.root, reference, 'ASSET_OUTSIDE_SOURCE');
  if (!file.endsWith('.json')) invalid(reference, 'Expected a .json file.');
  const bytes = await readBounded(file, MANIFEST_BYTES, reference);
  let value: unknown;
  try {
    value = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch {
    return invalid(reference, 'Expected UTF-8 JSON.');
  }
  const parsed = manifest.safeParse(value);
  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path.join('.') || 'manifest';
    invalid(
      reference,
      `Check ${field}. Use up to ${STRIP_LIMITS.frames} frames and ${STRIP_LIMITS.cues} events per strip.`,
    );
  }
  const data = parsed.data;
  data.frames.sort((a, b) => a.time - b.time);
  const track = project(data, reference);
  options.includeManifest(file, createHash('sha256').update(bytes).digest('hex'));
  const root = await realpath(options.root);
  const directory = file.slice(0, -5) + '-frames';
  const label = options.ru
    ? side === 'current'
      ? 'Сейчас'
      : 'Раньше'
    : side === 'current'
      ? 'Current'
      : 'Previous';
  const panel: Element = {
    type: 'element',
    tagName: 'div',
    properties: { dataStripSide: side },
    children: [],
  };
  let remaining = TRACK_BYTES;
  for (const [index, sample] of data.frames.entries()) {
    // A capture can give an absolute path. Read only the adjacent PNG, even after the folder moves.
    const expected = `${sample.scene}-${String(sample.frame).padStart(6, '0')}.png`;
    const producerPath = sample.file.replaceAll('\\', '/');
    if (
      !/^[\p{L}\p{N}_.-]+$/u.test(expected) ||
      producerPath.split('/').includes('..') ||
      path.posix.basename(producerPath) !== expected ||
      (!path.posix.isAbsolute(producerPath) &&
        !/^[a-z]:\//iu.test(producerPath) &&
        producerPath !== expected &&
        producerPath !== path.basename(directory) + '/' + expected)
    )
      invalid(
        reference,
        `frames[${index}].file must name the adjacent PNG for that scene and frame.`,
      );
    const png = path.join(directory, expected);
    const relative = path.relative(root, png).split(path.sep).map(encodeURIComponent).join('/');
    if ((await resolveLocalPath(root, relative, 'ASSET_OUTSIDE_SOURCE')) !== png)
      invalid(relative, 'The frame or its directory is a symbolic link.');
    const image = await readBounded(png, Math.min(remaining, IMAGE_BYTES), relative);
    checkPng(image, data, sample, relative);
    remaining -= image.length;
    const src = options.includeImage(png, image, sample.digest);
    const caption = `${label} · ${sample.scene} · #${sample.frame} · ${track.estimated ? '≈' : ''}${Number(sample.time.toFixed(3))} ${options.ru ? 'с' : 's'}`;
    panel.children.push(
      {
        type: 'element',
        tagName: 'img',
        properties: {
          src,
          alt: caption,
          dataStripFrame: String(index),
          width: data.width,
          height: data.height,
        },
        children: [],
      },
      {
        type: 'element',
        tagName: 'span',
        properties: { dataStripLabel: '' },
        children: [{ type: 'text', value: caption }],
      },
    );
  }
  return { track, panel };
}
