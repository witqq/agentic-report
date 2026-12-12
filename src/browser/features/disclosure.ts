/*! agentic-report script: disclosure */
import { contentElements, onPrint, provideFeature, type Cleanup } from '../features.js';

/** Print the native content, then restore each actual reader-owned instance. */
function installDisclosurePrint(scope: HTMLElement): Cleanup {
  const details = contentElements<HTMLDetailsElement>(
    scope,
    'details[data-disclosure], details[data-print-details]',
  );
  if (details.length === 0) return () => undefined;
  const saved = new Map<HTMLDetailsElement, boolean>();
  const restore = (): void => {
    for (const [element, open] of saved) element.open = open;
    saved.clear();
  };
  return onPrint(() => {
    for (const element of details) {
      if (!saved.has(element)) saved.set(element, element.open);
      element.open = true;
    }
  }, restore);
}

provideFeature('disclosurePrint', installDisclosurePrint);
