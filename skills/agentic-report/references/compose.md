# Compose the page

Write the shortest source that lets the reader do the job. A heading and a paragraph are enough for a direct answer. Add structure when the reader must compare, trace, choose or act. Use [the vocabulary](vocabulary-use.md) to choose a technique and [the generated catalogue](catalog.md) to look up exact fields, allowed values, limits and commands.

Use the `recipe` attribute on `section` when the layout clarifies its job. For example, `:::section{recipe="demo" title="Result"}` can bring the working result into view. A simple heading suffices for a paragraph.

## Work within the product boundary

- Author Markdown, YAML frontmatter or the optional manifest, supported directives, confined Markdown
  partials, and local assets. Do not put JSX, raw HTML, CSS or remote fetches into the page source. When the
  vocabulary lacks what the page needs, declare it in `extensions`: a composite block from a Markdown
  template, a build-time provider, an effect, or a sandboxed island — each is checked like the built-in
  ones (`agentic-report effect-check` for effects). When to extend, which level to take, the rules and the
  reference extensions to copy from are in [`extensions.md`](extensions.md).
- For a plain page use a literal `# Heading` and paragraphs. No metadata is required. If the heading contains a data placeholder, set an explicit static title for the browser tab and toolbar. Metadata also lets you supply a description.

  ```yaml
  ---
  title: Bookstore checkout architecture
  description: How an order becomes a paid, shipped parcel.
  ---
  ```

  `layout` is `document` (default), `dashboard`, `landing`, `mixed`, `slides`, or `screens` (one screen per
  gesture). `motion` sets the movement level — `none`, `restrained`, or `expressive` (default); the build
  refuses a technique above it. A frontmatter value
  outside its domain fails with `INVALID_MANIFEST`, and the diagnostic lists the allowed values in
  `details.issues`. Omit `contractVersion` or set it to `2` in each entry. When updating a source that
  declares `1`, replace `media="mask"` with `media="natural"` and `reveal="true"` with `transition="reveal"`.
  Keep an existing explicit transition and remove the boolean flag. Remove `reveal="false"`.
  In a flow diagram rename `direction` to `layout` without changing the value.

- When the handoff needs English and Russian, keep one language in the primary entry and declare the other
  confined Markdown file with `localizations.en` or `localizations.ru`. Translate authored prose, partials,
  directive labels, and visible asset text explicitly. Keep layout, theme, scheme, attribution, and
  output metadata in the primary entry. The page chooses the initial variant from system language
  preferences and shows a language selector only when both variants exist.
- Write an ordinary colon normally in prose and frontmatter: a colon that opens a digit-initial name and a
  colon written against the preceding word are literal text, so `21:01`, `1:30:05`, `3:1`,
  `localhost:9000`, `arXiv:2508.05775`, and `ключ:значение` need no escape. A colon that carries attributes
  or children, a block-level form such as `::2`, and an unknown alphabetic name standing alone after a
  space stay directives and fail on an unregistered name; write `\:` when such prose is not a directive.
- A code block that shows directives inside a directive needs a longer outer colon fence than any fence
  line inside it: a `::::` line in a fenced example closes a four-colon container around it.
- Close each container with the same number of colons it opened with, and give an outer container more
  colons than any container inside it. A leftover fence line (`:::::` after its container already closed)
  fails the build with `UNBALANCED_DIRECTIVE_FENCE` at its line instead of showing colons on the page.
- Introduce a registered glossary term with `:term[...]{key="..."}` at its first occurrence in each
  `section`; later occurrences in the same section stay ordinary prose. Declare inflected spellings with
  `forms="…, …"` on the definition.
- Run `agentic-report fix <source>` to apply the replacements the product computed exactly; it is the only
  command that writes to your Markdown. Violations it reports as remaining need your decision.
- Read the diagnostic and its `related` list together. When several languages fail, group the locations by data path. Fix a shared value once and revisit the affected wording in every language. A rejected plot can still have a correctly placed source line.
- Use `copyable` for prose the reader should paste elsewhere; do not disguise language as a code fence.

