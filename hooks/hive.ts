// What the hive knows, as plain functions. Every number here comes from the
// engine's own events, never from what a model said about itself.
import type { Bee, BeeState, Check, Hive, Verdict } from '../types'

export const EMPTY: Hive = {
  mode: 'swarm',
  bees: [],
  check: null,
  now: 0,
  isShown: false,
}

/** The part of `$.agent.list()`'s entries the hive reads. */
export type Sighting = {
  id: string
  status: string
  description?: string
  startTime?: number
}

const STATES: Record<string, BeeState> = {
  pending: 'cooking',
  running: 'cooking',
  waiting: 'cooking',
  idle: 'landed',
  completed: 'landed',
  failed: 'lost',
  killed: 'lost',
}

// The list can say `running` for a moment after an agent's turn has ended.
const SETTLE_MS = 2000

export const isCooking = (bee: Bee) => bee.state === 'cooking'

export const isBusy = (hive: Hive) => hive.bees.some(isCooking)

/** Whether the engine's list can still change a bee: one out, or just landed. */
export const isOpen = (hive: Hive) =>
  hive.bees.some(
    bee => bee.endedAt === null || hive.now - bee.endedAt <= 2 * SETTLE_MS,
  )

/**
 * The mode a prompt asks for, or null if it names none. A skill called by name
 * comes with its `command`: this plugin's own name says both words.
 */
export function modeOf(text: string, command = ''): Hive['mode'] | null {
  const skill = /(?:^|:)(swarm|zerg)$/.exec(command)?.[1]
  const words = (skill ?? text).replace(/swarm-and-zerg/gi, '')

  return /\bzerg|times ten/i.test(words) ? 'zerg' : /\bswarm/i.test(words) ? 'swarm' : null
}

// A bee can change what was tested for as long as it is out, so a check that a
// bee outlived ran, and says nothing of the work as it stands now.
const outlived = (check: Check | null): Check | null =>
  check === null ? null : { name: check.name, verdict: 'unclear' }

export function hatched(
  hive: Hive,
  bee: { id: string; task: string; at: number },
): Hive {
  const last = Math.max(0, ...hive.bees.map(one => one.wave))
  const isKnown = hive.bees.some(one => one.id === bee.id)

  return {
    ...hive,
    bees: isKnown
      ? // A message resumed the agent: the same bee, out again.
        hive.bees.map(one =>
          one.id === bee.id ? { ...one, state: 'cooking', endedAt: null } : one,
        )
      : [
          ...hive.bees,
          {
            id: bee.id,
            task: bee.task.replace(/\s+/g, ' ').trim() || 'a job',
            state: 'cooking',
            wave: isBusy(hive) ? last : last + 1,
            startedAt: bee.at,
            endedAt: null,
          },
        ],
    check: outlived(hive.check),
    now: bee.at,
    isShown: true,
  }
}

export function ended(hive: Hive, id: string, state: BeeState, at: number): Hive {
  return {
    ...hive,
    bees: hive.bees.map(bee =>
      bee.id === id && isCooking(bee) ? { ...bee, state, endedAt: at } : bee,
    ),
  }
}

export function synced(hive: Hive, seen: Sighting[], now: number): Hive {
  // `/clear` empties the hive, and the agents still at work fly on.
  if (hive.bees.length === 0) {
    const left = seen
      .filter(one => STATES[one.status] === 'cooking')
      .map(one => ({
        id: one.id,
        task: one.description ?? '',
        at: one.startTime ?? now,
      }))

    return { ...left.reduce(hatched, hive), now }
  }

  const byId = new Map(seen.map(one => [one.id, one]))
  let { check } = hive
  const bees = hive.bees.map(bee => {
    const one = byId.get(bee.id)

    if (one === undefined) {
      return bee
    }

    const state = STATES[one.status] ?? bee.state

    if (isCooking(bee)) {
      return state === 'cooking' ? bee : { ...bee, state, endedAt: now }
    }

    // A message can send a landed bee back to work. And one that is `waiting`
    // only ended a turn: a process it left running will wake it again.
    const isBack =
      one.status === 'waiting' ||
      (state === 'cooking' && now - (bee.endedAt ?? 0) > SETTLE_MS)

    if (isBack) {
      check = outlived(check)
    }

    return isBack ? { ...bee, state, endedAt: null } : bee
  })

  return { ...hive, bees, check, now }
}

