/**
 * 《一刀切开现实 · 雪山裂界》
 * Full-bleed National Geographic snow-mountain photograph that literally SHEARS IN TWO
 * along a blazing golden blade cut when you tap at resonance — sliding wide open to expose
 * photorealistic surreal worlds hidden behind reality:
 * - 1–3 座: Matcha Mille-Crepe Cake cross-section (万物皆可切蛋糕!)
 * - 4–7 座: Giant curious Ginger Cat staring straight into the torn sky!
 * - 8–11 座: Dazzling Floating Golden Celestial Palace!
 * - 12 座: Cosmic Outer Space with Full Moon & Sunglasses Bunny flashing peace sign!
 */
import { fillFittedText, createJuice } from '../../shared/canvas-ui.js';
import { createOneTapAudio } from '../../shared/onetap-audio.js';
import { drawRefreshIcon } from '../../shared/onetap-icons.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

const REVEALS = {
  cake: { src: './assets/reveal_cake.jpg', tag: '居然是抹茶蛋糕', col: '#86EFAC' },
  cat: { src: './assets/reveal_cat.jpg', tag: '巨猫贴脸偷看', col: '#FDBA74' },
  temple: { src: './assets/reveal_temple.jpg', tag: '云海仙宫现世', col: '#FDE047' },
  moon: { src: './assets/reveal_moon.jpg', tag: '劈到月球墨镜兔', col: '#FEF08A' },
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
  let phase = 'aim'; // 'aim' | 'impact' | 'splitting' | 'result'
  let phaseT = 0;

  let ringPhase = 0.65 * Math.PI;
  let ringSpeed = 2.4;
  let ringErr = 0.5;
  let lastChime = -1;

  let targetCleaves = 0;
  let shownCount = 0;
  let splitAmt = 0; // 0 (intact photo) -> 1 (fully parted reality rift!)
  let slashLineAlpha = 0;
  let impactFlash = 0;
  let isSnapped = false;
  let revealKey = 'cake';
  let bestMountains = 0;
  let outcome = null;

  const shards = [];

  function startRound() {
    roundNum++;
    phase = 'aim';
    phaseT = 0;
    ringPhase = (0.45 + Math.random() * 0.6) * Math.PI;
    ringSpeed = isFeed ? 2.2 : Math.min(3.5, 2.35 + (roundNum - 1) * 0.14);
    ringErr = 0.5;
    lastChime = -1;
    targetCleaves = 0;
    shownCount = 0;
    splitAmt = 0;
    slashLineAlpha = 0;
    impactFlash = 0;
    isSnapped = false;
    outcome = null;
    shards.length = 0;
  }

  function emitShards(cx, h) {
    for (let i = 0; i < 40; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      shards.push({
        x: cx + (Math.random() - 0.5) * 14,
        y: 80 + Math.random() * (h - 180),
        vx: side * (70 + Math.random() * 200),
        vy: -80 - Math.random() * 140,
        r: 2.5 + Math.random() * 5,
        col: i % 3 === 0 ? '#FEF08A' : '#FFFFFF',
        life: 0.75 + Math.random() * 0.55,
      });
    }
  }

  function evaluateSlash() {
    isSnapped = false;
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
      impactFlash = targetCleaves === 12 ? 1.0 : 0.65;
      slashLineAlpha = 1.0;
      audio.play('karate_boom', targetCleaves === 12 ? 0.96 : 0.82, targetCleaves === 12 ? 0.94 : 1.08);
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
        audio.play('scale_beep', 0.26, 1.24);
      }
    } else if (phase === 'impact') {
      phaseT += step;
      if (phaseT >= (targetCleaves === 12 ? 0.18 : 0.11)) {
        impactFlash = 0;
        if (isSnapped) {
          phase = 'result';
          phaseT = 0;
          if (layout) juice.burst(layout.w * 0.5, layout.h * 0.36, 16, ['#E2E8F0', '#94A3B8', '#FEF08A'], 130, 3.5);
        } else {
          phase = 'splitting';
          phaseT = 0;
          if (layout) emitShards(layout.w * 0.5, layout.h);
          audio.play('stone_crack', 0.78, 0.92);
        }
      }
    } else if (phase === 'splitting') {
      phaseT += step;
      const dur = 0.78;
      const frac = clamp(phaseT / dur, 0, 1);
      // Smooth elastic rift parting!
      splitAmt = 1 - Math.pow(1 - frac, 3);
      const nextC = Math.min(targetCleaves, Math.max(1, Math.ceil(frac * targetCleaves)));
      if (nextC > shownCount) {
        shownCount = nextC;
        audio.play('stone_crack', 0.48, 0.88 + shownCount * 0.055);
      }
      slashLineAlpha = Math.max(0, 1 - frac * 1.6);

      if (phaseT >= dur) {
        phase = 'result';
        phaseT = 0;
        if (targetCleaves === 12) {
          audio.play('jade_jackpot', 0.94, 1.05);
          setTimeout(() => audio.play('base:firework', 0.82, 1.0), 160);
        } else if (targetCleaves >= 4) {
          audio.play('jade_jackpot', 0.80, 1.04);
        } else {
          audio.play('base:giggle', 0.75, 1.06);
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

  function draw(ctx, w, h, safe, opts = {}) {
    const cx = w * 0.5;
    const layout = { w, h };

    // 1. B&W HIGH-CONTRAST MANGA SLASH FLASH (`斩`)!
    if (impactFlash > 0.5) {
      ctx.fillStyle = '#090D16';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#FFFFFF';
      for (let i = 0; i < 28; i++) {
        const a = (i / 28) * Math.PI * 2;
        ctx.lineWidth = i % 3 === 0 ? 5 : 2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * 32, h * 0.45 + Math.sin(a) * 32);
        ctx.lineTo(cx + Math.cos(a) * 520, h * 0.45 + Math.sin(a) * 520);
        ctx.stroke();
      }
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(cx - 10, 0, 20, h);
      fillFittedText(ctx, '斩', cx, h * 0.44, 180, 96, { weight: 900, color: '#FEF08A', strokeColor: '#000000', strokeWidth: 9 });
      return layout;
    }

    ctx.save();
    juice.applyShake(ctx, w, h);

    // 2. SURREAL PHOTOREALISTIC DIMENSION REVEALED BEHIND THE TORN MOUNTAIN PHOTO!!
    if ((phase === 'splitting' || phase === 'result') && !isSnapped) {
      const rImg = revealImgs[revealKey];
      const revealZoom = 1.0 + Math.sin(t * 1.2) * 0.025 + (1 - splitAmt) * 0.14;
      drawCover(ctx, rImg, w, h, revealZoom);
    }

    // 3. FULL-BLEED NATIONAL GEOGRAPHIC SNOW MOUNTAIN PHOTOGRAPH (Intact OR Symmetrically Sheared Apart!!)
    const slidePx = splitAmt * (w * 0.34);
    const rotRad = splitAmt * 0.14;
    const pivotY = h * 0.88;

    if (splitAmt <= 0.005) {
      // Intact breathtaking snow mountain vista
      drawCover(ctx, mountainImg, w, h, 1.02 + Math.sin(t * 0.7) * 0.01);
      // Tiny comical dull scratch notch on snow peak if `0 座` whiff!
      if (isSnapped && phase === 'result') {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cx - 8, h * 0.35); ctx.lineTo(cx + 2, h * 0.38); ctx.lineTo(cx - 4, h * 0.40);
        ctx.stroke();
      }
    } else {
      // LEFT TORN HALF pivoting symmetrically outward from base with molten gold edge!
      ctx.save();
      ctx.translate(cx - slidePx, pivotY);
      ctx.rotate(-rotRad);
      ctx.translate(-cx, -pivotY);
      ctx.beginPath();
      ctx.rect(-80, -80, cx + 80, h + 160);
      ctx.clip();
      drawCover(ctx, mountainImg, w, h, 1.02);
      ctx.restore();

      ctx.save();
      ctx.translate(cx - slidePx, pivotY);
      ctx.rotate(-rotRad);
      ctx.translate(-cx, -pivotY);
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 4.5;
      ctx.shadowColor = '#F59E0B';
      ctx.shadowBlur = 16;
      ctx.beginPath(); ctx.moveTo(cx, -40); ctx.lineTo(cx, h + 40); ctx.stroke();
      ctx.restore();

      // RIGHT TORN HALF pivoting symmetrically outward from base with molten gold edge!
      ctx.save();
      ctx.translate(cx + slidePx, pivotY);
      ctx.rotate(rotRad);
      ctx.translate(-cx, -pivotY);
      ctx.beginPath();
      ctx.rect(cx, -80, w - cx + 80, h + 160);
      ctx.clip();
      drawCover(ctx, mountainImg, w, h, 1.02);
      ctx.restore();

      ctx.save();
      ctx.translate(cx + slidePx, pivotY);
      ctx.rotate(rotRad);
      ctx.translate(-cx, -pivotY);
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 4.5;
      ctx.shadowColor = '#F59E0B';
      ctx.shadowBlur = 16;
      ctx.beginPath(); ctx.moveTo(cx, -40); ctx.lineTo(cx, h + 40); ctx.stroke();
      ctx.restore();
    }

    // Blazing vertical slash flash line (cleanly fades out on both cleave & miss!)
    if (slashLineAlpha > 0.02) {
      ctx.fillStyle = `rgba(254, 240, 138, ${slashLineAlpha.toFixed(3)})`;
      ctx.fillRect(cx - 8 * slashLineAlpha, 0, 16 * slashLineAlpha, h);
    }

    // 4. Minimalist Golden Resonance Ring centered cleanly over the Snow Peak (ZERO redundant text!)
    if (phase === 'aim') {
      const ry = h * 0.42;
      const targetR = 44;
      const pulseR = targetR + ringErr * 84;
      const inSweet = ringErr <= 0.16;

      // Subtle glowing core ring
      ctx.save();
      if (inSweet) {
        ctx.shadowColor = '#FEF08A';
        ctx.shadowBlur = 22;
      }
      ctx.strokeStyle = inSweet ? '#FFFFFF' : 'rgba(250, 204, 21, 0.94)';
      ctx.lineWidth = inSweet ? 5.5 : 3.2;
      ctx.beginPath(); ctx.arc(cx, ry, targetR, 0, Math.PI * 2); ctx.stroke();

      // Contracting rhythm ring
      ctx.strokeStyle = inSweet ? '#FEF08A' : 'rgba(255, 255, 255, 0.88)';
      ctx.lineWidth = inSweet ? 7 : 3.6;
      ctx.beginPath(); ctx.arc(cx, ry, pulseR, 0, Math.PI * 2); ctx.stroke();

      // Crisp 4-point star glint at bullseye center
      const sr = inSweet ? 14 : 8;
      ctx.fillStyle = inSweet ? '#FFFFFF' : '#FEF08A';
      ctx.beginPath();
      ctx.moveTo(cx, ry - sr); ctx.lineTo(cx + sr * 0.28, ry - sr * 0.28);
      ctx.lineTo(cx + sr, ry); ctx.lineTo(cx + sr * 0.28, ry + sr * 0.28);
      ctx.lineTo(cx, ry + sr); ctx.lineTo(cx - sr * 0.28, ry + sr * 0.28);
      ctx.lineTo(cx - sr, ry); ctx.lineTo(cx - sr * 0.28, ry - sr * 0.28);
      ctx.closePath(); ctx.fill();
      ctx.restore();

      // Razor vertical aim hairline hinting the cut right down the mountain!
      ctx.strokeStyle = inSweet ? 'rgba(254, 240, 138, 0.78)' : 'rgba(255, 255, 255, 0.28)';
      ctx.lineWidth = inSweet ? 2.5 : 1.2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath(); ctx.moveTo(cx, safe.top + 48); ctx.lineTo(cx, h - 90); ctx.stroke();
      ctx.setLineDash([]);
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

    // 5. ULTRA-MINIMAL FLOATING RESULT COUNTER (ZERO BOXES, ZERO ESSAYS!)
    if (phase === 'splitting' && shownCount > 0) {
      fillFittedText(ctx, `${shownCount} 座`, cx, safe.top + 82, 200, 48, {
        weight: 900,
        color: '#FEF08A',
        strokeColor: 'rgba(15, 23, 42, 0.75)',
        strokeWidth: 6,
      });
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
