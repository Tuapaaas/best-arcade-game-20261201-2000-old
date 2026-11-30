// VOIDLIGHT world: the whole game state and one step of its rules.
// The renderer only reads this state; main.js only calls step() and reset().
import { ARENA, ENEMIES, GRAZE, PLAYER, SHARD, WAVES } from './config.js';
import { makeBullet, makeEnemy, makeFloatText, makeOrb, makeParticle, makePlayer, makeShard } from './entities.js';
import { makeRandom, pick } from './random.js';

export const EVENT_OVER = 1;
export const EVENT_WAVE_CLEAR = 2;

const STEP = 1 / 60;

function waveMix(random, wave) {
  // Drifters are the bulk; spinners join from wave 2; mines from wave 3.
  // Weighted so the field stays mostly chasers, not bullet-sponges.
  const kinds = ['drifter', 'drifter', 'drifter'];
  if (wave >= 2) kinds.push('spinner');
  if (wave >= 3) kinds.push('mine');
  return pick(random, kinds);
}

export function makeWorld(seed) {
  const random = makeRandom(seed);
  const world = {
    state: freshState(),
    random,
    audio: null,
    shake: 0,
    banner: '',
    bannerTimer: 0,
    onEvent: null,
  };
  return world;
}

function freshState() {
  return {
    player: makePlayer(),
    enemies: [],
    bullets: [],
    orbs: [],
    shards: [],
    particles: [],
    floats: [],
    score: 0,
    best: 0,
    lives: PLAYER.maxLives,
    wave: 1,
    waveSpawned: 0,
    waveTotal: WAVES.baseEnemies,
    spawnTimer: 0,
    combo: 0,
    comboTimer: 0,
    time: 0,
    kills: 0,
    over: false,
  };
}

export function resetWorld(world, seed) {
  world.random = makeRandom(seed);
  world.state = freshState();
  world.shake = 0;
  world.banner = 'WAVE 1';
  world.bannerTimer = 2.2;
}

function addScore(world, points, x, y, label) {
  const s = world.state;
  s.score += points;
  if (x !== undefined) world.state.floats.push(makeFloatText(x, y, label ?? `+${points}`, '#eaf2ff'));
}

function hurtPlayer(world) {
  const s = world.state;
  if (s.player.invulnerable > 0 || s.over) return;
  s.lives -= 1;
  s.combo = 0;
  s.comboTimer = 0;
  s.player.invulnerable = PLAYER.invulnerableSeconds;
  world.shake = 14;
  world.audio?.play('hurt');
  world.state.particles.push(...makeParticle(world.random, s.player.x, s.player.y, '#ff3b30', 26));
  if (s.lives <= 0) {
    s.over = true;
    s.player.alive = false;
    world.audio?.play('over');
    world.state.particles.push(...makeParticle(world.random, s.player.x, s.player.y, '#5df2d6', 60));
    if (world.onEvent) world.onEvent(EVENT_OVER);
  }
}

function killEnemy(world, enemy, index) {
  const s = world.state;
  const spec = ENEMIES[enemy.kind];
  s.enemies.splice(index, 1);
  s.kills += 1;
  addScore(world, spec.score, enemy.x, enemy.y, `+${spec.score}`);
  world.audio?.play('kill');
  world.state.particles.push(...makeParticle(world.random, enemy.x, enemy.y, spec.color, 18));
  // A mine splits into three fast fragments when shot.
  if (enemy.kind === 'mine') {
    for (let i = 0; i < 3; i += 1) {
      const frag = makeEnemy(world.random, 'fragment', 1);
      frag.x = enemy.x;
      frag.y = enemy.y;
      const a = (i / 3) * Math.PI * 2 + world.random() * 0.6;
      frag.vx = Math.cos(a) * ENEMIES.fragment.speed;
      frag.vy = Math.sin(a) * ENEMIES.fragment.speed;
      s.enemies.push(frag);
    }
  }
  // Most kills drop a star shard: the score fuel.
  if (world.random() < 0.75) {
    s.shards.push(makeShard(world.random, enemy.x, enemy.y));
  }
}

function stepPlayer(world, dt, input) {
  const s = world.state;
  const p = s.player;
  if (!p.alive) return;
  p.aim = Math.atan2(input.aimY - p.y, input.aimX - p.x);
  p.vx += input.moveX * PLAYER.accel * dt;
  p.vy += input.moveY * PLAYER.accel * dt;
  const drag = Math.max(0, 1 - PLAYER.friction * dt);
  p.vx *= drag;
  p.vy *= drag;
  p.x = Math.min(ARENA.width - p.radius, Math.max(p.radius, p.x + p.vx * dt));
  p.y = Math.min(ARENA.height - p.radius, Math.max(p.radius, p.y + p.vy * dt));
  if (p.invulnerable > 0) p.invulnerable -= dt;
  p.fireTimer -= dt;
  if (input.firing && p.fireTimer <= 0) {
    p.fireTimer = PLAYER.fireCooldown;
    s.bullets.push(makeBullet(p));
    world.audio?.play('shoot');
  }
}

