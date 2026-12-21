// All sound is made here: a rolling rumble, soft knocks, and chimes. No audio files.
export function createAudio() {
  let ac = null, out, roll, on = true;
  const tone = (f, at = 0, len = 0.8, v = 0.16, type = 'sine') => { if (!ac || !on) return; const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at; o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len); return o; };
  return {
    start() { try { if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); out.gain.value = 0.8; out.connect(ac.destination); const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = l * 0.96 + (Math.random() * 2 - 1) * 0.04; d[i] = l * 6; } const n = ac.createBufferSource(); n.buffer = b; n.loop = true; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420; roll = ac.createGain(); roll.gain.value = 0; n.connect(f).connect(roll).connect(out); n.start(); } ac.resume(); } catch { ac = null; } },
    set on(v) { on = v; if (roll) roll.gain.value = 0; }, get on() { return on; },
    roll(speed) { if (roll) roll.gain.setTargetAtTime(on ? Math.min(0.2, speed * 0.05) : 0, ac.currentTime, 0.06); },
    hit(p) { tone(130 + p * 60, 0, 0.12, 0.1 + p * 0.2, 'triangle'); },
    wick(i) { const f = [392, 440, 523.25, 587.33, 659.25, 783.99][i % 6]; tone(f); tone(f * 2.76, 0, 0.5, 0.04); },
    open() { [523.25, 659.25, 987.77].forEach((f, i) => tone(f, 0.15 + i * 0.09, 1.1, 0.1)); },
    fall() { const o = tone(320, 0, 0.6, 0.18); if (o) o.frequency.exponentialRampToValueAtTime(60, ac.currentTime + 0.55); },
    win() { [392, 493.88, 587.33, 783.99, 987.77].forEach((f, i) => tone(f, i * 0.1, 1.6, 0.12)); },
  };
}
