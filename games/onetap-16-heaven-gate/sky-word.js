import { roundRectPath } from '../../shared/canvas-ui.js';

export const SKY_FONTS = [
  {
    id: 'xingkai',
    shortLabel: '行楷',
    label: '马善政·霸道行楷',
    family: 'HeavenCalligraphy',
    url: './assets/fonts/MaShanZheng.woff2',
    scale: 1.0,
  },
  {
    id: 'jiancao',
    shortLabel: '剑草',
    label: '志莽·狂放剑草',
    family: 'HeavenSwordCursive',
    url: './assets/fonts/ZhiMangXing.woff2',
    scale: 1.06,
  },
];

// Three authentic Jian Lai Sword-Qi Great Wall stone-carving styles:
// 1. ember ("古壁残焰"): Deep pitch-black chiseled rock trench + smoldering molten sword-fire deep inside the groove
// 2. frost ("太白剑痕"): Razor basalt gouge + cold piercing cyan-white immortal sword-qi humming in the carved core
// 3. raw   ("苍壁古碑"): Pure brutal unlit chiseled ancient granite relief — zero glow, 100% gritty monument gravitas
export const SKY_STYLES = [
  {
    id: 'ember',
    shortLabel: '残焰',
    icon: '🔥',
    label: '古壁残焰',
    hasCoreGlow: true,
    coreErodePx: 10.5,
    coreStops: [
      [0.0, '#7C2D12'],
      [0.24, '#DC2626'],
      [0.54, '#F97316'],
      [0.82, '#FDE047'],
      [1.0, '#FFFBEB'],
    ],
    innerRimCol: 'rgba(196, 166, 132, 0.42)',
    outerLipCol: 'rgba(202, 188, 166, 0.56)',
    scorchCol: 'rgba(10, 8, 7, 0.62)',
    recessDepth: 11,
    hotRgb: '255, 196, 92',
    pulseRgb: '249, 115, 22',
    slashOuter: 'rgba(249, 115, 22, 0.85)',
    slashInner: 'rgba(255, 251, 235, 0.98)',
    emberStops: [
      [0.0, 'rgba(255, 250, 235, 0.95)'],
      [0.30, 'rgba(251, 146, 60, 0.62)'],
      [0.68, 'rgba(194, 65, 12, 0.18)'],
      [1.0, 'rgba(194, 65, 12, 0)'],
    ],
    sparkColors: ['#FFFBEB', '#FDE047', '#FB923C', '#EA580C'],
    accentBorder: 'rgba(249, 115, 22, 0.52)',
    accentText: '#FED7AA',
  },
  {
    id: 'frost',
    shortLabel: '剑痕',
    icon: '❄️',
    label: '太白剑痕',
    hasCoreGlow: true,
    coreErodePx: 11.5,
    coreStops: [
      [0.0, '#0C4A6E'],
      [0.26, '#0284C7'],
      [0.58, '#22D3EE'],
      [0.86, '#CFFAFE'],
      [1.0, '#FFFFFF'],
    ],
    innerRimCol: 'rgba(168, 200, 214, 0.42)',
    outerLipCol: 'rgba(194, 208, 214, 0.54)',
    scorchCol: 'rgba(6, 12, 18, 0.64)',
    recessDepth: 11,
    hotRgb: '165, 243, 252',
    pulseRgb: '34, 211, 238',
    slashOuter: 'rgba(56, 189, 248, 0.88)',
    slashInner: 'rgba(240, 253, 255, 0.98)',
    emberStops: [
      [0.0, 'rgba(240, 253, 255, 0.95)'],
      [0.32, 'rgba(103, 232, 249, 0.56)'],
      [0.68, 'rgba(14, 116, 144, 0.16)'],
      [1.0, 'rgba(14, 116, 144, 0)'],
    ],
    sparkColors: ['#FFFFFF', '#CFFAFE', '#67E8F9', '#38BDF8'],
    accentBorder: 'rgba(56, 189, 248, 0.52)',
    accentText: '#BAE6FD',
  },
  {
    id: 'raw',
    shortLabel: '古碑',
    icon: '🪨',
    label: '苍壁古碑',
    hasCoreGlow: false,
    coreErodePx: 14,
    coreStops: null,
    innerRimCol: 'rgba(176, 166, 148, 0.38)',
    outerLipCol: 'rgba(198, 186, 164, 0.56)',
    scorchCol: 'rgba(8, 9, 12, 0.58)',
    recessDepth: 14,
    hotRgb: '254, 226, 165',
    pulseRgb: '214, 198, 172',
    slashOuter: 'rgba(253, 224, 71, 0.82)',
    slashInner: 'rgba(255, 255, 255, 0.98)',
    emberStops: [
      [0.0, 'rgba(245, 235, 214, 0.75)'],
      [0.36, 'rgba(196, 178, 150, 0.34)'],
      [0.72, 'rgba(120, 108, 92, 0.10)'],
      [1.0, 'rgba(120, 108, 92, 0)'],
    ],
    sparkColors: ['#FFFBEB', '#FDE68A', '#D6D3D1', '#A8A29E'],
    accentBorder: 'rgba(214, 202, 180, 0.48)',
    accentText: '#E7E5E4',
  },
];

// Iconic Jian Lai / Sword Qi Great Wall single characters
export const SKY_WORDS = [
  '猛', '剑', '道', '赢', '破', '斩', '齐', '陈', '董',
  '发', '顺', '富', '旺', '稳', '爽', '绝', '成', '燃',
  '侠', '定', '镇', '杀', '傲', '狂', '尊', '霸', '巅',
  '神', '天', '归', '守', '平', '安', '萍', '吉', '胜',
];

export const HOT_QUICK_WORDS = ['猛', '剑', '赢', '破', '道', '斩', '发', '顺'];

const BLESSING_WORD_HINTS = {
  h1_zero_inch_god: ['剑', '猛', '破', '绝'],
  h2_vip_blackcard: ['赢', '猛', '顺', '发'],
  h3_unyielding_ancestor: ['猛', '斩', '破', '燃'],
  r1_god_edict: ['道', '镇', '成', '顺'],
  r2_rich_rain: ['发', '富', '赢', '旺'],
  r3_dragon_luck: ['猛', '胜', '巅', '燃'],
  r4_peach_blossom: ['萍', '安', '顺', '归'],
  e1_zero_overtime: ['爽', '稳', '安', '顺'],
  e2_exam_pass: ['稳', '成', '赢', '巅'],
  e3_health_body: ['安', '平', '守', '顺'],
  e4_promotion: ['猛', '破', '成', '赢'],
  e5_boss_quiet: ['镇', '定', '稳', '爽'],
  c1_clear_mist: ['剑', '道', '明', '破'],
  c2_good_mood: ['安', '平', '顺', '稳'],
  c3_lucky_day: ['吉', '顺', '赢', '发'],
  c4_peace_joy: ['平', '安', '守', '归'],
};

const loadedFontIds = new Set();
const fontPromises = new Map();
const fontListeners = new Set();

export function getSkyStyleMeta(styleId) {
  return SKY_STYLES.find((s) => s.id === styleId) || SKY_STYLES[0];
}

export function getSkyFontMeta(fontId) {
  return SKY_FONTS.find((f) => f.id === fontId) || SKY_FONTS[0];
}

export function getNextSkyStyleId(curId) {
  const idx = SKY_STYLES.findIndex((s) => s.id === curId);
  return SKY_STYLES[(idx + 1) % SKY_STYLES.length].id;
}

export function getNextSkyFontId(curId) {
  const idx = SKY_FONTS.findIndex((f) => f.id === curId);
  return SKY_FONTS[(idx + 1) % SKY_FONTS.length].id;
}

export function isCalligraphyFontReady(fontId = 'xingkai') {
  return loadedFontIds.has(getSkyFontMeta(fontId).id);
}

export function onCalligraphyFontReady(cb) {
  if (typeof cb !== 'function') return () => {};
  fontListeners.add(cb);
  return () => fontListeners.delete(cb);
}

