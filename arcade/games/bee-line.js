// A line of bees on a grid, after every flower it can reach.

export const title = 'BEE LINE'
export const hint = 'arrow keys'

const CELL = 16
const WALL = 4
const SLOWEST = 0.16
const FASTEST = 0.07

const WAYS = {
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
}
const NAMES = Object.keys(WAYS)
const BACK = { left: 'right', right: 'left', up: 'down', down: 'up' }

export function create({ width, height, random }) {
  const columns = Math.floor((width - 2 * WALL) / CELL)
  const rows = Math.floor((height - 2 * WALL) / CELL)
  const left = Math.floor((width - columns * CELL) / 2)
  const top = Math.floor((height - rows * CELL) / 2)

  const startX = Math.max(2, Math.floor(columns / 4))
  const startY = Math.floor(rows / 2)
  // The head comes first. `isRight` is the way each bee last faced.
  let line = [0, 1, 2].map(i => ({ x: startX - i, y: startY, isRight: true }))
  let before = line
  let heading = 'right'
  let turns = []
  let held = {}
  let wait = 0
  let time = 0
  let score = 0
  let isOver = false
  let crash = null
  let eaten = null
  let flower = place()

  const interval = () => Math.max(FASTEST, SLOWEST * 0.975 ** score)
  const isInside = (x, y) => x >= 0 && y >= 0 && x < columns && y < rows
  const centreX = x => left + (x + 0.5) * CELL
  const centreY = y => top + (y + 0.5) * CELL

  /** A free cell for the flower, or null when the bees fill the court. */
  function place() {
    const taken = new Set(line.map(bee => bee.y * columns + bee.x))
    const free = []

    for (let cell = 0; cell < columns * rows; cell += 1) {
      if (!taken.has(cell)) free.push(cell)
    }

    if (free.length === 0) return null
    const cell = free[Math.floor(random() * free.length)]

    return { x: cell % columns, y: Math.floor(cell / columns) }
  }

  /** Remembers fresh presses, so two quick turns both happen. */
  function listen(input) {
    for (const name of NAMES) {
      const last = turns.length > 0 ? turns[turns.length - 1] : heading

      if (input[name] && !held[name] && name !== last && name !== BACK[last] && turns.length < 2) {
        turns.push(name)
      }

      held[name] = input[name]
    }
  }

  function step() {
    heading = turns.shift() ?? heading
    const way = WAYS[heading]
    const head = line[0]
    const x = head.x + way.x
    const y = head.y + way.y
    const isEating = flower !== null && x === flower.x && y === flower.y
    // The last bee moves out of the way, unless the line is growing.
    const body = isEating ? line : line.slice(0, -1)

    if (!isInside(x, y) || body.some(bee => bee.x === x && bee.y === y)) {
      isOver = true
      crash = { x: head.x + way.x / 2, y: head.y + way.y / 2 }
      before = line
      return
    }

    before = line
    line = [{ x, y, isRight: way.x === 0 ? head.isRight : way.x > 0 }, ...body]

    if (isEating) {
      score += 1
      eaten = { x, y, at: time }
      flower = place()
      if (flower === null) isOver = true
    }
  }

  /**
   * Shortest way from the head of `bees` to `goal`, as a list of direction names.
   * A cell with a bee on it counts as free once that bee will have left.
   */
  function route(bees, facing, goal) {
    const freeAt = new Int32Array(columns * rows)
    bees.forEach((bee, i) => {
      freeAt[bee.y * columns + bee.x] = bees.length - i
    })
    const from = bees[0].y * columns + bees[0].x
    const to = goal.y * columns + goal.x
    const came = new Map([[from, null]])
    const queue = [{ cell: from, steps: 0, facing }]

    for (let i = 0; i < queue.length; i += 1) {
      const at = queue[i]

      for (const name of NAMES) {
        const x = (at.cell % columns) + WAYS[name].x
        const y = Math.floor(at.cell / columns) + WAYS[name].y
        const cell = y * columns + x

        if (name === BACK[at.facing] || !isInside(x, y) || came.has(cell)) continue
        if (at.steps + 1 < freeAt[cell]) continue

        came.set(cell, { cell: at.cell, name })

        if (cell === to) {
          const path = []
          for (let link = came.get(cell); link !== null; link = came.get(link.cell)) path.push(link.name)

          return path.reverse()
        }

        queue.push({ cell, steps: at.steps + 1, facing: name })
      }
    }

    return null
  }

  /** The line after walking `path`, growing if it ends on the flower. */
  function walk(path) {
    let bees = line

    for (const name of path) {
      const next = { x: bees[0].x + WAYS[name].x, y: bees[0].y + WAYS[name].y }
      const isEating = flower !== null && next.x === flower.x && next.y === flower.y
      bees = [next, ...(isEating ? bees : bees.slice(0, -1))]
    }

    return bees
  }

  /** How many cells the head of `bees` can still get to. */
  function room(bees) {
    const taken = new Set(bees.map(bee => bee.y * columns + bee.x))
    const queue = [bees[0]]
    let count = 0

    for (let i = 0; i < queue.length; i += 1) {
      for (const way of Object.values(WAYS)) {
        const x = queue[i].x + way.x
        const y = queue[i].y + way.y

        if (isInside(x, y) && !taken.has(y * columns + x)) {
          taken.add(y * columns + x)
          queue.push({ x, y })
          count += 1
        }
      }
    }

    return count
  }

  /** Can the head still find the tail? If so it can never be shut in. */
  const isSafe = (bees, facing) => route(bees, facing, bees[bees.length - 1]) !== null

  function choose() {
    if (flower !== null) {
      const path = route(line, heading, flower)
      if (path !== null && isSafe(walk(path), path[path.length - 1])) return path[0]
    }

    // No safe way to the flower yet: take the long way round and wait.
    let best = heading
    let bestWorth = -Infinity

    for (const name of NAMES) {
      const x = line[0].x + WAYS[name].x
      const y = line[0].y + WAYS[name].y
      const isEating = flower !== null && x === flower.x && y === flower.y
      const body = isEating ? line : line.slice(0, -1)

      if (name === BACK[heading] || !isInside(x, y) || body.some(bee => bee.x === x && bee.y === y)) continue

      const bees = walk([name])
      const tail = bees[bees.length - 1]
      const far = Math.abs(x - tail.x) + Math.abs(y - tail.y)
      const worth = isSafe(bees, name) ? 100000 + far - (isEating ? 1000 : 0) : room(bees)

      if (worth > bestWorth) {
        best = name
        bestWorth = worth
      }
    }

    return best
  }

  return {
    update(dt, input) {
      if (isOver) return
      listen(input)
      time += dt
      wait += dt

      while (!isOver && wait >= interval()) {
        wait -= interval()
        step()
      }
    },

    draw(ctx, art) {
      art.clear(ctx, width, height, '#0f1d19')

      ctx.fillStyle = 'rgba(88, 214, 141, 0.05)'
      for (let y = 0; y < rows; y += 1) {
        for (let x = y % 2; x < columns; x += 2) {
          ctx.fillRect(left + x * CELL, top + y * CELL, CELL, CELL)
        }
      }

      const across = columns * CELL + 2 * WALL
      const down = rows * CELL
      const wall = { color: art.colors.comb }
      art.block(ctx, left + (columns * CELL) / 2, top - WALL / 2, across, WALL, wall)
      art.block(ctx, left + (columns * CELL) / 2, top + down + WALL / 2, across, WALL, wall)
      art.block(ctx, left - WALL / 2, top + down / 2, WALL, down, wall)
      art.block(ctx, left + columns * CELL + WALL / 2, top + down / 2, WALL, down, wall)

      if (flower !== null) {
        const size = CELL * (0.9 + 0.08 * Math.sin(time * 6))
        art.flower(ctx, centreX(flower.x), centreY(flower.y), size)
      }

      // A ring of pollen where the last flower was picked.
      const age = eaten === null ? 1 : (time - eaten.at) / 0.3
      if (age < 1) {
        ctx.fillStyle = art.colors.honey
        for (let k = 0; k < 8; k += 1) {
          const angle = (Math.PI / 4) * k
          const reach = CELL * (0.4 + age * 0.7)
          const size = 3 * (1 - age) + 1
          const x = centreX(eaten.x) + Math.cos(angle) * reach
          const y = centreY(eaten.y) + Math.sin(angle) * reach
          // Kept off the edge of the court.
          ctx.fillRect(
            Math.max(0, Math.min(width - size, x - size / 2)),
            Math.max(0, Math.min(height - size, y - size / 2)),
            size,
            size,
          )
        }
      }

      // Bees glide from the cell they left to the cell they are in.
      const glide = isOver ? 1 : Math.min(1, wait / interval())
      const beat = Math.floor(time * 12)

      for (let i = line.length - 1; i >= 0; i -= 1) {
        const bee = line[i]
        const from = before[i] ?? before[before.length - 1]
        const x = centreX(from.x + (bee.x - from.x) * glide)
        const y = centreY(from.y + (bee.y - from.y) * glide)
        art.bee(ctx, x, y, i === 0 ? CELL * 1.25 : CELL * 1.05, { frame: beat + i, isRight: bee.isRight })
      }

      if (crash !== null) {
        ctx.fillStyle = art.colors.rose
        for (let k = -3; k <= 3; k += 1) {
          ctx.fillRect(centreX(crash.x) + k * 2 - 1.5, centreY(crash.y) + k * 2 - 1.5, 3, 3)
          ctx.fillRect(centreX(crash.x) + k * 2 - 1.5, centreY(crash.y) - k * 2 - 1.5, 3, 3)
        }
      }
    },

    autopilot() {
      const input = { left: false, right: false, up: false, down: false, action: false }
      input[choose()] = true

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
