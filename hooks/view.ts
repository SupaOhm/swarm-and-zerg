// What the band shows, worked out once for every surface that draws it.
import type { Hive } from '../types'
import {
  CHECK_WORDS,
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
  time: string
}

export type View = {
  title: string
  isBusy: boolean
  /** One list of tones a wave, one tone a bee. */
  waves: Tone[][]
  facts: string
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
      time: clock((bee.endedAt ?? hive.now) - bee.startedAt),
    })),
    more: current.length - shown.length,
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
