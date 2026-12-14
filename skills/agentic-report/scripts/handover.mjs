#!/usr/bin/env node
// Optional handover evidence. Build once in a temporary location and, with --artifact,
// compare every file in the supplied build. --code also checks visible syntax colours using Chromium.
// --strict explicitly requests the full design, prose, measurement and checklist workflow.

import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { constants } from 'node:fs';
import { lstat, mkdtemp, open, readdir, rm } from 'node:fs/promises';
import { checkCodePage } from './check-code-page.mjs';
import os from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';

import { CHECKLIST_FILE, checkChecklist, sourceFingerprint, stampGates } from './checklist.mjs';
import {
  commandFrom,
  editionSince,
  inspectDesign,
  installedCommand,
  pinnedVersions,
} from './design-check.mjs';
import { checkPage } from './prose-check.mjs';
import { pageSource, readPageMarkdown, writePageMarkdown } from './source-files.mjs';
import { isCliEntry } from './cli-entry.mjs';

/** Runs a command and returns its exit code and output without throwing on a non-zero exit. */
function run(file, args) {
  return new Promise((resolve) => {
    execFile(file, args, { maxBuffer: 256 * 1024 * 1024 }, (error, stdout, stderr) => {
      const code =
        error === null ? 0 : typeof error.code === 'number' ? error.code : error.code ? 127 : 1;
      resolve({
        code,
        stdout: String(stdout),
        stderr: String(stderr),
        missing: error?.code === 'ENOENT',
      });
    });
  });
}

function records(stdout) {
  return stdout
    .split('\n')
    .filter((line) => line.trim().startsWith('{'))
    .map((line) => {
      try {
        return JSON.parse(line);
      } catch {
        return undefined;
      }
    })
    .filter((record) => record !== undefined);
}

export async function runDesignCheck(source, options) {
  let result;
  try {
    result = await inspectDesign(source, options);
  } catch {
    return {
      name: 'design-check',
      passed: false,
      findings: [
        {
          rule: 'design-check',
          id: 'design-check/failed',
          message: 'The compiler could not inspect the page with its delivery settings.',
          hint: 'Fix the build first: node scripts/design-check.mjs reads the page through agentic-report inspect.',
        },
      ],
      summary: 'did not run',
    };
  }
  const required = new Set(['DR-BRIEF', 'DR-BRIEF-MATCH', 'DR-EMPTY-STATE']);
  const findings = [
    // Only the explicit strict workflow requires a brief. Use the same confined read
    // as design-check so a stale completed checklist cannot stand in for the file.
    ...(result.brief === null
      ? [
          {
            rule: 'DR-BRIEF',
            id: 'design-check/brief',
            message: 'Strict review requires brief.md beside the page.',
            hint: 'Restore the completed brief. Use init --brief for new strict projects.',
          },
        ]
      : []),
    ...result.advice.map((item) => (required.has(item.rule) ? item : { ...item, advisory: true })),
    ...result.rejectedSwitches.map((entry) => ({
      rule: entry.rule,
      id: 'design-check/rejected-switch',
      message: `brief.md switches ${entry.rule} off, but ${entry.problem}.`,
      hint: 'Under «Checks switched off» write `- DR-RULE: reason` with a rule the check knows.',
    })),
  ];
  const blocking = findings.filter((item) => !item.advisory).length;
  return {
    name: 'design-check',
    sourceFiles: result.sourceFiles,
    previousSourceFiles: result.previousSourceFiles,
    passed: blocking === 0,
    findings,
    summary: `${blocking} blocking findings, ${findings.length - blocking} suggestions, ${result.switchedOff.length} switched off`,
  };
}

export async function runProseCheck(source) {
  const result = await checkPage(source);
  const rejected = result.rejectedSwitches.map((entry) => ({
    rule: entry.rule,
    id: 'prose-check/rejected-switch',
    message: `brief.md switches ${entry.rule} off, but ${entry.problem}.`,
    hint: 'Under «Checks switched off» write `- PR-RULE: reason` or `- PR-RULE file.md:line: reason`.',
  }));
  const weak = result.findings.length - result.blocking;
  return {
    name: 'prose-check',
    passed: result.blocking === 0 && rejected.length === 0,
    findings: [...result.findings, ...rejected],
    summary:
      result.blocking === 0 && rejected.length === 0
        ? `0 blocking findings${weak > 0 ? `, ${weak} weak alone left` : ''}${result.switchedOff.length > 0 ? `, ${result.switchedOff.length} switched off in brief.md` : ''}`
        : `${result.blocking} blocking findings`,
  };
}

