# Swarm and Zerg

**SWARM IT. ZERG IT. RUN THE TESTS.**

![Pixel bees fly around a Claude Code session, one for each running agent. As each agent finishes a game, its arcade machine switches on.](assets/bees.gif)

Say “swarm it” and your coding agent splits the job across real subagents. In Claude Code you can see what every one of them is doing: each is a bee, flying around your terminal with the name of its job until the work lands. “Zerg it” sends more of them, then a fresh second wave that tries to break what the first one built.

[![Agent Skills](https://img.shields.io/badge/Agent%20Skills-SKILL.md-5865F2)](https://agentskills.io/specification)
[![License: MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)
[![GitHub stars](https://img.shields.io/github/stars/SupaOhm/swarm-and-zerg)](https://github.com/SupaOhm/swarm-and-zerg/stargazers)

[Website](https://supaohm.github.io/swarm-and-zerg/) · [Install](#install) · [Try it](#try-it) · [The bees](#the-bees) · [Is it faster?](#is-it-faster) · [All seven skills](#the-skill-roster) · [Any agent](#use-it-with-any-agent)

## Install

**Claude Code**, skills and bees. Paste this into a session:

```text
/plugin install swarm-and-zerg --marketplace SupaOhm/swarm-and-zerg
```

**Codex, Cursor, Gemini CLI, GitHub Copilot, OpenCode and [others](https://github.com/vercel-labs/skills/blob/main/docs/agents.md)**, skills without the bees. Run this in your project:

```sh
npx skills add SupaOhm/swarm-and-zerg
```

Then start a new session. In Claude Code, pick one of the two, or every skill shows up twice.

The skills are plain Markdown that you can read first. The plugin makes no network requests and collects nothing: [what the plugin can see](#what-the-plugin-can-see).

<details>
<summary>No Node.js, older Claude Code, one skill only, one agent only, or all your projects</summary>

```sh
# Claude Code before 2.1.275, in two steps inside a session:
#   /plugin marketplace add SupaOhm/swarm-and-zerg
#   /plugin install swarm-and-zerg@swarm-and-zerg

# Gemini CLI, Codex and GitHub Copilot CLI can install all seven skills without Node.js
gemini extensions install https://github.com/SupaOhm/swarm-and-zerg

codex plugin marketplace add SupaOhm/swarm-and-zerg
codex plugin add swarm-and-zerg@swarm-and-zerg

copilot plugin marketplace add SupaOhm/swarm-and-zerg
copilot plugin install swarm-and-zerg@swarm-and-zerg

# Zerg only
npx skills add SupaOhm/swarm-and-zerg --skill zerg

# All seven skills, Cursor only
npx skills add SupaOhm/swarm-and-zerg --skill '*' -a cursor

# For all your projects
npx skills add SupaOhm/swarm-and-zerg -g
```

The skills CLI needs Node.js 22.20 or later. `npx skills list` shows what is installed, and `npx skills list -g` shows the global ones. [CLI reference](https://www.skills.sh/docs/cli)

</details>

## Try it

Paste one of these into your agent chat while it has your project open.

> **Swarm it.** Fix the two failing tests. Give each fix its own agent if the files are independent, then run the full suite.

> **Zerg it.** Add CSV export. Use at most four agents at once. After the changes land, have a fresh reviewer check quoted fields and existing CLI behavior.

You can also call a skill by name: `/swarm` in Claude Code, `$zerg` in Codex.

| Say this | What happens |
| --- | --- |
| **Swarm it** | Split independent jobs and run them in parallel. |
| **Zerg it** | Broaden the work and add a verification wave. You can say it mid-swarm. |
| **Swarm it less** | Lower concurrency before launching another worker. |
| **Stop the swarm** | Stop launching work, cancel active jobs where supported, and report partial changes. |

## The bees

One bee for each agent that is really running. It tows the name of its job and the last thing it did, such as “edits cart.js.” Yellow for a swarm, purple with red eyes for a zerg.

![Fifteen seconds of a real Claude Code session. Three bees fly behind the text, each towing its job and what it is doing. Two of them edit cart.js and bump into each other under the word BONK. When the tests pass, all three fly by in formation, towing the words “npm test passed.”](assets/bonk.gif)

| You see | What happened |
| --- | --- |
| A bee flies off the top | Its agent finished. |
| A bee flips over and falls | Its agent failed or was stopped. |
| Two bees bonk, and a 💥 names a file | Both edited that file while they were out. Give it a look. |
| The bees come back in formation | The tests passed, with everyone home. |
| A pink elephant | You said “hallucinate.” It is not an agent, and nothing counts it. |

Claude Code has ways of its own to look closer at one agent: [every way to watch subagents](https://supaohm.github.io/swarm-and-zerg/subagents/).

The 💥 knows about edits made with Claude Code's own tools. A change made by a shell command, such as `sed -i`, gets past it.

A line above your prompt keeps score. When the last bee is home, press **Copy receipt** there, or type `/hive`. This is the one from the run above:

```text
🐝 SWARM RECEIPT
wave 1  🟩🟩🟩
3 bees, 1 wave, 0:21 of work in 0:08
about $0.02 at API prices
1 file edited by more than one bee at once
npm test passed
```

It holds counts, times, the cost and the test result, and no task names, file names or code. The cost is Claude Code's own estimate for the whole job, main agent included. On a subscription it is not a bill. A copied receipt ends with this repo's install line.

It says the tests passed when the main agent ran them after every bee was home, and their own exit code said so. If a bee was still out, you pressed Esc, or the command was a pipe like `pytest | tail`, it says “ran, result unclear.” A run that goes on in the background counts once it ends.

| Command | What it does |
| --- | --- |
| `/hive` | Show the last receipt. |
| `/hive quiet` | Keep the bees out of the way, in a few lines above the prompt. |
| `/hive loud` | Let them out again. |

Bees fly in the terminal's fullscreen view, on Claude Code 2.1.340 or later. `/tui` switches to it. Anywhere else, or with reduced motion on, each bee gets a lane above the prompt instead. This has been tried in a Linux terminal only, so if it looks wrong in yours, [open an issue](https://github.com/SupaOhm/swarm-and-zerg/issues/new) with a screenshot.

### What the plugin can see

It listens for Claude Code's own agent events, and looks for “swarm,” “zerg” or “hallucinate” in your prompt. When an agent reads or edits a file, runs a command or visits a website, it notes which file, program or site, for the banner and the 💥. For the receipt it reads the main agent's shell commands, the exit code of each test run, and the session's cost. All of that is gone when the session ends. It saves one setting, whether the bees are quiet. It makes no network requests, runs no commands, and collects nothing.

You don't have to take that on trust. Run `claude plugin validate .` in a clone of this repo, and Claude Code lists every hook and call the plugin uses.

## Six games, one prompt

The demo is in [`arcade/`](arcade): a page of six empty arcade machines, and a README that says what each game should be. The whole prompt was “zerg it. build the six games in the README.”

Ninety seconds later all six games were in. Then three fresh agents went over them, two against the rules and one playing every game in a browser. They found four bugs that the project's own check had passed. This is how the agent signed off:

```text
🐝 ZERG RECEIPT
wave 1  🟨🟩🟨🟩🟨🟨
wave 2  🟩🟩🟩
9 bees, 4 bugs caught by wave 2, node check.mjs passed 6/6
```

One square for each agent. Green landed, and yellow landed after a fix.

**[Play the six games in your browser.](https://supaohm.github.io/swarm-and-zerg/#games)** They are exactly as the agents left them. To run them yourself:

```sh
cd arcade
python3 -m http.server   # then open http://localhost:8000
```

To watch your own swarm do it, delete `games/*.js` and say the same words.

## Is it faster?

Sometimes. This is one run each of that same job, on the same model, so read it as an example and not as a benchmark:

| | Time | Agents started | Cost at API prices |
| --- | --- | --- | --- |
| No skill, one agent | 4:26 | 0 | about $0.45 |
| “Swarm it” | 2:46 | 3 | about $0.95 |
| “Zerg it” | 8:38 | 9 | about $2.35 |

All three ended with six working games. Each passed the project's check, and all 72 of [the checks the agents never saw](tests/arcade-rules.mjs). The swarm bought time, at twice the price.

The zerg run had its games at 1:30 and spent the rest on wave two. What that bought was four drawing bugs that both sets of checks had let through, such as a screen that stayed red after the game was over. Three were seen or measured, and one was found by reading the code.

![The same frame of one game, before and after wave two. Before, the screen stays red after game over. After, it is back to normal.](assets/wave-two.png)

On a small job, skip it. For a few little bugs in one command-line tool, one agent took 20 and 51 seconds, and a swarm took 35 and 47 for about twice the price. Those two swarms used an earlier wording of the skill. When a job is that small, the skill has the agent say so: “Next time, solo is enough.”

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

Agents cost tokens. A swarm uses more of your plan than one agent does, so mind your limits.

## Use it with any agent

- **Your agent supports Agent Skills.** Use the installer above, or copy the folders you want from [`skills/`](skills) into the skill directory your agent documents. Keep each `SKILL.md` in its own folder.
- **Your agent accepts prompts and files.** Open the skill from [the roster](#the-skill-roster), paste or attach it, then say “Use this workflow on the following task” and describe your task.
- **You want to preview a skill before installing.** Read the linked `SKILL.md` files or run `npx skills add SupaOhm/swarm-and-zerg --list` to see what the installer finds.

## Where the meme came from

xQc used “swarm it” to tell his coding agent to split tasks across subagents. He called zerging “swarming times ten.” Here, that extra effort goes into checking the work from another angle. [Watch the original clip at 35:34](https://www.youtube.com/watch?v=9Ua34HrWjXc&t=2134s)

This is a fan project. It is not made or endorsed by xQc, Anthropic, or Blizzard.

If your swarm cooked, [star the repo](https://github.com/SupaOhm/swarm-and-zerg) or [share what it built](https://github.com/SupaOhm/swarm-and-zerg/issues/new). Include the prompt, the agent you used, and what passed.

[MIT License](LICENSE) · [Agent skills](https://github.com/topics/agent-skills) · [Multi-agent](https://github.com/topics/multi-agent) · [Vibe coding](https://github.com/topics/vibe-coding) · [xQc](https://github.com/topics/xqc)
