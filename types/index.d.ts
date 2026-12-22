export type BeeState = 'cooking' | 'landed' | 'lost'

/** One real subagent of this session, as the engine reported it. */
export type Bee = {
  id: string
  task: string
  state: BeeState
  /** Bees that hatch while others cook share a wave. */
  wave: number
  startedAt: number
  endedAt: number | null
}

/** The last test command the main agent ran after the last bee hatched. */
export type Check = {
  name: string
  /** `unclear` when the exit code cannot say, as in `pytest | tail`. */
  verdict: 'passed' | 'failed' | 'unclear'
}

export type Hive = {
  mode: 'swarm' | 'zerg'
  bees: Bee[]
  check: Check | null
  now: number
  isShown: boolean
}

declare module 'claude-code' {
  interface PluginState {
    'swarm-and-zerg': { hive: Shaped<Hive>; isQuiet: boolean }
  }
}
