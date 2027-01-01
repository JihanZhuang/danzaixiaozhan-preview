import {
  drawPillButton,
  drawBadge,
  fillFittedText,
  roundRectPath,
  hitRect,
  createJuice,
  setCtxLogicalSize,
} from '../../shared/canvas-ui.js';

const STORAGE_KEY = 'rocket_boost_earth_to_cosmos_v7';
const ASSET_VER = '20261231r7';

// =========================================================================
// 20 Curated Pure-Integer km Landmarks + INFINITE Parallel Universes!
// Every single altitude & speed is rendered as a PURE FULL INTEGER in `km`
// (ZERO decimals, ZERO `万亿`, ZERO scientific notation `×10ⁿ`!).
// =========================================================================
const LANDMARKS_RAW = [
  { alt: 0, id: 'pad', name: '滨海发射台', short: '发射台', badge: '滨海发射台', col: '#BAE6FD', drawKind: null, poster: 'assets/launchpad_bg.jpg' },
  { alt: 1000, id: 'burj', name: '哈利法塔', short: '哈利法塔', badge: '已超哈利法塔', col: '#FDE047', drawKind: 'burj', poster: 'assets/poster_burj.jpg' },
  { alt: 4000, id: 'fuji', name: '富士山', short: '富士山', badge: '已超富士山', col: '#E0F2FE', drawKind: 'fuji', poster: 'assets/poster_fuji.jpg' },
  { alt: 9000, id: 'everest', name: '珠穆朗玛峰', short: '珠穆朗玛峰', badge: '已超珠穆朗玛峰', col: '#FDE047', drawKind: 'everest', poster: 'assets/poster_everest.jpg' },
  { alt: 12000, id: 'jet', name: '民航客机', short: '民航客机', badge: '已超民航客机', col: '#93C5FD', drawKind: 'jet', poster: 'assets/poster_jet.jpg' },
  { alt: 39000, id: 'balloon', name: '平流层极限', short: '平流层极限', badge: '已超平流层', col: '#A5B4FC', drawKind: 'balloon', poster: 'assets/poster_jet.jpg' },
  { alt: 100000, id: 'karman', name: '卡门线', short: '卡门线', badge: '已破卡门线', col: '#38BDF8', drawKind: 'karman', poster: 'assets/poster_tiangong.jpg' },
  { alt: 400000, id: 'tiangong', name: '天宫空间站', short: '天宫空间站', badge: '已超天宫站', col: '#67E8F9', drawKind: 'station', poster: 'assets/poster_tiangong.jpg' },
  { alt: 3.5786e7, id: 'geo', name: '同步卫星轨道', short: '同步轨道', badge: '已超同步轨道', col: '#A7F3D0', drawKind: 'sat', poster: 'assets/poster_tiangong.jpg' },
  { alt: 3.844e8, id: 'moon', name: '月球', short: '月球', badge: '已超月球', col: '#FEF08A', drawKind: 'moon', poster: 'assets/poster_moon.jpg' },
  { alt: 2.25e11, id: 'mars', name: '火星', short: '火星', badge: '已超火星', col: '#FB923C', drawKind: 'mars', poster: 'assets/poster_mars.jpg' },
  { alt: 1.43e12, id: 'saturn', name: '土星光环', short: '土星光环', badge: '已超土星光环', col: '#FDE047', drawKind: 'saturn', poster: 'assets/poster_saturn.jpg' },
  { alt: 2.4e13, id: 'solar', name: '太阳系', short: '太阳系', badge: '已出太阳系', col: '#C084FC', drawKind: 'star', poster: 'assets/cosmos_bg.jpg' },
  { alt: 1.5e15, id: 'oort', name: '奥尔特星云', short: '奥尔特星云', badge: '已穿奥尔特星云', col: '#7DD3FC', drawKind: 'nebula', poster: 'assets/cosmos_bg.jpg' },
  { alt: 4.0e16, id: 'proxima', name: '比邻星', short: '比邻星', badge: '已超比邻星', col: '#FCA5A5', drawKind: 'star', poster: 'assets/cosmos_bg.jpg' },
  { alt: 1.27e19, id: 'orion', name: '猎户座星云', short: '猎户座星云', badge: '已穿猎户座星云', col: '#F472B6', drawKind: 'nebula', poster: 'assets/poster_galaxy.jpg' },
  { alt: 9.9e20, id: 'milky', name: '银河系', short: '银河系', badge: '已跨银河系', col: '#E879F9', drawKind: 'galaxy', poster: 'assets/poster_galaxy.jpg' },
  { alt: 2.4e22, id: 'andromeda', name: '仙女座星系', short: '仙女座星系', badge: '已超仙女座星系', col: '#A78BFA', drawKind: 'galaxy', poster: 'assets/poster_galaxy.jpg' },
  { alt: 4.9e24, id: 'laniakea', name: '拉尼亚凯亚超星系团', short: '拉尼亚凯亚', badge: '已破超星系团', col: '#67E8F9', drawKind: 'galaxy', poster: 'assets/poster_galaxy.jpg' },
  { alt: 4.4e26, id: 'observable', name: '可观测宇宙边界', short: '可观测宇宙', badge: '已破可观测宇宙', col: '#FDE047', drawKind: 'multiverse', poster: 'assets/poster_multiverse.jpg' },
];

const LANDMARKS = LANDMARKS_RAW.map((lm, idx) => ({
  ...lm,
  idx,
  altLog: lm.alt > 0 ? Math.log10(lm.alt) : -Infinity,
}));

const OBS_UNIV_LOG = LANDMARKS[LANDMARKS.length - 1].altLog; // log10(4.4e26) ≈ 26.64345
const MULTIVERSE_STEP_LOG = 2; // Every ×100 distance beyond Observable Universe unlocks the next Parallel Universe!
const MULTIVERSE_COLS = ['#E879F9', '#67E8F9', '#FDE047', '#34D399', '#F472B6', '#A78BFA'];

function makeMultiverseLandmark(n) {
  const tier = Math.max(1, Math.floor(n));
  const altLog = OBS_UNIV_LOG + tier * MULTIVERSE_STEP_LOG;
  return {
    alt: altLog < 300 ? Math.pow(10, altLog) : Infinity,
    altLog,
    idx: LANDMARKS.length - 1 + tier,
    id: `multiverse_${tier}`,
    name: `第 ${tier} 重平行宇宙`,
    short: `第${tier}重宇宙`,
    badge: `已破第${tier}重宇宙`,
    col: MULTIVERSE_COLS[(tier - 1) % MULTIVERSE_COLS.length],
    drawKind: 'multiverse',
    poster: 'assets/poster_multiverse.jpg',
  };
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function getLog10(val, extraLog10 = 0) {
  if (!Number.isFinite(val) || val <= 0) return -Infinity;
  return Math.log10(val) + extraLog10;
}

function addCommasToDigits(digitStr) {
  return digitStr.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

// Pure full-integer formatter from log10(km) — NEVER decimals, NEVER `万亿`, NEVER scientific notation!
function buildFullIntKmString(kmLog, exactMeters = null, rollingSeed = null) {
  if (!Number.isFinite(kmLog) || kmLog < 0) return '0';
  // Exact JS integer path up to 9,000,000,000,000,000 km (< 10^15 km)
  if (kmLog < 15) {
    const kmVal = exactMeters !== null && Number.isFinite(exactMeters) ? exactMeters / 1000 : Math.pow(10, kmLog);
    if (!Number.isFinite(kmVal) || kmVal < 1) return '0';
    return addCommasToDigits(String(Math.floor(kmVal)));
  }

  // Arbitrary-length full integer string (16 digits -> 100+ digits!)
  const exp = Math.floor(kmLog);
  const totalDigits = exp + 1;
  const mant = Math.pow(10, kmLog - exp); // [1.0, 10.0)
  // Extract top 13 clean significant digits (rounded cleanly when fixed threshold)
  const sigCount = Math.min(totalDigits, rollingSeed === null ? 6 : 13);
  const scaled = Math.round(mant * Math.pow(10, sigCount - 1));
  let head = String(scaled);
  let targetLen = totalDigits;
  if (head.length > sigCount) {
    head = head.slice(0, sigCount);
    targetLen += 1;
  }

  const remain = Math.max(0, targetLen - head.length);
  let tail = '';
  if (remain > 0) {
    if (rollingSeed === null) {
      // Exact clean trailing zeros for fixed landmark thresholds (e.g. 990,000,000,000,000,000)
      tail = '0'.repeat(remain);
    } else {
      // Deterministic lively odometer trailing digits for live climbing / locked peak!
      let s = ((rollingSeed | 0) ^ (targetLen * 2654435761)) >>> 0;
      const chars = new Array(remain);
      for (let i = 0; i < remain; i++) {
        s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
        chars[i] = String((s >>> 24) % 10);
      }
      tail = chars.join('');
    }
  }
  return addCommasToDigits(head + tail);
}

// Strictly pure full-integer `km` formatter (ZERO decimals, ZERO scientific notation!).
export function formatAltitudeByLog(totalLogM, exactMeters = null, rollingSeed = null) {
  if (!Number.isFinite(totalLogM)) return '0 km';
  const kmLog = totalLogM - 3;
  return `${buildFullIntKmString(kmLog, exactMeters, rollingSeed)} km`;
}

export function formatAltitude(meters, extraLog10 = 0, rollingSeed = null) {
  if (!Number.isFinite(meters) || meters < 1000 && extraLog10 === 0) return '0 km';
  const totalLogM = Math.log10(meters) + extraLog10;
  return formatAltitudeByLog(totalLogM, extraLog10 === 0 ? meters : null, rollingSeed);
}

function formatVertSpeed(vy, extraLog10 = 0, rollingSeed = null) {
  const absV = Math.abs(vy);
  const sign = vy >= 0 ? '↑ +' : '↓ -';
  if (!Number.isFinite(absV) || (extraLog10 === 0 && absV < 1000)) return `${sign}0 km/s`;
  const kmLog = Math.log10(absV) + extraLog10 - 3;
  return `${sign}${buildFullIntKmString(kmLog, extraLog10 === 0 ? absV : null, rollingSeed)} km/s`;
}

// Cleanly split long full-integer strings at comma boundaries so 18-40+ digit numbers
// stay monumental and crisp on 390px mobile HUDs and share posters!
function splitIntegerLines(fullText, maxCharsPerLine = 18) {
  if (fullText.length <= maxCharsPerLine) return [fullText];
  const suffixIdx = fullText.lastIndexOf(' ');
  const numPart = suffixIdx > 0 ? fullText.slice(0, suffixIdx) : fullText;
  const unitPart = suffixIdx > 0 ? fullText.slice(suffixIdx) : '';
  const groups = numPart.split(',');
  const lineCount = Math.min(3, Math.ceil(fullText.length / maxCharsPerLine));
  const groupsPerLine = Math.ceil(groups.length / lineCount);
  const lines = [];
  for (let i = 0; i < groups.length; i += groupsPerLine) {
    const slice = groups.slice(i, i + groupsPerLine).join(',');
    const isLast = i + groupsPerLine >= groups.length;
    lines.push(isLast ? `${slice}${unitPart}` : `${slice},`);
  }
  return lines;
}

// Always returns a valid non-null `next` milestone — even at 10^10000 km!
function getLandmarkInfo(alt, extraLog10 = 0) {
  const curLog = getLog10(alt, extraLog10);
  if (!Number.isFinite(curLog)) {
    return { cur: LANDMARKS[0], next: LANDMARKS[1], curIdx: 0 };
  }
  if (curLog >= OBS_UNIV_LOG - 1e-9) {
    const tier = Math.floor((curLog - OBS_UNIV_LOG + 1e-9) / MULTIVERSE_STEP_LOG);
    if (tier <= 0) {
      return {
        cur: LANDMARKS[LANDMARKS.length - 1],
        next: makeMultiverseLandmark(1),
        curIdx: LANDMARKS.length - 1,
      };
    }
    return {
      cur: makeMultiverseLandmark(tier),
      next: makeMultiverseLandmark(tier + 1),
      curIdx: LANDMARKS.length - 1 + tier,
    };
  }
  let cur = LANDMARKS[0];
  let next = LANDMARKS[1];
  let curIdx = 0;
  for (let i = 0; i < LANDMARKS.length; i++) {
    if (curLog >= LANDMARKS[i].altLog - 1e-9) {
      cur = LANDMARKS[i];
      curIdx = i;
      next = LANDMARKS[i + 1] || makeMultiverseLandmark(1);
    }
  }
  return { cur, next, curIdx };
}

function getLandmarkProgress(alt, extraLog10, cur, next) {
  if (!next) return 1;
  const curLog = getLog10(alt, extraLog10);
  if (!Number.isFinite(curLog)) return 0;
  if (cur.alt <= 0) {
    return clamp(extraLog10 === 0 ? alt / next.alt : 1, 0, 1);
  }
  const span = Math.max(0.05, next.altLog - cur.altLog);
  return clamp((curLog - cur.altLog) / span, 0, 1);
}

// =========================================================================
// Smooth Continuous Time-Accelerating Physics (v7)
// ZERO abrupt tier jumps! Velocity ramps up smoothly per unit time during
// every active burn, and scales gracefully from 1 km to infinite cosmos!
// =========================================================================
function getSmoothPhysics(alt, extraLog10 = 0) {
  const ref = extraLog10 === 0 ? Math.max(2100, alt) : Math.max(1e-6, alt);
  const logR = extraLog10 === 0 ? Math.log10(ref) : Math.log10(ref) + extraLog10;
  const accelRatio = 0.42 + clamp((logR - 3.0) * 0.024, 0, 0.42);
  const kickRatio = 0.50 + clamp((logR - 3.0) * 0.018, 0, 0.32);
  return {
    coastGravity: ref * 0.34,
    kickVel: ref * kickRatio,
    baseAccel: ref * accelRatio,
  };
}

// Difficulty-Scaled Afterburner Duration:
// The later & harder the timing dial gets, the LONGER each successful burn blazes!
// Lv.1 PERFECT = 0.80s -> Lv.10 = 2.06s -> Lv.20+ = 3.46~3.80s!
function getBurnDuration(level, grade) {
  const d = Math.max(0, level - 1);
  if (grade === 'PERFECT') return Math.min(3.8, 0.80 + d * 0.14);
  if (grade === 'GREAT') return Math.min(3.0, 0.65 + d * 0.105);
  return Math.min(2.2, 0.52 + d * 0.075);
}

// Gentle Progressive Difficulty Curve (preserved from v3/v4)
function getDifficultyConfig(level, sweetOffset = 0) {
  if (level <= 1) {
    return {
      speed: 0.86,
      perfectHalf: 0.16,
      greatHalf: 0.45,
      goodHalf: 1.01, // Launchpad tap 1 always lifts off cleanly!
      center: 0,
    };
  }
  const s = level - 1;
  const speed = Math.min(2.55, 0.90 + (s - 1) * 0.062);
  const perfectHalf = Math.max(0.052, 0.135 - (s - 1) * 0.004);
  const greatHalf = Math.max(0.105, 0.27 - (s - 1) * 0.008);
  const goodHalf = Math.max(0.18, 0.42 - (s - 1) * 0.011);
  const maxCenter = Math.max(0.32, 0.94 - goodHalf);
  const center = clamp(sweetOffset, -maxCenter, maxCenter);
  return {
    speed,
    perfectHalf,
    greatHalf,
    goodHalf,
    center,
  };
}

function loadRecord() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      return {
        bestAlt: Number(p.bestAlt) || 0,
        bestExp: Number(p.bestExp) || 0,
        bestLog: Number.isFinite(Number(p.bestLog)) ? Number(p.bestLog) : -Infinity,
      };
    }
  } catch (_) {}
  return { bestAlt: 0, bestExp: 0, bestLog: -Infinity };
}

function saveRecord(rec) {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        bestAlt: Number.isFinite(rec.bestAlt) ? rec.bestAlt : 0,
        bestExp: rec.bestExp || 0,
        bestLog: Number.isFinite(rec.bestLog) ? rec.bestLog : -Infinity,
      }),
    );
  } catch (_) {}
}

// ---------- Safe Mobile Haptic Pulse ----------
function triggerHaptic(pattern) {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch (_) {}
}

// ---------- Async-Decoded Image Cache (Zero Main-Thread Decode Stutter!) ----------
const IMG_CACHE = new Map();
function loadImg(url, onReady) {
  const c = IMG_CACHE.get(url);
  if (c) {
    if (c.ready && onReady) onReady(c.img);
    else if (onReady) c.cbs.push(onReady);
    return c.img;
  }
  const img = new Image();
  img.decoding = 'async';
  const entry = { img, ready: false, cbs: onReady ? [onReady] : [] };
  IMG_CACHE.set(url, entry);
  const finish = () => {
    if (entry.ready) return;
    entry.ready = true;
    img.__decodedReady = true;
    const list = entry.cbs.splice(0);
    for (const fn of list) {
      try {
        fn(img);
      } catch (_) {}
    }
  };
  img.onload = () => {
    if (typeof img.decode === 'function') {
      img.decode().then(finish, finish);
    } else {
      finish();
    }
  };
  img.src = url;
  return img;
}

function isImgReady(img) {
  return !!(img && (img.__decodedReady || (img.complete && img.naturalWidth > 0)));
}

