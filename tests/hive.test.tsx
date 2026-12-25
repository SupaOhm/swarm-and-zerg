import type { On } from 'claude-code'
import type { Engine, Mounted } from 'claude-code/testing'
import { describe, expect, mock, test } from 'claude-code/testing'

import {
  EMPTY,
  checkOf,
  clashOf,
  clock,
  deedOf,
  did,
  edited,
  elapsed,
  ended,
  hatched,
  modeOf,
  receipt,
  synced,
  testRun,
  verdict,
  worked,
} from '../hooks/hive'
import type { Flyer, Job, Shows, Sky, Spot } from '../hooks/flight'
import {
  BANNER,
  BONK,
  EMPTY_SKY,
  LEAVE,
  banner,
  bonked,
  crewed,
  drift,
  flown,
  isMoving,
  spotOf,
  staged,
  updated,
  wedge,
} from '../hooks/flight'
import {
  BEE_COLUMNS,
  BEE_ROWS,
  ELEPHANT_COLUMNS,
  ELEPHANT_ROWS,
  bee,
  cropped,
  elephant,
} from '../hooks/sprite'
import { lane, skyOf, viewOf } from '../hooks/view'
import type { Hive } from '../types'

const hatch = (hive: Hive, id: string, at: number) =>
  hatched(hive, { id, task: `task ${id}`, at })

describe('what the person asked for', () => {
  test('their words pick the mode', async () => {
    expect(modeOf('Swarm it. Fix the tests.')).toBe('swarm')
    expect(modeOf('zerg it')).toBe('zerg')
    expect(modeOf('swarming times ten')).toBe('zerg')
    expect(modeOf('fix the tests')).toBe(null)
  })

  test('the name of the plugin does not', async () => {
    const typed = (skill: string, rest = '') =>
      modeOf(`/swarm-and-zerg:${skill} ${rest}`, `swarm-and-zerg:${skill}`)

    // The Tab key puts a skill's whole name in the prompt, and that says both.
    expect(typed('swarm')).toBe('swarm')
    expect(typed('zerg')).toBe('zerg')
    expect(typed('where-are-the-bees')).toBe(null)
    expect(typed('swarm', 'fix the zerg rush level')).toBe('swarm')
    expect(modeOf('/swarm fix it', 'swarm-and-zerg:swarm')).toBe('swarm')
    expect(modeOf('open the swarm-and-zerg repo')).toBe(null)
  })
})

describe('waves', () => {
  test('bees that overlap share a wave, and the next one starts after', async () => {
    let hive = hatch(hatch(EMPTY, 'a', 0), 'b', 1000)
    hive = ended(hive, 'a', 'landed', 5000)
    // A queued job takes a's slot while b still cooks: the same wave.
    hive = hatch(hive, 'c', 5000)
    hive = ended(ended(hive, 'b', 'landed', 6000), 'c', 'landed', 9000)
    hive = hatch(hive, 'd', 12_000)

    expect(hive.bees.map(bee => bee.wave)).toEqual([1, 1, 1, 2])
  })

  test('a bee is counted once', async () => {
    expect(hatch(hatch(EMPTY, 'a', 0), 'a', 1).bees.length).toBe(1)
  })

  test('an agent that is resumed is the same bee, out again', async () => {
    const done = ended(hatch(EMPTY, 'a', 0), 'a', 'landed', 5000)
    const again = hatch({ ...done, check: { name: 'jest', verdict: 'passed' } }, 'a', 5500)

    expect(again.bees.map(bee => [bee.state, bee.wave, bee.startedAt])).toEqual([['cooking', 1, 0]])
    expect(again.check).toEqual({ name: 'jest', verdict: 'unclear' })
  })
})

describe('what the engine lists', () => {
  const seen = (id: string, status: string) => ({ id, status })

  test('failed and killed bees are lost, not landed', async () => {
    const hive = synced(
      hatch(hatch(hatch(EMPTY, 'a', 0), 'b', 0), 'c', 0),
      [seen('a', 'failed'), seen('b', 'killed'), seen('c', 'completed')],
      4000,
    )

    expect(hive.bees.map(bee => bee.state)).toEqual(['lost', 'lost', 'landed'])
  })

  test('a late `running` does not wake a bee that just landed', async () => {
    const landed = ended(hatch(EMPTY, 'a', 0), 'a', 'landed', 4000)

    expect(synced(landed, [seen('a', 'running')], 4500).bees[0]?.state).toBe('landed')
    // One sent back to work really is cooking again.
    expect(synced(landed, [seen('a', 'running')], 9000).bees[0]?.state).toBe('cooking')
  })

  test('a bee sent back to work outlives the check', async () => {
    const landed = ended(hatch(EMPTY, 'a', 0), 'a', 'landed', 4000)
    const checked: Hive = { ...landed, check: { name: 'jest', verdict: 'passed' } }

    expect(synced(checked, [seen('a', 'completed')], 9000).check).toEqual(checked.check)
    expect(synced(checked, [seen('a', 'running')], 9000).check?.verdict).toBe('unclear')
  })

  test('a bee that waits on a process it started is still out', async () => {
    const landed = ended(hatch(EMPTY, 'a', 0), 'a', 'landed', 4000)

    expect(synced(landed, [seen('a', 'waiting')], 4500).bees[0]?.state).toBe('cooking')
  })

  test('agents that outlive `/clear` keep their bees', async () => {
    const hive = synced(
      EMPTY,
      [
        { id: 'a', status: 'running', description: 'fix dates', startTime: 1000 },
        { id: 'b', status: 'completed', description: 'fix prices', startTime: 1000 },
        { id: 'c', status: 'waiting', description: 'serve the site', startTime: 1000 },
      ],
      61_000,
    )

    expect(hive.bees.map(bee => [bee.id, bee.task, bee.state])).toEqual([
      ['a', 'fix dates', 'cooking'],
      ['c', 'serve the site', 'cooking'],
    ])
    expect(hive.isShown).toBe(true)
    expect(elapsed(hive)).toBe(60_000)
    expect(synced(EMPTY, [seen('b', 'completed')], 0).isShown).toBe(false)
  })
})

