/*
 * Tiltwise rules engine, ported 1:1 from GameCore (TiltResolver.swift, Board.swift, GameState.swift,
 * LevelData.swift, LevelSession.swift StarRating). Keep the order of steps identical to the Swift code:
 * test/parity.sh replays the same moves through both engines and diffs the results.
 *
 * Coordinates: x grows right, y grows down. Directions: 0 up, 1 right, 2 down, 3 left.
 * Works in the browser (window.TiltCore) and in Node (module.exports).
 */
(function (root) {
  'use strict';

  var UP = 0, RIGHT = 1, DOWN = 2, LEFT = 3;
  var DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
  var LETTERS = 'URDL';

  // TileKind (same order as Board.swift).
  var T = { floor: 0, wall: 1, void: 2, hole: 3, pit: 4, sticky: 5, arrow: 6, portal: 7, button: 8, gate: 9,
            paint: 10, bumper: 11, cracked: 12 };
  // PieceKind.
  var P = { marble: 0, crate: 1, twin: 2 };

  function deflected(dir, orientation) {
    if (orientation === 0) return [RIGHT, UP, LEFT, DOWN][dir];   // '/': up→right, right→up, down→left, left→down
    return [LEFT, DOWN, RIGHT, UP][dir];                          // '\': up→left, right→down, down→right, left→up
  }

  function popcount(x) { var c = 0; while (x) { x &= x - 1; c++; } return c; }

  // ---- LevelData → Board + initial state ----

  function makeBoard(level) {
    var rows = level.rows;
    var w = 0;
    for (var r = 0; r < rows.length; r++) w = Math.max(w, rows[r].length);
    var h = rows.length;
    if (!w || !h || w * h > 127) throw new Error('board size unsupported');
    var n = w * h;
    var kind = new Uint8Array(n).fill(T.void), param = new Uint8Array(n);
    var map = { '#': T.wall, ' ': T.void, '_': T.void, '.': T.floor, 'X': T.pit, '~': T.cracked, '=': T.sticky };
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < rows[y].length; x++) {
        var ch = rows[y][x], c = y * w + x;
        if (ch in map) kind[c] = map[ch];
        else if (ch === '^') { kind[c] = T.arrow; param[c] = UP; }
        else if (ch === '>') { kind[c] = T.arrow; param[c] = RIGHT; }
        else if (ch === 'v') { kind[c] = T.arrow; param[c] = DOWN; }
        else if (ch === '<') { kind[c] = T.arrow; param[c] = LEFT; }
        else if (ch === '/') { kind[c] = T.bumper; param[c] = 0; }
        else if (ch === '\\') { kind[c] = T.bumper; param[c] = 1; }
        else throw new Error("unknown tile '" + ch + "'");
      }
    }
    function place(list, k) {
      (list || []).forEach(function (e) {
        kind[e[1] * w + e[0]] = k;
        param[e[1] * w + e[0]] = e.length > 2 ? e[2] : 0;
      });
    }
    place(level.holes, T.hole);
    place(level.paints, T.paint);
    place(level.buttons, T.button);
    place(level.gates, T.gate);
    (level.portals || []).forEach(function (e, pair) {
      kind[e[1] * w + e[0]] = T.portal; param[e[1] * w + e[0]] = pair;
      kind[e[3] * w + e[2]] = T.portal; param[e[3] * w + e[2]] = pair;
    });
    var gemCells = (level.gems || []).map(function (g) { return g[1] * w + g[0]; });

    var holeIdx = new Int8Array(n).fill(-1), pitIdx = new Int8Array(n).fill(-1);
    var crackIdx = new Int8Array(n).fill(-1), gemIdx = new Int8Array(n).fill(-1);
    var portalExit = new Int16Array(n).fill(-1);
    var holes = [], pits = [], cracks = [], buttons = [], gates = [], byPair = {}, redirect = false;
    for (var c2 = 0; c2 < n; c2++) {
      switch (kind[c2]) {
        case T.hole: holeIdx[c2] = holes.length; holes.push(c2); break;
        case T.pit: pitIdx[c2] = pits.length; pits.push(c2); break;
        case T.cracked: crackIdx[c2] = cracks.length; cracks.push(c2); break;
        case T.button: buttons.push(c2); break;
        case T.gate: gates.push(c2); break;
        case T.portal: (byPair[param[c2]] = byPair[param[c2]] || []).push(c2); redirect = true; break;
        case T.bumper: redirect = true; break;
      }
    }
    Object.keys(byPair).forEach(function (k) {
      var cs = byPair[k];
      if (cs.length !== 2) throw new Error('portal pair ' + k + ' has ' + cs.length + ' ends');
      portalExit[cs[0]] = cs[1]; portalExit[cs[1]] = cs[0];
    });
    gemCells.forEach(function (g, i) { gemIdx[g] = i; });
    var nbr = new Int16Array(n * 4);
    for (var c3 = 0; c3 < n; c3++) {
      for (var d = 0; d < 4; d++) {
        var nx = c3 % w + DX[d], ny = (c3 / w | 0) + DY[d];
        nbr[c3 * 4 + d] = (nx < 0 || ny < 0 || nx >= w || ny >= h) ? -1 : ny * w + nx;
      }
    }
    return { width: w, height: h, cellCount: n, kind: kind, param: param, nbr: nbr, holeIdx: holeIdx, pitIdx: pitIdx,
             crackIdx: crackIdx, gemIdx: gemIdx, portalExit: portalExit, holeCells: holes, pitCells: pits,
             crackCells: cracks, gemCells: gemCells, buttonCells: buttons, gateCells: gates, hasRedirectors: redirect };
  }

  function makeInitialState(level, board) {
    var w = board.width, pieces = [];
    (level.marbles || []).forEach(function (m) {
      pieces.push({ kind: P.marble, color: m.length > 2 ? m[2] : 0, cell: m[1] * w + m[0], partner: -1 });
    });
    (level.twins || []).forEach(function (t) {
      var a = pieces.length;
      pieces.push({ kind: P.twin, color: t[2], cell: t[1] * w + t[0], partner: a + 1 });
      pieces.push({ kind: P.twin, color: t[5], cell: t[4] * w + t[3], partner: a });
    });
    (level.crates || []).forEach(function (c) {
      pieces.push({ kind: P.crate, color: 0, cell: c[1] * w + c[0], partner: -1 });
    });
    if (pieces.length > 16) throw new Error('too many pieces');
    return { pieces: pieces, filledHoles: 0, filledPits: 0, brokenCracks: 0, filledCracks: 0, gems: 0, failed: false };
  }

  function cloneState(s) {
    return { pieces: s.pieces.map(function (p) { return { kind: p.kind, color: p.color, cell: p.cell, partner: p.partner }; }),
             filledHoles: s.filledHoles, filledPits: s.filledPits, brokenCracks: s.brokenCracks,
             filledCracks: s.filledCracks, gems: s.gems, failed: s.failed };
  }

  function isSolved(s) {
    if (s.failed) return false;
    for (var i = 0; i < s.pieces.length; i++) if (s.pieces[i].kind !== P.crate && s.pieces[i].cell >= 0) return false;
    return true;
  }

  function marblesRemaining(s) {
    var k = 0;
    for (var i = 0; i < s.pieces.length; i++) if (s.pieces[i].kind !== P.crate && s.pieces[i].cell >= 0) k++;
    return k;
  }

  // ★★★ at (or under) par, ★★ within par + 3, ★ otherwise.
  function stars(moves, par) { return moves <= par ? 3 : (moves <= par + 3 ? 2 : 1); }

  // ---- TiltEngine.tilt ----

  function Engine(board) { this.board = board; }

  Engine.prototype.tilt = function (start, dir, record) {
    var B = this.board;
    if (start.failed) return { state: start, ticks: [], changed: false, loopDetected: false };
    var n = start.pieces.length, N = B.cellCount;
    var kindT = B.kind, paramT = B.param, nbr = B.nbr;
    var filledHoles = start.filledHoles, filledPits = start.filledPits, brokenCracks = start.brokenCracks;
    var filledCracks = start.filledCracks, gems = start.gems, failed = false;
    var hasCracks = B.crackCells.length > 0, hasGems = B.gemCells.length > 0, redirect = B.hasRedirectors;

    var occ = new Int16Array(N).fill(-1), claim = new Int16Array(N).fill(-1);
    var pCell = new Int16Array(n), pColor = new Uint8Array(n), pKind = new Uint8Array(n), partnerOf = new Int8Array(n);
    var target = new Int16Array(n).fill(-1), oldCell = new Int16Array(n).fill(-1), res = new Uint8Array(n);
    var moving = new Uint8Array(n), moved = new Uint8Array(n), dirs = new Uint8Array(n), portalUsed = new Uint32Array(n);
    var visited = redirect ? new Uint8Array(n * N * 4) : null;
    var i, j, k, c;

    for (i = 0; i < n; i++) {
      var p = start.pieces[i];
      pCell[i] = p.cell; pColor[i] = p.color; pKind[i] = p.kind;
      moving[i] = p.cell >= 0 ? 1 : 0; moved[i] = 0; dirs[i] = dir; portalUsed[i] = 0;
      partnerOf[i] = p.kind === P.twin ? p.partner : -1;
      if (p.cell >= 0) occ[p.cell] = i;
    }
    function vIdx(pi, cell, d) { return (pi * N + cell) * 4 + d; }
    if (redirect) for (i = 0; i < n; i++) if (moving[i]) visited[vIdx(i, pCell[i], dir)] = 1;

    var ticks = [], changed = false, loop = false;
    var dropCount = popcount(filledHoles);
    var maxTicks = N * 4 + 8, tick = 0;

    function fall(pi, cell, ev) {
      occ[cell] = -1; moving[pi] = 0; pCell[pi] = -1;
      if (pKind[pi] === P.crate) { if (record) ev.push({ t: 'pitFill', piece: pi, cell: cell }); return true; }
      failed = true;
      if (record) ev.push({ t: 'pitFall', piece: pi, cell: cell });
      return false;
    }
    function beats(a, b) {
      var aw = dirs[a] === dir, bw = dirs[b] === dir;
      if (aw !== bw) return aw;
      return a < b;
    }
    function canEnter(t, kind, d, pressed) {
      switch (kindT[t]) {
        case T.wall: case T.void: return false;
        case T.gate: return (pressed & (1 << paramT[t])) !== 0 || occ[t] >= 0;
        case T.arrow: return d === paramT[t];
        case T.hole: return kind !== P.crate || (filledHoles & (1 << B.holeIdx[t])) !== 0;
        case T.portal: case T.bumper: return kind !== P.twin;
        default: return true;
      }
    }
    function canTry(m) { return moving[m] && target[m] >= 0 && claim[target[m]] === m; }
    function follows(m, a, b) {
      var o = occ[target[m]];
      if (o < 0 || o === a || o === b) return true;
      if (!moving[o]) return false;
      switch (res[o]) {
        case 0: return resolve(o);
        case 2: return true;
        default: return false;
      }
    }
    function resolve(a) {
      var b = partnerOf[a];
      if (!canTry(a) || (b >= 0 && !canTry(b))) {
        res[a] = 3; if (b >= 0) res[b] = 3;
        return false;
      }
      res[a] = 1; if (b >= 0) res[b] = 1;
      var ok = follows(a, a, b) && (b < 0 || follows(b, a, b));
      var r = ok ? 2 : 3;
      res[a] = r; if (b >= 0) res[b] = r;
      return ok;
    }
    function twinHole(pi) {
      var cell = pCell[pi];
      if (kindT[cell] !== T.hole || paramT[cell] !== pColor[pi]) return -1;
      var hh = B.holeIdx[cell];
      return (filledHoles & (1 << hh)) !== 0 ? -1 : hh;
    }

    while (tick < maxTicks) {
      var anyMoving = false;
      for (i = 0; i < n; i++) if (moving[i]) { anyMoving = true; break; }
      if (!anyMoving) break;
      tick++;
      var ev = [];

      // Gate state is sampled at the start of the tick.
      var pressed = 0;
      for (k = 0; k < B.buttonCells.length; k++) if (occ[B.buttonCells[k]] >= 0) pressed |= 1 << paramT[B.buttonCells[k]];

      // 1. Targets.
      for (i = 0; i < n; i++) {
        res[i] = 0; target[i] = -1;
        if (!moving[i]) continue;
        var from = pCell[i];
        oldCell[i] = from;
        var t = nbr[from * 4 + dirs[i]];
        if (t >= 0 && canEnter(t, pKind[i], dirs[i], pressed)) target[i] = t;
      }
      // 2. Claims: one mover per target cell. Pieces still moving with the tilt win, then lower id.
      for (i = 0; i < n; i++) {
        if (target[i] < 0) continue;
        var cur = claim[target[i]];
        if (cur < 0 || beats(i, cur)) claim[target[i]] = i;
      }
      // 3. Resolve who actually moves (trains follow, swaps/cycles block).
      for (i = 0; i < n; i++) if (moving[i] && res[i] === 0) resolve(i);
      for (i = 0; i < n; i++) if (target[i] >= 0) claim[target[i]] = -1;

      // 4. Apply motion.
      for (i = 0; i < n; i++) if (moving[i] && res[i] === 2) occ[oldCell[i]] = -1;
      for (i = 0; i < n; i++) {
        if (!moving[i]) continue;
        if (res[i] === 2) {
          occ[target[i]] = i; pCell[i] = target[i]; moved[i] = 1; changed = true;
          if (record) ev.push({ t: 'roll', piece: i, from: oldCell[i], to: target[i], dir: dirs[i] });
        } else {
          moving[i] = 0;
          if (moved[i] && record) ev.push({ t: 'impact', piece: i, cell: pCell[i], dir: dirs[i], againstPiece: target[i] >= 0 });
        }
      }

      // 5. Enter effects, in id order.
      for (i = 0; i < n; i++) {
        if (res[i] !== 2 || pCell[i] < 0) continue;
        c = pCell[i];
        var kind = pKind[i];
        if (hasGems && kind !== P.crate && B.gemIdx[c] >= 0) {
          var gbit = 1 << B.gemIdx[c];
          if ((gems & gbit) === 0) { gems |= gbit; if (record) ev.push({ t: 'gem', piece: i, cell: c }); }
        }
        switch (kindT[c]) {
          case T.portal: {
            var pair = 1 << paramT[c], exit = B.portalExit[c];
            if (portalUsed[i] & pair) { moving[i] = 0; loop = true; if (record) ev.push({ t: 'loopStop', piece: i, cell: c }); }
            else if (occ[exit] >= 0) { moving[i] = 0; if (record) ev.push({ t: 'portalBlocked', piece: i, cell: c }); }
            else {
              portalUsed[i] |= pair; occ[c] = -1; occ[exit] = i; pCell[i] = exit;
              if (record) ev.push({ t: 'teleport', piece: i, from: c, to: exit });
            }
            break;
          }
          case T.bumper:
            dirs[i] = deflected(dirs[i], paramT[c]);
            if (record) ev.push({ t: 'deflect', piece: i, cell: c, dir: dirs[i] });
            break;
          case T.hole: {
            var hb = 1 << B.holeIdx[c];
            if (kind === P.marble && paramT[c] === pColor[i] && (filledHoles & hb) === 0) {
              filledHoles |= hb; pCell[i] = -1; occ[c] = -1; moving[i] = 0;
              if (record) ev.push({ t: 'drop', piece: i, cell: c, order: dropCount });
              dropCount++;
            }
            break;
          }
          case T.pit: {
            var pb = 1 << B.pitIdx[c];
            if ((filledPits & pb) === 0 && fall(i, c, ev)) filledPits |= pb;
            break;
          }
          case T.cracked: {
            var cb = 1 << B.crackIdx[c];
            if ((brokenCracks & cb) !== 0 && (filledCracks & cb) === 0 && fall(i, c, ev)) filledCracks |= cb;
            break;
          }
          case T.sticky:
            moving[i] = 0;
            if (record) ev.push({ t: 'stickyStop', piece: i, cell: c });
            break;
          case T.paint:
            if (kind !== P.crate && pColor[i] !== paramT[c]) {
              pColor[i] = paramT[c];
              if (record) ev.push({ t: 'paint', piece: i, cell: c, color: paramT[c] });
            }
            break;
        }
      }

      // 6. Twins: shared fate. Stop together, fall together, drop only together.
      for (i = 0; i < n; i++) {
        if (pKind[i] !== P.twin) continue;
        j = partnerOf[i];
        if (!(j > i)) continue;
        if (pCell[i] < 0 || pCell[j] < 0) {
          [i, j].forEach(function (q) {
            if (pCell[q] < 0) return;
            var cc = pCell[q];
            occ[cc] = -1; pCell[q] = -1; moving[q] = 0; failed = true;
            if (record) ev.push({ t: 'pitFall', piece: q, cell: cc });
          });
          continue;
        }
        if (moving[i] !== moving[j]) { moving[i] = 0; moving[j] = 0; }
        var ha = twinHole(i), hb2 = twinHole(j);
        if (ha >= 0 && hb2 >= 0 && ha !== hb2) {
          [[i, ha], [j, hb2]].forEach(function (e) {
            var q = e[0], cc = pCell[q];
            filledHoles |= 1 << e[1]; pCell[q] = -1; occ[cc] = -1; moving[q] = 0;
            if (record) ev.push({ t: 'drop', piece: q, cell: cc, order: dropCount });
            dropCount++;
          });
          changed = true;
        }
      }

      // 7. Cracked floor breaks once vacated.
      if (hasCracks) {
        for (i = 0; i < n; i++) {
          if (res[i] !== 2) continue;
          c = oldCell[i];
          var ci = B.crackIdx[c];
          if (ci < 0 || occ[c] >= 0) continue;
          var bit = 1 << ci;
          if ((brokenCracks & bit) === 0) { brokenCracks |= bit; if (record) ev.push({ t: 'crackBreak', cell: c }); }
        }
      }

      // 8. Loop guard for bumper/portal circuits.
      if (redirect) {
        for (i = 0; i < n; i++) {
          if (!moving[i] || pCell[i] < 0) continue;
          c = pCell[i];
          if (visited[vIdx(i, c, dirs[i])]) { moving[i] = 0; loop = true; if (record) ev.push({ t: 'loopStop', piece: i, cell: c }); }
          else visited[vIdx(i, c, dirs[i])] = 1;
        }
        for (i = 0; i < n; i++) {
          if (partnerOf[i] < 0) continue;
          j = partnerOf[i];
          if (!moving[i] || !moving[j]) { moving[i] = 0; moving[j] = 0; }
        }
      }

      if (record) ticks.push(ev);
    }
    if (filledHoles !== start.filledHoles || filledPits !== start.filledPits || brokenCracks !== start.brokenCracks ||
        filledCracks !== start.filledCracks || failed) changed = true;
    if (!changed) return { state: start, ticks: ticks, changed: false, loopDetected: loop };
    var s = cloneState(start);
    s.filledHoles = filledHoles; s.filledPits = filledPits; s.brokenCracks = brokenCracks;
    s.filledCracks = filledCracks; s.gems = gems; s.failed = failed;
    for (i = 0; i < n; i++) { s.pieces[i].cell = pCell[i]; s.pieces[i].color = pColor[i]; }
    return { state: s, ticks: ticks, changed: true, loopDetected: loop };
  };

  // ---- Optimal BFS (hints + level checks). Mirrors Solver.solve without the dead-end pruner. ----

  function stateKey(s) {
    var k = '';
    for (var i = 0; i < s.pieces.length; i++) k += s.pieces[i].cell + ':' + s.pieces[i].color + ',';
    return k + s.filledHoles + '/' + s.filledPits + '/' + s.brokenCracks + '/' + s.filledCracks;
  }

  /** Fewest tilts from `start` to solved: { par, solution: [dir...] } or null. */
  function solve(engine, start, maxStates) {
    maxStates = maxStates || 200000;
    if (isSolved(start)) return { par: 0, solution: [], explored: 1 };
    var states = [start], parent = [-1], moveOf = [0], seen = {};
    seen[stateKey(start)] = 1;
    for (var head = 0; head < states.length && states.length < maxStates; head++) {
      var s = states[head];
      for (var d = 0; d < 4; d++) {
        var out = engine.tilt(s, d);
        if (!out.changed || out.state.failed) continue;
        var key = stateKey(out.state);
        if (seen[key]) continue;
        seen[key] = 1;
        states.push(out.state); parent.push(head); moveOf.push(d);
        if (isSolved(out.state)) {
          var path = [], k = states.length - 1;
          while (k > 0) { path.push(moveOf[k]); k = parent[k]; }
          path.reverse();
          return { par: path.length, solution: path, explored: states.length };
        }
      }
    }
    return null;
  }

  function parseMoves(str) {
    var out = [];
    for (var i = 0; i < str.length; i++) { var d = LETTERS.indexOf(str[i].toUpperCase()); if (d >= 0) out.push(d); }
    return out;
  }

  var api = { UP: UP, RIGHT: RIGHT, DOWN: DOWN, LEFT: LEFT, DX: DX, DY: DY, LETTERS: LETTERS, T: T, P: P,
              makeBoard: makeBoard, makeInitialState: makeInitialState, cloneState: cloneState, isSolved: isSolved,
              marblesRemaining: marblesRemaining, stars: stars, Engine: Engine, solve: solve, stateKey: stateKey,
              parseMoves: parseMoves };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.TiltCore = api;
})(typeof window !== 'undefined' ? window : this);
