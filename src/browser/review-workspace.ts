import { COMMENT_ICON, PENCIL_ICON } from '../iconography.js';
import { asUi, asUiButton } from './ui.js';
import {
  MAX_REVIEW_FILE_BYTES,
  MAX_REVIEW_TEXT_LENGTH,
  MULTILINGUAL_REVIEW_CONTRACT_VERSION,
  REVIEW_CONTRACT_VERSION,
  ReviewContractError,
  constrainReviewText,
  parseReviewArtifact,
  parseReviewTargetManifest,
  serializeReviewArtifact,
  reviewSubjectKey,
  type ReviewArtifact,
  type ReviewMedia,
  type ReviewMessage,
  type ReviewSelectionAnchor,
  type ReviewTargetManifest,
  type ReviewTargetReference,
  type ReviewThread,
  type ReviewThreadSegment,
} from '../review/contract.js';
import {
  bindReviewArtifact,
  equivalentTarget,
  resolvedSubject,
  type ResolvedReviewThread,
} from '../review/binding.js';
import { installMediaDiscussion, mediaLabel, restoreReviewMedia } from './review-media.js';
import { packageStrings } from '../localization.js';
import { pageClock } from './clock.js';
import { browserIcon } from './icon.js';
import { textWithoutEditionLayer } from './edition-text.js';
import { openAround } from './reading-position.js';
import {
  observeSurfaceResize,
  overlayLayer,
  placeSurface,
  visualViewportBounds,
  type ViewportBounds,
} from './overlay-position.js';

const mobileReview = window.matchMedia('(max-width: 56.99rem)');
const OPEN_HIGHLIGHT = 'agentic-review-open';
const RESOLVED_HIGHLIGHT = 'agentic-review-resolved';

class ReaderImportError extends Error {}

interface Elements {
  dialog: HTMLDialogElement;
  toggle: HTMLButtonElement;
  toggleLabel: HTMLElement;
  toggleCount: HTMLElement;
  close: HTMLButtonElement;
  drawerError: HTMLElement;
  summary: HTMLOutputElement;
  selectionAction: HTMLButtonElement;
  selectionActionLabel: HTMLElement;
  currentSection: HTMLElement;
  currentList: HTMLOListElement;
  popover: HTMLElement;
  popoverClose: HTMLButtonElement;
  popoverError: HTMLElement;
  editorTitle: HTMLElement;
  label: HTMLElement;
  messages: HTMLOListElement;
  empty: HTMLElement;
  message: HTMLTextAreaElement;
  add: HTMLButtonElement;
  addLabel: HTMLElement;
  cancel: HTMLButtonElement;
  resolve: HTMLButtonElement;
  resolveLabel: HTMLElement;
  priorSection: HTMLElement;
  priorList: HTMLOListElement;
  importInput: HTMLInputElement;
  exportButton: HTMLButtonElement;
}

interface TargetDom {
  readonly target: ReviewTargetReference;
  readonly element: HTMLElement;
  readonly label: string;
}

interface ReviewSubject {
  readonly target: ReviewTargetReference;
  readonly label: string;
  readonly selection?: ReviewSelectionAnchor;
  readonly media?: ReviewMedia;
  readonly priorId?: string;
}

interface RenderedSelection {
  readonly thread: ReviewThread;
  readonly segment: ReviewThreadSegment;
  readonly subject: ReviewSubject;
  readonly range: Range;
}

interface AnchoredAction {
  readonly subject: ReviewSubject;
  readonly range: Range;
  readonly kind: 'create' | 'thread';
}

type HighlightRegistry = {
  delete(name: string): boolean;
  set(name: string, highlight: unknown): void;
};

type HighlightConstructor = new (...ranges: AbstractRange[]) => unknown;

export interface ReviewWorkspaceController {
  readonly snapshot: () => ReviewArtifact;
  readonly destroy: () => void;
}

export function installReviewWorkspace(
  root: HTMLElement = document.body,
  initial?: ReviewArtifact,
): ReviewWorkspaceController | undefined {
  const strings = packageStrings(root.dataset.pagePackageLocale);
  const template = root.querySelector<HTMLTemplateElement>('template[data-review-manifest]');
  const toggle = root.querySelector<HTMLButtonElement>('[data-review-toggle]');
  if (!template || !toggle) return;
  try {
    const manifest = parseReviewTargetManifest(
      JSON.parse(template.content.textContent ?? '') as unknown,
    );
    const elements = collect(toggle, root);
    const targets = collectTargets(manifest, root, strings);
    if (!elements || !targets) throw new Error('Review workspace markup is incomplete.');
    return createController(manifest, targets, elements, readPrior(root), root, strings, initial);
  } catch {
    toggle.disabled = true;
    toggle.dataset.reviewUnavailable = '';
    const label = toggle.querySelector<HTMLElement>('[data-review-toggle-label]');
    if (label) label.textContent = strings.reviewUnavailable;
    return undefined;
  }
}

