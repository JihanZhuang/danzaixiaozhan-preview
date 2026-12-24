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

const FIRE_TIERS = [
  { lv: 1, minScore: 0, name: '单发爆竹', fireInterval: 0.095, dmg: 2 },
  { lv: 2, minScore: 220, name: '双管速射', fireInterval: 0.088, dmg: 2 },
  { lv: 3, minScore: 650, name: '三道扇形炮', fireInterval: 0.084, dmg: 3 },
  { lv: 4, minScore: 1300, name: '双僚机护航', fireInterval: 0.080, dmg: 3 },
  { lv: 5, minScore: 2150, name: '彩虹加特林', fireInterval: 0.072, dmg: 4 },
];

const NIAN_BOSS_WAVES = [
  { triggerElapsed: 8.5, hunterId: 'clown', title: '惊魂年兽·小丑', hp: 85, reward: 488, scale: 112, fireCd: 2.30 },
  { triggerElapsed: 20.5, hunterId: 'shenzhao', title: '烈焰年兽·沈昭', hp: 165, reward: 888, scale: 118, fireCd: 1.95 },
  { triggerElapsed: 32.0, hunterId: 'elephant', title: '黄金年兽王·疯象', hp: 280, reward: 1688, scale: 132, fireCd: 1.65 },
];

