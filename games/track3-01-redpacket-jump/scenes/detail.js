import { createAssetBank, EGGY_IDS, EGGY_INFO } from '../../../shared/assets.js';
import { createAudio } from '../../../shared/audio.js';
import {
  createJuice,
  drawBadge,
  drawResultCard,
  drawSoundButton,
  drawSprite,
  hitRect,
  roundRectPath,
} from '../../../shared/canvas-ui.js';

const BLESSING_PUNS = [
  { min: 4500, badge: '🏆 万事都圆蛋 · 南天门霸主' },
  { min: 2500, badge: '🧧 蛋愿暴富 · 财神亲点' },
  { min: 1400, badge: '🎆 好运滚滚来 · 步步高升' },
  { min: 650, badge: '🏮 福气满蛋 · 新春开门红' },
  { min: 0, badge: '🐣 蛋定迎新春 · 越跳越高' },
];

function lerp(a, b, t) {
  return a + (b - a) * Math.max(0, Math.min(1, t));
}

function lerpColor(hexA, hexB, t) {
  const k = Math.max(0, Math.min(1, t));
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const r = Math.round(lerp((a >> 16) & 255, (b >> 16) & 255, k));
  const g = Math.round(lerp((a >> 8) & 255, (b >> 8) & 255, k));
  const bl = Math.round(lerp(a & 255, b & 255, k));
  return `rgb(${r},${g},${bl})`;
}

