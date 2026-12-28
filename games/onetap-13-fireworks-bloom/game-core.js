/**
 * 《一指绽放：绝世光影烟花》 (Single-Scene Precision Pendulum Pure-Light Sky Sculpture Show!)
 * - ONE cohesive Makoto Shinkai twilight harbor nightscape with real-time shimmering bay reflections (zero pasted stickers!).
 * - ONE silky swinging astrolabe power needle (`力度摇摆针`) — tap ONCE to lock (`0.00 ~ 100.00分`).
 * - 7 Breathtaking Pure-Light Sculpted Spectacle Tiers:
 *     0~29:  💨 哑炮落水 (comical gray puff & water ripple flop)
 *     30~54: ✨ 巷口金菊 (crisp crimson-gold chrysanthemum)
 *     55~74: 🎇 流金双环 (electric cyan & rose-gold double peony)
 *     75~87: 💖 心动星环 (sculpted luminous Heart-Halo + golden willows!)
 *     88~94: 🌌 极光土星 (silky aurora nebula + twin tilted 3D Saturn rings + lotus core!)
 *     95~98: 🔥 涅槃金凰 (sculpted 100% pure-light soaring Golden Fire Phoenix wings & tail feathers!)
 *     99~100:👑 苍穹盘龙 (sculpted 100% pure-light Celestial Dragon weaving across the starry sky + cosmic mandala & meteors!)
 * - TRUE PEAK-MOMENT FREEZE (`📸 定格最美瞬间`): Full-Retina offscreen capture preserves the exact peak light-sculpture frame forever!
 */
import { roundRectPath, fillFittedText, createJuice } from '../../shared/canvas-ui.js';
import { createOneTapAudio } from '../../shared/onetap-audio.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;

const TIERS = [
  { min: 0,  id: 0, name: '哑炮冒烟', tag: '噗呲落水',   color: '#94A3B8', icon: '💨' },
  { min: 30, id: 1, name: '巷口金菊', tag: '微光初绽',   color: '#FDA4AF', icon: '✨' },
  { min: 55, id: 2, name: '流金双环', tag: '霓虹牡丹',   color: '#67E8F9', icon: '🎇' },
  { min: 75, id: 3, name: '心动星环', tag: '浪漫金瀑',   color: '#F472B6', icon: '💖' },
  { min: 88, id: 4, name: '极光土星', tag: '星轨环绕',   color: '#C084FC', icon: '🌌' },
  { min: 95, id: 5, name: '涅槃金凰', tag: '纯光火凤',   color: '#FBBF24', icon: '🔥' },
  { min: 99, id: 6, name: '苍穹盘龙', tag: '星海神迹',   color: '#FEF08A', icon: '👑' },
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

const PALETTE_DEFS = {
  white:   ['#FFFFFF', 'rgba(224,242,254,0.62)', 'rgba(186,230,253,0.14)', 'rgba(186,230,253,0)'],
  gold:    ['#FEF9C3', 'rgba(250,204,21,0.72)',  'rgba(217,119,6,0.22)',   'rgba(217,119,6,0)'],
  amber:   ['#FFEDD5', 'rgba(249,115,22,0.74)',  'rgba(194,65,12,0.22)',   'rgba(194,65,12,0)'],
  crimson: ['#FFE4E6', 'rgba(244,63,94,0.74)',   'rgba(190,18,60,0.22)',   'rgba(190,18,60,0)'],
  magenta: ['#FAE8FF', 'rgba(232,121,249,0.72)', 'rgba(162,28,175,0.22)',  'rgba(162,28,175,0)'],
  violet:  ['#EDE9FE', 'rgba(167,139,250,0.72)', 'rgba(109,40,217,0.22)',  'rgba(109,40,217,0)'],
  cyan:    ['#CFFAFE', 'rgba(34,211,238,0.74)',  'rgba(8,145,178,0.22)',   'rgba(8,145,178,0)'],
  emerald: ['#D1FAE5', 'rgba(52,211,153,0.74)',  'rgba(5,150,105,0.22)',   'rgba(5,150,105,0)'],
};

const COLOR_HEX = {
  white: '#FFFFFF', gold: '#FDE047', amber: '#FB923C', crimson: '#FB7185',
  magenta: '#F472B6', violet: '#C084FC', cyan: '#38BDF8', emerald: '#34D399',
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
    g.addColorStop(0.00, c0); g.addColorStop(0.09, c0);
    g.addColorStop(0.24, c1); g.addColorStop(0.56, c2); g.addColorStop(1.00, c3);
    gctx.fillStyle = g; gctx.fillRect(0, 0, 48, 48);
    _glowSprites[key] = c;
  }
  return _glowSprites;
}

