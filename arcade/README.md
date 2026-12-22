# Bee Arcade

Six tiny canvas games on one page. The page, the art and the checks came first. Then six agents wrote the games in `games/`, one each, from a single prompt:

> zerg it. build the six games in the README

To see your own swarm do it, delete `games/*.js` and say the same. An empty machine says INSERT BEE.

```sh
python3 -m http.server   # then open http://localhost:8000
node check.mjs           # every game, headless
node check.mjs bee-line  # one game
```

## What a game is

One file, `games/<name>.js`: an ES module with no imports that never touches the DOM. It exports `title`, `hint` (the controls, a few words) and `create`.

```js
export const title = 'BEE LINE'
export const hint = 'arrow keys'
export function create({ width, height, random }) {
  return {
    update(dt, input) {},   // moves the game on by dt seconds
    draw(ctx, art) {},      // draws one whole frame, art.clear first
    autopilot() {},         // returns the input a good player would give now
    get score() {},         // a whole number, starts at 0
    get isOver() {},
  }
}
```

- `input` is `{ left, right, up, down, action }`, all booleans. The first four are held keys. `action` is true only in the frame its key goes down.
- `width` and `height` are the court in game pixels. The page uses 320 by 240, but a game must work from 240 by 180 up to 640 by 480.
- All chance comes from `random()`, which works like `Math.random`. The same seed and the same input give the same game. Nothing reads the clock.
- `dt` is usually 1/60 but can jump to 0.1 after a hiccup. Nothing may pass through anything at 0.1.
- `autopilot()` only looks. Calling it, or `draw`, any number of times never changes the game. It lasts 30 seconds and scores from each of the seeds 1 to 5, on the page's court, the smallest and the largest.
- With no input at all, a game ends by itself within 60 seconds. Once `isOver` is true, `update` changes nothing.
- The page shows the title, the hint and the score, so a game does not draw them.
- `art.js` has everything a game needs to look good. Draw with it, stay inside the court, and give each game its own dark tint.

`check.mjs` tests all of that. It cannot test the rules below.

## The six games

**`ghost-pong`** Pong, but every miss leaves a ghost. Your paddle is on the left, moved by up and down, and the house plays the right one. Each ball you return scores 1 and speeds the ball up a little. Each ball you miss costs one of three lives and leaves a ghost in the court, drawn with `art.ghost`, that floats and bounces for the rest of the game. A ghost that touches your paddle freezes it for half a second. The house never misses.

**`bee-line`** A line of bees on a grid, steered by the arrows, each bee following the one before it. Eating the flower scores 1, adds a bee to the end of the line and puts a new flower on a free cell. Draw every bee with `art.bee` and the flower with `art.flower`. It starts with three bees and gets faster as it grows. Hitting a wall or the line ends it. The line cannot turn straight back on itself.

**`honey-drop`** Honey falls from the top and a jar at the bottom, moved by left and right, catches it. A drop caught scores 1 and fills the jar a little. Among the drops fall bugs, drawn with `art.bug`. Three lives: a missed drop costs one, and so does a bug in the jar. It speeds up as the score grows.

**`swatter`** A bee that always flies on, and only `action` makes it flap up. Fly swatters come at it in pairs, one hanging from the top and one standing on the ground, with a gap between them that moves. Each pair passed scores 1. Touching a swatter, the ground or the top ends it.

**`bug-rush`** Rows of bugs march sideways, and step down and turn at each edge. A bee at the bottom moves left and right, and `action` fires a stinger straight up, at most three in the air. Each bug hit scores 1. The fewer bugs are left, the faster they march. When all are gone, a new rush starts a little lower and faster. It ends when a bug reaches the bee's row.

**`hive-stack`** A block of honeycomb slides from side to side over the stack, and `action` drops it. What hangs over the edge is cut off and falls away, and the next block is as wide as what was left. Each block that lands scores 1, and one that misses the stack ends the game. A drop within 3 pixels of perfect snaps into place and keeps its width. A block that has crossed four times drops by itself. The view climbs with the stack.
