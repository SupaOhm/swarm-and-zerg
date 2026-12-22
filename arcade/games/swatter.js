export const title = 'SWATTER'
export const hint = 'space or tap to flap'

const TINT = '#0e1f2b'
const STEP = 1 / 120 // longest physics step, so nothing is skipped at a long dt
const GRAVITY = 600
const FLAP = -180
const MAX_FALL = 260
const HOVER = 2 // seconds the bee waits for its first flap
const BEE_WIDTH = 22
const HALF_W = 9
const HALF_H = 6
const GROUND = 14
const SWATTER = 28
const HANDLE = 5
const SPACING = 150

export function create({ width, height, random }) {
  const floor = height - GROUND
  const gap = height < 200 ? 66 : 72
  const sway = 12
  const lowest = floor - gap / 2 - sway - 10
  const highest = gap / 2 + sway + 10
  const beeX = Math.round(Math.min(96, width * 0.28))

  let y = floor / 2
  let vy = 0
  let time = 0
  let travelled = 0
  let score = 0
  let isOver = false
  let isFlying = false
  let flapAt = -1
  let center = floor / 2
  const pairs = []

  const clamp = value => Math.max(highest, Math.min(lowest, value))
  const speed = () => 85 + Math.min(score, 25) * 1.4
  const gapAt = pair => pair.center + Math.sin(pair.phase + time * 1.6) * sway

  function spawn(x) {
    // Never so far from the last gap that the bee cannot get there.
    center = clamp(center + (random() * 2 - 1) * 70)
    pairs.push({ x, center, phase: random() * Math.PI * 2, isPassed: false })
  }

  function fill() {
    while (pairs[pairs.length - 1].x + SPACING < width + SPACING + SWATTER) {
      spawn(pairs[pairs.length - 1].x + SPACING)
    }
  }

  // Far enough off that a waiting bee is not flown into.
  spawn(Math.max(beeX + 230, width * 0.8))
  fill()

  const overlaps = (cx, halfWidth, top, bottom) =>
    Math.abs(beeX - cx) < HALF_W + halfWidth && y + HALF_H > top && y - HALF_H < bottom

  // The shape that art.swatter draws: a wide head at the gap, a thin handle behind it.
  function touches(pair) {
    const middle = gapAt(pair)
    const upper = middle - gap / 2
    const lower = middle + gap / 2
    const upperHead = Math.min(upper, SWATTER * 1.25)
    const lowerHead = Math.min(floor - lower, SWATTER * 1.25)

    return (
      overlaps(pair.x, SWATTER / 2, upper - upperHead, upper) ||
      overlaps(pair.x, HANDLE / 2, 0, upper - upperHead) ||
      overlaps(pair.x, SWATTER / 2, lower, lower + lowerHead) ||
      overlaps(pair.x, HANDLE / 2, lower + lowerHead, floor)
    )
  }

  function step(dt) {
    time += dt
    const moved = speed() * dt
    travelled += moved

    if (!isFlying && time >= HOVER) isFlying = true

    if (isFlying) {
      vy = Math.min(MAX_FALL, vy + GRAVITY * dt)
      y += vy * dt
    } else {
      y = floor / 2 + Math.sin(time * 5) * 3
    }

    for (const pair of pairs) pair.x -= moved
    while (pairs[0].x < -SWATTER) pairs.shift()
    fill()

    if (y - HALF_H <= 0 || y + HALF_H >= floor || pairs.some(touches)) {
      y = Math.max(HALF_H, Math.min(floor - HALF_H, y))
      isOver = true
      return
    }

    for (const pair of pairs) {
      if (!pair.isPassed && pair.x + SWATTER / 2 < beeX - HALF_W) {
        pair.isPassed = true
        score += 1
      }
    }
  }

  return {
    update(dt, input) {
      if (isOver) return

      if (input.action) {
        isFlying = true
        vy = FLAP
        flapAt = time
      }

      const steps = Math.max(1, Math.ceil(dt / STEP))
      for (let i = 0; i < steps && !isOver; i += 1) step(dt / steps)
    },

    draw(ctx, art) {
      art.clear(ctx, width, height, TINT)

      // Pollen drifting past, slower than the swatters.
      ctx.fillStyle = 'rgba(255, 214, 110, 0.35)'
      for (let i = 0; i < Math.ceil(width / 24); i += 1) {
        const span = width - 2
        const x = ((((i * 67 - travelled * (0.2 + (i % 3) * 0.1)) % span) + span) % span)
        ctx.fillRect(x, 6 + ((i * 41) % (floor - 12)), 2, 2)
      }

      pairs.forEach(pair => {
        if (pair.x - SWATTER / 2 >= width) return
        const middle = gapAt(pair)
        const upper = middle - gap / 2
        const lower = middle + gap / 2
        art.swatter(ctx, pair.x, upper / 2, SWATTER, upper, { isDown: true, color: art.colors.rose })
        art.swatter(ctx, pair.x, (lower + floor) / 2, SWATTER, floor - lower, { color: art.colors.zerg })
      })

      // The ground, scrolling under the bee.
      const tile = 32
      for (let x = -(travelled % tile); x < width; x += tile) {
        const left = Math.max(0, x)
        const right = Math.min(width, x + tile - 1)
        if (right > left) {
          art.block(ctx, (left + right) / 2, floor + GROUND / 2, right - left, GROUND, { color: art.colors.comb })
        }
      }
      ctx.fillStyle = art.colors.leaf
      ctx.fillRect(0, floor, width, 2)

      // Wings beat fast just after a flap.
      const isBeating = flapAt >= 0 && time - flapAt < 0.25
      art.bee(ctx, beeX, y, BEE_WIDTH, { frame: time * (isBeating ? 24 : 10) })

      if (isOver) {
        ctx.fillStyle = art.colors.paper
        for (let k = 0; k < 8; k += 1) {
          const angle = (Math.PI / 4) * k
          const x = beeX + Math.cos(angle) * 16
          const dotY = Math.max(1, Math.min(height - 3, y + Math.sin(angle) * 14))
          ctx.fillRect(x - 1, dotY - 1, 3, 3)
        }
      }
    },

    autopilot() {
      const next = pairs.find(pair => pair.x + SWATTER / 2 >= beeX - HALF_W)
      const target = next ? gapAt(next) : floor / 2
      // Flap on the way down, just under the middle; sooner when far below it.
      const isLow = y + vy / 60 > target + 10 && vy >= 0
      const isFarLow = y > target + 30 && vy > -90

      return { left: false, right: false, up: false, down: false, action: isLow || isFarLow }
    },

    get score() {
      return score
    },
    get isOver() {
      return isOver
    },
  }
}
