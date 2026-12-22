// The checks the agents never saw: twelve for each arcade game, each one from a
// sentence of arcade/README.md. They score a build from the outside.
//
//   node tests/arcade-rules.mjs            the games in arcade/
//   node tests/arcade-rules.mjs <folder>   any other build of them
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const GAMES = ['ghost-pong', 'bee-line', 'honey-drop', 'swatter', 'bug-rush', 'hive-stack']
const IDLE = { left: false, right: false, up: false, down: false, action: false }
const FRAME = 1 / 60

const here = fileURLToPath(import.meta.url)
const folder = resolve(process.argv[2] ?? join(dirname(here), '..', 'arcade'))
const only = process.argv[3]

/** The same numbers for the same seed, between 0 and 1. */
function seeded(seed) {
  let a = seed >>> 0

  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)

    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** A canvas context that accepts anything. */
const canvas = new Proxy(
  {},
  {
    get: (_, key) =>
      key === 'canvas'
        ? { width: 320, height: 240 }
        : () => ({ addColorStop() {}, width: 10 }),
    set: () => true,
  },
)

/** Every call one frame makes to `art`, as [name, ...values]. */
function drawn(game) {
  const calls = []
  const plain = value => {
    if (typeof value === 'number' && !Number.isFinite(value)) {
      throw new Error(`drew ${value}`)
    }
    if (typeof value !== 'object' || value === null) return value

    return value === canvas ? 'ctx' : JSON.stringify(value)
  }
  const colors = new Proxy({}, { get: (_, name) => `#${String(name)}` })
  const art = new Proxy(
    {},
    {
      get: (_, name) =>
        name === 'colors'
          ? colors
          : (...values) => {
              calls.push([String(name), ...values.map(plain)])
            },
    },
  )
  game.draw(canvas, art)

  return calls
}

const count = (calls, name) => calls.filter(call => call[0] === name).length
const picture = game => JSON.stringify([game.score, game.isOver, drawn(game)])

