import { drawCachedBg, roundRectPath, fillFittedText } from '../../shared/canvas-ui.js';
import { createOneTapAudio } from '../../shared/onetap-audio.js';

const STORAGE_KEY = 'fruit_knife_stats_v1';
const GLOBAL_AVG_KNIVES = 24;
const HIT_ARC = 0.165; // ~9.45 deg — matches drawn blade/handle angular width honestly!
const KNIFE_LEN = 76;
const EMBED_DEPTH = 20;

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const lerp = (a, b, t) => a + (b - a) * t;
const easeOutBack = (x) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const t = clamp(x, 0, 1) - 1;
  return 1 + c3 * t * t * t + c1 * t * t;
};
const easeOutCubic = (x) => 1 - Math.pow(1 - clamp(x, 0, 1), 3);

function normAngle(a) {
  let r = a % (Math.PI * 2);
  if (r < 0) r += Math.PI * 2;
  return r;
}

function angDist(a, b) {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d);
}

// 10 Lush Juicy Fruit / Dessert Wheels (Boss every 5th stage!)
const FRUITS = [
  {
    id: 'watermelon', name: '冰镇西瓜', icon: '🍉', boss: false,
    juiceColor: '#EF4444', splashLight: '#FCA5A5', seedColor: '#1F2937',
    accent: '#E11D48',
  },
  {
    id: 'orange', name: '鲜切甜橙', icon: '🍊', boss: false,
    juiceColor: '#F97316', splashLight: '#FDBA74', seedColor: '#FFFBEB',
    accent: '#EA580C',
  },
  {
    id: 'kiwi', name: '翡翠猕猴桃', icon: '🥝', boss: false,
    juiceColor: '#65A30D', splashLight: '#BEF264', seedColor: '#1F2937',
    accent: '#4D7C0F',
  },
  {
    id: 'donut', name: '草莓甜甜圈', icon: '🍩', boss: false,
    juiceColor: '#F472B6', splashLight: '#FBCFE8', seedColor: '#FACC15',
    accent: '#DB2777',
  },
  {
    id: 'pineapple', name: '金菠萝王', icon: '🍍', boss: true,
    juiceColor: '#EAB308', splashLight: '#FEF08A', seedColor: '#92400E',
    accent: '#CA8A04',
  },
  {
    id: 'lime', name: '青柠切片', icon: '🍋', boss: false,
    juiceColor: '#84CC16', splashLight: '#D9F99D', seedColor: '#ECFCCB',
    accent: '#65A30D',
  },
  {
    id: 'dragonfruit', name: '红心火龙果', icon: '🐉', boss: false,
    juiceColor: '#DB2777', splashLight: '#F9A8D4', seedColor: '#111827',
    accent: '#BE185D',
  },
  {
    id: 'cheese', name: '车轮芝士', icon: '🧀', boss: false,
    juiceColor: '#F59E0B', splashLight: '#FDE68A', seedColor: '#B45309',
    accent: '#D97706',
  },
  {
    id: 'matcha', name: '抹茶生巧派', icon: '🍰', boss: false,
    juiceColor: '#4D7C0F', splashLight: '#A3E635', seedColor: '#FEFCE8',
    accent: '#3F6212',
  },
  {
    id: 'cake', name: '草莓鲜奶王', icon: '🎂', boss: true,
    juiceColor: '#FB7185', splashLight: '#FFF1F2', seedColor: '#E11D48',
    accent: '#E11D48',
  },
];

// Cache each fruit wheel to a crisp 280x280 offscreen canvas for 60fps spin + true-texture pie-wedge shatter!
const _fruitCanvasCache = new Map();

