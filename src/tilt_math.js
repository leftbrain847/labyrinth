// Phone angles (deviceorientation beta/gamma, degrees) to board tilt, measured from how the phone was held at "level".
import { CFG } from './config.js';
const rad = Math.PI / 180, wrap = (a) => ((a + 540) % 360) - 180;
/** Gravity in screen axes: x right, y up the screen, z out of it. angle: screen.orientation.angle. */
export function gravity(beta, gamma, angle = 0) {
  const b = beta * rad, g = gamma * rad, x = Math.cos(b) * Math.sin(g), y = -Math.sin(b), z = -Math.cos(b) * Math.cos(g), a = angle * rad;
  return { x: x * Math.cos(a) - y * Math.sin(a), y: x * Math.sin(a) + y * Math.cos(a), z };
}
export const pose = (g) => ({ roll: Math.asin(Math.max(-1, Math.min(1, g.x))) / rad, pitch: Math.atan2(-g.y, -g.z) / rad });
/** Board tilt in degrees: +x right side down, +y near side down. */
export function boardTilt(p, level, sense = 1) {
  const T = CFG.tilt, f = (d) => { const m = Math.max(0, Math.abs(d) - T.dead) * sense; return Math.sign(d) * Math.min(T.max, m * T.max / T.full); };
  return { x: f(p.roll - level.roll), y: f(wrap(p.pitch - level.pitch)) };
}
