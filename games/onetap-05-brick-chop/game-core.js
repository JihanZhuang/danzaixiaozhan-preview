/**
 * Shared Xianxia ink-wash mountain-cleaving engine for 《一刀劈山：看你能劈开几座》.
 * Strictly 1-tap sword-qi slash: hits MAX -> B&W manga impact frame (`斩！！`) + golden blade beam
 * cleaving up to 12 majestic receding mountain ranges clean in two from foreground to horizon!
 */
import {
  drawCachedBg, roundRectPath, fillFittedText, drawBadge, createJuice,
} from '../../shared/canvas-ui.js';
import { createOneTapAudio } from '../../shared/onetap-audio.js';

const REALMS = [
  { name: '🏔️ 苍茫十二仙山', count: 12, sky1: '#E0F2FE', sky2: '#FEF3C7', sky3: '#FDE68A', sun: 'rgba(245, 158, 11, 0.35)' },
  { name: '🌋 炎域十二魔峰', count: 12, sky1: '#450A0A', sky2: '#9A3412', sky3: '#FDBA74', sun: 'rgba(251, 146, 60, 0.45)' },
  { name: '❄️ 昆仑十二雪岳', count: 12, sky1: '#0F172A', sky2: '#1E3A8A', sky3: '#BAE6FD', sun: 'rgba(186, 230, 253, 0.40)' },
];

const PEAK_TITLES = [
  '青云丘', '断魂崖', '翠微岭', '虎啸峰', '玄铁山', '苍龙脊',
  '落霞岳', '千仞壁', '九华顶', '紫霄峰', '天柱山', '昆仑神峰',
];

