import { createHash } from 'node:crypto';
import path from 'node:path';

import type { Element, Root as HastRoot } from 'hast';
import type { Root } from 'mdast';
import type { Plugin } from 'unified';
import { visit } from 'unist-util-visit';

import type { SourceDigest, SourceMapSegment } from '../contracts.js';
import { compositionAddress } from '../composition.js';
import type { StripModel } from '../strip-model.js';
import { AgenticReportError } from '../diagnostics.js';
import { resolveSourceLocation } from '../source/source-map.js';
import { REVIEW_TARGET_OWNERSHIP_CONTRACT, SOURCE_CONTRACT_MAJOR } from '../authoring/registry.js';
import {
  MAX_REVIEW_TARGETS,
  MAX_REVIEW_MANIFEST_BYTES,
  REVIEW_TARGET_MANIFEST_VERSION,
  type ReviewTargetManifest,
  type ReviewTargetReference,
} from './contract.js';

interface ReviewTargetPluginOptions {
  readonly sourceRoot: string;
  readonly sourceMap: readonly SourceMapSegment[];
  readonly targets: ReviewTargetReference[];
  /** Ceiling on collected targets; defaults to the contract value. */
  readonly targetLimit?: number;
}

type PositionedNode = {
  readonly type: string;
  readonly name?: string;
  readonly children?: readonly PositionedNode[];
  readonly url?: string;
  readonly attributes?: Readonly<Record<string, string | null>>;
  data?: {
    hName?: string;
    hProperties?: Readonly<Record<string, unknown>>;
    [key: string]: unknown;
  };
  readonly position?: {
    readonly start: { readonly offset?: number };
    readonly end: { readonly offset?: number };
  };
};

const REVIEWABLE_MARKDOWN_BLOCKS: ReadonlyMap<string, string> = new Map([
  ['blockquote', 'blockquote'],
  ['code', 'code'],
  ['heading', 'heading'],
  ['list', 'list'],
  ['paragraph', 'paragraph'],
  ['table', 'table'],
  ['thematicBreak', 'thematic-break'],
]);
const PARENT_OWNED_DIRECTIVES: ReadonlySet<string> = new Set(
  REVIEW_TARGET_OWNERSHIP_CONTRACT.parentOwnedDirectives,
);
const REVIEW_TARGET_ALGORITHM_VERSION = 3;

