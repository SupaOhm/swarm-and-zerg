// The landing page: the bees that fly behind it, and what its buttons do.
import * as art from '../arcade/art.js'
import { machines } from '../arcade/arcade.js'

const $ = selector => document.querySelector(selector)
const say = $('#say')
const hive = $('#hive')
const between = (low, high) => low + Math.random() * (high - low)

const JOBS = [
  'fix the login', 'write the tests', 'add dark mode', 'find the leak', 'update the docs',
  'center the div', 'add CSV export', 'speed up the build', 'delete dead code', 'fix the typo',
  'bump the deps', 'name things',
]
const REVIEWS = ['try to break it', 'read the diff', 'rerun the tests', 'click everything']
// The order in which the agents of the real run finished their games.
const LANDINGS = ['swatter', 'bug-rush', 'hive-stack', 'bee-line', 'honey-drop', 'ghost-pong']
const FLIGHT = 0.95
const WORDS = ['swarm it.', 'zerg it.', 'hallucinate.']
const FILES = ['cart.js', 'utils.py', 'App.tsx', 'README.md']

// ---- how a bee looks

const sprites = new Map()

/** A bee with a dark edge, so a yellow one still shows on honey. */
function sprite(size, isZerg, frame, isRight) {
  const key = [size, isZerg, frame, isRight].join()

  if (!sprites.has(key)) {
    const pixel = (size / 16) * 2
    const plain = Object.assign(document.createElement('canvas'), {
      width: size * 2 + pixel * 2,
      height: size * 1.25 + pixel * 2,
    })
    const bee = plain.getContext('2d')
    art.bee(bee, plain.width / 2, plain.height / 2, size * 2, { frame, isRight, isZerg })

    const edged = Object.assign(document.createElement('canvas'), {
      width: plain.width,
      height: plain.height,
    })
    const ctx = edged.getContext('2d')
    for (const [x, y] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) ctx.drawImage(plain, x * pixel, y * pixel)
    ctx.globalCompositeOperation = 'source-in'
    ctx.fillStyle = '#14101f'
    ctx.fillRect(0, 0, edged.width, edged.height)
    ctx.globalCompositeOperation = 'source-over'
    ctx.drawImage(plain, 0, 0)
    sprites.set(key, edged)
  }

  return sprites.get(key)
}

function drawBee(ctx, x, y, size, { isZerg, isRight, beat }) {
  const picture = sprite(size, isZerg, Math.floor(beat) % 2, isRight)
  ctx.drawImage(picture, x - picture.width / 4, y - picture.height / 4, picture.width / 2, picture.height / 2)
}

/** A canvas over the whole window, and its size in CSS pixels. */
function sheet(canvas) {
  const self = { canvas, ctx: canvas.getContext('2d'), width: 0, height: 0 }
  self.fit = () => {
    const scale = Math.min(2, window.devicePixelRatio || 1)
    self.width = canvas.clientWidth
    self.height = canvas.clientHeight
    canvas.width = Math.round(self.width * scale)
    canvas.height = Math.round(self.height * scale)
    self.ctx.setTransform(scale, 0, 0, scale, 0, 0)
  }
  self.fit()

  return self
}

// ---- the bees behind the page

const sky = sheet($('#sky'))
const front = sheet(Object.assign(document.createElement('canvas'), { id: 'front' }))
front.canvas.setAttribute('aria-hidden', 'true')
let bees = []
let flights = []
let isQuiet = matchMedia('(prefers-reduced-motion: reduce)').matches

const sizeOf = () => (sky.width < 720 ? [48, 48, 64] : [64, 64, 80, 96])[Math.floor(Math.random() * 3)]

function hatch(bee) {
  bees.push({
    size: sizeOf(), seed: Math.random() * 9, pace: between(70, 130), isZerg: true, isRight: false,
    vx: 0, vy: 0, goalX: bee.x, goalY: bee.y, turnAt: 0, leavesAt: Infinity, run: null, ...bee,
  })
}

// In the terminal a bee only shows where the interface left a blank. Here it
// is the same: every line of small print is cut out of the sky.
let print = []

function readPrint() {
  const range = document.createRange()
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  print = []

  while (walker.nextNode()) {
    const node = walker.currentNode
    if (node.data.trim() === '' || node.parentElement.closest('h1, h2, .hive, .chip, .command, .slip, .cabinet, script')) continue
    range.selectNodeContents(node)
    for (const box of range.getClientRects()) {
      print.push({ left: box.left, top: box.top + scrollY, right: box.right, bottom: box.bottom + scrollY })
    }
  }
}

