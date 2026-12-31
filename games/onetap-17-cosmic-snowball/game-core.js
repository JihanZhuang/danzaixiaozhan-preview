import { drawPillButton, hitRect, roundRectPath } from '../../shared/canvas-ui.js';

const STORAGE_KEY = 'onetap_cosmic_snowball_v1';

// 1 light-year in meters = 9.4607304725808e15 m
const LY_M = 9.4607304725808e15;
const OBS_UNIVERSE_M = 9.3e10 * LY_M; // 930 亿光年 ≈ 8.798e26 m (log10 ≈ 26.9444)

// Swing kinematics: brisk, tactile, skill-rewarding (~0.9s sweep)
const MAX_SWING_DEG = 26.0;
const BASE_SWING_OMEGA = 3.55;

// Calibrated mountain core anchor on 1080x1920 snow_mountain_bg.webp
const CORE_NX = 0.503;
const CORE_NY = 0.252;
const PICK_PIVOT_NX = 0.503;
const PICK_PIVOT_NY = 0.685;

// Monotone precision -> log10(finalDiameterMeters) control knots
// Closer to 0.00000° (asymptotically >= 0.00001°) -> exponentially larger cosmic snowball!
const ANGLE_TO_LOGD_KNOTS = [
  [Math.log10(26.0), 0.72],    // 5.2 m (pine slope)
  [Math.log10(12.0), 1.56],    // 36 m (alpine village)
  [Math.log10(5.0), 2.74],     // 550 m (metropolis)
  [Math.log10(1.8), 4.24],     // 17.4 km (beyond Everest 8.85 km)
  [Math.log10(0.50), 7.26],    // 18,200 km (swallows Earth 12,742 km)
  [Math.log10(0.12), 9.64],    // 436 万 km (devours Sun 139 万 km)
  [Math.log10(0.025), 16.85],  // 7.5 光年 (exits Solar System)
  [Math.log10(0.005), 21.48],  // 32 万光年 (sweeps Milky Way 10.6 万光年)
  [Math.log10(0.0008), 27.28], // 2,010 亿光年 (BEYOND Observable Universe 930 亿光年!)
  [Math.log10(0.00001), 29.82],// 69.8 万亿光年 (BEYOND Multiverse!)
];

// Iconic real-world & cosmic milestones (sorted ascending by log10(meters))
const MILESTONES = [
  { logD: 0.70,  label: '雪山苍松',     sizeStr: '5 m',        kind: 'pine',     color: '#4ADE80', rank: '❄️ 雪坡初滚' },
  { logD: 1.48,  label: '阿尔卑斯雪村', sizeStr: '30 m',       kind: 'cabin',    color: '#FBBF24', rank: '🏘️ 吞村巨雪' },
  { logD: 2.58,  label: '摩天大楼',     sizeStr: '380 m',      kind: 'tower',    color: '#38BDF8', rank: '🏙️ 碾城雪啸' },
  { logD: 3.947, label: '珠穆朗玛峰',   sizeStr: '8.85 km',    kind: 'peak',     color: '#E2E8F0', rank: '🏔️ 覆岳崩峰' },
  { logD: 6.541, label: '月球',         sizeStr: '3,474 km',   kind: 'moon',     color: '#CBD5E1', rank: '🌙 碎月雪星' },
  { logD: 7.105, label: '地球',         sizeStr: '1.27 万 km', kind: 'earth',    color: '#38BDF8', rank: '🌍 吞地雪魔' },
  { logD: 8.146, label: '木星',         sizeStr: '14 万 km',   kind: 'saturn',   color: '#F59E0B', rank: '🪐 环星雪霸' },
  { logD: 9.144, label: '太阳',         sizeStr: '139 万 km',  kind: 'sun',      color: '#FDE047', rank: '☀️ 噬日恒雪' },
  { logD: 15.976,label: '1 光年',       sizeStr: '1 光年',     kind: 'star',     color: '#67E8F9', rank: '✨ 跨光年雪球' },
  { logD: 21.000,label: '银河系',       sizeStr: '10.6 万光年',kind: 'galaxy',   color: '#C084FC', rank: '🌀 银河吞噬者' },
  { logD: 26.944,label: '可观测宇宙',   sizeStr: '930 亿光年', kind: 'universe', color: '#FDE047', rank: '🌌 冲破宇宙界壁' },
  { logD: 28.500,label: '多重宇宙海',   sizeStr: '3.3 万亿光年',kind: 'universe', color: '#F472B6', rank: '👑 超越宇宙 · 归零奇点' },
];

// Minimal right-rail scale landmarks
const RAIL_STOPS = [
  { logD: 1.5,  tag: '雪村' },
  { logD: 2.7,  tag: '都市' },
  { logD: 3.95, tag: '珠峰' },
  { logD: 7.11, tag: '地球' },
  { logD: 9.14, tag: '太阳' },
  { logD: 21.0, tag: '银河' },
  { logD: 26.94,tag: '宇宙' },
  { logD: 28.8, tag: '宇宙外' },
];

function clamp(v, lo, hi) {
  return v < lo ? lo : (v > hi ? hi : v);
}
function lerp(a, b, t) {
  return a + (b - a) * t;
}
function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}
function easeOutCubic(t) {
  const k = 1 - clamp(t, 0, 1);
  return 1 - k * k * k;
}
function easeOutBack(t) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const x = clamp(t, 0, 1) - 1;
  return 1 + c3 * x * x * x + c1 * x * x;
}

// Compute asymptotic angle deviation: strictly >= 0.00001° (infinitely approaches 0, NEVER exact 0.00000°)
// Smoothly expands the near-zero sweet spot so skilled human timing (~28ms window) can shatter the Observable Universe!
export function computeAsymptoticAngleDeg(rawAbsDeg, phaseVal = 0, nowMs = 0) {
  const absDeg = clamp(Math.abs(rawAbsDeg), 0, MAX_SWING_DEG);
  // Subtle deterministic phase-based micro floor (>= 0.00001°) — prevents exact 0.00000° while staying smooth
  const floor = 0.00001 + Math.abs(Math.sin(phaseVal * 43.17)) * 0.000012;
  let deg;
  if (absDeg <= 1.25) {
    // Ultra-precision cosmic window: 0° -> 0.00001°..0.00002° (Multiverse!), 1.25° -> 0.00078° (Beyond Observable Universe!)
    const u = absDeg / 1.25;
    deg = floor + Math.pow(u, 2.55) * 0.00077;
  } else if (absDeg <= 5.5) {
    // Galactic & Stellar precision band: 1.25° -> 0.00078°, 5.5° -> 0.14°
    const u = (absDeg - 1.25) / 4.25;
    deg = 0.00078 + Math.pow(u, 2.75) * 0.13922;
  } else {
    // Planetary & Alpine band: 5.5° -> 0.14°, 26.0° -> 26.00000°
    const u = (absDeg - 5.5) / (MAX_SWING_DEG - 5.5);
    deg = 0.14 + Math.pow(u, 1.82) * (MAX_SWING_DEG - 0.14);
  }
  return Math.max(0.00001, deg);
}

export function formatAngle5(deg) {
  const safe = Math.max(0.00001, Number(deg) || 0.00001);
  return `${safe.toFixed(5)}°`;
}

export function angleDegToLog10Diameter(angleDeg) {
  const la = Math.log10(Math.max(0.00001, angleDeg));
  const knots = ANGLE_TO_LOGD_KNOTS;
  if (la >= knots[0][0]) return knots[0][1];
  if (la <= knots[knots.length - 1][0]) return knots[knots.length - 1][1];
  for (let i = 0; i < knots.length - 1; i++) {
    const [a0, d0] = knots[i];
    const [a1, d1] = knots[i + 1];
    if (la <= a0 && la >= a1) {
      const t = (a0 - la) / (a0 - a1);
      return lerp(d0, d1, t);
    }
  }
  return 0.72;
}

export function formatDiameter(log10Meters) {
  const m = Math.pow(10, log10Meters);
  if (log10Meters < 3) {
    return { val: m < 10 ? m.toFixed(2) : (m < 100 ? m.toFixed(1) : Math.round(m).toString()), unit: 'm' };
  }
  const km = m / 1000;
  if (km < 1e4) {
    return { val: km < 100 ? km.toFixed(2) : km.toFixed(1), unit: 'km' };
  }
  if (km < 1e8) {
    const wanKm = km / 1e4;
    return { val: wanKm < 100 ? wanKm.toFixed(2) : wanKm.toFixed(1), unit: '万 km' };
  }
  const ly = m / LY_M;
  if (ly < 0.08) {
    const yiKm = km / 1e8;
    return { val: yiKm < 100 ? yiKm.toFixed(2) : yiKm.toFixed(1), unit: '亿 km' };
  }
  if (ly < 1e4) {
    return { val: ly < 10 ? ly.toFixed(2) : (ly < 100 ? ly.toFixed(1) : Math.round(ly).toLocaleString('en-US')), unit: '光年' };
  }
  if (ly < 1e8) {
    const wanLy = ly / 1e4;
    return { val: wanLy < 100 ? wanLy.toFixed(2) : wanLy.toFixed(1), unit: '万光年' };
  }
  if (ly < 1e12) {
    const yiLy = ly / 1e8;
    return { val: yiLy < 100 ? yiLy.toFixed(2) : (yiLy < 1000 ? yiLy.toFixed(1) : Math.round(yiLy).toLocaleString('en-US')), unit: '亿光年' };
  }
  const wanYiLy = ly / 1e12;
  return { val: wanYiLy < 100 ? wanYiLy.toFixed(2) : wanYiLy.toFixed(1), unit: '万亿光年' };
}

function getSurpassedMilestone(logD) {
  let best = MILESTONES[0];
  for (let i = 0; i < MILESTONES.length; i++) {
    if (logD >= MILESTONES[i].logD) best = MILESTONES[i];
  }
  return best;
}

