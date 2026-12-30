import { hitRect } from '../../../shared/canvas-ui.js';
import { createHeavenGateCore } from '../game-core.js';

function makeRadialSprite(size, stops, scaleY = 1) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = Math.max(16, Math.round(size * scaleY));
  const cx = c.getContext('2d');
  if (!cx) return c;
  cx.save();
  cx.scale(1, c.height / size);
  const r = size * 0.5;
  const g = cx.createRadialGradient(r, r, 0, r, r, r);
  for (let i = 0; i < stops.length; i++) g.addColorStop(stops[i][0], stops[i][1]);
  cx.fillStyle = g;
  cx.fillRect(0, 0, size, size);
  cx.restore();
  return c;
}

function makeSlashBeamSprite() {
  const w = 256;
  const h = 36;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const cx = c.getContext('2d');
  if (!cx) return c;
  const cy = h * 0.5;

  // Outer electric celadon-gold sword aura sheath (tapered needle)
  const gOuter = cx.createLinearGradient(0, cy, w, cy);
  gOuter.addColorStop(0.0, 'rgba(34, 211, 238, 0)');
  gOuter.addColorStop(0.28, 'rgba(56, 189, 248, 0.34)');
  gOuter.addColorStop(0.68, 'rgba(253, 224, 71, 0.85)');
  gOuter.addColorStop(0.88, 'rgba(255, 251, 235, 0.96)');
  gOuter.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
  cx.fillStyle = gOuter;
  cx.beginPath();
  cx.moveTo(0, cy);
  cx.quadraticCurveTo(w * 0.65, cy - 11, w, cy);
  cx.quadraticCurveTo(w * 0.65, cy + 11, 0, cy);
  cx.closePath();
  cx.fill();

  // Razor-sharp incandescent white-gold core blade
  const gCore = cx.createLinearGradient(w * 0.14, cy, w, cy);
  gCore.addColorStop(0.0, 'rgba(255, 255, 255, 0)');
  gCore.addColorStop(0.52, 'rgba(254, 249, 195, 0.92)');
  gCore.addColorStop(0.86, 'rgba(255, 255, 255, 1)');
  gCore.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
  cx.fillStyle = gCore;
  cx.beginPath();
  cx.moveTo(w * 0.12, cy);
  cx.quadraticCurveTo(w * 0.72, cy - 3.6, w * 0.99, cy);
  cx.quadraticCurveTo(w * 0.72, cy + 3.6, w * 0.12, cy);
  cx.closePath();
  cx.fill();

  return c;
}

function drawSwordQiArcs(ctx, cx, cy, rx, ry, alphaGold, alphaCyan, lineWidth) {
  // Organic open top & bottom sword-qi shockwave crescents (no closed wireframe eye!)
  ctx.lineCap = 'round';
  ctx.lineWidth = lineWidth;

  // Upper gold-amber sword wave (sweeping left-to-right arc)
  ctx.strokeStyle = `rgba(253, 224, 71, ${alphaGold.toFixed(3)})`;
  ctx.beginPath();
  ctx.moveTo(cx - rx * 0.78, cy - ry * 0.22);
  ctx.quadraticCurveTo(cx - rx * 0.06, cy - ry * 1.18, cx + rx * 0.62, cy - ry * 0.34);
  ctx.stroke();

  // Lower electric celadon counter-wave (sweeping right-to-left arc)
  ctx.strokeStyle = `rgba(103, 232, 249, ${alphaCyan.toFixed(3)})`;
  ctx.beginPath();
  ctx.moveTo(cx + rx * 0.78, cy + ry * 0.22);
  ctx.quadraticCurveTo(cx + rx * 0.06, cy + ry * 1.18, cx - rx * 0.62, cy + ry * 0.34);
  ctx.stroke();
}

