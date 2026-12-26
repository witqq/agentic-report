/*! agentic-report script: strip */
import { ARROW_LEFT_ICON, ARROW_RIGHT_ICON } from '../../iconography.js';
import { packageStrings, type PackageStrings } from '../../localization.js';
import { resolvePackageLocale } from '../../localization/locale.js';
import { openButton, openFigureViewer } from '../figure-viewer.js';
import {
  defaultStripCue,
  resolveStripAddress,
  stripAddress,
  stripAtTime,
  type StripAddress,
  type StripCue,
  type StripFrame,
  type StripModel,
  type StripTrack,
} from '../../strip-model.js';
import { contentElements, type Cleanup, provideFeature } from '../features.js';
import { browserIcon } from '../icon.js';
import { asUi, asUiButton } from '../ui.js';

const labels = {
  en: {
    current: 'Current',
    previous: 'Previous',
    pick: 'Select version',
    back: 'Previous sample',
    next: 'Next sample',
    sample: 'Sample',
    resume: 'Return to samples',
    frame: 'Frame only',
    cue: 'Event',
    object: 'Object',
    none: 'Whole image',
    film: 'Film',
    scene: 'Scene',
    clip: 'Clip',
    estimated: 'Estimated times',
    seconds: 's',
    ambiguous: 'More than one match',
    missing: 'No match',
    outside: 'No sample at this video time',
    choose: 'Choose an event',
    mismatch: 'Video sync is off. The durations differ.',
    unavailable: 'Video sync is unavailable.',
    unpaired: 'Video paused. No matching current sample.',
  },
  ru: {
    current: 'Текущая',
    previous: 'Предыдущая',
    pick: 'Выбрать версию',
    back: 'Предыдущий снимок',
    next: 'Следующий снимок',
    sample: 'Снимок',
    resume: 'К снимкам',
    frame: 'Только кадр',
    cue: 'Событие',
    object: 'Объект',
    none: 'Весь кадр',
    film: 'Фильм',
    scene: 'Сцена',
    clip: 'Клип',
    estimated: 'Время ориентировочное',
    seconds: 'с',
    ambiguous: 'Несколько совпадений',
    missing: 'Нет совпадения',
    outside: 'На этой секунде видео нет снимка',
    choose: 'Выберите событие',
    mismatch: 'Синхронизация отключена. Длительность видео и ленты различается.',
    unavailable: 'Синхронизация с видео недоступна.',
    unpaired: 'Видео на паузе. В текущей версии нет парного снимка.',
  },
};
type Labels = typeof labels.en;
type Side = StripAddress['side'];
type Issue = 'ambiguous' | 'missing' | 'outside';
type Select = (
  side: Side,
  frame: StripFrame,
  cue: StripCue | 'ambiguous' | undefined,
  object?: string,
) => void;

function describe(frame: StripFrame, track: StripTrack, words: Labels): string {
  const sec = (time: number) => Number(time.toFixed(3)) + '\u00a0' + words.seconds;
  return [
    frame.scene + ' #' + frame.frame,
    track.timebase === 'film' && words.film + '\u00a0' + sec(frame.time),
    words.scene + '\u00a0' + sec(frame.at),
    frame.source !== undefined && words.clip + '\u00a0' + sec(frame.source),
    track.estimated && words.estimated,
  ]
    .filter(Boolean)
    .join(' · ');
}

function field(title: string) {
  const group = asUi(document.createElement('label'), 'ui-field-group');
  const label = asUi(document.createElement('span'), 'ui-label');
  label.textContent = title;
  const select = asUi(document.createElement('select'), 'ui-field');
  group.append(label, select);
  return { group, select };
}

function arrow(label: string, icon: Parameters<typeof browserIcon>[0]) {
  const button = asUiButton(document.createElement('button'), 'secondary', 'sm', true);
  button.type = 'button';
  button.title = label;
  button.setAttribute('aria-label', label);
  button.append(browserIcon(icon));
  return button;
}

