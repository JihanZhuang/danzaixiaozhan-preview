/**
 * Shared 16-Tier Nail Art Charm Renderer & K-Beauty Manicure Hand Studio
 * - Anatomically graceful, connected porcelain-peach manicure hand resting on a
 *   quilted silk hand-pillow with pearl bracelet & slender tapered fingers
 * - True Almond-Oval sculpted UV gel nails with cuticle lunula (月牙白), V-smile
 *   French tip, curved liquid-glass highlight, cat-eye shimmer & gold foil rim
 * - Zero CanvasGradient & zero ctx.clip() -> 100% immune to Douyin C2D-06 ghosting!
 */
import { drawSprite, fillFittedText, roundRectPath } from '../../shared/canvas-ui.js';

export const CHARM_TIERS = [
  { lv: 1,  name: '碎钻星砂',     main: '#E0F2FE', dark: '#38BDF8', rim: '#FFFFFF' },
  { lv: 2,  name: '奶油小珍珠',   main: '#FEF9C3', dark: '#F59E0B', rim: '#FFFFFF' },
  { lv: 3,  name: '樱花果冻花',   main: '#FBCFE8', dark: '#EC4899', rim: '#FFF1F2' },
  { lv: 4,  name: '蜜桃爱心钻',   main: '#FB7185', dark: '#BE123C', rim: '#FFE4E6' },
  { lv: 5,  name: '丝绒蝴蝶结',   main: '#F472B6', dark: '#9D174D', rim: '#FCE7F3' },
  { lv: 6,  name: '极光星月链',   main: '#FDE047', dark: '#B45309', rim: '#FEF9C3' },
  { lv: 7,  name: '冰晶雪花钻',   main: '#67E8F9', dark: '#0284C7', rim: '#ECFEFF' },
  { lv: 8,  name: '梦幻飞翼星',   main: '#C084FC', dark: '#6B21A8', rim: '#F3E8FF' },
  { lv: 9,  name: '玫瑰金皇冠',   main: '#FACC15', dark: '#B45309', rim: '#FEF08A' },
  { lv: 10, name: '蛋小粉甜心雕', main: '#FF7EB6', dark: '#BE185D', rim: '#FFF1F2', eggy: ['pink', 'pose'] },
  { lv: 11, name: '蛋小黄鎏金章', main: '#FFD43B', dark: '#B45309', rim: '#FEF9C3', eggy: ['yellow', 'pose'] },
  { lv: 12, name: '流光水晶蝶',   main: '#38BDF8', dark: '#7E22CE', rim: '#F0F9FF' },
  { lv: 13, name: '星河太阳轮',   main: '#F59E0B', dark: '#991B1B', rim: '#FEF08A' },
  { lv: 14, name: '幻彩天使心',   main: '#F43F5E', dark: '#831843', rim: '#FFF1F2' },
  { lv: 15, name: '紫晶皇家杖',   main: '#A855F7', dark: '#4C1D95', rim: '#F3E8FF' },
  { lv: 16, name: '蛋仔传世神钻', main: '#FDE047', dark: '#E11D48', rim: '#FFFFFF', eggy: ['red', 'cheer'] },
];

export const SALON_CUSTOMERS = [
  {
    eggyId: 'pink',
    name: '蛋小粉·蜜桃冰透猫眼',
    nailBase: '#F472B6',
    nailDeep: '#DB2777',
    nailTip: '#FCE7F3',
    matBg: '#FFF1F5',
    matBorder: '#F9A8D4',
    pillow: '#F472B6',
    pillowDark: '#DB2777',
  },
  {
    eggyId: 'yellow',
    name: '蛋小黄·香槟奶油琉璃',
    nailBase: '#FBBF24',
    nailDeep: '#D97706',
    nailTip: '#FEF9C3',
    matBg: '#FFFBEB',
    matBorder: '#FDE68A',
    pillow: '#F59E0B',
    pillowDark: '#D97706',
  },
  {
    eggyId: 'blue',
    name: '蛋小蓝·极光冰晶蓝',
    nailBase: '#38BDF8',
    nailDeep: '#0284C7',
    nailTip: '#E0F2FE',
    matBg: '#F0F9FF',
    matBorder: '#BAE6FD',
    pillow: '#38BDF8',
    pillowDark: '#0284C7',
  },
  {
    eggyId: 'green',
    name: '蛋小绿·薄荷酪梨果冻',
    nailBase: '#34D399',
    nailDeep: '#059669',
    nailTip: '#D1FAE5',
    matBg: '#ECFDF5',
    matBorder: '#A7F3D0',
    pillow: '#34D399',
    pillowDark: '#059669',
  },
  {
    eggyId: 'red',
    name: '蛋小红·复古车厘子红',
    nailBase: '#FB7185',
    nailDeep: '#E11D48',
    nailTip: '#FFE4E6',
    matBg: '#FFF1F2',
    matBorder: '#FECDD3',
    pillow: '#FB7185',
    pillowDark: '#E11D48',
  },
  {
    eggyId: 'black',
    name: '蛋小黑·碎钻星夜黑金',
    nailBase: '#475569',
    nailDeep: '#1E293B',
    nailTip: '#FDE047',
    matBg: '#FAF5FF',
    matBorder: '#E9D5FF',
    pillow: '#8B5CF6',
    pillowDark: '#6D28D9',
  },
];

// Porcelain-Peach K-Beauty Model Skin Palette
const SKIN_SHADOW = '#EDA99A';
const SKIN_CONTOUR = '#F5C0B2';
const SKIN_BASE = '#FFE3DA';
const SKIN_HIGHLIGHT = '#FFF3EE';
const SKIN_BLUSH = 'rgba(244, 114, 182, 0.16)';