/** Fields of one measure record that count, as findings. */
function measureFindings(record) {
  const shot = `${record.width}px ${record.scheme} ${record.motion}`;
  const found = [];
  const add = (field, detail) =>
    found.push({
      rule: `measure:${field}`,
      id: `snapshot-measure/${field}`,
      message: `${shot}: ${field} ${detail}`,
      hint: 'What the field means and how to fix it: references/process.md «Look at the result»; node scripts/craft.mjs phone.',
    });
  for (const [field, value] of Object.entries(record)) {
    if (['type', 'runId', 'width', 'scheme', 'motion', 'pageHeight', 'defects'].includes(field))
      continue;
    if (field === 'unmeasuredContrast') continue;
    if (typeof value === 'number' && value > 0) add(field, `= ${value}`);
    else if (Array.isArray(value) && value.length > 0) {
      if (field === 'stops') {
        const cut = value.filter((stop) => stop.fits === false).length;
        if (cut > 0) add(field, `${cut} stops do not fit`);
      } else add(field, `${value.length} found`);
    } else if (value !== null && typeof value === 'object') {
      if (typeof value.count === 'number' && value.count > 0 && field !== 'tables')
        add(field, `${value.count} found`);
      if (field === 'tables')
        for (const kind of ['wide', 'sparse', 'deadSurface', 'flushText'])
          if ((value[kind]?.count ?? 0) > 0) add(`tables.${kind}`, `${value[kind].count} found`);
      if (field === 'readingColumn' && value.narrow === true)
        add(field, `narrow: ${Math.round((value.share ?? 0) * 100)}% of the window`);
      if (field === 'diagramLabels' && ((value.small ?? 0) > 0 || (value.clipped ?? 0) > 0))
        add(field, `${value.small ?? 0} small, ${value.clipped ?? 0} clipped`);
      if (field === 'firstScreen') {
        if (value.heading === false) add(field, 'the title is not on the first screen');
        if (value.actionOnPage === true && value.action === false)
          add(field, 'the primary action is not on the first screen');
      }
    }
  }
  if (found.length === 0 && record.defects > 0) add('defects', `= ${record.defects}`);
  return found;
}

async function reportCommand(source, cli, measure = false) {
  if (cli !== undefined) return commandFrom(cli);
  const installed = await installedCommand(source);
  if (installed !== undefined) return installed;
  const { version, playwright } = await pinnedVersions();
  if (!measure) return ['npx', '--yes', `agentic-report@${version}`];
  return [
    'npx',
    '--yes',
    '-p',
    `agentic-report@${version}`,
    '-p',
    `playwright@${playwright ?? 'latest'}`,
    'agentic-report',
  ];
}