Build and delivery flags (`--share`, `--url`, `sitemap`, attribution) are in
[`process.md`](process.md#deliver-the-page).

## Structure the chapters

Give every `section` an `id` and a short `nav` label: the label is what the reader navigates by. Inside a
chapter, put the summary and the picture first and the detail after; a reader who stops at the first
screen of a chapter should still leave with its conclusion. Keep chapters comparable in weight.

Use top-level `::contents` when the reader needs the route inside the article; the compiler writes it from
the final section titles, so never author a parallel list. On a landing page, put it after the first
screen, never above the title (`DR-NAV-ABOVE-TITLE`): landing navigation already lives in the top bar menu.

## Point the call to action where the reader acts

An `action` links a page anchor, a relative page, a web address, `mailto:`, `tel:` (a phone number) or
`sms:` (a number with an optional `?body=`); an ordinary Markdown link takes the same targets. A link that
leads nowhere fails the build: an empty target (`EMPTY_LINK_TARGET`), an anchor no element on the page
carries (`MISSING_ANCHOR_TARGET`), or a phone number that is not one (`INVALID_LINK_TARGET`). An `action`
takes `kind` `primary` (the default), `secondary` or `quiet`.

## Build a diagram that stays readable

Describe the graph; laying it out is the package's job. A flow goes by layers along the flow: backward
connections are drawn and described apart, nodes inside a layer are ordered to cross less, and each label
sits on its own connection. The reader switches between three views built at compile time: top to bottom
(`down`), left to right (`right`), and right angles (`orthogonal`). `layout` names the view shown first and
printed; the default `auto` picks the one with the fewest crossings that fits the page best.

| The picture answers                             | Use                                                       |
| ----------------------------------------------- | --------------------------------------------------------- |
| who creates, calls, or feeds whom, with no time | `type="flow"` (default)                                   |
| what happens in which order between 2–6 parties | `type="sequence"`                                         |
| subsystems with many connections between them   | a flow with `group`; `layout="orthogonal"` if you pin one |
| a short pipeline, five nodes or fewer           | a flow; `layout="right"` reads like a sentence            |
| a tall chain of steps                           | a flow; `layout="down"`                                   |

```markdown
:::diagram{title="How a frame is shown" description="The driver ticks the player, the player writes values, and the accessor hands the renderer one matrix per target."}
::group{id="engine" label="Engine"}
::node{id="driver" label="Driver" detail="requestAnimationFrame" group="engine"}
::node{id="player" label="Player" group="engine"}
::node{id="accessor" label="Canvas accessor" kind="accent"}
::node{id="renderer" label="Renderer"}
::edge{from="driver" to="player" label="tick(time)"}
::edge{from="player" to="accessor" label="write(target, path, value)" kind="data"}
::edge{from="accessor" to="renderer" label="applyTransform: one matrix per frame"}
::legend{title="How to read"}
::legend-item{edge="call" label="calls a method"}
::legend-item{edge="data" label="passes values"}
::legend-item{node="accent" label="new in this change"}
:::
```

- **Name a node by what it is, and put the rest in `detail`.**
- **Say what each connection is with `kind`:** `call` (default), `data`, `event`, `dependency`. As soon as
  a diagram mixes two kinds, a legend of the kinds present appears.
- **Name things in your own words** with `legend` and `legend-item`; `legend-item{node="…"}` is the only way
  a node `kind` gets a meaning; `hidden="true"` hides a kind; `auto="false"` keeps only your items. A timeline
  takes `legend-item{event="accent|success|warning" label="…"}` the same way. A marked node or event without
  a legend item is reported (`LEGEND_ENTRY_MISSING`): a colour alone tells the reader nothing.
- **Write the whole call in a connection label;** labels wrap and are never cut.
- **Group only what forms a subsystem;** up to five groups.
- **Show a step that repeats** with an edge whose `from` equals its `to`: a loop on the corner of a flow
  node, or a step inside one participant of a `sequence`.
- **Give a connection an `id`** when a `beat{focus}` should light it on its own: a focus lists node and
  connection ids together, and a connection also lights when both its nodes are lit. The id differs from
  every node id.
- **Leave `node{row}`, `edge{route}` and `diagram{spacing}` alone** unless the picture needs them; they are
  flow-only.
- **Keep a sequence to five participants or fewer,** and split a flow a reader must decode into two.

Every diagram is also written out in words under the picture in a disclosure, open from the start on a phone.
Do not restate it in prose next to it; explain what it means.

**What the reader gets on a phone.** A diagram shrinks to the column only while its smallest text stays at
11 px; below that it changes form. A `sequence` becomes a numbered list of steps «from → to: message» with
its participants above; a flow shows a narrow top-down view with wrapped labels; a `zoom` that would end
with unreadable inner labels, or start with unreadable connection labels, stands as its two figures, one
under the other. A chart shows its narrow drawing whenever its own column is too narrow for the wide one,
beside the docked contents too. Every diagram, chart and table wider than the column has an **Open**
control: the full drawing full screen, moved by dragging and zoomed by pinching, on desktop too. So write
for the list as well as the picture: short participant names and message labels that read as a sentence
(«Gateway → Auth: check the session token»). A flow with five or more sources side by side cannot narrow and
scrolls on a phone: split it or give it fewer parallel nodes per layer.

### Draw a process

A run, a review cycle or a pipeline with rework is a flow whose nodes carry a `status` and whose returns
carry a `count`:

```markdown
:::diagram{title="Review run" description="The change was sent back twice and is in review again." layout="right"}
::node{id="plan" label="Plan" status="done"}
::node{id="build" label="Build" status="done"}
::node{id="review" label="Review" status="review"}
::node{id="ship" label="Ship" status="pending"}
::edge{from="plan" to="build"}
::edge{from="build" to="review"}
::edge{from="review" to="build" label="changes" count="2"}
::edge{from="review" to="review" label="re-run" count="3"}
::edge{from="review" to="ship"}
:::
```

- **`status`** is `done`, `review`, `returned` or `pending`. Unlike `kind`, a status means something by
  itself: the node takes the theme's status colour and a glyph on its frame that reads without colour, and
  the legend names each status present in package words. Rename one with `legend-item{status="…" label="…"}`.
- **`count="N"`** writes «×N» after the connection label: how many times a return or a retry happened.
- **A process that lives in data** comes from the page's JSON at build time: repeat nodes and returns with
  `:::each` inside the diagram, for example `::node{id="{{s.id}}" label="{{s.label}}" status="{{s.status}}"}`
  over `run.steps`. Pin what the picture must show with `::expect`.
- **In a line of text or on a card**, use the mini process: the steps separated by `>`, the step the work
  stands at, and the returns as arcs.

```markdown
The change is at :process[Plan > Build > Review > Ship]{current="Review" returns="Review>Build×2"} after two rounds.
```

Steps before `current` are done, after it not started; without `current` every step is done. A return is
`step>earlier step×N`; `Review>Review×3` repeats one step. The dots are a sign, not a diagram: the step
names are said to assistive technology, and a reader who needs the names gets a `diagram`.

- **A pulse along a route** shows which way work travels: `pulse="plan,build,review"` names nodes joined in
  that order by connections. Pulses run three times when the diagram comes into view; the route is marked in
  the accent colour, which is also its still and printed form.

### Open a node

When one node is a system of its own, write its inside as a `zoom` in the diagram. The page pins the
diagram and flies the camera into that node while the reader scrolls; the nested flow grows readable in its
place. Without motion and in print the whole diagram and the inside stand side by side.

```markdown
::::diagram{title="Service" description="A request reaches the API, and the API is a small flow of its own."}
::node{id="client" label="Client"}
::node{id="api" label="API"}
::node{id="store" label="Store"}
::edge{from="client" to="api"}
::edge{from="api" to="store"}
:::zoom{node="api" title="Inside the API"}
::node{id="router" label="Router"}
::node{id="handler" label="Handler"}
::edge{from="router" to="handler"}
:::
::::
```

One zoom per flow diagram, with no `draw="scroll"`: the zoom is the diagram's scroll scene. The zoomed
diagram shows its default view only, without the view switcher. Keep the inside to a handful of nodes: the
camera fits it into the node's box, and a wide inside ends small — where its labels would stay under 11 px
(a phone, usually) the page shows the two figures instead of the flight.

## Build a page from data

When the page's numbers come from an export — a run, a dashboard snapshot, a benchmark — put the export
next to the page as JSON and let the build write the figures, instead of copying them by hand
(`DR-DATA-SLICE`, `DR-HEADING-COUNT`). List the files in `data`; each is addressed by its name without
`.json`:

```markdown
---
title: Nightly review run
data:
  - data/run.json
---

# Nightly review run {{run.id}}

::expect{data="run.stages" count="5"}
::expect{data="run.status" equals="done"}

Run {{run.id}} took :plural[{{run.returns}}]{forms="return|returns"}; the export was taken
:time[{{run.exportedAt}}]{zone="Europe/Moscow"}.

:::each{in="run.stages" as="stage"}

| Stage              |           Items |           Minutes |
| ------------------ | --------------: | ----------------: |
| {{stage.title.en}} | {{stage.items}} | {{stage.minutes}} |

:::

::source-line[Moira export of run {{run.id}}, {{run.records}} records]{date="{{run.exportedAt}}" zone="Europe/Moscow"}
```

For one series over a declared JSON array, use `plot` in place of a nested `chart`, `series`, `each` and `point` loop. Labels and values are field paths in a row. In this example the input is `data/run.json` from the run report.

```text
::plot{title="Time" description="Minutes per stage" data="run.stages" label="title.en" value="minutes" type="bar" unit="min" x-label="Stage"}
```

A `plot` takes one to twelve rows. Keep missing and zero distinct. If a number is missing, correct the source or use explicit `point` entries with `missing="true"` for a gap in a bar or line chart. When a sentence relies on a data condition, bind its number or use an explicit `expect` for that condition. Check the relationship too. For example, if review took 58 minutes and compilation took 41, a correct chart can sit beside an incorrect claim that compilation took longest. Compare the same rows and units again after an update.

- `{{run.stages.0.id}}` — dots walk keys and list positions — works in text, code, link targets and
  quoted directive attributes (`title="{{stage.title.en}}"`). The value is inserted as plain text: markup
  inside the data stays literal and cannot open a directive or add HTML.
- `:::each{in as}` repeats its body per item. A body that is one list or one table repeats its items or
  rows inside it, so numbering and the table stay whole. Leave a blank line between the table and the closing
  `:::`: a Markdown formatter that does not know directives otherwise takes the fence for a table row. `each` also stands between a container and its
  children — `cards` and `card`, `series` and `point` — so cards and chart points can come from the data
  (nest the fences: the outer container takes more colons).
- `::expect` is a control value that fails the build at its line when the data change under the page:
  `count` for «should be 7 blocks», `min="1"` for «not empty», `max`, `equals`. Use it when changing the data could invalidate an authored claim.
- There is no expression language. A derived figure — a streak, «k of N», a percentage — goes into the JSON
  already computed (the script that exports it computes it), or comes from a provider extension
  ([`extensions.md`](extensions.md)). Label it as derived on the page (`DR-DATA-SLICE`).
- For a bilingual page keep language-neutral values in the data and text per language as
  `{"en": "…", "ru": "…"}`, read as `{{stage.title.en}}` and `{{stage.title.ru}}`.

`agentic-report examples` lists `run-report`, a complete bilingual page built this way.

### Write numbers and dates in the page language

`:plural[{{n}}]{forms="file|files"}` writes the number with the noun form it needs — two forms
(`one|other`) on an English page, three (`one|few|many`: `файл|файла|файлов`) on a Russian one — joined by a
no-break space. `:time[2026-09-25T01:17]{zone="Europe/Moscow"}` writes a date or a moment in the page
language; a time needs `zone`, is read in that zone unless it carries its own offset, and is shown with the
short zone label of the page language: an abbreviation where the language has one for that zone
(`EDT` for `America/New_York` in English), otherwise the offset (`GMT+3` for `Europe/Moscow`). `show` picks `date`, `time` or `datetime`; `auto` shows what the value has. Both are settled
when the page builds, so the reader copies final text and every reader sees the same zone.

### Say where the data came from

Write `::source-line[…]` directly under every table, chart, cards block, picture or clip whose content
comes from somewhere: which run or system, how many records, and `date` (with `zone` for a time). It is the
source line of `DR-DATA-SLICE` and the provenance caption of a screenshot or a recording («Screen recording
of run 96»). The build refuses one with nothing above it.

### Show a message or a notification

`message` mocks one message — `from`, `time`, `status`, `side="out"` for the reader's own turn — and
`conversation` holds several in order, with a `title`:

```markdown
::::conversation{title="Moira notifications" illustrative="true"}
:::message{from="Moira" time="01:17" status="delivered"}
Run 96 finished: **0 findings**, 9 of 10 items accepted.
:::
:::message{from="You" time="01:19" side="out"}
Send me the page.
:::
::::
```

A mock with invented names, times or numbers takes `illustrative="true"`: the page marks it
«Illustrative», and the reader does not take it for a record (`DR-DATA-SLICE`). Use a real screenshot with a
`source-line` when the real message exists.

## Show a recording

Give video a job on the page. A genre does not decide placement. An interview can open a portrait, support one claim or be the whole reason to visit. A silent story can span sections, run as a background or reward a deliberate click. Leave room for other forms.

| What the reader came for                               | Where motion helps                                                                                                                                                                     | When to leave it out                                                                                                   |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Decide whether to try something on a landing page      | Show the change beside the promise or a quiet loop below the headline. Leave the action available immediately.                                                                         | A finished photograph conveys the entire result, or the loop competes with the button.                                 |
| Read a story, watch a performance or hear an interview | Put a manual player by the invitation. For a story through several sections, place each existing excerpt where it changes the reader’s question. Give every section a readable bridge. | The same long file would load repeatedly. Offer one player with chapters and use stills or text in the other sections. |
| Check a claim in a report or investigation             | Put the relevant passage of a recording next to the claim, with its source and what the passage establishes.                                                                           | Exact numbers need a table. A diagram keeps relationships visible together. A quote alone may answer the question.     |
| Inspect a change in a guide or code review             | A recording can establish a transient symptom. Keep the condition and the fix in selectable code.                                                                                      | A screenshot locates a control. An interactive composition lets readers follow a value at their own pace.              |
| Use a dashboard, complete a form or follow slides      | Offer optional help beside a difficult choice or a manual clip on the relevant slide.                                                                                                  | People repeatedly scan values, must hear the speaker or need to keep their place. Avoid automatic playback here.       |

For a musical loop where the sound matters, choose manual playback so the listener can start it with sound. The page’s automatic loops are muted. A background carries atmosphere and can lose its edges to cropping. Never leave instructions or the only evidence there. Include a useful poster and keep the result, context or a transcript available without playback. Test the actual page on a phone when text in a clip matters.

### Get the right material

Use an existing permitted clip if it answers the question. The page also works on its own. If a new piece would add something specific, use the [Agentic Screencast skill](https://github.com/witqq/agentic-screencast/blob/main/skills/agentic-screencast/SKILL.md). Pass the reader’s question, the role and space on the page, the available sources and any privacy, language or size limits. Ask for the complete local web package with a readable poster, language, timed captions for speech and chapters where readers need to jump. For example, “A visitor considering the night exhibition should feel what the courtyard is like. Use the approved exterior pictures only. The opening hours and ticket link remain on the page. Return a silent background with a poster that also works on its own.” If the skill is unavailable, keep a still or another suitable form and identify any requested film that remains outstanding.

### Place a package or an existing file

```markdown
::video{from="assets/exhibition" mode="background" caption="The courtyard after dark."}

::video{id="tour" src="assets/guide.mp4" mode="manual" poster="assets/hall.jpg" captions="assets/guide.vtt" chapters="assets/stops.vtt" caption="The curator explains why the glass changes colour."}
```

Use chapters for two moments in the same recording and tabs for independent material. Leaving a tab or hiding a slide pauses its manual videos. Returning keeps the position until the reader presses play. For a clip with `expand="true"`, closing the large player brings the chosen time back to the inline player.

Copy the whole package inside the source folder. `from` names its `*.web.json` or the folder containing exactly one. Paths inside the version 1 manifest are relative to that manifest. Use `src` for one recording. Direct attributes use paths under the page source and override the package. A missing file, an ambiguous package or an escaped path fails the build.

`caption` labels the player. On `video`, `captions` is a local UTF-8 WebVTT track with timed text, and `chapters` gives jump buttons. Manifest tracks use its language when supplied. Replacement tracks use the page language. Both work from disk. For a complete example, find `presentation/reader.md` in the companions returned by `agentic-report examples --json`. Open the second chapter to see the caption change while the player label stays put.

Choose a late chapter from below the player. Playback starts there and the page scrolls the player into view if necessary. On a short screen check that the controls remain reachable even if only part of the picture fits. Pause on a caption at the actual phone size. Native controls can cover text drawn into the bottom of a video. Keep the controls, allow room for them when framing the film and put essential information in the page as well.

[Video modes](vocabulary-use.md#video) explain playback. If a package exceeds `output.maxInlineBytes`, use `--format directory` and deliver the whole directory. A single HTML file carries one encoding. Directory output keeps the alternatives.

`topbar: false` gives a page without the bar or its scheme and language switches. Anchors and motion still work. Do not combine it with `review` or `themeSwitcher`, whose controls require the bar.

## Compare cuts by event

Use `compare` to slide between two aligned pictures. For an ordered set of samples, use `strip`. A reader can examine one cut, compare two cuts or follow a recording. To hear the mix or judge continuous motion and transitions, play the film. Describe the important change in prose for readers who skip the images.

Run `agentic-report examples --id directed-first-edit --json`. Copy the example folder and work in the copy. The `review.md` companion includes the [interactive composition](directed-scenes.md#film-the-same-composition) from `report.md#sequence` and this line.

```text
::strip{id="edit" title="The first edit" src="samples.json" compare="prior.json"}
```

Run `agentic-report build review.md --output review.html`. Open the page offline. Advance to **copy** in **Current** and select `first-edit.shape` under **Object**. The layout still owns its original effects. Check the same action at 3.4 seconds in the current cut and 1.6 in the previous one. Both times are estimates. Use **Open** to inspect small text, zoom and drag to see the edges. Escape returns focus to the button.

### Supply the samples

Put the `frame-strip/1` JSON and its matching PNG folder under the page source root, for example `samples.json` and `samples-frames/`. Keep the producer's filenames. Report reads only the adjacent frames, even when the manifest lists absolute capture paths. The contact sheet alone cannot supply the controls. No Screencast installation is needed to read an export.

Give `strip` a stable `id`, a descriptive `title` and the current manifest in `src`. Add `compare` for a second manifest with its own frames. Either side can drive the pair. Use the sample slider with the arrow keys. Choose **Current** or **Previous** before commenting.

- A named event matches by scene, kind and ID. Report finds the nearest active sample at the same fraction through that event. For overlapping events choose the intended one under **Event**. A caption sharing an ID with a voice normally follows that voice. For beats and sounds, Report uses only IDs marked `named: true` by Screencast. Name them before capture to follow them across edits.
- **Frame only** requires the same scene, frame number and scene time. Use it for a fixed frame. An optional object must occur exactly once in the matched sample. A missing event or object leaves no match. Duplicate names or equally close samples can give several matches. Check the IDs or sample more densely around the action.
- **Scene** counts seconds from the scene's start. **Film** includes preceding scenes, even for a window starting halfway through the film. **Clip**, when present, estimates the position in the original footage. A sample cannot establish what happened between captures.

For synchronized playback add `video="cut.mp4"` to `strip` only for the same full current recording. The current JSON must have `timebase: "film"` and `estimated: false`. For `INVALID_STRIP_VIDEO`, omit `video` or resample with final timings and without `--scene`. A duration difference of more than one frame disables sync. Equal duration alone cannot confirm the cut. Use a separate [manual player](#place-a-package-or-an-existing-file) for chapters, timed captions or notes at arbitrary seconds.

Selecting a sample pauses the player and seeks to its current counterpart when available. During playback and backward seeks, the latest sample holds only within its scene and sampled window. Gaps and overlapping scenes can leave the view empty or ambiguous. Verify the pair in both directions, including on a phone with reduced motion. The two versions can stack. Print includes every sample on both sides.

For `INVALID_FRAME_STRIP`, check the named field or restore both JSON and PNGs from one export. Report checks clocks, dimensions and digests. Use ordinary PNG files without symbolic links. Per side allow up to 4 MiB of JSON, 500 frames, 5,000 cues and 128 MiB of PNGs. Each frame allows 32 MiB, 8,192 pixels per dimension, 128 active cues and 128 objects. Sample a shorter window if necessary. A directory build helps with the page's inline size limit. The strip limits still apply.

Keep raw manifests and labelled sheets private. They may contain local paths and hidden dialogue. Report uses the samples, clocks and identifiers for the viewer. Inspect the actual pixels, identifiers, audio and comments before sharing.

## Make a presentation

Choose `layout: slides` for a whole talk. The title and introduction form the opening slide. Each top-level `section` becomes a slide. Put the speaker’s words in `notes`. Set `slide-transition` on the section to `fade` (default), `push`, `wipe`, `zoom` or `none`. Arrow keys, Space, clicks on the slide and swipes move through the talk. A browser address ending in `#/3/2` opens slide 3 at step 2. Use [named links](#link-to-a-slide-or-a-step) when the order can change.

`?view=presenter` shows speaker notes. The clean view `?view=film` hides the controls. Hosts can use `window.agenticSlides.goto(slide, step)`, `next()`, `previous()` and `settled()`. The root exposes `data-slide-state` and `data-slide-duration` and the page emits `agentic-slides:settled`.

### Slides inside a document

For a short talk with evidence to explore, put a `deck` in a document. Lead with the choice or question at hand. Give readers a direct route into the talk and another to supporting material. Keep comparisons people must see together side by side. Use [tabs or a disclosure](vocabulary-use.md#detail-on-demand) for independent routes or optional details.

A `deck` contains only `slide` directives, from 1 to 60. A slide holds Markdown, `appear` steps and optional `notes`. The deck has no presenter view, so notes stay hidden. Give each outer container a longer fence than its children.

```markdown
:::::deck{title="Quarter in review" id="quarter"}
::::slide

## Revenue grew 18%

The quarter in one line.
::::

::::slide{transition="push"}

## Three reasons

:::appear
New customers.
:::

:::notes
Mention refunds.
:::
::::
:::::
```

Use the buttons below the deck, swipe or press an arrow key while the deck has focus. Open it with the full-screen button. Click the slide to advance or press Escape to leave full screen. A link to a section outside the deck exits full screen and moves focus there. Give readers a return link to the step they left.

### Link to a slide or a step

Give the `slide` in a deck or the `section` in a presentation an explicit `id`. Start with a lowercase letter and use lowercase letters, digits and hyphens, up to 64 characters. Keep it distinct from other slides, sections, decks and heading anchors. Keep the same IDs across translations.

| Address      | What opens                                         |
| ------------ | -------------------------------------------------- |
| `#quarter/2` | The second slide of the deck whose ID is `quarter` |
| `#route`     | The opening of the slide whose ID is `route`       |
| `#route/1`   | That slide with its first step revealed            |

Use these targets in Markdown links, `action` links and response `item` links. Inserting a slide changes positions. Inserting an `appear` changes step numbers within that slide. After either edit, check where the links land. `validate` reports a missing step as `MISSING_ANCHOR_TARGET`, but an existing step can now show a different answer. Resolve `DUPLICATE_SLIDE_ID` by changing the conflicting ID and its links.

Each `appear` adds one step. Choose `effect="rise"` (default), `fade`, `wipe` or `pop`. With reduced motion the default `reduced="open"` shows every step at once. If the audience needs to think before seeing an answer, set `reduced="step"` on an `appear`. This preserves the entire slide’s sequence without animation, including its other steps. A nested deck controls its own steps. Outside a slide, `appear` simply shows its content.

Print shows all steps. Direct step links, review threads and the list of changes can take readers straight to an answer. Check titles, navigation, image descriptions and neighbouring text for clues that give it away. Keep confidential material out of the delivered page altogether.

### Pair an illustration with a question

Use one standalone Markdown image such as `![Two towns joined by a winding road](assets/route.jpg)` in its own paragraph. Give it a short heading and a few lines to explain what to notice. Keep the surroundings that establish scale or direction. Choose a [theme](themes.md) whose accent leaves the important detail in the picture easy to see. Move a long explanation into the details.

On a wide slide the picture and text sit side by side. A narrow slide stacks them in source order. Put the picture first when readers should notice a clue before the question. Otherwise lead with the question. Keep the picture outside `appear` if readers should see it before and after the reveal.

- On a deck `slide`, `composition="auto"` puts the picture on the starting side if it comes first, otherwise on the ending side. Choose `start` or `end` to set the wide layout explicitly. Choose `flow` to keep the stack.
- On a presentation `section`, omit `composition` and leave the scene off for automatic placement. Choose `composition="flow"` for a stack. The other [section compositions](vocabulary-use.md#recipes) have their own layouts.
- The automatic pair needs one direct image paragraph and some copy. Headings through level three, paragraphs, lists, quotes, `appear` and `notes` fit this layout. Multiple standalone images or additional blocks such as tables and videos keep the ordinary layout. For a sequence, give each image its own slide or offer a gallery in the details.

### Reuse a passage in two places

This example lets a group guess an average speed and lets an individual check the arithmetic. Save both files in one folder. In `notes.md`, mark the passage once.

```text
<!-- fragment: speed -->
The average speed was 40 km/h.
<!-- /fragment -->
```

In `report.md`, keep the question visible and the calculation closed until requested.

```text
# The return trip

[Try the question](#route) or [check the calculation](#working).

:::::deck{id="trip"}
::::slide{id="route"}
## What was the average speed?

We drove 60 km at 60 km/h and the same distance back at 30 km/h, without stops.

:::appear{reduced="step"}
{{include: notes.md#speed}}

[Check the calculation](#working)
:::
::::
:::::

::::section{title="Calculation" id="working"}
:::disclosure{title="Show the answer and method"}
{{include: notes.md#speed}}

The first leg took one hour and the return took two. Divide 120 km by three hours.

[Return to the answer](#route/1)
:::
::::
```

Run `agentic-report build report.md`. Open the result, advance once, follow the link, expand the calculation and return. The answer should still be visible. For an illustrated example with a recording, open `presentation/reader.md` from `agentic-report examples --json`.

Use `{{include: notes.md}}` for a whole file. With `#speed` the build selects only the lines between the markers before expanding includes in that passage. Place each marker on its own top-level line outside code. Keys match `^[a-z][a-z0-9-]*$` and must be unique within the file. Fragments cannot nest. For `INVALID_MARKDOWN_FRAGMENT`, check the reported marker or the key at the include. Includes and local images resolve from the page source root. Keep all files inside it and avoid include cycles even between different fragments of the same file.

Keep reusable text free of page IDs. Give each surrounding slide or section its own stable ID so [review comments](#review-the-page-with-a-human) on the two uses stay separate. One paragraph can follow a wording change. In a longer passage an unchanged paragraph needs a unique match. Check `ambiguous` or `missing` bindings before carrying a comment forward. [Review both uses after an edit](process.md#show-what-changed-since-the-last-edition).

## Answer and review workspaces

Use Response Workspace (`response`) when the human must return structured triage, choices, ordering,
scores, text, or item comments. Keep it separate from Review Workspace discussion threads. The hand-over
tells the user how the answers come back ([`process.md`](process.md#hand-over)).

### Review the page with a human

Set `review: true` in frontmatter or supply a prior review with `--review`. Keep the top bar. Use distinct slide and section IDs around repeated passages so a note can return to the correct use.

| What needs discussion     | Where to start                                                                                                                                                                                                             |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Words in ordinary prose   | Select the passage and choose **Create note**.                                                                                                                                                                             |
| One picture               | Put a Markdown image alone in a paragraph with useful alt text. Choose **Comment**. The note follows the image reference, so check the pixels again if the file changes in place.                                          |
| A moment in a recording   | Give `::video` a stable `id` and choose **Comment** at the desired time. The player pauses. Replacing an encoding can invalidate the time even when the ID stays the same.                                                 |
| A changing object or slot | Choose **Comment** on the region at the desired step. This records its local time and address. Changing the cue schedule can invalidate the state. Selecting text inside the region discusses the region as a whole.       |
| One sampled moment        | Choose the side, sample, event and optional object on the [strip](#compare-cuts-by-event). **Comment** records the selected sample's time even if the player has advanced. Resolve an unclear selection before commenting. |

Write the message and choose **Add message**. You can comment during a full-screen presentation. Close the editor to return to the slide. Use **Review** to revisit a thread. Choosing a matched entry reveals its slide, tab, switch panel, dialog or popover before returning to the recorded moment.

Before closing the tab, choose **Export review.json** and [check the notes against the next edition](process.md#return-to-a-comment-after-an-edit). Comments stay local. A report supports up to 5,000 reviewable targets and a 750,000-byte target manifest including strip data. If needed, reduce the sample window or split the material.

### Show what changed since the previous edition

A follow-up build with `--since` marks what changed since the page the person saw; the source needs nothing
new. Notes still anchor to the new text: removed words and ghosts are not part of a note's quote. When and
how to use it is in [`process.md`](process.md#show-what-changed-since-the-last-edition).
