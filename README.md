# Battleship — single-player vs the computer

A standalone browser game. No build step, no dependencies, no server code —
just open it (via a tiny static server) and play against an AI opponent.

## Files
- `index.html` — markup
- `styles.css` — styling
- `game.js` — pure game logic (board, ships, placement, firing, win detection)
- `ai.js` — the computer opponent (random hunt + "hunt/target" once it lands a hit)
- `app.js` — UI wiring (rendering, input, turn loop, sound)
- `tests.js` — logic unit tests (run with Node)

## Run it
Because it's loaded over `file://` safely, you can also just double-click
`index.html`. If your browser is strict, serve it:

```bash
cd battleship
python3 -m http.server 8099
# open http://localhost:8099/index.html
```

## How to play
1. **Place your fleet** (Carrier 5, Battleship 4, Cruiser 3, Submarine 3, Destroyer 2):
   - Click a ship chip to select it, click a board cell to drop it.
   - **Rotate** button (or press <kbd>R</kbd>) toggles horizontal/vertical.
   - **Randomize** places everything for you; **Clear** starts over.
2. **Start Battle** (enabled once all 5 ships are placed).
3. **Fire** by clicking cells on *Enemy Waters*. ✕ = hit, • = miss; a sunk ship
   turns dark red and its chip is struck through. The computer fires back each turn.
4. Sink the whole enemy fleet to win. **New Game** / **Play Again** resets.

Toggle sound with the 🔊 button (uses WebAudio beeps — no audio files).

## Reproducible games (optional)
Add `?seed=<number>` to the URL (e.g. `index.html?seed=7`) to make the enemy
fleet layout deterministic — handy for demos, sharing a specific game, or testing.
Without a seed, the enemy fleet is placed randomly each game.

## AI strategy
- **Hunt:** fires on a checkerboard pattern (every ship must overlap one such cell),
  which finds ships faster than firing blindly.
- **Target:** after a hit, it queues the four adjacent cells and works them until
  the ship is sunk, then goes back to hunting.

## Tests & lint
The game has no runtime dependencies; the only dev dependency is ESLint for
linting. Install it once with `npm install`, then:
```bash
npm test      # runs tests.js (node tests.js)
npm run lint  # runs eslint .
```
`node tests.js` works with zero install. Tests cover placement/overlap/bounds
rules, firing (hit/miss/repeat, out-of-bounds, post-win), sinking and win
detection, `clearShips`, deterministic seeded layouts, that Randomize always
places all 5 ships without overlap, and the AI (checkerboard hunt, target-queue
around hits, queue-clear on sink, board exhaustion, and finishing a game without
repeating a cell).