/** Somewhere a bee can be seen, if there is such a place. */
function clearing() {
  const solid = [...document.querySelectorAll('h1, .run picture, .shot, .command, .slip, .cabinet, .pair img')].map(one => one.getBoundingClientRect())
  const words = print.map(({ left, right, top, bottom }) => ({ left, right, top: top - scrollY, bottom: bottom - scrollY }))
  const taken = [...solid, ...words].filter(box => box.bottom > 0 && box.top < sky.height)
  let x = 0
  let y = 0

  for (let i = 0; i < 16; i += 1) {
    x = between(50, sky.width - 50)
    y = between(50, sky.height - 50)
    if (!taken.some(box => x > box.left - 30 && x < box.right + 30 && y > box.top - 24 && y < box.bottom + 24)) break
  }

  return [x, y]
}

function fly(bee, dt, now) {
  if (bee.leavesAt < now && !bee.isLeaving) {
    bee.isLeaving = true
    bee.goalX = bee.x < sky.width / 2 ? -400 : sky.width + 400
    bee.goalY = bee.y - 200
  } else if (!bee.isLeaving && bee.turnAt < now) {
    [bee.goalX, bee.goalY] = clearing()
    bee.turnAt = now + between(2.5, 5)
  }

  // One of the two that are about to meet head to head: 0 on the left, 1 on the right.
  const clash = bee.run?.clash
  const side = clash?.hitAt === null ? clash.pair.indexOf(bee) : -1

  if (side >= 0) {
    bee.goalX = clash.x + (side === 0 ? -0.42 : 0.42) * bee.size
    bee.goalY = clash.y
  }

  const dx = bee.goalX - bee.x
  const dy = bee.goalY - bee.y
  const far = Math.hypot(dx, dy) || 1
  const speed = bee.isLeaving ? 520 : side >= 0 ? Math.min(620, far * 6) : Math.min(bee.pace, far * 1.5)
  const grip = Math.min(1, dt * (side >= 0 ? 7 : 1.8))
  bee.vx += ((dx / far) * speed - bee.vx) * grip
  bee.vy += ((dy / far) * speed - bee.vy) * grip
  bee.x += bee.vx * dt
  bee.y += bee.vy * dt
  if (Math.abs(bee.vx) > 14) bee.isRight = bee.vx > 0
  if (side >= 0) bee.isRight = side === 0

  return !(bee.isLeaving && (bee.x < -200 || bee.x > sky.width + 200))
}

function drawSky(now) {
  const dark = [...document.querySelectorAll('[data-dark]')].map(one => one.getBoundingClientRect())
  sky.ctx.clearRect(0, 0, sky.width, sky.height)
  sky.ctx.font = '700 13px "JetBrains Mono", ui-monospace, monospace'
  sky.ctx.textBaseline = 'middle'

  for (const bee of bees) {
    const y = bee.y + Math.sin(now * 5 + bee.seed) * 6
    drawBee(sky.ctx, bee.x, y, bee.size, { ...bee, beat: now * 13 + bee.seed })

    if (bee.job !== undefined) {
      const isDark = dark.some(box => y > box.top && y < box.bottom)
      sky.ctx.fillStyle = isDark ? 'rgba(250, 246, 236, 0.75)' : 'rgba(20, 16, 31, 0.75)'
      sky.ctx.textAlign = bee.isRight ? 'right' : 'left'
      const tail = (bee.size / 2 + 8) * (bee.isRight ? -1 : 1)
      sky.ctx.fillText(bee.isRight ? `${bee.job} ~~` : `~~ ${bee.job}`, bee.x + tail, y + bee.size * 0.08)
    }
  }

  const line = hive.getBoundingClientRect()
  for (const box of [...print, { left: line.left, right: line.right, top: line.top + scrollY, bottom: line.bottom + scrollY }]) {
    if (box.bottom > scrollY && box.top < scrollY + sky.height) {
      sky.ctx.clearRect(box.left - 5, box.top - scrollY - 3, box.right - box.left + 10, box.bottom - box.top + 6)
    }
  }
}

// ---- what flies in front of the page

