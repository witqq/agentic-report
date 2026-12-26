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

// Only this exact run can be reclaimed. A second reaper cannot remove a new owner's
// differently named workspace, and rmdir refuses a nonempty lock directory.
function release(work: string): void {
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
  rmdirSync(path.dirname(work));
}

function acquire(root: string): string {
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
    if (entries.length !== 1 || !owner?.isDirectory() || !pid) {
      throw new Error(`Unrecognized package check lock: ${lock}`);
    }
    assertStopped(Number(pid));
    const previous = path.join(lock, owner.name);
    const child = path.join(previous, '.child');
    if (lstatSync(child, { throwIfNoEntry: false })?.isFile()) {
      assertStopped(Number(readFileSync(child, 'utf8')));
    }
    release(previous);
  }
  // Atomically replace an empty lock left by a crash. A live lock is never empty.
  const name = `agentic-report-check-${process.pid}-${randomUUID()}`;
  const claim = mkdtempSync(path.join(root, '.starting-'));
  try {
    mkdirSync(path.join(claim, name));
    renameSync(claim, lock);
  } catch (error) {
    rmSync(claim, scratchOptions);
    throw error;
  }
  return path.join(lock, name);
}

export async function runPackageGate(checker: string, verify: boolean): Promise<void> {
  const root = path.resolve('test-results/package');
  const work = acquire(root);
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
    const child = spawn(command, args, { stdio: 'inherit', detached });
    const closed = once(child, 'close');
    if (child.pid !== undefined) {
      group = detached ? -child.pid : child.pid;
      try {
        writeFileSync(path.join(work, '.starting'), String(group));
        renameSync(path.join(work, '.starting'), path.join(work, '.child'));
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
    renameSync(record, sidecar);
    linkSync(sidecar, stable);
    console.log(
      `Package and clean npm consumer verified: ${tarball.path} (sha256 ${tarball.sha256}, integrity ${tarball.integrity}, shasum ${tarball.shasum}, ${tarball.size} bytes, ${tarball.files} files)`,
    );
  } finally {
    for (const signal of signals) process.off(signal, stop);
    release(work);
  }
}
