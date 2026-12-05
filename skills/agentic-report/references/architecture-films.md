# Teach an architecture through a concrete execution

An architecture film succeeds when its viewer can explain the components' responsibilities, trace a concrete operation through the real functions and locate the place to change. A clean export, a diagram with arrows or highlighted words proves none of those. For an instrumented code tour, read the explanation and its source first. Use measured beat observations in the Screencast delivery report. Repair the declared target or report a concrete unsupported assurance when evidence is missing.

For a PR, group the complete change by decisions. Choose an input that exercises each distinct mechanism. Introduce a class at its first relevant method: its caller, the event that caused the call, the state it owns and the recipient of its result. For an interface, name the concrete implementation selected in this path. End the chapter when the reader can find that call and predict the result. For an independent decision, start with a new question and example.

## Give the explanation something to do

Choose an operation the audience cares about, with an actual input, intermediate representation and result. For an edit, show which fields change and which owner keeps the original. For a read, show where its value comes from and which context resolves it. For an event, show who schedules it, what crosses the boundary and which consumer receives it. State what the event does and what it does not prove: notification is not completed rendering.

Carry the example through real file and function names. Show the pertinent arguments, returned value and stored form, rather than a type name alone. Distinguish a call edge, data flow, ownership and dependency; a connector labelled “next” cannot express all four. Include a file/function locator inside the filmed picture when the viewer needs to find that code; a source paragraph outside the target will not be filmed.

Use a diagram when topology, branching, containment, responsibility or causality matters. A list of independent components is better served by a list or table. A general box named “Model” under five paragraphs does not teach its storage, reads, mutation and event API. Give those paragraphs their corresponding changing representation, actual operation and result.

## Choose a view the reader can use

Start with the user's action and its visible outcome. Write for an engineer following the implementation. At the call that depends on existing architecture, briefly explain the unfamiliar responsibility or contract that makes the call intelligible. For instance, identify who owns the value or which implementation answers this request, then return to the concrete argument and result. Use the audience's stated knowledge to set the depth.

| Reader's question                          | View and reading direction                                                                                             |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| Who owns the state?                        | Group the stored value with its owner; keep callers outside the boundary.                                              |
| Who calls whom and gets the result?        | Follow a sequence down the page with stable participant columns and distinctly labelled calls and returns.             |
| Why does this input take a different path? | Place the tested predicate at the fork, label each exit with a concrete input, and carry both paths to their outcomes. |
| How can one object change over time?       | Draw its states with event-labelled transitions.                                                                       |
| Which fields change shape?                 | Align the input and output values, preserving field names and showing the changed values side by side.                 |

For example, a cache hit and miss may involve the same three participants. An ownership map alone hides why the database runs only on a miss. Keep the map as a locator, then show two reads with the same key and different cache contents. Label the call with the key, the return with its value, and put the actual conditional beside that fork. Include only operations the source confirms.

Align peers, group by responsibility, reserve one accent for the active path, and place each label on its own connection. Keep an object's name and position recognizable across views. When edges cross labels or multiple directions compete, split the question into two views sharing an anchor. Read every visible link at the intended size as a sentence with a sender, operation or value, and recipient. At each code excerpt locate the file and symbol, identify the caller on the map, follow the concrete input to the next owner, and show where the user sees the result.

For a standalone page, inspect both the compact and wide rendered views. The arrowhead, its label and the receiving component must remain legible together. Put source locators where a reader can use them while following the example.

## Match the question to the representation

| What an engineer needs to do                  | Source to author                                                              | What to keep visible                                                                                                               |
| --------------------------------------------- | ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Follow a request and its reply in order       | Native `diagram type="sequence"`                                              | Keep each participant on one lifeline. Label the call with its argument and the reply with the result.                             |
| Locate a service boundary or persistent owner | Grouped `diagram type="flow"` or `composition kind="ownership"`               | Group by responsibility. Draw only the neighbours needed for the scenario.                                                         |
| Determine which branch this input takes       | `composition kind="decision"`                                                 | Use a source object for the predicate and a result object for each outcome. Label each connection with the matching input.         |
| Trace the life of one object                  | `composition kind="lifecycle"`                                                | Name states as conditions that can hold; label transitions with the event that changes the state. Keep the same entity throughout. |
| Explain a changing payload                    | `pipeline` for several operations, `before-after` for a single transformation | Align corresponding fields and show an actual value at each boundary.                                                              |
| Look up many pairwise dependencies            | A Markdown table with matching row and column identifiers                     | Each cell answers one adjacency question. Extract a short path into a separate flow when order matters.                            |
| Read the implementation                       | `diagram-code` or a code object beneath the chosen view                       | Keep the caller, concrete argument and matching lines findable together.                                                           |

