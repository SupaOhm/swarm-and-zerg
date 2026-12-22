// A pixel bee, drawn with half blocks: two pixels to a cell, five cells tall.
import type { Hive } from '../types'

export type Run = { text: string; color?: string; backgroundColor?: string }

const WINGS_UP = [
  '.......WWWW.....',
  '......WwwwwW....',
  '.K.K..WwwwwW....',
  '..KK...WwwW.....',
  '..YYYYKKYYKKYY..',
  '.YYEYYKKYYKKYYY.',
  '.YYYYYKKYYKKYYKK',
  '.YYYYYKKYYKKYYY.',
  '..YYYYKKYYKKYY..',
  '....K...K...K...',
]

const WINGS_DOWN = [
  '................',
  '................',
  '.K.K.......WWWW.',
  '..KK...WWWWwwwwW',
  '..YYYYKWwwwwwwW.',
  '.YYEYYKKWWWWWYY.',
  '.YYYYYKKYYKKYYKK',
  '.YYYYYKKYYKKYYY.',
  '..YYYYKKYYKKYY..',
  '...K...K...K....',
]

export const BEE_COLUMNS = 16
export const BEE_ROWS = 5

const PALETTES: Record<Hive['mode'], Record<string, string>> = {
  swarm: { Y: '#ffc62e', K: '#6b4312', W: '#e8f4ff', w: '#a9cdf0', E: '#1a1208' },
  // Zerg it, and the bees mutate.
  zerg: { Y: '#b067ff', K: '#461878', W: '#e8f4ff', w: '#a9cdf0', E: '#ff2d2d' },
}

function cellOf(top: string | undefined, bottom: string | undefined): Run {
  if (top === undefined) {
    return bottom === undefined ? { text: ' ' } : { text: '▄', color: bottom }
  }

  if (bottom === undefined) {
    return { text: '▀', color: top }
  }

  return top === bottom
    ? { text: ' ', backgroundColor: top }
    : { text: '▀', color: top, backgroundColor: bottom }
}

function drawn(pixels: string[], palette: Record<string, string>, isRight: boolean) {
  return Array.from({ length: BEE_ROWS }, (_, row) => {
    const runs: Run[] = []

    for (let i = 0; i < BEE_COLUMNS; i += 1) {
      const at = isRight ? BEE_COLUMNS - 1 - i : i
      const cell = cellOf(
        palette[pixels[row * 2]?.[at] ?? '.'],
        palette[pixels[row * 2 + 1]?.[at] ?? '.'],
      )
      const last = runs.at(-1)

      if (
        last !== undefined &&
        last.color === cell.color &&
        last.backgroundColor === cell.backgroundColor
      ) {
        last.text += cell.text
      } else {
        runs.push(cell)
      }
    }

    return runs
  })
}

/** The bee's five rows, each a list of runs of one colour. */
export const bee = (mode: Hive['mode'], beat: number, isRight: boolean): Run[][] =>
  drawn(beat % 2 === 0 ? WINGS_UP : WINGS_DOWN, PALETTES[mode], isRight)
