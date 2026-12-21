// Board tilt from the phone's sensors, a drag, or the arrow keys. value() eases toward the latest one.
import { CFG } from './config.js';
import { gravity, pose, boardTilt } from './tilt_math.js';
export function createInput(el) {
  const s = { mode: 'drag', level: null, pose: null, seen: 0, sense: 1, drag: null, keys: new Set(), x: 0, y: 0 }, T = CFG.tilt;
  const angle = () => screen.orientation?.angle ?? window.orientation ?? 0;
  const onOri = (e) => { if (e.beta == null || e.gamma == null) return; s.seen = performance.now(); s.pose = pose(gravity(e.beta, e.gamma, angle())); s.level ||= s.pose; };
  // Read at load, so nothing slow sits between the tap and iOS's own prompt.
  let perms = null, motion = null; Promise.resolve(window.claude?.use?.('permissions')).then(async (p) => { perms = p || null; motion = await p?.state?.('motion'); }).catch(() => {});
  el.addEventListener('pointerdown', (e) => { el.setPointerCapture(e.pointerId); if (s.drag) return; s.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }; });
  el.addEventListener('pointermove', (e) => { if (s.drag?.id === e.pointerId) { s.drag.dx = e.clientX - s.drag.x; s.drag.dy = e.clientY - s.drag.y; } });
  for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, (e) => { if (s.drag?.id === e.pointerId) s.drag = null; });
  const K = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  addEventListener('keydown', (e) => { if (K[e.key] && e.target.tagName !== 'INPUT') { s.keys.add(e.key); e.preventDefault(); } }); addEventListener('keyup', (e) => s.keys.delete(e.key)); addEventListener('blur', () => s.keys.clear());
  return {
    get mode() { return s.mode; }, set sense(v) { s.sense = v; },
    /** Ask for the sensors (from a tap). True once real readings arrive; otherwise dragging stays on. */
    async useTilt() {
      try {
        if (perms) { if (motion === 'unavailable') return false; if (motion !== 'granted') await perms.request(['motion']); }
        const D = window.DeviceOrientationEvent; if (!D) return false;
        if (D.requestPermission && await D.requestPermission() !== 'granted') return false;
        s.seen = 0; addEventListener('deviceorientation', onOri); await new Promise((r) => setTimeout(r, 1000));
        if (!s.seen) { removeEventListener('deviceorientation', onOri); return false; }
        s.mode = 'tilt'; return true;
      } catch { return false; }
    },
    useDrag() { removeEventListener('deviceorientation', onOri); s.mode = 'drag'; s.pose = null; },
    level() { s.level = s.pose; },
    zero() { s.x = s.y = 0; s.drag = null; },
    value(dt) {
      let x = 0, y = 0; const c = (v) => Math.max(-T.max, Math.min(T.max, v));
      if (s.drag) { x = c(s.drag.dx / T.dragPx * T.max); y = c(s.drag.dy / T.dragPx * T.max); }
      else if (s.keys.size) for (const k of s.keys) { x += K[k][0] * T.keyDeg; y += K[k][1] * T.keyDeg; }
      else if (s.mode === 'tilt' && s.pose && s.level) ({ x, y } = boardTilt(s.pose, s.level, s.sense));
      const k = 1 - Math.exp(-T.ease * dt); s.x += (x - s.x) * k; s.y += (y - s.y) * k; return { x: s.x, y: s.y };
    },
  };
}
