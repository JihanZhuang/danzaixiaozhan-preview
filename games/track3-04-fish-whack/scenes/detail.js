import { createAssetBank } from '../../../shared/assets.js';
import { createAudio } from '../../../shared/audio.js';
import {
  createEndlessGoal,
  createJuice,
  drawBadge,
  drawCachedBg,
  drawCashOutChip,
  drawFeedFingerCue,
  drawResultCard,
  drawSoundButton,
  drawSprite,
  drawZeigarnikBar,
  hitRect,
  roundRectPath,
} from '../../../shared/canvas-ui.js';

const LANTERN_CHARS = ['福', '春', '吉', '旺'];
const POUCH_SURVIVORS = ['gambler', 'coachman', 'dancer', 'magician'];

// Escalating festive artillery weapons: 穿云连弩 -> 双响震天炮 -> 黄金元宝双巨炮 -> 护法咸鱼重炮 -> 紫金祥龙满屏重炮
const WEAPON_TIERS = [
  {
    lv: 1,
    icon: '🧧',
    name: '穿云连弩',
    shortName: '穿云连弩',
    cd: 0.34,
    dmg: 17,
    splashR: 0,
    splashDmg: 0,
    backupScore: 0,
  },
  {
    lv: 2,
    icon: '🧨',
    name: '双响震天炮',
    shortName: '双响震天炮',
    cd: 0.32,
    dmg: 15,
    splashR: 0,
    splashDmg: 0,
    backupScore: 1150,
  },
  {
    lv: 3,
    icon: '🪙',
    name: '黄金元宝双巨炮',
    shortName: '元宝双巨炮',
    cd: 0.32,
    dmg: 24,
    splashR: 52,
    splashDmg: 15,
    backupScore: 2600,
  },
  {
    lv: 4,
    icon: '🐟',
    name: '护法咸鱼重炮',
    shortName: '护法重炮',
    cd: 0.30,
    dmg: 26,
    splashR: 54,
    splashDmg: 16,
    wingCd: 0.58,
    wingDmg: 28,
    backupScore: 4300,
  },
  {
    lv: 5,
    icon: '🐉',
    name: '紫金祥龙满屏重炮',
    shortName: '紫金祥龙炮',
    cd: 0.28,
    dmg: 46,
    flankIngotDmg: 22,
    splashR: 64,
    splashDmg: 22,
    chainProp: true,
    wingCd: 0.54,
    wingDmg: 30,
    backupScore: 6200,
  },
];

// 3 Expressive Full-Presence Nian-Monster Bosses ON STAGE from Second 0!
const NIAN_STAGES = [
  {
    stage: 1,
    icon: '🦁',
    hunterId: 'clown',
    title: '醒狮小丑年兽',
    hp: 260,
    reward: 588,
    size: 116,
    speed: 78,
    fireCd: 2.38,
  },
  {
    stage: 2,
    icon: '🥁',
    hunterId: 'shenzhao',
    title: '震雷沈昭年兽',
    hp: 420,
    reward: 988,
    size: 122,
    speed: 104,
    fireCd: 2.12,
  },
  {
    stage: 3,
    icon: '👑',
    hunterId: 'elephant',
    title: '万福金甲·疯象年兽王',
    hp: 680,
    reward: 1688,
    size: 134,
    speed: 96,
    fireCd: 1.92,
  },
];

