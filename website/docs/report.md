---
title: agentic-report documentation
description: Human and agent documentation for the local declarative interactive-page builder.
language: en
layout: document
theme: calm-paper
scheme: system
progress: page
---

# Build the page, not a frontend project

`agentic-report` turns Markdown, compact metadata, confined partials, and local assets into a polished
interactive HTML page. The default is one self-contained file; directory output keeps the same behavior
with content-addressed assets.

::::section{title="Start here" id="start" nav="Start" width="standard" align="start" tone="soft" transition="reveal"}

:::lead
Write the opening thesis as one emphasized prose paragraph, not as a callout or custom HTML component.
:::

:::actions
::action[Open the quickstart]{href="agent/index.html" kind="primary"}
::action[Read agent Markdown]{href="agent/index.md" kind="secondary"}
::action[Inspect llms.txt]{href="../llms.txt" kind="quiet"}
:::

Use Node.js 24.18.0 or newer. Start with the [agent quickstart](agent/index.html), retrieve the
[direct Markdown version](agent/index.md), or install the [agent skill](../skills/agentic-report/SKILL.md).

```sh
npx --yes agentic-report@latest init ./my-page --starter landing --json
# Edit ./my-page/report.md and its local assets.
npx --yes agentic-report@latest build ./my-page --output ./my-page.html --json
```

Open `my-page.html` through `file://` and try the main action. You can also start with your own Markdown.
`init --brief` adds an optional planning sheet. A normal build validates the source and needs no checklist.
See [the question map](../skills/agentic-report/references/knowledge.md) to choose a visual explanation.

::::

::contents

::::section{title="Discuss a living document locally" id="live-document" nav="Live document"}