// ---------- Pre-Baked Offscreen Puff Sprites (Eliminates 120+ Gradients/Frame!) ----------
function makeSoftPuffCanvas(stops, sz = 64) {
  if (typeof document === 'undefined') return null;
  const cv = document.createElement('canvas');
  cv.width = sz;
  cv.height = sz;
  const c = cv.getContext('2d');
  if (!c) return null;
  const r = sz * 0.5;
  const g = c.createRadialGradient(r, r, 0, r, r, r);
  for (const [offset, col] of stops) g.addColorStop(offset, col);
  c.fillStyle = g;
  c.fillRect(0, 0, sz, sz);
  return cv;
}

let PUFF_SPRITES = null;
function getPuffSprites() {
  if (PUFF_SPRITES) return PUFF_SPRITES;
  PUFF_SPRITES = {
    cyan: makeSoftPuffCanvas([
      [0, 'rgba(224, 242, 254, 0.98)'],
      [0.35, 'rgba(103, 232, 249, 0.78)'],
      [1, 'rgba(56, 189, 248, 0)'],
    ]),
    fire: makeSoftPuffCanvas([
      [0, 'rgba(254, 240, 138, 0.98)'],
      [0.42, 'rgba(249, 115, 22, 0.76)'],
      [1, 'rgba(220, 38, 38, 0)'],
    ]),
    gold: makeSoftPuffCanvas([
      [0, 'rgba(255, 251, 235, 1)'],
      [0.40, 'rgba(253, 224, 71, 0.80)'],
      [1, 'rgba(245, 158, 11, 0)'],
    ]),
    smoke: makeSoftPuffCanvas([
      [0, 'rgba(100, 116, 139, 0.85)'],
      [0.48, 'rgba(51, 65, 85, 0.56)'],
      [1, 'rgba(15, 23, 42, 0)'],
    ]),
    emberSmoke: makeSoftPuffCanvas([
      [0, 'rgba(251, 146, 60, 0.82)'],
      [0.46, 'rgba(124, 45, 18, 0.48)'],
      [1, 'rgba(15, 23, 42, 0)'],
    ]),
    steam: makeSoftPuffCanvas([
      [0, 'rgba(255, 255, 255, 0.92)'],
      [0.52, 'rgba(224, 242, 254, 0.52)'],
      [1, 'rgba(186, 230, 253, 0)'],
    ]),
  };
  return PUFF_SPRITES;
}

// ---------- Instant Pixel-Matched Vector Rocket Fallback (0ms First Frame!) ----------
function drawFallbackRocket(ctx, w, h) {
  ctx.save();
  const bodyW = w * 0.42;
  const bodyH = h * 0.76;
  const noseY = -h * 0.48;
  const baseY = h * 0.36;

  // Twin side strap-on boosters
  for (const side of [-1, 1]) {
    const bx = side * w * 0.27;
    const bw = w * 0.19;
    const bTop = -h * 0.08;
    const bBot = baseY + h * 0.06;
    ctx.fillStyle = '#E2E8F0';
    roundRectPath(ctx, bx - bw * 0.5, bTop, bw, bBot - bTop, bw * 0.48);
    ctx.fill();
    ctx.fillStyle = '#EA580C';
    ctx.beginPath();
    ctx.moveTo(bx - bw * 0.48, bTop + 10);
    ctx.quadraticCurveTo(bx, bTop - 10, bx + bw * 0.48, bTop + 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#334155';
    ctx.fillRect(bx - bw * 0.36, bBot - 3, bw * 0.72, 6);
  }

  // Swept aerodynamic tail fins
  ctx.fillStyle = '#DC2626';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * bodyW * 0.44, baseY - 22);
    ctx.lineTo(side * w * 0.46, baseY + 12);
    ctx.lineTo(side * bodyW * 0.44, baseY + 8);
    ctx.closePath();
    ctx.fill();
  }

  // Main aerospace fuselage with metallic gradient
  const fg = ctx.createLinearGradient(-bodyW * 0.5, 0, bodyW * 0.5, 0);
  fg.addColorStop(0, '#CBD5E1');
  fg.addColorStop(0.35, '#FFFFFF');
  fg.addColorStop(0.75, '#E2E8F0');
  fg.addColorStop(1, '#64748B');
  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.moveTo(0, noseY);
  ctx.quadraticCurveTo(bodyW * 0.55, noseY + bodyH * 0.24, bodyW * 0.5, baseY);
  ctx.lineTo(-bodyW * 0.5, baseY);
  ctx.quadraticCurveTo(-bodyW * 0.55, noseY + bodyH * 0.24, 0, noseY);
  ctx.closePath();
  ctx.fill();

  // Nose fairing tip & cockpit band
  ctx.fillStyle = '#DC2626';
  ctx.beginPath();
  ctx.moveTo(0, noseY);
  ctx.quadraticCurveTo(bodyW * 0.28, noseY + 14, bodyW * 0.33, noseY + 28);
  ctx.lineTo(-bodyW * 0.33, noseY + 28);
  ctx.quadraticCurveTo(-bodyW * 0.28, noseY + 14, 0, noseY);
  ctx.closePath();
  ctx.fill();

  // Cyan illuminated orbital viewport
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.arc(0, -h * 0.14, bodyW * 0.26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#38BDF8';
  ctx.beginPath();
  ctx.arc(0, -h * 0.14, bodyW * 0.19, 0, Math.PI * 2);
  ctx.fill();

  // Main engine bell nozzle
  ctx.fillStyle = '#1E293B';
  ctx.beginPath();
  ctx.moveTo(-bodyW * 0.32, baseY);
  ctx.lineTo(bodyW * 0.32, baseY);
  ctx.lineTo(bodyW * 0.42, baseY + 12);
  ctx.lineTo(-bodyW * 0.42, baseY + 12);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// ---------- Synthesized Aerospace Arcade Audio Engine (v5) ----------
const PENTATONIC_SCALE = [
  261.63, 293.66, 329.63, 392.0, 440.0,
  523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66,
];

function createRocketAudio() {
  let ctx = null;
  let noiseBuf = null;
  let muted = false;
  let unlocked = false;

  function ensure(requireUnlock = false) {
    if (muted) return null;
    if (requireUnlock && !unlocked) return null;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!ctx) ctx = new AC();
      if (ctx.state === 'suspended') ctx.resume();
      if (!noiseBuf && ctx) {
        const len = Math.floor(ctx.sampleRate * 1.45);
        noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
        const ch = noiseBuf.getChannelData(0);
        let last = 0;
        for (let i = 0; i < len; i++) {
          const w = Math.random() * 2 - 1;
          last = (last + 0.06 * w) / 1.06;
          ch[i] = clamp(last * 3.8 + w * 0.28, -1, 1);
        }
      }
      return ctx;
    } catch (_) {
      return null;
    }
  }

  function unlock() {
    unlocked = true;
    ensure(false);
  }

  // Crisp subtle cockpit radar tick whenever sweeping needle enters golden ★ core!
  function playZoneTick() {
    const ac = ensure(true);
    if (!ac) return;
    try {
      const t = ac.currentTime;
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(1320, t);
      o.frequency.exponentialRampToValueAtTime(1760, t + 0.022);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.042, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.026);
      o.connect(g);
      g.connect(ac.destination);
      o.start(t);
      o.stop(t + 0.03);
    } catch (_) {}
  }

  // Pentatonic-escalating rocket ignition roar + supersonic Mach shimmer!
  function playIgnite(grade, comboCount, isRescue, burnDur = 0.72) {
    unlocked = true;
    const ac = ensure(false);
    if (!ac) return;
    try {
      const t = ac.currentTime;
      const roarDur = clamp(0.48 + burnDur * 0.28, 0.62, 1.38);
      if (noiseBuf) {
        const src = ac.createBufferSource();
        src.buffer = noiseBuf;
        const lp = ac.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(grade === 'PERFECT' ? 1950 : grade === 'GREAT' ? 1320 : 900, t);
        lp.frequency.exponentialRampToValueAtTime(260, t + roarDur);
        const g = ac.createGain();
        const peak = grade === 'PERFECT' ? 0.30 : grade === 'GREAT' ? 0.23 : 0.16;
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(peak, t + 0.03);
        g.gain.exponentialRampToValueAtTime(0.001, t + roarDur);
        src.connect(lp);
        lp.connect(g);
        g.connect(ac.destination);
        src.start(t, 0, Math.min(1.42, roarDur + 0.03));
      }

      // Punchy sub-bass ignition thump
      const sub = ac.createOscillator();
      const sg = ac.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(grade === 'PERFECT' ? 128 : 92, t);
      sub.frequency.exponentialRampToValueAtTime(30, t + 0.40);
      sg.gain.setValueAtTime(grade === 'PERFECT' ? 0.26 : 0.20, t);
      sg.gain.exponentialRampToValueAtTime(0.001, t + 0.44);
      sub.connect(sg);
      sg.connect(ac.destination);
      sub.start(t);
      sub.stop(t + 0.46);

      // Rising pentatonic arcade chime progression as player chains hits!
      const baseIdx = clamp(comboCount - 1, 0, PENTATONIC_SCALE.length - 3);
      const notes = isRescue
        ? [440, 587.33, 880, 1174.66]
        : grade === 'PERFECT'
          ? [PENTATONIC_SCALE[baseIdx], PENTATONIC_SCALE[baseIdx + 2], PENTATONIC_SCALE[Math.min(PENTATONIC_SCALE.length - 1, baseIdx + 4)]]
          : grade === 'GREAT'
            ? [PENTATONIC_SCALE[baseIdx], PENTATONIC_SCALE[baseIdx + 2]]
            : [PENTATONIC_SCALE[baseIdx]];

      notes.forEach((f, idx) => {
        const o = ac.createOscillator();
        const og = ac.createGain();
        o.type = grade === 'PERFECT' ? 'triangle' : 'sine';
        const st = t + idx * 0.038;
        o.frequency.setValueAtTime(f, st);
        og.gain.setValueAtTime(0.001, st);
        og.gain.linearRampToValueAtTime(grade === 'PERFECT' ? 0.13 : 0.095, st + 0.01);
        og.gain.exponentialRampToValueAtTime(0.001, st + 0.34);
        o.connect(og);
        og.connect(ac.destination);
        o.start(st);
        o.stop(st + 0.36);
      });
    } catch (_) {}
  }

  function playMisfire() {
    unlocked = true;
    const ac = ensure(false);
    if (!ac) return;
    try {
      const t = ac.currentTime;
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(195, t);
      o.frequency.exponentialRampToValueAtTime(54, t + 0.28);
      g.gain.setValueAtTime(0.17, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.30);
      o.connect(g);
      g.connect(ac.destination);
      o.start(t);
      o.stop(t + 0.32);
    } catch (_) {}
  }

  // Subtle cockpit stall/descent radar beep while plummeting!
  function playFallAlert() {
    const ac = ensure(true);
    if (!ac) return;
    try {
      const t = ac.currentTime;
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(720, t);
      o.frequency.exponentialRampToValueAtTime(480, t + 0.09);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.065, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      o.connect(g);
      g.connect(ac.destination);
      o.start(t);
      o.stop(t + 0.12);
    } catch (_) {}
  }

  function playLandmarkChime(isCosmic = false) {
    const ac = ensure(true);
    if (!ac) return;
    try {
      const t = ac.currentTime;
      const freqs = isCosmic ? [523.25, 783.99, 1046.5, 1567.98] : [659.25, 880, 1318.5];
      freqs.forEach((f, i) => {
        const o = ac.createOscillator();
        const g = ac.createGain();
        o.type = isCosmic ? 'triangle' : 'sine';
        const st = t + i * 0.048;
        o.frequency.setValueAtTime(f, st);
        g.gain.setValueAtTime(0.001, st);
        g.gain.linearRampToValueAtTime(0.11, st + 0.012);
        g.gain.exponentialRampToValueAtTime(0.001, st + 0.36);
        o.connect(g);
        g.connect(ac.destination);
        o.start(st);
        o.stop(st + 0.38);
      });
    } catch (_) {}
  }

  function playCrashBoom() {
    const ac = ensure(true);
    if (!ac) return;
    try {
      const t = ac.currentTime;
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(135, t);
      o.frequency.exponentialRampToValueAtTime(22, t + 0.72);
      g.gain.setValueAtTime(0.28, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.76);
      o.connect(g);
      g.connect(ac.destination);
      o.start(t);
      o.stop(t + 0.78);

      if (noiseBuf) {
        const src = ac.createBufferSource();
        src.buffer = noiseBuf;
        const lp = ac.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(780, t);
        lp.frequency.exponentialRampToValueAtTime(140, t + 0.70);
        const ng = ac.createGain();
        ng.gain.setValueAtTime(0.32, t);
        ng.gain.exponentialRampToValueAtTime(0.001, t + 0.75);
        src.connect(lp);
        lp.connect(ng);
        ng.connect(ac.destination);
        src.start(t, 0, 0.78);
      }
    } catch (_) {}
  }

  return {
    unlock,
    playZoneTick,
    playIgnite,
    playMisfire,
    playFallAlert,
    playLandmarkChime,
    playCrashBoom,
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
  };
}

