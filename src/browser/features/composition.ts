/*! agentic-report script: composition */
import {
  compositionFrame,
  compositionCueFrom,
  compositionTime,
  compositionReference,
  compositionLineLabel,
  expressionOffset,
  type CompositionContent,
  type CompositionCue,
} from '../../composition.js';
import { connectionRoute, placeLabel, type SceneRect } from '../../composition-route.js';
import { pageClock } from '../clock.js';
import { hydrateSharedImages } from '../shared-media.js';
import { feature, provideFeature, type Cleanup } from '../features.js';
import { timed, whenVisible } from '../technique-timing.js';
import { asUiButton } from '../ui.js';
import type { PackageStrings } from '../../localization.js';

export interface ReportCompositionControl {
  bind(resolve: (anchor: string) => number, id?: string, whole?: boolean): void;
  anchors(id?: string): string[];
}
declare global {
  interface Window {
    __reportComposition?: ReportCompositionControl;
  }
}
const clock = pageClock();
const SVG = 'http://www.w3.org/2000/svg';
interface MountedBody {
  body: HTMLElement;
  destroy?: Cleanup;
}
// Locale parking keeps the actual authored stage. Retain its reader-owned DOM instances too.
const sceneBodies = new WeakMap<HTMLElement, Map<string, Map<string, MountedBody>>>();
function svg<K extends keyof SVGElementTagNameMap>(
  name: K,
  attributes: Record<string, string>,
): SVGElementTagNameMap[K] {
  const element = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
  return element;
}
function required<T>(value: T | null | undefined): T {
  if (value === undefined || value === null) throw new Error('Incomplete compiled composition.');
  return value;
}
function cuesOf(scope: HTMLElement): CompositionCue[] {
  return [...scope.querySelectorAll<HTMLElement>(':scope > [data-semantic="cue"]')].map((n) =>
    compositionCueFrom(n.dataset),
  );
}
// Mark individual text fragments so syntax spans and the copied source stay intact.
function highlightExpression(line: HTMLElement, cue?: CompositionCue): void {
  const expression = cue?.expression;
  const offset = expression
    ? expressionOffset(line.textContent ?? '', expression, cue?.column)
    : -1;
  const key = offset < 0 ? undefined : JSON.stringify([offset, expression]);
  if (line.dataset.expressionRange === key) return;
  for (const mark of line.querySelectorAll('mark[data-code-expression]')) {
    const parent = mark.parentNode;
    mark.replaceWith(...mark.childNodes);
    parent?.normalize();
  }
  delete line.dataset.expressionRange;
  if (key === undefined || expression === undefined) return;
  line.dataset.expressionRange = key;
  const walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
  const fragments: Text[] = [];
  while (walker.nextNode()) fragments.push(walker.currentNode as Text);
  let position = 0;
  for (const fragment of fragments) {
    const start = Math.max(0, offset - position);
    const end = Math.min(fragment.length, offset + expression.length - position);
    position += fragment.length;
    if (start >= end) continue;
    const range = document.createRange();
    range.setStart(fragment, start);
    range.setEnd(fragment, end);
    const mark = document.createElement('mark');
    mark.dataset.codeExpression = '';

    range.surroundContents(mark);
  }
}
function scopedClone(fragment: DocumentFragment, prefix?: string): DocumentFragment {
  const clone = fragment.cloneNode(true) as DocumentFragment;
  hydrateSharedImages(clone);
  if (prefix === undefined) return clone;
  const ids = new Map([...clone.querySelectorAll('[id]')].map((n) => [n.id, `${prefix}-${n.id}`]));
  for (const node of clone.querySelectorAll('*')) {
    node.removeAttribute('data-review-target');
    for (const attribute of [...node.attributes]) {
      const value =
        attribute.name === 'id'
          ? (ids.get(attribute.value) ?? attribute.value)
          : ['for', 'data-modal-open'].includes(attribute.name)
            ? (ids.get(attribute.value) ?? attribute.value)
            : ['aria-labelledby', 'aria-describedby', 'aria-controls', 'headers'].includes(
                  attribute.name,
                )
              ? attribute.value
                  .split(/\s+/u)
                  .map((id) => ids.get(id) ?? id)
                  .join(' ')
              : compositionReference(attribute.value, ids);
      node.setAttribute(attribute.name, value);
    }
  }
  return clone;
}
function installComposition(
  page: HTMLElement,
  still: MediaQueryList,
  strings: PackageStrings,
): Cleanup {
  const printing = window.matchMedia('print');
  const scenes = [
    ...page.querySelectorAll<HTMLElement>('[data-semantic="composition"][data-composition]'),
  ];
  if (scenes.length === 0) return () => undefined;
  const controllers = scenes.map((scene) => {
    const stage = required(scene.querySelector<HTMLElement>('[data-composition-stage]'));
    const objects = new Map(
      [
        ...stage.querySelectorAll<HTMLElement>(
          '[data-composition-object], [data-composition-slot]',
        ),
      ].map((n) => [required(n.dataset.compositionObject ?? n.dataset.compositionSlot), n]),
    );
    const originals = new Map(
      [...objects].map(([id, node]) => [
        id,
        required(
          node.querySelector<HTMLTemplateElement>(':scope > template[data-composition-original]'),
        ).content,
      ]),
    );
    const cues = cuesOf(scene);
    const noteRails = new Map<string, { rail: HTMLElement; originals: Node[]; width: number }>(
      [...objects].flatMap(([id, node]) => {
        const rail = node.querySelector<HTMLElement>(':scope > [data-composition-annotations]');
        return rail === null
          ? []
          : ([
              [
                id,
                { rail, originals: [...rail.children].map((n) => n.cloneNode(true)), width: -1 },
              ],
            ] as const);
      }),
    );
    const noteKeys = new Map<string, string>();

    const keys = new Map<string, string>();
    let bodies = sceneBodies.get(stage);
    if (bodies === undefined) {
      bodies = new Map();
      sceneBodies.set(stage, bodies);
    }
    const retainedBodies = bodies;
    const overlay = svg('svg', { class: 'composition-connections', 'aria-hidden': 'true' });
    stage.append(overlay);
    let resolve: (anchor: string) => number = compositionTime;
    let origin = 0;
    const content = (value: CompositionContent, owner: string): DocumentFragment => {
      if ('source' in value)
        return scopedClone(
          required(originals.get(value.source)),
          owner === value.source
            ? undefined
            : `composition-${scene.dataset.compositionId}-${owner}`,
        );
      const fragment = document.createDocumentFragment();
      if ('text' in value) {
        const p = document.createElement('p');
        p.textContent = value.text;
        fragment.append(p);
      }
      return fragment;
    };
    const reserveGutters = (): void => {
      const probe = svg('text', {});
      overlay.append(probe);
      for (const cue of cues) {
        if (cue.action !== 'connect' || !cue.value || cue.to === undefined) continue;
        const from = required(objects.get(cue.target)),
          to = required(objects.get(cue.to));
        const container = from.parentElement === to.parentElement ? from.parentElement : stage;
        if (
          container === null ||
          getComputedStyle(container).gridTemplateColumns.split(' ').length < 2
        )
          continue;
        probe.textContent = cue.value;
        const gap = Math.min(probe.getComputedTextLength() + 20, container.clientWidth / 4);
        container.style.columnGap = `${Math.max(Number.parseFloat(getComputedStyle(container).columnGap) || 0, gap)}px`;
      }
      probe.remove();
    };
    const reservedWidths = new Map<string, number>();
    const reserveSlots = (): void => {
      for (const [id, node] of objects) {
        if (node.dataset.compositionSlot === undefined) continue;
        const body = required(
          node.querySelector<HTMLElement>(':scope > [data-composition-content]'),
        );
        if (reservedWidths.get(id) === body.clientWidth) continue;
        reservedWidths.set(id, body.clientWidth);
        const candidates: CompositionContent[] = [{ source: id }];
        for (const cue of cues) {
          const at = resolve(cue.at) + cue.duration;
          const candidate = compositionFrame([...objects.keys()], cues, at, resolve).objects.get(
            id,
          )?.content;
          if (candidate !== undefined) candidates.push(candidate);
        }
        const measure = document.createElement('div');
        measure.className = 'composition-content composition-slot-measure';
        measure.style.width = `${body.clientWidth}px`;
        node.append(measure);
        let height = 0;
        for (const value of candidates) {
          measure.replaceChildren(content(value, `measure-${id}`));
          height = Math.max(height, measure.offsetHeight);
        }
        measure.remove();
        body.style.minHeight = `${height}px`;
      }
    };
    const reserveNotes = (): void => {
      for (const record of noteRails.values()) {
        const { rail, originals, width } = record;
        if (width === rail.clientWidth) continue;
        record.width = rail.clientWidth;
        const measure = document.createElement('div');
        measure.className = 'composition-note-measure';
        measure.style.width = `${rail.clientWidth}px`;
        rail.append(measure);
        let height = 0;
        for (const original of originals) {
          measure.replaceChildren(original.cloneNode(true));
          height = Math.max(height, measure.offsetHeight);
        }
        measure.remove();
        rail.style.minHeight = `${height}px`;
      }
    };
    const rectOf = (element: Element) => {
      const box = element.getBoundingClientRect(),
        parent = stage.getBoundingClientRect();
      // SVG and absolute travel positions use stage CSS pixels. Ancestor fitting
      // transforms change viewport rectangles, so convert both axes back once.
      const sx = parent.width / Math.max(1, stage.offsetWidth);
      const sy = parent.height / Math.max(1, stage.offsetHeight);
      return {
        x: (box.left - parent.left) / sx,
        y: (box.top - parent.top) / sy,
        w: box.width / sx,
        h: box.height / sy,
      };
    };
    const rect = (id: string) => rectOf(required(objects.get(id)));
    let paused: number | undefined;
    let displayed = 0;
    const render = (time: number): void => {
      const staticFrame = still.matches || printing.matches;
      stage.style.transform = '';
      stage.style.paddingBottom = '';
      stage.style.columnGap = '';
      for (const group of stage.querySelectorAll<HTMLElement>('.scene-group-objects'))
        group.style.columnGap = '';
      reserveGutters();
      reserveSlots();
      reserveNotes();
      displayed =
        printing.matches || (still.matches && paused === undefined)
          ? Number.POSITIVE_INFINITY
          : (paused ?? time);
      const frame = compositionFrame([...objects.keys()], cues, displayed, resolve);
      const hasFocus = [...frame.objects.values()].some((o) => o.focus);
      for (const [id, state] of frame.objects) {
        const node = required(objects.get(id));
        const key = JSON.stringify(state.content);
        if (keys.get(id) !== key) {
          let cached = retainedBodies.get(id);
          if (cached === undefined) {
            cached = new Map();
            retainedBodies.set(id, cached);
          }
          let entry = cached.get(key);
          const previous = required(node.querySelector(':scope > [data-composition-content]'));
          if (entry === undefined) {
            const body = document.createElement('div');
            body.className = 'composition-content';
            body.dataset.compositionContent = '';
            body.dataset.contentScope = `composition-${scene.dataset.compositionId}-${id}-${cached.size}`;
            body.append(content(state.content, id));
            previous.replaceWith(body);
            entry = { body };
            cached.set(key, entry);
          } else previous.replaceWith(entry.body);
          entry.destroy ??= feature('content')?.(entry.body) ?? (() => undefined);
          keys.set(id, key);
        }
        node.style.opacity = String(
          state.visible
            ? (!staticFrame &&
              frame.dim &&
              hasFocus &&
              !state.focus &&
              node.dataset.compositionSlot === undefined
                ? 0.55
                : 1) * state.entrance
            : 0,
        );
        node.style.transform = staticFrame ? '' : `translateY(${(1 - state.entrance) * 16}px)`;
        node.toggleAttribute('data-composition-focus', state.focusAmount > 0);
        node.style.setProperty('--composition-focus', String(state.focusAmount));
        if (state.focusAmount > 0) node.dataset.compositionEmphasis = state.emphasis ?? 'outline';
        else delete node.dataset.compositionEmphasis;
        node.toggleAttribute('data-composition-hidden', !state.visible);
        node.inert = !state.visible || (!staticFrame && state.entrance === 0);
        if (node.inert) node.setAttribute('aria-hidden', 'true');
        else node.removeAttribute('aria-hidden');
        node.toggleAttribute('data-composition-empty', 'empty' in state.content);
        const lines = new Set<number>();
        for (const part of (state.lines ?? frame.annotations.get(id)?.lines ?? '').split(',')) {
          if (part.trim() === '') continue;
          const [from, to] = part.split('-').map(Number);
          if (from !== undefined) for (let i = from; i <= (to ?? from); i++) lines.add(i);
        }
        if (state.expressionCue) {
          const code = node.querySelector('pre > code');
          if (code && !code.children.length) {
            const rows = (code.textContent ?? '').split('\n');
            code.replaceChildren();
            rows.forEach((value, index) => {
              if (index) code.append('\n');
              const row = document.createElement('span');
              row.className = 'line';
              row.textContent = value;
              code.append(row);
            });
          }
        }
        for (const [i, line] of [...node.querySelectorAll<HTMLElement>('pre .line')].entries()) {
          line.toggleAttribute('data-composition-line', lines.has(i + 1));
          highlightExpression(line, lines.has(i + 1) ? state.expressionCue : undefined);
          line.style.opacity =
            !staticFrame && frame.dim && lines.size > 0 && !lines.has(i + 1) ? '0.35' : '';
        }
      }
      for (const [id, { rail, originals }] of noteRails) {
        if (staticFrame) {
          if (noteKeys.get(id) !== 'static')
            rail.replaceChildren(...originals.map((n) => n.cloneNode(true)));
          rail.style.opacity = '';
          rail.style.transform = '';
          noteKeys.set(id, 'static');
          continue;
        }
        const annotation = frame.annotations.get(id);
        const key =
          annotation === undefined
            ? ''
            : JSON.stringify([annotation.text, annotation.lines, annotation.to]);
        if (noteKeys.get(id) !== key) {
          rail.replaceChildren();
          if (annotation !== undefined) {
            const note = document.createElement('div');
            note.className = 'composition-annotation';
            if (annotation.lines !== undefined) {
              const label = document.createElement('div');
              label.className = 'composition-annotation-label';
              label.textContent = compositionLineLabel(
                annotation.lines,
                Number(objects.get(id)?.dataset.lineStart ?? 1),
              );
              note.append(label);
            }
            const text = document.createElement('p');
            text.textContent = annotation.text;
            note.append(text);
            if (annotation.to !== undefined) {
              const peer = required(objects.get(annotation.to));
              const link = document.createElement('a');
              link.href = `#${peer.id}`;
              link.textContent = `→ ${peer.querySelector(':scope > .semantic-title')?.textContent ?? annotation.to}`;
              note.append(link);
            }
            rail.append(note);
          }
          noteKeys.set(id, key);
        }
        rail.style.opacity = String(annotation?.progress ?? 0);
        rail.style.transform = `translateY(${(1 - (annotation?.progress ?? 1)) * 6}px)`;
      }
      overlay.replaceChildren();
      overlay.setAttribute('viewBox', `0 0 ${stage.clientWidth} ${stage.clientHeight}`);
      const columns = getComputedStyle(stage).gridTemplateColumns.split(' ').length;
      if (columns > 1 && frame.connections.some((edge) => edge.label)) {
        const probe = svg('text', {});
        overlay.append(probe);
        let gap = Number.parseFloat(getComputedStyle(stage).columnGap);
        for (const edge of frame.connections) {
          probe.textContent = edge.label ?? '';
          gap = Math.max(
            gap,
            Math.min(probe.getComputedTextLength() + 16, stage.clientWidth / (columns * 2)),
          );
        }
        probe.remove();
        stage.style.columnGap = `${gap}px`;
      }
      const branch = (from: string, to: string) =>
        ['decision', 'before-after'].includes(scene.dataset.composition ?? '') &&
        scene.dataset.layout === 'auto' &&
        columns > 1 &&
        objects.get(from)?.dataset.role === 'source' &&
        objects.get(to)?.dataset.role === 'result';
      const headings = [...stage.querySelectorAll('.semantic-scene-group > .semantic-title')].map(
        rectOf,
      );
      const visibleRects = [...objects.keys()]
        .filter((id) => frame.objects.get(id)?.visible)
        .map(rect)
        .concat(headings);
      const unrouted: { from: string; to: string; reason: string }[] = [];
      const routes = frame.connections.flatMap((edge) => {
        if (!frame.objects.get(edge.from)?.visible || !frame.objects.get(edge.to)?.visible)
          return [];
        const a = rect(edge.from),
          b = rect(edge.to);
        const blockers = [...objects.keys()]
          .filter(
            (id) =>
              !id.includes(':') &&
              id !== edge.from &&
              id !== edge.to &&
              frame.objects.get(id)?.visible,
          )
          .map(rect);
        const d = connectionRoute(a, b, blockers.concat(headings), branch(edge.from, edge.to));
        if (!d) {
          unrouted.push({ from: edge.from, to: edge.to, reason: 'no-clear-path' });
          return [];
        }
        const path = svg('path', {
          d,
          pathLength: '1',
          'stroke-dasharray': '1',
          'stroke-dashoffset': String(1 - edge.progress),
        });
        if (edge.relation !== undefined) path.dataset.compositionRelation = edge.relation;
        path.dataset.from = edge.from;
        path.dataset.to = edge.to;
        if (edge.progress >= 1) path.dataset.compositionComplete = '';
        overlay.append(path);
        const length = path.getTotalLength();
        return [{ edge, a, b, path, length }];
      });
      if (unrouted.length) stage.dataset.unrouted = JSON.stringify(unrouted);
      else delete stage.dataset.unrouted;
      const labels: SceneRect[] = [];
      const arrowLength = 9;
      const blockers = [
        ...visibleRects,
        ...routes.map(({ path, length }) => {
          const end = path.getPointAtLength(length);
          return {
            x: end.x - arrowLength,
            y: end.y - arrowLength,
            w: 2 * arrowLength,
            h: 2 * arrowLength,
          };
        }),
      ];
      for (const { edge, a, b, path, length } of routes) {
        const tip = path.getPointAtLength(length * edge.progress);
        const before = path.getPointAtLength(Math.max(0, length * edge.progress - 2));
        const angle = Math.atan2(tip.y - before.y, tip.x - before.x);
        const backX = tip.x - Math.cos(angle) * arrowLength,
          backY = tip.y - Math.sin(angle) * arrowLength;
        overlay.append(
          svg('polygon', {
            points: `${tip.x},${tip.y} ${backX - Math.sin(angle) * 4},${backY + Math.cos(angle) * 4} ${backX + Math.sin(angle) * 4},${backY - Math.cos(angle) * 4}`,
            opacity: String(Math.min(1, edge.progress * 8)),
          }),
        );
        if (edge.label) {
          const text = svg('text', { 'text-anchor': 'middle' });
          text.dataset.from = edge.from;
          text.dataset.to = edge.to;
          text.textContent = edge.label;
          overlay.append(text);
          let placed = false;
          const horizontalGap = Math.max(b.x - a.x - a.w, a.x - b.x - b.w);
          const widths = [Math.max(1, stage.clientWidth - 16)];
          if (horizontalGap > 12) widths.push(horizontalGap - 12);
          for (const width of widths) {
            const lines: string[] = [];
            let line = '';
            for (const word of edge.label.split(/\s+/u)) {
              const candidate = line ? `${line} ${word}` : word;
              text.textContent = candidate;
              if (line && text.getComputedTextLength() > width) {
                lines.push(line);
                line = word;
              } else line = candidate;
            }
            lines.push(line);
            const fullWidth = Math.max(1, stage.clientWidth - 16);
            const wrapped = lines.flatMap((value) => {
              text.textContent = value;
              if (text.getComputedTextLength() <= fullWidth) return [value];
              const rows: string[] = [];
              let row = '';
              for (const letter of value) {
                text.textContent = row + letter;
                if (row && text.getComputedTextLength() > fullWidth) {
                  rows.push(row);
                  row = '';
                }
                row += letter;
              }
              return [...rows, row];
            });
            text.replaceChildren(
              ...wrapped.map((value, i) => {
                const span = svg('tspan', { x: '0', dy: i === 0 ? '0' : '1.2em' });
                span.textContent = value;
                return span;
              }),
            );
            const metrics = text.getBBox();
            const label = placeLabel(
              (f) => path.getPointAtLength(length * f),
              metrics,
              { width: stage.clientWidth, height: stage.clientHeight },
              [...blockers, ...labels],
              edge.placement,
            );
            if (!label) continue;
            text.setAttribute(
              'transform',
              `translate(${label.x - metrics.x},${label.y - metrics.y})`,
            );
            labels.push(label.bounds);
            placed = true;
            break;
          }
          if (!placed) {
            // Reserve real stage space instead of letting successive labels climb
            // into the title. A routed leader keeps the label attached to its edge.
            const metrics = text.getBBox();
            const y =
              Math.max(...visibleRects.map((r) => r.y + r.h), ...labels.map((r) => r.y + r.h)) + 12;
            const x = (stage.clientWidth - metrics.width) / 2;
            const bounds = { x, y, w: metrics.width, h: metrics.height };
            const extra = y + metrics.height + 8 - stage.clientHeight;
            stage.style.paddingBottom = `${Number.parseFloat(getComputedStyle(stage).paddingBottom) + Math.max(0, extra)}px`;
            text.setAttribute('transform', `translate(${x - metrics.x},${y - metrics.y})`);
            const midpoint = path.getPointAtLength(
              length * (edge.placement === 'end' ? 0.85 : edge.placement === 'start' ? 0.15 : 0.5),
            );
            let leader = connectionRoute(
              bounds,
              { x: midpoint.x, y: midpoint.y, w: 0, h: 0 },
              visibleRects,
            );
            if (!leader) {
              // Two simple routes meet in a free gutter when a full-width code
              // row needs more bends than the main connector router.
              for (const obstacle of visibleRects) {
                for (const y of [obstacle.y - 12, obstacle.y + obstacle.h + 12]) {
                  const via = { x: midpoint.x, y, w: 0, h: 0 };
                  const first = connectionRoute(bounds, via, visibleRects);
                  const second = connectionRoute(
                    via,
                    { x: midpoint.x, y: midpoint.y, w: 0, h: 0 },
                    visibleRects,
                  );
                  if (first && second) {
                    leader = `${first} ${second}`;
                    break;
                  }
                }
                if (leader) break;
              }
            }
            if (leader)
              overlay.insertBefore(
                svg('path', { d: leader, 'stroke-dasharray': '3 4', opacity: '0.45' }),
                text,
              );
            labels.push(bounds);
          }
          // The plate uses the same measured text geometry as collision placement.
          const glyphs = text.getBBox();
          overlay.insertBefore(
            svg('rect', {
              x: String(glyphs.x - 3),
              y: String(glyphs.y - 2),
              width: String(glyphs.width + 6),
              height: String(glyphs.height + 4),
              rx: '4',
              transform: text.getAttribute('transform') ?? '',
              class: 'composition-edge-label',
            }),
            text,
          );
        }
      }
      overlay.setAttribute('viewBox', `0 0 ${stage.clientWidth} ${stage.clientHeight}`);
      if (!staticFrame || (!printing.matches && paused !== undefined))
        for (const trace of frame.traces) {
          const from = rect(trace.from),
            to = rect(trace.to);
          const blockers = [...objects.keys()]
            .filter(
              (id) =>
                !id.includes(':') &&
                id !== trace.from &&
                id !== trace.to &&
                frame.objects.get(id)?.visible,
            )
            .map(rect);
          const route = connectionRoute(
            from,
            to,
            blockers.concat(headings),
            branch(trace.from, trace.to),
          );
          if (!route) continue;
          const trajectory = svg('path', { d: route });
          const length = trajectory.getTotalLength();
          // Reserve the end of the cue for the hand-off at the actual receiving port.
          const p = Math.min(1, trace.progress / 0.82);
          const arrival = Math.max(0, (trace.progress - 0.82) / 0.18);
          const opacity = Math.min(1, p * 10, 1 - arrival);
          if (arrival > 0) {
            const port = trajectory.getPointAtLength(length);
            overlay.append(
              svg('circle', {
                cx: String(port.x),
                cy: String(port.y),
                r: String(4 + 8 * arrival),
                opacity: String(1 - arrival),
                class: 'composition-trace-arrival',
              }),
            );
          }
          if (trace.effect === 'beam') {
            const points = Array.from({ length: 16 }, (_, i) =>
              trajectory.getPointAtLength(
                length * (Math.max(0, p - 0.18) + ((p - Math.max(0, p - 0.18)) * i) / 15),
              ),
            );
            overlay.append(
              svg('path', {
                d: points
                  .map((point, i) => `${i === 0 ? 'M' : 'L'}${point.x},${point.y}`)
                  .join(' '),
                class: 'composition-trace',
                opacity: String(opacity),
              }),
            );
          }
          for (let i = 0; i < (trace.effect === 'packet' ? 3 : 1); i++) {
            const at = p - i * 0.04;
            if (at < 0) continue;
            const point = trajectory.getPointAtLength(length * at);
            overlay.append(
              svg('circle', {
                cx: String(point.x),
                cy: String(point.y),
                r: String(trace.effect === 'pulse' ? 5 + 3 * Math.sin(Math.PI * p) : 4 - i * 0.6),
                class: 'composition-trace-dot',
                'data-trace-from': trace.from,
                'data-trace-to': trace.to,
                opacity: String(opacity * (1 - i * 0.2)),
              }),
            );
          }
        }
      for (const previous of stage.querySelectorAll(':scope > .composition-travel'))
        previous.remove();
      for (const travel of frame.travels) {
        const a = rect(travel.from),
          b = rect(travel.to);
        const node = document.createElement('div');
        node.className = 'composition-travel';
        node.setAttribute('aria-hidden', 'true');
        node.inert = true;
        node.append(content(travel.content, `travel-${travel.from}-${travel.to}`));
        const q = travel.progress;
        const blockers = [...objects.keys()]
          .filter(
            (id) =>
              id !== travel.from &&
              id !== travel.to &&
              id !== travel.from.split(':')[0] &&
              id !== travel.to.split(':')[0] &&
              !id.includes(':') &&
              frame.objects.get(id)?.visible,
          )
          .map(rect);
        const route = connectionRoute(a, b, blockers, branch(travel.from, travel.to));
        const trajectory = svg('path', {
          d: route
            ? route.replace(/^M/, `M${a.x + a.w / 2},${a.y + a.h / 2} L`) +
              ` L${b.x + b.w / 2},${b.y + b.h / 2}`
            : `M${a.x + a.w / 2},${a.y + a.h / 2} L${b.x + b.w / 2},${b.y + b.h / 2}`,
        });
        node.style.width = `${Math.min(280, a.w, b.w)}px`;
        node.style.opacity = String(Math.sin(Math.PI * q));
        stage.append(node);
        const position = trajectory.getPointAtLength(trajectory.getTotalLength() * q);
        node.style.left = `${position.x - node.offsetWidth / 2}px`;
        node.style.top = `${position.y - node.offsetHeight / 2}px`;
      }
      if (!staticFrame && frame.camera && stage.clientWidth && stage.clientHeight) {
        const { target, progress } = frame.camera;
        const box = rect(target);
        // Keep the entire moving grid in its own space. Work in stage pixels so scrolling
        // or fitting a parent for recording cannot move the camera relative to the scene.
        const { clientWidth: width, clientHeight: height } = stage;
        const style = getComputedStyle(stage);
        const horizontal = Number.parseFloat(style.marginLeft);
        const vertical = Number.parseFloat(style.marginTop);
        // Expansion consumes at most half of each margin. The rest is available for panning.
        const zoom = Math.min(0.08, horizontal / width, vertical / height);
        const pan = (size: number, margin: number, centre: number) => {
          const limit = Math.min(size * 0.04, margin - (size * zoom) / 2);
          const desired = (size / 2 - centre) * (1 + zoom);
          return Math.max(-limit, Math.min(limit, desired)) * progress;
        };
        const dx = pan(width, horizontal, box.x + box.w / 2);
        const dy = pan(height, vertical, box.y + box.h / 2);
        stage.style.transform = `translate(${dx}px,${dy}px) scale(${1 + zoom * progress})`;
      }
    };
    const total = () =>
      Math.max(
        0,
        ...cues.map((c) =>
          Math.max(resolve(c.at) + c.duration, c.until === undefined ? 0 : resolve(c.until)),
        ),
      );
    // The same frame model also supports deliberate reading. Paused positions are scene-local.
    const controls = document.createElement('div');
    controls.className = 'composition-controls';
    const words = strings.compositionSteps;
    const button = (label: string, glyph: string) => {
      const el = asUiButton(document.createElement('button'), 'secondary', 'sm');
      el.type = 'button';
      el.setAttribute('aria-label', label);
      el.title = label;
      el.textContent = glyph;
      controls.append(el);
      return el;
    };
    const previous = button(words.previous, '←');
    const counter = document.createElement('output');
    controls.append(counter);
    const next = button(words.next, '→');
    const play = button(words.replay, words.replay);
    // Sample a trace while it is visible. At the end it has left the stage.
    const groups = new Map<number, number>();
    const signals = new Set<number>();
    for (const cue of cues) {
      const start = compositionTime(cue.at);
      if (cue.action === 'trace') signals.add(start + cue.duration / 2);
      else groups.set(start, Math.max(groups.get(start) ?? 0, start + cue.duration));
      if (cue.until !== undefined) {
        const end = compositionTime(cue.until);
        if (!groups.has(end)) groups.set(end, end);
      }
    }
    if (!groups.has(0)) groups.set(0, 0);
    const stops = [...new Set([...groups.values(), ...signals, total()])].sort((a, b) => a - b);
    const local =
      clock.mode === 'real' &&
      (stops.length > 1 || total() > 5) &&
      (total() > 5 || cues.some((c) => c.action !== 'connect'));
    if (local) stage.before(controls);
    let position = 0;
    let step = 0;
    const update = (t: number) => {
      if (!local) return;
      const time = paused ?? (still.matches ? Infinity : t);
      position = time;
      const after = stops.findIndex((s) => s > time);
      step = after < 0 ? stops.length - 1 : Math.max(0, after - 1);
      const label = strings.sceneStep(step + 1, stops.length);
      if (counter.textContent !== label) counter.textContent = label;
      previous.setAttribute('aria-disabled', String(step === 0));
      next.setAttribute('aria-disabled', String(step === stops.length - 1));
      play.hidden = still.matches;
      const action =
        time >= total() ? words.replay : paused === undefined ? words.pause : words.resume;
      if (play.textContent !== action) {
        play.setAttribute('aria-label', action);
        play.title = action;
        play.textContent = action;
      }
    };
    const runner = timed((now) => {
      const t = (now - origin) / 1000;
      render(t);
      update(t);
      return paused === undefined && !still.matches && t < total();
    });
    const select = (at: number | undefined) => {
      if (at === undefined) return;
      paused = at;
      runner.start();
    };
    // A discussion follows this scene's local clock, including deliberate step
    // changes. Do not seek other compositions or override a recording clock.
    const review = (event: Event) => {
      if (
        !(event instanceof CustomEvent) ||
        clock.mode === 'external' ||
        resolve !== compositionTime
      )
        return;
      const address = event.detail as { time?: number };
      const capture = address.time === undefined;
      const at = address.time ?? Math.min(displayed, total());
      if (!Number.isFinite(at) || at < 0 || at > total()) return;
      if (!capture || clock.mode === 'real') select(at);
      address.time = at;
      event.preventDefault();
    };
    scene.addEventListener('agentic-report:review-state', review);
    previous.onclick = () => select(stops[step - 1]);
    next.onclick = () => select(stops[step + 1]);
    play.onclick = () => {
      if (paused === undefined && position < total()) paused = position;
      else {
        origin = clock.now() - (position >= total() ? 0 : position * 1000);
        paused = undefined;
      }
      runner.start();
    };
    const visible = whenVisible(scene, () => {
      origin = clock.mode === 'real' ? clock.now() : 0;
      runner.start();
    });
    const resize = () => render((clock.now() - origin) / 1000);
    window.addEventListener('resize', resize);
    const fontsChanged = () => {
      reservedWidths.clear();
      for (const record of noteRails.values()) record.width = -1;
      resize();
    };
    document.fonts.addEventListener('loadingdone', fontsChanged);
    const reduced = () => runner.start();
    still.addEventListener('change', reduced);
    printing.addEventListener('change', reduced);
    render(clock.mode === 'real' ? Number.POSITIVE_INFINITY : 0);
    update(Infinity);
    return {
      id: required(scene.dataset.compositionId),
      cues,
      bind(next: (anchor: string) => number) {
        controls.remove();
        paused = undefined;
        resolve = next;
        reservedWidths.clear();
        origin = 0;
        runner.start();
      },
      destroy() {
        delete scene.dataset.compositionFilming;
        scene.removeEventListener('agentic-report:review-state', review);
        controls.remove();
        paused = undefined;
        render(Number.POSITIVE_INFINITY);
        visible();
        runner.stop();
        window.removeEventListener('resize', resize);
        document.fonts.removeEventListener('loadingdone', fontsChanged);
        still.removeEventListener('change', reduced);
        printing.removeEventListener('change', reduced);
        overlay.remove();
        stage.style.transform = '';
        for (const cached of retainedBodies.values())
          for (const entry of cached.values()) {
            entry.destroy?.();
            delete entry.destroy;
          }
        stage.style.paddingBottom = '';
        stage.style.columnGap = '';
        for (const group of stage.querySelectorAll<HTMLElement>('.scene-group-objects'))
          group.style.columnGap = '';
        for (const { rail, originals } of noteRails.values()) {
          rail.replaceChildren(...originals.map((n) => n.cloneNode(true)));
          rail.style.minHeight = '';
          rail.style.opacity = '';
          rail.style.transform = '';
        }
        for (const n of objects.values()) {
          n.style.opacity = '';
          n.style.transform = '';
          n.removeAttribute('data-composition-hidden');
          n.inert = false;
          n.removeAttribute('aria-hidden');
          n.removeAttribute('data-composition-focus');
          n.removeAttribute('data-composition-emphasis');
          n.style.removeProperty('--composition-focus');
        }
      },
    };
  });
  const selectedControllers = (id?: string) => {
    const selected = id === undefined ? controllers : controllers.filter((c) => c.id === id);
    if (selected.length === 0) throw new Error(`Unknown report composition: ${id}`);
    return selected;
  };
  const control: ReportCompositionControl = {
    bind(resolve, id, whole) {
      const selected = selectedControllers(id);
      // Filming the whole stage excludes reading controls, even after a cue mounts new content.
      for (const scene of scenes) {
        scene.toggleAttribute(
          'data-composition-filming',
          clock.mode === 'external' &&
            whole === true &&
            id !== undefined &&
            scene.dataset.compositionId === id,
        );
      }
      for (const controller of selected) controller.bind(resolve);
    },
    anchors: (id) =>
      selectedControllers(id).flatMap((c) =>
        c.cues.flatMap((cue) => (cue.until === undefined ? [cue.at] : [cue.at, cue.until])),
      ),
  };
  window.__reportComposition = control;
  return () => {
    for (const c of controllers) c.destroy();
    if (window.__reportComposition === control) delete window.__reportComposition;
  };
}
provideFeature('composition', installComposition);
