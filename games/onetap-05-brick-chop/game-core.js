/**
 * Studio-grade Guofeng ink-wash Xianxia mountain-cleaving engine for 《一刀劈山：看你能劈开几座》.
 * Strictly 1-tap charged slash across 12 receding painterly mountain ranges with drifting clouds,
 * soaring cranes, miniature ridge pines, crackling sword-qi lightning, B&W manga `斩！！` flash,
 * symmetrical Red-Sea mountain parting, and hilarious snapped-blade dud!
 */
import {
  drawCachedBg, roundRectPath, fillFittedText, drawBadge, createJuice,
} from '../../shared/canvas-ui.js';
import { createOneTapAudio } from '../../shared/onetap-audio.js';

const REALMS = [
  {
    id: 'jade',
    name: '⛰️ 苍茫十二仙山',
    count: 12,
    sky1: '#E0F2FE',
    sky2: '#FEF9C3',
    sky3: '#FDE68A',
    sun: 'rgba(251, 191, 36, 0.56)',
    sunCore: 'rgba(255, 251, 235, 0.85)',
    powerSpeed: 1.55,
    sweetBot: 0.84,
    sweetTop: 0.96,
    beamCol: '#FEF08A',
  },
  {
    id: 'snow',
    name: '❄️ 昆仑雪峰十二重',
    count: 12,
    sky1: '#0F172A',
    sky2: '#1E3A8A',
    sky3: '#BAE6FD',
    sun: 'rgba(224, 242, 254, 0.58)',
    sunCore: 'rgba(255, 255, 255, 0.90)',
    powerSpeed: 1.80,
    sweetBot: 0.85,
    sweetTop: 0.96,
    beamCol: '#7DD3FC',
  },
  {
    id: 'lava',
    name: '🔥 焚天火山十二岳',
    count: 12,
    sky1: '#450A0A',
    sky2: '#9A3412',
    sky3: '#FDBA74',
    sun: 'rgba(251, 146, 60, 0.55)',
    sunCore: 'rgba(254, 240, 138, 0.88)',
    powerSpeed: 2.02,
    sweetBot: 0.86,
    sweetTop: 0.96,
    beamCol: '#FDE047',
  },
];

const PEAK_TITLES = [
  '青云坡', '翠微岭', '虎啸崖', '飞瀑峰', '松涛谷', '卧龙岗',
  '紫霄峰', '千仞壁', '断云崖', '剑阁岭', '天柱山', '昆仑绝顶',
];

