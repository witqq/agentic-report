import { createHash } from 'node:crypto';
import { access, readFile, realpath, stat } from 'node:fs/promises';
import type { BigIntStats } from 'node:fs';
import path from 'node:path';

import matter from 'gray-matter';
import { parse as parseYaml } from 'yaml';
import type { ZodIssue } from 'zod';

import { authoringRegistry, STILL_IMAGE_EXTENSIONS } from '../authoring/registry.js';
import { normalizePackageRelativePosixReference } from '../authoring/local-reference.js';
import {
  ReportManifestSchema,
  ReportManifestInputSchema,
  type BuildManifestDefaults,
  type LocalizedSourceDocument,
  type SourceDocument,
  type SourceLocation,
  type SourceMapSegment,
  type SourceVariantDocument,
} from '../contracts.js';
import { AgenticReportError } from '../diagnostics.js';
import { supportedPackageLocale } from '../localization.js';
import { loadExtensions, type LoadedExtensions } from '../extensions/load.js';
import { loadPageData, type PageData } from './load-data.js';
import { loadTheme, type LoadedTheme } from './load-theme.js';
import { sourceLocationFromOffsets } from './source-map.js';

interface MetadataOrigin {
  readonly file: string;
  readonly text: string;
}

interface ManifestDocument {
  readonly data: Record<string, unknown>;
  readonly origin?: MetadataOrigin;
}

const ENTRY_CANDIDATES = ['report.md', 'index.md'] as const;
const MANIFEST_CANDIDATES = [
  'agentic-report.yaml',
  'agentic-report.yml',
  'agentic-report.json',
] as const;
const INCLUDE_PATTERN = /\{\{include:\s*([^}\n]+?)\s*\}\}/g;

const MANIFEST_DEFAULT_KEYS = ['topbar', 'schemeToggle', 'themeSwitcher', 'review'] as const;

/** Validates caller policy independently, before reading source and before authored keys can mask it. */
function validateManifestDefaults(value: unknown): BuildManifestDefaults {
  if (value === undefined) return {};
  const invalid = () =>
    new AgenticReportError({
      level: 'error',
      code: 'INVALID_MANIFEST_DEFAULTS',
      message:
        'Manifest defaults must be an object containing only supported boolean control fields.',
      remediation:
        'Use only topbar, schemeToggle, themeSwitcher, and review with boolean values; omit unspecified fields.',
    });
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw invalid();
  const prototype: unknown = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) throw invalid();
  if (
    Reflect.ownKeys(value).some((key) => !MANIFEST_DEFAULT_KEYS.some((allowed) => key === allowed))
  )
    throw invalid();
  const parsed = ReportManifestInputSchema.safeParse(value);
  if (!parsed.success) throw invalid();
  const defaults: Partial<Record<(typeof MANIFEST_DEFAULT_KEYS)[number], boolean>> = {};
  for (const key of MANIFEST_DEFAULT_KEYS) {
    const selected = parsed.data[key];
    if (selected !== undefined) defaults[key] = selected;
  }
  return defaults;
}

