import path from 'node:path';

import { authoringRegistry, OUTPUT_FORMATS } from '../authoring/registry.js';
import type {
  InspectedExtension,
  InspectReportOptions,
  InspectReportResult,
  OutputFormat,
  ValidateReportOptions,
  ValidateReportResult,
} from '../contracts.js';
import { AgenticReportError, sanitizeDiagnostic, sanitizeTransportValue } from '../diagnostics.js';
import {
  prepareReport,
  validateRequestedFormat,
  validateRequestedUrl,
  type PreparedReport,
} from './prepare-report.js';
import { DEFAULT_MOTION_LEVEL } from '../page-motion.js';
import { validateSinceOption } from './compiler.js';
import {
  COMPOSITION_ANCHOR,
  compositionCueFrom,
  compositionFrame,
  compositionTime,
  compositionLineLabel,
} from '../composition.js';
import { isRegistryIdentity } from '../authoring/registry-identity.js';

export async function validateReport(
  options: ValidateReportOptions,
): Promise<ValidateReportResult> {
  const prepared = await prepareAnalysis(options);
  return sanitizeTransportValue({
    contractVersion: authoringRegistry.contract.major,
    projectPath: prepared.source.sourceRoot,
    entryPath: prepared.source.entryPath,
    format: prepared.format,
    runtimePlacement: prepared.runtimePlacement,
    warnings: prepared.warnings.map(sanitizeDiagnostic),
  });
}

interface Selection extends InspectReportOptions {
  readonly composition: string;
  readonly at?: string;
}

async function selectedComposition(options: unknown, id: string, at: string) {
  const prepared = await prepareAnalysis(options);
  const stages = prepared.variants[0].markdown.structure.compositions ?? [];
  const matches = stages.filter((stage) => stage.id === id);
  const [stage] = matches;
  if (!stage || matches.length !== 1)
    throw new AgenticReportError({
      level: 'error',
      code: stage ? 'COMPOSITION_AMBIGUOUS' : 'COMPOSITION_NOT_FOUND',
      message: `Expected a single composition named ${id}, found ${matches.length}.`,
      remediation:
        'Choose one of the composition ids in the primary page, giving duplicate stages distinct names.',
      details: { available: stages.map((s) => s.id) },
    });
  const { objects, ...composition } = stage;
  const seconds = at === 'final' ? Number.POSITIVE_INFINITY : compositionTime(at);
  const frame = compositionFrame(
    objects.map((o) => o.address),
    stage.cues.map(compositionCueFrom),
    seconds,
  );
  const state = {
    at,
    ...(Number.isFinite(seconds) ? { seconds } : {}),
    objects: objects.map((object) => {
      const current = frame.objects.get(object.address);
      if (!current) throw new Error('Incomplete composition state.');
      const owner = object.address.split(':')[0] ?? object.address;
      const annotation = frame.annotations.get(object.address);
      const lines = current.lines ?? annotation?.lines;
      return {
        ...object,
        content: current.content,
        revealed: current.visible && frame.objects.get(owner)?.visible === true,
        focus: current.focus,
        ...(lines === undefined
          ? {}
          : { sourceLines: compositionLineLabel(lines, object.lineStart) }),
        ...(current.expressionCue === undefined
          ? {}
          : { expression: current.expressionCue.expression }),
        ...(annotation === undefined ? {} : { annotation }),
      };
    }),
    connections: frame.connections,
    traces: frame.traces,
    travels: frame.travels,
    ...(frame.camera === undefined ? {} : { camera: frame.camera }),
  };
  return sanitizeTransportValue({
    contractVersion: authoringRegistry.contract.major,
    entryPath: prepared.source.entryPath,
    basis: 'source' as const,
    layout: 'unmeasured' as const,
    composition,
    state,
    warnings: prepared.warnings.map(sanitizeDiagnostic),
  });
}

export function inspectReport(options: Selection): ReturnType<typeof selectedComposition>;
export function inspectReport(options: InspectReportOptions): Promise<InspectReportResult>;
export async function inspectReport(
  options: InspectReportOptions | Selection,
): Promise<InspectReportResult | Awaited<ReturnType<typeof selectedComposition>>> {
  if (isRecord(options) && Object.hasOwn(options, 'composition')) {
    const descriptors = Object.getOwnPropertyDescriptors(options);
    const id: unknown = descriptors.composition?.value;
    const at: unknown = descriptors.at === undefined ? 'final' : descriptors.at.value;
    if (
      typeof id !== 'string' ||
      !isRegistryIdentity(id) ||
      typeof at !== 'string' ||
      (at !== 'final' && (!COMPOSITION_ANCHOR.test(at) || at.length > 40))
    )
      throw new AgenticReportError({
        level: 'error',
        code: 'ANALYSIS_OPTIONS_INVALID',
        message: 'Expected a composition id and an optional standalone moment.',
        remediation: 'Use a page composition id with seconds, a step like b2+1 or final.',
      });
    const { composition: _id, at: _at, ...rest } = descriptors;
    return selectedComposition(Object.defineProperties({}, rest), id, at);
  }
  const prepared = await prepareAnalysis(options);
  return sanitizeTransportValue({
    contractVersion: authoringRegistry.contract.major,
    projectPath: prepared.source.sourceRoot,
    entryPath: prepared.source.entryPath,
    output: {
      format: prepared.format,
      runtimePlacement: prepared.runtimePlacement,
    },
    sourceFiles: sourceInventory(prepared),
    structure: {
      layout: prepared.source.manifest.layout,
      motion: prepared.source.manifest.motion ?? DEFAULT_MOTION_LEVEL,
      ...prepared.variants[0].markdown.structure,
    },
    observed: {
      directives: [...prepared.observedDirectives],
      resources: { ...prepared.observedResources },
    },
    ...(prepared.source.extensions === undefined
      ? {}
      : { extensions: inspectedExtensions(prepared) }),
    ...(prepared.changes === undefined ? {} : { changes: prepared.changes }),
    catalog: {
      commands: Object.fromEntries(
        authoringRegistry.commands.map((command) => [command.id, command.description]),
      ),
      formats: [...authoringRegistry.output.formats],
      starters: authoringRegistry.examples
        .filter((example) => 'starter' in example)
        .map((example) => ({
          id: example.id,
          title: example.title,
          default: 'starter' in example && example.starter.default === true,
        })),
      capabilities: Object.fromEntries(
        authoringRegistry.capabilities.map((capability) => [capability.id, capability.description]),
      ),
      page: structuredClone(authoringRegistry.page),
    },
    warnings: prepared.warnings.map(sanitizeDiagnostic),
  });
}

