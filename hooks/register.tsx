// The live hive: one bee above the prompt for every subagent the engine is
// really running, and a receipt when they are done.
import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Hive } from '../types'
import {
  EMPTY,
  ended,
  hatched,
  isBusy,
  isCooking,
  receipt,
  synced,
  testRun,
  verdict,
} from './hive'
import type { LanesProps } from './lanes'
import type { SkyProps } from './sky'
import { MOST_ROWS, viewOf } from './view'

const hive = atom({ plugin: 'swarm-and-zerg', key: 'hive' } as const, EMPTY, {
  shape: 'hive-1',
})

const isQuiet = atom({ plugin: 'swarm-and-zerg', key: 'isQuiet' } as const, false)

/** The sky never holds more than this many; the band counts them all. */
const MOST_FLYING = 12

const LINK = 'npx skills add SupaOhm/swarm-and-zerg'

const ICONS = { cooking: '🐝', landed: '🍯', lost: '💀' } as const

// A person's own words, as against a notice that a background agent is done.
const PEOPLE = new Set(['composer', 'bridge', 'sdk', 'unclassified'])

const modeOf = (text: string): Hive['mode'] | null =>
  /\bzerg|times ten/i.test(text) ? 'zerg' : /\bswarm/i.test(text) ? 'swarm' : null

/** Reads the engine's own agent list, and says whether any bee still cooks. */
async function look($: EngineInterface): Promise<boolean> {
  const seen = await $.agent.list()
  const now = await $.clock.now()

  return isBusy(await update($, hive, was => synced(was, seen, now)))
}