export async function loadSource(
  input: string,
  manifestDefaults?: BuildManifestDefaults,
): Promise<SourceDocument> {
  const defaults = validateManifestDefaults(manifestDefaults);
  const resolvedInput = path.resolve(input);
  const inputStat = await statOrInputError(resolvedInput);
  const entryPath = inputStat.isDirectory()
    ? await resolveLocalPath(
        resolvedInput,
        path.basename(
          await findRequiredFile(resolvedInput, ENTRY_CANDIDATES, 'SOURCE_ENTRY_NOT_FOUND'),
        ),
        'SOURCE_ENTRY_OUTSIDE_SOURCE',
      )
    : await realpath(resolvedInput);
  const sourceRoot = path.dirname(entryPath);
  const {
    theme: loadedTheme,
    extensions,
    ...primary
  } = await loadSourceEntry(entryPath, sourceRoot, true, defaults);
  if (loadedTheme === undefined) throw new Error('The primary entry resolved no theme.');
  const theme = loadedTheme.theme;
  const declared = primary.manifest.localizations;
  const primaryLocale = supportedPackageLocale(primary.manifest.language);
  if (declared === undefined) {
    return {
      ...primary,
      theme,
      ...(extensions === undefined ? {} : { extensions }),
      locale: primaryLocale ?? 'en',
      localizations: [],
    };
  }
  if (primaryLocale === undefined) {
    throw localizationError(
      'A multilingual report primary language must be English or Russian.',
      'Set language to en or ru, or remove localizations from this single-language report.',
      primary.entryPath,
    );
  }
  const entries = Object.entries(declared).filter(
    (entry): entry is ['en' | 'ru', string] => entry[1] !== undefined,
  );
  if (entries.length === 0) {
    throw localizationError(
      'Report localizations must declare at least one alternate entry.',
      'Add localizations.en or localizations.ru, or remove the empty localizations object.',
      primary.entryPath,
    );
  }
  if (entries.some(([locale]) => locale === primaryLocale)) {
    throw localizationError(
      `Report localizations repeat the primary ${primaryLocale} locale.`,
      'Keep the primary language in the main entry and declare only alternate locales.',
      primary.entryPath,
    );
  }

  const localizations: LocalizedSourceDocument[] = [];
  const identities = [await stat(entryPath, { bigint: true })];
  for (const [locale, reference] of entries) {
    const localizedEntry = await resolveLocalPath(
      sourceRoot,
      reference,
      'LOCALIZATION_OUTSIDE_SOURCE',
    );
    if (!localizedEntry.endsWith('.md')) {
      throw localizationError(
        `Localized entry must be Markdown: ${reference}`,
        'Use a confined .md entry for each localization.',
        primary.entryPath,
      );
    }
    const localizedStat = await statOrLocalizationError(localizedEntry, reference);
    if (!localizedStat.isFile()) {
      throw localizationError(
        `Localized entry is not an ordinary file: ${reference}`,
        'Use a regular Markdown file under the primary source root.',
        localizedEntry,
      );
    }
    if (
      identities.some(
        (identity) => identity.dev === localizedStat.dev && identity.ino === localizedStat.ino,
      )
    ) {
      throw localizationError(
        `Localized entry aliases another report entry: ${reference}`,
        'Use a distinct Markdown file for every locale.',
        localizedEntry,
      );
    }
    identities.push(localizedStat);
    const loaded = await loadSourceEntry(localizedEntry, sourceRoot, false);
    if (supportedPackageLocale(loaded.manifest.language) !== locale) {
      throw localizationError(
        `Localized entry ${reference} does not declare language ${locale}.`,
        `Set its language frontmatter to ${locale} or remove the mismatched declaration.`,
        localizedEntry,
      );
    }
    localizations.push({
      ...loaded,
      ...(primary.data === undefined
        ? {}
        : {
            data: primary.data,
            sourceFiles: [
              ...new Set([...loaded.sourceFiles, ...primary.data.files.map((item) => item.file)]),
            ],
            sourceDigests: [
              ...loaded.sourceDigests,
              ...dataDigests(primary.data).filter(
                (digest) => !loaded.sourceDigests.some((known) => known.file === digest.file),
              ),
            ],
          }),
      manifest: localizedManifest(primary.manifest, loaded.manifest),
      locale,
    });
  }

  return {
    ...primary,
    theme,
    ...(extensions === undefined ? {} : { extensions }),
    sourceFiles: [
      ...new Set([primary.sourceFiles, ...localizations.map((item) => item.sourceFiles)].flat()),
    ],
    locale: primaryLocale,
    localizations,
  };
}

async function loadSourceEntry(
  entryPath: string,
  sourceRoot: string,
  includeProjectManifest: boolean,
  manifestDefaults: BuildManifestDefaults = {},
): Promise<
  SourceVariantDocument & {
    readonly theme?: LoadedTheme;
    readonly extensions?: LoadedExtensions;
  }
