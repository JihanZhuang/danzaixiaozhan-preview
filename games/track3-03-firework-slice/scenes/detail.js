import { createAssetBank } from '../../../shared/assets.js';
import { createAudio } from '../../../shared/audio.js';
import {
  createJuice,
  drawBadge,
  drawResultCard,
  drawSoundButton,
  drawSprite,
  hitRect,
  roundRectPath,
} from '../../../shared/canvas-ui.js';

const GAME_DURATION = 45;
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

function drawRedLanternItem(ctx, x, y, r, rot) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot * 0.45);
  const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, r * 1.45);
  glow.addColorStop(0, 'rgba(255, 180, 70, 0.65)');
  glow.addColorStop(1, 'rgba(239, 35, 60, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.45, 0, Math.PI * 2);
  ctx.fill();

  const g = ctx.createRadialGradient(-r * 0.25, -r * 0.2, 3, 0, 0, r);
  g.addColorStop(0, '#FF8787');
  g.addColorStop(0.55, '#E03131');
  g.addColorStop(1, '#8C0B17');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.05, r * 0.90, 0, 0, Math.PI * 2);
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

  const glow = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.55);
  glow.addColorStop(0, 'rgba(56, 189, 248, 0.68)');
  glow.addColorStop(0.6, 'rgba(52, 211, 153, 0.25)');
  glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.55, 0, Math.PI * 2);
  ctx.fill();

  const g = ctx.createRadialGradient(-r * 0.28, -r * 0.28, 3, 0, 0, r);
  g.addColorStop(0, '#E0F2FE');
  g.addColorStop(0.38, '#06B6D4');
  g.addColorStop(0.76, '#0F766E');
  g.addColorStop(1, '#1E1B4B');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FDE047';
  ctx.lineWidth = 2.8;
  ctx.stroke();

  // Peacock feather eye petals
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

// Lv.3 Item: 🥚 飞天蛋仔礼花筒 (decorated with Official Eggy sprite!)
function drawEggyMortarItem(ctx, x, y, r, rot, eggyImg) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot * 0.35);

  const glow = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.55);
  glow.addColorStop(0, 'rgba(232, 121, 249, 0.65)');
  glow.addColorStop(1, 'rgba(168, 85, 247, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.55, 0, Math.PI * 2);
  ctx.fill();

  // Festive violet-gold firework cylinder tube
  const tg = ctx.createLinearGradient(-r * 0.78, 0, r * 0.78, 0);
  tg.addColorStop(0, '#6B21A8');
  tg.addColorStop(0.5, '#C026D3');
  tg.addColorStop(1, '#581C87');
  ctx.fillStyle = tg;
  roundRectPath(ctx, -r * 0.76, -r * 0.96, r * 1.52, r * 1.92, 12);
  ctx.fill();
  ctx.strokeStyle = '#FFD43B';
  ctx.lineWidth = 2.8;
  ctx.stroke();

  // Gold top & bottom rims
  ctx.fillStyle = '#FFD43B';
  roundRectPath(ctx, -r * 0.84, -r * 1.02, r * 1.68, 7, 3.5);
  ctx.fill();
  roundRectPath(ctx, -r * 0.84, r * 0.86, r * 1.68, 7, 3.5);
  ctx.fill();

  // Official Eggy sprite emblem on the mortar tube!
  if (eggyImg) {
    drawSprite(ctx, eggyImg, 0, 0, r * 1.38, r * 1.38);
  }

  // Sparkling top fuse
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

  // Pulsing electric dragon aura
  const aura = ctx.createRadialGradient(0, 0, r * 0.3, 0, 0, r * 1.75);
  aura.addColorStop(0, 'rgba(254, 240, 138, 0.85)');
  aura.addColorStop(0.55, 'rgba(245, 158, 11, 0.38)');
  aura.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.75, 0, Math.PI * 2);
  ctx.fill();

  // Orbiting lightning-gold dragon ring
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
  ctx.fillStyle = dg;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FFFBEB';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Mini golden ingot crown on top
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