function drawGoldIngot(ctx, cx, cy, scale = 1, rot = 0, t = 0) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.scale(scale, scale);

  // Soft warm golden glow
  ctx.fillStyle = 'rgba(253, 224, 71, 0.24)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 23, 15, 0, 0, Math.PI * 2);
  ctx.fill();

  // Raised central golden belly (元宝肚)
  ctx.fillStyle = '#FEF08A';
  ctx.beginPath();
  ctx.ellipse(0, -5, 10, 7.2, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 1.3;
  ctx.stroke();

  // 3D boat-shaped golden hull
  ctx.fillStyle = '#F59E0B';
  ctx.beginPath();
  ctx.moveTo(-19, -4);
  ctx.quadraticCurveTo(-12.5, 10.5, 0, 10.5);
  ctx.quadraticCurveTo(12.5, 10.5, 19, -4);
  ctx.quadraticCurveTo(10.5, 2, 0, 2);
  ctx.quadraticCurveTo(-10.5, 2, -19, -4);
  ctx.closePath();
  ctx.fill();

  // Lower shadow rim
  ctx.fillStyle = '#B45309';
  ctx.beginPath();
  ctx.moveTo(-15.5, 2);
  ctx.quadraticCurveTo(-9.5, 10.5, 0, 10.5);
  ctx.quadraticCurveTo(9.5, 10.5, 15.5, 2);
  ctx.quadraticCurveTo(8, 6.8, 0, 6.8);
  ctx.quadraticCurveTo(-8, 6.8, -15.5, 2);
  ctx.closePath();
  ctx.fill();

  // Upturned gleaming gold wings
  ctx.fillStyle = '#FFD43B';
  ctx.beginPath();
  ctx.moveTo(-20, -5);
  ctx.quadraticCurveTo(-11.5, -9.5, -6.8, -3.8);
  ctx.quadraticCurveTo(0, 0, 6.8, -3.8);
  ctx.quadraticCurveTo(11.5, -9.5, 20, -5);
  ctx.quadraticCurveTo(11.5, 2.8, 0, 2.8);
  ctx.quadraticCurveTo(-11.5, 2.8, -20, -5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#FFFBEB';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Specular glint
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.ellipse(-3, -6.8, 3.4, 1.7, -0.25, 0, Math.PI * 2);
  ctx.fill();

  // 3 Clean golden sparkle motes
  if (t > 0) {
    ctx.fillStyle = '#FFFBEB';
    for (let i = 0; i < 3; i++) {
      const a = t * 6 + i * 2.1;
      const sx = Math.cos(a) * 18;
      const sy = Math.sin(a * 1.3) * 9 + 6;
      ctx.beginPath();
      ctx.arc(sx, sy, 1.9, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

function drawArtilleryProjectile(ctx, b, fishImg, time) {
  ctx.save();
  ctx.translate(b.x, b.y);

  if (b.kind === 'lv1_rocket') {
    // 🧧 迎春穿云箭: Sleek Crimson-Gold Firework Rocket + warm golden spark tail
    ctx.fillStyle = 'rgba(253, 224, 71, 0.35)';
    ctx.beginPath();
    ctx.moveTo(-4.5, 13);
    ctx.lineTo(0, 32 + Math.sin(time * 38) * 4);
    ctx.lineTo(4.5, 13);
    ctx.closePath();
    ctx.fill();

    // 3 warm golden spark trail motes
    ctx.fillStyle = '#FEF08A';
    for (let k = 1; k <= 3; k++) {
      const sy = 15 + k * 6.5;
      const sx = Math.sin(time * 28 + k * 1.9 + b.seed) * 2.6;
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(1.2, 3.6 - k * 0.7), 0, Math.PI * 2);
      ctx.fill();
    }

    // Swept golden stabilizer fins
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.moveTo(-6, 4);
    ctx.lineTo(-12, 14);
    ctx.lineTo(-5, 12);
    ctx.moveTo(6, 4);
    ctx.lineTo(12, 14);
    ctx.lineTo(5, 12);
    ctx.closePath();
    ctx.fill();

    // Crimson-lacquer rocket fuselage
    ctx.fillStyle = '#DC2626';
    roundRectPath(ctx, -6, -11, 12, 24, 4);
    ctx.fill();
    ctx.strokeStyle = '#FFD43B';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Twin golden decorative bands
    ctx.fillStyle = '#FDE047';
    ctx.fillRect(-5.5, -4, 11, 3);
    ctx.fillRect(-5.5, 4, 11, 3);

    // Conical gleaming gold warhead
    ctx.fillStyle = '#FFD43B';
    ctx.beginPath();
    ctx.moveTo(0, -23);
    ctx.lineTo(8, -10);
    ctx.lineTo(-8, -10);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#FFFBEB';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  } else if (b.kind === 'lv2_cracker') {
    // 🧨 双响震天炮: Chunky Red-Gold octagonal firecracker shell with glowing fuse
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, 13);
    ctx.quadraticCurveTo(4 * Math.sin(time * 26 + b.seed), 19, 0, 24);
    ctx.stroke();

    ctx.fillStyle = '#FFFBEB';
    ctx.beginPath();
    ctx.arc(0, 24, 3.2 + Math.sin(time * 32 + b.seed) * 0.9, 0, Math.PI * 2);
    ctx.fill();

    // Chunky crimson octagonal drum shell
    ctx.fillStyle = '#DC2626';
    roundRectPath(ctx, -7.5, -13, 15, 26, 4.5);
    ctx.fill();
    ctx.strokeStyle = '#FFD43B';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Top & bottom embossed gold caps
    ctx.fillStyle = '#F59E0B';
    roundRectPath(ctx, -8, -14, 16, 5, 2.5);
    ctx.fill();
    roundRectPath(ctx, -8, 9, 16, 5, 2.5);
    ctx.fill();

    // Golden diamond emblem
    ctx.save();
    ctx.rotate(Math.PI * 0.25);
    ctx.fillStyle = '#FEF08A';
    ctx.fillRect(-4, -4, 8, 8);
    ctx.restore();
  } else if (b.kind === 'lv3_ingot') {
    // 🪙 招财金元宝巨炮: Gleaming 3D Giant Golden Ingot
    const tilt = Math.sin(b.age * 11 + b.seed) * 0.16;
    drawGoldIngot(ctx, 0, 0, 1.02, tilt, time);
  } else if (b.kind === 'wing_fish') {
    // 🐟 护法咸鱼飞弹: Crisp spinning prop_fish missile with golden wind-cutter arc
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.72)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, 18, b.rot - 0.9, b.rot + 0.9);
    ctx.stroke();
    if (fishImg) {
      drawSprite(ctx, fishImg, 0, 0, 38, 38, { rot: b.rot });
    } else {
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (b.kind === 'lv5_dragon') {
    // 🐉 紫金祥龙满屏重炮: Majestic Royal Purple-Gold Dragon Emblem Shell
    for (const s of [-1, 1]) {
      ctx.strokeStyle = s > 0 ? '#FACC15' : '#E879F9';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(s * 5, 14);
      ctx.quadraticCurveTo(s * (11 + Math.sin(time * 24 + s) * 4), 24, s * 4, 34);
      ctx.stroke();
    }
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(0, 18, 5.5, 0, Math.PI * 2);
    ctx.fill();

    // Sweeping golden dragon whisker-wings
    for (const s of [-1, 1]) {
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.moveTo(s * 8, -4);
      ctx.quadraticCurveTo(s * 19, -1, s * 16, 11);
      ctx.quadraticCurveTo(s * 10, 7, s * 8, 9);
      ctx.closePath();
      ctx.fill();
    }

    // Royal Purple-Gold Dragon Shell Body
    ctx.fillStyle = '#7E22CE';
    roundRectPath(ctx, -9.5, -14, 19, 28, 7);
    ctx.fill();
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Imperial Golden Dragon Crest Crown Tip
    ctx.fillStyle = '#FFD43B';
    ctx.beginPath();
    ctx.moveTo(0, -26);
    ctx.lineTo(10, -12);
    ctx.lineTo(4, -14);
    ctx.lineTo(0, -9);
    ctx.lineTo(-4, -14);
    ctx.lineTo(-10, -12);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#FFFBEB';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Glowing Golden Dragon Pearl Core
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(0, 0, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#581C87';
    ctx.font = '900 8.5px "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('龙', 0, 0.5);
  }

  ctx.restore();
}

function drawHangingPalaceLantern(ctx, x, topY, ropeLen, r, charText, swayAngle) {
  ctx.save();
  ctx.translate(x, topY);
  ctx.rotate(swayAngle);

  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, ropeLen);
  ctx.stroke();

  const cy = ropeLen + r * 0.9;

  ctx.fillStyle = 'rgba(251, 191, 36, 0.18)';
  ctx.beginPath();
  ctx.arc(0, cy, r * 1.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#DC2626';
  ctx.beginPath();
  ctx.ellipse(0, cy, r * 1.06, r * 0.9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FFD43B';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#F59E0B';
  roundRectPath(ctx, -r * 0.48, cy - r, r * 0.96, 3.8, 1.8);
  ctx.fill();
  roundRectPath(ctx, -r * 0.44, cy + r * 0.8, r * 0.88, 3.8, 1.8);
  ctx.fill();

  ctx.fillStyle = '#FEF08A';
  ctx.font = `900 ${Math.max(9, Math.round(r * 0.82))}px "PingFang SC", "Microsoft YaHei", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(charText, 0, cy + 0.5);

  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 1.4;
  const tTop = cy + r * 0.96;
  for (const tx of [-2, 0, 2]) {
    ctx.beginPath();
    ctx.moveTo(tx * 0.5, tTop);
    ctx.lineTo(tx + swayAngle * 9, tTop + r * 0.68);
    ctx.stroke();
  }

  ctx.restore();
}

function drawTemplePalaceStage(ctx, w, h, safe, eavesY, floorY, time) {
  // Subtle warm bokeh festival lights in night sky (opaque hex + globalAlpha!)
  ctx.save();
  ctx.fillStyle = '#FDE047';
  ctx.globalAlpha = 0.075;
  for (let i = 0; i < 8; i++) {
    const bx = ((i * 59 + 24) % (w - 32)) + 16;
    const by = eavesY + 46 + ((i * 67) % Math.max(120, floorY - eavesY - 100));
    ctx.beginPath();
    ctx.arc(bx, by + Math.sin(time * 1.3 + i) * 6, 11 + (i % 3) * 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Subtle distant layered temple-fair pagoda roof silhouettes
  const pBaseY = floorY - 10;
  ctx.fillStyle = '#25050F';
  ctx.beginPath();
  ctx.moveTo(14, pBaseY);
  ctx.lineTo(36, pBaseY - 62);
  ctx.quadraticCurveTo(88, pBaseY - 82, 140, pBaseY - 58);
  ctx.lineTo(156, pBaseY);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(w - 156, pBaseY);
  ctx.lineTo(w - 140, pBaseY - 58);
  ctx.quadraticCurveTo(w - 88, pBaseY - 82, w - 36, pBaseY - 62);
  ctx.lineTo(w - 14, pBaseY);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#2E0713';
  ctx.beginPath();
  ctx.moveTo(w * 0.5 - 118, pBaseY);
  ctx.lineTo(w * 0.5 - 94, pBaseY - 84);
  ctx.quadraticCurveTo(w * 0.5, pBaseY - 112, w * 0.5 + 94, pBaseY - 84);
  ctx.lineTo(w * 0.5 + 118, pBaseY);
  ctx.closePath();
  ctx.fill();

  // Warm lit distant temple windows
  ctx.fillStyle = 'rgba(245, 158, 11, 0.22)';
  ctx.fillRect(w * 0.5 - 18, pBaseY - 56, 10, 14);
  ctx.fillRect(w * 0.5 + 8, pBaseY - 56, 10, 14);

  // Side Vermilion Temple Pillars (朱红楹柱)
  ctx.fillStyle = '#5C0712';
  ctx.fillRect(0, 0, 7, floorY);
  ctx.fillRect(w - 7, 0, 7, floorY);
  ctx.fillStyle = '#D97706';
  ctx.fillRect(7, eavesY, 1.4, floorY - eavesY);
  ctx.fillRect(w - 8.4, eavesY, 1.4, floorY - eavesY);

  // 2. Top Ornate Red-Lacquer Palace Eaves (朱红飞檐斗拱) right below top HUD
  ctx.fillStyle = '#2B040A';
  ctx.fillRect(0, 0, w, eavesY);

  ctx.fillStyle = '#7F0A17';
  ctx.fillRect(0, eavesY - 9, w, 9);
  ctx.fillStyle = '#B91C1C';
  ctx.fillRect(0, eavesY - 7, w, 5);

  ctx.fillStyle = '#F59E0B';
  for (let x = 12; x < w; x += 26) {
    ctx.fillRect(x, eavesY - 6, 9, 3.5);
  }

  // Semicircular golden glazed roof tiles (琉璃瓦当)
  const tileW = 20;
  for (let x = 0; x < w + tileW; x += tileW) {
    ctx.fillStyle = '#D97706';
    ctx.beginPath();
    ctx.arc(x + tileW * 0.5, eavesY, tileW * 0.5, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.arc(x + tileW * 0.5, eavesY, tileW * 0.26, 0, Math.PI);
    ctx.fill();
  }

  ctx.strokeStyle = '#FEF08A';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, eavesY);
  ctx.lineTo(w, eavesY);
  ctx.stroke();

  // Warm golden festival string-light garland
  const spans = 3;
  const spanW = w / spans;
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.42)';
  ctx.lineWidth = 1.2;
  for (let s = 0; s < spans; s++) {
    const sx0 = s * spanW;
    const sx1 = sx0 + spanW;
    ctx.beginPath();
    ctx.moveTo(sx0, eavesY + 2);
    ctx.quadraticCurveTo((sx0 + sx1) * 0.5, eavesY + 16, sx1, eavesY + 2);
    ctx.stroke();
    for (let b = 1; b <= 3; b++) {
      const u = b / 4;
      const bx = sx0 + spanW * u;
      const by = eavesY + 2 + 4 * u * (1 - u) * 12;
      const glow = 0.6 + 0.4 * Math.sin(time * 4.4 + s * 1.6 + b);
      ctx.fillStyle = `rgba(254, 240, 138, ${glow})`;
      ctx.beginPath();
      ctx.arc(bx, by, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 4 Gently Swaying Golden-Tassel Red Palace Lanterns (福 / 春 / 吉 / 旺) framing the center Boss Plaque
  const lanterns = [
    { x: 22, rope: 12, r: 12.5, ch: LANTERN_CHARS[0], ph: 0 },
    { x: 53, rope: 6, r: 10.5, ch: LANTERN_CHARS[1], ph: 1.1 },
    { x: w - 53, rope: 6, r: 10.5, ch: LANTERN_CHARS[2], ph: 2.2 },
    { x: w - 22, rope: 12, r: 12.5, ch: LANTERN_CHARS[3], ph: 3.3 },
  ];
  for (let i = 0; i < lanterns.length; i++) {
    const l = lanterns[i];
    drawHangingPalaceLantern(ctx, l.x, eavesY + 2, l.rope, l.r, l.ch, Math.sin(time * 2.3 + l.ph) * 0.08);
  }

  // 3. Bottom Festive Wooden Temple Stage Rail (雕花朱漆栏杆 + 祥云地毯)
  ctx.fillStyle = '#3F050E';
  ctx.fillRect(0, floorY, w, h - floorY);
  ctx.fillStyle = '#680918';
  ctx.fillRect(0, floorY, w, 24);

  const railTop = floorY - 10;
  ctx.fillStyle = '#7F0A17';
  ctx.fillRect(0, railTop, w, 10);
  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(0, railTop);
  ctx.lineTo(w, railTop);
  ctx.moveTo(0, floorY);
  ctx.lineTo(w, floorY);
  ctx.stroke();

  // Carved wooden posts with golden lotus finials
  for (let x = 20; x < w; x += 60) {
    ctx.fillStyle = '#991B1B';
    ctx.fillRect(x - 3.5, railTop - 6, 7, 16);
    ctx.fillStyle = '#FFD43B';
    ctx.beginPath();
    ctx.arc(x, railTop - 7.5, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Auspicious cloud medallions along carpet
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.28)';
  ctx.lineWidth = 1.4;
  for (let x = 34; x < w - 20; x += 74) {
    ctx.beginPath();
    ctx.arc(x, floorY + 12, 5, Math.PI * 0.85, Math.PI * 2.15);
    ctx.arc(x + 9, floorY + 12, 4.2, Math.PI * 0.9, Math.PI * 2.1);
    ctx.stroke();
  }

  // Subtle track rail prompt below the chariot
  ctx.fillStyle = 'rgba(254, 240, 138, 0.62)';
  ctx.font = '700 11.5px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('◀ 左右滑动醒狮花车 · 轰年兽躲火球 ▶', w * 0.5, Math.min(h - 10, floorY + 34));
}

function drawBossPlaqueBar(ctx, w, topY, boss) {
  if (!boss) return;
  const maxPlaqueW = Math.max(186, Math.min(236, w - 144));
  const px = w * 0.5 - maxPlaqueW * 0.5;
  const py = topY;
  const ph = 29;

  ctx.save();
  // Ornate Palace Plaque Backing
  ctx.fillStyle = 'rgba(36, 4, 10, 0.92)';
  roundRectPath(ctx, px, py, maxPlaqueW, ph, 9);
  ctx.fill();
  ctx.strokeStyle = boss.stunTimer > 0 ? '#FDE047' : '#D97706';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Endless Nian-Boss Counter Line
  const bossNum = boss.bossNum || 1;
  const stageTag = `${boss.icon} 第${bossNum}头 · ${boss.title}`;
  const fullTitle = boss.stunTimer > 0 ? `😵 破防1.5× · 第${bossNum}头${boss.title}` : stageTag;

  ctx.fillStyle = boss.stunTimer > 0 ? '#FEF08A' : '#FFF3BF';
  ctx.font = '800 11px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(fullTitle, w * 0.5, py + 9.5, maxPlaqueW - 16);

  // Segmented HP Progress Bar
  const barW = maxPlaqueW - 20;
  const barH = 7;
  const barX = px + 10;
  const barY = py + 18;

  ctx.fillStyle = '#2A050D';
  roundRectPath(ctx, barX, barY, barW, barH, 3.5);
  ctx.fill();

  const ratio = Math.max(0, Math.min(1, boss.hp / boss.maxHp));
  if (ratio > 0) {
    ctx.fillStyle = boss.stunTimer > 0 ? '#FDE047' : (boss.stage === 3 ? '#F59E0B' : '#EF233C');
    roundRectPath(ctx, barX, barY, Math.max(6, barW * ratio), barH, 3.5);
    ctx.fill();
  }

  // Clean segment ticks (especially 25% treasure thresholds on Stage 3!)
  ctx.strokeStyle = 'rgba(36, 4, 10, 0.65)';
  ctx.lineWidth = 1;
  for (let s = 1; s <= 3; s++) {
    const tx = barX + (barW * s) / 4;
    ctx.beginPath();
    ctx.moveTo(tx, barY);
    ctx.lineTo(tx, barY + barH);
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(255, 212, 59, 0.65)';
  ctx.lineWidth = 1;
  roundRectPath(ctx, barX, barY, barW, barH, 3.5);
  ctx.stroke();

  ctx.restore();
}

function drawNianBoss(ctx, boss, hunterImg, time) {
  const sq = boss.squash > 0 ? Math.sin(boss.squash * Math.PI) * 0.17 : 0;
  ctx.save();
  ctx.translate(boss.x, boss.y);

  // Soft Festive Presence Halo
  ctx.fillStyle = boss.stunTimer > 0 ? 'rgba(253, 224, 71, 0.24)' : 'rgba(239, 35, 60, 0.20)';
  ctx.beginPath();
  ctx.arc(0, 2, boss.size * 0.56, 0, Math.PI * 2);
  ctx.fill();

  ctx.scale(1 + sq, 1 - sq * 0.82);

  // Stage-Specific Festive Back Regalia
  if (boss.stage === 1) {
    // Stage 1: Ruffled Crimson-Gold Lion Mane Collar
    const petals = 8;
    for (let i = 0; i < petals; i++) {
      const a = (i / petals) * Math.PI * 2;
      const rx = Math.cos(a) * (boss.size * 0.37);
      const ry = Math.sin(a) * (boss.size * 0.31) + 4;
      ctx.fillStyle = i % 2 === 0 ? '#DC2626' : '#B91C1C';
      ctx.beginPath();
      ctx.arc(rx, ry, 13.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  } else if (boss.stage === 2) {
    // Stage 2: Rotating Thunder-Drum Ring + Twin Golden Shoulder Pauldrons
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, boss.size * 0.44, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const a = time * 1.8 + (i * Math.PI) / 3;
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(Math.cos(a) * boss.size * 0.44, Math.sin(a) * boss.size * 0.44, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const s of [-1, 1]) {
      ctx.fillStyle = '#D97706';
      roundRectPath(ctx, s * 42 - 13, -4, 26, 18, 7);
      ctx.fill();
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  } else {
    // Stage 3: Royal Imperial Gold Mantle & Crimson-Gold Lion Mane
    const petals = 10;
    for (let i = 0; i < petals; i++) {
      const a = (i / petals) * Math.PI * 2;
      const rx = Math.cos(a) * (boss.size * 0.39);
      const ry = Math.sin(a) * (boss.size * 0.33) + 4;
      ctx.fillStyle = i % 2 === 0 ? '#D97706' : '#B91C1C';
      ctx.beginPath();
      ctx.arc(rx, ry, 15.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }
  }

  // Official Hunter Sprite
  drawSprite(ctx, hunterImg, 0, 4, boss.size, boss.size, { shadow: true });

  // Stage-Specific Festive Crown & Horns
  const crownY = -boss.size * 0.37;
  if (boss.stage === 1) {
    // 3D-shaded Golden Nian Lion Horns + Fluffy White Brow Pom-Poms
    for (const s of [-1, 1]) {
      ctx.save();
      ctx.scale(s, 1);
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.moveTo(10, crownY + 5);
      ctx.quadraticCurveTo(33, crownY - 6, 36, crownY - 26);
      ctx.quadraticCurveTo(20, crownY - 16, 20, crownY + 7);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.moveTo(13, crownY + 2);
      ctx.quadraticCurveTo(29, crownY - 6, 33, crownY - 22);
      ctx.quadraticCurveTo(21, crownY - 13, 19, crownY + 3);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#92400E';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // White Lion Pom-Pom
      ctx.fillStyle = '#FFFBEB';
      ctx.beginPath();
      ctx.arc(12, crownY + 7, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#EF233C';
    ctx.beginPath();
    ctx.arc(0, crownY + 4, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFD43B';
    ctx.lineWidth = 1.8;
    ctx.stroke();
  } else if (boss.stage === 2) {
    // Twin Flaming Nian Antlers
    for (const s of [-1, 1]) {
      ctx.save();
      ctx.scale(s, 1);
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.moveTo(11, crownY + 5);
      ctx.quadraticCurveTo(36, crownY - 8, 41, crownY - 30);
      ctx.lineTo(28, crownY - 18);
      ctx.lineTo(27, crownY - 29);
      ctx.quadraticCurveTo(18, crownY - 14, 19, crownY + 6);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Flickering flame tip
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(40, crownY - 30 + Math.sin(time * 24 + s) * 2, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#FFD43B';
    roundRectPath(ctx, -14, crownY - 2, 28, 11, 5);
    ctx.fill();
    ctx.fillStyle = '#B91C1C';
    ctx.beginPath();
    ctx.arc(0, crownY + 3.5, 4.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Royal Imperial Gold Nian Crown + Swinging Emerald-Jade Tassels
    for (const s of [-1, 1]) {
      ctx.save();
      ctx.scale(s, 1);
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.moveTo(12, crownY + 6);
      ctx.quadraticCurveTo(42, crownY - 6, 45, crownY - 31);
      ctx.quadraticCurveTo(25, crownY - 20, 23, crownY + 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.moveTo(15, crownY + 3);
      ctx.quadraticCurveTo(36, crownY - 7, 42, crownY - 26);
      ctx.quadraticCurveTo(27, crownY - 15, 22, crownY + 4);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#92400E';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Jade Tassel
      const sw = Math.sin(time * 3.8 + s) * 3.5;
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(27, crownY + 8);
      ctx.lineTo(29 + sw, crownY + 30);
      ctx.stroke();
      ctx.fillStyle = '#10B981';
      ctx.beginPath();
      ctx.arc(28 + sw * 0.6, crownY + 20, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#6EE7B7';
      ctx.beginPath();
      ctx.arc(29 + sw, crownY + 30, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.fillStyle = '#FFD43B';
    roundRectPath(ctx, -22, crownY - 6, 44, 15, 6);
    ctx.fill();
    ctx.strokeStyle = '#92400E';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.fillStyle = '#EF233C';
    ctx.beginPath();
    ctx.arc(0, crownY + 1.5, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp Hit Flash
  if (boss.flash > 0) {
    ctx.fillStyle = `rgba(255, 251, 235, ${Math.min(0.56, boss.flash * 0.56)})`;
    ctx.beginPath();
    ctx.arc(0, 2, boss.r + 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Orbiting Golden Dizzy Stars when Stunned by Temple Gong!
  if (boss.stunTimer > 0) {
    for (let i = 0; i < 3; i++) {
      const a = time * 5.6 + (i * Math.PI * 2) / 3;
      const sx = Math.cos(a) * 38;
      const sy = crownY - 14 + Math.sin(a) * 7;
      ctx.fillStyle = '#FDE047';
      ctx.font = '900 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('★', sx, sy);
    }
  }

  ctx.restore();

  if (boss.stunTimer > 0) {
    drawBadge(ctx, boss.x, boss.y + boss.r + 12, `😵 震晕破防 ${boss.stunTimer.toFixed(1)}s (1.5×伤)`, {
      bg: 'rgba(180, 83, 9, 0.92)',
      color: '#FFFBEB',
      border: '#FDE047',
      fontSize: 11.5,
      padX: 9,
      h: 21,
    });
  }
}

function drawStageProp(ctx, p, assets, time) {
  const sq = p.squash > 0 ? Math.sin(p.squash * Math.PI) * 0.16 : 0;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(1 + sq, 1 - sq * 0.82);

  if (p.kind === 'gong') {
    // 1) 🥁 迎春震天大铜锣 (Golden Temple Gong — 3 hits -> Stuns Boss + 75 AoE!)
    const vibX = p.squash > 0 ? Math.sin(time * 62) * 3 : 0;
    ctx.translate(vibX, 0);

    // Vermilion wooden stand
    ctx.fillStyle = '#7F0A17';
    ctx.fillRect(-23, -27, 5, 52);
    ctx.fillRect(18, -27, 5, 52);
    roundRectPath(ctx, -28, -31, 56, 7, 3.5);
    ctx.fill();
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Hanging cords
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-10, -24);
    ctx.lineTo(-7, -14);
    ctx.moveTo(10, -24);
    ctx.lineTo(7, -14);
    ctx.stroke();

    // Gleaming 3D Bronze-Gold Gong Disc
    ctx.fillStyle = '#B45309';
    ctx.beginPath();
    ctx.arc(0, 2, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(0, 2, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFFBEB';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 2, 13, -Math.PI * 0.78, -Math.PI * 0.22);
    ctx.stroke();

    // Center crimson-gold boss
    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.arc(0, 2, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.fillStyle = '#FFFBEB';
    ctx.font = '900 9.5px "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('锣', 0, 2.5);

    // 3 Hit-pip jewels on top beam
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i < p.hp ? '#FDE047' : 'rgba(24, 6, 10, 0.8)';
      ctx.beginPath();
      ctx.arc((i - 1) * 10, -27.5, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFBEB';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Compact label under stand
    ctx.fillStyle = '#FEF08A';
    ctx.font = '800 10px "PingFang SC", sans-serif';
    ctx.fillText(`震晕锣 ${p.hp}/3`, 0, 30);
  } else if (p.kind === 'barrel') {
    // 2) 🧨 连环爆竹桶 (Crimson-Gold Firecracker Barrel — 2 hits -> 90 Blast to Boss!)
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -19);
    ctx.quadraticCurveTo(5, -27, 2, -31);
    ctx.stroke();

    ctx.fillStyle = '#FFFBEB';
    ctx.beginPath();
    ctx.arc(2, -31, 3.4 + Math.sin(time * 28 + p.seed) * 1.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = p.hp === 1 ? '#EA580C' : '#DC2626';
    roundRectPath(ctx, -16, -19, 32, 38, 7);
    ctx.fill();
    ctx.strokeStyle = '#FFD43B';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(-16, -11, 32, 4.2);
    ctx.fillRect(-16, 7, 32, 4.2);

    ctx.save();
    ctx.rotate(Math.PI * 0.25);
    ctx.fillStyle = '#FEF08A';
    ctx.fillRect(-7.5, -7.5, 15, 15);
    ctx.restore();

    ctx.fillStyle = '#7F0A17';
    ctx.font = '900 10px "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('爆', 0, 0.5);

    // 2 Hit pips
    for (let i = 0; i < 2; i++) {
      ctx.fillStyle = i < p.hp ? '#FDE047' : 'rgba(24, 6, 10, 0.8)';
      ctx.beginPath();
      ctx.arc((i - 0.5) * 9, 25, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (p.kind === 'lantern') {
    // 3) 🏮 招财走马红灯笼 (Floating Blessing Lantern — 2 hits -> 🔥 升阶神火!)
    ctx.fillStyle = 'rgba(253, 224, 71, 0.20)';
    ctx.beginPath();
    ctx.arc(0, 0, 27, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.ellipse(0, 0, 19, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFD43B';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(127, 10, 23, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 9.5, 16.5, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#F59E0B';
    roundRectPath(ctx, -9, -19, 18, 4.5, 2);
    ctx.fill();
    roundRectPath(ctx, -8.5, 15, 17, 4.5, 2);
    ctx.fill();

    ctx.fillStyle = '#FEF08A';
    ctx.font = '900 12.5px "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🔥', 0, 0.5);

    // Golden tassel + 2 hit pips
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, 19.5);
    ctx.lineTo(Math.sin(time * 4 + p.seed) * 3, 28);
    ctx.stroke();

    for (let i = 0; i < 2; i++) {
      ctx.fillStyle = i < p.hp ? '#FDE047' : 'rgba(24, 6, 10, 0.8)';
      ctx.beginPath();
      ctx.arc((i - 0.5) * 9, -24, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (p.kind === 'pouch') {
    // 4) 🧧 幸运盲盒福袋伞 (Parachuting Survivor Lucky Pouch — 1 hit -> +1❤️ or +188!)
    const sway = Math.sin(time * 3.6 + p.seed) * 0.12;
    ctx.rotate(sway);

    // Silk parachute canopy
    ctx.fillStyle = '#EF233C';
    ctx.beginPath();
    ctx.arc(0, -14, 20, Math.PI, Math.PI * 2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#FFD43B';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Suspension cords
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.78)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-17, -14);
    ctx.lineTo(-5, 4);
    ctx.moveTo(17, -14);
    ctx.lineTo(5, 4);
    ctx.stroke();

    // Cute Survivor Passenger
    drawSprite(ctx, assets.getSurvivor(p.survivorId), 0, 8, 34, 34);

    // Mini crimson-gold '福' badge
    ctx.fillStyle = '#DC2626';
    roundRectPath(ctx, 5, 8, 13, 14, 3.5);
    ctx.fill();
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#FEF08A';
    ctx.font = '900 8.5px "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('福', 11.5, 15.5);
  }

  if (p.flash > 0) {
    ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.6, p.flash * 0.6)})`;
    ctx.beginPath();
    ctx.arc(0, 0, p.r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawUpgradeFireToken(ctx, tok, time) {
  ctx.save();
  ctx.translate(tok.x, tok.y);
  const pulse = 1 + Math.sin(time * 9) * 0.07;
  ctx.scale(pulse, pulse);

  ctx.fillStyle = 'rgba(251, 146, 60, 0.30)';
  ctx.beginPath();
  ctx.arc(0, 0, 25, 0, Math.PI * 2);
  ctx.fill();

  // Golden Lotus Emblem Disc
  ctx.fillStyle = '#B91C1C';
  ctx.beginPath();
  ctx.arc(0, 0, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FDE047';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Sacred Flame Shape
  ctx.fillStyle = '#F97316';
  ctx.beginPath();
  ctx.moveTo(0, -11);
  ctx.quadraticCurveTo(10, -2, 7, 7);
  ctx.quadraticCurveTo(0, 12, -7, 7);
  ctx.quadraticCurveTo(-10, -2, 0, -11);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#FEF08A';
  ctx.beginPath();
  ctx.moveTo(0, -6);
  ctx.quadraticCurveTo(5, 0, 3.5, 6);
  ctx.quadraticCurveTo(0, 9, -3.5, 6);
  ctx.quadraticCurveTo(-5, 0, 0, -6);
  ctx.closePath();
  ctx.fill();

  drawBadge(ctx, 0, -24, tok.atMax ? '⚡ 祥龙狂暴' : '🔥 升阶神火', {
    bg: 'rgba(36, 4, 10, 0.90)',
    color: '#FEF08A',
    border: '#FFD43B',
    fontSize: 10.5,
    padX: 7,
    h: 18,
  });

  ctx.restore();
}

function drawWarningCarpet(ctx, lane, cartY, floorY, w, time) {
  const prog = 1 - Math.max(0, lane.timer / lane.maxTimer);
  const halfW = 26; // Crisp 52px-wide translucent crimson-gold warning carpet
  const pulse = 0.55 + 0.45 * Math.abs(Math.sin(time * 20));

  ctx.save();
  ctx.fillStyle = `rgba(220, 38, 38, ${0.14 + prog * 0.16})`;
  ctx.fillRect(lane.x - halfW, lane.originY, halfW * 2, floorY - lane.originY);

  // Golden-crimson side border rails
  ctx.strokeStyle = `rgba(253, 224, 71, ${0.45 + pulse * 0.42})`;
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(lane.x - halfW, lane.originY);
  ctx.lineTo(lane.x - halfW, floorY);
  ctx.moveTo(lane.x + halfW, lane.originY);
  ctx.lineTo(lane.x + halfW, floorY);
  ctx.stroke();
  ctx.setLineDash([]);

  // Clean scrolling downward chevrons
  const spanH = Math.max(90, floorY - lane.originY - 36);
  ctx.strokeStyle = `rgba(254, 240, 138, ${0.45 + pulse * 0.4})`;
  ctx.lineWidth = 2.2;
  for (let k = 0; k < 3; k++) {
    const cy = lane.originY + 26 + ((time * 230 + (k * spanH) / 3) % spanH);
    ctx.beginPath();
    ctx.moveTo(lane.x - 10, cy - 6);
    ctx.lineTo(lane.x, cy + 3);
    ctx.lineTo(lane.x + 10, cy - 6);
    ctx.stroke();
  }

  // Lock-on reticle on stage track
  const targetY = cartY - 10;
  ctx.strokeStyle = '#FF595E';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(lane.x, targetY, 27 - prog * 7, 0, Math.PI * 2);
  ctx.stroke();

  const bx = Math.max(68, Math.min(w - 68, lane.x));
  drawBadge(ctx, bx, cartY - 82, '⚠️ 火绣球来袭!', {
    bg: 'rgba(153, 27, 27, 0.94)',
    color: '#FEF08A',
    border: '#FFD43B',
    fontSize: 12,
    padX: 9,
    h: 22,
  });

  ctx.restore();
}

function drawFireEmbroideredBall(ctx, ball, time) {
  ctx.save();
  ctx.translate(ball.x, ball.y);

  // Upward roaring flame ribbon
  const wag = Math.sin(time * 32) * 4;
  ctx.fillStyle = 'rgba(249, 115, 22, 0.58)';
  ctx.beginPath();
  ctx.moveTo(-ball.r * 0.85, 0);
  ctx.quadraticCurveTo(-ball.r * 0.5, -34, wag, -56);
  ctx.quadraticCurveTo(ball.r * 0.5, -34, ball.r * 0.85, 0);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(254, 240, 138, 0.80)';
  ctx.beginPath();
  ctx.moveTo(-ball.r * 0.5, 0);
  ctx.quadraticCurveTo(0, -24, wag * 0.6, -36);
  ctx.quadraticCurveTo(ball.r * 0.5, -18, ball.r * 0.5, 0);
  ctx.closePath();
  ctx.fill();

  // Ornate Crimson-Gold Embroidered Fireball (年兽烈焰火绣球)
  ctx.rotate(ball.rot);
  ctx.fillStyle = '#DC2626';
  ctx.beginPath();
  ctx.arc(0, 0, ball.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FDE047';
  ctx.lineWidth = 2.6;
  ctx.stroke();

  // Crossed golden filigree bands of an embroidered Lion-Ball (绣球纹)
  ctx.strokeStyle = '#FEF08A';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(0, 0, ball.r * 0.88, ball.r * 0.38, 0, 0, Math.PI * 2);
  ctx.ellipse(0, 0, ball.r * 0.38, ball.r * 0.88, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#FFFBEB';
  ctx.beginPath();
  ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawLionChariot(ctx, cart, cartY, fireLv, overclockTier, dragonFury, invulnTimer, assets, w, time) {
  const pinkEggy = assets.getEggy('pink', 'pose');
  const blueEggy = assets.getEggy('blue', 'pose');
  const redEggy = assets.getEggy('red', 'pose');

  // Lv.4 & Lv.5 Flanking Wingmen (蛋小粉 & 蛋小蓝) on Auspicious-Cloud Turrets
  if (fireLv >= 4) {
    const lx = Math.max(24, cart.x - 52);
    const rx = Math.min(w - 24, cart.x + 52);
    const sides = [
      { x: lx, img: pinkEggy, rec: cart.leftWingRec, ph: 0 },
      { x: rx, img: blueEggy, rec: cart.rightWingRec, ph: 1.8 },
    ];
    for (let i = 0; i < sides.length; i++) {
      const s = sides[i];
      const wy = cartY - 14 + Math.sin(time * 5.4 + s.ph) * 4 + s.rec * 5;
      ctx.save();
      ctx.translate(s.x, wy);
      ctx.fillStyle = '#B45309';
      ctx.beginPath();
      ctx.ellipse(0, 16.5, 16, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFD43B';
      ctx.beginPath();
      ctx.ellipse(0, 15, 14, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      drawSprite(ctx, s.img, 0, 0, 42, 42);
      ctx.restore();
    }
  }

  const blinkVisible = invulnTimer <= 0 || Math.floor(time * 18) % 2 === 0;
  ctx.save();
  ctx.globalAlpha = blinkVisible ? 1 : 0.45;
  ctx.translate(cart.x, cartY);

  // Subtle Dragon Fury Aura ONLY during 3.5s Double-Damage Buff
  if (dragonFury > 0) {
    ctx.fillStyle = 'rgba(232, 121, 249, 0.24)';
    ctx.beginPath();
    ctx.ellipse(0, -14, 48, 33, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const recY = cart.recoil * 6.5;

  // Hero Red Eggy riding center
  drawSprite(ctx, redEggy, 0, -20 + recY * 0.35, 64, 64);

  // Ornate Lion-Dance Cannon Prow (醒狮金头车首)
  ctx.save();
  ctx.translate(0, -43 + recY);

  if (fireLv === 2) {
    // Twin golden firecracker muzzles
    for (const mx of [-12, 12]) {
      ctx.fillStyle = '#F59E0B';
      roundRectPath(ctx, mx - 5, -13, 10, 15, 3.5);
      ctx.fill();
      ctx.strokeStyle = '#FFFBEB';
      ctx.lineWidth = 1.3;
      ctx.stroke();
    }
  } else if (fireLv === 3 || fireLv === 4) {
    // Twin heavy golden ingot barrels (`黄金元宝双巨炮`)
    for (const mx of [-14, 14]) {
      ctx.fillStyle = '#FACC15';
      roundRectPath(ctx, mx - 6.5, -15, 13, 17, 4);
      ctx.fill();
      ctx.strokeStyle = '#FFFBEB';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  } else if (fireLv >= 5) {
    // Royal Purple-Gold Center Dragon Cannon + Twin Golden Flanking Barrels (`紫金祥龙满屏重炮`)
    for (const mx of [-19, 19]) {
      ctx.save();
      ctx.translate(mx, -2);
      ctx.rotate(mx < 0 ? -0.14 : 0.14);
      ctx.fillStyle = '#F59E0B';
      roundRectPath(ctx, -5.5, -12, 11, 15, 3.5);
      ctx.fill();
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 1.3;
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = '#7E22CE';
    roundRectPath(ctx, -9.5, -17, 19, 19, 5);
    ctx.fill();
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 1.8;
    ctx.stroke();
  } else {
    // Lv.1 Rapid Cloud-Piercing Repeating Crossbow Barrel (`穿云连弩`)
    ctx.fillStyle = '#FACC15';
    roundRectPath(ctx, -6.5, -14, 13, 16, 4);
    ctx.fill();
    ctx.strokeStyle = '#FFFBEB';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  // Sculpted Lion-Dance Face Shield
  ctx.fillStyle = fireLv >= 5 ? '#6B21A8' : '#EF233C';
  roundRectPath(ctx, -15, -3, 30, 15, 7);
  ctx.fill();
  ctx.strokeStyle = '#FFD43B';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Lion golden forehead horn & fluffy white brows
  ctx.fillStyle = '#FEF08A';
  ctx.beginPath();
  ctx.moveTo(0, -9);
  ctx.lineTo(4, -2);
  ctx.lineTo(-4, -2);
  ctx.closePath();
  ctx.fill();

  for (const s of [-1, 1]) {
    ctx.fillStyle = '#FFFBEB';
    ctx.beginPath();
    ctx.arc(s * 7.5, 1.5, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7F0A17';
    ctx.beginPath();
    ctx.arc(s * 7.5, 2, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp 4-point muzzle star flash on fire
  if (cart.recoil > 0.22) {
    const sp = 8 + cart.recoil * 11;
    ctx.fillStyle = '#FFFBEB';
    ctx.beginPath();
    ctx.moveTo(0, -15 - sp);
    ctx.lineTo(3, -15 - 2.5);
    ctx.lineTo(sp * 0.8, -15);
    ctx.lineTo(3, -15 + 2.5);
    ctx.lineTo(0, -15 + sp * 0.45);
    ctx.lineTo(-3, -15 + 2.5);
    ctx.lineTo(-sp * 0.8, -15);
    ctx.lineTo(-3, -15 - 2.5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Crimson / Royal Purple Silk Drum Chariot Body
  ctx.fillStyle = fireLv >= 5 ? '#581C87' : '#7F0A17';
  roundRectPath(ctx, -37, -5, 74, 22, 9);
  ctx.fill();
  ctx.fillStyle = fireLv >= 5 ? '#7E22CE' : '#DC2626';
  roundRectPath(ctx, -35, -3, 70, 15, 7);
  ctx.fill();
  ctx.strokeStyle = '#FFD43B';
  ctx.lineWidth = 2.2;
  roundRectPath(ctx, -37, -5, 74, 22, 9);
  ctx.stroke();

  // Golden drum studs
  ctx.fillStyle = '#FEF08A';
  for (let rx = -24; rx <= 24; rx += 12) {
    ctx.beginPath();
    ctx.arc(rx, 0, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }

  const ocTag = overclockTier > 0 ? `+${overclockTier}` : '';
  ctx.fillStyle = '#FEF08A';
  ctx.font = '900 10px "PingFang SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(dragonFury > 0 ? '⚡ 紫金祥龙狂暴' : `🦁 Lv.${fireLv}${ocTag} 醒狮炮`, 0, 9);

  // Rolling Golden Spoked Wheels
  for (const wx of [-29, 29]) {
    ctx.save();
    ctx.translate(wx, 16.5);
    ctx.rotate(cart.wheelRot);
    ctx.fillStyle = '#FFD43B';
    ctx.beginPath();
    ctx.arc(0, 0, 8.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7F0A17';
    ctx.lineWidth = 2.1;
    ctx.stroke();
    ctx.strokeStyle = '#92400E';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-5.5, 0);
    ctx.lineTo(5.5, 0);
    ctx.moveTo(0, -5.5);
    ctx.lineTo(0, 5.5);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

function drawCustomFx(ctx, list) {
  for (let i = 0; i < list.length; i++) {
    const fx = list[i];
    const p = 1 - fx.life / fx.maxLife;
    const alpha = Math.max(0, 1 - p * p);
    ctx.save();
    ctx.globalAlpha = alpha;

    if (fx.kind === 'chrysanthemum') {
      // Clean 8-ray Golden Chrysanthemum Firework (八芒金菊礼花)
      const innerR = 8 + p * 22;
      const outerR = 18 + p * fx.maxR;
      ctx.translate(fx.x, fx.y);
      for (let k = 0; k < 8; k++) {
        ctx.save();
        ctx.rotate((k / 8) * Math.PI * 2 + fx.rot);
        ctx.fillStyle = k % 2 === 0 ? '#FFD43B' : '#FF595E';
        ctx.beginPath();
        ctx.moveTo(innerR, 0);
        ctx.quadraticCurveTo((innerR + outerR) * 0.5, -4.5 * (1 - p * 0.45), outerR, 0);
        ctx.quadraticCurveTo((innerR + outerR) * 0.5, 4.5 * (1 - p * 0.45), innerR, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    } else if (fx.kind === 'chain_arc') {
      // Crisp Golden Chain-Firework Arc connecting Shell/Barrel -> Target
      ctx.strokeStyle = fx.color || '#FDE047';
      ctx.lineWidth = 3.6 * (1 - p * 0.5);
      ctx.beginPath();
      ctx.moveTo(fx.x1, fx.y1);
      const mx = (fx.x1 + fx.x2) * 0.5 + (fx.bend || 16);
      const my = (fx.y1 + fx.y2) * 0.5 - 14;
      ctx.quadraticCurveTo(mx, my, fx.x2, fx.y2);
      ctx.stroke();
    } else if (fx.kind === 'hit_spark') {
      // Compact 4-ray golden artillery impact glint
      const r = 7 + p * 12;
      ctx.translate(fx.x, fx.y);
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(2.4, -2.4);
      ctx.lineTo(r, 0);
      ctx.lineTo(2.4, 2.4);
      ctx.lineTo(0, r);
      ctx.lineTo(-2.4, 2.4);
      ctx.lineTo(-r, 0);
      ctx.lineTo(-2.4, -2.4);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }
}

export function createDetail(progress, bridge) {
  const assets = progress.assets || progress._assets || (progress.assets = progress._assets = createAssetBank());
  const audio = progress.audio || progress._audio || (progress.audio = progress._audio = createAudio());

  assets.preload([
    ['eggies', 'red_cheer'],
    ['eggies', 'yellow_pose'],
    ['eggies', 'pink_pose'],
    ['eggies', 'blue_pose'],
    ['hunters', 'clown'],
    ['hunters', 'shenzhao'],
    ['hunters', 'elephant'],
    ['survivors', 'gambler'],
    ['survivors', 'coachman'],
    ['survivors', 'dancer'],
    ['survivors', 'magician'],
    ['props', 'prop_fish'],
  ]);

  const juice = createJuice();
  const goal = createEndlessGoal(
    progress,
    't3_04_nian',
    680,
    ['庙会迎春使', '醒狮神炮手', '金元宝统领', '紫金伏兽将', '镇兽大元帅', '九霄降兽皇'],
    '分'
  );

  let width = 390;
  let height = 720;
  let eavesY = 82;
  let cartY = 646;
  let floorY = 666;
  let time = 0;

  let phase = 'play'; // 'play' | 'over'
  let defeated = false;
  let score = 0;
  let hearts = 3;
  let invulnTimer = 0;
  let fireLv = 1;
  let overclockTier = 0;
  let dragonFuryTimer = 0;

  let totalBossIndex = 0;
  let stagesCleared = 0;
  let gongsRung = 0;
  let barrelsPopped = 0;
  let hasMovedCart = false;

  const cart = {
    x: 195,
    targetX: 195,
    wheelRot: 0,
    recoil: 0,
    leftWingRec: 0,
    rightWingRec: 0,
    wingTurn: 0,
    dragging: false,
    dragOffsetX: 0,
    downX: 0,
    gliding: false,
  };

  let fireTimer = 0;
  let wingmanTimer = 0.31;
  let gongRespawnTimer = 0;
  let gongNextSide = 1; // -1 left, +1 right
  let barrelSpawnTimer = 2.4;
  let lanternSpawnTimer = 2.8;
  let pouchSpawnTimer = 4.6;
  let bossEntryTimer = 0;
  let hitSfxTimer = 0;

  let activeBoss = null;
  let warningLane = null;
  let fireBall = null;

  const projectiles = [];
  const props = []; // max 4-5 active stage elements!
  const upgradeTokens = [];
  const magnetCoins = [];
  const customFx = [];
  // 4 dedicated non-overlapping Y-slot combat callouts (max 4 on screen at once!)
  const callouts = [null, null, null, null];

  let soundRect = null;
  let cashOutRect = null;
  let hudRow1Y = 62;
  let hudRow2Y = 91;
  let resultBtns = { btnRect: null, extraRect: null };

  function updateLayout(w, h) {
    width = w;
    height = h;
    const safe = bridge.getSafeRect();
    eavesY = safe.top + 68;
    cartY = safe.bottom - 56;
    floorY = cartY + 20;
    cart.x = Math.max(42, Math.min(w - 42, cart.x));
    cart.targetX = Math.max(42, Math.min(w - 42, cart.targetX));
  }

  function showCallout(slotIdx, text, color = '#FEF08A', size = 19) {
    const safe = bridge.getSafeRect();
    const slotYs = [
      safe.top + 118,
      safe.top + 224,
      cartY - 122,
      cartY - 90,
    ];
    const idx = Math.max(0, Math.min(3, slotIdx));
    callouts[idx] = {
      x: width * 0.5,
      y: slotYs[idx],
      text,
      color,
      size,
      life: 0.96,
      maxLife: 0.96,
    };
  }

  function pushFx(item) {
    if (customFx.length >= 12) customFx.shift();
    customFx.push(item);
  }

  function upgradeWeapon(targetLv, customMsg) {
    if (targetLv > fireLv && fireLv < 5) {
      fireLv = Math.min(5, targetLv);
      const spec = WEAPON_TIERS[fireLv - 1];
      audio.play('win', 0.80, 1.04 + fireLv * 0.03);
      audio.play('combo', 0.82, 1.16);
      juice.flash('#FEF08A', 0.16, 0.08);
      juice.punch(9, 0, -1, 0.020);
      juice.ring(cart.x, cartY - 18, 92, '#FDE047');
      showCallout(2, customMsg || `🔥 重炮升阶 → Lv.${fireLv} ${spec.name}!`, '#FDE047', 20);
    } else if (fireLv >= 5) {
      overclockTier++;
      dragonFuryTimer = Math.max(dragonFuryTimer, 3.5);
      audio.play('combo', 0.84, 1.24);
      juice.ring(cart.x, cartY - 18, 96, '#E879F9');
      showCallout(
        2,
        customMsg || `🐉 紫金祥龙超频 +${overclockTier}阶 · 满屏狂暴!`,
        '#F5D0FE',
        19
      );
    }
  }

  function addScore(pts) {
    score += pts;
    progress.score = score;
    const gRes = goal.updateScore(score);
    if (gRes.leveledUp) {
      showCallout(3, `🎖️ 晋升【${gRes.unlockedTitle}】!`, '#FDE047', 19);
    } else if (gRes.justBrokeBest) {
      showCallout(3, '🏆 刷新最高战绩!', '#FEF08A', 18);
    }
    for (let i = WEAPON_TIERS.length - 1; i >= 0; i--) {
      if (score >= WEAPON_TIERS[i].backupScore && WEAPON_TIERS[i].lv > fireLv) {
        upgradeWeapon(WEAPON_TIERS[i].lv);
        break;
      }
    }
  }

  function spawnMagnetCoins(ox, oy, count, totalValue, isIngot = false) {
    const allowed = Math.min(count, Math.max(2, 46 - magnetCoins.length));
    const baseVal = allowed > 0 ? Math.floor(totalValue / allowed) : 0;
    const rem = allowed > 0 ? totalValue - baseVal * allowed : 0;
    for (let i = 0; i < allowed; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (isIngot ? 115 : 95) + Math.random() * (isIngot ? 185 : 165);
      magnetCoins.push({
        x: ox + (Math.random() - 0.5) * 16,
        y: oy + (Math.random() - 0.5) * 16,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - (isIngot ? 105 : 80),
        age: 0,
        val: baseVal + (i === 0 ? rem : 0),
        spin: Math.random() * 6.28,
        isIngot,
      });
    }
  }

  function spawnUpgradeToken(ox, oy) {
    if (upgradeTokens.length >= 2) return;
    upgradeTokens.push({
      x: Math.max(44, Math.min(width - 44, ox)),
      y: oy,
      vy: 158,
      linger: 2.3,
      atMax: fireLv >= 5,
    });
  }

  function isSpaceClear(x, y, minDist = 68) {
    for (let i = 0; i < props.length; i++) {
      if (Math.hypot(props[i].x - x, props[i].y - y) < minDist) return false;
    }
    return true;
  }

  function countPropKind(kind) {
    let n = 0;
    for (let i = 0; i < props.length; i++) {
      if (props[i].kind === kind) n++;
    }
    return n;
  }

  function spawnTempleGong(side) {
    if (props.length >= 5 || countPropKind('gong') > 0) return;
    const safe = bridge.getSafeRect();
    const gx = side < 0 ? 52 : width - 52;
    const gy = safe.top + 244;
    props.push({
      kind: 'gong',
      side,
      x: gx,
      y: gy,
      vx: 0,
      vy: 0,
      r: 25,
      hp: 3,
      maxHp: 3,
      flash: 0,
      squash: 0,
      seed: Math.random() * 6,
    });
  }

  function spawnFirecrackerBarrel(prefX, prefY) {
    if (props.length >= 5 || countPropKind('barrel') >= 2) return;
    const safe = bridge.getSafeRect();
    const side = Math.random() < 0.5 ? -1 : 1;
    const bx = prefX != null
      ? Math.max(54, Math.min(width - 54, prefX))
      : Math.max(56, Math.min(width - 56, (activeBoss ? activeBoss.x : width * 0.5) + side * 86));
    const by = prefY != null ? prefY : safe.top + 210 + Math.random() * 32;
    if (!isSpaceClear(bx, by, 62)) return;
    props.push({
      kind: 'barrel',
      x: bx,
      y: by,
      vx: side * 34,
      vy: 0,
      r: 22,
      hp: 2,
      maxHp: 2,
      flash: 0,
      squash: 0,
      seed: Math.random() * 6,
    });
  }

  function spawnBlessingLantern(prefX, prefY) {
    if (props.length >= 5 || countPropKind('lantern') >= 1) return;
    const safe = bridge.getSafeRect();
    const fromLeft = Math.random() < 0.5;
    const lx = prefX != null ? prefX : (fromLeft ? 64 : width - 64);
    const ly = prefY != null ? prefY : safe.top + 306 + Math.random() * 26;
    if (!isSpaceClear(lx, ly, 60)) return;
    props.push({
      kind: 'lantern',
      x: lx,
      y: ly,
      baseY: ly,
      vx: fromLeft ? 48 : -48,
      vy: 0,
      r: 22,
      hp: 2,
      maxHp: 2,
      flash: 0,
      squash: 0,
      seed: Math.random() * 6,
    });
  }

  function spawnLuckyPouch() {
    if (props.length >= 5 || countPropKind('pouch') >= 1) return;
    const safe = bridge.getSafeRect();
    const onRight = cart.x < width * 0.5;
    const px = onRight
      ? Math.min(width - 56, width * 0.68 + Math.random() * (width * 0.16))
      : Math.max(56, width * 0.16 + Math.random() * (width * 0.16));
    const py = safe.top + 116;
    const survId = POUCH_SURVIVORS[Math.floor(Math.random() * POUCH_SURVIVORS.length)];
    props.push({
      kind: 'pouch',
      survivorId: survId,
      x: px,
      y: py,
      vx: 0,
      vy: 64,
      r: 23,
      hp: 1,
      maxHp: 1,
      flash: 0,
      squash: 0,
      seed: Math.random() * 6,
    });
  }

  function spawnBossStage(bossIdx, instantOnStage = false) {
    const spec = NIAN_STAGES[bossIdx % NIAN_STAGES.length];
    const loop = Math.floor(bossIdx / NIAN_STAGES.length);
    const bossNum = bossIdx + 1;
    const safe = bridge.getSafeRect();
    const scaledHp = Math.round(spec.hp * (1 + loop * 0.65) + bossIdx * 45);
    const scaledReward = Math.round(spec.reward * (1 + loop * 0.45));
    const targetY = safe.top + 170;
    activeBoss = {
      stage: spec.stage,
      bossNum,
      bonusLoop: loop,
      icon: spec.icon,
      hunterId: spec.hunterId,
      title: loop > 0 ? `${spec.title}·${loop + 1}阶` : spec.title,
      x: width * 0.5,
      y: instantOnStage ? targetY : safe.top + 104,
      targetY,
      vx: Math.min(168, spec.speed * (1 + loop * 0.12)) * (bossIdx % 2 === 0 ? 1 : -1),
      hp: scaledHp,
      maxHp: scaledHp,
      reward: scaledReward,
      size: spec.size,
      r: spec.size * 0.41,
      flash: 0,
      squash: instantOnStage ? 0 : 0.9,
      stunTimer: 0,
      fireCd: Math.max(1.48, spec.fireCd - loop * 0.08),
      fireTimer: instantOnStage ? 1.35 : 1.15,
      summonTimer: 3.4,
      nextTreasurePct: spec.stage === 3 ? 0.75 : -1,
    };

    if (!instantOnStage) {
      audio.play('rocket', 0.72, 0.96);
      juice.punch(10, 0, 1, 0.020);
      showCallout(0, `${spec.icon} 第${bossNum}头 · ${activeBoss.title}跃上戏台!`, '#FFD43B', 18.5);
    }
  }

  function damageBoss(rawDmg, sourceX, sourceY, isHeavy = false) {
    if (!activeBoss) return;
    const mult = activeBoss.stunTimer > 0 ? 1.5 : 1.0;
    const finalDmg = Math.round(rawDmg * mult);
    activeBoss.hp = Math.max(0, activeBoss.hp - finalDmg);
    activeBoss.flash = 1;
    activeBoss.squash = Math.max(activeBoss.squash, isHeavy ? 1.0 : 0.68);

    // Every 3rd Boss (Imperial Elephant Nian King) drops golden ingot showers every 25% HP threshold!
    if (activeBoss.nextTreasurePct > 0) {
      const ratio = activeBoss.hp / activeBoss.maxHp;
      if (ratio <= activeBoss.nextTreasurePct && activeBoss.hp > 0) {
        activeBoss.nextTreasurePct -= 0.25;
        const dropPts = Math.round(168 * (1 + activeBoss.bonusLoop * 0.35));
        audio.play('coin', 0.80, 1.22);
        spawnMagnetCoins(activeBoss.x, activeBoss.y + 12, 8, dropPts, true);
        showCallout(0, `👑 年兽皇爆元宝雨 +${dropPts}!`, '#FEF08A', 18);
      }
    }

    if (activeBoss.hp <= 0) {
      const b = activeBoss;
      activeBoss = null;
      warningLane = null; // Clear any charging lock-on from defeated Boss!
      stagesCleared++;

      audio.play('slam', 0.92, 0.95);
      audio.play('firework', 0.94, 1.04);
      audio.play('win', 0.90, 1.06);

      juice.hitStop(0.055);
      juice.flash('#FEF08A', 0.26, 0.11);
      juice.punch(16, 0, -1, 0.032);
      juice.ring(b.x, b.y, 155, '#FFD43B');
      pushFx({ kind: 'chrysanthemum', x: b.x, y: b.y, maxR: 92, life: 0.44, maxLife: 0.44, rot: 0.2 });
      juice.burst(b.x, b.y, 22, ['#FFD43B', '#FEF08A', '#FF595E', '#FFFBEB'], 350, 7.5);

      // Shower of gleaming 3D Golden Ingots!
      spawnMagnetCoins(b.x, b.y, 16, b.reward, true);

      // Repair palace wall defense HP (+1❤️ up to 3) & upgrade Lion Cart firepower!
      const healed = hearts < 3;
      if (healed) {
        hearts = Math.min(3, hearts + 1);
      }
      upgradeWeapon(fireLv + 1);

      showCallout(
        0,
        `🧨 轰飞第${stagesCleared}头年兽王! ${healed ? '城防回血+1❤️ · ' : ''}醒狮重炮升阶!`,
        '#FDE047',
        19
      );

      // Seamlessly leap the next stronger Nian Boss onto stage!
      totalBossIndex = stagesCleared;
      bossEntryTimer = 0.45;
    } else if (sourceX != null && sourceY != null) {
      pushFx({ kind: 'hit_spark', x: sourceX, y: sourceY, life: 0.13, maxLife: 0.13 });
    }
  }

  function triggerPropClimax(index) {
    const p = props[index];
    if (!p) return;
    props.splice(index, 1);

    if (p.kind === 'gong') {
      // 🥁 迎春震天大铜锣: Resonant shockwave + STUNS Boss 2.0s (1.5x dmg) + 75 instant AoE!
      gongsRung++;
      gongNextSide = -p.side;
      gongRespawnTimer = 5.0;

      audio.play('slam', 0.90, 0.95);
      audio.play('coin', 0.80, 1.12);
      juice.hitStop(0.045);
      juice.punch(12, 0, -1, 0.024);
      juice.ring(p.x, p.y, 160, '#FDE047');
      juice.ring(p.x, p.y, 96, '#F59E0B');

      spawnMagnetCoins(p.x, p.y, 5, 168);

      if (activeBoss) {
        activeBoss.stunTimer = 2.0;
        warningLane = null; // Stun interrupts Boss lock-on!
        pushFx({
          kind: 'chain_arc',
          x1: p.x,
          y1: p.y,
          x2: activeBoss.x,
          y2: activeBoss.y,
          color: '#FDE047',
          bend: -p.side * 22,
          life: 0.26,
          maxLife: 0.26,
        });
        showCallout(1, '🥁 铜锣震晕 Boss 2秒 · 直轰 -75!', '#FEF08A', 20);
        damageBoss(50, activeBoss.x, activeBoss.y, true); // 50 * 1.5x stun = 75 instant damage!
      } else {
        showCallout(1, '🥁 震天铜锣响彻庙会 +168!', '#FEF08A', 20);
      }
    } else if (p.kind === 'barrel') {
      // 🧨 连环爆竹桶: Chain firework explosion -> 90 blast damage directly to Nian Boss + clears hazards!
      barrelsPopped++;
      audio.play('firework', 0.88, 1.05);
      juice.hitStop(0.038);
      juice.punch(10, 0, -1, 0.020);
      pushFx({ kind: 'chrysanthemum', x: p.x, y: p.y, maxR: 68, life: 0.34, maxLife: 0.34, rot: 0.4 });
      juice.burst(p.x, p.y, 12, ['#FFD43B', '#FF595E', '#FFFBEB'], 270, 6);

      // Clear nearby fireball hazard
      if (fireBall && Math.hypot(fireBall.x - p.x, fireBall.y - p.y) < 160) {
        juice.ring(fireBall.x, fireBall.y, 48, '#FFD43B');
        fireBall = null;
      }

      spawnMagnetCoins(p.x, p.y, 4, 128);

      if (activeBoss) {
        pushFx({
          kind: 'chain_arc',
          x1: p.x,
          y1: p.y,
          x2: activeBoss.x,
          y2: activeBoss.y,
          color: '#FF595E',
          bend: 18,
          life: 0.24,
          maxLife: 0.24,
        });
        const shownDmg = activeBoss.stunTimer > 0 ? 135 : 90;
        showCallout(1, `💥 爆竹炸年兽 -${shownDmg}!`, '#FCA5A5', 20);
        damageBoss(90, activeBoss.x, activeBoss.y, true);
      }
    } else if (p.kind === 'lantern') {
      // 🏮 招财走马红灯笼: Drops 1 gleaming 🔥 升阶神火 + 3 magnetized golden 福 coins!
      audio.play('pop', 0.82, 1.15);
      audio.play('coin', 0.74, 1.18);
      juice.ring(p.x, p.y, 58, '#FFD43B');
      juice.burst(p.x, p.y, 10, ['#FFD43B', '#EF233C', '#FFFBEB'], 220, 5.5);

      spawnUpgradeToken(p.x, p.y);
      spawnMagnetCoins(p.x, p.y, 3, 88);
      showCallout(1, fireLv >= 5 ? '🏮 灯笼爆祥龙神火!' : '🏮 灯笼掉升阶神火!', '#FDE047', 18);
    } else if (p.kind === 'pouch') {
      // 🧧 幸运盲盒福袋伞: Restores +1❤️ if hurt, else showers +188 Festive Bonus Points!
      audio.play('win', 0.76, 1.16);
      audio.play('coin', 0.76, 1.20);
      juice.ring(p.x, p.y, 62, '#FDE047');
      juice.burst(p.x, p.y, 10, ['#FFD43B', '#FF7EB6', '#FFFBEB'], 220, 5.5);

      if (hearts < 3) {
        hearts = Math.min(3, hearts + 1);
        spawnMagnetCoins(p.x, p.y, 3, 88);
        showCallout(2, '💖 幸运福袋护心 +1❤️!', '#86EFAC', 20);
      } else {
        spawnMagnetCoins(p.x, p.y, 6, 188);
        showCallout(2, '🧧 幸运盲盒福袋 +188福分!', '#FEF08A', 20);
      }
    }
  }

  function hitPropByIndex(idx, rawDmg = 1) {
    const p = props[idx];
    if (!p) return;
    p.hp -= rawDmg >= 1 ? 1 : rawDmg;
    p.flash = 1;
    p.squash = 1;
    if (p.hp <= 0) {
      triggerPropClimax(idx);
    } else if (p.kind === 'gong') {
      audio.play('coin', 0.65, 0.92 + (3 - p.hp) * 0.12);
      juice.ring(p.x, p.y, 52, '#FDE047');
    } else if (hitSfxTimer <= 0) {
      hitSfxTimer = 0.08;
      audio.play('crack', 0.42, 1.18);
    }
  }

  function applyArtillerySplash(cx, cy, radius, splashDmg, chainOneProp, skipBoss = false, skipPropRef = null) {
    if (radius > 0) {
      juice.ring(cx, cy, radius, '#FFD43B');
      if (!skipBoss && activeBoss && Math.hypot(activeBoss.x - cx, activeBoss.y - cy) <= radius + activeBoss.r) {
        damageBoss(splashDmg, cx, cy, false);
      }
      for (let j = props.length - 1; j >= 0; j--) {
        const p = props[j];
        if (p !== skipPropRef && Math.hypot(p.x - cx, p.y - cy) <= radius + p.r) {
          hitPropByIndex(j, 1);
        }
      }
    }

    // Lv.5 🐉 祥龙礼花神炮: Chain-firework splash to 1 nearby interactive prop!
    if (chainOneProp && props.length > 0) {
      let bestIdx = -1;
      let bestDist = 170;
      for (let j = 0; j < props.length; j++) {
        if (props[j] === skipPropRef) continue;
        const d = Math.hypot(props[j].x - cx, props[j].y - cy);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = j;
        }
      }
      if (bestIdx >= 0) {
        const target = props[bestIdx];
        pushFx({
          kind: 'chain_arc',
          x1: cx,
          y1: cy,
          x2: target.x,
          y2: target.y,
          color: '#FDE047',
          bend: 16,
          life: 0.22,
          maxLife: 0.22,
        });
        hitPropByIndex(bestIdx, 1);
      }
    }
  }

  function fireMainArtillery() {
    if (projectiles.length >= 12) return;
    const spec = WEAPON_TIERS[fireLv - 1];
    const ocMult = 1 + overclockTier * 0.16;
    const mult = (dragonFuryTimer > 0 ? 2.0 : 1.0) * ocMult;
    const dmg = Math.round(spec.dmg * mult);
    const muzzleY = cartY - 54;
    cart.recoil = 1;

    if (fireLv === 1) {
      projectiles.push({
        kind: 'lv1_rocket',
        x: cart.x,
        y: muzzleY,
        vx: 0,
        vy: -720,
        r: 13,
        dmg,
        splashR: 0,
        splashDmg: 0,
        chainProp: false,
        age: 0,
        seed: Math.random() * 6,
      });
    } else if (fireLv === 2) {
      for (const ox of [-18, 18]) {
        projectiles.push({
          kind: 'lv2_cracker',
          x: Math.max(24, Math.min(width - 24, cart.x + ox)),
          y: muzzleY,
          vx: 0,
          vy: -725,
          r: 13,
          dmg,
          splashR: 0,
          splashDmg: 0,
          chainProp: false,
          age: 0,
          seed: Math.random() * 6,
        });
      }
    } else if (fireLv === 3 || fireLv === 4) {
      // 黄金元宝双巨炮: Twin gleaming 3D Golden Ingots!
      for (const ox of [-17, 17]) {
        projectiles.push({
          kind: 'lv3_ingot',
          x: Math.max(26, Math.min(width - 26, cart.x + ox)),
          y: muzzleY,
          vx: ox * 1.35,
          vy: -705,
          r: 18,
          dmg,
          splashR: spec.splashR,
          splashDmg: Math.round(spec.splashDmg * mult),
          chainProp: false,
          age: 0,
          seed: Math.random() * 6,
        });
      }
    } else {
      // 紫金祥龙满屏重炮: Center Royal Purple-Gold Dragon Shell + Twin Flanking Golden Ingots!
      projectiles.push({
        kind: 'lv5_dragon',
        x: cart.x,
        y: muzzleY - 2,
        vx: 0,
        vy: -745,
        r: 19,
        dmg,
        splashR: spec.splashR,
        splashDmg: Math.round(spec.splashDmg * mult),
        chainProp: true,
        age: 0,
        seed: Math.random() * 6,
      });
      const flankDmg = Math.round((spec.flankIngotDmg || 22) * mult);
      for (const ox of [-24, 24]) {
        projectiles.push({
          kind: 'lv3_ingot',
          x: Math.max(24, Math.min(width - 24, cart.x + ox)),
          y: muzzleY + 4,
          vx: ox * 2.2,
          vy: -700,
          r: 17,
          dmg: flankDmg,
          splashR: 46,
          splashDmg: Math.round(14 * mult),
          chainProp: false,
          age: 0,
          seed: Math.random() * 6,
        });
      }
    }
  }

  function fireWingmanSaltedFish() {
    if (fireLv < 4 || projectiles.length >= 13) return;
    const spec = WEAPON_TIERS[fireLv - 1];
    const ocMult = 1 + overclockTier * 0.16;
    const mult = (dragonFuryTimer > 0 ? 2.0 : 1.0) * ocMult;
    const isLeft = cart.wingTurn % 2 === 0;
    cart.wingTurn++;

    if (isLeft) cart.leftWingRec = 1;
    else cart.rightWingRec = 1;

    const wx = isLeft ? Math.max(24, cart.x - 52) : Math.min(width - 24, cart.x + 52);
    const wy = cartY - 28;
    let vx = 0;
    if (activeBoss) {
      const dx = activeBoss.x - wx;
      vx = Math.max(-120, Math.min(120, dx * 0.30));
    }

    projectiles.push({
      kind: 'wing_fish',
      x: wx,
      y: wy,
      vx,
      vy: -685,
      r: 17,
      dmg: Math.round(spec.wingDmg * mult),
      splashR: 0,
      splashDmg: 0,
      chainProp: false,
      rot: 0,
      age: 0,
      seed: Math.random() * 6,
    });
  }

  function hurtChariot() {
    hearts = Math.max(0, hearts - 1);
    invulnTimer = 1.45;

    audio.play('slam', 0.86, 1.04);
    audio.play('boing', 0.80, 0.92);
    juice.hitStop(0.048);
    juice.flash('#EF233C', 0.28, 0.11);
    juice.punch(14, 0, 1, 0.026);
    juice.ring(cart.x, cartY - 12, 110, '#FF595E');

    if (hearts <= 0) {
      for (let i = 0; i < magnetCoins.length; i++) {
        if (magnetCoins[i].val > 0) score += magnetCoins[i].val;
      }
      magnetCoins.length = 0;
      warningLane = null;
      fireBall = null;
      defeated = true;
      phase = 'over';
      progress.score = score;
      audio.play('fail', 0.84);
    } else {
      showCallout(3, `🔥 城防受创! 剩余 ❤️×${hearts}`, '#FCA5A5', 19);
    }
  }

  function resetGame() {
    phase = 'play';
    defeated = false;
    score = 0;
    progress.score = 0;
    goal.reset();
    hearts = 3;
    invulnTimer = 0;
    fireLv = 1;
    overclockTier = 0;
    dragonFuryTimer = 0;

    totalBossIndex = 0;
    stagesCleared = 0;
    gongsRung = 0;
    barrelsPopped = 0;
    hasMovedCart = false;

    cart.x = width * 0.5;
    cart.targetX = width * 0.5;
    cart.recoil = 0;
    cart.leftWingRec = 0;
    cart.rightWingRec = 0;
    cart.wingTurn = 0;
    cart.dragging = false;
    cart.gliding = false;

    fireTimer = 0.16;
    wingmanTimer = 0.32;
    gongRespawnTimer = 0;
    gongNextSide = 1;
    barrelSpawnTimer = 3.6;
    lanternSpawnTimer = 3.2;
    pouchSpawnTimer = 5.2;
    bossEntryTimer = 0;
    hitSfxTimer = 0;

    warningLane = null;
    fireBall = null;
    projectiles.length = 0;
    props.length = 0;
    upgradeTokens.length = 0;
    magnetCoins.length = 0;
    customFx.length = 0;
    for (let i = 0; i < 4; i++) callouts[i] = null;
    juice.clear();

    const safe = bridge.getSafeRect();

    // Rich Festive Stage populated from Second 0:
    spawnBossStage(0, true);
    spawnTempleGong(-1);
    spawnFirecrackerBarrel(width - 62, safe.top + 216);
    spawnBlessingLantern(width * 0.34, safe.top + 312);
    projectiles.push({
      kind: 'lv1_rocket',
      x: cart.x,
      y: cartY - 168,
      vx: 0,
      vy: -720,
      r: 13,
      dmg: 17,
      splashR: 0,
      splashDmg: 0,
      chainProp: false,
      age: 0.15,
      seed: 1.2,
    });
  }

  return {
    playable() { return true; },
    layout(w, h) {
      const first = time === 0 && activeBoss === null && projectiles.length === 0;
      updateLayout(w, h);
      if (first) resetGame();
    },
    restart() {
      resetGame();
    },
    update(dt) {
      const simDt = juice.consumeDt(dt);
      time += simDt;
      juice.update(dt);

      if (invulnTimer > 0) invulnTimer = Math.max(0, invulnTimer - simDt);
      if (dragonFuryTimer > 0) dragonFuryTimer = Math.max(0, dragonFuryTimer - simDt);
      if (hitSfxTimer > 0) hitSfxTimer = Math.max(0, hitSfxTimer - dt);
      if (cart.recoil > 0) cart.recoil = Math.max(0, cart.recoil - dt * 6.5);
      if (cart.leftWingRec > 0) cart.leftWingRec = Math.max(0, cart.leftWingRec - dt * 6);
      if (cart.rightWingRec > 0) cart.rightWingRec = Math.max(0, cart.rightWingRec - dt * 6);

      // Update custom geometric fireworks & callout slots
      for (let i = customFx.length - 1; i >= 0; i--) {
        customFx[i].life -= dt;
        if (customFx[i].life <= 0) customFx.splice(i, 1);
      }
      for (let i = 0; i < 4; i++) {
        const c = callouts[i];
        if (c) {
          c.life -= dt;
          c.y -= dt * 16;
          if (c.life <= 0) callouts[i] = null;
        }
      }

      // Silky 1:1 horizontal Lion-Dance Chariot control
      const prevX = cart.x;
      if (cart.dragging && !cart.gliding) {
        cart.x = cart.targetX;
      } else {
        cart.x += (cart.targetX - cart.x) * Math.min(1, dt * 32);
        if (cart.gliding && Math.abs(cart.targetX - cart.x) < 2) {
          cart.x = cart.targetX;
          cart.gliding = false;
        }
      }
      cart.x = Math.max(42, Math.min(width - 42, cart.x));
      cart.wheelRot += (cart.x - prevX) * 0.06;

      // Magnetize golden ingots & '福' tokens smoothly into chariot
      for (let i = magnetCoins.length - 1; i >= 0; i--) {
        const c = magnetCoins[i];
        c.age += simDt;
        c.spin += simDt * 13;
        if (c.age < 0.20) {
          c.vy += 400 * simDt;
          c.x += c.vx * simDt;
          c.y += c.vy * simDt;
        } else {
          const dx = cart.x - c.x;
          const dy = (cartY - 12) - c.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 26 || c.age > 1.35) {
            if (c.val > 0) addScore(c.val);
            magnetCoins.splice(i, 1);
            continue;
          }
          const spd = 540 + c.age * 420;
          c.x += (dx / dist) * spd * simDt;
          c.y += (dy / dist) * spd * simDt;
        }
      }

      if (phase !== 'play') return;

      // Next stronger Nian Boss leaps onto stage seamlessly!
      if (!activeBoss) {
        bossEntryTimer -= simDt;
        if (bossEntryTimer <= 0) {
          spawnBossStage(totalBossIndex, false);
        }
      }

      // Festive Artillery Auto-Fire
      const weapon = WEAPON_TIERS[fireLv - 1];
      fireTimer -= simDt;
      if (fireTimer <= 0) {
        fireTimer = dragonFuryTimer > 0 ? weapon.cd * 0.78 : weapon.cd;
        fireMainArtillery();
      }

      if (fireLv >= 4) {
        wingmanTimer -= simDt;
        if (wingmanTimer <= 0) {
          wingmanTimer = weapon.wingCd;
          fireWingmanSaltedFish();
        }
      }

      // Respawn Interactive Stage Elements cleanly (strictly capped at 4–5 active props!)
      if (countPropKind('gong') === 0) {
        gongRespawnTimer -= simDt;
        if (gongRespawnTimer <= 0) {
          spawnTempleGong(gongNextSide);
        }
      }

      barrelSpawnTimer -= simDt;
      if (barrelSpawnTimer <= 0) {
        barrelSpawnTimer = activeBoss && activeBoss.stage === 2 ? 3.2 : 4.4;
        spawnFirecrackerBarrel();
      }

      lanternSpawnTimer -= simDt;
      if (lanternSpawnTimer <= 0) {
        lanternSpawnTimer = fireLv < 5 ? 3.8 : 5.4;
        spawnBlessingLantern();
      }

      pouchSpawnTimer -= simDt;
      if (pouchSpawnTimer <= 0) {
        pouchSpawnTimer = hearts < 3 ? 6.0 : 7.6;
        spawnLuckyPouch();
      }

      // Update Active Nian Boss
      if (activeBoss) {
        const b = activeBoss;
        if (b.flash > 0) b.flash = Math.max(0, b.flash - simDt * 7.5);
        if (b.squash > 0) b.squash = Math.max(0, b.squash - simDt * 5.5);
        b.y += (b.targetY - b.y) * Math.min(1, simDt * 4.2);

        if (b.stunTimer > 0) {
          b.stunTimer = Math.max(0, b.stunTimer - simDt);
        } else {
          const weave = b.stage === 2 ? Math.sin(time * 4.2) * 28 : 0;
          b.x += (b.vx + weave * 0.25) * simDt;
          const pad = b.r + 36;
          if (b.x < pad) { b.x = pad; b.vx = Math.abs(b.vx); }
          if (b.x > width - pad) { b.x = width - pad; b.vx = -Math.abs(b.vx); }

          // Stage 2 Thunder Shenzhao actively summons Firecracker Barrel escorts!
          if (b.stage === 2) {
            b.summonTimer -= simDt;
            if (b.summonTimer <= 0) {
              b.summonTimer = 4.2;
              spawnFirecrackerBarrel(b.x + (Math.random() < 0.5 ? -72 : 72), b.y + 38);
            }
          }

          // Clean Anti-AFK Boss Attack: ONE 52px crimson-gold warning carpet
          b.fireTimer -= simDt;
          if (b.fireTimer <= 0 && !warningLane && !fireBall) {
            b.fireTimer = b.fireCd;
            b.squash = 0.85;
            const lockedX = Math.max(44, Math.min(width - 44, cart.x));
            warningLane = {
              x: lockedX,
              startCartX: cart.x,
              originY: b.y + 24,
              timer: Math.max(0.66, 0.80 - b.bonusLoop * 0.03),
              maxTimer: Math.max(0.66, 0.80 - b.bonusLoop * 0.03),
              vy: Math.min(680, 560 + b.stage * 22 + b.bonusLoop * 24),
            };
            audio.play('alarm', 0.44, 1.28);
          }
        }
      }

      // Update Warning Carpet -> Hurl 1 Indestructible Embroidered Fireball!
      if (warningLane) {
        warningLane.timer -= simDt;
        if (warningLane.timer <= 0) {
          fireBall = {
            x: warningLane.x,
            startCartX: warningLane.startCartX,
            y: warningLane.originY,
            vy: warningLane.vy,
            r: 19,
            rot: 0,
            dodgeChecked: false,
          };
          warningLane = null;
          audio.play('rocket', 0.64, 1.18);
        }
      }

      // Update Indestructible Nian Fireball
      if (fireBall) {
        fireBall.y += fireBall.vy * simDt;
        fireBall.rot += simDt * 7;

        const dx = Math.abs(fireBall.x - cart.x);
        const dy = Math.abs(fireBall.y - (cartY - 12));
        const hitDx = 26 + 11;
        const hitDy = fireBall.r + 17;

        if (dx <= hitDx && dy <= hitDy) {
          fireBall = null;
          if (invulnTimer <= 0) {
            hurtChariot();
            if (phase !== 'play') return;
          }
        } else if (fireBall && !fireBall.dodgeChecked && fireBall.y >= cartY - 4) {
          fireBall.dodgeChecked = true;
          const slidOutOfLock = Math.abs(fireBall.x - fireBall.startCartX) <= 38 && dx > hitDx;
          const nearMiss = dx > hitDx && dx <= hitDx + 68;
          if (slidOutOfLock || nearMiss) {
            addScore(88);
            audio.play('combo', 0.76, 1.18);
            juice.slash(cart.x, cartY - 22, 0, 72, '#FEF08A', 5.5, false);
            showCallout(3, '⚡ 极限闪避 +88!', '#7DD3FC', 20);
          }
        }

        if (fireBall && fireBall.y >= floorY) {
          juice.burst(fireBall.x, floorY, 8, ['#EF233C', '#F97316', '#FFD43B'], 190, 5);
          fireBall = null;
        }
      }

      // Update Interactive Stage Props
      for (let i = props.length - 1; i >= 0; i--) {
        const p = props[i];
        if (p.flash > 0) p.flash = Math.max(0, p.flash - simDt * 8);
        if (p.squash > 0) p.squash = Math.max(0, p.squash - simDt * 6);

        if (p.kind === 'barrel') {
          p.x += p.vx * simDt;
          if (p.x < 56) { p.x = 56; p.vx = Math.abs(p.vx); }
          if (p.x > width - 56) { p.x = width - 56; p.vx = -Math.abs(p.vx); }
        } else if (p.kind === 'lantern') {
          p.x += p.vx * simDt;
          p.y = p.baseY + Math.sin(time * 2.8 + p.seed) * 7;
          if (p.x < 48) { p.x = 48; p.vx = Math.abs(p.vx); }
          if (p.x > width - 48) { p.x = width - 48; p.vx = -Math.abs(p.vx); }
        } else if (p.kind === 'pouch') {
          p.y += p.vy * simDt;
          p.x += Math.sin(time * 2.4 + p.seed) * 22 * simDt;
          if (Math.abs(p.x - cart.x) <= 48 && Math.abs(p.y - (cartY - 14)) <= 42) {
            triggerPropClimax(i);
            continue;
          }
          if (p.y > floorY + 12) {
            props.splice(i, 1);
          }
        }
      }

      // Update Falling Weapon-Upgrade Sacred Fire Tokens (🔥 升阶神火)
      for (let i = upgradeTokens.length - 1; i >= 0; i--) {
        const tok = upgradeTokens[i];
        tok.atMax = fireLv >= 5;
        if (tok.y < cartY - 14) {
          tok.y += tok.vy * simDt;
          if (hasMovedCart) {
            const dx = cart.x - tok.x;
            if (Math.abs(dx) < 68) {
              tok.x += dx * Math.min(1, simDt * 5.2);
            }
          }
        } else {
          tok.y = cartY - 14 + Math.sin(time * 8) * 3;
          tok.linger -= simDt;
        }

        if (Math.abs(tok.x - cart.x) <= 48 && Math.abs(tok.y - (cartY - 14)) <= 42) {
          upgradeTokens.splice(i, 1);
          upgradeWeapon(fireLv + 1);
          if (fireLv >= 5) {
            addScore(228);
          }
          continue;
        }

        if (tok.linger <= 0) {
          upgradeTokens.splice(i, 1);
        }
      }

      // Update Festive Artillery Projectiles & Clean Collision
      const topLimit = eavesY + 6;
      for (let i = projectiles.length - 1; i >= 0; i--) {
        const b = projectiles[i];
        b.age += simDt;
        b.x += b.vx * simDt;
        b.y += b.vy * simDt;
        if (b.rot != null) b.rot += simDt * 13;

        if (b.y < topLimit || b.x < -30 || b.x > width + 30) {
          projectiles.splice(i, 1);
          continue;
        }

        let hit = false;

        // Check Interactive Stage Props first
        for (let j = props.length - 1; j >= 0; j--) {
          const p = props[j];
          const dx = b.x - p.x;
          const dy = b.y - p.y;
          const rr = b.r + p.r;
          if (dx * dx + dy * dy <= rr * rr) {
            hit = true;
            const ix = b.x;
            const iy = b.y;
            if (b.kind === 'wing_fish' && hitSfxTimer <= 0) {
              hitSfxTimer = 0.09;
              audio.play('fish_slap', 0.56, 1.08);
            }
            if (b.kind === 'lv5_dragon') {
              pushFx({ kind: 'chrysanthemum', x: ix, y: iy, maxR: 62, life: 0.34, maxLife: 0.34, rot: time });
            } else {
              pushFx({ kind: 'hit_spark', x: ix, y: iy, life: 0.13, maxLife: 0.13 });
            }
            hitPropByIndex(j, 1);
            if (b.splashR > 0 || b.chainProp) {
              applyArtillerySplash(ix, iy, b.splashR, b.splashDmg, b.chainProp, false, p);
            }
            break;
          }
        }

        if (hit) {
          projectiles.splice(i, 1);
          continue;
        }

        // Check Nian Boss
        if (activeBoss) {
          const dx = b.x - activeBoss.x;
          const dy = b.y - activeBoss.y;
          const rr = b.r + activeBoss.r;
          if (dx * dx + dy * dy <= rr * rr) {
            const ix = b.x;
            const iy = b.y;
            projectiles.splice(i, 1);

            if (hitSfxTimer <= 0) {
              hitSfxTimer = 0.09;
              if (b.kind === 'wing_fish') {
                audio.play('fish_slap', 0.58, 1.08);
              } else if (b.kind === 'lv5_dragon') {
                audio.play('firework', 0.54, 1.18);
              } else if (b.kind === 'lv3_ingot') {
                audio.play('coin', 0.52, 0.96);
              } else {
                audio.play('crack', 0.38, 1.12);
              }
            }

            if (b.kind === 'lv5_dragon') {
              pushFx({ kind: 'chrysanthemum', x: ix, y: iy, maxR: 66, life: 0.34, maxLife: 0.34, rot: time });
              juice.hitStop(0.018);
            } else if (b.kind === 'lv3_ingot') {
              juice.hitStop(0.015);
            }

            damageBoss(b.dmg, ix, iy, b.kind === 'lv3_ingot' || b.kind === 'lv5_dragon');

            if (b.splashR > 0 || b.chainProp) {
              applyArtillerySplash(ix, iy, b.splashR, b.splashDmg, b.chainProp, true, null);
            }

            if (Math.random() < 0.32) {
              spawnMagnetCoins(ix, iy, 1, 16);
            }
          }
        }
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
          for (let i = 0; i < magnetCoins.length; i++) {
            if (magnetCoins[i].val > 0) addScore(magnetCoins[i].val);
          }
          magnetCoins.length = 0;
          warningLane = null;
          fireBall = null;
          cart.dragging = false;
          cart.gliding = false;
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

        cart.dragging = true;
        cart.downX = pt.x;
        const distFromCart = pt.x - cart.x;
        if (Math.abs(distFromCart) <= 120) {
          cart.dragOffsetX = cart.x - pt.x;
          cart.targetX = cart.x;
          cart.gliding = false;
        } else {
          cart.dragOffsetX = -Math.sign(distFromCart) * 24;
          cart.targetX = Math.max(42, Math.min(width - 42, pt.x + cart.dragOffsetX));
          cart.gliding = true;
          if (Math.abs(distFromCart) > 8) hasMovedCart = true;
        }
      } else if (type === 'pointermove') {
        if (!cart.dragging || phase !== 'play') return;
        if (Math.abs(pt.x - cart.downX) > 8) hasMovedCart = true;
        const prevX = cart.x;
        cart.targetX = Math.max(42, Math.min(width - 42, pt.x + cart.dragOffsetX));
        if (!cart.gliding) {
          cart.x = cart.targetX;
          cart.wheelRot += (cart.x - prevX) * 0.06;
        }
      } else if (type === 'pointerup' || type === 'pointercancel') {
        cart.dragging = false;
        cart.gliding = false;
      }
    },
    draw(ctx, w, h) {
      const safe = bridge.getSafeRect();
      const climax = phase === 'play' && (stagesCleared >= 3 || dragonFuryTimer > 0);

      // 0. Offscreen-baked Night-Festival Sky (100% immune to C2D-06, Android CanvasGradient bugs, & shake seams!)
      if (climax) {
        drawCachedBg(ctx, w, h, '#220614', '#330612', '#650D20');
      } else {
        drawCachedBg(ctx, w, h, '#1A0510', '#2A0610', '#4A0A18');
      }

      ctx.save();
      juice.applyShake(ctx, w, h);

      // 1. Rich Architectural Temple-Fair Palace Stage (Eaves, 4 Swaying Lanterns, String Lights, Wooden Stage Rail)
      drawTemplePalaceStage(ctx, w, h, safe, eavesY, floorY, time);

      // 2. Clean 52px Crimson-Gold Warning Carpet (Anti-AFK Boss Telegraph)
      if (warningLane) {
        drawWarningCarpet(ctx, warningLane, cartY, floorY, w, time);
      }

      // 3. Interactive Festive Stage Props (Golden Gong, Firecracker Barrel, Blessing Lantern, Lucky Pouch)
      for (let i = 0; i < props.length; i++) {
        drawStageProp(ctx, props[i], assets, time);
      }

      // 4. Expressive Nian-Monster Boss
      if (activeBoss) {
        drawNianBoss(ctx, activeBoss, assets.getHunter(activeBoss.hunterId), time);
      }

      // 5. Escalating Festive Artillery Projectiles
      const fishImg = assets.getProp('prop_fish');
      for (let i = 0; i < projectiles.length; i++) {
        drawArtilleryProjectile(ctx, projectiles[i], fishImg, time);
      }

      // 6. Indestructible Nian Fire Embroidered Ball (年兽烈焰火绣球)
      if (fireBall) {
        drawFireEmbroideredBall(ctx, fireBall, time);
      }

      // 7. Sacred Fire Upgrade Tokens & Magnetized Golden Ingots / '福' Coins
      for (let i = 0; i < upgradeTokens.length; i++) {
        drawUpgradeFireToken(ctx, upgradeTokens[i], time);
      }

      for (let i = 0; i < magnetCoins.length; i++) {
        const c = magnetCoins[i];
        if (c.isIngot) {
          drawGoldIngot(ctx, c.x, c.y, 0.56, Math.sin(c.spin) * 0.34, 0);
        } else {
          ctx.save();
          ctx.translate(c.x, c.y);
          ctx.scale(Math.max(0.28, Math.abs(Math.cos(c.spin))), 1);
          ctx.fillStyle = '#FFD43B';
          ctx.beginPath();
          ctx.arc(0, 0, 7.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#FFFBEB';
          ctx.lineWidth = 1.4;
          ctx.stroke();
          ctx.fillStyle = '#991B1B';
          ctx.font = '900 8px "PingFang SC", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('福', 0, 0.5);
          ctx.restore();
        }
      }

      // 8. Ornate Compact Lion-Dance Eggy Chariot
      drawLionChariot(ctx, cart, cartY, fireLv, overclockTier, dragonFuryTimer, invulnTimer, assets, w, time);

      // 9. Clean Custom Geometric Firework Blooms & Chain Arcs + Juice
      drawCustomFx(ctx, customFx);
      juice.draw(ctx);

      // 10. Throttled 4-Slot Non-Overlapping Combat Callouts
      for (let i = 0; i < 4; i++) {
        const c = callouts[i];
        if (!c) continue;
        const a = Math.max(0, Math.min(1, c.life / 0.28));
        const pop = 1 + Math.max(0, (c.life / c.maxLife - 0.72) * 1.1);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.translate(c.x, c.y);
        ctx.scale(pop, pop);
        ctx.font = `900 ${c.size}px "PingFang SC", "Microsoft YaHei", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 5.5;
        ctx.strokeStyle = 'rgba(20, 4, 10, 0.90)';
        ctx.strokeText(c.text, 0, 0, w - 28);
        ctx.fillStyle = c.color;
        ctx.fillText(c.text, 0, 0, w - 28);
        ctx.restore();
      }

      // 11. 0.3s Onboarding Finger Cue ONLY before first slide (> 8px)
      if (!hasMovedCart && phase === 'play' && !warningLane) {
        const slideX = w * 0.5 + Math.sin(time * 3.8) * 52;
        drawFeedFingerCue(ctx, slideX, cartY - 62, time, '左右滑动醒狮花车');
      }

      ctx.restore();

      // 12. Boss HP Bar cleanly anchored right under the Palace Eaves (`eavesY = safe.top + 68`)
      if (activeBoss) {
        drawBossPlaqueBar(ctx, w, safe.top + 76, activeBoss);
      }

      // 13. Capsule-Safe 2-Row Endless Top HUD inside Palace Roof Header (`0 .. eavesY`)
      const topY = safe.top + 18;
      hudRow1Y = topY;
      const row1Right = Math.min(safe.right, bridge.getRightSafeX(topY, 6));
      const tier = WEAPON_TIERS[fireLv - 1];
      const ocTag = overclockTier > 0 ? `+${overclockTier}` : '';

      const scoreW = 94;
      drawBadge(ctx, safe.left + scoreW * 0.5, topY, `🏮 ${score.toLocaleString()}`, {
        bg: 'rgba(36, 4, 10, 0.88)',
        color: '#FFD43B',
        border: '#FFD43B',
        fontSize: 13,
        padX: 9,
        h: 28,
        maxWidth: scoreW,
      });

      soundRect = drawSoundButton(ctx, row1Right - 18, topY, audio.muted);

      const midLeft = safe.left + scoreW + 5;
      const midRight = row1Right - 40;
      const midW = Math.max(106, midRight - midLeft);
      const heartStr = '❤️'.repeat(hearts) + '🖤'.repeat(Math.max(0, 3 - hearts));
      drawBadge(ctx, midLeft + midW * 0.5, topY, `${heartStr} · Lv.${fireLv}${ocTag} ${tier.shortName}`, {
        bg: 'rgba(36, 4, 10, 0.88)',
        color: '#FFF3BF',
        border: fireLv >= 5 ? '#E879F9' : 'rgba(255, 212, 59, 0.55)',
        fontSize: 11.5,
        padX: 8,
        h: 28,
        maxWidth: midW,
      });

      const row2Y = safe.top + 47;
      hudRow2Y = row2Y;
      const row2Right = Math.min(safe.right, bridge.getRightSafeX(row2Y, 6));
      const cashW = 78;
      const cashCx = row2Right - cashW * 0.5;
      cashOutRect = phase === 'play'
        ? drawCashOutChip(ctx, cashCx, row2Y, '🏆结算', { w: cashW, h: 25 })
        : null;

      const zLeft = safe.left;
      const zRight = cashCx - cashW * 0.5 - 8;
      const zW = Math.max(128, zRight - zLeft);
      drawZeigarnikBar(ctx, zLeft + zW * 0.5, row2Y, goal, score, {
        w: zW,
        h: 21,
        fill: '#FACC15',
        fillHot: '#FB7185',
      });

      // 14. Clean Result Card (Palace Defense Breach vs Voluntary Cash-Out)
      if (phase === 'over') {
        const snap = goal.getSnapshot(score);
        if (defeated) {
          resultBtns = drawResultCard(ctx, w, h, {
            title: '城防失守 · 年兽反扑',
            scoreText: `${score.toLocaleString()} 分`,
            badge: `${tier.icon} Lv.${fireLv}${ocTag} ${tier.shortName} · ${snap.currentRank}`,
            subtitle: `连斩年兽 ${stagesCleared} 头 · 敲震天锣 ${gongsRung} 次`,
            img: assets.getEggy('yellow', 'pose'),
            accent: '#FB7185',
            btnLabel: '重整醒狮炮再战!',
          });
        } else {
          resultBtns = drawResultCard(ctx, w, h, {
            title: '无尽年兽潮 · 凯旋收兵',
            scoreText: `${score.toLocaleString()} 分`,
            badge: `${tier.icon} Lv.${fireLv}${ocTag} ${tier.shortName} · ${snap.currentRank}`,
            subtitle: `连斩年兽 ${stagesCleared} 头 · 敲震天锣 ${gongsRung} 次`,
            img: assets.getEggy('red', 'pose'),
            accent: '#FFD43B',
            btnLabel: '再轰无尽年兽潮!',
          });
        }
      }
    },
    cancel() {
      cart.dragging = false;
      cart.gliding = false;
    },
  };
}
