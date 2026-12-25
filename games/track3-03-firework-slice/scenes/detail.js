import { createAssetBank } from '../../../shared/assets.js';
import { createAudio } from '../../../shared/audio.js';
import {
  createEndlessGoal,
  createJuice,
  drawBadge,
  drawCachedBg,
  drawCashOutChip,
  drawResultCard,
  drawSoundButton,
  drawSprite,
  drawZeigarnikBar,
  hitRect,
  roundRectPath,
} from '../../../shared/canvas-ui.js';

const MAX_LIVES = 3;
const CLIMAX_CYCLE_SEC = 22.0;
const CLIMAX_BASE_PTS = 450;
const FINALE_DURATION = 4.5;
const LANE_FRACS = [0.155, 0.385, 0.615, 0.845]; // Spacing = 0.23 * w (>= 0.20 * w!)

const EVO_TIERS = [
  {
    lv: 1,
    minScore: 0,
    nextScore: 260,
    name: '迎春红鞭炮',
    shortName: '迎春红鞭炮',
    bladePad: 22,
    accent: '#FF922B',
    barStart: '#EF233C',
    barEnd: '#FFD43B',
  },
  {
    lv: 2,
    minScore: 260,
    nextScore: 680,
    name: '孔雀七彩弹',
    shortName: '孔雀七彩弹',
    bladePad: 24,
    accent: '#38BDF8',
    barStart: '#06B6D4',
    barEnd: '#FDE047',
  },
  {
    lv: 3,
    minScore: 680,
    nextScore: 1250,
    name: '呆毛蛋仔礼花筒',
    shortName: '呆毛蛋仔筒',
    bladePad: 25,
    accent: '#E879F9',
    barStart: '#A855F7',
    barEnd: '#FF7EB6',
  },
  {
    lv: 4,
    minScore: 1250,
    nextScore: 2000,
    name: '盘龙连锁金礼炮',
    shortName: '盘龙连锁炮',
    bladePad: 26,
    accent: '#FDE047',
    barStart: '#F59E0B',
    barEnd: '#FEF08A',
  },
  {
    lv: 5,
    minScore: 2000,
    nextScore: 3200,
    name: '星河凤凰礼花皇',
    shortName: '星河凤凰皇',
    bladePad: 28,
    accent: '#F472B6',
    barStart: '#EC4899',
    barEnd: '#38BDF8',
  },
];

function getTierForScore(sc) {
  for (let i = EVO_TIERS.length - 1; i >= 0; i--) {
    if (sc >= EVO_TIERS[i].minScore) return EVO_TIERS[i];
  }
  return EVO_TIERS[0];
}

