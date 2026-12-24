import { createAssetBank } from '../../../shared/assets.js';
import { createAudio } from '../../../shared/audio.js';
import {
  createJuice,
  drawBadge,
  drawPillButton,
  drawSoundButton,
  drawSprite,
  hitRect,
  roundRectPath,
} from '../../../shared/canvas-ui.js';
import {
  AURA_MAX_TAPS,
  createFortuneEggyStage,
  EGGY_3D_PALETTE,
  FORTUNE_SLIPS,
  SHELL_RARITIES,
  SSR_FORTUNE_SLIP,
} from '../fortune-eggy-3d.js';

const LUCKY_WORDS = [
  '福气+88!',
  '水逆退散!',
  '欧气翻倍!',
  '桃花朵朵!',
  '逢考必过!',
  '暴击×2!',
  '八方纳福!',
  '好运连连!',
];

const REEL_CANDIDATES = [
  '【上上吉签】鸿运滚滚来',
  '【八方鸿运签】金蛋送福来',
  '【天选锦鲤签】十连必出金',
  '🌟【SSR欧皇神签·万事胜意】',
  '【上上吉签】逢考必过蛋',
  '【天选锦鲤签】桃花朵朵开',
];

const CALLOUT_RADIAL_OFFSETS = [
  { dx: -58, dy: -54 },
  { dx: 58, dy: -54 },
  { dx: -62, dy: -16 },
  { dx: 62, dy: -16 },
];

let cachedPacketEnvGrad = null;
let cachedPacketCtx = null;