function panel(
  figure: HTMLElement,
  side: Side,
  track: StripTrack,
  words: Labels,
  strings: PackageStrings,
  select: Select,
) {
  const root = figure.querySelector<HTMLElement>(':scope > [data-strip-side="' + side + '"]');
  if (!root) throw new Error('Missing strip images.');
  const images = root.querySelectorAll<HTMLImageElement>('img[data-strip-frame]');
  const header = document.createElement('div');
  header.className = 'strip-header';
  const pick = asUiButton(document.createElement('button'), 'secondary', 'sm');
  pick.type = 'button';
  pick.dataset.stripPick = '';
  pick.textContent = words[side];
  const single = !figure.querySelector('[data-strip-side="previous"]');
  pick.title = single ? words.resume : words.pick;
  pick.setAttribute('aria-label', single ? words.resume : words.pick + ' · ' + words[side]);
  if (single) pick.textContent = words.resume;
  const counter = asUi(document.createElement('span'), 'ui-meta');
  const expand = openButton(words[side], strings);
  expand.addEventListener('click', () => {
    if (!image) return;
    figure.querySelector('video')?.pause();
    openFigureViewer([image], image.alt, expand, strings);
  });
  header.append(pick, counter, expand);
  root.prepend(header);

  const toolbar = document.createElement('div');
  toolbar.className = 'strip-controls';
  const info = asUi(document.createElement('div'), 'ui-meta');
  info.dataset.stripInfo = '';
  info.setAttribute('role', 'status');
  const nav = document.createElement('div');
  nav.className = 'strip-nav';
  const back = arrow(words.back, ARROW_LEFT_ICON);
  back.dataset.stripBack = '';
  const next = arrow(words.next, ARROW_RIGHT_ICON);
  next.dataset.stripNext = '';
  const range = asUi(document.createElement('input'), 'ui-range');
  range.type = 'range';
  range.min = '0';
  range.max = String(track.frames.length - 1);
  range.step = '1';
  range.value = '0';
  range.disabled = track.frames.length === 1;
  range.dataset.stripRange = '';
  range.setAttribute('aria-label', words.sample + ' · ' + words[side]);
  nav.append(back, range, next);
  nav.hidden = range.disabled;
  const fields = document.createElement('div');
  fields.className = 'strip-fields';
  const cue = field(words.cue);
  cue.select.dataset.stripCue = '';
  const object = field(words.object);
  object.select.dataset.stripObject = '';
  fields.append(cue.group, object.group);
  toolbar.append(info, nav, fields);
  root.append(toolbar);

  let image: HTMLImageElement | undefined;
  const move = (index: number) => {
    const frame = track.frames[index];
    if (frame) select(side, frame, defaultStripCue(track, frame));
  };
  const change = () => {
    const frame = track.frames[range.valueAsNumber];
    const value = cue.select.value;
    if (frame)
      select(
        side,
        frame,
        value === '?' ? 'ambiguous' : value === '' ? undefined : track.cues[Number(value)],
        object.select.value || undefined,
      );
  };
  pick.addEventListener('click', () => (image ? change() : move(range.valueAsNumber)));
  back.addEventListener('click', () => move(range.valueAsNumber - 1));
  next.addEventListener('click', () => move(range.valueAsNumber + 1));
  range.addEventListener('input', () => move(range.valueAsNumber));
  cue.select.addEventListener('change', change);
  object.select.addEventListener('change', change);

  return {
    show(
      active: boolean,
      frame: StripFrame | undefined,
      chosen: StripCue | 'ambiguous' | undefined,
      name?: string,
      issue?: Issue,
    ) {
      const focused = document.activeElement;
      const index = frame ? track.frames.indexOf(frame) : -1;
      image?.removeAttribute('data-strip-selected');
      image = images[index];
      expand.hidden = !image;
      image?.setAttribute('data-strip-selected', '');
      pick.hidden = single && !!frame;
      if (!single) pick.setAttribute('aria-pressed', String(active));
      root.dataset.stripState = issue ?? 'matched';
      fields.hidden = !frame;
      nav.hidden = (!frame && !single) || range.disabled;
      counter.textContent = frame ? index + 1 + ' / ' + track.frames.length : '';
      const clock = frame ? describe(frame, track, words) : '';
      info.textContent = [clock, issue && (chosen === 'ambiguous' ? words.choose : words[issue])]
        .filter(Boolean)
        .join(' · ');
      if (!frame) {
        range.setAttribute('aria-valuetext', info.textContent);
        return;
      }
      range.value = String(index);
      range.setAttribute('aria-valuetext', counter.textContent + ' · ' + clock);
      back.disabled = index === 0;
      next.disabled = index === track.frames.length - 1;
      if ((focused === back && back.disabled) || (focused === next && next.disabled))
        range.focus({ preventScroll: true });
      cue.select.replaceChildren(new Option(words.frame, ''));
      if (chosen === 'ambiguous') cue.select.add(new Option(words.choose, '?'));
      for (const i of frame.active) {
        const item = track.cues[i];
        if (item?.scene === frame.scene)
          cue.select.add(new Option(item.kind + ' · ' + item.id, String(i)));
      }
      cue.select.value =
        chosen === 'ambiguous' ? '?' : chosen ? String(track.cues.indexOf(chosen)) : '';
      cue.group.hidden = cue.select.length === 1;
      object.select.replaceChildren(new Option(words.none, ''));
      for (const id of new Set(frame.objects)) object.select.add(new Option(id, id));
      object.select.value = name ?? '';
      object.group.hidden = object.select.length === 1;
      fields.hidden = cue.group.hidden && object.group.hidden;
    },
    destroy() {
      image?.removeAttribute('data-strip-selected');
      header.remove();
      toolbar.remove();
      delete root.dataset.stripState;
    },
  };
}

