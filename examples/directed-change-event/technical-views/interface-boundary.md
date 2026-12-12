---
title: A default crosses an interface
language: en
layout: dashboard
scheme: dark
motion: expressive
topbar: false
attribution: false
---

# A default crosses an interface

A reader chose zero rows and got twelve. The form sent the right number. The adapter that prepares the table treated zero as a missing limit and substituted its default. Compare both interpretations below.

:::::composition{id="contract-change" title="One request, two interpretations" kind="before-after"}
:::object{id="input" title="Request field" role="source"}
`limit = 0`
:::
:::object{id="prior" title="Prior adapter" role="result"}
`limit || 12` gives **12** for zero. The reader sees twelve rows.
:::
:::object{id="current" title="Current adapter" role="result"}
`limit ?? 12` keeps **0**. All rows stay hidden.
:::
::cue{at="0" action="connect" target="input" to="prior" relation="data" value="limit"}
::cue{at="0" action="connect" target="input" to="current" relation="data" value="limit"}
::cue{at="b1@prior" action="trace" target="input" to="prior" duration="0.8" effect="beam"}
::cue{at="b2@current" action="trace" target="input" to="current" duration="0.8" effect="packet"}
::cue{at="b3@missing" action="replace" target="input" value="limit = 0 · Compare below. If omitted, both return 12."}
::cue{at="b3@missing" action="compare" target="prior" to="current"}
:::::

| Field sent | Prior result | Current result |
| ---------- | -----------: | -------------: |
| `0`        |           12 |              0 |
| Omitted    |           12 |             12 |

A test with an omitted field passes in both versions. Sending zero reveals which contract the adapter follows.