> {
  const raw = await readFile(entryPath, 'utf8');
  const parsed = parseFrontmatter(raw, entryPath);
  const manifestDocument = includeProjectManifest
    ? await readOptionalManifest(sourceRoot)
    : { data: {} };
  const frontmatterOrigin: MetadataOrigin = { file: entryPath, text: raw };
  const frontmatterData = requireMetadataRecord(parsed.data, frontmatterOrigin, 'frontmatter');
  if (!includeProjectManifest) assertLocalizedMetadata(frontmatterData, frontmatterOrigin);
  const merged: Record<string, unknown> = {
    ...manifestDefaults,
    ...mergeManifestData(manifestDocument.data, frontmatterData),
  };
  const headingTitle = /^#\s+(.+)$/m.exec(parsed.content)?.[1]?.trim();
  const withDerivedTitle =
    merged.title === undefined && headingTitle !== undefined
      ? { ...merged, title: headingTitle }
      : merged;
  const manifestResult = ReportManifestSchema.safeParse(withDerivedTitle);

  if (!manifestResult.success) {
    const firstIssue = manifestResult.error.issues[0];
    throw new AgenticReportError({
      level: 'error',
      code: 'INVALID_MANIFEST',
      message: manifestIssueMessage(firstIssue),
      remediation: manifestIssueRemediation(firstIssue),
      source: metadataIssueLocation(
        manifestResult.error.issues[0],
        manifestDocument,
        frontmatterData,
        frontmatterOrigin,
      ),
      details: { issues: manifestResult.error.issues },
    });
  }

  if (manifestResult.data.image !== undefined) {
    const imageOrigin = metadataPathComesFrom(frontmatterData, ['image'])
      ? frontmatterOrigin
      : (manifestDocument.origin ?? frontmatterOrigin);
    await assertSocialImage(
      sourceRoot,
      manifestResult.data.image,
      metadataPathLocation(imageOrigin, ['image']),
    );
  }

  const theme = includeProjectManifest
    ? await loadTheme(
        manifestResult.data.theme,
        themeDeclaration(
          metadataPathComesFrom(frontmatterData, ['theme'])
            ? { file: entryPath, text: raw, frontmatter: parsed.matter }
            : manifestDocument.origin === undefined
              ? { file: entryPath, text: raw, frontmatter: parsed.matter }
              : { file: manifestDocument.origin.file, text: manifestDocument.origin.text },
        ),
        sourceRoot,
        resolveLocalPath,
      )
    : undefined;

  const declaredExtensions = manifestResult.data.extensions;
  const extensions =
    includeProjectManifest && declaredExtensions !== undefined
      ? await loadExtensions(declaredExtensions, sourceRoot, {
          location: metadataPathLocation(
            metadataPathComesFrom(frontmatterData, ['extensions'])
              ? frontmatterOrigin
              : (manifestDocument.origin ?? frontmatterOrigin),
            ['extensions'],
          ),
        })
      : undefined;

  const declaredData = manifestResult.data.data;
  const data =
    includeProjectManifest && declaredData !== undefined
      ? await loadPageData(
          declaredData,
          sourceRoot,
          metadataPathLocation(
            metadataPathComesFrom(frontmatterData, ['data'])
              ? frontmatterOrigin
              : (manifestDocument.origin ?? frontmatterOrigin),
            ['data'],
          ),
          resolveLocalPath,
        )
      : undefined;

  const expanded = await expandPartials(
    parsed.content,
    sourceRoot,
    new Set([entryPath]),
    0,
    entryPath,
    raw,
    raw.length - parsed.content.length,
  );
  const themeFiles = theme?.files ?? [];
  // Файлы расширений страницы (манифесты, шаблоны, стили, модули, ресурсы островов) входят в ревизию:
  // изменённый шаблон меняет страницу, и прежнее ревью не должно считаться точным.
  const extensionDigests = await Promise.all(
    (extensions?.files ?? []).map(async (file) => ({
      file,
      sha256: createHash('sha256')
        .update(await readFile(file))
        .digest('hex'),
    })),
  );
  return {
    entryPath,
    sourceRoot,
    sourceFiles: [
      ...new Set([
        entryPath,
        ...(manifestDocument.origin === undefined ? [] : [manifestDocument.origin.file]),
        ...expanded.sourceFiles,
        ...themeFiles.map((themeFile) => themeFile.file),
        ...(extensions?.files ?? []),
        ...(data?.files.map((dataFile) => dataFile.file) ?? []),
      ]),
    ],
    markdown: expanded.markdown,
    manifest: manifestResult.data,
    sourceMap: expanded.sourceMap,
    sourceDigests: [
      ...sourceDigests(entryPath, raw, manifestDocument.origin, expanded.sourceMap, [
        ...themeFiles,
        ...(data?.files ?? []),
      ]),
      ...extensionDigests,
    ],
    ...(theme === undefined ? {} : { theme }),
    ...(extensions === undefined ? {} : { extensions }),
    ...(data === undefined ? {} : { data }),
  };
}

/**
 * Где объявлена тема: во frontmatter — YAML между разделителями, в манифесте — весь файл. Путь до
 * поля всегда `theme`: по нему диагностики темы во frontmatter указывают на её строку.
 */
function themeDeclaration(
  origin:
    | { readonly file: string; readonly text: string; readonly frontmatter: string }
    | { readonly file: string; readonly text: string; readonly frontmatter?: never },
) {
  if (origin.frontmatter === undefined)
    return {
      file: origin.file,
      text: origin.text,
      yamlStart: 0,
      yamlText: origin.text,
      path: ['theme'],
    };
  const yamlStart = origin.text.startsWith('---') ? 3 : 0;
  return {
    file: origin.file,
    text: origin.text,
    yamlStart,
    yamlText: origin.frontmatter,
    path: ['theme'],
  };
}

/**
 * Превью страницы проверяется у поля, которое его объявило: тип и существование файла — это ошибки
 * метаданных, и автору нужна строка манифеста, а не путь к файлу, которого, возможно, нет.
 */
