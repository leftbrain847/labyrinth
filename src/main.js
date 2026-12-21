// The game: screens, turns and the frame loop.
import { CFG } from './config.js';
import { makeBoard } from './maze.js';
import { newRun, advance, total } from './physics.js';
import { createView } from './scene.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { readSaved } from './saved.js';

const $ = (id) => document.getElementById(id), KEY = 'emberwell_v1', fmt = (s) => (s >= 60 ? `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}` : s.toFixed(1));
const save = readSaved((() => { try { return localStorage.getItem(KEY); } catch { return null; } })());
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* private mode: play on without saving */ } };
const canvas = $('c'), view = createView(canvas), input = createInput(canvas), sound = createAudio();
const G = { screen: 'title', index: 0, run: null, family: null, tilt: { x: 0, y: 0 }, wait: 0 };
input.sense = save.sense; sound.on = save.sound;

const specOf = (i) => CFG.boards[i] || { ...CFG.endless, name: `${CFG.endless.name} ${i - CFG.boards.length + 1}`, seed: CFG.endless.seed + i };
function load(i) { G.index = i; G.wait = 0; G.run = newRun(makeBoard(specOf(i))); view.setBoard(G.run.board); }

/** Build a screen from data: [tag, text, { class, id, on, ...}] or a ready element. */
function show(name, items) {
  G.screen = name; G.still = 0; $('hud').hidden = name !== 'play'; const s = $('sheet'); s.hidden = !items; if (!items) return;
  const make = (it) => { if (it instanceof Node) return it; const [tag, body, o = {}] = it, e = document.createElement(tag); for (const [k, v] of Object.entries(o)) if (k === 'on') e.onclick = v; else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v); if (Array.isArray(body)) e.append(...body.map(make)); else if (body != null) e.textContent = body; return e; };
  s.replaceChildren(...items.filter(Boolean).map(make)); s.scrollTop = 0;
}
const go = (t, on) => ['button', t, { className: 'go', on }], btn = (t, on) => ['button', t, { on }], row = (...a) => ['div', a, { className: 'row' }];

let note = '';
function title() {
  G.family = null; load(Math.min(save.done, CFG.boards.length - 1)); view.frameFor('title'); G.run.lit.fill(true); // the title shows the board lit
  show('title', [['h1', 'Emberwell'], ['p', 'Roll the ember. Light every wick, then find the hearth. Mind the wells.', { className: 'soft' }],
    go(save.done ? `Play board ${save.done + 1}` : 'Play', () => solo(save.done)), row(btn('Family night', family), btn('All boards', boards)),
    btn(input.mode === 'tilt' ? 'Tilt is on. Switch to drag' : 'Use phone tilt', toggleTilt), row(btn('Settings', () => settings(title)), btn('How to play', how)), ['p', note, { className: 'soft', id: 'note', role: 'status' }]]);
}
async function toggleTilt() {
  sound.start(); if (input.mode === 'tilt') { input.useDrag(); note = 'Drag anywhere on the board to tip it.'; } else { $('note').textContent = 'Checking the sensors…'; note = await input.useTilt() ? 'Tilt is on. Hold the phone how you like, and that becomes level.' : 'This view gives no motion readings. Drag works here; for tilt, open the page in your phone’s browser and allow motion.'; }
  if (G.screen === 'title') title(); else tiltHud();
}
function tiltHud() { const on = input.mode === 'tilt'; $('level').hidden = !on; $('hint').textContent = on ? '' : 'Drag to tip'; }
const how = () => show('how', [['h2', 'How to play'], ['p', 'Tip the board and the ember rolls downhill. With tilt on, move the phone. Otherwise drag from anywhere: the further you drag, the steeper the board.'], ['p', 'Every wick you light is also a safe spot. Fall in a well and you restart from the last one, with 3 seconds added.'], ['p', 'The hearth glows when every wick is lit. Roll in to finish.'], go('Got it', title)]);
function boards() { show('boards', [['h2', 'All boards'], ['p', 'Best times are kept on this phone.', { className: 'soft' }], ['div', Array.from({ length: Math.max(CFG.boards.length, save.done + 1) }, (_, i) => ['button', save.best[i] ? `${i + 1} · ${fmt(save.best[i])}` : `${i + 1}`, { on: () => solo(i), disabled: i > save.done, title: specOf(i).name }]), { className: 'picks' }], btn('Back', title)]); }
function settings(back) {
  const range = document.createElement('input'); Object.assign(range, { type: 'range', id: 'sense', min: 0.5, max: 1.8, step: 0.1, value: save.sense }); range.oninput = () => { input.sense = save.sense = +range.value; store(); };
  show('settings', [['h2', 'Settings'], ['div', [['label', [['span', 'Tilt sensitivity'], range]], ['div', [['span', 'Sound'], btn(save.sound ? 'On' : 'Off', () => { sound.on = save.sound = !save.sound; store(); settings(back); })], { className: 'r' }]], { className: 'list' }], go('Done', back)]);
}

function begin() { view.frameFor('play'); sound.start(); input.zero(); input.level(); show('play'); $('name').textContent = G.family ? G.family.players[G.family.turn].name : G.run.board.name; tiltHud(); status(); }
function solo(i) { G.family = null; load(i); begin(); }
function status() { const n = G.run.lit.filter(Boolean).length, w = G.run.lit.length; $('sub').textContent = n === w ? 'The hearth is open' : `${n} of ${w} wicks lit`; }

