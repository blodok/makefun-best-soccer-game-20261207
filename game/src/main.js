// Ember Cup bootstrap: the canvas, the loop, and the screenshot scenes.
// Play it live with keyboard and mouse; or open ?shot=kickoff|play|goal|
// fulltime&seed=1 to stage one frozen frame of a real game, which is how the
// screenshots in screenshots/ were taken.
import { CANVAS, STEP } from './config.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { createMatch, stepMatch } from './match.js';
import { makeCrowd, render } from './render.js';
import { makeRng } from './rng.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = CANVAS.width;
canvas.height = CANVAS.height;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || '7');

const audio = createAudio();
const input = createInput(canvas);
const match = createMatch(audio);
const crowd = makeCrowd(makeRng(seed));
let last = performance.now();
let acc = 0;
let time = 0;

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  time += dt;
  acc += dt;
  while (acc >= STEP) {
    stepMatch(match, input.poll(), STEP);
    acc -= STEP;
  }
  render(ctx, match, crowd, time);
  requestAnimationFrame(frame);
}

if (shotName) {
  // A staged scene: play the real rules forward synchronously, draw one
  // frame, then say the shot is ready. No animation loop runs.
  const started = performance.now();
  stageShot(shotName, match, stepMatch);
  render(ctx, match, crowd, 12.5);
  window.__shotReady = true;
  window.__shotMs = performance.now() - started;
} else {
  window.addEventListener('pointerdown', () => audio.unlock(), { once: true });
  window.addEventListener('keydown', () => audio.unlock(), { once: true });
  requestAnimationFrame(frame);
}