// Lv.5 Mega Item: 👑 巨型慢动作凤凰金蛋礼花皇
function drawPhoenixKingDrum(ctx, it, time, eggyImg) {
  const { x, y, r, rot, hp, maxHp, hitFlash = 0, hitSquash = 0 } = it;
  const sq = hitSquash > 0 ? Math.sin(hitSquash * Math.PI) * 0.16 : 0;

  ctx.save();
  ctx.translate(x, y);

  // Rainbow phoenix sunburst aura
  const aura = ctx.createRadialGradient(0, 0, r * 0.35, 0, 0, r * 1.85);
  aura.addColorStop(0, 'rgba(255, 251, 235, 0.90)');
  aura.addColorStop(0.45, 'rgba(244, 114, 182, 0.48)');
  aura.addColorStop(0.75, 'rgba(56, 189, 248, 0.28)');
  aura.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.85, 0, Math.PI * 2);
  ctx.fill();

  // Flapping golden phoenix wing plumes on left & right!
  const flap = Math.sin(time * 7) * 0.16;
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.scale(s, 1);
    ctx.rotate(flap);
    const wg = ctx.createLinearGradient(r * 0.6, 0, r * 1.55, -r * 0.5);
    wg.addColorStop(0, '#FFD43B');
    wg.addColorStop(0.6, '#FB7185');
    wg.addColorStop(1, '#38BDF8');
    ctx.fillStyle = wg;
    ctx.beginPath();
    ctx.moveTo(r * 0.72, -6);
    ctx.quadraticCurveTo(r * 1.48, -r * 0.68, r * 1.56, -r * 0.14);
    ctx.quadraticCurveTo(r * 1.28, r * 0.26, r * 0.72, 12);
    ctx.closePath();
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
  ctx.fillStyle = dg;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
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

  // Circular HP gauge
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
  const GRAVITY = 820;

  let width = 390;
  let height = 720;
  let time = 0;

  let phase = 'play';
  let timeLeft = GAME_DURATION;
  let score = 0;
  let currentTierLv = 1;
  let auroraBlend = 0; // Smooth transition to Lv.5 Golden-Violet Aurora Night
  let combo = 0;
  let maxCombo = 0;
  let slicedCount = 0;
  let phoenixDefeated = 0;

  let soundRect = null;
  let resultBtns = { btnRect: null, extraRect: null };

  let slicing = false;
  let lastPt = null;
  const bladeTrail = [];
  let swipeHits = 0;
  let swipeWindow = 0;
  let swipeLastPos = { x: 195, y: 320 };
  let lastSliceSfx = 0;

  let spawnTimer = 0.45;
  const pendingLaunches = []; // staggered lane launches so items NEVER overlap!
  const items = [];
  const halves = [];
  const skyFireworks = []; // Pure luminous upper-sky particle blooms (ZERO overlapping text!)
  const dragonArcs = []; // Lv.4 Golden Dragon Chain-Lightning arcs!

  let eggyCheerBoost = 0;
  let eggyRecoil = 0;
  let blackPeek = { active: false, x: 195, timer: 0 };
  let phoenixCooldown = 0;

  function clampSkyY(y) {
    const safe = bridge.getSafeRect();
    return Math.max(safe.top + 82, Math.min(height * 0.34, y - 35));
  }

  // Distinct Sky Firework Blooms per Evolution Tier (high in background, ZERO text overlap!)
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
    // Lv.3 Smiling 呆毛蛋仔烟花星座!
    const sx = Math.max(76, Math.min(width - 76, x));
    const sy = clampSkyY(y);
    const sparks = [];
    const sp = 135;

    // Plump Eggy silhouette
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
    // Iconic top 呆毛 antenna stem + glowing bulb!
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
    // Smiling (^ ^) eyes + rosy cheeks!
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
    // Lv.5 Triple-Ring Rainbow Meteor Shower!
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

  function checkTierEvolution(prevScore, newScore) {
    const prevTier = getTierForScore(prevScore);
    const nextTier = getTierForScore(newScore);
    currentTierLv = nextTier.lv;
    if (nextTier.lv > prevTier.lv) {
      eggyCheerBoost = 1.8;
      audio.play('win', 0.82, 1.0 + nextTier.lv * 0.04);
      audio.play('combo', 0.82, 1.15);
      juice.addShake(12);
      juice.ring(width * 0.5, height * 0.34, 150, nextTier.accent);
      juice.floatText(
        width * 0.5,
        height * 0.24,
        `🔥 进化 Lv.${nextTier.lv} · 解锁【${nextTier.name}】!`,
        nextTier.accent,
        22
      );
      if (nextTier.lv === 5 && !hasActivePhoenix()) {
        spawnPhoenixKingDrum();
      }
    }
  }

  function addScore(pts) {
    const prev = score;
    score += pts;
    progress.score = score;
    checkTierEvolution(prev, score);
  }

  function hasActivePhoenix() {
    return items.some((it) => it.type === 'phoenix_king' && !it.sliced);
  }

  function spawnPhoenixKingDrum() {
    phoenixCooldown = 7.5;
    audio.play('rocket', 0.82, 0.96);
    juice.addShake(10);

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

  function pickItemTypeForTier(tierLv, allowFish) {
    const r = Math.random();
    if (allowFish && r < 0.11) return 'fish';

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
    // Lv.5
    if (r < 0.30) return 'dragon_cannon';
    if (r < 0.68) return 'eggy_mortar';
    return 'peacock';
  }

  function scheduleStaggeredLaneWave() {
    const frenzy = timeLeft <= 10;
    const phoenixAlive = hasActivePhoenix();
    const tierLv = currentTierLv;

    // In Lv.5, regularly launch the majestic slow-mo Phoenix King Drum!
    if (tierLv >= 5 && !phoenixAlive && phoenixCooldown <= 0) {
      spawnPhoenixKingDrum();
    }

    // Shuffle 4 distinct horizontal lanes [0, 1, 2, 3] (spacing >= 0.23 * w!)
    const lanes = [0, 1, 2, 3];
    for (let i = lanes.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = lanes[i];
      lanes[i] = lanes[j];
      lanes[j] = tmp;
    }

    const waveCount = phoenixAlive
      ? 2
      : (frenzy || tierLv >= 4 ? (3 + (Math.random() < 0.55 ? 1 : 0)) : (2 + (Math.random() < 0.65 ? 1 : 0)));

    audio.play('rocket', frenzy ? 0.30 : 0.20, 0.98 + Math.random() * 0.20);

    let fishScheduled = false;
    const eggyVariants = ['yellow', 'pink', 'blue'];

    for (let i = 0; i < waveCount; i++) {
      const laneIdx = lanes[i];
      const allowFish = !phoenixAlive && !frenzy && !fishScheduled && tierLv <= 4 && (GAME_DURATION - timeLeft) > 3.5;
      const type = pickItemTypeForTier(tierLv, allowFish);
      if (type === 'fish') fishScheduled = true;

      pendingLaunches.push({
        delay: i * 0.16, // Staggered launch so items NEVER pile horizontally or vertically!
        laneIdx,
        type,
        eggyId: eggyVariants[(i + Math.floor(time * 3)) % eggyVariants.length],
        peakFrac: 0.21 + (i % 3) * 0.065 + Math.random() * 0.04,
      });
    }
  }

  function launchFromLane(spec) {
    const x = width * LANE_FRACS[spec.laneIdx] + (Math.random() - 0.5) * 10;
    const startY = height - 66;
    const targetPeakY = height * spec.peakFrac;
    const climb = Math.max(240, startY - targetPeakY);
    const vy = -Math.sqrt(2 * GRAVITY * climb);
    // Gentle lane-keeping horizontal drift so items stay separated in their own lane!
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
    // Automatically chain-slice & detonate ALL other non-fish fireworks currently on screen!
    const targets = [];
    for (let i = 0; i < items.length; i++) {
      const other = items[i];
      if (!other.sliced && other !== originItem && other.type !== 'fish') {
        targets.push(other);
      }
    }

    if (targets.length === 0) {
      // Bonus golden dragon sky burst even if solo!
      addScore(88);
      spawnPeacockDoubleRing(originItem.x, originItem.y);
      juice.floatText(originItem.x, originItem.y - 26, '🐉 盘龙金雷 +88!', '#FDE047', 24);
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
        // Deals massive 2-slash chain lightning strike to Phoenix King!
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

    const chainBonus = 88 * chainedCount;
    addScore(chainBonus);
    audio.play('combo', 0.88, 1.24);
    audio.play('firework', 0.88, 1.08);
    juice.addShake(15);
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

    if (it.hp > 0) {
      const pts = 75;
      addScore(pts);
      slicedCount++;
      combo++;
      maxCombo = Math.max(maxCombo, combo);
      eggyCheerBoost = Math.min(1.6, eggyCheerBoost + 0.4);

      const pitch = Math.min(1.72, 0.98 + it.slashesDone * 0.1);
      audio.play('slice', 0.8, pitch);
      audio.play('combo', 0.74, pitch);
      juice.addShake(7 + it.slashesDone);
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

    // Grand Phoenix Detonation -> Triple-Ring Rainbow Meteor Shower!
    it.sliced = true;
    phoenixDefeated++;
    slicedCount++;
    combo += 3;
    maxCombo = Math.max(maxCombo, combo);
    addScore(420);
    eggyCheerBoost = 2.0;

    audio.play('slam', 0.88, 0.96);
    audio.play('firework', 0.92, 1.02);
    audio.play('win', 0.88, 1.06);

    juice.addShake(22);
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

    juice.floatText(width * 0.5, Math.max(135, it.y - 36), '👑 凤凰礼花皇满贯 +420!', '#FDE047', 26);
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
      swipeHits = 0;
      score = Math.max(0, score - 40);
      progress.score = score;
      eggyRecoil = 0.7;
      audio.play('fish_slap', 0.84);
      audio.play('fail', 0.62);
      juice.addShake(13);
      juice.burst(it.x, it.y, 18, ['#84CC16', '#A855F7', '#D9F99D'], 250, 7.5);
      juice.floatText(it.x, it.y - 18, '🐟 臭咸鱼 -40', '#BEF264', 22);
      return;
    }

    slicedCount++;
    combo++;
    maxCombo = Math.max(maxCombo, combo);
    if (!fromChain) {
      swipeHits++;
      swipeWindow = 0.2;
      swipeLastPos = { x: it.x, y: it.y };
    }
    eggyCheerBoost = Math.min(1.5, eggyCheerBoost + 0.5);

    const halfColorMap = {
      cracker: '#EF233C',
      lantern: '#F59E0B',
      peacock: '#06B6D4',
      eggy_mortar: '#C026D3',
      dragon_cannon: '#FDE047',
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

    if (it.type === 'cracker') {
      addScore(35);
      if (!fromChain) {
        audio.play('slice', 0.65);
        audio.play('crack', 0.72, 0.96 + Math.random() * 0.22);
      }
      spawnRedGoldBurst(it.x, it.y);
      juice.burst(it.x, it.y, 14, ['#EF233C', '#FFD43B', '#FFF3BF'], 260, 5.8);
      if (!fromChain) juice.floatText(it.x, it.y - 16, '🧨 +35', '#FFF3BF', 21);
    } else if (it.type === 'lantern') {
      addScore(55);
      if (!fromChain) {
        audio.play('coin', 0.74, 1.08);
        audio.play('crack', 0.65, 1.12);
      }
      spawnRedGoldBurst(it.x, it.y);
      juice.burst(it.x, it.y, 18, ['#FFD43B', '#FF922B', '#EF233C'], 280, 6.2);
      if (!fromChain) juice.floatText(it.x, it.y - 18, '🏮 +55', '#FFD43B', 22);
    } else if (it.type === 'peacock') {
      addScore(90);
      if (!fromChain) audio.play('firework', 0.78, 1.06);
      juice.addShake(6);
      juice.ring(it.x, it.y, 92, '#38BDF8');
      spawnPeacockDoubleRing(it.x, it.y);
      juice.burst(it.x, it.y, 20, ['#38BDF8', '#34D399', '#FDE047', '#F472B6'], 300, 6.5);
      if (!fromChain) juice.floatText(it.x, it.y - 18, '🎆 七彩牡丹 +90', '#7DD3FC', 23);
    } else if (it.type === 'eggy_mortar') {
      addScore(135);
      if (!fromChain) {
        audio.play('firework', 0.82, 1.12);
        audio.play('giggle', 0.52, 1.08);
      }
      juice.addShake(8);
      juice.ring(it.x, it.y, 102, '#E879F9');
      spawnEggyConstellation(it.x, it.y);
      juice.burst(it.x, it.y, 22, ['#E879F9', '#FF7EB6', '#FFD43B', '#FFFFFF'], 310, 6.8);
      if (!fromChain) juice.floatText(it.x, it.y - 20, '🥚 呆毛星座 +135!', '#F5D0FE', 23);
    } else if (it.type === 'dragon_cannon') {
      addScore(175);
      audio.play('slam', 0.80, 1.12);
      audio.play('firework', 0.85, 1.0);
      juice.addShake(11);
      juice.ring(it.x, it.y, 120, '#FDE047');
      juice.burst(it.x, it.y, 26, ['#FDE047', '#F59E0B', '#FFFBEB'], 340, 7.2);
      if (!fromChain) {
        triggerDragonChainLightning(it);
      }
    }
  }

  function flushSwipeCombo() {
    if (swipeHits >= 3) {
      const bonus = swipeHits * 45;
      addScore(bonus);
      eggyCheerBoost = 1.6;
      audio.play('combo', 0.82, 1.16);
      juice.addShake(11);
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
    const tierLv = currentTierLv;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (let i = 1; i < bladeTrail.length; i++) {
      const p0 = bladeTrail[i - 1];
      const p1 = bladeTrail[i];
      const frac = Math.max(0, p1.life / 0.22);

      if (tierLv === 1) {
        // Lv.1 Flame Spark Blade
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
        // Lv.2 Cyan-Gold Dual Blade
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
        // Lv.3 Neon Violet-Pink Starlight Blade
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
        // Lv.4 Wide Golden Dragon-Flame Blade (+25% slice radius!)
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
        // Lv.5 🌈 七彩流光圣剑 (Rainbow Prismatic Holy Sword!)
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

  const skyCache = {
    ctx: null,
    key: '',
    normal: null,
    frenzy: null,
    lv5: null,
  };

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
    timeLeft = GAME_DURATION;
    score = 0;
    currentTierLv = 1;
    auroraBlend = 0;
    combo = 0;
    maxCombo = 0;
    slicedCount = 0;
    phoenixDefeated = 0;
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
      time += dt;
      juice.update(dt);

      if (eggyCheerBoost > 0) eggyCheerBoost = Math.max(0, eggyCheerBoost - dt * 2.2);
      if (eggyRecoil > 0) eggyRecoil = Math.max(0, eggyRecoil - dt * 1.8);
      if (phoenixCooldown > 0) phoenixCooldown = Math.max(0, phoenixCooldown - dt);
      if (blackPeek.active) {
        blackPeek.timer -= dt;
        if (blackPeek.timer <= 0) blackPeek.active = false;
      }

      // Smooth sky transition into Lv.5 Golden-Violet Aurora Night!
      const targetAurora = currentTierLv >= 5 ? 1 : (currentTierLv === 4 ? 0.25 : 0);
      auroraBlend += (targetAurora - auroraBlend) * Math.min(1, dt * 2.4);

      for (let i = bladeTrail.length - 1; i >= 0; i--) {
        bladeTrail[i].life -= dt;
        if (bladeTrail[i].life <= 0) bladeTrail.splice(i, 1);
      }

      for (let i = dragonArcs.length - 1; i >= 0; i--) {
        dragonArcs[i].life -= dt;
        if (dragonArcs[i].life <= 0) dragonArcs.splice(i, 1);
      }

      if (swipeWindow > 0) {
        swipeWindow -= dt;
        if (swipeWindow <= 0) flushSwipeCombo();
      }

      for (let i = skyFireworks.length - 1; i >= 0; i--) {
        const fw = skyFireworks[i];
        fw.life -= dt;
        if (fw.life <= 0) {
          skyFireworks.splice(i, 1);
          continue;
        }
        for (let k = 0; k < fw.sparks.length; k++) {
          const s = fw.sparks[k];
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          s.vx *= 0.96;
          s.vy = s.vy * 0.96 + 68 * dt;
        }
      }

      for (let i = halves.length - 1; i >= 0; i--) {
        const hf = halves[i];
        hf.life -= dt;
        if (hf.life <= 0) {
          halves.splice(i, 1);
          continue;
        }
        hf.vy += GRAVITY * dt;
        hf.x += hf.vx * dt;
        hf.y += hf.vy * dt;
        hf.rot += hf.vrot * dt;
      }

      if (phase !== 'play') return;

      timeLeft = Math.max(0, timeLeft - dt);
      if (timeLeft <= 0) {
        flushSwipeCombo();
        phase = 'over';
        progress.score = score;
        audio.play('win', 0.86);
        spawnPhoenixTripleMeteorShower(width * 0.32, height * 0.28);
        spawnEggyConstellation(width * 0.68, height * 0.26);
        return;
      }

      // Process staggered lane launch queue
      for (let i = pendingLaunches.length - 1; i >= 0; i--) {
        const p = pendingLaunches[i];
        p.delay -= dt;
        if (p.delay <= 0) {
          pendingLaunches.splice(i, 1);
          launchFromLane(p);
        }
      }

      spawnTimer -= dt;
      if (spawnTimer <= 0 && pendingLaunches.length === 0) {
        scheduleStaggeredLaneWave();
        const frenzy = timeLeft <= 10;
        spawnTimer = frenzy ? (0.82 + Math.random() * 0.26) : (1.12 + Math.random() * 0.38);
      }

      for (let i = items.length - 1; i >= 0; i--) {
        const it = items[i];
        if (it.type === 'phoenix_king') {
          if (it.hitCooldown > 0) it.hitCooldown = Math.max(0, it.hitCooldown - dt);
          if (it.hitFlash > 0) it.hitFlash = Math.max(0, it.hitFlash - dt * 6);
          if (it.hitSquash > 0) it.hitSquash = Math.max(0, it.hitSquash - dt * 5);

          const inSlowApex = it.y <= height * 0.56 || Math.abs(it.vy) < 240;
          const gScale = inSlowApex ? 0.36 : 0.76;
          it.vy += GRAVITY * gScale * dt;
          it.x += it.vx * dt;
          it.y += it.vy * dt;
          it.rot += it.vrot * dt;

          const pad = it.r + 16;
          if (it.x < pad) { it.x = pad; it.vx = Math.abs(it.vx) * 0.65; }
          if (it.x > width - pad) { it.x = width - pad; it.vx = -Math.abs(it.vx) * 0.65; }
          if (it.sliced || it.y > height + 120) items.splice(i, 1);
          continue;
        }

        it.vy += GRAVITY * dt;
        it.x += it.vx * dt;
        it.y += it.vy * dt;
        it.rot += it.vrot * dt;
        if (it.x < 32) { it.x = 32; it.vx = Math.abs(it.vx) * 0.7; }
        if (it.x > width - 32) { it.x = width - 32; it.vx = -Math.abs(it.vx) * 0.7; }
        if (it.sliced || it.y > height + 90) items.splice(i, 1);
      }
    },
    pointer(type, pt) {
      if (type === 'pointerdown') {
        audio.unlock();
        if (soundRect && hitRect(pt, soundRect)) {
          audio.toggleMute();
          audio.play('click', 0.6);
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

        const bladePad = EVO_TIERS[currentTierLv - 1].bladePad;
        let tappedFirework = false;
        for (let i = 0; i < items.length; i++) {
          const it = items[i];
          if (it.sliced) continue;
          const pad = it.type === 'fish'
            ? 6
            : (it.type === 'phoenix_king' ? bladePad + 8 : Math.max(18, bladePad));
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
          if (dist > 28 && time - lastSliceSfx > 0.15) {
            lastSliceSfx = time;
            audio.play('slice', 0.36, 1.02 + currentTierLv * 0.06);
          }
          const angle = Math.atan2(dy, dx);
          const bladePad = EVO_TIERS[currentTierLv - 1].bladePad;
          for (let i = 0; i < items.length; i++) {
            const it = items[i];
            const pad = it.type === 'fish' ? 10 : (it.type === 'phoenix_king' ? bladePad + 6 : bladePad);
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
      const frenzy = phase === 'play' && timeLeft <= 10;
      const tier = EVO_TIERS[currentTierLv - 1];

      ctx.save();
      juice.applyShake(ctx);

      // 1. Night Sky (cached by w|h; evolves smoothly into Golden-Violet Aurora Night at Lv.5!)
      const skyKey = `${w}|${h}`;
      if (skyCache.ctx !== ctx || skyCache.key !== skyKey) {
        skyCache.ctx = ctx;
        skyCache.key = skyKey;

        const gNorm = ctx.createLinearGradient(0, 0, 0, h);
        gNorm.addColorStop(0, '#11041E');
        gNorm.addColorStop(0.56, '#380720');
        gNorm.addColorStop(1, '#75101E');
        skyCache.normal = gNorm;

        const gFrenzy = ctx.createLinearGradient(0, 0, 0, h);
        gFrenzy.addColorStop(0, '#28052A');
        gFrenzy.addColorStop(0.56, '#5A0C22');
        gFrenzy.addColorStop(1, '#75101E');
        skyCache.frenzy = gFrenzy;

        const gLv5 = ctx.createLinearGradient(0, 0, 0, h);
        gLv5.addColorStop(0, '#1E0836');
        gLv5.addColorStop(0.48, '#4C1D95');
        gLv5.addColorStop(1, '#831843');
        skyCache.lv5 = gLv5;
      }
      ctx.fillStyle = currentTierLv >= 5 ? skyCache.lv5 : (frenzy ? skyCache.frenzy : skyCache.normal);
      ctx.fillRect(0, 0, w, h);

      // Lv.5 Golden-Violet Aurora Borealis Ribbons waving across upper sky!
      if (auroraBlend > 0.02) {
        ctx.save();
        ctx.globalAlpha = auroraBlend * 0.55;
        const auroraCols = ['rgba(253, 224, 71, 0.35)', 'rgba(192, 132, 252, 0.40)', 'rgba(56, 189, 248, 0.30)'];
        for (let band = 0; band < 3; band++) {
          const baseY = safe.top + 88 + band * 36;
          ctx.fillStyle = auroraCols[band];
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
      for (let i = 0; i < 26; i++) {
        const sx = (i * 83.7 + 15) % w;
        const sy = safe.top + 56 + ((i * 109.3) % Math.max(120, h * 0.55));
        const tw = 0.22 + 0.58 * Math.abs(Math.sin(time * 2.4 + i));
        ctx.fillStyle = `rgba(255,243,191,${tw})`;
        ctx.beginPath();
        ctx.arc(sx, sy, 1.3 + (i % 2), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 2. Luminous Upper-Sky Firework Blooms (ZERO text overlays -> zero collision with active items!)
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

      // 3. Rooftop Silhouette & Cheering Official Eggies at Bottom
      const roofY = h - 76;
      if (blackPeek.active) {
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

      // Subtle 4-lane golden mortar launch nozzles along rooftop so lanes feel grounded!
      for (let lane = 0; lane < 4; lane++) {
        const lx = w * LANE_FRACS[lane];
        ctx.fillStyle = '#7F0A17';
        roundRectPath(ctx, lx - 10, roofY - 3, 20, 10, 4);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,212,59,0.6)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }

      const cheerAmp = 7 + eggyCheerBoost * 22;
      const recoilRot = eggyRecoil > 0 ? Math.sin(time * 32) * 0.25 : 0;
      drawSprite(ctx, assets.getEggy('yellow', 'pose'), w * 0.22, h - 40 - Math.abs(Math.sin(time * 5.2)) * cheerAmp * 0.8, 74, 74, { rot: recoilRot });
      drawSprite(ctx, assets.getEggy('red', 'pose'), w * 0.50, h - 44 - Math.abs(Math.sin(time * 5.2 + 1.1)) * cheerAmp, 88, 88, { rot: -recoilRot });
      drawSprite(ctx, assets.getEggy('pink', 'pose'), w * 0.78, h - 40 - Math.abs(Math.sin(time * 5.2 + 2.2)) * cheerAmp * 0.8, 74, 74, { rot: recoilRot });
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

      // 6. Active Sliceable Fireworks across the 4 Staggered Lanes
      const fishImg = assets.getProp('prop_fish');
      const yellowEggy = assets.getEggy('yellow', 'pose');
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        if (it.sliced) continue;
        if (it.type === 'phoenix_king') {
          drawPhoenixKingDrum(ctx, it, time, yellowEggy);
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

      // 6b. Instant Visual Swipe Cue (golden crescent blade-arc + gliding finger until first slice!)
      if (slicedCount === 0 && phase === 'play') {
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
        // Subtle dashed crescent guide path
        ctx.strokeStyle = 'rgba(255, 224, 102, 0.34)';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([7, 7]);
        ctx.beginPath();
        ctx.moveTo(p0x, p0y);
        ctx.quadraticCurveTo(p1x, p1y, p2x, p2y);
        ctx.stroke();
        ctx.setLineDash([]);

        // Animated blazing golden crescent blade-arc sweeping diagonally across starter fireworks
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

        // Gliding finger + sparkle at leading tip of crescent arc
        const tip = qPt(uEnd);
        ctx.fillStyle = '#FFFBEB';
        ctx.beginPath();
        ctx.arc(tip.x, tip.y, 6.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.font = '26px "PingFang SC", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('👆', tip.x + 6, tip.y + 18);

        // Pulsing focal callout badge right below the sweep zone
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

      // 8. SINGLE CLEAN TOP HUD ROW: 🎆 分数 | 🔥 Lv.X 烟花进化条 | ⏱ 时间 | 🔊
      const hudY = safe.top + 20;
      const hudH = 32;

      // Score pill (left)
      const scoreX = safe.left;
      const scoreW = 88;
      ctx.save();
      ctx.fillStyle = 'rgba(20, 5, 31, 0.80)';
      roundRectPath(ctx, scoreX, hudY - hudH * 0.5, scoreW, hudH, 16);
      ctx.fill();
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.fillStyle = '#FFD43B';
      ctx.font = '900 15px "PingFang SC", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`🎆 ${score}`, scoreX + scoreW * 0.5, hudY + 0.5, scoreW - 10);

      // Sound button (far right)
      soundRect = drawSoundButton(ctx, safe.right - 20, hudY, audio.muted);

      // Timer pill (left of sound button)
      const timerW = 56;
      const timerX = safe.right - 46 - timerW;
      ctx.fillStyle = frenzy ? 'rgba(220, 38, 38, 0.90)' : 'rgba(20, 5, 31, 0.80)';
      roundRectPath(ctx, timerX, hudY - hudH * 0.5, timerW, hudH, 16);
      ctx.fill();
      ctx.strokeStyle = frenzy ? '#FFD43B' : 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = frenzy ? '#FEF08A' : '#FFFFFF';
      ctx.font = '900 14px "PingFang SC", system-ui, sans-serif';
      ctx.fillText(`${frenzy ? '🔥' : '⏱'}${Math.ceil(timeLeft)}s`, timerX + timerW * 0.5, hudY + 0.5, timerW - 6);

      // Evolution Progress Pill (middle)
      const evoX = scoreX + scoreW + 6;
      const evoW = Math.max(120, timerX - 6 - evoX);
      const tierProg = currentTierLv >= 5
        ? 1
        : Math.max(0, Math.min(1, (score - tier.minScore) / Math.max(1, tier.nextScore - tier.minScore)));

      ctx.fillStyle = 'rgba(24, 6, 36, 0.82)';
      roundRectPath(ctx, evoX, hudY - hudH * 0.5, evoW, hudH, 16);
      ctx.fill();

      if (tierProg > 0.02) {
        const eg = ctx.createLinearGradient(evoX, hudY, evoX + evoW, hudY);
        eg.addColorStop(0, tier.barStart);
        eg.addColorStop(1, tier.barEnd);
        ctx.fillStyle = eg;
        ctx.globalAlpha = 0.42;
        roundRectPath(ctx, evoX + 2, hudY - hudH * 0.5 + 2, Math.max(16, (evoW - 4) * tierProg), hudH - 4, 14);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      ctx.strokeStyle = tier.accent;
      ctx.lineWidth = 1.8;
      roundRectPath(ctx, evoX, hudY - hudH * 0.5, evoW, hudH, 16);
      ctx.stroke();

      ctx.fillStyle = '#FFFBEB';
      ctx.font = '900 12.5px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      ctx.fillText(`🔥 Lv.${tier.lv} ${tier.shortName}`, evoX + evoW * 0.5, hudY + 0.5, evoW - 12);
      ctx.restore();

      // 9. Result Card
      if (phase === 'over') {
        const phoenixNote = phoenixDefeated > 0 ? ` · 斩爆凤凰皇 ${phoenixDefeated} 尊` : '';
        resultBtns = drawResultCard(ctx, w, h, {
          title: '五阶进化烟花秀 · 圆满落幕',
          scoreText: `${score.toLocaleString()} 分`,
          badge: `🔥 达成 Lv.${tier.lv} · ${tier.name}`,
          subtitle: `最高连切 ×${maxCombo} · 点燃礼花 ${slicedCount} 发${phoenixNote}`,
          img: assets.getEggy('red', 'pose'),
          accent: '#FFD43B',
          btnLabel: '再来一场烟花秀!',
        });
      }
    },
    cancel() {
      slicing = false;
      lastPt = null;
    },
  };
}