/** Milliseconds from the first bee hatching to the last one landing. */
export function elapsed(hive: Hive): number {
  if (hive.bees.length === 0) {
    return 0
  }

  const start = Math.min(...hive.bees.map(bee => bee.startedAt))
  const end = Math.max(...hive.bees.map(bee => bee.endedAt ?? hive.now))

  return Math.max(0, end - start)
}

export function clock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000))
  const two = (n: number) => String(n).padStart(2, '0')
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor(total / 60) % 60

  return hours > 0
    ? `${hours}:${two(minutes)}:${two(total % 60)}`
    : `${minutes}:${two(total % 60)}`
}

export const plural = (n: number, noun: string) =>
  `${n} ${noun}${n === 1 ? '' : 's'}`

export function waves(hive: Hive): Bee[][] {
  const count = Math.max(0, ...hive.bees.map(bee => bee.wave))

  return Array.from({ length: count }, (_, i) =>
    hive.bees.filter(bee => bee.wave === i + 1),
  )
}

// What may stand before a test runner in one command: `CI=1`, `npx`, `python3 -m`.
const PREFIX =
  /^(?:\w+=\S*|time|env|(?:npx|bunx)(?: -\S+)*|timeout \S+|(?:uv|poetry|pipenv|bundle) (?:run|exec)|(?:pnpm|yarn) exec|(?:\S*\/)?python[\d.]*(?:\.exe)?(?: -[A-Z]\w*)* -m) +/

const RUNNER =
  /^(?:\S*\/)?(pytest|unittest|jest|vitest|mocha|playwright test|rspec|phpunit|tox|nox|ctest|(?:npm|pnpm|yarn|bun)(?: run)? test|(?:npm|pnpm|yarn|bun) run (?:check|verify)|node --test|deno test|go test|cargo (?:test|nextest)|dotnet test|mix test|swift test|claude plugin test|(?:mvnw?|gradlew?|make) (?:test|check))(?![\w./-])/

// A script that can only be a check, such as `node check.mjs`. Any other file
// name could say what the work is, so it counts as no test run at all.
const SCRIPT =
  /^(?:(?:\S*\/)?(?:node|bun|deno run|python[\d.]*(?:\.exe)?|ruby|php|bash|sh)(?: -\S+)* +)?(?:\S*\/)?((?:run[-_]?)?(?:all[-_]?)?(?:tests?|checks?|verify)\.\w+)(?![^\s)])/

// Asked about itself or for a list of its tests, a runner runs none of them.
const IDLE =
  / (?:-h|--help|--version|--dry-run|--no-run|--co|--collect-only|--?list(?:-?[tT]ests)?)(?![\w-])/

