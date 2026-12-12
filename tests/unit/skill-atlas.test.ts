import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  chmod,
  cp,
  mkdir,
  mkdtemp,
  readFile,
  rename,
  rm,
  symlink,
  writeFile,
} from 'node:fs/promises';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { promisify } from 'node:util';
import { afterEach, describe, expect, it } from 'vitest';

const run = promisify(execFile);
const workspaces: string[] = [];
afterEach(async () => {
  await Promise.all(workspaces.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function fixture({ legacy = false } = {}) {
  const root = await mkdtemp(path.join(tmpdir(), 'report-atlas-'));
  workspaces.push(root);
  const skill = path.join(root, 'standalone skill');
  await cp(path.resolve('skills/agentic-report'), skill, { recursive: true });
  const project = path.join(root, 'consumer');
  const pkg = path.join(project, 'node_modules/agentic-report');
  await mkdir(path.join(pkg, 'dist/node/authoring'), { recursive: true });
  await mkdir(path.join(pkg, 'examples/document'), { recursive: true });
  await writeFile(
    path.join(pkg, 'package.json'),
    JSON.stringify({ name: 'agentic-report', type: 'module' }),
  );
  const entry = path.join(pkg, 'examples/document/report.md');
  await writeFile(entry, '---\ntitle: Installed fixture\n---\nActual installed source.\n');
  const example = {
    id: 'document',
    title: 'Document',
    description: 'Installed fixture',
    path: 'document',
    entry: 'report.md',
    starter: 'document',
  };
  await writeFile(
    path.join(pkg, 'dist/node/discovery.js'),
    `export const listExamples=()=>${JSON.stringify([example])};`,
  );
  await writeFile(
    path.join(pkg, 'dist/node/authoring/reference-extensions.js'),
    'export const listReferenceExtensions=async()=>[];',
  );
  await writeFile(
    path.join(pkg, 'dist/node/index.js'),
    'import {readFile,writeFile} from "node:fs/promises"; export async function buildReport({input,output,since}){await writeFile(output, (await readFile(input,"utf8"))+(since ? await readFile(since,"utf8") : ""));}',
  );
  const sibling = path.join(pkg, 'examples/another/report.md');
  await mkdir(path.dirname(sibling));
  await writeFile(sibling, '# Another example\n');
  await writeFile(path.join(pkg, 'examples/document/not-listed.md'), 'Private checkout note');
  const pages = [
    { ...example, entry },
    { ...example, id: 'another', path: 'another', entry: sibling },
  ];
  await writeFile(
    path.join(pkg, 'examples/manifest.json'),
    JSON.stringify({
      previews: legacy
        ? undefined
        : [
            {
              entry: 'examples/another/report.md',
              href: 'examples/second-edition/index.html',
              since: 'examples/document/report.md',
            },
          ],
      examples: await Promise.all(
        pages.map(async (p) => ({
          path: p.path,
          files: [
            {
              path: 'report.md',
              sha256: createHash('sha256')
                .update(await readFile(p.entry))
                .digest('hex'),
            },
          ],
        })),
      ),
    }),
  );
  const cli = path.join(pkg, 'dist/node/cli.js');
  await writeFile(
    cli,
    `#!/usr/bin/env node\nif(process.argv.slice(2).join(' ')!=='examples --json')throw Error('Wrong discovery command'); console.log(${JSON.stringify(JSON.stringify({ examples: pages }))});`,
  );
  await chmod(cli, 0o755);
  const bin = path.join(project, 'node_modules/.bin');
  await mkdir(bin, { recursive: true });
  await cp(cli, path.join(bin, 'agentic-report'));
  const script = path.join(skill, 'scripts/build-atlas.mjs');
  const out = path.join(root, 'gallery');
  return { root, project, cli, script, out, entry };
}

describe('standalone installed skill atlas', () => {
  it('finds nested pages by title, excluding partials and localized siblings', async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'report-pages-'));
    workspaces.push(root);
    await mkdir(path.join(root, 'nested'));
    await writeFile(path.join(root, 'report.md'), '---\ntitle: Primary\n---\n');
    await writeFile(path.join(root, 'nested', 'partial.md'), 'Text without a page header.');
    await writeFile(
      path.join(root, 'nested', 'sample.md'),
      '---\ntitle: Example\nlocalizations: { ru: sample.ru.md }\n---\n',
    );
    await writeFile(path.join(root, 'nested', 'sample.ru.md'), '---\ntitle: Перевод\n---\n');
    const { companionPages } = await import('../../src/authoring/example-path.js');
    expect(await companionPages(root, 'report.md')).toEqual([
      { path: 'nested/sample.md', title: 'Example' },
    ]);
  });

  // A skill-only directory has no dist/examples. Resolving its parent as the package fails this case.
  it('uses the consumer-installed compiler to find actual package sources', async () => {
    const f = await fixture();
    await run(process.execPath, [f.script, '--out', f.out], { cwd: f.project });
    expect(await readFile(path.join(f.out, 'examples/document/index.html'), 'utf8')).toContain(
      'Actual installed source.',
    );
    expect(await readFile(path.join(f.out, 'index.html'), 'utf8')).toContain(
      'examples/document/index.html',
    );
    // Equal basenames must still open different sources when the whole gallery moves.
    const moved = path.join(f.root, 'moved');
    await rename(f.out, moved);
    // Opening the linked edition must include the earlier version's content.
    expect(
      await readFile(path.join(moved, 'examples/second-edition/index.html'), 'utf8'),
    ).toContain('# Another example\n---\ntitle: Installed fixture');
    expect(await readFile(path.join(moved, 'examples/document/report.md'), 'utf8')).toContain(
      'Actual installed source.',
    );
    expect(await readFile(path.join(moved, 'examples/another/report.md'), 'utf8')).toBe(
      '# Another example\n',
    );
    await expect(
      readFile(path.join(moved, 'examples/document/not-listed.md')),
    ).rejects.toMatchObject({ code: 'ENOENT' });
  });

  it('refuses a source replaced by an external alias even with identical bytes', async () => {
    const f = await fixture();
    const outside = path.join(f.root, 'external.md');
    await rename(f.entry, outside);
    await symlink(outside, f.entry);
    await expect(
      run(process.execPath, [f.script, '--out', f.out], { cwd: f.project }),
    ).rejects.toMatchObject({
      stderr: expect.stringContaining('outside the examples directory'),
    });
  });

  // An explicit checkout can differ from the skill location and contain spaces in its path.
  it('honors an explicit compiler path outside the installed skill', async () => {
    const f = await fixture();
    await run(process.execPath, [f.script, '--out', f.out, '--cli', f.cli], { cwd: f.root });
    expect(await readFile(path.join(f.out, 'examples/document/index.html'), 'utf8')).toContain(
      'Actual installed source.',
    );
  });

  it('explains how to replace a nearby compiler without gallery routes before writing', async () => {
    const f = await fixture({ legacy: true });
    await expect(
      run(process.execPath, [f.script, '--out', f.out], { cwd: f.project }),
    ).rejects.toMatchObject({
      stderr: expect.stringContaining('Use --cli'),
    });
    await expect(readFile(path.join(f.out, 'index.html'))).rejects.toMatchObject({
      code: 'ENOENT',
    });
  });

  // A bad CLI must never run or write into an already occupied output directory.
  it('refuses occupied output before compiler discovery without changing its bytes', async () => {
    const f = await fixture();
    await mkdir(f.out);
    const existing = path.join(f.out, 'keep.txt');
    await writeFile(existing, 'preserved');
    await expect(
      run(process.execPath, [f.script, '--out', f.out, '--cli', path.join(f.root, 'missing.js')], {
        cwd: f.root,
      }),
    ).rejects.toMatchObject({
      stderr: expect.stringContaining('Atlas output must be absent or empty.'),
    });
    expect(await readFile(existing, 'utf8')).toBe('preserved');
  });
});