function getFruitCanvas(fruit) {
  let c = _fruitCanvasCache.get(fruit.id);
  if (c) return c;
  if (typeof document === 'undefined') return null;

  const S = 280;
  const cx = S / 2;
  const cy = S / 2;
  const R = 124;
  c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  ctx.save();
  ctx.translate(cx, cy);

  if (fruit.id === 'watermelon') {
    // Dark striped green rind -> crisp white pith -> juicy ruby flesh -> 12 teardrop seeds
    ctx.fillStyle = '#15803D';
    ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill();
    // Tiger stripes around rim
    ctx.strokeStyle = '#14532D'; ctx.lineWidth = 7;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      ctx.beginPath(); ctx.arc(0, 0, R - 3, a, a + 0.18); ctx.stroke();
    }
    ctx.fillStyle = '#ECFCCB';
    ctx.beginPath(); ctx.arc(0, 0, R - 11, 0, Math.PI * 2); ctx.fill();
    const fg = ctx.createRadialGradient(-18, -22, 8, 0, 0, R - 18);
    fg.addColorStop(0, '#FB7185');
    fg.addColorStop(0.55, '#EF4444');
    fg.addColorStop(1, '#DC2626');
    ctx.fillStyle = fg;
    ctx.beginPath(); ctx.arc(0, 0, R - 18, 0, Math.PI * 2); ctx.fill();
    // Subtle juicy swirl veins
    ctx.strokeStyle = 'rgba(255, 228, 230, 0.25)'; ctx.lineWidth = 2.5;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * (R - 26), Math.sin(a) * (R - 26)); ctx.stroke();
    }
    // 12 glossy black seeds arranged symmetrically
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.15;
      const dist = i % 2 === 0 ? R * 0.56 : R * 0.36;
      ctx.save();
      ctx.rotate(a);
      ctx.translate(dist, 0);
      ctx.fillStyle = '#1F2937';
      ctx.beginPath(); ctx.ellipse(0, 0, 7.5, 4.2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath(); ctx.ellipse(-2, -1.2, 2.2, 1.0, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  } else if (fruit.id === 'orange' || fruit.id === 'lime') {
    const isLime = fruit.id === 'lime';
    ctx.fillStyle = isLime ? '#4D7C0F' : '#EA580C';
    ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = isLime ? '#ECFCCB' : '#FFF7ED';
    ctx.beginPath(); ctx.arc(0, 0, R - 9, 0, Math.PI * 2); ctx.fill();
    // 8 juicy translucent citrus wedges
    for (let i = 0; i < 8; i++) {
      const a0 = (i / 8) * Math.PI * 2 + 0.055;
      const a1 = ((i + 1) / 8) * Math.PI * 2 - 0.055;
      ctx.fillStyle = isLime ? (i % 2 === 0 ? '#84CC16' : '#A3E635') : (i % 2 === 0 ? '#F97316' : '#FB923C');
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, R - 16, a0, a1);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = isLime ? '#F7FEE7' : '#FFFBEB';
    ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.fill();
  } else if (fruit.id === 'kiwi') {
    ctx.fillStyle = '#78350F';
    ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill();
    const kg = ctx.createRadialGradient(0, 0, 22, 0, 0, R - 8);
    kg.addColorStop(0, '#BEF264');
    kg.addColorStop(0.5, '#84CC16');
    kg.addColorStop(1, '#4D7C0F');
    ctx.fillStyle = kg;
    ctx.beginPath(); ctx.arc(0, 0, R - 8, 0, Math.PI * 2); ctx.fill();
    // Starburst pale cream center
    ctx.fillStyle = '#FEFCE8';
    ctx.beginPath();
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const rr = i % 2 === 0 ? 46 : 26;
      if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath(); ctx.fill();
    // Ring of tiny black kiwi seeds
    ctx.fillStyle = '#111827';
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const rr = 54 + (i % 2) * 8;
      ctx.save(); ctx.rotate(a); ctx.translate(rr, 0);
      ctx.beginPath(); ctx.ellipse(0, 0, 4.5, 2.3, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  } else if (fruit.id === 'donut') {
    // Fluffy golden brioche base
    const dg = ctx.createRadialGradient(-16, -20, 18, 0, 0, R);
    dg.addColorStop(0, '#FDE68A'); dg.addColorStop(0.75, '#D97706'); dg.addColorStop(1, '#B45309');
    ctx.fillStyle = dg;
    ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill();
    // Scalloped glossy strawberry frosting glaze
    ctx.fillStyle = '#F472B6';
    ctx.beginPath();
    for (let i = 0; i <= 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const rr = R - 14 + Math.sin(a * 10) * 7;
      if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath(); ctx.fill();
    // Colorful rainbow sprinkles
    const sprColors = ['#FEF08A', '#38BDF8', '#FFFFFF', '#A3E635', '#FB923C'];
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2 + 0.1;
      const rr = 58 + (i % 3) * 16;
      ctx.save();
      ctx.translate(Math.cos(a) * rr, Math.sin(a) * rr);
      ctx.rotate(a + i * 0.7);
      ctx.fillStyle = sprColors[i % sprColors.length];
      roundRectPath(ctx, -7, -2.6, 14, 5.2, 2.6);
      ctx.fill();
      ctx.restore();
    }
    // Warm recessed center ring hole (filled warm oak-shadow so it looks 3D!)
    ctx.fillStyle = '#D97706';
    ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#E8D8C0';
    ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.fill();
  } else if (fruit.id === 'pineapple') {
    // BOSS #5: Scalloped golden pineapple slice with rich tropical rings!
    ctx.fillStyle = '#B45309';
    ctx.beginPath();
    for (let i = 0; i <= 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const rr = R - 2 + Math.cos(a * 16) * 5;
      if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath(); ctx.fill();
    const pg = ctx.createRadialGradient(-10, -14, 14, 0, 0, R - 10);
    pg.addColorStop(0, '#FEF9C3'); pg.addColorStop(0.55, '#FACC15'); pg.addColorStop(1, '#CA8A04');
    ctx.fillStyle = pg;
    ctx.beginPath(); ctx.arc(0, 0, R - 10, 0, Math.PI * 2); ctx.fill();
    // Radial juicy pineapple fibers
    ctx.strokeStyle = 'rgba(180, 83, 9, 0.22)'; ctx.lineWidth = 2.4;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * 28, Math.sin(a) * 28); ctx.lineTo(Math.cos(a) * (R - 14), Math.sin(a) * (R - 14)); ctx.stroke();
    }
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath(); ctx.arc(0, 0, 28, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#CA8A04'; ctx.lineWidth = 3; ctx.stroke();
  } else if (fruit.id === 'dragonfruit') {
    // Vibrant magenta rim + green tip scales + electric crimson flesh + crisp black seeds
    ctx.fillStyle = '#BE185D';
    ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill();
    // Lime green scale accents around outer rim
    ctx.strokeStyle = '#84CC16'; ctx.lineWidth = 6;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      ctx.beginPath(); ctx.arc(0, 0, R - 3, a, a + 0.16); ctx.stroke();
    }
    const dg = ctx.createRadialGradient(-16, -16, 10, 0, 0, R - 11);
    dg.addColorStop(0, '#F472B6'); dg.addColorStop(0.6, '#DB2777'); dg.addColorStop(1, '#9D174D');
    ctx.fillStyle = dg;
    ctx.beginPath(); ctx.arc(0, 0, R - 11, 0, Math.PI * 2); ctx.fill();
    // Speckled black seeds across whole wheel
    ctx.fillStyle = '#111827';
    for (let i = 0; i < 48; i++) {
      const a = i * 2.39996; // golden angle!
      const rr = Math.sqrt((i + 1) / 50) * (R - 22);
      ctx.beginPath(); ctx.arc(Math.cos(a) * rr, Math.sin(a) * rr, 2.7, 0, Math.PI * 2); ctx.fill();
    }
  } else if (fruit.id === 'cheese') {
    // Red waxed Gouda/Swiss cheese wheel with sculpted round holes
    ctx.fillStyle = '#DC2626';
    ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill();
    const cg = ctx.createRadialGradient(-18, -18, 10, 0, 0, R - 9);
    cg.addColorStop(0, '#FEF08A'); cg.addColorStop(0.65, '#FACC15'); cg.addColorStop(1, '#D97706');
    ctx.fillStyle = cg;
    ctx.beginPath(); ctx.arc(0, 0, R - 9, 0, Math.PI * 2); ctx.fill();
    const holes = [[-44, -26, 18], [46, -24, 15], [8, 46, 20], [-50, 38, 12], [52, 34, 14], [-8, -62, 11], [14, -6, 13]];
    for (const [hx, hy, hr] of holes) {
      ctx.fillStyle = 'rgba(180, 83, 9, 0.34)';
      ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(254, 249, 195, 0.45)';
      ctx.beginPath(); ctx.arc(hx + 2, hy + 2.5, hr * 0.72, 0, Math.PI * 2); ctx.fill();
    }
  } else if (fruit.id === 'matcha') {
    // Golden tart shell + velvety Kyoto matcha ganache + 8 ivory whipped-cream rosettes
    ctx.fillStyle = '#B45309';
    ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#FDE68A';
    ctx.beginPath(); ctx.arc(0, 0, R - 7, 0, Math.PI * 2); ctx.fill();
    const mg = ctx.createRadialGradient(-14, -14, 8, 0, 0, R - 14);
    mg.addColorStop(0, '#A3E635'); mg.addColorStop(0.6, '#65A30D'); mg.addColorStop(1, '#3F6212');
    ctx.fillStyle = mg;
    ctx.beginPath(); ctx.arc(0, 0, R - 14, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const rx = Math.cos(a) * (R - 36), ry = Math.sin(a) * (R - 36);
      ctx.fillStyle = '#FFFBEB';
      ctx.beginPath(); ctx.arc(rx, ry, 13, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#E11D48';
      ctx.beginPath(); ctx.arc(rx, ry, 4.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#FFFBEB';
    ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.fill();
  } else {
    // BOSS #10: Luxury Strawberry Shortcake wheel!
    ctx.fillStyle = '#FDE68A';
    ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill();
    const wg = ctx.createRadialGradient(-16, -20, 8, 0, 0, R - 7);
    wg.addColorStop(0, '#FFFFFF'); wg.addColorStop(0.8, '#FFF7ED'); wg.addColorStop(1, '#FED7AA');
    ctx.fillStyle = wg;
    ctx.beginPath(); ctx.arc(0, 0, R - 7, 0, Math.PI * 2); ctx.fill();
    // Delicate piped cream border pearls
    ctx.fillStyle = '#FFFFFF';
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      ctx.beginPath(); ctx.arc(Math.cos(a) * (R - 14), Math.sin(a) * (R - 14), 8, 0, Math.PI * 2); ctx.fill();
    }
    // 8 glossy whole red strawberries around the cake crown!
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.save(); ctx.rotate(a); ctx.translate(R - 42, 0);
      ctx.fillStyle = '#E11D48';
      ctx.beginPath(); ctx.ellipse(0, 0, 15, 12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#16A34A';
      ctx.beginPath(); ctx.arc(-11, 0, 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath(); ctx.ellipse(3, -4, 4, 2, 0.3, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    // Center ruby glaze rosette
    ctx.fillStyle = '#FB7185';
    ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.arc(-6, -6, 6, 0, Math.PI * 2); ctx.fill();
  }

  // Crisp glossy moisture highlight arc & outer definition ring
  const gloss = ctx.createRadialGradient(-R * 0.28, -R * 0.32, 6, -R * 0.22, -R * 0.24, R * 0.72);
  gloss.addColorStop(0, 'rgba(255,255,255,0.34)');
  gloss.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gloss;
  ctx.beginPath(); ctx.arc(0, 0, R - 2, 0, Math.PI * 2); ctx.fill();

  ctx.strokeStyle = 'rgba(62, 47, 32, 0.24)';
  ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.stroke();

  ctx.restore();
  _fruitCanvasCache.set(fruit.id, c);
  return c;
}

// Crisp Brushed-Steel Chef Knife (tip at (0, 0), blade +y 0..44, bolster 44..50, walnut handle 50..76)
function drawChefKnife(ctx, x, y, rot = 0, scale = 1, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(scale, scale);

  // Subtle shadow
  ctx.shadowColor = 'rgba(30, 41, 59, 0.22)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 2;

  // Tapered brushed-steel double-bevel blade
  const bg = ctx.createLinearGradient(-7, 0, 7, 0);
  bg.addColorStop(0, '#CBD5E1');
  bg.addColorStop(0.45, '#FFFFFF');
  bg.addColorStop(0.55, '#F1F5F9');
  bg.addColorStop(1, '#64748B');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-6.2, 16);
  ctx.lineTo(-6.8, 44);
  ctx.lineTo(6.8, 44);
  ctx.lineTo(6.2, 16);
  ctx.closePath();
  ctx.fill();

  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(51, 65, 85, 0.55)';
  ctx.lineWidth = 1.1;
  ctx.stroke();

  // Center blade ridge gleam
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(0, 3); ctx.lineTo(0, 42); ctx.stroke();

  // Brass bolster guard
  roundRectPath(ctx, -9.2, 43, 18.4, 5.5, 2.5);
  ctx.fillStyle = '#F59E0B';
  ctx.fill();
  ctx.strokeStyle = '#92400E';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Warm walnut ergonomic handle + 2 brass rivets
  roundRectPath(ctx, -5.6, 48.5, 11.2, 27.5, 5);
  const hg = ctx.createLinearGradient(-5.6, 48, 5.6, 48);
  hg.addColorStop(0, '#92400E');
  hg.addColorStop(0.45, '#78350F');
  hg.addColorStop(1, '#451A03');
  ctx.fillStyle = hg;
  ctx.fill();
  ctx.strokeStyle = 'rgba(69, 26, 3, 0.65)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = '#FDE68A';
  ctx.beginPath(); ctx.arc(0, 56, 1.8, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(0, 67, 1.8, 0, Math.PI * 2); ctx.fill();

  ctx.restore();
}

function drawMiniKnifeIcon(ctx, x, y, active, highlightLast) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.45);
  ctx.globalAlpha = active ? 1 : 0.22;
  // Miniature blade + handle
  ctx.fillStyle = highlightLast ? '#F59E0B' : (active ? '#334155' : '#94A3B8');
  ctx.beginPath();
  ctx.moveTo(0, -11);
  ctx.lineTo(-2.8, -3);
  ctx.lineTo(-3, 4);
  ctx.lineTo(3, 4);
  ctx.lineTo(2.8, -3);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = highlightLast ? '#D97706' : '#78350F';
  roundRectPath(ctx, -2.2, 4, 4.4, 7.5, 2);
  ctx.fill();
  ctx.restore();
}

function drawCherryBerry(ctx, x, y, angle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  // Crisp cute stem + glossy red cherry sitting right on outer fruit rim!
  ctx.strokeStyle = '#15803D';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, 4); ctx.quadraticCurveTo(4, -5, 1, -11); ctx.stroke();
  ctx.fillStyle = '#E11D48';
  ctx.beginPath(); ctx.arc(0, 4, 8.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#9F1239'; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.beginPath(); ctx.arc(-3, 1.5, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function loadStats() {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw);
    if (p && typeof p.bestKnives === 'number') return p;
  } catch (_) {}
  return null;
}

function saveStats(st) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      bestKnives: st.bestKnives,
      bestStage: st.bestStage,
      totalBerries: st.totalBerries,
    }));
  } catch (_) {}
}

