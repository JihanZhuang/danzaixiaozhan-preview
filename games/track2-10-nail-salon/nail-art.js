/**
 * Shared 16-Tier Nail Art Charm Renderer & Salon Theme Palette
 * Every tier (Lv.1 .. Lv.16 + Wildcard Rainbow Wand) has a distinct silhouette,
 * multi-faceted 3D vector shading, pearl/foil accents, and animated sparkle!
 * Zero CanvasGradient -> 100% immune to Douyin Native 2D C2D-06 ghosting!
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
  { eggyId: 'pink',   name: '蛋小粉·蜜桃猫眼', nailBase: '#F472B6', nailDeep: '#BE185D', nailTip: '#FBCFE8', cushion: '#4A154B' },
  { eggyId: 'yellow', name: '蛋小黄·奶油琉璃', nailBase: '#FBBF24', nailDeep: '#B45309', nailTip: '#FEF3C7', cushion: '#451A03' },
  { eggyId: 'blue',   name: '蛋小蓝·极光冰晶', nailBase: '#38BDF8', nailDeep: '#0369A1', nailTip: '#E0F2FE', cushion: '#0C4A6E' },
  { eggyId: 'green',  name: '蛋小绿·薄荷果冻', nailBase: '#4ADE80', nailDeep: '#15803D', nailTip: '#DCFCE7', cushion: '#064E3B' },
  { eggyId: 'red',    name: '蛋小红·丝绒绯红', nailBase: '#FB7185', nailDeep: '#9F1239', nailTip: '#FFE4E6', cushion: '#4C0519' },
  { eggyId: 'black',  name: '蛋小黑·星夜鎏金', nailBase: '#334155', nailDeep: '#0F172A', nailTip: '#FDE047', cushion: '#1E1B4B' },
];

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

export function drawSculptedNail(ctx, cx, cy, w, h, theme, highestLv, t) {
  const x = cx - w * 0.5;
  const y = cy - h * 0.5;

  ctx.save();
  // Cute Eggy Finger Base below nail bed
  ctx.fillStyle = '#FFE4E6';
  roundRectPath(ctx, x + 3, y + h * 0.42, w - 6, h * 0.68, (w - 6) * 0.46);
  ctx.fill();
  ctx.strokeStyle = '#FDA4AF';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Drop shadow under glossy nail plate
  ctx.fillStyle = 'rgba(15, 6, 28, 0.35)';
  roundRectPath(ctx, x + 1.5, y + 4, w, h, w * 0.47);
  ctx.fill();

  // Deep sculpted gel nail base
  ctx.fillStyle = theme.nailDeep;
  roundRectPath(ctx, x, y, w, h, w * 0.47);
  ctx.fill();

  // Main glossy jelly polish coat
  ctx.fillStyle = theme.nailBase;
  roundRectPath(ctx, x + 1.5, y + 1.5, w - 3, h - 5, (w - 3) * 0.47);
  ctx.fill();

  // French manicure crescent arch strictly bounded inside top dome (zero ctx.clip!)
  const domeR = Math.max(8, (w - 5) * 0.47);
  ctx.strokeStyle = theme.nailTip;
  ctx.lineWidth = 5.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, y + 2.5 + domeR, Math.max(4, domeR - 2.5), Math.PI * 1.14, Math.PI * 1.86);
  ctx.stroke();

  // Animated diagonal cat-eye shimmer band bounded strictly within nail plate!
  if (highestLv >= 4) {
    const midY = cy + Math.sin(t * 2.4 + cx * 0.03) * Math.min(12, h * 0.12);
    const padX = 4.5;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.beginPath();
    ctx.moveTo(x + padX, midY + 5);
    ctx.lineTo(x + w - padX, midY - 9);
    ctx.lineTo(x + w - padX, midY + 2);
    ctx.lineTo(x + padX, midY + 16);
    ctx.closePath();
    ctx.fill();
  }

  // Specular left glass highlight streak
  ctx.fillStyle = 'rgba(255, 255, 255, 0.48)';
  roundRectPath(ctx, x + 6, y + 12, 4.5, h * 0.48, 2.2);
  ctx.fill();

  // Gold foil rim upgrade on nails with Lv.7+ charms!
  ctx.strokeStyle = highestLv >= 7 ? '#FDE047' : 'rgba(255, 255, 255, 0.65)';
  ctx.lineWidth = highestLv >= 7 ? 2.4 : 1.5;
  roundRectPath(ctx, x, y, w, h, w * 0.47);
  ctx.stroke();

  // Dangling pearl chain under nail when Lv.10+!
  if (highestLv >= 10) {
    ctx.fillStyle = '#FEF9C3';
    for (let i = -2; i <= 2; i++) {
      const px = cx + i * 8;
      const py = y + h + 4 + (2 - Math.abs(i)) * 2.2;
      ctx.beginPath();
      ctx.arc(px, py, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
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
    ctx.fillStyle = level >= 13 ? 'rgba(253, 224, 71, 0.34)' : 'rgba(244, 114, 182, 0.26)';
    ctx.beginPath();
    ctx.arc(0, 0, r * (1.14 + Math.sin(t * 6 + level) * 0.06), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(15, 6, 28, 0.38)';
  ctx.beginPath();
  ctx.arc(1, 2.5, r * 0.84, 0, Math.PI * 2);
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
      ctx.fillStyle = '#FDE68A';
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
      // Ribbon tails & pearl knot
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
    case 16: { // 3D Sculpted Official Eggy Cameo Medallions &Lv.16 Mythic Rainbow Eggy Crown!
      const isMythic = level === 16;
      if (isMythic) {
        ctx.fillStyle = '#FDE047';
        drawStarPoly(ctx, 0, 0, 8, r * 1.08, r * 0.76, t * 1.4);
        ctx.fill();
      }
      // Scalloped pearl/gold bezel frame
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
        // Tiny golden crown atop Mythic Eggy!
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

  // Level pill tag at bottom-right of charm
  if (showBadge) {
    ctx.fillStyle = level >= 10 ? '#78350F' : 'rgba(15, 23, 42, 0.90)';
    roundRectPath(ctx, r * 0.12, r * 0.28, r * 0.88, 13, 6.5);
    ctx.fill();
    ctx.strokeStyle = level >= 10 ? '#FDE047' : 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 1;
    ctx.stroke();
    fillFittedText(ctx, `Lv${level}`, r * 0.56, r * 0.28 + 6.8, r * 0.80, 8.6, {
      weight: 900,
      color: level >= 10 ? '#FEF08A' : '#FFFFFF',
    });
  }

  ctx.restore();
}
