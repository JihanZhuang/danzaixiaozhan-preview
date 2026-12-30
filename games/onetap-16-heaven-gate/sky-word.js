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
    scale: 1.05,
  },
];

export const SKY_STYLES = [
  {
    id: 'gold',
    shortLabel: '熔金',
    label: '九霄熔金',
    gradStops: [
      [0.0, '#FFFDF7'],
      [0.20, '#FEF08A'],
      [0.50, '#F59E0B'],
      [0.80, '#C2410C'],
      [1.0, '#78350F'],
    ],
    extrudeCol: 'rgba(32, 14, 3, 0.72)',
    haloCol: 'rgba(6, 10, 22, 0.82)',
    rimCol: 'rgba(255, 253, 240, 0.56)',
    veinCol: 'rgba(255, 251, 220, 0.28)',
    rayRgb: '253, 224, 71',
    rayCoreRgb: '255, 251, 235',
    ringCol: 'rgba(254, 240, 138, 0.20)',
    ringCol2: 'rgba(103, 232, 249, 0.14)',
    boltOuter: '#F59E0B',
    boltInner: '#FFFDF5',
    sparkColors: ['#FFFFFF', '#FEF08A', '#FDE047', '#F59E0B'],
    glowStops: [
      [0.0, 'rgba(255, 251, 235, 0.92)'],
      [0.28, 'rgba(253, 224, 71, 0.52)'],
      [0.64, 'rgba(245, 158, 11, 0.16)'],
      [1.0, 'rgba(245, 158, 11, 0)'],
    ],
    pillarRgb: '254, 240, 138',
    sideTextCol: 'rgba(254, 243, 199, 0.84)',
    cssPreview: 'linear-gradient(180deg, #FFFDF7 0%, #FEF08A 26%, #F59E0B 66%, #9A3412 100%)',
  },
  {
    id: 'cyan',
    shortLabel: '剑芒',
    label: '青莲剑芒',
    gradStops: [
      [0.0, '#FFFFFF'],
      [0.24, '#CFFAFE'],
      [0.54, '#22D3EE'],
      [0.82, '#0284C7'],
      [1.0, '#164E63'],
    ],
    extrudeCol: 'rgba(4, 22, 36, 0.78)',
    haloCol: 'rgba(4, 10, 24, 0.86)',
    rimCol: 'rgba(240, 253, 255, 0.64)',
    veinCol: 'rgba(224, 242, 254, 0.34)',
    rayRgb: '103, 232, 249',
    rayCoreRgb: '236, 254, 255',
    ringCol: 'rgba(103, 232, 249, 0.24)',
    ringCol2: 'rgba(254, 240, 138, 0.14)',
    boltOuter: '#06B6D4',
    boltInner: '#ECFEFF',
    sparkColors: ['#FFFFFF', '#CFFAFE', '#67E8F9', '#38BDF8'],
    glowStops: [
      [0.0, 'rgba(236, 254, 255, 0.95)'],
      [0.28, 'rgba(103, 232, 249, 0.54)'],
      [0.64, 'rgba(6, 182, 212, 0.16)'],
      [1.0, 'rgba(6, 182, 212, 0)'],
    ],
    pillarRgb: '165, 243, 252',
    sideTextCol: 'rgba(207, 250, 254, 0.86)',
    cssPreview: 'linear-gradient(180deg, #FFFFFF 0%, #CFFAFE 28%, #22D3EE 66%, #0E7490 100%)',
  },
  {
    id: 'crimson',
    shortLabel: '赤焰',
    label: '太初赤焰',
    gradStops: [
      [0.0, '#FFFBEB'],
      [0.22, '#FDE047'],
      [0.48, '#F97316'],
      [0.78, '#DC2626'],
      [1.0, '#7F1D1D'],
    ],
    extrudeCol: 'rgba(36, 5, 8, 0.80)',
    haloCol: 'rgba(16, 4, 8, 0.86)',
    rimCol: 'rgba(254, 249, 195, 0.58)',
    veinCol: 'rgba(254, 240, 138, 0.34)',
    rayRgb: '251, 146, 60',
    rayCoreRgb: '254, 240, 138',
    ringCol: 'rgba(251, 146, 60, 0.24)',
    ringCol2: 'rgba(248, 113, 113, 0.18)',
    boltOuter: '#EF4444',
    boltInner: '#FEF08A',
    sparkColors: ['#FFFBEB', '#FDE047', '#FB923C', '#EF4444'],
    glowStops: [
      [0.0, 'rgba(255, 251, 235, 0.92)'],
      [0.28, 'rgba(251, 146, 60, 0.56)'],
      [0.64, 'rgba(220, 38, 38, 0.18)'],
      [1.0, 'rgba(220, 38, 38, 0)'],
    ],
    pillarRgb: '253, 186, 116',
    sideTextCol: 'rgba(254, 215, 170, 0.86)',
    cssPreview: 'linear-gradient(180deg, #FFFBEB 0%, #FDE047 26%, #F97316 58%, #B91C1C 100%)',
  },
];

export const SKY_WORDS = [
  '赢', '发', '顺', '富', '旺', '稳', '爽', '破', '绝',
  '成', '吉', '财', '安', '爱', '缘', '燃', '侠', '定',
  '福', '禄', '囍', '运', '鸿', '胜', '起', '飞', '顶',
  '牛', '神', '仙', '梦', '光', '剑', '道', '天', '猛',
];

export const HOT_QUICK_WORDS = ['赢', '发', '顺', '富', '破', '稳', '爱', '猛'];

