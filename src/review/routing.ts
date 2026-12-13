import type { PageLocaleChoice } from '../authoring/registry.js';
import { AgenticReportError } from '../diagnostics.js';
import { MULTILINGUAL_REVIEW_CONTRACT_VERSION, type ReviewArtifact } from './contract.js';

export function selectReviewLocaleVariant<T extends { readonly locale: PageLocaleChoice }>(
  artifact: ReviewArtifact,
  variants: readonly T[],
): T {
  if (artifact.contractVersion === MULTILINGUAL_REVIEW_CONTRACT_VERSION) {
    const selected = variants.find((variant) => variant.locale === artifact.report.locale);
    if (selected !== undefined && variants.length > 1) return selected;
  } else if (variants.length === 1 && variants[0]) {
    return variants[0];
  }
  throw new AgenticReportError({
    level: 'error',
    code: 'REVIEW_LOCALE_UNSUPPORTED',
    message: 'Review language settings do not match this report.',
    remediation:
      variants.length > 1
        ? 'Use a version-4 review exported from one of this report’s declared locales.'
        : 'Use a version-3 review exported from this single-language report.',
  });
}
