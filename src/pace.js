// Picks how much to draw from measured frame lengths. Pure. Stage 0 is full quality, the last is the cheapest.
// If frames run long it tries the cheapest stage: no faster means the phone caps its frame rate (Low Power Mode), so
// quality goes back up for good; faster means it was the drawing, so it keeps the best stage that is quick enough.
export function createPace(stages, { slowMs, sample, gain }) {
  const last = stages - 1; let seen = [], stage = 0, step = 'watch', first = 0;
  return (ms) => {
    if (step === 'done' || ms > 100 || seen.push(ms) < sample) return stage;
    const mid = seen.sort((a, b) => a - b)[seen.length >> 1]; seen = [];
    if (step === 'watch') { if (mid >= slowMs) { first = mid; stage = last; step = 'trial'; } }
    else if (step === 'trial') { if (mid > first * gain) { stage = 0; step = 'done'; } else { stage = Math.max(0, last - 1); step = 'settle'; } }
    else { if (mid >= slowMs) stage = last; step = 'done'; }
    return stage;
  };
}
