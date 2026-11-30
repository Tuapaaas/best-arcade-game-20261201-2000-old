// VOIDLIGHT entities: plain factory functions, one per thing that moves.
// The world owns the lists; these only build the objects and their behaviour.
import { ARENA, ENEMIES, PLAYER, SHARD } from './config.js';
import { angle, range } from './random.js';

/** The player's light-ship, centred in the arena. */
export function makePlayer() {
  return {
    kind: 'player',
    x: ARENA.width / 2,
    y: ARENA.height / 2,
    vx: 0,
    vy: 0,
    radius: PLAYER.radius,
    aim: -Math.PI / 2,
    fireTimer: 0,
    invulnerable: 0,
    alive: true,
  };
}

/** One enemy of the given kind, spawned just outside a random arena edge. */
export function makeEnemy(random, kind, wave) {
  const spec = ENEMIES[kind];
  const speedBoost = 1 + WAVES_SPEED(wave);
  const side = Math.floor(random() * 4);
  const margin = 30;
  let x;
  let y;
  if (side === 0) { x = range(random, 0, ARENA.width); y = -margin; }
  else if (side === 1) { x = ARENA.width + margin; y = range(random, 0, ARENA.height); }
  else if (side === 2) { x = range(random, 0, ARENA.width); y = ARENA.height + margin; }
  else { x = -margin; y = range(random, 0, ARENA.height); }
  return {
    kind,
    x,
    y,
    vx: 0,
    vy: 0,
    radius: spec.radius,
    hp: spec.hp,
    speed: spec.speed * speedBoost,
    fireTimer: range(random, 1, 2.5),
    orbit: angle(random),
    grazed: false,
    flash: 0,
  };
}

function WAVES_SPEED(wave) {
  return (wave - 1) * 0.06;
}

/** A player bullet fired toward the aim point. */
export function makeBullet(player) {
  return {
    kind: 'bullet',
    x: player.x + Math.cos(player.aim) * (player.radius + 6),
    y: player.y + Math.sin(player.aim) * (player.radius + 6),
    vx: Math.cos(player.aim) * PLAYER.bulletSpeed,
    vy: Math.sin(player.aim) * PLAYER.bulletSpeed,
    radius: PLAYER.bulletRadius,
    life: 0.9,
  };
}

/** A slow enemy orb, fired by a spinner. */
export function makeOrb(enemy, targetX, targetY) {
  const a = Math.atan2(targetY - enemy.y, targetX - enemy.x);
  return {
    kind: 'orb',
    x: enemy.x,
    y: enemy.y,
    vx: Math.cos(a) * ENEMIES.spinner.orbSpeed,
    vy: Math.sin(a) * ENEMIES.spinner.orbSpeed,
    radius: 7,
    life: 6,
  };
}

/** A star shard dropped by a fallen enemy: the game's score fuel. */
export function makeShard(random, x, y) {
  const a = angle(random);
  const speed = range(random, 30, 90);
  return {
    kind: 'shard',
    x,
    y,
    vx: Math.cos(a) * speed,
    vy: Math.sin(a) * speed,
    radius: SHARD.radius,
    life: 9,
    pulse: range(random, 0, Math.PI * 2),
  };
}

/** One spark of an explosion or pickup burst. */
export function makeParticle(random, x, y, color, count) {
  const parts = [];
  for (let i = 0; i < count; i += 1) {
    const a = angle(random);
    const speed = range(random, 40, 260);
    parts.push({
      kind: 'particle',
      x,
      y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      radius: range(random, 1.5, 3.5),
      color,
      life: range(random, 0.3, 0.7),
      maxLife: 0.7,
    });
  }
  return parts;
}

/** A floating score label that drifts up and fades. */
export function makeFloatText(x, y, text, color) {
  return { kind: 'float', x, y, text, color, life: 0.9, maxLife: 0.9 };
}
