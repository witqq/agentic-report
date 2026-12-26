import { resolveStripAddress } from '../strip-model.js';
import { reviewSubjectKey } from './contract.js';
import type {
  ReviewArtifact,
  ReviewBinding,
  ReviewMedia,
  ReviewSelectionBoundary,
  ReviewThread,
  ReviewThreadSegment,
  ReviewTargetManifest,
  ReviewTargetReference,
} from './contract.js';

export interface ResolvedReviewThread {
  readonly thread: ReviewThread;
  readonly binding: ReviewBinding;
  readonly currentTarget?: ReviewTargetReference;
  readonly segments: readonly ResolvedReviewSegment[];
}
export interface ResolvedReviewSegment {
  readonly segment: ReviewThreadSegment;
  readonly binding: ReviewBinding;
  readonly currentTarget?: ReviewTargetReference;
  readonly selection?: ResolvedReviewSelection;
  readonly currentMedia?: ReviewMedia;
}
export interface ResolvedReviewSelection {
  readonly start: ResolvedReviewSelectionBoundary;
  readonly end: ResolvedReviewSelectionBoundary;
}
export interface ResolvedReviewSelectionBoundary {
  readonly boundary: ReviewSelectionBoundary;
  readonly binding: ReviewBinding;
  readonly currentTarget?: ReviewTargetReference;
}

export interface ResolvedReviewArtifact {
  readonly reportStatus: 'exact' | 'stale';
  readonly threads: readonly ResolvedReviewThread[];
}

/** Project a prior discussion onto this revision without changing its stored segment. */
export function resolvedSubject(
  part: ResolvedReviewSegment,
): Pick<ReviewThreadSegment, 'target' | 'selection' | 'media'> | undefined {
  const target = part.currentTarget;
  if (!target || part.binding === 'missing' || part.binding === 'ambiguous') return;
  if (part.currentMedia) return { target, media: part.currentMedia };
  const old = part.segment.selection;
  if (!old) return { target };
  const start = part.selection?.start.currentTarget;
  const end = part.selection?.end.currentTarget;
  if (!start || !end) return;
  return {
    target,
    selection: {
      start: { target: start, offset: old.start.offset },
      end: { target: end, offset: old.end.offset },
      quote: old.quote,
    },
  };
}

export function bindReviewArtifact(
  artifact: ReviewArtifact,
  manifest: ReviewTargetManifest,
): ResolvedReviewArtifact {
  const reportStatus = artifact.report.revision === manifest.reportRevision ? 'exact' : 'stale';
  const threads = artifact.threads.map((thread): ResolvedReviewThread => {
    const segments = thread.segments.map((segment): ResolvedReviewSegment => {
      const exact = segment.reportRevision === manifest.reportRevision;
      if (segment.media) return bindMedia(segment, segment.media, manifest, exact);
      const primary = bindTarget(
        segment.target,
        manifest.targets,
        segment.reportRevision === manifest.reportRevision ? 'exact' : 'stale',
      );
      if (segment.selection === undefined) return { segment, ...primary };
      const start = bindSelectionBoundary(
        segment.selection.start,
        manifest.targets,
        segment.reportRevision === manifest.reportRevision ? 'exact' : 'stale',
      );
      const end = bindSelectionBoundary(
        segment.selection.end,
        manifest.targets,
        segment.reportRevision === manifest.reportRevision ? 'exact' : 'stale',
      );
      return {
        segment,
        binding: combinedBinding([primary.binding, start.binding, end.binding]),
        ...(start.currentTarget === undefined ? {} : { currentTarget: start.currentTarget }),
        selection: { start, end },
      };
    });
    const latest = segments.at(-1);
    return {
      thread,
      binding: latest?.binding ?? 'missing',
      ...(latest?.currentTarget === undefined ? {} : { currentTarget: latest.currentTarget }),
      segments,
    };
  });
  // Several histories may now point at the same subject. Keep an existing
  // current discussion usable, but never pick a prior one by import order.
  const subjects = new Map<string, number[]>();
  for (const [index, thread] of threads.entries()) {
    const latest =
      thread.segments.find((part) => part.segment.reportRevision === manifest.reportRevision) ??
      thread.segments.at(-1);
    const subject = latest && resolvedSubject(latest);
    if (!subject) continue;
    const key = reviewSubjectKey(subject);
    const group = subjects.get(key) ?? [];
    group.push(index);
    subjects.set(key, group);
  }
  for (const group of subjects.values()) {
    if (group.length < 2) continue;
    for (const index of group) {
      const entry = threads[index];
      const last = entry?.segments.at(-1);
      if (
        !entry ||
        !last ||
        entry.segments.some((part) => part.segment.reportRevision === manifest.reportRevision)
      )
        continue;
      threads[index] = {
        thread: entry.thread,
        binding: 'ambiguous',
        segments: [...entry.segments.slice(0, -1), { segment: last.segment, binding: 'ambiguous' }],
      };
    }
  }
  return { reportStatus, threads };
}

