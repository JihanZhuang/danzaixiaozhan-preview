/**
 * 《一指绽放：绝世烟花》 (Single-Scene Precision Pendulum Firework Spectacle!)
 * - ONE unforgettable Makoto Shinkai twilight harbor nightscape with real-time rippling bay reflections.
 * - ONE ultra-smooth swinging power pendulum needle (`力度摇摆针`) right on the wooden pier:
 *     Tap ONCE to lock the needle — the closer to dead center (`100.00分`), the more insanely
 *     dazzling, massive, and breathtaking the pyrotechnic spectacle lighting up the night sky!
 * - 7 dramatic visual tiers (from hilarious smoking dud <30分 to 99.00+ Cosmic Supernova Phoenix Aurora!).
 * - Zero runtime oscillators (7 offline 44.1kHz ASMR pyrotechnic MP3s) + offscreen glow-sprite atlas for locked 60fps.
 * - Built-in "📸 炫耀截图" clean poster mode so players can screenshot & flex who lit up the prettiest sky!
 */
import { roundRectPath, fillFittedText, createJuice } from '../../shared/canvas-ui.js';
import { createOneTapAudio } from '../../shared/onetap-audio.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;

const TIERS = [
  { min: 0,  id: 0, name: '哑炮冒烟',   tag: '噗呲落水', color: '#94A3B8', glow: '#64748B', icon: '💨' },
  { min: 30, id: 1, name: '巷口小烟花', tag: '微光初绽', color: '#FDA4AF', glow: '#F43F5E', icon: '✨' },
  { min: 55, id: 2, name: '流金双环',   tag: '牡丹初开', color: '#67E8F9', glow: '#06B6D4', icon: '🎇' },
  { min: 75, id: 3, name: '盛世千轮菊', tag: '金瀑流光', color: '#FDE047', glow: '#F59E0B', icon: '🌸' },
  { min: 88, id: 4, name: '极光星河',   tag: '星轨环绕', color: '#C084FC', glow: '#A855F7', icon: '🌌' },
  { min: 95, id: 5, name: '涅槃金凰',   tag: '穹顶华章', color: '#FBBF24', glow: '#F97316', icon: '🔥' },
  { min: 99, id: 6, name: '宇宙神迹',   tag: '满天星穹', color: '#FEF08A', glow: '#FFFFFF', icon: '👑' },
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

// Pre-baked crisp jewel-like radial glow sprites (tight hot pinpoint core + rich saturated halo -> zero white mush under additive blending!)
const PALETTE_DEFS = {
  white:   ['#FFFFFF', 'rgba(224,242,254,0.68)', 'rgba(186,230,253,0.16)', 'rgba(186,230,253,0)'],
  gold:    ['#FFFBEB', 'rgba(253,224,71,0.78)',  'rgba(245,158,11,0.22)',  'rgba(245,158,11,0)'],
  amber:   ['#FFF7ED', 'rgba(251,146,60,0.78)',  'rgba(234,88,12,0.22)',   'rgba(234,88,12,0)'],
  crimson: ['#FFF1F2', 'rgba(251,113,133,0.80)', 'rgba(225,29,72,0.24)',   'rgba(225,29,72,0)'],
  magenta: ['#FDF4FF', 'rgba(244,114,182,0.80)', 'rgba(192,38,211,0.24)',  'rgba(192,38,211,0)'],
  violet:  ['#F5F3FF', 'rgba(192,132,252,0.80)', 'rgba(124,58,237,0.24)',  'rgba(124,58,237,0)'],
  cyan:    ['#ECFEFF', 'rgba(56,189,248,0.80)',  'rgba(6,182,212,0.24)',   'rgba(6,182,212,0)'],
  emerald: ['#ECFDF5', 'rgba(52,211,153,0.80)',  'rgba(16,185,129,0.24)',  'rgba(16,185,129,0)'],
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
    g.addColorStop(0.32, c1);
    g.addColorStop(0.62, c2);
    g.addColorStop(1.00, c3);
    gctx.fillStyle = g;
    gctx.fillRect(0, 0, 48, 48);
    _glowSprites[key] = c;
  }
  return _glowSprites;
}

const COLOR_HEX = {
  white: '#FFFFFF',
  gold: '#FDE047',
  amber: '#FB923C',
  crimson: '#FB7185',
  magenta: '#F472B6',
  violet: '#C084FC',
  cyan: '#38BDF8',
  emerald: '#34D399',
};

