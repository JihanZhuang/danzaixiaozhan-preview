/**
 * 《亿万多米诺 · 一指推倒全场》
 * Pure hypnotic ASMR domino chain-reaction catharsis!
 * 140–160 glossy rainbow 3D dominoes arranged in 4 rotating iconic patterns:
 *   1) Rainbow Galaxy Spiral  2) Twin Butterfly Heart  3) Neon Lightning Zig-Zag  4) Sakura Mandala Bloom
 * Tap ONCE -> Golden orb flicks the first domino -> Accelerating rising-pitch musical pentatonic
 * clack-clack-clack wave lights up the entire board and finishes in a massive center firework burst!
 */
import { roundRectPath, fillFittedText, createJuice } from '../../shared/canvas-ui.js';
import { createOneTapAudio } from '../../shared/onetap-audio.js';
import { drawRefreshIcon } from '../../shared/onetap-icons.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

const PATTERNS = [
  { id: 'spiral',  name: '彩虹银河螺旋', tag: '极度舒适' },
  { id: 'heart',   name: '双翼心动连环', tag: '全图点亮' },
  { id: 'zigzag',  name: '闪电千层波浪', tag: '丝滑连击' },
  { id: 'mandala', name: '樱花绽放曼陀罗', tag: '绚丽盛开' },
];

