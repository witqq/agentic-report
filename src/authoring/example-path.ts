import path from 'node:path';
import { readdir, readFile } from 'node:fs/promises';
import { parse } from 'yaml';

export interface ExampleEntryPath {
  readonly path: string;
  readonly entry: string;
}

export function resolveInstalledExampleEntry(
  examplesRoot: string,
  example: ExampleEntryPath,
): string {
  return path.join(examplesRoot, ...example.path.split('/'), ...example.entry.split('/'));
}

/** Package-owned pages have a titled frontmatter. A translation belongs to its primary page. */
export async function companionPages(directory: string, primary: string) {
  const pages: { path: string; title: string }[] = [];
  const excluded = new Set([primary]);
  for (const entry of await readdir(directory, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith('.md') || entry.name === 'brief.md') continue;
    const file = path.join(entry.parentPath, entry.name);
    const source = await readFile(file, 'utf8');
    const header = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/u.exec(source)?.[1];
    if (!header) continue;
    const metadata: unknown = parse(header);
    if (
      !metadata ||
      typeof metadata !== 'object' ||
      !('title' in metadata) ||
      typeof metadata.title !== 'string'
    )
      continue;
    const relative = path.relative(directory, file).split(path.sep).join('/');
    pages.push({ path: relative, title: metadata.title });
    if (
      'localizations' in metadata &&
      metadata.localizations &&
      typeof metadata.localizations === 'object'
    ) {
      for (const name of Object.values(metadata.localizations)) {
        if (typeof name === 'string')
          excluded.add(path.posix.join(path.posix.dirname(relative), name));
      }
    }
  }
  return pages
    .filter((page) => !excluded.has(page.path))
    .sort((a, b) => a.path.localeCompare(b.path, 'en'));
}
