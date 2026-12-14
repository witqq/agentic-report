/**
 * The data phase: values and repeated blocks from the page's JSON data files (`data` in the manifest),
 * applied to the parsed Markdown before any directive is read. It runs only on a page that declares
 * data; a page without the field is built exactly as before.
 *
 * - `{{name.path}}` in text, code, link targets and directive attribute values becomes the value at the
 *   path. The value is placed into the already parsed tree as the text of the node or the string of the
 *   attribute, and is never parsed as Markdown: a value cannot open a directive, close an attribute or
 *   insert HTML whatever it contains. The later phases read it like any authored text — an attribute
 *   value, for example, is still checked by its directive's grammar.
 * - `:::each{in as}` repeats its body per item of a list; a body that is one list or one table repeats
 *   its items or rows inside that list or table, so numbering and table structure stay whole.
 * - `::expect{data count min max equals}` is a control value: the build fails at its line when the
 *   data diverge.
 *
 * There is no expression language: a derived value (a streak, «k of N», a sum) is written into the JSON
 * beforehand or produced by a provider (docs/product/source-contract.md, «Page data»).
 * Every refusal is collected with the authored range of the node it concerns and reported together with
 * the directive phase; a repeated node keeps the position of its template line.
 */

import type { Root as MdastRoot, RootContent } from 'mdast';
import type { Plugin } from 'unified';

import { MAX_SERIES_POINTS } from '../authoring/directive-contract.js';
import { authoringRegistry } from '../authoring/registry.js';
import { interpretDirectiveAttributes } from '../authoring/schemas.js';
import { type DirectiveNode, isDirectiveNode, type LocatedNode } from '../blocks/mdast.js';
import type { SourceMapSegment } from '../contracts.js';
import { AgenticReportError } from '../diagnostics.js';
import type { PageData } from '../source/load-data.js';
import { resolveSourceLocation } from '../source/source-map.js';

export const EACH_DIRECTIVE = 'each';
export const EXPECT_DIRECTIVE = 'expect';

/** `{{path}}`: a name, then keys or list positions separated by dots; spaces inside the braces allowed. */
const PLACEHOLDER =
  /\{\{\s*([A-Za-z_][A-Za-z0-9_-]*(?:\.(?:[A-Za-z_][A-Za-z0-9_-]*|[0-9]+))*)\s*\}\}/gu;

export interface PageDataOptions {
  readonly data: PageData | undefined;
  readonly sourceMap: readonly SourceMapSegment[];
  /** Refusals of the phase; the directive phase reports them together with its own. */
  readonly violations: AgenticReportError[];
  /** The directives the page uses; `each` and `expect` never reach the directive phase that counts. */
  readonly observedDirectives?: Set<string>;
}

interface Binding {
  readonly value: unknown;
  readonly path: string;
  readonly file: string;
}
type Scope = ReadonlyMap<string, Binding>;

interface ParentNode {
  children: RootContent[];
}

export const remarkPageData: Plugin<[PageDataOptions], MdastRoot> = (options) => (tree) => {
  if (options.data === undefined) return;
  const scope: Scope = new Map(
    options.data.files.map((file) => [
      file.name,
      { value: file.value, path: file.name, file: file.file },
    ]),
  );
  processChildren(tree as unknown as ParentNode, scope, options);
};

// Keep an authored neighbour until diagnostics finish. A rejected body cannot be interpreted.
function refusedExpansion(node: DirectiveNode): RootContent {
  const refused: DirectiveNode = { ...node, refusedExpansion: true, children: [] };
  return refused as RootContent;
}