function loadSingleFont(fontMeta) {
  if (loadedFontIds.has(fontMeta.id)) return Promise.resolve(true);
  if (fontPromises.has(fontMeta.id)) return fontPromises.get(fontMeta.id);
  if (typeof document === 'undefined' || !document.fonts) return Promise.resolve(false);

  const p = (async () => {
    try {
      if (typeof FontFace !== 'undefined') {
        const ff = new FontFace(fontMeta.family, `url(${fontMeta.url}) format("woff2")`, {
          weight: '400',
          style: 'normal',
          display: 'swap',
        });
        const loaded = await ff.load();
        document.fonts.add(loaded);
      } else {
        await document.fonts.load(`400 72px "${fontMeta.family}"`);
      }
      loadedFontIds.add(fontMeta.id);
      for (const fn of fontListeners) {
        try { fn(fontMeta.id); } catch (_) {}
      }
      return true;
    } catch (_) {
      return false;
    }
  })();
  fontPromises.set(fontMeta.id, p);
  return p;
}

/**
 * Lazy-load bundled master calligraphy fonts (MaShanZheng primary, ZhiMangXing right behind it).
 * Zero bytes downloaded in Feed or Detail first paint!
 */
export function ensureCalligraphyFont(priorityFontId = 'xingkai') {
  const primary = getSkyFontMeta(priorityFontId);
  const pr = loadSingleFont(primary);
  pr.then(() => {
    for (const f of SKY_FONTS) {
      if (f.id !== primary.id) loadSingleFont(f);
    }
  });
  return pr;
}

export function extractSingleChar(raw) {
  if (!raw) return '';
  const trimmed = String(raw).replace(/\s+/g, '');
  if (!trimmed) return '';
  if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    const seg = new Intl.Segmenter('zh-CN', { granularity: 'grapheme' });
    for (const item of seg.segment(trimmed)) {
      if (item.segment) return item.segment;
    }
  }
  return Array.from(trimmed)[0] || '';
}

export function pickRandomSkyWord(excludeChar = '') {
  const pool = excludeChar ? SKY_WORDS.filter((w) => w !== excludeChar) : SKY_WORDS;
  return pool[Math.floor(Math.random() * pool.length)] || '猛';
}

export function pickDefaultWordForBlessing(blessing) {
  const hints = blessing && BLESSING_WORD_HINTS[blessing.id];
  if (hints && hints.length > 0) {
    return hints[Math.floor(Math.random() * hints.length)];
  }
  return pickRandomSkyWord('');
}

/**
 * Anchor the colossal carved character dead-center onto the towering protruding bastion
 * stone slab of sword_wall_monolith.webp (x = 50.5%, y = 37%..41%), cleanly above the lone
 * bamboo-hat swordsman gazing up from the rampart below!
 */
export function getSkySanctuaryRect(w, h, topSafe = 44, cardTopY = null) {
  const cx = Math.round(w * 0.505);
  // Anchor physically to the central bastion stone slab (y=37.2%) so toggling Clean Wallpaper Mode
  // keeps the carving welded to the exact same granite bricks (only lifting slightly on very short screens)!
  const idealCy = Math.round(h * 0.372);
  const maxUsableBottom = typeof cardTopY === 'number' ? (cardTopY - 46) : (h * 0.72);
  const usableH = Math.max(168, maxUsableBottom - topSafe);
  const spriteSize = Math.round(Math.min(w * 0.72, usableH * 0.96, 294));
  const maxCy = typeof cardTopY === 'number'
    ? Math.round(cardTopY - 46 - spriteSize * 0.42)
    : idealCy;
  const cy = Math.max(Math.round(topSafe + spriteSize * 0.42), Math.min(idealCy, maxCy));
  return { cx, cy, spriteSize, diameter: spriteSize };
}

// =========================================================================
// Pre-baked Zero-ShadowBlur FX Sprites (Dust, Embers, Sword Slashes)
// =========================================================================
const fxSpriteCache = new Map();
let sharedDustSprite = null;

function makeGlowSprite(stops, size = 64) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = size * 0.5;
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  for (let i = 0; i < stops.length; i++) g.addColorStop(stops[i][0], stops[i][1]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function makeSlashSprite(outerCol, innerCol) {
  const w = 340;
  const h = 42;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const cy = h * 0.5;

  const gOut = ctx.createLinearGradient(0, cy, w, cy);
  gOut.addColorStop(0.0, 'rgba(255,255,255,0)');
  gOut.addColorStop(0.28, outerCol);
  gOut.addColorStop(0.74, innerCol);
  gOut.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = gOut;
  ctx.beginPath();
  ctx.moveTo(0, cy);
  ctx.quadraticCurveTo(w * 0.64, cy - 15, w, cy);
  ctx.quadraticCurveTo(w * 0.64, cy + 15, 0, cy);
  ctx.closePath();
  ctx.fill();

  const gCore = ctx.createLinearGradient(w * 0.08, cy, w, cy);
  gCore.addColorStop(0.0, 'rgba(255,255,255,0)');
  gCore.addColorStop(0.55, '#FFFFFF');
  gCore.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = gCore;
  ctx.beginPath();
  ctx.moveTo(w * 0.08, cy);
  ctx.quadraticCurveTo(w * 0.68, cy - 3.6, w * 0.99, cy);
  ctx.quadraticCurveTo(w * 0.68, cy + 3.6, w * 0.08, cy);
  ctx.closePath();
  ctx.fill();
  return c;
}

function getDustSprite() {
  if (sharedDustSprite) return sharedDustSprite;
  sharedDustSprite = makeGlowSprite([
    [0.0, 'rgba(182, 168, 146, 0.52)'],
    [0.38, 'rgba(136, 124, 108, 0.28)'],
    [0.74, 'rgba(84, 78, 72, 0.08)'],
    [1.0, 'rgba(60, 56, 52, 0)'],
  ], 96);
  return sharedDustSprite;
}

function getThemeFxSprites(styleId) {
  const style = getSkyStyleMeta(styleId);
  if (fxSpriteCache.has(style.id)) return fxSpriteCache.get(style.id);
  const pack = {
    ember: makeGlowSprite(style.emberStops, 48),
    slash: makeSlashSprite(style.slashOuter, style.slashInner),
  };
  fxSpriteCache.set(style.id, pack);
  return pack;
}

// =========================================================================
// Subtle Weathered Centuries-Old Predecessor Scars on Distant Wall Wings
// ("天地间有一堵城墙，历代剑仙皆于此留字")
// =========================================================================
const relicCache = new Map();

function getRelicScarSprite(ch) {
  if (relicCache.has(ch)) return relicCache.get(ch);
  const size = 96;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const family = loadedFontIds.has('xingkai')
    ? '"HeavenCalligraphy", "Kaiti SC", "STKaiti", serif'
    : '"Kaiti SC", "STKaiti", "Songti SC", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `400 58px ${family}`;

  // Lower-right grazing weathered limestone catchlight
  ctx.fillStyle = 'rgba(218, 206, 186, 0.24)';
  ctx.fillText(ch, 49.5, 50.2);

  // Pitch-dark weathered shallow stone groove
  ctx.fillStyle = 'rgba(8, 10, 14, 0.72)';
  ctx.fillText(ch, 48, 48.5);

  // Inner deeper upper-left recess
  ctx.fillStyle = 'rgba(2, 3, 5, 0.85)';
  ctx.fillText(ch, 47.4, 47.8);

  relicCache.set(ch, c);
  return c;
}

// =========================================================================
// TRUE PHYSICAL 3D RECESSED STONE-CARVING ENGINE ("剑气长城 · 一剑刻壁")
// Pre-bakes a 3-layer sprite pack ONCE per char/style/font (0 runtime GC!):
//   - base:  512x512 deeply chiseled basalt trench + real sampled wall stone
//            + 11-14px upper-left recessed cliff overhang shadow
//            + sunlit chipped lower-right rock lip
//            + real boundary-anchored spider-web shattered stone cracks
//            + optional eroded-center smoldering molten/ice sword-qi core!
//   - hot:   256x256 incandescent freshly-cleaved white-hot fissure flash (cools over 1.0s)
//   - pulse: 256x256 subtle breathing residual sword-intent core (null in pure raw stone mode)
// =========================================================================
function makeSeededRand(seedInit) {
  let s = (Math.abs(Math.floor(seedInit)) % 2147483646) + 1;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function extractGlyphEdgeAnchors(maskCanvas, rand) {
  const gs = 64;
  const sm = document.createElement('canvas');
  sm.width = gs;
  sm.height = gs;
  const sCtx = sm.getContext('2d');
  if (!sCtx) return [];
  sCtx.drawImage(maskCanvas, 0, 0, gs, gs);
  const data = sCtx.getImageData(0, 0, gs, gs).data;

  const edges = [];
  const scale = maskCanvas.width / gs;
  for (let y = 2; y < gs - 2; y++) {
    for (let x = 2; x < gs - 2; x++) {
      const a = data[(y * gs + x) * 4 + 3];
      if (a < 130) continue;
      // Check outward neighbors to find real stone boundary & normal direction
      let nx = 0;
      let ny = 0;
      let emptyCount = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const na = data[((y + dy) * gs + (x + dx)) * 4 + 3];
          if (na < 48) {
            nx += dx;
            ny += dy;
            emptyCount++;
          }
        }
      }
      if (emptyCount >= 2) {
        const len = Math.hypot(nx, ny) || 1;
        edges.push({
          x: (x + 0.5) * scale,
          y: (y + 0.5) * scale,
          nx: nx / len,
          ny: ny / len,
          convex: emptyCount,
        });
      }
    }
  }
  if (edges.length === 0) return [];

  // Deterministic Fisher-Yates shuffle, preferring sharp stroke tips (high emptyCount)
  for (let i = edges.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = edges[i];
    edges[i] = edges[j];
    edges[j] = tmp;
  }
  edges.sort((a, b) => b.convex - a.convex);

  // Pick up to 24 well-spaced crack roots around the REAL character silhouette
  const picked = [];
  const minDist = 26;
  for (let i = 0; i < edges.length && picked.length < 24; i++) {
    const cand = edges[i];
    let ok = true;
    for (let k = 0; k < picked.length; k++) {
      if (Math.hypot(cand.x - picked[k].x, cand.y - picked[k].y) < minDist) {
        ok = false;
        break;
      }
    }
    if (ok) picked.push(cand);
  }
  return picked;
}

