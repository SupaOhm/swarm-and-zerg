// What the hive knows, as plain functions. Every number here comes from the
// engine's own events, never from what a model said about itself.
import type { Bee, BeeState, Check, Hive } from '../types'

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

export function hatched(
  hive: Hive,
  bee: { id: string; task: string; at: number },
): Hive {
  if (hive.bees.some(one => one.id === bee.id)) {
    return hive
  }

  const last = Math.max(0, ...hive.bees.map(one => one.wave))
  const wave = isBusy(hive) ? last : last + 1

  return {
    ...hive,
    bees: [
      ...hive.bees,
      {
        id: bee.id,
        task: bee.task.replace(/\s+/g, ' ').trim() || 'a job',
        state: 'cooking',
        wave,
        startedAt: bee.at,
        endedAt: null,
      },
    ],
    // An earlier check says nothing about what this bee will change.
    check: null,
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
  const byId = new Map(seen.map(one => [one.id, one]))

  return {
    ...hive,
    now,
    bees: hive.bees.map(bee => {
      const one = byId.get(bee.id)

      if (one === undefined) {
        return bee
      }

      const state = STATES[one.status] ?? bee.state

      if (isCooking(bee)) {
        return state === 'cooking' ? bee : { ...bee, state, endedAt: now }
      }

      // A message can send a landed bee back to work.
      const isBack = state === 'cooking' && now - (bee.endedAt ?? 0) > SETTLE_MS

      return isBack ? { ...bee, state, endedAt: null } : bee
    }),
  }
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
  /^(?:\w+=\S*|time|env|npx|bunx|timeout \S+|(?:uv|poetry|pipenv|bundle) (?:run|exec)|(?:pnpm|yarn) exec|python[\d.]*(?: -[A-Z]\w*)* -m) +/

const RUNNER =
  /^(?:\S*\/)?(pytest|unittest|jest|vitest|mocha|playwright test|rspec|phpunit|tox|nox|ctest|(?:npm|pnpm|yarn|bun)(?: run)? test|(?:npm|pnpm|yarn|bun) run (?:check|verify)|node --test|deno test|go test|cargo (?:test|nextest)|dotnet test|mix test|swift test|(?:mvn|gradle|gradlew|make) (?:test|check))(?![\w./-])/

// A script that can only be a check, such as `node check.mjs`. Any other file
// name could say what the work is, so it counts as no test run at all.
const SCRIPT =
  /^(?:(?:node|bun|deno run|python[\d.]*|ruby|php|bash|sh)(?: -\S+)* +)?(?:\S*\/)?((?:run[-_]?)?(?:all[-_]?)?(?:tests?|checks?|verify)\.\w+)(?!\S)/

function runnerOf(command: string): string | null {
  let rest = command.trim().replace(/\s+/g, ' ')

  while (PREFIX.test(rest)) {
    rest = rest.replace(PREFIX, '')
  }

  return (RUNNER.exec(rest) ?? SCRIPT.exec(rest))?.[1] ?? null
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
  const script = (command.split('<<')[0] ?? '') // a here-document is data
    .replace(/'[^']*'|"[^"]*"/g, 'x') // and so is a quoted string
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

export function verdict(run: TestRun, isError: boolean): Check['verdict'] {
  if (isError) {
    return run.isFailTheirs ? 'failed' : 'unclear'
  }

  return run.isPassTheirs ? 'passed' : 'unclear'
}

export const CHECK_WORDS: Record<Check['verdict'], string> = {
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