export async function runMeasure(source, { cli, noBrowser, since, artifact, contentHash }) {
  if (noBrowser !== undefined) {
    return {
      name: 'snapshot-measure',
      passed: false,
      findings: [],
      skipped: noBrowser,
      summary: `not measured, no browser: ${noBrowser}`,
    };
  }
  const out = await mkdtemp(path.join(os.tmpdir(), 'agentic-report-measure-'));
  try {
    const [file, ...prefix] = await reportCommand(source, cli, true);
    const { code, stdout, stderr, missing } = await run(file, [
      ...prefix,
      'snapshot',
      ...(artifact === undefined ? [source] : [artifact, '--from-build', contentHash]),
      '--measure',
      '--out',
      path.join(out, 'measure'),
      ...(artifact !== undefined || since === undefined ? [] : ['--since', since]),
    ]);
    const all = records(stdout);
    const diagnostics = all.filter(
      (record) => record.type === 'diagnostic' && record.level === 'error',
    );
    if (code !== 0 || missing) {
      const browser = diagnostics.find((record) => record.code === 'SNAPSHOT_BROWSER_MISSING');
      return {
        name: 'snapshot-measure',
        passed: false,
        findings: [
          browser === undefined
            ? {
                rule: 'measure:run',
                id: 'snapshot-measure/failed',
                message: `snapshot --measure failed: ${diagnostics.map((record) => `${record.code}: ${record.message}`).join('; ') || (stderr || stdout).trim().split('\n')[0] || `exit ${code}`}`,
                hint: 'Fix what the diagnostics name, then run the gate again.',
              }
            : {
                rule: 'measure:browser',
                id: 'snapshot-measure/browser-missing',
                message: browser.message,
                hint: `${browser.remediation ?? 'Install Playwright and its Chromium.'} Where no browser can run, pass --no-browser "<reason>"; the reason goes into the checklist and the verdict.`,
              },
        ],
        summary: browser === undefined ? 'the measure failed' : 'no browser to measure with',
      };
    }
    const measures = all.filter((record) => record.type === 'measure');
    const defects = measures.reduce((sum, record) => sum + (record.defects ?? 0), 0);
    const findings = measures
      .filter((record) => (record.defects ?? 0) > 0)
      .flatMap(measureFindings);
    return {
      name: 'snapshot-measure',
      passed: measures.length > 0 && defects === 0,
      findings:
        measures.length === 0
          ? [
              {
                rule: 'measure:run',
                id: 'snapshot-measure/empty',
                message: 'snapshot --measure returned no measure.',
                hint: 'Run the snapshot command by hand and read its output.',
              },
            ]
          : findings,
      summary:
        defects === 0
          ? `0 defects in ${measures.length} shots`
          : `${defects} defects in ${measures.length} shots`,
    };
  } finally {
    await rm(out, { recursive: true, force: true });
  }
}

/** The design-check gate when the previous edition cannot be found: nothing is checked against it. */
function missingEdition(error) {
  return {
    name: 'design-check',
    passed: false,
    findings: [
      {
        rule: 'edition',
        id: 'handover/edition-missing',
        message: error instanceof Error ? error.message : String(error),
        hint: 'Pass the page the person saw last with --since, or correct the `Previous edition:` line of brief.md; remove the line for a first edition.',
      },
    ],
    summary: 'the previous edition is missing',
  };
}

// Only the explicitly resolved edition may authorize a read outside the current source.
async function previousFingerprint(since, inputs) {
  if (since === undefined) return undefined;
  const { directory, resolved, isDirectory } = await pageSource(since);
  if (!inputs)
    return JSON.stringify([
      resolved,
      await digest(isDirectory ? path.join(directory, 'index.html') : resolved),
    ]);
  if (isDirectory && (await readdir(directory)).includes('index.html'))
    throw new Error('The previous source became an HTML delivery.');
  return JSON.stringify([
    resolved,
    await sourceFingerprint(directory, inputs, { includeBrief: false }),
  ]);
}

async function strictReview(source, options, baseline, checkArtifact) {
  const { cli, noBrowser, since: sinceOption, artifact, contentHash } = options;
  const { directory, checklistPath, text, fingerprint, design, since } = baseline;
  const [prose, measure] = await Promise.all([
    runProseCheck(source),
    runMeasure(source, { cli, noBrowser, since, artifact, contentHash }),
  ]);
  const gates = [design, prose, measure];

  let checklist;
  if (checkArtifact && !(await checkArtifact()))
    return failure('artifact', 'The artifact changed during inspection.');
  if (
    (await sourceFingerprint(directory, design.sourceFiles).catch(() => null)) !== fingerprint ||
    (await previousFingerprint(since, design.previousSourceFiles).catch(() => null)) !==
      baseline.previous ||
    (await pageSource(source)).resolved !== baseline.resolved ||
    (await readPageMarkdown(checklistPath, directory, { optional: true })) !== text
  )
    return failure(
      'checklist',
      'The source or checklist changed during inspection. Repeat the check on one revision.',
    );
  if (design.sourceFiles?.includes(CHECKLIST_FILE))
    return failure('checklist', 'The checklist is part of the page source. Keep it separate.');
  if (text === undefined) {
    checklist = {
      name: 'checklist',
      passed: false,
      findings: [
        {
          rule: 'checklist',
          id: 'checklist/missing',
          message: `There is no ${CHECKLIST_FILE} beside the page.`,
          hint: 'Start it at the first step: node scripts/checklist.mjs init <page-directory>.',
        },
      ],
    };
  } else {
    const results = Object.fromEntries(gates.map((gate) => [gate.name, gate]));
    if (design.sourceFiles)
      await writePageMarkdown(checklistPath, directory, stampGates(text, fingerprint, results));
    const state = await checkChecklist(directory, { since: sinceOption });
    checklist = {
      name: 'checklist',
      passed: state.passed,
      findings: [
        ...(state.empty
          ? [
              {
                rule: 'checklist',
                id: 'checklist/empty',
                message: 'checklist.md has no items.',
                hint: 'Write it with node scripts/checklist.mjs init.',
              },
            ]
          : []),
        ...state.open.map((label) => ({
          rule: 'checklist',
          id: 'checklist/open',
          message: `Open: ${label}`,
          hint: 'Close it with its evidence after an arrow: `- [x] item → evidence`, or `- [n/a] item → reason`.',
        })),
      ],
    };
  }
  const checks = [...gates, checklist].map(({ name, passed, findings, skipped }) => ({
    name,
    passed,
    ...(skipped === undefined ? {} : { skipped }),
    findings,
  }));
  return {
    verdict: checks.every((check) => check.passed || check.skipped) ? 'pass' : 'fail',
    ...(since === undefined ? {} : { since }),
    checks,
  };
}