async function assertSocialImage(
  sourceRoot: string,
  image: string,
  source: SourceLocation,
): Promise<void> {
  if (!STILL_IMAGE_EXTENSIONS.has(path.extname(image).toLowerCase())) {
    throw new AgenticReportError({
      level: 'error',
      code: 'INVALID_SOCIAL_IMAGE',
      message: `The social image must be a .png, .jpg, .jpeg, .webp, .gif, or .avif file: ${image}`,
      remediation: 'Point image at a local raster preview image under the source directory.',
      source,
      details: { image },
    });
  }
  const imagePath = await resolveLocalPath(sourceRoot, image, 'ASSET_OUTSIDE_SOURCE');
  const imageStat = await stat(imagePath).catch(() => undefined);
  if (imageStat === undefined || !imageStat.isFile()) {
    throw new AgenticReportError({
      level: 'error',
      code: 'INVALID_SOCIAL_IMAGE',
      message: `The social image is not a readable file under the source directory: ${image}`,
      remediation: 'Add the preview image under the source directory or fix the image path.',
      source,
      details: { image, target: imagePath },
    });
  }
}

function assertLocalizedMetadata(data: Record<string, unknown>, origin: MetadataOrigin): void {
  const allowed = new Set(['contractVersion', 'title', 'description', 'language']);
  const unsupported = Object.keys(data).filter((key) => !allowed.has(key));
  if (unsupported.length === 0) return;
  throw localizationError(
    `Localized entry has primary-owned metadata: ${unsupported.join(', ')}.`,
    'Keep layout, theme, scheme, output, attribution, and localizations in the primary entry.',
    origin.file,
  );
}

function localizedManifest(
  primary: SourceDocument['manifest'],
  localized: SourceDocument['manifest'],
): SourceDocument['manifest'] {
  const {
    localizations: _localizations,
    title: _title,
    description: _description,
    language: _language,
    ...shared
  } = primary;
  return {
    ...shared,
    language: localized.language,
    ...(localized.title === undefined ? {} : { title: localized.title }),
    ...(localized.description === undefined ? {} : { description: localized.description }),
  };
}

async function statOrLocalizationError(file: string, reference: string): Promise<BigIntStats> {
  try {
    return await stat(file, { bigint: true });
  } catch (error) {
    throw new AgenticReportError(
      {
        level: 'error',
        code: 'LOCALIZATION_READ_FAILED',
        message: `Could not read localized entry: ${reference}`,
        remediation: 'Add the declared Markdown file under the primary source root.',
        source: { file },
      },
      { cause: error },
    );
  }
}

function localizationError(message: string, remediation: string, file: string): AgenticReportError {
  return new AgenticReportError({
    level: 'error',
    code: 'INVALID_LOCALIZATION',
    message,
    remediation,
    source: { file },
  });
}

function dataDigests(
  data: PageData,
): readonly { readonly file: string; readonly sha256: string }[] {
  return data.files.map((dataFile) => ({
    file: dataFile.file,
    sha256: createHash('sha256').update(dataFile.text).digest('hex'),
  }));
}

function sourceDigests(
  entryPath: string,
  entryText: string,
  manifestOrigin: MetadataOrigin | undefined,
  sourceMap: readonly SourceMapSegment[],
  themeFiles: readonly MetadataOrigin[] = [],
): readonly { readonly file: string; readonly sha256: string }[] {
  const sources = new Map<string, string>([[entryPath, entryText]]);
  if (manifestOrigin !== undefined) sources.set(manifestOrigin.file, manifestOrigin.text);
  for (const themeFile of themeFiles) sources.set(themeFile.file, themeFile.text);
  for (const segment of sourceMap) sources.set(segment.sourceFile, segment.sourceText);
  return [...sources].map(([file, text]) => ({
    file,
    sha256: createHash('sha256').update(text).digest('hex'),
  }));
}

async function statOrInputError(input: string): Promise<Awaited<ReturnType<typeof stat>>> {
  try {
    return await stat(input);
  } catch (error) {
    throw new AgenticReportError(
      {
        level: 'error',
        code: 'INPUT_NOT_FOUND',
        message: `Input does not exist: ${input}`,
        remediation:
          'Pass an existing Markdown file or a directory containing report.md or index.md.',
        source: { file: input },
      },
      { cause: error },
    );
  }
}

async function findRequiredFile(
  directory: string,
  candidates: readonly string[],
  code: string,
): Promise<string> {
  for (const candidate of candidates) {
    const candidatePath = path.join(directory, candidate);
    try {
      await access(candidatePath);
      return candidatePath;
    } catch {
      // Continue through the bounded candidate list.
    }
  }

  throw new AgenticReportError({
    level: 'error',
    code,
    message: `No report entry found in ${directory}.`,
    remediation: `Create one of: ${candidates.join(', ')}.`,
    source: { file: directory },
  });
}