function drawRockFractureCracks(ctx, anchors, rand, isRawStone) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (let i = 0; i < anchors.length; i++) {
    const a = anchors[i];
    const major = i < 11;
    const segs = major ? (4 + Math.floor(rand() * 3)) : (2 + Math.floor(rand() * 3));
    const stepLen = major ? (10 + rand() * 11) : (6 + rand() * 8);
    let ang = Math.atan2(a.ny, a.nx) + (rand() - 0.5) * 0.45;
    let px = a.x - a.nx * 2;
    let py = a.y - a.ny * 2;
    const pts = [{ x: px, y: py }];
    const branches = [];

    for (let s = 0; s < segs; s++) {
      ang += (rand() - 0.5) * 0.72;
      const dist = stepLen * (1 - s * 0.10);
      px += Math.cos(ang) * dist;
      py += Math.sin(ang) * dist;
      pts.push({ x: px, y: py });
      if (major && s >= 1 && s <= 3 && rand() > 0.48) {
        const bAng = ang + (rand() > 0.5 ? 1 : -1) * (0.45 + rand() * 0.55);
        const bLen = 10 + rand() * 16;
        const bx1 = px + Math.cos(bAng) * bLen * 0.55;
        const by1 = py + Math.sin(bAng) * bLen * 0.55;
        const bx2 = bx1 + Math.cos(bAng + (rand() - 0.5) * 0.6) * bLen * 0.55;
        const by2 = by1 + Math.sin(bAng + (rand() - 0.5) * 0.6) * bLen * 0.55;
        branches.push([{ x: px, y: py }, { x: bx1, y: by1 }, { x: bx2, y: by2 }]);
      }
    }

    const baseW = (major ? 2.5 : 1.55) * (isRawStone ? 1.15 : 1.0);

    // 1. Subtle lower-right grazing sunlit cracked rock lip
    ctx.strokeStyle = 'rgba(228, 216, 194, 0.34)';
    ctx.lineWidth = baseW * 0.65;
    ctx.beginPath();
    for (let k = 0; k < pts.length; k++) {
      if (k === 0) ctx.moveTo(pts[k].x + 1.4, pts[k].y + 1.5);
      else ctx.lineTo(pts[k].x + 1.4, pts[k].y + 1.5);
    }
    ctx.stroke();

    // 2. Deep pitch-black shattered basalt fissure
    for (let k = 0; k < pts.length - 1; k++) {
      const frac = 1 - k / (pts.length - 1);
      ctx.strokeStyle = `rgba(5, 6, 9, ${(0.88 * (0.45 + 0.55 * frac)).toFixed(3)})`;
      ctx.lineWidth = Math.max(0.65, baseW * frac);
      ctx.beginPath();
      ctx.moveTo(pts[k].x, pts[k].y);
      ctx.lineTo(pts[k + 1].x, pts[k + 1].y);
      ctx.stroke();
    }

    // 3. Hairline secondary rock splits
    ctx.strokeStyle = 'rgba(6, 8, 12, 0.70)';
    ctx.lineWidth = 0.9;
    for (let b = 0; b < branches.length; b++) {
      const bp = branches[b];
      ctx.beginPath();
      ctx.moveTo(bp[0].x, bp[0].y);
      ctx.lineTo(bp[1].x, bp[1].y);
      ctx.lineTo(bp[2].x, bp[2].y);
      ctx.stroke();
    }

    // 4. Tiny spalled chipped rock pit beside the stroke edge
    if (rand() > 0.32) {
      const sx = a.x + a.nx * (7 + rand() * 14) + (rand() - 0.5) * 8;
      const sy = a.y + a.ny * (7 + rand() * 14) + (rand() - 0.5) * 8;
      const sr = 2.2 + rand() * 3.8;
      ctx.fillStyle = 'rgba(228, 214, 192, 0.34)';
      ctx.beginPath();
      ctx.moveTo(sx + 1.2 - sr, sy + 1.2);
      ctx.lineTo(sx + 1.2, sy + 1.2 - sr * 0.75);
      ctx.lineTo(sx + 1.2 + sr, sy + 1.2 + sr * 0.3);
      ctx.lineTo(sx + 1.2 - sr * 0.2, sy + 1.2 + sr * 0.9);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = 'rgba(7, 9, 13, 0.78)';
      ctx.beginPath();
      ctx.moveTo(sx - sr, sy);
      ctx.lineTo(sx, sy - sr * 0.75);
      ctx.lineTo(sx + sr, sy + sr * 0.3);
      ctx.lineTo(sx - sr * 0.2, sy + sr * 0.9);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

export function bakeSkyWordSprite(char, styleId = 'ember', fontId = 'xingkai', wallImg = null) {
  const size = 512;
  const baseC = document.createElement('canvas');
  baseC.width = size;
  baseC.height = size;
  const outCtx = baseC.getContext('2d');
  if (!outCtx || !char) return { base: baseC, hot: null, pulse: null };

  const style = getSkyStyleMeta(styleId);
  const fontMeta = getSkyFontMeta(fontId);
  const ready = loadedFontIds.has(fontMeta.id);
  const rand = makeSeededRand(char.charCodeAt(0) * 997 + style.id.charCodeAt(0) * 53 + fontMeta.id.charCodeAt(0) * 19);

  const cx = size * 0.5;
  const cy = size * 0.51;
  const isAscii = /^[\x20-\x7E]$/.test(char);
  const fontPx = Math.round((isAscii ? 300 : 326) * fontMeta.scale);
  const family = ready
    ? `"${fontMeta.family}", "Kaiti SC", "STKaiti", "Songti SC", "Noto Serif CJK SC", serif`
    : '"Kaiti SC", "STKaiti", "Songti SC", "Noto Serif CJK SC", "PingFang SC", serif';
  const fontDecl = `400 ${fontPx}px ${family}`;

  // -------------------------------------------------------------------------
  // A. Master Glyph Mask (with tiny organic sword-chipped stone micro-notches)
  // -------------------------------------------------------------------------
  const maskC = document.createElement('canvas');
  maskC.width = size;
  maskC.height = size;
  const mCtx = maskC.getContext('2d');
  mCtx.textAlign = 'center';
  mCtx.textBaseline = 'middle';
  mCtx.font = fontDecl;
  mCtx.fillStyle = '#FFFFFF';
  mCtx.fillText(char, cx, cy);

  const anchors = extractGlyphEdgeAnchors(maskC, rand);

  // Subtly roughen a few boundary spots so strokes read like fractured stone, not smooth vector font
  mCtx.save();
  for (let i = 0; i < anchors.length; i++) {
    const a = anchors[i];
    if (rand() > 0.52) {
      // Tiny outward fractured stone chip extension
      mCtx.fillStyle = '#FFFFFF';
      const r = 2.4 + rand() * 3.8;
      mCtx.beginPath();
      mCtx.moveTo(a.x - a.ny * r, a.y + a.nx * r);
      mCtx.lineTo(a.x + a.nx * r * 1.4, a.y + a.ny * r * 1.4);
      mCtx.lineTo(a.x + a.ny * r, a.y - a.nx * r);
      mCtx.closePath();
      mCtx.fill();
    }
  }
  mCtx.restore();

  // -------------------------------------------------------------------------
  // B. Outer Blast Scorch & Soft Recessed Wall Ambient Shadow + Shattered Rock Cracks
  // -------------------------------------------------------------------------
  // Soft soot / battle-scorch around freshly cleaved rim (downscaled 128px -> zero shadowBlur!)
  const scorchSm = document.createElement('canvas');
  scorchSm.width = 128;
  scorchSm.height = 128;
  const ssCtx = scorchSm.getContext('2d');
  ssCtx.drawImage(maskC, 0, 0, 128, 128);
  ssCtx.globalCompositeOperation = 'source-in';
  ssCtx.fillStyle = style.scorchCol;
  ssCtx.fillRect(0, 0, 128, 128);

  outCtx.save();
  outCtx.globalAlpha = 0.42;
  const sOff = [[-6, -6], [4, -4], [-4, 4], [5, 5], [0, 0]];
  for (let i = 0; i < sOff.length; i++) {
    outCtx.drawImage(scorchSm, sOff[i][0], sOff[i][1], size, size);
  }
  outCtx.restore();

  // Spider-web fractured rock cracks radiating into the surrounding masonry blocks!
  drawRockFractureCracks(outCtx, anchors, rand, !style.hasCoreGlow);

  // Outer lower-right chipped limestone catchlight (facing upper-left grazing dusk sunlight!)
  const lipC = document.createElement('canvas');
  lipC.width = size;
  lipC.height = size;
  const lCtx = lipC.getContext('2d');
  lCtx.drawImage(maskC, 2.0, 2.4);
  lCtx.globalCompositeOperation = 'source-in';
  lCtx.fillStyle = style.outerLipCol;
  lCtx.fillRect(0, 0, size, size);
  lCtx.globalCompositeOperation = 'destination-out';
  lCtx.drawImage(maskC, 0, 0);
  outCtx.drawImage(lipC, 0, 0);

  // Outer crisp upper-left dark broken-rock bevel lip
  const darkLipC = document.createElement('canvas');
  darkLipC.width = size;
  darkLipC.height = size;
  const dlCtx = darkLipC.getContext('2d');
  dlCtx.drawImage(maskC, -2.2, -2.5);
  dlCtx.globalCompositeOperation = 'source-in';
  dlCtx.fillStyle = 'rgba(4, 5, 8, 0.84)';
  dlCtx.fillRect(0, 0, size, size);
  dlCtx.globalCompositeOperation = 'destination-out';
  dlCtx.drawImage(maskC, 0, 0);
  outCtx.drawImage(darkLipC, 0, 0);

  // -------------------------------------------------------------------------
  // C. Deep 3D Recessed Chiseled Granite Cavity (Strictly Inside maskC!)
  // -------------------------------------------------------------------------
  const innerC = document.createElement('canvas');
  innerC.width = size;
  innerC.height = size;
  const iCtx = innerC.getContext('2d');

  // 1. Base cavity silhouette
  iCtx.drawImage(maskC, 0, 0);
  iCtx.globalCompositeOperation = 'source-in';

  // Deep weathered dark basalt trench gradient (top-left deepest shadow -> lower-right grazing stone)
  const cavGrad = iCtx.createLinearGradient(cx - 170, cy - 180, cx + 180, cy + 190);
  cavGrad.addColorStop(0.0, '#0C0E12');
  cavGrad.addColorStop(0.42, '#1A1D22');
  cavGrad.addColorStop(0.78, '#2C2E31');
  cavGrad.addColorStop(1.0, '#3D3B38');
  iCtx.fillStyle = cavGrad;
  iCtx.fillRect(0, 0, size, size);

  // 2. Sample REAL stone bricks & mortar seams from sword_wall_monolith.webp right into the carved depth!
  if (wallImg && wallImg.complete && (wallImg.naturalWidth || wallImg.width)) {
    const iw = wallImg.naturalWidth || wallImg.width;
    const ih = wallImg.naturalHeight || wallImg.height;
    iCtx.save();
    iCtx.globalCompositeOperation = 'source-atop';
    iCtx.globalAlpha = style.hasCoreGlow ? 0.34 : 0.48;
    // Crop the central stone bastion masonry region and map into the recessed stone floor
    iCtx.drawImage(
      wallImg,
      iw * 0.16, ih * 0.16, iw * 0.68, ih * 0.48,
      0, 0, size, size,
    );
    // Darken sampled stone so cavity always sits convincingly DEEP behind the outer wall surface!
    iCtx.fillStyle = style.hasCoreGlow ? 'rgba(6, 7, 11, 0.66)' : 'rgba(7, 9, 12, 0.56)';
    iCtx.fillRect(0, 0, size, size);
    iCtx.restore();
  }

  // 3. Violent diagonal sword-gouge chisel striations & raw fractured stone grain inside the cavity
  iCtx.save();
  iCtx.globalCompositeOperation = 'source-atop';
  iCtx.lineCap = 'round';
  for (let k = 0; k < 68; k++) {
    const gx = 56 + rand() * 400;
    const gy = 56 + rand() * 400;
    const len = 18 + rand() * 72;
    const ang = -0.58 + (rand() - 0.5) * 0.48; // Slashing sword-cut grain angle
    iCtx.strokeStyle = k % 3 === 0 ? 'rgba(220, 210, 194, 0.14)' : 'rgba(2, 3, 5, 0.52)';
    iCtx.lineWidth = 0.9 + rand() * 2.4;
    iCtx.beginPath();
    iCtx.moveTo(gx, gy);
    iCtx.lineTo(gx + Math.cos(ang) * len, gy + Math.sin(ang) * len);
    iCtx.stroke();
  }
  // Fine tactile granite grit speckles inside recessed trench
  for (let k = 0; k < 140; k++) {
    const px = 62 + rand() * 388;
    const py = 62 + rand() * 388;
    const pr = 1.0 + rand() * 2.2;
    iCtx.fillStyle = k % 3 === 0 ? 'rgba(228, 218, 200, 0.12)' : 'rgba(0, 0, 0, 0.35)';
    iCtx.fillRect(px, py, pr, pr);
  }
  iCtx.restore();

  // 4. TRUE 3D INNER UPPER-LEFT RECESSED CLIFF OVERHANG SHADOW ("深达数尺阴刻内壁")
  const depth = style.recessDepth;
  const wallSh1 = document.createElement('canvas');
  wallSh1.width = size;
  wallSh1.height = size;
  const ws1 = wallSh1.getContext('2d');
  ws1.drawImage(maskC, 0, 0);
  ws1.globalCompositeOperation = 'source-in';
  ws1.fillStyle = 'rgba(2, 3, 6, 0.88)';
  ws1.fillRect(0, 0, size, size);
  ws1.globalCompositeOperation = 'destination-out';
  ws1.drawImage(maskC, depth * 1.15, depth * 1.32);

  const wallSh2 = document.createElement('canvas');
  wallSh2.width = size;
  wallSh2.height = size;
  const ws2 = wallSh2.getContext('2d');
  ws2.drawImage(maskC, 0, 0);
  ws2.globalCompositeOperation = 'source-in';
  ws2.fillStyle = 'rgba(1, 2, 4, 0.96)';
  ws2.fillRect(0, 0, size, size);
  ws2.globalCompositeOperation = 'destination-out';
  ws2.drawImage(maskC, depth * 0.52, depth * 0.62);

  // 5. INNER LOWER-RIGHT SUNLIT CHISELED STONE WALL ("受光面斜切石壁")
  const inRim = document.createElement('canvas');
  inRim.width = size;
  inRim.height = size;
  const irCtx = inRim.getContext('2d');
  irCtx.drawImage(maskC, 0, 0);
  irCtx.globalCompositeOperation = 'source-in';
  irCtx.fillStyle = style.innerRimCol;
  irCtx.fillRect(0, 0, size, size);
  irCtx.globalCompositeOperation = 'destination-out';
  irCtx.drawImage(maskC, -2.8, -3.4);

  iCtx.save();
  iCtx.globalCompositeOperation = 'source-atop';
  iCtx.drawImage(wallSh1, 0, 0);
  iCtx.drawImage(wallSh2, 0, 0);
  iCtx.drawImage(inRim, 0, 0);
  iCtx.restore();

  // -------------------------------------------------------------------------
  // D. ERODED INNER SWORD-INTENT CORE (Strictly deep INSIDE the carved rock!)
  // Outer 5.5px+ stays pure pitch-black charred granite — NEVER a neon sticker!
  // -------------------------------------------------------------------------
  let pulseC = null;
  if (style.hasCoreGlow && style.coreStops) {
    // Compute exact inset/eroded inner spine of the carved groove via stroke destination-out
    const erodedC = document.createElement('canvas');
    erodedC.width = size;
    erodedC.height = size;
    const eCtx = erodedC.getContext('2d');
    eCtx.textAlign = 'center';
    eCtx.textBaseline = 'middle';
    eCtx.font = fontDecl;
    eCtx.fillStyle = '#FFFFFF';
    eCtx.fillText(char, cx, cy);
    eCtx.globalCompositeOperation = 'destination-out';
    eCtx.lineJoin = 'round';
    eCtx.lineWidth = style.coreErodePx * 2;
    eCtx.strokeStyle = '#000000';
    eCtx.strokeText(char, cx, cy);

    // Extra thin blinding incandescent centerline filament inside the eroded core
    const spineC = document.createElement('canvas');
    spineC.width = size;
    spineC.height = size;
    const spCtx = spineC.getContext('2d');
    spCtx.drawImage(erodedC, 0, 0);
    spCtx.globalCompositeOperation = 'destination-out';
    spCtx.textAlign = 'center';
    spCtx.textBaseline = 'middle';
    spCtx.font = fontDecl;
    spCtx.lineJoin = 'round';
    spCtx.lineWidth = style.coreErodePx * 2.9;
    spCtx.strokeStyle = '#000000';
    spCtx.strokeText(char, cx, cy);

    // Colorize eroded inner core with smoldering molten ember / icy sword-qi gradient + rock-fissure cracks
    const glowFill = document.createElement('canvas');
    glowFill.width = size;
    glowFill.height = size;
    const gfCtx = glowFill.getContext('2d');
    gfCtx.drawImage(erodedC, 0, 0);
    gfCtx.globalCompositeOperation = 'source-in';
    const cGrad = gfCtx.createLinearGradient(cx - 110, cy - 170, cx + 110, cy + 170);
    for (let s = 0; s < style.coreStops.length; s++) {
      cGrad.addColorStop(style.coreStops[s][0], style.coreStops[s][1]);
    }
    gfCtx.fillStyle = cGrad;
    gfCtx.fillRect(0, 0, size, size);

    // Break up the molten core with dark jagged slag/basalt veins so it looks like cooling volcanic stone!
    gfCtx.globalCompositeOperation = 'source-atop';
    for (let k = 0; k < 44; k++) {
      const rx = 74 + rand() * 364;
      const ry = 74 + rand() * 364;
      const rLen = 14 + rand() * 44;
      const rAng = -0.4 + (rand() - 0.5) * 1.4;
      gfCtx.strokeStyle = 'rgba(12, 8, 6, 0.56)';
      gfCtx.lineWidth = 1.6 + rand() * 3.0;
      gfCtx.beginPath();
      gfCtx.moveTo(rx, ry);
      gfCtx.lineTo(rx + Math.cos(rAng) * rLen, ry + Math.sin(rAng) * rLen);
      gfCtx.stroke();
    }

    // Soft bloom of core light ONLY inside the dark carved rock walls (downscaled -> soft!)
    const softCore = document.createElement('canvas');
    softCore.width = 128;
    softCore.height = 128;
    const scCtx = softCore.getContext('2d');
    scCtx.drawImage(glowFill, 0, 0, 128, 128);

    iCtx.save();
    iCtx.globalCompositeOperation = 'source-atop';
    // 1. Warm/cold light bouncing off the dark chiseled inner cliff walls
    iCtx.globalAlpha = 0.72;
    iCtx.drawImage(softCore, 0, 0, size, size);
    // 2. Crisp smoldering core recessed into the carved rock floor
    iCtx.globalAlpha = 0.92;
    iCtx.drawImage(glowFill, 2.2, 2.8);
    // 3. Incandescent hairline spine deep in the center of the thickest strokes
    iCtx.globalAlpha = 0.68;
    iCtx.drawImage(spineC, 2.5, 3.0);
    iCtx.restore();

    // Save half-res pulse sprite for gentle breathing smolder inside the stone at idle
    pulseC = document.createElement('canvas');
    pulseC.width = 256;
    pulseC.height = 256;
    const pCtx = pulseC.getContext('2d');
    pCtx.drawImage(softCore, 0, 0, 256, 256);
    pCtx.globalAlpha = 0.65;
    pCtx.drawImage(glowFill, 0, 0, 256, 256);
  }

  // Composite finished 3D recessed stone cavity onto base canvas!
  outCtx.drawImage(innerC, 0, 0);

  // Subtle ambient warm/cold inner crevice light spill right onto fractured stone cracks (very restrained!)
  if (style.hasCoreGlow && pulseC) {
    outCtx.save();
    outCtx.globalCompositeOperation = 'lighter';
    outCtx.globalAlpha = 0.14;
    outCtx.drawImage(pulseC, 0, 0, size, size);
    outCtx.restore();
  }

  // -------------------------------------------------------------------------
  // E. Pre-bake White-Hot Freshly-Cleaved Cooling Sprite (256x256, for carve burst!)
  // -------------------------------------------------------------------------
  const hotC = document.createElement('canvas');
  hotC.width = 256;
  hotC.height = 256;
  const hCtx = hotC.getContext('2d');
  hCtx.drawImage(maskC, 0, 0, 256, 256);
  hCtx.globalCompositeOperation = 'source-in';
  const hg = hCtx.createRadialGradient(128, 128, 10, 128, 128, 124);
  hg.addColorStop(0.0, 'rgba(255, 255, 250, 0.96)');
  hg.addColorStop(0.55, `rgba(${style.hotRgb}, 0.85)`);
  hg.addColorStop(1.0, `rgba(${style.pulseRgb}, 0.55)`);
  hCtx.fillStyle = hg;
  hCtx.fillRect(0, 0, 256, 256);

  return { base: baseC, hot: hotC, pulse: pulseC };
}

// =========================================================================
// Deterministic Pre-allocated Stone Chunks, Dust Clouds & Desert Wind Motes
// (Zero per-frame allocation, rock-solid 60 FPS!)
// =========================================================================
const ROCK_SHARDS = Array.from({ length: 38 }, (_, i) => {
  const ang = ((i * 137.5) % 360) * (Math.PI / 180);
  const spread = 0.18 + ((i * 29) % 100) / 100 * 0.82;
  return {
    nx: Math.cos(ang) * spread * 0.42,
    ny: Math.sin(ang) * spread * 0.42,
    vx: Math.cos(ang) * (55 + (i % 7) * 34) + 28, // Slight rightward wind carry
    vy: -115 - (i % 6) * 48 + Math.sin(ang) * 42,
    rot0: (i * 0.9) % 6.28,
    vrot: (i % 2 === 0 ? 1 : -1) * (4.5 + (i % 5) * 2.2),
    w: 4.0 + (i % 5) * 2.1,
    h: 3.0 + ((i * 3) % 4) * 1.9,
    delay: (i % 5) * 0.042,
    shade: i % 3 === 0 ? '#4B4A47' : (i % 3 === 1 ? '#2A2C30' : '#181A1E'),
    lit: i % 2 === 0 ? '#9E9484' : '#736D64',
  };
});

const DUST_PUFFS = Array.from({ length: 10 }, (_, i) => ({
  nx: ((i * 47) % 100) / 100 - 0.5,
  ny: ((i * 61) % 100) / 100 - 0.5,
  driftX: 34 + (i % 4) * 22,
  driftY: -12 + (i % 3) * 18,
  baseR: 38 + (i % 4) * 20,
  delay: (i % 4) * 0.055,
}));

// Ambient desolate windswept desert sand & faint charcoal embers drifting across the Great Wall
const WALL_WIND_MOTES = Array.from({ length: 24 }, (_, i) => ({
  phase: (i * 0.61) % 1,
  speed: 0.14 + (i % 5) * 0.042,
  ny: ((i * 37) % 100) / 100,
  wave: 8 + (i % 4) * 6,
  size: i % 3 === 0 ? (4.5 + (i % 4) * 1.8) : (2.2 + (i % 3) * 1.1),
  isEmber: i % 3 === 0,
}));

// Four ferocious multi-angle sword-carving slashes ("狂剑刻壁" 0.00s..0.34s)
const CARVE_SLASHES = [
  { start: 0.00, dur: 0.16, angle: -0.44, ox: -0.05, oy: -0.14 },
  { start: 0.07, dur: 0.16, angle: 0.22, ox: 0.04, oy: 0.02 },
  { start: 0.14, dur: 0.17, angle: -0.78, ox: -0.02, oy: 0.08 },
  { start: 0.20, dur: 0.18, angle: 1.38, ox: 0.03, oy: -0.03 },
];

/**
 * Render the 《剑来 · 剑气长城》 Monumental Stone-Carved Wall Layer:
 * - Physical 3D wall-plane perspective alignment (-7.3deg bastion masonry lock!)
 * - Subtle centuries-old weathered predecessor carvings on distant outer wall flanks
 * - Deeply recessed 3D chiseled granite character with spider-web fractured rock cracks
 * - 4-slash "狂剑刻壁" carving impact + 38 gravity-tumbling rock shards + billowing dust puffs
 * - White-hot freshly cleaved stone fissures cooling into smoldering or raw eternal stone
 * - Windswept desert sand & faint embers drifting across the 100-story fortress wall
 * - Compact gritty obsidian 4-action bar ("🎲 随机 | ✍️ 刻字 | 🔥 残焰 | 🖌️ 行楷")
 */
export function drawSkyWordLayer(ctx, layout, state) {
  const {
    char,
    sprite,
    styleId = 'ember',
    fontId = 'xingkai',
    fade,
    time,
    engraveT,
    showToolbar,
    cleanView,
    cardTopY,
  } = state;

  if (fade <= 0.01) return null;

  const style = getSkyStyleMeta(styleId);
  const fontMeta = getSkyFontMeta(fontId);
  const fxPack = getThemeFxSprites(style.id);
  const dustSpr = getDustSprite();
  const sanctuary = getSkySanctuaryRect(layout.w, layout.h, layout.topSafe, cleanView ? null : cardTopY);
  const { cx, cy, spriteSize } = sanctuary;

  // Support both new { base, hot, pulse } pack and legacy canvas fallback
  const baseSpr = sprite && sprite.base ? sprite.base : sprite;
  const hotSpr = sprite && sprite.hot ? sprite.hot : null;
  const pulseSpr = sprite && sprite.pulse ? sprite.pulse : null;

  // 1. Subtle Centuries-Old Weathered Predecessor Scars on Distant Wall Wings (pure world-building!)
  ctx.save();
  ctx.globalAlpha = fade * 0.34;
  // Far-left receding sunlit wall wing (matches steeper masonry slope of left curtain wall)
  const leftRelics = [
    { ch: '道', x: layout.w * 0.085, y: layout.h * 0.34, sz: 34 },
    { ch: '齐', x: layout.w * 0.072, y: layout.h * 0.45, sz: 31 },
  ];
  for (let i = 0; i < leftRelics.length; i++) {
    const r = leftRelics[i];
    ctx.save();
    ctx.translate(r.x, r.y);
    ctx.transform(0.76, -0.24, 0.06, 1, 0, 0);
    ctx.drawImage(getRelicScarSprite(r.ch), -r.sz * 0.5, -r.sz * 0.5, r.sz, r.sz);
    ctx.restore();
  }
  // Far-right shadowed recessed bastion flank
  const rightRelics = [
    { ch: '陈', x: layout.w * 0.915, y: layout.h * 0.31, sz: 33 },
    { ch: '剑', x: layout.w * 0.925, y: layout.h * 0.44, sz: 34 },
  ];
  for (let i = 0; i < rightRelics.length; i++) {
    const r = rightRelics[i];
    ctx.save();
    ctx.translate(r.x, r.y);
    ctx.transform(0.74, 0.16, -0.05, 1, 0, 0);
    ctx.drawImage(getRelicScarSprite(r.ch), -r.sz * 0.5, -r.sz * 0.5, r.sz, r.sz);
    ctx.restore();
  }
  ctx.restore();

  // 2. COLOSSAL CARVED CHARACTER LOCKED ONTO THE GREAT WALL BASTION PLANE!
  if (char && baseSpr) {
    // Carve reveal sweeps smoothly across the 4 rapid sword slashes (0.04s..0.34s)
    const carveP = Math.min(1, Math.max(0, (engraveT - 0.03) / 0.30));
    // White-hot freshly cleaved stone cools rapidly from blinding incandescent -> deep rock (0.08s..1.05s)
    const coolP = Math.min(1, Math.max(0, (engraveT - 0.08) / 0.96));
    const heatFlash = carveP > 0.05 && coolP < 1 ? Math.pow(1 - coolP, 2.0) : 0;

    ctx.save();
    ctx.globalAlpha = fade;

    // Lock onto the central bastion stone facade plane (-7.3 deg upward masonry slope!)
    ctx.save();
    ctx.translate(cx, cy);
    ctx.transform(1, -0.128, 0.015, 1, 0, 0);

    const drawSz = spriteSize;
    const drawX = -drawSz * 0.5;
    const drawY = -drawSz * 0.5;

    // 2a. Permanent deeply chiseled 3D basalt carving + spider-web rock cracks
    if (carveP >= 0.999) {
      ctx.drawImage(baseSpr, drawX, drawY, drawSz, drawSz);
    } else if (carveP > 0.02) {
      // Progressive jagged diagonal-top reveal synchronized with the rapid sword strikes
      const sh = Math.max(2, Math.round(baseSpr.height * carveP));
      const dh = drawSz * carveP;
      ctx.drawImage(baseSpr, 0, 0, baseSpr.width, sh, drawX, drawY, drawSz, dh);
    }

    // 2b. Subtle living smoldering residual sword-qi pulse deep inside the carved trench (ember / frost only!)
    if (pulseSpr && carveP >= 0.92) {
      const idleBreath = 0.24 + 0.16 * Math.sin(time * 2.3) + 0.07 * Math.sin(time * 5.7);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = idleBreath * fade;
      ctx.drawImage(pulseSpr, drawX, drawY, drawSz, drawSz);
      ctx.restore();
    }

    // 2c. White-Hot Freshly Cleaved Stone Gouge Cooling Glow (0.08s..1.05s)
    if (hotSpr && heatFlash > 0.02) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.min(1, heatFlash * (style.hasCoreGlow ? 0.95 : 0.72)) * fade;
      if (carveP >= 0.999) {
        ctx.drawImage(hotSpr, drawX, drawY, drawSz, drawSz);
      } else {
        const sh = Math.max(2, Math.round(hotSpr.height * carveP));
        ctx.drawImage(hotSpr, 0, 0, hotSpr.width, sh, drawX, drawY, drawSz, drawSz * carveP);
      }
      ctx.restore();
    }

    ctx.restore(); // end wall-plane transform

    // 3. Expanding Billowing Stone-Dust Clouds ("石粉尘烟") on Carve Impact (0.04s..1.15s)
    if (engraveT >= 0.02 && engraveT < 1.18) {
      ctx.save();
      for (let i = 0; i < DUST_PUFFS.length; i++) {
        const d = DUST_PUFFS[i];
        const lt = engraveT - d.delay;
        if (lt <= 0 || lt >= 1.05) continue;
        const dp = lt / 1.05;
        const ease = 1 - Math.pow(1 - dp, 2.2);
        const px = cx + d.nx * spriteSize * 0.62 + d.driftX * ease;
        const py = cy + d.ny * spriteSize * 0.56 + d.driftY * ease;
        const r = d.baseR * (0.55 + ease * 1.45);
        const da = Math.sin(Math.min(1, dp * 1.15) * Math.PI) * (1 - dp * 0.45) * 0.56 * fade;
        if (da > 0.015) {
          ctx.globalAlpha = da;
          ctx.drawImage(dustSpr, px - r, py - r, r * 2, r * 2);
        }
      }
      ctx.restore();
    }

    // 4. 38 Physical Gravity-Tumbling Shattered Granite Chunks ("碎石崩飞")!
    if (engraveT >= 0.02 && engraveT < 1.25) {
      ctx.save();
      for (let i = 0; i < ROCK_SHARDS.length; i++) {
        const s = ROCK_SHARDS[i];
        const lt = engraveT - s.delay;
        if (lt <= 0 || lt >= 1.08) continue;
        const sp = lt / 1.08;
        const sx = cx + s.nx * spriteSize + s.vx * lt;
        const sy = cy + s.ny * spriteSize + s.vy * lt + 280 * lt * lt; // Real gravity fall!
        const sa = sp < 0.72 ? 1.0 : Math.max(0, 1 - (sp - 0.72) / 0.28);
        if (sa <= 0.02) continue;

        ctx.save();
        ctx.globalAlpha = sa * fade;
        ctx.translate(sx, sy);
        ctx.rotate(s.rot0 + s.vrot * lt);
        // Angular 2-tone granite rock chunk (dark shaded facet + sunlit top-left facet!)
        ctx.fillStyle = s.shade;
        ctx.beginPath();
        ctx.moveTo(-s.w * 0.55, -s.h * 0.35);
        ctx.lineTo(s.w * 0.22, -s.h * 0.58);
        ctx.lineTo(s.w * 0.58, s.h * 0.14);
        ctx.lineTo(s.w * 0.08, s.h * 0.56);
        ctx.lineTo(-s.w * 0.52, s.h * 0.38);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = s.lit;
        ctx.beginPath();
        ctx.moveTo(-s.w * 0.55, -s.h * 0.35);
        ctx.lineTo(s.w * 0.22, -s.h * 0.58);
        ctx.lineTo(0, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }

    // 5. Four Ferocious Multi-Angle Razor Sword-Qi Carving Slashes ("狂剑刻壁" 0.00s..0.38s)
    if (engraveT >= 0 && engraveT <= 0.40) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < CARVE_SLASHES.length; i++) {
        const sl = CARVE_SLASHES[i];
        const lt = engraveT - sl.start;
        if (lt < 0 || lt > sl.dur) continue;
        const p = lt / sl.dur;
        const ease = 1 - Math.pow(1 - p, 2.2);
        const alpha = Math.sin(p * Math.PI);
        const span = spriteSize * 1.35;

        ctx.save();
        ctx.translate(cx + sl.ox * spriteSize, cy + sl.oy * spriteSize);
        ctx.rotate(sl.angle);
        const bx = (ease - 0.5) * span;
        const bw = spriteSize * (0.78 + 0.34 * alpha);
        const bh = 22 + 16 * alpha;
        ctx.globalAlpha = Math.min(1, alpha * 1.25) * fade;
        ctx.drawImage(fxPack.slash, bx - bw * 0.60, -bh * 0.5, bw, bh);
        ctx.restore();
      }
      ctx.restore();
    }

    ctx.restore();
  }

  // 6. Continuous Windswept Desert Sand & Faint Drifting Embers across the 100-Story Wall
  ctx.save();
  for (let i = 0; i < WALL_WIND_MOTES.length; i++) {
    const m = WALL_WIND_MOTES[i];
    const p = (time * m.speed + m.phase) % 1;
    const mx = -24 + p * (layout.w + 48);
    const my = m.ny * layout.h * 0.88 - p * 46 + Math.sin(time * 2.1 + i) * m.wave;
    const edgeFade = Math.sin(p * Math.PI);
    if (m.isEmber && style.hasCoreGlow) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = edgeFade * 0.58 * fade;
      ctx.drawImage(fxPack.ember, mx - m.size, my - m.size, m.size * 2, m.size * 2);
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = edgeFade * 0.22 * fade;
      ctx.fillStyle = '#D6C7B2';
      ctx.fillRect(mx, my, m.size * 1.8, 1.15);
    }
  }
  ctx.restore();

  // 7. Gritty Obsidian 4-Action Carved-Wall Bar ("🎲 随机 | ✍️ 刻字 | 🔥 残焰 | 🖌️ 行楷")
  // Automatically hidden in Poster Screenshot Mode & Clean Wallpaper Mode (revealing lone swordsman!)
  if (!showToolbar) return { eclipse: sanctuary, randomBtn: null, customBtn: null, styleBtn: null, fontBtn: null };

  const barW = Math.min(layout.w - 22, 344);
  const barH = 34;
  const barX = Math.round((layout.w - barW) * 0.5);
  const barY = typeof cardTopY === 'number'
    ? Math.round(cardTopY - barH - 10)
    : Math.round(cy + spriteSize * 0.48 + 12);

  const segW = barW / 4;
  const randomBtn = { x: barX, y: barY, w: segW, h: barH };
  const customBtn = { x: barX + segW, y: barY, w: segW, h: barH };
  const styleBtn = { x: barX + segW * 2, y: barY, w: segW, h: barH };
  const fontBtn = { x: barX + segW * 3, y: barY, w: segW, h: barH };

  ctx.save();
  ctx.globalAlpha = fade;

  roundRectPath(ctx, barX, barY, barW, barH, 999);
  ctx.fillStyle = 'rgba(12, 13, 16, 0.82)';
  ctx.fill();
  ctx.strokeStyle = style.accentBorder;
  ctx.lineWidth = 1.15;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(226, 218, 204, 0.18)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let d = 1; d <= 3; d++) {
    const dx = Math.round(barX + segW * d);
    ctx.moveTo(dx, barY + 8);
    ctx.lineTo(dx, barY + barH - 8);
  }
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 12px "PingFang SC", "Microsoft YaHei", sans-serif';
  const midY = barY + barH * 0.5 + 0.5;

  ctx.fillStyle = '#F5F5F4';
  ctx.fillText('🎲 随机', randomBtn.x + segW * 0.5, midY);
  ctx.fillStyle = '#FDE047';
  ctx.fillText(char ? '✍️ 刻字' : '✍️ 刻字', customBtn.x + segW * 0.5, midY);
  ctx.fillStyle = style.accentText;
  ctx.fillText(`${style.icon} ${style.shortLabel}`, styleBtn.x + segW * 0.5, midY);
  ctx.fillStyle = '#E7E5E4';
  ctx.fillText(`🖌️ ${fontMeta.shortLabel}`, fontBtn.x + segW * 0.5, midY);

  ctx.restore();
  return { eclipse: sanctuary, randomBtn, customBtn, styleBtn, fontBtn };
}