export const remarkReviewTargets: Plugin<[ReviewTargetPluginOptions], Root> =
  (options) => (tree) => {
    const parents = new WeakMap<object, PositionedNode>();
    const occurrences = new Map<string, number>();
    const stableKeys = new Set<string>();
    const fragmentGroups = new Map<string, number[]>();
    visit(tree, (candidate, _index, parent) => {
      const node = candidate as unknown as PositionedNode;
      if (parent !== undefined) parents.set(node, parent as unknown as PositionedNode);
      // Moving/replaced descendants have one persistent review owner: their region.
      // Slots remain independent owners inside a stable object.
      if (node.name !== 'slot') {
        let ancestor = parent as unknown as PositionedNode | undefined;
        while (ancestor !== undefined) {
          if (
            REVIEW_TARGET_OWNERSHIP_CONTRACT.dynamicRegionOwners.some(
              (name) => name === ancestor?.name,
            )
          )
            return;
          ancestor = parents.get(ancestor);
        }
      }
      const kind = reviewableKind(node);
      if (kind === 'markdown:paragraph' && parent?.type === 'listItem') return;
      // Картинки сравнения пакет переносит в свою сцену, а абзац, в котором их написал автор, исчезает:
      // его цель не нашлась бы на странице, и Review Workspace выключился бы целиком. Цель — сам `compare`.
      if (
        kind === 'markdown:paragraph' &&
        parent?.type === 'containerDirective' &&
        (parent as unknown as { readonly name?: unknown }).name === 'compare'
      )
        return;
      const start = node.position?.start.offset;
      const end = node.position?.end.offset;
      if (kind === undefined || start === undefined || end === undefined || end <= start) return;
      const segment = sourceSegment(options.sourceMap, start, end);
      const source = resolveSourceLocation(options.sourceMap, start, end);
      if (
        segment === undefined ||
        source === undefined ||
        source.endLine === undefined ||
        source.endColumn === undefined
      ) {
        return;
      }
      const relativeFile = relativeSourcePath(options.sourceRoot, source.file);
      const sourceStart = segment.sourceStart + (start - segment.generatedStart);
      const sourceEnd = segment.sourceStart + (end - segment.generatedStart);
      const fingerprint = sha256(segment.sourceText.slice(sourceStart, sourceEnd));
      const explicitId = directiveExplicitId(
        node,
        parent as unknown as PositionedNode | undefined,
        parents,
      );
      const includedMedia = segment.fragment && node.type === 'leafDirective';
      const stableKey =
        explicitId === undefined || includedMedia ? undefined : `${kind}:${explicitId}`;
      const identity = mediaIdentity(node, parents);
      // An unnamed still or recording can recur outside a named include too.
      // Keep its context and remember ambiguity even if a later edit removes a copy.
      const reference =
        identity.mediaSource ??
        (kind === 'directive:video' ? (node.attributes?.src ?? node.attributes?.from) : undefined);
      if ((segment.fragment || reference) && stableKey === undefined) {
        // The same wording can be discussed in a slide and again in the details.
        let scope = parent as PositionedNode | undefined;
        while (scope && !scope.attributes?.id) scope = parents.get(scope);
        const group = JSON.stringify([
          relativeFile,
          segment.fragment,
          kind,
          scope?.name,
          scope?.attributes?.id,
          ...(explicitId === undefined ? [] : [explicitId]),
          ...(!segment.fragment && reference ? [reference] : []),
        ]);
        const members = fragmentGroups.get(group) ?? [];
        members.push(options.targets.length);
        fragmentGroups.set(group, members);
      }
      if (stableKey !== undefined && stableKeys.has(stableKey)) {
        throw reviewTargetError(
          'REVIEW_TARGET_DUPLICATE',
          `Review target identity is defined more than once: ${stableKey}.`,
          'Use a unique explicit id for every reviewable semantic target.',
          source,
        );
      }
      if (stableKey !== undefined) stableKeys.add(stableKey);
      const occurrenceKey = `${relativeFile}\0${kind}\0${fingerprint}`;
      const occurrence = (occurrences.get(occurrenceKey) ?? 0) + 1;
      occurrences.set(occurrenceKey, occurrence);
      const id = targetId(stableKey ?? `${occurrenceKey}\0${occurrence}`);
      const target: ReviewTargetReference = {
        id,
        kind,
        fingerprint,
        ...(stableKey === undefined ? {} : { stableKey }),
        ...identity,
        source: {
          file: relativeFile,
          line: source.line ?? 1,
          column: source.column ?? 1,
          endLine: source.endLine,
          endColumn: source.endColumn,
        },
      };
      options.targets.push(target);
      const targetLimit = options.targetLimit ?? MAX_REVIEW_TARGETS;
      if (options.targets.length > targetLimit) {
        throw reviewTargetError(
          'REVIEW_TARGET_LIMIT_EXCEEDED',
          `Report contains more than ${targetLimit} reviewable targets.`,
          'Split the report into smaller artifacts or reduce reviewable block count.',
          source,
        );
      }
      const data = node.data ?? {};
      node.data = {
        ...data,
        hProperties: { ...data.hProperties, dataReviewTarget: id },
      };
    });
    // A single paragraph follows an edit to its words. In a longer passage follow only
    // unambiguous text, never the same paragraph number after an insertion.
    for (const [group, members] of fragmentGroups) {
      const scope = `fragment:${targetId(JSON.stringify([group, '', '']))}`;
      const counts = new Map<string, number>();
      for (const index of members) {
        const target = options.targets[index];
        if (target) counts.set(target.fingerprint, (counts.get(target.fingerprint) ?? 0) + 1);
      }
      for (const index of members) {
        const target = options.targets[index];
        if (!target) continue;
        const repeated = (counts.get(target.fingerprint) ?? 0) > 1;
        const key = members.length === 1 ? scope : `${scope}.${targetId(target.fingerprint)}`;
        const stableKey = repeated ? `${key}:ambiguous:${index}` : key;
        options.targets[index] = { ...target, stableKey };
      }
    }
  };

