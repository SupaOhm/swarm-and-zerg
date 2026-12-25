// The landing page says the same as the README, and has every file it asks for.
//
//   node tests/site.mjs
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = path => readFileSync(join(root, path), 'utf8')
const page = read('index.html')
const style = read('site/site.css')
const readme = read('README.md')
const words = page.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ')
const REPO = 'https://github.com/SupaOhm/swarm-and-zerg'
const HOME = 'https://supaohm.github.io/swarm-and-zerg/'

const wrong = []
const check = (isRight, message) => { if (!isRight) wrong.push(message) }
const all = (text, pattern) => [...text.matchAll(pattern)].map(match => match[1])

// What the browser loads comes from this folder, and it is there.
const loaded = [
  ...all(page, /\b(?:src|srcset)="([^"]+)"/g),
  ...all(page, /<link rel="(?:icon|apple-touch-icon|preload|stylesheet)"[^>]*? href="([^"]+)"/g),
  ...all(style, /url\('([^']+)'\)/g).map(path => `site/${path}`),
]
check(loaded.length > 10, 'found too few files, so this check is broken')
for (const path of loaded) check(existsSync(join(root, path)), `missing file: ${path}`)

// Links into this page and this repo lead somewhere.
for (const link of all(page, /\bhref="([^"]+)"/g)) {
  if (link.startsWith('#')) check(page.includes(`id="${link.slice(1)}"`), `dead link: ${link}`)
  if (link.startsWith(`${REPO}/blob/main/`)) {
    check(existsSync(join(root, link.slice(`${REPO}/blob/main/`.length))), `dead link: ${link}`)
  }
}
const card = page.match(/property="og:image" content="([^"]+)"/)[1]
check(card.startsWith(HOME) && existsSync(join(root, card.slice(HOME.length))), `missing picture: ${card}`)

// The page and the README agree on how to install it, and on what it did.
for (const command of all(page, /<code>(\/plugin install .+?|npx .+?)<\/code>/g)) {
  const plain = command.replace(/<[^>]+>/g, '')
  check(readme.split('\n').includes(plain), `not in the README: ${plain}`)
}
for (const [, time, bees, cost] of readme.matchAll(/^\|[^|]+\| (\d+:\d+) \| (\d+) \| about (\$[\d.]+) \|$/gm)) {
  check(
    words.includes(`bees${bees} cost${cost} time${time}`),
    `no receipt with ${bees} bees, ${cost} and ${time}`,
  )
}
for (const link of all(readme, /\]\((https:\/\/supaohm\.github\.io[^)]*)\)/g)) {
  const [address, id] = link.split('#')
  check(address === HOME && (id === undefined || page.includes(`id="${id}"`)), `dead link in the README: ${link}`)
}
// The listings read these from the manifest, and people follow them to the README's headings.
const plugin = JSON.parse(read('.claude-plugin/plugin.json'))
const headings = all(readme, /^#+ (.+)$/gm).map(text => text.toLowerCase().replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-'))
check(plugin.homepage === HOME, `the plugin's homepage is not this page: ${plugin.homepage}`)
check(existsSync(join(root, plugin.icon)), `missing icon: ${plugin.icon}`)
for (const id of [
  ...all(readme, /\]\(#([^)]+)\)/g),
  ...all(`${page} ${Object.values(plugin).join(' ')}`, new RegExp(`${REPO}#([\\w-]+)`, 'g')),
]) check(id === 'readme' || headings.includes(id), `no such heading in the README: #${id}`)
for (const skill of readdirSync(join(root, 'skills'))) {
  check(page.includes(`/skills/${skill}/SKILL.md`), `not on the page: ${skill}`)
}

for (const message of wrong) console.log(`FAIL  ${message}`)
if (wrong.length === 0) console.log(`ok    the landing page: ${loaded.length} files, and it agrees with the README`)
process.exitCode = wrong.length === 0 ? 0 : 1
