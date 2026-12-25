// What the hive knows, as plain functions. Every number here comes from the
// engine's own events, never from what a model said about itself.
import type { Bee, BeeState, Check, Hive, Verdict } from '../types'

export const EMPTY: Hive = {
  mode: 'swarm',
  bees: [],
  clashes: [],
  check: null,
  cost: null,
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

// Names come from people and models, and a surface draws no control characters.
const plain = (text: string) =>
  text.replace(/[\s\p{Cc}\p{Cf}]+/gu, ' ').trim().slice(0, 200)

/** A bee that is out again, after a message or a process of its own woke it. */
const resumed = (bee: Bee, at: number): Bee => ({
  ...bee,
  state: 'cooking',
  endedAt: null,
  restedMs: bee.restedMs + (bee.endedAt === null ? 0 : at - bee.endedAt),
})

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
      ? hive.bees.map(one => (one.id === bee.id ? resumed(one, bee.at) : one))
      : [
          ...hive.bees,
          {
            id: bee.id,
            task: plain(bee.task) || 'a job',
            state: 'cooking',
            wave: isBusy(hive) ? last : last + 1,
            startedAt: bee.at,
            endedAt: null,
            restedMs: 0,
            deed: null,
            files: [],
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
  const bees = hive.bees.map(was => {
    const one = byId.get(was.id)

    if (one === undefined) {
      return was
    }

    const state = STATES[one.status] ?? was.state
    const bee = one.status === 'waiting' ? { ...was, deed: 'waits' } : was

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

    return isBack ? resumed(bee, now) : bee
  })

  return { ...hive, bees, check, now }
}

const VERBS: Record<string, string> = {
  Read: 'reads',
  Edit: 'edits',
  NotebookEdit: 'edits',
  Write: 'writes',
}

/** The part of a tool call the hive reads. */
export type Call = {
  tool: string
  file_path?: string
  notebook_path?: string
  command?: string
  url?: string
}

const fileOf = (path: string) => plain(path.split(/[\\/]/).at(-1) || path)

/** What a tool call does, in a few words, or null if they would say nothing. */
export function deedOf(call: Call): string | null {
  const { tool, command, url } = call
  const path = call.file_path ?? call.notebook_path

  if (path !== undefined && VERBS[tool] !== undefined) {
    return `${VERBS[tool]} ${fileOf(path)}`
  }

  if (command !== undefined) {
    const name = testRun(command)?.name ?? programOf(command)

    return name === null ? null : `runs ${name}`
  }

  if (url !== undefined) {
    const host = /^\w+:\/\/(?:[^/?#]*@)?(?:www\.)?([\w.-]+)/.exec(url)?.[1]

    return host === undefined ? null : `visits ${host}`
  }

  return tool === 'WebSearch' ? 'searches the web' : null
}

/** The file a tool call changes, or null if it changes none. */
export const targetOf = ({ tool, file_path, notebook_path }: Call): string | null =>
  tool === 'Read' ? null : (file_path ?? notebook_path ?? null)

/** The hive once a bee has begun to do something. */
export const did = (hive: Hive, id: string, deed: string): Hive => ({
  ...hive,
  bees: hive.bees.map(bee => (bee.id === id ? { ...bee, deed: plain(deed) } : bee)),
})

/** The hive once a bee has edited a file, and whom it met there. */
export function edited(hive: Hive, id: string, path: string): Hive {
  const bee = hive.bees.find(one => one.id === id)

  if (bee === undefined) {
    return hive
  }

  // A bee that is home has finished with the file, so it meets nobody there.
  const others = hive.bees
    .filter(one => one !== bee && isCooking(one) && one.files.includes(path))
    .map(one => one.id)
  const before = hive.clashes.find(clash => clash.path === path)?.bees ?? []
  const met = [...new Set([...before, ...others])].filter(one => one !== id)
  const isNew =
    others.length > 0 && !(before.includes(id) && others.every(one => before.includes(one)))

  return {
    ...hive,
    bees: hive.bees.map(one =>
      one === bee && !bee.files.includes(path)
        ? { ...bee, files: [...bee.files, path] }
        : one,
    ),
    clashes: isNew
      ? [
          ...hive.clashes.filter(clash => clash.path !== path),
          { path, bees: [...met, id] },
        ]
      : hive.clashes,
  }
}

/** Who met where, for the person to look at, or null if nobody did. */
export function clashOf({ clashes }: Hive): { file: string; text: string } | null {
  const last = clashes.at(-1)

  if (last === undefined) {
    return null
  }

  const file = fileOf(last.path)
  const more = clashes.length - 1

  return {
    file,
    text: `💥 ${plural(last.bees.length, 'bee')} in ${file}${more > 0 ? ` and ${plural(more, 'more file')}` : ''}`,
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

/** Milliseconds the bees were out, added up: more than `elapsed` if they overlap. */
export const worked = (hive: Hive): number =>
  hive.bees.reduce(
    (sum, bee) => sum + (bee.endedAt ?? hive.now) - bee.startedAt - bee.restedMs,
    0,
  )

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

// What may stand before a test runner in one command: `npx`, `python3 -m`, `CI=1`.
const PREFIX =
  /(?:time|env|(?:npx|bunx)(?: -\S+)*|timeout \S+|(?:uv|poetry|pipenv|bundle) (?:run|exec)|(?:pnpm|yarn) exec|(?:\S*\/)?python[\d.]*(?:\.exe)?(?: -[A-Z]\w*)* -m) +/y

const ASSIGNMENT = /\w+=\S* +/y

/** A command from the first place on where none of these patterns fits. */
function bare(command: string, leads: RegExp[]): string {
  let at = 0
  let from

  // It moves along the command, as cutting it down each time copies the rest.
  do {
    from = at

    for (const lead of leads) {
      lead.lastIndex = at
      at = lead.test(command) ? lead.lastIndex : at
    }
  } while (at > from)

  return command.slice(at)
}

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
  const words = command.replace(/\s+/g, ' ').replace(/^[( ]+/, '')
  const rest = bare(words, [PREFIX, ASSIGNMENT])

  return IDLE.test(rest) ? null : ((RUNNER.exec(rest) ?? SCRIPT.exec(rest))?.[1] ?? null)
}

export type TestRun = {
  name: string
  /** Whether exit code 0 means the tests passed. */
  isPassTheirs: boolean
  /** Whether another exit code means the tests failed. */
  isFailTheirs: boolean
  /** The run by the exit code that the command prints last, and the words around it. */
  printed?: { run: TestRun; before: string; after: string }
}

/** A shell command without its comments and here-documents, which are data. */
function codeOf(command: string): string {
  const lines = command
    .replace(/\\\n/g, ' ') // a line that goes on is one line
    .replace(/<<</g, ' ') // a here-string is one more word
    .split('\n')
  const kept: string[] = []

  // Line by line and never back, so that a long command takes no longer than
  // its length: whatever the agent runs waits for this.
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i] ?? ''
    // A comment may hold half a pair of quotes.
    const isComment = /^[ \t]*#/.test(line)
    const [marker, , word] = (isComment ? null : /<<-?\s*(['"]?)([\w.-]+)\1/.exec(line)) ?? []

    if (marker !== undefined) {
      const start = i

      do {
        i += 1
      } while (i < lines.length && lines[i]?.trimStart() !== word)

      // With no line to end it, nothing after it can be told from data.
      kept.push(i < lines.length ? line.replace(marker, ' ') : (lines[start] ?? ''))
    } else if (!isComment) {
      kept.push(line)
    }
  }

  return kept.join('\n').split('<<')[0] ?? ''
}

/** A shell command as its parts: commands at the even places, what separates
 * them at the odd ones, and none of the data that only looks like either. */
function partsOf(command: string): string[] {
  return codeOf(command)
    .replace(/'[^']*'|"[^"]*"/g, 'x') // a quoted string is data too
    .replace(/\d?>&\d|&>/g, ' ') // and a redirect separates nothing
    .trim()
    .split(/(\|\||&&|[|;&\n])/)
}

// `npm test; echo "exit=$?"` ends with the exit code of `echo`, but not before
// it has printed the one that counts.
const LAST_WORDS =
  /[;\n][ \t]*echo +("?)([^"'`$;|&<>()\n]*)\$\?([^"'`$;|&<>()\n]*)\1\s*$/

/** The last test run in a shell command, and what the exit code says of it. */
export function testRun(command: string): TestRun | null {
  const said = LAST_WORDS.exec(command)

  if (said === null) {
    return runIn(command)
  }

  const run = runIn(command.slice(0, said.index))
  const [, , before = '', after = ''] = said

  return (
    run && {
      name: run.name,
      isPassTheirs: false,
      isFailTheirs: false,
      printed: { run, before, after },
    }
  )
}

function runIn(command: string): TestRun | null {
  const parts = partsOf(command)
  const hasPipefail = parts.some(part => /\bpipefail\b/.test(part))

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

// What the shell itself puts before a command, and an assignment that runs none.
const LEAD =
  /(?:[!({ ]+|(?:do|then|else|if|elif|while|until|sudo(?: -\S+)*) +|\w+=[^\s$`(]* +)/y

// Commands that say nothing of the work.
const DULL = new Set(
  'cd pushd popd export set source echo printf read sleep true for case done fi esac'.split(
    ' ',
  ),
)

/** The program a shell command is about, or null if none stands out. */
function programOf(command: string): string | null {
  for (const part of partsOf(command).filter((_, i) => i % 2 === 0)) {
    // Its name is at the start, and what follows can be very long.
    const rest = bare(part.trim().slice(0, 300), [LEAD, PREFIX])
    const name =
      /^(?:\S*\/)?((?:(?:npm|pnpm|yarn|bun) run [\w:]|[a-z])[\w.+:-]*)(?=[\s)]|$)/i.exec(rest)?.[1]

    // An `x` stands for something quoted, and says nothing either.
    if (name !== undefined && !DULL.has(name) && !/^x+$/.test(name)) {
      return name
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

type Result = {
  stdout?: string
  interrupted?: boolean
  backgroundTaskId?: string
  persistedOutputPath?: string
  stdoutHoldsOutputEnd?: boolean
}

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

  const result = (ran.result ?? {}) as Result
  const { backgroundTaskId: task, interrupted } = result

  // No error yet: it was sent to the background, or outlived its timeout.
  if (task !== undefined) {
    const pending = { task, pass: verdict(run, false), fail: verdict(run, true) }

    return { name, verdict: 'unclear', pending }
  }

  if (interrupted === true) {
    return { name, verdict: 'unclear' }
  }

  const code = codeIn(run, result)

  return {
    name,
    verdict: run.printed && code !== null ? verdict(run.printed.run, code > 0) : verdict(run, false),
  }
}

/** The exit code on the last line a command printed, or null if it is not there. */
function codeIn({ printed }: TestRun, result: Result): number | null {
  // Of a very long output there may be no more than the start.
  const isWhole = result.persistedOutputPath === undefined || result.stdoutHoldsOutputEnd === true

  if (printed === undefined || !isWhole) {
    return null
  }

  const last = (result.stdout ?? '').trimEnd().split('\n').at(-1) ?? ''
  const [before, after] = [printed.before.trimStart(), printed.after.trimEnd()]
  const code = last.slice(before.length, last.length - after.length)

  return last === before + code + after && /^\d{1,3}$/.test(code) ? Number(code) : null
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

const dollars = (usd: number) => (usd < 0.01 ? 'under $0.01' : `about $${usd.toFixed(2)}`)

/**
 * The text a person can paste anywhere. Counts, times, an estimate of the cost
 * and the test command's name only: no task names, paths or code, since those
 * can be private.
 */
export function receipt(hive: Hive): string {
  if (hive.bees.length === 0) {
    return 'No bees yet. Say "swarm it" with a job that splits.'
  }

  const groups = waves(hive)
  const rows = groups.map(
    (bees, i) => `wave ${i + 1}  ${bees.map(bee => SQUARES[bee.state]).join('')}`,
  )
  const time = clock(elapsed(hive))
  const cost = hive.cost === null ? 0 : hive.cost.to - hive.cost.from
  const lines = [
    `🐝 ${hive.mode.toUpperCase()} RECEIPT`,
    ...rows,
    [
      plural(hive.bees.length, 'bee'),
      plural(groups.length, 'wave'),
      hive.bees.length > 1 ? `${clock(worked(hive))} of work in ${time}` : time,
    ].join(', '),
    cost > 0 ? `${dollars(cost)} at API prices` : null,
    hive.clashes.length > 0
      ? `${plural(hive.clashes.length, 'file')} edited by more than one bee at once`
      : null,
    hive.check === null
      ? 'no test run seen'
      : `${hive.check.name} ${CHECK_WORDS[hive.check.verdict]}`,
  ]

  return lines.filter(line => line !== null).join('\n')
}