export const rehypeReviewTargets: Plugin<[ReviewTargetPluginOptions], HastRoot> =
  (options) => (tree) => {
    const projected = new Set<string>();
    const codeTargets = options.targets.filter((target) => target.kind === 'markdown:code');
    let codeIndex = 0;
    const targetsByRange = new Map(
      options.targets.map((target) => [sourceRangeKey(target.source), target]),
    );
    const dynamicOwned = new WeakSet<object>();
    visit(tree, (candidate, _index, parent) => {
      if (
        parent !== undefined &&
        (dynamicOwned.has(parent) ||
          (parent.type === 'element' &&
            REVIEW_TARGET_OWNERSHIP_CONTRACT.dynamicRegionOwners.some(
              (name) => name === (parent as Element).properties.dataSemantic,
            )))
      )
        dynamicOwned.add(candidate);
      if (candidate.type !== 'element') return;
      const node = candidate as Element;
      const existing = node.properties.dataReviewTarget;
      if (typeof existing === 'string') {
        projected.add(existing);
        if (node.tagName === 'pre' && !dynamicOwned.has(node)) codeIndex += 1;
        return;
      }
      if (dynamicOwned.has(node)) return;
      if (node.tagName === 'pre') {
        const target = codeTargets[codeIndex];
        codeIndex += 1;
        if (target !== undefined) {
          node.properties.dataReviewTarget = target.id;
          projected.add(target.id);
        }
        return;
      }
      const start = node.position?.start.offset;
      const end = node.position?.end.offset;
      if (start === undefined || end === undefined || reviewableElementKind(node) === undefined)
        return;
      const source = resolveSourceLocation(options.sourceMap, start, end);
      if (
        source === undefined ||
        source.line === undefined ||
        source.column === undefined ||
        source.endLine === undefined ||
        source.endColumn === undefined
      ) {
        return;
      }
      const target = targetsByRange.get(
        sourceRangeKey({
          file: relativeSourcePath(options.sourceRoot, source.file),
          line: source.line,
          column: source.column,
          endLine: source.endLine,
          endColumn: source.endColumn,
        }),
      );
      if (target === undefined || target.kind !== reviewableElementKind(node)) return;
      node.properties.dataReviewTarget = target.id;
      projected.add(target.id);
    });
    const missing = options.targets.filter((target) => !projected.has(target.id));
    if (missing.length > 0) {
      throw new AgenticReportError({
        level: 'error',
        code: 'REVIEW_TARGET_PROJECTION_FAILED',
        message: `Review targets did not produce DOM owners: ${missing.map((target) => target.id).join(', ')}.`,
        remediation:
          'Report the source and package version; do not publish an incomplete review manifest.',
        details: { targets: missing.map((target) => ({ id: target.id, kind: target.kind })) },
      });
    }
  };

export async function createReviewTargetManifest(
  sourceRoot: string,
  sourceDigests: readonly SourceDigest[],
  targets: readonly ReviewTargetReference[],
  strips: Readonly<Record<string, StripModel>> = {},
): Promise<ReviewTargetManifest> {
  const canonicalTargets = [...targets].sort((left, right) => compare(left.id, right.id));
  const reportRevision = createReportRevision(sourceRoot, sourceDigests, canonicalTargets);
  const manifest: ReviewTargetManifest = {
    contractVersion: REVIEW_TARGET_MANIFEST_VERSION,
    reportRevision,
    targets: canonicalTargets,
    ...(Object.keys(strips).length ? { strips } : {}),
  };
  const serializedBytes = Buffer.byteLength(JSON.stringify(manifest));
  if (serializedBytes > MAX_REVIEW_MANIFEST_BYTES) {
    throw new AgenticReportError({
      level: 'error',
      code: 'REVIEW_MANIFEST_SIZE_EXCEEDED',
      message: `Review target manifest is ${serializedBytes} bytes, above the ${MAX_REVIEW_MANIFEST_BYTES}-byte limit.`,
      remediation:
        'Split the report into smaller review artifacts or shorten source-relative paths.',
      details: { serializedBytes, maximumBytes: MAX_REVIEW_MANIFEST_BYTES },
    });
  }
  return manifest;
}

export function createReportRevision(
  sourceRoot: string,
  sourceDigests: readonly SourceDigest[],
  targets: readonly ReviewTargetReference[],
): string {
  const unique = new Map<string, { readonly file: string; readonly sha256: string }>();
  for (const source of sourceDigests) unique.set(source.file, source);
  const inputs = [...unique.values()].map((source) => ({
    ...source,
    relative: relativeSourcePath(sourceRoot, source.file),
  }));
  inputs.sort((left, right) => compare(left.relative, right.relative));
  const hash = createHash('sha256');
  hash.update(
    `agentic-report-review\0${REVIEW_TARGET_MANIFEST_VERSION}\0${SOURCE_CONTRACT_MAJOR}\0${REVIEW_TARGET_ALGORITHM_VERSION}\0`,
  );
  for (const item of inputs) {
    hash.update(item.relative);
    hash.update('\0');
    hash.update(item.sha256);
    hash.update('\0');
  }
  hash.update(JSON.stringify(targets));
  return `sha256:${hash.digest('hex')}`;
}

function mediaIdentity(
  node: PositionedNode,
  parents: WeakMap<object, PositionedNode>,
): Pick<ReviewTargetReference, 'mediaSource' | 'region'> {
  if (node.type === 'paragraph') {
    const only = node.children?.length === 1 ? node.children[0] : undefined;
    const image = only?.type === 'link' && only.children?.length === 1 ? only.children[0] : only;
    if (image?.type === 'image' && image.url && !/\.(?:webm|mp4|ogv|m4v)$/iu.test(image.url))
      return { mediaSource: sha256(image.url) };
  }
  if ((node.name === 'object' || node.name === 'slot') && node.attributes?.id) {
    const owner = node.name === 'slot' ? parents.get(node) : node;
    let scene = owner && parents.get(owner);
    if (scene?.name === 'scene-group') scene = parents.get(scene);
    if (owner?.attributes?.id && scene?.name === 'composition') {
      // Timing changes can put an entirely different state at the same second.
      const cues = scene.children
        ?.filter((item) => item.name === 'cue')
        .map((item) => item.attributes);
      return {
        mediaSource: sha256(JSON.stringify([scene.attributes?.id, cues])),
        region: compositionAddress(
          owner.attributes.id.trim(),
          node.name === 'slot' ? node.attributes.id.trim() : undefined,
        ),
      };
    }
  }
  return {};
}

