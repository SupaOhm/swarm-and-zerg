// HIVE STACK: drop sliding blocks of honeycomb and build the tower.
// Heights here are measured up from the ground; only draw() turns them into
// screen positions.

export const title = 'HIVE STACK'
export const hint = 'space or tap to drop'

const BLOCK = 16
const GROUND = 14
const LIFT = 28
const SNAP = 3
const CROSSINGS = 4
const GRAVITY = 1400
const MAX_SPEED = 360 // 6 px a frame, so no pass can skip the snap window
const COLORS = ['#ffc62e', '#ffab24', '#ff8f1f', '#ffab24']

export function create({ width, height, random }) {
  const base = Math.round(width * 0.4)
  const stack = [{ x: Math.round((width - base) / 2), width: base }]
  let debris = []
  let slider
  let falling = null
  let score = 0
  let isOver = false
  let camera = 0
  let flash = 0
  let time = 0

  const top = () => stack[stack.length - 1]
  const speed = () => Math.min(MAX_SPEED, width * (0.45 + score * 0.008))

  function spawn() {
    const size = top().width
    const direction = random() < 0.5 ? 1 : -1
    slider = { x: direction > 0 ? 0 : width - size, width: size, direction, crossed: 0 }
  }

  function drop() {
    falling = { x: slider.x, width: slider.width, bottom: stack.length * BLOCK + LIFT, fall: 160, isMiss: false }
    const under = top()

    // A near perfect drop slides into place and keeps all of its width.
    if (Math.abs(falling.x - under.x) <= SNAP) {
      falling.x = under.x
      falling.isPerfect = true
    }

    falling.isMiss = !overlaps(falling, under)
  }

  const overlaps = (a, b) => Math.min(a.x + a.width, b.x + b.width) > Math.max(a.x, b.x)

  /** Where a falling block comes to rest: on the highest thing under it. */
  function floorUnder(piece) {
    let level = stack.length
    while (level > 0 && !overlaps(piece, stack[level - 1])) level -= 1

    return level * BLOCK
  }

  function slide(dt) {
    let distance = speed() * dt
    const limit = width - slider.width

    while (distance > 0) {
      const room = slider.direction > 0 ? limit - slider.x : slider.x

      if (distance < room) {
        slider.x += slider.direction * distance
        return
      }

      distance -= room
      slider.x = slider.direction > 0 ? limit : 0
      slider.direction = -slider.direction
      slider.crossed += 1

      if (slider.crossed >= CROSSINGS) {
        drop()
        return
      }
    }
  }

  function cut(x, size, bottom, side, color) {
    debris.push({ x, width: size, bottom, speed: 0, drift: side * 30, color })
  }

  function land() {
    const under = top()
    const left = Math.max(falling.x, under.x)
    const right = Math.min(falling.x + falling.width, under.x + under.width)
    const bottom = stack.length * BLOCK
    const color = COLORS[stack.length % COLORS.length]

    if (falling.x < left) cut(falling.x, left - falling.x, bottom, -1, color)
    if (falling.x + falling.width > right) cut(right, falling.x + falling.width - right, bottom, 1, color)
    if (falling.isPerfect) flash = 0.7

    stack.push({ x: left, width: right - left })
    score += 1
    falling = null
    spawn()
  }

  /** Where the ground line is on the screen. */
  const screen = up => height - GROUND - up + camera
  const climb = () => Math.max(0, stack.length * BLOCK - (height * 0.45 - GROUND))

  spawn()

  return {
    update(dt, input) {
      if (isOver) return
      time += dt
      flash = Math.max(0, flash - dt)

      for (const piece of debris) {
        piece.speed += GRAVITY * 0.5 * dt
        piece.bottom -= piece.speed * dt
        piece.x += piece.drift * dt
      }

      debris = debris.filter(piece => screen(piece.bottom + BLOCK) < height)

      if (falling === null) {
        if (input.action) drop()
        else slide(dt)
      }

      if (falling !== null) {
        falling.fall += GRAVITY * dt
        const floor = falling.isMiss ? floorUnder(falling) : stack.length * BLOCK
        falling.bottom = Math.max(floor, falling.bottom - falling.fall * dt)

        if (!falling.isMiss) {
          if (falling.bottom === floor) land()
        } else if (falling.bottom === floor || screen(falling.bottom + BLOCK) >= height) {
          isOver = true
        }
      }

      camera += (climb() - camera) * Math.min(1, dt * 7)
    },

    draw(ctx, art) {
      art.clear(ctx, width, height, '#1d1309')

      /** A block of comb, trimmed to the court. */
      const comb = (x, bottom, size, color) => {
        const left = Math.max(0, x)
        const right = Math.min(width, x + size)
        const above = Math.max(0, screen(bottom + BLOCK))
        const below = Math.min(height, screen(bottom))
        if (right <= left || below <= above) return
        art.block(ctx, (left + right) / 2, (above + below) / 2, right - left, below - above, { color })

        // Cells set into the wax.
        if (below - above < BLOCK) return
        ctx.fillStyle = 'rgba(107, 67, 18, 0.45)'

        for (let i = 0; 6 + i * 12 + 6 <= right - left - 4; i += 1) {
          ctx.fillRect(left + 6 + i * 12, above + 5, 6, 6)
          ctx.fillRect(left + 7.5 + i * 12, above + 4, 3, 8)
        }
      }

      for (const piece of debris) comb(piece.x, piece.bottom, piece.width, piece.color)

      // The ground, then the tower standing on it.
      const soil = screen(0)

      if (soil < height) {
        art.block(ctx, width / 2, (soil + height) / 2, width, height - soil, { color: art.colors.comb })
      }

      stack.forEach((one, level) => comb(one.x, level * BLOCK, one.width, COLORS[level % COLORS.length]))

      if (flash > 0 && !isOver) {
        const one = top()
        const y = screen(stack.length * BLOCK)
        ctx.globalAlpha = Math.min(1, flash * 2)

        if (y >= 0 && y + 2 <= height) {
          ctx.fillStyle = art.colors.paper
          ctx.fillRect(one.x, y, one.width, 2)
        }

        const x = Math.max(32, Math.min(width - 32, one.x + one.width / 2))
        const above = screen(stack.length * BLOCK + 9) - (0.7 - flash) * 10
        if (above > 6 && above < height - 6) art.text(ctx, 'PERFECT', x, above, 10)
        ctx.globalAlpha = 1
      }

      const block = falling ?? slider
      const bottom = falling?.bottom ?? stack.length * BLOCK + LIFT
      const color = falling?.isMiss ? art.colors.rose : COLORS[stack.length % COLORS.length]
      comb(block.x, bottom, block.width, color)

      if (falling === null) {
        const y = screen(bottom + BLOCK)
        const x = Math.max(11, Math.min(width - 11, slider.x + slider.width / 2))

        // The bee that hauls the block, and how many crossings it has left.
        if (y - 14 >= 0) {
          art.bee(ctx, x, y - 7, 18, { frame: time * 12, isRight: slider.direction > 0 })
        }

        if (y - 19 >= 0) {
          for (let i = 0; i < CROSSINGS; i += 1) {
            ctx.fillStyle = i < CROSSINGS - slider.crossed ? art.colors.paper : 'rgba(246, 241, 231, 0.2)'
            ctx.fillRect(x - 11 + i * 6, y - 18, 4, 3)
          }
        }
      }
    },

    autopilot() {
      const input = { left: false, right: false, up: false, down: false, action: false }

      if (!isOver && falling === null) {
        // Now and then a hair off, so there is something to trim while it shows off.
        const isSloppy = score % 4 === 2 && slider.width > width * 0.25
        const off = isSloppy ? (score % 8 === 2 ? 9 : -9) : 0
        const aim = Math.max(0, Math.min(width - slider.width, top().x + off))
        input.action = Math.abs(slider.x - aim) <= Math.max(SNAP, speed() / 120)
      }

      return input
    },

    get score() {
      return score
    },

    get isOver() {
      return isOver
    },
  }
}