The optional `serve` command connects a local document to its existing author Codex session. Select text and choose
**Ask agent** to write beside the passage, or ask a general chat question. Waiting questions show their
order and can be cancelled; the chat panel also holds width and visual settings. Replies stream and valid source revisions appear with change
marks. Human text from that Codex/terminal conversation appears alongside agent replies; correlated
browser questions appear once. Read the [live operating guide](../skills/agentic-report/references/process.md#live-local-document)
for package and source-checkout startup, Codex setup, bounded text history, persistent questions and recovery. This local mode uses the same
declarative source; ordinary builds remain standalone offline artifacts.

::::

::::section{title="Build from source" id="source-install" nav="From source" width="standard" align="start" tone="accent" transition="reveal"}

If you prefer to inspect the implementation instead of executing the published `agentic-report` npm
package, set `tag` to the chosen release tag including the leading `v`. Clone it and run the compiled CLI.

```sh
git clone --branch "$tag" --depth 1 https://github.com/witqq/agentic-report.git
cd agentic-report
git rev-parse HEAD
git tag --points-at HEAD

# Review the source, package.json, pnpm-lock.yaml, and lifecycle scripts first.
pnpm install --frozen-lockfile
pnpm verify
pnpm build

node dist/node/cli.js init ../my-page --starter document --json
node dist/node/cli.js build ../my-page --output ../my-page.html --json
```

This path does not install or execute the `agentic-report` package from npm. It still uses the npm registry
for the exact dependencies pinned by `pnpm-lock.yaml`; dependencies are not vendored. Review the lockfile
and scripts before installation, use an isolated environment if your threat model requires it, and keep the
tag pinned so later commands continue to use the revision you inspected.

::::

::::section{title="Validate, explain, and repair" id="diagnostics" nav="Diagnostics" width="standard" align="start" tone="soft" transition="reveal"}

Find CLI operations with `--help` and block syntax in the
[authoring catalog](../skills/agentic-report/references/catalog.md#commands). Agent
output is the default—NDJSON for run commands and one compact JSON line for reference commands. `--json` explicitly names that default; `--human` selects prose or
indented JSON without dropping diagnostic facts.

One directive pass returns every independent authored violation it found. The first diagnostic carries the
rest in `related`, grouped by language in declaration order and then ordered by source position, while declared dependencies suppress only conclusions that
would rely on an already refused interpretation. Inspect those dependencies without compiling through
`getSourceContract().authoredRules`.

When a diagnostic contains an exact source-range `fix`, run `agentic-report fix ./my-page`. It is the only
compiler repair command and changes only the computed ranges; `validate`, `inspect`, `build`,
and `review` remain read-only. Glossary definitions may declare exact inflections with `forms`; the compiler
does not guess morphology. `init` accepts a symbolic-link parent such as macOS `/tmp`, reports the resolved
destination, and still refuses every existing destination.

::::

:::::section{title="Authoring contract" id="authoring" nav="Authoring" width="wide" align="start" tone="plain" transition="reveal"}

Authors write declarative source rather than application code. Use Markdown for content, frontmatter or a
manifest for page settings, allowlisted semantic directives for components, confined Markdown partials
for composition, and local assets for media and downloads. For source version 2, omit `contractVersion` or set it to `2`.

A video can play from disk with subtitles, chapter buttons and a poster for print. Selecting a chapter brings the player back into view. A single clip with `src` works independently.
Pause at the smallest intended size. If the player controls hide a line, leave more room at the
bottom of the recording or include the text next to it on the page.

### Give a talk and leave the details on the same page

The [reader example](../examples/presentation/reader.md) combines a recording with a two-slide `deck`.
Build the installed `reader.md` listed by `agentic-report examples --id presentation`.
Open `#train` and step forward. The illustration and question sit side by side when space allows.
The author chose `reduced="step"` on the answer to keep that slide interactive without animation.
Print shows every step.

Continue to the second slide and open the handoff. Its answer comes from the same
[Markdown note](../examples/presentation/reader-note.md) as the talk. Follow the return link to
`#train/1` and press the right arrow. A slide name still works after an insertion. A position
such as `#journey/1` always means the first slide in that deck.

### Arrange the rest of the page

A top-level `section` composes a package-owned arrangement from closed attributes: composition, viewport
rhythm, density, typography, media treatment, independent image and video fit/aspect/focal point, and a
decorative surface. Every value is in the [source contract](product/source-contract.md#semantic-primitives).
They work in both output formats without author CSS or JavaScript. Multi-column and layered
arrangements flatten to the authored reading order on narrow screens; gallery overflow stays inside its
rail. A multi-item rail shows compact continuation and receives localized focus and arrow-key scrolling only
while it actually overflows; those scroll-only semantics disappear when a wide owner fits every item. Every
section contains its floats and local layer order. Split and stage arrange only the section's opening,
the blocks right after the title that read well in half the track, with at most one picture: split sets it
beside the title, a stage sets its lead, paragraphs, and actions beside its opening picture under a
full-width title, and a gallery stage keeps its title beside the rail. Every later block spans the whole
section track, and split returns to flow before desktop navigation can make its tracks unreadable. Mosaic/stack
composition cannot pair with layers/gallery media because both roles would own the same card layout; those
four combinations fail before rendering.

A `recipe` is the short path to a coordinated section; explicit detailed attributes override only their own
recipe roles. The default theme is neutral, and a page may extend any built-in theme with a theme of its
own. The recipes, the built-in themes, and the page layouts are listed in the generated
[authoring catalog](../skills/agentic-report/references/catalog.md). A card may
declare one safe `href` to become a single visibly linked keyboard target, but it cannot contain nested links.

Section tone owns its background and foreground relationship. Decorative surfaces remain behind the
authored content, while nested cards and visualizations restore their own readable package surface text.

```markdown
::::section{title="A visual argument" composition="stage" viewport="full" section-density="immersive" type="display" media="natural" media-fit="cover" media-aspect="cinematic" focal="right" surface="tint" transition="stagger" scene="progress" choreography="cascade"}
The content remains ordinary Markdown and semantic directives.
::::
```

Use `media="natural"` for rectangular media. Fit, aspect and focal point remain independent. See the
[section attributes](product/source-contract.md#semantic-primitives) for the complete contract.

Sections also accept closed motion roles — `transition`, `scene`, `interaction`, and `choreography` — whose
values are in the same source-contract table. Without a recipe they default to
`none`; reduced motion leaves content visible and pointer
effects require a fine pointer. Conflicting layout or transform owners fail validation. `actions` accepts
`placement="auto|edge|inline|bottom"`, with bottom kept in normal flow, and only a primary action may use the
bounded `effect="magnetic"`. The package owns timings, movement, responsive placement, and icons.

Recipes include their entrance and scene behavior. For a pointer-depth opening, use
`recipe="hero" scene="none" interaction="depth"` with a local image; for a scrolling image rail, use
`recipe="rail" scene="progress"` with cards. The
[Motion showcase](../examples/motion-showcase/index.html) demonstrates the complete combination and links
to its [Markdown source](../examples/motion-showcase/report.md). The
[Executive brief](../examples/executive-brief/index.html) shows a Daylight decision page with evidence,
timeline and handoff. Long sections reveal when reached even when they are taller than the screen.

Package controls provide icons automatically. Authored modal/popover and toggle labels stay visible on
phones, and action groups wrap without forcing every button across the screen. Large-screen composition
tracks remain separate from the paragraph reading measure; no per-page CSS is needed.

For a bilingual page, the primary entry declares `language: en` or `language: ru` and maps the other
confined Markdown entry under `localizations`. Translate that variant's prose, partials, directive labels,
and visible asset text; the package does not machine-translate. One artifact embeds both variants, selects
the initial language from ordered system preferences, falls back to the primary, and shows the native
language selector only when localization exists. Switching replaces content, metadata, navigation, chrome,
visualizations, and locale-specific review/response state together.

```yaml
language: en
localizations:
  ru: report.ru.md
```

::::cards
:::card{title="Agent reference"}
Commands, JSON output, starters, components, layouts, themes, diagnostics, and output behavior.

[Read the reference](AGENT-REFERENCE.md)
:::
:::card{title="Source contract"}
The authoritative syntax, confinement boundary, output modes, and security model.

[Read the source contract](product/source-contract.md)
:::
:::card{title="Live discovery"}
Integrations can read the installed contract with `getSourceContract()` or request a JSON schema with `schema`.
:::
::::

:::::

::::section{title="Explore a mechanism" id="directed-scenes" nav="Directed scenes"}

To explain a decision, give one input to both branches and put the results next to the condition. A [composition](../skills/agentic-report/references/directed-scenes.md) keeps each object in place. Readers can use the step buttons to return to the exact code or read how the values changed in order. Open [the first edit](../examples/directed-first-edit/index.html), [two color paths](../examples/directed-theme-color/index.html) or [event delivery](../examples/directed-change-event/index.html).

What if the opening line gets longer? Build the [two cuts](../examples/directed-first-edit/review.md)
from the companion entry in `agentic-report examples --id directed-first-edit`. Move the slider by
one step. Report finds the same copy operation at about 1.6 seconds in one cut and 3.4 in the other.
**Open** enlarges a frame. Drag to read the code, then close it to return to the pair.

For the print shop example, find `policy.md` under `companions` in `agentic-report examples --json`. Pass its entry to `inspect` with `--composition boundary --at b2+1` to locate the condition in the source. Open the built page to see how wide the code column is on a phone. To follow links across several examples offline, build the folder described in [the atlas](../skills/agentic-report/references/atlas.md) and start from its index.

In [Linked views](../extensions/linked-views/index.html) a parcel weighs exactly 10 kg. Change the sorting rule and follow the highlighted lines to see which conveyor the router selects. Then try 9 kg and 11 kg. Does the choice of rule still matter?

For measured values, include the unit in the chart label. Leave a gap with `::point{label="11:00" missing="true"}` if no reading exists. A zero is a reading. The expandable data table keeps each value available in print.

::::

::::section{title="Review and return feedback" id="review" nav="Review" width="standard" align="start" tone="accent" transition="reveal"}

Set `review: true` in the frontmatter to ship local Review Workspace annotations; an ordinary page is a plain
document, and a build given a prior sidecar through `--review` enables them automatically. Select an eligible
passage and choose
**Create note**; the anchored popover opens with the exact quote and keeps reply, edit, resolve, and reopen
beside the text. A selection may cross inline markup or adjacent review targets. Saved open/resolved ranges
stay visibly distinct; hover/tap exposes **View thread**, and focusable markers provide the keyboard route.
The topbar **Review** action opens only a non-reflowing overlay list, prior evidence, import, and one export
of every thread. Single-language pages export deterministic version 3; multilingual pages export version 4
with the active `report.locale` and retain separate threads for each locale. Import the format the page
exports. Select text to start a discussion or open a whole-block thread from the list. Desktop uses a
non-modal list overlay; mobile uses a modal sheet. Nothing is uploaded or stored in an account; ordinary
decisions and checklists remain static report content. [Try the complete Review Workspace example](../examples/review-workspace/index.html)
or [read its declarative source](../examples/review-workspace/report.md).
The target manifest is bounded to 5,000 reviewable blocks and 750,000 serialized bytes; unusually large
handoffs must stay under both limits or be split.

The anchored thread surface never moves report content on desktop or mobile; how it is placed, and how its
markers and topbar icons behave, is in the
[Review Workspace reader interface](product/source-contract.md#review-workspace-reader-interface).

An agent resolves the downloaded review against the current source with:

```sh
agentic-report review ./review.json ./my-page --json
```

The result names exact, changed, missing, or ambiguous entry/partial targets without rewriting Markdown.

Use **Comment** next to a standalone Markdown image, an object in a composition, a `::video` player or a frame strip.
On a strip choose the version and event first. You can narrow the note to one object.
The note names the sampled frame, even when playback has advanced between samples.
If an edit removed the event, the discussion remains readable without a link to an unrelated frame.

Use `build --review review.json` for a follow-up artifact. Exact state resumes; stale threads are labelled
prior exact/changed/missing/ambiguous evidence. Continuing a changed fragment appends a current revision
segment to the same exported thread, retaining every prior user/agent message and resolution state.

When the reader must return typed values instead of discussion, use Response Workspace. It supports bucket
triage, per-item and global choices, priority ordering, bounded scores, free text, and sparse item comments.
The page keeps state only in the current tab and exports the same deterministic response through clipboard
and file download. [Open the complete live example](../examples/response-workspace/index.html) or inspect
its [English source](../examples/response-workspace/report.md) and
[Russian source](../examples/response-workspace/report.ru.md).

Use `copyable` when ordinary prose should be pasted elsewhere. It keeps Markdown typography/wrapping and
copies only visible rendered text through the localized package control.

A Markdown table wraps its prose columns in the width of its column, and on a narrow track it turns each
row into a card labelled with the column headers when its columns cannot fit readably. Wrap it in
`:::table{layout="stack"}` to show cards on every narrow track, or `:::table{layout="scroll"}` to keep a
wide numeric grid that scrolls sideways with its first column in view. Inline code wraps only between
the parts of a path or identifier.

::::

::::section{title="Output and operation" id="output" nav="Output" width="standard" align="start" tone="soft" transition="reveal"}

- `single-file` is the default: one portable HTML file with embedded local resources and runtime.
- `directory` writes `index.html` plus content-hashed resources for larger pages.

To check a revision, build a fresh directory with `--since ./first` pointing at the previous
directory. The comparison locates changed passages, and `reusedFiles` reports unchanged resources
copied from the earlier edition. A comparison may reveal answers. Build the audience copy without
`--since`.

A build returns `contentHash` for the whole output. Use `snapshot ./page.html --from-build <contentHash> --out ./shots` with your own trusted hash to inspect exact bytes. For a directory, pass the folder.

- Both formats open through normal `file://` and preserve the same supported interactions.
- On the reference static host, mutable HTML, Markdown, and release metadata revalidate on every use;
  content-hashed directory assets alone receive a one-year immutable cache policy.
- Both formats show a bottom **Made with Agentic Report** link by default. Set root metadata
  `attribution: false` to omit only that package footer.
- Top-level `::contents` keeps an exact compiler-generated section map in the article and on narrow screens;
  short `section.nav` labels remain exclusive to sidebar/mobile navigation.
- A section may start with one bounded `:::lead` paragraph. Appendix glossary definitions may be direct
  section children and compile into the existing ordered appendix without leaving an in-flow placeholder.
- A page served on the web declares its address as `url` (or `build --url`). The head gains a canonical
  link, OpenGraph with locale alternates and a Twitter card; an optional `image` becomes an absolute
  `og:image` in directory output. Build public pages as `directory` to keep the HTML under the
  2,097,152 bytes search crawlers read; a larger public page reports `PUBLIC_PAGE_OVER_CRAWLER_LIMIT`.
- `sitemap <directory>` indexes a published tree of such pages: it writes `sitemap.xml` from their canonical
  URLs and a `robots.txt` naming it, and refuses without writing when a URL does not match the page's place
  in the tree or either file already exists.
- `build --share` derives path-free non-link filename/line text from each validated source helper, falls back
  to `source:line` for unsafe terminals, omits workstation paths and authored directory/free-form labels, and
  reports the exact count without editing Markdown.
- The compiler neither hosts nor deploys the result and never fetches remote source.

The public [landing](../index.html) links to independently built bilingual starters, complete visual,
interactive, and data catalogs, [Terminal portfolio](../examples/terminal-portfolio/index.html),
[Cinematic story](../examples/cinematic-story/index.html),
[Executive brief](../examples/executive-brief/index.html),
[Motion showcase](../examples/motion-showcase/index.html), decision showcases, and Review/Response
workspaces. Every page uses the same declarative contract on its own layout and exposes its English and
Russian Markdown sources from the landing.

::::

::::section{title="Release identity" id="release" nav="Release" width="standard" align="start" tone="contrast"}

[`release.json`](../release.json) records the package version, source revision, and hashes for the exact
staged files. The hosted site is accepted only after ordinary trusted HTTPS, real route/MIME checks, and
a real 404 prove that a static host is not serving a catch-all shell. Acceptance also verifies revalidation
for mutable routes and immutable caching only for filenames carrying the compiler's content hash.

:::actions
::action[Inspect release metadata]{href="../release.json" kind="secondary"}
::action[Open source repository]{href="https://github.com/witqq/agentic-report" kind="quiet"}
:::

::::