function createController(
  manifest: ReviewTargetManifest,
  targets: ReadonlyMap<string, TargetDom>,
  el: Elements,
  prior: ReviewArtifact | undefined,
  root: HTMLElement,
  strings: ReturnType<typeof packageStrings>,
  initial: ReviewArtifact | undefined,
): ReviewWorkspaceController {
  const locale = root.dataset.localizedPageVariant === 'ru' ? 'ru' : 'en';
  const multilingual = root.dataset.pageMultilingual === 'true';
  let artifact = currentArtifact(initial ?? prior, manifest.reportRevision, locale, multilingual);
  const abort = new AbortController();
  let history = bindReviewArtifact(artifact, manifest).threads;
  let priorSubjects = indexPrior(history);
  const unbound = new Set(
    history
      .filter((entry) =>
        entry.segments.some(
          (part) =>
            part.segment.reportRevision === manifest.reportRevision &&
            part.segment.media &&
            !part.currentMedia,
        ),
      )
      .map((entry) => entry.thread.id),
  );
  let selected: ReviewSubject | undefined;
  let pendingAction: AnchoredAction | undefined;
  let pressedAction: AnchoredAction | undefined;
  let editing: string | undefined;
  let drawerOpener: HTMLElement = el.toggle;
  let restoreDrawerFocus = true;
  let popoverOpener: HTMLElement | undefined;
  let popoverAnchor: Range | DOMRect | undefined;
  let renderedSelections: readonly RenderedSelection[] = [];
  let repositionFrame: number | undefined;
  const markers = new Map<string, HTMLButtonElement>();
  const layerOf = (subject: ReviewSubject) => {
    const owner = targets.get(subject.target.id)?.element;
    return (owner && overlayLayer(owner)) ?? root;
  };
  const placeInLayer = (surface: HTMLElement, subject: ReviewSubject) => {
    const layer = layerOf(subject);
    if (surface.parentElement !== layer) layer.append(surface);
  };
  const isMarker = (node: Node) =>
    node instanceof Element && node.closest('[data-review-highlight-marker]') !== null;
  const stopPopoverResize = observeSurfaceResize(el.popover, scheduleReposition);
  // A slide can become inert without a scroll or resize. Portalled text
  // actually moves between parents, invalidating its live selection ranges.
  const layers = new MutationObserver((changes) => {
    if (!renderedSelections.length && el.popover.hidden && !pendingAction) return;
    if (
      changes.some(
        ({ target }) => target instanceof Element && target.matches('[data-popover-trigger]'),
      )
    )
      renderHighlights();
    if (!el.popover.hidden && selected) {
      const owner = targets.get(selected.target.id)?.element;
      if (owner?.closest('[inert], [hidden], dialog:not([open])')) closePopover(false);
      else placeInLayer(el.popover, selected);
    }
    scheduleReposition();
  });
  layers.observe(root, {
    subtree: true,
    attributeFilter: [
      'data-deck-covering',
      'inert',
      'open',
      'aria-expanded',
      'aria-checked',
      'aria-selected',
    ],
  });

  limit(el.message, abort.signal);
  for (const owner of targets.values()) {
    installMediaDiscussion(
      owner,
      manifest.strips?.[owner.target.id],
      strings,
      abort.signal,
      (media, button) => {
        closeDrawer(false);
        select({ target: owner.target, media, label: mediaLabel(owner, media, strings) });
        openPopover(button.getBoundingClientRect(), button);
      },
    );
  }
  el.toggle.addEventListener(
    'click',
    () => (el.dialog.open ? closeDrawer() : openDrawer(el.toggle)),
    { signal: abort.signal },
  );
  el.close.addEventListener('click', () => closeDrawer(), { signal: abort.signal });
  el.dialog.addEventListener(
    'close',
    () => {
      syncToggle();
      if (restoreDrawerFocus) drawerOpener.focus({ preventScroll: true });
      restoreDrawerFocus = true;
    },
    { signal: abort.signal },
  );
  el.dialog.addEventListener(
    'click',
    (event) => {
      if (event.target === el.dialog && mobileReview.matches) closeDrawer();
    },
    { signal: abort.signal },
  );
  document.addEventListener('selectionchange', () => updateSelectionAction(false), {
    signal: abort.signal,
  });
  document.addEventListener(
    'pointerup',
    (event) => {
      const pressed = pressedAction;
      if (pressed)
        window.setTimeout(() => {
          if (pressedAction === pressed) pressedAction = undefined;
        }, 0);
      queueMicrotask(() => {
        if (updateSelectionAction(false)) return;
        updateHighlightAction(event.clientX, event.clientY);
      });
    },
    { signal: abort.signal },
  );
  document.addEventListener(
    'pointermove',
    (event) => {
      if (window.getSelection()?.isCollapsed === false || !el.popover.hidden) return;
      const node = event.target;
      if (!(node instanceof Node)) return;
      if (el.selectionAction.contains(node) || isMarker(node)) return;
      updateHighlightAction(event.clientX, event.clientY);
    },
    { signal: abort.signal },
  );
  document.addEventListener(
    'pointerdown',
    (event) => {
      const node = event.target;
      if (!(node instanceof Node)) return;
      if (!el.selectionAction.contains(node)) pressedAction = undefined;
      if (el.popover.hidden || el.popover.contains(node)) return;
      if (el.selectionAction.contains(node) || isMarker(node)) return;
      closePopover(false);
    },
    { signal: abort.signal },
  );
  document.addEventListener(
    'keyup',
    (event) => {
      if (event.key === 'Shift') updateSelectionAction(true);
    },
    { signal: abort.signal },
  );
  // Dismiss the editor before its surrounding dialog or presentation.
  document.addEventListener(
    'keydown',
    (event) => {
      if (event.key !== 'Escape' || el.popover.hidden) return;
      event.preventDefault();
      event.stopPropagation();
      closePopover(true);
    },
    { capture: true, signal: abort.signal },
  );
  window.addEventListener('resize', scheduleReposition, { signal: abort.signal });
  window.visualViewport?.addEventListener('resize', scheduleReposition, { signal: abort.signal });
  window.visualViewport?.addEventListener('scroll', scheduleReposition, { signal: abort.signal });
  window.addEventListener('scroll', scheduleReposition, {
    capture: true,
    signal: abort.signal,
  });
  el.selectionAction.addEventListener(
    'pointerdown',
    (event) => {
      pressedAction = pendingAction;
      event.preventDefault();
    },
    { signal: abort.signal },
  );
  el.selectionAction.addEventListener(
    'pointercancel',
    () => {
      pressedAction = undefined;
    },
    { signal: abort.signal },
  );
  el.selectionAction.addEventListener('click', openPendingAction, { signal: abort.signal });
  mobileReview.addEventListener(
    'change',
    () => {
      if (!el.dialog.open) return;
      el.dialog.close();
      queueMicrotask(() => openDrawer(drawerOpener));
    },
    { signal: abort.signal },
  );
  el.currentList.addEventListener(
    'click',
    (event) => {
      const node = event.target;
      if (!(node instanceof Element)) return;
      const button = node.closest<HTMLButtonElement>('[data-review-thread-open]');
      const thread = artifact.threads.find((item) => item.id === button?.dataset.reviewThreadOpen);
      const segment = thread === undefined ? undefined : currentSegment(thread);
      if (!button || !segment) return;
      const subject = subjectForSegment(segment, targets, strings);
      const owner = targets.get(subject.target.id)?.element;
      const fallbackAnchor = button.getBoundingClientRect();
      closeDrawer(false);
      if (owner !== undefined) {
        openAround(owner, 'review');
        if (subject.media && !restoreReviewMedia(owner, subject.media)) {
          openDrawer(el.toggle);
          showDrawerError(strings.reviewBinding('missing'));
          return;
        }
      }
      owner?.scrollIntoView({ behavior: 'instant', block: 'center' });
      // Opening a contextual panel can move its text and collapse an earlier DOM range.
      const range =
        segment.selection === undefined ? undefined : reconstructRange(segment.selection, targets);
      const anchor = range ?? owner?.getBoundingClientRect() ?? fallbackAnchor;
      if (owner?.closest('[data-popover-portal]')) event.stopPropagation();
      select(subject);
      openPopover(anchor, el.toggle);
    },
    { signal: abort.signal },
  );
  el.priorList.addEventListener(
    'click',
    (event) => {
      const node = event.target;
      if (!(node instanceof Element)) return;
      const button = node.closest<HTMLButtonElement>('[data-review-prior-open]');
      const entry = history.find((item) => item.thread.id === button?.dataset.reviewPriorOpen);
      const subject = entry && mappedSubject(entry);
      const target = subject && targets.get(subject.target.id);
      if (!button || !subject || !target) return;
      closeDrawer(false);
      openAround(target.element, 'review');
      if (subject.media && !restoreReviewMedia(target.element, subject.media)) {
        openDrawer(el.toggle);
        showDrawerError(strings.reviewBinding('missing'));
        return;
      }
      target.element.scrollIntoView({ behavior: 'instant', block: 'center' });
      if (target.element.closest('[data-popover-portal]')) event.stopPropagation();
      select(subject);
      openPopover(target.element.getBoundingClientRect(), el.toggle);
    },
    { signal: abort.signal },
  );
  el.add.addEventListener('click', saveMessage, { signal: abort.signal });
  el.cancel.addEventListener('click', clearEditor, { signal: abort.signal });
  el.messages.addEventListener(
    'click',
    (event) => {
      const node = event.target;
      if (!(node instanceof Element)) return;
      const edit = node.closest<HTMLButtonElement>('[data-review-message-edit]');
      if (edit) editMessage(edit.dataset.reviewMessageEdit ?? '');
    },
    { signal: abort.signal },
  );
  el.resolve.addEventListener(
    'click',
    () => {
      if (selected) toggleResolved(selected);
    },
    { signal: abort.signal },
  );
  el.popoverClose.addEventListener('click', () => closePopover(true), { signal: abort.signal });
  el.importInput.addEventListener('change', () => void importReview(), { signal: abort.signal });
  el.exportButton.addEventListener('click', exportReview, { signal: abort.signal });
  render();

  function openDrawer(button: HTMLElement): void {
    drawerOpener = button;
    restoreDrawerFocus = true;
    if (!el.dialog.open) mobileReview.matches ? el.dialog.showModal() : el.dialog.show();
    syncToggle();
    el.close.focus({ preventScroll: true });
  }

  function closeDrawer(restoreFocus = true): void {
    if (!el.dialog.open) return;
    restoreDrawerFocus = restoreFocus;
    el.dialog.close();
  }

  function openPopover(anchor: Range | DOMRect, opener: HTMLElement): void {
    if (selected) placeInLayer(el.popover, selected);
    popoverAnchor = anchor;
    popoverOpener = opener;
    el.popover.hidden = false;
    hideAction();
    clearPopoverError();
    renderEditor();
    positionPopover();
    el.message.focus({ preventScroll: true });
  }

  function closePopover(restoreFocus: boolean): void {
    if (el.popover.hidden) return;
    el.popover.hidden = true;
    popoverAnchor = undefined;
    clearEditor();
    clearPopoverError();
    if (!restoreFocus) return;
    const opener = popoverOpener;
    popoverOpener = undefined;
    if (opener === el.selectionAction && updateSelectionAction(true)) return;
    const layer = selected && layerOf(selected);
    const markerId = opener?.dataset.reviewHighlightMarker;
    const control = markerId ? markers.get(markerId) : opener;
    if (
      control?.isConnected &&
      !control.hidden &&
      !control.closest('[inert]') &&
      (!layer || layer === root || layer.contains(control))
    ) {
      control.focus({ preventScroll: true });
      return;
    }
    const owner = selected && targets.get(selected.target.id)?.element;
    if (!layer || layer === root) {
      el.toggle.focus({ preventScroll: true });
      return;
    }
    const fallback =
      owner?.querySelector<HTMLElement>('[data-review-media]') ??
      layer.querySelector<HTMLElement>(':scope > [data-deck-stage], :scope > [data-modal-close]') ??
      layer;
    if (fallback === layer && !layer.hasAttribute('tabindex')) layer.tabIndex = -1;
    fallback.focus({ preventScroll: true });
  }

  function select(subject: ReviewSubject): void {
    selected = subject;
    clearEditor();
    renderEditor();
  }

  function saveMessage(): void {
    const target = selected?.target;
    const text = normalize(el.message.value);
    if (!target || !text) {
      showPopoverError(strings.enterMessage);
      return;
    }
    const existing = selected === undefined ? undefined : threadForSubject(selected);
    const current = existing === undefined ? undefined : currentSegment(existing);
    const messages = current?.messages ?? [];
    const message: ReviewMessage = editing
      ? {
          ...(messages.find((item) => item.id === editing) ?? {
            id: editing,
            author: 'user' as const,
          }),
          message: text,
        }
      : { id: nextMessageId(existing, target.id), author: 'user', message: text };
    const nextMessages = editing
      ? messages.map((item) => (item.id === editing ? message : item))
      : [...messages, message];
    const segment: ReviewThreadSegment = current
      ? { ...current, resolved: false, messages: nextMessages }
      : {
          id: nextSegmentId(existing, target.id),
          reportRevision: manifest.reportRevision,
          target,
          ...(selected?.selection === undefined ? {} : { selection: selected.selection }),
          ...(selected?.media === undefined ? {} : { media: selected.media }),
          resolved: false,
          messages: nextMessages,
        };
    const thread: ReviewThread = {
      id: existing?.id ?? nextThreadId(target.id),
      segments: current
        ? (existing?.segments.map((item) => (item.id === current.id ? segment : item)) ?? [segment])
        : [...(existing?.segments ?? []), segment],
    };
    const next = {
      ...artifact,
      threads: [...artifact.threads.filter((item) => item.id !== thread.id), thread],
    };
    try {
      artifact = parseReviewArtifact(next);
    } catch {
      showPopoverError(strings.importFailed);
      return;
    }
    clearEditor();
    clearPopoverError();
    render();
  }

  function editMessage(id: string): void {
    const thread = currentThread();
    const message =
      thread === undefined
        ? undefined
        : currentSegment(thread)?.messages.find((item) => item.id === id);
    if (!message) return;
    editing = id;
    el.message.value = message.message;
    el.addLabel.textContent = strings.saveMessage;
    el.cancel.hidden = false;
    el.message.focus();
  }

  function clearEditor(): void {
    editing = undefined;
    el.message.value = '';
    el.addLabel.textContent = strings.addMessage;
    el.cancel.hidden = true;
  }

  function toggleResolved(subject: ReviewSubject): void {
    const thread = threadForSubject(subject);
    const segment = thread === undefined ? undefined : currentSegment(thread);
    if (!thread || !segment) return;
    artifact = {
      ...artifact,
      threads: artifact.threads.map((item) =>
        item.id === thread.id
          ? {
              ...item,
              segments: item.segments.map((part) =>
                part.id === segment.id ? { ...part, resolved: !part.resolved } : part,
              ),
            }
          : item,
      ),
    };
    render();
  }

  function currentSegment(thread: ReviewThread): ReviewThreadSegment | undefined {
    if (unbound.has(thread.id)) return;
    return thread.segments.find((segment) => segment.reportRevision === manifest.reportRevision);
  }

  function currentThread(): ReviewThread | undefined {
    return selected === undefined ? undefined : threadForSubject(selected);
  }

  // A fresh selection and a list entry share the same resolved address. Index
  // only unambiguous historical subjects, independently of the rendered list.
  function indexPrior(entries: readonly ResolvedReviewThread[]): ReadonlyMap<string, string> {
    const index = new Map<string, string>();
    for (const entry of entries) {
      if (entry.segments.some((part) => part.segment.reportRevision === manifest.reportRevision))
        continue;
      const last = entry.segments.at(-1);
      const subject = last && resolvedSubject(last);
      if (subject) index.set(reviewSubjectKey(subject), entry.thread.id);
    }
    return index;
  }

  function threadForSubject(subject: ReviewSubject): ReviewThread | undefined {
    const key = reviewSubjectKey(subject);
    const id = subject.priorId ?? priorSubjects.get(key);
    if (id !== undefined) return artifact.threads.find((thread) => thread.id === id);
    return artifact.threads.find((thread) => {
      const current = currentSegment(thread);
      return current && reviewSubjectKey(current) === key;
    });
  }

  function mappedSubject(entry: ResolvedReviewThread): ReviewSubject | undefined {
    const last = entry.segments.at(-1);
    const subject = last && resolvedSubject(last);
    const owner = subject && targets.get(subject.target.id);
    if (!subject || !owner || (subject.selection && !reconstructRange(subject.selection, targets)))
      return;
    const label = subject.selection
      ? compactQuote(subject.selection.quote)
      : subject.media
        ? mediaLabel(owner, subject.media, strings)
        : owner.label;
    return { ...subject, priorId: entry.thread.id, label };
  }

  function nextMessageId(thread: ReviewThread | undefined, targetId: string): string {
    const occupied = new Set(
      thread?.segments.flatMap((segment) => segment.messages.map((message) => message.id)) ?? [],
    );
    return nextGeneratedId(`message-${targetId}`, occupied);
  }

  function nextSegmentId(thread: ReviewThread | undefined, targetId: string): string {
    return nextGeneratedId(
      `segment-${targetId}`,
      new Set(thread?.segments.map((segment) => segment.id) ?? []),
    );
  }

  function nextThreadId(targetId: string): string {
    return nextGeneratedId(
      `thread-${targetId}`,
      new Set(artifact.threads.map((thread) => thread.id)),
    );
  }

  function render(): void {
    renderEditor();
    renderCurrent();
    renderPrior();
    renderHighlights();
    const openCount = artifact.threads.filter(
      (thread) => (currentSegment(thread) ?? thread.segments.at(-1))?.resolved === false,
    ).length;
    el.summary.textContent = strings.threadsSummary(artifact.threads.length, openCount);
    el.toggleCount.hidden = artifact.threads.length === 0;
    el.toggleCount.textContent = String(openCount);
    syncToggle();
  }

  function renderEditor(): void {
    if (!selected) return;
    const thread = currentThread();
    el.editorTitle.textContent = selected.selection
      ? strings.noteForSelection
      : strings.discussionSelected;
    el.label.textContent = selected.label;
    el.messages.replaceChildren();
    el.empty.hidden = Boolean(thread);
    for (const segment of thread?.segments ?? [])
      for (const message of segment.messages) {
        const li = document.createElement('li');
        li.className = 'review-response';
        const body = document.createElement('div');
        const author = document.createElement('strong');
        author.textContent = message.author === 'agent' ? strings.agent : strings.you;
        const text = document.createElement('p');
        text.textContent = message.message;
        body.append(author, text);
        li.append(body);
        if (segment.reportRevision === manifest.reportRevision) {
          const edit = document.createElement('button');
          edit.type = 'button';
          asUiButton(edit, 'quiet', 'sm');
          edit.append(browserIcon(PENCIL_ICON), document.createTextNode(strings.edit));
          edit.dataset.reviewMessageEdit = message.id;
          li.append(edit);
        }
        el.messages.append(li);
      }
    const segment = thread === undefined ? undefined : currentSegment(thread);
    el.resolve.hidden = !segment;
    el.resolveLabel.textContent = segment?.resolved ? strings.reopenThread : strings.resolveThread;
  }

  function renderCurrent(): void {
    el.currentList.replaceChildren();
    const current = artifact.threads
      .map((thread) => ({ thread, segment: currentSegment(thread) }))
      .filter(
        (entry): entry is { thread: ReviewThread; segment: ReviewThreadSegment } =>
          entry.segment !== undefined,
      );
    el.currentSection.hidden = current.length === 0;
    for (const entry of current) {
      const subject = subjectForSegment(entry.segment, targets, strings);
      const li = document.createElement('li');
      li.className = 'review-response';
      li.dataset.reviewThreadState = entry.segment.resolved ? 'resolved' : 'open';
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.reviewThreadOpen = entry.thread.id;
      asUi(button, 'ui-row', 'sm');
      const state = entry.segment.resolved ? `○ ${strings.resolved}` : `● ${strings.unresolved}`;
      button.textContent = `${state} · ${
        subject.selection ? strings.openNote(subject.label) : strings.openDiscussion(subject.label)
      }`;
      li.append(button);
      el.currentList.append(li);
    }
  }

  function renderPrior(): void {
    el.priorList.replaceChildren();
    const orphaned = new Set(
      artifact.threads.filter((thread) => currentSegment(thread) === undefined).map((t) => t.id),
    );
    const stale = history.filter((entry) => orphaned.has(entry.thread.id));
    el.priorSection.hidden = stale.length === 0;
    for (const entry of stale) {
      const li = document.createElement('li');
      li.className = 'review-response';
      const latest = entry.thread.segments.at(-1);
      const subject = mappedSubject(entry);
      const unavailable = !subject && entry.binding !== 'ambiguous';
      const summary = `${strings.prior} · ${strings.reviewBinding(unavailable ? 'missing' : entry.binding)} · ${latest?.resolved ? strings.resolved : strings.unresolved} · ${subject?.media ? subject.label + ' · ' : ''}${entry.thread.segments
        .flatMap((part) => part.messages)
        .map((item) => `${item.author === 'agent' ? strings.agent : strings.you}: ${item.message}`)
        .join(' / ')}`;
      if (subject) {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.reviewPriorOpen = entry.thread.id;
        asUi(button, 'ui-row', 'sm');
        button.setAttribute('aria-label', strings.openDiscussion(subject.label));
        button.textContent = summary;
        li.append(button);
      } else li.textContent = summary;
      el.priorList.append(li);
    }
  }

  function renderHighlights(): void {
    renderedSelections = artifact.threads
      .map((thread) => {
        const segment = currentSegment(thread);
        const range =
          segment?.selection === undefined
            ? undefined
            : reconstructRange(segment.selection, targets);
        return segment && range
          ? { thread, segment, subject: subjectForSegment(segment, targets, strings), range }
          : undefined;
      })
      .filter((entry): entry is RenderedSelection => entry !== undefined)
      .sort(compareRenderedSelections);

    const registry = highlightRegistry();
    const HighlightValue = highlightConstructor();
    registry?.delete(OPEN_HIGHLIGHT);
    registry?.delete(RESOLVED_HIGHLIGHT);
    if (registry && HighlightValue) {
      const open = renderedSelections
        .filter((entry) => !entry.segment.resolved)
        .map((entry) => entry.range);
      const resolved = renderedSelections
        .filter((entry) => entry.segment.resolved)
        .map((entry) => entry.range);
      if (open.length) registry.set(OPEN_HIGHLIGHT, new HighlightValue(...open));
      if (resolved.length) registry.set(RESOLVED_HIGHLIGHT, new HighlightValue(...resolved));
    }

    for (const button of markers.values()) button.remove();
    markers.clear();
    for (const entry of renderedSelections) {
      const marker = document.createElement('button');
      marker.type = 'button';
      marker.className = 'review-highlight-marker';
      marker.dataset.reviewHighlightMarker = entry.thread.id;
      marker.dataset.reviewThreadState = entry.segment.resolved ? 'resolved' : 'open';
      marker.setAttribute('aria-label', strings.openNote(entry.subject.label));
      marker.append(browserIcon(COMMENT_ICON));
      marker.addEventListener('click', () => {
        select(entry.subject);
        openPopover(entry.range, marker);
      });
      markers.set(entry.thread.id, marker);
      placeInLayer(marker, entry.subject);
      positionMarker(marker, entry.range);
    }
    positionPopover();
  }

  function openPendingAction(): void {
    const pending = pressedAction ?? pendingAction;
    pressedAction = undefined;
    if (!pending) return;
    pendingAction = undefined;
    select(pending.subject);
    openPopover(pending.range, el.selectionAction);
  }

  function updateSelectionAction(focus: boolean): boolean {
    if (document.activeElement === el.selectionAction && pendingAction) return true;
    const candidate = captureSelection(targets);
    if (!candidate) {
      if (pendingAction?.kind === 'create') hideAction();
      return false;
    }
    const kind = threadForSubject(candidate.subject) === undefined ? 'create' : 'thread';
    pendingAction = { ...candidate, kind };
    el.selectionAction.dataset.reviewActionKind = kind;
    const discussion = candidate.subject.selection === undefined;
    el.selectionActionLabel.textContent = discussion
      ? strings.openDiscussion(candidate.subject.label)
      : kind === 'create'
        ? strings.createNote
        : strings.viewThread;
    el.selectionAction.title = el.selectionActionLabel.textContent;
    if (discussion)
      el.selectionAction.setAttribute(
        'aria-label',
        strings.openDiscussion(candidate.subject.label),
      );
    else if (kind === 'thread')
      el.selectionAction.setAttribute('aria-label', strings.openNote(candidate.subject.label));
    else el.selectionAction.removeAttribute('aria-label');
    positionAction(pendingAction);
    if (focus) el.selectionAction.focus({ preventScroll: true });
    return true;
  }

  function updateHighlightAction(x: number, y: number): void {
    if (!window.getSelection()?.isCollapsed) return;
    const entry = renderedSelections.find((candidate) =>
      rangeContainsViewportPoint(candidate.range, x, y),
    );
    if (!entry) {
      if (pendingAction?.kind === 'thread') hideAction();
      return;
    }
    pendingAction = {
      subject: entry.subject,
      range: entry.range,
      kind: 'thread',
    };
    el.selectionAction.dataset.reviewActionKind = 'thread';
    el.selectionActionLabel.textContent = strings.viewThread;
    el.selectionAction.title = strings.viewThread;
    el.selectionAction.setAttribute('aria-label', strings.openNote(entry.subject.label));
    positionAction(pendingAction);
  }

  function positionAction(action: AnchoredAction): void {
    const viewport = visualViewportBounds();
    const anchor = visibleRangeAnchorRect(action.range, viewport);
    const gutter = 8;
    const gap = 8;
    if (anchor === undefined) {
      hideAction();
      return;
    }
    placeInLayer(el.selectionAction, action.subject);
    el.selectionAction.style.maxWidth = `${Math.max(0, viewport.right - viewport.left - gutter * 2)}px`;
    el.selectionAction.hidden = false;
    const width = el.selectionAction.offsetWidth;
    const height = el.selectionAction.offsetHeight;
    const minimumLeft = viewport.left + gutter;
    const maximumLeft = Math.max(minimumLeft, viewport.right - width - gutter);
    const left = Math.min(
      Math.max(anchor.left + anchor.width / 2 - width / 2, minimumLeft),
      maximumLeft,
    );
    const above = anchor.top - height - gap;
    const below = anchor.bottom + gap;
    const minimumTop = viewport.top + gutter;
    const maximumTop = Math.max(minimumTop, viewport.bottom - height - gutter);
    const top =
      above >= minimumTop
        ? above
        : below <= maximumTop
          ? below
          : Math.min(Math.max(above, minimumTop), maximumTop);
    el.selectionAction.style.left = `${left}px`;
    el.selectionAction.style.top = `${top}px`;
  }

  function hideAction(): void {
    pendingAction = undefined;
    el.selectionAction.hidden = true;
    delete el.selectionAction.dataset.reviewActionKind;
    el.selectionAction.removeAttribute('aria-label');
    el.selectionAction.style.removeProperty('left');
    el.selectionAction.style.removeProperty('top');
  }

  async function importReview(): Promise<void> {
    const file = el.importInput.files?.[0];
    el.importInput.value = '';
    if (!file) return;
    try {
      if (file.size > MAX_REVIEW_FILE_BYTES)
        throw new ReaderImportError(strings.fileTooLarge(MAX_REVIEW_FILE_BYTES));
      const imported = parseReviewArtifact(JSON.parse(await file.text()) as unknown);
      if (imported.contractVersion !== artifact.contractVersion)
        throw new ReaderImportError(strings.unsupportedReview);
      // A historical import is useful on a fresh revision. It must not erase
      // local work or infer a merge between unrelated discussions.
      if (imported.report.revision !== manifest.reportRevision && artifact.threads.length)
        throw new ReaderImportError(strings.differentRevision);
      if (
        imported.contractVersion === MULTILINGUAL_REVIEW_CONTRACT_VERSION &&
        imported.report.locale !== locale
      )
        throw new ReaderImportError(strings.differentRevision);
      const candidate = parseReviewArtifact(
        currentArtifact(imported, manifest.reportRevision, locale, multilingual),
      );
      const resolved = bindReviewArtifact(candidate, manifest);
      validateTargets(candidate, manifest, targets, strings, resolved.threads);
      closePopover(false);
      selected = undefined;
      unbound.clear();
      history = resolved.threads;
      priorSubjects = indexPrior(history);
      artifact = candidate;
      clearDrawerError();
      render();
    } catch (error) {
      showDrawerError(
        error instanceof ReviewContractError && error.unsupportedVersion
          ? strings.unsupportedReview
          : error instanceof ReaderImportError
            ? error.message
            : strings.importFailed,
      );
      render();
    }
  }

  function exportReview(): void {
    const url = URL.createObjectURL(
      new Blob([serializeReviewArtifact(artifact)], { type: 'application/json;charset=utf-8' }),
    );
    const link = document.createElement('a');
    link.href = url;
    link.download = 'review.json';
    link.hidden = true;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
    clearDrawerError();
  }

  function syncToggle(): void {
    el.toggle.setAttribute('aria-expanded', String(el.dialog.open));
    el.toggleLabel.textContent = el.dialog.open ? strings.closeReview : strings.review;
    el.toggle.title = el.dialog.open ? strings.closeReview : strings.review;
  }

  function showDrawerError(message: string): void {
    el.drawerError.textContent = message;
    el.drawerError.hidden = false;
  }

  function clearDrawerError(): void {
    el.drawerError.textContent = '';
    el.drawerError.hidden = true;
  }

  function showPopoverError(message: string): void {
    el.popoverError.textContent = message;
    el.popoverError.hidden = false;
  }

  function clearPopoverError(): void {
    el.popoverError.textContent = '';
    el.popoverError.hidden = true;
  }

  function repositionOverlays(): void {
    if (pendingAction) positionAction(pendingAction);
    positionPopover();
    for (const entry of renderedSelections) {
      const marker = markers.get(entry.thread.id);
      if (!marker) continue;
      placeInLayer(marker, entry.subject);
      positionMarker(marker, entry.range);
    }
  }

  function scheduleReposition(): void {
    if (el.popover.hidden && pendingAction === undefined && renderedSelections.length === 0) return;
    if (repositionFrame !== undefined) return;
    repositionFrame = pageClock().frame(() => {
      repositionFrame = undefined;
      repositionOverlays();
    });
  }

  function positionPopover(): void {
    if (el.popover.hidden || !popoverAnchor) return;
    const rect = popoverAnchor instanceof Range ? rangeAnchorRect(popoverAnchor) : popoverAnchor;
    const viewport = visualViewportBounds();
    const gutter = 8;
    const gap = 10;
    if (mobileReview.matches) {
      el.popover.dataset.reviewPopoverPlacement = 'bottom';
      el.popover.style.width = `${Math.max(0, viewport.right - viewport.left - gutter * 2)}px`;
      el.popover.style.maxHeight = `${Math.max(0, viewport.bottom - viewport.top - gutter * 2)}px`;
      const height = el.popover.offsetHeight;
      el.popover.style.left = `${viewport.left + gutter}px`;
      el.popover.style.top = `${Math.max(viewport.top + gutter, viewport.bottom - height - gutter)}px`;
      return;
    }
    el.popover.dataset.reviewPopoverPlacement = 'inline';
    el.popover.style.removeProperty('width');
    el.popover.style.maxHeight = `${Math.max(0, viewport.bottom - viewport.top - gutter * 2)}px`;
    const width = el.popover.offsetWidth;
    const height = el.popover.offsetHeight;
    const position = placeSurface({
      anchor: rect,
      surface: { width, height },
      viewport,
      gutter,
      gap,
      preference: 'inline',
    });
    el.popover.style.left = `${position.left}px`;
    el.popover.style.top = `${position.top}px`;
  }

  return {
    snapshot: () => artifact,
    destroy: () => {
      if (el.dialog.open) el.dialog.close();
      el.popover.hidden = true;
      stopPopoverResize();
      layers.disconnect();
      abort.abort();
      if (repositionFrame !== undefined) pageClock().cancelFrame(repositionFrame);
      highlightRegistry()?.delete(OPEN_HIGHLIGHT);
      highlightRegistry()?.delete(RESOLVED_HIGHLIGHT);
      for (const button of markers.values()) button.remove();
      root.append(el.selectionAction, el.popover);
    },
  };
}

