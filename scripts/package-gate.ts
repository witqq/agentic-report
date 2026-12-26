import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import {
  linkSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const evidence = 'candidate-evidence.json';
const scratchOptions = { recursive: true, force: true, maxRetries: 3 };

function assertStopped(pid: number): void {
  try {
    process.kill(pid, 0);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ESRCH') return;
    throw error;
  }
  throw new Error(`Package check already running (PID ${Math.abs(pid)}).`);
}

function release(work: string, owner: string, stable?: string): void {
  const skill = path.join(tmpdir(), path.basename(work));
  const marker = path.join(work, '.skill');
  if (lstatSync(marker, { throwIfNoEntry: false })?.isFile()) {
    const stats = lstatSync(skill, { throwIfNoEntry: false });
    if (stats && readFileSync(marker, 'utf8') !== `${stats.dev}:${stats.ino}`) {
      throw new Error(`Skill workspace was replaced: ${skill}`);
    }
    rmSync(skill, scratchOptions);
  }
  rmSync(work, scratchOptions);
  // The lock stays nonempty throughout cleanup. This single rename publishes the
  // complete record and relinquishes ownership. A failed cleanup leaves neither a
  // handoff nor an opportunity for a competing build to start during cleanup.
  if (stable) renameSync(owner, stable);
  else rmSync(owner);
  // A concurrent claimant may already have replaced the empty lock.
  try {
    rmdirSync(path.dirname(owner));
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code !== 'ENOENT' && code !== 'ENOTEMPTY' && code !== 'EEXIST') {
      console.warn('Could not remove empty package lock directory.', error);
    }
  }
}

function acquire(root: string): { work: string; owner: string } {
  for (const directory of [path.dirname(root), root]) {
    mkdirSync(directory, { recursive: true });
    if (!lstatSync(directory).isDirectory()) throw new Error(`Unexpected symlink: ${directory}`);
  }
  const lock = path.join(root, '.checking');
  const entries = lstatSync(lock, { throwIfNoEntry: false })?.isDirectory()
    ? readdirSync(lock, { withFileTypes: true })
    : [];
  if (entries.length > 0) {
    const owner = entries[0];
    const pid = owner?.name.match(/^agentic-report-check-([1-9]\d*)-[a-f0-9-]{36}$/u)?.[1];
    if (entries.length !== 1 || !owner?.isFile() || !pid) {
      throw new Error(`Unrecognized package check lock: ${lock}`);
    }
    assertStopped(Number(pid));
    const previous = path.join(root, owner.name);
    const workspace = lstatSync(previous, { throwIfNoEntry: false });
    if (workspace && !workspace.isDirectory()) throw new Error(`Unexpected workspace: ${previous}`);
    const starting = path.join(previous, '.starting');
    if (lstatSync(starting, { throwIfNoEntry: false })) {
      throw new Error(`Child identity uncertain. Check processes before removing ${starting}`);
    }
    const child = path.join(previous, '.child');
    if (lstatSync(child, { throwIfNoEntry: false })?.isFile()) {
      assertStopped(Number(readFileSync(child, 'utf8')));
    }
    release(previous, path.join(lock, owner.name));
  }
  // Atomically replace an empty lock left by a crash. A live lock is never empty.
  const name = `agentic-report-check-${process.pid}-${randomUUID()}`;
  const work = path.join(root, name);
  let claim: string | undefined;
  mkdirSync(work, { mode: 0o700 });
  try {
    claim = mkdtempSync(path.join(root, '.starting-'));
    writeFileSync(path.join(claim, name), '');
    renameSync(claim, lock);
  } catch (error) {
    if (claim) rmSync(claim, scratchOptions);
    rmdirSync(work);
    throw error;
  }
  return { work, owner: path.join(lock, name) };
}

export async function runPackageGate(checker: string, verify: boolean): Promise<void> {
  const root = path.resolve('test-results/package');
  const { work, owner } = acquire(root);
  let success: string | undefined;
  const skill = path.join(tmpdir(), path.basename(work));
  const stable = path.join(root, evidence);
  let interrupted = false;
  let group: number | undefined;
  const stop = () => {
    interrupted = true;
    if (group !== undefined) {
      try {
        process.kill(group, 'SIGTERM');
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ESRCH') throw error;
      }
    }
  };
  const signals = ['SIGINT', 'SIGTERM', 'SIGHUP'] as const;
  const run = async (command: string, args: string[]) => {
    if (interrupted) throw new Error('Package check interrupted.');
    const detached = process.platform !== 'win32';
    // Record uncertainty even if the supervisor dies inside spawn, before the PID is known.
    const starting = path.join(work, '.starting');
    writeFileSync(starting, '', { flag: 'wx' });
    const child = spawn(command, args, { stdio: 'inherit', detached });
    const closed = once(child, 'close');
    if (child.pid !== undefined) {
      group = detached ? -child.pid : child.pid;
      try {
        writeFileSync(starting, String(group));
        renameSync(starting, path.join(work, '.child'));
      } catch (error) {
        stop();
        await closed;
        throw error;
      }
    }
    const [code, signal] = await closed;
    group = undefined;
    if (interrupted || code !== 0)
      throw new Error(`${command} ${args[0]} failed (${signal ?? code}).`);
  };

  for (const signal of signals) process.on(signal, stop);
  try {
    // A failed preflight retires the stable handoff, never a previously accepted archive.
    rmSync(stable, { force: true });
    lstatSync('package.json');
    await run('pnpm', ['check:authoring']);
    if (verify) {
      for (const step of ['typecheck', 'lint', 'format:check']) await run('pnpm', [step]);
      // check:authoring already built the same tree. Standalone test:unit keeps its pretest.
      await run('pnpm', ['--config.enable-pre-post-scripts=false', 'test:unit']);
    }
    mkdirSync(skill, { mode: 0o700 });
    const stats = lstatSync(skill);
    writeFileSync(path.join(work, '.skill'), `${stats.dev}:${stats.ino}`);
    await run(process.execPath, ['--experimental-strip-types', checker, '--worker', work, skill]);

    const record = path.join(work, evidence);
    const { tarball } = JSON.parse(readFileSync(record, 'utf8'));
    if (!/^[0-9a-f]{64}$/u.test(tarball.sha256)) throw new Error('Invalid candidate digest.');
    const directory = path.join(root, tarball.sha256);
    const filename = path.basename(tarball.path);
    const candidate = path.join(work, filename);
    mkdirSync(directory, { recursive: true });
    if (!lstatSync(directory).isDirectory() || tarball.path !== path.join(directory, filename)) {
      throw new Error('Unexpected candidate location.');
    }
    // Preserve the exact verified archive. Identical repeat runs reuse its bytes.
    const existing = lstatSync(tarball.path, { throwIfNoEntry: false });
    if (!existing) linkSync(candidate, tarball.path);
    else if (!existing.isFile() || !readFileSync(candidate).equals(readFileSync(tarball.path))) {
      throw new Error('Stored candidate differs from verified bytes.');
    }
    const sidecar = path.join(directory, evidence);
    const handoff = path.join(work, 'handoff');
    linkSync(record, handoff);
    renameSync(handoff, owner);
    renameSync(record, sidecar);
    success = `Package and clean npm consumer verified: ${tarball.path} (sha256 ${tarball.sha256}, integrity ${tarball.integrity}, shasum ${tarball.shasum}, ${tarball.size} bytes, ${tarball.files} files)`;
  } finally {
    for (const signal of signals) process.off(signal, stop);
    release(work, owner, success ? stable : undefined);
  }
  console.log(success);
}
