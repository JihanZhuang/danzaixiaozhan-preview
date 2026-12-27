/**
 * Shared physics & procedural jade-cutting engine for 《一刀穷一刀富：赌石切原石》.
 * Used by both scenes/feed.js (single-tap Feed trial) and scenes/detail.js (endless workshop).
 */
import {
  drawCachedBg, roundRectPath, fillFittedText, drawBadge, drawPillButton, createJuice,
} from '../../shared/canvas-ui.js';
import { createOneTapAudio } from '../../shared/onetap-audio.js';

const STONE_ORIGINS = [
  { name: '莫西沙老皮壳', cost: 18000, crust: '#575049', crustDark: '#3A342E', crustHi: '#8A8075' },
  { name: '木那杨梅皮料', cost: 35000, crust: '#6E5341', crustDark: '#473326', crustHi: '#9E7D67' },
  { name: '后江黑乌沙料', cost: 26000, crust: '#383B40', crustDark: '#202327', crustHi: '#626870' },
  { name: '大马坎黄雾皮', cost: 42000, crust: '#78623A', crustDark: '#4E3F22', crustHi: '#B59B69' },
  { name: '帕敢百三桥料', cost: 58000, crust: '#5D5D55', crustDark: '#383933', crustHi: '#8E8E83' },
  { name: '会卡青蛙皮料', cost: 22000, crust: '#4A594B', crustDark: '#2C382D', crustHi: '#758A76' },
];

const JADE_GRADES = {
  imperial: {
    label: '满绿帝王绿',
    stamp: '一刀暴富!',
    badgeBg: 'rgba(6, 78, 59, 0.96)',
    border: '#34D399',
    textCol: '#A7F3D0',
    coreFill: '#059669',
    coreMid: '#10B981',
    coreHi: '#6EE7B7',
    glow: 'rgba(16, 185, 129, 0.55)',
    minVal: 5800000,
    maxVal: 18880000,
    sub: '满色起荧光 · 拍卖行连夜来电!',
  },
  ice: {
    label: '冰种阳绿翡翠',
    stamp: '大涨起飞!',
    badgeBg: 'rgba(15, 118, 110, 0.95)',
    border: '#2DD4BF',
    textCol: '#CCFBF1',
    coreFill: '#0D9488',
    coreMid: '#2DD4BF',
    coreHi: '#99F6E4',
    glow: 'rgba(45, 212, 191, 0.45)',
    minVal: 860000,
    maxVal: 2680000,
    sub: '水头十足 · 当场转手赚翻天!',
  },
  lavender: {
    label: '春带彩紫罗兰',
    stamp: '罕见奇玉!',
    badgeBg: 'rgba(88, 28, 135, 0.95)',
    border: '#C084FC',
    textCol: '#F3E8FF',
    coreFill: '#7E22CE',
    coreMid: '#A855F7',
    coreHi: '#E9D5FF',
    glow: 'rgba(192, 132, 252, 0.48)',
    minVal: 1280000,
    maxVal: 3980000,
    sub: '紫绿双绝 · 收藏家疯狂加价!',
  },
  edgeFlip: {
    label: '边缘擦涨·绝地翻盘',
    stamp: '惊险回血!',
    badgeBg: 'rgba(120, 53, 15, 0.95)',
    border: '#FBBF24',
    textCol: '#FEF3C7',
    coreFill: '#15803D',
    coreMid: '#22C55E',
    coreHi: '#86EFAC',
    glow: 'rgba(250, 204, 21, 0.45)',
    minVal: 180000,
    maxVal: 520000,
    sub: '差点切垮，边角惊现一条翠脉!',
  },
  dud: {
    label: '白石碴 · 砖头料',
    stamp: '一刀切垮',
    badgeBg: 'rgba(127, 29, 29, 0.95)',
    border: '#F87171',
    textCol: '#FECACA',
    coreFill: '#64748B',
    coreMid: '#94A3B8',
    coreHi: '#CBD5E1',
    glow: 'rgba(239, 68, 68, 0.30)',
    minVal: 12,
    maxVal: 88,
    sub: '全是棉裂白石头 · 留着垫桌脚吧!',
  },
};