function bindMedia(
  segment: ReviewThreadSegment,
  media: ReviewMedia,
  manifest: ReviewTargetManifest,
  exact: boolean,
): ResolvedReviewSegment {
  const old = segment.target;
  // A source line can be reused for a different image or video. Never fall back
  // to its position when the named owner or its resource has disappeared.
  const candidates = manifest.targets.filter(
    (t) =>
      t.kind === old.kind &&
      (old.stableKey !== undefined ||
        (t.stableKey === undefined && t.mediaSource === old.mediaSource)),
  );
  const matched = bindTarget(old, candidates, exact ? 'exact' : 'stale', true);
  const target = matched.currentTarget;
  if (!target) return { segment, binding: matched.binding };
  if ('scene' in media) {
    const model = manifest.strips?.[target.id];
    if (!model) return { segment, binding: 'missing' };
    const resolved = resolveStripAddress(model, media, exact);
    if (resolved.status !== 'matched') return { segment, binding: resolved.status };
    const moved =
      resolved.address.frame !== media.frame ||
      resolved.address.at !== media.at ||
      resolved.address.time !== media.time ||
      resolved.address.progress !== media.progress;
    return {
      segment,
      binding: !exact && moved ? 'changed' : matched.binding,
      currentTarget: target,
      currentMedia: resolved.address,
    };
  }
  if (
    !target.mediaSource ||
    target.mediaSource !== old.mediaSource ||
    ('object' in media && media.object !== target.region) ||
    ('image' in media && media.image !== target.mediaSource)
  )
    return { segment, binding: 'missing' };
  return { segment, ...matched, currentMedia: media };
}

function bindSelectionBoundary(
  boundary: ReviewSelectionBoundary,
  currentTargets: readonly ReviewTargetReference[],
  reportStatus: 'exact' | 'stale',
): ResolvedReviewSelectionBoundary {
  return { boundary, ...bindTarget(boundary.target, currentTargets, reportStatus) };
}

function combinedBinding(bindings: readonly ReviewBinding[]): ReviewBinding {
  for (const candidate of ['ambiguous', 'missing', 'changed', 'exact'] as const)
    if (bindings.includes(candidate)) return candidate;
  return 'missing';
}