function collect(toggle: HTMLButtonElement, root: HTMLElement): Elements | undefined {
  const find = <T extends Element>(selector: string) => root.querySelector<T>(selector);
  const values = {
    dialog: find<HTMLDialogElement>('[data-review-dialog]'),
    toggle,
    toggleLabel: toggle.querySelector<HTMLElement>('[data-review-toggle-label]'),
    toggleCount: toggle.querySelector<HTMLElement>('[data-review-toggle-count]'),
    close: find<HTMLButtonElement>('[data-review-close]'),
    drawerError: find<HTMLElement>('[data-review-error]'),
    summary: find<HTMLOutputElement>('[data-review-summary]'),
    selectionAction: find<HTMLButtonElement>('[data-review-selection-action]'),
    selectionActionLabel: find<HTMLElement>('[data-review-selection-action-label]'),
    currentSection: find<HTMLElement>('[data-review-current-section]'),
    currentList: find<HTMLOListElement>('[data-review-current-list]'),
    popover: find<HTMLElement>('[data-review-popover]'),
    popoverClose: find<HTMLButtonElement>('[data-review-popover-close]'),
    popoverError: find<HTMLElement>('[data-review-popover-error]'),
    editorTitle: find<HTMLElement>('[data-review-editor-title]'),
    label: find<HTMLElement>('[data-review-target-label]'),
    messages: find<HTMLOListElement>('[data-review-thread-messages]'),
    empty: find<HTMLElement>('[data-review-thread-empty]'),
    message: find<HTMLTextAreaElement>('[data-review-message]'),
    add: find<HTMLButtonElement>('[data-review-add-message]'),
    addLabel: find<HTMLElement>('[data-review-add-message-label]'),
    cancel: find<HTMLButtonElement>('[data-review-cancel-message-edit]'),
    resolve: find<HTMLButtonElement>('[data-review-resolve-thread]'),
    resolveLabel: find<HTMLElement>('[data-review-resolve-thread-label]'),
    priorSection: find<HTMLElement>('[data-review-prior-section]'),
    priorList: find<HTMLOListElement>('[data-review-prior-list]'),
    importInput: find<HTMLInputElement>('[data-review-import]'),
    exportButton: find<HTMLButtonElement>('[data-review-export]'),
  };
  return Object.values(values).some((value) => value === null) ? undefined : (values as Elements);
}

