// VOIDLIGHT render: every pixel the player sees, drawn on one canvas.
// The HUD is drawn in the canvas itself so screenshots always show it:
// score at the top centre, wave at the top left, lives at the top right.
import { ARENA, COLORS, ENEMIES } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

function drawBackground(ctx, time) {
  ctx.fillStyle = COLORS.background;
  ctx.fillRect(0, 0, ARENA.width, ARENA.height);
  // Drifting starfield: two layers of dots, seeded by position, not by frame.
  for (let layer = 0; layer < 2; layer += 1) {
    const count = layer === 0 ? 70 : 40;
    for (let i = 0; i < count; i += 1) {
      const x = ((i * 173 + layer * 911) % ARENA.width + time * (layer + 1) * 6) % ARENA.width;
      const y = (i * 311 + layer * 457) % ARENA.height;
      const twinkle = 0.35 + 0.3 * Math.sin(time * 2 + i);
      ctx.fillStyle = `rgba(180, 210, 255, ${twinkle * (layer === 0 ? 0.5 : 0.9)})`;
      ctx.fillRect(x, y, layer === 0 ? 2 : 3, layer === 0 ? 2 : 3);
    }
  }
  // Faint grid to give motion a reference.
  ctx.strokeStyle = COLORS.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= ARENA.width; x += 80) { ctx.moveTo(x, 0); ctx.lineTo(x, ARENA.height); }
  for (let y = 0; y <= ARENA.height; y += 80) { ctx.moveTo(0, y); ctx.lineTo(ARENA.width, y); }
  ctx.stroke();
}

