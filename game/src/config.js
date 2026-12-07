// Sunset Strikers — tuning, palette and team facts in one place.
// Every number here is a design choice, not a copy: a 90-second match
// (one real second = one match minute), five-a-side, arcade walls.

export const VIEW = { width: 960, height: 620 };

// The scoreboard bar sits at the top; the pitch fills the rest.
export const HUD = { height: 58 };
export const PITCH = {
  left: 34,
  top: HUD.height + 8,
  right: 926,
  bottom: 612,
};
PITCH.width = PITCH.right - PITCH.left;
PITCH.height = PITCH.bottom - PITCH.top;
PITCH.cx = (PITCH.left + PITCH.right) / 2;
PITCH.cy = (PITCH.top + PITCH.bottom) / 2;

// Goal mouths, centred on each end line. The ball only scores through these.
export const GOAL = { halfHeight: 62, depth: 14, post: 5 };

// A full match lasts 90 real seconds; the clock shows 90 match minutes.
export const MATCH_SECONDS = 90;
export const CLOCK_RATE = 60; // match seconds shown per real second

export const BALL = {
  radius: 7,
  friction: 0.4, // per-second velocity damping while rolling
  bounce: 0.62, // wall bounce keeps this much speed
  maxSpeed: 900,
  gravity: 900, // pulls a lofted ball back to the grass (z axis)
  catchHeight: 26, // a player can only touch a ball lower than this
};

export const PLAYER = {
  radius: 13,
  walkSpeed: 175,
  sprintSpeed: 248,
  accel: 1500,
  dribbleOffset: 15, // ball sits this far ahead of its carrier
  staminaMax: 100,
  sprintDrain: 24, // per second while sprinting
  staminaRegen: 13, // per second while not sprinting
  tackleRange: 20, // steal the ball inside this distance
  tackleCooldown: 1.4, // seconds between steal attempts
};

export const KICK = {
  passSpeed: 430,
  passLead: 0.35, // seconds of the receiver's motion to lead by
  shootSpeed: 580,
  shootLoft: 260, // upward z speed of a shot, so it visibly rises
  chargeTime: 0.7, // seconds of holding Space for a full-power shot
  minPower: 0.55,
};

// How far the AI looks before it acts. The shooting window is deliberately
// narrow: a match should have a handful of goals, not a dozen — but the
// keeper should not be unbeatable either.
export const AI = {
  shootRange: 210,
  shootAngle: 0.62, // radians off the goal line the AI still shoots from
  passUnderPressure: 150, // an opponent this close makes the AI pass
  pressDistance: 260, // defenders start pressing inside this range
  supportSpread: 150, // how far a supporting run sits from the carrier
};

export const TEAMS = {
  home: {
    key: 'home',
    name: 'Amber Foxes',
    short: 'FOX',
    colour: '#f5a623',
    dark: '#8a5a00',
    trim: '#fff3d6',
    attackRight: true,
  },
  away: {
    key: 'away',
    name: 'Teal Herons',
    short: 'HER',
    colour: '#14b8a6',
    dark: '#0b4f46',
    trim: '#d2fff7',
    attackRight: false,
  },
};

// Five-a-side: goalkeeper, two defenders, two forwards. Anchors are given
// as fractions of the pitch, from the team's own goal outwards.
export const FORMATION = [
  { role: 'GK', x: 0.04, y: 0.5, number: 1 },
  { role: 'DF', x: 0.26, y: 0.24, number: 4 },
  { role: 'DF', x: 0.26, y: 0.76, number: 2 },
  { role: 'FW', x: 0.58, y: 0.3, number: 9 },
  { role: 'FW', x: 0.58, y: 0.7, number: 7 },
];

export const PALETTE = {
  grassA: '#3f9e4d',
  grassB: '#379245',
  line: 'rgba(255,255,255,0.85)',
  chalk: '#f8fafc',
  crowd: ['#e2622b', '#f2c14e', '#4f8ef7', '#e35d8f', '#7dd069', '#f8fafc'],
  board: '#10233f',
  boardEdge: '#274b7a',
  banner: '#f5a623',
  sky: '#1b2b4a',
};

export const TEXT = {
  title: 'SUNSET STRIKERS',
  subtitle: 'a 90-second arcade match under the floodlights',
  kickoffHint: 'Click or press Enter to kick off',
  controls:
    'Move  WASD / Arrows      Sprint  Shift      Pass  X or Click      Shoot  hold Space      Pause  P      Rematch  R      Sound  M',
  fullTime: 'FULL TIME',
  rematchHint: 'Press R for a rematch',
  goalWord: 'GOAL!',
};
