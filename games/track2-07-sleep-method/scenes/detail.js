import { createAudio } from '../../../shared/audio.js';
import { createAssetBank } from '../../../shared/assets.js';
import {
  drawCachedBg,
  roundRectPath,
  hitRect,
  drawSprite,
  drawFeedFingerCue,
  drawBadge,
  drawSoundButton,
  drawResultCard,
  createJuice,
} from '../../../shared/canvas-ui.js';

const ROUND_DURATION = 34.0;
const CLIMAX_DURATION = 7.5;
const SWEET_PHASE = 0.76;
const SWEET_WINDOW = 0.22;

const STAGE_SPECS = [
  {
    lv: 1,
    short: '第一重·瞪眼硬熬',
    banner: '第一重：03:00 瞪眼硬熬期',
    accent: '#FB7185',
    hopPeriod: 1.06,
  },
  {
    lv: 2,
    short: '第二重·478微醺',
    banner: '🌙 突破第二重：4-7-8 呼吸微醺期!',
    accent: '#38BDF8',
    hopPeriod: 0.99,
  },
  {
    lv: 3,
    short: '第三重·鼻涕泡大成',
    banner: '🫧 突破第三重：呼呼鼻涕泡大成!',
    accent: '#4ADE80',
    hopPeriod: 0.92,
  },
  {
    lv: 4,
    short: '第四重·梦游骑咸鱼',
    banner: '🐟 突破第四重：梦游御剑骑咸鱼!',
    accent: '#C084FC',
    hopPeriod: 0.86,
  },
  {
    lv: 5,
    short: '👑第五重·美梦暴走!',
    banner: '👑 第五重成仙：黄金美梦暴走! 狂点全屏!',
    accent: '#FDE047',
    hopPeriod: 0.72,
  },
];

const SHEEP_SKINS = [
  { id: 'yellow', pose: 'pose' },
  { id: 'pink', pose: 'pose' },
  { id: 'blue', pose: 'std' },
];

const ASSASSIN_SPECS = [
  {
    kind: 'phone',
    tag: '📱 再刷亿条视频',
    hitMsg: '🐟 拍飞熬夜手机 +220!',
    bonus: 220,
    speed: 1.0,
    zigzag: 0,
  },
  {
    kind: 'coffee',
    tag: '🧋 超浓冰美式',
    hitMsg: '🐟 打翻冰美式 +220!',
    bonus: 220,
    speed: 0.96,
    zigzag: 10,
  },
  {
    kind: 'bbq',
    tag: '🍢 深夜灵魂烧烤',
    hitMsg: '🐟 戒掉灵魂夜宵 +230!',
    bonus: 230,
    speed: 0.94,
    zigzag: 8,
  },
  {
    kind: 'mosquito',
    tag: '🦟 嗡嗡花蚊子',
    hitMsg: '🐟 拍扁花蚊子 +250!',
    bonus: 250,
    speed: 1.12,
    zigzag: 26,
  },
  {
    kind: 'nightmare',
    tag: '🤡 噩梦惊魂小丑',
    hitMsg: '🐟 暴打噩梦小丑 +280!',
    bonus: 280,
    speed: 0.92,
    zigzag: 14,
  },
];

