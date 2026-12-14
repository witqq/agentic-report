import { createHash } from 'node:crypto';
import { constants } from 'node:fs';
import { lstat, mkdir, mkdtemp, open, readdir, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { AgenticReportError } from '../diagnostics.js';
import type { PreparedResourceFile } from '../render/markdown.js';

function sha256(bytes: string | Buffer) {
  return createHash('sha256').update(bytes).digest('hex');
}

/** Independent of the destination. A folder always includes the compiler's runtime and styles. */
export function artifactHash(html: string | Buffer, assets: readonly PreparedResourceFile[]) {
  if (!assets.length) return sha256(html);
  const files = new Map(assets.map(({ relativePath, bytes }) => [relativePath, sha256(bytes)]));
  files.set('index.html', sha256(html));
  return sha256(JSON.stringify([...files].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))));
}

function invalid(message: string) {
  return new AgenticReportError({
    level: 'error',
    code: 'SNAPSHOT_ARTIFACT_INVALID',
    message,
    remediation:
      'Use the trusted build contentHash with the matching HTML file or the entire directory, including assets. Keep --out separate. Use --since only with source input.',
  });
}

async function regularFile(file: string) {
  const handle = await open(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const info = await handle.stat();
    if (!info.isFile() || info.nlink !== 1) throw invalid('Expected an independent regular file.');
    return await handle.readFile();
  } finally {
    await handle.close();
  }
}

async function readBuild(input: string, expected: string) {
  try {
    const stat = await lstat(input);
    const assets: PreparedResourceFile[] = [];
    let entry = input;
    if (stat.isDirectory()) {
      const names = await readdir(input);
      if (names.length !== 2 || !names.includes('index.html') || !names.includes('assets'))
        throw invalid('Expected only index.html and assets in the output directory.');
      entry = path.join(input, 'index.html');
      const root = path.join(input, 'assets');
      if (!(await lstat(root)).isDirectory()) throw invalid('Expected a real assets directory.');
      for (const item of await readdir(root, { withFileTypes: true })) {
        if (!item.isFile()) throw invalid('Only regular files are allowed in assets.');
        assets.push({
          relativePath: 'assets/' + item.name,
          bytes: await regularFile(path.join(root, item.name)),
        });
      }
      if (!assets.length) throw invalid('The output directory has no resources.');
    } else if (!stat.isFile())
      throw invalid('Expected a file or directory without symbolic links.');
    const html = await regularFile(entry);
    if (
      artifactHash(html, assets) !== expected ||
      !html.includes('<meta name="generator" content="agentic-report"')
    )
      throw invalid('The page or its assets do not match the requested build.');
    return { entry, html, assets };
  } catch (error) {
    if (error instanceof AgenticReportError) throw error;
    throw invalid('Cannot read the complete page. A file is missing, linked or inaccessible.');
  }
}

/** Resolve through existing parent links before creating any snapshot output. */
async function checkDestination(input: string, output: string) {
  const root = await realpath(input);
  let ancestor = output;
  while (true) {
    try {
      const relative = path.relative(root, await realpath(ancestor));
      if (
        !relative ||
        !(relative === '..' || relative.startsWith('..' + path.sep) || path.isAbsolute(relative))
      )
        throw invalid('Snapshot output overlaps the supplied build.');
      return;
    } catch (error) {
      if (
        !(error instanceof Error && 'code' in error && error.code === 'ENOENT') ||
        ancestor === path.dirname(ancestor)
      )
        throw error;
      ancestor = path.dirname(ancestor);
    }
  }
}

/** Never open the caller's mutable tree in Chromium. Use exactly the verified bytes. */
export async function withBuiltPage<T>(
  input: string,
  output: string,
  expected: string,
  inspect: (entry: string, copy: string) => Promise<T>,
) {
  if (!/^[a-f0-9]{64}$/u.test(expected))
    throw invalid('Expected the contentHash from a trusted build.');
  const { entry, html, assets } = await readBuild(input, expected);
  if (assets.length) await checkDestination(input, output);
  const folder = await mkdtemp(path.join(tmpdir(), 'agentic-report-page-'));
  try {
    const copy = path.join(folder, 'index.html');
    await writeFile(copy, html);
    if (assets.length) await mkdir(path.join(folder, 'assets'));
    for (const asset of assets)
      await writeFile(path.join(folder, asset.relativePath), asset.bytes, { flag: 'wx' });
    const result = await inspect(entry, copy);
    await readBuild(input, expected);
    return result;
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}
