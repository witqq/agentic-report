import remarkParse from 'remark-parse';
import { unified } from 'unified';
import { visit } from 'unist-util-visit';

import type { SourceLocation } from '../contracts.js';

const markdown = unified().use(remarkParse);

/** Split before URI decoding. A literal hash in a filename ending in .md belongs to the path. */
export function* markdownIncludes(text: string) {
  for (const match of text.matchAll(/\{\{include:\s*([^}\n]+?)\s*\}\}/gu)) {
    const reference = match[1]?.trim();
    if (reference === undefined) continue;
    const hash = reference.endsWith('.md') ? -1 : reference.lastIndexOf('.md#');
    yield {
      reference,
      matchStart: match.index,
      matchEnd: match.index + match[0].length,
      partialReference: hash < 0 ? reference : reference.slice(0, hash + 3),
      key: hash < 0 ? undefined : reference.slice(hash + 4),
    };
  }
}

/** A code block inside a list or quote can start on the same line as its container. */
export function markdownCodeLines(text: string) {
  const lines = new Set<number>();
  visit(markdown.parse(text), 'code', ({ position }) => {
    if (!position) return;
    for (let line = position.start.line; line <= position.end.line; line++) lines.add(line);
  });
  return lines;
}

/** Only top-level HTML blocks declare fragments in both the compiler and the standalone skill. */
export function indexFragmentRanges(
  text: string,
  file: string,
  invalid: (message: string, source: SourceLocation) => Error,
) {
  const fragments = new Map<string, { start: number; end: number }>();
  let open: { key: string; start: number; source: SourceLocation } | undefined;
  for (const node of markdown.parse(text).children) {
    if (node.type !== 'html' || !/^ {0,3}<!--\s*\/?fragment\b/u.test(node.value)) continue;
    const { value, position } = node;
    const from = position?.start.offset;
    const to = position?.end.offset;
    if (!position || from === undefined || to === undefined) continue;
    const source = {
      file,
      line: position.start.line,
      column: position.start.column,
      endLine: position.end.line,
      endColumn: position.end.column,
    };
    const name = /^ {0,3}<!--[ \t]*fragment:[ \t]*([a-z][a-z0-9-]*)[ \t]*-->[ \t]*$/u.exec(
      value,
    )?.[1];
    if (name !== undefined) {
      if (open !== undefined) throw invalid('Markdown fragments cannot nest.', source);
      if (fragments.has(name)) throw invalid('Duplicate Markdown fragment key.', source);
      open = { key: name, start: to + (text.startsWith('\r\n', to) ? 2 : 1), source };
    } else if (/^ {0,3}<!--[ \t]*\/fragment[ \t]*-->[ \t]*$/u.test(value)) {
      if (!open) throw invalid('Closing marker without an open Markdown fragment.', source);
      fragments.set(open.key, { start: open.start, end: from });
      open = undefined;
    } else throw invalid('Invalid Markdown fragment marker.', source);
  }
  if (open) throw invalid('Unclosed Markdown fragment.', open.source);
  return (key: string, include: SourceLocation) => {
    if (!/^[a-z][a-z0-9-]*$/u.test(key)) throw invalid('Invalid Markdown fragment key.', include);
    const range = fragments.get(key);
    if (!range) throw invalid('No Markdown fragment with this key.', include);
    return range;
  };
}
