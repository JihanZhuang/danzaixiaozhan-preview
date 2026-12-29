import { drawCachedBg, roundRectPath, fillFittedText } from '../../shared/canvas-ui.js';
import { createOneTapAudio } from '../../shared/onetap-audio.js';

const STORAGE_KEY = 'watermelon_bullseye_stats_v1';
const GLOBAL_AVG_PRECISION = 76.5;
const KNIFE_LEN = 78;

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const lerp = (a, b, t) => a + (b - a) * t;
const easeOutCubic = (x) => 1 - Math.pow(1 - clamp(x, 0, 1), 3);
const easeOutBack = (x) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const t = clamp(x, 0, 1) - 1;
  return 1 + c3 * t * t * t + c1 * t * t;
};

function loadStats() {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw);
    if (p && typeof p.bestStreak === 'number') return p;
  } catch (_) {}
  return null;
}

function saveStats(st) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      bestStreak: st.bestStreak,
      bestPrecision: st.bestPrecision,
      totalExploded: st.totalExploded,
    }));
  } catch (_) {}
}

function percentileFromPrecision(prec) {
  const z = (prec - GLOBAL_AVG_PRECISION) / 11.2;
  const p = 100 / (1 + Math.exp(-z * 1.65));
  return clamp(Math.round(p * 10) / 10, 1.5, 99.9);
}

// Crisp Brushed-Steel Chef Knife (tip at (0, 0), blade +y 0..46, brass bolster 46..52, walnut handle 52..78)
function drawChefKnife(ctx, x, y, rot = 0, scale = 1, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(scale, scale);

  ctx.shadowColor = 'rgba(30, 41, 59, 0.24)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 3;

  // Tapered brushed-steel double-bevel blade
  const bg = ctx.createLinearGradient(-7.5, 0, 7.5, 0);
  bg.addColorStop(0, '#CBD5E1');
  bg.addColorStop(0.42, '#FFFFFF');
  bg.addColorStop(0.58, '#F1F5F9');
  bg.addColorStop(1, '#64748B');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-6.8, 17);
  ctx.lineTo(-7.2, 46);
  ctx.lineTo(7.2, 46);
  ctx.lineTo(6.8, 17);
  ctx.closePath();
  ctx.fill();

  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(51, 65, 85, 0.56)';
  ctx.lineWidth = 1.15;
  ctx.stroke();

  // Specular spine gleam
  ctx.strokeStyle = 'rgba(255,255,255,0.88)';
  ctx.lineWidth = 1.25;
  ctx.beginPath(); ctx.moveTo(0, 3); ctx.lineTo(0, 44); ctx.stroke();

  // Brass bolster guard
  roundRectPath(ctx, -9.8, 45, 19.6, 5.8, 2.6);
  ctx.fillStyle = '#F59E0B';
  ctx.fill();
  ctx.strokeStyle = '#92400E';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Warm walnut ergonomic handle + 2 brass rivets
  roundRectPath(ctx, -5.8, 50.8, 11.6, 27.2, 5.2);
  const hg = ctx.createLinearGradient(-5.8, 50, 5.8, 50);
  hg.addColorStop(0, '#92400E');
  hg.addColorStop(0.45, '#78350F');
  hg.addColorStop(1, '#451A03');
  ctx.fillStyle = hg;
  ctx.fill();
  ctx.strokeStyle = 'rgba(69, 26, 3, 0.65)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = '#FDE68A';
  ctx.beginPath(); ctx.arc(0, 58, 1.9, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(0, 69, 1.9, 0, Math.PI * 2); ctx.fill();

  ctx.restore();
}

// Draw one lush 3D whole chilled watermelon centered at (0, 0) with radii (rx, ry)
function drawWholeWatermelon(ctx, rx, ry) {
  // Cute curly green stem sprouting off upper-right top
  ctx.save();
  ctx.strokeStyle = '#15803D';
  ctx.lineWidth = 5.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(rx * 0.14, -ry * 0.90);
  ctx.bezierCurveTo(rx * 0.24, -ry * 1.18, rx * 0.44, -ry * 1.14, rx * 0.36, -ry * 0.98);
  ctx.stroke();
  ctx.strokeStyle = '#4ADE80';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(rx * 0.15, -ry * 0.92);
  ctx.quadraticCurveTo(rx * 0.24, -ry * 1.10, rx * 0.34, -ry * 1.04);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.clip();

  // Deep sunlit lush emerald sphere base
  const baseG = ctx.createRadialGradient(-rx * 0.28, -ry * 0.32, rx * 0.12, 0, 0, rx * 1.15);
  baseG.addColorStop(0, '#4ADE80');
  baseG.addColorStop(0.45, '#22C55E');
  baseG.addColorStop(0.82, '#15803D');
  baseG.addColorStop(1, '#14532D');
  ctx.fillStyle = baseG;
  ctx.fillRect(-rx - 4, -ry - 4, rx * 2 + 8, ry * 2 + 8);

  // Curved organic 3D dark-forest tiger stripes wrapping meridian-style around the watermelon!
  const stripePositions = [-0.78, -0.52, -0.26, 0.0, 0.26, 0.52, 0.78];
  for (let i = 0; i < stripePositions.length; i++) {
    const f = stripePositions[i];
    const xTop = f * rx * 0.52;
    const xMid = f * rx * 1.05;
    const xBot = f * rx * 0.52;
    ctx.strokeStyle = 'rgba(6, 78, 59, 0.72)';
    ctx.lineWidth = i === 3 ? 13 : 11;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(xTop, -ry - 6);
    ctx.bezierCurveTo(
      xMid - 7, -ry * 0.38,
      xMid + 7, ry * 0.38,
      xBot, ry + 6,
    );
    ctx.stroke();

    // Subtle organic jagged inner highlight edge
    ctx.strokeStyle = 'rgba(20, 83, 45, 0.45)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(xTop + 3, -ry - 4);
    ctx.bezierCurveTo(xMid + 5, -ry * 0.28, xMid - 5, ry * 0.28, xBot + 2, ry + 4);
    ctx.stroke();
  }

  // Soft 3D lower belly ambient shading
  const botShade = ctx.createLinearGradient(0, ry * 0.15, 0, ry);
  botShade.addColorStop(0, 'rgba(5, 46, 22, 0)');
  botShade.addColorStop(1, 'rgba(5, 46, 22, 0.42)');
  ctx.fillStyle = botShade;
  ctx.fillRect(-rx, 0, rx * 2, ry + 4);

  // Crisp chilled top-left specular sunlight gloss
  const gloss = ctx.createRadialGradient(-rx * 0.34, -ry * 0.38, 4, -rx * 0.30, -ry * 0.34, rx * 0.58);
  gloss.addColorStop(0, 'rgba(255, 255, 255, 0.52)');
  gloss.addColorStop(0.5, 'rgba(255, 255, 255, 0.14)');
  gloss.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = gloss;
  ctx.fillRect(-rx, -ry, rx * 2, ry * 2);

  // Chilled condensation dew drops glistening on the watermelon skin
  const dews = [
    [-0.48, -0.18, 3.2], [-0.32, 0.24, 2.5], [0.42, -0.32, 2.8],
    [0.56, 0.14, 3.0], [-0.16, -0.52, 2.2], [0.22, 0.44, 2.4],
  ];
  for (const [dx, dy, dr] of dews) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.beginPath(); ctx.arc(dx * rx, dy * ry, dr, 0, Math.PI * 2); ctx.fill();
  }

  ctx.restore();

  // Crisp outer rim definition
  ctx.strokeStyle = 'rgba(20, 83, 45, 0.42)';
  ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
}

