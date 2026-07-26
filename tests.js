// Minimal test runner (no deps): node tests.js
var Game = require("./game.js");
var AI = require("./ai.js");

var passed = 0;
var failed = 0;

function ok(cond, msg) {
  if (cond) {
    passed++;
  } else {
    failed++;
    console.error("FAIL: " + msg);
  }
}

function eq(a, b, msg) {
  ok(a === b, msg + " (got " + JSON.stringify(a) + ", want " + JSON.stringify(b) + ")");
}

// Deterministic RNG for reproducible tests.
function seeded(seed) {
  var s = seed >>> 0;
  return function () {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// --- placement ---
(function () {
  var b = Game.createBoard();
  eq(b.size, 10, "board size default 10");
  ok(Game.canPlace(b, 0, 0, 5, true), "can place at origin horizontal");
  ok(!Game.canPlace(b, 0, 7, 5, true), "cannot place off right edge");
  ok(!Game.canPlace(b, 7, 0, 5, false), "cannot place off bottom edge");

  ok(Game.placeShip(b, "Carrier", 5, 0, 0, true), "place carrier");
  eq(b.ships.length, 1, "one ship placed");
  ok(!Game.placeShip(b, "Destroyer", 2, 0, 0, true), "cannot overlap existing ship");
  ok(Game.placeShip(b, "Destroyer", 2, 1, 0, true), "place non-overlapping ship");
  eq(b.ships.length, 2, "two ships placed");
})();

// --- firing / sinking / winning ---
(function () {
  var b = Game.createBoard();
  Game.placeShip(b, "Destroyer", 2, 0, 0, true); // cells (0,0),(0,1)

  var miss = Game.fireAt(b, 5, 5);
  eq(miss.result, "miss", "empty water is a miss");
  eq(b.shots[5][5], "miss", "miss recorded");

  var rep = Game.fireAt(b, 5, 5);
  eq(rep.result, "repeat", "same cell twice is a repeat");

  var h1 = Game.fireAt(b, 0, 0);
  eq(h1.result, "hit", "hit ship cell");
  eq(h1.sunk, null, "not sunk after one hit");
  eq(h1.win, false, "not won yet");

  var h2 = Game.fireAt(b, 0, 1);
  eq(h2.result, "hit", "second hit");
  eq(h2.sunk, "Destroyer", "ship sunk after all cells hit");
  eq(h2.win, true, "won when all ships sunk");
  ok(Game.allSunk(b), "allSunk true");
})();

// --- randomize places all 5 ships without overlap ---
(function () {
  var rng = seeded(42);
  for (var t = 0; t < 200; t++) {
    var b = Game.createBoard();
    Game.randomizeBoard(b, rng);
    eq(b.ships.length, 5, "randomize places 5 ships (iter " + t + ")");
    var occupied = 0;
    for (var r = 0; r < b.size; r++)
      for (var c = 0; c < b.size; c++) if (b.grid[r][c] !== null) occupied++;
    eq(occupied, 5 + 4 + 3 + 3 + 2, "correct total occupied cells (iter " + t + ")");
  }
})();

// --- AI eventually sinks the whole board, never repeats a cell ---
(function () {
  var rng = seeded(7);
  var b = Game.createBoard();
  Game.randomizeBoard(b, rng);
  var ai = AI.createAI(b.size);
  var shots = 0;
  var seen = {};
  while (!Game.allSunk(b) && shots < 200) {
    var mv = AI.chooseMove(ai, rng);
    ok(mv !== null, "AI has a move");
    var k = mv[0] + "," + mv[1];
    ok(!seen[k], "AI never repeats a cell");
    seen[k] = true;
    var res = Game.fireAt(b, mv[0], mv[1]);
    ok(res.result !== "repeat", "AI never fires a repeat");
    AI.register(ai, mv[0], mv[1], res.result, res.sunk);
    shots++;
  }
  ok(Game.allSunk(b), "AI sinks all ships");
  ok(shots <= 100, "AI wins within 100 shots (took " + shots + ")");
})();

// --- edge cases: bounds & placement boundaries ---
(function () {
  var b = Game.createBoard();
  ok(Game.canPlace(b, 0, 5, 5, true), "carrier fits exactly at right edge (col 5)");
  ok(!Game.canPlace(b, 0, 6, 5, true), "carrier one past right edge rejected");
  ok(Game.canPlace(b, 5, 0, 5, false), "carrier fits exactly at bottom edge (row 5)");
  ok(!Game.canPlace(b, 6, 0, 5, false), "carrier one past bottom edge rejected");
  ok(!Game.canPlace(b, -1, 0, 2, true), "negative row rejected");
  ok(!Game.canPlace(b, 0, -1, 2, false), "negative col rejected");

  // failed placement must not mutate the board
  ok(!Game.placeShip(b, "Carrier", 5, 0, 6, true), "off-board placeShip returns false");
  eq(b.ships.length, 0, "off-board placement leaves no ship");
  var occupied = 0;
  for (var r = 0; r < b.size; r++)
    for (var c = 0; c < b.size; c++) if (b.grid[r][c] !== null) occupied++;
  eq(occupied, 0, "off-board placement leaves grid empty");
})();

// --- edge cases: fireAt out of bounds & post-win ---
(function () {
  var b = Game.createBoard();
  Game.placeShip(b, "Destroyer", 2, 0, 0, true);
  eq(Game.fireAt(b, -1, 0).result, "repeat", "fire negative row is a no-op repeat");
  eq(Game.fireAt(b, 0, 10).result, "repeat", "fire past right edge is a no-op repeat");
  eq(Game.fireAt(b, 99, 99).result, "repeat", "fire far out of bounds is a no-op repeat");

  Game.fireAt(b, 0, 0);
  var winShot = Game.fireAt(b, 0, 1);
  eq(winShot.win, true, "win recorded");
  // firing again after the game is over just repeats, never a new hit/miss
  eq(Game.fireAt(b, 0, 0).result, "repeat", "cell already hit repeats after win");
  eq(Game.fireAt(b, 5, 5).result, "miss", "untouched water still resolves after win");
})();

// --- edge cases: clearShips & empty-board allSunk ---
(function () {
  var b = Game.createBoard();
  eq(Game.allSunk(b), false, "empty board is not 'all sunk'");
  Game.placeShip(b, "Destroyer", 2, 2, 2, true);
  Game.placeShip(b, "Cruiser", 3, 4, 4, true);
  Game.clearShips(b);
  eq(b.ships.length, 0, "clearShips removes all ships");
  var occupied = 0;
  for (var r = 0; r < b.size; r++)
    for (var c = 0; c < b.size; c++) if (b.grid[r][c] !== null) occupied++;
  eq(occupied, 0, "clearShips empties the grid");
})();

// --- edge cases: randomize is deterministic for a given seed ---
(function () {
  function layout(seed) {
    var b = Game.createBoard();
    Game.randomizeBoard(b, seeded(seed));
    return JSON.stringify(b.grid);
  }
  eq(layout(123), layout(123), "same seed -> identical enemy layout");
  ok(layout(123) !== layout(124), "different seeds -> different layouts");
})();

// --- edge cases: AI target queue behavior ---
(function () {
  var ai = AI.createAI(10);
  // A hit (not sunk) should queue the 4 orthogonal neighbors and fire them next.
  AI.register(ai, 5, 5, "hit", null);
  eq(ai.queue.length, 4, "hit queues 4 neighbors");
  var picks = {};
  for (var i = 0; i < 4; i++) {
    var mv = AI.chooseMove(ai);
    ok(mv !== null, "queued move available");
    picks[mv[0] + "," + mv[1]] = true;
    AI.register(ai, mv[0], mv[1], "miss", null);
  }
  ok(picks["4,5"] && picks["6,5"] && picks["5,4"] && picks["5,6"], "queue drains the 4 neighbors first");

  // Sinking clears the chase queue.
  var ai2 = AI.createAI(10);
  AI.register(ai2, 3, 3, "hit", null);
  ok(ai2.queue.length > 0, "chase queue populated");
  AI.register(ai2, 3, 4, "hit", "Destroyer");
  eq(ai2.queue.length, 0, "sinking a ship clears the chase queue");
})();

// --- edge cases: hunt uses checkerboard parity, and exhaustion returns null ---
(function () {
  var ai = AI.createAI(10);
  var mv = AI.chooseMove(ai, seeded(9));
  eq((mv[0] + mv[1]) % 2, 0, "first hunt move is on the checkerboard parity");

  // Exhaust the whole board; chooseMove must return null with nothing left.
  var full = AI.createAI(10);
  for (var r = 0; r < 10; r++)
    for (var c = 0; c < 10; c++) AI.register(full, r, c, "miss", null);
  eq(AI.chooseMove(full), null, "AI returns null when board is exhausted");
})();

console.log("\n" + passed + " passed, " + failed + " failed");
process.exit(failed ? 1 : 0);