function processChildren(parent: ParentNode, scope: Scope, options: PageDataOptions): void {
  const replaced: RootContent[] = [];
  for (const child of parent.children) {
    if (isDirectiveNode(child) && child.name === EACH_DIRECTIVE) {
      options.observedDirectives?.add(EACH_DIRECTIVE);
      const prior = options.violations.length;
      const expanded = expandEach(child, scope, options);
      if (!expanded.length && options.violations.length > prior)
        replaced.push(refusedExpansion(child));
      else replaced.push(...expanded);
      continue;
    }
    if (isDirectiveNode(child) && child.name === EXPECT_DIRECTIVE) {
      options.observedDirectives?.add(EXPECT_DIRECTIVE);
      // A refused reading stays for the directive phase, which names what is wrong with it.
      if (!checkExpectation(child, scope, options)) replaced.push(child);
      continue;
    }
    if (
      isDirectiveNode(child) &&
      child.name === 'plot' &&
      child.type === 'leafDirective' &&
      !child.children?.length
    ) {
      options.observedDirectives?.add(child.name);
      const keys = ['data', 'value', 'label'];
      if (keys.some((key) => child.attributes?.[key]?.includes('{{'))) {
        options.violations.push(
          located(
            child,
            options,
            'PLOT_PATH_INVALID',
            'Plot data, label and value must be field paths.',
            'Write data="run.stages" label="name" value="minutes" directly. Do not interpolate a path.',
            {},
          ),
        );
        replaced.push(refusedExpansion(child));
        continue;
      }
      substitute(child, scope, options);
      const chart = expandPlot(child, scope, options);
      replaced.push(chart ?? refusedExpansion(child));
      continue;
    }
    substitute(child, scope, options);
    if (hasChildren(child)) processChildren(child, scope, options);
    replaced.push(child);
  }
  parent.children = replaced;
}

/** Produce the normal chart tree without reparsing data as Markdown or interpolating it twice. */
function expandPlot(
  node: DirectiveNode,
  scope: Scope,
  options: PageDataOptions,
): RootContent | undefined {
  const reading = interpretDirectiveAttributes(
    directiveDefinition(node.name),
    node.attributes ?? {},
  );
  if (!reading.ok) return node as RootContent;
  const { data, label, value, title, description, type, unit = value } = reading.values;
  const rows = resolvePath(scope, String(data));
  if (!rows.ok) {
    options.violations.push(pathViolation(node, rows, String(data), options));
    return;
  }
  const { path: source, file } = rows;
  if (!Array.isArray(rows.value)) {
    options.violations.push(
      located(
        node,
        options,
        'DATA_NOT_A_LIST',
        source + ' must be an array of chart rows.',
        'Choose an array in the declared JSON data.',
        { path: source, dataFile: file },
      ),
    );
    return;
  }
  if (!rows.value.length || rows.value.length > MAX_SERIES_POINTS) {
    options.violations.push(
      located(
        node,
        options,
        'PLOT_ROW_COUNT',
        source + ' contains ' + rows.value.length + ' rows.',
        'Choose a series of 1 to ' + MAX_SERIES_POINTS + ' rows or use a table.',
        { path: source, dataFile: file },
      ),
    );
    return;
  }
  const points: RootContent[] = [];
  let failed = false;
  const position = node.position;
  const point = directiveDefinition('point');
  for (let i = 0; i < rows.value.length; i++) {
    const row = source + '.' + i + '.';
    const category = resolvePath(scope, row + label);
    const measure = resolvePath(scope, row + value);
    const valid = (field: string, text: string) =>
      interpretDirectiveAttributes(point, { label: 'row', value: '0', [field]: text }).ok;
    const badLabel =
      !category.ok ||
      !['string', 'number'].includes(typeof category.value) ||
      !valid('label', String(category.value));
    const badMeasure =
      !measure.ok || typeof measure.value !== 'number' || !valid('value', String(measure.value));
    for (const [invalid, field, expected] of [
      [badLabel, label, 'a nonempty category of up to 160 characters'],
      [badMeasure, value, 'a finite number in range with up to four decimal places'],
    ] as const) {
      if (!invalid) continue;
      const fieldPath = row + field;
      options.violations.push(
        located(
          node,
          options,
          'PLOT_FIELD_INVALID',
          'Chart row ' + (i + 1) + ' needs ' + expected + ' at ' + fieldPath + '.',
          'Correct the field path or the JSON row. For an intentional gap use chart with an explicit missing point.',
          { path: fieldPath, dataFile: file },
        ),
      );
      failed = true;
    }
    if (!failed && category.ok && measure.ok)
      points.push({
        type: 'leafDirective',
        name: 'point',
        attributes: { label: String(category.value), value: String(measure.value) },
        children: [],
        position,
      } as RootContent);
  }
  if (failed) return;
  const series = {
    type: 'containerDirective',
    name: 'series',
    plotSource: { dataFile: file, path: source, label: String(label), value: String(value) },
    position,
    attributes: { label: String(unit) },
    children: points,
  } as const satisfies DirectiveNode;
  return {
    type: 'containerDirective',
    name: 'chart',
    position,
    attributes: {
      title: String(title),
      description: String(description),
      type: String(type),
      'y-label': String(unit),
      ...(reading.values['x-label'] ? { 'x-label': String(reading.values['x-label']) } : {}),
    },
    children: [series],
  } as RootContent;
}

