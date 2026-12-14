---
title: Will both tasks start?
language: en
theme: frost
extensions: [capacity.yaml]
---

# Will both tasks start?

An executor has four slots. For a batch of two, try `running + batchSize <= slots`. It runs the whole batch now if that condition holds. Otherwise it queues the batch. Compare one, two and three occupied slots. No other arrivals or completions during admission.

Predict the outcome before you reveal it. The solid bar shows the input. Hatching adds the fixed amount. The vertical mark is the limit.

:::island{name="compare-capacity" hydrate="load" title="Will both tasks start? · illustrative model"}
Start now with one or two running tasks. The totals are three and four. Enqueue both with three running tasks, since five exceeds four. This only predicts admission.
:::

## What happens later?

The condition governs admission. To predict the start time of queued work we would also need the scheduling policy and a completion time.