function runnerOf(command: string): string | null {
  let rest = command.replace(/\s+/g, ' ').replace(/^[( ]+/, '')

  while (PREFIX.test(rest)) {
    rest = rest.replace(PREFIX, '')
  }

  return IDLE.test(rest) ? null : ((RUNNER.exec(rest) ?? SCRIPT.exec(rest))?.[1] ?? null)
}

export type TestRun = {
  name: string
  /** Whether exit code 0 means the tests passed. */
  isPassTheirs: boolean
  /** Whether another exit code means the tests failed. */
  isFailTheirs: boolean
}

/** The last test run in a shell command, and what the exit code says of it. */
export function testRun(command: string): TestRun | null {
  const code = command
    .replace(/\\\n/g, ' ') // a line that goes on is one line
    .replace(/<<</g, ' ') // a here-string is one more word
    // A here-document is data, as far as the line that ends it.
    .replace(/<<-?\s*(['"]?)([\w.-]+)\1(.*)\n(?:.*\n)*?[ \t]*\2(?=\n|$)/g, '$3')
    .replace(/^[ \t]*#.*/gm, '') // a comment may hold half a pair of quotes
  const script = (code.split('<<')[0] ?? '')
    .replace(/'[^']*'|"[^"]*"/g, 'x') // a quoted string is data too
    .replace(/\d?>&\d|&>/g, ' ') // and a redirect separates nothing
    .trim()
  const hasPipefail = /\bpipefail\b/.test(script)
  // Commands at the even places, what separates them at the odd ones.
  const parts = script.split(/(\|\||&&|[|;&\n])/)

  for (let i = parts.length - 1; i >= 0; i -= 1) {
    const name = i % 2 === 0 ? runnerOf(parts[i] ?? '') : null

    if (name !== null) {
      const after = parts.slice(i + 1).filter((_, at) => at % 2 === 0)

      return {
        name,
        // `pytest | tail` exits with tail's code: it can hide a failure.
        isPassTheirs: after.every(
          one => one === '&&' || (one === '|' && hasPipefail),
        ),
        isFailTheirs: after.length === 0,
      }
    }
  }

  return null
}

export function verdict(run: TestRun, isError: boolean): Verdict {
  if (isError) {
    return run.isFailTheirs ? 'failed' : 'unclear'
  }

  return run.isPassTheirs ? 'passed' : 'unclear'
}

/** The part of a Bash call's result the hive reads. */
export type Ran = { isError?: boolean; text?: string; result?: unknown }

/** What the call says of the test run in it, or null if nothing ran at all. */
export function checkOf(run: TestRun, ran: Ran): Check | null {
  const { name } = run

  if (ran.isError === true) {
    const end = /^Exit code \d+(\n\[Request interrupted)?/.exec(ran.text ?? '')

    // An error with no exit code is a call that the person or a rule refused.
    if (end === null) {
      return null
    }

    // And Esc says nothing about the tests it cut short.
    return { name, verdict: end[1] === undefined ? verdict(run, true) : 'unclear' }
  }

  const { backgroundTaskId: task, interrupted } = (ran.result ?? {}) as {
    backgroundTaskId?: string
    interrupted?: boolean
  }

  // No error yet: it was sent to the background, or outlived its timeout.
  if (task !== undefined) {
    const pending = { task, pass: verdict(run, false), fail: verdict(run, true) }

    return { name, verdict: 'unclear', pending }
  }

  return { name, verdict: interrupted === true ? 'unclear' : verdict(run, false) }
}

/** The hive with its last check, which began at `at`. */
export function checked(hive: Hive, check: Check, at: number): Hive {
  if (hive.bees.length === 0) {
    return hive
  }

  const isWhole = hive.bees.every(bee => bee.endedAt !== null && bee.endedAt <= at)

  return { ...hive, check: isWhole ? check : outlived(check) }
}

/** The hive once the engine's notice says how a background command ended. */
export function settled(hive: Hive, notice: string): Hive {
  const { check } = hive

  if (check?.pending === undefined) {
    return hive
  }

  const { task, pass, fail } = check.pending
  const said = notice
    .split('</task-notification>')
    .find(one => one.includes(`<task-id>${task}</task-id>`))
  // Its last words are the engine's. The ones before them are the model's.
  const code = /\bexit code (\d+)\)?<\/summary>/.exec(said ?? '')?.[1]

  return code === undefined
    ? hive
    : { ...hive, check: { name: check.name, verdict: code === '0' ? pass : fail } }
}

export const CHECK_WORDS: Record<Verdict, string> = {
  passed: 'passed',
  failed: 'FAILED',
  unclear: 'ran, result unclear',
}

const SQUARES: Record<BeeState, string> = {
  cooking: '⬜',
  landed: '🟩',
  lost: '🟥',
}

/**
 * The text a person can paste anywhere. Counts and the test command's name
 * only: no task names, paths or code, since those can be private.
 */
export function receipt(hive: Hive): string {
  if (hive.bees.length === 0) {
    return 'No bees yet. Say "swarm it" with a job that splits.'
  }

  const groups = waves(hive)
  const rows = groups.map(
    (bees, i) => `wave ${i + 1}  ${bees.map(bee => SQUARES[bee.state]).join('')}`,
  )
  const check =
    hive.check === null
      ? 'no test run seen'
      : `${hive.check.name} ${CHECK_WORDS[hive.check.verdict]}`

  return [
    `🐝 ${hive.mode.toUpperCase()} RECEIPT`,
    ...rows,
    `${plural(hive.bees.length, 'bee')}, ${plural(groups.length, 'wave')}, ${clock(elapsed(hive))}`,
    check,
  ].join('\n')
}
