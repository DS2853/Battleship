// Battleship AI opponent: random hunt with a checkerboard parity, plus a
// target queue that probes around hits ("hunt/target" strategy).
(function (root) {
  "use strict";

  function key(r, c) {
    return r + "," + c;
  }

  function inBounds(size, r, c) {
    return r >= 0 && c >= 0 && r < size && c < size;
  }

  function createAI(size) {
    return { size: size || 10, tried: {}, queue: [] };
  }

  // Choose the next cell to fire at. Returns [r, c] or null if none left.
  function chooseMove(ai, rng) {
    rng = rng || Math.random;

    // 1) Work the target queue first (cells adjacent to unresolved hits).
    while (ai.queue.length) {
      var next = ai.queue.shift();
      if (!ai.tried[key(next[0], next[1])]) return next;
    }

    // 2) Hunt: prefer checkerboard cells (any ship must touch one), else any.
    var parity = [];
    var all = [];
    for (var r = 0; r < ai.size; r++) {
      for (var c = 0; c < ai.size; c++) {
        if (ai.tried[key(r, c)]) continue;
        all.push([r, c]);
        if ((r + c) % 2 === 0) parity.push([r, c]);
      }
    }
    var pool = parity.length ? parity : all;
    if (!pool.length) return null;
    return pool[Math.floor(rng() * pool.length)];
  }

  // Tell the AI what happened at (r,c) so it can plan follow-up shots.
  function register(ai, r, c, result, sunk) {
    ai.tried[key(r, c)] = true;
    if (result === "hit" && !sunk) {
      var nb = [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]];
      for (var i = 0; i < nb.length; i++) {
        var rr = nb[i][0];
        var cc = nb[i][1];
        if (inBounds(ai.size, rr, cc) && !ai.tried[key(rr, cc)]) {
          ai.queue.push([rr, cc]);
        }
      }
    }
    if (sunk) {
      // Ship down — abandon the current chase and go back to hunting.
      ai.queue = [];
    }
  }

  var api = { createAI: createAI, chooseMove: chooseMove, register: register };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    root.AI = api;
  }
})(typeof self !== "undefined" ? self : this);