function drawStarPoly(ctx, cx, cy, spikes, outerR, innerR, rot = -Math.PI * 0.5) {
  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = rot + (i * Math.PI) / spikes;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawHeartPath(ctx, cx, cy, r) {
  ctx.beginPath();
  ctx.moveTo(cx, cy + r * 0.88);
  ctx.bezierCurveTo(cx - r * 1.28, cy + r * 0.12, cx - r * 1.05, cy - r * 0.92, cx, cy - r * 0.35);
  ctx.bezierCurveTo(cx + r * 1.05, cy - r * 0.92, cx + r * 1.28, cy + r * 0.12, cx, cy + r * 0.88);
  ctx.closePath();
}

function drawSparkleCross(ctx, x, y, r, color = '#FFFFFF') {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - r, y);
  ctx.lineTo(x + r, y);
  ctx.moveTo(x, y - r);
  ctx.lineTo(x, y + r);
  ctx.stroke();
  ctx.restore();
}

/**
 * True Salon Almond-Ballet Nail Silhouette centered at (0, 0):
 * - Tapered chic almond tip at y = -h/2
 * - Widest belly slightly below center
 * - Soft rounded U-cuticle base at y = +h/2
 */
export function almondNailPath(ctx, w, h) {
  const hw = w * 0.5;
  const hh = h * 0.5;
  ctx.beginPath();
  ctx.moveTo(0, -hh);
  // Right almond taper -> belly -> rounded cuticle corner
  ctx.bezierCurveTo(hw * 0.62, -hh * 0.96, hw * 1.03, -hh * 0.24, hw * 0.97, hh * 0.34);
  ctx.bezierCurveTo(hw * 0.92, hh * 0.84, hw * 0.56, hh, 0, hh);
  // Left cuticle corner -> belly -> almond tip
  ctx.bezierCurveTo(-hw * 0.56, hh, -hw * 0.92, hh * 0.84, -hw * 0.97, hh * 0.34);
  ctx.bezierCurveTo(-hw * 1.03, -hh * 0.24, -hw * 0.62, -hh * 0.96, 0, -hh);
  ctx.closePath();
}

/**
 * Draws a sleek, glossy sculpted Almond-Ballet acrylic nail in local coordinates
 * (caller may translate/rotate or call drawAlmondSculptedNail directly).
 */