async function prepareAnalysis(options: unknown) {
  const parsed = validateAnalysisOptions(options);
  return await prepareReport(parsed);
}

function validateAnalysisOptions(value: unknown): {
  readonly input: string;
  readonly format?: OutputFormat;
  readonly review?: string;
  readonly url?: string;
  readonly since?: string;
} {
  if (!isRecord(value)) throw analysisOptionsError();
  try {
    const keys = Reflect.ownKeys(value);
    if (
      !Object.hasOwn(value, 'input') ||
      keys.some((key) => !['input', 'format', 'review', 'url', 'since'].includes(String(key)))
    ) {
      throw analysisOptionsError();
    }
    const inputDescriptor = Object.getOwnPropertyDescriptor(value, 'input');
    const formatDescriptor = Object.getOwnPropertyDescriptor(value, 'format');
    const reviewDescriptor = Object.getOwnPropertyDescriptor(value, 'review');
    const urlDescriptor = Object.getOwnPropertyDescriptor(value, 'url');
    const sinceDescriptor = Object.getOwnPropertyDescriptor(value, 'since');
    if (
      sinceDescriptor !== undefined &&
      (!('value' in sinceDescriptor) || typeof sinceDescriptor.value !== 'string')
    )
      throw analysisOptionsError();
    if (
      inputDescriptor === undefined ||
      !('value' in inputDescriptor) ||
      (formatDescriptor !== undefined && !('value' in formatDescriptor)) ||
      (reviewDescriptor !== undefined && !('value' in reviewDescriptor)) ||
      (urlDescriptor !== undefined && !('value' in urlDescriptor))
    ) {
      throw analysisOptionsError();
    }
    const input: unknown = inputDescriptor.value;
    const review: unknown = reviewDescriptor?.value;
    if (typeof input !== 'string' || input.trim().length === 0 || input.includes('\0')) {
      throw analysisOptionsError();
    }
    const format = validateRequestedFormat(formatDescriptor?.value);
    const url = validateRequestedUrl(urlDescriptor?.value);
    if (review !== undefined && (typeof review !== 'string' || review.length === 0))
      throw analysisOptionsError();
    return {
      input,
      ...(format === undefined ? {} : { format }),
      ...(review === undefined ? {} : { review }),
      ...(url === undefined ? {} : { url }),
      ...(sinceDescriptor === undefined
        ? {}
        : { since: validateSinceOption(sinceDescriptor.value) }),
    };
  } catch (error) {
    if (error instanceof AgenticReportError) throw error;
    throw analysisOptionsError();
  }
}

function analysisOptionsError(): AgenticReportError {
  return new AgenticReportError({
    level: 'error',
    code: 'ANALYSIS_OPTIONS_INVALID',
    message:
      'Analysis options must contain an input and optional format, review, url and since values.',
    remediation:
      'Pass { input: string, format?: "single-file" | "directory", review?: string, url?: string, since?: string }.',
    details: { supportedFormats: OUTPUT_FORMATS },
  });
}

/** Расширения страницы глазами автора: что объявлено, где лежит, что принимает и сколько раз стоит. */
function inspectedExtensions(prepared: PreparedReport): InspectedExtension[] {
  const uses = new Map((prepared.extensions ?? []).map((entry) => [entry.name, entry.uses]));
  return (prepared.source.extensions?.extensions ?? []).map((extension) => ({
    name: extension.name,
    kind: extension.kind,
    manifest: path
      .relative(prepared.source.sourceRoot, extension.manifestPath)
      .split(path.sep)
      .join('/'),
    description: extension.description,
    uses: uses.get(extension.name) ?? 0,
    ...(extension.kind === 'block' || extension.kind === 'provider'
      ? { attributes: Object.keys(extension.attributes) }
      : {}),
    ...(extension.kind === 'effect'
      ? {
          targets: extension.targets.map(
            (target) => `${target.directive}.${target.attribute}=${target.values.join('|')}`,
          ),
        }
      : {}),
  }));
}

function sourceInventory(prepared: PreparedReport): string[] {
  return [
    ...new Set(
      [...prepared.source.sourceFiles, ...prepared.resourceSourceFiles].map((file) =>
        path.relative(prepared.source.sourceRoot, file).split(path.sep).join('/'),
      ),
    ),
  ].sort(compareNames);
}

function compareNames(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
