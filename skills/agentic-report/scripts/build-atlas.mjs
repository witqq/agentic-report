#!/usr/bin/env node
/** Build actual packaged examples; the gallery adds navigation, not author code to them. */
import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, realpath, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { commandFrom, installedCommand, pinnedVersions, takeOption } from './design-check.mjs';

const run = promisify(execFile);
const cliOption = takeOption(process.argv.slice(2), '--cli');
const at = cliOption.rest.indexOf('--out');
if (
  at < 0 ||
  !cliOption.rest[at + 1] ||
  cliOption.rest[at + 1].startsWith('--') ||
  cliOption.value === ''
)
  throw new Error('Use --out <absent or empty directory> [--cli <compiler command>].');
const out = path.resolve(cliOption.rest[at + 1]);
if ((await readdir(out).catch(() => [])).length)
  throw new Error('Atlas output must be absent or empty.');
const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const packaged = await readFile(path.join(packageRoot, 'package.json'), 'utf8')
  .then((text) => JSON.parse(text).name === 'agentic-report')
  .catch(() => false);
const command =
  cliOption.value !== undefined
    ? await commandFrom(cliOption.value)
    : packaged
      ? [process.execPath, path.join(packageRoot, 'dist/node/cli.js')]
      : ((await installedCommand(process.cwd())) ?? [
          'npx',
          '--yes',
          `agentic-report@${(await pinnedVersions()).version}`,
        ]);
const [executable, ...prefix] = command;
const { stdout } = await run(executable, [...prefix, 'examples', '--json'], {
  maxBuffer: 64 * 1024 * 1024,
});
const catalog = JSON.parse(stdout);
const entry = catalog.examples.find((example) => example.starter !== undefined)?.entry;
if (typeof entry !== 'string' || !path.isAbsolute(entry))
  throw new Error('The selected compiler did not return an installed starter entry.');
