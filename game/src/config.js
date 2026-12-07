// Derby at Dusk — every tuning number, colour and team in one place.
// The view is a fixed 1280x800 logical area; the renderer scales it to the window,
// so no rule below depends on the screen size.
export const VIEW = { width: 1280, height: 800 };

/** The pitch rectangle, in logical pixels. The crowd stands in the margin around it. */
export const PITCH = { x: 90, y: 130, width: 1100, height: 590 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A full match lasts two minutes of play; the clock counts down to the final whistle. */
export const MATCH_SECONDS = 120;

/** Goal mouth height and how deep the net sits behind the line. */
export const GOAL = { mouth: 180, depth: 36 };

export const BALL = {
  radius: 9,
  /** Rolling friction per second; a pass slows, a shot keeps most of its pace. */
  friction: 0.55,
  /** How fast a pass travels, and how fast a full-power shot travels. */
  passSpeed: 430,
  shotSpeed: 460,
  /** A shot leaves the ground: its upward speed and the pull back down. */
  riseSpeed: 190,
  gravity: 520,
  /** A ball slower than this can be trapped first time; faster, it bounces off a foot. */
  trapSpeed: 300,
};

export const PLAYER = {
  radius: 13,
  /** Top speed on fresh legs, and the sprint top speed (Shift). */
  speed: 215,
  sprintSpeed: 295,
  /** A keeper diving across the goal moves faster than a sprinting outfielder. */
  keeperDiveSpeed: 380,
  /** Carrying the ball costs a little pace. */
  dribbleFactor: 0.88,
  /** Stamina: sprinting drains it, walking it back. Speed scales with what is left. */
  staminaMax: 100,
  sprintDrain: 24,
  regen: 9,
  /** The slowest a spent player still moves, as a share of top speed. */
  tiredFloor: 0.62,
  /** How quickly a player turns toward where they are going. */
  accel: 2600,
};

/** Five a side: keeper, defender, two midfielders, striker — home attacks right. */
export const FORMATION = [
  { role: 'GK', name: 'Rani', number: 1, fx: 0.05, fy: 0.5 },
  { role: 'DF', name: 'Bimo', number: 4, fx: 0.24, fy: 0.5 },
  { role: 'MF', name: 'Sari', number: 8, fx: 0.45, fy: 0.28 },
  { role: 'MF', name: 'Dedi', number: 6, fx: 0.45, fy: 0.72 },
  { role: 'FW', name: 'Agus', number: 9, fx: 0.68, fy: 0.5 },
];

export const TEAMS = {
  home: {
    name: 'Ember Rovers',
    short: 'EMB',
    shirt: '#e8590c',
    shorts: '#343a40',
    trim: '#ffd43b',
    attack: 1,
  },
  away: {
    name: 'Harbour Blues',
    short: 'HAR',
    shirt: '#1971c2',
    shorts: '#f8f9fa',
    trim: '#a5d8ff',
    attack: -1,
  },
};

/** Seconds the goal celebration lasts before the conceding team kicks off again. */
export const GOAL_CELEBRATION = 3.2;

export const PALETTE = {
  backdrop: '#0d1b12',
  pitchA: '#2f9e44',
  pitchB: '#2b9340',
  line: '#f8f9fa',
  panel: '#10151c',
  panelEdge: '#2c3440',
  text: '#f1f3f5',
  muted: '#adb5bd',
  gold: '#ffd43b',
  crowdA: '#e599f7',
  crowdB: '#ffa94d',
  crowdC: '#74c0fc',
  crowdD: '#ff8787',
  ball: '#ffffff',
  ballMark: '#212529',
  shadow: 'rgba(0, 0, 0, 0.35)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result (biggest winning margin) is kept between visits (this browser only). */
export const BEST_KEY = 'derby-at-dusk.best';