function collectTargets(
  manifest: ReviewTargetManifest,
  root: HTMLElement,
  strings: ReturnType<typeof packageStrings>,
): ReadonlyMap<string, TargetDom> | undefined {
  const owners = [...root.querySelectorAll<HTMLElement>('[data-review-target]')];
  const map = new Map<string, TargetDom>();
  for (const target of manifest.targets) {
    const element = owners.find((candidate) => candidate.dataset.reviewTarget === target.id);
    if (!element) return;
    map.set(target.id, { target, element, label: visibleLabel(target, element, strings) });
  }
  return map;
}

function subjectForSegment(
  segment: ReviewThreadSegment,
  targets: ReadonlyMap<string, TargetDom>,
  strings: ReturnType<typeof packageStrings>,
): ReviewSubject {
  const owner = targets.get(segment.target.id);
  if (segment.media && owner)
    return {
      target: segment.target,
      media: segment.media,
      label: mediaLabel(owner, segment.media, strings),
    };
  if (segment.selection !== undefined)
    return {
      target: segment.target,
      selection: segment.selection,
      label: compactQuote(segment.selection.quote),
    };
  const element = targets.get(segment.target.id)?.element;
  return {
    target: segment.target,
    label:
      element === undefined
        ? strings.reviewTargetFallback(segment.target.kind)
        : visibleLabel(segment.target, element, strings),
  };
}