function getTierRank(angleDeg, logD) {
  if (logD >= 28.0) return { title: '超越宇宙 · 归零奇点', badge: '∞ 多重宇宙外', color: '#FDE047' };
  if (logD >= 26.944) return { title: '踏破宇宙 · 界壁粉碎', badge: '超越可观测宇宙', color: '#FDE047' };
  if (logD >= 21.0) return { title: '横扫银河 · 旋臂归雪', badge: '星系级雪球', color: '#C084FC' };
  if (logD >= 15.976) return { title: '跨光年巨雪 · 冲出星系', badge: '星际级雪球', color: '#67E8F9' };
  if (logD >= 9.144) return { title: '吞日雪魔 · 太阳系清空', badge: '恒星级雪球', color: '#FBBF24' };
  if (logD >= 7.105) return { title: '覆灭星球 · 地球裹霜', badge: '行星级雪球', color: '#38BDF8' };
  if (logD >= 3.947) return { title: '覆压珠峰 · 云海倾覆', badge: '山岳级雪球', color: '#E2E8F0' };
  if (logD >= 2.58) return { title: '冰封都市 · 摩天皆倾', badge: '都市级雪球', color: '#7DD3FC' };
  if (logD >= 1.48) return { title: '吞没雪村 · 峰峦震颤', badge: '村镇级雪球', color: '#BAE6FD' };
  return { title: '山坡初滚 · 略偏核心', badge: '雪坡雪球', color: '#94A3B8' };
}

function makeGlowSprite(stops, size = 64) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const h = size * 0.5;
  const grad = g.createRadialGradient(h, h, 0, h, h, h);
  for (const [o, col] of stops) grad.addColorStop(o, col);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

function loadImg(src, onReady) {
  const im = new Image();
  im.decoding = 'async';
  im.onload = () => onReady?.(im);
  im.onerror = () => onReady?.(im);
  im.src = src;
  return im;
}

function createAudioBank() {
  const urls = {
    strike: './assets/pick_strike.mp3',
    roll: './assets/avalanche_roll.mp3',
    milestone: './assets/milestone_break.mp3',
    cosmos: './assets/cosmos_break.mp3',
  };
  let unlocked = false;
  const pool = {};
  let rollEl = null;

  function ensureEl(key, loop = false) {
    if (typeof Audio === 'undefined') return null;
    if (!pool[key]) {
      const a = new Audio(urls[key]);
      a.preload = 'auto';
      a.loop = loop;
      pool[key] = a;
    }
    return pool[key];
  }

  function unlock() {
    if (unlocked) return;
    unlocked = true;
    ['strike', 'milestone', 'cosmos'].forEach((k) => ensureEl(k, false));
    rollEl = ensureEl('roll', true);
  }

  function play(key, vol = 0.75, rate = 1.0) {
    if (!unlocked) return;
    try {
      const srcEl = ensureEl(key, false);
      if (!srcEl) return;
      const a = srcEl.paused ? srcEl : srcEl.cloneNode();
      a.volume = clamp(vol, 0, 1);
      a.playbackRate = rate;
      if (a.currentTime > 0.04) a.currentTime = 0;
      a.play().catch(() => {});
    } catch (_) {}
  }

  function startRoll() {
    if (!unlocked) return;
    try {
      rollEl = ensureEl('roll', true);
      if (!rollEl) return;
      rollEl.volume = 0.52;
      rollEl.playbackRate = 0.95;
      rollEl.currentTime = 0;
      rollEl.play().catch(() => {});
    } catch (_) {}
  }

  function updateRollPitch(progress01, logD) {
    if (!rollEl || rollEl.paused) return;
    try {
      rollEl.volume = clamp(0.46 + progress01 * 0.24, 0, 0.75);
      // Deepens slightly into cosmic bass at huge scales
      rollEl.playbackRate = logD > 20 ? 0.78 : clamp(0.92 + progress01 * 0.35, 0.85, 1.32);
    } catch (_) {}
  }

  function stopRoll() {
    if (!rollEl) return;
    try {
      rollEl.pause();
      rollEl.currentTime = 0;
    } catch (_) {}
  }

  return { unlock, play, startRoll, updateRollPitch, stopRoll };
}

function loadBest() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    return {
      bestAngle: Number.isFinite(raw.bestAngle) && raw.bestAngle >= 0.00001 ? raw.bestAngle : null,
      bestLogD: Number.isFinite(raw.bestLogD) ? raw.bestLogD : null,
      tries: Number.isFinite(raw.tries) ? raw.tries : 0,
    };
  } catch (_) {
    return { bestAngle: null, bestLogD: null, tries: 0 };
  }
}

function saveBest(st) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(st));
  } catch (_) {}
}

