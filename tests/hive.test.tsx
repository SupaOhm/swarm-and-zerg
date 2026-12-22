import { describe, expect, mock, test } from 'claude-code/testing'

import {
  EMPTY,
  clock,
  elapsed,
  ended,
  hatched,
  receipt,
  synced,
  testRun,
  verdict,
} from '../hooks/hive'
import type { Flyer, Sky } from '../hooks/flight'
import { BANNER, LEAVE, banner, crewed, spotOf } from '../hooks/flight'
import { BEE_COLUMNS, BEE_ROWS, bee } from '../hooks/sprite'
import { lane, viewOf } from '../hooks/view'
import type { Hive } from '../types'

const hatch = (hive: Hive, id: string, at: number) =>
  hatched(hive, { id, task: `task ${id}`, at })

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

  test('naming a runner is not running it', async () => {
    for (const command of [
      'cat pytest.ini',
      'pip install pytest',
      'grep -rn jest .',
      'git commit -m "run pytest"',
      "python3 - <<'EOF'\npytest\nEOF",
      'npm run build',
      'cat check.mjs',
      'git diff run-tests.sh',
      'node build.mjs',
    ]) {
      expect(testRun(command)).toBe(null)
    }
  })
})

describe('the receipt', () => {
  test('counts bees, waves, time and the check, and names no task', async () => {
    let hive: Hive = { ...hatch(hatch(EMPTY, 'a', 0), 'b', 1000), mode: 'zerg' }
    hive = ended(ended(hive, 'a', 'landed', 60_000), 'b', 'lost', 61_000)
    hive = ended(hatch(hive, 'c', 70_000), 'c', 'landed', 72_000)
    hive = { ...hive, check: { name: 'pytest', verdict: 'passed' } }

    expect(receipt(hive)).toBe(
      ['🐝 ZERG RECEIPT', 'wave 1  🟩🟥', 'wave 2  🟩', '3 bees, 2 waves, 1:12', 'pytest passed'].join('\n'),
    )
    expect(receipt(hive)).not.toContain('task')
  })

  test('says so when no tests ran, and a new bee voids an old check', async () => {
    const done = ended(hatch(EMPTY, 'a', 0), 'a', 'landed', 5000)
    expect(receipt(done)).toContain('no test run seen')

    const checked: Hive = { ...done, check: { name: 'jest', verdict: 'passed' } }
    expect(hatch(checked, 'b', 6000).check).toBe(null)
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
    seed,
    hatchedAt: 0,
    goneAt: null,
    ...more,
  })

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
    const jobs = [{ id: 'a', task: 't', seed: 0 }]
    const at = (sky: Sky, frame: number): Sky => ({ ...sky, frame })
    const out = crewed({ frame: 0, flyers: [] }, jobs)
    expect(crewed(out, jobs)).toBe(out)

    const leaving = crewed(at(out, 200), [])
    expect(leaving.flyers[0]?.goneAt).toBe(200)
    const [bee] = leaving.flyers
    expect(spotOf(bee!, 200 + LEAVE - 1, 100, 30)!.y).toBeLessThan(0)
    expect(spotOf(bee!, 200 + LEAVE, 100, 30)).toBe(null)

    const empty = crewed(at(leaving, 200 + LEAVE), [])
    expect(empty.flyers.length).toBe(0)
    expect(crewed(empty, jobs).flyers[0]?.goneAt).toBe(null)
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

  // Everyone is home, so the sky empties and is not drawn again.
  await sky.advance(3000)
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
