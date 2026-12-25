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

const WORLD_SIZE = 1350;

const GROWTH_TIERS = [
  { lv: 1, minR: 22, nextR: 34, zoom: 1.00, name: '糯米汤圆小蛋', shortName: '汤圆小蛋', accent: '#4ADE80' },
  { lv: 2, minR: 34, nextR: 50, zoom: 0.86, name: '招财福袋胖蛋', shortName: '福袋胖蛋', accent: '#FFD43B' },
  { lv: 3, minR: 50, nextR: 72, zoom: 0.72, name: '威风醒狮巨蛋', shortName: '醒狮巨蛋', accent: '#FB7185' },
  { lv: 4, minR: 72, nextR: 96, zoom: 0.60, name: '金甲战神巨蛋', shortName: '金甲战神', accent: '#FDE047' },
  { lv: 5, minR: 96, nextR: 118, zoom: 0.52, name: '镇海瑞兽天尊', shortName: '瑞兽天尊', accent: '#38BDF8' },
  { lv: 6, minR: 118, nextR: 148, zoom: 0.45, name: '遮天财神巨无霸', shortName: '财神巨无霸', accent: '#F472B6' },
];

const SURVIVOR_POOL = ['magician', 'dancer', 'noble', 'gambler', 'coachman', 'bomber'];
const HUNTER_POOL = [
  { id: 'clown', label: '惊魂小丑' },
  { id: 'catgirl', label: '影爪猫女' },
  { id: 'stella', label: '斯黛拉' },
];

function getTierForRadius(r) {
  for (let i = GROWTH_TIERS.length - 1; i >= 0; i--) {
    if (r >= GROWTH_TIERS[i].minR) return GROWTH_TIERS[i];
  }
  return GROWTH_TIERS[0];
}

