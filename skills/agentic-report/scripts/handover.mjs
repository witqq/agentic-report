#!/usr/bin/env node
// Optional handover evidence. Build once in a temporary location and, with --artifact,
// compare the supplied HTML. --code also checks visible syntax colours using Chromium.
// --strict explicitly requests the full design, prose, measurement and checklist workflow.
// A directory digest covers index.html only. Always deliver its assets as well.

import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { checkCodePage } from './check-code-page.mjs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

import { CHECKLIST_FILE, checkChecklist, sourceFingerprint, stampGates } from './checklist.mjs';
import { commandFrom, editionSince, installedCommand, pinnedVersions } from './design-check.mjs';
import { checkPage } from './prose-check.mjs';
import { pageSource, readPageMarkdown, writePageMarkdown } from './source-files.mjs';
import { isCliEntry } from './cli-entry.mjs';

const scripts = path.dirname(fileURLToPath(import.meta.url));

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

export async function runDesignCheck(source, cli, since) {
  const args = [
    path.join(scripts, 'design-check.mjs'),
    source,
    ...(cli === undefined ? [] : ['--cli', cli]),
    ...(since === undefined ? [] : ['--since', since]),
  ];
  const { code, stdout, stderr } = await run(process.execPath, args);
  if (code !== 0) {
    return {
      name: 'design-check',
      passed: false,
      findings: [
        {
          rule: 'design-check',
          id: 'design-check/failed',
          message: `design-check.mjs could not run: ${(stderr || stdout).trim().split('\n')[0]}`,
          hint: 'Fix the build first: node scripts/design-check.mjs reads the page through agentic-report inspect.',
        },
      ],
      summary: 'did not run',
    };
  }
  const result = JSON.parse(stdout);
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

export async function runMeasure(source, { cli, noBrowser, since }) {
  if (noBrowser !== undefined) {
    return {
      name: 'snapshot-measure',
      passed: true,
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
      source,
      '--measure',
      '--out',
      path.join(out, 'measure'),
      ...(since === undefined ? [] : ['--since', since]),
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

async function strictReview(source, { cli, noBrowser, since: sinceOption } = {}) {
  const { directory } = await pageSource(source);
  const checklistPath = path.join(directory, CHECKLIST_FILE);
  let since;
  let editionError;
  try {
    since = await editionSince(source, sinceOption);
  } catch (error) {
    editionError = error;
  }
  const [design, prose, measure] = await Promise.all([
    editionError === undefined
      ? runDesignCheck(source, cli, since)
      : Promise.resolve(missingEdition(editionError)),
    runProseCheck(source),
    runMeasure(source, { cli, noBrowser, since }),
  ]);
  const gates = [design, prose, measure];

  let checklist;
  const text = await readPageMarkdown(checklistPath, directory, { optional: true });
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
    const fingerprint = await sourceFingerprint(directory);
    const results = Object.fromEntries(gates.map((gate) => [gate.name, gate]));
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
    verdict: checks.every((check) => check.passed) ? 'pass' : 'fail',
    ...(since === undefined ? {} : { since }),
    checks,
  };
}

async function digest(file) {
  return createHash('sha256')
    .update(await readFile(file))
    .digest('hex');
}

async function checkArtifact(source, entry, before, cli, buildFlags, code) {
  const out = await mkdtemp(path.join(os.tmpdir(), 'agentic-report-handover-'));
  try {
    const [file, ...prefix] = await reportCommand(source, cli);
    const build = await run(file, [
      ...prefix,
      'build',
      source,
      '--output',
      path.join(out, 'artifact'),
      ...buildFlags,
    ]);
    const expected = records(build.stdout).find((record) => record.type === 'result')?.contentHash;
    if (build.code !== 0 || !expected)
      return 'The reference build failed. Run build with the same source and options to read its diagnostics.';
    if (!entry) return undefined;
    if (before !== expected || (await digest(entry)) !== expected)
      return 'The HTML differs from the build of this source. Pass the same CLI and build options used for the artifact.';
    if (code && !(await checkCodePage(entry)).passed)
      return 'The compiled HTML lacks visible syntax colours.';
    if ((await digest(entry)) !== before) return 'The compiled HTML changed during inspection.';
    return undefined;
  } finally {
    await rm(out, { recursive: true, force: true });
  }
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
        '\nBuilds once. --artifact compares HTML only (index.html for a directory). --code checks visible syntax colours in Chromium. --strict requests design, prose, measurements and a checklist.\n',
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
  const directory = artifact !== undefined && (await stat(artifact)).isDirectory();
  const artifactPath =
    artifact === undefined
      ? undefined
      : path.resolve(artifact, ...(directory ? ['index.html'] : []));
  const before = artifactPath && (await digest(artifactPath));
  const result = strict
    ? await strictReview(source, options)
    : { verdict: 'pass', checks: [], ...(since === undefined ? {} : { since }) };
  if (artifactPath || !strict) {
    const buildFlags = [];
    for (const [name, value] of Object.entries({
      format: format ?? (directory ? 'directory' : undefined),
      review,
      url,
      since: result.since,
    }))
      if (value !== undefined) buildFlags.push(`--${name}`, value);
    if (share) buildFlags.push('--share');
    const failure = await checkArtifact(source, artifactPath, before, cli, buildFlags, code);
    const name = code ? 'compiled-code' : artifactPath ? 'artifact' : 'build';
    const passed = failure === undefined;
    result.checks.push({
      name,
      passed,
      findings: passed
        ? []
        : [
            {
              rule: name,
              id: `${name}/artifact`,
              message: failure,
              hint: 'Rebuild and inspect the artifact before handover.',
            },
          ],
    });
    if (!passed) result.verdict = 'fail';
    if (artifactPath && result.verdict === 'pass')
      result.artifact = { path: artifactPath, sha256: before };
  }
  return result;
}

if (isCliEntry(import.meta.url))
  main(process.argv.slice(2)).catch((error) => {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 2;
  });