function drawNianHorns(ctx, cx, cy, scale = 1) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.scale(s, 1);
    const g = ctx.createLinearGradient(10, 6, 36, -28);
    g.addColorStop(0, '#D97706');
    g.addColorStop(0.5, '#FFD43B');
    g.addColorStop(1, '#FFFBEB');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(10, 4);
    ctx.quadraticCurveTo(35, -6, 37, -29);
    ctx.quadraticCurveTo(21, -18, 21, 6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#92400E';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = '#EF233C';
  ctx.beginPath();
  ctx.arc(0, 4, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FFD43B';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

function drawNumberedOrb(ctx, orb, time) {
  const { x, y, r, hp, maxHp, splitGen, kind, flash, squash } = orb;
  const sq = squash > 0 ? Math.sin(squash * Math.PI) * 0.17 : 0;
  const isGiantSplit = splitGen === 0 && maxHp >= 14 && kind !== 'pinata';

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1 + sq, 1 - sq * 0.85);

  if (kind === 'pinata') {
    const glow = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.45);
    glow.addColorStop(0, 'rgba(253, 224, 71, 0.65)');
    glow.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.45, 0, Math.PI * 2);
    ctx.fill();

    const g = ctx.createRadialGradient(-r * 0.25, -r * 0.25, 3, 0, 0, r);
    g.addColorStop(0, '#FFFBEB');
    g.addColorStop(0.5, '#FFD43B');
    g.addColorStop(1, '#B45309');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.06, r * 0.94, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#EF233C';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.strokeStyle = '#EF233C';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, r * 0.94);
    ctx.lineTo(Math.sin(time * 7 + orb.seed) * 4, r * 1.32);
    ctx.stroke();
  } else {
    if (isGiantSplit) {
      // Glowing outer crown ring indicating Classic Ball-Blast Giant Split-Orb!
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.72)';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, r + 5, time * 1.6, time * 1.6 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    const g = ctx.createRadialGradient(-r * 0.28, -r * 0.28, 3, 0, 0, r);
    if (isGiantSplit) {
      g.addColorStop(0, '#FDA4AF');
      g.addColorStop(0.52, '#BE123C');
      g.addColorStop(1, '#4C0519');
    } else if (splitGen > 0) {
      g.addColorStop(0, '#FDBA74');
      g.addColorStop(0.55, '#EA580C');
      g.addColorStop(1, '#7C2D12');
    } else {
      g.addColorStop(0, '#FF8787');
      g.addColorStop(0.55, '#E03131');
      g.addColorStop(1, '#7F0A17');
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = isGiantSplit ? '#FEF08A' : '#FFD43B';
    ctx.lineWidth = isGiantSplit ? 3.4 : 2.8;
    ctx.stroke();

    // Twin split pips on Giant Split-Orbs
    if (isGiantSplit) {
      for (const s of [-1, 1]) {
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(s * (r - 4), 0, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.strokeStyle = 'rgba(255, 243, 191, 0.35)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.78, -Math.PI * 0.8, -Math.PI * 0.2);
    ctx.stroke();
  }

  if (flash > 0) {
    ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.82, flash)})`;
    ctx.beginPath();
    ctx.arc(0, 0, r + 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const fontSize = Math.max(15, Math.min(26, Math.round(r * 0.76)));
  ctx.font = `900 ${fontSize}px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 4.5;
  ctx.strokeStyle = 'rgba(20, 4, 10, 0.88)';
  const txt = `${Math.ceil(hp)}`;
  ctx.strokeText(txt, 0, 1);
  ctx.fillStyle = kind === 'pinata' ? '#FFFDF0' : '#FFFFFF';
  ctx.fillText(txt, 0, 1);

  ctx.restore();
}

function drawFlameDangerLane(ctx, lane, cartY, floorY, w, time) {
  const prog = 1 - Math.max(0, lane.timer / lane.maxTimer); // 0 -> 1
  const halfW = 24;
  const pulse = 0.55 + 0.45 * Math.abs(Math.sin(time * 22));

  ctx.save();

  // Glowing vertical crimson danger column
  const lg = ctx.createLinearGradient(lane.x - halfW, 0, lane.x + halfW, 0);
  lg.addColorStop(0, 'rgba(239, 35, 60, 0.04)');
  lg.addColorStop(0.5, `rgba(239, 35, 60, ${0.22 + prog * 0.26})`);
  lg.addColorStop(1, 'rgba(239, 35, 60, 0.04)');
  ctx.fillStyle = lg;
  ctx.fillRect(lane.x - halfW, lane.originY, halfW * 2, floorY - lane.originY);

  // Dashed side rails
  ctx.strokeStyle = `rgba(255, 89, 94, ${0.55 + pulse * 0.4})`;
  ctx.lineWidth = 2.2;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(lane.x - halfW, lane.originY);
  ctx.lineTo(lane.x - halfW, floorY);
  ctx.moveTo(lane.x + halfW, lane.originY);
  ctx.lineTo(lane.x + halfW, floorY);
  ctx.stroke();
  ctx.setLineDash([]);

  // Animated downward flame chevrons scrolling down the lane
  const spanH = Math.max(80, floorY - lane.originY - 30);
  ctx.strokeStyle = `rgba(254, 240, 138, ${0.5 + pulse * 0.45})`;
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  for (let k = 0; k < 4; k++) {
    const cy = lane.originY + 24 + (((time * 260 + k * (spanH / 4)) % spanH));
    ctx.beginPath();
    ctx.moveTo(lane.x - 11, cy - 7);
    ctx.lineTo(lane.x, cy + 3);
    ctx.lineTo(lane.x + 11, cy - 7);
    ctx.stroke();
  }

  // Shrinking lock-on target bullseye at cart altitude
  const targetY = cartY - 12;
  const ringR = 32 - prog * 11;
  ctx.strokeStyle = '#FF595E';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.arc(lane.x, targetY, ringR, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = 'rgba(239, 35, 60, 0.28)';
  ctx.beginPath();
  ctx.arc(lane.x, targetY, 16, 0, Math.PI * 2);
  ctx.fill();

  // High-contrast warning tag clamped safely inside screen bounds
  const badgeX = Math.max(66, Math.min(w - 66, lane.x));
  drawBadge(ctx, badgeX, cartY - 94, '⚠️ 躲开火球!', {
    bg: 'rgba(185, 28, 28, 0.94)',
    color: '#FEF08A',
    border: '#FFFBEB',
    fontSize: 12.5,
    padX: 10,
    h: 24,
  });

  ctx.restore();
}

function drawFlameMeteor(ctx, m, floorY, time) {
  ctx.save();

  // Subtle guiding danger line ahead of falling meteor
  ctx.strokeStyle = 'rgba(239, 35, 60, 0.36)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(m.x, m.y + m.r);
  ctx.lineTo(m.x, floorY);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.translate(m.x, m.y);

  // Roaring upward flame tail
  const flicker = Math.sin(time * 34 + m.x) * 5;
  const tg = ctx.createLinearGradient(0, 6, 0, -68);
  tg.addColorStop(0, 'rgba(254, 240, 138, 0.95)');
  tg.addColorStop(0.38, 'rgba(249, 115, 22, 0.85)');
  tg.addColorStop(0.75, 'rgba(220, 38, 38, 0.45)');
  tg.addColorStop(1, 'rgba(220, 38, 38, 0)');
  ctx.fillStyle = tg;
  ctx.beginPath();
  ctx.moveTo(-m.r * 0.95, 0);
  ctx.quadraticCurveTo(-m.r * 0.65, -38, flicker, -70);
  ctx.quadraticCurveTo(m.r * 0.65, -38, m.r * 0.95, 0);
  ctx.closePath();
  ctx.fill();

  // Outer indestructible crimson-gold fire halo
  const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, m.r * 1.75);
  aura.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  aura.addColorStop(0.45, 'rgba(251, 146, 60, 0.72)');
  aura.addColorStop(1, 'rgba(239, 35, 60, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, m.r * 1.75, 0, Math.PI * 2);
  ctx.fill();

  // Molten meteor core
  const cg = ctx.createRadialGradient(-4, -4, 2, 0, 0, m.r);
  cg.addColorStop(0, '#FFFFFF');
  cg.addColorStop(0.38, '#FEF08A');
  cg.addColorStop(0.72, '#F97316');
  cg.addColorStop(1, '#B91C1C');
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.arc(0, 0, m.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FFFBEB';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  ctx.restore();
}

function drawCapsule(ctx, cap, time, fishImg, eggyImg) {
  ctx.save();
  ctx.translate(cap.x, cap.y);
  const pulse = 1 + Math.sin(time * 9) * 0.06;
  ctx.scale(pulse, pulse);

  const isFish = cap.kind === 'fish_spread';
  const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, 34);
  aura.addColorStop(0, isFish ? 'rgba(56, 189, 248, 0.82)' : 'rgba(244, 114, 182, 0.82)');
  aura.addColorStop(1, 'rgba(255, 212, 59, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = isFish ? '#0284C7' : '#BE185D';
  ctx.beginPath();
  ctx.arc(0, 0, 21, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FDE047';
  ctx.lineWidth = 2.8;
  ctx.stroke();

  if (isFish && fishImg) {
    drawSprite(ctx, fishImg, 0, 0, 34, 34, { rot: time * 2.5 });
  } else if (eggyImg) {
    drawSprite(ctx, eggyImg, 0, 0, 34, 34);
  }

  drawBadge(ctx, 0, -28, isFish ? '🐟 火力升级!' : '🥚 僚机升级!', {
    bg: 'rgba(20, 5, 16, 0.88)',
    color: '#FDE047',
    border: '#FDE047',
    fontSize: 11,
    padX: 7,
    h: 19,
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
    ['hunters', 'clown'],
    ['hunters', 'shenzhao'],
    ['hunters', 'elephant'],
    ['props', 'prop_fish'],
  ]);

  const juice = createJuice();
  const ORB_GRAVITY = 410;

  let width = 390;
  let height = 720;
  let cartY = 648;
  let floorY = 666;
  let time = 0;

  let phase = 'play'; // 'play' | 'over'
  let defeated = false;
  let timeLeft = GAME_DURATION;
  let score = 0;
  let hearts = 3;
  let invulnTimer = 0;
  let fireLv = 1; // 1..5
  let overdriveTimer = 0;
  let bossWaveIdx = 0;
  let bossesDefeated = 0;
  let poppedOrbs = 0;
  let dodgeStreak = 0;
  let hasMovedCart = false;

  const bgCache = {
    ctx: null,
    key: '',
    normal: null,
    frenzy: null,
    lv5: null,
    lv5Frenzy: null,
  };

  const cart = {
    x: 195,
    targetX: 195,
    wheelRot: 0,
    recoil: 0,
    dragging: false,
    dragOffsetX: 0,
    downX: 0,
    gliding: false,
  };

  let fireTimer = 0;
  let wingmanFireTimer = 0;
  let orbSpawnTimer = 0.4;
  let aerialFireballTimer = 2.0;
  let hitSfxTimer = 0;

  const bullets = [];
  const orbs = [];
  const magnetCoins = [];
  const capsules = [];
  const flameLanes = [];
  const flameMeteors = [];
  let activeBoss = null;

  let soundRect = null;
  let resultBtns = { btnRect: null, extraRect: null };

  function updateLayout(w, h) {
    width = w;
    height = h;
    const safe = bridge.getSafeRect();
    cartY = safe.bottom - 58;
    floorY = cartY + 18;
    cart.x = Math.max(44, Math.min(w - 44, cart.x));
    cart.targetX = Math.max(44, Math.min(w - 44, cart.targetX));
  }

  function calcRadiusForHp(hp, isGiantSplit = false) {
    const base = Math.max(19, Math.min(40, 18 + Math.sqrt(Math.max(1, hp)) * 3.8));
    return isGiantSplit ? Math.min(43, base + 3) : base;
  }

  function upgradeFirepower(targetLv, reasonText) {
    if (targetLv > fireLv && fireLv < 5) {
      fireLv = Math.min(5, targetLv);
      const spec = FIRE_TIERS[fireLv - 1];
      audio.play('win', 0.80, 1.04 + fireLv * 0.04);
      audio.play('combo', 0.82, 1.18);
      juice.flash('#FEF08A', 0.18, 0.08);
      juice.punch(10, 0, -1, 0.022);
      juice.ring(cart.x, cartY - 18, 115, '#FDE047');
      juice.floatText(
        width * 0.5,
        Math.max(140, cartY - 110),
        reasonText || `🔥 火力进化 Lv.${fireLv} · ${spec.name}!`,
        '#FDE047',
        22
      );
    }
  }

  function addScore(pts) {
    score += pts;
    progress.score = score;
    for (let i = FIRE_TIERS.length - 1; i >= 0; i--) {
      if (score >= FIRE_TIERS[i].minScore && FIRE_TIERS[i].lv > fireLv) {
        upgradeFirepower(FIRE_TIERS[i].lv);
        break;
      }
    }
  }

  function spawnMagnetCoins(ox, oy, count, coinValue) {
    const allowed = Math.min(count, Math.max(3, 85 - magnetCoins.length));
    for (let i = 0; i < allowed; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 95 + Math.random() * 195;
      magnetCoins.push({
        x: ox + (Math.random() - 0.5) * 16,
        y: oy + (Math.random() - 0.5) * 16,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 95,
        age: 0,
        val: i === 0 ? coinValue : 0,
        r: 7 + (i % 3) * 1.4,
        spin: Math.random() * 6.28,
      });
    }
  }

  function spawnPowerCapsule(ox, oy, forcedKind) {
    if (capsules.length >= 3) return;
    const kind = forcedKind || (fireLv === 3 ? 'eggy_wingmen' : (Math.random() < 0.5 ? 'fish_spread' : 'eggy_wingmen'));
    capsules.push({
      kind,
      x: Math.max(40, Math.min(width - 40, ox)),
      y: oy,
      vy: 145,
    });
  }

  function spawnBouncingOrb(customX, customY, isPinata = false, opts = null) {
    const safe = bridge.getSafeRect();
    const elapsed = GAME_DURATION - timeLeft;
    const splitGen = (opts && opts.splitGen) || 0;
    const baseHp = 5 + Math.floor(elapsed * 0.44) + (fireLv - 1) * 4;
    const hpChoices = [
      Math.max(4, Math.round(baseHp * 0.65)),
      Math.max(6, baseHp),
      Math.max(14, Math.round(baseHp * 1.48)), // Giant Split-Orb candidate!
    ];
    const hp = opts && opts.hp != null
      ? opts.hp
      : (isPinata
        ? Math.max(8, Math.round(baseHp * 1.15))
        : hpChoices[Math.floor(Math.random() * hpChoices.length)]);
    const isGiantSplit = splitGen === 0 && hp >= 14 && !isPinata;
    const r = calcRadiusForHp(hp, isGiantSplit);

    const fromLeft = Math.random() < 0.5;
    const x = customX != null ? customX : (fromLeft ? r + 18 + Math.random() * 70 : width - r - 18 - Math.random() * 70);
    const y = customY != null ? customY : safe.top + 66 + Math.random() * 44;
    const vx = opts && opts.vx != null
      ? opts.vx
      : (fromLeft ? 1 : -1) * (66 + Math.random() * 58);

    const peakY = splitGen > 0
      ? (safe.top + 145 + Math.random() * (height * 0.18))
      : (safe.top + 88 + Math.random() * (height * 0.24));
    const bounceH = Math.max(180, floorY - r - peakY);
    const bounceVy = -Math.sqrt(2 * ORB_GRAVITY * bounceH);

    orbs.push({
      kind: isPinata ? 'pinata' : 'orb',
      splitGen,
      x,
      y,
      vx,
      vy: opts && opts.vy != null ? opts.vy : 20 + Math.random() * 40,
      bounceVy,
      hp,
      maxHp: hp,
      r,
      reward: hp * 8 + (isPinata ? 88 : 20),
      flash: 0,
      squash: 0,
      seed: Math.random() * 10,
    });
  }

  function lockFlameLaneAtCart(originY, customSpeed = 0) {
    if (flameLanes.length >= 2) return;
    const elapsed = GAME_DURATION - timeLeft;
    const lockedX = Math.max(44, Math.min(width - 44, cart.x));
    const vy = customSpeed > 0 ? customSpeed : (440 + Math.min(80, elapsed * 1.8));
    flameLanes.push({
      x: lockedX,
      originY,
      timer: 0.70,
      maxTimer: 0.70,
      vy,
    });
    audio.play('alarm', 0.46, 1.32);
  }

  function spawnNianBoss(spec) {
    const safe = bridge.getSafeRect();
    activeBoss = {
      hunterId: spec.hunterId,
      title: spec.title,
      x: width * 0.5,
      y: safe.top + 70,
      targetY: safe.top + 148,
      vx: 96,
      hp: spec.hp,
      maxHp: spec.hp,
      reward: spec.reward,
      size: spec.scale,
      r: spec.scale * 0.42,
      flash: 0,
      squash: 0,
      tossTimer: 3.1,
      fireballCd: spec.fireCd || 2.1,
      fireballTimer: 1.0, // Lock first anti-AFK fireball lane quickly!
    };
    audio.play('alarm', 0.72, 1.1);
    audio.play('rocket', 0.75, 0.92);
    juice.punch(11, 0, 1, 0.022);
    juice.floatText(width * 0.5, safe.top + 96, `👹 ${spec.title}来袭 · 小心锁敌火球!`, '#FFD43B', 20);
  }

  function fireMainCannon() {
    const spec = FIRE_TIERS[fireLv - 1];
    const dmg = spec.dmg + (overdriveTimer > 0 ? 2 : 0);
    const muzzleY = cartY - 52;
    cart.recoil = 1;

    if (fireLv === 1) {
      bullets.push({ x: cart.x, y: muzzleY, vx: 0, vy: -760, r: 7, dmg, kind: 'cracker', color: '#FFD43B' });
    } else if (fireLv === 2) {
      bullets.push({ x: cart.x - 12, y: muzzleY, vx: 0, vy: -780, r: 7, dmg, kind: 'cracker', color: '#FFD43B' });
      bullets.push({ x: cart.x + 12, y: muzzleY, vx: 0, vy: -780, r: 7, dmg, kind: 'cracker', color: '#FFD43B' });
    } else if (fireLv === 3 || fireLv === 4) {
      const angles = [-0.14, 0, 0.14];
      for (let i = 0; i < 3; i++) {
        const a = angles[i];
        bullets.push({
          x: cart.x + i * 10 - 10,
          y: muzzleY,
          vx: Math.sin(a) * 800,
          vy: -Math.cos(a) * 800,
          r: 8.5,
          dmg,
          kind: 'gold_shell',
          color: '#FDE047',
        });
      }
    } else {
      const angles = [-0.26, -0.13, 0, 0.13, 0.26];
      const rainbow = ['#F472B6', '#FDE047', '#38BDF8', '#6EE7B7', '#C084FC'];
      for (let i = 0; i < 5; i++) {
        const a = angles[i];
        const isFishShot = (i === 2) || (overdriveTimer > 0 && i % 2 === 0);
        bullets.push({
          x: cart.x + (i - 2) * 8,
          y: muzzleY,
          vx: Math.sin(a) * 840,
          vy: -Math.cos(a) * 840,
          r: isFishShot ? 13 : 8.5,
          dmg: isFishShot ? dmg + 3 : dmg,
          kind: isFishShot ? 'rainbow_fish' : 'rainbow_cracker',
          color: rainbow[i],
          rot: Math.random() * 6.28,
        });
      }
    }
  }

  function fireWingmen() {
    if (fireLv < 4) return;
    const wy = cartY - 20;
    const leftX = Math.max(20, cart.x - 54);
    const rightX = Math.min(width - 20, cart.x + 54);
    bullets.push({ x: leftX, y: wy, vx: -18, vy: -760, r: 6.5, dmg: 2, kind: 'wing_pink', color: '#FF7EB6' });
    bullets.push({ x: rightX, y: wy, vx: 18, vy: -760, r: 6.5, dmg: 2, kind: 'wing_blue', color: '#38BDF8' });
  }

  function popOrb(index) {
    const orb = orbs[index];
    if (!orb) return;
    orbs.splice(index, 1);
    poppedOrbs++;

    const shouldSplit = orb.splitGen === 0 && orb.maxHp >= 14 && orb.kind !== 'pinata';

    audio.playCombo('pop', Math.min(9, poppedOrbs % 10), 0.78);
    audio.play('coin', 0.68, 1.12);

    if (shouldSplit) {
      // Classic Ball-Blast Giant Split-Orb Crunch: 45ms Hitstop + Cross-Slash + 2 Fast-Bouncing Child Orbs!
      juice.hitStop(0.045);
      juice.slash(orb.x, orb.y, 0.34, orb.r * 3.2, '#FFFBEB', 7.5, true);
      juice.punch(9, 0, -1, 0.020);
      if (orbs.length < 13) {
        const childHp = Math.max(4, Math.round(orb.maxHp * 0.42));
        const spdX = 110 + Math.random() * 44;
        spawnBouncingOrb(Math.max(26, orb.x - 14), orb.y, false, {
          hp: childHp,
          splitGen: 1,
          vx: -spdX,
          vy: -235,
        });
        spawnBouncingOrb(Math.min(width - 26, orb.x + 14), orb.y, false, {
          hp: childHp,
          splitGen: 1,
          vx: spdX,
          vy: -235,
        });
      }
    } else {
      juice.slash(orb.x, orb.y, Math.random() * 3.14, orb.r * 2.4, '#FFD43B', 5.5, false);
      juice.punch(orb.kind === 'pinata' ? 8 : 4.5, 0, -1, orb.kind === 'pinata' ? 0.016 : 0.008);
    }

    juice.burst(
      orb.x,
      orb.y,
      orb.kind === 'pinata' || shouldSplit ? 22 : 14,
      ['#FFD43B', '#FF595E', '#FFF3BF', '#38BDF8'],
      280,
      6.2
    );
    juice.ring(orb.x, orb.y, orb.r * 2.2, '#FFD43B');

    spawnMagnetCoins(orb.x, orb.y, orb.kind === 'pinata' ? 14 : 7, orb.reward);
    if (orb.kind === 'pinata' || (fireLv < 5 && poppedOrbs % 6 === 0)) {
      spawnPowerCapsule(orb.x, orb.y);
    }
  }

  function defeatActiveBoss() {
    if (!activeBoss) return;
    const b = activeBoss;
    activeBoss = null;
    bossesDefeated++;

    audio.play('slam', 0.90, 0.96);
    audio.play('firework', 0.92, 1.02);
    audio.play('win', 0.88, 1.06);

    juice.hitStop(0.058);
    juice.flash('#FEF08A', 0.30, 0.12);
    juice.slash(b.x, b.y, 0.38, b.size * 1.65, '#FFFBEB', 10, true);
    juice.punch(18, 0, -1, 0.036);
    juice.burst(b.x, b.y, 46, ['#FFD43B', '#FF595E', '#FFFBEB', '#38BDF8', '#F472B6'], 420, 8.5);
    juice.ring(b.x, b.y, 175, '#FFD43B');
    juice.ring(b.x, b.y, 120, '#FF595E');

    spawnMagnetCoins(b.x, b.y, 32, b.reward);
    spawnPowerCapsule(b.x - 18, b.y + 10, fireLv === 3 ? 'eggy_wingmen' : 'fish_spread');
    juice.floatText(width * 0.5, b.y, `💥 轰飞${b.title}! +${b.reward}福分`, '#FDE047', 24);
  }

  function triggerCartProtectiveShockwave(fromFireball = false) {
    hearts = Math.max(0, hearts - 1);
    invulnTimer = 1.55;
    dodgeStreak = 0;

    audio.play('slam', 0.86, 1.04);
    audio.play('boing', 0.82, 0.92);
    juice.hitStop(0.052);
    juice.flash('#EF233C', 0.32, 0.12);
    juice.punch(16, 0, 1, 0.028);
    juice.ring(cart.x, cartY - 12, 195, '#FF595E');
    juice.burst(cart.x, cartY - 16, 26, ['#FF595E', '#FFD43B', '#FFFBEB'], 340, 7);

    for (let i = orbs.length - 1; i >= 0; i--) {
      const o = orbs[i];
      o.vy = Math.min(o.bounceVy, -460);
      o.y = Math.min(o.y, cartY - 88);
      o.hp = Math.max(1, Math.floor(o.hp * 0.55));
      o.r = calcRadiusForHp(o.hp, o.splitGen === 0 && o.maxHp >= 14 && o.kind !== 'pinata');
      o.flash = 1;
    }

    if (hearts <= 0) {
      for (let i = 0; i < magnetCoins.length; i++) {
        if (magnetCoins[i].val > 0) score += magnetCoins[i].val;
      }
      magnetCoins.length = 0;
      flameLanes.length = 0;
      flameMeteors.length = 0;
      defeated = true;
      phase = 'over';
      progress.score = score;
      audio.play('fail', 0.82); // Real defeat audio (NOT 'win'!)
    } else {
      const msg = fromFireball
        ? `🔥 被年兽火球命中! 剩余 ❤️×${hearts}`
        : `🛡️ 护体震波弹飞全场! 剩余 ❤️×${hearts}`;
      juice.floatText(width * 0.5, cartY - 96, msg, '#FCA5A5', 20);
    }
  }

  function resetGame() {
    phase = 'play';
    defeated = false;
    timeLeft = GAME_DURATION;
    score = 0;
    hearts = 3;
    invulnTimer = 0;
    fireLv = 1;
    overdriveTimer = 0;
    bossWaveIdx = 0;
    bossesDefeated = 0;
    poppedOrbs = 0;
    dodgeStreak = 0;
    hasMovedCart = false;
    cart.x = width * 0.5;
    cart.targetX = width * 0.5;
    cart.recoil = 0;
    cart.dragging = false;
    cart.gliding = false;
    fireTimer = 0.02;
    wingmanFireTimer = 0.08;
    orbSpawnTimer = 0.45;
    aerialFireballTimer = 1.6;
    bullets.length = 0;
    orbs.length = 0;
    magnetCoins.length = 0;
    capsules.length = 0;
    flameLanes.length = 0;
    flameMeteors.length = 0;
    activeBoss = null;
    juice.clear();

    const safe = bridge.getSafeRect();
    const firstOrbY = safe.top + 135;
    spawnBouncingOrb(cart.x, firstOrbY, false, { hp: 4, vx: 10, vy: 28 });
    spawnBouncingOrb(Math.min(width - 48, cart.x + 58), safe.top + 148, true, { hp: 6, vx: -24, vy: 22 });

    const muzzleY = cartY - 52;
    const shot1Y = Math.min(muzzleY - 24, firstOrbY + 108);
    const shot2Y = Math.min(muzzleY - 8, firstOrbY + 176);
    bullets.push(
      { x: cart.x, y: shot1Y, vx: 0, vy: -780, r: 7, dmg: 2, kind: 'cracker', color: '#FFD43B' },
      { x: cart.x, y: shot2Y, vx: 0, vy: -780, r: 7, dmg: 2, kind: 'cracker', color: '#FFD43B' }
    );
  }

  return {
    playable() { return true; },
    layout(w, h) {
      const first = time === 0 && poppedOrbs === 0 && (orbs.length === 0 || w !== width || h !== height);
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
      if (overdriveTimer > 0) overdriveTimer = Math.max(0, overdriveTimer - simDt);
      if (hitSfxTimer > 0) hitSfxTimer = Math.max(0, hitSfxTimer - dt);
      if (cart.recoil > 0) cart.recoil = Math.max(0, cart.recoil - dt * 11);

      // Silky 1:1 cart horizontal control (kept on raw dt so dodging stays instant even during hitstop!)
      const prevCartX = cart.x;
      if (cart.dragging && !cart.gliding) {
        cart.x = cart.targetX;
      } else {
        cart.x += (cart.targetX - cart.x) * Math.min(1, dt * 32);
        if (cart.gliding && Math.abs(cart.targetX - cart.x) < 2) {
          cart.x = cart.targetX;
          cart.gliding = false;
        }
      }
      cart.x = Math.max(44, Math.min(width - 44, cart.x));
      cart.wheelRot += (cart.x - prevCartX) * 0.06;

      // Magnetize burst gold coins straight into cart!
      for (let i = magnetCoins.length - 1; i >= 0; i--) {
        const c = magnetCoins[i];
        c.age += simDt;
        c.spin += simDt * 14;
        if (c.age < 0.20) {
          c.vy += 420 * simDt;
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
          const pullSpd = 540 + c.age * 420;
          c.x += (dx / dist) * pullSpd * simDt;
          c.y += (dy / dist) * pullSpd * simDt;
        }
      }

      if (phase !== 'play') return;

      timeLeft = Math.max(0, timeLeft - simDt);
      if (timeLeft <= 0) {
        for (let i = 0; i < magnetCoins.length; i++) {
          if (magnetCoins[i].val > 0) score += magnetCoins[i].val;
        }
        magnetCoins.length = 0;
        flameLanes.length = 0;
        flameMeteors.length = 0;
        defeated = false;
        phase = 'over';
        progress.score = score;
        audio.play('win', 0.86);
        audio.play('firework', 0.82);
        return;
      }

      const elapsed = GAME_DURATION - timeLeft;
      const safeTop = bridge.getSafeRect().top;

      // Trigger Nian-Monster Boss waves!
      if (!activeBoss && bossWaveIdx < NIAN_BOSS_WAVES.length && elapsed >= NIAN_BOSS_WAVES[bossWaveIdx].triggerElapsed) {
        spawnNianBoss(NIAN_BOSS_WAVES[bossWaveIdx]);
        bossWaveIdx++;
      }

      // Continuous auto-fire
      const tierSpec = FIRE_TIERS[fireLv - 1];
      const interval = tierSpec.fireInterval * (overdriveTimer > 0 ? 0.68 : 1.0);
      fireTimer -= simDt;
      if (fireTimer <= 0) {
        fireTimer = interval;
        fireMainCannon();
      }

      if (fireLv >= 4) {
        wingmanFireTimer -= simDt;
        if (wingmanFireTimer <= 0) {
          wingmanFireTimer = 0.14;
          fireWingmen();
        }
      }

      // Spawn bouncing numbered orbs & gold lantern pinatas
      orbSpawnTimer -= simDt;
      const maxOrbs = activeBoss ? 4 : (timeLeft <= 10 ? 7 : 5);
      if (orbSpawnTimer <= 0 && orbs.length < maxOrbs) {
        const isPinata = Math.random() < 0.24;
        spawnBouncingOrb(null, null, isPinata);
        orbSpawnTimer = activeBoss ? 2.1 : (timeLeft <= 10 ? 1.15 : 1.55);
      }

      // Update active Nian-Monster Boss + Targeted Anti-AFK Fireball Lanes!
      if (activeBoss) {
        const b = activeBoss;
        if (b.flash > 0) b.flash = Math.max(0, b.flash - simDt * 8);
        if (b.squash > 0) b.squash = Math.max(0, b.squash - simDt * 6);
        b.y += (b.targetY - b.y) * Math.min(1, simDt * 3.5);
        b.x += b.vx * simDt;
        const pad = b.r + 24;
        if (b.x < pad) { b.x = pad; b.vx = Math.abs(b.vx); }
        if (b.x > width - pad) { b.x = width - pad; b.vx = -Math.abs(b.vx); }

        b.tossTimer -= simDt;
        if (b.tossTimer <= 0 && orbs.length < 5) {
          b.tossTimer = 3.4;
          spawnBouncingOrb(b.x, b.y + 28, false);
        }

        b.fireballTimer -= simDt;
        if (b.fireballTimer <= 0) {
          b.fireballTimer = b.fireballCd;
          b.squash = 0.9;
          lockFlameLaneAtCart(b.y + 22);
        }
      } else if (elapsed >= 12.0) {
        // Periodic aerial Nian Fireball lanes between Bosses so standing still NEVER coasts!
        aerialFireballTimer -= simDt;
        if (aerialFireballTimer <= 0) {
          aerialFireballTimer = timeLeft <= 10 ? 2.15 : 2.65;
          lockFlameLaneAtCart(safeTop + 54);
        }
      }

      // Update 0.70s Telegraph Flame Lanes -> Launch Indestructible Nian Flame Meteors!
      for (let i = flameLanes.length - 1; i >= 0; i--) {
        const lane = flameLanes[i];
        lane.timer -= simDt;
        if (lane.timer <= 0) {
          flameLanes.splice(i, 1);
          flameMeteors.push({
            x: lane.x,
            y: lane.originY,
            vy: lane.vy,
            r: 18,
            dodgeChecked: false,
          });
          audio.play('rocket', 0.66, 1.22);
        }
      }

      // Update Indestructible Nian Flame Meteors (cannot be destroyed by player bullets!)
      for (let i = flameMeteors.length - 1; i >= 0; i--) {
        const m = flameMeteors[i];
        m.y += m.vy * simDt;

        const dx = Math.abs(m.x - cart.x);
        const dy = Math.abs(m.y - (cartY - 12));
        const hitDx = m.r + 16; // 34px hit threshold
        const hitDy = m.r + 18;

        if (dx <= hitDx && dy <= hitDy) {
          flameMeteors.splice(i, 1);
          if (invulnTimer <= 0) {
            triggerCartProtectiveShockwave(true);
            if (phase !== 'play') return;
          }
          continue;
        }

        // Near-Miss Dodge within 60px outside hit zone -> ⚡ 极限闪避 +68!
        if (!m.dodgeChecked && m.y >= cartY - 4) {
          m.dodgeChecked = true;
          if (dx > hitDx && dx <= hitDx + 60) {
            dodgeStreak++;
            addScore(68);
            audio.playCombo('combo', Math.min(9, dodgeStreak - 1), 0.78);
            juice.slash(cart.x, cartY - 22, 0, 76, '#7DD3FC', 6, false);
            juice.ring(cart.x, cartY - 14, 72, '#38BDF8');
            juice.floatText(cart.x, cartY - 72, '⚡ 极限闪避 +68!', '#7DD3FC', 22);
          }
        }

        if (m.y >= floorY) {
          juice.burst(m.x, floorY, 10, ['#EF233C', '#F97316', '#FFD43B'], 210, 5.2);
          flameMeteors.splice(i, 1);
        }
      }

      // Update falling power-up capsules
      for (let i = capsules.length - 1; i >= 0; i--) {
        const cap = capsules[i];
        cap.y += cap.vy * simDt;
        if (Math.abs(cap.x - cart.x) <= 52 && Math.abs(cap.y - (cartY - 12)) <= 46) {
          capsules.splice(i, 1);
          if (fireLv < 5) {
            const label = cap.kind === 'fish_spread'
              ? `🐟 吃到咸鱼散弹 · 升至 Lv.${fireLv + 1}!`
              : `🥚 召唤六小只助战 · 升至 Lv.${fireLv + 1}!`;
            upgradeFirepower(fireLv + 1, label);
          } else {
            overdriveTimer = 4.8;
            addScore(288);
            audio.play('combo', 0.85, 1.32);
            juice.floatText(cart.x, cartY - 76, '🌈 满级狂暴射速 +288!', '#FDE047', 22);
          }
          continue;
        }
        if (cap.y > height + 40) capsules.splice(i, 1);
      }

      // Update bouncing orbs + cart collision
      for (let i = orbs.length - 1; i >= 0; i--) {
        const o = orbs[i];
        if (o.flash > 0) o.flash = Math.max(0, o.flash - simDt * 8);
        if (o.squash > 0) o.squash = Math.max(0, o.squash - simDt * 6);

        o.vy += ORB_GRAVITY * simDt;
        o.x += o.vx * simDt;
        o.y += o.vy * simDt;

        if (o.x - o.r < 12) {
          o.x = 12 + o.r;
          o.vx = Math.abs(o.vx);
        } else if (o.x + o.r > width - 12) {
          o.x = width - 12 - o.r;
          o.vx = -Math.abs(o.vx);
        }

        if (o.y + o.r >= floorY) {
          o.y = floorY - o.r;
          o.vy = o.bounceVy;
          o.squash = 0.75;
        }

        if (invulnTimer <= 0) {
          const dx = o.x - cart.x;
          const dy = o.y - (cartY - 12);
          const hitDist = o.r + 24;
          if (dx * dx + dy * dy <= hitDist * hitDist) {
            triggerCartProtectiveShockwave(false);
            if (phase !== 'play') return;
          }
        }
      }

      // Update bullets & hit detection against Orbs + Nian-Boss (flameMeteors are indestructible!)
      for (let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i];
        b.x += b.vx * simDt;
        b.y += b.vy * simDt;
        if (b.rot != null) b.rot += simDt * 15;

        if (b.y < safeTop + 26 || b.x < -20 || b.x > width + 20) {
          bullets.splice(i, 1);
          continue;
        }

        let consumed = false;

        for (let j = orbs.length - 1; j >= 0; j--) {
          const o = orbs[j];
          const dx = b.x - o.x;
          const dy = b.y - o.y;
          const rr = b.r + o.r;
          if (dx * dx + dy * dy <= rr * rr) {
            o.hp -= b.dmg;
            o.flash = 1;
            o.squash = 1;
            o.r = calcRadiusForHp(Math.max(1, o.hp), o.splitGen === 0 && o.maxHp >= 14 && o.kind !== 'pinata');
            consumed = true;

            if (hitSfxTimer <= 0) {
              hitSfxTimer = 0.075;
              audio.play('crack', 0.34, 1.15 + Math.random() * 0.25);
            }

            if (o.hp <= 0) {
              popOrb(j);
            }
            break;
          }
        }

        if (consumed) {
          bullets.splice(i, 1);
          continue;
        }

        if (activeBoss) {
          const dx = b.x - activeBoss.x;
          const dy = b.y - activeBoss.y;
          const rr = b.r + activeBoss.r;
          if (dx * dx + dy * dy <= rr * rr) {
            activeBoss.hp -= b.dmg;
            activeBoss.flash = 1;
            activeBoss.squash = 1;
            bullets.splice(i, 1);

            if (hitSfxTimer <= 0) {
              hitSfxTimer = 0.075;
              audio.play(b.kind === 'rainbow_fish' ? 'fish_slap' : 'crack', 0.42, 1.2);
            }

            if (Math.random() < 0.28) {
              spawnMagnetCoins(b.x, b.y, 1, 12);
            }

            if (activeBoss.hp <= 0) {
              defeatActiveBoss();
            }
          }
        }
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

        cart.dragging = true;
        cart.downX = pt.x;
        const distFromCart = pt.x - cart.x;
        if (Math.abs(distFromCart) <= 125) {
          cart.dragOffsetX = cart.x - pt.x;
          cart.targetX = cart.x;
          cart.gliding = false;
        } else {
          cart.dragOffsetX = -Math.sign(distFromCart) * 28;
          cart.targetX = Math.max(44, Math.min(width - 44, pt.x + cart.dragOffsetX));
          cart.gliding = true;
          hasMovedCart = true;
        }
      } else if (type === 'pointermove') {
        if (!cart.dragging || phase !== 'play') return;
        if (Math.abs(pt.x - cart.downX) > 4) hasMovedCart = true;
        const prevCartX = cart.x;
        cart.targetX = Math.max(44, Math.min(width - 44, pt.x + cart.dragOffsetX));
        if (!cart.gliding) {
          cart.x = cart.targetX;
          cart.wheelRot += (cart.x - prevCartX) * 0.06;
        }
      } else if (type === 'pointerup' || type === 'pointercancel') {
        cart.dragging = false;
        cart.gliding = false;
      }
    },
    draw(ctx, w, h) {
      const safe = bridge.getSafeRect();
      const frenzy = phase === 'play' && timeLeft <= 10;

      ctx.save();
      juice.applyShake(ctx, w, h);

      // 1. Festive Palace Battlefield Night Sky & Floor
      const bgKey = `${w}|${h}`;
      if (bgCache.ctx !== ctx || bgCache.key !== bgKey) {
        bgCache.ctx = ctx;
        bgCache.key = bgKey;

        const gNorm = ctx.createLinearGradient(0, 0, 0, h);
        gNorm.addColorStop(0, '#26040C');
        gNorm.addColorStop(0.55, '#580816');
        gNorm.addColorStop(1, '#31040B');
        bgCache.normal = gNorm;

        const gFrenzy = ctx.createLinearGradient(0, 0, 0, h);
        gFrenzy.addColorStop(0, '#26040C');
        gFrenzy.addColorStop(0.55, '#7A0B1E');
        gFrenzy.addColorStop(1, '#31040B');
        bgCache.frenzy = gFrenzy;

        const gLv5 = ctx.createLinearGradient(0, 0, 0, h);
        gLv5.addColorStop(0, '#260834');
        gLv5.addColorStop(0.55, '#580816');
        gLv5.addColorStop(1, '#31040B');
        bgCache.lv5 = gLv5;

        const gLv5Frenzy = ctx.createLinearGradient(0, 0, 0, h);
        gLv5Frenzy.addColorStop(0, '#260834');
        gLv5Frenzy.addColorStop(0.55, '#7A0B1E');
        gLv5Frenzy.addColorStop(1, '#31040B');
        bgCache.lv5Frenzy = gLv5Frenzy;
      }
      ctx.fillStyle = fireLv >= 5
        ? (frenzy ? bgCache.lv5Frenzy : bgCache.lv5)
        : (frenzy ? bgCache.frenzy : bgCache.normal);
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = '#3B0610';
      ctx.fillRect(0, floorY, w, h - floorY);
      ctx.strokeStyle = 'rgba(255, 212, 59, 0.55)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, floorY);
      ctx.lineTo(w, floorY);
      ctx.stroke();

      ctx.fillStyle = 'rgba(255, 243, 191, 0.48)';
      ctx.font = '700 12px "PingFang SC", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('◀ 左右滑动闪避锁敌火球 · 轰爆年兽 ▶', w * 0.5, floorY + 22);

      // 1b. 0.70s Glowing Crimson Fireball Warning Lanes!
      for (let i = 0; i < flameLanes.length; i++) {
        drawFlameDangerLane(ctx, flameLanes[i], cartY, floorY, w, time);
      }

      // 2. Projectiles
      const fishImg = assets.getProp('prop_fish');
      for (let i = 0; i < bullets.length; i++) {
        const b = bullets[i];
        ctx.save();
        ctx.translate(b.x, b.y);
        if (b.kind === 'rainbow_fish' && fishImg) {
          drawSprite(ctx, fishImg, 0, 0, 32, 32, { rot: b.rot || 0 });
        } else if (b.kind === 'wing_pink' || b.kind === 'wing_blue') {
          ctx.fillStyle = b.color;
          ctx.beginPath();
          ctx.arc(0, 0, b.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(0, 0, b.r * 0.45, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const angle = Math.atan2(b.vx, -b.vy);
          ctx.rotate(angle);
          ctx.fillStyle = b.color;
          roundRectPath(ctx, -4.5, -11, 9, 22, 4.5);
          ctx.fill();
          ctx.fillStyle = '#EF233C';
          roundRectPath(ctx, -3, -6, 6, 12, 3);
          ctx.fill();
        }
        ctx.restore();
      }

      // 3. Active Festive Nian-Monster Boss
      if (activeBoss) {
        const b = activeBoss;
        const sq = b.squash > 0 ? Math.sin(b.squash * Math.PI) * 0.16 : 0;

        ctx.save();
        ctx.translate(b.x, b.y);

        const aura = ctx.createRadialGradient(0, 0, 12, 0, 0, b.size * 0.72);
        aura.addColorStop(0, 'rgba(255, 89, 94, 0.65)');
        aura.addColorStop(0.6, 'rgba(255, 212, 59, 0.30)');
        aura.addColorStop(1, 'rgba(255, 89, 94, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(0, 0, b.size * 0.72, 0, Math.PI * 2);
        ctx.fill();

        drawSprite(ctx, assets.getHunter(b.hunterId), 0, 0, b.size, b.size, {
          scaleX: 1 + sq,
          scaleY: 1 - sq * 0.85,
          shadow: true,
        });
        drawNianHorns(ctx, 0, -b.size * 0.36, b.size / 124);

        if (b.flash > 0) {
          ctx.globalAlpha = b.flash * 0.48;
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(0, 0, b.r + 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        }

        const bw = 112;
        const bh = 11;
        const by = -b.size * 0.56 - 10;
        ctx.fillStyle = 'rgba(20, 4, 10, 0.85)';
        roundRectPath(ctx, -bw * 0.5, by, bw, bh, 5.5);
        ctx.fill();
        const ratio = Math.max(0, b.hp / b.maxHp);
        ctx.fillStyle = '#FDE047';
        if (ratio > 0) {
          roundRectPath(ctx, -bw * 0.5 + 1.5, by + 1.5, Math.max(6, (bw - 3) * ratio), bh - 3, 4);
          ctx.fill();
        }
        ctx.strokeStyle = '#FFD43B';
        ctx.lineWidth = 1.6;
        roundRectPath(ctx, -bw * 0.5, by, bw, bh, 5.5);
        ctx.stroke();

        ctx.fillStyle = '#FFF3BF';
        ctx.font = '900 11px "PingFang SC", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(`👹 ${b.title}`, 0, by - 3);
        ctx.restore();
      }

      // 4. Bouncing Numbered Orbs (including Giant Split-Orbs!) & Gold Lantern Pinatas
      for (let i = 0; i < orbs.length; i++) {
        drawNumberedOrb(ctx, orbs[i], time);
      }

      // 4b. Indestructible Nian Flame Meteors!
      for (let i = 0; i < flameMeteors.length; i++) {
        drawFlameMeteor(ctx, flameMeteors[i], floorY, time);
      }

      // 5. Falling Power-Up Capsules
      const pinkEggy = assets.getEggy('pink', 'pose');
      const blueEggy = assets.getEggy('blue', 'pose');
      for (let i = 0; i < capsules.length; i++) {
        drawCapsule(ctx, capsules[i], time, fishImg, pinkEggy);
      }

      // 6. Vacuum-Magnet Gold Coins flying into Cart
      for (let i = 0; i < magnetCoins.length; i++) {
        const c = magnetCoins[i];
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.scale(Math.max(0.25, Math.abs(Math.cos(c.spin))), 1);
        ctx.fillStyle = '#FFD43B';
        ctx.beginPath();
        ctx.arc(0, 0, c.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFFBEB';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.restore();
      }

      // 7. Hero Golden Dragon Firecracker Cart + Lv.4/5 Wingmen
      if (fireLv >= 4) {
        const hoverY = cartY - 14 + Math.sin(time * 6) * 5;
        const lx = Math.max(22, cart.x - 54);
        const rx = Math.min(w - 22, cart.x + 54);
        for (const wx of [lx, rx]) {
          ctx.fillStyle = 'rgba(255, 212, 59, 0.35)';
          ctx.beginPath();
          ctx.ellipse(wx, hoverY + 18, 18, 6, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        drawSprite(ctx, pinkEggy, lx, hoverY, 44, 44);
        drawSprite(ctx, blueEggy, rx, hoverY, 44, 44);
      }

      const blinkShow = invulnTimer <= 0 || Math.floor(time * 18) % 2 === 0;
      if (invulnTimer > 0) {
        ctx.save();
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.85)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cart.x, cartY - 10, 52, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      {
        ctx.save();
        ctx.globalAlpha = blinkShow ? 1 : 0.48;
        ctx.translate(cart.x, cartY);

        const recY = cart.recoil * 6.5;
        const barrelOffsets = fireLv === 1 ? [0] : (fireLv === 2 ? [-11, 11] : [-15, 0, 15]);
        for (let k = 0; k < barrelOffsets.length; k++) {
          const bx = barrelOffsets[k];
          ctx.fillStyle = fireLv >= 5 ? '#F472B6' : '#FFD43B';
          roundRectPath(ctx, bx - 4.5, -50 + recY, 9, 24, 4);
          ctx.fill();
          ctx.strokeStyle = '#FFFBEB';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }

        // Crisp Gatling Star-Cross Muzzle Flash!
        const flashR = 12 + cart.recoil * 11;
        const mzY = -54 + recY;
        const fg = ctx.createRadialGradient(0, mzY, 2, 0, mzY, flashR);
        fg.addColorStop(0, '#FFFFFF');
        fg.addColorStop(0.5, fireLv >= 5 ? 'rgba(56, 189, 248, 0.90)' : 'rgba(255, 212, 59, 0.90)');
        fg.addColorStop(1, 'rgba(255, 89, 94, 0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(0, mzY, flashR, 0, Math.PI * 2);
        ctx.fill();

        if (cart.recoil > 0.25) {
          ctx.fillStyle = '#FFFBEB';
          const spike = 8 + cart.recoil * 14 + fireLv * 2;
          ctx.beginPath();
          ctx.moveTo(0, mzY - spike);
          ctx.lineTo(3.2, mzY - 3);
          ctx.lineTo(spike * 0.85, mzY);
          ctx.lineTo(3.2, mzY + 3);
          ctx.lineTo(0, mzY + spike * 0.55);
          ctx.lineTo(-3.2, mzY + 3);
          ctx.lineTo(-spike * 0.85, mzY);
          ctx.lineTo(-3.2, mzY - 3);
          ctx.closePath();
          ctx.fill();
        }

        const heroImg = fireLv >= 3 ? assets.getEggy('red', 'pose') : assets.getEggy('yellow', 'pose');
        drawSprite(ctx, heroImg, 0, -17 + recY * 0.35, 66, 66);

        const cg = ctx.createLinearGradient(-38, -4, 38, 20);
        cg.addColorStop(0, fireLv >= 5 ? '#9333EA' : '#EF233C');
        cg.addColorStop(1, '#7F0A17');
        ctx.fillStyle = cg;
        roundRectPath(ctx, -38, -4, 76, 22, 9);
        ctx.fill();
        ctx.strokeStyle = '#FFD43B';
        ctx.lineWidth = 2.5;
        ctx.stroke();

        ctx.fillStyle = '#FFD43B';
        ctx.font = '900 10.5px "PingFang SC", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`Lv.${fireLv} 战车`, 0, 7);

        for (const wx of [-30, 30]) {
          ctx.save();
          ctx.translate(wx, 16);
          ctx.rotate(cart.wheelRot);
          ctx.fillStyle = '#FFD43B';
          ctx.beginPath();
          ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#7F0A17';
          ctx.lineWidth = 2.2;
          ctx.stroke();
          ctx.restore();
        }
        ctx.restore();
      }

      // 7b. Frame-1 Animated Slider Cue above Cart Track
      if (!hasMovedCart && phase === 'play' && flameLanes.length === 0) {
        const railY = cartY - 82;
        const railHalf = Math.min(112, w * 0.30);
        const slideOffset = Math.sin(time * 4.4) * (railHalf - 22);
        const fingerX = w * 0.5 + slideOffset;

        ctx.save();
        ctx.strokeStyle = 'rgba(255, 212, 59, 0.48)';
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.setLineDash([7, 6]);
        ctx.beginPath();
        ctx.moveTo(w * 0.5 - railHalf, railY);
        ctx.lineTo(w * 0.5 + railHalf, railY);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = 'rgba(253, 224, 71, 0.32)';
        ctx.beginPath();
        ctx.arc(fingerX, railY, 16, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#FFFBEB';
        ctx.beginPath();
        ctx.arc(fingerX, railY, 6, 0, Math.PI * 2);
        ctx.fill();

        ctx.font = '24px "PingFang SC", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('👆', fingerX + 4, railY + 15);

        const pulse = 1 + Math.sin(time * 7) * 0.038;
        ctx.translate(w * 0.5, railY - 26);
        ctx.scale(pulse, pulse);
        drawBadge(ctx, 0, 0, '◀ 👆 按住任意处左右滑战车 ▶', {
          bg: 'rgba(138, 12, 24, 0.92)',
          color: '#FEF08A',
          border: '#FFD43B',
          fontSize: 13.5,
          padX: 13,
          h: 30,
        });
        ctx.restore();
      }

      juice.draw(ctx);
      ctx.restore();

      // 8. CLEAN SINGLE-ROW TOP HUD: 🪙 分数 | ❤️❤️❤️ + Lv.X | ⏱ 时间 | 🔊
      const hudY = safe.top + 20;
      drawBadge(ctx, safe.left + 64, hudY, `🪙 ${score.toLocaleString()}`, {
        bg: 'rgba(38, 4, 10, 0.82)',
        color: '#FFD43B',
        border: '#FFD43B',
        fontSize: 15.5,
        padX: 12,
        h: 32,
      });

      const heartStr = '❤️'.repeat(hearts) + '🖤'.repeat(Math.max(0, 3 - hearts));
      drawBadge(ctx, w * 0.5 - 8, hudY, `${heartStr} Lv.${fireLv}`, {
        bg: 'rgba(38, 4, 10, 0.80)',
        color: '#FFF3BF',
        border: fireLv >= 5 ? '#F472B6' : 'rgba(255,212,59,0.55)',
        fontSize: 13,
        padX: 10,
        h: 32,
      });

      drawBadge(
        ctx,
        safe.right - 76,
        hudY,
        `${frenzy ? '🔥' : '⏱'}${Math.ceil(timeLeft)}s`,
        {
          bg: frenzy ? 'rgba(220, 38, 38, 0.90)' : 'rgba(38, 4, 10, 0.80)',
          color: frenzy ? '#FEF08A' : '#FFFFFF',
          border: frenzy ? '#FFD43B' : 'rgba(255,255,255,0.35)',
          fontSize: 14,
          padX: 9,
          h: 32,
        }
      );

      soundRect = drawSoundButton(ctx, safe.right - 20, hudY, audio.muted);

      // 9. Compact Mobile-Safe Result Card (Real Defeat vs Victory!)
      if (phase === 'over') {
        if (defeated) {
          resultBtns = drawResultCard(ctx, w, h, {
            title: '年兽反扑 · 再战一局',
            scoreText: `${score.toLocaleString()} 分`,
            badge: `🛡️ 护心耗尽 · Lv.${fireLv} 战车`,
            subtitle: '避开红色锁敌火球道，吃咸鱼升级火力!',
            img: assets.getEggy('yellow', 'pose'),
            accent: '#FB7185',
            btnLabel: '重整火力再战!',
          });
        } else {
          const shortRank = score >= 3200 ? '镇兽战神' : (score >= 1600 ? '火力大师' : '迎春先锋');
          resultBtns = drawResultCard(ctx, w, h, {
            title: '新春打年兽 · 凯旋战报',
            scoreText: `${score.toLocaleString()} 分`,
            badge: `🧨 Lv.${fireLv} · ${shortRank}`,
            subtitle: `击爆彩球 ${poppedOrbs} 个 · 轰飞年兽 ${bossesDefeated} 尊`,
            img: assets.getEggy('red', 'pose'),
            accent: '#FFD43B',
            btnLabel: '再轰一局年兽!',
          });
        }
      }
    },
    cancel() {
      cart.dragging = false;
    },
  };
}
