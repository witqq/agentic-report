---
title: Which conveyor takes a 10 kg parcel?
language: en
localizations:
  ru: parcel.ru.md
extensions: [parcel.yaml]
---

# Which conveyor takes a 10 kg parcel?

The order asks the router to pick a conveyor. Choose **Compare** and predict what happens at exactly 10 kg. Then choose **Receive** and switch the dispatch rule.

Select **Router** to follow it on the way back. The middle arrow explains what crosses between the two sides.

:::island{name="parcel-route" hydrate="load" title="Illustrative model of parcel routing"}
An order sends a weight to the router. Under the strict rule the standard conveyor takes parcels below 10 kg. The inclusive rule also accepts 10 kg. Only the 10 kg parcel changes route. At 9 kg both return standard and at 11 kg both return heavy.
:::

The highlighted lines show where the two sides exchange a value. This example uses a fictional policy and pseudocode.
