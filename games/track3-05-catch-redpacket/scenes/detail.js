import { createAssetBank, EGGY_IDS, EGGY_INFO } from '../../../shared/assets.js';
import { createAudio } from '../../../shared/audio.js';
import {
  createJuice,
  drawBadge,
  drawPillButton,
  drawResultCard,
  drawSoundButton,
  drawSprite,
  hitRect,
  roundRectPath,
} from '../../../shared/canvas-ui.js';

const GAME_DURATION = 45;
const FEVER_MAX = 12;
const DROP_COOLDOWN = 0.14;
const AMMO_REGEN_INTERVAL = 0.85;

const RANK_TITLES = [
  { min: 11000, badge: '👑 推币厅百亿财神' },
  { min: 5500, badge: '🎰 黄金瀑布暴富王' },
  { min: 0, badge: '🧧 红包收割机' },
];

function lerp(a, b, t) {
  return a + (b - a) * Math.max(0, Math.min(1, t));
}

function drawDozerCoin(ctx, x, y, r, scale, dropH = 0) {
  const rx = r * scale;
  const ry = r * 0.82 * scale;
  const thick = Math.max(3.5, 5 * scale);

  ctx.save();
  if (dropH > 1) {
    ctx.fillStyle = 'rgba(20, 2, 6, 0.28)';
    ctx.beginPath();
    ctx.ellipse(x, y + 3, rx * 0.9, ry * 0.9, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.translate(x, y - dropH);

  // Cylindrical gold edge thickness
  ctx.fillStyle = '#92400E';
  ctx.beginPath();
  ctx.ellipse(0, thick, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  const g = ctx.createRadialGradient(-rx * 0.3, -ry * 0.3, 2, 0, 0, rx);
  g.addColorStop(0, '#FFFDF0');
  g.addColorStop(0.42, '#FFD43B');
  g.addColorStop(1, '#D97706');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#FFF3BF';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Classic square fortune coin hole
  const hs = rx * 0.26;
  ctx.fillStyle = '#B45309';
  ctx.fillRect(-hs, -hs * 0.85, hs * 2, hs * 1.7);
  ctx.strokeStyle = '#FFF9DB';
  ctx.lineWidth = 1.1;
  ctx.strokeRect(-hs, -hs * 0.85, hs * 2, hs * 1.7);
  ctx.restore();
}

function drawDozerIngot(ctx, x, y, r, scale, dropH = 0) {
  const s = (r / 19) * scale;
  ctx.save();
  ctx.translate(x, y - dropH);
  ctx.scale(s, s);

  // Shadow
  ctx.fillStyle = 'rgba(24, 2, 6, 0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 9, 20, 11, 0, 0, Math.PI * 2);
  ctx.fill();

  // Boat base
  const bg = ctx.createLinearGradient(0, -8, 0, 12);
  bg.addColorStop(0, '#FFE066');
  bg.addColorStop(0.55, '#F59E0B');
  bg.addColorStop(1, '#B45309');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.moveTo(-20, -4);
  ctx.quadraticCurveTo(0, 4, 20, -4);
  ctx.quadraticCurveTo(16, 12, 0, 12);
  ctx.quadraticCurveTo(-16, 12, -20, -4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#FFF9DB';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Top gold dome
  ctx.fillStyle = '#FFF9DB';
  ctx.beginPath();
  ctx.ellipse(0, -4, 11, 7.5, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();
}

function drawDozerRedPacket(ctx, x, y, r, scale, rot, dropH = 0) {
  const pw = r * 1.55 * scale;
  const ph = r * 1.85 * scale;
  ctx.save();
  ctx.translate(x, y - dropH);
  ctx.rotate(rot);

  // 3D packet thickness
  ctx.fillStyle = '#580610';
  roundRectPath(ctx, -pw * 0.5, -ph * 0.5 + 4.5, pw, ph, 6);
  ctx.fill();

  const g = ctx.createLinearGradient(0, -ph * 0.5, 0, ph * 0.5);
  g.addColorStop(0, '#FF4D6D');
  g.addColorStop(1, '#B91C1C');
  ctx.fillStyle = g;
  roundRectPath(ctx, -pw * 0.5, -ph * 0.5, pw, ph, 6);
  ctx.fill();
  ctx.strokeStyle = '#FFD43B';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#FFD43B';
  ctx.beginPath();
  ctx.arc(0, 0, 6.5 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8C0B17';
  ctx.font = `900 ${Math.round(8.5 * scale)}px "PingFang SC", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('發', 0, 0.5);
  ctx.restore();
}

function drawDozerEggyCapsule(ctx, x, y, r, scale, eggyId, assets, time, dropH = 0) {
  const cr = r * scale;
  const info = EGGY_INFO[eggyId] || EGGY_INFO.yellow;

  ctx.save();
  ctx.translate(x, y - dropH);

  // Table contact shadow
  ctx.fillStyle = 'rgba(20, 2, 6, 0.42)';
  ctx.beginPath();
  ctx.ellipse(0, cr * 0.78, cr * 0.88, cr * 0.36, 0, 0, Math.PI * 2);
  ctx.fill();

  // Golden gacha glow halo
  const halo = ctx.createRadialGradient(0, 0, cr * 0.4, 0, 0, cr * 1.38);
  halo.addColorStop(0, 'rgba(255, 236, 153, 0.55)');
  halo.addColorStop(1, 'rgba(255, 212, 59, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, cr * 1.38, 0, Math.PI * 2);
  ctx.fill();

  // Lower golden gacha hemisphere base
  ctx.fillStyle = info.color;
  ctx.globalAlpha = 0.42;
  ctx.beginPath();
  ctx.arc(0, 0, cr, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Real Official Eggy sprite nestled inside the transparent gacha sphere!
  drawSprite(ctx, assets.getEggy(eggyId, 'pose'), 0, 1, cr * 1.56, cr * 1.56, {
    rot: Math.sin(time * 3.2 + x * 0.05) * 0.08,
  });

  // Translucent glass dome + equator gold band
  const glass = ctx.createRadialGradient(-cr * 0.32, -cr * 0.34, 2, 0, 0, cr);
  glass.addColorStop(0, 'rgba(255, 255, 255, 0.52)');
  glass.addColorStop(0.55, 'rgba(255, 236, 153, 0.14)');
  glass.addColorStop(1, 'rgba(217, 119, 6, 0.46)');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.arc(0, 0, cr, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#FFE066';
  ctx.lineWidth = 2.6;
  ctx.stroke();

  // Specular glass highlight
  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.beginPath();
  ctx.ellipse(-cr * 0.34, -cr * 0.38, cr * 0.26, cr * 0.14, -0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawDozerHeadphonesSphere(ctx, x, y, r, scale, hpImg, time, dropH = 0) {
  const cr = r * scale;
  ctx.save();
  ctx.translate(x, y - dropH);

  ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
  ctx.beginPath();
  ctx.ellipse(0, cr * 0.75, cr * 0.85, cr * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();

  const glow = ctx.createRadialGradient(0, 0, 3, 0, 0, cr * 1.45);
  glow.addColorStop(0, 'rgba(76, 201, 240, 0.75)');
  glow.addColorStop(1, 'rgba(76, 201, 240, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, cr * 1.45, 0, Math.PI * 2);
  ctx.fill();

  const bg = ctx.createRadialGradient(-cr * 0.25, -cr * 0.25, 2, 0, 0, cr);
  bg.addColorStop(0, 'rgba(224, 242, 254, 0.92)');
  bg.addColorStop(0.55, 'rgba(56, 189, 248, 0.55)');
  bg.addColorStop(1, 'rgba(3, 105, 161, 0.88)');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(0, 0, cr, 0, Math.PI * 2);
  ctx.fill();

  drawSprite(ctx, hpImg, 0, 0, cr * 1.5, cr * 1.5, { rot: Math.sin(time * 4.5) * 0.14 });

  ctx.strokeStyle = '#7DD3FC';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, 0, cr, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

export function createDetail(progress, bridge) {
  const assets = progress.assets || (progress.assets = createAssetBank());
  const audio = progress.audio || (progress.audio = createAudio());

  const preloadSpecs = [
    ['props', 'prop_fish'],
    ['props', 'prop_headphones'],
  ];
  for (const id of EGGY_IDS) {
    preloadSpecs.push(['eggies', EGGY_INFO[id].poses.pose]);
  }
  assets.preload(preloadSpecs);

  const juice = createJuice();

  let width = 390;
  let height = 844;
  let time = 0;

  let phase = 'play'; // 'play' | 'over'
  let endlessMode = false;
  let timeLeft = GAME_DURATION;

  let wealth = 0;
  let ammo = 28;
  let ammoRegenTimer = AMMO_REGEN_INTERVAL;
  let dropCooldown = 0;
  let coinsDropped = 0;
  let prizesWon = 0;

  const collectedEggies = new Set();
  let milestone3Awarded = false;
  let milestone6Awarded = false;

  let guardTimer = 0; // Lucky Side Guard Pillars (`🏮 护栏福灯`)
  let feverCharge = 4; // Starts partially pre-charged so players feel the Fever button fast!
  let fishQuakeAnim = 0;
  let lastGutterToast = -5;
  let prizeSpawnCounter = 0;

  let soundRect = null;
  let endlessEndRect = null;
  let feverBtnRect = { x: 0, y: 0, w: 260, h: 56 };
  let resultBtns = { btnRect: null, extraRect: null };

  let pointerDown = false;
  let pointerPt = { x: 195, y: 240 };

  // Table geometry (computed in updateGeometry)
  let cx = 195;
  let bedTopY = 172;
  let cliffY = 676;
  let topHalfW = 132;
  let botHalfW = 174;
  let backWallY = 190;
  let pusherMinY = 208;
  let pusherMaxY = 360;
  let pusherPhase = 0;
  let pusherY = 250;
  let prevPusherY = 250;
  let gutterStartY = 440;

  let items = []; // Active table items (onShelf or on main bed)
  let fallingItems = []; // Items cascading over front cliff or into side gutters
  let nextId = 1;

  function halfWidthAt(y) {
    const t = Math.max(0, Math.min(1, (y - bedTopY) / Math.max(1, cliffY - bedTopY)));
    return lerp(topHalfW, botHalfW, t);
  }

  function perspScaleAt(y) {
    const t = Math.max(0, Math.min(1, (y - bedTopY) / Math.max(1, cliffY - bedTopY)));
    return lerp(0.86, 1.07, t);
  }

  function updateGeometry() {
    const safe = bridge.getSafeRect();
    cx = width * 0.5;

    const btnW = Math.min(safe.width - 20, 336);
    feverBtnRect = {
      x: cx - btnW * 0.5,
      y: safe.bottom - 60,
      w: btnW,
      h: 54,
    };

    bedTopY = safe.top + 104;
    cliffY = Math.max(bedTopY + 260, feverBtnRect.y - 54);
    topHalfW = Math.min(134, width * 0.305);
    botHalfW = Math.min(162, width * 0.39);

    backWallY = bedTopY + 16;
    pusherMinY = bedTopY + 30;
    pusherMaxY = bedTopY + (cliffY - bedTopY) * 0.44;
    gutterStartY = lerp(bedTopY, cliffY, 0.58);
  }

  function pickUncollectedEggy() {
    const missing = EGGY_IDS.filter((id) => !collectedEggies.has(id));
    const onTable = new Set(items.filter((it) => it.kind === 'capsule').map((it) => it.eggyId));
    const freshMissing = missing.filter((id) => !onTable.has(id));
    if (freshMissing.length > 0) {
      return freshMissing[Math.floor(Math.random() * freshMissing.length)];
    }
    if (missing.length > 0) {
      return missing[Math.floor(Math.random() * missing.length)];
    }
    return EGGY_IDS[Math.floor(Math.random() * EGGY_IDS.length)];
  }

  function makeItem(kind, x, y, opts = {}) {
    let r = 16.5;
    let mass = 1.0;
    if (kind === 'ingot') { r = 20.5; mass = 1.5; }
    else if (kind === 'redpacket') { r = 21; mass = 1.4; }
    else if (kind === 'headphones') { r = 21.5; mass = 1.55; }
    else if (kind === 'capsule') { r = 25; mass = 1.95; }

    return {
      id: nextId++,
      kind,
      eggyId: kind === 'capsule' ? (opts.eggyId || pickUncollectedEggy()) : null,
      x,
      y,
      vx: opts.vx || 0,
      vy: opts.vy || 0,
      r,
      mass,
      rot: opts.rot ?? ((Math.random() - 0.5) * 0.35),
      onShelf: !!opts.onShelf,
      dropH: opts.dropH || 0,
    };
  }

  function settleInitialBed() {
    // Pack ~68 pre-populated items into a continuous wall-to-wall coin carpet from pusherMaxY-28 right to cliffY-2!
    const packTop = pusherMaxY - 26;
    for (let pass = 0; pass < 28; pass++) {
      for (let i = 0; i < items.length; i++) {
        const a = items[i];
        for (let j = i + 1; j < items.length; j++) {
          const b = items[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const minDist = (a.r + b.r) * 0.95;
          const dSq = dx * dx + dy * dy;
          if (dSq < minDist * minDist) {
            const d = Math.max(0.01, Math.sqrt(dSq));
            const pen = (minDist - d) * 0.5;
            const nx = dx / d;
            const ny = dy / d;
            a.x -= nx * pen;
            a.y -= ny * pen;
            b.x += nx * pen;
            b.y += ny * pen;
          }
        }
        const hw = halfWidthAt(a.y) - a.r - 2;
        a.x = Math.max(cx - hw, Math.min(cx + hw, a.x));
        a.y = Math.max(packTop + a.r, Math.min(cliffY - 2, a.y));
      }
    }
  }

  function populateStartingBed() {
    items = [];
    fallingItems = [];
    const startY = pusherMaxY - 22;
    const spanY = cliffY - 3 - startY;

    // 11 densely packed interlocking rows (~68 items) spanning right onto the front jackpot lip!
    const rowCount = 11;
    let idx = 0;
    for (let rIdx = 0; rIdx < rowCount; rIdx++) {
      const fracY = rIdx / (rowCount - 1);
      const y = startY + spanY * fracY;
      const hw = halfWidthAt(y) - 20;
      const cols = rIdx >= 6 ? 7 : 6;
      for (let c = 0; c < cols; c++) {
        const frac = cols === 1 ? 0.5 : c / (cols - 1);
        const stagger = (rIdx % 2 === 1 ? 6 : -6) + (Math.random() - 0.5) * 4;
        const x = cx + (frac * 2 - 1) * hw * 0.88 + stagger;

        let kind = 'coin';
        if (rIdx === 8 && c === 3) {
          kind = 'capsule';
        } else if (rIdx === 4 && c === 2) {
          kind = 'capsule';
        } else if (rIdx === 5 && c === 4) {
          kind = 'headphones';
        } else if ((rIdx === 9 && (c === 2 || c === 4)) || (rIdx === 6 && c === 1) || (rIdx === 2 && c === 3)) {
          kind = 'redpacket';
        } else if ((rIdx === 10 && (c === 1 || c === 5)) || (rIdx === 7 && (c === 1 || c === 5)) || (rIdx === 3 && c === 4)) {
          kind = 'ingot';
        }
        const eggyId = kind === 'capsule' ? EGGY_IDS[idx++ % EGGY_IDS.length] : null;
        items.push(makeItem(kind, x, y, { eggyId }));
      }
    }
    settleInitialBed();
  }

  function resetGame() {
    phase = 'play';
    endlessMode = false;
    timeLeft = GAME_DURATION;
    wealth = 0;
    ammo = 28;
    ammoRegenTimer = AMMO_REGEN_INTERVAL;
    dropCooldown = 0;
    coinsDropped = 0;
    prizesWon = 0;
    collectedEggies.clear();
    milestone3Awarded = false;
    milestone6Awarded = false;
    guardTimer = 0;
    feverCharge = 5;
    fishQuakeAnim = 0;
    prizeSpawnCounter = 0;

    updateGeometry();
    pusherPhase = -Math.PI * 0.35;
    pusherY = pusherMinY + (pusherMaxY - pusherMinY) * (0.5 + 0.5 * Math.sin(pusherPhase));
    prevPusherY = pusherY;

    populateStartingBed();
    juice.clear();
  }

  function spawnTableBonusPrize(forcedKind = null) {
    if (items.length > 96) return;
    let kind = forcedKind;
    if (!kind) {
      const capsuleCount = items.filter((it) => it.kind === 'capsule').length;
      const hpCount = items.filter((it) => it.kind === 'headphones').length;
      const roll = Math.random();
      if (capsuleCount < 2 && roll < 0.34) kind = 'capsule';
      else if (hpCount === 0 && guardTimer <= 1.5 && roll < 0.50) kind = 'headphones';
      else if (roll < 0.76) kind = 'redpacket';
      else kind = 'ingot';
    }

    const dropY = Math.min(cliffY - 70, pusherMaxY + 22 + Math.random() * 44);
    const hw = halfWidthAt(dropY) - 34;
    const dropX = cx + (Math.random() - 0.5) * 2 * hw * 0.72;
    const prize = makeItem(kind, dropX, dropY, { dropH: 95 });
    items.push(prize);

    audio.play('boing', 0.48, 1.15);
    juice.ring(dropX, dropY, 48, '#FFD43B');
  }

  function tryDropCoinAt(targetX) {
    if (phase !== 'play' || dropCooldown > 0) return;
    if (ammo <= 0) {
      dropCooldown = 0.16;
      audio.play('click', 0.4, 0.8);
      juice.floatText(cx, bedTopY - 12, '🪙 自动回币中...', '#FFF3BF', 16);
      return;
    }

    ammo--;
    coinsDropped++;
    dropCooldown = DROP_COOLDOWN;

    const shelfExtended = pusherY - backWallY > 36;
    const r = 16.5;
    const spawnY = shelfExtended
      ? Math.max(backWallY + r + 2, pusherY - 18)
      : pusherY + r + 2;
    const hw = halfWidthAt(spawnY) - r - 6;
    const clampedX = Math.max(cx - hw, Math.min(cx + hw, targetX + (Math.random() - 0.5) * 5));

    items.push(makeItem('coin', clampedX, spawnY, {
      onShelf: shelfExtended,
      dropH: 62,
      vy: shelfExtended ? 0 : 68,
    }));

    audio.play('coin', 0.68, 1.12 + (coinsDropped % 4) * 0.04);

    // Every 4 dropped coins, dispense a shiny bonus prize onto the bed!
    prizeSpawnCounter++;
    if (prizeSpawnCounter >= 4) {
      prizeSpawnCounter = 0;
      spawnTableBonusPrize();
    }
  }

  function rewardJackpotItem(it) {
    prizesWon++;
    const fxX = Math.max(48, Math.min(width - 48, it.x));
    const fxY = cliffY + 8;

    if (it.kind === 'coin') {
      wealth += 88;
      ammo++;
      feverCharge = Math.min(FEVER_MAX, feverCharge + 1);
      audio.play('coin', 0.76, 1.02 + Math.random() * 0.18);
      juice.burst(fxX, fxY, 8, ['#FFD43B', '#FFF3BF'], 190, 5);
      juice.floatText(fxX, fxY - 12, '+¥88 🪙+1', '#FFD43B', 19);
    } else if (it.kind === 'ingot') {
      wealth += 288;
      ammo += 2;
      feverCharge = Math.min(FEVER_MAX, feverCharge + 2);
      audio.play('coin', 0.85, 1.22);
      audio.play('combo', 0.62, 1.1);
      juice.addShake(6);
      juice.burst(fxX, fxY, 16, ['#FFD43B', '#FFF9DB', '#F59E0B'], 250, 6);
      juice.floatText(fxX, fxY - 18, '💰 金元宝 +¥288 (币+2)', '#FFF3BF', 21);
    } else if (it.kind === 'redpacket') {
      wealth += 388;
      ammo += 1;
      feverCharge = Math.min(FEVER_MAX, feverCharge + 2);
      audio.play('coin', 0.82, 1.15);
      audio.play('firework', 0.68);
      juice.addShake(7);
      juice.burst(fxX, fxY, 18, ['#EF233C', '#FFD43B', '#FFF3BF'], 270, 6.5);
      juice.floatText(fxX, fxY - 20, '🧧 大红包 +¥388!', '#FFD43B', 22);
    } else if (it.kind === 'headphones') {
      wealth += 268;
      ammo += 2;
      guardTimer = 8.0;
      feverCharge = Math.min(FEVER_MAX, feverCharge + 2);
      audio.play('win', 0.8);
      audio.play('boing', 0.72, 1.15);
      juice.addShake(10);
      juice.ring(cx, lerp(gutterStartY, cliffY, 0.5), 150, '#38BDF8');
      juice.burst(fxX, fxY, 22, ['#38BDF8', '#FFD43B', '#FFFFFF'], 290, 6.5);
      juice.floatText(cx, cliffY - 64, '🛡️ 双侧护栏升起 8秒!', '#7DD3FC', 23);
    } else if (it.kind === 'capsule') {
      const eggyId = it.eggyId || 'yellow';
      const info = EGGY_INFO[eggyId] || EGGY_INFO.yellow;
      wealth += 666;
      ammo += 3;
      feverCharge = Math.min(FEVER_MAX, feverCharge + 3);
      collectedEggies.add(eggyId);

      audio.play('crack', 0.85, 1.14);
      audio.play('giggle', 0.82, 1.06);
      audio.play('win', 0.85);
      juice.addShake(15);
      juice.ring(fxX, fxY - 12, 125, '#FFD43B');
      juice.burst(fxX, fxY - 10, 30, [info.color, '#FFD43B', '#FFF9DB', '#FF595E'], 340, 7.5);
      juice.floatText(cx, cliffY - 46, `🥚 盲盒爆出 ${info.name} +¥666!`, '#FFD43B', 23);

      // Collection milestone bonuses!
      if (!milestone3Awarded && collectedEggies.size >= 3) {
        milestone3Awarded = true;
        wealth += 888;
        audio.play('firework', 0.82);
        juice.floatText(cx, bedTopY + 70, '🎊 集齐3只蛋仔 · 三星报喜 +¥888!', '#FFD43B', 22);
      }
      if (!milestone6Awarded && collectedEggies.size >= EGGY_IDS.length) {
        milestone6Awarded = true;
        wealth += 2888;
        audio.play('firework', 0.92);
        audio.play('combo', 0.88, 1.25);
        juice.addShake(20);
        juice.burst(cx, (bedTopY + cliffY) * 0.5, 42, ['#FFD43B', '#FF595E', '#4CC9F0', '#FF7EB6', '#8CE99A'], 400, 8.5);
        juice.floatText(cx, bedTopY + 54, '👑 6/6 全家福大满贯 +¥2,888!', '#FFD43B', 25);
      }
    }
    progress.score = wealth;
  }

  function triggerFishQuakeSkill() {
    if (phase !== 'play' || feverCharge < FEVER_MAX) return;
    feverCharge = 0;
    fishQuakeAnim = 1.0;

    audio.play('slam', 0.9, 0.92);
    audio.play('fish_slap', 0.92, 1.02);
    audio.play('firework', 0.88);
    juice.addShake(24);
    juice.ring(cx, (bedTopY + cliffY) * 0.55, 190, '#FFD43B');
    juice.burst(cx, cliffY - 40, 34, ['#FFD43B', '#FF595E', '#4CC9F0', '#FFF9DB'], 370, 8);
    juice.floatText(cx, bedTopY + 64, '🐟 咸鱼震台 · 黄金瀑布暴落!', '#FFD43B', 25);

    // Massive forward impulse to EVERY item on the table toward the front jackpot cliff!
    for (const it of items) {
      if (it.onShelf) {
        it.onShelf = false;
        it.y = Math.max(it.y, pusherY + it.r + 4);
      }
      // Pull sideways items slightly inward during Fish Quake so they cascade over the FRONT cliff!
      it.x = lerp(it.x, cx, 0.16);
      it.y += 42 + Math.random() * 18;
      it.vy += 260;
    }

    // Rain 6 bonus coins + 1 guaranteed Eggy Capsule onto the upper bed!
    for (let i = 0; i < 6; i++) {
      const rx = cx + ((i - 2.5) / 2.8) * (topHalfW - 24);
      const ry = pusherMaxY + 6 + (i % 2) * 18;
      items.push(makeItem('coin', rx, ry, { dropH: 90 + i * 16 }));
    }
    items.push(makeItem('capsule', cx + (Math.random() - 0.5) * 36, pusherMaxY + 28, {
      eggyId: pickUncollectedEggy(),
      dropH: 135,
    }));
  }

  function stepTablePhysics(dt) {
    prevPusherY = pusherY;
    pusherPhase += dt * 2.3;
    pusherY = pusherMinY + (pusherMaxY - pusherMinY) * (0.5 + 0.5 * Math.sin(pusherPhase));
    const deltaPusher = pusherY - prevPusherY;
    const pusherVel = deltaPusher / Math.max(0.001, dt);

    // Animate vertical drop-in height
    for (const it of items) {
      if (it.dropH > 0) {
        it.dropH = Math.max(0, it.dropH - 460 * dt);
      }
    }

    const SUBSTEPS = 5;
    const subDt = dt / SUBSTEPS;
    const subDeltaPusher = deltaPusher / SUBSTEPS;

    for (let step = 0; step < SUBSTEPS; step++) {
      const stepPusherY = prevPusherY + subDeltaPusher * (step + 1);

      // 1. Integrate velocities, friction & pusher shelf scraping / pushing
      for (const it of items) {
        if (it.onShelf) {
          it.y += subDeltaPusher;
          const hw = halfWidthAt(it.y) - it.r - 4;
          it.x = Math.max(cx - hw, Math.min(cx + hw, it.x));
          // Fixed back scraper wall holds coins against backWallY; when shelf retracts under them,
          // they drop cleanly off the shelf front lip onto the main bed!
          if (it.y < backWallY + it.r) {
            it.y = backWallY + it.r;
          }
          if (it.y >= stepPusherY - 4) {
            it.onShelf = false;
            it.y = stepPusherY + it.r + 1;
            it.vy = Math.max(it.vy, 36);
          }
          continue;
        }

        // Main bed friction & gentle arcade vibration drift during forward push stroke
        const damp = Math.pow(0.004, subDt);
        it.vx *= damp;
        it.vy *= damp;
        if (pusherVel > 12) {
          it.vy += 32 * subDt;
        }
        it.x += it.vx * subDt;
        it.y += it.vy * subDt;

        // Rigid advancing Pusher Front Wall (`stepPusherY`) pushes back-row items forward!
        if (it.y - it.r < stepPusherY) {
          it.y = stepPusherY + it.r;
          if (pusherVel > 0) {
            it.vy = Math.max(it.vy, pusherVel * 0.58);
          }
        }
      }

      // 2. Circle-Circle Multi-Disc Collision Solver (transmits chain push all the way to cliffY!)
      const n = items.length;
      for (let i = 0; i < n; i++) {
        const a = items[i];
        for (let j = i + 1; j < n; j++) {
          const b = items[j];
          if (a.onShelf !== b.onShelf) continue;

          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const minDist = (a.r + b.r) * 0.95;
          const dSq = dx * dx + dy * dy;
          if (dSq >= minDist * minDist) continue;

          const d = Math.max(0.01, Math.sqrt(dSq));
          const nx = dx / d;
          const ny = dy / d;
          const pen = minDist - d;

          // Bias push slightly forward (+y) like a real tilted coin-dozer bed!
          const aBraced = !a.onShelf && a.y <= stepPusherY + a.r + 2;
          const bBraced = !b.onShelf && b.y <= stepPusherY + b.r + 2;

          let wA = 1 / a.mass;
          let wB = 1 / b.mass;
          if (aBraced && !bBraced) { wA = 0.04; wB = 0.96; }
          else if (bBraced && !aBraced) { wA = 0.96; wB = 0.04; }
          else if (ny > 0.15) { wA *= 0.72; wB *= 1.28; }
          else if (ny < -0.15) { wA *= 1.28; wB *= 0.72; }

          const wSum = wA + wB;
          const ratioA = wA / wSum;
          const ratioB = wB / wSum;

          a.x -= nx * pen * ratioA;
          a.y -= ny * pen * ratioA;
          b.x += nx * pen * ratioB;
          b.y += ny * pen * ratioB;

          if (!a.onShelf) {
            if (a.y - a.r < stepPusherY) a.y = stepPusherY + a.r;
            if (b.y - b.r < stepPusherY) b.y = stepPusherY + b.r;
          }
        }
      }

      // 3. Side Rails vs Open Side Gutters (`漏币沟`)
      for (const it of items) {
        if (it.onShelf) continue;
        const railHW = halfWidthAt(it.y);
        const inGutterZone = it.y >= gutterStartY;

        if (!inGutterZone || guardTimer > 0) {
          // Solid upper golden rails OR active Lucky Side Guard Pillars (`🏮 护栏福灯`)!
          const limit = railHW - it.r;
          if (it.x < cx - limit) { it.x = cx - limit; it.vx = Math.max(0, it.vx); }
          if (it.x > cx + limit) { it.x = cx + limit; it.vx = Math.min(0, it.vx); }
        } else if (it.kind === 'capsule' || it.kind === 'headphones') {
          // Big spherical gacha capsules roll off a slightly raised inner lip so they don't cheaply leak sideways!
          const limit = railHW - it.r * 0.55;
          if (it.x < cx - limit) it.x = cx - limit;
          if (it.x > cx + limit) it.x = cx + limit;
        }
      }
    }

    // 4. Check Front Jackpot Cliff (`y >= cliffY`) & Open Side Gutters (`漏币沟`)!
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      if (it.onShelf) continue;

      const railHW = halfWidthAt(it.y);
      // Side gutter leak check (only when guardTimer <= 0 and y >= gutterStartY)
      if (guardTimer <= 0 && it.y >= gutterStartY && Math.abs(it.x - cx) > railHW + it.r * 0.24) {
        const side = it.x < cx ? -1 : 1;
        items.splice(i, 1);
        fallingItems.push({
          ...it,
          mode: 'gutter',
          vx: side * 52,
          vy: 150,
          life: 0.45,
        });
        audio.play('pop', 0.24, 0.72);
        if (time - lastGutterToast > 1.1) {
          lastGutterToast = time;
          juice.floatText(it.x, it.y - 10, '溜走啦~', '#94A3B8', 15);
        }
        continue;
      }

      // Front Jackpot Cliff check!
      if (it.y >= cliffY) {
        items.splice(i, 1);
        fallingItems.push({
          ...it,
          mode: 'jackpot',
          vx: (it.x - cx) * 0.35,
          vy: 210,
          life: 0.52,
        });
        rewardJackpotItem(it);
      }
    }

    // Keep table densely stocked so cascades never stall
    if (items.length < 52) {
      spawnTableBonusPrize(Math.random() < 0.65 ? 'coin' : null);
    }

    // Animate falling items over front cliff or into side gutters
    for (let i = fallingItems.length - 1; i >= 0; i--) {
      const f = fallingItems[i];
      f.life -= dt;
      if (f.life <= 0) {
        fallingItems.splice(i, 1);
        continue;
      }
      f.vy += 980 * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
    }
  }

  return {
    playable() { return true; },
    layout(w, h) {
      const first = items.length === 0;
      width = w;
      height = h;
      updateGeometry();
      if (first) resetGame();
    },
    restart() {
      resetGame();
    },
    update(dt) {
      time += dt;
      juice.update(dt);

      if (dropCooldown > 0) dropCooldown = Math.max(0, dropCooldown - dt);
      if (guardTimer > 0) guardTimer = Math.max(0, guardTimer - dt);
      if (fishQuakeAnim > 0) fishQuakeAnim = Math.max(0, fishQuakeAnim - dt * 1.9);

      if (phase !== 'play') return;

      // Timed 45s match countdown (unless in Endless Zen Mode!)
      if (!endlessMode) {
        timeLeft = Math.max(0, timeLeft - dt);
        if (timeLeft <= 0) {
          phase = 'over';
          pointerDown = false;
          progress.score = wealth;
          audio.play('win', 0.88);
          audio.play('firework', 0.82);
          juice.burst(width * 0.25, height * 0.3, 26, ['#FFD43B', '#FF595E', '#FFF3BF'], 320, 7);
          juice.burst(width * 0.75, height * 0.28, 26, ['#FFD43B', '#4CC9F0', '#FFF3BF'], 320, 7);
          return;
        }
      }

      // Auto-regenerate +1 coin every 0.85s so player NEVER runs out!
      ammoRegenTimer -= dt;
      if (ammoRegenTimer <= 0) {
        ammoRegenTimer = AMMO_REGEN_INTERVAL;
        if (ammo < 99) ammo++;
      }

      // Hold-to-rapid-drop coins smoothly across the chute!
      if (pointerDown && dropCooldown <= 0) {
        tryDropCoinAt(pointerPt.x);
      }

      stepTablePhysics(dt);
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
            return;
          }
          if (resultBtns.extraRect && hitRect(pt, resultBtns.extraRect)) {
            // Enter Endless Zen Coin-Dozer Mode!
            endlessMode = true;
            phase = 'play';
            ammo = Math.max(ammo, 24);
            audio.play('coin', 0.82);
            audio.play('firework', 0.75);
            juice.floatText(cx, (bedTopY + cliffY) * 0.45, '♾️ 开启无限狂推暴富模式!', '#FFD43B', 23);
            return;
          }
          return;
        }

        // Optional summary button in Endless Mode if player taps the ♾️ timer badge
        if (endlessMode && endlessEndRect && hitRect(pt, endlessEndRect)) {
          phase = 'over';
          audio.play('win', 0.75);
          return;
        }

        // Bottom `🐟 咸鱼震台` Fever Skill Button!
        if (hitRect(pt, feverBtnRect)) {
          if (feverCharge >= FEVER_MAX) {
            triggerFishQuakeSkill();
          } else {
            audio.play('click', 0.45, 0.9);
            juice.floatText(cx, feverBtnRect.y - 16, `🐟 再推落 ${FEVER_MAX - feverCharge} 枚即可咸鱼震台!`, '#FFF3BF', 16);
          }
          return;
        }

        // Tapping anywhere across the upper chute / bed drops a Gold Coin!
        pointerDown = true;
        pointerPt = { x: pt.x, y: pt.y };
        tryDropCoinAt(pt.x);
      } else if (type === 'pointermove') {
        if (pointerDown) {
          pointerPt = { x: pt.x, y: pt.y };
        }
      } else if (type === 'pointerup' || type === 'pointercancel') {
        pointerDown = false;
      }
    },
    draw(ctx, w, h) {
      const safe = bridge.getSafeRect();
      const hpImg = assets.getProp('prop_headphones');
      const fishImg = assets.getProp('prop_fish');

      ctx.save();
      juice.applyShake(ctx);

      // Rich Casino-Imperial Arcade Cabinet Backdrop
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#2A0309');
      bg.addColorStop(0.55, '#5C0713');
      bg.addColorStop(1, '#240207');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // 6-Eggy Collection Display Rack right below Top HUD!
      const rackY = safe.top + 50;
      const rackW = Math.min(safe.width - 12, 362);
      const rackH = 46;
      const rackX = cx - rackW * 0.5;

      ctx.save();
      ctx.fillStyle = 'rgba(42, 3, 10, 0.85)';
      roundRectPath(ctx, rackX, rackY, rackW, rackH, 14);
      ctx.fill();
      ctx.strokeStyle = collectedEggies.size === EGGY_IDS.length ? '#FEF08A' : 'rgba(255, 212, 59, 0.6)';
      ctx.lineWidth = collectedEggies.size === EGGY_IDS.length ? 2.8 : 1.8;
      ctx.stroke();

      const slotStep = (rackW - 24) / EGGY_IDS.length;
      for (let i = 0; i < EGGY_IDS.length; i++) {
        const id = EGGY_IDS[i];
        const sx = rackX + 12 + slotStep * (i + 0.5);
        const sy = rackY + rackH * 0.5;
        const got = collectedEggies.has(id);

        ctx.fillStyle = got ? 'rgba(255, 212, 59, 0.94)' : 'rgba(15, 23, 42, 0.72)';
        ctx.beginPath();
        ctx.arc(sx, sy, 17, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = got ? '#FFFBEB' : 'rgba(255, 212, 59, 0.28)';
        ctx.lineWidth = got ? 2.2 : 1.2;
        ctx.stroke();

        if (got) {
          drawSprite(ctx, assets.getEggy(id, 'pose'), sx, sy + 1, 31, 31);
        } else {
          // Dim mystery silhouette
          drawSprite(ctx, assets.getEggy(id, 'pose'), sx, sy + 1, 28, 28, { alpha: 0.22 });
          ctx.fillStyle = 'rgba(255, 243, 191, 0.55)';
          ctx.font = '900 12px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('?', sx, sy + 1);
        }
      }
      ctx.restore();

      // === 2.5D Trapezoid Perspective Dozer Bed & Side Gutters ===
      ctx.save();
      // Outer dark side gutter troughs (`漏币沟`) flanking lower half of table
      const gutterOuterOffset = 22;
      const gStartHW = halfWidthAt(gutterStartY);
      ctx.fillStyle = '#130104';
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx + side * gStartHW, gutterStartY);
        ctx.lineTo(cx + side * (gStartHW + gutterOuterOffset), gutterStartY);
        ctx.lineTo(cx + side * (botHalfW + gutterOuterOffset), cliffY);
        ctx.lineTo(cx + side * botHalfW, cliffY);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 212, 59, 0.22)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }

      // Gutter falling items (drawn behind main velvet table edge!)
      for (const f of fallingItems) {
        if (f.mode !== 'gutter') continue;
        ctx.save();
        ctx.globalAlpha = Math.max(0, f.life / 0.45);
        drawDozerCoin(ctx, f.x, f.y, f.r * 0.85, 0.9, 0);
        ctx.restore();
      }

      // Red-Velvet Gilded Dozer Table Surface
      const velvetG = ctx.createLinearGradient(0, bedTopY, 0, cliffY);
      velvetG.addColorStop(0, '#6B0714');
      velvetG.addColorStop(0.55, '#991B1B');
      velvetG.addColorStop(1, '#B91C1C');
      ctx.fillStyle = velvetG;
      ctx.beginPath();
      ctx.moveTo(cx - topHalfW, bedTopY);
      ctx.lineTo(cx + topHalfW, bedTopY);
      ctx.lineTo(cx + botHalfW, cliffY);
      ctx.lineTo(cx - botHalfW, cliffY);
      ctx.closePath();
      ctx.fill();

      // Subtle auspicious carpet watermark medallion in center of velvet bed
      const medY = lerp(bedTopY, cliffY, 0.62);
      ctx.strokeStyle = 'rgba(255, 212, 59, 0.16)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(cx, medY, 64, 46, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 212, 59, 0.13)';
      ctx.font = '900 34px "PingFang SC", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('暴富', cx, medY);

      // Front Jackpot Cliff Waterfall Lip + Dark Treasure Collection Slot below
      ctx.fillStyle = '#1C0206';
      roundRectPath(ctx, cx - botHalfW - 8, cliffY, (botHalfW + 8) * 2, 42, 10);
      ctx.fill();

      const lipGrad = ctx.createLinearGradient(0, cliffY - 4, 0, cliffY + 14);
      lipGrad.addColorStop(0, '#FFF3BF');
      lipGrad.addColorStop(0.5, '#FFD43B');
      lipGrad.addColorStop(1, '#B45309');
      ctx.fillStyle = lipGrad;
      ctx.fillRect(cx - botHalfW, cliffY - 3, botHalfW * 2, 14);

      ctx.fillStyle = '#5A0812';
      ctx.font = '900 10.5px "PingFang SC", system-ui, sans-serif';
      ctx.fillText('▼ 推落前缘 · 狂爆压岁钱与蛋仔盲盒 ▼', cx, cliffY + 4.5);

      // Upper Fixed Golden Side Rails (bedTopY -> gutterStartY)
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx + side * topHalfW, bedTopY);
        ctx.lineTo(cx + side * gStartHW, gutterStartY);
        ctx.stroke();
      }

      // Lower Side Gutters OR Glowing Lucky Side Guard Pillars (`🏮 护栏福灯`)!
      if (guardTimer > 0) {
        const pulse = 0.65 + 0.35 * Math.abs(Math.sin(time * 12));
        for (const side of [-1, 1]) {
          ctx.strokeStyle = `rgba(56, 189, 248, ${pulse})`;
          ctx.lineWidth = 9;
          ctx.beginPath();
          ctx.moveTo(cx + side * gStartHW, gutterStartY);
          ctx.lineTo(cx + side * botHalfW, cliffY);
          ctx.stroke();

          ctx.strokeStyle = '#FEF08A';
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.moveTo(cx + side * gStartHW, gutterStartY);
          ctx.lineTo(cx + side * botHalfW, cliffY);
          ctx.stroke();
        }
      } else {
        // Subtle dashed danger gutter indicator
        ctx.save();
        ctx.setLineDash([6, 6]);
        ctx.strokeStyle = 'rgba(255, 212, 59, 0.32)';
        ctx.lineWidth = 2;
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(cx + side * gStartHW, gutterStartY);
          ctx.lineTo(cx + side * botHalfW, cliffY);
          ctx.stroke();
        }
        ctx.restore();
      }

      // === Back Moving Golden Pusher Shelf (`推盘`) ===
      const backHW = halfWidthAt(backWallY) - 3;
      const pushHW = halfWidthAt(pusherY) - 3;

      const shelfG = ctx.createLinearGradient(0, backWallY, 0, pusherY);
      shelfG.addColorStop(0, '#D97706');
      shelfG.addColorStop(0.65, '#F59E0B');
      shelfG.addColorStop(1, '#FFE066');
      ctx.fillStyle = shelfG;
      ctx.beginPath();
      ctx.moveTo(cx - backHW, backWallY);
      ctx.lineTo(cx + backHW, backWallY);
      ctx.lineTo(cx + pushHW, pusherY);
      ctx.lineTo(cx - pushHW, pusherY);
      ctx.closePath();
      ctx.fill();

      // Pusher vertical front face (3D metallic wall)
      const faceH = 14;
      const faceG = ctx.createLinearGradient(0, pusherY - faceH * 0.5, 0, pusherY + faceH * 0.5);
      faceG.addColorStop(0, '#FFF3BF');
      faceG.addColorStop(0.4, '#F59E0B');
      faceG.addColorStop(1, '#78350F');
      ctx.fillStyle = faceG;
      ctx.fillRect(cx - pushHW, pusherY - faceH * 0.4, pushHW * 2, faceH);
      ctx.strokeStyle = '#FFF9DB';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(cx - pushHW, pusherY - faceH * 0.4, pushHW * 2, faceH);

      // Fixed top arcade back-wall header & tap drop hint
      const headG = ctx.createLinearGradient(0, bedTopY - 4, 0, backWallY + 4);
      headG.addColorStop(0, '#7F1D1D');
      headG.addColorStop(1, '#450A0A');
      ctx.fillStyle = headG;
      roundRectPath(ctx, cx - topHalfW - 4, bedTopY - 4, (topHalfW + 4) * 2, backWallY - bedTopY + 8, 6);
      ctx.fill();
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      ctx.fillStyle = '#FFF3BF';
      ctx.font = '800 11.5px "PingFang SC", system-ui, sans-serif';
      ctx.fillText('👆 点击 / 按住台面任意位置狂投金币!', cx, (bedTopY + backWallY) * 0.5 + 1);

      // === Draw All Items Sorted Back-to-Front (Painter's Algorithm for true 2.5D depth!) ===
      const renderList = items.slice().sort((a, b) => {
        if (a.onShelf !== b.onShelf) return a.onShelf ? -1 : 1;
        return a.y - b.y;
      });

      for (const it of renderList) {
        const sc = perspScaleAt(it.y);
        const visualY = it.onShelf ? it.y - 7 : it.y;
        if (it.kind === 'coin') {
          drawDozerCoin(ctx, it.x, visualY, it.r, sc, it.dropH);
        } else if (it.kind === 'ingot') {
          drawDozerIngot(ctx, it.x, visualY, it.r, sc, it.dropH);
        } else if (it.kind === 'redpacket') {
          drawDozerRedPacket(ctx, it.x, visualY, it.r, sc, it.rot, it.dropH);
        } else if (it.kind === 'headphones') {
          drawDozerHeadphonesSphere(ctx, it.x, visualY, it.r, sc, hpImg, time, it.dropH);
        } else if (it.kind === 'capsule') {
          drawDozerEggyCapsule(ctx, it.x, visualY, it.r, sc, it.eggyId, assets, time, it.dropH);
        }
      }

      // Jackpot items cascading down the front cliff!
      for (const f of fallingItems) {
        if (f.mode !== 'jackpot') continue;
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, f.life * 2.2));
        if (f.kind === 'capsule') {
          drawDozerEggyCapsule(ctx, f.x, f.y, f.r, 1.08, f.eggyId, assets, time, 0);
        } else if (f.kind === 'redpacket') {
          drawDozerRedPacket(ctx, f.x, f.y, f.r, 1.06, f.rot, 0);
        } else if (f.kind === 'ingot') {
          drawDozerIngot(ctx, f.x, f.y, f.r, 1.06, 0);
        } else {
          drawDozerCoin(ctx, f.x, f.y, f.r, 1.06, 0);
        }
        ctx.restore();
      }

      // Active Side Guard countdown badge
      if (guardTimer > 0) {
        drawBadge(ctx, cx, gutterStartY - 8, `🛡️ 护栏福灯全封锁 ${guardTimer.toFixed(1)}s`, {
          bg: 'rgba(3, 105, 161, 0.92)',
          color: '#FEF08A',
          border: '#7DD3FC',
          fontSize: 12.5,
          padX: 11,
          h: 24,
        });
      }

      // Giant Official Salted Fish sweeping across the table during `🐟 咸鱼震台`!
      if (fishQuakeAnim > 0) {
        const p = 1 - fishQuakeAnim;
        const fx = lerp(w * 0.88, w * 0.14, p);
        const fy = lerp(bedTopY + 80, cliffY - 30, Math.sin(p * Math.PI));
        const rot = -1.1 + p * 2.4;
        drawSprite(ctx, fishImg, fx, fy, 210, 210, {
          rot,
          alpha: Math.min(1, fishQuakeAnim * 2.4),
        });
      }
      ctx.restore();

      // === Bottom Action Bar — `🐟 咸鱼震台` Fever Skill ===
      const feverReady = feverCharge >= FEVER_MAX;
      ctx.save();
      if (feverReady) {
        const pulse = 1 + Math.sin(time * 9) * 0.032;
        ctx.translate(cx, feverBtnRect.y + feverBtnRect.h * 0.5);
        ctx.scale(pulse, pulse);
        ctx.translate(-cx, -(feverBtnRect.y + feverBtnRect.h * 0.5));
        drawPillButton(ctx, feverBtnRect, '咸鱼震台 · 全场暴落!', {
          bg: '#FFD43B',
          bgBottom: '#EA580C',
          text: '#450A0A',
          border: '#FFFBEB',
          fontSize: 19,
          icon: '🐟',
          radius: 26,
        });
      } else {
        // Charging meter button
        ctx.fillStyle = 'rgba(30, 4, 10, 0.88)';
        roundRectPath(ctx, feverBtnRect.x, feverBtnRect.y, feverBtnRect.w, feverBtnRect.h, 26);
        ctx.fill();

        const ratio = Math.max(0.06, feverCharge / FEVER_MAX);
        const fillG = ctx.createLinearGradient(feverBtnRect.x, 0, feverBtnRect.x + feverBtnRect.w, 0);
        fillG.addColorStop(0, '#DC2626');
        fillG.addColorStop(1, '#F59E0B');
        ctx.fillStyle = fillG;
        roundRectPath(
          ctx,
          feverBtnRect.x + 3,
          feverBtnRect.y + 3,
          (feverBtnRect.w - 6) * ratio,
          feverBtnRect.h - 6,
          23
        );
        ctx.fill();

        ctx.strokeStyle = 'rgba(255, 212, 59, 0.65)';
        ctx.lineWidth = 2.2;
        roundRectPath(ctx, feverBtnRect.x, feverBtnRect.y, feverBtnRect.w, feverBtnRect.h, 26);
        ctx.stroke();

        ctx.fillStyle = '#FFF3BF';
        ctx.font = '900 16.5px "PingFang SC", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(
          `🐟 咸鱼震台蓄力 ${feverCharge}/${FEVER_MAX}`,
          cx,
          feverBtnRect.y + feverBtnRect.h * 0.5 + 1
        );
      }
      ctx.restore();

      juice.draw(ctx);
      ctx.restore();

      // === Top HUD: Wealth + Coin Ammo + Timer + Sound ===
      drawBadge(ctx, safe.left + 72, safe.top + 22, `🧧 ¥${wealth.toLocaleString()}`, {
        bg: 'rgba(58, 5, 11, 0.85)',
        color: '#FFD43B',
        border: '#FFD43B',
        fontSize: 16.5,
        padX: 11,
        h: 34,
      });

      drawBadge(ctx, cx + 10, safe.top + 22, `🪙 余币 ${ammo}`, {
        bg: ammo <= 5 ? 'rgba(185, 28, 28, 0.9)' : 'rgba(58, 5, 11, 0.82)',
        color: '#FFF3BF',
        border: 'rgba(255, 212, 59, 0.6)',
        fontSize: 14.5,
        padX: 10,
        h: 32,
      });

      const timerX = safe.right - 84;
      if (endlessMode) {
        drawBadge(ctx, timerX, safe.top + 22, '♾️ 结算', {
          bg: 'rgba(217, 119, 6, 0.88)',
          color: '#FFFBEB',
          border: '#FFF3BF',
          fontSize: 13.5,
          padX: 9,
          h: 32,
        });
        endlessEndRect = { x: timerX - 38, y: safe.top + 4, w: 76, h: 36 };
      } else {
        endlessEndRect = null;
        const urgent = timeLeft <= 8;
        drawBadge(ctx, timerX, safe.top + 22, urgent ? `🔥${Math.ceil(timeLeft)}s` : `⏱${Math.ceil(timeLeft)}s`, {
          bg: urgent ? 'rgba(220, 38, 38, 0.92)' : 'rgba(58, 5, 11, 0.82)',
          color: '#FFF3BF',
          border: urgent ? '#FFD43B' : 'rgba(255, 212, 59, 0.45)',
          fontSize: 14.5,
          padX: 9,
          h: 32,
        });
      }

      soundRect = drawSoundButton(ctx, safe.right - 22, safe.top + 22, audio.muted);

      // End of 45s Match Result Card (`再来一局` & `继续无限狂推`!)
      if (phase === 'over') {
        const tier = RANK_TITLES.find((r) => wealth >= r.min) || RANK_TITLES[RANK_TITLES.length - 1];
        resultBtns = drawResultCard(ctx, w, h, {
          title: '蛋仔新春推币机战报',
          scoreText: `¥${wealth.toLocaleString()}`,
          badge: tier.badge,
          subtitle: `集齐盲盒蛋仔 ${collectedEggies.size}/${EGGY_IDS.length} · 推落宝物 ${prizesWon} 件`,
          img: assets.getEggy('yellow', 'pose'),
          accent: '#FFD43B',
          btnLabel: '再来一局',
          extraBtnLabel: '继续无限狂推',
        });
      }
    },
    cancel() {
      pointerDown = false;
    },
  };
}
