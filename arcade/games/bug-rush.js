export const title = 'BUG RUSH'
export const hint = 'left, right, space to sting'

const COLUMNS = 8
const ROWS = 4
const MAX_STINGERS = 3
// Longest slice of time moved at once, so a stinger cannot jump over a bug.
const SLICE = 1 / 120
// Seconds the first rush takes to reach a bee that never fires.
const FIRST_RUSH_SECONDS = 42
// Later rushes stop getting lower and faster here, so they stay playable.
const HARDEST_RUSH = 8

export function create({ width, height, random }) {
  // Everything is sized for 320 by 240 and scaled to the court.
  const s = Math.min(width / 320, height / 240)
  const cellWidth = 24 * s
  const cellHeight = 18 * s
  const bugWidth = 16 * s
  const bugHeight = (bugWidth * 8) / 12
  const stepDown = 9 * s
  const margin = 4 * s
  const top = 22 * s
  const beeY = height - 16 * s
  const beeRow = beeY - 7 * s
  const beeSpeed = 170 * s
  const beeReach = 11 * s
  const stingSpeed = 280 * s
  const stingLength = 7 * s
  const stingStart = beeY - 13 * s
  const hitWidth = bugWidth / 2 + s
  const formationWidth = (COLUMNS - 1) * cellWidth + bugWidth
  const firstSteps = Math.ceil((beeRow - (top + (ROWS - 1) * cellHeight + bugHeight / 2)) / stepDown)
  const baseSpeed = ((firstSteps + 1) * (width - 2 * margin - formationWidth)) / FIRST_RUSH_SECONDS

  let bee = width / 2
  let isFacingRight = true
  let stingers = []
  let splats = []
  let bugs = []
  let swarm = { x: 0, y: 0, direction: 1 }
  let rush = 0
  let score = 0
  let isOver = false
  let time = 0
  let marched = 0
  let banner = 0

  function startRush() {
    const level = Math.min(rush, HARDEST_RUSH)
    bugs = []

    for (let row = 0; row < ROWS; row += 1) {
      for (let column = 0; column < COLUMNS; column += 1) {
        bugs.push({ column, row })
      }
    }

    swarm = {
      x: (width - (COLUMNS - 1) * cellWidth) / 2,
      y: top + level * stepDown,
      direction: random() < 0.5 ? -1 : 1,
    }
    stingers = []
    banner = 1.4
  }

  function marchSpeed() {
    const gone = 1 - bugs.length / (COLUMNS * ROWS)

    return baseSpeed * (1 + 0.12 * Math.min(rush, HARDEST_RUSH)) * (1 + gone + 2 * gone * gone)
  }

  /** How far left and right the swarm can be, going by the columns still alive. */
  function limits() {
    let first = COLUMNS
    let last = 0

    for (const one of bugs) {
      first = Math.min(first, one.column)
      last = Math.max(last, one.column)
    }

    return [
      margin + bugWidth / 2 - first * cellWidth,
      width - margin - bugWidth / 2 - last * cellWidth,
    ]
  }

  /** Moves a swarm on: sideways, then down and about at an edge. */
  function march(from, seconds, speed, [low, high]) {
    let { x, y, direction } = from
    x += direction * speed * seconds

    if ((direction > 0 && x >= high) || (direction < 0 && x <= low)) {
      x = direction > 0 ? high : low
      y += stepDown
      direction = -direction
    }

    return { x, y, direction }
  }

  const bugX = (one, at = swarm) => at.x + one.column * cellWidth
  const bugY = (one, at = swarm) => at.y + one.row * cellHeight

  function slice(dt, input) {
    time += dt
    banner = Math.max(0, banner - dt)

    const move = (input.right ? 1 : 0) - (input.left ? 1 : 0)
    bee = Math.max(beeReach, Math.min(width - beeReach, bee + move * beeSpeed * dt))
    if (move !== 0) isFacingRight = move > 0

    const speed = marchSpeed()
    swarm = march(swarm, dt, speed, limits())
    marched += speed * dt

    stingers = stingers.filter(sting => {
      sting.y -= stingSpeed * dt
      if (sting.y <= 0) return false

      const hit = bugs.findIndex(one =>
        Math.abs(bugX(one) - sting.x) <= hitWidth &&
        sting.y <= bugY(one) + bugHeight / 2 &&
        sting.y + stingLength >= bugY(one) - bugHeight / 2)

      if (hit < 0) return true

      const [one] = bugs.splice(hit, 1)
      splats.push({ x: bugX(one), y: bugY(one), row: one.row, age: 0 })
      score += 1

      return false
    })

    for (const splat of splats) splat.age += dt
    splats = splats.filter(splat => splat.age < 0.35)

    if (bugs.length === 0) {
      rush += 1
      startRush()
    } else if (bugs.some(one => bugY(one) + bugHeight / 2 >= beeRow)) {
      isOver = true
    }
  }

  /** The bug a stinger leaving x now would hit, and how long until it does. */
  function foresee(x, y, frames) {
    let best = null

    for (const one of bugs) {
      const seconds = Math.max(0, (y - bugY(one) - bugHeight / 2) / stingSpeed)
      if (best !== null && seconds >= best.seconds) continue
      const at = frames[Math.min(frames.length - 1, Math.round(seconds * 60))]
      if (Math.abs(bugX(one, at) - x) <= hitWidth - 2 * s) best = { one, seconds }
    }

    return best
  }

  function autopilot() {
    const input = { left: false, right: false, up: false, down: false, action: false }
    if (isOver || bugs.length === 0) return input

    // Where the swarm will be, frame by frame, for the next two seconds.
    const speed = marchSpeed()
    const edges = limits()
    const frames = [swarm]
    for (let i = 0; i < 120; i += 1) frames.push(march(frames[i], 1 / 60, speed, edges))

    const claimed = new Set(stingers.map(sting => foresee(sting.x, sting.y, frames)?.one))
    const free = bugs.filter(one => !claimed.has(one))

    if (stingers.length < MAX_STINGERS) {
      const shot = foresee(bee, stingStart, frames)
      input.action = shot !== null && !claimed.has(shot.one)
    }

    let goal = null
    let cost = Infinity

    for (const one of free) {
      // Aim where the bug will be once the bee is there and the stinger arrives.
      let x = bugX(one)
      let seconds = 0

      for (let pass = 0; pass < 3; pass += 1) {
        seconds = Math.abs(x - bee) / beeSpeed + Math.max(0, stingStart - bugY(one)) / stingSpeed
        x = bugX(one, frames[Math.min(120, Math.round(seconds * 60))])
      }

      // Low bugs first, then near ones.
      const value = Math.abs(x - bee) - 4 * bugY(one)

      if (value < cost) {
        cost = value
        goal = x
      }
    }

    if (goal !== null) {
      input.left = goal < bee - 2 * s
      input.right = goal > bee + 2 * s
    }

    return input
  }

  function draw(ctx, art) {
    art.clear(ctx, width, height, '#170f26')

    // The bee's row: bugs must not get this far.
    ctx.fillStyle = 'rgba(255, 93, 143, 0.28)'
    for (let x = 2 * s; x + 5 * s <= width; x += 11 * s) ctx.fillRect(x, beeRow, 5 * s, s)

    art.block(ctx, width / 2, height - 3 * s, width, 6 * s, { color: art.colors.comb })

    const frame = Math.floor(marched / (7 * s))
    const tones = [art.colors.zerg, art.colors.rose, art.colors.wing, art.colors.leaf]

    for (const one of bugs) {
      art.bug(ctx, bugX(one), bugY(one), bugWidth, { frame, color: tones[one.row] })
    }

    for (const splat of splats) {
      const out = (3 + 24 * splat.age) * s
      const size = Math.max(s, (3.5 - 8 * splat.age) * s)
      ctx.fillStyle = tones[splat.row]

      for (const [dx, dy] of [[1, 0], [-1, 0], [0.6, 0.8], [-0.6, 0.8], [0.6, -0.8], [-0.6, -0.8]]) {
        const x = Math.max(0, Math.min(width - size, splat.x + dx * out - size / 2))
        const y = Math.max(0, Math.min(height - size, splat.y + dy * out - size / 2))
        ctx.fillRect(x, y, size, size)
      }
    }

    for (const sting of stingers) {
      ctx.fillStyle = art.colors.amber
      ctx.fillRect(sting.x - 1.5 * s, sting.y + 2 * s, 3 * s, stingLength - 2 * s)
      ctx.fillStyle = art.colors.paper
      ctx.fillRect(sting.x - 0.75 * s, sting.y, 1.5 * s, 3 * s)
    }

    art.bee(ctx, bee, beeY, 20 * s, { frame: Math.floor(time * 12), isRight: isFacingRight })

    // One pip for each stinger ready to fire.
    ctx.fillStyle = art.colors.honey
    for (let i = 0; i < MAX_STINGERS - stingers.length; i += 1) {
      ctx.fillRect(4 * s + i * 6 * s, height - 14 * s, 3 * s, 7 * s)
    }

    if (banner > 0 && !isOver) {
      const y = Math.min(beeRow - 12 * s, swarm.y + ROWS * cellHeight + 14 * s)
      art.text(ctx, `RUSH ${rush + 1}`, width / 2, y, 14 * s, { color: art.colors.honey })
    }
  }

  startRush()

  return {
    update(dt, input) {
      if (isOver) return

      if (input.action && stingers.length < MAX_STINGERS) {
        stingers.push({ x: bee, y: stingStart })
      }

      const slices = Math.max(1, Math.ceil(dt / SLICE))
      for (let i = 0; i < slices && !isOver; i += 1) slice(dt / slices, input)
    },
    draw,
    autopilot,
    get score() { return score },
    get isOver() { return isOver },
  }
}