function bindTarget(
  prior: ReviewTargetReference,
  currentTargets: readonly ReviewTargetReference[],
  reportStatus: 'exact' | 'stale',
  media = false,
): { readonly binding: ReviewBinding; readonly currentTarget?: ReviewTargetReference } {
  const sameId = currentTargets.find((target) => target.id === prior.id);
  if (reportStatus === 'exact') {
    return sameId !== undefined && equivalentTarget(sameId, prior)
      ? { binding: 'exact', currentTarget: sameId }
      : { binding: 'missing' };
  }

  if (prior.stableKey !== undefined) {
    const key = prior.stableKey;
    const fragment = key.startsWith('fragment:');
    if (fragment && key.includes(':ambiguous:')) return { binding: 'ambiguous' };
    // The scope survives a transition between a single block and a longer passage.
    // Across that boundary only an exact text match can identify the original block.
    const [scope] = key.split('.', 1);
    const stable = currentTargets.filter(
      (target) =>
        target.stableKey === key ||
        (fragment &&
          target.fingerprint === prior.fingerprint &&
          (target.stableKey === scope || target.stableKey?.startsWith(`${scope}.`))),
    );
    if (stable.length > 1) return { binding: 'ambiguous' };
    const target = stable[0];
    if (target !== undefined) {
      return {
        binding: target.fingerprint === prior.fingerprint ? 'exact' : 'changed',
        currentTarget: target,
      };
    }
    if (fragment || media) return { binding: 'missing' };
  }

  if (media) {
    const sameFile = currentTargets.filter((target) => target.source.file === prior.source.file);
    const matches = sameFile.length > 0 ? sameFile : currentTargets;
    const unchanged = matches.filter((target) => target.fingerprint === prior.fingerprint);
    const unique = unchanged.length > 0 ? unchanged : matches;
    const target = unique[0];
    return unique.length > 1
      ? { binding: 'ambiguous' }
      : target
        ? { binding: unchanged.length ? 'exact' : 'changed', currentTarget: target }
        : { binding: 'missing' };
  }

  const sameOrigin = currentTargets.filter(
    (target) => target.kind === prior.kind && equivalentSourceStart(target, prior),
  );
  if (sameOrigin.length === 1) {
    const target = sameOrigin[0];
    if (target === undefined) return { binding: 'missing' };
    return {
      binding: target.fingerprint === prior.fingerprint ? 'exact' : 'changed',
      currentTarget: target,
    };
  }
  if (sameOrigin.length > 1) return { binding: 'ambiguous' };

  const sameFile = currentTargets.filter(
    (target) =>
      target.kind === prior.kind &&
      target.fingerprint === prior.fingerprint &&
      target.source.file === prior.source.file,
  );
  if (sameFile.length === 1) {
    const target = sameFile[0];
    return target === undefined
      ? { binding: 'missing' }
      : { binding: 'exact', currentTarget: target };
  }
  if (sameFile.length > 1) return { binding: 'ambiguous' };

  if (currentTargets.some((target) => target.source.file === prior.source.file)) {
    return { binding: 'missing' };
  }

  const sameContent = currentTargets.filter(
    (target) => target.kind === prior.kind && target.fingerprint === prior.fingerprint,
  );
  if (sameContent.length === 1) {
    const target = sameContent[0];
    return target === undefined
      ? { binding: 'missing' }
      : { binding: 'exact', currentTarget: target };
  }
  if (sameContent.length > 1) return { binding: 'ambiguous' };
  return { binding: 'missing' };
}

/** A compiler target and its parsed JSON may have different property order. */
export function equivalentTarget(
  left: ReviewTargetReference,
  right: ReviewTargetReference,
): boolean {
  return (
    left.id === right.id &&
    left.kind === right.kind &&
    left.fingerprint === right.fingerprint &&
    left.stableKey === right.stableKey &&
    left.mediaSource === right.mediaSource &&
    left.region === right.region &&
    equivalentSource(left, right)
  );
}

function equivalentSource(left: ReviewTargetReference, right: ReviewTargetReference): boolean {
  return (
    left.source.file === right.source.file &&
    left.source.line === right.source.line &&
    left.source.column === right.source.column &&
    left.source.endLine === right.source.endLine &&
    left.source.endColumn === right.source.endColumn
  );
}

function equivalentSourceStart(left: ReviewTargetReference, right: ReviewTargetReference): boolean {
  return (
    left.source.file === right.source.file &&
    left.source.line === right.source.line &&
    left.source.column === right.source.column
  );
}
