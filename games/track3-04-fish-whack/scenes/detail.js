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
  { lv: 3, minScore: 650, name: '三道扇形礼花炮', fireInterval: 0.084, dmg: 3 },
  { lv: 4, minScore: 1300, name: '六小只双僚机护航', fireInterval: 0.080, dmg: 3 },
  { lv: 5, minScore: 2150, name: '五道彩虹咸鱼加特林', fireInterval: 0.072, dmg: 4 },
];

const NIAN_BOSS_WAVES = [
  { triggerElapsed: 8.5, hunterId: 'clown', title: '惊魂年兽·小丑', hp: 85, reward: 488, scale: 112 },
  { triggerElapsed: 20.5, hunterId: 'shenzhao', title: '烈焰年兽·沈昭', hp: 165, reward: 888, scale: 118 },
  { triggerElapsed: 32.0, hunterId: 'elephant', title: '黄金年兽王·疯象', hp: 280, reward: 1688, scale: 132 },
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
  const { x, y, r, hp, kind, flash, squash } = orb;
  const sq = squash > 0 ? Math.sin(squash * Math.PI) * 0.17 : 0;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1 + sq, 1 - sq * 0.85);

  if (kind === 'pinata') {
    // Gold Lantern Pinata (🏮 掉宝金灯笼)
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

    // Tassel
    ctx.strokeStyle = '#EF233C';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, r * 0.94);
    ctx.lineTo(Math.sin(time * 7 + orb.seed) * 4, r * 1.32);
    ctx.stroke();
  } else {
    // Festive Numbered Red-Packet Orb
    const g = ctx.createRadialGradient(-r * 0.28, -r * 0.28, 3, 0, 0, r);
    if (hp >= 18) {
      g.addColorStop(0, '#FB7185');
      g.addColorStop(0.55, '#BE123C');
      g.addColorStop(1, '#4C0519');
    } else {
      g.addColorStop(0, '#FF8787');
      g.addColorStop(0.55, '#E03131');
      g.addColorStop(1, '#7F0A17');
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFD43B';
    ctx.lineWidth = 2.8;
    ctx.stroke();

    // Subtle golden decorative rim arc
    ctx.strokeStyle = 'rgba(255, 243, 191, 0.35)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.78, -Math.PI * 0.8, -Math.PI * 0.2);
    ctx.stroke();
  }

  // Hit white flash!
  if (flash > 0) {
    ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.82, flash)})`;
    ctx.beginPath();
    ctx.arc(0, 0, r + 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Bold crisp HP number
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
  let timeLeft = GAME_DURATION;
  let score = 0;
  let hearts = 3;
  let invulnTimer = 0;
  let fireLv = 1; // 1..5
  let overdriveTimer = 0;
  let bossWaveIdx = 0;
  let bossesDefeated = 0;
  let poppedOrbs = 0;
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
  let hitSfxTimer = 0;

  const bullets = [];
  const orbs = [];
  const magnetCoins = [];
  const capsules = [];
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

  function calcRadiusForHp(hp) {
    return Math.max(20, Math.min(40, 18 + Math.sqrt(Math.max(1, hp)) * 3.8));
  }

  function upgradeFirepower(targetLv, reasonText) {
    if (targetLv > fireLv && fireLv < 5) {
      fireLv = Math.min(5, targetLv);
      const spec = FIRE_TIERS[fireLv - 1];
      audio.play('win', 0.80, 1.04 + fireLv * 0.04);
      audio.play('combo', 0.82, 1.18);
      juice.addShake(10);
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
        val: i === 0 ? coinValue : 0, // Award score cleanly as coins magnetize in!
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
    // Scale orb HP smoothly with firepower so destroying orbs always feels snappy & satisfying!
    const baseHp = 5 + Math.floor(elapsed * 0.42) + (fireLv - 1) * 4;
    const hpChoices = [
      Math.max(4, Math.round(baseHp * 0.65)),
      Math.max(6, baseHp),
      Math.max(10, Math.round(baseHp * 1.45)),
    ];
    const hp = opts && opts.hp != null
      ? opts.hp
      : (isPinata
        ? Math.max(8, Math.round(baseHp * 1.15))
        : hpChoices[Math.floor(Math.random() * hpChoices.length)]);
    const r = calcRadiusForHp(hp);

    const fromLeft = Math.random() < 0.5;
    const x = customX != null ? customX : (fromLeft ? r + 18 + Math.random() * 70 : width - r - 18 - Math.random() * 70);
    const y = customY != null ? customY : safe.top + 66 + Math.random() * 44;
    const vx = opts && opts.vx != null
      ? opts.vx
      : (fromLeft ? 1 : -1) * (66 + Math.random() * 58);

    // Bounce peak height tuned between 0.24 * h and 0.46 * h so cart can weave under high bounces!
    const peakY = safe.top + 88 + Math.random() * (height * 0.24);
    const bounceH = Math.max(200, floorY - r - peakY);
    const bounceVy = -Math.sqrt(2 * ORB_GRAVITY * bounceH);

    orbs.push({
      kind: isPinata ? 'pinata' : 'orb',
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

  function spawnNianBoss(spec) {
    const safe = bridge.getSafeRect();
    activeBoss = {
      hunterId: spec.hunterId,
      title: spec.title,
      x: width * 0.5,
      y: safe.top + 70,
      targetY: safe.top + 148,
      vx: 92,
      hp: spec.hp,
      maxHp: spec.hp,
      reward: spec.reward,
      size: spec.scale,
      r: spec.scale * 0.42,
      flash: 0,
      squash: 0,
      tossTimer: 3.2,
    };
    audio.play('alarm', 0.72, 1.1);
    audio.play('rocket', 0.75, 0.92);
    juice.addShake(11);
    juice.floatText(width * 0.5, safe.top + 96, `👹 ${spec.title}来袭 · 集火狂轰!`, '#FFD43B', 21);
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
      // Lv.5: 五道彩虹咸鱼 + 爆竹满屏加特林!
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

    audio.play('pop', 0.76, 0.98 + Math.random() * 0.24);
    audio.play('coin', 0.68, 1.12);
    juice.addShake(orb.kind === 'pinata' ? 9 : 5);
    juice.burst(
      orb.x,
      orb.y,
      orb.kind === 'pinata' ? 22 : 14,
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
    juice.addShake(22);
    juice.burst(b.x, b.y, 46, ['#FFD43B', '#FF595E', '#FFFBEB', '#38BDF8', '#F472B6'], 420, 8.5);
    juice.ring(b.x, b.y, 175, '#FFD43B');
    juice.ring(b.x, b.y, 120, '#FF595E');

    // Explode into 32 vacuum-magnet gold coins & guaranteed power-up capsule!
    spawnMagnetCoins(b.x, b.y, 32, b.reward);
    spawnPowerCapsule(b.x - 18, b.y + 10, fireLv === 3 ? 'eggy_wingmen' : 'fish_spread');
    juice.floatText(width * 0.5, b.y, `💥 轰飞${b.title}! +${b.reward}🪙`, '#FDE047', 25);
  }

  function triggerCartProtectiveShockwave() {
    hearts = Math.max(0, hearts - 1);
    invulnTimer = 1.55;

    audio.play('slam', 0.86, 1.04);
    audio.play('boing', 0.82, 0.92);
    juice.addShake(16);
    juice.ring(cart.x, cartY - 12, 195, '#FFD43B');
    juice.burst(cart.x, cartY - 16, 26, ['#FFD43B', '#FFFBEB', '#38BDF8'], 340, 7);

    // Push ALL orbs strongly upward & cut their HP so player always recovers cleanly!
    for (let i = orbs.length - 1; i >= 0; i--) {
      const o = orbs[i];
      o.vy = Math.min(o.bounceVy, -460);
      o.y = Math.min(o.y, cartY - 88);
      o.hp = Math.max(1, Math.floor(o.hp * 0.55));
      o.r = calcRadiusForHp(o.hp);
      o.flash = 1;
    }

    if (hearts <= 0) {
      phase = 'over';
      progress.score = score;
      audio.play('win', 0.82);
    } else {
      juice.floatText(width * 0.5, cartY - 96, `🛡️ 护体震波弹飞全场! 剩余 ❤️×${hearts}`, '#FDE047', 21);
    }
  }

  function resetGame() {
    phase = 'play';
    timeLeft = GAME_DURATION;
    score = 0;
    hearts = 3;
    invulnTimer = 0;
    fireLv = 1;
    overdriveTimer = 0;
    bossWaveIdx = 0;
    bossesDefeated = 0;
    poppedOrbs = 0;
    hasMovedCart = false;
    cart.x = width * 0.5;
    cart.targetX = width * 0.5;
    cart.recoil = 0;
    cart.dragging = false;
    cart.gliding = false;
    fireTimer = 0.02;
    wingmanFireTimer = 0.08;
    orbSpawnTimer = 0.45;
    bullets.length = 0;
    orbs.length = 0;
    magnetCoins.length = 0;
    capsules.length = 0;
    activeBoss = null;
    juice.clear();

    // Instant 0.2s First-Orb Pop: hp=4 orb directly aligned above cart.x + nearby hp=6 golden pinata lantern!
    const safe = bridge.getSafeRect();
    const firstOrbY = safe.top + 135;
    spawnBouncingOrb(cart.x, firstOrbY, false, { hp: 4, vx: 10, vy: 28 });
    spawnBouncingOrb(Math.min(width - 48, cart.x + 58), safe.top + 148, true, { hp: 6, vx: -24, vy: 22 });

    // Pre-seed 2 in-flight firecracker shots directly below the aligned hp=4 orb so it pops within ~0.20s!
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
      time += dt;
      juice.update(dt);

      if (invulnTimer > 0) invulnTimer = Math.max(0, invulnTimer - dt);
      if (overdriveTimer > 0) overdriveTimer = Math.max(0, overdriveTimer - dt);
      if (hitSfxTimer > 0) hitSfxTimer = Math.max(0, hitSfxTimer - dt);
      if (cart.recoil > 0) cart.recoil = Math.max(0, cart.recoil - dt * 11);

      // Silky 1:1 cart horizontal control (with gentle quick-glide only when tapping far to the side)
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
        c.age += dt;
        c.spin += dt * 14;
        if (c.age < 0.20) {
          c.vy += 420 * dt;
          c.x += c.vx * dt;
          c.y += c.vy * dt;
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
          c.x += (dx / dist) * pullSpd * dt;
          c.y += (dy / dist) * pullSpd * dt;
        }
      }

      if (phase !== 'play') return;

      timeLeft = Math.max(0, timeLeft - dt);
      if (timeLeft <= 0) {
        // Flush any remaining coin score cleanly
        for (let i = 0; i < magnetCoins.length; i++) {
          if (magnetCoins[i].val > 0) score += magnetCoins[i].val;
        }
        magnetCoins.length = 0;
        phase = 'over';
        progress.score = score;
        audio.play('win', 0.86);
        audio.play('firework', 0.82);
        return;
      }

      const elapsed = GAME_DURATION - timeLeft;

      // Trigger Nian-Monster Boss waves!
      if (!activeBoss && bossWaveIdx < NIAN_BOSS_WAVES.length && elapsed >= NIAN_BOSS_WAVES[bossWaveIdx].triggerElapsed) {
        spawnNianBoss(NIAN_BOSS_WAVES[bossWaveIdx]);
        bossWaveIdx++;
      }

      // Continuous auto-fire from second 0!
      const tierSpec = FIRE_TIERS[fireLv - 1];
      const interval = tierSpec.fireInterval * (overdriveTimer > 0 ? 0.68 : 1.0);
      fireTimer -= dt;
      if (fireTimer <= 0) {
        fireTimer = interval;
        fireMainCannon();
      }

      if (fireLv >= 4) {
        wingmanFireTimer -= dt;
        if (wingmanFireTimer <= 0) {
          wingmanFireTimer = 0.14;
          fireWingmen();
        }
      }

      // Spawn bouncing numbered orbs & gold lantern pinatas
      orbSpawnTimer -= dt;
      const maxOrbs = activeBoss ? 4 : (timeLeft <= 10 ? 7 : 5);
      if (orbSpawnTimer <= 0 && orbs.length < maxOrbs) {
        const isPinata = Math.random() < 0.24;
        spawnBouncingOrb(null, null, isPinata);
        orbSpawnTimer = activeBoss ? 2.1 : (timeLeft <= 10 ? 1.15 : 1.55);
      }

      // Update active Nian-Monster Boss
      if (activeBoss) {
        const b = activeBoss;
        if (b.flash > 0) b.flash = Math.max(0, b.flash - dt * 8);
        if (b.squash > 0) b.squash = Math.max(0, b.squash - dt * 6);
        b.y += (b.targetY - b.y) * Math.min(1, dt * 3.5);
        b.x += b.vx * dt;
        const pad = b.r + 24;
        if (b.x < pad) { b.x = pad; b.vx = Math.abs(b.vx); }
        if (b.x > width - pad) { b.x = width - pad; b.vx = -Math.abs(b.vx); }

        b.tossTimer -= dt;
        if (b.tossTimer <= 0 && orbs.length < 5) {
          b.tossTimer = 3.4;
          spawnBouncingOrb(b.x, b.y + 28, false);
        }
      }

      // Update falling power-up capsules
      for (let i = capsules.length - 1; i >= 0; i--) {
        const cap = capsules[i];
        cap.y += cap.vy * dt;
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
        if (o.flash > 0) o.flash = Math.max(0, o.flash - dt * 8);
        if (o.squash > 0) o.squash = Math.max(0, o.squash - dt * 6);

        o.vy += ORB_GRAVITY * dt;
        o.x += o.vx * dt;
        o.y += o.vy * dt;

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

        // Check collision with Hero Cart (forgiving hitbox + 1.5s invuln shockwave!)
        if (invulnTimer <= 0) {
          const dx = o.x - cart.x;
          const dy = o.y - (cartY - 12);
          const hitDist = o.r + 24;
          if (dx * dx + dy * dy <= hitDist * hitDist) {
            triggerCartProtectiveShockwave();
            if (phase !== 'play') return;
          }
        }
      }

      // Update bullets & hit detection against Orbs + Nian-Boss
      const safeTop = bridge.getSafeRect().top;
      for (let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i];
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (b.rot != null) b.rot += dt * 15;

        if (b.y < safeTop + 26 || b.x < -20 || b.x > width + 20) {
          bullets.splice(i, 1);
          continue;
        }

        let consumed = false;

        // Check Orbs
        for (let j = orbs.length - 1; j >= 0; j--) {
          const o = orbs[j];
          const dx = b.x - o.x;
          const dy = b.y - o.y;
          const rr = b.r + o.r;
          if (dx * dx + dy * dy <= rr * rr) {
            o.hp -= b.dmg;
            o.flash = 1;
            o.squash = 1;
            o.r = calcRadiusForHp(Math.max(1, o.hp));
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

        // Check Active Nian-Boss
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

            // Occasionally pop mini coins straight off the Nian-Boss while shooting it!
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
        // Relative horizontal offset anywhere in playfield (with gentle quick-glide if tapping far to the side)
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
      juice.applyShake(ctx);

      // 1. Festive Palace Battlefield Night Sky & Floor (cached by w|h for 60fps zero-jank)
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

      // Festive palace courtyard floor strip at floorY
      ctx.fillStyle = '#3B0610';
      ctx.fillRect(0, floorY, w, h - floorY);
      ctx.strokeStyle = 'rgba(255, 212, 59, 0.55)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, floorY);
      ctx.lineTo(w, floorY);
      ctx.stroke();

      // Subtle slide track cue on floor
      ctx.fillStyle = 'rgba(255, 243, 191, 0.48)';
      ctx.font = '700 12px "PingFang SC", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('◀ 左右滑动操控爆竹加特林战车 ▶', w * 0.5, floorY + 22);

      // 2. Projectiles (Firecrackers, Golden Shells, Wingman Stars, Lv.5 Rainbow Salted Fish!)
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

      // 3. Active Festive Nian-Monster Boss (`clown`, `shenzhao`, `elephant` + Golden Nian Horns + HP Bar!)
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

        // Crisp Boss HP Bar above Nian Horns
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

      // 4. Bouncing Numbered Red-Packet Orbs & Gold Lantern Pinatas
      for (let i = 0; i < orbs.length; i++) {
        drawNumberedOrb(ctx, orbs[i], time);
      }

      // 5. Falling Power-Up Capsules (`🐟 咸鱼散弹` / `🥚 六小只僚机盲盒`)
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

      // 7. Hero Golden Dragon Firecracker Cart + Lv.4/5 Pink & Blue Official Eggy Wingmen!
      if (fireLv >= 4) {
        const hoverY = cartY - 14 + Math.sin(time * 6) * 5;
        const lx = Math.max(22, cart.x - 54);
        const rx = Math.min(w - 22, cart.x + 54);
        // Golden cloud platforms under wingmen
        for (const wx of [lx, rx]) {
          ctx.fillStyle = 'rgba(255, 212, 59, 0.35)';
          ctx.beginPath();
          ctx.ellipse(wx, hoverY + 18, 18, 6, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        drawSprite(ctx, pinkEggy, lx, hoverY, 44, 44);
        drawSprite(ctx, blueEggy, rx, hoverY, 44, 44);
      }

      // Invulnerability golden protective bubble when shield active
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

        const recY = cart.recoil * 6;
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

        // Muzzle flash
        const flashR = 11 + cart.recoil * 8;
        const fg = ctx.createRadialGradient(0, -54 + recY, 2, 0, -54 + recY, flashR);
        fg.addColorStop(0, '#FFFFFF');
        fg.addColorStop(0.5, fireLv >= 5 ? 'rgba(56, 189, 248, 0.85)' : 'rgba(255, 212, 59, 0.85)');
        fg.addColorStop(1, 'rgba(255, 89, 94, 0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(0, -54 + recY, flashR, 0, Math.PI * 2);
        ctx.fill();

        const heroImg = fireLv >= 3 ? assets.getEggy('red', 'pose') : assets.getEggy('yellow', 'pose');
        drawSprite(ctx, heroImg, 0, -17 + recY * 0.35, 66, 66);

        // Chariot body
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

      // 7b. Frame-1 Animated Slider Cue above Cart Track (until player moves cart!)
      if (!hasMovedCart && phase === 'play') {
        const railY = cartY - 82;
        const railHalf = Math.min(112, w * 0.30);
        const slideOffset = Math.sin(time * 4.4) * (railHalf - 22);
        const fingerX = w * 0.5 + slideOffset;

        ctx.save();
        // Glowing golden horizontal slider rail
        ctx.strokeStyle = 'rgba(255, 212, 59, 0.48)';
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.setLineDash([7, 6]);
        ctx.beginPath();
        ctx.moveTo(w * 0.5 - railHalf, railY);
        ctx.lineTo(w * 0.5 + railHalf, railY);
        ctx.stroke();
        ctx.setLineDash([]);

        // Glowing slider orb + animated finger gliding left-right along rail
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

        // Crisp high-contrast pulsing slider badge above the rail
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

      // 9. Result Card
      if (phase === 'over') {
        const tierSpec = FIRE_TIERS[fireLv - 1];
        const rank = score >= 3200
          ? '降服年兽王的加特林战神'
          : (score >= 1600 ? '爆竹火力大师' : '迎春镇兽先锋');
        resultBtns = drawResultCard(ctx, w, h, {
          title: '新春打年兽 · 凯旋战报',
          scoreText: `${score.toLocaleString()} 分`,
          badge: `🧨 Lv.${fireLv} ${tierSpec.name} · ${rank}`,
          subtitle: `击爆福袋球 ${poppedOrbs} 个 · 轰飞年兽首领 ${bossesDefeated} 尊`,
          img: assets.getEggy('red', 'pose'),
          accent: '#FFD43B',
          btnLabel: '再轰一局年兽!',
        });
      }
    },
    cancel() {
      cart.dragging = false;
    },
  };
}