function captureSelection(targets: ReadonlyMap<string, TargetDom>):
  | {
      readonly subject: ReviewSubject;
      readonly range: Range;
    }
  | undefined {
  const selection = window.getSelection();
  if (selection?.rangeCount !== 1 || selection.isCollapsed) return;
  const range = selection.getRangeAt(0);
  if (rangeTouchesPackageControl(range)) return;
  // Удалённый текст прошлой редакции заметкой не комментируется: его нет в новой.
  if (insideEditionLayer(range.startContainer) || insideEditionLayer(range.endContainer)) return;
  const start = targetAt(range.startContainer, targets);
  const end = targetAt(range.endContainer, targets);
  const scope = '.report-content article, [data-popover-portal]';
  const article = start?.element.closest(scope);
  if (!start || !end || !article || end.element.closest(scope) !== article) return;
  const dynamicRegion = '[data-composition-object], [data-composition-slot]';
  if (
    start.element.matches(dynamicRegion) ||
    end.element.matches(dynamicRegion) ||
    range.cloneContents().querySelector(dynamicRegion) !== null
  ) {
    // The region's authored identity is stable, but its rendered value changes without a new report
    // revision. A current-frame quote/offset would fail to import on another frame of the same page.
    // Discuss one persistent region instead; a selection crossing owners has no single honest anchor.
    if (start.element !== end.element || !start.element.matches(dynamicRegion)) return;
    const label = start.element.querySelector(':scope > .semantic-title')?.textContent?.trim();
    return {
      subject: { target: start.target, label: label || start.label },
      range: range.cloneRange(),
    };
  }
  try {
    const startOffset = boundaryOffset(start.element, range.startContainer, range.startOffset);
    const endOffset = boundaryOffset(end.element, range.endContainer, range.endOffset);
    if (start.element === end.element && endOffset <= startOffset) return;
    const quote = selectedQuote(range);
    if (!quote.trim() || Array.from(quote).length > MAX_REVIEW_TEXT_LENGTH) return;
    const anchor: ReviewSelectionAnchor = {
      start: { target: start.target, offset: startOffset },
      end: { target: end.target, offset: endOffset },
      quote,
    };
    return {
      subject: { target: start.target, selection: anchor, label: compactQuote(quote) },
      range: range.cloneRange(),
    };
  } catch {
    return;
  }
}