describe('what a bee is doing', () => {
  test('a tool call becomes a few words', async () => {
    const says = (tool: string, more: object = {}) => deedOf({ tool, ...more })

    expect(says('Read', { file_path: '/home/me/shop/cart.js' })).toBe('reads cart.js')
    expect(says('Edit', { file_path: 'C:\\shop\\cart.js' })).toBe('edits cart.js')
    expect(says('NotebookEdit', { notebook_path: '/a/sums.ipynb' })).toBe('edits sums.ipynb')
    expect(says('Write', { file_path: '/a/new file.md' })).toBe('writes new file.md')
    expect(says('WebFetch', { url: 'https://www.example.com/a?key=1' })).toBe('visits example.com')
    expect(says('WebFetch', { url: 'https://me:s3cret@example.com' })).toBe('visits example.com')
    expect(says('WebSearch', { query: 'q' })).toBe('searches the web')
    expect(says('TodoWrite')).toBe(null)
  })

  test('a shell command is named by its program, and never quoted', async () => {
    const runs = (command: string) => deedOf({ tool: 'Bash', command })

    expect(runs('cd app && CI=1 npx vitest run 2>&1 | tail -5')).toBe('runs vitest')
    expect(runs('git log --oneline | head -3')).toBe('runs git')
    expect(runs('cd app; ./scripts/build.sh --fast')).toBe('runs build.sh')
    expect(runs('TOKEN=s3cret curl -H "Authorization: s3cret" example.com')).toBe('runs curl')
    expect(runs('for f in *.js; do node $f; done')).toBe('runs node')
    expect(runs('if ! (make build); then echo no; fi')).toBe('runs make')
    // What runs the program is not the program.
    expect(runs('npx prettier --write .')).toBe('runs prettier')
    expect(runs('sudo -E make install')).toBe('runs make')
    expect(runs('while read -r l; do uv run ruff "$l"; done')).toBe('runs ruff')
    expect(runs('npm run build -- --watch')).toBe('runs npm run build')
    // Where nothing stands out, the banner keeps what it said before.
    for (const command of ['sleep 5', 'cd app', 'X=$(cat key)', 'echo "npm test"', '"$BIN" go', '']) {
      expect(runs(command)).toBe(null)
    }
  })

  test('it stays up until the next one, and a bee that waits says so', async () => {
    let hive = did(hatch(hatch(EMPTY, 'a', 0), 'b', 0), 'a', 'edits cart.js')
    hive = synced(hive, [{ id: 'a', status: 'running' }, { id: 'b', status: 'waiting' }], 1000)

    expect(viewOf(hive).rows.map(row => row.deed)).toEqual(['edits cart.js', 'waits'])
  })

  test('a name a terminal cannot draw is made plain', async () => {
    const deed = deedOf({ tool: 'Read', file_path: '/a/\u001b[31mred\n\u202egnp.js' })
    const hive = did(hatched(EMPTY, { id: 'a', task: 'fix\u0007 it\n', at: 0 }), 'a', deed!)

    expect([hive.bees[0]?.task, hive.bees[0]?.deed]).toEqual(['fix it', 'reads [31mred gnp.js'])
  })
})

describe('two bees in one file', () => {
  const two = hatch(hatch(EMPTY, 'a', 0), 'b', 0)
  const met = (hive: Hive) => hive.clashes.map(({ path, bees }) => [path, ...bees])

  test('they meet there if both are still out', async () => {
    const hive = edited(edited(edited(two, 'a', '/cart.js'), 'a', '/cart.js'), 'b', '/tax.js')
    expect(met(hive)).toEqual([])

    const clash = edited(hive, 'b', '/cart.js')
    expect(met(clash)).toEqual([['/cart.js', 'a', 'b']])
    expect(viewOf(clash).clash).toBe('💥 2 bees in cart.js')
    // The same two in the same file are old news.
    expect(met(edited(clash, 'a', '/cart.js'))).toEqual(met(clash))

    const more = edited(edited(hatch(clash, 'c', 0), 'a', '/tax.js'), 'c', '/cart.js')
    expect(met(more)).toEqual([['/tax.js', 'b', 'a'], ['/cart.js', 'a', 'b', 'c']])
    expect(clashOf(more)?.text).toBe('💥 3 bees in cart.js and 1 more file')
    expect(receipt(more)).toContain('2 files edited by more than one bee at once')
    expect(receipt(more)).not.toContain('cart')
  })

  test('one that comes after the other has landed meets nobody', async () => {
    const hive = ended(edited(two, 'a', '/cart.js'), 'a', 'landed', 1000)

    expect(met(edited(hive, 'b', '/cart.js'))).toEqual([])
    expect(clashOf(hive)).toBe(null)
  })

  test('a copy in another checkout is another file', async () => {
    const hive = edited(edited(two, 'a', '/tree-a/cart.js'), 'b', '/tree-b/cart.js')

    expect(met(hive)).toEqual([])
    // And an agent that the hive never saw hatch is nobody it can name.
    expect(edited(hive, 'z', '/tree-a/cart.js')).toBe(hive)
  })
})

