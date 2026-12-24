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

const BLOCK_H = 34;
const DROP_VY = 1350;
const PERFECT_TOLERANCE = 11;
const MIN_OVERLAP = 6;

const TOWER_TITLES = [
  { min: 35, badge: '👑 直达南天门财神塔' },
  { min: 22, badge: '🏯 万两黄金摩天楼' },
  { min: 10, badge: '🧧 步步高升福星塔' },
  { min: 0, badge: '🐣 萌新垒砖蛋' },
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

function drawAuspiciousCloud(ctx, cx, cy, scale, glowAlpha = 0.45) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  const glow = ctx.createRadialGradient(0, 0, 6, 0, 0, 72);
  glow.addColorStop(0, `rgba(255, 236, 153, ${glowAlpha})`);
  glow.addColorStop(1, 'rgba(255, 212, 59, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 72, 0, Math.PI * 2);
  ctx.fill();

  const cg = ctx.createLinearGradient(0, -24, 0, 22);
  cg.addColorStop(0, '#FFF9DB');
  cg.addColorStop(0.55, '#FFD43B');
  cg.addColorStop(1, '#D97706');
  ctx.fillStyle = cg;

  const puffs = [
    [0, -4, 23],
    [-25, 2, 17],
    [25, 2, 17],
    [-42, 7, 12],
    [42, 7, 12],
  ];
  ctx.beginPath();
  for (const [px, py, pr] of puffs) {
    ctx.moveTo(px + pr, py);
    ctx.arc(px, py, pr, 0, Math.PI * 2);
  }
  ctx.fill();

  ctx.strokeStyle = '#FFFBEB';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(-10, -2, 11, Math.PI * 0.9, Math.PI * 1.95);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(12, 0, 9, Math.PI * 1.1, Math.PI * 2.1);
  ctx.stroke();

  ctx.restore();
}

function getBlockStyleForFloor(floor) {
  if (floor > 0 && floor % 5 === 0) {
    const idx = (Math.floor(floor / 5) - 1) % EGGY_IDS.length;
    return { kind: 'eggy_cushion', eggyId: EGGY_IDS[idx], label: '福星软垫砖' };
  }
  const mod = floor % 3;
  if (mod === 1) return { kind: 'gold', eggyId: null, label: '暴富金砖' };
  if (mod === 2) return { kind: 'niangao', eggyId: null, label: '步步高年糕' };
  return { kind: 'redpacket', eggyId: null, label: '鸿运红包砖' };
}

function drawFestiveBlock(ctx, blk, screenY, time, assets) {
  const { x, w, h, kind, eggyId, floor = 1, flash = 0, bounce = 0 } = blk;
  const bOff = bounce > 0 ? Math.sin(bounce * Math.PI) * 5 : 0;
  const bx = -w * 0.5;
  const by = -h * 0.5 + bOff;

  ctx.save();
  ctx.translate(x, screenY);
  if (blk.rot) ctx.rotate(blk.rot);

  // Subtle underside contact shadow
  ctx.fillStyle = 'rgba(24, 2, 6, 0.32)';
  roundRectPath(ctx, bx + 2, by + 4, w, h, 8);
  ctx.fill();

  if (kind === 'gold' || kind === 'pedestal') {
    const g = ctx.createLinearGradient(0, by, 0, by + h);
    g.addColorStop(0, '#FFF9DB');
    g.addColorStop(0.32, '#FFD43B');
    g.addColorStop(0.78, '#F59E0B');
    g.addColorStop(1, '#B45309');
    ctx.fillStyle = g;
    roundRectPath(ctx, bx, by, w, h, 8);
    ctx.fill();

    ctx.strokeStyle = '#FFF3BF';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    if (w > 40) {
      ctx.strokeStyle = 'rgba(146, 64, 14, 0.42)';
      ctx.lineWidth = 1.4;
      roundRectPath(ctx, bx + 6, by + 5, w - 12, h - 10, 5);
      ctx.stroke();

      // Specular diagonal shimmer
      const sweep = ((time * 70 + floor * 29) % (w + 60)) - 30;
      ctx.save();
      roundRectPath(ctx, bx, by, w, h, 8);
      ctx.clip();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
      ctx.beginPath();
      ctx.moveTo(bx + sweep, by);
      ctx.lineTo(bx + sweep + 18, by);
      ctx.lineTo(bx + sweep + 6, by + h);
      ctx.lineTo(bx + sweep - 12, by + h);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    if (w >= 54) {
      ctx.fillStyle = '#92400E';
      ctx.beginPath();
      ctx.arc(0, by + h * 0.5, 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFF3BF';
      ctx.lineWidth = 1.3;
      ctx.stroke();

      ctx.fillStyle = '#FFF3BF';
      ctx.font = '900 11px "PingFang SC", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(floor % 2 === 0 ? '福' : '發', 0, by + h * 0.5 + 0.5);
    }
  } else if (kind === 'niangao') {
    const g = ctx.createLinearGradient(0, by, 0, by + h);
    g.addColorStop(0, '#FFFDF4');
    g.addColorStop(0.55, '#FEF08A');
    g.addColorStop(1, '#D97706');
    ctx.fillStyle = g;
    roundRectPath(ctx, bx, by, w, h, 10);
    ctx.fill();

    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Glazed ivory top sheen
    if (w > 28) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
      roundRectPath(ctx, bx + 7, by + 4, w - 14, h * 0.28, 5);
      ctx.fill();
    }

    // Sweet red jujube / osmanthus dots
    if (w >= 64) {
      for (const ox of [-w * 0.24, 0, w * 0.24]) {
        ctx.fillStyle = '#DC2626';
        ctx.beginPath();
        ctx.ellipse(ox, by + h * 0.62, 5, 3.2, 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.arc(ox + 6, by + h * 0.56, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (kind === 'redpacket') {
    const g = ctx.createLinearGradient(0, by, 0, by + h);
    g.addColorStop(0, '#F03E3E');
    g.addColorStop(1, '#991B1B');
    ctx.fillStyle = g;
    roundRectPath(ctx, bx, by, w, h, 8);
    ctx.fill();

    ctx.strokeStyle = '#FFD43B';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    if (w > 42) {
      ctx.strokeStyle = 'rgba(255, 212, 59, 0.72)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(bx + 7, by + 4);
      ctx.lineTo(0, by + h * 0.62);
      ctx.lineTo(bx + w - 7, by + 4);
      ctx.stroke();
    }

    if (w >= 46) {
      ctx.fillStyle = '#FFD43B';
      ctx.beginPath();
      ctx.arc(0, by + h * 0.55, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8C0B17';
      ctx.font = '900 10px "PingFang SC", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('福', 0, by + h * 0.55 + 0.5);
    }

    // Mini golden lantern tassels on both ends
    if (w >= 72 && !blk.isSlice) {
      const sway = Math.sin(time * 5 + floor) * 3.5;
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 2;
      for (const sx of [bx + 6, bx + w - 6]) {
        ctx.beginPath();
        ctx.moveTo(sx, by + h - 2);
        ctx.lineTo(sx + sway, by + h + 10);
        ctx.stroke();
      }
    }
  } else if (kind === 'eggy_cushion') {
    const info = EGGY_INFO[eggyId] || EGGY_INFO.yellow;
    const g = ctx.createLinearGradient(0, by, 0, by + h);
    g.addColorStop(0, info.light);
    g.addColorStop(0.48, info.color);
    g.addColorStop(1, '#D97706');
    ctx.fillStyle = g;
    roundRectPath(ctx, bx, by, w, h, 13);
    ctx.fill();

    ctx.strokeStyle = '#FFF9DB';
    ctx.lineWidth = 2.8;
    ctx.stroke();

    // Cute stitched cushion border
    if (w > 44) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 4]);
      roundRectPath(ctx, bx + 6, by + 5, w - 12, h - 10, 9);
      ctx.stroke();
      ctx.restore();
    }

    if (w >= 78) {
      ctx.fillStyle = '#5A0812';
      ctx.font = '900 12px "PingFang SC", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`🥚 ${floor}F 福星垫`, 0, by + h * 0.52);
    }

    // Milestone Six-Eggy mascot cheering on the side balcony of this 5th-floor cushion!
    if (blk.landed && assets && eggyId) {
      const side = (Math.floor(floor / 5) % 2 === 0) ? 1 : -1;
      const cheerBob = Math.abs(Math.sin(time * 5.5 + floor)) * 6;
      const ex = side * (w * 0.5 + 18);
      const ey = by + 6 - cheerBob;
      drawSprite(ctx, assets.getEggy(eggyId, 'pose'), ex, ey, 48, 48, {
        flipX: side > 0,
        rot: Math.sin(time * 4 + floor) * 0.08,
      });
    }
  }

  // Golden Perfect Snap flash overlay + expanding wave!
  if (flash > 0) {
    ctx.save();
    ctx.globalAlpha = flash * 0.82;
    ctx.fillStyle = '#FFF9DB';
    roundRectPath(ctx, bx - 2, by - 2, w + 4, h + 4, 10);
    ctx.fill();

    const expand = (1 - flash) * 28;
    ctx.strokeStyle = `rgba(255, 236, 153, ${flash})`;
    ctx.lineWidth = 3.5 * flash;
    roundRectPath(ctx, bx - expand, by - expand * 0.38, w + expand * 2, h + expand * 0.76, 12);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

export function createDetail(progress, bridge) {
  const assets = progress.assets || (progress.assets = createAssetBank());
  const audio = progress.audio || (progress.audio = createAudio());

  const preloadSpecs = [];
  for (const id of EGGY_IDS) {
    const poses = EGGY_INFO[id].poses;
    preloadSpecs.push(['eggies', poses.pose], ['eggies', poses.std], ['eggies', poses.walk]);
  }
  assets.preload(preloadSpecs);

  const juice = createJuice();

  let width = 390;
  let height = 844;
  let time = 0;

  let soundRect = null;
  let resultBtns = { btnRect: null, extraRect: null };
  let avatarRects = [];

  let phase = 'play'; // 'play' | 'climax' | 'over'
  let climaxTimer = 0;
  let towerSway = 0;

  let baseY = 700;
  let initBlockW = 240;
  let cameraY = 0;
  let targetCameraY = 0;

  let floors = 0;
  let wealth = 0;
  let perfectStreak = 0;
  let bestStreak = 0;
  let totalPerfects = 0;

  let stack = [];
  let activeBlock = null;
  let craneX = 195;
  let fallingSlices = [];
  let skyFireworks = [];

  const topperEggy = {
    x: 195,
    y: 650,
    hopAnim: 0,
    squash: 0,
  };

  function spawnSkyFirework(x, y, big = false) {
    const palette = ['#FFD43B', '#FF595E', '#FFF3BF', '#4CC9F0', '#FF7EB6', '#8CE99A'];
    const c1 = palette[Math.floor(Math.random() * palette.length)];
    const c2 = '#FFD43B';
    const count = big ? 30 : 18;
    const sparks = [];
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.14;
      const sp = (big ? 185 : 125) * (0.55 + Math.random() * 0.65);
      sparks.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        color: i % 2 === 0 ? c1 : c2,
      });
    }
    skyFireworks.push({ sparks, life: 1.0, maxLife: 1.0 });
  }

  function computeAvatarRects() {
    avatarRects = [];
    const safe = bridge.getSafeRect();
    const count = EGGY_IDS.length;
    const size = Math.min(44, Math.floor((safe.width - 24) / count) - 6);
    const gap = 8;
    const totalW = count * size + (count - 1) * gap;
    const startX = (width - totalW) / 2;
    const y = safe.bottom - size - 8;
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

  function spawnNextActiveBlock() {
    const top = stack[stack.length - 1];
    const nextFloor = floors + 1;
    const style = getBlockStyleForFloor(nextFloor);
    const dir = nextFloor % 2 === 1 ? 1 : -1;
    const halfW = top.w * 0.5;
    const minX = Math.max(24, halfW + 10);
    const maxX = Math.min(width - 24, width - halfW - 10);
    const spawnX = dir > 0 ? minX : maxX;
    const targetY = top.y - BLOCK_H;
    const hoverY = targetY - 124;

    // Smooth speed ramp + occasional fun rhythm variation wave!
    const baseSpeed = Math.min(420, 178 + nextFloor * 7.2);
    const rhythmMode = nextFloor >= 6 && nextFloor % 4 === 2;

    activeBlock = {
      floor: nextFloor,
      kind: style.kind,
      eggyId: style.eggyId,
      label: style.label,
      x: minX < maxX ? spawnX : width * 0.5,
      y: hoverY,
      targetY,
      w: top.w,
      h: BLOCK_H,
      dir,
      baseSpeed,
      rhythmMode,
      rhythmPhase: 0,
      state: 'swing', // 'swing' | 'drop'
      vy: 0,
      flash: 0,
      bounce: 0,
      landed: false,
    };
    craneX = activeBlock.x;

    // Keep the active landing zone comfortably framed around height * 0.56
    targetCameraY = Math.min(0, targetY - height * 0.56);
  }

  function resetGame() {
    phase = 'play';
    climaxTimer = 0;
    towerSway = 0;
    floors = 0;
    wealth = 0;
    perfectStreak = 0;
    bestStreak = 0;
    totalPerfects = 0;
    fallingSlices = [];
    skyFireworks = [];
    juice.clear();

    const safe = bridge.getSafeRect();
    baseY = safe.bottom - 108;
    initBlockW = Math.round(width * 0.62);

    stack = [
      {
        floor: 0,
        kind: 'pedestal',
        eggyId: null,
        x: width * 0.5,
        y: baseY - BLOCK_H * 0.5,
        w: initBlockW,
        h: BLOCK_H,
        flash: 0,
        bounce: 0,
        landed: true,
      },
    ];

    cameraY = 0;
    targetCameraY = 0;
    topperEggy.x = width * 0.5;
    topperEggy.y = stack[0].y - BLOCK_H * 0.5;
    topperEggy.hopAnim = 0;
    topperEggy.squash = 0.3;

    spawnNextActiveBlock();
  }

  function dropCurrentBlock() {
    if (phase !== 'play' || !activeBlock || activeBlock.state !== 'swing') return;
    activeBlock.state = 'drop';
    activeBlock.vy = DROP_VY;
    audio.play('click', 0.55, 1.12);
  }

  function resolveBlockLanding() {
    const blk = activeBlock;
    const prev = stack[stack.length - 1];
    blk.y = blk.targetY;

    const dx = blk.x - prev.x;
    const prevLeft = prev.x - prev.w * 0.5;
    const prevRight = prev.x + prev.w * 0.5;
    const curLeft = blk.x - blk.w * 0.5;
    const curRight = blk.x + blk.w * 0.5;
    const leftEdge = Math.max(prevLeft, curLeft);
    const rightEdge = Math.min(prevRight, curRight);
    const overlap = rightEdge - leftEdge;
    const screenY = blk.y - cameraY;

    // 1. Complete Miss -> Tip & tumble past the tower!
    if (overlap <= MIN_OVERLAP) {
      const side = dx >= 0 ? 1 : -1;
      fallingSlices.push({
        x: blk.x,
        y: blk.y,
        w: blk.w,
        h: blk.h,
        kind: blk.kind,
        eggyId: blk.eggyId,
        floor: blk.floor,
        vx: side * 145,
        vy: 220,
        rot: 0,
        vrot: side * 5.6,
        life: 1.5,
        isSlice: true,
      });
      activeBlock = null;
      phase = 'climax';
      climaxTimer = 0.82;
      towerSway = 1.0;
      progress.score = floors;
      audio.play('fail', 0.82);
      audio.play('boing', 0.72, 0.88);
      juice.addShake(16);
      juice.burst(blk.x, screenY, 20, ['#FF595E', '#FFD43B', '#FFF3BF'], 280, 6.5);
      juice.floatText(blk.x, screenY - 22, '💫 哎呀踏空啦!', '#FF7EB6', 26);
      return;
    }

    let finalX = prev.x;
    let finalW = prev.w;
    let isPerfect = Math.abs(dx) <= PERFECT_TOLERANCE;

    if (isPerfect) {
      // 2. Perfect Snap! Flush 100% alignment
      perfectStreak++;
      totalPerfects++;
      bestStreak = Math.max(bestStreak, perfectStreak);
      finalX = prev.x;
      finalW = blk.w;

      // At perfectStreak >= 3, expand slab width by +12px (up to initBlockW) & launch sky fireworks!
      let expanded = false;
      if (perfectStreak >= 3 && finalW < initBlockW) {
        finalW = Math.min(initBlockW, finalW + 12);
        expanded = true;
      }

      const pitch = Math.min(1.72, 0.96 + perfectStreak * 0.08);
      audio.play('combo', 0.82, pitch);
      audio.play('coin', 0.78, Math.min(1.65, 1.0 + perfectStreak * 0.06));
      juice.addShake(expanded ? 11 : 7);
      juice.ring(finalX, screenY, expanded ? 125 : 95, '#FFD43B');
      juice.burst(finalX, screenY, expanded ? 26 : 18, ['#FFD43B', '#FFF9DB', '#FF922B', '#FF595E'], 310, 6.5);

      if (perfectStreak >= 3) {
        spawnSkyFirework(width * (0.24 + Math.random() * 0.52), height * 0.24, true);
        juice.floatText(
          finalX,
          screenY - 28,
          expanded ? `✨ 完美贴合 ×${perfectStreak} · 金砖拓宽+12!` : `✨ 完美贴合 ×${perfectStreak}!`,
          '#FFD43B',
          24
        );
      } else {
        juice.floatText(finalX, screenY - 26, `✨ 完美贴合 ×${perfectStreak}!`, '#FFF3BF', 23);
      }

      wealth += (200 + (floors + 1) * 30) * (1 + Math.min(4, Math.floor(perfectStreak / 2)));
    } else {
      // 3. Partial Overlap -> Chop overhanging left or right slice cleanly!
      perfectStreak = 0;
      finalX = (leftEdge + rightEdge) * 0.5;
      finalW = overlap;

      const cutW = blk.w - overlap;
      const side = dx > 0 ? 1 : -1;
      const cutX = dx > 0 ? rightEdge + cutW * 0.5 : leftEdge - cutW * 0.5;

      fallingSlices.push({
        x: cutX,
        y: blk.y,
        w: Math.max(6, cutW),
        h: blk.h,
        kind: blk.kind,
        eggyId: blk.eggyId,
        floor: blk.floor,
        vx: side * (115 + Math.random() * 65),
        vy: -75,
        rot: 0,
        vrot: side * (4.6 + Math.random() * 3.0),
        life: 1.35,
        isSlice: true,
      });

      audio.play('slam', 0.65, 1.04);
      audio.play('crack', 0.72, 1.08);
      audio.play('slice', 0.58, 1.15);
      juice.addShake(6);
      juice.burst( dx > 0 ? rightEdge : leftEdge, screenY, 12, ['#FFD43B', '#FFF3BF', '#F59E0B'], 220, 5);
      wealth += 108 + (floors + 1) * 16;
    }

    floors++;

    // Every 5th Floor: Special Bouncy Lucky Eggy Cushion Block milestone reward (+18px width)!
    if (blk.kind === 'eggy_cushion') {
      const beforeW = finalW;
      finalW = Math.min(initBlockW, finalW + 18);
      const gainedW = Math.round(finalW - beforeW);
      const mascotInfo = EGGY_INFO[blk.eggyId] || EGGY_INFO.yellow;
      audio.play('giggle', 0.8, 1.06);
      audio.play('firework', 0.82);
      spawnSkyFirework(width * 0.28, height * 0.26, true);
      spawnSkyFirework(width * 0.72, height * 0.22, true);
      juice.addShake(10);
      juice.floatText(
        finalX,
        screenY - 54,
        gainedW > 0 ? `🎉 ${floors}层 ${mascotInfo.name}助阵 · 金砖拓宽+${gainedW}!` : `🎉 ${floors}层 ${mascotInfo.name}满宽暴富+¥500!`,
        '#FFD43B',
        22
      );
      wealth += 500;
    }

    const landedBlock = {
      floor: floors,
      kind: blk.kind,
      eggyId: blk.eggyId,
      x: finalX,
      y: blk.y,
      w: finalW,
      h: BLOCK_H,
      flash: isPerfect ? 1.0 : 0.28,
      bounce: 1.0,
      landed: true,
    };
    stack.push(landedBlock);

    // Keep stack memory bounded while preserving visible blocks
    if (stack.length > 48) {
      stack.shift();
    }

    // Hero Eggy hops joyfully onto the new top slab!
    topperEggy.x = finalX;
    topperEggy.y = landedBlock.y - BLOCK_H * 0.5;
    topperEggy.hopAnim = 1.0;
    topperEggy.squash = 1.0;

    spawnNextActiveBlock();
  }

  function onKeyDown(e) {
    if (bridge.isDetailActive && !bridge.isDetailActive()) return;
    if (e.code === 'Space' || e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      audio.unlock();
      if (phase === 'play') dropCurrentBlock();
      else if (phase === 'over') resetGame();
    }
  }
  window.addEventListener('keydown', onKeyDown);

  function drawSkyAndScenery(ctx, w, h) {
    // Stage 0 (0..12 floors): Festive Lantern Courtyard
    // Stage 1 (12..26 floors): Starry Firework Night
    // Stage 2 (26+ floors): Golden Heavenly Sunrise Palace!
    const s1 = Math.min(1, floors / 13);
    const s2 = Math.min(1, Math.max(0, (floors - 13) / 15));

    const topC = s2 > 0
      ? lerpColor('#14082E', '#9A1C28', s2)
      : lerpColor('#3A050D', '#14082E', s1);
    const midC = s2 > 0
      ? lerpColor('#4C0D2E', '#D97706', s2)
      : lerpColor('#7F0A17', '#4C0D2E', s1);
    const botC = s2 > 0
      ? lerpColor('#8C1327', '#FDE047', s2)
      : lerpColor('#B91C1C', '#8C1327', s1);

    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, topC);
    grad.addColorStop(0.56, midC);
    grad.addColorStop(1, botC);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Heavenly Golden Sunrise Palace halo + pagoda silhouette at high floors!
    if (s2 > 0.04) {
      ctx.save();
      ctx.globalAlpha = s2 * 0.65;
      const sunY = h * 0.28;
      const sg = ctx.createRadialGradient(w * 0.5, sunY, 12, w * 0.5, sunY, w * 0.72);
      sg.addColorStop(0, '#FFF9DB');
      sg.addColorStop(0.42, '#F59E0B');
      sg.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = sg;
      ctx.fillRect(0, 0, w, h);

      // Rotating heavenly sunbeams
      ctx.translate(w * 0.5, sunY);
      ctx.rotate(time * 0.08);
      for (let i = 0; i < 12; i++) {
        ctx.rotate((Math.PI * 2) / 12);
        ctx.fillStyle = 'rgba(255, 243, 191, 0.09)';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-22, -w);
        ctx.lineTo(22, -w);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Distant South Heaven Gate (南天门) palace silhouette
      ctx.save();
      ctx.globalAlpha = Math.min(0.32, s2 * 0.36);
      const gateY = h * 0.34;
      ctx.fillStyle = '#FFD43B';
      ctx.beginPath();
      ctx.moveTo(w * 0.16, gateY);
      ctx.quadraticCurveTo(w * 0.5, gateY - 36, w * 0.84, gateY);
      ctx.lineTo(w * 0.76, gateY + 14);
      ctx.lineTo(w * 0.24, gateY + 14);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(w * 0.28, gateY + 14, 16, 48);
      ctx.fillRect(w * 0.72 - 16, gateY + 14, 16, 48);
      ctx.restore();
    }

    // Twinkling stars (strongest during Starry Firework Night!)
    const starAlpha = 0.25 + Math.sin(s1 * Math.PI * 0.5) * 0.65 * (1 - s2 * 0.5);
    ctx.save();
    for (let i = 0; i < 26; i++) {
      const sx = (i * 89.3 + 23) % w;
      const sy = ((i * 131.7 - cameraY * 0.14) % (h + 50) + (h + 50)) % (h + 50) - 25;
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(time * 2.4 + i));
      ctx.fillStyle = `rgba(255, 243, 191, ${starAlpha * tw})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 1.4 + (i % 3) * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }

    // Parallax drifting auspicious clouds
    for (let i = 0; i < 5; i++) {
      const cx = ((i * 137 + time * (i % 2 === 0 ? 11 : -9)) % (w + 150) + (w + 150)) % (w + 150) - 75;
      const cy = ((i * 210 - cameraY * 0.26) % (h + 190) + (h + 190)) % (h + 190) - 95;
      drawAuspiciousCloud(ctx, cx, cy, 0.58 + (i % 3) * 0.15, 0.14);
    }
    ctx.restore();
  }

  function drawImperialFoundation(ctx, w, h) {
    const groundTop = baseY - cameraY;
    if (groundTop > h + 160) return;

    ctx.save();
    // Courtyard wall & lantern eaves silhouette behind pedestal
    ctx.fillStyle = 'rgba(42, 3, 9, 0.65)';
    ctx.fillRect(0, groundTop + 18, w, h - groundTop + 180);

    // Imperial crimson & carved gold steps under Floor 0
    const step1W = Math.min(w - 28, initBlockW + 44);
    const step2W = Math.min(w - 10, initBlockW + 86);

    const g1 = ctx.createLinearGradient(0, groundTop, 0, groundTop + 26);
    g1.addColorStop(0, '#991B1B');
    g1.addColorStop(1, '#580610');
    ctx.fillStyle = g1;
    roundRectPath(ctx, w * 0.5 - step1W * 0.5, groundTop, step1W, 24, 6);
    ctx.fill();
    ctx.strokeStyle = '#FFD43B';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    const g2 = ctx.createLinearGradient(0, groundTop + 22, 0, groundTop + 56);
    g2.addColorStop(0, '#7F0A17');
    g2.addColorStop(1, '#3B040B');
    ctx.fillStyle = g2;
    roundRectPath(ctx, w * 0.5 - step2W * 0.5, groundTop + 22, step2W, 34, 8);
    ctx.fill();
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Plaque inscription on imperial pedestal
    ctx.fillStyle = '#FFD43B';
    ctx.font = '900 13px "PingFang SC", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🏯 紫禁招财金阶 · 步步高升', w * 0.5, groundTop + 12);

    // Cheering / peeking Official Eggy spectators flanking the foundation!
    const hopL = Math.abs(Math.sin(time * 4.8)) * 8;
    const hopR = Math.abs(Math.sin(time * 4.8 + 1.4)) * 8;
    const leftX = Math.max(30, w * 0.5 - initBlockW * 0.5 - 32);
    const rightX = Math.min(w - 30, w * 0.5 + initBlockW * 0.5 + 32);
    drawSprite(ctx, assets.getEggy('pink', 'pose'), leftX, groundTop - 8 - hopL, 62, 62, {
      rot: Math.sin(time * 3.5) * 0.08,
    });
    drawSprite(ctx, assets.getEggy('red', 'pose'), rightX, groundTop - 8 - hopR, 64, 64, {
      flipX: true,
      rot: -Math.sin(time * 3.5) * 0.08,
    });

    ctx.restore();
  }

  return {
    playable() { return true; },
    layout(w, h) {
      const first = stack.length === 0;
      width = w;
      height = h;
      computeAvatarRects();
      if (first) resetGame();
    },
    restart() {
      resetGame();
    },
    update(dt) {
      time += dt;
      juice.update(dt);

      // Smooth camera scroll upward
      cameraY += (targetCameraY - cameraY) * Math.min(1, dt * 7.2);

      // Sky fireworks update
      for (let i = skyFireworks.length - 1; i >= 0; i--) {
        const fw = skyFireworks[i];
        fw.life -= dt;
        if (fw.life <= 0) {
          skyFireworks.splice(i, 1);
          continue;
        }
        for (const s of fw.sparks) {
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          s.vy += 120 * dt;
          s.vx *= 0.97;
        }
      }

      // Update chopped / missed tumbling block slices
      for (let i = fallingSlices.length - 1; i >= 0; i--) {
        const sl = fallingSlices[i];
        sl.life -= dt;
        if (sl.life <= 0) {
          fallingSlices.splice(i, 1);
          continue;
        }
        sl.vy += 1420 * dt;
        sl.x += sl.vx * dt;
        sl.y += sl.vy * dt;
        sl.rot += sl.vrot * dt;
      }

      // Animate landed blocks flash & bounce
      for (const b of stack) {
        if (b.flash > 0) b.flash = Math.max(0, b.flash - dt * 2.8);
        if (b.bounce > 0) b.bounce = Math.max(0, b.bounce - dt * 5.2);
      }

      // Topper Eggy hop & squash
      if (topperEggy.hopAnim > 0) topperEggy.hopAnim = Math.max(0, topperEggy.hopAnim - dt * 3.8);
      if (topperEggy.squash > 0) topperEggy.squash = Math.max(0, topperEggy.squash - dt * 4.2);

      if (phase === 'climax') {
        climaxTimer -= dt;
        towerSway = Math.max(0, towerSway - dt * 0.9);
        if (climaxTimer <= 0) {
          phase = 'over';
          if (floors >= 10) {
            audio.play('win', 0.8);
            spawnSkyFirework(width * 0.28, height * 0.25, true);
            spawnSkyFirework(width * 0.72, height * 0.22, true);
          }
        }
        return;
      }

      if (phase !== 'play' || !activeBlock) return;

      if (activeBlock.state === 'swing') {
        activeBlock.rhythmPhase += dt;
        const rhythmFactor = activeBlock.rhythmMode
          ? 1 + 0.26 * Math.sin(activeBlock.rhythmPhase * 5.4)
          : 1;
        const spd = activeBlock.baseSpeed * rhythmFactor;
        activeBlock.x += activeBlock.dir * spd * dt;

        const halfW = activeBlock.w * 0.5;
        const minX = Math.max(22, halfW + 8);
        const maxX = Math.min(width - 22, width - halfW - 8);
        if (minX >= maxX) {
          activeBlock.x = width * 0.5;
        } else if (activeBlock.x <= minX) {
          activeBlock.x = minX;
          activeBlock.dir = 1;
        } else if (activeBlock.x >= maxX) {
          activeBlock.x = maxX;
          activeBlock.dir = -1;
        }
        craneX = activeBlock.x;
      } else if (activeBlock.state === 'drop') {
        activeBlock.y += activeBlock.vy * dt;
        if (activeBlock.y >= activeBlock.targetY) {
          resolveBlockLanding();
        }
      }
    },
    pointer(type, pt) {
      if (type !== 'pointerdown') return;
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
          audio.play('pop', 0.72);
          resetGame();
          return;
        }
        return;
      }
      if (phase !== 'play') return;

      // 6-Eggy mascot picker chips before Floor 2!
      if (floors < 2) {
        for (const ar of avatarRects) {
          if (hitRect(pt, ar)) {
            progress.selectedEggy = ar.id;
            topperEggy.squash = 1.0;
            topperEggy.hopAnim = 0.8;
            audio.play('pop', 0.75);
            juice.burst(ar.x + ar.w / 2, ar.y + ar.h / 2, 12, ['#FFD43B', '#FFF3BF'], 190, 5);
            juice.floatText(width * 0.5, ar.y - 16, `${EGGY_INFO[ar.id].name} 坐镇塔顶!`, '#FFD43B', 21);
            return;
          }
        }
      }

      // One-tap anywhere drops the swinging block!
      dropCurrentBlock();
    },
    draw(ctx, w, h) {
      const safe = bridge.getSafeRect();
      const eggyId = progress.selectedEggy || 'yellow';

      ctx.save();
      juice.applyShake(ctx);
      drawSkyAndScenery(ctx, w, h);

      // Sky fireworks
      for (const fw of skyFireworks) {
        const a = Math.max(0, fw.life / fw.maxLife);
        ctx.save();
        ctx.globalAlpha = a;
        for (const s of fw.sparks) {
          ctx.fillStyle = s.color;
          ctx.beginPath();
          ctx.arc(s.x, s.y, 2.6 + a * 2.4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      drawImperialFoundation(ctx, w, h);

      // Tower stack (with subtle climax sway if missed!)
      ctx.save();
      if (towerSway > 0.01) {
        const swayAngle = Math.sin(time * 20) * towerSway * 0.032;
        const pivotY = Math.min(h, baseY - cameraY);
        ctx.translate(w * 0.5, pivotY);
        ctx.rotate(swayAngle);
        ctx.translate(-w * 0.5, -pivotY);
      }

      for (const blk of stack) {
        const sy = blk.y - cameraY;
        if (sy < -80 || sy > h + 80) continue;
        drawFestiveBlock(ctx, blk, sy, time, assets);
      }

      // Subtle golden target alignment ticks above the top landed block
      if (phase === 'play' && activeBlock && stack.length > 0) {
        const top = stack[stack.length - 1];
        const topEdgeY = top.y - BLOCK_H * 0.5 - cameraY;
        const aligned = Math.abs(activeBlock.x - top.x) <= PERFECT_TOLERANCE;
        ctx.save();
        ctx.strokeStyle = aligned ? 'rgba(255, 249, 219, 0.92)' : 'rgba(255, 212, 59, 0.35)';
        ctx.lineWidth = aligned ? 3 : 1.6;
        ctx.setLineDash([5, 5]);
        for (const edgeX of [top.x - top.w * 0.5, top.x + top.w * 0.5]) {
          ctx.beginPath();
          ctx.moveTo(edgeX, topEdgeY - 4);
          ctx.lineTo(edgeX, topEdgeY - 98);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Cheering Hero Eggy standing atop the highest landed block (steps aside cleanly while slab drops!)
      if (stack.length > 0) {
        const top = stack[stack.length - 1];
        const dropping = activeBlock && activeBlock.state === 'drop';
        const hopY = Math.sin(topperEggy.hopAnim * Math.PI) * 26 + Math.abs(Math.sin(time * 4.2)) * 4;
        const sq = Math.sin(topperEggy.squash * Math.PI) * 0.22;
        const heroScreenX = dropping ? top.x + (top.w * 0.5 + 24) : top.x;
        const heroScreenY = top.y - BLOCK_H * 0.5 - cameraY - 26 - hopY;

        drawSprite(ctx, assets.getEggy(eggyId, perfectStreak >= 2 ? 'pose' : 'walk'), heroScreenX, heroScreenY, 64, 64, {
          scaleX: 1 + sq,
          scaleY: 1 - sq * 0.8,
          rot: Math.sin(time * 3.5) * 0.06,
        });
      }
      ctx.restore();

      // Chopped / missed falling slices
      for (const sl of fallingSlices) {
        const sy = sl.y - cameraY;
        if (sy > h + 120) continue;
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, sl.life * 1.4));
        drawFestiveBlock(ctx, sl, sy, time, null);
        ctx.restore();
      }

      // Swinging Auspicious Golden Cloud Crane & Active Block!
      if (activeBlock) {
        const top = stack[stack.length - 1];
        const cloudScreenY = (top.y - BLOCK_H - 176) - cameraY;
        const blkScreenY = activeBlock.y - cameraY;

        if (activeBlock.state === 'swing') {
          // Braided golden crane cords suspending the slab
          ctx.save();
          ctx.strokeStyle = '#FFD43B';
          ctx.lineWidth = 2.4;
          const cordOff = Math.min(48, activeBlock.w * 0.32);
          ctx.beginPath();
          ctx.moveTo(craneX - 18, cloudScreenY + 12);
          ctx.lineTo(activeBlock.x - cordOff, blkScreenY - BLOCK_H * 0.5);
          ctx.moveTo(craneX + 18, cloudScreenY + 12);
          ctx.lineTo(activeBlock.x + cordOff, blkScreenY - BLOCK_H * 0.5);
          ctx.stroke();
          ctx.restore();
        }

        drawAuspiciousCloud(ctx, craneX, cloudScreenY, 0.92, 0.52);
        drawFestiveBlock(ctx, activeBlock, blkScreenY, time, null);

        // Milestone 5th-floor preview callout tag on the swinging cushion!
        if (activeBlock.kind === 'eggy_cushion' && activeBlock.state === 'swing') {
          drawBadge(ctx, activeBlock.x, blkScreenY - 34, '🥚 福星蛋仔垫 · 拓宽+18!', {
            bg: 'rgba(185, 28, 28, 0.9)',
            color: '#FFD43B',
            border: '#FFF3BF',
            fontSize: 12,
            padX: 10,
            h: 24,
          });
        }
      }

      juice.draw(ctx);
      ctx.restore();

      // Top HUD Scrim
      const hudScrim = ctx.createLinearGradient(0, 0, 0, safe.top + 70);
      hudScrim.addColorStop(0, 'rgba(32, 3, 9, 0.76)');
      hudScrim.addColorStop(1, 'rgba(32, 3, 9, 0)');
      ctx.fillStyle = hudScrim;
      ctx.fillRect(0, 0, w, safe.top + 70);

      // Top HUD Badges: Floor count + Wealth / Perfect streak + Sound button
      drawBadge(ctx, safe.left + 76, safe.top + 22, `🏯 ${floors} 层`, {
        bg: 'rgba(66, 5, 13, 0.84)',
        color: '#FFD43B',
        border: '#FFD43B',
        fontSize: 19,
        h: 38,
      });

      drawBadge(ctx, w * 0.5 + 18, safe.top + 22, `🪙 ¥${wealth.toLocaleString()}`, {
        bg: 'rgba(66, 5, 13, 0.76)',
        color: '#FFF3BF',
        border: 'rgba(255, 212, 59, 0.55)',
        fontSize: 16,
        h: 34,
      });

      soundRect = drawSoundButton(ctx, safe.right - 22, safe.top + 22, audio.muted);

      // Streak / Next Milestone status pill under top HUD
      if (phase === 'play') {
        if (perfectStreak >= 2) {
          const streakLabel = perfectStreak >= 3
            ? `🔥 完美贴合 ×${perfectStreak} · 连击拓宽金砖中!`
            : `✨ 完美贴合 ×${perfectStreak} · 再来1次触发拓宽!`;
          drawBadge(ctx, w * 0.5, safe.top + 62, streakLabel, {
            bg: 'rgba(217, 119, 6, 0.9)',
            color: '#FFFBEB',
            border: '#FFF3BF',
            fontSize: 13.5,
            h: 28,
          });
        } else if (floors === 0) {
          drawBadge(ctx, w * 0.5, safe.top + 62, '👆 看准金砖对齐 · 单指点屏幕任意处落下!', {
            bg: 'rgba(58, 5, 11, 0.74)',
            color: '#FFF3BF',
            border: 'rgba(255, 212, 59, 0.5)',
            fontSize: 13,
            h: 28,
          });
        }
      }

      // 6-Eggy mascot picker chips before Floor 2!
      if (phase === 'play' && floors < 2) {
        ctx.save();
        const firstAr = avatarRects[0];
        if (firstAr) {
          ctx.fillStyle = '#FFF3BF';
          ctx.font = '800 13.5px "PingFang SC", system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('点选你的塔顶镇楼福星蛋仔 · 每5层奖励拓宽!', w * 0.5, firstAr.y - 12);
        }
        for (const ar of avatarRects) {
          const selected = eggyId === ar.id;
          ctx.fillStyle = selected ? 'rgba(255, 212, 59, 0.94)' : 'rgba(58, 5, 11, 0.74)';
          ctx.beginPath();
          ctx.arc(ar.x + ar.w / 2, ar.y + ar.h / 2, ar.w / 2, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = selected ? '#FFFFFF' : 'rgba(255, 212, 59, 0.55)';
          ctx.lineWidth = selected ? 2.8 : 1.5;
          ctx.stroke();
          drawSprite(ctx, assets.getEggy(ar.id, 'pose'), ar.x + ar.w / 2, ar.y + ar.h / 2, ar.w * 0.85, ar.h * 0.85);
        }
        ctx.restore();
      }

      // Game Over Result Card
      if (phase === 'over') {
        const tier = TOWER_TITLES.find((t) => floors >= t.min) || TOWER_TITLES[TOWER_TITLES.length - 1];
        resultBtns = drawResultCard(ctx, w, h, {
          title: '新春暴富金塔战报',
          scoreText: `堆高 ${floors} 层`,
          badge: tier.badge,
          subtitle: `累计财运 ¥${wealth.toLocaleString()} · 完美贴合 ${totalPerfects} 次 (最高×${bestStreak})`,
          img: assets.getEggy(eggyId, 'pose'),
          accent: '#FFD43B',
          btnLabel: '再来一局',
          extraBtnLabel: '换只蛋仔继续堆',
        });
      }
    },
    cancel() {},
  };
}
