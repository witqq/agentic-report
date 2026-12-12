---
title: Why did K7 take nine minutes?
language: en
theme: blueprint
---

# Why did K7 take nine minutes?

K7 took 9 minutes. The printer ran for only 2 of them. Where did the other 7 go?

This workshop log is fictional. Each column covers the next whole minute. The cutter can take one job at a time.

:::table{layout="scroll"}

| Station | 9:00 | :01 | :02 | :03 | :04    | :05    | :06    | :07 | :08 |
| ------- | ---- | --- | --- | --- | ------ | ------ | ------ | --- | --- |
| Printer | K7   | K7  | K8  | K8  | —      | —      | —      | —   | —   |
| Cutter  | K6   | K6  | K6  | K6  | K6     | K6     | K6     | K7  | K7  |
| Waiting | —    | —   | K7  | K7  | K7, K8 | K7, K8 | K7, K8 | K8  | K8  |

:::

At 9:02 the printer released K7 and started K8. The cutter was still busy with K6. K7 waited five minutes and spent the last two on the cutter. “—” means idle. All stations use the same clock.

## Was K7 typical?

| Job | Print (min) | Wait (min) | Cut (min) | Total (min) |
| --- | ----------: | ---------: | --------: | ----------: |
| K1  |           2 |          0 |         2 |           4 |
| K2  |           2 |          1 |         2 |           5 |
| K3  |           2 |          0 |         2 |           4 |
| K4  |           2 |          0 |         2 |           4 |
| K5  |           2 |          1 |         2 |           5 |
| K7  |           2 |          5 |         2 |           9 |

The table includes only jobs with the same print and cut time. K7 waited longer than the other five. The log shows where this delay occurred. It cannot tell us whether the workshop usually needs another cutter.

:::disclosure{title="Why 09:02 can look like 09:00"}
One export stores the offset from nine in seconds. A value of `120` means 2 minutes. If an importer treats it as milliseconds and drops fractional minutes, the recorded wait appears to start two minutes early. Check the original unit before combining logs.
:::