function expandEach(node: DirectiveNode, scope: Scope, options: PageDataOptions): RootContent[] {
  const definition = directiveDefinition(EACH_DIRECTIVE);
  const reading = interpretDirectiveAttributes(definition, node.attributes ?? {});
  // The directive phase reports a refused grammar; the node stays for it.
  if (!reading.ok || node.type !== 'containerDirective') return [node as unknown as RootContent];
  const listPath = String(reading.values.in);
  const itemName = String(reading.values.as);
  if (scope.has(itemName)) {
    options.violations.push(
      located(
        node,
        options,
        'DATA_NAME_SHADOWED',
        `each names its item ${itemName}, which is already the name of a data file or an outer item.`,
        'Pick another name in as, so every {{name}} inside means one thing.',
        { name: itemName },
      ),
    );
    return [];
  }
  const resolved = resolvePath(scope, listPath);
  if (!resolved.ok) {
    options.violations.push(pathViolation(node, resolved, listPath, options));
    return [];
  }
  if (!Array.isArray(resolved.value)) {
    options.violations.push(
      located(
        node,
        options,
        'DATA_NOT_A_LIST',
        `each needs a list at ${resolved.path}, and the data there is ${describe(resolved.value)}.`,
        'Point in at a JSON array, or write the value directly with {{…}}.',
        { path: resolved.path, dataFile: resolved.file },
      ),
    );
    return [];
  }
  const items: readonly unknown[] = resolved.value;
  const body = ((node.children ?? []) as RootContent[]).filter((child) => !isDirectiveLabel(child));
  const repeat = (
    template: readonly RootContent[],
    item: unknown,
    index: number,
  ): RootContent[] => {
    const inner = new Map(scope);
    inner.set(itemName, { value: item, path: resolved.path + '.' + index, file: resolved.file });
    const holder: ParentNode = { children: structuredClone([...template]) };
    processChildren(holder, inner, options);
    return holder.children;
  };
  const [only] = body;
  if (body.length === 1 && only?.type === 'list') {
    const list = structuredClone(only);
    list.children = items.flatMap(
      (item, index) => repeat(only.children, item, index) as typeof only.children,
    );
    return list.children.length === 0 ? [] : [list];
  }
  if (body.length === 1 && only?.type === 'table') {
    const table = structuredClone(only);
    const [header, ...rows] = only.children;
    if (header === undefined) return [];
    const headerHolder: ParentNode = { children: [structuredClone(header) as never] };
    processChildren(headerHolder, scope, options);
    table.children = [
      ...(headerHolder.children as typeof only.children),
      ...items.flatMap((item, index) => repeat(rows, item, index) as typeof only.children),
    ];
    return [table];
  }
  return items.flatMap((item, index) => repeat(body, item, index));
}

