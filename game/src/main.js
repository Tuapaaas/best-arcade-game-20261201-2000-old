// VOIDLIGHT boot: wire the canvas, input, audio and world together and run
// the frame loop. Also the screenshot hook: ?shot=start|play|wave|end stages
// a deterministic scene from the real rules and draws one frame for it.
import { ARENA } from './config.js';
import { makeAudio } from './audio.js';
import { makeInput } from './input.js';
import { drawFrame, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { makeWorld, resetWorld, stepWorld } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = ARENA.width;
canvas.height = ARENA.height;

const audio = makeAudio();
const input = makeInput(canvas);
const world = makeWorld(20261201);
world.audio = audio;

let screen = SCREEN_TITLE;
let best = 0;
try {
  best = Number(window.localStorage.getItem('voidlight-best') ?? 0) || 0;
} catch {
  best = 0;
}
world.state.best = best;

function startGame() {
  audio.unlock();
  resetWorld(world, (Math.random() * 1e9) | 0);
  world.state.best = best;
  screen = SCREEN_PLAY;
}

function endGame() {
  screen = SCREEN_OVER;
  best = Math.max(best, world.state.score);
  try {
    window.localStorage.setItem('voidlight-best', String(best));
  } catch {
    // Private mode or no storage: the best score just lives for this session.
  }
  world.state.best = best;
}

world.onEvent = (event) => {
  // Event 1 is EVENT_OVER from world.js.
  if (event === 1) endGame();
};

function consumePress(code) {
  if (!input.pressed.has(code)) return false;
  input.pressed.delete(code);
  return true;
}

function frame(now) {
  const time = now / 1000;
  if (screen === SCREEN_TITLE) {
    if (consumePress('Enter') || input.firing) startGame();
  } else if (screen === SCREEN_PLAY) {
    if (consumePress('KeyP')) {
      screen = SCREEN_TITLE;
    } else {
      stepWorld(world, 1 / 60, input);
    }
  } else if (screen === SCREEN_OVER) {
    if (consumePress('KeyR') || input.firing) startGame();
  }
  if (consumePress('KeyM')) audio.toggleMute();
  // Keep the HUD's best score honest while playing.
  if (screen === SCREEN_PLAY) world.state.best = Math.max(best, world.state.score);
  drawFrame(ctx, world, screen, time);
  requestAnimationFrame(frame);
}

// Screenshot mode: stage the scene synchronously, draw one frame, stop.
// The page is then a still render of a real game, ready for --screenshot.
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  const seed = Number(params.get('seed') ?? 7) || 7;
  resetWorld(world, seed);
  screen = stageShot(shot, world, stepWorld);
  world.state.best = Math.max(best, world.state.score);
  drawFrame(ctx, world, screen, 4.2);
  document.title = `VOIDLIGHT — ${shot}`;
} else {
  requestAnimationFrame(frame);
}
