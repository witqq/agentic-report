---
contractVersion: 1
title: Delivery control room
description: A current operational view of release throughput, quality, and accountable follow-up.
language: en
localizations:
  ru: report.ru.md
layout: dashboard
theme: blueprint
scheme: dark
---

# Delivery control room

**Fictional sample.** All 137 checks passed. The release team still has to publish the package.

::::::section{title="Current delivery signal" id="signal" nav="Now" recipe="metrics"}
::::cards
:::card{title="Build health" status="good"}
**137 of 137**

137 focused checks passed in the current environment.
:::
:::card{title="Browser routes" status="good"}
**Covered**

Desktop and mobile artifacts open through `file://`.
:::
:::card{title="Package journey" status="watch"}
**Verified locally**

We installed the archive in an empty project and built a working page.
:::
:::card{title="Open blockers" status="good"}
**0**

No known issue blocks this release.
:::
::::
::::::

::::::section{title="Throughput and queue" id="throughput" nav="Throughput" recipe="evidence"}

::::chart{type="line" title="Accepted work by checkpoint" description="Accepted work increased across four checkpoints while remaining within the same release boundary." x-label="Checkpoint" y-label="Accepted items"}
:::series{label="Accepted"}
::point{label="C1" value="8"}
::point{label="C2" value="13"}
::point{label="C3" value="19"}
::point{label="C4" value="26"}
:::
::::

:::filter{title="Filter workstreams" placeholder="Search owner or state"}

- Compiler — owner: Core — state: accepted
- Browser behavior — owner: Runtime — state: accepted
- Starter portfolio — owner: Product — state: active
- Publication — owner: Release — state: external
  :::

:::toggle{title="Optional release detail" label="Show external release boundary" default="off"}
Push, npm publication, deployment, and credential use are not implied by a locally verified candidate.
:::
::::::

::::::section{title="Risk distribution" id="risk" nav="Risk" recipe="rail"}

::::chart{type="pie" title="Remaining review time (%)" description="The team plans to spend 45% of its remaining review time on documentation."}
:::series{label="Review time (%)"}
::point{label="Documentation" value="45"}
::point{label="Packaging" value="30"}
::point{label="Browser review" value="25"}
:::
::::

:::callout{kind="warning" title="Use live evidence"}
Replace these sample signals with values from reproducible checks. Never turn an unknown into a green state.
:::
::::::
