import { cp } from 'node:fs/promises';
import path from 'node:path';

export async function copyStrip(root: string): Promise<void> {
  const source = path.resolve('tests/fixtures/authoring/corpus/offline-private-report');
  for (const file of ['cut.json', 'cut-frames'])
    await cp(path.join(source, file), path.join(root, file), { recursive: true });
}