C4's component and dynamic diagrams distinguish responsibilities from runtime collaboration. Sequence and state notation distinguish ordered messages from legal transitions. A controlled comparison by Ghoniem, Fekete and Castagliola (2005, DOI 10.1057/palgrave.ivs.9500092) found node-link views consistently helpful for path finding in its tested graphs, while matrix views helped with many dense-graph lookup tasks. These choices depend on the question; the study does not supply a universal node-count cutoff for a code tour.

## Make the scene develop with the speech

At the spoken action, change the displayed fields, deliver the payload, reveal the branch or show the actual output. Focus the responsible code lines at the same paragraph anchor, then move the emphasis as the subject changes. A precise line focus or mark can be stronger than a stage camera orbit; use a camera or loupe when it makes the selected material readable. Combine them when they tell one event: value movement, receiving owner, corresponding call and dependent result.

Keep a recognizable identity across changes. One scene may hold the topology while a detail changes; another may expand the code to full width, follow a value along a pipeline or compare stored and returned forms. A right-hand detail pane is one arrangement, not the required layout of an architecture film. Change the staging when the viewer's question changes, while preserving names and meaningful visual landmarks.

Start engineering/code films with `midnight` and an explicit dark scheme unless the product, brand or requested look calls for another choice. Apply the same palette to the Report material and the Screencast layer. Keep syntax and labels readable in the settled shot; do not dim the operation the viewer must read. A real light UI keeps its truthful captured appearance inside the surrounding dark film.

## Keep displayed identifiers separate from spoken names

For a film with Russian synthesis, prepare every English class, method and other
technical name in Cyrillic phonetic spelling in the film's speech dictionary or
complete spoken variant. Preserve exact identifiers in Report code, labels and
captions. This preparation belongs to the narration source, not the displayed code.

Negative example: `CanvasStage` and `getSlideRenderId` are readable in the picture,
but their English spellings reach Russian synthesis unchanged. The method may be
correct, the diagram readable and its anchors synchronized while the narration is
hard to follow. Prepare the spoken names separately and verify the actual input text, audio key and measured duration from the build. A text preview confirms the prepared string; it does not establish
natural pronunciation. Do not add a second page-review process or per-word approvals.

## Use the expressive vocabulary deliberately

Do not reduce “avoid decoration” to “avoid effects.” Existing entrances, depth, transitions, waves, marks, loupes, action glides, thinking states and numerical animation give meaningful changes weight. A moving switch followed by its result explains an interaction. A queue losing its payload on delivery explains a boundary. Depth can separate layers, then settle for reading. Repeated drift behind unrelated narration explains nothing.

Useful staging alternatives are:

- **Action → response:** a pointer reaches the control, a click coincides with `overlay.actions`, its knob or list moves through `glide`, then a toast or changed result confirms the action. Use a real capture for actual product behavior; saved-page actions reconstruct an illustration.
- **Same object before and after:** open on the concrete result or defect, indicate its cause with a local mark and return to that same object after the operation. Keep its identity, rather than cutting from a generic problem card to a generic success card.
- **One cause, several representations:** reveal the common input and show the different outputs together or sequentially, with matching changes. The source remains recognizable while the viewer learns the distinction.

Adapt these combinations to the operation and audience. A combination illustrates a relationship; it does not prescribe the structure of the entire film.

## Buildable real-code example

The architecture-walkthrough example uses the actual Report composition model, browser renderer, page clock and Screencast speech bridge. It varies ownership, pipeline, before/after and diagram/code staging, moves a value, changes concrete bodies and focuses real lines with measured narration. The companion Screencast example's preparation helper records actual function results and object identities. Those example values illustrate this tool's behavior; they are not evidence of an unrelated product or a deep copy in its data model.

Adapt the operation, evidence and arrangement to the subject. A teaser may begin on a surprising result; a debugging explanation may reconstruct a failure; a code tour may follow a caller. Whole-interface orientation remains the specific requirement for interface material, not a story shape imposed on every architecture.

The native Report source is [architecture-walkthrough.md](../../../examples/directed-change-event/architecture-walkthrough.md). The Screencast package contains `example/architecture-walkthrough/prepare.mjs`, `story.md`, `SOURCE-MAP.md` and the build instructions. The page works by itself; the film binds its anchors to narration.

Use stable component definitions with named value slots and meaningful groups. Guide attention additively, then use code `annotate` notes for the actual operation, input and result. A note can identify the corresponding excerpt lines and link a receiving object; it expires on the measured `until` anchor when the scene returns to the map. The original fence and copy control remain unchanged. A call, returned data, event and ownership need their own connection meaning and label. The screen carries the causal explanation; speech interprets it without demanding simultaneous reading of several unrelated passages.
