// The ember on the tilting board. Pure: no DOM, no three.js. tilt = { x, y } in degrees (+x right side down, +y near side down).
import { CFG } from './config.js';
const rad = Math.PI / 180;
export function newRun(board) { return { board, x: board.start.x, y: board.start.y, vx: 0, vy: 0, t: 0, falls: 0, penalty: 0, lit: board.wicks.map(() => false), check: { ...board.start }, state: 'roll', stateT: 0, well: null, acc: 0, hit: 0 }; }

/** Advance dt seconds; returns the events that happened: wick, open, hit, fall, back, win. */
export function advance(run, tilt, dt) {
  const ev = []; run.acc = Math.min(0.1, run.acc + dt);
  while (run.acc >= CFG.world.step) { run.acc -= CFG.world.step; tick(run, tilt, CFG.world.step, ev); }
  return ev;
}
function tick(s, tilt, h, ev) {
  if (s.state === 'won') return;
  s.t += h;
  if (s.state === 'fall') {
    s.stateT += h; const k = Math.min(1, h * 14); s.x += (s.well.x - s.x) * k; s.y += (s.well.y - s.y) * k;
    if (s.stateT >= CFG.fall.time) { s.x = s.check.x; s.y = s.check.y; s.vx = s.vy = 0; s.state = 'roll'; ev.push({ type: 'back' }); }
    return;
  }
  const B = CFG.ball, g = CFG.world.gravity * B.roll;
  s.vx += g * Math.sin(tilt.x * rad) * h; s.vy += g * Math.sin(tilt.y * rad) * h;
  for (const p of s.board.wells) { // the lip of a well leans in
    const dx = p.x - s.x, dy = p.y - s.y, d = Math.hypot(dx, dy), R = CFG.well.r * CFG.well.pullAt;
    if (d < CFG.well.r * CFG.well.dropAt) { s.state = 'fall'; s.stateT = 0; s.well = p; s.falls++; s.penalty += CFG.fall.penalty; ev.push({ type: 'fall', x: p.x, y: p.y }); return; }
    if (d < R) { s.vx += dx / d * CFG.well.pull * h; s.vy += dy / d * CFG.well.pull * h; }
  }
  const f = Math.exp(-B.friction * h); s.vx *= f; s.vy *= f;
  const sp = Math.hypot(s.vx, s.vy); if (sp > B.maxSpeed) { s.vx *= B.maxSpeed / sp; s.vy *= B.maxSpeed / sp; }
  s.x += s.vx * h; s.y += s.vy * h;
  for (const w of s.board.walls) {
    const nx = Math.min(w.x1, Math.max(w.x0, s.x)), ny = Math.min(w.y1, Math.max(w.y0, s.y)); let dx = s.x - nx, dy = s.y - ny, d = Math.hypot(dx, dy);
    if (d >= B.r || d === 0) continue;
    dx /= d; dy /= d; s.x = nx + dx * B.r; s.y = ny + dy * B.r;
    const vn = s.vx * dx + s.vy * dy; if (vn >= 0) continue;
    const e = vn < -0.5 ? B.bounce : 0; s.vx -= (1 + e) * vn * dx; s.vy -= (1 + e) * vn * dy;
    if (vn < -0.7) ev.push({ type: 'hit', power: Math.min(1, -vn / 5), x: nx, y: ny });
  }
  s.board.wicks.forEach((p, i) => {
    if (s.lit[i] || Math.hypot(p.x - s.x, p.y - s.y) > CFG.wick.r) return;
    s.lit[i] = true; s.check = { ...p }; ev.push({ type: 'wick', i }); if (s.lit.every(Boolean)) ev.push({ type: 'open' });
  });
  if (s.lit.every(Boolean) && Math.hypot(s.board.hearth.x - s.x, s.board.hearth.y - s.y) < CFG.hearth.r) { s.state = 'won'; ev.push({ type: 'win' }); }
}
export const total = (run) => run.t + run.penalty;
