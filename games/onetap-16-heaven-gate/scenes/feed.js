import { hitRect } from '../../../shared/canvas-ui.js';
import { createHeavenGateCore } from '../game-core.js?v=20261230s';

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

// Compute 6 vertices of sleek chamfered blade-capsule (modern frosted-obsidian CTA silhouette)
function getBladeCapsulePts(cx, cy, w, h, cut) {
  const hw = w * 0.5;
  const hh = h * 0.5;
  return [
    { x: cx - hw + cut, y: cy - hh },
    { x: cx + hw - cut, y: cy - hh },
    { x: cx + hw, y: cy },
    { x: cx + hw - cut, y: cy + hh },
    { x: cx - hw + cut, y: cy + hh },
    { x: cx - hw, y: cy },
  ];
}

function tracePoly(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
}

// Pre-bake sleek translucent obsidian glass blade-capsule (regenerated ONLY on resize -> 0 per-frame gradients!)
function makeCapsuleSprite(w, h) {
  const pad = 8;
  const dpr = 3;
  const cw = Math.round((w + pad * 2) * dpr);
  const ch = Math.round((h + pad * 2) * dpr);
  const c = document.createElement('canvas');
  c.width = cw;
  c.height = ch;
  const ctx = c.getContext('2d');
  if (!ctx) return { canvas: c, pad, w, h, pts: [], totalLen: 1, segLens: [] };

  ctx.scale(dpr, dpr);
  const cx = pad + w * 0.5;
  const cy = pad + h * 0.5;
  const cut = Math.round(h * 0.36);
  const pts = getBladeCapsulePts(cx, cy, w, h, cut);

  // 1. Deep smoked obsidian-indigo translucent glass body (clearly separates UI button from video!)
  const bgGrad = ctx.createLinearGradient(cx, cy - h * 0.5, cx, cy + h * 0.5);
  bgGrad.addColorStop(0.0, 'rgba(13, 22, 46, 0.80)');
  bgGrad.addColorStop(0.48, 'rgba(6, 11, 26, 0.86)');
  bgGrad.addColorStop(1.0, 'rgba(15, 25, 50, 0.78)');
  tracePoly(ctx, pts);
  ctx.fillStyle = bgGrad;
  ctx.fill();

  // 2. Subtle warm golden-jade inner heart illumination so the glass feels alive & pressable
  const coreGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, w * 0.48);
  coreGrad.addColorStop(0.0, 'rgba(251, 191, 36, 0.24)');
  coreGrad.addColorStop(0.55, 'rgba(34, 211, 238, 0.08)');
  coreGrad.addColorStop(1.0, 'rgba(34, 211, 238, 0)');
  tracePoly(ctx, pts);
  ctx.fillStyle = coreGrad;
  ctx.fill();

  // 3. Crisp top glass specular sheen bevel (classic modern tactile button cue)
  ctx.save();
  tracePoly(ctx, pts);
  ctx.clip();
  const topSheen = ctx.createLinearGradient(cx, cy - h * 0.5, cx, cy - h * 0.04);
  topSheen.addColorStop(0.0, 'rgba(255, 251, 235, 0.24)');
  topSheen.addColorStop(0.55, 'rgba(254, 240, 138, 0.06)');
  topSheen.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = topSheen;
  ctx.fillRect(pad, pad, w, h * 0.48);
  ctx.restore();

  // 4. Razor-sharp outer metallic gold-cyan bevel rim
  const rimGrad = ctx.createLinearGradient(cx - w * 0.5, cy - h * 0.5, cx + w * 0.5, cy + h * 0.5);
  rimGrad.addColorStop(0.0, 'rgba(103, 232, 249, 0.82)');
  rimGrad.addColorStop(0.28, 'rgba(254, 240, 138, 0.94)');
  rimGrad.addColorStop(0.52, 'rgba(255, 251, 235, 0.98)');
  rimGrad.addColorStop(0.76, 'rgba(251, 191, 36, 0.92)');
  rimGrad.addColorStop(1.0, 'rgba(103, 232, 249, 0.82)');
  tracePoly(ctx, pts);
  ctx.strokeStyle = rimGrad;
  ctx.lineWidth = 1.65;
  ctx.stroke();

  // 5. Delicate inner hairline bevel (3px inset) for tactile precision
  const inPts = getBladeCapsulePts(cx, cy, w - 7, h - 6, Math.max(8, cut - 2));
  tracePoly(ctx, inPts);
  ctx.strokeStyle = 'rgba(255, 251, 235, 0.22)';
  ctx.lineWidth = 0.8;
  ctx.stroke();

  // Precompute local perimeter coordinates (centered at 0,0) for chase-light comets
  const relPts = getBladeCapsulePts(0, 0, w, h, cut);
  const segLens = [];
  let totalLen = 0;
  for (let i = 0; i < relPts.length; i++) {
    const a = relPts[i];
    const b = relPts[(i + 1) % relPts.length];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    segLens.push(len);
    totalLen += len;
  }

  return { canvas: c, pad, w, h, pts: relPts, segLens, totalLen };
}

