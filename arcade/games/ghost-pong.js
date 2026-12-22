// Pong, but every miss leaves a ghost.
export const title = 'GHOST PONG'
export const hint = 'up and down'

const STEP = 1 / 240 // the longest slice of time, so nothing passes through anything
const FREEZE = 0.5
const SPAWN = 1 // seconds a new ghost takes to turn solid
const SERVE = 0.8

const clamp = (value, low, high) => Math.max(low, Math.min(high, value))

/** Folds a straight path back between two walls. */
function fold(y, low, high) {
  const span = high - low
  const t = (((y - low) % (2 * span)) + 2 * span) % (2 * span)

  return low + (t > span ? 2 * span - t : t)
}

export function create({ width, height, random }) {
  const size = Math.min(width / 320, height / 240)
  const radius = 4.5 * size + 0.5
  const paddleWidth = 7 * size + 1
  const paddleHeight = height * 0.2
  const paddleSpeed = height * 1.2
  const mine = { x: 16 * size, y: height / 2 }
  const house = { x: width - 16 * size, y: height / 2 }
  const face = mine.x + paddleWidth / 2
  const houseFace = house.x - paddleWidth / 2
  const ghostWidth = 22 * size + 2
  const ghostHeight = (ghostWidth * 10) / 12
  const bob = 4 * size
  const ball = { x: houseFace - radius, y: height / 2, vx: 0, vy: 0 }
  const ghosts = []
  let trail = []
  let score = 0
  let lives = 3
  let frozen = 0
  let serving = SERVE
  let flash = 0
  let time = 0

  const pace = () => width * 0.42 * Math.min(2.3, 1 + score * 0.06)

  /** The house sends the ball to a spot the paddle is not covering, but can reach. */
  function houseShot() {
    const vx = pace()
    const seconds = (ball.x - face - radius) / vx
    const gap = paddleHeight / 2 + radius + 12 * size
    const reach = paddleHeight / 2 + paddleSpeed * seconds * 0.6
    const low = radius
    const high = height - radius
    const above = [Math.max(low, mine.y - reach), Math.min(high, mine.y - gap)]
    const below = [Math.max(low, mine.y + gap), Math.min(high, mine.y + reach)]
    const first = Math.max(0, above[1] - above[0])
    const second = Math.max(0, below[1] - below[0])
    const pick = random() * (first + second)
    const target = pick < first ? above[0] + pick : below[0] + pick - first
    // Sometimes off a wall, if that does not make the shot too steep.
    const wall = random()
    let aim = target
    if (wall < 0.25) aim = 2 * low - target
    else if (wall < 0.5) aim = 2 * high - target
    if (Math.abs(aim - ball.y) > (ball.x - face - radius) * 1.2) aim = target
    ball.vx = -vx
    ball.vy = (aim - ball.y) / seconds
  }

  function miss() {
    lives -= 1
    flash = 0.4
    const angle = 0.45 + random() * 0.65
    const speed = height * (0.17 + random() * 0.07)
    const top = ghostHeight / 2 + bob
    ghosts.push({
      x: ghostWidth / 2,
      baseY: clamp(ball.y, top, height - top),
      y: clamp(ball.y, top, height - top),
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed * (random() < 0.5 ? -1 : 1),
      phase: random() * Math.PI * 2,
      age: 0,
      isTouching: false,
    })
    trail = []
    serving = SERVE
    ball.x = houseFace - radius
    ball.y = house.y
    ball.vx = 0
    ball.vy = 0
  }

  function moveGhost(one, dt) {
    const side = ghostWidth / 2
    const top = ghostHeight / 2 + bob
    one.age += dt
    one.x += one.vx * dt
    one.baseY += one.vy * dt
    if (one.x < side || one.x > width - side) {
      one.x = fold(one.x, side, width - side)
      one.vx = -one.vx
    }
    if (one.baseY < top || one.baseY > height - top) {
      one.baseY = fold(one.baseY, top, height - top)
      one.vy = -one.vy
    }
    one.y = one.baseY + Math.sin(one.age * 3 + one.phase) * bob
  }

  /** Whether a ghost at x, y overlaps the paddle when it is centred on `at`. */
  const haunts = (x, y, at) =>
    Math.abs(x - mine.x) < (ghostWidth * 0.8 + paddleWidth) / 2 &&
    Math.abs(y - at) < (ghostHeight * 0.85 + paddleHeight) / 2

  function step(dt, direction) {
    time += dt
    flash = Math.max(0, flash - dt)

    if (frozen > 0) frozen = Math.max(0, frozen - dt)
    else mine.y = clamp(mine.y + direction * paddleSpeed * dt, paddleHeight / 2, height - paddleHeight / 2)

    for (const one of ghosts) {
      moveGhost(one, dt)
      const isTouching = one.age >= SPAWN && haunts(one.x, one.y, mine.y)
      // A fresh touch freezes; staying in contact does not hold the paddle for ever.
      if (isTouching && !one.isTouching) frozen = FREEZE
      one.isTouching = isTouching
    }

    // The house is always where the ball is going to be.
    let goal = height / 2
    let left = 0.6
    if (ball.vx > 0) {
      left = Math.max(dt, (houseFace - radius - ball.x) / ball.vx)
      goal = fold(ball.y + ball.vy * left, radius, height - radius)
    }
    goal = clamp(goal, paddleHeight / 2, height - paddleHeight / 2)
    house.y += (goal - house.y) * Math.min(1, dt / left)

    if (serving > 0) {
      serving -= dt
      ball.y = house.y
      if (serving <= 0) houseShot()

      return
    }

    ball.x += ball.vx * dt
    ball.y += ball.vy * dt
    if (ball.y < radius || ball.y > height - radius) {
      ball.y = fold(ball.y, radius, height - radius)
      ball.vy = -ball.vy
    }

    if (ball.vx > 0 && ball.x >= houseFace - radius) {
      ball.x = houseFace - radius
      house.y = clamp(ball.y, paddleHeight / 2, height - paddleHeight / 2)
      houseShot()
    } else if (
      ball.vx < 0 &&
      ball.x - radius <= face &&
      ball.x >= mine.x &&
      Math.abs(ball.y - mine.y) <= paddleHeight / 2 + radius
    ) {
      score += 1
      const offset = clamp((ball.y - mine.y) / (paddleHeight / 2 + radius), -1, 1)
      ball.x = face + radius
      ball.vx = pace()
      ball.vy = offset * ball.vx * 0.85
    } else if (ball.x <= radius) {
      miss()
    }
  }

  return {
    update(dt, input) {
      if (lives <= 0) return
      const direction = (input.down ? 1 : 0) - (input.up ? 1 : 0)
      const slices = Math.ceil(dt / STEP - 1e-9)

      for (let i = 0; i < slices && lives > 0; i += 1) step(dt / slices, direction)

      if (serving <= 0) trail = [...trail.slice(-5), { x: ball.x, y: ball.y }]
    },

    draw(ctx, art) {
      art.clear(ctx, width, height, '#0d1426')

      ctx.fillStyle = 'rgba(169, 205, 240, 0.18)'
      const dash = height / 24
      for (let i = 0; i < 12; i += 1) ctx.fillRect(width / 2 - size, dash * (i * 2 + 0.5), 2 * size, dash)

      if (flash > 0 && lives > 0) {
        ctx.fillStyle = `rgba(255, 93, 143, ${flash})`
        ctx.fillRect(0, 0, width * 0.06, height)
      }

      for (let i = 0; i < lives; i += 1) {
        art.ball(ctx, width * 0.25 + i * 12 * size, 11 * size, 8 * size)
      }

      for (const one of ghosts) {
        // Faint and blinking until it is solid enough to freeze anybody.
        ctx.globalAlpha = one.age >= SPAWN || lives <= 0 ? 0.9 : Math.floor(one.age * 10) % 2 === 0 ? 0.2 : 0.5
        art.ghost(ctx, one.x, one.y, ghostWidth)
      }
      ctx.globalAlpha = 1

      art.block(ctx, mine.x, mine.y, paddleWidth, paddleHeight, {
        color: frozen > 0 ? art.colors.wing : art.colors.honey,
      })
      if (frozen > 0) {
        ctx.fillStyle = 'rgba(232, 244, 255, 0.85)'
        const spark = 2 * size
        for (let i = 0; i < 4; i += 1) {
          const y = mine.y - paddleHeight / 2 + ((i + 0.5) * paddleHeight) / 4
          const x = mine.x + (i % 2 === 0 ? -1 : 1) * (paddleWidth / 2 + 2 * size)
          ctx.fillRect(x - spark / 2, y - spark / 2, spark, spark)
        }
      }
      art.block(ctx, house.x, house.y, paddleWidth, paddleHeight, { color: art.colors.zerg })

      trail.slice(0, -1).forEach((spot, i) => {
        ctx.globalAlpha = 0.07 * (i + 1)
        art.ball(ctx, spot.x, spot.y, radius * (1 + i * 0.18))
      })
      ctx.globalAlpha = 1

      // Blinks while it waits to be served.
      if (lives > 0 && (serving <= 0 || Math.floor(time * 8) % 2 === 0)) {
        art.ball(ctx, ball.x, ball.y, radius * 2)
      }
    },

    autopilot() {
      let want = height / 2

      if (ball.vx < 0) {
        const seconds = Math.max(0, (ball.x - face - radius) / -ball.vx)
        // A little off centre, so the returns have some angle to them.
        const english = (score % 3 - 1) * paddleHeight * 0.25
        want = fold(ball.y + ball.vy * seconds, radius, height - radius) + english
      }
      want = clamp(want, paddleHeight / 2, height - paddleHeight / 2)

      // Try each way of holding the keys a short way ahead, and dodge the ghosts.
      const danger = direction => {
        const copies = ghosts.map(one => ({ ...one }))
        let at = mine.y
        let hits = 0

        for (let i = 1; i <= 12; i += 1) {
          if (i / 30 > frozen) {
            const next = clamp(at + (direction * paddleSpeed) / 30, paddleHeight / 2, height - paddleHeight / 2)
            at = direction !== 0 && (want - at) * (want - next) < 0 ? want : next
          }
          for (const one of copies) {
            moveGhost(one, 1 / 30)
            const isTouching = one.age >= SPAWN && haunts(one.x, one.y, at)
            if (isTouching && !one.isTouching) hits += 1
            one.isTouching = isTouching
          }
        }

        return hits
      }

      const toward = Math.abs(want - mine.y) <= (paddleSpeed / 60) * 0.6 ? 0 : Math.sign(want - mine.y)
      let best = toward
      let fewest = danger(toward)

      for (const direction of [0, -1, 1]) {
        const hits = danger(direction)
        if (hits < fewest) {
          best = direction
          fewest = hits
        }
      }

      return { left: false, right: false, up: best < 0, down: best > 0, action: false }
    },

    get score() {
      return score
    },

    get isOver() {
      return lives <= 0
    },
  }
}