function segCircleHit(x1, y1, x2, y2, cx, cy, r) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 0.001) {
    const ex = cx - x1;
    const ey = cy - y1;
    return ex * ex + ey * ey <= r * r;
  }
  let t = ((cx - x1) * dx + (cy - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const px = x1 + t * dx;
  const py = y1 + t * dy;
  const ex = cx - px;
  const ey = cy - py;
  return ex * ex + ey * ey <= r * r;
}

// Lv.1 Items: 🧨 红鞭炮 & 🏮 红灯笼
function drawFirecrackerItem(ctx, x, y, r, rot) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.strokeStyle = '#FFD43B';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -r * 1.1);
  ctx.lineTo(0, r * 0.95);
  ctx.stroke();

  for (let row = -1; row <= 1; row++) {
    const ry = row * r * 0.48;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * r * 0.34, ry);
      ctx.rotate(side * 0.35);
      ctx.fillStyle = '#EF233C';
      roundRectPath(ctx, -r * 0.34, -r * 0.16, r * 0.68, r * 0.32, 4);
      ctx.fill();
      ctx.fillStyle = '#FFD43B';
      ctx.fillRect(-r * 0.12, -r * 0.16, r * 0.12, r * 0.32);
      ctx.restore();
    }
  }
  ctx.fillStyle = '#FFF3BF';
  ctx.beginPath();
  ctx.arc(0, -r * 1.15, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawOpaqueHalo(ctx, rOuter, rInner, outerHex, innerHex, outerAlpha = 0.16, innerAlpha = 0.34) {
  ctx.save();
  ctx.fillStyle = outerHex;
  ctx.globalAlpha = outerAlpha;
  ctx.beginPath();
  ctx.arc(0, 0, rOuter, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = innerHex;
  ctx.globalAlpha = innerAlpha;
  ctx.beginPath();
  ctx.arc(0, 0, rInner, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawRedLanternItem(ctx, x, y, r, rot) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot * 0.45);
  drawOpaqueHalo(ctx, r * 1.42, r * 1.12, '#EF233C', '#FFB446', 0.16, 0.32);

  const g = ctx.createRadialGradient(-r * 0.25, -r * 0.2, 3, 0, 0, r);
  g.addColorStop(0, '#FF8787');
  g.addColorStop(0.55, '#E03131');
  g.addColorStop(1, '#8C0B17');
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.05, r * 0.90, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#B91C1C';
  ctx.fill();
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = '#FFD43B';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  ctx.fillStyle = '#FFD43B';
  roundRectPath(ctx, -r * 0.44, -r * 0.96, r * 0.88, 6, 3);
  ctx.fill();
  roundRectPath(ctx, -r * 0.40, r * 0.78, r * 0.80, 5.5, 3);
  ctx.fill();

  ctx.fillStyle = '#FFF3BF';
  ctx.font = `900 ${Math.round(r * 0.72)}px "PingFang SC", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('春', 0, 1.5);
  ctx.restore();
}

// Lv.2 Item: 🎆 孔雀七彩礼花球
function drawPeacockOrbItem(ctx, x, y, r, rot, time) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot * 0.6);

  drawOpaqueHalo(ctx, r * 1.52, r * 1.18, '#34D399', '#38BDF8', 0.18, 0.34);

  const g = ctx.createRadialGradient(-r * 0.28, -r * 0.28, 3, 0, 0, r);
  g.addColorStop(0, '#E0F2FE');
  g.addColorStop(0.38, '#06B6D4');
  g.addColorStop(0.76, '#0F766E');
  g.addColorStop(1, '#1E1B4B');
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = '#0F766E';
  ctx.fill();
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = '#FDE047';
  ctx.lineWidth = 2.8;
  ctx.stroke();

  const petalCols = ['#F472B6', '#FDE047', '#6EE7B7', '#38BDF8'];
  for (let k = 0; k < 6; k++) {
    const a = (Math.PI * 2 * k) / 6 + time * 1.5;
    ctx.fillStyle = petalCols[k % petalCols.length];
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r * 0.56, Math.sin(a) * r * 0.56, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#FFFBEB';
  ctx.font = '900 13px "PingFang SC", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('七彩', 0, 1);
  ctx.restore();
}

// Lv.3 Item: 🥚 飞天蛋仔礼花筒
function drawEggyMortarItem(ctx, x, y, r, rot, eggyImg) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot * 0.35);

  drawOpaqueHalo(ctx, r * 1.50, r * 1.18, '#A855F7', '#E879F9', 0.18, 0.34);

  const tg = ctx.createLinearGradient(-r * 0.78, 0, r * 0.78, 0);
  tg.addColorStop(0, '#6B21A8');
  tg.addColorStop(0.5, '#C026D3');
  tg.addColorStop(1, '#581C87');
  roundRectPath(ctx, -r * 0.76, -r * 0.96, r * 1.52, r * 1.92, 12);
  ctx.fillStyle = '#7E22CE';
  ctx.fill();
  ctx.fillStyle = tg;
  ctx.fill();
  ctx.strokeStyle = '#FFD43B';
  ctx.lineWidth = 2.8;
  ctx.stroke();

  ctx.fillStyle = '#FFD43B';
  roundRectPath(ctx, -r * 0.84, -r * 1.02, r * 1.68, 7, 3.5);
  ctx.fill();
  roundRectPath(ctx, -r * 0.84, r * 0.86, r * 1.68, 7, 3.5);
  ctx.fill();

  if (eggyImg) {
    drawSprite(ctx, eggyImg, 0, 0, r * 1.38, r * 1.38);
  }

  ctx.fillStyle = '#FFFBEB';
  ctx.beginPath();
  ctx.arc(0, -r * 1.18, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Lv.4 Item: 🐉 盘龙金元宝礼炮 (Chain-Lightning Detonator!)
function drawDragonCannonItem(ctx, x, y, r, rot, time) {
  ctx.save();
  ctx.translate(x, y);

  drawOpaqueHalo(ctx, r * 1.70, r * 1.30, '#F59E0B', '#FEF08A', 0.20, 0.38);

  ctx.save();
  ctx.rotate(time * 4.2);
  ctx.strokeStyle = '#FEF08A';
  ctx.lineWidth = 2.6;
  ctx.setLineDash([10, 6]);
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.18, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  ctx.rotate(rot * 0.3);
  const dg = ctx.createRadialGradient(-r * 0.25, -r * 0.25, 3, 0, 0, r);
  dg.addColorStop(0, '#FFFFFF');
  dg.addColorStop(0.35, '#FDE047');
  dg.addColorStop(0.78, '#D97706');
  dg.addColorStop(1, '#991B1B');
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = '#D97706';
  ctx.fill();
  ctx.fillStyle = dg;
  ctx.fill();
  ctx.strokeStyle = '#FFFBEB';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#FFD43B';
  ctx.beginPath();
  ctx.ellipse(0, -r * 0.32, r * 0.52, r * 0.26, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#7F0A17';
  ctx.font = '900 13.5px "PingFang SC", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('⚡盘龙', 0, r * 0.18);
  ctx.restore();
}

// Mid-Game Special (~19s): 🎆 狂欢喷泉礼花盒 (Fruit-Ninja Frenzy Banana equivalent!)
function drawFountainBoxItem(ctx, it, time) {
  const { x, y, r, rot } = it;
  const pulse = 1 + Math.sin(time * 9) * 0.06;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(pulse, pulse);

  drawOpaqueHalo(ctx, r * 1.82, r * 1.34, '#F472B6', '#7DD3FC', 0.22, 0.40);

  ctx.save();
  ctx.rotate(Math.sin(rot) * 0.22);

  // Twin golden fountain nozzles on top
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.translate(s * r * 0.42, -r * 0.85);
    ctx.rotate(s * 0.28);
    ctx.fillStyle = '#FFD43B';
    roundRectPath(ctx, -6, -8, 12, 16, 4);
    ctx.fill();
    ctx.fillStyle = (Math.floor(time * 16 + (s > 0 ? 1 : 0)) % 2 === 0) ? '#FFFFFF' : '#38BDF8';
    ctx.beginPath();
    ctx.arc(0, -11, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Prismatic festival firework crate
  const bg = ctx.createLinearGradient(-r, -r, r, r);
  bg.addColorStop(0, '#0284C7');
  bg.addColorStop(0.5, '#EC4899');
  bg.addColorStop(1, '#F59E0B');
  roundRectPath(ctx, -r * 0.92, -r * 0.82, r * 1.84, r * 1.64, 13);
  ctx.fillStyle = '#DB2777';
  ctx.fill();
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.strokeStyle = '#FFFBEB';
  ctx.lineWidth = 3.2;
  ctx.stroke();

  // Golden ribbon cross
  ctx.fillStyle = '#FDE047';
  ctx.fillRect(-r * 0.92, -5, r * 1.84, 10);
  ctx.fillRect(-5, -r * 0.82, 10, r * 1.64);

  ctx.fillStyle = '#831843';
  roundRectPath(ctx, -r * 0.72, -12, r * 1.44, 24, 12);
  ctx.fill();
  ctx.strokeStyle = '#FEF08A';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.fillStyle = '#FFFBEB';
  ctx.font = '900 12.5px "PingFang SC", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('🎆双喷泉', 0, 0.5);
  ctx.restore();

  drawBadge(ctx, 0, -r - 22, '✨ 切开触发狂欢喷泉!', {
    bg: 'rgba(3, 105, 161, 0.94)',
    color: '#FEF08A',
    border: '#FFFBEB',
    fontSize: 11.5,
    padX: 9,
    h: 22,
  });

  ctx.restore();
}

// Lv.5 Mega Item: 👑 巨型慢动作凤凰金蛋礼花皇
function drawPhoenixKingDrum(ctx, it, time, eggyImg) {
  const { x, y, r, rot, hp, maxHp, hitFlash = 0, hitSquash = 0 } = it;
  const sq = hitSquash > 0 ? Math.sin(hitSquash * Math.PI) * 0.16 : 0;

  ctx.save();
  ctx.translate(x, y);

  drawOpaqueHalo(ctx, r * 1.80, r * 1.32, '#38BDF8', '#F472B6', 0.18, 0.36);

  const flap = Math.sin(time * 7) * 0.16;
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.scale(s, 1);
    ctx.rotate(flap);
    const wg = ctx.createLinearGradient(r * 0.6, 0, r * 1.55, -r * 0.5);
    wg.addColorStop(0, '#FFD43B');
    wg.addColorStop(0.6, '#FB7185');
    wg.addColorStop(1, '#38BDF8');
    ctx.beginPath();
    ctx.moveTo(r * 0.72, -6);
    ctx.quadraticCurveTo(r * 1.48, -r * 0.68, r * 1.56, -r * 0.14);
    ctx.quadraticCurveTo(r * 1.28, r * 0.26, r * 0.72, 12);
    ctx.closePath();
    ctx.fillStyle = '#FB7185';
    ctx.fill();
    ctx.fillStyle = wg;
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  ctx.rotate(rot * 0.3);
  ctx.scale(1 + sq, 1 - sq * 0.85);

  const dg = ctx.createRadialGradient(-r * 0.28, -r * 0.28, 6, 0, 0, r);
  dg.addColorStop(0, '#FFFDF0');
  dg.addColorStop(0.35, '#FFD43B');
  dg.addColorStop(0.75, '#EC4899');
  dg.addColorStop(1, '#7E22CE');
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = '#9333EA';
  ctx.fill();
  ctx.fillStyle = dg;
  ctx.fill();

  ctx.strokeStyle = '#FFFBEB';
  ctx.lineWidth = 4;
  ctx.stroke();

  if (eggyImg) {
    drawSprite(ctx, eggyImg, 0, -4, r * 1.26, r * 1.26);
  }

  ctx.fillStyle = '#581C87';
  roundRectPath(ctx, -40, r * 0.26, 80, 21, 10.5);
  ctx.fill();
  ctx.strokeStyle = '#FDE047';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#FDE047';
  ctx.font = '900 11.5px "PingFang SC", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('👑 凤凰礼花皇', 0, r * 0.26 + 10.5);

  if (hitFlash > 0) {
    ctx.globalAlpha = hitFlash * 0.72;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(0, 0, r + 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  const ringR = r + 10;
  const hpRatio = Math.max(0, hp / maxHp);
  ctx.strokeStyle = 'rgba(20, 5, 31, 0.72)';
  ctx.lineWidth = 6.5;
  ctx.beginPath();
  ctx.arc(0, 0, ringR, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#FDE047';
  ctx.lineWidth = 4.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, ringR, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * hpRatio);
  ctx.stroke();

  drawBadge(ctx, 0, -r - 24, `🌈 狂斩 ${hp}/${maxHp}`, {
    bg: 'rgba(126, 34, 206, 0.92)',
    color: '#FEF08A',
    border: '#FFFBEB',
    fontSize: 12.5,
    padX: 10,
    h: 24,
  });

  ctx.restore();
}

// Periodic Climax Drum: 👑 万响聚宝礼花皇 (r = 64px + swell!)
function drawColossalFinaleDrum(ctx, drum, finaleHits, finaleTimer, time, eggyImg, nightMult = 1) {
  const swell = Math.min(20, finaleHits * 0.44);
  const effR = drum.r + swell;
  const whiteGoldHeat = Math.min(1, finaleHits / 30);
  const sq = drum.hitSquash > 0 ? Math.sin(drum.hitSquash * Math.PI) * 0.14 : 0;

  ctx.save();
  ctx.translate(drum.x, drum.y);

  // Rotating golden-crimson god-rays behind drum (opaque hex + globalAlpha!)
  ctx.save();
  ctx.rotate(time * 1.15);
  const rayCount = 12;
  for (let k = 0; k < rayCount; k++) {
    ctx.rotate((Math.PI * 2) / rayCount);
    ctx.fillStyle = k % 2 === 0 ? '#FDE047' : '#EF233C';
    ctx.globalAlpha = k % 2 === 0 ? 0.14 + whiteGoldHeat * 0.16 : 0.12;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-14, -effR * 2.35);
    ctx.lineTo(14, -effR * 2.35);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Blazing halo (zero translucent CanvasGradient!)
  drawOpaqueHalo(ctx, effR * 1.92, effR * 1.38, '#DC2626', '#FACC15', 0.22, 0.42 + whiteGoldHeat * 0.16);

  // Twin orbiting golden dragon crests
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.scale(s, 1);
    ctx.rotate(Math.sin(time * 8) * 0.14);
    const wg = ctx.createLinearGradient(effR * 0.65, 0, effR * 1.5, -effR * 0.55);
    wg.addColorStop(0, '#FFFBEB');
    wg.addColorStop(0.5, '#FFD43B');
    wg.addColorStop(1, '#EF233C');
    ctx.beginPath();
    ctx.moveTo(effR * 0.72, -10);
    ctx.quadraticCurveTo(effR * 1.48, -effR * 0.72, effR * 1.52, -effR * 0.12);
    ctx.quadraticCurveTo(effR * 1.25, effR * 0.32, effR * 0.72, 14);
    ctx.closePath();
    ctx.fillStyle = '#F59E0B';
    ctx.fill();
    ctx.fillStyle = wg;
    ctx.fill();
    ctx.restore();
  }

  // Main Colossal Drum Body
  ctx.save();
  ctx.rotate(Math.sin(time * 6) * 0.06);
  ctx.scale(1 + sq, 1 - sq * 0.85);

  const dg = ctx.createRadialGradient(-effR * 0.26, -effR * 0.26, 6, 0, 0, effR);
  dg.addColorStop(0, '#FFFFFF');
  dg.addColorStop(0.28 + whiteGoldHeat * 0.22, '#FEF08A');
  dg.addColorStop(0.68, '#F59E0B');
  dg.addColorStop(1, '#991B1B');
  ctx.beginPath();
  ctx.arc(0, 0, effR, 0, Math.PI * 2);
  ctx.fillStyle = '#B91C1C';
  ctx.fill();
  ctx.fillStyle = dg;
  ctx.fill();

  ctx.strokeStyle = '#FFFBEB';
  ctx.lineWidth = 4.5;
  ctx.stroke();

  // Golden drum studs around perimeter
  for (let k = 0; k < 10; k++) {
    const a = (Math.PI * 2 * k) / 10 + time * 1.4;
    ctx.fillStyle = '#FFFBEB';
    ctx.beginPath();
    ctx.arc(Math.cos(a) * (effR - 9), Math.sin(a) * (effR - 9), 3.6, 0, Math.PI * 2);
    ctx.fill();
  }

  if (eggyImg) {
    drawSprite(ctx, eggyImg, 0, -6, effR * 1.22, effR * 1.22);
  }

  // Royal nameplate on drum
  ctx.fillStyle = '#7F0A17';
  roundRectPath(ctx, -52, effR * 0.26, 104, 23, 11.5);
  ctx.fill();
  ctx.strokeStyle = '#FEF08A';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.fillStyle = '#FEF08A';
  ctx.font = '900 12px "PingFang SC", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('👑 万响聚宝礼花皇', 0, effR * 0.26 + 11.5);

  if (drum.hitFlash > 0) {
    ctx.globalAlpha = drum.hitFlash * 0.78;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(0, 0, effR + 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Bold circular countdown ring around Giant Drum!
  const ringR = effR + 13;
  const timeRatio = Math.max(0, Math.min(1, finaleTimer / FINALE_DURATION));
  ctx.strokeStyle = 'rgba(20, 4, 12, 0.78)';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(0, 0, ringR, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = finaleTimer <= 1.4 ? '#FF595E' : '#FDE047';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, ringR, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * timeRatio);
  ctx.stroke();

  // Countdown badge at bottom of ring
  drawBadge(ctx, 0, ringR + 14, `⏱ ${finaleTimer.toFixed(1)}s 后大引爆 · 升夜加倍`, {
    bg: 'rgba(153, 18, 28, 0.94)',
    color: '#FEF08A',
    border: '#FFD43B',
    fontSize: 12,
    padX: 10,
    h: 23,
  });

  // HUGE Escalating 连斩 ×1! ×2! ... ×40! Display above Drum with Pop-Scale Animation!
  const popScale = 1 + Math.sin(drum.comboPop * Math.PI) * 0.34;
  ctx.save();
  ctx.translate(0, -ringR - 30);
  ctx.scale(popScale, popScale);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (finaleHits > 0) {
    const fontSz = Math.min(38, 27 + Math.floor(finaleHits * 0.25));
    ctx.font = `900 ${fontSz}px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif`;
    ctx.lineWidth = 7;
    ctx.strokeStyle = 'rgba(69, 4, 14, 0.95)';
    const hitLabel = `连斩 ×${finaleHits}!`;
    ctx.strokeText(hitLabel, 0, -4);
    ctx.fillStyle = finaleHits >= 20 ? '#FFFBEB' : '#FDE047';
    ctx.fillText(hitLabel, 0, -4);

    ctx.font = '900 14px "PingFang SC", system-ui, sans-serif';
    ctx.lineWidth = 4;
    const perHitPts = Math.round((45 + finaleHits * 4) * nightMult);
    ctx.strokeText(`每刀 +${perHitPts} 分!`, 0, 20);
    ctx.fillStyle = '#7DD3FC';
    ctx.fillText(`每刀 +${perHitPts} 分!`, 0, 20);
  } else {
    drawBadge(ctx, 0, 0, '⚡ 来回狂划礼花皇 · 无限连斩!', {
      bg: 'rgba(180, 83, 9, 0.95)',
      color: '#FFFBEB',
      border: '#FEF08A',
      fontSize: 14,
      padX: 12,
      h: 28,
    });
  }
  ctx.restore();

  ctx.restore();
}

export function createDetail(progress, bridge) {
  const assets = progress.assets || (progress.assets = createAssetBank());
  const audio = progress.audio || (progress.audio = createAudio());
  assets.preload([
    ['eggies', 'red_cheer'],
    ['eggies', 'yellow_pose'],
    ['eggies', 'pink_pose'],
    ['eggies', 'blue_pose'],
    ['eggies', 'black_look'],
    ['props', 'prop_fish'],
  ]);

  const juice = createJuice();
  const goal = createEndlessGoal(
    progress,
    't3_03_firework',
    450,
    ['迎春爆竹手', '七彩掌灯官', '星河礼花师', '盘龙烟火王', '万响烟花皇', '九霄天火神'],
    '分'
  );
  const GRAVITY = 820;

  let width = 390;
  let height = 720;
  let time = 0;

  let phase = 'play';
  let defeated = false;
  let lives = MAX_LIVES;
  let hurtInvuln = 0;
  let heartPopTimer = 0;
  let heartFlashTimer = 0;
  let nextComboHealAt = 25;

  let nightWave = 1;
  let climaxCount = 0;
  let cycleTimer = 0;
  let cycleScoreBase = 0;

  let score = 0;
  let currentTierLv = 1;
  let auroraBlend = 0;
  let combo = 0;
  let maxCombo = 0;
  let slicedCount = 0;
  let phoenixDefeated = 0;

  // Periodic Mid-Wave Fountain Frenzy
  let fountainBoxSpawned = false;
  let fountainFrenzyTimer = 0;
  let fountainSpawnTick = 0;
  let fountainSideToggle = 0;

  // Periodic 4.5s Infinite-Slice Climax (`👑 万响聚宝礼花皇`)
  let finaleDrumActive = false;
  let finaleTimer = 0;
  let finaleAftermathTimer = 0;
  let finaleHits = 0;
  let lastClimaxMaxHits = 0;
  let finaleSpotlightBlend = 0;
  const finaleDrum = {
    x: 195,
    y: 520,
    r: 64,
    hitCooldown: 0,
    hitFlash: 0,
    hitSquash: 0,
    comboPop: 0,
  };

  let soundRect = null;
  let cashOutRect = null;
  let hudRow1Y = 62;
  let hudRow2Y = 92;
  let resultBtns = { btnRect: null, extraRect: null };

  let slicing = false;
  let lastPt = null;
  const bladeTrail = [];
  let swipeHits = 0;
  let swipeWindow = 0;
  let swipeLastPos = { x: 195, y: 320 };
  let lastSliceSfx = 0;

  let spawnTimer = 0.45;
  const pendingLaunches = [];
  const items = [];
  const halves = [];
  const skyFireworks = [];
  const dragonArcs = [];

  let eggyCheerBoost = 0;
  let eggyRecoil = 0;
  let blackPeek = { active: false, x: 195, timer: 0 };
  let phoenixCooldown = 0;

  function getNightMult() {
    return +(1 + (nightWave - 1) * 0.4).toFixed(1);
  }

  function scalePts(base) {
    return Math.max(1, Math.round(base * getNightMult()));
  }

  function clampSkyY(y) {
    const safe = bridge.getSafeRect();
    return Math.max(safe.top + 98, Math.min(height * 0.36, y - 35));
  }

  function spawnRedGoldBurst(x, y) {
    const sy = clampSkyY(y);
    const sparks = [];
    const cols = ['#EF233C', '#FFD43B', '#FFF3BF', '#FF922B'];
    for (let i = 0; i < 24; i++) {
      const a = (Math.PI * 2 * i) / 24;
      const spd = 90 + (i % 2) * 38;
      sparks.push({ x, y: sy, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, color: cols[i % 4], size: 3.2 });
    }
    skyFireworks.push({ sparks, life: 1.0, maxLife: 1.0 });
  }

  function spawnPeacockDoubleRing(x, y) {
    const sy = clampSkyY(y);
    const sparks = [];
    const outerCols = ['#38BDF8', '#34D399', '#FDE047', '#F472B6'];
    const innerCols = ['#FFFBEB', '#6EE7B7', '#7DD3FC'];
    for (let i = 0; i < 28; i++) {
      const a = (Math.PI * 2 * i) / 28;
      sparks.push({ x, y: sy, vx: Math.cos(a) * 150, vy: Math.sin(a) * 150, color: outerCols[i % 4], size: 3.8 });
    }
    for (let i = 0; i < 18; i++) {
      const a = (Math.PI * 2 * i) / 18 + 0.12;
      sparks.push({ x, y: sy, vx: Math.cos(a) * 86, vy: Math.sin(a) * 86, color: innerCols[i % 3], size: 3.2 });
    }
    skyFireworks.push({ sparks, life: 1.2, maxLife: 1.2 });
  }

  function spawnEggyConstellation(x, y) {
    const sx = Math.max(76, Math.min(width - 76, x));
    const sy = clampSkyY(y);
    const sparks = [];
    const sp = 135;

    for (let i = 0; i < 32; i++) {
      const a = (Math.PI * 2 * i) / 32;
      const rx = Math.cos(a) * (1.0 - 0.1 * Math.sin(a));
      const ry = Math.sin(a) * 1.06;
      sparks.push({
        x: sx,
        y: sy,
        vx: rx * sp,
        vy: ry * sp,
        color: i % 2 === 0 ? '#FF7EB6' : '#FFD43B',
        size: 3.8,
      });
    }
    sparks.push({ x: sx, y: sy, vx: 0, vy: -sp * 1.22, color: '#FFD43B', size: 4.0 });
    for (let k = 0; k < 6; k++) {
      const a = (Math.PI * 2 * k) / 6;
      sparks.push({
        x: sx,
        y: sy,
        vx: Math.cos(a) * sp * 0.14,
        vy: -sp * 1.42 + Math.sin(a) * sp * 0.14,
        color: '#FFFBEB',
        size: 3.8,
      });
    }
    for (const side of [-1, 1]) {
      for (const off of [-0.12, 0, 0.12]) {
        sparks.push({
          x: sx,
          y: sy,
          vx: (side * 0.34 + off) * sp,
          vy: (-0.18 - (off === 0 ? 0.08 : 0)) * sp,
          color: '#FFFFFF',
          size: 4.2,
        });
      }
      sparks.push({
        x: sx,
        y: sy,
        vx: side * 0.56 * sp,
        vy: 0.08 * sp,
        color: '#F472B6',
        size: 4.8,
      });
    }
    skyFireworks.push({ sparks, life: 1.35, maxLife: 1.35 });
  }

  function spawnPhoenixTripleMeteorShower(x, y) {
    const sx = Math.max(82, Math.min(width - 82, x));
    const sy = clampSkyY(y);
    const rings = [
      { count: 22, speed: 92, colors: ['#FFFBEB', '#FDE047'], size: 3.8 },
      { count: 32, speed: 158, colors: ['#F472B6', '#38BDF8', '#FFD43B'], size: 4.5 },
      { count: 44, speed: 228, colors: ['#C084FC', '#6EE7B7', '#FDE047', '#FB7185'], size: 5.0 },
    ];
    const sparks = [];
    for (const rg of rings) {
      for (let i = 0; i < rg.count; i++) {
        const a = (Math.PI * 2 * i) / rg.count;
        sparks.push({
          x: sx,
          y: sy,
          vx: Math.cos(a) * rg.speed,
          vy: Math.sin(a) * rg.speed,
          color: rg.colors[i % rg.colors.length],
          size: rg.size,
        });
      }
    }
    skyFireworks.push({ sparks, life: 1.65, maxLife: 1.65 });
  }

  function spawnSupernovaFiveRings(x, y) {
    // 5 Concentric Supernova Firework Rings filling the whole night sky!
    const sx = Math.max(80, Math.min(width - 80, x));
    const sy = Math.max(bridge.getSafeRect().top + 88, Math.min(height * 0.36, y));
    const ringSpecs = [
      { count: 18, speed: 70, colors: ['#FFFFFF', '#FEF08A'], size: 4.0 },
      { count: 26, speed: 122, colors: ['#FFD43B', '#FF922B'], size: 4.4 },
      { count: 34, speed: 174, colors: ['#F472B6', '#38BDF8', '#FDE047'], size: 4.8 },
      { count: 42, speed: 228, colors: ['#6EE7B7', '#C084FC', '#FB7185'], size: 5.2 },
      { count: 50, speed: 286, colors: ['#FFD43B', '#38BDF8', '#F472B6', '#FFFBEB'], size: 5.5 },
    ];
    const sparks = [];
    for (let rIdx = 0; rIdx < ringSpecs.length; rIdx++) {
      const rg = ringSpecs[rIdx];
      for (let i = 0; i < rg.count; i++) {
        const a = (Math.PI * 2 * i) / rg.count + rIdx * 0.08;
        sparks.push({
          x: sx,
          y: sy,
          vx: Math.cos(a) * rg.speed,
          vy: Math.sin(a) * rg.speed,
          color: rg.colors[i % rg.colors.length],
          size: rg.size,
        });
      }
    }
    skyFireworks.push({ sparks, life: 1.9, maxLife: 1.9 });
  }

  function restoreFuHeart(reason) {
    if (lives < MAX_LIVES) {
      lives = Math.min(MAX_LIVES, lives + 1);
      heartPopTimer = 0.9;
      audio.play('win', 0.68, 1.22);
      juice.floatText(
        width * 0.5,
        bridge.getSafeRect().top + 106,
        `❤️ 福心 +1 · ${reason}!`,
        '#FB7185',
        20
      );
      return true;
    }
    return false;
  }

  function incrementCombo(delta = 1) {
    combo += delta;
    maxCombo = Math.max(maxCombo, combo);
    while (combo >= nextComboHealAt) {
      const milestone = nextComboHealAt;
      nextComboHealAt += 25;
      if (!restoreFuHeart(`${milestone}连切回心`)) {
        heartPopTimer = 0.55;
        juice.floatText(
          width * 0.5,
          bridge.getSafeRect().top + 106,
          `🔥 ${milestone}连切满心暴走!`,
          '#FDE047',
          20
        );
      }
    }
  }

  function checkTierEvolution(prevScore, newScore) {
    const prevTier = getTierForScore(prevScore);
    const nextTier = getTierForScore(newScore);
    currentTierLv = nextTier.lv;
    if (nextTier.lv > prevTier.lv) {
      eggyCheerBoost = 1.8;
      audio.play('win', 0.82, 1.0 + nextTier.lv * 0.04);
      audio.play('combo', 0.82, 1.15);
      juice.punch(10, 0, -1, 0.020);
      juice.ring(width * 0.5, height * 0.34, 150, nextTier.accent);
      restoreFuHeart(`Lv.${nextTier.lv}升阶回心`);
      if (!finaleDrumActive) {
        juice.floatText(
          width * 0.5,
          height * 0.24,
          `🔥 进化 Lv.${nextTier.lv} · 解锁【${nextTier.name}】!`,
          nextTier.accent,
          22
        );
      }
      if (nextTier.lv === 5 && !hasActivePhoenix() && !finaleDrumActive) {
        spawnPhoenixKingDrum();
      }
      return true;
    }
    return false;
  }

  function addScore(pts) {
    const prev = score;
    score += pts;
    progress.score = score;
    const tierEvolved = checkTierEvolution(prev, score);
    const gRes = goal.updateScore(score);
    if (gRes.leveledUp) {
      if (!tierEvolved && currentTierLv >= 5) {
        restoreFuHeart('晋爵突破回心');
      }
      if (!tierEvolved && !finaleDrumActive) {
        juice.floatText(
          width * 0.5,
          height * 0.25,
          `🎖️ 晋升【${gRes.unlockedTitle}】!`,
          '#FDE047',
          21
        );
      }
    }
    if (gRes.justBrokeBest && !finaleDrumActive) {
      juice.floatText(width * 0.5, bridge.getSafeRect().top + 130, '🏆 刷新最高纪录!', '#FEF08A', 19);
    }
  }

  function purgeAllFishHazards() {
    blackPeek.active = false;
    for (let i = pendingLaunches.length - 1; i >= 0; i--) {
      if (pendingLaunches[i].type === 'fish') pendingLaunches.splice(i, 1);
    }
    for (let i = items.length - 1; i >= 0; i--) {
      if (items[i].type === 'fish') items.splice(i, 1);
    }
  }

  function spawnMidGameFountainBox() {
    fountainBoxSpawned = true;
    audio.play('boing', 0.78, 1.14);
    audio.play('rocket', 0.65, 1.08);
    const startX = width * 0.28;
    const startY = height - 66;
    const gBox = GRAVITY * 0.58;
    const climb = Math.max(250, startY - height * 0.28);
    const vy = -Math.sqrt(2 * gBox * climb);
    items.push({
      type: 'fountain_box',
      eggyId: 'pink',
      x: startX,
      y: startY,
      vx: (width * 0.58 - startX) * 0.52,
      vy,
      gScale: 0.58,
      r: 37,
      rot: 0,
      vrot: 2.2,
      sliced: false,
    });
  }

  function launchFountainStreamFirework() {
    const fromLeft = (fountainSideToggle++ % 2) === 0;
    const startX = fromLeft ? 26 : width - 26;
    const startY = height * (0.70 + Math.random() * 0.12);
    const peakY = height * (0.20 + Math.random() * 0.18);
    const climb = Math.max(190, startY - peakY);
    const vy = -Math.sqrt(2 * GRAVITY * climb);
    const vx = (fromLeft ? 1 : -1) * (115 + Math.random() * 80);

    const pool = currentTierLv >= 3
      ? ['eggy_mortar', 'peacock', 'lantern', 'peacock']
      : ['peacock', 'lantern', 'cracker', 'lantern'];
    const type = pool[fountainSideToggle % pool.length];
    const eggyVariants = ['yellow', 'pink', 'blue'];
    const rMap = { cracker: 28, lantern: 29, peacock: 31, eggy_mortar: 32 };

    items.push({
      type,
      eggyId: eggyVariants[fountainSideToggle % eggyVariants.length],
      x: startX,
      y: startY,
      vx,
      vy,
      r: rMap[type] || 30,
      rot: Math.random() * Math.PI * 2,
      vrot: (fromLeft ? 1 : -1) * (2.6 + Math.random() * 2),
      sliced: false,
    });
  }

  function startFinaleClimax() {
    finaleDrumActive = true;
    fountainFrenzyTimer = 0;
    finaleTimer = FINALE_DURATION;
    finaleHits = 0;

    // 0 bombs during Climax Drum — clear pending waves & hazards!
    pendingLaunches.length = 0;
    purgeAllFishHazards();
    for (let i = items.length - 1; i >= 0; i--) {
      if (items[i].type === 'phoenix_king') items.splice(i, 1);
    }

    finaleDrum.x = width * 0.5;
    finaleDrum.y = height - 74;
    finaleDrum.r = 64;
    finaleDrum.hitCooldown = 0;
    finaleDrum.hitFlash = 0.7;
    finaleDrum.hitSquash = 0.8;
    finaleDrum.comboPop = 0;

    eggyCheerBoost = 2.0;
    audio.play('rocket', 0.86, 0.94);
    audio.play('win', 0.82, 1.08);
    juice.flash('#FEF08A', 0.24, 0.10);
    juice.punch(12, 0, -1, 0.024);
    juice.ring(width * 0.5, height * 0.44, 165, '#FDE047');
  }

  function hitFinaleDrum(slashAngle) {
    if (!finaleDrumActive || finaleDrum.hitCooldown > 0) return;
    finaleDrum.hitCooldown = 0.045; // Up to ~22 cuts/sec -> 30–50+ cuts!
    finaleHits++;
    lastClimaxMaxHits = Math.max(lastClimaxMaxHits, finaleHits);
    slicedCount++;
    incrementCombo(1);

    const pts = scalePts(45 + finaleHits * 4);
    addScore(pts);

    finaleDrum.hitFlash = 1.0;
    finaleDrum.hitSquash = 1.0;
    finaleDrum.comboPop = 1.0;
    eggyCheerBoost = 2.2;

    const effR = finaleDrum.r + Math.min(20, finaleHits * 0.44);
    const rainbowCols = ['#FFFBEB', '#FDE047', '#F472B6', '#38BDF8', '#6EE7B7'];
    const slashCol = rainbowCols[finaleHits % rainbowCols.length];
    const jx = finaleDrum.x + (Math.random() - 0.5) * 32;
    const jy = finaleDrum.y + (Math.random() - 0.5) * 32;

    juice.slash(jx, jy, slashAngle, effR * 2.8, slashCol, 8.5, true);
    juice.punch(6, Math.cos(slashAngle), Math.sin(slashAngle), 0.014);
    juice.burst(jx, jy, 10, ['#FDE047', '#FF595E', '#38BDF8', '#F472B6', '#FFFBEB'], 320, 6);

    if (finaleHits % 3 === 1) {
      juice.ring(finaleDrum.x, finaleDrum.y, effR + 36, slashCol);
    }
    if (finaleHits % 4 === 0) {
      const fx = width * (0.20 + ((finaleHits * 0.19) % 0.60));
      spawnPeacockDoubleRing(fx, height * 0.28);
    }

    // Ascending pentatonic slice/combo pitch (0.92 -> 1.80)!
    const pitch = Math.min(1.80, 0.92 + finaleHits * 0.024);
    audio.play('slice', 0.82, pitch, 16);
    audio.play('combo', 0.72, pitch, 22);
  }

  function detonateFinaleDrum() {
    finaleDrumActive = false;
    finaleAftermathTimer = 0.85; // Spotlight glow fade only — play continues seamlessly!
    flushSwipeCombo();

    const superBonus = scalePts(finaleHits * 32 + 460);
    addScore(superBonus);
    eggyCheerBoost = 2.5;

    // Seamless Night-Sky Wave Upgrade!
    climaxCount++;
    nightWave++;
    const nextMult = getNightMult();
    cycleTimer = 0;
    cycleScoreBase = score;
    fountainBoxSpawned = false;
    spawnTimer = 0.48;

    // 60ms Hitstop -> SUPERNOVA DETONATION!
    juice.hitStop(0.06);
    juice.flash('#FFFBEB', 0.40, 0.15);
    juice.punch(20, 0, -1, 0.038);
    juice.slash(finaleDrum.x, finaleDrum.y, 0.24, 230, '#FFFBEB', 12, true);
    juice.slash(finaleDrum.x, finaleDrum.y, 1.02, 195, '#FDE047', 10, true);
    juice.burst(
      finaleDrum.x,
      finaleDrum.y,
      54,
      ['#FFFBEB', '#FDE047', '#F472B6', '#38BDF8', '#6EE7B7', '#FF595E'],
      460,
      9
    );
    juice.ring(finaleDrum.x, finaleDrum.y, 220, '#FDE047');
    juice.ring(finaleDrum.x, finaleDrum.y, 155, '#F472B6');

    audio.play('slam', 0.92, 0.94);
    audio.play('firework', 0.95, 1.0);
    audio.play('win', 0.90, 1.06);

    // 5 Concentric Supernova Firework Rings filling the entire sky!
    spawnSupernovaFiveRings(width * 0.5, height * 0.30);
    spawnEggyConstellation(width * 0.22, height * 0.26);
    spawnEggyConstellation(width * 0.78, height * 0.26);

    for (let k = 0; k < 8; k++) {
      const ang = (k * Math.PI * 2) / 8;
      halves.push({
        color: k % 2 === 0 ? '#FFD43B' : '#EF233C',
        x: finaleDrum.x + Math.cos(ang) * 20,
        y: finaleDrum.y + Math.sin(ang) * 20,
        vx: Math.cos(ang) * 260,
        vy: Math.sin(ang) * 230 - 110,
        rot: ang,
        vrot: (k % 2 === 0 ? 1 : -1) * 10,
        r: 26,
        side: k % 2 === 0 ? 1 : -1,
        life: 0.98,
      });
    }

    juice.floatText(
      width * 0.5,
      height * 0.36,
      `💥 万响齐鸣 +${superBonus} · 第${nightWave}夜 倍率×${nextMult.toFixed(1)}!`,
      '#FDE047',
      21
    );
  }

  function hasActivePhoenix() {
    return items.some((it) => it.type === 'phoenix_king' && !it.sliced);
  }

  function spawnPhoenixKingDrum() {
    phoenixCooldown = 9.0;
    audio.play('rocket', 0.82, 0.96);
    juice.punch(9, 0, -1, 0.018);

    const startX = width * (0.36 + Math.random() * 0.28);
    const startY = height - 62;
    const slowZoneY = height * 0.56;
    const gLower = GRAVITY * 0.76;
    const vyAtTransition = 395;
    const distLower = Math.max(120, startY - slowZoneY);
    const initVy = -Math.sqrt(vyAtTransition * vyAtTransition + 2 * gLower * distLower);
    const vx = (width * 0.5 - startX) * 0.45;

    items.push({
      type: 'phoenix_king',
      x: startX,
      y: startY,
      vx,
      vy: initVy,
      r: 56,
      hp: 6,
      maxHp: 6,
      slashesDone: 0,
      hitCooldown: 0,
      hitFlash: 0,
      hitSquash: 0,
      rot: 0,
      vrot: (Math.random() < 0.5 ? -1 : 1) * 0.8,
      sliced: false,
    });
  }

  function pickItemTypeForTier(tierLv, allowFish, fishChance) {
    const r = Math.random();
    if (allowFish && r < fishChance) return 'fish';

    if (tierLv === 1) {
      return r < 0.48 ? 'lantern' : 'cracker';
    }
    if (tierLv === 2) {
      if (r < 0.46) return 'peacock';
      return r < 0.74 ? 'lantern' : 'cracker';
    }
    if (tierLv === 3) {
      if (r < 0.44) return 'eggy_mortar';
      if (r < 0.76) return 'peacock';
      return 'lantern';
    }
    if (tierLv === 4) {
      if (r < 0.32) return 'dragon_cannon';
      if (r < 0.66) return 'eggy_mortar';
      return 'peacock';
    }
    if (r < 0.30) return 'dragon_cannon';
    if (r < 0.68) return 'eggy_mortar';
    return 'peacock';
  }

  function scheduleStaggeredLaneWave() {
    if (finaleDrumActive) return;
    const highIntensity = nightWave >= 2 || currentTierLv >= 4;
    const phoenixAlive = hasActivePhoenix();
    const tierLv = currentTierLv;

    if (tierLv >= 5 && !phoenixAlive && phoenixCooldown <= 0 && cycleTimer < CLIMAX_CYCLE_SEC - 5.0) {
      spawnPhoenixKingDrum();
    }

    const lanes = [0, 1, 2, 3];
    for (let i = lanes.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = lanes[i];
      lanes[i] = lanes[j];
      lanes[j] = tmp;
    }

    const waveCount = phoenixAlive
      ? 2
      : (highIntensity ? (3 + (Math.random() < 0.55 ? 1 : 0)) : (2 + (Math.random() < 0.65 ? 1 : 0)));

    audio.play('rocket', highIntensity ? 0.28 : 0.20, 0.98 + Math.random() * 0.20);

    let fishScheduled = 0;
    const maxFishPerWave = nightWave >= 3 ? 2 : 1;
    const fishChance = Math.min(0.22, 0.13 + (nightWave - 1) * 0.02);
    const eggyVariants = ['yellow', 'pink', 'blue'];

    for (let i = 0; i < waveCount; i++) {
      const laneIdx = lanes[i];
      const allowFish =
        !phoenixAlive &&
        fountainFrenzyTimer <= 0 &&
        !finaleDrumActive &&
        fishScheduled < maxFishPerWave &&
        time > 3.2;
      const type = pickItemTypeForTier(tierLv, allowFish, fishChance);
      if (type === 'fish') fishScheduled++;

      pendingLaunches.push({
        delay: i * 0.15,
        laneIdx,
        type,
        eggyId: eggyVariants[(i + Math.floor(time * 3)) % eggyVariants.length],
        peakFrac: 0.22 + (i % 3) * 0.062 + Math.random() * 0.04,
      });
    }
  }

  function launchFromLane(spec) {
    if (finaleDrumActive && spec.type === 'fish') return;
    const x = width * LANE_FRACS[spec.laneIdx] + (Math.random() - 0.5) * 10;
    const startY = height - 66;
    const targetPeakY = height * spec.peakFrac;
    const climb = Math.max(240, startY - targetPeakY);
    const vy = -Math.sqrt(2 * GRAVITY * climb);
    const centerBias = (width * 0.5 - x) * 0.12;
    const vx = Math.max(-28, Math.min(28, centerBias + (Math.random() - 0.5) * 18));

    if (spec.type === 'fish') {
      blackPeek = { active: true, x, timer: 0.95 };
    }

    const rMap = {
      cracker: 28,
      lantern: 29,
      peacock: 31,
      eggy_mortar: 32,
      dragon_cannon: 33,
      fish: 30,
    };

    items.push({
      type: spec.type,
      eggyId: spec.eggyId,
      x,
      y: startY,
      vx,
      vy,
      r: rMap[spec.type] || 30,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 4.0,
      sliced: false,
    });
  }

  function triggerDragonChainLightning(originItem) {
    const targets = [];
    for (let i = 0; i < items.length; i++) {
      const other = items[i];
      if (!other.sliced && other !== originItem && other.type !== 'fish') {
        targets.push(other);
      }
    }

    if (targets.length === 0) {
      const pts = scalePts(88);
      addScore(pts);
      spawnPeacockDoubleRing(originItem.x, originItem.y);
      juice.floatText(originItem.x, originItem.y - 26, `🐉 盘龙金雷 +${pts}!`, '#FDE047', 24);
      return;
    }

    let prevX = originItem.x;
    let prevY = originItem.y;
    let chainedCount = 0;

    for (let i = 0; i < targets.length; i++) {
      const tgt = targets[i];
      dragonArcs.push({
        x1: prevX,
        y1: prevY,
        x2: tgt.x,
        y2: tgt.y,
        life: 0.36,
        maxLife: 0.36,
      });
      prevX = tgt.x;
      prevY = tgt.y;
      chainedCount++;

      if (tgt.type === 'phoenix_king') {
        tgt.hitCooldown = 0;
        hitPhoenixKing(tgt, 0);
        if (!tgt.sliced) {
          tgt.hitCooldown = 0;
          hitPhoenixKing(tgt, 0.8);
        }
      } else {
        sliceItem(tgt, 0.4, true);
      }
    }

    const chainBonus = scalePts(88 * chainedCount);
    addScore(chainBonus);
    audio.play('combo', 0.88, 1.24);
    audio.play('firework', 0.88, 1.08);
    juice.hitStop(0.038);
    juice.flash('#FEF08A', 0.22, 0.08);
    juice.punch(13, 0, -1, 0.026);
    juice.floatText(
      width * 0.5,
      Math.max(130, originItem.y - 34),
      `🐉 盘龙连锁引爆×${chainedCount}! +${chainBonus}`,
      '#FEF08A',
      25
    );
  }

  function hitPhoenixKing(it, slashAngle) {
    if (it.sliced || it.hitCooldown > 0) return;
    it.hitCooldown = 0.085;
    it.hp = Math.max(0, it.hp - 1);
    it.slashesDone++;
    it.hitFlash = 1.0;
    it.hitSquash = 1.0;
    it.vy = Math.min(it.vy, 55) - 26;

    juice.slash(it.x, it.y, slashAngle, it.r * 3.1, '#FDE047', 8, true);
    juice.punch(7, Math.cos(slashAngle), Math.sin(slashAngle), 0.016);

    if (it.hp > 0) {
      const pts = scalePts(75);
      addScore(pts);
      slicedCount++;
      incrementCombo(1);
      eggyCheerBoost = Math.min(1.6, eggyCheerBoost + 0.4);

      const pitch = Math.min(1.72, 0.98 + it.slashesDone * 0.1);
      audio.play('slice', 0.8, pitch);
      audio.play('combo', 0.74, pitch);
      juice.burst(it.x, it.y, 16, ['#FDE047', '#F472B6', '#38BDF8', '#FFFBEB'], 300, 6.5);
      juice.ring(it.x, it.y, 86, '#FDE047');
      juice.floatText(
        it.x + (Math.random() - 0.5) * 48,
        it.y - 30,
        `凤凰连斩! +${pts}`,
        '#FDE047',
        23
      );
      return;
    }

    it.sliced = true;
    phoenixDefeated++;
    slicedCount++;
    incrementCombo(3);
    const killPts = scalePts(420);
    addScore(killPts);
    eggyCheerBoost = 2.0;

    audio.play('slam', 0.88, 0.96);
    audio.play('firework', 0.92, 1.02);
    audio.play('win', 0.88, 1.06);

    juice.hitStop(0.05);
    juice.flash('#FDE047', 0.28, 0.10);
    juice.punch(18, 0, -1, 0.035);
    juice.burst(it.x, it.y, 44, ['#FDE047', '#F472B6', '#38BDF8', '#6EE7B7', '#FFFBEB'], 420, 8.5);
    juice.ring(it.x, it.y, 185, '#FDE047');
    juice.ring(it.x, it.y, 130, '#F472B6');

    spawnPhoenixTripleMeteorShower(it.x, it.y);

    for (let k = 0; k < 4; k++) {
      const ang = slashAngle + (k * Math.PI) / 2;
      halves.push({
        color: k % 2 === 0 ? '#FFD43B' : '#EC4899',
        x: it.x + Math.cos(ang) * 18,
        y: it.y + Math.sin(ang) * 18,
        vx: Math.cos(ang) * 210,
        vy: Math.sin(ang) * 190 - 90,
        rot: ang,
        vrot: (k % 2 === 0 ? 1 : -1) * 9,
        r: 26,
        side: k % 2 === 0 ? 1 : -1,
        life: 0.9,
      });
    }

    juice.floatText(width * 0.5, Math.max(135, it.y - 36), `👑 凤凰礼花皇满贯 +${killPts}!`, '#FDE047', 26);
  }

  function sliceItem(it, slashAngle, fromChain = false) {
    if (it.sliced) return;
    if (it.type === 'phoenix_king') {
      hitPhoenixKing(it, slashAngle);
      return;
    }

    it.sliced = true;

    if (it.type === 'fish') {
      combo = 0;
      nextComboHealAt = 25;
      swipeHits = 0;
      eggyRecoil = 0.85;
      audio.play('fish_slap', 0.86);
      audio.play('fail', 0.68);
      juice.hitStop(0.042);
      juice.flash('#FB7185', 0.24, 0.10);
      juice.punch(13, 0, 1, 0.025);
      juice.burst(it.x, it.y, 20, ['#84CC16', '#FB7185', '#D9F99D'], 260, 7.5);

      if (hurtInvuln <= 0) {
        lives = Math.max(0, lives - 1);
        hurtInvuln = 0.6;
        heartFlashTimer = 0.65;
        if (lives <= 0) {
          juice.floatText(it.x, it.y - 18, '💔 3颗福心耗尽 · 烟花秀收官!', '#FB7185', 22);
          defeated = true;
          phase = 'over';
          slicing = false;
          lastPt = null;
          finaleDrumActive = false;
          progress.score = score;
        } else {
          juice.floatText(it.x, it.y - 18, `💥 误切臭咸鱼! ❤️福心 -1 (剩${lives})`, '#FB7185', 21);
        }
      } else {
        juice.floatText(it.x, it.y - 18, '🐟 余波护体免伤!', '#BEF264', 19);
      }
      return;
    }

    slicedCount++;
    incrementCombo(1);
    if (!fromChain) {
      swipeHits++;
      swipeWindow = 0.2;
      swipeLastPos = { x: it.x, y: it.y };
    }
    eggyCheerBoost = Math.min(1.5, eggyCheerBoost + 0.5);

    // Razor Blade Slash Game-Feel on EVERY normal firework slice!
    juice.slash(it.x, it.y, slashAngle, it.r * 3.2, '#FFFBEB', 7, false);
    if (!fromChain) {
      juice.punch(5, Math.cos(slashAngle), Math.sin(slashAngle), 0.012);
    }

    const halfColorMap = {
      cracker: '#EF233C',
      lantern: '#F59E0B',
      peacock: '#06B6D4',
      eggy_mortar: '#C026D3',
      dragon_cannon: '#FDE047',
      fountain_box: '#EC4899',
    };
    const nx = Math.cos(slashAngle + Math.PI / 2);
    const ny = Math.sin(slashAngle + Math.PI / 2);
    for (const side of [-1, 1]) {
      halves.push({
        color: halfColorMap[it.type] || '#EF233C',
        x: it.x + nx * side * 9,
        y: it.y + ny * side * 9,
        vx: it.vx + nx * side * 140,
        vy: it.vy - 55 + ny * side * 75,
        rot: it.rot,
        vrot: side * 8.5,
        r: it.r * 0.65,
        side,
        life: 0.68,
      });
    }

    if (it.type === 'fountain_box') {
      // Activate 3.8s 礼花大喷泉 with ZERO 臭咸鱼!
      const pts = scalePts(168);
      addScore(pts);
      purgeAllFishHazards();
      fountainFrenzyTimer = 3.8;
      fountainSpawnTick = 0.04;
      eggyCheerBoost = 1.9;
      audio.play('win', 0.85, 1.12);
      audio.play('firework', 0.88, 1.08);
      juice.hitStop(0.042);
      juice.flash('#7DD3FC', 0.24, 0.09);
      juice.slash(it.x, it.y, slashAngle + 0.78, it.r * 3.8, '#FDE047', 8.5, true);
      juice.punch(12, Math.cos(slashAngle), Math.sin(slashAngle), 0.025);
      juice.ring(it.x, it.y, 138, '#38BDF8');
      juice.burst(it.x, it.y, 30, ['#38BDF8', '#F472B6', '#FDE047', '#FFFBEB'], 350, 7.2);
      spawnPeacockDoubleRing(it.x, it.y);
      juice.floatText(width * 0.5, Math.max(130, it.y - 24), '🎆 狂欢双喷泉! 3.8秒无限烟花雨!', '#7DD3FC', 23);
      return;
    }

    if (it.type === 'cracker') {
      const pts = scalePts(35);
      addScore(pts);
      if (!fromChain) {
        audio.playCombo('slice', Math.min(9, combo - 1), 0.66);
        audio.play('crack', 0.72, 0.96 + Math.random() * 0.22);
      }
      spawnRedGoldBurst(it.x, it.y);
      juice.burst(it.x, it.y, 14, ['#EF233C', '#FFD43B', '#FFF3BF'], 260, 5.8);
      if (!fromChain) juice.floatText(it.x, it.y - 16, `🧨 +${pts}`, '#FFF3BF', 21);
    } else if (it.type === 'lantern') {
      const pts = scalePts(55);
      addScore(pts);
      if (!fromChain) {
        audio.playCombo('coin', Math.min(9, combo - 1), 0.74);
        audio.play('crack', 0.65, 1.12);
      }
      spawnRedGoldBurst(it.x, it.y);
      juice.burst(it.x, it.y, 18, ['#FFD43B', '#FF922B', '#EF233C'], 280, 6.2);
      if (!fromChain) juice.floatText(it.x, it.y - 18, `🏮 +${pts}`, '#FFD43B', 22);
    } else if (it.type === 'peacock') {
      const pts = scalePts(90);
      addScore(pts);
      if (!fromChain) {
        audio.playCombo('slice', Math.min(9, combo - 1), 0.72);
        audio.play('firework', 0.78, 1.06);
      }
      juice.ring(it.x, it.y, 92, '#38BDF8');
      spawnPeacockDoubleRing(it.x, it.y);
      juice.burst(it.x, it.y, 20, ['#38BDF8', '#34D399', '#FDE047', '#F472B6'], 300, 6.5);
      if (!fromChain) juice.floatText(it.x, it.y - 18, `🎆 七彩牡丹 +${pts}`, '#7DD3FC', 23);
    } else if (it.type === 'eggy_mortar') {
      const pts = scalePts(135);
      addScore(pts);
      if (!fromChain) {
        audio.playCombo('slice', Math.min(9, combo - 1), 0.74);
        audio.play('firework', 0.82, 1.12);
        audio.play('giggle', 0.52, 1.08);
      }
      juice.ring(it.x, it.y, 102, '#E879F9');
      spawnEggyConstellation(it.x, it.y);
      juice.burst(it.x, it.y, 22, ['#E879F9', '#FF7EB6', '#FFD43B', '#FFFFFF'], 310, 6.8);
      if (!fromChain) juice.floatText(it.x, it.y - 20, `🥚 呆毛星座 +${pts}!`, '#F5D0FE', 23);
    } else if (it.type === 'dragon_cannon') {
      const pts = scalePts(175);
      addScore(pts);
      audio.play('slam', 0.80, 1.12);
      audio.play('firework', 0.85, 1.0);
      juice.ring(it.x, it.y, 120, '#FDE047');
      juice.burst(it.x, it.y, 26, ['#FDE047', '#F59E0B', '#FFFBEB'], 340, 7.2);
      if (!fromChain) {
        triggerDragonChainLightning(it);
      }
    }
  }

  function flushSwipeCombo() {
    if (swipeHits >= 3) {
      const bonus = scalePts(swipeHits * 45);
      addScore(bonus);
      eggyCheerBoost = 1.6;
      audio.playCombo('combo', Math.min(9, swipeHits), 0.84);
      juice.punch(9, 0, -1, 0.018);
      juice.floatText(
        width * 0.5,
        Math.max(135, swipeLastPos.y - 30),
        `⚡ ${swipeHits}连切暴击! +${bonus}`,
        '#FFD43B',
        25
      );
    }
    swipeHits = 0;
  }

  function drawEvolvedBlade(ctx) {
    if (bladeTrail.length < 2) return;
    const tierLv = finaleDrumActive ? 5 : currentTierLv;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (let i = 1; i < bladeTrail.length; i++) {
      const p0 = bladeTrail[i - 1];
      const p1 = bladeTrail[i];
      const frac = Math.max(0, p1.life / 0.22);

      if (tierLv === 1) {
        ctx.strokeStyle = `rgba(255, 107, 35, ${frac * 0.72})`;
        ctx.lineWidth = 13 * frac;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 249, 219, ${frac})`;
        ctx.lineWidth = 5 * frac;
        ctx.stroke();
      } else if (tierLv === 2) {
        const dx = p1.x - p0.x;
        const dy = p1.y - p0.y;
        const len = Math.max(1, Math.hypot(dx, dy));
        const nx = (-dy / len) * 4.5 * frac;
        const ny = (dx / len) * 4.5 * frac;

        ctx.strokeStyle = `rgba(56, 189, 248, ${frac * 0.88})`;
        ctx.lineWidth = 7.5 * frac;
        ctx.beginPath();
        ctx.moveTo(p0.x + nx, p0.y + ny);
        ctx.lineTo(p1.x + nx, p1.y + ny);
        ctx.stroke();

        ctx.strokeStyle = `rgba(253, 224, 71, ${frac * 0.88})`;
        ctx.lineWidth = 7.5 * frac;
        ctx.beginPath();
        ctx.moveTo(p0.x - nx, p0.y - ny);
        ctx.lineTo(p1.x - nx, p1.y - ny);
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 255, 255, ${frac})`;
        ctx.lineWidth = 3.5 * frac;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      } else if (tierLv === 3) {
        ctx.strokeStyle = `rgba(192, 38, 211, ${frac * 0.78})`;
        ctx.lineWidth = 17 * frac;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 126, 182, ${frac * 0.92})`;
        ctx.lineWidth = 9.5 * frac;
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 255, 255, ${frac})`;
        ctx.lineWidth = 4 * frac;
        ctx.stroke();
      } else if (tierLv === 4) {
        ctx.strokeStyle = `rgba(245, 158, 11, ${frac * 0.65})`;
        ctx.lineWidth = 26 * frac;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();

        ctx.strokeStyle = `rgba(253, 224, 71, ${frac * 0.92})`;
        ctx.lineWidth = 14 * frac;
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 255, 255, ${frac})`;
        ctx.lineWidth = 5.5 * frac;
        ctx.stroke();
      } else {
        const hue = Math.round(((time * 320 + i * 18) % 360));
        ctx.strokeStyle = `hsla(${hue}, 95%, 62%, ${frac * 0.78})`;
        ctx.lineWidth = 28 * frac;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();

        ctx.strokeStyle = `hsla(${(hue + 90) % 360}, 95%, 72%, ${frac * 0.92})`;
        ctx.lineWidth = 14 * frac;
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 255, 255, ${frac})`;
        ctx.lineWidth = 6 * frac;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function spawnOpeningFireworks() {
    const specs = [
      { type: 'cracker', xFrac: 0.23, yFrac: 0.63, peakFrac: 0.30, vx: 14, r: 28, rot: -0.22, vrot: 2.1 },
      { type: 'lantern', xFrac: 0.50, yFrac: 0.56, peakFrac: 0.25, vx: 0, r: 29, rot: 0.12, vrot: -1.6 },
      { type: 'cracker', xFrac: 0.77, yFrac: 0.60, peakFrac: 0.28, vx: -14, r: 28, rot: 0.28, vrot: -2.2 },
    ];
    for (let i = 0; i < specs.length; i++) {
      const s = specs[i];
      const sy = height * s.yFrac;
      const climb = Math.max(130, sy - height * s.peakFrac);
      items.push({
        type: s.type,
        eggyId: 'yellow',
        x: width * s.xFrac,
        y: sy,
        vx: s.vx,
        vy: -Math.sqrt(2 * GRAVITY * climb),
        r: s.r,
        rot: s.rot,
        vrot: s.vrot,
        sliced: false,
      });
    }
  }

  function resetGame() {
    phase = 'play';
    defeated = false;
    lives = MAX_LIVES;
    hurtInvuln = 0;
    heartPopTimer = 0;
    heartFlashTimer = 0;
    nextComboHealAt = 25;

    nightWave = 1;
    climaxCount = 0;
    cycleTimer = 0;
    cycleScoreBase = 0;

    score = 0;
    progress.score = 0;
    goal.reset();
    currentTierLv = 1;
    auroraBlend = 0;
    combo = 0;
    maxCombo = 0;
    slicedCount = 0;
    phoenixDefeated = 0;

    fountainBoxSpawned = false;
    fountainFrenzyTimer = 0;
    fountainSpawnTick = 0;
    fountainSideToggle = 0;

    finaleDrumActive = false;
    finaleTimer = 0;
    finaleAftermathTimer = 0;
    finaleHits = 0;
    lastClimaxMaxHits = 0;
    finaleSpotlightBlend = 0;

    pendingLaunches.length = 0;
    items.length = 0;
    halves.length = 0;
    skyFireworks.length = 0;
    dragonArcs.length = 0;
    bladeTrail.length = 0;
    swipeHits = 0;
    swipeWindow = 0;
    spawnTimer = 0.90;
    phoenixCooldown = 0;
    eggyCheerBoost = 0;
    eggyRecoil = 0;
    blackPeek = { active: false, x: width * 0.5, timer: 0 };
    juice.clear();
    spawnOpeningFireworks();
  }

  return {
    playable() { return true; },
    layout(w, h) {
      const first = time === 0 && slicedCount === 0 && (items.length === 0 || w !== width || h !== height);
      width = w;
      height = h;
      if (first) resetGame();
    },
    restart() {
      resetGame();
    },
    update(dt) {
      const simDt = juice.consumeDt(dt);
      time += simDt;
      juice.update(dt);

      if (hurtInvuln > 0) hurtInvuln = Math.max(0, hurtInvuln - dt);
      if (heartPopTimer > 0) heartPopTimer = Math.max(0, heartPopTimer - dt);
      if (heartFlashTimer > 0) heartFlashTimer = Math.max(0, heartFlashTimer - dt);

      if (eggyCheerBoost > 0) eggyCheerBoost = Math.max(0, eggyCheerBoost - simDt * 2.2);
      if (eggyRecoil > 0) eggyRecoil = Math.max(0, eggyRecoil - simDt * 1.8);
      if (phoenixCooldown > 0) phoenixCooldown = Math.max(0, phoenixCooldown - simDt);
      if (blackPeek.active) {
        blackPeek.timer -= simDt;
        if (blackPeek.timer <= 0) blackPeek.active = false;
      }

      if (finaleAftermathTimer > 0) {
        finaleAftermathTimer = Math.max(0, finaleAftermathTimer - simDt);
      }

      const targetAurora = currentTierLv >= 5 ? 1 : (currentTierLv === 4 ? 0.25 : 0);
      auroraBlend += (targetAurora - auroraBlend) * Math.min(1, simDt * 2.4);

      const targetSpotlight = (finaleDrumActive || finaleAftermathTimer > 0) ? 1 : 0;
      finaleSpotlightBlend += (targetSpotlight - finaleSpotlightBlend) * Math.min(1, simDt * 5.0);

      for (let i = bladeTrail.length - 1; i >= 0; i--) {
        bladeTrail[i].life -= dt;
        if (bladeTrail[i].life <= 0) bladeTrail.splice(i, 1);
      }

      for (let i = dragonArcs.length - 1; i >= 0; i--) {
        dragonArcs[i].life -= simDt;
        if (dragonArcs[i].life <= 0) dragonArcs.splice(i, 1);
      }

      if (swipeWindow > 0) {
        swipeWindow -= simDt;
        if (swipeWindow <= 0) flushSwipeCombo();
      }

      for (let i = skyFireworks.length - 1; i >= 0; i--) {
        const fw = skyFireworks[i];
        fw.life -= simDt;
        if (fw.life <= 0) {
          skyFireworks.splice(i, 1);
          continue;
        }
        for (let k = 0; k < fw.sparks.length; k++) {
          const s = fw.sparks[k];
          s.x += s.vx * simDt;
          s.y += s.vy * simDt;
          s.vx *= 0.96;
          s.vy = s.vy * 0.96 + 68 * simDt;
        }
      }

      for (let i = halves.length - 1; i >= 0; i--) {
        const hf = halves[i];
        hf.life -= simDt;
        if (hf.life <= 0) {
          halves.splice(i, 1);
          continue;
        }
        hf.vy += GRAVITY * simDt;
        hf.x += hf.vx * simDt;
        hf.y += hf.vy * simDt;
        hf.rot += hf.vrot * simDt;
      }

      if (phase !== 'play') return;

      // 1. Active Periodic 4.5s `👑 万响聚宝礼花皇` Infinite-Slice Climax Drum!
      if (finaleDrumActive) {
        finaleTimer = Math.max(0, finaleTimer - simDt);

        if (finaleDrum.hitCooldown > 0) finaleDrum.hitCooldown = Math.max(0, finaleDrum.hitCooldown - dt);
        if (finaleDrum.hitFlash > 0) finaleDrum.hitFlash = Math.max(0, finaleDrum.hitFlash - dt * 8);
        if (finaleDrum.hitSquash > 0) finaleDrum.hitSquash = Math.max(0, finaleDrum.hitSquash - dt * 7);
        if (finaleDrum.comboPop > 0) finaleDrum.comboPop = Math.max(0, finaleDrum.comboPop - dt * 6.5);

        const targetX = width * 0.5 + Math.sin(time * 2.5) * 24;
        const targetY = height * 0.45 + Math.cos(time * 3.1) * 11;
        finaleDrum.x += (targetX - finaleDrum.x) * Math.min(1, simDt * 11);
        finaleDrum.y += (targetY - finaleDrum.y) * Math.min(1, simDt * 11);

        // Let any remaining non-fish background fireworks finish flying cleanly
        for (let i = items.length - 1; i >= 0; i--) {
          const it = items[i];
          it.vy += GRAVITY * simDt;
          it.x += it.vx * simDt;
          it.y += it.vy * simDt;
          it.rot += it.vrot * simDt;
          if (it.sliced || it.y > height + 90) items.splice(i, 1);
        }

        if (finaleTimer <= 0) {
          detonateFinaleDrum();
        }
        return;
      }

      // 2. Endless Night-Sky Wave & Periodic Fountain / Climax Progression
      if (fountainFrenzyTimer <= 0) {
        cycleTimer += simDt;
      }

      const climaxScoreSpan = Math.round(CLIMAX_BASE_PTS * getNightMult());
      if (
        fountainFrenzyTimer <= 0 &&
        (cycleTimer >= CLIMAX_CYCLE_SEC || (cycleTimer >= 7.0 && score - cycleScoreBase >= climaxScoreSpan))
      ) {
        startFinaleClimax();
        return;
      }

      // Periodic Mid-Wave Sparkling 🎆 狂欢喷泉礼花盒 (~10.5s into wave)!
      if (
        !fountainBoxSpawned &&
        fountainFrenzyTimer <= 0 &&
        cycleTimer >= 10.5 &&
        score - cycleScoreBase < climaxScoreSpan * 0.82
      ) {
        spawnMidGameFountainBox();
      }

      // 3.8s Dual-Side Firework Fountain Frenzy (ZERO 臭咸鱼!)
      if (fountainFrenzyTimer > 0) {
        fountainFrenzyTimer = Math.max(0, fountainFrenzyTimer - simDt);
        fountainSpawnTick -= simDt;
        if (fountainSpawnTick <= 0) {
          fountainSpawnTick = 0.22;
          launchFountainStreamFirework();
          if (Math.random() < 0.55) launchFountainStreamFirework();
        }
      } else {
        for (let i = pendingLaunches.length - 1; i >= 0; i--) {
          const p = pendingLaunches[i];
          p.delay -= simDt;
          if (p.delay <= 0) {
            pendingLaunches.splice(i, 1);
            launchFromLane(p);
          }
        }

        spawnTimer -= simDt;
        if (spawnTimer <= 0 && pendingLaunches.length === 0) {
          scheduleStaggeredLaneWave();
          const paceSpeedup = Math.min(0.28, (nightWave - 1) * 0.05);
          spawnTimer = Math.max(0.76, 1.08 - paceSpeedup) + Math.random() * 0.30;
        }
      }

      for (let i = items.length - 1; i >= 0; i--) {
        const it = items[i];
        if (it.type === 'phoenix_king') {
          if (it.hitCooldown > 0) it.hitCooldown = Math.max(0, it.hitCooldown - simDt);
          if (it.hitFlash > 0) it.hitFlash = Math.max(0, it.hitFlash - simDt * 6);
          if (it.hitSquash > 0) it.hitSquash = Math.max(0, it.hitSquash - simDt * 5);

          const inSlowApex = it.y <= height * 0.56 || Math.abs(it.vy) < 240;
          const gScale = inSlowApex ? 0.36 : 0.76;
          it.vy += GRAVITY * gScale * simDt;
          it.x += it.vx * simDt;
          it.y += it.vy * simDt;
          it.rot += it.vrot * simDt;

          const pad = it.r + 16;
          if (it.x < pad) { it.x = pad; it.vx = Math.abs(it.vx) * 0.65; }
          if (it.x > width - pad) { it.x = width - pad; it.vx = -Math.abs(it.vx) * 0.65; }
          if (it.sliced || it.y > height + 120) items.splice(i, 1);
          continue;
        }

        const gMult = it.gScale || 1.0;
        it.vy += GRAVITY * gMult * simDt;
        it.x += it.vx * simDt;
        it.y += it.vy * simDt;
        it.rot += it.vrot * simDt;
        if (it.x < 30) { it.x = 30; it.vx = Math.abs(it.vx) * 0.75; }
        if (it.x > width - 30) { it.x = width - 30; it.vx = -Math.abs(it.vx) * 0.75; }
        if (it.sliced || it.y > height + 90) items.splice(i, 1);
      }
    },
    pointer(type, pt) {
      if (type === 'pointerdown') {
        audio.unlock();
        const hitSound = soundRect && hitRect(pt, soundRect);
        const hitCashOut = phase === 'play' && cashOutRect && hitRect(pt, cashOutRect);
        if (hitSound && (!hitCashOut || Math.abs(pt.y - hudRow1Y) <= Math.abs(pt.y - hudRow2Y))) {
          audio.toggleMute();
          audio.play('click', 0.6);
          return;
        }
        if (hitCashOut) {
          flushSwipeCombo();
          slicing = false;
          lastPt = null;
          finaleDrumActive = false;
          defeated = false;
          phase = 'over';
          progress.score = score;
          audio.play('win', 0.82, 1.08);
          return;
        }
        if (phase === 'over') {
          if (resultBtns.btnRect && hitRect(pt, resultBtns.btnRect)) {
            audio.play('click', 0.72);
            resetGame();
          }
          return;
        }

        slicing = true;
        lastPt = { x: pt.x, y: pt.y };
        bladeTrail.push({ x: pt.x, y: pt.y, life: 0.22 });

        // Tap-slice support on Colossal Finale Drum!
        if (finaleDrumActive) {
          const effR = finaleDrum.r + Math.min(20, finaleHits * 0.44);
          if (Math.hypot(pt.x - finaleDrum.x, pt.y - finaleDrum.y) <= effR + 36) {
            const tapAng = -0.65 + (finaleHits % 4) * 0.45;
            bladeTrail.push(
              { x: pt.x - Math.cos(tapAng) * 36, y: pt.y - Math.sin(tapAng) * 36, life: 0.22 },
              { x: pt.x + Math.cos(tapAng) * 36, y: pt.y + Math.sin(tapAng) * 36, life: 0.22 }
            );
            hitFinaleDrum(tapAng);
          }
        }

        const bladePad = EVO_TIERS[currentTierLv - 1].bladePad;
        let tappedFirework = false;
        for (let i = 0; i < items.length; i++) {
          const it = items[i];
          if (it.sliced) continue;
          const pad = it.type === 'fish'
            ? 6
            : (it.type === 'phoenix_king' || it.type === 'fountain_box' ? bladePad + 10 : Math.max(18, bladePad));
          const dist = Math.hypot(pt.x - it.x, pt.y - it.y);
          if (dist <= it.r + pad) {
            if (it.type !== 'fish' && !tappedFirework) {
              tappedFirework = true;
              bladeTrail.push(
                { x: it.x - 24, y: it.y + 18, life: 0.22 },
                { x: it.x, y: it.y, life: 0.22 },
                { x: it.x + 24, y: it.y - 18, life: 0.22 }
              );
            }
            sliceItem(it, -0.62, false);
          }
        }
      } else if (type === 'pointermove') {
        if (!slicing || phase !== 'play') return;
        const prev = lastPt || pt;
        const dx = pt.x - prev.x;
        const dy = pt.y - prev.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 3) {
          bladeTrail.push({ x: pt.x, y: pt.y, life: 0.22 });
          if (bladeTrail.length > 26) bladeTrail.shift();
          if (dist > 28 && time - lastSliceSfx > 0.15 && !finaleDrumActive) {
            lastSliceSfx = time;
            audio.play('slice', 0.36, 1.02 + currentTierLv * 0.06);
          }
          const angle = Math.atan2(dy, dx);

          // Unlimited rapid swipe-cuts across the Colossal Finale Drum!
          if (finaleDrumActive) {
            const effR = finaleDrum.r + Math.min(20, finaleHits * 0.44);
            if (segCircleHit(prev.x, prev.y, pt.x, pt.y, finaleDrum.x, finaleDrum.y, effR + 30)) {
              hitFinaleDrum(angle);
            }
          }

          const bladePad = EVO_TIERS[currentTierLv - 1].bladePad;
          for (let i = 0; i < items.length; i++) {
            const it = items[i];
            const pad = it.type === 'fish'
              ? 10
              : (it.type === 'phoenix_king' || it.type === 'fountain_box' ? bladePad + 8 : bladePad);
            if (!it.sliced && segCircleHit(prev.x, prev.y, pt.x, pt.y, it.x, it.y, it.r + pad)) {
              sliceItem(it, angle, false);
            }
          }
          lastPt = { x: pt.x, y: pt.y };
        }
      } else if (type === 'pointerup' || type === 'pointercancel') {
        if (slicing) flushSwipeCombo();
        slicing = false;
        lastPt = null;
      }
    },
    draw(ctx, w, h) {
      const safe = bridge.getSafeRect();
      const frenzy = phase === 'play' && (nightWave >= 2 || fountainFrenzyTimer > 0 || finaleDrumActive);
      const tier = EVO_TIERS[currentTierLv - 1];

      // 1. Offscreen-baked Night Sky (evolves into Aurora Night at Lv.5 & Golden-Crimson during Finale — 100% immune to C2D-06 & shake seams!)
      if (finaleSpotlightBlend > 0.5) {
        drawCachedBg(ctx, w, h, '#220309', '#9A3412', '#6B0A1A');
      } else if (currentTierLv >= 5) {
        drawCachedBg(ctx, w, h, '#1E0836', '#831843', '#4C1D95');
      } else if (frenzy) {
        drawCachedBg(ctx, w, h, '#28052A', '#75101E', '#5A0C22');
      } else {
        drawCachedBg(ctx, w, h, '#11041E', '#75101E', '#380720');
      }

      ctx.save();
      juice.applyShake(ctx, w, h);

      // Golden-Crimson Slow-Motion Spotlight Backdrop during Endgame Finale (opaque hex + globalAlpha -> zero CanvasGradient!)
      if (finaleSpotlightBlend > 0.02) {
        ctx.save();
        const maxSpan = Math.max(w, h);
        ctx.fillStyle = '#DC2626';
        ctx.globalAlpha = finaleSpotlightBlend * 0.18;
        ctx.beginPath();
        ctx.arc(finaleDrum.x, finaleDrum.y, maxSpan * 0.56, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FEF08A';
        ctx.globalAlpha = finaleSpotlightBlend * 0.24;
        ctx.beginPath();
        ctx.arc(finaleDrum.x, finaleDrum.y, maxSpan * 0.28, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Lv.5 Golden-Violet Aurora Borealis Ribbons
      if (auroraBlend > 0.02) {
        ctx.save();
        const auroraHex = ['#FDE047', '#C084FC', '#38BDF8'];
        const auroraAlphas = [0.19, 0.22, 0.16];
        for (let band = 0; band < 3; band++) {
          const baseY = safe.top + 88 + band * 36;
          ctx.fillStyle = auroraHex[band];
          ctx.globalAlpha = auroraBlend * auroraAlphas[band];
          ctx.beginPath();
          ctx.moveTo(0, baseY);
          for (let x = 0; x <= w; x += 32) {
            const wave = Math.sin(x * 0.018 + time * (1.4 + band * 0.4) + band) * 18;
            ctx.lineTo(x, baseY + wave);
          }
          ctx.lineTo(w, baseY + 38);
          ctx.lineTo(0, baseY + 38);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      // Twinkling stars
      ctx.save();
      ctx.fillStyle = '#FFF3BF';
      for (let i = 0; i < 26; i++) {
        const sx = (i * 83.7 + 15) % w;
        const sy = safe.top + 56 + ((i * 109.3) % Math.max(120, h * 0.55));
        ctx.globalAlpha = 0.22 + 0.58 * Math.abs(Math.sin(time * 2.4 + i));
        ctx.beginPath();
        ctx.arc(sx, sy, 1.3 + (i % 2), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 2. Luminous Upper-Sky Firework Blooms
      for (let i = 0; i < skyFireworks.length; i++) {
        const fw = skyFireworks[i];
        const a = Math.max(0, fw.life / fw.maxLife);
        ctx.save();
        ctx.globalAlpha = a * 0.88;
        for (let k = 0; k < fw.sparks.length; k++) {
          const s = fw.sparks[k];
          ctx.fillStyle = s.color;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.size * (0.4 + a * 0.7), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 2b. Twin Side Fountain Jets during 3.8s Fountain Frenzy!
      if (fountainFrenzyTimer > 0) {
        ctx.save();
        for (const sideX of [16, w - 16]) {
          const dir = sideX < w * 0.5 ? 1 : -1;
          ctx.save();
          ctx.translate(sideX, h * 0.76);
          drawOpaqueHalo(ctx, 70, 40, '#38BDF8', '#FEF08A', 0.22, 0.44);
          ctx.restore();

          for (let sp = 0; sp < 5; sp++) {
            const p = ((time * 3.5 + sp * 0.2) % 1);
            const sx = sideX + dir * p * 54;
            const sy = h * 0.76 - p * 74 + p * p * 26;
            ctx.fillStyle = sp % 2 === 0 ? '#FDE047' : '#7DD3FC';
            ctx.beginPath();
            ctx.arc(sx, sy, 4 * (1 - p * 0.5), 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }

      // 3. Rooftop Silhouette & Cheering Official Eggies at Bottom
      const roofY = h - 76;
      if (blackPeek.active && !finaleDrumActive) {
        const peekProg = Math.sin(Math.min(1, blackPeek.timer / 0.95) * Math.PI);
        const px = Math.max(54, Math.min(w - 54, blackPeek.x));
        drawSprite(ctx, assets.getEggy('black', 'look'), px, roofY + 18 - peekProg * 52, 74, 74, {
          rot: Math.sin(time * 14) * 0.12,
        });
      }

      ctx.save();
      ctx.fillStyle = '#2B040E';
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.lineTo(0, roofY + 12);
      ctx.quadraticCurveTo(w * 0.16, roofY - 10, w * 0.34, roofY + 14);
      ctx.quadraticCurveTo(w * 0.5, roofY - 16, w * 0.66, roofY + 14);
      ctx.quadraticCurveTo(w * 0.84, roofY - 10, w, roofY + 12);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,212,59,0.55)';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      for (let lane = 0; lane < 4; lane++) {
        const lx = w * LANE_FRACS[lane];
        ctx.fillStyle = '#7F0A17';
        roundRectPath(ctx, lx - 10, roofY - 3, 20, 10, 4);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,212,59,0.6)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }

      const cheerSpeed = finaleDrumActive ? 10.5 : 5.2;
      const cheerAmp = 7 + eggyCheerBoost * (finaleDrumActive ? 26 : 22);
      const recoilRot = eggyRecoil > 0 ? Math.sin(time * 32) * 0.25 : (finaleDrumActive ? Math.sin(time * 14) * 0.10 : 0);
      drawSprite(ctx, assets.getEggy('yellow', 'pose'), w * 0.22, h - 40 - Math.abs(Math.sin(time * cheerSpeed)) * cheerAmp * 0.8, 74, 74, { rot: recoilRot });
      drawSprite(ctx, assets.getEggy('red', 'pose'), w * 0.50, h - 44 - Math.abs(Math.sin(time * cheerSpeed + 1.1)) * cheerAmp, 88, 88, { rot: -recoilRot });
      drawSprite(ctx, assets.getEggy('pink', 'pose'), w * 0.78, h - 40 - Math.abs(Math.sin(time * cheerSpeed + 2.2)) * cheerAmp * 0.8, 74, 74, { rot: recoilRot });
      ctx.restore();

      // 4. Sliced Tumbling Halves
      for (let i = 0; i < halves.length; i++) {
        const hf = halves[i];
        ctx.save();
        ctx.globalAlpha = Math.max(0, hf.life / 0.68);
        ctx.translate(hf.x, hf.y);
        ctx.rotate(hf.rot);
        ctx.fillStyle = hf.color;
        ctx.beginPath();
        ctx.arc(0, 0, hf.r, hf.side < 0 ? Math.PI * 0.5 : -Math.PI * 0.5, hf.side < 0 ? Math.PI * 1.5 : Math.PI * 0.5);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#FFD43B';
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.restore();
      }

      // 5. Lv.4 Golden Dragon Chain-Lightning Arcs!
      for (let i = 0; i < dragonArcs.length; i++) {
        const arc = dragonArcs[i];
        const a = Math.max(0, arc.life / arc.maxLife);
        const mx = (arc.x1 + arc.x2) * 0.5 + (Math.random() - 0.5) * 26;
        const my = (arc.y1 + arc.y2) * 0.5 + (Math.random() - 0.5) * 26;
        ctx.save();
        ctx.globalAlpha = a;
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 9 * a;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(arc.x1, arc.y1);
        ctx.lineTo(mx, my);
        ctx.lineTo(arc.x2, arc.y2);
        ctx.stroke();

        ctx.strokeStyle = '#FFFBEB';
        ctx.lineWidth = 3.5 * a;
        ctx.stroke();
        ctx.restore();
      }

      // 6. Active Sliceable Fireworks across Lanes
      const fishImg = assets.getProp('prop_fish');
      const yellowEggy = assets.getEggy('yellow', 'pose');
      const redEggy = assets.getEggy('red', 'pose');
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        if (it.sliced) continue;
        if (it.type === 'phoenix_king') {
          drawPhoenixKingDrum(ctx, it, time, yellowEggy);
        } else if (it.type === 'fountain_box') {
          drawFountainBoxItem(ctx, it, time);
        } else if (it.type === 'cracker') {
          drawFirecrackerItem(ctx, it.x, it.y, it.r, it.rot);
        } else if (it.type === 'lantern') {
          drawRedLanternItem(ctx, it.x, it.y, it.r, it.rot);
        } else if (it.type === 'peacock') {
          drawPeacockOrbItem(ctx, it.x, it.y, it.r, it.rot, time);
        } else if (it.type === 'eggy_mortar') {
          drawEggyMortarItem(ctx, it.x, it.y, it.r, it.rot, assets.getEggy(it.eggyId || 'pink', 'pose'));
        } else if (it.type === 'dragon_cannon') {
          drawDragonCannonItem(ctx, it.x, it.y, it.r, it.rot, time);
        } else if (it.type === 'fish') {
          ctx.save();
          ctx.strokeStyle = 'rgba(163,230,53,0.78)';
          ctx.lineWidth = 2.6;
          ctx.setLineDash([5, 5]);
          ctx.beginPath();
          ctx.arc(it.x, it.y, it.r + 5, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          drawSprite(ctx, fishImg, it.x, it.y, it.r * 2.25, it.r * 2.25, { rot: it.rot });
          ctx.restore();
        }
      }

      // 6a. PERIODIC CLIMAX DRUM (`👑 万响聚宝礼花皇`)!
      if (finaleDrumActive) {
        drawColossalFinaleDrum(ctx, finaleDrum, finaleHits, finaleTimer, time, redEggy, getNightMult());
      }

      // 6b. Instant Visual Swipe Cue (until first slice!)
      if (slicedCount === 0 && phase === 'play' && !finaleDrumActive) {
        const p0x = w * 0.16;
        const p0y = h * 0.62;
        const p1x = w * 0.49;
        const p1y = h * 0.37;
        const p2x = w * 0.84;
        const p2y = h * 0.47;
        const qPt = (u) => {
          const om = 1 - u;
          return {
            x: om * om * p0x + 2 * om * u * p1x + u * u * p2x,
            y: om * om * p0y + 2 * om * u * p1y + u * u * p2y,
          };
        };

        ctx.save();
        ctx.strokeStyle = 'rgba(255, 224, 102, 0.34)';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([7, 7]);
        ctx.beginPath();
        ctx.moveTo(p0x, p0y);
        ctx.quadraticCurveTo(p1x, p1y, p2x, p2y);
        ctx.stroke();
        ctx.setLineDash([]);

        const sweep = (time * 0.92) % 1;
        const uStart = Math.max(0, sweep - 0.44);
        const uEnd = Math.min(1, sweep + 0.04);
        const steps = 14;
        ctx.lineCap = 'round';
        for (let s = 1; s <= steps; s++) {
          const ua = uStart + ((uEnd - uStart) * (s - 1)) / steps;
          const ub = uStart + ((uEnd - uStart) * s) / steps;
          const pa = qPt(ua);
          const pb = qPt(ub);
          const frac = s / steps;

          ctx.strokeStyle = `rgba(245, 158, 11, ${frac * 0.72})`;
          ctx.lineWidth = 17 * frac;
          ctx.beginPath();
          ctx.moveTo(pa.x, pa.y);
          ctx.lineTo(pb.x, pb.y);
          ctx.stroke();

          ctx.strokeStyle = `rgba(253, 224, 71, ${frac * 0.96})`;
          ctx.lineWidth = 9.5 * frac;
          ctx.stroke();

          ctx.strokeStyle = `rgba(255, 255, 255, ${frac})`;
          ctx.lineWidth = 3.8 * frac;
          ctx.stroke();
        }

        const tip = qPt(uEnd);
        ctx.fillStyle = '#FFFBEB';
        ctx.beginPath();
        ctx.arc(tip.x, tip.y, 6.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.font = '26px "PingFang SC", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('👆', tip.x + 6, tip.y + 18);

        const cuePulse = 1 + Math.sin(time * 7.5) * 0.045;
        ctx.translate(w * 0.5, Math.min(roofY - 34, h * 0.68));
        ctx.scale(cuePulse, cuePulse);
        drawBadge(ctx, 0, 0, '👆 划过烟花 · 切爆漫天礼花!', {
          bg: 'rgba(138, 12, 24, 0.92)',
          color: '#FEF08A',
          border: '#FFD43B',
          fontSize: 14,
          padX: 14,
          h: 31,
        });
        ctx.restore();
      }

      // 7. Tier-Evolved Blade Ribbon Trail!
      drawEvolvedBlade(ctx);

      juice.draw(ctx);
      ctx.restore();

      // 8. CAPSULE-SAFE 2-ROW ENDLESS HUD
      // Row 1: 🎆 分数 | 🔥 Lv.X · 第N夜×M | ❤️❤️❤️ 福心 | 🔊
      const hudY = safe.top + 18;
      const hudH = 30;
      hudRow1Y = hudY;
      const row1Right = Math.min(safe.right, bridge.getRightSafeX(hudY, 6));
      const nightMult = getNightMult();

      const scoreX = safe.left;
      const scoreW = 86;
      ctx.save();
      ctx.fillStyle = 'rgba(20, 5, 31, 0.82)';
      roundRectPath(ctx, scoreX, hudY - hudH * 0.5, scoreW, hudH, 15);
      ctx.fill();
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.fillStyle = '#FFD43B';
      ctx.font = '900 14.5px "PingFang SC", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`🎆 ${score}`, scoreX + scoreW * 0.5, hudY + 0.5, scoreW - 10);

      soundRect = drawSoundButton(ctx, row1Right - 18, hudY, audio.muted);

      const heartW = 74;
      const heartX = row1Right - 40 - heartW;
      const heartScale = heartPopTimer > 0 ? 1 + Math.sin(heartPopTimer * Math.PI) * 0.12 : 1;
      ctx.save();
      ctx.translate(heartX + heartW * 0.5, hudY);
      ctx.scale(heartScale, heartScale);
      ctx.fillStyle = heartFlashTimer > 0
        ? 'rgba(225, 29, 72, 0.92)'
        : (lives <= 1 ? 'rgba(153, 27, 27, 0.88)' : 'rgba(20, 5, 31, 0.82)');
      roundRectPath(ctx, -heartW * 0.5, -hudH * 0.5, heartW, hudH, 15);
      ctx.fill();
      ctx.strokeStyle = lives <= 1 ? '#FB7185' : '#FDA4AF';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      let heartsStr = '';
      for (let i = 0; i < MAX_LIVES; i++) {
        heartsStr += i < lives ? '❤️' : '🖤';
      }
      ctx.fillStyle = '#FFFBEB';
      ctx.font = '900 13px "PingFang SC", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(heartsStr, 0, 0.5, heartW - 6);
      ctx.restore();

      const evoX = scoreX + scoreW + 5;
      const evoW = Math.max(82, heartX - 5 - evoX);
      const climaxSpan = Math.max(1, Math.round(CLIMAX_BASE_PTS * nightMult));
      const cycleRatio = finaleDrumActive
        ? 1
        : Math.max(
            Math.min(1, cycleTimer / CLIMAX_CYCLE_SEC),
            Math.min(1, Math.max(0, score - cycleScoreBase) / climaxSpan)
          );

      ctx.fillStyle = 'rgba(24, 6, 36, 0.84)';
      roundRectPath(ctx, evoX, hudY - hudH * 0.5, evoW, hudH, 15);
      ctx.fill();

      if (cycleRatio > 0.02) {
        const fw = Math.max(14, (evoW - 4) * cycleRatio);
        ctx.save();
        ctx.globalAlpha = 0.46;
        ctx.fillStyle = tier.barStart;
        roundRectPath(ctx, evoX + 2, hudY - hudH * 0.5 + 2, fw, hudH - 4, 13);
        ctx.fill();
        ctx.fillStyle = tier.barEnd;
        roundRectPath(ctx, evoX + 2, hudY - hudH * 0.5 + 2, fw, Math.max(9, (hudH - 4) * 0.52), 10);
        ctx.fill();
        ctx.restore();
      }

      ctx.strokeStyle = tier.accent;
      ctx.lineWidth = 1.8;
      roundRectPath(ctx, evoX, hudY - hudH * 0.5, evoW, hudH, 15);
      ctx.stroke();

      ctx.fillStyle = '#FFFBEB';
      ctx.font = '900 11.5px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      const waveText = nightWave >= 2
        ? `🌙第${nightWave}夜×${nightMult.toFixed(1)}·Lv.${tier.lv}`
        : `🔥Lv.${tier.lv} ${tier.shortName}`;
      ctx.fillText(waveText, evoX + evoW * 0.5, hudY + 0.5, evoW - 10);
      ctx.restore();

      // Row 2: Zeigarnik Milestone Bar + Voluntary Cash-Out Pill (`🏆结算`)
      const row2Y = safe.top + 48;
      hudRow2Y = row2Y;
      const row2Right = Math.min(safe.right, bridge.getRightSafeX(row2Y, 6));
      const cashW = 78;
      const cashCx = row2Right - cashW * 0.5;
      cashOutRect = phase === 'play'
        ? drawCashOutChip(ctx, cashCx, row2Y, '🏆结算', { w: cashW, h: 26 })
        : null;

      const zLeft = safe.left;
      const zRight = cashCx - cashW * 0.5 - 8;
      const zW = Math.max(128, zRight - zLeft);
      drawZeigarnikBar(ctx, zLeft + zW * 0.5, row2Y, goal, score, {
        w: zW,
        h: 22,
        fill: '#FACC15',
        fillHot: '#F472B6',
      });

      // 8b. Top Climax / Fountain Frenzy Callout Banner right under Row 2!
      if (finaleDrumActive && phase === 'play') {
        const pulse = 1 + Math.sin(time * 12) * 0.04;
        ctx.save();
        ctx.translate(w * 0.5, safe.top + 79);
        ctx.scale(pulse, pulse);
        drawBadge(ctx, 0, 0, `👑 第${nightWave}夜礼花皇狂暴! 狂划升入第${nightWave + 1}夜!`, {
          bg: 'rgba(185, 28, 28, 0.94)',
          color: '#FEF08A',
          border: '#FFFBEB',
          fontSize: 13.5,
          padX: 13,
          h: 28,
          maxWidth: w - 24,
        });
        ctx.restore();
      } else if (fountainFrenzyTimer > 0 && phase === 'play') {
        drawBadge(ctx, w * 0.5, safe.top + 78, `🎆 狂欢双喷泉 ${fountainFrenzyTimer.toFixed(1)}s · 零咸鱼爽切!`, {
          bg: 'rgba(3, 105, 161, 0.92)',
          color: '#FEF08A',
          border: '#7DD3FC',
          fontSize: 13,
          padX: 12,
          h: 26,
          maxWidth: w - 24,
        });
      }

      // 9. Result Card
      if (phase === 'over') {
        const snap = goal.getSnapshot(score);
        const climaxNote = lastClimaxMaxHits > 0 ? ` · 礼花皇连斩 ×${lastClimaxMaxHits}` : '';
        resultBtns = drawResultCard(ctx, w, h, {
          title: defeated ? '福心燃尽 · 烟花秀收官' : '无尽烟花秀 · 荣耀结算',
          scoreText: `${score.toLocaleString()} 分`,
          badge: `${snap.currentRank} · 第${nightWave}夜(×${nightMult.toFixed(1)})`,
          subtitle: `最高连切 ×${maxCombo}${climaxNote} · 绽放 ${slicedCount} 发`,
          img: assets.getEggy('red', 'pose'),
          accent: '#FFD43B',
          btnLabel: '再放一场无尽烟花!',
        });
      }
    },
    cancel() {
      slicing = false;
      lastPt = null;
    },
  };
}