function drawPlayer(ctx, player, time) {
  if (!player.alive) return;
  ctx.save();
  // Dim (never hide) the ship while invulnerable after a hit.
  if (player.invulnerable > 0 && Math.floor(time * 12) % 2 === 0) ctx.globalAlpha = 0.45;
  ctx.translate(player.x, player.y);
  ctx.rotate(player.aim);
  ctx.shadowColor = '#5df2d6';
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#5df2d6';
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-12, -11);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-12, 11);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#0b2e2a';
  ctx.beginPath();
  ctx.arc(2, 0, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Engine glow behind the ship.
  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.rotate(player.aim + Math.PI);
  const flicker = 10 + Math.sin(time * 30) * 3;
  ctx.fillStyle = 'rgba(255, 180, 80, 0.85)';
  ctx.beginPath();
  ctx.moveTo(-12, -4);
  ctx.lineTo(-12 - flicker, 0);
  ctx.lineTo(-12, 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawEnemy(ctx, e, time) {
  ctx.save();
  ctx.translate(e.x, e.y);
  const spec = ENEMIES[e.kind];
  const flash = e.flash > 0;
  ctx.shadowColor = spec.color;
  ctx.shadowBlur = flash ? 26 : 14;
  ctx.fillStyle = flash ? '#ffffff' : spec.color;
  ctx.strokeStyle = flash ? '#ffffff' : spec.color;
  ctx.lineWidth = 2;
  if (e.kind === 'drifter') {
    ctx.rotate(time * 1.2 + e.orbit);
    ctx.beginPath();
    ctx.moveTo(0, -e.radius);
    ctx.lineTo(e.radius, 0);
    ctx.lineTo(0, e.radius);
    ctx.lineTo(-e.radius, 0);
    ctx.closePath();
    ctx.fill();
  } else if (e.kind === 'spinner') {
    ctx.rotate(e.orbit);
    ctx.beginPath();
    ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#070a1a';
    ctx.beginPath();
    ctx.arc(0, 0, e.radius * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = spec.color;
    ctx.beginPath();
    ctx.moveTo(0, -e.radius - 8);
    ctx.lineTo(0, -e.radius + 2);
    ctx.moveTo(0, e.radius + 8);
    ctx.lineTo(0, e.radius - 2);
    ctx.stroke();
  } else if (e.kind === 'mine') {
    ctx.rotate(time * 0.8);
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      const px = Math.cos(a) * e.radius;
      const py = Math.sin(a) * e.radius;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#070a1a';
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Fragment: small fast triangle.
    ctx.rotate(Math.atan2(e.vy, e.vx));
    ctx.beginPath();
    ctx.moveTo(e.radius + 3, 0);
    ctx.lineTo(-e.radius, -e.radius);
    ctx.lineTo(-e.radius, e.radius);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // Spinner health pips.
  if (e.kind === 'spinner' && e.hp > 1) {
    ctx.fillStyle = '#ff9f1c';
    ctx.fillRect(e.x - 10, e.y - e.radius - 12, 20, 3);
    ctx.fillStyle = '#070a1a';
    ctx.fillRect(e.x - 10 + 20 * (e.hp / 2), e.y - e.radius - 12, 20 * (1 - e.hp / 2), 3);
  }
}

function drawHud(ctx, world, state) {
  ctx.textBaseline = 'top';
  // Wave, top left.
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '700 20px "Arial Black", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`WAVE ${state.wave}`, 24, 18);
  // Score, top centre, biggest.
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '900 34px "Arial Black", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(state.score).padStart(6, '0'), ARENA.width / 2, 12);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '700 13px Arial, sans-serif';
  ctx.fillText('SCORE', ARENA.width / 2, 48);
  // Lives, top right, as hearts.
  ctx.textAlign = 'right';
  ctx.font = '24px Arial, sans-serif';
  let hearts = '';
  for (let i = 0; i < state.lives; i += 1) hearts += '♥';
  ctx.fillStyle = '#ff4f6d';
  ctx.fillText(hearts, ARENA.width - 24, 16);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '700 13px Arial, sans-serif';
  ctx.fillText('LIVES', ARENA.width - 24, 48);
  // Combo meter under the score.
  if (state.combo > 1) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd166';
    ctx.font = '900 22px "Arial Black", Arial, sans-serif';
    ctx.fillText(`COMBO x${state.combo}`, ARENA.width / 2, 72);
  }
  // Wave banner, centre screen.
  if (world.bannerTimer > 0 && world.banner) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, world.bannerTimer);
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.accent;
    ctx.font = '900 54px "Arial Black", Arial, sans-serif';
    ctx.shadowColor = COLORS.accent;
    ctx.shadowBlur = 24;
    ctx.fillText(world.banner, ARENA.width / 2, ARENA.height / 2 - 120);
    ctx.restore();
  }
}

function drawTitle(ctx, state, time) {
  ctx.fillStyle = 'rgba(4, 6, 18, 0.62)';
  ctx.fillRect(0, 0, ARENA.width, ARENA.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#5df2d6';
  ctx.font = '900 92px "Arial Black", Arial, sans-serif';
  ctx.shadowColor = '#5df2d6';
  ctx.shadowBlur = 34;
  ctx.fillText('VOIDLIGHT', ARENA.width / 2, 220);
  ctx.shadowBlur = 0;
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '700 26px Arial, sans-serif';
  ctx.fillText('Harvest the light. Dodge the dark.', ARENA.width / 2, 300);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '20px Arial, sans-serif';
  ctx.fillText('WASD / ARROWS — fly      MOUSE — aim      CLICK / SPACE — fire', ARENA.width / 2, 380);
  ctx.fillText('Collect star shards to build your combo. One touch costs a life.', ARENA.width / 2, 414);
  const pulse = 0.6 + 0.4 * Math.sin(time * 4);
  ctx.fillStyle = `rgba(234, 242, 255, ${pulse})`;
  ctx.font = '900 30px "Arial Black", Arial, sans-serif';
  ctx.fillText('CLICK OR PRESS ENTER TO START', ARENA.width / 2, 500);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '16px Arial, sans-serif';
  ctx.fillText('P pause    M mute    R restart', ARENA.width / 2, 560);
}

function drawGameOver(ctx, state, time) {
  ctx.fillStyle = 'rgba(10, 2, 8, 0.66)';
  ctx.fillRect(0, 0, ARENA.width, ARENA.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ff4f6d';
  ctx.font = '900 76px "Arial Black", Arial, sans-serif';
  ctx.shadowColor = '#ff4f6d';
  ctx.shadowBlur = 28;
  ctx.fillText('GAME OVER', ARENA.width / 2, 210);
  ctx.shadowBlur = 0;
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '700 24px Arial, sans-serif';
  ctx.fillText('FINAL SCORE', ARENA.width / 2, 320);
  ctx.fillStyle = '#ffd166';
  ctx.font = '900 64px "Arial Black", Arial, sans-serif';
  ctx.fillText(String(state.score), ARENA.width / 2, 380);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '700 22px Arial, sans-serif';
  ctx.fillText(`WAVE ${state.wave}  •  ${state.kills} ENEMIES DOWN  •  BEST ${Math.max(state.best, state.score)}`, ARENA.width / 2, 460);
  const pulse = 0.6 + 0.4 * Math.sin(time * 4);
  ctx.fillStyle = `rgba(234, 242, 255, ${pulse})`;
  ctx.font = '900 28px "Arial Black", Arial, sans-serif';
  ctx.fillText('PRESS R OR CLICK TO FLY AGAIN', ARENA.width / 2, 540);
}

/** Draw one frame: background, entities, HUD, then the screen overlay. */
export function drawFrame(ctx, world, screen, time) {
  const state = world.state;
  ctx.save();
  if (world.shake > 0) {
    ctx.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake);
  }
  drawBackground(ctx, time);
  // Shards (under everything else).
  for (const sh of state.shards) {
    const blink = sh.life < 2 ? (Math.floor(time * 8) % 2 === 0 ? 0.25 : 1) : 1;
    ctx.save();
    ctx.globalAlpha = blink;
    ctx.translate(sh.x, sh.y);
    ctx.rotate(Math.sin(sh.pulse) * 0.4);
    ctx.shadowColor = '#ffd166';
    ctx.shadowBlur = 16;
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(0, -sh.radius);
    ctx.lineTo(sh.radius * 0.7, 0);
    ctx.lineTo(0, sh.radius);
    ctx.lineTo(-sh.radius * 0.7, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  // Orbs.
  for (const o of state.orbs) {
    ctx.save();
    ctx.shadowColor = '#ff9f1c';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#ff9f1c';
    ctx.beginPath();
    ctx.arc(o.x, o.y, o.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff3d6';
    ctx.beginPath();
    ctx.arc(o.x, o.y, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Bullets.
  for (const b of state.bullets) {
    ctx.save();
    ctx.shadowColor = '#5df2d6';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#bffcef';
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  for (const e of state.enemies) drawEnemy(ctx, e, time);
  drawPlayer(ctx, state.player, time);
  // Particles.
  for (const pt of state.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Floating score labels.
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const f of state.floats) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
    ctx.fillStyle = f.color;
    ctx.font = '700 17px Arial, sans-serif';
    ctx.fillText(f.text, f.x, f.y);
    ctx.restore();
  }
  drawHud(ctx, world, state);
  ctx.restore();
  if (screen === SCREEN_TITLE) drawTitle(ctx, state, time);
  if (screen === SCREEN_OVER) drawGameOver(ctx, state, time);
}