async function readOptionalManifest(sourceRoot: string): Promise<ManifestDocument> {
  for (const candidate of MANIFEST_CANDIDATES) {
    const manifestPath = path.join(sourceRoot, candidate);
    try {
      const confinedManifestPath = await resolveLocalPath(
        sourceRoot,
        candidate,
        'MANIFEST_OUTSIDE_SOURCE',
      );
      const contents = await readFile(confinedManifestPath, 'utf8');
      const parsed: unknown = candidate.endsWith('.json')
        ? JSON.parse(contents)
        : parseYaml(contents);
      const origin = { file: confinedManifestPath, text: contents };
      return { data: requireMetadataRecord(parsed, origin, 'manifest'), origin };
    } catch (error) {
      if (isMissingFileError(error)) {
        continue;
      }
      if (error instanceof AgenticReportError) {
        throw error;
      }
      throw new AgenticReportError(
        {
          level: 'error',
          code: 'MANIFEST_READ_FAILED',
          message: `Could not read manifest ${manifestPath}.`,
          remediation: 'Fix its JSON/YAML syntax or remove the invalid manifest.',
          source: metadataParseErrorLocation(error, manifestPath, await readText(manifestPath)),
        },
        { cause: error },
      );
    }
  }
  return { data: {} };
}

function mergeManifestData(
  baseValue: Record<string, unknown>,
  overrideValue: Record<string, unknown>,
): Record<string, unknown> {
  const baseOutput = requireOutputRecord(baseValue, 'manifest');
  const overrideOutput = requireOutputRecord(overrideValue, 'frontmatter');
  return {
    ...baseValue,
    ...overrideValue,
    output: {
      ...baseOutput,
      ...overrideOutput,
    },
  };
}

function requireMetadataRecord(
  value: unknown,
  origin: MetadataOrigin,
  label: string,
): Record<string, unknown> {
  if (value === undefined) {
    return {};
  }
  if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
    const record = value as Record<string, unknown>;
    requireOutputRecord(record, label, origin);
    return record;
  }
  throw new AgenticReportError({
    level: 'error',
    code: 'INVALID_MANIFEST',
    message: `Report ${label} must be an object.`,
    remediation: 'Run `agentic-report schema` and use key-value metadata.',
    source: firstContentLocation(origin),
  });
}

function requireOutputRecord(
  value: Record<string, unknown>,
  label: string,
  origin?: MetadataOrigin,
): Record<string, unknown> {
  if (!Object.hasOwn(value, 'output')) {
    return {};
  }
  const output = value.output;
  if (typeof output === 'object' && output !== null && !Array.isArray(output)) {
    return output as Record<string, unknown>;
  }
  throw new AgenticReportError({
    level: 'error',
    code: 'INVALID_MANIFEST',
    message: `Report ${label} output must be an object.`,
    remediation: 'Run `agentic-report schema` and use output key-value fields.',
    ...(origin === undefined ? {} : { source: metadataPathLocation(origin, ['output']) }),
  });
}

const MANIFEST_FIELD_NAMES = authoringRegistry.manifestFields.map((field) => field.name);

/**
 * Names the metadata the schema could not accept. A refusal that only says "invalid metadata" makes
 * the author read the whole schema to find a word the product already holds.
 */
function manifestIssueMessage(issue: ZodIssue | undefined): string {
  if (issue?.path[0] === 'contractVersion')
    return `Unsupported source contractVersion. This compiler reads version ${authoringRegistry.contract.major}.`;
  const unrecognized = unrecognizedManifestKeys(issue);
  if (unrecognized.length > 0) {
    return `Report metadata has ${unrecognized.length === 1 ? 'an unknown key' : 'unknown keys'}: ${unrecognized.join(', ')}.`;
  }
  const choice = invalidManifestChoice(issue);
  if (choice !== undefined)
    return `Report metadata ${choice.field} has a value outside its domain.`;
  return 'Invalid report metadata.';
}

/** Поле с закрытым набором значений и сам набор: автору нужно слово, а не ссылка на всю схему. */
function invalidManifestChoice(
  issue: ZodIssue | undefined,
): { readonly field: string; readonly values: readonly string[] } | undefined {
  if (issue === undefined || issue.code !== 'invalid_value' || issue.path.length === 0)
    return undefined;
  return { field: issue.path.join('.'), values: issue.values.map((value) => String(value)) };
}

/**
 * Proposes a replacement only when one registered field is close enough to be what the author meant;
 * otherwise it lists what is accepted rather than inventing a confident guess.
 */
