// The match: its state machine, its clock, its score, and who touches the
// ball. Screens: title, kickoff, play, goal and full time. The match never
// draws anything and never reads input; it takes a control shape per step.
import { CENTRE, GOAL, MATCH_SECONDS, PASS, PITCH, PLAYER, SHOOT, STEP, TEAMS } from './config.js';
import { aiTarget, autopilot } from './ai.js';
import { launchBall, makeBall, movePlayer, separatePlayers, stepBall } from './physics.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_KICKOFF = 'kickoff';
export const SCREEN_PLAY = 'play';
export const SCREEN_GOAL = 'goal';
export const SCREEN_FULLTIME = 'fulltime';

function makePlayer(team, role, slot, x, y) {
  return {
    team,
    role,
    slot,
    number: role === 'keeper' ? 1 : slot + 2,
    x,
    y,
    vx: 0,
    vy: 0,
    facing: team === 'ember' ? 0 : Math.PI,
    stamina: 100,
  };
}

function lineUp(team) {
  const attack = TEAMS[team].attack;
  const ownX = team === 'ember' ? PITCH.x : PITCH.x + PITCH.width;
  const cy = PITCH.y + PITCH.height / 2;
  return [
    makePlayer(team, 'keeper', 0, ownX + attack * 40, cy),
    makePlayer(team, 'defender', 0, ownX + attack * 200, cy - 130),
    makePlayer(team, 'defender', 1, ownX + attack * 200, cy + 130),
    makePlayer(team, 'forward', 0, ownX + attack * 430, cy - 95),
    makePlayer(team, 'forward', 1, ownX + attack * 430, cy + 95),
  ];
}

export function createMatch(audio) {
  const match = {
    screen: SCREEN_TITLE,
    players: [...lineUp('ember'), ...lineUp('harbour')],
    ball: makeBall(),
    score: { ember: 0, harbour: 0 },
    clock: MATCH_SECONDS,
    banner: 0,
    goalScorer: null,
    excitement: 0,
    controlled: null,
    best: 0,
    audio,
  };
  match.controlled = match.players.find((p) => p.team === 'ember' && p.role === 'forward');
  return match;
}

function resetPositions(match, kickoffTeam) {
  match.players = [...lineUp('ember'), ...lineUp('harbour')];
  match.ball = makeBall();
  if (kickoffTeam === 'harbour') {
    match.ball.vx = -40;
  }
  match.controlled = match.players.find((p) => p.team === 'ember' && p.role === 'forward');
}

export function startMatch(match) {
  resetPositions(match, 'ember');
  match.score = { ember: 0, harbour: 0 };
  match.clock = MATCH_SECONDS;
  match.screen = SCREEN_KICKOFF;
  match.banner = 1.2;
  match.audio.whistle();
}

function nearestTeammate(match, player, x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const mate of match.players) {
    if (mate.team !== player.team || mate === player) continue;
    const dist = Math.hypot(mate.x - x, mate.y - y);
    if (dist < bestDist) {
      bestDist = dist;
      best = mate;
    }
  }
  return best;
}