/** Answers whether the expectation was read; a refusal is recorded, a divergence too. */
function checkExpectation(node: DirectiveNode, scope: Scope, options: PageDataOptions): boolean {
  const reading = interpretDirectiveAttributes(
    directiveDefinition(EXPECT_DIRECTIVE),
    node.attributes ?? {},
  );
  if (!reading.ok || node.type !== 'leafDirective') return false;
  const { values } = reading;
  const requested = String(values.data);
  const resolved = resolvePath(scope, requested);
  if (!resolved.ok) {
    options.violations.push(pathViolation(node, resolved, requested, options));
    return true;
  }
  const dataPath = resolved.path;
  const count = typeof values.count === 'number' ? values.count : undefined;
  const min = typeof values.min === 'number' ? values.min : undefined;
  const max = typeof values.max === 'number' ? values.max : undefined;
  const equals = typeof values.equals === 'string' ? values.equals : undefined;
  const fail = (message: string, remediation: string): true => {
    options.violations.push(
      located(node, options, 'DATA_EXPECTATION_FAILED', message, remediation, {
        path: dataPath,
        dataFile: resolved.file,
      }),
    );
    return true;
  };
  if (count === undefined && min === undefined && max === undefined && equals === undefined)
    return fail(
      `expect at ${dataPath} states nothing to check.`,
      'Add count, min, max or equals: expect is a control value, not a comment.',
    );
  const value = resolved.value;
  if (Array.isArray(value)) {
    if (equals !== undefined)
      return fail(
        `${dataPath} is a list of ${value.length} items; equals compares a single value.`,
        'Use count, min or max for a list.',
      );
    if (count !== undefined && value.length !== count)
      return fail(
        `${dataPath} has ${value.length} items; the page expects ${count}.`,
        'Fix the data, or change the page and its expectation together.',
      );
    if (min !== undefined && value.length < min)
      return fail(
        `${dataPath} has ${value.length} items; the page expects at least ${min}.`,
        'Fix the data, or change the page and its expectation together.',
      );
    if (max !== undefined && value.length > max)
      return fail(
        `${dataPath} has ${value.length} items; the page expects at most ${max}.`,
        'Fix the data, or change the page and its expectation together.',
      );
    return true;
  }
  if (count !== undefined)
    return fail(
      `count expects a list at ${dataPath}, and the data there is ${describe(value)}.`,
      'Use min, max or equals for a single value.',
    );
  if ((min !== undefined || max !== undefined) && typeof value !== 'number')
    return fail(
      `min and max compare a number or a list at ${dataPath}, and the data there is ${describe(value)}.`,
      'Use equals for text, or point the path at a number or a list.',
    );
  if (typeof value === 'number') {
    if (min !== undefined && value < min)
      return fail(
        `${resolved.path} does not meet the declared min constraint.`,
        'Fix the data, or change the page and its expectation together.',
      );
    if (max !== undefined && value > max)
      return fail(
        `${resolved.path} does not meet the declared max constraint.`,
        'Fix the data, or change the page and its expectation together.',
      );
  }
  if (equals !== undefined) {
    const text = scalarText(value);
    if (text !== equals)
      return fail(
        `${resolved.path} differs from the declared equals constraint.`,
        'Fix the data, or change the page and its expectation together.',
      );
  }
  return true;
}

/** Substitutes placeholders in the node's own strings; its children are visited by the caller. */
function substitute(node: RootContent, scope: Scope, options: PageDataOptions): void {
  const target = node as unknown as {
    type: string;
    value?: unknown;
    url?: unknown;
    alt?: unknown;
    title?: unknown;
    attributes?: Record<string, string | null> | null;
  };
  const verbatimUnknown = target.type === 'code' || target.type === 'inlineCode';
  const replace = (value: string): string =>
    replacePlaceholders(value, scope, node, options, verbatimUnknown);
  if (
    (target.type === 'text' || target.type === 'code' || target.type === 'inlineCode') &&
    typeof target.value === 'string'
  )
    target.value = replace(target.value);
  if (typeof target.url === 'string') target.url = replace(target.url);
  if (typeof target.alt === 'string') target.alt = replace(target.alt);
  if (typeof target.title === 'string') target.title = replace(target.title);
  if (isDirectiveNode(node) && target.attributes !== undefined && target.attributes !== null) {
    const attributes = target.attributes;
    for (const [name, value] of Object.entries(attributes))
      if (typeof value === 'string') attributes[name] = replace(value);
  }
}

function replacePlaceholders(
  value: string,
  scope: Scope,
  node: LocatedNode,
  options: PageDataOptions,
  verbatimUnknown: boolean,
): string {
  if (!value.includes('{{')) return value;
  return value.replace(PLACEHOLDER, (whole, dataPath: string) => {
    const root = dataPath.split('.')[0] ?? '';
    // Code may show template syntax of other tools; only a known name is data there.
    if (verbatimUnknown && !scope.has(root)) return whole;
    const resolved = resolvePath(scope, dataPath);
    if (!resolved.ok) {
      options.violations.push(pathViolation(node, resolved, dataPath, options));
      return whole;
    }
    const text = scalarText(resolved.value);
    if (text === undefined) {
      options.violations.push(
        located(
          node,
          options,
          'DATA_VALUE_NOT_TEXT',
          `{{${resolved.path}}} is ${describe(resolved.value)}, which has no text to show.`,
          resolved.value === null
            ? 'Write in the data what the page should say for a missing value, such as "unknown".'
            : 'Point the placeholder at a text, number or true/false value, or repeat a list with each.',
          { path: resolved.path, dataFile: resolved.file },
        ),
      );
      return whole;
    }
    return text;
  });
}