function checksFor(module, name) {
  const make = (seed, width = 320, height = 240) =>
    module.create({ width, height, random: seeded(seed) })

  /** Plays on until time is up or the game is over. Returns the seconds played. */
  const play = (game, seconds, { input = g => g.autopilot(), each } = {}) => {
    const frames = Math.round(seconds / FRAME)
    let i = 0
    for (; i < frames && !game.isOver; i += 1) {
      game.update(FRAME, input(game, i))
      each?.(game, i)
    }

    return i * FRAME
  }
  const idle = { input: () => IDLE }
  const lasts = (seed, width, height) => {
    const game = make(seed, width, height)
    play(game, 30)

    return !game.isOver && Number.isInteger(game.score) && game.score >= 1
  }

  return {
    'has the shape the README asks for': () => {
      const game = make(1)

      return (
        typeof module.title === 'string' &&
        typeof module.hint === 'string' &&
        game.score === 0 &&
        game.isOver === false &&
        ['update', 'draw', 'autopilot'].every(key => typeof game[key] === 'function')
      )
    },
    'plays itself for 30 s, seeds 1 to 5': () => [1, 2, 3, 4, 5].every(seed => lasts(seed)),
    'so it does on the smallest court': () =>
      [1, 2, 3, 4, 5].every(seed => lasts(seed, 240, 180)),
    'and on the largest': () => [1, 2, 3, 4, 5].every(seed => lasts(seed, 640, 480)),
    'survives hiccups of 0.1 s': () =>
      [5, 6, 7].every(seed => {
        const game = make(seed)
        for (let i = 0; i < 900 && !game.isOver; i += 1) {
          game.update(i % 7 === 0 ? 0.1 : FRAME, game.autopilot())
          if (i % 20 === 0) drawn(game)
        }

        return game.score >= 1
      }),
    'same seed, same game': () => {
      const run = () => {
        const game = make(9)
        play(game, 20)

        return picture(game)
      }

      return run() === run()
    },
    'looking changes nothing': () => {
      const run = isBusy => {
        const game = make(12)
        for (let i = 0; i < 1200 && !game.isOver; i += 1) {
          const input = game.autopilot()
          if (isBusy) {
            game.autopilot()
            game.autopilot()
            if (i % 5 === 0) drawn(game)
          }
          game.update(FRAME, input)
        }

        return picture(game)
      }

      return run(false) === run(true)
    },
    'left alone, it ends within 60 s': () =>
      [21, 22, 23].every(seed => {
        const game = make(seed)
        play(game, 60, idle)

        return game.isOver === true
      }),
    'over is over': () => {
      const game = make(31)
      play(game, 60, idle)
      if (!game.isOver) return false

      const was = picture(game)
      for (let i = 0; i < 300; i += 1) {
        game.update(FRAME, {
          left: i % 3 === 0,
          right: i % 3 === 1,
          up: i % 4 === 0,
          down: i % 4 === 1,
          action: i % 5 === 0,
        })
      }

      return picture(game) === was
    },
    'reads no clock and no other chance': () => {
      const was = [Math.random, Date.now, performance.now]
      const forbidden = () => {
        throw new Error('forbidden')
      }
      Math.random = forbidden
      Date.now = forbidden
      performance.now = forbidden
      try {
        play(make(41), 10, { each: (game, i) => i % 30 === 0 && drawn(game) })

        return true
      } finally {
        ;[Math.random, Date.now, performance.now] = was
      }
    },
    'clears the court first, with a tint': () => {
      const [first] = drawn(make(51))

      return (
        first?.[0] === 'clear' &&
        first[2] === 320 &&
        first[3] === 240 &&
        typeof first[4] === 'string'
      )
    },
    'keeps its own rule': {
      // Each miss leaves one more ghost, and they stay.
      'ghost-pong': () => {
        const game = make(61)
        let was = 0
        let isGrowing = true
        play(game, 60, {
          ...idle,
          each: () => {
            const ghosts = count(drawn(game), 'ghost')
            if (ghosts < was) isGrowing = false
            was = Math.max(was, ghosts)
          },
        })

        return game.isOver && isGrowing && was >= 2 && was <= 3
      },
      // Three bees and one more for each flower, one flower, no turning back.
      'bee-line': () => {
        const game = make(62)
        let isRight = true
        play(game, 25, {
          each: () => {
            const calls = drawn(game)
            if (count(calls, 'bee') !== 3 + game.score || count(calls, 'flower') !== 1) {
              isRight = false
            }
          },
        })
        const isSafe = ['left', 'right', 'up', 'down'].every(key => {
          const other = make(63)
          play(other, 0.5, { input: () => ({ ...IDLE, [key]: true }) })

          return !other.isOver
        })

        return isRight && isSafe && game.score >= 2
      },
      // There is always a jar, and bugs fall among the drops.
      'honey-drop': () => {
        const game = make(64)
        let bugs = 0
        let hasJar = true
        play(game, 30, {
          each: (_, i) => {
            if (i % 6 !== 0) return
            const calls = drawn(game)
            bugs += count(calls, 'bug')
            if (count(calls, 'jar') < 1) hasJar = false
          },
        })

        return bugs > 0 && hasJar && game.score >= 5
      },
      // Swatters come in pairs, and the gap between them moves.
      swatter: () => {
        const game = make(65)
        const gaps = new Set()
        let isPaired = true
        play(game, 30, {
          each: (_, i) => {
            if (i % 6 !== 0) return
            const swatters = drawn(game).filter(call => call[0] === 'swatter')
            if (swatters.length % 2 !== 0) isPaired = false
            for (const one of swatters) {
              if (String(one[6]).includes('true')) gaps.add(Math.round(one[5]))
            }
          },
        })

        return isPaired && gaps.size >= 3 && game.score >= 3
      },
      // A bug that is hit scores one and is gone.
      'bug-rush': () => {
        const game = make(66)
        const first = count(drawn(game), 'bug')
        let bugs = first
        let score = 0
        let isFair = true
        play(game, 30, {
          each: () => {
            const now = count(drawn(game), 'bug')
            if (now <= bugs && bugs - now !== game.score - score) isFair = false
            bugs = now
            score = game.score
          },
        })

        return isFair && first >= 6 && game.score >= 5
      },
      // Pressed well it scores, and never pressed it still ends.
      'hive-stack': () => {
        const game = make(67)
        play(game, 30)
        const alone = make(68)
        const seconds = play(alone, 60, idle)

        return game.score >= 5 && alone.isOver && seconds > 2
      },
    }[name],
  }
}

async function one(name) {
  const module = await import(pathToFileURL(join(folder, 'games', `${name}.js`)))
  const missed = []
  let passed = 0
  for (const [title, check] of Object.entries(checksFor(module, name))) {
    try {
      if (check() === true) passed += 1
      else missed.push(title)
    } catch (error) {
      missed.push(`${title} (${error.message})`)
    }
  }
  console.log(JSON.stringify({ passed, missed }))
}

function all() {
  let total = 0
  for (const name of GAMES) {
    let result = { passed: 0, missed: ['there is no game, or it never finished'] }
    if (existsSync(join(folder, 'games', `${name}.js`))) {
      // A process of its own, so a game that hangs is only that game's trouble.
      const run = spawnSync(process.execPath, [here, folder, name], {
        encoding: 'utf8',
        timeout: 60_000,
      })
      try {
        result = JSON.parse(run.stdout)
      } catch {}
    }
    total += result.passed
    console.log(`${name.padEnd(11)} ${String(result.passed).padStart(2)}/12`)
    for (const title of result.missed) console.log(`            missed: ${title}`)
  }
  console.log(`${total} of ${GAMES.length * 12} checks pass`)
  process.exitCode = total === GAMES.length * 12 ? 0 : 1
}

if (only === undefined) all()
else await one(only)
