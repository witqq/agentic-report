/**
 * Что лежит внутри видеофайла и как его назвать браузеру. Дорожки и их кодеки читает
 * `video-container.ts` из структуры контейнера — с профилем, уровнем и звуком, — а не угадывает по
 * имени: так браузер выбирает первый источник, который действительно умеет играть, а AV1 не отдаётся
 * браузеру без его декодера.
 */
import type { VideoCodec } from './video-container.js';

export {
  parseSourceType,
  readVideoStreams,
  sameSourceType,
  sourceTypeOf,
  type VideoCodec,
  type VideoStreams,
} from './video-container.js';

/** Чем кодек совместимее, тем меньше число: одному файлу достаётся самый совместимый источник. */
export function compatibilityRank(codec: VideoCodec): number {
  return { h264: 0, vp9: 1, vp8: 2, av1: 3, hevc: 4, theora: 5, unknown: 6 }[codec];
}

export interface VideoChapter {
  readonly start: number;
  readonly title: string;
}

/** WebVTT timings and text shared by both local track kinds. The browser renders the original bytes. */
export function parseWebVtt(vtt: string): VideoChapter[] | undefined {
  const text = vtt
    .replace(/^\uFEFF/u, '')
    .replace(/\r\n?/gu, '\n')
    .trimEnd();
  const [header, ...blocks] = text.split(/\n{2,}/u);
  if (
    !header ||
    !/^WEBVTT(?:[ \t\n]|$)/u.test(header) ||
    header.includes('-->') ||
    text.includes('\0')
  )
    return undefined;
  const cues: VideoChapter[] = [];
  for (const block of blocks) {
    if (/^NOTE(?:[ \t\n]|$)/u.test(block)) continue;
    if (!cues.length && /^(?:STYLE|REGION)[ \t]*\n/u.test(block) && !block.includes('-->'))
      continue;
    const lines = block.split('\n');
    const timing = lines[0]?.includes('-->') ? 0 : 1;
    const match = /^(\S+)[ \t]+-->[ \t]+(\S+)(?:[ \t]+.*)?$/u.exec(lines[timing] ?? '');
    if (!match) return undefined;
    const start = parseTimestamp(match[1] ?? '');
    const end = parseTimestamp(match[2] ?? '');
    const title = lines
      .slice(timing + 1)
      .join(' ')
      .trim();
    if (
      start === undefined ||
      end === undefined ||
      end <= start ||
      start < (cues.at(-1)?.start ?? 0) ||
      !title ||
      title.includes('-->')
    )
      return undefined;
    cues.push({ start, title });
  }
  return cues.length ? cues : undefined;
}

function parseTimestamp(value: string): number | undefined {
  const match = /^(?:(\d+):)?([0-5]\d):([0-5]\d)\.(\d{3})$/u.exec(value);
  if (match === null) return undefined;
  const seconds =
    Number(match[1] ?? '0') * 3600 +
    Number(match[2]) * 60 +
    Number(match[3]) +
    Number(match[4]) / 1000;
  return Number.isFinite(seconds) ? seconds : undefined;
}

export function formatClock(seconds: number): string {
  const whole = Math.floor(seconds);
  const hours = Math.floor(whole / 3600);
  const minutes = Math.floor((whole % 3600) / 60);
  const rest = String(whole % 60).padStart(2, '0');
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, '0')}:${rest}` : `${minutes}:${rest}`;
}
