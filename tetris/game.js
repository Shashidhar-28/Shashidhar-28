(() => {
  'use strict';

  // ---------- Config ----------
  const COLS = 10;
  const ROWS = 20;
  const CELL = 30;            // board canvas is 300x600
  const LOCK_MS = 500;        // time a grounded piece waits before locking
  const MAX_LOCK_RESETS = 15; // stops infinite stalling by rotating/moving on the floor
  const BEST_KEY = 'tetris-best';

  const SHAPES = {
    I: [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]],
    O: [[1,1],[1,1]],
    T: [[0,1,0],[1,1,1],[0,0,0]],
    S: [[0,1,1],[1,1,0],[0,0,0]],
    Z: [[1,1,0],[0,1,1],[0,0,0]],
    J: [[1,0,0],[1,1,1],[0,0,0]],
    L: [[0,0,1],[1,1,1],[0,0,0]],
  };
  const COLORS = {
    I: '#22d3ee', O: '#facc15', T: '#a855f7',
    S: '#22c55e', Z: '#ef4444', J: '#3b82f6', L: '#f97316',
  };
  const TYPES = Object.keys(SHAPES);
  const LINE_POINTS = [0, 100, 300, 500, 800];
  const LINE_NAMES = ['', 'SINGLE', 'DOUBLE', 'TRIPLE', 'TETRIS!'];

  // ---------- DOM ----------
  const $ = (id) => document.getElementById(id);
  const boardCanvas = $('board');
  const ctx = boardCanvas.getContext('2d');
  const holdCanvas = $('hold');
  const holdCtx = holdCanvas.getContext('2d');
  const nextCanvas = $('next');
  const nextCtx = nextCanvas.getContext('2d');
  const scoreEl = $('score');
  const linesEl = $('lines');
  const levelEl = $('level');
  const bestEl = $('best');
  const overlay = $('overlay');
  const msgEl = $('msg');
  const subEl = $('sub');
  const startBtn = $('startBtn');
  const pauseBtn = $('pauseBtn');
  const toastEl = $('toast');

  // ---------- State ----------
  let board, cur, hold, canHold, bag, queue;
  let score, lines, level, best;
  let state = 'ready'; // ready | playing | paused | over
  let gravity, lockTimer, lockResets;
  let toastTimer = null;

  // ---------- Storage (may be blocked in private mode) ----------
  function loadBest() {
    try { return Number(localStorage.getItem(BEST_KEY)) || 0; } catch (e) { return 0; }
  }
  function saveBest(v) {
    try { localStorage.setItem(BEST_KEY, String(v)); } catch (e) { /* ignore */ }
  }

  // ---------- Pieces ----------
  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }
  // 7-bag randomizer: every piece appears once per bag, so droughts are short.
  function drawFromBag() {
    if (!bag || bag.length === 0) bag = shuffle([...TYPES]);
    return bag.pop();
  }
  function makePiece(type) {
    const shape = SHAPES[type].map((r) => r.slice());
    return {
      type,
      shape,
      x: Math.floor((COLS - shape[0].length) / 2),
      y: 0,
    };
  }
  function takeNext() {
    const t = queue.shift();
    queue.push(drawFromBag());
    return t;
  }
  function rotateCW(m) {
    const n = m.length;
    const out = [];
    for (let i = 0; i < n; i++) {
      out.push([]);
      for (let j = 0; j < n; j++) out[i][j] = m[n - 1 - j][i];
    }
    return out;
  }

  // ---------- Collision ----------
  function collides(shape, x, y) {
    for (let r = 0; r < shape.length; r++) {
      for (let c = 0; c < shape[r].length; c++) {
        if (!shape[r][c]) continue;
        const nx = x + c;
        const ny = y + r;
        if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
        if (ny >= 0 && board[ny][nx]) return true;
      }
    }
    return false;
  }

  // ---------- Actions ----------
  function spawn(type) {
    cur = makePiece(type);
    canHold = true;
    gravity = 0;
    lockTimer = 0;
    lockResets = 0;
    if (collides(cur.shape, cur.x, cur.y)) endGame();
  }

  function afterSuccessfulMove() {
    // Moving or rotating on the floor buys time, but only a limited amount.
    if (collides(cur.shape, cur.x, cur.y + 1) && lockResets < MAX_LOCK_RESETS) {
      lockResets++;
      lockTimer = 0;
    }
  }

  function tryMove(dx, dy) {
    if (state !== 'playing') return false;
    if (collides(cur.shape, cur.x + dx, cur.y + dy)) return false;
    cur.x += dx;
    cur.y += dy;
    if (dx !== 0) afterSuccessfulMove();
    return true;
  }

  function rotate(dir) {
    if (state !== 'playing' || cur.type === 'O') return;
    let ns = cur.shape;
    const turns = dir > 0 ? 1 : 3;
    for (let i = 0; i < turns; i++) ns = rotateCW(ns);
    // Wall kicks: try small offsets so rotations near walls/stacks still work.
    const kicks = [[0,0],[-1,0],[1,0],[0,-1],[-1,-1],[1,-1],[-2,0],[2,0],[0,-2]];
    for (const [kx, ky] of kicks) {
      if (!collides(ns, cur.x + kx, cur.y + ky)) {
        cur.shape = ns;
        cur.x += kx;
        cur.y += ky;
        afterSuccessfulMove();
        return;
      }
    }
  }

  function softDrop() {
    if (state !== 'playing') return;
    if (tryMove(0, 1)) {
      score += 1;
      gravity = 0;
      updateStats();
    }
  }

  function hardDrop() {
    if (state !== 'playing') return;
    let d = 0;
    while (!collides(cur.shape, cur.x, cur.y + 1)) {
      cur.y++;
      d++;
    }
    score += 2 * d;
    lockPiece();
    updateStats();
  }

  function ghostY() {
    let y = cur.y;
    while (!collides(cur.shape, cur.x, y + 1)) y++;
    return y;
  }

  function holdPiece() {
    if (state !== 'playing' || !canHold) return;
    const t = cur.type;
    if (hold) {
      const prev = hold;
      hold = t;
      spawn(prev);
    } else {
      hold = t;
      spawn(takeNext());
    }
    canHold = false;
  }

  function lockPiece() {
    for (let r = 0; r < cur.shape.length; r++) {
      for (let c = 0; c < cur.shape[r].length; c++) {
        if (!cur.shape[r][c]) continue;
        const ny = cur.y + r;
        const nx = cur.x + c;
        if (ny < 0) { endGame(); return; }
        board[ny][nx] = cur.type;
      }
    }

    // Clear full rows.
    let cleared = 0;
    board = board.filter((row) => {
      const full = row.every((v) => v);
      if (full) cleared++;
      return !full;
    });
    while (board.length < ROWS) board.unshift(Array(COLS).fill(null));

    if (cleared) {
      score += LINE_POINTS[cleared] * level;
      lines += cleared;
      const newLevel = Math.floor(lines / 10) + 1;
      if (newLevel > level) {
        level = newLevel;
        toast('LEVEL ' + level);
      } else {
        toast(LINE_NAMES[cleared]);
      }
    }

    spawn(takeNext());
    updateStats();
  }

  // Classic speed curve: falls faster each level.
  function dropMs() {
    return Math.max(60, 900 * Math.pow(0.82, level - 1));
  }

  // ---------- Flow ----------
  function resetGame() {
    board = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
    bag = shuffle([...TYPES]);
    queue = [drawFromBag(), drawFromBag(), drawFromBag()];
    hold = null;
    score = 0;
    lines = 0;
    level = 1;
    spawn(takeNext());
    updateStats();
  }

  function startGame() {
    resetGame();
    state = 'playing';
    hideOverlay();
  }

  function togglePause() {
    if (state === 'playing') {
      state = 'paused';
      showOverlay('Paused', 'Press P or tap Resume to continue.', 'Resume');
    } else if (state === 'paused') {
      state = 'playing';
      hideOverlay();
    }
    pauseBtn.textContent = state === 'paused' ? '▶' : '⏸';
  }

  function endGame() {
    state = 'over';
    if (score > best) {
      best = score;
      saveBest(best);
    }
    updateStats();
    showOverlay('Game over', 'Score ' + score + ' · Lines ' + lines + ' · Level ' + level, 'Play again');
  }

  function showOverlay(title, sub, btn) {
    msgEl.textContent = title;
    subEl.textContent = sub;
    startBtn.textContent = btn;
    overlay.classList.add('show');
  }
  function hideOverlay() {
    overlay.classList.remove('show');
    pauseBtn.textContent = '⏸';
  }

  function toast(text) {
    toastEl.textContent = text;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 900);
  }

  function updateStats() {
    scoreEl.textContent = score;
    linesEl.textContent = lines;
    levelEl.textContent = level;
    bestEl.textContent = Math.max(best, score);
  }

  // ---------- Rendering ----------
  function drawCell(c, x, y, size, color) {
    const px = x * size;
    const py = y * size;
    c.fillStyle = color;
    c.fillRect(px, py, size, size);
    // Bevel for a bit of depth.
    c.fillStyle = 'rgba(255,255,255,0.35)';
    c.fillRect(px, py, size, 3);
    c.fillRect(px, py, 3, size);
    c.fillStyle = 'rgba(0,0,0,0.28)';
    c.fillRect(px, py + size - 3, size, 3);
    c.fillRect(px + size - 3, py, 3, size);
  }

  function drawGhostCell(c, x, y, size, color) {
    c.strokeStyle = color;
    c.globalAlpha = 0.55;
    c.lineWidth = 2;
    c.strokeRect(x * size + 2, y * size + 2, size - 4, size - 4);
    c.globalAlpha = 1;
  }

  function drawBoard() {
    const w = boardCanvas.width;
    const h = boardCanvas.height;
    ctx.fillStyle = '#0a0b18';
    ctx.fillRect(0, 0, w, h);
    if (!board) return; // before the first game is set up

    // Faint grid.
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1;
    for (let x = 1; x < COLS; x++) {
      ctx.beginPath(); ctx.moveTo(x * CELL, 0); ctx.lineTo(x * CELL, h); ctx.stroke();
    }
    for (let y = 1; y < ROWS; y++) {
      ctx.beginPath(); ctx.moveTo(0, y * CELL); ctx.lineTo(w, y * CELL); ctx.stroke();
    }

    // Locked blocks.
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const t = board[y][x];
        if (t) drawCell(ctx, x, y, CELL, COLORS[t]);
      }
    }

    if (!cur || state === 'ready') return;

    // Ghost piece (where the current piece would land).
    const gy = ghostY();
    if (gy !== cur.y) {
      for (let r = 0; r < cur.shape.length; r++) {
        for (let c = 0; c < cur.shape[r].length; c++) {
          if (cur.shape[r][c]) drawGhostCell(ctx, cur.x + c, gy + r, CELL, COLORS[cur.type]);
        }
      }
    }

    // Active piece.
    for (let r = 0; r < cur.shape.length; r++) {
      for (let c = 0; c < cur.shape[r].length; c++) {
        if (cur.shape[r][c] && cur.y + r >= 0) {
          drawCell(ctx, cur.x + c, cur.y + r, CELL, COLORS[cur.type]);
        }
      }
    }
  }

  // Draw one tetromino centred in a box (used for hold and next previews).
  function drawPreview(c, cw, ch, type, cell, dim) {
    c.clearRect(0, 0, cw, ch);
    if (!type) return;
    const shape = SHAPES[type];
    let minR = 99, maxR = -1, minC = 99, maxC = -1;
    for (let r = 0; r < shape.length; r++) {
      for (let k = 0; k < shape[r].length; k++) {
        if (shape[r][k]) {
          minR = Math.min(minR, r); maxR = Math.max(maxR, r);
          minC = Math.min(minC, k); maxC = Math.max(maxC, k);
        }
      }
    }
    const bw = (maxC - minC + 1) * cell;
    const bh = (maxR - minR + 1) * cell;
    const ox = Math.floor((cw - bw) / 2) - minC * cell;
    const oy = Math.floor((ch - bh) / 2) - minR * cell;
    c.save();
    c.globalAlpha = dim ? 0.35 : 1;
    for (let r = 0; r < shape.length; r++) {
      for (let k = 0; k < shape[r].length; k++) {
        if (!shape[r][k]) continue;
        const px = ox + k * cell;
        const py = oy + r * cell;
        c.fillStyle = COLORS[type];
        c.fillRect(px, py, cell, cell);
        c.fillStyle = 'rgba(255,255,255,0.35)';
        c.fillRect(px, py, cell, 3);
        c.fillRect(px, py, 3, cell);
        c.fillStyle = 'rgba(0,0,0,0.28)';
        c.fillRect(px, py + cell - 3, cell, 3);
        c.fillRect(px + cell - 3, py, 3, cell);
      }
    }
    c.restore();
  }

  function drawSidePanels() {
    if (!queue) return; // before the first game is set up
    drawPreview(holdCtx, holdCanvas.width, holdCanvas.height, hold, 18, !canHold);
    nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
    const slot = nextCanvas.height / 3;
    for (let i = 0; i < 3; i++) {
      // Each slot is its own 120x100 region.
      nextCtx.save();
      nextCtx.beginPath();
      nextCtx.rect(0, i * slot, nextCanvas.width, slot);
      nextCtx.clip();
      nextCtx.translate(0, i * slot);
      drawPreview(nextCtx, nextCanvas.width, slot, queue[i], 18, false);
      nextCtx.restore();
    }
  }

  // ---------- Loop ----------
  let last = 0;
  function update(dt) {
    if (state !== 'playing') return;
    if (collides(cur.shape, cur.x, cur.y + 1)) {
      // Grounded: count down the lock delay.
      lockTimer += dt;
      if (lockTimer >= LOCK_MS) lockPiece();
    } else {
      lockTimer = 0;
      gravity += dt;
      if (gravity >= dropMs()) {
        gravity = 0;
        cur.y++;
      }
    }
  }

  function frame(now) {
    const dt = Math.min(now - (last || now), 100);
    last = now;
    update(dt);
    drawBoard();
    drawSidePanels();
    requestAnimationFrame(frame);
  }

  // ---------- Keyboard ----------
  window.addEventListener('keydown', (e) => {
    const k = e.key;

    if (state === 'ready' || state === 'over') {
      if (k === 'Enter' || k === ' ') {
        e.preventDefault();
        if (!e.repeat) startGame();
      }
      return;
    }

    if (k === 'p' || k === 'P' || k === 'Escape') {
      e.preventDefault();
      if (!e.repeat) togglePause();
      return;
    }
    if (state !== 'playing') return;

    switch (k) {
      case 'ArrowLeft':  e.preventDefault(); tryMove(-1, 0); break;
      case 'ArrowRight': e.preventDefault(); tryMove(1, 0); break;
      case 'ArrowDown':  e.preventDefault(); softDrop(); break;
      case 'ArrowUp':
      case 'x': case 'X': e.preventDefault(); if (!e.repeat) rotate(1); break;
      case 'z': case 'Z': if (!e.repeat) rotate(-1); break;
      case ' ': e.preventDefault(); if (!e.repeat) hardDrop(); break;
      case 'c': case 'C': case 'Shift': if (!e.repeat) holdPiece(); break;
      default: return;
    }
    updateStats();
  });

  // ---------- Buttons (mouse + touch) ----------
  startBtn.addEventListener('click', () => {
    if (state === 'paused') togglePause();
    else startGame();
  });
  pauseBtn.addEventListener('click', () => {
    if (state === 'playing' || state === 'paused') togglePause();
  });

  // On-screen pad: tap for one action; hold left/right/down to auto-repeat.
  const ACTIONS = {
    left: () => tryMove(-1, 0),
    right: () => tryMove(1, 0),
    down: () => softDrop(),
    rot: () => rotate(1),
    drop: () => hardDrop(),
    hold: () => holdPiece(),
  };
  const REPEATABLE = new Set(['left', 'right', 'down']);

  document.querySelectorAll('.key').forEach((btn) => {
    const act = btn.dataset.act;
    let delay = null;
    let rep = null;
    const stop = () => {
      clearTimeout(delay); clearInterval(rep);
      delay = rep = null;
    };
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (state === 'ready' || state === 'over') { startGame(); return; }
      if (state !== 'playing') return;
      ACTIONS[act]();
      updateStats();
      if (REPEATABLE.has(act)) {
        delay = setTimeout(() => {
          rep = setInterval(() => { ACTIONS[act](); updateStats(); }, 80);
        }, 220);
      }
    });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) =>
      btn.addEventListener(ev, stop));
  });

  // Board gestures: tap = rotate, swipe sideways = move, swipe down = soft drop.
  let g = null;
  boardCanvas.addEventListener('pointerdown', (e) => {
    if (state === 'ready' || state === 'over') { startGame(); return; }
    if (state !== 'playing') return;
    g = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false, t: performance.now() };
    boardCanvas.setPointerCapture(e.pointerId);
  });
  boardCanvas.addEventListener('pointermove', (e) => {
    if (!g || state !== 'playing') return;
    const step = boardCanvas.getBoundingClientRect().width / COLS * 0.8;
    const stepY = step * 1.2;
    if (Math.abs(e.clientX - g.x) > 8 || Math.abs(e.clientY - g.y) > 8) g.moved = true;
    while (e.clientX - g.sx >= step) { tryMove(1, 0); g.sx += step; }
    while (g.sx - e.clientX >= step) { tryMove(-1, 0); g.sx -= step; }
    while (e.clientY - g.sy >= stepY) { softDrop(); g.sy += stepY; }
    updateStats();
  });
  const endGesture = (e) => {
    if (!g) return;
    const quick = performance.now() - g.t < 300;
    if (!g.moved && quick && state === 'playing') rotate(1);
    g = null;
    updateStats();
  };
  boardCanvas.addEventListener('pointerup', endGesture);
  boardCanvas.addEventListener('pointercancel', () => { g = null; });

  // Auto-pause when the tab is hidden so pieces don't fall while away.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state === 'playing') togglePause();
  });

  // ---------- Init ----------
  best = loadBest();
  bestEl.textContent = best;
  drawBoard();
  drawSidePanels();
  requestAnimationFrame(frame);
})();
