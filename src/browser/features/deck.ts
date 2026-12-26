/*! agentic-report script: deck */
/** Slide decks inside a page (`deck`): each deck pages its own slides and opens on the whole screen. */

import { ARROW_LEFT_ICON, ARROW_RIGHT_ICON, SCREEN_FULL_ICON, X_ICON } from '../../iconography.js';
import type { PackageStrings } from '../../localization.js';
import { createDeckController, type DeckController } from '../deck-controller.js';
import { contentElements, type Destroyable, provideFeature } from '../features.js';
import { browserIcon } from '../icon.js';
import { asUiButton } from '../ui.js';
import { openAround } from '../reading-position.js';
import { slideAddress } from '../../slide-address.js';

function controlButton(label: string, icon: Parameters<typeof browserIcon>[0]): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'deck-control';
  asUiButton(button, 'secondary', 'sm', true);
  button.setAttribute('aria-label', label);
  button.title = label;
  button.append(browserIcon(icon));
  return button;
}

/** What Tab may reach inside the deck while it covers the screen. */
function focusables(root: HTMLElement): HTMLElement[] {
  return [
    ...root.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), input, select, textarea, summary, [tabindex]:not([tabindex="-1"])',
    ),
  ].filter((element) => element.closest('[inert]') === null && element.getClientRects().length > 0);
}

/**
 * One deck. The stage shows the current slide; under it the previous and next buttons, the counter and
 * the full-screen button. Keys page the deck while focus is inside it; on the whole screen the space bar,
 * Enter, Backspace and a click on the slide do too. The whole screen is the Fullscreen API; where a page
 * cannot take it (a phone browser), the deck covers the window itself (`data-deck-expanded`). Either way
 * Escape leaves it, Tab stays inside, and focus returns to the full-screen button. `#deck-id/3` opens the
 * third slide.
 */
