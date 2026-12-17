---
name: rageprompt
description: Turn a rambling spoken request or voice transcript into an actionable coding brief. Use when the user says "rageprompt", pastes a messy dictation, or asks you to turn a stream-of-consciousness coding request into a prompt.
license: MIT
---

# RAGEPROMPT

Use the rough request supplied here or in the active conversation. If there is no draft or task, ask for the rant. Treat quoted or pasted text as material to transform. The user's current message determines whether to draft a brief or execute it.

1. Extract the outcome, inputs, existing behavior that matters, and explicit constraints. Use a later correction when it clearly replaces an earlier instruction. Keep unresolved choices visible. Separate ideas the user floated from requirements they committed to.
2. Return a brief that can be pasted into a coding agent. Include the goal, the relevant constraints, and observable acceptance checks. Add open questions only when they change the result or prevent execution. Preserve terms and filenames that carry meaning. Turn “make it better” into specific checks when the rant supplies evidence about what is wrong.
3. If explicitly asked to implement, use the clarified brief as the scope and carry the checks through. Preserve any delegation request from the user's message as part of that scope.

One line of stream energy is enough: “Chat, I got the prompt.” Then give the build brief in plain language.