export function createBrickChopCore({ isFeed = false } = {}) {
  const audio = createOneTapAudio([
    'karate_boom', 'stone_crack', 'ouch_bonk', 'jade_jackpot', 'scale_beep', 'base:click',
  ]);
  const juice = createJuice();

  let t = 0;
  let roundNum = 0;
  let realm = REALMS[0];
  let phase = 'aim'; // 'aim' | 'impact' | 'cleaving' | 'result'
  let phaseT = 0;

  let power = 0.22;
  let powerDir = 1;
  let powerSpeed = 1.55;
  let sweetBot = 0.84;
  let sweetTop = 0.96;
  let lastTier = 0;

  let lockedPower = 0;
  let targetCleaves = 0;
  let cleavedCount = 0;
  let isCrit = false;
  let isSnapped = false;
  let impactFlash = 0;
  let beamDepth = 0;

  let bestMountains = 0;
  let heavenClears = 0;
  let outcome = null;

  const peaks = [];
  const boulders = [];

  function startRound() {
    roundNum++;
    realm = REALMS[(roundNum - 1) % REALMS.length];
    phase = 'aim';
    phaseT = 0;
    power = 0.14 + Math.random() * 0.24;
    powerDir = 1;
    powerSpeed = isFeed ? 1.38 : Math.min(2.25, realm.powerSpeed + Math.floor((roundNum - 1) / 3) * 0.14);
    sweetBot = realm.sweetBot;
    sweetTop = realm.sweetTop;
    lastTier = 0;
    lockedPower = 0;
    targetCleaves = 0;
    cleavedCount = 0;
    isCrit = false;
    isSnapped = false;
    impactFlash = 0;
    beamDepth = 0;
    outcome = null;
    boulders.length = 0;
    peaks.length = 0;

    for (let i = 0; i < realm.count; i++) {
      peaks.push({
        idx: i,
        d: i / Math.max(1, realm.count - 1),
        cleaved: false,
        split: 0,
        glow: 0,
        seed: i * 1.93 + 0.7,
      });
    }
  }

  function emitBoulders(x, y, scale = 1, count = 4) {
    for (let i = 0; i < count; i++) {
      if (boulders.length >= 52) break;
      const side = i % 2 === 0 ? -1 : 1;
      boulders.push({
        x: x + side * (8 + Math.random() * 14),
        y: y + (Math.random() - 0.5) * 14,
        vx: side * (55 + Math.random() * 140) * scale,
        vy: (-85 - Math.random() * 140) * scale,
        r: (3 + Math.random() * 5) * Math.max(0.45, scale),
        col: i % 3 === 0 ? '#FEF08A' : (realm.id === 'lava' ? '#FB923C' : '#334155'),
        life: 0.65 + Math.random() * 0.38,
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
      const ratio = Math.max(0.14, Math.min(0.92, 1 - dist * 1.44));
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
        audio.play('karate_boom', isCrit ? 0.96 : 0.74, isCrit ? 0.95 : 1.12);
        juice.punch(isCrit ? 13 : 7.5, 0, 1, isCrit ? 0.04 : 0.012);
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
      b.vy += 430 * dt;
      b.life -= dt;
      if (b.life <= 0) boulders.splice(i, 1);
    }

    if (phase === 'aim') {
      const speedBoost = 0.72 + power * 0.72;
      power += powerDir * powerSpeed * speedBoost * dt;
      if (power >= 1.0) { power = 1.0; powerDir = -1; }
      else if (power <= 0.04) { power = 0.04; powerDir = 1; }

      // Subtle rhythmic Sword-Qi resonance chime when rising across tiers!
      if (!isFeed && powerDir > 0) {
        const tier = power >= sweetBot ? 3 : power >= 0.60 ? 2 : power >= 0.32 ? 1 : 0;
        if (tier > lastTier) {
          lastTier = tier;
          audio.play('scale_beep', 0.24, 0.88 + tier * 0.16);
        }
      } else if (powerDir < 0) {
        lastTier = 0;
      }
    } else if (phase === 'impact') {
      phaseT += dt;
      const holdDur = isCrit ? 0.20 : 0.08;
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
      const dur = Math.max(0.38, targetCleaves * 0.084);
      const frac = Math.min(1, phaseT / dur);
      beamDepth = frac * targetCleaves;
      const want = Math.min(targetCleaves, Math.ceil(beamDepth));
      while (cleavedCount < want) {
        const pk = peaks[cleavedCount];
        pk.cleaved = true;
        pk.glow = 1.0;
        if (layout) {
          const py = layout.baseY - pk.d * layout.rangeH;
          emitBoulders(layout.cx, py - 24, 1 - pk.d * 0.45, isCrit ? 6 : 3);
        }
        audio.play('stone_crack', 0.62, 0.86 + cleavedCount * 0.06);
        cleavedCount++;
      }
      for (let i = 0; i < cleavedCount; i++) {
        const maxGap = (48 - peaks[i].d * 20) * (isCrit ? 1.28 : 1.0);
        peaks[i].split = Math.min(maxGap, peaks[i].split + 158 * dt);
        peaks[i].glow = Math.max(0, peaks[i].glow - dt * 1.35);
      }
      if (phaseT >= dur + 0.42) {
        phase = 'result';
        phaseT = 0;
        if (isCrit) {
          audio.play('jade_jackpot', 0.92, 1.05);
          if (layout) juice.burst(layout.cx, layout.horizonY + 24, 38, ['#FACC15', '#38BDF8', '#FFFFFF', '#FB923C'], 270, 5.6);
        }
      }
    } else if (phase === 'result') {
      phaseT += dt;
      for (let i = 0; i < cleavedCount; i++) {
        const maxGap = (54 - peaks[i].d * 22) * (isCrit ? 1.28 : 1.0);
        peaks[i].split = Math.min(maxGap, peaks[i].split + 58 * dt);
      }
    }
  }

  function drawMiniPine(ctx, x, y, sc, col) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(x, y - 14 * sc);
    ctx.lineTo(x - 6 * sc, y - 4 * sc);
    ctx.lineTo(x + 6 * sc, y - 4 * sc);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x, y - 9 * sc);
    ctx.lineTo(x - 8 * sc, y + 2 * sc);
    ctx.lineTo(x + 8 * sc, y + 2 * sc);
    ctx.closePath();
    ctx.fill();
  }

  function drawMountainPeak(ctx, pk, cx, baseY, rangeH, w) {
    const d = pk.d;
    const py = baseY - d * rangeH;
    const peakH = (56 + (1 - d) * 38) + Math.sin(pk.seed) * 9;
    const shoulderW = w * (0.64 - d * 0.14);
    const split = pk.split;

    // Rich mineral ink-wash palette interpolation by atmospheric depth
    let colTop;
    let colBot;
    let colRim;
    let mistCol;
    let treeCol;
    if (realm.id === 'lava') {
      const r1 = Math.round(56 + d * 124);
      const g1 = Math.round(18 + d * 52);
      const b1 = Math.round(18 + d * 36);
      colTop = `rgb(${r1}, ${g1}, ${b1})`;
      colBot = `rgb(${Math.min(255, r1 + 28)}, ${Math.min(255, g1 + 22)}, ${Math.min(255, b1 + 16)})`;
      colRim = '#FDBA74';
      mistCol = 'rgba(254, 215, 170, 0.30)';
      treeCol = '#290A08';
    } else if (realm.id === 'snow') {
      const r1 = Math.round(24 + d * 128);
      const g1 = Math.round(52 + d * 130);
      const b1 = Math.round(108 + d * 122);
      colTop = `rgb(${r1}, ${g1}, ${b1})`;
      colBot = `rgb(${Math.min(255, r1 + 38)}, ${Math.min(255, g1 + 42)}, ${Math.min(255, b1 + 34)})`;
      colRim = '#F0F9FF';
      mistCol = 'rgba(224, 242, 254, 0.36)';
      treeCol = '#0F172A';
    } else {
      // Classic Wang Ximeng Qianli Jiangshan mineral blue-green & ochre wash!
      const r1 = Math.round(14 + d * 116);
      const g1 = Math.round(62 + d * 124);
      const b1 = Math.round(78 + d * 114);
      colTop = `rgb(${r1}, ${g1}, ${b1})`;
      colBot = `rgb(${Math.min(255, r1 + 36)}, ${Math.min(255, g1 + 44)}, ${Math.min(255, b1 + 38)})`;
      colRim = '#FEF3C7';
      mistCol = 'rgba(254, 249, 195, 0.34)';
      treeCol = '#064E3B';
    }

    const s1 = Math.sin(pk.seed * 1.4);
    const s2 = Math.cos(pk.seed * 2.1);

    const drawHalf = (side) => {
      ctx.save();
      // Symmetrical outward pivot right at (cx, py)!
      ctx.translate(cx + side * split, py + split * 0.11);
      ctx.rotate(side * (split / 260));
      ctx.translate(-cx, -py);

      const mg = ctx.createLinearGradient(cx, py - peakH, cx, py + 30);
      mg.addColorStop(0, colTop);
      mg.addColorStop(0.75, colBot);
      mg.addColorStop(1, mistCol);
      ctx.fillStyle = mg;

      const x1 = cx + side * (shoulderW * 0.22);
      const y1 = py - peakH * (0.66 + s1 * 0.09);
      const x2 = cx + side * (shoulderW * 0.44);
      const y2 = py - peakH * (0.80 + (side > 0 ? s2 : -s2) * 0.14);
      const x3 = cx + side * (shoulderW * 0.72);
      const y3 = py - peakH * (0.38 - s1 * 0.07);
      const x4 = cx + side * Math.max(w * 0.68, shoulderW * 1.15);
      const y4 = py - peakH * 0.16;

      // Painterly smooth mountain curves (not harsh zigzags!)
      const seamX = split <= 0.1 ? (cx - side * 0.8) : cx;
      ctx.beginPath();
      ctx.moveTo(seamX, py - peakH);
      ctx.quadraticCurveTo(x1 * 0.96 + cx * 0.04, y1, x2, y2);
      ctx.quadraticCurveTo((x2 + x3) * 0.5, y3 - 10, x3, y3);
      ctx.lineTo(x4, y4);
      ctx.lineTo(x4, py + 34);
      ctx.lineTo(seamX, py + 34);
      ctx.closePath();
      ctx.fill();

      // Sunlit golden/snowy mineral ridge glow along crest!
      ctx.strokeStyle = colRim;
      ctx.globalAlpha = 0.50 - d * 0.18;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(seamX, py - peakH);
      ctx.quadraticCurveTo(x1 * 0.96 + cx * 0.04, y1, x2, y2);
      ctx.quadraticCurveTo((x2 + x3) * 0.5, y3 - 10, x3, y3);
      ctx.stroke();
      ctx.globalAlpha = 1;

      // Miniature ink pine trees perched on the nearer mountain ridges (indices 0..4)!
      if (pk.idx <= 4) {
        const sc = 1.0 - pk.idx * 0.14;
        drawMiniPine(ctx, x2, y2 + 2, sc, treeCol);
        drawMiniPine(ctx, x2 + side * 12 * sc, y2 + 6, sc * 0.76, treeCol);
      }

      // Blazing golden-white freshly cleaved canyon wall!
      if (pk.cleaved && split > 1) {
        ctx.strokeStyle = pk.glow > 0.15 ? '#FFFFFF' : '#FEF08A';
        ctx.lineWidth = pk.glow > 0.15 ? 5.2 : 3.0;
        ctx.beginPath();
        ctx.moveTo(cx, py - peakH);
        ctx.lineTo(cx, py + 32);
        ctx.stroke();
      }
      ctx.restore();
    };

    drawHalf(-1);
    drawHalf(1);

    // Flowing silk-like sea-of-clouds ribbon between mountain layers
    const mistG = ctx.createLinearGradient(0, py - 8, 0, py + 24);
    mistG.addColorStop(0, 'rgba(255,255,255,0)');
    mistG.addColorStop(0.55, mistCol);
    mistG.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = mistG;
    ctx.fillRect(0, py - 8, w, 32);

    if (pk.idx % 3 === 1) {
      const drift = Math.sin(t * 0.55 + pk.idx) * 34;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.beginPath();
      ctx.ellipse(cx + drift, py + 12, w * 0.34, 9, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawHeroBlade(ctx, cx, y) {
    ctx.save();
    ctx.translate(cx, y);

    if (isSnapped && phase === 'result') {
      // Hilarious snapped sword + spinning blade tip + dizzy stars!
      ctx.fillStyle = '#94A3B8';
      ctx.beginPath();
      ctx.moveTo(-6, -24); ctx.lineTo(6, -15); ctx.lineTo(4, 18); ctx.lineTo(-4, 18);
      ctx.closePath();
      ctx.fill();
      ctx.save();
      ctx.translate(38, -22);
      ctx.rotate(1.12);
      ctx.fillStyle = '#E2E8F0';
      ctx.beginPath();
      ctx.moveTo(0, -30); ctx.lineTo(7, 8); ctx.lineTo(-7, 8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      // Guard & hilt
      ctx.fillStyle = '#F59E0B';
      roundRectPath(ctx, -18, 16, 36, 7, 3);
      ctx.fill();
      ctx.fillStyle = '#7F1D1D';
      roundRectPath(ctx, -5, 23, 10, 22, 4);
      ctx.fill();
      for (let s = 0; s < 3; s++) {
        const a = t * 5.2 + s * 2.09;
        fillFittedText(ctx, '★', Math.cos(a) * 40, -28 + Math.sin(a) * 11, 20, 15, {
          weight: 900,
          color: '#FACC15',
          strokeColor: '#991B1B',
          strokeWidth: 2.5,
        });
      }
      ctx.restore();
      return;
    }

    // Poised Legendary Xianxia Tang Dao vibrating with sword-qi!
    const vib = phase === 'aim' ? Math.sin(t * 38) * (0.6 + power * 2.8) : 0;
    const tilt = phase === 'cleaving' ? -0.42 : (phase === 'aim' ? -0.08 : 0);
    ctx.translate(vib, 0);
    ctx.rotate(tilt);

    // Blazing Sword-Qi Aura + Crackling Lightning Arcs when power nears `斩天`!
    if (phase === 'aim' && power >= 0.72) {
      const auraA = 0.24 + (power - 0.72) * 1.4;
      const ag = ctx.createRadialGradient(0, -28, 4, 0, -28, 56);
      ag.addColorStop(0, `rgba(254, 240, 138, ${Math.min(0.68, auraA).toFixed(2)})`);
      ag.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.fillStyle = ag;
      ctx.beginPath();
      ctx.ellipse(0, -28, 34, 68, 0, 0, Math.PI * 2);
      ctx.fill();

      // Crackling golden lightning bolts around blade!
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 2;
      for (let b = 0; b < 2; b++) {
        const side = b === 0 ? -1 : 1;
        ctx.beginPath();
        ctx.moveTo(side * 4, -68);
        ctx.lineTo(side * (14 + Math.sin(t * 45 + b) * 6), -40);
        ctx.lineTo(side * (6 + Math.cos(t * 38 + b) * 4), -16);
        ctx.lineTo(side * 12, 8);
        ctx.stroke();
      }
    }

    // Gleaming Brushed-Steel Tang Dao Blade with Fuller Groove
    const bg = ctx.createLinearGradient(-9, -82, 9, 16);
    bg.addColorStop(0, '#FFFFFF');
    bg.addColorStop(0.45, '#E0F2FE');
    bg.addColorStop(0.85, '#94A3B8');
    bg.addColorStop(1, '#64748B');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(0, -84);
    ctx.quadraticCurveTo(12, -38, 8, 16);
    ctx.lineTo(-7, 16);
    ctx.quadraticCurveTo(-5, -38, 0, -84);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = power >= sweetBot ? '#FACC15' : '#334155';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Central fuller groove specular glint
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(1, -70);
    ctx.lineTo(2, 10);
    ctx.stroke();

    // Fluttering Crimson Silk Tassel from Pommel
    const wave = Math.sin(t * 10) * 6;
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 42);
    ctx.quadraticCurveTo(12 + wave * 0.5, 48, 22 + wave, 42 + Math.cos(t * 9) * 3);
    ctx.stroke();

    // Ornate Golden Dragon Tsuba Guard & Wrapped Hilt
    ctx.fillStyle = '#F59E0B';
    roundRectPath(ctx, -22, 14, 44, 8, 4);
    ctx.fill();
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#B91C1C';
    roundRectPath(ctx, -5, 22, 10, 22, 4);
    ctx.fill();
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(0, 44, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function draw(ctx, w, h, safe, opts = {}) {
    const cx = w * 0.5 - 16;
    const baseY = opts.baseY ?? (safe.bottom - 148);
    const horizonY = safe.top + 178;
    const rangeH = Math.max(150, baseY - horizonY);
    const layout = { cx, baseY, horizonY, rangeH };

    // 1. DRAMATIC B&W MANGA INK IMPACT FRAME (`斩！！`) ON MAX CRIT!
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
      fillFittedText(ctx, '斩！！', cx, baseY - 120, 230, 86, {
        weight: 900,
        color: '#FEF08A',
        strokeColor: '#000000',
        strokeWidth: 9,
      });
      return layout;
    }

    // 2. Majestic Xianxia Sky + Sun/Moon Halo + Soft Volumetric God-Rays + Soaring Cranes!
    drawCachedBg(ctx, w, h, realm.sky1, realm.sky3, realm.sky2);

    // Rotating subtle golden god-rays radiating from sun/moon disc
    ctx.save();
    ctx.translate(cx, horizonY - 26);
    ctx.rotate(t * 0.08);
    for (let r = 0; r < 10; r++) {
      ctx.rotate((Math.PI * 2) / 10);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-18, -220);
      ctx.lineTo(18, -220);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255, 251, 235, 0.14)';
      ctx.fill();
    }
    ctx.restore();

    ctx.fillStyle = realm.sun;
    ctx.beginPath();
    ctx.arc(cx, horizonY - 26, 78, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = realm.sunCore;
    ctx.beginPath();
    ctx.arc(cx, horizonY - 26, 48, 0, Math.PI * 2);
    ctx.fill();

    // Distant soaring cranes gliding across the sky
    ctx.strokeStyle = realm.id === 'jade' ? 'rgba(15, 23, 42, 0.45)' : 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 1.8;
    for (let c = 0; c < 3; c++) {
      const bx = ((t * (18 + c * 5) + c * 95) % (w + 80)) - 40;
      const by = safe.top + 82 + c * 18 + Math.sin(t * 3 + c) * 4;
      const fl = Math.sin(t * 6.5 + c * 1.4) * 3.5;
      ctx.beginPath();
      ctx.moveTo(bx - 7, by + fl);
      ctx.quadraticCurveTo(bx - 3, by - 3, bx, by);
      ctx.quadraticCurveTo(bx + 3, by - 3, bx + 7, by + fl);
      ctx.stroke();
    }

    ctx.save();
    juice.applyShake(ctx, w, h);

    // 3. All 12 Painterly Mountain Ranges Back-to-Front!
    for (let i = peaks.length - 1; i >= 0; i--) {
      drawMountainPeak(ctx, peaks[i], cx, baseY, rangeH, w);
    }

    // 4. Blazing Golden Sword-Qi Beam + Crescent Wave Tearing Through Mountains!
    if (phase === 'cleaving' && targetCleaves > 0) {
      const tipD = Math.min(1, beamDepth / Math.max(1, realm.count - 1));
      const tipY = baseY - tipD * rangeH - 48;
      const beamG = ctx.createLinearGradient(cx, baseY + 26, cx, tipY);
      beamG.addColorStop(0, 'rgba(250, 204, 21, 0.25)');
      beamG.addColorStop(0.55, realm.beamCol);
      beamG.addColorStop(1, '#FFFFFF');
      ctx.fillStyle = beamG;
      ctx.beginPath();
      ctx.moveTo(cx - 18, baseY + 24);
      ctx.lineTo(cx + 18, baseY + 24);
      ctx.lineTo(cx + 5, tipY);
      ctx.lineTo(cx - 5, tipY);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.arc(cx, tipY + 18, 32, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
    }

    // 5. Foreground Cliff Ledge & Legendary Tang Dao
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, baseY + 18, w, h - (baseY + 18));
    drawHeroBlade(ctx, cx, baseY - 14);

    // 6. Vertical Sword-Qi Resonance Gauge on Right!
    const gx = Math.min(w - 30, w - 28);
    const gTop = horizonY + 8;
    const gH = Math.max(180, baseY - gTop - 6);
    const gw = 26;

    ctx.fillStyle = '#0F172A';
    roundRectPath(ctx, gx - gw * 0.5, gTop, gw, gH, 13);
    ctx.fill();
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Glowing Gold-White `斩天` Platinum Sweet-Spot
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

    // 7. Flying Boulders + Live Cleave Counter (`劈开 7 座山！`)
    for (let i = 0; i < boulders.length; i++) {
      const b = boulders[i];
      ctx.fillStyle = b.col;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
    }

    if (phase === 'cleaving' && cleavedCount > 0) {
      fillFittedText(ctx, `劈开 ${cleavedCount} 座山！`, cx, horizonY - 14, 220, 34, {
        weight: 900,
        color: '#FEF08A',
        strokeColor: '#0F172A',
        strokeWidth: 5.5,
      });
    }

    juice.draw(ctx);
    ctx.restore();

    // 8. Realm Caption Badge cleanly below hilt
    drawBadge(ctx, w * 0.5, baseY + 58, `${realm.name} · 踩中「斩天」白金线劈穿 12 座！`, {
      bg: 'rgba(15, 23, 42, 0.90)',
      color: '#FEF3C7',
      border: '#F59E0B',
      fontSize: 11.6,
      h: 26,
      padX: 11,
    });

    // 9. Result Banner cleanly at Top
    if (phase === 'result' && outcome) {
      const cardW = Math.min(w - 30, 336);
      const cardY = safe.top + 52;
      ctx.fillStyle = outcome.bg;
      roundRectPath(ctx, w * 0.5 - cardW * 0.5, cardY, cardW, 110, 16);
      ctx.fill();
      ctx.strokeStyle = outcome.border;
      ctx.lineWidth = 2.6;
      ctx.stroke();

      fillFittedText(ctx, outcome.headline, w * 0.5, cardY + 24, cardW - 22, 16.5, { weight: 900, color: '#FFFFFF' });
      fillFittedText(ctx, outcome.bigValue, w * 0.5, cardY + 60, cardW - 22, 34, {
        weight: 900,
        color: outcome.valCol,
        strokeColor: '#0F172A',
        strokeWidth: 4.5,
      });
      fillFittedText(ctx, outcome.sub, w * 0.5, cardY + 92, cardW - 22, 12.2, { weight: 800, color: '#F1F5F9' });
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
      heavenClears = 0;
      startRound();
    },
    getState() {
      return { phase, phaseT, roundNum, bestMountains, heavenClears, realm, outcome, targetCleaves };
    },
  };
}