function manifestIssueRemediation(issue: ZodIssue | undefined): string {
  if (issue?.path[0] === 'contractVersion')
    return `Use contractVersion: ${authoringRegistry.contract.major} or omit it. Use layout for flow diagrams. In sections use media="natural" for rectangular images and transition="reveal" for one-time entrances.`;
  const unrecognized = unrecognizedManifestKeys(issue);
  if (unrecognized.length === 0) {
    const choice = invalidManifestChoice(issue);
    if (choice !== undefined) return `Set ${choice.field} to one of: ${choice.values.join(', ')}.`;
    return 'Run `agentic-report schema` and update the manifest or frontmatter.';
  }
  const [first] = unrecognized;
  const nearest = first === undefined ? undefined : nearestManifestField(first);
  if (nearest !== undefined) {
    return `Use ${nearest} instead of ${first}, or run \`agentic-report schema\` for the complete manifest.`;
  }
  return `Accepted keys are ${MANIFEST_FIELD_NAMES.join(', ')}; run \`agentic-report schema\` for their shapes.`;
}

function unrecognizedManifestKeys(issue: ZodIssue | undefined): readonly string[] {
  if (issue === undefined || issue.code !== 'unrecognized_keys') return [];
  return issue.keys.filter((key): key is string => typeof key === 'string');
}

/**
 * Edit distance stays below a third of the written key, so a typo resolves and an unrelated word
 * does not: the author must not be sent to a field they never meant.
 */
function nearestManifestField(key: string): string | undefined {
  let best: { readonly name: string; readonly distance: number } | undefined;
  for (const name of MANIFEST_FIELD_NAMES) {
    const distance = editDistance(key.toLowerCase(), name.toLowerCase());
    if (best === undefined || distance < best.distance) best = { name, distance };
  }
  if (best === undefined) return undefined;
  return best.distance <= Math.max(1, Math.floor(key.length / 3)) ? best.name : undefined;
}

function editDistance(left: string, right: string): number {
  let previous = Array.from({ length: right.length + 1 }, (_value, index) => index);
  for (let leftIndex = 1; leftIndex <= left.length; leftIndex += 1) {
    const current = [leftIndex];
    for (let rightIndex = 1; rightIndex <= right.length; rightIndex += 1) {
      const substitution =
        (previous[rightIndex - 1] ?? 0) + (left[leftIndex - 1] === right[rightIndex - 1] ? 0 : 1);
      current.push(
        Math.min(substitution, (previous[rightIndex] ?? 0) + 1, (current[rightIndex - 1] ?? 0) + 1),
      );
    }
    previous = current;
  }
  return previous[right.length] ?? 0;
}

function metadataIssueLocation(
  issue: ZodIssue | undefined,
  manifest: ManifestDocument,
  frontmatter: Record<string, unknown>,
  frontmatterOrigin: MetadataOrigin,
): SourceLocation {
  const path = (issue?.path ?? []).map(String);
  if (issue?.code === 'unrecognized_keys' && issue.keys[0] !== undefined) {
    path.push(issue.keys[0]);
  }
  const origin = metadataPathComesFrom(frontmatter, path)
    ? frontmatterOrigin
    : (manifest.origin ?? frontmatterOrigin);
  return path.length === 0 ? firstContentLocation(origin) : metadataPathLocation(origin, path);
}

function metadataPathComesFrom(
  frontmatter: Record<string, unknown>,
  path: readonly string[],
): boolean {
  const [first, second] = path;
  if (first === undefined) {
    return Object.keys(frontmatter).length > 0;
  }
  if (first !== 'output' || second === undefined) {
    return Object.hasOwn(frontmatter, first);
  }
  const output = frontmatter.output;
  return (
    typeof output === 'object' &&
    output !== null &&
    !Array.isArray(output) &&
    Object.hasOwn(output, second)
  );
}

function metadataPathLocation(origin: MetadataOrigin, path: readonly string[]): SourceLocation {
  const key = path.at(-1);
  if (key === undefined) {
    return firstContentLocation(origin);
  }
  const escapedKey = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = new RegExp(`^[\\t ]*["']?${escapedKey}["']?[\\t ]*:.*$`, 'm').exec(origin.text);
  if (match?.index === undefined) {
    return firstContentLocation(origin);
  }
  return sourceLocationFromOffsets(
    origin.file,
    origin.text,
    match.index,
    match.index + match[0].length,
  );
}

