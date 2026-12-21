// Headless play-test: loads the page, plays board 1 with real pointer drags, walks the family screens. node tests/play.mjs <out dir>
import { createRequire } from 'node:module'; import { readFileSync, existsSync } from 'node:fs'; import { extname, resolve } from 'node:path';
import { flood } from '../src/maze.js';
const pw = createRequire('/opt/node22/lib/node_modules/')('playwright'), ROOT = resolve(import.meta.dirname, '..'), out = process.argv[2] || '/tmp', M = { '.html': 'text/html', '.js': 'text/javascript' };
const br = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), pg = await br.newPage({ viewport: { width: 430, height: 932 } }), errs = [];
pg.on('pageerror', (e) => errs.push(String(e))); pg.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await pg.route('**/*', (r) => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = ROOT + p; existsSync(f) ? r.fulfill({ body: readFileSync(f), contentType: M[extname(f)] }) : r.fulfill({ status: 204, body: '' }); });
await pg.goto('http://emberwell.test/'); await pg.waitForFunction(() => window.__game, null, { timeout: 30000 }).catch(() => { throw new Error(errs.join('\n')); });
const step = (n, draw) => pg.evaluate(([n]) => { const g = window.__game; window.__ms ??= 16; const d = g.G; for (let i = 0; i < n; i++) g.frame(window.__ms += 16.7); const r = d.run; return { x: r.x, y: r.y, vx: r.vx, vy: r.vy, lit: r.lit, state: r.state, t: r.t, falls: r.falls, screen: d.screen }; }, [n]);
await step(3); await pg.screenshot({ path: `${out}/1_title.png` });
await pg.click('text=Use phone tilt'); await pg.waitForTimeout(1300); console.log('tilt here:', await pg.textContent('#note'));
await pg.click('button.go'); const b = await pg.evaluate(() => { const { walls, wells, wicks, hearth, start, cols, rows } = window.__game.G.run.board; return { walls, wells, wicks, hearth, start, cols, rows }; });
let s = await step(1), goal, f, shot = 0; await pg.mouse.move(215, 500); await pg.mouse.down();
for (let n = 0; n < 2600 && s.screen === 'play'; n++) {
  const i = s.lit.indexOf(false); if (i !== goal) { goal = i; f = flood(b, i < 0 ? b.hearth : b.wicks[i], 20, 0.06, 0.03); if (i === 1 && !shot++) await pg.screenshot({ path: `${out}/2_play.png` }); }
  let a = f.id(s), k = a; if (f.dist[a] < 0) { let m = 1e9; for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) { const j = a + dy * f.W + dx; if (f.dist[j] >= 0 && dx * dx + dy * dy < m) { m = dx * dx + dy * dy; k = j; } } } for (let q = 0; q < 5; q++) for (const j of [k + 1, k - 1, k + f.W, k - f.W]) if (f.dist[j] >= 0 && f.dist[j] < f.dist[k]) { k = j; break; }
  const c = (p, v) => Math.max(-95, Math.min(95, (p * 34 - v * 13) * 95 / 14)); await pg.mouse.move(215 + c(k % f.W / f.per - s.x, s.vx), 500 + c(Math.floor(k / f.W) / f.per - s.y, s.vy)); s = await step(2);
}
await pg.mouse.up(); console.log('board 1:', JSON.stringify(s)); await step(5); await pg.screenshot({ path: `${out}/3_done.png` });
await pg.evaluate(() => { window.__game.solo(5); window.__game.G.run.lit.fill(true, 0, 3); }); await step(60); console.log('board 6 cost:', JSON.stringify(await pg.evaluate(() => window.__game.view.stats()))); await pg.screenshot({ path: `${out}/4_board6.png` });
// a win, then pause and a hidden page inside the win delay: it must finish that board and never the next one
const late = await pg.evaluate(() => { const g = window.__game, d = g.G; g.solo(0); d.run.lit.fill(true); d.run.x = d.run.board.hearth.x; d.run.y = d.run.board.hearth.y; g.frame(window.__ms += 16.7); document.getElementById('pause').click(); const held = d.screen; g.solo(1); for (let i = 0; i < 90; i++) g.frame(window.__ms += 16.7); return { held, screen: d.screen, state: d.run.state }; });
console.log('pause during a win:', JSON.stringify(late)); if (late.held !== 'play' || late.screen !== 'play') errs.push('a win leaked into the next board');
await pg.click('#pause'); await pg.click('text=Home'); await pg.click('text=Family night'); await pg.click('text=More players'); await step(2); await pg.screenshot({ path: `${out}/5_family.png` }); await pg.click('text=Start'); await step(2); console.log('handoff:', await pg.textContent('h2'));
console.log('errors:', errs.length ? errs : 'none'); await br.close(); if (errs.length || s.screen !== 'done') process.exit(1);
