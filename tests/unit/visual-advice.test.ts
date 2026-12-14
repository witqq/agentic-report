import { it, expect } from 'vitest';
// @ts-expect-error The portable skill uses standalone JS.
import { craft, loadKnowledge } from '../../skills/agentic-report/scripts/craft.mjs';
it('short advice gives the reason and a route to syntax for a familiar page', async () => {
  const knowledge = await loadKnowledge();
  expect(craft(knowledge, 'colour')).toContain('a richer brand palette');
  expect(craft(knowledge, 'dashboard')).toContain('references/catalog.md');
  // The skill must remain usable without a separate CLI query for syntax.
  expect(craft(knowledge, 'dashboard')).not.toContain('agentic-report schema');
});
