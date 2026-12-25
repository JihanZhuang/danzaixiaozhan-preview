import { createAudio } from '../../../shared/audio.js';
import { createAssetBank } from '../../../shared/assets.js';
import {
  createEndlessGoal, createJuice, drawBadge, drawCachedBg, drawCashOutChip,
  drawPillButton, drawResultCard, drawSoundButton, drawSprite, drawZeigarnikBar,
  hitRect, roundRectPath,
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

const MAX_AIM_ANGLE = (76 * Math.PI) / 180;
const RELOAD_COOLDOWN = 0.16;
const DANGER_LIMIT = 1.8;
const BUOYANCY_ACCEL_BASE = -360;
const LAUNCH_SPEED_BASE = 920;

export function createDetail(progress, bridge) {
  const audio = progress.audio || (progress.audio = createAudio('../../shared/sfx/'));
  const assets = progress.assets || (progress.assets = createAssetBank('../../shared/assets/'));
  assets.preload([
    ...TIERS.map((tr) => [tr.cat, tr.id]),
    ['props', 'prop_fish'],
  ]);

  const juice = createJuice();
  const endlessGoal = createEndlessGoal(
    progress,
    't2_merge',
    120,
    ['🌱弹射新星', '🎯连合猎手', '🔥合蛋大师', '👑24蛋真神']
  );
  let w = 390;
  let h = 844;
  let t = 0;

  // Bouncy Upper Merge Chamber & Bottom Turret geometry computed on layout()
  let initialized = false;
  let box = {
    x: 18,
    y: 110,
    w: 354,
    h: 520,
    scale: 1,
    launcherX: 195,
    launcherY: 596,
    dangerY: 528,
  };

  let balls = [];
  let flyingBalls = [];
  let nextId = 1;

  // Active gameplay state
  let score = 0;
  let shotsMade = 0;
  let highestTier = 2;
  let ascendedCount = 0;
  let supernovaFx = null; // { x, y, timer, maxTimer, rays }
  let curTier = 1;
  let nextTier = 0;
  let aimAngle = 0;
  let reloadCooldown = 0;
  let queuedAimAngle = null;
  let mergeChain = 0;
  let chainTimer = 0;
  let dangerTimer = 0;
  let dangerAlarmPlayed = false;
  let chamberJolt = 0;
  let turretRecoil = 0;
  let ceilingFlash = 0;
  let wallFlashes = []; // { x, y, timer }
  let gameOver = false;

  // 60fps Offscreen Ball Sprite Cache (11 tiers, hex-primed for zero C2D-06 alpha bleed)
  const tierSpriteCache = new Array(TIERS.length).fill(null);

  // Bottom Per-Run Power Skills
  let fishLeft = 1;
  let gustLeft = 2;
  let fishTorpedo = null; // { x, y, vx, vy, rot, hitsLeft, targets, trailTimer }
  let gustWaveFx = null; // { timer, maxTimer }
  let shotChainFishRewarded = false;
  let fishBtnPulse = 0;
  let gustBtnPulse = 0;

  // Input & UI hitboxes
  let dragging = false;
  let activePtr = null;
  let soundRect = { x: 0, y: 0, w: 0, h: 0 };
  let cashOutRect = null;
  let fishBtnRect = { x: 0, y: 0, w: 156, h: 48 };
  let gustBtnRect = { x: 0, y: 0, w: 156, h: 48 };
  let resultBtns = { btnRect: null, extraRect: null };

  // Reusable trajectory calculation scratch buffer (zero per-frame GC churn)
  const trajScratch = {
    segCount: 0,
    x0: 0, y0: 0, x1: 0, y1: 0,
    x2: 0, y2: 0,
    hasBounce: false,
    bounceWallX: 0,
    bounceY: 0,
    impactX: 0,
    impactY: 0,
    hitBall: null,
  };

  function tierRadius(tier) {
    return TIERS[tier].rBase * box.scale;
  }

  function clampAngle(rad) {
    return Math.max(-MAX_AIM_ANGLE, Math.min(MAX_AIM_ANGLE, rad));
  }

  function updateAimFromPoint(pt) {
    const targetY = Math.min(box.launcherY - 36, pt.y);
    const dx = pt.x - box.launcherX;
    const dy = targetY - box.launcherY;
    aimAngle = clampAngle(Math.atan2(dx, -dy));
  }

  function pickShotTier() {
    const maxTier = score >= 140 ? 4 : score >= 40 ? 3 : 2;
    const weights = [0.33, 0.29, 0.20, 0.12, 0.06];
    let total = 0;
    for (let i = 0; i <= maxTier; i++) total += weights[i];
    let r = Math.random() * total;
    for (let i = 0; i <= maxTier; i++) {
      r -= weights[i];
      if (r <= 0) return i;
    }
    return 0;
  }

  function checkEndlessGoal(fxX, fxY) {
    const gRes = endlessGoal.updateScore(score);
    if (gRes.leveledUp) {
      audio.play('win', 0.68, 1.15);
      juice.ring(fxX, fxY, 118, '#FFD43B');
      juice.floatText(w * 0.5, box.y + 42, `🎖️ 晋升 ${gRes.unlockedTitle}!`, '#FEF08A', 22);
    } else if (gRes.justBrokeBest) {
      audio.play('coin', 0.78, 1.22);
      juice.floatText(w * 0.5, box.y + 42, '🏆 刷新最高分纪录!', '#FFD43B', 21);
    }
  }

  function computeLayout() {
    const prevBox = initialized ? { ...box } : null;
    const safe = bridge.getSafeRect();
    const bottomPad = Math.min(h - 10, safe.bottom);
    const btnH = 48;
    const btnY = bottomPad - btnH - 2;

    const hudBottom = safe.top + 94;
    const boxTopMin = hudBottom + 4;
    const boxBotMax = btnY - 12;
    const availH = Math.max(300, boxBotMax - boxTopMin);
    const maxBoxW = Math.min(w - 22, 388, availH * 0.75);
    const boxH = Math.min(availH, Math.round(maxBoxW * 1.50));
    const extraSlack = Math.max(0, availH - boxH);
    const boxY = boxTopMin + Math.round(extraSlack * 0.35);
    const boxX = (w - maxBoxW) * 0.5;
    const launcherX = boxX + maxBoxW * 0.5;
    const launcherY = boxY + boxH - 34;
    const dangerY = launcherY - 68;

    box = {
      x: boxX,
      y: boxY,
      w: maxBoxW,
      h: boxH,
      scale: maxBoxW / 344,
      launcherX,
      launcherY,
      dangerY,
    };

    const btnGap = 10;
    const btnSafeW = Math.min(maxBoxW, bridge.getSymSafeWidth(btnY + btnH * 0.5, 18));
    const bw = Math.min(152, Math.max(120, (btnSafeW - btnGap) * 0.5));
    fishBtnRect = { x: w * 0.5 - bw - btnGap * 0.5, y: btnY, w: bw, h: btnH };
    gustBtnRect = { x: w * 0.5 + btnGap * 0.5, y: btnY, w: bw, h: btnH };

    if (prevBox && prevBox.w > 0 && prevBox.h > 0) {
      const scaleRatio = box.scale / Math.max(0.1, prevBox.scale);
      for (const b of balls) {
        const nx = (b.x - prevBox.x) / prevBox.w;
        const distFromCeil = b.y - prevBox.y;
        b.r = tierRadius(b.tier);
        b.x = Math.max(box.x + b.r + 1, Math.min(box.x + box.w - b.r - 1, box.x + nx * box.w));
        b.y = Math.max(box.y + b.r, Math.min(box.y + box.h - b.r - 1, box.y + distFromCeil * scaleRatio));
      }
    } else {
      for (const b of balls) {
        b.r = tierRadius(b.tier);
        b.x = Math.max(box.x + b.r + 1, Math.min(box.x + box.w - b.r - 1, b.x));
        b.y = Math.max(box.y + b.r, Math.min(box.y + box.h - b.r - 1, b.y));
      }
    }
  }

  function resetGame() {
    balls = [];
    flyingBalls = [];
    wallFlashes = [];
    score = 0;
    shotsMade = 0;
    queuedAimAngle = null;
    highestTier = 2;
    ascendedCount = 0;
    supernovaFx = null;
    cashOutRect = null;
    endlessGoal.reset();
    curTier = 1;
    nextTier = 0;
    aimAngle = 0;
    reloadCooldown = 0;
    mergeChain = 0;
    chainTimer = 0;
    shotChainFishRewarded = false;
    fishBtnPulse = 0;
    gustBtnPulse = 0;
    dangerTimer = 0;
    dangerAlarmPlayed = false;
    chamberJolt = 0;
    turretRecoil = 0;
    ceilingFlash = 0;
    gameOver = false;
    fishLeft = 1;
    gustLeft = 2;
    fishTorpedo = null;
    gustWaveFx = null;
    juice.clear();

    // Pre-seed 4 settled starter orbs at the TOP ceiling: [tier 0, tier 1 (center), tier 2, tier 0]
    // With curTier = 1 and aimAngle = 0, Shot #1 straight ahead immediately hits tier 1 -> merges into tier 2
    // -> chain-merges with adjacent tier 2 into tier 3 (2-Chain explosion + Fish Torpedo recharge on Shot #1!)
    const cx = box.launcherX;
    const ceilY = box.y;
    const s = box.scale;
    const r0 = tierRadius(0);
    const r1 = tierRadius(1);
    const r2 = tierRadius(2);

    const x1 = cx;
    const x0Left = cx - (r1 + r0 + 4 * s);
    const x2Right = cx + (r1 + r2 + 1 * s);
    const x0Right = x2Right + (r2 + r0 + 3 * s);

    const starterSpecs = [
      { tier: 0, x: x0Left, r: r0 },
      { tier: 1, x: x1, r: r1 },
      { tier: 2, x: x2Right, r: r2 },
      { tier: 0, x: x0Right, r: r0 },
    ];

    for (const sp of starterSpecs) {
      balls.push({
        id: nextId++,
        tier: sp.tier,
        x: Math.max(box.x + sp.r + 2, Math.min(box.x + box.w - sp.r - 2, sp.x)),
        y: ceilY + sp.r,
        vx: 0,
        vy: 0,
        r: sp.r,
        rot: 0,
        omega: 0,
        age: 1.5,
        squash: 0,
        isFlyingShot: false,
        shotGrace: 0,
        merged: false,
      });
    }
  }

  function getMuzzleOrigin(angle, r) {
    const muzzleDist = 18 * box.scale;
    const sx = Math.max(box.x + r + 2, Math.min(box.x + box.w - r - 2, box.launcherX + Math.sin(angle) * muzzleDist));
    const sy = box.launcherY - Math.cos(angle) * muzzleDist;
    return { sx, sy };
  }

  function fireShot(overrideAngle = null) {
    if (gameOver) {
      queuedAimAngle = null;
      return;
    }
    const angle = clampAngle(overrideAngle !== null ? overrideAngle : aimAngle);
    if (reloadCooldown > 0) {
      queuedAimAngle = angle;
      return;
    }
    queuedAimAngle = null;

    const r = tierRadius(curTier);
    const { sx, sy } = getMuzzleOrigin(angle, r);
    const speed = LAUNCH_SPEED_BASE * box.scale;
    const ux = Math.sin(angle);
    const uy = -Math.cos(angle);

    shotsMade++;
    mergeChain = 0;
    chainTimer = 0;
    shotChainFishRewarded = false;
    turretRecoil = 1.0;

    balls.push({
      id: nextId++,
      tier: curTier,
      x: sx,
      y: sy,
      vx: ux * speed,
      vy: uy * speed,
      r,
      rot: 0,
      omega: ux * 3.2,
      age: 0,
      squash: -0.22,
      isFlyingShot: true,
      shotGrace: 0.85,
      merged: false,
    });

    // Muzzle star burst + dual tactile SFX
    juice.burst(sx, sy - 4, 8, [TIERS[curTier].rim, '#FFD43B', '#FFFFFF'], 190, 4.5);
    audio.play('boing', 0.56, 1.24);
    audio.play('pop', 0.68, 1.12);

    if (curTier > highestTier) highestTier = curTier;
    curTier = nextTier;
    nextTier = pickShotTier();
    reloadCooldown = RELOAD_COOLDOWN;
  }

  function popClutterOrbByTorpedo(target) {
    if (!target || target.merged) return;
    target.merged = true;
    balls = balls.filter((b) => b !== target);

    const bonus = TIERS[target.tier].pts * 2 + 6;
    score += bonus;
    checkEndlessGoal(target.x, target.y);

    flyingBalls.push({
      ...target,
      vx: (target.x < box.launcherX ? -1 : 1) * (420 + Math.random() * 160),
      vy: -480 - Math.random() * 140,
      vr: (target.x < box.launcherX ? -1 : 1) * 16,
      life: 0.72,
    });

    audio.play('fish_slap', 0.92, 1.0 + Math.random() * 0.14);
    audio.play('slam', 0.72, 1.08);
    juice.hitStop(0.028);
    juice.punch(10, target.x < box.launcherX ? -0.4 : 0.4, -1, 0.02);
    juice.slash(target.x, target.y, -0.4 + Math.random() * 0.8, 86, '#FEF08A', 7);
    juice.ring(target.x, target.y, target.r * 2.3, '#FFD43B');
    juice.burst(target.x, target.y, 18, ['#FFD43B', '#FFFFFF', TIERS[target.tier].rim], 310, 6.5);
    juice.floatText(target.x, target.y - 16, `🐟 破阵 +${bonus}!`, '#FFD43B', 22);
  }

  function triggerFishTorpedo() {
    if (fishLeft <= 0 || gameOver || fishTorpedo) return;
    fishLeft--;
    mergeChain = 0;
    shotChainFishRewarded = false;
    turretRecoil = 1.25;

    // Pick up to 3 lowest-tier clutter orbs on board (sorted by lowest tier first, then lowest on screen first!)
    const candidates = balls
      .filter((b) => !b.merged && !b.isFlyingShot)
      .slice()
      .sort((a, b) => (a.tier - b.tier) || (b.y - a.y));
    const pickedTargets = candidates.slice(0, 3);
    // Order targets from bottom-most to top-most so the upward torpedo pierces smoothly bottom -> top!
    pickedTargets.sort((a, b) => b.y - a.y);

    const speed = 1140 * box.scale;
    fishTorpedo = {
      x: box.launcherX,
      y: box.launcherY - 14,
      vx: Math.sin(aimAngle) * speed * 0.35,
      vy: -speed,
      speed,
      rot: 0,
      hitsLeft: 3,
      targets: pickedTargets,
      trailTimer: 0,
    };

    audio.play('rocket', 0.88, 1.08);
    audio.play('fish_slap', 0.85, 0.96);
    juice.punch(11, 0, -1, 0.022);
    juice.flash('#FEF08A', 0.16, 0.07);
    juice.burst(box.launcherX, box.launcherY - 18, 20, ['#FFD43B', '#38BDF8', '#FFFFFF'], 280, 6);
    juice.floatText(box.launcherX, box.launcherY - 54, '🐟 咸鱼破阵炮发射!!', '#FFD43B', 25);
  }

  function updateFishTorpedo(dt) {
    if (!fishTorpedo) return;
    const ft = fishTorpedo;
    ft.rot += dt * 20;
    ft.trailTimer += dt;

    // Drop stale/already-removed targets
    while (ft.targets.length > 0 && (!balls.includes(ft.targets[0]) || ft.targets[0].merged)) {
      ft.targets.shift();
    }

    // Steer smoothly upward through next queued low-tier clutter target, then straight into top ceiling
    if (ft.targets.length > 0 && ft.hitsLeft > 0) {
      const tgt = ft.targets[0];
      const dx = tgt.x - ft.x;
      const dy = Math.min(-24, tgt.y - ft.y);
      const len = Math.hypot(dx, dy) || 1;
      ft.vx = (dx / len) * ft.speed;
      ft.vy = Math.min(-ft.speed * 0.58, (dy / len) * ft.speed);
    } else {
      ft.vx *= 0.88;
      ft.vy = -ft.speed;
    }

    ft.x += ft.vx * dt;
    ft.y += ft.vy * dt;
    ft.x = Math.max(box.x + 22, Math.min(box.x + box.w - 22, ft.x));

    if (ft.trailTimer >= 0.028) {
      ft.trailTimer = 0;
      juice.burst(ft.x, ft.y + 14, 4, ['#FFD43B', '#FEF08A', '#38BDF8'], 120, 4.5);
    }

    // Pierce any queued target or lowest-tier clutter orb within generous torpedo aura
    const hitRadius = 42 * box.scale;
    if (ft.hitsLeft > 0) {
      for (let i = balls.length - 1; i >= 0 && ft.hitsLeft > 0; i--) {
        const b = balls[i];
        if (b.merged || b.isFlyingShot) continue;
        const isQueued = ft.targets.includes(b);
        const d = Math.hypot(b.x - ft.x, b.y - ft.y);
        if (d <= b.r + hitRadius && (isQueued || (ft.targets.length === 0 && b.tier <= 4))) {
          ft.hitsLeft--;
          const idx = ft.targets.indexOf(b);
          if (idx >= 0) ft.targets.splice(idx, 1);
          popClutterOrbByTorpedo(b);
        }
      }
    }

    // Reach top ceiling -> golden ceiling slam & upward cluster pack!
    if (ft.y <= box.y + 24) {
      // Ensure any remaining locked low-tier clutter target gets popped by the ceiling shockwave
      while (ft.hitsLeft > 0 && ft.targets.length > 0) {
        const rem = ft.targets.shift();
        if (rem && balls.includes(rem) && !rem.merged) {
          ft.hitsLeft--;
          popClutterOrbByTorpedo(rem);
        }
      }
      ceilingFlash = 1.0;
      audio.play('slam', 0.85, 0.95);
      juice.punch(12, 0, -1, 0.022);
      juice.ring(ft.x, box.y + 16, 125 * box.scale, '#FFD43B');
      juice.burst(ft.x, box.y + 16, 22, ['#FFD43B', '#38BDF8', '#FFFFFF'], 300, 6);
      for (const b of balls) {
        b.vy = Math.min(b.vy, -220 * box.scale);
        b.squash = Math.max(b.squash, 0.22);
      }
      fishTorpedo = null;
    }
  }

  function triggerUpwardGust() {
    if (gustLeft <= 0 || gameOver) return;
    gustLeft--;
    mergeChain = 0;
    shotChainFishRewarded = false;
    chamberJolt = 1.0;
    ceilingFlash = 1.0;
    gustWaveFx = { timer: 0.36, maxTimer: 0.36 };

    audio.play('rocket', 0.78, 1.22);
    audio.play('boing', 0.9, 0.95);
    audio.play('squish', 0.72, 1.12);
    juice.punch(14, 0, -1, 0.026);
    juice.addShake(15);
    juice.flash('#38BDF8', 0.16, 0.08);
    juice.floatText(w * 0.5, box.y + box.h * 0.52, '🌪️ 猛推上顶 · 同款强吸!!', '#38BDF8', 25);

    // Shove entire pile tightly UPWARD & magnetically pull matching neighbors toward each other!
    for (let i = 0; i < balls.length; i++) {
      const b = balls[i];
      b.isFlyingShot = false;
      b.shotGrace = 0;
      b.vy = -(490 + Math.random() * 170) * box.scale;
      b.vx += (Math.random() - 0.5) * 160 * box.scale;
      b.omega += (Math.random() - 0.5) * 7;
      b.squash = 0.28;

      // Magnetic attraction toward closest same-tier orb so nearby pairs snap into auto-merges!
      let bestMatch = null;
      let bestDist = Infinity;
      for (let j = 0; j < balls.length; j++) {
        if (i === j) continue;
        const other = balls[j];
        if (other.tier !== b.tier) continue;
        const d = Math.hypot(other.x - b.x, other.y - b.y);
        if (d < bestDist && d < b.r * 5.2) {
          bestDist = d;
          bestMatch = other;
        }
      }
      if (bestMatch && bestDist > 1) {
        const pull = 310 * box.scale;
        b.vx += ((bestMatch.x - b.x) / bestDist) * pull;
        b.vy += ((bestMatch.y - b.y) / bestDist) * pull * 0.65;
      }
    }
  }

  function applyRadialMergeImpulse(cx, cy, newTier, newRadius) {
    const pushRange = newRadius * 2.65;
    const pushSpeed = (105 + newTier * 16) * box.scale;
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
        // Bias impulse UPWARD so merges pack the cluster toward the top ceiling rather than dangerY!
        nb.vy += (Math.min(0.25, uy) * pushSpeed - 56 * box.scale) * falloff;
        nb.omega += (Math.random() - 0.5) * 4.0 * falloff;
        nb.squash = Math.max(nb.squash, 0.25);
      }
    }
  }

  function computeTrajectory(angle, shotR) {
    const { sx, sy } = getMuzzleOrigin(angle, shotR);
    let curX = sx;
    let curY = sy;
    let curUx = Math.sin(angle);
    const curUy = -Math.cos(angle);

    const minX = box.x + shotR;
    const maxX = box.x + box.w - shotR;
    const minY = box.y + shotR;

    trajScratch.segCount = 1;
    trajScratch.x0 = sx;
    trajScratch.y0 = sy;
    trajScratch.hasBounce = false;
    trajScratch.hitBall = null;

    for (let seg = 0; seg < 2; seg++) {
      const tCeil = curUy < -1e-4 ? (minY - curY) / curUy : 9999;
      let tWall = Infinity;
      let wallEdgeX = 0;
      if (curUx < -1e-4) {
        tWall = (minX - curX) / curUx;
        wallEdgeX = box.x;
      } else if (curUx > 1e-4) {
        tWall = (maxX - curX) / curUx;
        wallEdgeX = box.x + box.w;
      }

      let bestBallT = Infinity;
      let bestBall = null;
      for (let i = 0; i < balls.length; i++) {
        const b = balls[i];
        if (b.merged || (b.isFlyingShot && b.age < 0.14)) continue;
        const rSum = shotR + b.r;
        const fx = b.x - curX;
        const fy = b.y - curY;
        const proj = fx * curUx + fy * curUy;
        if (proj <= 0) continue;
        const perp2 = (fx * fx + fy * fy) - proj * proj;
        if (perp2 >= rSum * rSum) continue;
        const thc = Math.sqrt(rSum * rSum - perp2);
        const tHit = proj - thc;
        if (tHit >= 0 && tHit < bestBallT) {
          bestBallT = tHit;
          bestBall = b;
        }
      }

      if (bestBall && bestBallT <= tCeil && (seg === 1 || bestBallT <= tWall)) {
        const ix = curX + curUx * bestBallT;
        const iy = curY + curUy * bestBallT;
        if (seg === 0) {
          trajScratch.x1 = ix;
          trajScratch.y1 = iy;
        } else {
          trajScratch.segCount = 2;
          trajScratch.x2 = ix;
          trajScratch.y2 = iy;
        }
        trajScratch.impactX = ix;
        trajScratch.impactY = iy;
        trajScratch.hitBall = bestBall;
        return trajScratch;
      }

      if (seg === 0 && tWall < tCeil && tWall > 0) {
        const wx = curX + curUx * tWall;
        const wy = curY + curUy * tWall;
        trajScratch.x1 = wx;
        trajScratch.y1 = wy;
        trajScratch.hasBounce = true;
        trajScratch.bounceWallX = wallEdgeX;
        trajScratch.bounceY = wy;
        curX = wx;
        curY = wy;
        curUx = -curUx;
        continue;
      }

      const tEnd = Math.max(0, Math.min(tCeil, tWall));
      const ex = Math.max(minX, Math.min(maxX, curX + curUx * tEnd));
      const ey = Math.max(minY, curY + curUy * tEnd);
      if (seg === 0) {
        trajScratch.x1 = ex;
        trajScratch.y1 = ey;
      } else {
        trajScratch.segCount = 2;
        trajScratch.x2 = ex;
        trajScratch.y2 = ey;
      }
      trajScratch.impactX = ex;
      trajScratch.impactY = ey;
      trajScratch.hitBall = null;
      return trajScratch;
    }

    return trajScratch;
  }

  function endFlyingShot(b, playSoftImpact = false) {
    if (!b.isFlyingShot && b.shotGrace <= 0) return;
    const speed = Math.hypot(b.vx, b.vy);
    b.isFlyingShot = false;
    b.shotGrace = 0;
    b.vx *= 0.34;
    b.vy *= 0.34;
    b.squash = Math.max(b.squash, 0.28);
    if (playSoftImpact && speed > 280 * box.scale) {
      audio.play('squish', 0.42, 1.18);
    }
  }

  function stepPhysics(dt) {
    if (dt <= 0) return;
    const SUBSTEPS = 10;
    const subDt = dt / SUBSTEPS;
    const buoyancyY = BUOYANCY_ACCEL_BASE * box.scale;
    const settledDamp = Math.exp(-3.8 * subDt);
    const omegaDamp = Math.exp(-4.6 * subDt);

    const left = box.x;
    const right = box.x + box.w;
    const top = box.y;
    const bottomSafety = box.y + box.h - 6;

    const merges = [];

    for (let step = 0; step < SUBSTEPS; step++) {
      // 1. Integrate motion (Upward Magnetic Buoyancy!)
      for (const b of balls) {
        if (b.merged) continue;
        if (b.isFlyingShot && b.shotGrace > 0) {
          // Pure laser-straight trajectory while flying upward until first ceiling/orb contact!
          b.vy += buoyancyY * 0.08 * subDt;
        } else {
          b.vy += buoyancyY * subDt;
          b.vx *= settledDamp;
          b.vy *= settledDamp;
        }
        b.x += b.vx * subDt;
        b.y += b.vy * subDt;
        b.rot += b.omega * subDt;
        b.omega *= omegaDamp;
      }

      // 2. Circle-circle collisions + same-tier merge detection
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

          const wasFlyingHit = (a.isFlyingShot && a.shotGrace > 0) || (b.isFlyingShot && b.shotGrace > 0);

          // Same tier -> MERGE!!
          if (a.tier === b.tier) {
            a.merged = true;
            b.merged = true;
            merges.push({ a, b });
            continue;
          }

          if (a.isFlyingShot) endFlyingShot(a, true);
          if (b.isFlyingShot) endFlyingShot(b, true);

          const dist = Math.sqrt(d2) || 0.001;
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = minDist - dist;

          const invMa = 1 / (a.r * a.r);
          const invMb = 1 / (b.r * b.r);
          const invSum = invMa + invMb;

          const corr = Math.max(0, overlap - 0.12) * 0.84;
          a.x -= nx * corr * (invMa / invSum);
          a.y -= ny * corr * (invMa / invSum);
          b.x += nx * corr * (invMb / invSum);
          b.y += ny * corr * (invMb / invSum);

          const rvx = b.vx - a.vx;
          const rvy = b.vy - a.vy;
          const vn = rvx * nx + rvy * ny;
          if (vn < 0) {
            const restitution = wasFlyingHit ? 0.20 : 0.11;
            const jImp = -(1 + restitution) * vn / invSum;
            a.vx -= jImp * nx * invMa;
            a.vy -= jImp * ny * invMa;
            b.vx += jImp * nx * invMb;
            b.vy += jImp * ny * invMb;

            const tx = -ny;
            const ty = nx;
            const vt = rvx * tx + rvy * ty;
            const jt = -vt * 0.24 / invSum;
            a.vx -= jt * tx * invMa;
            a.vy -= jt * ty * invMa;
            b.vx += jt * tx * invMb;
            b.vy += jt * ty * invMb;
            a.omega -= (vt / Math.max(12, a.r)) * 0.035;
            b.omega += (vt / Math.max(12, b.r)) * 0.035;

            if (wasFlyingHit || vn < -210) {
              a.squash = Math.max(a.squash, 0.22);
              b.squash = Math.max(b.squash, 0.22);
            }
          }
        }
      }

      // 3. Chamber walls & Top Ceiling containment
      for (const b of balls) {
        if (b.merged) continue;

        // Left & Right Neon Side Bumpers (0.78 restitution mirror bank while shotGrace > 0!)
        if (b.x - b.r < left) {
          b.x = left + b.r;
          if (b.vx < 0) {
            if (b.shotGrace > 0) {
              b.vx = -b.vx * 0.78;
              b.vy *= 0.78;
              b.squash = Math.max(b.squash, 0.22);
              if (wallFlashes.length < 8) wallFlashes.push({ x: left, y: b.y, timer: 0.22 });
              audio.play('click', 0.42, 1.35);
            } else {
              b.vx = -b.vx * 0.18;
            }
          }
        } else if (b.x + b.r > right) {
          b.x = right - b.r;
          if (b.vx > 0) {
            if (b.shotGrace > 0) {
              b.vx = -b.vx * 0.78;
              b.vy *= 0.78;
              b.squash = Math.max(b.squash, 0.22);
              if (wallFlashes.length < 8) wallFlashes.push({ x: right, y: b.y, timer: 0.22 });
              audio.play('click', 0.42, 1.35);
            } else {
              b.vx = -b.vx * 0.18;
            }
          }
        }

        // Top Arched Ceiling (y - r < top) -> orbs settle snugly against the TOP ceiling!
        if (b.y - b.r < top) {
          b.y = top + b.r;
          if (b.isFlyingShot) {
            ceilingFlash = Math.max(ceilingFlash, 0.85);
            endFlyingShot(b, true);
          }
          if (b.vy < -160) {
            b.squash = Math.max(b.squash, Math.min(0.26, Math.abs(b.vy) / 1600));
          }
          if (b.vy < 0) b.vy = -b.vy * 0.14;
          b.vx *= 0.90;
          b.omega = -b.vx / Math.max(14, b.r);
        }

        // Bottom safety rail so no explosion can ever push an orb out below the turret
        if (b.y + b.r > bottomSafety && !b.isFlyingShot) {
          b.y = bottomSafety - b.r;
          if (b.vy > 0) b.vy = -Math.abs(b.vy) * 0.32 - 45 * box.scale;
        }
      }
    }

    // Gentle micro-sleep stabilization so resting orbs never micro-jitter
    for (const b of balls) {
      if (!b.isFlyingShot && b.shotGrace <= 0 && !b.merged) {
        if (Math.abs(b.vx) < 2.2) b.vx *= 0.5;
        if (Math.abs(b.omega) < 0.08) b.omega = 0;
      }
    }

    // 4. Process Queued Chain-Merges!
    if (merges.length > 0) {
      balls = balls.filter((b) => !b.merged);
      for (const { a, b } of merges) {
        const mx = (a.x + b.x) * 0.5;
        const my = (a.y + b.y) * 0.5;
        mergeChain++;
        chainTimer = 1.8;
        const chainStep = Math.max(0, mergeChain - 1);
        ceilingFlash = Math.max(ceilingFlash, 0.65);

        if (a.tier >= TIERS.length - 1) {
          // Two Max-Tier Elephants touch -> `💥 疯象飞升·超神清场大爆破 (+600分)`!!
          const maxTier = TIERS.length - 1;
          const maxRadius = tierRadius(maxTier);
          ascendedCount++;
          progress.bestAscended = Math.max(progress.bestAscended || 0, ascendedCount);
          applyRadialMergeImpulse(mx, my, maxTier, maxRadius);

          // Auto-clear up to 3 nearby low-tier clutter orbs in a dazzling golden supernova!
          const clutterCandidates = balls
            .filter((cand) => !cand.merged && !cand.isFlyingShot && cand.tier < maxTier)
            .slice()
            .sort((u, v) => {
              const lowU = u.tier <= 5 ? 0 : 1;
              const lowV = v.tier <= 5 ? 0 : 1;
              if (lowU !== lowV) return lowU - lowV;
              const du = Math.hypot(u.x - mx, u.y - my) + u.tier * 24 * box.scale;
              const dv = Math.hypot(v.x - mx, v.y - my) + v.tier * 24 * box.scale;
              return du - dv;
            });
          const clearedOrbs = clutterCandidates.slice(0, 3);
          const rayTargets = [];
          let clearBonus = 0;
          for (const cl of clearedOrbs) {
            cl.merged = true;
            clearBonus += TIERS[cl.tier].pts * 2 + 12;
            rayTargets.push({ x: cl.x, y: cl.y, color: TIERS[cl.tier].rim });
            flyingBalls.push({
              ...cl,
              vx: (cl.x < mx ? -1 : 1) * (460 + Math.random() * 180),
              vy: -520 - Math.random() * 140,
              vr: (cl.x < mx ? -1 : 1) * 18,
              life: 0.78,
            });
            juice.ring(cl.x, cl.y, cl.r * 2.3, '#FFD43B');
            juice.burst(cl.x, cl.y, 15, ['#FFD43B', '#FEF08A', TIERS[cl.tier].rim, '#FFFFFF'], 290, 6);
          }
          if (clearedOrbs.length > 0) {
            balls = balls.filter((cand) => !cand.merged);
          }

          supernovaFx = {
            x: mx,
            y: my,
            timer: 0.76,
            maxTimer: 0.76,
            rays: rayTargets,
          };

          score += 600 + clearBonus;
          endlessGoal.updateScore(score);

          fishLeft = Math.min(5, fishLeft + 1);
          fishBtnPulse = 1.0;
          if (gustLeft < 3) {
            gustLeft = Math.min(3, gustLeft + 1);
            gustBtnPulse = 1.0;
          }

          audio.play('firework', 0.95);
          audio.play('win', 0.88);
          audio.playCombo('combo', chainStep, 0.9);
          juice.hitStop(0.058);
          juice.punch(18, 0, -1, 0.032);
          juice.slash(mx, my, Math.random() * Math.PI, 142, '#FFFBEB', 8.5);
          juice.flash('#FEF08A', 0.28, 0.11);
          juice.addShake(19);
          juice.burst(mx, my, 44, ['#FFD43B', '#FEF08A', '#FF7EB6', '#4CC9F0', '#FFFFFF'], 430, 9);
          juice.ring(mx, my, 175, '#FFD43B');
          juice.floatText(mx, my + 8, '💥 疯象飞升·超神清场大爆破 +600!', '#FFD43B', 24);
          juice.floatText(
            mx,
            Math.min(box.dangerY - 22, my + 40),
            `👑神象飞升×${ascendedCount} · 🐟破阵炮+1!`,
            '#FEF08A',
            21
          );
        } else {
          const newTier = a.tier + 1;
          const newRadius = tierRadius(newTier);
          const cx = Math.max(box.x + newRadius + 2, Math.min(box.x + box.w - newRadius - 2, mx));
          const cy = Math.max(box.y + newRadius, Math.min(box.y + box.h - newRadius - 8, my));

          applyRadialMergeImpulse(cx, cy, newTier, newRadius);

          balls.push({
            id: nextId++,
            tier: newTier,
            x: cx,
            y: cy,
            vx: (a.vx + b.vx) * 0.25,
            vy: Math.min(-85 * box.scale, (a.vy + b.vy) * 0.22 - 70 * box.scale),
            r: newRadius,
            rot: 0,
            omega: (Math.random() - 0.5) * 1.8,
            age: 0.45,
            squash: 0.36,
            isFlyingShot: false,
            shotGrace: 0,
            merged: false,
          });

          const isBigEggy = newTier >= 6;
          if (newTier > highestTier) highestTier = newTier;
          const comboMult = 1 + (mergeChain - 1) * 0.5;
          const bonus = Math.round(TIERS[newTier].pts * comboMult);
          score += bonus;
          checkEndlessGoal(cx, cy);

          juice.hitStop(0.03 + Math.min(0.028, newTier * 0.003));
          juice.punch(6.5 + newTier * 1.2, 0, -1, 0.015 + newTier * 0.002);
          juice.slash(cx, cy, Math.random() * Math.PI, 66 + newTier * 8, '#FFFBEB', 6.5);
          if (isBigEggy || mergeChain >= 2) {
            juice.flash(TIERS[newTier].fill, 0.15, 0.07);
          }

          audio.playCombo('combo', mergeChain, 0.80);
          audio.playCombo('pop', chainStep, 0.88);
          juice.ring(cx, cy, newRadius * 2.0, TIERS[newTier].rim);
          juice.burst(
            cx,
            cy,
            13 + newTier * 2,
            [TIERS[newTier].rim, TIERS[newTier].fill, '#FFFFFF', '#FFD43B'],
            215 + newTier * 16,
            5.2 + newTier * 0.3,
          );

          const callout = mergeChain >= 2
            ? `🔥 ${mergeChain}连合! ${TIERS[newTier].name} +${bonus}`
            : `✨ ${TIERS[newTier].name} +${bonus}`;
          juice.floatText(
            cx,
            cy + newRadius * 0.35,
            callout,
            isBigEggy || mergeChain >= 2 ? '#FFD43B' : '#FFFFFF',
            isBigEggy || mergeChain >= 2 ? 24 : 21,
          );

          // Auto-recharge Salted Fish Piercing Torpedo on 2+ chain merges OR Lv.6+ merges!
          const isChainCombo = mergeChain >= 2 && !shotChainFishRewarded;
          if (isChainCombo || isBigEggy) {
            if (isChainCombo) shotChainFishRewarded = true;
            if (fishLeft < 4) {
              fishLeft = Math.min(4, fishLeft + 1);
              fishBtnPulse = 1.0;
              audio.play('giggle', 0.76, 1.06);
              audio.play('coin', 0.84, 1.12);
              juice.ring(fishBtnRect.x + fishBtnRect.w * 0.5, fishBtnRect.y + fishBtnRect.h * 0.5, 74, '#FFD43B');
              juice.floatText(cx, Math.min(box.dangerY - 24, cy + newRadius + 26), '🐟 连合充能 · 破阵炮+1!', '#FFD43B', 21);
            }
          }

          // Bonus Gust recharge on 3+ mega chain or Lv.7+ merge
          if ((mergeChain >= 3 || newTier >= 7) && gustLeft < 2) {
            gustLeft = Math.min(2, gustLeft + 1);
            gustBtnPulse = 1.0;
            juice.ring(gustBtnRect.x + gustBtnRect.w * 0.5, gustBtnRect.y + gustBtnRect.h * 0.5, 70, '#38BDF8');
          }
        }
      }
    }
  }

  function ensureTierSprite(tier) {
    let entry = tierSpriteCache[tier];
    const spec = TIERS[tier];
    if (!entry) {
      const size = Math.max(96, Math.min(256, Math.ceil(spec.rBase * 2 * 2.2)));
      const cx = size * 0.5;
      const cy = size * 0.5;
      const R = size * 0.44;

      // 1. Pre-render glossy candy sphere base shell (primed with opaque hex fill — zero C2D-06 alpha bleed!)
      const baseCanvas = document.createElement('canvas');
      baseCanvas.width = size;
      baseCanvas.height = size;
      const octx = baseCanvas.getContext('2d');
      if (octx) {
        octx.fillStyle = spec.fill;
        octx.beginPath();
        octx.arc(cx, cy, R, 0, Math.PI * 2);
        octx.fill();

        const g = octx.createRadialGradient(cx - R * 0.28, cy - R * 0.28, R * 0.08, cx, cy, R);
        g.addColorStop(0, '#FFFFFF');
        g.addColorStop(0.30, spec.fill);
        g.addColorStop(1, spec.rim);
        octx.fillStyle = g;
        octx.beginPath();
        octx.arc(cx, cy, R, 0, Math.PI * 2);
        octx.fill();
      }

      // 2. Pre-render crisp colored rim + glossy jelly specular oval + crown badge once
      const rimCanvas = document.createElement('canvas');
      rimCanvas.width = size;
      rimCanvas.height = size;
      const rctx = rimCanvas.getContext('2d');
      if (rctx) {
        const lw = Math.max(2.6, R * 0.09);
        rctx.strokeStyle = spec.rim;
        rctx.lineWidth = lw;
        rctx.beginPath();
        rctx.arc(cx, cy, R - lw * 0.35, 0, Math.PI * 2);
        rctx.stroke();

        rctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
        rctx.lineWidth = Math.max(1.2, lw * 0.36);
        rctx.beginPath();
        rctx.arc(cx, cy, R - lw * 0.95, 0, Math.PI * 2);
        rctx.stroke();

        rctx.fillStyle = 'rgba(255, 255, 255, 0.50)';
        rctx.beginPath();
        rctx.ellipse(cx - R * 0.34, cy - R * 0.36, R * 0.25, R * 0.13, -Math.PI * 0.22, 0, Math.PI * 2);
        rctx.fill();

        if (tier === TIERS.length - 1) {
          rctx.font = `900 ${Math.round(R * 0.4)}px system-ui, sans-serif`;
          rctx.textAlign = 'center';
          rctx.textBaseline = 'middle';
          rctx.fillText('👑', cx, cy - R * 0.72);
        }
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

    // Lazily bake character cutout portrait & static upright orb once image finishes loading
    if (!entry.portraitCanvas) {
      const img = assets.get(spec.cat, spec.id);
      if (img && img.complete && img.naturalWidth > 0) {
        const { size, R } = entry;
        const cx = size * 0.5;
        const cy = size * 0.5;
        const pc = document.createElement('canvas');
        pc.width = size;
        pc.height = size;
        const pctx = pc.getContext('2d');
        if (pctx) {
          drawSprite(pctx, img, cx, cy + R * 0.02, R * 1.56, R * 1.56);
          entry.portraitCanvas = pc;
        }

        const sc = document.createElement('canvas');
        sc.width = size;
        sc.height = size;
        const sctx = sc.getContext('2d');
        if (sctx) {
          sctx.drawImage(entry.baseCanvas, 0, 0);
          if (entry.portraitCanvas) sctx.drawImage(entry.portraitCanvas, 0, 0);
          sctx.drawImage(entry.rimCanvas, 0, 0);
          entry.staticCanvas = sc;
        }
      }
    }
    return entry;
  }

  function drawCandyBall(ctx, x, y, r, tier, rot = 0, squash = 0) {
    const entry = ensureTierSprite(tier);
    const diam = r / 0.44;
    const half = diam * 0.5;

    if (entry.staticCanvas && Math.abs(rot) < 0.01) {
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
    ctx.restore();
  }

  function drawDottedRaySegment(ctx, xA, yA, xB, yB, phaseOffset, isMatch) {
    const dx = xB - xA;
    const dy = yB - yA;
    const len = Math.hypot(dx, dy);
    if (len < 8) return len;

    // Subtle laser guide core
    ctx.strokeStyle = isMatch ? 'rgba(255, 212, 59, 0.28)' : 'rgba(125, 211, 252, 0.22)';
    ctx.lineWidth = isMatch ? 3.2 : 2.2;
    ctx.beginPath();
    ctx.moveTo(xA, yA);
    ctx.lineTo(xB, yB);
    ctx.stroke();

    // Animated rising golden trajectory dots (pure arc math, zero dash offset!)
    const spacing = 17;
    let d = phaseOffset % spacing;
    if (d < 4) d += spacing * 0.5;
    for (; d < len - 4; d += spacing) {
      const u = d / len;
      const px = xA + dx * u;
      const py = yA + dy * u;
      ctx.fillStyle = isMatch ? '#FFD43B' : '#E0F2FE';
      ctx.beginPath();
      ctx.arc(px, py, isMatch ? 3.5 : 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
    return len;
  }

  function drawTurretAndTrajectory(ctx) {
    const cr = tierRadius(curTier);
    const traj = computeTrajectory(aimAngle, cr);
    const landsOnMatch = !!(traj.hitBall && traj.hitBall.tier === curTier);
    const dotPhase = (t * 115) % 17;

    if (!gameOver) {
      // 1. Dotted upward trajectory line (+ 1 mirror bounce off side bumper!)
      const seg1Len = drawDottedRaySegment(ctx, traj.x0, traj.y0, traj.x1, traj.y1, dotPhase, landsOnMatch);
      if (traj.segCount === 2) {
        const remPhase = (17 - (seg1Len % 17) + dotPhase) % 17;
        drawDottedRaySegment(ctx, traj.x1, traj.y1, traj.x2, traj.y2, remPhase, landsOnMatch);

        // Wall bank bounce diamond indicator
        ctx.save();
        ctx.translate(traj.bounceWallX, traj.bounceY);
        ctx.fillStyle = '#38BDF8';
        ctx.beginPath();
        ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 9.5 + Math.sin(t * 10) * 1.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 2. Predicted impact reticle at upper cluster / ceiling
      const pulseR = cr * (0.94 + Math.sin(t * 9) * 0.05);
      ctx.save();
      ctx.setLineDash([6, 5]);
      ctx.strokeStyle = landsOnMatch ? '#FFD43B' : 'rgba(224, 242, 254, 0.72)';
      ctx.lineWidth = landsOnMatch ? 3 : 2;
      ctx.beginPath();
      ctx.arc(traj.impactX, traj.impactY, pulseR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = landsOnMatch ? '#FFD43B' : '#BAE6FD';
      ctx.beginPath();
      ctx.arc(traj.impactX, traj.impactY, landsOnMatch ? 5.2 : 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // First-shot onboarding cue pointing straight up into the 2-chain starter combo!
      if (shotsMade === 0) {
        const midY = (traj.y0 + traj.impactY) * 0.5;
        drawBadge(ctx, box.launcherX, midY - 12, '👆 点击或左右拖瞄准 · 松手往上爽射!', {
          bg: 'rgba(15, 23, 42, 0.90)',
          color: '#FEF08A',
          border: '#FFD43B',
          fontSize: 12.5,
          h: 28,
          padX: 11,
          maxWidth: box.w - 20,
        });
        if (landsOnMatch) {
          drawBadge(ctx, traj.impactX, traj.impactY + cr + 16, '⚡ 一发二连爆!', {
            bg: 'rgba(245, 158, 11, 0.95)',
            color: '#111827',
            border: '#FFFBEB',
            fontSize: 12,
            h: 23,
            padX: 9,
          });
        }
      }
    }

    // 3. Bottom Neon Slingshot / Party Turret Cannon
    const lx = box.launcherX;
    const ly = box.launcherY;
    const s = box.scale;
    const recoilShift = turretRecoil * 9 * s;
    const reloadScale = reloadCooldown > 0
      ? Math.max(0.35, 1 - reloadCooldown / RELOAD_COOLDOWN)
      : 1;

    ctx.save();
    // Elastic neon slingshot posts & glowing cord pulling the loaded Eggy orb!
    const postSpan = 36 * s;
    const postY = ly + 4 * s;
    const orbOffsetX = -Math.sin(aimAngle) * recoilShift;
    const orbOffsetY = Math.cos(aimAngle) * recoilShift;

    ctx.strokeStyle = dragging ? '#FFD43B' : '#38BDF8';
    ctx.lineWidth = 3.6 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(lx - postSpan, postY);
    ctx.lineTo(lx + orbOffsetX, ly + orbOffsetY + 4 * s);
    ctx.lineTo(lx + postSpan, postY);
    ctx.stroke();

    // Pedestal base dock
    ctx.fillStyle = '#0F172A';
    roundRectPath(ctx, lx - 44 * s, ly + 8 * s, 88 * s, 18 * s, 9 * s);
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.82)';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Left & right glowing anchor nodes
    for (const dir of [-1, 1]) {
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.arc(lx + dir * postSpan, postY, 7 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 2.4;
      ctx.stroke();
    }

    // Rotating Turret Barrel aiming UPWARD along aimAngle
    ctx.save();
    ctx.translate(lx + orbOffsetX, ly + orbOffsetY);
    ctx.rotate(aimAngle);

    ctx.fillStyle = 'rgba(30, 41, 59, 0.92)';
    roundRectPath(ctx, -23 * s, -34 * s, 46 * s, 38 * s, 13 * s);
    ctx.fill();
    ctx.strokeStyle = dragging ? '#FFD43B' : '#7DD3FC';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Upward muzzle chevrons
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-9 * s, -23 * s);
    ctx.lineTo(0, -30 * s);
    ctx.lineTo(9 * s, -23 * s);
    ctx.stroke();
    ctx.restore();

    // Loaded curTier Eggy orb inside the turret cradle
    if (!gameOver) {
      const displayR = Math.min(26 * s, cr * 0.92) * reloadScale;
      drawCandyBall(ctx, lx + orbOffsetX, ly - 3 * s + orbOffsetY, displayR, curTier);
    }

    // '下一发' preview badge right next to the turret!
    const nextW = 78 * s;
    const nextH = 34 * s;
    const nextCx = Math.min(box.x + box.w - nextW * 0.5 - 8, lx + 92 * s);
    const nextCy = ly + 2 * s;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
    roundRectPath(ctx, nextCx - nextW * 0.5, nextCy - nextH * 0.5, nextW, nextH, nextH * 0.5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.30)';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.fillStyle = '#CBD5E1';
    ctx.font = `800 ${Math.max(10.5, Math.round(11 * s))}px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('下一发', nextCx - nextW * 0.5 + 9 * s, nextCy + 1);
    drawCandyBall(ctx, nextCx + nextW * 0.5 - 16 * s, nextCy, 11.5 * s, nextTier);

    ctx.restore();
  }

  return {
    playable() { return true; },
    layout(width, height) {
      w = width;
      h = height;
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
      queuedAimAngle = null;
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
        if (shotsMade > 0 && cashOutRect && hitRect(pt, cashOutRect)) {
          dragging = false;
          activePtr = null;
          queuedAimAngle = null;
          gameOver = true;
          progress.score = Math.max(progress.score || 0, score);
          audio.play('win', 0.85);
          audio.play('firework', 0.80);
          return;
        }
        // Bottom Skill 1: Salted Fish Piercing Torpedo UPWARD!
        if (hitRect(pt, fishBtnRect)) {
          if (fishLeft > 0 && !fishTorpedo) {
            triggerFishTorpedo();
          } else {
            audio.play('fail', 0.4, 1.3);
          }
          return;
        }
        // Bottom Skill 2: Upward Shockwave Gust!
        if (hitRect(pt, gustBtnRect)) {
          if (gustLeft > 0) {
            triggerUpwardGust();
          } else {
            audio.play('fail', 0.4, 1.3);
          }
          return;
        }

        // Start single-finger aim inside/near chamber
        dragging = true;
        activePtr = pt.id;
        updateAimFromPoint(pt);
      } else if (type === 'pointermove') {
        if (dragging && pt.id === activePtr) {
          updateAimFromPoint(pt);
        } else if (!dragging && activePtr === null && !gameOver) {
          updateAimFromPoint(pt);
        }
      } else if ((type === 'pointerup' || type === 'pointercancel') && dragging && pt.id === activePtr) {
        if (type === 'pointerup') {
          updateAimFromPoint(pt);
        }
        dragging = false;
        activePtr = null;
        if (type === 'pointerup') {
          fireShot();
        }
      }
    },
    update(dt) {
      t += dt;
      juice.update(dt);
      const simDt = juice.consumeDt(dt);

      if (reloadCooldown > 0) {
        reloadCooldown = Math.max(0, reloadCooldown - dt);
        if (reloadCooldown <= 0 && queuedAimAngle !== null && !gameOver) {
          const qa = queuedAimAngle;
          queuedAimAngle = null;
          fireShot(qa);
        }
      }

      if (turretRecoil > 0) turretRecoil = Math.max(0, turretRecoil - dt * 8.5);
      if (ceilingFlash > 0) ceilingFlash = Math.max(0, ceilingFlash - dt * 4.0);
      if (fishBtnPulse > 0) fishBtnPulse = Math.max(0, fishBtnPulse - dt * 2.4);
      if (gustBtnPulse > 0) gustBtnPulse = Math.max(0, gustBtnPulse - dt * 2.4);
      if (chamberJolt > 0) chamberJolt = Math.max(0, chamberJolt - simDt * 3.4);

      if (gustWaveFx) {
        gustWaveFx.timer -= dt;
        if (gustWaveFx.timer <= 0) gustWaveFx = null;
      }

      if (supernovaFx) {
        supernovaFx.timer -= dt;
        if (supernovaFx.timer <= 0) supernovaFx = null;
      }

      for (let i = wallFlashes.length - 1; i >= 0; i--) {
        wallFlashes[i].timer -= dt;
        if (wallFlashes[i].timer <= 0) wallFlashes.splice(i, 1);
      }

      if (chainTimer > 0) {
        chainTimer -= simDt;
        if (chainTimer <= 0) {
          mergeChain = 0;
          shotChainFishRewarded = false;
        }
      }

      // Popped flying clutter orbs
      for (let i = flyingBalls.length - 1; i >= 0; i--) {
        const f = flyingBalls[i];
        f.life -= dt;
        f.vy += 1100 * dt;
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.rot += f.vr * dt;
        if (f.life <= 0) flyingBalls.splice(i, 1);
      }

      if (gameOver) return;

      updateFishTorpedo(simDt);

      for (const b of balls) {
        b.age += simDt;
        if (b.shotGrace > 0) {
          b.shotGrace = Math.max(0, b.shotGrace - simDt);
          if (b.shotGrace === 0) b.isFlyingShot = false;
        }
        b.squash *= Math.exp(-simDt * 12);
      }

      stepPhysics(simDt);

      // Bottom Warning / Danger Line Check:
      // Only settled balls (b.age > 0.75 && !b.isFlyingShot && b.shotGrace <= 0) crossing BELOW dangerY trigger countdown!
      let belowDanger = false;
      for (const b of balls) {
        if (b.age > 0.75 && !b.isFlyingShot && b.shotGrace <= 0 && (b.y + b.r) > box.dangerY) {
          belowDanger = true;
          break;
        }
      }

      if (belowDanger) {
        if (!dangerAlarmPlayed) {
          dangerAlarmPlayed = true;
          audio.play('alarm', 0.56, 1.15);
        }
        dangerTimer += simDt;
        if (dangerTimer >= DANGER_LIMIT) {
          gameOver = true;
          progress.score = Math.max(progress.score || 0, score);
          audio.play('fail', 0.85);
          juice.punch(12, 0, 1, 0.024);
          juice.flash('#FF595E', 0.22, 0.09);
        }
      } else {
        dangerTimer = Math.max(0, dangerTimer - simDt * 2.4);
        if (dangerTimer === 0) dangerAlarmPlayed = false;
      }
    },
    draw(ctx, width, height) {
      // 1. VERY FIRST DRAW CALL: offscreen-baked background (zero C2D-06 ghosting!)
      drawCachedBg(ctx, width, height, '#0B1026', '#1A113A', '#131B42');

      const safe = bridge.getSafeRect();
      const soundX = Math.min(width - 32, safe.right - 22);
      ctx.save();
      juice.applyShake(ctx, width, height);

      // 2. Top HUD (safe.top .. safe.top + 94): Score + Combo/Ascension + CashOut + Sound, Zeigarnik Bar, & Evolution Strip!
      const topHudY = safe.top + 19;
      const scoreText = `🎯 ${score}`;
      ctx.save();
      ctx.font = '800 16.5px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      const scoreW = Math.max(76, ctx.measureText(scoreText).width + 24);
      ctx.restore();
      const scoreCx = Math.max(14, box.x) + scoreW * 0.5;
      drawBadge(ctx, scoreCx, topHudY, scoreText, {
        bg: 'rgba(15, 23, 42, 0.78)',
        color: '#FFD43B',
        border: 'rgba(255, 212, 59, 0.45)',
        fontSize: 16.5,
        h: 32,
        padX: 11,
      });

      if (!gameOver && shotsMade > 0) {
        cashOutRect = drawCashOutChip(ctx, soundX - 70, topHudY, '🏆结算', { w: 68, h: 27 });
      } else {
        cashOutRect = null;
      }

      // Combo badge (or Elephant Ascension / highest unlocked Eggy badge)
      const midHudLeft = scoreCx + scoreW * 0.5 + 6;
      const midHudRight = cashOutRect ? (soundX - 70 - 38) : (soundX - 32);
      const midAvailW = Math.max(64, midHudRight - midHudLeft);
      const midHudCx = (midHudLeft + midHudRight) * 0.5;
      if (midAvailW >= 68) {
        if (mergeChain >= 2) {
          drawBadge(ctx, midHudCx, topHudY, `🔥 ${mergeChain}连合 x${(1 + (mergeChain - 1) * 0.5).toFixed(1)}`, {
            bg: 'rgba(180, 83, 9, 0.92)',
            color: '#FEF08A',
            border: '#FDE047',
            fontSize: 13,
            h: 29,
            padX: 10,
            maxWidth: midAvailW,
          });
        } else if (ascendedCount > 0) {
          drawBadge(ctx, midHudCx, topHudY, `👑 神象飞升×${ascendedCount}`, {
            bg: 'rgba(180, 83, 9, 0.88)',
            color: '#FEF08A',
            border: '#FFD43B',
            fontSize: 12.5,
            h: 28,
            padX: 9,
            maxWidth: midAvailW,
          });
        } else {
          drawBadge(ctx, midHudCx, topHudY, `👑 ${TIERS[highestTier].name}`, {
            bg: 'rgba(15, 23, 42, 0.68)',
            color: '#E2E8F0',
            border: 'rgba(148, 163, 184, 0.32)',
            fontSize: 12,
            h: 28,
            padX: 9,
            maxWidth: midAvailW,
          });
        }
      }

      // Row 2: Zeigarnik Endless Progress Strip (`safe.top + 47`)
      const zeigY = safe.top + 47;
      drawZeigarnikBar(ctx, width * 0.5, zeigY, endlessGoal, score, {
        w: Math.min(284, box.w - 8),
        h: 20,
      });

      // Row 3: Evolution Preview Strip (TIERS 0..10) at `safe.top + 76`
      const evoY = safe.top + 76;
      const stripW = Math.min(width - 20, box.w);
      const stripX = (width - stripW) * 0.5;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.66)';
      roundRectPath(ctx, stripX, evoY - 14, stripW, 28, 14);
      ctx.fill();
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.25)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      const ladStep = (stripW - 26) / (TIERS.length - 1);
      const ladX0 = stripX + 13;
      const dotBaseR = Math.max(7.5, Math.min(9.8, 8.8 * box.scale));
      for (let i = 0; i < TIERS.length; i++) {
        const lx = ladX0 + i * ladStep;
        const unlocked = i <= highestTier;
        ctx.save();
        ctx.globalAlpha = unlocked ? 1 : 0.32;
        drawCandyBall(ctx, lx, evoY, dotBaseR + (i >= 6 ? 1.1 : 0), i);
        if (i === highestTier) {
          ctx.strokeStyle = '#FFD43B';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(lx, evoY, dotBaseR + 3, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }
      if (ascendedCount > 0) {
        drawBadge(ctx, ladX0 + (TIERS.length - 1) * ladStep, evoY - 13, `×${ascendedCount}`, {
          bg: '#F59E0B',
          color: '#111827',
          border: '#FEF08A',
          fontSize: 9.5,
          h: 15,
          padX: 5,
        });
      }

      // 3. Bouncy Upper Merge Chamber
      const jOffX = chamberJolt > 0 ? Math.sin(t * 54) * 7 * chamberJolt : 0;
      const jOffY = chamberJolt > 0 ? -Math.abs(Math.cos(t * 46)) * 10 * chamberJolt : 0;
      ctx.save();
      ctx.translate(jOffX, jOffY);

      // Deep cosmic arena interior
      ctx.fillStyle = 'rgba(11, 17, 42, 0.72)';
      roundRectPath(ctx, box.x, box.y, box.w, box.h, 22);
      ctx.fill();

      // Subtle vertical upward-flow guide lanes inside chamber
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.06)';
      ctx.lineWidth = 1.5;
      for (let k = 1; k <= 3; k++) {
        const gx = box.x + (box.w * k) / 4;
        ctx.beginPath();
        ctx.moveTo(gx, box.y + 14);
        ctx.lineTo(gx, box.dangerY - 8);
        ctx.stroke();
      }

      // Top Arched Ceiling / Neon Cushion Backboard (orbs pack right against here!)
      ctx.fillStyle = ceilingFlash > 0
        ? `rgba(253, 224, 71, ${0.32 + ceilingFlash * 0.55})`
        : 'rgba(56, 189, 248, 0.28)';
      roundRectPath(ctx, box.x + 10, box.y + 3, box.w - 20, 9, 4.5);
      ctx.fill();

      // Side Wall Bank-Bounce Flashes
      for (const wf of wallFlashes) {
        const a = Math.max(0, wf.timer / 0.22);
        ctx.fillStyle = `rgba(56, 189, 248, ${a * 0.85})`;
        roundRectPath(ctx, wf.x - 4, wf.y - 24 * a, 8, 48 * a, 4);
        ctx.fill();
      }

      // Upward Shockwave Gust visual effect sweeping from bottom to top ceiling!
      if (gustWaveFx) {
        const prog = 1 - gustWaveFx.timer / gustWaveFx.maxTimer;
        const wy = box.launcherY - prog * (box.launcherY - box.y);
        const alpha = Math.sin(prog * Math.PI) * 0.85;
        ctx.save();
        ctx.strokeStyle = `rgba(56, 189, 248, ${alpha})`;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(box.x + 16, wy + 18);
        ctx.quadraticCurveTo(box.launcherX, wy - 22, box.x + box.w - 16, wy + 18);
        ctx.stroke();

        ctx.strokeStyle = `rgba(254, 240, 138, ${alpha * 0.75})`;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(box.x + 28, wy + 34);
        ctx.quadraticCurveTo(box.launcherX, wy - 2, box.x + box.w - 28, wy + 34);
        ctx.stroke();
        ctx.restore();
      }

      // Bottom Warning / Danger Line (dangerY = launcherY - 68)
      const dangerActive = dangerTimer > 0.04;
      ctx.save();
      ctx.setLineDash([8, 6]);
      ctx.strokeStyle = dangerActive
        ? `rgba(255, 89, 94, ${0.62 + 0.36 * Math.sin(t * 16)})`
        : 'rgba(251, 113, 133, 0.42)';
      ctx.lineWidth = dangerActive ? 3.4 : 2;
      ctx.beginPath();
      ctx.moveTo(box.x + 10, box.dangerY);
      ctx.lineTo(box.x + box.w - 10, box.dangerY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      if (dangerActive) {
        const rem = Math.max(0, DANGER_LIMIT - dangerTimer);
        drawBadge(ctx, width * 0.5, box.dangerY - 16, `⚠️ 触底警戒 ${rem.toFixed(1)}s`, {
          bg: 'rgba(239, 68, 68, 0.92)',
          color: '#FFFFFF',
          border: '#FECACA',
          fontSize: 13,
          h: 26,
        });
      } else {
        ctx.fillStyle = 'rgba(251, 113, 133, 0.55)';
        ctx.font = '700 10.5px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'bottom';
        ctx.fillText('⚡警戒线', box.x + 12, box.dangerY - 3);
      }

      // Turret, Dotted Golden Trajectory Line, & Predicted Impact Spot
      drawTurretAndTrajectory(ctx);

      // Orbs inside chamber + pulsing golden '⚡可合!' halos on matching curTier orbs!
      let labeledMatchCount = 0;
      for (const b of balls) {
        const isMatchTarget = !gameOver && !b.isFlyingShot && b.tier === curTier && b.age > 0.1;
        if (isMatchTarget) {
          const haloPulse = 0.56 + 0.36 * Math.sin(t * 8);
          const haloR = b.r + 4.8 + Math.sin(t * 8) * 2.2;
          ctx.save();
          ctx.strokeStyle = `rgba(255, 212, 59, ${haloPulse})`;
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

        // Motion wake on high-speed upward flying shots
        if (b.isFlyingShot && b.shotGrace > 0) {
          ctx.fillStyle = 'rgba(255, 212, 59, 0.24)';
          ctx.beginPath();
          ctx.arc(b.x - b.vx * 0.014, b.y - b.vy * 0.014, b.r * 0.78, 0, Math.PI * 2);
          ctx.fill();
        }

        drawCandyBall(ctx, b.x, b.y, b.r, b.tier, b.rot, b.squash);

        if (isMatchTarget && (dragging || shotsMade <= 2) && labeledMatchCount < 3) {
          labeledMatchCount++;
          drawBadge(ctx, b.x, Math.max(box.y + 12, b.y - b.r - 6), '⚡可合!', {
            bg: 'rgba(245, 158, 11, 0.94)',
            color: '#111827',
            border: '#FFFBEB',
            fontSize: 10.5,
            h: 18,
            padX: 6,
          });
        }
      }

      // Golden Elephant Ascension Supernova & Clutter-Clear Lightning Rays (zero CanvasGradient / zero shadowBlur!)
      if (supernovaFx) {
        const p = 1 - supernovaFx.timer / supernovaFx.maxTimer;
        const a = Math.max(0, 1 - p);
        ctx.save();
        ctx.globalAlpha = a;
        // Golden lightning arcs to cleared low-tier clutter orbs
        for (const rt of supernovaFx.rays) {
          ctx.strokeStyle = '#FDE047';
          ctx.lineWidth = 5 * a;
          ctx.beginPath();
          ctx.moveTo(supernovaFx.x, supernovaFx.y);
          ctx.lineTo((supernovaFx.x + rt.x) * 0.5 + 12, (supernovaFx.y + rt.y) * 0.5 - 10);
          ctx.lineTo(rt.x, rt.y);
          ctx.stroke();
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 2 * a;
          ctx.stroke();
        }
        // Expanding golden supernova rings & 8-point burst star
        ctx.fillStyle = 'rgba(254, 240, 138, 0.36)';
        ctx.beginPath();
        ctx.arc(supernovaFx.x, supernovaFx.y, (36 + p * 145) * box.scale, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFD43B';
        ctx.lineWidth = 5 * a + 1.5;
        ctx.stroke();

        const starR = (54 + p * 82) * box.scale;
        ctx.fillStyle = '#FFFBEB';
        ctx.beginPath();
        for (let k = 0; k < 16; k++) {
          const ang = (k * Math.PI) / 8 + p * 1.2;
          const rad = k % 2 === 0 ? starR : starR * 0.32;
          const sx = supernovaFx.x + Math.cos(ang) * rad;
          const sy = supernovaFx.y + Math.sin(ang) * rad;
          if (k === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Active Giant Spinning Salted Fish Piercing Torpedo rocketing UPWARD!
      if (fishTorpedo) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 212, 59, 0.85)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(fishTorpedo.x, fishTorpedo.y, 38 * box.scale, 0, Math.PI * 2);
        ctx.stroke();
        drawSprite(ctx, assets.getProp('prop_fish'), fishTorpedo.x, fishTorpedo.y, 92 * box.scale, 92 * box.scale, {
          rot: fishTorpedo.rot,
        });
        ctx.restore();
      }

      // Neon Chamber Border (flashes crimson when danger countdown active!)
      ctx.strokeStyle = dangerActive
        ? `rgba(255, 89, 94, ${0.7 + 0.3 * Math.sin(t * 16)})`
        : 'rgba(125, 211, 252, 0.65)';
      ctx.lineWidth = dangerActive ? 4.2 : 3.2;
      roundRectPath(ctx, box.x, box.y, box.w, box.h, 22);
      ctx.stroke();
      ctx.restore();

      // Popped flying balls
      for (const f of flyingBalls) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, f.life * 1.4));
        drawCandyBall(ctx, f.x, f.y, f.r, f.tier, f.rot, 0.24);
        ctx.restore();
      }

      // 4. Bottom 2 Super Punchy Power Skill Buttons
      ctx.save();
      if (fishBtnPulse > 0) {
        const fpScale = 1 + Math.sin(fishBtnPulse * Math.PI) * 0.1;
        const fcx = fishBtnRect.x + fishBtnRect.w * 0.5;
        const fcy = fishBtnRect.y + fishBtnRect.h * 0.5;
        ctx.translate(fcx, fcy);
        ctx.scale(fpScale, fpScale);
        ctx.translate(-fcx, -fcy);
      }
      drawPillButton(ctx, fishBtnRect, `咸鱼破阵炮 (x${fishLeft})`, {
        icon: '🐟',
        bg: fishLeft > 0 ? '#FFD43B' : '#475569',
        bgBottom: fishLeft > 0 ? '#D97706' : '#334155',
        text: fishLeft > 0 ? '#111827' : '#94A3B8',
        border: fishBtnPulse > 0 ? '#FEF08A' : '#FFFFFF',
        fontSize: 13.5,
        radius: 18,
      });
      ctx.restore();

      ctx.save();
      if (gustBtnPulse > 0) {
        const gpScale = 1 + Math.sin(gustBtnPulse * Math.PI) * 0.1;
        const gcx = gustBtnRect.x + gustBtnRect.w * 0.5;
        const gcy = gustBtnRect.y + gustBtnRect.h * 0.5;
        ctx.translate(gcx, gcy);
        ctx.scale(gpScale, gpScale);
        ctx.translate(-gcx, -gcy);
      }
      drawPillButton(ctx, gustBtnRect, `猛推上顶 (x${gustLeft})`, {
        icon: '🌪️',
        bg: gustLeft > 0 ? '#38BDF8' : '#475569',
        bgBottom: gustLeft > 0 ? '#0284C7' : '#334155',
        text: gustLeft > 0 ? '#FFFFFF' : '#94A3B8',
        border: gustBtnPulse > 0 ? '#BAE6FD' : '#FFFFFF',
        fontSize: 14,
        radius: 18,
      });
      ctx.restore();

      juice.draw(ctx);
      ctx.restore();

      soundRect = drawSoundButton(ctx, soundX, topHudY, audio.muted);

      // 5. Game Over / Voluntary Cash-Out Result Card
      if (gameOver) {
        const best = TIERS[highestTier];
        resultBtns = drawResultCard(ctx, width, height, {
          title: '🎯 弹射合合战报',
          scoreText: `${score} 分`,
          badge: ascendedCount > 0
            ? `👑 神象飞升×${ascendedCount} · ${best.name}`
            : `最高合成 · ${best.name}`,
          subtitle: ascendedCount > 0
            ? `双疯象超神爆破 ${ascendedCount} 次 · 真正无尽合蛋真神!`
            : highestTier >= 10
              ? '传说达成 · 再合一只巨型疯象触发飞升清场!'
              : highestTier >= 6
                ? '已解锁主角蛋仔 · 冲刺双疯象飞升大爆破!'
                : '善用反弹瞄准与咸鱼破阵炮冲刺高阶!',
          img: assets.get(best.cat, best.id),
          accent: '#FFD43B',
          btnLabel: '再来一局',
        });
      }
    },
  };
}