describe('test runs', () => {
  const says = (command: string, isError: boolean) => {
    const run = testRun(command)

    return run === null ? null : `${run.name} ${verdict(run, isError)}`
  }

  test('an exit code of the runner itself is believed', async () => {
    expect(says('pytest -q', false)).toBe('pytest passed')
    expect(says('cd app && CI=1 npm test 2>&1', false)).toBe('npm test passed')
    expect(says('python3 -B -m unittest', true)).toBe('unittest failed')
    expect(says('npx vitest run && echo ok', false)).toBe('vitest passed')
    expect(says('./gradlew test', true)).toBe('gradlew test failed')
  })

  test('an exit code that can hide a failure is not', async () => {
    expect(says('pytest -q | tail -5', false)).toBe('pytest unclear')
    expect(says('pytest -q; git status', false)).toBe('pytest unclear')
    expect(says('pytest -q || true', false)).toBe('pytest unclear')
    expect(says('pytest -q\ngit status', false)).toBe('pytest unclear')
    expect(says('pytest -q && git commit -m x', true)).toBe('pytest unclear')
    expect(says('set -o pipefail; pytest -q | tail -5', false)).toBe('pytest passed')
  })

  test('a script that can only be a check counts too', async () => {
    expect(says('node check.mjs', false)).toBe('check.mjs passed')
    expect(says('cd app && timeout 60 node ./check.mjs', true)).toBe('check.mjs failed')
    expect(says('bash scripts/run-tests.sh --fast', false)).toBe('run-tests.sh passed')
    expect(says('python3 -I tests.py', false)).toBe('tests.py passed')
    expect(says('npm run check', false)).toBe('npm run check passed')
    // This name says what the work is, and a receipt is for pasting anywhere.
    expect(testRun('node check-acme-merger.mjs')).toBe(null)
  })

  test('a run is found in the ways an agent writes one', async () => {
    expect(says('(cd arcade && node check.mjs)', false)).toBe('check.mjs passed')
    expect(says('(cd arcade && node check.mjs) | tail -3', false)).toBe('check.mjs unclear')
    expect(says('.venv/bin/python -m pytest -q', false)).toBe('pytest passed')
    expect(says('npx --yes vitest run', true)).toBe('vitest failed')
    expect(says('pytest -q \\\n  --maxfail=1', false)).toBe('pytest passed')
    expect(says("# Let's run it all\npytest -k 'not slow'", false)).toBe('pytest passed')
    expect(says("cat > a.py <<'EOF'\nisn't code\nEOF\npytest -q", false)).toBe('pytest passed')
    expect(says('git commit -m "$(cat <<\'EOF\'\nFix it\nEOF\n)" && npm test', false)).toBe('npm test passed')
    // What comes after the data counts as much as what came before it.
    expect(says('pytest - <<EOF\nx\nEOF\necho done', false)).toBe('pytest unclear')
    expect(says('cat <<A > a\npytest\nA\ncat <<-B > b\n\tpytest\n\tB\njest', false)).toBe('jest passed')
    expect(says('pytest - <<< "x"; echo done', false)).toBe('pytest unclear')
  })

  test('naming a runner is not running it', async () => {
    for (const command of [
      'cat pytest.ini',
      'pip install pytest',
      'grep -rn jest .',
      'git commit -m "run pytest"',
      "python3 - <<'EOF'\npytest\nEOF",
      "cat > run.sh <<'EOF'\n#!/bin/sh\nnpm test\nEOF",
      'npm run build',
      'cat check.mjs',
      'git diff run-tests.sh',
      'node build.mjs',
      'python3 -m pytest --version',
      'pytest --collect-only -q',
      'npx jest --listTests',
      'npx playwright test --list',
      'cargo test --no-run',
      'npm test -- --help',
    ]) {
      expect(testRun(command)).toBe(null)
    }
    // A flag that only looks like one of those still runs the tests.
    expect(says('pytest --cov=app --color=yes', false)).toBe('pytest passed')
    expect(says('npx playwright test --reporter=list', false)).toBe('playwright test passed')
    expect(says('pytest --version && pytest -q', false)).toBe('pytest passed')
  })

  test('an exit code that the command prints last is read there', async () => {
    const ends = (command: string, stdout: string, more: object = {}) =>
      checkOf(testRun(command)!, { result: { stdout, interrupted: false, ...more } })?.verdict

    expect(ends('npm test 2>&1; echo "exit=$?"', '3 passed\nexit=0')).toBe('passed')
    expect(ends('cd app && npm test\necho "EXIT: $?"', '1 failed\nEXIT: 1\n')).toBe('failed')
    expect(ends('npm test; echo $?', 'ok\n0')).toBe('passed')
    expect(ends('npm test; echo "code $? of npm"', 'ok\ncode 137 of npm')).toBe('failed')

    // It is some other command's, or it is not on the last line, or not there.
    expect(ends('npm test | tail -3; echo "exit=$?"', 'ok\nexit=0')).toBe('unclear')
    expect(ends('npm test; git status; echo "exit=$?"', 'ok\nexit=0')).toBe('unclear')
    expect(ends('npm test && git push; echo "exit=$?"', 'no\nexit=1')).toBe('unclear')
    expect(ends('npm test; echo "exit=$?" | tee log', 'ok\nexit=0')).toBe('unclear')
    expect(ends('npm test; echo "exit=$?"', 'exit=0\nok')).toBe('unclear')
    expect(ends('npm test; echo "exit=$?"', 'ok exit=0')).toBe('unclear')
    expect(ends('npm test; echo "exit=$?"', 'ok\ncount0')).toBe('unclear')
    expect(ends("npm test; echo 'exit=$?'", 'ok\nexit=$?')).toBe('unclear')
    expect(ends('npm test; echo done', 'ok\ndone')).toBe('unclear')
    expect(testRun('git status; echo "exit=$?"')).toBe(null)

    // Of a long output there may be only the start, and Esc cuts any short.
    const command = 'npm test; echo "exit=$?"'
    const path = { persistedOutputPath: '/tmp/out' }
    expect(ends(command, 'ok\nexit=0', path)).toBe('unclear')
    expect(ends(command, 'ok\nexit=0', { ...path, stdoutHoldsOutputEnd: true })).toBe('passed')
    expect(ends(command, 'ok\nexit=0', { interrupted: true })).toBe('unclear')
    expect(ends(command, '', { backgroundTaskId: 'b1' })).toBe('unclear')
    expect(checkOf(testRun(command)!, FAIL)?.verdict).toBe('unclear')
  })

  test('a long command takes no longer than its length', async () => {
    // Whatever an agent runs waits for this, and a pattern that starts over at
    // each of these once took half a minute.
    const from = Date.now()

    for (const text of ['<<a ', '<<a\n', '(', "'\"", 'npx -y ', 'cd a; ', ';echo $?', '\n']) {
      expect(testRun(text.repeat(50_000))).toBe(null)
      expect(deedOf({ tool: 'Bash', command: text.repeat(50_000) })).toBe(null)
    }
    expect(Date.now() - from).toBeLessThan(3000)
  })
})

describe('the receipt', () => {
  test('counts bees, waves, time and the check, and names no task', async () => {
    let hive: Hive = { ...hatch(hatch(EMPTY, 'a', 0), 'b', 1000), mode: 'zerg' }
    hive = ended(ended(hive, 'a', 'landed', 60_000), 'b', 'lost', 61_000)
    hive = ended(hatch(hive, 'c', 70_000), 'c', 'landed', 72_000)
    hive = { ...hive, check: { name: 'pytest', verdict: 'passed' } }

    expect(receipt(hive)).toBe(
      [
        '🐝 ZERG RECEIPT',
        'wave 1  🟩🟥',
        'wave 2  🟩',
        '3 bees, 2 waves, 2:02 of work in 1:12',
        'pytest passed',
      ].join('\n'),
    )
    expect(receipt(hive)).not.toContain('task')
  })

  test('adds up the work, without the naps', async () => {
    let hive = ended(hatch(EMPTY, 'a', 0), 'a', 'landed', 10_000)
    // One bee is one bee: its work is its time.
    expect(receipt(hive)).toContain('1 bee, 1 wave, 0:10')

    hive = ended(hatch(hatch(hive, 'b', 10_000), 'a', 40_000), 'a', 'landed', 45_000)
    hive = ended(hive, 'b', 'landed', 50_000)
    expect(worked(hive)).toBe(55_000)
    expect(receipt(hive)).toContain('2 bees, 2 waves, 0:55 of work in 0:50')
  })

  test('gives the cost as the estimate it is, or not at all', async () => {
    const hive = ended(hatch(EMPTY, 'a', 0), 'a', 'landed', 10_000)
    const costs = (from: number, to: number) => receipt({ ...hive, cost: { from, to } })

    expect(costs(1.2, 1.62)).toContain('\nabout $0.42 at API prices\n')
    expect(costs(0, 0.004)).toContain('\nunder $0.01 at API prices\n')
    // No figure, or a session whose total started over: say nothing.
    for (const text of [receipt(hive), costs(1.2, 1.2), costs(1.2, 0.1)]) {
      expect(text).not.toContain('$')
    }
  })

  test('says so when no tests ran, and when a bee outlived them', async () => {
    const done = ended(hatch(EMPTY, 'a', 0), 'a', 'landed', 5000)
    expect(receipt(done)).toContain('no test run seen')

    const checked: Hive = { ...done, check: { name: 'jest', verdict: 'passed' } }
    expect(receipt(hatch(checked, 'b', 6000))).toContain('jest ran, result unclear')
  })

  test('times read well', async () => {
    expect([clock(0), clock(65_000), clock(3_723_000)]).toEqual(['0:00', '1:05', '1:02:03'])
    expect(elapsed(EMPTY)).toBe(0)
  })
})

