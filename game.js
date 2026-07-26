// Pure Battleship game logic. Works in the browser and in Node (for tests).
(function (root) {
  "use strict";

  var SIZE = 10;

  var SHIPS = [
    { name: "Carrier", size: 5 },
    { name: "Battleship", size: 4 },
    { name: "Cruiser", size: 3 },
    { name: "Submarine", size: 3 },
    { name: "Destroyer", size: 2 },
  ];

  function createBoard(size) {
    size = size || SIZE;
    var grid = [];
    var shots = [];
    for (var r = 0; r < size; r++) {
      grid.push(new Array(size).fill(null));
      shots.push(new Array(size).fill(null)); // null | 'hit' | 'miss'
    }
    return { size: size, ships: [], grid: grid, shots: shots };
  }

  function inBounds(size, r, c) {
    return r >= 0 && c >= 0 && r < size && c < size;
  }

  // Can a ship of `len` be placed at (r,c) going right (horizontal) or down?
  function canPlace(board, r, c, len, horizontal) {
    for (var i = 0; i < len; i++) {
      var rr = horizontal ? r : r + i;
      var cc = horizontal ? c + i : c;
      if (!inBounds(board.size, rr, cc)) return false;
      if (board.grid[rr][cc] !== null) return false;
    }
    return true;
  }

  function placeShip(board, name, size, r, c, horizontal) {
    if (!canPlace(board, r, c, size, horizontal)) return false;
    var idx = board.ships.length;
    var cells = [];
    for (var i = 0; i < size; i++) {
      var rr = horizontal ? r : r + i;
      var cc = horizontal ? c + i : c;
      board.grid[rr][cc] = idx;
      cells.push([rr, cc]);
    }
    board.ships.push({ name: name, size: size, cells: cells, hits: 0, sunk: false });
    return true;
  }

  function clearShips(board) {
    board.ships = [];
    for (var r = 0; r < board.size; r++) {
      for (var c = 0; c < board.size; c++) board.grid[r][c] = null;
    }
    return board;
  }

  function randomizeBoard(board, rng) {
    rng = rng || Math.random;
    clearShips(board);
    for (var s = 0; s < SHIPS.length; s++) {
      var placed = false;
      var tries = 0;
      while (!placed && tries < 2000) {
        tries++;
        var horizontal = rng() < 0.5;
        var r = Math.floor(rng() * board.size);
        var c = Math.floor(rng() * board.size);
        placed = placeShip(board, SHIPS[s].name, SHIPS[s].size, r, c, horizontal);
      }
      if (!placed) {
        // Extremely unlikely; restart from scratch.
        return randomizeBoard(board, rng);
      }
    }
    return board;
  }

  // Fire at (r,c). Returns { result, sunk, win }.
  //   result: 'hit' | 'miss' | 'repeat'
  //   sunk: ship name or null
  //   win: true if every ship on the board is sunk
  function fireAt(board, r, c) {
    if (!inBounds(board.size, r, c)) return { result: "repeat", sunk: null, win: false };
    if (board.shots[r][c] !== null) return { result: "repeat", sunk: null, win: false };
    var idx = board.grid[r][c];
    if (idx === null) {
      board.shots[r][c] = "miss";
      return { result: "miss", sunk: null, win: false };
    }
    board.shots[r][c] = "hit";
    var ship = board.ships[idx];
    ship.hits++;
    var sunk = null;
    if (ship.hits >= ship.size) {
      ship.sunk = true;
      sunk = ship.name;
    }
    return { result: "hit", sunk: sunk, win: allSunk(board) };
  }

  function allSunk(board) {
    if (board.ships.length === 0) return false;
    return board.ships.every(function (s) {
      return s.sunk;
    });
  }

  var api = {
    SIZE: SIZE,
    SHIPS: SHIPS,
    createBoard: createBoard,
    inBounds: inBounds,
    canPlace: canPlace,
    placeShip: placeShip,
    clearShips: clearShips,
    randomizeBoard: randomizeBoard,
    fireAt: fireAt,
    allSunk: allSunk,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    root.Game = api;
  }
})(typeof self !== "undefined" ? self : this);
