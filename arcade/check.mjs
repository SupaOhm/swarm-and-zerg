// Plays every game without a screen: node check.mjs [name ...]
import { existsSync } from 'node:fs'

const ALL = ['ghost-pong', 'bee-line', 'honey-drop', 'swatter', 'bug-rush', 'hive-stack']
const IDLE = { left: false, right: false, up: false, down: false, action: false }
const names = process.argv.slice(2).length > 0 ? process.argv.slice(2) : ALL

/** A seeded random, so a failure can be played again. */
export function seeded(seed) {
  let a = seed >>> 0

  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)

    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Stands in for a canvas or for art.js, and throws on a number that is not one. */
export function stub(onCall = () => {}) {
  return new Proxy({}, {
    get: (_, key) =>
      key === 'colors'
        ? new Proxy({}, { get: () => '#ffffff' })
        : (...values) => {
            for (const value of values) {
              if (typeof value === 'number' && !Number.isFinite(value)) {
                throw new Error(`${String(key)} was given ${value}`)
              }
            }
            onCall(String(key), values)
          },
    set: () => true,
  })
}

const COURTS = [[320, 240], [240, 180], [640, 480]]

/** What the last frame looks like, as text. */
function picture(game) {
  const calls = []
  game.draw(stub(), stub((name, values) => calls.push(name, ...values.filter(one => typeof one !== 'object'))))

  return JSON.stringify([game.score, game.isOver, calls])
}

function problemsOf(module) {
  const problems = []
  const start = (seed, [width, height] = COURTS[0]) =>
    module.create({ width, height, random: seeded(seed) })
  const play = (game, frames, { dt = () => 1 / 60, busy = false, input } = {}) => {
    let i = 0
    for (; i < frames && !game.isOver; i += 1) {
      const next = input ?? game.autopilot()
      if (busy) {
        game.autopilot()
        game.draw(stub(), stub())
      }
      game.update(dt(i), next)
      if (i % 10 === 0) game.draw(stub(), stub())
    }

    return i / 60
  }

  if (typeof module.title !== 'string' || typeof module.hint !== 'string') {
    problems.push('title or hint is missing')
  }

  const fresh = start(1)
  if (fresh.score !== 0 || fresh.isOver !== false) problems.push('does not start at score 0, not over')

  for (const court of COURTS) {
    for (let seed = 1; seed <= 5; seed += 1) {
      const game = start(seed, court)
      const seconds = play(game, 30 * 60)
      const at = `seed ${seed} on ${court.join(' by ')}`
      if (game.isOver) problems.push(`autopilot died after ${seconds.toFixed(1)} s, ${at}`)
      if (!Number.isInteger(game.score) || game.score < 1) problems.push(`autopilot scored ${game.score}, ${at}`)
    }
  }

  const [one, two, busy] = [start(3), start(3), start(3)]
  play(one, 900)
  play(two, 900)
  play(busy, 900, { busy: true })
  if (picture(one) !== picture(two)) problems.push('the same seed gave two different games')
  if (picture(one) !== picture(busy)) problems.push('autopilot() or draw() changes the game')

  play(start(4), 900, { dt: i => (i % 7 === 0 ? 0.1 : 1 / 60) })

  const idle = start(2)
  play(idle, 60 * 60, { input: IDLE })
  if (!idle.isOver) {
    problems.push('still going after 60 s with no input')
  } else {
    const was = picture(idle)
    for (let i = 0; i < 300; i += 1) idle.update(1 / 60, { ...IDLE, action: i % 5 === 0, left: i % 3 === 0 })
    if (picture(idle) !== was) problems.push('update still changes it after the game is over')
  }

  return problems
}

if (import.meta.url === `file://${process.argv[1]}`) {
  let failed = 0

  for (const name of names) {
    const file = new URL(`./games/${name}.js`, import.meta.url)
    let problems

    try {
      problems = existsSync(file) ? problemsOf(await import(file)) : ['no such file']
    } catch (error) {
      problems = [error.message]
    }

    failed += problems.length > 0 ? 1 : 0
    console.log(`${problems.length > 0 ? 'FAIL' : 'ok  '} ${name}${problems.map(one => `\n       ${one}`).join('')}`)
  }

  console.log(`${names.length - failed} of ${names.length} games pass`)
  process.exitCode = failed > 0 ? 1 : 0
}
