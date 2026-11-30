// The screenshot scenes behind ?shot=start|play|wave|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered
// by a simple autopilot (move toward the nearest shard, keep clear of
// enemies, fire at the nearest enemy), so the frame is what a short game
// really looks like and the same seed always gives the same frame.
import { ARENA, PLAYER } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { STEP, resetWorld } from './world.js';

const START_SECONDS = 4;
const PLAY_SECONDS = 16;
const WAVE_SECONDS = 32;
const END_LIMIT_SECONDS = 600;
const SAMPLE = 1 / 30;

/** Distance to the nearest threat (enemy or orb) if the ship moves this way for `t` seconds. */
function clearance(state, vx, vy, seconds) {
  let worst = Infinity;
  for (let t = SAMPLE; t <= seconds; t += SAMPLE) {
    const x = state.player.x + vx * t;
    const y = state.player.y + vy * t;
    for (const e of state.enemies) {
      const d = Math.hypot(e.x - x, e.y - y) - e.radius - PLAYER.radius;
      if (d < worst) worst = d;
    }
    for (const o of state.orbs) {
      const ox = o.x + o.vx * t;
      const oy = o.y + o.vy * t;
      const d = Math.hypot(ox - x, oy - y) - o.radius - PLAYER.radius;
      if (d < worst) worst = d;
    }
  }
  return worst;
}

/** Steer toward the nearest shard when safe; otherwise flee the nearest enemy. */
function autopilot(state) {
  const p = state.player;
  let moveX = 0;
  let moveY = 0;
  let aimX = p.x;
  let aimY = p.y - 100;
  // Aim at the nearest enemy.
  let nearest = null;
  let nearestD = Infinity;
  for (const e of state.enemies) {
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (d < nearestD) { nearestD = d; nearest = e; }
  }
  if (nearest) {
    // Lead the target: bullets take dist / bulletSpeed seconds to arrive,
    // and a spinner crosses a lot of ground in that time.
    const flight = nearestD / PLAYER.bulletSpeed;
    aimX = nearest.x + nearest.vx * flight;
    aimY = nearest.y + nearest.vy * flight;
  }
  // Move toward the nearest shard, unless an enemy is too close.
  let shard = null;
  let shardD = Infinity;
  for (const sh of state.shards) {
    const d = Math.hypot(sh.x - p.x, sh.y - p.y);
    if (d < shardD) { shardD = d; shard = sh; }
  }
  let tx = ARENA.width / 2;
  let ty = ARENA.height / 2;
  if (shard) { tx = shard.x; ty = shard.y; }
  if (nearest && nearestD < 200) {
    // Flee: run away from the threat.
    tx = p.x + (p.x - nearest.x);
    ty = p.y + (p.y - nearest.y);
  }
  const dx = tx - p.x;
  const dy = ty - p.y;
  const len = Math.hypot(dx, dy) || 1;
  const wantX = dx / len;
  const wantY = dy / len;
  // Only take the wanted direction if it stays clear for a moment.
  if (clearance(state, wantX * PLAYER.speed, wantY * PLAYER.speed, 0.5) > 8) {
    moveX = wantX;
    moveY = wantY;
  } else if (clearance(state, 0, 0, 0.5) < 8) {
    // Standing still is dangerous: slide along the safest axis.
    const options = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    let best = options[0];
    let bestClear = -Infinity;
    for (const [ox, oy] of options) {
      const c = clearance(state, ox * PLAYER.speed, oy * PLAYER.speed, 0.5);
      if (c > bestClear) { bestClear = c; best = [ox, oy]; }
    }
    moveX = best[0];
    moveY = best[1];
  }
  return { moveX, moveY, aimX, aimY, firing: true, pressed: new Set() };
}

/**
 * Set `world` to the named scene (start, play, wave or end; any other name is
 * start) and return the screen to draw over it.
 */
export function stageShot(name, world, stepFn) {
  resetWorld(world, 7);
  if (name !== 'play' && name !== 'wave' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) {
      stepFn(world, STEP, { moveX: 0, moveY: 0, aimX: ARENA.width / 2, aimY: 100, firing: false, pressed: new Set() });
    }
    return SCREEN_TITLE;
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : name === 'wave' ? WAVE_SECONDS : PLAY_SECONDS;
  for (let i = 0; i < limit / STEP; i += 1) {
    // The end scene flies recklessly: a slow circle, no dodging, so the
    // escalating waves catch the ship and the frame ends on GAME OVER.
    let input;
    if (name === 'end') {
      const t = i * STEP;
      const p = world.state.player;
      let aimX = p.x;
      let aimY = p.y - 100;
      let nearest = null;
      let nearestD = Infinity;
      for (const e of world.state.enemies) {
        const d = Math.hypot(e.x - p.x, e.y - p.y);
        if (d < nearestD) { nearestD = d; nearest = e; }
      }
      if (nearest) { aimX = nearest.x; aimY = nearest.y; }
      input = { moveX: Math.cos(t * 0.7), moveY: Math.sin(t * 0.7), aimX, aimY, firing: true, pressed: new Set() };
    } else {
      input = autopilot(world.state);
    }
    stepFn(world, STEP, input);
    if (world.state.over) break;
  }
  return world.state.over ? SCREEN_OVER : SCREEN_PLAY;
}