export function createFireworksBloomCore({ isFeed = false } = {}) {
  const audio = createOneTapAudio(
    ['needle_tick', 'launch_whoosh', 'dud_pfft', 'boom_mid', 'boom_epic', 'crackle_rain', 'miracle_chord'],
    './assets/'
  );
  const juice = createJuice();

  const bgImg = typeof Image !== 'undefined' ? new Image() : null;
  if (bgImg) bgImg.src = './assets/harbor_night_bg.jpg';
  const phoenixImg = typeof Image !== 'undefined' ? new Image() : null;
  if (phoenixImg) phoenixImg.src = './assets/phoenix_light.jpg';
  const dragonImg = typeof Image !== 'undefined' ? new Image() : null;
  if (dragonImg) dragonImg.src = './assets/dragon_light.jpg';

  // Full-Retina Offscreen Peak-Moment Snapshot (`📸 定格最美瞬间!!`)
  const peakCanvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  const peakCtx = peakCanvas ? peakCanvas.getContext('2d') : null;
  let peakCaptured = false;
  let peakCaptureTime = 0.85;
  let shutterFlash = 0;

  const BEST_KEY = 'fireworks_bloom_best_v2';
  let bestScore = 0;
  let playCount = 0;
  try {
    const saved = typeof localStorage !== 'undefined' ? parseFloat(localStorage.getItem(BEST_KEY) || '0') : 0;
    if (!Number.isNaN(saved) && saved > 0) bestScore = saved;
  } catch (_) {}

  let t = 0;
  let phase = 'aim'; // 'aim' | 'launch' | 'bloom'
  let phaseT = 0;
  let posterMode = false;

  const MAX_ANG = 1.10;
  let swingPhase = -0.8;
  const swingSpeed = 2.18;
  let needleNorm = 0;
  let prevNeedleSign = 0;
  let centerFlash = 0;
  const needleTrail = [];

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
  let showDuration = 4.2;

  const stars = Array.from({ length: 46 }, (_, i) => ({
    x: (Math.sin(i * 91.7 + 1.3) * 0.5 + 0.5),
    y: 0.04 + (Math.sin(i * 37.1 + 4.9) * 0.5 + 0.5) * 0.56,
    r: 0.7 + (i % 3) * 0.45, ph: i * 1.7, sp: 1.5 + (i % 4) * 0.65,
  }));

  const shells = [];
  const particles = [];
  const smokes = [];
  const ripples = [];
  const shockwaves = [];
  const meteors = [];
  const sculptures = [];
  const MAX_PARTICLES = 760;

  let feedCycleT = 0;
  let feedFired = false;

  function resetAim(preserveSky = false) {
    phase = 'aim';
    phaseT = 0;
    posterMode = false;
    peakCaptured = false;
    swingPhase = (Math.random() < 0.5 ? -1 : 1) * (0.75 + Math.random() * 0.65);
    needleNorm = Math.sin(swingPhase);
    prevNeedleSign = Math.sign(needleNorm);
    needleTrail.length = 0;
    gaugeAlpha = 1;
    isNewBest = false;
    if (!preserveSky) {
      shells.length = 0; particles.length = 0; smokes.length = 0;
      ripples.length = 0; shockwaves.length = 0; meteors.length = 0;
      sculptures.length = 0;
      auroraAlpha = 0; skyGlow.alpha = 0;
    }
  }

  function pushParticle(p) {
    if (particles.length >= MAX_PARTICLES) particles.shift();
    particles.push(p);
  }

  function addSkyGlow(hexColor, intensity) {
    const map = {
      white: [248, 250, 252], gold: [253, 224, 71], amber: [251, 146, 60],
      crimson: [251, 113, 133], magenta: [244, 114, 182], violet: [192, 132, 252],
      cyan: [56, 189, 248], emerald: [52, 211, 153],
    };
    const [r, g, b] = map[hexColor] || [253, 224, 71];
    skyGlow.r = r; skyGlow.g = g; skyGlow.b = b;
    skyGlow.alpha = Math.min(0.46, Math.max(skyGlow.alpha, intensity));
  }

  // Sculpted Pure-Light Sky Bursts (Zero Pasted PNGs, Zero White-Blob Overexposure!)
  function detonateShell(sh, w, h) {
    const cx = sh.x, cy = sh.y;
    const style = sh.style;
    const p1 = sh.c1 || 'gold', p2 = sh.c2 || 'white', p3 = sh.c3 || 'cyan';
    const scale = sh.scale || 1.0;

    if (style === 'dud') {
      if (!isFeed) audio.play('dud_pfft', 0.85, 0.96);
      for (let i = 0; i < 14; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 12 + Math.random() * 44;
        smokes.push({ x: cx + (Math.random() - 0.5) * 14, y: cy + (Math.random() - 0.5) * 10, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 24, r: 10 + Math.random() * 14, life: 1.0, decay: 0.55 });
      }
      for (let i = 0; i < 8; i++) {
        const a = -Math.PI * 0.9 + Math.random() * Math.PI * 0.8;
        pushParticle({ x: cx, y: cy, vx: Math.cos(a) * 65, vy: Math.sin(a) * 65, drag: 0.96, grav: 240, size: 7, color: 'amber', life: 0.72, maxLife: 0.72, trail: [], maxTrail: 4, strobe: false, willow: false });
      }
      ripples.push({ x: cx + (Math.random() - 0.5) * 28, y: h * 0.77, r: 4, maxR: 46, alpha: 0.85, delay: 0.36 });
      return;
    }

    if (!isFeed) audio.play(sh.epic ? 'boom_epic' : 'boom_mid', sh.epic ? 0.92 : 0.74, 0.94 + Math.random() * 0.16);
    juice.punch(sh.epic ? 7.5 : 3.2, 0, 1, 0);
    addSkyGlow(p1, sh.epic ? 0.40 : 0.24);

    if (sh.shockwave) {
      shockwaves.push({ x: cx, y: cy, r: 10, maxR: Math.max(w, h) * (sh.supernova ? 0.56 : 0.30), alpha: sh.supernova ? 0.72 : 0.50, color: COLOR_HEX[p2] || '#FFFFFF', lw: sh.supernova ? 4 : 2.5 });
    }

    if (style === 'peony' || style === 'double_peony') {
      const count = Math.round((style === 'double_peony' ? 60 : 46) * scale);
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.10;
        const spd = (95 + Math.random() * 82) * scale;
        pushParticle({ x: cx, y: cy, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, drag: 0.958, grav: 74, size: 8.5 + Math.random() * 4, color: i % 3 === 0 ? p2 : p1, life: 1.3 + Math.random() * 0.55, maxLife: 1.85, trail: [], maxTrail: 8, strobe: Math.random() < 0.25, willow: false });
      }
      if (style === 'double_peony') {
        for (let i = 0; i < Math.round(38 * scale); i++) {
          const a = (i / Math.round(38 * scale)) * Math.PI * 2;
          const spd = (54 + Math.random() * 28) * scale;
          pushParticle({ x: cx, y: cy, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, drag: 0.955, grav: 60, size: 8.2, color: p3, life: 1.25, maxLife: 1.55, trail: [], maxTrail: 6, strobe: true, willow: false });
        }
      }
    } else if (style === 'heart_bloom') {
      // TIER 3: CRISP LUMINOUS ROMANTIC HEART HALO (`星空巨型爱心`)!
      const n = 84;
      for (let i = 0; i < n; i++) {
        const u = (i / n) * Math.PI * 2;
        const hx = 16 * Math.pow(Math.sin(u), 3);
        const hy = -(13 * Math.cos(u) - 5 * Math.cos(2 * u) - 2 * Math.cos(3 * u) - Math.cos(4 * u));
        const spd = 9.4 * scale;
        pushParticle({
          x: cx, y: cy, vx: hx * spd, vy: hy * spd,
          drag: 0.954, grav: 28, size: 9.2, color: i % 4 === 0 ? 'white' : (i % 2 === 0 ? 'magenta' : 'crimson'),
          life: 2.0 + Math.random() * 0.45, maxLife: 2.45, trail: [], maxTrail: 9, strobe: i % 3 === 0, willow: false,
        });
      }
      for (let i = 0; i < 36; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 25 + Math.random() * 68;
        pushParticle({ x: cx, y: cy, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, drag: 0.955, grav: 44, size: 7.8, color: 'gold', life: 1.65, maxLife: 1.65, trail: [], maxTrail: 5, strobe: true, willow: false });
      }
    } else if (style === 'willow') {
      const count = Math.round(62 * scale);
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.08;
        const spd = (62 + Math.random() * 128) * scale;
        pushParticle({ x: cx, y: cy, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd * 0.92 - 18, drag: 0.968, grav: 108, size: 8.2 + Math.random() * 3.2, color: i % 5 === 0 ? 'white' : p1, life: 2.0 + Math.random() * 0.85, maxLife: 2.85, trail: [], maxTrail: 13, strobe: i % 4 === 0, willow: true });
      }
    } else if (style === 'saturn') {
      const tilt = sh.tilt ?? 0.35;
      const ringN = Math.round(48 * scale);
      for (let i = 0; i < ringN; i++) {
        const a = (i / ringN) * Math.PI * 2;
        const rx = Math.cos(a) * 145 * scale, ry = Math.sin(a) * 40 * scale;
        pushParticle({ x: cx, y: cy, vx: rx * Math.cos(tilt) - ry * Math.sin(tilt), vy: rx * Math.sin(tilt) + ry * Math.cos(tilt), drag: 0.956, grav: 30, size: 8.2, color: p2, life: 1.7 + Math.random() * 0.35, maxLife: 2.05, trail: [], maxTrail: 7, strobe: i % 2 === 0, willow: false });
      }
      for (let i = 0; i < 28; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = (24 + Math.random() * 62) * scale;
        pushParticle({ x: cx, y: cy, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, drag: 0.95, grav: 48, size: 8.5, color: p1, life: 1.45, maxLife: 1.45, trail: [], maxTrail: 5, strobe: false, willow: false });
      }
    } else if (style === 'phoenix_sculpture') {
      // TIER 5 (95~98): BREATHTAKING DEDICATED PURE-LIGHT CALLIGRAPHIC GOLDEN FIRE PHOENIX!
      sculptures.push({ type: 'phoenix', cx, cy, w, h, scale, age: 0, dur: 4.5, sparkAcc: 0 });
      // Delicate radial sunlit starburst veil behind the wings (wide radius so center stays crystal-clear!)
      for (let i = 0; i < 54; i++) {
        const a = (i / 54) * Math.PI * 2;
        const spd = (125 + Math.random() * 78) * scale;
        pushParticle({ x: cx, y: cy, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd * 0.78, drag: 0.954, grav: 42, size: 7.8, color: i % 3 === 0 ? 'amber' : (i % 2 === 0 ? 'gold' : 'crimson'), life: 1.85 + Math.random() * 0.45, maxLife: 2.3, trail: [], maxTrail: 8, strobe: i % 3 === 0, willow: false });
      }
    } else if (style === 'celestial_dragon') {
      // TIER 6 (99.00+): BREATHTAKING PURE-LIGHT CELESTIAL CHINESE DRAGON + STAR PEARL!
      sculptures.push({ type: 'dragon', cx, cy, w, h, scale, age: 0, dur: 5.0, sparkAcc: 0 });
      // Wide delicate cosmic halo sparks (never crowds center!)
      for (let i = 0; i < 64; i++) {
        const a = (i / 64) * Math.PI * 2;
        const spd = (135 + Math.random() * 90) * scale;
        pushParticle({ x: cx, y: cy, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd * 0.82, drag: 0.956, grav: 32, size: 7.6, color: i % 3 === 0 ? 'cyan' : (i % 2 === 0 ? 'gold' : 'emerald'), life: 2.0 + Math.random() * 0.55, maxLife: 2.55, trail: [], maxTrail: 9, strobe: i % 3 === 0, willow: false });
      }
      // Graceful diagonal shooting star shower across the starry night sky!
      const cols = ['white', 'gold', 'cyan', 'magenta', 'emerald'];
      for (let m = 0; m < 12; m++) {
        meteors.push({
          x: w * (0.06 + Math.random() * 0.88), y: h * (0.03 + Math.random() * 0.24),
          vx: (Math.random() < 0.5 ? -1 : 1) * (80 + Math.random() * 105),
          vy: 135 + Math.random() * 120, life: 1.0 + Math.random() * 0.7,
          delay: 0.14 + Math.random() * 1.1, color: cols[m % cols.length],
        });
      }
    } else if (style === 'lotus') {
      const petals = 12, n = Math.round(92 * scale);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const mod = 0.56 + 0.44 * Math.abs(Math.sin(a * (petals * 0.5)));
        const spd = 175 * scale * mod;
        pushParticle({ x: cx, y: cy, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, drag: 0.962, grav: 52, size: 8.2 + mod * 2.5, color: mod > 0.88 ? 'white' : (i % 3 === 0 ? p2 : p1), life: 2.0 + Math.random() * 0.5, maxLife: 2.5, trail: [], maxTrail: 9, strobe: i % 3 === 0, willow: mod > 0.90 });
      }
    }
  }

  function scheduleFireworkShow(score, w, h) {
    shells.length = 0;
    sculptures.length = 0;
    const cx = w * 0.5, mortarY = h * 0.86;
    const tier = getTier(score);
    const tierFrac = clamp((score - tier.min) / Math.max(1, (TIERS[tier.id + 1]?.min ?? 100) - tier.min), 0, 1);

    const addShell = (delay, tx, ty, style, c1, c2, c3, scale = 1, extra = {}) => {
      shells.push({
        delay, launched: false, x: cx + (Math.random() - 0.5) * 14, y: mortarY - 22,
        sx: cx, sy: mortarY - 22, tx, ty, t: 0,
        flightDur: extra.flightDur ?? (0.50 + Math.random() * 0.14),
        style, c1, c2, c3, scale, epic: !!extra.epic, shockwave: !!extra.shockwave,
        supernova: !!extra.supernova, tilt: extra.tilt, trail: [],
      });
    };

    if (tier.id === 0) {
      showDuration = 2.2; peakCaptureTime = 0.42;
      addShell(0, cx + lockedNorm * 65, h * 0.69, 'dud', 'amber', 'amber', 'amber', 0.7, { flightDur: 0.36 });
    } else if (tier.id === 1) {
      showDuration = 2.7; peakCaptureTime = 0.55;
      addShell(0, cx + lockedNorm * 45, h * 0.35, 'peony', 'crimson', 'gold', 'amber', 0.74 + tierFrac * 0.20);
    } else if (tier.id === 2) {
      showDuration = 3.1; peakCaptureTime = 0.60;
      addShell(0, cx, h * 0.30, 'double_peony', 'cyan', 'white', 'magenta', 0.90 + tierFrac * 0.18, { shockwave: true });
    } else if (tier.id === 3) {
      showDuration = 3.8; peakCaptureTime = 0.76;
      const sc = 0.94 + tierFrac * 0.16;
      addShell(0.00, cx,          h * 0.29, 'heart_bloom', 'magenta', 'white', 'gold', sc * 1.04, { epic: true, shockwave: true });
      addShell(0.24, cx - w*0.28, h * 0.38, 'willow',      'gold',    'white', 'amber', sc * 0.74);
      addShell(0.32, cx + w*0.28, h * 0.38, 'willow',      'gold',    'white', 'amber', sc * 0.74);
    } else if (tier.id === 4) {
      showDuration = 4.4; peakCaptureTime = 0.88;
      const sc = 1.0 + tierFrac * 0.14;
      addShell(0.00, cx,          h * 0.27, 'lotus',  'violet',  'cyan',  'gold', sc, { epic: true, shockwave: true });
      addShell(0.22, cx - w*0.27, h * 0.36, 'saturn', 'cyan',    'white', 'violet', sc * 0.82, { tilt: -0.35 });
      addShell(0.32, cx + w*0.27, h * 0.36, 'saturn', 'magenta', 'gold',  'white',  sc * 0.82, { tilt: 0.35 });
      addShell(0.62, cx - w*0.20, h * 0.20, 'willow', 'gold',    'white', 'amber',  sc * 0.76);
      addShell(0.72, cx + w*0.20, h * 0.20, 'willow', 'emerald', 'white', 'cyan',   sc * 0.76);
    } else if (tier.id === 5) {
      // TIER 5 (95~98): Pure-Light Soaring Golden Fire Phoenix framed cleanly by golden weeping willows!
      showDuration = 5.0; peakCaptureTime = 0.88;
      const sc = 1.02 + tierFrac * 0.10;
      addShell(0.00, cx,          h * 0.30, 'phoenix_sculpture', 'gold', 'amber', 'crimson', sc, { epic: true, shockwave: true });
      addShell(0.26, cx - w*0.33, h * 0.42, 'willow',            'gold', 'white', 'amber',   sc * 0.72);
      addShell(0.34, cx + w*0.33, h * 0.42, 'willow',            'gold', 'white', 'amber',   sc * 0.72);
      addShell(0.95, cx - w*0.28, h * 0.16, 'peony',             'crimson', 'gold', 'amber', sc * 0.65);
      addShell(1.05, cx + w*0.28, h * 0.16, 'peony',             'amber', 'gold', 'white',   sc * 0.65);
    } else {
      // TIER 6 (99~100): Pure-Light Celestial Dragon + Dragon Pearl framed cleanly by distant starlight willows & meteors!
      showDuration = 5.6; peakCaptureTime = 0.94;
      const sc = 1.04 + tierFrac * 0.08;
      addShell(0.00, cx,          h * 0.32, 'celestial_dragon', 'cyan',    'gold',  'white',   sc, { epic: true, shockwave: true, supernova: true, flightDur: 0.54 });
      addShell(0.30, cx - w*0.34, h * 0.42, 'willow',           'gold',    'white', 'amber',   sc * 0.76);
      addShell(0.38, cx + w*0.34, h * 0.44, 'willow',           'cyan',    'white', 'emerald', sc * 0.76);
      addShell(1.05, cx - w*0.26, h * 0.15, 'peony',            'violet',  'cyan',  'white',   sc * 0.68);
      addShell(1.18, cx + w*0.24, h * 0.47, 'peony',            'magenta', 'gold',  'white',   sc * 0.68);
    }
  }

  function fireShot(layout, overrideScore = null) {
    const w = layout ? layout.w : 390, h = layout ? layout.h : 844;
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
    phase = 'launch'; phaseT = 0; posterMode = false; peakCaptured = false;
    mortarRecoil = 1.0; playCount++;

    isNewBest = false;
    if (!isFeed && curScore > bestScore) {
      bestScore = curScore;
      isNewBest = playCount > 1 || curScore >= 75;
      try { if (typeof localStorage !== 'undefined') localStorage.setItem(BEST_KEY, String(bestScore)); } catch (_) {}
    }

    if (!isFeed) {
      audio.play('needle_tick', 0.85, 0.95 + (curScore / 100) * 0.35);
      if (curTier.id > 0) audio.play('launch_whoosh', 0.82, 0.94 + (curScore / 100) * 0.16);
      if (curTier.id >= 5) {
        hitStop = curTier.id === 6 ? 0.09 : 0.055;
        screenFlash = curTier.id === 6 ? 0.55 : 0.32;
        setTimeout(() => { if (phase !== 'aim') audio.play('miracle_chord', curTier.id === 6 ? 0.95 : 0.78, curTier.id === 6 ? 1.04 : 0.98); }, 520);
        setTimeout(() => { if (phase !== 'aim') audio.play('crackle_rain', 0.76, 1.0); }, 950);
      } else if (curTier.id >= 3) {
        setTimeout(() => { if (phase !== 'aim') audio.play('crackle_rain', 0.58, 1.02); }, 880);
      }
    }
    juice.punch(curTier.id >= 5 ? 7 : 3.5, 0, 1, 0);
    scheduleFireworkShow(curScore, w, h);
  }

  function triggerTap(pt, layout) {
    audio.unlock();
    if (posterMode) { posterMode = false; audio.play('needle_tick', 0.6, 1.1); return true; }
    if (phase === 'aim') { fireShot(layout); return true; }
    if (phase === 'bloom' && phaseT >= 0.85) {
      if (pt && layout && layout.posterBtn) {
        const b = layout.posterBtn;
        if (pt.x >= b.x && pt.x <= b.x + b.w && pt.y >= b.y && pt.y <= b.y + b.h) {
          posterMode = true; audio.play('needle_tick', 0.72, 1.25); return true;
        }
      }
      if (pt && layout && layout.retryBtn) {
        const b = layout.retryBtn;
        if (pt.x >= b.x && pt.x <= b.x + b.w && pt.y >= b.y && pt.y <= b.y + b.h) {
          audio.play('needle_tick', 0.65, 1.12); resetAim(true); return true;
        }
      }
      if (phaseT >= 1.65) { audio.play('needle_tick', 0.65, 1.12); resetAim(true); return true; }
    }
    return false;
  }

  function update(dt, layout) {
    const step = Math.min(dt, 0.05);
    t += step; juice.update(step);
    if (hitStop > 0) { hitStop -= step; return; }
    if (screenFlash > 0) screenFlash = Math.max(0, screenFlash - step * 2.6);
    if (shutterFlash > 0) shutterFlash = Math.max(0, shutterFlash - step * 4.5);
    if (centerFlash > 0) centerFlash = Math.max(0, centerFlash - step * 4.2);
    if (mortarRecoil > 0) mortarRecoil = Math.max(0, mortarRecoil - step * 5.2);
    if (skyGlow.alpha > 0) skyGlow.alpha = Math.max(0, skyGlow.alpha - step * 0.42);

    const w = layout ? layout.w : 390, h = layout ? layout.h : 844;

    if (isFeed) {
      feedCycleT += step;
      if (phase === 'aim') {
        swingPhase += step * 2.05; needleNorm = Math.sin(swingPhase);
        needleTrail.push(needleNorm); if (needleTrail.length > 9) needleTrail.shift();
        if (!feedFired && feedCycleT > 1.0 && Math.abs(needleNorm) < 0.06) {
          feedFired = true; fireShot(layout, 99.62);
        }
      } else if (phase === 'bloom' && phaseT > 4.2) {
        feedCycleT = 0; feedFired = false; resetAim(true);
      }
    } else if (phase === 'aim') {
      phaseT += step; swingPhase += step * swingSpeed; needleNorm = Math.sin(swingPhase);
      const curSign = Math.sign(needleNorm);
      if (curSign !== 0 && prevNeedleSign !== 0 && curSign !== prevNeedleSign) centerFlash = 1.0;
      if (curSign !== 0) prevNeedleSign = curSign;
      needleTrail.push(needleNorm); if (needleTrail.length > 9) needleTrail.shift();
      gaugeAlpha = Math.min(1, gaugeAlpha + step * 4.5);
    }

    if (phase === 'launch' || phase === 'bloom') {
      phaseT += step; gaugeAlpha = Math.max(0, gaugeAlpha - step * 3.8);
      const targetAurora = curTier.id >= 6 ? 0.72 : (curTier.id === 5 ? 0.52 : (curTier.id === 4 ? 0.38 : 0));
      if (phase === 'bloom' && phaseT < showDuration - 0.6) auroraAlpha += (targetAurora - auroraAlpha) * Math.min(1, step * 2.4);
      else auroraAlpha = Math.max(0, auroraAlpha - step * 0.45);
      auroraHueShift += step * 0.45;
    }

    for (let i = shells.length - 1; i >= 0; i--) {
      const sh = shells[i];
      if (sh.delay > 0) { sh.delay -= step; continue; }
      if (!sh.launched) { sh.launched = true; mortarRecoil = Math.max(mortarRecoil, 0.55); }
      sh.t += step;
      const u = clamp(sh.t / sh.flightDur, 0, 1);
      const easeU = 1 - Math.pow(1 - u, 2.15);
      const prevX = sh.x;
      sh.x = lerp(sh.sx, sh.tx, u) + Math.sin(u * Math.PI) * (sh.tx - sh.sx) * 0.06;
      sh.y = lerp(sh.sy, sh.ty, easeU);
      sh.trail.push({ x: sh.x, y: sh.y }); if (sh.trail.length > 5) sh.trail.shift();
      if (Math.random() < 0.7) {
        pushParticle({ x: sh.x + (Math.random() - 0.5) * 3, y: sh.y, vx: (sh.x - prevX) * -3 + (Math.random() - 0.5) * 24, vy: 28 + Math.random() * 44, drag: 0.94, grav: 90, size: 6, color: 'gold', life: 0.30, maxLife: 0.30, trail: [], maxTrail: 0, strobe: false, willow: false });
      }
      if (u >= 1) {
        if (phase === 'launch') { phase = 'bloom'; phaseT = 0; }
        detonateShell(sh, w, h); shells.splice(i, 1);
      }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= step; if (p.life <= 0) { particles.splice(i, 1); continue; }
      if (p.maxTrail > 0) { p.trail.push({ x: p.x, y: p.y }); if (p.trail.length > p.maxTrail) p.trail.shift(); }
      const d = Math.pow(p.drag, step * 60);
      p.vx *= d; p.vy = p.vy * d + p.grav * step; p.x += p.vx * step; p.y += p.vy * step;
    }
    for (let i = smokes.length - 1; i >= 0; i--) {
      const s = smokes[i]; s.life -= step * s.decay;
      if (s.life <= 0) { smokes.splice(i, 1); continue; }
      s.x += s.vx * step; s.y += s.vy * step; s.r += step * 16;
    }
    for (let i = ripples.length - 1; i >= 0; i--) {
      const rp = ripples[i]; if (rp.delay > 0) { rp.delay -= step; continue; }
      rp.r += step * 68; rp.alpha = Math.max(0, 1 - rp.r / rp.maxR);
      if (rp.r >= rp.maxR) ripples.splice(i, 1);
    }
    for (let i = shockwaves.length - 1; i >= 0; i--) {
      const sw = shockwaves[i]; sw.r += (sw.maxR - sw.r) * Math.min(1, step * 7.2) + step * 90;
      sw.alpha = Math.max(0, 1 - sw.r / sw.maxR); if (sw.r >= sw.maxR) shockwaves.splice(i, 1);
    }
    for (let i = meteors.length - 1; i >= 0; i--) {
      const m = meteors[i]; if (m.delay > 0) { m.delay -= step; continue; }
      m.life -= step; if (m.life <= 0) { meteors.splice(i, 1); continue; }
      m.x += m.vx * step; m.y += m.vy * step;
      if (Math.random() < 0.72) {
        pushParticle({ x: m.x, y: m.y, vx: -m.vx * 0.12 + (Math.random() - 0.5) * 18, vy: -m.vy * 0.12, drag: 0.94, grav: 24, size: 7, color: m.color, life: 0.42, maxLife: 0.42, trail: [], maxTrail: 0, strobe: true, willow: false });
      }
    }

    // Advance pure-light sky sculptures and gently shed live golden/cyan stardust sparks!
    for (let i = sculptures.length - 1; i >= 0; i--) {
      const sc = sculptures[i];
      sc.age += step;
      if (sc.age >= sc.dur) { sculptures.splice(i, 1); continue; }
      sc.sparkAcc += step;
      if (sc.sparkAcc >= 0.05 && sc.age < sc.dur - 0.9) {
        sc.sparkAcc = 0;
        const span = Math.min(sc.w * 0.44, sc.h * 0.24) * sc.scale;
        const a = Math.random() * Math.PI * 2;
        const r = (0.28 + Math.random() * 0.72) * span;
        const px = sc.cx + Math.cos(a) * r;
        const py = sc.cy + Math.sin(a) * r * 0.85;
        const col = sc.type === 'phoenix'
          ? (Math.random() < 0.35 ? 'amber' : 'gold')
          : (Math.random() < 0.55 ? 'cyan' : 'gold');
        pushParticle({
          x: px, y: py,
          vx: Math.cos(a) * 14 + (Math.random() - 0.5) * 16,
          vy: 18 + Math.random() * 34,
          drag: 0.96, grav: 40, size: 6.2, color: col,
          life: 0.95, maxLife: 0.95, trail: [], maxTrail: 4, strobe: true, willow: false,
        });
      }
    }
  }

  // CINEMA-GRADE SCREEN-BLENDED VOLUMETRIC FIREWORK LIGHT SCULPTURES (`涅槃金凰` & `苍穹盘龙`)
  // Pure pitch-black `#000000` background dissolves 100% seamlessly into the Makoto Shinkai twilight sky!
  function drawSkySculptures(ctx, sprites, alphaMul = 1.0) {
    for (const sc of sculptures) {
      const img = sc.type === 'phoenix' ? phoenixImg : dragonImg;
      if (!img || !img.complete || img.naturalWidth <= 0) continue;

      const uIn = clamp(sc.age / 0.58, 0, 1);
      const intro = 1 - Math.pow(1 - uIn, 3);
      const fadeOut = clamp((sc.dur - sc.age) / 1.25, 0, 1);
      const alpha = intro * fadeOut * alphaMul;
      if (alpha <= 0.01) continue;

      // Living firework bloom scale + gentle ethereal hover & breathing shimmer
      const overshoot = 1 + Math.sin(uIn * Math.PI) * 0.04;
      const baseSize = sc.type === 'phoenix'
        ? Math.min(sc.w * 1.02, sc.h * 0.54)
        : Math.min(sc.w * 0.98, sc.h * 0.56);
      const sz = baseSize * sc.scale * (0.42 + intro * 0.58) * overshoot;
      const hoverY = Math.sin(sc.age * 2.2) * 4.5;
      const tilt = Math.sin(sc.age * 1.6) * (sc.type === 'phoenix' ? 0.022 : 0.018);
      const shimmer = 0.92 + Math.sin(sc.age * 7.0) * 0.08;
      const drawY = sc.cy + sc.h * 0.035 + hoverY;

      ctx.save();
      ctx.translate(sc.cx, drawY);
      ctx.rotate(tilt);

      // 1. Primary `screen` composite: 100% transparent black void + rich luminous golden/cyan spark art!
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = clamp(alpha * shimmer, 0, 1);
      ctx.drawImage(img, -sz * 0.5, -sz * 0.5, sz, sz);

      // 2. Subtle additive `lighter` bloom pass so incandescent embers genuinely glow against night clouds!
      if (alphaMul > 0.5) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = clamp(alpha * 0.34 * shimmer, 0, 0.42);
        ctx.drawImage(img, -sz * 0.51, -sz * 0.51, sz * 1.02, sz * 1.02);
      }
      ctx.restore();
    }
  }

  function drawAurora(ctx, w, h, horizonY) {
    if (auroraAlpha <= 0.01) return;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const clouds = curTier.id >= 6
      ? [{ rx: 0.24, ry: 0.22, r: 0.56, rgb: [52, 211, 153], ph: 0 }, { rx: 0.52, ry: 0.30, r: 0.62, rgb: [192, 132, 252], ph: 1.9 }, { rx: 0.78, ry: 0.24, r: 0.54, rgb: [56, 189, 248], ph: 3.4 }, { rx: 0.50, ry: 0.42, r: 0.58, rgb: [253, 224, 71], ph: 4.8 }]
      : [{ rx: 0.30, ry: 0.26, r: 0.54, rgb: [52, 211, 153], ph: 0 }, { rx: 0.70, ry: 0.28, r: 0.54, rgb: [192, 132, 252], ph: 2.3 }];
    for (const c of clouds) {
      const cx = w * (c.rx + Math.sin(auroraHueShift + c.ph) * 0.08);
      const cy = horizonY * (c.ry + Math.cos(auroraHueShift * 0.8 + c.ph) * 0.05);
      const rad = w * c.r, a = auroraAlpha * 0.24;
      ctx.save(); ctx.translate(cx, cy); ctx.scale(1.45, 0.72);
      const g = ctx.createRadialGradient(0, 0, rad * 0.05, 0, 0, rad);
      g.addColorStop(0.00, `rgba(${c.rgb[0]},${c.rgb[1]},${c.rgb[2]},${a.toFixed(3)})`);
      g.addColorStop(0.45, `rgba(${c.rgb[0]},${c.rgb[1]},${c.rgb[2]},${(a * 0.42).toFixed(3)})`);
      g.addColorStop(1.00, `rgba(${c.rgb[0]},${c.rgb[1]},${c.rgb[2]},0)`);
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, rad, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawWaterReflections(ctx, w, h, horizonY, pierTopY, sprites) {
    if (particles.length === 0 && sculptures.length === 0 && skyGlow.alpha <= 0.01 && auroraAlpha <= 0.01) return;
    ctx.save();
    ctx.beginPath(); ctx.rect(0, horizonY, w, Math.max(20, pierTopY - horizonY)); ctx.clip();
    ctx.globalCompositeOperation = 'lighter';
    const waterWashA = Math.max(skyGlow.alpha * 0.46, auroraAlpha * 0.28);
    if (waterWashA > 0.01) {
      const wg = ctx.createLinearGradient(0, horizonY, 0, pierTopY);
      wg.addColorStop(0.00, 'rgba(0,0,0,0)');
      wg.addColorStop(0.20, `rgba(${skyGlow.r},${skyGlow.g},${skyGlow.b},${(waterWashA * 0.75).toFixed(3)})`);
      wg.addColorStop(1.00, `rgba(${skyGlow.r},${skyGlow.g},${skyGlow.b},0)`);
      ctx.fillStyle = wg; ctx.fillRect(0, horizonY, w, pierTopY - horizonY);
    }
    // Shimmering mirrored reflection of the pure-light Phoenix / Celestial Dragon on the bay waters!
    if (sculptures.length > 0) {
      ctx.save();
      ctx.translate(Math.sin(t * 4.5) * 4, horizonY);
      ctx.scale(1, -0.24);
      ctx.translate(0, -horizonY);
      drawSkySculptures(ctx, sprites, 0.34);
      ctx.restore();
    }
    const stride = particles.length > 320 ? 3 : 2;
    for (let i = 0; i < particles.length; i += stride) {
      const p = particles[i]; if (p.y >= horizonY) continue;
      const ry = horizonY + (horizonY - p.y) * 0.25; if (ry > pierTopY + 6) continue;
      const edgeFade = clamp((ry - horizonY) / 20, 0, 1);
      const a = clamp(p.life / p.maxLife, 0, 1) * 0.34 * edgeFade;
      const rippleDx = Math.sin(t * 7.5 + ry * 0.22 + i) * (5 + (ry - horizonY) * 0.06);
      const sp = sprites && sprites[p.color];
      if (sp) {
        ctx.globalAlpha = a;
        const rw = p.size * 2.2, rh = Math.max(3, p.size * 0.42);
        ctx.drawImage(sp, p.x + rippleDx - rw * 0.5, ry - rh * 0.5, rw, rh);
      }
    }
    ctx.restore();
  }

  function drawMortarCannon(ctx, cx, mortarY) {
    const rec = mortarRecoil * 10;
    const prox = phase === 'aim' ? clamp(1 - Math.abs(needleNorm) * 4.5, 0, 1) : 0;
    ctx.save(); ctx.translate(cx, mortarY + rec);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
    ctx.beginPath(); ctx.ellipse(0, 10, 28, 8, 0, 0, Math.PI * 2); ctx.fill();
    const tg = ctx.createLinearGradient(-15, -42, 15, 6);
    tg.addColorStop(0, '#475569'); tg.addColorStop(0.28, '#94A3B8'); tg.addColorStop(0.55, '#1E293B'); tg.addColorStop(1, '#0F172A');
    ctx.fillStyle = tg;
    ctx.beginPath(); ctx.moveTo(-13, -44); ctx.lineTo(13, -44); ctx.lineTo(18, 6); ctx.lineTo(-18, 6); ctx.closePath(); ctx.fill();
    const bg = ctx.createLinearGradient(-18, 0, 18, 0);
    bg.addColorStop(0, '#92400E'); bg.addColorStop(0.45, '#FDE047'); bg.addColorStop(1, '#78350F');
    ctx.fillStyle = bg;
    roundRectPath(ctx, -15, -45, 30, 7, 3); ctx.fill();
    roundRectPath(ctx, -16.5, -24, 33, 6, 2); ctx.fill();
    roundRectPath(ctx, -20, 1, 40, 8, 4); ctx.fill();
    const coreG = ctx.createRadialGradient(0, -10, 1, 0, -10, 9 + prox * 6);
    coreG.addColorStop(0, '#FFFFFF'); coreG.addColorStop(0.45, prox > 0.3 ? '#FDE047' : '#38BDF8'); coreG.addColorStop(1, 'rgba(253,224,71,0)');
    ctx.fillStyle = coreG; ctx.beginPath(); ctx.arc(0, -10, 9 + prox * 6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawPendulumGauge(ctx, w, h, safe) {
    if (gaugeAlpha <= 0.01) return;
    const cx = w * 0.5, pivotY = safe.bottom - 14, arcR = Math.min(134, w * 0.36);
    ctx.save(); ctx.globalAlpha = gaugeAlpha;
    ctx.fillStyle = 'rgba(7, 11, 24, 0.56)';
    ctx.beginPath();
    ctx.arc(cx, pivotY, arcR + 18, -Math.PI * 0.5 - MAX_ANG - 0.08, -Math.PI * 0.5 + MAX_ANG + 0.08);
    ctx.arc(cx, pivotY, arcR - 22, -Math.PI * 0.5 + MAX_ANG + 0.08, -Math.PI * 0.5 - MAX_ANG - 0.08, true);
    ctx.closePath(); ctx.fill();

    const segs = 44;
    for (let i = 0; i < segs; i++) {
      const f0 = (i / segs) * 2 - 1, f1 = ((i + 1) / segs) * 2 - 1;
      const midErr = Math.abs((f0 + f1) * 0.5);
      const a0 = -Math.PI * 0.5 + f0 * MAX_ANG, a1 = -Math.PI * 0.5 + f1 * MAX_ANG;
      let col = '#475569', lw = 11;
      if (midErr < 0.045) { col = '#FFFFFF'; lw = 17; }
      else if (midErr < 0.11) { col = '#FDE047'; lw = 15.5; }
      else if (midErr < 0.22) { col = '#38BDF8'; lw = 13.5; }
      else if (midErr < 0.38) { col = '#F472B6'; lw = 12; }
      else if (midErr < 0.60) { col = '#FB923C'; lw = 11; }
      ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineCap = 'butt';
      ctx.beginPath(); ctx.arc(cx, pivotY, arcR, a0, a1 + 0.008); ctx.stroke();
    }

    const pulse = 1 + Math.sin(t * 7.5) * 0.14 + centerFlash * 0.45;
    ctx.save(); ctx.translate(cx, pivotY - arcR - 19); ctx.scale(pulse, pulse);
    const dg = ctx.createRadialGradient(0, 0, 1, 0, 0, 16);
    dg.addColorStop(0, '#FFFFFF'); dg.addColorStop(0.4, 'rgba(254,240,138,0.85)'); dg.addColorStop(1, 'rgba(254,240,138,0)');
    ctx.fillStyle = dg; ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#FEF08A'; ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(0, 10); ctx.lineTo(-7, -3); ctx.lineTo(0, -10); ctx.lineTo(7, -3); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();

    for (let i = 0; i < needleTrail.length - 1; i++) {
      const f = (i + 1) / needleTrail.length, ta = -Math.PI * 0.5 + needleTrail[i] * MAX_ANG;
      ctx.strokeStyle = `rgba(254, 240, 138, ${(f * 0.34).toFixed(3)})`; ctx.lineWidth = 2 + f * 3;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ta) * (arcR - 20), pivotY + Math.sin(ta) * (arcR - 20));
      ctx.lineTo(cx + Math.cos(ta) * (arcR + 12), pivotY + Math.sin(ta) * (arcR + 12)); ctx.stroke();
    }

    const nAng = -Math.PI * 0.5 + needleNorm * MAX_ANG, nearCenter = Math.abs(needleNorm) < 0.08;
    ctx.save();
    ctx.strokeStyle = nearCenter ? '#FEF08A' : 'rgba(255, 255, 255, 0.96)';
    ctx.shadowColor = nearCenter ? '#FACC15' : '#FFFFFF'; ctx.shadowBlur = nearCenter ? 22 : 12;
    ctx.lineWidth = nearCenter ? 5.2 : 4.0; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(nAng) * (arcR - 30), pivotY + Math.sin(nAng) * (arcR - 30));
    ctx.lineTo(cx + Math.cos(nAng) * (arcR + 14), pivotY + Math.sin(nAng) * (arcR + 14)); ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.arc(cx + Math.cos(nAng) * arcR, pivotY + Math.sin(nAng) * arcR, nearCenter ? 7.2 : 5.4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    if (!isFeed) {
      const cueA = 0.65 + Math.sin(t * 4.5) * 0.28;
      ctx.save(); ctx.globalAlpha = gaugeAlpha * cueA;
      fillFittedText(ctx, '指中点亮 · 95+解锁金凰盘龙神迹', cx, pivotY - 4, w - 44, 12.5, {
        weight: 800, color: '#FEF3C7', strokeColor: 'rgba(7,11,24,0.85)', strokeWidth: 3,
      });
      ctx.restore();
    }
    ctx.restore();
  }

  function drawPureScene(ctx, w, h, safe, sprites) {
    const cx = w * 0.5, horizonY = h * 0.715, pierTopY = h * 0.855, mortarY = safe.bottom - 52;
    ctx.save(); juice.applyShake(ctx, w, h);

    ctx.fillStyle = '#060B1E'; ctx.fillRect(0, 0, w, h);
    if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
      const s = Math.max(w / bgImg.naturalWidth, h / bgImg.naturalHeight);
      const dw = bgImg.naturalWidth * s, dh = bgImg.naturalHeight * s;
      ctx.drawImage(bgImg, (w - dw) * 0.5, (h - dh) * 0.5, dw, dh);
    }

    for (const st of stars) {
      const a = 0.25 + (Math.sin(t * st.sp + st.ph) * 0.5 + 0.5) * 0.68;
      ctx.fillStyle = `rgba(255, 255, 255, ${a.toFixed(3)})`;
      ctx.beginPath(); ctx.arc(st.x * w, st.y * h, st.r, 0, Math.PI * 2); ctx.fill();
    }

    if (skyGlow.alpha > 0.01) {
      const sg = ctx.createRadialGradient(cx, h * 0.28, 12, cx, h * 0.34, Math.max(w, h) * 0.68);
      sg.addColorStop(0, `rgba(${skyGlow.r},${skyGlow.g},${skyGlow.b},${(skyGlow.alpha * 0.60).toFixed(3)})`);
      sg.addColorStop(0.55, `rgba(${skyGlow.r},${skyGlow.g},${skyGlow.b},${(skyGlow.alpha * 0.20).toFixed(3)})`);
      sg.addColorStop(1, `rgba(${skyGlow.r},${skyGlow.g},${skyGlow.b},0)`);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = sg; ctx.fillRect(0, 0, w, horizonY + 24); ctx.restore();
    }

    drawAurora(ctx, w, h, horizonY);
    drawWaterReflections(ctx, w, h, horizonY, pierTopY, sprites);

    for (const rp of ripples) {
      if (rp.delay > 0) continue;
      ctx.strokeStyle = `rgba(226, 232, 240, ${(rp.alpha * 0.75).toFixed(3)})`; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(rp.x, rp.y, rp.r, rp.r * 0.28, 0, 0, Math.PI * 2); ctx.stroke();
    }
    for (const s of smokes) {
      ctx.fillStyle = `rgba(148, 163, 184, ${(clamp(s.life, 0, 1) * 0.55).toFixed(3)})`;
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
    }

    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const sw of shockwaves) {
      ctx.strokeStyle = sw.color; ctx.globalAlpha = sw.alpha * 0.72; ctx.lineWidth = sw.lw * sw.alpha + 1;
      ctx.beginPath(); ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2); ctx.stroke();
    }
    for (const sh of shells) {
      if (!sh.launched) continue;
      if (sh.trail.length > 1) {
        ctx.lineCap = 'round';
        for (let k = 1; k < sh.trail.length; k++) {
          const tf = k / (sh.trail.length - 1);
          ctx.strokeStyle = '#FEF08A'; ctx.globalAlpha = tf * 0.52; ctx.lineWidth = 0.8 + tf * 1.6;
          ctx.beginPath(); ctx.moveTo(sh.trail[k - 1].x, sh.trail[k - 1].y); ctx.lineTo(sh.trail[k].x, sh.trail[k].y); ctx.stroke();
        }
      }
      if (sprites && sprites.gold) { ctx.globalAlpha = 0.92; ctx.drawImage(sprites.gold, sh.x - 10, sh.y - 10, 20, 20); }
    }
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i], frac = clamp(p.life / p.maxLife, 0, 1);
      if (p.strobe && frac < 0.58 && Math.sin(t * 46 + i * 7.3) < -0.15) continue;
      if (p.trail.length > 1) {
        ctx.strokeStyle = COLOR_HEX[p.color] || '#FFFFFF'; ctx.lineCap = 'round';
        ctx.globalAlpha = frac * (p.willow ? 0.56 : 0.36); ctx.lineWidth = p.willow ? 1.65 : 1.15;
        ctx.beginPath(); ctx.moveTo(p.trail[0].x, p.trail[0].y);
        for (let k = 1; k < p.trail.length; k++) ctx.lineTo(p.trail[k].x, p.trail[k].y);
        ctx.stroke();
      }
      const sp = sprites && sprites[p.color], sz = p.size * (0.28 + frac * 0.42);
      if (sp) { ctx.globalAlpha = clamp(frac * 0.95, 0, 0.82); ctx.drawImage(sp, p.x - sz, p.y - sz, sz * 2, sz * 2); }
    }
    for (const m of meteors) {
      if (m.delay > 0) continue;
      const sp = sprites && sprites[m.color];
      ctx.strokeStyle = COLOR_HEX[m.color] || '#FFFFFF'; ctx.globalAlpha = clamp(m.life, 0, 1) * 0.78; ctx.lineWidth = 2.0;
      ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.lineTo(m.x - m.vx * 0.14, m.y - m.vy * 0.14); ctx.stroke();
      if (sp) { ctx.globalAlpha = clamp(m.life, 0, 1); ctx.drawImage(sp, m.x - 10, m.y - 10, 20, 20); }
    }
    ctx.restore();

    // HERO PURE-LIGHT SKY SCULPTURES (Soaring Golden Fire Phoenix / Coiling Celestial Dragon + Star Pearl!)
    drawSkySculptures(ctx, sprites, 1.0);

    if (phase !== 'bloom') drawMortarCannon(ctx, cx, mortarY);
    juice.draw(ctx);
    ctx.restore();

    if (screenFlash > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${screenFlash.toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }
  }

  function draw(ctx, w, h, safe, opts = {}) {
    const cx = w * 0.5;
    const sprites = getGlowSprites();

    // POSTER MODE: DISPLAYS THE EXACT FROZEN PEAK LIGHT-SCULPTURE FRAME FOREVER!!
    if (posterMode && peakCaptured && peakCanvas && peakCanvas.width > 0) {
      ctx.drawImage(peakCanvas, 0, 0, w, h);
      ctx.save();
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.42)'; ctx.lineWidth = 2;
      roundRectPath(ctx, 10, 10, w - 20, h - 20, 18); ctx.stroke();
      ctx.restore();

      const cardW = Math.min(320, w - 34), cardH = 94;
      const cardX = cx - cardW * 0.5, cardY = safe.bottom - cardH - 12;
      roundRectPath(ctx, cardX, cardY, cardW, cardH, 20);
      ctx.fillStyle = 'rgba(7, 11, 24, 0.80)'; ctx.fill();
      ctx.strokeStyle = curTier.color; ctx.lineWidth = 1.8; ctx.stroke();

      const numW = fillFittedText(ctx, `${curScore.toFixed(2)}`, cardX + 78, cardY + 38, 134, 36, {
        weight: 900, color: curTier.color, strokeColor: 'rgba(0,0,0,0.65)', strokeWidth: 4,
      });
      fillFittedText(ctx, '分', cardX + 78 + numW * 0.5 + 12, cardY + 46, 22, 14, { weight: 800, color: '#E2E8F0' });
      fillFittedText(ctx, `超越 ${getBeatPct(curScore)} 玩家`, cardX + 86, cardY + 72, 152, 12, { weight: 800, color: '#CBD5E1' });
      fillFittedText(ctx, `${curTier.icon} ${curTier.name}`, cardX + cardW - 84, cardY + 32, 146, 17, { weight: 900, color: '#FFFFFF' });
      fillFittedText(ctx, `星穹花火 · ${curTier.tag}`, cardX + cardW - 84, cardY + 57, 146, 12, { weight: 800, color: '#FEF08A' });
      fillFittedText(ctx, '已定格最美瞬间 · 轻触返回', cardX + cardW - 84, cardY + 78, 146, 10.2, { weight: 700, color: '#94A3B8' });
      return { w, h, retryBtn: null, posterBtn: null };
    }

    drawPureScene(ctx, w, h, safe, sprites);

    if (!isFeed && phase === 'bloom' && !peakCaptured && phaseT >= peakCaptureTime && peakCanvas && peakCtx && ctx.canvas) {
      peakCanvas.width = ctx.canvas.width;
      peakCanvas.height = ctx.canvas.height;
      peakCtx.clearRect(0, 0, peakCanvas.width, peakCanvas.height);
      peakCtx.drawImage(ctx.canvas, 0, 0);
      peakCaptured = true;
      shutterFlash = 0.22;
    }

    if (shutterFlash > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${shutterFlash.toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }

    drawPendulumGauge(ctx, w, h, safe);

    if (!isFeed && bestScore > 0) {
      const bw = 136, bh = 26, bx = cx - bw * 0.5, by = safe.top + 4;
      roundRectPath(ctx, bx, by, bw, bh, 13);
      ctx.fillStyle = 'rgba(7, 11, 24, 0.58)'; ctx.fill();
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.42)'; ctx.lineWidth = 1.2; ctx.stroke();
      fillFittedText(ctx, `👑 最高 ${bestScore.toFixed(2)}分`, cx, by + 13.5, bw - 14, 12, { weight: 800, color: '#FEF08A' });
    }

    let retryBtn = null, posterBtn = null;
    if (!isFeed && phase === 'bloom') {
      const pop = clamp(phaseT / 0.32, 0, 1), easePop = 1 - Math.pow(1 - pop, 3);
      const cardW = Math.min(300, w - 38), cardH = 74;
      const cardX = cx - cardW * 0.5, cardY = safe.bottom - 142 + (1 - easePop) * 18;
      ctx.save(); ctx.globalAlpha = easePop;
      roundRectPath(ctx, cardX, cardY, cardW, cardH, 18);
      ctx.fillStyle = 'rgba(7, 11, 24, 0.80)'; ctx.fill();
      ctx.strokeStyle = curTier.color; ctx.lineWidth = 1.6; ctx.stroke();

      const numW = fillFittedText(ctx, `${curScore.toFixed(2)}`, cardX + 68, cardY + 38, 118, 35, {
        weight: 900, color: curTier.color, strokeColor: 'rgba(0,0,0,0.6)', strokeWidth: 3.5,
      });
      fillFittedText(ctx, '分', cardX + 68 + numW * 0.5 + 11, cardY + 46, 20, 13, { weight: 800, color: '#E2E8F0' });
      fillFittedText(ctx, `${curTier.icon} ${curTier.name}`, cardX + cardW - 78, cardY + 27, 138, 16, { weight: 900, color: '#FFFFFF' });
      const subLbl = isNewBest ? `🎉 新纪录 · 超越 ${getBeatPct(curScore)}` : `${curTier.tag} · 超越 ${getBeatPct(curScore)}`;
      fillFittedText(ctx, subLbl, cardX + cardW - 78, cardY + 52, 144, 11.5, { weight: 800, color: isNewBest ? '#FDE047' : '#94A3B8' });
      ctx.restore();

      if (phaseT >= 0.85) {
        const btnA = clamp((phaseT - 0.85) / 0.25, 0, 1), btnCy = opts.btnCy ?? (safe.bottom - 38);
        const bw1 = 136, bw2 = 148, bh = 44, gap = 10;
        const x1 = cx - (bw1 + bw2 + gap) * 0.5, x2 = x1 + bw1 + gap;
        retryBtn = { x: x1, y: btnCy - bh * 0.5, w: bw1, h: bh };
        posterBtn = { x: x2, y: btnCy - bh * 0.5, w: bw2, h: bh };

        ctx.save(); ctx.globalAlpha = btnA;
        const g1 = ctx.createLinearGradient(retryBtn.x, retryBtn.y, retryBtn.x, retryBtn.y + bh);
        g1.addColorStop(0, '#F59E0B'); g1.addColorStop(1, '#EA580C');
        roundRectPath(ctx, retryBtn.x, retryBtn.y, retryBtn.w, retryBtn.h, 22);
        ctx.fillStyle = g1; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.8; ctx.stroke();
        fillFittedText(ctx, '再来一发', retryBtn.x + retryBtn.w * 0.5, btnCy + 1, retryBtn.w - 16, 15.5, { weight: 900, color: '#FFFFFF' });

        roundRectPath(ctx, posterBtn.x, posterBtn.y, posterBtn.w, posterBtn.h, 22);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.82)'; ctx.fill();
        ctx.strokeStyle = peakCaptured ? '#FEF08A' : 'rgba(253, 224, 71, 0.65)'; ctx.lineWidth = 1.8; ctx.stroke();
        fillFittedText(ctx, peakCaptured ? '📸 定格最美瞬间' : '📸 炫耀截图', posterBtn.x + posterBtn.w * 0.5, btnCy + 1, posterBtn.w - 14, 13.5, { weight: 900, color: '#FEF08A' });
        ctx.restore();
      }
    }

    return { w, h, retryBtn, posterBtn };
  }

  return {
    audio, update, draw, triggerTap,
    reset() { resetAim(false); },
    getState() { return { phase, phaseT, curScore, tier: curTier.name, bestScore, posterMode, peakCaptured, particleCount: particles.length }; },
    _testFireScore(score, layout) { resetAim(false); fireShot(layout || { w: 390, h: 844 }, score); },
    _setPosterMode(on) { posterMode = !!on; },
  };
}