export function createCosmicSnowballCore({ isFeed = false } = {}) {
  const audio = createAudioBank();
  const best = loadBest();

  const imgs = {
    mountain: loadImg('./assets/snow_mountain_bg.webp'),
    cosmos: loadImg('./assets/cosmic_multiverse_bg.webp'),
    pick: loadImg('./assets/ice_pick.webp'),
  };

  // Pre-baked glow sprites (zero per-frame shadowBlur / gradient allocations!)
  const sprGold = makeGlowSprite([
    [0.0, 'rgba(255, 255, 255, 0.98)'],
    [0.24, 'rgba(254, 240, 138, 0.82)'],
    [0.58, 'rgba(245, 158, 11, 0.28)'],
    [1.0, 'rgba(245, 158, 11, 0)'],
  ]);
  const sprCyan = makeGlowSprite([
    [0.0, 'rgba(240, 253, 255, 0.95)'],
    [0.32, 'rgba(56, 189, 248, 0.56)'],
    [0.72, 'rgba(14, 165, 233, 0.16)'],
    [1.0, 'rgba(14, 165, 233, 0)'],
  ]);
  const sprCrimson = makeGlowSprite([
    [0.0, 'rgba(255, 245, 245, 0.98)'],
    [0.28, 'rgba(251, 113, 133, 0.78)'],
    [0.62, 'rgba(244, 63, 94, 0.26)'],
    [1.0, 'rgba(244, 63, 94, 0)'],
  ]);
  const sprViolet = makeGlowSprite([
    [0.0, 'rgba(245, 243, 255, 0.95)'],
    [0.32, 'rgba(192, 132, 252, 0.62)'],
    [0.70, 'rgba(124, 58, 237, 0.18)'],
    [1.0, 'rgba(124, 58, 237, 0)'],
  ]);

  // Ambient falling snow crystals & deep space stars
  const snowFlakes = Array.from({ length: 34 }, (_, i) => ({
    x: ((i * 73 + 19) % 1000) / 1000,
    y: ((i * 197 + 41) % 1000) / 1000,
    r: 1.2 + (i % 4) * 0.75,
    vx: -0.025 - (i % 5) * 0.008,
    vy: 0.06 + (i % 6) * 0.022,
    p: i * 0.81,
  }));
  const starField = Array.from({ length: 78 }, (_, i) => ({
    x: ((i * 131 + 17) % 1000) / 1000,
    y: ((i * 263 + 53) % 1000) / 1000,
    r: 0.7 + (i % 4) * 0.45,
    tw: i * 1.17,
    hue: i % 5 === 0 ? '#FDE68A' : (i % 3 === 0 ? '#BAE6FD' : '#FFFFFF'),
  }));
  // Deterministic 3D snowball surface texture craters/facets
  const ballFacets = Array.from({ length: 16 }, (_, i) => ({
    lon: (i * 2.39996) % (Math.PI * 2),
    lat: Math.acos(1 - 2 * ((i + 0.5) / 16)) - Math.PI * 0.5,
    rad: 0.11 + (i % 4) * 0.036,
    shade: i % 2 === 0 ? -1 : 1,
  }));

  // Game state
  let time = 0;
  let phase = 'aim'; // 'aim' | 'impact' | 'roll' | 'result'
  let phaseT = 0;
  let swingPhase = 0.65;
  let liveRawDeg = Math.sin(swingPhase) * MAX_SWING_DEG;
  let liveAngleErr = 5.0;

  // Strike result state
  let struckRawDeg = 0;      // signed visual angle where pick landed
  let struckAngleErr = 0.01; // strictly >= 0.00001°
  let targetLog10D = 1.0;
  let curLog10D = 0.0;
  let rollDuration = 4.2;
  let ballRot = 0;
  let worldScroll = 0;
  let lastMilestoneIdx = -1;
  let milestoneToast = null; // { label, sizeStr, color, life, maxLife }
  let universeShattered = false;
  let universeCrackT = 0;
  let isNewBest = false;
  let cleanMode = false;

  // Kinetic juice
  let shakeAmp = 0;
  let shakeX = 0;
  let shakeY = 0;
  let flashAlpha = 0;
  let flashColor = '#FFFFFF';
  let cracks = [];
  let particles = [];
  let embedded = []; // Katamari-style objects stuck on spinning snowball
  let incoming = []; // Approaching world objects about to be swallowed
  let spawnTimer = 0;

  // Interactive button rects
  let retryBtnRect = null;
  let cleanBtnRect = null;
  let testFreezeAim = false;
  let destroyed = false;

  function computeCoverRect(img, w, h) {
    const iw = img && img.naturalWidth ? img.naturalWidth : 1080;
    const ih = img && img.naturalHeight ? img.naturalHeight : 1920;
    const sr = iw / ih;
    const dr = w / h;
    let dw, dh, dx, dy;
    if (sr > dr) {
      dh = h;
      dw = h * sr;
      dx = (w - dw) * 0.5;
      dy = 0;
    } else {
      dw = w;
      dh = w / sr;
      dx = 0;
      dy = (h - dh) * 0.5;
    }
    return { dx, dy, dw, dh };
  }

  function spawnParticle(x, y, vx, vy, r, color, maxLife, gravity = 180, streak = false) {
    if (particles.length >= 160) return;
    particles.push({ x, y, vx, vy, r, color, life: 0, maxLife, gravity, streak });
  }

  function buildMountainCracks(cx, cy, intensity) {
    const count = Math.round(5 + intensity * 7);
    const list = [];
    for (let i = 0; i < count; i++) {
      const baseAng = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
      const segs = 4 + Math.floor(Math.random() * 3);
      const pts = [{ x: cx, y: cy }];
      let px = cx;
      let py = cy;
      const segLen = (26 + intensity * 46) / segs * (0.7 + Math.random() * 0.7);
      for (let s = 1; s <= segs; s++) {
        const ang = baseAng + (Math.random() - 0.5) * 0.55;
        px += Math.cos(ang) * segLen;
        py += Math.sin(ang) * segLen;
        pts.push({ x: px, y: py });
      }
      list.push({ pts, width: 1.4 + intensity * 2.2 });
    }
    return list;
  }

  function pickDebrisKindForLogD(logD) {
    if (logD < 1.35) return 'pine';
    if (logD < 2.35) return Math.random() < 0.55 ? 'cabin' : 'pine';
    if (logD < 3.65) return 'tower';
    if (logD < 5.6) return 'peak';
    if (logD < 7.6) return Math.random() < 0.55 ? 'earth' : 'moon';
    if (logD < 9.0) return 'saturn';
    if (logD < 14.5) return Math.random() < 0.55 ? 'sun' : 'saturn';
    if (logD < 25.8) return 'galaxy';
    return 'universe';
  }

  function addEmbeddedDebris(kind, logD) {
    if (embedded.length >= 13) embedded.shift();
    embedded.push({
      kind,
      angle: Math.random() * Math.PI * 2,
      scale: 0.78 + Math.random() * 0.42,
      bornLogD: logD,
      hue: Math.random(),
    });
  }

  function triggerStrike(w, h, customAngleDeg = null) {
    if (phase !== 'aim') return;
    audio.unlock();

    const nowMs = performance.now();
    const rawDeg = Math.sin(swingPhase) * MAX_SWING_DEG;
    struckRawDeg = customAngleDeg != null ? clamp(customAngleDeg, -MAX_SWING_DEG, MAX_SWING_DEG) : rawDeg;
    struckAngleErr = customAngleDeg != null
      ? Math.max(0.00001, Math.abs(customAngleDeg))
      : computeAsymptoticAngleDeg(Math.abs(rawDeg), swingPhase, nowMs);

    targetLog10D = angleDegToLog10Diameter(struckAngleErr);
    curLog10D = 0.0;
    // Dynamic pacing: small rolls stay brisk (~3.2s), beyond-universe epic rolls savor the full cosmic escalation (~8.6s)
    rollDuration = clamp(2.8 + (targetLog10D / 29.5) * 5.8, 3.0, 8.8);

    phase = 'impact';
    phaseT = 0;
    ballRot = 0;
    worldScroll = 0;
    lastMilestoneIdx = -1;
    milestoneToast = null;
    universeShattered = false;
    universeCrackT = 0;
    cleanMode = false;
    embedded = [];
    incoming = [];
    particles = [];
    spawnTimer = 0;

    // Update persistent personal records
    best.tries += 1;
    isNewBest = false;
    if (best.bestAngle == null || struckAngleErr < best.bestAngle) {
      best.bestAngle = struckAngleErr;
      isNewBest = true;
    }
    if (best.bestLogD == null || targetLog10D > best.bestLogD) {
      best.bestLogD = targetLog10D;
      isNewBest = true;
    }
    saveBest(best);

    const cov = computeCoverRect(imgs.mountain, w, h);
    const cx = cov.dx + CORE_NX * cov.dw;
    const cy = cov.dy + CORE_NY * cov.dh;
    const precision01 = clamp(targetLog10D / 28.0, 0.15, 1.0);

    cracks = buildMountainCracks(cx, cy, precision01);
    shakeAmp = 8 + precision01 * 16;
    flashAlpha = 0.55 + precision01 * 0.40;
    flashColor = precision01 > 0.72 ? '#FEF9C3' : '#E0F2FE';

    // Impact frost + golden shard burst
    const burstN = Math.round(32 + precision01 * 38);
    for (let i = 0; i < burstN; i++) {
      const ang = (Math.random() - 0.5) * Math.PI * 1.9 - Math.PI * 0.5;
      const spd = (90 + Math.random() * 290) * (0.7 + precision01 * 0.6);
      const col = i % 3 === 0 ? '#FEF08A' : (i % 2 === 0 ? '#7DD3FC' : '#FFFFFF');
      spawnParticle(cx, cy, Math.cos(ang) * spd, Math.sin(ang) * spd, 2.2 + Math.random() * 3.8, col, 0.55 + Math.random() * 0.55, 240, i % 4 === 0);
    }

    audio.play('strike', 0.88, 0.94 + precision01 * 0.22);
    if (precision01 > 0.75) audio.play('cosmos', 0.35, 1.15);
  }

  function resetToAim() {
    audio.stopRoll();
    phase = 'aim';
    phaseT = 0;
    cleanMode = false;
    shakeAmp = 0;
    shakeX = 0;
    shakeY = 0;
    flashAlpha = 0;
    cracks = [];
    particles = [];
    embedded = [];
    incoming = [];
    milestoneToast = null;
    universeShattered = false;
    universeCrackT = 0;
    retryBtnRect = null;
    cleanBtnRect = null;
  }

  function update(dt) {
    const step = clamp(dt, 0.001, 0.05);
    time += step;

    // Snowflakes drift
    for (let i = 0; i < snowFlakes.length; i++) {
      const s = snowFlakes[i];
      s.x += s.vx * step;
      s.y += s.vy * step;
      if (s.x < -0.05) s.x += 1.1;
      if (s.y > 1.05) {
        s.y -= 1.1;
        s.x = Math.random();
      }
    }

    // Screen shake decay
    if (shakeAmp > 0) {
      shakeAmp = Math.max(0, shakeAmp - step * 28);
      if (shakeAmp > 0.2) {
        shakeX = (Math.random() - 0.5) * shakeAmp * 1.4;
        shakeY = (Math.random() - 0.5) * shakeAmp * 1.4;
      } else {
        shakeX = 0;
        shakeY = 0;
      }
    }
    if (flashAlpha > 0) flashAlpha = Math.max(0, flashAlpha - step * 2.6);
    if (milestoneToast) {
      milestoneToast.life += step;
      if (milestoneToast.life >= milestoneToast.maxLife) milestoneToast = null;
    }

    // Particle physics
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life += step;
      if (p.life >= p.maxLife) {
        particles[i] = particles[particles.length - 1];
        particles.pop();
        continue;
      }
      p.vy += p.gravity * step;
      p.x += p.vx * step;
      p.y += p.vy * step;
    }

    if (phase === 'aim') {
      if (!testFreezeAim) {
        const normAbs = Math.abs(Math.sin(swingPhase));
        const apexWhip = 1 + 0.18 * (1 - normAbs);
        swingPhase += BASE_SWING_OMEGA * apexWhip * step;
      }
      liveRawDeg = Math.sin(swingPhase) * MAX_SWING_DEG;
      liveAngleErr = computeAsymptoticAngleDeg(Math.abs(liveRawDeg), swingPhase, performance.now());
      return;
    }

    phaseT += step;

    if (phase === 'impact') {
      if (phaseT >= 0.48) {
        phase = 'roll';
        phaseT = 0;
        audio.startRoll();
      }
      return;
    }

    if (phase === 'roll') {
      const u = clamp(phaseT / rollDuration, 0, 1);
      // Smooth dramatic acceleration through early alpine tiers, soaring into cosmic exponential bloom,
      // then graceful deceleration into final grand diameter reveal!
      const eased = u < 0.78
        ? Math.pow(u / 0.78, 1.38) * 0.88
        : 0.88 + easeOutCubic((u - 0.78) / 0.22) * 0.12;
      curLog10D = targetLog10D * eased;

      const rollRate = (4.6 + Math.min(8.5, curLog10D * 0.28)) * (1 - Math.max(0, (u - 0.84) / 0.16) * 0.72);
      ballRot += rollRate * step;
      worldScroll += (180 + Math.min(540, curLog10D * 18)) * step;
      audio.updateRollPitch(u, curLog10D);

      // Trigger milestone callouts & chimes!
      for (let i = lastMilestoneIdx + 1; i < MILESTONES.length; i++) {
        if (curLog10D >= MILESTONES[i].logD) {
          lastMilestoneIdx = i;
          const m = MILESTONES[i];
          milestoneToast = { label: m.label, sizeStr: m.sizeStr, color: m.color, life: 0, maxLife: 1.45 };
          addEmbeddedDebris(m.kind, curLog10D);
          if (m.logD >= 26.94) {
            // Shattering Observable Universe Boundary!
            universeShattered = true;
            universeCrackT = 0.001;
            flashAlpha = 0.88;
            flashColor = '#FEF9C3';
            shakeAmp = 18;
            audio.play('cosmos', 0.92, 0.96);
          } else if (m.logD >= 7.0) {
            shakeAmp = Math.max(shakeAmp, 9);
            audio.play('cosmos', 0.56, 1.12);
          } else {
            shakeAmp = Math.max(shakeAmp, 5.5);
            audio.play('milestone', 0.62, 0.92 + i * 0.05);
          }
        }
      }

      if (universeCrackT > 0) universeCrackT += step;

      // Spawn incoming objects & absorb them into the snowball!
      spawnTimer -= step;
      if (spawnTimer <= 0 && u < 0.90) {
        spawnTimer = 0.16 + Math.random() * 0.14;
        incoming.push({
          kind: pickDebrisKindForLogD(curLog10D),
          t: 0,
          dur: 0.44 + Math.random() * 0.16,
          laneY: (Math.random() - 0.5) * 0.42,
          scale: 0.8 + Math.random() * 0.45,
          hue: Math.random(),
        });
      }

      for (let i = incoming.length - 1; i >= 0; i--) {
        const obj = incoming[i];
        obj.t += step / obj.dur;
        if (obj.t >= 1) {
          addEmbeddedDebris(obj.kind, curLog10D);
          incoming.splice(i, 1);
          // Burst snow/star spray on absorption
          for (let k = 0; k < 4; k++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = 60 + Math.random() * 140;
            const col = curLog10D > 20 ? '#FDE68A' : (curLog10D > 7 ? '#7DD3FC' : '#FFFFFF');
            spawnParticle(0, 0, Math.cos(ang) * spd, Math.sin(ang) * spd, 2 + Math.random() * 2.5, col, 0.42, curLog10D > 6 ? 0 : 120, curLog10D > 12);
          }
        }
      }

      // Shed stale debris that became >3.5 orders of magnitude smaller than snowball
      for (let i = embedded.length - 1; i >= 0; i--) {
        if (curLog10D - embedded[i].bornLogD > 4.2 && embedded.length > 5) {
          embedded.splice(i, 1);
        }
      }

      if (u >= 1) {
        curLog10D = targetLog10D;
        phase = 'result';
        phaseT = 0;
        audio.stopRoll();
        audio.play(targetLog10D >= 9.0 ? 'cosmos' : 'milestone', 0.85, 1.0);
        flashAlpha = 0.45;
        flashColor = targetLog10D >= 26.94 ? '#FEF08A' : '#E0F2FE';
      }
      return;
    }

    if (phase === 'result') {
      ballRot += 0.48 * step;
      if (universeCrackT > 0) universeCrackT += step;
    }
  }

  // -------------------------------------------------------
  // Stylized Miniature Scale Icons (for Katamari embedding & incoming debris!)
  // -------------------------------------------------------
  function drawWorldProp(ctx, kind, sz, hue = 0.5) {
    ctx.save();
    if (kind === 'pine') {
      ctx.fillStyle = '#5B3A29';
      ctx.fillRect(-sz * 0.10, -sz * 0.18, sz * 0.20, sz * 0.24);
      ctx.fillStyle = '#15803D';
      ctx.beginPath();
      ctx.moveTo(0, -sz * 1.05);
      ctx.lineTo(-sz * 0.46, -sz * 0.16);
      ctx.lineTo(sz * 0.46, -sz * 0.16);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.moveTo(0, -sz * 1.05);
      ctx.lineTo(-sz * 0.24, -sz * 0.56);
      ctx.lineTo(sz * 0.24, -sz * 0.56);
      ctx.closePath();
      ctx.fill();
    } else if (kind === 'cabin') {
      ctx.fillStyle = '#92400E';
      ctx.fillRect(-sz * 0.44, -sz * 0.54, sz * 0.88, sz * 0.54);
      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.moveTo(0, -sz * 0.96);
      ctx.lineTo(-sz * 0.58, -sz * 0.48);
      ctx.lineTo(sz * 0.58, -sz * 0.48);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FDE047';
      ctx.fillRect(-sz * 0.16, -sz * 0.36, sz * 0.32, sz * 0.22);
    } else if (kind === 'tower') {
      ctx.fillStyle = '#334155';
      ctx.fillRect(-sz * 0.28, -sz * 1.15, sz * 0.56, sz * 1.15);
      ctx.fillStyle = '#7DD3FC';
      for (let r = 0; r < 4; r++) {
        ctx.fillRect(-sz * 0.18, -sz * (1.0 - r * 0.22), sz * 0.14, sz * 0.12);
        ctx.fillRect(sz * 0.04, -sz * (1.0 - r * 0.22), sz * 0.14, sz * 0.12);
      }
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -sz * 1.15);
      ctx.lineTo(0, -sz * 1.42);
      ctx.stroke();
    } else if (kind === 'peak') {
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.moveTo(0, -sz * 1.12);
      ctx.lineTo(-sz * 0.72, 0);
      ctx.lineTo(sz * 0.72, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#F1F5F9';
      ctx.beginPath();
      ctx.moveTo(0, -sz * 1.12);
      ctx.lineTo(-sz * 0.34, -sz * 0.48);
      ctx.lineTo(0, -sz * 0.34);
      ctx.lineTo(sz * 0.36, -sz * 0.52);
      ctx.closePath();
      ctx.fill();
    } else if (kind === 'moon' || kind === 'earth') {
      const r = sz * 0.48;
      ctx.translate(0, -r * 0.65);
      ctx.fillStyle = kind === 'earth' ? '#0284C7' : '#CBD5E1';
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      if (kind === 'earth') {
        ctx.fillStyle = '#22C55E';
        ctx.beginPath();
        ctx.arc(-r * 0.25, -r * 0.15, r * 0.38, 0, Math.PI * 2);
        ctx.arc(r * 0.32, r * 0.22, r * 0.28, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(224, 242, 254, 0.85)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.04, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#94A3B8';
        ctx.beginPath();
        ctx.arc(-r * 0.25, -r * 0.12, r * 0.22, 0, Math.PI * 2);
        ctx.arc(r * 0.26, r * 0.24, r * 0.16, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (kind === 'saturn') {
      const r = sz * 0.42;
      ctx.translate(0, -r * 0.7);
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FEF3C7';
      ctx.lineWidth = Math.max(2, sz * 0.10);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.9, r * 0.45, -0.28, 0, Math.PI * 2);
      ctx.stroke();
    } else if (kind === 'sun' || kind === 'star') {
      const r = sz * 0.50;
      ctx.translate(0, -r * 0.65);
      if (sprGold) ctx.drawImage(sprGold, -r * 2.1, -r * 2.1, r * 4.2, r * 4.2);
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'galaxy') {
      const r = sz * 0.68;
      ctx.translate(0, -r * 0.55);
      if (sprViolet) ctx.drawImage(sprViolet, -r * 1.4, -r * 1.1, r * 2.8, r * 2.2);
      ctx.strokeStyle = 'rgba(216, 180, 254, 0.92)';
      ctx.lineWidth = 2.0;
      for (let arm = 0; arm < 2; arm++) {
        ctx.beginPath();
        for (let k = 0; k <= 12; k++) {
          const a = arm * Math.PI + k * 0.36;
          const rr = (k / 12) * r;
          const gx = Math.cos(a) * rr;
          const gy = Math.sin(a) * rr * 0.55;
          if (k === 0) ctx.moveTo(gx, gy);
          else ctx.lineTo(gx, gy);
        }
        ctx.stroke();
      }
      ctx.fillStyle = '#FFFBEB';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'universe') {
      // Iridescent glowing multiverse soap-bubble containing miniature galaxies!
      const r = sz * 0.58;
      ctx.translate(0, -r * 0.62);
      if (sprCyan) ctx.drawImage(sprCyan, -r * 1.6, -r * 1.6, r * 3.2, r * 3.2);
      const grad = ctx.createRadialGradient(-r * 0.28, -r * 0.28, r * 0.1, 0, 0, r);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
      grad.addColorStop(0.45, hue > 0.5 ? 'rgba(192, 132, 252, 0.52)' : 'rgba(56, 189, 248, 0.52)');
      grad.addColorStop(0.85, 'rgba(250, 204, 21, 0.45)');
      grad.addColorStop(1, 'rgba(255, 255, 255, 0.95)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(254, 249, 195, 0.92)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      // Tiny galaxy swirl inside the universe bubble
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(-r * 0.18, -r * 0.08, 2.2, 2.2);
      ctx.fillRect(r * 0.22, r * 0.14, 2.0, 2.0);
      ctx.fillRect(-r * 0.06, r * 0.26, 1.8, 1.8);
    }
    ctx.restore();
  }

  // -------------------------------------------------------
  // Continuous Multi-Realm Background Renderer (Alpine -> Earth Orbit -> Solar -> Galaxy -> Multiverse!)
  // -------------------------------------------------------
  function drawRollingWorldBackground(ctx, w, h, logD) {
    // 1. Sky / Deep Space Gradient smoothly morphing by logD
    const spaceBlend = smoothstep(3.8, 6.2, logD);
    const cosmosBlend = smoothstep(18.0, 26.2, logD);

    const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
    if (spaceBlend < 0.99) {
      bgGrad.addColorStop(0, '#0C3B7E');
      bgGrad.addColorStop(0.55, '#38BDF8');
      bgGrad.addColorStop(1, '#E0F2FE');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);
    }

    if (spaceBlend > 0.01) {
      ctx.save();
      ctx.globalAlpha = spaceBlend;
      const spGrad = ctx.createLinearGradient(0, 0, 0, h);
      spGrad.addColorStop(0, '#030614');
      spGrad.addColorStop(0.5, logD > 15 ? '#120828' : '#081229');
      spGrad.addColorStop(1, '#04091A');
      ctx.fillStyle = spGrad;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    // 2. Full cosmic multiverse artwork fades in dramatically as we approach & break the Observable Universe!
    if (cosmosBlend > 0.01 && imgs.cosmos && imgs.cosmos.complete && imgs.cosmos.naturalWidth > 0) {
      ctx.save();
      ctx.globalAlpha = cosmosBlend * 0.95;
      const cov = computeCoverRect(imgs.cosmos, w, h);
      const zoom = 1 + 0.08 * Math.sin(time * 0.35);
      ctx.translate(w * 0.5, h * 0.5);
      ctx.scale(zoom, zoom);
      ctx.translate(-w * 0.5, -h * 0.5);
      ctx.drawImage(imgs.cosmos, cov.dx, cov.dy, cov.dw, cov.dh);
      ctx.restore();
    }

    // 3. Starfield streaks in orbit / deep space
    if (spaceBlend > 0.15) {
      ctx.save();
      ctx.globalAlpha = spaceBlend * 0.9;
      const speedMul = phase === 'roll' ? 2.6 : 0.3;
      for (let i = 0; i < starField.length; i++) {
        const st = starField[i];
        const sx = ((st.x * w - worldScroll * 0.12 * speedMul) % w + w) % w;
        const sy = ((st.y * h - worldScroll * 0.05 * speedMul) % h + h) % h;
        const tw = 0.55 + 0.45 * Math.sin(time * 3.5 + st.tw);
        ctx.globalAlpha = spaceBlend * tw;
        ctx.fillStyle = st.hue;
        if (phase === 'roll' && logD > 9) {
          ctx.fillRect(sx, sy, st.r * 5.5, st.r * 1.1);
        } else {
          ctx.fillRect(sx, sy, st.r * 1.7, st.r * 1.7);
        }
      }
      ctx.restore();
    }

    // 4. Realm 0 & 1: Sweeping Diagonal Alpine Snow Slope + Layered Dual-Tone Peaks (logD < 5.2)
    const groundAlpha = 1 - smoothstep(4.2, 5.4, logD);
    if (groundAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = groundAlpha;

      // Far sunlit & shadow-faceted Himalayan ridge parallax
      const peakSpan = 136;
      const scrollFar = worldScroll * 0.24;
      const offFar = scrollFar % peakSpan;
      const baseIdx = Math.floor(scrollFar / peakSpan);
      for (let i = -1; i <= Math.ceil(w / peakSpan) + 2; i++) {
        const px = i * peakSpan - offFar;
        const seed = Math.abs(baseIdx + i);
        const hPeak = 68 + (seed % 3) * 26 + ((seed * 7) % 19);
        const baseY = h * 0.48 + (px / w) * h * 0.14;
        const apexX = px + peakSpan * 0.50;
        const apexY = baseY - hPeak;

        // Left sunlit snow face
        ctx.fillStyle = '#E0F2FE';
        ctx.beginPath();
        ctx.moveTo(px - 10, baseY + 60);
        ctx.lineTo(apexX, apexY);
        ctx.lineTo(apexX + 6, baseY + 60);
        ctx.closePath();
        ctx.fill();

        // Right cool alpine shadow face
        ctx.fillStyle = '#60A5FA';
        ctx.beginPath();
        ctx.moveTo(apexX, apexY);
        ctx.lineTo(px + peakSpan + 14, baseY + 60);
        ctx.lineTo(apexX + 4, baseY + 60);
        ctx.closePath();
        ctx.fill();
      }

      // Soft rolling alpine valley mist ribbon (extends past right-side slope edge at 0.72*h)
      const mistGrad = ctx.createLinearGradient(0, h * 0.44, 0, h * 0.74);
      mistGrad.addColorStop(0, 'rgba(224, 242, 254, 0)');
      mistGrad.addColorStop(0.45, 'rgba(240, 249, 255, 0.52)');
      mistGrad.addColorStop(1, 'rgba(255, 255, 255, 0.94)');
      ctx.fillStyle = mistGrad;
      ctx.fillRect(0, h * 0.44, w, h * 0.30);

      // Main sunlit rolling diagonal snow slope right beneath the snowball!
      const slopeGrad = ctx.createLinearGradient(0, h * 0.48, 0, h);
      slopeGrad.addColorStop(0, '#FFFFFF');
      slopeGrad.addColorStop(0.38, '#E0F2FE');
      slopeGrad.addColorStop(0.78, '#BAE6FD');
      slopeGrad.addColorStop(1, '#7DD3FC');
      ctx.fillStyle = slopeGrad;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.50);
      ctx.lineTo(w, h * 0.72);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();

      // Subtle ridge contour highlights along the rushing snow slope
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      const stride = 76;
      const offS = (worldScroll * 1.15) % stride;
      for (let i = -1; i < 9; i++) {
        const sx = i * stride - offS;
        const sy = h * 0.56 + (sx / w) * h * 0.22 + (i % 3) * 26;
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + 50, sy + 11);
      }
      ctx.stroke();
      ctx.restore();
    }

    // 5. Realm 2: Curved Luminous Blue Earth Horizon rolling beneath snowball (logD 4.8 -> 7.6)
    const earthHorizonA = smoothstep(4.6, 5.5, logD) * (1 - smoothstep(6.9, 7.8, logD));
    if (earthHorizonA > 0.01) {
      ctx.save();
      ctx.globalAlpha = earthHorizonA;
      const earthR = w * lerp(2.1, 0.48, smoothstep(5.0, 7.5, logD));
      const ex = w * 0.5;
      const ey = h * 0.62 + earthR;
      const eGrad = ctx.createRadialGradient(ex, ey - earthR * 0.85, earthR * 0.1, ex, ey, earthR * 1.06);
      eGrad.addColorStop(0, '#38BDF8');
      eGrad.addColorStop(0.75, '#0369A1');
      eGrad.addColorStop(0.96, '#7DD3FC');
      eGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = eGrad;
      ctx.beginPath();
      ctx.arc(ex, ey, earthR * 1.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 6. Realm 5: Shattering Observable Universe Dome (`930 亿光年` golden boundary burst!)
    if (universeShattered && universeCrackT < 2.2) {
      const p = clamp(universeCrackT / 2.2, 0, 1);
      const fade = Math.pow(1 - p, 1.5);
      const ringR = lerp(w * 0.28, w * 1.45, easeOutCubic(p));
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = fade * 0.85;
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = lerp(8, 1.5, p);
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.48, ringR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = fade * 0.6;
      ctx.strokeStyle = '#C084FC';
      ctx.lineWidth = lerp(14, 2, p);
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.48, ringR * 0.86, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  // -------------------------------------------------------
  // Volumetric 3D-Shaded Rolling Cosmic Snowball + Katamari Relics
  // -------------------------------------------------------
  function traceSnowballContour(ctx, cx, cy, R, logD) {
    // Organic compacted-snow silhouette at alpine/planetary scale, smoothing into a radiant sphere at cosmic scale!
    const bumpAmp = R * lerp(0.036, 0.008, smoothstep(2.0, 10.0, logD));
    const steps = 48;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const wave = Math.sin(a * 5 - ballRot * 2.0) * 0.55
        + Math.cos(a * 9 + ballRot * 1.5) * 0.30
        + Math.sin(a * 13 - ballRot) * 0.15;
      const rr = R + wave * bumpAmp;
      const px = cx + Math.cos(a) * rr;
      const py = cy + Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  function drawCosmicSnowball(ctx, cx, cy, R, logD) {
    // 1. Cosmic / Frost Aura Halo behind snowball
    const cosmicGlow = smoothstep(7.5, 27.0, logD);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (logD >= 26.94) {
      if (sprGold) {
        ctx.globalAlpha = 0.58 + 0.14 * Math.sin(time * 4.5);
        ctx.drawImage(sprGold, cx - R * 2.05, cy - R * 2.05, R * 4.1, R * 4.1);
      }
      if (sprViolet) {
        ctx.globalAlpha = 0.44;
        ctx.drawImage(sprViolet, cx - R * 1.75, cy - R * 1.75, R * 3.5, R * 3.5);
      }
    } else if (cosmicGlow > 0.05 && sprCyan) {
      ctx.globalAlpha = 0.22 + cosmicGlow * 0.42;
      ctx.drawImage(sprCyan, cx - R * 1.72, cy - R * 1.72, R * 3.44, R * 3.44);
    }
    ctx.restore();

    // 2. Back-side embedded debris (poking out behind rim)
    ctx.save();
    ctx.translate(cx, cy);
    for (let i = 0; i < embedded.length; i++) {
      const item = embedded[i];
      const a = item.angle + ballRot;
      const rx = Math.cos(a) * R * 0.94;
      const ry = Math.sin(a) * R * 0.94;
      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate(a + Math.PI * 0.5);
      drawWorldProp(ctx, item.kind, R * 0.34 * item.scale, item.hue);
      ctx.restore();
    }
    ctx.restore();

    // 3. Snowball Ground Contact Shadow (alpine ground realms only)
    const groundShadow = 1 - smoothstep(4.2, 5.2, logD);
    if (groundShadow > 0.02) {
      ctx.save();
      ctx.globalAlpha = groundShadow * 0.34;
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.ellipse(cx - R * 0.06, cy + R * 0.96, R * 0.95, R * 0.22, 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 4. Core Volumetric 3D Snowball Sphere (sunlit frost white -> glacial turquoise -> cosmic celestial core)
    ctx.save();
    const ballGrad = ctx.createRadialGradient(
      cx - R * 0.32, cy - R * 0.34, R * 0.05,
      cx + R * 0.08, cy + R * 0.10, R * 1.08,
    );
    if (logD >= 26.94) {
      ballGrad.addColorStop(0.0, '#FFFFFF');
      ballGrad.addColorStop(0.42, '#FEF9C3');
      ballGrad.addColorStop(0.74, '#93C5FD');
      ballGrad.addColorStop(0.92, '#6366F1');
      ballGrad.addColorStop(1.0, '#312E81');
    } else if (logD >= 9.0) {
      ballGrad.addColorStop(0.0, '#FFFFFF');
      ballGrad.addColorStop(0.48, '#F0F9FF');
      ballGrad.addColorStop(0.78, '#7DD3FC');
      ballGrad.addColorStop(0.94, '#1D4ED8');
      ballGrad.addColorStop(1.0, '#1E3A8A');
    } else {
      ballGrad.addColorStop(0.0, '#FFFFFF');
      ballGrad.addColorStop(0.54, '#F1F5F9');
      ballGrad.addColorStop(0.80, '#BAE6FD');
      ballGrad.addColorStop(0.94, '#64748B');
      ballGrad.addColorStop(1.0, '#334155');
    }
    ctx.fillStyle = ballGrad;
    traceSnowballContour(ctx, cx, cy, R, logD);
    ctx.fill();

    // 5. Clip interior for genuine 3D rotating snow ridges, compacted glacial facets & soft specular bloom!
    ctx.save();
    traceSnowballContour(ctx, cx, cy, R * 0.99, logD);
    ctx.clip();

    for (let i = 0; i < ballFacets.length; i++) {
      const f = ballFacets[i];
      const lon = f.lon + ballRot;
      const z = Math.cos(f.lat) * Math.cos(lon);
      if (z <= -0.15) continue;
      const sx = cx + R * Math.cos(f.lat) * Math.sin(lon) * 0.92;
      const sy = cy + R * Math.sin(f.lat) * 0.92;
      const vis = clamp((z + 0.15) / 1.15, 0, 1);
      const fr = R * f.rad * (0.62 + 0.38 * vis);
      ctx.fillStyle = f.shade > 0
        ? `rgba(255, 255, 255, ${(0.36 * vis).toFixed(3)})`
        : `rgba(14, 116, 144, ${(0.12 * vis).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(sx, sy, fr, fr * (0.56 + 0.44 * vis), lon * 0.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Soft feathered sunlit specular glow on upper-left hemisphere (no hard cartoon stroke!)
    const specGrad = ctx.createRadialGradient(
      cx - R * 0.42, cy - R * 0.42, R * 0.02,
      cx - R * 0.36, cy - R * 0.36, R * 0.56,
    );
    specGrad.addColorStop(0.0, 'rgba(255, 255, 255, 0.78)');
    specGrad.addColorStop(0.45, 'rgba(255, 255, 255, 0.24)');
    specGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = specGrad;
    ctx.beginPath();
    ctx.arc(cx - R * 0.36, cy - R * 0.36, R * 0.56, 0, Math.PI * 2);
    ctx.fill();

    // Subtle atmospheric backlit rim edge
    ctx.strokeStyle = logD >= 26.94 ? 'rgba(254, 240, 138, 0.52)' : 'rgba(224, 242, 254, 0.48)';
    ctx.lineWidth = Math.max(1.5, R * 0.025);
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.96, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // 6. Planetary / Cosmic Accretion Rings orbiting the giant snowball once past Saturn scale!
    if (logD >= 8.2) {
      const ringA = smoothstep(8.2, 9.4, logD) * 0.74;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = ringA;
      ctx.strokeStyle = logD >= 26.94 ? '#FDE047' : '#7DD3FC';
      ctx.lineWidth = Math.max(2.2, R * 0.048);
      ctx.beginPath();
      ctx.ellipse(cx, cy, R * 1.54, R * 0.34, -0.24, -0.14, Math.PI + 0.14);
      ctx.stroke();

      ctx.globalAlpha = ringA * 0.42;
      ctx.strokeStyle = logD >= 26.94 ? '#C084FC' : '#E0F2FE';
      ctx.lineWidth = Math.max(1.4, R * 0.022);
      ctx.beginPath();
      ctx.ellipse(cx, cy, R * 1.66, R * 0.39, -0.24, -0.10, Math.PI + 0.10);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  // -------------------------------------------------------
  // Aiming Scene Renderer (Sunlit Himalayan Peak + Core Target + Runed Ice Pick + 5-Decimal Protractor!)
  // -------------------------------------------------------
  function drawAimAndImpact(ctx, w, h, safe) {
    // 1. Full-bleed Alpine Snow Mountain artwork
    const cov = computeCoverRect(imgs.mountain, w, h);
    if (imgs.mountain && imgs.mountain.complete && imgs.mountain.naturalWidth > 0) {
      ctx.drawImage(imgs.mountain, cov.dx, cov.dy, cov.dw, cov.dh);
    } else {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#0C4A6E');
      g.addColorStop(1, '#E0F2FE');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }

    const coreX = cov.dx + CORE_NX * cov.dw;
    const coreY = cov.dy + CORE_NY * cov.dh;
    const pivotX = cov.dx + PICK_PIVOT_NX * cov.dw;
    const pivotY = Math.min(safe.bottom - (isFeed ? 128 : 118), cov.dy + PICK_PIVOT_NY * cov.dh);

    const activeDeg = phase === 'aim' ? liveRawDeg : struckRawDeg;
    const activeErr = phase === 'aim' ? liveAngleErr : struckAngleErr;
    const proximity = clamp(1 - Math.abs(activeDeg) / 4.2, 0, 1);

    // 2. Ambient sparkling snowflakes in crisp alpine air
    ctx.save();
    ctx.fillStyle = '#FFFFFF';
    for (let i = 0; i < snowFlakes.length; i++) {
      const s = snowFlakes[i];
      ctx.globalAlpha = 0.38 + 0.42 * Math.sin(time * 3 + s.p);
      ctx.beginPath();
      ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 3. Mountain Core Fracture Point Beacon (山体最核心点) — laser-crisp even on bright sunlit snow!
    ctx.save();
    const pulse = 0.92 + 0.12 * Math.sin(time * 7.2);
    const haloR = lerp(24 * pulse, 42, proximity);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (sprCrimson) {
      ctx.globalAlpha = 0.45 + proximity * 0.25;
      ctx.drawImage(sprCrimson, coreX - haloR, coreY - haloR, haloR * 2, haloR * 2);
    }
    if (proximity > 0.30 && sprGold) {
      ctx.globalAlpha = proximity * 0.55;
      ctx.drawImage(sprGold, coreX - haloR * 1.1, coreY - haloR * 1.1, haloR * 2.2, haloR * 2.2);
    }
    ctx.restore();

    // Fine dark shadow rim under crosshair so core never blows out against snowpeak highlight
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.58)';
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.arc(coreX, coreY, 14.5 * pulse, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = proximity > 0.65 ? '#FEF08A' : '#FB7185';
    ctx.lineWidth = proximity > 0.65 ? 2.2 : 1.8;
    ctx.beginPath();
    ctx.arc(coreX, coreY, 14.5 * pulse, 0, Math.PI * 2);
    ctx.stroke();

    // Precision crosshair ticks with crisp dark casing
    const drawTicks = (lw, col) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(coreX - 23, coreY); ctx.lineTo(coreX - 6.5, coreY);
      ctx.moveTo(coreX + 6.5, coreY); ctx.lineTo(coreX + 23, coreY);
      ctx.moveTo(coreX, coreY - 23); ctx.lineTo(coreX, coreY - 6.5);
      ctx.moveTo(coreX, coreY + 6.5); ctx.lineTo(coreX, coreY + 23);
      ctx.stroke();
    };
    drawTicks(2.8, 'rgba(15, 23, 42, 0.52)');
    drawTicks(1.3, proximity > 0.65 ? '#FEF9C3' : '#FFFFFF');

    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(coreX, coreY, 4.6 + proximity * 1.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = proximity > 0.65 ? '#FDE047' : '#FFFFFF';
    ctx.beginPath();
    ctx.arc(coreX, coreY, 3.1 + proximity * 1.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 4. Precision Angular Protractor Arc (with crisp dark halo so ticks pop against snow!)
    const arcR = clamp(Math.min(w * 0.36, (pivotY - coreY) * 0.62), 98, 150);
    const radSpan = (MAX_SWING_DEG * Math.PI) / 180;
    const activeRad = (activeDeg * Math.PI) / 180;

    ctx.save();
    ctx.lineCap = 'round';
    // Dark frosted backing groove for effortless contrast over bright snow
    ctx.strokeStyle = 'rgba(7, 15, 32, 0.52)';
    ctx.lineWidth = 9.0;
    ctx.beginPath();
    ctx.arc(pivotX, pivotY, arcR, -Math.PI * 0.5 - radSpan, -Math.PI * 0.5 + radSpan);
    ctx.stroke();

    // Outer translucent precision arc
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.68)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(pivotX, pivotY, arcR, -Math.PI * 0.5 - radSpan, -Math.PI * 0.5 + radSpan);
    ctx.stroke();

    // Highlighted ultra-precision golden center sweet arc (-2.5°..+2.5°)
    const sweetRad = (2.6 * Math.PI) / 180;
    ctx.strokeStyle = proximity > 0.5 ? '#FEF08A' : '#FBBF24';
    ctx.lineWidth = 5.4;
    ctx.beginPath();
    ctx.arc(pivotX, pivotY, arcR, -Math.PI * 0.5 - sweetRad, -Math.PI * 0.5 + sweetRad);
    ctx.stroke();

    // Degree tick marks along arc
    const ticks = [-25, -15, -5, 0, 5, 15, 25];
    for (let i = 0; i < ticks.length; i++) {
      const tr = -Math.PI * 0.5 + (ticks[i] * Math.PI) / 180;
      const len = ticks[i] === 0 ? 13 : 7;
      const x0 = pivotX + Math.cos(tr) * (arcR - len * 0.5);
      const y0 = pivotY + Math.sin(tr) * (arcR - len * 0.5);
      const x1 = pivotX + Math.cos(tr) * (arcR + len * 0.5);
      const y1 = pivotY + Math.sin(tr) * (arcR + len * 0.5);
      ctx.strokeStyle = 'rgba(7, 15, 32, 0.65)';
      ctx.lineWidth = ticks[i] === 0 ? 3.8 : 2.6;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      ctx.strokeStyle = ticks[i] === 0 ? '#FEF08A' : '#F8FAFC';
      ctx.lineWidth = ticks[i] === 0 ? 2.0 : 1.3;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    }

    // Crisp luminous sightline laser ray from pivot through current swing angle
    const rayLen = (pivotY - coreY) * 1.06;
    const rayTipX = pivotX + Math.sin(activeRad) * rayLen;
    const rayTipY = pivotY - Math.cos(activeRad) * rayLen;
    ctx.save();
    ctx.strokeStyle = 'rgba(7, 15, 32, 0.35)';
    ctx.lineWidth = proximity > 0.55 ? 4.0 : 2.8;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(pivotX, pivotY);
    ctx.lineTo(rayTipX, rayTipY);
    ctx.stroke();

    ctx.strokeStyle = proximity > 0.55 ? '#FEF08A' : 'rgba(186, 230, 253, 0.85)';
    ctx.lineWidth = proximity > 0.55 ? 2.1 : 1.4;
    ctx.beginPath();
    ctx.moveTo(pivotX, pivotY);
    ctx.lineTo(rayTipX, rayTipY);
    ctx.stroke();
    ctx.restore();

    // 5. Runed Alpine Ice Pick Prop (玄冰破峰镐) — obsidian shaft pixel-centered on aiming axis (0.643*W)!
    const lunge = phase === 'impact' ? easeOutCubic(clamp(phaseT / 0.14, 0, 1)) : 0;
    const recoil = phase === 'impact' && phaseT > 0.16 ? easeOutCubic(clamp((phaseT - 0.16) / 0.25, 0, 1)) : 0;
    const pickDist = lerp(0, (pivotY - coreY) * 0.62, lunge) - recoil * 28;
    const pickX = pivotX + Math.sin(activeRad) * pickDist;
    const pickY = pivotY - Math.cos(activeRad) * pickDist;

    ctx.save();
    ctx.translate(pickX, pickY);
    ctx.rotate(activeRad + (phase === 'impact' ? -0.42 * lunge : 0));
    const pickH = clamp(h * 0.27, 175, 240);
    if (imgs.pick && imgs.pick.complete && imgs.pick.naturalWidth > 0) {
      const pickW = pickH * (imgs.pick.naturalWidth / imgs.pick.naturalHeight);
      // Shaft center-of-mass is at 0.643*W; placing -pickW*0.643 locks shaft dead-center onto aiming ray!
      ctx.drawImage(imgs.pick, -pickW * 0.643, -pickH * 0.80, pickW, pickH);
      // Subtle frost glint directly on the curved sapphire pick blade tip (0.02*W, 0.19*H)
      if (proximity > 0.2 && sprCyan) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = proximity * 0.82;
        const bx = -pickW * 0.62;
        const by = -pickH * 0.61;
        ctx.drawImage(sprCyan, bx - 24, by - 24, 48, 48);
      }
    } else {
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(-5, -pickH * 0.75, 10, pickH * 0.85);
    }
    ctx.restore();
    ctx.restore();

    // 6. Tapered Jagged Ice-Fracture Cracks + Emerging Snowball during 'impact' phase!
    if (phase === 'impact') {
      const cp = clamp(phaseT / 0.20, 0, 1);
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let i = 0; i < cracks.length; i++) {
        const cr = cracks[i];
        const segCount = cr.pts.length - 1;
        for (let k = 1; k < cr.pts.length; k++) {
          const p0 = cr.pts[k - 1];
          const p1 = cr.pts[k];
          const tx = lerp(p0.x, p1.x, cp);
          const ty = lerp(p0.y, p1.y, cp);
          const taper = 1 - (k - 1) / Math.max(1, segCount);
          const wOuter = Math.max(1.2, cr.width * 1.45 * taper);
          const wInner = Math.max(0.7, cr.width * 0.65 * taper);

          ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
          ctx.lineWidth = wOuter;
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(tx, ty);
          ctx.stroke();

          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = wInner;
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(tx, ty);
          ctx.stroke();
        }
      }
      ctx.restore();

      // Nascent snowball popping out of the avalanche crest!
      if (phaseT > 0.14) {
        const sp = clamp((phaseT - 0.14) / 0.34, 0, 1);
        const sbR = lerp(8, 36, easeOutCubic(sp));
        const sbX = lerp(coreX, w * 0.50, sp);
        const sbY = lerp(coreY + 18, h * 0.50, sp * sp);
        drawCosmicSnowball(ctx, sbX, sbY, sbR, 0.2 * sp);
      }
    }

    // 7. Top Live 5-Decimal Precision HUD (Clean Dark Frosted Pill — zero clutter!)
    const topY = safe.top + 14;
    const hudW = Math.min(w - 36, 266);
    const hudH = 56;
    const hudX = Math.round((w - hudW) * 0.5);
    ctx.save();
    roundRectPath(ctx, hudX, topY, hudW, hudH, 18);
    ctx.fillStyle = 'rgba(7, 15, 32, 0.78)';
    ctx.fill();
    ctx.strokeStyle = proximity > 0.55 ? 'rgba(254, 240, 138, 0.90)' : 'rgba(125, 211, 252, 0.50)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#CBD5E1';
    ctx.font = '700 11px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(phase === 'aim' ? '山体核心角度偏差（无限趋近 0°）' : '已锁定山崩核心偏差', w * 0.5, topY + 16);

    ctx.fillStyle = activeErr < 0.001 ? '#FDE047' : (activeErr < 0.15 ? '#67E8F9' : '#FFFFFF');
    ctx.font = '900 22px "SF Mono", "Menlo", "Consolas", monospace';
    ctx.fillText(formatAngle5(activeErr), w * 0.5, topY + 39);
    ctx.restore();

    // 8. Bottom sleek frosted 1-tap hint pill in Detail aiming state (high contrast over snow!)
    if (!isFeed && phase === 'aim') {
      const hintA = 0.84 + 0.16 * Math.sin(time * 4.4);
      const pillTxt = '轻点屏幕挥镐 · 偏差越近 0° 雪球越爆宇宙';
      ctx.save();
      ctx.globalAlpha = hintA;
      ctx.font = '800 13px "PingFang SC", "Microsoft YaHei", sans-serif';
      const pw = Math.min(w - 28, ctx.measureText(pillTxt).width + 30);
      const ph = 32;
      const py = safe.bottom - ph - 12;
      roundRectPath(ctx, Math.round((w - pw) * 0.5), py, pw, ph, 16);
      ctx.fillStyle = 'rgba(7, 15, 32, 0.72)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.42)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#F8FAFC';
      ctx.fillText(pillTxt, w * 0.5, py + ph * 0.5);
      ctx.restore();
    }
  }

  // -------------------------------------------------------
  // Rolling & Cosmic Settlement Renderer
  // -------------------------------------------------------
  function drawRollAndResult(ctx, w, h, safe) {
    drawRollingWorldBackground(ctx, w, h, curLog10D);

    // Pre-compute top HUD and settlement card vertical bands to guarantee ZERO overlap on any screen height!
    const topY = safe.top + 10;
    const panelW = Math.min(w - 32, 316);
    const panelH = phase === 'result' ? 90 : 94;
    const topBandBottom = topY + panelH;

    const cardH = 164;
    const cardTop = safe.bottom - cardH - 12;
    const midFreeH = Math.max(200, (cleanMode ? safe.bottom - 38 : cardTop) - topBandBottom);

    // Snowball grows visually as scale surges, and fits gracefully inside the middle viewport in settlement!
    const scaleBoost = clamp(curLog10D / 29.0, 0, 1);
    const rawR = clamp(w * lerp(0.16, 0.29, Math.pow(scaleBoost, 0.72)), 56, 118);
    const maxResultR = clamp(midFreeH * 0.275, 58, 102);
    const baseR = phase === 'result' ? Math.min(rawR, maxResultR) : rawR;
    const ballR = phase === 'result'
      ? baseR * (1 + 0.022 * Math.sin(time * 2.4))
      : baseR * (1 + 0.02 * Math.sin(time * 16));
    const ballX = phase === 'result'
      ? w * 0.50
      : w * 0.43 + Math.sin(time * 5.2) * 3;
    const ballY = phase === 'result'
      ? topBandBottom + midFreeH * (cleanMode ? 0.45 : 0.415)
      : h * 0.53 + Math.sin(time * 14) * (curLog10D < 5 ? 3.5 : 1.2);

    // 1. Incoming world objects rushing into snowball during roll (spawned clear of right scale rail!)
    if (phase === 'roll') {
      for (let i = 0; i < incoming.length; i++) {
        const obj = incoming[i];
        const t = obj.t;
        const ox = lerp(w - 58, ballX + ballR * 0.42, easeOutCubic(t));
        const oy = lerp(ballY + h * 0.14 + obj.laneY * h * 0.16, ballY + ballR * 0.25, t);
        const sz = ballR * 0.54 * obj.scale * (1 - t * 0.35);
        ctx.save();
        ctx.globalAlpha = smoothstep(0.0, 0.18, t);
        ctx.translate(ox, oy);
        drawWorldProp(ctx, obj.kind, sz, obj.hue);
        ctx.restore();
      }
    }

    // 2. Snow spray / Cosmic Stardust Wake behind snowball
    if (phase === 'roll') {
      ctx.save();
      ctx.globalCompositeOperation = curLog10D > 7 ? 'lighter' : 'source-over';
      for (let i = 0; i < 8; i++) {
        const p = ((time * 2.4 + i * 0.125) % 1);
        const wx = ballX - ballR * (0.65 + p * 1.65);
        const wy = ballY + ballR * (0.35 - p * 0.55) + Math.sin(i * 2.7) * 14;
        const wr = ballR * (0.24 + p * 0.36);
        ctx.globalAlpha = (1 - p) * (curLog10D > 20 ? 0.45 : 0.65);
        if (curLog10D > 20 && sprGold) {
          ctx.drawImage(sprGold, wx - wr, wy - wr, wr * 2, wr * 2);
        } else if (curLog10D > 7 && sprCyan) {
          ctx.drawImage(sprCyan, wx - wr, wy - wr, wr * 2, wr * 2);
        } else {
          ctx.fillStyle = '#F8FAFC';
          ctx.beginPath();
          ctx.arc(wx, wy, wr * 0.72, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // 3. Draw the Hero Volumetric Cosmic Snowball!
    drawCosmicSnowball(ctx, ballX, ballY, ballR, curLog10D);

    // 4. Relative particles around snowball during roll
    if (particles.length > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < particles.length; i++) {
        const pt = particles[i];
        const a = clamp(1 - pt.life / pt.maxLife, 0, 1);
        ctx.globalAlpha = a;
        const px = phase === 'roll' ? ballX + pt.x : pt.x;
        const py = phase === 'roll' ? ballY + pt.y : pt.y;
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(px, py, pt.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 5. Settlement Scale-Comparison Showcase Pill (centered cleanly BELOW snowball & ABOVE card — ZERO overlap!)
    const refMs = getSurpassedMilestone(curLog10D);
    if (phase === 'result' && refMs) {
      const ratio = Math.pow(10, curLog10D - refMs.logD);
      const ratioTxt = ratio >= 1000 ? `${Math.round(ratio).toLocaleString('en-US')}×`
        : (ratio >= 10 ? `${ratio.toFixed(1)}×` : `${ratio.toFixed(2)}×`);

      const lowerLimit = cleanMode ? (safe.bottom - 52) : (cardTop - 10);
      const pillH = 42;
      const ballClearBottom = ballY + ballR + 24;
      const pillCenterY = clamp(
        (ballClearBottom + lowerLimit) * 0.5,
        ballClearBottom + pillH * 0.5,
        lowerLimit - pillH * 0.5,
      );

      const labelTxt = `参照物：${refMs.label} (${refMs.sizeStr})`;
      const ratioLine = `雪球直径 = ${ratioTxt} ${refMs.label}`;
      ctx.save();
      ctx.font = '800 11.5px "PingFang SC", "Microsoft YaHei", sans-serif';
      const wLabel = ctx.measureText(labelTxt).width;
      ctx.font = '900 12px "SF Mono", "Menlo", "PingFang SC", monospace';
      const wRatio = ctx.measureText(ratioLine).width;
      const pillW = Math.min(w - 28, Math.max(232, 48 + Math.max(wLabel, wRatio) + 22));
      const pillX = Math.round((w - pillW) * 0.5);
      const pillY = Math.round(pillCenterY - pillH * 0.5);

      roundRectPath(ctx, pillX, pillY, pillW, pillH, 21);
      ctx.fillStyle = curLog10D >= 26.94 ? 'rgba(20, 12, 46, 0.84)' : 'rgba(8, 16, 36, 0.82)';
      ctx.fill();
      ctx.strokeStyle = curLog10D >= 26.94 ? 'rgba(254, 240, 138, 0.78)' : 'rgba(125, 211, 252, 0.55)';
      ctx.lineWidth = 1.3;
      ctx.stroke();

      // Miniature rendered reference icon on left side of pill
      ctx.save();
      ctx.translate(pillX + 26, pillCenterY + 11);
      drawWorldProp(ctx, refMs.kind, 22, 0.72);
      ctx.restore();

      // Crisp 2-line scale readout on right
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = '800 11.5px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillStyle = '#E2E8F0';
      ctx.fillText(labelTxt, pillX + 48, pillCenterY - 8);

      ctx.font = '900 12px "SF Mono", "Menlo", "PingFang SC", monospace';
      ctx.fillStyle = curLog10D >= 26.94 ? '#FDE047' : '#38BDF8';
      ctx.fillText(ratioLine, pillX + 48, pillCenterY + 9);
      ctx.restore();
    }

    // 6. Top Hero Live Diameter Counter (always crystal clear — even in Pure Screenshot mode!)
    const fmt = formatDiameter(curLog10D);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const panelX = Math.round((w - panelW) * 0.5);
    roundRectPath(ctx, panelX, topY, panelW, panelH, 20);
    ctx.fillStyle = curLog10D >= 26.94 ? 'rgba(20, 12, 46, 0.80)' : 'rgba(7, 15, 34, 0.76)';
    ctx.fill();
    ctx.strokeStyle = curLog10D >= 26.94 ? 'rgba(254, 240, 138, 0.88)' : 'rgba(125, 211, 252, 0.48)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.font = '800 11.5px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillStyle = curLog10D >= 26.94 ? '#FDE047' : '#93C5FD';
    ctx.fillText(curLog10D >= 26.94 ? '🌌 当前雪球直径（已超出可观测宇宙！）' : '❄️ 当前雪球直径', w * 0.5, topY + 17);

    // HUGE kinetic diameter number + unit
    const valStr = `${fmt.val} ${fmt.unit}`;
    const fittedPx = valStr.length > 13 ? 23 : (valStr.length > 10 ? 27 : 32);
    ctx.font = `900 ${fittedPx}px "SF Mono", "PingFang SC", system-ui, sans-serif`;
    ctx.fillStyle = curLog10D >= 26.94 ? '#FEF08A' : '#FFFFFF';
    ctx.fillText(valStr, w * 0.5, topY + 48);

    // Exact 5-decimal precision pill at bottom of top HUD
    ctx.font = '800 12px "SF Mono", "Menlo", monospace';
    ctx.fillStyle = struckAngleErr < 0.001 ? '#FDE047' : '#7DD3FC';
    ctx.fillText(`核心角度偏差 ${formatAngle5(struckAngleErr)}`, w * 0.5, topY + 75);
    ctx.restore();

    // 7. Milestone Pop Toast (during roll)
    if (phase === 'roll' && milestoneToast) {
      const mp = milestoneToast.life / milestoneToast.maxLife;
      const sc = mp < 0.18 ? easeOutBack(mp / 0.18) : 1.0;
      const al = mp > 0.72 ? (1 - (mp - 0.72) / 0.28) : 1.0;
      const ty = topY + panelH + 22;
      ctx.save();
      ctx.globalAlpha = clamp(al, 0, 1);
      ctx.translate(w * 0.5, ty);
      ctx.scale(sc, sc);
      const txt = `⚡ 已吞没 ${milestoneToast.label} (${milestoneToast.sizeStr})`;
      ctx.font = '800 13px "PingFang SC", "Microsoft YaHei", sans-serif';
      const tw = Math.min(w - 40, ctx.measureText(txt).width + 28);
      roundRectPath(ctx, -tw * 0.5, -15, tw, 30, 15);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.fill();
      ctx.strokeStyle = milestoneToast.color;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = milestoneToast.color;
      ctx.fillText(txt, 0, 0);
      ctx.restore();
    }

    // 8. Sleek Right-Side Cosmic Scale Ladder inside a slim frosted dark capsule (high contrast on bright snow & space!)
    if (phase === 'roll') {
      const rx = safe.right - 12;
      const ry0 = topY + panelH + 46;
      const ry1 = safe.bottom - 48;
      if (ry1 - ry0 > 140) {
        ctx.save();
        // Slim frosted glass capsule backing so labels NEVER fade on sunlit snow
        roundRectPath(ctx, rx - 46, ry0 - 12, 54, (ry1 - ry0) + 24, 14);
        ctx.fillStyle = 'rgba(6, 13, 28, 0.56)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.22)';
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(rx, ry1);
        ctx.lineTo(rx, ry0);
        ctx.stroke();

        const prog = clamp(curLog10D / 29.0, 0, 1);
        const fillY = lerp(ry1, ry0, prog);
        ctx.strokeStyle = curLog10D >= 26.94 ? '#FDE047' : '#38BDF8';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(rx, ry1);
        ctx.lineTo(rx, fillY);
        ctx.stroke();

        ctx.font = '700 9.5px "PingFang SC", "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        for (let i = 0; i < RAIL_STOPS.length; i++) {
          const st = RAIL_STOPS[i];
          const sy = lerp(ry1, ry0, clamp(st.logD / 29.0, 0, 1));
          const hit = curLog10D >= st.logD;
          ctx.fillStyle = hit ? '#FEF08A' : 'rgba(226, 232, 240, 0.62)';
          ctx.beginPath();
          ctx.arc(rx, sy, hit ? 3.8 : 2.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillText(st.tag, rx - 8, sy);
        }
        ctx.restore();
      }
    }

    // 9. Settlement Glass Card (hidden in Pure Screenshot mode!)
    if (phase === 'result' && !cleanMode) {
      const enter = easeOutCubic(clamp(phaseT / 0.35, 0, 1));
      const rank = getTierRank(struckAngleErr, curLog10D);
      const cardW = Math.min(w - 28, 336);
      const cardX = Math.round((w - cardW) * 0.5);
      const cardY = Math.round(cardTop + (1 - enter) * 32);

      ctx.save();
      ctx.globalAlpha = enter;
      roundRectPath(ctx, cardX, cardY, cardW, cardH, 22);
      ctx.fillStyle = 'rgba(8, 14, 30, 0.88)';
      ctx.fill();
      ctx.strokeStyle = curLog10D >= 26.94 ? 'rgba(254, 240, 138, 0.78)' : 'rgba(125, 211, 252, 0.42)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 18px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillStyle = rank.color;
      ctx.fillText(rank.title, w * 0.5, cardY + 26);

      const bestFmt = best.bestLogD != null ? formatDiameter(best.bestLogD) : fmt;
      const bestAngStr = best.bestAngle != null ? formatAngle5(best.bestAngle) : formatAngle5(struckAngleErr);
      ctx.font = '700 11.5px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillStyle = '#CBD5E1';
      ctx.fillText(
        isNewBest
          ? `🏆 新纪录！历史极限偏差 ${bestAngStr} · 最大 ${bestFmt.val} ${bestFmt.unit}`
          : `历史最佳偏差 ${bestAngStr} · 最大直径 ${bestFmt.val} ${bestFmt.unit}`,
        w * 0.5,
        cardY + 54,
      );

      const obsRatio = Math.pow(10, curLog10D - Math.log10(OBS_UNIVERSE_M));
      const flavor = curLog10D >= 26.944
        ? `已滚出可观测宇宙外！相当于 ${obsRatio >= 100 ? Math.round(obsRatio).toLocaleString('en-US') : obsRatio.toFixed(2)} 个宇宙直径`
        : `已碾过「${refMs.label}」· 偏差越逼近 0.00001° 越能滚爆宇宙`;
      ctx.font = '700 11px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillStyle = curLog10D >= 26.944 ? '#FDE68A' : '#94A3B8';
      ctx.fillText(flavor, w * 0.5, cardY + 78);

      const gap = 10;
      const innerW = cardW - 28;
      const btnH = 44;
      const btnY = cardY + cardH - btnH - 16;
      const retryW = Math.round(innerW * 0.60);
      const cleanW = innerW - retryW - gap;
      retryBtnRect = { x: cardX + 14, y: btnY, w: retryW, h: btnH };
      cleanBtnRect = { x: cardX + 14 + retryW + gap, y: btnY, w: cleanW, h: btnH };

      drawPillButton(ctx, retryBtnRect, '⛏️ 再来一镐', {
        bg: curLog10D >= 26.944 ? '#D97706' : '#0284C7',
        text: '#FFFFFF',
        border: 'rgba(254, 249, 195, 0.85)',
        fontSize: 15.5,
        radius: 22,
        shimmer: time,
      });
      drawPillButton(ctx, cleanBtnRect, '纯净截图', {
        bg: 'rgba(30, 41, 59, 0.92)',
        text: '#E2E8F0',
        border: 'rgba(148, 163, 184, 0.55)',
        fontSize: 13.5,
        radius: 22,
      });
      ctx.restore();
    } else if (phase === 'result' && cleanMode) {
      ctx.save();
      ctx.globalAlpha = 0.55;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '700 11px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillStyle = '#E2E8F0';
      ctx.fillText('轻点任意处返回操作', w * 0.5, safe.bottom - 14);
      ctx.restore();
    }
  }

  let lastW = 390;
  let lastH = 720;

  function draw(ctx, w, h, safe) {
    lastW = w;
    lastH = h;
    ctx.save();
    if (shakeX !== 0 || shakeY !== 0) ctx.translate(shakeX, shakeY);

    if (phase === 'aim' || phase === 'impact') {
      drawAimAndImpact(ctx, w, h, safe);
      if (particles.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < particles.length; i++) {
          const pt = particles[i];
          const a = clamp(1 - pt.life / pt.maxLife, 0, 1);
          ctx.globalAlpha = a;
          ctx.fillStyle = pt.color;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    } else {
      drawRollAndResult(ctx, w, h, safe);
    }

    if (flashAlpha > 0.01) {
      ctx.save();
      ctx.fillStyle = flashColor;
      ctx.globalAlpha = flashAlpha;
      ctx.fillRect(-20, -20, w + 40, h + 40);
      ctx.restore();
    }

    ctx.restore();
  }

  function pointer(type, pt, bridge) {
    if (type !== 'pointerdown') return;
    audio.unlock();
    if (phase === 'aim') {
      triggerStrike(lastW, lastH);
      return;
    }
    if (phase === 'roll') {
      if (phaseT > 1.1) {
        phaseT = Math.min(rollDuration, phaseT + rollDuration * 0.28);
      }
      return;
    }
    if (phase === 'result') {
      if (cleanMode) {
        cleanMode = false;
        return;
      }
      if (retryBtnRect && hitRect(pt, retryBtnRect)) {
        resetToAim();
        return;
      }
      if (cleanBtnRect && hitRect(pt, cleanBtnRect)) {
        cleanMode = true;
        return;
      }
      if (phaseT > 0.6) {
        resetToAim();
      }
    }
  }

  // Deterministic QA hooks for multi-tier automated verification
  const qaApi = {
    getState: () => ({
      isFeed,
      phase,
      phaseT: Number(phaseT.toFixed(3)),
      liveAngleErr: formatAngle5(liveAngleErr),
      struckAngleErr: formatAngle5(struckAngleErr),
      curLog10D: Number(curLog10D.toFixed(3)),
      targetLog10D: Number(targetLog10D.toFixed(3)),
      diameter: formatDiameter(curLog10D),
      universeShattered,
      cleanMode,
      imagesReady: !!(imgs.mountain?.complete && imgs.pick?.complete && imgs.cosmos?.complete),
    }),
    _testStrikeAngle: (deg) => {
      resetToAim();
      triggerStrike(lastW, lastH, deg);
    },
    _testSeekRoll: (frac01) => {
      if (phase === 'impact') {
        phase = 'roll';
        phaseT = 0;
      }
      if (phase === 'roll') {
        const targetT = clamp(frac01, 0, 1) * rollDuration;
        const dt = 0.04;
        while (phase === 'roll' && phaseT < targetT) {
          update(dt);
        }
      }
    },
    _testSetClean: (v) => {
      cleanMode = !!v;
    },
    _testFreezeAim: (freeze, deg = 0.0) => {
      testFreezeAim = !!freeze;
      swingPhase = Math.asin(clamp(deg / MAX_SWING_DEG, -0.999, 0.999));
      liveRawDeg = Math.sin(swingPhase) * MAX_SWING_DEG;
      liveAngleErr = computeAsymptoticAngleDeg(Math.abs(liveRawDeg), swingPhase, performance.now());
    },
    _testReset: () => {
      testFreezeAim = false;
      resetToAim();
    },
  };

  if (typeof window !== 'undefined') {
    window.__COSMIC_SNOWBALL_QA__ = qaApi;
  }

  return {
    isPlayable: () => !!(imgs.mountain && imgs.mountain.complete && imgs.mountain.naturalWidth > 0),
    activate() {
      if (typeof window !== 'undefined') window.__COSMIC_SNOWBALL_QA__ = qaApi;
      if (isFeed) resetToAim();
    },
    deactivate() {
      audio.stopRoll();
    },
    pause() {
      audio.stopRoll();
    },
    restart() {
      resetToAim();
    },
    unlockAudio: () => audio.unlock(),
    playStrikePreview: () => audio.play('strike', 0.72, 1.0),
    update,
    pointer,
    draw,
    destroy() {
      destroyed = true;
      audio.stopRoll();
    },
  };
}