async function digest(file) {
  const handle = await open(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const info = await handle.stat();
    if (!info.isFile() || info.nlink !== 1)
      throw new Error('Expected an independent regular file.');
    const hash = createHash('sha256');
    for await (const chunk of handle.createReadStream({ autoClose: false })) hash.update(chunk);
    return hash.digest('hex');
  } finally {
    await handle.close();
  }
}

// Match the complete inventory. Do not follow links or open submitted HTML in the code checker.
async function inventory(target) {
  const info = await lstat(target);
  if (info.isFile()) return [['html', await digest(target)]];
  if (!info.isDirectory()) throw new Error('Expected a regular page or folder.');
  const entries = await readdir(target);
  const assets = path.join(target, 'assets');
  if (
    entries.length !== 2 ||
    !entries.includes('index.html') ||
    !entries.includes('assets') ||
    !(await lstat(assets)).isDirectory()
  )
    throw new Error('Expected only index.html and assets.');
  const files = [['index.html', await digest(path.join(target, 'index.html'))]];
  for (const name of (await readdir(assets)).sort())
    files.push(['assets/' + name, await digest(path.join(assets, name))]);
  return files;
}

function failure(name, message) {
  return {
    verdict: 'fail',
    checks: [
      {
        name,
        passed: false,
        findings: [
          {
            rule: name,
            id: name + '/artifact',
            message,
            hint: 'Rebuild and inspect the complete artifact before handover.',
          },
        ],
      },
    ],
  };
}

async function main(argv) {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      help: { type: 'boolean', short: 'h' },
      artifact: { type: 'string' },
      cli: { type: 'string' },
      strict: { type: 'boolean' },
      code: { type: 'boolean' },
      'no-browser': { type: 'string' },
      since: { type: 'string' },
      format: { type: 'string' },
      review: { type: 'string' },
      url: { type: 'string' },
      share: { type: 'boolean' },
    },
  });
  const { 'no-browser': noBrowser, ...flags } = values;
  if (noBrowser !== undefined && noBrowser.trim().length === 0)
    throw new Error('--no-browser needs the reason no browser can run here, in quotes.');
  const [source] = positionals;
  const usage =
    'Usage: handover.mjs <page-source> [--strict] [--cli "<command>"] [--no-browser "<reason>"] [--since <previous-edition>] [--artifact <html-or-directory> [--code] [--format <format>] [--review <path>] [--url <url>] [--share]]';
  if (flags.help) {
    process.stdout.write(
      usage +
        '\nBuilds once. --artifact compares a standalone file or the entire directory, including assets. --code checks visible syntax colours in Chromium. --strict requests design, prose, measurements and a checklist.\n',
    );
    return;
  }
  if (positionals.length !== 1) throw new Error(usage);
  const result = await handover(source, { ...flags, noBrowser: noBrowser?.trim() });
  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  if (result.verdict !== 'pass') process.exitCode = 1;
}

