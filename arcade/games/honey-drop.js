export const title = 'HONEY DROP'
export const hint = 'left and right arrows'

const JAR_WIDTH = 40
const JAR_HEIGHT = 36
const HALF = JAR_WIDTH / 2
const EDGE = HALF + 4 // how near a wall the jar, and anything falling, can be
const DROP = 11
const BUG = 18
const TOP = 9
const FULL = 20 // drops to fill a jar

const clamp = (value, low, high) => Math.max(low, Math.min(high, value))

export function create({ width, height, random }) {
  const floor = height - 8
  const mouth = floor - JAR_HEIGHT
  const jarSpeed = width * 0.9
  const gap = height * 0.32 // height between one falling thing and the next

  let x = width / 2
  let score = 0
  let lives = 3
  let time = 0
  let until = 0 // how far to fall before the next thing appears
  let spawned = 0
  let wasBug = false
  let pathX = width / 2 // the last drop's place: the next is within reach of it
  let since = 0 // things spawned since that drop
  let glow = 0
  let hurt = 0
  let cheer = 0
  let items = [] // lowest first
  let bits = []

  // Always rising with the score, towards 2.5 times the first speed.
  const speed = () => (height / 2.8) * (1 + (1.5 * score) / (score + 40))

  function spawn(y) {
    spawned += 1
    since += 1
    const isBug = spawned > 2 && !wasBug && random() < 0.25 + Math.min(0.2, score / 200)
    // What the jar can cover in the time between two things, with room to spare.
    const reach = Math.min(width * 0.6, (jarSpeed * gap * 0.55) / speed())
    const span = width - EDGE * 2
    let at

    if (isBug) {
      // Half the bugs come down where the jar is likely to be.
      at = random() < 0.5 ? pathX + (random() * 2 - 1) * JAR_WIDTH : EDGE + random() * span
      at = clamp(at, EDGE, width - EDGE)
    } else {
      at = pathX + (random() * 2 - 1) * reach * since
      // Bounce off the walls, so drops do not pile up in the corners.
      if (at < EDGE) at = EDGE * 2 - at
      if (at > width - EDGE) at = (width - EDGE) * 2 - at
      at = clamp(at, EDGE, width - EDGE)
      pathX = at
      since = 0
    }

    wasBug = isBug
    items.push({ x: at, y, isBug, isMissed: false })
  }

  function burst(at, y, color, count, power) {
    for (let i = 0; i < count; i += 1) {
      const side = count === 1 ? 0 : (i / (count - 1)) * 2 - 1
      bits.push({ x: at, y, vx: side * power, vy: -power * (1.6 - Math.abs(side)), color, life: 0.45 })
    }
  }

  function loseLife() {
    lives -= 1
    hurt = 0.35
  }

  return {
    update(dt, input) {
      if (lives <= 0) return

      time += dt
      glow = Math.max(0, glow - dt)
      hurt = Math.max(0, hurt - dt)
      cheer = Math.max(0, cheer - dt)

      const from = x
      const push = (input.right ? 1 : 0) - (input.left ? 1 : 0)
      x = clamp(x + push * jarSpeed * dt, EDGE, width - EDGE)

      const fall = speed() * dt

      for (const item of items) {
        const before = item.y
        item.y += fall

        if (!item.isMissed && before < mouth && item.y >= mouth && lives > 0) {
          // Where the jar was at the moment this crossed its mouth.
          const jarThen = from + (x - from) * ((mouth - before) / fall)

          if (Math.abs(item.x - jarThen) <= HALF) {
            item.isGone = true

            if (item.isBug) {
              loseLife()
              burst(item.x, mouth, '#58d68d', 7, 70)
            } else {
              score += 1
              glow = 0.2
              if (score % FULL === 0) cheer = 1
              burst(item.x, mouth, '#ffc62e', 5, 45)
            }
          } else {
            item.isMissed = true
          }
        }

        if (!item.isGone && item.y >= floor - 6) {
          item.isGone = true

          if (!item.isBug && lives > 0) {
            loseLife()
            burst(item.x, floor - 3, '#ff8f1f', 7, 55)
          }
        }
      }

      items = items.filter(item => !item.isGone)

      for (const bit of bits) {
        bit.life -= dt
        bit.vy += 320 * dt
        bit.x = clamp(bit.x + bit.vx * dt, 3, width - 3)
        bit.y = clamp(bit.y + bit.vy * dt, 3, floor - 2)
      }

      bits = bits.filter(bit => bit.life > 0)

      until -= fall

      while (until <= 0) {
        spawn(TOP - until)
        until += gap
      }
    },

    draw(ctx, art) {
      art.clear(ctx, width, height, hurt > 0 && lives > 0 ? '#3a1220' : '#1f0f1d')

      // Honey oozing along the ceiling.
      for (let i = 0; i * 32 < width; i += 1) {
        const long = 3 + ((i * 5) % 7)
        ctx.fillStyle = 'rgba(255, 143, 31, 0.35)'
        ctx.fillRect(i * 32, 0, Math.min(32, width - i * 32), 2)
        ctx.fillRect(Math.min(width - 4, i * 32 + 13), 2, 4, long)
      }

      art.block(ctx, width / 2, height - 4, width, 8, { color: art.colors.comb })

      const paint = item => {
        if (item.isBug) {
          art.bug(ctx, item.x, item.y, BUG, { frame: time * 8, color: art.colors.leaf })
        } else {
          art.drop(ctx, item.x, item.y, DROP)
        }
      }

      // What has missed falls behind the jar.
      items.filter(item => item.isMissed).forEach(paint)
      art.jar(ctx, x, floor - JAR_HEIGHT / 2, JAR_WIDTH, JAR_HEIGHT, { fill: (score % FULL) / FULL })

      if (glow > 0) {
        ctx.fillStyle = 'rgba(255, 243, 196, 0.8)'
        ctx.fillRect(x - HALF + 3, mouth, JAR_WIDTH - 6, 2)
      }

      items.filter(item => !item.isMissed).forEach(paint)

      if (lives > 0) {
        for (const bit of bits) art.ball(ctx, bit.x, bit.y, 4, { color: bit.color })
      }

      // Lives, top left; full jars, top right.
      for (let i = 0; i < lives; i += 1) art.drop(ctx, 12 + i * 13, 20, 9)

      for (let i = 0; i < Math.min(8, Math.floor(score / FULL)); i += 1) {
        art.jar(ctx, width - 14 - i * 17, 21, 11, 14, { fill: 1 })
      }

      if (cheer > 0) art.text(ctx, 'JAR FULL!', width / 2, height * 0.3, 18, { color: art.colors.honey })
    },

    autopilot() {
      const input = { left: false, right: false, up: false, down: false, action: false }
      const coming = items.filter(item => !item.isMissed)
      const next = coming[0]
      const drop = coming.find(item => !item.isBug)
      let goal = drop ? drop.x : x

      if (next?.isBug) {
        const left = (mouth - next.y) / speed()
        const then = x + clamp(goal - x, -jarSpeed * left, jarSpeed * left)

        // If heading for the drop would scoop up the bug, wait beside it.
        if (Math.abs(then - next.x) <= HALF + 4) {
          const sides = [next.x - HALF - 7, next.x + HALF + 7].filter(at => at >= EDGE && at <= width - EDGE)
          sides.sort((a, b) => Math.abs(a - goal) + Math.abs(a - x) - Math.abs(b - goal) - Math.abs(b - x))
          goal = sides[0]
        }
      }

      input.left = goal < x - 5
      input.right = goal > x + 5

      return input
    },

    get score() {
      return score
    },

    get isOver() {
      return lives <= 0
    },
  }
}