function percentileFromKnives(k) {
  const z = (k - GLOBAL_AVG_KNIVES) / 11.5;
  const p = 100 / (1 + Math.exp(-z * 1.55));
  return clamp(Math.round(p * 10) / 10, 1.5, 99.9);
}

// Escalating Rotation Profiles — Fair, Smooth, Readable, and Addictively Tense!
function evalWheelAngularVel(stageIdx, stTime) {
  const pattern = stageIdx % 10;
  const loopBoost = 1 + Math.floor(stageIdx / 10) * 0.16;
  if (pattern === 0) {
    // Stage 1: Smooth inviting clockwise spin
    return 1.62 * loopBoost;
  }
  if (pattern === 1) {
    // Stage 2: Brisk steady CCW spin
    return -2.02 * loopBoost;
  }
  if (pattern === 2) {
    // Stage 3: Breathing speed wave (speeds up & slows down cleanly!)
    return (1.75 + 1.15 * Math.sin(stTime * 1.85)) * loopBoost;
  }
  if (pattern === 3) {
    // Stage 4: Rhythmic Pause-and-Reverse
    return 2.50 * Math.sin(stTime * 1.12) * loopBoost;
  }
  if (pattern === 4) {
    // Stage 5 (BOSS 🍍): Surge + Sudden Reverse!
    return (2.65 * Math.sin(stTime * 1.32) + 0.85 * Math.cos(stTime * 2.65)) * loopBoost;
  }
  if (pattern === 5) {
    // Stage 6: Fast CCW with quick brake pauses
    const s = Math.sin(stTime * 1.6);
    return -(2.25 * Math.pow(Math.abs(s), 0.55) + 0.35) * loopBoost;
  }
  if (pattern === 6) {
    // Stage 7: Asymmetric whip-reversal
    return (2.80 * Math.sin(stTime * 1.48) - 0.70 * Math.sin(stTime * 2.96)) * loopBoost;
  }
  if (pattern === 7) {
    // Stage 8: High-speed smooth glide with sudden slow-mo windows
    return (2.35 + 1.45 * Math.cos(stTime * 2.1)) * loopBoost;
  }
  if (pattern === 8) {
    // Stage 9: Double-beat reversal dance
    return (2.90 * Math.sin(stTime * 1.65) + 0.95 * Math.cos(stTime * 3.3)) * loopBoost;
  }
  // Stage 10 (BOSS 🎂): Dramatic fast reverse-surge finale!
  return (3.15 * Math.sin(stTime * 1.55) + 1.05 * Math.sin(stTime * 3.1 + 0.9)) * loopBoost;
}

