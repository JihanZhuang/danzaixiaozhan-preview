import { createAudio } from '../../../shared/audio.js';
import { createAssetBank } from '../../../shared/assets.js';
import {
  createJuice, drawBadge, drawPillButton, drawResultCard,
  drawSoundButton, drawSprite, hitRect, roundRectPath,
} from '../../../shared/canvas-ui.js';

const TIERS = [
  { tier: 0, cat: 'survivors', id: 'doctor', name: '小医生', rBase: 16, pts: 2, fill: '#A7F3D0', rim: '#10B981' },
  { tier: 1, cat: 'survivors', id: 'newsboy', name: '小报童', rBase: 21, pts: 4, fill: '#BAE6FD', rim: '#0EA5E9' },
  { tier: 2, cat: 'survivors', id: 'butler', name: '小管家', rBase: 26, pts: 8, fill: '#C7D2FE', rim: '#6366F1' },
  { tier: 3, cat: 'survivors', id: 'bomber', name: '爆破师', rBase: 32, pts: 14, fill: '#FED7AA', rim: '#F97316' },
  { tier: 4, cat: 'survivors', id: 'magician', name: '魔术师', rBase: 38, pts: 22, fill: '#E9D5FF', rim: '#A855F7' },
  { tier: 5, cat: 'survivors', id: 'yila', name: '伊拉拉', rBase: 45, pts: 34, fill: '#FECDD3', rim: '#F43F5E' },
  { tier: 6, cat: 'eggies', id: 'green_happy', name: '蛋小绿', rBase: 52, pts: 50, fill: '#D3F9D8', rim: '#40C057' },
  { tier: 7, cat: 'eggies', id: 'pink_pose', name: '蛋小粉', rBase: 60, pts: 72, fill: '#FFD6E8', rim: '#FF5C9E' },
  { tier: 8, cat: 'eggies', id: 'blue_std', name: '蛋小蓝', rBase: 69, pts: 100, fill: '#CCF2FF', rim: '#0284C7' },
  { tier: 9, cat: 'eggies', id: 'yellow_pose', name: '蛋小黄', rBase: 79, pts: 150, fill: '#FFF3BF', rim: '#F59E0B' },
  { tier: 10, cat: 'hunters', id: 'elephant', name: '巨型疯象·莫比', rBase: 91, pts: 300, fill: '#FDE68A', rim: '#EAB308' },
];