const STAR_FIELD = [
  { rx: 0.11, ry: 0.14, r: 2.1, ph: 0.2 },
  { rx: 0.24, ry: 0.11, r: 1.6, ph: 1.4 },
  { rx: 0.42, ry: 0.15, r: 2.3, ph: 2.7 },
  { rx: 0.63, ry: 0.12, r: 1.8, ph: 3.5 },
  { rx: 0.84, ry: 0.16, r: 2.4, ph: 4.8 },
  { rx: 0.16, ry: 0.29, r: 1.7, ph: 5.3 },
  { rx: 0.88, ry: 0.28, r: 2.0, ph: 1.9 },
  { rx: 0.74, ry: 0.36, r: 1.5, ph: 0.9 },
];

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function drawFourPointStar(ctx, cx, cy, r, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.lineTo(cx + r * 0.32, cy - r * 0.32);
  ctx.lineTo(cx + r, cy);
  ctx.lineTo(cx + r * 0.32, cy + r * 0.32);
  ctx.lineTo(cx, cy + r);
  ctx.lineTo(cx - r * 0.32, cy + r * 0.32);
  ctx.lineTo(cx - r, cy);
  ctx.lineTo(cx - r * 0.32, cy - r * 0.32);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawSnotBubble(ctx, bx, by, radius, t, isGolden = false) {
  if (radius < 4) return;
  const wobX = 1 + Math.sin(t * 6.6) * 0.075;
  const wobY = 1 - Math.sin(t * 6.6) * 0.075;
  ctx.save();
  ctx.translate(bx, by);
  ctx.scale(wobX, wobY);

  ctx.fillStyle = isGolden ? 'rgba(254, 240, 138, 0.36)' : 'rgba(186, 230, 253, 0.34)';
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = isGolden ? 'rgba(254, 249, 195, 0.95)' : 'rgba(224, 242, 254, 0.92)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = isGolden ? 'rgba(251, 113, 133, 0.55)' : 'rgba(244, 114, 182, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(3, radius - 3.5), 0.3, 1.9);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.90)';
  ctx.beginPath();
  ctx.ellipse(
    -radius * 0.34,
    -radius * 0.34,
    Math.max(2.5, radius * 0.25),
    Math.max(1.8, radius * 0.14),
    -0.65,
    0,
    Math.PI * 2
  );
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.beginPath();
  ctx.arc(-radius * 0.12, -radius * 0.54, Math.max(1.5, radius * 0.08), 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawSheepEggy(ctx, assets, x, y, size, skin, rot = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);

  // Fluffy white wool cloud puffs surrounding the Eggy!
  const puffs = [
    { dx: -size * 0.34, dy: -size * 0.10, r: size * 0.21 },
    { dx: size * 0.34, dy: -size * 0.10, r: size * 0.21 },
    { dx: -size * 0.26, dy: size * 0.18, r: size * 0.20 },
    { dx: size * 0.26, dy: size * 0.18, r: size * 0.20 },
    { dx: 0, dy: -size * 0.34, r: size * 0.20 },
  ];
  ctx.fillStyle = '#F8FAFC';
  for (let i = 0; i < puffs.length; i++) {
    ctx.beginPath();
    ctx.arc(puffs[i].dx, puffs[i].dy, puffs[i].r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < puffs.length; i++) {
    ctx.beginPath();
    ctx.arc(puffs[i].dx, puffs[i].dy, puffs[i].r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Cute golden curly sheep horns
  ctx.fillStyle = '#FBBF24';
  ctx.strokeStyle = '#B45309';
  ctx.lineWidth = 1.6;
  for (let s = -1; s <= 1; s += 2) {
    ctx.beginPath();
    ctx.arc(s * size * 0.30, -size * 0.30, size * 0.13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Official Eggy sprite inside wool costume
  drawSprite(ctx, assets.getEggy(skin.id, skin.pose), 0, 0, size, size);

  // Fluffy top wool tuft crown
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(-size * 0.10, -size * 0.35, size * 0.11, 0, Math.PI * 2);
  ctx.arc(size * 0.10, -size * 0.35, size * 0.11, 0, Math.PI * 2);
  ctx.arc(0, -size * 0.40, size * 0.13, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawAssassinSprite(ctx, assets, a, t) {
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.rotate(a.rot);
  const sc = a.smacked ? 0.92 : 1.0;
  ctx.scale(sc, sc);

  if (!a.smacked) {
    const pulse = 0.5 + 0.5 * Math.sin(t * 10 + a.seed);
    ctx.fillStyle = `rgba(244, 63, 94, ${0.18 + pulse * 0.15})`;
    ctx.beginPath();
    ctx.arc(0, 0, 33 + pulse * 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(253, 164, 175, ${0.62 + pulse * 0.32})`;
    ctx.lineWidth = 2.4;
    ctx.stroke();
  }

  if (a.kind === 'phone') {
    const vx = a.smacked ? 0 : Math.sin(t * 48 + a.seed) * 2.5;
    const vr = a.smacked ? 0 : Math.sin(t * 40 + a.seed) * 0.11;
    ctx.translate(vx, 0);
    ctx.rotate(vr);

    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(-22, -4, 9, 2.5, 3.8);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(22, -4, 9, -0.6, 0.7);
    ctx.stroke();

    ctx.fillStyle = '#0F172A';
    roundRectPath(ctx, -16, -25, 32, 50, 7);
    ctx.fill();
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.fillStyle = '#38BDF8';
    roundRectPath(ctx, -13, -20, 26, 38, 4);
    ctx.fill();
    ctx.fillStyle = '#FB7185';
    roundRectPath(ctx, -10, -15, 20, 13, 3);
    ctx.fill();
    ctx.fillStyle = '#FDE047';
    roundRectPath(ctx, -10, 2, 15, 8, 2.5);
    ctx.fill();

    ctx.fillStyle = '#EF4444';
    ctx.beginPath();
    ctx.arc(14, -22, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 9px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('99+', 14, -21.5);
  } else if (a.kind === 'coffee') {
    const bob = a.smacked ? 0 : Math.sin(t * 14 + a.seed) * 2.5;
    ctx.translate(0, bob);
    ctx.strokeStyle = '#22C55E';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(4, -15);
    ctx.lineTo(11, -30);
    ctx.stroke();

    ctx.fillStyle = '#F8FAFC';
    roundRectPath(ctx, -16, -17, 32, 37, 7);
    ctx.fill();
    ctx.fillStyle = '#3B1806';
    roundRectPath(ctx, -13.5, -8, 27, 25, 5);
    ctx.fill();
    ctx.fillStyle = 'rgba(224, 242, 254, 0.88)';
    roundRectPath(ctx, -9, -4, 8, 8, 2);
    ctx.fill();
    roundRectPath(ctx, 2, -2, 8, 8, 2);
    ctx.fill();
    ctx.fillStyle = '#E2E8F0';
    roundRectPath(ctx, -19, -21, 38, 6, 3);
    ctx.fill();
  } else if (a.kind === 'bbq') {
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-18, 20);
    ctx.lineTo(18, -20);
    ctx.stroke();

    const meats = [
      { dx: -8, dy: 9, c: '#B45309', r: 8 },
      { dx: 0, dy: 0, c: '#EF4444', r: 7.5 },
      { dx: 8, dy: -9, c: '#D97706', r: 8 },
    ];
    for (let i = 0; i < meats.length; i++) {
      ctx.fillStyle = meats[i].c;
      ctx.beginPath();
      ctx.arc(meats[i].dx, meats[i].dy, meats[i].r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    // Sizzle aroma wave
    if (!a.smacked) {
      const sizzleY = -20 - ((t * 18 + a.seed * 5) % 10);
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.78)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(-4, sizzleY, 5, 0.3, 2.7);
      ctx.stroke();
    }
  } else if (a.kind === 'mosquito') {
    const flap = Math.sin(t * 58 + a.seed) * 0.48;
    // Translucent flapping wings
    ctx.fillStyle = 'rgba(224, 242, 254, 0.78)';
    ctx.strokeStyle = '#93C5FD';
    ctx.lineWidth = 1.5;
    for (let s = -1; s <= 1; s += 2) {
      ctx.save();
      ctx.translate(s * 6, -6);
      ctx.rotate(s * (0.45 + flap));
      ctx.beginPath();
      ctx.ellipse(s * 10, -6, 13, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    // Striped mosquito body
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.ellipse(0, 3, 12, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(-5, -4, 3, 14);
    ctx.fillRect(2, -4, 3, 14);
    // Funny googly eyes & long proboscis needle
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, 10);
    ctx.lineTo(0, 23);
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(-5, -2, 4.8, 0, Math.PI * 2);
    ctx.arc(5, -2, 4.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#EF4444';
    ctx.beginPath();
    ctx.arc(-5, -2, 2.2, 0, Math.PI * 2);
    ctx.arc(5, -2, 2.2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Official nightmare hunter (`clown` / `stella`)
    const hImg = assets.getHunter(a.hunterId || 'clown');
    drawSprite(ctx, hImg, 0, 2, 68, 68);
  }

  ctx.restore();
}

function drawDreamTarget(ctx, assets, d, t) {
  const pulse = 1 + Math.sin(t * 7 + d.seed) * 0.08;
  ctx.save();
  ctx.translate(d.x, d.y);
  ctx.rotate(Math.sin(t * 3.5 + d.seed) * 0.14);
  ctx.scale(pulse * d.popIn, pulse * d.popIn);

  // Golden dream halo
  ctx.fillStyle = 'rgba(253, 224, 71, 0.26)';
  ctx.beginPath();
  ctx.arc(0, 0, 38, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FEF08A';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  if (d.kind === 'box') {
    // Pastel Golden Dream Blind-Box!
    ctx.fillStyle = '#F59E0B';
    roundRectPath(ctx, -22, -18, 44, 38, 9);
    ctx.fill();
    ctx.fillStyle = '#FDE047';
    roundRectPath(ctx, -24, -22, 48, 14, 6);
    ctx.fill();
    ctx.fillStyle = '#EC4899';
    ctx.fillRect(-5, -22, 10, 42);
    ctx.fillRect(-22, -4, 44, 8);
    // Ribbon bow
    ctx.beginPath();
    ctx.arc(-8, -24, 6.5, 0, Math.PI * 2);
    ctx.arc(8, -24, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    roundRectPath(ctx, -22, -18, 44, 38, 9);
    ctx.stroke();
  } else if (d.kind === 'fish') {
    drawSprite(ctx, assets.getProp('prop_fish'), 0, 0, 68, 68, { rot: 0.35 });
  } else {
    // Giant Golden Zzz Star!
    drawFourPointStar(ctx, 0, 0, 30, '#FDE047');
    drawFourPointStar(ctx, 0, 0, 17, '#FFFBEB');
    ctx.fillStyle = '#92400E';
    ctx.font = '900 15px "Arial Black", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Zzz', 0, 1);
  }

  ctx.restore();
}

export function createDetail(progress, bridge) {
  const audio = progress.audio || (progress.audio = createAudio('../../shared/sfx/'));
  const assets = progress.assets || (progress.assets = createAssetBank('../../shared/assets/'));
  const juice = createJuice();

  assets.preload([
    ['eggies', 'red_std'],
    ['eggies', 'yellow_std'],
    ['eggies', 'yellow_pose'],
    ['eggies', 'yellow_sit'],
    ['eggies', 'pink_pose'],
    ['eggies', 'blue_std'],
    ['eggies', 'green_sleep'],
    ['eggies', 'green_happy'],
    ['props', 'prop_fish'],
    ['props', 'prop_headphones'],
    ['hunters', 'clown'],
    ['hunters', 'stella'],
  ]);

  let viewW = 390;
  let viewH = 780;
  let t = 0;

  let phase = 'playing'; // 'playing' | 'result'
  let timeLeft = ROUND_DURATION;
  let score = 0;
  let sleepMeter = 10; // 0..100
  let stageLv = 1; // 1..5
  let combo = 0;
  let maxCombo = 0;
  let sheepCount = 0;
  let smackedCount = 0;
  let hasTappedOnce = false;

  // Rhythm Pillow-Pat & Sheep-Eggy Hop state
  let beatPhase = 0.18; // 0..1
  let sheepSkinIdx = 0;
  let sheepFlipSpin = 0;
  let patCooldown = 0;
  let quiltSquish = 0;
  let snotPopTimer = 0; // > 0 when an assassin wakes Eggy briefly
  let stageBannerTimer = 0;
  let stageBannerText = '';

  // Active Midnight Insomnia Assassins & Swinging Salted-Fish Pillows
  const assassins = [];
  const fishSlaps = []; // { x, y, life, maxLife, flip }
  const dreamTargets = []; // Stage 5 Climax Fever floating blind-boxes & stars
  const zzzBubbles = []; // Rising dreamy Zzz / musical notes

  let assassinSpawnTimer = 1.35;
  let assassinBagIdx = 0;
  let dreamSpawnTimer = 0;

  let soundRect = { x: 0, y: 0, w: 48, h: 48 };
  let resultBtns = { btnRect: null, extraRect: null };

  function computeStageLv() {
    if (timeLeft <= CLIMAX_DURATION) return 5;
    if (sleepMeter >= 76) return 4;
    if (sleepMeter >= 48) return 3;
    if (sleepMeter >= 22) return 2;
    return 1;
  }

  function getLayout(w, h) {
    const safe = bridge.getSafeRect();
    const cx = w * 0.5;
    const hudY = safe.top + 18;
    const barY = safe.top + 46;

    const bedCy = Math.round(clamp(h * 0.63, barY + 280, safe.bottom - 108));
    const symBedW = bridge.getSymSafeWidth(bedCy, 16);
    const bedW = Math.min(272, Math.max(204, symBedW - 16));

    const fenceY = Math.round(clamp((barY + 56 + bedCy - 100) * 0.54, barY + 124, bedCy - 126));
    const winY = Math.round(barY + 20);

    return {
      safe,
      cx,
      hudY,
      barY,
      winY,
      fenceY,
      bedCx: cx,
      bedCy,
      bedW,
    };
  }

  function spawnZzz(x, y, label = 'Zzz', color = '#FEF08A') {
    if (zzzBubbles.length >= 16) zzzBubbles.shift();
    zzzBubbles.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 26,
      vy: -52 - Math.random() * 24,
      label,
      color,
      life: 1.25,
      maxLife: 1.25,
    });
  }

  function spawnDreamTarget(m) {
    if (dreamTargets.length >= 7) return;
    const kinds = ['box', 'star', 'fish', 'box', 'star'];
    const kind = kinds[Math.floor(Math.random() * kinds.length)];
    const margin = 48;
    const minX = m.safe.left + margin;
    const maxX = Math.max(minX + 40, m.safe.right - margin);
    const minY = m.barY + 46;
    const maxY = Math.max(minY + 80, m.bedCy + 42);
    dreamTargets.push({
      kind,
      x: minX + Math.random() * (maxX - minX),
      y: minY + Math.random() * (maxY - minY),
      vy: 22 + Math.random() * 26,
      vx: (Math.random() - 0.5) * 34,
      seed: Math.random() * 10,
      popIn: 0.2,
    });
  }

  function triggerStageAdvance(nextLv, m) {
    stageLv = nextLv;
    const spec = STAGE_SPECS[stageLv - 1];
    stageBannerText = spec.banner;
    stageBannerTimer = stageLv === 5 ? 2.6 : 1.85;

    if (stageLv === 5) {
      sleepMeter = 100;
      snotPopTimer = 0;
      // Clear remaining harmful assassins into celebratory golden stars!
      for (let i = 0; i < assassins.length; i++) {
        const a = assassins[i];
        if (!a.smacked) {
          juice.burst(a.x, a.y, 12, ['#FDE047', '#FFFBEB', '#F472B6'], 220, 6.5);
        }
      }
      assassins.length = 0;
      for (let k = 0; k < 6; k++) {
        spawnDreamTarget(m);
      }
      audio.play('firework', 0.80, 1.0);
      audio.play('coin', 0.76, 1.08);
      juice.flash('#FEF08A', 0.30, 0.14);
      juice.ring(m.bedCx, m.bedCy - 36, 150, '#FDE047');
      juice.burst(m.bedCx, m.bedCy - 36, 28, ['#FDE047', '#FFFBEB', '#38BDF8', '#F472B6'], 310, 8);
    } else {
      audio.play('giggle', 0.66, 1.04);
      audio.play('coin', 0.68, 1.0 + stageLv * 0.05);
      juice.ring(m.bedCx, m.bedCy - 30, 118, spec.accent);
      juice.burst(m.bedCx, m.bedCy - 30, 18, [spec.accent, '#FEF08A', '#FFFFFF'], 240, 7);
    }
  }

  function spawnAssassin(m) {
    const activeCount = assassins.filter((a) => !a.smacked).length;
    const elapsed = ROUND_DURATION - timeLeft;
    const maxConcurrent = elapsed < 7 ? 1 : (elapsed < 18 ? 2 : 3);
    if (activeCount >= maxConcurrent) return;

    const poolLen = elapsed < 6 ? 2 : (elapsed < 13 ? 4 : ASSASSIN_SPECS.length);
    const spec = ASSASSIN_SPECS[assassinBagIdx % poolLen];
    assassinBagIdx++;

    const fromLeft = (assassinBagIdx % 2 === 1);
    const laneSpread = Math.min(138, m.safe.width * 0.38);
    const startX = m.cx + (fromLeft ? -1 : 1) * (laneSpread * (0.65 + Math.random() * 0.35));
    const startY = m.barY + 46 + Math.random() * 68;

    const targetX = m.bedCx + (fromLeft ? -26 : 26);
    const targetY = m.bedCy - 24;
    const dx = targetX - startX;
    const dy = targetY - startY;
    const dist = Math.hypot(dx, dy) || 1;
    const travelSec = clamp((2.85 - stageLv * 0.16) / spec.speed, 1.95, 3.1);
    const spd = dist / travelSec;

    assassins.push({
      kind: spec.kind,
      tag: spec.tag,
      hitMsg: spec.hitMsg,
      bonus: spec.bonus,
      zigzag: spec.zigzag,
      hunterId: assassinBagIdx % 2 === 0 ? 'clown' : 'stella',
      x: clamp(startX, m.safe.left + 38, m.safe.right - 38),
      y: startY,
      baseVx: (dx / dist) * spd,
      baseVy: (dy / dist) * spd,
      vx: 0,
      vy: 0,
      rot: 0,
      vrot: 0,
      age: 0,
      seed: Math.random() * 10,
      smacked: false,
      life: 1.0,
    });
  }

  function resetGame() {
    phase = 'playing';
    timeLeft = ROUND_DURATION;
    score = 0;
    sleepMeter = Math.min(18, 8 + (progress.feedTaps || 0) * 4);
    stageLv = computeStageLv();
    combo = 0;
    maxCombo = 0;
    sheepCount = 0;
    smackedCount = 0;
    hasTappedOnce = false;

    beatPhase = 0.15;
    sheepSkinIdx = 0;
    sheepFlipSpin = 0;
    patCooldown = 0;
    quiltSquish = 0;
    snotPopTimer = 0;
    stageBannerTimer = 1.4;
    stageBannerText = STAGE_SPECS[stageLv - 1].banner;

    assassins.length = 0;
    fishSlaps.length = 0;
    dreamTargets.length = 0;
    zzzBubbles.length = 0;
    assassinSpawnTimer = 1.35;
    dreamSpawnTimer = 0;
    juice.clear();
  }

  resetGame();

  function handleSmackAssassin(a, m) {
    a.smacked = true;
    a.life = 0.75;
    const outDir = a.x < m.cx ? -1 : 1;
    a.vx = outDir * (280 + Math.random() * 110);
    a.vy = -480 - Math.random() * 90;
    a.vrot = outDir * 17;

    fishSlaps.push({
      x: a.x,
      y: a.y,
      life: 0.26,
      maxLife: 0.26,
      flip: outDir < 0,
    });

    smackedCount++;
    combo++;
    if (combo > maxCombo) maxCombo = combo;
    const pts = a.bonus + Math.min(180, combo * 15);
    score += pts;
    sleepMeter = clamp(sleepMeter + 12.5, 0, 100);
    quiltSquish = Math.max(quiltSquish, 0.55);

    audio.play('fish_slap', 0.86, 0.96 + Math.random() * 0.12);
    audio.playCombo('combo', Math.min(9, combo), 0.72);

    juice.hitStop(0.038);
    juice.punch(11, outDir * 0.8, -0.7, 0.024);
    juice.slash(a.x, a.y, -0.45 * outDir, 96, '#FEF08A', 8, true);
    juice.ring(a.x, a.y, 88, '#FFD43B');
    juice.burst(a.x, a.y, 20, ['#FFD43B', '#FB7185', '#38BDF8', '#FFFFFF'], 285, 7.5);
    juice.floatText(a.x, a.y - 22, `${a.hitMsg}`, '#FEF08A', 22);
    spawnZzz(m.bedCx - 16, m.bedCy - 56, '呼~Zzz', '#A5F3FC');
  }

  function handleClimaxTap(pt, m) {
    // Check if tapping a floating Dream Blind-Box / Star directly, else pop nearest or burst at tap!
    let pickedIdx = -1;
    let bestD = 82;
    for (let i = 0; i < dreamTargets.length; i++) {
      const d = dreamTargets[i];
      const dist = Math.hypot(pt.x - d.x, pt.y - d.y);
      if (dist < bestD) {
        bestD = dist;
        pickedIdx = i;
      }
    }
    if (pickedIdx < 0 && dreamTargets.length > 0) {
      pickedIdx = 0;
    }

    let bx = pt.x;
    let by = pt.y;
    let basePts = 200;
    let callout = '✨ 美梦暴击 +200!';

    if (pickedIdx >= 0) {
      const d = dreamTargets[pickedIdx];
      bx = d.x;
      by = d.y;
      if (d.kind === 'box') {
        basePts = 260;
        callout = '🎁 美梦盲盒大爆 +260!';
      } else if (d.kind === 'fish') {
        basePts = 240;
        callout = '🐟 锦鲤美梦暴击 +240!';
      } else {
        basePts = 210;
        callout = '⭐ 黄金秒睡暴击 +210!';
      }
      dreamTargets.splice(pickedIdx, 1);
      spawnDreamTarget(m);
    }

    combo++;
    if (combo > maxCombo) maxCombo = combo;
    sheepCount++;
    quiltSquish = 1.0;
    const totalPts = basePts + Math.min(160, combo * 10);
    score += totalPts;

    audio.playCombo('coin', Math.min(9, combo % 10), 0.78);
    if (combo % 3 === 0) {
      audio.play('firework', 0.64, 1.06);
    } else {
      audio.play('pop', 0.68, 1.15);
    }

    juice.punch(7, 0, -1, 0.016);
    juice.slash(bx, by, 0.35, 84, '#FEF08A', 7, true);
    juice.ring(bx, by, 82, '#FDE047');
    juice.burst(bx, by, 18, ['#FDE047', '#FFFBEB', '#F472B6', '#38BDF8'], 270, 7);
    juice.floatText(bx, by - 18, callout, '#FEF08A', 23);
    spawnZzz(m.bedCx + (Math.random() - 0.5) * 44, m.bedCy - 66, '👑Zzz', '#FDE047');
  }

  function handlePillowPat(pt, m) {
    if (patCooldown > 0) return;
    patCooldown = 0.11;

    const phaseDiff = Math.abs(beatPhase - SWEET_PHASE);
    const isPerfect = phaseDiff <= SWEET_WINDOW;

    combo++;
    if (combo > maxCombo) maxCombo = combo;
    sheepCount++;
    quiltSquish = 1.0;

    if (isPerfect) {
      const pts = 120 + Math.min(180, combo * 15);
      score += pts;
      sleepMeter = clamp(sleepMeter + 8.8, 0, 100);
      sheepFlipSpin = 1.0;

      audio.playCombo('pop', Math.min(9, combo), 0.80);
      audio.play('boing', 0.48, 1.14);

      juice.punch(7, 0, 1, 0.018);
      juice.ring(m.bedCx, m.bedCy - 12, 104, '#FDE047');
      juice.burst(m.bedCx, m.bedCy - 18, 16, ['#FDE047', '#A5F3FC', '#F472B6', '#FFFFFF'], 235, 6.5);
      const comboTag = combo >= 3 ? ` ×${combo}连哄` : '';
      juice.floatText(m.bedCx, m.bedCy - 76, `✨ 完美哄睡 +${pts}${comboTag}!`, '#FEF08A', 23);
      spawnZzz(m.bedCx + 18, m.bedCy - 58, `🐑+${sheepCount}`, '#FEF08A');
      // Smoothly advance beat to post-apex so each sheep gets one clean apex hop
      if (beatPhase < 0.88) beatPhase = 0.89;
    } else {
      const pts = 55 + Math.min(75, combo * 5);
      score += pts;
      sleepMeter = clamp(sleepMeter + 4.4, 0, 100);

      audio.play('squish', 0.60, 1.08);
      juice.ring(pt.x, pt.y, 62, '#93C5FD');
      juice.burst(pt.x, pt.y, 9, ['#93C5FD', '#FEF08A', '#FFFFFF'], 170, 5.5);
      juice.floatText(pt.x, Math.min(pt.y - 20, m.bedCy - 58), `💤 轻拍安抚 +${pts}`, '#BAE6FD', 20);
      spawnZzz(m.bedCx - 18, m.bedCy - 52, 'Zzz', '#BAE6FD');
    }
  }

  function update(dt) {
    t += dt;
    const simDt = juice.consumeDt(dt);
    juice.update(dt);

    if (phase !== 'playing') return;

    const m = getLayout(viewW, viewH);

    timeLeft = Math.max(0, timeLeft - simDt);
    if (patCooldown > 0) patCooldown = Math.max(0, patCooldown - simDt);
    if (quiltSquish > 0) quiltSquish = Math.max(0, quiltSquish - simDt * 3.8);
    if (sheepFlipSpin > 0) sheepFlipSpin = Math.max(0, sheepFlipSpin - simDt * 2.8);
    if (snotPopTimer > 0) snotPopTimer = Math.max(0, snotPopTimer - simDt);
    if (stageBannerTimer > 0) stageBannerTimer = Math.max(0, stageBannerTimer - simDt);

    // Check stage evolution (1 -> 5)
    const targetLv = computeStageLv();
    if (targetLv > stageLv) {
      triggerStageAdvance(targetLv, m);
    }

    // Advance Sheep-Eggy Hop & Golden Breathing Sleep Halo cycle
    const curSpec = STAGE_SPECS[stageLv - 1];
    beatPhase += simDt / curSpec.hopPeriod;
    if (beatPhase >= 1.0) {
      beatPhase -= 1.0;
      sheepSkinIdx = (sheepSkinIdx + 1) % SHEEP_SKINS.length;
    }

    // Update rising dreamy Zzz bubbles
    for (let i = zzzBubbles.length - 1; i >= 0; i--) {
      const z = zzzBubbles[i];
      z.life -= simDt;
      if (z.life <= 0) {
        zzzBubbles.splice(i, 1);
        continue;
      }
      z.x += z.vx * simDt;
      z.y += z.vy * simDt;
    }

    // Update swinging Salted-Fish Pillow FX
    for (let i = fishSlaps.length - 1; i >= 0; i--) {
      fishSlaps[i].life -= simDt;
      if (fishSlaps[i].life <= 0) {
        fishSlaps.splice(i, 1);
      }
    }

    if (stageLv === 5) {
      // Stage 5 Golden Starry Dreamland Climax!
      dreamSpawnTimer -= simDt;
      if (dreamSpawnTimer <= 0) {
        dreamSpawnTimer = 0.34;
        spawnDreamTarget(m);
      }
      for (let i = dreamTargets.length - 1; i >= 0; i--) {
        const d = dreamTargets[i];
        d.popIn = Math.min(1, d.popIn + simDt * 4.5);
        d.x += d.vx * simDt;
        d.y += d.vy * simDt;
        if (d.x < m.safe.left + 38 || d.x > m.safe.right - 38) d.vx *= -1;
        if (d.y > m.bedCy + 56) {
          d.y = m.barY + 46;
        }
      }
    } else {
      // Spawn & update Midnight Insomnia Assassins
      assassinSpawnTimer -= simDt;
      if (assassinSpawnTimer <= 0) {
        spawnAssassin(m);
        const elapsed = ROUND_DURATION - timeLeft;
        const baseInterval = elapsed < 8 ? 1.85 : (elapsed < 19 ? 1.38 : 1.08);
        assassinSpawnTimer = baseInterval + Math.random() * 0.35;
      }

      for (let i = assassins.length - 1; i >= 0; i--) {
        const a = assassins[i];
        if (a.smacked) {
          a.life -= simDt;
          a.x += a.vx * simDt;
          a.y += a.vy * simDt;
          a.vy += 680 * simDt;
          a.rot += a.vrot * simDt;
          if (a.life <= 0) assassins.splice(i, 1);
          continue;
        }

        a.age += simDt;
        const perpZig = Math.cos(a.age * 7.5 + a.seed) * a.zigzag * 4.2;
        a.x += (a.baseVx + perpZig) * simDt;
        a.y += a.baseVy * simDt;
        a.x = clamp(a.x, m.safe.left + 30, m.safe.right - 30);

        // Did the un-swatted assassin reach Eggy's bed?
        const distBed = Math.hypot(a.x - m.bedCx, a.y - (m.bedCy - 22));
        if (distBed < 48 || a.y >= m.bedCy - 12) {
          assassins.splice(i, 1);
          combo = 0;
          sleepMeter = Math.max(0, sleepMeter - 10);
          snotPopTimer = 0.78;
          quiltSquish = 0.85;

          audio.play('crack', 0.76, 1.04);
          audio.play('alarm', 0.50, 1.12);
          juice.punch(9, 0, 1, 0.020);
          juice.ring(m.bedCx, m.bedCy - 32, 92, '#FB7185');
          juice.burst(m.bedCx + 16, m.bedCy - 28, 16, ['#BAE6FD', '#FFFFFF', '#FB7185'], 240, 6.5);
          juice.floatText(m.bedCx, m.bedCy - 80, '💥 惊醒啦! 鼻涕泡破了!', '#FDA4AF', 22);
        }
      }
    }

    // Round Complete!
    if (timeLeft <= 0) {
      phase = 'result';
      progress.score = Math.max(progress.score || 0, score);
      audio.play('win', 0.84, 1.0);
      audio.play('firework', 0.72, 1.0);
      juice.burst(m.cx, viewH * 0.38, 32, ['#FDE047', '#FB7185', '#38BDF8', '#4ADE80', '#FFFFFF'], 320, 8);
    }
  }

  function pointer(type, pt) {
    if (type !== 'pointerdown') return;
    audio.unlock();

    if (hitRect(pt, soundRect)) {
      audio.toggleMute();
      audio.play('click', 0.6);
      return;
    }

    if (phase === 'result') {
      if (resultBtns.btnRect && hitRect(pt, resultBtns.btnRect)) {
        audio.play('click', 0.72);
        resetGame();
      }
      return;
    }

    const m = getLayout(viewW, viewH);
    hasTappedOnce = true;

    // Stage 5 Climax Fever: single-tapping ANYWHERE triggers Dream-Burst explosions!
    if (stageLv === 5) {
      handleClimaxTap(pt, m);
      return;
    }

    // Priority 1: Check if single-tap hits any active Midnight Insomnia Assassin (generous 64px hit radius!)
    let hitAssassin = null;
    let bestDist = 64;
    for (let i = 0; i < assassins.length; i++) {
      const a = assassins[i];
      if (a.smacked) continue;
      const d = Math.hypot(pt.x - a.x, pt.y - a.y);
      if (d <= bestDist) {
        bestDist = d;
        hitAssassin = a;
      }
    }

    if (hitAssassin) {
      handleSmackAssassin(hitAssassin, m);
      return;
    }

    // Priority 2: Treat tap anywhere else as a Rhythmic Pillow-Pat on Eggy's bed!
    handlePillowPat(pt, m);
  }

  function drawBedroomBackdrop(ctx, w, h, m) {
    const isClimax = stageLv === 5;
    const isDeepDream = stageLv >= 3 && stageLv < 5;

    // 100% C2D-06 safe offscreen-baked background!
    if (isClimax) {
      drawCachedBg(ctx, w, h, '#1E1338', '#78350F', '#3B1D5E');
    } else if (isDeepDream) {
      drawCachedBg(ctx, w, h, '#09102E', '#2E1065', '#172554');
    } else {
      drawCachedBg(ctx, w, h, '#070B1E', '#1E1B4B', '#11183C');
    }

    // Twinkling night/dream stars
    for (let i = 0; i < STAR_FIELD.length; i++) {
      const st = STAR_FIELD[i];
      const sx = w * st.rx;
      const sy = h * st.ry;
      const tw = 0.45 + 0.55 * Math.sin(t * 3.6 + st.ph);
      const r = st.r * (isClimax ? 1.45 : 1.0) * (0.8 + tw * 0.4);
      drawFourPointStar(ctx, sx, sy, r * 1.8, isClimax ? '#FDE047' : `rgba(254, 240, 138, ${0.4 + tw * 0.5})`);
    }

    // Upper-left Starry Night Window
    const symTopW = bridge.getSymSafeWidth(m.winY + 46, 16);
    const spanHalf = Math.min(156, symTopW * 0.46);
    const winW = 104;
    const winH = 86;
    const winX = Math.round(m.cx - spanHalf);
    const winY = m.winY;

    ctx.fillStyle = isClimax ? '#3B1D5E' : '#09122C';
    roundRectPath(ctx, winX, winY, winW, winH, 16);
    ctx.fill();
    ctx.strokeStyle = isClimax ? '#FDE047' : '#6366F1';
    ctx.lineWidth = 3.5;
    ctx.stroke();

    // Crescent Moon -> Golden 07:00 Sunrise Orb!
    const moonX = winX + 40;
    const moonY = winY + 36;
    if (isClimax) {
      ctx.fillStyle = 'rgba(253, 224, 71, 0.28)';
      ctx.beginPath();
      ctx.arc(moonX + 10, moonY, 25 + Math.sin(t * 6) * 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.arc(moonX + 10, moonY, 16, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.arc(moonX, moonY, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#09122C';
      ctx.beginPath();
      ctx.arc(moonX + 6, moonY - 4, 13, 0, Math.PI * 2);
      ctx.fill();
    }

    // Window crossbars & cozy curtains
    ctx.strokeStyle = 'rgba(199, 210, 254, 0.40)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(winX + winW * 0.5, winY + 3);
    ctx.lineTo(winX + winW * 0.5, winY + winH - 3);
    ctx.moveTo(winX + 3, winY + winH * 0.55);
    ctx.lineTo(winX + winW - 3, winY + winH * 0.55);
    ctx.stroke();

    // Upper-right Bedside Digital Neon Clock (`凌晨 03:00` -> `07:00 金光自然醒!`)
    const clkW = 118;
    const clkH = 68;
    const clkX = Math.round(m.cx + spanHalf - clkW);
    const clkY = winY + 10;

    const effProg = isClimax ? 1.0 : clamp(sleepMeter / 100, 0, 0.96);
    const totalMins = 180 + Math.round(effProg * 240); // 03:00 (180m) -> 07:00 (420m)
    const hh = String(Math.floor(totalMins / 60)).padStart(2, '0');
    const mm = String(totalMins % 60).padStart(2, '0');
    const colon = Math.floor(t * 2) % 2 === 0 ? ':' : ' ';

    ctx.fillStyle = '#0F172A';
    roundRectPath(ctx, clkX, clkY, clkW, clkH, 14);
    ctx.fill();
    ctx.strokeStyle = isClimax ? '#FDE047' : STAGE_SPECS[stageLv - 1].accent;
    ctx.lineWidth = 2.6;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = isClimax ? '#FEF08A' : '#94A3B8';
    ctx.font = '800 11px "PingFang SC", system-ui, sans-serif';
    ctx.fillText(isClimax ? '☀️ 金光自然醒!' : '🌙 卧室助眠钟', clkX + clkW * 0.5, clkY + 16);

    ctx.fillStyle = isClimax ? '#FDE047' : '#67E8F9';
    ctx.font = '900 24px "Arial Black", "PingFang SC", system-ui, sans-serif';
    ctx.fillText(`${hh}${colon}${mm}`, clkX + clkW * 0.5, clkY + 44);
  }

  function drawFenceAndHoppingSheep(ctx, m) {
    const fy = m.fenceY;
    const span = Math.min(126, m.bedW * 0.48);

    // Dreamy cloud bank under the moonlit picket fence
    ctx.fillStyle = 'rgba(199, 210, 254, 0.16)';
    ctx.beginPath();
    ctx.ellipse(m.cx, fy + 16, span + 22, 16, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cute white wooden picket fence at center
    ctx.fillStyle = '#E2E8F0';
    roundRectPath(ctx, m.cx - 34, fy - 8, 68, 6, 3);
    ctx.fill();
    roundRectPath(ctx, m.cx - 34, fy + 4, 68, 6, 3);
    ctx.fill();
    for (let p = -24; p <= 24; p += 16) {
      ctx.fillStyle = '#F8FAFC';
      roundRectPath(ctx, m.cx + p - 4.5, fy - 18, 9, 34, 4);
      ctx.fill();
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // Sweet-spot Star Gate above fence (lights up brightly when Sheep reaches SWEET_PHASE!)
    const inSweet = Math.abs(beatPhase - SWEET_PHASE) <= SWEET_WINDOW;
    const gateY = fy - 42;
    ctx.strokeStyle = inSweet ? '#FDE047' : 'rgba(165, 180, 252, 0.42)';
    ctx.lineWidth = inSweet ? 3.5 : 2;
    ctx.beginPath();
    ctx.arc(m.cx, gateY, inSweet ? 25 : 22, 0, Math.PI * 2);
    ctx.stroke();
    drawFourPointStar(ctx, m.cx, gateY - 24, inSweet ? 9 : 6, inSweet ? '#FEF08A' : '#A5B4FC');

    // Parabolic Sheep-Eggy Hop synced so beatPhase === SWEET_PHASE hits center apex `(m.cx, gateY)`!
    const normX = (beatPhase - SWEET_PHASE) / SWEET_PHASE; // -1 at 0, 0 at SWEET_PHASE, +0.31 at 1.0
    const sx = m.cx + clamp(normX, -1.05, 1.05) * span;
    const arcLift = Math.max(0, 1 - normX * normX * 1.15);
    const sy = (fy + 4) - arcLift * 48;
    const spinRot = sheepFlipSpin > 0 ? (1 - sheepFlipSpin) * Math.PI * 2 : normX * 0.22;

    const skin = SHEEP_SKINS[sheepSkinIdx % SHEEP_SKINS.length];
    drawSheepEggy(ctx, assets, sx, sy, 48, skin, spinRot);

    // Cute `#N只羊` mini tag above hopping Sheep-Eggy
    ctx.save();
    ctx.fillStyle = inSweet ? '#FEF08A' : '#E0F2FE';
    ctx.font = '900 11.5px "PingFang SC", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(`🐑 ${sheepCount + 1}只羊`, sx, sy - 27);
    ctx.restore();
  }

  function drawBedAndEggy(ctx, m) {
    const bx = m.bedCx;
    const by = m.bedCy;
    const bw = m.bedW;
    const breath = Math.sin(t * 2.9);
    const squish = Math.sin(quiltSquish * Math.PI);
    const isClimax = stageLv === 5;
    const isFloating = stageLv >= 4;

    // 1. Floor / Cloud Shadow
    ctx.fillStyle = isClimax ? 'rgba(253, 224, 71, 0.22)' : 'rgba(4, 7, 22, 0.48)';
    ctx.beginPath();
    ctx.ellipse(bx, by + 66, bw * 0.52, 18, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2. Plush Cloud Headboard
    ctx.fillStyle = isClimax ? '#B45309' : '#4338CA';
    roundRectPath(ctx, bx - bw * 0.49, by - 84, bw * 0.98, 70, 26);
    ctx.fill();
    ctx.strokeStyle = isClimax ? '#FDE047' : '#A5B4FC';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Decorative cloud ears on headboard
    ctx.fillStyle = isClimax ? '#FDE047' : '#818CF8';
    ctx.beginPath();
    ctx.arc(bx - bw * 0.36, by - 82, 14, 0, Math.PI * 2);
    ctx.arc(bx + bw * 0.36, by - 82, 14, 0, Math.PI * 2);
    ctx.fill();

    // 3. Soft Fluffy Pillow
    ctx.fillStyle = isClimax ? '#FEF9C3' : '#F8FAFC';
    roundRectPath(ctx, bx - bw * 0.34, by - 68, bw * 0.68, 48, 20);
    ctx.fill();
    ctx.strokeStyle = isClimax ? '#FACC15' : '#CBD5E1';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Helper to draw the Cozy Starry Quilted Blanket
    const drawQuilt = () => {
      const qx = 1 + squish * 0.065;
      const qy = 1 - squish * 0.075 + breath * 0.028;
      ctx.save();
      ctx.translate(bx, by + 22);
      ctx.scale(qx, qy);

      ctx.fillStyle = isClimax ? '#D97706' : '#4F46E5';
      roundRectPath(ctx, -bw * 0.5, -34, bw, 86, 28);
      ctx.fill();

      // Folded top collar of blanket
      ctx.fillStyle = isClimax ? '#FDE047' : '#818CF8';
      roundRectPath(ctx, -bw * 0.49, -34, bw * 0.98, 26, 14);
      ctx.fill();

      // Quilt stitching & moon/star motifs
      ctx.fillStyle = isClimax ? 'rgba(255, 251, 235, 0.85)' : 'rgba(254, 240, 138, 0.78)';
      drawFourPointStar(ctx, -bw * 0.27, 14, 8, ctx.fillStyle);
      drawFourPointStar(ctx, 0, 20, 10, ctx.fillStyle);
      drawFourPointStar(ctx, bw * 0.27, 14, 8, ctx.fillStyle);

      ctx.strokeStyle = isClimax ? '#FEF08A' : '#E0E7FF';
      ctx.lineWidth = 2.8;
      roundRectPath(ctx, -bw * 0.5, -34, bw, 86, 28);
      ctx.stroke();
      ctx.restore();
    };

    // 4. Render Eggy according to the 5 Hilarious Sleep Mastery Stages!
    if (snotPopTimer > 0) {
      // Briefly startled awake when an Insomnia Assassin popped the snot bubble!
      const ey = by - 36 + Math.sin(t * 50) * 3;
      drawSprite(ctx, assets.getEggy('red', 'std'), bx, ey, 132, 132);
      // Comic shocked eyes
      for (let s = -1; s <= 1; s += 2) {
        const ex = bx + s * 19;
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(ex, ey - 10, 12.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#EF4444';
        ctx.lineWidth = 2.2;
        ctx.stroke();
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(ex, ey - 10, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      drawQuilt();
    } else if (stageLv === 1) {
      // 第一重 `03:00 瞪眼硬熬期`: Twitching Red Eggy with wide bloodshot insomnia eyes!
      const twitchX = Math.sin(t * 34) * 1.6;
      const ey = by - 36 - squish * 6;
      drawSprite(ctx, assets.getEggy('red', 'std'), bx + twitchX, ey, 132, 132, {
        scaleX: 1 + squish * 0.06,
        scaleY: 1 - squish * 0.05,
      });

      // Dark insomnia eye-bags + wide bulging bloodshot eyes!
      const pupilShift = Math.sin(t * 4.8) * 2.5;
      for (let s = -1; s <= 1; s += 2) {
        const ex = bx + twitchX + s * 19;
        const eyeY = ey - 10;
        // Dark eye-bag crescent
        ctx.strokeStyle = 'rgba(30, 27, 75, 0.72)';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.arc(ex, eyeY + 2, 12, 0.25, Math.PI - 0.25);
        ctx.stroke();

        // Big white eyeball
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(ex, eyeY, 11.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#DC2626';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Tiny red bloodshot squiggles
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.85)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(ex - 9, eyeY - 3);
        ctx.lineTo(ex - 5, eyeY - 1);
        ctx.moveTo(ex + 9, eyeY + 3);
        ctx.lineTo(ex + 5, eyeY + 1);
        ctx.stroke();

        // Twitching pupil
        ctx.fillStyle = '#111827';
        ctx.beginPath();
        ctx.arc(ex + pupilShift, eyeY, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(ex + pupilShift - 1.5, eyeY - 1.5, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
      drawQuilt();
    } else if (stageLv === 2) {
      // 第二重 `4-7-8 呼吸微醺期`: Yellow Eggy with ASMR headphones & droopy blinking sleepy eyelids!
      const ey = by - 36 - squish * 6 + breath * 2.5;
      drawSprite(ctx, assets.getEggy('yellow', 'sit'), bx, ey, 134, 134, {
        scaleX: 1 + squish * 0.06,
        scaleY: 1 - squish * 0.05,
      });
      drawSprite(ctx, assets.getProp('prop_headphones'), bx, ey - 16, 116, 98);

      // Droopy heavy eyelids closing rhythmically
      const lidDrop = 0.58 + 0.35 * (0.5 + 0.5 * Math.sin(t * 2.9));
      for (let s = -1; s <= 1; s += 2) {
        const ex = bx + s * 19;
        const eyeY = ey - 9;
        ctx.fillStyle = '#FDE68A';
        ctx.beginPath();
        ctx.arc(ex, eyeY, 12.5, Math.PI, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(ex - 12.5, eyeY - 1, 25, 11 * lidDrop);
        ctx.strokeStyle = '#78350F';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(ex - 11, eyeY + 9 * lidDrop - 2);
        ctx.quadraticCurveTo(ex, eyeY + 9 * lidDrop + 3, ex + 11, eyeY + 9 * lidDrop - 2);
        ctx.stroke();
      }
      // Small starter snot bubble
      drawSnotBubble(ctx, bx + 22, ey + 6, 10 + breath * 2.5 + squish * 3, t, false);
      drawQuilt();
    } else if (!isFloating) {
      // 第三重 `呼呼鼻涕泡大成`: Quilt first, then official `green_sleep` resting arms on quilt + GIANT inflating Snot Bubble!
      drawQuilt();
      const ey = by - 26 - squish * 7 + breath * 2.8;
      drawSprite(ctx, assets.getEggy('green', 'sleep'), bx, ey, 152, 132, {
        scaleX: 1 + squish * 0.07,
        scaleY: 1 - squish * 0.06,
        shadow: true,
      });
      const snotR = 20 + Math.min(30, combo * 2.1) + breath * 3.5 + squish * 5;
      drawSnotBubble(ctx, bx + 20 + snotR * 0.58, ey + 13 - snotR * 0.22, snotR, t, false);
    } else {
      // 第四重 `梦游御剑骑咸鱼` & 第五重 `睡神成仙 · 黄金美梦暴走!`:
      // Blanket stays tucked below while Eggy levitates above cuddling/riding a giant Golden Salted Fish with orbiting mini Sheep-Eggies!
      drawQuilt();

      const floatY = by - 58 + Math.sin(t * 3.1) * 8 - squish * 7;
      const orbitAng = t * 2.4;

      // Back pass of orbiting mini Sheep-Eggies
      for (let k = 0; k < 2; k++) {
        const ang = orbitAng + k * Math.PI;
        if (Math.sin(ang) < 0) {
          const ox = bx + Math.cos(ang) * 78;
          const oy = floatY + Math.sin(ang) * 20;
          drawSheepEggy(ctx, assets, ox, oy, 34, SHEEP_SKINS[k], Math.cos(ang) * 0.2);
        }
      }

      // Radiant dream aura behind floating Eggy
      ctx.fillStyle = isClimax ? 'rgba(253, 224, 71, 0.24)' : 'rgba(192, 132, 252, 0.22)';
      ctx.beginPath();
      ctx.ellipse(bx, floatY + 10, 82, 42, 0, 0, Math.PI * 2);
      ctx.fill();

      // Flying Golden Salted-Fish Mount (`prop_fish` rotated horizontal like an immortal sword!)
      drawSprite(ctx, assets.getProp('prop_fish'), bx - 4, floatY + 30, 148, 118, {
        rot: 0.54 + Math.sin(t * 3.1) * 0.05,
        shadow: true,
      });

      // Blissfully sleeping Green Eggy riding atop the Salted Fish!
      drawSprite(ctx, assets.getEggy('green', 'sleep'), bx, floatY - 4, 142, 124, {
        scaleX: 1 + squish * 0.07,
        scaleY: 1 - squish * 0.06,
      });

      // Stage 5 Golden Sleep-God Crown!
      if (isClimax) {
        const crY = floatY - 58;
        ctx.fillStyle = '#FDE047';
        ctx.strokeStyle = '#B45309';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(bx - 20, crY + 12);
        ctx.lineTo(bx - 24, crY - 6);
        ctx.lineTo(bx - 9, crY + 3);
        ctx.lineTo(bx, crY - 12);
        ctx.lineTo(bx + 9, crY + 3);
        ctx.lineTo(bx + 24, crY - 6);
        ctx.lineTo(bx + 20, crY + 12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Giant Golden/Iridescent Snot Bubble!
      const snotR = (isClimax ? 28 : 22) + Math.min(26, combo * 1.8) + breath * 3.5 + squish * 5;
      drawSnotBubble(ctx, bx + 18 + snotR * 0.56, floatY + 10 - snotR * 0.2, snotR, t, isClimax);

      // Front pass of orbiting mini Sheep-Eggies
      for (let k = 0; k < 2; k++) {
        const ang = orbitAng + k * Math.PI;
        if (Math.sin(ang) >= 0) {
          const ox = bx + Math.cos(ang) * 78;
          const oy = floatY + Math.sin(ang) * 20;
          drawSheepEggy(ctx, assets, ox, oy, 38, SHEEP_SKINS[k], Math.cos(ang) * 0.2);
        }
      }
    }

    // 5. Golden Breathing Sleep Halo (`哄睡呼吸引导圈`) on Eggy's Quilt (Stages 1–4)
    if (!isClimax) {
      const ringCy = by + 6;
      const targetR = 54;
      const startR = 114;
      const inSweet = Math.abs(beatPhase - SWEET_PHASE) <= SWEET_WINDOW;

      // Fixed glowing Sweet-Spot target ring
      ctx.strokeStyle = inSweet ? '#FDE047' : 'rgba(253, 224, 71, 0.42)';
      ctx.lineWidth = inSweet ? 4.5 : 2.6;
      ctx.beginPath();
      ctx.arc(bx, ringCy, targetR, 0, Math.PI * 2);
      ctx.stroke();

      // Shrinking Breathing Halo synced to SWEET_PHASE
      let haloR;
      let haloAlpha;
      if (beatPhase <= SWEET_PHASE) {
        const p = beatPhase / SWEET_PHASE;
        haloR = startR + (targetR - startR) * p;
        haloAlpha = 0.25 + p * 0.70;
      } else {
        const p = (beatPhase - SWEET_PHASE) / (1 - SWEET_PHASE);
        haloR = targetR * (1 - p * 0.28);
        haloAlpha = (1 - p) * 0.75;
      }

      ctx.save();
      ctx.globalAlpha = clamp(haloAlpha, 0, 1);
      ctx.strokeStyle = inSweet ? '#FEF08A' : '#67E8F9';
      ctx.lineWidth = inSweet ? 4 : 2.6;
      ctx.beginPath();
      ctx.arc(bx, ringCy, haloR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Subtle bed prompt label at bottom of quilt
      drawBadge(
        ctx,
        bx,
        by + 68,
        inSweet ? '✨ 就是现在! 点被子完美哄睡!' : '👆 缩圈重合拍被子 · 冒出刺客直接拍飞!',
        {
          bg: inSweet ? 'rgba(180, 83, 9, 0.92)' : 'rgba(15, 23, 42, 0.82)',
          color: inSweet ? '#FEF08A' : '#E2E8F0',
          border: inSweet ? '#FDE047' : 'rgba(148, 163, 184, 0.45)',
          fontSize: 12,
          padX: 12,
          h: 25,
          maxWidth: Math.min(286, bridge.getSymSafeWidth(by + 68, 14)),
        }
      );
    } else {
      drawBadge(ctx, bx, by + 68, '👑 黄金美梦暴走中! 狂点全屏盲盒爆高分!', {
        bg: 'rgba(180, 83, 9, 0.94)',
        color: '#FEF08A',
        border: '#FDE047',
        fontSize: 13,
        padX: 14,
        h: 28,
        maxWidth: Math.min(296, bridge.getSymSafeWidth(by + 68, 14)),
      });
    }
  }

  function drawHud(ctx, w, m) {
    const curSpec = STAGE_SPECS[stageLv - 1];
    const soundX = Math.min(m.safe.right - 22, bridge.getRightSafeX(m.hudY, 12) - 18);

    // 1. Top-Left Score Badge
    drawBadge(ctx, m.safe.left + 58, m.hudY, `🌙 ${score}`, {
      bg: 'rgba(15, 23, 42, 0.88)',
      color: '#FDE047',
      border: 'rgba(253, 224, 71, 0.55)',
      fontSize: 14,
      h: 28,
      padX: 11,
      maxWidth: 112,
    });

    // 2. Top-Center Stage + Timer Pill
    const centerLeft = m.safe.left + 118;
    const centerRight = soundX - 28;
    const centerCx = (centerLeft + centerRight) * 0.5;
    const centerMaxW = Math.max(128, centerRight - centerLeft - 4);
    const secs = Math.ceil(timeLeft);
    drawBadge(ctx, centerCx, m.hudY, `${curSpec.short} · ${secs}s`, {
      bg: stageLv === 5 ? 'rgba(180, 83, 9, 0.94)' : 'rgba(15, 23, 42, 0.88)',
      color: '#FFFBEB',
      border: curSpec.accent,
      fontSize: 12.5,
      h: 28,
      padX: 10,
      maxWidth: centerMaxW,
    });

    // 3. Top-Right Mute Button
    soundRect = drawSoundButton(ctx, soundX, m.hudY, audio.muted);

    // 4. Sleepiness Mastery Bar (`困意值 0%..100%` + Combo Pill)
    const barMaxW = Math.min(m.safe.width - 12, 344);
    const barX = (w - barMaxW) * 0.5;
    const barH = 12;
    const fillRatio = stageLv === 5 ? 1 : clamp(sleepMeter / 100, 0, 1);

    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    roundRectPath(ctx, barX, m.barY - barH * 0.5, barMaxW, barH, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    if (fillRatio > 0.01) {
      ctx.fillStyle = curSpec.accent;
      roundRectPath(ctx, barX + 1.5, m.barY - barH * 0.5 + 1.5, Math.max(10, (barMaxW - 3) * fillRatio), barH - 3, 5);
      ctx.fill();
    }

    // Milestone notches at 22%, 48%, 76%
    const ticks = [0.22, 0.48, 0.76];
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    for (let i = 0; i < ticks.length; i++) {
      ctx.fillRect(barX + barMaxW * ticks[i], m.barY - barH * 0.5 + 1, 1.5, barH - 2);
    }

    if (combo >= 2) {
      drawBadge(ctx, barX + barMaxW - 44, m.barY + 18, `🔥 ${combo}连哄`, {
        bg: 'rgba(180, 83, 9, 0.90)',
        color: '#FEF08A',
        border: '#FDE047',
        fontSize: 11.5,
        h: 21,
        padX: 8,
        maxWidth: 96,
      });
    }

    // Stage Breakthrough Toast Banner
    if (stageBannerTimer > 0 && stageBannerText) {
      const a = clamp(stageBannerTimer / 0.35, 0, 1);
      ctx.save();
      ctx.globalAlpha = a;
      drawBadge(ctx, m.cx, m.barY + 22, stageBannerText, {
        bg: 'rgba(30, 27, 75, 0.94)',
        color: '#FEF08A',
        border: curSpec.accent,
        fontSize: 13,
        h: 27,
        padX: 13,
        maxWidth: Math.min(312, bridge.getSymSafeWidth(m.barY + 22, 14)),
      });
      ctx.restore();
    }
  }

  function draw(ctx, w, h) {
    viewW = w;
    viewH = h;
    const m = getLayout(w, h);

    // Always start draw(ctx, w, h) with drawCachedBg inside drawBedroomBackdrop!
    drawBedroomBackdrop(ctx, w, h, m);

    ctx.save();
    juice.applyShake(ctx, w, h);

    // Moonlit picket fence & hopping Sheep-Eggy
    drawFenceAndHoppingSheep(ctx, m);

    // Cozy Cloud Bed, 5-Stage Sleeping Eggy, Snot Bubble & Breathing Halo
    drawBedAndEggy(ctx, m);

    // Rising dreamy Zzz bubbles
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < zzzBubbles.length; i++) {
      const z = zzzBubbles[i];
      const a = clamp(z.life / z.maxLife, 0, 1);
      ctx.globalAlpha = a;
      ctx.font = '900 16px "Arial Black", "PingFang SC", system-ui, sans-serif';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.strokeText(z.label, z.x, z.y);
      ctx.fillStyle = z.color;
      ctx.fillText(z.label, z.x, z.y);
    }
    ctx.restore();

    // Stage 5 Floating Dream Blind-Boxes & Golden Zzz Stars
    if (stageLv === 5) {
      for (let i = 0; i < dreamTargets.length; i++) {
        drawDreamTarget(ctx, assets, dreamTargets[i], t);
      }
    }

    // Active Midnight Insomnia Assassins + Meme Labels
    for (let i = 0; i < assassins.length; i++) {
      const a = assassins[i];
      drawAssassinSprite(ctx, assets, a, t);
      if (!a.smacked) {
        drawBadge(ctx, a.x, a.y - 42, a.tag, {
          bg: 'rgba(127, 29, 29, 0.92)',
          color: '#FEF08A',
          border: '#FB7185',
          fontSize: 11.5,
          padX: 9,
          h: 22,
          maxWidth: 136,
        });
      }
    }

    // Giant Golden Salted-Fish Pillow Slap Arcs!
    for (let i = 0; i < fishSlaps.length; i++) {
      const fs = fishSlaps[i];
      const p = 1 - fs.life / fs.maxLife;
      const dir = fs.flip ? -1 : 1;
      const ang = dir * (-1.15 + p * 2.05);
      drawSprite(
        ctx,
        assets.getProp('prop_fish'),
        fs.x - dir * 18 + dir * p * 24,
        fs.y + 10 - Math.sin(p * Math.PI) * 18,
        134,
        134,
        {
          rot: ang,
          flipX: fs.flip,
          alpha: clamp((fs.life / fs.maxLife) * 1.5, 0, 1),
        }
      );
    }

    // First-tap Onboarding Finger Cue right on the Bed / first Assassin!
    if (!hasTappedOnce && phase === 'playing') {
      const firstAssassin = assassins.find((a) => !a.smacked);
      if (firstAssassin) {
        drawFeedFingerCue(ctx, firstAssassin.x, firstAssassin.y + 6, t, '点刺客一巴掌拍飞!');
      } else {
        drawFeedFingerCue(ctx, m.bedCx, m.bedCy + 4, t, '卡点拍被子哄睡蛋仔!');
      }
    }

    ctx.restore();

    // Crisp HUD overlay
    drawHud(ctx, w, m);

    // Hit-sparks, rings, particles & floating callouts
    juice.draw(ctx);

    // End-of-Round Viral Sleep Report Card
    if (phase === 'result') {
      let badge = '🦉 凌晨三点修仙党';
      if (score >= 8800) badge = '👑 国家一级秒睡真神';
      else if (score >= 5600) badge = '🐟 梦游骑咸鱼宗师';
      else if (score >= 2800) badge = '🫧 呼噜鼻涕泡大师';

      resultBtns = drawResultCard(ctx, w, h, {
        title: '🌙 睡觉大法修炼报告',
        scoreText: `哄睡 ${score} 分`,
        badge,
        subtitle: `数羊连击 ${maxCombo} · 拍飞熬夜刺客 ${smackedCount} 个!`,
        img: assets.getEggy('green', 'sleep'),
        accent: '#FFD43B',
        btnLabel: '再睡亿觉!',
      });
    }
  }

  return {
    playable() { return true; },
    layout(w, h) {
      viewW = w;
      viewH = h;
    },
    update,
    pointer,
    draw,
    restart: resetGame,
    cancel() {},
  };
}