const picture = Object.assign(new Image(), { src: 'site/elephant.png' })
let elephant = null

/** A label with its left end at x, on a ground of its own. Returns how wide it is. */
function drawLabel(ctx, text, x, y, size) {
  ctx.font = `700 ${size}px "JetBrains Mono", ui-monospace, monospace`
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'left'
  const width = ctx.measureText(text).width + size
  ctx.fillStyle = '#14101f'
  ctx.fillRect(x, y - size * 0.9, width, size * 1.8)
  ctx.fillStyle = '#ffc62e'
  ctx.fillText(text, x + size / 2, y + 1)

  return width
}

/** It crosses the page once, on its ears, and nothing counts it. */
function drawElephant(ctx, dt, now) {
  const pixel = front.width < 720 ? 5 : 7
  const width = 30 * pixel
  const y = elephant.y + Math.sin(now * 1.4) * 14
  elephant.x -= dt * (front.width < 720 ? 120 : 230)
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(picture, (Math.floor(now * 2.5) % 2) * 30, 0, 30, 18, elephant.x, y, width, 18 * pixel)
  ctx.imageSmoothingEnabled = true
  const tow = drawLabel(ctx, 'not an agent', elephant.x + width + 10, y + 10 * pixel, 14)

  if (elephant.x < -width - 10 - tow) {
    elephant = null
    hive.innerHTML = '<b>HALLUCINATED</b>0 agents, 0 elephants'
  }
}

function drawBonk(ctx, { x, y, file }, age) {
  const text = `BONK! ${file}`
  const half = text.length * 7 + 12
  drawLabel(ctx, text, Math.min(Math.max(x, half + 8), front.width - half - 8) - half, y - 62 - age * 20, 22)
}

// ---- six bees, six machines

function send() {
  if (isQuiet) {
    for (const one of machines) one.start()
    return
  }

  flights = LANDINGS.map((name, i) => {
    const bee = bees.find(one => one.run === null && !one.isTaken)
    if (bee !== undefined) bee.isTaken = true

    return { machine: machines.find(one => one.name === name), delay: 0.15 + i * 0.24, age: 0, bee, x: sky.width * between(0.1, 0.9), y: -60 }
  })
}

function drawFront(dt, now) {
  const bonked = now - (run?.clash?.hitAt ?? -Infinity)
  const isFlying = flights.length > 0

  if (!isFlying && elephant === null && bonked > 1.8) {
    front.canvas.remove()
    return
  }

  if (!front.canvas.isConnected) {
    document.body.append(front.canvas)
    front.fit()
  }

  front.ctx.clearRect(0, 0, front.width, front.height)
  flights = flights.filter(flight => {
    flight.age += dt
    const t = (flight.age - flight.delay) / FLIGHT
    if (t < 0) return true

    if (flight.bee !== undefined) {
      flight.x = flight.bee.x
      flight.y = flight.bee.y
      bees = bees.filter(one => one !== flight.bee)
      flight.bee = undefined
    }

    const box = flight.machine.canvas.getBoundingClientRect()
    const goalX = box.left + box.width / 2
    const goalY = box.top + box.height / 2

    if (t >= 1) {
      flight.machine.start()
      flight.machine.element.classList.add('is-landed')
      return false
    }

    const k = t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2
    const x = flight.x + (goalX - flight.x) * k
    const y = flight.y + (goalY - flight.y) * k - Math.sin(Math.PI * k) * 70
    drawBee(front.ctx, x, y, 80, { isZerg: true, isRight: goalX > flight.x, beat: now * 16 })
    return true
  })

  if (elephant !== null) drawElephant(front.ctx, dt, now)
  if (bonked < 1.8) drawBonk(front.ctx, run.clash, bonked)
  if (isFlying && flights.length === 0) settle()
}

/** A few bees are always about, each with a job to do. */
function settle() {
  const count = sky.width < 720 ? 4 : 6

  for (let i = bees.filter(bee => bee.run === null).length; i < count; i += 1) {
    const isLeft = i % 2 === 0
    hatch({ x: isLeft ? -80 : sky.width + 80, y: between(80, sky.height * 0.8), job: JOBS[i] })
  }
}

// ---- pressing the words

let run = null