const BLESSING_WORD_HINTS = {
  h1_zero_inch_god: ['剑', '神', '破', '绝'],
  h2_vip_blackcard: ['赢', '顺', '顶', '发'],
  h3_unyielding_ancestor: ['破', '猛', '成', '燃'],
  r1_god_edict: ['成', '顺', '稳', '吉'],
  r2_rich_rain: ['发', '富', '财', '旺'],
  r3_dragon_luck: ['运', '旺', '起', '飞'],
  r4_peach_blossom: ['缘', '爱', '囍', '甜'],
  e1_zero_overtime: ['爽', '稳', '安', '顺'],
  e2_exam_pass: ['稳', '成', '赢', '顶'],
  e3_health_body: ['安', '福', '顺', '旺'],
  e4_wealth_surge: ['财', '发', '富', '起'],
  c1_clear_mist: ['光', '顺', '安', '明'],
  c2_good_mood: ['爽', '福', '吉', '安'],
  c3_lucky_snack: ['福', '爽', '甜', '旺'],
  c4_peace_night: ['安', '稳', '梦', '静'],
  c5_small_windfall: ['财', '发', '吉', '运'],
};

const loadedFontIds = new Set();
const fontPromises = new Map();
const fontListeners = new Set();

export function getSkyFontMeta(fontId) {
  return SKY_FONTS.find((f) => f.id === fontId) || SKY_FONTS[0];
}

export function getSkyStyleMeta(styleId) {
  return SKY_STYLES.find((s) => s.id === styleId) || SKY_STYLES[0];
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
  return loadedFontIds.has(fontId);
}

export function onCalligraphyFontReady(fn) {
  fontListeners.add(fn);
  if (loadedFontIds.size > 0) {
    try { fn(); } catch (_) {}
  }
  return () => fontListeners.delete(fn);
}