function drawFloatingRedPacket(ctx, rp, t) {
  ctx.save();
  ctx.translate(rp.x, rp.y);
  ctx.rotate(Math.sin(t * 3.6 + rp.phase) * 0.14);
  const pulse = 1 + Math.sin(t * 7 + rp.phase) * 0.04;
  ctx.scale(pulse * rp.popIn, pulse * rp.popIn);

  // Soft golden aura
  ctx.fillStyle = 'rgba(255, 212, 59, 0.28)';
  ctx.beginPath();
  ctx.arc(0, 0, 29, 0, Math.PI * 2);
  ctx.fill();

  // Envelope body (cached local gradient)
  if (cachedPacketCtx !== ctx || !cachedPacketEnvGrad) {
    cachedPacketCtx = ctx;
    const g = ctx.createLinearGradient(-20, -25, 20, 25);
    g.addColorStop(0, '#FF595E');
    g.addColorStop(0.55, '#DC2626');
    g.addColorStop(1, '#8C0B17');
    cachedPacketEnvGrad = g;
  }
  ctx.fillStyle = cachedPacketEnvGrad;
  roundRectPath(ctx, -19, -24, 38, 48, 8);
  ctx.fill();
  ctx.strokeStyle = '#FFD43B';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Flap curve
  ctx.strokeStyle = 'rgba(255, 224, 102, 0.8)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-17, -15);
  ctx.quadraticCurveTo(0, -1, 17, -15);
  ctx.stroke();

  // Golden '福' seal
  ctx.fillStyle = '#FFD43B';
  ctx.beginPath();
  ctx.arc(0, -3, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8C0B17';
  ctx.font = '900 10.5px "PingFang SC", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('福', 0, -2.5);

  // Mini cue text (pure festive blessing — zero cash inducement!)
  ctx.fillStyle = '#FFF9DB';
  ctx.font = '800 9px "PingFang SC", system-ui, sans-serif';
  ctx.fillText('点我接福', 0, 14);
  ctx.restore();
}

export function createDetail(progress, bridge) {
  const assets = progress.assets || (progress.assets = createAssetBank());
  const audio = progress.audio || (progress.audio = createAudio());
  assets.preload([['props', 'prop_fish']]);

  const stage = createFortuneEggyStage(0, { enableAuraLayer: true });
  const juice = createJuice();

  let width = 390;
  let height = 720;
  let t = 0;

  let coins = 0;
  let crackedEggs = 0;
  let wrapCount = 0;
  let dupStreak = 0;
  let luckyWordIdx = 0;
  let calloutOffsetIdx = 0;
  let lastLuckyFloatTime = -1;
  const unlockedSet = new Set();
  let grandFinaleUnlocked = false;
  let finaleFireworkWave = 0;
  let fireworkWaveTimer = 0;

  // 0.65s Slot-Rolling Fortune Reel + Bottom-Docked Fortune Scroll state
  let rollTimer = 0;
  let rollTickTimer = 0;
  let rollSlotIdx = 0;
  let pendingFortune = null;
  let pendingCritPct = 100;
  let activeFortune = null;
  let activeCritPct = 100;
  let fortunePop = 0;

  // 8 Drifting Blessing Pouches (🧧 点我接福)
  const redPackets = [];

  let pointerDown = false;
  let lastRubTime = 0;
  let fishSwing = 0;

  let soundRect = null;
  let newEggBtn = { x: 0, y: 0, w: 184, h: 52 };
  let fishBtn = { x: 0, y: 0, w: 136, h: 52 };

  function updateLayout(w, h) {
    width = w;
    height = h;
    stage.resize(w, h);
    const safe = bridge.getSafeRect();
    const gap = 10;
    const totalW = Math.min(safe.width - 8, 358);
    const btnY = safe.bottom - 56;
    const leftW = Math.round(totalW * 0.57);
    const rightW = totalW - leftW - gap;
    const startX = (w - totalW) / 2;
    newEggBtn = { x: startX, y: btnY, w: leftW, h: 52 };
    fishBtn = { x: startX + leftW + gap, y: btnY, w: rightW, h: 52 };
  }

  function getTotalCoinMult() {
    const rarity = stage.getCurrentRarity();
    return rarity.mult * (grandFinaleUnlocked ? 2 : 1);
  }

  function rollShellRarity() {
    if (wrapCount === 1) {
      return Math.random() < 0.42 ? 'prismatic' : 'jade';
    }
    const r = Math.random();
    if (r < 0.24) return 'prismatic';
    if (r < 0.58) return 'jade';
    return 'gold';
  }

  function pickNextEggyIndex() {
    const cur = stage.getEggyIndex();
    const total = EGGY_3D_PALETTE.length;

    if (unlockedSet.size < total) {
      const uncollected = [];
      for (let i = 0; i < total; i++) {
        if (!unlockedSet.has(EGGY_3D_PALETTE[i].id) && i !== cur) {
          uncollected.push(i);
        }
      }
      if (uncollected.length === 0) {
        for (let i = 0; i < total; i++) {
          if (!unlockedSet.has(EGGY_3D_PALETTE[i].id)) uncollected.push(i);
        }
      }
      if (uncollected.length > 0 && (dupStreak >= 1 || Math.random() < 0.80)) {
        dupStreak = 0;
        return uncollected[Math.floor(Math.random() * uncollected.length)];
      }
      dupStreak++;
    }

    const others = [];
    for (let i = 0; i < total; i++) {
      if (i !== cur) others.push(i);
    }
    return others[Math.floor(Math.random() * others.length)];
  }

  function spawnRedPacketRain() {
    redPackets.length = 0;
    const safe = bridge.getSafeRect();
    const minX = safe.left + 32;
    const maxX = safe.right - 32;
    const spanX = Math.max(120, maxX - minX);
    const startTop = safe.top + 96;
    const maxBottom = Math.max(startTop + 210, newEggBtn.y - 90);
    const travelDist = maxBottom - startTop;

    // 8 floating Blessing Pouches arranged in 2 staggered waves strictly below the top HUD bar!
    for (let i = 0; i < 8; i++) {
      const col = i % 4;
      const row = Math.floor(i / 4);
      const laneX = minX + ((col + 0.5) / 4) * spanX + (row === 1 ? (col % 2 === 0 ? 12 : -12) : 0);
      const initY = startTop + (col % 2) * 18;
      const speed = Math.max(52, (travelDist + 40) / 4.2);
      redPackets.push({
        baseX: Math.max(minX, Math.min(maxX, laneX)),
        x: Math.max(minX, Math.min(maxX, laneX)),
        y: initY,
        vy: speed * (0.92 + (i % 3) * 0.08),
        swayAmp: 11 + (i % 3) * 4,
        phase: i * 1.15,
        delay: row * 0.85 + (col % 2) * 0.14,
        life: 4.8,
        popIn: 0.05,
      });
    }
  }

  function triggerGrandFinale() {
    grandFinaleUnlocked = true;
    finaleFireworkWave = 3;
    fireworkWaveTimer = 0.35;
    coins += 2888;
    progress.score = coins;

    audio.play('win', 0.88);
    audio.play('firework', 0.88);
    audio.play('giggle', 0.82, 1.08);

    stage.spawnCoins3D({ x: 0, y: 0.4, z: 0.8 }, 34, 6.0);
    stage.spawnFirework3D({ x: -1.3, y: 1.5, z: -0.6 }, 36, [0xffd43b, 0xf472b6, 0x38bdf8, 0x10b981, 0xfff3bf]);
    stage.spawnFirework3D({ x: 1.3, y: 1.5, z: -0.6 }, 36, [0xffd43b, 0xff595e, 0xfde047, 0xc084fc, 0xffffff]);

    juice.addShake(18);
    juice.burst(width * 0.50, height * 0.42, 36, ['#FFD43B', '#FDE047', '#F472B6', '#38BDF8'], 400, 8.5);
    juice.ring(width * 0.5, height * 0.44, 180, '#FFD43B');
    juice.floatText(width * 0.5, height * 0.28, '👑 6/6 全满贯! +2888🪙 永久×2!', '#FFD43B', 24);
  }

  function startLayer3Ceremony(critPct = 888) {
    crackedEggs++;
    const rarity = stage.getCurrentRarity();
    const isSSR = rarity.id === 'prismatic' || (critPct >= 888 && (crackedEggs % 2 === 0 || rarity.id === 'jade'));
    pendingFortune = isSSR
      ? SSR_FORTUNE_SLIP
      : FORTUNE_SLIPS[(crackedEggs - 1) % FORTUNE_SLIPS.length];
    pendingCritPct = critPct;
    activeFortune = null;

    // 0.65s Rapid Slot-Rolling Fortune Reel!
    rollTimer = 0.65;
    rollTickTimer = 0.055;
    rollSlotIdx = 0;

    // Spawn 8 drifting clickable Red Packets simultaneously!
    spawnRedPacketRain();

    audio.play('slam', 0.84, 1.04);
    audio.play('firework', 0.84);
    juice.addShake(15);
    juice.burst(width * 0.5, height * 0.45, 34, rarity.fx2D.concat(['#FF595E', '#38BDF8']), 360, 8);
    juice.ring(width * 0.5, height * 0.46, 150, '#FFD43B');
    juice.floatText(width * 0.5, height * 0.30, '💥 灵丹破境! 摇神签+漫天福袋雨!', '#FFD43B', 23);
  }

  function lockInRolledFortune() {
    activeFortune = pendingFortune || FORTUNE_SLIPS[0];
    activeCritPct = pendingCritPct;
    pendingFortune = null;
    fortunePop = 1.0;

    const mult = getTotalCoinMult();
    const critMult = activeCritPct / 100;
    const jackpot = Math.round(168 * mult * critMult);
    coins += jackpot;
    progress.score = coins;

    const pal = stage.getCurrentPalette();
    const wasFull = unlockedSet.size === EGGY_3D_PALETTE.length;
    unlockedSet.add(pal.id);

    if (!wasFull && unlockedSet.size === EGGY_3D_PALETTE.length) {
      triggerGrandFinale();
    } else {
      audio.play('win', 0.86, activeFortune.ssr ? 1.12 : 1.02);
      audio.play('giggle', 0.76, 1.06);
      audio.play('coin', 0.82, 1.18);
      juice.addShake(12);
      const scrollCenterY = newEggBtn.y - 40;
      juice.burst(width * 0.5, scrollCenterY, 28, ['#FFD43B', '#FFF3BF', '#F472B6', '#38BDF8'], 310, 7);
      juice.floatText(
        width * 0.5,
        newEggBtn.y - 92,
        `🎰 开出【${activeFortune.rank}】+${jackpot}🪙!`,
        '#FDE047',
        22
      );
    }
  }

  function popRedPacketAt(index) {
    const rp = redPackets[index];
    if (!rp) return;
    redPackets.splice(index, 1);

    const gain = 188 * (grandFinaleUnlocked ? 2 : 1);
    coins += gain;
    progress.score = coins;

    audio.play('pop', 0.82, 1.12 + Math.random() * 0.16);
    audio.play('coin', 0.82, 1.20);
    juice.burst(rp.x, rp.y, 18, ['#FFD43B', '#FF595E', '#FFF3BF'], 260, 6.5);
    juice.ring(rp.x, rp.y, 68, '#FFD43B');
    juice.floatText(rp.x, rp.y - 18, `🧧 +${gain}🪙 好运+1!`, '#FFD43B', 22);
  }

  function emitStaggeredEggCallout(text, color, fontSize = 22, force = false) {
    if (!force && t - lastLuckyFloatTime < 0.13) return;
    lastLuckyFloatTime = t;
    const off = CALLOUT_RADIAL_OFFSETS[calloutOffsetIdx % CALLOUT_RADIAL_OFFSETS.length];
    calloutOffsetIdx++;
    const safe = bridge.getSafeRect();
    const cx = Math.max(72, Math.min(width - 72, width * 0.5 + off.dx));
    const cy = Math.max(safe.top + 86, height * 0.46 + off.dy);
    juice.floatText(cx, cy, text, color, fontSize);
  }

  function handleStageInteraction(pt, res) {
    const rarity = stage.getCurrentRarity();
    const mult = getTotalCoinMult();

    if (res.phase === 'shell' || res.phase === 'shell_to_aura') {
      const total = res.totalChunks || 12;
      const broken = total - (res.intactCount ?? 0);
      const gain = 88 * mult;
      coins += gain;
      progress.score = coins;

      const word = LUCKY_WORDS[luckyWordIdx % LUCKY_WORDS.length];
      luckyWordIdx++;

      const pitch = Math.min(1.68, 0.88 + rarity.pitchBoost + (broken / total) * 0.46);
      audio.play('crack', 0.82, pitch);
      audio.play('coin', 0.68, Math.min(1.68, 0.96 + (broken / total) * 0.34));
      juice.addShake(6.5);
      juice.burst(pt.x, pt.y, 15, rarity.fx2D, 250, 6);
      juice.ring(pt.x, pt.y, 70, rarity.borderColor);

      if (res.phase === 'shell_to_aura') {
        audio.play('boing', 0.82, 1.12);
        audio.play('combo', 0.78, 1.0);
        juice.addShake(11);
        juice.ring(width * 0.5, height * 0.46, 130, '#38BDF8');
        juice.floatText(width * 0.5, height * 0.31, '🔮 宝壳全碎! 狂点灵丹飙888%欧气!', '#7DD3FC', 22);
      } else {
        emitStaggeredEggCallout(`✨ ${word}`, rarity.textColor, 22, false);
      }
      return;
    }

    if (res.phase === 'aura_charge') {
      const step = res.auraTaps || 1;
      const crit = res.critPct || 168;
      const gain = (48 + step * 16) * mult;
      coins += gain;
      progress.score = coins;

      // Rising musical combo chimes!
      const musicalPitch = Math.min(1.72, 0.94 + step * 0.095);
      audio.play('combo', 0.82, musicalPitch);
      audio.play('pop', 0.68, musicalPitch);
      juice.addShake(6 + step * 0.8);
      juice.burst(pt.x, pt.y, 16, ['#FFD43B', '#38BDF8', '#F472B6', '#FFFBEB'], 270, 6.5);
      juice.ring(pt.x, pt.y, 78 + step * 5, step >= 5 ? '#F472B6' : '#38BDF8');
      const firePrefix = crit >= 500 ? '🔥' : '🔮';
      emitStaggeredEggCallout(
        `${firePrefix} 欧气暴击 ${crit}%!`,
        crit >= 500 ? '#FDE047' : '#7DD3FC',
        23,
        step === 1 || step >= AURA_MAX_TAPS - 1
      );
      return;
    }

    if (res.phase === 'aura_burst') {
      startLayer3Ceremony(res.critPct || 888);
      return;
    }

    if (res.freeSquish) {
      const gain = 18 * (grandFinaleUnlocked ? 2 : 1);
      coins += gain;
      progress.score = coins;
      audio.play('squish', 0.74, 0.92 + Math.random() * 0.28);
      if ((progress.squishes || 0) % 2 === 0) {
        audio.play('giggle', 0.56, 0.98 + Math.random() * 0.18);
      }
      juice.ring(pt.x, pt.y, 58, '#FFF3BF');
      const word = LUCKY_WORDS[luckyWordIdx++ % LUCKY_WORDS.length];
      emitStaggeredEggCallout(`Q弹! ${word}`, '#FFF3BF', 21, false);
    }
  }

  return {
    playable() { return true; },
    layout(w, h) {
      updateLayout(w, h);
    },
    restart() {
      coins = 0;
      crackedEggs = 0;
      wrapCount = 0;
      dupStreak = 0;
      calloutOffsetIdx = 0;
      lastLuckyFloatTime = -1;
      unlockedSet.clear();
      grandFinaleUnlocked = false;
      finaleFireworkWave = 0;
      rollTimer = 0;
      pendingFortune = null;
      activeFortune = null;
      redPackets.length = 0;
      stage.wrapNewEgg(0, 'gold');
      juice.clear();
    },
    update(dt) {
      t += dt;
      stage.update(dt, false);
      juice.update(dt);

      if (fortunePop > 0) fortunePop = Math.max(0, fortunePop - dt * 3.4);
      if (fishSwing > 0) fishSwing = Math.max(0, fishSwing - dt * 3.2);

      // Update 0.65s Slot-Rolling Fortune Reel!
      if (rollTimer > 0) {
        rollTimer -= dt;
        rollTickTimer -= dt;
        if (rollTickTimer <= 0) {
          rollTickTimer = 0.062;
          rollSlotIdx = (rollSlotIdx + 1) % REEL_CANDIDATES.length;
          audio.play('click', 0.58, 1.15 + (rollSlotIdx % 4) * 0.1);
        }
        if (rollTimer <= 0) {
          rollTimer = 0;
          lockInRolledFortune();
        }
      }

      // Update drifting clickable Blessing Pouches (4.5s)
      const maxPacketY = newEggBtn.y - 82;
      for (let i = redPackets.length - 1; i >= 0; i--) {
        const rp = redPackets[i];
        if (rp.delay > 0) {
          rp.delay -= dt;
          continue;
        }
        rp.life -= dt;
        rp.popIn = Math.min(1, rp.popIn + dt * 4.5);
        rp.y += rp.vy * dt;
        rp.x = rp.baseX + Math.sin(t * 2.8 + rp.phase) * rp.swayAmp;
        if (rp.life <= 0 || rp.y > maxPacketY) {
          redPackets.splice(i, 1);
        }
      }

      // Celebratory 6/6 Grand Finale background firework waves
      if (finaleFireworkWave > 0) {
        fireworkWaveTimer -= dt;
        if (fireworkWaveTimer <= 0) {
          fireworkWaveTimer = 0.55;
          finaleFireworkWave--;
          const fx = width * (0.24 + Math.random() * 0.52);
          const fy = height * (0.24 + Math.random() * 0.16);
          audio.play('firework', 0.65, 0.96 + Math.random() * 0.22);
          stage.spawnFirework3D(
            { x: (Math.random() - 0.5) * 2.2, y: 1.2 + Math.random() * 0.7, z: -0.7 },
            26,
            [0xffd43b, 0xf472b6, 0x38bdf8, 0x6ee7b7]
          );
          juice.burst(fx, fy, 22, ['#FFD43B', '#F472B6', '#38BDF8', '#6EE7B7', '#FFF3BF'], 300, 7);
          juice.ring(fx, fy, 100, '#FFD43B');
        }
      }
    },
    render3D(renderer) {
      renderer.render(stage.scene, stage.camera);
    },
    pointer(type, pt) {
      if (type === 'pointerdown') {
        audio.unlock();
        if (soundRect && hitRect(pt, soundRect)) {
          audio.toggleMute();
          audio.play('click', 0.6);
          return;
        }

        // Check falling Blessing Pouches first so tapping them pops immediately!
        for (let i = redPackets.length - 1; i >= 0; i--) {
          const rp = redPackets[i];
          if (rp.delay > 0) continue;
          if (Math.abs(pt.x - rp.x) <= 30 && Math.abs(pt.y - rp.y) <= 34) {
            popRedPacketAt(i);
            return;
          }
        }

        if (hitRect(pt, newEggBtn)) {
          rollTimer = 0;
          pendingFortune = null;
          activeFortune = null;
          redPackets.length = 0;
          wrapCount++;
          const rarityId = rollShellRarity();
          const nextIdx = pickNextEggyIndex();
          stage.wrapNewEgg(nextIdx, rarityId);
          const rarity = SHELL_RARITIES[rarityId];

          audio.play('boing', 0.78, 1.0 + rarity.pitchBoost * 0.5);
          if (rarityId === 'prismatic') {
            audio.play('combo', 0.78, 1.24);
          } else if (rarityId === 'jade') {
            audio.play('coin', 0.72, 1.18);
          }

          juice.burst(width * 0.5, height * 0.46, 24, rarity.fx2D, 310, 7);
          juice.ring(width * 0.5, height * 0.46, 110, rarity.borderColor);
          const callout = rarityId === 'prismatic'
            ? '🌈 刷出七彩欧皇金蛋 ×3福气!'
            : (rarityId === 'jade' ? '💚 刷出翡翠灵玉金蛋 ×2福气!' : '🪙 新金蛋已备好 · 层层敲出神签!');
          juice.floatText(width * 0.5, height * 0.32, callout, rarity.textColor, 21);
          return;
        }

        if (hitRect(pt, fishBtn)) {
          fishSwing = 1;
          const gain = 128 * (grandFinaleUnlocked ? 2 : 1);
          coins += gain;
          progress.score = coins;
          const fishRes = stage.slapWithFish();
          audio.play('fish_slap', 0.86);
          audio.play('coin', 0.78, 1.14);
          juice.addShake(12);
          juice.burst(width * 0.5, height * 0.46, 22, ['#FFD43B', '#4CC9F0', '#FFF3BF'], 310, 7);
          juice.ring(width * 0.5, height * 0.46, 120, '#FFD43B');

          if (fishRes.advancedTo === 'aura_burst') {
            startLayer3Ceremony(fishRes.critPct || 888);
          } else if (fishRes.advancedTo === 'aura') {
            juice.floatText(width * 0.5, height * 0.32, '🐟 咸鱼破壳! 进入灵丹聚气!', '#7DD3FC', 22);
          } else if (fishRes.advancedTo === 'aura_charge') {
            juice.floatText(width * 0.5, height * 0.32, `🐟 咸鱼助威! 欧气飙至 ${fishRes.critPct}%!`, '#FDE047', 22);
          } else {
            juice.floatText(width * 0.5, height * 0.32, `🐟 咸鱼送福! +${gain}福气`, '#FFD43B', 24);
          }
          return;
        }

        pointerDown = true;
        lastRubTime = t;
        progress.squishes = (progress.squishes || 0) + 1;
        let res = stage.hitInteract(pt.ndcX, pt.ndcY, false);
        if (!res.hit) {
          const safe = bridge.getSafeRect();
          if (
            pt.y > safe.top + 82 &&
            pt.y < newEggBtn.y - 16 &&
            Math.hypot(pt.x - width * 0.5, pt.y - height * 0.46) < 145
          ) {
            const assistNdcX = Math.max(-0.48, Math.min(0.48, ((pt.x - width * 0.5) / Math.max(1, width * 0.5)) * 0.55));
            const assistNdcY = Math.max(-0.42, Math.min(0.42, -((pt.y - height * 0.46) / Math.max(1, height * 0.5)) * 0.55));
            res = stage.hitInteract(assistNdcX, assistNdcY, false);
          }
        }
        if (res.hit) handleStageInteraction(pt, res);
      } else if (type === 'pointermove') {
        if (!pointerDown) return;
        // Swipe-pop falling blessing pouches effortlessly too!
        for (let i = redPackets.length - 1; i >= 0; i--) {
          const rp = redPackets[i];
          if (rp.delay > 0) continue;
          if (Math.abs(pt.x - rp.x) <= 28 && Math.abs(pt.y - rp.y) <= 32) {
            popRedPacketAt(i);
            return;
          }
        }
        // Rubbing across the 3D Eggy (spaced cleanly so Layer 1/2 still feels deliberate & rich)
        const rubInterval = stage.getLayerPhase() === 'opened' ? 0.14 : 0.24;
        if (t - lastRubTime >= rubInterval) {
          lastRubTime = t;
          const res = stage.hitInteract(pt.ndcX, pt.ndcY, true);
          if (res.hit) handleStageInteraction(pt, res);
        }
      } else if (type === 'pointerup' || type === 'pointercancel') {
        pointerDown = false;
      }
    },
    drawHUD(ctx, w, h) {
      const safe = bridge.getSafeRect();
      const layerPhase = stage.getLayerPhase();
      const intact = stage.getIntactCount();
      const total = stage.getTotalChunks();
      const broken = total - intact;
      const auraTaps = stage.getAuraTaps();
      const critPct = stage.getCritPercent();
      const pal = stage.getCurrentPalette();
      const rarity = stage.getCurrentRarity();

      ctx.save();

      // 1. ULTRA-SLIM TOP HUD (Row 1 at safe.top + 18, Row 2 at safe.top + 51 — NEVER exceeding safe.top + 66!)
      drawBadge(ctx, safe.left + 76, safe.top + 18, `✨ 福气 ${coins.toLocaleString()}`, {
        bg: 'rgba(58, 5, 11, 0.82)',
        color: '#FFD43B',
        border: '#FFD43B',
        fontSize: 15,
        padX: 12,
        h: 30,
      });

      const colLabel = grandFinaleUnlocked
        ? '👑 6/6满贯×2'
        : `🧧 图鉴 ${unlockedSet.size}/${EGGY_3D_PALETTE.length}`;
      drawBadge(ctx, w * 0.5 + 28, safe.top + 18, colLabel, {
        bg: grandFinaleUnlocked ? 'rgba(180, 83, 9, 0.92)' : 'rgba(58, 5, 11, 0.74)',
        color: '#FFF3BF',
        border: grandFinaleUnlocked ? '#FFFBEB' : 'rgba(255,212,59,0.55)',
        fontSize: 13.5,
        padX: 11,
        h: 30,
      });

      soundRect = drawSoundButton(ctx, safe.right - 22, safe.top + 18, audio.muted);

      // Row 2: ONE slim stage bar at safe.top + 52 (height 24px -> bottom = safe.top + 64 <= safe.top + 66!)
      const barW = Math.min(safe.width - 12, 352);
      const barH = 24;
      const barX = (w - barW) * 0.5;
      const barY = safe.top + 40; // center = safe.top + 52, bottom = safe.top + 64!

      ctx.fillStyle = 'rgba(38, 4, 10, 0.82)';
      roundRectPath(ctx, barX, barY, barW, barH, 12);
      ctx.fill();

      let fillRatio = 0;
      let fillStart = rarity.barStart;
      let fillEnd = rarity.barEnd;
      let barBorder = rarity.borderColor;
      let stageText = '';

      if (layerPhase === 'shell') {
        fillRatio = broken / total;
        stageText = `${rarity.shortTag} · 第1层敲宝壳 (${broken}/${total})`;
      } else if (layerPhase === 'aura') {
        fillRatio = auraTaps / AURA_MAX_TAPS;
        fillStart = '#38BDF8';
        fillEnd = '#F472B6';
        barBorder = '#7DD3FC';
        stageText = `🔮 第2层狂点聚灵丹 (${auraTaps}/${AURA_MAX_TAPS}) · 欧气暴击 ${critPct}%!`;
      } else if (rollTimer > 0) {
        fillRatio = 1;
        fillStart = '#F59E0B';
        fillEnd = '#FDE047';
        barBorder = '#FFFBEB';
        stageText = `🎰 第3层·破丹摇神签中... (暴击 ${pendingCritPct}%)`;
      } else if (redPackets.length > 0) {
        fillRatio = redPackets.length / 8;
        fillStart = '#DC2626';
        fillEnd = '#F59E0B';
        barBorder = '#FFD43B';
        stageText = `🧧 戳飘落福袋接福气 (${redPackets.length}个) · 随意揉捏财神蛋!`;
      } else {
        fillRatio = unlockedSet.size / EGGY_3D_PALETTE.length;
        fillStart = '#D97706';
        fillEnd = '#FFD43B';
        barBorder = '#FFD43B';
        stageText = grandFinaleUnlocked
          ? '👑 6/6财神大满贯 · 全场永久×2福气加成!'
          : `✨ ${pal.name}送福中 · 可随意揉捏或再敲新金蛋!`;
      }

      if (fillRatio > 0.02) {
        const fg = ctx.createLinearGradient(barX, barY, barX + barW, barY);
        fg.addColorStop(0, fillStart);
        fg.addColorStop(1, fillEnd);
        ctx.fillStyle = fg;
        ctx.globalAlpha = 0.42;
        roundRectPath(ctx, barX + 2, barY + 2, Math.max(16, (barW - 4) * Math.min(1, fillRatio)), barH - 4, 10);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      ctx.strokeStyle = barBorder;
      ctx.lineWidth = 1.6;
      roundRectPath(ctx, barX, barY, barW, barH, 12);
      ctx.stroke();

      ctx.fillStyle = '#FFFBEB';
      ctx.font = '800 12.5px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(stageText, w * 0.5, barY + barH * 0.5 + 0.5, barW - 18);

      // 2. FALLING CLICKABLE BLESSING POUCHES (strictly between top HUD and bottom scroll!)
      for (let i = 0; i < redPackets.length; i++) {
        if (redPackets[i].delay > 0) continue;
        drawFloatingRedPacket(ctx, redPackets[i], t);
      }

      // 2b. FRAME-1 VISUAL TAP CUE ON 3D GOLDEN EGG (instant 0.2s comprehension before first tap!)
      if (crackedEggs === 0 && coins === 0) {
        const eggCx = w * 0.5;
        const eggCy = h * 0.46;
        ctx.save();

        // Two phased expanding golden tap-ripples at the 3D egg's center focal point
        for (let k = 0; k < 2; k++) {
          const prog = (t * 1.35 + k * 0.5) % 1;
          const ripR = 18 + prog * 56;
          ctx.strokeStyle = `rgba(255, 212, 59, ${(1 - prog) * 0.88})`;
          ctx.lineWidth = 3.2 - prog * 1.8;
          ctx.beginPath();
          ctx.arc(eggCx, eggCy + 4, ripR, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Inner pulsing golden target bullseye
        const bullR = 20 + Math.sin(t * 9) * 3.5;
        ctx.fillStyle = 'rgba(255, 243, 191, 0.24)';
        ctx.beginPath();
        ctx.arc(eggCx, eggCy + 4, bullR, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFFBEB';
        ctx.lineWidth = 2.4;
        ctx.stroke();

        // Bouncing high-contrast tap badge right over the 3D Golden Egg's center focal zone
        const bounce = Math.sin(t * 7.5);
        const cueScale = 1 + bounce * 0.048;
        ctx.translate(eggCx, eggCy + 46 + bounce * 4.5);
        ctx.scale(cueScale, cueScale);
        drawBadge(ctx, 0, 0, '👆 连点敲碎金宝壳', {
          bg: 'rgba(138, 12, 24, 0.92)',
          color: '#FEF08A',
          border: '#FFD43B',
          fontSize: 15,
          padX: 14,
          h: 32,
        });
        ctx.restore();
      }

      // 3. BOTTOM-DOCKED GOLDEN-CRIMSON FORTUNE SCROLL (y = newEggBtn.y - 72, h = 64 — NEVER overlaps 3D Eggy face/hat!)
      if (rollTimer > 0 || activeFortune) {
        const scrollW = Math.min(safe.width - 10, 354);
        const scrollH = 64;
        const sx = (w - scrollW) * 0.5;
        const sy = newEggBtn.y - 72;
        const popScale = rollTimer > 0
          ? 1 + Math.sin(t * 28) * 0.015
          : 1 + Math.sin(fortunePop * Math.PI) * 0.10;

        ctx.save();
        ctx.translate(w * 0.5, sy + scrollH * 0.5);
        ctx.scale(popScale, popScale);
        ctx.translate(-w * 0.5, -(sy + scrollH * 0.5));

        const isSSR = activeFortune && activeFortune.ssr;
        const sg = ctx.createLinearGradient(sx, sy, sx + scrollW, sy + scrollH);
        if (isSSR) {
          sg.addColorStop(0, 'rgba(112, 26, 117, 0.95)');
          sg.addColorStop(0.5, 'rgba(190, 24, 93, 0.95)');
          sg.addColorStop(1, 'rgba(124, 45, 18, 0.95)');
        } else {
          sg.addColorStop(0, 'rgba(153, 18, 28, 0.94)');
          sg.addColorStop(0.5, 'rgba(185, 28, 28, 0.94)');
          sg.addColorStop(1, 'rgba(105, 8, 20, 0.94)');
        }
        ctx.fillStyle = sg;
        roundRectPath(ctx, sx, sy, scrollW, scrollH, 14);
        ctx.fill();

        // Ornate golden scroll rollers on left & right ends
        ctx.fillStyle = '#F59E0B';
        roundRectPath(ctx, sx - 4, sy - 3, 9, scrollH + 6, 4.5);
        ctx.fill();
        roundRectPath(ctx, sx + scrollW - 5, sy - 3, 9, scrollH + 6, 4.5);
        ctx.fill();

        ctx.strokeStyle = isSSR ? '#FDE047' : '#FFD43B';
        ctx.lineWidth = 2.4;
        roundRectPath(ctx, sx, sy, scrollW, scrollH, 14);
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        if (rollTimer > 0) {
          ctx.fillStyle = '#FDE047';
          ctx.font = '900 13px "PingFang SC", system-ui, sans-serif';
          ctx.fillText(`🎰 正在摇出本命神签... (欧气暴击 ${pendingCritPct}%)`, w * 0.5, sy + 20, scrollW - 26);

          ctx.fillStyle = '#FFFFFF';
          ctx.font = '900 17px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
          ctx.fillText(REEL_CANDIDATES[rollSlotIdx], w * 0.5, sy + 44, scrollW - 26);
        } else if (activeFortune) {
          const titlePrefix = activeFortune.ssr ? '🌟' : '🧧';
          const critBadge = activeCritPct > 100 ? ` · 暴击${activeCritPct}%` : '';
          ctx.fillStyle = '#FDE047';
          ctx.font = '900 16.5px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
          ctx.fillText(
            `${titlePrefix}【${activeFortune.rank}】${activeFortune.pun}`,
            w * 0.5,
            sy + 22,
            scrollW - 24
          );

          ctx.fillStyle = '#FFF3BF';
          ctx.font = '700 12.5px "PingFang SC", system-ui, sans-serif';
          ctx.fillText(
            `${pal.name}赐福 · ${activeFortune.sub}${critBadge}`,
            w * 0.5,
            sy + 45,
            scrollW - 24
          );
        }
        ctx.restore();
      }

      // 4. Swinging Salted Fish Overlay
      if (fishSwing > 0) {
        const fishImg = assets.getProp('prop_fish');
        const p = 1 - fishSwing;
        const fx = w * 0.78 - Math.sin(p * Math.PI) * (w * 0.34);
        const fy = h * 0.45 + Math.cos(p * Math.PI) * 28;
        const rot = -0.8 + p * 2.2;
        drawSprite(ctx, fishImg, fx, fy, 142, 142, { rot, alpha: Math.min(1, fishSwing * 2.2) });
      }

      // 5. Bottom Festive Action Buttons
      drawPillButton(ctx, newEggBtn, '再敲一只金蛋', {
        bg: '#FFD43B',
        bgBottom: '#F59E0B',
        text: '#5A0812',
        border: '#FFF3BF',
        fontSize: 17.5,
        icon: '🧧',
        radius: 25,
      });

      drawPillButton(ctx, fishBtn, '咸鱼送福', {
        bg: '#EF233C',
        bgBottom: '#9B0A1A',
        text: '#FFF3BF',
        border: '#FFD43B',
        fontSize: 16.5,
        icon: '🐟',
        radius: 25,
      });

      ctx.restore();
      juice.draw(ctx);
    },
    cancel() {
      pointerDown = false;
    },
  };
}
