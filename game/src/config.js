// VOIDLIGHT tuning: every number that shapes how the game feels lives here,
// so balancing the game means editing this file and nothing else.
export const ARENA = {
  width: 1280,
  height: 720,
};

export const PLAYER = {
  radius: 14,
  speed: 340,
  accel: 2600,
  friction: 6.5,
  fireCooldown: 0.16,
  bulletSpeed: 640,
  bulletRadius: 4,
  invulnerableSeconds: 2.5,
  maxLives: 3,
};

export const ENEMIES = {
  // Drifter: slow chaser, magenta diamond. The first threat you meet.
  drifter: { radius: 16, speed: 72, hp: 1, score: 25, color: '#ff4fd8' },
  // Spinner: keeps its distance, orbits, fires slow orbs. Orange ring.
  spinner: { radius: 15, speed: 70, hp: 2, score: 50, color: '#ff9f1c', fireCooldown: 2.4, orbSpeed: 115 },
  // Shard mine: drifts straight, splits into fast fragments when shot. Red hexagon.
  mine: { radius: 18, speed: 55, hp: 1, score: 40, color: '#ff3b30' },
  fragment: { radius: 7, speed: 190, hp: 1, score: 10, color: '#ff6b5e' },
};

export const SHARD = {
  radius: 8,
  value: 10,
  magnetRadius: 130,
  comboWindow: 3.0,
  maxCombo: 8,
};

export const WAVES = {
  // Wave n spawns base + perWave * (n - 1) enemies, capped; speed grows slowly.
  baseEnemies: 5,
  perWave: 4,
  maxEnemies: 34,
  speedGrowth: 0.06,
  spawnInterval: 1.25,
  clearBonus: 100,
};

export const GRAZE = {
  radius: 46,
  value: 25,
};

export const COLORS = {
  background: '#070a1a',
  grid: 'rgba(90, 120, 255, 0.07)',
  vignette: 'rgba(4, 6, 18, 0.55)',
  hudText: '#eaf2ff',
  hudDim: '#8ea2d8',
  accent: '#5df2d6',
  warning: '#ffd166',
};