describe('the band', () => {
  test('a lane always holds one bee at one width', async () => {
    for (let frame = 0; frame < 40; frame += 1) {
      for (let seed = 0; seed < 6; seed += 1) {
        const text = lane(frame, seed, 20)
        // The bee is two cells wide and two UTF-16 units long.
        expect(text.length).toBe(20)
        expect(text.split('🐝').length).toBe(2)
      }
    }
  })

  test('rows are the current wave alone, and the rest is counted', async () => {
    let hive = ended(hatch(EMPTY, 'a', 0), 'a', 'landed', 1000)
    for (const id of ['b', 'c', 'd', 'e', 'f', 'g', 'h', 'i']) {
      hive = hatch(hive, id, 2000)
    }
    const view = viewOf(hive)

    expect(view.rows.length).toBe(6)
    expect(view.more).toBe(2)
    expect(view.rows.some(row => row.id === 'a')).toBe(false)
    expect(view.facts).toContain('8 cooking, 1 landed')
  })
})

describe('the sky', () => {
  const flyer = (seed: number, more: Partial<Flyer> = {}): Flyer => ({
    id: `${seed}`,
    task: 't',
    deed: null,
    seed,
    hatchedAt: 0,
    goneAt: null,
    isLost: false,
    ...more,
  })
  const at = (sky: Sky, frame: number): Sky => ({ ...sky, frame })
  const none: Shows = { bonk: null, cheer: null, elephant: null }

  test('a bee never leaves the window while its agent works', async () => {
    for (const [columns, rows] of [[80, 24], [200, 60], [20, 6], [8, 3]] as const) {
      for (let seed = 0; seed < 12; seed += 1) {
        for (let frame = 0; frame < 900; frame += 7) {
          const spot = spotOf(flyer(seed), frame, columns, rows)!
          expect(spot.x >= 0 && spot.y >= 0).toBe(true)
          expect(spot.x <= Math.max(0, columns - BEE_COLUMNS)).toBe(true)
          expect(spot.y <= Math.max(0, rows - BEE_ROWS)).toBe(true)
        }
      }
    }
  })

  test('it goes home when the job is done, and can come back', async () => {
    const jobs: Job[] = [{ id: 'a', task: 't', deed: null, seed: 0 }]
    const out = crewed(EMPTY_SKY, jobs)
    expect(crewed(out, jobs)).toBe(out)
    expect(crewed(out, [{ ...jobs[0]!, deed: 'reads a.js' }]).flyers[0]?.deed).toBe('reads a.js')

    const leaving = crewed(at(out, 200), [])
    expect(leaving.flyers[0]?.goneAt).toBe(200)
    const [bee] = leaving.flyers
    expect(spotOf(bee!, 200 + LEAVE - 1, 100, 30)!.y).toBeLessThan(0)
    expect(spotOf(bee!, 200 + LEAVE, 100, 30)).toBe(null)

    const empty = crewed(at(leaving, 200 + LEAVE), [])
    expect(empty.flyers.length).toBe(0)
    expect(crewed(empty, jobs).flyers[0]?.goneAt).toBe(null)
  })

  test('a bee whose agent died falls out of it', async () => {
    const out = crewed(EMPTY_SKY, [{ id: 'a', task: 't', deed: null, seed: 0 }])
    const [bee] = crewed(at(out, 200), [], ['a']).flyers
    const last = spotOf(bee!, 200 + LEAVE - 1, 100, 30)!

    expect(bee?.isLost).toBe(true)
    expect(last.y > spotOf(bee!, 200, 100, 30)!.y).toBe(true)
    expect(last.y > 30 - BEE_ROWS).toBe(true)
  })

  test('two bees meet head to head, and go back to where they were', async () => {
    const one: Spot = { x: 2, y: 3, isRight: false }
    const other: Spot = { x: 80, y: 20, isRight: true }
    const at = (age: number) => bonked(one, other, age, 100)

    expect(at(0).spots).toEqual([one, other])
    expect(at(0).word).toBe(null)
    const { spots: [left, right], word } = at(10)
    expect([left.isRight, right.isRight, left.y === right.y]).toEqual([true, false, true])
    expect(right.x - left.x).toBe(BEE_COLUMNS)
    // The word floats up from between them, off whatever text it began behind.
    expect(word).toEqual({ x: right.x, y: right.y - 1 })
    expect(at(BONK - 1).word!.y).toBeLessThan(right.y - 5)
    expect(at(BONK).spots).toEqual([one, other])

    // Where there is no room to meet they stay in the window all the same.
    for (const columns of [16, 20, 40]) {
      expect(bonked(one, other, 10, columns).spots.every(spot => spot.x >= 0)).toBe(true)
    }
  })

  test('they finish the bounce, even if a job is done before that', async () => {
    const jobs: Job[] = ['a', 'b'].map((id, seed) => ({ id, task: 't', deed: null, seed }))
    const shows = { ...none, bonk: { key: '1', file: 'f', bees: ['a', 'b'] } }
    // Both agents are done in the very moment that the edit is seen.
    const out = at(crewed(EMPTY_SKY, jobs), 50)
    const flights = []
    let sky = updated(out, [], ['b'], shows)
    for (let i = 0; i < BONK; i += 1) {
      flights.push({ sky, ...flown(sky, 100, 30) })
      sky = updated(at(sky, sky.frame + 1), [], ['b'], shows)
    }

    const met = [...flights[10]!.spots.values()].map(spot => spot!)
    expect(Math.abs(met[0]!.x - met[1]!.x)).toBe(BEE_COLUMNS)
    // The word goes up a row at a time from there, for as long as they are seen.
    const words = flights.map(({ word }) => word)
    expect(words.slice(0, 10).every(word => word === null)).toBe(true)
    expect(new Set(words.slice(10).map(word => word!.x)).size).toBe(1)
    expect(words[10]!.y - words[BONK - 1]!.y).toBe(7)
    // Then one leaves and one falls, and there is nothing left to draw.
    expect(flights.at(-1)!.sky.flyers.map(one => one.isLost)).toEqual([false, true])
    expect(sky.flyers).toEqual([])
    expect(flown(sky, 100, 30).word).toBe(null)
  })

  test('a show begins once, and a bounce is over before the next', async () => {
    const bonk = (key: string) => ({ ...none, bonk: { key, file: 'f', bees: ['a', 'b'] } })
    const first = staged(at(EMPTY_SKY, 5), bonk('1'))
    expect(first.bonk?.at).toBe(5)
    expect(staged(first, bonk('1'))).toBe(first)
    expect(staged(at(first, 9), bonk('2')).bonk?.key).toBe('1')
    expect(staged(at(first, 60), bonk('2')).bonk).toEqual({ ...bonk('2').bonk, at: 60 })
    expect(staged(first, none).cheer).toBe(null)
  })

  test('the bees that come back stay in line and leave for good', async () => {
    for (const rows of [6, 24, 60]) {
      for (const count of [1, 2, 5, 12]) {
        const cheer = { key: 'c', text: 'npm test passed', bees: count }
        let sky = staged(EMPTY_SKY, { ...none, cheer })
        while (isMoving(sky, 100) && sky.frame < 300) {
          const spots = wedge(count, sky.frame, 100, rows)
          expect(spots.length).toBe(count)
          expect(spots.every(spot => spot.y >= 0 && spot.y <= rows - BEE_ROWS)).toBe(true)
          sky = at(sky, sky.frame + 1)
        }
        // By then the last of them, and what the first one tows, are out of sight.
        expect(wedge(count, sky.frame, 100, rows).every(spot => spot.x > 100)).toBe(true)
        expect(wedge(count, sky.frame, 100, rows)[0]!.x - cheer.text.length - 4 > 100).toBe(true)
        expect(sky.frame).toBeLessThan(120)
      }
    }
  })

  test('the elephant crosses once', async () => {
    let sky = staged(EMPTY_SKY, { ...none, elephant: { key: '1' } })
    expect(drift(0, 100, 30).x).toBe(100)
    while (isMoving(sky, 100) && sky.frame < 300) {
      const { y } = drift(sky.frame, 100, 30)
      expect(y >= 0 && y <= 30 - ELEPHANT_ROWS).toBe(true)
      sky = at(sky, sky.frame + 1)
    }
    expect(drift(sky.frame, 100, 30).x + ELEPHANT_COLUMNS).toBeLessThan(0)
    expect(sky.frame).toBeLessThan(200)
  })

  test('only a pass that counts brings the bees back', async () => {
    const landed = ended(hatch(hatch(EMPTY, 'a', 0), 'b', 0), 'a', 'landed', 1000)
    const over = ended(landed, 'b', 'lost', 1000)
    const cheer = (hive: Hive, verdict: 'passed' | 'failed' | 'unclear') =>
      skyOf({ ...hive, check: { name: 'npm test', verdict } }, 0).cheer

    expect(cheer(over, 'passed')).toEqual({ key: 'npm test 1', text: 'npm test passed', bees: 1 })
    expect(cheer(over, 'failed')).toBe(null)
    expect(cheer(over, 'unclear')).toBe(null)
    expect(cheer(landed, 'passed')).toBe(null)
    expect(skyOf(over, 0)).toEqual({ ...none, mode: 'swarm', jobs: [], lost: ['b'] })
  })

  test('a picture is cut where the window ends', async () => {
    const art = [[{ text: 'abc', color: 'red' }, { text: 'de' }], [{ text: 'fghij' }]]
    const cut = (x: number, y: number) => {
      const seen = cropped(art, { x, y }, 10, 4)

      return [seen.art.map(runs => runs.map(run => run.text).join('|')), seen.x, seen.y]
    }

    expect(cut(0, 0)).toEqual([['abc|de', 'fghij'], 0, 0])
    expect(cut(-2, -1)).toEqual([['hij'], 0, 0])
    expect(cut(-4, 0)).toEqual([['e', 'j'], 0, 0])
    expect(cut(6, 3)).toEqual([['abc|d'], 6, 3])
    expect([cut(10, 0)[0], cut(-5, 0)[0], cut(0, 4)[0], cut(0, -2)[0]]).toEqual([[], [], [], []])
  })

  test('every frame of the sprite is one size, both ways round', async () => {
    for (const mode of ['swarm', 'zerg'] as const) {
      for (const isRight of [true, false]) {
        for (const beat of [0, 1]) {
          const rows = bee(mode, beat, isRight).map(runs =>
            runs.map(run => run.text).join(''),
          )
          expect(rows.length).toBe(BEE_ROWS)
          expect(rows.every(row => row.length === BEE_COLUMNS)).toBe(true)
        }
      }
    }
    for (const beat of [0, 1]) {
      const rows = elephant(beat).map(runs => runs.map(run => run.text).join(''))
      expect(rows.map(row => row.length)).toEqual(Array(ELEPHANT_ROWS).fill(ELEPHANT_COLUMNS))
    }
    expect(banner('x'.repeat(80)).length).toBe(BANNER)
  })
})

