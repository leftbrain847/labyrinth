// Boards from a seed. Pure data. Cell (c, r) has its middle at (c + .5, r + .5); y grows toward the player.
import { CFG } from './config.js';
export function rng(seed) { let a = (seed * 2654435761) >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const D = [[1, 0], [0, 1], [-1, 0], [0, -1]];

export function distances(open, cols, rows, from) {
  const d = new Array(cols * rows).fill(-1), q = [from]; d[from] = 0;
  for (const i of q) for (let k = 0; k < 4; k++) if (open[i][k]) { const j = i + D[k][0] + D[k][1] * cols; if (d[j] < 0) { d[j] = d[i] + 1; q.push(j); } }
  return d;
}

export function makeBoard(spec) {
  for (let n = 0; n < 60; n++) { const b = attempt(spec, spec.seed + n * 7919); if (b && solvable(b)) return b; }
  throw new Error(`no solvable board for ${spec.name}`);
}

function attempt({ name, cols, rows, loops, wells, wicks, seed }, s) {
  const R = rng(s), N = cols * rows, at = (c, r) => r * cols + c, open = Array.from({ length: N }, () => [0, 0, 0, 0]);
  const inside = (c, r) => c >= 0 && r >= 0 && c < cols && r < rows;
  const join = (i, k) => { const j = i + D[k][0] + D[k][1] * cols; open[i][k] = 1; open[j][(k + 2) % 4] = 1; return j; };
  const start = at(0, rows - 1), seen = new Set([start]), stack = [start];
  while (stack.length) { // a carved tree ...
    const i = stack[stack.length - 1], c = i % cols, r = (i / cols) | 0;
    const go = [0, 1, 2, 3].filter((k) => inside(c + D[k][0], r + D[k][1]) && !seen.has(at(c + D[k][0], r + D[k][1])));
    if (!go.length) { stack.pop(); continue; }
    const j = join(i, go[(R() * go.length) | 0]); seen.add(j); stack.push(j);
  }
  for (let n = 0, t = 0; n < loops && t < 400; t++) { // ... plus a few loops, so there is always a choice of way
    const i = (R() * N) | 0, k = (R() * 2) | 0, c = i % cols, r = (i / cols) | 0;
    if (inside(c + D[k][0], r + D[k][1]) && !open[i][k]) { join(i, k); n++; }
  }
  const d = distances(open, cols, rows, start), far = d.indexOf(Math.max(...d)), mid = (i) => ({ x: i % cols + 0.5, y: ((i / cols) | 0) + 0.5 });
  const taken = new Set([start, far]), lit = [];
  while (lit.length < wicks) { // wicks spread out: each the best of a few tries, furthest from the others
    let best = -1, score = -1;
    for (let t = 0; t < 14; t++) {
      const i = (R() * N) | 0; if (taken.has(i)) continue; const p = mid(i);
      const m = Math.min(...[start, far, ...lit].map((j) => Math.hypot(mid(j).x - p.x, mid(j).y - p.y)));
      if (m > score) { score = m; best = i; }
    }
    if (best < 0) continue; taken.add(best); lit.push(best);
  }
  const pits = [];
  for (let t = 0; pits.length < wells && t < 900; t++) { // wells hug one wall of a cell, so a careful roll gets past
    const i = (R() * N) | 0; if (taken.has(i)) continue;
    const shut = [0, 1, 2, 3].filter((k) => !open[i][k]); if (!shut.length) continue;
    const k = shut[(R() * shut.length) | 0], p = mid(i), o = CFG.well.offset; taken.add(i);
    pits.push({ x: p.x + D[k][0] * o, y: p.y + D[k][1] * o });
  }
  return { name, cols, rows, seed: s, open, start: mid(start), hearth: mid(far), wicks: lit.map(mid), wells: pits, walls: wallsOf(open, cols, rows) };
}

/** Walls as axis-aligned boxes { x0, y0, x1, y1 }, straight runs merged. The outer frame is included. */
export function wallsOf(open, cols, rows, t = CFG.world.wall / 2) {
  const out = [];
  for (let y = 0; y <= rows; y++) for (let c = 0; c < cols; c++) {
    const has = (x) => x < cols && (y === 0 || y === rows || !open[(y - 1) * cols + x][1]);
    if (has(c)) { const a = c; while (has(c + 1)) c++; out.push({ x0: a - t, y0: y - t, x1: c + 1 + t, y1: y + t }); }
  }
  for (let x = 0; x <= cols; x++) for (let r = 0; r < rows; r++) {
    const has = (y) => y < rows && (x === 0 || x === cols || !open[y * cols + x - 1][0]);
    if (has(r)) { const a = r; while (has(r + 1)) r++; out.push({ x0: x - t, y0: a - t, x1: x + t, y1: r + 1 + t }); }
  }
  return out;
}

/** Where the ball's middle may be, on a fine grid: clear of walls and of every well's edge. */
export function flood(b, from, per = 20, clear = 0.03, gap = 0) {
  const W = b.cols * per + 1, H = b.rows * per + 1, bad = new Uint8Array(W * H), r = CFG.ball.r, q = CFG.well.r + clear;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const x = i / per, y = j / per;
    bad[j * W + i] = b.walls.some((w) => Math.hypot(x - Math.min(w.x1, Math.max(w.x0, x)), y - Math.min(w.y1, Math.max(w.y0, y))) < r + gap - 1e-6) || b.wells.some((p) => Math.hypot(x - p.x, y - p.y) < q) ? 1 : 0;
  }
  const id = (p) => Math.round(p.y * per) * W + Math.round(p.x * per), dist = new Int32Array(W * H).fill(-1), Q = [id(from)]; dist[Q[0]] = 0;
  for (const i of Q) for (const n of [i + 1, i - 1, i + W, i - W]) if (n >= 0 && n < W * H && !bad[n] && dist[n] < 0) { dist[n] = dist[i] + 1; Q.push(n); }
  return { dist, id, W, H, per };
}
export function solvable(b) { const f = flood(b, b.start); return [...b.wicks, b.hearth].every((p) => f.dist[f.id(p)] >= 0); }