export function createFireworksBloomCore({ isFeed = false } = {}) {
  const audio = createOneTapAudio(
    ['needle_tick', 'launch_whoosh', 'dud_pfft', 'boom_mid', 'boom_epic', 'crackle_rain', 'miracle_chord'],
    './assets/'
  );
  const juice = createJuice();

  const bgImg = typeof Image !== 'undefined' ? new Image() : null;
  if (bgImg) bgImg.src = './assets/harbor_night_bg.jpg';

  // Persistent personal best score
  const BEST_KEY = 'fireworks_bloom_best_v1';
  let bestScore = 0;
  let playCount = 0;
  try {
    const saved = typeof localStorage !== 'undefined' ? parseFloat(localStorage.getItem(BEST_KEY) || '0') : 0;
    if (!Number.isNaN(saved) && saved > 0) bestScore = saved;
  } catch (_) {}

  // State machine: 'aim' | 'launch' | 'bloom'
  let t = 0;
  let phase = 'aim';
  let phaseT = 0;
  let posterMode = false;

  // Precision swinging pendulum needle (`norm ∈ [-1, +1]`, `0` = dead center 100.00分!)
  const MAX_ANG = 1.10; // ±63° sweeping luminous astrolabe arc
  let swingPhase = -0.8;
  let swingSpeed = 2.18;
  let needleNorm = 0;
  let prevNeedleSign = 0;
  let centerFlash = 0;
  const needleTrail = [];

  // Current shot outcome
  let lockedNorm = 0;
  let curScore = 0;
  let curTier = TIERS[0];
  let isNewBest = false;
  let gaugeAlpha = 1;
  let mortarRecoil = 0;
  let hitStop = 0;
  let screenFlash = 0;
  let skyGlow = { r: 253, g: 224, b: 71, alpha: 0 };
  let auroraAlpha = 0;
  let auroraHueShift = 0;
  let showDuration = 3.8;

  // Ambient stars & city light twinkles
  const stars = Array.from({ length: 46 }, (_, i) => ({
    x: (Math.sin(i * 91.7 + 1.3) * 0.5 + 0.5),
    y: 0.04 + (Math.sin(i * 37.1 + 4.9) * 0.5 + 0.5) * 0.56,
    r: 0.7 + (i % 3) * 0.45,
    ph: i * 1.7,
    sp: 1.5 + (i % 4) * 0.65,
  }));

  // Active pyrotechnic entities
  const shells = [];      // Scheduled / ascending shells
  const particles = [];   // Glowing additive embers & trails
  const smokes = [];      // Comic gray puffs for <30分 duds
  const ripples = [];     // Water splash rings for dud plop & shell impact
  const shockwaves = [];  // Expanding luminous rings on epic/miracle detonations
  const meteors = [];     // Cascading rainbow meteors for Tier 5/6
  const MAX_PARTICLES = 780;

  let feedCycleT = 0;
  let feedFired = false;

  function resetAim(preserveSky = false) {
    phase = 'aim';
    phaseT = 0;
    posterMode = false;
    // Slight varied start phase so player actively reads the swinging needle
    swingPhase = (Math.random() < 0.5 ? -1 : 1) * (0.75 + Math.random() * 0.65);
    needleNorm = Math.sin(swingPhase);
    prevNeedleSign = Math.sign(needleNorm);
    needleTrail.length = 0;
    gaugeAlpha = 1;
    isNewBest = false;
    if (!preserveSky) {
      shells.length = 0;
      particles.length = 0;
      smokes.length = 0;
      ripples.length = 0;
      shockwaves.length = 0;
      meteors.length = 0;
      auroraAlpha = 0;
      skyGlow.alpha = 0;
    }
  }

  function pushParticle(p) {
    if (particles.length >= MAX_PARTICLES) particles.shift();
    particles.push(p);
  }

  function addSkyGlow(hexColor, intensity) {
    const map = {
      white: [248, 250, 252],
      gold: [253, 224, 71],
      amber: [251, 146, 60],
      crimson: [251, 113, 133],
      magenta: [244, 114, 182],
      violet: [192, 132, 252],
      cyan: [56, 189, 248],
      emerald: [52, 211, 153],
    };
    const [r, g, b] = map[hexColor] || [253, 224, 71];
    skyGlow.r = r; skyGlow.g = g; skyGlow.b = b;
    skyGlow.alpha = Math.min(0.62, Math.max(skyGlow.alpha, intensity));
  }

  // Sculpted Pyrotechnic Burst Generators
  function detonateShell(sh, w, h) {
    const cx = sh.x, cy = sh.y;
    const style = sh.style;
    const p1 = sh.c1 || 'gold';
    const p2 = sh.c2 || 'white';
    const p3 = sh.c3 || 'cyan';
    const scale = sh.scale || 1.0;

    if (style === 'dud') {
      if (!isFeed) audio.play('dud_pfft', 0.85, 0.96 + Math.random() * 0.08);
      for (let i = 0; i < 14; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 12 + Math.random() * 44;
        smokes.push({
          x: cx + (Math.random() - 0.5) * 14,
          y: cy + (Math.random() - 0.5) * 10,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 24,
          r: 10 + Math.random() * 14,
          life: 1.0,
          decay: 0.55 + Math.random() * 0.25,
        });
      }
      for (let i = 0; i < 8; i++) {
        const a = -Math.PI * 0.9 + Math.random() * Math.PI * 0.8;
        const spd = 45 + Math.random() * 65;
        pushParticle({
          x: cx, y: cy, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
          drag: 0.96, grav: 240, size: 7, color: 'amber', life: 0.72, maxLife: 0.72,
          trail: [], maxTrail: 4, strobe: false, willow: false,
        });
      }
      // Schedule water splash ripple!
      ripples.push({ x: cx + (Math.random() - 0.5) * 28, y: h * 0.77, r: 4, maxR: 46, alpha: 0.85, delay: 0.36 });
      return;
    }

    // Audio & Camera Punch by Intensity
    if (!isFeed) {
      if (sh.epic) {
        audio.play('boom_epic', 0.92, 0.94 + Math.random() * 0.12);
      } else {
        audio.play('boom_mid', 0.74, 0.92 + Math.random() * 0.22);
      }
    }
    juice.punch(sh.epic ? 8.5 : 3.2, 0, 1, 0);
    addSkyGlow(p1, sh.epic ? 0.52 : 0.28);

    if (sh.shockwave) {
      shockwaves.push({ x: cx, y: cy, r: 8, maxR: Math.max(w, h) * (sh.supernova ? 0.72 : 0.36), alpha: sh.supernova ? 0.95 : 0.62, color: COLOR_HEX[p2] || '#FFFFFF', lw: sh.supernova ? 6 : 3 });
    }

    if (style === 'peony' || style === 'double_peony') {
      const count = Math.round((style === 'double_peony' ? 68 : 48) * scale);
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.12;
        const spd = (95 + Math.random() * 88) * scale;
        pushParticle({
          x: cx, y: cy, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
          drag: 0.958, grav: 76, size: 11 + Math.random() * 6, color: i % 3 === 0 ? p2 : p1,
          life: 1.25 + Math.random() * 0.55, maxLife: 1.8, trail: [], maxTrail: 7,
          strobe: Math.random() < 0.25, willow: false,
        });
      }
      if (style === 'double_peony') {
        const inner = Math.round(44 * scale);
        for (let i = 0; i < inner; i++) {
          const a = (i / inner) * Math.PI * 2;
          const spd = (55 + Math.random() * 32) * scale;
          pushParticle({
            x: cx, y: cy, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
            drag: 0.955, grav: 62, size: 10 + Math.random() * 4, color: p3,
            life: 1.15 + Math.random() * 0.4, maxLife: 1.55, trail: [], maxTrail: 6,
            strobe: true, willow: false,
          });
        }
      }
    } else if (style === 'willow') {
      // Iconic Golden Weeping Willow (`金色柳丝瀑布烟花`)
      const count = Math.round(78 * scale);
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.08;
        const spd = (65 + Math.random() * 145) * scale;
        pushParticle({
          x: cx, y: cy, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd * 0.92 - 20,
          drag: 0.968, grav: 118, size: 10 + Math.random() * 5, color: i % 5 === 0 ? 'white' : p1,
          life: 2.0 + Math.random() * 0.9, maxLife: 2.9, trail: [], maxTrail: 13,
          strobe: i % 4 === 0, willow: true,
        });
      }
    } else if (style === 'saturn') {
      // Glowing Tilted Saturn Ring + Radiant Core!
      const tilt = (sh.tilt ?? 0.35);
      const ringN = Math.round(54 * scale);
      for (let i = 0; i < ringN; i++) {
        const a = (i / ringN) * Math.PI * 2;
        const rx = Math.cos(a) * 150 * scale;
        const ry = Math.sin(a) * 44 * scale;
        const vx = rx * Math.cos(tilt) - ry * Math.sin(tilt);
        const vy = rx * Math.sin(tilt) + ry * Math.cos(tilt);
        pushParticle({
          x: cx, y: cy, vx, vy,
          drag: 0.956, grav: 38, size: 11, color: p2,
          life: 1.65 + Math.random() * 0.4, maxLife: 2.05, trail: [], maxTrail: 8,
          strobe: i % 2 === 0, willow: false,
        });
      }
      for (let i = 0; i < 36; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = (25 + Math.random() * 72) * scale;
        pushParticle({
          x: cx, y: cy, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
          drag: 0.95, grav: 55, size: 12, color: p1,
          life: 1.45, maxLife: 1.45, trail: [], maxTrail: 5, strobe: false, willow: false,
        });
      }
    } else if (style === 'lotus_phoenix') {
      // Sculpted 12-Petal Celestial Lotus / Golden Phoenix Wings!
      const petals = 12;
      const n = Math.round(135 * scale);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const petalMod = 0.56 + 0.48 * Math.abs(Math.sin(a * (petals * 0.5)));
        const spd = 195 * scale * petalMod;
        pushParticle({
          x: cx, y: cy, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
          drag: 0.962, grav: 64, size: 13 + petalMod * 5,
          color: petalMod > 0.85 ? 'white' : (i % 3 === 0 ? p2 : p1),
          life: 2.1 + Math.random() * 0.65, maxLife: 2.75, trail: [], maxTrail: 11,
          strobe: i % 3 === 0, willow: petalMod > 0.88,
        });
      }
      // Radiant golden star core
      for (let i = 0; i < 48; i++) {
        const a = (i / 48) * Math.PI * 2;
        const spd = (45 + (i % 2) * 58) * scale;
        pushParticle({
          x: cx, y: cy, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
          drag: 0.955, grav: 44, size: 12, color: p3,
          life: 1.75, maxLife: 1.75, trail: [], maxTrail: 7, strobe: true, willow: false,
        });
      }
    } else if (style === 'cosmic_supernova') {
      // TIER 6 (99.00+): BREATHTAKING 3-LAYER COSMIC MANDALA + SPIRAL GALAXY ARMS + GOLDEN RAIN!
      const arms = 6;
      const nSpiral = 156;
      const cols = ['white', 'gold', 'cyan', 'magenta', 'violet', 'amber'];
      for (let i = 0; i < nSpiral; i++) {
        const armIdx = i % arms;
        const tArm = Math.floor(i / arms) / (nSpiral / arms); // 0..1
        const a = (armIdx / arms) * Math.PI * 2 + tArm * 1.45;
        const spd = (42 + tArm * 225) * scale;
        pushParticle({
          x: cx, y: cy, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
          drag: 0.966, grav: 54, size: 11 + tArm * 8,
          color: tArm > 0.72 ? cols[armIdx % cols.length] : (tArm < 0.25 ? 'white' : 'gold'),
          life: 2.4 + Math.random() * 0.9, maxLife: 3.3, trail: [], maxTrail: 12,
          strobe: i % 3 === 0, willow: tArm > 0.65,
        });
      }
      // Blinding outer geometric 16-point star crown
      for (let i = 0; i < 84; i++) {
        const a = (i / 84) * Math.PI * 2;
        const starR = 0.72 + 0.34 * Math.cos(a * 8);
        const spd = 205 * scale * starR;
        pushParticle({
          x: cx, y: cy, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
          drag: 0.964, grav: 70, size: 14, color: i % 2 === 0 ? 'gold' : 'white',
          life: 2.3 + Math.random() * 0.6, maxLife: 2.9, trail: [], maxTrail: 10,
          strobe: true, willow: true,
        });
      }
      // Spawn cascading rainbow meteors across the sky!
      for (let m = 0; m < 14; m++) {
        const col = cols[m % cols.length];
        meteors.push({
          x: w * (0.06 + Math.random() * 0.88),
          y: h * (0.03 + Math.random() * 0.26),
          vx: (Math.random() < 0.5 ? -1 : 1) * (85 + Math.random() * 110),
          vy: 140 + Math.random() * 130,
          life: 1.0 + Math.random() * 0.8,
          delay: 0.15 + Math.random() * 1.15,
          color: col,
        });
      }
    }
  }

  function scheduleFireworkShow(score, w, h) {
    shells.length = 0;
    const cx = w * 0.5;
    const mortarY = h * 0.86;
    const tier = getTier(score);
    const tierFrac = clamp((score - tier.min) / Math.max(1, (TIERS[tier.id + 1]?.min ?? 100) - tier.min), 0, 1);

    const addShell = (delay, tx, ty, style, c1, c2, c3, scale = 1, extra = {}) => {
      shells.push({
        delay,
        launched: false,
        x: cx + (Math.random() - 0.5) * 14,
        y: mortarY - 22,
        sx: cx,
        sy: mortarY - 22,
        tx, ty,
        t: 0,
        flightDur: extra.flightDur ?? (0.52 + Math.random() * 0.16),
        style, c1, c2, c3, scale,
        epic: !!extra.epic,
        shockwave: !!extra.shockwave,
        supernova: !!extra.supernova,
        tilt: extra.tilt,
        trail: [],
      });
    };

    if (tier.id === 0) {
      // TIER 0 (<30): Hilarious smoking dud flop!
      showDuration = 2.2;
      addShell(0, cx + (lockedNorm * 65), h * 0.69, 'dud', 'amber', 'amber', 'amber', 0.7, { flightDur: 0.36 });
    } else if (tier.id === 1) {
      // TIER 1 (30~54): Cute single street firework
      showDuration = 2.7;
      const sc = 0.72 + tierFrac * 0.22;
      addShell(0, cx + lockedNorm * 45, h * 0.36, 'peony', 'crimson', 'gold', 'amber', sc);
    } else if (tier.id === 2) {
      // TIER 2 (55~74): Crisp double-ring peony
      showDuration = 3.1;
      const sc = 0.88 + tierFrac * 0.20;
      addShell(0, cx, h * 0.31, 'double_peony', 'cyan', 'white', 'magenta', sc, { shockwave: true });
    } else if (tier.id === 3) {
      // TIER 3 (75~87): 3-Shell Fanned Golden Willow & Peony Grand Salvo!
      showDuration = 3.7;
      const sc = 0.94 + tierFrac * 0.18;
      addShell(0.00, cx,          h * 0.27, 'willow',       'gold',    'white', 'amber',   sc * 1.12, { epic: true, shockwave: true });
      addShell(0.18, cx - w*0.26, h * 0.35, 'double_peony', 'magenta', 'white', 'gold',    sc * 0.82);
      addShell(0.28, cx + w*0.26, h * 0.34, 'double_peony', 'cyan',    'white', 'emerald', sc * 0.82);
    } else if (tier.id === 4) {
      // TIER 4 (88~94): 5-Shell Aurora Borealis + Twin Saturn Rings + Lotus Core!
      showDuration = 4.3;
      const sc = 1.02 + tierFrac * 0.14;
      addShell(0.00, cx,          h * 0.26, 'lotus_phoenix', 'violet', 'cyan',  'gold',    sc,        { epic: true, shockwave: true });
      addShell(0.22, cx - w*0.27, h * 0.34, 'saturn',        'cyan',   'white', 'violet',  sc * 0.85, { tilt: -0.35 });
      addShell(0.32, cx + w*0.27, h * 0.34, 'saturn',        'magenta','gold',  'white',   sc * 0.85, { tilt: 0.35 });
      addShell(0.62, cx - w*0.18, h * 0.21, 'willow',        'gold',   'white', 'amber',   sc * 0.85);
      addShell(0.76, cx + w*0.18, h * 0.21, 'willow',        'emerald','white', 'cyan',    sc * 0.85);
    } else if (tier.id === 5) {
      // TIER 5 (95~98.99): 9-Shell Golden Phoenix + Brocade Waterfall Symphony!
      showDuration = 4.9;
      const sc = 1.08 + tierFrac * 0.12;
      addShell(0.00, cx,          h * 0.25, 'lotus_phoenix', 'gold',    'white',   'amber',   sc * 1.16, { epic: true, shockwave: true });
      addShell(0.18, cx - w*0.29, h * 0.31, 'willow',        'gold',    'amber',   'white',   sc * 0.94);
      addShell(0.24, cx + w*0.29, h * 0.31, 'willow',        'gold',    'amber',   'white',   sc * 0.94);
      addShell(0.52, cx - w*0.22, h * 0.19, 'saturn',        'crimson', 'gold',    'white',   sc * 0.86, { tilt: -0.4 });
      addShell(0.60, cx + w*0.22, h * 0.19, 'saturn',        'cyan',    'white',   'violet',  sc * 0.86, { tilt: 0.4 });
      addShell(0.92, cx,          h * 0.36, 'double_peony',  'magenta', 'gold',    'white',   sc * 1.02, { epic: true });
      addShell(1.16, cx - w*0.30, h * 0.40, 'peony',         'emerald', 'white',   'cyan',    sc * 0.78);
      addShell(1.24, cx + w*0.30, h * 0.40, 'peony',         'violet',  'white',   'magenta', sc * 0.78);
      addShell(1.52, cx,          h * 0.20, 'willow',        'gold',    'white',   'gold',    sc * 1.12, { shockwave: true });
    } else {
      // TIER 6 (99.00~100.00): 12-SHELL COSMIC SUPERNOVA GRAND FINALE!!
      showDuration = 5.6;
      const sc = 1.16 + tierFrac * 0.12;
      addShell(0.00, cx,          h * 0.25, 'cosmic_supernova', 'gold',    'white',   'cyan',    sc,        { epic: true, shockwave: true, supernova: true, flightDur: 0.56 });
      addShell(0.22, cx - w*0.31, h * 0.31, 'willow',           'gold',    'white',   'amber',   sc * 0.96);
      addShell(0.26, cx + w*0.31, h * 0.31, 'willow',           'gold',    'white',   'amber',   sc * 0.96);
      addShell(0.55, cx - w*0.23, h * 0.17, 'saturn',           'cyan',    'white',   'violet',  sc * 0.90, { tilt: -0.38 });
      addShell(0.62, cx + w*0.23, h * 0.17, 'saturn',           'magenta', 'gold',    'white',   sc * 0.90, { tilt: 0.38 });
      addShell(0.95, cx,          h * 0.36, 'lotus_phoenix',    'magenta', 'gold',    'cyan',    sc * 1.04, { epic: true, shockwave: true });
      addShell(1.25, cx - w*0.32, h * 0.42, 'double_peony',     'emerald', 'white',   'cyan',    sc * 0.82);
      addShell(1.32, cx + w*0.32, h * 0.42, 'double_peony',     'crimson', 'gold',    'white',   sc * 0.82);
      addShell(1.62, cx - w*0.16, h * 0.22, 'willow',           'gold',    'white',   'amber',   sc * 1.00);
      addShell(1.70, cx + w*0.16, h * 0.22, 'willow',           'cyan',    'white',   'violet',  sc * 1.00);
      addShell(2.05, cx,          h * 0.20, 'lotus_phoenix',    'gold',    'white',   'magenta', sc * 1.18, { epic: true, shockwave: true, supernova: true });
    }
  }

  function fireShot(layout, overrideScore = null) {
    const w = layout ? layout.w : 390;
    const h = layout ? layout.h : 844;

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
    phase = 'launch';
    phaseT = 0;
    posterMode = false;
    mortarRecoil = 1.0;
    playCount++;

    isNewBest = false;
    if (!isFeed && curScore > bestScore) {
      bestScore = curScore;
      isNewBest = playCount > 1 || curScore >= 75;
      try { if (typeof localStorage !== 'undefined') localStorage.setItem(BEST_KEY, String(bestScore)); } catch (_) {}
    }

    if (!isFeed) {
      audio.play('needle_tick', 0.85, 0.95 + (curScore / 100) * 0.35);
      if (curTier.id > 0) {
        audio.play('launch_whoosh', 0.82, 0.94 + (curScore / 100) * 0.16);
      }
    }

    if (curTier.id >= 5) {
      hitStop = curTier.id === 6 ? 0.095 : 0.055;
      screenFlash = curTier.id === 6 ? 0.65 : 0.35;
      if (!isFeed) {
        setTimeout(() => {
          if (phase !== 'aim') audio.play('miracle_chord', curTier.id === 6 ? 0.95 : 0.78, curTier.id === 6 ? 1.04 : 0.98);
        }, 520);
        setTimeout(() => {
          if (phase !== 'aim') audio.play('crackle_rain', 0.76, 1.0);
        }, 950);
      }
    } else if (curTier.id >= 3 && !isFeed) {
      setTimeout(() => {
        if (phase !== 'aim') audio.play('crackle_rain', 0.58, 1.02);
      }, 880);
    }

    juice.punch(curTier.id >= 5 ? 7 : 3.5, 0, 1, 0);
    scheduleFireworkShow(curScore, w, h);
  }

  function triggerTap(pt, layout) {
    audio.unlock();
    if (posterMode) {
      posterMode = false;
      audio.play('needle_tick', 0.6, 1.1);
      return true;
    }
    if (phase === 'aim') {
      fireShot(layout);
      return true;
    }
    if (phase === 'bloom' && phaseT >= 0.85) {
      if (pt && layout && layout.posterBtn) {
        const b = layout.posterBtn;
        if (pt.x >= b.x && pt.x <= b.x + b.w && pt.y >= b.y && pt.y <= b.y + b.h) {
          posterMode = true;
          audio.play('needle_tick', 0.7, 1.25);
          return true;
        }
      }
      if (pt && layout && layout.retryBtn) {
        const b = layout.retryBtn;
        if (pt.x >= b.x && pt.x <= b.x + b.w && pt.y >= b.y && pt.y <= b.y + b.h) {
          audio.play('needle_tick', 0.65, 1.12);
          resetAim(true); // Keep lingering gorgeous night sparks fading out smoothly!
          return true;
        }
      }
      // Also allow quick tap anywhere after 1.5s to launch next try effortlessly!
      if (phaseT >= 1.55) {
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
    if (screenFlash > 0) screenFlash = Math.max(0, screenFlash - step * 2.6);
    if (centerFlash > 0) centerFlash = Math.max(0, centerFlash - step * 4.2);
    if (mortarRecoil > 0) mortarRecoil = Math.max(0, mortarRecoil - step * 5.2);
    if (skyGlow.alpha > 0) skyGlow.alpha = Math.max(0, skyGlow.alpha - step * 0.42);

    const w = layout ? layout.w : 390;
    const h = layout ? layout.h : 844;

    // Feed auto-showcase loop (smooth pendulum swing -> snaps near 99.4分 -> explodes glorious cosmic spectacle!)
    if (isFeed) {
      feedCycleT += step;
      if (phase === 'aim') {
        swingPhase += step * 2.05;
        needleNorm = Math.sin(swingPhase);
        needleTrail.push(needleNorm);
        if (needleTrail.length > 9) needleTrail.shift();
        if (!feedFired && feedCycleT > 1.15 && Math.abs(needleNorm) < 0.06) {
          feedFired = true;
          fireShot(layout, 99.38);
        }
      } else if (phase === 'bloom' && phaseT > 4.2) {
        feedCycleT = 0;
        feedFired = false;
        resetAim(true);
      }
    } else if (phase === 'aim') {
      phaseT += step;
      swingPhase += step * swingSpeed;
      needleNorm = Math.sin(swingPhase);
      const curSign = Math.sign(needleNorm);
      if (curSign !== 0 && prevNeedleSign !== 0 && curSign !== prevNeedleSign) {
        centerFlash = 1.0;
      }
      if (curSign !== 0) prevNeedleSign = curSign;
      needleTrail.push(needleNorm);
      if (needleTrail.length > 9) needleTrail.shift();
      gaugeAlpha = Math.min(1, gaugeAlpha + step * 4.5);
    }

    if (phase === 'launch' || phase === 'bloom') {
      phaseT += step;
      gaugeAlpha = Math.max(0, gaugeAlpha - step * 3.8);

      // Aurora fades in lushly for Tier 4+
      const targetAurora = curTier.id >= 6 ? 0.72 : (curTier.id === 5 ? 0.52 : (curTier.id === 4 ? 0.38 : 0));
      if (phase === 'bloom' && phaseT < showDuration - 0.6) {
        auroraAlpha += (targetAurora - auroraAlpha) * Math.min(1, step * 2.4);
      } else {
        auroraAlpha = Math.max(0, auroraAlpha - step * 0.45);
      }
      auroraHueShift += step * 0.45;
    }

    // Update ascending firework shells
    for (let i = shells.length - 1; i >= 0; i--) {
      const sh = shells[i];
      if (sh.delay > 0) { sh.delay -= step; continue; }
      if (!sh.launched) {
        sh.launched = true;
        mortarRecoil = Math.max(mortarRecoil, 0.55);
      }
      sh.t += step;
      const u = clamp(sh.t / sh.flightDur, 0, 1);
      // Smooth ease-out rocket trajectory with slight graceful wind arc
      const easeU = 1 - Math.pow(1 - u, 2.15);
      const prevX = sh.x, prevY = sh.y;
      sh.x = lerp(sh.sx, sh.tx, u) + Math.sin(u * Math.PI) * (sh.tx - sh.sx) * 0.06;
      sh.y = lerp(sh.sy, sh.ty, easeU);
      sh.trail.push({ x: sh.x, y: sh.y });
      if (sh.trail.length > 5) sh.trail.shift();

      // Rising mortar tail sparks
      if (Math.random() < 0.72) {
        pushParticle({
          x: sh.x + (Math.random() - 0.5) * 3,
          y: sh.y + (Math.random() - 0.5) * 3,
          vx: (sh.x - prevX) * -3 + (Math.random() - 0.5) * 24,
          vy: 28 + Math.random() * 44,
          drag: 0.94, grav: 90, size: 6, color: 'gold',
          life: 0.30, maxLife: 0.30, trail: [], maxTrail: 0, strobe: false, willow: false,
        });
      }

      if (u >= 1) {
        if (phase === 'launch') {
          phase = 'bloom';
          phaseT = 0;
        }
        detonateShell(sh, w, h);
        shells.splice(i, 1);
      }
    }

    // Update glowing pyrotechnic particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= step;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      if (p.maxTrail > 0) {
        p.trail.push({ x: p.x, y: p.y });
        if (p.trail.length > p.maxTrail) p.trail.shift();
      }
      const d = Math.pow(p.drag, step * 60);
      p.vx *= d;
      p.vy = p.vy * d + p.grav * step;
      p.x += p.vx * step;
      p.y += p.vy * step;
    }

    // Update comic dud smoke puffs
    for (let i = smokes.length - 1; i >= 0; i--) {
      const s = smokes[i];
      s.life -= step * s.decay;
      if (s.life <= 0) { smokes.splice(i, 1); continue; }
      s.x += s.vx * step;
      s.y += s.vy * step;
      s.r += step * 16;
    }

    // Update bay water splash ripples
    for (let i = ripples.length - 1; i >= 0; i--) {
      const rp = ripples[i];
      if (rp.delay > 0) { rp.delay -= step; continue; }
      rp.r += step * 68;
      rp.alpha = Math.max(0, 1 - rp.r / rp.maxR);
      if (rp.r >= rp.maxR) ripples.splice(i, 1);
    }

    // Update expanding detonation shockwaves
    for (let i = shockwaves.length - 1; i >= 0; i--) {
      const sw = shockwaves[i];
      sw.r += (sw.maxR - sw.r) * Math.min(1, step * 7.2) + step * 90;
      sw.alpha = Math.max(0, 1 - sw.r / sw.maxR);
      if (sw.r >= sw.maxR) shockwaves.splice(i, 1);
    }

    // Update cosmic meteors
    for (let i = meteors.length - 1; i >= 0; i--) {
      const m = meteors[i];
      if (m.delay > 0) { m.delay -= step; continue; }
      m.life -= step;
      if (m.life <= 0) { meteors.splice(i, 1); continue; }
      m.x += m.vx * step;
      m.y += m.vy * step;
      if (Math.random() < 0.72) {
        pushParticle({
          x: m.x, y: m.y, vx: -m.vx * 0.12 + (Math.random() - 0.5) * 18, vy: -m.vy * 0.12,
          drag: 0.94, grav: 24, size: 7, color: m.color,
          life: 0.42, maxLife: 0.42, trail: [], maxTrail: 0, strobe: true, willow: false,
        });
      }
    }
  }

  function drawAurora(ctx, w, h, horizonY) {
    if (auroraAlpha <= 0.01) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // Seamless silky elliptical nebula-aurora washes (ZERO vertical stripe seams!)
    const clouds = curTier.id >= 6
      ? [
          { rx: 0.25, ry: 0.22, r: 0.56, rgb: [52, 211, 153], ph: 0.0 },
          { rx: 0.52, ry: 0.30, r: 0.62, rgb: [192, 132, 252], ph: 1.9 },
          { rx: 0.78, ry: 0.24, r: 0.54, rgb: [56, 189, 248], ph: 3.4 },
          { rx: 0.50, ry: 0.42, r: 0.58, rgb: [253, 224, 71], ph: 4.8 },
        ]
      : [
          { rx: 0.30, ry: 0.26, r: 0.54, rgb: [52, 211, 153], ph: 0.0 },
          { rx: 0.70, ry: 0.28, r: 0.54, rgb: [192, 132, 252], ph: 2.3 },
        ];
    for (const c of clouds) {
      const cx = w * (c.rx + Math.sin(auroraHueShift + c.ph) * 0.08);
      const cy = horizonY * (c.ry + Math.cos(auroraHueShift * 0.8 + c.ph) * 0.05);
      const rad = w * c.r;
      const a = auroraAlpha * 0.26;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1.45, 0.72);
      const g = ctx.createRadialGradient(0, 0, rad * 0.05, 0, 0, rad);
      g.addColorStop(0.00, `rgba(${c.rgb[0]},${c.rgb[1]},${c.rgb[2]},${a.toFixed(3)})`);
      g.addColorStop(0.45, `rgba(${c.rgb[0]},${c.rgb[1]},${c.rgb[2]},${(a * 0.42).toFixed(3)})`);
      g.addColorStop(1.00, `rgba(${c.rgb[0]},${c.rgb[1]},${c.rgb[2]},0)`);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, rad, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawWaterReflections(ctx, w, h, horizonY, pierTopY, sprites) {
    if (particles.length === 0 && skyGlow.alpha <= 0.01 && auroraAlpha <= 0.01) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, horizonY, w, Math.max(20, pierTopY - horizonY));
    ctx.clip();
    ctx.globalCompositeOperation = 'lighter';

    // Broad ambient color wash on calm harbor bay
    const waterWashA = Math.max(skyGlow.alpha * 0.55, auroraAlpha * 0.32);
    if (waterWashA > 0.01) {
      const wg = ctx.createLinearGradient(0, horizonY, 0, pierTopY);
      wg.addColorStop(0, `rgba(${skyGlow.r},${skyGlow.g},${skyGlow.b},${(waterWashA * 0.85).toFixed(3)})`);
      wg.addColorStop(1, `rgba(${skyGlow.r},${skyGlow.g},${skyGlow.b},0)`);
      ctx.fillStyle = wg;
      ctx.fillRect(0, horizonY, w, pierTopY - horizonY);
    }

    // Shimmering horizontally rippled mirror reflections of bright sky embers!
    const stride = particles.length > 320 ? 3 : 2;
    for (let i = 0; i < particles.length; i += stride) {
      const p = particles[i];
      if (p.y >= horizonY) continue;
      const distFromH = horizonY - p.y;
      const ry = horizonY + distFromH * 0.24;
      if (ry > pierTopY + 6) continue;
      const a = clamp(p.life / p.maxLife, 0, 1) * 0.36;
      const rippleDx = Math.sin(t * 7.5 + ry * 0.22 + i) * (5 + (ry - horizonY) * 0.06);
      const sp = sprites && sprites[p.color];
      if (sp) {
        ctx.globalAlpha = a;
        const rw = p.size * 2.4;
        const rh = Math.max(3, p.size * 0.45);
        ctx.drawImage(sp, p.x + rippleDx - rw * 0.5, ry - rh * 0.5, rw, rh);
      }
    }
    ctx.restore();
  }

  function drawMortarCannon(ctx, cx, mortarY) {
    const rec = mortarRecoil * 10;
    const prox = phase === 'aim' ? clamp(1 - Math.abs(needleNorm) * 4.5, 0, 1) : 0;
    ctx.save();
    ctx.translate(cx, mortarY + rec);

    // Warm base shadow on wooden pier
    ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
    ctx.beginPath(); ctx.ellipse(0, 10, 28, 8, 0, 0, Math.PI * 2); ctx.fill();

    // Ornate midnight-navy & gold ceremonial Japanese/Celestial firework mortar tube
    const tg = ctx.createLinearGradient(-15, -42, 15, 6);
    tg.addColorStop(0, '#475569');
    tg.addColorStop(0.28, '#94A3B8');
    tg.addColorStop(0.55, '#1E293B');
    tg.addColorStop(1, '#0F172A');
    ctx.fillStyle = tg;
    ctx.beginPath();
    ctx.moveTo(-13, -44); ctx.lineTo(13, -44);
    ctx.lineTo(18, 6); ctx.lineTo(-18, 6);
    ctx.closePath(); ctx.fill();

    // Gleaming brass reinforcement bands
    const bg = ctx.createLinearGradient(-18, 0, 18, 0);
    bg.addColorStop(0, '#92400E'); bg.addColorStop(0.45, '#FDE047'); bg.addColorStop(1, '#78350F');
    ctx.fillStyle = bg;
    roundRectPath(ctx, -15, -45, 30, 7, 3); ctx.fill();
    roundRectPath(ctx, -16.5, -24, 33, 6, 2); ctx.fill();
    roundRectPath(ctx, -20, 1, 40, 8, 4); ctx.fill();

    // Center energy core jewel glowing golden when needle crosses bullseye!
    const coreG = ctx.createRadialGradient(0, -10, 1, 0, -10, 9 + prox * 6);
    coreG.addColorStop(0, '#FFFFFF');
    coreG.addColorStop(0.45, prox > 0.3 ? '#FDE047' : '#38BDF8');
    coreG.addColorStop(1, 'rgba(253,224,71,0)');
    ctx.fillStyle = coreG;
    ctx.beginPath(); ctx.arc(0, -10, 9 + prox * 6, 0, Math.PI * 2); ctx.fill();

    ctx.restore();
  }

  function drawPendulumGauge(ctx, w, h, safe) {
    if (gaugeAlpha <= 0.01) return;
    const cx = w * 0.5;
    const pivotY = safe.bottom - 14;
    const arcR = Math.min(134, w * 0.36);

    ctx.save();
    ctx.globalAlpha = gaugeAlpha;

    // Soft dark obsidian glass backing semicircle behind the astrolabe arc for razor readability
    ctx.fillStyle = 'rgba(7, 11, 24, 0.56)';
    ctx.beginPath();
    ctx.arc(cx, pivotY, arcR + 18, -Math.PI * 0.5 - MAX_ANG - 0.08, -Math.PI * 0.5 + MAX_ANG + 0.08);
    ctx.arc(cx, pivotY, arcR - 22, -Math.PI * 0.5 + MAX_ANG + 0.08, -Math.PI * 0.5 - MAX_ANG - 0.08, true);
    ctx.closePath();
    ctx.fill();

    // Draw color-segmented precision arc (cool slate edges -> fiery coral -> neon cyan -> molten gold -> pure white diamond center!)
    const segs = 44;
    for (let i = 0; i < segs; i++) {
      const f0 = (i / segs) * 2 - 1;
      const f1 = ((i + 1) / segs) * 2 - 1;
      const midErr = Math.abs((f0 + f1) * 0.5);
      const a0 = -Math.PI * 0.5 + f0 * MAX_ANG;
      const a1 = -Math.PI * 0.5 + f1 * MAX_ANG;

      let col = '#475569';
      let lw = 11;
      if (midErr < 0.045) { col = '#FFFFFF'; lw = 17; }
      else if (midErr < 0.11) { col = '#FDE047'; lw = 15.5; }
      else if (midErr < 0.22) { col = '#38BDF8'; lw = 13.5; }
      else if (midErr < 0.38) { col = '#F472B6'; lw = 12; }
      else if (midErr < 0.60) { col = '#FB923C'; lw = 11; }

      ctx.strokeStyle = col;
      ctx.lineWidth = lw;
      ctx.lineCap = 'butt';
      ctx.beginPath();
      ctx.arc(cx, pivotY, arcR, a0, a1 + 0.008);
      ctx.stroke();
    }

    // Crisp outer and inner golden astrolabe hairline ticks
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(cx, pivotY, arcR + 10, -Math.PI * 0.5 - MAX_ANG, -Math.PI * 0.5 + MAX_ANG);
    ctx.stroke();

    // Pulsing Pure White-Gold Diamond Bullseye Pinnacle right at 12 o'clock (0.00 error / 100.00分!)
    const pulse = 1 + Math.sin(t * 7.5) * 0.14 + centerFlash * 0.45;
    const topX = cx, topY = pivotY - arcR;
    ctx.save();
    ctx.translate(topX, topY - 19);
    ctx.scale(pulse, pulse);
    const dg = ctx.createRadialGradient(0, 0, 1, 0, 0, 16);
    dg.addColorStop(0, '#FFFFFF'); dg.addColorStop(0.4, 'rgba(254,240,138,0.85)'); dg.addColorStop(1, 'rgba(254,240,138,0)');
    ctx.fillStyle = dg;
    ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.fill();

    // Downward gold precision pointer triangle aiming directly at dead center!
    ctx.fillStyle = '#FEF08A';
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, 10); ctx.lineTo(-7, -3); ctx.lineTo(0, -10); ctx.lineTo(7, -3);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();

    // Silky luminous needle comet afterimage trail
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

    // Razor-sharp Glowing Crystal-Gold Power Needle (`力度摇摆针`)!
    const nAng = -Math.PI * 0.5 + needleNorm * MAX_ANG;
    const nearCenter = Math.abs(needleNorm) < 0.08;
    const tipX = cx + Math.cos(nAng) * (arcR + 14);
    const tipY = pivotY + Math.sin(nAng) * (arcR + 14);
    const baseX = cx + Math.cos(nAng) * (arcR - 30);
    const baseY = pivotY + Math.sin(nAng) * (arcR - 30);

    ctx.save();
    ctx.strokeStyle = nearCenter ? '#FEF08A' : 'rgba(255, 255, 255, 0.96)';
    ctx.shadowColor = nearCenter ? '#FACC15' : '#FFFFFF';
    ctx.shadowBlur = nearCenter ? 22 : 12;
    ctx.lineWidth = nearCenter ? 5.2 : 4.0;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(baseX, baseY); ctx.lineTo(tipX, tipY); ctx.stroke();

    // Glowing orb right on the needle intersection with the arc!
    const ix = cx + Math.cos(nAng) * arcR;
    const iy = pivotY + Math.sin(nAng) * arcR;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.arc(ix, iy, nearCenter ? 7.2 : 5.4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // Subtle crisp tap prompt right below center hub (zero clutter!)
    if (!isFeed) {
      const cueA = 0.65 + Math.sin(t * 4.5) * 0.28;
      ctx.save();
      ctx.globalAlpha = gaugeAlpha * cueA;
      fillFittedText(ctx, '指中发射 · 越准越绚烂', cx, pivotY - 4, w - 60, 12.5, {
        weight: 800, color: '#FEF3C7', strokeColor: 'rgba(7,11,24,0.85)', strokeWidth: 3,
      });
      ctx.restore();
    }

    ctx.restore();
  }

  function draw(ctx, w, h, safe, opts = {}) {
    const cx = w * 0.5;
    const horizonY = h * 0.715;
    const pierTopY = h * 0.855;
    const mortarY = safe.bottom - 52;
    const sprites = getGlowSprites();

    ctx.save();
    juice.applyShake(ctx, w, h);

    // 1. MAKOTO SHINKAI TWILIGHT HARBOR NIGHTSCAPE (Single Iconic Scene!)
    ctx.fillStyle = '#060B1E';
    ctx.fillRect(0, 0, w, h);
    if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
      const s = Math.max(w / bgImg.naturalWidth, h / bgImg.naturalHeight);
      const dw = bgImg.naturalWidth * s;
      const dh = bgImg.naturalHeight * s;
      ctx.drawImage(bgImg, (w - dw) * 0.5, (h - dh) * 0.5, dw, dh);
    }

    // Gentle twinkling background stars
    ctx.save();
    for (const st of stars) {
      const a = 0.25 + (Math.sin(t * st.sp + st.ph) * 0.5 + 0.5) * 0.68;
      ctx.fillStyle = `rgba(255, 255, 255, ${a.toFixed(3)})`;
      ctx.beginPath(); ctx.arc(st.x * w, st.y * h, st.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    // Dynamic ambient sky illumination washing the night sky in firework hues!
    if (skyGlow.alpha > 0.01) {
      const sg = ctx.createRadialGradient(cx, h * 0.28, 12, cx, h * 0.34, Math.max(w, h) * 0.68);
      sg.addColorStop(0, `rgba(${skyGlow.r},${skyGlow.g},${skyGlow.b},${(skyGlow.alpha * 0.72).toFixed(3)})`);
      sg.addColorStop(0.55, `rgba(${skyGlow.r},${skyGlow.g},${skyGlow.b},${(skyGlow.alpha * 0.24).toFixed(3)})`);
      sg.addColorStop(1, `rgba(${skyGlow.r},${skyGlow.g},${skyGlow.b},0)`);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = sg;
      ctx.fillRect(0, 0, w, horizonY + 24);
      ctx.restore();
    }

    // 2. SHIMMERING AURORA BOREALIS CURTAINS (Tier 4 / 5 / 6!)
    drawAurora(ctx, w, h, horizonY);

    // 3. REAL-TIME RIPPLING BAY WATER REFLECTIONS!
    drawWaterReflections(ctx, w, h, horizonY, pierTopY, sprites);

    // Water splash rings (for comic dud plop!)
    for (const rp of ripples) {
      if (rp.delay > 0) continue;
      ctx.strokeStyle = `rgba(226, 232, 240, ${(rp.alpha * 0.75).toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(rp.x, rp.y, rp.r, rp.r * 0.28, 0, 0, Math.PI * 2); ctx.stroke();
    }

    // 4. COMIC GRAY SMOKE PUFFS (Tier 0 Dud!)
    for (const s of smokes) {
      ctx.fillStyle = `rgba(148, 163, 184, ${(clamp(s.life, 0, 1) * 0.55).toFixed(3)})`;
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
    }

    // 5. EXPANDING DETONATION SHOCKWAVE HALOS & ADDITIVE LUMINOUS FIREWORK EMBERS!
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    for (const sw of shockwaves) {
      ctx.strokeStyle = sw.color;
      ctx.globalAlpha = sw.alpha * 0.85;
      ctx.lineWidth = sw.lw * sw.alpha + 1;
      ctx.beginPath(); ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2); ctx.stroke();
    }

    // Ascending glowing rocket shells + graceful tapered comet tails (no long rigid sticks!)
    for (const sh of shells) {
      if (!sh.launched) continue;
      if (sh.trail.length > 1) {
        ctx.lineCap = 'round';
        for (let k = 1; k < sh.trail.length; k++) {
          const tf = k / (sh.trail.length - 1);
          ctx.strokeStyle = '#FEF08A';
          ctx.globalAlpha = tf * 0.52;
          ctx.lineWidth = 0.8 + tf * 1.6;
          ctx.beginPath();
          ctx.moveTo(sh.trail[k - 1].x, sh.trail[k - 1].y);
          ctx.lineTo(sh.trail[k].x, sh.trail[k].y);
          ctx.stroke();
        }
      }
      if (sprites && sprites.gold) {
        ctx.globalAlpha = 0.92;
        ctx.drawImage(sprites.gold, sh.x - 10, sh.y - 10, 20, 20);
      }
    }

    // Glowing sky particles: razor-fine Hanabi filaments + crisp jewel-like pinpoint heads!
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      const frac = clamp(p.life / p.maxLife, 0, 1);
      // Diamond glitter strobe twinkle near tail end!
      if (p.strobe && frac < 0.58 && Math.sin(t * 46 + i * 7.3) < -0.15) continue;

      if (p.trail.length > 1) {
        const hex = COLOR_HEX[p.color] || '#FFFFFF';
        ctx.strokeStyle = hex;
        ctx.lineCap = 'round';
        ctx.globalAlpha = frac * (p.willow ? 0.62 : 0.42);
        ctx.lineWidth = p.willow ? 1.8 : 1.25;
        ctx.beginPath();
        ctx.moveTo(p.trail[0].x, p.trail[0].y);
        for (let k = 1; k < p.trail.length; k++) ctx.lineTo(p.trail[k].x, p.trail[k].y);
        ctx.stroke();
      }

      const sp = sprites && sprites[p.color];
      const sz = p.size * (0.30 + frac * 0.46);
      if (sp) {
        ctx.globalAlpha = clamp(frac * 1.15, 0, 0.94);
        ctx.drawImage(sp, p.x - sz, p.y - sz, sz * 2, sz * 2);
      } else {
        ctx.fillStyle = COLOR_HEX[p.color] || '#FFFFFF';
        ctx.globalAlpha = frac;
        ctx.beginPath(); ctx.arc(p.x, p.y, sz * 0.28, 0, Math.PI * 2); ctx.fill();
      }
    }

    // Cosmic rainbow meteors
    for (const m of meteors) {
      if (m.delay > 0) continue;
      const sp = sprites && sprites[m.color];
      ctx.strokeStyle = COLOR_HEX[m.color] || '#FFFFFF';
      ctx.globalAlpha = clamp(m.life, 0, 1) * 0.78;
      ctx.lineWidth = 2.0;
      ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.lineTo(m.x - m.vx * 0.14, m.y - m.vy * 0.14); ctx.stroke();
      if (sp) {
        ctx.globalAlpha = clamp(m.life, 0, 1);
        ctx.drawImage(sp, m.x - 10, m.y - 10, 20, 20);
      }
    }

    ctx.restore();

    // 6. CEREMONIAL GOLDEN MORTAR CANNON ON WOODEN PIER (Fades cleanly behind result card / hidden in Poster Mode!)
    if (!posterMode) {
      ctx.save();
      ctx.globalAlpha = phase === 'bloom' ? 0.18 : 1.0;
      drawMortarCannon(ctx, cx, mortarY);
      ctx.restore();
    }

    // 7. SWINGING PRECISION POWER PENDULUM GAUGE (`力度摇摆针`)
    if (!posterMode) {
      drawPendulumGauge(ctx, w, h, safe);
    }

    juice.draw(ctx);
    ctx.restore();

    // Supernova white flash
    if (screenFlash > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${screenFlash.toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }

    // 8. ULTRA-CLEAN MINIMAL TOP BEST RECORD PILL (Hidden in Poster Mode so sky is 100% pure!)
    if (!isFeed && !posterMode && bestScore > 0) {
      const bw = 132, bh = 26;
      const bx = cx - bw * 0.5, by = safe.top + 4;
      roundRectPath(ctx, bx, by, bw, bh, 13);
      ctx.fillStyle = 'rgba(7, 11, 24, 0.58)'; ctx.fill();
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.42)'; ctx.lineWidth = 1.2; ctx.stroke();
      fillFittedText(ctx, `👑 最高 ${bestScore.toFixed(2)}分`, cx, by + 13.5, bw - 14, 12, {
        weight: 800, color: '#FEF08A',
      });
    }

    // 9. RESULT STAMP & ACTION PILLS (Tucked cleanly over bottom wooden pier — 0% sky obstruction!)
    let retryBtn = null;
    let posterBtn = null;

    if (!isFeed && phase === 'bloom') {
      const pop = clamp(phaseT / 0.32, 0, 1);
      const easePop = 1 - Math.pow(1 - pop, 3);

      if (posterMode) {
        // CLEAN VIRAL SHAREABLE SCREENSHOT POSTER STAMP AT BOTTOM PIER!
        const cardW = Math.min(316, w - 36);
        const cardH = 92;
        const cardX = cx - cardW * 0.5;
        const cardY = safe.bottom - cardH - 14;
        roundRectPath(ctx, cardX, cardY, cardW, cardH, 20);
        ctx.fillStyle = 'rgba(7, 11, 24, 0.78)'; ctx.fill();
        ctx.strokeStyle = curTier.color; ctx.lineWidth = 1.8; ctx.stroke();

        const numW = fillFittedText(ctx, `${curScore.toFixed(2)}`, cardX + 78, cardY + 38, 132, 36, {
          weight: 900, color: curTier.color, strokeColor: 'rgba(0,0,0,0.65)', strokeWidth: 4,
        });
        fillFittedText(ctx, '分', cardX + 78 + numW * 0.5 + 12, cardY + 46, 22, 14, {
          weight: 800, color: '#E2E8F0',
        });
        fillFittedText(ctx, `超越 ${getBeatPct(curScore)} 玩家`, cardX + 86, cardY + 71, 150, 12, {
          weight: 800, color: '#CBD5E1',
        });

        // Right column: Tier & Title seal
        fillFittedText(ctx, `${curTier.icon} ${curTier.name}`, cardX + cardW - 82, cardY + 34, 142, 17, {
          weight: 900, color: '#FFFFFF',
        });
        fillFittedText(ctx, `绝世烟花 · ${curTier.tag}`, cardX + cardW - 82, cardY + 62, 142, 12, {
          weight: 700, color: '#FEF08A',
        });
      } else {
        // Crisp compact translucent result dock anchored over pier (`y = safe.bottom - 148..safe.bottom - 16`)
        const cardW = Math.min(298, w - 40);
        const cardH = 74;
        const cardX = cx - cardW * 0.5;
        const cardY = safe.bottom - 142 + (1 - easePop) * 18;

        ctx.save();
        ctx.globalAlpha = easePop;
        roundRectPath(ctx, cardX, cardY, cardW, cardH, 18);
        ctx.fillStyle = 'rgba(7, 11, 24, 0.80)'; ctx.fill();
        ctx.strokeStyle = curTier.color; ctx.lineWidth = 1.6; ctx.stroke();

        // Big precision numeric score (`99.84 分`) with dynamic spacing
        const numW = fillFittedText(ctx, `${curScore.toFixed(2)}`, cardX + 68, cardY + 38, 118, 35, {
          weight: 900, color: curTier.color, strokeColor: 'rgba(0,0,0,0.6)', strokeWidth: 3.5,
        });
        fillFittedText(ctx, '分', cardX + 68 + numW * 0.5 + 11, cardY + 46, 20, 13, {
          weight: 800, color: '#E2E8F0',
        });

        // Right side: Tier badge + beat percentage / NEW BEST!
        fillFittedText(ctx, `${curTier.icon} ${curTier.name}`, cardX + cardW - 76, cardY + 27, 136, 16, {
          weight: 900, color: '#FFFFFF',
        });
        const subLbl = isNewBest ? `🎉 新纪录 · 超越 ${getBeatPct(curScore)}` : `${curTier.tag} · 超越 ${getBeatPct(curScore)}`;
        fillFittedText(ctx, subLbl, cardX + cardW - 76, cardY + 52, 142, 11.5, {
          weight: 800, color: isNewBest ? '#FDE047' : '#94A3B8',
        });
        ctx.restore();

        // Clean action buttons after 0.85s
        if (phaseT >= 0.85) {
          const btnA = clamp((phaseT - 0.85) / 0.25, 0, 1);
          const btnCy = opts.btnCy ?? (safe.bottom - 38);
          const bw1 = 148, bw2 = 122, bh = 44, gap = 10;
          const totalW = bw1 + bw2 + gap;
          const x1 = cx - totalW * 0.5;
          const x2 = x1 + bw1 + gap;

          retryBtn = { x: x1, y: btnCy - bh * 0.5, w: bw1, h: bh };
          posterBtn = { x: x2, y: btnCy - bh * 0.5, w: bw2, h: bh };

          ctx.save();
          ctx.globalAlpha = btnA;
          // Primary glowing gold-amber CTA: 再来一发
          const g1 = ctx.createLinearGradient(retryBtn.x, retryBtn.y, retryBtn.x, retryBtn.y + bh);
          g1.addColorStop(0, '#F59E0B'); g1.addColorStop(1, '#EA580C');
          roundRectPath(ctx, retryBtn.x, retryBtn.y, retryBtn.w, retryBtn.h, 22);
          ctx.fillStyle = g1; ctx.fill();
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)'; ctx.lineWidth = 1.8; ctx.stroke();
          fillFittedText(ctx, '再来一发', retryBtn.x + retryBtn.w * 0.5, btnCy + 1, retryBtn.w - 16, 15.5, {
            weight: 900, color: '#FFFFFF',
          });

          // Secondary translucent glass pill: 炫耀截图
          roundRectPath(ctx, posterBtn.x, posterBtn.y, posterBtn.w, posterBtn.h, 22);
          ctx.fillStyle = 'rgba(15, 23, 42, 0.78)'; ctx.fill();
          ctx.strokeStyle = 'rgba(253, 224, 71, 0.72)'; ctx.lineWidth = 1.6; ctx.stroke();
          fillFittedText(ctx, '📸 炫耀截图', posterBtn.x + posterBtn.w * 0.5, btnCy + 1, posterBtn.w - 14, 14, {
            weight: 800, color: '#FEF08A',
          });
          ctx.restore();
        }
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
      return { phase, phaseT, curScore, tier: curTier.name, bestScore, posterMode, particleCount: particles.length };
    },
    // Deterministic verification helper for Playwright visual testing of every score tier & poster mode
    _testFireScore(score, layout) {
      resetAim(false);
      fireShot(layout || { w: 390, h: 844 }, score);
    },
    _setPosterMode(on) { posterMode = !!on; },
  };
}
