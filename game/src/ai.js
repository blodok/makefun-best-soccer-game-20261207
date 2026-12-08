// How the eleven-a-side-that-isn't thinks. Every player has a role and a home
// spot; the nearest to the ball presses, the keeper guards the line, the rest
// hold a shape shifted toward the ball. The autopilot below drives the human
// team the same way a player would, so the screenshot scenes play themselves.
import { GOAL, PITCH, PLAYER, SHOOT } from './config.js';
import { ballSpeed } from './physics.js';

function nearestTo(players, x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const player of players) {
    const dist = Math.hypot(player.x - x, player.y - y);
    if (dist < bestDist) {
      bestDist = dist;
      best = player;
    }
  }
  return { player: best, dist: bestDist };
}

/** Where a role stands when its team has no pressing job to do. */
export function homeSpot(player, ball) {
  const attack = player.team === 'ember' ? 1 : -1;
  const ownGoalX = player.team === 'ember' ? PITCH.x : PITCH.x + PITCH.width;
  const shift = (ball.x - (PITCH.x + PITCH.width / 2)) * 0.22 * attack;
  const cy = PITCH.y + PITCH.height / 2;
  if (player.role === 'keeper') {
    return { x: ownGoalX + attack * 46, y: cy + (ball.y - cy) * 0.45 };
  }
  if (player.role === 'defender') {
    const side = player.slot === 0 ? -1 : 1;
    return { x: ownGoalX + attack * (190 + shift), y: cy + side * 130 };
  }
  const side = player.slot === 0 ? -1 : 1;
  return { x: ownGoalX + attack * (430 + shift), y: cy + side * 95 };
}

/**
 * Pick a target for one AI player and return it. `controlled` is the player
 * the human (or the autopilot) drives; the AI leaves it alone.
 */
export function aiTarget(player, match, controlled) {
  const { ball, players } = match;
  const myTeam = players.filter((p) => p.team === player.team);
  const foes = players.filter((p) => p.team !== player.team);
  const goalX = player.team === 'ember' ? PITCH.x + PITCH.width : PITCH.x;
  const goalY = PITCH.y + PITCH.height / 2;
  const closest = nearestTo(myTeam, ball.x, ball.y);

  if (player.role === 'keeper') {
    const ownGoalX = player.team === 'ember' ? PITCH.x : PITCH.x + PITCH.width;
    const attack = player.team === 'ember' ? 1 : -1;
    const cy = PITCH.y + PITCH.height / 2;
    const distGoal = Math.abs(ball.x - ownGoalX);
    // A fast ball heading for our goal: stand on the line where it is going.
    const incoming = player.team === 'ember' ? ball.vx < -200 : ball.vx > 200;
    if (incoming && distGoal < 420 && ball.z === 0) {
      const t = distGoal / Math.max(1, Math.abs(ball.vx));
      const y = ball.y + ball.vy * t;
      const top = cy - GOAL.mouth / 2 + 10;
      const bottom = cy + GOAL.mouth / 2 - 10;
      return { x: ownGoalX + attack * 26, y: Math.min(bottom, Math.max(top, y)), sprint: true };
    }
    // A slow ball at our feet: come and smother it.
    if (distGoal < 110 && ballSpeed(ball) < 150) {
      return { x: ball.x, y: ball.y, sprint: true };
    }
    // Otherwise hold the line, shading toward the ball.
    const home = homeSpot(player, ball);
    return { x: home.x, y: home.y, sprint: false };
  }

  if (closest.player === player) {
    // Nearest to the ball: press it. Close to the enemy goal with the ball at
    // our feet, take the shot instead of running it into the keeper.
    const distGoal = Math.hypot(goalX - ball.x, goalY - ball.y);
    const nearBall = Math.hypot(ball.x - player.x, ball.y - player.y) < 30;
    if (nearBall && distGoal < SHOOT.range) return { x: goalX, y: goalY, shoot: true, sprint: true };
    return { x: ball.x, y: ball.y, sprint: true };
  }

  // Second nearest: cut the passing lane between the ball and our goal.
  const second = [...myTeam].sort((a, b) => Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y))[1];
  if (second === player && ball.lastTouch && ball.lastTouch !== player.team) {
    const ownGoalX = player.team === 'ember' ? PITCH.x : PITCH.x + PITCH.width;
    return {
      x: (ball.x + ownGoalX) / 2,
      y: (ball.y + (PITCH.y + PITCH.height / 2)) / 2,
      sprint: false,
    };
  }

  // Everyone else: hold the shape, leaning toward the ball.
  const home = homeSpot(player, ball);
  // A forward drifts toward the enemy goal when our team has the ball.
  if (player.role === 'forward' && ball.lastTouch === player.team) {
    return { x: home.x + (player.team === 'ember' ? 90 : -90), y: home.y, sprint: false };
  }
  const foe = nearestTo(foes, player.x, player.y);
  if (foe.dist < 70) return { x: player.x, y: player.y, sprint: false };
  return { x: home.x, y: home.y, sprint: false };
}

/**
 * Drive the human team like a player would: chase with the nearest player,
 * shoot in range, pass sideways when crowded. Returns the control shape the
 * match understands, plus the player it drives.
 */
export function autopilot(match) {
  const { ball, players } = match;
  const mine = players.filter((p) => p.team === 'ember');
  const controlled = nearestTo(mine, ball.x, ball.y).player;
  const goalX = PITCH.x + PITCH.width;
  const goalY = PITCH.y + PITCH.height / 2;
  const distBall = Math.hypot(ball.x - controlled.x, ball.y - controlled.y);
  const distGoal = Math.hypot(goalX - ball.x, goalY - ball.y);
  const control = {
    moveX: 0,
    moveY: 0,
    shoot: false,
    passX: 0,
    passY: 0,
    passPressed: false,
    sprint: false,
    start: false,
    restart: false,
    mouseX: ball.x,
    mouseY: ball.y,
  };
  if (distBall > 26) {
    control.moveX = (ball.x - controlled.x) / distBall;
    control.moveY = (ball.y - controlled.y) / distBall;
    control.sprint = true;
    return { control, controlled };
  }
  // On the ball: shoot when close enough, else dribble at the goal. Pass
  // sideways if an opponent is breathing down our neck.
  const foes = players.filter((p) => p.team !== 'ember');
  const presser = nearestTo(foes, ball.x, ball.y);
  if (distGoal < SHOOT.range * 0.85) {
    control.shoot = true;
    control.moveX = (goalX - controlled.x) / Math.max(1, distGoal);
    control.moveY = (goalY - controlled.y) / Math.max(1, distGoal);
    return { control, controlled };
  }
  if (presser.dist < 55) {
    const mate = mine
      .filter((p) => p !== controlled)
      .sort((a, b) => Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y))[0];
    if (mate) {
      control.passX = mate.x;
      control.passY = mate.y;
      control.passPressed = true;
      return { control, controlled };
    }
  }
  control.moveX = (goalX - controlled.x) / Math.max(1, distGoal);
  control.moveY = (goalY - controlled.y) / Math.max(1, distGoal);
  control.sprint = distGoal > 320;
  return { control, controlled };
}