const BAND = {
  plugin: 'swarm-and-zerg',
  component: 'AbovePrompt',
  requestId: 'band',
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: true,
    maxRows: 12,
    bodyColumns: 80,
    scroll: { offset: 0, bodyRows: 11 },
    view: {},
  },
} as const

const SKY = {
  plugin: 'swarm-and-zerg',
  component: 'Underlay',
  requestId: 'site:underlay',
  surface: 'terminal',
  props: { columns: 100, rows: 30, isWorking: true, view: {} as never },
} as const

const SURFACES = ['terminal', 'desktop', 'vscode', 'mobile'] as const

const spawnOf = (description: string) =>
  ({
    tool_use_id: 'toolu_1',
    prompt: 'p',
    description,
    subagentType: 'general-purpose',
    provider: { plugin: 'engine' },
    parentModel: 'm',
    background: true,
    fork: false,
  }) as never

const typed = (text: string, more: object = {}) =>
  ({ text, wait: false, origin: { kind: 'composer' }, ...more }) as never

test('a swarm, start to finish, on every surface', async ($, on) => {
  const time = mock.clock(on, { now: 1_000_000 })
  const listed: Record<string, string> = {}
  let next = 0

  mock.store(on)
  on('command.register', () => ({ value: { command: 'hive' } }) as never)
  on('session.start', (_, e) => ({ cwd: e.cwd }) as never)
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('turn.complete', (_, e) => ({ text: e.answer }) as never)
  on('agent.spawn', () => {
    const agentId = `bee-${++next}`
    listed[agentId] = 'running'

    return { model: 'm', agentId }
  })
  on('agent.list', () => ({
    value: Object.entries(listed).map(([id, status]) => ({
      id,
      status,
    })) as never,
  }))
  on('tool.call', { tool: 'Bash' }, () => ({ result: {}, isError: false }) as never)
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)

    return <Text>nothing</Text>
  })

  const band = async (surface: (typeof SURFACES)[number]) => {
    const ui = await $.ui.mount({ ...BAND, surface } as never)
    const own = (await ui.findAll({ type: 'Text' })).map(one => one.text).join(' ')
    const bees =
      surface === 'terminal' || surface === 'desktop'
        ? (await ui.findAll({ type: 'Text', in: 'lanes' }).catch(() => []))
            .map(one => one.text)
            .join(' ')
        : ''
    await ui.unmount()

    return `${own} ${bees}`
  }
  const end = async (agentId: string) => {
    listed[agentId] = 'completed'
    await $.turn.complete({
      agentId,
      turnId: agentId,
      answer: '',
      durationMs: 1,
      isAborted: false,
      reason: 'answer',
    } as never)
  }

  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true } as never)
  expect(await band('terminal')).toContain('nothing')

  await $.prompt.submit(typed('zerg it. fix the tests'))
  await $.agent.spawn(spawnOf('fix dates'))
  await $.agent.spawn(spawnOf('fix prices'))
  await time.advance(3000)

  for (const surface of SURFACES) {
    const text = await band(surface)
    expect(text).toContain('ZERGING')
    expect(text).toContain('2 cooking')
    expect(text).toContain('fix dates')
    expect(text).toContain('0:03')
  }

  // Two agents at work are two bees in the sky, and quiet grounds them.
  const sky = await $.ui.mount(SKY)
  await sky.resize({ in: 'sky', columns: 100, rows: 30 })
  const drawn = async () => JSON.stringify(await sky.drawn({ in: 'sky' }))
  await sky.advance(1500)
  expect(await drawn()).toContain('fix dates')
  const before = await drawn()
  await sky.advance(500)
  expect((await drawn()) === before).toBe(false)

  await $.command.run({ command: 'hive', args: 'quiet' } as never)
  expect(await sky.find({ key: 'sky' })).toBe(undefined)
  await $.command.run({ command: 'hive', args: 'loud' } as never)
  await sky.resize({ in: 'sky', columns: 100, rows: 30 })

  // The end of a background agent wakes the main agent with a notice, and the
  // person may type while it works. Neither starts a new receipt.
  await end('bee-1')
  await end('bee-2')
  await $.prompt.submit(typed('done', { origin: { kind: 'task-notification' } }))
  await $.prompt.submit(typed('nice', { turnId: 'turn-1' }))
  await $.agent.spawn(spawnOf('review it all'))
  await time.advance(2000)
  expect(await band('terminal')).toContain('1 cooking, 2 landed')

  await end('bee-3')
  await $.tool.call({ tool: 'Bash', command: 'pytest -q | tail -3' } as never)
  expect(await band('mobile')).toContain('pytest ran, result unclear')
  await $.tool.call({ tool: 'Bash', command: 'pytest -q' } as never)

  // The tests passed, so everyone who landed comes back for one pass. Then the
  // sky is empty, and is not drawn again.
  await sky.advance(3000)
  expect(await drawn()).toContain('pytest passed ~~')
  await sky.advance(9000)
  expect(await drawn()).not.toContain('▀')
  await sky.unmount()

  for (const surface of SURFACES) {
    const text = await band(surface)
    expect(text).toContain('3 landed, 0:05')
    expect(text).toContain('pytest passed')
  }

  // The next thing the person asks puts the band away.
  await $.prompt.submit(typed('thanks'))
  expect(await band('terminal')).toContain('nothing')

  // The receipt is still there to share.
  const shown = await $.command.run({ command: 'hive', args: '' } as never)
  expect(shown.text).toContain('🐝 ZERG RECEIPT')
  expect(shown.text).toContain('wave 2  🟩')

  // And the next bee starts a new one.
  await $.prompt.submit(typed('swarm it'))
  await $.agent.spawn(spawnOf('something else'))
  expect(await band('terminal')).toContain('SWARMING')
  expect(await band('terminal')).toContain('1 cooking,')
})

