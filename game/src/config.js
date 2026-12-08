// Ember Cup: every number the game shares. One place, so the pitch, the teams and the
// match length stay in agreement between the physics, the AI and the renderer.
export const CANVAS = { width: 1280, height: 720 };

// The pitch, in canvas pixels. Goals sit on the left and right ends.
export const PITCH = { x: 140, y: 120, width: 1000, height: 480 };
export const GOAL = { depth: 26, mouth: 140 };
export const CENTRE = { x: PITCH.x + PITCH.width / 2, y: PITCH.y + PITCH.height / 2 };

// A match is three minutes of play; the clock only runs while the ball is live.
export const MATCH_SECONDS = 180;

// Two original clubs. Ember attacks to the right, Harbour to the left.
export const TEAMS = {
  ember: {
    name: 'Ember',
    short: 'EMB',
    attack: 1,
    kit: '#ff5a3c',
    trim: '#ffffff',
    keeperKit: '#ffd23f',
  },
  harbour: {
    name: 'Harbour',
    short: 'HAR',
    attack: -1,
    kit: '#2e86de',
    trim: '#ffffff',
    keeperKit: '#27ae60',
  },
};

export const PLAYER = {
  radius: 13,
  speed: 205,
  sprintSpeed: 275,
  accel: 1400,
  staminaDrain: 26,
  staminaRegen: 13,
  staminaMinSprint: 15,
};

export const BALL = {
  radius: 7,
  friction: 1.15,
  maxSpeed: 760,
  // How much of the player's own motion a dribbled ball keeps.
  dribble: 0.85,
};

export const SHOOT = { speed: 620, range: 300 };
export const PASS = { speed: 430 };

// Fixed-step simulation, so a staged screenshot scene plays the same every time.
export const STEP = 1 / 60;
