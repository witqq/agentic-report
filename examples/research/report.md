---
contractVersion: 2
title: Assisted authoring research synthesis
description: A research brief that connects method, evidence, comparison, and recommendation.
language: en
localizations:
  ru: report.ru.md
layout: mixed
theme: aurora
scheme: system
---

# Assisted authoring research synthesis

**Fictional sample.** A starter cut the median effort in half compared with blank Markdown. The task ended when a reviewer could open the page offline. We measured no maintenance work.

::::::section{title="Research frame" id="frame" nav="Question" recipe="hero"}
:::callout{kind="info" title="Research question"}
Which authoring route gives agents the shortest path to a portable, reviewable interactive page?
:::

{{include: partials/method.md}}
::::::

::::::section{title="Evidence model" id="evidence" nav="Evidence" recipe="evidence"}

![Research inputs converging into a recommendation](assets/evidence-map.svg){dark="assets/evidence-map-dark.svg"}

::::tabs{title="Evidence views"}
:::tab{label="Observed"}
Agents completed the declarative path without writing browser code or starting a server.
:::
:::tab{label="Constraints"}
The output had to remain offline, deterministic, accessible, and openable through `file://`.
:::
:::tab{label="Unknowns"}
Long-term adoption and maintenance cost require longitudinal evidence beyond this focused study.
:::
::::
::::::

::::::section{title="Comparison" id="comparison" nav="Comparison" recipe="metrics"}

:::::chart{type="bar" title="First useful artifact" description="Median number of work sessions before a reviewer could open the page offline." x-label="Authoring route" y-label="Work sessions"}
::::series{label="Median effort"}
::point{label="Declarative starter" value="3"}
::point{label="Blank Markdown" value="6"}
::point{label="Custom frontend" value="14"}
::::
:::::
::::::

::::::section{title="Interpretation and follow-up" id="interpretation" nav="Decision" recipe="story"}

:::disclosure{title="Read the validity limits" open="true"}
The comparison measures a bounded local task, not every publishing workflow. It supports the recommendation
only for portable static pages within the stated security boundary.
:::

:::decision{title="Prefer the declarative starter path"}
Use a starter when the intended page fits the package vocabulary. Escalate to a custom application only
when verified requirements exceed that vocabulary.
:::

:::steps{title="Extend the study"}

1. Replace the sample observation table with traceable session evidence.
2. Record exclusions and counterexamples before updating the recommendation.
3. Re-run the comparison after a meaningful authoring-contract change.
   :::
   ::::::