test('lanes stand in for the sky until there is one', async ($, on) => {
  mock.clock(on)
  on('agent.spawn', () => ({ model: 'm', agentId: 'bee-1' }))
  on('tool.call', () => ({ result: {} }) as never)
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)

    return <Text>nothing</Text>
  })
  const viewport = { columns: 100, rows: 30, isFullscreen: true } as const
  const hasLanes = async () => {
    const ui = await $.ui.mount({ ...BAND, surface: 'terminal', viewport } as never)
    const lanes = await ui.find({ key: 'lanes' })
    await ui.unmount()

    return lanes !== undefined
  }

  await $.agent.spawn(spawnOf('fix dates'))
  // A version, or a person who wants less motion, with no layer to fly in.
  expect(await hasLanes()).toBe(true)

  // A lane has a column for what its bee is doing, if there is room for one.
  await $.tool.call({ tool: 'Read', file_path: '/a/dates.js', agentId: 'bee-1' } as never)
  const ui: Mounted<'terminal', 'AbovePrompt'> = await $.ui.mount({
    ...BAND,
    surface: 'terminal',
    viewport,
  } as never)
  const words = async (columns: number) => {
    await ui.resize({ in: 'lanes', columns, rows: 1 })

    return (await ui.findAll({ type: 'Text', in: 'lanes' })).map(one => one.text).join(' ')
  }
  expect(await words(80)).toContain('reads dates.js')
  expect(await words(60)).not.toContain('reads dates.js')
  expect(await words(60)).toContain('fix dates')
  await ui.unmount()

  const sky = await $.ui.mount(SKY)
  expect(await hasLanes()).toBe(false)
  await sky.unmount()
})

test('a refused spawn hatches no bee', async ($, on) => {
  mock.clock(on)
  on('agent.spawn', () => ({ deny: 'no slots' }))
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)

    return <Text>nothing</Text>
  })

  await $.agent.spawn(spawnOf('never ran'))
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' } as never)
  expect((await ui.find({ type: 'Text' }))?.text).toBe('nothing')
  await ui.unmount()
})

/**
 * An engine to run a swarm on. What it answers is what Claude Code 2.1.358 did:
 * the same results, notices and ids, taken from its own events.
 */
const engine = ($: Engine, on: On) => {
  const time = mock.clock(on, { now: 1_000_000 })
  const listed: Record<string, string> = {}
  const bash: { answer: object } = { answer: {} }
  const session = { cost: 0 }
  const copied: string[] = []
  const land = async (agentId: string, status = 'completed') => {
    listed[agentId] = status
    await $.turn.complete({
      agentId,
      turnId: agentId,
      answer: '',
      durationMs: 1,
      isAborted: false,
      reason: 'answer',
    } as never)
  }
  const text = async () => (await $.command.run({ command: 'hive', args: '' } as never)).text
  const band = async () => {
    const ui = await $.ui.mount({ ...BAND, surface: 'mobile' } as never)
    const words = (await ui.findAll({ type: 'Text' })).map(one => one.text).join(' ')
    await ui.unmount()

    return words
  }

  mock.store(on)
  on('session.usage', () => ({ value: { cost: { usd: session.cost } } }) as never)
  on('ui.toast', () => ({ value: undefined }) as never)
  on('ui.copy', (_, e) => {
    copied.push(e.text)

    return { value: { isCopied: true } } as never
  })
  on('command.register', () => ({ value: { command: 'hive' } }) as never)
  on('session.start', (_, e) => ({ cwd: e.cwd }) as never)
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('turn.complete', (_, e) => ({ text: e.answer }) as never)
  on('agent.spawn', (_, e) => {
    listed[e.description] = 'running'

    return { model: 'm', agentId: e.description }
  })
  on('agent.list', () => ({
    value: Object.entries(listed).map(([id, status]) => ({ id, status })) as never,
  }))
  on('tool.call', () => bash.answer as never)
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)

    return <Text>nothing</Text>
  })

  return { band, bash, copied, land, session, text, time }
}

const START = { cwd: '/', surface: 'terminal', isInteractive: true } as never

const PASS = { result: { stdout: 'ok', stderr: '', interrupted: false }, text: 'ok' }
const FAIL = { result: 'Error: Exit code 1', text: 'Exit code 1\n1 failed', isError: true }

const run = (command: string, more: object = {}) => ({ tool: 'Bash', command, ...more }) as never

