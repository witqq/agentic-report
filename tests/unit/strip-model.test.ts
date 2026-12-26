import { describe, expect, it } from 'vitest';
import {
  defaultStripCue,
  isStripModel,
  resolveStripAddress,
  stripAtTime,
  type StripAddress,
  type StripFrame,
  type StripTrack,
} from '../../src/strip-model.js';

const cue = { scene: 'route', kind: 'event', id: 'flight', start: 10, end: 14 };
const old: StripAddress = {
  side: 'previous',
  scene: 'route',
  kind: 'event',
  id: 'flight',
  time: 7.4,
  at: 1,
  frame: 10,
  object: 'parcel',
  progress: 0.25,
};

function sample(frame: number): StripFrame {
  return {
    scene: 'route',
    frame,
    time: 9 + frame / 10,
    at: frame / 10,
    active: [0],
    objects: ['parcel'],
  };
}

const track: StripTrack = {
  timebase: 'film',
  estimated: false,
  total: 20,
  from: 10,
  to: 14,
  fps: 10,
  scenes: [{ id: 'route', start: 9, end: 20 }],
  cues: [cue],
  frames: [sample(10), sample(19), sample(23)],
};

describe('Strip navigation and review', () => {
  it('follows relative event progress within the chosen edition and exports the sampled clocks', () => {
    const current = { ...track, frames: [sample(20)] };
    const result = resolveStripAddress({ current, previous: track }, old, false);
    expect(result).toMatchObject({
      status: 'matched',
      address: { side: 'previous', time: 10.9, frame: 19, at: 1.9, object: 'parcel' },
    });
    if (result.status !== 'matched') throw new Error('Missing sample');
    expect(result.address.progress).toBeCloseTo(0.225);
    expect(resolveStripAddress({ current, previous: track }, result.address, true)).toEqual(result);
    expect(resolveStripAddress({ current }, old, false).status).toBe('missing');
  });

  it('rejects a stale clock or progress on the same edition', () => {
    const model = { current: track, previous: track };
    const corrected = { ...old, time: 10, progress: 0 };
    expect(resolveStripAddress(model, { ...corrected, at: 2 }, true).status).toBe('missing');
    expect(resolveStripAddress(model, { ...corrected, time: 7.4 }, true).status).toBe('missing');
    expect(resolveStripAddress(model, { ...corrected, progress: 0.2 }, true).status).toBe(
      'missing',
    );
  });

  it('never silently reuses a frame when a named event disappears or changes kind', () => {
    const model = { current: track, previous: { ...track, cues: [{ ...cue, kind: 'caption' }] } };
    expect(resolveStripAddress(model, old, false).status).toBe('missing');
    const frame = { side: old.side, scene: 'route', frame: 10, at: 1, time: 7.4 };
    expect(resolveStripAddress(model, frame, false)).toEqual({
      status: 'matched',
      address: { ...frame, time: 10 },
    });
    expect(resolveStripAddress(model, { ...frame, at: 2 }, false).status).toBe('missing');
  });

  it('reports ties, repeated events and duplicate objects separately from absent objects', () => {
    const status = (override: Partial<StripTrack>) =>
      resolveStripAddress({ current: track, previous: { ...track, ...override } }, old, false)
        .status;
    expect(status({ frames: [sample(19), sample(21)] })).toBe('ambiguous');
    expect(status({ cues: [cue, { ...cue, start: 15, end: 16 }] })).toBe('ambiguous');
    expect(status({ frames: [{ ...sample(20), objects: ['parcel', 'parcel'] }] })).toBe(
      'ambiguous',
    );
    expect(status({ frames: [{ ...sample(20), objects: [] }, sample(21)] })).toBe('missing');
  });

  it('lets a caption share its voice but leaves simultaneous voices for the reader to select', () => {
    const voice = { ...cue, kind: 'voice' };
    const caption = { ...cue, kind: 'caption' };
    const voices = { ...track, cues: [caption, voice, { ...voice, id: 'second' }] };
    expect(defaultStripCue(voices, { ...sample(10), active: [0, 1] })).toEqual(voice);
    expect(defaultStripCue(voices, { ...sample(10), active: [0, 1, 2] })).toBe('ambiguous');
  });

  it('respects both ends of the video window and handles reverse seeks and simultaneous shots', () => {
    const joined = {
      ...track,
      scenes: [...track.scenes, { id: 'next', start: 10.8, end: 11.2 }],
      frames: [sample(11), sample(19), { ...sample(19), scene: 'next' }, sample(23)],
    };
    expect(stripAtTime(joined, 14)).toBe('outside');
    expect(stripAtTime(joined, 11.7)).toEqual(sample(23));
    expect(stripAtTime(joined, 10.9)).toBe('ambiguous');
    expect(stripAtTime(joined, 10.85)).toBe('ambiguous');
    expect(stripAtTime(joined, 10.7)).toEqual(sample(11));
    expect(stripAtTime(joined, 10)).toBe('outside');
  });

  it('clears the previous scene before the next sample, also when seeking backwards', () => {
    const cut = {
      ...track,
      scenes: [
        { id: 'route', start: 9, end: 11 },
        { id: 'next', start: 11, end: 14 },
      ],
      frames: [sample(19), { ...sample(23), scene: 'next', frame: 3, at: 0.3 }],
    };
    expect(stripAtTime(cut, 10.99)).toEqual(sample(19));
    expect(stripAtTime(cut, 11)).toBe('outside');
    expect(stripAtTime(cut, 11.4)).toMatchObject({ scene: 'next' });
    expect(stripAtTime(cut, 11.2)).toBe('outside');
  });

  it('rejects broken cue references and duplicate frame addresses in an imported review manifest', () => {
    expect(isStripModel({ current: track })).toBe(true);
    expect(
      isStripModel({
        current: track,
        previous: { ...track, frames: [{ ...sample(10), active: [1] }] },
      }),
    ).toBe(false);
    expect(isStripModel({ current: { ...track, frames: [sample(10), sample(10)] } })).toBe(false);
  });
});
