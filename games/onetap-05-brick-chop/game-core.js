/**
 * 《一刀斩破次元 · 居合劈山》
 * Demon Slayer × Makoto Shinkai animated Iaido mountain-slicing spectacle:
 * - Living twilight-sunrise anime mountain vista with drifting sakura petals, lake shimmer, & vibrating foreground katana!
 * - Tap once -> Pure B&W Ukiyo-e Impact Flash (`一闪!`) -> High-speed CHAIN-CLEAVE RUSH slicing through
 *   layered mountain ridges one-by-one (`1 座 -> 2 座 -> ... -> 12 座!`) with rising shockwaves!
 * - Final peak physically shears apart down a blazing molten-gold rift to expose luminous animated anime dimensions:
 *   1-3 座: Ghibli Matcha Mille-Crepe Cake (居然是抹茶蛋糕)
 *   4-7 座: Colossal Curious Anime Ginger Cat (巨猫贴脸偷看)
 *   8-11 座: Golden Floating Celestial Sky Palace with drifting lanterns (云海仙宫现世)
 *   12 座: Cosmic Full Moon & Sunglasses Bunny with shooting stars & fireworks (劈到月球墨镜兔)
 */
import { fillFittedText, createJuice } from '../../shared/canvas-ui.js';
import { createOneTapAudio } from '../../shared/onetap-audio.js';
import { drawRefreshIcon } from '../../shared/onetap-icons.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

const REVEALS = {
  cake:   { src: './assets/reveal_cake.jpg',   tag: '居然是抹茶蛋糕', col: '#86EFAC' },
  cat:    { src: './assets/reveal_cat.jpg',    tag: '巨猫贴脸偷看',   col: '#FDBA74' },
  temple: { src: './assets/reveal_temple.jpg', tag: '云海仙宫现世',   col: '#FDE047' },
  moon:   { src: './assets/reveal_moon.jpg',   tag: '劈到月球墨镜兔', col: '#FEF08A' },
};