export function createDetail(progress, bridge) {
  const audio = progress.audio || (progress.audio = createAudio('../../shared/sfx/'));
  const assets = progress.assets || (progress.assets = createAssetBank('../../shared/assets/'));
  assets.preload([
    ...TIERS.map((tr) => [tr.cat, tr.id]),
    ['props', 'prop_fish'],
    ['hunters', 'stella'],
  ]);

  const juice = createJuice();
  let w = 390, h = 844;
  let t = 0;

  // Jar geometry computed on layout
  let initialized = false;
  let jar = { x: 24, y: 170, w: 342, h: 490, scale: 1, dangerY: 220, spawnY: 140 };
  let balls = [];
  let flyingBalls = [];
  let nextId = 1;

  // Game state
  const DROP_COOLDOWN = 0.20;
  let score = 0;
  let dropsMade = 0;
  let highestTier = 1;
  let curTier = 1;
  let nextTier = 0;
  let aimX = 195;
  let dropCooldown = 0;
  let queuedDropX = null;
  let mergeChain = 0;
  let chainTimer = 0;
  let dangerTimer = 0;
  let dangerAlarmPlayed = false;
  let jarShakeOffset = 0;
  let gameOver = false;

  // 60fps Offscreen Ball Sprite Cache (11 tiers) & Background Gradient Cache
  let bgCacheKey = '';
  let cachedBgGrad = null;
  const tierSpriteCache = new Array(TIERS.length).fill(null);

  // Per-run powers (fishLeft recharges up to 3 on 2+ chain merges or tier >= 6 merges!)
  let fishLeft = 1;
  let shakeLeft = 1;
  let slapMode = false;
  let fishSwingFx = null; // { x, y, timer }
  let dropChainFishRewarded = false;
  let fishBtnPulse = 0;

  // Input & UI hitboxes
  let dragging = false;
  let activePtr = null;
  let soundRect = { x: 0, y: 0, w: 0, h: 0 };
  let fishBtnRect = { x: 0, y: 0, w: 140, h: 50 };
  let shakeBtnRect = { x: 0, y: 0, w: 140, h: 50 };
  let resultBtns = { btnRect: null, extraRect: null };

  function tierRadius(tier) {
    return TIERS[tier].rBase * jar.scale;
  }

  function clampAimX(rawX, tier = curTier) {
    const r = tierRadius(tier);
    return Math.max(jar.x + r + 3, Math.min(jar.x + jar.w - r - 3, rawX));
  }

  function pickDropTier() {
    const maxTier = score >= 120 ? 4 : score >= 35 ? 3 : 2;
    const weights = [0.34, 0.28, 0.2, 0.12, 0.06];
    let total = 0;
    for (let i = 0; i <= maxTier; i++) total += weights[i];
    let r = Math.random() * total;
    for (let i = 0; i <= maxTier; i++) {
      r -= weights[i];
      if (r <= 0) return i;
    }
    return 0;
  }

  function computeLayout() {
    const prevJar = initialized ? { ...jar } : null;
    const safe = bridge.getSafeRect();
    const bottomPad = Math.min(h - 12, safe.bottom);
    const btnH = 48;
    const btnY = bottomPad - btnH - 2;
    const jarTopMin = safe.top + 122;
    const jarBotMax = btnY - 14;
    const availH = Math.max(280, jarBotMax - jarTopMin);
    const maxJarW = Math.min(w - 28, 384, availH * 0.74);
    const jarH = Math.min(availH, Math.round(maxJarW * 1.46));
    const extraSlack = Math.max(0, availH - jarH);
    const jarTop = jarTopMin + Math.round(extraSlack * 0.42);
    const jx = (w - maxJarW) / 2;

    jar = {
      x: jx,
      y: jarTop,
      w: maxJarW,
      h: jarH,
      scale: maxJarW / 344,
      dangerY: jarTop + Math.max(42, jarH * 0.13),
      spawnY: jarTop - 12,
    };

    const btnGap = 12;
    const bw = Math.min(174, (maxJarW - btnGap) / 2);
    fishBtnRect = { x: w / 2 - bw - btnGap / 2, y: btnY, w: bw, h: btnH };
    shakeBtnRect = { x: w / 2 + btnGap / 2, y: btnY, w: bw, h: btnH };

    if (prevJar && prevJar.w > 0 && prevJar.h > 0) {
      const scaleRatio = jar.scale / Math.max(0.1, prevJar.scale);
      for (const b of balls) {
        const nx = (b.x - prevJar.x) / prevJar.w;
        const distFromFloor = (prevJar.y + prevJar.h) - b.y;
        b.r = tierRadius(b.tier);
        b.x = Math.max(jar.x + b.r + 1, Math.min(jar.x + jar.w - b.r - 1, jar.x + nx * jar.w));
        b.y = Math.max(jar.y + b.r, Math.min(jar.y + jar.h - b.r - 1, (jar.y + jar.h) - distFromFloor * scaleRatio));
      }
      const aimNorm = (aimX - prevJar.x) / prevJar.w;
      aimX = clampAimX(jar.x + aimNorm * jar.w);
    } else {
      for (const b of balls) {
        b.r = tierRadius(b.tier);
        b.x = Math.max(jar.x + b.r + 1, Math.min(jar.x + jar.w - b.r - 1, b.x));
        b.y = Math.min(jar.y + jar.h - b.r - 1, b.y);
      }
      aimX = clampAimX(aimX || w * 0.5);
    }
  }

  function resetGame() {
    balls = [];
    flyingBalls = [];
    score = 0;
    dropsMade = 0;
    queuedDropX = null;
    highestTier = 1;
    curTier = 1;
    nextTier = 0;
    dropCooldown = 0;
    mergeChain = 0;
    chainTimer = 0;
    dropChainFishRewarded = false;
    fishBtnPulse = 0;
    dangerTimer = 0;
    dangerAlarmPlayed = false;
    jarShakeOffset = 0;
    gameOver = false;
    fishLeft = 1;
    shakeLeft = 1;
    slapMode = false;
    fishSwingFx = null;
    juice.clear();

    // Pre-seed 3 settled starter balls (tier 0 left, tier 1 center, tier 0 right)
    // so the center tier-1 ball ALREADY glows with the golden match halo right beneath the aim line!
    const jarCenter = jar.x + jar.w * 0.5;
    const floorY = jar.y + jar.h;
    const r0 = tierRadius(0);
    const r1 = tierRadius(1);
    const sideOff = Math.min(jar.w * 0.34, r1 + r0 + 28 * jar.scale);
    const starterSpecs = [
      { tier: 0, x: jarCenter - sideOff, r: r0 },
      { tier: 1, x: jarCenter, r: r1 },
      { tier: 0, x: jarCenter + sideOff, r: r0 },
    ];
    for (const sp of starterSpecs) {
      balls.push({
        id: nextId++,
        tier: sp.tier,
        x: Math.max(jar.x + sp.r + 2, Math.min(jar.x + jar.w - sp.r - 2, sp.x)),
        y: floorY - sp.r,
        vx: 0,
        vy: 0,
        r: sp.r,
        rot: 0,
        omega: 0,
        age: 1.5,
        squash: 0,
        merged: false,
      });
    }
    aimX = clampAimX(jarCenter, curTier);
  }

  function dropBall(queuedX = null) {
    if (gameOver || slapMode) {
      queuedDropX = null;
      return;
    }
    const targetRawX = queuedX !== null ? queuedX : aimX;
    if (dropCooldown > 0) {
      // Buffer rapid taps during cooldown so they fire automatically when cooldown reaches 0!
      queuedDropX = clampAimX(targetRawX, curTier);
      return;
    }
    queuedDropX = null;
    const liveDragAim = aimX;
    const r = tierRadius(curTier);
    const x = clampAimX(targetRawX, curTier);
    const isFirstDrop = dropsMade === 0;
    dropsMade++;
    mergeChain = 0;
    chainTimer = 0;
    dropChainFishRewarded = false;
    balls.push({
      id: nextId++,
      tier: curTier,
      x,
      y: jar.spawnY,
      vx: isFirstDrop ? 0 : (Math.random() - 0.5) * 12,
      vy: 46,
      r,
      rot: 0,
      omega: isFirstDrop ? 0 : (Math.random() - 0.5) * 1.1,
      age: 0,
      squash: 0.22,
      merged: false,
    });
    if (curTier > highestTier) highestTier = curTier;
    curTier = nextTier;
    nextTier = pickDropTier();
    aimX = clampAimX(dragging ? liveDragAim : x, curTier);
    dropCooldown = DROP_COOLDOWN;
    audio.play('pop', 0.65, 1.08);
  }

  function triggerShakePower() {
    if (shakeLeft <= 0 || gameOver) return;
    shakeLeft--;
    slapMode = false;
    mergeChain = 0;
    dropChainFishRewarded = false;
    jarShakeOffset = 1.0;
    audio.play('boing', 0.9, 0.9);
    audio.play('squish', 0.7, 1.1);
    juice.punch(14, 0, -1, 0.026);
    juice.addShake(16);
    juice.floatText(w / 2, jar.y + 45, '📳 强力摇罐子!!', '#4CC9F0', 26);
    for (const b of balls) {
      b.vy -= (280 + Math.random() * 240) * jar.scale;
      b.vx += (Math.random() - 0.5) * 380 * jar.scale;
      b.omega += (Math.random() - 0.5) * 10;
      b.squash = 0.25;
    }
  }

  function tryFishSlapBall(pt) {
    let best = null;
    let bestD = Infinity;
    for (const b of balls) {
      const d = Math.hypot(pt.x - b.x, pt.y - b.y);
      if (d <= b.r + 14 && d < bestD) {
        best = b;
        bestD = d;
      }
    }
    if (!best) return false;
    fishLeft--;
    slapMode = false;
    mergeChain = 0;
    dropChainFishRewarded = false;
    balls = balls.filter((b) => b !== best);
    flyingBalls.push({
      ...best,
      vx: (best.x < w / 2 ? -1 : 1) * 520,
      vy: -640,
      vr: 16,
      life: 0.9,
    });
    fishSwingFx = { x: best.x, y: best.y, timer: 0.42 };
    audio.play('fish_slap', 0.95);
    juice.hitStop(0.038);
    juice.punch(12, best.x < w / 2 ? -1 : 1, -0.3, 0.024);
    juice.slash(best.x, best.y, -0.35, 92, '#FEF08A', 7.5);
    juice.flash('#FEF08A', 0.18, 0.07);
    juice.ring(best.x, best.y, best.r * 2.2, '#FFD43B');
    juice.burst(best.x, best.y, 24, ['#FFD43B', '#FFFFFF', TIERS[best.tier].rim], 340, 7);
    juice.floatText(best.x, best.y - 26, '啪!! 咸鱼拍飞!', '#FFD43B', 26);
    return true;
  }

  function applyRadialMergeImpulse(cx, cy, newTier, newRadius) {
    const pushRange = newRadius * 2.6;
    const pushSpeed = (110 + newTier * 18) * jar.scale;
    for (const nb of balls) {
      if (nb.merged) continue;
      const ndx = nb.x - cx;
      const ndy = nb.y - cy;
      const nd = Math.hypot(ndx, ndy);
      if (nd < pushRange) {
        const falloff = 1 - (nd / pushRange) * 0.45;
        const ux = nd > 0.5 ? ndx / nd : (Math.random() < 0.5 ? -1 : 1);
        const uy = nd > 0.5 ? ndy / nd : -1;
        nb.vx += ux * pushSpeed * falloff;
        nb.vy += (uy * pushSpeed - 22 * jar.scale) * falloff;
        nb.omega += (Math.random() - 0.5) * 4.2 * falloff;
        nb.squash = Math.max(nb.squash, 0.25);
      }
    }
  }

  function stepPhysics(dt) {
    if (dt <= 0) return;
    const SUBSTEPS = 8;
    const subDt = dt / SUBSTEPS;
    const g = 1220 * jar.scale;
    const left = jar.x;
    const right = jar.x + jar.w;
    const bottom = jar.y + jar.h;

    const merges = [];

    for (let step = 0; step < SUBSTEPS; step++) {
      // Integrate motion
      for (const b of balls) {
        if (b.merged) continue;
        b.vy += g * subDt;
        b.vx *= Math.pow(0.992, 1);
        b.vy *= Math.pow(0.996, 1);
        b.x += b.vx * subDt;
        b.y += b.vy * subDt;
        b.rot += b.omega * subDt;
        b.omega *= 0.992;
      }

      // Circle-circle collisions + merge detection
      const n = balls.length;
      for (let i = 0; i < n; i++) {
        const a = balls[i];
        if (a.merged) continue;
        for (let j = i + 1; j < n; j++) {
          const b = balls[j];
          if (b.merged) continue;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const minDist = a.r + b.r;
          const d2 = dx * dx + dy * dy;
          if (d2 >= minDist * minDist) continue;

          // Same tier -> MERGE!!
          if (a.tier === b.tier) {
            a.merged = true;
            b.merged = true;
            merges.push({ a, b });
            continue;
          }

          const dist = Math.sqrt(d2) || 0.001;
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = minDist - dist;

          // Inverse mass proportional to 1 / r^2
          const invMa = 1 / (a.r * a.r);
          const invMb = 1 / (b.r * b.r);
          const invSum = invMa + invMb;

          const corr = Math.max(0, overlap - 0.15) * 0.82;
          a.x -= nx * corr * (invMa / invSum);
          a.y -= ny * corr * (invMa / invSum);
          b.x += nx * corr * (invMb / invSum);
          b.y += ny * corr * (invMb / invSum);

          // Relative velocity along normal
          const rvx = b.vx - a.vx;
          const rvy = b.vy - a.vy;
          const vn = rvx * nx + rvy * ny;
          if (vn < 0) {
            const restitution = 0.14;
            const jImp = -(1 + restitution) * vn / invSum;
            a.vx -= jImp * nx * invMa;
            a.vy -= jImp * ny * invMa;
            b.vx += jImp * nx * invMb;
            b.vy += jImp * ny * invMb;

            // Subtle tangential friction & rolling spin
            const tx = -ny;
            const ty = nx;
            const vt = rvx * tx + rvy * ty;
            const jt = -vt * 0.22 / invSum;
            a.vx -= jt * tx * invMa;
            a.vy -= jt * ty * invMa;
            b.vx += jt * tx * invMb;
            b.vy += jt * ty * invMb;
            a.omega -= (vt / Math.max(12, a.r)) * 0.04;
            b.omega += (vt / Math.max(12, b.r)) * 0.04;

            if (vn < -260) {
              a.squash = Math.max(a.squash, 0.16);
              b.squash = Math.max(b.squash, 0.16);
            }
          }
        }
      }

      // Firm jar walls & floor containment
      for (const b of balls) {
        if (b.merged) continue;
        if (b.x - b.r < left) {
          b.x = left + b.r;
          if (b.vx < 0) b.vx = -b.vx * 0.2;
        } else if (b.x + b.r > right) {
          b.x = right - b.r;
          if (b.vx > 0) b.vx = -b.vx * 0.2;
        }
        if (b.y + b.r > bottom) {
          b.y = bottom - b.r;
          if (b.vy > 180) b.squash = Math.max(b.squash, Math.min(0.24, b.vy / 1800));
          if (b.vy > 0) b.vy = -b.vy * 0.16;
          b.vx *= 0.94;
          b.omega = b.vx / Math.max(14, b.r);
        }
      }
    }

    // Apply queued merges cleanly!
    if (merges.length > 0) {
      balls = balls.filter((b) => !b.merged);
      for (const { a, b } of merges) {
        const mx = (a.x + b.x) * 0.5;
        const my = (a.y + b.y) * 0.5;
        mergeChain++;
        chainTimer = 1.6;
        const mergeChainStep = Math.max(0, mergeChain - 1);

        if (a.tier >= TIERS.length - 1) {
          // Two Ultimate Elephants merged -> MEGA JACKPOT!!
          const maxTier = TIERS.length - 1;
          const maxRadius = tierRadius(maxTier);
          applyRadialMergeImpulse(mx, my, maxTier, maxRadius);
          score += 500;
          audio.play('firework', 0.95);
          audio.play('win', 0.85);
          audio.playCombo('pop', mergeChainStep, 0.9);
          juice.hitStop(0.055);
          juice.punch(6 + maxTier * 1.2, 0, 1, 0.014 + maxTier * 0.002);
          juice.slash(mx, my, Math.random() * Math.PI, 64 + maxTier * 8, '#FFFBEB', 7);
          juice.flash('#FEF08A', 0.26, 0.10);
          juice.addShake(18);
          juice.burst(mx, my, 42, ['#FFD43B', '#FF7EB6', '#4CC9F0', '#FFFFFF'], 420, 9);
          juice.ring(mx, my, 160, '#FFD43B');
          juice.floatText(mx, my - 24, '👑 终极双疯象大爆 +500!', '#FFD43B', 28);
          if (fishLeft < 3) {
            fishLeft = Math.min(3, fishLeft + 1);
            fishBtnPulse = 1.0;
            audio.play('giggle', 0.78, 1.06);
            audio.play('coin', 0.84, 1.12);
            juice.ring(fishBtnRect.x + fishBtnRect.w / 2, fishBtnRect.y + fishBtnRect.h / 2, 72, '#FFD43B');
            juice.floatText(mx, Math.max(jar.y + 34, my - 56), '🐟 连合奖励 · 咸鱼+1!', '#FFD43B', 22);
          }
        } else {
          const newTier = a.tier + 1;
          const newRadius = tierRadius(newTier);
          const cx = Math.max(jar.x + newRadius + 2, Math.min(jar.x + jar.w - newRadius - 2, mx));
          const cy = Math.min(jar.y + jar.h - newRadius - 1, my);

          // Radial jelly shockwave pushes neighboring balls within newRadius * 2.6 outward & triggers squash wobble!
          applyRadialMergeImpulse(cx, cy, newTier, newRadius);

          balls.push({
            id: nextId++,
            tier: newTier,
            x: cx,
            y: cy,
            vx: (a.vx + b.vx) * 0.35,
            vy: Math.min(-60, (a.vy + b.vy) * 0.35 - 55),
            r: newRadius,
            rot: 0,
            omega: (Math.random() - 0.5) * 2,
            age: 0.4,
            squash: 0.36,
            merged: false,
          });
          const isNewBigEggy = newTier >= 6;
          if (newTier > highestTier) highestTier = newTier;
          const bonus = TIERS[newTier].pts + (mergeChain > 1 ? mergeChain * 5 : 0);
          score += bonus;

          juice.hitStop(0.028 + Math.min(0.035, newTier * 0.004));
          juice.punch(6 + newTier * 1.2, 0, 1, 0.014 + newTier * 0.002);
          juice.slash(cx, cy, Math.random() * Math.PI, 64 + newTier * 8, '#FFFBEB', 6);
          if (newTier >= 6 || mergeChain >= 3) {
            juice.flash(TIERS[newTier].fill, 0.16, 0.07);
          }
          audio.playCombo('pop', mergeChainStep, 0.88);
          if (isNewBigEggy || mergeChain >= 2) {
            audio.playCombo('combo', mergeChainStep, 0.76);
          }
          juice.ring(cx, cy, newRadius * 1.9, TIERS[newTier].rim);
          juice.burst(cx, cy, 12 + newTier * 2, [TIERS[newTier].rim, TIERS[newTier].fill, '#FFFFFF', '#FFD43B'], 210 + newTier * 16, 5 + newTier * 0.3);
          const lbl = mergeChain >= 2 ? `${mergeChain}连合! +${bonus}` : `${TIERS[newTier].name} +${bonus}`;
          juice.floatText(cx, cy - newRadius * 0.6, lbl, newTier >= 6 ? '#FFD43B' : '#FFFFFF', newTier >= 6 ? 25 : 21);

          // Dynamic Salted-Fish Recharge on 2+ chain merges OR merging into Main Six-Eggy tier (newTier >= 6)!
          const isChainCombo = mergeChain >= 2 && !dropChainFishRewarded;
          if (isChainCombo || isNewBigEggy) {
            if (isChainCombo) dropChainFishRewarded = true;
            if (fishLeft < 3) {
              fishLeft = Math.min(3, fishLeft + 1);
              fishBtnPulse = 1.0;
              audio.play('giggle', 0.78, 1.06);
              audio.play('coin', 0.84, 1.12);
              juice.ring(fishBtnRect.x + fishBtnRect.w / 2, fishBtnRect.y + fishBtnRect.h / 2, 72, '#FFD43B');
              juice.floatText(cx, Math.max(jar.y + 32, cy - newRadius - 30), '🐟 连合奖励 · 咸鱼+1!', '#FFD43B', 22);
            }
          }
        }
      }
    }
  }

  function ensureTierSprite(tier) {
    let entry = tierSpriteCache[tier];
    const tr = TIERS[tier];
    if (!entry) {
      const size = Math.max(96, Math.min(256, Math.ceil(tr.rBase * 2 * 2.2)));
      const cx = size * 0.5;
      const cy = size * 0.5;
      const R = size * 0.44;

      // 1. Pre-render glossy radial-gradient candy sphere base shell once
      const baseCanvas = document.createElement('canvas');
      baseCanvas.width = size;
      baseCanvas.height = size;
      const bctx = baseCanvas.getContext('2d');
      const g = bctx.createRadialGradient(cx - R * 0.28, cy - R * 0.28, R * 0.1, cx, cy, R);
      g.addColorStop(0, '#FFFFFF');
      g.addColorStop(0.28, tr.fill);
      g.addColorStop(1, tr.rim);
      bctx.fillStyle = g;
      bctx.beginPath();
      bctx.arc(cx, cy, R, 0, Math.PI * 2);
      bctx.fill();

      // 2. Pre-render crisp colored rim + top-left glossy crescent + crown sparkle once
      const rimCanvas = document.createElement('canvas');
      rimCanvas.width = size;
      rimCanvas.height = size;
      const rctx = rimCanvas.getContext('2d');
      const lw = Math.max(2.5, R * 0.09);
      rctx.strokeStyle = tr.rim;
      rctx.lineWidth = lw;
      rctx.beginPath();
      rctx.arc(cx, cy, R - lw * 0.35, 0, Math.PI * 2);
      rctx.stroke();

      rctx.fillStyle = 'rgba(255,255,255,0.48)';
      rctx.beginPath();
      rctx.ellipse(cx - R * 0.34, cy - R * 0.36, R * 0.26, R * 0.14, -Math.PI * 0.22, 0, Math.PI * 2);
      rctx.fill();

      if (tier === TIERS.length - 1) {
        rctx.font = `900 ${Math.round(R * 0.4)}px system-ui, sans-serif`;
        rctx.textAlign = 'center';
        rctx.textBaseline = 'middle';
        rctx.fillText('👑', cx, cy - R * 0.72);
      }

      entry = {
        size,
        R,
        baseCanvas,
        rimCanvas,
        portraitCanvas: null,
        staticCanvas: null,
      };
      tierSpriteCache[tier] = entry;
    }

    // Lazily bake clipped portrait & full static ball sprite once the image finishes loading
    if (!entry.portraitCanvas) {
      const img = assets.get(tr.cat, tr.id);
      if (img && img.complete && img.naturalWidth > 0) {
        const { size, R } = entry;
        const cx = size * 0.5;
        const cy = size * 0.5;
        const pc = document.createElement('canvas');
        pc.width = size;
        pc.height = size;
        const pctx = pc.getContext('2d');
        pctx.save();
        drawSprite(pctx, img, cx, cy, R * 1.78, R * 1.78);
        pctx.globalCompositeOperation = 'destination-in';
        pctx.fillStyle = '#FFFFFF';
        pctx.beginPath();
        pctx.arc(cx, cy, R * 0.89, 0, Math.PI * 2);
        pctx.fill();
        pctx.restore();
        entry.portraitCanvas = pc;

        const sc = document.createElement('canvas');
        sc.width = size;
        sc.height = size;
        const sctx = sc.getContext('2d');
        sctx.drawImage(entry.baseCanvas, 0, 0);
        sctx.drawImage(pc, 0, 0);
        sctx.drawImage(entry.rimCanvas, 0, 0);
        entry.staticCanvas = sc;
      }
    }
    return entry;
  }

  function drawCandyBall(ctx, x, y, r, tier, rot = 0, squash = 0, highlight = false) {
    const entry = ensureTierSprite(tier);
    const diam = r / 0.44;
    const half = diam * 0.5;

    // Fast single-drawImage path for upright balls (HUD dots, dropper preview, settled balls)
    if (entry.staticCanvas && Math.abs(rot) < 0.01 && !highlight) {
      if (Math.abs(squash) < 0.002) {
        ctx.drawImage(entry.staticCanvas, x - half, y - half, diam, diam);
      } else {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(1 + squash, 1 - squash * 0.78);
        ctx.drawImage(entry.staticCanvas, -half, -half, diam, diam);
        ctx.restore();
      }
      return;
    }

    ctx.save();
    ctx.translate(x, y);
    if (Math.abs(squash) >= 0.002) {
      ctx.scale(1 + squash, 1 - squash * 0.78);
    }
    ctx.drawImage(entry.baseCanvas, -half, -half, diam, diam);
    if (entry.portraitCanvas) {
      if (Math.abs(rot) >= 0.01) {
        ctx.save();
        ctx.rotate(rot);
        ctx.drawImage(entry.portraitCanvas, -half, -half, diam, diam);
        ctx.restore();
      } else {
        ctx.drawImage(entry.portraitCanvas, -half, -half, diam, diam);
      }
    }
    ctx.drawImage(entry.rimCanvas, -half, -half, diam, diam);

    if (highlight) {
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(0, 0, r - 1, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  return {
    playable() { return true; },
    layout(width, height) {
      w = width;
      h = height;
      bgCacheKey = '';
      computeLayout();
      if (!initialized) {
        initialized = true;
        resetGame();
      }
    },
    restart() {
      audio.play('click', 0.6);
      resetGame();
    },
    cancel() {
      dragging = false;
      activePtr = null;
      queuedDropX = null;
    },
    pointer(type, pt) {
      if (type === 'pointerdown') {
        audio.unlock();
        if (hitRect(pt, soundRect)) {
          audio.toggleMute();
          audio.play('click', 0.5);
          return;
        }
        if (gameOver) {
          if (hitRect(pt, resultBtns.btnRect)) {
            audio.play('click', 0.7);
            resetGame();
          }
          return;
        }
        // Fish Slap power button
        if (hitRect(pt, fishBtnRect)) {
          if (fishLeft > 0) {
            slapMode = !slapMode;
            audio.play('click', 0.65);
            if (slapMode) juice.floatText(w / 2, jar.y + 42, '点选罐内任意蛋仔拍飞!', '#FFD43B', 20);
          } else {
            audio.play('fail', 0.4, 1.3);
          }
          return;
        }
        // Shake Jar power button
        if (hitRect(pt, shakeBtnRect)) {
          if (shakeLeft > 0) triggerShakePower();
          else audio.play('fail', 0.4, 1.3);
          return;
        }

        // Slap Mode: tap any ball inside the jar to slap it right out!
        if (slapMode) {
          if (tryFishSlapBall(pt)) return;
          // Tap outside cancels gently
          slapMode = false;
          return;
        }

        // Start aiming drop
        dragging = true;
        activePtr = pt.id;
        aimX = clampAimX(pt.x);
      } else if (type === 'pointermove') {
        if (dragging && pt.id === activePtr) {
          aimX = clampAimX(pt.x);
        } else if (!dragging && activePtr === null && !gameOver && !slapMode) {
          aimX = clampAimX(pt.x);
        }
      } else if ((type === 'pointerup' || type === 'pointercancel') && dragging && pt.id === activePtr) {
        dragging = false;
        activePtr = null;
        if (type === 'pointerup') dropBall();
      }
    },
    update(dt) {
      t += dt;
      juice.update(dt);
      const simDt = juice.consumeDt(dt);

      if (dropCooldown > 0) {
        dropCooldown = Math.max(0, dropCooldown - dt);
        if (dropCooldown <= 0 && queuedDropX !== null && !gameOver && !slapMode) {
          const qx = queuedDropX;
          queuedDropX = null;
          dropBall(qx);
        }
      }
      if (fishBtnPulse > 0) fishBtnPulse = Math.max(0, fishBtnPulse - dt * 2.4);
      if (chainTimer > 0) {
        chainTimer -= simDt;
        if (chainTimer <= 0) {
          mergeChain = 0;
          dropChainFishRewarded = false;
        }
      }
      if (jarShakeOffset > 0) jarShakeOffset = Math.max(0, jarShakeOffset - simDt * 3.2);
      if (fishSwingFx) {
        fishSwingFx.timer -= dt;
        if (fishSwingFx.timer <= 0) fishSwingFx = null;
      }

      // Update slapped flying balls
      for (let i = flyingBalls.length - 1; i >= 0; i--) {
        const f = flyingBalls[i];
        f.life -= dt;
        f.vy += 1200 * dt;
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.rot += f.vr * dt;
        if (f.life <= 0) flyingBalls.splice(i, 1);
      }

      if (gameOver) return;

      for (const b of balls) {
        b.age += simDt;
        b.squash *= Math.exp(-simDt * 12);
      }

      stepPhysics(simDt);

      // Danger line check (2.5s grace timer on settled balls > 1.2s old!)
      let overLine = false;
      for (const b of balls) {
        if (b.age > 1.2 && (b.y - b.r) < jar.dangerY) {
          overLine = true;
          break;
        }
      }
      if (overLine) {
        if (!dangerAlarmPlayed) {
          dangerAlarmPlayed = true;
          audio.play('alarm', 0.55, 1.15);
        }
        dangerTimer += simDt;
        if (dangerTimer >= 2.5) {
          gameOver = true;
          progress.score = score;
          audio.play('fail', 0.85);
          juice.punch(12, 0, 1, 0.024);
          juice.flash('#FF595E', 0.22, 0.09);
        }
      } else {
        dangerTimer = Math.max(0, dangerTimer - simDt * 2.5);
        if (dangerTimer === 0) dangerAlarmPlayed = false;
      }
    },
    draw(ctx, width, height) {
      const safe = bridge.getSafeRect();
      ctx.save();
      juice.applyShake(ctx, width, height);

      // 1. Cozy midnight-party gradient background (cached by width|height!)
      const nextBgKey = `${width}|${height}`;
      if (nextBgKey !== bgCacheKey || !cachedBgGrad) {
        bgCacheKey = nextBgKey;
        cachedBgGrad = ctx.createLinearGradient(0, 0, 0, height);
        cachedBgGrad.addColorStop(0, '#1E1B4B');
        cachedBgGrad.addColorStop(0.55, '#312E81');
        cachedBgGrad.addColorStop(1, '#1E1B4B');
      }
      ctx.fillStyle = cachedBgGrad;
      ctx.fillRect(0, 0, width, height);

      // 2. Compact Single-Row Top HUD: Score + Next Preview + Sound
      const topHudY = safe.top + 22;
      const scoreText = `🍉 ${score}`;
      ctx.save();
      ctx.font = '800 19px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      const scoreW = ctx.measureText(scoreText).width + 28;
      ctx.restore();
      const scoreCx = Math.max(14, jar.x) + scoreW * 0.5;
      drawBadge(ctx, scoreCx, topHudY, scoreText, {
        bg: 'rgba(15,23,42,0.72)', color: '#FFD43B', fontSize: 19, h: 38, padX: 14,
      });

      // Next ball preview pill beside sound button
      const prevX = width - 96;
      const prevY = topHudY;
      ctx.save();
      ctx.fillStyle = 'rgba(15,23,42,0.65)';
      roundRectPath(ctx, prevX - 35, prevY - 19, 70, 38, 19);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#CBD5E1';
      ctx.font = '800 11px "PingFang SC", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('下个', prevX - 16, prevY + 4);
      drawCandyBall(ctx, prevX + 14, prevY, 13.5, nextTier);
      ctx.restore();

      // Evolution ladder mini-dots harmoniously positioned between top HUD and spawn preview!
      const ladY = Math.max(safe.top + 54, Math.round((topHudY + 20 + (jar.spawnY - 36 * jar.scale)) * 0.5));
      const ladStep = Math.min(28 * jar.scale, (jar.w - 12) / TIERS.length);
      const ladX0 = width / 2 - ((TIERS.length - 1) * ladStep) / 2;
      const dotBaseR = Math.max(8.5, Math.min(11, 9.5 * jar.scale));
      for (let i = 0; i < TIERS.length; i++) {
        const lx = ladX0 + i * ladStep;
        const unlocked = i <= highestTier;
        ctx.save();
        ctx.globalAlpha = unlocked ? 1 : 0.35;
        drawCandyBall(ctx, lx, ladY, dotBaseR + (i >= 6 ? 1.4 : 0), i);
        ctx.restore();
      }

      // 3. Glass Jar Container (with violent shake offset when Shake power triggers!)
      const jOffX = jarShakeOffset > 0 ? Math.sin(t * 58) * 14 * jarShakeOffset : 0;
      const jOffY = jarShakeOffset > 0 ? Math.cos(t * 48) * 8 * jarShakeOffset : 0;
      ctx.save();
      ctx.translate(jOffX, jOffY);

      // Jar translucent body
      ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
      roundRectPath(ctx, jar.x, jar.y, jar.w, jar.h, 22);
      ctx.fill();

      // Danger line (red dashed + circular countdown if crossed!)
      const dangerActive = dangerTimer > 0.05;
      ctx.save();
      ctx.setLineDash([8, 6]);
      ctx.strokeStyle = dangerActive
        ? `rgba(255, 89, 94, ${0.6 + 0.4 * Math.sin(t * 16)})`
        : 'rgba(255, 89, 94, 0.42)';
      ctx.lineWidth = dangerActive ? 3.5 : 2;
      ctx.beginPath();
      ctx.moveTo(jar.x + 8, jar.dangerY);
      ctx.lineTo(jar.x + jar.w - 8, jar.dangerY);
      ctx.stroke();
      ctx.restore();

      if (dangerActive) {
        const rem = Math.max(0, 2.5 - dangerTimer);
        drawBadge(ctx, width / 2, jar.dangerY - 16, `⚠️ 溢罐倒计时 ${rem.toFixed(1)}s`, {
          bg: 'rgba(239,68,68,0.9)', color: '#FFFFFF', fontSize: 13, h: 26,
        });
      }

      // Live Finger-Tracked Drop Preview Ball & Vertical Dashed Line to Highest Ball Below aimX!
      if (!gameOver && !slapMode) {
        const clampedX = clampAimX(aimX, curTier);
        const cr = tierRadius(curTier);
        const popScale = dropCooldown > 0 ? Math.max(0.35, 1 - dropCooldown / DROP_COOLDOWN) : 1;

        let targetY = jar.y + jar.h - 4;
        let landsOnMatch = false;
        for (const b of balls) {
          if (b.age < 0.06) continue;
          const dx = Math.abs(b.x - clampedX);
          if (dx <= b.r) {
            const dy = Math.sqrt(Math.max(0, b.r * b.r - dx * dx));
            const topY = b.y - dy;
            if (topY > jar.spawnY + cr * 0.35 && topY < targetY) {
              targetY = topY;
              landsOnMatch = (b.tier === curTier);
            }
          }
        }

        ctx.save();
        ctx.setLineDash([5, 6]);
        ctx.strokeStyle = landsOnMatch ? 'rgba(255, 212, 59, 0.9)' : 'rgba(255, 255, 255, 0.56)';
        ctx.lineWidth = landsOnMatch ? 2.8 : 2;
        ctx.beginPath();
        ctx.moveTo(clampedX, jar.spawnY + cr * popScale);
        ctx.lineTo(clampedX, targetY);
        ctx.stroke();
        ctx.setLineDash([]);

        // Crisp landing dot right on the highest ball below aimX (or jar floor)
        ctx.fillStyle = landsOnMatch ? '#FFD43B' : 'rgba(255, 255, 255, 0.78)';
        ctx.beginPath();
        ctx.arc(clampedX, targetY, landsOnMatch ? 5.5 : 3.8, 0, Math.PI * 2);
        ctx.fill();

        // First-drop instant onboarding: downward pulsing chevrons + finger cue pointing straight to glowing match!
        if (dropsMade === 0) {
          const lineTop = jar.spawnY + cr + 24;
          const lineBot = Math.max(lineTop + 40, targetY - 22);
          const span = lineBot - lineTop;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          for (let k = 0; k < 3; k++) {
            const prog = ((t * 1.6) + k / 3) % 1;
            const cyChev = lineTop + prog * span;
            const alpha = Math.sin(prog * Math.PI) * 0.95;
            ctx.strokeStyle = `rgba(255, 212, 59, ${alpha})`;
            ctx.lineWidth = 3.2;
            ctx.beginPath();
            ctx.moveTo(clampedX - 8, cyChev - 6);
            ctx.lineTo(clampedX, cyChev + 2);
            ctx.lineTo(clampedX + 8, cyChev - 6);
            ctx.stroke();
          }

          const cueY = Math.round(jar.y + Math.min(96, jar.h * 0.22));
          drawBadge(ctx, jar.x + jar.w * 0.5, cueY, '◀ 👆 左右拖瞄准发光同款 · 松手合成! ▶', {
            bg: 'rgba(15, 23, 42, 0.88)',
            color: '#FEF08A',
            border: '#FFD43B',
            fontSize: 12.5,
            h: 28,
            padX: 10,
          });

          const fingerX = dragging ? clampedX : clampedX + Math.sin(t * 3.8) * 18;
          ctx.font = '900 24px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('👆', fingerX, cueY + 26);

          if (landsOnMatch) {
            const tagPop = 1 + Math.sin(t * 8) * 0.05;
            ctx.save();
            ctx.translate(clampedX, targetY - 22);
            ctx.scale(tagPop, tagPop);
            drawBadge(ctx, 0, 0, '✨ 点一下立合!', {
              bg: 'rgba(245, 158, 11, 0.94)',
              color: '#111827',
              border: '#FFFBEB',
              fontSize: 12.5,
              h: 24,
              padX: 10,
            });
            ctx.restore();
          }
        }
        ctx.restore();

        ctx.save();
        ctx.globalAlpha = dropCooldown > 0 ? 0.68 : 1;
        drawCandyBall(ctx, clampedX, jar.spawnY, cr * popScale, curTier);
        ctx.restore();
      }

      // Balls inside jar (with soft pulsing white/gold outer halo on matching curTier targets!)
      for (const b of balls) {
        if (!gameOver && !slapMode && b.tier === curTier && b.age > 0.08) {
          const haloPulse = 0.52 + 0.34 * Math.sin(t * 7.5);
          const haloR = b.r + 4.5 + Math.sin(t * 7.5) * 2;
          ctx.save();
          ctx.strokeStyle = `rgba(254, 240, 138, ${haloPulse})`;
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.arc(b.x, b.y, haloR, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = `rgba(255, 255, 255, ${haloPulse * 0.65})`;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(b.x, b.y, haloR + 3, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
        drawCandyBall(ctx, b.x, b.y, b.r, b.tier, b.rot, b.squash, slapMode);
      }

      // Jar front glossy rim border
      ctx.strokeStyle = slapMode ? '#FFD43B' : 'rgba(255,255,255,0.52)';
      ctx.lineWidth = slapMode ? 4.5 : 3.5;
      roundRectPath(ctx, jar.x, jar.y, jar.w, jar.h, 22);
      ctx.stroke();
      ctx.restore();

      // Slapped flying balls + animated salted fish whack!
      for (const f of flyingBalls) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, f.life);
        drawCandyBall(ctx, f.x, f.y, f.r, f.tier, f.rot, 0.25);
        ctx.restore();
      }
      if (fishSwingFx) {
        const p = 1 - fishSwingFx.timer / 0.42;
        drawSprite(ctx, assets.getProp('prop_fish'), fishSwingFx.x + 28 - p * 40, fishSwingFx.y - 12, 92, 92, {
          rot: -0.6 + p * 2.2,
          alpha: Math.min(1, fishSwingFx.timer * 3),
        });
      }

      // 4. Bottom 2 Free Per-Run Power Buttons (with celebratory pop when Salted Fish recharges!)
      ctx.save();
      if (fishBtnPulse > 0) {
        const fpScale = 1 + Math.sin(fishBtnPulse * Math.PI) * 0.1;
        const fcx = fishBtnRect.x + fishBtnRect.w / 2;
        const fcy = fishBtnRect.y + fishBtnRect.h / 2;
        ctx.translate(fcx, fcy);
        ctx.scale(fpScale, fpScale);
        ctx.translate(-fcx, -fcy);
      }
      drawPillButton(ctx, fishBtnRect, slapMode ? '点蛋拍飞!' : `咸鱼一拍 (${fishLeft}/3)`, {
        icon: '🐟',
        bg: slapMode ? '#FFD43B' : fishLeft > 0 ? '#F59E0B' : '#475569',
        bgBottom: slapMode ? '#EAB308' : fishLeft > 0 ? '#D97706' : '#334155',
        text: slapMode || fishLeft > 0 ? '#111827' : '#94A3B8',
        border: fishBtnPulse > 0 ? '#FEF08A' : '#FFFFFF',
        fontSize: 14.5, radius: 18,
      });
      ctx.restore();

      drawPillButton(ctx, shakeBtnRect, `摇一摇 (${shakeLeft})`, {
        icon: '📳',
        bg: shakeLeft > 0 ? '#38BDF8' : '#475569',
        bgBottom: shakeLeft > 0 ? '#0284C7' : '#334155',
        text: shakeLeft > 0 ? '#FFFFFF' : '#94A3B8',
        fontSize: 15, radius: 18,
      });

      juice.draw(ctx);
      ctx.restore();

      soundRect = drawSoundButton(ctx, width - 32, safe.top + 22, audio.muted);

      // 5. Game Over Result Card
      if (gameOver) {
        const best = TIERS[highestTier];
        resultBtns = drawResultCard(ctx, width, height, {
          title: '🍉 Q弹合合战报',
          scoreText: `${score} 分`,
          badge: `最高合成 · ${best.name}`,
          subtitle: highestTier >= 10
            ? '传说达成 · 合出巨型疯象莫比!'
            : highestTier >= 6
              ? '已解锁主角蛋仔 · 冲刺巨型疯象!'
              : '巧用咸鱼拍飞与摇罐 · 冲刺大蛋仔!',
          img: assets.get(best.cat, best.id),
          accent: '#FFD43B',
          btnLabel: '再来一局',
        });
      }
    },
  };
}