function stageConfig(idx) {
  const fruit = FRUITS[idx % FRUITS.length];
  const loop = Math.floor(idx / FRUITS.length);
  const baseKnives = fruit.boss ? 10 : Math.min(10, 6 + Math.floor((idx % 10) * 0.45) + Math.min(2, loop));
  const obstacleCount = idx === 0 ? 0 : (idx === 1 ? 1 : (fruit.boss ? 2 : Math.min(4, 1 + Math.floor(idx / 3))));
  const berryCount = idx === 0 ? 0 : (fruit.boss ? 3 : Math.min(2, 1 + (idx % 2)));
  return { fruit, totalKnives: baseKnives, obstacleCount, berryCount };
}

export function createFruitKnifeCore(opts = {}) {
  const isFeed = Boolean(opts.isFeed);
  const audio = createOneTapAudio(
    ['knife_throw', 'knife_stick', 'fruit_burst', 'knife_clang', 'berry_pop', 'pop_stage'],
    './assets/',
  );

  const saved = (!isFeed && loadStats()) || null;
  let bestKnives = saved ? (saved.bestKnives || 0) : 0;
  let bestStage = saved ? (saved.bestStage || 0) : 0;
  let totalBerries = saved ? (saved.totalBerries || 0) : 0;

  let t = 0;
  let stageIdx = 0;
  let stageT = 0;
  let phase = 'play'; // 'play' | 'shatter' | 'fail'
  let phaseT = 0;
  let enterT = 1;

  // Wheel state
  let wheelAngle = 0;
  let wheelVel = 1.6;
  let recoilY = 0;
  let recoilVel = 0;
  let squash = 0;
  let activeCfg = stageConfig(0);

  // Knives & berries on wheel
  let knivesLeft = 6;
  let landedInStage = 0;
  let totalLanded = 0;
  let stagesCleared = 0;
  let sessionBerries = 0;
  let runStartBest = bestKnives;
  let isNewBest = false;

  const stuckKnives = []; // { ang: localAngle, isObstacle: bool }
  const rimBerries = [];  // { ang: localAngle, alive: bool }
  let flyingKnife = null; // { y: number }
  let queuedTap = false;
  let throwCooldown = 0;

  // VFX arrays
  const splatMarks = [];   // tabletop mist marks behind fruit
  const particles = [];    // juice drops, seeds, steel sparks
  const wedgeChunks = [];  // 6 textured fruit pie-wedges on shatter!
  const flungKnives = [];  // tumbling knives on shatter or steel-clang ricochet
  const floatTexts = [];   // compact `+3`, `🍉` pops

  let hitStop = 0;
  let flashAlpha = 0;
  let shakeMag = 0;
  let feedFireTimer = 0.55;

  function setupStage(idx, playPop = true) {
    stageIdx = idx;
    stageT = 0;
    phase = 'play';
    phaseT = 0;
    enterT = 0;
    wheelAngle = 0;
    recoilY = 0;
    recoilVel = 0;
    squash = 0;
    activeCfg = stageConfig(idx);
    knivesLeft = activeCfg.totalKnives;
    landedInStage = 0;
    flyingKnife = null;
    queuedTap = false;
    throwCooldown = 0;
    stuckKnives.length = 0;
    rimBerries.length = 0;
    splatMarks.length = 0;
    wedgeChunks.length = 0;
    flungKnives.length = 0;

    // Place obstacle knives cleanly spaced (>= 0.65 rad apart, never on top of each other!)
    const obsAngles = [];
    for (let i = 0; i < activeCfg.obstacleCount; i++) {
      let ang = normAngle((i / Math.max(1, activeCfg.obstacleCount)) * Math.PI * 2 + 0.55 + (idx % 3) * 0.42);
      obsAngles.push(ang);
      stuckKnives.push({ ang, isObstacle: true });
    }
    // Place bonus juicy cherries strictly in safe gaps between obstacle knives!
    for (let b = 0; b < activeCfg.berryCount; b++) {
      let cand = normAngle(1.15 + b * ((Math.PI * 2) / Math.max(1, activeCfg.berryCount)) + idx * 0.37);
      let tries = 0;
      while (tries < 12 && obsAngles.some((oa) => angDist(oa, cand) < 0.42)) {
        cand = normAngle(cand + 0.38);
        tries++;
      }
      rimBerries.push({ ang: cand, alive: true });
    }

    if (playPop && !isFeed) {
      audio.play('pop_stage', 0.68, activeCfg.fruit.boss ? 0.88 : 1.0);
    }
  }

  function startRun() {
    runStartBest = bestKnives;
    totalLanded = 0;
    stagesCleared = 0;
    sessionBerries = 0;
    isNewBest = false;
    particles.length = 0;
    floatTexts.length = 0;
    hitStop = 0;
    flashAlpha = 0;
    shakeMag = 0;
    setupStage(0, false);
  }

  function spawnJuiceBurst(cx, y, fruit, count = 16, speedScale = 1.0) {
    for (let i = 0; i < count; i++) {
      const a = Math.PI * 0.15 + Math.random() * Math.PI * 0.70 + (speedScale > 1.2 ? (Math.random() - 0.5) * Math.PI * 2 : 0);
      const spd = (110 + Math.random() * 220) * speedScale;
      const isSeed = i % 5 === 0;
      particles.push({
        x: cx + (Math.random() - 0.5) * 14,
        y: y + (Math.random() - 0.5) * 10,
        vx: Math.cos(a) * spd * (Math.random() < 0.5 ? -1 : 1),
        vy: (speedScale > 1.2 ? Math.sin(a) * spd - 90 : (45 + Math.random() * 165)),
        r: isSeed ? 3.2 : (2.6 + Math.random() * 4.4),
        color: isSeed ? fruit.seedColor : (i % 2 === 0 ? fruit.juiceColor : fruit.splashLight),
        life: 0.52 + Math.random() * 0.38,
        maxLife: 0.9,
        kind: isSeed ? 'seed' : 'drop',
      });
    }
  }

  function spawnMetalSparks(x, y) {
    for (let i = 0; i < 22; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 160 + Math.random() * 280;
      particles.push({
        x, y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 60,
        r: 2.0 + Math.random() * 2.4,
        color: i % 2 === 0 ? '#FEF08A' : '#FFFFFF',
        life: 0.38 + Math.random() * 0.25,
        maxLife: 0.63,
        kind: 'spark',
      });
    }
  }

  function launchKnife(layout) {
    if (phase !== 'play' || knivesLeft <= 0) return false;
    if (flyingKnife || throwCooldown > 0) {
      queuedTap = true;
      return true;
    }
    const readyY = layout ? layout.readyY : 680;
    flyingKnife = { y: readyY };
    queuedTap = false;
    if (!isFeed) audio.play('knife_throw', 0.55, 0.96 + Math.random() * 0.12);
    return true;
  }

  function triggerTap(pt, layout) {
    audio.unlock();
    if (phase === 'play') {
      return launchKnife(layout);
    }
    if (phase === 'fail' && phaseT >= 0.38) {
      if (!isFeed) audio.play('pop_stage', 0.65, 1.05);
      startRun();
      return true;
    }
    return false;
  }

  function triggerFruitShatter(layout) {
    const cx = layout ? layout.cx : 195;
    const cy = layout ? layout.wheelCy : 275;
    const R = layout ? layout.wheelR : 88;
    const fruit = activeCfg.fruit;

    phase = 'shatter';
    phaseT = 0;
    stagesCleared++;
    hitStop = 0.055;
    flashAlpha = 0.45;
    shakeMag = 10;

    if (!isFeed) {
      if (stagesCleared > bestStage) bestStage = stagesCleared;
      saveStats({ bestKnives, bestStage, totalBerries });
      audio.play('fruit_burst', 0.92, fruit.boss ? 0.94 : 1.02);
    }

    // Split the exact rotating fruit into 6 juicy flying pie-wedges!
    wedgeChunks.length = 0;
    const slices = 6;
    const sliceArc = (Math.PI * 2) / slices;
    for (let i = 0; i < slices; i++) {
      const a0 = i * sliceArc;
      const midWorld = wheelAngle + a0 + sliceArc * 0.5;
      const spd = 190 + Math.random() * 140;
      wedgeChunks.push({
        fruitId: fruit.id,
        a0,
        a1: a0 + sliceArc,
        x: cx + Math.cos(midWorld) * 8,
        y: cy + Math.sin(midWorld) * 8,
        vx: Math.cos(midWorld) * spd,
        vy: Math.sin(midWorld) * spd - 140,
        rot: wheelAngle,
        vrot: (Math.random() - 0.5) * 9,
        R,
        alpha: 1,
      });
    }

    // Fling every embedded knife tumbling outward!
    flungKnives.length = 0;
    for (const sk of stuckKnives) {
      const wAng = wheelAngle + sk.ang;
      const spd = 220 + Math.random() * 180;
      flungKnives.push({
        x: cx + Math.cos(wAng) * (R - EMBED_DEPTH),
        y: cy + Math.sin(wAng) * (R - EMBED_DEPTH),
        vx: Math.cos(wAng) * spd,
        vy: Math.sin(wAng) * spd - 110,
        rot: wAng - Math.PI / 2,
        vrot: (Math.random() < 0.5 ? -1 : 1) * (8 + Math.random() * 7),
        alpha: 1,
      });
    }
    stuckKnives.length = 0;
    rimBerries.length = 0;

    spawnJuiceBurst(cx, cy, fruit, 36, 1.55);
  }

  function triggerSteelFail(hitX, hitY) {
    phase = 'fail';
    phaseT = 0;
    flyingKnife = null;
    queuedTap = false;
    hitStop = 0.045;
    shakeMag = 9;
    flashAlpha = 0.25;

    if (!isFeed) {
      if (stagesCleared > bestStage) bestStage = stagesCleared;
      if (totalLanded > bestKnives) bestKnives = totalLanded;
      isNewBest = totalLanded > 0 && totalLanded > runStartBest;
      saveStats({ bestKnives, bestStage, totalBerries });
      audio.play('knife_clang', 0.90, 0.98 + Math.random() * 0.08);
    }

    spawnMetalSparks(hitX, hitY);
    flungKnives.push({
      x: hitX,
      y: hitY,
      vx: (Math.random() < 0.5 ? -1 : 1) * (150 + Math.random() * 90),
      vy: 140,
      rot: 0,
      vrot: (Math.random() < 0.5 ? -1 : 1) * 16,
      alpha: 1,
    });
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
    if (throwCooldown > 0) throwCooldown = Math.max(0, throwCooldown - step);

    // Damped spring physics for fruit impact recoil & juicy squash-stretch!
    const springF = -recoilY * 260 - recoilVel * 19;
    recoilVel += springF * step;
    recoilY += recoilVel * step;
    squash *= Math.max(0, 1 - step * 14);

    const cx = layout ? layout.cx : 195;
    const wheelCy = layout ? layout.wheelCy : 275;
    const wheelR = layout ? layout.wheelR : 88;

    if (phase === 'play') {
      stageT += step;
      wheelVel = evalWheelAngularVel(stageIdx, stageT);
      wheelAngle = normAngle(wheelAngle + wheelVel * step);

      // Feed live auto-demo: throws knives cleanly into open gaps & explodes fruit!
      if (isFeed && !flyingKnife && enterT > 0.85) {
        feedFireTimer -= step;
        if (feedFireTimer <= 0) {
          const hitAng = normAngle(Math.PI / 2 - wheelAngle);
          const safeGap = stuckKnives.every((sk) => angDist(sk.ang, hitAng) > HIT_ARC * 1.45);
          if (safeGap) {
            launchKnife(layout);
            feedFireTimer = 0.34;
          }
        }
      }

      if (queuedTap && !flyingKnife && throwCooldown <= 0 && knivesLeft > 0) {
        launchKnife(layout);
      }

      if (flyingKnife) {
        const prevY = flyingKnife.y;
        flyingKnife.y -= 2850 * step;

        const handleZoneY = wheelCy + wheelR + 42;
        const stickY = wheelCy + wheelR - EMBED_DEPTH;
        const impactLocalAng = normAngle(Math.PI / 2 - wheelAngle);

        // 1. Steel-on-steel collision check right as blade reaches protruding handles!
        if (flyingKnife.y <= handleZoneY) {
          const collided = stuckKnives.some((sk) => angDist(sk.ang, impactLocalAng) < HIT_ARC);
          if (collided) {
            triggerSteelFail(cx, Math.min(prevY, handleZoneY - 8));
            return;
          }
        }

        // 2. Check bonus rim cherry slice right at outer rim!
        if (flyingKnife.y <= wheelCy + wheelR + 18) {
          for (const br of rimBerries) {
            if (br.alive && angDist(br.ang, impactLocalAng) < 0.22) {
              br.alive = false;
              sessionBerries++;
              if (!isFeed) {
                totalBerries++;
                audio.play('berry_pop', 0.80, 1.02 + Math.min(0.25, sessionBerries * 0.04));
              }
              spawnJuiceBurst(cx, wheelCy + wheelR + 8, { juiceColor: '#E11D48', splashLight: '#FDA4AF', seedColor: '#15803D' }, 10, 0.9);
              floatTexts.push({ x: cx + 26, y: wheelCy + wheelR - 4, text: '🍒 +1', color: '#E11D48', life: 0.85, maxLife: 0.85 });
            }
          }
        }

        // 3. Clean juicy stick into fruit flesh!
        if (flyingKnife.y <= stickY) {
          flyingKnife = null;
          throwCooldown = 0.032;
          knivesLeft--;
          landedInStage++;
          totalLanded++;
          if (!isFeed && totalLanded > bestKnives) {
            bestKnives = totalLanded;
            isNewBest = true;
          }

          stuckKnives.push({ ang: impactLocalAng, isObstacle: false });

          // Leave soft watercolor juice mist mark behind fruit on tabletop
          splatMarks.push({
            x: cx + (Math.random() - 0.5) * wheelR * 1.4,
            y: wheelCy + wheelR * 0.4 + Math.random() * 44,
            r: 12 + Math.random() * 18,
            color: activeCfg.fruit.juiceColor,
            alpha: 0.14 + Math.random() * 0.08,
          });
          if (splatMarks.length > 14) splatMarks.shift();

          if (knivesLeft <= 0) {
            triggerFruitShatter(layout);
          } else {
            recoilY = -12;
            recoilVel = -55;
            squash = 0.085;
            hitStop = 0.020;
            shakeMag = 3.2;
            spawnJuiceBurst(cx, wheelCy + wheelR - 6, activeCfg.fruit, 14, 0.92);
            if (!isFeed) {
              // Rising pentatonic-like pitch escalates tension with every knife landed!
              audio.play('knife_stick', 0.82, 0.90 + Math.min(0.45, landedInStage * 0.048));
            }
          }
        }
      }
    } else if (phase === 'shatter') {
      phaseT += step;
      if (phaseT >= 0.78) {
        setupStage(stageIdx + 1, true);
      }
    } else if (phase === 'fail') {
      phaseT += step;
      if (isFeed && phaseT >= 0.9) {
        startRun();
      }
    }

    // Update flying pie-wedge chunks
    for (let i = wedgeChunks.length - 1; i >= 0; i--) {
      const ch = wedgeChunks[i];
      ch.vy += 860 * step;
      ch.x += ch.vx * step;
      ch.y += ch.vy * step;
      ch.rot += ch.vrot * step;
      ch.alpha = clamp(1 - Math.max(0, phaseT - 0.38) * 2.4, 0, 1);
    }

    // Update flung/ricochet knives
    for (let i = flungKnives.length - 1; i >= 0; i--) {
      const fk = flungKnives[i];
      fk.vy += 980 * step;
      fk.x += fk.vx * step;
      fk.y += fk.vy * step;
      fk.rot += fk.vrot * step;
      fk.alpha = clamp(fk.alpha - step * 0.85, 0, 1);
      if (fk.alpha <= 0) flungKnives.splice(i, 1);
    }

    // Update juicy droplets & steel sparks
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= step;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      p.vy += (p.kind === 'spark' ? 420 : 620) * step;
      p.x += p.vx * step;
      p.y += p.vy * step;
    }

    for (let i = floatTexts.length - 1; i >= 0; i--) {
      const ft = floatTexts[i];
      ft.life -= step;
      ft.y -= step * 44;
      if (ft.life <= 0) floatTexts.splice(i, 1);
    }
  }

  function draw(ctx, w, h, safe = { left: 10, top: 44, right: w - 10, bottom: h - 12 }, drawOpts = {}) {
    const cx = w * 0.5;
    const fruit = activeCfg.fruit;

    // 1. BRIGHT SUNLIT SCANDINAVIAN OAK TABLETOP BACKGROUND (Clean & Zero Clutter!)
    drawCachedBg(ctx, w, h, '#FDF9F2', '#E9DAC4', '#F4EAD9');

    // Subtle vertical oak tabletop planks + warm morning sunlight wash
    ctx.save();
    ctx.strokeStyle = 'rgba(139, 98, 53, 0.06)';
    ctx.lineWidth = 1.5;
    const plankW = Math.max(54, w / 6);
    for (let px = plankW; px < w; px += plankW) {
      ctx.beginPath(); ctx.moveTo(px, 0); ctx.lineTo(px, h); ctx.stroke();
    }
    const sunG = ctx.createLinearGradient(0, 0, w * 0.85, h * 0.55);
    sunG.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
    sunG.addColorStop(0.55, 'rgba(255, 251, 235, 0.14)');
    sunG.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = sunG;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();

    // Responsive vertical geometry (looks great both full-screen 390x844 & inside onetap.html phone shell!)
    const availH = safe.bottom - safe.top;
    const wheelR = clamp(Math.min(w * 0.24, availH * 0.135), 76, 98);
    const wheelCy = safe.top + clamp(availH * 0.34, wheelR + 96, 278);
    const readyY = (isFeed && drawOpts.ctaTop)
      ? Math.min(drawOpts.ctaTop - 94, safe.bottom - 146)
      : (safe.bottom - 104);

    // Subtle camera shake on hit/burst
    const sx = shakeMag > 0.1 ? (Math.random() - 0.5) * shakeMag : 0;
    const sy = shakeMag > 0.1 ? (Math.random() - 0.5) * shakeMag : 0;

    ctx.save();
    ctx.translate(sx, sy);

    // Soft accumulated watercolor juice mist behind fruit on wood tabletop
    for (const sp of splatMarks) {
      ctx.save();
      ctx.globalAlpha = sp.alpha;
      ctx.fillStyle = sp.color;
      ctx.beginPath(); ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // 2. SPINNING FRUIT WHEEL + STUCK KNIVES + BONUS CHERRIES!
    const drawCy = wheelCy + recoilY;
    const enterScale = easeOutBack(enterT);

    if (phase === 'play' || phase === 'fail') {
      const sX = enterScale * (1 + squash);
      const sY = enterScale * (1 - squash * 0.75);

      // Subtle curved directional spin indicator arc right outside wheel (teaches reversals visually!)
      if (phase === 'play' && Math.abs(wheelVel) > 0.25) {
        const dir = wheelVel > 0 ? 1 : -1;
        const arcA = clamp(Math.abs(wheelVel) / 3.2, 0.15, 0.42);
        ctx.save();
        ctx.strokeStyle = fruit.boss ? `rgba(217, 119, 6, ${arcA.toFixed(2)})` : `rgba(120, 80, 40, ${(arcA * 0.55).toFixed(2)})`;
        ctx.lineWidth = 2.2;
        ctx.setLineDash([7, 7]);
        ctx.beginPath();
        ctx.arc(cx, drawCy, wheelR + 22, wheelAngle, wheelAngle + dir * 1.15, dir < 0);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // Stuck knives drawn BEHIND the fruit surface so blade tips embed cleanly inside!
      for (const sk of stuckKnives) {
        const wAng = wheelAngle + sk.ang;
        const tipDist = (wheelR - EMBED_DEPTH) * enterScale;
        const kx = cx + Math.cos(wAng) * tipDist;
        const ky = drawCy + Math.sin(wAng) * tipDist;
        drawChefKnife(ctx, kx, ky, wAng - Math.PI / 2, enterScale);
      }

      // Bonus cherries perched cleanly on the outer fruit rim
      for (const br of rimBerries) {
        if (!br.alive) continue;
        const wAng = wheelAngle + br.ang;
        const dist = (wheelR + 7) * enterScale;
        drawCherryBerry(ctx, cx + Math.cos(wAng) * dist, drawCy + Math.sin(wAng) * dist, wAng + Math.PI / 2);
      }

      // Soft tabletop drop shadow under fruit
      ctx.save();
      ctx.fillStyle = 'rgba(92, 64, 34, 0.22)';
      ctx.beginPath();
      ctx.ellipse(cx, drawCy + 10, wheelR * sX * 0.96, wheelR * sY * 0.96, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // The lush rotating pre-rendered fruit wheel!
      const fc = getFruitCanvas(fruit);
      ctx.save();
      ctx.translate(cx, drawCy);
      ctx.scale(sX, sY);
      ctx.rotate(wheelAngle);
      if (fc) {
        ctx.drawImage(fc, -wheelR, -wheelR, wheelR * 2, wheelR * 2);
      } else {
        ctx.fillStyle = fruit.juiceColor;
        ctx.beginPath(); ctx.arc(0, 0, wheelR, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();

      // Subtle warm golden Boss aura ring behind wheel (zero overlap with rotating knives!)
      if (fruit.boss && phase === 'play') {
        ctx.save();
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.36)';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(cx, drawCy, wheelR * sX + 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 3. SHATTERED TEXTURED PIE-WEDGE CHUNKS (Stage Clear Explosion!)
    for (const ch of wedgeChunks) {
      const fc = getFruitCanvas(FRUITS.find((f) => f.id === ch.fruitId) || fruit);
      ctx.save();
      ctx.globalAlpha = ch.alpha;
      ctx.translate(ch.x, ch.y);
      ctx.rotate(ch.rot);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, ch.R + 2, ch.a0, ch.a1);
      ctx.closePath();
      ctx.clip();
      if (fc) ctx.drawImage(fc, -ch.R, -ch.R, ch.R * 2, ch.R * 2);
      ctx.restore();
    }

    // 4. FLUNG / RICOCHET KNIVES
    for (const fk of flungKnives) {
      drawChefKnife(ctx, fk.x, fk.y, fk.rot, 1.0, fk.alpha);
    }

    // 5. FLYING KNIFE OR READY KNIFE AT BOTTOM-CENTER
    if (phase === 'play') {
      if (flyingKnife) {
        // Motion blur streak tail behind rocket-fast knife
        ctx.save();
        const tg = ctx.createLinearGradient(cx, flyingKnife.y + 30, cx, flyingKnife.y + 115);
        tg.addColorStop(0, 'rgba(255,255,255,0.65)');
        tg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = tg;
        ctx.fillRect(cx - 5, flyingKnife.y + 30, 10, 85);
        ctx.restore();
        drawChefKnife(ctx, cx, flyingKnife.y, 0, 1.0);
      } else if (knivesLeft > 0) {
        // Gentle inviting hover & subtle tap ripple on very first knife (0-text onboarding!)
        const bob = Math.sin(t * 5.2) * 3;
        if (!isFeed && totalLanded === 0) {
          const wave = (t * 1.35) % 1;
          ctx.save();
          ctx.strokeStyle = `rgba(225, 29, 72, ${((1 - wave) * 0.42).toFixed(2)})`;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(cx, readyY + 38, 22 + wave * 34, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
        drawChefKnife(ctx, cx, readyY + bob, 0, 1.04);
      }
    }

    // 6. JUICE DROPLETS, SEEDS & STEEL SPARKS
    for (const p of particles) {
      ctx.save();
      ctx.globalAlpha = clamp((p.life / p.maxLife) * 1.45, 0, 1);
      ctx.fillStyle = p.color;
      if (p.kind === 'seed') {
        ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r * 0.7, p.r * 1.25, 0.3, 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === 'spark') {
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    // Floating compact numeric callouts (`🍒 +1`)
    for (const ft of floatTexts) {
      ctx.save();
      ctx.globalAlpha = clamp((ft.life / ft.maxLife) * 1.5, 0, 1);
      fillFittedText(ctx, ft.text, ft.x, ft.y, 84, 17, {
        weight: 900, color: ft.color, strokeColor: 'rgba(255,255,255,0.94)', strokeWidth: 3.6,
      });
      ctx.restore();
    }

    ctx.restore(); // end shake

    // Screen impact flash
    if (flashAlpha > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${flashAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }

    // 7. CLEAN MINIMAL HUD (ZERO VERBOSE TEXT!)
    if (!isFeed) {
      const topY = safe.top + 6;
      // Left compact stage pill (`🍉 1` or `👑 🍍 5` on Boss stages!)
      const stW = fruit.boss ? 92 : 74;
      roundRectPath(ctx, safe.left + 6, topY, stW, 34, 17);
      ctx.fillStyle = fruit.boss ? '#FEF3C7' : 'rgba(255, 255, 255, 0.90)'; ctx.fill();
      ctx.strokeStyle = fruit.boss ? '#F59E0B' : 'rgba(180, 150, 110, 0.36)'; ctx.lineWidth = 1.4; ctx.stroke();
      const stLbl = fruit.boss ? `👑${fruit.icon}${stageIdx + 1}` : `${fruit.icon} ${stageIdx + 1}`;
      fillFittedText(ctx, stLbl, safe.left + 6 + stW * 0.5, topY + 17.5, stW - 10, 14, {
        weight: 900, color: fruit.boss ? '#92400E' : '#3E2F20',
      });

      // Center score capsule (`🔪 14` · `🏆 38`)
      const capW = 148;
      roundRectPath(ctx, cx - capW * 0.5, topY, capW, 34, 17);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)'; ctx.fill();
      ctx.strokeStyle = 'rgba(180, 150, 110, 0.36)'; ctx.lineWidth = 1.4; ctx.stroke();
      const scoreStr = bestKnives > 0 ? `🔪 ${totalLanded}  ·  🏆 ${bestKnives}` : `🔪 ${totalLanded}`;
      fillFittedText(ctx, scoreStr, cx, topY + 17.5, capW - 14, 14, {
        weight: 900, color: '#3E2F20',
      });

      // Left-bottom miniature knife-queue indicator (instant remaining-count clarity!)
      if (phase === 'play' || phase === 'shatter') {
        const total = activeCfg.totalKnives;
        const stepY = Math.min(20, 190 / Math.max(1, total));
        const baseY = safe.bottom - 26;
        const qx = safe.left + 20;
        for (let i = 0; i < total; i++) {
          const isRem = i < knivesLeft;
          const isLast = knivesLeft === 1 && i === 0;
          drawMiniKnifeIcon(ctx, qx, baseY - i * stepY, isRem, isLast);
        }
      }
    } else {
      // Feed top fruit pill
      const pw = 148;
      roundRectPath(ctx, cx - pw * 0.5, safe.top + 8, pw, 34, 17);
      ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.fill();
      ctx.strokeStyle = 'rgba(180,150,110,0.4)'; ctx.lineWidth = 1.4; ctx.stroke();
      fillFittedText(ctx, `${fruit.icon} ${fruit.name}`, cx, safe.top + 25.5, pw - 14, 14.5, {
        weight: 900, color: '#3E2F20',
      });
    }

    // 8. CLEAN INSTANT SCORE COMPARISON FAIL CARD (Apple/Muji frosted white card!)
    if (!isFeed && phase === 'fail') {
      const pop = easeOutCubic(Math.min(1, phaseT / 0.26));
      const cardW = Math.min(320, w - 32);
      const cardH = 224;
      const cardX = cx - cardW * 0.5;
      const cardY = clamp(h * 0.52 - cardH * 0.5, safe.top + 66, safe.bottom - cardH - 72) + (1 - pop) * 24;

      ctx.save();
      ctx.globalAlpha = pop;
      // Subtle translucent cream backdrop dim
      ctx.fillStyle = 'rgba(253, 249, 242, 0.55)';
      ctx.fillRect(0, 0, w, h);

      // Card surface
      ctx.save();
      ctx.shadowColor = 'rgba(92, 68, 40, 0.18)';
      ctx.shadowBlur = 24;
      ctx.shadowOffsetY = 10;
      roundRectPath(ctx, cardX, cardY, cardW, cardH, 24);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.restore();
      roundRectPath(ctx, cardX, cardY, cardW, cardH, 24);
      ctx.strokeStyle = 'rgba(214, 198, 174, 0.85)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Big Knives Landed Score + New Record / Stage badge
      fillFittedText(ctx, `${totalLanded}`, cardX + 24, cardY + 46, 136, 46, {
        weight: 900, color: '#E11D48', align: 'left',
      });
      fillFittedText(ctx, '刀', cardX + 106, cardY + 55, 28, 16, {
        weight: 800, color: '#78624C', align: 'left',
      });
      fillFittedText(ctx, `🍉 炸碎 ${stagesCleared} 颗  ·  🍒 ${sessionBerries}`, cardX + 24, cardY + 84, cardW - 48, 13, {
        weight: 800, color: '#78624C', align: 'left',
      });

      const badgeW = 106, badgeH = 28;
      const badgeX = cardX + cardW - badgeW - 18;
      const badgeY = cardY + 26;
      roundRectPath(ctx, badgeX, badgeY, badgeW, badgeH, 14);
      ctx.fillStyle = isNewBest && totalLanded > 0 ? '#FEF3C7' : '#FFF1F2'; ctx.fill();
      ctx.strokeStyle = isNewBest && totalLanded > 0 ? '#F59E0B' : '#FDA4AF'; ctx.lineWidth = 1.4; ctx.stroke();
      fillFittedText(ctx, isNewBest && totalLanded > 0 ? '🎉 新纪录!' : `最高 ${bestKnives} 刀`, badgeX + badgeW * 0.5, badgeY + 14.5, badgeW - 10, 12.5, {
        weight: 900, color: isNewBest && totalLanded > 0 ? '#B45309' : '#BE123C',
      });

      // Divider
      ctx.strokeStyle = 'rgba(226, 215, 198, 0.72)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(cardX + 18, cardY + 106); ctx.lineTo(cardX + cardW - 18, cardY + 106); ctx.stroke();

      // Horizontal Comparison Ruler (本次 vs 个人最高 vs 全网均值 24刀)
      const barX = cardX + 22;
      const barW = cardW - 44;
      const barY = cardY + 146;
      const barH = 10;
      const scaleMax = Math.max(45, bestKnives + 6, totalLanded + 6);

      roundRectPath(ctx, barX, barY, barW, barH, 5);
      ctx.fillStyle = '#F3EDE2'; ctx.fill();
      const curFrac = clamp(totalLanded / scaleMax, 0.03, 1);
      roundRectPath(ctx, barX, barY, barW * curFrac, barH, 5);
      ctx.fillStyle = '#E11D48'; ctx.fill();

      const avgX = barX + barW * clamp(GLOBAL_AVG_KNIVES / scaleMax, 0.05, 0.95);
      const bestX = barX + barW * clamp(bestKnives / scaleMax, 0.05, 0.98);
      ctx.strokeStyle = '#64748B'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(avgX, barY - 4); ctx.lineTo(avgX, barY + barH + 4); ctx.stroke();

      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.moveTo(bestX, barY - 2); ctx.lineTo(bestX - 4.5, barY - 8); ctx.lineTo(bestX + 4.5, barY - 8); ctx.closePath(); ctx.fill();

      let bestLblX = clamp(bestX, barX + 30, barX + barW - 28);
      let avgLblX = clamp(avgX, barX + 28, barX + barW - 28);
      if (Math.abs(bestLblX - avgLblX) < 64) {
        if (bestX >= avgX) avgLblX = clamp(bestLblX - 66, barX + 28, barX + barW - 94);
        else bestLblX = clamp(avgLblX - 66, barX + 28, barX + barW - 94);
      }
      fillFittedText(ctx, `均值${GLOBAL_AVG_KNIVES}刀`, avgLblX, barY - 14, 62, 10.5, { weight: 800, color: '#64748B' });
      fillFittedText(ctx, `最高${bestKnives}刀`, bestLblX, barY - 14, 62, 10.5, { weight: 900, color: '#D97706' });

      // Current marker dot
      const curX = barX + barW * curFrac;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath(); ctx.arc(curX, barY + barH * 0.5, 7, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#E11D48'; ctx.lineWidth = 3; ctx.stroke();

      const pct = percentileFromKnives(totalLanded);
      fillFittedText(ctx, `超越 ${pct.toFixed(1)}% 玩家`, barX, barY + 32, barW * 0.56, 13.5, {
        weight: 900, color: '#3E2F20', align: 'left',
      });
      fillFittedText(ctx, `历史最高第 ${Math.max(1, bestStage + 1)} 关`, barX + barW, barY + 32, barW * 0.44, 12, {
        weight: 800, color: '#78624C', align: 'right',
      });

      ctx.restore();

      // Instant 1-tap Restart Pill right below card
      if (phaseT >= 0.34) {
        const btnW = Math.min(232, w - 56);
        const btnH = 48;
        const btnY = Math.min(safe.bottom - btnH - 8, cardY + cardH + 18);
        const pScale = 1 + Math.sin(t * 5.2) * 0.015;
        ctx.save();
        ctx.translate(cx, btnY + btnH * 0.5);
        ctx.scale(pScale, pScale);
        ctx.shadowColor = 'rgba(225, 29, 72, 0.30)';
        ctx.shadowBlur = 16;
        ctx.shadowOffsetY = 5;
        roundRectPath(ctx, -btnW * 0.5, -btnH * 0.5, btnW, btnH, 24);
        ctx.fillStyle = '#E11D48';
        ctx.fill();
        ctx.restore();
        fillFittedText(ctx, '🔪 再插一把', cx, btnY + btnH * 0.5 + 0.5, btnW - 24, 16.5, {
          weight: 900, color: '#FFFFFF',
        });
      }
    }

    return { cx, wheelCy, wheelR, readyY };
  }

  startRun();

  return {
    audio,
    update,
    draw,
    triggerTap,
    reset: startRun,
    getState() {
      return {
        phase, stageIdx, fruitId: activeCfg.fruit.id, fruitName: activeCfg.fruit.name,
        isBoss: activeCfg.fruit.boss,
        knivesLeft, totalKnives: activeCfg.totalKnives,
        stuckCount: stuckKnives.length, totalLanded, stagesCleared,
        bestKnives, bestStage, sessionBerries, wheelAngle, wheelVel,
      };
    },
    // Deterministic verification hooks for Playwright mobile testing
    _testStage(idx, preLand = 0) {
      setupStage(idx, false);
      enterT = 1;
      for (let i = 0; i < preLand && knivesLeft > 1; i++) {
        let ang = normAngle(0.35 + i * 0.62);
        while (stuckKnives.some((sk) => angDist(sk.ang, ang) < HIT_ARC * 1.4)) {
          ang = normAngle(ang + 0.31);
        }
        stuckKnives.push({ ang, isObstacle: false });
        knivesLeft--;
        landedInStage++;
        totalLanded++;
      }
    },
    _testBurst() {
      triggerFruitShatter({ cx: 195, wheelCy: 275, wheelR: 88 });
      for (let i = 0; i < 6; i++) update(0.032, { cx: 195, wheelCy: 275, wheelR: 88, readyY: 680 });
    },
    _testFail(knivesScore = 34, cleared = 5, berries = 7) {
      totalLanded = knivesScore;
      stagesCleared = cleared;
      sessionBerries = berries;
      bestKnives = Math.max(bestKnives, 38);
      runStartBest = bestKnives;
      triggerSteelFail(195, 390);
      phaseT = 0.55;
      hitStop = 0;
      flashAlpha = 0;
      shakeMag = 0;
    },
  };
}
