// Bees over the whole window, one for each subagent still at work. The layer
// lies under the interface: a bee only shows where a cell was blank, so it
// passes behind the text and never covers a word.
import type { ClientModule, JsonValue } from 'claude-code'

import type { Hive } from '../types'
import type { Job, Sky } from './flight'
import { banner, crewed, spotOf } from './flight'
import { BEE_COLUMNS, BEE_ROWS, bee } from './sprite'

const BEAT_MS = 100
const PACE = { swarm: 1, zerg: 1.6 } as const

export type SkyProps = { mode: Hive['mode']; jobs: Job[] }

const Bees: ClientModule<JsonValue, Sky> = (props, surface) => {
  const { Box, Text } = surface.elements
  const { jobs, mode } = props as unknown as SkyProps
  const { columns, rows } = surface
  const sky = crewed(surface.state ?? { frame: 0, flyers: [] }, jobs)

  if (surface.state === undefined) {
    surface.every(BEAT_MS, () => {
      const now = surface.state
      // An empty sky is not drawn again: a finished run costs nothing.
      if (now !== undefined && now.flyers.length > 0) {
        surface.setState({ ...now, frame: now.frame + 1 })
      }
    })
  }

  if (sky !== surface.state) {
    surface.setState(sky)
  }

  return (
    <Box width={columns} height={rows}>
      {sky.flyers.map(one => {
        const spot = spotOf(one, sky.frame, columns, rows, PACE[mode])

        if (spot === null || spot.y < 0) {
          return null
        }

        const text = banner(one.task)
        const tow = spot.isRight ? `${text} ~~` : `~~ ${text}`
        const left = spot.isRight
          ? spot.x - tow.length - 1
          : spot.x + BEE_COLUMNS + 1
        const isTowSeen =
          one.goneAt === null && left >= 0 && left + tow.length <= columns

        return (
          <Box>
            <Box
              position="absolute"
              top={spot.y}
              left={spot.x}
              flexDirection="column"
            >
              {bee(mode, sky.frame + one.seed, spot.isRight).map(runs => (
                <Text>
                  {runs.map(run => (
                    <Text color={run.color} backgroundColor={run.backgroundColor}>
                      {run.text}
                    </Text>
                  ))}
                </Text>
              ))}
            </Box>
            {isTowSeen && (
              <Box
                position="absolute"
                top={spot.y + Math.floor(BEE_ROWS / 2)}
                left={left}
              >
                <Text dimColor>{tow}</Text>
              </Box>
            )}
          </Box>
        )
      })}
    </Box>
  )
}

export default Bees