export function drawAlmondSculptedNail(ctx, cx, cy, w, h, angle, theme, highestLv, t) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle || 0);

  const hw = w * 0.5;
  const hh = h * 0.5;

  // 1. Soft rose cuticle pocket fold where nail meets skin
  ctx.fillStyle = 'rgba(225, 122, 132, 0.32)';
  ctx.beginPath();
  ctx.ellipse(0, hh - 2, hw * 0.88, 9, 0, 0, Math.PI);
  ctx.fill();

  // 2. Soft drop shadow onto fingertip
  ctx.save();
  ctx.translate(0, 2.5);
  ctx.fillStyle = 'rgba(136, 19, 55, 0.20)';
  almondNailPath(ctx, w + 1.5, h + 1);
  ctx.fill();
  ctx.restore();

  // 3. Deep 3D gel polish outer rim
  ctx.fillStyle = theme.nailDeep;
  almondNailPath(ctx, w, h);
  ctx.fill();

  // 4. Main luminous jelly gel coat
  ctx.fillStyle = theme.nailBase;
  almondNailPath(ctx, w - 2.6, h - 2.8);
  ctx.fill();

  // 5. V-Smile French Tip following the tapered almond point (zero ctx.clip!)
  ctx.fillStyle = theme.nailTip;
  ctx.beginPath();
  ctx.moveTo(0, -hh + 1.6);
  ctx.bezierCurveTo(hw * 0.55, -hh * 0.93, hw * 0.88, -hh * 0.42, hw * 0.86, -hh * 0.26);
  ctx.quadraticCurveTo(0, -hh * 0.56, -hw * 0.86, -hh * 0.26);
  ctx.bezierCurveTo(-hw * 0.88, -hh * 0.42, -hw * 0.55, -hh * 0.93, 0, -hh + 1.6);
  ctx.closePath();
  ctx.fill();

  // Thin gold/silver French smile divider line
  ctx.strokeStyle = highestLv >= 7 ? '#FDE047' : 'rgba(255, 255, 255, 0.72)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(-hw * 0.83, -hh * 0.27);
  ctx.quadraticCurveTo(0, -hh * 0.55, hw * 0.83, -hh * 0.27);
  ctx.stroke();

  // 6. Delicate Ivory Half-Moon Lunula (月牙白) at cuticle base
  ctx.fillStyle = 'rgba(255, 250, 252, 0.34)';
  ctx.beginPath();
  ctx.moveTo(-hw * 0.52, hh - 4);
  ctx.quadraticCurveTo(0, hh - 15, hw * 0.52, hh - 4);
  ctx.quadraticCurveTo(0, hh - 1.5, -hw * 0.52, hh - 4);
  ctx.closePath();
  ctx.fill();

  // 7. Magnetic Cat-Eye Aurora Silk Band (Lv.4+)
  if (highestLv >= 4) {
    const sweep = Math.sin(t * 2.5 + cx * 0.03) * (h * 0.08);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.26)';
    ctx.beginPath();
    ctx.moveTo(-hw * 0.76, sweep + 8);
    ctx.lineTo(hw * 0.76, sweep - 12);
    ctx.lineTo(hw * 0.74, sweep - 2);
    ctx.lineTo(-hw * 0.74, sweep + 18);
    ctx.closePath();
    ctx.fill();
  }

  // 8. Curved Liquid-Glass Specular Highlight Ribbon along left almond edge
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.62)';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-hw * 0.38, -hh * 0.66);
  ctx.quadraticCurveTo(-hw * 0.78, -hh * 0.10, -hw * 0.66, hh * 0.42);
  ctx.stroke();

  // Tiny specular dot near lower-left
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.beginPath();
  ctx.arc(-hw * 0.58, hh * 0.58, 1.8, 0, Math.PI * 2);
  ctx.fill();

  // 9. Luxury 24K Gold Foil Outline on Lv.7+ nails
  ctx.strokeStyle = highestLv >= 7 ? '#FACC15' : 'rgba(255, 255, 255, 0.75)';
  ctx.lineWidth = highestLv >= 7 ? 2.2 : 1.3;
  almondNailPath(ctx, w, h);
  ctx.stroke();

  // 10. Cuticle Micro-Pearl Tiara on Lv.10+ nails!
  if (highestLv >= 10) {
    for (let i = -2; i <= 2; i++) {
      const a = Math.PI * 0.5 + i * 0.24;
      const px = Math.cos(a) * (hw * 0.64);
      const py = hh - 10 + Math.sin(a) * 8;
      ctx.fillStyle = i === 0 ? '#FDE047' : '#FFFDF9';
      ctx.beginPath();
      ctx.arc(px, py, i === 0 ? 2.8 : 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

/**
 * Draws a slender, gently tapered beauty-model finger from its knuckle base
 * up to its rounded fingertip (positioned beneath the elongated almond nail).
 */
function drawSlenderFingerBody(ctx, tipX, tipY, baseX, baseY, tipW, baseW, drawShadowOnly = false) {
  const dx = tipX - baseX;
  const dy = tipY - baseY;
  const len = Math.max(1, Math.hypot(dx, dy));
  const nx = -dy / len;
  const ny = dx / len;

  const bLx = baseX + nx * (baseW * 0.5);
  const bLy = baseY + ny * (baseW * 0.5);
  const bRx = baseX - nx * (baseW * 0.5);
  const bRy = baseY - ny * (baseW * 0.5);

  const tLx = tipX + nx * (tipW * 0.5);
  const tLy = tipY + ny * (tipW * 0.5);
  const tRx = tipX - nx * (tipW * 0.5);
  const tRy = tipY - ny * (tipW * 0.5);

  const mLx = (bLx + tLx) * 0.5 - nx * 0.9;
  const mLy = (bLy + tLy) * 0.5 - ny * 0.9;
  const mRx = (bRx + tRx) * 0.5 + nx * 0.9;
  const mRy = (bRy + tRy) * 0.5 + ny * 0.9;

  // Fingertip dome apex slightly above tip center
  const ux = dx / len;
  const uy = dy / len;
  const domeX = tipX + ux * (tipW * 0.46);
  const domeY = tipY + uy * (tipW * 0.46);

  if (drawShadowOnly) {
    ctx.beginPath();
    ctx.moveTo(bLx + 3, bLy + 5);
    ctx.quadraticCurveTo(mLx + 3, mLy + 5, tLx + 3, tLy + 5);
    ctx.quadraticCurveTo(domeX + 3, domeY + 5, tRx + 3, tRy + 5);
    ctx.quadraticCurveTo(mRx + 3, mRy + 5, bRx + 3, bRy + 5);
    ctx.closePath();
    ctx.fill();
    return;
  }

  // Outer warm porcelain-peach skin contour
  ctx.fillStyle = SKIN_BASE;
  ctx.strokeStyle = SKIN_SHADOW;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(bLx, bLy);
  ctx.quadraticCurveTo(mLx, mLy, tLx, tLy);
  ctx.quadraticCurveTo(domeX, domeY, tRx, tRy);
  ctx.quadraticCurveTo(mRx, mRy, bRx, bRy);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Silky central bridge highlight along the slender finger shaft
  ctx.strokeStyle = SKIN_HIGHLIGHT;
  ctx.lineWidth = tipW * 0.34;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(baseX + ux * 8, baseY + uy * 8);
  ctx.lineTo(tipX - ux * 5, tipY - uy * 5);
  ctx.stroke();

  // Rosy beauty fingertip blush
  ctx.fillStyle = SKIN_BLUSH;
  ctx.beginPath();
  ctx.arc(tipX, tipY, tipW * 0.40, 0, Math.PI * 2);
  ctx.fill();

  // Delicate double PIP knuckle crease lines (K-beauty hand model illustration detail)
  const kX = baseX + dx * 0.44;
  const kY = baseY + dy * 0.44;
  ctx.strokeStyle = 'rgba(226, 149, 135, 0.50)';
  ctx.lineWidth = 1.05;
  ctx.beginPath();
  ctx.moveTo(kX - nx * (tipW * 0.21), kY - ny * (tipW * 0.21) - 1.4);
  ctx.quadraticCurveTo(kX, kY - 2.8, kX + nx * (tipW * 0.21), kY + ny * (tipW * 0.21) - 1.4);
  ctx.moveTo(kX - nx * (tipW * 0.15), kY - ny * (tipW * 0.15) + 2.0);
  ctx.quadraticCurveTo(kX, kY + 0.9, kX + nx * (tipW * 0.15), kY + ny * (tipW * 0.15) + 2.0);
  ctx.stroke();
}

/**
 * Full 5-Finger K-Beauty Manicure Vanity Stage (Detail Scene):
 * - Luminous pastel marble & scalloped lace vanity mat + mini nail polish bottle decor
 * - Quilted velvet hand-rest pillow with diamond stitching & pearl studs
 * - Graceful, slender, long-fingered porcelain hand + diamond ring + pearl bow bracelet
 * - 5 sleek Almond-Oval sculpted gel nails in natural anatomical arch
 */
export function drawManicureHandStage(ctx, stageRect, nailRects, theme, highestLvs, t) {
  const { x, y, w, h } = stageRect;
  const cx = x + w * 0.5;
  const botY = y + h;

  ctx.save();

  // 1. Luminous Rose-Marble Vanity Table Mat with Double Gold/Lace Trim
  ctx.fillStyle = 'rgba(190, 24, 93, 0.13)';
  roundRectPath(ctx, x + 2, y + 5, w, h, 26);
  ctx.fill();

  ctx.fillStyle = theme.matBg || '#FFF1F5';
  roundRectPath(ctx, x, y, w, h, 26);
  ctx.fill();

  ctx.strokeStyle = theme.matBorder || '#F9A8D4';
  ctx.lineWidth = 2.4;
  roundRectPath(ctx, x, y, w, h, 26);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(244, 114, 182, 0.25)';
  ctx.lineWidth = 1.2;
  ctx.setLineDash([6, 4]);
  roundRectPath(ctx, x + 7, y + 7, w - 14, h - 14, 20);
  ctx.stroke();
  ctx.setLineDash([]);

  // Top-left mini Chanel-style nail polish bottle
  const bx = x + 26;
  const by = y + 28;
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(-0.14);
  ctx.fillStyle = 'rgba(244, 114, 182, 0.18)';
  ctx.beginPath();
  ctx.ellipse(1, 14, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = theme.nailBase;
  roundRectPath(ctx, -10, -2, 20, 17, 5);
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#FACC15';
  roundRectPath(ctx, -4.5, -13, 9, 12, 2.5);
  ctx.fill();
  ctx.restore();

  // Top-right golden heart gem dish
  const dx0 = x + w - 28;
  const dy0 = y + 27;
  ctx.fillStyle = '#FEF3C7';
  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 1.5;
  drawHeartPath(ctx, dx0, dy0, 12);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#EC4899';
  ctx.beginPath();
  ctx.arc(dx0 - 3, dy0 - 1, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#38BDF8';
  ctx.beginPath();
  ctx.arc(dx0 + 3.5, dy0 + 1, 2.3, 0, Math.PI * 2);
  ctx.fill();

  // 2. Plush Quilted Velvet Manicure Hand-Pillow across lower stage
  const pillowW = Math.min(w - 34, 298);
  const pillowH = 62;
  const pillowX = cx - pillowW * 0.5;
  const pillowY = botY - pillowH - 10;

  ctx.fillStyle = 'rgba(131, 24, 67, 0.16)';
  roundRectPath(ctx, pillowX + 2, pillowY + 5, pillowW, pillowH, 31);
  ctx.fill();

  ctx.fillStyle = theme.pillow || '#F472B6';
  roundRectPath(ctx, pillowX, pillowY, pillowW, pillowH, 31);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let i = 1; i <= 5; i++) {
    const qx = pillowX + (pillowW / 6) * i;
    ctx.moveTo(qx - 15, pillowY + 8);
    ctx.lineTo(qx + 15, pillowY + pillowH - 8);
    ctx.moveTo(qx + 15, pillowY + 8);
    ctx.lineTo(qx - 15, pillowY + pillowH - 8);
  }
  ctx.stroke();

  for (let i = 1; i <= 5; i++) {
    const qx = pillowX + (pillowW / 6) * i;
    ctx.fillStyle = '#FFFDF9';
    ctx.beginPath();
    ctx.arc(qx, pillowY + pillowH * 0.5, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = '#FDE68A';
  ctx.lineWidth = 2;
  roundRectPath(ctx, pillowX, pillowY, pillowW, pillowH, 31);
  ctx.stroke();

  // 3. Slender, Graceful, Long-Fingered Feminine Hand Model (`纤长柔美手模`)!
  const palmTopY = Math.min(botY - 62, nailRects[2].cy + nailRects[2].h * 0.5 + 72);
  const wristBotY = botY - 2;
  const fingerAngles = [-0.105, -0.046, 0, 0.046, 0.110];
  const fingerWidths = [
    { tip: 22.5, base: 26.5 }, // Petite Pinky
    { tip: 25.5, base: 30.0 }, // Slender Ring
    { tip: 27.0, base: 31.8 }, // Slender Middle
    { tip: 25.8, base: 30.4 }, // Slender Index
    { tip: 26.0, base: 30.8 }, // Graceful 5th pose
  ];

  const fingerJoints = [];
  for (let n = 0; n < nailRects.length; n++) {
    const nr = nailRects[n];
    const ang = nr.angle ?? fingerAngles[n] ?? 0;
    const sinA = Math.sin(ang);
    const cosA = Math.cos(ang);
    const tipDistFromNailCenter = nr.h * 0.15;
    const tipX = nr.cx - sinA * tipDistFromNailCenter;
    const tipY = nr.cy + cosA * tipDistFromNailCenter;

    const knuckleArchOffsets = [16, 4, 0, 5, 18];
    const knuckleArchY = palmTopY + knuckleArchOffsets[n];
    const baseX = cx + (nr.cx - cx) * 0.72;
    const baseY = Math.max(tipY + 46, knuckleArchY);
    fingerJoints.push({
      tipX,
      tipY,
      baseX,
      baseY,
      tipW: fingerWidths[n].tip,
      baseW: fingerWidths[n].base,
      ang,
    });
  }

  const leftK = fingerJoints[0];
  const rightK = fingerJoints[fingerJoints.length - 1];
  const handLeftX = leftK.baseX - leftK.baseW * 0.46;
  const handRightX = rightK.baseX + rightK.baseW * 0.46;
  const wristHalfW = Math.min(48, (handRightX - handLeftX) * 0.28);

  // 3a. Unified Hand + Slender Fingers soft shadow onto cushion & mat
  ctx.fillStyle = 'rgba(136, 19, 55, 0.14)';
  for (let n = 0; n < fingerJoints.length; n++) {
    const fj = fingerJoints[n];
    drawSlenderFingerBody(ctx, fj.tipX, fj.tipY, fj.baseX, fj.baseY, fj.tipW, fj.baseW, true);
  }
  ctx.beginPath();
  ctx.moveTo(cx - wristHalfW + 3, wristBotY);
  ctx.bezierCurveTo(handLeftX - 2, wristBotY - 20, handLeftX, leftK.baseY + 12, handLeftX + 3, leftK.baseY + 2);
  ctx.lineTo(handRightX + 2, rightK.baseY + 2);
  ctx.bezierCurveTo(handRightX + 5, rightK.baseY + 12, cx + wristHalfW + 14, wristBotY - 20, cx + wristHalfW + 3, wristBotY);
  ctx.closePath();
  ctx.fill();

  // 3b. Sculpted Feminine Dorsal Hand tapering gracefully into a delicate wrist!
  ctx.fillStyle = SKIN_BASE;
  ctx.strokeStyle = SKIN_SHADOW;
  ctx.lineWidth = 1.35;
  ctx.beginPath();
  ctx.moveTo(cx - wristHalfW, wristBotY);
  ctx.bezierCurveTo(
    cx - wristHalfW - 8,
    wristBotY - (wristBotY - leftK.baseY) * 0.36,
    handLeftX - 3,
    leftK.baseY + 14,
    leftK.baseX - leftK.baseW * 0.46,
    leftK.baseY - 1,
  );
  ctx.quadraticCurveTo(cx, palmTopY - 8, rightK.baseX + rightK.baseW * 0.46, rightK.baseY - 1);
  ctx.bezierCurveTo(
    handRightX + 3,
    rightK.baseY + 14,
    cx + wristHalfW + 8,
    wristBotY - (wristBotY - rightK.baseY) * 0.36,
    cx + wristHalfW,
    wristBotY,
  );
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 3c. Draw all 5 long, slender, tapered fingers
  for (let n = 0; n < fingerJoints.length; n++) {
    const fj = fingerJoints[n];
    drawSlenderFingerBody(ctx, fj.tipX, fj.tipY, fj.baseX, fj.baseY, fj.tipW, fj.baseW, false);
  }

  // Seamless porcelain blend across knuckle arch
  ctx.fillStyle = SKIN_BASE;
  ctx.beginPath();
  ctx.ellipse(cx, palmTopY + 13, (handRightX - handLeftX) * 0.43, 14, 0, 0, Math.PI * 2);
  ctx.fill();

  // Delicate 24K Gold & Diamond Solitaire Ring on the Ring Finger (`n === 1`)!
  const rf = fingerJoints[1];
  if (rf) {
    const rFrac = 0.28;
    const rx = rf.baseX + (rf.tipX - rf.baseX) * rFrac;
    const ry = rf.baseY + (rf.tipY - rf.baseY) * rFrac;
    const rLen = Math.max(1, Math.hypot(rf.tipX - rf.baseX, rf.tipY - rf.baseY));
    const rnx = -(rf.tipY - rf.baseY) / rLen;
    const rny = (rf.tipX - rf.baseX) / rLen;
    const halfBand = rf.baseW * 0.46;
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 3.0;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(rx - rnx * halfBand, ry - rny * halfBand);
    ctx.quadraticCurveTo(rx, ry + 2.2, rx + rnx * halfBand, ry + rny * halfBand);
    ctx.stroke();
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    // Sparkling solitaire diamond on ring
    ctx.fillStyle = '#E0F2FE';
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 1;
    drawStarPoly(ctx, rx, ry + 0.5, 4, 5.2, 2.5, t * 1.4);
    ctx.fill();
    ctx.stroke();
  }

  // Silky dorsal back-of-hand sheen + delicate web dimples between fingers
  ctx.fillStyle = SKIN_HIGHLIGHT;
  ctx.beginPath();
  ctx.ellipse(cx, (palmTopY + wristBotY) * 0.54, wristHalfW * 0.68, Math.max(9, (wristBotY - palmTopY) * 0.22), 0, 0, Math.PI * 2);
  ctx.fill();

  for (let n = 0; n < fingerJoints.length - 1; n++) {
    const a = fingerJoints[n];
    const b = fingerJoints[n + 1];
    const wx = (a.baseX + b.baseX) * 0.5;
    const wy = Math.max(a.baseY, b.baseY) - 4;
    ctx.strokeStyle = SKIN_CONTOUR;
    ctx.lineWidth = 1.25;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(wx, wy, 3.6, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }

  // 3d. Petite Pearl & Gold Bow Wristlet Bracelet at the slender wrist!
  const braceY = wristBotY - 11;
  if (braceY > palmTopY + 14) {
    const pearlCount = 7;
    for (let i = 0; i < pearlCount; i++) {
      const frac = i / (pearlCount - 1) - 0.5;
      const px = cx + frac * (wristHalfW * 1.74);
      const py = braceY - Math.cos(frac * Math.PI) * 3.5;
      ctx.fillStyle = 'rgba(180, 83, 9, 0.24)';
      ctx.beginPath();
      ctx.arc(px, py + 1.5, 4.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = i % 2 === 0 ? '#FFFDF9' : '#FCE7F3';
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(px, py, 3.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = '#FACC15';
    ctx.strokeStyle = '#FEF9C3';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(cx - 6.5, braceY - 3.5, 6.0, 3.8, -0.2, 0, Math.PI * 2);
    ctx.ellipse(cx + 6.5, braceY - 3.5, 6.0, 3.8, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#EC4899';
    ctx.beginPath();
    ctx.arc(cx, braceY - 3.5, 3.0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4. Draw the 5 Sleek Almond-Oval Sculpted Gel Nails atop the fingertips!
  for (let n = 0; n < nailRects.length; n++) {
    const nr = nailRects[n];
    const ang = nr.angle ?? fingerAngles[n] ?? 0;
    const maxLv = highestLvs[n] || 0;
    drawAlmondSculptedNail(ctx, nr.cx, nr.cy, nr.w, nr.h, ang, theme, maxLv, t);
  }

  drawSparkleCross(ctx, x + 24, y + h * 0.44, 4.5 + Math.sin(t * 5) * 1.5, '#F472B6');
  drawSparkleCross(ctx, x + w - 24, y + h * 0.40, 5 + Math.cos(t * 4.4) * 1.5, '#F59E0B');

  ctx.restore();
}

/**
 * Close-Up 3-Finger Slender K-Beauty Manicure Hand for Feed First Screen!
 */
export function drawFeedCloseUpHand(ctx, cx, matY, matW, matH, nailSpecs, theme, nailLvs, t) {
  const x = cx - matW * 0.5;
  const botY = matY + matH;

  ctx.save();
  ctx.fillStyle = 'rgba(190, 24, 93, 0.13)';
  roundRectPath(ctx, x + 2, matY + 4, matW, matH, 24);
  ctx.fill();

  ctx.fillStyle = theme.matBg || '#FFF1F5';
  roundRectPath(ctx, x, matY, matW, matH, 24);
  ctx.fill();
  ctx.strokeStyle = theme.matBorder || '#F9A8D4';
  ctx.lineWidth = 2.2;
  roundRectPath(ctx, x, matY, matW, matH, 24);
  ctx.stroke();

  // Quilted Rose Hand-Pillow at bottom of close-up card
  const pw = matW - 26;
  const ph = 44;
  const px = cx - pw * 0.5;
  const py = botY - ph - 8;
  ctx.fillStyle = theme.pillow || '#F472B6';
  roundRectPath(ctx, px, py, pw, ph, 22);
  ctx.fill();
  ctx.strokeStyle = '#FDE68A';
  ctx.lineWidth = 1.8;
  roundRectPath(ctx, px, py, pw, ph, 22);
  ctx.stroke();

  // Connected feminine dorsal hand arch + 3 slender long-fingered shafts!
  const angles = [-0.06, 0, 0.06];
  const knuckleY = botY - 16;
  const fJoints = [];
  for (let i = 0; i < 3; i++) {
    const ns = nailSpecs[i];
    const ang = angles[i];
    const tipX = ns.cx - Math.sin(ang) * (ns.h * 0.15);
    const tipY = ns.cy + Math.cos(ang) * (ns.h * 0.15);
    const baseX = cx + (ns.cx - cx) * 0.76;
    const baseY = knuckleY + (i === 1 ? 0 : 4);
    fJoints.push({ tipX, tipY, baseX, baseY, ang });
  }

  ctx.fillStyle = SKIN_BASE;
  ctx.strokeStyle = SKIN_SHADOW;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(fJoints[0].baseX - 18, botY - 2);
  ctx.quadraticCurveTo(fJoints[0].baseX - 16, knuckleY - 2, cx, knuckleY - 8);
  ctx.quadraticCurveTo(fJoints[2].baseX + 16, knuckleY - 2, fJoints[2].baseX + 18, botY - 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  for (let i = 0; i < 3; i++) {
    const fj = fJoints[i];
    drawSlenderFingerBody(ctx, fj.tipX, fj.tipY, fj.baseX, fj.baseY, 27.5, 32, false);
  }

  ctx.fillStyle = SKIN_BASE;
  ctx.beginPath();
  ctx.ellipse(cx, knuckleY + 6, 74, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Delicate diamond ring on index/ring close-up finger
  const rf = fJoints[0];
  const rx = rf.baseX + (rf.tipX - rf.baseX) * 0.34;
  const ry = rf.baseY + (rf.tipY - rf.baseY) * 0.34;
  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(rx - 14, ry + 1);
  ctx.quadraticCurveTo(rx, ry + 3, rx + 14, ry - 1);
  ctx.stroke();
  ctx.fillStyle = '#E0F2FE';
  drawStarPoly(ctx, rx, ry + 1, 4, 4.6, 2.2, t * 1.5);
  ctx.fill();

  for (let i = 0; i < 3; i++) {
    const ns = nailSpecs[i];
    drawAlmondSculptedNail(ctx, ns.cx, ns.cy, ns.w, ns.h, angles[i], theme, nailLvs[i], t);
  }

  drawSparkleCross(ctx, x + 22, matY + 26, 5, '#EC4899');
  drawSparkleCross(ctx, x + matW - 22, matY + 28, 5, '#F59E0B');
  ctx.restore();
}

export function drawNailCharm(ctx, cx, cy, radius, level, t, assets, showBadge = true) {
  if (!level) return;

  // Wildcard Prism Gem (`level === -1`)
  if (level === -1) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.sin(t * 5) * 0.12);
    ctx.fillStyle = 'rgba(253, 224, 71, 0.32)';
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.18, 0, Math.PI * 2);
    ctx.fill();
    const cols = ['#F43F5E', '#FACC15', '#34D399', '#38BDF8', '#A855F7'];
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = cols[i];
      drawStarPoly(ctx, 0, 0, 5, radius * (0.98 - i * 0.12), radius * (0.48 - i * 0.05), t * 1.8 + i * 0.2);
      ctx.fill();
    }
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.8;
    drawStarPoly(ctx, 0, 0, 5, radius * 0.96, radius * 0.48, t * 1.8);
    ctx.stroke();
    fillFittedText(ctx, '万能+1', 0, radius + 8, 46, 9.2, {
      weight: 900,
      color: '#FEF08A',
      strokeColor: '#1E1B4B',
      strokeWidth: 3,
    });
    ctx.restore();
    return;
  }

  const tier = CHARM_TIERS[Math.max(0, Math.min(CHARM_TIERS.length - 1, level - 1))];
  const r = radius;

  ctx.save();
  ctx.translate(cx, cy);

  // Drop shadow & high-tier aura halo
  if (level >= 8) {
    ctx.fillStyle = level >= 13 ? 'rgba(253, 224, 71, 0.34)' : 'rgba(244, 114, 182, 0.28)';
    ctx.beginPath();
    ctx.arc(0, 0, r * (1.14 + Math.sin(t * 6 + level) * 0.06), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(80, 18, 48, 0.32)';
  ctx.beginPath();
  ctx.arc(1, 2.2, r * 0.82, 0, Math.PI * 2);
  ctx.fill();

  switch (level) {
    case 1: { // 碎钻星砂 (Diamond Stud)
      ctx.fillStyle = tier.dark;
      drawStarPoly(ctx, 0, 0, 4, r * 0.78, r * 0.38, 0);
      ctx.fill();
      ctx.fillStyle = tier.main;
      drawStarPoly(ctx, 0, 0, 4, r * 0.56, r * 0.26, 0);
      ctx.fill();
      break;
    }
    case 2: { // 奶油小珍珠 (Gold-Prong Pearl)
      ctx.fillStyle = '#FACC15';
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * r * 0.68, Math.sin(a) * r * 0.68, r * 0.20, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#FEF3C7';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.66, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(-r * 0.20, -r * 0.22, r * 0.24, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 3: { // 樱花果冻花 (5-Petal Sakura)
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI * 0.5 + (i * Math.PI * 2) / 5;
        ctx.fillStyle = tier.main;
        ctx.strokeStyle = tier.dark;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * r * 0.44, Math.sin(a) * r * 0.44, r * 0.38, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.26, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 4: { // 蜜桃爱心钻 (Faceted Heart Gem)
      ctx.fillStyle = '#FDE047';
      drawHeartPath(ctx, 0, 0, r * 0.92);
      ctx.fill();
      ctx.fillStyle = tier.dark;
      drawHeartPath(ctx, 0, 0, r * 0.80);
      ctx.fill();
      ctx.fillStyle = tier.main;
      drawHeartPath(ctx, 0, -1, r * 0.62);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(-r * 0.24, -r * 0.22, r * 0.16, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 5: { // 丝绒蝴蝶结 (Coquette Ribbon Bow)
      ctx.fillStyle = tier.dark;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-r * 0.92, -r * 0.58);
      ctx.lineTo(-r * 0.86, r * 0.42);
      ctx.closePath();
      ctx.moveTo(0, 0);
      ctx.lineTo(r * 0.92, -r * 0.58);
      ctx.lineTo(r * 0.86, r * 0.42);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = tier.main;
      ctx.beginPath();
      ctx.ellipse(-r * 0.48, -r * 0.08, r * 0.42, r * 0.32, -0.2, 0, Math.PI * 2);
      ctx.ellipse(r * 0.48, -r * 0.08, r * 0.42, r * 0.32, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = tier.main;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-2, 2);
      ctx.lineTo(-r * 0.45, r * 0.82);
      ctx.moveTo(2, 2);
      ctx.lineTo(r * 0.45, r * 0.82);
      ctx.stroke();
      ctx.fillStyle = '#FEF9C3';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.26, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 6: { // 极光星月链 (Golden Crescent & Star)
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.82, 0.3, Math.PI * 1.85);
      ctx.arc(r * 0.26, -r * 0.12, r * 0.62, Math.PI * 1.85, 0.3, true);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#FEF9C3';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = '#38BDF8';
      drawStarPoly(ctx, r * 0.28, r * 0.05, 5, r * 0.42, r * 0.19);
      ctx.fill();
      break;
    }
    case 7: { // 冰晶雪花钻 (6-Point Diamond Snowflake)
      ctx.strokeStyle = '#E0F2FE';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * r * 0.90, Math.sin(a) * r * 0.90);
      }
      ctx.stroke();
      ctx.fillStyle = '#0284C7';
      drawStarPoly(ctx, 0, 0, 6, r * 0.66, r * 0.34);
      ctx.fill();
      ctx.fillStyle = '#CFFAFE';
      drawStarPoly(ctx, 0, 0, 6, r * 0.38, r * 0.18);
      ctx.fill();
      break;
    }
    case 8: { // 梦幻飞翼星 (Angel-Winged Gem Star)
      ctx.fillStyle = '#FFF1F2';
      ctx.beginPath();
      ctx.ellipse(-r * 0.62, -r * 0.10, r * 0.46, r * 0.24, -0.45, 0, Math.PI * 2);
      ctx.ellipse(r * 0.62, -r * 0.10, r * 0.46, r * 0.24, 0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = tier.dark;
      drawStarPoly(ctx, 0, 0, 5, r * 0.78, r * 0.38);
      ctx.fill();
      ctx.fillStyle = '#FDE047';
      drawStarPoly(ctx, 0, 0, 5, r * 0.56, r * 0.26);
      ctx.fill();
      break;
    }
    case 9: { // 玫瑰金皇冠 (Princess Tiara Crown)
      ctx.fillStyle = '#F59E0B';
      ctx.strokeStyle = '#FEF9C3';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-r * 0.78, r * 0.52);
      ctx.lineTo(-r * 0.86, -r * 0.34);
      ctx.lineTo(-r * 0.36, r * 0.08);
      ctx.lineTo(0, -r * 0.76);
      ctx.lineTo(r * 0.36, r * 0.08);
      ctx.lineTo(r * 0.86, -r * 0.34);
      ctx.lineTo(r * 0.78, r * 0.52);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      for (const gx of [-r * 0.44, 0, r * 0.44]) {
        ctx.fillStyle = gx === 0 ? '#E11D48' : '#38BDF8';
        ctx.beginPath();
        ctx.arc(gx, r * 0.22, r * 0.16, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 10:
    case 11:
    case 16: { // 3D Sculpted Official Eggy Cameo Medallions & Lv.16 Mythic Rainbow Eggy Crown!
      const isMythic = level === 16;
      if (isMythic) {
        ctx.fillStyle = '#FDE047';
        drawStarPoly(ctx, 0, 0, 8, r * 1.08, r * 0.76, t * 1.4);
        ctx.fill();
      }
      ctx.fillStyle = level === 10 ? '#FBCFE8' : '#FDE047';
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI * 2) / 10;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.78, r * 0.22, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = tier.dark;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.76, 0, Math.PI * 2);
      ctx.fill();
      if (assets && tier.eggy) {
        drawSprite(ctx, assets.getEggy(tier.eggy[0], tier.eggy[1]), 0, 1, r * 1.38, r * 1.38);
      }
      if (isMythic) {
        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.moveTo(-r * 0.36, -r * 0.62);
        ctx.lineTo(-r * 0.42, -r * 1.02);
        ctx.lineTo(0, -r * 0.80);
        ctx.lineTo(r * 0.42, -r * 1.02);
        ctx.lineTo(r * 0.36, -r * 0.62);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
    case 12: { // 流光水晶蝶 (Fluttering Crystal Butterfly)
      const flap = 0.78 + Math.sin(t * 9) * 0.18;
      ctx.save();
      ctx.scale(flap, 1);
      for (const s of [-1, 1]) {
        ctx.fillStyle = '#38BDF8';
        ctx.beginPath();
        ctx.ellipse(s * r * 0.48, -r * 0.22, r * 0.48, r * 0.34, s * 0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#C084FC';
        ctx.beginPath();
        ctx.ellipse(s * r * 0.38, r * 0.32, r * 0.34, r * 0.26, -s * 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      ctx.fillStyle = '#FEF08A';
      roundRectPath(ctx, -2.5, -r * 0.55, 5, r * 1.1, 2.5);
      ctx.fill();
      break;
    }
    case 13: { // 星河太阳轮 (Celestial Sunburst Sapphire)
      ctx.fillStyle = '#FACC15';
      drawStarPoly(ctx, 0, 0, 8, r * 0.96, r * 0.52, t * 0.9);
      ctx.fill();
      ctx.fillStyle = '#1D4ED8';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.50, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#93C5FD';
      ctx.beginPath();
      ctx.arc(-r * 0.14, -r * 0.14, r * 0.18, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 14: { // 幻彩天使心 (Seraphim Winged Crown Heart)
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.ellipse(-r * 0.68, -r * 0.05, r * 0.48, r * 0.25, -0.35, 0, Math.PI * 2);
      ctx.ellipse(r * 0.68, -r * 0.05, r * 0.48, r * 0.25, 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#E11D48';
      drawHeartPath(ctx, 0, 2, r * 0.72);
      ctx.fill();
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 2;
      ctx.stroke();
      break;
    }
    default: { // Lv.15 紫晶皇家杖 (Imperial Amethyst Scepter)
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.5);
      ctx.lineTo(0, r * 0.88);
      ctx.stroke();
      ctx.fillStyle = '#7E22CE';
      drawStarPoly(ctx, 0, -r * 0.18, 6, r * 0.72, r * 0.44);
      ctx.fill();
      ctx.fillStyle = '#E9D5FF';
      ctx.beginPath();
      ctx.arc(0, -r * 0.18, r * 0.26, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }

  // Sleek rose-gold level pill tag at bottom-right of charm
  if (showBadge) {
    ctx.fillStyle = level >= 10 ? '#9D174D' : 'rgba(30, 14, 46, 0.88)';
    roundRectPath(ctx, r * 0.10, r * 0.28, r * 0.88, 12.5, 6.2);
    ctx.fill();
    ctx.strokeStyle = level >= 10 ? '#FDE047' : 'rgba(251, 207, 232, 0.75)';
    ctx.lineWidth = 1;
    ctx.stroke();
    fillFittedText(ctx, `Lv${level}`, r * 0.54, r * 0.28 + 6.5, r * 0.80, 8.2, {
      weight: 900,
      color: level >= 10 ? '#FEF08A' : '#FFFFFF',
    });
  }

  ctx.restore();
}
