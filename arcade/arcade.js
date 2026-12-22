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

let playing = null
let held = { ...IDLE }

/** A machine: its canvas, and the game in it if somebody has written one. */
function machine(name) {
  const element = document.createElement('button')
  element.className = 'cabinet'
  element.innerHTML = `<div><span></span><output>0</output></div><canvas></canvas><small></small>`
  const canvas = element.querySelector('canvas')
  const scale = Math.min(3, Math.ceil(window.devicePixelRatio || 1) + 1)
  canvas.width = WIDTH * scale
  canvas.height = HEIGHT * scale
  const ctx = canvas.getContext('2d')
  ctx.scale(scale, scale)

  const self = { name, element, canvas, ctx, module: null, game: null, wait: 0 }
  self.label = (title, hint) => {
    element.querySelector('span').textContent = title
    element.querySelector('small').textContent = hint
  }
  self.label(name.replace('-', ' ').toUpperCase(), 'no game yet')
  self.restart = () => {
    self.wait = 0
    self.game = self.module.create({ width: WIDTH, height: HEIGHT, random: Math.random })
  }
  element.addEventListener('click', () => self.module && take(self))
  import(`./games/${name}.js`).then(
    module => {
      self.module = module
      self.label(module.title, module.hint)
      self.restart()
    },
    () => {},
  )

  return self
}

function take(one) {
  if (playing !== one) {
    playing?.element.classList.remove('is-playing')
    playing = one
    held = { ...IDLE }
    one.element.classList.add('is-playing')
    one.element.scrollIntoView({ block: 'center' })
    one.restart()
  }
}

function leave() {
  playing?.element.classList.remove('is-playing')
  playing = null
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
  one.element.querySelector('output').textContent = one.game.score

  if (one.game.isOver) {
    art.text(one.ctx, 'GAME OVER', WIDTH / 2, HEIGHT / 2 - 8, 26)
    if (isMine) art.text(one.ctx, 'space or tap to go again', WIDTH / 2, HEIGHT / 2 + 18, 11)
  }
}

const machines = NAMES.map(machine)
document.querySelector('#arcade').append(...machines.map(one => one.element))

addEventListener('keydown', event => {
  if (event.key === 'Escape') return leave()
  const key = KEYS[event.key]
  if (playing === null || key === undefined) return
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
addEventListener('pointerup', () => Object.assign(held, { left: false, right: false, up: false, down: false }))

let last = performance.now()
requestAnimationFrame(function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000)
  last = now
  for (const one of machines) tick(one, dt, now / 1000)
  held.action = false
  requestAnimationFrame(frame)
})