// Draw ONE juicy exploded watermelon chunk (curved emerald rind + white pith + ruby red flesh + glossy black seeds!)
function drawWatermelonChunk(ctx, ch) {
  ctx.save();
  ctx.globalAlpha = ch.alpha;
  ctx.translate(ch.x, ch.y);
  ctx.rotate(ch.rot);

  const R = ch.r;
  const span = ch.span;
  const a0 = -span * 0.5;
  const a1 = span * 0.5;

  // Outer emerald green rind arc
  ctx.fillStyle = '#15803D';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, R, a0, a1);
  ctx.closePath();
  ctx.fill();

  // White pith inner ring
  ctx.fillStyle = '#ECFCCB';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, R * 0.88, a0 + 0.03, a1 - 0.03);
  ctx.closePath();
  ctx.fill();

  // Vivid dripping ruby red flesh!
  const fg = ctx.createRadialGradient(0, 0, R * 0.08, 0, 0, R * 0.82);
  fg.addColorStop(0, '#FB7185');
  fg.addColorStop(0.55, '#EF4444');
  fg.addColorStop(1, '#DC2626');
  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, R * 0.81, a0 + 0.05, a1 - 0.05);
  ctx.closePath();
  ctx.fill();

  // 2–3 glossy black seeds embedded in the wedge flesh
  ctx.fillStyle = '#1F2937';
  for (const [sa, sr] of [[-0.22, 0.54], [0.18, 0.46], [0.02, 0.64]]) {
    const ang = sa * span;
    ctx.save();
    ctx.rotate(ang);
    ctx.translate(R * sr, 0);
    ctx.beginPath(); ctx.ellipse(0, 0, 4.6, 2.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

// Generate procedural branching jagged cracks radiating from the off-center blade entry point!
function buildCrackTree(ox, oy, severity) {
  // severity: 'deep' (close miss!) | 'shallow' (wide miss!)
  const branches = [];
  const mainCount = severity === 'deep' ? 6 : 3;
  const maxLen = severity === 'deep' ? 74 : 36;
  const baseAngles = severity === 'deep'
    ? [-2.55, -1.85, -1.15, -0.45, 0.42, 2.75]
    : [-2.15, -1.35, -0.55];

  for (let i = 0; i < mainCount; i++) {
    const ang0 = baseAngles[i] + (Math.random() - 0.5) * 0.35;
    const pts = [{ x: ox, y: oy }];
    let cx = ox;
    let cy = oy;
    let ang = ang0;
    const segs = severity === 'deep' ? 5 : 3;
    const stepL = (maxLen * (0.72 + Math.random() * 0.45)) / segs;

    for (let s = 0; s < segs; s++) {
      ang += (Math.random() - 0.5) * 0.72;
      cx += Math.cos(ang) * stepL;
      cy += Math.sin(ang) * stepL;
      pts.push({ x: cx, y: cy });

      // Sub-twig fork on deep cracks!
      if (severity === 'deep' && s === 1 && i % 2 === 0) {
        const subAng = ang + (i % 4 === 0 ? 0.65 : -0.65);
        const subPts = [{ x: cx, y: cy }];
        let sx = cx, sy = cy;
        for (let k = 0; k < 2; k++) {
          sx += Math.cos(subAng + (Math.random() - 0.5) * 0.4) * (stepL * 0.78);
          sy += Math.sin(subAng + (Math.random() - 0.5) * 0.4) * (stepL * 0.78);
          subPts.push({ x: sx, y: sy });
        }
        branches.push({ pts: subPts, width: 2.2, isMain: false });
      }
    }
    branches.push({ pts, width: severity === 'deep' ? 3.8 : 2.5, isMain: true });
  }
  return branches;
}

export function createFruitKnifeCore(opts = {}) {
  const isFeed = Boolean(opts.isFeed);
  const audio = createOneTapAudio(
    ['knife_throw', 'fruit_burst', 'melon_crack', 'knife_clang', 'pop_stage'],
    './assets/',
  );

  const saved = (!isFeed && loadStats()) || null;
  let bestStreak = saved ? (saved.bestStreak || 0) : 0;
  let bestPrecision = saved ? (saved.bestPrecision || 0) : 0;
  let totalExploded = saved ? (saved.totalExploded || 0) : 0;

  let t = 0;
  let phase = 'aim'; // 'aim' | 'fly' | 'explode' | 'crack'
  let phaseT = 0;
  let enterT = 1;

  // Streak & per-round difficulty
  let streak = 0;
  let lastRunStreak = 0;
  let isNewBestStreak = false;

  // Swinging knife pendulum state
  let swingPhase = -0.9;
  let swingSpeed = 1.98;
  let aimNorm = 0; // [-1.05, +1.05] relative to melon horizontal radius rx!
  let knifeAngle = 0; // slight pendulum tilt angle in radians!

  // Locked strike state
  let flyProgress = 0; // 0 -> 1
  let strikeNorm = 0;  // locked aimNorm on tap
  let strikeAngle = 0;
  let precisionPct = 0;
  let missDir = 0; // -1 left, +1 right, 0 bullseye
  let missMm = 0;
  let crackSeverity = 'none'; // 'none' | 'deep' | 'shallow' | 'graze'
  let cracks = [];

  // Melon physical bounce/wobble + explosion VFX
  let melonWobble = 0;
  let melonRecoilY = 0;
  let melonRecoilVel = 0;
  let hitStop = 0;
  let flashAlpha = 0;
  let shakeMag = 0;
  let shockwaveR = 0;
  let shockwaveA = 0;

  const chunks = [];
  const particles = [];
  const tableSplats = [];
  const oozeDrops = []; // slow weeping juice drops from off-center cracks!
  let deflectedKnife = null;

  // Feed auto-demo timer (alternates showing a crack miss and a bullseye explosion!)
  let feedTimer = 0.9;
  let feedCycle = 0;

  function getBullseyeThreshold() {
    // Generous-feeling yet skillful sweet spot on streak 0 (±0.115 of melon radius -> ~27px diameter target!)
    // Tightens smoothly slightly on streaks so consecutive explosions feel legendary!
    return clamp(0.115 - streak * 0.007, 0.072, 0.115);
  }

  function computeSwing(ph) {
    // Smooth natural pendulum oscillation with clean readable crossing through center
    const s = Math.sin(ph);
    const triBlend = s * 0.76 + Math.asin(s) * (2 / Math.PI) * 0.24;
    const norm = triBlend * 1.02; // sweeps across whole watermelon (-1.02..+1.02)!
    const ang = norm * 0.42;      // smooth pendulum tilt angle!
    return { norm, ang };
  }

  function spawnFreshMelon(playPop = true) {
    phase = 'aim';
    phaseT = 0;
    enterT = 0;
    flyProgress = 0;
    melonWobble = 0;
    melonRecoilY = 0;
    melonRecoilVel = 0;
    crackSeverity = 'none';
    cracks = [];
    chunks.length = 0;
    particles.length = 0;
    tableSplats.length = 0;
    oozeDrops.length = 0;
    deflectedKnife = null;
    shockwaveA = 0;

    // Speed ramps smoothly with consecutive bullseye explosion streak!
    swingSpeed = clamp(1.96 + streak * 0.21, 1.96, 3.45);
    swingPhase = (streak % 2 === 0 ? -1.15 : 1.15);
    const sw = computeSwing(swingPhase);
    aimNorm = sw.norm;
    knifeAngle = sw.ang;

    if (playPop && !isFeed) {
      audio.play('pop_stage', 0.68, 0.98 + Math.min(0.24, streak * 0.04));
    }
  }

  function reset() {
    streak = 0;
    lastRunStreak = 0;
    isNewBestStreak = false;
    spawnFreshMelon(false);
  }

  function spawnExplodeVfx(cx, cy, rx, ry) {
    chunks.length = 0;
    particles.length = 0;
    tableSplats.length = 0;

    // 8 big juicy watermelon pie-wedge chunks blasting in all directions!
    const nChunks = 8;
    const span = (Math.PI * 2) / nChunks;
    for (let i = 0; i < nChunks; i++) {
      const a = i * span + (Math.random() - 0.5) * 0.18;
      const spd = 210 + Math.random() * 190;
      chunks.push({
        x: cx + Math.cos(a) * rx * 0.22,
        y: cy + Math.sin(a) * ry * 0.22,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 165,
        rot: a,
        vrot: (Math.random() - 0.5) * 12,
        r: rx * (0.58 + Math.random() * 0.24),
        span: span * (0.85 + Math.random() * 0.35),
        alpha: 1,
      });
    }

    // 52 vivid ruby droplets + glossy black watermelon seeds + green rind chips!
    for (let i = 0; i < 52; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 130 + Math.random() * 380;
      const kind = i % 5 === 0 ? 'seed' : (i % 7 === 0 ? 'rind' : 'juice');
      particles.push({
        x: cx + (Math.random() - 0.5) * 26,
        y: cy + (Math.random() - 0.5) * 22,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 120,
        r: kind === 'seed' ? 3.8 : (kind === 'rind' ? 4.5 : (3.0 + Math.random() * 5.8)),
        color: kind === 'seed' ? '#1F2937' : (kind === 'rind' ? '#16A34A' : (i % 2 === 0 ? '#EF4444' : '#FB7185')),
        life: 0.65 + Math.random() * 0.55,
        maxLife: 1.2,
        kind,
      });
    }

    // Lush translucent crimson juice splatters across the sunlit oak tabletop!
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * Math.PI * 2;
      const dist = 14 + Math.random() * rx * 1.15;
      tableSplats.push({
        x: cx + Math.cos(a) * dist,
        y: cy + Math.sin(a) * dist * 0.9,
        r: 9 + Math.random() * 26,
        alpha: 0.14 + Math.random() * 0.14,
      });
    }
  }

  function spawnCrackVfx(ix, iy, severity) {
    particles.length = 0;
    oozeDrops.length = 0;
    const count = severity === 'deep' ? 14 : (severity === 'shallow' ? 6 : 8);
    for (let i = 0; i < count; i++) {
      const a = Math.PI * 0.12 + Math.random() * Math.PI * 0.76;
      const spd = (severity === 'deep' ? 95 : 65) + Math.random() * 120;
      const isRind = severity === 'graze' || i % 3 === 0;
      particles.push({
        x: ix + (Math.random() - 0.5) * 8,
        y: iy + (Math.random() - 0.5) * 8,
        vx: Math.cos(a) * spd * (Math.random() < 0.5 ? -1 : 1),
        vy: 30 + Math.random() * 110,
        r: isRind ? 3.2 : (2.2 + Math.random() * 3.0),
        color: isRind ? '#22C55E' : '#EF4444',
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
        kind: isRind ? 'rind' : 'juice',
      });
    }
    // Slow weeping crimson beads dribbling down from the cracked rind
    const oozeN = severity === 'deep' ? 4 : (severity === 'shallow' ? 2 : 0);
    for (let i = 0; i < oozeN; i++) {
      oozeDrops.push({
        x: ix + (Math.random() - 0.5) * 26,
        y: iy + Math.random() * 14,
        vy: 16 + Math.random() * 20,
        r: 2.6 + Math.random() * 1.8,
        alpha: 0.88,
      });
    }
  }

  function resolveStrike(layout) {
    const cx = layout ? layout.cx : 195;
    const cy = layout ? layout.melonCy : 272;
    const rx = layout ? layout.rx : 118;
    const ry = layout ? layout.ry : 104;

    const thresh = getBullseyeThreshold();
    const absErr = Math.abs(strikeNorm);
    precisionPct = clamp(Math.round((100 - Math.pow(absErr, 0.94) * 92) * 10) / 10, 0, 100);
    missDir = strikeNorm < -0.005 ? -1 : (strikeNorm > 0.005 ? 1 : 0);
    missMm = Math.round(absErr * 125 * 10) / 10; // intuitive real-world watermelon radius ~125mm!

    if (absErr <= thresh) {
      // 🎯 BULLSEYE CENTER HIT -> TOTAL WATERMELON EXPLOSION!!
      phase = 'explode';
      phaseT = 0;
      streak++;
      lastRunStreak = streak;
      totalExploded++;
      isNewBestStreak = !isFeed && streak > bestStreak;
      if (!isFeed) {
        if (streak > bestStreak) bestStreak = streak;
        if (precisionPct > bestPrecision) bestPrecision = precisionPct;
        saveStats({ bestStreak, bestPrecision, totalExploded });
        audio.play('fruit_burst', 0.94, 0.98 + Math.min(0.16, streak * 0.03));
      }

      hitStop = 0.062;
      flashAlpha = 0.62;
      shakeMag = 13;
      shockwaveR = 16;
      shockwaveA = 0.95;
      spawnExplodeVfx(cx, cy, rx, ry);
    } else {
      // 💔 MISSED CENTER -> ONLY CRACKS / SHALLOW SPLIT (WATERMELON STAYS INTACT!)
      phase = 'crack';
      phaseT = 0;
      lastRunStreak = streak;
      streak = 0;
      isNewBestStreak = false;
      tableSplats.length = 0;

      if (!isFeed) {
        if (precisionPct > bestPrecision) bestPrecision = precisionPct;
        saveStats({ bestStreak, bestPrecision, totalExploded });
      }

      const clampedNorm = clamp(strikeNorm, -0.96, 0.96);
      const ix = cx + clampedNorm * rx;
      const iy = cy + Math.sqrt(Math.max(0.05, 1 - clampedNorm * clampedNorm)) * ry * 0.42;

      if (absErr > 0.94) {
        crackSeverity = 'graze';
        cracks = buildCrackTree(clampedNorm * rx, (iy - cy), 'shallow');
        deflectedKnife = {
          x: ix, y: iy,
          vx: (strikeNorm >= 0 ? 1 : -1) * 175,
          vy: 120,
          rot: strikeAngle,
          vrot: (strikeNorm >= 0 ? 1 : -1) * 14,
          alpha: 1,
        };
        if (!isFeed) audio.play('knife_clang', 0.80, 1.06);
      } else {
        crackSeverity = absErr <= 0.36 ? 'deep' : 'shallow';
        cracks = buildCrackTree(clampedNorm * rx, iy - cy, crackSeverity);
        if (!isFeed) audio.play('melon_crack', 0.90, crackSeverity === 'deep' ? 0.95 : 1.08);
      }

      melonWobble = (strikeNorm >= 0 ? 1 : -1) * (crackSeverity === 'deep' ? 0.16 : 0.11);
      melonRecoilY = crackSeverity === 'deep' ? -14 : -8;
      melonRecoilVel = -65;
      hitStop = 0.035;
      shakeMag = crackSeverity === 'deep' ? 6.5 : 4.0;
      spawnCrackVfx(ix, iy, crackSeverity);
    }
  }

  function launchKnife(overrideNorm = null) {
    if (phase !== 'aim') return false;
    strikeNorm = typeof overrideNorm === 'number' ? clamp(overrideNorm, -1.04, 1.04) : aimNorm;
    strikeAngle = strikeNorm * 0.46;
    aimNorm = strikeNorm;
    knifeAngle = strikeAngle;
    phase = 'fly';
    phaseT = 0;
    flyProgress = 0;
    if (!isFeed) audio.play('knife_throw', 0.65, 1.02);
    return true;
  }

  function triggerTap(pt, layout) {
    audio.unlock();
    if (phase === 'aim') {
      return launchKnife(null);
    }
    if ((phase === 'explode' && phaseT >= 0.46) || (phase === 'crack' && phaseT >= 0.36)) {
      spawnFreshMelon(true);
      return true;
    }
    return false;
  }

  function update(dt, layout) {
    const step = Math.min(dt, 0.05);
    t += step;

    if (hitStop > 0) {
      hitStop = Math.max(0, hitStop - step);
      return;
    }

    if (enterT < 1) enterT = Math.min(1, enterT + step * 3.8);
    if (flashAlpha > 0) flashAlpha = Math.max(0, flashAlpha - step * 3.4);
    if (shakeMag > 0) shakeMag = Math.max(0, shakeMag - step * 34);
    if (shockwaveA > 0) {
      shockwaveR += step * 520;
      shockwaveA = Math.max(0, shockwaveA - step * 2.5);
    }

    // Damped spring recoil on melon when cracked
    const spF = -melonRecoilY * 220 - melonRecoilVel * 16;
    melonRecoilVel += spF * step;
    melonRecoilY += melonRecoilVel * step;
    melonWobble *= Math.max(0, 1 - step * 4.5);

    if (phase === 'aim') {
      phaseT += step;
      swingPhase += step * swingSpeed;
      const sw = computeSwing(swingPhase);
      aimNorm = sw.norm;
      knifeAngle = sw.ang;

      // Feed live auto-demo: alternates bullseye EXPLOSION and off-center CRACK so contrast is 100% instant!
      if (isFeed && enterT > 0.85) {
        feedTimer -= step;
        if (feedTimer <= 0) {
          const wantBullseye = (feedCycle % 2 === 0);
          if (wantBullseye && Math.abs(aimNorm) < 0.06) {
            launchKnife(0.01);
            feedCycle++;
            feedTimer = 1.4;
          } else if (!wantBullseye && Math.abs(aimNorm - 0.28) < 0.06) {
            launchKnife(0.28);
            feedCycle++;
            feedTimer = 1.4;
          }
        }
      }
    } else if (phase === 'fly') {
      phaseT += step;
      flyProgress = Math.min(1, flyProgress + step * 17.5); // ~0.057s rocket thrust!
      if (flyProgress >= 1) {
        resolveStrike(layout);
      }
    } else if (phase === 'explode' || phase === 'crack') {
      phaseT += step;
      if (isFeed && phaseT >= 1.45) {
        spawnFreshMelon(false);
        feedTimer = 0.65;
      }
    }

    // Exploded watermelon wedge chunks physics
    for (const ch of chunks) {
      ch.vy += 880 * step;
      ch.x += ch.vx * step;
      ch.y += ch.vy * step;
      ch.rot += ch.vrot * step;
      ch.alpha = clamp(1 - Math.max(0, phaseT - 0.55) * 1.4, 0, 1);
    }

    // Juice droplets, seeds & rind chips
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= step;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      p.vy += 640 * step;
      p.x += p.vx * step;
      p.y += p.vy * step;
    }

    // Slow weeping juice beads from cracked watermelon
    for (const od of oozeDrops) {
      od.y += od.vy * step;
      od.alpha = Math.max(0, od.alpha - step * 0.26);
    }

    if (deflectedKnife) {
      deflectedKnife.vy += 960 * step;
      deflectedKnife.x += deflectedKnife.vx * step;
      deflectedKnife.y += deflectedKnife.vy * step;
      deflectedKnife.rot += deflectedKnife.vrot * step;
      deflectedKnife.alpha = Math.max(0, deflectedKnife.alpha - step * 1.1);
    }
  }

  function draw(ctx, w, h, safe = { left: 10, top: 44, right: w - 10, bottom: h - 12 }, drawOpts = {}) {
    const cx = w * 0.5;
    const availH = safe.bottom - safe.top;
    const rx = clamp(Math.min(w * 0.31, availH * 0.175), 98, 124);
    const ry = rx * 0.87;
    const melonCy = safe.top + clamp(availH * 0.34, ry + 86, 266);
    const readyBaseY = (isFeed && drawOpts.ctaTop)
      ? Math.min(drawOpts.ctaTop - 98, safe.bottom - 148)
      : (safe.bottom - 126);

    // 1. SUNLIT MINIMALIST OAK TABLETOP BACKGROUND
    drawCachedBg(ctx, w, h, '#FDF9F2', '#E8D9C2', '#F4EAD9');

    ctx.save();
    ctx.strokeStyle = 'rgba(139, 98, 53, 0.06)';
    ctx.lineWidth = 1.5;
    const plankW = Math.max(54, w / 6);
    for (let px = plankW; px < w; px += plankW) {
      ctx.beginPath(); ctx.moveTo(px, 0); ctx.lineTo(px, h); ctx.stroke();
    }
    const sunG = ctx.createLinearGradient(0, 0, w * 0.85, h * 0.55);
    sunG.addColorStop(0, 'rgba(255, 255, 255, 0.58)');
    sunG.addColorStop(0.55, 'rgba(255, 251, 235, 0.14)');
    sunG.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = sunG;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();

    // Camera impact punch shake
    const sx = shakeMag > 0.1 ? (Math.random() - 0.5) * shakeMag : 0;
    const sy = shakeMag > 0.1 ? (Math.random() - 0.5) * shakeMag : 0;

    ctx.save();
    ctx.translate(sx, sy);

    // Explosion crimson juice puddles on oak tabletop
    for (const sp of tableSplats) {
      ctx.save();
      ctx.globalAlpha = sp.alpha;
      ctx.fillStyle = '#EF4444';
      ctx.beginPath(); ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // Expanding explosion shockwave ring
    if (shockwaveA > 0.01) {
      ctx.save();
      ctx.strokeStyle = `rgba(255, 255, 255, ${shockwaveA.toFixed(2)})`;
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(cx, melonCy, shockwaveR, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = `rgba(239, 68, 68, ${(shockwaveA * 0.65).toFixed(2)})`;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx, melonCy, shockwaveR * 0.82, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    // 2. THE HERO CHILLED WATERMELON (Intact in aim / fly / crack; completely GONE & blown into wedges in explode!)
    const drawCy = melonCy + melonRecoilY;
    const enterSc = easeOutBack(enterT);
    const thresh = getBullseyeThreshold();
    const isLockedCenter = phase === 'aim' && Math.abs(aimNorm) <= thresh;

    if (phase !== 'explode') {
      // Soft ambient drop shadow on tabletop
      ctx.save();
      ctx.fillStyle = 'rgba(92, 64, 34, 0.22)';
      ctx.beginPath();
      ctx.ellipse(cx, melonCy + ry * 0.90, rx * enterSc * 0.86, 17 * enterSc, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Whole watermelon with damped wobble when cracked
      const wobAng = Math.sin(phaseT * 28) * melonWobble;
      ctx.save();
      ctx.translate(cx, drawCy);
      ctx.scale(enterSc, enterSc);
      ctx.rotate(wobAng);

      drawWholeWatermelon(ctx, rx, ry);

      // Center Sweet-Spot Target Reticle (`◎` right on watermelon heart!)
      const bullR = Math.max(10, thresh * rx);
      const pulse = 0.5 + 0.5 * Math.sin(t * 7.5);
      ctx.save();
      if (isLockedCenter) {
        // Flashes bright warm gold the split-second the knife aim sweeps across dead-center!
        ctx.fillStyle = 'rgba(250, 204, 21, 0.44)';
        ctx.beginPath(); ctx.arc(0, 0, bullR + 5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = isLockedCenter ? 'rgba(254, 240, 138, 0.36)' : 'rgba(255, 255, 255, 0.22)';
      ctx.beginPath(); ctx.arc(0, 0, bullR, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = isLockedCenter ? '#FEF08A' : 'rgba(255, 255, 255, 0.92)';
      ctx.lineWidth = isLockedCenter ? 2.8 : 2.0;
      ctx.beginPath(); ctx.arc(0, 0, bullR + (phase === 'aim' ? pulse * 1.5 : 0), 0, Math.PI * 2); ctx.stroke();

      // Tiny crisp center ruby-gold heart dot + 4 hairlines
      ctx.fillStyle = isLockedCenter ? '#FACC15' : '#EF4444';
      ctx.beginPath(); ctx.arc(0, 0, 4.8, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.strokeStyle = isLockedCenter ? '#FEF08A' : 'rgba(255,255,255,0.78)';
      ctx.lineWidth = 1.6;
      const tIn = bullR + 3, tOut = bullR + 9;
      ctx.beginPath();
      ctx.moveTo(-tOut, 0); ctx.lineTo(-tIn, 0);
      ctx.moveTo(tIn, 0); ctx.lineTo(tOut, 0);
      ctx.moveTo(0, -tOut); ctx.lineTo(0, -tIn);
      ctx.moveTo(0, tIn); ctx.lineTo(0, tOut);
      ctx.stroke();
      ctx.restore();

      // JAGGED BRANCHING CRACKS ON OFF-CENTER HIT! (Clipped cleanly inside watermelon silhouette!)
      if (phase === 'crack' && cracks.length > 0) {
        const crackProg = clamp(phaseT / 0.16, 0, 1);
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(0, 0, rx - 1, ry - 1, 0, 0, Math.PI * 2);
        ctx.clip();

        for (const br of cracks) {
          const pts = br.pts;
          if (pts.length < 2) continue;
          const totalSegs = pts.length - 1;
          const drawSegs = totalSegs * crackProg;

          // Outer dark shadow crack fissure
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.strokeStyle = crackSeverity === 'deep' ? '#450A0A' : '#14532D';
          ctx.lineWidth = br.width + 1.8;
          ctx.beginPath();
          ctx.moveTo(pts[0].x, pts[0].y);
          for (let s = 0; s < totalSegs; s++) {
            const frac = clamp(drawSegs - s, 0, 1);
            if (frac <= 0) break;
            ctx.lineTo(lerp(pts[s].x, pts[s + 1].x, frac), lerp(pts[s].y, pts[s + 1].y, frac));
          }
          ctx.stroke();

          // Inner ruby red flesh peeking through deep cracks (or pale green pith on shallow cracks!)
          ctx.strokeStyle = crackSeverity === 'deep' ? '#EF4444' : '#D9F99D';
          ctx.lineWidth = Math.max(1.2, br.width * 0.56);
          ctx.stroke();
        }
        ctx.restore();
      }

      ctx.restore(); // end watermelon transform
    }

    // 3. EXPLODED WATERMELON CHUNKS
    for (const ch of chunks) {
      drawWatermelonChunk(ctx, ch);
    }

    // 4. TRUE BOTTOM-CENTER PIVOTING SWINGING KNIFE (visibly rocks left & right like a sharp pendulum!)
    const pivotX = cx;
    const pivotY = readyBaseY + 78;
    const aimTargetX = cx + aimNorm * rx;
    const aimAngle = Math.atan2(aimTargetX - pivotX, -(drawCy - pivotY));
    const tipDistFromPivot = 88;
    const swingTipX = pivotX + Math.sin(aimAngle) * tipDistFromPivot;
    const swingTipY = pivotY - Math.cos(aimAngle) * tipDistFromPivot;

    if (phase === 'aim') {
      // Crisp subtle curved swing arc showing full left-right knife swing path!
      const maxSwingAng = Math.atan2(rx * 1.04, pivotY - drawCy);
      ctx.save();
      ctx.strokeStyle = 'rgba(139, 98, 53, 0.22)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(pivotX, pivotY, tipDistFromPivot + 6, -Math.PI * 0.5 - maxSwingAng, -Math.PI * 0.5 + maxSwingAng);
      ctx.stroke();

      // Subtle center pivot pin at bottom handle hub
      ctx.fillStyle = 'rgba(120, 53, 15, 0.25)';
      ctx.beginPath(); ctx.arc(pivotX, pivotY, 8, 0, Math.PI * 2); ctx.fill();

      // Diagonal aim sightline from pivoting blade tip straight onto the watermelon!
      ctx.strokeStyle = isLockedCenter ? 'rgba(234, 179, 8, 0.85)' : 'rgba(62, 47, 32, 0.26)';
      ctx.lineWidth = isLockedCenter ? 2.4 : 1.5;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(swingTipX, swingTipY);
      ctx.lineTo(aimTargetX, drawCy);
      ctx.stroke();
      ctx.setLineDash([]);

      // Crisp aim bead gliding across the watermelon equator!
      ctx.fillStyle = isLockedCenter ? '#FACC15' : 'rgba(255, 255, 255, 0.94)';
      ctx.beginPath(); ctx.arc(aimTargetX, drawCy, isLockedCenter ? 5.8 : 4.2, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = isLockedCenter ? '#B45309' : 'rgba(62, 47, 32, 0.55)';
      ctx.lineWidth = 1.6; ctx.stroke();
      ctx.restore();

      // Draw pivoting swinging chef knife rocking dramatically left & right!
      drawChefKnife(ctx, swingTipX, swingTipY, aimAngle, 1.10);
    } else if (phase === 'fly') {
      const endX = cx + strikeNorm * rx;
      const cN = clamp(strikeNorm, -0.96, 0.96);
      const endY = drawCy + (Math.abs(strikeNorm) <= 0.98
        ? Math.sqrt(Math.max(0.05, 1 - cN * cN)) * ry * (Math.abs(strikeNorm) <= thresh ? 0.08 : 0.42)
        : 0);
      const fAng = Math.atan2(endX - pivotX, -(drawCy - pivotY));
      const startX = pivotX + Math.sin(fAng) * tipDistFromPivot;
      const startY = pivotY - Math.cos(fAng) * tipDistFromPivot;
      const p = easeOutCubic(flyProgress);
      const kx = lerp(startX, endX, p);
      const ky = lerp(startY, endY, p);

      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(kx, ky);
      ctx.lineTo(lerp(startX, endX, Math.max(0, p - 0.35)), lerp(startY, endY, Math.max(0, p - 0.35)));
      ctx.stroke();
      ctx.restore();
      drawChefKnife(ctx, kx, ky, fAng, 1.10);
    } else if (phase === 'crack') {
      if (deflectedKnife) {
        drawChefKnife(ctx, deflectedKnife.x, deflectedKnife.y, deflectedKnife.rot, 1.05, deflectedKnife.alpha);
      } else {
        // Stuck at the EXACT diagonal swing angle off-center in the cracked watermelon!
        const cN = clamp(strikeNorm, -0.96, 0.96);
        const ix = cx + cN * rx;
        const iy = drawCy + Math.sqrt(Math.max(0.05, 1 - cN * cN)) * ry * 0.42;
        const stuckRot = Math.atan2(ix - pivotX, -(drawCy - pivotY));
        const wob = Math.sin(phaseT * 28) * melonWobble;
        drawChefKnife(ctx, ix, iy, stuckRot + wob, 1.08);

        // Crisp subtle miss-offset bracket showing how close to center you were!
        const bracketY = drawCy - ry - 18;
        ctx.save();
        ctx.strokeStyle = 'rgba(225, 29, 72, 0.75)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx, bracketY); ctx.lineTo(ix, bracketY);
        ctx.moveTo(cx, bracketY - 5); ctx.lineTo(cx, bracketY + 5);
        ctx.moveTo(ix, bracketY - 5); ctx.lineTo(ix, bracketY + 5);
        ctx.stroke();
        const dirTxt = missDir < 0 ? `偏左 ${missMm.toFixed(1)}mm` : `偏右 ${missMm.toFixed(1)}mm`;
        fillFittedText(ctx, dirTxt, (cx + ix) * 0.5, bracketY - 12, 110, 12, {
          weight: 900, color: '#BE123C', strokeColor: 'rgba(255,255,255,0.92)', strokeWidth: 3.2,
        });
        ctx.restore();
      }
    }

    // Slow weeping crimson beads from cracked rind
    for (const od of oozeDrops) {
      ctx.save();
      ctx.globalAlpha = od.alpha;
      ctx.fillStyle = '#EF4444';
      ctx.beginPath(); ctx.ellipse(od.x, od.y, od.r * 0.75, od.r * 1.35, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // Juice droplets, seeds & green rind chips
    for (const p of particles) {
      ctx.save();
      ctx.globalAlpha = clamp((p.life / p.maxLife) * 1.45, 0, 1);
      ctx.fillStyle = p.color;
      if (p.kind === 'seed') {
        ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r * 0.65, p.r * 1.25, 0.35, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    ctx.restore(); // end shake

    // Screen explosion flash
    if (flashAlpha > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${flashAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }

    // 5. TOP CLEAN MINIMAL HUD (ZERO CLUTTER!)
    if (!isFeed) {
      const topY = safe.top + 6;
      const capW = 186;
      roundRectPath(ctx, cx - capW * 0.5, topY, capW, 34, 17);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)'; ctx.fill();
      ctx.strokeStyle = streak > 0 ? 'rgba(239, 68, 68, 0.55)' : 'rgba(180, 150, 110, 0.36)';
      ctx.lineWidth = 1.5; ctx.stroke();

      const hudTxt = bestStreak > 0
        ? `🔥 ${streak}连爆  ·  🏆 ${bestStreak}`
        : (streak > 0 ? `🍉 连爆 ${streak} 颗` : '🍉 一刀正中引爆');
      fillFittedText(ctx, hudTxt, cx, topY + 17.5, capW - 16, 13.5, {
        weight: 900, color: streak > 0 ? '#E11D48' : '#3E2F20',
      });
    } else {
      const pw = 166;
      roundRectPath(ctx, cx - pw * 0.5, safe.top + 8, pw, 34, 17);
      ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.fill();
      ctx.strokeStyle = 'rgba(180,150,110,0.4)'; ctx.lineWidth = 1.4; ctx.stroke();
      const ft = phase === 'explode' ? '💥 正中红心 · 炸裂!' : (phase === 'crack' ? '💔 偏了 · 只是裂开' : '🎯 瞄准红心一刀炸瓜');
      fillFittedText(ctx, ft, cx, safe.top + 25.5, pw - 14, 13.5, {
        weight: 900, color: phase === 'explode' ? '#E11D48' : '#3E2F20',
      });
    }

    // 6. BOTTOM RESULT FEEDBACK CARD (Explode Celebration OR Off-Center Crack Comparison!)
    if (!isFeed && (phase === 'explode' || phase === 'crack')) {
      const isBoom = phase === 'explode';
      const pop = easeOutCubic(Math.min(1, phaseT / 0.24));
      const cardW = Math.min(324, w - 28);
      const cardH = 196;
      const cardX = cx - cardW * 0.5;
      const cardY = clamp(safe.bottom - cardH - 68, melonCy + ry + 32, safe.bottom - cardH - 60) + (1 - pop) * 20;

      ctx.save();
      ctx.globalAlpha = pop;
      ctx.shadowColor = 'rgba(92, 68, 40, 0.16)';
      ctx.shadowBlur = 22;
      ctx.shadowOffsetY = 8;
      roundRectPath(ctx, cardX, cardY, cardW, cardH, 22);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = pop;
      roundRectPath(ctx, cardX, cardY, cardW, cardH, 22);
      ctx.strokeStyle = isBoom ? '#34D399' : 'rgba(214, 198, 174, 0.88)';
      ctx.lineWidth = isBoom ? 2.0 : 1.4;
      ctx.stroke();

      // Header row: Outcome title + Streak/Best pill
      const title = isBoom
        ? '💥 正中红心 · 爆汁!'
        : (crackSeverity === 'deep' ? '🍉 只裂开了大口子!' : (crackSeverity === 'graze' ? '💨 擦边滑开了!' : '🍉 瓜皮只裂了小缝'));
      fillFittedText(ctx, title, cardX + 20, cardY + 34, cardW - 126, 20, {
        weight: 900, color: isBoom ? '#059669' : '#E11D48', align: 'left',
      });

      const pillW = 94, pillH = 26;
      const pillX = cardX + cardW - pillW - 16;
      const pillY = cardY + 21;
      roundRectPath(ctx, pillX, pillY, pillW, pillH, 13);
      ctx.fillStyle = isBoom ? '#D1FAE5' : '#FFF1F2'; ctx.fill();
      ctx.strokeStyle = isBoom ? '#34D399' : '#FDA4AF'; ctx.lineWidth = 1.3; ctx.stroke();
      const pillTxt = isBoom ? `🔥 ${streak}连爆` : (lastRunStreak > 0 ? `终结 ${lastRunStreak}连` : '未引爆');
      fillFittedText(ctx, pillTxt, pillX + pillW * 0.5, pillY + 13.5, pillW - 10, 12, {
        weight: 900, color: isBoom ? '#047857' : '#BE123C',
      });

      // Subline: Precision % & center offset
      const subStr = isBoom
        ? `精准度 ${precisionPct.toFixed(1)}%  ·  误差仅 ${missMm.toFixed(1)}mm`
        : `精准度 ${precisionPct.toFixed(1)}%  ·  ${missDir < 0 ? '偏左' : '偏右'} ${missMm.toFixed(1)}mm`;
      fillFittedText(ctx, subStr, cardX + 20, cardY + 64, cardW - 40, 13, {
        weight: 800, color: '#78624C', align: 'left',
      });

      // Divider
      ctx.strokeStyle = 'rgba(226, 215, 198, 0.72)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(cardX + 18, cardY + 84); ctx.lineTo(cardX + cardW - 18, cardY + 84); ctx.stroke();

      // Precision Comparison Bar (0..100% with Bullseye Boom threshold line & Best marker!)
      const barX = cardX + 20;
      const barW = cardW - 40;
      const barY = cardY + 124;
      const barH = 10;
      const boomPct = Math.round((100 - Math.pow(thresh, 0.94) * 92) * 10) / 10;

      roundRectPath(ctx, barX, barY, barW, barH, 5);
      ctx.fillStyle = '#F3EDE2'; ctx.fill();
      // Highlight green bullseye detonation zone on far right of bar!
      const boomX = barX + barW * clamp(boomPct / 100, 0.75, 0.96);
      roundRectPath(ctx, boomX, barY, barX + barW - boomX, barH, 5);
      ctx.fillStyle = 'rgba(16, 185, 129, 0.25)'; ctx.fill();

      const curFrac = clamp(precisionPct / 100, 0.03, 1);
      roundRectPath(ctx, barX, barY, barW * curFrac, barH, 5);
      ctx.fillStyle = isBoom ? '#059669' : '#E11D48'; ctx.fill();

      // Bullseye threshold pin
      ctx.strokeStyle = '#059669'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(boomX, barY - 4); ctx.lineTo(boomX, barY + barH + 4); ctx.stroke();
      fillFittedText(ctx, `引爆线${Math.round(boomPct)}%`, clamp(boomX, barX + 36, barX + barW - 34), barY - 14, 72, 10.5, {
        weight: 900, color: '#059669',
      });

      // Global average pin
      const avgX = barX + barW * (GLOBAL_AVG_PRECISION / 100);
      ctx.strokeStyle = '#64748B'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(avgX, barY - 4); ctx.lineTo(avgX, barY + barH + 4); ctx.stroke();
      fillFittedText(ctx, `均值${Math.round(GLOBAL_AVG_PRECISION)}%`, Math.min(avgX, boomX - 66), barY - 14, 58, 10.5, {
        weight: 800, color: '#64748B',
      });

      // Current precision dot
      const curX = barX + barW * curFrac;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath(); ctx.arc(curX, barY + barH * 0.5, 7, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = isBoom ? '#059669' : '#E11D48'; ctx.lineWidth = 3; ctx.stroke();

      const pct = percentileFromPrecision(precisionPct);
      fillFittedText(ctx, `超越 ${pct.toFixed(1)}% 玩家`, barX, barY + 32, barW * 0.52, 13, {
        weight: 900, color: '#3E2F20', align: 'left',
      });
      fillFittedText(ctx, `最高连爆 ${bestStreak} 颗 · 最高 ${bestPrecision.toFixed(1)}%`, barX + barW, barY + 32, barW * 0.50, 11.5, {
        weight: 800, color: '#78624C', align: 'right',
      });

      ctx.restore();

      // Instant 1-tap Next / Retry Pill directly below card!
      const canNext = (isBoom && phaseT >= 0.44) || (!isBoom && phaseT >= 0.34);
      if (canNext) {
        const btnW = Math.min(238, w - 52);
        const btnH = 46;
        const btnY = Math.min(safe.bottom - btnH - 6, cardY + cardH + 14);
        const pScale = 1 + Math.sin(t * 5.2) * 0.015;
        ctx.save();
        ctx.translate(cx, btnY + btnH * 0.5);
        ctx.scale(pScale, pScale);
        ctx.shadowColor = isBoom ? 'rgba(5, 150, 105, 0.32)' : 'rgba(225, 29, 72, 0.30)';
        ctx.shadowBlur = 15;
        ctx.shadowOffsetY = 4;
        roundRectPath(ctx, -btnW * 0.5, -btnH * 0.5, btnW, btnH, 23);
        ctx.fillStyle = isBoom ? '#059669' : '#E11D48';
        ctx.fill();
        ctx.restore();
        fillFittedText(ctx, isBoom ? '🍉 再炸下一颗' : '🔪 再切一刀', cx, btnY + btnH * 0.5 + 0.5, btnW - 24, 16, {
          weight: 900, color: '#FFFFFF',
        });
      }
    }

    return { cx, melonCy, rx, ry, readyBaseY };
  }

  reset();

  return {
    audio,
    update,
    draw,
    triggerTap,
    reset,
    getState() {
      return {
        phase, streak, bestStreak, bestPrecision, totalExploded,
        aimNorm, strikeNorm, precisionPct, missMm, crackSeverity,
        bullseyeThreshold: getBullseyeThreshold(),
        swingSpeed,
      };
    },
    // Deterministic verification hooks for Playwright mobile testing
    _testSetAim(norm) {
      phase = 'aim';
      phaseT = 0.2;
      enterT = 1;
      const c = clamp(norm, -1.0, 1.0);
      swingPhase = Math.asin(c);
      const sw = computeSwing(swingPhase);
      aimNorm = sw.norm;
      knifeAngle = sw.ang;
    },
    _testStrike(norm, settleSteps = 10) {
      phase = 'aim';
      enterT = 1;
      launchKnife(norm);
      const fakeLayout = { cx: 195, melonCy: 272, rx: 118, ry: 104, readyBaseY: 660 };
      flyProgress = 1;
      resolveStrike(fakeLayout);
      hitStop = 0;
      for (let i = 0; i < settleSteps; i++) update(0.048, fakeLayout);
    },
  };
}