export function createBrickChopCore({ isFeed = false } = {}) {
  const audio = createOneTapAudio([
    'karate_boom', 'stone_crack', 'ouch_bonk', 'jade_jackpot', 'slowmo_whoosh', 'base:click',
  ]);
  const juice = createJuice();

  let t = 0;
  let roundNum = 0;
  let realm = REALMS[0];
  let phase = 'aim'; // 'aim' | 'impact' | 'cleaving' | 'result'
  let phaseT = 0;

  let power = 0.2;
  let powerDir = 1;
  let powerSpeed = 2.05;
  let sweetTop = 0.96;
  let sweetBot = 0.86;
  let lockedPower = 0;
  let targetCleaves = 0;
  let cleavedCount = 0;
  let beamDepth = 0; // 0..12 depth progress along horizon!
  let isCrit = false;
  let isSnapped = false;
  let impactFlash = 0;

  let bestMountains = 0;
  let heavenClears = 0;
  let outcome = null;

  const peaks = []; // index 0 = closest foreground peak, index 11 = farthest horizon peak
  const boulders = [];

  function buildPeaks() {
    peaks.length = 0;
    const total = realm.count;
    for (let i = 0; i < total; i++) {
      // Depth d: 0 = closest (bottom), 1 = farthest (horizon)
      const d = i / (total - 1);
      peaks.push({
        idx: i,
        d,
        name: PEAK_TITLES[i % PEAK_TITLES.length],
        cleaved: false,
        split: 0,
        glow: 0,
        wobble: Math.sin(i * 2.3) * 10,
      });
    }
  }

  function startRound() {
    roundNum++;
    realm = REALMS[(roundNum - 1) % REALMS.length];
    phase = 'aim';
    phaseT = 0;
    power = 0.14;
    powerDir = 1;
    powerSpeed = isFeed ? 1.80 : Math.min(3.25, 2.00 + (roundNum - 1) * 0.14);
    sweetTop = 0.96;
    sweetBot = isFeed ? 0.82 : Math.max(0.84, 0.89 - (roundNum - 1) * 0.008);
    lockedPower = 0;
    targetCleaves = 0;
    cleavedCount = 0;
    beamDepth = 0;
    isCrit = false;
    isSnapped = false;
    impactFlash = 0;
    outcome = null;
    boulders.length = 0;
    buildPeaks();
  }

  function emitBoulders(x, y, scale = 1, count = 6) {
    for (let i = 0; i < count; i++) {
      if (boulders.length >= 46) break;
      const side = i % 2 === 0 ? -1 : 1;
      boulders.push({
        x: x + side * (6 + Math.random() * 14) * scale,
        y: y + (Math.random() - 0.5) * 14,
        vx: side * (80 + Math.random() * 165) * scale,
        vy: (-70 - Math.random() * 110) * scale,
        r: (3.2 + Math.random() * 4.5) * Math.max(0.45, scale),
        col: i % 3 === 0 ? '#FEF08A' : (realm.sky1 === '#450A0A' ? '#78350F' : '#334155'),
        life: 0.65 + Math.random() * 0.35,
      });
    }
  }

  function evaluateSlash() {
    lockedPower = power;
    if (lockedPower >= sweetBot && lockedPower <= sweetTop + 0.04) {
      isCrit = true;
      targetCleaves = realm.count;
    } else if (lockedPower < 0.22) {
      isSnapped = true;
      targetCleaves = 0;
    } else {
      const center = (sweetBot + sweetTop) * 0.5;
      const dist = Math.abs(lockedPower - center);
      const ratio = Math.max(0.12, Math.min(0.92, 1 - dist * 1.48));
      targetCleaves = Math.max(1, Math.min(realm.count - 1, Math.round(realm.count * ratio)));
    }

    if (!isFeed) {
      if (targetCleaves > bestMountains) bestMountains = targetCleaves;
      if (targetCleaves === realm.count) heavenClears++;
    }

    if (isCrit) {
      outcome = {
        kind: 'crit',
        headline: '⚡ 一刀开天 · 剑气贯破云海！',
        bigValue: `连劈 ${realm.count} 座神山！`,
        sub: '十二重山岳尽数一分为二！天地失色！',
        bg: 'rgba(15, 23, 42, 0.96)',
        border: '#FACC15',
        valCol: '#FEF08A',
      };
    } else if (isSnapped) {
      outcome = {
        kind: 'fail',
        headline: '🤣 剑气太弱 · 刀刃当场崩卷！',
        bigValue: '劈开 0 座山',
        sub: '“咣当！”山神连眼皮都没睁开，刀先断成两截！',
        bg: 'rgba(153, 27, 27, 0.95)',
        border: '#F87171',
        valCol: '#FECACA',
      };
    } else if (targetCleaves >= realm.count - 2) {
      outcome = {
        kind: 'close',
        headline: `🔥 绝世刀客！就差 ${realm.count - targetCleaves} 座劈穿昆仑！`,
        bigValue: `劈开 ${targetCleaves} / ${realm.count} 座山`,
        sub: `斩断至【${PEAK_TITLES[targetCleaves - 1]}】！差一丝入白金暴击线！`,
        bg: 'rgba(180, 83, 9, 0.95)',
        border: '#FBBF24',
        valCol: '#FEF08A',
      };
    } else {
      outcome = {
        kind: 'partial',
        headline: '⚔️ 刀气凌厉 · 斩山破雾',
        bigValue: `劈开 ${targetCleaves} / ${realm.count} 座山`,
        sub: `止步于【${PEAK_TITLES[Math.min(realm.count - 1, targetCleaves)]}】，蓄到顶线一刀全穿！`,
        bg: 'rgba(12, 74, 110, 0.94)',
        border: '#38BDF8',
        valCol: '#BAE6FD',
      };
    }
  }

  function triggerTap() {
    audio.unlock();
    if (phase === 'aim') {
      evaluateSlash();
      phase = 'impact';
      phaseT = 0;
      impactFlash = isCrit ? 1.0 : 0.35;
      if (isSnapped) {
        audio.play('ouch_bonk', 0.88, 0.95);
        juice.punch(6, 1, 0, 0);
      } else {
        audio.play('karate_boom', isCrit ? 0.95 : 0.72, isCrit ? 0.96 : 1.12);
        juice.punch(isCrit ? 12 : 7, 0, 1, isCrit ? 0.035 : 0.01);
      }
      return true;
    }
    if (phase === 'result' && phaseT >= 0.42) {
      audio.play('base:click', 0.55, 1.12);
      startRound();
      return true;
    }
    return false;
  }

  function update(dt, layout) {
    t += dt;
    juice.update(dt);

    for (let i = boulders.length - 1; i >= 0; i--) {
      const b = boulders[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.vy += 420 * dt;
      b.life -= dt;
      if (b.life <= 0) boulders.splice(i, 1);
    }

    if (phase === 'aim') {
      const speedBoost = 0.72 + power * 0.72;
      power += powerDir * powerSpeed * speedBoost * dt;
      if (power >= 1.0) { power = 1.0; powerDir = -1; }
      else if (power <= 0.04) { power = 0.04; powerDir = 1; }
    } else if (phase === 'impact') {
      phaseT += dt;
      const holdDur = isCrit ? 0.19 : 0.08;
      if (phaseT >= holdDur) {
        impactFlash = 0;
        if (targetCleaves === 0) {
          phase = 'result';
          phaseT = 0;
        } else {
          phase = 'cleaving';
          phaseT = 0;
        }
      }
    } else if (phase === 'cleaving') {
      phaseT += dt;
      const dur = Math.max(0.38, targetCleaves * 0.085);
      const frac = Math.min(1, phaseT / dur);
      beamDepth = frac * targetCleaves;
      const want = Math.min(targetCleaves, Math.ceil(beamDepth));
      while (cleavedCount < want) {
        const pk = peaks[cleavedCount];
        pk.cleaved = true;
        pk.glow = 1.0;
        if (layout) {
          const py = layout.baseY - pk.d * layout.rangeH;
          emitBoulders(layout.cx, py - 24, 1 - pk.d * 0.5, isCrit ? 5 : 3);
        }
        audio.play('stone_crack', 0.60, 0.85 + cleavedCount * 0.06);
        cleavedCount++;
      }
      for (let i = 0; i < cleavedCount; i++) {
        const maxGap = (46 - peaks[i].d * 20) * (isCrit ? 1.25 : 1.0);
        peaks[i].split = Math.min(maxGap, peaks[i].split + 150 * dt);
        peaks[i].glow = Math.max(0, peaks[i].glow - dt * 1.4);
      }
      if (phaseT >= dur + 0.42) {
        phase = 'result';
        phaseT = 0;
        if (isCrit) {
          audio.play('jade_jackpot', 0.90, 1.05);
          if (layout) juice.burst(layout.cx, layout.horizonY + 24, 34, ['#FACC15', '#38BDF8', '#FFFFFF', '#FB923C'], 260, 5.5);
        }
      }
    } else if (phase === 'result') {
      phaseT += dt;
      for (let i = 0; i < cleavedCount; i++) {
        const maxGap = (52 - peaks[i].d * 22) * (isCrit ? 1.25 : 1.0);
        peaks[i].split = Math.min(maxGap, peaks[i].split + 55 * dt);
      }
    }
  }

  function drawMountainPeak(ctx, pk, cx, baseY, rangeH, w) {
    // Receding Guofeng ink-wash mountain ranges: d=0 (foreground dark teal/ink) -> d=1 (misty distant peak)
    const d = pk.d;
    const py = baseY - d * rangeH;
    // Slight non-linear height + organic shoulder crags so ranges read unmistakably as 12 mountain ranges, not a tree!
    const peakH = (58 + (1 - d) * 34) + Math.sin(pk.idx * 2.1) * 7;
    const shoulderW = w * (0.62 - d * 0.14);
    const split = pk.split;

    // Atmospheric ink-wash color interpolation by depth
    let colTop;
    let colBot;
    let colRim;
    let mistCol;
    if (realm.sky1 === '#450A0A') {
      const r1 = Math.round(62 + d * 118);
      const g1 = Math.round(22 + d * 48);
      const b1 = Math.round(20 + d * 36);
      colTop = `rgb(${r1}, ${g1}, ${b1})`;
      colBot = `rgb(${Math.min(255, r1 + 26)}, ${Math.min(255, g1 + 20)}, ${Math.min(255, b1 + 16)})`;
      colRim = '#FDBA74';
      mistCol = 'rgba(254, 215, 170, 0.28)';
    } else if (realm.sky1 === '#0F172A') {
      const r1 = Math.round(28 + d * 124);
      const g1 = Math.round(58 + d * 124);
      const b1 = Math.round(112 + d * 118);
      colTop = `rgb(${r1}, ${g1}, ${b1})`;
      colBot = `rgb(${Math.min(255, r1 + 36)}, ${Math.min(255, g1 + 38)}, ${Math.min(255, b1 + 34)})`;
      colRim = '#F0F9FF';
      mistCol = 'rgba(224, 242, 254, 0.34)';
    } else {
      const r1 = Math.round(18 + d * 116);
      const g1 = Math.round(66 + d * 122);
      const b1 = Math.round(82 + d * 112);
      colTop = `rgb(${r1}, ${g1}, ${b1})`;
      colBot = `rgb(${Math.min(255, r1 + 34)}, ${Math.min(255, g1 + 42)}, ${Math.min(255, b1 + 38)})`;
      colRim = '#D1FAE5';
      mistCol = 'rgba(254, 249, 195, 0.32)';
    }

    // Deterministic per-range craggy ridge offsets for natural mountain silhouettes
    const s1 = Math.sin(pk.idx * 1.7 + 0.5);
    const s2 = Math.cos(pk.idx * 2.3 + 1.1);

    const drawHalf = (side) => {
      ctx.save();
      ctx.translate(cx + side * split, py + split * 0.12);
      ctx.rotate(side * (split / 260));
      ctx.translate(-cx, -py);

      const mg = ctx.createLinearGradient(cx, py - peakH, cx, py + 28);
      mg.addColorStop(0, colTop);
      mg.addColorStop(1, colBot);
      ctx.fillStyle = mg;

      // Multi-ridge craggy mountain half extending across the full screen width
      const x1 = cx + side * (shoulderW * 0.24);
      const y1 = py - peakH * (0.64 + s1 * 0.08);
      const x2 = cx + side * (shoulderW * 0.44);
      const y2 = py - peakH * (0.76 + (side > 0 ? s2 : -s2) * 0.12); // Secondary side peak!
      const x3 = cx + side * (shoulderW * 0.72);
      const y3 = py - peakH * (0.36 - s1 * 0.06);
      const x4 = cx + side * Math.max(w * 0.65, shoulderW * 1.12);
      const y4 = py - peakH * 0.18;

      const seamX = split <= 0.1 ? (cx - side * 0.8) : cx;
      ctx.beginPath();
      ctx.moveTo(seamX, py - peakH);
      ctx.lineTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.lineTo(x3, y3);
      ctx.lineTo(x4, y4);
      ctx.lineTo(x4, py + 32);
      ctx.lineTo(seamX, py + 32);
      ctx.closePath();
      ctx.fill();

      // Sunlit ink-wash ridge contour along upper mountain crest
      ctx.strokeStyle = colRim;
      ctx.globalAlpha = 0.48 - d * 0.18;
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(cx, py - peakH);
      ctx.lineTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.lineTo(x3, y3);
      ctx.stroke();
      ctx.globalAlpha = 1;

      // Glowing golden-white freshly cleaved inner canyon cliff!
      if (pk.cleaved && split > 1) {
        ctx.strokeStyle = pk.glow > 0.15 ? '#FEF08A' : 'rgba(254, 240, 138, 0.85)';
        ctx.lineWidth = pk.glow > 0.15 ? 4.5 : 2.6;
        ctx.beginPath();
        ctx.moveTo(cx, py - peakH);
        ctx.lineTo(cx, py + 30);
        ctx.stroke();
      }
      ctx.restore();
    };

    drawHalf(-1);
    drawHalf(1);

    // Soft sea-of-clouds mist veil between mountain ranges so every range separates cleanly!
    const mistG = ctx.createLinearGradient(0, py - 10, 0, py + 24);
    mistG.addColorStop(0, 'rgba(255,255,255,0)');
    mistG.addColorStop(0.55, mistCol);
    mistG.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = mistG;
    ctx.fillRect(0, py - 10, w, 34);
  }

  function drawHeroBlade(ctx, cx, y) {
    ctx.save();
    ctx.translate(cx, y);

    if (isSnapped && phase === 'result') {
      // Hilarious snapped sword blade + orbiting dizzy stars!
      ctx.fillStyle = '#94A3B8';
      ctx.beginPath();
      ctx.moveTo(-6, -24); ctx.lineTo(6, -16); ctx.lineTo(4, 18); ctx.lineTo(-4, 18);
      ctx.closePath();
      ctx.fill();
      // Broken tip tumbling aside
      ctx.save();
      ctx.translate(34, -22);
      ctx.rotate(1.1);
      ctx.fillStyle = '#CBD5E1';
      ctx.beginPath();
      ctx.moveTo(0, -28); ctx.lineTo(7, 8); ctx.lineTo(-7, 8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      // Hilt
      ctx.fillStyle = '#F59E0B';
      roundRectPath(ctx, -18, 16, 36, 7, 3);
      ctx.fill();
      ctx.fillStyle = '#7F1D1D';
      roundRectPath(ctx, -5, 23, 10, 26, 4);
      ctx.fill();
      for (let s = 0; s < 3; s++) {
        const a = t * 5 + s * 2.09;
        fillFittedText(ctx, '★', Math.cos(a) * 38, -28 + Math.sin(a) * 10, 20, 15, {
          weight: 900,
          color: '#FACC15',
          strokeColor: '#991B1B',
          strokeWidth: 2.5,
        });
      }
      ctx.restore();
      return;
    }

    // Poised glowing Xianxia Divine Saber vibrating with charged sword-qi!
    const vib = phase === 'aim' ? Math.sin(t * 36) * (0.8 + power * 2.6) : 0;
    const tilt = phase === 'cleaving' ? -0.45 : (phase === 'aim' ? -0.12 : 0);
    ctx.translate(vib, 0);
    ctx.rotate(tilt);

    if (phase === 'aim' && power >= sweetBot) {
      ctx.fillStyle = 'rgba(250, 204, 21, 0.36)';
      ctx.beginPath();
      ctx.ellipse(0, -18, 28, 62, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Gleaming curved saber blade pointing straight up toward the 12 mountain peaks!
    const bg = ctx.createLinearGradient(-8, -74, 8, 16);
    bg.addColorStop(0, '#FFFFFF');
    bg.addColorStop(0.5, '#E0F2FE');
    bg.addColorStop(1, '#94A3B8');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(0, -76);
    ctx.quadraticCurveTo(11, -34, 7, 16);
    ctx.lineTo(-7, 16);
    ctx.quadraticCurveTo(-5, -34, 0, -76);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = power >= sweetBot ? '#FACC15' : '#334155';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Golden dragon crossguard & crimson wrapped hilt
    ctx.fillStyle = '#F59E0B';
    roundRectPath(ctx, -20, 14, 40, 8, 4);
    ctx.fill();
    ctx.fillStyle = '#B91C1C';
    roundRectPath(ctx, -5, 22, 10, 28, 4);
    ctx.fill();
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(0, 52, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function draw(ctx, w, h, safe, opts = {}) {
    const cx = w * 0.5 - 16;
    const baseY = opts.baseY ?? (safe.bottom - 148);
    const horizonY = safe.top + 178;
    const rangeH = Math.max(150, baseY - horizonY);
    const layout = { cx, baseY, horizonY, rangeH };

    // DRAMATIC B&W MANGA INK IMPACT FRAME (`斩！！`) ON MAX CRIT!
    if (impactFlash > 0.5) {
      ctx.fillStyle = '#090D16';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#FFFFFF';
      for (let i = 0; i < 30; i++) {
        const a = (i / 30) * Math.PI * 2;
        ctx.lineWidth = i % 3 === 0 ? 5.5 : 2.2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * 34, baseY - 90 + Math.sin(a) * 34);
        ctx.lineTo(cx + Math.cos(a) * 520, baseY - 90 + Math.sin(a) * 520);
        ctx.stroke();
      }
      // Blinding vertical golden slash beam cleaving heaven and earth!
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(cx - 10, 0, 20, h);
      fillFittedText(ctx, '斩！！', cx, baseY - 120, 230, 82, {
        weight: 900,
        color: '#FEF08A',
        strokeColor: '#000000',
        strokeWidth: 9,
      });
      return layout;
    }

    // Majestic Xianxia Sky + Rising Sun/Moon Disc!
    drawCachedBg(ctx, w, h, realm.sky1, realm.sky3, realm.sky2);
    ctx.fillStyle = realm.sun;
    ctx.beginPath();
    ctx.arc(cx, horizonY - 26, 76, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    juice.applyShake(ctx, w, h);

    // Draw all 12 mountain peaks BACK-TO-FRONT (index 11 horizon -> index 0 foreground)!
    for (let i = peaks.length - 1; i >= 0; i--) {
      drawMountainPeak(ctx, peaks[i], cx, baseY, rangeH, w);
    }

    // Glowing Golden Sword-Qi Beam tearing straight through the mountain chain during cleave!
    if (phase === 'cleaving' && targetCleaves > 0) {
      const tipD = Math.min(1, beamDepth / Math.max(1, realm.count - 1));
      const tipY = baseY - tipD * rangeH - 46;
      const beamG = ctx.createLinearGradient(cx, baseY + 30, cx, tipY);
      beamG.addColorStop(0, 'rgba(250, 204, 21, 0.25)');
      beamG.addColorStop(0.6, 'rgba(254, 240, 138, 0.92)');
      beamG.addColorStop(1, '#FFFFFF');
      ctx.fillStyle = beamG;
      ctx.beginPath();
      ctx.moveTo(cx - 14, baseY + 26);
      ctx.lineTo(cx + 14, baseY + 26);
      ctx.lineTo(cx + 4, tipY);
      ctx.lineTo(cx - 4, tipY);
      ctx.closePath();
      ctx.fill();

      // Crescent energy wave head racing toward the horizon!
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(cx, tipY + 18, 28, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }

    // Foreground cliff ledge & Divine Saber!
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, baseY + 18, w, h - (baseY + 18));
    drawHeroBlade(ctx, cx, baseY - 14);

    // Vertical Sword-Qi Power Oscilloscope on the right!
    const gx = Math.min(w - 34, w - 30);
    const gTop = horizonY + 8;
    const gH = Math.max(180, baseY - gTop - 6);
    const gw = 26;

    ctx.fillStyle = '#0F172A';
    roundRectPath(ctx, gx - gw * 0.5, gTop, gw, gH, 13);
    ctx.fill();
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    const swY0 = gTop + (1 - sweetTop) * gH;
    const swY1 = gTop + (1 - sweetBot) * gH;
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(gx - gw * 0.5 + 3, swY0, gw - 6, Math.max(10, swY1 - swY0));
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(gx - gw * 0.5 + 5, (swY0 + swY1) * 0.5 - 2, gw - 10, 4);
    fillFittedText(ctx, '斩天', gx, swY0 - 11, 44, 10.5, {
      weight: 900,
      color: '#F59E0B',
      strokeColor: '#0F172A',
      strokeWidth: 2.5,
    });

    const curP = phase === 'aim' ? power : lockedPower;
    const fillH = Math.max(6, curP * (gH - 6));
    const pCol = curP >= sweetBot ? '#FEF08A' : (curP >= 0.45 ? '#38BDF8' : '#EF4444');
    ctx.fillStyle = pCol;
    roundRectPath(ctx, gx - gw * 0.5 + 4, gTop + gH - 3 - fillH, gw - 8, fillH, 9);
    ctx.fill();

    const ny = gTop + (1 - curP) * gH;
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(gx - gw * 0.5 - 9, ny);
    ctx.lineTo(gx - gw * 0.5 + 3, ny - 5.5);
    ctx.lineTo(gx - gw * 0.5 + 3, ny + 5.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Flying cleaved boulders
    for (let i = 0; i < boulders.length; i++) {
      const b = boulders[i];
      ctx.fillStyle = b.col;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Live Mountain Cleave Counter (`劈开 7 座!`)
    if (phase === 'cleaving' && cleavedCount > 0) {
      fillFittedText(ctx, `劈开 ${cleavedCount} 座山！`, cx, horizonY - 12, 220, 32, {
        weight: 900,
        color: '#FEF08A',
        strokeColor: '#0F172A',
        strokeWidth: 5,
      });
    }

    juice.draw(ctx);
    ctx.restore();

    drawBadge(ctx, w * 0.5, baseY + 58, `${realm.name} · 踩中「斩天」白金线劈穿 12 座！`, {
      bg: 'rgba(15, 23, 42, 0.90)',
      color: '#FEF3C7',
      border: '#F59E0B',
      fontSize: 11.6,
      h: 26,
      padX: 11,
    });

    if (phase === 'result' && outcome) {
      const cardW = Math.min(w - 30, 336);
      const cardY = safe.top + 52;
      ctx.fillStyle = outcome.bg;
      roundRectPath(ctx, w * 0.5 - cardW * 0.5, cardY, cardW, 110, 16);
      ctx.fill();
      ctx.strokeStyle = outcome.border;
      ctx.lineWidth = 2.6;
      ctx.stroke();

      fillFittedText(ctx, outcome.headline, w * 0.5, cardY + 25, cardW - 22, 15.4, {
        weight: 900,
        color: '#FFFFFF',
      });
      fillFittedText(ctx, outcome.bigValue, w * 0.5, cardY + 60, cardW - 22, 29, {
        weight: 900,
        color: outcome.valCol,
        strokeColor: '#0F172A',
        strokeWidth: 4,
      });
      fillFittedText(ctx, outcome.sub, w * 0.5, cardY + 91, cardW - 22, 12.0, {
        weight: 800,
        color: '#F8FAFC',
      });
    }

    return layout;
  }

  startRound();

  return {
    audio,
    getState: () => ({ phase, phaseT, roundNum, bestMountains, heavenClears, outcome }),
    triggerTap,
    update,
    draw,
    reset: () => {
      roundNum = 0;
      bestMountains = 0;
      heavenClears = 0;
      startRound();
    },
  };
}
