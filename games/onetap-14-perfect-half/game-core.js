import { drawCachedBg, roundRectPath, fillFittedText } from '../../shared/canvas-ui.js';
import { createOneTapAudio } from '../../shared/onetap-audio.js';

const STORAGE_KEY = 'perfect_half_stats_v1';
const GLOBAL_AVG = 78.5;

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const lerp = (a, b, t) => a + (b - a) * t;
const easeOutCubic = (x) => 1 - Math.pow(1 - clamp(x, 0, 1), 3);

// 8 Tactile Minimalist ASMR Objects (crisp & soft categories, distinct inner cross-sections!)
const ASMR_OBJECTS = [
  {
    id: 'watermelon', name: '冰镇西瓜', icon: '🍉', sfx: 'slice_crisp', shape: 'ellipse',
    wScale: 1.0, hScale: 0.90, wobble: 0.06,
    particleColors: ['#EF4444', '#FCA5A5', '#1F2937', '#BBF7D0'],
    accent: '#E11D48',
  },
  {
    id: 'butter', name: '冰黄油块', icon: '🧈', sfx: 'slice_soft', shape: 'block',
    wScale: 0.96, hScale: 0.72, wobble: 0.04,
    particleColors: ['#FDE68A', '#FEF3C7', '#F59E0B'],
    accent: '#D97706',
  },
  {
    id: 'matcha', name: '抹茶千层', icon: '🍰', sfx: 'slice_soft', shape: 'block',
    wScale: 0.92, hScale: 0.86, wobble: 0.08,
    particleColors: ['#4D7C0F', '#84CC16', '#FEFCE8', '#ECFCCB'],
    accent: '#4D7C0F',
  },
  {
    id: 'soap', name: '蜜桃香皂', icon: '🧼', sfx: 'slice_soft', shape: 'pill',
    wScale: 0.96, hScale: 0.76, wobble: 0.05,
    particleColors: ['#FDA4AF', '#FFE4E6', '#FB7185', '#FFFFFF'],
    accent: '#F43F5E',
  },
  {
    id: 'pudding', name: '焦糖布丁', icon: '🍮', sfx: 'slice_soft', shape: 'ellipse',
    wScale: 0.92, hScale: 0.88, wobble: 0.16,
    particleColors: ['#FBBF24', '#92400E', '#FEF3C7', '#D97706'],
    accent: '#B45309',
  },
  {
    id: 'cheese', name: '切达芝士', icon: '🧀', sfx: 'slice_crisp', shape: 'block',
    wScale: 0.94, hScale: 0.78, wobble: 0.04,
    particleColors: ['#F59E0B', '#FCD34D', '#FEF08A'],
    accent: '#D97706',
  },
  {
    id: 'salmon', name: '厚切三文鱼', icon: '🍣', sfx: 'slice_soft', shape: 'pill',
    wScale: 1.0, hScale: 0.74, wobble: 0.09,
    particleColors: ['#FB7185', '#FDBA74', '#FFF7ED'],
    accent: '#EA580C',
  },
  {
    id: 'toast', name: '黄金吐司', icon: '🍞', sfx: 'slice_crisp', shape: 'block',
    wScale: 0.94, hScale: 0.88, wobble: 0.05,
    particleColors: ['#D97706', '#FDE68A', '#FEF9C3', '#B45309'],
    accent: '#B45309',
  },
];

// Exact geometric left-area fraction for normalized cut offset u in [-0.46, +0.46]
function computeLeftFraction(u, shape) {
  const c = clamp(u * 2, -0.94, 0.94); // [-1, 1] across half-width
  if (shape === 'ellipse') {
    // True integral of vertical chord across unit circle/ellipse:
    return clamp(0.5 + (Math.asin(c) + c * Math.sqrt(Math.max(0, 1 - c * c))) / Math.PI, 0.03, 0.97);
  }
  if (shape === 'pill') {
    // Smooth stadium blend (85% linear + 15% elliptical shoulder)
    const lin = 0.5 + u;
    const ell = 0.5 + (Math.asin(c) + c * Math.sqrt(Math.max(0, 1 - c * c))) / Math.PI;
    return clamp(lin * 0.82 + ell * 0.18, 0.04, 0.96);
  }
  return clamp(0.5 + u, 0.04, 0.96);
}

function scoreFromError(errPct) {
  // 0.00% -> 100.00, 0.5% -> 98.7, 2.0% -> 94.6, 5.0% -> 85.8, 12.0% -> 64.0
  const raw = 100 - Math.pow(errPct, 1.04) * 2.65;
  return clamp(Math.round(raw * 100) / 100, 0, 100);
}

function percentileFromScore(sc) {
  // Realistic smooth bell-curve percentile centered at GLOBAL_AVG (78.5 = ~50%)
  const z = (sc - GLOBAL_AVG) / 10.5;
  const p = 100 / (1 + Math.exp(-z * 1.65));
  return clamp(Math.round(p * 10) / 10, 1.2, 99.9);
}

function tierFromScore(sc) {
  if (sc >= 98.5) return { code: 'S+', label: '50:50 刀神', color: '#059669', bg: '#D1FAE5', border: '#34D399' };
  if (sc >= 95.0) return { code: 'S', label: '强迫症福音', color: '#0D9488', bg: '#CCFBF1', border: '#2DD4BF' };
  if (sc >= 88.0) return { code: 'A', label: '稳准狠', color: '#D97706', bg: '#FEF3C7', border: '#FBBF24' };
  if (sc >= 76.0) return { code: 'B', label: '差一点点', color: '#EA580C', bg: '#FFEDD5', border: '#FB923C' };
  return { code: 'C', label: '切歪啦', color: '#DC2626', bg: '#FEE2E2', border: '#F87171' };
}

function loadStats() {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.best === 'number' && Array.isArray(parsed.history)) {
      return parsed;
    }
  } catch (_) {}
  return null;
}

function saveStats(st) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      best: st.best,
      cuts: st.cuts,
      streak: st.streak,
      sumScore: st.sumScore,
      history: st.history.slice(-8),
    }));
  } catch (_) {}
}

