# Swarm and Zerg

**SWARM IT. ZERG IT. RUN THE TESTS.**

Seven xQc-inspired skills for coding agents. **Swarm** splits the work. **Zerg** sends in a second wave. When chat wants results, ask the agent to **prove it**.

[![Agent Skills](https://img.shields.io/badge/Agent%20Skills-SKILL.md-5865F2)](https://agentskills.io/specification)
[![License: MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)
[![GitHub stars](https://img.shields.io/github/stars/SupaOhm/swarm-and-zerg)](https://github.com/SupaOhm/swarm-and-zerg/stargazers)

[Install](#install) · [Try it](#try-it) · [All seven skills](#the-skill-roster) · [Any agent](#use-it-with-any-agent)

## Install

With Node.js installed, run this in the project where you want to use the skills:

```sh
npx skills add SupaOhm/swarm-and-zerg
```

Choose the skills you want, then select your agent in the installer. Start a new session in that project. The [skills CLI](https://github.com/vercel-labs/skills/blob/main/docs/agents.md) supports agents including Claude Code, Codex, Cursor, Gemini CLI, GitHub Copilot, and OpenCode.

<details>
<summary>Install one skill, target one agent, or install globally</summary>

```sh
# Zerg only
npx skills add SupaOhm/swarm-and-zerg --skill zerg

# All skills, Cursor only
npx skills add SupaOhm/swarm-and-zerg -a cursor

# Install for all your projects
npx skills add SupaOhm/swarm-and-zerg -g
```

Run `npx skills list` to check a project install or `npx skills list -g` for a global install. [CLI reference](https://www.skills.sh/docs/cli)

</details>

## Try it

Paste one of these into your agent chat while it has your project open.

> **Swarm it.** Fix the two failing tests. Give each fix its own agent if the files are independent, then run the full suite.

> **Zerg it.** Add CSV export. Use at most four agents at once. After the changes land, have a fresh reviewer check quoted fields and existing CLI behavior.

You can also call the skill by name, for example `/swarm` in Claude Code or `$zerg` in Codex.

| Say this | What happens |
| --- | --- |
| **Swarm it** | Split independent jobs and run them in parallel. |
| **Zerg it** | Broaden the work and add a verification wave. You can say it mid-swarm. |
| **Swarm it less** | Lower concurrency before launching another worker. |
| **Stop the swarm** | Stop launching work, cancel active jobs where supported, and report partial changes. |

## The skill roster

| Skill | Try saying | What you get |
| --- | --- | --- |
| [Swarm](skills/swarm/SKILL.md) | “Swarm it. Fix these two failing commands.” | Parallel jobs with a combined check. Up to three concurrent workers by default. |
| [Zerg](skills/zerg/SKILL.md) | “Zerg it. Give me a second wave to check what landed.” | A build wave followed by fresh reviewers. Up to six concurrent workers by default. |
| [Hallucinate](skills/hallucinate/SKILL.md) | “Hallucinate three weird power-ups for my ping-pong game.” | Three distinct ideas and the smallest demo that could prove one is fun. |
| [Prove It](skills/prove-it/SKILL.md) | “You say CSV export preserves quotes. Prove it.” | A reproduction, the observed output, and a verdict. |
| [Where Are the Bees?](skills/where-are-the-bees/SKILL.md) | “Where are the bees? Has anything landed?” | A status check grounded in actual workers and changes. |
| [You're Fired](skills/youre-fired/SKILL.md) | “You're fired. Hand this stuck test to a fresh agent.” | A new owner gets the current diff, reproduction, and failed attempts. |
| [Rageprompt](skills/rageprompt/SKILL.md) | “Rageprompt this voice note into a build brief.” | A clear goal, constraints, and checks pulled from your rough dictation. |

The main agent owns integration. User limits and available worker slots cap concurrency. For a useful swarm, give the agent a concrete task and say what has to pass. If your session has no subagent tools, the agent works through the task directly and reports that it ran solo.

> **The swarm cooked.** In a live Codex test, two workers fixed separate files. Two fresh reviewers then passed 24 assertions against the combined changes. The original suite passed too.

## Use it with any agent

- **Your agent supports Agent Skills.** Use the installer above, or copy the folders you want from [`skills/`](skills) into the skill directory your agent documents. Keep each `SKILL.md` in its own folder.
- **Your agent accepts prompts and files.** Open the skill from [the roster](#the-skill-roster), paste or attach it, then say “Use this workflow on the following task” and describe your task.
- **You want to preview a skill before installing.** Read the linked `SKILL.md` files or run `npx skills add SupaOhm/swarm-and-zerg --list` to see what the installer finds.

## Where the meme came from

xQc used “swarm it” to tell his coding agent to split tasks across subagents. He called zerging “swarming times ten.” Here, that extra effort goes into checking the work from another angle. [Watch the original clip at 35:34](https://www.youtube.com/watch?v=9Ua34HrWjXc&t=2134s)

If your swarm cooked, [star the repo](https://github.com/SupaOhm/swarm-and-zerg) or [share what it built](https://github.com/SupaOhm/swarm-and-zerg/issues/new). Include the prompt, the agent you used, and what passed.

[MIT License](LICENSE) · [Agent skills](https://github.com/topics/agent-skills) · [Multi-agent](https://github.com/topics/multi-agent) · [Vibe coding](https://github.com/topics/vibe-coding) · [xQc](https://github.com/topics/xqc)
