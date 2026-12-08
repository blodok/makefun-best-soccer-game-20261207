// The ball and the players: movement, friction, collisions, dribble and goals.
// Nothing here knows about teams or the clock; it only moves circles on a pitch.
import { BALL, GOAL, PITCH, PLAYER } from './config.js';

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/** A fresh ball at the centre spot, still. */
export function makeBall() {
  return {
    x: PITCH.x + PITCH.width / 2,
    y: PITCH.y + PITCH.height / 2,
    vx: 0,
    vy: 0,
    // Height above the ground: a shot lifts the ball, and the renderer draws its
    // shadow on the grass and the ball above it, so a shot visibly rises.
    z: 0,
    vz: 0,
    lastTouch: null,
    trail: [],
  };
}

export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

/**
 * Move one player toward `target` at up to `speed`, with acceleration and the
 * pitch walls. Returns nothing; the player is moved in place.
 */
export function movePlayer(player, targetX, targetY, speed, dt) {
  const dx = targetX - player.x;
  const dy = targetY - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 1) {
    player.vx *= 0.8;
    player.vy *= 0.8;
  } else {
    player.vx += (dx / dist) * PLAYER.accel * dt;
    player.vy += (dy / dist) * PLAYER.accel * dt;
    const v = Math.hypot(player.vx, player.vy);
    if (v > speed) {
      player.vx = (player.vx / v) * speed;
      player.vy = (player.vy / v) * speed;
    }
  }
  player.x = clamp(player.x + player.vx * dt, PITCH.x + PLAYER.radius, PITCH.x + PITCH.width - PLAYER.radius);
  player.y = clamp(player.y + player.vy * dt, PITCH.y + PLAYER.radius, PITCH.y + PITCH.height - PLAYER.radius);
  player.facing = Math.atan2(player.vy, player.vx);
}

/** Keep two players from overlapping: push each half the overlap apart. */
export function separatePlayers(players) {
  for (let i = 0; i < players.length; i += 1) {
    for (let j = i + 1; j < players.length; j += 1) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const min = PLAYER.radius * 2;
      if (dist > 0 && dist < min) {
        const push = (min - dist) / 2;
        const nx = dx / dist;
        const ny = dy / dist;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

/**
 * One ball step: roll with friction, bounce off the pitch walls except inside
 * the goal mouths, and let a nearby player dribble or kick it. Returns the
 * team key of a goal just scored, or null.
 */
export function stepBall(ball, players, dt) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const drag = Math.exp(-BALL.friction * dt);
  ball.vx *= drag;
  ball.vy *= drag;
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= 900 * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }
  if (Math.abs(ball.vx) < 1) ball.vx = 0;
  if (Math.abs(ball.vy) < 1) ball.vy = 0;

  // A slow ball near a player sticks to their feet and follows them.
  for (const player of players) {
    const dx = ball.x - player.x;
    const dy = ball.y - player.y;
    const dist = Math.hypot(dx, dy);
    const speed = ballSpeed(ball);
    if (dist < PLAYER.radius + BALL.radius + 3) {
      if (speed < 130 && ball.z === 0) {
        ball.vx = player.vx * BALL.dribble;
        ball.vy = player.vy * BALL.dribble;
        ball.lastTouch = player.team;
      } else if (dist < PLAYER.radius + BALL.radius) {
        // A firm touch: the ball bounces off the player, keeping some of the
        // player's own motion. Only a closing touch adds speed, so a tap does
        // not turn into a rocket.
        const nx = dist > 0 ? dx / dist : 1;
        const ny = dist > 0 ? dy / dist : 0;
        const closing = (ball.vx - player.vx) * nx + (ball.vy - player.vy) * ny;
        if (closing < 0) {
          ball.vx -= 1.5 * closing * nx;
          ball.vy -= 1.5 * closing * ny;
          ball.vx += player.vx * 0.25;
          ball.vy += player.vy * 0.25;
          // A touch is a touch, not a shot: cap it well below shot speed so
          // a player running into the ball cannot score from anywhere.
          const v = ballSpeed(ball);
          const cap = 420;
          if (v > cap) {
            ball.vx = (ball.vx / v) * cap;
            ball.vy = (ball.vy / v) * cap;
          }
          ball.lastTouch = player.team;
        }
        // Push the ball out of the player so they cannot stick together.
        const overlap = PLAYER.radius + BALL.radius - dist;
        ball.x += nx * overlap;
        ball.y += ny * overlap;
      }
    }
  }

  // Goal mouths: the ball crosses the line between the posts and it is a goal.
  const top = PITCH.y + PITCH.height / 2 - GOAL.mouth / 2;
  const bottom = PITCH.y + PITCH.height / 2 + GOAL.mouth / 2;
  if (ball.x - BALL.radius <= PITCH.x && ball.y > top && ball.y < bottom) return 'harbour';
  if (ball.x + BALL.radius >= PITCH.x + PITCH.width && ball.y > top && ball.y < bottom) return 'ember';
  // Walls everywhere else, including the goal line outside the mouths.
  if (ball.x < PITCH.x + BALL.radius) {
    ball.x = PITCH.x + BALL.radius;
    ball.vx = Math.abs(ball.vx) * 0.55;
  }
  if (ball.x > PITCH.x + PITCH.width - BALL.radius) {
    ball.x = PITCH.x + PITCH.width - BALL.radius;
    ball.vx = -Math.abs(ball.vx) * 0.55;
  }
  if (ball.y < PITCH.y + BALL.radius) {
    ball.y = PITCH.y + BALL.radius;
    ball.vy = Math.abs(ball.vy) * 0.55;
  }
  if (ball.y > PITCH.y + PITCH.height - BALL.radius) {
    ball.y = PITCH.y + PITCH.height - BALL.radius;
    ball.vy = -Math.abs(ball.vy) * 0.55;
  }
  ball.trail.push({ x: ball.x, y: ball.y });
  if (ball.trail.length > 10) ball.trail.shift();
  return null;
}

/** Launch the ball toward a point at `speed`, lifting it a little. */
export function launchBall(ball, targetX, targetY, speed) {
  const dx = targetX - ball.x;
  const dy = targetY - ball.y;
  const dist = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / dist) * speed;
  ball.vy = (dy / dist) * speed;
  ball.vz = 160;
}
