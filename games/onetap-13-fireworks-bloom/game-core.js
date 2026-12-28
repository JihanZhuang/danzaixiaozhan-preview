/**
 * 《一指对决：烈焰巨龙 VS 水刃忍蛙》 (Single-Scene Precision Pendulum Elemental Clash!)
 * - ONE dramatic ufotable / Makoto Shinkai twilight mountain-lake arena with real-time water reflections.
 * - Left: Roaring Winged Flame Dragon (`flame_dragon.png`); Right: Leaping Water Ninja Frog (`water_frog.png`).
 * - Bottom: Hypnotic glowing astrolabe swinging power pendulum needle (`力度摇摆针`) — tap ONCE!
 * - Closer to dead center (`100.00分`) -> more jaw-dropping elemental beam & giant shuriken clash across 7 tiers:
 *     0~29:  💨 哑火社死 (soot puff + floppy water drop + giant anime sweat drops)
 *     30~54: ✨ 火星碰水花 (modest fireball vs mini shuriken)
 *     55~74: ⚡ 喷射火焰 VS 水手里剑 (continuous fire stream vs spinning hydro shuriken)
 *     75~87: 🔥 爆裂燃烧 VS 飞水手里剑 (fighter dash + oversized blast burn & giant shuriken)
 *     88~94: 🌌 苍蓝龙炎 VS 羁绊水刃 (speedlines + aurora + yin-yang fire/water vortex)
 *     95~98: 🐉 蓝焰觉醒 VS 黄金手里剑 (impact frame + electric blue mega dragon flame vs golden shuriken!)
 *     99~100:👑 宿命终极对决 (space fracture + 12-petal cosmic fire-ice mandala + lightning + meteor shower!)
 * - TRUE PEAK-MOMENT FREEZE (`📸 炫耀截图`): Automatically snapshots the exact full-Retina peak climax frame
 *   onto an offscreen canvas (`peakCanvas`) so Poster Mode ALWAYS preserves the single most breathtaking instant!
 */
import { roundRectPath, fillFittedText, createJuice } from '../../shared/canvas-ui.js';
import { createOneTapAudio } from '../../shared/onetap-audio.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;

const TIERS = [
  { min: 0,  id: 0, name: '哑火社死',   tag: '互相尴尬',     color: '#94A3B8', icon: '💨' },
  { min: 30, id: 1, name: '火星碰水花', tag: '小试身手',     color: '#FDA4AF', icon: '✨' },
  { min: 55, id: 2, name: '烈焰碰水刃', tag: '针锋相对',     color: '#67E8F9', icon: '⚡' },
  { min: 75, id: 3, name: '爆裂手里剑', tag: '冰火激荡',     color: '#FDE047', icon: '🔥' },
  { min: 88, id: 4, name: '苍蓝羁绊斩', tag: '太极龙卷',     color: '#C084FC', icon: '🌌' },
  { min: 95, id: 5, name: '蓝焰黄金剑', tag: '超进化对波',   color: '#FBBF24', icon: '🐉' },
  { min: 99, id: 6, name: '宿命终极战', tag: '维度碎裂神迹', color: '#FEF08A', icon: '👑' },
];

function getTier(score) {
  for (let i = TIERS.length - 1; i >= 0; i--) {
    if (score >= TIERS[i].min) return TIERS[i];
  }
  return TIERS[0];
}

function getBeatPct(score) {
  if (score >= 99.9) return '99.99%';
  if (score >= 99.0) return (99.0 + (score - 99.0) * 0.98).toFixed(2) + '%';
  if (score >= 95.0) return (94.0 + (score - 95.0) * 1.25).toFixed(1) + '%';
  if (score >= 88.0) return (82.0 + (score - 88.0) * 1.71).toFixed(1) + '%';
  if (score >= 75.0) return (60.0 + (score - 75.0) * 1.69).toFixed(1) + '%';
  if (score >= 55.0) return (34.0 + (score - 55.0) * 1.30).toFixed(1) + '%';
  if (score >= 30.0) return (12.0 + (score - 30.0) * 0.88).toFixed(1) + '%';
  return Math.max(1.2, score * 0.4).toFixed(1) + '%';
}

// Pre-baked crisp jewel-like radial glow sprites (zero per-particle shadowBlur -> locked 60fps!)
const PALETTE_DEFS = {
  white:   ['#FFFFFF', 'rgba(224,242,254,0.70)', 'rgba(186,230,253,0.18)', 'rgba(186,230,253,0)'],
  gold:    ['#FFFBEB', 'rgba(253,224,71,0.82)',  'rgba(245,158,11,0.24)',  'rgba(245,158,11,0)'],
  amber:   ['#FFF7ED', 'rgba(251,146,60,0.84)',  'rgba(234,88,12,0.26)',   'rgba(234,88,12,0)'],
  crimson: ['#FFF1F2', 'rgba(251,113,133,0.82)', 'rgba(225,29,72,0.26)',   'rgba(225,29,72,0)'],
  cyan:    ['#ECFEFF', 'rgba(56,189,248,0.84)',  'rgba(6,182,212,0.26)',   'rgba(6,182,212,0)'],
  blue:    ['#EFF6FF', 'rgba(96,165,250,0.84)',  'rgba(37,99,235,0.26)',   'rgba(37,99,235,0)'],
  violet:  ['#F5F3FF', 'rgba(192,132,252,0.82)', 'rgba(124,58,237,0.24)',  'rgba(124,58,237,0)'],
  magenta: ['#FDF4FF', 'rgba(244,114,182,0.82)', 'rgba(192,38,211,0.24)',  'rgba(192,38,211,0)'],
};

const COLOR_HEX = {
  white: '#FFFFFF',
  gold: '#FDE047',
  amber: '#FB923C',
  crimson: '#FB7185',
  cyan: '#38BDF8',
  blue: '#60A5FA',
  violet: '#C084FC',
  magenta: '#F472B6',
};

let _glowSprites = null;
function getGlowSprites() {
  if (_glowSprites || typeof document === 'undefined') return _glowSprites;
  _glowSprites = {};
  for (const [key, [c0, c1, c2, c3]] of Object.entries(PALETTE_DEFS)) {
    const c = document.createElement('canvas');
    c.width = 48; c.height = 48;
    const gctx = c.getContext('2d');
    const g = gctx.createRadialGradient(24, 24, 0.5, 24, 24, 23);
    g.addColorStop(0.00, c0);
    g.addColorStop(0.15, c0);
    g.addColorStop(0.34, c1);
    g.addColorStop(0.64, c2);
    g.addColorStop(1.00, c3);
    gctx.fillStyle = g;
    gctx.fillRect(0, 0, 48, 48);
    _glowSprites[key] = c;
  }
  return _glowSprites;
}