export function createPerfectHalfCore(opts = {}) {
  const isFeed = Boolean(opts.isFeed);
  const audio = createOneTapAudio(
    ['slice_crisp', 'slice_soft', 'score_perfect', 'score_good', 'pop_next'],
    './assets/',
  );

  const saved = (!isFeed && loadStats()) || null;
  let bestScore = saved ? saved.best : 0;
  let totalCuts = saved ? (saved.cuts || 0) : 0;
  let streak90 = saved ? (saved.streak || 0) : 0;
  let sumScore = saved ? (saved.sumScore || 0) : 0;
  let history = saved ? saved.history.slice(-5) : [];

  let t = 0;
  let phase = 'aim'; // 'aim' | 'result'
  let phaseT = 0;
  let objIdx = 0;
  let enterT = 1; // 0 -> 1 object slide-in animation

  // Blade motion: smooth periodic sweep across [-0.41, +0.41] with gentle linear central zone
  let sweepPhase = -0.8;
  let sweepSpeed = 1.48;
  let bladeNorm = 0; // [-0.41, +0.41]

  // Result state
  let cutNorm = 0;
  let leftPct = 50;
  let rightPct = 50;
  let errPct = 0;
  let lastScore = 0;
  let lastPercentile = 50;
  let isNewBest = false;
  let prevBest = 0;
  let scoreSoundPlayed = false;

  // Game-feel & VFX
  let hitStop = 0;
  let shakeMag = 0;
  let knifeDrop = 0; // 0 = poised above, 1 = sliced down onto board
  let slashFlash = 0;
  const particles = [];

  // Feed auto-demo timer
  let feedAutoTimer = 1.15;

  function currentObj() {
    return ASMR_OBJECTS[objIdx % ASMR_OBJECTS.length];
  }

  function nextObj() {
    return ASMR_OBJECTS[(objIdx + 1) % ASMR_OBJECTS.length];
  }

  function computeBladeNorm(ph) {
    // Triangle-sine hybrid: smooth turnarounds at edges + crisp steady glide through center!
    const s = Math.sin(ph);
    const softened = s * 0.72 + Math.asin(s) * (2 / Math.PI) * 0.28;
    return softened * 0.41;
  }

  function spawnSliceParticles(obj, cutX, objCy, objH) {
    particles.length = 0;
    const count = obj.sfx === 'slice_crisp' ? 20 : 14;
    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const py = objCy + (Math.random() - 0.5) * objH * 0.84;
      particles.push({
        x: cutX + side * (2 + Math.random() * 6),
        y: py,
        vx: side * (55 + Math.random() * 140),
        vy: -75 - Math.random() * 150,
        r: obj.sfx === 'slice_crisp' ? (2.2 + Math.random() * 3.0) : (2.8 + Math.random() * 3.4),
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 9,
        color: obj.particleColors[i % obj.particleColors.length],
        life: 0.65 + Math.random() * 0.35,
        maxLife: 1.0,
        kind: obj.id === 'watermelon' && i % 4 === 0 ? 'seed' : (obj.sfx === 'slice_soft' ? 'curl' : 'crumb'),
      });
    }
  }

  function executeSlice(overrideNorm = null, layout = null) {
    if (phase !== 'aim') return;
    const obj = currentObj();
    cutNorm = typeof overrideNorm === 'number' ? clamp(overrideNorm, -0.42, 0.42) : bladeNorm;
    bladeNorm = cutNorm;

    const lFrac = computeLeftFraction(cutNorm, obj.shape);
    leftPct = Math.round(lFrac * 1000) / 10;
    rightPct = Math.round((100 - leftPct) * 10) / 10;
    errPct = Math.round(Math.abs(lFrac * 100 - 50) * 100) / 100;
    lastScore = scoreFromError(errPct);
    lastPercentile = percentileFromScore(lastScore);

    prevBest = bestScore;
    isNewBest = !isFeed && (totalCuts === 0 || lastScore > bestScore);
    if (!isFeed) {
      totalCuts++;
      sumScore += lastScore;
      if (lastScore > bestScore) bestScore = lastScore;
      if (lastScore >= 90) streak90++;
      else streak90 = 0;
      history.push({ score: lastScore, icon: obj.icon, leftPct, rightPct });
      if (history.length > 5) history.shift();
      saveStats({ best: bestScore, cuts: totalCuts, streak: streak90, sumScore, history });
    }

    phase = 'result';
    phaseT = 0;
    knifeDrop = 1.0;
    slashFlash = 1.0;
    hitStop = 0.036;
    shakeMag = lastScore >= 95 ? 5.5 : 3.5;
    scoreSoundPlayed = false;

    const cx = layout ? layout.cx : 195;
    const objW = layout ? layout.objW : 210;
    const objH = layout ? layout.objH : 120;
    const objCy = layout ? layout.objCy : 270;
    spawnSliceParticles(obj, cx + cutNorm * objW, objCy, objH);

    if (!isFeed) {
      audio.play(obj.sfx, 0.86, 0.96 + Math.random() * 0.08);
    }
  }

  function advanceNextObject() {
    objIdx = (objIdx + 1) % ASMR_OBJECTS.length;
    phase = 'aim';
    phaseT = 0;
    enterT = 0;
    knifeDrop = 0;
    slashFlash = 0;
    particles.length = 0;
    // Slight organic variation in blade speed & starting edge so each cut feels fresh
    sweepSpeed = 1.38 + Math.min(0.46, streak90 * 0.07) + (objIdx % 3) * 0.09;
    sweepPhase = (objIdx % 2 === 0 ? -1.15 : 1.15);
    bladeNorm = computeBladeNorm(sweepPhase);
    if (!isFeed) audio.play('pop_next', 0.65, 0.98 + Math.random() * 0.08);
  }

  function triggerTap(pt, layout) {
    audio.unlock();
    if (phase === 'aim') {
      executeSlice(null, layout);
      return true;
    }
    if (phase === 'result' && phaseT >= 0.36) {
      advanceNextObject();
      return true;
    }
    return false;
  }

  function reset() {
    objIdx = 0;
    phase = 'aim';
    phaseT = 0;
    enterT = 0;
    knifeDrop = 0;
    slashFlash = 0;
    particles.length = 0;
    sweepPhase = -1.0;
    sweepSpeed = 1.48;
    bladeNorm = computeBladeNorm(sweepPhase);
  }

  function update(dt, layout) {
    const step = Math.min(dt, 0.05);
    t += step;

    if (hitStop > 0) {
      hitStop = Math.max(0, hitStop - step);
      return;
    }

    if (enterT < 1) enterT = Math.min(1, enterT + step * 4.4);
    if (shakeMag > 0) shakeMag = Math.max(0, shakeMag - step * 26);
    if (slashFlash > 0) slashFlash = Math.max(0, slashFlash - step * 4.8);

    if (phase === 'aim') {
      phaseT += step;
      sweepPhase += step * sweepSpeed;
      bladeNorm = computeBladeNorm(sweepPhase);

      if (isFeed) {
        feedAutoTimer -= step;
        if (feedAutoTimer <= 0 && Math.abs(bladeNorm) < 0.035) {
          executeSlice(bladeNorm * 0.45, layout);
          feedAutoTimer = 1.55;
        }
      }
    } else if (phase === 'result') {
      phaseT += step;
      if (phaseT > 0.14) {
        knifeDrop = Math.max(0, knifeDrop - step * 5.2);
      }
      if (!isFeed && !scoreSoundPlayed && phaseT >= 0.16) {
        scoreSoundPlayed = true;
        if (lastScore >= 92) {
          audio.play('score_perfect', 0.80, lastScore >= 98.5 ? 1.06 : 1.0);
        } else {
          audio.play('score_good', 0.68, lastScore >= 80 ? 1.02 : 0.88);
        }
      }
      if (isFeed && phaseT >= 1.55) {
        advanceNextObject();
        feedAutoTimer = 0.72;
      }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= step;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.vy += 460 * step;
      p.x += p.vx * step;
      p.y += p.vy * step;
      p.rot += p.vrot * step;
    }
  }

  // ==================== TACTILE ASMR OBJECT RENDERERS ====================

  function traceObjectSilhouette(ctx, obj, x, y, w, h) {
    if (obj.shape === 'ellipse') {
      ctx.beginPath();
      ctx.ellipse(x + w * 0.5, y + h * 0.5, w * 0.5, h * 0.5, 0, 0, Math.PI * 2);
      ctx.closePath();
    } else if (obj.shape === 'pill') {
      roundRectPath(ctx, x, y, w, h, h * 0.44);
    } else {
      roundRectPath(ctx, x, y, w, h, 18);
    }
  }

  function drawObjectExterior(ctx, obj, x, y, w, h) {
    const cx = x + w * 0.5;
    const cy = y + h * 0.5;
    ctx.save();
    traceObjectSilhouette(ctx, obj, x, y, w, h);
    ctx.clip();

    if (obj.id === 'watermelon') {
      // Deep lush watermelon rind gradient + organic dark emerald stripes
      const g = ctx.createRadialGradient(cx - w * 0.14, cy - h * 0.22, w * 0.08, cx, cy, w * 0.62);
      g.addColorStop(0, '#4ADE80');
      g.addColorStop(0.55, '#16A34A');
      g.addColorStop(1, '#14532D');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, w, h);

      // Wavy dark tiger stripes
      ctx.strokeStyle = 'rgba(6, 78, 59, 0.72)';
      ctx.lineWidth = 9;
      ctx.lineCap = 'round';
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath();
        const sx = cx + i * (w * 0.145);
        ctx.moveTo(sx - 6, y - 8);
        ctx.bezierCurveTo(sx + 10, cy - h * 0.18, sx - 10, cy + h * 0.18, sx + 4, y + h + 8);
        ctx.stroke();
      }
      // Subtle top dew highlight
      const hi = ctx.createRadialGradient(cx - w * 0.16, cy - h * 0.24, 2, cx - w * 0.16, cy - h * 0.24, w * 0.34);
      hi.addColorStop(0, 'rgba(255,255,255,0.42)');
      hi.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = hi;
      ctx.fillRect(x, y, w, h);
    } else if (obj.id === 'butter') {
      const g = ctx.createLinearGradient(x, y, x, y + h);
      g.addColorStop(0, '#FEF9C3');
      g.addColorStop(0.45, '#FDE68A');
      g.addColorStop(1, '#F59E0B');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, w, h);
      // Soft chilled top bevel plane
      roundRectPath(ctx, x + 7, y + 7, w - 14, h * 0.56, 12);
      ctx.fillStyle = 'rgba(255, 253, 240, 0.52)';
      ctx.fill();
      // Subtle embossed butter measurement notches
      ctx.strokeStyle = 'rgba(217, 119, 6, 0.20)';
      ctx.lineWidth = 1.5;
      for (let i = 1; i <= 3; i++) {
        const bx = x + (w * i) / 4;
        ctx.beginPath(); ctx.moveTo(bx, y + 8); ctx.lineTo(bx, y + 20); ctx.stroke();
      }
    } else if (obj.id === 'matcha') {
      // Rich velvety Kyoto matcha-dusted mille crepe block
      const g = ctx.createLinearGradient(x, y, x, y + h);
      g.addColorStop(0, '#84CC16');
      g.addColorStop(0.55, '#65A30D');
      g.addColorStop(1, '#3F6212');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, w, h);
      // Side crepe layers peeking along lower edge
      const layersY = y + h * 0.68;
      for (let ly = layersY; ly < y + h; ly += 6) {
        ctx.fillStyle = Math.floor((ly - layersY) / 6) % 2 === 0 ? '#FEFCE8' : '#A3E635';
        ctx.fillRect(x, ly, w, 3);
      }
      // Fine velvety matcha powder speckles on top
      ctx.fillStyle = 'rgba(236, 252, 203, 0.32)';
      for (let i = 0; i < 26; i++) {
        const px = x + ((i * 37) % Math.max(10, Math.floor(w - 16))) + 8;
        const py = y + ((i * 23) % Math.max(10, Math.floor(h * 0.58))) + 6;
        ctx.beginPath(); ctx.arc(px, py, 1.5 + (i % 2), 0, Math.PI * 2); ctx.fill();
      }
      // Cute minimalist cream dollop + mint dot off-top-edge
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      roundRectPath(ctx, x + 10, y + 8, w - 20, h * 0.54, 12);
      ctx.fill();
    } else if (obj.id === 'soap') {
      // Translucent botanical pastel peach soap bar
      const g = ctx.createLinearGradient(x, y, x + w * 0.4, y + h);
      g.addColorStop(0, '#FFE4E6');
      g.addColorStop(0.5, '#FDA4AF');
      g.addColorStop(1, '#FB7185');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, w, h);
      // Recessed inner botanical stamp border
      roundRectPath(ctx, x + 14, y + 12, w - 28, h - 24, (h - 24) * 0.44);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.52)';
      ctx.lineWidth = 2;
      ctx.stroke();
      // Glossy top pearl sheen
      ctx.fillStyle = 'rgba(255,255,255,0.34)';
      ctx.beginPath();
      ctx.ellipse(cx - w * 0.14, y + h * 0.24, w * 0.26, h * 0.11, -0.06, 0, Math.PI * 2);
      ctx.fill();
    } else if (obj.id === 'pudding') {
      // Plump golden custard pudding with glossy dark-amber caramel glaze!
      const g = ctx.createRadialGradient(cx, cy + h * 0.12, w * 0.1, cx, cy, w * 0.58);
      g.addColorStop(0, '#FEF3C7');
      g.addColorStop(0.65, '#FDE047');
      g.addColorStop(1, '#EAB308');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, w, h);

      // Glossy caramel cap dripping gracefully across upper dome
      const cg = ctx.createRadialGradient(cx - w * 0.1, cy - h * 0.18, 4, cx, cy - h * 0.12, w * 0.44);
      cg.addColorStop(0, '#B45309');
      cg.addColorStop(0.6, '#78350F');
      cg.addColorStop(1, '#451A03');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.ellipse(cx, cy - h * 0.06, w * 0.36, h * 0.30, 0, 0, Math.PI * 2);
      ctx.fill();
      // 3 caramel drips
      for (const dx of [-0.24, 0.04, 0.24]) {
        ctx.beginPath();
        ctx.ellipse(cx + w * dx, cy + h * 0.16, w * 0.07, h * 0.11, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      // Mirror caramel gloss highlight
      ctx.fillStyle = 'rgba(255,255,255,0.48)';
      ctx.beginPath();
      ctx.ellipse(cx - w * 0.14, cy - h * 0.16, w * 0.14, h * 0.06, -0.25, 0, Math.PI * 2);
      ctx.fill();
    } else if (obj.id === 'cheese') {
      // Artisan golden cheddar / Swiss block with sculpted holes
      const g = ctx.createLinearGradient(x, y, x, y + h);
      g.addColorStop(0, '#FDE047');
      g.addColorStop(0.55, '#FACC15');
      g.addColorStop(1, '#D97706');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, w, h);
      const holes = [
        [0.20, 0.34, 13], [0.76, 0.30, 11], [0.35, 0.72, 9],
        [0.64, 0.68, 12], [0.84, 0.66, 8], [0.16, 0.70, 7],
      ];
      for (const [fx, fy, r] of holes) {
        const hx = x + w * fx, hy = y + h * fy;
        ctx.fillStyle = 'rgba(180, 83, 9, 0.36)';
        ctx.beginPath(); ctx.arc(hx, hy, r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(254, 249, 195, 0.42)';
        ctx.beginPath(); ctx.arc(hx + 1.5, hy + 2, r * 0.72, 0, Math.PI * 2); ctx.fill();
      }
    } else if (obj.id === 'salmon') {
      // Lush coral sashimi block with crisp diagonal white marbling stripes
      const g = ctx.createLinearGradient(x, y, x, y + h);
      g.addColorStop(0, '#FF8A65');
      g.addColorStop(0.55, '#F97316');
      g.addColorStop(1, '#EA580C');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, w, h);

      ctx.strokeStyle = 'rgba(255, 247, 237, 0.78)';
      ctx.lineWidth = 4.2;
      for (let sx = x - h; sx < x + w + h; sx += 20) {
        ctx.beginPath();
        ctx.moveTo(sx, y + h + 6);
        ctx.quadraticCurveTo(sx + h * 0.45, cy, sx + h * 0.82, y - 6);
        ctx.stroke();
      }
      // Glossy fresh sashimi sheen
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.beginPath();
      ctx.ellipse(cx - w * 0.1, y + h * 0.25, w * 0.32, h * 0.11, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Golden Japanese Shokupan toast loaf
      const g = ctx.createLinearGradient(x, y, x, y + h);
      g.addColorStop(0, '#D97706');
      g.addColorStop(0.28, '#B45309');
      g.addColorStop(1, '#92400E');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, w, h);
      // Warm soft ivory inner top highlight
      roundRectPath(ctx, x + 8, y + 8, w - 16, h - 16, 13);
      const ig = ctx.createLinearGradient(x, y + 8, x, y + h - 8);
      ig.addColorStop(0, '#FEF3C7');
      ig.addColorStop(1, '#FDE68A');
      ctx.fillStyle = ig;
      ctx.fill();
      // Subtle toasted crust glow
      roundRectPath(ctx, x + 8, y + 8, w - 16, h - 16, 13);
      ctx.strokeStyle = '#B45309';
      ctx.lineWidth = 6;
      ctx.stroke();
    }

    ctx.restore();

    // Clean warm crisp outer rim
    ctx.save();
    traceObjectSilhouette(ctx, obj, x, y, w, h);
    ctx.strokeStyle = 'rgba(62, 47, 32, 0.20)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }

  // Draw the freshly revealed 3D inner cross-section face right along the cut plane!
  function drawCutCrossSection(ctx, obj, edgeX, y, h, side, depth) {
    // side = -1 (right edge of left half, faces right) | +1 (left edge of right half, faces left)
    const dir = -side; // extrudes inward toward gap slightly for crisp 3D depth!
    const faceW = depth;
    const fx = dir > 0 ? edgeX : (edgeX - faceW);

    // For ellipse/pill, compute true chord height at cut plane!
    const halfH = h * 0.5;
    const cy = y + halfH;
    const u = clamp(cutNorm * 2, -0.92, 0.92);
    const chordScale = obj.shape === 'ellipse'
      ? Math.sqrt(Math.max(0.18, 1 - u * u))
      : (obj.shape === 'pill' ? clamp(1 - Math.max(0, Math.abs(u) - 0.65) * 0.65, 0.45, 1) : 0.96);
    const ch = h * chordScale;
    const cyTop = cy - ch * 0.5;

    ctx.save();
    ctx.beginPath();
    ctx.ellipse(edgeX, cy, Math.max(3, faceW * 0.85), ch * 0.5, 0, 0, Math.PI * 2);
    ctx.clip();

    if (obj.id === 'watermelon') {
      // Lush outer rind -> pale white pith -> vibrant ruby red juicy watermelon flesh + black seeds!
      ctx.fillStyle = '#15803D';
      ctx.fillRect(edgeX - faceW, cyTop, faceW * 2, ch);
      ctx.fillStyle = '#ECFCCB';
      ctx.beginPath(); ctx.ellipse(edgeX, cy, faceW * 0.72, ch * 0.45, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#EF4444';
      ctx.beginPath(); ctx.ellipse(edgeX, cy, faceW * 0.58, ch * 0.39, 0, 0, Math.PI * 2); ctx.fill();
      // Glossy watermelon seeds
      ctx.fillStyle = '#1F2937';
      for (const dy of [-0.20, 0.02, 0.22]) {
        ctx.beginPath(); ctx.ellipse(edgeX + dir * 1.5, cy + ch * dy, 1.8, 3.0, 0.2, 0, Math.PI * 2); ctx.fill();
      }
    } else if (obj.id === 'matcha') {
      // Alternating ivory cream & matcha green crepe stripes!
      ctx.fillStyle = '#FEFCE8';
      ctx.fillRect(edgeX - faceW, cyTop, faceW * 2, ch);
      const bands = 9;
      for (let i = 0; i < bands; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#65A30D' : '#FEFCE8';
        ctx.fillRect(edgeX - faceW, cyTop + (ch * i) / bands, faceW * 2, ch / bands + 0.5);
      }
    } else if (obj.id === 'butter') {
      ctx.fillStyle = '#FEF9C3';
      ctx.fillRect(edgeX - faceW, cyTop, faceW * 2, ch);
    } else if (obj.id === 'soap') {
      ctx.fillStyle = '#FFE4E6';
      ctx.fillRect(edgeX - faceW, cyTop, faceW * 2, ch);
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.fillRect(edgeX - faceW * 0.2, cyTop + ch * 0.1, faceW * 0.4, ch * 0.8);
    } else if (obj.id === 'pudding') {
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(edgeX - faceW, cyTop, faceW * 2, ch);
      ctx.fillStyle = '#92400E';
      ctx.fillRect(edgeX - faceW, cyTop, faceW * 2, ch * 0.24);
    } else if (obj.id === 'cheese') {
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(edgeX - faceW, cyTop, faceW * 2, ch);
      ctx.fillStyle = 'rgba(217, 119, 6, 0.35)';
      ctx.beginPath(); ctx.arc(edgeX, cy - ch * 0.12, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(edgeX, cy + ch * 0.16, 4.2, 0, Math.PI * 2); ctx.fill();
    } else if (obj.id === 'salmon') {
      ctx.fillStyle = '#FB7185';
      ctx.fillRect(edgeX - faceW, cyTop, faceW * 2, ch);
      ctx.strokeStyle = 'rgba(255,255,255,0.82)';
      ctx.lineWidth = 2;
      for (let dy = -0.3; dy <= 0.32; dy += 0.2) {
        ctx.beginPath(); ctx.moveTo(edgeX - faceW, cy + ch * dy); ctx.lineTo(edgeX + faceW, cy + ch * (dy + 0.08)); ctx.stroke();
      }
    } else {
      // Toast: golden crust rim + fluffy warm cream interior
      ctx.fillStyle = '#B45309';
      ctx.fillRect(edgeX - faceW, cyTop, faceW * 2, ch);
      ctx.fillStyle = '#FFFBEB';
      ctx.beginPath(); ctx.ellipse(edgeX, cy, faceW * 0.65, ch * 0.43, 0, 0, Math.PI * 2); ctx.fill();
    }

    ctx.restore();

    // Subtle crisp edge shadow/highlight
    ctx.save();
    ctx.strokeStyle = 'rgba(62, 47, 32, 0.22)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(edgeX, cy, Math.max(3, faceW * 0.85), ch * 0.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function drawChefKnife(ctx, bladeX, boardY, objTop, objBot, drop) {
    // Sleek minimalist brushed-steel Santoku blade + warm walnut handle positioned vertically above cut line!
    const knifeTipY = lerp(objTop - 16, objBot + 14, easeOutCubic(drop));
    const bladeLen = 64;
    const bladeTopY = knifeTipY - bladeLen;

    // During aim, draw razor-thin minimalist vertical guide line across object
    if (phase === 'aim') {
      ctx.save();
      ctx.strokeStyle = 'rgba(62, 47, 32, 0.30)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(bladeX, objTop - 12);
      ctx.lineTo(bladeX, objBot + 14);
      ctx.stroke();
      ctx.setLineDash([]);

      // Tiny crisp top triangle pointer right on guide line
      ctx.fillStyle = '#B45309';
      ctx.beginPath();
      ctx.moveTo(bladeX, objTop - 6);
      ctx.lineTo(bladeX - 5, objTop - 14);
      ctx.lineTo(bladeX + 5, objTop - 14);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Floating minimalist brushed-steel blade emblem above object
    ctx.save();
    ctx.shadowColor = 'rgba(62, 47, 32, 0.22)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 3;

    const bg = ctx.createLinearGradient(bladeX - 6, bladeTopY, bladeX + 6, bladeTopY);
    bg.addColorStop(0, '#E2E8F0');
    bg.addColorStop(0.5, '#FFFFFF');
    bg.addColorStop(1, '#94A3B8');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(bladeX, knifeTipY);
    ctx.lineTo(bladeX - 4.5, knifeTipY - 12);
    ctx.lineTo(bladeX - 5.5, bladeTopY + 18);
    ctx.lineTo(bladeX + 5.5, bladeTopY + 18);
    ctx.lineTo(bladeX + 4.5, knifeTipY - 12);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(71, 85, 105, 0.45)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Warm walnut wooden handle cap
    roundRectPath(ctx, bladeX - 4.5, bladeTopY - 2, 9, 21, 4);
    ctx.fillStyle = '#78350F';
    ctx.fill();
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath(); ctx.arc(bladeX, bladeTopY + 8, 1.7, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function draw(ctx, w, h, safe = { left: 10, top: 44, right: w - 10, bottom: h - 12 }, drawOpts = {}) {
    const cx = w * 0.5;
    const obj = currentObj();

    // 1. SERENE SUNLIT CREAM TABLETOP BACKGROUND (Zero dark neon clutter!)
    drawCachedBg(ctx, w, h, '#FDFBF7', '#ECE2D2', '#F5EFE4');

    // Soft diagonal morning window light wash
    ctx.save();
    const sunG = ctx.createLinearGradient(0, 0, w * 0.85, h * 0.55);
    sunG.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
    sunG.addColorStop(0.5, 'rgba(255, 251, 235, 0.16)');
    sunG.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = sunG;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();

    // Subtle micro screen-shake on slice
    const sx = shakeMag > 0.1 ? (Math.random() - 0.5) * shakeMag : 0;
    const sy = shakeMag > 0.1 ? (Math.random() - 0.5) * shakeMag : 0;

    // 2. TOP MINIMAL HEADER (Left: Personal Best pill, Center: Current ASMR Object Pill)
    const topY = safe.top + 6;
    if (!isFeed) {
      const bestPillW = 104;
      roundRectPath(ctx, safe.left + 6, topY, bestPillW, 32, 16);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.88)'; ctx.fill();
      ctx.strokeStyle = 'rgba(180, 150, 110, 0.35)'; ctx.lineWidth = 1.2; ctx.stroke();
      const bestTxt = bestScore > 0 ? `🏆 ${bestScore.toFixed(1)}分` : '🔪 50:50';
      fillFittedText(ctx, bestTxt, safe.left + 6 + bestPillW * 0.5, topY + 16.5, bestPillW - 14, 13, {
        weight: 900, color: '#78350F',
      });

      const objPillW = 128;
      roundRectPath(ctx, cx - objPillW * 0.5, topY, objPillW, 32, 16);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)'; ctx.fill();
      ctx.strokeStyle = 'rgba(180, 150, 110, 0.35)'; ctx.lineWidth = 1.2; ctx.stroke();
      fillFittedText(ctx, `${obj.icon} ${obj.name}`, cx, topY + 16.5, objPillW - 14, 13.5, {
        weight: 900, color: '#3E2F20',
      });
    } else {
      const objPillW = 148;
      roundRectPath(ctx, cx - objPillW * 0.5, topY + 4, objPillW, 34, 17);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)'; ctx.fill();
      ctx.strokeStyle = 'rgba(180, 150, 110, 0.40)'; ctx.lineWidth = 1.4; ctx.stroke();
      fillFittedText(ctx, `${obj.icon} ${obj.name}`, cx, topY + 21.5, objPillW - 16, 14.5, {
        weight: 900, color: '#3E2F20',
      });
    }

    // 3. WARM SCANDINAVIAN OAK CUTTING BOARD
    const boardW = Math.min(w - 28, 346);
    const availH = safe.bottom - (topY + 46);
    const boardH = clamp(availH * (isFeed ? 0.46 : 0.38), 210, 268);
    const boardX = cx - boardW * 0.5;
    const boardY = topY + (isFeed ? 68 : 48);

    ctx.save();
    ctx.translate(sx, sy);

    // Tabletop contact shadow under cutting board
    ctx.save();
    ctx.shadowColor = 'rgba(92, 68, 40, 0.22)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 12;
    roundRectPath(ctx, boardX, boardY, boardW, boardH + 10, 24);
    ctx.fillStyle = '#C4A478';
    ctx.fill();
    ctx.restore();

    // 3D front wood thickness lip
    roundRectPath(ctx, boardX, boardY + 10, boardW, boardH, 24);
    ctx.fillStyle = '#C1A175';
    ctx.fill();

    // Smooth maple cutting board top surface
    roundRectPath(ctx, boardX, boardY, boardW, boardH, 24);
    const woodG = ctx.createLinearGradient(boardX, boardY, boardX, boardY + boardH);
    woodG.addColorStop(0, '#EFE0C7');
    woodG.addColorStop(0.55, '#E5D1B1');
    woodG.addColorStop(1, '#DBC19B');
    ctx.fillStyle = woodG;
    ctx.fill();

    // Subtle organic wood grain lines clipped inside board
    ctx.save();
    roundRectPath(ctx, boardX, boardY, boardW, boardH, 24);
    ctx.clip();
    ctx.strokeStyle = 'rgba(139, 98, 53, 0.08)';
    ctx.lineWidth = 2;
    for (let gy = boardY + 18; gy < boardY + boardH; gy += 18) {
      ctx.beginPath();
      ctx.moveTo(boardX, gy);
      ctx.bezierCurveTo(boardX + boardW * 0.33, gy + 3, boardX + boardW * 0.66, gy - 3, boardX + boardW, gy + 1);
      ctx.stroke();
    }
    ctx.restore();

    // Subtle recessed perimeter juice groove
    roundRectPath(ctx, boardX + 10, boardY + 10, boardW - 20, boardH - 20, 16);
    ctx.strokeStyle = 'rgba(139, 98, 53, 0.16)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Tiny decorative maple board corner hang-hole
    ctx.fillStyle = '#EAE0CE';
    ctx.beginPath(); ctx.arc(boardX + boardW - 24, boardY + 24, 6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(120, 80, 40, 0.25)'; ctx.lineWidth = 1.2; ctx.stroke();

    // 4. ASMR OBJECT ON BOARD (Intact in Aim OR Cleanly Split into Left/Right Halves in Result!)
    const baseObjW = Math.min(boardW * 0.64, 218);
    const baseObjH = Math.min(boardH * 0.52, 126);
    const objW = baseObjW * obj.wScale;
    const objH = baseObjH * obj.hScale;
    const objX = cx - objW * 0.5;
    const objCy = boardY + boardH * 0.55;
    const objY = objCy - objH * 0.5;

    const enterSlide = (1 - easeOutCubic(enterT)) * 60;
    const enterAlpha = clamp(enterT * 1.4, 0, 1);
    const cutX = cx + cutNorm * objW;

    if (phase === 'aim') {
      ctx.save();
      ctx.globalAlpha = enterAlpha;
      ctx.translate(enterSlide, 0);

      // Soft contact shadow on wooden board
      ctx.fillStyle = 'rgba(92, 64, 34, 0.20)';
      ctx.beginPath();
      ctx.ellipse(cx, objY + objH + 4, objW * 0.45, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      drawObjectExterior(ctx, obj, objX, objY, objW, objH);
      ctx.restore();

      // Gliding stainless steel chef knife + subtle guide line
      drawChefKnife(ctx, cx + bladeNorm * objW, boardY, objY, objY + objH, 0);
    } else {
      // RESULT: Clean physical split along `cutX` with juicy wobble & exposed 3D cross-section!
      const splitEase = easeOutCubic(Math.min(1, phaseT / 0.26));
      const splitGap = splitEase * 23;
      const wobble = Math.sin(phaseT * 26) * Math.exp(-phaseT * 6.2) * obj.wobble;
      const depth = clamp(splitEase * 10, 2, 10);

      // LEFT HALF
      ctx.save();
      const lPivotX = cutX - splitGap;
      ctx.translate(lPivotX, objCy);
      ctx.rotate(-splitEase * 0.035 - wobble);
      ctx.scale(1 + wobble * 0.35, 1 - wobble * 0.35);
      ctx.translate(-cutX, -objCy);

      // Left shadow
      ctx.save();
      ctx.beginPath();
      ctx.rect(objX - 24, objY - 24, (cutX - objX) + 24, objH + 48);
      ctx.clip();
      ctx.fillStyle = 'rgba(92, 64, 34, 0.19)';
      ctx.beginPath();
      ctx.ellipse(cx, objY + objH + 4, objW * 0.45, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      drawObjectExterior(ctx, obj, objX, objY, objW, objH);
      ctx.restore();
      // Exposed inner cross-section face on right side of left half
      drawCutCrossSection(ctx, obj, cutX, objY, objH, -1, depth);
      ctx.restore();

      // RIGHT HALF
      ctx.save();
      const rPivotX = cutX + splitGap;
      ctx.translate(rPivotX, objCy);
      ctx.rotate(splitEase * 0.035 + wobble);
      ctx.scale(1 + wobble * 0.35, 1 - wobble * 0.35);
      ctx.translate(-cutX, -objCy);

      ctx.save();
      ctx.beginPath();
      ctx.rect(cutX, objY - 24, (objX + objW - cutX) + 24, objH + 48);
      ctx.clip();
      ctx.fillStyle = 'rgba(92, 64, 34, 0.19)';
      ctx.beginPath();
      ctx.ellipse(cx, objY + objH + 4, objW * 0.45, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      drawObjectExterior(ctx, obj, objX, objY, objW, objH);
      ctx.restore();
      // Exposed inner cross-section face on left side of right half
      drawCutCrossSection(ctx, obj, cutX, objY, objH, 1, depth);
      ctx.restore();

      // Ideal 50% dotted reference hairline when off-center so error is visually transparent!
      if (errPct >= 0.4 && splitEase > 0.3) {
        ctx.save();
        ctx.strokeStyle = 'rgba(120, 80, 40, 0.28)';
        ctx.lineWidth = 1.2;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(cx, objY - 6);
        ctx.lineTo(cx, objY + objH + 8);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // Crisp Left% vs Right% ratio pills floating cleanly above the two halves!
      const tier = tierFromScore(lastScore);
      const lblY = boardY + 34;
      const leftCenterX = clamp((objX + cutX) * 0.5 - splitGap * 0.7, boardX + 46, cx - 38);
      const rightCenterX = clamp((cutX + objX + objW) * 0.5 + splitGap * 0.7, cx + 38, boardX + boardW - 46);

      for (const [bx, txt] of [[leftCenterX, `${leftPct.toFixed(1)}%`], [rightCenterX, `${rightPct.toFixed(1)}%`]]) {
        roundRectPath(ctx, bx - 34, lblY - 13, 68, 26, 13);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.94)'; ctx.fill();
        ctx.strokeStyle = tier.border; ctx.lineWidth = 1.6; ctx.stroke();
        fillFittedText(ctx, txt, bx, lblY + 0.5, 60, 14, { weight: 900, color: tier.color });
      }
      // Subtle center `:` separator
      fillFittedText(ctx, ':', cx, lblY, 16, 16, { weight: 900, color: '#78350F' });

      // Retracting chef knife gleam right after cut
      if (knifeDrop > 0.02) {
        drawChefKnife(ctx, cutX, boardY, objY, objY + objH, knifeDrop);
      }
      if (slashFlash > 0.01) {
        ctx.save();
        ctx.globalAlpha = slashFlash * 0.88;
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 4 * slashFlash + 1;
        ctx.beginPath();
        ctx.moveTo(cutX, boardY + 14);
        ctx.lineTo(cutX, boardY + boardH - 14);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Crumbs / juice / seeds / soap curl particles
    for (const p of particles) {
      ctx.save();
      ctx.globalAlpha = clamp(p.life / p.maxLife * 1.4, 0, 1);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      if (p.kind === 'seed') {
        ctx.beginPath(); ctx.ellipse(0, 0, p.r * 0.65, p.r * 1.15, 0, 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === 'curl') {
        roundRectPath(ctx, -p.r * 1.2, -p.r * 0.55, p.r * 2.4, p.r * 1.1, p.r * 0.5);
        ctx.fill();
      } else {
        ctx.beginPath(); ctx.arc(0, 0, p.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    ctx.restore(); // end shake transform

    // 5. LOWER PANEL: SERENE ONE-TAP CUE (Aim) OR INSTANT SCORE COMPARISON CARD (Result)!
    const panelTop = boardY + boardH + 24;
    const panelBot = (isFeed && drawOpts.ctaTop) ? (drawOpts.ctaTop - 16) : (safe.bottom - 10);

    if (isFeed) {
      // Feed live preview badge under board
      const fText = phase === 'result'
        ? `${leftPct.toFixed(1)}% : ${rightPct.toFixed(1)}%  ·  ${lastScore.toFixed(2)} 分`
        : '看准 50:50 · 一刀平分解压切';
      roundRectPath(ctx, cx - 134, panelTop + 8, 268, 40, 20);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.90)'; ctx.fill();
      ctx.strokeStyle = 'rgba(180, 150, 110, 0.35)'; ctx.lineWidth = 1.4; ctx.stroke();
      fillFittedText(ctx, fText, cx, panelTop + 28.5, 246, 15, { weight: 900, color: '#3E2F20' });
    } else if (phase === 'aim') {
      // Clean serene aiming lower panel: compact reference stats + minimalist tap emblem
      const avgSelf = totalCuts > 0 ? (sumScore / totalCuts).toFixed(1) : '--';
      const refStr = totalCuts > 0
        ? `个人最高 ${bestScore.toFixed(1)}  ·  我的均值 ${avgSelf}  ·  全网 ${GLOBAL_AVG}`
        : `全网均值 ${GLOBAL_AVG} 分  ·  挑战精准 50:50`;
      fillFittedText(ctx, refStr, cx, panelTop + 12, w - 32, 12.5, { weight: 800, color: '#78624C' });

      // Tactile breathing tap circle button centered cleanly in remaining space
      const btnCy = clamp(panelTop + (panelBot - panelTop) * 0.46, panelTop + 76, panelBot - 68);
      const pulse = 0.5 + 0.5 * Math.sin(t * 4.5);

      ctx.save();
      ctx.strokeStyle = `rgba(217, 119, 6, ${(0.16 + pulse * 0.22).toFixed(2)})`;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx, btnCy, 48 + pulse * 6, 0, Math.PI * 2); ctx.stroke();

      ctx.shadowColor = 'rgba(180, 83, 9, 0.24)';
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 6;
      const bg = ctx.createLinearGradient(cx, btnCy - 42, cx, btnCy + 42);
      bg.addColorStop(0, '#FFFFFF');
      bg.addColorStop(1, '#F8F1E5');
      ctx.fillStyle = bg;
      ctx.beginPath(); ctx.arc(cx, btnCy, 42, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(217, 119, 6, 0.55)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();

      fillFittedText(ctx, '🔪', cx, btnCy - 4, 44, 28, { weight: 900, color: '#3E2F20' });
      fillFittedText(ctx, '一刀切下', cx, btnCy + 20, 66, 11.5, { weight: 900, color: '#92400E' });

      // Subtle recent history mini-pills along bottom if player already made cuts
      if (history.length > 0) {
        const pillY = Math.min(panelBot - 18, btnCy + 72);
        const items = history.slice(-5);
        const pw = 56, gap = 7;
        const startX = cx - (items.length * pw + (items.length - 1) * gap) * 0.5;
        for (let i = 0; i < items.length; i++) {
          const it = items[i];
          const px = startX + i * (pw + gap);
          const tr = tierFromScore(it.score);
          roundRectPath(ctx, px, pillY - 12, pw, 24, 12);
          ctx.fillStyle = 'rgba(255,255,255,0.82)'; ctx.fill();
          ctx.strokeStyle = tr.border; ctx.lineWidth = 1; ctx.stroke();
          fillFittedText(ctx, `${it.icon}${Math.round(it.score)}`, px + pw * 0.5, pillY + 0.5, pw - 8, 11.5, {
            weight: 800, color: tr.color,
          });
        }
      }
    } else {
      // RESULT: CRISP APPLE/MUJI INSTANT SCORE COMPARISON CARD!
      const tier = tierFromScore(lastScore);
      const cardPop = easeOutCubic(Math.min(1, phaseT / 0.24));
      const cardX = safe.left + 12;
      const cardW = w - 24;
      const cardH = clamp(panelBot - panelTop - 54, 212, 266);
      const cardY = panelTop + (1 - cardPop) * 18;

      ctx.save();
      ctx.globalAlpha = cardPop;

      // Frosted pure-white minimalist comparison card
      ctx.save();
      ctx.shadowColor = 'rgba(92, 68, 40, 0.14)';
      ctx.shadowBlur = 22;
      ctx.shadowOffsetY = 8;
      roundRectPath(ctx, cardX, cardY, cardW, cardH, 22);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.restore();
      roundRectPath(ctx, cardX, cardY, cardW, cardH, 22);
      ctx.strokeStyle = 'rgba(214, 198, 174, 0.85)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // --- SECTION A: GIANT SCORE + RANK TIER + DELTA ---
      const secAY = cardY + cardH * 0.19;
      fillFittedText(ctx, lastScore.toFixed(2), cardX + 20, secAY - 3, 146, 38, {
        weight: 900, color: tier.color, align: 'left',
      });
      fillFittedText(ctx, '分', cardX + 148, secAY + 5, 24, 14, {
        weight: 800, color: '#78624C', align: 'left',
      });
      const errPrefix = errPct <= 2.5 ? '误差仅' : '中心偏移';
      fillFittedText(ctx, `${errPrefix} ${errPct.toFixed(2)}%`, cardX + 22, secAY + 23, 130, 12, {
        weight: 700, color: '#8C7A65', align: 'left',
      });

      // Right side: Tier badge + Delta vs Global Avg / New Record
      const badgeW = 114, badgeH = 28;
      const badgeX = cardX + cardW - badgeW - 16;
      const badgeY = secAY - 18;
      roundRectPath(ctx, badgeX, badgeY, badgeW, badgeH, 14);
      ctx.fillStyle = tier.bg; ctx.fill();
      ctx.strokeStyle = tier.border; ctx.lineWidth = 1.4; ctx.stroke();
      fillFittedText(ctx, `${tier.code} · ${tier.label}`, badgeX + badgeW * 0.5, badgeY + 14.5, badgeW - 12, 12.5, {
        weight: 900, color: tier.color,
      });

      const diffAvg = lastScore - GLOBAL_AVG;
      const deltaTxt = isNewBest && totalCuts > 1
        ? `🎉 刷新个人纪录!`
        : (diffAvg >= 0 ? `高出全网均值 +${diffAvg.toFixed(1)}` : `低于全网均值 ${diffAvg.toFixed(1)}`);
      fillFittedText(ctx, deltaTxt, cardX + cardW - 18, secAY + 23, 146, 12, {
        weight: 800, color: isNewBest && totalCuts > 1 ? '#D97706' : (diffAvg >= 0 ? '#059669' : '#DC2626'), align: 'right',
      });

      // Hairline divider
      const div1Y = cardY + cardH * 0.37;
      ctx.strokeStyle = 'rgba(226, 215, 198, 0.72)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(cardX + 16, div1Y); ctx.lineTo(cardX + cardW - 16, div1Y); ctx.stroke();

      // --- SECTION B: HORIZONTAL VISUAL SCORE COMPARISON RULER (本次 vs 个人最高 vs 全网均值) ---
      const barX = cardX + 20;
      const barW = cardW - 40;
      const barY = cardY + cardH * 0.52;
      const barH = 10;

      // Track background
      roundRectPath(ctx, barX, barY, barW, barH, 5);
      ctx.fillStyle = '#F3EDE2'; ctx.fill();

      // Current score progress fill
      const curFrac = clamp(lastScore / 100, 0.02, 1);
      roundRectPath(ctx, barX, barY, barW * curFrac, barH, 5);
      ctx.fillStyle = tier.color; ctx.fill();

      // Global average tick (78.5)
      const avgX = barX + barW * (GLOBAL_AVG / 100);
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(avgX, barY - 4); ctx.lineTo(avgX, barY + barH + 4); ctx.stroke();

      // Personal best marker (gold pin)
      const bestX = barX + barW * clamp(bestScore / 100, 0.02, 1);
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.moveTo(bestX, barY - 2);
      ctx.lineTo(bestX - 4.5, barY - 8);
      ctx.lineTo(bestX + 4.5, barY - 8);
      ctx.closePath();
      ctx.fill();

      // Labels cleanly clamped INSIDE card bounds so `最高99.6` NEVER clips right edge!
      let bestLblX = clamp(bestX, barX + 30, barX + barW - 28);
      let avgLblX = clamp(avgX, barX + 28, barX + barW - 28);
      if (Math.abs(bestLblX - avgLblX) < 62) {
        if (bestX >= avgX) {
          avgLblX = clamp(bestLblX - 64, barX + 28, barX + barW - 92);
        } else {
          bestLblX = clamp(avgLblX - 64, barX + 28, barX + barW - 92);
        }
      }
      fillFittedText(ctx, `均值${GLOBAL_AVG}`, avgLblX, barY - 14, 60, 10.5, {
        weight: 800, color: '#64748B',
      });
      fillFittedText(ctx, `最高${bestScore.toFixed(1)}`, bestLblX, barY - 14, 60, 10.5, {
        weight: 900, color: '#D97706',
      });

      // Current score glowing dot
      const curX = barX + barW * curFrac;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath(); ctx.arc(curX, barY + barH * 0.5, 7, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = tier.color; ctx.lineWidth = 3; ctx.stroke();

      // Takeaway row directly below ruler: Beat XX.X% players + Streak / Cuts
      const statY = barY + 24;
      fillFittedText(ctx, `超越 ${lastPercentile.toFixed(1)}% 玩家`, barX, statY, barW * 0.54, 12.5, {
        weight: 900, color: '#3E2F20', align: 'left',
      });
      const rightStat = streak90 >= 2
        ? `🔥 ${streak90}连 90+`
        : `第 ${totalCuts} 刀 · 均分 ${(totalCuts > 0 ? sumScore / totalCuts : lastScore).toFixed(1)}`;
      fillFittedText(ctx, rightStat, barX + barW, statY, barW * 0.48, 12, {
        weight: 800, color: streak90 >= 2 ? '#EA580C' : '#78624C', align: 'right',
      });

      // Hairline divider
      const div2Y = cardY + cardH * 0.68;
      ctx.strokeStyle = 'rgba(226, 215, 198, 0.72)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(cardX + 16, div2Y); ctx.lineTo(cardX + cardW - 16, div2Y); ctx.stroke();

      // --- SECTION C: RECENT 5-CUTS MINI COMPARISON BAR CHART ---
      const chartTop = div2Y + 8;
      const chartBot = cardY + cardH - 12;
      const chartH = Math.max(36, chartBot - chartTop);
      fillFittedText(ctx, '近5刀对比', barX, chartTop + chartH * 0.45, 58, 11.5, {
        weight: 800, color: '#8C7A65', align: 'left',
      });

      const plotX = barX + 66;
      const plotW = barW - 68;
      const barBaseY = chartBot - 12;
      const maxBarH = Math.max(20, chartH - 18);

      // Horizontal dashed Global Average line across mini bars
      const avgLineY = barBaseY - maxBarH * (GLOBAL_AVG / 100);
      ctx.save();
      ctx.strokeStyle = 'rgba(100, 116, 139, 0.35)';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.moveTo(plotX, avgLineY); ctx.lineTo(plotX + plotW, avgLineY); ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      const slotCount = 5;
      const slotGap = 8;
      const colW = (plotW - slotGap * (slotCount - 1)) / slotCount;
      const items = history.slice(-5);

      for (let i = 0; i < slotCount; i++) {
        const cxCol = plotX + i * (colW + slotGap);
        const it = items[i];
        if (!it) {
          roundRectPath(ctx, cxCol, barBaseY - 6, colW, 6, 3);
          ctx.fillStyle = '#EFE9DD'; ctx.fill();
          continue;
        }
        const isCurrent = i === items.length - 1;
        const itTier = tierFromScore(it.score);
        const bh = Math.max(8, maxBarH * clamp(it.score / 100, 0.08, 1));
        roundRectPath(ctx, cxCol, barBaseY - bh, colW, bh, 5);
        ctx.fillStyle = isCurrent ? itTier.color : 'rgba(180, 154, 118, 0.42)';
        ctx.fill();
        const barLbl = it.score >= 99 && it.score < 100 ? it.score.toFixed(1) : `${Math.round(it.score)}`;
        fillFittedText(ctx, barLbl, cxCol + colW * 0.5, barBaseY - bh - 7, colW + 4, 10, {
          weight: isCurrent ? 900 : 700, color: isCurrent ? itTier.color : '#8C7A65',
        });
        fillFittedText(ctx, it.icon, cxCol + colW * 0.5, barBaseY + 7, colW, 10.5, {
          weight: 700, color: '#3E2F20',
        });
      }

      ctx.restore(); // end cardPop

      // Clean warm-charcoal Next-Cut Action Pill right below card
      if (phaseT >= 0.32) {
        const nx = nextObj();
        const btnW = Math.min(246, w - 48);
        const btnH = 44;
        const btnX = cx - btnW * 0.5;
        const btnY = Math.min(safe.bottom - btnH - 4, cardY + cardH + 10);
        const pScale = 1 + Math.sin(t * 5) * 0.014;
        ctx.save();
        ctx.translate(cx, btnY + btnH * 0.5);
        ctx.scale(pScale, pScale);
        ctx.shadowColor = 'rgba(62, 47, 32, 0.22)';
        ctx.shadowBlur = 14;
        ctx.shadowOffsetY = 4;
        roundRectPath(ctx, -btnW * 0.5, -btnH * 0.5, btnW, btnH, 22);
        ctx.fillStyle = '#3E2F20';
        ctx.fill();
        ctx.restore();
        fillFittedText(ctx, `切下一块 ${nx.icon} ${nx.name}`, cx, btnY + btnH * 0.5 + 0.5, btnW - 24, 15, {
          weight: 900, color: '#FAF6F0',
        });
      }
    }

    return { cx, boardX, boardY, boardW, boardH, objW, objH, objCy };
  }

  return {
    audio,
    update,
    draw,
    triggerTap,
    reset,
    getState() {
      const obj = currentObj();
      return {
        phase, objIdx, objId: obj.id, objName: obj.name,
        bladeNorm, cutNorm, leftPct, rightPct, errPct,
        lastScore, lastPercentile, bestScore, totalCuts, streak90,
        globalAvg: GLOBAL_AVG,
        historyCount: history.length,
        tier: tierFromScore(lastScore).code,
      };
    },
    // Deterministic verification hooks for Playwright mobile testing
    _testSetObject(idx) {
      objIdx = ((idx | 0) % ASMR_OBJECTS.length + ASMR_OBJECTS.length) % ASMR_OBJECTS.length;
      phase = 'aim';
      phaseT = 0;
      enterT = 1;
      knifeDrop = 0;
      slashFlash = 0;
      particles.length = 0;
    },
    _testSlice(offsetNorm = 0.002, layout = null) {
      phase = 'aim';
      executeSlice(offsetNorm, layout);
      // Fast-forward split & card animation cleanly to settled beauty frame
      phaseT = 0.42;
      knifeDrop = 0;
      slashFlash = 0;
    },
    _testSeedHistory(list) {
      if (!Array.isArray(list)) return;
      history = list.slice(-5);
      totalCuts = history.length;
      bestScore = Math.max(0, ...history.map((h) => h.score));
      sumScore = history.reduce((a, b) => a + b.score, 0);
      streak90 = 0;
      for (let i = history.length - 1; i >= 0; i--) {
        if (history[i].score >= 90) streak90++;
        else break;
      }
    },
  };
}
