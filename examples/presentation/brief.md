# Brief: presentation page

Category: `presentation`. Present a sequence of slides live or let the reader advance at their own pace.

These notes document the example and its sources. A new page can start directly from its material.

The category is a recommendation, not a limit: any directive, mode or effect of another category may appear on this page when the reader needs it.

| Dimension       | Question                                                                                                                             | Answer                                                                                                                                            | Source                        |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| `subvariant`    | Which kind of page within the category is this? `demo`, `pitch`, `update`, `lesson`.                                                 | `demo`                                                                                                                                            | inferred: a product demo deck |
| `audience`      | Who reads the page, and what do they already know?                                                                                   | Readers learning how Agentic Report works.                                                                                                        | inferred from the sample      |
| `reader-task`   | What must the reader be able to decide or do after reading?                                                                          | Understand what the package does and see it build a page.                                                                                         | inferred from the slides      |
| `material`      | What real material exists: screenshots, data, code, clips, quotes, documents?                                                        | A local product clip, code and a diagram.                                                                                                         | inferred from the files       |
| `language`      | Which languages does the page ship in?                                                                                               | English and Russian: `report.md` and `report.ru.md` carry the same content.                                                                       | inferred from the files       |
| `art-direction` | Which visual concept and theme fit the subject and the audience?                                                                     | The `midnight` theme; one idea per slide, a fade between slides.                                                                                  | inferred from the source      |
| `motion`        | How much motion suits the page: none, restrained or expressive?                                                                      | Slide transitions and step reveals only.                                                                                                          | inferred from the source      |
| `interactivity` | What does the reader do on the page: only read, filter and switch views, comment (Review Workspace), or answer (Response Workspace)? | Watches, and answers one question to the room in a `response` form.                                                                               | inferred from the slides      |
| `delivery`      | How is the page delivered: one file, a published directory, public or private?                                                       | One HTML file built with `agentic-report build`; the public site also serves it as a page. The clip ships in three encodings in directory output. | inferred                      |
| `setting`       | How will readers see the slides, live or at their own pace?                                                                          | Presented live or viewed independently.                                                                                                           | inferred from the slides      |
| `length`        | How many slides and how many minutes does it have?                                                                                   | About a dozen slides, a few minutes.                                                                                                              | inferred from the source      |

## Media

One row per file under `assets/`: where it came from and under which licence. Origin is `build-screenshot`, `screencast`, `diagram`, `photo`, `drawn`, `placeholder` (a stand-in for real material still to come, marked as such on the page), or `generated` with its reason in Source.

| File                         | Origin     | Source                                                                                       | Licence       |
| ---------------------------- | ---------- | -------------------------------------------------------------------------------------------- | ------------- |
| `assets/demo.h264.mp4`       | screencast | agentic-screencast 1.2.0, run `ar-u8-742ad97e` (protocol kept with the change that added it) | project (MIT) |
| `assets/demo.av1.mp4`        | screencast | the same run, AV1 encoding written by `agentic-screencast web`                               | project (MIT) |
| `assets/demo.vp9.webm`       | screencast | the same run, VP9 encoding written by `agentic-screencast web`                               | project (MIT) |
| `assets/demo.poster.jpg`     | screencast | frame eight seconds into the same recording                                                  | project (MIT) |
| `assets/demo.chapters.vtt`   | screencast | chapter track written by the same run                                                        | project (MIT) |
| `assets/reader.chapters.vtt` | screencast | chapter titles written for the reader page                                                   | project (MIT) |
| `assets/reader.captions.vtt` | screencast | descriptions of the silent clip written for the reader page                                  | project (MIT) |

## Unresolved content facts

One line per fact the page needs but nobody gave: a placeholder link, a missing number, a date to confirm.

- None.

## Checks switched off

One line per design check deliberately switched off for this page, in the form `- DR-RULE: reason`.
