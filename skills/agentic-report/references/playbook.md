# Playbook: page categories

Choose the category by the reader’s task. Reuse an established structure when people compare successive editions. For a new page start from your own Markdown. `init --starter <category>` supplies a complete example when useful. Treat each arrangement below as an example. Adapt it to the material and discard irrelevant sections. All categories share the [vocabulary](vocabulary-use.md).

## Landing — `product`, `portfolio`, `showcase`, `launch`

- **Reader's task.** Decide in one screen whether this is worth their time, then take one next step.
- **Form.** A claim, the product shown working, evidence near each claim, one call to action.
  `product` shows the thing in use; `portfolio` lets the work speak, with the person second; `showcase`
  is image-first and browsed; `launch` says what ships, when, and what the reader does now.
- **First screen.** Let visitors recognise the offer and decide what to do next. When they need proof of a working product, show the result near the claim. Example: pair a title with a real screenshot, a short clip or code beside its output in a section with `recipe="demo"` (`DR-OPENING-MEDIA`). For an event, a date and a registration action may matter more. Keep navigation out of the way (`DR-NAV-ABOVE-TITLE`). Use `opening: start` when the demo needs the space.
- **In the tool.** `demo`, `thesis`, `statement`, `evidence`, `rail`, `compare` for before and after,
  `actions` for the call, `progress: chapters` for a long page.
