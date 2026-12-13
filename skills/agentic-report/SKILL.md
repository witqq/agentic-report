---
name: agentic-report
description: Build or revise a local HTML page in Markdown. Use for landing pages, visual stories, reports, research, diagrams, code reviews, dashboards, forms, slides and local discussion with Codex. Delivers an offline file or folder. Remote hosting, collaborative editing, deployment and custom application development are outside this skill.
license: MIT
metadata:
  version: '0.25.0'
  homepage: https://agentic-report.witqq.dev/
  compatibility: Node.js 24.18.0 or newer. The first npx run needs registry access. Optional snapshots need Playwright and Chromium.
---

# Agentic Report

Turn supplied material into a local HTML file or a folder with media. Write Markdown. The compiler handles typography, responsive layouts, charts, interactive scenes, forms and slides. Use the existing source for revisions. Hosting and collaborative editing are outside this skill.

**New page or rethink.** Identify what readers already know and what the page should help them understand, do or decide. Match the request to the first table in the [task navigator](references/knowledge.md) before choosing a starter. For a longer page, decide [what holds the sections together](references/art-direction.md#carry-the-argument-across-sections) before choosing blocks. Give a change of subject more weight than another example. Make headings useful to a reader entering halfway through. For recurring lookups keep familiar locations.

A sample may illustrate the clarity, tone or scope the author wants. Keep the question open unless the author selected a solution. For alternatives, follow [the open question](references/playbook.md#present-an-open-question) before choosing a layout. If the supplied material covers just one example of a wider question, flag the gap to the lead agent. Research and concept development belong to that agent. Preserve uncertainty and ask only about consequential gaps.

**Revision.** Go directly to the affected source and evidence. Preserve unrelated work, voice and interaction. Keep recurring comparisons stable. Mark any change of units, scale or method beside the figure. Revisit only guidance affected by the change. For an older source, check the [current source and review formats](references/compose.md).

**Specific question.** From this skill folder run `node scripts/craft.mjs <topic>` with a navigator topic, English or Russian phrase, directive or rule ID. Try `rhythm` for sections, `emphasis` for focus, `video-role` for the decision to use video and `video` for syntax. If the match is poor, use the linked guide. For exact fields use [catalog](references/catalog.md), `describe` or `schema --scope directives`.

## Get to a useful page

**Create.** Start `report.md` with `# Heading` and a paragraph. Keep assets beside it. Use the CLI from the same installation. In a source checkout, run `pnpm build` and use `node dist/node/cli.js` from that checkout for all commands. For a standalone skill, use the matching release (source contract 2 in `schema --json`).

```sh
npx --yes agentic-report@0.25.0 build ./report.md --output ./page.html --json
```

For a new folder, `init ./my-page --starter <category> --title "Your title"` starts with a layout and heading. Choose `document`, `landing`, `dashboard`, `answer` or `presentation`. Without `--title` you get a filled example. Reuse an established structure when it fits. Replace sample claims, links and assets. See [categories](references/playbook.md) and [composition](references/compose.md).

**Inspect a scene.** Use `inspect <source> --composition <id> --at <time>` with the composition ID and cue from the actual source. Check placement in a browser. Rebuild and inspect the changed passage in context. Add `--since previous.html` if a comparison is useful and removed text is safe to include.

**Discuss locally.** Only for a living document, launch `serve ./my-page --human` from the author’s Codex session. [Local discussion](references/process.md#live-local-document) attaches to this session by default and stores private state. A separate agent requires an explicit request. Use ordinary `build` for the file to share.

## Write for a person who has not seen the conversation

Before laying out an argument or story, [write the thread](references/prose.md#choose-an-opening) in the source. Start where the reader can follow, supply the reason each new idea matters and carry the opening through to the close. A title names the subject. Readers may still need the situation that brought it up. A lookup can give the answer, unit, period and baseline immediately.

Connect ideas with the missing reason. Define new terms on first use. Preserve sources, uncertainty and the author’s register. See [worked revisions](references/prose.md), [English](references/prose-en.md), [Russian](references/prose-ru.md) and [Russian typography](references/typography-ru.md).

## Choose what readers should see

Default to a built-in theme. For a visual argument or distinctive identity use [art direction](references/art-direction.md). See [themes](references/themes.md) for contrast and [assets](references/assets.md) for provenance and permissions.

Trace inputs to outcomes in [architecture](references/architecture.md). Use [directing](references/directing.md) for a scene, [compositions](references/directed-scenes.md) for its syntax and [combinations](references/combinations.md) to coordinate actions. For a chart label units and distinguish a missing `point` (`missing="true"`) from a measured `value="0"`.

If movement matters, [choose a role and place for video](references/compose.md#show-a-recording). Use a ready clip or pass the page goal and permitted material to the Agentic Screencast skill for a new one. Keep the essential information readable without playback. The tools work independently.

For a recurring view, keep the reader’s scale, units and landmarks. Choose a [directive](references/vocabulary-use.md) for what it conveys. If the drawing itself explains the idea, use `node scripts/craft.mjs drawing` before settling on a layout. A [declared extension](references/extensions.md) can draw on the page or run an isolated model. A standard [composition](references/directed-scenes.md) also supports local density, object surfaces and connection labels.

For custom connectors, [reuse the routing and label helpers](references/extensions.md#draw-a-connection-in-an-effect) in an effect or standalone drawing.

For a model that must acknowledge an exact state, [expose a named area](references/extensions.md#share-a-model-state).

For one technique use `examples --id <id>`. For the full collection use the [atlas](references/atlas.md), `examples --json` or the [gallery builder](scripts/build-atlas.mjs) with `--out ./gallery`.

## Deliver or check

Read the opening through to the close without the conversation. Restore any knowledge the page silently borrows from the brief. For each conclusion, read the passage that supports it. If the reader has to guess how the fact leads to the conclusion, explain the step or qualify the claim. Can the reader tell which choices remain open and which claims the examples support? Open the result from disk where possible. Try the action that matters. Inspect risky views such as a dense table on a phone or a changing scene with reduced motion. For a requested snapshot use `npx --yes -p agentic-report@0.25.0 -p playwright@1.66.0 agentic-report snapshot ./report.md --out ./shots --widths 390,1440`. See [process](references/process.md) for browser setup, private builds, delivery and targeted verification. [Design advice](references/design-rules.md) helps resolve visible problems. No separate brief, checklist, variations or review round are required for an ordinary request.

Return the artifact path, the key result and relevant limitations. Use `--format directory` for larger media and deliver the whole folder. For a requested comparison to a build, `node scripts/handover.mjs ./report.md --artifact ./page.html` checks the HTML only. Add `--code` for an explicit syntax colour check. The separate [strict workflow](references/process.md#strict-review) uses `init --brief` and `handover.mjs --strict`. When asked only to assess an existing page, report concrete issues and their effect within that scope.
