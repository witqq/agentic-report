---
title: Which test distinguishes the rules?
language: en
layout: dashboard
theme: frost
extensions: [parcel.yaml]
---

# Which test distinguishes the rules?

A test checks that a light parcel takes the standard conveyor and a heavy one takes the heavy conveyor. Would it catch a switch from a strict limit to an inclusive one?

Choose **Receive**. Try both rules at 9 kg, then at 11 kg. Find a weight that exposes the change.

:::island{name="parcel-route" hydrate="load" title="Illustrative model of parcel routing"}
At 9 kg both rules select Standard. Both select Heavy at 11 kg. Test 10 kg to catch the change. The strict test `kg < 10` fails at equality, so the router returns Heavy. The inclusive test `kg ≤ 10` passes and returns Standard.
:::

For another boundary, keep the inputs on either side and include the boundary itself. The delivery rules here are fictional.