- **Real material.** Use the product, its results and verified sources. A [clip](compose.md#show-a-recording) can help if timing, voice or mood matters.
- **Motion.** Choose `motion` in the frontmatter. `none` gives a still page.
  `restrained` — one entrance for the chapter that changes the story and one pointer effect at most
  (`DR-UNIFORM-ENTRANCE`, `DR-ONE-EFFECT`); `expressive` — a directed page: a pinned scene whose steps
  change the picture (`scene="steps"`, or `scene="scrub"` for two to four screens played by the scroll), a
  diagram that draws its flow (`draw="scroll"`), a staged first screen (`transition="staged"`), stations
  that light as their chapters are reached (`state` and `when`), a WebGL effect where its motion is the
  subject, each with its still version. A story told one idea per screen takes `layout: screens`; its
  throughline is `progress: nodes`.
  The package's motion budget is a floor of safety, not the ceiling of the design: it keeps pointer effects
  to fine pointers and reduced motion still, whatever the level. At every level an entrance moves at most
  16 pixels and a meaningful gesture must be visible (`DR-MOTION-ORIGIN`).
- **WebGL, video, presentation.** Choose the medium that shows what changes. Use a declared effect extension when the
  subject requires WebGL and the same idea remains clear without it; a product screenshot should stay
  readable. A launch presented live becomes a `presentation` built from the same material.
- **Typical mistakes.** A copied sequence that buries the decision (`DR-LANDING-ORDER`), interchangeable claims in three cards (`DR-CARD-SAMENESS`), blurred colour substituting for a main visual (`DR-BLOBS`); a claim without a number or a date; a
  clever title instead of a promise; the same primitive repeated section after section. These are
  diagnoses of weak use, not bans on a grid, gradient or restrained visual direction.
- **Examples.** `landing` (product), `terminal-portfolio` (portfolio), `cinematic-story` (showcase),
  `launch-readiness` (launch).

### The title is a direct promise

Say plainly what the reader gets: «Let an AI agent carry out your instructions» names an outcome,
while «Spin, measure, cut» leaves the product unexplained. A concept title or a fact about a launch
goes to the second level, under the promise. The
template «The AI-powered [category] for modern [audience]» and a title that would fit any competitor are
prose tells: cover the logo and check that the title still names this product.

Write the promise for one reader and the outcome they want, and drop «AI-powered» and «modern»: they name a
category, not a promise. The call to action says what the reader gets and in which form («Download for
macOS», «Run it on your repository»), not a generic «Get started». Check that the first screen makes sense without the logo.

Sources: Superdesign, «Fix a generic AI landing page» (the mad-lib title); Department of Product, «Deep
homepage UX, explored» (title patterns and call-to-action wording of product homepages).

### The argument goes through a misconception

One possible argument follows a misconception. Begin with the mistaken belief the reader holds → what has appeared → what it
can do → what it withstands → how it is controlled → where to get it. Give every message one home: a
chapter carries something no other chapter says, and the thesis appears once, in its own form, not in three
retellings. The same primitive repeated section after section — a card grid, then a card grid — is the mark
of a template, however good the words. A chapter «where the product stops: what it does not do» builds trust,
and a dated change log is proof that the product is alive.

Counterexample: a strong argument spread over identical card grids still has the rhythm of a template;
repeating the thesis in three chapters makes the reader check whether any of them adds a fact.

### A tool for agents shows how to connect it on the first screen

For a product an agent installs, the connection line — the server address, the install command — sits in the
first screen beside the actions, as Clerk puts its one-command install and Vercel its terminal command and
the list of who it is for. The connection chapter has two parts: the configuration the reader pastes, and
what the server answers, so the reader sees that it worked.

Sources: the first screens of Clerk (a one-command install) and Vercel (a terminal command beside the
actions), September 2026.

### Show the path through a refusal

«Attempt → refusal → fix → acceptance» proves more than a green path: Temporal lets the reader press Play and
watch a workflow survive a failure, Framer plays an agent's scenario. Put the text of the refusal verbatim
beside its step; tell the scenario in three or four beats rather than one screenshot. On the refusal, time can
stop: the frame freezes and the steps walk around its details before the story moves on.

Sources: Temporal (a workflow the reader plays and watches recover from a failure), Framer (an agent's
scenario played step by step) and Linear (an HTML reconstruction of the product on a timeline, with no
video and no canvas), all seen in September 2026.

### The product at its real size

Show the real interface at natural size, without a device frame, and let the product be larger than the
title, as Cursor does; an interface can sit over the page's own or licensed painting with the text beside it.
A screenshot in made-up browser chrome or a tilted dashboard is a prop (`art-direction.md`, clichés).

Sources: Cursor (the editor at natural size over a painting, larger than the title) and Raycast (the real
command window at size, one red light through the page), September 2026.

### Resolve the page in the final screen

When a visual metaphor carries the page, resolve it in the final scene with one clear action. A direct
product page can close with a concise action and the relevant evidence; it need not invent a scene.
A framed action works when it belongs to the composition rather than repeating a generic closing box. The main image stays alive without scrolling only as a quiet exception: one continuous
movement per page, calm, with a pause button in the flow and a still version under reduced motion.

WCAG 2.2.2 «Pause, Stop, Hide» sets the limit: anything that starts moving by itself, lasts more than five
seconds and stands beside other content needs a way to pause, stop or hide it. The package adds that button
for a live effect itself ([`vocabulary-use.md`](vocabulary-use.md), norms of motion).

Source: WCAG 2.2, success criterion 2.2.2.

### Storyboard a directed page

For a scroll sequence, decide what becomes newly visible as the reader moves on. If several gestures compete, keep the one that best explains the change. Atmosphere can carry a story, but it does not establish a fact.

| Section      | Technique                       | Purpose                                          |
| ------------ | ------------------------------- | ------------------------------------------------ |
| First screen | `recipe="demo"` with the output | The product exists and does this                 |
| The run      | `scene="steps"` over the flow   | The agent was refused, fixed its answer, went on |

The form behind it is sticky scrollytelling: the figure is pinned while the steps of text scroll past it,
and each step that reaches the middle of the screen changes the figure. The pinning is plain CSS and the
page scrolls normally — the reader keeps control of the speed, and scrolling back plays the story back;
nothing hijacks the wheel. `scene="steps"` and `scene="scrub"` are this form; what each does on a phone is in the
motion table of [`vocabulary-use.md`](vocabulary-use.md).

Sources: The Pudding, «Sticky scrollytelling» (pinning with `position: sticky` instead of a scroll
listener); the Scrollama «sticky side» demo.

### Recipe: an index of variants

If the reader has requested several alternatives and needs to revisit them, link the artifacts with `cards` or a `timeline`. State what decision distinguishes each one.

## Document — `report`, `research`, `architecture`, `code-review`, `incident`, `guide`

- **Reader's task.** Check a finding, a system, or a procedure and act on it; come back to it later.
- **Form.** A short summary of the finding or open question, then chapters the reader can navigate from the side:
  `report` — findings, evidence, decision; `research` — question, method, evidence, conclusion, limits;
  `architecture` — boundary, parts, flows, alternatives, rollout; `code-review` — verdict, findings by
  severity, the diff, steps to merge; `incident` — impact, timeline, cause, recovery, owned follow-up;
  `guide` — goal, prerequisites, steps with code, what to do when it fails.
- **First screen.** Give the finding and its consequence when established. For an investigation, explain what prompted it and why the outcome matters. Use `contents` or the sidebar for navigation.
- **In the tool.** `lead`, `callout`, `cards`, `diagram`, `chart`, `timeline`, `diff`, `findings`,
  `steps`, `tabs`, `glossary`, `copyable`, `review: true` when someone will comment in place.
- **Real material.** Logs, measurements, commits, the diff itself, the real system's parts; each number
  with its source and date (`DR-NUMBERS-UNITS`).
- **Motion.** Almost none. `draw="scroll"` only for a diagram whose order is the explanation.
- **WebGL, video, presentation.** A short clip can demonstrate a transient behaviour
  (`mode="clip"`). A review meeting can use a `presentation` of the findings.
- **Typical mistakes.** Burying the verdict; a callout on every paragraph; a diagram repeated in prose;
  findings without severity; code without the file it belongs to.
- **Examples.** `document` (report), `research`, `architecture`, `code-review`, `incident-review`
  (incident), `tutorial` (guide).
- **Sources.** The Pudding's sticky scrollytelling for a figure that stays while the steps change (the
  storyboard section above); Distill's «Activation Atlas» and the attribution-graphs methods paper as
  research write-ups where the figure is the argument: each figure is interactive only where interaction
  answers a question, carries a caption that states the finding, and sits beside the paragraph that uses
  it. Every number needs its source and moment (`DR-DATA-SLICE`).

