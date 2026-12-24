// Pixel art for every game. x, y is always the centre of what is drawn, and
// every size is in game pixels.

export const colors = {
  night: '#12101c',
  honey: '#ffc62e',
  amber: '#ff8f1f',
  comb: '#6b4312',
  wing: '#a9cdf0',
  leaf: '#58d68d',
  rose: '#ff5d8f',
  zerg: '#b067ff',
  paper: '#f6f1e7',
}

const BEE = [
  [
    '.......WWWW.....',
    '......WwwwwW....',
    '.K.K..WwwwwW....',
    '..KK...WwwW.....',
    '..YYYYKKYYKKYY..',
    '.YYEYYKKYYKKYYY.',
    '.YYYYYKKYYKKYYKK',
    '.YYYYYKKYYKKYYY.',
    '..YYYYKKYYKKYY..',
    '....K...K...K...',
  ],
  [
    '................',
    '................',
    '.K.K.......WWWW.',
    '..KK...WWWWwwwwW',
    '..YYYYKWwwwwwwW.',
    '.YYEYYKKWWWWWYY.',
    '.YYYYYKKYYKKYYKK',
    '.YYYYYKKYYKKYYY.',
    '..YYYYKKYYKKYY..',
    '...K...K...K....',
  ],
]

const BUG = [
  [
    '..C......C..',
    '...C....C...',
    '..CCCCCCCC..',
    '.CCWCCCCWCC.',
    'CCCKCCCCKCCC',
    'C.CCCCCCCC.C',
    'C.C.CCCC.C.C',
    '...CC..CC...',
  ],
  [
    '.C........C.',
    '..C......C..',
    'C.CCCCCCCC.C',
    'CCCWCCCCWCCC',
    '.CCKCCCCKCC.',
    '..CCCCCCCC..',
    '..C.CCCC.C..',
    '.CC......CC.',
  ],
]

const GHOST = [
  '...GGGGGG...',
  '..GGGGGGGG..',
  '.GGGGGGGGGG.',
  '.GWWGGGWWGG.',
  '.GWKGGGWKGG.',
  '.GGGGGGGGGG.',
  '.GGGGGGGGGG.',
  '.GGGGGGGGGG.',
  '.GG.GGG.GGG.',
  '.G...G...GG.',
]

const DROP = [
  '...Y...',
  '...Y...',
  '..YYY..',
  '..YYY..',
  '.YWYYY.',
  '.YWYYY.',
  '.YYYYA.',
  '.YYYAA.',
  '..AAA..',
]

const FLOWER = [
  '...CCC...',
  '..CCCCC..',
  '.CCCCCCC.',
  'CCCYYYCCC',
  'CCCYAYCCC',
  'CCCYYYCCC',
  '.CCCCCCC.',
  '..CCCCC..',
  '...CCC...',
]

function sprite(ctx, rows, palette, x, y, width, isFlipped = false) {
  const columns = rows[0].length
  const pixel = width / columns
  const left = x - width / 2
  const top = y - (rows.length * pixel) / 2

  rows.forEach((row, j) => {
    for (let i = 0; i < columns; i += 1) {
      const color = palette[row[isFlipped ? columns - 1 - i : i]]
      let end = i + 1

      while (end < columns && palette[row[isFlipped ? columns - 1 - end : end]] === color) {
        end += 1
      }

      if (color !== undefined) {
        ctx.fillStyle = color
        // A sliver of overlap, so no seam shows between pixels.
        ctx.fillRect(left + i * pixel, top + j * pixel, (end - i) * pixel + 0.3, pixel + 0.3)
      }

      i = end - 1
    }
  })
}

/** Fills the court: a tint, and a faint honeycomb over it. Call it first. */
export function clear(ctx, width, height, tint = colors.night) {
  ctx.fillStyle = tint
  ctx.fillRect(0, 0, width, height)
  if (typeof document === 'undefined') return comb(ctx, width, height)

  // A honeycomb is a lot of lines, so each size of it is drawn once and kept.
  const scale = ctx.getTransform().a
  const key = `${width} ${height} ${scale}`

  if (!combs.has(key)) {
    const canvas = document.createElement('canvas')
    canvas.width = width * scale
    canvas.height = height * scale
    const own = canvas.getContext('2d')
    own.scale(scale, scale)
    comb(own, width, height)
    combs.set(key, canvas)
  }

  ctx.drawImage(combs.get(key), 0, 0, width, height)
}

const combs = new Map()

function comb(ctx, width, height) {
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)'
  ctx.lineWidth = 1

  for (let row = 0; row * 24 < height + 24; row += 1) {
    for (let column = 0; column * 28 < width + 28; column += 1) {
      const x = column * 28 + (row % 2) * 14
      const y = row * 24
      ctx.beginPath()

      for (let k = 0; k < 6; k += 1) {
        const angle = (Math.PI / 3) * k + Math.PI / 6
        ctx.lineTo(x + 14 * Math.cos(angle), y + 14 * Math.sin(angle))
      }

      ctx.closePath()
      ctx.stroke()
    }
  }
}

