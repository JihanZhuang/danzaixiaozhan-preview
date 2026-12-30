import { roundRectPath, drawPillButton } from '../../shared/canvas-ui.js';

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
    scale: 1.08,
  },
];

// Three museum-grade Chinese ink-wash calligraphy styles calibrated for the luminous misty dawn scroll:
// 1. inkgold ("墨金" / 玄墨渗金, Default): Pitch-black sumi ink + dry flying-white + restrained kintsugi antique-gold blade fissure + vermilion chop
// 2. crimson ("朱砂" / 朱墨镇天): Imperial cinnabar-vermilion lacquer ink + dark ink roots + flying-white + obsidian chop
// 3. gilded  ("鎏金" / 泥金裂云): Antique smoked-bronze gold-leaf sumi ink + umber pooling + flying-white + vermilion chop
export const SKY_STYLES = [
  {
    id: 'inkgold',
    shortLabel: '墨金',
    label: '玄墨渗金',
    inkStops: [
      [0.0, '#07090C'],
      [0.36, '#12161C'],
      [0.72, '#1F242B'],
      [1.0, '#0B0E12'],
    ],
    bleedCol: 'rgba(14, 18, 24, 0.44)',
    splatterCol: 'rgba(12, 15, 20, 0.88)',
    splatterAccent: 'rgba(202, 152, 62, 0.72)',
    goldVeins: true,
    rimCol: 'rgba(218, 174, 88, 0.68)',
    veinStops: ['#92400E', '#D97706', '#FDE047', '#FFFBEB'],
    sealBg: 'rgba(176, 28, 28, 0.92)',
    sealBorder: 'rgba(254, 226, 226, 0.78)',
    sealText: '#FFFBEB',
    sideTextCol: 'rgba(20, 24, 30, 0.62)',
    slashInk: 'rgba(10, 12, 16, 0.92)',
    slashCore: 'rgba(254, 240, 138, 0.96)',
    sparkColors: ['#0F172A', '#1E293B', '#D97706', '#FDE68A'],
    moteCol: 'rgba(32, 36, 42, 0.34)',
    moteAccent: 'rgba(202, 154, 68, 0.42)',
    accentBorder: 'rgba(212, 172, 98, 0.52)',
    accentText: '#FDE68A',
  },
  {
    id: 'crimson',
    shortLabel: '朱砂',
    label: '朱墨镇天',
    inkStops: [
      [0.0, '#450A0A'],
      [0.34, '#881313'],
      [0.70, '#B91C1C'],
      [1.0, '#5C0D0D'],
    ],
    bleedCol: 'rgba(127, 29, 29, 0.34)',
    splatterCol: 'rgba(136, 19, 19, 0.86)',
    splatterAccent: 'rgba(36, 12, 12, 0.75)',
    goldVeins: false,
    rimCol: 'rgba(254, 215, 170, 0.52)',
    veinStops: ['#7F1D1D', '#DC2626', '#FDBA74', '#FFFBEB'],
    sealBg: 'rgba(18, 20, 24, 0.92)',
    sealBorder: 'rgba(226, 218, 204, 0.72)',
    sealText: '#F5F2EB',
    sideTextCol: 'rgba(36, 20, 20, 0.62)',
    slashInk: 'rgba(127, 29, 29, 0.90)',
    slashCore: 'rgba(254, 226, 170, 0.96)',
    sparkColors: ['#7F1D1D', '#B91C1C', '#EF4444', '#FDE68A'],
    moteCol: 'rgba(127, 29, 29, 0.28)',
    moteAccent: 'rgba(217, 119, 6, 0.36)',
    accentBorder: 'rgba(220, 38, 38, 0.52)',
    accentText: '#FCA5A5',
  },
  {
    id: 'gilded',
    shortLabel: '鎏金',
    label: '泥金裂云',
    inkStops: [
      [0.0, '#271705'],
      [0.32, '#6E420C'],
      [0.64, '#B47922'],
      [0.88, '#DFB658'],
      [1.0, '#4A2C08'],
    ],
    bleedCol: 'rgba(92, 56, 14, 0.34)',
    splatterCol: 'rgba(110, 66, 14, 0.84)',
    splatterAccent: 'rgba(224, 184, 92, 0.82)',
    goldVeins: true,
    rimCol: 'rgba(255, 248, 220, 0.64)',
    veinStops: ['#78350F', '#D97706', '#FEF08A', '#FFFFFF'],
    sealBg: 'rgba(176, 28, 28, 0.92)',
    sealBorder: 'rgba(254, 226, 226, 0.78)',
    sealText: '#FFFBEB',
    sideTextCol: 'rgba(34, 26, 14, 0.64)',
    slashInk: 'rgba(68, 42, 10, 0.90)',
    slashCore: 'rgba(255, 251, 235, 0.98)',
    sparkColors: ['#451A03', '#B45309', '#EAB308', '#FEF9C3'],
    moteCol: 'rgba(146, 98, 28, 0.32)',
    moteAccent: 'rgba(234, 179, 8, 0.44)',
    accentBorder: 'rgba(217, 168, 72, 0.56)',
    accentText: '#FEF08A',
  },
];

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
 * Anchor the colossal calligraphy right inside the vast luminous misty Xuan-paper cloud sky
 * (y = 40.5% in full-screen / collapsed-dock mode, cleanly framed between the parted dark ink storm
 * clouds above and the lone cliff swordsman + sea of clouds below!).
 */
