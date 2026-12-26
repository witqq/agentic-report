import { COMMENT_ICON } from '../iconography.js';
import type { PackageStrings } from '../localization.js';
import type { ReviewMedia, ReviewTargetReference } from '../review/contract.js';
import { resolveStripAddress, type StripAddress, type StripModel } from '../strip-model.js';
import { browserIcon } from './icon.js';
import { asUiButton } from './ui.js';

export interface MediaOwner {
  readonly element: HTMLElement;
  readonly target: ReviewTargetReference;
  readonly label: string;
}

function clock(time: number): string {
  const ms = Math.round(time * 1000);
  return (
    [Math.floor(ms / 60_000), Math.floor(ms / 1000) % 60]
      .map((n) => String(n).padStart(2, '0'))
      .join(':') +
    '.' +
    String(ms % 1000).padStart(3, '0')
  );
}

function mediaTitle(owner: MediaOwner, strings: PackageStrings): string {
  const { target, element } = owner;
  if (target.kind === 'markdown:paragraph')
    return strings.edition.image(element.querySelector('img')?.alt ?? '');
  const title = element
    .querySelector(':scope > .semantic-title, :scope > figcaption')
    ?.textContent?.trim();
  return title || target.region || element.dataset.id || owner.label;
}

export function mediaLabel(owner: MediaOwner, media: ReviewMedia, strings: PackageStrings): string {
  const context = owner.element.closest<HTMLElement>(
    '[data-semantic="slide"], [data-semantic="section"], [data-semantic="composition"]',
  );
  const scope =
    context?.querySelector(':scope > h2, :scope > .semantic-title')?.textContent?.trim() ||
    context?.id ||
    context?.dataset.compositionId;
  const name = [scope, mediaTitle(owner, strings)].filter(Boolean).join(' · ');
  if ('image' in media) return name;
  if ('scene' in media)
    return [
      name,
      media.side === 'previous' ? strings.compareBefore : strings.compareAfter,
      media.scene + ' #' + media.frame,
      clock(media.time),
      media.id && `${media.kind}/${media.id}`,
      media.object,
    ]
      .filter(Boolean)
      .join(' · ');
  return [name, 'object' in media && media.object !== name && media.object, clock(media.time)]
    .filter(Boolean)
    .join(' · ');
}

function compositionTime(element: HTMLElement, time?: number): number | undefined {
  const scene = element.closest('[data-composition]');
  const detail = { time };
  const event = new CustomEvent('agentic-report:review-state', { cancelable: true, detail });
  if (scene?.dispatchEvent(event) === false) return detail.time;
  return;
}

function pause(video: HTMLVideoElement): void {
  video.dispatchEvent(new Event('agentic-report:review-pause'));
  video.pause();
}

export function restoreReviewMedia(element: HTMLElement, media: ReviewMedia): boolean {
  if ('image' in media) return Boolean(element.querySelector('img'));
  if ('scene' in media) {
    element.dispatchEvent(new CustomEvent('strip-seek', { detail: media }));
    return true;
  }
  if ('object' in media) return compositionTime(element, media.time) !== undefined;
  const video = element.querySelector('video');
  if (!video || media.time > video.duration || video.error) return false;
  pause(video);
  if (video.readyState === 0 && video.preload === 'none') video.preload = 'metadata';
  video.currentTime = media.time;
  return true;
}

/** A control outside the playback surface, never a time-coded overlay. */
export function installMediaDiscussion(
  owner: MediaOwner,
  model: StripModel | undefined,
  strings: PackageStrings,
  signal: AbortSignal,
  open: (media: ReviewMedia, button: HTMLButtonElement) => void,
): void {
  const { target, element } = owner;
  const video = target.kind === 'directive:video' ? element.querySelector('video') : undefined;
  const image =
    target.kind === 'markdown:paragraph' && target.mediaSource && element.querySelector('img')
      ? target.mediaSource
      : undefined;
  const kind = model
    ? 'strip'
    : video
      ? 'video'
      : image
        ? 'image'
        : target.region
          ? 'object'
          : undefined;
  if (!kind) return;
  const button = asUiButton(document.createElement('button'), 'quiet', 'sm');
  button.type = 'button';
  button.dataset.reviewMedia = kind;
  button.append(browserIcon(COMMENT_ICON), document.createTextNode(strings.itemComment));
  button.setAttribute('aria-label', strings.openDiscussion(mediaTitle(owner, strings)));
  let sample: StripAddress | undefined;
  if (model) {
    const sync = () => {
      const raw = element.dataset.stripAddress;
      const match = raw
        ? resolveStripAddress(model, JSON.parse(raw) as StripAddress, true)
        : undefined;
      sample = match?.status === 'matched' ? match.address : undefined;
      button.disabled = sample === undefined;
      button.setAttribute(
        'aria-label',
        strings.openDiscussion(
          sample ? mediaLabel(owner, sample, strings) : mediaTitle(owner, strings),
        ),
      );
    };
    element.addEventListener('strip-change', sync, { signal });
    sync();
  }
  button.addEventListener(
    'click',
    () => {
      if (sample) {
        const player = element.querySelector('video');
        if (player) pause(player);
        open(sample, button);
      } else if (video) {
        pause(video);
        open({ time: video.currentTime }, button);
      } else if (image) open({ image }, button);
      else if (target.region) {
        const time = compositionTime(element);
        if (time !== undefined) open({ object: target.region, time }, button);
      }
    },
    { signal },
  );
  element.append(button);
  signal.addEventListener('abort', () => button.remove(), { once: true });
}
