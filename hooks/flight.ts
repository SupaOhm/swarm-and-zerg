// Who is in the sky and where, worked out from numbers and the frame alone.
import { BEE_COLUMNS, BEE_ROWS, ELEPHANT_COLUMNS, ELEPHANT_ROWS } from './sprite'

export type Job = { id: string; task: string; deed: string | null; seed: number }
export type Flyer = Job & {
  hatchedAt: number
  goneAt: number | null
  isLost: boolean
}

/** What the sky shows besides the bees at work, each under a key of its own. */
export type Shows = {
  /** The last file that bees met in, and who they are. */
  bonk: { key: string; file: string; bees: string[] } | null
  /** What passed, and how many bees come back for it. */
  cheer: { key: string; text: string; bees: number } | null
  elephant: { key: string } | null
}
/** A show happens once: it begins on the frame its key is first seen. */
type Begun<T> = T extends null ? null : T & { at: number }
export type Sky = {
  frame: number
  flyers: Flyer[]
} & { [K in keyof Shows]: Begun<Shows[K]> }
export type Spot = { x: number; y: number; isRight: boolean }

export const EMPTY_SKY: Sky = {
  frame: 0,
  flyers: [],
  bonk: null,
  cheer: null,
  elephant: null,
}

export const BANNER = 24
/** Frames a new bee takes to leave the prompt, and a done one to leave. */
export const HATCH = 12
export const LEAVE = 10
/** Frames two bees take to meet and to bounce apart, and until the word is gone. */
const MEET = 10
const BOUNCE = 14
export const BONK = MEET + BOUNCE + LEAVE
/** Frames the word takes to float up one row. */
const RISE = 3
/** Columns a frame. */
const CHEER_PACE = 3
const DRIFT_PACE = 1

/** The two bees that are on their way to bump into each other, or back. */
const bouncing = ({ frame, bonk }: Sky): string[] =>
  bonk !== null && frame - bonk.at < MEET + BOUNCE ? bonk.bees.slice(-2) : []

/**
 * The sky once these are the jobs at work: new bees hatch, done ones leave, and
 * the ones whose agent died fall.
 */
export function crewed(sky: Sky, jobs: Job[], lost: string[] = []): Sky {
  const atWork = new Map(jobs.map(job => [job.id, job]))
  // An agent is often done a moment after the edit that made its bee bounce.
  const busy = bouncing(sky)
  const kept = sky.flyers.filter(
    one => one.goneAt === null || sky.frame - one.goneAt < LEAVE,
  )
  const known = new Set(kept.map(one => one.id))
  const flyers = [
    ...kept.map(one => {
      const job = atWork.get(one.id)

      if (one.goneAt !== null || (job === undefined && busy.includes(one.id))) {
        return one
      }

      if (job === undefined) {
        return { ...one, goneAt: sky.frame, isLost: lost.includes(one.id) }
      }

      return job.deed === one.deed ? one : { ...one, deed: job.deed }
    }),
    ...jobs
      .filter(job => !known.has(job.id))
      .map(job => ({ ...job, hatchedAt: sky.frame, goneAt: null, isLost: false })),
  ]
  const isSame =
    flyers.length === sky.flyers.length &&
    flyers.every((one, i) => one === sky.flyers[i])

  return isSame ? sky : { ...sky, flyers }
}

const begun = <T extends { key: string }>(
  was: (T & { at: number }) | null,
  show: T | null,
  at: number,
) => (show === null ? null : was?.key === show.key ? was : { ...show, at })

/** The sky once these are the things to show. */
export function staged(sky: Sky, shows: Shows): Sky {
  const { frame, bonk, cheer, elephant } = sky
  const next = {
    // Bees that are still bouncing finish before the next two set out.
    bonk: bouncing(sky).length > 0 ? bonk : begun(bonk, shows.bonk, frame),
    cheer: begun(cheer, shows.cheer, frame),
    elephant: begun(elephant, shows.elephant, frame),
  }
  const isSame =
    next.bonk === bonk && next.cheer === cheer && next.elephant === elephant

  return isSame ? sky : { ...sky, ...next }
}

/** The sky once the hive has news. A bee that is done may still be in a show. */
export const updated = (sky: Sky, jobs: Job[], lost: string[], shows: Shows): Sky =>
  crewed(staged(sky, shows), jobs, lost)

const wave = (t: number) => 0.5 + 0.5 * Math.sin(t)

const ease = (t: number) => t * t * (3 - 2 * t)

const between = (low: number, n: number, high: number) =>
  Math.max(low, Math.min(high, n))

/** Where a bee is, or null once it has left. */
export function spotOf(
  bee: Flyer,
  frame: number,
  columns: number,
  rows: number,
  pace = 1,
): Spot | null {
  const age = frame - bee.hatchedAt
  const gone = bee.goneAt === null ? 0 : Math.max(0, frame - bee.goneAt)

  if (gone >= LEAVE) {
    return null
  }

  const width = Math.max(0, columns - BEE_COLUMNS)
  const height = Math.max(0, rows - BEE_ROWS)
  // Rates that share no short period, so bees never fall into step.
  const across = pace * (0.021 + 0.006 * ((bee.seed * 0.618) % 1))
  const down = pace * (0.031 + 0.011 * ((bee.seed * 0.414) % 1))
  const turn = age * across + bee.seed * 2.4
  const out = ease(Math.min(1, age / HATCH))
  // It comes up from the prompt and, when its job is done, goes off the top.
  const x = width / 2 + (wave(turn) * width - width / 2) * out
  const y = height + (wave(age * down + bee.seed * 1.7) * height - height) * out
  const exit = bee.isLost ? rows : -BEE_ROWS

  return {
    x: Math.round(x),
    y: Math.round(y + ease(gone / LEAVE) * (exit - y)),
    isRight: Math.cos(turn) > 0,
  }
}

