import { createAssetBank } from '../../../shared/assets.js';
import { createAudio } from '../../../shared/audio.js';
import {
  createEndlessGoal,
  createJuice,
  drawBadge,
  drawCachedBg,
  drawCashOutChip,
  drawPillButton,
  drawResultCard,
  drawSoundButton,
  drawSprite,
  drawZeigarnikBar,
  hitRect,
  roundRectPath,
} from '../../../shared/canvas-ui.js';

const INITIAL_FLOOR_TIME = 34;
const FLOOR_TIME_BONUS = 22;
const MAX_FLOOR_TIME = 42;
const VAULT_ENDLESS_TITLES = [
  '🪙 翡翠灵宫主',
  '💎 龙宫夜明王',
  '👑 镇海聚宝皇',
  '🐉 九霄金脉尊',
  '🌌 无尽财神仙',
];
const CREW_ORDER = ['pink', 'blue', 'green', 'red', 'black'];
const CREW_SLOTS_X = [-124, 58, -82, 102, 142];

const ITEM_SPECS = {
  gold_small: {
    label: '招财金块',
    value: 260,
    r: 20,
    reelSpeed: 475,
    color: '#FFD43B',
  },
  gold_giant: {
    label: '鸿运大元宝',
    value: 888,
    r: 33,
    reelSpeed: 280,
    color: '#FFD43B',
  },
  red_packet: {
    label: '极速大福袋',
    value: 520,
    r: 23,
    reelSpeed: 728,
    color: '#FF595E',
  },
  tnt_barrel: {
    label: '连环爆竹桶',
    value: 180,
    r: 24,
    reelSpeed: 598,
    color: '#FF922B',
  },
  blind_box: {
    label: '六小只盲盒',
    value: 388,
    r: 25,
    reelSpeed: 410,
    color: '#FF7EB6',
  },
  rock: {
    label: '拦路顽石',
    value: 48,
    r: 23,
    reelSpeed: 254,
    color: '#94A3B8',
  },
  jade_ruyi: {
    label: '翡翠玉如意',
    value: 1288,
    r: 27,
    reelSpeed: 364,
    color: '#34D399',
  },
  dragon_pearl: {
    label: '龙宫夜明珠',
    value: 1888,
    r: 28,
    reelSpeed: 384,
    color: '#38BDF8',
  },
  treasure_bowl: {
    label: '镇海聚宝盆',
    value: 2888,
    r: 35,
    reelSpeed: 306,
    color: '#FDE047',
  },
};

function getGrabHitRadius(it) {
  // Generous +12% grab hit radius on treasures so near-hits lock onto loot instead of grazing past!
  return it.type === 'rock' ? it.r + 8 : (it.r + 9) * 1.12;
}