export function getSkySanctuaryRect(w, h, topSafe = 44, cardTopY = null) {
  const cx = Math.round(w * 0.5);
  // If full fortune card is expanded, gently lift to stay clear above it; otherwise stay rock-steady!
  if (typeof cardTopY === 'number') {
    const usableH = Math.max(175, cardTopY - topSafe - 14);
    const spriteSize = Math.round(Math.min(w * 0.78, usableH * 0.94, 316));
    const cy = Math.round(topSafe + usableH * 0.50);
    return { cx, cy, spriteSize, diameter: spriteSize };
  }
  // Full-screen 85%-100% ink scroll mode: monumental scale right in the luminous misty heart!
  const spriteSize = Math.round(Math.min(w * 0.84, h * 0.44, 356));
  const cy = Math.round(h * 0.415);
  return { cx, cy, spriteSize, diameter: spriteSize };
}

// =========================================================================
// Pre-baked Zero-ShadowBlur Ink-Wash Sprites (Cloud Veils, Ink Slash, Droplets)
// =========================================================================
const fxSpriteCache = new Map();
let sharedCloudRibbon = null;

function getCloudRibbonSprite() {
  if (sharedCloudRibbon) return sharedCloudRibbon;
  const w = 320;
  const h = 110;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  // Multi-lobe painterly misty Xuan-paper cloud wisp matching ink_cloud_scroll.webp (#DEDAD1)
  const lobes = [
    [w * 0.24, h * 0.56, 76, 36, 0.36],
    [w * 0.46, h * 0.48, 96, 44, 0.48],
    [w * 0.68, h * 0.54, 84, 38, 0.38],
    [w * 0.54, h * 0.60, 118, 32, 0.34],
  ];
  for (let i = 0; i < lobes.length; i++) {
    const [lx, ly, rx, ry, a] = lobes[i];
    ctx.save();
    ctx.translate(lx, ly);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, rx * 0.08, 0, 0, rx);
    g.addColorStop(0.0, `rgba(226, 222, 214, ${a})`);
    g.addColorStop(0.55, `rgba(218, 214, 206, ${(a * 0.52).toFixed(3)})`);
    g.addColorStop(1.0, 'rgba(214, 210, 202, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  sharedCloudRibbon = c;
  return c;
}

function makeInkSlashSprite(inkCol, coreCol) {
  const w = 360;
  const h = 46;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const cy = h * 0.5;

  // Sweeping sumi-ink sword ribbon
  const gInk = ctx.createLinearGradient(0, cy, w, cy);
  gInk.addColorStop(0.0, 'rgba(0,0,0,0)');
  gInk.addColorStop(0.24, inkCol);
  gInk.addColorStop(0.76, inkCol);
  gInk.addColorStop(1.0, 'rgba(0,0,0,0)');
  ctx.fillStyle = gInk;
  ctx.beginPath();
  ctx.moveTo(0, cy);
  ctx.quadraticCurveTo(w * 0.58, cy - 17, w, cy);
  ctx.quadraticCurveTo(w * 0.58, cy + 17, 0, cy);
  ctx.closePath();
  ctx.fill();

  // Razor-sharp antique-gold / white sword spine inside the ink arc
  const gCore = ctx.createLinearGradient(w * 0.10, cy, w, cy);
  gCore.addColorStop(0.0, 'rgba(255,255,255,0)');
  gCore.addColorStop(0.56, coreCol);
  gCore.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = gCore;
  ctx.beginPath();
  ctx.moveTo(w * 0.10, cy);
  ctx.quadraticCurveTo(w * 0.66, cy - 3.6, w * 0.99, cy);
  ctx.quadraticCurveTo(w * 0.66, cy + 3.6, w * 0.10, cy);
  ctx.closePath();
  ctx.fill();
  return c;
}

function getThemeFxSprites(styleId) {
  const style = getSkyStyleMeta(styleId);
  if (fxSpriteCache.has(style.id)) return fxSpriteCache.get(style.id);
  const pack = {
    slash: makeInkSlashSprite(style.slashInk, style.slashCore),
  };
  fxSpriteCache.set(style.id, pack);
  return pack;
}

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
  for (let i = edges.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = edges[i];
    edges[i] = edges[j];
    edges[j] = tmp;
  }
  edges.sort((a, b) => b.convex - a.convex);

  const picked = [];
  const minDist = 24;
  for (let i = 0; i < edges.length && picked.length < 26; i++) {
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

/**
 * Pre-bake a 2x Retina 512x512 Museum-Grade Chinese Sumi-e Flying-White Ink Masterpiece:
 * - Authentic Xuan-paper wet-ink feather bleed (zero cheap drop-shadow or neon halo!)
 * - Real organic flying-white dry-brush bristle streaks (letting misty clouds breathe through the ink!)
 * - Restrained kintsugi antique-gold sword fissure & upper-right sunbeam edge kiss
 * - Boundary-anchored flung ink splatters & delicate gold flecks off the actual brush tips!
 */
export function bakeSkyWordSprite(char, styleId = 'inkgold', fontId = 'xingkai') {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx || !char) return c;

  const style = getSkyStyleMeta(styleId);
  const fontMeta = getSkyFontMeta(fontId);
  const ready = loadedFontIds.has(fontMeta.id);
  const rand = makeSeededRand(char.charCodeAt(0) * 811 + style.id.charCodeAt(0) * 37 + fontMeta.id.charCodeAt(0) * 13);

  const cx = size * 0.5;
  const cy = size * 0.51;
  const isAscii = /^[\x20-\x7E]$/.test(char);
  const fontPx = Math.round((isAscii ? 308 : 344) * fontMeta.scale);
  const family = ready
    ? `"${fontMeta.family}", "Kaiti SC", "STKaiti", "Songti SC", "Noto Serif CJK SC", serif`
    : '"Kaiti SC", "STKaiti", "Songti SC", "Noto Serif CJK SC", "PingFang SC", serif';
  const fontDecl = `400 ${fontPx}px ${family}`;

  // 1. Master Glyph Mask
  const maskC = document.createElement('canvas');
  maskC.width = size;
  maskC.height = size;
  const mCtx = maskC.getContext('2d');
  mCtx.textAlign = 'center';
  mCtx.textBaseline = 'middle';
  mCtx.font = fontDecl;
  mCtx.fillStyle = '#000000';
  mCtx.fillText(char, cx, cy);

  const anchors = extractGlyphEdgeAnchors(maskC, rand);

  // 2. Authentic Xuan-Paper Wet-Ink Edge Bleed ("宣纸洇墨", softened via 128px downscale -> zero shadowBlur!)
  const bleedSm = document.createElement('canvas');
  bleedSm.width = 128;
  bleedSm.height = 128;
  const bCtx = bleedSm.getContext('2d');
  bCtx.drawImage(maskC, 0, 0, 128, 128);
  bCtx.globalCompositeOperation = 'source-in';
  bCtx.fillStyle = style.bleedCol;
  bCtx.fillRect(0, 0, 128, 128);

  ctx.save();
  ctx.globalAlpha = 0.24;
  const bleedOff = [[-3, -2], [3, -2], [-2, 3], [3, 4]];
  for (let i = 0; i < bleedOff.length; i++) {
    ctx.drawImage(bleedSm, bleedOff[i][0], bleedOff[i][1], size, size);
  }
  ctx.restore();

  // 3. Organic Calligraphic Flung Ink Splatters & Fine Brush Spray ("泼墨飞点") around REAL brush tips!
  ctx.save();
  for (let i = 0; i < anchors.length; i++) {
    const a = anchors[i];
    if (rand() > 0.36) {
      const dist = 10 + rand() * 34;
      const sx = a.x + a.nx * dist + (rand() - 0.5) * 14;
      const sy = a.y + a.ny * dist + (rand() - 0.5) * 14;
      const r = 1.6 + rand() * 4.4;
      const isGold = rand() > 0.78;
      ctx.fillStyle = isGold ? style.splatterAccent : style.splatterCol;
      ctx.globalAlpha = isGold ? (0.45 + rand() * 0.42) : (0.50 + rand() * 0.45);
      // Tapered flung ink drop aligned along outward brush momentum
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(Math.atan2(a.ny, a.nx) + (rand() - 0.5) * 0.4);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * (1.2 + rand() * 0.9), r * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Secondary satellite micro-dot
      if (rand() > 0.45) {
        const d2 = dist + 10 + rand() * 20;
        const r2 = 0.9 + rand() * 2.0;
        ctx.globalAlpha = 0.35 + rand() * 0.40;
        ctx.fillStyle = style.splatterCol;
        ctx.beginPath();
        ctx.arc(a.x + a.nx * d2 + (rand() - 0.5) * 18, a.y + a.ny * d2 + (rand() - 0.5) * 18, r2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();

  // 4. Isolated Ink Body Canvas: Rich Sumi Ink Wash + Flying-White Dry Brushwork + Kintsugi Gold Veins!
  const inkC = document.createElement('canvas');
  inkC.width = size;
  inkC.height = size;
  const iCtx = inkC.getContext('2d');

  iCtx.drawImage(maskC, 0, 0);
  iCtx.globalCompositeOperation = 'source-in';

  // Rich organic sumi-e ink density gradient (wet ink pools darker at stroke heart, smoky at edges)
  const inkGrad = iCtx.createLinearGradient(cx - 120, cy - 190, cx + 140, cy + 195);
  for (let i = 0; i < style.inkStops.length; i++) {
    inkGrad.addColorStop(style.inkStops[i][0], style.inkStops[i][1]);
  }
  iCtx.fillStyle = inkGrad;
  iCtx.fillRect(0, 0, size, size);

  // Subtle internal smoky ink-wash tonal pooling ("墨分五色")
  iCtx.globalCompositeOperation = 'source-atop';
  for (let k = 0; k < 14; k++) {
    const px = 90 + rand() * 332;
    const py = 90 + rand() * 332;
    const pr = 28 + rand() * 68;
    const pg = iCtx.createRadialGradient(px, py, 2, px, py, pr);
    const darker = k % 2 === 0;
    pg.addColorStop(0.0, darker ? 'rgba(0, 0, 0, 0.28)' : 'rgba(225, 220, 210, 0.14)');
    pg.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    iCtx.fillStyle = pg;
    iCtx.beginPath();
    iCtx.arc(px, py, pr, 0, Math.PI * 2);
    iCtx.fill();
  }

  // 4a. Restrained Kintsugi Antique-Gold Sword-Blade Fissures ("笔锋渗金") inside ink strokes!
  if (style.goldVeins) {
    iCtx.save();
    iCtx.globalCompositeOperation = 'source-atop';
    // Delicate grazing dawn-sunlight kiss along upper-right blade rim
    const rimC = document.createElement('canvas');
    rimC.width = size;
    rimC.height = size;
    const rCtx = rimC.getContext('2d');
    rCtx.drawImage(maskC, 0, 0);
    rCtx.globalCompositeOperation = 'source-in';
    rCtx.fillStyle = style.rimCol;
    rCtx.fillRect(0, 0, size, size);
    rCtx.globalCompositeOperation = 'destination-out';
    rCtx.drawImage(maskC, -2.2, 2.0);
    iCtx.drawImage(rimC, 0, 0);

    // 3 surgical razor-thin kintsugi gold sword veins slicing through the dark ink
    iCtx.lineCap = 'round';
    iCtx.lineJoin = 'round';
    const veinConfigs = [
      { x0: cx - 155, y0: cy + 52, ang: -0.46, segs: 8, step: 42 },
      { x0: cx - 95, y0: cy - 115, ang: 0.34, segs: 6, step: 36 },
      { x0: cx - 40, y0: cy + 125, ang: -0.58, segs: 5, step: 34 },
    ];
    for (let v = 0; v < veinConfigs.length; v++) {
      const vc = veinConfigs[v];
      let vx = vc.x0 + (rand() - 0.5) * 32;
      let vy = vc.y0 + (rand() - 0.5) * 28;
      let ang = vc.ang + (rand() - 0.5) * 0.16;
      const pts = [{ x: vx, y: vy }];
      for (let s = 0; s < vc.segs; s++) {
        ang += (rand() - 0.5) * 0.34;
        vx += Math.cos(ang) * vc.step;
        vy += Math.sin(ang) * vc.step;
        pts.push({ x: vx, y: vy });
      }
      // Outer warm burnished gold seam
      iCtx.strokeStyle = style.veinStops[1];
      iCtx.globalAlpha = 0.62;
      iCtx.lineWidth = v === 0 ? 3.2 : 2.2;
      iCtx.beginPath();
      for (let k = 0; k < pts.length; k++) {
        if (k === 0) iCtx.moveTo(pts[k].x, pts[k].y);
        else iCtx.lineTo(pts[k].x, pts[k].y);
      }
      iCtx.stroke();

      // Inner razor luminous gold filament
      iCtx.strokeStyle = style.veinStops[3];
      iCtx.globalAlpha = 0.88;
      iCtx.lineWidth = v === 0 ? 1.15 : 0.85;
      iCtx.stroke();
    }
    iCtx.restore();
  } else {
    // Crimson lacquer sunlit stroke rim kiss
    const rimC = document.createElement('canvas');
    rimC.width = size;
    rimC.height = size;
    const rCtx = rimC.getContext('2d');
    rCtx.drawImage(maskC, 0, 0);
    rCtx.globalCompositeOperation = 'source-in';
    rCtx.fillStyle = style.rimCol;
    rCtx.fillRect(0, 0, size, size);
    rCtx.globalCompositeOperation = 'destination-out';
    rCtx.drawImage(maskC, -2.0, 1.8);
    iCtx.drawImage(rimC, 0, 0);
  }

  // 4b. AUTHENTIC FLYING-WHITE DRY BRUSH BRISTLE STREAKS ("枯笔飞白" via destination-out!)
  // Lets the luminous pale misty cloud sky breathe organically through fast brush edges!
  iCtx.save();
  iCtx.globalCompositeOperation = 'destination-out';
  iCtx.lineCap = 'round';
  for (let k = 0; k < 54; k++) {
    const bx = 58 + rand() * 396;
    const by = 58 + rand() * 396;
    const bLen = 22 + rand() * 88;
    const bAng = -0.32 + (rand() - 0.5) * 0.56;
    const bAlpha = 0.16 + rand() * 0.36;
    iCtx.strokeStyle = `rgba(0, 0, 0, ${bAlpha.toFixed(3)})`;
    iCtx.lineWidth = 0.75 + rand() * 1.95;
    iCtx.beginPath();
    iCtx.moveTo(bx, by);
    iCtx.quadraticCurveTo(
      bx + Math.cos(bAng) * bLen * 0.5 + (rand() - 0.5) * 8,
      by + Math.sin(bAng) * bLen * 0.5 + (rand() - 0.5) * 8,
      bx + Math.cos(bAng) * bLen,
      by + Math.sin(bAng) * bLen,
    );
    iCtx.stroke();
  }
  // Fine Xuan-paper tooth dry micro-specks
  for (let k = 0; k < 150; k++) {
    const tx = 64 + rand() * 384;
    const ty = 64 + rand() * 384;
    iCtx.fillStyle = `rgba(0, 0, 0, ${(0.10 + rand() * 0.22).toFixed(3)})`;
    iCtx.fillRect(tx, ty, 1.2 + rand() * 1.8, 1.0 + rand() * 1.5);
  }
  iCtx.restore();

  ctx.drawImage(inkC, 0, 0);
  return c;
}

// =========================================================================
// Pre-allocated Deterministic Flung Ink Drops & Gentle Wind Motes (0 GC!)
// =========================================================================
const FLUNG_DROPS = Array.from({ length: 30 }, (_, i) => {
  const ang = ((i * 137.5) % 360) * (Math.PI / 180);
  const sp = 0.25 + ((i * 29) % 100) / 100 * 0.75;
  return {
    ang,
    spd: 85 + sp * 210,
    startR: 22 + (i % 5) * 14,
    r: 1.6 + (i % 4) * 1.25,
    elong: 1.3 + (i % 3) * 0.6,
    isGold: i % 4 === 0,
    delay: (i % 4) * 0.028,
  };
});

const SCROLL_MOTES = Array.from({ length: 18 }, (_, i) => ({
  phase: (i * 0.57) % 1,
  speed: 0.085 + (i % 5) * 0.026,
  ny: 0.14 + ((i * 41) % 72) / 100,
  wave: 7 + (i % 4) * 5,
  r: 1.4 + (i % 3) * 0.85,
  isAccent: i % 3 === 0,
}));

function drawClassicalVerticalInk(ctx, chars, x, startY, stepY, color, fontSize) {
  ctx.font = `700 ${fontSize}px "Songti SC", "STSong", "Noto Serif CJK SC", "PingFang SC", serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  for (let i = 0; i < chars.length; i++) {
    ctx.fillText(chars[i], x, startY + i * stepY);
  }
}

function drawCinnabarChop(ctx, cx, cy, w, h, style, fontFamily, stampScale = 1) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(stampScale, stampScale);
  roundRectPath(ctx, -w * 0.5, -h * 0.5, w, h, 3);
  ctx.fillStyle = style.sealBg;
  ctx.fill();
  ctx.strokeStyle = style.sealBorder;
  ctx.lineWidth = 1.1;
  ctx.stroke();

  roundRectPath(ctx, -w * 0.5 + 2.2, -h * 0.5 + 2.2, w - 4.4, h - 4.4, 1.8);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
  ctx.lineWidth = 0.65;
  ctx.stroke();

  ctx.fillStyle = style.sealText;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `400 10.5px ${fontFamily}`;
  ctx.fillText('天', 0, -h * 0.22);
  ctx.fillText('敕', 0, h * 0.23);
  ctx.restore();
}

/**
 * Render the Museum-Grade 「以天为纸 · 泼墨裂云」 Full-Screen Chinese Ink-Wash Layer:
 * - Automatic 0.07s Ink-Wash Impact Frame + Ferocious Diagonal Ink-Gold Sword Slash
 * - Sweeping Calligraphic Reveal + 30 Radial Flung Ink Droplets + Cloud-Parting Wind Shockwave
 * - Colossal Flying-White Sumi Ink Calligraphy + Restrained Kintsugi Gold Blade Fissures
 * - REAL FOREGROUND DRIFTING CLOUD VEILS passing IN FRONT OF the lower strokes (kills sticker feel!)
 * - Minimalist Classical Vertical Colophon + Vermilion Artist Chop
 * - Compact 10% Bottom Dock ("🎲 随机 | ✍️ 写字 | 墨金 | 行楷" + "⚔️ 再斩") leaving 85%+ pure scroll!
 */
export function drawSkyWordLayer(ctx, layout, state) {
  const {
    char,
    sprite,
    styleId = 'inkgold',
    fontId = 'xingkai',
    fade,
    time,
    engraveT,
    showToolbar,
    compactDock = false,
    cleanView,
    cardTopY,
  } = state;

  if (fade <= 0.01) return null;

  const style = getSkyStyleMeta(styleId);
  const fontMeta = getSkyFontMeta(fontId);
  const fxPack = getThemeFxSprites(style.id);
  const cloudSpr = getCloudRibbonSprite();
  const sanctuary = getSkySanctuaryRect(layout.w, layout.h, layout.topSafe, cleanView ? null : cardTopY);
  const { cx, cy, spriteSize } = sanctuary;

  if (char && sprite) {
    const animP = Math.min(1, Math.max(0, engraveT / 0.72));
    // Monumental heavy ink-brush inertial settle (1.11 -> 1.00, zero cartoon bounce!)
    const settleEase = 1 - Math.pow(1 - animP, 3);
    const stampScale = animP < 1 ? (1.11 - 0.11 * settleEase) : 1.0;
    const wipeP = Math.min(1, Math.max(0, (engraveT - 0.04) / 0.30));
    const impactFrame = engraveT >= 0 && engraveT < 0.075 ? Math.sin((engraveT / 0.075) * Math.PI) : 0;
    const drawSz = spriteSize * stampScale;
    const drawX = cx - drawSz * 0.5;
    const drawY = cy - drawSz * 0.5;

    ctx.save();
    ctx.globalAlpha = fade;

    // 1. Expanding Cloud-Parting Wind Shockwave Ring pushing mist outward on sword-slash!
    if (animP > 0.03 && animP < 0.94) {
      const rp = animP / 0.94;
      const easeR = 1 - Math.pow(1 - rp, 2.2);
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, drawSz * (0.20 + easeR * 0.58), 0, Math.PI * 2);
      ctx.lineWidth = 2.6 * (1 - rp * 0.75);
      ctx.strokeStyle = `rgba(22, 26, 32, ${((1 - rp) * 0.28 * fade).toFixed(3)})`;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, drawSz * (0.16 + easeR * 0.50), 0, Math.PI * 2);
      ctx.lineWidth = 1.6 * (1 - rp * 0.70);
      ctx.strokeStyle = `rgba(246, 232, 198, ${((1 - rp) * 0.55 * fade).toFixed(3)})`;
      ctx.stroke();
      ctx.restore();
    }

    // 2. COLOSSAL SUMI-E CALLIGRAPHY CHARACTER with Sweeping Brush-Sword Unveil!
    if (wipeP >= 0.999) {
      ctx.drawImage(sprite, drawX, drawY, drawSz, drawSz);
    } else if (wipeP > 0.01) {
      // Diagonal top-left-to-bottom-right sweeping calligraphy reveal clipped cleanly!
      ctx.save();
      ctx.beginPath();
      const sweepSpan = drawSz * 1.65;
      const sweepDist = sweepSpan * wipeP;
      ctx.moveTo(drawX - 40, drawY - 40);
      ctx.lineTo(drawX + sweepDist, drawY - 40);
      ctx.lineTo(drawX - 40, drawY + sweepDist);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(sprite, drawX, drawY, drawSz, drawSz);
      ctx.restore();
    }

    // 3. REAL FOREGROUND DRIFTING CLOUD VEILS ("前景流云穿字") gliding IN FRONT OF the lower strokes!
    // Physically embeds the colossal character deep inside the 10,000-foot sea of clouds!
    ctx.save();
    const mistDrift1 = ((time * 13) % (layout.w + 260)) - 130;
    const mistDrift2 = ((time * 8.5 + layout.w * 0.52) % (layout.w + 280)) - 140;
    const mistW1 = layout.w * 0.78;
    const mistH1 = Math.round(drawSz * 0.34);
    ctx.globalAlpha = 0.56 * fade;
    ctx.drawImage(cloudSpr, mistDrift1 - mistW1 * 0.5, cy + drawSz * 0.14, mistW1, mistH1);

    const mistW2 = layout.w * 0.86;
    const mistH2 = Math.round(drawSz * 0.36);
    ctx.globalAlpha = 0.44 * fade;
    ctx.drawImage(cloudSpr, mistDrift2 - mistW2 * 0.5, cy + drawSz * 0.24, mistW2, mistH2);
    ctx.restore();

    // 4. Minimalist Museum-Poster Classical Colophon + Vermilion Chop Stamp!
    if (wipeP > 0.62) {
      const sideA = Math.min(1, (wipeP - 0.62) / 0.38) * fade;
      const sealPop = engraveT < 0.58
        ? (1.28 - 0.28 * Math.min(1, Math.max(0, (engraveT - 0.32) / 0.26)))
        : 1.0;
      const flankOff = Math.min(layout.w * 0.39, drawSz * 0.43 + 12);
      const sealFont = loadedFontIds.has(fontMeta.id)
        ? `"${fontMeta.family}", "Songti SC", serif`
        : '"Songti SC", "STSong", serif';

      ctx.save();
      ctx.globalAlpha = sideA;
      drawClassicalVerticalInk(ctx, ['一', '剑', '开', '天', '门'], cx - flankOff, cy - 36, 17, style.sideTextCol, 11.5);
      // Delicate traditional hairline ink rule
      ctx.strokeStyle = 'rgba(24, 28, 34, 0.22)';
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.moveTo(cx - flankOff + 10, cy - 44);
      ctx.lineTo(cx - flankOff + 10, cy + 44);
      ctx.stroke();

      drawClassicalVerticalInk(ctx, ['剑', '气', '长', '存'], cx + flankOff, cy - 34, 16, style.sideTextCol, 11);
      drawCinnabarChop(ctx, cx + flankOff, cy + 36, 19, 32, style, sealFont, sealPop);
      ctx.restore();
    }

    // 5. 30 Physical Flung Sumi-Ink Droplets & Antique-Gold Flecks ("泼墨飞溅" 0.03s..0.95s)
    if (engraveT >= 0.02 && engraveT < 0.98) {
      ctx.save();
      for (let i = 0; i < FLUNG_DROPS.length; i++) {
        const d = FLUNG_DROPS[i];
        const lt = engraveT - d.delay;
        if (lt <= 0 || lt >= 0.85) continue;
        const dp = lt / 0.85;
        const drag = 1 - Math.pow(1 - dp, 2.5);
        const dist = d.startR + d.spd * drag * 0.62;
        const dx = cx + Math.cos(d.ang) * dist;
        const dy = cy + Math.sin(d.ang) * dist + 28 * lt * lt;
        const da = (1 - dp) * (d.isGold ? 0.82 : 0.74) * fade;
        if (da <= 0.02) continue;

        ctx.save();
        ctx.globalAlpha = da;
        ctx.translate(dx, dy);
        ctx.rotate(d.ang);
        ctx.fillStyle = d.isGold ? style.splatterAccent : style.splatterCol;
        ctx.beginPath();
        ctx.ellipse(0, 0, d.r * d.elong * (1 - dp * 0.35), d.r * 0.65 * (1 - dp * 0.35), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }

    // 6. Ferocious Diagonal Sumi-Ink + Gold Sword Slash ("一剑落墨" 0.00s..0.28s)
    if (engraveT >= 0 && engraveT <= 0.28) {
      const sp = engraveT / 0.28;
      const ease = 1 - Math.pow(1 - sp, 2.2);
      const alpha = Math.sin(sp * Math.PI);
      const span = layout.w * 1.18;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.42);
      const bx = (ease - 0.5) * span;
      const bw = layout.w * (0.78 + 0.34 * alpha);
      const bh = 28 + 20 * alpha;
      ctx.globalAlpha = Math.min(1, alpha * 1.2) * fade;
      ctx.drawImage(fxPack.slash, bx - bw * 0.62, -bh * 0.5, bw, bh);
      ctx.restore();
    }

    // 7. Crisp 0.075s Ink-Wash Impact Frame Flash ("天门一刹")
    if (impactFrame > 0.02) {
      ctx.save();
      ctx.fillStyle = `rgba(248, 245, 236, ${(impactFrame * 0.44 * fade).toFixed(3)})`;
      ctx.fillRect(0, 0, layout.w, layout.h);
      ctx.restore();
    }

    ctx.restore();
  }

  // 8. Serene Drifting Ink-Ash & Antique-Gold Breeze Motes across the mountain mist
  ctx.save();
  for (let i = 0; i < SCROLL_MOTES.length; i++) {
    const m = SCROLL_MOTES[i];
    const p = (time * m.speed + m.phase) % 1;
    const mx = -18 + p * (layout.w + 36);
    const my = m.ny * layout.h + Math.sin(time * 1.5 + i) * m.wave;
    const ea = Math.sin(p * Math.PI) * fade;
    if (ea > 0.02) {
      ctx.globalAlpha = ea;
      ctx.fillStyle = m.isAccent ? style.moteAccent : style.moteCol;
      ctx.beginPath();
      ctx.arc(mx, my, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // 9. Minimalist Bottom Controls (Hidden in Poster Mode & 100% Pure Wallpaper Mode!)
  if (!showToolbar) {
    return { eclipse: sanctuary, randomBtn: null, customBtn: null, styleBtn: null, fontBtn: null, dockRetryBtn: null };
  }

  if (compactDock) {
    // 85% Full-Screen Minimalist Bottom Dock: Left 4-action ink capsule + Right "⚔️ 再斩" pill!
    const totalW = Math.min(layout.w - 22, 356);
    const barH = 38;
    const gapX = 8;
    const retryW = 90;
    const leftW = totalW - retryW - gapX;
    const leftX = Math.round((layout.w - totalW) * 0.5);
    const barY = Math.round(layout.botSafe - barH - 4);

    const segW = leftW / 4;
    const randomBtn = { x: leftX, y: barY, w: segW, h: barH };
    const customBtn = { x: leftX + segW, y: barY, w: segW, h: barH };
    const styleBtn = { x: leftX + segW * 2, y: barY, w: segW, h: barH };
    const fontBtn = { x: leftX + segW * 3, y: barY, w: segW, h: barH };
    const dockRetryBtn = { x: leftX + leftW + gapX, y: barY, w: retryW, h: barH };

    ctx.save();
    ctx.globalAlpha = fade;

    roundRectPath(ctx, leftX, barY, leftW, barH, 999);
    ctx.fillStyle = 'rgba(14, 17, 22, 0.84)';
    ctx.fill();
    ctx.strokeStyle = style.accentBorder;
    ctx.lineWidth = 1.1;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(232, 226, 214, 0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let d = 1; d <= 3; d++) {
      const dx = Math.round(leftX + segW * d);
      ctx.moveTo(dx, barY + 9);
      ctx.lineTo(dx, barY + barH - 9);
    }
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 11.5px "PingFang SC", "Microsoft YaHei", sans-serif';
    const midY = barY + barH * 0.5 + 0.5;

    ctx.fillStyle = '#F5F2EB';
    ctx.fillText('🎲 随机', randomBtn.x + segW * 0.5, midY);
    ctx.fillStyle = '#FDE047';
    ctx.fillText('✍️ 写字', customBtn.x + segW * 0.5, midY);
    ctx.fillStyle = style.accentText;
    ctx.fillText(style.shortLabel, styleBtn.x + segW * 0.5, midY);
    ctx.fillStyle = '#E7E5E4';
    ctx.fillText(fontMeta.shortLabel, fontBtn.x + segW * 0.5, midY);

    drawPillButton(ctx, dockRetryBtn, '⚔️ 再斩', {
      bg: '#B45309',
      bgBottom: '#78350F',
      text: '#FFFBEB',
      border: 'rgba(254, 240, 138, 0.78)',
      fontSize: 12.5,
      radius: 19,
    });

    ctx.restore();
    return { eclipse: sanctuary, randomBtn, customBtn, styleBtn, fontBtn, dockRetryBtn };
  }

  // Expanded-Card Mode: sleek 4-action floating capsule directly above expanded fortune card
  const barW = Math.min(layout.w - 22, 344);
  const barH = 34;
  const barX = Math.round((layout.w - barW) * 0.5);
  const barY = typeof cardTopY === 'number'
    ? Math.round(cardTopY - barH - 10)
    : Math.round(cy + spriteSize * 0.46 + 12);

  const segW = barW / 4;
  const randomBtn = { x: barX, y: barY, w: segW, h: barH };
  const customBtn = { x: barX + segW, y: barY, w: segW, h: barH };
  const styleBtn = { x: barX + segW * 2, y: barY, w: segW, h: barH };
  const fontBtn = { x: barX + segW * 3, y: barY, w: segW, h: barH };

  ctx.save();
  ctx.globalAlpha = fade;

  roundRectPath(ctx, barX, barY, barW, barH, 999);
  ctx.fillStyle = 'rgba(14, 17, 22, 0.84)';
  ctx.fill();
  ctx.strokeStyle = style.accentBorder;
  ctx.lineWidth = 1.1;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(232, 226, 214, 0.18)';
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

  ctx.fillStyle = '#F5F2EB';
  ctx.fillText('🎲 随机', randomBtn.x + segW * 0.5, midY);
  ctx.fillStyle = '#FDE047';
  ctx.fillText('✍️ 写字', customBtn.x + segW * 0.5, midY);
  ctx.fillStyle = style.accentText;
  ctx.fillText(`墨·${style.shortLabel}`, styleBtn.x + segW * 0.5, midY);
  ctx.fillStyle = '#E7E5E4';
  ctx.fillText(`书·${fontMeta.shortLabel}`, fontBtn.x + segW * 0.5, midY);

  ctx.restore();
  return { eclipse: sanctuary, randomBtn, customBtn, styleBtn, fontBtn, dockRetryBtn: null };
}

/**
 * Refined Xuan-Paper Ink-Scroll Modal ("⚔️ 以天为纸 · 泼墨落字")
 * Renders a REAL live miniature sumi-ink & flying-white canvas preview on the misty cloud scroll!
 */
export function createSkyWordModal({ onConfirm, onRandom, onClear, onClose, getScrollImage = null }) {
  if (typeof document === 'undefined') {
    return { open() {}, close() {}, isOpen: () => false, destroy() {} };
  }
  const host = document.getElementById('stage') || document.body;

  const backdrop = document.createElement('div');
  backdrop.id = 'skyWordModal';
  backdrop.className = 'sky-word-modal hidden';
  backdrop.innerHTML = `
    <div class="sw-card" role="dialog" aria-modal="true" aria-label="以天为纸落字">
      <div class="sw-head">
        <span class="sw-title">⚔️ 以天为纸 · 泼墨落字</span>
        <button type="button" class="sw-close" aria-label="关闭">✕</button>
      </div>
      <div class="sw-preview-wrap">
        <div class="sw-scroll-frame" id="swScrollFrame">
          <canvas id="swPreviewCanvas" width="224" height="224"></canvas>
          <span class="sw-preview-empty hidden" id="swPreviewEmpty">留白</span>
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
        <button type="button" class="sw-btn-ghost" id="swBtnClear">清空留白</button>
        <button type="button" class="sw-btn-primary" id="swBtnConfirm">⚔️ 一剑落墨</button>
      </div>
    </div>
  `;
  host.appendChild(backdrop);

  const cardEl = backdrop.querySelector('.sw-card');
  const closeBtn = backdrop.querySelector('.sw-close');
  const frameEl = backdrop.querySelector('#swScrollFrame');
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
  let draftStyleId = 'inkgold';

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

    frameEl.style.borderColor = st.accentBorder;

    if (pCtx) {
      pCtx.clearRect(0, 0, pw, ph);
      const scrollImg = typeof getScrollImage === 'function' ? getScrollImage() : null;
      if (scrollImg && scrollImg.complete && (scrollImg.naturalWidth || scrollImg.width)) {
        const iw = scrollImg.naturalWidth || scrollImg.width;
        const ih = scrollImg.naturalHeight || scrollImg.height;
        pCtx.drawImage(scrollImg, iw * 0.14, ih * 0.22, iw * 0.72, ih * 0.42, 0, 0, pw, ph);
      } else {
        const bg = pCtx.createLinearGradient(0, 0, pw, ph);
        bg.addColorStop(0, '#DCD8CE');
        bg.addColorStop(1, '#C8C5BC');
        pCtx.fillStyle = bg;
        pCtx.fillRect(0, 0, pw, ph);
      }

      if (draftChar) {
        previewEmptyEl.classList.add('hidden');
        const spr = bakeSkyWordSprite(draftChar, draftStyleId, draftFontId);
        pCtx.drawImage(spr, 6, 6, pw - 12, ph - 12);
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
