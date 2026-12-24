// The page: six machines that play themselves until somebody takes one over.
import * as art from './art.js'

const NAMES = ['ghost-pong', 'bee-line', 'honey-drop', 'swatter', 'bug-rush', 'hive-stack']
const WIDTH = 320
const HEIGHT = 240
const IDLE = { left: false, right: false, up: false, down: false, action: false }
const KEYS = {
  ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down',
  a: 'left', d: 'right', w: 'up', s: 'down', ' ': 'action', Enter: 'action',
}

const arcade = document.querySelector('#arcade')
// A page that says `data-wait` starts each machine itself.
const isWaiting = arcade.hasAttribute('data-wait')
const isStill = matchMedia('(prefers-reduced-motion: reduce)').matches
const isTouch = matchMedia('(pointer: coarse)').matches

let playing = null
let held = { ...IDLE }

/** A machine: its canvas, and the game in it if somebody has written one. */
function machine(name) {
  const element = document.createElement('button')
  element.className = 'cabinet'
  element.innerHTML = `
    <div><span></span><b>0</b></div>
    <canvas width="${WIDTH}" height="${HEIGHT}"></canvas>
    <small></small>`
  const canvas = element.querySelector('canvas')
  const ctx = canvas.getContext('2d')

  const self = {
    name, element, canvas, ctx, module: null, game: null, wait: 0,
    isOn: !isWaiting, isSeen: true, isStill, posed: undefined,
  }
  self.label = (title, hint) => {
    element.querySelector('span').textContent = title
    element.querySelector('small').textContent = hint
  }
  self.label(name.replace('-', ' ').toUpperCase(), 'no game yet')
  // As sharp as the screen can show it, and no sharper: six canvases are a lot for a phone.
  new ResizeObserver(() => {
    const scale = Math.min(3, Math.max(1, Math.ceil((canvas.clientWidth * window.devicePixelRatio) / WIDTH)))
    if (canvas.width === WIDTH * scale) return
    canvas.width = WIDTH * scale
    canvas.height = HEIGHT * scale
    ctx.scale(scale, scale)
    tick(self, 0, 0)
  }).observe(canvas)
  self.restart = () => {
    self.wait = 0
    self.game = self.module.create({ width: WIDTH, height: HEIGHT, random: Math.random })
  }
  self.start = () => {
    self.isOn = true
    if (self.module !== null && self.game === null) self.restart()
  }
  element.addEventListener('click', () => self.module && take(self))
  import(`./games/${name}.js`).then(
    module => {
      self.module = module
      self.label(module.title, offer(module.hint))
      if (self.isOn) self.start()
    },
    () => {},
  )

  return self
}

/** What a machine says while nobody plays it. */
const offer = hint => (isTouch ? 'tap to play' : hint)

/** The controls, once somebody is playing. Without keys, you press where you want to go. */
function howTo(hint) {
  if (!isTouch) return `${hint}, Esc to stop`

  return `${hint.includes('tap') ? 'tap' : 'press where you want to go'}, tap outside to stop`
}

function take(one) {
  if (playing !== one) {
    leave()
    playing = one
    held = { ...IDLE }
    one.label(one.module.title, howTo(one.module.hint))
    one.element.classList.add('is-playing')
    one.element.scrollIntoView({ block: 'center' })
    one.restart()
  }
}

function leave() {
  if (playing !== null) {
    playing.label(playing.module.title, offer(playing.module.hint))
    playing.element.classList.remove('is-playing')
    playing = null
  }
}

/** One picture from the middle of a game, for somebody who wants nothing to move. */
function pose(one) {
  for (let i = 0; one.game !== null && i < 300; i += 1) {
    one.game.update(1 / 60, one.game.autopilot())
  }
  tick(one, 0, 0)
  one.posed = one.game
}

function tick(one, dt, time) {
  if (one.game === null) {
    art.clear(one.ctx, WIDTH, HEIGHT)
    if (time % 1 < 0.6) art.text(one.ctx, 'INSERT BEE', WIDTH / 2, HEIGHT / 2, 20)
    return
  }

  const isMine = one === playing

  if (one.game.isOver) {
    one.wait += dt
    if (isMine ? held.action && one.wait > 0.4 : one.wait > 1.5) one.restart()
  } else {
    one.game.update(dt, isMine ? held : one.game.autopilot())
  }

  one.game.draw(one.ctx, art)
  one.element.querySelector('b').textContent = one.game.score

  if (one.game.isOver) {
    art.text(one.ctx, 'GAME OVER', WIDTH / 2, HEIGHT / 2 - 8, 26)
    if (isMine) art.text(one.ctx, 'space or tap to go again', WIDTH / 2, HEIGHT / 2 + 18, 11)
  }
}

export const machines = NAMES.map(machine)
arcade.append(...machines.map(one => one.element))

// Nobody needs a machine to run while it is off the screen.
const eye = new IntersectionObserver(entries => {
  for (const { target, isIntersecting } of entries) {
    machines.find(one => one.element === target).isSeen = isIntersecting
  }
})
for (const one of machines) eye.observe(one.element)

addEventListener('keydown', event => {
  if (event.key === 'Escape') return leave()
  const key = KEYS[event.key]
  if (playing === null || !playing.isSeen || key === undefined) return
  event.preventDefault()
  if (key !== 'action' || !event.repeat) held[key] = true
})
addEventListener('keyup', event => {
  const key = KEYS[event.key]
  if (key !== undefined && key !== 'action') held[key] = false
})

// Touch: press where you want to go, and every press is also `action`.
const steer = event => {
  if (playing === null || !playing.canvas.contains(event.target)) return
  const box = playing.canvas.getBoundingClientRect()
  const x = (event.clientX - box.left) / box.width - 0.5
  const y = (event.clientY - box.top) / box.height - 0.5
  // The line of bees turns one way at a time. In the other games both axes
  // count, so a press low on the left still means left.
  const isLine = playing.name === 'bee-line'
  const isSideways = Math.abs(x) > Math.abs(y)
  const canSteer = !isLine || isSideways
  const canLift = !isLine || !isSideways
  Object.assign(held, {
    left: canSteer && x < -0.1, right: canSteer && x > 0.1,
    up: canLift && y < -0.1, down: canLift && y > 0.1,
  })
}
addEventListener('pointerdown', event => {
  steer(event)
  if (playing !== null && playing.canvas.contains(event.target)) held.action = true
})
addEventListener('pointermove', event => event.buttons > 0 && steer(event))
addEventListener('click', event => {
  if (playing !== null && !playing.element.contains(event.target)) leave()
})
for (const end of ['pointerup', 'pointercancel']) {
  addEventListener(end, () => Object.assign(held, { left: false, right: false, up: false, down: false }))
}

let last = performance.now()
requestAnimationFrame(function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000)
  last = now
  for (const one of machines) {
    if (one.isSeen && (one === playing || !one.isStill)) tick(one, dt, now / 1000)
    else if (one.isStill && one.posed !== one.game) pose(one)
  }
  held.action = false
  requestAnimationFrame(frame)
})
