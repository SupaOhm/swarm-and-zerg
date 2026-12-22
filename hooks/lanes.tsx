// Flight lanes, for wherever there is no open sky: one row a bee. They run
// where the surface draws, so a wing beat costs no round trip, and they hold
// still for anyone who asked for less motion.
import type { ClientModule, JsonValue } from 'claude-code'

import type { Hive } from '../types'
import type { Row } from './view'
import { lane } from './view'

const BEAT_MS = { swarm: 160, zerg: 80 } as const
const TASK = 30
const TIME = 8

export type LanesProps = { mode: Hive['mode']; rows: Row[] }

const Lanes: ClientModule<JsonValue, number> = (props, surface) => {
  const { Box, Text } = surface.elements
  const { mode, rows } = props as unknown as LanesProps

  if (surface.state === undefined) {
    let frame = 0
    surface.setState(0)
    surface.every(BEAT_MS[mode], () => {
      if (!surface.isMotionReduced) {
        frame += 1
        surface.setState(frame)
      }
    })
  }

  const frame = surface.isMotionReduced ? 0 : (surface.state ?? 0)
  const width = Math.max(8, Math.min(40, surface.columns - TASK - TIME))

  return (
    <Box flexDirection="column">
      {rows.map((row, i) => (
        <Box>
          <Box width={TASK} flexShrink={0}>
            <Text wrap="truncate-end" dimColor={row.state !== 'cooking'}>
              {row.task}
            </Text>
          </Box>
          <Box width={width} flexShrink={0}>
            <Text color="warning">
              {row.state === 'cooking'
                ? lane(frame, i, width)
                : row.state === 'landed'
                  ? '🍯'
                  : '💀'}
            </Text>
          </Box>
          <Box width={TIME} flexShrink={0} justifyContent="flex-end">
            <Text dimColor>{row.time}</Text>
          </Box>
        </Box>
      ))}
    </Box>
  )
}

export default Lanes