/**
 * Where two bees are, some frames after they set out to meet head to head, and
 * where the word for it is once they have.
 */
export function bonked(
  one: Spot,
  other: Spot,
  age: number,
  columns: number,
): { spots: [Spot, Spot]; word: { x: number; y: number } | null } {
  const pull =
    age < MEET ? ease(age / MEET) : ease(Math.max(0, 1 - (age - MEET) / BOUNCE))
  const half = BEE_COLUMNS / 2
  // They meet well to the right, where a line of text is most likely to be over.
  const x = Math.max(half, Math.min(columns * 0.7, columns - BEE_COLUMNS - half - 1))
  const y = (one.y + other.y) / 2
  const isLeft = one.x <= other.x
  const pulled = (spot: Spot, isOnLeft: boolean): Spot => ({
    x: Math.round(spot.x + ((isOnLeft ? x - half : x + half) - spot.x) * pull),
    y: Math.round(spot.y + (y - spot.y) * pull),
    isRight: pull > 0 ? isOnLeft : spot.isRight,
  })

  // The word floats up from there. Text may cover it at first, and is soon past.
  const risen = Math.floor((age - MEET) / RISE)

  return {
    spots: [pulled(one, isLeft), pulled(other, !isLeft)],
    word:
      age < MEET
        ? null
        : { x: Math.round(x + half), y: Math.max(0, Math.round(y) - 1 - risen) },
  }
}

/** Where every bee is by now, and the word for two that have just met. */
export function flown(
  sky: Sky,
  columns: number,
  rows: number,
  pace = 1,
): { spots: Map<string, Spot | null>; word: { x: number; y: number } | null } {
  const { frame, flyers, bonk } = sky
  const spotAt = (one: Flyer, at: number) => spotOf(one, at, columns, rows, pace)
  const spots = new Map(flyers.map(one => [one.id, spotAt(one, frame)]))
  const pair = (bonk?.bees ?? [])
    .slice(-2)
    .flatMap(id => flyers.filter(one => one.id === id))
  const [one, other] = pair
  const from = one && spots.get(one.id)
  const to = other && spots.get(other.id)

  if (bonk === null || frame - bonk.at >= BONK || !from || !to) {
    return { spots, word: null }
  }

  const age = frame - bonk.at
  const met = bonked(from, to, age, columns).spots
  // The word belongs to where they hit, wherever the two have gone since.
  const [here, there] = [one, other].map(bee => spotAt(bee, bonk.at + MEET))

  return {
    spots: spots.set(one.id, met[0]).set(other.id, met[1]),
    word: here && there ? bonked(here, there, age, columns).word : null,
  }
}

/** Bees in a wedge that crosses the window once: where each one is by now. */
export function wedge(
  count: number,
  age: number,
  columns: number,
  rows: number,
): Spot[] {
  const height = Math.max(0, rows - BEE_ROWS)

  return Array.from({ length: count }, (_, i) => {
    const rank = Math.ceil(i / 2)

    return {
      x: age * CHEER_PACE - BEE_COLUMNS - rank * (BEE_COLUMNS - 1),
      // Three rows apart, the wedge leaves a row free behind the first bee.
      y: between(0, Math.floor(height / 2) + (i % 2 === 0 ? 3 : -3) * rank, height),
      isRight: true,
    }
  })
}

/** Where the elephant is on its way from right to left. */
export function drift(
  age: number,
  columns: number,
  rows: number,
): { x: number; y: number } {
  const height = Math.max(0, rows - ELEPHANT_ROWS)

  return {
    x: columns - age * DRIFT_PACE,
    y: Math.round(between(0, height * 0.4 + 2 * Math.sin(age * 0.12), height)),
  }
}

/** What the elephant tows, so that nobody takes it for one. */
export const NOT_AN_AGENT = '~~ not an agent'

/** The sky without the shows that have left the window. */
export function lingering(sky: Sky, columns: number): Pick<Sky, 'cheer' | 'elephant'> {
  const { frame, cheer, elephant } = sky
  const last = (show: { bees: number; text: string }) =>
    Math.max(show.text.length + 4, Math.ceil(show.bees / 2) * BEE_COLUMNS) + BEE_COLUMNS
  const isCheerOver =
    cheer === null || (frame - cheer.at) * CHEER_PACE - last(cheer) > columns
  const isElephantOver =
    elephant === null ||
    (frame - elephant.at) * DRIFT_PACE >
      columns + ELEPHANT_COLUMNS + 1 + NOT_AN_AGENT.length

  return {
    cheer: isCheerOver ? null : cheer,
    elephant: isElephantOver ? null : elephant,
  }
}

/** Whether anything still moves. A sky where nothing does is not drawn again. */
export function isMoving(sky: Sky, columns: number): boolean {
  const { cheer, elephant } = lingering(sky, columns)

  return sky.flyers.length > 0 || cheer !== null || elephant !== null
}

export function banner(task: string): string {
  return task.length <= BANNER ? task : `${task.slice(0, BANNER - 1).trimEnd()}…`
}