/** One fixed step of the match. `control` is the human (or autopilot) shape. */
export function stepMatch(match, control, dt = STEP) {
  const { ball, players } = match;
  if (match.screen === SCREEN_TITLE) {
    if (control.start) startMatch(match);
    return;
  }
  if (match.screen === SCREEN_FULLTIME) {
    if (control.restart || control.start) startMatch(match);
    return;
  }
  if (match.screen === SCREEN_KICKOFF) {
    match.banner -= dt;
    if (match.banner <= 0) match.screen = SCREEN_PLAY;
    return;
  }
  if (match.screen === SCREEN_GOAL) {
    match.banner -= dt;
    match.excitement = Math.max(0, match.excitement - dt * 0.4);
    if (match.banner <= 0) {
      resetPositions(match, match.goalScorer === 'ember' ? 'harbour' : 'ember');
      match.screen = SCREEN_KICKOFF;
      match.banner = 1.0;
    }
    return;
  }

  // SCREEN_PLAY: the clock runs, everyone moves, the ball rolls.
  match.clock -= dt;
  if (match.clock <= 0) {
    match.clock = 0;
    match.screen = SCREEN_FULLTIME;
    match.audio.whistle(true);
    return;
  }
  match.excitement = Math.max(0, match.excitement - dt * 0.25);

  // The human's player: nearest Ember player to the ball takes the controls.
  let controlled = match.controlled;
  let bestDist = Infinity;
  for (const player of players) {
    if (player.team !== 'ember') continue;
    const dist = Math.hypot(player.x - ball.x, player.y - ball.y);
    if (dist < bestDist) {
      bestDist = dist;
      controlled = player;
    }
  }
  match.controlled = controlled;

  // Sprint costs stamina; standing still gets it back.
  const sprinting = control.sprint && controlled.stamina > PLAYER.staminaMinSprint;
  controlled.stamina = Math.max(
    0,
    Math.min(100, controlled.stamina + (sprinting ? -PLAYER.staminaDrain : PLAYER.staminaRegen) * dt),
  );
  const speed = sprinting ? PLAYER.sprintSpeed : PLAYER.speed;
  const tx = controlled.x + control.moveX * 60;
  const ty = controlled.y + control.moveY * 60;
  movePlayer(controlled, tx, ty, speed, dt);

  // Shoot: a firm ball at the enemy goal, from the controlled player's feet.
  const nearBall = Math.hypot(ball.x - controlled.x, ball.y - controlled.y) < PLAYER.radius + 18;
  if (control.shoot && nearBall && ball.z === 0) {
    const goalX = PITCH.x + PITCH.width;
    const goalY = PITCH.y + PITCH.height / 2;
    const aimY = goalY + (controlled.y - goalY) * 0.25;
    launchBall(ball, goalX, aimY, SHOOT.speed);
    ball.lastTouch = 'ember';
    match.audio.kick();
  }
  // Pass: the ball travels to the teammate nearest where the click landed.
  if (control.passPressed && nearBall && ball.z === 0) {
    const mate = nearestTeammate(match, controlled, control.passX, control.passY);
    if (mate) {
      launchBall(ball, mate.x + mate.vx * 0.2, mate.y + mate.vy * 0.2, PASS.speed);
      ball.lastTouch = 'ember';
      match.audio.kick();
    }
  }

  // Everyone else thinks for themselves.
  for (const player of players) {
    if (player === controlled) continue;
    const target = aiTarget(player, match, controlled);
    const aiSpeed = target.sprint ? PLAYER.sprintSpeed * 0.92 : PLAYER.speed * 0.9;
    movePlayer(player, target.x, target.y, aiSpeed, dt);
    if (target.shoot) {
      const goalX = player.team === 'ember' ? PITCH.x + PITCH.width : PITCH.x;
      const goalY = PITCH.y + PITCH.height / 2;
      const close = Math.hypot(ball.x - player.x, ball.y - player.y) < PLAYER.radius + 18;
      if (close && ball.z === 0) {
        launchBall(ball, goalX, goalY + (player.y - goalY) * 0.2, SHOOT.speed * 0.95);
        ball.lastTouch = player.team;
        match.audio.kick();
      }
    }
    player.stamina = Math.max(0, Math.min(100, player.stamina + PLAYER.staminaRegen * dt));
  }

  separatePlayers(players);
  const goal = stepBall(ball, players, dt);
  if (goal) {
    match.score[goal] += 1;
    match.goalScorer = goal;
    match.screen = SCREEN_GOAL;
    match.banner = 2.4;
    match.excitement = 1;
    match.audio.cheer();
    match.audio.whistle();
  }
}

/** Drive the match with the autopilot (used by the screenshot scenes). */
export function stepAutopilot(match, dt = STEP) {
  const { control } = autopilot(match);
  stepMatch(match, control, dt);
}
