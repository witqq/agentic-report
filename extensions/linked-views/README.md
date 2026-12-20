# Linked views

[Parcel routing](parcel.md) follows a request and its reply in English and [Russian](parcel.ru.md). [Boundary test](boundary.md) asks which input reveals a change to the rule.

Use a diagram to show a fixed relationship. Use this model when the reader needs to vary the input or the rule at the same step. Choose video when the duration of an operation or the pace of a demonstration matters.

## Try a boundary

Run `agentic-report build parcel.md` here and open the output. Choose **Compare** with 10 kg selected. Switch between **Strict limit** and **Limit included**. The highlighted condition changes while the route is still pending. Predict the answer, then choose **Receive**.

Select **Router** and step back to **Compare**. The selection follows the participant to the other side. Choose the middle arrow for the reason behind the transfer. For 9 kg both rules return Standard, for 11 kg both return Heavy. Only 10 kg changes from Heavy under `<` to Standard under `≤`.

## Put it on a page

Find `parcel-route` in `agentic-report examples --json`. Copy this folder under your source root as `extensions/linked-views`. Keep [parcel.yaml](parcel.yaml), [parcel.html](parcel.html), [model.js](model.js) and [model.css](model.css) together.

```markdown
---
extensions: [extensions/linked-views/parcel.yaml]
---

# Does the limit include 10 kg?

Choose a rule and follow the weight from Order to Router and back.

:::island{name="parcel-route" hydrate="load" title="Parcel routing with two fictional rules"}
Router sends 9 kg to the standard conveyor and 11 kg to the heavy conveyor under either rule.
At 10 kg the strict rule returns Heavy and the inclusive rule returns Standard.
:::
```

The Markdown body appears during loading, in print and without scripts. Keep it complete when adapting the scenario. Describe real systems from verified source code or observed runs. The supplied policy and pseudocode are illustrative.

## Adapt the example

Change the scenario in [parcel.html](parcel.html). The controller and stylesheet can stay the same.
The page supplies the language at startup. Edit the paired labels and both Markdown answers together.
Code identifiers stay the same when the reader switches languages.

- For services, trace a client sending a request and the server returning a status. For a process, follow a claim from intake to review and back with a decision. For an algorithm, show the caller, the function it calls and the returned value. Replace code with short process steps where appropriate.
- Give each participant a stable lowercase ID, a title and a role. Each step names two distinct participants in transfer order with `from` and `to`. Reverse them on the reply. Use a unique moment name and increasing start times in seconds, starting at zero.
- A rule version provides a listing per participant in `code` and one trace per input in `cases`, in input order. Build those traces from your rule, as `version` does here, or supply observed states. Each trace has one row per step. In each row `lines` selects two one-based line numbers in transfer order and `values` follows the field order. Supply the transferred value in `link`, its explanation in `reason` and the current outcome in `result`.

## Record the same page

Give Agentic Screencast the built page. The Report island bridge restores the authored choices at each seek, independently of earlier clicks. Set `record.version` and `record.input` to zero-based indices. A step can replace the whole `record` object. Optional `detail` selects sender (0), transfer (1, default) or receiver (2).

The page clock uses `renderAt` with `request`, `decide` and `receive` starting at 0, 3 and 6 seconds. When sampling through `sample`, named moments override these start times. Keep them in order. An active line can be followed by participant ID, so `line-router` moves with Router on the reply. Use `code-router` for its whole listing. Substitute the other participant's ID to follow that side.

The role targets are `map`, `source`, `link`, `receiver`, `detail`, `values` and `result`. A returned box tells you where a target is. Inspect the actual frame to check its text. Seek back from Receive to Compare and check that the previous route has disappeared.
