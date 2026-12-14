# Compare cases

Give the reader a fixed starting case and let them change one condition. Show the rule before the result. For a fixed pair of images use the built-in `compare`. For a calculation or a sequence of decisions, pick a model below.

| Model                         | Entry and manifest                                                             | Two ways to explain it                                            |
| ----------------------------- | ------------------------------------------------------------------------------ | ----------------------------------------------------------------- |
| Total at or below a limit     | [capacity.html](capacity.html), [capacity.yaml](capacity.yaml)                 | [Batch admission](capacity.md), [exact fit](capacity-boundary.md) |
| Total strictly below a limit  | [walk.html](walk.html), [walk.yaml](walk.yaml)                                 | [Train connection](walk.md), [change of policy](walk-boundary.md) |
| States supplied by the author | [subscription.html](subscription.html), [subscription.yaml](subscription.yaml) | [Shared request](subscription.md), [ownership test](ownership.md) |

## Use a model

Copy this folder into your page directory as `extensions/compare-cases`. Add the chosen manifest to the primary frontmatter and give the reader the rule, the controls and a complete static answer. For example, with the supplied capacity data:

```markdown
---
extensions: [extensions/compare-cases/capacity.yaml]
---

# Will two more tasks fit?

Four slots are available. Choose the number already running and compare the totals.

:::island{name="compare-capacity" hydrate="load" title="Two tasks arrive together"}
Start both if one or two tasks are running. With three running, queue the pair.
:::
```

Build with `agentic-report build report.md`. The interactive view works offline. The Markdown answer appears during loading, in print and without scripts. Ask a prediction question separately if the answer must stay hidden.

## Change data

In the chosen HTML entry edit only the JSON inside `<script type="application/json" id="scenario">`. Keep the keys and change the values, including the interface text in `labels`. Encode literal less-than signs in strings as `\u003c` to keep text inside the JSON block. Use trusted local extensions. Leave the shared controller and stylesheet intact.

- **Limit.** Set a positive integer `limit`, one nonnegative integer `fixed` and at least three distinct nonnegative integers in `values`. Keep totals within safe integers and use one unit. The first input is fixed. The last alternative is selected initially. With `inclusive: true`, equality gives `yes`. With `false`, the same total gives `no`. For example, reserving the last free slot changes the answer when two running tasks and two incoming tasks fill four slots. Update the question, `boundary`, labels and static answer to match.
- **Process.** Set `rule`, ordered `stages` and `cases`. Each stage gives its label, unique moment name, starting second and explanation. Start at zero and use increasing times. Each case supplies a title and one row per stage, with detail followed by optional outcome and reason. Compare the first case with the remaining alternatives. These traces illustrate a policy. They cannot establish how a real program behaves.

For a second independent data set, duplicate the entry and manifest with a new name, entry path and matching example pages. Reuse the shared script and stylesheet. Check the boundary, a nearby input, returning to an earlier step and the print answer.

## Direct a recording

Use `hydrate="load"`. The host can locate `rule`, `baseline`, `alternative` and `explanation`. The reader keeps their choice while stepping backwards or forwards. An external seek restores the first and last cases at the requested step. The numerical stages are `inputs`, `combine` and `outcome` at 0, 3 and 6 seconds. Named moments override defaults. Keep them in order. A sampled box establishes placement only.
