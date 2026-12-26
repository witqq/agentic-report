import type { SourceLocation } from '../contracts.js';
import { AgenticReportError } from '../diagnostics.js';
import { indexFragmentRanges } from './fragment-selection.js';

/** Resolve the requested range before any nested include can read a neighbouring fragment. */
export function indexFragments(text: string, file: string) {
  const invalid = (message: string, source: SourceLocation) =>
    new AgenticReportError({
      code: 'INVALID_MARKDOWN_FRAGMENT',
      level: 'error',
      message,
      source,
      remediation:
        'Use {{include: file.md#key}} and unique, non-nested <!-- fragment: key --> and <!-- /fragment --> lines. Start a key with a lowercase letter, then use lowercase letters, digits or hyphens.',
    });

  return indexFragmentRanges(text, file, invalid);
}