export async function handover(source, options = {}) {
  const {
    artifact,
    cli,
    strict = false,
    code = false,
    noBrowser,
    since,
    format,
    review,
    url,
    share,
  } = options;
  if (code && !artifact) throw new Error('--code requires --artifact.');
  if (noBrowser !== undefined && !strict)
    throw new Error('--no-browser only applies to --strict measurements.');
  if (artifact === undefined && [format, review, url, share].some((value) => value !== undefined))
    throw new Error('Artifact build options require --artifact.');
  const name = code ? 'compiled-code' : artifact === undefined ? 'build' : 'artifact';
  const unavailable = () =>
    failure(
      name,
      'The artifact is missing or contains an unreadable file, unexpected entry or symbolic link.',
    );
  const before =
    artifact === undefined ? undefined : await inventory(artifact).catch(() => undefined);
  if (artifact !== undefined && !before) return unavailable();
  const directory = before?.[0][0] === 'index.html';
  let selectedSince = since;
  let baseline;
  if (strict) {
    const { directory: root, resolved } = await pageSource(source);
    const checklistPath = path.join(root, CHECKLIST_FILE);
    if (resolved === checklistPath) throw new Error('The page cannot be its own checklist.');
    const text = await readPageMarkdown(checklistPath, root, { optional: true });
    try {
      selectedSince = await editionSince(source, since);
    } catch (error) {
      return { verdict: 'fail', checks: [missingEdition(error)] };
    }
    const design = await runDesignCheck(source, {
      ...options,
      since: selectedSince,
      format: format ?? (directory ? 'directory' : undefined),
    });
    if (!design.sourceFiles) return { verdict: 'fail', checks: [design] };
    // Inspection resolves aliases. Keep the requested review path too, so retargeting it invalidates a stamp.
    if (review !== undefined)
      design.sourceFiles = [...new Set([...design.sourceFiles, decodeURIComponent(review)])];
    baseline = {
      directory: root,
      checklistPath,
      text,
      design,
      since: selectedSince,
      fingerprint: await sourceFingerprint(root, design.sourceFiles),
      resolved,
      previous: await previousFingerprint(selectedSince, design.previousSourceFiles),
    };
    if (artifact === undefined) return strictReview(source, options, baseline);
  }
  const out = await mkdtemp(path.join(os.tmpdir(), 'agentic-report-handover-'));
  try {
    const reference = path.join(out, 'artifact');
    const [file, ...prefix] = await reportCommand(source, cli);
    const args = [...prefix, 'build', source, '--output', reference];
    for (const [key, value] of Object.entries({
      format: format ?? (directory ? 'directory' : undefined),
      review,
      url,
      since: selectedSince,
    }))
      if (value !== undefined) args.push('--' + key, value);
    if (share) args.push('--share');
    const build = await run(file, args);
    const result = records(build.stdout).find((record) => record.type === 'result');
    if (build.code !== 0 || !result?.contentHash)
      return failure(
        name,
        'The reference build failed. Run build with the same source and options to read its diagnostics.',
      );
    const success = { name, passed: true, findings: [] };
    if (artifact === undefined)
      return { verdict: 'pass', checks: [success], ...(since === undefined ? {} : { since }) };
    const expected = await inventory(reference);
    if (JSON.stringify(expected) !== JSON.stringify(before))
      return failure(
        name,
        'The HTML or a resource differs from the build of this source. Pass the original build options and include all assets.',
      );
    const entry = directory ? path.join(reference, 'index.html') : reference;
    if (code && !(await checkCodePage(entry)).passed)
      return failure(name, 'The compiled HTML lacks visible syntax colours.');
    const checkArtifact = async () =>
      JSON.stringify(await inventory(artifact).catch(() => undefined)) === JSON.stringify(expected);
    if (!strict && !(await checkArtifact()))
      return failure(name, 'The artifact changed during inspection.');
    const reviewResult = strict
      ? await strictReview(
          source,
          {
            ...options,
            format: result.format,
            since: selectedSince,
            contentHash: result.contentHash,
          },
          baseline,
          checkArtifact,
        )
      : { verdict: 'pass', checks: [], ...(since === undefined ? {} : { since }) };
    if (reviewResult.checks.some((check) => check.name === 'artifact')) return reviewResult;
    reviewResult.checks.push(success);
    if (reviewResult.verdict === 'pass')
      reviewResult.artifact = { path: path.resolve(artifact), sha256: result.contentHash };
    return reviewResult;
  } finally {
    await rm(out, { recursive: true, force: true });
  }
}

if (isCliEntry(import.meta.url))
  main(process.argv.slice(2)).catch((error) => {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 2;
  });
