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
  /** Milliseconds it spent at home between two flights, if it was resumed. */
  restedMs: number
  /** The last thing it did, in a few words, such as `edits cart.js`. */
  deed: string | null
  /** The files it has edited, to see when two bees meet in one. */
  files: string[]
}

/** A file that bees edited while they were out together, the latest bee last. */
export type Clash = { path: string; bees: string[] }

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
  clashes: Clash[]
  check: Check | null
  /**
   * What the session had cost when the person asked for this, and what it had
   * when the main agent last ended a turn: the engine's estimate, in US dollars.
   */
  cost: { from: number; to: number } | null
  now: number
  isShown: boolean
}

declare module 'claude-code' {
  interface PluginState {
    'swarm-and-zerg': {
      hive: Shaped<Hive>
      isQuiet: boolean
      /** How many pink elephants have gone by, or 0 once the last one is over. */
      elephant: number
    }
  }
}