export function createDominoCascadeCore({ isFeed = false } = {}) {
  const audio = createOneTapAudio([
    'domino_clack', 'jade_jackpot', 'base:firework', 'base:pop', 'base:click',
  ]);
  const juice = createJuice();

  let t = 0;
  let roundNum = 0;
  let pat = PATTERNS[0];
  let phase = 'aim'; // 'aim' | 'cascade' | 'result'
  let phaseT = 0;

  let powerPhase = 0;
  let powerNorm = 0.5;
  let maxFallCount = 150;
  let fallenCount = 0;
  let waveCursor = 0;
  let clackAcc = 0;
  let orbProg = 0;
  let outcome = null;

  let dominoes = []; // { x, y, ang, hue, order, fall, sparkDone }
  const rings = [];

  function buildBoard(patId) {
    dominoes = [];
    if (patId === 'spiral') {
      const N = 148;
      for (let i = 0; i < N; i++) {
        const f = i / (N - 1);
        const theta = f * Math.PI * 7.6;
        const r = 0.40 * (1 - f * 0.87);
        const x = 0.5 + Math.cos(theta) * r;
        const y = 0.50 + Math.sin(theta) * r * 0.92;
        dominoes.push({
          x, y,
          ang: theta + Math.PI * 0.5,
          hue: (f * 360) % 360,
          order: i,
          fall: 0,
          sparkDone: false,
        });
      }
    } else if (patId === 'heart') {
      // Twin symmetrical branches starting at top cleft and meeting at bottom tip + inner ring!
      const HALF = 54;
      for (let side of [-1, 1]) {
        for (let i = 0; i < HALF; i++) {
          const f = i / (HALF - 1);
          const a = f * Math.PI;
          const hx = 16 * Math.pow(Math.sin(a), 3) / 18;
          const hy = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 18;
          dominoes.push({
            x: 0.5 + side * hx * 0.44,
            y: 0.49 + hy * 0.40,
            ang: a * side,
            hue: (325 + f * 75) % 360,
            order: i,
            fall: 0,
            sparkDone: false,
          });
        }
      }
      // Inner golden star ring triggered right after!
      for (let i = 0; i < 36; i++) {
        const f = i / 36;
        const a = f * Math.PI * 2;
        dominoes.push({
          x: 0.5 + Math.cos(a) * 0.17,
          y: 0.49 + Math.sin(a) * 0.16,
          ang: a + Math.PI * 0.5,
          hue: (42 + f * 60) % 360,
          order: HALF + Math.floor(i * 0.6),
          fall: 0,
          sparkDone: false,
        });
      }
    } else if (patId === 'zigzag') {
      const ROWS = 8;
      const COLS = 18;
      let idx = 0;
      for (let r = 0; r < ROWS; r++) {
        const dir = r % 2 === 0 ? 1 : -1;
        for (let c = 0; c < COLS; c++) {
          const col = dir === 1 ? c : (COLS - 1 - c);
          const x = 0.12 + (col / (COLS - 1)) * 0.76;
          const y = 0.22 + (r / (ROWS - 1)) * 0.58;
          dominoes.push({
            x, y,
            ang: dir === 1 ? 0 : Math.PI,
            hue: (185 + (idx / (ROWS * COLS)) * 210) % 360,
            order: idx,
            fall: 0,
            sparkDone: false,
          });
          idx++;
        }
      }
    } else {
      // 8-way Sakura Mandala blooming outward from center!
      const RAYS = 8;
      const PER = 19;
      for (let ray = 0; ray < RAYS; ray++) {
        const baseA = (ray / RAYS) * Math.PI * 2;
        for (let step = 0; step < PER; step++) {
          const f = step / (PER - 1);
          const a = baseA + Math.sin(f * Math.PI * 1.4) * 0.28;
          const rad = 0.05 + f * 0.41;
          dominoes.push({
            x: 0.5 + Math.cos(a) * rad,
            y: 0.50 + Math.sin(a) * rad * 0.94,
            ang: a,
            hue: (320 + ray * 14 + f * 75) % 360,
            order: step * 3,
            fall: 0,
            sparkDone: false,
          });
        }
      }
    }
  }

  function startRound() {
    roundNum++;
    pat = PATTERNS[(roundNum - 1) % PATTERNS.length];
    phase = 'aim';
    phaseT = 0;
    powerPhase = Math.random() * Math.PI;
    powerNorm = 0.5;
    fallenCount = 0;
    waveCursor = 0;
    clackAcc = 0;
    orbProg = 0;
    outcome = null;
    rings.length = 0;
    buildBoard(pat.id);
    maxFallCount = dominoes.length;
  }

  function triggerTap() {
    audio.unlock();
    if (phase === 'aim') {
      phase = 'cascade';
      phaseT = 0;
      orbProg = 0;
      // ALWAYS topple at least 85% (super satisfying!), and >=0.72 power clears 100% ALL DOMINOES!
      const isFull = powerNorm >= 0.66;
      const maxOrder = Math.max(...dominoes.map((d) => d.order));
      maxFallCount = isFull ? maxOrder + 1 : Math.floor(maxOrder * (0.82 + powerNorm * 0.16));
      audio.play('base:pop', 0.80, 1.25);
      juice.punch(5, 0, 1, 0);
      return true;
    }
    if (phase === 'result' && phaseT >= 0.42) {
      audio.play('base:click', 0.58, 1.15);
      startRound();
      return true;
    }
    return false;
  }

  function update(dt, layout) {
    const step = Math.min(dt, 0.05);
    t += step;
    juice.update(step);

    for (let i = rings.length - 1; i >= 0; i--) {
      rings[i].r += 240 * step;
      rings[i].a -= 1.6 * step;
      if (rings[i].a <= 0) rings.splice(i, 1);
    }

    if (phase === 'aim') {
      powerPhase += (isFeed ? 2.2 : 3.0) * step;
      powerNorm = 1 - Math.abs(((powerPhase / Math.PI) % 2) - 1);
      if (isFeed && t > 2.2 && phaseT > 1.8) {
        // Auto-demo wave in Feed mode!
        triggerTap();
      }
      phaseT += step;
    } else if (phase === 'cascade') {
      phaseT += step;
      orbProg = Math.min(1, orbProg + step * 5.2);

      const maxOrder = Math.max(...dominoes.map((d) => d.order));
      // Accelerating hypnotic wave speed across ~2.3 seconds!
      const speed = (maxOrder / 2.25) * (0.75 + clamp(phaseT / 1.4, 0, 1) * 0.72);
      waveCursor += speed * step;

      let newlyFallen = 0;
      const bw = layout ? layout.boardW : 350;
      const bx0 = layout ? layout.boardX : 20;
      const by0 = layout ? layout.boardY : 130;

      for (const d of dominoes) {
        if (d.order <= Math.min(waveCursor, maxFallCount)) {
          if (d.fall === 0) newlyFallen++;
          d.fall = Math.min(1, d.fall + step * 6.5);
          if (d.fall >= 0.92 && !d.sparkDone) {
            d.sparkDone = true;
            if (d.order % 9 === 0) {
              const px = bx0 + d.x * bw;
              const py = by0 + d.y * bw;
              juice.burst(px, py, 6, [`hsl(${d.hue},95%,65%)`, '#FFFFFF'], 110, 2.8);
            }
          }
        }
      }

      if (newlyFallen > 0) {
        fallenCount += newlyFallen;
        clackAcc += step;
        if (!isFeed && clackAcc >= 0.036) {
          clackAcc = 0;
          const prog = clamp(fallenCount / dominoes.length, 0, 1);
          // Rising hypnotic pentatonic-feel pitch climb!
          audio.play('domino_clack', 0.62, 0.85 + prog * 1.05);
        }
      }

      if (waveCursor >= maxFallCount + 6) {
        const is100 = fallenCount >= dominoes.length;
        if (isFeed) {
          startRound();
          return;
        }
        phase = 'result';
        phaseT = 0;
        const cx = bx0 + bw * 0.5;
        const cy = by0 + bw * 0.5;
        rings.push({ x: cx, y: cy, r: 16, a: 1.0, col: is100 ? '#FACC15' : '#38BDF8' });
        juice.burst(cx, cy, is100 ? 54 : 30, ['#FACC15', '#F472B6', '#38BDF8', '#4ADE80', '#FFFFFF'], 280, 4.8);
        juice.punch(is100 ? 10 : 6, 0, 1, 0);
        audio.play(is100 ? 'jade_jackpot' : 'base:pop', 0.92, 1.04);
        if (is100) setTimeout(() => audio.play('base:firework', 0.84, 1.02), 140);

        const pct = Math.round((fallenCount / dominoes.length) * 100);
        outcome = {
          val: is100 ? `${fallenCount} 连倒!` : `${pct}%`,
          tag: is100 ? `全图清场 · ${pat.tag}` : `差一点全清 · 再来`,
          col: is100 ? '#FACC15' : '#67E8F9',
        };
      }
    } else if (phase === 'result') {
      phaseT += step;
    }
  }

  function draw(ctx, w, h, safe, opts = {}) {
    const cx = w * 0.5;
    const boardW = Math.min(w - 16, h - safe.top - 195);
    const boardX = (w - boardW) * 0.5;
    const boardY = safe.top + 96 + Math.max(0, (h - safe.top - 220 - boardW) * 0.45);
    const layout = { w, h, boardW, boardX, boardY };

    // 1. LUXURIOUS LUMINOUS STUDIO VELVET-NAVY & SOFT AURORA FLOOR (Makes rainbow dominoes glow!)
    const bg = ctx.createRadialGradient(cx, boardY + boardW * 0.5, 20, cx, h * 0.5, h * 0.72);
    bg.addColorStop(0, '#1E293B');
    bg.addColorStop(0.55, '#0F172A');
    bg.addColorStop(1, '#090D16');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle sleek studio table mat frame
    ctx.save();
    roundRectPath(ctx, boardX - 4, boardY - 4, boardW + 8, boardW + 8, 22);
    ctx.fillStyle = 'rgba(30, 41, 59, 0.52)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();

    ctx.save();
    juice.applyShake(ctx, w, h);

    // 2. RENDER ALL 140–160 3D GLOSSY RAINBOW DOMINOES!
    const tileW = Math.max(7, boardW * 0.024);
    const standH = Math.max(15, boardW * 0.048);

    for (const d of dominoes) {
      const px = boardX + d.x * boardW;
      const py = boardY + d.y * boardW;
      const f = d.fall;

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(d.ang);

      if (f <= 0.01) {
        // Upright crisp 3D glossy domino with soft cast shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
        ctx.fillRect(-tileW * 0.5 + 3, -2, tileW, 7);

        ctx.fillStyle = `hsl(${d.hue}, 88%, 62%)`;
        roundRectPath(ctx, -tileW * 0.5, -standH, tileW, standH, 2.2);
        ctx.fill();
        // Crisp bright top rim highlight
        ctx.fillStyle = `hsl(${d.hue}, 95%, 86%)`;
        ctx.fillRect(-tileW * 0.5 + 1, -standH, tileW - 2, 3);
      } else {
        // Tilting / Fallen glowing domino tile revealing vibrant luminous neon mosaic!
        const flatLen = standH * (0.35 + f * 0.68);
        const lum = 56 + f * 18;
        ctx.fillStyle = `hsl(${d.hue}, 96%, ${lum}%)`;
        if (f > 0.85) {
          ctx.shadowColor = `hsl(${d.hue}, 96%, 60%)`;
          ctx.shadowBlur = 8;
        }
        roundRectPath(ctx, -tileW * 0.5, -standH * (1 - f) - 2, tileW, flatLen, 2.2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.62)';
        ctx.fillRect(-tileW * 0.35, -standH * (1 - f) + 1, tileW * 0.7, 2.5);
      }
      ctx.restore();
    }

    // 3. Starting Golden Launch Orb & Pulsing Sweet-Spot Impulse Ring!
    const first = dominoes[0];
    if (first && (phase === 'aim' || (phase === 'cascade' && orbProg < 1))) {
      const fx = boardX + first.x * boardW;
      const fy = boardY + first.y * boardW;
      const hot = powerNorm >= 0.66;
      const ringR = 14 + (1 - powerNorm) * 28;
      if (phase === 'aim') {
        ctx.strokeStyle = hot ? '#FEF08A' : 'rgba(255,255,255,0.75)';
        ctx.lineWidth = hot ? 4 : 2.4;
        ctx.beginPath(); ctx.arc(fx, fy, ringR, 0, Math.PI * 2); ctx.stroke();
      }
      const ox = fx - Math.cos(first.ang) * (phase === 'aim' ? 24 : 24 * (1 - orbProg));
      const oy = fy - Math.sin(first.ang) * (phase === 'aim' ? 24 : 24 * (1 - orbProg));
      const og = ctx.createRadialGradient(ox - 3, oy - 3, 2, ox, oy, 11);
      og.addColorStop(0, '#FFFFFF'); og.addColorStop(0.45, '#FACC15'); og.addColorStop(1, '#D97706');
      ctx.fillStyle = og;
      ctx.beginPath(); ctx.arc(ox, oy, 10, 0, Math.PI * 2); ctx.fill();
    }

    // Expanding rainbow shockwave rings on clear!
    for (const rg of rings) {
      ctx.strokeStyle = rg.col;
      ctx.globalAlpha = clamp(rg.a, 0, 1);
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = 1;

    juice.draw(ctx);
    ctx.restore();

    // 4. ULTRA-MINIMAL FLOATING COMBO COUNTER / RESULT!
    if (phase === 'cascade') {
      fillFittedText(ctx, `${fallenCount}`, cx, safe.top + 66, 180, 44, {
        weight: 900,
        color: '#FEF08A',
        strokeColor: 'rgba(15, 23, 42, 0.78)',
        strokeWidth: 5,
      });
    } else if (phase === 'result' && outcome) {
      fillFittedText(ctx, outcome.val, cx, safe.top + 64, w - 36, 44, {
        weight: 900,
        color: outcome.col,
        strokeColor: 'rgba(15, 23, 42, 0.80)',
        strokeWidth: 5.5,
      });
      fillFittedText(ctx, outcome.tag, cx, safe.top + 98, w - 36, 15.5, {
        weight: 900,
        color: '#FFFFFF',
      });
    } else {
      fillFittedText(ctx, pat.name, cx, safe.top + 68, w - 40, 23, {
        weight: 900,
        color: '#FFFFFF',
      });
    }

    const btnCy = opts.btnCy ?? (safe.bottom - 52);
    if (!isFeed) {
      if (phase === 'aim') {
        const hot = powerNorm >= 0.66;
        ctx.save();
        ctx.shadowColor = hot ? 'rgba(250, 204, 21, 0.75)' : 'rgba(56, 189, 248, 0.55)';
        ctx.shadowBlur = hot ? 26 : 18;
        ctx.fillStyle = hot ? '#F59E0B' : '#0284C7';
        ctx.beginPath(); ctx.arc(cx, btnCy, hot ? 37 : 34, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2.6; ctx.stroke();
        ctx.restore();
        fillFittedText(ctx, '推倒', cx, btnCy + 1, 56, 22, { weight: 900, color: '#FFFFFF' });
      } else if (phase === 'result' && phaseT >= 0.42) {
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
    getState() { return { phase, phaseT, roundNum, pat: pat.id, fallenCount, total: dominoes.length, outcome }; },
  };
}
