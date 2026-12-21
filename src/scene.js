// The 3D view: builds a board's meshes and draws a run. Reads the simulation, never changes it.
import * as THREE from 'three';
import { CFG } from './config.js';
import { flame, setFlameState, updateFlames, disposeFlame } from '../vendor/3d_engine/flame.js';
import { createPace } from './pace.js';
import { BUDGETS } from '../vendor/3d_engine/budget.js';
const L = CFG.look, P = CFG.perf, rad = Math.PI / 180;

function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
const glowTex = () => canvasTex(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,190,110,1)'); r.addColorStop(0.35, 'rgba(255,120,40,.42)'); r.addColorStop(1, 'rgba(255,80,10,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
const coalTex = () => canvasTex(256, 128, (g, w, h) => { // cracks that glow, so you can see it roll
  g.fillStyle = '#ff7a22'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 46; i++) { const x = (i * 97) % w, y = (i * 53) % h, s = 9 + (i * 7) % 15; g.fillStyle = i % 3 ? '#8c1f08' : '#3a0d05'; g.beginPath(); for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283 + i, q = s * (0.7 + ((i * k * 13) % 7) / 14); g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q * 0.7); } g.fill(); }
  g.strokeStyle = '#ffe2a0'; g.lineWidth = 2; for (let i = 0; i < 12; i++) { g.beginPath(); g.moveTo((i * 71) % w, (i * 29) % h); g.lineTo((i * 71 + 34) % w, (i * 29 + 21) % h); g.stroke(); }
});
const slateTex = () => { const t = canvasTex(512, 512, (g, w) => { g.fillStyle = '#c9cfd0'; g.fillRect(0, 0, w, w); for (let i = 0; i < 1500; i++) { const v = 170 + (i * 37) % 80; g.fillStyle = `rgba(${v},${v + 4},${v + 6},.22)`; g.fillRect((i * 191) % w, (i * 83) % w, 20 + (i * 17) % 90, 1 + i % 3); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(0.25, 0.25); return t; };

export function createView(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(L.bg);
  const camera = new THREE.PerspectiveCamera(L.fov, 1, 0.1, 100);
  scene.add(new THREE.HemisphereLight(0xa8ccd6, 0x20282a, L.ambient)); const moon = new THREE.DirectionalLight(0xb8d8e6, L.moon); moon.position.set(-4, 9, -3); scene.add(moon);
  const tex = { glow: glowTex(), coal: coalTex(), slate: slateTex() }, box = new THREE.BoxGeometry(1, 1, 1);
  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...o });
  const mat = { floor: std(L.floor, { map: tex.slate, roughness: 0.62 }), wall: std(L.wall, { roughness: 0.8 }), top: std(L.wallTop, { roughness: 0.6 }), frame: std(L.frame, { roughness: 0.5 }), copper: std(L.copper, { metalness: 0.2, roughness: 0.4 }), well: new THREE.MeshBasicMaterial({ color: L.well, side: THREE.DoubleSide }), wellSide: std(0x1b2a2e, { side: THREE.BackSide }) };
  const glowMat = () => new THREE.MeshBasicMaterial({ map: tex.glow, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 });
  const table = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), std(L.table, { roughness: 0.95 })); table.rotation.x = -Math.PI / 2; table.position.y = -1.7; scene.add(table);

  const tiltGroup = new THREE.Group(); scene.add(tiltGroup);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(CFG.ball.r, 28, 20), new THREE.MeshStandardMaterial({ map: tex.coal, emissive: 0xffffff, emissiveMap: tex.coal, emissiveIntensity: 1.25, roughness: 0.9 })); tiltGroup.add(ball);
  const light = new THREE.PointLight(L.ember, L.emberLight, L.emberReach, 1.5); light.castShadow = true; light.shadow.mapSize.set(L.shadow, L.shadow); light.shadow.bias = -0.004; light.shadow.radius = 3; light.shadow.camera.near = 0.05; tiltGroup.add(light);
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7), glowMat()); halo.rotation.x = -Math.PI / 2; tiltGroup.add(halo);
  const N = 90, sp = { p: new Float32Array(N * 3), v: new Float32Array(N * 3), life: new Float32Array(N), i: 0 }, sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp.p, 3)); sp.p.fill(-99);
  const sparks = new THREE.Points(sg, new THREE.PointsMaterial({ map: tex.glow, color: 0xffb060, size: 0.13, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); sparks.frustumCulled = false; tiltGroup.add(sparks);
  const spark = (x, y, z, n, s) => { while (n--) { const i = sp.i++ % N, a = Math.random() * 6.283, v = s * Math.random(); sp.p.set([x, y, z], i * 3); sp.v.set([Math.cos(a) * v, 0.6 + Math.random() * s, Math.sin(a) * v], i * 3); sp.life[i] = 0.4 + Math.random() * 0.6; } };

  const full = Math.min(P.dprMax, window.devicePixelRatio || 1), low = Math.min(full, BUDGETS.phone.dpr), STAGES = [{ dpr: full, shadows: true }, { dpr: low, shadows: true }, { dpr: low, shadows: false }], pace = createPace(STAGES.length, P);
  let group = null, board = null, wicks = [], hearth = null, size = [1, 1], shake = 0, dpr = full, stage = 0, inset = L.insets.play; const q = new THREE.Quaternion(), ax = new THREE.Vector3(), last = { x: 0, y: 0 };
  const X = (x) => x - board.cols / 2, Z = (y) => y - board.rows / 2;

  function setBoard(b) {
    const old = group ? [...wicks, hearth].map((w) => w.flame) : []; // freed after the new ones exist, so their shaders are kept
    if (group) { tiltGroup.remove(group); group.traverse((m) => { if (m.isInstancedMesh) m.dispose(); if (m.geometry && m.geometry !== box && !m.userData.shared) m.geometry.dispose?.(); }); }
    board = b; group = new THREE.Group(); const add = (m, x, y, z, shadow) => { m.position.set(x, y, z); if (shadow) { m.castShadow = shadow > 1; m.receiveShadow = true; } group.add(m); return m; };
    const s = new THREE.Shape(); s.moveTo(X(0), Z(0)); s.lineTo(X(b.cols), Z(0)); s.lineTo(X(b.cols), Z(b.rows)); s.lineTo(X(0), Z(b.rows)); s.closePath();
    for (const p of b.wells) { const h = new THREE.Path(); h.absarc(X(p.x), Z(p.y), CFG.well.r, 0, Math.PI * 2, true); s.holes.push(h); }
    const fg = new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: false, curveSegments: 20 }); fg.rotateX(Math.PI / 2); add(new THREE.Mesh(fg, mat.floor), 0, 0, 0, 1);
    add(new THREE.Mesh(box, mat.well), 0, -L.wellDepth, 0).scale.set(b.cols, 0.02, b.rows);
    const m4 = new THREE.Matrix4(), side = new THREE.CylinderGeometry(CFG.well.r, CFG.well.r * 0.8, 0.8, 24, 1, true), rim = new THREE.TorusGeometry(CFG.well.r, 0.022, 8, 32); rim.rotateX(Math.PI / 2);
    for (const [g, m, y] of [[side, mat.wellSide, -0.4], [rim, mat.copper, 0.004]]) { const im = new THREE.InstancedMesh(g, m, b.wells.length); b.wells.forEach((p, i) => im.setMatrixAt(i, m4.makeTranslation(X(p.x), y, Z(p.y)))); group.add(im); }
    const iw = new THREE.InstancedMesh(box, mat.wall, b.walls.length), it = new THREE.InstancedMesh(box, mat.top, b.walls.length);
    b.walls.forEach((w, i) => { const cx = X((w.x0 + w.x1) / 2), cz = Z((w.y0 + w.y1) / 2), sx = w.x1 - w.x0, sz = w.y1 - w.y0; iw.setMatrixAt(i, m4.makeScale(sx, L.wallH, sz).setPosition(cx, L.wallH / 2, cz)); it.setMatrixAt(i, m4.makeScale(sx + 0.01, 0.03, sz + 0.01).setPosition(cx, L.wallH + 0.012, cz)); });
    iw.castShadow = iw.receiveShadow = true; group.add(iw, it);
    const f = 0.34, o = CFG.world.wall / 2; for (const [x, z, sx, sz] of [[0, Z(0) - o - f / 2, b.cols + 2 * (o + f), f], [0, Z(b.rows) + o + f / 2, b.cols + 2 * (o + f), f], [X(0) - o - f / 2, 0, f, b.rows + 2 * o], [X(b.cols) + o + f / 2, 0, f, b.rows + 2 * o]]) add(new THREE.Mesh(box, mat.frame), x, -0.42, z, 1).scale.set(sx, 2 * L.frameH + 0.72, sz);
    for (const x of [-1, 1]) for (const z of [-1, 1]) add(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.1, 20), mat.copper), x * (b.cols / 2 + o + f / 2), 0.56, z * (b.rows / 2 + o + f / 2));
    const spot = (p, r, kind) => {
      const disc = add(new THREE.Mesh(new THREE.CircleGeometry(r * 0.72, 28), new THREE.MeshStandardMaterial({ color: L.wickOff, emissive: L.wickOn, emissiveIntensity: 0, roughness: 0.5 })), X(p.x), 0.008, Z(p.y), 1); disc.rotation.x = -Math.PI / 2;
      const ring = add(new THREE.Mesh(new THREE.RingGeometry(r * 0.78, r, 32), mat.copper), X(p.x), 0.01, Z(p.y)); ring.rotation.x = -Math.PI / 2;
      const glow = add(new THREE.Mesh(new THREE.PlaneGeometry(r * 7, r * 7), glowMat()), X(p.x), 0.03, Z(p.y)); glow.rotation.x = -Math.PI / 2;
      const fl = flame(kind, { seed: p.x * 3 + p.y, light: false, holder: false }); fl.position.set(X(p.x), 0.06, Z(p.y)); setFlameState(fl, { on: 0, warn: 0 }, { snap: true }); group.add(fl);
      return { disc, glow, flame: fl, k: 0 };
    };
    wicks = b.wicks.map((p) => spot(p, 0.25, 'torch')); hearth = spot(b.hearth, 0.36, 'brazier');
    tiltGroup.add(group); old.forEach(disposeFlame); renderer.compile(scene, camera); for (const w of [...wicks, hearth]) w.flame.visible = false; // compiled now, not on the first lit wick
    last.x = b.start.x; last.y = b.start.y; ball.quaternion.identity(); fit();
  }
  function fit() {
    if (!board) return; const [w, h] = size; camera.aspect = w / h; const p = L.pitch * rad, v = new THREE.Vector3(), hx = board.cols / 2 + 0.45, hz = board.rows / 2 + 0.45, top = 1 - 2 * inset[0] / h, bot = -1 + 2 * inset[1] / h;
    camera.clearViewOffset(); camera.updateProjectionMatrix();
    for (let d = 5; d < 60; d += 0.2) {
      let lo = 9, hi = -9, wide = 0; camera.position.set(0, Math.cos(p) * d, Math.sin(p) * d); camera.lookAt(0, 0, 0); camera.updateMatrixWorld();
      for (const x of [-hx, hx]) for (const z of [-hz, hz]) { v.set(x, 0.4, z).project(camera); lo = Math.min(lo, v.y); hi = Math.max(hi, v.y); wide = Math.max(wide, Math.abs(v.x)); }
      if (wide < 1 / L.margin && hi - lo < (top - bot) / 1.02) { camera.setViewOffset(w, h, 0, ((top + bot) / 2 - (hi + lo) / 2) * h / 2, w, h); camera.updateMatrixWorld(); return; }
    }
  }
  return {
    renderer, setBoard, spark: (x, y, n = 12, s = 1.6) => spark(X(x), 0.2, Z(y), n, s), shake: (v) => { shake = Math.max(shake, v); },
    /** Feed each frame's length (ms); src/pace.js answers with a quality stage. */
    pace(ms) {
      const n = pace(ms); if (n === stage) return; stage = n; const st = STAGES[n]; dpr = st.dpr; light.castShadow = st.shadows; renderer.setPixelRatio(dpr); renderer.setSize(...size, false);
    },
    stats: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, dpr, geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures }),
    frameFor(k) { inset = L.insets[k]; fit(); },
    resize(w, h) { size = [w, h]; renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); fit(); },
    draw(run, tilt, dt, t) {
      tiltGroup.rotation.set(tilt.y * rad * CFG.tilt.visual, 0, -tilt.x * rad * CFG.tilt.visual); shake *= Math.exp(-dt * 10); tiltGroup.position.y = -shake * 0.12 * Math.abs(Math.sin(t * 50));
      const falling = run.state === 'fall', k = falling ? run.stateT / CFG.fall.time : 0, y = CFG.ball.r - k * k * 1.4, dx = run.x - last.x, dy = run.y - last.y, d = Math.hypot(dx, dy);
      if (d > 1e-5 && d < 0.6) ball.quaternion.premultiply(q.setFromAxisAngle(ax.set(dy / d, 0, -dx / d), d / CFG.ball.r));
      last.x = run.x; last.y = run.y; const fl = 1 + 0.07 * Math.sin(t * 13) + 0.05 * Math.sin(t * 29);
      ball.position.set(X(run.x), y, Z(run.y)); light.position.set(X(run.x), y + 0.6, Z(run.y)); light.intensity = L.emberLight * fl * (1 - 0.9 * k); halo.position.set(X(run.x), 0.035, Z(run.y)); halo.material.opacity = 0.75 * fl * (1 - k);
      if (!falling && Math.random() < 0.12 + d * 6) spark(ball.position.x, 0.25, ball.position.z, 1, 0.35);
      const step = (w, on, pulse = 0) => { w.k += (on - w.k) * Math.min(1, dt * 5); w.disc.material.emissiveIntensity = w.k * (1.3 + pulse); w.glow.material.opacity = w.k * (0.8 + pulse * 0.4); };
      wicks.forEach((w, i) => { step(w, run.lit[i] ? 1 : 0); if (run.lit[i]) w.flame.visible = true; setFlameState(w.flame, { on: run.lit[i] ? 1 : 0, warn: 0 }); });
      const open = run.lit.every(Boolean); step(hearth, open ? 1 : 0, open ? 0.5 + 0.5 * Math.sin(t * 5) : 0); if (run.state === 'won') hearth.flame.visible = true; setFlameState(hearth.flame, { on: run.state === 'won' ? 1 : 0, warn: 0 });
      for (let i = 0; i < N; i++) { if (sp.life[i] <= 0) continue; sp.life[i] -= dt; if (sp.life[i] <= 0) { sp.p[i * 3 + 1] = -99; continue; } for (let c = 0; c < 3; c++) sp.p[i * 3 + c] += sp.v[i * 3 + c] * dt; sp.v[i * 3 + 1] -= 1.2 * dt; } sg.attributes.position.needsUpdate = true;
      updateFlames(t, dt, renderer); renderer.render(scene, camera);
    },
  };
}
