import { randomUUID } from 'node:crypto';
import {
  lstat,
  mkdir,
  mkdtemp,
  open,
  readdir,
  rename,
  rm,
  rmdir,
  stat,
  writeFile,
} from 'node:fs/promises';
import path from 'node:path';

import type { BuildReportOptions, BuildReportResult } from '../contracts.js';
import { artifactHash } from './artifact.js';
import { AgenticReportError } from '../diagnostics.js';
import { reuseResource } from './reuse-resource.js';
import {
  prepareReport,
  validateRequestedFormat,
  validateRequestedUrl,
  type PreparedReport,
} from './prepare-report.js';

export async function buildReport(options: BuildReportOptions): Promise<BuildReportResult> {
  const requestedFormat = validateRequestedFormat(options.format);
  const share = validateShareOption(options.share);
  const url = validateRequestedUrl(options.url);
  const since =
    options.since === undefined ? undefined : path.resolve(validateSinceOption(options.since));
  const prepared = await prepareReport({
    input: options.input,
    ...(options.manifestDefaults === undefined
      ? {}
      : { manifestDefaults: options.manifestDefaults }),
    ...(requestedFormat === undefined ? {} : { format: requestedFormat }),
    ...(options.output === undefined ? {} : { output: options.output }),
    ...(options.review === undefined ? {} : { review: options.review }),
    ...(url === undefined ? {} : { url }),
    ...(since === undefined ? {} : { since }),
    share,
    publication: true,
  });
  const outputPath = requireOutputPath(prepared);

  if (prepared.format === 'single-file') {
    const bytes = await publishSingleFile(prepared, outputPath);
    return buildResult(prepared, outputPath, bytes);
  }

  let directoryBuild: Awaited<ReturnType<typeof prepareDirectoryOutput>>;
  try {
    directoryBuild = await prepareDirectoryOutput(outputPath);
  } catch (error) {
    if (error instanceof AgenticReportError) throw error;
    throw publicationError(outputPath, error);
  }
  try {
    const { bytes, reusedFiles } = await materializePreparedDirectory(
      prepared,
      directoryBuild.stagingPath,
      since,
    );
    await publishDirectoryOutput(directoryBuild, outputPath);
    return buildResult(prepared, path.join(outputPath, 'index.html'), bytes, reusedFiles);
  } catch (error) {
    await removeStagingPath(directoryBuild.stagingPath, outputPath);
    if (error instanceof AgenticReportError) throw error;
    throw publicationError(outputPath, error);
  }
}

async function publishSingleFile(prepared: PreparedReport, outputPath: string): Promise<number> {
  const parent = path.dirname(outputPath);
  const stagingPath = path.join(
    parent,
    `.${path.basename(outputPath)}.agentic-report-${randomUUID()}.tmp`,
  );
  try {
    await mkdir(parent, { recursive: true });
    const handle = await open(stagingPath, 'wx', 0o600);
    try {
      await handle.writeFile(prepared.html, 'utf8');
    } finally {
      await handle.close();
    }
    const bytes = (await stat(stagingPath)).size;
    await rename(stagingPath, outputPath);
    return bytes;
  } catch (error) {
    await removeStagingPath(stagingPath, outputPath);
    if (error instanceof AgenticReportError) throw error;
    throw publicationError(outputPath, error);
  }
}

async function materializePreparedDirectory(
  prepared: PreparedReport,
  outputDirectory: string,
  since: string | undefined,
) {
  const entry = path.join(outputDirectory, 'index.html');
  await writeFile(entry, prepared.html, 'utf8');
  const { size, mode } = await stat(entry);
  const previous =
    since !== undefined &&
    prepared.previousSourceFiles === undefined &&
    (await lstat(since).catch(() => undefined))?.isDirectory()
      ? since
      : undefined;
  const assets =
    previous &&
    (await lstat(path.join(previous, 'index.html')).catch(() => undefined))?.isFile() &&
    (await lstat(path.join(previous, 'assets')).catch(() => undefined))?.isDirectory()
      ? path.join(previous, 'assets')
      : undefined;
  const reusedFiles: string[] = [];
  const files = new Map(prepared.resourceFiles.map((file) => [file.relativePath, file]));
  for (const file of files.values()) {
    const target = path.join(outputDirectory, ...file.relativePath.split('/'));
    await mkdir(path.dirname(target), { recursive: true });
    if (assets && (await reuseResource(assets, file, target, mode))) {
      reusedFiles.push(file.relativePath);
    } else {
      await writeFile(target, file.bytes, { flag: 'wx' });
    }
  }
  return { bytes: size, reusedFiles: previous === undefined ? undefined : reusedFiles };
}

