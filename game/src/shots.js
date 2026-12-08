// The screenshot scenes behind ?shot=kickoff|play|goal|fulltime. Each one plays
// the real rules forward from a fresh match for a fixed number of steps,
// steered by the autopilot, so the frame is what a short game really looks
// like and the same seed always gives the same frame.
import { STEP } from './config.js';
import { SCREEN_FULLTIME, SCREEN_GOAL, SCREEN_KICKOFF, SCREEN_PLAY, SCREEN_TITLE, startMatch, stepAutopilot } from './match.js';

const KICKOFF_SECONDS = 0.4;
const PLAY_SECONDS = 26;
const GOAL_LIMIT_SECONDS = 300;

const IDLE = {
  moveX: 0,
  moveY: 0,
  shoot: false,
  passX: 0,
  passY: 0,
  passPressed: false,
  sprint: false,
  start: false,
  restart: false,
  mouseX: 0,
  mouseY: 0,
};

/**
 * Set `match` to the named scene and return the screen to draw over it.
 * Scenes: kickoff (the whistle, teams lined up), play (mid-match action),
 * goal (frozen on the GOAL banner) and fulltime (the final whistle).
 */
export function stageShot(name, match, step) {
  if (name === 'kickoff') {
    startMatch(match);
    for (let i = 0; i < KICKOFF_SECONDS / STEP; i += 1) step(match, { ...IDLE }, STEP);
    return { screen: SCREEN_KICKOFF };
  }
  if (name === 'play') {
    startMatch(match);
    for (let i = 0; i < 1.2 / STEP; i += 1) step(match, { ...IDLE }, STEP);
    for (let i = 0; i < PLAY_SECONDS / STEP; i += 1) stepAutopilot(match, STEP);
    return { screen: match.screen === SCREEN_PLAY ? SCREEN_PLAY : match.screen };
  }
  if (name === 'goal') {
    startMatch(match);
    for (let i = 0; i < 1.2 / STEP; i += 1) step(match, { ...IDLE }, STEP);
    for (let i = 0; i < GOAL_LIMIT_SECONDS / STEP; i += 1) {
      stepAutopilot(match, STEP);
      if (match.screen === SCREEN_GOAL) return { screen: SCREEN_GOAL };
      if (match.screen === SCREEN_FULLTIME) break;
    }
    // No goal arrived in the window: play on into the next attack and take the
    // liveliest frame we have rather than an empty one.
    for (let i = 0; i < 20 / STEP; i += 1) stepAutopilot(match, STEP);
    return { screen: match.screen };
  }
  if (name === 'fulltime') {
    startMatch(match);
    for (let i = 0; i < 1.2 / STEP; i += 1) step(match, { ...IDLE }, STEP);
    // Goal and kickoff banners pause the clock, so run until the whistle
    // actually blows (with a generous cap) rather than for a fixed time.
    for (let i = 0; i < 600 / STEP; i += 1) {
      stepAutopilot(match, STEP);
      if (match.screen === SCREEN_FULLTIME) return { screen: SCREEN_FULLTIME };
    }
    return { screen: match.screen };
  }
  // Any other name is the title screen.
  return { screen: SCREEN_TITLE };
}
