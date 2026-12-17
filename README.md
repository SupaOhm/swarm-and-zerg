# Swarm and Zerg

**Swarm it. Zerg it. Run the tests.**

Two open-source [Agent Skills](https://agentskills.io/specification) inspired by [xQc's vibe-coding streams](https://www.youtube.com/watch?v=9Ua34HrWjXc&t=2134s). Give your coding agent a task, then tell it to swarm. When you zerg, a second wave tries to find what the first wave missed.

| Skill | What it does |
| --- | --- |
| [Swarm](skills/swarm/SKILL.md) | Delegates independent parts of one task in parallel, then integrates and checks the result. Starts with up to three workers by default. |
| [Zerg](skills/zerg/SKILL.md) | Starts with up to six workers where useful, then checks the integrated diff in a second pass. It can compare isolated implementations when there's a real design choice. |

## Install

Run the [skills.sh CLI](https://www.skills.sh/docs/cli) from the project where you want to use the skills. The command below installs both skills for Claude Code and Codex.

```sh
npx skills add SupaOhm/swarm-and-zerg --skill swarm --skill zerg -a claude-code -a codex
```

### Install from a checkout

From this checkout, set `project` to the **target** project directory and run the commands for your agent. Use a new session in that project to pick up the skills.

```sh
project=/absolute/path/to/your/project

# Claude Code
mkdir -p "$project/.claude/skills"
cp -R skills/swarm skills/zerg "$project/.claude/skills/"

# Codex
mkdir -p "$project/.agents/skills"
cp -R skills/swarm skills/zerg "$project/.agents/skills/"
```

For personal installation, use `~/.claude/skills/` or `~/.agents/skills/` as the destination. For another Agent Skills client, copy the same folders to its skill directory. If your agent loads instructions only on request, ask it to read the relevant `SKILL.md` and follow it for the task. [Claude Code skills](https://code.claude.com/docs/en/skills) · [Codex skills](https://learn.chatgpt.com/docs/build-skills)

## Try it

| | Claude Code | Codex |
| --- | --- | --- |
| Split independent work | `/swarm Add CSV export with CLI help and regression coverage.` | `$swarm Add CSV export with CLI help and regression coverage.` |
| Add an independent verification pass | `/zerg Add CSV export, verify old CLI flags, and check empty and quoted fields. Use at most four agents at once.` | `$zerg Add CSV export, verify old CLI flags, and check empty and quoted fields. Use at most four agents at once.` |

Say **“swarm it less”** to reduce concurrency, **“zerg it”** to escalate an active swarm, or **“stop the swarm”** to stop it. In a single-agent session, the skills work directly and report that mode. A real swarm shows subagent activity and ends with checks from the combined checkout. [Claude Code subagents](https://code.claude.com/docs/en/sub-agents) · [Codex subagents](https://learn.chatgpt.com/docs/agent-configuration/subagents)

### What a real zerg looks like

In a Codex smoke test, “Zerg it. Fix the two failing helper tests. At most two workers at once” launched two workers on separate files. After their changes landed, two fresh reviewers checked case conversion and whitespace boundaries against the combined result. The main agent ran the original tests again. Both passed.

## Publish

Run `npx skills add . --list` from this checkout to preview the two skills. Push the checkout to a public GitHub repository and use its slug in the install command above. skills.sh tracks installs from the CLI and lists skills automatically. [skills.sh publishing FAQ](https://www.skills.sh/docs/faq#how-do-i-get-my-skill-listed-on-the-leaderboard)

[MIT License](LICENSE)
