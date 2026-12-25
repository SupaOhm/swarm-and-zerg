// The live hive: one bee above the prompt for every subagent the engine is
// really running, and a receipt when they are done.
import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import {
  EMPTY,
  checkOf,
  checked,
  deedOf,
  did,
  edited,
  ended,
  hatched,
  isBusy,
  isOpen,
  modeOf,
  receipt,
  settled,
  synced,
  targetOf,
  testRun,
} from './hive'
import type { LanesProps } from './lanes'
import { MOST_ROWS, skyOf, viewOf } from './view'

const hive = atom({ plugin: 'swarm-and-zerg', key: 'hive' } as const, EMPTY, {
  shape: 'hive-2',
})

const isQuiet = atom({ plugin: 'swarm-and-zerg', key: 'isQuiet' } as const, false)

const elephant = atom({ plugin: 'swarm-and-zerg', key: 'elephant' } as const, 0)

const LINK = 'npx skills add SupaOhm/swarm-and-zerg'

const ICONS = { cooking: '🐝', landed: '🍯', lost: '💀' } as const

// A person's own words, as against a notice that a background agent is done.
const PEOPLE = new Set(['composer', 'bridge', 'sdk', 'unclassified'])

/** Reads the engine's own agent list, and says whether to look again. */
async function look($: EngineInterface): Promise<boolean> {
  const seen = await $.agent.list()
  const now = await $.clock.now()

  return isOpen(await update($, hive, was => synced(was, seen, now)))
}

/** What the session has cost so far, or null where the engine does not say. */
async function spent($: EngineInterface): Promise<number | null> {
  try {
    return (await $.session.usage()).cost?.usd ?? null
  } catch {
    // The bees can fly without it.
    return null
  }
}

/** Brings the cost of the run on show up to date. */
async function tally($: EngineInterface) {
  if ((await read($, hive)).cost !== null) {
    const to = await spent($)

    if (to !== null) {
      await update($, hive, was => ({ ...was, cost: was.cost && { ...was.cost, to } }))
    }
  }
}

export const register: Register = on => {
  // Whether the timer has anything to look at, so an idle session costs nothing.
  let isAwake = false
  // The person has moved on, so the next bee starts a new receipt.
  let isOver = false
  // What the session had cost by then.
  let costBefore: number | null = null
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
    const value = await read($, hive)

    if (PEOPLE.has(e.origin.kind) && e.command?.name !== 'hive') {
      // Typed over a turn or over working bees, it is more of the same job.
      const isNewJob = e.turnId === undefined && !isBusy(value)
      const said = modeOf(e.text, e.command?.name)
      // Any job can grow into a zerg, but "swarm it less" only steers one.
      const mode = said !== null && (isNewJob || said === 'zerg') ? said : value.mode

      if (isNewJob) {
        isOver = true
        costBefore = await spent($)
      }

      if (mode !== value.mode || (isNewJob && value.isShown)) {
        await update($, hive, was => ({
          ...was,
          mode,
          isShown: isNewJob ? false : was.isShown,
        }))
      }

      // Say it, and something goes by that no engine event is behind.
      if (/\bhallucinate\b/i.test(e.text)) {
        await update($, elephant, was => was + 1)
      } else if (isNewJob && (await read($, elephant)) > 0) {
        await update($, elephant, () => 0)
      }
    }

    // A test run in the background ends here, long after its call came back.
    if (e.origin.kind === 'task-notification' && value.check?.pending) {
      await update($, hive, was => settled(was, e.text))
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
      const cost =
        costBefore === null ? null : { from: costBefore, to: costBefore }
      isOver = false
      await update($, hive, was =>
        hatched(isFirst ? { ...EMPTY, mode: was.mode, cost } : was, bee),
      )
      // Last, so that a look which began before this bee cannot undo it.
      isAwake = true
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
    } else if (!isOver) {
      await tally($)
    }

    return next(e)
  })

  // What each bee is doing, and whether two of them are in one file.
  on(
    'tool.call',
    {
      tool: ['Read', 'Edit', 'NotebookEdit', 'Write', 'Bash', 'WebFetch', 'WebSearch'],
    },
    async ($, e, next) => {
      const id = e.agentId

      if (id === undefined) {
        return next(e)
      }

      const deed = deedOf(e)

      if (deed !== null) {
        await update($, hive, was => did(was, id, deed))
      }

      const ran = await next(e)
      const path = targetOf(e)

      if (path !== null && ran.deny === undefined && ran.isError !== true) {
        await update($, hive, was => edited(was, id, path))
      }

      return ran
    },
  )

  on('tool.call', { tool: 'Bash' }, async ($, e, next) => {
    // Only the main agent sees the combined result, so only its check counts.
    const run = e.agentId === undefined ? testRun(e.command) : null

    if (run === null) {
      return next(e)
    }

    const at = await $.clock.now()
    const ran = await next(e)
    const check = ran.deny === undefined ? checkOf(run, ran) : null

    if (check !== null) {
      await update($, hive, was => checked(was, check, at))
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

    if (!isOver) {
      await tally($)
    }

    await update($, hive, was => ({ ...was, isShown: was.bees.length > 0 }))

    return { text: receipt(await read($, hive)), isTextDisplayOnly: true }
  })

  on('ui.render', { component: 'Underlay' }, async ($, e, next) => {
    hasLayer = true
    const value = await read($, hive)
    const visits = await read($, elephant)
    const isEmpty = !value.isShown && visits === 0

    if (isEmpty || (await read($, isQuiet)) || e.surface !== 'terminal') {
      return next(e)
    }

    const { Box, Client } = $.ui.resolve(e)

    return (
      <Box width={e.props.columns} height={e.props.rows}>
        <Client
          key="sky"
          module="./sky.tsx"
          width={e.props.columns}
          height={e.props.rows}
          props={skyOf(value, visits)}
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
          {[ICONS[row.state], row.task, row.deed, row.time].filter(Boolean).join(' ')}
        </Text>
      ))
    }

    return (
      <Box flexDirection="column" width={e.props.bodyColumns}>
        <Box columnGap={1} flexWrap="wrap">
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
          {view.clash !== null && <Text color="warning">{view.clash}</Text>}
          {view.check !== null && (
            <Text color={view.check.tone}>{view.check.text}</Text>
          )}
          {!view.isBusy && (
            <Button
              key="copy"
              label="Copy receipt"
              onPress={async () => {
                if (!isOver) {
                  await tally($)
                }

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
        {rows !== null && (
          <Box flexDirection="column" width={Math.min(e.props.bodyColumns, 88)}>
            {rows}
          </Box>
        )}
        {rows !== null && view.more > 0 && <Text dimColor>and {view.more} more</Text>}
      </Box>
    )
  })
}
