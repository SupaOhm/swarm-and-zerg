// Who is in the sky and where, worked out from numbers and the frame alone.
import { BEE_COLUMNS, BEE_ROWS } from './sprite'

export type Job = { id: string; task: string; seed: number }
export type Flyer = Job & { hatchedAt: number; goneAt: number | null }
export type Sky = { frame: number; flyers: Flyer[] }
export type Spot = { x: number; y: number; isRight: boolean }

export const BANNER = 24
/** Frames a new bee takes to leave the prompt, and a done one to leave. */
export const HATCH = 12
export const LEAVE = 10

/** The sky once these are the jobs at work: new bees hatch, done ones leave. */
export function crewed(sky: Sky, jobs: Job[]): Sky {
  const atWork = new Set(jobs.map(job => job.id))
  const kept = sky.flyers.filter(
    one => one.goneAt === null || sky.frame - one.goneAt < LEAVE,
  )
  const known = new Set(kept.map(one => one.id))
  const flyers = [
    ...kept.map(one =>
      one.goneAt === null && !atWork.has(one.id)
        ? { ...one, goneAt: sky.frame }
        : one,
    ),
    ...jobs
      .filter(job => !known.has(job.id))
      .map(job => ({ ...job, hatchedAt: sky.frame, goneAt: null })),
  ]
  const isSame =
    flyers.length === sky.flyers.length &&
    flyers.every((one, i) => one === sky.flyers[i])

  return isSame ? sky : { ...sky, flyers }
}

const wave = (t: number) => 0.5 + 0.5 * Math.sin(t)

const ease = (t: number) => t * t * (3 - 2 * t)

/** Where a bee is, or null once it has left. */
export function spotOf(
  bee: Flyer,
  frame: number,
  columns: number,
  rows: number,
  pace = 1,
): Spot | null {
  const age = frame - bee.hatchedAt
  const gone = bee.goneAt === null ? 0 : frame - bee.goneAt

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

  return {
    x: Math.round(x),
    y: Math.round(y - ease(gone / LEAVE) * (y + BEE_ROWS)),
    isRight: Math.cos(turn) > 0,
  }
}

export function banner(task: string): string {
  return task.length <= BANNER ? task : `${task.slice(0, BANNER - 1).trimEnd()}…`
}