function targetAt(node: Node, targets: ReadonlyMap<string, TargetDom>): TargetDom | undefined {
  const element = node instanceof Element ? node : node.parentElement;
  const owner = element?.closest<HTMLElement>('[data-review-target]');
  return owner === null || owner === undefined
    ? undefined
    : targets.get(owner.dataset.reviewTarget ?? '');
}

function boundaryOffset(owner: HTMLElement, node: Node, offset: number): number {
  const prefix = document.createRange();
  prefix.selectNodeContents(owner);
  prefix.setEnd(node, offset);
  return Array.from(rangeText(prefix)).length;
}

function selectedQuote(range: Range): string {
  return rangeText(range).normalize('NFC');
}

/**
 * Текст отрезка без узлов слоя изменений (`data-edition-removed`: удалённые слова, призраки, ярлыки).
 * Смещения и цитата заметки считаются по тексту новой редакции, поэтому заметка, поставленная при
 * включённом слое, восстанавливается и при выключенном, и на странице без `--since`.
 */
function rangeText(range: Range): string {
  const fragment = range.cloneContents();
  if (fragment.querySelector('[data-edition-removed]') === null) return range.toString();
  for (const layer of fragment.querySelectorAll('[data-edition-removed]')) layer.remove();
  return fragment.textContent ?? '';
}

