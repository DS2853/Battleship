// UI wiring for single-player Battleship (you vs the computer).
(function () {
  "use strict";

  var SIZE = Game.SIZE;

  var state = {
    phase: "setup", // 'setup' | 'battle' | 'over'
    player: Game.createBoard(SIZE),
    enemy: Game.createBoard(SIZE),
    ai: AI.createAI(SIZE),
    horizontal: true,
    selectedShip: 0, // index into Game.SHIPS
    placed: [], // booleans per ship index
    busy: false, // true while AI is taking its turn
    sound: true,
  };

  var el = {
    status: document.getElementById("status"),
    setup: document.getElementById("setup"),
    battle: document.getElementById("battle"),
    shipTray: document.getElementById("shipTray"),
    setupBoard: document.getElementById("setupBoard"),
    enemyBoard: document.getElementById("enemyBoard"),
    playerBoard: document.getElementById("playerBoard"),
    enemyFleet: document.getElementById("enemyFleet"),
    playerFleet: document.getElementById("playerFleet"),
    rotateBtn: document.getElementById("rotateBtn"),
    randomizeBtn: document.getElementById("randomizeBtn"),
    clearBtn: document.getElementById("clearBtn"),
    startBtn: document.getElementById("startBtn"),
    newGame: document.getElementById("newGame"),
    soundToggle: document.getElementById("soundToggle"),
    overlay: document.getElementById("overlay"),
    overlayTitle: document.getElementById("overlayTitle"),
    overlaySub: document.getElementById("overlaySub"),
    overlayBtn: document.getElementById("overlayBtn"),
  };

  // ---------- sound (WebAudio beeps, no assets) ----------
  var audioCtx = null;
  function beep(freq, dur, type) {
    if (!state.sound) return;
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      var o = audioCtx.createOscillator();
      var g = audioCtx.createGain();
      o.type = type || "sine";
      o.frequency.value = freq;
      o.connect(g);
      g.connect(audioCtx.destination);
      g.gain.setValueAtTime(0.12, audioCtx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur);
      o.start();
      o.stop(audioCtx.currentTime + dur);
    } catch (e) {
      /* ignore audio errors */
    }
  }
  var sfx = {
    hit: function () { beep(180, 0.18, "square"); },
    miss: function () { beep(320, 0.1, "sine"); },
    sunk: function () { beep(90, 0.35, "sawtooth"); },
    win: function () { beep(660, 0.5, "triangle"); },
    lose: function () { beep(110, 0.5, "sawtooth"); },
  };

  // ---------- helpers ----------
  function setStatus(msg, kind) {
    el.status.textContent = msg;
    el.status.className = "status" + (kind ? " " + kind : "");
  }

  function buildGrid(container, onClick) {
    container.innerHTML = "";
    for (var r = 0; r < SIZE; r++) {
      for (var c = 0; c < SIZE; c++) {
        var cell = document.createElement("div");
        cell.className = "cell";
        cell.dataset.r = r;
        cell.dataset.c = c;
        if (onClick) cell.addEventListener("click", onClick);
        container.appendChild(cell);
      }
    }
  }

  function cellAt(container, r, c) {
    return container.children[r * SIZE + c];
  }

  // ---------- SETUP ----------
  function renderShipTray() {
    el.shipTray.innerHTML = "";
    Game.SHIPS.forEach(function (ship, i) {
      var chip = document.createElement("div");
      chip.className = "ship-chip";
      if (state.placed[i]) chip.classList.add("placed");
      else if (i === state.selectedShip) chip.classList.add("active");

      var pips = "";
      for (var p = 0; p < ship.size; p++) pips += '<span class="pip"></span>';
      chip.innerHTML =
        "<span>" + ship.name + "</span><span class='pips'>" + pips + "</span>";

      if (!state.placed[i]) {
        chip.addEventListener("click", function () {
          state.selectedShip = i;
          renderShipTray();
        });
      }
      el.shipTray.appendChild(chip);
    });
  }

  function renderPlayerShips(container) {
    for (var r = 0; r < SIZE; r++) {
      for (var c = 0; c < SIZE; c++) {
        var cell = cellAt(container, r, c);
        cell.classList.toggle("ship", state.player.grid[r][c] !== null);
      }
    }
  }

  function firstUnplaced() {
    for (var i = 0; i < Game.SHIPS.length; i++) if (!state.placed[i]) return i;
    return -1;
  }

  function allPlaced() {
    return state.placed.length === Game.SHIPS.length &&
      state.placed.every(Boolean);
  }

  function clearPreview() {
    var cells = el.setupBoard.querySelectorAll(".preview");
    cells.forEach(function (cell) {
      cell.classList.remove("preview", "bad");
    });
  }

  function previewShip(r, c) {
    clearPreview();
    if (allPlaced()) return;
    var ship = Game.SHIPS[state.selectedShip];
    var fits = Game.canPlace(state.player, r, c, ship.size, state.horizontal);
    for (var i = 0; i < ship.size; i++) {
      var rr = state.horizontal ? r : r + i;
      var cc = state.horizontal ? c + i : c;
      if (!Game.inBounds(SIZE, rr, cc)) continue;
      var cell = cellAt(el.setupBoard, rr, cc);
      cell.classList.add("preview");
      if (!fits) cell.classList.add("bad");
    }
  }

  function onSetupCellClick(e) {
    if (allPlaced()) return;
    var r = +e.currentTarget.dataset.r;
    var c = +e.currentTarget.dataset.c;
    var ship = Game.SHIPS[state.selectedShip];
    if (Game.placeShip(state.player, ship.name, ship.size, r, c, state.horizontal)) {
      state.placed[state.selectedShip] = true;
      var next = firstUnplaced();
      if (next >= 0) state.selectedShip = next;
      clearPreview();
      renderPlayerShips(el.setupBoard);
      renderShipTray();
      updateSetupUI();
      beep(500, 0.05, "sine");
    } else {
      setStatus("Can't place there — it would overlap or run off the board.", "bad");
    }
  }

  function updateSetupUI() {
    el.startBtn.disabled = !allPlaced();
    if (allPlaced()) setStatus("Fleet ready. Press Start Battle!", "good");
    else setStatus("Placing: " + Game.SHIPS[state.selectedShip].name +
      " (" + Game.SHIPS[state.selectedShip].size + "). Click a cell.");
  }

  function rotate() {
    state.horizontal = !state.horizontal;
    el.rotateBtn.textContent =
      "Rotate: " + (state.horizontal ? "Horizontal" : "Vertical") + " (R)";
  }

  function randomizePlayer() {
    Game.randomizeBoard(state.player);
    state.placed = Game.SHIPS.map(function () { return true; });
    clearPreview();
    renderPlayerShips(el.setupBoard);
    renderShipTray();
    updateSetupUI();
  }

  function clearPlayer() {
    Game.clearShips(state.player);
    state.placed = Game.SHIPS.map(function () { return false; });
    state.selectedShip = 0;
    renderPlayerShips(el.setupBoard);
    renderShipTray();
    updateSetupUI();
  }

  // ---------- BATTLE ----------
  function renderFleet(container, board) {
    container.innerHTML = "";
    board.ships.forEach(function (s) {
      var pill = document.createElement("span");
      pill.className = "fleet-pill" + (s.sunk ? " sunk" : "");
      pill.textContent = s.name;
      container.appendChild(pill);
    });
  }

  function paintShot(container, r, c, board, revealShips) {
    var cell = cellAt(container, r, c);
    var shot = board.shots[r][c];
    cell.classList.remove("ship", "hit", "miss", "sunk");
    if (revealShips && board.grid[r][c] !== null && shot === null) {
      cell.classList.add("ship");
    }
    if (shot === "miss") {
      cell.classList.add("miss", "shot");
    } else if (shot === "hit") {
      var ship = board.ships[board.grid[r][c]];
      cell.classList.add(ship && ship.sunk ? "sunk" : "hit", "shot");
    }
  }

  function repaintBoard(container, board, revealShips) {
    for (var r = 0; r < SIZE; r++)
      for (var c = 0; c < SIZE; c++) paintShot(container, r, c, board, revealShips);
  }

  // Optional reproducible enemy layout via ?seed=<number> in the URL.
  // Without a seed the enemy fleet is placed randomly each game.
  function makeRng(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }
  function enemyRng() {
    var m = /[?&]seed=(\d+)/.exec(location.search);
    return m ? makeRng(parseInt(m[1], 10)) : Math.random;
  }

  function startBattle() {
    Game.randomizeBoard(state.enemy, enemyRng());
    state.phase = "battle";
    el.setup.classList.add("hidden");
    el.battle.classList.remove("hidden");
    buildGrid(el.enemyBoard, onEnemyCellClick);
    buildGrid(el.playerBoard, null);
    repaintBoard(el.enemyBoard, state.enemy, false);
    repaintBoard(el.playerBoard, state.player, true);
    renderFleet(el.enemyFleet, state.enemy);
    renderFleet(el.playerFleet, state.player);
    setStatus("Battle! Click Enemy Waters to fire.");
  }

  function onEnemyCellClick(e) {
    if (state.phase !== "battle" || state.busy) return;
    var r = +e.currentTarget.dataset.r;
    var c = +e.currentTarget.dataset.c;
    if (state.enemy.shots[r][c] !== null) return;

    var res = Game.fireAt(state.enemy, r, c);
    repaintBoard(el.enemyBoard, state.enemy, false);
    renderFleet(el.enemyFleet, state.enemy);

    if (res.result === "hit") {
      if (res.sunk) { sfx.sunk(); setStatus("You sank the enemy " + res.sunk + "!", "good"); }
      else { sfx.hit(); setStatus("Hit!", "good"); }
    } else {
      sfx.miss();
      setStatus("Miss.");
    }

    if (res.win) return endGame(true);

    // Enemy's turn (short delay so the player can see their result).
    state.busy = true;
    setTimeout(enemyTurn, 550);
  }

  function enemyTurn() {
    var mv = AI.chooseMove(state.ai);
    if (!mv) { state.busy = false; return; }
    var res = Game.fireAt(state.player, mv[0], mv[1]);
    AI.register(state.ai, mv[0], mv[1], res.result, res.sunk);
    repaintBoard(el.playerBoard, state.player, true);
    renderFleet(el.playerFleet, state.player);

    var coord = "ABCDEFGHIJ"[mv[1]] + (mv[0] + 1);
    if (res.result === "hit") {
      if (res.sunk) { sfx.sunk(); setStatus("Enemy fired " + coord + " and sank your " + res.sunk + "!", "bad"); }
      else { sfx.hit(); setStatus("Enemy fired " + coord + " — hit!", "bad"); }
    } else {
      sfx.miss();
      setStatus("Enemy fired " + coord + " — miss. Your turn.");
    }

    if (res.win) return endGame(false);
    state.busy = false;
  }

  function endGame(playerWon) {
    state.phase = "over";
    state.busy = false;
    repaintBoard(el.enemyBoard, state.enemy, true); // reveal enemy fleet
    if (playerWon) { sfx.win(); } else { sfx.lose(); }
    el.overlayTitle.textContent = playerWon ? "🏆 Victory!" : "💥 Defeated";
    el.overlaySub.textContent = playerWon
      ? "You sank the entire enemy fleet."
      : "The enemy sank your fleet. Try again?";
    el.overlay.classList.remove("hidden");
  }

  // ---------- lifecycle ----------
  function resetToSetup() {
    state.phase = "setup";
    state.player = Game.createBoard(SIZE);
    state.enemy = Game.createBoard(SIZE);
    state.ai = AI.createAI(SIZE);
    state.horizontal = true;
    state.selectedShip = 0;
    state.placed = Game.SHIPS.map(function () { return false; });
    state.busy = false;
    el.overlay.classList.add("hidden");
    el.battle.classList.add("hidden");
    el.setup.classList.remove("hidden");
    el.rotateBtn.textContent = "Rotate: Horizontal (R)";
    buildGrid(el.setupBoard, onSetupCellClick);
    el.setupBoard.addEventListener("mouseleave", clearPreview);
    Array.prototype.forEach.call(el.setupBoard.children, function (cell) {
      cell.addEventListener("mouseenter", function () {
        previewShip(+cell.dataset.r, +cell.dataset.c);
      });
    });
    renderPlayerShips(el.setupBoard);
    renderShipTray();
    updateSetupUI();
  }

  function toggleSound() {
    state.sound = !state.sound;
    el.soundToggle.textContent = state.sound ? "🔊 Sound: On" : "🔇 Sound: Off";
  }

  // ---------- events ----------
  el.rotateBtn.addEventListener("click", function () { rotate(); });
  el.randomizeBtn.addEventListener("click", randomizePlayer);
  el.clearBtn.addEventListener("click", clearPlayer);
  el.startBtn.addEventListener("click", function () { if (allPlaced()) startBattle(); });
  el.newGame.addEventListener("click", resetToSetup);
  el.overlayBtn.addEventListener("click", resetToSetup);
  el.soundToggle.addEventListener("click", toggleSound);
  document.addEventListener("keydown", function (e) {
    if ((e.key === "r" || e.key === "R") && state.phase === "setup") rotate();
  });

  resetToSetup();
})();
