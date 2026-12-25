// Bees over the whole window, one for each subagent still at work. The layer
// lies under the interface: a bee only shows where a cell was blank, so it
// passes behind the text and never covers a word.
import type { ClientModule, JsonValue } from 'claude-code'

import type { Sky } from './flight'
import {
  EMPTY_SKY,
  NOT_AN_AGENT,
  banner,
  drift,
  flown,
  isMoving,
  lingering,
  updated,
  wedge,
} from './flight'
import type { Run } from './sprite'
import {
  BEE_COLUMNS,
  BEE_ROWS,
  ELEPHANT_COLUMNS,
  bee,
  cropped,
  elephant,
} from './sprite'
import type { SkyProps } from './view'

const BEAT_MS = 100
const PACE = { swarm: 1, zerg: 1.6 } as const

const Bees: ClientModule<JsonValue, Sky> = (props, surface) => {
  const { Box, Text } = surface.elements
  const { mode, jobs, lost, ...shows } = props as unknown as SkyProps
  const { columns, rows } = surface
  const sky = updated(surface.state ?? EMPTY_SKY, jobs, lost, shows)
  const { frame } = sky

  if (surface.state === undefined) {
    surface.every(BEAT_MS, () => {
      const now = surface.state
      // An empty sky is not drawn again: a finished run costs nothing.
      if (now !== undefined && isMoving(now, surface.columns)) {
        surface.setState({ ...now, frame: now.frame + 1 })
      }
    })
  }

  if (sky !== surface.state) {
    surface.setState(sky)
  }

  const picture = (
    art: Run[][],
    at: { x: number; y: number },
    style: { bold?: boolean; dimColor?: boolean } = {},
  ) => {
    const seen = cropped(art, at, columns, rows)

    return (
      seen.art.length > 0 && (
        <Box position="absolute" top={seen.y} left={seen.x} flexDirection="column">
          {seen.art.map(runs => (
            <Text {...style}>
              {runs.map(run => (
                <Text color={run.color} backgroundColor={run.backgroundColor}>
                  {run.text}
                </Text>
              ))}
            </Text>
          ))}
        </Box>
      )
    )
  }

  const { spots, word } = flown(sky, columns, rows, PACE[mode])
  const bang = `BONK! ${banner(sky.bonk?.file ?? '')}`
  const { cheer, elephant: visitor } = lingering(sky, columns)
  const formation =
    cheer === null ? [] : wedge(cheer.bees, frame - cheer.at, columns, rows)
  const lead = formation[0]
  const tow = `${cheer?.text} ~~`
  const guest = visitor === null ? null : drift(frame - visitor.at, columns, rows)

  return (
    <Box width={columns} height={rows}>
      {sky.flyers.map(one => {
        const spot = spots.get(one.id)

        if (!spot) {
          return null
        }

        const task = banner(one.task)
        const deed = banner(one.deed ?? '')
        // Its job, and under that what it is doing.
        const lines = spot.isRight
          ? [`${task} ~~`, `${deed}   `]
          : [`~~ ${task}`, `   ${deed}`]

        return (
          <Box>
            {picture(bee(mode, frame + one.seed, spot.isRight, one.isLost), spot)}
            {one.goneAt === null &&
              lines.map((line, i) =>
                picture(
                  [[{ text: line }]],
                  {
                    x: spot.isRight ? spot.x - line.length - 1 : spot.x + BEE_COLUMNS + 1,
                    y: spot.y + Math.floor(BEE_ROWS / 2) + i,
                  },
                  { dimColor: true },
                ),
              )}
          </Box>
        )
      })}
      {word !== null &&
        picture(
          [[{ text: bang, color: 'warning' }]],
          { x: word.x - Math.floor(bang.length / 2), y: word.y },
          { bold: true },
        )}
      {formation.map((spot, i) => picture(bee(mode, frame + i, true), spot))}
      {lead !== undefined &&
        picture(
          [[{ text: tow, color: 'success' }]],
          { x: lead.x - tow.length - 1, y: lead.y + Math.floor(BEE_ROWS / 2) },
          { bold: true },
        )}
      {guest !== null && picture(elephant(Math.floor(frame / 4)), guest)}
      {guest !== null &&
        picture(
          [[{ text: NOT_AN_AGENT }]],
          { x: guest.x + ELEPHANT_COLUMNS, y: guest.y + 4 },
          { dimColor: true },
        )}
    </Box>
  )
}

export default Bees
