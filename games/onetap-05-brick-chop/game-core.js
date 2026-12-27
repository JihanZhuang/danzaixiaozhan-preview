/**
 * 《一刀劈山海：劈开山腹藏奇观》
 * Zero boring sidebars! Features a hypnotic center-stage Golden Taiji Dragon-Vein Ring,
 * 3D forward camera flight racing through 12 exploding Guofeng ink-wash peaks,
 * and hilarious/epic HIDDEN WONDERS revealed inside the split canyon
 * (Foot-soaking Mountain God / Monkey King thumbs-up / Rising Golden Dragon /
 *  Heavenly South Gate / 12-Peak Outer-Space Moon-Split with shocked Jade Rabbit!!).
 */
import {
  drawCachedBg, roundRectPath, fillFittedText, drawBadge, createJuice,
} from '../../shared/canvas-ui.js';
import { createOneTapAudio } from '../../shared/onetap-audio.js';

const PEAK_NAMES = [
  '青云竹峰', '翠微松岭', '虎啸悬崖', '飞瀑龙潭', '五指禅山', '卧龙古刹',
  '紫霄云巅', '千仞冰壁', '赤炎火山', '断云剑阁', '南天仙阶', '昆仑绝顶·直指月球',
];

export function createBrickChopCore({ isFeed = false } = {}) {
  const audio = createOneTapAudio([
    'karate_boom', 'stone_crack', 'ouch_bonk', 'jade_jackpot',
    'scale_beep', 'slowmo_whoosh', 'base:rocket', 'base:firework', 'base:giggle', 'base:click',
  ]);
  const juice = createJuice();

  let t = 0;
  let roundNum = 0;
  let phase = 'aim'; // 'aim' | 'impact' | 'cleaving' | 'result'
  let phaseT = 0;

  // Hypnotic center Taiji rhythm ring: ringPhase oscillates 0..1 (target sweet zone = 0.0 -> perfect center!)
  // ringErr = 0 (BULLSEYE!) .. 1 (farthest out)
  let ringPhase = 0;
  let ringSpeed = 1.65;
  let ringErr = 0.6;
  let lastSweetChime = -1;

  let targetCleaves = 0;
  let cleavedCount = 0;
  let camDepth = 0; // 3D forward camera rush 0..12!
  let isCrit = false;
  let isSnapped = false;
  let impactFlash = 0;
  let wonderReveal = 0;
  let moonSplit = 0;

  let bestMountains = 0;
  let moonSplits = 0;
  let outcome = null;

  const peaks = [];
  const boulders = [];

  function startRound() {
    roundNum++;
    phase = 'aim';
    phaseT = 0;
    ringPhase = Math.random() * Math.PI * 2;
    ringSpeed = isFeed ? 2.4 : Math.min(3.8, 2.55 + (roundNum - 1) * 0.16);
    ringErr = 0.5;
    lastSweetChime = -1;
    targetCleaves = 0;
    cleavedCount = 0;
    camDepth = 0;
    isCrit = false;
    isSnapped = false;
    impactFlash = 0;
    wonderReveal = 0;
    moonSplit = 0;
    outcome = null;
    boulders.length = 0;
    peaks.length = 0;

    for (let i = 0; i < 12; i++) {
      peaks.push({
        idx: i,
        z: i + 1, // depth coordinate 1..12
        cleaved: false,
        split: 0,
        glow: 0,
        seed: i * 1.87 + 0.6,
      });
    }
  }

  function emitBoulders(x, y, scale = 1, count = 6) {
    for (let i = 0; i < count; i++) {
      if (boulders.length >= 56) break;
      const side = i % 2 === 0 ? -1 : 1;
      boulders.push({
        x: x + side * (10 + Math.random() * 18),
        y: y + (Math.random() - 0.5) * 20,
        vx: side * (75 + Math.random() * 160) * scale,
        vy: (-90 - Math.random() * 160) * scale,
        r: (3.5 + Math.random() * 5.5) * Math.max(0.5, scale),
        col: i % 3 === 0 ? '#FEF08A' : (i % 3 === 1 ? '#0F766E' : '#334155'),
        life: 0.72 + Math.random() * 0.4,
      });
    }
  }

  function evaluateSlash() {
    // ringErr: 0 = perfect center overlap with golden Taiji target circle; 1 = widest ring!
    if (ringErr <= 0.14) {
      isCrit = true;
      targetCleaves = 12;
    } else if (ringErr >= 0.88) {
      isSnapped = true;
      targetCleaves = 0;
    } else {
      const score = Math.max(0.05, Math.min(0.95, 1 - (ringErr - 0.12) / 0.78));
      targetCleaves = Math.max(1, Math.min(11, Math.round(1 + score * 10)));
    }

    if (!isFeed) {
      if (targetCleaves > bestMountains) bestMountains = targetCleaves;
      if (targetCleaves === 12) moonSplits++;
    }

    if (targetCleaves === 12) {
      outcome = {
        wonder: 'moon',
        headline: '🌙 十二连劈冲出地球 · 顺手劈开月球!!',
        bigValue: '劈穿 12 座 + 月球！',
        sub: '剑气直冲大气层把月亮一分为二！玉兔举着捣药杵当场懵逼！',
        bg: 'rgba(15, 23, 42, 0.96)',
        border: '#FACC15',
        valCol: '#FEF08A',
      };
    } else if (targetCleaves === 11) {
      outcome = {
        wonder: 'gate',
        headline: '🏯 绝世剑仙！劈出通天南天门！',
        bigValue: '劈开 11 / 12 座山',
        sub: '祥云金梯直通天宫！再准 0.02 秒直接连月亮一起劈！',
        bg: 'rgba(180, 83, 9, 0.95)',
        border: '#FACC15',
        valCol: '#FEF08A',
      };
    } else if (targetCleaves >= 8) {
      outcome = {
        wonder: 'dragon',
        headline: '🐉 震天撼地！劈醒万年黄金神龙！',
        bigValue: `劈开 ${targetCleaves} / 12 座山`,
        sub: `斩破【${PEAK_NAMES[targetCleaves - 1]}】！沉睡山腹的金龙冲天赐福！`,
        bg: 'rgba(6, 78, 59, 0.95)',
        border: '#34D399',
        valCol: '#FEF08A',
      };
    } else if (targetCleaves >= 4) {
      outcome = {
        wonder: 'monkey',
        headline: '🐒 顺手劈开五指山！齐天大圣点赞！',
        bigValue: `劈开 ${targetCleaves} / 12 座山`,
        sub: '大圣探出脑袋比了个赞：“好刀法！俺老孙终于自由啦！”',
        bg: 'rgba(146, 64, 14, 0.95)',
        border: '#FBBF24',
        valCol: '#FEF08A',
      };
    } else if (targetCleaves >= 1) {
      outcome = {
        wonder: 'god',
        headline: '🛁 劈到山神泡脚洞！大爷满脸问号！',
        bigValue: `劈开 ${targetCleaves} / 12 座山`,
        sub: '山神端着枸杞保温杯：“小伙子劈山能不能先敲下门啊？！”',
        bg: 'rgba(30, 58, 138, 0.95)',
        border: '#60A5FA',
        valCol: '#DBEAFE',
      };
    } else {
      outcome = {
        wonder: 'snap',
        headline: '🤣 聚气歪了！刀刃当场崩成两截！',
        bigValue: '劈开 0 座山',
        sub: '“咣当！”山顶小松鼠啃着瓜子笑出了声！趁金环重合点一下！',
        bg: 'rgba(153, 27, 27, 0.95)',
        border: '#F87171',
        valCol: '#FECACA',
      };
    }
  }

  function triggerTap() {
    audio.unlock();
    if (phase === 'aim') {
      evaluateSlash();
      phase = 'impact';
      phaseT = 0;
      impactFlash = isCrit ? 1.0 : 0.42;
      if (isSnapped) {
        audio.play('ouch_bonk', 0.88, 0.95);
        setTimeout(() => audio.play('base:giggle', 0.65, 1.12), 180);
        juice.punch(6, 1, 0, 0);
      } else {
        audio.play('karate_boom', isCrit ? 0.96 : 0.78, isCrit ? 0.95 : 1.1);
        if (targetCleaves === 12) setTimeout(() => audio.play('base:rocket', 0.85, 1.05), 140);
        juice.punch(isCrit ? 14 : 8, 0, 1, isCrit ? 0.04 : 0.015);
      }
      return true;
    }
    if (phase === 'result' && phaseT >= 0.45) {
      audio.play('base:click', 0.58, 1.12);
      startRound();
      return true;
    }
    return false;
  }

  function update(dt, layout) {
    const step = Math.min(dt, 0.05);
    t += step;
    juice.update(step);

    for (let i = boulders.length - 1; i >= 0; i--) {
      const b = boulders[i];
      b.x += b.vx * step; b.y += b.vy * step; b.vy += 440 * step; b.life -= step;
      if (b.life <= 0) boulders.splice(i, 1);
    }

    if (phase === 'aim') {
      ringPhase += ringSpeed * step;
      // Uniform linear triangle wave (0 = exact golden ring match, 1 = widest out) for super crisp rhythm feel!
      ringErr = Math.abs(((ringPhase / Math.PI) % 2) - 1);
      if (!isFeed && ringErr <= 0.14 && t - lastSweetChime > 0.35) {
        lastSweetChime = t;
        audio.play('scale_beep', 0.25, 1.25);
      }
    } else if (phase === 'impact') {
      phaseT += step;
      const hold = isCrit ? 0.20 : 0.09;
      if (phaseT >= hold) {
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
      phaseT += step;
      const dur = Math.max(0.45, targetCleaves * 0.095);
      const frac = Math.min(1, phaseT / dur);
      // 3D Forward Camera Flight races smoothly toward the cleaved mountain!
      camDepth = frac * Math.max(0, targetCleaves - 1.4);
      const want = Math.min(targetCleaves, Math.ceil(frac * targetCleaves));
      while (cleavedCount < want) {
        const pk = peaks[cleavedCount];
        pk.cleaved = true;
        pk.glow = 1.0;
        if (layout) emitBoulders(layout.cx, layout.horizonY + 85, 1.0, isCrit ? 7 : 4);
        audio.play('stone_crack', 0.64, 0.85 + cleavedCount * 0.065);
        cleavedCount++;
      }
      for (let i = 0; i < cleavedCount; i++) {
        peaks[i].split = Math.min(110, peaks[i].split + 240 * step);
        peaks[i].glow = Math.max(0, peaks[i].glow - step * 1.4);
      }
      if (targetCleaves === 12 && frac > 0.72) {
        moonSplit = Math.min(1, (frac - 0.72) / 0.28);
      }
      if (phaseT >= dur + 0.38) {
        phase = 'result';
        phaseT = 0;
        if (targetCleaves >= 8) {
          audio.play('jade_jackpot', 0.92, 1.05);
          if (targetCleaves === 12) setTimeout(() => audio.play('base:firework', 0.85, 1.0), 180);
          if (layout) juice.burst(layout.cx, layout.horizonY + 60, 44, ['#FACC15', '#38BDF8', '#FFFFFF', '#FB923C'], 270, 5.5);
        } else if (targetCleaves >= 4) {
          audio.play('jade_jackpot', 0.78, 1.08);
        } else {
          audio.play('base:giggle', 0.72, 1.05);
        }
      }
    } else if (phase === 'result') {
      phaseT += step;
      wonderReveal = Math.min(1, phaseT / 0.35);
      if (targetCleaves === 12) moonSplit = Math.min(1, moonSplit + step * 2.5);
      for (let i = 0; i < cleavedCount; i++) {
        peaks[i].split = Math.min(130, peaks[i].split + 70 * step);
      }
    }
  }

  function drawHiddenWonder(ctx, cx, wy, kind, ease) {
    ctx.save();
    ctx.translate(cx, wy);
    const sc = 0.35 + ease * 0.65;
    ctx.scale(sc, sc);
    ctx.globalAlpha = ease;

    if (kind === 'moon') {
      // 🌙 OUTER-SPACE SPLIT FULL MOON + SHOCKED JADE RABBIT!!
      const gap = 22 + moonSplit * 28;
      // Left Moon Half
      ctx.save();
      ctx.translate(-gap, 4);
      ctx.rotate(-0.18);
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(0, 0, 56, Math.PI * 0.5, Math.PI * 1.5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = 'rgba(217, 119, 6, 0.25)';
      ctx.beginPath(); ctx.arc(-22, -16, 11, 0, Math.PI * 2); ctx.arc(-18, 18, 8, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      // Right Moon Half
      ctx.save();
      ctx.translate(gap, 4);
      ctx.rotate(0.18);
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(0, 0, 56, -Math.PI * 0.5, Math.PI * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = 'rgba(217, 119, 6, 0.25)';
      ctx.beginPath(); ctx.arc(20, -8, 10, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      // Cute Shocked White Jade Rabbit floating between the split moon halves!!
      const bob = Math.sin(t * 7) * 4;
      ctx.save();
      ctx.translate(0, bob);
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath(); ctx.ellipse(-7, -28, 5, 16, -0.25, 0, Math.PI * 2); ctx.ellipse(7, -28, 5, 16, 0.25, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#FBCFE8';
      ctx.beginPath(); ctx.ellipse(-7, -27, 2.5, 10, -0.25, 0, Math.PI * 2); ctx.ellipse(7, -27, 2.5, 10, 0.25, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath(); ctx.arc(0, -6, 17, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, 14, 14, 15, 0, 0, Math.PI * 2); ctx.fill();
      // Shocked O_O eyes & O mouth!
      ctx.fillStyle = '#111827';
      ctx.beginPath(); ctx.arc(-6, -8, 3, 0, Math.PI * 2); ctx.arc(6, -8, 3, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#EC4899'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 3.5, 0, Math.PI * 2); ctx.stroke();
      fillFittedText(ctx, '?!', 24, -22, 30, 18, { weight: 900, color: '#FACC15', strokeColor: '#0F172A', strokeWidth: 3 });
      ctx.restore();
    } else if (kind === 'gate') {
      // 🏯 RADIANT SOUTH HEAVENLY GATE + CLOUD STAIRS!
      ctx.fillStyle = 'rgba(254, 240, 138, 0.35)';
      ctx.beginPath(); ctx.arc(0, 0, 68, 0, Math.PI * 2); ctx.fill();
      // Red pillars
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(-38, -20, 12, 66);
      ctx.fillRect(26, -20, 12, 66);
      // Ornate Golden Chinese Roof
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.moveTo(-58, -18); ctx.quadraticCurveTo(0, -48, 58, -18); ctx.lineTo(44, -6); ctx.lineTo(-44, -6);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#FEF08A'; ctx.lineWidth = 2.5; ctx.stroke();
      // Plaque `南天门`
      ctx.fillStyle = '#7F1D1D';
      roundRectPath(ctx, -28, -22, 56, 20, 4); ctx.fill();
      ctx.strokeStyle = '#FACC15'; ctx.lineWidth = 1.6; ctx.stroke();
      fillFittedText(ctx, '南天门', 0, -12, 48, 12.5, { weight: 900, color: '#FEF08A' });
      // Golden stairs
      for (let s = 0; s < 4; s++) {
        ctx.fillStyle = s % 2 === 0 ? '#FEF08A' : '#FDE047';
        roundRectPath(ctx, -24 - s * 4, 20 + s * 9, 48 + s * 8, 7, 2); ctx.fill();
      }
    } else if (kind === 'dragon') {
      // 🐉 RISING GOLDEN AZURE DRAGON + GLOWING PEARL!
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 16;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-30, 52);
      ctx.bezierCurveTo(44, 34, -44, -6, 16, -34);
      ctx.stroke();
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 6;
      ctx.stroke();
      // Dragon Head & Horns
      ctx.fillStyle = '#EA580C';
      ctx.beginPath(); ctx.ellipse(20, -38, 20, 14, -0.2, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#FEF08A'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(12, -48); ctx.lineTo(2, -64); ctx.moveTo(22, -49); ctx.lineTo(20, -66); ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath(); ctx.arc(26, -40, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#111827';
      ctx.beginPath(); ctx.arc(27, -40, 2, 0, Math.PI * 2); ctx.fill();
      // Floating Flaming Dragon Pearl!
      const pg = ctx.createRadialGradient(-24, -46, 2, -24, -46, 18);
      pg.addColorStop(0, '#FFFFFF'); pg.addColorStop(0.5, '#FACC15'); pg.addColorStop(1, 'rgba(250,204,21,0)');
      ctx.fillStyle = pg;
      ctx.beginPath(); ctx.arc(-24, -46, 18, 0, Math.PI * 2); ctx.fill();
    } else if (kind === 'monkey') {
      // 🐒 MONKEY KING POPPING OUT OF FIVE-FINGER MOUNTAIN GIVING THUMBS UP!
      // Golden Aura Halo
      ctx.fillStyle = 'rgba(250, 204, 21, 0.30)';
      ctx.beginPath(); ctx.arc(0, 0, 56, 0, Math.PI * 2); ctx.fill();
      // Monkey face
      ctx.fillStyle = '#92400E';
      ctx.beginPath(); ctx.arc(0, -4, 30, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#FDE68A';
      ctx.beginPath(); ctx.ellipse(0, 2, 23, 19, 0, 0, Math.PI * 2); ctx.fill();
      // Iconic Golden Tightening Circlet (紧箍咒)!
      ctx.strokeStyle = '#FACC15'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(0, -14, 24, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
      // Cheeky grinning eyes & red opera makeup accents
      ctx.fillStyle = '#DC2626';
      ctx.beginPath(); ctx.arc(-10, -4, 6, 0, Math.PI * 2); ctx.arc(10, -4, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#111827';
      ctx.beginPath(); ctx.arc(-10, -4, 3, 0, Math.PI * 2); ctx.arc(10, -4, 3, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#78350F'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(0, 5, 10, 0.15, Math.PI - 0.15); ctx.stroke();
      // Thumbs-up speech bubble!
      fillFittedText(ctx, '👍 好刀法!', 42, -32, 74, 15, { weight: 900, color: '#FEF08A', strokeColor: '#7F1D1D', strokeWidth: 3.5 });
    } else if (kind === 'god') {
      // 🛁 FOOT-SOAKING MOUNTAIN GOD IN WOODEN TUB HOLDING THERMOS!
      // Steaming wooden foot tub
      ctx.fillStyle = '#92400E';
      roundRectPath(ctx, -34, 16, 68, 30, 8); ctx.fill();
      ctx.strokeStyle = '#F59E0B'; ctx.lineWidth = 2.5; ctx.stroke();
      // Steam wisps
      ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 2;
      for (let s = -1; s <= 1; s++) {
        ctx.beginPath();
        ctx.moveTo(s * 18, 12);
        ctx.quadraticCurveTo(s * 18 + Math.sin(t * 5 + s) * 6, -4, s * 18, -16);
        ctx.stroke();
      }
      // Chubby cute Mountain God with white beard!
      ctx.fillStyle = '#FDBA74';
      ctx.beginPath(); ctx.arc(0, -14, 21, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#FFFFFF'; // Long fluffy beard
      ctx.beginPath(); ctx.moveTo(-18, -4); ctx.quadraticCurveTo(0, 26, 18, -4); ctx.closePath(); ctx.fill();
      // Confused eyebrows & O mouth
      ctx.fillStyle = '#111827';
      ctx.beginPath(); ctx.arc(-7, -17, 2.6, 0, Math.PI * 2); ctx.arc(7, -17, 2.6, 0, Math.PI * 2); ctx.fill();
      fillFittedText(ctx, '礼貌吗?!', 42, -32, 68, 14, { weight: 900, color: '#FFFFFF', strokeColor: '#1E3A8A', strokeWidth: 3.5 });
    }

    ctx.restore();
  }

  function drawMountainPeak(ctx, pk, cx, baseY, horizonY, w) {
    // 3D perspective projection relative to forward camera flight `camDepth`!
    const relZ = pk.z - camDepth;
    if (relZ < 0.15) return; // Already zoomed past behind the camera!
    const depthFrac = Math.min(1, Math.max(0, (relZ - 1) / 11));
    const scale = 2.6 / (relZ + 1.6);
    const py = horizonY + (baseY - horizonY) * Math.min(1.22, scale);
    const peakH = (74 + Math.sin(pk.seed) * 11) * Math.max(0.55, scale);
    const shoulderW = w * 0.68 * Math.max(0.58, scale);
    const split = pk.split * Math.max(0.6, scale);
    const skirtY = Math.max(py + 68, baseY + 36);

    // Palette shifts smoothly from emerald jade -> glacial snow -> molten volcano -> starry cosmos!
    const r1 = Math.round(14 + depthFrac * 110);
    const g1 = Math.round(58 + depthFrac * 124);
    const b1 = Math.round(76 + depthFrac * 116);
    const colTop = `rgb(${r1}, ${g1}, ${b1})`;
    const colBot = `rgb(${Math.min(255, r1 + 36)}, ${Math.min(255, g1 + 42)}, ${Math.min(255, b1 + 36)})`;

    const s1 = Math.sin(pk.seed * 1.4);
    const s2 = Math.cos(pk.seed * 2.1);

    const drawHalf = (side) => {
      ctx.save();
      ctx.translate(cx + side * split, py + split * 0.10);
      ctx.rotate(side * (split / 260));
      ctx.translate(-cx, -py);

      const mg = ctx.createLinearGradient(cx, py - peakH, cx, skirtY);
      mg.addColorStop(0, colTop);
      mg.addColorStop(1, colBot);
      ctx.fillStyle = mg;

      const x1 = cx + side * (shoulderW * 0.24);
      const y1 = py - peakH * (0.65 + s1 * 0.08);
      const x2 = cx + side * (shoulderW * 0.46);
      const y2 = py - peakH * (0.80 + (side > 0 ? s2 : -s2) * 0.12);
      const x3 = cx + side * (shoulderW * 0.78);
      const y3 = py - peakH * 0.36;
      const x4 = cx + side * Math.max(w * 0.8, shoulderW * 1.25);

      const seamX = split <= 0.1 ? (cx - side * 0.9) : cx;
      ctx.beginPath();
      ctx.moveTo(seamX, py - peakH);
      ctx.quadraticCurveTo(x1, y1, x2, y2);
      ctx.quadraticCurveTo((x2 + x3) * 0.5, y3 - 8, x3, y3);
      ctx.lineTo(x4, py - peakH * 0.15);
      ctx.lineTo(x4, skirtY);
      ctx.lineTo(seamX, skirtY);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#FEF3C7';
      ctx.globalAlpha = Math.max(0.15, 0.48 - depthFrac * 0.2);
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(seamX, py - peakH);
      ctx.quadraticCurveTo(x1, y1, x2, y2);
      ctx.quadraticCurveTo((x2 + x3) * 0.5, y3 - 8, x3, y3);
      ctx.stroke();
      ctx.globalAlpha = 1;

      if (pk.cleaved && split > 1) {
        ctx.strokeStyle = pk.glow > 0.15 ? '#FFFFFF' : '#FEF08A';
        ctx.lineWidth = pk.glow > 0.15 ? 5 : 2.8;
        ctx.beginPath();
        ctx.moveTo(cx, py - peakH);
        ctx.lineTo(cx, py + 40);
        ctx.stroke();
      }
      ctx.restore();
    };

    drawHalf(-1);
    drawHalf(1);

    // Subtle mist band between peaks
    const mistG = ctx.createLinearGradient(0, py - 8, 0, py + 24);
    mistG.addColorStop(0, 'rgba(255,255,255,0)');
    mistG.addColorStop(0.55, 'rgba(254, 249, 195, 0.26)');
    mistG.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = mistG;
    ctx.fillRect(0, py - 8, w, 32);
  }

  function drawHeroBlade(ctx, cx, y) {
    ctx.save();
    ctx.translate(cx, y);

    if (isSnapped && phase === 'result') {
      ctx.fillStyle = '#94A3B8';
      ctx.beginPath(); ctx.moveTo(-6, -24); ctx.lineTo(6, -15); ctx.lineTo(4, 18); ctx.lineTo(-4, 18); ctx.closePath(); ctx.fill();
      ctx.save(); ctx.translate(38, -22); ctx.rotate(1.12);
      ctx.fillStyle = '#E2E8F0';
      ctx.beginPath(); ctx.moveTo(0, -30); ctx.lineTo(7, 8); ctx.lineTo(-7, 8); ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#F59E0B'; roundRectPath(ctx, -18, 16, 36, 7, 3); ctx.fill();
      ctx.fillStyle = '#7F1D1D'; roundRectPath(ctx, -5, 23, 10, 22, 4); ctx.fill();
      for (let s = 0; s < 3; s++) {
        const a = t * 5.2 + s * 2.09;
        fillFittedText(ctx, '★', Math.cos(a) * 40, -28 + Math.sin(a) * 11, 20, 15, { weight: 900, color: '#FACC15', strokeColor: '#991B1B', strokeWidth: 2.5 });
      }
      ctx.restore();
      return;
    }

    const inSweet = phase === 'aim' && ringErr <= 0.14;
    const vib = phase === 'aim' ? Math.sin(t * 40) * (inSweet ? 3.2 : 0.9) : 0;
    ctx.translate(vib, 0);

    if (inSweet) {
      const ag = ctx.createRadialGradient(0, -28, 4, 0, -28, 56);
      ag.addColorStop(0, 'rgba(254, 240, 138, 0.72)');
      ag.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.fillStyle = ag;
      ctx.beginPath(); ctx.ellipse(0, -28, 34, 66, 0, 0, Math.PI * 2); ctx.fill();
    }

    // Brushed Steel Tang Dao
    const bg = ctx.createLinearGradient(-9, -82, 9, 16);
    bg.addColorStop(0, '#FFFFFF');
    bg.addColorStop(0.45, '#E0F2FE');
    bg.addColorStop(1, '#64748B');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(0, -82); ctx.quadraticCurveTo(12, -38, 8, 16); ctx.lineTo(-7, 16); ctx.quadraticCurveTo(-5, -38, 0, -82);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = inSweet ? '#FACC15' : '#334155';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Crimson silk tassel
    const wave = Math.sin(t * 10) * 6;
    ctx.strokeStyle = '#EF4444'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 42); ctx.quadraticCurveTo(12 + wave * 0.5, 48, 22 + wave, 42); ctx.stroke();

    ctx.fillStyle = '#F59E0B'; roundRectPath(ctx, -22, 14, 44, 8, 4); ctx.fill();
    ctx.fillStyle = '#B91C1C'; roundRectPath(ctx, -5, 22, 10, 22, 4); ctx.fill();
    ctx.fillStyle = '#FACC15'; ctx.beginPath(); ctx.arc(0, 44, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function draw(ctx, w, h, safe, opts = {}) {
    const cx = w * 0.5;
    const baseY = opts.baseY ?? (safe.bottom - 148);
    const horizonY = safe.top + 178;
    const layout = { cx, baseY, horizonY };

    // 1. DRAMATIC B&W MANGA INK IMPACT FRAME (`斩！！`)
    if (impactFlash > 0.5) {
      ctx.fillStyle = '#090D16';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#FFFFFF';
      for (let i = 0; i < 32; i++) {
        const a = (i / 32) * Math.PI * 2;
        ctx.lineWidth = i % 3 === 0 ? 5.5 : 2.2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * 32, baseY - 96 + Math.sin(a) * 32);
        ctx.lineTo(cx + Math.cos(a) * 540, baseY - 96 + Math.sin(a) * 540);
        ctx.stroke();
      }
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(cx - 12, 0, 24, h);
      fillFittedText(ctx, '斩！！', cx, baseY - 120, 230, 86, { weight: 900, color: '#FEF08A', strokeColor: '#000000', strokeWidth: 9 });
      return layout;
    }

    // 2. Sky transitions smoothly into Starry Outer Space on 12-Peak Moon Split!!
    const spaceBlend = targetCleaves === 12 ? Math.min(1, camDepth / 7) : 0;
    if (spaceBlend > 0.45) {
      drawCachedBg(ctx, w, h, '#020617', '#1E1B4B', '#312E81');
      // Twinkling cosmos stars
      ctx.fillStyle = '#FFFFFF';
      for (let s = 0; s < 34; s++) {
        const sx = (s * 73.7) % w;
        const sy = safe.top + ((s * 41.3) % (baseY - safe.top));
        ctx.globalAlpha = 0.35 + Math.abs(Math.sin(t * 3 + s)) * 0.65;
        ctx.beginPath(); ctx.arc(sx, sy, s % 3 === 0 ? 2 : 1.2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else {
      drawCachedBg(ctx, w, h, '#E0F2FE', '#FDE68A', '#FEF9C3');
      // Sun halo & cranes
      ctx.fillStyle = 'rgba(251, 191, 36, 0.52)';
      ctx.beginPath(); ctx.arc(cx, horizonY - 22, 76, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255, 251, 235, 0.85)';
      ctx.beginPath(); ctx.arc(cx, horizonY - 22, 46, 0, Math.PI * 2); ctx.fill();

      ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
      ctx.lineWidth = 1.8;
      for (let c = 0; c < 3; c++) {
        const bx = ((t * (18 + c * 5) + c * 95) % (w + 80)) - 40;
        const by = safe.top + 82 + c * 18;
        const fl = Math.sin(t * 6.5 + c * 1.4) * 3.5;
        ctx.beginPath(); ctx.moveTo(bx - 7, by + fl); ctx.quadraticCurveTo(bx - 3, by - 3, bx, by); ctx.quadraticCurveTo(bx + 3, by - 3, bx + 7, by + fl); ctx.stroke();
      }
    }

    ctx.save();
    juice.applyShake(ctx, w, h);

    // 3. Draw 12 3D-Projected Mountain Ranges Back-to-Front!
    for (let i = peaks.length - 1; i >= 0; i--) {
      drawMountainPeak(ctx, peaks[i], cx, baseY, horizonY, w);
    }

    // 4. HIDDEN WONDER REVEALED RIGHT INSIDE THE CLEAVED GOLDEN CHASM!!
    if (phase === 'result' && outcome && outcome.wonder !== 'snap' && wonderReveal > 0.05) {
      drawHiddenWonder(ctx, cx, horizonY + (baseY - horizonY) * 0.42, outcome.wonder, wonderReveal);
    }

    // 5. Blazing Golden Sword-Qi Beam during 3D flight!
    if (phase === 'cleaving' && targetCleaves > 0) {
      const tipY = horizonY - 24;
      const beamG = ctx.createLinearGradient(cx, baseY + 24, cx, tipY);
      beamG.addColorStop(0, 'rgba(250, 204, 21, 0.25)');
      beamG.addColorStop(0.55, '#FEF08A');
      beamG.addColorStop(1, '#FFFFFF');
      ctx.fillStyle = beamG;
      ctx.beginPath();
      ctx.moveTo(cx - 22, baseY + 22); ctx.lineTo(cx + 22, baseY + 22);
      ctx.lineTo(cx + 6, tipY); ctx.lineTo(cx - 6, tipY);
      ctx.closePath();
      ctx.fill();

      // Speed lines rushing radially during 3D forward camera flight!
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.45)';
      ctx.lineWidth = 2.4;
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 + t * 2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * 65, horizonY + 80 + Math.sin(a) * 65);
        ctx.lineTo(cx + Math.cos(a) * 260, horizonY + 80 + Math.sin(a) * 260);
        ctx.stroke();
      }
    }

    // 6. CENTER-STAGE GOLDEN TAIJI DRAGON-VEIN RHYTHM RING (Replaces boring sidebar!)
    if (phase === 'aim') {
      const ry = horizonY + (baseY - horizonY) * 0.44;
      const targetR = 46;
      const pulseR = targetR + ringErr * 78;
      const inSweet = ringErr <= 0.14;

      // Soft translucent golden rune core
      const rg = ctx.createRadialGradient(cx, ry, 6, cx, ry, targetR + 14);
      rg.addColorStop(0, inSweet ? 'rgba(254, 240, 138, 0.65)' : 'rgba(15, 23, 42, 0.45)');
      rg.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = rg;
      ctx.beginPath(); ctx.arc(cx, ry, targetR + 14, 0, Math.PI * 2); ctx.fill();

      // Fixed Target Bullseye Gold Ring (`斩天命门`)
      ctx.strokeStyle = inSweet ? '#FFFFFF' : '#FACC15';
      ctx.lineWidth = inSweet ? 5.5 : 3.5;
      ctx.beginPath(); ctx.arc(cx, ry, targetR, 0, Math.PI * 2); ctx.stroke();

      // Rotating dashed Bagua outer rune marks
      ctx.save();
      ctx.translate(cx, ry);
      ctx.rotate(t * 0.9);
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.65)';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 8]);
      ctx.beginPath(); ctx.arc(0, 0, targetR + 8, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Contracting/Expanding Rhythm Ring (`pulseR` snapping onto `targetR`!)
      ctx.strokeStyle = inSweet ? '#FEF08A' : (ringErr < 0.45 ? '#38BDF8' : '#FB7185');
      ctx.lineWidth = inSweet ? 7 : 4.5;
      ctx.beginPath(); ctx.arc(cx, ry, pulseR, 0, Math.PI * 2); ctx.stroke();

      fillFittedText(ctx, inSweet ? '⚡ 斩天!' : '斩', cx, ry, 72, inSweet ? 22 : 28, {
        weight: 900,
        color: inSweet ? '#FFFFFF' : '#FEF08A',
        strokeColor: '#0F172A',
        strokeWidth: 4.5,
      });
    }

    // 7. Foreground Ledge & Hero Tang Dao
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, baseY + 18, w, h - (baseY + 18));
    drawHeroBlade(ctx, cx, baseY - 14);

    for (const b of boulders) {
      ctx.fillStyle = b.col;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
    }

    if (phase === 'cleaving' && cleavedCount > 0) {
      fillFittedText(ctx, `⚡ 连劈 ${cleavedCount} 座山！`, cx, horizonY - 12, 240, 34, {
        weight: 900,
        color: '#FEF08A',
        strokeColor: '#0F172A',
        strokeWidth: 5.5,
      });
    }

    juice.draw(ctx);
    ctx.restore();

    // Caption Pill cleanly below sword hilt
    drawBadge(ctx, cx, baseY + 58, '✨ 趁光环与中心金环重合一刀斩下 · 12连劈直接劈月球！', {
      bg: 'rgba(15, 23, 42, 0.90)',
      color: '#FEF3C7',
      border: '#F59E0B',
      fontSize: 11.4,
      h: 26,
      padX: 10,
    });

    // Result Card cleanly at Top (never covers the revealed wonder in the center canyon!)
    if (phase === 'result' && outcome) {
      const cardW = Math.min(w - 28, 340);
      const cardY = safe.top + 50;
      ctx.fillStyle = outcome.bg;
      roundRectPath(ctx, cx - cardW * 0.5, cardY, cardW, 108, 16);
      ctx.fill();
      ctx.strokeStyle = outcome.border;
      ctx.lineWidth = 2.6;
      ctx.stroke();

      fillFittedText(ctx, outcome.headline, cx, cardY + 23, cardW - 20, 15.8, { weight: 900, color: '#FFFFFF' });
      fillFittedText(ctx, outcome.bigValue, cx, cardY + 58, cardW - 20, 32, {
        weight: 900,
        color: outcome.valCol,
        strokeColor: '#0F172A',
        strokeWidth: 4.5,
      });
      fillFittedText(ctx, outcome.sub, cx, cardY + 90, cardW - 20, 11.8, { weight: 800, color: '#F1F5F9' });
    }

    return layout;
  }

  startRound();

  return {
    audio,
    update,
    draw,
    triggerTap,
    reset() {
      roundNum = 0;
      moonSplits = 0;
      startRound();
    },
    getState() {
      return { phase, phaseT, roundNum, bestMountains, moonSplits, outcome, targetCleaves };
    },
  };
}