function firstContentLocation(origin: MetadataOrigin): SourceLocation {
  const start = origin.text.search(/\S/);
  const safeStart = start < 0 ? 0 : start;
  const lineEnd = origin.text.indexOf('\n', safeStart);
  return sourceLocationFromOffsets(
    origin.file,
    origin.text,
    safeStart,
    lineEnd < 0 ? origin.text.length : lineEnd,
  );
}

function metadataParseErrorLocation(error: unknown, file: string, text: string): SourceLocation {
  const origin = { file, text };
  if (typeof error === 'object' && error !== null && 'linePos' in error) {
    const linePos = error.linePos;
    if (Array.isArray(linePos)) {
      const first = linePos[0] as { readonly line?: unknown; readonly col?: unknown } | undefined;
      if (typeof first?.line === 'number' && typeof first.col === 'number') {
        return {
          file,
          line: first.line,
          column: first.col,
          endLine: first.line,
          endColumn: first.col + 1,
        };
      }
    }
  }
  if (typeof error === 'object' && error !== null && 'mark' in error) {
    const mark = error.mark as { readonly line?: unknown; readonly column?: unknown } | undefined;
    if (typeof mark?.line === 'number' && typeof mark.column === 'number') {
      return {
        file,
        line: mark.line + 1,
        column: mark.column + 1,
        endLine: mark.line + 1,
        endColumn: mark.column + 2,
      };
    }
  }
  const position = /position\s+(\d+)/i.exec(error instanceof Error ? error.message : '')?.[1];
  if (position !== undefined) {
    const start = Number(position);
    return sourceLocationFromOffsets(file, text, start, Math.min(start + 1, text.length));
  }
  return firstContentLocation(origin);
}

function parseFrontmatter(raw: string, entryPath: string): ReturnType<typeof matter> {
  try {
    return matter(raw);
  } catch (error) {
    throw new AgenticReportError(
      {
        level: 'error',
        code: 'FRONTMATTER_READ_FAILED',
        message: `Could not parse frontmatter in ${entryPath}.`,
        remediation: 'Fix its YAML syntax or remove the invalid frontmatter.',
        source: metadataParseErrorLocation(error, entryPath, raw),
      },
      { cause: error },
    );
  }
}

async function readText(file: string): Promise<string> {
  try {
    return await readFile(file, 'utf8');
  } catch {
    return '';
  }
}

async function expandPartials(
  markdown: string,
  sourceRoot: string,
  ancestry: ReadonlySet<string>,
  depth: number,
  originFile: string,
  originText: string,
  originStart: number,
): Promise<{
  readonly markdown: string;
  readonly sourceMap: readonly SourceMapSegment[];
  readonly sourceFiles: readonly string[];
}> {
  if (depth > 10) {
    throw new AgenticReportError({
      level: 'error',
      code: 'PARTIAL_DEPTH_EXCEEDED',
      message: 'Markdown partial nesting exceeds the limit of 10.',
      remediation: 'Flatten the partial hierarchy or remove a recursive include.',
    });
  }

  const matches = [...markdown.matchAll(INCLUDE_PATTERN)];
  let expanded = '';
  const sourceMap: SourceMapSegment[] = [];
  const sourceFiles = new Set([originFile]);
  let cursor = 0;
  for (const match of matches) {
    const reference = match[1]?.trim();
    const token = match[0];
    const matchStart = match.index;
    if (reference === undefined || matchStart === undefined) {
      continue;
    }
    appendOriginal(matchStart);
    const includeLocation = sourceLocationFromOffsets(
      originFile,
      originText,
      originStart + matchStart,
      originStart + matchStart + token.length,
    );
    let partialPath: string;
    try {
      partialPath = await resolveLocalPath(sourceRoot, reference, 'PARTIAL_OUTSIDE_SOURCE');
    } catch (error) {
      throw withAuthoredSource(error, includeLocation, reference);
    }
    if (!partialPath.endsWith('.md')) {
      throw new AgenticReportError({
        level: 'error',
        code: 'UNSUPPORTED_PARTIAL_TYPE',
        message: `Only Markdown partials are supported: ${reference}`,
        remediation: 'Use a .md partial containing declarative report content.',
        source: includeLocation,
        details: { reference, target: partialPath },
      });
    }
    if (ancestry.has(partialPath)) {
      throw new AgenticReportError({
        level: 'error',
        code: 'PARTIAL_CYCLE',
        message: `Recursive partial include detected: ${reference}`,
        remediation: 'Remove the cycle from the partial include graph.',
        source: includeLocation,
        details: { reference, target: partialPath },
      });
    }
    let partial: string;
    try {
      partial = await readFile(partialPath, 'utf8');
    } catch (error) {
      throw new AgenticReportError(
        {
          level: 'error',
          code: 'PARTIAL_READ_FAILED',
          message: `Could not read Markdown partial: ${reference}`,
          remediation:
            'Fix the partial path or add the missing .md file under the source directory.',
          source: includeLocation,
          details: { reference, target: partialPath },
        },
        { cause: error },
      );
    }
    const nextAncestry = new Set(ancestry);
    nextAncestry.add(partialPath);
    if (depth >= 10) {
      throw new AgenticReportError({
        level: 'error',
        code: 'PARTIAL_DEPTH_EXCEEDED',
        message: 'Markdown partial nesting exceeds the limit of 10.',
        remediation: 'Flatten the partial hierarchy or remove a recursive include.',
        source: includeLocation,
        details: { reference, target: partialPath },
      });
    }
    const nested = await expandPartials(
      partial,
      sourceRoot,
      nextAncestry,
      depth + 1,
      partialPath,
      partial,
      0,
    );
    const nestedStart = expanded.length;
    expanded += nested.markdown;
    sourceMap.push(
      ...nested.sourceMap.map((segment) => ({
        ...segment,
        generatedStart: segment.generatedStart + nestedStart,
        generatedEnd: segment.generatedEnd + nestedStart,
      })),
    );
    for (const sourceFile of nested.sourceFiles) {
      sourceFiles.add(sourceFile);
    }
    cursor = matchStart + token.length;
  }
  appendOriginal(markdown.length);
  return { markdown: expanded, sourceMap, sourceFiles: [...sourceFiles] };

  function appendOriginal(end: number): void {
    if (end <= cursor) {
      return;
    }
    const generatedStart = expanded.length;
    const chunk = markdown.slice(cursor, end);
    expanded += chunk;
    sourceMap.push({
      generatedStart,
      generatedEnd: generatedStart + chunk.length,
      sourceFile: originFile,
      sourceStart: originStart + cursor,
      sourceText: originText,
    });
    cursor = end;
  }
}