function insideEditionLayer(node: Node): boolean {
  const element = node instanceof Element ? node : node.parentElement;
  return element?.closest('[data-edition-removed]') != null;
}

function rangeTouchesPackageControl(range: Range): boolean {
  const selector =
    'button, input, select, textarea, [role="button"], [role="textbox"], [contenteditable="true"]';
  const start =
    range.startContainer instanceof Element
      ? range.startContainer
      : range.startContainer.parentElement;
  const end =
    range.endContainer instanceof Element ? range.endContainer : range.endContainer.parentElement;
  return Boolean(
    start?.closest(selector) ||
    end?.closest(selector) ||
    range.cloneContents().querySelector(selector),
  );
}

function reconstructRange(
  anchor: ReviewSelectionAnchor,
  targets: ReadonlyMap<
    string,
    { readonly target: ReviewTargetReference; readonly element: HTMLElement }
  >,
): Range | undefined {
  const start = targets.get(anchor.start.target.id);
  const end = targets.get(anchor.end.target.id);
  if (
    !start ||
    !end ||
    !equivalentTarget(start.target, anchor.start.target) ||
    !equivalentTarget(end.target, anchor.end.target)
  )
    return;
  const startPoint = pointAtCodePointOffset(start.element, anchor.start.offset);
  const endPoint = pointAtCodePointOffset(end.element, anchor.end.offset);
  if (!startPoint || !endPoint) return;
  const range = document.createRange();
  try {
    range.setStart(startPoint.node, startPoint.offset);
    range.setEnd(endPoint.node, endPoint.offset);
  } catch {
    return;
  }
  return !range.collapsed && selectedQuote(range) === anchor.quote ? range : undefined;
}

function rangeAnchorRect(range: Range): DOMRect {
  const rectangles = [...range.getClientRects()].filter(
    (rect) => rect.width > 0 || rect.height > 0,
  );
  return rectangles.at(-1) ?? range.getBoundingClientRect();
}

