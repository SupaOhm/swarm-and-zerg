---
name: zerg
description: Expand a coding swarm with parallel subagents and a fresh verification wave against their combined changes. Use when the user says "zerg it", "zerg this", or "swarm times ten" as a request to act on a coding task.
license: MIT
---

# ZERG IT

“Swarming times ten” means more useful work in parallel and more ways to check the result. Apply it to the task in the invocation or the active task. If neither exists, ask what to zerg. If there is already a swarm running, keep its useful assignments and expand from the current state.

1. **First wave, cook.** Map independent jobs to acceptance checks. Identify shared contracts and existing edits before delegating. Use Claude Code's `Agent` tool, Codex subagents, or the native equivalent. Launch independent jobs concurrently before waiting. Use up to six concurrent workers by default, capped by useful jobs, user limits, and host limits. Keep delegation one level deep. Give each worker an outcome, owned paths, edit or read-only status, and the one short check that decides it is done. A worker reports back as soon as that check passes. Wider testing is the second wave's job, so do not ask every worker for it. Collect changed paths or findings, check results, and blockers.
2. **Integrate.** Give shared-checkout editors disjoint files and separate generated outputs. Try competing implementations only when there is a meaningful choice and each can work in a separate checkout with the same baseline and inputs. Verify the baseline first, since a host-created worktree can start from a different branch and omit uncommitted changes. Otherwise, collect read-only proposals and assign one editor. Review actual changes, bring over scoped worktree changes including new files, and preserve existing user edits.
3. **Second wave, make no mistakes.** Once the first wave's edits are integrated, give fresh reviewers the combined diff and a different check each, such as reproducing an old bug, exercising a boundary case, or checking a caller's contract. Give the reviewers read-only assignments and make sure they can see the integrated checkout. Ask each for one quick pass: the few checks most likely to find a real bug, each done in seconds, then a report. Skip stress loops and long simulations unless the task is about them. Reuse a finished worker if a new one is unavailable and disclose that. The main agent resolves concrete findings, then runs the final check as a command of its own, with nothing after it, such as a pipe or an `echo`, so its exit code counts. It reports actual workers, findings, and results. Stop once the checks pass or the remaining work is blocked or outside scope. Further waves need a concrete unresolved failure and remaining budget.

If the host has limited slots, queue work and free finished slots before starting the next wave. If there are no subagent tools, implement directly, then run a separate verification pass yourself and say so. **“Swarm it less”** lowers the concurrency limit and pauses new dispatches until there is room under it. **“Stop the swarm”** halts new jobs, uses available cancellation for active ones, and calls for a report of any partial edits.

Use the meme at real milestones: “ZERGING. Four agents cooking.” After the build: “Wave two. Make no mistakes.” Close with the fixes and check results, then the receipt:

```text
🐝 ZERG RECEIPT
wave 1  🟩🟩🟨🟩
wave 2  🟩🟩
6 bees, 2 bugs caught by wave 2, pytest passed
```

One square for each worker that actually started: 🟩 its work landed, 🟨 it landed after a retry or a fix, 🟥 it did not land. A reviewer is 🟩 when it finished its check. Count only bugs wave two found and the main agent confirmed. The last line gives the real result of the final check, or “no checks ran.” If no worker started, skip the receipt and say it ran solo. If one agent would clearly have been quicker for a job this size, add “Next time, solo is enough.” The receipt goes in the chat reply only. Put it in a commit, a PR, or a file when the user asks for that.

An agent count is a description of what ran, never a target to fill.
