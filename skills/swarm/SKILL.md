---
name: swarm
description: Run independent parts of a coding task in parallel with native subagents, then integrate and verify the result. Use when the user says "swarm it", "swarm this", or asks to split coding work across agents. Also handles "swarm it less" and "stop the swarm" on an active run.
license: MIT
---

# SWARM IT

Treat the catchphrase as a request to delegate. Apply it to the task in the invocation or the active task. If neither exists, ask what to swarm. Explain the phrase when the user asks what it means.

1. **Give the swarm jobs.** Identify the outcome, acceptance checks, existing changes, and shared files. Give each worker a concrete assignment, paths it owns, edit or read-only status, and the one short check that decides it is done. A worker reports back as soon as that check passes: long stress tests in every worker cost more time than the swarm saves. Assign shared contracts to one owner and sequence jobs that depend on them. Workers report changed paths or findings, check results, and blockers. Keep delegation one level deep.
2. **Actually swarm.** Use Claude Code's `Agent` tool, Codex's subagent tools, or the host's native equivalent. Start independent assignments before waiting for any of them. Use up to three concurrent workers by default, capped by useful assignments, user limits, and host limits. Give shared-checkout editors disjoint files and separate outputs for commands that write. If edits overlap, delegate read-only work and keep one editor. If the tool is unavailable or the task is indivisible, work directly and report that mode.
3. **Make no mistakes.** Collect or inspect each worker's actual changes. A worktree is a separate checkout that can start from an older commit and miss uncommitted changes, so check its baseline first, then bring back the scoped changes, including new files, before claiming integration. Preserve existing user edits. Run the final check on the combined result as a command of its own, with nothing after it, such as a pipe or an `echo`, so its exit code counts. Fix or report failures. If a worker fails, retry or take over once its ownership is clear. Report the number of workers actually started, what shipped, and what checks ran.

For **“swarm it less,”** lower the active limit and pause new dispatches until the current jobs settle below it. For **“stop the swarm,”** stop launching jobs, cancel active work through the host if supported, and account for partial edits before reporting what stopped.

After real dispatch, a short update in the spirit of the stream is enough: “SWARMING. Three agents on exports, CLI help, and tests.” Use the actual number and jobs. End with what shipped, then the receipt:

```text
🐝 SWARM RECEIPT
🟩🟩🟨
3 bees, pytest passed
```

One square for each worker that actually started: 🟩 its work landed, 🟨 it landed after a retry or a fix, 🟥 it did not land. The last line gives the count and the real result of the final check, or “no checks ran.” If no worker started, skip the receipt and say it ran solo. If one agent would clearly have been quicker for a job this size, add “Next time, solo is enough.” The receipt goes in the chat reply only. Put it in a commit, a PR, or a file when the user asks for that.
