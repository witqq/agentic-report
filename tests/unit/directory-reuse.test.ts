import { link, lstat, readFile, readdir, rename, symlink, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { buildReport } from '../../src/core/compiler.js';
import { createTestWorkspace, removeTestWorkspace } from '../helpers/workspace.js';

// A reported match alone cannot distinguish a reused file from an ordinary rewrite.
const faults = vi.hoisted(() => ({ rejectWrite: '', damageCopy: '' }));
vi.mock('node:fs/promises', async (importOriginal) => {
  const fs = await importOriginal<typeof import('node:fs/promises')>();
  return {
    ...fs,
    writeFile: async (...args: Parameters<typeof fs.writeFile>) => {
      if (path.basename(String(args[0])) === faults.rejectWrite)
        throw new Error('A verified resource was rewritten from memory');
      await fs.writeFile(...args);
    },
    copyFile: async (...args: Parameters<typeof fs.copyFile>) => {
      await fs.copyFile(...args);
      if (path.basename(String(args[1])) === faults.damageCopy)
        await fs.writeFile(args[1], 'wrong');
    },
  };
});

let input: string;
let since: string;
let output: string;

beforeEach(async () => {
  input = await createTestWorkspace('reuse');
  since = path.join(input, 'previous');
  output = path.join(input, 'next');
});

afterEach(async () => {
  faults.rejectWrite = '';
  faults.damageCopy = '';
  await removeTestWorkspace(input);
});

async function firstEdition(...names: string[]) {
  const markdown = ['# Downloads'];
  for (const name of names) {
    await writeFile(path.join(input, `${name}.bin`), 'first');
    markdown.push(`::asset[${name}]{src="${name}.bin"}`);
  }
  await writeFile(path.join(input, 'report.md'), markdown.join('\n\n'));
  await buildReport({ input, output: since, format: 'directory' });
}

async function asset(directory: string, name: string) {
  const entries = await readdir(path.join(directory, 'assets'));
  const file = entries.find((item) => item.startsWith(`${name}.`) && item.endsWith('.bin'));
  if (!file) throw new Error(`Missing ${name} in ${directory}`);
  return `assets/${file}`;
}

it('copies only unchanged resources, keeps the old edition independent and refuses to replace it', async () => {
  await firstEdition('keep', 'change');
  const keep = await asset(since, 'keep');
  const old = await asset(since, 'change');
  await writeFile(path.join(input, 'change.bin'), 'later');
  faults.rejectWrite = path.basename(keep);
  const result = await buildReport({ input, output, format: 'directory', since });
  const changed = await asset(output, 'change');
  expect(result.reusedFiles?.filter((file) => file.endsWith('.bin'))).toEqual([keep]);
  expect(changed).not.toBe(old);
  expect(await readFile(path.join(output, changed), 'utf8')).toBe('later');
  expect(await readFile(path.join(output, keep), 'utf8')).toBe('first');
  expect((await lstat(path.join(output, keep))).ino).not.toBe(
    (await lstat(path.join(since, keep))).ino,
  );
  faults.rejectWrite = '';
  await writeFile(path.join(output, keep), 'edited copy');
  await expect(
    buildReport({ input, output: since, format: 'directory', since }),
  ).rejects.toMatchObject({
    diagnostic: { code: 'OUTPUT_DIRECTORY_NOT_EMPTY' },
  });
  expect(await readFile(path.join(since, keep), 'utf8')).toBe('first');
  expect(await readFile(path.join(since, old), 'utf8')).toBe('first');
});

it('recovers from equal-sized stale bytes, a damaged copy and linked resources without modifying them', async () => {
  await firstEdition('stale', 'damaged', 'symbolic', 'hard');
  const stale = path.join(since, await asset(since, 'stale'));
  await writeFile(stale, 'stale');
  faults.damageCopy = path.basename(await asset(since, 'damaged'));
  const symbolic = path.join(since, await asset(since, 'symbolic'));
  const outside = path.join(input, 'outside.bin');
  await rename(symbolic, outside);
  await symlink(outside, symbolic);
  await link(path.join(since, await asset(since, 'hard')), path.join(input, 'alias.bin'));

  const result = await buildReport({ input, output, format: 'directory', since });
  expect(result.reusedFiles?.filter((file) => file.endsWith('.bin'))).toEqual([]);
  for (const name of ['stale', 'damaged', 'symbolic', 'hard']) {
    const file = path.join(output, await asset(output, name));
    expect(await readFile(file, 'utf8')).toBe('first');
    expect((await lstat(file)).nlink).toBe(1);
  }
  expect(await readFile(stale, 'utf8')).toBe('stale');
  expect((await lstat(symbolic)).isSymbolicLink()).toBe(true);
});

it('skips a linked assets directory and never treats a standalone page as a resource root', async () => {
  await firstEdition('keep');
  const previousAssets = path.join(since, 'assets');
  const outside = path.join(input, 'outside');
  await rename(previousAssets, outside);
  await symlink(outside, previousAssets, 'dir');
  const result = await buildReport({ input, output, format: 'directory', since });
  expect(result.reusedFiles).toEqual([]);
  expect(await readFile(path.join(output, await asset(output, 'keep')), 'utf8')).toBe('first');
  const fromFile = await buildReport({
    input,
    output: path.join(input, 'separate'),
    format: 'directory',
    since: path.join(output, 'index.html'),
  });
  expect(fromFile.reusedFiles).toBeUndefined();
});
