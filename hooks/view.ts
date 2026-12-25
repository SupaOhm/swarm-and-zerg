// What the band shows, worked out once for every surface that draws it.
import type { Hive } from '../types'
import type { Job, Shows } from './flight'
import {
  CHECK_WORDS,
  clashOf,
  clock,
  elapsed,
  isBusy,
  isCooking,
  waves,
} from './hive'

export type Tone = 'success' | 'error' | 'warning'

export type Row = {
  id: string
  task: string
  state: 'cooking' | 'landed' | 'lost'
  /** The last thing it did, or nothing yet. */
  deed: string
  time: string
}

export type View = {
  title: string
  isBusy: boolean
  /** One list of tones a wave, one tone a bee. */
  waves: Tone[][]
  facts: string
  /** Which file bees met in, for as long as the run is on show. */
  clash: string | null
  check: { text: string; tone: Tone } | null
  rows: Row[]
  more: number
}

const TONES = { cooking: 'warning', landed: 'success', lost: 'error' } as const

/** The band never takes more of the screen than this many bees. */
export const MOST_ROWS = 6

export function viewOf(hive: Hive, room = MOST_ROWS): View {
  const groups = waves(hive)
  const busy = isBusy(hive)
  // While bees cook, the current wave gets rows; the rest is in the squares.
  const current = busy ? (groups.at(-1) ?? []) : []
  const shown = current.slice(0, Math.max(1, Math.min(MOST_ROWS, room)))
  const cooking = hive.bees.filter(isCooking).length
  const lost = hive.bees.filter(bee => bee.state === 'lost').length
  const landed = hive.bees.length - cooking - lost
  const facts = [
    busy ? `${cooking} cooking` : null,
    landed > 0 ? `${landed} landed` : null,
    lost > 0 ? `${lost} lost` : null,
    clock(elapsed(hive)),
  ]

  return {
    title: `${hive.mode.toUpperCase()}${busy ? 'ING' : ''}`,
    isBusy: busy,
    waves: groups.map(bees => bees.map(bee => TONES[bee.state])),
    facts: facts.filter(one => one !== null).join(', '),
    clash: clashOf(hive)?.text ?? null,
    check:
      busy || hive.check === null
        ? null
        : {
            text: `${hive.check.name} ${CHECK_WORDS[hive.check.verdict]}`,
            tone: (
              { passed: 'success', failed: 'error', unclear: 'warning' } as const
            )[hive.check.verdict],
          },
    rows: shown.map(bee => ({
      id: bee.id,
      task: bee.task,
      state: bee.state,
      deed: bee.deed ?? '',
      time: clock((bee.endedAt ?? hive.now) - bee.startedAt),
    })),
    more: current.length - shown.length,
  }
}

/** The sky never holds more than this many; the band counts them all. */
const MOST_FLYING = 12

export type SkyProps = Shows & {
  mode: Hive['mode']
  jobs: Job[]
  /** The bees whose agent failed or was stopped. */
  lost: string[]
}

/** What flies: a bee for each agent at work, and now and then something else. */
export function skyOf(hive: Hive, elephant: number): SkyProps {
  const bees = hive.isShown ? hive.bees : []
  const landed = bees.filter(bee => bee.state === 'landed').length
  const clash = hive.clashes.at(-1)
  const hasPassed = !isBusy(hive) && landed > 0 && hive.check?.verdict === 'passed'

  return {
    mode: hive.mode,
    jobs: bees
      .map((bee, seed) => ({ ...bee, seed }))
      .filter(isCooking)
      .slice(0, MOST_FLYING)
      .map(({ id, task, deed, seed }) => ({ id, task, deed, seed })),
    lost: bees.filter(bee => bee.state === 'lost').map(bee => bee.id),
    bonk:
      clash === undefined
        ? null
        : {
            key: `${clash.path} ${clash.bees.length}`,
            file: clashOf(hive)?.file ?? '',
            bees: clash.bees,
          },
    // Only tests that passed bring the bees back.
    cheer: hasPassed
      ? {
          key: `${hive.check?.name} ${landed}`,
          text: `${hive.check?.name} passed`,
          bees: Math.min(MOST_FLYING, landed),
        }
      : null,
    elephant: elephant > 0 ? { key: `${elephant}` } : null,
  }
}

/** A bee's flight lane: always one bee, `width` cells wide, whatever the frame. */
export function lane(frame: number, seed: number, width: number): string {
  const span = width - 2
  // The emoji faces left, so it flies right to left and comes round again.
  const at = span - ((frame + seed * 7) % (span + 1))
  const trail = Array.from({ length: Math.min(5, span - at) }, (_, i) =>
    (frame + i) % 2 === 0 ? '.' : "'",
  ).join('')

  return `${' '.repeat(at)}🐝${trail}`.padEnd(width)
}
