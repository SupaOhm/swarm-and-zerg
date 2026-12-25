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

/**
 * `unclear` when the exit code cannot say, as in `pytest | tail`, or when a bee
 * was still out after the tests began.
 */
export type Verdict = 'passed' | 'failed' | 'unclear'

/** The last test command the main agent ran. */
export type Check = {
  name: string
  verdict: Verdict
  /** Set while it runs on in the background: what either end will mean. */
  pending?: { task: string; pass: Verdict; fail: Verdict }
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