const root = path.resolve(path.dirname(entry), '../..');
if (JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8')).name !== 'agentic-report')
  throw new Error('The selected compiler entry does not belong to an agentic-report package.');
const { buildReport } = await import(pathToFileURL(path.join(root, 'dist/node/index.js')).href);
const examples = path.join(await realpath(root), 'examples');
if ((await realpath(examples)) !== examples)
  throw new Error('Expected the packaged examples directory.');
const manifestFile = path.join(examples, 'manifest.json');
if ((await realpath(manifestFile)) !== manifestFile)
  throw new Error('Expected the packaged examples manifest.');
const manifest = JSON.parse(await readFile(manifestFile, 'utf8'));
if (!Array.isArray(manifest.previews) || !manifest.previews.length)
  throw new Error(
    'This compiler has no gallery routes. Use --cli with a matching agentic-report installation.',
  );
const previews = new Map(manifest.previews.map((route) => [route.entry, route]));

// Use only package-owned, hash-bound sources. A checkout can also contain an
// author's edits, credentials or other neighbours that must never travel with a gallery.
function local(file) {
  if (
    typeof file !== 'string' ||
    !/^examples\/[a-zA-Z0-9._/-]+$/u.test(file) ||
    file.split('/').some((part) => !part || part === '.' || part === '..')
  )
    throw new Error(`Invalid gallery path: ${file}`);
  return file;
}
const sources = new Map();
for (const example of manifest.examples) {
  for (const file of example.files) {
    if (file.path === 'brief.md') continue;
    const relative = local(`examples/${example.path}/${file.path}`);
    const src = await realpath(path.join(root, relative));
    if (!src.startsWith(examples + path.sep))
      throw new Error(`Source outside the examples directory: ${relative}`);
    const bytes = await readFile(src);
    if (createHash('sha256').update(bytes).digest('hex') !== file.sha256)
      throw new Error(
        `Changed gallery source: ${relative}. Use the matching installed package or regenerate the authoring manifest.`,
      );
    sources.set(relative, bytes);
  }
}
await mkdir(out, { recursive: true });
const entries = catalog.examples.map((e) => ({
  name: e.id,
  description: e.description,
  input: e.entry,
  primary: true,
  title: e.title,
}));
for (const page of catalog.companions ?? []) {
  const parent = catalog.examples.find((e) => e.id === page.example);
  const suffix = path
    .relative(path.dirname(parent.entry), page.entry)
    .slice(0, -3)
    .split(path.sep)
    .join('-');
  entries.push({
    name: `${page.example}-${suffix}`,
    description: `${page.example} / ${suffix}`,
    title: page.title,
    input: page.entry,
  });
}
for (const extension of catalog.extensions ?? []) {
  for (const input of extension.examples)
    if (!entries.some((e) => e.input === input)) {
      const name = `${extension.name}-${path.basename(input, '.md')}`;
      entries.push({
        name,
        title: name,
        description: extension.description,
        input,
        extension: true,
      });
    }
}
const esc = (s) =>
  s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
const links = [];
const names = new Set();
const targets = new Set(sources.keys());
for (const e of entries) {
  if (!/^[a-z0-9._-]+$/iu.test(e.name) || names.has(e.name))
    throw new Error(`Invalid or duplicate gallery name: ${e.name}`);
  names.add(e.name);
  const relative = path.relative(root, e.input).split(path.sep).join('/');
  if (!e.extension && !sources.has(relative))
    throw new Error(`Unlisted gallery source: ${relative}`);
  const route = previews.get(relative);
  // Public companion pages can have a directory index and a previous edition.
  // Other examples open beside their Markdown so links keep their original base.
  e.file = e.extension
    ? `${e.name}.html`
    : local(
        route?.href ??
          (e.primary
            ? path.posix.join(path.posix.dirname(relative), 'index.html')
            : relative.replace(/\.md$/u, '.html')),
      );
  if (!e.file.endsWith('.html') || targets.has(e.file) || e.file === 'index.html')
    throw new Error(`Invalid or duplicate gallery output: ${e.file}`);
  targets.add(e.file);
  if (route?.since && !sources.has(route.since))
    throw new Error(`Unlisted gallery comparison: ${route.since}`);
  e.build = {
    input: e.extension ? e.input : path.join(out, relative),
    output: path.join(out, e.file),
    ...(route?.since ? { since: path.join(out, route.since) } : {}),
    ...(route?.review ? { review: route.review } : {}),
  };
  if (!e.extension) e.source = relative;
}
for (const route of previews.values())
  if (!targets.has(route.href))
    throw new Error(
      `The selected compiler did not supply ${route.entry}. Use --cli with a matching installation.`,
    );
for (const [file, bytes] of sources) {
  const destination = path.join(out, file);
  await mkdir(path.dirname(destination), { recursive: true });
  await writeFile(destination, bytes, { flag: 'wx' });
}
for (const e of entries) {
  const file = e.file;
  await mkdir(path.dirname(e.build.output), { recursive: true });
  await buildReport(e.build);
  links.push(
    `<article><small>${esc(e.name)}</small><h2>${esc(e.title)}</h2><p>${esc(e.description)}</p><a href="${esc(file)}" target="preview">Preview</a> · <a href="${esc(file)}">Open page ↗</a>${e.source ? ` · <a href="${esc(e.source)}">Source</a>` : ''}</article>`,
  );
}
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Report examples atlas</title>
<style>
*{box-sizing:border-box}body{margin:0;color:#15372e;background:#f8f8f3;font:16px/1.5 system-ui}
main{display:grid;grid-template-columns:minmax(310px,28vw) 1fr;height:100dvh}
aside{overflow:auto;padding:0 1.4rem}
header{position:sticky;top:0;padding:1.2rem 0;background:#f8f8f3}
h1{font:2rem Georgia,serif;margin:0 0 1rem}
iframe{width:100%;height:100%;border:0;border-left:1px solid #becac3;background:white}
article{padding:1.3rem .5rem;border-top:1px solid #becac3;overflow-wrap:anywhere}
article:has([aria-current]){background:#e2eee5}
small{font:13px monospace;color:#406c5d}
h2{font-size:1.15rem;line-height:1.2;margin:.4rem 0}
p{margin:.5rem 0 .85rem}
a{color:#10634e;text-underline-offset:.2em}
input{font:inherit;padding:.6rem;width:100%;border:1px solid #8a9e97;border-radius:6px}
@media(max-width:760px){main{grid-template-columns:1fr;grid-template-rows:42% 58%}iframe{grid-row:1;border:0;border-bottom:1px solid #becac3}header{padding:.5rem 0}h1{font-size:1.25rem;margin-bottom:.5rem}}
</style></head><body><main><aside><header><h1>Agentic Report · Atlas</h1><input id="search" type="search" aria-label="Search examples" placeholder="Find a topic or example"></header>
${links.join('')}<p id="empty" hidden>No matching examples.</p></aside><iframe name="preview" title="Interactive page preview" src="${esc(entries[0].file)}"></iframe></main>
<script>
const items=[...document.querySelectorAll('article')];
document.querySelector('#empty').setAttribute('role','status');
document.querySelector('#search').oninput=e=>{
  const q=e.target.value.toLowerCase().trim();
  for(const a of items)a.hidden=!a.textContent.toLowerCase().includes(q);
  document.querySelector('#empty').hidden=items.some(a=>!a.hidden);
};
const previews=document.querySelectorAll('[target=preview]');
previews[0].setAttribute('aria-current','page');
for (const a of previews)a.addEventListener('click',()=>{for(const other of previews)other.removeAttribute('aria-current');a.setAttribute('aria-current','page')});
</script></body></html>`;
await writeFile(path.join(out, 'index.html'), html);
console.log(JSON.stringify({ index: path.join(out, 'index.html'), previews: entries.length }));
