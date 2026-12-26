# Interactive explanations

Use a `composition` when the reader needs to see something change hands, produce a result or branch on a value. Show what stays put and what changes. A short sequence of actions can reveal a cause. A still diagram works better when every relationship needs to be visible together. The [catalog](catalog.md#composition) gives the exact fields.

For a bespoke drawing, [reuse the same routing and label placement](extensions.md#draw-a-connection-in-an-effect).

## Find an operation in an installed page

In `agentic-report examples --json`, search `companions` for `technical-views/policy.md`. Build the returned `entry` and open the HTML. At twenty prints the estimated price and the old invoice differ because only one condition includes equality. Step back from the final comparison in `boundary` to see the expression. Repeat with 19 and 21 in the adjacent `price.mjs` to see why the mistake escaped notice.

For the corresponding source state, use `agentic-report inspect <entry> --composition boundary --at b2+1`. The stage returns a focused object with `address: "formula"`, `sourceLines: "L6"` and the selected expression. Use seconds or steps with `--at`, or omit it for the result. In an open page the address matches `data-scene-target` inside the element with `data-composition-id="boundary"`. A slot uses `owner:slot`. Each connection names its ends with `data-from` and `data-to`. Inspection knows the source and page clock. Check wrapping, contrast and whether the arrow is visible on the actual page.

On the line `foo(x, x)`, the cue `::cue{at="b2" action="focus" target="code" lines="1" expression="x" column="8"}` selects the second argument. Omit the one-based UTF-16 column when the expression occurs once on that line. Keep changing results in their own slots.

## Choose the picture that explains the claim

| The viewer must understand                | Composition       | Put on the stage                                                                                | Useful actions                                                  |
| ----------------------------------------- | ----------------- | ----------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| Which operation changes the model         | `diagram-code`    | Visual/source/result objects beside one `role="code"` object                                    | `copy`, `replace`, then `focus` with `lines`                    |
| Which input selects this implementation?  | `decision`        | One source predicate above result objects; label each outgoing `connect` with the tested value. | `trace` the selected branch and `focus` the matching condition. |
| When does one entity change state?        | `lifecycle`       | One object per state on a rail; name each transition with `relation="event"` and its trigger.   | Trace the transition, then hold the destination.                |
| Where a value travels                     | `pipeline`        | Stages in their processing order                                                                | `connect`, `transfer`, then `focus`                             |
| What changed, or which two results differ | `before-after`    | An optional source above result objects                                                         | `replace`, `compare`; connect each result to its source         |
| Where a detail belongs                    | `overview-detail` | The complete visual on the left and one `role="detail"` explanation beside it                   | `focus`, `camera`; keep the whole visual available              |
| Who owns a value at each step             | `ownership`       | Named owners with stable titles                                                                 | `copy` for an independent value, `transfer` for a handoff       |

Build the complete [decision with its predicate and source code](../../../examples/directed-change-event/technical-views/decision.md) and [lifecycle with event-labelled transitions](../../../examples/directed-change-event/technical-views/lifecycle.md) for executable examples of both arrangements.

Objects hold ordinary Markdown, local images, diagrams and code fences. Their original bodies and runtime copies use the same resource handling as the visible page: `single-file` embeds local images, while `directory` writes content-addressed files into its `assets/` folder. Keep authored paths relative to the source; no manual asset copying or CSP change is needed for composition replay. `role` selects a place in the package layout, not a class or CSS rule. Keep object titles stable when values change: the viewer should recognize the same owner throughout. Use a short title stating the claim, concise object labels and one readable value per object. Prefer a useful arrangement and visible causal action over decoration behind small text.

Code objects in `pipeline`, `before-after` and `ownership` receive a full-width row below the other objects; `diagram-code` gives shorter code its dedicated column. Connections and moving objects use stage-local coordinates and stay aligned when the container scales.

Code fences in a `role="code"` object use the theme's code face at the declared composition size, with a compact 1.35 line height. The `pre` and its code share that face and size; ordinary fences and inline code keep their own sizing. Choose the code column from the actual excerpt: native soft wrapping preserves the copied source. Include the file and function name in the object title so readers can find the complete operation.

Objects and slots retain stable scoped review owners. Their rendered Markdown descendants belong to that owner, so changing value content does not create orphan targets. Selecting text within one region visibly offers discussion for that whole region; its exported segment omits `selection` rather than inventing an exact source quote or offset for a changing frame. Ranges crossing dynamic owners are not captured; ordinary prose keeps precise selected-text anchors. Runtime seeks preserve the mounted reading state of a region, including its open disclosures and active controls; copied fragments use the same package content lifecycle. Hidden unrevealed objects and decorative travelling copies cannot receive focus. Every authored connection also has a visible, accessible and printable transcript naming its source, destination, relationship and label, so its meaning remains available outside the animated route.

## Write a scene without layout code

Use `density="compact"` on a `composition` to keep a dense comparison together. Give an `object` `treatment="bare"` for a shared plane, `rail` for a reading edge or `panel` for a separate item. Leave `auto` for the layout's own treatment. Focus can still highlight a bare item. For a labelled connection, try `::cue{at="b1" action="connect" target="stop" to="gate" value="6 min" placement="end"}`. Placement is a preference. Clearance wins. In the rendered page, read `data-unrouted` on the composition stage for a JSON list of visible endpoints with no clear path. Move a blocker, regroup, or split the view. Source inspection alone cannot detect this. The attribute is absent when no route failed.

Use a longer fence for the outer composition than for its objects. Object names are local to their composition; two stages may both contain `source`. A composition has 1–16 objects and at most 64 cues. `id` is required; `title` is optional. The default kind is `diagram-code` and the default role is `visual`.

````markdown
---
title: The first edit makes the value local
language: en
layout: dashboard
theme: blueprint
scheme: light
motion: expressive
topbar: false
attribution: false
---

::::composition{id="edit" title="Keep the glow. Change the shadow." kind="diagram-code"}
:::object{id="layout" title="Layout owns the original" role="source"}
**Glow + shadow**
:::
:::object{id="shape" title="Shape owns the edited value" role="result"}
Inherited from the layout
:::
:::object{id="command" title="Illustrative command" role="code"}

```ts
const local = expand(inherited);
const next = patch(local, { shadow: newShadow });
shape.effects = next;
```

:::
::cue{at="b2" action="copy" target="layout" to="shape" duration="0.8"}
::cue{at="b2+0.8" action="focus" target="command" lines="1"}
::cue{at="b3" action="replace" target="shape" value="Glow + new shadow"}
::cue{at="b3" action="focus" target="command" lines="2-3"}
::cue{at="b4" action="compare" target="layout" to="shape"}
::::
````

The objects are arranged together from the beginning. The second step copies a value, the third changes it, and the fourth compares the owners. This explains inheritance and a local edit through state changes. The pseudocode and values must be labelled illustrative unless they are taken verbatim from inspected product evidence.

## Keep the map stable while the example develops

An architecture object identifies a component and its responsibility. Keep that text, its title and its position stable. Put changing values inside a named `slot`, or give the evolving example a separate object. Do not replace a familiar component's definition with each new explanatory paragraph. Replacement remains useful for a genuinely changing value; it is not a substitute for moving attention.

```markdown
:::::composition{id="values" kind="ownership" layout="row" align="start"}
::::object{id="source" title="Original owner"}
Keeps the shared original.
:::slot{id="value" title="Example value"}
Glow + shadow
:::
::::
::::object{id="local" title="Local owner"}
Stores its independent edited value.
:::slot{id="value" title="Example value"}
Waiting
:::
::::
::cue{at="b2" action="copy" target="source" slot="value" to="local" toSlot="value"}
::cue{at="b3" action="replace" target="local" slot="value" value="Glow + new shadow"}
:::::
```

Slot ids are local to their object. `slot` addresses a source/value region; `toSlot` addresses the destination of copy or transfer. These fields belong to value actions only. A stable object containing slots must be changed through a slot, so replacing or transferring the complete owner cannot erase its map or responsibility. Slots appear after the stable body and keep their own optional title. The runtime reserves the largest declared value height at the current width, including intermediate copy/transfer states; backward seeks reconstruct values without shrinking the map. A slot containing an image still needs its intrinsic dimensions to establish size before the image loads. Locate a slot with `[data-composition-slot="local:value"]`.

A trace travels on its connection and briefly marks the receiving port on arrival. Static lines use a quieter colour and labels have a measured backing plate. On an automatic wide decision, signals and values use the same split at the predicate as the labelled branch, falling back to obstacle routing when the path is obstructed.

## Arrange relationships, groups and reading edges

`kind` describes the explanation. Independent `layout` chooses `auto`, `row`, `column` or `grid`; `auto` retains the kind's arrangement. Rows wrap when the available width cannot hold readable objects. `align` chooses `start` (default), `center` or `stretch`. A shared start edge makes a processing chain readable when labels have different lengths. Center alignment is useful when centers themselves express a shared axis; stretch is useful for paired comparisons.

A `scene-group` contains related objects and has its own `id`, optional `title`, `layout` and `align`. Group names are local to their composition; object names remain unique throughout the entire stage, including its groups. Use a longer fence for the group than for its objects. Keep a code object outside the group when it explains the whole map.

```markdown
:::::composition{id="delivery" kind="pipeline" layout="column"}
::::scene-group{id="runtime" title="Runtime boundary" layout="row"}
:::object{id="queue" title="Queue"}
Retains pending messages.
:::
:::object{id="consumer" title="Consumer"}
Receives each delivered message.
:::
::::
:::object{id="explanation" title="Delivery result" role="detail"}
The queue loses the message only when delivery finishes.
:::
::cue{at="b2" action="connect" target="queue" to="consumer" value="delivers"}
:::::
```

Grouping expresses a real common responsibility, lifecycle or boundary; it is not decoration around unrelated terms. Nearer spacing within a group and separation between groups preserve the relationship on compact displays. A group boundary reinforces containment when proximity alone is ambiguous. Avoid adding boxes where space already distinguishes the relation. Empty space may separate independent outcomes or reserve a reading area; asymmetry is useful when it expresses hierarchy rather than accidental placement.

For a branched or cyclic network with many dependencies, use the existing `diagram` flow vocabulary, its named groups, node `row`, direction and layered/orthogonal layouts, rather than forcing a processing chain into an arbitrary row of cards. A paired result benefits from a common comparison axis; a containment map benefits from nested responsibility; a sequence benefits from a consistent flow direction. Choose the arrangement for the relationship, and keep the corresponding labels/data together when it wraps.

Sources for these recommendations: Aurora Harley, NN/g, _Proximity Principle in Visual Design_ and _The Principle of Common Region_; Kelley Gordon, NN/g, _5 Principles of Visual Design in UX_; Eclipse Layout Kernel, _ELK Layered_. Proximity and common-region findings describe perceived grouping, not a mandatory symmetric style. Layered graph algorithms express directed graph structure; the composition grid does not claim to minimize graph crossings.

## Give each action a purpose

| Action     | Required fields beyond `at`, `action`, `target`    | What the viewer sees                                                                        |
| ---------- | -------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `reveal`   | —                                                  | An object enters; an object with a reveal cue is hidden before its first reveal             |
| `focus`    | Optional `lines="2-4,7"` on a code object          | This object is emphasized; context stays readable and earlier attention moves to the target |
| `connect`  | `to`; optional `value` as a short connection label | A directed connection draws between live object boundaries; its arrowhead follows the route |
| `trace`    | `to`; optional `effect`                            | A transient beam, pulse or packet travels along the relation                                |
| `annotate` | `value`; optional `lines`, `to`, `until`           | A short explanation appears beside the unchanged code                                       |
| `copy`     | `to`                                               | A moving copy arrives with the source content; the source keeps its value                   |
| `transfer` | `to`                                               | The value moves to its destination; the source content becomes empty on arrival             |
| `replace`  | `value`                                            | The object's body becomes escaped plain text; its title stays in place                      |
| `compare`  | `to`                                               | Both named objects are emphasized together; earlier focus is cleared                        |
| `camera`   | —                                                  | A restrained move toward the object, bounded by the visible stage                           |

`to` must name another object in the same stage and belongs to pair actions or an annotation relationship. `value` belongs to replacement, a connection label or annotation. `focus` without `lines` leaves every code line fully readable. Selected lines receive a local accent while other lines stay readable; `emphasis="dim"` explicitly dims the other lines, and a subsequent focus clears that selection. `lines` belongs to code focus or annotation; use line numbers or comma-separated ranges from 1 through 999. `duration` is movement time in seconds, 0.1–3, default 0.6. Replacement takes effect at its anchor; duration controls reveal, attention handoff, connection, trace, travel and camera interpolation. A copied or transferred value arrives at the end of its movement, so schedule a dependent edit after that duration. Cues on the same anchor are applied in source order.

`replace` accepts text, not Markdown, HTML or executable code. To show two complex code or diagram states, author both as named objects and reveal/focus/compare them. Copy and transfer copy the object's body, keeping the destination title. Connections use live boundary ports and rounded routes around visible objects; their arrowheads preserve direction after drawing. Labels occupy free space along the route inside the stage. Horizontal layouts reserve room for labels and wrap words in narrow gaps. If no nearby space remains, the stage adds a bottom label lane with a routed leader instead of moving labels into the composition title. Keep connection labels concise so the operation remains close to its arrow. Moving copies follow the same boundary route between their owners; entrance motion, replaced body sizes, fitting and camera movement update these attachments. Keep owners separate: overlapping rectangles have no unambiguous external route. A compact moving body preserves the full source content; use short values for a readable transfer rather than flying a whole code listing. Connections remain visible after they draw; a later focus replaces the previous emphasis. For enlarged detail, use the figure viewer or place the relevant excerpt beside the overview.

## Guide attention while keeping context readable

`focus` and `compare` preserve every object's and code line's full opacity by default. `duration` interpolates the emphasis from the previous subject to the next; the action starts at its anchor. `emphasis` selects the treatment:

| Emphasis            | Use                                                                                   |
| ------------------- | ------------------------------------------------------------------------------------- |
| `outline` (default) | Identify the current object while keeping its neighbors readable                      |
| `halo`              | Give a decisive receiving object local visual weight                                  |
| `brackets`          | Frame an operation or boundary with animated corner marks                             |
| `underline`         | Carry attention along a stable object's reading edge                                  |
| `dim`               | Explicitly subordinate other objects/lines when isolating a dense UI detail is useful |
| `none`              | Release attention and restore the whole map                                           |

Prefer additive emphasis for architecture, diagrams and code. An isolated bright card surrounded by dark text prevents the viewer from tracing its relationships. Dimming is a contextual choice for some interface material, not a default interpretation of focus. A selected code range is a reading cue, not a reason to make the complete method unreadable. Use the scene's existing draft to judge the attention handoff; no new effect quota or review step is required.

`trace` takes `target`, `to` and `duration`, with optional `effect="beam|pulse|packet"`. It makes a transient directional pass along the same live boundary route as a connector, then disappears. `beam` carries a short illuminated trail, `pulse` carries one breathing signal, and `packet` carries a compact group of dots. Establish the relation with a labelled `connect` when the map needs a persistent wire. Drawing a relation, showing one pass, and moving a value have different meanings: choose `connect`, `trace`, or `copy`/`transfer` accordingly. Repeated trace cues may explain successive messages; continual unmotivated looping adds noise.

The following complete teaching scene uses illustrative components and code.

````markdown
::::composition{id="delivery" title="Trace delivery, then read the receiver" kind="pipeline"}
:::object{id="queue" title="Queue"}
Keeps the notification until delivery.
:::
:::object{id="consumer" title="Consumer"}
Receives the delivered notification.
:::
:::object{id="code" title="Illustrative consume function" role="code"}

```ts
function consume(notification: string): string {
  const received = notification;
  return received;
}
```

:::
::cue{at="b2" action="connect" target="queue" to="consumer" value="delivers"}
::cue{at="b3" action="trace" target="queue" to="consumer" effect="beam" duration="1.2"}
::cue{at="b3+1.2" action="focus" target="consumer" emphasis="halo"}
::cue{at="b4" action="focus" target="code" lines="2-4" emphasis="brackets" duration="0.8"}
::cue{at="b5" action="focus" target="consumer" emphasis="none"}
::::
````

Keep related representations of one event together. Give independent operations separate steps. In `technical-views/dispatch.md`, the path of job K7 first leads to the queue and then to a worker. Use Previous step to stop on each path. The endpoint text stays in place.

## Explain the method in a separate presentation layer

`annotate` attaches a short plain-text explanation to a `role="code"` object. Its `value` is required; optional `lines` selects the operation, optional `to` links the explanation to another named object, and optional `until` ends its display at a step or time. The annotation adds a local line accent without moving the global focus by itself. The source fence, syntax and copy control retain the exact code. Use a separate `focus` to hand attention to the method, then to the receiving object when the story returns to the mechanism.

A code object's `notes="beside|below"` selects the presentation region. The default is below. Beside uses a broad code area with a narrower note rail only when that code block itself has at least 40rem of content width; a smaller block falls back below even on a large display. This keeps a short sidebar from wrapping a method into an unreadable column. Set `lineStart` to the first original source line of a real excerpt: cue `lines` stays relative to the excerpt, while the presentation label points to the corresponding original lines. Keep the file and method in the object title so the viewer can locate the implementation.

This complete teaching scene uses an illustrative method and source-line offset. Replace both with inspected source when explaining a real implementation.

````markdown
::::composition{id="method-result" title="The method returns a local result" kind="diagram-code"}
:::object{id="method" title="Illustrative apply.ts:41 · apply" role="code" notes="below" lineStart="41"}

```ts
function apply(input: string): string {
  const local = input.trim();
  return local;
}
```

:::
:::object{id="result" title="Returned local value" role="result"}
ready
:::
::cue{at="b2" until="b2.end" action="annotate" target="method" lines="2-4" to="result" value="The method resolves this input and returns the local result."}
::cue{at="b2" action="focus" target="method" lines="2-4" emphasis="brackets"}
::cue{at="b3" action="connect" target="method" to="result" relation="data" value="return value"}
::cue{at="b3" action="trace" target="method" to="result" effect="beam" duration="1"}
::cue{at="b3+1" action="focus" target="result" emphasis="halo"}
::::
````

Use the same syntax for `until` and `at`. The end must follow the start. Without `until`, a note stays until another annotation of that code object replaces it. Notes reserve their authored height at the current width, and seeks restore the relevant note. Static, reduced-motion and printed pages retain all authored explanations, including notes with a timed end.

`connect` accepts optional `relation="call|data|event|dependency|ownership|relation"`. It records the actual kind of relationship and uses distinct line treatments for data, event, dependency and ownership; a generic relation is the default. Use a label naming the real call, payload, event or ownership, and explain mixed meanings near the map. A directed line labelled “next” cannot tell the viewer whether a method is called, data moves or one component owns another.

The [real code execution example](../../../examples/directed-code-execution/report.md) contains complete actual `compositionAddress` and `compositionLineLabel` functions, their input and returned results, source-line locators, annotations and different attention moments. Its `prepare.mjs` reads the compiled `dist/node/composition.js`. After a local build, pass an output path to refresh a separate working copy. These are this tool's operations with illustrative inputs.

Keep the method, call, argument, stored value and result visible where they support the current claim. An annotation can explain why the operation matters. Let the reader copy the code unchanged.

## Choose a step

`at` accepts seconds (`0`, `1.5`, `1.5s`) or a step (`b2`, `b2.end`, `b2+0.3`, `b3.end-0.2`). Each step lasts three seconds. `b2@handoff` also names that moment for an external clock. Standalone pages use the ordinal. The reader can pause, replay or move to the previous or next step. Under reduced motion the page opens at the result and changes steps immediately. Print retains the outcome, earlier value changes and labelled relations. Keep important qualifications visible at the end.

## Film the same composition

Keep the interactive page as the source. In the folder returned by `agentic-report examples --id directed-first-edit --json`, `report.md` defines the stage, `film.md` selects it with `target: [data-composition-id="first-edit"]`, and `review.md` includes the same [named passage](compose.md#reuse-a-passage-in-two-places). The film binds the steps to narration. In the page built from `review.md`, use **Comment** on an [object at a page time](compose.md#review-the-page-with-a-human) or on the [strip](compose.md#compare-cuts-by-event) for a film sample.

To sample an edit, use a writable copy of the trusted example with the current Agentic Report package installed beside the scenario and the current Agentic Screencast CLI. Run `agentic-screencast frames film.md --strip --inspect --out revised.png`. The example uses a stub voice. In the copy of `review.md`, point `src` at `revised.json` and `compare` at `samples.json`. Build the page again. The inspected samples carry object names such as `first-edit.shape`.

Capturing the entire named composition hides its code and prose copy buttons, comment buttons and history. The interactive version keeps them. A host driving an external clock requests this with `window.__reportComposition.bind(resolve, id, true)`, where `resolve` maps each cue anchor to seconds and `id` selects the composition. A subsequent bind without the last argument restores the controls. Use a nested capture target when the controls are part of the demonstration.

## Place a detail in context

For an unfamiliar interface, show a complete screen or preserve enough navigation to locate the detail. Use `overview-detail` for a panel beside its larger context, `spotlight` for a control in place. If the task is to compare two labels, a pair of legible crops with their locations can be enough.

## Carry a reader from the map to the operation

A map can explain who owns a value while a short code excerpt explains exactly when ownership changes. Keep recognizable names across views. When the hard part is branch selection, show the predicate beside two values that take different branches. When timing is the question, show the same participants before, during and after the operation. Include an interface image if it establishes a visible outcome. An assertion about the internal cause also needs the code that produces it. Compose the smallest view in which the reader can follow each relation, adding further views where the subject changes.

## Layered architecture and participant lanes

Choose `composition kind="layers"` for responsibility boundaries. Give each layer a named `scene-group` and place its components inside as objects. With automatic layout, layers stack and peers share each tier. Label cross-layer calls with their operation and payload.

Choose `composition kind="swimlane"` for a handoff between owners. Give each participant a named group and place its successive steps down that lane. Several lanes sit side by side where space permits. Use a labeled connection for a persistent relation. To demonstrate one actual transfer, bind a single transfer or trace to the corresponding event. Let the reader inspect the finished state at rest.

The Report example `examples/directed-change-event/technical-views/dispatch.md` shows the same queue and worker both ways. Select either by its id in `inspect`.