function visibleRangeAnchorRect(range: Range, viewport: ViewportBounds): DOMRect | undefined {
  const start = range.startContainer;
  if ((start instanceof Element ? start : start.parentElement)?.closest('[inert]')) return;
  return [...range.getClientRects()]
    .filter((rect) => rect.width > 0 || rect.height > 0)
    .filter(
      (rect) =>
        rect.bottom > viewport.top &&
        rect.top < viewport.bottom &&
        rect.right > viewport.left &&
        rect.left < viewport.right,
    )
    .at(-1);
}

function positionMarker(marker: HTMLButtonElement, range: Range): void {
  const viewport = visualViewportBounds();
  const rect = visibleRangeAnchorRect(range, viewport);
  if (rect === undefined) {
    marker.hidden = true;
    return;
  }
  marker.hidden = false;
  const gutter = 8;
  const gap = 4;
  const halfWidth = marker.offsetWidth / 2;
  const halfHeight = marker.offsetHeight / 2;
  const minimumLeft = viewport.left + halfWidth + gutter;
  const maximumLeft = Math.max(minimumLeft, viewport.right - halfWidth - gutter);
  const minimumTop = viewport.top + halfHeight + gutter;
  const maximumTop = Math.max(minimumTop, viewport.bottom - halfHeight - gutter);
  const above = rect.top - halfHeight - gap;
  const below = rect.bottom + halfHeight + gap;
  const preferredTop = above >= minimumTop ? above : below <= maximumTop ? below : rect.top;
  marker.style.left = `${Math.min(Math.max(rect.right, minimumLeft), maximumLeft)}px`;
  marker.style.top = `${Math.min(Math.max(preferredTop, minimumTop), maximumTop)}px`;
}

function compactQuote(value: string): string {
  const compact = value.replace(/\s+/gu, ' ').trim();
  return compact.length <= 120 ? compact : `${compact.slice(0, 117)}…`;
}

function highlightRegistry(): HighlightRegistry | undefined {
  return (CSS as typeof CSS & { readonly highlights?: HighlightRegistry }).highlights;
}

function highlightConstructor(): HighlightConstructor | undefined {
  return (globalThis as typeof globalThis & { readonly Highlight?: HighlightConstructor })
    .Highlight;
}

function compareRenderedSelections(left: RenderedSelection, right: RenderedSelection): number {
  if (left.segment.resolved !== right.segment.resolved) return left.segment.resolved ? 1 : -1;
  const length =
    Array.from(left.segment.selection?.quote ?? '').length -
    Array.from(right.segment.selection?.quote ?? '').length;
  return length || compare(left.thread.id, right.thread.id);
}

function rangeContainsViewportPoint(range: Range, x: number, y: number): boolean {
  return [...range.getClientRects()].some(
    (rect) => rect.left <= x && x <= rect.right && rect.top <= y && y <= rect.bottom,
  );
}

function readPrior(root: HTMLElement): ReviewArtifact | undefined {
  const template = root.querySelector<HTMLTemplateElement>('template[data-prior-review]');
  if (!template) return;
  try {
    const value = JSON.parse(template.content.textContent ?? '') as {
      artifact: unknown;
    };
    return parseReviewArtifact(value.artifact);
  } catch {
    return;
  }
}

function currentArtifact(
  source: ReviewArtifact | undefined,
  revision: string,
  locale: 'en' | 'ru',
  multilingual: boolean,
): ReviewArtifact {
  const threads = source === undefined ? [] : parseReviewArtifact(source).threads;
  return multilingual
    ? {
        contractVersion: MULTILINGUAL_REVIEW_CONTRACT_VERSION,
        report: { revision, locale },
        threads,
      }
    : { contractVersion: REVIEW_CONTRACT_VERSION, report: { revision }, threads };
}

function validateTargets(
  artifact: ReviewArtifact,
  manifest: ReviewTargetManifest,
  targets: ReadonlyMap<string, TargetDom>,
  strings: ReturnType<typeof packageStrings>,
  resolved: readonly ResolvedReviewThread[],
): void {
  for (const entry of resolved)
    for (const part of entry.segments)
      if (
        part.segment.reportRevision === manifest.reportRevision &&
        part.segment.media &&
        !part.currentMedia
      )
        throw new ReaderImportError(strings.unknownCurrentTarget);
  for (const thread of artifact.threads) {
    const currentSegments = thread.segments.filter(
      (segment) => segment.reportRevision === artifact.report.revision,
    );
    if (currentSegments.length > 1) throw new ReaderImportError(strings.multipleCurrentSegments);
    for (const segment of currentSegments) {
      const current = manifest.targets.find((item) => item.id === segment.target.id);
      if (!current || !equivalentTarget(current, segment.target))
        throw new ReaderImportError(strings.unknownCurrentTarget);
      if (segment.selection !== undefined && !validSelectionAnchor(segment.selection, targets))
        throw new ReaderImportError(strings.invalidSelectionAnchor);
    }
  }
}

function validSelectionAnchor(
  anchor: ReviewSelectionAnchor,
  targets: ReadonlyMap<
    string,
    { readonly target: ReviewTargetReference; readonly element: HTMLElement }
  >,
): boolean {
  return reconstructRange(anchor, targets) !== undefined;
}

function pointAtCodePointOffset(
  owner: HTMLElement,
  offset: number,
): { readonly node: Text; readonly offset: number } | undefined {
  // Узлы слоя изменений не входят в смещения: они считаются по тексту новой редакции.
  const walker = document.createTreeWalker(owner, NodeFilter.SHOW_TEXT, {
    acceptNode: (node) =>
      insideEditionLayer(node) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
  });
  let remaining = offset;
  let last: Text | undefined;
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    if (!(node instanceof Text)) continue;
    last = node;
    const points = Array.from(node.data);
    if (remaining <= points.length)
      return { node, offset: points.slice(0, remaining).join('').length };
    remaining -= points.length;
  }
  return remaining === 0 && last ? { node: last, offset: last.data.length } : undefined;
}

function limit(input: HTMLTextAreaElement, signal: AbortSignal): void {
  input.addEventListener(
    'input',
    () => {
      const value = constrainReviewText(input.value, MAX_REVIEW_TEXT_LENGTH);
      if (value.truncated) input.value = value.input;
    },
    { signal },
  );
}

function normalize(value: string): string {
  return value.trim().normalize('NFC');
}

function nextGeneratedId(base: string, occupied: ReadonlySet<string>): string {
  let sequence = 1;
  while (occupied.has(`${base}-${sequence}`)) sequence += 1;
  return `${base}-${sequence}`;
}

function visibleLabel(
  target: ReviewTargetReference,
  element: HTMLElement,
  strings: ReturnType<typeof packageStrings>,
): string {
  const excerpt = textWithoutEditionLayer(element).replace(/\s+/gu, ' ').trim().slice(0, 80);
  return excerpt || strings.reviewTargetFallback(target.kind);
}

function compare(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}