function withAuthoredSource(
  error: unknown,
  source: SourceLocation,
  reference: string,
): AgenticReportError {
  if (error instanceof AgenticReportError) {
    return new AgenticReportError(
      {
        ...error.diagnostic,
        source,
        details: {
          ...error.diagnostic.details,
          reference,
          ...(error.diagnostic.source?.file === undefined
            ? {}
            : { target: error.diagnostic.source.file }),
        },
      },
      { cause: error },
    );
  }
  throw error;
}

export async function resolveLocalPath(
  sourceRoot: string,
  reference: string,
  code: string,
): Promise<string> {
  const normalized = normalizePackageRelativePosixReference(reference);
  if (!normalized.ok && normalized.reason === 'invalid-uri') {
    throw new AgenticReportError({
      level: 'error',
      code: 'INVALID_LOCAL_REFERENCE',
      message: `Local reference is not valid URI text: ${reference}`,
      remediation: 'Use a valid relative path and percent-encode literal percent characters.',
    });
  }
  if (!normalized.ok) {
    throw new AgenticReportError({
      level: 'error',
      code,
      message: `Local reference leaves the source directory: ${reference}`,
      remediation: 'Use a relative POSIX path without root, drive, dot, or parent segments.',
    });
  }
  const decodedReference = normalized.value;
  const resolved = path.resolve(sourceRoot, decodedReference);
  const relative = path.relative(sourceRoot, resolved);
  if (relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new AgenticReportError({
      level: 'error',
      code,
      message: `Local reference leaves the source directory: ${reference}`,
      remediation: 'Move the referenced file under the report source directory.',
      source: { file: resolved },
    });
  }

  let canonicalTarget: string;
  try {
    canonicalTarget = await realpath(resolved);
  } catch (error) {
    if (isMissingFileError(error)) {
      return resolved;
    }
    throw new AgenticReportError(
      {
        level: 'error',
        code: 'LOCAL_REFERENCE_RESOLUTION_FAILED',
        message: `Could not resolve local reference: ${reference}`,
        remediation: 'Fix inaccessible path components under the report source directory.',
        source: { file: resolved },
      },
      { cause: error },
    );
  }
  const canonicalRoot = await realpath(sourceRoot);
  const canonicalRelative = path.relative(canonicalRoot, canonicalTarget);
  if (canonicalRelative.startsWith('..') || path.isAbsolute(canonicalRelative)) {
    throw new AgenticReportError({
      level: 'error',
      code,
      message: `Local reference leaves the source directory through a symbolic link: ${reference}`,
      remediation:
        'Replace the symbolic link with a file located under the report source directory.',
      source: { file: canonicalTarget },
    });
  }
  return canonicalTarget;
}

function isMissingFileError(error: unknown): boolean {
  return error instanceof Error && 'code' in error && error.code === 'ENOENT';
}