## Dashboard — `metrics`, `charts`, `filters`, `statuses`

- **Reader's task.** See the current state at a glance, find what needs attention, open the detail.
- **Form.** The few numbers that matter first, then trends, then the list the reader filters; every card's
  state said in words (`card status`).
- **First screen.** The metrics with their units and the time they were taken (`recipe="metrics"`), with
  what is at risk marked.
- **In the tool.** `cards` with `status`, `chart`, `filter`, `toggle`, `timeline`, `layout: dashboard`.
- **Real material.** Numbers from the system of record, with the date of the snapshot.
- **Motion.** None beyond `choreography="cascade"` on the metrics field if order matters; `:count[…]` is
  wrong here — the reader wants the value, not an animation.
- **WebGL, video, presentation.** Keep motion away from live figures. A separate manual clip can document an event whose timing matters.
- **Typical mistakes.** Status only as a colour; numbers without a date; ten charts nobody asked for;
  green for «unknown».
- **Examples.** `dashboard` (metrics; its `filter` controls also show the `filters` subvariant),
  `visualization-catalog` (charts), `layout-dashboard` (statuses).
- **Sources.** Linear, where the interface is grey and colour marks only statuses. A red stamp on every
  status makes the whole column an alarm (`DR-SIGNAL-COLOUR`).

## Answer — `choice`, `questions`, `survey`, `brief`

- **Reader's task.** Understand the question, answer it, and hand the answer back.
- **Form.** The question and why it is asked now; the options with their trade-offs; the form. `choice`
  picks one option; `questions` walks through several open questions, each with context and a place to
  answer; `survey` collects comparable answers from many people; `brief` gathers what an author needs
  before starting work.
- **First screen.** The question itself and the deadline or consequence.
- **In the tool.** `response` with `question` kinds `single`, `item-single`, `order`, `number`, `text`;
  `decision`; `cards` for options; `disclosure` for the evidence behind an option.
- **Real material.** The real options with their real costs; the pilot data behind a recommendation.
- **Motion.** None.
- **WebGL, video, presentation.** Keep controls easy to reach. Use a manual clip only if the choice depends on what it shows.
- **Typical mistakes.** A recommendation hidden in the options; asking what the author could find out;
  a form without saying where the answer goes.
- **Examples.** `answer` (choice), `question-review` (questions), `response-workspace` (survey),
  `vendor-decision` (a choice with weighted evidence); `brief` has no example of its own (below).
- **Sources.** The guidance follows the included examples. Keep options comparable, and avoid priming a response when collecting unbiased feedback.

## Presentation — `demo`, `pitch`, `update`, `lesson`

- **Reader's task.** Watch something shown to them, live or at their own pace, one idea per slide.
- **Form.** A title slide, one idea per slide, the steps of each idea revealed as the speaker talks
  (`appear`), notes for the speaker (`notes`). `demo` shows the product working. A `pitch` can explore directions or argue for a specific commitment. An `update` reports progress against a plan. A `lesson` teaches one skill.
- **First screen.** Give the audience a way into the subject. A live speaker can supply context. A deck shared on its own must carry that context in the visible material.
- **In the tool.** `layout: slides`, `appear`, `notes`, `slide-transition`, `statement` for a figure,
  `diagram`, `video`, `compare`, `response` for a question to the room.
- **Real material.** Use the actual product, findings or source behind the decision.
- **Motion.** The default `fade`; `push` for a sequence; steps instead of animation inside a slide.
- **WebGL, video, presentation.** Leave space for a recording only when it furthers this slide’s point. Let the speaker choose when playback starts.
- **Typical mistakes.** A document pasted into slides; every block an `appear`; a different transition per
  slide; speaker notes on the slide.
- **Examples.** `presentation` (demo); see the `pilot.md` companion for a pitch, and adapt a deck for an update or lesson.
- **Sources.** Temporal and Framer for a demo told as a scenario (the refusal section above); the «Personal
  Log 2024» site of Jeremy Studio for scene transitions of 1–1.5 seconds between full screens — long enough
  to read as a change of place, short enough not to make the viewer wait.