function installDeck(
  deck: HTMLElement,
  motion: MediaQueryList,
  strings: () => PackageStrings,
): Destroyable | undefined {
  const stage = deck.querySelector<HTMLElement>(':scope > [data-deck-stage]');
  const slides = [...(stage?.querySelectorAll<HTMLElement>(':scope > [data-slide]') ?? [])];
  if (stage === null || slides.length === 0) return undefined;
  const abort = new AbortController();
  const signal = abort.signal;

  const bar = document.createElement('div');
  bar.className = 'deck-controls';
  const previous = controlButton(strings().previousSlide, ARROW_LEFT_ICON);
  const counter = document.createElement('span');
  counter.className = 'deck-counter ui-meta';
  counter.setAttribute('aria-live', 'polite');
  const next = controlButton(strings().nextSlide, ARROW_RIGHT_ICON);
  const full = controlButton(strings().enterFullScreen, SCREEN_FULL_ICON);
  full.dataset.deckFullScreen = '';
  bar.append(previous, counter, next, full);
  deck.append(bar);
  stage.tabIndex = 0;
  stage.setAttribute('role', 'group');
  const titled = deck.getAttribute('aria-labelledby');
  if (titled === null) stage.setAttribute('aria-label', strings().slides);
  else stage.setAttribute('aria-labelledby', titled);

  const namedSlides = slides.some((slide) => slide.id);
  const controller: DeckController = createDeckController({
    host: deck,
    slides,
    motion,
    onShow: ({ slide, step }, instant) => {
      counter.textContent = strings().slideCounter(slide + 1, slides.length);
      const focused = document.activeElement;
      previous.disabled = slide === 0 && step === 0;
      next.disabled = slide === slides.length - 1 && step === controller.stepsOf(slide);
      const id = slides[slide]?.id;
      if (!instant && namedSlides && document.documentElement.dataset.layout !== 'slides') {
        const hash = id ? '#' + id + (step ? '/' + step : '') : '#' + deck.id + '/' + (slide + 1);
        if (location.hash !== hash) history.replaceState(history.state, '', hash);
      }
      // A button that has just become disabled drops its focus to the page; the stage keeps it in the deck.
      if (focused instanceof HTMLButtonElement && focused.disabled) stage.focus();
    },
  });
  deck.setAttribute('data-deck-active', '');

  const covering = (): boolean =>
    document.fullscreenElement === deck || deck.hasAttribute('data-deck-expanded');
  const setCovering = (on: boolean): void => {
    deck.toggleAttribute('data-deck-covering', on);
    full.setAttribute('aria-label', on ? strings().exitFullScreen : strings().enterFullScreen);
    full.title = full.getAttribute('aria-label') ?? '';
    full.replaceChildren(browserIcon(on ? X_ICON : SCREEN_FULL_ICON));
    full.setAttribute('aria-pressed', String(on));
  };
  // Outside content stays inert until the native fullscreenchange event.
  let focusOnExit: HTMLElement | null | undefined;
  const leave = (returnFocus: HTMLElement | null = full): void => {
    if (document.fullscreenElement === deck) {
      if (focusOnExit !== undefined) return;
      focusOnExit = returnFocus;
      void document.exitFullscreen();
    } else if (deck.hasAttribute('data-deck-expanded')) {
      if (deck.hasAttribute('popover')) {
        deck.hidePopover();
        deck.removeAttribute('popover');
      }
      deck.removeAttribute('data-deck-expanded');
      document.documentElement.removeAttribute('data-deck-expanded');
      setCovering(false);
      returnFocus?.focus({ preventScroll: returnFocus !== full });
    }
  };
  const enter = (): void => {
    if (typeof deck.requestFullscreen === 'function' && document.fullscreenEnabled) {
      deck.requestFullscreen().then(
        () => stage.focus(),
        () => expand(),
      );
    } else expand();
  };
  // The top layer puts the deck above the top bar whatever stacking context its section makes; a browser
  // without popovers gets the fixed position alone.
  const expand = (): void => {
    if (typeof deck.showPopover === 'function') {
      deck.setAttribute('popover', 'manual');
      deck.showPopover();
    }
    deck.setAttribute('data-deck-expanded', '');
    document.documentElement.setAttribute('data-deck-expanded', '');
    setCovering(true);
    stage.focus();
  };

  previous.addEventListener('click', () => controller.backward(), { signal });
  next.addEventListener('click', () => controller.forward(), { signal });
  full.addEventListener('click', () => (covering() ? leave() : enter()), { signal });
  document.addEventListener(
    'fullscreenchange',
    () => {
      const on = document.fullscreenElement === deck;
      if (on === deck.hasAttribute('data-deck-covering')) return;
      setCovering(on);
      if (!on) {
        const target = focusOnExit === undefined ? full : focusOnExit;
        target?.focus({ preventScroll: target !== full });
      }
      focusOnExit = undefined;
    },
    { signal },
  );
  // An in-page link can move the document behind the deck without a hashchange.
  // Give the normal reader its destination and keyboard focus back before it lands.
  deck.addEventListener(
    'agentic-report:uncover',
    (event) => {
      if (event instanceof CustomEvent && event.detail instanceof HTMLElement) leave(event.detail);
    },
    { signal },
  );
  deck.addEventListener(
    'keydown',
    (event) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      const target = event.target;
      // Dialog controls and contextual panels keep their own keys and Escape.
      if (
        target instanceof Element &&
        (target.closest('dialog[open], [role="dialog"]')?.closest('[data-deck]') === deck ||
          (event.key === 'Escape' &&
            target.closest('[data-popover-trigger][aria-expanded="true"]'))) &&
        event.key !== 'Tab'
      )
        return;
      // The browser leaves its full screen on Escape itself; a page event still arrives where it does not.
      if (event.key === 'Escape' && covering()) {
        event.preventDefault();
        leave();
        return;
      }
      if (event.key === 'Tab' && covering()) {
        const list = focusables(deck);
        const first = list[0];
        const last = list.at(-1);
        if (first === undefined || last === undefined) return;
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
        return;
      }
      if (
        target instanceof Element &&
        target.closest('input, textarea, select, video, [contenteditable], [role="tablist"]')
      )
        return;
      const onControl = target instanceof Element && target.closest('button, a, summary') !== null;
      if (['ArrowRight', 'PageDown'].includes(event.key)) {
        event.preventDefault();
        controller.forward();
      } else if (['ArrowLeft', 'PageUp'].includes(event.key)) {
        event.preventDefault();
        controller.backward();
      } else if (covering() && !onControl && [' ', 'Enter'].includes(event.key)) {
        event.preventDefault();
        controller.forward();
      } else if (covering() && event.key === 'Backspace') {
        event.preventDefault();
        controller.backward();
      } else if (event.key === 'Home') {
        event.preventDefault();
        controller.show({ slide: 0, step: 0 });
      } else if (event.key === 'End') {
        event.preventDefault();
        controller.show({ slide: slides.length - 1, step: controller.stepsOf(slides.length - 1) });
      }
    },
    { signal },
  );
  stage.addEventListener(
    'click',
    (event) => {
      if (!covering()) return;
      const target = event.target;
      if (
        !(target instanceof Element) ||
        target.closest(
          'a, button, input, textarea, select, label, summary, details, video, iframe, dialog[open], [role="tab"], [data-compare-stage]',
        )
      )
        return;
      if ((window.getSelection()?.toString() ?? '') !== '') return;
      controller.forward();
    },
    { signal },
  );
  let touchStart: { readonly x: number; readonly y: number } | undefined;
  stage.addEventListener(
    'pointerdown',
    (event) => {
      if (
        event.pointerType === 'touch' &&
        !(
          event.target instanceof Element &&
          event.target.closest('input,video,[data-compare-stage]')
        )
      )
        touchStart = { x: event.clientX, y: event.clientY };
    },
    { signal },
  );
  stage.addEventListener(
    'pointerup',
    (event) => {
      if (touchStart === undefined || event.pointerType !== 'touch') return;
      const dx = event.clientX - touchStart.x;
      const dy = event.clientY - touchStart.y;
      touchStart = undefined;
      if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy)) return;
      if (dx < 0) controller.forward();
      else controller.backward();
    },
    { signal },
  );
  motion.addEventListener('change', () => controller.show(controller.state(), { instant: true }), {
    signal,
  });

  // `#deck-id/3` opens the third slide of that deck; `#deck-id` alone keeps its first.
  const selectAddress = (): boolean => {
    const match = slideAddress(window.location.hash);
    if (covering()) {
      const target = match ? document.getElementById(match.id) : null;
      if (!deck.contains(target)) leave(target);
    }
    if (!match) return false;
    const named = slides.findIndex((slide) => slide.id === match.id);
    if (named < 0 && (match.id !== deck.id || !match.position)) return false;
    openAround(stage);
    controller.show(
      named >= 0
        ? { slide: named, step: match.position ?? 0 }
        : { slide: (match.position ?? 1) - 1, step: 0 },
      { instant: true },
    );
    // Step addresses have no literal DOM anchor to receive the reader's next key.
    stage.focus({ preventScroll: true });
    return true;
  };
  const fromHash = (): void => {
    if (selectAddress()) deck.scrollIntoView({ block: 'start' });
  };
  window.addEventListener('hashchange', fromHash, { signal });
  // The link handler owns scrolling on a repeated address.
  stage.addEventListener('agentic-report:revisit', selectAddress, { signal });
  controller.show({ slide: 0, step: 0 }, { instant: true });
  fromHash();

  return {
    destroy: () => {
      abort.abort();
      leave(null);
      controller.destroy();
      bar.remove();
      stage.removeAttribute('tabindex');
      stage.removeAttribute('role');
      stage.removeAttribute('aria-label');
      stage.removeAttribute('aria-labelledby');
      deck.removeAttribute('data-deck-active');
      deck.removeAttribute('data-deck-covering');
    },
  };
}

function installDecks(
  page: HTMLElement,
  motion: MediaQueryList,
  strings: () => PackageStrings,
): Destroyable | undefined {
  const decks = contentElements<HTMLElement>(page, '[data-deck]')
    .map((deck) => installDeck(deck, motion, strings))
    .filter((deck): deck is Destroyable => deck !== undefined);
  if (decks.length === 0) return undefined;
  return {
    destroy: () => {
      for (const deck of decks) deck.destroy();
    },
  };
}

provideFeature('decks', installDecks);