function drawOpaqueHalo(ctx, rOuter, rInner, outerHex, innerHex, outerAlpha = 0.16, innerAlpha = 0.32) {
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

function drawCaishenCrown(ctx, cx, cy, scale = 1) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  for (const s of [-1, 1]) {
    ctx.fillStyle = '#FFD43B';
    roundRectPath(ctx, s > 0 ? 15 : -37, -4, 22, 6, 3);
    ctx.fill();
    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.ellipse(s * 35, -1, 10, 6, s * -0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFD43B';
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }
  const g = ctx.createLinearGradient(0, -20, 0, 8);
  g.addColorStop(0, '#FF595E');
  g.addColorStop(1, '#9B0A1A');
  ctx.beginPath();
  ctx.arc(0, 2, 20, Math.PI, 0);
  ctx.closePath();
  ctx.fillStyle = '#9B0A1A';
  ctx.fill();
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = '#FFD43B';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  ctx.fillStyle = '#FFD43B';
  ctx.beginPath();
  ctx.ellipse(0, -3, 10, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawTreasureItem(ctx, it, t) {
  const { type, x, y, r, popIn = 1 } = it;
  ctx.save();
  ctx.translate(x, y);
  if (popIn < 1) {
    const s = 0.35 + 0.65 * popIn;
    ctx.scale(s, s);
  }

  if (type === 'gold_small') {
    const g = ctx.createRadialGradient(-r * 0.25, -r * 0.3, 2, 0, 0, r * 1.1);
    g.addColorStop(0, '#FFFDF0');
    g.addColorStop(0.45, '#FFD43B');
    g.addColorStop(1, '#B45309');
    ctx.beginPath();
    ctx.moveTo(-r * 0.85, -r * 0.25);
    ctx.lineTo(-r * 0.35, -r * 0.88);
    ctx.lineTo(r * 0.52, -r * 0.78);
    ctx.lineTo(r * 0.94, -r * 0.08);
    ctx.lineTo(r * 0.58, r * 0.78);
    ctx.lineTo(-r * 0.48, r * 0.84);
    ctx.closePath();
    ctx.fillStyle = '#D97706';
    ctx.fill();
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = '#FFF9DB';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.save();
    ctx.globalAlpha = 0.65;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(-r * 0.24, -r * 0.3, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (type === 'gold_giant') {
    // Giant radiant Chinese Gold Ingot (巨型鸿运金元宝)
    drawOpaqueHalo(ctx, r * 1.46, r * 1.10, '#F59E0B', '#FFE066', 0.16, 0.28);

    const dg = ctx.createRadialGradient(-r * 0.14, -r * 0.36, 2, 0, -r * 0.22, r * 0.56);
    dg.addColorStop(0, '#FFFDF0');
    dg.addColorStop(0.5, '#FFD43B');
    dg.addColorStop(1, '#B45309');
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.24, r * 0.48, r * 0.34, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#D97706';
    ctx.fill();
    ctx.fillStyle = dg;
    ctx.fill();

    const bg = ctx.createLinearGradient(0, -r * 0.35, 0, r * 0.58);
    bg.addColorStop(0, '#FFF3BF');
    bg.addColorStop(0.45, '#FFD43B');
    bg.addColorStop(1, '#B45309');
    ctx.beginPath();
    ctx.moveTo(-r * 1.06, -r * 0.26);
    ctx.quadraticCurveTo(-r * 0.55, -r * 0.02, 0, -r * 0.04);
    ctx.quadraticCurveTo(r * 0.55, -r * 0.02, r * 1.06, -r * 0.26);
    ctx.quadraticCurveTo(r * 0.86, r * 0.58, 0, r * 0.58);
    ctx.quadraticCurveTo(-r * 0.86, r * 0.58, -r * 1.06, -r * 0.26);
    ctx.closePath();
    ctx.fillStyle = '#B45309';
    ctx.fill();
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.strokeStyle = '#FFF9DB';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    ctx.fillStyle = '#92400E';
    ctx.font = '900 14px "PingFang SC", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('招财', 0, r * 0.25);
  } else if (type === 'red_packet') {
    ctx.rotate(Math.sin(t * 3 + it.seed) * 0.08);
    const rg = ctx.createLinearGradient(-r, -r, r, r);
    rg.addColorStop(0, '#FF595E');
    rg.addColorStop(1, '#9B0A1A');
    roundRectPath(ctx, -r * 0.78, -r * 0.96, r * 1.56, r * 1.92, 6);
    ctx.fillStyle = '#B91C1C';
    ctx.fill();
    ctx.fillStyle = rg;
    ctx.fill();
    ctx.strokeStyle = '#FFD43B';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,212,59,0.7)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-r * 0.7, -r * 0.7);
    ctx.quadraticCurveTo(0, -r * 0.08, r * 0.7, -r * 0.7);
    ctx.stroke();

    ctx.fillStyle = '#FFD43B';
    ctx.beginPath();
    ctx.arc(0, -r * 0.14, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8C0B17';
    ctx.font = '900 10px "PingFang SC", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('福', 0, -r * 0.14 + 0.5);

    ctx.fillStyle = '#FFF3BF';
    ctx.font = '800 9.5px "PingFang SC", system-ui, sans-serif';
    ctx.fillText('极速', 0, r * 0.48);
  } else if (type === 'tnt_barrel') {
    // Festive Firecracker TNT Barrel (🧨 连环爆竹桶)
    const pulse = 1 + Math.sin(t * 9 + it.seed) * 0.04;
    ctx.scale(pulse, pulse);

    const tg = ctx.createLinearGradient(-r, 0, r, 0);
    tg.addColorStop(0, '#9B0A1A');
    tg.addColorStop(0.45, '#EF233C');
    tg.addColorStop(1, '#7F0A17');
    roundRectPath(ctx, -r * 0.78, -r * 0.88, r * 1.56, r * 1.76, 8);
    ctx.fillStyle = '#9B0A1A';
    ctx.fill();
    ctx.fillStyle = tg;
    ctx.fill();
    ctx.strokeStyle = '#FFD43B';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Gold hoops
    ctx.fillStyle = '#FFD43B';
    ctx.fillRect(-r * 0.78, -r * 0.54, r * 1.56, 4.5);
    ctx.fillRect(-r * 0.78, r * 0.36, r * 1.56, 4.5);

    // Fuse & sizzling spark
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.88);
    ctx.quadraticCurveTo(8, -r * 1.24, 13, -r * 1.12);
    ctx.stroke();

    ctx.fillStyle = (Math.floor(t * 16) % 2 === 0) ? '#FFFFFF' : '#FF922B';
    ctx.beginPath();
    ctx.arc(13, -r * 1.12, 4.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFF3BF';
    ctx.font = '900 13px "PingFang SC", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('爆', 0, -1);
  } else if (type === 'blind_box') {
    // 六小只盲盒 (🥚)
    ctx.rotate(Math.sin(t * 4.2 + it.seed) * 0.1);
    drawOpaqueHalo(ctx, r * 1.42, r * 1.12, '#EC4899', '#FF7EB6', 0.16, 0.30);

    const eg = ctx.createRadialGradient(-r * 0.25, -r * 0.3, 2, 0, 0, r * 1.05);
    eg.addColorStop(0, '#FFF9DB');
    eg.addColorStop(0.45, '#FF7EB6');
    eg.addColorStop(1, '#BE185D');
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.86, r * 1.04, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#DB2777';
    ctx.fill();
    ctx.fillStyle = eg;
    ctx.fill();
    ctx.strokeStyle = '#FFD43B';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = '#FFD43B';
    ctx.fillRect(-r * 0.82, -3.5, r * 1.64, 7);
    ctx.beginPath();
    ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8C0B17';
    ctx.font = '900 11px "PingFang SC", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('蛋', 0, 0.5);
  } else if (type === 'rock') {
    const rg = ctx.createRadialGradient(-r * 0.25, -r * 0.25, 2, 0, 0, r * 1.1);
    rg.addColorStop(0, '#94A3B8');
    rg.addColorStop(0.6, '#475569');
    rg.addColorStop(1, '#1E293B');
    ctx.beginPath();
    ctx.moveTo(-r * 0.92, -r * 0.12);
    ctx.lineTo(-r * 0.52, -r * 0.86);
    ctx.lineTo(r * 0.42, -r * 0.82);
    ctx.lineTo(r * 0.95, -r * 0.16);
    ctx.lineTo(r * 0.68, r * 0.78);
    ctx.lineTo(-r * 0.58, r * 0.82);
    ctx.closePath();
    ctx.fillStyle = '#475569';
    ctx.fill();
    ctx.fillStyle = rg;
    ctx.fill();
    ctx.strokeStyle = 'rgba(203, 213, 225, 0.45)';
    ctx.lineWidth = 1.8;
    ctx.stroke();
  } else if (type === 'jade_ruyi') {
    // 💚 翡翠玉如意 (+1,288 福分)
    drawOpaqueHalo(ctx, r * 1.50, r * 1.15, '#10B981', '#34D399', 0.18, 0.34);

    ctx.rotate(-0.35);
    // Curved golden-trimmed emerald scepter shaft
    ctx.strokeStyle = '#FFD43B';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-r * 0.75, r * 0.35);
    ctx.quadraticCurveTo(0, -r * 0.25, r * 0.65, 0);
    ctx.stroke();

    ctx.strokeStyle = '#10B981';
    ctx.lineWidth = 5.5;
    ctx.stroke();

    // Cloud-shaped Ruyi jade head
    const jg = ctx.createRadialGradient(r * 0.55, -4, 2, r * 0.55, 0, r * 0.58);
    jg.addColorStop(0, '#D1FAE5');
    jg.addColorStop(0.45, '#34D399');
    jg.addColorStop(1, '#065F46');
    ctx.beginPath();
    ctx.arc(r * 0.52, -2, r * 0.46, 0, Math.PI * 2);
    ctx.fillStyle = '#059669';
    ctx.fill();
    ctx.fillStyle = jg;
    ctx.fill();
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 2;
    ctx.stroke();
  } else if (type === 'dragon_pearl') {
    // 💎 龙宫夜明珠 (+1,888 福分)
    drawOpaqueHalo(ctx, r * 1.60, r * 1.22, '#0EA5E9', '#38BDF8', 0.18, 0.36);

    // Orbiting golden dragon ring
    ctx.save();
    ctx.rotate(t * 2.2 + it.seed);
    ctx.strokeStyle = '#FFD43B';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.12, r * 0.48, 0.35, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    const pg = ctx.createRadialGradient(-r * 0.28, -r * 0.28, 2, 0, 0, r * 0.88);
    pg.addColorStop(0, '#FFFFFF');
    pg.addColorStop(0.38, '#7DD3FC');
    pg.addColorStop(0.8, '#0284C7');
    pg.addColorStop(1, '#1E3A8A');
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.84, 0, Math.PI * 2);
    ctx.fillStyle = '#0284C7';
    ctx.fill();
    ctx.fillStyle = pg;
    ctx.fill();
    ctx.strokeStyle = '#E0F2FE';
    ctx.lineWidth = 2;
    ctx.stroke();
  } else if (type === 'treasure_bowl') {
    // 👑 镇海聚宝盆 (+2,888 福分)
    drawOpaqueHalo(ctx, r * 1.68, r * 1.26, '#F472B6', '#FEF08A', 0.20, 0.38);

    // Overflowing gems & mini ingots on top
    const gemColors = ['#34D399', '#38BDF8', '#F472B6', '#FFD43B', '#FFFBEB'];
    for (let k = -2; k <= 2; k++) {
      ctx.fillStyle = gemColors[k + 2];
      ctx.beginPath();
      ctx.arc(k * (r * 0.28), -r * 0.26 - (2 - Math.abs(k)) * 3.5, 7.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Royal golden cauldron bowl
    const bg = ctx.createLinearGradient(0, -r * 0.2, 0, r * 0.72);
    bg.addColorStop(0, '#FFF9DB');
    bg.addColorStop(0.35, '#FFD43B');
    bg.addColorStop(0.8, '#D97706');
    bg.addColorStop(1, '#7C2D12');
    ctx.beginPath();
    ctx.moveTo(-r * 1.04, -r * 0.16);
    ctx.lineTo(r * 1.04, -r * 0.16);
    ctx.quadraticCurveTo(r * 0.88, r * 0.68, 0, r * 0.68);
    ctx.quadraticCurveTo(-r * 0.88, r * 0.68, -r * 1.04, -r * 0.16);
    ctx.closePath();
    ctx.fillStyle = '#B45309';
    ctx.fill();
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.strokeStyle = '#FFFBEB';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Royal rim
    ctx.fillStyle = '#B91C1C';
    roundRectPath(ctx, -r * 1.08, -r * 0.24, r * 2.16, 8, 4);
    ctx.fill();
    ctx.strokeStyle = '#FFD43B';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.fillStyle = '#7F0A17';
    ctx.font = '900 12px "PingFang SC", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('聚宝盆', 0, r * 0.28);
  }

  ctx.restore();
}

function drawGoldenClaw(ctx, x, y, angle, openAmt, supersonic = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-angle);

  if (supersonic) {
    ctx.save();
    ctx.translate(0, 10);
    drawOpaqueHalo(ctx, 36, 22, '#0EA5E9', '#38BDF8', 0.22, 0.44);
    ctx.restore();
  }

  ctx.fillStyle = supersonic ? '#38BDF8' : '#F59E0B';
  ctx.strokeStyle = '#FFF9DB';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  for (const s of [-1, 1]) {
    ctx.save();
    ctx.rotate(s * (0.18 + openAmt));
    ctx.strokeStyle = supersonic ? '#7DD3FC' : '#FFD43B';
    ctx.lineWidth = 5.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(s * 4, 4);
    ctx.lineTo(s * 17, 16);
    ctx.lineTo(s * 7, 29);
    ctx.stroke();
    ctx.strokeStyle = '#FFF9DB';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

export function createDetail(progress, bridge) {
  const assets = progress.assets || (progress.assets = createAssetBank());
  const audio = progress.audio || (progress.audio = createAudio());
  assets.preload([
    ['eggies', 'yellow_pose'],
    ['eggies', 'red_cheer'],
    ['eggies', 'pink_pose'],
    ['eggies', 'blue_pose'],
    ['eggies', 'green_happy'],
    ['eggies', 'black_pose'],
    ['props', 'prop_fish'],
  ]);

  const juice = createJuice();
  const endlessGoal = createEndlessGoal(progress, 't3_01_vault_miner', 800, VAULT_ENDLESS_TITLES, '福分');

  let width = 390;
  let height = 720;
  let deckY = 136;
  let pivotX = 195;
  let pivotY = 140;
  let mineTop = 192;
  let mineBottom = 634;

  let time = 0;
  let phase = 'play'; // 'play' | 'over'
  let cashedOut = false;
  let timeLeft = INITIAL_FLOOR_TIME;
  let wealth = 0;
  let wealthPop = 0;
  let grabsCount = 0;
  let vaultFloor = 1;
  let prevVaultTarget = 0;
  let vaultTarget = 800;
  let tierUnlocked = 0; // 0: Floor 1, 1: Jade Ruyi, 2: Dragon Pearl, 3: Treasure Bowl

  const crew = []; // rescued Eggy IDs ('pink', 'blue', 'green', 'red', 'black')
  const items = [];
  const coinArcs = []; // flying fountain coins up to top HUD

  // Skill: 🐟 咸鱼神力拉钩 (charges every 3 grabs; starts at 2/3 so 1st grab unlocks it immediately!)
  let fishCharge = 2;
  let fishArmed = false;
  let fishSlapAnim = 0;

  let soundRect = null;
  let cashOutRect = null;
  let hudRow1Y = 30;
  let hudRow2Y = 62;
  let skillBtn = { x: 0, y: 0, w: 236, h: 48 };
  let resultBtns = { btnRect: null, extraRect: null };

  let heavyCatchCount = 0;
  let yankSurge = 0;
  let yankHop = 0;
  let yankTapsOnCurrent = 0;

  function computeStandardVaultTarget(floor) {
    if (floor <= 1) return 800;
    if (floor === 2) return 1850;
    if (floor === 3) return 3200;
    const extra = floor - 3;
    return Math.round(3200 + extra * 1650 + extra * (extra + 1) * 240);
  }

  function getFloorValueMult(floor = vaultFloor) {
    return 1 + (floor - 1) * 0.22;
  }

  const vaultGoalView = {
    getSnapshot(sc) {
      const span = Math.max(1, vaultTarget - prevVaultTarget);
      const ratio = Math.max(0.06, Math.min(1, (sc - prevVaultTarget) / span));
      const remain = Math.max(1, Math.ceil(vaultTarget - sc));
      const best = endlessGoal.best || 0;
      const chaseBest = best > sc && best < vaultTarget && (best - sc) <= 360;
      const label = chaseBest
        ? `🔥 差 ${(best - sc).toLocaleString()}福分 破最高纪录!`
        : `🎯 差 ${remain.toLocaleString()}福分 轰开第${vaultFloor + 1}层(+${FLOOR_TIME_BONUS}s)`;
      return { ratio, remain, goalVal: vaultTarget, label, tier: vaultFloor - 1, best };
    },
  };

  // Single reusable 256x512 offscreen background canvas (<=1024x1024 per C2D-15, allocated once per C2D-17!)
  const vaultBgCanvas = typeof document !== 'undefined' && typeof document.createElement === 'function'
    ? document.createElement('canvas')
    : null;
  if (vaultBgCanvas) {
    vaultBgCanvas.width = 256;
    vaultBgCanvas.height = 512;
  }
  let vaultBgKey = '';
  let vaultBgReady = false;

  function ensureVaultBg(w, h, frenzy, rich) {
    if (!vaultBgCanvas || !(w > 0 && h > 0)) return;
    const key = `${Math.round(w)}|${Math.round(h)}|${Math.round(deckY)}|${frenzy ? 1 : 0}|${rich ? 1 : 0}`;
    if (vaultBgKey === key && vaultBgReady) return;
    const octx = vaultBgCanvas.getContext('2d');
    if (!octx) return;
    vaultBgKey = key;
    const ow = vaultBgCanvas.width;
    const oh = vaultBgCanvas.height;
    const oyDeck = Math.max(12, Math.min(oh - 32, (deckY / h) * oh));

    // Prime opaque fill alpha to 1.0 before any gradient fill (C2D-06 safe!)
    octx.fillStyle = '#160602';
    octx.fillRect(0, 0, ow, oh);

    const skyTop = frenzy ? '#690818' : '#43050F';
    const sn = octx.createLinearGradient(0, 0, 0, oyDeck);
    sn.addColorStop(0, skyTop);
    sn.addColorStop(1, '#8F0E1E');
    octx.fillStyle = skyTop;
    octx.fillRect(0, 0, ow, oyDeck);
    octx.fillStyle = sn;
    octx.fillRect(0, 0, ow, oyDeck);

    const mg = octx.createLinearGradient(0, oyDeck, 0, oh);
    mg.addColorStop(0, '#4A1D05');
    mg.addColorStop(0.38, '#2D1003');
    mg.addColorStop(1, '#160602');
    octx.fillStyle = '#2D1003';
    octx.fillRect(0, oyDeck, ow, oh - oyDeck);
    octx.fillStyle = mg;
    octx.fillRect(0, oyDeck, ow, oh - oyDeck);

    // Warm subterranean golden ore spotlight cone using opaque hex + globalAlpha (zero translucent CanvasGradient!)
    octx.save();
    octx.fillStyle = rich ? '#FFE066' : '#FFD43B';
    octx.globalAlpha = rich ? 0.11 : 0.08;
    octx.beginPath();
    octx.ellipse(ow * 0.5, (oyDeck + oh) * 0.52, ow * 0.62, (oh - oyDeck) * 0.48, 0, 0, Math.PI * 2);
    octx.fill();
    octx.globalAlpha = rich ? 0.17 : 0.12;
    octx.beginPath();
    octx.ellipse(ow * 0.5, oyDeck + (oh - oyDeck) * 0.26, ow * 0.36, (oh - oyDeck) * 0.28, 0, 0, Math.PI * 2);
    octx.fill();
    octx.restore();

    vaultBgReady = true;
  }

  const claw = {
    state: 'swing', // 'swing' | 'shoot' | 'reel'
    swingPhase: 0,
    angle: 0,
    len: 38,
    minLen: 38,
    hooked: null,
    supersonic: false,
    bufferedTap: false,
  };

  function updateLayout(w, h) {
    width = w;
    height = h;
    const safe = bridge.getSafeRect();
    hudRow1Y = safe.top + 18;
    hudRow2Y = safe.top + 50;
    deckY = safe.top + 124;
    pivotX = w * 0.5;
    pivotY = deckY + 4;
    mineTop = deckY + 52;
    const btnY = safe.bottom - 52;
    const symW = bridge.getSymSafeWidth(btnY + 24, 18);
    const bw = Math.min(248, Math.max(176, symW - 16));
    skillBtn = { x: w * 0.5 - bw * 0.5, y: btnY, w: bw, h: 48 };
    mineBottom = Math.max(mineTop + 180, skillBtn.y - 18);
  }

  function getCrewMultiplier() {
    return 1 + crew.length * 0.28;
  }

  function findOpenMineSpot(radius, minYFrac = 0.04, maxYFrac = 0.94) {
    const padX = Math.max(34, radius + 12);
    const y0 = mineTop + radius + (mineBottom - mineTop - radius * 2) * minYFrac;
    const y1 = Math.max(y0 + 20, mineTop + radius + (mineBottom - mineTop - radius * 2) * maxYFrac);

    for (let attempt = 0; attempt < 36; attempt++) {
      const cx = padX + Math.random() * Math.max(40, width - padX * 2);
      const cy = y0 + Math.random() * (y1 - y0);
      let ok = true;
      for (let i = 0; i < items.length; i++) {
        const other = items[i];
        const minDist = radius + other.r + (attempt < 22 ? 16 : 6);
        const dx = cx - other.x;
        const dy = cy - other.y;
        if (dx * dx + dy * dy < minDist * minDist) {
          ok = false;
          break;
        }
      }
      // Keep direct point-blank arc right under winch clear
      const pdx = cx - pivotX;
      const pdy = cy - pivotY;
      if (pdx * pdx + pdy * pdy < 72 * 72) ok = false;
      if (ok) return { x: cx, y: cy };
    }
    return {
      x: padX + Math.random() * Math.max(40, width - padX * 2),
      y: (y0 + y1) * 0.5,
    };
  }

  function spawnItem(type, minYFrac = 0.05, maxYFrac = 0.94, animatePop = false) {
    const spec = ITEM_SPECS[type];
    const spot = findOpenMineSpot(spec.r, minYFrac, maxYFrac);
    const mult = type === 'rock' ? 1 : getFloorValueMult();
    const it = {
      type,
      x: spot.x,
      y: spot.y,
      r: spec.r,
      value: Math.round(spec.value * mult),
      reelSpeed: spec.reelSpeed,
      label: spec.label,
      seed: Math.random() * 10,
      popIn: animatePop ? 0.05 : 1,
    };
    items.push(it);
    if (animatePop) {
      juice.ring(it.x, it.y, it.r * 2.1, spec.color);
    }
    return it;
  }

  function populateVaultFloor(floor = 1, animatePop = false) {
    items.length = 0;
    const valMult = getFloorValueMult(floor);
    // Guarantee an instant center-arc treasure so aiming ray locks onto juicy loot right away!
    const centerType = floor >= 4
      ? 'treasure_bowl'
      : (floor === 3 ? 'dragon_pearl' : (floor === 2 ? 'jade_ruyi' : 'gold_giant'));
    const centerSpec = ITEM_SPECS[centerType];
    items.push({
      type: centerType,
      x: Math.max(centerSpec.r + 24, Math.min(width - centerSpec.r - 24, pivotX + (floor % 2 === 1 ? 16 : -16))),
      y: mineTop + (mineBottom - mineTop) * 0.44,
      r: centerSpec.r,
      value: Math.round(centerSpec.value * valMult),
      reelSpeed: centerSpec.reelSpeed,
      label: centerSpec.label,
      seed: 0.8 + floor * 0.3,
      popIn: animatePop ? 0.08 : 1,
    });

    if (floor >= 4) {
      spawnItem('treasure_bowl', 0.56, 0.90, animatePop);
      spawnItem('dragon_pearl', 0.24, 0.68, animatePop);
      spawnItem('dragon_pearl', 0.48, 0.86, animatePop);
      spawnItem('jade_ruyi', 0.16, 0.56, animatePop);
      spawnItem('jade_ruyi', 0.36, 0.78, animatePop);
    } else if (floor === 3) {
      spawnItem('dragon_pearl', 0.50, 0.88, animatePop);
      spawnItem('jade_ruyi', 0.22, 0.64, animatePop);
      spawnItem('jade_ruyi', 0.42, 0.82, animatePop);
      spawnItem('gold_giant', 0.52, 0.90, animatePop);
    } else if (floor === 2) {
      spawnItem('jade_ruyi', 0.48, 0.86, animatePop);
      spawnItem('gold_giant', 0.28, 0.68, animatePop);
      spawnItem('gold_giant', 0.54, 0.90, animatePop);
    } else {
      spawnItem('gold_giant', 0.52, 0.90, animatePop);
    }

    const blindCount = crew.length < CREW_ORDER.length ? 2 : 1;
    for (let i = 0; i < blindCount; i++) {
      spawnItem('blind_box', 0.22 + i * 0.20, 0.58 + i * 0.24, animatePop);
    }
    spawnItem('red_packet', 0.10, 0.46, animatePop);
    spawnItem('red_packet', 0.30, 0.70, animatePop);
    spawnItem('tnt_barrel', 0.28, 0.68, animatePop);
    if (floor >= 2) {
      spawnItem('tnt_barrel', 0.46, 0.84, animatePop);
    }

    // Place 2 rocks near mid-field plus surrounding gold nuggets so TNT blasts feel awesome!
    const tnt = items[items.length - 1];
    if (tnt) {
      const rx = Math.max(42, Math.min(width - 42, tnt.x + (tnt.x < width * 0.5 ? 58 : -58)));
      const ry = Math.min(mineBottom - 28, tnt.y + 18);
      items.push({
        type: 'rock',
        x: rx,
        y: ry,
        r: ITEM_SPECS.rock.r,
        value: ITEM_SPECS.rock.value,
        reelSpeed: ITEM_SPECS.rock.reelSpeed,
        label: ITEM_SPECS.rock.label,
        seed: 1.7,
        popIn: animatePop ? 0.1 : 1,
      });
    }
    spawnItem('rock', 0.18, 0.52, animatePop);
    const smallCount = floor >= 3 ? 2 : 4;
    for (let i = 0; i < smallCount; i++) {
      spawnItem('gold_small', 0.08, 0.85, animatePop);
    }
  }

  function spawnCoinFountain(ox, oy, count = 14) {
    const safe = bridge.getSafeRect();
    const targetX = safe.left + 72;
    const targetY = safe.top + 18;
    const allowed = Math.min(count, Math.max(4, 64 - coinArcs.length));
    for (let i = 0; i < allowed; i++) {
      const a = -Math.PI * (0.15 + Math.random() * 0.70);
      const sp = 160 + Math.random() * 220;
      coinArcs.push({
        x: ox + (Math.random() - 0.5) * 24,
        y: oy,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 70,
        tx: targetX,
        ty: targetY,
        t: 0,
        dur: 0.48 + Math.random() * 0.24,
        r: 7 + (i % 3) * 1.5,
        spin: Math.random() * 6.28,
      });
    }
  }

  function advanceToNextVaultFloor() {
    if (phase !== 'play') return;
    vaultFloor++;
    prevVaultTarget = wealth;
    const stdNext = computeStandardVaultTarget(vaultFloor);
    const minDelta = Math.round((850 + (vaultFloor - 2) * 280) * Math.min(2.6, 1 + (vaultFloor - 2) * 0.15));
    vaultTarget = Math.max(stdNext, wealth + minDelta);
    timeLeft = Math.min(MAX_FLOOR_TIME, timeLeft + FLOOR_TIME_BONUS);
    tierUnlocked = Math.max(tierUnlocked, Math.min(3, vaultFloor - 1));
    vaultBgKey = '';

    audio.play('win', 0.92, 1.08);
    audio.play('firework', 0.92, 1.02);
    juice.hitStop(0.052);
    juice.flash('#FEF08A', 0.32, 0.12);
    juice.punch(16, 0, 1, 0.032);
    juice.ring(width * 0.5, (mineTop + mineBottom) * 0.45, 190, '#FFD43B');
    juice.burst(width * 0.24, mineTop + 72, 24, ['#FFD43B', '#FF595E', '#38BDF8', '#FFFBEB'], 350, 7.5);
    juice.burst(width * 0.76, mineTop + 72, 24, ['#FFD43B', '#34D399', '#F472B6', '#FFFBEB'], 350, 7.5);

    const floorToast = vaultFloor === 2
      ? `🧨 轰开第 2 层皇家地宫! 时间 +${FLOOR_TIME_BONUS}秒 · 刷新翡翠玉如意!`
      : `🧨 轰开第 ${vaultFloor} 层皇家地宫! 时间 +${FLOOR_TIME_BONUS}秒 · 刷新夜明珠聚宝盆!`;
    juice.floatText(width * 0.5, mineTop + 34, floorToast, '#FDE047', 19.5);

    populateVaultFloor(vaultFloor, true);
  }

  function checkFloorBreakthroughOrClear() {
    if (phase !== 'play') return;
    if (wealth >= vaultTarget) {
      advanceToNextVaultFloor();
      return;
    }
    const valuableCount = items.filter((it) => it.type !== 'rock').length;
    if (valuableCount <= 1 && !claw.hooked) {
      advanceToNextVaultFloor();
    }
  }

  function awardWealth(amount, fxX, fxY, labelText, color = '#FFD43B', coinCount = 12) {
    wealth += amount;
    wealthPop = 1;
    progress.score = wealth;
    const goalRes = endlessGoal.updateScore(wealth);
    spawnCoinFountain(fxX, fxY, coinCount);
    if (labelText) {
      juice.floatText(fxX, fxY - 18, labelText, color, 24);
    }
    if (goalRes.justBrokeBest) {
      juice.floatText(width * 0.5, deckY + 26, '🏆 打破历史最高福分纪录!', '#FEF08A', 20);
    }
    checkFloorBreakthroughOrClear();
  }

  function triggerTntExplosion(barrel) {
    audio.play('slam', 0.88, 0.96);
    audio.play('firework', 0.90, 1.02);
    juice.hitStop(0.048);
    juice.flash('#FEF08A', 0.28, 0.10);
    juice.slash(barrel.x, barrel.y, claw.angle + 0.25, 138, '#FFFBEB', 9, true);
    juice.punch(14, -Math.sin(claw.angle), -Math.cos(claw.angle), 0.028);
    juice.burst(barrel.x, barrel.y, 34, ['#FF595E', '#FFD43B', '#FF922B', '#FFF3BF'], 380, 7.5);
    juice.ring(barrel.x, barrel.y, 132, '#FF922B');
    juice.ring(barrel.x, barrel.y, 92, '#FFD43B');

    const blastR = 128;
    let blastedBonus = barrel.value;
    let collectedCount = 0;
    const secondaryBarrels = [];

    for (let i = items.length - 1; i >= 0; i--) {
      const other = items[i];
      const dx = other.x - barrel.x;
      const dy = other.y - barrel.y;
      if (dx * dx + dy * dy <= (blastR + other.r) * (blastR + other.r)) {
        items.splice(i, 1);
        if (other.type === 'tnt_barrel') {
          secondaryBarrels.push(other);
        } else if (other.type === 'rock') {
          juice.burst(other.x, other.y, 12, ['#94A3B8', '#CBD5E1', '#FFD43B'], 220, 5.5);
          blastedBonus += 88;
        } else {
          collectedCount++;
          blastedBonus += other.value;
          spawnCoinFountain(other.x, other.y, 9);
          juice.burst(other.x, other.y, 12, ['#FFD43B', '#FFF3BF'], 220, 5.5);
          if (other.type === 'blind_box' && crew.length < CREW_ORDER.length) {
            const rescued = CREW_ORDER[crew.length];
            crew.push(rescued);
            audio.play('giggle', 0.8, 1.08);
          }
        }
      }
    }

    const msg = collectedCount > 0
      ? `💥 连环炸矿! 秒收${collectedCount}宝 +${blastedBonus}福分`
      : `💥 爆竹轰石! +${blastedBonus}福分`;
    awardWealth(blastedBonus, barrel.x, barrel.y, msg, '#FFD43B', 16);

    for (let k = 0; k < secondaryBarrels.length; k++) {
      triggerTntExplosion(secondaryBarrels[k]);
    }
    checkFloorBreakthroughOrClear();
  }

  function activateSupersonicYank() {
    if (fishCharge < 3) return false;
    if (claw.state === 'reel' && claw.hooked) {
      fishCharge = 0;
      fishArmed = false;
      claw.supersonic = true;
      fishSlapAnim = 1;
      audio.play('fish_slap', 0.88, 1.04);
      audio.play('rocket', 0.82, 1.12);
      const hx = pivotX + Math.sin(claw.angle) * claw.len;
      const hy = pivotY + Math.cos(claw.angle) * claw.len;
      juice.slash(hx, hy, claw.angle + Math.PI * 0.5, 112, '#7DD3FC', 8, true);
      juice.punch(12, -Math.sin(claw.angle), -Math.cos(claw.angle), 0.024);
      juice.burst(hx, hy, 22, ['#38BDF8', '#FFD43B', '#FFF3BF'], 320, 6.5);
      juice.ring(hx, hy, 96, '#38BDF8');
      juice.floatText(width * 0.5, deckY + 46, '🐟 咸鱼神力秒拉! +188福分暴击!', '#7DD3FC', 23);
      return true;
    }
    if (!fishArmed) {
      fishArmed = true;
      audio.play('boing', 0.76, 1.15);
      juice.floatText(width * 0.5, skillBtn.y - 18, '🐟 已蓄力! 下一钩抓宝自动秒拉!', '#7DD3FC', 20);
      return true;
    }
    return false;
  }

  function completeReelCapture() {
    const it = claw.hooked;
    const wasSupersonic = claw.supersonic;
    claw.hooked = null;
    claw.supersonic = false;
    claw.state = 'swing';
    claw.len = claw.minLen;

    if (!it) return;

    grabsCount++;
    if (!wasSupersonic) {
      fishCharge = Math.min(3, fishCharge + 1);
    }

    const fishBonus = wasSupersonic ? Math.round(188 * getFloorValueMult()) : 0;

    if (it.type === 'blind_box') {
      if (crew.length < CREW_ORDER.length) {
        const nextEggy = CREW_ORDER[crew.length];
        crew.push(nextEggy);
        audio.play('win', 0.82, 1.06);
        audio.play('giggle', 0.82, 1.08);
        juice.punch(9, 0, -1, 0.020);
        juice.burst(pivotX, deckY - 18, 26, ['#FF7EB6', '#4CC9F0', '#FFD43B', '#8CE99A'], 310, 7);
        awardWealth(
          it.value + fishBonus,
          pivotX,
          deckY + 18,
          `🥚 救出六小只! 永久拉速+${crew.length * 28}%!`,
          '#FF7EB6',
          14
        );
      } else {
        const fullBonus = Math.round(1088 * getFloorValueMult()) + fishBonus;
        audio.play('win', 0.82);
        awardWealth(fullBonus, pivotX, deckY + 18, `🥚 六小只满编暴击 +${fullBonus.toLocaleString()}福分!`, '#FFD43B', 18);
      }
    } else if (it.type === 'treasure_bowl') {
      audio.play('win', 0.90, 1.04);
      audio.play('firework', 0.88);
      audio.play('coin', 0.88, 1.15);
      juice.flash('#FEF08A', 0.25, 0.10);
      juice.punch(16, 0, -1, 0.032);
      juice.slash(pivotX, deckY + 20, 0.35, 145, '#FFFBEB', 9, true);
      juice.burst(width * 0.5, deckY + 34, 42, ['#FFD43B', '#FFFBEB', '#F472B6', '#38BDF8'], 420, 8.5);
      juice.ring(width * 0.5, deckY + 24, 175, '#FFD43B');
      awardWealth(
        it.value + fishBonus,
        pivotX,
        deckY + 26,
        `👑 镇海聚宝盆满贯! +${(it.value + fishBonus).toLocaleString()}福分`,
        '#FDE047',
        32
      );
    } else if (it.type === 'dragon_pearl' || it.type === 'jade_ruyi') {
      audio.play('coin', 0.86, 1.18);
      audio.play('combo', 0.80, 1.16);
      juice.punch(10, 0, -1, 0.022);
      const col = it.type === 'dragon_pearl' ? '#7DD3FC' : '#6EE7B7';
      juice.burst(pivotX, deckY + 12, 24, [col, '#FFD43B', '#FFFFFF'], 310, 6.5);
      awardWealth(
        it.value + fishBonus,
        pivotX,
        deckY + 20,
        `✨ ${it.label} +${(it.value + fishBonus).toLocaleString()}福分!`,
        col,
        20
      );
    } else if (it.type === 'rock') {
      audio.play('crack', 0.65, 0.85);
      awardWealth(it.value + fishBonus, pivotX, deckY + 18, `🪨 +${it.value + fishBonus}福分`, '#CBD5E1', 4);
    } else {
      audio.playCombo('coin', Math.min(9, grabsCount - 1), 0.85);
      if (it.type === 'gold_giant') {
        audio.play('combo', 0.72, 1.05);
        juice.punch(8, 0, -1, 0.018);
      } else {
        juice.punch(5, 0, -1, 0.010);
      }
      juice.burst(pivotX, deckY + 12, it.type === 'gold_giant' ? 24 : 14, ['#FFD43B', '#FFF3BF', '#FF595E'], 280, 6.5);
      awardWealth(
        it.value + fishBonus,
        pivotX,
        deckY + 20,
        `🪙 +${(it.value + fishBonus).toLocaleString()}福分`,
        '#FFD43B',
        it.type === 'gold_giant' ? 20 : 12
      );
    }

    checkFloorBreakthroughOrClear();
  }

  function launchClaw() {
    if (claw.state === 'swing') {
      claw.state = 'shoot';
      claw.bufferedTap = false;
      audio.play('jump', 0.68, 1.22);
    } else if (claw.state === 'reel') {
      if (claw.len <= claw.minLen + 26) {
        claw.bufferedTap = true;
      } else if (claw.hooked && !claw.supersonic) {
        // Extra-Juicy Tap-to-Boost Reeling (狂点帮拉加速): instant 40px tug + golden spark burst + rising coin/pop pitch!
        claw.len = Math.max(claw.minLen, claw.len - 40);
        yankSurge = 1.0;
        yankHop = 1.0;
        yankTapsOnCurrent++;
        const hx = pivotX + Math.sin(claw.angle) * claw.len;
        const hy = pivotY + Math.cos(claw.angle) * claw.len;
        const pitchStep = Math.min(9, yankTapsOnCurrent - 1);
        audio.playCombo('pop', pitchStep, 0.72);
        audio.play('coin', 0.66, Math.min(1.78, 1.08 + pitchStep * 0.075), 18);
        juice.slash(hx, hy, claw.angle + Math.PI * 0.5, 68, '#FFFBEB', 6.5, true);
        juice.punch(5.5, -Math.sin(claw.angle), -Math.cos(claw.angle), 0.013);
        juice.burst(hx, hy, 14, ['#FFD43B', '#FFFBEB', '#FDE047', '#FF922B'], 265, 5.5);
        juice.burst(pivotX, pivotY + 6, 6, ['#FFD43B', '#FFFBEB'], 180, 4.2);
        juice.ring(hx, hy, 48, '#FFD43B');
        juice.ring(pivotX, pivotY + 8, 34, '#FEF08A');
        if (yankTapsOnCurrent === 1 || yankTapsOnCurrent % 3 === 0) {
          juice.floatText(hx, Math.max(deckY + 34, hy - 24), `⚡ 狂拉加速 ×${yankTapsOnCurrent}!`, '#FEF08A', 19);
        }
        if (claw.len <= claw.minLen) {
          completeReelCapture();
        }
      }
    }
  }

  function findAimedItem() {
    const sx = Math.sin(claw.angle);
    const sy = Math.cos(claw.angle);
    let best = null;
    let bestDist = 1e9;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const dx = it.x - pivotX;
      const dy = it.y - pivotY;
      const proj = dx * sx + dy * sy;
      if (proj <= claw.minLen) continue;
      const perp = Math.abs(dx * sy - dy * sx);
      const hitR = getGrabHitRadius(it);
      if (perp <= hitR) {
        const entryDist = proj - Math.sqrt(Math.max(0, hitR * hitR - perp * perp));
        if (entryDist < bestDist) {
          bestDist = entryDist;
          best = it;
        }
      }
    }
    return best;
  }

  function resetGame() {
    phase = 'play';
    cashedOut = false;
    timeLeft = INITIAL_FLOOR_TIME;
    wealth = 0;
    wealthPop = 0;
    grabsCount = 0;
    vaultFloor = 1;
    prevVaultTarget = 0;
    vaultTarget = computeStandardVaultTarget(1);
    tierUnlocked = 0;
    endlessGoal.reset();
    crew.length = 0;
    coinArcs.length = 0;
    fishCharge = 2;
    fishArmed = false;
    fishSlapAnim = 0;
    heavyCatchCount = 0;
    yankSurge = 0;
    yankHop = 0;
    yankTapsOnCurrent = 0;
    claw.state = 'swing';
    claw.swingPhase = 0;
    claw.angle = 0;
    claw.len = claw.minLen;
    claw.hooked = null;
    claw.supersonic = false;
    claw.bufferedTap = false;
    vaultBgKey = '';
    juice.clear();
    populateVaultFloor(1, false);
  }

  return {
    playable() { return true; },
    layout(w, h) {
      const first = items.length === 0 && phase === 'play' && time === 0;
      updateLayout(w, h);
      if (first) {
        resetGame();
      } else {
        // Keep existing mine items inside updated viewport bounds cleanly
        for (let i = 0; i < items.length; i++) {
          const it = items[i];
          it.x = Math.max(it.r + 16, Math.min(w - it.r - 16, it.x));
          it.y = Math.max(mineTop + it.r, Math.min(mineBottom - it.r, it.y));
        }
      }
    },
    restart() {
      resetGame();
    },
    update(dt) {
      const simDt = juice.consumeDt(dt);
      time += simDt;
      juice.update(dt);
      if (wealthPop > 0) wealthPop = Math.max(0, wealthPop - simDt * 3.5);
      if (fishSlapAnim > 0) fishSlapAnim = Math.max(0, fishSlapAnim - simDt * 2.6);
      if (yankSurge > 0) yankSurge = Math.max(0, yankSurge - simDt * 4.6);
      if (yankHop > 0) yankHop = Math.max(0, yankHop - simDt * 6.5);

      // Animate spawned treasure pop-in
      for (let i = 0; i < items.length; i++) {
        if (items[i].popIn < 1) {
          items[i].popIn = Math.min(1, items[i].popIn + simDt * 3.8);
        }
      }

      // Animate coin fountain flying into wealth badge
      for (let i = coinArcs.length - 1; i >= 0; i--) {
        const c = coinArcs[i];
        c.t += simDt;
        c.spin += simDt * 14;
        if (c.t >= c.dur) {
          coinArcs.splice(i, 1);
          continue;
        }
        const p = c.t / c.dur;
        if (p < 0.35) {
          c.vy += 420 * simDt;
          c.x += c.vx * simDt;
          c.y += c.vy * simDt;
        } else {
          const pull = Math.min(1, simDt * 14);
          c.x += (c.tx - c.x) * pull;
          c.y += (c.ty - c.y) * pull;
        }
      }

      if (phase !== 'play') return;

      timeLeft = Math.max(0, timeLeft - simDt);
      if (timeLeft <= 0) {
        if (wealth >= vaultTarget) {
          advanceToNextVaultFloor();
        } else {
          cashedOut = false;
          phase = 'over';
          progress.score = wealth;
          endlessGoal.updateScore(wealth);
          audio.play('win', 0.86);
          audio.play('firework', 0.8);
          return;
        }
      }

      // Claw state machine (+28% snappy launch speed & +30% high-tempo retraction speed!)
      const crewMult = getCrewMultiplier();
      if (claw.state === 'swing') {
        claw.swingPhase += simDt * 2.15;
        claw.angle = Math.sin(claw.swingPhase) * 1.18;
        claw.len = claw.minLen;
        if (claw.bufferedTap) {
          launchClaw();
        }
      } else if (claw.state === 'shoot') {
        const shootSpd = 845 * (1 + crew.length * 0.06);
        claw.len += shootSpd * simDt;
        const cx = pivotX + Math.sin(claw.angle) * claw.len;
        const cy = pivotY + Math.cos(claw.angle) * claw.len;

        // Hit check against treasures (+12% generous treasure lock-on radius; treasures prioritized over rocks)
        let hitIndex = -1;
        for (let i = 0; i < items.length; i++) {
          const it = items[i];
          const dx = cx - it.x;
          const dy = cy - it.y;
          const hitR = getGrabHitRadius(it);
          if (dx * dx + dy * dy <= hitR * hitR) {
            hitIndex = i;
            if (it.type !== 'rock') break;
          }
        }

        if (hitIndex >= 0) {
          const caught = items.splice(hitIndex, 1)[0];
          if (caught.type === 'tnt_barrel') {
            triggerTntExplosion(caught);
            claw.hooked = null;
            claw.supersonic = true; // Fast snap-back after explosion!
            claw.state = 'reel';
          } else {
            claw.hooked = caught;
            claw.state = 'reel';
            yankTapsOnCurrent = 0;
            yankSurge = 0;
            if (caught.reelSpeed <= 420 && caught.type !== 'rock') {
              heavyCatchCount++;
            }

            const dirX = Math.sin(claw.angle);
            const dirY = Math.cos(claw.angle);
            if (caught.value >= 500) {
              // Metallic high-value latch crunch: 42ms hitstop + cross-spark + directional camera kick!
              const sparkCol = ITEM_SPECS[caught.type]?.color || '#FFD43B';
              juice.hitStop(0.042);
              juice.slash(caught.x, caught.y, claw.angle + 0.35, caught.r * 3.2, '#FFFBEB', 7.5, true);
              juice.punch(9, dirX, dirY, 0.022);
              juice.burst(caught.x, caught.y, 14, ['#FFFBEB', sparkCol, '#FFD43B'], 260, 6);
              audio.play('crack', 0.62, 1.32);
            } else if (caught.type !== 'rock') {
              juice.slash(caught.x, caught.y, claw.angle, caught.r * 2.3, '#FFD43B', 5.5, false);
              juice.punch(5, dirX, dirY, 0.012);
            }

            audio.play('pop', 0.74, caught.reelSpeed < 315 ? 0.86 : 1.12);
            juice.ring(caught.x, caught.y, caught.r * 1.9, '#FFD43B');
            if (fishArmed && fishCharge >= 3) {
              activateSupersonicYank();
            }
          }
        } else if (cx <= 16 || cx >= width - 16 || cy >= mineBottom + 6) {
          // Missed -> snappy +30% empty retract
          claw.hooked = null;
          claw.supersonic = false;
          claw.state = 'reel';
          audio.play('click', 0.45, 0.9);
        }
      } else if (claw.state === 'reel') {
        let baseSpd = 988;
        if (claw.hooked) {
          baseSpd = claw.hooked.reelSpeed * crewMult + yankSurge * 380;
        }
        if (claw.supersonic) {
          baseSpd = 2150;
        }
        claw.len -= baseSpd * simDt;
        if (claw.len <= claw.minLen) {
          completeReelCapture();
        }
      }
    },
    pointer(type, pt) {
      if (type !== 'pointerdown') return;
      audio.unlock();

      const hitSound = soundRect && hitRect(pt, soundRect);
      const hitCashOut = phase === 'play' && cashOutRect && hitRect(pt, cashOutRect);
      if (hitSound && (!hitCashOut || Math.abs(pt.y - hudRow1Y) <= Math.abs(pt.y - hudRow2Y))) {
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

      if (hitCashOut) {
        cashedOut = true;
        phase = 'over';
        progress.score = wealth;
        endlessGoal.updateScore(wealth);
        audio.play('win', 0.88);
        audio.play('coin', 0.84, 1.15);
        return;
      }

      if (hitRect(pt, skillBtn)) {
        if (!activateSupersonicYank()) {
          audio.play('click', 0.5, 0.85);
          juice.floatText(width * 0.5, skillBtn.y - 16, `再抓 ${3 - fishCharge} 次充满咸鱼神力!`, '#CBD5E1', 18);
        }
        return;
      }

      // Tap anywhere on the minefield launches claw (or yanks rope faster during heavy reel!)
      launchClaw();
    },
    draw(ctx, w, h) {
      const safe = bridge.getSafeRect();
      const frenzy = phase === 'play' && timeLeft <= 9;

      // 0. Offscreen-baked full-bleed background clear (-28..w+28, -28..h+28) -> 100% immune to C2D-06 & shake seams!
      drawCachedBg(ctx, w, h, frenzy ? '#690818' : '#43050F', '#160602', '#2D1003');

      ctx.save();
      juice.applyShake(ctx, w, h);

      // 1 & 2. Pre-baked Upper Palace Horizon Sky + Subterranean Golden Vault + Spotlight Cone (zero cross-frame CanvasGradient!)
      ensureVaultBg(w, h, frenzy, tierUnlocked >= 2);
      if (vaultBgReady && vaultBgCanvas) {
        ctx.drawImage(vaultBgCanvas, -28, 0, w + 56, h);
      }

      // Ambient gold dust (opaque hex + globalAlpha -> never pollutes Native 2D fillStyle alpha!)
      ctx.save();
      ctx.fillStyle = '#FFE066';
      for (let i = 0; i < 16; i++) {
        const sx = (i * 79.3 + 22) % w;
        const sy = mineTop + ((i * 97.1 + 14) % Math.max(80, mineBottom - mineTop));
        ctx.globalAlpha = 0.08 + 0.12 * Math.abs(Math.sin(time * 2 + i));
        ctx.beginPath();
        ctx.arc(sx, sy, 2 + (i % 3), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 3. Top Treasure Boat Deck & Rescued Eggy Crew
      const isReelingHeavy = claw.state === 'reel' && claw.hooked;
      const heaveBoost = yankHop > 0 ? Math.sin(yankHop * Math.PI) * 9 : 0;
      const tugPull = isReelingHeavy ? Math.sin(time * 18) * 5 + heaveBoost * 0.6 : 0;

      // Horizontal golden capstan tug-rope when crew helps pull!
      if (crew.length > 0) {
        ctx.strokeStyle = yankSurge > 0.15 ? '#FFFBEB' : 'rgba(255, 212, 59, 0.8)';
        ctx.lineWidth = yankSurge > 0.15 ? 4.4 : 3.5;
        ctx.beginPath();
        ctx.moveTo(pivotX - 135, deckY - 16);
        ctx.lineTo(pivotX + 148, deckY - 16);
        ctx.stroke();
      }

      // Draw rescued Official Eggy helpers on deck!
      for (let i = 0; i < crew.length; i++) {
        const eid = crew[i];
        const ex = Math.max(28, Math.min(w - 28, pivotX + CREW_SLOTS_X[i]));
        const hop = (isReelingHeavy ? Math.abs(Math.sin(time * 14 + i)) * 5 : Math.abs(Math.sin(time * 4 + i)) * 3) + heaveBoost * 0.7;
        const lean = isReelingHeavy ? (CREW_SLOTS_X[i] < 0 ? -0.20 - yankHop * 0.10 : 0.20 + yankHop * 0.10) : 0;
        const pose = eid === 'green' ? 'happy' : 'pose';
        drawSprite(ctx, assets.getEggy(eid, pose), ex + tugPull * 0.4, deckY - 22 - hop, 48, 48, {
          rot: lean,
          shadow: true,
        });
      }

      // Hero Caishen Eggy operating the Golden Winch
      const heroX = pivotX - 34;
      const heroHop = (isReelingHeavy ? Math.abs(Math.sin(time * 16)) * 6 : Math.abs(Math.sin(time * 3.6)) * 4) + heaveBoost;
      const heroImg = (tierUnlocked >= 2 || frenzy)
        ? assets.getEggy('red', 'pose')
        : assets.getEggy('yellow', 'pose');
      drawSprite(ctx, heroImg, heroX, deckY - 28 - heroHop, 66, 66, {
        rot: isReelingHeavy ? -0.14 - yankHop * 0.12 : 0,
        shadow: true,
      });
      drawCaishenCrown(ctx, heroX, deckY - 56 - heroHop, 0.56);

      // Ornate Crimson-Gold Boat Deck Beam (crisp layered opaque hex fills -> 100% C2D-06 immune!)
      ctx.fillStyle = '#7F0A17';
      roundRectPath(ctx, 10, deckY - 7, w - 20, 15, 7.5);
      ctx.fill();
      ctx.fillStyle = '#DC2626';
      roundRectPath(ctx, 10, deckY - 7, w - 20, 9.5, 6);
      ctx.fill();
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 2.4;
      roundRectPath(ctx, 10, deckY - 7, w - 20, 15, 7.5);
      ctx.stroke();

      // Golden Winch Pulley Housing at (pivotX, pivotY)
      ctx.fillStyle = yankSurge > 0.15 ? '#F59E0B' : '#B45309';
      roundRectPath(ctx, pivotX - 16, deckY - 14, 32, 22, 7);
      ctx.fill();
      ctx.strokeStyle = '#FFF9DB';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Crew Permanent Speed Boost Tag right beside winch
      if (crew.length > 0) {
        drawBadge(ctx, Math.min(w - 58, pivotX + 68), deckY + 19, `⚡六小只拉速 +${crew.length * 28}%`, {
          bg: 'rgba(68, 12, 24, 0.85)',
          color: '#FDE047',
          border: '#FFD43B',
          fontSize: 11,
          padX: 8,
          h: 20,
        });
      }

      // 4. Underground Vault Treasures
      for (let i = 0; i < items.length; i++) {
        drawTreasureItem(ctx, items[i], time);
      }

      // 5. Dotted Aim Sightline (while swinging) + Braided Golden Rope + Claw + Hooked Treasure
      const clawX = pivotX + Math.sin(claw.angle) * claw.len;
      const clawY = pivotY + Math.cos(claw.angle) * claw.len;
      let lockedTreasure = null;

      if (claw.state === 'swing' && phase === 'play') {
        const aimed = findAimedItem();
        const isTreasure = aimed && aimed.type !== 'rock';
        if (isTreasure) lockedTreasure = aimed;

        const aimDist = aimed
          ? Math.hypot(aimed.x - pivotX, aimed.y - pivotY) - aimed.r * 0.4
          : Math.min(255, (mineBottom - pivotY) * 0.82);

        ctx.save();
        ctx.strokeStyle = isTreasure
          ? 'rgba(253, 224, 71, 0.94)'
          : (aimed ? 'rgba(148, 163, 184, 0.52)' : 'rgba(255, 243, 191, 0.36)');
        ctx.lineWidth = isTreasure ? 3.0 : 2.0;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(clawX, clawY);
        ctx.lineTo(pivotX + Math.sin(claw.angle) * aimDist, pivotY + Math.cos(claw.angle) * aimDist);
        ctx.stroke();
        ctx.setLineDash([]);

        // Live Raycast Target Lock-On Reticle + floating 🎯 点屏出钩! tag when lined up with loot!
        if (isTreasure) {
          const pulse = Math.sin(time * 13);
          const retR = aimed.r + 7 + pulse * 3;

          ctx.save();
          ctx.globalAlpha = 0.16;
          ctx.fillStyle = '#FDE047';
          ctx.beginPath();
          ctx.arc(aimed.x, aimed.y, retR + 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          ctx.strokeStyle = '#FDE047';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.arc(aimed.x, aimed.y, retR, 0, Math.PI * 2);
          ctx.stroke();

          // 4 crisp golden crosshair lock ticks around the treasure
          ctx.strokeStyle = '#FFFBEB';
          ctx.lineWidth = 2.4;
          ctx.lineCap = 'round';
          for (let k = 0; k < 4; k++) {
            const ang = (k * Math.PI) * 0.5 + time * 1.4;
            ctx.beginPath();
            ctx.moveTo(aimed.x + Math.cos(ang) * (retR - 4), aimed.y + Math.sin(ang) * (retR - 4));
            ctx.lineTo(aimed.x + Math.cos(ang) * (retR + 6), aimed.y + Math.sin(ang) * (retR + 6));
            ctx.stroke();
          }

          const tagScale = grabsCount === 0 ? 1 + pulse * 0.065 : 1 + pulse * 0.035;
          const tagX = Math.max(66, Math.min(w - 66, aimed.x));
          const aboveY = aimed.y - aimed.r - 24;
          const tagY = aboveY >= mineTop - 10 ? aboveY : Math.min(mineBottom - 16, aimed.y + aimed.r + 24);
          ctx.save();
          ctx.translate(tagX, tagY);
          ctx.scale(tagScale, tagScale);
          drawBadge(ctx, 0, 0, '🎯 点屏出钩!', {
            bg: 'rgba(153, 18, 28, 0.94)',
            color: '#FEF08A',
            border: '#FFD43B',
            fontSize: grabsCount === 0 ? 13 : 11.5,
            padX: 10,
            h: grabsCount === 0 ? 25 : 22,
          });
          ctx.restore();
        } else if (aimed) {
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.58)';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(aimed.x, aimed.y, aimed.r + 5, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Braided Golden Rope (blazes white-gold on tap-to-yank surge!)
      ctx.save();
      ctx.strokeStyle = claw.supersonic
        ? '#7DD3FC'
        : (fishArmed ? '#38BDF8' : (yankSurge > 0.1 ? '#FFFBEB' : '#FFD43B'));
      ctx.lineWidth = claw.supersonic ? 5.5 : (3.8 + yankSurge * 2.4);
      ctx.beginPath();
      ctx.moveTo(pivotX, pivotY);
      ctx.lineTo(clawX, clawY);
      ctx.stroke();
      ctx.restore();

      // If reeling a treasure, render it clutched right inside the golden pincers!
      if (claw.hooked) {
        const holdDist = claw.hooked.r * 0.62 + 12;
        claw.hooked.x = pivotX + Math.sin(claw.angle) * (claw.len + holdDist);
        claw.hooked.y = pivotY + Math.cos(claw.angle) * (claw.len + holdDist);
        drawTreasureItem(ctx, claw.hooked, time);
      }

      drawGoldenClaw(
        ctx,
        clawX,
        clawY,
        claw.angle,
        claw.hooked ? 0.08 : (claw.state === 'shoot' ? 0.42 : 0.28),
        claw.supersonic || fishArmed
      );

      // Animated Giant Salted Fish slapping winch during supersonic yank!
      if (fishSlapAnim > 0) {
        const p = 1 - fishSlapAnim;
        const fx = pivotX + 86 - Math.sin(p * Math.PI) * 95;
        const fy = deckY + 8 - Math.sin(p * Math.PI) * 22;
        drawSprite(ctx, assets.getProp('prop_fish'), fx, fy, 118, 118, {
          rot: -0.6 + p * 1.9,
          alpha: Math.min(1, fishSlapAnim * 2.2),
        });
      }

      // First-second intuitive tap prompt OR active Tap-to-Boost Reeling (狂点帮拉加速) badge near claw!
      if (grabsCount === 0 && claw.state === 'swing' && !lockedTreasure && time < 5.5) {
        drawBadge(ctx, w * 0.5, deckY + 38, '👆 看准虚线瞄宝物 · 点屏出钩!', {
          bg: 'rgba(20, 6, 4, 0.82)',
          color: '#FFF3BF',
          border: 'rgba(255,212,59,0.65)',
          fontSize: 13,
          h: 26,
        });
      } else if (
        claw.state === 'reel' &&
        claw.hooked &&
        !claw.supersonic &&
        claw.hooked.type !== 'rock' &&
        claw.len > claw.minLen + 44 &&
        (claw.hooked.reelSpeed <= 420 || yankTapsOnCurrent > 0)
      ) {
        const boosting = yankSurge > 0.12;
        const cueScale = 1 + Math.sin(time * (boosting ? 18 : 11)) * (boosting ? 0.075 : 0.055);
        const cueX = Math.max(84, Math.min(w - 84, clawX));
        const cueY = Math.max(deckY + 36, Math.min(mineBottom - 26, clawY - 30));
        const cueLabel = yankTapsOnCurrent > 0
          ? `⚡ 狂点帮拉加速 ×${yankTapsOnCurrent}!`
          : '👆 狂点帮拉加速!';
        ctx.save();
        ctx.translate(cueX, cueY);
        ctx.scale(cueScale, cueScale);
        drawBadge(ctx, 0, 0, cueLabel, {
          bg: boosting ? 'rgba(180, 83, 9, 0.94)' : 'rgba(153, 18, 28, 0.92)',
          color: '#FEF08A',
          border: boosting ? '#FFFBEB' : '#FFD43B',
          fontSize: 12.5,
          padX: 10,
          h: 24,
        });
        ctx.restore();
      }

      // 6. Flying Fountain Gold Coins
      for (let i = 0; i < coinArcs.length; i++) {
        const c = coinArcs[i];
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.scale(Math.max(0.25, Math.abs(Math.cos(c.spin))), 1);
        ctx.fillStyle = '#FFD43B';
        ctx.beginPath();
        ctx.arc(0, 0, c.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFF9DB';
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.restore();
      }

      juice.draw(ctx);
      ctx.restore();

      // 7. Clean 2-Row Endless Vault Top HUD (100% inside safeRect & clear of Douyin top-right capsule!)
      const row1Y = safe.top + 18;
      const row2Y = safe.top + 50;
      hudRow1Y = row1Y;
      hudRow2Y = row2Y;
      const row1Right = Math.min(safe.right, bridge.getRightSafeX(row1Y, 6));
      const row2Right = Math.min(safe.right, bridge.getRightSafeX(row2Y, 6));

      soundRect = drawSoundButton(ctx, row1Right - 20, row1Y, audio.muted);

      const availRow1W = Math.max(180, (row1Right - 46) - safe.left);
      const wealthMaxW = Math.min(148, Math.floor(availRow1W * 0.52));
      const floorMaxW = Math.max(96, availRow1W - wealthMaxW - 6);

      const popScale = 1 + Math.sin(wealthPop * Math.PI) * 0.12;
      ctx.save();
      ctx.translate(safe.left + wealthMaxW * 0.5, row1Y);
      ctx.scale(popScale, popScale);
      drawBadge(ctx, 0, 0, `🪙 ${wealth.toLocaleString()} 福分`, {
        bg: 'rgba(43, 9, 8, 0.86)',
        color: '#FFD43B',
        border: '#FFD43B',
        fontSize: 14.5,
        padX: 10,
        h: 30,
        maxWidth: wealthMaxW,
      });
      ctx.restore();

      const floorCx = safe.left + wealthMaxW + 6 + floorMaxW * 0.5;
      drawBadge(
        ctx,
        floorCx,
        row1Y,
        frenzy
          ? `🏯 第${vaultFloor}层 · 🔥${Math.ceil(timeLeft)}s`
          : `🏯 第${vaultFloor}层 · ⏱${Math.ceil(timeLeft)}s`,
        {
          bg: frenzy ? 'rgba(220, 38, 38, 0.92)' : 'rgba(43, 9, 8, 0.82)',
          color: frenzy ? '#FEF08A' : '#FFF3BF',
          border: frenzy ? '#FFD43B' : 'rgba(255,212,59,0.45)',
          fontSize: 13.5,
          padX: 10,
          h: 30,
          maxWidth: floorMaxW,
        }
      );

      // Row 2: Live Vault Target Zeigarnik Bar + Voluntary Cash-Out Chip (`🏆收手结算`)
      const row2Span = Math.max(210, row2Right - safe.left);
      const cashW = 88;
      const gap = 8;
      const zW = Math.max(120, Math.min(266, row2Span - cashW - gap));
      const row2StartX = safe.left + (row2Span - (zW + gap + cashW)) * 0.5;
      drawZeigarnikBar(ctx, row2StartX + zW * 0.5, row2Y, vaultGoalView, wealth, {
        w: zW,
        h: 21,
        fill: '#FACC15',
        fillHot: '#FB7185',
        bg: 'rgba(26, 7, 4, 0.88)',
      });
      cashOutRect = drawCashOutChip(ctx, row2StartX + zW + gap + cashW * 0.5, row2Y, '🏆收手结算', {
        w: cashW,
        h: 24,
        bg: '#5C161E',
        bgBottom: '#38090F',
        border: '#FDE047',
        text: '#FEF08A',
      });

      // 8. Bottom Compact Skill Button: 🐟 咸鱼神力拉钩
      const skillReady = fishCharge >= 3;
      const skillPulse = skillReady ? 1 + Math.sin(time * 7) * 0.032 : 1;
      ctx.save();
      ctx.translate(skillBtn.x + skillBtn.w * 0.5, skillBtn.y + skillBtn.h * 0.5);
      ctx.scale(skillPulse, skillPulse);
      ctx.translate(-(skillBtn.x + skillBtn.w * 0.5), -(skillBtn.y + skillBtn.h * 0.5));

      const label = fishArmed
        ? '咸鱼神力已上膛 · 下钩秒拉!'
        : (skillReady
          ? (claw.state === 'reel' && claw.hooked ? '点我咸鱼秒拉上船!' : '咸鱼神力拉钩 (已满)')
          : `咸鱼神力拉钩 (${fishCharge}/3)`);

      drawPillButton(ctx, skillBtn, label, {
        bg: skillReady ? '#38BDF8' : '#3E2723',
        bgBottom: skillReady ? '#0284C7' : '#26140F',
        text: skillReady ? '#FFFBEB' : '#CBD5E1',
        border: skillReady ? '#FDE047' : 'rgba(255,212,59,0.45)',
        fontSize: 15.5,
        icon: '🐟',
        radius: 24,
      });
      ctx.restore();

      // 9. End-of-Match Festive Result Card
      if (phase === 'over') {
        const snap = endlessGoal.getSnapshot(wealth);
        const rank = vaultFloor >= 5
          ? '无尽地宫总掌柜'
          : (vaultFloor >= 3 ? '皇家金库大矿王' : (wealth >= 1600 ? '招财掘金高手' : '新春淘金小蛋'));
        resultBtns = drawResultCard(ctx, w, h, {
          title: cashedOut ? '无尽金库 · 见好就收满载归' : '无尽金库 · 满载归航',
          scoreText: `${wealth.toLocaleString()} 福分`,
          badge: `🏯 闯至第 ${vaultFloor} 层 · ${rank}`,
          subtitle: `共抓宝 ${grabsCount} 次 · 帮手 ${crew.length}/5 只 · 纪录 ${snap.best.toLocaleString()} 福分`,
          img: assets.getEggy('yellow', 'pose'),
          accent: '#FFD43B',
          btnLabel: '再闯无尽黄金金库!',
        });
      }
    },
    cancel() {},
  };
}
