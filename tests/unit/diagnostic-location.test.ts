import { expect, it } from 'vitest';
import { formatDiagnosticText } from '../../src/cli-output.js';

it('keeps a file-only localization error readable beside an exact fragment location', () => {
  const issue = {
    level: 'error',
    code: 'INVALID_LOCALIZATION',
    source: { file: 'ru.md' },
    message: 'Unsupported localization setting.',
    remediation: 'Check primary settings.',
  } as const;
  const text = formatDiagnosticText({
    ...issue,
    related: [{ ...issue, source: { file: 'part.md', line: 3, column: 1 } }],
  });
  expect(text).toContain('ru.md  INVALID_LOCALIZATION');
  expect(text).toContain('part.md:3:1  INVALID_LOCALIZATION');
});