export function createFireworksBloomCore({ isFeed = false } = {}) {
  const audio = createOneTapAudio(
    ['needle_tick', 'flame_roar', 'shuriken_clash', 'dud_pfft', 'boom_mid', 'boom_epic', 'crackle_rain', 'miracle_chord'],
    './assets/'
  );
  const juice = createJuice();

  const bgImg = typeof Image !== 'undefined' ? new Image() : null;
  const dragonImg = typeof Image !== 'undefined' ? new Image() : null;
  const frogImg = typeof Image !== 'undefined' ? new Image() : null;
  if (bgImg) bgImg.src = './assets/arena_bg.jpg';
  if (dragonImg) dragonImg.src = './assets/flame_dragon.png';
  if (frogImg) frogImg.src = './assets/water_frog.png';

  // Offscreen Retina Peak-Moment Snapshot Buffer (`留住最美瞬间!!`)
  const peakCanvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  const peakCtx = peakCanvas ? peakCanvas.getContext('2d') : null;
  let peakCaptured = false;
  let peakCaptureTime = 0.72;
  let shutterFlash = 0;

  const BEST_KEY = 'dragon_frog_clash_best_v1';
  let bestScore = 0;
  let playCount = 0;
  try {
    const saved = typeof localStorage !== 'undefined' ? parseFloat(localStorage.getItem(BEST_KEY) || '0') : 0;
    if (!Number.isNaN(saved) && saved > 0) bestScore = saved;
  } catch (_) {}

  // State machine: 'aim' | 'charge' | 'clash'
  let t = 0;
  let phase = 'aim';
  let phaseT = 0;
  let posterMode = false;

  // Precision swinging pendulum needle (`norm ∈ [-1, +1]`, `0` = dead center 100.00分!)
  const MAX_ANG = 1.10;
  let swingPhase = -0.85;
  const swingSpeed = 2.22;
  let needleNorm = 0;
  let prevNeedleSign = 0;
  let centerFlash = 0;
  const needleTrail = [];

  // Shot outcome & dynamic choreography state
  let lockedNorm = 0;
  let curScore = 0;
  let curTier = TIERS[0];
  let isNewBest = false;
  let gaugeAlpha = 1;
  let hitStop = 0;
  let impactInvertT = 0; // Dramatic ufotable monochrome impact flash on Tier 5/6!
  let screenFlash = 0;
  let auroraAlpha = 0;
  let auroraPhase = 0;
  let clashExploded = false;
  let wave2Fired = false;
  let wave3Fired = false;

  // Fighter dynamic animation offsets (`dash`, `recoil`, `chargeGlow`)
  let fighterDash = 0;
  let fighterRecoil = 0;
  let beamStrength = 0;
  let shurikenAngle = 0;
  let shurikenScale = 0;
  let sweatAlpha = 0;

  // Ambient twinkling stars
  const stars = Array.from({ length: 42 }, (_, i) => ({
    x: (Math.sin(i * 91.7 + 1.3) * 0.5 + 0.5),
    y: 0.04 + (Math.sin(i * 37.1 + 4.9) * 0.5 + 0.5) * 0.54,
    r: 0.7 + (i % 3) * 0.45,
    ph: i * 1.7,
    sp: 1.6 + (i % 4) * 0.65,
  }));

  // Space-fracture crack segments for Tier 6 (99+ 维度碎裂!)
  const spaceCracks = Array.from({ length: 10 }, (_, i) => {
    const a = (i / 10) * Math.PI * 2 + 0.18;
    return {
      ang: a,
      len: 0.34 + (i % 3) * 0.14,
      kink: (i % 2 === 0 ? 1 : -1) * 0.14,
    };
  });

  // Active VFX entities
  const particles = [];
  const smokes = [];
  const ripples = [];
  const shockwaves = [];
  const bolts = []; // Crackling fire/water lightning arcs!
  const MAX_PARTICLES = 780;

  let feedCycleT = 0;
  let feedFired = false;

  function pushParticle(p) {
    if (particles.length >= MAX_PARTICLES) particles.shift();
    particles.push(p);
  }

  function resetAim(preserveSky = false) {
    phase = 'aim';
    phaseT = 0;
    posterMode = false;
    swingPhase = (Math.random() < 0.5 ? -1 : 1) * (0.72 + Math.random() * 0.68);
    needleNorm = Math.sin(swingPhase);
    prevNeedleSign = Math.sign(needleNorm);
    needleTrail.length = 0;
    gaugeAlpha = 1;
    isNewBest = false;
    peakCaptured = false;
    clashExploded = false;
    wave2Fired = false;
    wave3Fired = false;
    fighterDash = 0;
    fighterRecoil = 0;
    beamStrength = 0;
    shurikenScale = 0;
    sweatAlpha = 0;
    impactInvertT = 0;
    if (!preserveSky) {
      particles.length = 0;
      smokes.length = 0;
      ripples.length = 0;
      shockwaves.length = 0;
      bolts.length = 0;
      auroraAlpha = 0;
    }
  }

  function spawnLightningBolt(x0, y0, x1, y1, color, life = 0.24) {
    const pts = [{ x: x0, y: y0 }];
    const steps = 6;
    for (let i = 1; i < steps; i++) {
      const f = i / steps;
      pts.push({
        x: lerp(x0, x1, f) + (Math.random() - 0.5) * 34,
        y: lerp(y0, y1, f) + (Math.random() - 0.5) * 34,
      });
    }
    pts.push({ x: x1, y: y1 });
    bolts.push({ pts, color, life, maxLife: life });
  }

  function burstClashWave(cx, cy, w, h, waveNo) {
    const tierId = curTier.id;
    const isMega = tierId >= 5;
    const fireCol = isMega ? 'blue' : 'amber';
    const fireCol2 = isMega ? 'gold' : 'crimson';
    const waterCol = isMega ? 'gold' : 'cyan';
    const waterCol2 = 'white';

    if (tierId === 0) {
      // Hilarious soot puff & dripping water balloon flop!
      if (!isFeed) audio.play('dud_pfft', 0.88, 0.96);
      sweatAlpha = 1.0;
      for (let i = 0; i < 14; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 14 + Math.random() * 44;
        smokes.push({
          x: cx - 36 + (Math.random() - 0.5) * 18,
          y: cy + 28 + (Math.random() - 0.5) * 14,
          vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 16,
          r: 10 + Math.random() * 14, life: 1.0, decay: 0.52,
        });
      }
      for (let i = 0; i < 10; i++) {
        const a = Math.random() * Math.PI * 2;
        pushParticle({
          x: cx + 32, y: cy + 32,
          vx: Math.cos(a) * (35 + Math.random() * 45), vy: Math.sin(a) * 40 + 40,
          drag: 0.96, grav: 240, size: 7, color: 'cyan',
          life: 0.65, maxLife: 0.65, trail: [], maxTrail: 3, strobe: false, willow: false,
        });
      }
      ripples.push({ x: cx + 28, y: h * 0.77, r: 4, maxR: 52, alpha: 0.85, delay: 0.25 });
      return;
    }

    // Audio + Impact punch
    if (!isFeed) {
      if (waveNo === 1) {
        audio.play(tierId >= 4 ? 'shuriken_clash' : 'boom_mid', tierId >= 4 ? 0.94 : 0.78, 0.95 + (tierId * 0.03));
      } else if (waveNo === 2 && tierId >= 4) {
        audio.play('boom_epic', 0.86, 1.04);
      }
    }
    juice.punch(tierId >= 5 ? 10 : (tierId >= 3 ? 6 : 3.5), 0, 1, 0);

    if (waveNo === 1) {
      // Shockwave rings
      shockwaves.push({
        x: cx, y: cy, r: 10,
        maxR: Math.max(w, h) * (tierId >= 6 ? 0.72 : (tierId >= 4 ? 0.48 : 0.30)),
        alpha: 0.95, color: isMega ? '#FEF08A' : '#FFFFFF', lw: tierId >= 5 ? 6 : 3.2,
      });
      if (tierId >= 4) {
        shockwaves.push({
          x: cx, y: cy, r: 4, maxR: Math.max(w, h) * 0.44,
          alpha: 0.82, color: '#38BDF8', lw: 3.5,
        });
      }

      // Split Fire-Left vs Water-Right Elemental Nova Ring!
      const ringN = 36 + tierId * 18;
      const spdScale = 0.65 + tierId * 0.14;
      for (let i = 0; i < ringN; i++) {
        const a = (i / ringN) * Math.PI * 2 + (Math.random() - 0.5) * 0.08;
        const isLeftHalf = Math.cos(a) < 0;
        const col = isLeftHalf ? (i % 3 === 0 ? fireCol2 : fireCol) : (i % 3 === 0 ? waterCol2 : waterCol);
        const spd = (80 + Math.random() * 140) * spdScale;
        pushParticle({
          x: cx, y: cy, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
          drag: 0.96, grav: 58, size: 9 + Math.random() * 6, color: col,
          life: 1.55 + Math.random() * 0.75, maxLife: 2.3, trail: [], maxTrail: tierId >= 4 ? 12 : 7,
          strobe: i % 3 === 0, willow: tierId >= 4 && i % 4 === 0,
        });
      }

      // Yin-Yang Twin Spiral Dragon & Hydro Vortex for Tier 4+!
      if (tierId >= 4) {
        const arms = tierId >= 6 ? 6 : 4;
        const nSp = tierId >= 6 ? 150 : 96;
        for (let i = 0; i < nSp; i++) {
          const arm = i % arms;
          const tf = Math.floor(i / arms) / (nSp / arms);
          const a = (arm / arms) * Math.PI * 2 + tf * 1.65;
          const isFireArm = arm % 2 === 0;
          const col = isFireArm ? (tf < 0.25 ? 'white' : (isMega ? 'blue' : 'amber')) : (tf < 0.25 ? 'white' : (isMega ? 'gold' : 'cyan'));
          const spd = (48 + tf * (tierId >= 6 ? 235 : 175));
          pushParticle({
            x: cx, y: cy, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
            drag: 0.966, grav: 44, size: 9 + tf * 6, color: col,
            life: 2.0 + Math.random() * 0.9, maxLife: 2.9, trail: [], maxTrail: 13,
            strobe: i % 3 === 0, willow: tf > 0.65,
          });
        }
      }

      // Crackling elemental lightning bolts radiating from the clash!
      const boltN = tierId >= 6 ? 10 : (tierId >= 4 ? 5 : 0);
      for (let b = 0; b < boltN; b++) {
        const a = (b / boltN) * Math.PI * 2 + Math.random() * 0.3;
        const len = 110 + Math.random() * 140;
        spawnLightningBolt(cx, cy, cx + Math.cos(a) * len, cy + Math.sin(a) * len, b % 2 === 0 ? '#FEF08A' : '#38BDF8', 0.35 + Math.random() * 0.25);
      }
    } else if (waveNo === 2 && tierId >= 4) {
      // Secondary sculpted 12-Petal Fire-Ice Celestial Lotus Mandala + Flanking Bursts!
      const petals = 12;
      const n = tierId >= 6 ? 132 : 84;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const petalMod = 0.55 + 0.50 * Math.abs(Math.sin(a * (petals * 0.5)));
        const spd = (tierId >= 6 ? 215 : 165) * petalMod;
        const col = petalMod > 0.88 ? 'white' : (Math.cos(a) < 0 ? (isMega ? 'blue' : 'amber') : (isMega ? 'gold' : 'cyan'));
        pushParticle({
          x: cx, y: cy, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
          drag: 0.964, grav: 58, size: 10 + petalMod * 4, color: col,
          life: 2.1 + Math.random() * 0.6, maxLife: 2.7, trail: [], maxTrail: 12,
          strobe: i % 2 === 0, willow: petalMod > 0.84,
        });
      }
      if (tierId >= 5) {
        // Twin weeping golden-cyan willow cascades framing the arena!
        for (const side of [-1, 1]) {
          const sx = cx + side * w * 0.29;
          const sy = cy - h * 0.11;
          for (let i = 0; i < 42; i++) {
            const a = (i / 42) * Math.PI * 2;
            const spd = 55 + Math.random() * 95;
            pushParticle({
              x: sx, y: sy, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 16,
              drag: 0.968, grav: 112, size: 9, color: side < 0 ? (isMega ? 'blue' : 'amber') : (isMega ? 'gold' : 'cyan'),
              life: 2.0 + Math.random() * 0.8, maxLife: 2.8, trail: [], maxTrail: 14,
              strobe: i % 3 === 0, willow: true,
            });
          }
        }
      }
    } else if (waveNo === 3 && tierId >= 6) {
      // TIER 6 GRAND CROWN FINALE: Rainbow-Gold Supernova Rain & Diamond Strobes!
      const cols = ['gold', 'cyan', 'blue', 'magenta', 'violet', 'white'];
      for (let i = 0; i < 96; i++) {
        const a = (i / 96) * Math.PI * 2;
        const starR = 0.72 + 0.34 * Math.cos(a * 8);
        const spd = 205 * starR;
        pushParticle({
          x: cx, y: cy - 14, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
          drag: 0.965, grav: 68, size: 11, color: cols[i % cols.length],
          life: 2.2 + Math.random() * 0.7, maxLife: 2.9, trail: [], maxTrail: 11,
          strobe: true, willow: true,
        });
      }
      for (let b = 0; b < 6; b++) {
        const a = Math.random() * Math.PI * 2;
        spawnLightningBolt(cx, cy, cx + Math.cos(a) * 190, cy + Math.sin(a) * 190, b % 2 === 0 ? '#FEF08A' : '#60A5FA', 0.32);
      }
    }
  }

  function fireShot(layout, overrideScore = null) {
    if (typeof overrideScore === 'number') {
      curScore = clamp(Math.round(overrideScore * 100) / 100, 0, 100);
      const err = Math.pow(clamp(1 - curScore / 100, 0, 1), 1 / 1.28);
      lockedNorm = err * (Math.random() < 0.5 ? -1 : 1);
      needleNorm = lockedNorm;
    } else {
      lockedNorm = needleNorm;
      const err = Math.abs(lockedNorm);
      const raw = err < 0.0045 ? 100.00 : Math.max(0, 100 * (1 - Math.pow(err, 1.28)));
      curScore = Math.round(raw * 100) / 100;
    }

    curTier = getTier(curScore);
    phase = 'charge';
    phaseT = 0;
    posterMode = false;
    peakCaptured = false;
    clashExploded = false;
    wave2Fired = false;
    wave3Fired = false;
    sweatAlpha = 0;
    playCount++;

    // Optimal moment during clash when Golden Shuriken, twin beams, cosmic willows & lake reflection are all crystal-clear!
    peakCaptureTime = curTier.id >= 6 ? 0.96 : (curTier.id >= 4 ? 0.72 : 0.44);

    isNewBest = false;
    if (!isFeed && curScore > bestScore) {
      bestScore = curScore;
      isNewBest = playCount > 1 || curScore >= 75;
      try { if (typeof localStorage !== 'undefined') localStorage.setItem(BEST_KEY, String(bestScore)); } catch (_) {}
    }

    if (!isFeed) {
      audio.play('needle_tick', 0.86, 0.95 + (curScore / 100) * 0.35);
      if (curTier.id > 0) {
        audio.play('flame_roar', 0.85, 0.94 + (curScore / 100) * 0.16);
      }
      if (curTier.id >= 5) {
        setTimeout(() => {
          if (phase !== 'aim') audio.play('miracle_chord', curTier.id === 6 ? 0.95 : 0.80, curTier.id === 6 ? 1.04 : 0.98);
        }, 420);
        setTimeout(() => {
          if (phase !== 'aim') audio.play('crackle_rain', 0.74, 1.0);
        }, 850);
      } else if (curTier.id >= 3) {
        setTimeout(() => {
          if (phase !== 'aim') audio.play('crackle_rain', 0.56, 1.02);
        }, 780);
      }
    }
    juice.punch(curTier.id >= 5 ? 6 : 3, 0, 1, 0);
  }

  function triggerTap(pt, layout) {
    audio.unlock();
    if (posterMode) {
      posterMode = false;
      audio.play('needle_tick', 0.62, 1.12);
      return true;
    }
    if (phase === 'aim') {
      fireShot(layout);
      return true;
    }
    if (phase === 'clash' && phaseT >= 0.85) {
      if (pt && layout && layout.posterBtn) {
        const b = layout.posterBtn;
        if (pt.x >= b.x && pt.x <= b.x + b.w && pt.y >= b.y && pt.y <= b.y + b.h) {
          posterMode = true;
          audio.play('needle_tick', 0.72, 1.25);
          return true;
        }
      }
      if (pt && layout && layout.retryBtn) {
        const b = layout.retryBtn;
        if (pt.x >= b.x && pt.x <= b.x + b.w && pt.y >= b.y && pt.y <= b.y + b.h) {
          audio.play('needle_tick', 0.65, 1.12);
          resetAim(true);
          return true;
        }
      }
      if (phaseT >= 1.65) {
        audio.play('needle_tick', 0.65, 1.12);
        resetAim(true);
        return true;
      }
    }
    return false;
  }

  function update(dt, layout) {
    const step = Math.min(dt, 0.05);
    t += step;
    juice.update(step);

    if (hitStop > 0) { hitStop -= step; return; }
    if (impactInvertT > 0) impactInvertT = Math.max(0, impactInvertT - step);
    if (screenFlash > 0) screenFlash = Math.max(0, screenFlash - step * 2.8);
    if (shutterFlash > 0) shutterFlash = Math.max(0, shutterFlash - step * 4.5);
    if (centerFlash > 0) centerFlash = Math.max(0, centerFlash - step * 4.2);

    const w = layout ? layout.w : 390;
    const h = layout ? layout.h : 844;
    const clashX = w * 0.5;
    const clashY = h * 0.27;

    // Feed auto-showcase loop
    if (isFeed) {
      feedCycleT += step;
      if (phase === 'aim') {
        swingPhase += step * 2.1;
        needleNorm = Math.sin(swingPhase);
        needleTrail.push(needleNorm);
        if (needleTrail.length > 9) needleTrail.shift();
        if (!feedFired && feedCycleT > 0.95 && Math.abs(needleNorm) < 0.07) {
          feedFired = true;
          fireShot(layout, 99.64);
        }
      } else if (phase === 'clash' && phaseT > 4.2) {
        feedCycleT = 0;
        feedFired = false;
        resetAim(true);
      }
    } else if (phase === 'aim') {
      phaseT += step;
      swingPhase += step * swingSpeed;
      needleNorm = Math.sin(swingPhase);
      const curSign = Math.sign(needleNorm);
      if (curSign !== 0 && prevNeedleSign !== 0 && curSign !== prevNeedleSign) centerFlash = 1.0;
      if (curSign !== 0) prevNeedleSign = curSign;
      needleTrail.push(needleNorm);
      if (needleTrail.length > 9) needleTrail.shift();
      gaugeAlpha = Math.min(1, gaugeAlpha + step * 4.5);
      fighterDash += (0 - fighterDash) * Math.min(1, step * 6);
      fighterRecoil += (0 - fighterRecoil) * Math.min(1, step * 6);
      beamStrength = Math.max(0, beamStrength - step * 4);
      shurikenScale = Math.max(0, shurikenScale - step * 4);
    }

    if (phase === 'charge') {
      phaseT += step;
      gaugeAlpha = Math.max(0, gaugeAlpha - step * 4.8);
      const chargeDur = curTier.id === 0 ? 0.28 : 0.36;
      const u = clamp(phaseT / chargeDur, 0, 1);
      fighterDash = u * (curTier.id >= 3 ? 1.0 : 0.45);
      shurikenScale = u * (0.45 + curTier.id * 0.10);
      shurikenAngle += step * (10 + curTier.id * 3);
      beamStrength = curTier.id > 0 ? u : 0;

      if (phaseT >= chargeDur) {
        phase = 'clash';
        phaseT = 0;
        if (curTier.id >= 5) {
          hitStop = curTier.id === 6 ? 0.085 : 0.055;
          impactInvertT = curTier.id === 6 ? 0.08 : 0.05;
          screenFlash = curTier.id === 6 ? 0.62 : 0.36;
        }
        clashExploded = true;
        fighterRecoil = curTier.id > 0 ? 1.0 : 0.2;
        burstClashWave(clashX, clashY, w, h, 1);
      }
    } else if (phase === 'clash') {
      phaseT += step;
      gaugeAlpha = Math.max(0, gaugeAlpha - step * 4.5);
      shurikenAngle += step * (14 + curTier.id * 3.5);
      fighterRecoil += (0 - fighterRecoil) * Math.min(1, step * 2.4);

      const clashHold = curTier.id >= 5 ? 1.55 : (curTier.id >= 3 ? 1.15 : 0.75);
      if (curTier.id > 0) {
        beamStrength = phaseT < clashHold ? 1.0 : Math.max(0, 1 - (phaseT - clashHold) * 1.4);
        shurikenScale = (0.55 + curTier.id * 0.11) * (phaseT < clashHold ? (1 + Math.sin(t * 28) * 0.05) : Math.max(0, 1 - (phaseT - clashHold) * 1.2));
      } else {
        beamStrength = 0; shurikenScale = 0;
      }

      if (!wave2Fired && phaseT >= 0.34 && curTier.id >= 4) {
        wave2Fired = true;
        burstClashWave(clashX, clashY, w, h, 2);
      }
      if (!wave3Fired && phaseT >= 0.62 && curTier.id >= 6) {
        wave3Fired = true;
        burstClashWave(clashX, clashY, w, h, 3);
      }

      const targetAurora = curTier.id >= 6 ? 0.72 : (curTier.id === 5 ? 0.54 : (curTier.id === 4 ? 0.38 : 0));
      if (phaseT < 3.4) auroraAlpha += (targetAurora - auroraAlpha) * Math.min(1, step * 2.8);
      else auroraAlpha = Math.max(0, auroraAlpha - step * 0.45);
      auroraPhase += step * 0.55;

      if (beamStrength > 0.35 && curTier.id >= 2 && Math.random() < 0.75) {
        const a = Math.random() * Math.PI * 2;
        const spd = 75 + Math.random() * 145;
        const isMega = curTier.id >= 5;
        pushParticle({
          x: clashX + (Math.random() - 0.5) * 18,
          y: clashY + (Math.random() - 0.5) * 18,
          vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
          drag: 0.95, grav: 65, size: 7.5,
          color: Math.random() < 0.5 ? (isMega ? 'blue' : 'amber') : (isMega ? 'gold' : 'cyan'),
          life: 0.55, maxLife: 0.55, trail: [], maxTrail: 5, strobe: true, willow: false,
        });
      }
    }

    // Update particles, smokes, ripples, shockwaves, lightning bolts
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= step;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      if (p.maxTrail > 0) {
        p.trail.push({ x: p.x, y: p.y });
        if (p.trail.length > p.maxTrail) p.trail.shift();
      }
      const d = Math.pow(p.drag, step * 60);
      p.vx *= d; p.vy = p.vy * d + p.grav * step;
      p.x += p.vx * step; p.y += p.vy * step;
    }
    for (let i = smokes.length - 1; i >= 0; i--) {
      const s = smokes[i];
      s.life -= step * s.decay;
      if (s.life <= 0) { smokes.splice(i, 1); continue; }
      s.x += s.vx * step; s.y += s.vy * step; s.r += step * 15;
    }
    for (let i = ripples.length - 1; i >= 0; i--) {
      const rp = ripples[i];
      if (rp.delay > 0) { rp.delay -= step; continue; }
      rp.r += step * 68; rp.alpha = Math.max(0, 1 - rp.r / rp.maxR);
      if (rp.r >= rp.maxR) ripples.splice(i, 1);
    }
    for (let i = shockwaves.length - 1; i >= 0; i--) {
      const sw = shockwaves[i];
      sw.r += (sw.maxR - sw.r) * Math.min(1, step * 7.0) + step * 95;
      sw.alpha = Math.max(0, 1 - sw.r / sw.maxR);
      if (sw.r >= sw.maxR) shockwaves.splice(i, 1);
    }
    for (let i = bolts.length - 1; i >= 0; i--) {
      bolts[i].life -= step;
      if (bolts[i].life <= 0) bolts.splice(i, 1);
    }
  }

  function drawAurora(ctx, w, h, horizonY) {
    if (auroraAlpha <= 0.01) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const clouds = curTier.id >= 6
      ? [
          { rx: 0.22, ry: 0.24, r: 0.54, rgb: [59, 130, 246], ph: 0.0 },
          { rx: 0.50, ry: 0.28, r: 0.58, rgb: [253, 224, 71], ph: 1.8 },
          { rx: 0.78, ry: 0.24, r: 0.54, rgb: [56, 189, 248], ph: 3.3 },
          { rx: 0.50, ry: 0.16, r: 0.52, rgb: [192, 132, 252], ph: 4.7 },
        ]
      : [
          { rx: 0.26, ry: 0.26, r: 0.52, rgb: [251, 146, 60], ph: 0.0 },
          { rx: 0.74, ry: 0.26, r: 0.52, rgb: [56, 189, 248], ph: 2.3 },
        ];
    for (const c of clouds) {
      const cx = w * (c.rx + Math.sin(auroraPhase + c.ph) * 0.07);
      const cy = horizonY * (c.ry + Math.cos(auroraPhase * 0.8 + c.ph) * 0.05);
      const rad = w * c.r;
      const a = auroraAlpha * 0.24;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1.45, 0.75);
      const g = ctx.createRadialGradient(0, 0, rad * 0.05, 0, 0, rad);
      g.addColorStop(0.00, `rgba(${c.rgb[0]},${c.rgb[1]},${c.rgb[2]},${a.toFixed(3)})`);
      g.addColorStop(0.45, `rgba(${c.rgb[0]},${c.rgb[1]},${c.rgb[2]},${(a * 0.40).toFixed(3)})`);
      g.addColorStop(1.00, `rgba(${c.rgb[0]},${c.rgb[1]},${c.rgb[2]},0)`);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, rad, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawGiantShuriken(ctx, x, y, radius, angle, isGolden) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    // Subtle soft translucent elemental halo (NEVER blows out into a white cloud!)
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const ag = ctx.createRadialGradient(0, 0, radius * 0.15, 0, 0, radius * 1.35);
    ag.addColorStop(0.0, isGolden ? 'rgba(255, 251, 235, 0.55)' : 'rgba(224, 242, 254, 0.55)');
    ag.addColorStop(0.42, isGolden ? 'rgba(251, 146, 60, 0.34)' : 'rgba(56, 189, 248, 0.34)');
    ag.addColorStop(1.0, 'rgba(0,0,0,0)');
    ctx.fillStyle = ag;
    ctx.beginPath(); ctx.arc(0, 0, radius * 1.35, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // 4 RAZOR-CRISP ANIMATED CURVED SHURIKEN BLADES (Normal alpha so every golden/cyan edge gleams!)
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 2);
      const bg = ctx.createLinearGradient(0, 0, radius, 0);
      bg.addColorStop(0.0, '#FFFFFF');
      bg.addColorStop(0.32, isGolden ? '#FDE047' : '#7DD3FC');
      bg.addColorStop(0.75, isGolden ? '#F97316' : '#0284C7');
      bg.addColorStop(1.0, isGolden ? '#B45309' : '#1E3A8A');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.moveTo(0, -radius * 0.16);
      ctx.quadraticCurveTo(radius * 0.56, -radius * 0.36, radius, 0);
      ctx.quadraticCurveTo(radius * 0.52, radius * 0.15, 0, radius * 0.16);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = isGolden ? '#FEF08A' : '#E0F2FE';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.restore();
    }

    // Crisp metallic-glowing core ring with hollow dark energy eye!
    ctx.fillStyle = isGolden ? '#EA580C' : '#0369A1';
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(0, 0, radius * 0.22, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.arc(0, 0, radius * 0.09, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawFightersAndBeams(ctx, w, h) {
    const isMega = phase !== 'aim' && curTier.id >= 5;
    const prox = phase === 'aim' ? clamp(1 - Math.abs(needleNorm) * 4.5, 0, 1) : 0;
    const bob1 = Math.sin(t * 3.1) * 7;
    const bob2 = Math.cos(t * 3.4) * 7;

    const dashPx = fighterDash * w * 0.045;
    const recoilPx = fighterRecoil * w * 0.04;

    // Fighters anchored cleanly on lower-mid flanks so BOTH faces remain 100% UNOBSTRUCTED during sky clash!!
    const dX = w * 0.20 + dashPx - recoilPx;
    const dY = h * 0.51 + bob1;
    const fX = w * 0.80 - dashPx + recoilPx;
    const fY = h * 0.49 + bob2;
    const fighterSz = Math.min(158, w * 0.40);

    // 1. Fighter Elemental Auras
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const dAuraR = fighterSz * (0.58 + prox * 0.16 + (isMega ? 0.20 : 0));
    const dag = ctx.createRadialGradient(dX, dY, 10, dX, dY, dAuraR);
    dag.addColorStop(0, isMega ? 'rgba(96, 165, 250, 0.46)' : 'rgba(251, 146, 60, 0.40)');
    dag.addColorStop(0.55, isMega ? 'rgba(37, 99, 235, 0.18)' : 'rgba(234, 88, 12, 0.16)');
    dag.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = dag;
    ctx.beginPath(); ctx.arc(dX, dY, dAuraR, 0, Math.PI * 2); ctx.fill();

    const fAuraR = fighterSz * (0.56 + prox * 0.16 + (isMega ? 0.20 : 0));
    const fag = ctx.createRadialGradient(fX, fY, 10, fX, fY, fAuraR);
    fag.addColorStop(0, isMega ? 'rgba(253, 224, 71, 0.46)' : 'rgba(56, 189, 248, 0.40)');
    fag.addColorStop(0.55, isMega ? 'rgba(245, 158, 11, 0.18)' : 'rgba(6, 182, 212, 0.16)');
    fag.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = fag;
    ctx.beginPath(); ctx.arc(fX, fY, fAuraR, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // 2. Crisp Anime Combatant Sprites!
    if (dragonImg && dragonImg.complete && dragonImg.naturalWidth > 0) {
      const dh = fighterSz * (dragonImg.naturalHeight / dragonImg.naturalWidth);
      ctx.save();
      ctx.translate(dX, dY);
      ctx.rotate(-fighterRecoil * 0.10 + fighterDash * 0.05);
      ctx.drawImage(dragonImg, -fighterSz * 0.5, -dh * 0.5, fighterSz, dh);
      ctx.restore();
    }
    if (frogImg && frogImg.complete && frogImg.naturalWidth > 0) {
      const fh = fighterSz * (frogImg.naturalHeight / frogImg.naturalWidth);
      ctx.save();
      ctx.translate(fX, fY);
      ctx.rotate(fighterRecoil * 0.10 - fighterDash * 0.05);
      ctx.drawImage(frogImg, -fighterSz * 0.5, -fh * 0.5, fighterSz, fh);
      ctx.restore();
    }

    // Comic giant anime sweat drops for Tier 0 Dud!
    if (sweatAlpha > 0.05) {
      ctx.save();
      ctx.globalAlpha = sweatAlpha;
      for (const [sx, sy] of [[dX + 26, dY - 48], [fX - 24, fY - 50]]) {
        ctx.fillStyle = '#7DD3FC';
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(sx, sy - 14);
        ctx.quadraticCurveTo(sx + 10, sy + 2, sx, sy + 10);
        ctx.quadraticCurveTo(sx - 10, sy + 2, sx, sy - 14);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
      }
      ctx.restore();
    }

    // 3. ANGLED ELEMENTAL BEAMS SHOOTING UP INTO SKY CLASH EPICENTER (`clashY = h * 0.27`)!
    const clashX = w * 0.5;
    const clashY = h * 0.27;
    if (beamStrength > 0.02 && curTier.id > 0) {
      const mouthX = dX + fighterSz * 0.26;
      const mouthY = dY - fighterSz * 0.18;
      const handX = fX - fighterSz * 0.24;
      const handY = fY - fighterSz * 0.10;
      const thick = (4.5 + curTier.id * 2.2) * beamStrength;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';

      // Left Dragon Flame Beam (Fiery Orange-Gold, or Electric Blue-White Mega Flame for Tier 5/6!)
      ctx.strokeStyle = isMega ? 'rgba(59, 130, 246, 0.48)' : 'rgba(249, 115, 22, 0.50)';
      ctx.lineWidth = thick * 2.1;
      ctx.beginPath(); ctx.moveTo(mouthX, mouthY); ctx.lineTo(clashX, clashY); ctx.stroke();

      ctx.strokeStyle = isMega ? '#60A5FA' : '#FDE047';
      ctx.lineWidth = thick * 1.0;
      ctx.beginPath(); ctx.moveTo(mouthX, mouthY); ctx.lineTo(clashX, clashY); ctx.stroke();

      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = Math.max(2.0, thick * 0.36);
      ctx.beginPath(); ctx.moveTo(mouthX, mouthY); ctx.lineTo(clashX, clashY); ctx.stroke();

      // Right Water Ninja Hydro Stream (Crystal Cyan, or Golden-Amber Resonance for Tier 5/6!)
      ctx.strokeStyle = isMega ? 'rgba(245, 158, 11, 0.48)' : 'rgba(6, 182, 212, 0.50)';
      ctx.lineWidth = thick * 1.95;
      ctx.beginPath(); ctx.moveTo(handX, handY); ctx.lineTo(clashX, clashY); ctx.stroke();

      ctx.strokeStyle = isMega ? '#FDE047' : '#38BDF8';
      ctx.lineWidth = thick * 0.95;
      ctx.beginPath(); ctx.moveTo(handX, handY); ctx.lineTo(clashX, clashY); ctx.stroke();

      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = Math.max(2.0, thick * 0.34);
      ctx.beginPath(); ctx.moveTo(handX, handY); ctx.lineTo(clashX, clashY); ctx.stroke();

      // Delicate crystalline anime lens-flare rays at clash epicenter (NEVER whiteout!)
      if (curTier.id >= 5) {
        const rays = curTier.id === 6 ? 10 : 6;
        const rayLen = (curTier.id === 6 ? 148 : 95) * beamStrength;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
        for (let r = 0; r < rays; r++) {
          const a = (r / rays) * Math.PI * 2 + t * 0.45;
          const rl = rayLen * (r % 2 === 0 ? 1.0 : 0.58);
          ctx.lineWidth = r % 2 === 0 ? 2.0 : 1.1;
          ctx.beginPath();
          ctx.moveTo(clashX - Math.cos(a) * rl, clashY - Math.sin(a) * rl);
          ctx.lineTo(clashX + Math.cos(a) * rl, clashY + Math.sin(a) * rl);
          ctx.stroke();
        }
      }
      ctx.restore();

      // Crisp Iconic Spinning Water / Golden Shuriken dead-center in open sky!
      if (shurikenScale > 0.08) {
        const sr = (22 + curTier.id * 5.2) * shurikenScale;
        drawGiantShuriken(ctx, clashX, clashY, sr, shurikenAngle, isMega);
      }
    }
  }

  function drawWaterReflections(ctx, w, h, horizonY, pierTopY, sprites) {
    if (particles.length === 0 && auroraAlpha <= 0.01 && beamStrength <= 0.02) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, horizonY, w, Math.max(20, pierTopY - horizonY));
    ctx.clip();
    ctx.globalCompositeOperation = 'lighter';

    // Softly feathered shoreline wash (fades smoothly from 0 at horizonY so ZERO hard horizontal line!)
    const wash = Math.max(auroraAlpha * 0.36, beamStrength * 0.28);
    if (wash > 0.01) {
      const isMega = curTier.id >= 5;
      const vMask = ctx.createLinearGradient(0, horizonY, 0, pierTopY);
      vMask.addColorStop(0.00, 'rgba(0,0,0,0)');
      vMask.addColorStop(0.22, isMega ? `rgba(96,165,250,${(wash * 0.72).toFixed(3)})` : `rgba(251,146,60,${(wash * 0.65).toFixed(3)})`);
      vMask.addColorStop(0.65, isMega ? `rgba(253,224,71,${(wash * 0.42).toFixed(3)})` : `rgba(56,189,248,${(wash * 0.45).toFixed(3)})`);
      vMask.addColorStop(1.00, 'rgba(0,0,0,0)');
      ctx.fillStyle = vMask;
      ctx.fillRect(0, horizonY, w, pierTopY - horizonY);
    }

    const stride = particles.length > 320 ? 3 : 2;
    for (let i = 0; i < particles.length; i += stride) {
      const p = particles[i];
      if (p.y >= horizonY) continue;
      const ry = horizonY + (horizonY - p.y) * 0.28;
      if (ry > pierTopY + 6) continue;
      const edgeFade = clamp((ry - horizonY) / 22, 0, 1);
      const a = clamp(p.life / p.maxLife, 0, 1) * 0.36 * edgeFade;
      const rippleDx = Math.sin(t * 7.5 + ry * 0.22 + i) * (5 + (ry - horizonY) * 0.06);
      const sp = sprites && sprites[p.color];
      if (sp) {
        ctx.globalAlpha = a;
        const rw = p.size * 2.2;
        const rh = Math.max(3, p.size * 0.42);
        ctx.drawImage(sp, p.x + rippleDx - rw * 0.5, ry - rh * 0.5, rw, rh);
      }
    }
    ctx.restore();
  }

  function drawPendulumGauge(ctx, w, h, safe) {
    if (gaugeAlpha <= 0.01) return;
    const cx = w * 0.5;
    const pivotY = safe.bottom - 14;
    const arcR = Math.min(134, w * 0.36);

    ctx.save();
    ctx.globalAlpha = gaugeAlpha;

    // Obsidian glass semicircular backing
    ctx.fillStyle = 'rgba(7, 11, 24, 0.62)';
    ctx.beginPath();
    ctx.arc(cx, pivotY, arcR + 18, -Math.PI * 0.5 - MAX_ANG - 0.08, -Math.PI * 0.5 + MAX_ANG + 0.08);
    ctx.arc(cx, pivotY, arcR - 22, -Math.PI * 0.5 + MAX_ANG + 0.08, -Math.PI * 0.5 - MAX_ANG - 0.08, true);
    ctx.closePath();
    ctx.fill();

    // Dual-element precision spectrum (Left Flame -> Gold -> White Bullseye <- Gold <- Right Hydro!)
    const segs = 44;
    for (let i = 0; i < segs; i++) {
      const f0 = (i / segs) * 2 - 1;
      const f1 = ((i + 1) / segs) * 2 - 1;
      const mid = (f0 + f1) * 0.5;
      const midErr = Math.abs(mid);
      const a0 = -Math.PI * 0.5 + f0 * MAX_ANG;
      const a1 = -Math.PI * 0.5 + f1 * MAX_ANG;

      let col = '#475569';
      let lw = 11;
      if (midErr < 0.045) { col = '#FFFFFF'; lw = 17.5; }
      else if (midErr < 0.115) { col = '#FDE047'; lw = 15.5; }
      else if (midErr < 0.25) { col = mid < 0 ? '#FB923C' : '#38BDF8'; lw = 13.5; }
      else if (midErr < 0.52) { col = mid < 0 ? '#EA580C' : '#0284C7'; lw = 12; }

      ctx.strokeStyle = col;
      ctx.lineWidth = lw;
      ctx.lineCap = 'butt';
      ctx.beginPath();
      ctx.arc(cx, pivotY, arcR, a0, a1 + 0.008);
      ctx.stroke();
    }

    // Center diamond bullseye pinnacle
    const pulse = 1 + Math.sin(t * 7.5) * 0.14 + centerFlash * 0.45;
    const topX = cx, topY = pivotY - arcR;
    ctx.save();
    ctx.translate(topX, topY - 19);
    ctx.scale(pulse, pulse);
    const dg = ctx.createRadialGradient(0, 0, 1, 0, 0, 16);
    dg.addColorStop(0, '#FFFFFF'); dg.addColorStop(0.45, 'rgba(254,240,138,0.85)'); dg.addColorStop(1, 'rgba(254,240,138,0)');
    ctx.fillStyle = dg;
    ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#FEF08A';
    ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, 10); ctx.lineTo(-7, -3); ctx.lineTo(0, -10); ctx.lineTo(7, -3);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();

    // Silky luminous needle afterimage
    for (let i = 0; i < needleTrail.length - 1; i++) {
      const f = (i + 1) / needleTrail.length;
      const ta = -Math.PI * 0.5 + needleTrail[i] * MAX_ANG;
      ctx.strokeStyle = `rgba(254, 240, 138, ${(f * 0.34).toFixed(3)})`;
      ctx.lineWidth = 2 + f * 3;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ta) * (arcR - 20), pivotY + Math.sin(ta) * (arcR - 20));
      ctx.lineTo(cx + Math.cos(ta) * (arcR + 12), pivotY + Math.sin(ta) * (arcR + 12));
      ctx.stroke();
    }

    // Razor-sharp swinging crystal needle
    const nAng = -Math.PI * 0.5 + needleNorm * MAX_ANG;
    const nearCenter = Math.abs(needleNorm) < 0.08;
    ctx.save();
    ctx.strokeStyle = nearCenter ? '#FEF08A' : 'rgba(255, 255, 255, 0.96)';
    ctx.shadowColor = nearCenter ? '#FACC15' : '#FFFFFF';
    ctx.shadowBlur = nearCenter ? 22 : 12;
    ctx.lineWidth = nearCenter ? 5.2 : 4.0;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(nAng) * (arcR - 30), pivotY + Math.sin(nAng) * (arcR - 30));
    ctx.lineTo(cx + Math.cos(nAng) * (arcR + 14), pivotY + Math.sin(nAng) * (arcR + 14));
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(cx + Math.cos(nAng) * arcR, pivotY + Math.sin(nAng) * arcR, nearCenter ? 7.2 : 5.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Crisp Flame VS Water emblem inside hub
    if (!isFeed) {
      fillFittedText(ctx, '🔥 宿命对波 💧', cx, pivotY - 46, 150, 16, {
        weight: 900, color: '#FFFFFF', strokeColor: 'rgba(7,11,24,0.85)', strokeWidth: 3.5,
      });
      const cueA = 0.65 + Math.sin(t * 4.5) * 0.28;
      ctx.save();
      ctx.globalAlpha = gaugeAlpha * cueA;
      fillFittedText(ctx, '指中释放终极必杀 · 越准越绚烂', cx, pivotY - 12, w - 50, 12.5, {
        weight: 800, color: '#FEF3C7', strokeColor: 'rgba(7,11,24,0.88)', strokeWidth: 3,
      });
      ctx.restore();
    }

    ctx.restore();
  }

  function drawPureScene(ctx, w, h, safe, sprites) {
    const cx = w * 0.5;
    const horizonY = h * 0.685;
    const pierTopY = h * 0.875;
    const clashX = cx, clashY = h * 0.27;

    ctx.save();
    juice.applyShake(ctx, w, h);

    // 1. TWILIGHT MOUNTAIN-LAKE ELEMENTAL ARENA
    ctx.fillStyle = '#070B1E';
    ctx.fillRect(0, 0, w, h);
    if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
      const s = Math.max(w / bgImg.naturalWidth, h / bgImg.naturalHeight);
      const dw = bgImg.naturalWidth * s;
      const dh = bgImg.naturalHeight * s;
      ctx.drawImage(bgImg, (w - dw) * 0.5, (h - dh) * 0.5, dw, dh);
    }

    // Gentle twinkling stars
    for (const st of stars) {
      const a = 0.25 + (Math.sin(t * st.sp + st.ph) * 0.5 + 0.5) * 0.65;
      ctx.fillStyle = `rgba(255, 255, 255, ${a.toFixed(3)})`;
      ctx.beginPath(); ctx.arc(st.x * w, st.y * h, st.r, 0, Math.PI * 2); ctx.fill();
    }

    // 2. SILKY ELLIPTICAL AURORA NEBULA (Tier 4+)
    drawAurora(ctx, w, h, horizonY);

    // Dramatic ufotable radial speedlines & crystalline sky fractures (clipped cleanly above horizon!)
    if (phase === 'clash' && curTier.id >= 4 && beamStrength > 0.08) {
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, w, horizonY); ctx.clip();
      ctx.globalCompositeOperation = 'lighter';
      const lineN = curTier.id >= 6 ? 28 : 16;
      ctx.strokeStyle = `rgba(255, 255, 255, ${(beamStrength * 0.16).toFixed(3)})`;
      ctx.lineWidth = 1.4;
      for (let i = 0; i < lineN; i++) {
        const a = (i / lineN) * Math.PI * 2 + t * 0.25;
        ctx.beginPath();
        ctx.moveTo(clashX + Math.cos(a) * 95, clashY + Math.sin(a) * 95);
        ctx.lineTo(clashX + Math.cos(a) * Math.max(w, h) * 0.72, clashY + Math.sin(a) * Math.max(w, h) * 0.72);
        ctx.stroke();
      }
      ctx.restore();
    }

    if (phase === 'clash' && curTier.id >= 6 && phaseT < 2.6) {
      const crackA = clamp(1 - phaseT / 2.6, 0, 1) * 0.68;
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, w, horizonY); ctx.clip();
      for (const cr of spaceCracks) {
        const len = cr.len * w * 0.95;
        const mx = clashX + Math.cos(cr.ang + cr.kink) * len * 0.5;
        const my = clashY + Math.sin(cr.ang + cr.kink) * len * 0.5;
        const ex = clashX + Math.cos(cr.ang) * len;
        const ey = clashY + Math.sin(cr.ang) * len;
        ctx.strokeStyle = `rgba(15, 23, 42, ${(crackA * 0.65).toFixed(3)})`;
        ctx.lineWidth = 3.2;
        ctx.beginPath(); ctx.moveTo(clashX, clashY); ctx.lineTo(mx, my); ctx.lineTo(ex, ey); ctx.stroke();
        ctx.strokeStyle = `rgba(254, 240, 138, ${(crackA * 0.78).toFixed(3)})`;
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
      ctx.restore();
    }

    // 3. REAL-TIME RIPPLING LAKE WATER REFLECTIONS!
    drawWaterReflections(ctx, w, h, horizonY, pierTopY, sprites);

    // Water splash rings (Tier 0 Dud!)
    for (const rp of ripples) {
      if (rp.delay > 0) continue;
      ctx.strokeStyle = `rgba(226, 232, 240, ${(rp.alpha * 0.78).toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(rp.x, rp.y, rp.r, rp.r * 0.28, 0, 0, Math.PI * 2); ctx.stroke();
    }

    // 4. ANIME FIGHTERS + ELEMENTAL BEAMS + GIANT SPINNING SHURIKEN!
    drawFightersAndBeams(ctx, w, h);

    // Comic gray soot puffs (Tier 0 Dud!)
    for (const s of smokes) {
      ctx.fillStyle = `rgba(148, 163, 184, ${(clamp(s.life, 0, 1) * 0.58).toFixed(3)})`;
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
    }

    // 5. SHOCKWAVES, LIGHTNING ARCS & CRISP JEWEL PYROTECHNIC FILAMENTS!
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    for (const sw of shockwaves) {
      ctx.strokeStyle = sw.color;
      ctx.globalAlpha = sw.alpha * 0.85;
      ctx.lineWidth = sw.lw * sw.alpha + 1;
      ctx.beginPath(); ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2); ctx.stroke();
    }

    for (const b of bolts) {
      const a = clamp(b.life / b.maxLife, 0, 1);
      ctx.strokeStyle = b.color;
      ctx.globalAlpha = a * 0.92;
      ctx.lineWidth = 3.2 * a + 1;
      ctx.beginPath();
      ctx.moveTo(b.pts[0].x, b.pts[0].y);
      for (let k = 1; k < b.pts.length; k++) ctx.lineTo(b.pts[k].x, b.pts[k].y);
      ctx.stroke();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      const frac = clamp(p.life / p.maxLife, 0, 1);
      if (p.strobe && frac < 0.55 && Math.sin(t * 46 + i * 7.3) < -0.15) continue;

      if (p.trail.length > 1) {
        ctx.strokeStyle = COLOR_HEX[p.color] || '#FFFFFF';
        ctx.lineCap = 'round';
        ctx.globalAlpha = frac * (p.willow ? 0.64 : 0.44);
        ctx.lineWidth = p.willow ? 1.8 : 1.3;
        ctx.beginPath();
        ctx.moveTo(p.trail[0].x, p.trail[0].y);
        for (let k = 1; k < p.trail.length; k++) ctx.lineTo(p.trail[k].x, p.trail[k].y);
        ctx.stroke();
      }
      const sp = sprites && sprites[p.color];
      const sz = p.size * (0.30 + frac * 0.48);
      if (sp) {
        ctx.globalAlpha = clamp(frac * 1.15, 0, 0.95);
        ctx.drawImage(sp, p.x - sz, p.y - sz, sz * 2, sz * 2);
      }
    }
    ctx.restore();

    juice.draw(ctx);
    ctx.restore();

    // Ufotable Impact Flash
    if (impactInvertT > 0) {
      ctx.save();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    } else if (screenFlash > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${screenFlash.toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }
  }

  function draw(ctx, w, h, safe, opts = {}) {
    const cx = w * 0.5;
    const sprites = getGlowSprites();

    // POSTER MODE (`📸 炫耀截图` — DISPLAYS THE EXACT FROZEN PEAK CLIMAX MASTERPIECE FOREVER!!)
    if (posterMode && peakCaptured && peakCanvas && peakCanvas.width > 0) {
      ctx.drawImage(peakCanvas, 0, 0, w, h);

      // Subtle luxury golden exhibition frame border
      ctx.save();
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.42)';
      ctx.lineWidth = 2;
      roundRectPath(ctx, 10, 10, w - 20, h - 20, 18);
      ctx.stroke();
      ctx.restore();

      // Museum-grade anime clash poster plaque at bottom terrace!
      const cardW = Math.min(324, w - 32);
      const cardH = 96;
      const cardX = cx - cardW * 0.5;
      const cardY = safe.bottom - cardH - 12;
      roundRectPath(ctx, cardX, cardY, cardW, cardH, 20);
      ctx.fillStyle = 'rgba(7, 11, 24, 0.82)'; ctx.fill();
      ctx.strokeStyle = curTier.color; ctx.lineWidth = 1.8; ctx.stroke();

      const numW = fillFittedText(ctx, `${curScore.toFixed(2)}`, cardX + 78, cardY + 38, 134, 36, {
        weight: 900, color: curTier.color, strokeColor: 'rgba(0,0,0,0.65)', strokeWidth: 4,
      });
      fillFittedText(ctx, '分', cardX + 78 + numW * 0.5 + 12, cardY + 46, 22, 14, {
        weight: 800, color: '#E2E8F0',
      });
      fillFittedText(ctx, `超越 ${getBeatPct(curScore)} 玩家`, cardX + 86, cardY + 72, 152, 12, {
        weight: 800, color: '#CBD5E1',
      });

      fillFittedText(ctx, `${curTier.icon} ${curTier.name}`, cardX + cardW - 84, cardY + 32, 148, 17, {
        weight: 900, color: '#FFFFFF',
      });
      fillFittedText(ctx, '🔥 烈焰巨龙 VS 水刃忍蛙 💧', cardX + cardW - 84, cardY + 57, 152, 11.2, {
        weight: 800, color: '#FEF08A',
      });
      fillFittedText(ctx, '已定格最美瞬间 · 轻触返回', cardX + cardW - 84, cardY + 78, 148, 10.2, {
        weight: 700, color: '#94A3B8',
      });
      return { w, h, retryBtn: null, posterBtn: null };
    }

    // 1. RENDER PURE LIVE SCENE (BEFORE UI!)
    drawPureScene(ctx, w, h, safe, sprites);

    // 2. AUTO-SNAPSHOT THE EXACT PEAK CLIMAX FRAME ONTO FULL-RETINA OFFSCREEN BUFFER!
    if (!isFeed && phase === 'clash' && !peakCaptured && phaseT >= peakCaptureTime && peakCanvas && peakCtx && ctx.canvas) {
      peakCanvas.width = ctx.canvas.width;
      peakCanvas.height = ctx.canvas.height;
      peakCtx.clearRect(0, 0, peakCanvas.width, peakCanvas.height);
      peakCtx.drawImage(ctx.canvas, 0, 0);
      peakCaptured = true;
      shutterFlash = 0.25;
    }

    if (shutterFlash > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${shutterFlash.toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }

    // 3. SWINGING PRECISION POWER PENDULUM GAUGE (`力度摇摆针`)
    drawPendulumGauge(ctx, w, h, safe);

    // 4. TOP PERSONAL BEST PILL
    if (!isFeed && bestScore > 0) {
      const bw = 136, bh = 26;
      const bx = cx - bw * 0.5, by = safe.top + 4;
      roundRectPath(ctx, bx, by, bw, bh, 13);
      ctx.fillStyle = 'rgba(7, 11, 24, 0.62)'; ctx.fill();
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.45)'; ctx.lineWidth = 1.2; ctx.stroke();
      fillFittedText(ctx, `👑 最高 ${bestScore.toFixed(2)}分`, cx, by + 13.5, bw - 14, 12, {
        weight: 800, color: '#FEF08A',
      });
    }

    // 5. RESULT DOCK & ACTION PILLS AT BOTTOM TERRACE (Zero sky obstruction!)
    let retryBtn = null;
    let posterBtn = null;

    if (!isFeed && phase === 'clash') {
      const pop = clamp(phaseT / 0.30, 0, 1);
      const easePop = 1 - Math.pow(1 - pop, 3);
      const cardW = Math.min(304, w - 36);
      const cardH = 74;
      const cardX = cx - cardW * 0.5;
      const cardY = safe.bottom - 142 + (1 - easePop) * 18;

      ctx.save();
      ctx.globalAlpha = easePop;
      roundRectPath(ctx, cardX, cardY, cardW, cardH, 18);
      ctx.fillStyle = 'rgba(7, 11, 24, 0.82)'; ctx.fill();
      ctx.strokeStyle = curTier.color; ctx.lineWidth = 1.6; ctx.stroke();

      const numW = fillFittedText(ctx, `${curScore.toFixed(2)}`, cardX + 68, cardY + 38, 120, 35, {
        weight: 900, color: curTier.color, strokeColor: 'rgba(0,0,0,0.62)', strokeWidth: 3.5,
      });
      fillFittedText(ctx, '分', cardX + 68 + numW * 0.5 + 11, cardY + 46, 20, 13, {
        weight: 800, color: '#E2E8F0',
      });

      fillFittedText(ctx, `${curTier.icon} ${curTier.name}`, cardX + cardW - 78, cardY + 27, 140, 16, {
        weight: 900, color: '#FFFFFF',
      });
      const subLbl = isNewBest ? `🎉 新纪录 · 超越 ${getBeatPct(curScore)}` : `${curTier.tag} · 超越 ${getBeatPct(curScore)}`;
      fillFittedText(ctx, subLbl, cardX + cardW - 78, cardY + 52, 146, 11.5, {
        weight: 800, color: isNewBest ? '#FDE047' : '#94A3B8',
      });
      ctx.restore();

      if (phaseT >= 0.85) {
        const btnA = clamp((phaseT - 0.85) / 0.25, 0, 1);
        const btnCy = opts.btnCy ?? (safe.bottom - 38);
        const bw1 = 136, bw2 = 148, bh = 44, gap = 10;
        const totalW = bw1 + bw2 + gap;
        const x1 = cx - totalW * 0.5;
        const x2 = x1 + bw1 + gap;

        retryBtn = { x: x1, y: btnCy - bh * 0.5, w: bw1, h: bh };
        posterBtn = { x: x2, y: btnCy - bh * 0.5, w: bw2, h: bh };

        ctx.save();
        ctx.globalAlpha = btnA;
        const g1 = ctx.createLinearGradient(retryBtn.x, retryBtn.y, retryBtn.x, retryBtn.y + bh);
        g1.addColorStop(0, '#F59E0B'); g1.addColorStop(1, '#EA580C');
        roundRectPath(ctx, retryBtn.x, retryBtn.y, retryBtn.w, retryBtn.h, 22);
        ctx.fillStyle = g1; ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.86)'; ctx.lineWidth = 1.8; ctx.stroke();
        fillFittedText(ctx, '再来一发', retryBtn.x + retryBtn.w * 0.5, btnCy + 1, retryBtn.w - 16, 15.5, {
          weight: 900, color: '#FFFFFF',
        });

        roundRectPath(ctx, posterBtn.x, posterBtn.y, posterBtn.w, posterBtn.h, 22);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.82)'; ctx.fill();
        ctx.strokeStyle = peakCaptured ? '#FEF08A' : 'rgba(253, 224, 71, 0.65)'; ctx.lineWidth = 1.8; ctx.stroke();
        fillFittedText(ctx, peakCaptured ? '📸 定格最美瞬间' : '📸 炫耀截图', posterBtn.x + posterBtn.w * 0.5, btnCy + 1, posterBtn.w - 14, 13.5, {
          weight: 900, color: '#FEF08A',
        });
        ctx.restore();
      }
    }

    return { w, h, retryBtn, posterBtn };
  }

  return {
    audio,
    update,
    draw,
    triggerTap,
    reset() { resetAim(false); },
    getState() {
      return { phase, phaseT, curScore, tier: curTier.name, bestScore, posterMode, peakCaptured, particleCount: particles.length };
    },
    _testFireScore(score, layout) {
      resetAim(false);
      fireShot(layout || { w: 390, h: 844 }, score);
    },
    _setPosterMode(on) { posterMode = !!on; },
  };
}