function samplePerimeter(capsule, dist) {
  let d = ((dist % capsule.totalLen) + capsule.totalLen) % capsule.totalLen;
  const pts = capsule.pts;
  for (let i = 0; i < pts.length; i++) {
    const seg = capsule.segLens[i];
    if (d <= seg || i === pts.length - 1) {
      const f = seg > 0 ? d / seg : 0;
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
    }
    d -= seg;
  }
  return pts[0];
}

function drawSwordQiArcs(ctx, cx, cy, rx, ry, alphaGold, alphaCyan, lineWidth) {
  ctx.lineCap = 'round';
  ctx.lineWidth = lineWidth;

  ctx.strokeStyle = `rgba(253, 224, 71, ${alphaGold.toFixed(3)})`;
  ctx.beginPath();
  ctx.moveTo(cx - rx * 0.78, cy - ry * 0.22);
  ctx.quadraticCurveTo(cx - rx * 0.06, cy - ry * 1.18, cx + rx * 0.62, cy - ry * 0.34);
  ctx.stroke();

  ctx.strokeStyle = `rgba(103, 232, 249, ${alphaCyan.toFixed(3)})`;
  ctx.beginPath();
  ctx.moveTo(cx + rx * 0.78, cy + ry * 0.22);
  ctx.quadraticCurveTo(cx + rx * 0.06, cy + ry * 1.18, cx - rx * 0.62, cy + ry * 0.34);
  ctx.stroke();
}

// Sleek, high-craft semi-translucent pearl-gold touch gesture icon (origin = exact fingertip!)
function drawMinimalTapHand(ctx, x, y, pressScale, rotRad, alpha) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotRad);
  ctx.scale(pressScale, pressScale);
  ctx.globalAlpha = alpha;

  // Slender modern pointing-index hand silhouette (origin (0,0) = exact fingertip)
  ctx.beginPath();
  ctx.moveTo(-2.1, 2.0);
  ctx.quadraticCurveTo(0, -1.4, 2.1, 2.0);
  ctx.lineTo(2.4, 11.6);
  // Middle curled finger
  ctx.quadraticCurveTo(4.4, 10.2, 6.0, 12.0);
  ctx.lineTo(6.3, 14.4);
  // Ring curled finger
  ctx.quadraticCurveTo(8.1, 13.0, 9.6, 14.8);
  ctx.lineTo(9.8, 17.0);
  // Pinky outer edge into slender palm
  ctx.quadraticCurveTo(11.3, 16.2, 12.0, 18.2);
  ctx.quadraticCurveTo(12.2, 23.2, 8.8, 26.2);
  ctx.quadraticCurveTo(4.5, 28.4, 0.2, 26.2);
  // Graceful thumb
  ctx.quadraticCurveTo(-3.2, 23.8, -5.8, 19.2);
  ctx.quadraticCurveTo(-7.0, 17.2, -5.2, 15.8);
  ctx.quadraticCurveTo(-3.6, 14.8, -2.3, 17.0);
  ctx.lineTo(-2.1, 2.0);
  ctx.closePath();

  // Subtle dark depth rim (thin & crisp, never clunky!)
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.lineWidth = 2.0;
  ctx.strokeStyle = 'rgba(5, 10, 24, 0.62)';
  ctx.stroke();

  // Translucent luminous pearl-ivory fill
  ctx.fillStyle = 'rgba(255, 251, 238, 0.90)';
  ctx.fill();

  // Champagne-gold hairline edge + subtle finger separation creases
  ctx.lineWidth = 1.05;
  ctx.strokeStyle = 'rgba(254, 240, 138, 0.88)';
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(2.4, 12.4);
  ctx.lineTo(2.6, 16.8);
  ctx.moveTo(6.2, 14.4);
  ctx.lineTo(6.3, 18.0);
  ctx.lineWidth = 0.85;
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.36)';
  ctx.stroke();

  ctx.restore();
}