function buildResult(
  prepared: PreparedReport,
  outputPath: string,
  bytes: number,
  reusedFiles?: readonly string[],
): BuildReportResult {
  return {
    outputPath,
    sourceFiles: [
      ...new Set([...prepared.source.sourceFiles, ...prepared.resourceSourceFiles]),
    ].sort(),
    format: prepared.format,
    bytes,
    embeddedAssets: prepared.embeddedAssets,
    externalAssets: prepared.externalAssets,
    ...(reusedFiles === undefined ? {} : { reusedFiles }),
    contentHash: artifactHash(prepared.html, prepared.resourceFiles),
    share: prepared.share,
    neutralizedSourceLinks: prepared.neutralizedSourceLinks,
    warnings: prepared.warnings,
    ...(prepared.extensions === undefined ? {} : { extensions: prepared.extensions }),
    ...(prepared.changes === undefined ? {} : { changes: prepared.changes }),
  };
}

export function validateSinceOption(value: unknown): string {
  if (typeof value === 'string' && value.trim().length > 0 && !value.includes('\0')) return value;
  throw new AgenticReportError({
    level: 'error',
    code: 'EDITION_SINCE_UNREADABLE',
    message: 'The previous edition must be a non-empty path.',
    remediation:
      'Pass the previous page (.html or a directory with index.html) or its source (.md or a source directory).',
  });
}

function validateShareOption(value: unknown): boolean {
  if (value === undefined || value === false) return false;
  if (value === true) return true;
  throw new AgenticReportError({
    level: 'error',
    code: 'BUILD_SHARE_INVALID',
    message: 'Share-safe build selection must be a boolean.',
    remediation: 'Pass share: true or share: false.',
  });
}

function requireOutputPath(prepared: PreparedReport): string {
  if (prepared.outputPath !== undefined) return prepared.outputPath;
  throw new AgenticReportError({
    level: 'error',
    code: 'INTERNAL_OUTPUT_PATH_MISSING',
    message: 'Prepared build output path is missing.',
    remediation: 'Rebuild the package and retry with the same source.',
  });
}

async function prepareDirectoryOutput(
  outputPath: string,
): Promise<{ readonly stagingPath: string; readonly destinationExisted: boolean }> {
  let destinationExisted = false;
  try {
    const outputStat = await stat(outputPath);
    if (!outputStat.isDirectory()) {
      throw new AgenticReportError({
        level: 'error',
        code: 'OUTPUT_DIRECTORY_INVALID',
        message: `Directory output target is not a directory: ${outputPath}`,
        remediation: 'Choose a missing or empty directory path for directory output.',
      });
    }
    const existing = await readdir(outputPath);
    if (existing.length > 0) {
      throw new AgenticReportError({
        level: 'error',
        code: 'OUTPUT_DIRECTORY_NOT_EMPTY',
        message: `Directory output target is not empty: ${outputPath}`,
        remediation: 'Choose a new empty output directory to avoid destructive cleanup.',
      });
    }
    destinationExisted = true;
  } catch (error) {
    if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) throw error;
  }
  const parent = path.dirname(outputPath);
  await mkdir(parent, { recursive: true });
  const stagingPath = await mkdtemp(
    path.join(parent, `.${path.basename(outputPath)}.agentic-report-`),
  );
  return { stagingPath, destinationExisted };
}

async function publishDirectoryOutput(
  build: { readonly stagingPath: string; readonly destinationExisted: boolean },
  outputPath: string,
): Promise<void> {
  if (build.destinationExisted) await rmdir(outputPath);
  try {
    await rename(build.stagingPath, outputPath);
  } catch (error) {
    if (build.destinationExisted) await mkdir(outputPath);
    throw error;
  }
}

async function removeStagingPath(stagingPath: string, outputPath: string): Promise<void> {
  try {
    await rm(stagingPath, { recursive: true, force: true });
  } catch (error) {
    throw new AgenticReportError(
      {
        level: 'error',
        code: 'OUTPUT_STAGING_CLEANUP_FAILED',
        message: `Compiler staging output could not be removed: ${stagingPath}`,
        remediation: 'Inspect and remove the reported staging path before retrying the build.',
        details: { outputPath, stagingPath },
      },
      { cause: error },
    );
  }
}

function publicationError(outputPath: string, error: unknown): AgenticReportError {
  return new AgenticReportError(
    {
      level: 'error',
      code: 'OUTPUT_PUBLICATION_FAILED',
      message: `The prepared artifact could not be published to: ${outputPath}`,
      remediation:
        'Check the destination parent and existing target, then retry; any previous output remains authoritative.',
      details: { outputPath },
    },
    { cause: error },
  );
}
