// Everything the eye sees: the stands and crowd, the striped pitch with its
// markings, the goals, the players, the ball with its shadow and trail, the
// scoreboard and clock, and the banners. One function per layer, drawn back
// to front, so a screenshot reads at a glance when shrunk.
import { BALL, CANVAS, CENTRE, GOAL, MATCH_SECONDS, PITCH, PLAYER, TEAMS } from './config.js';
import { SCREEN_FULLTIME, SCREEN_GOAL, SCREEN_KICKOFF, SCREEN_TITLE } from './match.js';
import { ballSpeed } from './physics.js';

const CROWD_COLORS = ['#f5d76e', '#f1948a', '#aed6f1', '#a9dfbf', '#f0c27a', '#d2b4de', '#f9e79f'];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCrowd(ctx, crowd, excitement, time) {
  for (const dot of crowd) {
    const bounce = excitement > 0.05 ? Math.abs(Math.sin(time * 9 + dot.phase)) * 7 * excitement : 0;
    ctx.fillStyle = dot.color;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y - bounce, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPitch(ctx) {
  // Mowing stripes.
  for (let i = 0; i < 10; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#2e9e4f' : '#2a9448';
    ctx.fillRect(PITCH.x + (PITCH.width / 10) * i, PITCH.y, PITCH.width / 10, PITCH.height);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(CENTRE.x, PITCH.y);
  ctx.lineTo(CENTRE.x, PITCH.y + PITCH.height);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(CENTRE.x, CENTRE.y, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(CENTRE.x, CENTRE.y, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, six-yard boxes and spots, both ends.
  for (const side of [1, -1]) {
    const x0 = side === 1 ? PITCH.x : PITCH.x + PITCH.width;
    const dir = side === 1 ? 1 : -1;
    ctx.strokeRect(x0, CENTRE.y - 130, dir * 130, 260);
    ctx.strokeRect(x0, CENTRE.y - 70, dir * 55, 140);
    ctx.beginPath();
    ctx.arc(x0 + dir * 88, CENTRE.y, 4, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs.
    const cx = side === 1 ? PITCH.x : PITCH.x + PITCH.width;
    for (const cy of [PITCH.y, PITCH.y + PITCH.height]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 14, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawGoals(ctx) {
  const top = CENTRE.y - GOAL.mouth / 2;
  const bottom = CENTRE.y + GOAL.mouth / 2;
  for (const side of [1, -1]) {
    const x0 = side === 1 ? PITCH.x - GOAL.depth : PITCH.x + PITCH.width;
    const x1 = side === 1 ? PITCH.x : PITCH.x + PITCH.width + GOAL.depth;
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(Math.min(x0, x1), top, GOAL.depth, GOAL.mouth);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.strokeRect(Math.min(x0, x1), top, GOAL.depth, GOAL.mouth);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    for (let gx = Math.min(x0, x1) + 8; gx < Math.max(x0, x1); gx += 8) {
      ctx.beginPath();
      ctx.moveTo(gx, top);
      ctx.lineTo(gx, bottom);
      ctx.stroke();
    }
    for (let gy = top + 10; gy < bottom; gy += 10) {
      ctx.beginPath();
      ctx.moveTo(Math.min(x0, x1), gy);
      ctx.lineTo(Math.max(x0, x1), gy);
      ctx.stroke();
    }
  }
}

function drawPlayer(ctx, player, controlled, time) {
  const team = TEAMS[player.team];
  const kit = player.role === 'keeper' ? team.keeperKit : team.kit;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(player.x + 2, player.y + 4, PLAYER.radius, PLAYER.radius * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();
  // Kit, ring and number.
  ctx.fillStyle = kit;
  ctx.beginPath();
  ctx.arc(player.x, player.y, PLAYER.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), player.x, player.y + 0.5);
  // The controlled player's marker: a gold ring and a small arrow above.
  if (player === controlled) {
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER.radius + 5, 0, Math.PI * 2);
    ctx.stroke();
    const bob = Math.sin(time * 5) * 3;
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.moveTo(player.x, player.y - PLAYER.radius - 14 + bob);
    ctx.lineTo(player.x - 6, player.y - PLAYER.radius - 22 + bob);
    ctx.lineTo(player.x + 6, player.y - PLAYER.radius - 22 + bob);
    ctx.closePath();
    ctx.fill();
    // Stamina bar under the controlled player when it is not full.
    if (player.stamina < 99) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(player.x - 16, player.y + PLAYER.radius + 6, 32, 5);
      ctx.fillStyle = player.stamina > 30 ? '#7ee081' : '#ff6b6b';
      ctx.fillRect(player.x - 15, player.y + PLAYER.radius + 7, 30 * (player.stamina / 100), 3);
    }
  }
}

function drawBall(ctx, ball) {
  // Trail, so the ball reads at speed.
  for (let i = 0; i < ball.trail.length; i += 1) {
    const point = ball.trail[i];
    ctx.fillStyle = `rgba(255,255,255,${0.05 + (i / ball.trail.length) * 0.16})`;
    ctx.beginPath();
    ctx.arc(point.x, point.y, BALL.radius * (0.4 + (i / ball.trail.length) * 0.5), 0, Math.PI * 2);
    ctx.fill();
  }
  // Shadow on the grass, then the ball above it by its height.
  const lift = ball.z * 0.55;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(ball.x + 2, ball.y + 3, BALL.radius + 1, (BALL.radius + 1) * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  const scale = 1 + ball.z / 260;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y - lift, BALL.radius * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#222222';
  ctx.beginPath();
  ctx.arc(ball.x - 2, ball.y - lift - 1, 2, 0, Math.PI * 2);
  ctx.arc(ball.x + 3, ball.y - lift + 2, 1.6, 0, Math.PI * 2);
  ctx.fill();
}

function drawScoreboard(ctx, match) {
  const { score, clock } = match;
  const minutes = Math.floor(clock / 60);
  const seconds = Math.floor(clock % 60);
  const time = `${minutes}:${String(seconds).padStart(2, '0')}`;
  ctx.fillStyle = 'rgba(10,16,12,0.85)';
  roundRect(ctx, CANVAS.width / 2 - 210, 18, 420, 52, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = TEAMS.ember.kit;
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('EMB', CANVAS.width / 2 - 160, 44);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText(`${score.ember}  :  ${score.harbour}`, CANVAS.width / 2 - 40, 44);
  ctx.fillStyle = TEAMS.harbour.kit;
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('HAR', CANVAS.width / 2 + 80, 44);
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 22px monospace';
  ctx.fillText(time, CANVAS.width / 2 + 165, 44);
}

function drawHints(ctx, match) {
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '15px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const line =
    match.screen === SCREEN_TITLE
      ? 'Move: WASD or arrows  ·  Pass: click  ·  Shoot: Space  ·  Sprint: Shift  ·  Start: Enter or click'
      : 'Move: WASD or arrows  ·  Pass: click toward a teammate  ·  Shoot: Space  ·  Sprint: Shift (stamina)  ·  Restart: R';
  ctx.fillText(line, CANVAS.width / 2, CANVAS.height - 24);
}

function banner(ctx, main, sub, color) {
  ctx.fillStyle = 'rgba(10,16,12,0.72)';
  ctx.fillRect(0, CANVAS.height / 2 - 78, CANVAS.width, 156);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText(main, CANVAS.width / 2, CANVAS.height / 2 - 18);
  if (sub) {
    ctx.fillStyle = '#ffffff';
    ctx.font = '22px sans-serif';
    ctx.fillText(sub, CANVAS.width / 2, CANVAS.height / 2 + 38);
  }
}

function drawTitle(ctx, match) {
  ctx.fillStyle = 'rgba(8,12,10,0.55)';
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 76px sans-serif';
  ctx.fillText('EMBER CUP', CANVAS.width / 2, 250);
  ctx.fillStyle = '#ffffff';
  ctx.font = '26px sans-serif';
  ctx.fillText('Ember Rovers  vs  Harbour Blues  ·  five-a-side, three minutes', CANVAS.width / 2, 310);
  ctx.fillStyle = TEAMS.ember.kit;
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('First to the final whistle wins the cup.', CANVAS.width / 2, 352);
  ctx.fillStyle = '#ffffff';
  ctx.font = '20px sans-serif';
  ctx.fillText('Click or press Enter to kick off', CANVAS.width / 2, 420);
}

/** Draw one frame of the match. `time` is seconds since the page loaded. */
export function render(ctx, match, crowd, time) {
  ctx.fillStyle = '#17351f';
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  drawCrowd(ctx, crowd, match.excitement, time);
  drawPitch(ctx);
  drawGoals(ctx);
  const sorted = [...match.players].sort((a, b) => a.y - b.y);
  for (const player of sorted) drawPlayer(ctx, player, match.controlled, time);
  drawBall(ctx, match.ball);
  drawScoreboard(ctx, match);
  drawHints(ctx, match);
  if (match.screen === SCREEN_TITLE) drawTitle(ctx, match);
  if (match.screen === SCREEN_KICKOFF) banner(ctx, 'KICK OFF', 'Ember Rovers vs Harbour Blues', '#ffffff');
  if (match.screen === SCREEN_GOAL) {
    const team = TEAMS[match.goalScorer];
    banner(ctx, 'GOAL!', `${team.name} score — ${match.score.ember} : ${match.score.harbour}`, team.kit);
  }
  if (match.screen === SCREEN_FULLTIME) {
    const { ember, harbour } = match.score;
    const result = ember > harbour ? 'Ember Rovers lift the cup!' : harbour > ember ? 'Harbour Blues lift the cup!' : 'All square — honours shared.';
    banner(ctx, 'FULL TIME', `${ember} : ${harbour}  ·  ${result}  Press R to play again`, '#ffd23f');
  }
}

/** The crowd: dots ringing the pitch, placed once with a seeded random source. */
export function makeCrowd(rng) {
  const crowd = [];
  const cols = CROWD_COLORS;
  for (let x = 30; x < CANVAS.width - 20; x += 16) {
    crowd.push({ x, y: 96 + rng.range(-8, 8), color: rng.pick(cols), phase: rng.range(0, Math.PI * 2) });
    crowd.push({ x, y: CANVAS.height - 52 + rng.range(-6, 6), color: rng.pick(cols), phase: rng.range(0, Math.PI * 2) });
  }
  for (let y = 130; y < CANVAS.height - 60; y += 16) {
    crowd.push({ x: 30 + rng.range(-6, 6), y, color: rng.pick(cols), phase: rng.range(0, Math.PI * 2) });
    crowd.push({ x: CANVAS.width - 30 + rng.range(-6, 6), y, color: rng.pick(cols), phase: rng.range(0, Math.PI * 2) });
  }
  return crowd;
}