export function createFeed(progress, bridge) {
  const core = createHeavenGateCore({ isFeed: true });
  let t = 0;
  let lastLayout = null;
  let ctaCenter = { x: 195, y: 600 };
  let ctaRect = { x: 40, y: 550, w: 310, h: 100 };
  let riftDims = { w: 300, h: 118, txtW: 162, txtH: 78, btnW: 204, btnH: 50 };
  let capsuleSpr = null;

  // Pre-baked tiny glow sprites (zero runtime shadowBlur, zero per-frame gradients!)
  const sprVoid = makeRadialSprite(128, [
    [0.0, 'rgba(4, 9, 22, 0.72)'],
    [0.48, 'rgba(6, 12, 28, 0.48)'],
    [0.80, 'rgba(6, 12, 28, 0.14)'],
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

  // Synchronized Tap-Demo & Sword-Slash Choreography (every 2.25s):
  //   0.00..0.32s : Fingertip approaches & presses down onto capsule rim -> button depresses (0.965x)
  //   0.32s       : IMPACT! Concentric touch ripples burst + button springs back + horizontal sword-qi slashes across!
  //   0.32..0.60s : Blazing horizontal slash beam slices left -> right, sparks erupt!
  //   0.60..2.25s : Calm breathing glass rim + chase-light comets + gentle levitating hand ready for next cycle
  const CYCLE_PERIOD = 2.25;
  const IMPACT_T = 0.32;
  const SLASH_DUR = 0.28;
  let lastCycle = -1;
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
      // Leave crisp room below for the whisper-clean "轻点唤剑" micro-cue above Douyin author bar
      const cy = Math.round(safe.bottom - 50);
      const symW = bridge.getSymSafeWidth(cy, 12);
      const riftAspect = (imgRift && imgRift.naturalWidth > 0) ? (imgRift.naturalHeight / imgRift.naturalWidth) : (365 / 1120);
      const txtAspect = (imgText && imgText.naturalWidth > 0) ? (imgText.naturalHeight / imgText.naturalWidth) : (380 / 840);
      const riftW = Math.round(Math.min(w * 0.80, Math.max(symW + 24, 260), 308));
      const riftH = Math.round(riftW * riftAspect);
      // Sleek blade-capsule sits inside the rift so jagged lightning bursts wildly out left & right,
      // and calligraphy "剑来！" breaks heroically out past the top & bottom glass edges!
      const btnW = Math.round(Math.min(208, symW * 0.84, riftW * 0.70));
      const btnH = 48;
      const txtW = Math.round(Math.min(160, btnW * 0.79));
      const txtH = Math.round(txtW * txtAspect);

      ctaCenter = { x: w * 0.5, y: cy };
      if (!capsuleSpr || capsuleSpr.w !== btnW || capsuleSpr.h !== btnH) {
        capsuleSpr = makeCapsuleSprite(btnW, btnH);
      }
      riftDims = { w: riftW, h: riftH, txtW, txtH, btnW, btnH };
      ctaRect = {
        x: ctaCenter.x - riftW * 0.48,
        y: cy - Math.max(riftH, txtH) * 0.54,
        w: riftW * 0.96,
        h: Math.max(riftH, txtH) * 1.15,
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

      // Spawn spark burst along slash right after fingertip triggers impact
      const shifted = t + 1.45;
      const cycle = Math.floor(shifted / CYCLE_PERIOD);
      const localT = shifted - cycle * CYCLE_PERIOD;
      if (cycle !== lastCycle) {
        lastCycle = cycle;
        lastSpawnStep = -1;
      }
      const slashLocal = localT - IMPACT_T;
      if (slashLocal >= 0.01 && slashLocal <= SLASH_DUR) {
        const p = slashLocal / SLASH_DUR;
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
      const bw = riftDims.btnW;
      const bh = riftDims.btnH;
      const tw = riftDims.txtW;
      const th = riftDims.txtH;

      // Synchronized Tap-Demo & Sword-Slash timing (first impact triggers ~0.8s after load!)
      const shifted = t + 1.45;
      const localT = shifted % CYCLE_PERIOD;
      const slashLocal = localT - IMPACT_T;
      const slashActive = slashLocal >= 0 && slashLocal <= SLASH_DUR;
      const slashP = slashActive ? slashLocal / SLASH_DUR : 0;

      // Tactile button press-and-spring curve driven by the fingertip tap!
      let pressScale = 1.0;
      if (localT >= 0.16 && localT < IMPACT_T) {
        // Gentle depress right as finger touches down
        const p = (localT - 0.16) / (IMPACT_T - 0.16);
        pressScale = 1.0 - 0.042 * Math.sin(p * Math.PI * 0.5);
      } else if (localT >= IMPACT_T && localT < IMPACT_T + 0.34) {
        // Crisp elastic spring-out rebound as sword-qi erupts!
        const p = (localT - IMPACT_T) / 0.34;
        pressScale = 1.0 + Math.sin(p * Math.PI) * 0.055 * (1 - p * 0.4);
      } else {
        pressScale = 1.0 + Math.sin(t * 2.4) * 0.014;
      }

      // Flare peaks right after fingertip triggers impact & decays smoothly
      const afterImpact = slashLocal >= 0 && slashLocal < 0.62 ? slashLocal / 0.62 : 1;
      const slashFlare = afterImpact < 1 ? Math.pow(1 - afterImpact, 1.9) : 0;
      const tapFlare = tapBurstT > 0 ? Math.min(1, tapBurstT * 4) : 0;
      const totalFlare = Math.min(1, slashFlare + tapFlare);

      // 1. Soft dark dimensional void behind rift core
      ctx.save();
      ctx.globalAlpha = 0.80;
      ctx.drawImage(sprVoid, cx - rw * 0.40, cy - rh * 0.42, rw * 0.80, rh * 0.84);
      ctx.restore();

      // 2. Open twin sword-qi shockwave crescents (organic xianxia aura)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let rIdx = 0; rIdx < 2; rIdx++) {
        const rp = (t * 0.56 + rIdx * 0.5) % 1;
        const ease = 1 - Math.pow(1 - rp, 2.2);
        const fadeIn = Math.min(1, rp * 4.5);
        const rAlpha = fadeIn * (1 - rp) * (0.24 + totalFlare * 0.24);
        if (rAlpha > 0.015) {
          const rx = rw * (0.34 + ease * 0.16);
          const ry = rh * (0.24 + ease * 0.22);
          drawSwordQiArcs(ctx, cx, cy, rx, ry, rAlpha, rAlpha * 0.85, 1.45 - rp * 0.8);
        }
      }
      ctx.restore();

      // 3. Spatial Sword-Slash Rift tearing wildly out behind the sleek blade-capsule
      const breatheX = 1 + Math.sin(t * 2.2) * 0.02 + totalFlare * 0.048;
      const breatheY = 1 + Math.cos(t * 2.8) * 0.032 + totalFlare * 0.08;
      const jitterY = slashFlare > 0.25 ? Math.sin(t * 95) * slashFlare * 1.2 : 0;

      const riftReady = imgRift.complete && imgRift.naturalWidth > 0;
      if (riftReady) {
        const dw = rw * breatheX;
        const dh = rh * breatheY;
        ctx.drawImage(imgRift, cx - dw * 0.5, cy - dh * 0.5 + jitterY, dw, dh);

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.22 + 0.12 * Math.sin(t * 3.1) + totalFlare * 0.58;
        const gw = dw * (1.01 + totalFlare * 0.025);
        const gh = dh * (1.02 + totalFlare * 0.04);
        ctx.drawImage(imgRift, cx - gw * 0.5, cy - gh * 0.5 + jitterY, gw, gh);

        const tipGlowA = 0.34 + 0.18 * Math.sin(t * 3.8) + totalFlare * 0.42;
        ctx.globalAlpha = tipGlowA;
        ctx.drawImage(sprCyan, cx - dw * 0.48 - 22, cy - 12 + jitterY, 44, 24);
        ctx.drawImage(sprCyan, cx + dw * 0.48 - 22, cy - 12 + jitterY, 44, 24);
        ctx.restore();
      } else {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(sprSlashBeam, cx - rw * 0.48, cy - 16, rw * 0.96, 32);
        ctx.restore();
      }

      // 4. FOREGROUND INTERACTIVE ANCHOR: Translucent Obsidian Blade-Capsule + Twin Chase-Light Comets!
      // Clearly signals "pressable foreground UI button", while rift tears out sides & text breaks out top/bottom!
      if (capsuleSpr) {
        const cW = (capsuleSpr.w + capsuleSpr.pad * 2) * pressScale;
        const cH = (capsuleSpr.h + capsuleSpr.pad * 2) * pressScale;
        ctx.drawImage(capsuleSpr.canvas, cx - cW * 0.5, cy - cH * 0.5 + jitterY, cW, cH);

        // Subtle lightning rift shimmer shining THROUGH the smoked obsidian crystal!
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        if (riftReady) {
          const dw = rw * breatheX;
          const dh = rh * breatheY;
          ctx.globalAlpha = 0.28 + 0.08 * Math.sin(t * 3.1) + totalFlare * 0.26;
          ctx.drawImage(imgRift, cx - dw * 0.5, cy - dh * 0.5 + jitterY, dw, dh);
        }

        // Twin opposite-orbiting border chase-light comets (bright living interactive rim!)
        const orbitBase = (t * 155) % capsuleSpr.totalLen;
        for (let cIdx = 0; cIdx < 2; cIdx++) {
          const headDist = orbitBase + cIdx * capsuleSpr.totalLen * 0.5;
          const spr = cIdx === 0 ? sprGold : sprCyan;
          for (let n = 0; n < 5; n++) {
            const p = samplePerimeter(capsuleSpr, headDist - n * 8);
            const px = cx + p.x * pressScale;
            const py = cy + p.y * pressScale + jitterY;
            const sz = (23 - n * 3.8) * (1 + totalFlare * 0.28);
            ctx.globalAlpha = (0.90 - n * 0.17) * (0.90 + totalFlare * 0.25);
            ctx.drawImage(spr, px - sz * 0.5, py - sz * 0.5, sz, sz);
          }
        }
        // Whole-rim flash on tap impact
        if (totalFlare > 0.05) {
          ctx.globalAlpha = totalFlare * 0.45;
          ctx.drawImage(capsuleSpr.canvas, cx - cW * 0.5, cy - cH * 0.5 + jitterY, cW, cH);
        }
        ctx.restore();
      }

      // 5. Ambient rising golden-cyan rift embers
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < embers.length; i++) {
        const e = embers[i];
        const ep = (t * e.speed + e.phase) % 1;
        const ex = cx + e.rx * rw * 0.72 + Math.sin(t * 2.4 + i) * e.drift;
        const ey = cy + 14 - ep * (rh * 0.58 + 20);
        const ea = Math.sin(ep * Math.PI) * (0.52 + totalFlare * 0.35);
        if (ea > 0.02) {
          ctx.globalAlpha = ea;
          const spr = e.cyan ? sprCyan : sprGold;
          const sz = e.size * (0.75 + 0.35 * (1 - ep));
          ctx.drawImage(spr, ex - sz * 0.5, ey - sz * 0.5, sz, sz);
        }
      }
      ctx.restore();

      // 6. Hero Pop-Out Calligraphy "剑来！" (proudly breaking past the top & bottom capsule rims!)
      const jitterX = slashFlare > 0.35 ? Math.cos(t * 110) * slashFlare * 1.1 : 0;
      const textScale = pressScale * (1 + slashFlare * 0.032 + tapFlare * 0.06);
      const textReady = imgText.complete && imgText.naturalWidth > 0;
      if (textReady) {
        const dtw = tw * textScale;
        const dth = th * textScale;
        const tx = cx - dtw * 0.5 + jitterX;
        const ty = cy - dth * 0.52 + jitterY;
        ctx.drawImage(imgText, tx, ty, dtw, dth);

        if (totalFlare > 0.06) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = totalFlare * 0.44;
          ctx.drawImage(imgText, tx, ty, dtw, dth);
          ctx.restore();
        }
      } else {
        ctx.save();
        ctx.font = '900 30px "Songti SC", "STSong", "Noto Serif SC", "PingFang SC", serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(5, 9, 22, 0.9)';
        ctx.strokeText('剑来！', cx, cy);
        ctx.fillStyle = '#FEF08A';
        ctx.fillText('剑来！', cx, cy);
        ctx.restore();
      }

      // 7. Periodic Razor-Sharp Horizontal Sword-Slash Beam (triggered directly by the fingertip tap!)
      if (slashActive) {
        const ease = 1 - Math.pow(1 - slashP, 2.3);
        const beamX = cx + (ease - 0.5) * rw * 1.16;
        const beamAlpha = Math.sin(slashP * Math.PI);
        const beamW = rw * (0.58 + 0.28 * beamAlpha);
        const beamH = 22 + 12 * beamAlpha;

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.translate(beamX, cy + jitterY);
        ctx.rotate(-0.045);
        ctx.globalAlpha = Math.min(1, beamAlpha * 1.15);
        ctx.drawImage(sprSlashBeam, -beamW * 0.72, -beamH * 0.5, beamW, beamH);

        const headX = beamW * 0.22;
        const flareSz = 34 + 22 * beamAlpha;
        ctx.globalAlpha = beamAlpha * 0.95;
        ctx.drawImage(sprGold, headX - flareSz * 0.5, -flareSz * 0.5, flareSz, flareSz);
        ctx.fillStyle = `rgba(255, 255, 255, ${(beamAlpha * 0.92).toFixed(3)})`;
        ctx.fillRect(headX - 18, -0.8, 36, 1.6);
        ctx.fillRect(headX - 0.8, -12, 1.6, 24);
        ctx.restore();
      }

      // 8. Burst sparks kicked up by the horizontal sword-slash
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

      // 9. UNMISTAKABLE INTERACTIVE TAP CUE: Continuous Touch-Target Pulse + Impact Ripples + Sleek Pearl-Gold Hand!
      const tapX = cx + bw * 0.41;
      const tapY = cy + bh * 0.16;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // Continuous subtle touch-target beacon dot + breathing outer ring (always visible on every frame!)
      const idleRp = (t * 0.85) % 1;
      const idleEase = 1 - Math.pow(1 - idleRp, 2.0);
      const idleR = 5 + idleEase * 15;
      const idleA = Math.sin(idleRp * Math.PI) * 0.52;
      ctx.beginPath();
      ctx.arc(tapX, tapY, idleR, 0, Math.PI * 2);
      ctx.lineWidth = 1.25;
      ctx.strokeStyle = `rgba(254, 240, 138, ${idleA.toFixed(3)})`;
      ctx.stroke();

      const dotGlow = 14 + 4 * Math.sin(t * 4.2);
      ctx.globalAlpha = 0.65 + 0.25 * Math.sin(t * 4.2);
      ctx.drawImage(sprGold, tapX - dotGlow * 0.5, tapY - dotGlow * 0.5, dotGlow, dotGlow);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.beginPath();
      ctx.arc(tapX, tapY, 2.2, 0, Math.PI * 2);
      ctx.fill();

      // Strong double concentric tap-ripple rings radiating out right when fingertip touches down!
      const ripElapsed = localT - IMPACT_T;
      if (ripElapsed >= 0 && ripElapsed < 0.92) {
        for (let k = 0; k < 2; k++) {
          const rp = (ripElapsed - k * 0.14) / 0.72;
          if (rp > 0 && rp < 1) {
            const ease = 1 - Math.pow(1 - rp, 2.4);
            const r = 5 + ease * 27;
            const a = (1 - rp) * (k === 0 ? 0.92 : 0.66);
            ctx.beginPath();
            ctx.arc(tapX, tapY, r, 0, Math.PI * 2);
            ctx.lineWidth = (k === 0 ? 2.1 : 1.35) * (1 - rp * 0.48);
            ctx.strokeStyle = k === 0
              ? `rgba(254, 240, 138, ${a.toFixed(3)})`
              : `rgba(103, 232, 249, ${a.toFixed(3)})`;
            ctx.stroke();
          }
        }
        if (ripElapsed < 0.24) {
          const spA = 1 - ripElapsed / 0.24;
          ctx.globalAlpha = spA * 0.95;
          ctx.drawImage(sprGold, tapX - 16, tapY - 16, 32, 32);
        }
      }
      ctx.restore();

      // Smooth rhythmic pointing-hand gesture approaching & tapping the glowing beacon
      let handLift = 7.0;
      let handScale = 0.80;
      let handRot = -0.32;
      if (localT < IMPACT_T) {
        const p = localT / IMPACT_T;
        const ease = p * p * (3 - 2 * p);
        handLift = 7.0 * (1 - ease);
        handScale = 0.82 - 0.10 * ease;
        handRot = -0.28 - 0.08 * ease;
      } else if (localT < IMPACT_T + 0.42) {
        const p = (localT - IMPACT_T) / 0.42;
        const ease = 1 - Math.pow(1 - p, 2.2);
        handLift = 7.0 * ease;
        handScale = 0.72 + 0.10 * ease;
        handRot = -0.36 + 0.08 * ease;
      } else {
        handLift = 7.0 + Math.sin((localT - 0.74) * 3.8) * 1.5;
        handScale = 0.82;
        handRot = -0.28;
      }
      drawMinimalTapHand(
        ctx,
        tapX + handLift * 0.55,
        tapY + handLift * 0.95,
        handScale,
        handRot,
        0.94,
      );

      // 10. Whisper-clean micro action cue underneath the blade-capsule ("轻点唤剑")
      const cueY = cy + bh * 0.5 + 19;
      const cuePulse = 0.72 + 0.24 * Math.sin(t * 3.0) + totalFlare * 0.16;
      ctx.save();
      ctx.font = '600 11.5px "PingFang SC", "Noto Sans SC", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const cueText = '✦  轻 点 唤 剑  ✦';
      ctx.lineWidth = 2.8;
      ctx.strokeStyle = 'rgba(4, 9, 22, 0.86)';
      ctx.strokeText(cueText, cx, cueY);
      ctx.fillStyle = `rgba(254, 243, 199, ${Math.min(1, cuePulse).toFixed(3)})`;
      ctx.fillText(cueText, cx, cueY);
      ctx.restore();
    },
    activate() {
      tapBurstT = 0;
      core.activate();
    },
    deactivate() {
      core.deactivate();
    },
    pause() {
      core.pause();
    },
    resume() {
      core.resume();
    },
    restart() {
      tapBurstT = 0;
      core.activate();
    },
    cancel() {
      core.pause();
    },
    destroy() {
      core.destroy();
    },
  };
}