### Present an open question

Explain what prompted the choice and why it matters before introducing a candidate. If you set the first option aside, a reader should still recognise the need and the range of possibilities. Give headings enough meaning to compare on a skim. Show who benefits, the trade-off and the limit of the evidence beside each option. Use a table for comparable attributes and separate passages for differences that require explanation. Label a recommendation as such and say what could change it.

**Explain an option before illustrating it.** A reader arriving at that heading should be able to say who would do what and why it helps. A feature list, imagined scene or catchy name rarely supplies all three. Distinguish the beneficiary from the buyer or operator when their motives differ. If the author provided a model of clarity, borrow that level of explanation. Keep the subject open unless the author chose it.

**Connect evidence to the decision.** Say what changed in your judgement because of an observation. Keep the relevant population, period and comparison with the claim. An existing service shows a mechanism is feasible. Its audience alone cannot establish demand for a different offer. If several explanations fit, name the alternative that would change the recommendation. Leave unsupported points open for the lead agent.

For example, suppose a garden uses water overnight. “Repair leaks” skips the possibility that a timer opened a valve. A more useful comparison explains when to inspect pipes and when to adjust irrigation. If the meter moves with the irrigation isolated and all other outlets closed, inspect for a leak first. With only a daily total, the cause remains open. A demo of the meter can start directly with the reading.

When space is tight, shorten the worked example before dropping the premise, a direction or its caveat. Keep the comparison visible and move supporting details into a disclosure or a supplied appendix. If removing the example would erase the wider argument, restore the missing connection. If only one case was supplied for a survey, identify the uncovered scope for the lead agent.

### Pick the right pitch

For exploration or comparison use [the open question](#present-an-open-question). For a specific proposal, make the requested commitment clear.

A customer needs to see the result and how to try it. An investment decision needs the cost, risk, assumptions and conditions for stopping. A new idea needs a fair first experiment. Suppose friends enjoy a shared puzzle. That observation alone tells us nothing about whether they would return for a second puzzle. Give comparable pairs the same first puzzle, equal time and equal invitations to come back. Change one thing, such as whether partners get separate clues. Compare the share that return after two days, with denominators. If the result is inconclusive, say what would distinguish chance from a repeatable effect before committing to a series.

## Subvariants without an example of their own

For a related subvariant, start from an existing page. Copy the nearest example and change what the subvariant
changes:

| Subvariant            | Copy              | Change                                                                                                       |
| --------------------- | ----------------- | ------------------------------------------------------------------------------------------------------------ |
| dashboard `filters`   | `dashboard`       | The list the reader narrows comes first; `filter` and `toggle` above it; the metrics shrink to one line      |
| answer `brief`        | `question-review` | Questions about the work to be done, each with the recommended answer first and why it is recommended        |
| presentation `pitch`  | `presentation`    | See `presentation/pilot.md` for a decision about a small experiment                                          |
| presentation `update` | `presentation`    | Progress against the plan: what was promised, what shipped with its date, what slipped and why, what is next |
| presentation `lesson` | `presentation`    | One skill taught: the goal, a worked example per slide with `appear` steps, an exercise, a summary           |

## Exemplars

The examples each category and subvariant points at, as data. Every exemplar ships a `brief.md`.

```json
{
  "exemplars": [
    { "category": "landing", "subvariant": "product", "example": "landing" },
    { "category": "landing", "subvariant": "portfolio", "example": "terminal-portfolio" },
    { "category": "landing", "subvariant": "showcase", "example": "cinematic-story" },
    { "category": "landing", "subvariant": "launch", "example": "launch-readiness" },
    { "category": "document", "subvariant": "report", "example": "document" },
    { "category": "document", "subvariant": "research", "example": "research" },
    { "category": "document", "subvariant": "architecture", "example": "architecture" },
    { "category": "document", "subvariant": "code-review", "example": "code-review" },
    { "category": "document", "subvariant": "incident", "example": "incident-review" },
    { "category": "document", "subvariant": "guide", "example": "tutorial" },
    { "category": "dashboard", "subvariant": "metrics", "example": "dashboard" },
    { "category": "dashboard", "subvariant": "charts", "example": "visualization-catalog" },
    { "category": "dashboard", "subvariant": "statuses", "example": "layout-dashboard" },
    { "category": "answer", "subvariant": "choice", "example": "answer" },
    { "category": "answer", "subvariant": "questions", "example": "question-review" },
    { "category": "answer", "subvariant": "survey", "example": "response-workspace" },
    { "category": "presentation", "subvariant": "demo", "example": "presentation" }
  ]
}
```