export function createFeed(progress, bridge) {
  const core = createHeavenGateCore({ isFeed: true });
  let t = 0;
  let lastLayout = null;
  let ctaCenter = { x: 195, y: 600 };
  let ctaRect = { x: 40, y: 550, w: 310, h: 100 };
  let riftDims = { w: 300, h: 118, txtW: 170, txtH: 82 };

  // Pre-baked tiny glow sprites (zero runtime shadowBlur, zero per-frame gradients!)
  const sprVoid = makeRadialSprite(128, [
    [0.0, 'rgba(4, 9, 22, 0.76)'],
    [0.48, 'rgba(6, 12, 28, 0.56)'],
    [0.78, 'rgba(6, 12, 28, 0.18)'],
    [1.0, 'rgba(6, 12, 28, 0)'],
  ], 0.46);
  const sprGold = makeRadialSprite(64, [
    [0.0, 'rgba(255, 251, 235, 0.95)'],
    [0.25, 'rgba(253, 224, 71, 0.62)'],
    [0.62, 'rgba(245, 158, 11, 0.18)'],
    [1.0, 'rgba(245, 158, 11, 0)'],
  ]);
  const sprCyan = makeRadialSprite(64, [
    [0.0, 'rgba(236, 254, 255, 0.95)'],
    [0.28, 'rgba(103, 232, 249, 0.55)'],
    [0.64, 'rgba(34, 211, 238, 0.15)'],
    [1.0, 'rgba(34, 211, 238, 0)'],
  ]);
  const sprSlashBeam = makeSlashBeamSprite();

  // Load spatial sword-slash rift & flying-white calligraphy "剑来！"
  const imgRift = new Image();
  imgRift.decoding = 'async';
  imgRift.src = './assets/feed_rift_slash.webp';

  const imgText = new Image();
  imgText.decoding = 'async';
  imgText.src = './assets/feed_jianlai_text.webp';

  // Fixed ring-buffer spark pool (zero GC!)
  const SPARK_MAX = 26;
  const sparks = Array.from({ length: SPARK_MAX }, (_, idx) => ({
    alive: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    life: 0,
    maxLife: 0.5,
    size: 8,
    cyan: idx % 3 === 0,
  }));
  let sparkCursor = 0;

  // Deterministic ambient rift embers (14 floating sparks)
  const embers = Array.from({ length: 14 }, (_, i) => ({
    phase: (i * 0.71) % 1,
    speed: 0.34 + (i % 5) * 0.08,
    rx: ((i * 37) % 100) / 100 - 0.5,
    drift: (i % 2 === 0 ? 1 : -1) * (5 + (i % 4) * 3),
    size: 5 + (i % 4) * 2.4,
    cyan: i % 3 === 0,
  }));

  // Slash cycle state (~2.45s loop, first flash arrives quickly at ~0.85s)
  const SLASH_PERIOD = 2.45;
  const SLASH_DUR = 0.28;
  let lastSlashCycle = -1;
  let lastSpawnStep = -1;
  let tapBurstT = 0;

  function spawnSpark(x, y, vx, vy, maxLife, size, cyan) {
    const s = sparks[sparkCursor];
    sparkCursor = (sparkCursor + 1) % SPARK_MAX;
    s.alive = true;
    s.x = x;
    s.y = y;
    s.vx = vx;
    s.vy = vy;
    s.life = 0;
    s.maxLife = maxLife;
    s.size = size;
    s.cyan = cyan;
  }

  setTimeout(() => core.audio.preload(), 150);

  return {
    playable() { return true; },
    layout(w, h) {
      const safe = bridge.getSafeRect();
      // Place rift gracefully near safe.bottom so swordsman stays clearly visible above & Douyin chrome clear on right/bottom
      const cy = Math.round(safe.bottom - 35);
      const symW = bridge.getSymSafeWidth(cy, 12);
      const riftW = Math.round(Math.min(w * 0.78, Math.max(symW + 24, 260), 302));
      const riftH = Math.round(riftW * (267 / 680));
      const txtW = Math.round(Math.min(176, symW * 0.72, riftW * 0.58));
      const txtH = Math.round(txtW * (232 / 480));

      ctaCenter = { x: w * 0.5, y: cy };
      riftDims = { w: riftW, h: riftH, txtW, txtH };
      ctaRect = {
        x: ctaCenter.x - riftW * 0.48,
        y: cy - Math.max(riftH, txtH) * 0.54,
        w: riftW * 0.96,
        h: Math.max(riftH, txtH) * 1.08,
      };
    },
    update(dt) {
      t += dt;
      if (tapBurstT > 0) tapBurstT = Math.max(0, tapBurstT - dt);
      core.update(dt, lastLayout);

      // Update ring-buffer sparks
      for (let i = 0; i < SPARK_MAX; i++) {
        const s = sparks[i];
        if (!s.alive) continue;
        s.life += dt;
        if (s.life >= s.maxLife) {
          s.alive = false;
          continue;
        }
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vx *= 0.96;
        s.vy -= 14 * dt;
      }

      // Trigger crisp spark shower along horizontal sword-slash path
      const shifted = t + 1.60;
      const cycle = Math.floor(shifted / SLASH_PERIOD);
      const localT = shifted - cycle * SLASH_PERIOD;
      if (cycle !== lastSlashCycle) {
        lastSlashCycle = cycle;
        lastSpawnStep = -1;
      }
      if (localT >= 0.02 && localT <= SLASH_DUR) {
        const p = localT / SLASH_DUR;
        const step = Math.floor(p * 6);
        if (step > lastSpawnStep) {
          lastSpawnStep = step;
          const ease = 1 - Math.pow(1 - p, 2.2);
          const sx = ctaCenter.x + (ease - 0.5) * riftDims.w * 0.86;
          const sy = ctaCenter.y + ((step % 2 === 0 ? -1 : 1) * 6);
          for (let k = 0; k < 2; k++) {
            const ang = (k === 0 ? -0.45 : 0.42) + ((step * 17) % 10 - 5) * 0.06;
            const spd = 48 + ((step * 29 + k * 41) % 65);
            spawnSpark(
              sx,
              sy,
              Math.cos(ang) * spd + 32,
              Math.sin(ang) * spd - 16,
              0.38 + ((step + k) % 3) * 0.14,
              7 + ((step + k) % 3) * 3,
              (step + k) % 3 === 0,
            );
          }
        }
      }
    },
    pointer(type, pt) {
      if (type !== 'pointerdown') return;
      core.audio.unlock();
      tapBurstT = 0.25;
      if (hitRect(pt, ctaRect)) {
        core.audio.play('sword_slash', 0.78, 1.0);
        bridge.enterDetail();
        return;
      }
      core.audio.play('sword_slash', 0.62, 1.05);
      bridge.enterDetail();
    },
    draw(ctx, w, h) {
      const safe = bridge.getSafeRect();
      lastLayout = core.draw(ctx, w, h, safe, { ctaTop: ctaRect.y });

      const cx = ctaCenter.x;
      const cy = ctaCenter.y;
      const rw = riftDims.w;
      const rh = riftDims.h;
      const tw = riftDims.txtW;
      const th = riftDims.txtH;

      // Compute periodic sword-slash animation state
      const shifted = t + 1.60;
      const localT = shifted % SLASH_PERIOD;
      const slashActive = localT <= SLASH_DUR;
      const slashP = slashActive ? localT / SLASH_DUR : 0;
      // Flare peaks right as slash sweeps across center (~0.08..0.28s), decays smoothly over 0.45s
      const afterSlash = localT >= 0.06 && localT < 0.62 ? (localT - 0.06) / 0.56 : 1;
      const slashFlare = localT < 0.06
        ? (localT / 0.06) * 0.35
        : (afterSlash < 1 ? Math.pow(1 - afterSlash, 2.0) : 0);
      const tapFlare = tapBurstT > 0 ? Math.min(1, tapBurstT * 4) : 0;
      const totalFlare = Math.min(1, slashFlare + tapFlare);

      // 1. Soft dark dimensional void behind rift core (creates abyssal depth & guarantees crisp contrast)
      ctx.save();
      ctx.globalAlpha = 0.86;
      ctx.drawImage(sprVoid, cx - rw * 0.39, cy - rh * 0.42, rw * 0.78, rh * 0.84);
      ctx.restore();

      // 2. Two staggered open twin sword-qi shockwave crescents (organic xianxia energy, zero closed frame!)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let rIdx = 0; rIdx < 2; rIdx++) {
        const rp = (t * 0.56 + rIdx * 0.5) % 1;
        const ease = 1 - Math.pow(1 - rp, 2.2);
        const fadeIn = Math.min(1, rp * 4.5);
        const rAlpha = fadeIn * (1 - rp) * (0.26 + totalFlare * 0.24);
        if (rAlpha > 0.015) {
          const rx = rw * (0.34 + ease * 0.16);
          const ry = rh * (0.24 + ease * 0.22);
          drawSwordQiArcs(ctx, cx, cy, rx, ry, rAlpha, rAlpha * 0.85, 1.5 - rp * 0.85);
        }
      }
      ctx.restore();

      // 3. Spatial Sword-Slash Rift (breathing + additive lightning ignition on slash!)
      const breatheX = 1 + Math.sin(t * 2.2) * 0.02 + totalFlare * 0.045;
      const breatheY = 1 + Math.cos(t * 2.8) * 0.032 + totalFlare * 0.08;
      const jitterY = slashFlare > 0.25 ? Math.sin(t * 95) * slashFlare * 1.4 : 0;

      const riftReady = imgRift.complete && imgRift.naturalWidth > 0;
      if (riftReady) {
        const dw = rw * breatheX;
        const dh = rh * breatheY;
        ctx.drawImage(imgRift, cx - dw * 0.5, cy - dh * 0.5 + jitterY, dw, dh);

        // Additive energy bloom pass — makes gold cracks & cyan sword-qi truly glow!
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.22 + 0.12 * Math.sin(t * 3.1) + totalFlare * 0.58;
        const bw = dw * (1.01 + totalFlare * 0.025);
        const bh = dh * (1.02 + totalFlare * 0.04);
        ctx.drawImage(imgRift, cx - bw * 0.5, cy - bh * 0.5 + jitterY, bw, bh);

        // Subtle left & right razor-tip cyan flares
        const tipGlowA = 0.34 + 0.18 * Math.sin(t * 3.8) + totalFlare * 0.42;
        ctx.globalAlpha = tipGlowA;
        ctx.drawImage(sprCyan, cx - dw * 0.48 - 22, cy - 12 + jitterY, 44, 24);
        ctx.drawImage(sprCyan, cx + dw * 0.48 - 22, cy - 12 + jitterY, 44, 24);
        ctx.restore();
      } else {
        // Sleek instant vector fallback before WebP decodes (first ~10ms)
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(sprSlashBeam, cx - rw * 0.48, cy - 16, rw * 0.96, 32);
        ctx.restore();
      }

      // 4. Ambient rising golden-cyan rift embers
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < embers.length; i++) {
        const e = embers[i];
        const ep = (t * e.speed + e.phase) % 1;
        const ex = cx + e.rx * rw * 0.72 + Math.sin(t * 2.4 + i) * e.drift;
        const ey = cy + 14 - ep * (rh * 0.58 + 20);
        const ea = Math.sin(ep * Math.PI) * (0.55 + totalFlare * 0.35);
        if (ea > 0.02) {
          ctx.globalAlpha = ea;
          const spr = e.cyan ? sprCyan : sprGold;
          const sz = e.size * (0.75 + 0.35 * (1 - ep));
          ctx.drawImage(spr, ex - sz * 0.5, ey - sz * 0.5, sz, sz);
        }
      }
      ctx.restore();

      // 5. Flying-White Gold-Foil Calligraphy "剑来！" (+ crisp elastic recoil during slash!)
      const floatY = Math.sin(t * 2.4) * 2.2;
      const recoilScale = 1 + Math.sin(t * 2.0) * 0.014 + slashFlare * 0.072 + tapFlare * 0.09;
      const jitterX = slashFlare > 0.35 ? Math.cos(t * 110) * slashFlare * 1.3 : 0;

      const textReady = imgText.complete && imgText.naturalWidth > 0;
      if (textReady) {
        const dtw = tw * recoilScale;
        const dth = th * recoilScale;
        const tx = cx - dtw * 0.5 + jitterX;
        const ty = cy - dth * 0.52 + floatY + jitterY;
        ctx.drawImage(imgText, tx, ty, dtw, dth);

        // Specular gold ignition flash over calligraphy right when sword-beam cleaves through!
        if (totalFlare > 0.06) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = totalFlare * 0.46;
          ctx.drawImage(imgText, tx, ty, dtw, dth);
          ctx.restore();
        }
      } else {
        ctx.save();
        ctx.font = '900 32px "Songti SC", "STSong", "Noto Serif SC", "PingFang SC", serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(5, 9, 22, 0.9)';
        ctx.strokeText('剑来！', cx, cy + floatY);
        ctx.fillStyle = '#FEF08A';
        ctx.fillText('剑来！', cx, cy + floatY);
        ctx.restore();
      }

      // 6. Periodic Razor-Sharp Horizontal Sword-Slash Beam ("唰！" cutting across the rift)
      if (slashActive) {
        const ease = 1 - Math.pow(1 - slashP, 2.3);
        const beamX = cx + (ease - 0.5) * rw * 1.16;
        const beamAlpha = Math.sin(slashP * Math.PI);
        const beamW = rw * (0.58 + 0.28 * beamAlpha);
        const beamH = 22 + 12 * beamAlpha;

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.translate(beamX, cy + jitterY);
        ctx.rotate(-0.045); // Slight heroic upward sword-slash angle
        ctx.globalAlpha = Math.min(1, beamAlpha * 1.15);
        ctx.drawImage(sprSlashBeam, -beamW * 0.72, -beamH * 0.5, beamW, beamH);

        // Bright star-glint at the sword-slash cutting tip
        const headX = beamW * 0.22;
        const flareSz = 34 + 22 * beamAlpha;
        ctx.globalAlpha = beamAlpha * 0.95;
        ctx.drawImage(sprGold, headX - flareSz * 0.5, -flareSz * 0.5, flareSz, flareSz);
        ctx.fillStyle = `rgba(255, 255, 255, ${(beamAlpha * 0.92).toFixed(3)})`;
        ctx.fillRect(headX - 18, -0.8, 36, 1.6);
        ctx.fillRect(headX - 0.8, -12, 1.6, 24);
        ctx.restore();
      }

      // 7. Burst sparks kicked up by the horizontal sword-slash
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < SPARK_MAX; i++) {
        const s = sparks[i];
        if (!s.alive) continue;
        const sp = s.life / s.maxLife;
        const sa = (1 - sp) * (1 - sp * 0.4);
        if (sa <= 0.02) continue;
        ctx.globalAlpha = sa;
        const spr = s.cyan ? sprCyan : sprGold;
        const sz = s.size * (1 - sp * 0.45);
        ctx.drawImage(spr, s.x - sz * 0.5, s.y - sz * 0.5, sz, sz);
      }
      ctx.restore();
    },
    cancel() {
      core.destroy();
    },
  };
}