const notice = (task: string, status: string, end: string) =>
  typed(
    `<task-notification>\n<task-id>${task}</task-id>\n<status>${status}</status>\n` +
      `<summary>Background command "Run the tests, exit code 0" ${end}</summary>\n</task-notification>`,
    { origin: { kind: 'task-notification' } },
  )

test('a check counts once every bee is home', async ($, on) => {
  const { bash, land, text, time } = engine($, on)
  bash.answer = PASS

  await $.session.start(START)
  await $.agent.spawn(spawnOf('a'))
  await $.agent.spawn(spawnOf('b'))
  await land('a')
  await time.advance(1000)
  // It passes, but b has not landed yet and may still break it.
  await $.tool.call(run('npm test'))
  await time.advance(1000)
  await land('b')
  expect(await text()).toContain('npm test ran, result unclear')

  await time.advance(1000)
  await $.tool.call(run('npm test'))
  expect(await text()).toContain('npm test passed')
})

test('a check that runs on in the background is not a pass', async ($, on) => {
  const { bash, land, text, time } = engine($, on)

  await $.session.start(START)
  await $.agent.spawn(spawnOf('a'))
  await land('a')
  await time.advance(1000)

  // It outlived its timeout, and the call came back without an error.
  bash.answer = { result: { stdout: '', interrupted: false, backgroundTaskId: 'b1', timedOutAfterMs: 120_000 } }
  await $.tool.call(run('npm test'))
  expect(await text()).toContain('npm test ran, result unclear')

  // Another command's end says nothing about this one, and a killed one never tells.
  await $.prompt.submit(notice('b9', 'completed', 'completed (exit code 0)'))
  await $.prompt.submit(notice('b1', 'killed', 'was stopped'))
  expect(await text()).toContain('npm test ran, result unclear')
  await $.prompt.submit(notice('b1', 'failed', 'failed with exit code 1'))
  expect(await text()).toContain('npm test FAILED')

  // One the agent sent there itself, whose end comes in the middle of a turn.
  bash.answer = { result: { stdout: '', interrupted: false, backgroundTaskId: 'b2' } }
  await $.tool.call(run('pytest -q', { run_in_background: true }))
  expect(await text()).toContain('pytest ran, result unclear')
  await $.prompt.submit(notice('b2', 'completed', 'completed (exit code 0)'))
  expect(await text()).toContain('pytest passed')

  // The exit code of a pipe is no clearer for coming late.
  bash.answer = { result: { stdout: '', interrupted: false, backgroundTaskId: 'b3' } }
  await $.tool.call(run('jest | tail -3', { run_in_background: true }))
  await $.prompt.submit(notice('b3', 'completed', 'completed (exit code 0)'))
  expect(await text()).toContain('jest ran, result unclear')

  // A bee that hatched in the meantime outlives it, however it ends.
  bash.answer = { result: { stdout: '', interrupted: false, backgroundTaskId: 'b4' } }
  await $.tool.call(run('npm test', { run_in_background: true }))
  await $.agent.spawn(spawnOf('b'))
  await $.prompt.submit(notice('b4', 'completed', 'completed (exit code 0)'))
  expect(await text()).toContain('npm test ran, result unclear')
})

test('only the tests can fail the tests', async ($, on) => {
  const { bash, land, text, time } = engine($, on)

  await $.session.start(START)
  await $.agent.spawn(spawnOf('a'))
  await land('a')
  await time.advance(1000)

  // The person said no, or a rule did, so nothing ran.
  bash.answer = { result: 'Error: This command requires approval', text: 'This command requires approval', isError: true }
  await $.tool.call(run('npm test'))
  expect(await text()).toContain('no test run seen')
  bash.answer = { deny: 'not now' }
  await $.tool.call(run('npm test'))
  expect(await text()).toContain('no test run seen')

  bash.answer = FAIL
  await $.tool.call(run('npm test'))
  expect(await text()).toContain('npm test FAILED')

  // The person pressed Esc. The tests may have been fine.
  bash.answer = {
    result: 'Error: Exit code 137',
    text: 'Exit code 137\n[Request interrupted by user for tool use]\ntest 1 ok',
    isError: true,
  }
  await $.tool.call(run('npm test'))
  expect(await text()).toContain('npm test ran, result unclear')

  // What a bee runs is its own business: only the main agent sees it all.
  bash.answer = PASS
  await $.tool.call(run('npm test', { agentId: 'a' }))
  expect(await text()).toContain('npm test ran, result unclear')
})

test('a resumed agent is a bee in the air, not one that landed', async ($, on) => {
  const { band, bash, land, text, time } = engine($, on)
  bash.answer = PASS

  await $.session.start(START)
  await $.agent.spawn(spawnOf('a'))
  await land('a')
  await time.advance(100)
  await $.tool.call(run('npm test'))
  expect(await band()).toContain('npm test passed')

  // A second later a message sends it back to work, under the same id.
  await time.advance(1000)
  await $.agent.spawn(spawnOf('a'))
  await time.advance(5000)
  expect(await band()).toContain('SWARMING')
  expect(await band()).toContain('1 cooking')

  await land('a')
  expect(await text()).toContain('1 bee, 1 wave')
  expect(await text()).toContain('npm test ran, result unclear')
})

test('an agent that waits on a process it started is not home', async ($, on) => {
  const { band, bash, land, text, time } = engine($, on)
  bash.answer = PASS

  await $.session.start(START)
  await $.agent.spawn(spawnOf('a'))
  await time.advance(1000)
  // Its turn is over, and it is the last bee, but its own command still runs.
  await land('a', 'waiting')
  await time.advance(2000)
  expect(await band()).toContain('1 cooking')
  await $.tool.call(run('npm test'))
  expect(await text()).toContain('npm test ran, result unclear')

  // That command ends and wakes it, and then it is done.
  await time.advance(60_000)
  await $.agent.spawn(spawnOf('a'))
  await land('a')
  await time.advance(1000)
  await $.tool.call(run('npm test'))
  await time.advance(60_000)
  expect(await band()).toContain('1 landed, 1:03')
  expect(await band()).toContain('npm test passed')
})

test('a swarm can turn into a zerg on the way, and not back', async ($, on) => {
  const { land, text, time } = engine($, on)
  const title = async () => (await text())?.split('\n')[0]

  await $.session.start(START)
  // The Tab key wrote this one.
  await $.prompt.submit(
    typed('/swarm-and-zerg:swarm fix it', { command: { name: 'swarm-and-zerg:swarm', args: 'fix it' } }),
  )
  await $.agent.spawn(spawnOf('a'))
  expect(await title()).toBe('🐝 SWARM RECEIPT')

  // Asking after the bees is no order.
  const ask = { command: { name: 'swarm-and-zerg:where-are-the-bees', args: '' } }
  await $.prompt.submit(typed('/swarm-and-zerg:where-are-the-bees', ask))
  expect(await title()).toBe('🐝 SWARM RECEIPT')

  // Typed over a turn that is still running.
  await $.prompt.submit(typed('zerg it', { turnId: 'turn-1' }))
  expect(await title()).toBe('🐝 ZERG RECEIPT')

  // These two steer the zerg. They do not make it a swarm.
  await $.prompt.submit(typed('swarm it less', { turnId: 'turn-1' }))
  await $.prompt.submit(typed('stop the swarm'))
  expect(await title()).toBe('🐝 ZERG RECEIPT')
  expect(await text()).toContain('1 bee,')

  // The next job is what the person calls it.
  await land('a')
  await time.advance(1000)
  await $.prompt.submit(typed('swarm it'))
  await $.agent.spawn(spawnOf('b'))
  expect(await title()).toBe('🐝 SWARM RECEIPT')
})