type Resolution =
  | ({ readonly ok: true } & Binding)
  | { readonly ok: false; readonly reason: 'unknown-name' }
  | {
      readonly ok: false;
      readonly reason: 'missing';
      readonly at: string;
      readonly path: string;
      readonly file: string;
    };

function resolvePath(scope: Scope, dataPath: string): Resolution {
  const [root, ...segments] = dataPath.split('.');
  const binding = root === undefined ? undefined : scope.get(root);
  if (!binding) return { ok: false, reason: 'unknown-name' };
  let value = binding.value;
  let walked = binding.path;
  const missing = () =>
    ({
      ok: false,
      reason: 'missing',
      at: walked,
      file: binding.file,
      path: [binding.path, ...segments].join('.'),
    }) as const;
  for (const segment of segments) {
    walked = `${walked}.${segment}`;
    if (Array.isArray(value) && /^[0-9]+$/u.test(segment)) {
      const index = Number(segment);
      if (index >= value.length) return missing();
      value = value[index];
      continue;
    }
    if (
      typeof value !== 'object' ||
      value === null ||
      Array.isArray(value) ||
      !Object.hasOwn(value, segment)
    )
      return missing();
    value = (value as Record<string, unknown>)[segment];
  }
  return { ok: true, value, path: walked, file: binding.file };
}

function pathViolation(
  node: LocatedNode,
  resolution: Exclude<Resolution, { ok: true }>,
  dataPath: string,
  options: PageDataOptions,
): AgenticReportError {
  const root = dataPath.split('.')[0] ?? dataPath;
  return resolution.reason === 'unknown-name'
    ? located(
        node,
        options,
        'DATA_PATH_UNKNOWN',
        `${dataPath} starts with ${root}, which is neither a declared data file nor an item of an enclosing each.`,
        'Declare the JSON file in data (it is addressed by its name without .json), or fix the name.',
        { path: dataPath },
      )
    : located(
        node,
        options,
        'DATA_PATH_MISSING',
        `The data has nothing at ${resolution.at} (reading ${resolution.path}).`,
        'Fix the path, or add the field to the data; a missing value is not shown as empty text.',
        { path: resolution.path, dataFile: resolution.file, missing: resolution.at },
      );
}

function scalarText(value: unknown): string | undefined {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  return undefined;
}

function describe(value: unknown): string {
  if (value === null) return 'null';
  if (Array.isArray(value)) return `a list of ${value.length} items`;
  if (typeof value === 'object') return 'an object';
  return typeof value;
}

function directiveDefinition(name: string) {
  const definition = authoringRegistry.directives.find((directive) => directive.name === name);
  if (definition === undefined) throw new Error(`The registry has no ${name} directive.`);
  return definition;
}

function isDirectiveLabel(node: RootContent): boolean {
  return (
    node.type === 'paragraph' &&
    (node.data as { directiveLabel?: boolean } | undefined)?.directiveLabel === true
  );
}

function hasChildren(node: unknown): node is ParentNode {
  return (
    typeof node === 'object' &&
    node !== null &&
    'children' in node &&
    Array.isArray((node as { children?: unknown }).children)
  );
}

function located(
  node: LocatedNode,
  options: PageDataOptions,
  code: string,
  message: string,
  remediation: string,
  details: Readonly<Record<string, unknown>>,
): AgenticReportError {
  const start = node.position?.start.offset;
  const end = node.position?.end.offset;
  const source =
    start === undefined || end === undefined
      ? undefined
      : resolveSourceLocation(options.sourceMap, start, end);
  return new AgenticReportError({
    level: 'error',
    code,
    message,
    remediation,
    ...(source === undefined ? {} : { source }),
    details,
  });
}
