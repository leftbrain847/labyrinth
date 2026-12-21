import test from 'node:test'; import assert from 'node:assert/strict';
import { CFG } from '../src/config.js'; import { makeBoard, solvable, flood } from '../src/maze.js';
import { newRun, advance, total } from '../src/physics.js'; import { gravity, pose, boardTilt } from '../src/tilt_math.js';
import { checkVendor } from '../vendor/3d_engine/check_vendor.mjs'; import { buildPage } from '../scripts/build.mjs'; import { fileURLToPath } from 'node:url';
const all = [...CFG.boards, ...Array.from({ length: 12 }, (_, i) => ({ ...CFG.endless, seed: CFG.endless.seed + i }))];
test('every board is solvable and has what it promises', () => { for (const s of all) { const b = makeBoard(s); assert.ok(solvable(b)); assert.equal(b.wicks.length, s.wicks); assert.equal(b.wells.length, s.wells, s.name); } });
test('same seed, same board', () => assert.deepEqual(makeBoard(CFG.boards[2]), makeBoard(CFG.boards[2])));
export function play(b, limit = 240) { // a bot that only tilts the board, with the real physics
  const run = newRun(b); let goal = null, f;
  while (run.t < limit && run.state !== 'won') {
    const i = run.lit.indexOf(false), key = i < 0 ? 'h' : i;
    if (key !== goal) { goal = key; f = flood(b, i < 0 ? b.hearth : b.wicks[i], 20, 0.06, 0.03); }
    let n = f.id(run), best = n;
    if (f.dist[n] < 0) { let m = 1e9; for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) { const k = n + dy * f.W + dx; if (f.dist[k] >= 0 && dx * dx + dy * dy < m) { m = dx * dx + dy * dy; best = k; } } }
    for (let s = 0; s < 5; s++) for (const k of [best + 1, best - 1, best + f.W, best - f.W]) if (f.dist[k] >= 0 && f.dist[k] < f.dist[best]) { best = k; break; }
    const tx = (best % f.W) / f.per, ty = Math.floor(best / f.W) / f.per, c = (p, v) => Math.max(-CFG.tilt.max, Math.min(CFG.tilt.max, p * 45 - v * 16));
    advance(run, { x: c(tx - run.x, run.vx), y: c(ty - run.y, run.vy) }, 1 / 60);
  }
  return run;
}
test('a bot wins every ladder board by tilting alone', () => { for (const s of CFG.boards) { const r = play(makeBoard(s)); assert.equal(r.state, 'won', s.name); console.log(s.name, total(r).toFixed(1), 'falls', r.falls); } });
test('the ember never leaves the board or sinks into a wall', () => { const b = makeBoard(CFG.boards[7]), r = newRun(b); let a = 0; for (let i = 0; i < 6000; i++) { if (i % 40 === 0) a += 2.1; advance(r, { x: 14 * Math.cos(a), y: 14 * Math.sin(a) }, 1 / 60); assert.ok(r.x > 0.2 && r.y > 0.2 && r.x < b.cols - 0.2 && r.y < b.rows - 0.2); } });
test('a fall costs time and goes back to the last lit wick', () => { const b = makeBoard(CFG.boards[0]), r = newRun(b); r.x = b.wells[0].x; r.y = b.wells[0].y; assert.equal(advance(r, { x: 0, y: 0 }, 0.02)[0].type, 'fall'); for (let i = 0; i < 60; i++) advance(r, { x: 0, y: 0 }, 1 / 60); assert.equal(r.x, b.start.x); assert.equal(r.penalty, CFG.fall.penalty); });
test('tilt: right side down rolls right, near side down rolls near, from any hold', () => {
  for (const hold of [0, 35, 60]) { const L = pose(gravity(hold, 0)); assert.ok(boardTilt(pose(gravity(hold, 12)), L).x > 2); assert.ok(boardTilt(pose(gravity(hold + 12, 0)), L).y > 5); assert.ok(boardTilt(pose(gravity(hold - 12, 0)), L).y < -5); assert.equal(Math.abs(boardTilt(L, L).x), 0); }
});
test('every well is a whole hole: inside the board and clear of its neighbours, so the floor can be cut', () => {
  for (const s of all) { const b = makeBoard(s), r = CFG.well.r; for (const [i, p] of b.wells.entries()) { assert.ok(p.x > r && p.y > r && p.x < b.cols - r && p.y < b.rows - r, s.name); for (const q of b.wells.slice(i + 1)) assert.ok(Math.hypot(p.x - q.x, p.y - q.y) > 2 * r, s.name); } }
});
test('the vendored engine copy is untouched', () => assert.deepEqual(checkVendor(fileURLToPath(new URL('../vendor/3d_engine/', import.meta.url))).problems, []));
test('the built page is one self-contained file', async () => { const html = await buildPage(); assert.ok(!/<script[^>]+src=/.test(html)); assert.ok(!/importmap/.test(html)); assert.ok(html.length < 1_000_000, `${html.length}`); });