function stepEnemies(world, dt) {
  const s = world.state;
  const p = s.player;
  for (const e of s.enemies) {
    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const dist = Math.hypot(dx, dy) || 1;
    if (e.kind === 'drifter' || e.kind === 'fragment') {
      // Chase the player, with a little wobble so paths never look scripted.
      const wobble = Math.sin(s.time * 3 + e.orbit) * 0.4;
      const ax = dx / dist + -dy / dist * wobble;
      const ay = dy / dist + dx / dist * wobble;
      const len = Math.hypot(ax, ay) || 1;
      e.vx = (ax / len) * e.speed;
      e.vy = (ay / len) * e.speed;
    } else if (e.kind === 'spinner') {
      // Keep a ring around the player and fire orbs from range.
      e.orbit += dt * 0.6;
      const want = 240;
      const tx = p.x + Math.cos(e.orbit) * want;
      const ty = p.y + Math.sin(e.orbit) * want;
      e.vx = (tx - e.x) * 1.6;
      e.vy = (ty - e.y) * 1.6;
      e.fireTimer -= dt;
      if (e.fireTimer <= 0 && p.alive && dist < 520) {
        e.fireTimer = ENEMIES.spinner.fireCooldown;
        s.orbs.push(makeOrb(e, p.x, p.y));
      }
    } else {
      // Mine: drifts straight ahead, slowly turning toward the player.
      e.vx += (dx / dist) * e.speed * dt * 0.5;
      e.vy += (dy / dist) * e.speed * dt * 0.5;
      const sp = Math.hypot(e.vx, e.vy) || 1;
      const cap = e.speed * 1.4;
      if (sp > cap) { e.vx = (e.vx / sp) * cap; e.vy = (e.vy / sp) * cap; }
    }
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    e.x = Math.min(ARENA.width + 60, Math.max(-60, e.x));
    e.y = Math.min(ARENA.height + 60, Math.max(-60, e.y));
    if (e.flash > 0) e.flash -= dt;
    // Graze: an enemy bullet passing close pays for the risk.
    if (e.kind === 'spinner' && !e.grazed && p.alive) {
      const near = dist < GRAZE.radius + e.radius;
      if (near) {
        e.grazed = true;
        addScore(world, GRAZE.value, p.x, p.y - 24, `GRAZE +${GRAZE.value}`);
      }
    }
  }
}