function burst(count, { isZerg, jobs, wait = 0 }) {
  const mine = run
  setTimeout(() => {
    if (isQuiet || mine !== run) return
    const box = say.getBoundingClientRect()
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2
      const push = between(300, 760)
      hatch({
        x: between(box.left + 40, box.right - 40), y: box.top + box.height / 2,
        vx: Math.cos(angle) * push, vy: Math.sin(angle) * push * 0.7,
        turnAt: performance.now() / 1000 + between(0.3, 0.9),
        leavesAt: performance.now() / 1000 + between(5, 14),
        isZerg, job: jobs[i], run: mine,
      })
    }
  }, wait)
}

/** Two agents edit one file, as they sometimes do, so their bees bump heads. */
function clash(mine) {
  setTimeout(() => {
    const pair = bees.filter(bee => bee.run === mine && !bee.isLeaving).slice(0, 2).sort((a, b) => a.x - b.x)
    if (mine !== run || pair.length < 2) return
    const [x, y] = clearing()
    const now = performance.now() / 1000
    for (const bee of pair) bee.leavesAt = Math.max(bee.leavesAt, now + 5)
    mine.clash = { pair, x, y, file: FILES[Math.floor(Math.random() * FILES.length)], hitAt: null }
  }, 1900)
}

function bump(now) {
  const { pair, hitAt } = run?.clash ?? {}
  if (hitAt !== null || !pair.every(bee => Math.hypot(bee.goalX - bee.x, bee.goalY - bee.y) < 24)) return
  run.clash.hitAt = now
  pair.forEach((bee, side) => {
    const way = side === 0 ? -1 : 1
    Object.assign(bee, { vx: way * 440, vy: -220, goalX: bee.x + way * 280, goalY: bee.y - 60, turnAt: now + 1.1 })
  })
}

say.addEventListener('click', () => {
  if (isQuiet) {
    hive.textContent = 'The bees are quiet. Try /hive loud.'
    return
  }

  const word = say.textContent
  const isZerg = word === 'zerg it.'
  say.textContent = WORDS[(WORDS.indexOf(word) + 1) % WORDS.length]
  say.classList.toggle('is-long', say.textContent.length > 9)
  // Bees that were already out go home first, so the count starts from nothing.
  for (const bee of bees) if (bee.run !== null) bee.leavesAt = 0
  elephant = null

  if (word === 'hallucinate.') {
    run = null
    elephant = { x: sky.width + 10, y: Math.max(20, hive.getBoundingClientRect().bottom + 20) }
    hive.innerHTML = '<b>HALLUCINATING</b>0 agents, 1 elephant'
    return
  }

  run = { isZerg, total: isZerg ? 16 : 6, landed: 0, since: performance.now(), shown: '' }
  burst(isZerg ? 12 : 6, { isZerg, jobs: [...JOBS].sort(() => Math.random() - 0.5) })
  if (isZerg) burst(4, { isZerg, jobs: REVIEWS, wait: 2600 })
  clash(run)
})

/** The line the plugin keeps above the prompt, for the bees on this page. */
function drawHive(now) {
  if (run === null || run.isOver) return
  const out = run.total - run.landed
  const seconds = Math.floor((now * 1000 - run.since) / 1000)
  const count = [out > 0 && `${out} cooking`, run.landed > 0 && `${run.landed} landed`].filter(Boolean).join(', ')
  const text = `${run.isZerg ? 'ZERG' : 'SWARM'}${out > 0 ? 'ING' : ''}`
  const met = run.clash?.hitAt ? ` 💥 2 bees in ${run.clash.file}` : ''
  const line = `${count}, 0:${String(seconds).padStart(2, '0')}${met}`

  if (run.shown !== text + line) {
    run.shown = text + line
    hive.innerHTML = `<b>${text}</b><span>${'<i class="is-home"></i>'.repeat(run.landed)}${'<i></i>'.repeat(out)}</span>${line}`
  }

  run.isOver = out === 0
}

// ---- the clock

let last = performance.now()
let scrolled = scrollY

function frame(at) {
  if (isQuiet) return
  const now = at / 1000
  const dt = Math.min(0.05, (at - last) / 1000)
  last = at

  // The bees hang back a little when the page moves under them.
  const shift = (scrollY - scrolled) * 0.4
  scrolled = scrollY

  bees = bees.filter(bee => {
    if (!bee.isTaken) bee.y -= shift * (bee.size / 80)
    const isHere = fly(bee, dt, now)
    if (!isHere && bee.run !== null && bee.run === run) run.landed += 1
    return isHere
  })
  bump(now)
  drawSky(now)
  drawHive(now)
  drawFront(dt, now)
  requestAnimationFrame(frame)
}

