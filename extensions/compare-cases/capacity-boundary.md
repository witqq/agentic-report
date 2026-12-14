---
title: The last free slot
language: en
theme: frost
extensions: [capacity.yaml]
---

# The last free slot

A reviewer suggests replacing `<=` with `<` in the admission rule. Try two running tasks in a pool of four. A pair arrives together. Is an exact fit allowed?

Try the equality case first. Then change only the initial condition.

:::island{name="compare-capacity" hydrate="load" title="Will both tasks start? · illustrative model"}
Start now with one or two running tasks. The totals are three and four. Enqueue both with three running tasks, since five exceeds four. This only predicts admission.
:::

Changing the comparison would leave two slots unused on an exact fit. Check whether a reserved slot was actually required before changing that policy.
