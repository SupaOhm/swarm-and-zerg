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

function drawn(pixels: string[], palette: Record<string, string>, isMirrored: boolean) {
  const columns = pixels[0]?.length ?? 0

  return Array.from({ length: pixels.length / 2 }, (_, row) => {
    const runs: Run[] = []

    for (let i = 0; i < columns; i += 1) {
      const at = isMirrored ? columns - 1 - i : i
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

/**
 * The part of a picture that is inside the window, and where that part goes.
 * Left to the terminal, a line that runs over the edge would wrap or end in “…”.
 */
export function cropped(
  art: Run[][],
  { x, y }: { x: number; y: number },
  columns: number,
  rows: number,
): { art: Run[][]; x: number; y: number } {
  const inside = art.slice(Math.max(0, -y), Math.max(0, rows - y)).map(runs => {
    let end = 0

    return runs
      .map(run => {
        const start = end
        end += run.text.length

        return {
          ...run,
          text: run.text.slice(
            Math.max(0, -x - start),
            Math.max(0, columns - x - start),
          ),
        }
      })
      .filter(run => run.text !== '')
  })

  return {
    art: inside.some(runs => runs.length > 0) ? inside : [],
    x: Math.max(0, x),
    y: Math.max(0, y),
  }
}

/** The bee's five rows, each a list of runs of one colour. */
export const bee = (
  mode: Hive['mode'],
  beat: number,
  isRight: boolean,
  isUpsideDown = false,
): Run[][] => {
  const pixels = beat % 2 === 0 ? WINGS_UP : WINGS_DOWN

  return drawn(isUpsideDown ? pixels.toReversed() : pixels, PALETTES[mode], isRight)
}

const EARS_UP = [
  '........DDDDD...............',
  '.......DLLLLLD..............',
  '.......DLLLLLD..............',
  '......PDLLLLLDPPPPPPP.......',
  '....PPPPDLLLDPPPPPPPPPP.....',
  '...PPPPPPDDDPPPPPPPPPPPP....',
  '...PPEPPPPPPPPPPPPPPPPPPP...',
  '...PPPPPPPPPPPPPPPPPPPPPP...',
  '..PPPPPPPPPPPPPPPPPPPPPPPD..',
  '..PPPPPPPPPPPPPPPPPPPPPPPD..',
  '..PPTTPPPPPPPPPPPPPPPPPPP.D.',
  '..PP.TTPPPPPPPPPPPPPPPPPP...',
  '..PP...PPPPPPPPPPPPPPPPPP...',
  'D.PP....PPPP..PPP..PPPPP....',
  'DPPP....PPPP..PPP..PPPPP....',
  '.PP.....NNNN..NNN..NNNNN....',
]

const EARS_DOWN = [
  '............................',
  '............................',
  '............................',
  '......PPPP..PPPPPPPPP.......',
  '....PPPPPPPPPPPPPPPPPPP.....',
  '...PPPPPPDDDDPPPPPPPPPPP....',
  '...PPEPPDLLLLDPPPPPPPPPPP...',
  '...PPPPPDLLLLLDPPPPPPPPPP...',
  '..PPPPPPDLLLLLDPPPPPPPPPPD..',
  '..PPPPPPDLLLLLDPPPPPPPPPPD..',
  '..PPTTPPDDLLLDDPPPPPPPPPP.D.',
  '..PP.TTPPDDDDDPPPPPPPPPPP...',
  '..PP...PPPPPPPPPPPPPPPPPP...',
  'D.PP....PPPP..PPP..PPPPP....',
  'DPPP....PPPP..PPP..PPPPP....',
  '.PP.....NNNN..NNN..NNNNN....',
]

export const ELEPHANT_COLUMNS = 28
export const ELEPHANT_ROWS = 8

const PINK: Record<string, string> = {
  P: '#ff8fc4',
  D: '#c9518d',
  L: '#ffc4e0',
  T: '#fff6e8',
  N: '#ffe3f0',
  E: '#2a1020',
}

/** The one thing in the sky that is not an agent. It flies with its ears. */
export const elephant = (beat: number): Run[][] =>
  drawn(beat % 2 === 0 ? EARS_UP : EARS_DOWN, PINK, false)
