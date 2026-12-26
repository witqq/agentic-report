/** The portable, public part of a frame strip. Captions, file paths and source text stay out. */
export interface StripModel {
  readonly current: StripTrack;
  readonly previous?: StripTrack;
}

export interface StripTrack {
  readonly timebase: 'film' | 'scene';
  readonly estimated: boolean;
  readonly total: number;
  readonly from: number;
  readonly to: number;
  readonly fps: number;
  readonly scenes: readonly { readonly id: string; readonly start: number; readonly end: number }[];
  readonly frames: readonly StripFrame[];
  readonly cues: readonly StripCue[];
}

export interface StripFrame {
  readonly scene: string;
  readonly frame: number;
  readonly time: number;
  readonly at: number;
  readonly source?: number;
  readonly objects: readonly string[];
  /** Indexes of named cues in this track. */
  readonly active: readonly number[];
}

export interface StripCue {
  readonly scene: string;
  readonly kind: string;
  readonly id: string;
  readonly start: number;
  readonly end: number;
}

export interface StripAddress {
  readonly scene: string;
  readonly frame: number;
  readonly time: number;
  readonly at: number;
  readonly kind?: string;
  readonly id?: string;
  readonly object?: string;
  readonly side: 'current' | 'previous';
  readonly progress?: number;
}

export const STRIP_LIMITS = { frames: 500, cues: 5000, objects: 128, active: 128 } as const;

