import { constants } from 'node:fs';
import { copyFile, lstat, open, rm } from 'node:fs/promises';
import path from 'node:path';

import type { PreparedResourceFile } from '../render/markdown.js';

/** Never trust the short digest in a published name or allocate another video-sized buffer. */
async function matchesResource(file: string, bytes: Buffer, mode: number): Promise<boolean> {
  const info = await lstat(file);
  // copyFile preserves permissions. Accept only the mode of a fresh file in this stage.
  if (!info.isFile() || info.nlink !== 1 || info.mode !== mode || info.size !== bytes.length)
    return false;
  const handle = await open(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const buffer = Buffer.allocUnsafe(Math.min(bytes.length, 256 * 1024));
    let offset = 0;
    while (offset < bytes.length) {
      const { bytesRead } = await handle.read(buffer);
      if (
        !bytesRead ||
        !buffer.subarray(0, bytesRead).equals(bytes.subarray(offset, offset + bytesRead))
      )
        return false;
      offset += bytesRead;
    }
    return true;
  } finally {
    await handle.close();
  }
}

/** Only the prepared inventory selects candidates. A cache miss leaves the target free for a fresh write. */
export async function reuseResource(
  assets: string,
  file: PreparedResourceFile,
  target: string,
  mode: number,
): Promise<boolean> {
  const name = path.basename(file.relativePath);
  if (file.relativePath !== `assets/${name}` || name === '.' || name === '..') return false;
  const source = path.join(assets, name);
  if (!(await matchesResource(source, file.bytes, mode).catch(() => false))) return false;

  // A filesystem without copy-on-write can still provide an independent ordinary copy.
  try {
    await copyFile(source, target, constants.COPYFILE_EXCL | constants.COPYFILE_FICLONE);
    if (await matchesResource(target, file.bytes, mode)) return true;
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'EEXIST') throw error;
  }
  await rm(target, { force: true });
  return false;
}
