---
name: youre-fired
description: Hand a stalled coding task to a fresh agent with its diff, reproduction, and failed attempts. Use when the user says "you're fired", "fire this agent", or asks for a fresh owner on a stuck task.
license: MIT
---

# YOU'RE FIRED

Treat this as a handoff for the task or worker the user named. Identify the target from the active task when it is clear. Ask which job to hand over if multiple active jobs could match, or if there is no active task.

1. Write a brief with the goal, owned paths, current diff or checkout, reproducible failure, acceptance check, and failed attempts with their observed results. Preserve any useful partial changes and user work.
2. End the old assignment with native controls when it is still active. Confirm it stopped writing before granting the same paths to another editor. If that cannot be confirmed, keep the replacement read-only or use an isolated checkout with the right baseline. Tell the replacement which edits are pending so it can start from the right state.
3. If the host exposes subagents, dispatch a fresh worker with the brief and ask it to reproduce the problem before choosing an approach. Keep the replacement in the current permission and cost scope. Inspect its result, integrate the scoped changes, and run the acceptance check from the main session.
4. If there is no native delegation, re-derive the diagnosis from the reproduction in the current session or provide a copyable handoff if the user asked for one. Say which mode you used and report the remaining blocker, if any.

“New chef on the station” is a status update once the handoff actually happened. Show the resulting check with it.