export function isStripName(value: unknown): value is string {
  // A captured composition address can contain three 64-character keys and two separators.
  return typeof value === 'string' && value.length <= 194 && /^[\p{L}\p{N}_.:-]+$/u.test(value);
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function seconds(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function isTrack(track: unknown): track is StripTrack {
  if (
    !record(track) ||
    (track.timebase !== 'film' && track.timebase !== 'scene') ||
    typeof track.estimated !== 'boolean' ||
    !seconds(track.fps) ||
    !track.fps ||
    !seconds(track.total) ||
    !seconds(track.from) ||
    !seconds(track.to) ||
    track.to > track.total + 1e-8 ||
    track.from >= track.to ||
    !Array.isArray(track.scenes) ||
    !track.scenes.length ||
    !Array.isArray(track.frames) ||
    !track.frames.length ||
    track.frames.length > STRIP_LIMITS.frames ||
    !Array.isArray(track.cues) ||
    track.cues.length > STRIP_LIMITS.cues
  )
    return false;
  for (const scene of track.scenes as unknown[]) {
    if (
      !record(scene) ||
      !isStripName(scene.id) ||
      !seconds(scene.start) ||
      !seconds(scene.end) ||
      scene.start >= scene.end ||
      scene.end > track.total + 1e-7
    )
      return false;
  }
  const cues: unknown[] = track.cues;
  for (const cue of cues) {
    if (
      !record(cue) ||
      !isStripName(cue.scene) ||
      !isStripName(cue.kind) ||
      !isStripName(cue.id) ||
      !seconds(cue.start) ||
      !seconds(cue.end) ||
      cue.start > cue.end
    )
      return false;
  }
  const seen = new Set<string>();
  let last = 0;
  for (const frame of track.frames as unknown[]) {
    if (
      !record(frame) ||
      !isStripName(frame.scene) ||
      !seconds(frame.frame) ||
      !Number.isSafeInteger(frame.frame) ||
      !seconds(frame.at) ||
      !seconds(frame.time) ||
      frame.time < last ||
      frame.time < track.from - 1e-7 ||
      frame.time >= track.to ||
      (frame.source !== undefined && !seconds(frame.source)) ||
      !Array.isArray(frame.objects) ||
      frame.objects.length > STRIP_LIMITS.objects ||
      !frame.objects.every(isStripName) ||
      !Array.isArray(frame.active) ||
      frame.active.length > STRIP_LIMITS.active ||
      !frame.active.every(
        (index: unknown) => seconds(index) && Number.isInteger(index) && index < cues.length,
      )
    )
      return false;
    const key = frame.scene + '/' + frame.frame;
    if (seen.has(key)) return false;
    seen.add(key);
    last = frame.time;
  }
  return true;
}

export function isStripModel(value: unknown): value is StripModel {
  return (
    record(value) &&
    isTrack(value.current) &&
    (value.previous === undefined || isTrack(value.previous))
  );
}

/** Save the sampled clocks even when alignment lands between two samples. */
export function stripAddress(
  frame: StripFrame,
  side: StripAddress['side'],
  cue?: StripCue,
  object?: string,
): StripAddress {
  const { scene, frame: number, time, at } = frame;
  return {
    scene,
    frame: number,
    time,
    at,
    side,
    ...(object !== undefined && { object }),
    ...(cue && {
      kind: cue.kind,
      id: cue.id,
      progress:
        cue.start === cue.end
          ? 0
          : Math.max(0, Math.min(1, (time - cue.start) / (cue.end - cue.start))),
    }),
  };
}

type Match =
  | { readonly status: 'matched'; readonly address: StripAddress }
  | { readonly status: 'missing' | 'ambiguous' };

function unresolved(count: number): Match {
  return { status: count > 1 ? 'ambiguous' : 'missing' };
}

/** A voice and its caption normally have one identity. Other overlaps require a choice. */
export function defaultStripCue(
  track: StripTrack,
  frame: StripFrame,
): StripCue | 'ambiguous' | undefined {
  const cues = frame.active
    .map((i) => track.cues[i])
    .filter((c): c is StripCue => c?.scene === frame.scene);
  const primary = cues.filter(
    (c) =>
      c.kind !== 'caption' || !cues.some((other) => other.kind !== 'caption' && other.id === c.id),
  );
  return primary.length > 1 ? 'ambiguous' : primary[0];
}

/** A sparse sample stays current only within its scene. A transition can have two scene clocks. */
export function stripAtTime(track: StripTrack, time: number): StripFrame | 'outside' | 'ambiguous' {
  if (time < track.from - 1e-7 || time >= track.to) return 'outside';
  const owners = track.scenes.filter(
    (scene) => time >= scene.start - 1e-8 && time < scene.end - 1e-8,
  );
  if (owners.length !== 1) return owners.length ? 'ambiguous' : 'outside';
  let last: StripFrame | undefined;
  for (const frame of track.frames) {
    if (frame.time > time + 1e-7) break;
    if (frame.scene === owners[0]?.id) last = frame;
  }
  return last ?? 'outside';
}

/**
 * On the same edition both clocks must agree. Across edits a named cue owns the address, even if
 * the old frame number still exists. The object verifies the result and never breaks a tie.
 */
export function resolveStripAddress(
  model: StripModel,
  address: StripAddress,
  exact: boolean,
): Match {
  const track = model[address.side];
  if (!track || (address.side !== 'current' && address.side !== 'previous')) return unresolved(0);
  let frames = track.frames.filter((f) => f.scene === address.scene);
  let cue: StripCue | undefined;
  if (address.id !== undefined || address.kind !== undefined) {
    const matches = track.cues.filter(
      (c) => c.scene === address.scene && c.kind === address.kind && c.id === address.id,
    );
    cue = matches[0];
    if (!cue || matches.length !== 1) return unresolved(matches.length);
    const index = track.cues.indexOf(cue);
    frames = frames.filter((f) => f.active.includes(index));
    const fraction = address.progress;
    if (fraction !== undefined && !(fraction >= 0 && fraction <= 1)) return unresolved(0);
    if (!exact) {
      if (fraction === undefined) return unresolved(0);
      const time = cue.start + fraction * (cue.end - cue.start);
      const distance = Math.min(...frames.map((f) => Math.abs(f.time - time)));
      frames = frames.filter((f) => Math.abs(f.time - time) - distance < 1e-8);
    }
  } else if (address.progress !== undefined) return unresolved(0);
  if (!cue || exact) {
    frames = frames.filter(
      (f) =>
        f.frame === address.frame &&
        Math.abs(f.at - address.at) < (exact ? 1e-7 : 1e-8) &&
        (!exact || Math.abs(f.time - address.time) < 1e-7),
    );
  }
  const frame = frames[0];
  if (!frame || frames.length !== 1) return unresolved(frames.length);
  if (address.object !== undefined) {
    const count = frame.objects.filter((o) => o === address.object).length;
    if (count !== 1) return unresolved(count);
  }
  const found = stripAddress(frame, address.side, cue, address.object);
  if (
    exact &&
    address.progress !== undefined &&
    (found.progress === undefined || Math.abs(found.progress - address.progress) > 1e-6)
  )
    return unresolved(0);
  return { status: 'matched', address: found };
}