export function createBrickChopCore({ isFeed = false } = {}) {
  const audio = createOneTapAudio([
    'karate_boom', 'stone_crack', 'ouch_bonk', 'jade_jackpot',
    'scale_beep', 'slowmo_whoosh', 'base:rocket', 'base:firework', 'base:giggle', 'base:click',
  ]);
  const juice = createJuice();

  const mountainImg = typeof Image !== 'undefined' ? new Image() : null;
  if (mountainImg) mountainImg.src = './assets/mountain_bg.jpg';

  const revealImgs = {};
  if (typeof Image !== 'undefined') {
    for (const [k, v] of Object.entries(REVEALS)) {
      const im = new Image();
      im.src = v.src;
      revealImgs[k] = im;
    }
  }

  let t = 0;
  let roundNum = 0;
  let phase = 'aim'; // 'aim' | 'impact' | 'rush' | 'splitting' | 'result'
  let phaseT = 0;

  let ringPhase = 0.65 * Math.PI;
  let ringSpeed = 2.45;
  let ringErr = 0.5;
  let lastChime = -1;

  let targetCleaves = 1;
  let shownCount = 0;
  let rushPeakT = 0;
  let splitAmt = 0;
  let slashLineAlpha = 0;
  let impactFlash = 0;
  let bladeDraw = 0; // 0 (sheathed charging) -> 1 (drawn slash flash)
  let revealKey = 'cake';
  let bestMountains = 0;
  let outcome = null;

  const petals = [];
  const shards = [];
  const lanterns = [];

  for (let i = 0; i < 18; i++) {
    petals.push({ x: Math.random(), y: Math.random(), vx: 0.08 + Math.random() * 0.12, vy: 0.04 + Math.random() * 0.07, sz: 4 + Math.random() * 4.5, rot: Math.random() * 6 });
  }
  for (let i = 0; i < 14; i++) {
    lanterns.push({ x: 0.18 + Math.random() * 0.64, y: 0.25 + Math.random() * 0.72, vy: 0.04 + Math.random() * 0.05, r: 4 + Math.random() * 4, p: Math.random() * 6 });
  }

  function startRound() {
    roundNum++;
    phase = 'aim';
    phaseT = 0;
    ringPhase = (0.45 + Math.random() * 0.6) * Math.PI;
    ringSpeed = isFeed ? 2.2 : Math.min(3.55, 2.40 + (roundNum - 1) * 0.14);
    ringErr = 0.5;
    lastChime = -1;
    targetCleaves = 1;
    shownCount = 0;
    rushPeakT = 0;
    splitAmt = 0;
    slashLineAlpha = 0;
    impactFlash = 0;
    bladeDraw = 0;
    outcome = null;
    shards.length = 0;
  }

  function emitShards(cx, h, count = 36) {
    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      shards.push({
        x: cx + (Math.random() - 0.5) * 16,
        y: 80 + Math.random() * (h - 180),
        vx: side * (80 + Math.random() * 230),
        vy: -90 - Math.random() * 150,
        r: 2.5 + Math.random() * 5,
        col: i % 3 === 0 ? '#FEF08A' : i % 3 === 1 ? '#FDBA74' : '#FFFFFF',
        life: 0.70 + Math.random() * 0.55,
      });
    }
  }

  function evaluateSlash() {
    if (ringErr <= 0.16) {
      targetCleaves = 12;
      revealKey = 'moon';
    } else if (ringErr <= 0.38) {
      const f = clamp(1 - (ringErr - 0.16) / 0.22, 0, 1);
      targetCleaves = Math.round(8 + f * 3); // 8..11
      revealKey = 'temple';
    } else if (ringErr <= 0.68) {
      const f = clamp(1 - (ringErr - 0.38) / 0.30, 0, 1);
      targetCleaves = Math.round(4 + f * 3); // 4..7
      revealKey = 'cat';
    } else {
      const f = clamp(1 - (ringErr - 0.68) / 0.32, 0, 1);
      targetCleaves = Math.max(1, Math.round(1 + f * 2)); // 1..3
      revealKey = 'cake';
    }

    if (!isFeed && targetCleaves > bestMountains) bestMountains = targetCleaves;
    const rv = REVEALS[revealKey];
    outcome = { val: `${targetCleaves} 座`, tag: rv.tag, col: rv.col };
  }

  function triggerTap() {
    audio.unlock();
    if (phase === 'aim') {
      evaluateSlash();
      phase = 'impact';
      phaseT = 0;
      bladeDraw = 1.0;
      impactFlash = 1.0;
      slashLineAlpha = 1.0;
      audio.play('karate_boom', targetCleaves === 12 ? 0.96 : 0.84, targetCleaves === 12 ? 0.94 : 1.08);
      juice.punch(targetCleaves === 12 ? 14 : 9, 0, 1, 0.03);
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

    const windMul = phase === 'aim' ? (1 + (1 - ringErr) * 2.2) : 2.5;
    for (const p of petals) {
      p.x += p.vx * windMul * step;
      p.y += p.vy * step;
      p.rot += 2.6 * step;
      if (p.x > 1.08) { p.x = -0.06; p.y = Math.random() * 0.85; }
      if (p.y > 1.05) { p.y = -0.05; p.x = Math.random(); }
    }
    for (const l of lanterns) {
      l.y -= l.vy * step;
      if (l.y < -0.05) { l.y = 1.05; l.x = 0.18 + Math.random() * 0.64; }
    }
    for (let i = shards.length - 1; i >= 0; i--) {
      const s = shards[i];
      s.x += s.vx * step; s.y += s.vy * step; s.vy += 420 * step; s.life -= step;
      if (s.life <= 0) shards.splice(i, 1);
    }

    if (phase === 'aim') {
      ringPhase += ringSpeed * step;
      ringErr = Math.abs(((ringPhase / Math.PI) % 2) - 1);
      if (!isFeed && ringErr <= 0.16 && t - lastChime > 0.35) {
        lastChime = t;
        audio.play('scale_beep', 0.28, 1.28);
      }
    } else if (phase === 'impact') {
      phaseT += step;
      if (phaseT >= (targetCleaves === 12 ? 0.17 : 0.11)) {
        impactFlash = 0;
        if (targetCleaves > 1) {
          phase = 'rush';
          phaseT = 0;
          shownCount = 1;
          rushPeakT = 0;
          if (layout) emitShards(layout.w * 0.5, layout.h, 20);
          audio.play('stone_crack', 0.72, 0.90);
        } else {
          phase = 'splitting';
          phaseT = 0;
          shownCount = 1;
          if (layout) emitShards(layout.w * 0.5, layout.h, 36);
          audio.play('stone_crack', 0.78, 0.94);
        }
      }
    } else if (phase === 'rush') {
      // High-speed Demon Slayer chain-cleave rushing through mountain ridges `1 -> targetCleaves`!
      phaseT += step;
      const rushDur = Math.min(0.86, 0.24 + (targetCleaves - 1) * 0.055);
      const frac = clamp(phaseT / rushDur, 0, 1);
      const nextC = Math.min(targetCleaves, Math.max(1, Math.ceil(frac * targetCleaves)));
      rushPeakT = (frac * (targetCleaves - 1)) % 1;
      if (nextC > shownCount) {
        shownCount = nextC;
        audio.play('stone_crack', 0.52, 0.88 + shownCount * 0.055);
        juice.punch(4.5, 0, 1, 0);
        if (layout) emitShards(layout.w * 0.5, layout.h, 8);
      }
      if (phaseT >= rushDur) {
        phase = 'splitting';
        phaseT = 0;
        shownCount = targetCleaves;
        if (layout) emitShards(layout.w * 0.5, layout.h, 40);
        audio.play('karate_boom', 0.82, 1.06);
        juice.punch(9, 0, 1, 0);
      }
    } else if (phase === 'splitting') {
      phaseT += step;
      const dur = 0.68;
      const frac = clamp(phaseT / dur, 0, 1);
      splitAmt = 1 - Math.pow(1 - frac, 3);
      slashLineAlpha = Math.max(0, 1 - frac * 1.7);

      if (phaseT >= dur) {
        phase = 'result';
        phaseT = 0;
        if (targetCleaves === 12) {
          audio.play('jade_jackpot', 0.96, 1.05);
          setTimeout(() => audio.play('base:firework', 0.84, 1.0), 160);
          if (layout) juice.burst(layout.w * 0.5, layout.h * 0.42, 42, ['#FEF08A', '#F472B6', '#38BDF8', '#FFFFFF'], 260, 5);
        } else if (targetCleaves >= 4) {
          audio.play('jade_jackpot', 0.82, 1.04);
        } else {
          audio.play('base:giggle', 0.78, 1.06);
        }
      }
    } else if (phase === 'result') {
      phaseT += step;
      if (slashLineAlpha > 0) slashLineAlpha = Math.max(0, slashLineAlpha - step * 4.5);
    }
  }

  function drawCover(ctx, img, w, h, zoom = 1.0) {
    if (!img || !img.complete || img.naturalWidth === 0) {
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(0, 0, w, h);
      return;
    }
    const s = Math.max(w / img.naturalWidth, h / img.naturalHeight) * zoom;
    const dw = img.naturalWidth * s;
    const dh = img.naturalHeight * s;
    ctx.drawImage(img, (w - dw) * 0.5, (h - dh) * 0.5, dw, dh);
  }

  function drawChargingKatana(ctx, w, h, safe, inSweet) {
    // Gleaming stylized samurai katana resting horizontally at bottom-left, trembling with golden Iaido aura!
    const vib = (1 - ringErr) * 3.2;
    const kx = w * 0.5 + Math.sin(t * 62) * vib;
    const ky = safe.bottom - 118 + Math.cos(t * 54) * vib * 0.6;

    ctx.save();
    ctx.translate(kx, ky);
    ctx.rotate(-0.08);

    // Subtle glowing blade energy sheath aura
    if (inSweet || ringErr < 0.35) {
      ctx.strokeStyle = inSweet ? '#FFFFFF' : 'rgba(254, 240, 138, 0.75)';
      ctx.shadowColor = '#F59E0B';
      ctx.shadowBlur = inSweet ? 22 : 12;
      ctx.lineWidth = inSweet ? 5 : 2.5;
      ctx.beginPath(); ctx.moveTo(-110, 0); ctx.lineTo(135, -3); ctx.stroke();
    }

    // Gleaming silver-white katana blade (right side of guard)
    const bg = ctx.createLinearGradient(-20, -6, 132, 4);
    bg.addColorStop(0, '#E2E8F0');
    bg.addColorStop(0.55, '#FFFFFF');
    bg.addColorStop(1, '#FEF08A');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(-26, -4.5);
    ctx.lineTo(126, -3.5);
    ctx.lineTo(138, 0);
    ctx.lineTo(122, 3.5);
    ctx.lineTo(-26, 4.5);
    ctx.closePath();
    ctx.fill();

    // Ornate golden tsuba (handguard)
    ctx.fillStyle = '#F59E0B';
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.ellipse(-28, 0, 5.5, 16, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    // Wrapped crimson-black tsuka (hilt) on left
    ctx.fillStyle = '#1E1B4B';
    ctx.fillRect(-102, -5.5, 72, 11);
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 2.2;
    for (let x = -94; x <= -38; x += 12) {
      ctx.beginPath(); ctx.moveTo(x, -5); ctx.lineTo(x + 6, 5); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + 6, -5); ctx.lineTo(x, 5); ctx.stroke();
    }
    ctx.restore();
  }

  function drawChainRushPeaks(ctx, w, h) {
    // High-speed anime silhouette mountain ridges cleaving open one after another during 'rush'!
    const cx = w * 0.5;
    const p = rushPeakT;
    const sc = 0.65 + p * 1.15;
    const sep = Math.pow(p, 1.6) * (w * 0.42);
    const alpha = clamp(1 - Math.max(0, (p - 0.72) / 0.28), 0, 1);

    ctx.save();
    ctx.globalAlpha = alpha * 0.86;
    // Left cleaved peak flying left
    ctx.save();
    ctx.translate(cx - sep, h * 0.66);
    ctx.rotate(-p * 0.22);
    ctx.fillStyle = '#1E1B4B';
    ctx.beginPath();
    ctx.moveTo(0, -190 * sc);
    ctx.lineTo(-170 * sc, 150 * sc);
    ctx.lineTo(0, 150 * sc);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#FEF08A'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, -190 * sc); ctx.lineTo(0, 150 * sc); ctx.stroke();
    ctx.restore();

    // Right cleaved peak flying right
    ctx.save();
    ctx.translate(cx + sep, h * 0.66);
    ctx.rotate(p * 0.22);
    ctx.fillStyle = '#312E81';
    ctx.beginPath();
    ctx.moveTo(0, -190 * sc);
    ctx.lineTo(170 * sc, 150 * sc);
    ctx.lineTo(0, 150 * sc);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#FEF08A'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, -190 * sc); ctx.lineTo(0, 150 * sc); ctx.stroke();
    ctx.restore();

    // Anime radial speed lines rushing forward!
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.45)';
    ctx.lineWidth = 2.2;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + t * 0.5;
      const r0 = 70 + ((t * 500 + i * 40) % 140);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r0, h * 0.46 + Math.sin(a) * r0);
      ctx.lineTo(cx + Math.cos(a) * (r0 + 75), h * 0.46 + Math.sin(a) * (r0 + 75));
      ctx.stroke();
    }
    ctx.restore();
  }

  function draw(ctx, w, h, safe, opts = {}) {
    const cx = w * 0.5;
    const layout = { w, h };

    // 1. PURE B&W HIGH-CONTRAST UKIYO-E / DEMON SLAYER IMPACT FRAME (`一闪!`)!
    if (impactFlash > 0.5) {
      ctx.fillStyle = '#090D16';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#FFFFFF';
      for (let i = 0; i < 32; i++) {
        const a = (i / 32) * Math.PI * 2;
        ctx.lineWidth = i % 3 === 0 ? 5.5 : 2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * 30, h * 0.45 + Math.sin(a) * 30);
        ctx.lineTo(cx + Math.cos(a) * 540, h * 0.45 + Math.sin(a) * 540);
        ctx.stroke();
      }
      // Blazing curved katana crescent + vertical cleave beam
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(cx - 11, 0, 22, h);
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 8;
      ctx.beginPath(); ctx.arc(cx, h * 0.46, 140, -0.7, 0.7); ctx.stroke();
      fillFittedText(ctx, '斩', cx, h * 0.44, 180, 98, { weight: 900, color: '#FEF08A', strokeColor: '#000000', strokeWidth: 9 });
      return layout;
    }

    ctx.save();
    juice.applyShake(ctx, w, h);

    // 2. SURREAL ANIME DIMENSION REVEALED BEHIND THE TORN MOUNTAIN REALITY!!
    if (phase === 'splitting' || phase === 'result') {
      const rImg = revealImgs[revealKey];
      const revealZoom = 1.02 + Math.sin(t * 1.4) * 0.025 + (1 - splitAmt) * 0.14;
      drawCover(ctx, rImg, w, h, revealZoom);

      // Living animated overlay matching the revealed anime dimension!
      if (revealKey === 'temple' || revealKey === 'moon') {
        for (const l of lanterns) {
          const lx = l.x * w + Math.sin(t * 1.8 + l.p) * 10;
          const ly = l.y * h;
          ctx.fillStyle = revealKey === 'moon' ? 'rgba(254, 240, 138, 0.85)' : 'rgba(251, 191, 36, 0.88)';
          ctx.beginPath(); ctx.arc(lx, ly, l.r * (revealKey === 'moon' ? 0.55 : 1), 0, Math.PI * 2); ctx.fill();
        }
      }
    }

    // 3. MAKOTO SHINKAI ANIME SNOW MOUNTAIN VISTA (Intact, Rushing, OR Symmetrically Sheared Open!!)
    const slidePx = splitAmt * (w * 0.34);
    const rotRad = splitAmt * 0.14;
    const pivotY = h * 0.88;

    if (splitAmt <= 0.005) {
      const rushZoom = phase === 'rush' ? (1.02 + Math.min(0.28, phaseT * 0.42)) : (1.02 + Math.sin(t * 0.7) * 0.01);
      drawCover(ctx, mountainImg, w, h, rushZoom);

      // Animated shimmering lake water sparkles in bottom third!
      if (phase === 'aim') {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
        for (let i = 0; i < 8; i++) {
          const rx = w * (0.15 + ((i * 0.11 + t * 0.03) % 0.72));
          const ry = h * (0.72 + (i % 4) * 0.055);
          const rw = 14 + Math.sin(t * 4 + i * 2) * 8;
          ctx.fillRect(rx - rw * 0.5, ry, rw, 1.8);
        }
      }

      if (phase === 'rush') {
        drawChainRushPeaks(ctx, w, h);
      }
    } else {
      // LEFT TORN HALF swinging smoothly outward from base with blazing molten gold rim!
      ctx.save();
      ctx.translate(cx - slidePx, pivotY);
      ctx.rotate(-rotRad);
      ctx.translate(-cx, -pivotY);
      ctx.beginPath(); ctx.rect(-80, -80, cx + 80, h + 160); ctx.clip();
      drawCover(ctx, mountainImg, w, h, 1.02);
      ctx.restore();

      ctx.save();
      ctx.translate(cx - slidePx, pivotY);
      ctx.rotate(-rotRad);
      ctx.translate(-cx, -pivotY);
      ctx.strokeStyle = '#FEF08A'; ctx.lineWidth = 4.8;
      ctx.shadowColor = '#F59E0B'; ctx.shadowBlur = 18;
      ctx.beginPath(); ctx.moveTo(cx, -40); ctx.lineTo(cx, h + 40); ctx.stroke();
      ctx.restore();

      // RIGHT TORN HALF swinging smoothly outward from base with blazing molten gold rim!
      ctx.save();
      ctx.translate(cx + slidePx, pivotY);
      ctx.rotate(rotRad);
      ctx.translate(-cx, -pivotY);
      ctx.beginPath(); ctx.rect(cx, -80, w - cx + 80, h + 160); ctx.clip();
      drawCover(ctx, mountainImg, w, h, 1.02);
      ctx.restore();

      ctx.save();
      ctx.translate(cx + slidePx, pivotY);
      ctx.rotate(rotRad);
      ctx.translate(-cx, -pivotY);
      ctx.strokeStyle = '#FEF08A'; ctx.lineWidth = 4.8;
      ctx.shadowColor = '#F59E0B'; ctx.shadowBlur = 18;
      ctx.beginPath(); ctx.moveTo(cx, -40); ctx.lineTo(cx, h + 40); ctx.stroke();
      ctx.restore();
    }

    // Drifting glowing anime sakura petals across the mountain valley!
    for (const p of petals) {
      ctx.save();
      ctx.translate(p.x * w, p.y * h);
      ctx.rotate(p.rot);
      ctx.fillStyle = 'rgba(254, 215, 226, 0.85)';
      ctx.beginPath(); ctx.ellipse(0, 0, p.sz, p.sz * 0.45, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // Blazing vertical slash flash beam
    if (slashLineAlpha > 0.02) {
      ctx.fillStyle = `rgba(254, 240, 138, ${slashLineAlpha.toFixed(3)})`;
      ctx.fillRect(cx - 8 * slashLineAlpha, 0, 16 * slashLineAlpha, h);
    }

    // 4. Minimalist Golden Iaido Resonance Ring + Charging Katana in Foreground!
    if (phase === 'aim') {
      const ry = h * 0.40;
      const targetR = 44;
      const pulseR = targetR + ringErr * 84;
      const inSweet = ringErr <= 0.16;

      ctx.save();
      if (inSweet) { ctx.shadowColor = '#FEF08A'; ctx.shadowBlur = 24; }
      ctx.strokeStyle = inSweet ? '#FFFFFF' : 'rgba(250, 204, 21, 0.94)';
      ctx.lineWidth = inSweet ? 5.5 : 3.2;
      ctx.beginPath(); ctx.arc(cx, ry, targetR, 0, Math.PI * 2); ctx.stroke();

      ctx.strokeStyle = inSweet ? '#FEF08A' : 'rgba(255, 255, 255, 0.88)';
      ctx.lineWidth = inSweet ? 7 : 3.6;
      ctx.beginPath(); ctx.arc(cx, ry, pulseR, 0, Math.PI * 2); ctx.stroke();

      // 4-point samurai glint star at center
      const sr = inSweet ? 15 : 8;
      ctx.fillStyle = inSweet ? '#FFFFFF' : '#FEF08A';
      ctx.beginPath();
      ctx.moveTo(cx, ry - sr); ctx.lineTo(cx + sr * 0.28, ry - sr * 0.28);
      ctx.lineTo(cx + sr, ry); ctx.lineTo(cx + sr * 0.28, ry + sr * 0.28);
      ctx.lineTo(cx, ry + sr); ctx.lineTo(cx - sr * 0.28, ry + sr * 0.28);
      ctx.lineTo(cx - sr, ry); ctx.lineTo(cx - sr * 0.28, ry - sr * 0.28);
      ctx.closePath(); ctx.fill();
      ctx.restore();

      ctx.strokeStyle = inSweet ? 'rgba(254, 240, 138, 0.78)' : 'rgba(255, 255, 255, 0.28)';
      ctx.lineWidth = inSweet ? 2.5 : 1.2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath(); ctx.moveTo(cx, safe.top + 48); ctx.lineTo(cx, h - 140); ctx.stroke();
      ctx.setLineDash([]);

      // Vibrating anime katana charging in lower foreground!
      if (!isFeed) drawChargingKatana(ctx, w, h, safe, inSweet);
    }

    // Flying snow/gold rift shards
    for (const s of shards) {
      ctx.fillStyle = s.col;
      ctx.globalAlpha = clamp(s.life, 0, 1);
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    juice.draw(ctx);
    ctx.restore();

    // 5. ULTRA-MINIMAL FLOATING RESULT COUNTER!
    if ((phase === 'rush' || phase === 'splitting') && shownCount > 0) {
      const pop = 1 + Math.sin(t * 28) * 0.06;
      ctx.save();
      ctx.translate(cx, safe.top + 84);
      ctx.scale(pop, pop);
      fillFittedText(ctx, `${shownCount} 座!`, 0, 0, 220, 52, {
        weight: 900,
        color: '#FEF08A',
        strokeColor: 'rgba(15, 23, 42, 0.78)',
        strokeWidth: 6.5,
      });
      ctx.restore();
    } else if (phase === 'result' && outcome) {
      const topY = safe.top + 76;
      fillFittedText(ctx, outcome.val, cx, topY, w - 40, 52, {
        weight: 900,
        color: outcome.col,
        strokeColor: 'rgba(15, 23, 42, 0.78)',
        strokeWidth: 6,
      });
      fillFittedText(ctx, outcome.tag, cx, topY + 38, w - 40, 18, {
        weight: 900,
        color: '#FFFFFF',
        strokeColor: 'rgba(15, 23, 42, 0.74)',
        strokeWidth: 3.5,
      });
    }

    // Minimalist bottom circular action button (Detail only)
    const btnCy = opts.btnCy ?? (safe.bottom - 52);
    if (!isFeed) {
      if (phase === 'aim') {
        ctx.save();
        ctx.shadowColor = 'rgba(245, 158, 11, 0.55)';
        ctx.shadowBlur = 22;
        ctx.fillStyle = '#F59E0B';
        ctx.beginPath(); ctx.arc(cx, btnCy, 34, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.88)'; ctx.lineWidth = 2.4; ctx.stroke();
        ctx.restore();
        fillFittedText(ctx, '斩', cx, btnCy + 1, 44, 28, { weight: 900, color: '#FFFFFF' });
      } else if (phase === 'result' && phaseT >= 0.45) {
        ctx.save();
        ctx.shadowColor = 'rgba(16, 185, 129, 0.55)';
        ctx.shadowBlur = 18;
        ctx.fillStyle = '#10B981';
        ctx.beginPath(); ctx.arc(cx, btnCy, 32, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        drawRefreshIcon(ctx, cx, btnCy, 13, '#FFFFFF', 3.4);
      }
    }

    return layout;
  }

  startRound();

  return {
    audio,
    update,
    draw,
    triggerTap,
    reset() { roundNum = 0; startRound(); },
    getState() { return { phase, phaseT, roundNum, bestMountains, outcome }; },
  };
}