function stepProjectiles(world, dt) {
  const s = world.state;
  for (let i = s.bullets.length - 1; i >= 0; i -= 1) {
    const b = s.bullets[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    if (b.life <= 0 || b.x < -20 || b.x > ARENA.width + 20 || b.y < -20 || b.y > ARENA.height + 20) {
      s.bullets.splice(i, 1);
    }
  }
  for (let i = s.orbs.length - 1; i >= 0; i -= 1) {
    const o = s.orbs[i];
    o.x += o.vx * dt;
    o.y += o.vy * dt;
    o.life -= dt;
    if (o.life <= 0 || o.x < -20 || o.x > ARENA.width + 20 || o.y < -20 || o.y > ARENA.height + 20) {
      s.orbs.splice(i, 1);
    }
  }
}

function stepShards(world, dt) {
  const s = world.state;
  const p = s.player;
  for (let i = s.shards.length - 1; i >= 0; i -= 1) {
    const sh = s.shards[i];
    sh.pulse += dt * 6;
    sh.life -= dt;
    if (sh.life <= 0) { s.shards.splice(i, 1); continue; }
    if (p.alive) {
      const dx = p.x - sh.x;
      const dy = p.y - sh.y;
      const dist = Math.hypot(dx, dy) || 1;
      if (dist < SHARD.magnetRadius) {
        const pull = 900 * (1 - dist / SHARD.magnetRadius) + 120;
        sh.vx += (dx / dist) * pull * dt;
        sh.vy += (dy / dist) * pull * dt;
      }
      if (dist < p.radius + sh.radius + 4) {
        s.shards.splice(i, 1);
        s.combo = Math.min(SHARD.maxCombo, s.combo + 1);
        s.comboTimer = SHARD.comboWindow;
        const value = SHARD.value * s.combo;
        addScore(world, value, sh.x, sh.y, `+${value} x${s.combo}`);
        world.audio?.play('shard');
        world.state.particles.push(...makeParticle(world.random, sh.x, sh.y, '#ffd166', 8));
      }
    }
    sh.vx *= Math.max(0, 1 - 2.2 * dt);
    sh.vy *= Math.max(0, 1 - 2.2 * dt);
    sh.x += sh.vx * dt;
    sh.y += sh.vy * dt;
  }
  if (s.comboTimer > 0) {
    s.comboTimer -= dt;
    if (s.comboTimer <= 0) s.combo = 0;
  }
}

function stepCollisions(world) {
  const s = world.state;
  // Bullets vs enemies.
  for (let i = s.bullets.length - 1; i >= 0; i -= 1) {
    const b = s.bullets[i];
    let hit = false;
    for (let j = s.enemies.length - 1; j >= 0; j -= 1) {
      const e = s.enemies[j];
      if (Math.hypot(b.x - e.x, b.y - e.y) < b.radius + e.radius) {
        hit = true;
        e.hp -= 1;
        e.flash = 0.12;
        if (e.hp <= 0) killEnemy(world, e, j);
        break;
      }
    }
    if (hit) s.bullets.splice(i, 1);
  }
  const p = s.player;
  if (!p.alive) return;
  // Enemies vs player.
  for (const e of s.enemies) {
    if (Math.hypot(p.x - e.x, p.y - e.y) < p.radius + e.radius - 2) {
      hurtPlayer(world);
      // Knock the enemy back so one touch is never two hits.
      const a = Math.atan2(e.y - p.y, e.x - p.x);
      e.x += Math.cos(a) * 26;
      e.y += Math.sin(a) * 26;
      if (s.over) return;
      break;
    }
  }
  // Enemy orbs vs player.
  for (let i = s.orbs.length - 1; i >= 0; i -= 1) {
    const o = s.orbs[i];
    if (Math.hypot(p.x - o.x, p.y - o.y) < p.radius + o.radius) {
      s.orbs.splice(i, 1);
      hurtPlayer(world);
      if (s.over) return;
      break;
    }
  }
}

function stepSpawning(world, dt) {
  const s = world.state;
  if (s.over) return;
  if (s.waveSpawned < s.waveTotal) {
    s.spawnTimer -= dt;
    if (s.spawnTimer <= 0) {
      s.spawnTimer = WAVES.spawnInterval;
      s.waveSpawned += 1;
      s.enemies.push(makeEnemy(world.random, waveMix(world.random, s.wave), s.wave));
    }
  } else if (s.enemies.length === 0 && s.orbs.length === 0) {
    // Wave cleared: bonus, then the next wave, harder.
    const bonus = WAVES.clearBonus * s.wave;
    addScore(world, bonus, ARENA.width / 2, ARENA.height / 2 - 60, `WAVE CLEAR +${bonus}`);
    s.wave += 1;
    s.waveTotal = Math.min(WAVES.maxEnemies, WAVES.baseEnemies + WAVES.perWave * (s.wave - 1));
    s.waveSpawned = 0;
    s.spawnTimer = 0.6;
    world.banner = `WAVE ${s.wave}`;
    world.bannerTimer = 2.0;
    world.audio?.play('wave');
    if (world.onEvent) world.onEvent(EVENT_WAVE_CLEAR);
  }
}

function stepParticles(world, dt) {
  const s = world.state;
  for (let i = s.particles.length - 1; i >= 0; i -= 1) {
    const pt = s.particles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vx *= Math.max(0, 1 - 2.5 * dt);
    pt.vy *= Math.max(0, 1 - 2.5 * dt);
    pt.life -= dt;
    if (pt.life <= 0) s.particles.splice(i, 1);
  }
  for (let i = s.floats.length - 1; i >= 0; i -= 1) {
    const f = s.floats[i];
    f.y -= 42 * dt;
    f.life -= dt;
    if (f.life <= 0) s.floats.splice(i, 1);
  }
}

/** Advance the world one fixed step. Returns a bitmask of events. */
export function stepWorld(world, dt, input) {
  const s = world.state;
  s.time += dt;
  if (world.bannerTimer > 0) world.bannerTimer -= dt;
  if (world.shake > 0) world.shake = Math.max(0, world.shake - dt * 40);
  stepPlayer(world, dt, input);
  stepEnemies(world, dt);
  stepProjectiles(world, dt);
  stepShards(world, dt);
  stepCollisions(world);
  stepSpawning(world, dt);
  stepParticles(world, dt);
  return 0;
}

export { STEP };