function loadSingleFont(fontMeta) {
  if (loadedFontIds.has(fontMeta.id)) return Promise.resolve(true);
  if (fontPromises.has(fontMeta.id)) return fontPromises.get(fontMeta.id);
  if (typeof FontFace === 'undefined' || typeof document === 'undefined' || !document.fonts) {
    loadedFontIds.add(fontMeta.id);
    return Promise.resolve(true);
  }
  const p = (async () => {
    try {
      const ff = new FontFace(fontMeta.family, `url(${fontMeta.url}) format('woff2')`, {
        style: 'normal',
        weight: '400',
        display: 'swap',
      });
      const loaded = await ff.load();
      document.fonts.add(loaded);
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
  // Warm the secondary calligraphy font gently after primary finishes so switching fonts is instant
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
  return pool[Math.floor(Math.random() * pool.length)] || '赢';
}

export function pickDefaultWordForBlessing(blessing) {
  const hints = blessing && BLESSING_WORD_HINTS[blessing.id];
  if (hints && hints.length > 0) {
    return hints[Math.floor(Math.random() * hints.length)];
  }
  return pickRandomSkyWord('');
}

/**
 * Compute monumental celestial sanctuary anchor in sky_word_throne.webp (between the 10,000 floating swords
 * & ancient dragon pillars, right above the starry mirror ocean!).
 */
export function getSkySanctuaryRect(w, h, topSafe = 44, cardTopY = null) {
  const cx = w * 0.5;
  const maxUsableBottom = typeof cardTopY === 'number' ? (cardTopY - 46) : (h * 0.66);
  const usableH = Math.max(160, maxUsableBottom - topSafe);
  const cy = typeof cardTopY === 'number'
    ? Math.round(topSafe + usableH * 0.49)
    : Math.round(h * 0.36);
  // Monumental ~2.3x larger than the old tiny black-hole badge!
  const spriteSize = Math.round(Math.min(w * 0.74, usableH * 0.96, 308));
  return { cx, cy, spriteSize, diameter: spriteSize };
}

// =========================================================================
// Pre-baked Zero-ShadowBlur FX Sprites (Created once per theme, 0 runtime GC!)
// =========================================================================
const fxSpriteCache = new Map();
let sharedSlashSprite = null;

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

function makeGodRaysSprite(style) {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = size * 0.5;
  ctx.translate(r, r);

  // 16 irregular volumetric god-ray light shafts
  const rayCount = 16;
  for (let i = 0; i < rayCount; i++) {
    const ang = (i / rayCount) * Math.PI * 2 + (i % 3) * 0.08;
    const spread = 0.045 + (i % 4) * 0.024;
    const reach = r * (0.76 + (i % 3) * 0.11);
    const alpha = 0.14 + (i % 3) * 0.06;

    const g = ctx.createRadialGradient(0, 0, 8, 0, 0, reach);
    g.addColorStop(0.0, `rgba(${style.rayCoreRgb}, ${(alpha * 1.45).toFixed(3)})`);
    g.addColorStop(0.45, `rgba(${style.rayRgb}, ${alpha.toFixed(3)})`);
    g.addColorStop(1.0, `rgba(${style.rayRgb}, 0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, reach, ang - spread, ang + spread);
    ctx.closePath();
    ctx.fill();
  }
  return c;
}

function makePillarSprite(style) {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 4;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const g = ctx.createLinearGradient(0, 0, 64, 0);
  g.addColorStop(0.0, `rgba(${style.pillarRgb}, 0)`);
  g.addColorStop(0.18, `rgba(${style.pillarRgb}, 0.14)`);
  g.addColorStop(0.38, `rgba(${style.pillarRgb}, 0.42)`);
  g.addColorStop(0.50, 'rgba(255, 255, 255, 0.88)');
  g.addColorStop(0.62, `rgba(${style.pillarRgb}, 0.42)`);
  g.addColorStop(0.82, `rgba(${style.pillarRgb}, 0.14)`);
  g.addColorStop(1.0, `rgba(${style.pillarRgb}, 0)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 4);
  return c;
}

function getThemeFxSprites(styleId) {
  const style = getSkyStyleMeta(styleId);
  if (fxSpriteCache.has(style.id)) return fxSpriteCache.get(style.id);
  const pack = {
    glow: makeGlowSprite(style.glowStops, 64),
    rays: makeGodRaysSprite(style),
    pillar: makePillarSprite(style),
  };
  fxSpriteCache.set(style.id, pack);
  return pack;
}

function getEngraveSlashSprite() {
  if (sharedSlashSprite) return sharedSlashSprite;
  const w = 320;
  const h = 44;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const cy = h * 0.5;
  const gOuter = ctx.createLinearGradient(0, cy, w, cy);
  gOuter.addColorStop(0.0, 'rgba(34, 211, 238, 0)');
  gOuter.addColorStop(0.32, 'rgba(253, 224, 71, 0.72)');
  gOuter.addColorStop(0.76, 'rgba(255, 253, 240, 0.96)');
  gOuter.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = gOuter;
  ctx.beginPath();
  ctx.moveTo(0, cy);
  ctx.quadraticCurveTo(w * 0.62, cy - 16, w, cy);
  ctx.quadraticCurveTo(w * 0.62, cy + 16, 0, cy);
  ctx.closePath();
  ctx.fill();

  const gCore = ctx.createLinearGradient(w * 0.12, cy, w, cy);
  gCore.addColorStop(0.0, 'rgba(255, 255, 255, 0)');
  gCore.addColorStop(0.55, 'rgba(255, 255, 255, 0.98)');
  gCore.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = gCore;
  ctx.beginPath();
  ctx.moveTo(w * 0.10, cy);
  ctx.quadraticCurveTo(w * 0.68, cy - 4.5, w * 0.99, cy);
  ctx.quadraticCurveTo(w * 0.68, cy + 4.5, w * 0.10, cy);
  ctx.closePath();
  ctx.fill();

  sharedSlashSprite = c;
  return c;
}

/**
 * Pre-bake a 2x Retina 512x512 AAA Movie-Poster Monumental Calligraphy Sprite:
 * - ZERO flat cartoon brown WordArt stroke!
 * - Soft feathered dark-cosmos atmospheric ink halo + 3D metallic extrusion
 * - Brushed metallic foil grain + diagonal satin specular bands + crackling inner light veins (source-atop!)
 * - Crisp upper-left sword-edge specular highlight rim
 */
export function bakeSkyWordSprite(char, styleId = 'gold', fontId = 'xingkai') {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx || !char) return c;

  const style = getSkyStyleMeta(styleId);
  const fontMeta = getSkyFontMeta(fontId);
  const ready = loadedFontIds.has(fontMeta.id);

  const cx = size * 0.5;
  const cy = size * 0.51;
  const isAscii = /^[\x20-\x7E]$/.test(char);
  const fontPx = Math.round((isAscii ? 305 : 332) * fontMeta.scale);
  const family = ready
    ? `"${fontMeta.family}", "Kaiti SC", "STKaiti", "Songti SC", "Noto Serif CJK SC", serif`
    : '"Kaiti SC", "STKaiti", "Songti SC", "Noto Serif CJK SC", "PingFang SC", serif';
  const fontDecl = `400 ${fontPx}px ${family}`;

  // 1. Soft atmospheric dark-cosmos ink mist behind the character (softened via 128px downscale -> zero shadowBlur!)
  const blurC = document.createElement('canvas');
  blurC.width = 128;
  blurC.height = 128;
  const bCtx = blurC.getContext('2d');
  if (bCtx) {
    bCtx.textAlign = 'center';
    bCtx.textBaseline = 'middle';
    bCtx.font = `400 ${Math.round(fontPx * 0.25)}px ${family}`;
    bCtx.fillStyle = style.haloCol;
    bCtx.strokeStyle = style.haloCol;
    bCtx.lineWidth = 4.5;
    bCtx.strokeText(char, 64, 66);
    bCtx.fillText(char, 64, 66);

    ctx.save();
    ctx.globalAlpha = 0.62;
    const offsets = [[-6, -4], [6, -4], [-6, 6], [6, 8], [0, 4]];
    for (let i = 0; i < offsets.length; i++) {
      ctx.drawImage(blurC, offsets[i][0], offsets[i][1], size, size);
    }
    ctx.restore();
  }

  // 2. Subtle 3D sculpted metallic bevel extrusion (gives monumental carved gravity, NOT cartoon outline!)
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = fontDecl;
  ctx.fillStyle = style.extrudeCol;
  for (let d = 6; d >= 1; d--) {
    ctx.globalAlpha = 0.22 + (6 - d) * 0.11;
    ctx.fillText(char, cx + d * 0.85, cy + d * 1.45);
  }
  ctx.restore();

  // 3. Isolated Glyph Canvas with Rich Elemental Metallic Foil Texture + Diagonal Specular Sheen!
  const gc = document.createElement('canvas');
  gc.width = size;
  gc.height = size;
  const gCtx = gc.getContext('2d');
  if (gCtx) {
    gCtx.textAlign = 'center';
    gCtx.textBaseline = 'middle';
    gCtx.font = fontDecl;

    // Base rich elemental linear gradient
    const baseGrad = gCtx.createLinearGradient(cx - 80, cy - fontPx * 0.48, cx + 95, cy + fontPx * 0.50);
    for (let i = 0; i < style.gradStops.length; i++) {
      baseGrad.addColorStop(style.gradStops[i][0], style.gradStops[i][1]);
    }
    gCtx.fillStyle = baseGrad;
    gCtx.fillText(char, cx, cy);

    // Mask all metallic foil textures strictly INSIDE the brushstrokes!
    gCtx.globalCompositeOperation = 'source-atop';

    // 3a. Diagonal forged-metal satin specular sheen bands
    const sheen = gCtx.createLinearGradient(cx - 210, cy - 210, cx + 210, cy + 210);
    sheen.addColorStop(0.0, 'rgba(255, 255, 255, 0)');
    sheen.addColorStop(0.28, 'rgba(255, 255, 255, 0.04)');
    sheen.addColorStop(0.42, 'rgba(255, 255, 255, 0.36)');
    sheen.addColorStop(0.49, 'rgba(255, 255, 255, 0.06)');
    sheen.addColorStop(0.68, 'rgba(255, 255, 255, 0.20)');
    sheen.addColorStop(0.78, 'rgba(255, 255, 255, 0)');
    gCtx.fillStyle = sheen;
    gCtx.fillRect(0, 0, size, size);

    // 3b. Fine organic brushed-gold foil micro-grain & dry-brush flying-white streaks
    let seed = char.charCodeAt(0) * 193 + 71;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    gCtx.lineCap = 'round';
    for (let i = 0; i < 64; i++) {
      const x0 = 64 + rand() * 384;
      const y0 = 64 + rand() * 384;
      const len = 18 + rand() * 68;
      const ang = -0.35 + (rand() - 0.5) * 0.45;
      gCtx.strokeStyle = i % 3 === 0 ? style.veinCol : 'rgba(20, 8, 2, 0.14)';
      gCtx.lineWidth = 0.8 + rand() * 2.0;
      gCtx.beginPath();
      gCtx.moveTo(x0, y0);
      gCtx.lineTo(x0 + Math.cos(ang) * len, y0 + Math.sin(ang) * len);
      gCtx.stroke();
    }

    // 3c. Sparkling metallic gold-leaf dust flecks inside strokes
    for (let i = 0; i < 95; i++) {
      const fx = 72 + rand() * 368;
      const fy = 72 + rand() * 368;
      const fr = 0.9 + rand() * 2.2;
      gCtx.fillStyle = i % 4 === 0 ? 'rgba(255, 255, 255, 0.46)' : 'rgba(255, 248, 220, 0.24)';
      gCtx.fillRect(fx, fy, fr, fr);
    }

    // 3d. Subtle warm molten inner glow near center of character
    const innerGlow = gCtx.createRadialGradient(cx, cy - 26, 12, cx, cy, 210);
    innerGlow.addColorStop(0.0, 'rgba(255, 255, 255, 0.26)');
    innerGlow.addColorStop(0.55, 'rgba(255, 255, 255, 0.04)');
    innerGlow.addColorStop(1.0, 'rgba(0, 0, 0, 0.18)');
    gCtx.fillStyle = innerGlow;
    gCtx.fillRect(0, 0, size, size);

    ctx.drawImage(gc, 0, 0);
  }

  // 4. Razor-sharp upper-left luminous bevel edge catchlight (makes brush strokes feel forged from heavenly light!)
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = fontDecl;
  ctx.strokeStyle = style.rimCol;
  ctx.lineWidth = 1.65;
  ctx.strokeText(char, cx - 1.5, cy - 2.0);
  ctx.restore();

  return c;
}

// Pre-allocated deterministic ambient sky embers (22 particles, zero runtime allocation!)
const SKY_EMBERS = Array.from({ length: 22 }, (_, i) => ({
  phase: (i * 0.67) % 1,
  speed: 0.18 + (i % 5) * 0.055,
  nx: ((i * 43) % 100) / 100 - 0.5,
  drift: (i % 2 === 0 ? 1 : -1) * (8 + (i % 4) * 5),
  size: 5 + (i % 5) * 2.6,
  bright: i % 3 === 0,
}));

function drawVerticalClassicalText(ctx, chars, x, startY, stepY, color, fontSize) {
  ctx.font = `700 ${fontSize}px "Songti SC", "STSong", "Noto Serif CJK SC", "PingFang SC", serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 3.0;
  ctx.strokeStyle = 'rgba(4, 8, 20, 0.88)';
  ctx.fillStyle = color;
  for (let i = 0; i < chars.length; i++) {
    const yy = startY + i * stepY;
    ctx.strokeText(chars[i], x, yy);
    ctx.fillText(chars[i], x, yy);
  }
}

function drawSlenderImperialSeal(ctx, cx, cy, w, h, fontFamily) {
  ctx.save();
  ctx.translate(cx, cy);
  roundRectPath(ctx, -w * 0.5, -h * 0.5, w, h, 3.5);
  ctx.fillStyle = 'rgba(185, 28, 28, 0.90)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(254, 202, 202, 0.84)';
  ctx.lineWidth = 1.25;
  ctx.stroke();

  roundRectPath(ctx, -w * 0.5 + 2.4, -h * 0.5 + 2.4, w - 4.8, h - 4.8, 2);
  ctx.strokeStyle = 'rgba(255, 241, 242, 0.45)';
  ctx.lineWidth = 0.7;
  ctx.stroke();

  ctx.fillStyle = '#FFFBEB';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `400 10.5px ${fontFamily}`;
  ctx.fillText('天', 0, -h * 0.22);
  ctx.fillText('敕', 0, h * 0.23);
  ctx.restore();
}

/**
 * Render the COLOSSAL Heaven-Shaking Calligraphy Masterpiece:
 * - Rotating Volumetric God-Rays + Faint Giant Celestial Astrolabe Rings
 * - Living Mirrored Ocean Reflection on the water below
 * - "御剑书空" Diagonal Sword-Qi Engraving Slash + Vertical Heaven Pillar + Top-to-Bottom Fiery Wipe
 * - Flanking Classical Vertical Inscriptions & Slender Cinnabar Seal
 * - Compact 4-action Cosmic Toolbar ("🎲 随机 | ✍️ 写字 | ✨ 神效 | 🖌️ 字体") hidden in Poster & Wallpaper modes!
 */
export function drawSkyWordLayer(ctx, layout, state) {
  const {
    char,
    sprite,
    styleId = 'gold',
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
  const sanctuary = getSkySanctuaryRect(layout.w, layout.h, layout.topSafe, cleanView ? null : cardTopY);
  const { cx, cy, spriteSize } = sanctuary;

  if (char && sprite) {
    const animP = Math.min(1, Math.max(0, engraveT / 0.78));
    // Monumental elastic settle after diagonal sword-slash cleaves the sky
    let stampScale = 1.0;
    if (animP < 1) {
      if (animP < 0.34) {
        const u = animP / 0.34;
        const ease = 1 - Math.pow(1 - u, 3);
        stampScale = 1.32 + (0.97 - 1.32) * ease;
      } else {
        const u = (animP - 0.34) / 0.66;
        stampScale = 0.97 + 0.03 * (1 - Math.pow(1 - u, 2.2) * Math.cos(u * Math.PI * 1.2));
      }
    }
    const wipeP = Math.min(1, Math.max(0, (engraveT - 0.05) / 0.30));
    const impactFlash = animP < 0.58 ? Math.pow(1 - animP / 0.58, 1.9) : 0;
    const floatY = Math.sin(time * 1.65) * 2.8;
    const breathe = 1 + Math.sin(time * 2.0) * 0.015;
    const drawSz = spriteSize * stampScale * breathe;

    ctx.save();
    ctx.globalAlpha = fade;

    // 1. Feathered Volumetric Heavenly Light Pillar plunging from sky during engraving impact (zero hard edges!)
    if (impactFlash > 0.02) {
      const pW = drawSz * (0.72 + impactFlash * 0.62);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = impactFlash * 0.55 * fade;
      ctx.drawImage(fxPack.pillar, cx - pW * 0.5, 0, pW, layout.h);
      ctx.restore();
    }

    // 2. Rotating Volumetric Heavenly God-Rays ("万道破云天光") behind the colossal character!
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(cx, cy + floatY);
    ctx.rotate(time * 0.07);
    const raySz = drawSz * (1.58 + impactFlash * 0.35);
    ctx.globalAlpha = (0.58 + 0.14 * Math.sin(time * 2.1) + impactFlash * 0.38) * fade;
    ctx.drawImage(fxPack.rays, -raySz * 0.5, -raySz * 0.5, raySz, raySz);
    ctx.restore();

    // 3. Whisper-thin Giant Counter-Rotating Celestial Astrolabe Rings (frames monumental scale without trapping!)
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(cx, cy + floatY);

    ctx.save();
    ctx.rotate(time * 0.12);
    ctx.strokeStyle = style.ringCol;
    ctx.lineWidth = 1.25;
    ctx.setLineDash([14, 9, 4, 9]);
    ctx.beginPath();
    ctx.arc(0, 0, drawSz * 0.44, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.rotate(-time * 0.08);
    ctx.strokeStyle = style.ringCol2;
    ctx.lineWidth = 1.0;
    ctx.setLineDash([24, 14]);
    ctx.beginPath();
    ctx.arc(0, 0, drawSz * 0.52, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.restore();

    // 4. LIVING MIRRORED OCEAN REFLECTION ("镜海鎏金倒影") on the unobstructed dark starry mirror sea!
    if (cleanView && wipeP > 0.35) {
      const reflBaseY = layout.h * 0.855;
      const reflW = drawSz * 0.86;
      const reflH = drawSz * 0.34;
      const reflAlpha = 0.34 * fade * Math.min(1, (wipeP - 0.35) / 0.65);
      const slices = 18;
      const srcSliceH = sprite.height / slices;
      const dstSliceH = reflH / slices;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.translate(cx, reflBaseY);
      ctx.scale(1, -1); // Vertically mirror into the ocean!
      for (let s = 0; s < slices; s++) {
        const u = s / (slices - 1);
        const waveShift = Math.sin(time * 2.4 + s * 0.58) * (1.8 + u * 5.2);
        // Smooth edge taper (softer near horizon & fading naturally deep into foreground water)
        const env = Math.sin(Math.min(1, u * 1.18) * Math.PI * 0.85) * (1 - u * 0.42);
        ctx.globalAlpha = Math.max(0.02, env * reflAlpha);
        const sy = sprite.height - (s + 1) * srcSliceH;
        const dy = -reflH * 0.5 + s * dstSliceH;
        ctx.drawImage(
          sprite,
          0, sy, sprite.width, srcSliceH,
          -reflW * 0.5 + waveShift, dy, reflW, dstSliceH + 0.8,
        );
      }
      ctx.restore();
    }

    // 5. Soft Elemental Aura Bloom directly behind the character
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const glowR = drawSz * (0.48 + impactFlash * 0.24);
    ctx.globalAlpha = (0.34 + 0.10 * Math.sin(time * 2.4) + impactFlash * 0.45) * fade;
    ctx.drawImage(fxPack.glow, cx - glowR, cy - glowR + floatY, glowR * 2, glowR * 2);
    ctx.restore();

    // 6. COLOSSAL CALLIGRAPHY CHARACTER with Fiery Top-to-Bottom Engraving Reveal!
    const drawX = cx - drawSz * 0.5;
    const drawY = cy - drawSz * 0.5 + floatY;
    if (wipeP >= 0.999) {
      ctx.drawImage(sprite, drawX, drawY, drawSz, drawSz);
      if (impactFlash > 0.02) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = impactFlash * 0.62 * fade;
        ctx.drawImage(sprite, drawX, drawY, drawSz, drawSz);
        ctx.restore();
      }
    } else if (wipeP > 0.01) {
      const sh = Math.max(2, Math.round(sprite.height * wipeP));
      const dh = drawSz * wipeP;
      ctx.drawImage(sprite, 0, 0, sprite.width, sh, drawX, drawY, drawSz, dh);
      // Blazing molten engraving laser edge sweeping down the strokes!
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = (1 - wipeP * 0.5) * 0.95 * fade;
      const edgeY = drawY + dh;
      ctx.drawImage(getEngraveSlashSprite(), cx - drawSz * 0.44, edgeY - 14, drawSz * 0.88, 28);
      ctx.restore();
    }

    // 7. Classical Film-Poster Flanking Micro-Inscriptions + Slender Cinnabar Seal (Zero collision with strokes!)
    if (wipeP > 0.65) {
      const sideA = Math.min(1, (wipeP - 0.65) / 0.35) * fade;
      const flankOff = Math.min(layout.w * 0.38, drawSz * 0.44 + 14);
      const sealFont = loadedFontIds.has(fontMeta.id)
        ? `"${fontMeta.family}", "Songti SC", serif`
        : '"Songti SC", "STSong", serif';

      ctx.save();
      ctx.globalAlpha = sideA;
      // Left delicate vertical inscription: 一 剑 开 天 门
      drawVerticalClassicalText(ctx, ['一', '剑', '开', '天', '门'], cx - flankOff, cy - 34 + floatY, 17, style.sideTextCol, 11.5);
      // Subtle hairline vertical rule beside left inscription
      ctx.strokeStyle = style.ringCol;
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(cx - flankOff + 10, cy - 42 + floatY);
      ctx.lineTo(cx - flankOff + 10, cy + 44 + floatY);
      ctx.stroke();

      // Right delicate vertical title + slender vermilion imperial chop ("天敕")
      drawVerticalClassicalText(ctx, ['天', '道', '敕', '字'], cx + flankOff, cy - 36 + floatY, 16, style.sideTextCol, 11);
      drawSlenderImperialSeal(ctx, cx + flankOff, cy + 36 + floatY, 19, 32, sealFont);
      ctx.restore();
    }

    // 8. Expanding Double Celestial Shockwave Rings on Engraving!
    if (animP > 0.02 && animP < 0.96) {
      const rp = animP / 0.96;
      const easeR = 1 - Math.pow(1 - rp, 2.3);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.beginPath();
      ctx.arc(cx, cy + floatY, drawSz * (0.24 + easeR * 0.56), 0, Math.PI * 2);
      ctx.lineWidth = 3.4 * (1 - rp * 0.72);
      ctx.strokeStyle = `rgba(${style.rayRgb}, ${((1 - rp) * 0.86 * fade).toFixed(3)})`;
      ctx.stroke();

      const rp2 = Math.max(0, (rp - 0.10) / 0.90);
      if (rp2 > 0) {
        ctx.beginPath();
        ctx.arc(cx, cy + floatY, drawSz * (0.30 + (1 - Math.pow(1 - rp2, 2.1)) * 0.68), 0, Math.PI * 2);
        ctx.lineWidth = 1.6 * (1 - rp2 * 0.65);
        ctx.strokeStyle = `rgba(${style.rayCoreRgb}, ${((1 - rp2) * 0.58 * fade).toFixed(3)})`;
        ctx.stroke();
      }
      ctx.restore();
    }

    // 9. "御剑书空" Blinding Diagonal Sword-Qi Slash Beam (0.00s..0.28s)
    if (engraveT >= 0 && engraveT <= 0.28) {
      const sp = engraveT / 0.28;
      const ease = 1 - Math.pow(1 - sp, 2.2);
      const beamAlpha = Math.sin(sp * Math.PI);
      const span = layout.w * 1.15;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.translate(cx, cy);
      ctx.rotate(-0.38); // Heroic diagonal upward sky-cleave angle
      const bx = (ease - 0.5) * span;
      const bw = layout.w * (0.72 + 0.34 * beamAlpha);
      const bh = 30 + 18 * beamAlpha;
      ctx.globalAlpha = Math.min(1, beamAlpha * 1.2) * fade;
      ctx.drawImage(getEngraveSlashSprite(), bx - bw * 0.65, -bh * 0.5, bw, bh);
      ctx.restore();
    }

    // 10. Occasional Subtle Atmospheric Lightning Crackling Around the Colossal Word (every ~2.8s)
    const boltCycle = time % 2.8;
    if (boltCycle < 0.14 && wipeP >= 0.95) {
      const ba = Math.sin((boltCycle / 0.14) * Math.PI) * 0.82 * fade;
      const side = Math.floor(time / 2.8) % 2 === 0 ? 1 : -1;
      const bx0 = cx + side * drawSz * 0.24;
      const by0 = cy - drawSz * 0.20 + floatY;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(bx0, by0);
      ctx.lineTo(bx0 + side * 22, by0 + 24);
      ctx.lineTo(bx0 + side * 8, by0 + 52);
      ctx.lineTo(bx0 + side * 34, by0 + 82);
      ctx.lineTo(bx0 + side * 18, by0 + 112);

      ctx.globalAlpha = ba * 0.42;
      ctx.strokeStyle = style.boltOuter;
      ctx.lineWidth = 5.5;
      ctx.stroke();

      ctx.globalAlpha = ba;
      ctx.strokeStyle = style.boltInner;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();
    }

    // 11. 22 Rising Celestial Embers drifting gracefully across the sanctuary!
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < SKY_EMBERS.length; i++) {
      const e = SKY_EMBERS[i];
      const ep = (time * e.speed + e.phase) % 1;
      const ex = cx + e.nx * drawSz * 1.05 + Math.sin(time * 1.9 + i) * e.drift;
      const ey = cy + drawSz * 0.42 - ep * drawSz * 0.98;
      const ea = Math.sin(ep * Math.PI) * (e.bright ? 0.78 : 0.48) * fade;
      if (ea > 0.02) {
        ctx.globalAlpha = ea;
        const sz = e.size * (0.7 + 0.4 * (1 - ep));
        ctx.drawImage(fxPack.glow, ex - sz * 0.5, ey - sz * 0.5, sz, sz);
      }
    }
    ctx.restore();

    ctx.restore();
  }

  // 12. Sleek 4-Action Floating Cosmic Capsule ("🎲 随机 | ✍️ 写字 | ✨ 熔金 | 🖌️ 行楷")
  // Automatically hidden in Poster Screenshot Mode & Clean Wallpaper Mode!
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
  ctx.fillStyle = 'rgba(7, 12, 26, 0.78)';
  ctx.fill();
  ctx.strokeStyle = `rgba(${style.rayRgb}, 0.55)`;
  ctx.lineWidth = 1.15;
  ctx.stroke();

  // Subtle vertical separators
  ctx.strokeStyle = 'rgba(255, 251, 235, 0.20)';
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

  ctx.fillStyle = '#FEF3C7';
  ctx.fillText('🎲 随机', randomBtn.x + segW * 0.5, midY);
  ctx.fillStyle = '#FDE047';
  ctx.fillText(char ? '✍️ 换字' : '✍️ 写字', customBtn.x + segW * 0.5, midY);
  ctx.fillStyle = '#E0F2FE';
  ctx.fillText(`✨ ${style.shortLabel}`, styleBtn.x + segW * 0.5, midY);
  ctx.fillStyle = '#FDE68A';
  ctx.fillText(`🖌️ ${fontMeta.shortLabel}`, fontBtn.x + segW * 0.5, midY);

  ctx.restore();
  return { eclipse: sanctuary, randomBtn, customBtn, styleBtn, fontBtn };
}

/**
 * Upgraded Epic Celestial Calligraphy Modal ("✨ 天门敕字 · 剑刻苍穹")
 * Supports full Chinese Pinyin IME composition, live dual-font + 3-style preview,
 * 8 hot quick-pick words, random roll, and clear.
 */
export function createSkyWordModal({ onConfirm, onRandom, onClear, onClose }) {
  if (typeof document === 'undefined') {
    return { open() {}, close() {}, isOpen: () => false, destroy() {} };
  }
  const host = document.getElementById('stage') || document.body;

  const backdrop = document.createElement('div');
  backdrop.id = 'skyWordModal';
  backdrop.className = 'sky-word-modal hidden';
  backdrop.innerHTML = `
    <div class="sw-card" role="dialog" aria-modal="true" aria-label="天门敕字">
      <div class="sw-head">
        <span class="sw-title">⚔️ 天门敕字 · 剑刻苍穹</span>
        <button type="button" class="sw-close" aria-label="关闭">✕</button>
      </div>
      <div class="sw-preview-wrap">
        <div class="sw-eclipse-ring" id="swPreviewRing">
          <span class="sw-preview-char" id="swPreviewChar">赢</span>
        </div>
        <div class="sw-preview-tip">输入任意汉字（姓氏 / 愿望 / 霸气单字）</div>
      </div>
      <div class="sw-switch-row">
        <div class="sw-seg-group" id="swFontGroup"></div>
        <div class="sw-seg-group" id="swStyleGroup"></div>
      </div>
      <div class="sw-input-row">
        <input type="text" class="sw-input" id="swInput" placeholder="输入一字，如：赢、发、姓氏…" autocomplete="off" autocorrect="off" spellcheck="false" maxlength="12" />
        <button type="button" class="sw-mini-btn" id="swBtnRand">🎲 随机</button>
      </div>
      <div class="sw-chips" id="swChips"></div>
      <div class="sw-actions">
        <button type="button" class="sw-btn-ghost" id="swBtnClear">清空留字</button>
        <button type="button" class="sw-btn-primary" id="swBtnConfirm">⚔️ 剑刻苍穹</button>
      </div>
    </div>
  `;
  host.appendChild(backdrop);

  const cardEl = backdrop.querySelector('.sw-card');
  const closeBtn = backdrop.querySelector('.sw-close');
  const previewEl = backdrop.querySelector('#swPreviewChar');
  const previewRingEl = backdrop.querySelector('#swPreviewRing');
  const fontGroupEl = backdrop.querySelector('#swFontGroup');
  const styleGroupEl = backdrop.querySelector('#swStyleGroup');
  const inputEl = backdrop.querySelector('#swInput');
  const randBtn = backdrop.querySelector('#swBtnRand');
  const chipsEl = backdrop.querySelector('#swChips');
  const clearBtn = backdrop.querySelector('#swBtnClear');
  const confirmBtn = backdrop.querySelector('#swBtnConfirm');

  let openState = false;
  let composing = false;
  let draftChar = '赢';
  let draftFontId = 'xingkai';
  let draftStyleId = 'gold';

  const fontButtons = new Map();
  const styleButtons = new Map();

  function syncPreview() {
    const fMeta = getSkyFontMeta(draftFontId);
    const sMeta = getSkyStyleMeta(draftStyleId);
    previewEl.textContent = draftChar || '空';
    previewEl.classList.toggle('is-empty', !draftChar);
    previewEl.style.fontFamily = `'${fMeta.family}', "Kaiti SC", "STKaiti", "Songti SC", serif`;
    previewEl.style.backgroundImage = sMeta.cssPreview;
    previewRingEl.style.borderColor = `rgba(${sMeta.rayRgb}, 0.72)`;
    previewRingEl.style.boxShadow = `0 0 28px rgba(${sMeta.rayRgb}, 0.34), inset 0 0 22px rgba(${sMeta.rayRgb}, 0.16)`;

    fontButtons.forEach((btn, id) => btn.classList.toggle('active', id === draftFontId));
    styleButtons.forEach((btn, id) => btn.classList.toggle('active', id === draftStyleId));
    chipsEl.querySelectorAll('.sw-chip').forEach((chip) => {
      chip.style.fontFamily = `'${fMeta.family}', "Kaiti SC", "STKaiti", serif`;
    });
  }

  // Build Font toggles (行楷 / 剑草)
  SKY_FONTS.forEach((f) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'sw-seg-btn';
    b.textContent = f.shortLabel;
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      draftFontId = f.id;
      ensureCalligraphyFont(f.id);
      syncPreview();
    });
    fontButtons.set(f.id, b);
    fontGroupEl.appendChild(b);
  });

  // Build Style toggles (熔金 / 剑芒 / 赤焰)
  SKY_STYLES.forEach((s) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'sw-seg-btn';
    b.textContent = s.shortLabel;
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      draftStyleId = s.id;
      syncPreview();
    });
    styleButtons.set(s.id, b);
    styleGroupEl.appendChild(b);
  });

  // Build 8 hot quick-pick chips
  HOT_QUICK_WORDS.forEach((word) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'sw-chip';
    b.textContent = word;
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      inputEl.value = word;
      draftChar = word;
      syncPreview();
    });
    chipsEl.appendChild(b);
  });

  const stopProp = (e) => e.stopPropagation();
  cardEl.addEventListener('pointerdown', stopProp);
  cardEl.addEventListener('touchstart', stopProp, { passive: true });
  backdrop.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    if (e.target === backdrop) close();
  });

  // Full Chinese Pinyin IME composition safety
  inputEl.addEventListener('compositionstart', () => { composing = true; });
  inputEl.addEventListener('compositionend', () => {
    composing = false;
    const ch = extractSingleChar(inputEl.value);
    if (ch) {
      inputEl.value = ch;
      draftChar = ch;
      syncPreview();
    }
  });
  inputEl.addEventListener('input', () => {
    if (composing) return;
    const raw = inputEl.value;
    if (!raw.trim()) {
      draftChar = '';
      syncPreview();
      return;
    }
    const ch = extractSingleChar(raw);
    if (ch) {
      if (inputEl.value !== ch) inputEl.value = ch;
      draftChar = ch;
      syncPreview();
    }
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

  function commitAndClose() {
    const ch = extractSingleChar(inputEl.value) || draftChar;
    close();
    if (ch) {
      onConfirm && onConfirm({ char: ch, fontId: draftFontId, styleId: draftStyleId });
    } else {
      onClear && onClear();
    }
  }

  closeBtn.addEventListener('click', (e) => { e.stopPropagation(); close(); });
  randBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const next = onRandom ? onRandom(draftChar) : pickRandomSkyWord(draftChar);
    inputEl.value = next;
    draftChar = next;
    syncPreview();
  });
  clearBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    close();
    onClear && onClear();
  });
  confirmBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    commitAndClose();
  });

  function open(opts = {}) {
    const currentChar = typeof opts === 'string' ? opts : (opts.char || '');
    draftFontId = (typeof opts === 'object' && opts.fontId) ? opts.fontId : draftFontId;
    draftStyleId = (typeof opts === 'object' && opts.styleId) ? opts.styleId : draftStyleId;
    ensureCalligraphyFont(draftFontId);
    openState = true;
    draftChar = extractSingleChar(currentChar) || '';
    inputEl.value = draftChar;
    syncPreview();
    backdrop.classList.remove('hidden');
    setTimeout(() => {
      if (openState) {
        try {
          inputEl.focus();
          inputEl.select();
        } catch (_) {}
      }
    }, 60);
  }

  function close() {
    if (!openState) return;
    openState = false;
    try { inputEl.blur(); } catch (_) {}
    backdrop.classList.add('hidden');
    onClose && onClose();
  }

  function destroy() {
    openState = false;
    if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
  }

  return {
    open,
    close,
    isOpen: () => openState,
    destroy,
  };
}
