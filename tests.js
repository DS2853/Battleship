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

console.log("\n" + passed + " passed, " + failed + " failed");
process.exit(failed ? 1 : 0);
