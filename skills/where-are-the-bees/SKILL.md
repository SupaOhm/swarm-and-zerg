---
name: where-are-the-bees
description: Report the current status of a swarm from real subagent activity and workspace evidence. Use when the user asks "where are the bees", "are they cooking", or wants to know what agents are doing, what is blocked, and what has landed.
license: MIT
---

# WHERE ARE THE BEES?

Answer as a read-only status check for the current task or the run the user names. Use worker handles and assignments already in context, any native status view, and recent tool results. Check the workspace or test output when that can distinguish a reported result from an integrated one. Use nonblocking checks for active work.

- Lead with the observed state, such as “Two bees cooking, one blocked.” Only count workers you can identify. When a worker's live status is unavailable, show its last known activity and label the status unknown.
- If there are multiple workers, give one line per worker with its task and state. Distinguish running, blocked, finished but awaiting integration, and integrated. Name the blocker or the next integration step when known.
- End with the latest combined check or the next checkpoint. If there is no known swarm, say what task state you can actually see. A modified file alone does not establish which worker changed it.

Keep this check read-only. Launching, cancelling, reassigning, and integrating are separate actions the user can ask for.
