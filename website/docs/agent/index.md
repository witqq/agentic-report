# Agent quickstart

`agentic-report` is a local rendering capability for coding agents. Install the ready-made skill when you
want the agent to recognize that a research result, code tour, decision, incident review, tutorial,
dashboard, or project handoff would be clearer as an interactive page instead of a long chat response:

```sh
npx skills add witqq/agentic-report --skill agentic-report
```

## Build your first page

Use Node.js 24.18.0 or newer. Write a heading and a paragraph in `report.md` and build once.

```sh
npx --yes agentic-report@latest build report.md --output ./my-page.html
```

For one series of values from JSON, look up `plot` in the skill’s `references/catalog.md`. For several Markdown cards, start each with a level-three heading inside one `cards` block. The examples illustrate syntax. Choose the content and layout for your reader.

Open `my-page.html` directly through `file://`. Build validates the complete source before writing, so
`validate` is optional diagnostic-only work and `inspect` is optional inspection of the current page. The first
`npx` invocation needs npm registry access; the generated page itself is local and includes its package-owned
browser runtime.

::contents

## Discuss and revise locally

Launch the optional `serve` command from the author Codex session when the reader wants to continue that
same conversation while the original Markdown changes. A separate agent requires `--agent standalone`. Follow the
[live operating guide](../../skills/agentic-report/references/process.md#live-local-document) for startup,
flags, questions beside selected passages, formatted chat with same-author terminal messages, bounded
history without replay, cancellable waiting questions, reader view
controls and restart behavior. Hosting is also available through
`serveReport()` from `agentic-report/live`; the root compiler API remains offline.

## Use it inside your own skill

Ask for the work in ordinary language. Useful prompts include:

- “Investigate this subsystem and open an interactive code tour with definitions on the important symbols.”
- “Compare these options, preserve the evidence and assumptions, and hand me a reviewable decision page.”
- “Turn the incident timeline, causes, and follow-up owners into an interactive report.”
- “Summarize this release as a dashboard with risks, gates, and links to the relevant source.”

The skill should choose this tool when visual structure, relationships, code explanations, timelines,
evidence, or fragment-level review materially improve the handoff. It should keep a simple answer in chat,
use a notebook for live computation, and use a bespoke application for persistent multi-user state.

Domain-specific skills can keep their own research and decision process while delegating the finished page
to `agentic-report`. A minimal skill can say:

```markdown
---
name: architecture-handoff
description: Investigate a codebase and return a reviewable architecture page.
---

After the investigation:

1. Write verified findings, evidence, diagrams, and decisions as declarative Markdown.
2. Build one HTML artifact with the installed agentic-report command and resolve any diagnostics.
3. Open the artifact for the user through `file://`.
4. Report the source path, artifact path, warnings, and unresolved facts. Use `validate` or `inspect` only
   when a separate diagnostic or source-inventory result is useful.
```

Your skill owns when the handoff is useful and what the content means. The utility owns the validated source
contract, accessible layout, interaction runtime, and portable output. Do not ask the agent to write a
parallel React page, custom CSS, or browser script.

A Node host can build the original page source through the public ESM API and supply author-overridable
page-control defaults. See [Build from ESM](../product/source-contract.md#build-from-esm) for the typed
options and precedence.

## Use reviewed source instead of the npm package

When the user does not trust the published package, do not silently fall back to `npx`. Clone the requested
release tag, let the user inspect the repository, and run the locally compiled CLI. Set `tag` to that tag
including the leading `v`.

```sh
git clone --branch "$tag" --depth 1 https://github.com/witqq/agentic-report.git
cd agentic-report
git rev-parse HEAD
git tag --points-at HEAD

# Pause for source, package.json, pnpm-lock.yaml, and lifecycle-script review.
pnpm install --frozen-lockfile
pnpm verify
pnpm build

node dist/node/cli.js init ../my-page --starter document --json
node dist/node/cli.js build ../my-page --output ../my-page.html --json
```

State the trust boundary precisely: this avoids installing or executing the `agentic-report` package from
npm, but `pnpm install` still downloads the dependencies pinned in `pnpm-lock.yaml`. They are not vendored.
Do not claim a registry-free or fully audited installation. Keep the tag pinned, report the checked commit,
and use an isolated environment when the user's threat model calls for one.

## Discover staging and examples

Try `node scripts/craft.mjs drawing` in the skill folder to choose between a stable object with a changing value and a drawing of your own. The directed scenes guide shows how to place a label near its destination.

Read the [knowledge map](../../skills/agentic-report/references/knowledge.md), [directing](../../skills/agentic-report/references/directing.md) and [combinations](../../skills/agentic-report/references/combinations.md) to choose development and staging for the actual material and viewer. The [complete atlas](../../skills/agentic-report/references/atlas.md) connects the directive vocabulary to native examples and reference extensions. From a compiled checkout or installed package, `node skills/agentic-report/scripts/build-atlas.mjs --out ./report-atlas` builds their interactive gallery. Open `report-atlas/index.html`. Each regular example and companion has a Source link. Keep the folder together for links to other examples and their Markdown. A single-page build does not prepare those neighbours.

## Show a change in context

Use a [composition](../../skills/agentic-report/references/directed-scenes.md) to follow a value between named owners. In `examples --json`, find `policy.md` under `companions`. Pass its entry to `inspect` with `--composition boundary --at b2+1` to see which condition sets the price. Build the page to try previous and next steps.

Use `agentic-report/geometry` to route SVG connections and place measured labels in your own drawing. A declared effect gets the same functions on `ctx.geometry`.

For a rule whose result changes with one input, try the [interactive comparison](../../extensions/compare-cases/README.md). Keep a baseline visible and put the printable answer in the Markdown body.

To change the input or rule at the same step, try [Linked views](../../extensions/linked-views/index.html).
Follow the selected participant through the reply. The [extension source](../../extensions/linked-views/README.md)
shows how to adapt the model and use it for recording.

A sandboxed model can opt into `sample` to acknowledge a requested time and expose the bounds of a named `data-island-target`. Keep the static explanation. Reported geometry cannot establish text readability.

To help readers locate a control, put the screen beside its detail. Two labelled crops can be clearer when the task is to compare text in known locations.

For a recording, [choose where it belongs](../../skills/agentic-report/references/compose.md#show-a-recording). Use `video` with `src` for a file or `from` for the whole local web package. Keep the player label in `caption`, timed text in `captions` and navigation in `chapters`.

## Compare a change in timing

For two stills use `compare`. For two cuts of a sequence use `strip`. Find the
[comparison](../../examples/directed-first-edit/review.md) in `companions` from
`agentic-report examples --id directed-first-edit`. Build that entry to try the controls.
The page uses the same diagram as the [filming script](../../examples/directed-first-edit/film.md).

```markdown
::strip{id="edit" title="The first edit" src="samples.json" compare="prior.json"}
```

Keep each JSON file from Screencast `frames --strip` together with its sibling PNG directory,
such as `prior-frames`. Set `review: true` and select the second sample on the current side.
Choose `first-edit.shape` and comment. The two sampled times for `copy` differ because the opening
line changed. Keep the event and object names across edits. With estimated timing, use the samples
alone. For a matching full recording with exact film timing, see the
[strip options](../../skills/agentic-report/references/catalog.md#strip).

## Reuse a passage in a talk and a reference page

Find `reader.md` under `companions` in `agentic-report examples --id presentation`.
The [talk](../../examples/presentation/reader.md) and [source note](../../examples/presentation/reader-note.md)
show how to include just the named passage. Keep the note under the entry directory. Give the slide
and detail section distinct IDs so a discussion can follow each appearance independently.

Open the result at `#train`, step to the answer and return from the details with `#train/1`.
Insert a slide before it, edit the note once and use `inspect --since ./first` with the previous
edition to find both changes. For directory builds, choose a fresh output path and pass the
previous directory to `--since` to reuse matching assets. Review the changed views on a phone and a
wide display. Keep the comparison out of any audience copy that should withhold answers.

## Compose the artifact

Edit only the declarative source created by the first route: Markdown, YAML frontmatter or the optional
YAML/JSON manifest, confined Markdown partials, and local assets. Authors do not need React, JSX, browser
JavaScript, CSS, or a frontend project.

Keep the default `neutral` theme, pick another built-in theme, or write your own theme as data that
extends one of them; the built-in themes with their intent, the page layouts, and the section recipes are
listed in the generated [authoring catalog](../../skills/agentic-report/references/catalog.md). Start a
section with the `recipe` whose reader job fits, then override only the detailed roles you need. Compose distinctive sections through package-owned roles rather than custom layout code. `composition`
offers `flow`, `stage`, `split`, `mosaic`, `story`, and `stack`; pair it as needed with closed viewport,
density, typography, media treatment, image and video fit/aspect/focal point, and surface attributes. On narrow
screens, multi-column and layered arrangements return to source order and galleries keep their own scroll.
A gallery's localized focus and arrow-key scroll route appears only while its rail actually overflows; do
not add a parallel authored control. Every section contains its floats and local layer order. Split and stage
arrange only the opening, the blocks right after the title that read well in half the track, with at most
one picture: split sets it beside the title, a stage sets its lead, paragraphs, and actions beside its
opening picture, and a gallery stage keeps its title beside the rail. Every later block spans the whole
section track, so put the short opening first. Do not pair
mosaic/stack composition with layers/gallery media: those roles would own the same card layout, so the
compiler rejects the four combinations before rendering.

A card with one destination may declare `href`; it becomes one safe keyboard target with a persistent link
icon. Do not put another Markdown link inside it.

```markdown
::::section{title="A visual argument" composition="stage" viewport="full" section-density="immersive" type="display" media="natural" media-fit="cover" media-aspect="cinematic" focal="right" surface="tint" transition="stagger" scene="progress" choreography="cascade"}
The content remains ordinary Markdown and semantic directives.
::::
```

Use `media="natural"` for rectangular media. Fit, aspect and focal point remain independent. See the
[section attributes](../product/source-contract.md#semantic-primitives) for the complete contract.

Use the installed `layout-mixed` example for the complete grammar, the landing starter for a smaller
copyable narrative, `terminal-portfolio` for console-led composition, `cinematic-story` for image-first
scroll storytelling, `executive-brief` for a Daylight decision narrative, and `motion-showcase` for a complete
combination of depth, scrolling media, gallery, cascade and reduced motion. `capability-tour` shows every
technique working on one page with the Markdown of each under its result. Use
`schema --scope directives` for the exact closed domains and defaults.

Motion remains declarative: a section takes closed `transition`, `scene`, `interaction`, and `choreography`
roles, and a flow diagram accepts `draw="scroll"`. Each role defaults to `none`
unless a recipe supplies it. Reduced motion reveals all steps by default. Set `reduced="step"` on
one `appear` to preserve manual steps throughout that slide. Coarse pointers receive no pointer
effects. The frontmatter `motion: none | restrained | expressive` sets the page's motion level, and
the build refuses a technique above it; `layout: screens` moves one screen per gesture and
`progress: nodes` draws the chapters as a row of nodes. The values, and the pairs that fail because two
roles would move the same thing, are in
the [source contract](../product/source-contract.md#semantic-primitives). An `actions` group accepts `placement="auto|edge|inline|bottom"`; bottom stays at its
authored position in normal flow. Only a primary action may use `effect="magnetic"`. The package owns the
bounded timing, movement, responsive placement, and icons.

Recipes already supply coordinated motion; the source contract says which recipe moves and how. For a
pointer-depth hero, use `recipe="hero" scene="none" interaction="depth"` and a local image. For a scrolling
gallery, use `recipe="rail" scene="progress"` and image cards. Open the
[Motion showcase](../../examples/motion-showcase/index.html) or its
[source](../../examples/motion-showcase/report.md) to reuse the full composition. Reveal activation does not
depend on total section height, so long content remains readable.

Use descriptive authored action labels and let package controls add icons. Modal/popover triggers and toggle
labels stay visible on phones; groups wrap without forced full-width buttons. The package separates reading
measure from large-screen composition, so authors need neither width repairs nor custom icon markup.

Section tone owns its background/foreground relationship; decorative surfaces stay behind content, and
nested package cards and visualizations retain their own readable surface text.

The packaged starters already include maintained English and Russian entries. For another bilingual source,
set the primary entry to `language: en` or `language: ru` and declare the other confined Markdown path with
`localizations.en` or `localizations.ru`. Translate prose, partials, authored labels, and visible asset text
explicitly; keep layout/output policy only in the primary. The generated artifact selects the first matching
system language, falls back to the primary, and shows its native language selector only when both variants
exist. Switching also isolates review threads and response drafts by locale.

Generated reports include a bottom **Made with Agentic Report** link by default. Keep that default unless
the user asks for an unbranded artifact; in that case set `attribution: false` in frontmatter or the
manifest. This removes only the package footer and does not alter author-owned prose or links.

Every command already defaults to agent output: run commands emit NDJSON and reference commands emit one
compact JSON line; `--json` names that default, while `--human` selects prose or indented JSON. One refused
directive pass reports its earliest authored violation plus the remaining independent violations in
`related`, including errors from other language variants. Correct shared data once. When a diagnostic carries an exact `fix`, run
`npx --yes agentic-report fix ./my-page`; this applies compiler-computed source repairs, and it
leaves all other bytes unchanged. `getSourceContract()` exposes all registered commands and the declared directive rule
dependencies as `commands` and `authoredRules`.

`init` requires an absent destination below an existing directory. A symbolic-link parent such as macOS
`/tmp` is accepted and the result reports the resolved `projectPath`; an existing destination is always
refused. For glossary inflections, declare only the spellings you intend with
`forms="spelling, other-spelling"`; the validator recognizes those exact forms and performs no morphology.

Add top-level `::contents` when the handoff needs a route map inside the article. The compiler uses exact
final section headings and anchors; do not duplicate them in an authored Markdown list. Optional short
`section.nav` labels continue to serve sidebar/mobile navigation only.

Inside a section, use one first `:::lead` paragraph for the main thesis without turning it into a callout.
An appendix glossary definition may sit directly beside the section explanation; the compiler moves it into
the single appendix and preserves the same full-definition link. Do not nest appendix definitions in lists,
quotes, the lead, or unrelated components.

When the page will be served at a known address, build it with `--format directory --url <address>` or
declare `url` in the primary entry. The head then carries a canonical link, OpenGraph and a Twitter card;
an optional local `image` becomes an absolute `og:image` in that directory build. Directory output keeps
the HTML under the 2,097,152 bytes search crawlers read, and a larger public page reports
`PUBLIC_PAGE_OVER_CRAWLER_LIMIT`. After the pages of one origin are published, run
`agentic-report sitemap <published-directory>` to write `sitemap.xml` and `robots.txt` from their
canonical URLs.

When the artifact leaves the source workstation, add `--share`. The compiler derives path-free non-link
filename/line text from each validated source helper and uses `source:line` for unsafe terminals;
compiler-owned local paths and authored directory/free-form labels are omitted, and the JSON result reports
`neutralizedSourceLinks`. The default build keeps every authored label and working editor link.

Open the generated page and select the exact text the human wants to discuss. Choose **Create note** and use
the anchored popover to add the first message, reply, edit, resolve, or reopen without entering a separate
mode; a selection can cross inline markup or adjacent report targets. Saved open and resolved ranges stay
visibly distinct, and their **View thread** action reopens the same popover. **Review** opens only an overlay
list with prior evidence, import, and one **Export review.json** action; it never divides or shifts the page.
How the thread surface is placed on desktop and mobile, and how its markers and topbar icons behave, is in
the [Review Workspace reader interface](../product/source-contract.md#review-workspace-reader-interface).
Select text to start a thread. Whole-block discussions are available in the list. After
the reader downloads `review.json`, map it back to the authored files with:

```sh
npx --yes agentic-report review review.json ./my-page --json
```

One report may contain at most 5,000 reviewable targets and 750,000 serialized target-manifest bytes. Split
an unusually large handoff when either bound is reached.

Use the separate `response`/`question` directives when the reader must return structured triage, choices,
priority order, scores, text, or per-item comments. The generated page keeps answers in the current tab and
offers both **Copy response** and **Download response.json**; a rejected import preserves existing answers.
The installed example catalog includes the complete bilingual `response-workspace` source. Its public
[English entry](../../examples/response-workspace/report.md) and
[Russian entry](../../examples/response-workspace/report.ru.md) use the same declarative contract.

Write an ordinary colon directly—a digit-initial name and a colon written against the preceding word remain
literal text in Markdown, so `21:01`, `1:30:05`, `3:1`, `1:10:100`, `localhost:9000`, `arXiv:2508.05775` and
`ключ:значение` need no backslash, and neither do frontmatter titles. The digit feature does not depend on
what precedes the colon, so `Пункт :2 списка.` is text as well. Only the inline form without attributes or
children is restored: a colon carrying attributes or children, such as `слово:name{key="1"}`, remains a
directive, and so do block-level forms such as `::2` and an unknown **alphabetic** name standing alone after
a space. Those continue as directives and fail with a source diagnostic when the name is unregistered; write
`\:` when such prose is not a directive.

Use `:::copyable` for prose handoffs. It remains ordinary wrapped Markdown and copies visible text only;
do not use a `text` code fence just to get a Copy button.

Review version 3 stores ordered user/agent messages, resolved state and optional text or media
addresses for a single-language page. A multilingual page exports version 4 with the active `report.locale`, and the
CLI routes it to that localized Markdown graph before binding targets. Each text anchor records its quote and
bounded start/end target plus Unicode code-point offsets. Import requires the format this page exports.
A multilingual page requires the active locale. Import an older revision into an empty workspace.
The sidecar is local to the reader. For a media note, compare the original segment's `media`
with `currentMedia` on the corresponding resolved segment. If the binding is missing or ambiguous,
inspect the edit before replying. Avoid guessing from the old timestamp.
Decision/checklist directives remain document content.

For a repeat review, pass the prior local artifact with `build --review review.json`. Never copy a prior page
thread into changed content; inspect bindings, continue the current discussion, and export the next revision.
The sidecar keeps immutable historical revision segments and one editable current segment per thread, so the
complete conversation remains in one file without rewriting old target identities.

For repeatable builds use `npm install --save-exact agentic-report` in your project and run its local CLI.
The quickstart uses the registry's current `latest` release.

## Choose a page category

Each of the five categories — `document` (the default), `landing`, `dashboard`, `answer`, and
`presentation` — has a starter of the same name that you can edit directly. Add `--brief` only for a blank planning sheet. A category is
a recommendation: any directive works on a page of any category. The subvariants of each category and the
contents of each starter are in the
[agent reference](../AGENT-REFERENCE.md#choose-a-page-category-and-initialize-its-starter).

`npx --yes agentic-report@latest examples --json` lists installed starters and examples. Find nested pages
by title and absolute entry path in `companions`.

## Write and check the page

For a lookup, lead with the answer. A lesson can start with a prediction the reader can test.
See [worked revisions in English and Russian](../../skills/agentic-report/references/prose.md).
Use [the question map](../../skills/agentic-report/references/knowledge.md) to choose between a diagram,
a table, a player and other ways to show the evidence.
The [architecture guide](../../skills/agentic-report/references/architecture.md) shows how to follow a call
into the relevant lines of code. Its [alternate address](../../skills/agentic-report/references/architecture-films.md)
serves the same guide.

Open the built page from disk. Try its main action and inspect relevant views. From the package root
you can run any of the following checks separately.

```sh
node skills/agentic-report/scripts/prose-check.mjs ./my-page
node skills/agentic-report/scripts/design-check.mjs ./my-page
pnpm exec playwright install chromium
node dist/node/cli.js snapshot ./my-page --out ./my-page-snapshots
node skills/agentic-report/scripts/handover.mjs ./my-page --artifact ./my-page.html
```

Installing Chromium with pnpm and running the compiled snapshot CLI require a built checkout with development dependencies. For a standalone
installation see [browser setup](../../skills/agentic-report/references/process.md#look-at-the-result).

`node skills/agentic-report/scripts/craft.mjs <topic>` prints the rules that decide a choice — `table`,
`landing-first-screen`, `motion`, a directive name, or a rule id — at the moment the agent makes it.

For a snapshot of a finished page, use its file or full folder instead of the source and add `--from-build <contentHash>` from your own trusted build. Handover checks the file or all directory resources against one reference build. Strict review also detects a switch to another linked export. Add `--code` for visible
syntax colours. Integrations requiring the full review must request `init --brief`, prepare the
[checklist](../../skills/agentic-report/references/process.md#strict-review) and pass `--strict`.
Ordinary delivery needs no extra documents. Neither `build` nor `validate` enforces editorial advice.

## Inspect the contract

For integration details, use the installed package. The skill includes a searchable catalog of syntax examples.

```sh
npx --yes agentic-report@latest schema --scope source
npx --yes agentic-report@latest examples --json
```

Read the [complete agent reference](../AGENT-REFERENCE.md), the [declarative source contract](../product/source-contract.md),
or the [agentic-report skill](../../skills/agentic-report/SKILL.md) when more guidance is needed.

## Boundaries

Ordinary builds read local source and write a static page. Explicit live hosting attaches the existing
Codex conversation by default; its original client retains authentication, security and approvals.
The tool does not deploy, publish, fetch remote source,
or provide simultaneous multi-user editing. Ordinary Markdown excludes remote assets, raw HTML,
executable templates and author JavaScript. Use [declared extensions](../../skills/agentic-report/references/extensions.md)
for custom code and review their trust requirements before building.