// ---- /hive quiet, /hive loud

const quiet = $('#quiet')
const stills = document.querySelectorAll('.still')

function hush(isNowQuiet) {
  isQuiet = isNowQuiet
  quiet.textContent = isQuiet ? '/hive loud' : '/hive quiet'
  for (const still of stills) still.media = isQuiet ? 'all' : 'not all'
  for (const one of machines) one.isStill = isQuiet

  if (isQuiet) {
    if (flights.length > 0) for (const one of machines) one.start()
    flights = []
    bees = []
    run = null
    elephant = null
    front.canvas.remove()
    hive.textContent = 'Go on, press it.'
    sky.ctx.clearRect(0, 0, sky.width, sky.height)
  } else {
    settle()
    last = performance.now()
    requestAnimationFrame(frame)
  }
}

const memory = {
  get: () => { try { return localStorage.getItem('swarm-and-zerg:isQuiet') } catch { return null } },
  set: value => { try { localStorage.setItem('swarm-and-zerg:isQuiet', value) } catch { /* private window */ } },
}

quiet.addEventListener('click', () => {
  hush(!isQuiet)
  memory.set(isQuiet)
})
hush(memory.get() === null ? isQuiet : memory.get() === 'true')

new ResizeObserver(() => {
  sky.fit()
  if (front.canvas.isConnected) front.fit()
  readPrint()
}).observe(document.body)
document.fonts.ready.then(readPrint)

new IntersectionObserver(([entry], observer) => {
  if (entry.isIntersecting) {
    observer.disconnect()
    send()
  }
}, { threshold: 0.3 }).observe($('#arcade'))

// ---- the small things

const pictures = {
  bee: (ctx, c) => art.bee(ctx, c, c, 72),
  zerg: (ctx, c) => art.bee(ctx, c, c, 72, { isZerg: true }),
  flower: (ctx, c) => art.flower(ctx, c, c, 58),
  swatter: (ctx, c) => art.swatter(ctx, c, c, 40, 76),
  drop: (ctx, c) => art.drop(ctx, c, c, 46),
  jar: (ctx, c) => art.jar(ctx, c, c, 50, 58, { fill: 0.62 }),
  ghost: (ctx, c) => art.ghost(ctx, c, c, 62),
  bug: (ctx, c) => art.bug(ctx, c, c, 66, { color: art.colors.rose }),
}

for (const canvas of document.querySelectorAll('[data-sprite]')) {
  canvas.width = canvas.height = 240
  const ctx = canvas.getContext('2d')
  ctx.scale(3, 3)
  pictures[canvas.dataset.sprite](ctx, 40)
}

/** Say something on a button for a moment, then what it said before. */
function flash(button, text) {
  button.dataset.says ??= button.textContent
  button.textContent = text
  setTimeout(() => { button.textContent = button.dataset.says }, 1800)
}

for (const button of document.querySelectorAll('[data-copy]')) {
  button.addEventListener('click', async () => {
    const code = button.previousElementSibling

    try {
      await navigator.clipboard.writeText(code.textContent.trim())
      flash(button, 'Copied')
      wave(button)
    } catch {
      getSelection().selectAllChildren(code)
      flash(button, 'Selected')
    }
  })
}

/** One bee leaves for your terminal. */
function wave(button) {
  if (isQuiet) return
  const box = button.getBoundingClientRect()
  const now = performance.now() / 1000
  hatch({
    x: box.right - 20, y: box.top - 10, vx: 160, vy: -340, size: 80, isZerg: false,
    job: 'see you there', turnAt: now + 0.8, leavesAt: now + 2.6, run: 'copy',
  })
}

const share = $('#send')

if (navigator.share !== undefined && matchMedia('(pointer: coarse)').matches) {
  share.hidden = false
  share.addEventListener('click', async () => {
    const url = $('link[rel=canonical]').href

    try {
      await navigator.share({ title: 'swarm it.', url })
    } catch (error) {
      if (error.name === 'AbortError') return
      await navigator.clipboard.writeText(url).then(() => flash(share, 'Link copied'), () => flash(share, url.slice(8)))
    }
  })
}
