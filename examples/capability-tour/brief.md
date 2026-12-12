# Brief: document page

Category: `document`. Explain a finding, a system or a procedure so the reader can check and act on it.

These notes document the example and its sources. A new page can start directly from its material.

The category is a recommendation, not a limit: any directive, mode or effect of another category may appear on this page when the reader needs it.

| Dimension       | Question                                                                                                                             | Answer                                                                                                                                                                                                                                                                      | Source                                                            |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `subvariant`    | Which kind of page within the category is this? `report`, `research`, `architecture`, `code-review`, `incident`, `guide`.            | `guide`                                                                                                                                                                                                                                                                     | inferred from the request: a tour of techniques with their source |
| `audience`      | Who reads the page, and what do they already know?                                                                                   | Agents and people who write agentic-report pages and want to see a technique working before they copy it.                                                                                                                                                                   | request                                                           |
| `reader-task`   | What must the reader be able to decide or do after reading?                                                                          | Find the technique they need, see it work on a coherent page, and copy the Markdown shown under it.                                                                                                                                                                         | request                                                           |
| `material`      | What real material exists: screenshots, data, code, clips, quotes, documents?                                                        | A fictional JSON export (`data/network.json`), a drawn map in two schemes, a clip recorded from the companion page `screens.md`, a theme written by `agentic-report theme`.                                                                                                 | inferred from the files                                           |
| `language`      | Which languages does the page ship in?                                                                                               | English and Russian: `report.md` and `report.ru.md` carry the same content; the companion and the notice editions too.                                                                                                                                                      | request                                                           |
| `art-direction` | Which visual concept and theme fit the subject and the audience?                                                                     | A field guide to a fictional coastal station network in its own brand theme, `kestrel-theme.yaml`, generated from two brand colours over `daylight`: chestnut accent, slate eyebrows, no decorative surfaces.                                                               | request                                                           |
| `motion`        | How much motion suits the page: none, restrained or expressive?                                                                      | Expressive: the page shows the motion techniques themselves (swap, typing, mark, count-up, zoom, a played scene, a scroll scene, spotlight), each in its own chapter (`:mark` twice, as a section allows), with no chapter entrances; the companion page adds one `:count`. | request                                                           |
| `interactivity` | What does the reader do on the page: only read, filter and switch views, comment (Review Workspace), or answer (Response Workspace)? | Reads, opens disclosures and tabs, replays the scene, opens wide blocks full screen, plays the clip.                                                                                                                                                                        | inferred from the source                                          |
| `delivery`      | How is the page delivered: one file, a published directory, public or private?                                                       | One HTML file built with `agentic-report build`; the public site also serves it with the companion and the notice editions as pages.                                                                                                                                        | request                                                           |
| `depth`         | Does the reader need the conclusion only, or the full evidence behind it?                                                            | Each chapter: the result first, then its full source.                                                                                                                                                                                                                       | inferred from the order                                           |
| `review`        | Will someone review the page in place and hand notes back?                                                                           | No.                                                                                                                                                                                                                                                                         | inferred from the manifest                                        |

## Media

One row per file under `assets/`: where it came from and under which licence. Origin is `build-screenshot`, `screencast`, `diagram`, `photo`, `drawn`, `placeholder` (a stand-in for real material still to come, marked as such on the page), or `generated` with its reason in Source.

| File                                | Origin           | Source                                                                                                                               | Licence       |
| ----------------------------------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ------------- |
| `assets/coast.svg`                  | drawn            | drawn for this page: a fictional coast with stations K1–K6, light scheme                                                             | project (MIT) |
| `assets/coast-dark.svg`             | drawn            | dark-scheme variant of `assets/coast.svg`, the same drawing in dark colours                                                          | project (MIT) |
| `assets/film/season.h264.mp4`       | screencast       | H.264 encoding and the `season.web.json` manifest for the English companion page `screens.md`, 1280×720, Agentic Screencast 1.3.0    | project (MIT) |
| `assets/film/season.av1.mp4`        | screencast       | AV1 encoding of the same film, written by `agentic-screencast web`                                                                   | project (MIT) |
| `assets/film/season.vp9.webm`       | screencast       | VP9 encoding of the same film, written by `agentic-screencast web`                                                                   | project (MIT) |
| `assets/film/season.poster.jpg`     | screencast       | first frame of the same film as JPEG, written by `agentic-screencast web`                                                            | project (MIT) |
| `assets/film/season.poster.webp`    | screencast       | first frame of the same film as WebP, written by `agentic-screencast web`                                                            | project (MIT) |
| `assets/film/season.thumbs.jpg`     | screencast       | thumbnail sprite of the same film, written by `agentic-screencast web`                                                               | project (MIT) |
| `assets/film/season.thumbs.vtt`     | screencast       | thumbnail track of the same film, written by `agentic-screencast web`                                                                | project (MIT) |
| `assets/film-ru/season.h264.mp4`    | screencast       | H.264 encoding and the `season.web.json` manifest for the Russian companion page `screens.ru.md`, 1280×720, Agentic Screencast 1.3.0 | project (MIT) |
| `assets/film-ru/season.av1.mp4`     | screencast       | AV1 encoding of the same film, written by `agentic-screencast web`                                                                   | project (MIT) |
| `assets/film-ru/season.vp9.webm`    | screencast       | VP9 encoding of the same film, written by `agentic-screencast web`                                                                   | project (MIT) |
| `assets/film-ru/season.poster.jpg`  | screencast       | first frame of the same film as JPEG, written by `agentic-screencast web`                                                            | project (MIT) |
| `assets/film-ru/season.poster.webp` | screencast       | first frame of the same film as WebP, written by `agentic-screencast web`                                                            | project (MIT) |
| `assets/film-ru/season.thumbs.jpg`  | screencast       | thumbnail sprite of the same film, written by `agentic-screencast web`                                                               | project (MIT) |
| `assets/film-ru/season.thumbs.vtt`  | screencast       | thumbnail track of the same film, written by `agentic-screencast web`                                                                | project (MIT) |
| `assets/season-poster-dark.webp`    | build-screenshot | the first screen of the English `screens.md` in the dark scheme, 1280×720, the dark poster of `assets/film`                          | project (MIT) |
| `assets/season-poster-dark.ru.webp` | build-screenshot | the first screen of the Russian `screens.ru.md` in the dark scheme, 1280×720, the dark poster of `assets/film-ru`                    | project (MIT) |

## Pages beside this one

- `screens.md`, `screens.ru.md`: the companion page with `layout: screens`, because a page takes one layout.
- `edition-1.md`, `edition-2.md` and their `.ru.md` entries: two editions of a service notice. The public site
  builds the second with `--since` the first; an example is built from its source alone, so this page links
  to the pair instead of carrying a change layer.

## Unresolved content facts

One line per fact the page needs but nobody gave: a placeholder link, a missing number, a date to confirm.

- Kestrel, its stations, sites, readings, dates and the harbour are invented for this page; the page says so in its introduction.
- The links to `screens/index.html`, `edition-1/index.html` and `edition-2/index.html` resolve on the public site; a copy built alone has no such pages beside it.

## Checks switched off

One line per design check deliberately switched off for this page, in the form `- DR-RULE: reason`.
