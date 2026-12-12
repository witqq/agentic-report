# Explain architecture through a concrete operation

Give a reader a way to trace an operation through the actual code and locate the place to change. Check the cause against the source before choosing what to emphasize.

For a PR, group the complete change by decisions. Choose an input that exercises each distinct mechanism. Introduce a class at its first relevant method: its caller, the event that caused the call, the state it owns and the recipient of its result. For an interface, name the concrete implementation selected in this path. End the chapter when the reader can find that call and predict the result. For an independent decision, start with a new question and example.

## Give the explanation something to do

Choose an operation the audience cares about, with an actual input, intermediate representation and result. For an edit, show which fields change and which owner keeps the original. For a read, show where its value comes from and which context resolves it. For an event, show who schedules it, what crosses the boundary and which consumer receives it. State what the event does and what it does not prove: notification is not completed rendering.

Carry the example through real file and function names. Show the pertinent arguments, returned value and stored form, rather than a type name alone. Distinguish a call edge, data flow, ownership and dependency; a connector labelled “next” cannot express all four. Name the file and function beside the excerpt so the reader can find the complete code.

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

## Make the change easy to follow

Keep labels and exact identifiers stable. Use a named slot for the changing value. For a long method, put the code below the map so the text can use the full width. For a short expression, leave the input and both outcomes alongside it. Give the active condition an additive mark and keep its neighbours readable. A copy keeps the source value after arrival, while a transfer empties it. A moving highlight alone establishes neither.

## Buildable real-code example

Find `directed-code-execution/report.md` with `examples --json`. Its functions come from the installed composition model. Match the return statement to the actual arguments and the resulting address. `lineStart` keeps the original location. An `annotate` cue can point at a receiving object without changing copied text.

For a larger example, find `directed-change-event/architecture-walkthrough.md` among the companions. Inspect the objects in each composition and use [the scene reference](directed-scenes.md) for interactions. These examples establish how Report handles the supplied values. A claim about another application needs that application’s evidence.