function drawCloud(ctx, x, y, s, color) {
  ctx.save();
  ctx.fillStyle = color;
  const puffs = [
    [x, y, s * 0.42],
    [x - s * 0.36, y + s * 0.08, s * 0.3],
    [x + s * 0.38, y + s * 0.06, s * 0.32],
    [x + s * 0.12, y - s * 0.14, s * 0.28],
  ];
  for (const [px, py, pr] of puffs) {
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawIngot(ctx, x, y, r, shimmer) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(shimmer * 4) * 0.08);
  // Glow
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 1.45);
  glow.addColorStop(0, 'rgba(255,232,120,0.65)');
  glow.addColorStop(1, 'rgba(255,212,59,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.45, 0, Math.PI * 2);
  ctx.fill();

  // Top dome
  ctx.fillStyle = '#FFF3BF';
  ctx.beginPath();
  ctx.ellipse(0, -r * 0.22, r * 0.56, r * 0.42, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Boat body
  const bg = ctx.createLinearGradient(0, -r * 0.2, 0, r * 0.65);
  bg.addColorStop(0, '#FFD43B');
  bg.addColorStop(1, '#D97706');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.moveTo(-r * 1.02, -r * 0.28);
  ctx.quadraticCurveTo(0, r * 0.12, r * 1.02, -r * 0.28);
  ctx.quadraticCurveTo(r * 0.85, r * 0.65, 0, r * 0.62);
  ctx.quadraticCurveTo(-r * 0.85, r * 0.65, -r * 1.02, -r * 0.28);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#FFF3BF';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.restore();
}

function drawFuRocket(ctx, x, y, r, pulse) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(pulse * 5) * 0.12);
  const glow = ctx.createRadialGradient(0, 0, 3, 0, 0, r * 1.65);
  glow.addColorStop(0, 'rgba(255,95,95,0.65)');
  glow.addColorStop(1, 'rgba(255,212,59,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.65, 0, Math.PI * 2);
  ctx.fill();

  // Fins
  ctx.fillStyle = '#FFD43B';
  ctx.beginPath();
  ctx.moveTo(-r * 0.48, r * 0.3);
  ctx.lineTo(-r * 0.9, r * 0.82);
  ctx.lineTo(-r * 0.35, r * 0.72);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(r * 0.48, r * 0.3);
  ctx.lineTo(r * 0.9, r * 0.82);
  ctx.lineTo(r * 0.35, r * 0.72);
  ctx.closePath();
  ctx.fill();

  // Body
  const g = ctx.createLinearGradient(-r * 0.5, 0, r * 0.5, 0);
  g.addColorStop(0, '#D90429');
  g.addColorStop(0.5, '#FF4D6D');
  g.addColorStop(1, '#9B0A1A');
  ctx.fillStyle = g;
  roundRectPath(ctx, -r * 0.48, -r * 0.55, r * 0.96, r * 1.32, 9);
  ctx.fill();
  ctx.strokeStyle = '#FFD43B';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Cone
  ctx.fillStyle = '#FFD43B';
  ctx.beginPath();
  ctx.moveTo(-r * 0.54, -r * 0.52);
  ctx.lineTo(0, -r * 1.18);
  ctx.lineTo(r * 0.54, -r * 0.52);
  ctx.closePath();
  ctx.fill();

  // Fu badge
  ctx.fillStyle = '#FFD43B';
  ctx.font = `900 ${Math.round(r * 0.72)}px "PingFang SC", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('福', 0, r * 0.12);
  ctx.restore();
}

export function createDetail(progress, bridge) {
  const assets = progress.assets || (progress.assets = createAssetBank());
  const audio = progress.audio || (progress.audio = createAudio());

  const preloadSpecs = [['props', 'prop_fish']];
  for (const id of EGGY_IDS) {
    const poses = EGGY_INFO[id].poses;
    preloadSpecs.push(['eggies', poses.std], ['eggies', poses.pose], ['eggies', poses.walk], ['eggies', poses.look]);
  }
  assets.preload(preloadSpecs);

  const juice = createJuice();
  const GRAVITY = 1780;
  const JUMP_VY = -790;
  const SPRING_VY = -1240; // ~2.46x jump height!

  let width = 390;
  let height = 844;
  let time = 0;

  let soundRect = null;
  let resultBtns = { btnRect: null, extraRect: null };
  let avatarRects = [];

  let phase = 'play'; // 'play' | 'over'
  let pointerDown = false;
  let pointerX = 195;
  let keyLeft = false;
  let keyRight = false;

  const player = {
    x: 195,
    y: 620,
    vx: 0,
    vy: JUMP_VY,
    facing: 1,
    squash: 0,
    spin: 0,
    rocketTimer: 0,
    dizzyTimer: 0,
    scarfWave: 0,
  };

  let cameraY = 0;
  let baseY = 660;
  let maxClimbPx = 0;
  let bonusMeters = 0;
  let ingotCount = 0;
  let streak = 0;
  let bestStreak = 0;
  let nextMilestone = 500;
  let highestPlatY = 0;

  let platforms = [];
  let items = [];
  let hazards = [];
  let skyBursts = [];
  let knockedFishes = [];

  function getAltitude() {
    return Math.floor(maxClimbPx / 8.5) + bonusMeters;
  }

  function spawnSkyFirework(x, y, big = false) {
    const palette = ['#FFD43B', '#FF595E', '#FFF3BF', '#FF922B', '#4CC9F0', '#FF7EB6'];
    const c1 = palette[Math.floor(Math.random() * palette.length)];
    const c2 = palette[(Math.floor(Math.random() * palette.length) + 2) % palette.length];
    const count = big ? 28 : 16;
    const sparks = [];
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.18;
      const sp = (big ? 190 : 120) * (0.55 + Math.random() * 0.65);
      sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, color: i % 2 === 0 ? c1 : c2 });
    }
    skyBursts.push({ sparks, life: 0.95, maxLife: 0.95 });
  }

  function spawnPlatformAt(y, forceSolid = false) {
    const alt = Math.max(0, Math.floor((baseY - y) / 8.5));
    const margin = 48;
    const pw = Math.max(76, Math.min(104, width * 0.23));
    const x = margin + Math.random() * Math.max(40, width - margin * 2);

    let type = 'redpacket';
    if (!forceSolid) {
      const r = Math.random();
      const moveChance = Math.min(0.32, 0.10 + alt / 5500);
      const breakChance = Math.min(0.26, 0.08 + alt / 6000);
      const springChance = 0.14;
      if (r < springChance) type = 'cracker';
      else if (r < springChance + moveChance) type = 'lantern';
      else if (r < springChance + moveChance + breakChance) type = 'niangao';
    }

    const plat = {
      x,
      y,
      w: type === 'lantern' ? pw * 0.92 : pw,
      h: 22,
      type,
      dir: Math.random() < 0.5 ? -1 : 1,
      speed: type === 'lantern' ? 68 + Math.min(95, alt * 0.03) : 0,
      broken: false,
      bounceAnim: 0,
    };
    platforms.push(plat);

    // Collectibles on or above solid/moving platforms
    if (!forceSolid && type !== 'niangao') {
      const roll = Math.random();
      if (roll < 0.22) {
        items.push({ x: plat.x, y: plat.y - 34, type: 'ingot', taken: false, phase: Math.random() * 6 });
      } else if (roll < 0.27 && alt > 80) {
        items.push({ x: plat.x, y: plat.y - 38, type: 'rocket', taken: false, phase: Math.random() * 6 });
      }
    }

    // Mischievous salted fish hazard above 180m
    if (!forceSolid && alt > 160 && Math.random() < Math.min(0.16, 0.055 + alt / 18000)) {
      const fx = 54 + Math.random() * Math.max(40, width - 108);
      hazards.push({
        x: fx,
        y: y - 48,
        baseX: fx,
        amp: 28 + Math.random() * 34,
        speed: 1.8 + Math.random() * 1.4,
        phase: Math.random() * Math.PI * 2,
        alive: true,
      });
    }
  }

  function ensurePlatformsAbove() {
    while (highestPlatY > cameraY - 220) {
      const alt = Math.max(0, Math.floor((baseY - highestPlatY) / 8.5));
      const minGap = 62 + Math.min(26, alt * 0.01);
      const maxGap = 94 + Math.min(44, alt * 0.014);
      const gap = minGap + Math.random() * (maxGap - minGap);
      highestPlatY -= gap;
      // Avoid 2 niangao in a row making an impossible gap
      const prev = platforms[platforms.length - 1];
      const forceSolid = prev && prev.type === 'niangao';
      spawnPlatformAt(highestPlatY, forceSolid);
    }
  }

  function resetGame() {
    phase = 'play';
    cameraY = 0;
    baseY = height - 115;
    maxClimbPx = 0;
    bonusMeters = 0;
    ingotCount = 0;
    streak = 0;
    bestStreak = 0;
    nextMilestone = 500;
    platforms = [];
    items = [];
    hazards = [];
    skyBursts = [];
    knockedFishes = [];
    juice.clear();

    player.x = width * 0.5;
    player.y = baseY - 46;
    player.vx = 0;
    player.vy = JUMP_VY;
    player.facing = 1;
    player.squash = 0.22;
    player.spin = 0;
    player.rocketTimer = 0;
    player.dizzyTimer = 0;
    pointerX = width * 0.5;

    // Wide safe festive launchpad at bottom
    platforms.push({
      x: width * 0.5,
      y: baseY,
      w: Math.min(width - 48, 220),
      h: 26,
      type: 'redpacket',
      dir: 1,
      speed: 0,
      broken: false,
      bounceAnim: 0,
    });
    highestPlatY = baseY;
    // First couple of platforms guaranteed forgiving
    for (let i = 1; i <= 3; i++) {
      highestPlatY -= 72;
      spawnPlatformAt(highestPlatY, true);
    }
    ensurePlatformsAbove();
  }

  function onKeyDown(e) {
    if (bridge.isDetailActive && !bridge.isDetailActive()) return;
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keyLeft = true;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keyRight = true;
  }
  function onKeyUp(e) {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keyLeft = false;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keyRight = false;
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  function computeAvatarRects() {
    avatarRects = [];
    const safe = bridge.getSafeRect();
    const count = EGGY_IDS.length;
    const size = Math.min(46, Math.floor((safe.width - 20) / count) - 6);
    const gap = 8;
    const totalW = count * size + (count - 1) * gap;
    const startX = (width - totalW) / 2;
    const y = safe.bottom - size - 10;
    for (let i = 0; i < count; i++) {
      avatarRects.push({
        id: EGGY_IDS[i],
        x: startX + i * (size + gap),
        y,
        w: size,
        h: size,
      });
    }
  }

  function drawFestiveBackground(ctx, w, h, alt) {
    // 0m: crimson midnight -> 1800m: warm festive twilight -> 4000m+: heavenly golden sunrise
    const stage1 = Math.min(1, alt / 1800);
    const stage2 = Math.min(1, Math.max(0, (alt - 1600) / 2600));

    const topC = stage2 > 0
      ? lerpColor('#2D0936', '#9A1C28', stage2)
      : lerpColor('#2A040B', '#2D0936', stage1);
    const midC = stage2 > 0
      ? lerpColor('#8C1222', '#EA580C', stage2)
      : lerpColor('#7A0A17', '#8C1222', stage1);
    const botC = stage2 > 0
      ? lerpColor('#C92A2A', '#FDE047', stage2)
      : lerpColor('#B41524', '#C92A2A', stage1);

    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, topC);
    grad.addColorStop(0.55, midC);
    grad.addColorStop(1, botC);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Heavenly sun glow when climbing high
    if (stage2 > 0.05) {
      ctx.save();
      ctx.globalAlpha = stage2 * 0.55;
      const sg = ctx.createRadialGradient(w * 0.5, h * 0.32, 16, w * 0.5, h * 0.32, w * 0.65);
      sg.addColorStop(0, '#FEF08A');
      sg.addColorStop(0.5, '#F59E0B');
      sg.addColorStop(1, 'rgba(245,158,11,0)');
      ctx.fillStyle = sg;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    // Parallax stars / gold sparkles
    ctx.save();
    for (let i = 0; i < 26; i++) {
      const sx = (i * 89.3 + 23) % w;
      const sy = ((i * 137.5 - cameraY * 0.16) % (h + 60) + (h + 60)) % (h + 60) - 30;
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(time * 2.2 + i));
      ctx.fillStyle = `rgba(255, 236, 153, ${0.22 + tw * 0.42})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 1.5 + (i % 3), 0, Math.PI * 2);
      ctx.fill();
    }

    // Parallax auspicious golden clouds
    for (let i = 0; i < 6; i++) {
      const cx = ((i * 123 + time * (i % 2 === 0 ? 10 : -8)) % (w + 140) + (w + 140)) % (w + 140) - 70;
      const cy = ((i * 190 - cameraY * 0.28) % (h + 180) + (h + 180)) % (h + 180) - 90;
      drawCloud(ctx, cx, cy, 48 + (i % 3) * 16, stage2 > 0.3 ? 'rgba(255,243,191,0.2)' : 'rgba(255,212,59,0.12)');
    }

    // Distant heavenly palace pagoda eaves silhouette at higher altitude
    if (alt > 400) {
      const alpha = Math.min(0.24, (alt - 400) / 3000);
      const py = h * 0.72 + ((cameraY * 0.08) % 120);
      ctx.fillStyle = `rgba(255,212,59,${alpha})`;
      ctx.beginPath();
      ctx.moveTo(w * 0.18, py);
      ctx.quadraticCurveTo(w * 0.5, py - 38, w * 0.82, py);
      ctx.lineTo(w * 0.74, py + 18);
      ctx.lineTo(w * 0.26, py + 18);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(w * 0.34, py + 18, w * 0.32, 42);
    }

    // Festive golden corner ornaments
    ctx.strokeStyle = 'rgba(255,212,59,0.32)';
    ctx.lineWidth = 2;
    const m = 10;
    const L = 24;
    ctx.beginPath();
    ctx.moveTo(m, m + L); ctx.lineTo(m, m); ctx.lineTo(m + L, m);
    ctx.moveTo(w - m - L, m); ctx.lineTo(w - m, m); ctx.lineTo(w - m, m + L);
    ctx.moveTo(m, h - m - L); ctx.lineTo(m, h - m); ctx.lineTo(m + L, h - m);
    ctx.moveTo(w - m - L, h - m); ctx.lineTo(w - m, h - m); ctx.lineTo(w - m, h - m - L);
    ctx.stroke();
    ctx.restore();
  }

  function drawPlatform(ctx, p) {
    const sy = p.y - cameraY;
    if (sy < -60 || sy > height + 60) return;
    const bounceOff = p.bounceAnim > 0 ? Math.sin(p.bounceAnim * Math.PI) * 7 : 0;
    const x = p.x - p.w / 2;
    const y = sy - p.h / 2 + bounceOff;

    ctx.save();
    if (p.type === 'redpacket') {
      const grad = ctx.createLinearGradient(x, y, x, y + p.h);
      grad.addColorStop(0, '#F03E3E');
      grad.addColorStop(1, '#9B0A1A');
      ctx.fillStyle = grad;
      roundRectPath(ctx, x, y, p.w, p.h, 9);
      ctx.fill();
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(x + 4, y + 3);
      ctx.lineTo(p.x, y + p.h * 0.65);
      ctx.lineTo(x + p.w - 4, y + 3);
      ctx.strokeStyle = 'rgba(255,212,59,0.75)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.fillStyle = '#FFD43B';
      ctx.beginPath();
      ctx.arc(p.x, y + p.h * 0.56, 6, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.type === 'lantern') {
      // Glowing swinging lantern platform
      const g = ctx.createLinearGradient(x, y, x, y + p.h);
      g.addColorStop(0, '#FF6B6B');
      g.addColorStop(0.5, '#E03131');
      g.addColorStop(1, '#991B1B');
      ctx.fillStyle = g;
      roundRectPath(ctx, x, y - 2, p.w, p.h + 4, 13);
      ctx.fill();
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // Ribbed lantern lines
      ctx.strokeStyle = 'rgba(255,212,59,0.45)';
      ctx.lineWidth = 1.4;
      for (const frac of [0.25, 0.5, 0.75]) {
        ctx.beginPath();
        ctx.moveTo(x + p.w * frac, y - 1);
        ctx.lineTo(x + p.w * frac, y + p.h + 1);
        ctx.stroke();
      }
      // Swaying gold tassel underneath
      const sway = Math.sin(time * 6 + p.x * 0.05) * 6;
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(p.x, y + p.h + 2);
      ctx.lineTo(p.x + sway, y + p.h + 16);
      ctx.stroke();
    } else if (p.type === 'cracker') {
      // Red-gold base + bouncy coiled spring + firecracker rocket
      const g = ctx.createLinearGradient(x, y, x, y + p.h);
      g.addColorStop(0, '#FF922B');
      g.addColorStop(1, '#C92A2A');
      ctx.fillStyle = g;
      roundRectPath(ctx, x, y, p.w, p.h, 9);
      ctx.fill();
      ctx.strokeStyle = '#FFF3BF';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Coiled spring & mini firework cone on top
      const spH = 11 + bounceOff * 0.7;
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(p.x - 10, y);
      ctx.lineTo(p.x + 10, y - spH * 0.33);
      ctx.lineTo(p.x - 10, y - spH * 0.66);
      ctx.lineTo(p.x + 10, y - spH);
      ctx.stroke();

      ctx.fillStyle = '#EF233C';
      roundRectPath(ctx, p.x - 14, y - spH - 12, 28, 12, 4);
      ctx.fill();
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = '#FFD43B';
      ctx.font = '900 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🧨', p.x, y - spH - 6);
    } else if (p.type === 'niangao') {
      // Crispy golden-white rice cake slab
      const g = ctx.createLinearGradient(x, y, x, y + p.h);
      g.addColorStop(0, '#FFFBEB');
      g.addColorStop(0.65, '#FDE68A');
      g.addColorStop(1, '#D97706');
      ctx.fillStyle = g;
      roundRectPath(ctx, x, y, p.w, p.h, 11);
      ctx.fill();
      ctx.strokeStyle = '#92400E';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Subtle crack lines indicating fragile 1-bounce
      ctx.strokeStyle = 'rgba(146,64,14,0.55)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(p.x - 6, y + 2);
      ctx.lineTo(p.x + 2, y + p.h * 0.55);
      ctx.lineTo(p.x - 4, y + p.h - 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  return {
    playable() { return true; },
    layout(w, h) {
      const firstInit = platforms.length === 0;
      width = w;
      height = h;
      computeAvatarRects();
      if (firstInit) resetGame();
    },
    restart() {
      resetGame();
    },
    update(dt) {
      time += dt;
      juice.update(dt);

      // Update background sky fireworks
      for (let i = skyBursts.length - 1; i >= 0; i--) {
        const b = skyBursts[i];
        b.life -= dt;
        if (b.life <= 0) { skyBursts.splice(i, 1); continue; }
        for (const s of b.sparks) {
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          s.vy += 120 * dt;
          s.vx *= 0.97;
        }
      }

      // Knocked flying salted fishes
      for (let i = knockedFishes.length - 1; i >= 0; i--) {
        const kf = knockedFishes[i];
        kf.life -= dt;
        if (kf.life <= 0) { knockedFishes.splice(i, 1); continue; }
        kf.x += kf.vx * dt;
        kf.y += kf.vy * dt;
        kf.vy += 900 * dt;
        kf.rot += kf.vrot * dt;
      }

      if (phase !== 'play') return;

      player.squash = Math.max(0, player.squash - dt * 3.8);
      player.scarfWave += dt * 11;
      if (player.spin > 0) {
        player.spin = Math.max(0, player.spin - dt * 11);
      }
      if (player.dizzyTimer > 0) {
        player.dizzyTimer = Math.max(0, player.dizzyTimer - dt);
      }

      // Horizontal steering (drag follow + keyboard support)
      let targetVx = player.vx * 0.88;
      if (pointerDown) {
        const dx = pointerX - player.x;
        targetVx = Math.max(-540, Math.min(540, dx * 10.5));
      } else if (keyLeft || keyRight) {
        targetVx = (keyRight ? 1 : -1) * 400;
      }
      if (player.dizzyTimer > 0) {
        targetVx *= 0.45;
      }
      player.vx = lerp(player.vx, targetVx, Math.min(1, dt * 16));
      if (Math.abs(player.vx) > 20) {
        player.facing = player.vx > 0 ? 1 : -1;
      }

      // Vertical physics (Rocket mode vs normal gravity)
      const prevY = player.y;
      if (player.rocketTimer > 0) {
        player.rocketTimer = Math.max(0, player.rocketTimer - dt);
        player.vy = -1080;
        if (Math.random() < 0.75) {
          juice.burst(player.x + (Math.random() - 0.5) * 16, player.y - cameraY + 34, 2, ['#FFD43B', '#FF595E', '#FFF3BF'], 120, 5);
        }
      } else {
        player.vy += GRAVITY * dt;
      }

      player.x += player.vx * dt;
      player.y += player.vy * dt;

      // Seamless horizontal edge wrap-around
      if (player.x < -24) player.x = width + 24;
      if (player.x > width + 24) player.x = -24;

      // Moving platforms
      for (const p of platforms) {
        if (p.bounceAnim > 0) p.bounceAnim = Math.max(0, p.bounceAnim - dt * 5);
        if (p.type === 'lantern' && !p.broken) {
          p.x += p.dir * p.speed * dt;
          const half = p.w * 0.5 + 12;
          if (p.x < half) { p.x = half; p.dir = 1; }
          if (p.x > width - half) { p.x = width - half; p.dir = -1; }
        }
      }

      // Platform landing check (only when falling and not in rocket mode)
      if (player.vy > 0 && player.rocketTimer <= 0) {
        const feetPrev = prevY + 34;
        const feetNow = player.y + 34;
        for (const p of platforms) {
          if (p.broken) continue;
          const topY = p.y - p.h * 0.5;
          if (
            feetPrev <= topY + 12 &&
            feetNow >= topY - 4 &&
            Math.abs(player.x - p.x) <= p.w * 0.5 + 22
          ) {
            player.y = topY - 34;
            player.squash = 1;
            p.bounceAnim = 1;
            streak++;
            bestStreak = Math.max(bestStreak, streak);

            if (p.type === 'cracker') {
              player.vy = SPRING_VY;
              player.spin = Math.PI * 2;
              audio.play('rocket', 0.72, 1.05);
              audio.play('firework', 0.65);
              juice.addShake(11);
              juice.burst(p.x, topY - cameraY, 24, ['#FFD43B', '#FF595E', '#FFF3BF', '#FF922B'], 340, 7);
              juice.ring(p.x, topY - cameraY, 95, '#FFD43B');
              juice.floatText(p.x, topY - cameraY - 26, '🧨 窜天猴起飞!', '#FFD43B', 24);
              spawnSkyFirework(p.x, Math.max(90, topY - cameraY - 120), true);
            } else if (p.type === 'niangao') {
              player.vy = JUMP_VY;
              p.broken = true;
              audio.play('crack', 0.75);
              juice.burst(p.x, topY - cameraY, 16, ['#FFFBEB', '#FDE68A', '#F59E0B'], 220, 6);
              juice.floatText(p.x, topY - cameraY - 20, '咔嚓!', '#FFF3BF', 20);
            } else {
              player.vy = JUMP_VY;
              audio.play('jump', 0.58, 0.96 + Math.min(0.3, streak * 0.015));
              juice.burst(p.x, topY - cameraY, 8, ['#FFD43B', '#FF6B6B'], 150, 4.5);
            }
            break;
          }
        }
      }

      // Collectibles
      for (const it of items) {
        if (it.taken) continue;
        it.phase += dt * 3;
        const dx = player.x - it.x;
        const dy = player.y - it.y;
        if (dx * dx + dy * dy < 44 * 44) {
          it.taken = true;
          const sy = it.y - cameraY;
          if (it.type === 'ingot') {
            bonusMeters += 88;
            ingotCount++;
            audio.play('coin', 0.78, 1.0 + Math.min(0.25, ingotCount * 0.02));
            juice.burst(it.x, sy, 14, ['#FFD43B', '#FFF3BF', '#F59E0B'], 240, 6);
            juice.floatText(it.x, sy - 16, '🪙 +88m', '#FFD43B', 24);
          } else if (it.type === 'rocket') {
            player.rocketTimer = 2.0;
            player.dizzyTimer = 0;
            audio.play('rocket', 0.88, 1.0);
            audio.play('firework', 0.72);
            juice.addShake(12);
            juice.burst(it.x, sy, 26, ['#FF595E', '#FFD43B', '#FFF3BF'], 350, 7);
            juice.ring(it.x, sy, 110, '#FF595E');
            juice.floatText(it.x, sy - 24, '🧧 福字火箭冲刺!', '#FFD43B', 26);
            spawnSkyFirework(width * 0.5, height * 0.25, true);
          }
        }
      }

      // Hazards (Salted Fish)
      for (const hz of hazards) {
        if (!hz.alive) continue;
        hz.phase += dt * hz.speed;
        hz.x = hz.baseX + Math.sin(hz.phase) * hz.amp;
        const dx = player.x - hz.x;
        const dy = player.y - hz.y;
        if (dx * dx + dy * dy < 40 * 40) {
          const sy = hz.y - cameraY;
          if (player.rocketTimer > 0 || (player.vy > 0 && player.y < hz.y - 6)) {
            // Stomp or smash fish!
            hz.alive = false;
            bonusMeters += 120;
            if (player.rocketTimer <= 0) {
              player.vy = JUMP_VY * 1.15;
              player.squash = 1;
            }
            audio.play('fish_slap', 0.82);
            juice.addShake(9);
            juice.burst(hz.x, sy, 18, ['#FFD43B', '#4CC9F0', '#FFFFFF'], 280, 6);
            juice.floatText(hz.x, sy - 22, '踩飞咸鱼! +120m', '#FFD43B', 23);
            knockedFishes.push({
              x: hz.x, y: sy, vx: (Math.random() < 0.5 ? -1 : 1) * 260, vy: -320, rot: 0, vrot: 14, life: 1.0,
            });
          } else if (player.dizzyTimer <= 0) {
            // Side/bottom bonk!
            hz.alive = false;
            player.dizzyTimer = 0.55;
            player.vy = Math.max(player.vy, 160);
            player.vx = (player.x < hz.x ? -1 : 1) * 260;
            streak = 0;
            audio.play('fish_slap', 0.85, 0.82);
            juice.addShake(14);
            juice.burst(hz.x, sy, 14, ['#A3E635', '#FDE047', '#FFFFFF'], 210, 6);
            juice.floatText(hz.x, sy - 16, '🐟 哎哟好臭!', '#BEF264', 24);
          }
        }
      }

      // Camera follows peak height
      const targetCam = player.y - height * 0.42;
      if (targetCam < cameraY) {
        cameraY = targetCam;
      }
      const climbNow = Math.max(0, baseY - player.y);
      if (climbNow > maxClimbPx) maxClimbPx = climbNow;

      // Altitude milestone fireworks
      const alt = getAltitude();
      if (alt >= nextMilestone) {
        audio.play('combo', 0.72);
        spawnSkyFirework(width * 0.3, height * 0.24, true);
        spawnSkyFirework(width * 0.7, height * 0.28, true);
        juice.floatText(width * 0.5, height * 0.28, `🎆 突破 ${nextMilestone} 米!`, '#FFD43B', 28);
        nextMilestone += nextMilestone < 2000 ? 500 : 1000;
      }

      ensurePlatformsAbove();

      // Cull old below-screen entities
      const cullY = cameraY + height + 120;
      platforms = platforms.filter((p) => p.y < cullY && !p.broken);
      items = items.filter((it) => it.y < cullY && !it.taken);
      hazards = hazards.filter((hz) => hz.y < cullY && hz.alive);

      // Fall check -> Game over
      if (player.y - cameraY > height + 65) {
        phase = 'over';
        progress.score = alt;
        audio.play(alt >= 600 ? 'win' : 'fail', 0.75);
        if (alt >= 600) {
          spawnSkyFirework(width * 0.28, height * 0.24, true);
          spawnSkyFirework(width * 0.72, height * 0.22, true);
        }
      }
    },
    pointer(type, pt) {
      if (type === 'pointerdown') {
        audio.unlock();
        if (soundRect && hitRect(pt, soundRect)) {
          audio.toggleMute();
          audio.play('click', 0.6);
          return;
        }
        if (phase === 'over') {
          if (resultBtns.btnRect && hitRect(pt, resultBtns.btnRect)) {
            audio.play('click', 0.7);
            resetGame();
            return;
          }
          if (resultBtns.extraRect && hitRect(pt, resultBtns.extraRect)) {
            const idx = EGGY_IDS.indexOf(progress.selectedEggy || 'yellow');
            progress.selectedEggy = EGGY_IDS[(idx + 1) % EGGY_IDS.length];
            audio.play('pop', 0.7);
            resetGame();
            return;
          }
          return;
        }
        // Quick Eggy character picker near launchpad (altitude < 50m)
        if (getAltitude() < 50) {
          for (const ar of avatarRects) {
            if (hitRect(pt, ar)) {
              progress.selectedEggy = ar.id;
              player.squash = 0.85;
              audio.play('pop', 0.75);
              juice.burst(ar.x + ar.w / 2, ar.y + ar.h / 2, 12, ['#FFD43B', '#FFFFFF'], 180, 5);
              juice.floatText(width * 0.5, ar.y - 16, `${EGGY_INFO[ar.id].name} 出战!`, '#FFD43B', 22);
              return;
            }
          }
        }
        pointerDown = true;
        pointerX = pt.x;
      } else if (type === 'pointermove') {
        if (pointerDown) pointerX = pt.x;
      } else if (type === 'pointerup' || type === 'pointercancel') {
        pointerDown = false;
      }
    },
    draw(ctx, w, h) {
      const alt = getAltitude();
      const safe = bridge.getSafeRect();

      ctx.save();
      juice.applyShake(ctx);
      drawFestiveBackground(ctx, w, h, alt);

      // Sky fireworks
      for (const b of skyBursts) {
        const a = Math.max(0, b.life / b.maxLife);
        ctx.save();
        ctx.globalAlpha = a;
        for (const s of b.sparks) {
          ctx.fillStyle = s.color;
          ctx.beginPath();
          ctx.arc(s.x, s.y, 2.5 + a * 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Platforms
      for (const p of platforms) drawPlatform(ctx, p);

      // Collectibles
      for (const it of items) {
        if (it.taken) continue;
        const sy = it.y - cameraY + Math.sin(it.phase) * 5;
        if (sy < -50 || sy > h + 50) continue;
        if (it.type === 'ingot') drawIngot(ctx, it.x, sy, 18, it.phase);
        else drawFuRocket(ctx, it.x, sy, 20, it.phase);
      }

      // Salted fish hazards
      const fishImg = assets.getProp('prop_fish');
      for (const hz of hazards) {
        if (!hz.alive) continue;
        const sy = hz.y - cameraY;
        if (sy < -60 || sy > h + 60) continue;
        ctx.save();
        ctx.strokeStyle = 'rgba(190,242,100,0.55)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(hz.x, sy, 28 + Math.sin(time * 8) * 3, 0, Math.PI * 2);
        ctx.stroke();
        drawSprite(ctx, fishImg, hz.x, sy, 66, 66, {
          rot: Math.sin(hz.phase * 1.6) * 0.25,
          flipX: Math.cos(hz.phase) < 0,
        });
        ctx.restore();
      }

      // Knocked flying fishes
      for (const kf of knockedFishes) {
        drawSprite(ctx, fishImg, kf.x, kf.y, 62, 62, { rot: kf.rot, alpha: Math.min(1, kf.life * 1.5) });
      }

      // Player Eggy
      const py = player.y - cameraY;
      const eggyId = progress.selectedEggy || 'yellow';
      const pose = player.rocketTimer > 0 ? 'pose' : (player.vy < 0 ? 'walk' : 'look');
      const eggyImg = assets.getEggy(eggyId, pose);
      const sq = Math.sin(player.squash * Math.PI) * 0.24;

      ctx.save();
      ctx.translate(player.x, py);

      // Rocket backpack & flame
      if (player.rocketTimer > 0) {
        const flameH = 38 + Math.random() * 24;
        const fg = ctx.createLinearGradient(0, 12, 0, 20 + flameH);
        fg.addColorStop(0, '#FFF3BF');
        fg.addColorStop(0.5, '#FF922B');
        fg.addColorStop(1, 'rgba(239,35,60,0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.moveTo(-14, 24);
        ctx.lineTo(0, 26 + flameH);
        ctx.lineTo(14, 24);
        ctx.closePath();
        ctx.fill();

        // Shield glow ring
        ctx.strokeStyle = 'rgba(255,212,59,0.75)';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(0, 0, 44 + Math.sin(time * 18) * 3, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Festive red-gold scarf tail trailing
      ctx.strokeStyle = '#EF233C';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-player.facing * 12, 12);
      ctx.quadraticCurveTo(
        -player.facing * 28,
        16 + Math.sin(player.scarfWave) * 7,
        -player.facing * 38,
        24 + Math.cos(player.scarfWave) * 6
      );
      ctx.stroke();
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Golden festive halo above Eggy
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, -38, 18, 6, 0, 0, Math.PI * 2);
      ctx.stroke();

      const tilt = Math.max(-0.22, Math.min(0.22, player.vx / 1400)) + player.spin;
      drawSprite(ctx, eggyImg, 0, 0, 82, 82, {
        scaleX: 1 + sq,
        scaleY: 1 - sq * 0.78,
        rot: tilt,
        flipX: player.facing < 0,
      });

      // Dizzy stars when bonked
      if (player.dizzyTimer > 0) {
        ctx.fillStyle = '#FEF08A';
        ctx.font = '700 18px system-ui, sans-serif';
        ctx.textAlign = 'center';
        for (let k = 0; k < 3; k++) {
          const a = time * 10 + (k * Math.PI * 2) / 3;
          ctx.fillText('✦', Math.cos(a) * 24, -44 + Math.sin(a) * 7);
        }
      }
      ctx.restore();

      juice.draw(ctx);
      ctx.restore();

      // Subtle top HUD gradient scrim so scrolling golden platforms never clash with HUD counters
      const hudScrim = ctx.createLinearGradient(0, 0, 0, safe.top + 62);
      hudScrim.addColorStop(0, 'rgba(32, 3, 9, 0.72)');
      hudScrim.addColorStop(1, 'rgba(32, 3, 9, 0)');
      ctx.fillStyle = hudScrim;
      ctx.fillRect(0, 0, w, safe.top + 62);

      // Top HUD
      drawBadge(ctx, safe.left + 86, safe.top + 22, `🧧 ${alt.toLocaleString()} 米`, {
        bg: 'rgba(66,5,13,0.78)',
        color: '#FFD43B',
        border: '#FFD43B',
        fontSize: 19,
        h: 38,
      });
      if (ingotCount > 0) {
        drawBadge(ctx, safe.left + 196, safe.top + 22, `🪙 ${ingotCount}`, {
          bg: 'rgba(66,5,13,0.72)',
          color: '#FFF3BF',
          border: 'rgba(255,212,59,0.55)',
          fontSize: 15,
          h: 32,
        });
      }
      soundRect = drawSoundButton(ctx, safe.right - 22, safe.top + 22, audio.muted);

      // Character picker strip near start (altitude < 50m)
      if (phase === 'play' && alt < 50) {
        ctx.save();
        ctx.textAlign = 'center';
        ctx.fillStyle = '#FFF3BF';
        ctx.font = '800 14px "PingFang SC", system-ui, sans-serif';
        const firstAr = avatarRects[0];
        if (firstAr) {
          ctx.fillText('👆 左右滑动踩红包冲天 · 点下方切换蛋仔', w / 2, firstAr.y - 14);
        }
        for (const ar of avatarRects) {
          const selected = (progress.selectedEggy || 'yellow') === ar.id;
          ctx.fillStyle = selected ? 'rgba(255,212,59,0.92)' : 'rgba(66,5,13,0.68)';
          ctx.beginPath();
          ctx.arc(ar.x + ar.w / 2, ar.y + ar.h / 2, ar.w / 2, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = selected ? '#FFFFFF' : 'rgba(255,212,59,0.55)';
          ctx.lineWidth = selected ? 3 : 1.5;
          ctx.stroke();
          drawSprite(ctx, assets.getEggy(ar.id, 'pose'), ar.x + ar.w / 2, ar.y + ar.h / 2, ar.w * 0.85, ar.h * 0.85);
        }
        ctx.restore();
      }

      // Game Over Result Card
      if (phase === 'over') {
        const pun = BLESSING_PUNS.find((b) => alt >= b.min) || BLESSING_PUNS[BLESSING_PUNS.length - 1];
        resultBtns = drawResultCard(ctx, w, h, {
          title: '2027 步步高升',
          scoreText: `冲上 ${alt.toLocaleString()} 米`,
          badge: pun.badge,
          subtitle: `收下金元宝 ×${ingotCount} · 最高连弹 ×${bestStreak}`,
          img: assets.getEggy(eggyId, 'pose'),
          accent: '#FFD43B',
          btnLabel: '再来一局',
          extraBtnLabel: '换只蛋仔再冲',
        });
      }
    },
    cancel() {
      pointerDown = false;
      keyLeft = false;
      keyRight = false;
    },
  };
}