/** No global player state. The native video can keep playing beyond a sampled window. */
function connectVideo(
  figure: HTMLElement,
  track: StripTrack,
  words: Labels,
  follow: (sample: StripFrame | Issue) => void,
) {
  const player = figure.querySelector('video');
  if (!player || track.timebase !== 'film' || track.estimated) return;
  const message = asUi(document.createElement('div'), 'ui-label');
  message.dataset.stripVideo = '';
  message.setAttribute('role', 'status');
  player.closest('figure')?.before(message);
  const abort = new AbortController();
  const options = { signal: abort.signal };
  let ready = false;
  let requested: StripFrame | undefined;
  let last: StripFrame | Issue | undefined;
  let pausedAt: number | undefined;
  const seek = () => {
    if (!ready) return;
    player.pause();
    if (requested && requested.time < player.duration) {
      message.textContent = '';
      last = requested;
      pausedAt = undefined;
      player.currentTime = requested.time;
    } else {
      last = undefined;
      pausedAt = player.currentTime;
      message.textContent = words.unpaired;
    }
  };
  const checkDuration = () => {
    ready =
      Number.isFinite(player.duration) && Math.abs(player.duration - track.total) <= 1 / track.fps;
    if (!ready) message.textContent = words.mismatch;
  };
  const sync = () => {
    if (!ready) return;
    // A requested seek also fires timeupdate and seeked. Keep the selected side, cue and object.
    if (pausedAt !== undefined && player.paused && player.currentTime === pausedAt) return;
    if (requested && pausedAt === undefined && Math.abs(player.currentTime - requested.time) < 1e-6)
      return;
    requested = undefined;
    pausedAt = undefined;
    message.textContent = '';
    const sample = stripAtTime(track, player.currentTime);
    if (sample === last) return;
    last = sample;
    follow(sample);
  };
  player.addEventListener(
    'loadedmetadata',
    () => {
      checkDuration();
      seek();
    },
    options,
  );
  player.addEventListener(
    'error',
    () => {
      ready = false;
      message.textContent = words.unavailable;
    },
    options,
  );
  for (const event of ['seeked', 'timeupdate', 'play'])
    player.addEventListener(event, sync, options);
  if (player.error) message.textContent = words.unavailable;
  else if (player.readyState >= 1) checkDuration();
  else if (player.preload === 'none') player.preload = 'metadata';
  return {
    show(frame: StripFrame | undefined) {
      requested = frame;
      seek();
    },
    destroy() {
      abort.abort();
      player.pause();
      message.remove();
    },
  };
}

