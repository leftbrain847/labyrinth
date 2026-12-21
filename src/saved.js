// What the browser remembers, checked field by field: anything missing or malformed falls back to its default.
import { CFG } from './config.js';
export function readSaved(text) {
  let d = null; try { d = JSON.parse(text); } catch { /* start fresh */ } if (!d || typeof d !== 'object') d = {};
  const F = CFG.family, num = (v, lo, hi, or) => (Number.isFinite(v) && v >= lo && v <= hi ? v : or), best = {};
  if (d.best && typeof d.best === 'object') for (const [k, v] of Object.entries(d.best)) if (/^\d+$/.test(k) && Number.isFinite(v) && v > 0) best[k] = v;
  return { done: Math.floor(num(d.done, 0, 9999, 0)), best, sound: d.sound !== false, sense: num(d.sense, 0.5, 1.8, 1), count: Math.round(num(d.count, F.min, F.max, F.min)), names: F.names.map((n, i) => (Array.isArray(d.names) && typeof d.names[i] === 'string' ? d.names[i].slice(0, 14) : n)) };
}
