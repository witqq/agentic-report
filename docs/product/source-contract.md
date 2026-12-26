# Declarative source contract

This document defines the current author-facing input to `agentic-report`. Agents write content and
semantic intent; they do not write JSX, templates with executable helpers, page layout, or browser code in
the page itself. What one design needs beyond the built-in vocabulary comes through the page
[extensions](#extensions) it declares.

The implementation behind this source contract is described in [`../ARCHITECTURE.md`](../ARCHITECTURE.md).
Only the syntax below and the generated schemas are accepted.

## Source directory

The input is a Markdown file or a directory containing `report.md` or `index.md`. A source directory may
also contain one YAML/JSON manifest, confined English/Russian alternate Markdown entries, Markdown partials,
images, local recordings, frame strips, downloadable resources, and fonts. References are relative
to the primary entry's canonical directory. The compiler resolves symbolic links before reading contents and rejects a canonical target
outside that directory.

## Local hosting

The optional `serve` command and `serveReport()` from `agentic-report/live` host this same declarative
source locally with the existing author Codex session by default; a separate agent is an explicit option.
They add no metadata fields or directive syntax. The root ESM API
and ordinary builds remain offline. The
[live operating guide](../../skills/agentic-report/references/process.md#live-local-document) defines the
host lifecycle, contextual questions, mirrored same-author text history, durable cancellable discussion
and read-side visual controls; the
static Review/Response contracts below remain separate. Live theme defaults follow that guide and do not
change ordinary build defaults or rewrite source metadata.

## Metadata

Metadata can be frontmatter or `agentic-report.yaml`, `agentic-report.yml`, or `agentic-report.json`.
Frontmatter takes precedence. Plain Markdown needs no metadata.

To update an entry with `contractVersion: 1`, set it to `2` or omit it in all language variants.
Use `media="natural"` in place of `media="mask"`. Replace `reveal="true"` with `transition="reveal"`
unless an explicit transition already controls the entrance. Remove `reveal="false"`.
In a flow diagram, rename `direction` to `layout` and keep its value.

- `contractVersion` names the source version. Only `2` is accepted and it is the default.
- `title`: non-empty document title; when omitted, the first level-one heading or filename is used;
- `description`: plain-text metadata description;
- `language`: tag used on `<html lang>`; the current accepted subset is a 2–8 ASCII-letter primary tag
  followed by optional 2–8 character ASCII alphanumeric subtags; default `und` means undetermined. `ru`
  and its subtags select complete Russian package-owned reader chrome; `en`, `und`, and every unsupported
  language select complete English chrome on a single-language page. The package does not translate
  authored Markdown or CLI diagnostics. Visible and accessible package-generated chart numbers use the
  same selected locale;
- `localizations`: optional fixed object whose `en` and `ru` values are confined relative `.md` entry
  paths. The primary entry must itself resolve to `en` or `ru`, may not repeat its own locale, and remains
  the fallback. Every alternate must declare the matching `language`, use the same `contractVersion`, be a
  distinct ordinary file, and may contain only `contractVersion`, `title`, `description`, and `language`
  metadata. Presentation, output, `url`, and `image` settings come from the primary entry. An empty object, unsupported
  locale, recursive localization declaration, canonical alias, or lexical/symlink escape fails before
  publication;
- `url`: optional absolute `http`/`https` address the page is served from, without user name, password
  or `#fragment`; it is normalized to its canonical URL form and never requested. With a URL the page head
  carries `<link rel="canonical">`, `og:type`, `og:url`, `og:title`, `og:description`, `og:locale` with one
  `og:locale:alternate` per other embedded language, and a Twitter card, all taken from the primary entry.
  A language tag with a two-letter region maps to `ll_TT` (`pt-BR` → `pt_BR`); `en` and `ru` without a
  region map to `en_US` and `ru_RU`; other tags without a two-letter region and `und` get no `og:locale`.
  Give a page served as a directory index its address with the trailing `/` (`https://example.com/guide/`),
  because the social image address is resolved against it. A page with more than one language variant
  also carries `<link rel="alternate" hreflang>` for each language and `hreflang="x-default"`, all pointing
  at the same address, because the variants share it and the page picks one from the reader's languages.
  Without a URL the head carries none of these tags;
- `image`: optional confined relative path to a PNG, JPEG, WebP, GIF, or AVIF social preview image. A
  `directory` build with a URL writes it under `assets/` with a content-hash name and publishes the absolute
  address as `og:image` and `twitter:image` with a `summary_large_image` card. A `single-file` build, or a
  build without a URL, omits the image and reports `SOCIAL_IMAGE_NOT_PUBLISHED`. Another file type, or a
  path that is not a regular file, fails with `INVALID_SOCIAL_IMAGE` at the `image` field, and a path that
  leaves the source directory is refused like any other local reference;
- `data`: optional list of up to 16 confined relative paths to JSON files the page reads when it builds;
  see «Page data» below. It belongs to the primary entry, and every language variant reads the same files;
- `theme`: a built-in theme name (`neutral` by default; the built-in themes with their intent and palette
  are listed in the generated [authoring catalog](../../skills/agentic-report/references/catalog.md#page-metadata)
  and by `getSourceContract()` under `page.themes`), a confined relative path to a `.yaml`, `.yml` or `.json` theme
  file, or a theme object in the frontmatter; see «Themes» below;
- `scheme`: `system`, `light`, or `dark`;
- `layout`: one of the page layouts listed in the
  [authoring catalog](../../skills/agentic-report/references/catalog.md#page-metadata) (`document` by
  default); `slides` turns the page into a presentation and `screens` into a page that moves one screen per
  gesture, both described under «Page navigation and motion»;
- `motion`: `none`, `restrained` or `expressive` (default); how much the page moves, as set by the author.
  The build refuses a technique above the level with `MOTION_LEVEL_EXCEEDED` at the place it is written
  (a recipe value is named with its recipe): `none` allows no entrance, scene, pointer effect, count,
  cascade, `count-up`, `:swap`, `:typing`, `:mark`, `spotlight` or `seam="fade"`; `restrained` allows one
  chapter entrance (`transition="log"` included), one pointer effect, and those counts and small in-place
  movements, but no `scene="progress|steps|scrub"`, `draw="scroll"`, `pulse`, `zoom`, `demo` with `play`,
  `transition="staged"`. The
  level is written on the root as `data-motion-level`; `none` stills the page for the runtime like reduced
  motion, and below `expressive` extension effects draw their still state (`reason: "motion-level"`);
- `schemeToggle`: boolean; default `true`; shows the reader's package-owned light/dark button;
- `themeSwitcher`: boolean; default `false`; adds a reader theme selector that swaps between the built-in
  themes and the page's own theme live without changing the color scheme;
- `topbar`: boolean; default `true`; renders the package top bar (title, contents button, page controls).
  `false` omits `.topbar`, the root carries `data-topbar="none"`,
  nothing is reserved above the content in any layout, theme, scheme, width, or print, and anchors, the
  contents sidebar, and sticky or pinned elements measure from the top edge (`--topbar-clearance` is
  15 px). The scheme toggle, language selector, and changes list go with the bar; `review` (or a prior
  review sidecar) and `themeSwitcher` with `topbar: false` fail with `INVALID_MANIFEST`;
- `review`: boolean; default `false`; ships Review Workspace. A build given a prior review sidecar enables it
  automatically;
- `extensions`: optional list of 1–32 unique relative paths to extension manifests (`.yaml`, `.yml`,
  `.json`), confined to the source root; primary entry only. See [Extensions](#extensions);
- `progress`: `none` (default), `page`, `chapters`, or `nodes`; `page` is a decorative normal-motion reading
  line, `chapters` a segment per chapter along the top bar that fills while the chapter is read and jumps to
  it, `nodes` the same chapters as a row of nodes on one line — passed chapters filled, the current one
  ringed;
- `opening`: `center` (default) or `start`; alignment of a landing page's title, introduction, and actions;
- `attribution`: boolean; default `true`; shows the package-owned footer link **Made with Agentic Report**
  to `https://agentic-report.witqq.dev/`. Set `false` to omit only that footer; authored links and prose are
  unchanged;
- `output.format`: `single-file` or `directory`;
- `output.maxInlineBytes`: positive size budget for resources embedded in one file; a single-file build above
  it fails with `INLINE_SIZE_BUDGET_EXCEEDED`.

Run `agentic-report schema` for the exact accepted manifest-input schema and defaults. Defaulted fields
remain optional in the emitted JSON Schema because the compiler accepts their omission. Use
`schema --scope directives` for directive grammar and constraints, or `schema --scope source` for the
complete source-object schema. The ESM API exposes defensive project-owned projections through
`getAuthoringSchema(scope)`, `getSourceContract()`, and `listExamples()`; concrete Zod schemas remain an
internal implementation detail. The complete checked JSON form is
[`../generated/source-contract.json`](../generated/source-contract.json),
and [`../../examples/manifest.json`](../../examples/manifest.json) binds packaged example identities to
their source-file SHA-256 hashes.

A multilingual build compiles the primary and every declared alternate, including each variant's partials
and local assets, into one artifact. The browser chooses the first available `en`/`ru` primary language in
ordered `navigator.languages`, or the primary entry when none matches. A native language selector appears
only when the artifact contains multiple variants. Manual switching atomically changes `<html lang>`, title,
description, article, navigation, package controls, visualization text/number formatting, review targets,
and response forms. Review threads, response drafts, and component state are restored only within their
locale during the current tab session. No locale choice uses storage, changes generated bytes, or triggers a
network request or browser-side compilation.

Primary `report.md`:

```yaml
---
title: Architecture decision
language: en
localizations:
  ru: report.ru.md
layout: document
---
```

Alternate `report.ru.md`:

```yaml
---
title: Архитектурное решение
language: ru
---
```

The ESM `initProject({ destination, starter?, title?, brief? })` operation initializes a registry-owned packaged starter
into an absent directory whose immediate parent is an existing directory. A symbolic-link parent is
resolved, and `projectPath` reports the resolved destination. It rejects
unknown starters, unsafe runtime option shapes, symlinks and special files, then fully reads the complete
local tree and verifies the registry entry before publication. The destination is claimed exclusively and
ordinary files use no-overwrite creation. Existing destinations are rejected unchanged. A later write
failure is structured and may leave the new destination incomplete; the operation never deletes or rolls
back its contents. CLI `init <destination> [--starter <id>] [--title <text>] [--brief] [--json]` adapts the same operation. Starter
eligibility and the single-default flag are registry metadata shared by discovery and init. There is one
starter per page category, named after it: `landing`, `document` (the default), `dashboard`, `answer`, and
`presentation`. By default the starter includes `report.md` and its Russian alternate. With `title` (CLI `--title`), init skips the example tree and writes `report.md` with the category layout and a single literal heading. Supply nonblank single-line text. To also request a
blank `brief.md` for project notes use `--brief` (Node `brief: true`, boolean, default `false`).
The filled sheet from the packaged sample is never copied. A starter is also a buildable example. The example inventory in `examples/manifest.json` records file
hashes and the local gallery’s public preview paths, including previous editions when applicable.
These are package data. A normal page build does not copy other pages addressed by relative links.

`page.categories` in `getSourceContract()` lists the five categories with their purpose, recommended layout,
subvariants, and brief dimensions, and every example in `examples` names its `category` and `subvariant`.
A category is a recommendation: the compiler never checks or restricts which directives, modes, or
effects a page of a given category uses.

Start with your own Markdown or edit the files from `init`, then run `build` and open
the resulting artifact through `file://`. Build runs the complete source and render preparation before it
publishes output, so neither `validate` nor `inspect` is a prerequisite. Use those read-only operations only
when their separate diagnostic or discovery result is useful.

The ESM `validateReport({ input, format?, review?, url?, since? })` and `inspectReport({ input, format?, review?, url?, since? })` operations use the
production source and render preparation without output publication. CLI `validate [input] [--format
<format>] [--url <url>] [--since <path>] [--json]` and `inspect [input] [--format <format>] [--url <url>] [--since <path>] [--json]` are adapters of the same
functions. Validation reports resolved project/entry identity, output format, derived runtime placement,
and warnings. Inspection reports paths relative to the selected directory (or the resolved entry’s directory for a file input), including a selected review file. For linked local inputs within the source root, the list includes both the selected name and its actual target. Do not collapse the two when checking for changes. With a Markdown comparison, `previousSourceFiles` lists paths relative to that separate source. Inspection includes the page `structure` (layout, motion level, media
shown before the first section, per section its resolved recipe, place, surface, motion attributes,
and media counts, and per card group its card, form, plain-card and linked-card counts, and the ids, addresses and cue attributes of its compositions), observed directives and local-resource occurrence counts. For block syntax, see the [skill catalog](../../skills/agentic-report/references/catalog.md).

`snapshot [input] --out <directory> [--widths <list>] [--schemes <list>] [--motion <list>] [--measure] [--since <path> | --from-build <contentHash>] [--json]` by default builds
the source into `<directory>/page.html` and photographs it through a Playwright installed beside the
package, then writes a contact sheet; with `--measure` it writes no pictures and reports one `measure`
record per width, scheme and motion instead (overflow, small text, contrast with opacity, covered text,
empty bands, clipped headings, first screen, stops, page errors, wide and sparse tables, the reading
column, code broken inside a word, diagram labels, off-scheme blocks). It never overwrites a non-empty destination. With `--from-build`, pass the existing HTML file or the full output directory and a trusted build hash. The snapshot uses a private byte-identical copy, checks the original again after inspection, and reports the original page path. Both capture and measurement skip compilation. A separate destination is required. `--since` only works with source input.

### Build from ESM

`contentHash` is the SHA-256 digest of standalone HTML bytes. For a directory, compute SHA-256 over the UTF-8 compact JSON array of pairs `[relativePath, lowercaseSha256Hex]` ordered by relative path using JavaScript string ordering. Include `index.html` and all files under `assets/`, with forward slashes. The snapshot and skill comparison require the exact folder. Links, extra files and missing assets are rejected. Only use a trusted build result as the reference. A self-reported digest cannot establish the safety of a page.

`buildReport({ input, output?, format?, review?, share?, url?, since?, manifestDefaults? })` is the publishing operation.
`BuildReportOptions.manifestDefaults` accepts the exported `BuildManifestDefaults` type with four optional
readonly fields: `topbar`, `schemeToggle`, `themeSwitcher` and `review`. Each accepts a boolean or
`undefined`; omission or `undefined` supplies no default for that field.
Resolution applies package defaults, then these caller defaults, then the project manifest, then primary
frontmatter. Explicit authored values, including `false`, win. Alternate language entries inherit the
resolved primary settings.

```ts
import { buildReport, type BuildManifestDefaults } from 'agentic-report';

const manifestDefaults: BuildManifestDefaults = {
  topbar: false,
  schemeToggle: false,
  themeSwitcher: false,
  review: false,
};
await buildReport({
  input: './my-page/report.md',
  output: './my-page.html',
  manifestDefaults,
});
```

Use these defaults when a Node host has a page-control policy and authors must remain able to override
it. The compiler reads the original entry, partials and localized files without copying or rewriting
source, so source identity, diagnostics and review targets retain their authored paths. The option is
specific to `buildReport`; it is not a CLI flag or an authored metadata field. Unknown fields,
non-object values and non-boolean field values fail before source I/O with `INVALID_MANIFEST_DEFAULTS`,
without returning submitted values or keys. The resolved settings still undergo normal manifest checks:
for example, `topbar: false` cannot combine with enabled Review Workspace or `themeSwitcher: true`.

`url` and CLI `--url <url>` on `build`, `validate` and `inspect` override the manifest `url` with the same validation
and fails with `PUBLIC_URL_INVALID` otherwise. A page with a public URL whose HTML exceeds 2,097,152 bytes,
the part of an HTML file Googlebot reads, reports `PUBLIC_PAGE_OVER_CRAWLER_LIMIT` with the measured size;
directory output keeps images, fonts, styles, and the runtime out of the HTML and removes that risk. `share: true`, or
CLI `build --share`, neutralizes compiler-owned workstation source links before serialization in either
output format. `BuildReportResult.share` identifies the selected profile and
`neutralizedSourceLinks` is the exact transformed-node count; human output prints the count for a share
build. The option does not rewrite source and is intentionally absent from validation and inspection.

## Review protocol and source binding

A build with Review Workspace enabled (`review: true` or a prior review sidecar) embeds an inert version-2
review manifest in a `template` element; a build without it carries no manifest. Container directives
that produce a final DOM owner, `::video`, `::strip` and ordinary Markdown blocks receive deterministic review-target identities.
Structural chart `series` data is reviewed through its owning chart. Each target records its kind,
SHA-256 fingerprint, source-root-relative entry or partial path, and authored range. A section with an
explicit `id` also receives a stable review key. The manifest never contains source bodies or absolute
workstation paths.

The manifest `reportRevision` is a SHA-256 identity over the complete confined local input graph used by the
report—entry, metadata, expanded partials, theme and data files, every file of the declared extensions
(manifests, templates, styles, effect modules, island entries and assets), and referenced local resources—plus the target-manifest version,
source-contract version, target-algorithm version, and canonical target inventory. It is independent of output destination
and `single-file` versus `directory`; `BuildReportResult.contentHash` identifies the finished file or directory separately.

A single-language review artifact is strict version-3 JSON with a bound report revision. A multilingual
artifact is strict version 4 and additionally requires `report.locale` to be one of the report's declared
`en`/`ru` variants. Both forms allow at most 500 threads and at most 500 messages. Each thread owns ordered
revision segments; every segment binds one report revision and target to its messages and resolved boolean.
A selected-text segment additionally stores `selection.start` and
`selection.end` boundaries, each with a complete deterministic target reference and a non-negative Unicode
code-point offset, plus the bounded NFC `selection.quote`. The segment target must equal the start target.
This represents an exact range inside one target or across multiple targets without copying whole source
blocks. A segment may carry either `selection` or [`media`](#media-addresses). A whole-block segment omits both.
Each page accepts only the review format it exports.
A multilingual page always requires the declared locale, even when a revision matches exactly.
Version 4 routes by locale before target binding, preserves fully missing stale targets in that locale, and
rejects an undeclared locale instead of substituting another source.

Changed continuation appends a current segment while historical segments remain immutable. Selection
endpoint targets bind independently; if either endpoint changes, disappears, or becomes ambiguous, the
aggregate thread reports that state and preserves the old quote as historical evidence instead of guessing
new offsets. Serialization sorts thread identities while preserving segment and conversational message order
and adds no export timestamp or random field. Messages are trimmed and normalized to Unicode NFC before length
validation, while selected quotes preserve their meaningful whitespace after NFC normalization. Review text
is local potentially sensitive data and must be handled like report source.

Use the read-only ESM operation or CLI adapter:

```sh
agentic-report review ./review.json ./my-report --json
```

```ts
const result = await inspectReview({ input: './my-report', review: 'review.json' });
```

Use a dedicated review JSON file of up to 3,000,000 bytes. The review path is relative to the prepared
source root and cannot be absolute, traverse outside or escape through a symlink. A prior sidecar
supplied through `--review` cannot alias an input or output by canonical path or hard link.
An exact bound revision requires the exact target identity and fingerprint. For
a stale revision, an explicit stable key resolves first.

For a reviewable block inside a [named fragment](#partials-and-markdown) without its own explicit key,
the binding uses the source path, fragment name, block kind and nearest enclosing directive with an
authored ID. Give separate views distinct IDs. A single paragraph in each view can then follow a wording
change as `changed`. If either revision has several blocks of the same kind in that scope, binding needs a
unique matching fingerprint. Indistinguishable copies give `ambiguous`. A missing match gives `missing`
even if the words survive in another view.

For non-media discussions without a fragment key or matched explicit key, a unique target at the same authored
source origin (file, line, and column) resolves there; a changed fingerprint returns `changed` even when an
equal block exists elsewhere. Fingerprint relocation is considered only after the original origin is absent.
A unique cross-file match is considered a move only when the previous source file no longer contributes any
current review target. Zero matches return `missing` and multiple matches return `ambiguous`. The operation
does not rewrite Markdown or publish output.
Structured thread and message fields are bounded and credential-sanitized before CLI/ESM transport; surrounding source and
complete input files are never returned.

### Media addresses

The exported `ReviewMedia` type describes `segment.media`. All times are finite, non-negative seconds.
The reader's **Comment** button captures the subject below. A separate discussion can exist for each
subject on the same target.

| Target                                                                | Fields                                                              | What must survive an edit                                                                                                                                                                                                           |
| --------------------------------------------------------------------- | ------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| One Markdown image alone in a reviewable paragraph, optionally linked | `image`                                                             | The same image reference. Its digest identifies the authored URL, so replacing the bytes in place keeps the discussion.                                                                                                             |
| `::video`                                                             | `time`                                                              | The same ordered set of encoded files, including encodings omitted from single-file output. Replacing one invalidates the moment even under the same `id`.                                                                          |
| Standalone composition object or slot                                 | `object`, `time`                                                    | The composition ID, local `object` or `object:slot` address and cue definitions. The time belongs to that composition.                                                                                                              |
| [Frame strip](#frame-strips)                                          | `side`, `scene`, `frame`, `at`, `time`, optional `object` and event | The same side (`current` or `previous`) and a unique sample under the alignment rules below. Event addresses carry `kind` and `id` together. The reader includes `progress` from 0 to 1, required to follow the event across edits. |

Inside a changing object or slot the region owns its contents. Text selection there discusses the
whole region. **Comment** captures its displayed state and pauses real-time playback. An external
clock or a host-supplied time resolver retains control and cannot be repositioned by Review.
Use `::video` for timed comments on a recording. The Markdown image shorthand for a movie has no
independent recording target.

In a named fragment the enclosing view scopes even an explicit video or strip ID. Use distinct
IDs for the enclosing slides or sections. Outside fragments, unnamed recordings and images use
the source file, nearest named container and reference. Media binding never falls back to a reused
line number. Repeated indistinguishable subjects can remain ambiguous after one copy is removed.

For each resolved segment in `threads[].segments[]`, read `segment.media` for the original address
and `currentMedia` for the matched address on the current page. A shifted sample binds as `changed`.
Missing or ambiguous addresses have no `currentMedia`. Binding identifies the subject, without
certifying identical pixels or whether a browser can play a given second.

## Editions and changes

Every page carries, in each language version, an inert `<template data-edition-record>` with the edition
record: contract version 1, `locale`, `edition` (1 without `--since`), `reportRevision`, the sections
(`id`, `authoredId`, `title`, `order`) and every block in reading order — its section, kind, optional
`stableKey`, and its visible text normalized to NFC with any run of spaces as one space: `text` for prose,
`rows` for a table, `items` for a list, `lines` for code, `nodes`/`edges` for a diagram (its caption in
`text`), `points` for a chart, and `media` entries with `digest` and `alt`. Images omit `kind`.
`kind: "video"` covers the ordered encodings. `kind: "strip"` covers the public sample data,
including clocks and event names, alongside separate image entries for the PNGs. Changing private
speech text alone can change the report revision without marking the strip as edited.
The record has no build timestamp. It is limited to 2,000,000 bytes and 5,000
blocks and counts against `output.maxInlineBytes`. A page built with `--url` carries no record.

`build`, `validate`, `inspect` and `snapshot` accept `--since <path>` (`since` in the ESM options): the
previous page (`.html`, or a directory with `index.html`, read up to 64 MB) or its source (`.md` or a
source directory, built in memory by the installed package). The path is a command-line argument like
`--output`, outside or inside the source root. It may equal a single-file destination because the
build reads it first. It cannot be a file of the current source by path or hard link. Sections pair by
authored `id`, then by shared blocks (Jaccard 0.5) and title. Blocks inside a pair match by stable key, then by
identical content, then by word similarity (Dice 0.5); a unique removed and added pair with equal content
is a move. Prose differs word by word (`Intl.Segmenter`, Myers), code by lines, tables by rows (first cell,
then position), lists by items, diagrams by node `id` and edge ends, charts by series and label. A block
with more than 60 % of its words changed is shown replaced. Only what the reader sees counts: kinds of
spaces, presentation attributes and source file layout do not. The comparison is mechanical and judges
nothing.

With `--since` the page carries the change layer: an edition strip after the title and intro (on the title
slide or first screen of `slides` and `screens`) with the «Show changes» switch (on when opened,
remembered only for the session), previous and next, and the list; a «Changes N» topbar button with the
list grouped by section (a panel on wide screens, a bottom sheet on phones),
a dot at changed sections in the contents; a label and margin bar on changed blocks; `ins` and `del` inside
prose, cells and items; changed code lines; removed blocks as collapsed ghosts with the old text; moved
blocks with a link at their old place. Every node the layer adds is marked `data-edition-removed`: the
switch hides it with `display: none`, the Review Workspace offsets and quotes skip it, and the code copy
button copies only the new code. Colours come only from `--status-done`, `--status-review` and
`--status-returned`, always doubled by underline, strike-through or a word; forced colours use system
colours, reduced motion drops the jump highlight, and print follows the switch with ghosts open.

Presentation changes use the owning slide and step. Inside an embedded deck the list jumps to the
changed block itself, opening its slide and any required step before focusing the block.
The change list can show text from hidden steps and the page can include deleted text. Build the
audience copy without `--since` when the order of disclosure matters. `--share` keeps the change layer.

For `build --format directory`, passing a previous build **folder** to `--since` also enables resource
reuse. Choose an absent or empty destination. A nonempty directory fails with
`OUTPUT_DIRECTORY_NOT_EMPTY`. The build prepares all current inputs and writes fresh HTML. It copies
matching files from the previous `assets/` into independent files, verifying their bytes before and after
copying. Missing, altered or linked assets get a fresh write. `BuildReportResult.reusedFiles` and the
CLI JSON result list copied paths relative to the new folder, possibly none. A Markdown source, an
HTML file (even `index.html`), a symbolic link to a folder or single-file output omits this field.

`build` and `inspect` results with `since` carry `changes`: `locale`, `since` (`edition`,
`reportRevision`), `edition`, `unchanged`, `totals` (`unchanged`, `changed`, `added`, `removed`, `moved`)
and `sections` with `id`, `title`, `status`, `renamedFrom`, `moved` and `blocks` (`kind`, `status`,
`source` of a new block or `previousOrder` of a removed one, `words` for prose, `movedFrom`). No block text
enters any result. Diagnostics: `EDITION_SINCE_UNREADABLE`, `EDITION_SINCE_COLLIDES`,
`EDITION_RECORD_MISSING`, `EDITION_RECORD_INVALID` (with `details.issues`), `EDITION_VERSION_UNSUPPORTED`
are errors; `EDITION_UNCHANGED`, `EDITION_LOCALE_ADDED`, `EDITION_REMOVED_TEXT_SHARED` (with `--share`) and
`EDITION_RECORD_OMITTED` (a record over its limit) are warnings.

### Review Workspace reader interface

Review Workspace ships only when `review` is `true` or a prior review sidecar is supplied; otherwise the page
carries no review manifest, topbar action, or annotation layer. When an enabled report contains review targets,
annotation is always available and its topbar includes `Review`. [Media targets](#media-addresses)
offer **Comment** outside the playback surface. Selecting eligible rendered text exposes
one localized **Create note** action beside the native selection. Activation snapshots the range and opens a
compact anchored popover containing the ordinary prose's exact quote, message history, compose/edit actions, and resolve or
reopen. The range may stay inside one review target, cross nested inline markup, or end in a later target.
Both endpoints must belong to the same report article or the same open contextual panel. Empty, whitespace-only, oversized, outside-report,
reversed, package-control, or unreconstructable ranges expose no action or fail import without replacing
current state. For text inside one composition object or slot, the action visibly opens discussion for
that persistent region and the exported segment omits `selection`; a range crossing dynamic owners is
not captured. This prevents changing frame values from masquerading as exact source quotes or offsets.
Releasing `Shift` after a keyboard selection focuses the action; pointer and touch selection
use the same captured state.

On desktop, the popover prefers the right or left of its anchor, then centers above or below when neither
side fits; every placement shifts/clamps within the visual viewport and its height is bounded so the thread
remains scrollable without moving the report. On mobile it becomes a bounded bottom surface inside the
visual viewport. Selection actions, saved-range markers, and the thread popover
recalculate from both window and `visualViewport` scroll/resize signals, so browser chrome and the on-screen
keyboard cannot strand them off screen. The contextual action and focus markers measure their complete
surface, clamp against a visible rectangle from the live range, and hide when the range is wholly offscreen.
A saved-range marker prefers a fully separated position above the range, then below it, before edge clamping;
this keeps direct marker activation distinct from tapping the highlighted text. Navigation, Review, language,
theme, and scheme controls use distinct package-owned topbar icons — 20 pixels for Review, language, theme
and scheme, 16 for navigation — with localized accessible names and title tooltips. The
native language selector remains the locale input and receives visible focus after switching. At constrained
widths visible labels and secondary page identity are omitted without imposing a document minimum width, and
coarse pointers receive larger targets. Visible contextual/action controls retain localized labels and use
16-pixel icons; Create note shows a pencil and View thread shows a comment.

Preparation limits each locale's target manifest to 5,000 targets and 750,000 serialized bytes,
including strip data, even when Review is off. Shorten a dense sample window or split the report
on `REVIEW_MANIFEST_SIZE_EXCEEDED`. Target
validation receives the count bound from the Node-side compiler; the shared browser-safe review contract
contains no environment-variable lookup.

The interface supports one thread per subject: one whole-block subject plus multiple distinct selected ranges
may coexist on the same target. Threads retain ordered user and agent messages, message editing, and
resolved/reopened state. Each exact current selection stays highlighted, with distinct open and resolved
treatment. Hover or tap on a highlight exposes **View thread**; its focusable overlay marker supplies the
keyboard route. Selecting the exact saved range also exposes **View thread** rather than a second create path.
Overlapping highlights choose one deterministic most-specific thread, and the full lifecycle continues in the
same anchored popover.

The topbar `Review` action opens only an overlay list of every current thread and prior evidence plus import
and one all-thread export. The badge and summary count unresolved threads once each across both lists.
The current segment determines the status when available, otherwise the last historical segment does.
Prior messages are read-only. Reply to a matched thread to create its current segment before resolving it.
Choosing a current or bindable prior entry closes the list, opens enclosing controls, brings its target
into view and opens the same editor. The editor stays accessible inside a full-screen deck, dialog or
contextual panel. Closing it after a jump from the list returns focus to the visible Review action on the
page or keeps it in the active layer. The list includes whole-block discussions. Desktop uses a non-modal
right overlay and mobile uses a native modal bottom sheet. Both preserve the report's layout.

Canonical `review.json` download exports all threads for the active locale together. A valid
same-revision import replaces that locale's discussions after checking current targets, media bindings,
offsets, range order and quotes. It restores valid selection highlights. A different revision can
be imported only into an empty workspace for that locale. Missing or ambiguous discussions remain
readable without a jump. If several histories converge on one subject, prior threads stay separate
and ambiguous. A current thread remains usable. Reopening a uniquely matched prior subject from the
list or by selecting it again continues the same thread. A prior quote must still match at the
original offsets to open from the list. A failed import leaves current discussions intact.
On a multilingual page, import and current state are
isolated by locale; switching away and back restores only that locale's threads. Review state is session-only
and never written to browser storage, URL, network, or report source. Message authorship is descriptive
rather than authenticated.

The root metadata value and `output` must be objects; scalar and array shapes fail instead of being
silently replaced by defaults. Validation diagnostics point to the actual manifest or frontmatter field
range that supplied the failing value.

Defaults are `layout: document`, `theme: neutral`, `scheme: system`, `schemeToggle: true`,
`topbar: true`, `themeSwitcher: false`, `review: false`, `progress: none`, `opening: center`, and `attribution: true`.

### Themes

A theme is typed data from which the package generates the page stylesheet; the static package stylesheet
reads only the variables and root attributes the theme produces and never selects a theme by its name. A
theme file and a theme object share one schema (`agentic-report schema --scope theme`, `docs/generated/theme.schema.json`).
The same schema lists the public token vocabulary under `x-agentic-report-tokens`: every CSS variable a theme
declares, by group, with the field it comes from. Package styles, runtime effects and extensions read only
these tokens; `tests/unit/theme-tokens.test.ts` fails when a theme declares a variable outside the vocabulary,
when a token is read by nothing, or when a stylesheet or renderer names a colour of its own. The fields:

- `name`: theme identity for the theme selector; a file defaults to its file name, an inline theme to
  `custom`; a built-in name is refused (`THEME_NAME_TAKEN`);
- `extends`: a built-in theme name or a confined relative path to another theme file; defaults to the
  default theme. A chain that returns to a file it has passed fails with `THEME_EXTENDS_CYCLE`;
- `description`, `palette`: what the theme is for and why its colours are what they are;
- `scheme`: `both` or `dark` — a dark-only theme draws its dark palette in either reader scheme and has no
  scheme button; every built-in theme draws both;
- `accent`: the restrained `graphite`, `cobalt`, `rust`, `moss`, `ochre`, `ink`, or the brighter `indigo`,
  `teal`, `coral` — a named accent family with a checked light and dark pair;
- `fonts.pair`: the display, text, label and code faces of a built-in theme — `midnight` (Geologica, IBM
  Plex Sans, JetBrains Mono, JetBrains Mono), `calm-paper` (Playfair, Literata, JetBrains Mono, JetBrains
  Mono), `synthwave` (Unbounded, Exo 2, JetBrains Mono, JetBrains Mono), `noir` (Cormorant Garamond, Jost,
  PT Mono, JetBrains Mono), `aurora` (Raleway, Commissioner, Victor Mono, Geist Mono), `daylight` (Onest,
  Golos Text, Geist Mono, Geist Mono), `ember` (Oswald, Rubik, JetBrains Mono, JetBrains Mono), `blueprint`
  (Tektur, Fira Sans, Martian Mono, JetBrains Mono), `terminal` (Martian Mono, JetBrains Mono, JetBrains
  Mono, JetBrains Mono), `neutral` (Literata, Onest, Martian Mono, JetBrains Mono), `frost` (Onest, IBM Plex
  Sans, Geist Mono, Geist Mono) — or `system` (the reader's system faces);
- `fonts.code`: the face of code blocks and inline code, emitted as `--font-code` — one of the text-grade
  programming monos `jetbrains-mono`, `geist-mono` or `system-mono` (compact, a distinct 0/O and 1/l/I, full
  Cyrillic); code is set with ligatures off. `fonts.mono` is the face of meta lines, chapter numbers and
  other monospaced interface text (`--font-mono`; labels such as field labels and column headers use the
  body face), where a wide or stylised mono may carry the theme's character;
- `fonts.heading`, `fonts.body`, `fonts.mono` name one of the 23 embedded
  families (`onest`, `golos-text`, `ibm-plex-sans`, `exo-2`, `jost`, `commissioner`, `rubik`, `fira-sans`,
  `geologica`, `manrope`, `raleway`, `unbounded`, `oswald`, `tektur`, `geist`, `literata`, `playfair`,
  `cormorant-garamond`, `jetbrains-mono`, `martian-mono`, `geist-mono`, `victor-mono`, `pt-mono`) or
  `system-sans`, `system-serif`, `system-mono` for a role and refine the pair. The package embeds the Latin and Cyrillic subsets of every family a
  theme uses, so every reader sees the same type; `literata` and `playfair` are embedded with their
  optical-size axis (`opsz`) and the page sets `font-optical-sizing: auto`, so their drawing follows the size;
- `typography.headingWeight`, `typography.displayWeight`, `typography.headingTracking`,
  `typography.bodyLeading`, `typography.bodyTracking`: bounded numbers; `typography.displayCase`: `none` or
  `uppercase` for display headings; `typography.displayScale` (0.6–1.2, default 1): the size of display
  headings against the package scale; `typography.headingMeasure` (8–40, in `ch`, optional): the longest
  line of the page title and of display and editorial section titles, emitted as `--heading-measure` — left
  out, each of those headings keeps the package measure: the reading measure for a report title, 10–17ch
  for landing, first-screen and display titles. Independently, the package caps a heading's size by the measured
  letter width of its face so its longest word fits the column, and never breaks or hyphenates a word in a
  heading. Russian headings never
  take a tracking tighter than -0.025em, whatever the theme sets for Latin; `typography.captions`
  (`plain` by default, or `italic`): figure captions and `source-line` text in the text face, or in the
  heading face in italics — the serif italic caption of an editorial page when the heading face is a serif
  (the embedded faces carry no italic drawing, so the browser slants the upright);
- `spacing.density` (`compact`, `comfortable`, `spacious`), `spacing.rhythm`, `spacing.cardMinimum`,
  `spacing.gap` (`regular`, `tight`);
- `width` (`narrow`, `standard`, `wide`), `radius` (`sharp`, `soft`, `round`), `radii.control`,
  `radii.card`, `radii.media` (`none`, `small`, `medium`, `large`; defaults `small`, `medium`, `medium`: the
  step of the radius scale each role takes), `controls` (`regular`:
  36 px buttons and fields with 32 px small ones, `compact`: 32 and 28 px; under a finger every control is
  44 px), `backdrop` (`none`, `dots`, `grid`, `tint`, `grain`: a faint noise in the text colour over the page,
  not printed),
  `elevation` (`lifted`, `close`, `flat`);
- `colors.light.<role>`, `colors.dark.<role>`: `#rgb`, `#rrggbb`, `#rrggbbaa`, or `transparent` for the roles
  `background`, `surface`, `raised`, `muted`, `heading`, `text`, `textMuted`, `border`, `borderStrong`,
  `accent`, `accentStrong`, `accentSoft`, `accent2`, `focus`, `chart1`–`chart6`, the status roles
  `statusDone`, `statusReview`, `statusReturned` (each follows `chart2`, `chart4`, `chart3` unless set, and
  must reach 3:1 against `background` and `surface`), `marker`, `shadow`,
  `mediaBacking` (the paper behind transparent image pixels; built-in themes keep it `transparent`, and a
  dark scheme should not set a light paper — a dark-ink image ships a dark variant instead), and the code colours `codeBackground`, `codeText`, `codeKeyword`,
  `codeString`, `codeNumber`, `codeFunction`, `codeType`, `codeComment`, `codePunctuation` that colour
  highlighted code through Shiki's CSS-variables theme (every code colour, `codeComment` included because
  it also draws diff line numbers, must reach 4.5:1 on `codeBackground`, on the tinted lines of a diff or
  an edition — added lines under `statusDone` at 16 %, removed lines and an edition's ghost of a removed
  line under `statusReturned` at 14 %, and hunk lines under `accent` at 9 % over `codeBackground` — and on `accentSoft`, which lights the code line of a scene step);
- `chrome.topbar` (`glass`, `ledger`), `chrome.navigation` (`plain`, `numbered`), `chrome.sectionTitle`
  (`plain`, `rule`, `bar`), `chrome.cards` (`raised`, `ruled`), `chrome.components` (`soft`, `flat`,
  `edged`), `chrome.landing` (`centered`, `ledger`), `chrome.edges` (`none`, `mono`: the page title and the
  current chapter in small monospace captions along the screen edges on a wide screen);
- `ornaments.headingPrefix` (up to three characters), `ornaments.titleCursor` (boolean),
  `ornaments.heroEmphasis` (`none`, `rule`, `shadow`), `ornaments.mediaTreatment` (`plain`, `vivid`),
  `ornaments.linkedCard` (`raised`, `edge`), `ornaments.console` (`none`, `on`: bracketed labels, dashed
  rules and a prompt mark), `ornaments.scanlines` and `ornaments.glow` (`none`, `on`; off in every built-in
  theme, because a texture over the text and a phosphor glow read as a generated-site cliché).

Resolution applies the default theme, then the `extends` chain, then the theme's named accent, then its
explicit fields. The resolved theme must keep `heading` on `background`, `text` and `textMuted`
on `background` and `surface`, `accentStrong` on `background` and `surface`, `accent2` on `background`,
`background` on `heading` (the primary action label) and every code colour on `codeBackground` at 4.5:1 or
more, and `accent` and `focus` on `background` at 3:1 or more, in every scheme it draws; otherwise the build fails with `THEME_CONTRAST`.
Field errors fail with `THEME_INVALID`, an unknown name with `THEME_UNKNOWN`, a file outside the source root
with `THEME_OUTSIDE_SOURCE`, and an unreadable or malformed file with `THEME_READ_FAILED`; each diagnostic
points to the field's line in the theme file or frontmatter. Theme files are part of the source graph: they
are protected from output collision like any source file. These values select package-owned styles only;
CSS values, class names, JSX, templates, URLs, and callbacks are not accepted.
The ESM function `getSourceContract()` returns the built-in themes with their
intent and palette under `page.themes`, and the theme fields, accents, font families and contrast pairs
under `page.theme`.
The public landing uses `midnight`, Executive brief `daylight`, vendor decision `calm-paper`, launch
readiness and incident review extend `ember`, Terminal portfolio uses `terminal`, Cinematic story `noir`,
Motion showcase and research `aurora`, the landing starter `neutral`, and architecture and the dashboard
`blueprint`. These sources compose the same public components without page-specific CSS.
The five category starters combine these layouts with the public content, interaction, visualization,
partial, and local-asset contracts; they introduce no additional syntax.

## Partials and Markdown

`{{include: partials/context.md}}` inserts a Markdown partial. Only `.md` files are accepted. Includes are
limited to ten nested levels; cycles, missing files, malformed URI paths, and escaping lexical or symlink
paths fail with structured input diagnostics.

`{{include: partials/context.md#risk}}` inserts only the lines between `<!-- fragment: risk -->`
and `<!-- /fragment -->`. Put each marker on its own line at the top level of the partial. A key
matches `^[a-z][a-z0-9-]*$` and must be unique within that file. Markers cannot nest. Fenced and
indented code do not declare fragments. Selecting a fragment checks all markers in the file.
`INVALID_MARKDOWN_FRAGMENT` points to a bad marker or to the include for an unknown or invalid key.
A reference ending in `.md` selects the whole file even if its name contains `#`.

Only the selected text expands further includes. Include tokens expand before Markdown parsing, even
in code. Resolve paths from the source root, including image paths. Cycle checks use the file path,
so a fragment cannot include another fragment of its own file. Keep complete blocks inside the
markers for [review binding](#review-protocol-and-source-binding). Diagnostics and computed fixes use
the original partial's coordinates. See the [example](../AGENT-REFERENCE.md#reuse-one-passage-in-several-views).

CommonMark plus GitHub Flavored Markdown tables, strikethrough, task-list syntax, and autolink literals is
converted through a typed unified AST. Raw HTML is not enabled. Sanitization occurs before package-trusted
syntax highlighting and semantic enhancement.

A colon in ordinary prose remains ordinary text under either of two lexical conditions: the name it opens
begins with a decimal digit, which no registered directive name does, or the colon is written against the
preceding letter, digit, combining mark or connector, whereas an authored directive always starts a fresh
token. So `21:01`, `21:01 — 00:12`, `1:30:05`, `3:1`, `1:10:100`, `localhost:9000`, `arXiv:2508.05775` and
`ключ:значение` require no backslash in Markdown or frontmatter. The first condition is independent of the
second, so `Пункт :2 списка.` is text as well. The rule restores only a leaf text directive without
attributes or children; an alphabetic name standing on its own after a space, any attributed or
child-bearing form, and every block-level form such as `::2` stay on the directive path, where an
unregistered name produces the normal directive diagnostic naming `\:` as the escape for ordinary prose
and a registered one is interpreted by its own rules, so a bare `:term` without its required attribute
reports the missing attribute instead of becoming text.

In a `cards` container that begins with an H3, each direct H3 starts a card and the following Markdown belongs to that card until the next direct H3. Use explicit `card` children for individual links or statuses. Do not mix the two forms in one grid.

## Page data

`data` lists JSON files; each is addressed by its file name without `.json` (`data/run-96.json` is
`run-96`), which must be lowercase letters, digits and hyphens starting with a letter and unique on the
page. Files are confined to the source root like partials, at most 1 MB each, and join the source graph:
their bytes are part of the report revision. A missing file, a file outside the source root, a name that
cannot be addressed and invalid JSON fail with `DATA_READ_FAILED`, `DATA_OUTSIDE_SOURCE`,
`DATA_FILE_INVALID` and `DATA_JSON_INVALID` (the last one at the place of the syntax error in the file).

On a page that declares `data`, the build settles the data before any directive is read:

- `{{name.key.0.field}}` — a name, then object keys and list positions separated by dots — becomes the
  value at that path in text, inline and block code, link and image targets, image alternative text and
  directive attribute values (write the attribute quoted: `title="Run {{run.id}}"`). A string is placed
  as written, a number as JSON writes it, `true`/`false` as words. The value goes into the parsed page as
  text and is never read as Markdown, so data cannot add a directive, a link, emphasis or HTML. An unknown
  name fails with `DATA_PATH_UNKNOWN`, a missing key or position with `DATA_PATH_MISSING`, and a list,
  object or `null` with `DATA_VALUE_NOT_TEXT`; in code, a placeholder whose name is not data stays as
  written, so code can show the template syntax of other tools.
- `:::each{in="run.stages" as="stage"}` repeats its body once per item of the list at `in`, with
  `{{stage}}` or `{{stage.field}}` reading the item. A body that is one list repeats its items inside one
  list; a body that is one table keeps its header row and repeats the rows below it inside one table. An
  `each` may stand wherever its body could, for example between `cards` and its `card` directives or
  between a `series` and its `point` leaves. A path that is not a list fails with `DATA_NOT_A_LIST`, an
  item name already in use with `DATA_NAME_SHADOWED`; an empty list writes nothing.
- `::expect{data="run.stages" count="5"}` is a control value and renders nothing: `count` is the exact
  number of items of a list, `min` and `max` bound the number of items or a number's value (`min="1"`: not
  empty), `equals` compares a text, number or `true`/`false` value as written. The build fails with
  `DATA_EXPECTATION_FAILED` at the `expect` line when the data diverge.

For a single series, write `::plot{title="Time" description="Minutes by stage" data="run.stages" label="title.en" value="minutes" unit="min"}`. The path in `data` selects 1–12 rows. Each label is a nonempty string or number and each value a JSON number accepted by `point`. Use static field paths. A missing number fails with the file and indexed address. Use `chart` for several series or intentional gaps. Optional `type` accepts bar, line or pie. Optional `x-label` names the category axis. The series and value axis use `unit` or the value field name by default.

There is no expression language: a derived value — a streak, «k of N», a sum — is written into the JSON
before the build, or produced by a provider extension. `each` and `expect` on a page without `data` fail
with `DATA_NOT_DECLARED`.

## Extensions

Use `agentic-report/geometry` to route SVG connections and place measured labels in your own drawing. A declared effect gets the same functions on `ctx.geometry`.

A page extends the vocabulary for its own design through extension manifests listed in `extensions`.
Every manifest has these fields; anything else is refused with `EXTENSION_INVALID` and the line of the
field:

| Field              | Meaning                                                                                       |
| ------------------ | --------------------------------------------------------------------------------------------- |
| `kind`             | `block`, `provider`, `effect` or `island`                                                     |
| `name`             | `^[a-z][a-z0-9-]{1,40}$`; not a built-in directive, not `island`, not another extension       |
| `description`      | one sentence                                                                                  |
| `staticEquivalent` | what the reader gets without motion, without scripts and in print                             |
| `examples`         | optional relative page sources that use the extension; two unlike ones are needed to check it |
| `licenses`         | optional relative licence files of bundled third-party code                                   |

Paths in a manifest are relative to the manifest and stay inside its directory (`EXTENSION_PATH_OUTSIDE`,
`EXTENSION_FILE_MISSING`). Fewer than two examples do not stop the build; it warns
`EXTENSION_EXAMPLES_MISSING`. `block` and `provider` declare `forms` (`leaf`, `container`) and
`attributes`, a map from a lowercase name to `{ type: string | number | boolean | enum, values,
required, default, description, maxLength, minimum, maximum }`; the author's directive is read against
them exactly as a built-in directive is against its attributes.

**`kind: block`** adds `template`, a `.md` file built from existing directives. `{{attribute}}` stands in
Markdown text or inside a quoted directive attribute value (`title="{{title}}"`); `{{content}}` stands
alone on a line of a container block and receives the author's body. The value is escaped for its place,
so no value can open a directive, close an attribute or add HTML. The expansion is checked, sanitized and
rendered like authored Markdown; a diagnostic inside it points at the author's directive and names
`details.template` and `details.templateLine`.

A block may add `styles`, a `.css` file of a few rules that give it a look the built-in blocks do not
have, such as a figure in large type. The rules are nested inside the block's own element — the top-level
elements of its expansion carry `data-extension-block="<name>"` — so `&` is that element and a nested
selector reaches only inside it. The styles take their look from the theme only, by the same rules as the
package stylesheet: no colour literal (hex, `rgb()`, named colours), no typeface name, `font-size` from the
`--text-*` scale or a `clamp()` in `rem` and `vw`, `font-weight` from `--weight-*`, `--heading-weight` or
`--display-weight`, radii from `--radius-*`, and no `font` shorthand. On top of that a block's styles read
only public theme tokens (`agentic-report schema --scope theme`) and the `--text-*`, `--weight-*` and
`--heading-fit` scales, declare no variables, keep their braces balanced (braces inside strings and comments
do not count; an unclosed string or comment is refused), select no sibling of the block (`~` or `+` after
`&`, or at the start of a nested rule, where `&` is implied), name no document root (`:root`, `html`,
`body`), use no at-rule but `@media` and `@container`, load nothing (`url()`, `image-set()`, `@import`) and
contain neither `\` nor `<`. A
violation is refused with `EXTENSION_STYLES_INVALID` and the line of the styles file; styles above 8 192
bytes with `EXTENSION_STYLES_OVER_BUDGET`. The styles reach only pages that use the block, and their bytes
count towards `output.maxInlineBytes` and appear as `bytes` in the build's extension report.

```yaml
kind: block
name: metric-card
description: One metric with its value and trend.
staticEquivalent: A bordered notice with the metric name and its value.
forms: [leaf, container]
attributes:
  title: { type: string, required: true }
  value: { type: string, required: true }
  trend: { type: enum, values: [up, down, flat], default: flat }
template: template.md
styles: block.css
examples: [example-one.md, example-two.md]
```

**`kind: provider`** adds `command`, an argv run without a shell in the extension directory, and
`timeoutMs` (default 10000, at most 120000). The build runs it once per distinct use with JSON
`{ name, attributes, content, language, data, source: { file, line } }` on standard input and reads
Markdown from standard output; that Markdown is checked and sanitized as authored. `data` holds the page's
data files (the `data` field) parsed, under the name each is addressed by in the text (`data/run.json` →
`data.run`), and is `{}` when the page declares none; this is how a provider reads data kept beside the
page. The build has already read those files inside the source root, so the provider receives no path and
nothing the page did not declare. A change of a data file changes the provider's input and reruns it. The program gets only `PATH`,
`HOME`, the temporary-directory, locale and Windows system variables of the environment. A timeout
(`EXTENSION_PROVIDER_TIMEOUT`), more than 1 MB of output (`EXTENSION_PROVIDER_OUTPUT_TOO_LARGE`), a
non-zero exit (`EXTENSION_PROVIDER_FAILED`, with `details.stderr`) or output that is not UTF-8
(`EXTENSION_PROVIDER_OUTPUT_INVALID`) fails the build at the author's directive.

**`kind: island`** adds `entry`, an `.html` file, and `assets`, the files it references. The author writes
`:::island{name="…" hydrate="load|idle|visible|none" height="28rem" title="…"}` with a required Markdown
body, the static equivalent shown in print, without scripts and until the island is ready. `hydrate`
defaults to `visible`; without `height` the frame follows the height the island reports. The island runs
in `<iframe sandbox="allow-scripts">` built from the entry with every asset inlined and its own policy
`default-src 'none'`: no network, no access to the page. A reference that is not a declared asset or an
inline event handler is refused. The island talks to the page through `window.agenticReportIsland.on(type,
callback)`: it receives `init { tokens, scheme, language, reducedMotion }`, `theme { tokens, scheme }`,
`renderAt { t }` and `resize { width, height }`; the theme tokens are also set as CSS custom properties on
its root, and its height is reported automatically. So is the width of its content: a frame whose island
draws in a narrower area than the frame (fixed-size pictures in a wide figure) narrows to that area on the
same left edge, so no empty panel stands beside the content; an island that fills its
width keeps the full frame.

The [comparison extension](../../extensions/compare-cases/README.md) uses this contract to keep a baseline visible while the reader changes a second case. Its data belongs to the extension entry. The Markdown body supplies a complete answer for print.

The [linked views extension](../../extensions/linked-views/README.md) uses the same island contract for a request and its reply. Each step shows two active lines, the transferred value and the current result. The selected input and rule belong to the model. A recording restores its authored choices on each seek.

A sandboxed model can opt into `sample` to acknowledge a requested time and expose the bounds of a named `data-island-target`. Keep the static explanation. Reported geometry cannot establish text readability. Register before DOMContentLoaded. A sampled model retains the full width. The callback receives `{t,moments}` and may return a promise. Each moment contains `name`, `start` and `end` in scene seconds.

**`kind: effect`** adds `module` (an ES module using `defineEffect` from `agentic-report/effect`),
`targets` (`{ directive, attribute, values }`: a built-in directive gets the attribute with those values,
only on pages that declare the effect), `attributes`, `budgetBytes` (default 80000) and `ownsScroll`
(default `false`). The value reaches the element as `data-effect-<name>-<attribute>`; the effect's
bundled script ships only on pages whose compiled content carries that target. Retained original
composition fragments count as compiled hosts, including a host needed only before or after the final
visible state. An effect with no compiled hosts is omitted. Its bundle uses the same extension-only code
boundary and content-security policy; retained Markdown is never evaluated as author code. The effect runtime contract and
`effect-check` are described in [the architecture](../ARCHITECTURE.md#extensions).

`build` reports `extensions` with each extension's `kind`, `uses`, `bytes` and `notes`; `inspect` lists
them with their manifests.

## Semantic primitives

The directive vocabulary is:

- `deck`, `slide`, `appear` and `notes` support [presentations and embedded decks](#presentations-and-embedded-decks).
- `section`: top-level labelled page region with required `title`, optional stable `id` and short `nav`
  label, closed reading-track, composition, viewport, density, typography, media, focal-point, surface, tone,
  transition, scene, interaction, and choreography choices;
  `frame="browser"` puts the section's first picture in a browser window whose bar shows the page's real
  `address` (an absolute HTTP(S) URL) or, with `illustration="true"`, the label Illustration — one of the two
  is required, neither is accepted without the frame, and the section must have a direct image or video;
  `transition="log"` prints each code block of the section line by line when it comes into view;
- `contents`: top-level leaf placement for a compiler-generated in-flow map of final primary sections; it
  accepts no label or children; `sticky="true"` on `layout: landing` holds the numbered chapters at the start
  edge of a wide screen and marks the current one; on another layout the list stays in the flow and the
  build warns with `STICKY_CONTENTS_OUTSIDE_LANDING`;
- `lead`: attribute-free direct section child containing exactly one opening Markdown paragraph;
- `eyebrow`: leaf with a short label set in small capitals in the theme's second accent above the title
  that follows it; written first in a section, it is placed above the section title;
- `muted` and `meta` (text): the label in the muted text colour — the quiet continuation after a bright
  first sentence — or in the mono face for identifiers and readings; neither changes the words;
- `actions` and directly nested leaf `action`: responsive ordinary link group with a closed placement role;
  every action requires a visible label and safe `href`, may select `primary`, `secondary`, or `quiet`
  emphasis, and a primary action may opt into the bounded `magnetic` pointer effect;
- `source-link`: inline source-location link with a short visible label and a bounded IPv4-loopback editor
  helper URL containing an absolute path and positive line;
- `callout`: emphasized finding with optional `title` and lowercase `kind`; `success`, `warning`, and
  `danger` (alias `error`) get their own signal colour, and any other token keeps the accent;
- `source-line`: leaf written directly after the block it describes — a table, chart, cards, image, video,
  code — whose label says which data or footage it is; optional `date` (`YYYY-MM-DD`, or
  `YYYY-MM-DDTHH:MM` with `zone`) is written in the page language. It renders «Source: label · date»; one
  with nothing before it fails with `SOURCE_LINE_WITHOUT_BLOCK`;
- `plural` (text): a plain decimal number as the label and `forms` — two noun forms `one|other` on an
  English page, three `one|few|many` on a Russian one (another language tag takes the English rules) —
  written as the number in the page language, a no-break space and the form `Intl.PluralRules` selects;
- `time` (text): a date or a moment as the label, `YYYY-MM-DD` or `YYYY-MM-DDTHH:MM[:SS]` with an optional
  `Z` or `±HH:MM` offset; a time needs `zone` (an IANA name), in which a time without an offset is read and
  every time is shown with its zone name. `show` is `auto` (the date, and the time when one is written),
  `date`, `time` or `datetime`. It renders a `<time datetime>` element with the final text;
- `copyable`: ordinary Markdown prose plus optional `term` references with a localized reader copy control;
  block code and nested package directives are rejected so clipboard text has one visible prose owner;
- `table`: container holding exactly one GFM table (anything else is `INVALID_DIRECTIVE_CHILD`) with
  `layout="auto|stack|scroll"`, default `auto`, which is also what every table without the directive gets.
  Every table renders inside a `div.table-frame` carrying `data-table-layout`; the compiler adds explicit
  table roles, a `data-label` with its column header on every data cell, and its estimated readable width.
  `auto` wraps prose columns and shows each row as a labelled card when its own container is narrower than
  that width. In `auto`, a column whose cells are all 20 characters or shorter (an id, a date, a status)
  keeps each value on one line, and a prose column whose longest cell is at least one and a half times its
  typical one is capped, on a track of 48rem or more, at the width that holds three quarters of its cells on
  one line (`data-column-cap`), so one long row wraps instead of stretching the column to the track; `stack` shows cards on every track narrower than 40rem; `scroll` never shows cards, keeps short
  columns on one line and the first column in view while the table scrolls sideways. A table in grid form
  owns its surface at its own width (never wider than the track) with an inset between the surface edge
  and its outer cells' text; cards have no surface and keep their text on the prose edge. Print always shows the
  grid. Inline code everywhere gets a `<wbr>` after `/ . _ - : ( ,` between two word parts and before the
  capitals of a camel-case part of 24 or more characters, and two inline code values joined by a bare
  separator (`` `a`/`b` ``) get one after it, so code wraps between parts, never mid-word, and copies as
  written;
- `decision`: static Markdown decision with optional `title`, or typed decision with stable `id`,
  optional `required`, and directly nested leaf `decision-option` values with stable `id` and `label`;
- `checklist`: static structured checklist with required `title` and stable `id`, containing directly nested
  leaf `check-item` values with stable `id`, visible `label`, and optional authored `required` marker;
- `response`: structured reader workspace with required `title` and stable `id`, containing direct
  `question` containers;
- `question`: one required stable `id`, `title`, and `kind` from `bucket`, `item-single`, `item-multi`,
  `single`, `order`, `number`, or `text`; it accepts kind-appropriate direct `bucket`, `option`, and `item`
  leaves. Number questions require `min` and `max` and may add positive `step`; entered and imported values
  must remain within the range and align to that step from `min`;
- `bucket` and `option`: stable labelled domains scoped to one question;
- `item`: readable stable item with required `label`, explanatory `note`, metadata `meta`, and safe original
  `href`, plus optional initial `bucket` and boolean `comment` support;

Decision and checklist component, option, and item inventories are bounded to 500 at source and manifest
boundaries. Response Workspace has its own smaller limits: at most 20 forms per document, 50 questions and
250 items per form, 20 options per question, two to five buckets per bucket question, 4,000 characters per
text or comment value, and 2,000,000 bytes per imported response file. Mixed Markdown plus typed children is
invalid; use a Markdown-only decision or a closed typed component.

`build`, `validate`, and `inspect` accept an optional confined prior-review sidecar. Exact revisions restore
current state. Stale bindings expose exact, changed, missing, or ambiguous prior thread segments without
rewriting their historical targets. Invalid sidecars fail before authoritative output replacement.

- `cards` and nested `card`: responsive content grid;
- `conversation` and `message`: a mock of a notification or a dialog. `message` requires `from` and takes
  `time`, `side` (`in` at the start edge, `out` at the end edge), `status` and `illustrative`; its body is
  Markdown. `conversation` holds only `message` directives in order, with optional `title` and
  `illustrative`; `illustrative="true"` puts a visible «Illustrative» mark on the mock, whose names, times
  and numbers are then examples rather than a record;
- `each` and `expect`: the data directives, consumed when the page builds (see «Page data»);
- `steps`: styled process container whose authored Markdown supplies the ordered or explanatory content;
- `glossary`: reusable definition with required stable `key`, canonical `term` text, optional declared
  `forms`, and optional `placement="inline|appendix"`;
- `term`: inline or standalone reference to a glossary `key`; an inline authored label remains the visible
  grammatical form while the detached form uses canonical text; both open a contextual explanation on hover,
  focus, or tap and link to the canonical full definition;
- `disclosure`: native details block with required `title` and optional initial `open` state;
- `tabs` and directly nested `tab`: keyboard-operable panels; each `tab` requires a visible `label`;
  `orientation="vertical"` sets the tab list in a column beside the panels on a wide screen (arrow keys up
  and down move along it) and above them on a narrow one;
- `modal`: modal dialog with required `title` and optional trigger label;
- `popover`: dismissible non-modal contextual panel with required `title` and optional trigger label;
- `filter`: text filtering for directly authored list items with optional `title` and `placeholder`;
- `toggle`: switch-controlled content with required `label`, optional `title`, and `default` state;
- `chart`, nested `series`, and nested leaf `point`: compile-time `bar`, `line`, or `pie` SVG from bounded
  labelled numbers or explicit gaps. `count-up="true"` grows the marks from zero when the chart comes into view;
- `diagram` with leaf `group`, `node`, `edge`, `legend`, and `legend-item` children and at most one `zoom`
  container: compile-time layered flow or ordered sequence SVG with validated identities and references, a
  legend, and the diagram in words;
- `process` (text): a mini process in a line or a card — steps separated by `>` in the label, optional
  `current` and `returns`;
- `timeline` and directly nested `event`: semantic ordered chronology; each event may contain Markdown;
- `demo`: safe built-in counter with optional `title`, `start`, and `step`; with `play="time"` or
  `play="scroll"` a playable scene instead: the content before its first `beat` is the stage, and its 2–8
  direct `beat` containers are played in order by the page clock (`seconds` per beat, 1–10, default 3,
  `play="time"` only) or by the scroll while the scene is pinned; `start` and `step` are refused on a scene,
  and a beat's `focus` names nodes or connections of a diagram on the stage. It never evaluates author code;
- `composition`, `object`, `scene-group`, `slot` and `cue`: a named-object stage with stable owners, changing value regions and timed actions; see [Directed compositions](#directed-compositions);
- `swap` (text): a plain written word and `words` — one to three other words, comma separated, each at most
  40 characters and all different — that replace it in turn and return to it;
- `typing` (text): a plain line of at most 80 characters typed in place when it comes into view;
- `mark` (text): words marked by a hand-drawn `shape` (`underline`, `circle`, `strike`) whose jitter comes
  from `seed` (0–9999, by default from the words); a section holds at most two marks;
- `spotlight`: one Markdown image first and its explanation after it, with required `x` and `y` (per cent of
  the picture, 0–100), `zoom` (1.5–4, default 2) and optional `title`: a loupe over that point, the rest
  dimmed, the explanation beside;
- `asset`: downloadable local resource with required `src`;
- `strip` displays [sampled frames](#frame-strips) with optional comparison and synchronized playback.
- `video`: embedded local `.webm`, `.mp4`, `.m4v`, or `.ogv` recording with `src` or a web package with `from`, optional image
  `poster` (required for background), `captions`, `chapters` and visible `caption`; a Markdown image whose file is one of those video types becomes the same
  player without a caption;
- `font`: local WOFF2, WOFF, TTF, OTF, or other MIME-detected font resource with required `src` and
  validated `family`.

Container directives use `:::name ... :::`; nested containers use a longer outer fence. A paragraph made
only of fence colons — a closing fence with nothing open, left over when a container was closed early by a
shorter fence — fails with `UNBALANCED_DIRECTIVE_FENCE` at its line. `asset` and
`font` support leaf directives. An `action` uses the labelled leaf form
`::action[Visible label]{href="#target" kind="primary"}`. Use
`:term[authored form]{key="term-key"}` inside prose; the label is rendered exactly as the visible grammatical
form while canonical text remains the explanation/definition title and unique identity. The compatible standalone form
`::term{key="term-key"}` remains available when a detached reference is intentional. A `tab` must be a
direct directive child of `tabs`, and other directive children are rejected there. Complete copyable examples
are in
[`docs/AGENT-REFERENCE.md`](../AGENT-REFERENCE.md) and the shipped
[`examples/document`](../../examples/document/report.md), [`examples/research`](../../examples/research/report.md),
[`examples/architecture`](../../examples/architecture/report.md), [`examples/tutorial`](../../examples/tutorial/report.md),
[`examples/dashboard`](../../examples/dashboard/report.md), [`examples/landing`](../../examples/landing/report.md), and
[`examples/interactive-catalog`](../../examples/interactive-catalog/report.md) sources. The complete data example is
[`examples/visualization-catalog`](../../examples/visualization-catalog/report.md); the complete response
example is [`examples/response-workspace`](../../examples/response-workspace/report.md).

A `section` must be a direct child of the Markdown document, not a blockquote, list item, or another
directive. It always renders a real labelled `<section>` and visible H2. `id` is a lowercase identity that
starts with a letter and contains only letters, digits, and hyphens; duplicate explicit IDs fail. If `id`
is omitted, the compiler derives a deterministic collision-free identity from `title`. `nav` is optional
short navigation text. The complete visual grammar is closed and package-owned:

| Attribute         | Values                                                                                             | Default     |
| ----------------- | -------------------------------------------------------------------------------------------------- | ----------- |
| `recipe`          | `none`, `hero`, `evidence`, `story`, `rail`, `metrics`, `thesis`, `statement`, `blueprint`, `demo` | `none`      |
| `place`           | `flow`, `opening`                                                                                  | `flow`      |
| `width`           | `reading`, `standard`, `wide`                                                                      | `standard`  |
| `align`           | `start`, `center`                                                                                  | `start`     |
| `tone`            | `plain`, `soft`, `accent`, `contrast`                                                              | `plain`     |
| `composition`     | `flow`, `stage`, `split`, `mosaic`, `story`, `stack`                                               | `flow`      |
| `viewport`        | `adaptive`, `full`, `bounded`                                                                      | `adaptive`  |
| `section-density` | `compact`, `editorial`, `immersive`                                                                | `editorial` |
| `type`            | `body`, `display`, `editorial`                                                                     | `body`      |
| `media`           | `natural`, `layers`, `gallery`, `bleed`                                                            | `natural`   |
| `media-fit`       | `natural`, `contain`, `cover`                                                                      | `natural`   |
| `media-aspect`    | `natural`, `landscape`, `cinematic`, `portrait`, `square`                                          | `natural`   |
| `focal`           | `center`, `top`, `right`, `bottom`, `left`                                                         | `center`    |
| `surface`         | `plain`, `tint`, `grain`, `grid`, `blueprint`                                                      | `plain`     |
| `frame`           | `none`, `panel`                                                                                    | `none`      |
| `transition`      | `none`, `reveal`, `stagger`, `lines`, `log`, `clip`, `staged`                                      | `none`      |
| `scene`           | `none`, `progress`, `sticky`, `steps`, `scrub`                                                     | `none`      |
| `state`           | page state name, `^[a-z][a-z0-9-]{0,40}$`                                                          | —           |
| `interaction`     | `none`, `depth`, `tilt`                                                                            | `none`      |
| `choreography`    | `none`, `cascade`                                                                                  | `none`      |

Use `media="natural"` for rectangular media. `media-fit`, `media-aspect`, and `focal` control framing independently.
On a [presentation slide](#presentations-and-embedded-decks) omitting `composition` allows automatic
illustration placement. Explicit `composition="flow"` keeps the vertical arrangement.

These attributes compose independently except where two roles would own the same layout or transform.
`composition="mosaic|stack"` cannot combine with `media="layers|gallery"`; `media="layers"` and
`scene="progress"` cannot combine with `interaction="depth|tilt"`; and `composition="story|stack"` cannot
combine with `scene="sticky"`. A non-primary action cannot use `effect="magnetic"`. The registry publishes
these incompatibilities through discovery and JSON Schema, and authored Markdown fails before rendering.
`composition` selects a semantic arrangement; `viewport` and
`section-density` set bounded rhythm; `type` selects a package typography role; `media` chooses a treatment;
and `media-fit`, `media-aspect`, and `focal` control image framing without duplicating that treatment.
`tone` owns the section background and foreground relationship; `surface` adds package decoration behind
that content without replacing the tone background. On a screen of 48rem or less, a top-level section with a
tone, a surface or `frame="panel"` spans the screen and takes the phone gutter as its inset, so its prose starts
on the same edge as the prose around it. Nested package components and visualizations restore
their own readable surface text tokens. Transition, scene, interaction, and choreography are closed semantic
roles rather than author-supplied timing or coordinates. `layers` transforms image descendants rather than
cards or other semantic containers, preserving stable review geometry. Narrow screens return multi-column
and overlapping arrangements to authored order, and gallery overflow stays local to its rail. After titles
and Markdown are rendered, every direct cards rail containing at least two direct element items uses the
same container-relative tracks and leaves part of its next item visible on compact widths. It exposes a
localized focusable scroll group only while those tracks actually overflow. With that rail itself focused,
`ArrowLeft` and `ArrowRight` move through its direct-item snap targets; when a wider owner fits every track,
the scroll-only focus stop and label disappear. Repeated rails, a cards title, sibling Markdown and multiple
cards retain the same rule; a true one-item rail stays ordinary without a false label.
Every section
contains its floats and local layer order. Split and stage arrange only the section's opening: the run of
blocks right after the title that reads well in half the track, with at most one picture. For split that run
may hold the lead, paragraphs, lists, quotes, callouts, decisions, glossary entries, copyable prose, assets,
modal and popover triggers, and actions, and it sits beside the title. For stage it may hold the lead,
paragraphs, and actions, and it sits beside its opening picture under a full-width title; a gallery stage
keeps its title beside the rail. A stage whose opening has no picture, or no text beside it, stays in one
column. Every block after the opening, including code, tables, cards, visualizations, and further
pictures, spans the whole section track, so all sections share one start edge and one track width. On a
`document` or `mixed` page wider than 48rem, the content is one column of one width, the reading measure.
It stands on the window's centre line, with the docked table of contents in a rail at its left and an equal
empty rail at its right; where the window is too narrow for both rails the right one gives way first and the
column keeps the shell gap from the contents. With the contents collapsed, in a dialog or absent, the column
alone is centred. From 1440 px wide the type grows with the window (16 px there, 20 px from 2560 px) and the
column, measured in characters, grows with it. The page title, headings, the lead, paragraphs, lists, quotes, callouts, disclosures, tabs,
tables, figures, diagrams, cards, code and islands all start on the column's left edge and none runs past its
right edge; a narrower block — a short table, a small picture — starts on the left edge. A code line longer
than the column and a table wider than it scroll inside their frame; a diagram shows the view that fits the
column, and a figure opens on the whole screen. A band (a tone, a surface, a panel) draws its box outside the
column by its inset, so its text keeps the column's edges; a section of another composition (`split`,
`stage`, `story` and the rest) lays out its grid inside the column. Two such sections
without tone, surface or frame share the section rhythm evenly around the rule between them, and the last
block of each adds no space of its own.
`align="center"` centers only a full-width title and lead and the section's actions; the body
keeps the start edge. Split returns to normal flow before a desktop sidebar can leave unreadably narrow
tracks. Authors cannot supply CSS values, class names, event handlers, or executable layout code.

Recipes provide the short path. Their coordinated detailed values resolve first, and any explicit detailed
attribute overrides only its own role before the same incompatibility checks run. `hero` stages an opening,
`evidence` creates a split proof field whose picture is shown whole (set `media-fit` or `media-aspect`
explicitly when a photograph needs cropping), `story` creates a scroll narrative, `rail` creates a local media rail,
and `metrics` creates a compact data mosaic. A card may declare one safe `href`; it then renders as one
focusable anchor with a persistent link icon, while nested Markdown links fail validation.

`thesis` sets one claim in display type at reading width, `statement` gives one quote or one figure a full
screen, `blueprint` draws a drafting grid behind a hairline panel with text beside the drawing, and `demo`
places the first section beside the page title as the first screen (`place="opening"`, valid only on the
first section of a page that starts with a `#` title). `compare` shows exactly two images, before and after,
with a divider the reader moves by pointer or arrow keys.

Recipe motion is part of those defaults, and no recipe gives every child the same entrance: hero shows at
once and eases its media with a progress scene; story supplies reveal and a progress scene; thesis and
statement use one section reveal; evidence, rail, metrics, blueprint, and demo stay still. Only metrics
(`grid`) and blueprint (`blueprint`) bring a decorative surface. Explicit `scene="none"` allows `interaction="depth"` or `interaction="tilt"` on a hero without
conflicting transform owners. The [Motion showcase](../../examples/motion-showcase/report.md) and
[Executive brief](../../examples/executive-brief/report.md) are complete bilingual recipe compositions.

Directed motion adds these roles. `scene="steps"` pins a section's first images, video, diagram or code
block beside 2–8 `beat` containers on a wide screen with normal motion and switches the picture — the nth
beat shows the nth image — or lights the diagram nodes and connections named by the beat's `focus` (node ids
and edge `id`s in one comma-separated list) and the connections between lit nodes; focus ids must exist in
that section's diagram. A beat's `lines` (`3`, `2-4`, `1,5-7`) lights those lines of the scene's code block
with the theme's accent-soft background; all code lines keep their full text contrast. `lines` in a scene
without a code block is refused. Visible beats and diagram labels also keep full theme contrast: the current
beat gains an accent rule, and focused diagram shapes and connections gain heavier strokes without
replacing their status colours. The stage and beats share one scene track, so pinning ends before later
authored blocks, which retain the section's normal flow and full track. The pinned part of a steps scene
never runs longer than four screens: with many beats each beat is shorter. On a screen narrower than 57rem
the complete authored stage and then the beats follow ordinary document flow. A figure keeps its title,
description, caption, layout controls, legend and **Open** control; a large drawing retains the native
readability floor and scrolls inside its frame when needed. With normal motion, the beat nearest the
viewport midpoint selects diagram and code focus, including after a large scroll jump. The stage is not
pinned on a narrow screen and may leave the viewport while later beats are read. Reduced motion and print
retain the same natural reading order without scroll-driven focus.
`scene="scrub"` pins the media and the captions together for one screen per
beat, two to four beats (a fifth is refused): the caption changes when a third of its step's scroll has
passed and sits in one cell of constant height, the picture and the diagram focus belong to the reached
step and stay lit for the later ones, a segment bar and «Step n of N» stand under the caption, and the last
step holds every segment. Everything is shown by opacity, so scrolling back restores the picture; the
caption follows the scroll over 0.6 s, and `data-clock-progress` (0–1) on the section sets it exactly. On a
wide screen the stage stands beside the caption, on a phone above it. `transition="clip"` opens a chapter
from its lower edge with `clip-path: inset()` over the scene duration, without translation.
`transition="staged"`, valid only on the first section with `place="opening"`, brings the first screen in
reading order: the page title line by line, then the eyebrow, the subtitle, the actions and the scene, each
starting when the previous one has travelled 60 % of its way; when it ends, dependent geometry is rebuilt.
`recipe="thesis"` fills its lead paragraph with the heading colour from the top down while the reader passes
it and empties it again on the way back; without motion and in print the thesis is filled.
`transition="lines"` opens the section title one line at a
time through a mask, measured after fonts load and again on width and language changes, so the title text
and review targets are unchanged. `draw="scroll"` on a diagram draws its connections in flow order,
backward connections last; solid kinds draw, dashed kinds fade in, and a marker rides the connection being
drawn. A browser with scroll-driven timelines draws through CSS; one without them and an
external controller that sets `data-clock-progress` (0–1, the drawn share) on the figure draw through the page runtime
on the page clock. Without motion the diagram is complete and the marker stands at the end of the last
connection. `pulse="a,b,c"` on a flow names a route of nodes joined in that order by connections: a pulse
travels it three times when the diagram comes into view, and the route is marked in the accent colour, its
still and printed form. A `zoom` pins the diagram and moves the camera — the SVG `viewBox` — into its node
by the progress through a three-screen scene (or `data-clock-progress` on the figure); nested labels fade in
as they reach a readable size. Without motion and in print the diagram and the inside stand as two figures
side by side. `chart{count-up}` grows bars, lines and slices from zero and counts slice percentages up over
0.9 s of the page clock once the chart is half visible; without motion the final values stand.
`:count[value]` counts up to its written value, which stays in the HTML. Themes set the curve and pace of
all motion through `motion.easing`
(`standard`, `gentle`, `decisive`) and `motion.pace` (`brisk`, `calm`, `slow`).

The vocabulary techniques run on the same page clock and have the same still end state. A timed `demo`
starts when half of it is on screen, plays each beat for its `seconds` times the theme pace, pauses when it
leaves the screen or when the reader presses its button, stops on its last beat with a button to play again,
and starts from its beginning when the closed tab that holds it opens again; a scroll `demo` is pinned on a
screen at least 57rem wide while the reader passes about half a screen per beat, and an external controller sets its
progress with `data-clock-progress`. Visible demo beats and diagram labels retain full theme contrast;
the current beat has an accent rule and focused shapes and connections have heavier strokes. Unreached
timed-demo beats and inactive overlapping scrub captions remain hidden until their turn.
`:swap` holds each word 1.2 s and returns to the written one;
`:typing` types at most 45 ms per character and within 1.5 s, and a line that wraps stays whole; `:mark`
draws its line and `spotlight` moves in when they come into view; a `transition="log"` code block prints
within 2.4 s. Every one of them keeps its whole text in the page and its width and height from the first
frame. Under reduced motion, with `motion: none`, and in print a scene shows every beat, a swap its written
word, a typed line and a log their whole text, a mark its complete line, and a spotlight its loupe in place.

```markdown
::::section{title="A visual argument" composition="stage" viewport="full" section-density="immersive" type="display" media="natural" media-fit="cover" media-aspect="cinematic" focal="right" surface="tint" transition="stagger" scene="progress" choreography="cascade"}
The content remains ordinary Markdown and semantic directives.
::::
```

Documents without explicit sections use Markdown H2 headings for primary navigation, skipping headings
inside numbered slide steps and speaker notes. H3 and component anchors
remain owned descendant targets but are not primary links. In every scrolling layout (not `slides`, not the
screens mode) a same-page link, an anchor in the address on opening, and an anchor reached by the address bar
or by going back land the target under the top bar: a chapter by its heading, any other target by its own
top edge. The scroll is smooth in normal motion and instant in reduced motion or `motion: none`, to the same
point, and the point follows the target while content above it changes height (a disclosure opens, an island
wakes, a font arrives) until the scroll ends; any wheel, touch, key, or press of the reader releases it, and so
does a scroll that leads away from the target without the layout moving it (the scroll bar, a page script).
The point is where the target rests: the entrance offset of a section that has not been revealed yet does not
count, and the contents mark the current chapter by the same resting position. A target without a box (a
closed dialog, a hidden popover panel) is not scrolled to. A target inside a closed disclosure opens that
disclosure, and a target inside an inactive tab panel (or the panel itself) chooses that panel's tab, first —
through every closed disclosure and inactive tab around it. The packaged bilingual `layout-mixed` example
exercises every visual family through this same source contract and is discoverable through
`agentic-report examples --json`.

`::contents` is a top-level leaf directive. After final section IDs and appendix extraction, it renders a
labelled native navigation landmark at the authored position. Explicit sections supply their exact visible
H2 text and final section anchor; optional short `nav` text is not used. Without explicit sections, eligible
Markdown H2 headings supply exact text and IDs, while H3 and `data-navigation-exclude` package headings stay
out. Zero and one-item maps remain visible in flow; sidebar and mobile-dialog chrome independently require
at least two items. Multiple authored maps receive the same final inventory. The compiler performs no
browser heading scan or runtime synchronization.

`:::lead` is valid only as the first direct block of a `section`, at most once. It accepts no attributes and
exactly one Markdown paragraph; inline emphasis, links and term references retain normal prose semantics.
Empty, multi-paragraph, list, quote, code, heading, nested-component, top-level, later and repeated forms fail
with authored source evidence. Output is one semantic paragraph with an accent rule, not a callout/aside,
card, disclosure or runtime component. Its paragraph remains the review target after wrapper removal.

An `actions` container accepts one or more direct `action` children and no prose. `href` accepts a
same-page `#anchor`, a [slide address](#presentations-and-embedded-decks), a relative target, HTTP(S), `mailto:`, `tel:` with a phone number, or `sms:` with a
number and an optional `?body=`. Executable schemes such as `javascript:` and
`data:`, `file:` URLs, absolute local paths, protocol-relative URLs, callbacks, forms, and scripts are not
part of the contract. `actions.placement` is `auto`, `edge`, `inline`, or `bottom`; `auto` resolves to an
edge-aligned group on desktop and a compact bottom group at its authored position on mobile. `bottom` remains
in normal document flow—it is not sticky, fixed, or allowed to cover later content. `action.effect` is
`none` or `magnetic`; the latter is valid only on a primary action and moves by at most 9 pixels for a fine
pointer in the normal-motion profile. Output remains an ordinary keyboard-operable anchor with package-owned
styling and a 16-pixel package icon.

Use `:source-link{label="src/render/directives.ts:42" href="http://127.0.0.1:7789/open?path=%2Fworkspace%2Fagentic-report%2Fsrc%2Frender%2Fdirectives.ts&line=42"}`
for an address that a reader opens repeatedly while following code. The visible label is authored and may
stay short; `href` must use literal host `127.0.0.1`, a port from 1 through 65535, `/open`, a `path` value
beginning with `/` or encoded `%2F`, and a positive `line`. The output is a native link in a protected
separate browsing context in a default build. The report page therefore remains in place for either an empty
200 or 204 helper response. The package never contacts the helper during build, validation, inspection, or
page startup, does not verify that the external helper opened an editor, and adds no network CSP capability.
The full absolute path is present in a default build even though only the short label is visible. Treat that
artifact as workstation-specific. For distribution, select the share build profile: each source-link label
becomes a non-anchor `span` whose text is a safe final helper filename plus line or `source:line`. An authored
path-free label remains exact only when it already equals that derived location; directory-bearing and
free-form labels are replaced wholesale, so no semantic path-token inference is applied to arbitrary label
text. Link/helper attributes and their absolute path are absent, and the build result reports the exact count.
Arbitrary prose and ordinary links are not scanned or rewritten.
Do not put credentials in authored paths; share-safe output is not a general secret scrubber.

Top-level visuals require `title` and `description`. A chart accepts 1–6 `series`; each series accepts 1–12
leaf `point` values, and every series must use the same unique labels in the same order. Values are finite
decimal numbers between `-999999999` and `999999999`, with at most four decimal places. For an unmeasured category in a bar or line chart, omit `value` and set `missing="true"` on the point. Supplying both, neither or a pie gap fails with `INVALID_VISUALIZATION_DATA`. A gap interrupts a line and leaves a bar absent. The chart exposes an expandable table of values with missing readings identified in words. The table opens for print. If category labels exceed two lines, the axis uses the table row numbers. Pie charts require
one series, non-negative values, and at least one positive value. `diagram.type` defaults to `flow`. A flow
accepts 1–20 unique nodes, up to 40 edges, and up to 5 groups; every declared group needs a member, a node's
`group` must name a declared group, and a node without `group` stands outside every group. Every flow is
compiled into three views and shows a package tab list above the diagram to switch between them: `down`,
`right`, and `orthogonal`. `layout` is `auto|down|right|orthogonal` (default `auto`, which picks the view with
the fewest crossings that fits the page best) and names the view shown first and the only one printed.
A `sequence` accepts 2–6 node participants and 1–40 labelled edge messages in authored order.
It rejects group records, group membership and `layout`. Every edge or
message references declared node IDs. An edge whose `from` equals `to` is a step that repeats: in a flow a
loop on the node's top-right corner with its label beside it, in a sequence a labelled loop on the lifeline.
`node.status` is `done|review|returned|pending`: the node takes the theme's status role (`statusDone`,
`statusReview`, `statusReturned`; pending is a dashed frame) and a glyph on its frame, and the legend lists
each status present in package words unless `auto="false"`. `edge.count` (1–999) writes «×N» after the
connection label. `edge.id` is optional, unique among edges and different from every node id; a beat focus
lights the connection by it. A `zoom{node title}` inside a flow opens the named node into a nested flow of
its own `group`, `node` and `edge` leaves under the flow rules; a diagram holds at most one zoom, a zoom
cannot be combined with `draw="scroll"`, and the zoomed diagram shows its default view without the view
switcher. `pulse` accepts 2–12 declared nodes of a flow, each joined to the next by a connection in that
direction.
`edge.kind` is `call|data|event|dependency` (default `call`); each kind has a package-drawn line and
arrowhead. `node.detail` adds a smaller second line under the label. A diagram accepts at most one
`legend{title auto}` and up to eight `legend-item` leaves. An item names exactly one `edge` kind, one `node`
emphasis or one node `status`; a node item requires `label`, a status item renames the package word, and `hidden="true"` is accepted only on an edge item without a label.
A duplicate item fails. The legend lists authored items in order, then the connection kinds the diagram mixes
(two or more) that no item names, unless `auto="false"`.
A flow is laid out by layers along the flow. Connections returning along an already started path are drawn
backward; nodes inside a layer are ordered to reduce crossings; groups become clusters; every labelled
connection gets its label in the middle of its own path, clear of nodes and other labels; ends of connections
meeting one node side are spread along it. Labels wrap by words and are never cut. `row="1..20"` asks for a
flow layer: nodes sharing a row share a layer when their connections allow it. `edge` accepts
`route="auto|direct|around"` as a layout pull: `direct` keeps the connection short and straight, `around`
lets it stretch. `diagram` accepts `spacing="compact|comfortable|spacious"` (default `comfortable`). Dense
arbitrary graph optimization remains outside the bounded flow contract.
A timeline accepts 1–20 direct events. Visual data containers reject prose as a direct child, while an
event body accepts ordinary Markdown.

The compiler emits responsive deterministic SVG for charts and diagrams and semantic HTML for timelines.
Titles and descriptions are visible and label each atomic SVG image. The SVG accessible description also
contains every complete series/point value, or for a diagram a text: node and layer count, groups with
members, layers in flow order, connections along the flow and backward connections separately in the
legend's words, or sequence participants and ordered messages, including text shortened only in the visible
plot. A diagram repeats that text under the picture in a «diagram in words» disclosure, closed on a wide
screen and open from the start on a screen 620 px wide or narrower. Values retain up to the supported four decimal places in observable text.

A figure is never drawn smaller than it reads. A diagram shrinks to its track only while its smallest text, a
12.5 px node detail, stays at 11 px or more on screen; below that it changes form instead of shrinking. A
`sequence` shows a list compiled from the same data: the participants, then every message in order as
«from → to: message» (a message to itself reads «participant, inside itself: message»). A flow whose
top-down view is wider than a phone column also carries a narrow top-down view compiled with narrower boxes
and labels; its top-down panel shows that view on such a track, and the view switcher picks it when no other
view fits. A flow that cannot fit even so keeps the 11 px floor and scrolls inside its frame. A `zoom` whose
nested labels would not reach 11 px at the end of the flight on the current track does not fly: it stands as
its two figures, one under the other whenever both do not fit side by side at that floor. A narrow chart
variant keeps its 12 px axis labels at 11 px down to a 360 px window. Figures in a narrow steps scene use
the same native readability floor and internal frame scrolling as ordinary figures.
`snapshot --measure` classifies labels hidden only by horizontal or vertical scrolling inside a fully
visible frame with a full-screen viewer as `scrolled`, rather than defects; clipping by the SVG or an
outer container remains a defect. Every diagram and chart, and every
table wider than its track, has an **Open** control that shows the figure full screen: the same drawing
(the view the reader has chosen, never the narrow form; a zoom shows both figures), redrawn at each zoom
step so it stays sharp. Drag moves it, a pinch, `Ctrl` + wheel (a trackpad pinch), a double-click or
double-tap, the + and − buttons and keys zoom it, **Fit** and `0` fit it to the screen, arrows move it,
`Escape` closes it, focus stays inside while it is open and returns to the control. It moves nothing on its
own, so reduced motion changes nothing, and print shows neither the control nor the viewer; print always gets
the full drawing. Colors come
from package-owned theme variables. Layout happens at build time; the page runtime only moves what is
already drawn — the drawing fallback, the draw marker, pulses, the zoom camera and chart growth — on the page
clock. There is no canvas, network request, author CSS, executable graph DSL, or separate behavior between
`single-file` and `directory`.

`:process[Plan > Build > Review > Ship]{current="Review" returns="Review>Build×2"}` draws 2–12 unique steps
as dots in order: steps before `current` are done, `current` is in review, the rest not started; without
`current` every step is done. `returns` lists `step>earlier step×N` separated by commas (N 1–999, default
1; a step returning to itself repeats), drawn as arcs over the dots with «×N». An unknown step, a return
forward or a count out of range fails. The steps and returns are said in words for assistive technology;
the drawing is the same still and in print.

Every glossary key and canonical term must be unique. A term reference to an unknown key fails. Once a
canonical glossary term is registered, its **first** ordinary prose occurrence in a section must use
`:term[Canonical term]{key="..."}`; later occurrences in that same section may stay plain prose, and each
section is introduced on its own. The validator excludes the definition itself, marked references, inline
code, and code blocks and reports the unmarked authored range with a valid inline replacement.

`forms` declares the inflected spellings of the term, comma separated, at most 24 items of at most 64
characters each, none repeated and none claimed by another definition. An occurrence of a declared form is
an occurrence of the term, and the proposed replacement keeps the spelling the sentence used rather than
the canonical headword. The package does not inflect words itself: an undeclared inflection stays ordinary
prose, and that is the price of never producing a false match on a word that merely shares a stem. This keeps
terminology machine-checkable without splitting sentences, rewriting code samples, or forcing every mention
of a frequently repeated term to be annotated.

The occurrence validator recognizes the canonical prose form and every spelling declared in `forms`.
Explicitly marked labels such as `:term[атомам]{key="atom"}` are accepted as author-owned grammatical forms
of the same key. An inflection that is neither canonical nor declared is not guessed: the package performs
no morphological inference, and such a mention stays ordinary prose.

To explain code where a term first appears, use one closed fence field:

````markdown
```typescript terms="own-field,node-type"
@d.def(Node) accessor child!: Node;
@d.def(Node) accessor sibling!: Node;
```
````

The value contains 1–20 unique comma-separated glossary keys. Every key must exist, and its canonical term
must occur exactly and case-sensitively within one code line. The first occurrence for each key becomes the
same keyboard/hover/tap glossary control; repeated occurrences remain ordinary highlighted code. First
ranges may not overlap. Malformed metadata, unknown or duplicate keys, missing canonical text, multiline or
overlapping matches fail at the authored code block. Other fences keep current behavior. The code remains
escaped text, Shiki token colors are preserved, and copying excludes generated explanation panels.
`getSourceContract().source.codeFenceMetadata.terms` exposes the quoted envelope, separator, item bounds,
uniqueness, shared key constraint and exact-match policy as machine-readable discovery data.

`glossary.placement` defaults to `inline`. On a top-level or direct-section glossary definition, `appendix`
moves the complete visible definition into one labelled package-owned glossary appendix after the authored
reading flow, in authored document order. The source section retains no placeholder. Placement inside a
list, quote, lead, callout, or unrelated directive fails instead of leaving its parent empty. The appendix heading is
excluded from primary navigation, while every full-definition link and review target retains its stable ID
and authored source range.

The text form `:asset[Label]{src="path"}` uses the authored accessible label. The leaf form
`::asset{src="path"}` is also valid and receives the deterministic visible label `Download <filename>`.

A Markdown image may name its dark variant in an attribute block written directly after it, in the same
`name="value"` form as directive attributes: `![Alt text](shot.png){dark="shot-dark.png"}`. `dark` is the
only image attribute; another name fails with `IMAGE_ATTRIBUTE_UNKNOWN`, an empty value with
`IMAGE_DARK_VARIANT_EMPTY`, and braces that do not read as `name="value"` pairs stay text. The dark file is a
confined local PNG, JPEG, WebP, GIF, AVIF, or SVG image (`INVALID_IMAGE_DARK_VARIANT` otherwise, and on a
Markdown image of a video file); a missing file fails with `ASSET_READ_FAILED`. It is embedded or copied like
the image, counts toward `output.maxInlineBytes`, and is shared like any repeated image. The `<img>` keeps
the light file in `src` and carries the dark one in `data-dark-src`; the package runtime shows the dark file
while the image's used colour scheme is dark — the page scheme, the system scheme under `scheme: system`,
the inverse scheme inside `tone="contrast"` — switches live with the scheme toggle and the system setting,
and shows the light file in print and without the runtime. `compare`, `spotlight`, and section media take
such images unchanged.

`::video{id="take" src="clip.mp4" poster="frame.png" caption="…"}` compiles to a `<figure>` with a `<video>` that plays
inline and names itself by the caption, followed by the caption as `<figcaption>`; the video has the
controls, the muting, and the loop of its mode. `![Alt text](recording.webm)` compiles to the same `<video>`
in place of the image, named by its alt text. The directive's optional `id` matches
`^[a-z][a-z0-9-]{0,63}$` and keeps the recording identifiable for [review](#media-addresses)
when its caption or position changes.

Without `mode`, the mode follows the sound of the files the page ships: a recording that carries sound is
`manual`, a silent one is `clip`. An audio track counts as sound when at least one of its frames is larger
than 24 bytes, the size above which an encoder no longer writes digital silence (AAC writes silence in 4–21
bytes a frame, Opus in 3), so the silent track of a film without voice keeps it a clip. A video with `start`
above 0, `seam="fade"`, or `expand="true"` stays a clip, because those attributes shape a loop. A Markdown
image of a video file takes the same rule. When no shipped file can be read, a film's manifest `audio`
decides. A `mode` the author writes always wins. The video and poster are embedded as `data:` URLs in `single-file` output and written as
content-addressed files under `assets/` in `directory` output; the Content Security Policy allows media from
exactly those places. Embedded video counts toward `output.maxInlineBytes` like any other resource. The
package runtime starts a clip or background while at least half of it is on screen and pauses it when it leaves, unless the
reader prefers reduced motion, in which case the reader starts it with the player controls; a reader's own
pause is kept. A `src` of another type or a `poster` that is not a PNG, JPEG, WebP, GIF, or AVIF image fails
with `INVALID_VIDEO_SOURCE`.

A looping clip or background takes `start` — the second (0–3600, two decimals) where it starts and every
loop returns — and `seam="fade"`, which dims the last half-second of the loop and brightens its first; the
package runtime runs such a loop itself. `expand="true"` on a clip adds an Expand button that opens the clip
large in a dialog with the full controls and sound, from the same second. Closing the dialog restores
focus to Expand and transfers the playback position back once the player has loaded its metadata.
A manual video refuses `start` and
`seam`, and only a clip takes `expand`.

`mode="background"` removes the controls, adds a package pause button, and requires a `poster`
(`VIDEO_POSTER_REQUIRED`); `dark-poster="frame-dark.png"` is the poster's dark variant, chosen by the same
rule as an image's `dark` and refused without `poster`; `mode="manual"` keeps the controls and the sound and never starts by itself.
Hiding a tab, slide or step pauses a manual video in place. Playback remains paused on return.
Clips and backgrounds inside hidden slides or steps wait until visible before resuming.
`sources="a.av1.mp4, b.vp9.webm"` adds encodings of the same clip: directory output writes a `<source>` for
each, in authored order and before `src`; single-file output embeds only the most compatible one (H.264, then VP9, VP8, AV1) and warns with
`VIDEO_SOURCES_SINGLE_FILE`. `chapters="film.chapters.vtt"` adds a `kind="chapters"` track, embedded as data
in both formats because a sibling file on `file://` is a foreign origin, and renders one button per cue that
seeks to its start and requests playback. A player outside the visible area below the top bar scrolls
into view. A short window keeps the lower controls in view when the player above the chapter list is
too tall to fit. An already visible player stays put. A file without titled WebVTT chapter cues fails with
`INVALID_VIDEO_CHAPTERS`. `captions="speech.vtt"` adds a separate default `kind="captions"` track in the same way, without chapter buttons. The visible `caption` names the player. A malformed caption track fails with `INVALID_VIDEO_CAPTIONS`. Use a UTF-8 WebVTT file with blank lines separating timed cues, nondecreasing start times, later ends and nonempty text. Validation covers structure and timing only. Printed pages show the light poster when supplied, even after playback.

Every `<source>` has a `type` built from the file's track list, not from its name: `video/mp4;
codecs="avc1.640016, mp4a.40.2"`. The build reads the sample entries of an MP4 or M4V (`avcC` gives
`avc1.PPCCLL`, `av1C` gives `av01.P.LLT.DD`, `hvcC` gives `hvc1.…`, `vpcC` gives `vp09.PP.LL.DD`; `mp4a`
gives `mp4a.40.<audio object type>` from its `esds`, and `Opus`, `fLaC`, `ac-3`, `ec-3` their names), the
`CodecID` of each WebM track (`vp8`, `vp9`, `av01.…` from AV1's `CodecPrivate`, `opus`, `vorbis`), and the
first page of each Ogg stream (`theora`, `vorbis`, `opus`, `flac`), video codecs first and audio after. A
file whose track list cannot be read, or that holds a codec with no string here, gets the bare container
type and ranks last for single-file output.

`from="film.web.json"` (or a directory holding exactly one `*.web.json`) replaces `src` with a film written
by `agentic-screencast web`; `from` and `src` together, or a video with neither, fail with
`INVALID_DIRECTIVE_ATTRIBUTE`. The manifest is JSON version 1, every path relative to its directory:
`{version: 1, film?, width?, height?, duration?, audio?, lang?, poster: {jpg?, webp?}, sources: [{src, type?, format?, width?, height?, bytes?}], chapters?, captions?, thumbnails?: {sprite, vtt}, gif?}`. Supply at least one source and a poster in WebP or JPEG. The page uses the first available poster in that order. `chapters` and `captions` are separate optional paths to local WebVTT files. The manifest’s `lang` names its tracks, falling back to the page language or `und`. Direct attributes override the corresponding entries. Local tracks use the page language or `und`. Directory output offers every source; single-file output embeds the most compatible one without
`VIDEO_SOURCES_SINGLE_FILE`, which stays for sources the author listed. A source keeps the manifest's `type`
when it names the same container and codecs as the file (in any order and letter case) or when the file
cannot be read; otherwise the file's type is written and the build warns `VIDEO_MANIFEST_MISMATCH`, which it
also does when the manifest's `audio` differs from whether the file has an audio track. The warning's details
name the film, the source, the field (`type` or `audio`), and both values. The manifest file counts among the
page's source files. `from` is confined like every local path (`ASSET_OUTSIDE_SOURCE`); a missing target, a
directory with no or several manifests, a file that is not JSON or not version 1, a malformed manifest, or an
entry that is missing or leaves the source root fails with `INVALID_VIDEO_MANIFEST` naming the file to fix.

## Frame strips

Use a leaf directive for the output of Agentic Screencast `frames --strip`.

```markdown
::strip{id="passage" title="The handoff" src="cut.json" compare="earlier.json" video="cut.mp4"}
```

Supply a stable `id` matching `^[a-z][a-z0-9-]{0,63}$`, a visible `title` and the current
manifest in `src`. Omit `compare` for a single cut. Omit `video` for stills only. Title and paths
take 1–200 characters each. Resolve all three paths from the report source root.

### Inputs and limits

Keep each UTF-8 `frame-strip/1` manifest with its own adjacent PNG directory. For `cut.json`, scene
`move`, frame 5, the required file is `cut-frames/move-000005.png`. Report accepts that relative
name, the bare filename or an absolute path from the capture with the expected filename. Report
derives the local path itself and never follows the absolute path. It refuses `..` components
and symbolic links for the frames and their directory. Consolidated sheets and web package
manifests cannot supply the samples.

Each side accepts up to 4 MiB of JSON, 1–500 frames, 5,000 cues, 128 active cues and 128 objects
per sample, 32 MiB per PNG and 128 MiB of PNGs in total. Each dimension is 1–8192 pixels.
Scene, retained cue and object IDs use up to 194 UTF-16 code units of Unicode letters, numbers,
`_`, `.`, `-` or `:`. Sample filenames exclude `:`. The [target manifest limit](#review-workspace-reader-interface)
also applies. On `INVALID_FRAME_STRIP` check the named field or file and restore the JSON and PNGs
from one capture. The compiler checks PNG headers, dimensions, end markers and SHA-256 digests.
Open the result to verify decoding and visibility.

The page includes the images, clocks, scene and object names and eligible event identities.
Scene cues include `event`, `voice`, `caption` and `mark`. Both `beat` and `sound` require
`named: true` to appear. This includes an explicitly named `b2` and excludes a beat called
`landing` without the flag. Music, unscoped cues, speech text, speaker metadata, producer paths
and diagnostics stay out of the strip data.
Keep raw manifests private. Check the pixels, IDs and any recording before sharing.

### Clocks and alignment

The sampled window is `[from, to)` on the declared clock. Each unique `scene` and zero-based
`frame` pair supplies scene seconds `at = frame / fps` and `time = scene.start + at`.
`timebase: "film"` retains film time even for a later window. `"scene"` covers one isolated scene.
The optional `source` describes the position in the input clip. Estimated times are labelled.
The retained active cues must agree with their intervals. A zero-length cue lasts one frame.

Choose either side to lead the comparison. A single active event is selected automatically.
A caption with the same ID as a non-caption cue yields to that cue. For overlaps, select an
event or **Frame only** before commenting. To align an event, Report finds the same scene, kind
and ID and the nearest active sample to the same fractional progress. **Frame only** requires
the same scene, frame number and local second. A selected object must occur exactly once in
the matched sample. It cannot break a tie. Missing and ambiguous matches are shown separately.
Rebinding a [comment](#media-addresses) uses these rules on its original side.

For `video` use one local `.mp4`, `.m4v`, `.webm` or `.ogv` file of the complete current edit.
With `video`, a scene clock or estimated timing in `src` fails with `INVALID_STRIP_VIDEO`. The manual player
disables synchronization if its duration differs from `total` by more than one frame.
Matching durations alone cannot verify an edit. Selecting a sample pauses the player and seeks
to the current side's sample when available. During playback or reverse seeking, the strip holds
the last sample reached in the unique active scene. Gaps, overlapping scenes, times before that
scene's first sample and times outside the window have no selection. A comment records the sample
time, even when the player has advanced beyond it. Print shows every labelled sample on each side.

## Directed compositions

Local `composition` density is `regular` or `compact`. An `object` uses `treatment="auto"` by default, or accepts `bare`, `panel` and `rail`. A `cue` accepts `placement="start|middle|end"` only on a labelled connection. It prefers that part of the path subject to measured clearance. A rendered stage lists failed visible routes in `data-unrouted` as JSON entries with `from`, `to` and `reason` (`no-clear-path`). Logical inspection describes the requested relationships.

`composition`, `object`, `scene-group`, `slot` and `cue` are a package-owned timed scene family. A composition requires a page-unique `id`, accepts an optional `title`, and selects `kind="diagram-code|pipeline|decision|lifecycle|before-after|overview-detail|ownership|layers|swimlane"`, default `diagram-code`. It holds 1–16 objects in total, directly or inside direct scene groups, and at most 64 direct cues. A scene group requires its own stage-local `id`, accepts a title and holds one or more direct objects. Compositions and scene groups cannot nest. Both compositions and groups accept `layout="auto|row|column|grid"` (default `auto`) and `align="start|center|stretch"` (default `start`); arrangement is independent of the composition kind.

Each object requires a stage-local unique `id`, accepts a title and `role="visual|code|source|result|detail"` (default `visual`), and holds ordinary Markdown. Direct `slot` containers give an object named changing values with optional titles; slot ids are unique within that object. Address the slot rather than replacing or transferring the complete owner whenever that owner contains slots. `slot` selects the source/target value; `toSlot` selects the destination of copy/transfer. Only value actions accept these fields. Object review identities are scoped by composition id, so independent stages may reuse local object names. Changing a value leaves its owner's title and responsibility intact.

A leaf cue requires `at`, `action` and `target`. `at` is a non-negative decimal second with optional `s`, or `bN`, `bN.end` and a signed decimal offset with N beginning at 1. All targets belong to the same composition. The action-specific fields are:

| Action              | Fields and behavior                                                                                                                                                 |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `reveal`            | Shows its initially hidden target.                                                                                                                                  |
| `focus`             | Emphasizes its target; optional `lines` addresses code lines.                                                                                                       |
| `compare`           | Requires another object in `to`; emphasizes both.                                                                                                                   |
| `connect`           | Requires another object in `to`; optional `value` labels the connection and `relation="relation\|call\|data\|event\|dependency\|ownership"` identifies its meaning. |
| `trace`             | Requires another object in `to`; `effect="beam\|pulse\|packet"` selects a transient directional pass, default `beam`.                                               |
| `copy` / `transfer` | Require `to`; optional `slot` / `toSlot` address named value regions. Source and destination must differ, including their slot addresses.                           |
| `replace`           | Requires escaped plain-text `value`; optional `slot` selects a value region.                                                                                        |
| `annotate`          | Requires a code target and plain-text `value`; optional `lines`, another object in `to`, and `until` specify the excerpt, relationship and end anchor.              |
| `camera`            | Moves toward its target within the stage viewport.                                                                                                                  |

Other combinations of these action-specific fields are refused. `focus` and `compare` accept `emphasis="outline|halo|brackets|underline|dim|none"`, default `outline`: additive treatments retain readable context, `dim` explicitly isolates a subject and `none` releases attention. `lines` accepts comma-separated line numbers/ranges from 1 through 999 and belongs only to code focus or annotation. `duration` is a decimal from 0.1 to 3 seconds, default 0.6. Code objects accept `notes="beside|below"` (default `below`) and positive integer `lineStart` for the first original source line. Beside notes fall below when the code's own content width is under 40rem. An annotation uses the presentation region without changing its code fence or copied code text; `until` uses the same anchor syntax as `at` and must resolve later than its start. Without `until`, a note remains until the next annotation of that code object; static, reduced-motion and print output retain every authored annotation.

Copy/transfer show content traveling and assign the destination body on arrival; transfer then empties the source body, while copy preserves it. Titles are unchanged. Replacement is escaped text rather than parsed Markdown. Focus and compare clear previous focus. Cues at the same time apply in source order; dependent edits should follow the travel duration. A reveal object is initially hidden until its first reveal. Connections persist after drawing and a camera cue supplies a restrained movement bounded by the stage viewport.

Objects and slots own scoped review targets; Markdown inside each changing region belongs to that owner. Selecting text within one such region opens a visibly labelled whole-region discussion, exported without a `selection` anchor. Selections crossing dynamic owners are not captured; ordinary prose retains exact selected-text anchors. Replaying a region preserves its mounted reader state, and copied content uses the same package interaction lifecycle. Hidden reveal targets and decorative travelling copies are inert. Every authored connection also renders a visible accessible printable transcript with its source, destination, relationship and label, including in static output.

A focus cue can name an exact expression in a single stable code excerpt. For `foo(x, x)`, use `lines="1" expression="x" column="8"` to select the second argument. Lines are relative to the excerpt and columns count UTF-16 code units starting at one. Omit the column for a unique expression. The compiler rejects ambiguous matches and changes to the addressed body. Values in separate slots may change.

The page reconstructs state from the initial objects on each seek. An ordinal `bN` starts at
(N − 1) × 3 seconds. A suffix such as `@handoff` identifies the same step to a host.
`window.__reportComposition.anchors(id?)` returns the anchors. `bind(resolve, id?, whole?)` gives
the host control of timing. Its resolver maps each anchor string to seconds. Omit `id` to bind
all compositions. With an external clock and an explicit ID, `bind(resolve, id, true)`
hides code and prose copy buttons, media comment buttons and history inside that composition.
The next binding resets this display choice. Standalone steps offer previous and next buttons
for deliberate reading, plus pause, resume and replay in normal motion. With reduced motion or
`motion: none`, the page starts at the result and navigation changes steps immediately. Print shows
the final state, connections, changes and every annotation. For examples see the
[composition reference](../../skills/agentic-report/references/directed-scenes.md).

`inspect --composition <id> [--at <moment>]` selects one stage on the primary page. The Node equivalent is `inspectReport({ input, composition, at })`. The moment accepts a cue time or `final` (default). The result carries `entryPath`, `contractVersion`, `warnings`, `composition` (id, kind, cues) and `state` in place of the ordinary inventory. Each `state.objects` item identifies an object or slot by `address` (the rendered `data-scene-target`), its role, revealed state, focus and content. Content identifies an original region by `source`, a replacement by `text`, or an emptied region by `empty: true`. A selected line range uses the offset in `lineStart`. `connections`, `traces` and `travels` describe relations, passing signals and moving values. These results have `basis: "source"` and `layout: "unmeasured"`. They cannot establish unobscured pixels, live viewport geometry or host timing.

## Interactive reader contract

All state is local to the generated component instance. Browser behavior is package-owned, works through
`file://` in both output formats, and never evaluates author content.

Package controls supply their icons and geometry from one interface system: every button, field, tab,
disclosure, switch, and choice has one size and form per kind on the whole page, and under a finger every
control grows to 44 px. Modal/popover triggers, toggle labels, and close buttons keep their visible labels
beside their icons at every width.
Action groups wrap without forcing short labels to fill the container. Components and visualizations use
paired local surface/text roles under every section tone; authored node and event kinds retain their visible
signals. These presentation defaults require no additional source attributes.

Response Workspace uses a closed version-1 manifest and export. Every exported question includes its stable
id, kind, explicit `answered` boolean, and kind-specific value; authored defaults may be visible while
`answered` remains false. Non-empty item comments are exported in a separate sorted array. Clipboard and
file actions serialize identical canonical JSON without clocks or random values. Import is bounded and
validates the complete schema, domains, form identity, and form revision before replacing current state; a
foreign, stale, unsupported, or malformed file leaves existing answers unchanged. No state is written to
cookies, Web Storage, IndexedDB, a service, or a form submission. The exact Response Workspace bounds are
20 forms per document, 50 questions and 250 items per form, 20 options per question, two to five buckets per
bucket question, 4,000 characters per text or comment value, and 2,000,000 bytes per imported response file.

| Primitive           | Initial state and semantic HTML                                                                                                                                                                                                                                                                                                                              | Keyboard behavior                                                                                                                                                                                        | Pointer/touch behavior and limits                                                                                                                                 |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `glossary` + `term` | The inline or appendix definition is a visible labelled section with a stable `glossary-<key>` ID. Each prose/code term is a button for a labelled contextual `dialog`. The definition title stays canonical. The open panel moves to the active layer or `body`. It stays beside its trigger within the visual viewport and returns to its source on close. | Focusing the term opens the explanation. `Escape` closes it and restores focus. The panel link navigates to the full definition.                                                                         | Hover or click/tap opens the explanation; leaving/clicking outside closes it. The panel link is the explicit route to the full Markdown definition.               |
| `disclosure`        | Native `details`/`summary`; closed unless `open="true"`.                                                                                                                                                                                                                                                                                                     | Native summary activation with `Enter` or `Space`.                                                                                                                                                       | Click/tap the summary to toggle.                                                                                                                                  |
| `tabs` + `tab`      | `tablist`, `tab`, and `tabpanel` roles; the first direct `tab` is selected and other panels are hidden. Each panel requires `label`; non-`tab` directive children are rejected.                                                                                                                                                                              | `ArrowLeft`/`ArrowRight` select and focus adjacent tabs with wraparound; `Home`/`End` select the first/last tab.                                                                                         | Click/tap a tab to select its panel. State does not cross into another tabs instance.                                                                             |
| `modal`             | Trigger button plus closed native `dialog` labelled by required `title`.                                                                                                                                                                                                                                                                                     | Activating the trigger opens the modal; native `Escape` closes it and restores focus to the opener. The Close button does the same.                                                                      | Click/tap the trigger and Close button. Backdrop-click dismissal is not part of the contract.                                                                     |
| `popover`           | Trigger button controls a closed non-modal labelled `dialog`. While open, the panel moves to the enclosing full-screen deck, dialog or panel, or to `body`. It stays beside its trigger within the visual viewport and returns to its source on close.                                                                                                       | `Enter`/`Space` toggles the trigger. `Escape` closes an open panel and restores trigger focus.                                                                                                           | Click/tap toggles; clicking outside closes without moving focus. Scrolling or a visual-viewport resize repositions the open panel.                                |
| `filter`            | Labelled search input plus polite live result count; the empty query shows every item.                                                                                                                                                                                                                                                                       | Normal search-input editing.                                                                                                                                                                             | Input filters case-insensitively while typing. Only `li` elements in a direct authored `ul` or `ol` are filter targets; nested lists are not independent targets. |
| `toggle`            | Button with `role="switch"` and a controlled panel; `default="off"` hides content, `on` shows it.                                                                                                                                                                                                                                                            | Native button `Enter`/`Space` toggles `aria-checked` and panel visibility.                                                                                                                               | Click/tap toggles the same state. Instances are isolated.                                                                                                         |
| `demo`              | Bounded numeric output starts at `start` (default `0`).                                                                                                                                                                                                                                                                                                      | Native Increment button activation adds `step` (default `1`).                                                                                                                                            | Click/tap performs the same package-owned increment; no author script is accepted.                                                                                |
| `copyable`          | Ordinary paragraphs, emphasis, links and wrapping remain visible body prose. One package button copies rendered visible text only; its own label and hidden helper/panel content are outside the content owner.                                                                                                                                              | Native Copy button activation supports focus, `Enter`, and `Space`; success/failure text follows document locale.                                                                                        | Click/tap performs the same clipboard action. Clipboard failure changes only the button label and leaves prose unchanged.                                         |
| `strip`             | Starts on the first current sample. An optional second panel follows the active side.                                                                                                                                                                                                                                                                        | Use the sample slider's arrow keys, version buttons and event and object selectors. Escape closes **Open** and restores focus.                                                                           | Step or drag through samples. **Open** pauses playback and enlarges the selected picture for zoom and pan.                                                        |
| Review Workspace    | With `review: true`, **Create note** opens an exact ordinary-prose selection or a whole composition region. **Comment** records a media address. **Review** opens the thread list, import and export.                                                                                                                                                        | Release Shift to focus **Create note**. Highlights have focusable markers. Media controls, the editor and the list use native buttons.                                                                   | Hover or tap a saved range to view its thread. Media comments appear outside the player. Invalid ranges create nothing.                                           |
| `response`          | Native fieldsets, legends, radio buttons, checkboxes, selects, number inputs, textareas, ordered lists, safe original anchors, status output, import control, and copy/file export. Each form owns isolated current-tab state.                                                                                                                               | Native fields cover every value. Bucket selects are the complete fallback to drag-and-drop; explicit Move up/down buttons reorder items. Copy, download, import, and original links use native controls. | Bucket cards may additionally be dragged between named columns. Pointer changes use the same state as keyboard controls; original links do not mutate answers.    |

`actions`/`action` does not appear in the stateful table because it is an ordinary group of links. Native
anchor activation applies. The reader handles same-page destinations, including slide steps.
In a default build, `source-link` is also a native anchor without a package event handler; its protected
separate browsing context and loopback-only grammar are compile-time link contracts rather than reader
state. Share output is ordinary inline text and has no activation or reader state.

## Page navigation and motion

Navigation is generated only when a page has at least two explicit top-level sections, or at least two
eligible Markdown H2 headings when no explicit sections exist. It is one native labelled navigation list with no
`menu` role. Exactly one link has `aria-current="location"`: a section or owned descendant hash selects
that section, a valid outside target selects the preceding section or the first when none precedes it, and
an empty or invalid hash uses the sticky-topbar activation line. Equal tops choose the later section and
document bottom chooses the final section. Without `IntersectionObserver`, direct hashes and clicks remain
deterministic and the same total geometry rules run at resize and settled-scroll boundaries; empty or
invalid hashes therefore use the current activation-line owner rather than a fixed fallback. Hash and
focused targets clear the sticky topbar. During normal-motion smooth hash navigation, the hash owner remains
current until the scroll settles. Native `scrollend` performs one terminal geometry update; browsers without
it coalesce the scroll series into one terminal update. Reduced motion uses the same final ownership without
smooth traversal.

This shell navigation is separate from authored `::contents`. The in-flow landmark uses the same final
primary inventory but exact visible headings, has no `aria-current` state or browser controller, remains in
the article at narrow widths, and is present for zero or one item even when shell navigation is absent.

On desktop, a persistent `Hide contents`/`Show contents` button collapses a non-modal navigation region,
removes hidden links from focus, and releases the content column. This state lasts only for the current
document session. On mobile, the same links move into a labelled native modal dialog. Close receives
initial focus; Tab and Shift+Tab remain contained; Escape, backdrop, and Close restore the trigger; a link
closes the dialog and focuses its target heading. Crossing to desktop while open closes the dialog safely.

`progress: page` installs one decorative transform-based progress line only in normal motion;
`progress: chapters` installs the chapter segments in every motion profile, without transitions, and
`progress: nodes` the same chapters as a row of nodes marked `data-passed` and `data-current`.

`layout: screens` makes every top-level section a screen as tall as the window under the top bar, and the
content before the first section the first screen. One gesture moves exactly one screen: touch and the
scroll bar through `scroll-snap-type: y mandatory` with `scroll-snap-stop: always`, a wheel or trackpad
gesture (events without a 180 ms pause) through the runtime, and `ArrowUp`/`ArrowDown`, `PageUp`/`PageDown`,
Space and `Home`/`End` through the runtime. A screen taller than the window scrolls inside its place until
its edge shows. A screen switcher at the end edge links every screen (`aria-current="step"` on the current
one), the address follows the current screen, and an address hash opens its screen. `window.agenticScreens`
offers `count`, `current()`, `goto(n)`, `next()`, `previous()` and `check()`, which measures every screen
against the window (`fits: false` names a screen cut at the fold). Under reduced motion and `motion: none`
the page scrolls as a document and the switcher stays; in print the screens are ordinary chapters.
`snapshot` photographs every stop — each screen, and each step of a live `scene="scrub"` — as
`<shot>-screen-<n>.png` and `<shot>-scene-<id>-<n>.png`, lists them under `stops` with `fits`, and warns
`SNAPSHOT_STOP_CUT` for a stop that does not fit the window.

Page states are flags on the root, `data-state-<name>`. A section with `state` sets its state while its top
is above the middle of the window (or its `data-clock-progress` is at least 0.5) and clears it when the
reader scrolls back above it; a beat with `state` sets it while current in a steps scene and from the
moment it is reached in a scrub scene; an extension effect sets one with
`ctx.state.set(name, value, document.documentElement)` and follows one with `ctx.state.watch(name, callback)`.
A `card` or `:count` with `when` answers to the state: the card is dimmed until the state is set, the count
starts counting when it is set instead of when it comes into view. The states are recomputed on every page
clock seek. Without motion, with `motion: none` and in print every `when` block is lit.

Motion that runs longer than five seconds on its own — a live effect that declares `endless: true` — gets a
**Pause motion** button in the flow of the page, as the last block of the chapter it runs in or right after
the block it runs on, never over text. The button carries `aria-pressed`, pauses through the page's shared
pause controller (`data-motion-paused` on the root), and its state is remembered in `localStorage`. Under
reduced motion effects draw their still state, so there is nothing to pause and no button. On a device without hover, a linked card, a step or a timeline row at the middle of the
visible window gets `data-current` and the look it has under the pointer. A tab switch — also the switch of
a diagram's view — runs a View Transition when the browser has one: a diagram node keeps its identity across
views and a list row matches a diagram node with the same text, so both move to their new place; without
View Transitions, under reduced motion and with `motion: none` the tab changes at once.
`scene="progress"` moves its media on the browser's scroll timeline (`animation-timeline: view()`); a
browser without it and an external controller that sets `data-clock-progress` use the runtime and the page clock.
Durations come from roles written next to the three easing curves: text 700 ms with 70 ms per line and a
rise of 108 %, scene 1200 ms, a quicker 240 ms way back. Everything that measures text rebuilds its geometry
through one helper: on a width change (not a height-only change), after fonts load, after the first screen
and chapter entrances end, and on return to the tab, at most six times a clock second, keeping what the
reader sees in place.

### Presentations and embedded decks

With `layout: slides` every top-level section is a slide, the content before the first
section is the title slide, `appear` blocks are the steps of their slide, `notes` are speaker notes, and a
section's `slide-transition` (`fade`, `push`, `wipe`, `zoom`, `none`) names its transition. The runtime
turns slides by keyboard, click, swipe and buttons, addresses them as `#/<slide>/<step>`, exposes
`window.agenticSlides` (`goto`, `next`, `previous`, `state`, `durationOf`, `settled`), publishes the fixed
duration of the running transition as `data-slide-duration`, and marks its end with
`data-slide-state="settled"` and the `agentic-slides:settled` event. `?view=film` hides the shell and
`?view=presenter` shows the notes.

A `deck` embeds slides in any page and accepts optional `title` and `id`. It requires 1–60 direct
`slide` children and nothing between them. Invalid placement fails with `INVALID_DIRECTIVE_PLACEMENT`.
A `slide` takes optional `id`, `composition` and `transition` (the same choices as `slide-transition`).
Each deck has its own buttons, counter, keyboard controls while focused and full-screen view with
a window-sized fallback. Escape returns focus to the full-screen control. A link to details outside
the deck exits the view and focuses the destination. An embedded deck has no global API.

| Destination                           | Address    | Meaning                                            |
| ------------------------------------- | ---------- | -------------------------------------------------- |
| Slide or presentation section `rings` | `#rings`   | Open by name, independent of the slide's position. |
| Same slide before any reveal          | `#rings/0` | Request the initial step explicitly.               |
| Same slide after one reveal           | `#rings/1` | Show its first `appear` block.                     |
| Deck `tour`                           | `#tour/1`  | Open the first slide by position.                  |
| Presentation URL                      | `#/2/1`    | Open slide two at step one.                        |

Following `#rings` resets even the active slide to step zero, just like `#rings/0`. Use `#rings/1`
to return with the answer open. Use named or deck addresses in Markdown links, actions, linked cards and response items. Reserve
`#/…` for the presentation URL. Choose a page-unique slide ID matching `^[a-z][a-z0-9-]{0,63}$`.
Conflicts with headings, slides, sections or decks can fail with `DUPLICATE_SLIDE_ID`.
An authored link to an absent slide, step or deck position fails with `MISSING_ANCHOR_TARGET`.
On a document page, paging a deck containing a named slide replaces the current address with the
slide and step or, for unnamed slides, its deck position. A deck with no named slides leaves the
address alone. A deck inside a presentation leaves address updates to the presentation.

In both modes, `appear` reveals content in source order. An embedded deck counts its own steps.
Reduced motion removes transitions and shows all steps by default (`reduced="open"`). If any
`appear` uses `reduced="step"`, that entire slide retains its sequence without animation.
Hidden steps stay outside keyboard navigation. Print and static output show every step. A reveal
controls timing only. Keep confidential material out of the page.

For automatic illustration placement use one direct paragraph containing just a Markdown image
and at least one other block besides notes. Direct siblings may be H1–H3 headings, paragraphs,
lists, block quotes, `appear` and `notes`. Other arrangements retain their own layout.
On wide slides the picture goes at the start if it comes first, otherwise at the end. Narrow slides
follow source order. On a deck `slide`, `composition="auto"` is the default, `start` or `end` selects
the image side on wide slides and `flow` keeps the stack. A presentation section uses automatic placement only
without an explicit composition, another layout from a recipe or an active scene.

### Section motion

`transition="reveal"` reveals section contents once using opacity and at most 16
pixels of translation over 420 milliseconds while the section anchor remains stable. Activation follows
viewport intersection rather than a fraction of section height, so long sections remain readable when
reached. `transition="stagger"` applies the same entrance to at most 12 direct children with 90-millisecond
steps. `scene="progress"` drives bounded media movement from normalized visible
scroll progress; `scene="sticky"` keeps the direct image-bearing paragraph sticky on desktop and restores
normal flow at 48rem and below. `choreography="cascade"` reveals at most 12 semantic cards, chart points, or
timeline items in source order with 75-millisecond steps. `interaction="depth|tilt"` applies at most 24 pixels
of depth or 4.5 degrees of tilt to media for a fine pointer. Primary magnetic movement is bounded to 9
pixels. Pointer updates are visibility-bound and
coalesced to one animation frame. Under `prefers-reduced-motion: reduce`, progress, entrance, scene,
choreography, and pointer machinery leave no hidden or transformed pending state; coarse pointers receive no
depth, tilt, or magnetic behavior. Without a callable `IntersectionObserver`, observer-dependent enhancement
remains inert, content stays immediately visible, navigation uses bounded geometry, and later runtime
controllers still initialize.
These behaviors are identical in both output formats through `file://`.

## Output behavior

`single-file` is the default. CSS and the package runtime are embedded inline; images, downloads,
and fonts become MIME-qualified data URLs whose binary payloads use base64. `directory` writes
`index.html` and hash-suffixed files under `assets/`, then rewrites references. Identical sources and tool
versions produce equal single-file bytes and equal directory name/content trees at independent
destinations; clean-package verification repeats the build through independent CLI processes.

Single-file output stores each repeated image, video or poster data URL once, even across language
versions. The runtime restores each occurrence on load and after a language switch. The build checks
`output.maxInlineBytes` after sharing repeated media. The budget includes inline CSS with fonts,
runtime and effect scripts, embedded media and downloads with base64 expansion, edition records and
removed text. If the build reports `INLINE_SIZE_BUDGET_EXCEEDED`, use `--format directory` to keep
large recordings outside the HTML. The result's `bytes` field
separately reports the HTML file size, not a directory-tree total.

Both formats include every declared locale variant and the same package-owned page layout, theme,
responsive navigation and bounded motion, default attribution footer, code-copy, tabs, overlays, filters,
switches, visualizations, and demo behavior. Matching resources are deduplicated; two locale resources that
would publish different bytes at the same directory-output path fail rather than overwrite each other. Tabs start on their first panel; disclosures use the
authored `open` value when the page is opened afresh, while a reload or a return through history in the same
tab restores the disclosures the reader opened or closed and the block they were reading at the same
distance from the top bar (kept in that tab's session storage, dropped when the rebuilt page has a different
number of disclosures or blocks); toggles use `default: off` unless set to `on`; popovers start closed; filter counts
and modal state initialize in the browser. Wide tables and code scroll inside their content surface on
narrow screens instead of breaking the page. Runtime
placement follows the format and is not authored: inline for `single-file`, or a deterministic hashed local
asset for `directory`.

The attribution footer is the final visible package-owned block after the report shell in both formats. It
contains one ordinary HTTPS anchor named **Made with Agentic Report**. `attribution: false` removes that
footer at compile time and does not hide matching author-owned content.

An output may not resolve to, or share a filesystem identity with, the entry, a manifest, an included
partial, or a referenced local asset. A single file is written exclusively to a private sibling file and
published by atomic rename. Directory output is assembled in a private sibling directory and published by
rename. Injected partial-write and rename failures preserve the previous authoritative output, remove
compiler-owned staging, and permit immediate retry. The product does not attempt to defeat hostile
concurrent path swaps or provide process/OS crash recovery.

## Authored rules

The directive phase judges many authored subjects — a question, a section lead, a chart series, an
annotated code fence — through a declared set of rules. A rule answers with a violation or with
nothing; it never ends the phase, so one run reports every independent violation the source holds,
including several over the same element. A rule that reads what another rule accepted declares that
dependency, and it stays silent when the dependency refused: the record it would produce describes an
interpretation nobody accepted.

A rule only judges; what a judgement changes for the rest of the document — the identity a section
claims, the definition a glossary key registers — happens once the whole set accepted the subject, so a
refused subject takes nothing away from an accepted one.

`getSourceContract().authoredRules` exposes the rule sets, their rule ids and those
dependencies as data, readable without compiling a source. The sets are the declared ones, not every
judgement the phase makes: checks written before this arrangement — among them the children a
question accepts, code-fence metadata, the shape of a response form, and document-wide checks — are
ordinary code and are absent from the list, though they report violations the same way. Read the list
as what the phase declares, not as an inventory of everything it checks.

## Diagnostics and safety

A successful CLI build reports `status: ready` with warnings in the result only. Repeated warnings list the first source, total `occurrences` and `alsoAt` positions. A failure reports `status: blocked` without identifying a new page. A prior file may still exist.

Every command that reports a run — `build`, `validate`, `inspect` and the others the
[agent reference](../AGENT-REFERENCE.md#choose-a-page-category-and-initialize-its-starter) lists as run
commands — writes only NDJSON records to stdout by default — `--json` names that default and `--human`
selects the prose projection of the same records — including failures detected while parsing CLI
arguments. Every record has a per-invocation `runId`, but no
independent transport version. Diagnostics contain a code, level, message, remediation, and optional
source/details and one flat `related` list when several independent violations were found. Variant preparation merges failures in declaration order, starting with the primary language. Each directive pass reports errors in source order. A failure in loading shared inputs can prevent all variant checks. No partial translation is published. Unexpected internal causes do not cross the transport. Expected diagnostics sanitize
credential-bearing URL user information, signed-URL and other recognized credential
query/fragment/assignment values, credential-named detail fields, and corresponding path text to
`[REDACTED]`. Successful CLI records and ESM analysis identities use the same boundary; a redacted path is
not intended for subsequent filesystem access. Source bodies are not included. Do not use authored
references as secret storage. Source-backed errors use `source.file` for the authored manifest,
frontmatter, Markdown or partial, with `line`, `column`, `endLine` and `endColumn` where available.
Human output shows as much of `file:line:column` as is known. A referenced path can appear separately
as `details.target`.

A diagnostic whose repair the product computed exactly also carries `fix`: the authored `file`, the
`start` and `end` of the replaced range, and the `replacement` text. The range is measured in UTF-16 code
units of the decoded file — the unit a JavaScript string index uses — and not in bytes: read the file as
text, slice by these numbers, and write it back. The field is present only where
applying it preserves every authored construction it spans, so an occurrence inside a link or other
wrapper carries none — replacing the wrapper would delete the author's own syntax, and no later check
would notice, because the loss happens inside the replaced range. A replacement that transport
sanitization would alter is withheld for the same reason. The `fix` command applies exactly these
replacements and nothing else; `build`, `validate`, `inspect` and `review` never write to an authored
source.

The compiler does not fetch remote assets, execute template helpers, enable raw HTML, start a server,
publish, or deploy. Unknown directives fail instead of silently producing ambiguous output. Author code
runs only through the [extensions](#extensions) the page declares: a provider runs locally at build time
like any build script the author chose, an island runs in a sandboxed frame without network or access to
the page, and an effect's bundled script is allowed by its hash only on pages that use it. `validate`,
`inspect` and `review` expand the page as `build` does and therefore run its providers as well: a
provider is code, so an untrusted source with providers must not be validated or inspected either. An
effect module is bundled with everything it imports, including files outside the source root such as
`node_modules`; the build result lists those files in the effect's `notes`.