function reviewableKind(node: PositionedNode): string | undefined {
  if (node.type === 'leafDirective' && (node.name === 'strip' || node.name === 'video'))
    return `directive:${node.name}`;
  if (node.type === 'containerDirective' && typeof node.name === 'string') {
    if (PARENT_OWNED_DIRECTIVES.has(node.name)) return;
    return `directive:${node.name}`;
  }
  const markdownKind = REVIEWABLE_MARKDOWN_BLOCKS.get(node.type);
  return markdownKind === undefined ? undefined : `markdown:${markdownKind}`;
}

function reviewableElementKind(node: Element): string | undefined {
  const semantic = node.properties.dataSemantic;
  if (typeof semantic === 'string') return `directive:${semantic}`;
  if (/^h[1-6]$/u.test(node.tagName)) return 'markdown:heading';
  return (
    {
      blockquote: 'markdown:blockquote',
      hr: 'markdown:thematicBreak',
      ol: 'markdown:list',
      p: 'markdown:paragraph',
      pre: 'markdown:code',
      table: 'markdown:table',
      ul: 'markdown:list',
    } as Readonly<Record<string, string>>
  )[node.tagName];
}

function directiveExplicitId(
  node: PositionedNode,
  parent: PositionedNode | undefined,
  parents: WeakMap<object, PositionedNode>,
): string | undefined {
  const scopes: Readonly<Record<string, string>> =
    REVIEW_TARGET_OWNERSHIP_CONTRACT.scopedDirectiveIds;
  const owner = node.name === undefined ? undefined : scopes[node.name];
  const value =
    node.type === 'containerDirective' || node.type === 'leafDirective'
      ? node.attributes?.id
      : undefined;
  if (typeof value !== 'string' || value.trim().length === 0) return undefined;
  let ancestor = owner === undefined ? undefined : parent;
  while (owner !== undefined && ancestor !== undefined && ancestor.name !== owner)
    ancestor = parents.get(ancestor);
  const scope =
    ancestor === undefined
      ? undefined
      : directiveExplicitId(ancestor, parents.get(ancestor), parents);
  // Scoped identities must satisfy the same bounded identifier contract as ordinary targets.
  // JSON frames the pair without delimiter ambiguity; full SHA-256 keeps every scope depth bounded.
  // The 71-character namespace cannot equal a literal authored id (maximum 64 characters).
  return typeof scope === 'string'
    ? `scoped-${createHash('sha256')
        .update(JSON.stringify([scope, value.trim()]))
        .digest('hex')}`
    : value.trim();
}

function sourceSegment(
  sourceMap: readonly SourceMapSegment[],
  start: number,
  end: number,
): SourceMapSegment | undefined {
  return sourceMap.find(
    (segment) => segment.generatedStart <= start && end <= segment.generatedEnd,
  );
}

function relativeSourcePath(sourceRoot: string, file: string): string {
  const relative = path.relative(sourceRoot, file);
  if (relative.length === 0 || relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new AgenticReportError({
      level: 'error',
      code: 'REVIEW_SOURCE_OUTSIDE_SOURCE',
      message: `Review source identity leaves the report source root: ${file}`,
      remediation: 'Keep every reviewable source and resource under the report source directory.',
      source: { file },
    });
  }
  return relative.split(path.sep).join('/');
}

function sourceRangeKey(source: {
  readonly file: string;
  readonly line: number;
  readonly column: number;
  readonly endLine: number;
  readonly endColumn: number;
}): string {
  return `${source.file}\0${source.line}\0${source.column}\0${source.endLine}\0${source.endColumn}`;
}

function targetId(value: string): string {
  return `rt-${createHash('sha256').update(value).digest('hex').slice(0, 32)}`;
}

function sha256(value: string): string {
  return `sha256:${createHash('sha256').update(value).digest('hex')}`;
}

function reviewTargetError(
  code: string,
  message: string,
  remediation: string,
  source: {
    readonly file: string;
    readonly line?: number;
    readonly column?: number;
    readonly endLine?: number;
    readonly endColumn?: number;
  },
): AgenticReportError {
  return new AgenticReportError({ level: 'error', code, message, remediation, source });
}

function compare(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}