// Lv.3 & Lv.4 Festive Red-Gold Lion-Dance Crown (醒狮瑞兽帽)
function drawLionDanceCrown(ctx, cx, cy, scale = 1) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Side crimson ear flaps & white fur pom-poms
  for (const s of [-1, 1]) {
    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.ellipse(s * 24, 4, 9, 13, s * 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFD43B';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#FFFBEB';
    ctx.beginPath();
    ctx.arc(s * 24, -7, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  // Lion dome head
  const g = ctx.createLinearGradient(0, -22, 0, 10);
  g.addColorStop(0, '#EF233C');
  g.addColorStop(1, '#991B1B');
  ctx.beginPath();
  ctx.arc(0, 4, 23, Math.PI, 0);
  ctx.closePath();
  ctx.fillStyle = '#991B1B';
  ctx.fill();
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = '#FFD43B';
  ctx.lineWidth = 2.6;
  ctx.stroke();

  // Fluffy white fur trim along forehead
  for (let k = -2; k <= 2; k++) {
    ctx.fillStyle = '#FFFDF0';
    ctx.beginPath();
    ctx.arc(k * 9, 4, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Expressive Lion-Dance eyes
  for (const s of [-1, 1]) {
    ctx.fillStyle = '#FFD43B';
    ctx.beginPath();
    ctx.arc(s * 10, -5, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.arc(s * 10, -5, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Center golden auspicious horn!
  ctx.fillStyle = '#FDE047';
  ctx.beginPath();
  ctx.moveTo(-5, -16);
  ctx.lineTo(0, -29);
  ctx.lineTo(5, -16);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#B45309';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.restore();
}

// Lv.5 Grand Caishen Winged Crown (遮天财神展翅冠)
function drawCaishenWingedCrown(ctx, cx, cy, scale = 1) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  for (const s of [-1, 1]) {
    ctx.fillStyle = '#FFD43B';
    roundRectPath(ctx, s > 0 ? 18 : -48, -4, 30, 8, 4);
    ctx.fill();
    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.ellipse(s * 46, -1, 14, 8, s * -0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFD43B';
    ctx.lineWidth = 2.2;
    ctx.stroke();
  }

  const g = ctx.createLinearGradient(0, -25, 0, 8);
  g.addColorStop(0, '#FF595E');
  g.addColorStop(1, '#8C0B17');
  ctx.beginPath();
  ctx.arc(0, 4, 24, Math.PI, 0);
  ctx.closePath();
  ctx.fillStyle = '#8C0B17';
  ctx.fill();
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = '#FDE047';
  ctx.lineWidth = 2.8;
  ctx.stroke();

  // Golden ingot jewel on crown front
  ctx.fillStyle = '#FDE047';
  ctx.beginPath();
  ctx.ellipse(0, -3, 12, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(0, -7, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBossNianHorns(ctx, cx, cy, scale = 1) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.scale(s, 1);
    ctx.fillStyle = '#FFD43B';
    ctx.beginPath();
    ctx.moveTo(12, 4);
    ctx.quadraticCurveTo(38, -8, 40, -32);
    ctx.quadraticCurveTo(22, -18, 22, 6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#92400E';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function drawTempleFoodVisual(ctx, it, time, fishImg) {
  const { kind, r } = it;

  if (kind === 'tanghulu') {
    // 🍬 冰糖葫芦
    ctx.strokeStyle = '#D97706';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-r * 0.65, r * 0.75);
    ctx.lineTo(r * 0.65, -r * 0.75);
    ctx.stroke();
    for (let k = -1; k <= 1; k++) {
      ctx.fillStyle = '#EF233C';
      ctx.beginPath();
      ctx.arc(k * r * 0.34, -k * r * 0.34, r * 0.33, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.globalAlpha = 0.75;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(k * r * 0.34 - 2, -k * r * 0.34 - 2, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (kind === 'dumpling') {
    // 🥟 金饺子
    const dg = ctx.createRadialGradient(-3, -3, 2, 0, 0, r);
    dg.addColorStop(0, '#FFFDF0');
    dg.addColorStop(0.6, '#FDE68A');
    dg.addColorStop(1, '#D97706');
    ctx.beginPath();
    ctx.arc(0, r * 0.22, r * 0.82, Math.PI, 0);
    ctx.closePath();
    ctx.fillStyle = '#F59E0B';
    ctx.fill();
    ctx.fillStyle = dg;
    ctx.fill();
    ctx.strokeStyle = '#B45309';
    ctx.lineWidth = 2;
    ctx.stroke();
  } else if (kind === 'orange') {
    // 🍊 吉祥大橘
    const og = ctx.createRadialGradient(-r * 0.2, -r * 0.2, 2, 0, 0, r * 0.85);
    og.addColorStop(0, '#FDBA74');
    og.addColorStop(0.55, '#F97316');
    og.addColorStop(1, '#C2410C');
    ctx.beginPath();
    ctx.arc(0, 2, r * 0.76, 0, Math.PI * 2);
    ctx.fillStyle = '#EA580C';
    ctx.fill();
    ctx.fillStyle = og;
    ctx.fill();
    ctx.fillStyle = '#22C55E';
    ctx.beginPath();
    ctx.ellipse(3, -r * 0.72, 6, 3.2, -0.35, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'redpacket_pile') {
    // 🧧 福袋堆
    for (const ang of [-0.24, 0.20]) {
      ctx.save();
      ctx.rotate(ang);
      ctx.fillStyle = '#DC2626';
      roundRectPath(ctx, -r * 0.56, -r * 0.72, r * 1.12, r * 1.44, 5);
      ctx.fill();
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = '#FFD43B';
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'ingot') {
    // 🪙 金元宝
    ctx.fillStyle = '#FFF3BF';
    ctx.beginPath();
    ctx.arc(0, -r * 0.2, r * 0.36, 0, Math.PI * 2);
    ctx.fill();
    const ig = ctx.createLinearGradient(0, -r * 0.2, 0, r * 0.5);
    ig.addColorStop(0, '#FFD43B');
    ig.addColorStop(1, '#B45309');
    ctx.beginPath();
    ctx.moveTo(-r * 0.88, -r * 0.18);
    ctx.lineTo(r * 0.88, -r * 0.18);
    ctx.quadraticCurveTo(r * 0.7, r * 0.52, 0, r * 0.52);
    ctx.quadraticCurveTo(-r * 0.7, r * 0.52, -r * 0.88, -r * 0.18);
    ctx.closePath();
    ctx.fillStyle = '#B45309';
    ctx.fill();
    ctx.fillStyle = ig;
    ctx.fill();
    ctx.strokeStyle = '#FFF9DB';
    ctx.lineWidth = 2;
    ctx.stroke();
  } else if (kind === 'cracker_stall') {
    // 🧨 鞭炮摊
    ctx.fillStyle = '#EF233C';
    roundRectPath(ctx, -r * 0.62, -r * 0.72, r * 1.24, r * 1.44, 7);
    ctx.fill();
    ctx.strokeStyle = '#FFD43B';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.fillStyle = '#FFD43B';
    ctx.fillRect(-r * 0.62, -4, r * 1.24, 8);
  } else if (kind === 'lantern_tower') {
    // 🏮 大红灯笼塔
    for (const dy of [-r * 0.36, r * 0.34]) {
      ctx.fillStyle = '#E03131';
      ctx.beginPath();
      ctx.ellipse(0, dy, r * 0.68, r * 0.44, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }
  } else if (kind === 'gold_fish') {
    // 🐟 黄金大咸鱼 (prop_fish!)
    if (fishImg) {
      drawSprite(ctx, fishImg, 0, 0, r * 2.1, r * 2.1, { rot: Math.sin(time * 3 + it.seed) * 0.15 });
    }
  }
}

export function createDetail(progress, bridge) {
  const assets = progress.assets || (progress.assets = createAssetBank());
  const audio = progress.audio || (progress.audio = createAudio());
  assets.preload([
    ['eggies', 'yellow_pose'],
    ['eggies', 'yellow_walk'],
    ['eggies', 'red_cheer'],
    ['props', 'prop_fish'],
    ['hunters', 'clown'],
    ['hunters', 'catgirl'],
    ['hunters', 'stella'],
    ['hunters', 'elephant'],
    ...SURVIVOR_POOL.map((id) => ['survivors', id]),
  ]);

  const juice = createJuice();
  const goal = createEndlessGoal(
    progress,
    't3_05_devour',
    800,
    ['庙会小吃王', '招财大肚王', '醒狮吞金兽', '金甲伏猎尊', '遮天财神皇', '九重吞天仙'],
    '分'
  );

  let width = 390;
  let height = 720;
  let time = 0;

  let started = false;
  let phase = 'play';
  let defeated = false;
  let defeatedBy = '追捕者';
  let score = 0;
  let realm = 1;
  let realmStartScore = 0;
  let realmBossesEaten = 0;
  let ascendBannerTimer = 0;
  let maxTierReached = 1;

  let gobbledCount = 0;
  let huntersDevoured = 0;
  let bossDevoured = 0;
  let currentTierLv = 1;
  let gobbleCombo = 0;
  let gobbleComboTimer = 0;

  const player = {
    x: WORLD_SIZE * 0.5,
    y: WORLD_SIZE * 0.5 + 140,
    vx: 0,
    vy: 0,
    r: 22,
    squash: 0,
    flipX: false,
    invuln: 0,
    shield: true,
    shieldPop: 0,
    stepShakeTimer: 0,
  };

  const cam = {
    x: WORLD_SIZE * 0.5,
    y: WORLD_SIZE * 0.5 + 140,
    zoom: 1.0,
  };

  const steer = {
    active: false,
    originX: 0,
    originY: 0,
    curX: 0,
    curY: 0,
    dirX: 0,
    dirY: 0,
    hasDragged: false,
  };

  const foods = []; // static temple snacks & treasure stalls
  const roamers = []; // roaming Survivors, Hunters, and Giant Boss 疯象年兽王
  const swallowing = []; // vacuum-spiral gobble animations!

  let soundRect = null;
  let cashOutRect = null;
  let hudRow1Y = 62;
  let hudRow2Y = 92;
  let resultBtns = { btnRect: null, extraRect: null };

  // Pre-bake 1350x1350 Festive Plaza Floor onto a single 512x512 offscreen <canvas> (<=1024x1024 per C2D-15, allocated once per C2D-17!)
  const plazaFloorCanvas = typeof document !== 'undefined' && typeof document.createElement === 'function'
    ? document.createElement('canvas')
    : null;
  let plazaFloorReady = false;
  if (plazaFloorCanvas) {
    plazaFloorCanvas.width = 512;
    plazaFloorCanvas.height = 512;
    const octx = plazaFloorCanvas.getContext('2d');
    if (octx) {
      octx.save();
      const s = 512 / WORLD_SIZE;
      octx.scale(s, s);
      // Prime opaque fill alpha to 1.0 before gradient fill (C2D-06 safe, zero clip()!)
      roundRectPath(octx, 0, 0, WORLD_SIZE, WORLD_SIZE, 36);
      octx.fillStyle = '#3B050C';
      octx.fill();
      const fg = octx.createRadialGradient(
        WORLD_SIZE * 0.5,
        WORLD_SIZE * 0.5,
        60,
        WORLD_SIZE * 0.5,
        WORLD_SIZE * 0.5,
        WORLD_SIZE * 0.75
      );
      fg.addColorStop(0, '#7F0E1B');
      fg.addColorStop(0.6, '#580813');
      fg.addColorStop(1, '#3B050C');
      roundRectPath(octx, 0, 0, WORLD_SIZE, WORLD_SIZE, 36);
      octx.fillStyle = fg;
      octx.fill();
      octx.restore();
      plazaFloorReady = true;
    }
  }

  function randomWorldPos(minCenterDist = 0, avoidPlayerDist = 90) {
    const pad = 74;
    for (let k = 0; k < 36; k++) {
      const x = pad + Math.random() * (WORLD_SIZE - pad * 2);
      const y = pad + Math.random() * (WORLD_SIZE - pad * 2);
      if (minCenterDist > 0 && Math.hypot(x - WORLD_SIZE * 0.5, y - WORLD_SIZE * 0.5) < minCenterDist) continue;
      if (Math.hypot(x - player.x, y - player.y) < avoidPlayerDist) continue;
      return { x, y };
    }
    // Strict fallback outside avoidPlayerDist
    const fbAng = Math.random() * Math.PI * 2;
    const fbDist = Math.max(avoidPlayerDist + 16, 180);
    return {
      x: Math.max(pad, Math.min(WORLD_SIZE - pad, player.x + Math.cos(fbAng) * fbDist)),
      y: Math.max(pad, Math.min(WORLD_SIZE - pad, player.y + Math.sin(fbAng) * fbDist)),
    };
  }

  function spawnFoodItem(tierGroup) {
    // Enforce avoidPlayerDist = 175 for Tier-2/Tier-3 red-ring items so Lv.1 inner ring is 100% clean!
    const avoidDist = tierGroup === 1 ? 96 : 175;
    const pos = randomWorldPos(0, avoidDist);
    if (tierGroup === 1) {
      const kinds = ['tanghulu', 'dumpling', 'orange'];
      const kind = kinds[Math.floor(Math.random() * kinds.length)];
      foods.push({
        tierGroup: 1,
        kind,
        x: pos.x,
        y: pos.y,
        r: 15,
        reqR: 16,
        grow: 1.45,
        pts: 35,
        seed: Math.random() * 10,
      });
    } else if (tierGroup === 2) {
      const kinds = ['redpacket_pile', 'ingot', 'cracker_stall'];
      const kind = kinds[Math.floor(Math.random() * kinds.length)];
      foods.push({
        tierGroup: 2,
        kind,
        x: pos.x,
        y: pos.y,
        r: 23,
        reqR: 33,
        grow: 2.35,
        pts: 95,
        seed: Math.random() * 10,
      });
    } else {
      const kind = Math.random() < 0.5 ? 'lantern_tower' : 'gold_fish';
      foods.push({
        tierGroup: 3,
        kind,
        x: pos.x,
        y: pos.y,
        r: 32,
        reqR: 49,
        grow: 3.6,
        pts: 195,
        seed: Math.random() * 10,
      });
    }
  }

  function spawnSurvivorRoamer() {
    const pos = randomWorldPos(0, 195);
    const sid = SURVIVOR_POOL[Math.floor(Math.random() * SURVIVOR_POOL.length)];
    const a = Math.random() * Math.PI * 2;
    roamers.push({
      role: 'survivor',
      spriteId: sid,
      label: '捣蛋鬼',
      x: pos.x,
      y: pos.y,
      vx: Math.cos(a) * 85,
      vy: Math.sin(a) * 85,
      baseSpd: 92,
      r: 28,
      reqR: 49,
      grow: 3.9,
      pts: 240,
      dirTimer: 1.2 + Math.random(),
    });
  }

  function getRealmScoreSpan(r) {
    return Math.round(3600 * r);
  }

  function spawnHunterRoamer(hSpec) {
    const pos = randomWorldPos(0, 340);
    const a = Math.random() * Math.PI * 2;
    roamers.push({
      role: 'hunter',
      spriteId: hSpec.id,
      label: hSpec.label,
      x: pos.x,
      y: pos.y,
      vx: Math.cos(a) * 115,
      vy: Math.sin(a) * 115,
      baseSpd: 122,
      r: 42,
      reqR: 71,
      grow: 8.2,
      pts: 588,
      dirTimer: 1.5 + Math.random(),
    });
  }

  function spawnElephantBoss(customPos = null) {
    const pos = customPos || randomWorldPos(180, 380);
    roamers.push({
      role: 'boss',
      spriteId: 'elephant',
      label: '疯象年兽王',
      x: pos.x,
      y: pos.y,
      vx: 78 * (Math.random() < 0.5 ? -1 : 1),
      vy: 34 * (Math.random() < 0.5 ? -1 : 1),
      baseSpd: 96,
      r: 64,
      reqR: 105,
      grow: 14,
      pts: 1688,
      dirTimer: 2.0,
    });
  }

  function populateTempleWorld() {
    foods.length = 0;
    roamers.length = 0;
    swallowing.length = 0;

    // Delicious curved arc of 5 green-ring Tier-1 snacks right in front/above Eggy
    const starterArc = [
      { ang: -2.74, d: 48, kind: 'tanghulu' },
      { ang: -2.14, d: 62, kind: 'dumpling' },
      { ang: -1.55, d: 74, kind: 'orange' },
      { ang: -0.98, d: 80, kind: 'tanghulu' },
      { ang: -0.42, d: 82, kind: 'dumpling' },
    ];
    for (let i = 0; i < starterArc.length; i++) {
      const s = starterArc[i];
      foods.push({
        tierGroup: 1,
        kind: s.kind,
        x: player.x + Math.cos(s.ang) * s.d,
        y: player.y + Math.sin(s.ang) * s.d,
        r: 15,
        reqR: 16,
        grow: 1.45,
        pts: 35,
        seed: i * 0.9,
      });
    }

    for (let i = 0; i < 41; i++) spawnFoodItem(1);
    for (let i = 0; i < 24; i++) spawnFoodItem(2);
    for (let i = 0; i < 14; i++) spawnFoodItem(3);

    for (let i = 0; i < 8; i++) spawnSurvivorRoamer();
    for (let i = 0; i < 6; i++) {
      spawnHunterRoamer(HUNTER_POOL[i % HUNTER_POOL.length]);
    }
    spawnElephantBoss({ x: WORLD_SIZE * 0.20, y: WORLD_SIZE * 0.18 });
    spawnElephantBoss({ x: WORLD_SIZE * 0.80, y: WORLD_SIZE * 0.22 });
  }

  function worldToScreen(wx, wy) {
    return {
      x: width * 0.5 + (wx - cam.x) * cam.zoom,
      y: height * 0.5 + (wy - cam.y) * cam.zoom,
    };
  }

  function triggerRealmAscension() {
    realm++;
    realmStartScore = score;
    realmBossesEaten = 0;
    ascendBannerTimer = 3.2;

    // Recharge 1x 🛡️金光护体 shield & reset relative scale to agile Lv.2 with permanent Golden Aura Crown!
    player.shield = true;
    player.shieldPop = 1.0;
    player.invuln = 2.2;
    player.r = 34;
    player.squash = 1.0;
    currentTierLv = 2;

    // Wide celebration camera pulse -> smoothly zooms back into agile Lv.2!
    cam.zoom = Math.min(cam.zoom, 0.39);

    // Push nearby predators out to safe distance & scatter celebratory feast around Eggy!
    for (let i = 0; i < roamers.length; i++) {
      const rm = roamers[i];
      if (rm.role !== 'survivor' && Math.hypot(rm.x - player.x, rm.y - player.y) < 360) {
        const safePos = randomWorldPos(160, 380);
        rm.x = safePos.x;
        rm.y = safePos.y;
      }
    }
    const snackKinds = ['tanghulu', 'dumpling', 'orange', 'ingot'];
    for (let k = 0; k < 8; k++) {
      const ang = (k * Math.PI * 2) / 8;
      const dist = 68 + (k % 2) * 38;
      const fx = Math.max(70, Math.min(WORLD_SIZE - 70, player.x + Math.cos(ang) * dist));
      const fy = Math.max(70, Math.min(WORLD_SIZE - 70, player.y + Math.sin(ang) * dist));
      const isTier2 = k % 3 === 0;
      foods.push({
        tierGroup: isTier2 ? 2 : 1,
        kind: isTier2 ? 'ingot' : snackKinds[k % 3],
        x: fx,
        y: fy,
        r: isTier2 ? 23 : 15,
        reqR: isTier2 ? 33 : 16,
        grow: isTier2 ? 2.35 : 1.45,
        pts: isTier2 ? 95 : 35,
        seed: k * 1.1,
      });
    }

    audio.play('firework', 0.94, 1.02);
    audio.play('win', 0.92, 1.12);
    audio.play('combo', 0.88, 1.24);

    const pScreen = worldToScreen(player.x, player.y);
    juice.hitStop(0.065);
    juice.flash('#FEF08A', 0.36, 0.14);
    juice.punch(18, 0, -1, 0.036);
    juice.ring(pScreen.x, pScreen.y, 210, '#FDE047');
    juice.ring(pScreen.x, pScreen.y, 145, '#38BDF8');
    juice.burst(pScreen.x, pScreen.y, 48, ['#FFD43B', '#FEF08A', '#F472B6', '#38BDF8', '#4ADE80'], 440, 8.5);
    juice.floatText(
      width * 0.5,
      height * 0.27,
      `🦁 吞平全场 · 飞升第${realm}重财神界! 倍率×${realm}!`,
      '#FEF08A',
      21
    );
  }

  function applyGrowthAndScore(growAmt, basePts, worldX, worldY, label, color = '#FFD43B') {
    const prevTier = getTierForRadius(player.r);
    const scaleFactor = player.r >= 122 ? 0.55 : 1.0;
    player.r = Math.min(148, player.r + growAmt * scaleFactor);
    player.squash = 1.0;

    const earnedPts = Math.max(1, Math.round(basePts * realm));
    score += earnedPts;
    gobbledCount++;
    progress.score = score;

    const sp = worldToScreen(worldX, worldY);
    if (label) {
      juice.floatText(sp.x, sp.y - 18, label, color, 22);
    }

    const nextTier = getTierForRadius(player.r);
    currentTierLv = nextTier.lv;
    maxTierReached = Math.max(maxTierReached, currentTierLv);

    const gRes = goal.updateScore(score);

    if (nextTier.lv > prevTier.lv) {
      audio.play('win', 0.85, 1.0 + nextTier.lv * 0.05);
      audio.play('combo', 0.84, 1.18);
      juice.flash(nextTier.accent, 0.22, 0.09);
      juice.punch(11, 0, -1, 0.024);
      const pScreen = worldToScreen(player.x, player.y);
      juice.ring(pScreen.x, pScreen.y, 145, nextTier.accent);
      juice.burst(pScreen.x, pScreen.y, 28, ['#FFD43B', nextTier.accent, '#FFFBEB'], 340, 7.5);

      const evoBanner = nextTier.lv === 4
        ? `🔥 进化金甲战神 · 可反吞追捕者(+${588 * realm})!`
        : (nextTier.lv === 5
          ? '🐉 进化瑞兽天尊 · 蓄势猎杀年兽王!'
          : (nextTier.lv === 6
            ? '👑 进化遮天财神巨无霸 · 吞年兽飞升仙界!'
            : `✨ 进化 Lv.${nextTier.lv} · ${nextTier.name}!`));
      juice.floatText(width * 0.5, height * 0.26, evoBanner, nextTier.accent, 21);
    } else if (gRes.leveledUp) {
      juice.floatText(width * 0.5, bridge.getSafeRect().top + 102, `🎖️ 晋升【${gRes.unlockedTitle}】!`, '#FDE047', 20);
    } else if (gRes.justBrokeBest) {
      juice.floatText(width * 0.5, bridge.getSafeRect().top + 102, '🏆 刷新最高纪录!', '#FEF08A', 19);
    }

    // Check Realm Breakthrough once Lv.6 Giant Caishen crosses the realm score threshold!
    if (
      currentTierLv >= 6 &&
      (realmBossesEaten >= 1 || player.r >= 136) &&
      score - realmStartScore >= getRealmScoreSpan(realm)
    ) {
      triggerRealmAscension();
    }
  }

  function gobbleFood(index) {
    const it = foods[index];
    if (!it) return;
    foods.splice(index, 1);

    swallowing.push({
      isSprite: it.kind === 'gold_fish',
      sprite: it.kind === 'gold_fish' ? assets.getProp('prop_fish') : null,
      foodItem: it,
      sx: it.x,
      sy: it.y,
      r: it.r,
      prog: 0,
    });

    gobbleCombo = gobbleComboTimer > 0 ? gobbleCombo + 1 : 0;
    gobbleComboTimer = 1.15;
    audio.playCombo('pop', Math.min(9, gobbleCombo), 0.72);
    if (it.tierGroup >= 2) {
      audio.playCombo('coin', Math.min(9, gobbleCombo), 0.68);
      const sp = worldToScreen(it.x, it.y);
      juice.slash(sp.x, sp.y, Math.random() * 3.14, 56, '#FDE047', 5.5, false);
      juice.punch(4.5, steer.dirX, steer.dirY || -1, 0.010);
    }

    const shownPts = Math.round(it.pts * realm);
    applyGrowthAndScore(
      it.grow,
      it.pts,
      it.x,
      it.y,
      it.tierGroup >= 2 ? `+${shownPts}` : '',
      it.tierGroup >= 3 ? '#FDE047' : '#86EFAC'
    );

    // Respawn same tier if below soft cap so the temple fair stays abundant!
    if (foods.length < 88) {
      spawnFoodItem(it.tierGroup);
    }
  }

  function gobbleRoamer(index) {
    const rm = roamers[index];
    if (!rm) return;
    roamers.splice(index, 1);

    const img = rm.role === 'survivor' ? assets.getSurvivor(rm.spriteId) : assets.getHunter(rm.spriteId);
    swallowing.push({
      isSprite: true,
      sprite: img,
      sx: rm.x,
      sy: rm.y,
      r: rm.r,
      prog: 0,
    });

    const sp = worldToScreen(rm.x, rm.y);
    const ldx = rm.x - player.x;
    const ldy = rm.y - player.y;
    const lungeAng = Math.atan2(ldy, ldx);
    const shownPts = Math.round(rm.pts * realm);

    if (rm.role === 'boss') {
      bossDevoured++;
      realmBossesEaten++;
      audio.play('slam', 0.90, 0.96);
      audio.play('firework', 0.90, 1.04);
      audio.play('win', 0.88, 1.08);
      juice.hitStop(0.062);
      juice.flash('#FEF08A', 0.34, 0.12);
      juice.slash(sp.x, sp.y, lungeAng, 168, '#FFFBEB', 10, true);
      juice.punch(18, ldx, ldy, 0.036);
      juice.burst(sp.x, sp.y, 42, ['#FFD43B', '#F472B6', '#38BDF8', '#FFFBEB'], 420, 8.5);
      juice.ring(sp.x, sp.y, 175, '#FFD43B');
      // Always respawn a fresh Boss far across the plaza for endless rampage!
      spawnElephantBoss();
      applyGrowthAndScore(rm.grow, rm.pts, rm.x, rm.y, `👑 反吞疯象年兽王 +${shownPts}!`, '#FDE047');
    } else if (rm.role === 'hunter') {
      huntersDevoured++;
      audio.play('slam', 0.80, 1.10);
      audio.play('coin', 0.84, 1.18);
      audio.play('giggle', 0.72, 1.08);
      juice.hitStop(0.045);
      juice.flash('#FFD43B', 0.22, 0.09);
      juice.slash(sp.x, sp.y, lungeAng, 118, '#FFFBEB', 8, true);
      juice.punch(14, ldx, ldy, 0.028);
      juice.burst(sp.x, sp.y, 26, ['#FFD43B', '#FF595E', '#FFFBEB'], 320, 7);
      juice.ring(sp.x, sp.y, 110, '#FFD43B');
      spawnHunterRoamer(HUNTER_POOL[Math.floor(Math.random() * HUNTER_POOL.length)]);
      applyGrowthAndScore(rm.grow, rm.pts, rm.x, rm.y, `🔥 反吞${rm.label} +${shownPts}!`, '#FDE047');
    } else {
      gobbleCombo = gobbleComboTimer > 0 ? gobbleCombo + 1 : 0;
      gobbleComboTimer = 1.15;
      audio.playCombo('pop', Math.min(9, gobbleCombo), 0.74);
      audio.play('squish', 0.76, 1.12);
      juice.slash(sp.x, sp.y, lungeAng, 74, '#86EFAC', 6, false);
      juice.punch(6.5, ldx, ldy, 0.014);
      juice.burst(sp.x, sp.y, 16, ['#4ADE80', '#FFD43B', '#FFF3BF'], 250, 6);
      spawnSurvivorRoamer();
      applyGrowthAndScore(rm.grow, rm.pts, rm.x, rm.y, `+${shownPts}`, '#86EFAC');
    }
  }

  function updateSteeringFromTouch(pt, isDown = false) {
    const eggScreen = worldToScreen(player.x, player.y);
    if (isDown) {
      steer.active = true;
      steer.originX = pt.x;
      steer.originY = pt.y;
      steer.curX = pt.x;
      steer.curY = pt.y;
      steer.hasDragged = false;

      const dx = pt.x - eggScreen.x;
      const dy = pt.y - eggScreen.y;
      const d = Math.hypot(dx, dy);
      if (d >= 14) {
        steer.dirX = dx / d;
        steer.dirY = dy / d;
      } else {
        steer.dirX = 0;
        steer.dirY = 0;
      }
      return;
    }

    steer.curX = pt.x;
    steer.curY = pt.y;
    const jx = pt.x - steer.originX;
    const jy = pt.y - steer.originY;
    const jd = Math.hypot(jx, jy);

    if (jd >= 5) {
      steer.hasDragged = true;
      steer.dirX = jx / jd;
      steer.dirY = jy / jd;
      if (jd > 40) {
        steer.originX = pt.x - steer.dirX * 40;
        steer.originY = pt.y - steer.dirY * 40;
      }
    } else if (!steer.hasDragged) {
      const dx = pt.x - eggScreen.x;
      const dy = pt.y - eggScreen.y;
      const d = Math.hypot(dx, dy);
      if (d >= 14) {
        steer.dirX = dx / d;
        steer.dirY = dy / d;
      }
    }
  }

  function resetGame() {
    started = false;
    phase = 'play';
    defeated = false;
    defeatedBy = '追捕者';
    score = 0;
    progress.score = 0;
    goal.reset();
    realm = 1;
    realmStartScore = 0;
    realmBossesEaten = 0;
    ascendBannerTimer = 0;
    maxTierReached = 1;

    gobbledCount = 0;
    huntersDevoured = 0;
    bossDevoured = 0;
    currentTierLv = 1;
    gobbleCombo = 0;
    gobbleComboTimer = 0;

    player.x = WORLD_SIZE * 0.5;
    player.y = WORLD_SIZE * 0.5 + 140;
    player.vx = 0;
    player.vy = 0;
    player.r = 22;
    player.squash = 0;
    player.invuln = 0;
    player.shield = true;
    player.shieldPop = 0;

    cam.x = player.x;
    cam.y = player.y;
    cam.zoom = 1.0;

    steer.active = false;
    steer.dirX = 0;
    steer.dirY = 0;

    juice.clear();
    populateTempleWorld();
  }

  return {
    playable() { return true; },
    layout(w, h) {
      const first = time === 0 && foods.length === 0;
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

      if (gobbleComboTimer > 0) {
        gobbleComboTimer = Math.max(0, gobbleComboTimer - simDt);
        if (gobbleComboTimer <= 0) gobbleCombo = 0;
      }
      if (ascendBannerTimer > 0) ascendBannerTimer = Math.max(0, ascendBannerTimer - dt);

      if (player.squash > 0) player.squash = Math.max(0, player.squash - simDt * 4.5);
      if (player.invuln > 0) player.invuln = Math.max(0, player.invuln - simDt);
      if (player.shieldPop > 0) player.shieldPop = Math.max(0, player.shieldPop - dt * 2.2);

      // Smooth dynamic camera zoom & tracking (including silky Realm-Ascension zoom transition!)
      const tier = GROWTH_TIERS[currentTierLv - 1];
      cam.zoom += (tier.zoom - cam.zoom) * Math.min(1, simDt * 3.4);
      cam.x += (player.x - cam.x) * Math.min(1, simDt * 10);
      cam.y += (player.y - cam.y) * Math.min(1, simDt * 10);

      // Update vacuum-swallow spiral animations
      for (let i = swallowing.length - 1; i >= 0; i--) {
        swallowing[i].prog += simDt * 7.2;
        if (swallowing[i].prog >= 1) swallowing.splice(i, 1);
      }

      if (phase !== 'play') return;

      // Player movement
      const moveSpd = 268 / Math.max(0.44, cam.zoom);
      if (steer.active && (steer.dirX !== 0 || steer.dirY !== 0)) {
        const targetVx = steer.dirX * moveSpd;
        const targetVy = steer.dirY * moveSpd;
        player.vx += (targetVx - player.vx) * Math.min(1, simDt * 20);
        player.vy += (targetVy - player.vy) * Math.min(1, simDt * 20);
        if (Math.abs(steer.dirX) > 0.12) player.flipX = steer.dirX < 0;

        // Lv.6 Giant Caishen screen-shaking footsteps!
        if (currentTierLv >= 6) {
          player.stepShakeTimer -= simDt;
          if (player.stepShakeTimer <= 0) {
            player.stepShakeTimer = 0.28;
            juice.addShake(3.2);
          }
        }
      } else {
        player.vx *= Math.pow(0.001, simDt);
        player.vy *= Math.pow(0.001, simDt);
        if (Math.hypot(player.vx, player.vy) < 4) {
          player.vx = 0;
          player.vy = 0;
        }
      }

      player.x += player.vx * simDt;
      player.y += player.vy * simDt;
      const boundPad = Math.max(36, player.r * 0.75);
      player.x = Math.max(boundPad, Math.min(WORLD_SIZE - boundPad, player.x));
      player.y = Math.max(boundPad, Math.min(WORLD_SIZE - boundPad, player.y));

      // Check vacuum-gobble & gentle +16px mouth-suction magnetism against static temple foods!
      const vacuumMult = currentTierLv >= 6 ? 1.36 : (currentTierLv >= 5 ? 1.26 : 1.18);
      const eatReach = player.r * vacuumMult;

      for (let i = foods.length - 1; i >= 0; i--) {
        const it = foods[i];
        if (player.r < it.reqR) continue;
        const dx = it.x - player.x;
        const dy = it.y - player.y;
        const distSq = dx * dx + dy * dy;
        const captureR = eatReach + it.r * 0.55;
        if (distSq <= captureR * captureR) {
          gobbleFood(i);
          continue;
        }
        const magnetR = captureR + 16;
        if (started && distSq <= magnetR * magnetR) {
          const dist = Math.max(1, Math.sqrt(distSq));
          const pullSpd = 210 + (1 - (dist - captureR) / 16) * 340;
          it.x -= (dx / dist) * pullSpd * simDt;
          it.y -= (dy / dist) * pullSpd * simDt;
        }
      }

      // Update Roaming Survivors, Hunters, and Giant Boss 疯象年兽王!
      const realmSpdBoost = 1 + Math.min(0.28, (realm - 1) * 0.05);
      for (let i = roamers.length - 1; i >= 0; i--) {
        const rm = roamers[i];
        const edible = player.r >= rm.reqR;
        const dx = rm.x - player.x;
        const dy = rm.y - player.y;
        const dist = Math.max(1, Math.hypot(dx, dy));

        if (edible) {
          // PANIC & FLEE FROM YOU when your size flips their ring to BLAZING GOLD!
          if (dist < 320) {
            const fleeSpd = rm.baseSpd * 1.40;
            rm.vx += ((dx / dist) * fleeSpd - rm.vx) * Math.min(1, simDt * 6);
            rm.vy += ((dy / dist) * fleeSpd - rm.vy) * Math.min(1, simDt * 6);
          }

          const captureR = eatReach + rm.r * 0.45;
          if (dist <= captureR) {
            gobbleRoamer(i);
            continue;
          }
        } else {
          // Larger red-ring Hunter / Boss pursues dynamically when close!
          rm.dirTimer -= simDt;
          const aggroDist = rm.role === 'boss' ? 305 : 285;
          if (dist < aggroDist && rm.role !== 'survivor' && started) {
            const chaseSpd = rm.baseSpd * (rm.role === 'boss' ? 1.18 : 1.16) * realmSpdBoost;
            rm.vx += ((-dx / dist) * chaseSpd - rm.vx) * Math.min(1, simDt * 5.8);
            rm.vy += ((-dy / dist) * chaseSpd - rm.vy) * Math.min(1, simDt * 5.8);
          } else if (rm.dirTimer <= 0) {
            rm.dirTimer = 1.6 + Math.random() * 1.4;
            const a = Math.random() * Math.PI * 2;
            rm.vx = Math.cos(a) * rm.baseSpd * realmSpdBoost;
            rm.vy = Math.sin(a) * rm.baseSpd * realmSpdBoost;
          }

          // Collision with larger entity!
          const bumpR = player.r * 0.78 + rm.r * 0.70;
          if (dist < bumpR && player.invuln <= 0 && started) {
            const sp = worldToScreen(player.x, player.y);
            if (rm.role === 'survivor') {
              // Bumping an inedible survivor just gently boings without breaking shield
              player.invuln = 0.85;
              player.vx = (-dx / dist) * 290;
              player.vy = (-dy / dist) * 290;
              player.x -= (dx / dist) * 14;
              player.y -= (dy / dist) * 14;
              audio.play('boing', 0.68, 0.96);
              juice.punch(7, -dx, -dy, 0.014);
              juice.floatText(sp.x, sp.y - 24, '⚠️ 先吃绿圈美食变大!', '#FCA5A5', 18);
            } else if (player.shield) {
              // 1x 🛡️金光护体 absorbs the predator chomp & knocks hunter back!
              player.shield = false;
              player.shieldPop = 1.0;
              player.invuln = 1.85;
              player.vx = (-dx / dist) * 350;
              player.vy = (-dy / dist) * 350;
              player.x -= (dx / dist) * 22;
              player.y -= (dy / dist) * 22;
              rm.vx = (dx / dist) * 240;
              rm.vy = (dy / dist) * 240;

              audio.play('slam', 0.82, 1.12);
              audio.play('boing', 0.82, 0.92);
              juice.hitStop(0.048);
              juice.flash('#38BDF8', 0.28, 0.11);
              juice.punch(13, -dx, -dy, 0.024);
              juice.ring(sp.x, sp.y, 135, '#FDE047');
              juice.burst(sp.x, sp.y, 22, ['#38BDF8', '#FDE047', '#FFFBEB'], 310, 6.5);
              juice.floatText(sp.x, sp.y - 28, '🛡️ 金光护体挡下一劫! (飞升可重铸)', '#7DD3FC', 20);
            } else {
              // Chomped by larger Hunter / Boss while shield is broken!
              defeated = true;
              defeatedBy = rm.label;
              phase = 'over';
              steer.active = false;
              steer.dirX = 0;
              steer.dirY = 0;
              progress.score = score;

              audio.play('slam', 0.88, 0.92);
              audio.play('fail', 0.84);
              juice.hitStop(0.06);
              juice.flash('#EF233C', 0.34, 0.14);
              juice.punch(16, -dx, -dy, 0.032);
              juice.ring(sp.x, sp.y, 145, '#FF595E');
              juice.burst(sp.x, sp.y, 26, ['#FF595E', '#FFD43B', '#FFFBEB'], 330, 7);
              return;
            }
          }
        }

        rm.x += rm.vx * simDt;
        rm.y += rm.vy * simDt;
        const rPad = rm.r + 36;
        if (rm.x < rPad) { rm.x = rPad; rm.vx = Math.abs(rm.vx); }
        if (rm.x > WORLD_SIZE - rPad) { rm.x = WORLD_SIZE - rPad; rm.vx = -Math.abs(rm.vx); }
        if (rm.y < rPad) { rm.y = rPad; rm.vy = Math.abs(rm.vy); }
        if (rm.y > WORLD_SIZE - rPad) { rm.y = WORLD_SIZE - rPad; rm.vy = -Math.abs(rm.vy); }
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
          steer.active = false;
          steer.dirX = 0;
          steer.dirY = 0;
          defeated = false;
          phase = 'over';
          progress.score = score;
          audio.play('win', 0.86, 1.08);
          return;
        }
        if (phase === 'over') {
          if (resultBtns.btnRect && hitRect(pt, resultBtns.btnRect)) {
            audio.play('click', 0.72);
            resetGame();
          }
          return;
        }

        if (!started) {
          started = true;
          audio.play('pop', 0.65, 1.08);
        }
        updateSteeringFromTouch(pt, true);
      } else if (type === 'pointermove') {
        if (!steer.active || phase !== 'play') return;
        updateSteeringFromTouch(pt, false);
      } else if (type === 'pointerup' || type === 'pointercancel') {
        steer.active = false;
        steer.dirX = 0;
        steer.dirY = 0;
      }
    },
    draw(ctx, w, h) {
      const safe = bridge.getSafeRect();
      const tier = GROWTH_TIERS[currentTierLv - 1];

      // 0. Offscreen-baked outer void clear (-28..w+28, -28..h+28) -> 100% immune to C2D-06 & shake seams!
      drawCachedBg(ctx, w, h, '#2B040A', '#1B0205', '#240308');

      ctx.save();
      juice.applyShake(ctx, w, h);

      // --- WORLD-SPACE CAMERA TRANSFORM ---
      ctx.save();
      ctx.translate(w * 0.5, h * 0.5);
      ctx.scale(cam.zoom, cam.zoom);
      ctx.translate(-cam.x, -cam.y);

      // 1. Festive New Year Temple Fair Plaza Floor (1350 x 1350 pre-baked onto 512x512 offscreen canvas!)
      if (plazaFloorReady && plazaFloorCanvas) {
        ctx.drawImage(plazaFloorCanvas, 0, 0, WORLD_SIZE, WORLD_SIZE);
      } else {
        ctx.fillStyle = '#580813';
        roundRectPath(ctx, 0, 0, WORLD_SIZE, WORLD_SIZE, 36);
        ctx.fill();
      }

      // Festive Red Carpet Cross-Avenues
      ctx.save();
      ctx.globalAlpha = 0.42;
      ctx.fillStyle = '#B91C1C';
      ctx.fillRect(WORLD_SIZE * 0.5 - 78, 20, 156, WORLD_SIZE - 40);
      ctx.fillRect(20, WORLD_SIZE * 0.5 - 78, WORLD_SIZE - 40, 156);
      ctx.restore();

      // Golden Courtyard Tile Grid (90px) — makes scrolling & zooming feel super crisp!
      const viewHalfW = (w * 0.55) / cam.zoom;
      const viewHalfH = (h * 0.55) / cam.zoom;
      const visX0 = Math.max(0, Math.floor((cam.x - viewHalfW) / 90) * 90);
      const visX1 = Math.min(WORLD_SIZE, Math.ceil((cam.x + viewHalfW) / 90) * 90);
      const visY0 = Math.max(0, Math.floor((cam.y - viewHalfH) / 90) * 90);
      const visY1 = Math.min(WORLD_SIZE, Math.ceil((cam.y + viewHalfH) / 90) * 90);

      ctx.strokeStyle = 'rgba(255, 212, 59, 0.13)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let gx = visX0; gx <= visX1; gx += 90) {
        ctx.moveTo(gx, visY0);
        ctx.lineTo(gx, visY1);
      }
      for (let gy = visY0; gy <= visY1; gy += 90) {
        ctx.moveTo(visX0, gy);
        ctx.lineTo(visX1, gy);
      }
      ctx.stroke();

      // Center Imperial Golden Coin Plaza Medallion
      ctx.strokeStyle = 'rgba(255, 212, 59, 0.30)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(WORLD_SIZE * 0.5, WORLD_SIZE * 0.5, 135, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeRect(WORLD_SIZE * 0.5 - 42, WORLD_SIZE * 0.5 - 42, 84, 84);

      // Golden Temple Fair Boundary Frame
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 6;
      roundRectPath(ctx, 12, 12, WORLD_SIZE - 24, WORLD_SIZE - 24, 30);
      ctx.stroke();

      // 2. Static Temple Fair Snacks & Treasure Stalls (Crystal-Clear Green/Red Size Coding!)
      const fishImg = assets.getProp('prop_fish');
      for (let i = 0; i < foods.length; i++) {
        const it = foods[i];
        if (Math.abs(it.x - cam.x) > viewHalfW + 60 || Math.abs(it.y - cam.y) > viewHalfH + 60) continue;

        const edible = player.r >= it.reqR;
        ctx.save();
        ctx.translate(it.x, it.y);

        if (edible) {
          // Bright pulsing Green/Gold ring = EAT ME NOW!
          const pulseR = it.r + 5 + Math.sin(time * 7 + it.seed) * 2.2;
          ctx.strokeStyle = it.tierGroup >= 3 ? '#FDE047' : '#4ADE80';
          ctx.lineWidth = 2.8;
          ctx.beginPath();
          ctx.arc(0, 0, pulseR, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          // Subtle dashed red ring = grow a bit more first!
          ctx.strokeStyle = 'rgba(255, 89, 94, 0.55)';
          ctx.lineWidth = 2.2;
          ctx.setLineDash([5, 5]);
          ctx.beginPath();
          ctx.arc(0, 0, it.r + 5, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        drawTempleFoodVisual(ctx, it, time, fishImg);
        ctx.restore();
      }

      // 3. Vacuum-Swallow Spiraling Items
      for (let i = 0; i < swallowing.length; i++) {
        const sw = swallowing[i];
        const p = sw.prog;
        const x = sw.sx + (player.x - sw.sx) * p;
        const y = sw.sy + (player.y - sw.sy) * p;
        const sc = Math.max(0.15, 1 - p * 0.85);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(p * 4.5);
        ctx.scale(sc, sc);
        if (sw.isSprite && sw.sprite) {
          drawSprite(ctx, sw.sprite, 0, 0, sw.r * 2.1, sw.r * 2.1);
        } else if (sw.foodItem) {
          drawTempleFoodVisual(ctx, sw.foodItem, time, fishImg);
        }
        ctx.restore();
      }

      // 4. Roaming Survivors, Hunters, and Giant Boss `疯象年兽王`!
      for (let i = 0; i < roamers.length; i++) {
        const rm = roamers[i];
        if (Math.abs(rm.x - cam.x) > viewHalfW + 110 || Math.abs(rm.y - cam.y) > viewHalfH + 110) continue;

        const edible = player.r >= rm.reqR;
        ctx.save();
        ctx.translate(rm.x, rm.y);

        if (edible) {
          // BLAZING GOLD RING (🔥 可反吞!) + Panicking Wobble (opaque hex + globalAlpha -> zero CanvasGradient!)
          const pulseR = rm.r + 8 + Math.sin(time * 12) * 4;
          ctx.save();
          ctx.fillStyle = '#FDE047';
          ctx.globalAlpha = 0.16;
          ctx.beginPath();
          ctx.arc(0, 0, pulseR + 10, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 0.28;
          ctx.beginPath();
          ctx.arc(0, 0, pulseR - 2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          ctx.strokeStyle = '#FFD43B';
          ctx.lineWidth = 4.5;
          ctx.beginPath();
          ctx.arc(0, 0, pulseR, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          // Dashed Red Danger Ring!
          ctx.strokeStyle = '#FF595E';
          ctx.lineWidth = 3.8;
          ctx.setLineDash([10, 7]);
          ctx.beginPath();
          ctx.arc(0, 0, rm.r + 7, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        const img = rm.role === 'survivor' ? assets.getSurvivor(rm.spriteId) : assets.getHunter(rm.spriteId);
        const panicShake = edible ? Math.sin(time * 24 + i) * 0.12 : 0;
        drawSprite(ctx, img, 0, 0, rm.r * 2.15, rm.r * 2.15, {
          flipX: rm.vx < 0,
          rot: panicShake,
          shadow: true,
        });

        if (rm.role === 'boss') {
          drawBossNianHorns(ctx, 0, -rm.r * 0.85, 1.05);
        }

        if (edible && rm.role !== 'survivor') {
          drawBadge(ctx, 0, -rm.r - 20, rm.role === 'boss' ? '🔥可反吞年兽王!' : '🔥可反吞!', {
            bg: 'rgba(180, 83, 9, 0.94)',
            color: '#FEF08A',
            border: '#FFFBEB',
            fontSize: Math.round(12 / Math.max(0.55, cam.zoom)),
            padX: 8,
            h: Math.round(22 / Math.max(0.55, cam.zoom)),
          });
        }
        ctx.restore();
      }

      // 5. HERO EGGY + 6 VISIBLE GROWTH EVOLUTIONS + 🛡️金光护体 SHIELD + PERMANENT ASCENDED AURA CROWN!
      const blinkOk = player.invuln <= 0 || Math.floor(time * 18) % 2 === 0;
      if (blinkOk) {
        ctx.save();
        ctx.translate(player.x, player.y);

        // Outer player vacuum ring
        const vacR = player.r * (currentTierLv >= 6 ? 1.35 : (currentTierLv >= 5 ? 1.26 : 1.15));
        ctx.strokeStyle = (currentTierLv >= 4 || realm >= 2)
          ? 'rgba(253, 224, 71, 0.74)'
          : 'rgba(74, 222, 128, 0.68)';
        ctx.lineWidth = 3 / cam.zoom;
        ctx.beginPath();
        ctx.arc(0, 4, vacR, 0, Math.PI * 2);
        ctx.stroke();

        // 1x `🛡️金光护体` Protective Shield Barrier (opaque hex + globalAlpha -> zero CanvasGradient!)
        if (player.shield) {
          const shScale = 1 + (player.shieldPop > 0 ? Math.sin(player.shieldPop * Math.PI) * 0.14 : 0);
          const shR = player.r * 1.24 * shScale;
          ctx.save();
          ctx.fillStyle = '#38BDF8';
          ctx.globalAlpha = 0.11;
          ctx.beginPath();
          ctx.arc(0, 0, shR, 0, Math.PI * 2);
          ctx.fill();

          ctx.globalAlpha = 0.88;
          ctx.strokeStyle = '#7DD3FC';
          ctx.lineWidth = 2.6 / Math.max(0.55, cam.zoom);
          ctx.setLineDash([12, 7]);
          ctx.beginPath();
          ctx.arc(0, 0, shR, time * 1.8, time * 1.8 + Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);

          // Twin orbiting golden shield beads
          for (const s of [-1, 1]) {
            const sa = time * 2.4 + (s > 0 ? 0 : Math.PI);
            ctx.fillStyle = '#FDE047';
            ctx.beginPath();
            ctx.arc(Math.cos(sa) * shR, Math.sin(sa) * shR, Math.max(4.5, player.r * 0.11), 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#FFFBEB';
            ctx.lineWidth = 1.5;
            ctx.stroke();
          }
          ctx.restore();
        }

        // Lv.4+ OR Ascended Realm (`realm >= 2`) Permanent Golden Caishen Aura + Orbiting Ingots!
        if (currentTierLv >= 4 || realm >= 2) {
          ctx.save();
          ctx.fillStyle = '#F59E0B';
          ctx.globalAlpha = 0.16;
          ctx.beginPath();
          ctx.arc(0, 0, player.r * 1.42, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FDE047';
          ctx.globalAlpha = 0.28;
          ctx.beginPath();
          ctx.arc(0, 0, player.r * 1.10, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          const orbCount = Math.min(5, 2 + Math.max(1, realm));
          for (let k = 0; k < orbCount; k++) {
            const ang = time * 2.8 + (k * Math.PI * 2) / orbCount;
            const ox = Math.cos(ang) * (player.r * 1.08);
            const oy = Math.sin(ang) * (player.r * 0.72);
            ctx.fillStyle = '#FFD43B';
            ctx.beginPath();
            ctx.arc(ox, oy, Math.max(6, player.r * 0.11), 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#FFFBEB';
            ctx.lineWidth = 2;
            ctx.stroke();
          }
        }

        // Lv.6 Giant Caishen Spinning Rainbow Divine Halo!
        if (currentTierLv >= 6) {
          const rainbow = ['#F472B6', '#FDE047', '#4ADE80', '#38BDF8', '#C084FC'];
          for (let k = 0; k < 5; k++) {
            ctx.strokeStyle = rainbow[k];
            ctx.lineWidth = 4.5;
            ctx.beginPath();
            ctx.arc(0, -4, player.r * 1.12 + k * 5, time * 2.2 + k * 1.25, time * 2.2 + k * 1.25 + 1.0);
            ctx.stroke();
          }
        }

        const sq = player.squash > 0 ? Math.sin(player.squash * Math.PI) * 0.20 : 0;
        const moving = Math.hypot(player.vx, player.vy) > 15;
        const rollWobble = moving ? Math.sin(time * 14) * 0.08 : 0;
        const eggPose = currentTierLv >= 2 ? 'pose' : (moving ? 'walk' : 'pose');
        const spriteSize = player.r * 2.28;

        drawSprite(ctx, assets.getEggy('yellow', eggPose), 0, 0, spriteSize, spriteSize, {
          flipX: player.flipX,
          scaleX: 1 + sq,
          scaleY: 1 - sq * 0.82,
          rot: rollWobble,
          shadow: true,
        });

        // Permanent Golden Winged Caishen Crown once Ascended (`realm >= 2`) or at Lv.5-6!
        if (currentTierLv >= 5 || realm >= 2) {
          drawCaishenWingedCrown(ctx, 0, -player.r * 0.85, player.r / 40);
        } else if (currentTierLv === 3 || currentTierLv === 4) {
          drawLionDanceCrown(ctx, 0, -player.r * 0.82, player.r / 42);
        }

        ctx.restore();
      }

      ctx.restore();
      // --- END WORLD-SPACE CAMERA TRANSFORM ---

      // 6. Off-Screen Blazing-Gold Target Pointers (Lv.4+ Hunters/Boss) + Subtle Nearest-Prey Edge Compass!
      if (phase === 'play') {
        let hasHunterPointer = false;
        if (currentTierLv >= 4) {
          for (let i = 0; i < roamers.length; i++) {
            const rm = roamers[i];
            if (rm.role === 'survivor' || player.r < rm.reqR) continue;
            const sp = worldToScreen(rm.x, rm.y);
            if (sp.x >= 28 && sp.x <= w - 28 && sp.y >= safe.top + 82 && sp.y <= h - 36) continue;

            hasHunterPointer = true;
            const ang = Math.atan2(sp.y - h * 0.5, sp.x - w * 0.5);
            const edgeX = Math.max(32, Math.min(w - 32, w * 0.5 + Math.cos(ang) * (w * 0.44)));
            const edgeY = Math.max(safe.top + 86, Math.min(safe.bottom - 34, h * 0.5 + Math.sin(ang) * (h * 0.40)));
            ctx.save();
            ctx.translate(edgeX, edgeY);
            ctx.fillStyle = rm.role === 'boss' ? '#EC4899' : '#D97706';
            ctx.beginPath();
            ctx.arc(0, 0, 16, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#FDE047';
            ctx.lineWidth = 2.5;
            ctx.stroke();
            ctx.fillStyle = '#FFFBEB';
            ctx.font = '900 12px "PingFang SC", system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(rm.role === 'boss' ? '👑' : '🔥', 0, 0.5);
            ctx.restore();
          }
        }

        // Subtle edge compass arrow pointing toward nearest eatable high-value target when none is close!
        if (started && !hasHunterPointer) {
          const highMinPts = currentTierLv >= 4 ? 240 : (currentTierLv === 3 ? 195 : (currentTierLv === 2 ? 95 : 35));
          const closeWorldDist = 175 / Math.max(0.45, cam.zoom);
          let hasCloseHighTarget = false;
          let nearestHigh = null;
          let nearestHighDist = 1e9;
          let nearestAny = null;
          let nearestAnyDist = 1e9;

          for (let i = 0; i < roamers.length; i++) {
            const rm = roamers[i];
            if (player.r < rm.reqR) continue;
            const d = Math.hypot(rm.x - player.x, rm.y - player.y);
            if (d < nearestAnyDist) { nearestAnyDist = d; nearestAny = rm; }
            if (rm.pts >= highMinPts) {
              if (d <= closeWorldDist) { hasCloseHighTarget = true; break; }
              if (d < nearestHighDist) { nearestHighDist = d; nearestHigh = rm; }
            }
          }
          if (!hasCloseHighTarget) {
            for (let i = 0; i < foods.length; i++) {
              const it = foods[i];
              if (player.r < it.reqR) continue;
              const d = Math.hypot(it.x - player.x, it.y - player.y);
              if (d < nearestAnyDist) { nearestAnyDist = d; nearestAny = it; }
              if (it.pts >= highMinPts) {
                if (d <= closeWorldDist) { hasCloseHighTarget = true; break; }
                if (d < nearestHighDist) { nearestHighDist = d; nearestHigh = it; }
              }
            }
          }

          const compassTarget = !hasCloseHighTarget
            ? (nearestHigh || (nearestAnyDist > closeWorldDist ? nearestAny : null))
            : null;
          if (compassTarget) {
            const ang = Math.atan2(compassTarget.y - player.y, compassTarget.x - player.x);
            const bob = Math.sin(time * 7) * 4;
            const edgeX = Math.max(30, Math.min(w - 30, w * 0.5 + Math.cos(ang) * (w * 0.42 + bob)));
            const edgeY = Math.max(safe.top + 86, Math.min(safe.bottom - 34, h * 0.5 + Math.sin(ang) * (h * 0.37 + bob)));

            ctx.save();
            ctx.translate(edgeX, edgeY);
            ctx.rotate(ang);
            ctx.fillStyle = 'rgba(20, 5, 10, 0.72)';
            ctx.beginPath();
            ctx.arc(0, 0, 13.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = compassTarget.pts >= 195 ? '#FDE047' : '#4ADE80';
            ctx.lineWidth = 2;
            ctx.stroke();

            // Crisp directional chevron pointing toward loot
            ctx.fillStyle = compassTarget.pts >= 195 ? '#FDE047' : '#86EFAC';
            ctx.beginPath();
            ctx.moveTo(7.5, 0);
            ctx.lineTo(-4.5, -5.5);
            ctx.lineTo(-2.0, 0);
            ctx.lineTo(-4.5, 5.5);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          }
        }
      }

      // 7. Pre-Start Curved Golden Arrow + Gliding Finger through Starter Green Snacks, or Floating Thumb-Pad!
      if (!started && phase === 'play') {
        const eggSp = worldToScreen(player.x, player.y);
        const z = cam.zoom;
        const p0 = { x: eggSp.x - 16 * z, y: eggSp.y - 10 * z };
        const p1 = { x: eggSp.x - 64 * z, y: eggSp.y - 62 * z };
        const p2 = { x: eggSp.x + 28 * z, y: eggSp.y - 98 * z };
        const p3 = { x: eggSp.x + 86 * z, y: eggSp.y - 28 * z };
        const cPt = (u) => {
          const om = 1 - u;
          return {
            x: om * om * om * p0.x + 3 * om * om * u * p1.x + 3 * om * u * u * p2.x + u * u * u * p3.x,
            y: om * om * om * p0.y + 3 * om * om * u * p1.y + 3 * om * u * u * p2.y + u * u * u * p3.y,
          };
        };

        ctx.save();
        // Glowing curved golden arrow sweeping from Eggy right through the 5 green-ring starter snacks!
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.86)';
        ctx.lineWidth = 3.5;
        ctx.lineCap = 'round';
        ctx.setLineDash([7, 6]);
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.bezierCurveTo(p1.x, p1.y, p2.x, p2.y, p3.x, p3.y);
        ctx.stroke();
        ctx.setLineDash([]);

        // Crisp golden arrowhead at end of starter snack arc
        const headAng = Math.atan2(p3.y - p2.y, p3.x - p2.x);
        ctx.save();
        ctx.translate(p3.x, p3.y);
        ctx.rotate(headAng);
        ctx.fillStyle = '#FDE047';
        ctx.beginPath();
        ctx.moveTo(8, 0);
        ctx.lineTo(-7, -6.5);
        ctx.lineTo(-4, 0);
        ctx.lineTo(-7, 6.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // Gliding glowing 👆 finger sweeping along the curved snack trail
        const fingerProg = (time * 0.78) % 1;
        const fp = cPt(fingerProg);
        ctx.fillStyle = 'rgba(74, 222, 128, 0.34)';
        ctx.beginPath();
        ctx.arc(fp.x, fp.y, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFBEB';
        ctx.beginPath();
        ctx.arc(fp.x, fp.y, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = '24px "PingFang SC", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('👆', fp.x + 5, fp.y + 15);
        ctx.restore();

        const pulse = 1 + Math.sin(time * 6) * 0.04;
        ctx.save();
        ctx.translate(w * 0.5, h * 0.5 + 82);
        ctx.scale(pulse, pulse);
        drawBadge(ctx, 0, 0, '👆 按住任意处滑动 · 先吞绿圈美食进化!', {
          bg: 'rgba(20, 5, 10, 0.88)',
          color: '#86EFAC',
          border: '#4ADE80',
          fontSize: 14,
          padX: 14,
          h: 34,
        });
        ctx.restore();
      } else if (steer.active && phase === 'play') {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 212, 59, 0.35)';
        ctx.fillStyle = 'rgba(20, 5, 10, 0.25)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(steer.originX, steer.originY, 38, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        const knobX = steer.originX + steer.dirX * 22;
        const knobY = steer.originY + steer.dirY * 22;
        ctx.fillStyle = 'rgba(255, 212, 59, 0.72)';
        ctx.beginPath();
        ctx.arc(knobX, knobY, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      juice.draw(ctx);
      ctx.restore();

      // 8. CAPSULE-SAFE 2-ROW ENDLESS REALM-BREAKTHROUGH HUD
      // Row 1: 🪙 分数 | 👑 第N重×N · Lv.X 进化/飞升条 | 🛡️护体 | 🔊
      const hudY = safe.top + 18;
      const hudH = 30;
      hudRow1Y = hudY;
      const row1Right = Math.min(safe.right, bridge.getRightSafeX(hudY, 6));

      ctx.save();
      // Score pill
      const scoreX = safe.left;
      const scoreW = 86;
      ctx.fillStyle = 'rgba(38, 3, 8, 0.84)';
      roundRectPath(ctx, scoreX, hudY - hudH * 0.5, scoreW, hudH, 15);
      ctx.fill();
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.fillStyle = '#FFD43B';
      ctx.font = '900 14px "PingFang SC", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`🪙 ${score}`, scoreX + scoreW * 0.5, hudY + 0.5, scoreW - 8);

      // Sound button
      soundRect = drawSoundButton(ctx, row1Right - 18, hudY, audio.muted);

      // 1x 🛡️金光护体 Shield Status Pill
      const shieldW = 68;
      const shieldX = row1Right - 40 - shieldW;
      const shPop = player.shieldPop > 0 ? 1 + Math.sin(player.shieldPop * Math.PI) * 0.14 : 1;
      ctx.save();
      ctx.translate(shieldX + shieldW * 0.5, hudY);
      ctx.scale(shPop, shPop);
      ctx.fillStyle = player.shield ? 'rgba(12, 74, 110, 0.88)' : 'rgba(127, 29, 29, 0.88)';
      roundRectPath(ctx, -shieldW * 0.5, -hudH * 0.5, shieldW, hudH, 15);
      ctx.fill();
      ctx.strokeStyle = player.shield ? '#7DD3FC' : '#FB7185';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = player.shield ? '#E0F2FE' : '#FECDD3';
      ctx.font = '900 12.5px "PingFang SC", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(player.shield ? '🛡️护体' : '⚠️无盾', 0, 0.5, shieldW - 6);
      ctx.restore();

      // Growth / Realm-Ascension Progress Bar Pill
      const evoX = scoreX + scoreW + 5;
      const evoW = Math.max(82, shieldX - 5 - evoX);
      const realmSpan = Math.max(1, getRealmScoreSpan(realm));
      const growProg = currentTierLv >= 6
        ? Math.max(0.12, Math.min(1, (score - realmStartScore) / realmSpan))
        : Math.max(0, Math.min(1, (player.r - tier.minR) / Math.max(1, tier.nextR - tier.minR)));

      ctx.fillStyle = 'rgba(38, 3, 8, 0.86)';
      roundRectPath(ctx, evoX, hudY - hudH * 0.5, evoW, hudH, 15);
      ctx.fill();

      if (growProg > 0.02) {
        ctx.fillStyle = currentTierLv >= 6 ? '#FDE047' : tier.accent;
        ctx.globalAlpha = 0.38;
        roundRectPath(ctx, evoX + 2, hudY - hudH * 0.5 + 2, Math.max(14, (evoW - 4) * growProg), hudH - 4, 13);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      ctx.strokeStyle = currentTierLv >= 6 ? '#FDE047' : tier.accent;
      ctx.lineWidth = 1.8;
      roundRectPath(ctx, evoX, hudY - hudH * 0.5, evoW, hudH, 15);
      ctx.stroke();

      ctx.fillStyle = '#FFFBEB';
      ctx.font = '900 11.5px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      let evoLabel = '';
      if (currentTierLv >= 6) {
        evoLabel = `👑Lv.6 吞年兽冲第${realm + 1}重`;
      } else if (realm >= 2) {
        evoLabel = `✨第${realm}重×${realm}·Lv.${tier.lv}${tier.shortName}`;
      } else {
        evoLabel = `👑Lv.${tier.lv} ${tier.shortName}`;
      }
      ctx.fillText(evoLabel, evoX + evoW * 0.5, hudY + 0.5, evoW - 10);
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

      // Realm Ascension Celebratory Banner under Row 2!
      if (ascendBannerTimer > 0 && phase === 'play') {
        const pulse = 1 + Math.sin(time * 10) * 0.04;
        ctx.save();
        ctx.translate(w * 0.5, safe.top + 79);
        ctx.scale(pulse, pulse);
        drawBadge(ctx, 0, 0, `🦁 飞升第${realm}重财神仙界! 全场得分×${realm} · 护盾已重铸!`, {
          bg: 'rgba(180, 83, 9, 0.94)',
          color: '#FEF08A',
          border: '#FFFBEB',
          fontSize: 13,
          padX: 12,
          h: 27,
          maxWidth: w - 24,
        });
        ctx.restore();
      }

      // 9. Result Card (Chomped without Shield vs Voluntary Cash-Out)
      if (phase === 'over') {
        const snap = goal.getSnapshot(score);
        const peakTier = GROWTH_TIERS[Math.min(GROWTH_TIERS.length - 1, Math.max(0, maxTierReached - 1))];
        const bossNote = bossDevoured > 0 ? ` · 吞年兽王 ${bossDevoured} 尊` : '';
        if (defeated) {
          resultBtns = drawResultCard(ctx, w, h, {
            title: `护盾已碎 · 被${defeatedBy}反扑`,
            scoreText: `${score.toLocaleString()} 分`,
            badge: `✨ 第${realm}重财神界(×${realm}) · ${snap.currentRank}`,
            subtitle: `最高进化 Lv.${peakTier.lv} · 反吞追捕者 ${huntersDevoured} 名${bossNote}`,
            img: assets.getEggy('yellow', 'pose'),
            accent: '#FB7185',
            btnLabel: '重铸金光再吞全场!',
          });
        } else {
          resultBtns = drawResultCard(ctx, w, h, {
            title: '无尽吞噬飞升 · 满载凯旋',
            scoreText: `${score.toLocaleString()} 分`,
            badge: `👑 第${realm}重财神界(×${realm}) · ${snap.currentRank}`,
            subtitle: `横扫美食 ${gobbledCount} 份 · 反吞追捕者 ${huntersDevoured} 名${bossNote}`,
            img: assets.getEggy('yellow', 'pose'),
            accent: '#FFD43B',
            btnLabel: '继续冲击更高仙界!',
          });
        }
      }
    },
    cancel() {
      steer.active = false;
      steer.dirX = 0;
      steer.dirY = 0;
    },
  };
}