export function formatYuan(n) {
  const sign = n < 0 ? '-' : '';
  const a = Math.abs(Math.round(n));
  if (a >= 100000000) return `${sign}¥${(a / 100000000).toFixed(2)}亿`;
  if (a >= 10000) return `${sign}¥${(a / 10000).toFixed(a >= 1000000 ? 0 : 1)}万`;
  return `${sign}¥${a.toLocaleString('en-US')}`;
}

export function createJadeCutCore({ isFeed = false } = {}) {
  const audio = createOneTapAudio([
    'saw_cut', 'stone_crack', 'jade_jackpot', 'ouch_bonk', 'slowmo_whoosh', 'base:click',
  ]);
  const juice = createJuice();

  let t = 0;
  let phase = 'aim'; // 'aim' | 'cutting' | 'splitting' | 'reveal'
  let phaseT = 0;
  let roundNum = 0;
  let netWorth = 100000;
  let bestVal = 0;
  let winStreak = 0;

  // Stone state
  let stone = null;
  let sawNormX = 0; // -0.78..0.78 relative to stone rx
  let sawSpeed = 1.65;
  let sawDir = 1;
  let cutNormX = 0;
  let cutProgress = 0;
  let splitProgress = 0;
  let torchNormX = 0;
  let revealOutcome = null;
  let displayVal = 0;
  let edgeFlipTriggered = false;

  // Lightweight sparks & water mist
  const sparks = [];
  function emitSawSparks(x, y, count = 4) {
    for (let i = 0; i < count; i++) {
      if (sparks.length >= 44) break;
      const isWater = Math.random() < 0.38;
      const ang = -Math.PI * 0.5 + (Math.random() - 0.5) * 2.1;
      const spd = isWater ? (55 + Math.random() * 95) : (120 + Math.random() * 190);
      sparks.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - (isWater ? 20 : 50),
        life: 0.25 + Math.random() * 0.28,
        maxLife: 0.53,
        size: isWater ? (2.2 + Math.random() * 2.5) : (1.8 + Math.random() * 2.2),
        color: isWater ? '#BAE6FD' : (Math.random() < 0.5 ? '#FEF08A' : '#FB923C'),
      });
    }
  }

  function makeStone() {
    roundNum++;
    const origin = STONE_ORIGINS[(roundNum - 1) % STONE_ORIGINS.length];
    const rx = 106 + Math.random() * 16;
    const ry = 84 + Math.random() * 14;
    const pts = [];
    const n = 20;
    const seed = Math.random() * 100;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const wobble = 0.88 + 0.12 * Math.sin(a * 3 + seed) + 0.06 * Math.cos(a * 5 - seed * 1.3);
      pts.push({ ux: Math.cos(a) * wobble, uy: Math.sin(a) * wobble });
    }
    // Hidden jade core: 82% of stones genuinely contain a hittable jade core (so observation pays off!)
    const hasCore = isFeed ? true : (Math.random() < 0.84);
    const coreGradePool = ['imperial', 'ice', 'lavender', 'imperial', 'ice'];
    const coreGrade = isFeed ? 'imperial' : coreGradePool[Math.floor(Math.random() * coreGradePool.length)];
    const coreOffsetX = isFeed ? 0.06 : ((Math.random() - 0.5) * 0.86); // -0.43..+0.43
    const coreOffsetY = (Math.random() - 0.5) * 0.24;
    const coreHalfW = isFeed ? 0.34 : (0.19 + Math.random() * 0.14);

    // Moss / crust surface details
    const specks = [];
    for (let i = 0; i < 18; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = 0.2 + Math.random() * 0.62;
      specks.push({
        ux: Math.cos(a) * d,
        uy: Math.sin(a) * d,
        r: 2.5 + Math.random() * 5.5,
        dark: Math.random() < 0.6,
      });
    }

    stone = {
      origin, rx, ry, pts, specks,
      hasCore, coreGrade, coreOffsetX, coreOffsetY, coreHalfW,
      // Subtle crust crack lines
      crackSeed: Math.random() * 10,
    };

    phase = 'aim';
    phaseT = 0;
    sawNormX = -0.68;
    sawDir = 1;
    sawSpeed = isFeed ? 1.15 : Math.min(2.35, 1.35 + (roundNum - 1) * 0.09);
    cutProgress = 0;
    splitProgress = 0;
    revealOutcome = null;
    displayVal = 0;
    edgeFlipTriggered = false;
    sparks.length = 0;
  }

  function evaluateCut() {
    const dist = Math.abs(cutNormX - stone.coreOffsetX);
    let gradeKey = 'dud';
    let coverage = 0;

    if (stone.hasCore) {
      if (dist <= stone.coreHalfW * 0.68) {
        gradeKey = stone.coreGrade;
        coverage = 0.72 + (1 - dist / Math.max(0.01, stone.coreHalfW * 0.68)) * 0.28;
      } else if (dist <= stone.coreHalfW * 1.18) {
        gradeKey = 'edgeFlip';
        coverage = 0.36 + Math.random() * 0.20;
      }
    } else if (Math.random() < 0.14) {
      // Rare lucky surprise sliver even in a dud boulder!
      gradeKey = 'edgeFlip';
      coverage = 0.30;
    }

    const g = JADE_GRADES[gradeKey];
    const tVal = Math.max(0, Math.min(1, coverage || Math.random()));
    const valuation = Math.round(g.minVal + (g.maxVal - g.minVal) * (0.25 + 0.75 * tVal));
    const profit = valuation - stone.origin.cost;

    if (!isFeed) {
      netWorth += profit;
      if (valuation > bestVal) bestVal = valuation;
      if (gradeKey !== 'dud') winStreak++;
      else winStreak = 0;
    }

    revealOutcome = {
      gradeKey,
      grade: g,
      valuation,
      profit,
      coverage,
      isEdgeFlip: gradeKey === 'edgeFlip',
    };
  }

  function triggerTap(cx, cy) {
    audio.unlock();
    if (phase === 'aim') {
      cutNormX = sawNormX;
      phase = 'cutting';
      phaseT = 0;
      cutProgress = 0;
      evaluateCut();
      audio.play('saw_cut', 0.78, 1.0);
      juice.punch(3.5, 0, 1, 0);
      return true;
    }
    if (phase === 'reveal' && phaseT >= 0.45) {
      audio.play('base:click', 0.55, 1.12);
      makeStone();
      return true;
    }
    return false;
  }

  function update(dt, layout) {
    t += dt;
    juice.update(dt);

    // Update sparks
    for (let i = sparks.length - 1; i >= 0; i--) {
      const sp = sparks[i];
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vy += 380 * dt;
      sp.life -= dt;
      if (sp.life <= 0) sparks.splice(i, 1);
    }

    // Flashlight sweeps gently across the rock during aim
    torchNormX = Math.sin(t * 1.15) * 0.72;

    if (phase === 'aim') {
      sawNormX += sawDir * sawSpeed * dt;
      if (sawNormX >= 0.72) { sawNormX = 0.72; sawDir = -1; }
      else if (sawNormX <= -0.72) { sawNormX = -0.72; sawDir = 1; }
    } else if (phase === 'cutting') {
      phaseT += dt;
      cutProgress = Math.min(1, phaseT / 0.88);
      if (layout) {
        const sx = layout.stoneCx + cutNormX * stone.rx;
        const sy = layout.stoneCy - stone.ry + cutProgress * (stone.ry * 2);
        emitSawSparks(sx, sy, 3);
      }
      if (phaseT >= 0.90) {
        phase = 'splitting';
        phaseT = 0;
        audio.play('stone_crack', 0.85, 1.0);
        juice.punch(7.5, 0, 1, 0.015);
      }
    } else if (phase === 'splitting') {
      phaseT += dt;
      const p = Math.min(1, phaseT / 0.48);
      // Smooth ease-out cubic
      splitProgress = 1 - Math.pow(1 - p, 3);
      if (phaseT >= 0.50) {
        phase = 'reveal';
        phaseT = 0;
        const gk = revealOutcome.gradeKey;
        if (gk === 'imperial' || gk === 'ice' || gk === 'lavender') {
          audio.play('jade_jackpot', 0.88, gk === 'imperial' ? 1.05 : 0.96);
          if (layout) {
            juice.burst(layout.stoneCx, layout.stoneCy, 32, ['#34D399', '#FEF08A', '#6EE7B7', '#FFFFFF'], 240, 5.5);
            juice.ring(layout.stoneCx, layout.stoneCy, 12, 145, revealOutcome.grade.border, 4.5);
          }
        } else if (gk === 'edgeFlip') {
          audio.play('slowmo_whoosh', 0.75, 1.0);
        } else {
          audio.play('ouch_bonk', 0.78, 0.95);
          juice.punch(6, 1, 0, 0);
        }
      }
    } else if (phase === 'reveal') {
      phaseT += dt;
      if (revealOutcome.isEdgeFlip && !edgeFlipTriggered && phaseT >= 0.48) {
        edgeFlipTriggered = true;
        audio.play('jade_jackpot', 0.82, 1.12);
        if (layout) {
          juice.burst(layout.stoneCx, layout.stoneCy, 24, ['#FACC15', '#4ADE80', '#FFFFFF'], 210, 4.8);
          juice.ring(layout.stoneCx, layout.stoneCy, 10, 130, '#FACC15', 4);
        }
      }
      const targetVal = revealOutcome.valuation;
      const ramp = Math.min(1, phaseT / 0.65);
      displayVal = Math.round(targetVal * (1 - Math.pow(1 - ramp, 3)));
    }
  }

  function traceStonePoly(ctx, cx, cy, rx, ry, pts) {
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const px = cx + pts[i].ux * rx;
      const py = cy + pts[i].uy * ry;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  function drawBoulderHalf(ctx, cx, cy, side, splitOffset, cutWorldX) {
    ctx.save();
    ctx.translate(side * splitOffset, splitOffset * 0.14);
    ctx.rotate(side * splitProgress * 0.18);

    // Clip to left or right of the cut line
    ctx.beginPath();
    if (side < 0) ctx.rect(cx - stone.rx * 2, cy - stone.ry * 2, (cutWorldX - (cx - stone.rx * 2)), stone.ry * 4);
    else ctx.rect(cutWorldX, cy - stone.ry * 2, stone.rx * 3, stone.ry * 4);
    ctx.clip();

    // Outer rocky crust shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    traceStonePoly(ctx, cx + 4, cy + 12, stone.rx, stone.ry, stone.pts);
    ctx.fill();

    // Main weathered crust gradient
    const g = ctx.createRadialGradient(cx - stone.rx * 0.25, cy - stone.ry * 0.28, 12, cx, cy, stone.rx * 1.15);
    g.addColorStop(0, stone.origin.crustHi);
    g.addColorStop(0.55, stone.origin.crust);
    g.addColorStop(1, stone.origin.crustDark);
    ctx.fillStyle = g;
    traceStonePoly(ctx, cx, cy, stone.rx, stone.ry, stone.pts);
    ctx.fill();
    ctx.strokeStyle = 'rgba(20, 15, 12, 0.72)';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Mineral specks on crust
    for (let i = 0; i < stone.specks.length; i++) {
      const sp = stone.specks[i];
      ctx.fillStyle = sp.dark ? 'rgba(24, 18, 14, 0.34)' : 'rgba(220, 210, 195, 0.18)';
      ctx.beginPath();
      ctx.arc(cx + sp.ux * stone.rx, cy + sp.uy * stone.ry, sp.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle real clue during AIM: when flashlight beam sweeps over hidden jade core, emerald 松花 glows subtly!
    if (phase === 'aim' || phase === 'cutting') {
      const coreX = cx + stone.coreOffsetX * stone.rx;
      const coreY = cy + stone.coreOffsetY * stone.ry;
      const torchX = cx + torchNormX * stone.rx;
      const distTorch = Math.abs(torchX - coreX);

      // Flashlight beam spotlight on stone surface
      const tGrad = ctx.createRadialGradient(torchX, cy - 4, 4, torchX, cy - 4, 54);
      tGrad.addColorStop(0, 'rgba(254, 243, 199, 0.30)');
      tGrad.addColorStop(0.6, 'rgba(251, 191, 36, 0.10)');
      tGrad.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.fillStyle = tGrad;
      ctx.beginPath();
      ctx.arc(torchX, cy - 4, 54, 0, Math.PI * 2);
      ctx.fill();

      // Genuine subtle green transillumination clue where flashlight illuminates the hidden jade!
      if (stone.hasCore && distTorch < 64) {
        const clueAlpha = (1 - distTorch / 64) * 0.42;
        const jCol = stone.coreGrade === 'lavender'
          ? `rgba(192, 132, 252, ${clueAlpha.toFixed(3)})`
          : `rgba(52, 211, 153, ${clueAlpha.toFixed(3)})`;
        ctx.fillStyle = jCol;
        ctx.beginPath();
        ctx.ellipse(coreX, coreY, stone.coreHalfW * stone.rx * 0.72, stone.ry * 0.36, 0.12, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawCutFace(ctx, cx, cy, side, splitOffset, cutWorldX) {
    if (splitProgress <= 0.04 || !revealOutcome) return;
    const g = revealOutcome.grade;
    const faceW = Math.max(8, splitProgress * 44);
    const faceH = stone.ry * 0.78;
    const fx = cutWorldX + side * (splitOffset - faceW * 0.25);
    const fy = cy + splitOffset * 0.14;

    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(side * splitProgress * 0.14);

    // Outer white limestone rind of the sliced cross-section
    ctx.fillStyle = '#57534E';
    ctx.beginPath();
    ctx.ellipse(0, 0, faceW + 4, faceH + 4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Inner cross-section core!
    const showEdgeGreen = revealOutcome.isEdgeFlip && phase === 'reveal' && phaseT >= 0.42;
    const isJade = revealOutcome.gradeKey !== 'dud' && (!revealOutcome.isEdgeFlip || showEdgeGreen);

    if (isJade && !revealOutcome.isEdgeFlip) {
      // Dazzling full-surface translucent jade crystal!
      const jg = ctx.createRadialGradient(-faceW * 0.18, -faceH * 0.2, 4, 0, 0, faceH);
      jg.addColorStop(0, g.coreHi);
      jg.addColorStop(0.55, g.coreMid);
      jg.addColorStop(1, g.coreFill);
      ctx.fillStyle = jg;
      ctx.beginPath();
      ctx.ellipse(0, 0, faceW, faceH, 0, 0, Math.PI * 2);
      ctx.fill();

      // Specular crystal gleam shimmer
      ctx.fillStyle = 'rgba(255, 255, 255, 0.38)';
      ctx.beginPath();
      ctx.ellipse(-faceW * 0.22, -faceH * 0.25, faceW * 0.32, faceH * 0.42, -0.2, 0, Math.PI * 2);
      ctx.fill();

      // Pulsing emerald fluorescence ring
      ctx.strokeStyle = g.border;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(0, 0, faceW, faceH, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      // Chalky gray rock cross-section
      ctx.fillStyle = '#94A3B8';
      ctx.beginPath();
      ctx.ellipse(0, 0, faceW, faceH, 0, 0, Math.PI * 2);
      ctx.fill();
      // Fracture cracks
      ctx.strokeStyle = 'rgba(30, 41, 59, 0.55)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-faceW * 0.5, -faceH * 0.45);
      ctx.lineTo(faceW * 0.1, -faceH * 0.05);
      ctx.lineTo(-faceW * 0.3, faceH * 0.48);
      ctx.moveTo(faceW * 0.1, -faceH * 0.05);
      ctx.lineTo(faceW * 0.65, faceH * 0.22);
      ctx.stroke();

      // Edge-flip twist: glowing emerald vein bursts on the upper-side corner!
      if (showEdgeGreen) {
        ctx.fillStyle = '#22C55E';
        ctx.beginPath();
        ctx.ellipse(side * faceW * 0.28, -faceH * 0.30, faceW * 0.52, faceH * 0.36, 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#BBF7D0';
        ctx.beginPath();
        ctx.ellipse(side * faceW * 0.28, -faceH * 0.32, faceW * 0.22, faceH * 0.18, 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function draw(ctx, w, h, safe, opts = {}) {
    const cx = w * 0.5;
    const stoneCx = cx;
    const stoneCy = opts.stoneCy ?? (safe.top + (safe.bottom - safe.top) * 0.48);
    const layout = { stoneCx, stoneCy };

    drawCachedBg(ctx, w, h, '#241914', '#140E0B', '#1C1410');

    // Warm gallery overhead cone light
    const spot = ctx.createRadialGradient(cx, safe.top + 30, 20, cx, stoneCy, Math.max(w, h) * 0.62);
    spot.addColorStop(0, 'rgba(251, 191, 36, 0.16)');
    spot.addColorStop(0.55, 'rgba(180, 83, 9, 0.05)');
    spot.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = spot;
    ctx.fillRect(0, 0, w, h);

    // Rich wooden jade-cutting workbench surface
    const benchY = stoneCy + 42;
    ctx.fillStyle = '#2D1E17';
    ctx.fillRect(0, benchY, w, h - benchY);
    ctx.fillStyle = '#4A3124';
    ctx.fillRect(0, benchY, w, 5);
    // Steel cutting-bench drainage tray under the boulder
    const trayW = Math.min(w - 36, 300);
    ctx.fillStyle = '#1E293B';
    roundRectPath(ctx, cx - trayW * 0.5, stoneCy + 54, trayW, 44, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.save();
    juice.applyShake(ctx, w, h);

    // Emerald glow halo behind opened Imperial/Ice jade!
    if (phase === 'reveal' && revealOutcome && revealOutcome.gradeKey !== 'dud') {
      const showGlow = !revealOutcome.isEdgeFlip || phaseT >= 0.42;
      if (showGlow) {
        const pulse = 0.85 + Math.sin(t * 6) * 0.15;
        const halo = ctx.createRadialGradient(stoneCx, stoneCy, 16, stoneCx, stoneCy, 175 * pulse);
        halo.addColorStop(0, revealOutcome.grade.glow);
        halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(stoneCx, stoneCy, 175 * pulse, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const activeNorm = phase === 'aim' ? sawNormX : cutNormX;
    const cutWorldX = stoneCx + activeNorm * stone.rx;
    const splitOffset = splitProgress * 56;

    // Draw boulder halves + sliced inner cross-sections
    if (phase === 'aim' || phase === 'cutting') {
      drawBoulderHalf(ctx, stoneCx, stoneCy, -1, 0, cutWorldX);
      drawBoulderHalf(ctx, stoneCx, stoneCy, 1, 0, cutWorldX);
    } else {
      drawBoulderHalf(ctx, stoneCx, stoneCy, -1, splitOffset, cutWorldX);
      drawBoulderHalf(ctx, stoneCx, stoneCy, 1, splitOffset, cutWorldX);
      drawCutFace(ctx, stoneCx, stoneCy, -1, splitOffset, cutWorldX);
      drawCutFace(ctx, stoneCx, stoneCy, 1, splitOffset, cutWorldX);
    }

    // Laser guide line & spinning diamond saw blade!
    if (phase === 'aim' || phase === 'cutting') {
      // Glowing laser cut line
      ctx.save();
      ctx.strokeStyle = phase === 'cutting' ? '#FEF08A' : 'rgba(248, 113, 113, 0.88)';
      ctx.lineWidth = phase === 'cutting' ? 3.2 : 2.0;
      ctx.setLineDash(phase === 'cutting' ? [] : [7, 5]);
      ctx.beginPath();
      ctx.moveTo(cutWorldX, stoneCy - stone.ry - 34);
      ctx.lineTo(cutWorldX, stoneCy + stone.ry + 16);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Spinning diamond circular saw blade
      const bladeY = phase === 'aim'
        ? (stoneCy - stone.ry - 26)
        : (stoneCy - stone.ry - 10 + cutProgress * (stone.ry * 2 + 12));
      ctx.save();
      ctx.translate(cutWorldX, bladeY);
      ctx.rotate(t * (phase === 'cutting' ? 38 : 16));
      ctx.fillStyle = '#CBD5E1';
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#F8FAFC';
      ctx.lineWidth = 2.6;
      ctx.setLineDash([5, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Red saw hood above blade
      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.arc(cutWorldX, bladeY, 24, Math.PI, Math.PI * 2);
      ctx.fill();
    }

    // Sparks & water mist
    for (let i = 0; i < sparks.length; i++) {
      const sp = sparks[i];
      ctx.globalAlpha = Math.max(0, Math.min(1, sp.life / sp.maxLife));
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    juice.draw(ctx);
    ctx.restore();

    // Stone tag pill right under bench tray during aim/cut
    if (phase === 'aim' || phase === 'cutting') {
      drawBadge(ctx, cx, stoneCy + stone.ry + 28, `🪨 ${stone.origin.name} · 成本 ${formatYuan(stone.origin.cost)}`, {
        bg: 'rgba(28, 25, 23, 0.90)',
        color: '#FDE68A',
        border: 'rgba(245, 158, 11, 0.55)',
        fontSize: 12,
        h: 26,
        padX: 12,
      });
      if (phase === 'aim') {
        const pulse = 0.72 + Math.sin(t * 6) * 0.28;
        fillFittedText(ctx, '🔦 看准强光透绿处 · 点一下直接落刀！', cx, stoneCy + stone.ry + 62, w - 32, 13.5, {
          weight: 900,
          color: `rgba(167, 243, 208, ${pulse.toFixed(2)})`,
          strokeColor: '#064E3B',
          strokeWidth: 3,
        });
      }
    }

    // Dramatic Reveal Valuation Banner
    if (phase === 'reveal' && revealOutcome) {
      const g = revealOutcome.grade;
      const cardW = Math.min(w - 32, 336);
      const cardY = stoneCy + stone.ry + 12;
      ctx.fillStyle = g.badgeBg;
      roundRectPath(ctx, cx - cardW * 0.5, cardY, cardW, 108, 16);
      ctx.fill();
      ctx.strokeStyle = g.border;
      ctx.lineWidth = 2.4;
      ctx.stroke();

      fillFittedText(ctx, `【${g.stamp}】${g.label}`, cx, cardY + 24, cardW - 22, 15.5, {
        weight: 900,
        color: g.textCol,
      });
      fillFittedText(ctx, `估值 ${formatYuan(displayVal)}`, cx, cardY + 60, cardW - 22, 30, {
        weight: 900,
        color: revealOutcome.gradeKey === 'dud' ? '#FCA5A5' : '#FEF08A',
        strokeColor: '#0F172A',
        strokeWidth: 4,
      });
      fillFittedText(ctx, g.sub, cx, cardY + 90, cardW - 22, 12.2, {
        weight: 800,
        color: '#F8FAFC',
      });
    }

    return layout;
  }

  makeStone();

  return {
    audio,
    getState: () => ({ phase, phaseT, roundNum, netWorth, bestVal, winStreak, revealOutcome }),
    triggerTap,
    update,
    draw,
    reset: () => {
      roundNum = 0;
      netWorth = 100000;
      bestVal = 0;
      winStreak = 0;
      makeStone();
    },
    nextStone: makeStone,
  };
}