function family() {
  const F = CFG.family, fields = Array.from({ length: save.count }, (_, i) => { const e = document.createElement('input'); Object.assign(e, { type: 'text', id: `p${i}`, maxLength: 14, value: save.names[i], ariaLabel: `Name of player ${i + 1}` }); e.oninput = () => { save.names[i] = e.value; store(); }; return e; });
  const count = (d) => () => { save.count = Math.max(F.min, Math.min(F.max, save.count + d)); store(); family(); };
  show('family', [['h2', 'Family night'], ['p', `${F.boards.length} boards. Everyone plays the same board, then pass the phone. Lowest total time wins.`, { className: 'soft' }], ['div', fields, { className: 'list' }], row(btn('Fewer players', count(-1)), btn('More players', count(1))),
    go('Start', () => { G.family = { round: 0, turn: 0, players: save.names.slice(0, save.count).map((n, i) => ({ name: n.trim() || F.names[i], times: [] })) }; pass(); }), btn('Back', title)]);
}
function pass() { const f = G.family, p = f.players[f.turn]; load(CFG.family.boards[f.round]); show('pass', [['p', `Board ${f.round + 1} of ${CFG.family.boards.length}: ${G.run.board.name}`, { className: 'soft' }], ['h2', `Pass the phone to ${p.name}`], go(`I’m ${p.name}, go`, begin), btn('End the game', title)]); }
function standings() {
  const f = G.family, sum = (p) => p.times.reduce((a, b) => a + b, 0), list = [...f.players].sort((a, b) => sum(a) - sum(b)), over = f.round >= CFG.family.boards.length;
  show('standings', [['h2', over ? `${list[0].name} wins` : `After board ${f.round}`], ['div', list.map((p, i) => ['div', [['span', `${i + 1}. ${p.name}`], ['span', fmt(sum(p))]], { className: i ? 'r' : 'r win' }]), { className: 'list' }], over ? go('Play again', family) : go('Next board', pass), btn(over ? 'Home' : 'End the game', title)]);
}
function finish() {
  const t = total(G.run), extra = G.run.falls ? `, with ${G.run.falls} ${G.run.falls === 1 ? 'fall' : 'falls'}` : '';
  if (G.family) { const f = G.family, last = f.turn === f.players.length - 1; f.players[f.turn].times.push(t); f.turn = last ? 0 : f.turn + 1; if (last) f.round++; return show('done', [['h2', fmt(t)], ['p', `Home by the fire${extra}.`], go(last ? 'See the standings' : 'Next player', last ? standings : pass)]); }
  const i = G.index, old = save.best[i], best = !old || t < old; if (best) save.best[i] = t; save.done = Math.max(save.done, i + 1); store();
  show('done', [['h2', fmt(t)], ['p', `${G.run.board.name} is lit${extra}. ${best ? 'That’s your best time.' : `Your best is ${fmt(old)}.`}`], go('Next board', () => solo(i + 1)), row(btn('Play again', () => solo(i)), btn('Home', title))]);
}
// A won board can't be paused: it finishes by itself a second later.
function pause() { if (G.screen !== 'play' || G.run.state === 'won') return; sound.roll(0); show('paused', [['h2', 'Paused'], go('Keep rolling', () => { sound.start(); input.zero(); input.level(); show('play'); }), G.family ? null : btn('Restart board', () => solo(G.index)), row(btn('Settings', () => settings(() => { show('play'); pause(); })), btn('Home', title))]); }
$('pause').onclick = pause; $('level').onclick = () => { input.level(); $('hint').textContent = 'Level set'; }; document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

const on = {
  wick: (e) => { const p = G.run.board.wicks[e.i]; sound.wick(G.run.lit.filter(Boolean).length - 1); view.spark(p.x, p.y, 22, 2); status(); $('hint').textContent = ''; }, open: () => sound.open(), hit: (e) => { sound.hit(e.power); view.spark(e.x, e.y, 3, 0.8); view.shake(e.power * 0.5); },
  fall: () => { sound.fall(); $('hint').textContent = `+${CFG.fall.penalty} seconds`; }, back: () => { $('hint').textContent = ''; input.zero(); }, win: () => { sound.win(); sound.roll(0); const h = G.run.board.hearth; view.spark(h.x, h.y, 60, 3); G.wait = 1.1; },
};
let prev = 0, drawn = 0;
export function frame(ms) {
  const dt = Math.min(0.05, (ms - prev) / 1000 || 0), t = ms / 1000; prev = ms;
  if (G.screen === 'play') {
    G.tilt = input.value(dt); for (const e of advance(G.run, G.tilt, dt)) on[e.type]?.(e);
    if (G.run.state === 'roll') sound.roll(Math.hypot(G.run.vx, G.run.vy)); $('time').textContent = fmt(total(G.run)); if (G.wait > 0 && (G.wait -= dt) <= 0) finish();
  } else if (G.screen === 'title') G.tilt = { x: 5 * Math.sin(t * 0.7), y: 4 * Math.cos(t * 0.5) }; else { G.tilt.x *= 0.92; G.tilt.y *= 0.92; }
  // play draws every frame, the title at idleFps, and any other screen only until it settles: a paused game costs nothing
  const P = CFG.perf; G.still += dt; if (G.screen === 'play') view.pace(ms - drawn); else if (G.screen === 'title' ? ms - drawn < 1000 / P.idleFps - 2 : G.still > P.settle) return;
  view.draw(G.run, G.tilt, Math.min(0.05, (ms - drawn) / 1000), t); drawn = ms;
}
const resize = () => { view.resize(innerWidth, innerHeight); G.still = 0; };
addEventListener('resize', resize);
title(); resize();
if (location.hostname === 'emberwell.test') window.__game = { view, G, frame, solo, input, CFG }; // the headless play-test drives frames itself
else requestAnimationFrame(function loop(ms) { frame(ms); requestAnimationFrame(loop); });