/** A bee. `frame` beats its wings: count it up about 12 times a second. */
export function bee(ctx, x, y, width, { frame = 0, isRight = true, isZerg = false } = {}) {
  const palette = isZerg
    ? { Y: colors.zerg, K: '#461878', W: '#e8f4ff', w: colors.wing, E: '#ff2d2d' }
    : { Y: colors.honey, K: colors.comb, W: '#e8f4ff', w: colors.wing, E: '#1a1208' }
  sprite(ctx, BEE[Math.abs(Math.floor(frame)) % 2], palette, x, y, width, isRight)
}

/** A bug to swat, dodge or squash. `frame` moves its legs. */
export function bug(ctx, x, y, width, { frame = 0, color = colors.leaf } = {}) {
  sprite(ctx, BUG[Math.abs(Math.floor(frame)) % 2], { C: color, K: '#0b0a12', W: '#ffffff' }, x, y, width)
}

export function ghost(ctx, x, y, width) {
  sprite(ctx, GHOST, { G: '#8b91b3', W: '#ffffff', K: '#2b2350' }, x, y, width)
}

/** A drop of honey. */
export function drop(ctx, x, y, width) {
  sprite(ctx, DROP, { Y: colors.honey, A: colors.amber, W: '#fff3c4' }, x, y, width)
}

export function flower(ctx, x, y, width, { color = colors.rose } = {}) {
  sprite(ctx, FLOWER, { C: color, Y: colors.honey, A: colors.amber }, x, y, width)
}

/** A round ball with a glint. */
export function ball(ctx, x, y, width, { color = colors.honey } = {}) {
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.arc(x, y, width / 2, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)'
  ctx.beginPath()
  ctx.arc(x - width * 0.14, y - width * 0.16, width * 0.12, 0, Math.PI * 2)
  ctx.fill()
}

/** A block of honeycomb: paddles, bricks, ground. */
export function block(ctx, x, y, width, height, { color = colors.honey } = {}) {
  const left = x - width / 2
  const top = y - height / 2
  const edge = Math.min(3, width / 4, height / 4)
  ctx.fillStyle = color
  ctx.fillRect(left, top, width, height)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)'
  ctx.fillRect(left, top, width, edge)
  ctx.fillRect(left, top, edge, height)
  ctx.fillStyle = 'rgba(40, 18, 0, 0.32)'
  ctx.fillRect(left, top + height - edge, width, edge)
  ctx.fillRect(left + width - edge, top, edge, height)
}

/** A jar, open at the top. `fill` is how full it is, 0 to 1. */
export function jar(ctx, x, y, width, height, { fill = 0 } = {}) {
  const left = x - width / 2
  const top = y - height / 2
  const level = Math.max(0, Math.min(1, fill)) * (height - 6)
  ctx.fillStyle = 'rgba(200, 225, 255, 0.16)'
  ctx.fillRect(left, top, width, height)
  ctx.fillStyle = colors.honey
  ctx.fillRect(left + 3, top + height - 3 - level, width - 6, level)
  ctx.fillStyle = '#dcebff'
  ctx.fillRect(left, top, 3, height)
  ctx.fillRect(left + width - 3, top, 3, height)
  ctx.fillRect(left, top + height - 3, width, 3)
  ctx.fillRect(left - 3, top, 8, 3)
  ctx.fillRect(left + width - 5, top, 8, 3)
}

/** A fly swatter filling this box. `isDown` hangs it from the top. */
export function swatter(ctx, x, y, width, height, { isDown = false, color = colors.rose } = {}) {
  const left = x - width / 2
  const top = y - height / 2
  const head = Math.min(height, width * 1.25)
  const headTop = isDown ? top + height - head : top
  ctx.fillStyle = '#c9ccd8'
  ctx.fillRect(x - 2.5, isDown ? top : top + head, 5, Math.max(0, height - head))
  ctx.fillStyle = color
  ctx.fillRect(left, headTop, width, head)
  ctx.fillStyle = 'rgba(18, 16, 28, 0.55)'

  for (let j = 0; j < 4; j += 1) {
    for (let i = 0; i < 4; i += 1) {
      const w = (width - 6) / 4
      const h = (head - 6) / 4
      ctx.fillRect(left + 4 + i * w, headTop + 4 + j * h, w - 2, h - 2)
    }
  }
}

/** Pixel-flat text, centred on x, y. */
export function text(ctx, words, x, y, size, { color = colors.paper, align = 'center' } = {}) {
  ctx.fillStyle = color
  ctx.font = `800 ${size}px ui-monospace, "JetBrains Mono", Menlo, Consolas, monospace`
  ctx.textAlign = align
  ctx.textBaseline = 'middle'
  ctx.fillText(String(words), x, y)
}
