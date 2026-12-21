// Every tunable number in Emberwell. Lengths are in cells (one maze cell = 1), times in seconds.
export const CFG = {
  ball: { r: 0.2, roll: 5 / 7, friction: 0.42, bounce: 0.28, maxSpeed: 7 },
  world: { gravity: 13, step: 1 / 240, wall: 0.14 },
  tilt: { max: 14, full: 20, ease: 14, dead: 0.6, dragPx: 95, keyDeg: 11, visual: 0.8 }, // degrees; full = phone degrees for max board tilt
  well: { r: 0.27, offset: 0.21, pull: 5, pullAt: 1.0, dropAt: 0.92 },
  wick: { r: 0.36 },
  hearth: { r: 0.3 },
  fall: { time: 0.65, penalty: 3 },
  boards: [ // the ladder; after the last one, `endless` keeps going with new seeds
    { name: 'First light', cols: 5, rows: 8, loops: 6, wells: 2, wicks: 2, seed: 11 },
    { name: 'Two chimneys', cols: 5, rows: 9, loops: 6, wells: 4, wicks: 3, seed: 23 },
    { name: 'Cold corners', cols: 6, rows: 10, loops: 8, wells: 6, wicks: 3, seed: 37 },
    { name: 'The long flue', cols: 6, rows: 10, loops: 5, wells: 8, wicks: 4, seed: 41 },
    { name: 'Draughty house', cols: 6, rows: 11, loops: 7, wells: 10, wicks: 4, seed: 59 },
    { name: 'Ash garden', cols: 7, rows: 12, loops: 9, wells: 12, wicks: 5, seed: 67 },
    { name: 'Midwinter', cols: 7, rows: 12, loops: 8, wells: 15, wicks: 5, seed: 83 },
    { name: 'Emberwell', cols: 7, rows: 12, loops: 7, wells: 18, wicks: 6, seed: 97 },
  ],
  endless: { name: 'Beyond', cols: 7, rows: 12, loops: 7, wells: 18, wicks: 6, seed: 1000 },
  family: { min: 2, max: 6, boards: [0, 1, 2], names: ['Player 1', 'Player 2', 'Player 3', 'Player 4', 'Player 5', 'Player 6'] },
  perf: { // start sharp; step down only if this phone can't keep up. The floor is 3d_engine's phone budget (BUDGETS.phone.dpr)
    dprMax: 2, slowMs: 21, sample: 60, gain: 0.85, // gain: the cheap stage must cut frame time to this share, or it isn't worth it
     idleFps: 30, settle: 1.2, // settle: seconds a still screen keeps drawing
  },
  look: {
    bg: 0x0b1518, table: 0x24474c, floor: 0x7fa0a6, wall: 0x9db8ba, wallTop: 0xd6e4df, frame: 0xa9552f, well: 0x020405, copper: 0xe88a52,
    ember: 0xff9a55, wickOff: 0x33464c, wickOn: 0xffa545, wallH: 0.42, frameH: 0.6, wellDepth: 1.3,
    ambient: 1.25, moon: 1.5, emberLight: 7, emberReach: 5.5, fov: 34, pitch: 14, margin: 1.04,
    insets: { play: [84, 92], title: [18, 390] }, // px kept clear above and below the board
    shadow: 256,
  },
};