/**
 * Gritty Stone-Tablet Wall-Carving Modal ("⚔️ 剑气长壁 · 城头刻字")
 * Renders a REAL live miniature recessed-stone carved preview using bakeSkyWordSprite!
 */
export function createSkyWordModal({ onConfirm, onRandom, onClear, onClose, getWallImage = null }) {
  if (typeof document === 'undefined') {
    return { open() {}, close() {}, isOpen: () => false, destroy() {} };
  }
  const host = document.getElementById('stage') || document.body;

  const backdrop = document.createElement('div');
  backdrop.id = 'skyWordModal';
  backdrop.className = 'sky-word-modal hidden';
  backdrop.innerHTML = `
    <div class="sw-card" role="dialog" aria-modal="true" aria-label="城头刻字">
      <div class="sw-head">
        <span class="sw-title">⚔️ 剑气长壁 · 城头刻字</span>
        <button type="button" class="sw-close" aria-label="关闭">✕</button>
      </div>
      <div class="sw-preview-wrap">
        <div class="sw-stone-tablet" id="swStoneTablet">
          <canvas id="swPreviewCanvas" width="220" height="220"></canvas>
          <span class="sw-preview-empty hidden" id="swPreviewEmpty">无字</span>
        </div>
        <div class="sw-preview-tip">输入任意一字（姓氏 / 霸气单字 / 心头所念）</div>
      </div>
      <div class="sw-switch-row">
        <div class="sw-seg-group" id="swFontGroup"></div>
        <div class="sw-seg-group" id="swStyleGroup"></div>
      </div>
      <div class="sw-input-row">
        <input type="text" class="sw-input" id="swInput" placeholder="输入一字，如：猛、剑、姓氏…" autocomplete="off" autocorrect="off" spellcheck="false" maxlength="12" />
        <button type="button" class="sw-mini-btn" id="swBtnRand">🎲 随机</button>
      </div>
      <div class="sw-chips" id="swChips"></div>
      <div class="sw-actions">
        <button type="button" class="sw-btn-ghost" id="swBtnClear">抹平石壁</button>
        <button type="button" class="sw-btn-primary" id="swBtnConfirm">⚔️ 剑刻石壁</button>
      </div>
    </div>
  `;
  host.appendChild(backdrop);

  const cardEl = backdrop.querySelector('.sw-card');
  const closeBtn = backdrop.querySelector('.sw-close');
  const tabletEl = backdrop.querySelector('#swStoneTablet');
  const previewCanvas = backdrop.querySelector('#swPreviewCanvas');
  const previewEmptyEl = backdrop.querySelector('#swPreviewEmpty');
  const fontGroupEl = backdrop.querySelector('#swFontGroup');
  const styleGroupEl = backdrop.querySelector('#swStyleGroup');
  const inputEl = backdrop.querySelector('#swInput');
  const randBtn = backdrop.querySelector('#swBtnRand');
  const chipsEl = backdrop.querySelector('#swChips');
  const clearBtn = backdrop.querySelector('#swBtnClear');
  const confirmBtn = backdrop.querySelector('#swBtnConfirm');

  let openState = false;
  let composing = false;
  let draftChar = '猛';
  let draftFontId = 'xingkai';
  let draftStyleId = 'ember';

  const fontBtns = new Map();
  const styleBtns = new Map();

  for (const f of SKY_FONTS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'sw-seg-btn';
    b.textContent = f.shortLabel;
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      draftFontId = f.id;
      ensureCalligraphyFont(draftFontId).then(() => { if (openState) syncPreview(); });
      syncPreview();
    });
    fontGroupEl.appendChild(b);
    fontBtns.set(f.id, b);
  }

  for (const s of SKY_STYLES) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'sw-seg-btn';
    b.textContent = s.shortLabel;
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      draftStyleId = s.id;
      syncPreview();
    });
    styleGroupEl.appendChild(b);
    styleBtns.set(s.id, b);
  }

  for (const ch of HOT_QUICK_WORDS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'sw-chip';
    b.textContent = ch;
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      draftChar = ch;
      inputEl.value = ch;
      syncPreview();
    });
    chipsEl.appendChild(b);
  }

  function syncPreview() {
    const st = getSkyStyleMeta(draftStyleId);
    const fm = getSkyFontMeta(draftFontId);
    const pCtx = previewCanvas.getContext('2d');
    const pw = previewCanvas.width;
    const ph = previewCanvas.height;

    tabletEl.style.borderColor = st.accentBorder;

    if (pCtx) {
      pCtx.clearRect(0, 0, pw, ph);
      // Draw real wall masonry texture slab as tablet surface!
      const wallImg = typeof getWallImage === 'function' ? getWallImage() : null;
      if (wallImg && wallImg.complete && (wallImg.naturalWidth || wallImg.width)) {
        const iw = wallImg.naturalWidth || wallImg.width;
        const ih = wallImg.naturalHeight || wallImg.height;
        pCtx.drawImage(wallImg, iw * 0.24, ih * 0.24, iw * 0.52, ih * 0.34, 0, 0, pw, ph);
        pCtx.fillStyle = 'rgba(10, 12, 16, 0.24)';
        pCtx.fillRect(0, 0, pw, ph);
      } else {
        const bg = pCtx.createLinearGradient(0, 0, pw, ph);
        bg.addColorStop(0, '#585652');
        bg.addColorStop(1, '#313338');
        pCtx.fillStyle = bg;
        pCtx.fillRect(0, 0, pw, ph);
      }

      if (draftChar) {
        previewEmptyEl.classList.add('hidden');
        const pack = bakeSkyWordSprite(draftChar, draftStyleId, draftFontId, wallImg);
        pCtx.save();
        pCtx.translate(pw * 0.5, ph * 0.5);
        pCtx.transform(1, -0.10, 0.01, 1, 0, 0);
        pCtx.drawImage(pack.base, -pw * 0.48, -ph * 0.48, pw * 0.96, ph * 0.96);
        pCtx.restore();
      } else {
        previewEmptyEl.classList.remove('hidden');
      }
    }

    const chipFont = `"${fm.family}", "Kaiti SC", "STKaiti", serif`;
    const chips = chipsEl.querySelectorAll('.sw-chip');
    for (let i = 0; i < chips.length; i++) chips[i].style.fontFamily = chipFont;

    for (const [id, btn] of fontBtns.entries()) btn.classList.toggle('active', id === draftFontId);
    for (const [id, btn] of styleBtns.entries()) btn.classList.toggle('active', id === draftStyleId);
  }

  function commitAndClose() {
    const ch = extractSingleChar(inputEl.value) || draftChar;
    close();
    if (typeof onConfirm === 'function') {
      onConfirm({ char: ch, fontId: draftFontId, styleId: draftStyleId });
    }
  }

  function open(opts = {}) {
    if (typeof opts === 'string') {
      draftChar = extractSingleChar(opts) || '猛';
    } else {
      draftChar = extractSingleChar(opts.char || '') || '猛';
      if (opts.fontId) draftFontId = getSkyFontMeta(opts.fontId).id;
      if (opts.styleId) draftStyleId = getSkyStyleMeta(opts.styleId).id;
    }
    ensureCalligraphyFont(draftFontId).then(() => { if (openState) syncPreview(); });
    inputEl.value = draftChar;
    syncPreview();
    backdrop.classList.remove('hidden');
    openState = true;
    setTimeout(() => {
      if (!openState) return;
      try {
        inputEl.focus({ preventScroll: true });
        inputEl.select();
      } catch (_) {}
    }, 60);
  }

  function close() {
    if (!openState) return;
    openState = false;
    backdrop.classList.add('hidden');
    try { inputEl.blur(); } catch (_) {}
    if (typeof onClose === 'function') onClose();
  }

  const stopProp = (e) => e.stopPropagation();
  backdrop.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    if (e.target === backdrop) close();
  });
  cardEl.addEventListener('pointerdown', stopProp);
  closeBtn.addEventListener('click', (e) => { e.stopPropagation(); close(); });

  inputEl.addEventListener('compositionstart', () => { composing = true; });
  inputEl.addEventListener('compositionend', () => {
    composing = false;
    const ch = extractSingleChar(inputEl.value);
    if (ch) {
      draftChar = ch;
      inputEl.value = ch;
    } else {
      draftChar = '';
    }
    syncPreview();
  });
  inputEl.addEventListener('input', () => {
    if (composing) return;
    const ch = extractSingleChar(inputEl.value);
    draftChar = ch;
    syncPreview();
  });
  inputEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !composing) {
      e.preventDefault();
      commitAndClose();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      close();
    }
  });

  randBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const next = typeof onRandom === 'function' ? onRandom(draftChar) : pickRandomSkyWord(draftChar);
    draftChar = next;
    inputEl.value = next;
    syncPreview();
  });

  clearBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    close();
    if (typeof onClear === 'function') onClear();
  });

  confirmBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    commitAndClose();
  });

  return {
    open,
    close,
    isOpen: () => openState,
    destroy: () => {
      openState = false;
      if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
    },
  };
}