function install(figure: HTMLElement, words: Labels, strings: PackageStrings): Cleanup {
  const model = JSON.parse(figure.dataset.strip ?? '{}') as StripModel;
  const choose: Select = (side, frame, cue, object) => render(side, frame, cue, object, true);
  const current = panel(figure, 'current', model.current, words, strings, choose);
  const previous =
    model.previous && panel(figure, 'previous', model.previous, words, strings, choose);
  const views = { current, previous };
  const publish = (address?: StripAddress) => {
    const value = JSON.stringify(address);
    if (value === figure.dataset.stripAddress) return;
    if (address) figure.dataset.stripAddress = value;
    else delete figure.dataset.stripAddress;
    figure.dispatchEvent(new CustomEvent('strip-change', { bubbles: true, detail: address }));
  };
  const video = connectVideo(figure, model.current, words, (sample) => {
    if (typeof sample === 'string') {
      current.show(false, undefined, undefined, undefined, sample);
      previous?.show(false, undefined, undefined, undefined, sample);
      publish();
    } else render('current', sample, defaultStripCue(model.current, sample), undefined, false);
  });

  function locate(address: StripAddress) {
    const track = model[address.side];
    const frame = track?.frames.find((f) => f.scene === address.scene && f.frame === address.frame);
    const cue = track?.cues.find(
      (c) => c.scene === address.scene && c.kind === address.kind && c.id === address.id,
    );
    return { frame, cue };
  }
  function render(
    side: Side,
    frame: StripFrame,
    cue: StripCue | 'ambiguous' | undefined,
    object: string | undefined,
    seek: boolean,
  ) {
    const selection =
      cue === 'ambiguous'
        ? ({ status: 'ambiguous' } as const)
        : resolveStripAddress(model, stripAddress(frame, side, cue, object), true);
    const address = selection.status === 'matched' ? selection.address : undefined;
    views[side]?.show(
      true,
      frame,
      cue,
      object,
      selection.status === 'matched' ? undefined : selection.status,
    );
    const other = side === 'current' ? 'previous' : 'current';
    let paired: StripFrame | undefined;
    if (views[other]) {
      const match = address
        ? resolveStripAddress(model, { ...address, side: other }, false)
        : selection;
      if (match.status === 'matched') {
        const target = locate(match.address);
        paired = target.frame;
        views[other].show(false, paired, target.cue, match.address.object);
      } else views[other].show(false, undefined, undefined, undefined, match.status);
    }
    if (seek) video?.show(side === 'current' ? frame : paired);
    publish(address);
  }
  const restore = (address: StripAddress) => {
    const match = resolveStripAddress(model, address, true);
    if (match.status !== 'matched') return;
    const { frame, cue } = locate(match.address);
    if (frame) choose(address.side, frame, cue, address.object);
  };
  const onSeek = (event: Event) => {
    if (event instanceof CustomEvent && event.detail) restore(event.detail as StripAddress);
  };
  figure.addEventListener('strip-seek', onSeek);
  const first = model.current.frames[0];
  if (figure.dataset.stripAddress) restore(JSON.parse(figure.dataset.stripAddress) as StripAddress);
  else if (first) choose('current', first, defaultStripCue(model.current, first));
  return () => {
    figure.removeEventListener('strip-seek', onSeek);
    video?.destroy();
    current.destroy();
    previous?.destroy();
  };
}

provideFeature('strip', (scope) => {
  const locale = resolvePackageLocale(
    scope.closest<HTMLElement>('[data-localized-page-variant]')?.dataset.pagePackageLocale ??
      document.documentElement.dataset.packageLocale,
  );
  const cleanups = contentElements(scope, 'figure.semantic-strip[data-strip]').map((figure) =>
    install(figure, labels[locale], packageStrings(locale)),
  );
  return () => {
    for (const cleanup of cleanups) cleanup();
  };
});
