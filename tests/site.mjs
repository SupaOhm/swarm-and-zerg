// The website says the same as the README, and has every file it asks for.
//
//   node tests/site.mjs
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = path => readFileSync(join(root, path), 'utf8')
const page = read('index.html')
const pages = { 'index.html': page, 'subagents/index.html': read('subagents/index.html') }
const style = read('site/site.css')
const readme = read('README.md')
const words = page.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ')
const REPO = 'https://github.com/SupaOhm/swarm-and-zerg'
const HOME = 'https://supaohm.github.io/swarm-and-zerg/'

const wrong = []
const check = (isRight, message) => { if (!isRight) wrong.push(message) }
const all = (text, pattern) => [...text.matchAll(pattern)].map(match => match[1])

/** Whether an address on the website, written from the top of this folder, leads somewhere. */
function isThere(address) {
  const [path, id] = address.split('#')
  const file = path === '' || path.endsWith('/') ? `${path}index.html` : path
  return existsSync(join(root, file)) && (id === undefined || read(file).includes(`id="${id}"`))
}

const loaded = all(style, /url\('([^']+)'\)/g).map(path => `site/${path}`)

for (const [name, text] of Object.entries(pages)) {
  const here = link => (link.startsWith('#') ? name.replace('index.html', '') + link : join(dirname(name), link).replace(/^\.\//, ''))
  // What the browser loads comes from this folder, and it is there.
  loaded.push(...[
    ...all(text, /\b(?:src|srcset)="([^"]+)"/g),
    ...all(text, /<link rel="(?:icon|apple-touch-icon|preload|stylesheet)"[^>]*? href="([^"]+)"/g),
  ].map(here))

  // Links into the website and this repo lead somewhere.
  for (const link of all(text, /<a\b[^>]*? href="([^"]+)"/g)) {
    if (!link.startsWith('https:')) check(isThere(here(link)), `dead link in ${name}: ${link}`)
    if (link.startsWith(`${REPO}/blob/main/`)) check(isThere(link.slice(`${REPO}/blob/main/`.length)), `dead link in ${name}: ${link}`)
  }

  const [address] = all(text, /<link rel="canonical" href="([^"]+)"/g)
  check(`${address}index.html` === HOME + name, `${name} gives its address as ${address}`)
  const [card] = all(text, /property="og:image" content="([^"]+)"/g)
  check(card.startsWith(HOME) && isThere(card.slice(HOME.length)), `missing picture: ${card}`)

  // The website and the README agree on how to install it.
  for (const command of all(text, /<code>(\/plugin install .+?|npx .+?)<\/code>/g)) {
    const plain = command.replace(/<[^>]+>/g, '')
    check(readme.split('\n').includes(plain), `not in the README: ${plain}`)
  }
}

check(loaded.length > 20, 'found too few files, so this check is broken')
for (const path of loaded) check(existsSync(join(root, path)), `missing file: ${path}`)

// They agree on what it did.
for (const [, time, bees, cost] of readme.matchAll(/^\|[^|]+\| (\d+:\d+) \| (\d+) \| about (\$[\d.]+) \|$/gm)) {
  check(
    words.includes(`bees${bees} cost${cost} time${time}`),
    `no receipt with ${bees} bees, ${cost} and ${time}`,
  )
}
for (const link of all(readme, /\]\((https:\/\/supaohm\.github\.io[^)]*)\)/g)) {
  check(link.startsWith(HOME) && isThere(link.slice(HOME.length)), `dead link in the README: ${link}`)
}
// The listings read these from the manifest, and people follow them to the README's headings.
const plugin = JSON.parse(read('.claude-plugin/plugin.json'))
const headings = all(readme, /^#+ (.+)$/gm).map(text => text.toLowerCase().replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-'))
check(plugin.homepage === HOME, `the plugin's homepage is not this page: ${plugin.homepage}`)
check(existsSync(join(root, plugin.icon)), `missing icon: ${plugin.icon}`)
for (const id of [
  ...all(readme, /\]\(#([^)]+)\)/g),
  ...all(`${Object.values(pages).join(' ')} ${Object.values(plugin).join(' ')}`, new RegExp(`${REPO}#([\\w-]+)`, 'g')),
]) check(id === 'readme' || headings.includes(id), `no such heading in the README: #${id}`)
// Gemini CLI reads a manifest of its own.
const gemini = JSON.parse(read('gemini-extension.json'))
check(gemini.name === plugin.name && gemini.version === plugin.version, `gemini-extension.json is for ${gemini.name} ${gemini.version}, and the plugin is ${plugin.name} ${plugin.version}`)
for (const skill of readdirSync(join(root, 'skills'))) {
  check(page.includes(`/skills/${skill}/SKILL.md`), `not on the page: ${skill}`)
}

for (const message of wrong) console.log(`FAIL  ${message}`)
if (wrong.length === 0) console.log(`ok    the website: ${loaded.length} files, and it agrees with the README`)
process.exitCode = wrong.length === 0 ? 0 : 1