const edit = (file: string, more: object = {}) =>
  ({ tool: 'Edit', file_path: `/shop/${file}`, old_string: 'a', new_string: 'b', ...more }) as never

const above = async ($: Engine) => {
  const sky = await $.ui.mount(SKY)
  await sky.resize({ in: 'sky', columns: 100, rows: 30 })

  return { sky, drawn: async () => JSON.stringify(await sky.drawn({ in: 'sky' })) }
}

test('two bees that edit one file bump into each other', async ($, on) => {
  const { band, bash, land, text, time } = engine($, on)
  bash.answer = PASS

  await $.session.start(START)
  await $.agent.spawn(spawnOf('a'))
  await $.agent.spawn(spawnOf('b'))
  const { sky, drawn } = await above($)
  await $.tool.call(run('cat cart.js', { agentId: 'b' }))
  await $.tool.call(edit('cart.js', { agentId: 'a' }))
  await sky.advance(2000)
  expect(await drawn()).toContain('edits cart.js')
  expect(await drawn()).toContain('runs cat')

  // To read a file is not to edit it, an edit that fails changes nothing, and
  // the main agent is not a bee.
  await $.tool.call({ tool: 'Read', file_path: '/shop/cart.js', agentId: 'b' } as never)
  bash.answer = { ...FAIL, text: 'File has not been read yet' }
  await $.tool.call(edit('cart.js', { agentId: 'b' }))
  bash.answer = PASS
  await $.tool.call(edit('cart.js'))
  expect(await band()).not.toContain('💥')

  // Both fly to one spot, where they touch, nose to nose.
  await $.tool.call(edit('cart.js', { agentId: 'b' }))
  const touches = []
  for (let beat = 0; beat < 15; beat += 1) {
    await sky.advance(100)
    const [one, other] = (await drawn())
      .split('"type":"Box"')
      .filter(box => box.split('"type":"Text"').length > 20)
      .map(box => /"top":(\d+),"left":(\d+)/.exec(box)!.slice(1).map(Number))
    touches.push(one![0] === other![0] && Math.abs(one![1]! - other![1]!) === BEE_COLUMNS)
  }
  expect(touches).toContain(true)
  expect(await drawn()).toContain('BONK! cart.js')
  expect(await band()).toContain('💥 2 bees in cart.js')
  await sky.advance(5000)
  expect(await drawn()).not.toContain('BONK!')
  await sky.unmount()

  // The band still says where to look once they are home. The receipt, which
  // may be pasted anywhere, does not name the file.
  await land('a')
  await land('b')
  await time.advance(1000)
  expect(await band()).toContain('💥 2 bees in cart.js')
  expect(await text()).toContain('1 file edited by more than one bee at once')
  expect(await text()).not.toContain('cart')
})

test('nobody comes back for tests that failed', async ($, on) => {
  const { bash, land, time } = engine($, on)

  await $.session.start(START)
  await $.agent.spawn(spawnOf('a'))
  const { sky, drawn } = await above($)
  await land('a')
  await sky.advance(3000)
  await time.advance(3000)

  bash.answer = FAIL
  await $.tool.call(run('npm test'))
  await sky.advance(1000)
  expect(await drawn()).not.toContain('▀')

  // Fixed, and now it is a party.
  bash.answer = PASS
  await $.tool.call(run('npm test'))
  await sky.advance(3000)
  expect(await drawn()).toContain('npm test passed ~~')
  await sky.unmount()
})

test('the elephant is not an agent', async ($, on) => {
  const { band, text } = engine($, on)

  await $.session.start(START)
  await $.prompt.submit(typed('Hallucinate three names for my cat'))
  const { sky, drawn } = await above($)
  await sky.advance(6000)
  expect(await drawn()).toContain('~~ not an agent')
  // So nothing that counts agents has heard of it.
  expect(await band()).toContain('nothing')
  expect(await text()).toContain('No bees yet')
  await sky.advance(20_000)
  expect(await drawn()).not.toContain('▀')

  // With the next thing the person asks, the layer is gone too. Only a person
  // can call it back, and not to a quiet hive.
  const hasSky = async () => (await sky.find({ key: 'sky' })) !== undefined
  await $.prompt.submit(typed('thanks'))
  expect(await hasSky()).toBe(false)
  await $.prompt.submit(typed('hallucinate', { origin: { kind: 'task-notification' } }))
  expect(await hasSky()).toBe(false)
  await $.prompt.submit(typed('hallucinate again'))
  expect(await hasSky()).toBe(true)
  await $.command.run({ command: 'hive', args: 'quiet' } as never)
  expect(await hasSky()).toBe(false)
  await sky.unmount()
})

test('the receipt has the cost of the job, and not of what came before or after', async ($, on) => {
  const { copied, land, session, text } = engine($, on)
  const answer = () =>
    $.turn.complete({ turnId: 't', answer: '', durationMs: 1, isAborted: false, reason: 'answer' } as never)

  await $.session.start(START)
  session.cost = 2
  await $.prompt.submit(typed('swarm it'))
  await $.agent.spawn(spawnOf('a'))
  session.cost = 2.1
  await answer()
  await land('a')
  session.cost = 2.42
  await answer()
  expect(await text()).toContain('about $0.42 at API prices')

  // Asked for something else, the main agent goes on spending. That is not on it.
  await $.prompt.submit(typed('thanks. now write a poem'))
  session.cost = 5
  await answer()
  expect(await text()).toContain('about $0.42 at API prices')

  await $.prompt.submit(typed('swarm it again'))
  await $.agent.spawn(spawnOf('b'))
  session.cost = 5.5
  // The figure is as new as the receipt, even in the middle of a turn.
  expect(await text()).toContain('about $0.50 at API prices')

  // And so is the one that is copied, which says where the bees came from.
  await land('b')
  session.cost = 5.75
  const ui: Mounted<'terminal', 'AbovePrompt'> = await $.ui.mount({
    ...BAND,
    surface: 'terminal',
  } as never)
  await ui.press({ key: 'copy' })
  await ui.unmount()
  expect(copied).toHaveLength(1)
  expect(copied[0]).toContain('🐝 SWARM RECEIPT\nwave 1  🟩\n')
  expect(copied[0]).toContain('about $0.75 at API prices')
  expect(copied[0]).toContain('npx skills add SupaOhm/swarm-and-zerg')
})
