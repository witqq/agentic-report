---
name: agentic-report
description: Build or revise a local HTML page in Markdown. Use for landing pages, visual stories, reports, research, diagrams, code reviews, dashboards, forms, slides and local discussion with Codex. Delivers an offline file or folder. Remote hosting, collaborative editing, deployment and custom application development are outside this skill.
license: MIT
metadata:
  version: '0.23.0'
  homepage: https://agentic-report.witqq.dev/
  compatibility: Node.js 24.18.0 or newer. The first npx run needs registry access. Optional snapshots need Playwright and Chromium.
---

# Agentic Report

Start from what the person asked for and the material already available. Deliver one considered page. Ask only when a missing decision affects the outcome and the sources cannot resolve it. A parent assignment supplies its audience, scope, return format and review conditions. Keep decisions already made.

## Get to a useful page

**Create.** Write `report.md` in the working folder. Write a `# Heading` and a paragraph. A frontmatter `title` names the page in the browser. The heading introduces it to the reader. Keep local assets beside it. Use the installed matching CLI, or this pinned command from the project folder.

```sh
npx --yes agentic-report@0.23.0 build ./report.md --output ./page.html --json
```

For a starting layout, `init ./my-page --starter landing` creates a new folder. Choose `document`, `landing`, `dashboard`, `answer` or `presentation` by the reader’s task. Replace sample material and remove unused translations. [Examples by purpose](references/playbook.md) are starting points. Use [Markdown and directives](references/compose.md) with local assets. The compiler handles layout and interaction.

**Continue or correct.** Read the existing source and the affected evidence. Preserve unrelated work. For a selected scene use `inspect report.md --composition boundary --at b2+1`. Its addresses and states come from the source. Check actual placement in a browser. Rebuild and inspect the changed passage in context. Add `--since previous.html` if a comparison is useful and removed text is safe to include.

**Discuss locally.** Only for a living document, launch `serve ./my-page --human` from the author’s Codex session. [Local discussion](references/process.md#live-local-document) attaches to this session by default and stores private state. A separate agent requires an explicit request. Use ordinary `build` for the file to share.

## Write for a person who has not seen the conversation

What question brings them here? For a lookup give the answer in the heading or opening. To explain a surprising result, start with the actual puzzle. Why can twenty prints cost less than nineteen? The new rate applies to every print, so the whole batch becomes cheaper at the threshold. Give the fact, show why it leads to the conclusion, then use something familiar from this paragraph to introduce the next.

If the thread breaks, name each adjacent paragraph’s point. Supply the missing reason, move the new term nearer its definition or cut a repeated claim. Edit the specific passage in this draft. Preserve precise terms, sources, uncertainty and the author’s own voice. See [worked revisions](references/prose.md), [English](references/prose-en.md), [Russian](references/prose-ru.md) and [Russian typography](references/typography-ru.md).

## Choose what readers should see

Let the material shape the first screen. A photograph can take the whole opening of a story. A decision page can start with one number and the evidence that makes it useful. Choose scale, rhythm and a [visual direction](references/art-direction.md) before filling the page with components. Use [themes](references/themes.md) for contrast and [assets](references/assets.md) for provenance and permissions.

For a mechanism, keep the input, responsible operation and result visible together. [Architecture](references/architecture.md) connects actual code to its caller. [Compositions](references/directed-scenes.md) let readers revisit steps. [Directing](references/directing.md) and [combinations](references/combinations.md) show how to coordinate changes. For a chart label units and distinguish a missing `point` (`missing="true"`) from a measured `value="0"`.

If movement matters, [choose a role and place for video](references/compose.md#show-a-recording). Use a ready clip or pass the page goal and permitted material to the Agentic Screencast skill for a new one. Keep the essential information readable without playback. The tools work independently.

From this skill folder, `node scripts/craft.mjs balance` or `node scripts/craft.mjs "кто кого вызывает"` returns a choice, a common mistake, an example and syntax. Use the [question map](references/knowledge.md), [vocabulary](references/vocabulary-use.md) or [atlas](references/atlas.md) when needed. `examples --json` lists installed sources, including `companions`. Run the [gallery builder](scripts/build-atlas.mjs) with `--out ./gallery` and open `gallery/index.html`. Move the whole folder to keep links between examples and their sources working. For exact support see [catalog](references/catalog.md), `describe` or `schema --scope directives`. Use a declared [extension](references/extensions.md) for genuinely custom work.

## Deliver or check

Open the result from disk where possible. Try the action that matters. Inspect risky views such as a dense table on a phone or a changing scene with reduced motion. For a requested snapshot use `npx --yes -p agentic-report@0.23.0 -p playwright@1.66.0 agentic-report snapshot ./report.md --out ./shots --widths 390,1440`. See [process](references/process.md) for browser setup, private builds, delivery and targeted verification. [Design advice](references/design-rules.md) helps resolve visible problems. No separate brief, checklist, variations or review round are required for an ordinary request.

Return the artifact path, the key result and relevant limitations. Use `--format directory` for larger media and deliver the whole folder. For a requested comparison to a build, `node scripts/handover.mjs ./report.md --artifact ./page.html` checks the HTML only. Add `--code` for an explicit syntax colour check. The separate [strict workflow](references/process.md#strict-review) uses `init --brief` and `handover.mjs --strict`. When asked only to assess an existing page, report concrete issues and their effect within that scope.
