---
title: A minute at the gate
language: en
theme: frost
extensions: [walk.yaml]
---

# A minute at the gate

A station is considering admitting passengers right at closing. Today arrival must be strictly earlier. Starting with an eight-minute wait and a four-minute walk, test a gate that closes in twelve minutes.

Try the equality case first. Then change only the initial condition.

:::island{name="compare-walk" hydrate="load" title="Can you catch the train? · illustrative model"}
Catch the train with a bus arriving in two or six minutes. Arrival at the gate takes six or ten minutes. Miss the train with an eight-minute wait. Twelve minutes is exactly closing time.
:::

Admitting passengers at closing changes the outcome only for an exact tie. The model assumes a clear path to the gate. A queue could erase that gain.