export const register: Register = on => {
  // Whether the timer has anything to look at, so an idle session costs nothing.
  let isAwake = false
  // The person has moved on, so the next bee starts a new receipt.
  let isOver = false
  // Older versions, the main screen and reduced motion have no layer to fly in.
  let hasLayer = false

  on('session.start', async ($, e, next) => {
    const started = await next(e)
    await $.command.register({
      name: 'hive',
      description: 'Show the last swarm\'s receipt. "quiet" keeps the bees in the band.',
    })
    const isKept = (await $.store.get('isQuiet')) === true
    await update($, isQuiet, () => isKept)
    // A reload in the middle of a run picks its bees up again.
    isAwake = isBusy(await read($, hive))
    $.clock.every(1000, async () => {
      if (isAwake) {
        isAwake = await look($)
      }
    })

    return started
  })

  on('prompt.submit', async ($, e, next) => {
    const isNewTurn = PEOPLE.has(e.origin.kind) && e.turnId === undefined

    if (isNewTurn && e.command?.name !== 'hive') {
      const mode = modeOf(e.text)
      const value = await read($, hive)

      if (!isBusy(value)) {
        isOver = true
      }

      if (mode !== null || (isOver && value.isShown)) {
        await update($, hive, was => ({
          ...was,
          mode: mode ?? was.mode,
          isShown: isOver ? false : was.isShown,
        }))
      }
    }

    return next(e)
  })

  on('agent.spawn', async ($, e, next) => {
    const spawn = await next(e)

    if (spawn.deny === undefined && spawn.agentId !== undefined) {
      const bee = {
        id: spawn.agentId,
        task: e.description,
        at: await $.clock.now(),
      }
      const isFirst = isOver
      isOver = false
      isAwake = true
      await update($, hive, was =>
        hatched(isFirst ? { ...EMPTY, mode: was.mode } : was, bee),
      )
    }

    return spawn
  })

  on('turn.complete', async ($, e, next) => {
    const id = e.agentId

    if (id !== undefined) {
      const now = await $.clock.now()
      await update($, hive, was =>
        ended(was, id, e.reason === 'answer' ? 'landed' : 'lost', now),
      )
    }

    return next(e)
  })

  on('tool.call', { tool: 'Bash' }, async ($, e, next) => {
    const ran = await next(e)
    // Only the main agent sees the combined result, so only its check counts.
    const run =
      e.agentId === undefined && e.run_in_background !== true
        ? testRun(e.command)
        : null

    if (run !== null && ran.deny === undefined) {
      const check = {
        name: run.name,
        verdict: verdict(run, ran.isError === true),
      }
      await update($, hive, was =>
        was.bees.length > 0 ? { ...was, check } : was,
      )
    }

    return ran
  })

  on('command.run', { command: 'hive' }, async ($, e) => {
    const word = e.args.trim().toLowerCase()

    if (word === 'quiet' || word === 'loud') {
      await update($, isQuiet, () => word === 'quiet')
      await $.store.set('isQuiet', word === 'quiet')

      return {
        text:
          word === 'quiet'
            ? 'The bees stay in the band. /hive loud lets them out again.'
            : 'The bees are loose.',
        isTextDisplayOnly: true,
      }
    }

    await update($, hive, was => ({ ...was, isShown: was.bees.length > 0 }))

    return { text: receipt(await read($, hive)), isTextDisplayOnly: true }
  })

  on('ui.render', { component: 'Underlay' }, async ($, e, next) => {
    hasLayer = true
    const value = await read($, hive)
    const isStill = !value.isShown || (await read($, isQuiet))

    if (isStill || e.surface !== 'terminal') {
      return next(e)
    }

    const { Box, Client } = $.ui.resolve(e)
    const sky: SkyProps = {
      mode: value.mode,
      jobs: value.bees
        .map((bee, seed) => ({ ...bee, seed }))
        .filter(isCooking)
        .slice(0, MOST_FLYING)
        .map(({ id, task, seed }) => ({ id, task, seed })),
    }

    return (
      <Box width={e.props.columns} height={e.props.rows}>
        <Client
          key="sky"
          module="./sky.tsx"
          width={e.props.columns}
          height={e.props.rows}
          props={sky}
        />
      </Box>
    )
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const value = await read($, hive)

    if (!value.isShown || value.bees.length === 0 || e.props.hasSurvey) {
      return next(e)
    }

    const { Box, Button, Text } = $.ui.resolve(e)
    const view = viewOf(value, Math.min(MOST_ROWS, e.props.maxRows - 2))
    const width = Math.min(e.props.bodyColumns, 88)
    const lanes: LanesProps = { mode: value.mode, rows: view.rows }
    // Where bees fly over the whole window, one line says the rest.
    const hasSky =
      hasLayer && e.viewport?.isFullscreen === true && !(await read($, isQuiet))
    let rows

    if (view.rows.length === 0 || (e.surface === 'terminal' && hasSky)) {
      rows = null
    } else if (e.surface === 'terminal' || e.surface === 'desktop') {
      const { Client } = $.ui.resolve(e)
      rows = <Client key="lanes" module="./lanes.tsx" props={lanes} />
    } else {
      rows = view.rows.map(row => (
        <Text dimColor={row.state !== 'cooking'}>
          {ICONS[row.state]} {row.task} {row.time}
        </Text>
      ))
    }

    return (
      <Box flexDirection="column" width={width}>
        <Box gap={1} flexWrap="wrap">
          <Text color={value.mode === 'zerg' ? '#b06bff' : 'warning'} bold>
            {view.isBusy ? '🐝' : '🍯'} {view.title}
          </Text>
          {view.waves.map((tones, i) => (
            <Box>
              {view.waves.length > 1 && <Text dimColor>wave {i + 1} </Text>}
              {tones.map(tone => (
                <Text color={tone}>■</Text>
              ))}
            </Box>
          ))}
          <Text dimColor>{view.facts}</Text>
          {view.check !== null && (
            <Text color={view.check.tone}>{view.check.text}</Text>
          )}
          {!view.isBusy && (
            <Button
              key="copy"
              label="Copy receipt"
              onPress={async () => {
                const text = `${receipt(await read($, hive))}\n${LINK}`
                const { isCopied } = await $.ui.copy({
                  text,
                  surface: e.surface,
                })
                $.ui.toast(
                  isCopied
                    ? 'Receipt copied'
                    : 'No clipboard here. /hive shows the receipt.',
                )
              }}
            />
          )}
          {!view.isBusy && (
            <Button
              key="hide"
              label="Hide"
              onPress={async () => {
                await update($, hive, was => ({ ...was, isShown: false }))
              }}
            />
          )}
        </Box>
        {rows}
        {rows !== null && view.more > 0 && <Text dimColor>and {view.more} more</Text>}
      </Box>
    )
  })
}