// ---------- Scenic Landmark Silhouettes Sweeping Past in Parallax! ----------
function drawPassingLandmark(ctx, lm, screenY, leftX, rightX, time, fadeAlpha = 1) {
  if (fadeAlpha <= 0.02) return;
  ctx.save();
  ctx.globalAlpha = clamp(fadeAlpha, 0, 1);
  const rx = rightX - 24;

  // Horizontal glowing altitude threshold line
  ctx.setLineDash([5, 6]);
  ctx.strokeStyle = `${lm.col}88`;
  ctx.lineWidth = 1.35;
  ctx.beginPath();
  ctx.moveTo(leftX + 18, screenY);
  ctx.lineTo(rightX - 8, screenY);
  ctx.stroke();
  ctx.setLineDash([]);

  // Crisp pill tag sitting neatly on the left side of the altitude line
  const altStr = formatAltitudeByLog(lm.altLog, lm.alt < 1e15 ? lm.alt : null);
  const label = `${lm.short} · ${altStr}`;
  drawBadge(ctx, leftX + 92, screenY - 14, label, {
    bg: 'rgba(8, 15, 30, 0.88)',
    color: lm.col,
    border: `${lm.col}99`,
    fontSize: 10.6,
    h: 21,
    padX: 9,
    maxWidth: 162,
  });

  ctx.save();
  if (lm.drawKind === 'eiffel') {
    const bx = rx - 24;
    const baseY = screenY + 98;
    ctx.strokeStyle = '#FDE68A';
    ctx.fillStyle = 'rgba(28, 22, 18, 0.78)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(bx, screenY);
    ctx.quadraticCurveTo(bx - 5, screenY + 52, bx - 28, baseY);
    ctx.lineTo(bx - 13, baseY);
    ctx.quadraticCurveTo(bx, baseY - 22, bx + 13, baseY);
    ctx.lineTo(bx + 28, baseY);
    ctx.quadraticCurveTo(bx + 5, screenY + 52, bx, screenY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(bx - 10, screenY + 42);
    ctx.lineTo(bx + 15, screenY + 68);
    ctx.moveTo(bx + 10, screenY + 42);
    ctx.lineTo(bx - 15, screenY + 68);
    ctx.stroke();
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(bx - 13, screenY + 40, 26, 3.5);
    ctx.fillRect(bx - 20, screenY + 68, 40, 4.5);
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(bx, screenY, 3.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (lm.drawKind === 'shanghai') {
    const bx = rx - 50;
    const baseY = screenY + 96;
    const sg = ctx.createLinearGradient(bx - 15, screenY, bx + 15, baseY);
    sg.addColorStop(0, '#E0F2FE');
    sg.addColorStop(0.42, '#0284C7');
    sg.addColorStop(1, '#0F172A');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(bx - 4, screenY);
    ctx.lineTo(bx + 7, screenY + 8);
    ctx.quadraticCurveTo(bx + 16, screenY + 48, bx + 17, baseY);
    ctx.lineTo(bx - 17, baseY);
    ctx.quadraticCurveTo(bx - 13, screenY + 48, bx - 4, screenY);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#7DD3FC';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.72)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(bx - 2, screenY + 6);
    ctx.quadraticCurveTo(bx + 10, screenY + 46, bx - 9, baseY - 4);
    ctx.stroke();
    ctx.fillStyle = 'rgba(186, 230, 253, 0.45)';
    for (let fy = screenY + 18; fy < baseY - 8; fy += 10) {
      ctx.fillRect(bx - 7, fy, 14, 1.8);
    }
  } else if (lm.drawKind === 'burj') {
    const bx = rx - 12;
    const baseY = screenY + 98;
    const bg = ctx.createLinearGradient(bx, screenY, bx, baseY);
    bg.addColorStop(0, '#F8FAFC');
    bg.addColorStop(0.5, '#94A3B8');
    bg.addColorStop(1, '#1E293B');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(bx, screenY);
    ctx.lineTo(bx + 2, screenY + 26);
    ctx.lineTo(bx + 6, screenY + 26);
    ctx.lineTo(bx + 6, screenY + 48);
    ctx.lineTo(bx + 12, screenY + 48);
    ctx.lineTo(bx + 12, screenY + 72);
    ctx.lineTo(bx + 18, screenY + 72);
    ctx.lineTo(bx + 18, baseY);
    ctx.lineTo(bx - 18, baseY);
    ctx.lineTo(bx - 18, screenY + 72);
    ctx.lineTo(bx - 12, screenY + 72);
    ctx.lineTo(bx - 12, screenY + 48);
    ctx.lineTo(bx - 6, screenY + 48);
    ctx.lineTo(bx - 6, screenY + 26);
    ctx.lineTo(bx - 2, screenY + 26);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.72)';
    ctx.lineWidth = 1.1;
    ctx.stroke();
    const blink = 0.55 + 0.45 * Math.sin(time * 8);
    ctx.fillStyle = `rgba(253, 224, 71, ${blink})`;
    ctx.beginPath();
    ctx.arc(bx, screenY, 3.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (lm.drawKind === 'fuji') {
    const bx = rx - 46;
    const baseY = screenY + 106;
    const mg = ctx.createLinearGradient(bx, screenY, bx, baseY);
    mg.addColorStop(0, '#FFFFFF');
    mg.addColorStop(0.32, '#DBEAFE');
    mg.addColorStop(0.45, '#475569');
    mg.addColorStop(1, '#0F172A');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.moveTo(bx - 11, screenY + 2);
    ctx.lineTo(bx + 11, screenY + 2);
    ctx.quadraticCurveTo(bx + 34, screenY + 58, bx + 86, baseY);
    ctx.lineTo(bx - 86, baseY);
    ctx.quadraticCurveTo(bx - 34, screenY + 58, bx - 11, screenY + 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
    ctx.beginPath();
    ctx.moveTo(bx + 2, screenY + 2);
    ctx.lineTo(bx + 11, screenY + 2);
    ctx.quadraticCurveTo(bx + 34, screenY + 58, bx + 86, baseY);
    ctx.lineTo(bx + 10, baseY);
    ctx.closePath();
    ctx.fill();
    const mistG = ctx.createLinearGradient(bx, baseY - 22, bx, baseY + 4);
    mistG.addColorStop(0, 'rgba(186, 230, 253, 0)');
    mistG.addColorStop(1, 'rgba(186, 230, 253, 0.35)');
    ctx.fillStyle = mistG;
    ctx.fillRect(bx - 88, baseY - 22, 176, 26);
  } else if (lm.drawKind === 'everest') {
    const bx = rx - 48;
    const baseY = screenY + 122;
    const eg = ctx.createLinearGradient(bx, screenY, bx, baseY);
    eg.addColorStop(0, '#FFFBEB');
    eg.addColorStop(0.28, '#E2E8F0');
    eg.addColorStop(0.60, '#334155');
    eg.addColorStop(1, '#0F172A');
    ctx.fillStyle = eg;
    ctx.beginPath();
    ctx.moveTo(bx, screenY);
    ctx.lineTo(bx + 32, screenY + 42);
    ctx.lineTo(bx + 50, screenY + 34);
    ctx.lineTo(bx + 88, baseY);
    ctx.lineTo(bx - 90, baseY);
    ctx.lineTo(bx - 48, screenY + 50);
    ctx.lineTo(bx - 24, screenY + 39);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
    ctx.beginPath();
    ctx.moveTo(bx, screenY);
    ctx.lineTo(bx + 32, screenY + 42);
    ctx.lineTo(bx + 50, screenY + 34);
    ctx.lineTo(bx + 88, baseY);
    ctx.lineTo(bx + 6, baseY);
    ctx.lineTo(bx - 4, screenY + 58);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.85)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(bx - 48, screenY + 50);
    ctx.lineTo(bx - 24, screenY + 39);
    ctx.lineTo(bx, screenY);
    ctx.lineTo(bx + 32, screenY + 42);
    ctx.stroke();
    ctx.fillStyle = 'rgba(248, 250, 252, 0.60)';
    ctx.beginPath();
    ctx.moveTo(bx, screenY);
    ctx.quadraticCurveTo(bx + 28, screenY - 10, bx + 56 + Math.sin(time * 4) * 6, screenY - 2);
    ctx.quadraticCurveTo(bx + 24, screenY + 7, bx, screenY + 4);
    ctx.closePath();
    ctx.fill();
  } else if (lm.drawKind === 'jet') {
    const jx = rx - 28 + Math.sin(time * 1.2) * 10;
    const cg = ctx.createLinearGradient(jx + 14, screenY, rightX + 18, screenY);
    cg.addColorStop(0, 'rgba(248, 250, 252, 0.72)');
    cg.addColorStop(1, 'rgba(248, 250, 252, 0)');
    ctx.strokeStyle = cg;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(jx + 14, screenY - 4);
    ctx.lineTo(rightX + 18, screenY - 4);
    ctx.moveTo(jx + 14, screenY + 4);
    ctx.lineTo(rightX + 18, screenY + 4);
    ctx.stroke();
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.ellipse(jx, screenY, 20, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(jx - 2, screenY);
    ctx.lineTo(jx + 10, screenY - 14);
    ctx.lineTo(jx + 14, screenY - 14);
    ctx.lineTo(jx + 6, screenY);
    ctx.lineTo(jx + 14, screenY + 14);
    ctx.lineTo(jx + 10, screenY + 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = Math.sin(time * 9) > 0 ? '#FB7185' : '#38BDF8';
    ctx.beginPath();
    ctx.arc(jx + 12, screenY - 14, 2, 0, Math.PI * 2);
    ctx.fill();
  } else if (lm.drawKind === 'balloon') {
    const bx = rx - 24;
    const bg = ctx.createRadialGradient(bx - 5, screenY - 8, 3, bx, screenY, 18);
    bg.addColorStop(0, '#FFFFFF');
    bg.addColorStop(0.7, '#CBD5E1');
    bg.addColorStop(1, '#64748B');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(bx, screenY - 4, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(bx, screenY + 12);
    ctx.lineTo(bx, screenY + 24);
    ctx.stroke();
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(bx - 4, screenY + 24, 8, 6);
  } else if (lm.drawKind === 'station') {
    const sx = rx - 34;
    const og = ctx.createRadialGradient(sx, screenY, 4, sx, screenY, 42);
    og.addColorStop(0, 'rgba(56, 189, 248, 0.35)');
    og.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = og;
    ctx.beginPath();
    ctx.arc(sx, screenY, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx - 30, screenY);
    ctx.lineTo(sx + 30, screenY);
    ctx.stroke();
    const panels = [
      [sx - 30, screenY - 15],
      [sx + 10, screenY - 15],
      [sx - 30, screenY + 5],
      [sx + 10, screenY + 5],
    ];
    for (const [px, py] of panels) {
      const spg = ctx.createLinearGradient(px, py, px, py + 10);
      spg.addColorStop(0, '#FDE047');
      spg.addColorStop(1, '#D97706');
      ctx.fillStyle = spg;
      ctx.fillRect(px, py, 20, 10);
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
      ctx.lineWidth = 0.9;
      ctx.strokeRect(px, py, 20, 10);
      ctx.beginPath();
      ctx.moveTo(px + 10, py);
      ctx.lineTo(px + 10, py + 10);
      ctx.stroke();
    }
    ctx.fillStyle = '#F8FAFC';
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 1;
    roundRectPath(ctx, sx - 13, screenY - 4, 26, 8, 3);
    ctx.fill();
    ctx.stroke();
    roundRectPath(ctx, sx - 4, screenY - 18, 8, 36, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.arc(sx, screenY, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (lm.drawKind === 'moon' || lm.drawKind === 'mars' || lm.drawKind === 'saturn') {
    const px = rx - 28;
    const pr = lm.drawKind === 'saturn' ? 22 : 26;
    const pg = ctx.createRadialGradient(px - 8, screenY - 8, 4, px, screenY, pr);
    if (lm.drawKind === 'moon') {
      pg.addColorStop(0, '#FEF9C3');
      pg.addColorStop(0.7, '#CBD5E1');
      pg.addColorStop(1, '#475569');
    } else if (lm.drawKind === 'mars') {
      pg.addColorStop(0, '#FDBA74');
      pg.addColorStop(0.65, '#DC2626');
      pg.addColorStop(1, '#450A0A');
    } else {
      pg.addColorStop(0, '#FEF08A');
      pg.addColorStop(0.7, '#D97706');
      pg.addColorStop(1, '#78350F');
    }
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.arc(px, screenY, pr, 0, Math.PI * 2);
    ctx.fill();
    if (lm.drawKind === 'saturn') {
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.78)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(px, screenY, pr * 1.9, pr * 0.45, -0.25, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (lm.drawKind === 'star') {
    // Blazing cosmic star / heliosphere flare
    const px = rx - 26;
    const sg = ctx.createRadialGradient(px, screenY, 2, px, screenY, 34);
    sg.addColorStop(0, '#FFFFFF');
    sg.addColorStop(0.28, lm.col);
    sg.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(px, screenY, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(px - 26, screenY);
    ctx.lineTo(px + 26, screenY);
    ctx.moveTo(px, screenY - 26);
    ctx.lineTo(px, screenY + 26);
    ctx.stroke();
  } else if (lm.drawKind === 'nebula') {
    // Swirling interstellar gas nebula
    const px = rx - 30;
    const ng1 = ctx.createRadialGradient(px - 10, screenY - 6, 3, px, screenY, 38);
    ng1.addColorStop(0, 'rgba(244, 114, 182, 0.85)');
    ng1.addColorStop(0.48, 'rgba(56, 189, 248, 0.42)');
    ng1.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = ng1;
    ctx.beginPath();
    ctx.ellipse(px, screenY, 42, 22, -0.3 + Math.sin(time * 0.8) * 0.08, 0, Math.PI * 2);
    ctx.fill();
  } else if (lm.drawKind === 'galaxy') {
    // Luminous tilted spiral galaxy passing in deep cosmos
    const px = rx - 30;
    ctx.translate(px, screenY);
    ctx.rotate(-0.32 + Math.sin(time * 0.5) * 0.05);
    const gg = ctx.createRadialGradient(0, 0, 2, 0, 0, 36);
    gg.addColorStop(0, '#FFFFFF');
    gg.addColorStop(0.28, lm.col);
    gg.addColorStop(0.7, 'rgba(139, 92, 246, 0.35)');
    gg.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = gg;
    ctx.beginPath();
    ctx.ellipse(0, 0, 38, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, 24, 8, 0.15, 0, Math.PI * 1.5);
    ctx.stroke();
  } else if (lm.drawKind === 'multiverse') {
    // Shimmering dimensional portal ring for Observable Universe & Parallel Universes!
    const px = rx - 30;
    const pulse = 1 + 0.08 * Math.sin(time * 5);
    const mg = ctx.createRadialGradient(px, screenY, 4, px, screenY, 34 * pulse);
    mg.addColorStop(0, '#FFFFFF');
    mg.addColorStop(0.32, lm.col);
    mg.addColorStop(0.68, 'rgba(168, 85, 247, 0.40)');
    mg.addColorStop(1, 'rgba(2, 6, 23, 0)');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.arc(px, screenY, 34 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(px, screenY, 26 * pulse, 12 * pulse, time * 0.8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = lm.col;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(px, screenY, 26 * pulse, 12 * pulse, -time * 0.6, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  ctx.restore();
}

// =========================================================================
// Main Core Factory — 《点火升空：冲破宇宙》 v5
// Infinite Cosmic Ladder (Fixed `km` Forever) · Zero-Stutter Instant Boot ·
// Pre-Baked Offscreen Sprites · Arcade Audio & Haptics · Pure Landmark Posters!
// =========================================================================
export function createRocketBoostCore({ isFeed = false } = {}) {
  const audio = createRocketAudio();
  const juice = createJuice();
  const puffs = getPuffSprites();

  // Only preload the 2 immediate boot visuals on Frame 0!
  // cosmos_bg.jpg is lazy-loaded once altitude > 800m so mobile startup never competes for bandwidth.
  const bgLaunchpad = loadImg(`assets/launchpad_bg.jpg?v=${ASSET_VER}`);
  const rocketSprite = loadImg(`assets/rocket_hero.png?v=${ASSET_VER}`);
  let bgCosmos = null;

  let record = loadRecord();

  // Phase: 'launchpad' | 'flying' | 'crashing' | 'summary'
  let phase = 'launchpad';
  let altitude = 0; // mantissa-scale meters (actual meters = altitude * 10^extraLog10)
  let extraLog10 = 0; // arbitrary-precision exponent shift so altitude grows to ∞ without overflow!
  let vy = 0; // vertical velocity in same shifted scale (m/s * 10^-extraLog10)
  let peakAltitude = 0;
  let peakExtraLog10 = 0;
  let boostLevel = 1;
  let sweetOffset = 0;
  let comboCount = 0; // internal harmonic audio progression only (not displayed as clutter)

  let rescueCount = 0;
  let isNewRecord = false;
  let fallDuration = 0;
  let fallBeepTimer = 0;
  let fallApexAlt = 0;
  let fallApexExp = 0;
  let peakDigitSeed = 1337;

  // Dashboard needle & interactive feel state (ZERO cooldown locks!)
  let needlePhase = -Math.PI * 0.35;
  let needlePos = Math.sin(needlePhase);
  let wasOnCore = false;
  const needleTrail = []; // last 8 needle positions for comet ribbon glow!
  let burnTimer = 0;
  let burnDuration = 0;
  let burnElapsed = 0;
  let burnGradeMult = 0;
  let targetFlash = 0;
  let missFlash = 0;
  let missNeedlePos = null;
  let edgeFlash = 0;
  let edgeFlashCol = '#67E8F9';
  let rocketStretch = 0; // spring squash-and-stretch recoil on boost!
  let rocketShudder = 0; // horizontal engine sputter wobble on misfire!
  let altPop = 0; // odometer pop scale on boost / milestone!
  let lastTapAt = -1;
  let lastGrade = null;
  let plasmaMode = false;
  let btnPressAnim = 0;

  // Visuals & milestones
  let totalTime = 0;
  let crashTimer = 0;
  let purePosterMode = false;
  let worldScroll = 0;
  let highestLmIdx = 0;
  let milestoneBanner = null;

  // Parallax layers & particle systems
  const stars = [];
  for (let i = 0; i < 72; i++) {
    stars.push({
      x: Math.random(),
      y: Math.random(),
      r: 0.7 + Math.random() * 1.9,
      spd: 0.35 + Math.random() * 1.15,
      twinkle: Math.random() * Math.PI * 2,
    });
  }
  const clouds = [];
  for (let i = 0; i < 8; i++) {
    clouds.push({
      x: Math.random() * 400,
      y: Math.random() * 750,
      w: 95 + Math.random() * 120,
      h: 26 + Math.random() * 28,
      alpha: 0.25 + Math.random() * 0.28,
    });
  }
  const exhaust = [];
  const sparks = [];
  const tapRipples = [];
  const debris = [];
  const shockwaves = [];
  const popTexts = [];
  const confetti = [];

  // Hit rects & layout
  let rectIgniteBtn = null;
  let rectSoundBtn = null;
  let rectFullscreenBtn = null;
  let rectReplayBtn = null;
  let rectPosterBtn = null;
  let lastLayout = { w: 390, h: 844, contentCx: 195, rocketX: 195, rocketY: 420, padRocketY: 500 };

  function ensureCosmosLoaded() {
    if (!bgCosmos) {
      bgCosmos = loadImg(`assets/cosmos_bg.jpg?v=${ASSET_VER}`);
    }
  }

  function isPlunging() {
    if (phase !== 'flying') return false;
    return extraLog10 > 0 ? vy < -altitude * 0.01 : vy < -25;
  }

  function normalizeAltitudeScale() {
    // Shift exponent up by +50 decades whenever mantissa reaches 1e100 -> literally infinite km!
    while (altitude >= 1e100) {
      altitude *= 1e-50;
      vy *= 1e-50;
      extraLog10 += 50;
    }
    // Shift exponent back down cleanly if plunging back toward lower scales
    while (extraLog10 > 0 && altitude > 0 && altitude < 1e40) {
      const step = Math.min(extraLog10, 50);
      const mul = Math.pow(10, step);
      altitude *= mul;
      vy *= mul;
      extraLog10 -= step;
    }
  }

  function resetFlight() {
    phase = 'launchpad';
    altitude = 0;
    extraLog10 = 0;
    vy = 0;
    peakAltitude = 0;
    peakExtraLog10 = 0;
    boostLevel = 1;
    sweetOffset = 0;
    comboCount = 0;
    rescueCount = 0;
    isNewRecord = false;
    fallDuration = 0;
    fallBeepTimer = 0;
    fallApexAlt = 0;
    fallApexExp = 0;
    peakDigitSeed = 1337;
    needlePhase = -Math.PI * 0.35;
    needlePos = Math.sin(needlePhase);
    wasOnCore = false;
    needleTrail.length = 0;
    burnTimer = 0;
    burnDuration = 0;
    burnElapsed = 0;
    burnGradeMult = 0;
    targetFlash = 0;
    missFlash = 0;
    missNeedlePos = null;
    edgeFlash = 0;
    rocketStretch = 0;
    rocketShudder = 0;
    altPop = 0;
    lastTapAt = -1;
    lastGrade = null;
    plasmaMode = false;
    btnPressAnim = 0;
    crashTimer = 0;
    purePosterMode = false;
    worldScroll = 0;
    highestLmIdx = 0;
    milestoneBanner = null;
    exhaust.length = 0;
    sparks.length = 0;
    tapRipples.length = 0;
    debris.length = 0;
    shockwaves.length = 0;
    popTexts.length = 0;
    confetti.length = 0;
    juice.clear();
  }

  function spawnExhaust(x, y, power, isPlasma, isDarkSmoke = false, count = 4) {
    for (let i = 0; i < count; i++) {
      if (exhaust.length > 96) exhaust.shift();
      const kind = isDarkSmoke
        ? i % 2 === 0
          ? 'smoke'
          : 'emberSmoke'
        : isPlasma
          ? 'cyan'
          : i % 3 === 0
            ? 'gold'
            : i % 3 === 1
              ? 'fire'
              : 'steam';
      exhaust.push({
        x: x + (Math.random() - 0.5) * 18,
        y: y + Math.random() * 8,
        vx: (Math.random() - 0.5) * (24 + power * 24),
        vy: isDarkSmoke ? 50 + Math.random() * 70 : 150 + power * 180 + Math.random() * 110,
        r: (isDarkSmoke ? 8 : 5.5) + Math.random() * (6.5 + power * 4.5),
        kind,
        life: 0.28 + Math.random() * 0.28,
        maxLife: 0.56,
      });
    }
  }

  function spawnSparks(x, y, count, color, spreadAngle = Math.PI, baseAngle = Math.PI * 0.5, speedBase = 170) {
    for (let i = 0; i < count; i++) {
      if (sparks.length > 72) sparks.shift();
      const ang = baseAngle + (Math.random() - 0.5) * spreadAngle;
      const spd = speedBase * (0.55 + Math.random() * 0.9);
      sparks.push({
        x: x + (Math.random() - 0.5) * 12,
        y: y + (Math.random() - 0.5) * 8,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        len: 6 + Math.random() * 9,
        color,
        life: 0.24 + Math.random() * 0.24,
        maxLife: 0.48,
      });
    }
  }

  function spawnTapRipple(x, y, color = '#FDE047') {
    if (tapRipples.length > 6) tapRipples.shift();
    tapRipples.push({
      x,
      y,
      r: 8,
      maxR: 62,
      color,
      life: 0.30,
      maxLife: 0.30,
    });
  }

  function spawnPop(x, y, text, color = '#FDE047', size = 21) {
    for (let i = popTexts.length - 1; i >= 0; i--) {
      if (Math.abs(popTexts[i].y - y) < 38) popTexts.splice(i, 1);
    }
    popTexts.push({ x, y, vy: -34, text, color, size, life: 1.02, maxLife: 1.02 });
  }

  function spawnConfetti(count = 64) {
    const cols = ['#FDE047', '#38BDF8', '#34D399', '#F472B6', '#FB923C', '#FFFFFF'];
    for (let i = 0; i < count; i++) {
      const ang = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.6;
      const spd = 200 + Math.random() * 300;
      confetti.push({
        x: lastLayout.contentCx + (Math.random() - 0.5) * 120,
        y: lastLayout.h * 0.34,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 60,
        w: 6 + Math.random() * 6,
        h: 3.5 + Math.random() * 4,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 12,
        color: cols[i % cols.length],
        life: 1.0 + Math.random() * 0.8,
      });
    }
  }

  function commitFlightRecord() {
    const peakLog = getLog10(peakAltitude, peakExtraLog10);
    const prevLog = Number.isFinite(record.bestLog) ? record.bestLog : getLog10(record.bestAlt, record.bestExp);
    const newBest = peakLog > prevLog && peakLog > Math.log10(50);
    isNewRecord = isNewRecord || newBest;
    if (peakLog > prevLog) {
      record = { bestAlt: peakAltitude, bestExp: peakExtraLog10, bestLog: peakLog };
      saveRecord(record);
    }
    const { cur } = getLandmarkInfo(peakAltitude, peakExtraLog10);
    if (cur && cur.poster) loadImg(`${cur.poster}?v=${ASSET_VER}`);
  }

  function triggerGroundCrash() {
    phase = 'crashing';
    crashTimer = 0;
    altitude = 0;
    extraLog10 = 0;
    vy = 0;
    fallDuration = 0;
    fallApexAlt = 0;
    fallApexExp = 0;
    burnTimer = 0;
    burnDuration = 0;
    burnElapsed = 0;
    burnGradeMult = 0;
    plasmaMode = false;
    milestoneBanner = null;
    commitFlightRecord();
    audio.playCrashBoom();
    triggerHaptic([65, 30, 90]);
    juice.addShake(22);

    const impactX = lastLayout.rocketX;
    const impactY = (lastLayout.padRocketY || lastLayout.rocketY) + 46;

    shockwaves.push({
      x: impactX,
      y: impactY,
      r: 14,
      maxR: 185,
      color: '#F97316',
      life: 0.68,
      maxLife: 0.68,
    });
    shockwaves.push({
      x: impactX,
      y: impactY,
      r: 10,
      maxR: 135,
      color: '#FEF08A',
      life: 0.45,
      maxLife: 0.45,
    });
    for (let i = 0; i < 36; i++) {
      const ang = -Math.PI * (0.06 + Math.random() * 0.88);
      const spd = 90 + Math.random() * 270;
      debris.push({
        x: impactX + (Math.random() - 0.5) * 36,
        y: impactY - 6,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 30,
        w: 4 + Math.random() * 9,
        h: 3 + Math.random() * 6,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 18,
        color: i % 4 === 0 ? '#FEF08A' : i % 4 === 1 ? '#FB923C' : i % 4 === 2 ? '#EF4444' : '#64748B',
        life: 0.85 + Math.random() * 0.65,
      });
    }
    spawnExhaust(impactX, impactY - 8, 2.1, false, true, 24);
    spawnPop(lastLayout.contentCx, impactY - 125, '💥 坠毁着陆！', '#FDA4AF', 26);
  }

  function pickNextSweetOffset(nextLevel, prevPos) {
    const nextCfg = getDifficultyConfig(nextLevel, 0);
    const maxCenter = Math.max(0.32, 0.94 - nextCfg.goodHalf);
    const dir = prevPos >= 0 ? -1 : 1;
    const minDist = Math.min(maxCenter, Math.max(0.38, nextCfg.goodHalf + 0.08));
    const span = Math.max(0.05, maxCenter - minDist);
    return dir * (minDist + Math.random() * span);
  }

  // Trigger ignition! ZERO COOLDOWN — full-screen tap anywhere during launchpad or flight!
  function triggerIgnition(forcedPos = null, tapPt = null) {
    if (phase !== 'launchpad' && phase !== 'flying') return null;
    if (forcedPos === null && totalTime - lastTapAt < 0.07) return null;
    lastTapAt = totalTime;
    audio.unlock();

    btnPressAnim = 1.0;

    if (phase === 'launchpad') {
      phase = 'flying';
    }

    const cfg = getDifficultyConfig(boostLevel, sweetOffset);
    const pos = forcedPos !== null ? forcedPos : needlePos;
    const err = Math.abs(pos - cfg.center);
    const wasFalling = isPlunging();

    let grade = 'MISS';
    let gradeMult = 0;
    if (err <= cfg.perfectHalf) {
      grade = 'PERFECT';
      gradeMult = 1.28;
    } else if (err <= cfg.greatHalf) {
      grade = 'GREAT';
      gradeMult = 0.96;
    } else if (err <= cfg.goodHalf) {
      grade = 'GOOD';
      gradeMult = 0.68;
    } else {
      grade = 'MISS';
    }

    lastGrade = grade;

    if (grade === 'MISS') {
      // ZERO COOLDOWN & NO INSTANT GAME OVER! Cuts active burn & slows rocket immediately!
      const phys = getSmoothPhysics(altitude, extraLog10);
      vy = Math.min(vy * 0.45, vy - phys.coastGravity * 0.32);
      comboCount = 0;
      burnTimer = 0;
      burnDuration = 0;
      burnElapsed = 0;
      burnGradeMult = 0;
      plasmaMode = false;
      missFlash = 0.26;
      missNeedlePos = pos;
      rocketShudder = 0.28;
      audio.playMisfire();
      triggerHaptic([28, 18, 28]);
      juice.addShake(6.5);
      if (tapPt) spawnTapRipple(tapPt.x, tapPt.y, '#FB7185');
      spawnExhaust(lastLayout.rocketX, lastLayout.rocketY + 58, 0.8, false, true, 12);
      spawnPop(lastLayout.contentCx, lastLayout.rocketY - 96, '💨 哑火失速！', '#FDA4AF', 19);
      return { grade, vy, altitude, extraLog10 };
    }

    // Successful Boost (or Clutch Mid-Air Rescue!)
    const phys = getSmoothPhysics(altitude, extraLog10);
    const wasDeepDive = wasFalling && fallDuration > 1.6;

    if (wasFalling) {
      rescueCount += 1;
      vy = phys.kickVel * gradeMult * (wasDeepDive ? 1.05 : 0.88);
    } else {
      // Moderate launch impulse; real speed ramps UP progressively per second during active burn!
      vy = Math.max(vy * 0.45, 0) + phys.kickVel * gradeMult * 0.55;
    }

    fallDuration = 0;
    fallApexAlt = 0;
    fallApexExp = 0;

    comboCount += 1;
    // Higher difficulty = longer roaring afterburner duration!
    const nextBurnDur = getBurnDuration(boostLevel, grade);
    burnDuration = nextBurnDur;
    burnTimer = nextBurnDur;
    burnElapsed = 0;
    burnGradeMult = gradeMult;
    plasmaMode = grade === 'PERFECT' || wasDeepDive;
    boostLevel += 1;
    sweetOffset = pickNextSweetOffset(boostLevel, pos);
    targetFlash = 0.28;
    rocketStretch = grade === 'PERFECT' || wasFalling ? 0.16 : 0.10;
    altPop = grade === 'PERFECT' || wasFalling ? 0.20 : 0.12;

    if (grade === 'PERFECT' || wasFalling) {
      edgeFlash = 0.22;
      edgeFlashCol = wasFalling ? '#FDE047' : '#67E8F9';
    }

    audio.playIgnite(grade, comboCount, wasFalling, nextBurnDur);
    triggerHaptic(grade === 'PERFECT' || wasFalling ? [14, 18, 22] : 12);
    juice.addShake(wasDeepDive ? 15 : grade === 'PERFECT' || wasFalling ? 12 : grade === 'GREAT' ? 7.5 : 4.5);

    const accentCol = wasFalling ? '#FDE047' : grade === 'PERFECT' ? '#67E8F9' : grade === 'GREAT' ? '#FB923C' : '#86EFAC';
    if (tapPt) spawnTapRipple(tapPt.x, tapPt.y, accentCol);

    shockwaves.push({
      x: lastLayout.rocketX,
      y: lastLayout.rocketY + 42,
      r: 16,
      maxR: wasDeepDive ? 185 : grade === 'PERFECT' || wasFalling ? 156 : 104,
      color: accentCol,
      life: 0.42,
      maxLife: 0.42,
    });

    spawnSparks(
      lastLayout.rocketX,
      lastLayout.rocketY + 56,
      grade === 'PERFECT' || wasFalling ? 18 : 11,
      accentCol,
      Math.PI * 0.85,
      Math.PI * 0.5,
      grade === 'PERFECT' ? 240 : 175,
    );

    const popTitle = wasDeepDive
      ? '⚡ 极限救火！'
      : wasFalling
        ? '🔥 空中救火！'
        : grade === 'PERFECT'
          ? '⚡ 强力推升！'
          : grade === 'GREAT'
            ? '🔥 推升加速！'
            : '推升！';
    spawnPop(lastLayout.contentCx, lastLayout.rocketY - 98, popTitle, accentCol, grade === 'PERFECT' || wasFalling ? 21 : 19);

    return { grade, vy, altitude, extraLog10, boostLevel, rescued: wasFalling };
  }

  function checkLandmarks(curAlt, curExtraLog) {
    const { cur, curIdx } = getLandmarkInfo(curAlt, curExtraLog);
    if (curIdx > highestLmIdx) {
      highestLmIdx = curIdx;
      const altText = formatAltitudeByLog(cur.altLog, cur.alt < 1e15 ? cur.alt : null);
      milestoneBanner = { name: `超越 ${cur.name}`, altText, col: cur.col, timer: 2.35 };
      altPop = Math.max(altPop, 0.24);
      edgeFlash = Math.max(edgeFlash, 0.22);
      edgeFlashCol = cur.col;
      audio.playLandmarkChime(curIdx >= 9);
      triggerHaptic([10, 14, 18]);
      spawnSparks(lastLayout.rocketX, lastLayout.rocketY - 36, 16, cur.col, Math.PI * 1.4, -Math.PI * 0.5, 200);
      if (cur.poster) loadImg(`${cur.poster}?v=${ASSET_VER}`);
    }
  }

  // ---------- Deterministic QA Verification Hook ----------
  if (typeof window !== 'undefined') {
    window.__ROCKET_BOOST_TEST__ = {
      getState: () => {
        const cfg = getDifficultyConfig(boostLevel, sweetOffset);
        const lmInfo = getLandmarkInfo(peakAltitude, peakExtraLog10);
        return {
          phase,
          altitude: extraLog10 === 0 ? Math.round(altitude) : altitude,
          extraLog10,
          altitudeLog10: +getLog10(altitude, extraLog10).toFixed(4),
          peakAltitude: peakExtraLog10 === 0 ? Math.round(peakAltitude) : peakAltitude,
          peakExtraLog10,
          peakLog10: +getLog10(peakAltitude, peakExtraLog10).toFixed(4),
          altitudeText: formatAltitude(altitude, extraLog10, Math.floor(totalTime * 60)),
          peakText: formatAltitude(peakAltitude, peakExtraLog10, peakDigitSeed),
          speedText: formatVertSpeed(vy, extraLog10, Math.floor(totalTime * 60)),
          vy: extraLog10 === 0 ? Math.round(vy) : vy,
          fallDuration: +fallDuration.toFixed(2),
          boostLevel,
          comboCount,
          speed: +cfg.speed.toFixed(3),
          goodHalf: +cfg.goodHalf.toFixed(3),
          sweetOffset: +cfg.center.toFixed(2),
          rescueCount,
          burnTimer: +burnTimer.toFixed(2),
          burnDuration: +burnDuration.toFixed(2),
          lastGrade,
          landmark: lmInfo.cur.name,
          nextLandmark: lmInfo.next ? lmInfo.next.name : null,
          nextLandmarkAltText: lmInfo.next
            ? formatAltitudeByLog(lmInfo.next.altLog, lmInfo.next.alt < 1e15 ? lmInfo.next.alt : null)
            : null,
          posterUrl: lmInfo.cur.poster,
          cosmosLoaded: !!bgCosmos,
          isFeed,
          purePosterMode,
          igniteBtnCenter: rectIgniteBtn
            ? { x: Math.round(rectIgniteBtn.x + rectIgniteBtn.w * 0.5), y: Math.round(rectIgniteBtn.y + rectIgniteBtn.h * 0.5) }
            : null,
        };
      },
      waitAssetsReady() {
        return Promise.all([
          new Promise((res) => loadImg(`assets/launchpad_bg.jpg?v=${ASSET_VER}`, () => res(true))),
          new Promise((res) => loadImg(`assets/rocket_hero.png?v=${ASSET_VER}`, () => res(true))),
        ]);
      },
      waitPosterReady(altLogOrMeters, isLog = false) {
        let info;
        if (altLogOrMeters === undefined) {
          info = getLandmarkInfo(peakAltitude, peakExtraLog10);
        } else if (isLog) {
          const exp = Math.floor(altLogOrMeters);
          info = getLandmarkInfo(Math.pow(10, altLogOrMeters - exp), exp);
        } else {
          info = getLandmarkInfo(altLogOrMeters, 0);
        }
        if (!info.cur || !info.cur.poster) return Promise.resolve(true);
        return new Promise((res) => loadImg(`${info.cur.poster}?v=${ASSET_VER}`, () => res(true)));
      },
      firePerfect() {
        const cfg = getDifficultyConfig(boostLevel, sweetOffset);
        return triggerIgnition(cfg.center, { x: lastLayout.rocketX, y: lastLayout.rocketY });
      },
      fireGreat() {
        const cfg = getDifficultyConfig(boostLevel, sweetOffset);
        const offset = (cfg.perfectHalf + cfg.greatHalf) * 0.5;
        return triggerIgnition(clamp(cfg.center + offset, -0.95, 0.95), { x: lastLayout.rocketX, y: lastLayout.rocketY });
      },
      fireMiss() {
        const cfg = getDifficultyConfig(boostLevel, sweetOffset);
        const badPos = cfg.center >= 0 ? -0.96 : 0.96;
        return triggerIgnition(badPos, { x: lastLayout.rocketX, y: lastLayout.rocketY });
      },
      stepSim(sec = 0.8) {
        const steps = Math.ceil(sec / 0.02);
        for (let i = 0; i < steps; i++) {
          this._tick(0.02);
        }
        return this.getState();
      },
      setSceneState({
        alt = 9200,
        exp = 0,
        peak = null,
        peakExp = null,
        vel = 4200,
        lv = 6,
        off = 0.42,
        burn = 0,
        nPos = 0.42,
      } = {}) {
        phase = 'flying';
        altitude = alt;
        extraLog10 = exp;
        normalizeAltitudeScale();
        const curLog = getLog10(altitude, extraLog10);
        if (peak !== null) {
          peakAltitude = peak;
          peakExtraLog10 = peakExp !== null ? peakExp : exp;
        } else {
          peakAltitude = altitude;
          peakExtraLog10 = extraLog10;
        }
        vy = vel;
        fallDuration = 0;
        fallApexAlt = 0;
        fallApexExp = 0;
        boostLevel = lv;
        sweetOffset = off;
        burnTimer = burn;
        burnDuration = burn;
        burnElapsed = 0;
        burnGradeMult = burn > 0 ? 1.28 : 0;
        plasmaMode = burn > 0;
        needlePos = nPos;
        if (curLog > 2.9) ensureCosmosLoaded();
        worldScroll = Math.max(0, curLog) * 420;
        highestLmIdx = getLandmarkInfo(peakAltitude, peakExtraLog10).curIdx;
      },
      setInfiniteScale(log10Meters, lv = 18) {
        const exp = Math.max(0, Math.floor(log10Meters) - 10);
        const mant = Math.pow(10, log10Meters - exp);
        this.setSceneState({
          alt: mant,
          exp,
          peak: mant,
          peakExp: exp,
          vel: mant * 2.1,
          lv,
          off: 0.35,
          burn: 0.45,
          nPos: 0.35,
        });
        return this.getState();
      },
      openPosterDemo(demoPeakAlt = 9593, pure = false, demoPeakExp = 0) {
        peakAltitude = demoPeakAlt;
        peakExtraLog10 = demoPeakExp;
        altitude = 0;
        extraLog10 = 0;
        vy = 0;
        phase = 'summary';
        purePosterMode = pure;
        isNewRecord = true;
        const { cur } = getLandmarkInfo(peakAltitude, peakExtraLog10);
        if (cur && cur.poster) loadImg(`${cur.poster}?v=${ASSET_VER}`);
      },
      openPosterDemoLog(log10Meters, pure = false) {
        const exp = Math.max(0, Math.floor(log10Meters) - 10);
        const mant = Math.pow(10, log10Meters - exp);
        this.openPosterDemo(mant, pure, exp);
      },
      triggerCrashDemo() {
        if (getLog10(peakAltitude, peakExtraLog10) < Math.log10(9593)) {
          peakAltitude = 9593;
          peakExtraLog10 = 0;
        }
        triggerGroundCrash();
      },
      openSummaryNow() {
        if (phase === 'crashing') {
          phase = 'summary';
          spawnConfetti(45);
        }
      },
      togglePurePoster() {
        if (phase === 'summary') purePosterMode = !purePosterMode;
      },
      reset() {
        resetFlight();
      },
      _tick: null,
    };
  }

  function stepUpdate(dtRaw) {
    const dt = Math.min(dtRaw, 0.05);
    totalTime += dt;
    juice.update(dt);
    btnPressAnim = Math.max(0, btnPressAnim - dt * 5.2);
    if (targetFlash > 0) targetFlash = Math.max(0, targetFlash - dt);
    if (missFlash > 0) {
      missFlash = Math.max(0, missFlash - dt);
      if (missFlash <= 0) missNeedlePos = null;
    }
    if (edgeFlash > 0) edgeFlash = Math.max(0, edgeFlash - dt);
    if (rocketStretch > 0.001) rocketStretch *= Math.exp(-dt * 11);
    else rocketStretch = 0;
    if (rocketShudder > 0) rocketShudder = Math.max(0, rocketShudder - dt);
    if (altPop > 0.001) altPop *= Math.exp(-dt * 12);
    else altPop = 0;

    if (milestoneBanner) {
      milestoneBanner.timer -= dt;
      if (milestoneBanner.timer <= 0) milestoneBanner = null;
    }

    // 1. Smooth laser needle sweep + comet trail + crisp golden-core lock tick!
    if (phase === 'launchpad' || phase === 'flying') {
      const cfg = getDifficultyConfig(boostLevel, sweetOffset);
      needlePhase += dt * cfg.speed * 2.15;
      needlePos = Math.sin(needlePhase);
      needleTrail.push(needlePos);
      if (needleTrail.length > 8) needleTrail.shift();

      const nowOnCore = Math.abs(needlePos - cfg.center) <= cfg.perfectHalf;
      if (nowOnCore && !wasOnCore && phase === 'flying') {
        audio.playZoneTick();
      }
      wasOnCore = nowOnCore;
    }

    // 2. Launchpad idle cryo steam
    if (phase === 'launchpad') {
      if (Math.random() < 0.34 && exhaust.length < 32) {
        exhaust.push({
          x: lastLayout.rocketX + (Math.random() - 0.5) * 48,
          y: lastLayout.rocketY + 62,
          vx: 20 + Math.random() * 28,
          vy: -5 - Math.random() * 14,
          r: 8 + Math.random() * 11,
          kind: 'steam',
          life: 0.78 + Math.random() * 0.42,
          maxLife: 1.2,
        });
      }
    }

    // 3. Smooth Continuous Time-Accelerating Climb + True Gravitational Free-Fall!
    if (phase === 'flying') {
      const wasBurning = burnTimer > 0;
      if (burnTimer > 0) burnTimer = Math.max(0, burnTimer - dt);

      const phys = getSmoothPhysics(altitude, extraLog10);
      if (wasBurning && burnGradeMult > 0) {
        // Velocity accelerates progressively per unit time throughout the active burn!
        burnElapsed += dt;
        const ramp = 0.65 + 0.85 * clamp(burnElapsed / Math.max(0.1, burnDuration), 0, 1);
        vy += phys.baseAccel * burnGradeMult * ramp * dt;
        fallDuration = 0;
        fallApexAlt = 0;
        fallApexExp = 0;
      } else if (vy > 0) {
        // Coasting upward smoothly toward apogee
        vy -= phys.coastGravity * dt;
        fallDuration = 0;
      } else {
        // TRUE GRAVITATIONAL FREE-FALL: downward speed accelerates faster & faster every millisecond!
        if (fallApexAlt <= 0) {
          fallApexAlt = Math.max(extraLog10 === 0 ? 1000 : 1e-6, altitude);
          fallApexExp = extraLog10;
        }
        fallDuration += dt;
        const apexInFrame = fallApexAlt * Math.pow(10, clamp(fallApexExp - extraLog10, -250, 250));
        const g0 = Math.max(extraLog10 === 0 ? 180 : 0, apexInFrame * 0.068);
        const gFall = g0 * (1 + 0.78 * fallDuration);
        vy -= gFall * dt; // NO terminal slowdown — accelerates continuously right into impact!

        fallBeepTimer -= dt;
        if (fallBeepTimer <= 0) {
          audio.playFallAlert();
          // Warning ping speeds up as you plunge faster!
          fallBeepTimer = clamp(0.68 - fallDuration * 0.12, 0.24, 0.68);
        }
        // Subtle rising aerodynamic re-entry rumble & fiery sparks as fall accelerates!
        if (fallDuration > 0.75) {
          juice.addShake(Math.min(2.8, (fallDuration - 0.75) * 0.85));
          if (Math.random() < clamp(fallDuration * 0.32, 0.25, 0.88)) {
            spawnSparks(lastLayout.rocketX, lastLayout.rocketY + 32, 1, '#FB923C', Math.PI * 0.7, -Math.PI * 0.5, 190 + fallDuration * 65);
          }
        }
      }

      const prevLog = getLog10(altitude + (extraLog10 === 0 ? 10 : 0), extraLog10);
      altitude += vy * dt;

      if (altitude > 0) {
        normalizeAltitudeScale();
      }

      // Lazy-load deep space nebula once rocket climbs past 800m!
      if (!bgCosmos && (extraLog10 > 0 || altitude > 800)) {
        ensureCosmosLoaded();
      }

      const nextLog = getLog10(Math.max(0, altitude) + (extraLog10 === 0 ? 10 : 0), extraLog10);
      const logDelta = Number.isFinite(nextLog) && Number.isFinite(prevLog) ? nextLog - prevLog : 0;
      const visVy = extraLog10 === 0 ? vy : Math.sign(vy) * (3600 + fallDuration * 2400);
      worldScroll = Math.max(0, worldScroll + logDelta * 760 + clamp(visVy * 0.12, -780, 560) * dt);

      const curLogActual = getLog10(altitude, extraLog10);
      const peakLogActual = getLog10(peakAltitude, peakExtraLog10);
      if (curLogActual > peakLogActual) {
        peakAltitude = altitude;
        peakExtraLog10 = extraLog10;
        peakDigitSeed = (Math.floor(totalTime * 60) * 1103515245 + 12345) >>> 0;
        checkLandmarks(peakAltitude, peakExtraLog10);
      }

      // Dynamic exhaust / falling wind smoke
      if (burnTimer > 0) {
        spawnExhaust(lastLayout.rocketX, lastLayout.rocketY + 60, plasmaMode ? 1.5 : 1.0, plasmaMode, false, plasmaMode ? 4 : 3);
      } else if (isPlunging()) {
        if (Math.random() < clamp(0.45 + fallDuration * 0.18, 0.45, 0.92)) {
          spawnExhaust(lastLayout.rocketX, lastLayout.rocketY + 54, 0.6 + fallDuration * 0.2, false, true, 1);
        }
      }

      // Cloud parallax motion (below 22 km)
      if (extraLog10 === 0 && altitude < 22000) {
        const cloudVel = clamp(vy * 0.45, -920, 720);
        for (let i = 0; i < clouds.length; i++) {
          clouds[i].y += cloudVel * dt;
          if (clouds[i].y > lastLayout.h + 70) {
            clouds[i].y = -50;
            clouds[i].x = Math.random() * lastLayout.w;
          } else if (clouds[i].y < -70) {
            clouds[i].y = lastLayout.h + 50;
            clouds[i].x = Math.random() * lastLayout.w;
          }
        }
      }

      // GROUND IMPACT CRASH AT 0 km (works cleanly from ANY scale!)
      if (altitude <= 0 && vy < 0) {
        triggerGroundCrash();
      }
    }

    // 4. Crash Fireball Sequence -> Surpassed-Landmark Share Poster!
    if (phase === 'crashing') {
      crashTimer += dt;
      if (crashTimer < 0.45 && Math.random() < 0.7) {
        spawnExhaust(lastLayout.rocketX + (Math.random() - 0.5) * 40, lastLayout.rocketY + 34, 1.2, false, true, 2);
      }
      if (crashTimer >= 1.35) {
        phase = 'summary';
        if (getLog10(peakAltitude, peakExtraLog10) >= Math.log10(8849) || isNewRecord) spawnConfetti(48);
      }
    }

    // Update particles
    for (let i = exhaust.length - 1; i >= 0; i--) {
      const e = exhaust[i];
      e.life -= dt;
      if (e.life <= 0) {
        exhaust.splice(i, 1);
        continue;
      }
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.r += 15 * dt;
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const sp = sparks[i];
      sp.life -= dt;
      if (sp.life <= 0) {
        sparks.splice(i, 1);
        continue;
      }
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vx *= 0.94;
      sp.vy *= 0.94;
    }
    for (let i = tapRipples.length - 1; i >= 0; i--) {
      const tr = tapRipples[i];
      tr.life -= dt;
      if (tr.life <= 0) {
        tapRipples.splice(i, 1);
        continue;
      }
      tr.r = 8 + (tr.maxR - 8) * (1 - tr.life / tr.maxLife);
    }
    for (let i = debris.length - 1; i >= 0; i--) {
      const d = debris[i];
      d.life -= dt;
      if (d.life <= 0) {
        debris.splice(i, 1);
        continue;
      }
      d.vy += 460 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.rot += d.vrot * dt;
    }
    for (let i = shockwaves.length - 1; i >= 0; i--) {
      const s = shockwaves[i];
      s.life -= dt;
      if (s.life <= 0) {
        shockwaves.splice(i, 1);
        continue;
      }
      s.r = 16 + (s.maxR - 16) * (1 - s.life / s.maxLife);
    }
    for (let i = popTexts.length - 1; i >= 0; i--) {
      const p = popTexts[i];
      p.life -= dt;
      if (p.life <= 0) {
        popTexts.splice(i, 1);
        continue;
      }
      p.y += p.vy * dt;
    }
    for (let i = confetti.length - 1; i >= 0; i--) {
      const c = confetti[i];
      c.life -= dt;
      if (c.life <= 0) {
        confetti.splice(i, 1);
        continue;
      }
      c.vy += 380 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.rot += c.vrot * dt;
    }
  }

  if (typeof window !== 'undefined' && window.__ROCKET_BOOST_TEST__) {
    window.__ROCKET_BOOST_TEST__._tick = stepUpdate;
  }

  resetFlight();

  return {
    isPlayable() {
      return true;
    },
    activate() {
      // Only ensure the 2 critical boot assets; cosmos_bg stays lazy until altitude > 800m!
      loadImg(`assets/launchpad_bg.jpg?v=${ASSET_VER}`);
      loadImg(`assets/rocket_hero.png?v=${ASSET_VER}`);
    },
    deactivate() {},
    pause() {},
    restart() {
      resetFlight();
    },
    destroy() {},

    update(dtRaw) {
      stepUpdate(dtRaw);
    },

    pointer(type, pt, bridge) {
      if (!pt || type !== 'pointerdown') return;

      if (rectSoundBtn && hitRect(pt, rectSoundBtn)) {
        audio.toggleMute();
        return;
      }
      if (isFeed && rectFullscreenBtn && hitRect(pt, rectFullscreenBtn)) {
        if (bridge && bridge.enterDetail) bridge.enterDetail();
        return;
      }

      if (phase === 'summary') {
        if (purePosterMode) {
          purePosterMode = false;
          return;
        }
        if (rectReplayBtn && hitRect(pt, rectReplayBtn)) {
          resetFlight();
          return;
        }
        if (rectPosterBtn && hitRect(pt, rectPosterBtn)) {
          purePosterMode = true;
          return;
        }
        return;
      }

      if (phase === 'crashing') {
        if (crashTimer >= 0.45) {
          phase = 'summary';
          if (getLog10(peakAltitude, peakExtraLog10) >= Math.log10(8849) || isNewRecord) spawnConfetti(64);
        }
        return;
      }

      // FULL-SCREEN TAP ANYWHERE TO IGNITE (except top mute/fullscreen controls handled above!)
      if (phase === 'launchpad' || phase === 'flying') {
        triggerIgnition(null, pt);
      }
    },

    draw(ctx, w, h, safe, bridge) {
      setCtxLogicalSize(ctx, w, h);

      const safeTop = Math.max(12, safe ? safe.top : 14);
      const safeBot = Math.min(h - 14, safe ? safe.bottom : h - 18);
      const rightSafe = isFeed
        ? Math.min(
            w - 64,
            bridge && bridge.getRightSafeX
              ? Math.min(bridge.getRightSafeX(h * 0.55, 10), bridge.getRightSafeX(h * 0.72, 10))
              : w - 64,
          )
        : w - 14;
      const contentW = isFeed ? Math.max(220, Math.min(w - 28, rightSafe - 14)) : w - 28;
      const contentX = isFeed ? 14 : (w - contentW) * 0.5;
      const contentCx = contentX + contentW * 0.5;

      const curLogM = getLog10(altitude, extraLog10);
      const stratT = extraLog10 > 0 ? 1 : clamp((altitude - 4500) / 36000, 0, 1);
      const spaceT = Number.isFinite(curLogM) ? clamp((Math.max(3, curLogM) - 4.3) / 1.15, 0, 1) : 0;

      // 1. Dynamic Seamless Atmosphere -> Stratosphere -> Deep Space Backdrop
      ctx.save();
      juice.applyShake(ctx, w, h);
      this.drawAtmosphereAndSpace(ctx, w, h, stratT, spaceT, curLogM);

      // 2. Rocket & Flight Corridor Geometry
      const hudH = 104;
      const dashH = h < 700 ? 186 : 204;
      const flightTop = safeTop + hudH + 10;
      const flightBot = safeBot - dashH;
      const rocketScale = h < 700 ? 0.30 : 0.35;
      const rocketH = 440 * rocketScale;
      const rocketW = 157 * rocketScale;

      const padRocketY = flightBot - rocketH * 0.5 - 18;
      const flightMidY = flightTop + (flightBot - flightTop) * 0.48;
      const liftBlend = phase === 'launchpad' ? 0 : extraLog10 > 0 ? 1 : clamp(altitude / 220, 0, 1);
      const shudderX = rocketShudder > 0 ? Math.sin(totalTime * 68) * (rocketShudder / 0.28) * 7 : 0;
      const rocketX = contentCx + shudderX;
      let rocketY = padRocketY + (flightMidY - padRocketY) * liftBlend;
      if (phase === 'flying') {
        const velShift = clamp(vy / Math.max(extraLog10 === 0 ? 300 : 1e-9, getSmoothPhysics(altitude, extraLog10).kickVel), -1, 1);
        rocketY -= velShift * 24;
      } else if (phase === 'crashing') {
        rocketY = padRocketY + 6;
      }
      lastLayout = { w, h, contentCx, rocketX: contentCx, rocketY, padRocketY };

      // 3. Passing Iconic Landmarks (including infinite Parallel Universes!) clipped inside corridor
      if ((extraLog10 > 0 || altitude > 20) && phase !== 'crashing') {
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, flightTop + 2, w, Math.max(40, flightBot - flightTop - 2));
        ctx.clip();
        const curLog = Math.max(Math.log10(50), curLogM);
        const topSafeY = flightTop + 48;

        // Check curated landmarks
        for (let i = 1; i < LANDMARKS.length; i++) {
          const lm = LANDMARKS[i];
          const diffLog = lm.altLog - curLog;
          if (diffLog > -0.35 && diffLog < 0.35) {
            const lmY = rocketY - diffLog * 820;
            if (lmY > flightTop + 20 && lmY < flightBot + 65) {
              const topFade = clamp((lmY - (topSafeY - 18)) / 36, 0, 1);
              const botFade = clamp((flightBot + 36 - lmY) / 48, 0, 1);
              drawPassingLandmark(ctx, lm, lmY, contentX, contentX + contentW, totalTime, topFade * botFade);
            }
          }
        }
        // Check infinite procedural Parallel Universe milestones near curLog!
        if (curLog > OBS_UNIV_LOG + 0.8) {
          const centerTier = Math.max(1, Math.round((curLog - OBS_UNIV_LOG) / MULTIVERSE_STEP_LOG));
          for (let tier = Math.max(1, centerTier - 1); tier <= centerTier + 1; tier++) {
            const lm = makeMultiverseLandmark(tier);
            const diffLog = lm.altLog - curLog;
            if (diffLog > -0.35 && diffLog < 0.35) {
              const lmY = rocketY - diffLog * 820;
              if (lmY > flightTop + 20 && lmY < flightBot + 65) {
                const topFade = clamp((lmY - (topSafeY - 18)) / 36, 0, 1);
                const botFade = clamp((flightBot + 36 - lmY) / 48, 0, 1);
                drawPassingLandmark(ctx, lm, lmY, contentX, contentX + contentW, totalTime, topFade * botFade);
              }
            }
          }
        }
        ctx.restore();
      }

      // 4. Left Aerospace Vertical Altimeter Ruler
      this.drawAltimeterRuler(ctx, contentX, flightTop + 6, flightBot - 16);

      // 5. Metallic Hydraulic Launchpad Clamps (grounded cleanly at 0m, swing open on liftoff!)
      if (extraLog10 === 0 && altitude < 260) {
        const standAlpha = clamp(1 - altitude / 220, 0, 1);
        const standY = padRocketY + rocketH * 0.5 + 2 + altitude * 1.1;
        ctx.save();
        ctx.globalAlpha = standAlpha;
        const slabG = ctx.createLinearGradient(contentCx - 66, standY, contentCx - 66, standY + 14);
        slabG.addColorStop(0, '#475569');
        slabG.addColorStop(0.5, '#1E293B');
        slabG.addColorStop(1, '#0F172A');
        roundRectPath(ctx, contentCx - 66, standY, 132, 13, 4);
        ctx.fillStyle = slabG;
        ctx.fill();
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.72)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        const openAng = clamp(altitude / 90, 0, 1) * 0.78;
        for (const side of [-1, 1]) {
          ctx.save();
          ctx.translate(contentCx + side * 43, standY + 1);
          ctx.rotate(side * openAng);
          const armG = ctx.createLinearGradient(-4, -36, 4, 0);
          armG.addColorStop(0, '#64748B');
          armG.addColorStop(1, '#1E293B');
          ctx.fillStyle = armG;
          roundRectPath(ctx, -4, -38, 8, 38, 2);
          ctx.fill();
          ctx.strokeStyle = '#94A3B8';
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.fillStyle = '#334155';
          ctx.fillRect(side === -1 ? 2 : -14, -34, 12, 6);
          ctx.fillStyle = phase === 'launchpad' ? '#FBBF24' : '#38BDF8';
          ctx.beginPath();
          ctx.arc(0, -35, 2.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();
      }

      // 6. Zero-GC Pre-Baked Exhaust Plume Blits, Sparks & Shockwaves!
      for (let i = 0; i < exhaust.length; i++) {
        const e = exhaust[i];
        const spr = puffs[e.kind] || puffs.steam;
        if (!spr) continue;
        ctx.save();
        ctx.globalAlpha = clamp(e.life / e.maxLife, 0, 1) * (e.kind === 'steam' ? 0.45 : 0.74);
        ctx.drawImage(spr, e.x - e.r, e.y - e.r, e.r * 2, e.r * 2);
        ctx.restore();
      }

      for (let i = 0; i < sparks.length; i++) {
        const sp = sparks[i];
        const a = clamp(sp.life / sp.maxLife, 0, 1);
        const mag = Math.hypot(sp.vx, sp.vy) || 1;
        const dx = (sp.vx / mag) * sp.len;
        const dy = (sp.vy / mag) * sp.len;
        ctx.save();
        ctx.globalAlpha = a;
        ctx.strokeStyle = sp.color;
        ctx.lineWidth = 2.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(sp.x, sp.y);
        ctx.lineTo(sp.x - dx, sp.y - dy);
        ctx.stroke();
        ctx.restore();
      }

      for (let i = 0; i < shockwaves.length; i++) {
        const s = shockwaves[i];
        ctx.save();
        ctx.globalAlpha = clamp(s.life / s.maxLife, 0, 1) * 0.88;
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 3.8;
        ctx.beginPath();
        ctx.ellipse(s.x, s.y, s.r, s.r * 0.34, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 7. Hero AAA Heavy-Lift Rocket Sprite (with Squash/Stretch Recoil + Re-Entry Dive Plasma!)
      if (phase !== 'crashing') {
        const isFalling = isPlunging();
        const diveT = isFalling ? clamp(fallDuration / 2.6, 0, 1) : 0;
        const tilt =
          burnTimer > 0
            ? Math.sin(totalTime * 44) * 0.022
            : isFalling
              ? diveT * 0.42 + Math.sin(totalTime * (10 + diveT * 18)) * (0.09 + diveT * 0.06)
              : 0;
        const flamePow = burnTimer > 0 ? (plasmaMode ? 1.55 : 1.10) : phase === 'flying' && vy > 0 ? 0.30 : 0;

        ctx.save();
        ctx.translate(rocketX, rocketY);
        ctx.rotate(tilt);
        if (rocketStretch > 0.002) {
          ctx.scale(1 - rocketStretch * 0.55, 1 + rocketStretch);
        }

        // Fiery Atmospheric Re-Entry Heat Plasma Arc wrapping under the rocket during rapid dive!
        if (isFalling && diveT > 0.14) {
          const heatA = clamp((diveT - 0.14) * 1.15, 0, 0.92);
          ctx.save();
          ctx.globalAlpha = heatA;
          const rg = ctx.createRadialGradient(0, rocketH * 0.48, 4, 0, rocketH * 0.42, rocketW * 1.15);
          rg.addColorStop(0, 'rgba(254, 240, 138, 0.92)');
          rg.addColorStop(0.38, 'rgba(249, 115, 22, 0.65)');
          rg.addColorStop(0.75, 'rgba(225, 29, 72, 0.25)');
          rg.addColorStop(1, 'rgba(225, 29, 72, 0)');
          ctx.fillStyle = rg;
          ctx.beginPath();
          ctx.ellipse(0, rocketH * 0.44, rocketW * (0.85 + diveT * 0.35), rocketH * 0.22, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(254, 240, 138, 0.85)';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.arc(0, rocketH * 0.38, rocketW * 0.62, Math.PI * 0.15, Math.PI * 0.85);
          ctx.stroke();
          ctx.restore();
        }

        // Soft feathered Supersonic Mach Vapor Cone on PERFECT super-boost!
        if (flamePow > 1.2) {
          const cg = ctx.createLinearGradient(0, -rocketH * 0.56, 0, rocketH * 0.08);
          cg.addColorStop(0, 'rgba(224, 242, 254, 0.42)');
          cg.addColorStop(0.55, 'rgba(186, 230, 253, 0.18)');
          cg.addColorStop(1, 'rgba(224, 242, 254, 0)');
          ctx.fillStyle = cg;
          ctx.beginPath();
          ctx.moveTo(0, -rocketH * 0.58);
          ctx.quadraticCurveTo(rocketW * 0.72, -rocketH * 0.22, rocketW * 1.05, rocketH * 0.08);
          ctx.lineTo(-rocketW * 1.05, rocketH * 0.08);
          ctx.quadraticCurveTo(-rocketW * 0.72, -rocketH * 0.22, 0, -rocketH * 0.58);
          ctx.closePath();
          ctx.fill();
        }

        // Dynamic Multi-Nozzle Volumetric Exhaust Plumes
        if (flamePow > 0.05) {
          const flick = 0.88 + 0.24 * Math.sin(totalTime * 50);
          const nozY = rocketH * 0.455;
          const fLen = (48 + flamePow * 84) * flick;
          const fW = (10 + flamePow * 9) * (0.94 + 0.12 * Math.cos(totalTime * 38));

          const haloSpr = plasmaMode ? puffs.cyan : puffs.fire;
          if (haloSpr) {
            const hr = fLen * 0.82;
            ctx.save();
            ctx.globalAlpha = 0.62;
            ctx.drawImage(haloSpr, -hr, nozY + fLen * 0.35 - hr, hr * 2, hr * 2);
            ctx.restore();
          }

          const fg = ctx.createLinearGradient(0, nozY, 0, nozY + fLen);
          if (plasmaMode) {
            fg.addColorStop(0, '#FFFFFF');
            fg.addColorStop(0.24, '#A5F3FC');
            fg.addColorStop(0.60, '#38BDF8');
            fg.addColorStop(1, 'rgba(99, 102, 241, 0)');
          } else {
            fg.addColorStop(0, '#FFFBEB');
            fg.addColorStop(0.24, '#FDE047');
            fg.addColorStop(0.60, '#F97316');
            fg.addColorStop(1, 'rgba(220, 38, 38, 0)');
          }
          ctx.fillStyle = fg;
          ctx.beginPath();
          ctx.moveTo(-fW * 0.72, nozY);
          ctx.bezierCurveTo(-fW * 0.92, nozY + fLen * 0.38, -fW * 0.42, nozY + fLen * 0.78, 0, nozY + fLen);
          ctx.bezierCurveTo(fW * 0.42, nozY + fLen * 0.78, fW * 0.92, nozY + fLen * 0.38, fW * 0.72, nozY);
          ctx.closePath();
          ctx.fill();

          for (const side of [-1, 1]) {
            const sx = side * rocketW * 0.255;
            const sLen = fLen * 0.76;
            ctx.beginPath();
            ctx.moveTo(sx - fW * 0.38, nozY);
            ctx.bezierCurveTo(sx - fW * 0.42, nozY + sLen * 0.42, sx - fW * 0.18, nozY + sLen * 0.78, sx, nozY + sLen);
            ctx.bezierCurveTo(sx + fW * 0.18, nozY + sLen * 0.78, sx + fW * 0.42, nozY + sLen * 0.42, sx + fW * 0.38, nozY);
            ctx.closePath();
            ctx.fill();
          }

          ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
          for (let d = 0; d < 3; d++) {
            const dy = nozY + 13 + d * (fLen * 0.20);
            const dw = fW * (0.34 - d * 0.08);
            ctx.beginPath();
            ctx.moveTo(0, dy - 5);
            ctx.lineTo(dw, dy);
            ctx.lineTo(0, dy + 7);
            ctx.lineTo(-dw, dy);
            ctx.closePath();
            ctx.fill();
          }
        }

        // Studio Rocket Sprite (with 0ms pixel-matched vector fallback if decoding on Frame 0!)
        if (isImgReady(rocketSprite)) {
          ctx.drawImage(rocketSprite, -rocketW * 0.5, -rocketH * 0.5, rocketW, rocketH);
        } else {
          drawFallbackRocket(ctx, rocketW, rocketH);
        }

        if (isFalling) {
          const warnA = 0.25 + 0.25 * Math.sin(totalTime * 16);
          ctx.strokeStyle = `rgba(251, 113, 133, ${warnA})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.ellipse(0, 0, rocketW * 0.68, rocketH * 0.55, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      } else {
        const fbP = clamp(crashTimer / 1.15, 0, 1);
        const blastY = padRocketY + rocketH * 0.35;
        const outerR = 46 + fbP * 118;
        const smokeG = ctx.createRadialGradient(contentCx, blastY - fbP * 32, 10, contentCx, blastY - fbP * 32, outerR);
        smokeG.addColorStop(0, `rgba(254, 240, 138, ${Math.max(0, 0.96 - fbP * 0.7)})`);
        smokeG.addColorStop(0.32, `rgba(249, 115, 22, ${Math.max(0, 0.88 - fbP * 0.55)})`);
        smokeG.addColorStop(0.66, `rgba(185, 28, 28, ${Math.max(0, 0.58 - fbP * 0.4)})`);
        smokeG.addColorStop(1, 'rgba(30, 41, 59, 0)');
        ctx.fillStyle = smokeG;
        ctx.beginPath();
        ctx.arc(contentCx, blastY - fbP * 32, outerR, 0, Math.PI * 2);
        ctx.fill();
        for (const [ox, oy, sr] of [
          [-38 * fbP, -14 * fbP, 38 + fbP * 44],
          [40 * fbP, -18 * fbP, 36 + fbP * 42],
          [0, -48 * fbP, 34 + fbP * 52],
        ]) {
          const lobeG = ctx.createRadialGradient(contentCx + ox, blastY + oy, 4, contentCx + ox, blastY + oy, sr);
          lobeG.addColorStop(0, `rgba(255, 237, 213, ${Math.max(0, 0.85 - fbP * 0.8)})`);
          lobeG.addColorStop(0.45, `rgba(234, 88, 12, ${Math.max(0, 0.65 - fbP * 0.55)})`);
          lobeG.addColorStop(1, 'rgba(15, 23, 42, 0)');
          ctx.fillStyle = lobeG;
          ctx.beginPath();
          ctx.arc(contentCx + ox, blastY + oy, sr, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Flying crash debris
      for (let i = 0; i < debris.length; i++) {
        const d = debris[i];
        ctx.save();
        ctx.translate(d.x, d.y);
        ctx.rotate(d.rot);
        ctx.globalAlpha = clamp(d.life, 0, 1);
        ctx.fillStyle = d.color;
        ctx.fillRect(-d.w * 0.5, -d.h * 0.5, d.w, d.h);
        ctx.restore();
      }

      // 8. Milestone Banner & Emergency Fall Warning Chip!
      if (isPlunging()) {
        const pulse = 0.65 + 0.35 * Math.sin(totalTime * 14);
        ctx.save();
        ctx.globalAlpha = pulse;
        drawBadge(ctx, contentCx, flightTop + 16, '⚠️ 急坠警报！瞄准亮区点击救火！', {
          bg: 'rgba(136, 19, 55, 0.92)',
          color: '#FFE4E6',
          border: '#FB7185',
          fontSize: 12.2,
          h: 26,
          padX: 14,
          maxWidth: contentW - 14,
        });
        ctx.restore();
      } else if (milestoneBanner) {
        ctx.save();
        ctx.globalAlpha = clamp(milestoneBanner.timer * 2, 0, 1);
        drawBadge(ctx, contentCx, flightTop + 16, `★ ${milestoneBanner.name} (${milestoneBanner.altText}) ★`, {
          bg: 'rgba(10, 18, 36, 0.92)',
          color: milestoneBanner.col,
          border: milestoneBanner.col,
          fontSize: 12,
          h: 26,
          padX: 14,
          maxWidth: contentW - 14,
        });
        ctx.restore();
      }

      // Floating Feedback Popups
      for (let i = 0; i < popTexts.length; i++) {
        const p = popTexts[i];
        ctx.save();
        ctx.globalAlpha = clamp((p.life / p.maxLife) * 2.1, 0, 1);
        fillFittedText(ctx, p.text, p.x, p.y, contentW - 12, p.size, {
          weight: 900,
          color: p.color,
          strokeColor: 'rgba(6, 10, 20, 0.94)',
          strokeWidth: 4.5,
        });
        ctx.restore();
      }

      ctx.restore(); // end shake

      // Screen-edge speed flash on PERFECT boost or landmark breakthrough!
      if (edgeFlash > 0 && phase !== 'summary') {
        const ea = (edgeFlash / 0.22) * 0.26;
        ctx.save();
        ctx.strokeStyle = edgeFlashCol;
        ctx.globalAlpha = ea;
        ctx.lineWidth = 14;
        ctx.strokeRect(0, 0, w, h);
        ctx.restore();
      }

      // Full-screen touch shock ripples!
      for (let i = 0; i < tapRipples.length; i++) {
        const tr = tapRipples[i];
        ctx.save();
        ctx.globalAlpha = clamp(tr.life / tr.maxLife, 0, 1) * 0.72;
        ctx.strokeStyle = tr.color;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(tr.x, tr.y, tr.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 9 & 10. Top Hero Altitude HUD & Bottom Zero-Cooldown Cockpit Dashboard
      rectIgniteBtn = null;
      rectReplayBtn = null;
      rectPosterBtn = null;
      if (phase !== 'summary') {
        this.drawTopHud(ctx, contentX, safeTop + 2, contentW, hudH);
        this.drawCockpitDashboard(ctx, contentX, safeBot - dashH, contentW, dashH);
      } else {
        rectSoundBtn = null;
        rectFullscreenBtn = null;
        this.drawSummaryCard(ctx, w, h, safe);
      }

      // Confetti (hidden in pure screenshot mode!)
      if (!purePosterMode) {
        for (let i = 0; i < confetti.length; i++) {
          const c = confetti[i];
          ctx.save();
          ctx.translate(c.x, c.y);
          ctx.rotate(c.rot);
          ctx.globalAlpha = clamp(c.life, 0, 1);
          ctx.fillStyle = c.color;
          ctx.fillRect(-c.w * 0.5, -c.h * 0.5, c.w, c.h);
          ctx.restore();
        }
      }
    },

    drawAtmosphereAndSpace(ctx, w, h, stratT, spaceT, curLogM) {
      const sg = ctx.createLinearGradient(0, 0, 0, h);
      if (spaceT > 0.7) {
        sg.addColorStop(0, '#020617');
        sg.addColorStop(0.55, '#070E24');
        sg.addColorStop(1, '#0C1633');
      } else if (stratT > 0.25) {
        sg.addColorStop(0, '#03081C');
        sg.addColorStop(0.5, '#0D2558');
        sg.addColorStop(1, '#1E4C8A');
      } else {
        sg.addColorStop(0, '#103A7A');
        sg.addColorStop(0.55, '#2A72B8');
        sg.addColorStop(1, '#7CC4EE');
      }
      ctx.fillStyle = sg;
      ctx.fillRect(0, 0, w, h);

      // Seamless mirrored Deep Cosmos nebula (lazy-loaded after 800m!)
      if (spaceT > 0.04 && isImgReady(bgCosmos)) {
        ctx.save();
        ctx.globalAlpha = clamp(spaceT * 0.95, 0, 0.92);
        const period = h * 2;
        const shift = ((worldScroll * 0.045) % period + period) % period;
        for (let k = -1; k <= 1; k++) {
          const yBase = shift + k * period;
          if (yBase < h && yBase + h > 0) ctx.drawImage(bgCosmos, 0, yBase, w, h);
          const yMir = yBase - h;
          if (yMir < h && yMir + h > 0) {
            ctx.save();
            ctx.translate(0, yMir + h);
            ctx.scale(1, -1);
            ctx.drawImage(bgCosmos, 0, 0, w, h);
            ctx.restore();
          }
        }
        ctx.restore();
      }

      // Subtle iridescent cosmic aurora tint past Milky Way / Multiverse!
      if (Number.isFinite(curLogM) && curLogM > 19.5) {
        const mvA = clamp((curLogM - 19.5) / 8, 0, 0.24);
        const hueShift = (totalTime * 18) % 360;
        const ag = ctx.createLinearGradient(0, 0, w, h);
        ag.addColorStop(0, `hsla(${(275 + hueShift) % 360}, 85%, 55%, ${mvA})`);
        ag.addColorStop(0.5, `hsla(${(195 + hueShift) % 360}, 90%, 50%, ${mvA * 0.55})`);
        ag.addColorStop(1, 'rgba(2, 6, 23, 0)');
        ctx.fillStyle = ag;
        ctx.fillRect(0, 0, w, h);
      }

      // Twinkling stars & directional speed lines
      const starVis = clamp(stratT * 0.65 + spaceT * 0.75, 0, 1);
      if (starVis > 0.08) {
        const streakLen =
          phase === 'flying'
            ? burnTimer > 0
              ? plasmaMode
                ? 36
                : 22
              : vy < -50
                ? -26
                : 5
            : 0;
        ctx.save();
        for (let i = 0; i < stars.length; i++) {
          const st = stars[i];
          const sx = st.x * w;
          const sy = (((st.y * h + worldScroll * st.spd * 0.48) % (h + 40)) + (h + 40)) % (h + 40) - 20;
          const tw = 0.5 + 0.5 * Math.sin(totalTime * 3.4 + st.twinkle);
          ctx.globalAlpha = starVis * tw;
          if (Math.abs(streakLen) > 3) {
            ctx.strokeStyle = streakLen < 0 ? '#FDA4AF' : plasmaMode ? '#BAE6FD' : '#F8FAFC';
            ctx.lineWidth = st.r * 0.9;
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.lineTo(sx, sy + streakLen * st.spd);
            ctx.stroke();
          } else {
            ctx.fillStyle = '#F8FAFC';
            ctx.beginPath();
            ctx.arc(sx, sy, st.r, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }

      // Glowing Curved Azure Earth Horizon Arc visible between 45 km and 500,000 km!
      if (extraLog10 === 0 && altitude >= 45000 && altitude < 5e8) {
        const arcP = clamp((Math.log10(altitude) - 4.65) / 3.8, 0, 1);
        const earthR = w * 1.48;
        const earthY = h * 0.62 + earthR + arcP * 240;
        ctx.save();
        ctx.globalAlpha = clamp(1 - arcP * 0.82, 0, 0.94);
        const eg = ctx.createRadialGradient(w * 0.5, earthY, earthR - 24, w * 0.5, earthY, earthR + 42);
        eg.addColorStop(0, '#0C4A6E');
        eg.addColorStop(0.52, '#38BDF8');
        eg.addColorStop(0.70, 'rgba(186, 230, 253, 0.55)');
        eg.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = eg;
        ctx.beginPath();
        ctx.arc(w * 0.5, earthY, earthR + 42, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Coastal Spaceport Launchpad scrolls away smoothly as altitude climbs 0m -> 950m
      if (extraLog10 === 0 && altitude < 1100 && isImgReady(bgLaunchpad)) {
        ctx.save();
        const padAlpha = clamp(1 - altitude / 950, 0, 1);
        ctx.globalAlpha = padAlpha;
        const ir = bgLaunchpad.naturalWidth / bgLaunchpad.naturalHeight;
        const cr = w / h;
        let dw = w,
          dh = h,
          dx = 0,
          dy = 0;
        if (cr > ir) {
          dw = w;
          dh = w / ir;
          dy = h - dh;
        } else {
          dh = h;
          dw = h * ir;
          dx = (w - dw) * 0.5;
        }
        const padDrawY = dy + altitude * 0.95;
        ctx.drawImage(bgLaunchpad, dx, padDrawY, dw, dh);
        // Exact-RGB sky feather so scrolling launchpad top edge melts invisibly into sky gradient!
        if (padDrawY > -6) {
          const ty = clamp(padDrawY / Math.max(1, h), 0, 1);
          let sr, sgC, sb;
          if (ty <= 0.55) {
            const u = ty / 0.55;
            sr = Math.round(16 + (42 - 16) * u);
            sgC = Math.round(58 + (114 - 58) * u);
            sb = Math.round(122 + (184 - 122) * u);
          } else {
            const u = (ty - 0.55) / 0.45;
            sr = Math.round(42 + (124 - 42) * u);
            sgC = Math.round(114 + (196 - 114) * u);
            sb = Math.round(184 + (238 - 184) * u);
          }
          const seamH = 135;
          const seamG = ctx.createLinearGradient(0, padDrawY - 2, 0, padDrawY + seamH);
          seamG.addColorStop(0, `rgba(${sr}, ${sgC}, ${sb}, 1)`);
          seamG.addColorStop(0.42, `rgba(${sr}, ${sgC}, ${sb}, 0.62)`);
          seamG.addColorStop(1, `rgba(${sr}, ${sgC}, ${sb}, 0)`);
          ctx.globalAlpha = 1;
          ctx.fillStyle = seamG;
          ctx.fillRect(0, padDrawY - 2, w, seamH + 2);
        }
        ctx.restore();
      }

      // Pre-Baked Zero-GC Volumetric Cumulus Clouds (visible below 22 km!)
      if (extraLog10 === 0 && altitude < 22000 && altitude > 80 && puffs.steam) {
        const cVis = clamp(1 - (altitude - 10000) / 12000, 0, 1) * clamp(altitude / 320, 0, 1);
        ctx.save();
        for (let i = 0; i < clouds.length; i++) {
          const c = clouds[i];
          const cy = c.y + c.h * 0.5;
          ctx.globalAlpha = c.alpha * cVis * 0.85;
          ctx.drawImage(puffs.steam, c.x - c.w * 0.56, cy - c.h * 0.50 + 3, c.w * 0.56, c.h * 1.04);
          ctx.drawImage(puffs.steam, c.x - c.w * 0.36, cy - c.h * 0.72, c.w * 0.72, c.h * 1.36);
          ctx.drawImage(puffs.steam, c.x, cy - c.h * 0.46 + 2, c.w * 0.52, c.h * 0.96);
        }
        ctx.restore();
      }
    },

    drawAltimeterRuler(ctx, x, topY, botY) {
      if (botY - topY < 90) return;
      ctx.save();
      const rx = x + 4;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.34)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(rx, topY);
      ctx.lineTo(rx, botY);
      ctx.stroke();

      const spacing = 22;
      const offset = ((worldScroll * 0.42) % spacing + spacing) % spacing;
      for (let y = topY + offset; y <= botY; y += spacing) {
        const idx = Math.round((y - offset - topY) / spacing);
        const major = idx % 3 === 0;
        ctx.strokeStyle = major ? 'rgba(103, 232, 249, 0.65)' : 'rgba(148, 163, 184, 0.30)';
        ctx.beginPath();
        ctx.moveTo(rx, y);
        ctx.lineTo(rx + (major ? 12 : 6), y);
        ctx.stroke();
      }

      const midY = (topY + botY) * 0.5;
      ctx.fillStyle = isPlunging() ? '#FB7185' : '#FDE047';
      ctx.beginPath();
      ctx.moveTo(rx + 15, midY - 4);
      ctx.lineTo(rx + 7, midY);
      ctx.lineTo(rx + 15, midY + 4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    },

    drawTopHud(ctx, x, y, w, h) {
      ctx.save();
      const isFalling = isPlunging();
      const isCrashing = phase === 'crashing';
      roundRectPath(ctx, x, y, w, h, 18);
      ctx.fillStyle = 'rgba(8, 14, 28, 0.88)';
      ctx.fill();
      ctx.strokeStyle =
        isFalling || isCrashing
          ? 'rgba(251, 113, 133, 0.85)'
          : plasmaMode
            ? 'rgba(103, 232, 249, 0.78)'
            : 'rgba(56, 189, 248, 0.48)';
      ctx.lineWidth = isFalling || isCrashing ? 2.0 : 1.4;
      ctx.stroke();

      const { cur, next } = getLandmarkInfo(peakAltitude, peakExtraLog10);
      const r1Y = y + 18;
      const btnSz = 24;
      rectSoundBtn = { x: x + w - btnSz - 10, y: r1Y - btnSz * 0.5, w: btnSz, h: btnSz };
      roundRectPath(ctx, rectSoundBtn.x, rectSoundBtn.y, btnSz, btnSz, 12);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.42)';
      ctx.lineWidth = 1;
      ctx.stroke();
      fillFittedText(ctx, audio.muted ? '静' : '音', rectSoundBtn.x + btnSz * 0.5, r1Y + 0.5, 18, 11, {
        weight: 800,
        color: audio.muted ? '#94A3B8' : '#FDE047',
      });

      let rightEdge = rectSoundBtn.x - 6;
      if (isFeed) {
        const fsW = 40;
        rectFullscreenBtn = { x: rightEdge - fsW, y: r1Y - 11, w: fsW, h: 22 };
        roundRectPath(ctx, rectFullscreenBtn.x, rectFullscreenBtn.y, fsW, 22, 11);
        ctx.fillStyle = 'rgba(2, 132, 199, 0.34)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.62)';
        ctx.lineWidth = 1;
        ctx.stroke();
        fillFittedText(ctx, '全屏', rectFullscreenBtn.x + fsW * 0.5, r1Y + 0.5, fsW - 8, 10.8, {
          weight: 800,
          color: '#E0F2FE',
        });
        rightEdge = rectFullscreenBtn.x - 6;
      } else {
        rectFullscreenBtn = null;
      }

      // Row 1 Left: compact status badge + current surpassed landmark tag!
      const statusTxt =
        phase === 'launchpad'
          ? '准备发射'
          : isCrashing
            ? '💥 已坠毁'
            : isFalling
              ? '⚠️ 急坠中'
              : '上升中';
      const stW = 66;
      drawBadge(ctx, x + 10 + stW * 0.5, r1Y, statusTxt, {
        bg: isFalling || isCrashing ? 'rgba(225, 29, 72, 0.32)' : 'rgba(56, 189, 248, 0.20)',
        color: isFalling || isCrashing ? '#FDA4AF' : '#BAE6FD',
        border: isFalling || isCrashing ? 'rgba(251, 113, 133, 0.72)' : 'rgba(56, 189, 248, 0.48)',
        fontSize: 10.6,
        h: 21,
        padX: 7,
        maxWidth: stW,
      });

      const curTagLeft = x + 10 + stW + 8;
      const curTagMaxW = Math.max(60, rightEdge - curTagLeft - 4);
      fillFittedText(ctx, cur.badge, curTagLeft, r1Y + 0.5, curTagMaxW, 12.2, {
        weight: 900,
        color: cur.col,
        align: 'left',
      });

      // Row 2 (FULL WIDTH!): Hero Pure-Integer `km` Odometer with graceful multi-line wrap!
      const liveSeed = phase === 'flying' ? Math.floor(totalTime * 60) : peakDigitSeed;
      const altText = formatAltitude(altitude, extraLog10, liveSeed);
      const lines = splitIntegerLines(altText, 21);
      const altCol = isFalling || isCrashing ? '#FDA4AF' : extraLog10 > 0 || altitude >= 1000 ? '#FDE047' : '#F8FAFC';
      const maxNumW = w - 28;
      if (lines.length === 1) {
        const altFontSz = 31 * (1 + altPop * 0.38);
        fillFittedText(ctx, lines[0], x + 14, y + 53, maxNumW, altFontSz, {
          weight: 900,
          color: altCol,
          align: 'left',
        });
      } else {
        const baseSz = lines.length === 2 ? 19.5 : 15;
        const lineStep = lines.length === 2 ? 19 : 14;
        const startY = y + (lines.length === 2 ? 43 : 39);
        for (let i = 0; i < lines.length; i++) {
          fillFittedText(ctx, lines[i], x + 14, startY + i * lineStep, maxNumW, baseSz, {
            weight: 900,
            color: altCol,
            align: 'left',
          });
        }
      }

      // Row 3: Next Landmark pure-integer km target across full width + 3px progress bar
      const nextAltStr = formatAltitudeByLog(next.altLog, next.alt < 1e15 ? next.alt : null);
      fillFittedText(ctx, `目标 ${next.short} · ${nextAltStr}`, x + 14, y + h - 18, w - 28, 10.6, {
        weight: 700,
        color: '#94A3B8',
        align: 'left',
      });

      const prog = getLandmarkProgress(altitude, extraLog10, cur, next);
      const barX = x + 14;
      const barY = y + h - 7.5;
      const barW = w - 28;
      ctx.fillStyle = 'rgba(148, 163, 184, 0.22)';
      roundRectPath(ctx, barX, barY, barW, 3.2, 1.6);
      ctx.fill();
      if (prog > 0.005) {
        const fillW = Math.max(6, barW * prog);
        const pg = ctx.createLinearGradient(barX, barY, barX + fillW, barY);
        pg.addColorStop(0, '#38BDF8');
        pg.addColorStop(1, next.col || '#FDE047');
        ctx.fillStyle = pg;
        roundRectPath(ctx, barX, barY, fillW, 3.2, 1.6);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(barX + fillW, barY + 1.6, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    },

    drawCockpitDashboard(ctx, x, y, w, h) {
      ctx.save();
      const cx = x + w * 0.5;
      const cfg = getDifficultyConfig(boostLevel, sweetOffset);
      const canPress = phase === 'launchpad' || phase === 'flying';
      const isFalling = isPlunging();
      const onCore = canPress && Math.abs(needlePos - cfg.center) <= cfg.perfectHalf;

      // Brushed Metallic Aerospace Cockpit Console (flashes crimson briefly on misfire!)
      roundRectPath(ctx, x, y, w, h, 24);
      const pg = ctx.createLinearGradient(x, y, x, y + h);
      pg.addColorStop(0, missFlash > 0 ? 'rgba(65, 18, 36, 0.96)' : 'rgba(20, 30, 52, 0.94)');
      pg.addColorStop(0.5, 'rgba(11, 18, 34, 0.96)');
      pg.addColorStop(1, 'rgba(6, 10, 22, 0.98)');
      ctx.fillStyle = pg;
      ctx.fill();
      ctx.strokeStyle =
        missFlash > 0
          ? 'rgba(251, 113, 133, 0.98)'
          : onCore
            ? 'rgba(103, 232, 249, 0.95)'
            : isFalling
              ? 'rgba(251, 113, 133, 0.85)'
              : 'rgba(125, 211, 252, 0.42)';
      ctx.lineWidth = missFlash > 0 || onCore || isFalling ? 2.5 : 1.5;
      ctx.stroke();

      // Specular bezel line & rivets
      ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
      roundRectPath(ctx, x + 24, y + 2, w - 48, 2, 1);
      ctx.fill();
      ctx.fillStyle = 'rgba(148, 163, 184, 0.35)';
      for (const [rx, ry] of [
        [x + 14, y + 14],
        [x + w - 14, y + 14],
        [x + 14, y + h - 14],
        [x + w - 14, y + h - 14],
      ]) {
        ctx.beginPath();
        ctx.arc(rx, ry, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Live vertical climb/fall pure-integer speed readout
      if (phase === 'flying') {
        fillFittedText(ctx, formatVertSpeed(vy, extraLog10, Math.floor(totalTime * 60)), x + 20, y + 18, w - 40, 10.8, {
          weight: 800,
          color: vy >= 0 ? '#6EE7B7' : '#FDA4AF',
          align: 'left',
        });
      }

      // Bottom-up Gauge Geometry
      const footY = y + h - 13;
      const btnR = clamp(Math.min(w * 0.142, (h - 58) * 0.28), 33, 41);
      const btnCy = footY - 16 - (btnR + 7);
      const arcCy = btnCy + 6;
      const arcR = Math.min(w * 0.39, arcCy - (y + 32), 108);
      const startAng = Math.PI * 1.12;
      const endAng = Math.PI * 1.88;
      const span = endAng - startAng;
      const midAng = (startAng + endAng) * 0.5;
      const halfSpan = span * 0.5;
      const arcW = 15;

      const posToAng = (p) => midAng + clamp(p, -1, 1) * halfSpan;

      // 1. Base outer Crimson `哑火` Zone
      ctx.lineCap = 'butt';
      ctx.lineWidth = arcW;
      ctx.strokeStyle = boostLevel === 1 ? 'rgba(56, 189, 248, 0.42)' : 'rgba(225, 29, 72, 0.80)';
      ctx.beginPath();
      ctx.arc(cx, arcCy, arcR, startAng, endAng);
      ctx.stroke();

      // 2. Valid outer amber boost zone
      ctx.strokeStyle = '#F59E0B';
      ctx.beginPath();
      ctx.arc(cx, arcCy, arcR, posToAng(cfg.center - cfg.goodHalf), posToAng(cfg.center + cfg.goodHalf));
      ctx.stroke();

      // 3. Strong emerald boost zone
      ctx.strokeStyle = '#10B981';
      ctx.beginPath();
      ctx.arc(cx, arcCy, arcR, posToAng(cfg.center - cfg.greatHalf), posToAng(cfg.center + cfg.greatHalf));
      ctx.stroke();

      // 4. Golden High-Thrust Core Zone (zero-shadowBlur layered alpha halo for 60fps mobile perf!)
      const sweetAng = posToAng(cfg.center);
      const pStart = posToAng(cfg.center - cfg.perfectHalf);
      const pEnd = posToAng(cfg.center + cfg.perfectHalf);
      ctx.save();
      ctx.strokeStyle = onCore || targetFlash > 0 ? 'rgba(103, 232, 249, 0.34)' : 'rgba(253, 224, 71, 0.28)';
      ctx.lineWidth = arcW + (onCore || targetFlash > 0 ? 13 : 8);
      ctx.beginPath();
      ctx.arc(cx, arcCy, arcR, pStart, pEnd);
      ctx.stroke();
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = arcW + 3 + (targetFlash > 0 ? 2 : 0);
      ctx.beginPath();
      ctx.arc(cx, arcCy, arcR, pStart, pEnd);
      ctx.stroke();
      ctx.restore();

      // Dial tick marks
      for (let t = 0; t <= 14; t++) {
        const a = startAng + (span * t) / 14;
        const inner = arcR - arcW * 0.5 - 2;
        const outer = arcR + arcW * 0.5 + 3;
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.36)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * inner, arcCy + Math.sin(a) * inner);
        ctx.lineTo(cx + Math.cos(a) * outer, arcCy + Math.sin(a) * outer);
        ctx.stroke();
      }

      // Red misfire spark mark right where the player mistimed!
      if (missFlash > 0 && missNeedlePos !== null) {
        const ma = posToAng(missNeedlePos);
        const mx = cx + Math.cos(ma) * arcR;
        const my = arcCy + Math.sin(ma) * arcR;
        const maAlpha = clamp(missFlash / 0.26, 0, 1);
        ctx.save();
        ctx.globalAlpha = maAlpha;
        ctx.strokeStyle = '#FFE4E6';
        ctx.fillStyle = '#F43F5E';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(mx, my, 8 + (1 - maAlpha) * 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Golden star marker above core
      const starX = cx + Math.cos(sweetAng) * (arcR + 17);
      const starY = arcCy + Math.sin(sweetAng) * (arcR + 17);
      fillFittedText(ctx, '★', starX, starY, 24, onCore || targetFlash > 0 ? 15.5 : 13, {
        weight: 900,
        color: onCore ? '#67E8F9' : '#FDE047',
      });
      if (boostLevel >= 2) {
        fillFittedText(ctx, '哑火', cx - arcR - 5, arcCy - 18, 34, 9.8, { weight: 800, color: '#FDA4AF' });
        fillFittedText(ctx, '哑火', cx + arcR + 5, arcCy - 18, 34, 9.8, { weight: 800, color: '#FDA4AF' });
      }

      // Comet Glow Trail behind sweeping laser needle!
      if (needleTrail.length >= 2) {
        ctx.save();
        ctx.lineCap = 'round';
        for (let i = 1; i < needleTrail.length; i++) {
          const a0 = posToAng(needleTrail[i - 1]);
          const a1 = posToAng(needleTrail[i]);
          if (Math.abs(a1 - a0) < 0.001) continue;
          const frac = i / needleTrail.length;
          ctx.strokeStyle = onCore
            ? `rgba(103, 232, 249, ${(frac * 0.45).toFixed(2)})`
            : `rgba(253, 224, 71, ${(frac * 0.36).toFixed(2)})`;
          ctx.lineWidth = arcW * (0.35 + frac * 0.55);
          ctx.beginPath();
          ctx.arc(cx, arcCy, arcR, Math.min(a0, a1), Math.max(a0, a1));
          ctx.stroke();
        }
        ctx.restore();
      }

      // Sweeping Laser Needle (layered glow stroke instead of heavy shadowBlur!)
      const needleAng = posToAng(needlePos);
      ctx.save();
      ctx.translate(cx, arcCy);
      ctx.rotate(needleAng);
      ctx.lineCap = 'round';
      ctx.strokeStyle = onCore ? 'rgba(103, 232, 249, 0.42)' : 'rgba(253, 224, 71, 0.32)';
      ctx.lineWidth = onCore ? 10 : 7;
      ctx.beginPath();
      ctx.moveTo(arcR * 0.48, 0);
      ctx.lineTo(arcR + 9, 0);
      ctx.stroke();

      ctx.strokeStyle = onCore ? '#FFFFFF' : '#FDE047';
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      ctx.moveTo(arcR * 0.48, 0);
      ctx.lineTo(arcR + 8, 0);
      ctx.stroke();
      ctx.fillStyle = onCore ? '#67E8F9' : '#FFFFFF';
      ctx.beginPath();
      ctx.arc(arcR + 4, 0, 4.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Center 3D Backlit Aerospace Push Button (ALWAYS ACTIVE — ZERO COOLDOWN!)
      const scalePress = 1 - btnPressAnim * 0.09;
      const drawR = btnR * scalePress;
      rectIgniteBtn = { x: cx - btnR - 16, y: btnCy - btnR - 12, w: (btnR + 16) * 2, h: (btnR + 12) * 2 };

      if (canPress && (isFalling || onCore)) {
        const pulseR = btnR + 5.5 + Math.sin(totalTime * (isFalling ? 14 : 10)) * 2.5;
        ctx.strokeStyle = isFalling ? 'rgba(251, 113, 133, 0.85)' : 'rgba(103, 232, 249, 0.78)';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.arc(cx, btnCy, pulseR, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Active Afterburner Fuel Arc around button (shows longer late-game burn visually — zero cooldown!)
      if (phase === 'flying' && burnTimer > 0 && burnDuration > 0) {
        const frac = clamp(burnTimer / burnDuration, 0, 1);
        const ringR = drawR + 5.8;
        ctx.save();
        ctx.lineCap = 'round';
        ctx.strokeStyle = plasmaMode ? 'rgba(103, 232, 249, 0.28)' : 'rgba(253, 224, 71, 0.24)';
        ctx.lineWidth = 6.5;
        ctx.beginPath();
        ctx.arc(cx, btnCy, ringR, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * frac);
        ctx.stroke();
        ctx.strokeStyle = plasmaMode ? '#67E8F9' : '#FDE047';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.arc(cx, btnCy, ringR, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * frac);
        ctx.stroke();
        ctx.restore();
      }

      ctx.beginPath();
      ctx.arc(cx, btnCy, drawR + 2.5, 0, Math.PI * 2);
      ctx.fillStyle = onCore ? '#67E8F9' : canPress ? '#94A3B8' : '#334155';
      ctx.fill();

      const btnG = ctx.createRadialGradient(cx - drawR * 0.28, btnCy - drawR * 0.32, 4, cx, btnCy, drawR);
      if (phase === 'crashing') {
        btnG.addColorStop(0, '#450A0A');
        btnG.addColorStop(1, '#1C0A0A');
      } else if (onCore) {
        btnG.addColorStop(0, '#FEF08A');
        btnG.addColorStop(0.45, '#F59E0B');
        btnG.addColorStop(1, '#B45309');
      } else {
        btnG.addColorStop(0, '#FB7185');
        btnG.addColorStop(0.5, '#E11D48');
        btnG.addColorStop(1, '#881337');
      }
      ctx.beginPath();
      ctx.arc(cx, btnCy, drawR, 0, Math.PI * 2);
      ctx.fillStyle = btnG;
      ctx.fill();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.beginPath();
      ctx.ellipse(cx, btnCy - drawR * 0.36, drawR * 0.54, drawR * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();

      const mainLbl =
        phase === 'launchpad' ? '点火' : phase === 'crashing' ? '坠毁' : isFalling ? '救火!' : '助燃!';
      const subLbl =
        phase === 'launchpad' ? '点击发射' : phase === 'crashing' ? '已触地' : isFalling ? '防坠重启' : '随时加速';

      fillFittedText(ctx, mainLbl, cx, btnCy - 5, drawR * 1.68, 17.5, {
        weight: 900,
        color: canPress ? '#FFFFFF' : '#94A3B8',
      });
      fillFittedText(ctx, subLbl, cx, btnCy + 14, drawR * 1.6, 10.5, {
        weight: 800,
        color: onCore ? '#451A03' : canPress ? '#FFE4E6' : '#64748B',
      });

      const footText =
        phase === 'launchpad'
          ? '轻触屏幕任意处点火 · 冲出太阳系直抵无限平行宇宙！'
          : phase === 'crashing'
            ? '火箭触地坠毁 · 正在生成专属高度海报…'
            : isFalling
              ? '正在急坠！落地前瞄准亮区轻触任意处即可救火！'
              : '全屏轻触无冷却助燃 · 高度无限增长无上限！';
      fillFittedText(ctx, footText, cx, footY, w - 20, 10.5, {
        weight: 800,
        color: isFalling ? '#FDA4AF' : '#CBD5E1',
      });

      ctx.restore();
    },

    // =========================================================================
    // Pure Full-Screen Surpassed-Landmark Share Poster!
    // Background = bespoke 9:16 scenic artwork of the EXACT landmark surpassed
    // (including poster_galaxy.jpg & poster_multiverse.jpg!).
    // Foreground = ONLY Hero Fixed-km Altitude + `超越 XXX` (ZERO extra clutter!).
    // =========================================================================
    drawSummaryCard(ctx, w, h, safe) {
      ctx.save();
      const { cur } = getLandmarkInfo(peakAltitude, peakExtraLog10);
      const accent = cur.col || '#FDE047';
      const safeTop = Math.max(20, safe ? safe.top : 24);
      const safeBot = Math.min(h - 20, safe ? safe.bottom : h - 24);
      const cx = w * 0.5;

      // 1. Full-Bleed Surpassed Landmark Scenic Artwork Background
      const fallbackG = ctx.createLinearGradient(0, 0, 0, h);
      fallbackG.addColorStop(0, '#070E24');
      fallbackG.addColorStop(0.55, '#0F1E3C');
      fallbackG.addColorStop(1, '#020617');
      ctx.fillStyle = fallbackG;
      ctx.fillRect(0, 0, w, h);

      const posterImg = cur && cur.poster ? loadImg(`${cur.poster}?v=${ASSET_VER}`) : null;
      if (isImgReady(posterImg)) {
        const ir = posterImg.naturalWidth / posterImg.naturalHeight;
        const cr = w / h;
        let dw = w,
          dh = h,
          dx = 0,
          dy = 0;
        if (cr > ir) {
          dw = w;
          dh = w / ir;
          dy = (h - dh) * 0.5;
        } else {
          dh = h;
          dw = h * ir;
          dx = (w - dw) * 0.5;
        }
        ctx.drawImage(posterImg, dx, dy, dw, dh);
      }

      // 2. Cinematic Top Sky Scrim (bottom scrim ONLY when buttons are visible!)
      const topScrim = ctx.createLinearGradient(0, 0, 0, h * 0.38);
      topScrim.addColorStop(0, 'rgba(3, 8, 22, 0.72)');
      topScrim.addColorStop(0.65, 'rgba(3, 8, 22, 0.28)');
      topScrim.addColorStop(1, 'rgba(3, 8, 22, 0)');
      ctx.fillStyle = topScrim;
      ctx.fillRect(0, 0, w, h * 0.38);

      if (!purePosterMode) {
        const botScrim = ctx.createLinearGradient(0, h * 0.75, 0, h);
        botScrim.addColorStop(0, 'rgba(3, 8, 22, 0)');
        botScrim.addColorStop(0.55, 'rgba(3, 8, 22, 0.50)');
        botScrim.addColorStop(1, 'rgba(3, 8, 22, 0.84)');
        ctx.fillStyle = botScrim;
        ctx.fillRect(0, h * 0.75, w, h * 0.25);
      }

      // 3. Pure Minimal Upper-Sky Typography: ONLY Pure Full-Integer km Altitude + What You Surpassed!
      const heroAlt = formatAltitude(peakAltitude, peakExtraLog10, peakDigitSeed);
      const heroLines = splitIntegerLines(heroAlt, 16);
      const baseHeroY = safeTop + (h < 700 ? 46 : 68);
      const heroFontSz =
        heroLines.length === 1
          ? h < 700
            ? 48
            : 56
          : heroLines.length === 2
            ? h < 700
              ? 34
              : 40
            : h < 700
              ? 26
              : 30;
      const heroStep = heroFontSz * 1.12;
      ctx.save();
      ctx.shadowColor = 'rgba(2, 6, 23, 0.78)';
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 4;
      for (let i = 0; i < heroLines.length; i++) {
        fillFittedText(ctx, heroLines[i], cx, baseHeroY + i * heroStep, w - 32, heroFontSz, {
          weight: 900,
          color: '#FDE047',
          strokeColor: 'rgba(15, 23, 42, 0.86)',
          strokeWidth: heroLines.length === 1 ? 5 : 4,
        });
      }
      ctx.restore();

      const lastHeroY = baseHeroY + (heroLines.length - 1) * heroStep;
      const lineY = lastHeroY + (h < 700 ? 30 : 36);
      const lineG = ctx.createLinearGradient(cx - 52, lineY, cx + 52, lineY);
      lineG.addColorStop(0, 'rgba(253, 224, 71, 0)');
      lineG.addColorStop(0.5, accent);
      lineG.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = lineG;
      ctx.fillRect(cx - 52, lineY, 104, 2);

      const titleY = lineY + (h < 700 ? 28 : 32);
      const surpassLine = cur.idx > 0 ? `超越 ${cur.name}` : '未超越 哈利法塔';
      ctx.save();
      ctx.shadowColor = 'rgba(2, 6, 23, 0.85)';
      ctx.shadowBlur = 14;
      fillFittedText(ctx, surpassLine, cx, titleY, w - 36, h < 700 ? 21 : 24, {
        weight: 900,
        color: '#FFFFFF',
        strokeColor: 'rgba(2, 6, 23, 0.82)',
        strokeWidth: 3.5,
      });
      ctx.restore();

      // 4. Bottom Action Pills (completely invisible in pure screenshot share mode!)
      if (!purePosterMode) {
        const btnAreaW = Math.min(isFeed ? w - 88 : w - 48, 300);
        const btnCx = isFeed ? Math.min(cx, (w - 64) * 0.5 + 8) : cx;

        rectReplayBtn = { x: btnCx - btnAreaW * 0.5, y: safeBot - 102, w: btnAreaW, h: 48 };
        drawPillButton(ctx, rectReplayBtn, '🚀 再冲一次', {
          bg: '#E11D48',
          bgBottom: '#881337',
          text: '#FFF1F2',
          border: 'rgba(253, 224, 71, 0.92)',
          fontSize: 16.5,
          radius: 24,
          shimmer: totalTime,
        });

        rectPosterBtn = { x: btnCx - (btnAreaW - 24) * 0.5, y: safeBot - 44, w: btnAreaW - 24, h: 36 };
        roundRectPath(ctx, rectPosterBtn.x, rectPosterBtn.y, rectPosterBtn.w, rectPosterBtn.h, 18);
        ctx.fillStyle = 'rgba(8, 15, 32, 0.62)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.45)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        fillFittedText(ctx, '隐藏按钮 · 截屏分享', btnCx, rectPosterBtn.y + 18, rectPosterBtn.w - 16, 12.5, {
          weight: 800,
          color: '#F1F5F9',
        });
      }

      ctx.restore();
    },
  };
}
