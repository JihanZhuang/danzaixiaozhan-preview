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

// 6 Unique Stackable Caishen Collection Cards (3 cols × 2 rows in 图鉴阁)
const CAISHEN_ALBUM_CARDS = [
  {
    id: 'yellow',
    spriteSlug: 'yellow_pose',
    title: '招财金蛋神',
    accent: '#FFD43B',
    cardBgTop: 'rgba(146, 64, 14, 0.92)',
    cardBgBot: 'rgba(69, 26, 3, 0.95)',
    buffLines: ['敲击基础福气', '永久 +30%!'],
    shortBuff: '敲击福气+30%',
  },
  {
    id: 'pink',
    spriteSlug: 'pink_pose',
    title: '桃花福袋仙',
    accent: '#FF85B3',
    cardBgTop: 'rgba(157, 23, 77, 0.92)',
    cardBgBot: 'rgba(76, 5, 25, 0.95)',
    buffLines: ['破丹福袋雨', '数量+3 (共11个)'],
    shortBuff: '福袋雨+3个',
  },
  {
    id: 'blue',
    spriteSlug: 'blue_pose',
    title: '灵丹聚气官',
    accent: '#38BDF8',
    cardBgTop: 'rgba(3, 105, 161, 0.92)',
    cardBgBot: 'rgba(12, 45, 72, 0.95)',
    buffLines: ['第2层灵丹暴击', '上限 +220%!'],
    shortBuff: '灵丹暴击+220%',
  },
  {
    id: 'green',
    spriteSlug: 'green_happy',
    title: '翡翠欧皇星',
    accent: '#34D399',
    cardBgTop: 'rgba(6, 95, 70, 0.92)',
    cardBgBot: 'rgba(4, 47, 36, 0.95)',
    buffLines: ['翡翠/七彩稀有', '金蛋概率翻倍!'],
    shortBuff: '稀有金蛋率翻倍',
  },
  {
    id: 'red',
    spriteSlug: 'red_cheer',
    title: '爆竹破壳王',
    accent: '#FF595E',
    cardBgTop: 'rgba(185, 28, 28, 0.92)',
    cardBgBot: 'rgba(79, 10, 23, 0.95)',
    buffLines: ['重锤暴击! 每次', '额外震碎相邻壳'],
    shortBuff: '重锤双倍破壳',
  },
  {
    id: 'black',
    spriteSlug: 'black_pose',
    title: '暗金咸鱼尊',
    accent: '#FDE047',
    cardBgTop: 'rgba(51, 65, 85, 0.94)',
    cardBgBot: 'rgba(15, 23, 42, 0.96)',
    buffLines: ['咸鱼威力翻倍', '+必爆3枚金福袋'],
    shortBuff: '咸鱼翻倍+3金福袋',
  },
].map((card) => ({
  ...card,
  paletteIdx: Math.max(0, EGGY_3D_PALETTE.findIndex((p) => p.id === card.id)),
}));

const ALBUM_BY_ID = Object.fromEntries(CAISHEN_ALBUM_CARDS.map((c) => [c.id, c]));

let cachedPacketEnvGrad = null;
let cachedGoldenEnvGrad = null;
let cachedPacketCtx = null;

function drawFloatingRedPacket(ctx, rp, t) {
  ctx.save();
  ctx.translate(rp.x, rp.y);
  ctx.rotate(Math.sin(t * 3.6 + rp.phase) * 0.14);
  const pulse = 1 + Math.sin(t * 7 + rp.phase) * 0.045;
  ctx.scale(pulse * rp.popIn, pulse * rp.popIn);

  const isGold = !!rp.isGoldenFishPouch;

  // Soft golden aura
  ctx.fillStyle = isGold ? 'rgba(253, 224, 71, 0.42)' : 'rgba(255, 212, 59, 0.28)';
  ctx.beginPath();
  ctx.arc(0, 0, isGold ? 32 : 29, 0, Math.PI * 2);
  ctx.fill();

  // Envelope body (cached local gradients)
  if (cachedPacketCtx !== ctx || !cachedPacketEnvGrad || !cachedGoldenEnvGrad) {
    cachedPacketCtx = ctx;
    const g = ctx.createLinearGradient(-20, -25, 20, 25);
    g.addColorStop(0, '#FF595E');
    g.addColorStop(0.55, '#DC2626');
    g.addColorStop(1, '#8C0B17');
    cachedPacketEnvGrad = g;

    const gg = ctx.createLinearGradient(-20, -25, 20, 25);
    gg.addColorStop(0, '#FFFBEB');
    gg.addColorStop(0.45, '#FACC15');
    gg.addColorStop(1, '#B45309');
    cachedGoldenEnvGrad = gg;
  }
  ctx.fillStyle = isGold ? cachedGoldenEnvGrad : cachedPacketEnvGrad;
  roundRectPath(ctx, -19, -24, 38, 48, 8);
  ctx.fill();
  ctx.strokeStyle = isGold ? '#FFFBEB' : '#FFD43B';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Flap curve
  ctx.strokeStyle = isGold ? 'rgba(146, 64, 14, 0.72)' : 'rgba(255, 224, 102, 0.8)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-17, -15);
  ctx.quadraticCurveTo(0, -1, 17, -15);
  ctx.stroke();

  // Seal
  ctx.fillStyle = isGold ? '#DC2626' : '#FFD43B';
  ctx.beginPath();
  ctx.arc(0, -3, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = isGold ? '#FEF08A' : '#8C0B17';
  ctx.font = '900 10.5px "PingFang SC", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('福', 0, -2.5);

  // Mini cue text (pure festive blessing — zero cash inducement!)
  ctx.fillStyle = isGold ? '#78350F' : '#FFF9DB';
  ctx.font = '900 9px "PingFang SC", system-ui, sans-serif';
  ctx.fillText(isGold ? '金福袋' : '点我接福', 0, 14);
  ctx.restore();
}

export function createDetail(progress, bridge) {
  const assets = progress.assets || (progress.assets = createAssetBank());
  const audio = progress.audio || (progress.audio = createAudio());
  assets.preload([
    ['props', 'prop_fish'],
    ['eggies', 'yellow_pose'],
    ['eggies', 'pink_pose'],
    ['eggies', 'blue_pose'],
    ['eggies', 'green_happy'],
    ['eggies', 'red_cheer'],
    ['eggies', 'black_pose'],
  ]);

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
  const newlyUnlockedIds = new Set();
  let hasUnreadAlbumUnlock = false;
  let showAlbum = false;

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

  // Drifting Blessing Pouches (8 base -> 11 with pink 桃花福袋仙, +3 gold pouches with black 暗金咸鱼尊!)
  const redPackets = [];

  let pointerDown = false;
  let lastRubTime = 0;
  let fishSwing = 0;

  let soundRect = null;
  let albumBtnRect = null;
  let albumPanelRect = null;
  let albumCloseBtnRect = null;
  const albumCardRects = [];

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

  // --- PASSIVE BUFF HELPERS (ALL 6 WIRED INTO GAMEPLAY MATH!) ---
  function getFinaleMult() {
    // 6/6 集齐 activates 👑 六神合体·全场福气永久 ×3!
    return grandFinaleUnlocked ? 3 : 1;
  }

  function getYellowTapMult() {
    // yellow (招财金蛋神): 敲击基础福气 +30%
    return unlockedSet.has('yellow') ? 1.3 : 1.0;
  }

  function getTotalCoinMult() {
    const rarity = stage.getCurrentRarity();
    return rarity.mult * getFinaleMult();
  }

  function getRainPouchCapacity() {
    // pink (桃花福袋仙): 破丹福袋雨数量 +3 个 (8 -> 11 pouches!)
    return unlockedSet.has('pink') ? 11 : 8;
  }

  function getEffectiveCritPct(rawCrit = stage.getCritPercent(), taps = stage.getAuraTaps()) {
    // blue (灵丹聚气官): 第2层灵丹暴击上限 +220% (888% -> 1108%!)
    if (!unlockedSet.has('blue') || taps <= 0) return rawCrit;
    const bonus = Math.round((Math.min(AURA_MAX_TAPS, taps) / AURA_MAX_TAPS) * 220);
    return rawCrit + bonus;
  }

  function rollShellRarity() {
    // green (翡翠欧皇星): 翡翠/七彩稀有金蛋概率翻倍!
    if (unlockedSet.has('green')) {
      const r = Math.random();
      if (r < 0.48) return 'prismatic';
      if (r < 0.94) return 'jade';
      return 'gold';
    }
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
      if (uncollected.length > 0 && (dupStreak >= 1 || Math.random() < 0.82)) {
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
    const count = getRainPouchCapacity(); // 8 or 11 when pink unlocked!

    for (let i = 0; i < count; i++) {
      const row = Math.floor(i / 4);
      const colsInRow = row === 2 ? (count - 8) : 4;
      const col = i % 4;
      const laneFrac = (col + 0.5) / Math.max(1, colsInRow);
      const staggerX = row % 2 === 1 ? (col % 2 === 0 ? 12 : -12) : 0;
      const laneX = minX + laneFrac * spanX + staggerX;
      const initY = startTop + (col % 2) * 16;
      const speed = Math.max(52, (travelDist + 40) / 4.2);
      redPackets.push({
        baseX: Math.max(minX, Math.min(maxX, laneX)),
        x: Math.max(minX, Math.min(maxX, laneX)),
        y: initY,
        vy: speed * (0.92 + (i % 3) * 0.08),
        swayAmp: 11 + (i % 3) * 4,
        phase: i * 1.15,
        delay: row * 0.72 + (col % 2) * 0.14,
        life: 4.9,
        popIn: 0.05,
        isGoldenFishPouch: false,
      });
    }
  }

  function spawnBonusGoldenFishPouches(count = 3) {
    // black (暗金咸鱼尊): 咸鱼送福必爆 3 枚金福袋!
    const safe = bridge.getSafeRect();
    const minX = safe.left + 38;
    const maxX = safe.right - 38;
    const spanX = Math.max(100, maxX - minX);
    const startY = safe.top + 106;
    const maxBottom = Math.max(startY + 190, newEggBtn.y - 88);
    const speed = Math.max(54, (maxBottom - startY) / 3.9);

    for (let i = 0; i < count; i++) {
      if (redPackets.length >= 14) redPackets.shift();
      const bx = minX + ((i + 0.5) / count) * spanX + (Math.random() - 0.5) * 16;
      const clampedX = Math.max(minX, Math.min(maxX, bx));
      redPackets.push({
        baseX: clampedX,
        x: clampedX,
        y: startY + (i % 2) * 18,
        vy: speed * (0.94 + i * 0.06),
        swayAmp: 14,
        phase: t + i * 1.6,
        delay: i * 0.08,
        life: 4.4,
        popIn: 0.12,
        isGoldenFishPouch: true,
      });
    }
  }

  function triggerGrandFinale() {
    grandFinaleUnlocked = true;
    finaleFireworkWave = 4;
    fireworkWaveTimer = 0.30;
    coins += 3888;
    progress.score = coins;

    audio.play('win', 0.90);
    audio.play('firework', 0.90);
    audio.play('giggle', 0.84, 1.08);

    stage.spawnCoins3D({ x: 0, y: 0.4, z: 0.8 }, 38, 6.2);
    stage.spawnFirework3D({ x: -1.3, y: 1.5, z: -0.6 }, 38, [0xffd43b, 0xf472b6, 0x38bdf8, 0x10b981, 0xfff3bf]);
    stage.spawnFirework3D({ x: 1.3, y: 1.5, z: -0.6 }, 38, [0xffd43b, 0xff595e, 0xfde047, 0xc084fc, 0xffffff]);

    juice.hitStop(0.06);
    juice.flash('#FEF08A', 0.35, 0.14);
    juice.punch(18, 0, -1, 0.036);
    juice.slash(width * 0.5, height * 0.44, 0.35, 165, '#FFFBEB', 10, true);
    juice.burst(width * 0.50, height * 0.42, 40, ['#FFD43B', '#FDE047', '#F472B6', '#38BDF8'], 420, 8.5);
    juice.ring(width * 0.5, height * 0.44, 190, '#FFD43B');
    juice.floatText(width * 0.5, height * 0.28, '👑 六神合体 6/6! +3888福气 · 全场永久×3!', '#FFD43B', 23);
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

    // Spawn 8 (or 11 with pink buff!) drifting clickable Blessing Pouches simultaneously!
    spawnRedPacketRain();

    audio.play('slam', 0.86, 1.04);
    audio.play('firework', 0.86);
    juice.hitStop(0.055);
    juice.flash('#FEF08A', 0.25, 0.10);
    juice.punch(14, 0, 1, 0.030);
    juice.slash(width * 0.5, height * 0.45, 0.42, 148, '#FFFBEB', 9, true);
    juice.burst(width * 0.5, height * 0.45, 34, rarity.fx2D.concat(['#FF595E', '#38BDF8']), 360, 8);
    juice.ring(width * 0.5, height * 0.46, 155, '#FFD43B');
    const rainNote = unlockedSet.has('pink') ? '11连福袋雨' : '漫天福袋雨';
    juice.floatText(width * 0.5, height * 0.30, `💥 灵丹破境! 摇神签+${rainNote}!`, '#FFD43B', 23);
  }

  function lockInRolledFortune() {
    activeFortune = pendingFortune || FORTUNE_SLIPS[0];
    activeCritPct = pendingCritPct;
    pendingFortune = null;
    fortunePop = 1.0;

    const mult = getTotalCoinMult() * getYellowTapMult();
    const critMult = activeCritPct / 100;
    const jackpot = Math.round(168 * mult * critMult);
    coins += jackpot;
    progress.score = coins;

    const pal = stage.getCurrentPalette();
    const wasFull = unlockedSet.size === EGGY_3D_PALETTE.length;
    const isNewUnlock = !unlockedSet.has(pal.id);
    unlockedSet.add(pal.id);
    if (isNewUnlock) {
      hasUnreadAlbumUnlock = true;
      newlyUnlockedIds.add(pal.id);
    }

    if (!wasFull && unlockedSet.size === EGGY_3D_PALETTE.length) {
      triggerGrandFinale();
    } else {
      audio.play('win', 0.86, activeFortune.ssr ? 1.12 : 1.02);
      audio.play('giggle', 0.76, 1.06);
      audio.play('coin', 0.82, 1.18);
      juice.punch(10, 0, 1, 0.022);
      const scrollCenterY = newEggBtn.y - 40;
      juice.burst(width * 0.5, scrollCenterY, 28, ['#FFD43B', '#FFF3BF', '#F472B6', '#38BDF8'], 310, 7);
      juice.floatText(
        width * 0.5,
        newEggBtn.y - 92,
        `🎰 开出【${activeFortune.rank}】+${jackpot}福气!`,
        '#FDE047',
        22
      );
      if (isNewUnlock && ALBUM_BY_ID[pal.id]) {
        const card = ALBUM_BY_ID[pal.id];
        juice.floatText(
          width * 0.5,
          height * 0.25,
          `🔓 图鉴新解锁【${card.title}】· ${card.shortBuff}!`,
          card.accent,
          20
        );
      }
    }
  }

  function popRedPacketAt(index) {
    const rp = redPackets[index];
    if (!rp) return;
    redPackets.splice(index, 1);

    const baseVal = rp.isGoldenFishPouch ? 238 : 188;
    const gain = Math.round(baseVal * getFinaleMult() * getYellowTapMult());
    coins += gain;
    progress.score = coins;

    audio.playCombo('pop', Math.min(9, 8 - Math.min(8, redPackets.length)), 0.82);
    audio.play('coin', 0.82, 1.20);
    juice.slash(rp.x, rp.y, 0.5, 58, '#FFFBEB', 5.5, false);
    juice.punch(4.5, 0, -1, 0.010);
    juice.burst(rp.x, rp.y, 18, ['#FFD43B', '#FF595E', '#FFF3BF'], 260, 6.5);
    juice.ring(rp.x, rp.y, 68, '#FFD43B');
    juice.floatText(rp.x, rp.y - 18, `🧧 +${gain}福气 好运+1!`, '#FFD43B', 22);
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

  function summonCaishenCard(card) {
    showAlbum = false;
    newlyUnlockedIds.clear();
    rollTimer = 0;
    pendingFortune = null;
    activeFortune = null;
    redPackets.length = 0;

    // Summon chosen Caishen Eggy onto the 3D stage wrapped in a celebratory rare shell!
    const rarityId = (grandFinaleUnlocked || unlockedSet.has('green') || Math.random() < 0.55) ? 'prismatic' : 'jade';
    stage.wrapNewEgg(card.paletteIdx, rarityId);
    const rarity = SHELL_RARITIES[rarityId];

    audio.play('win', 0.84, 1.10);
    audio.play('boing', 0.80, 1.16);
    stage.spawnFirework3D({ x: 0, y: 0.45, z: 0.85 }, 30, rarity.fx3D);
    stage.spawnCoins3D({ x: 0, y: 0.35, z: 0.75 }, 16, 4.8);

    juice.flash('#FEF08A', 0.22, 0.09);
    juice.punch(9, 0, 1, 0.020);
    juice.slash(width * 0.5, height * 0.46, 0.38, 124, card.accent, 7.5, true);
    juice.burst(width * 0.5, height * 0.46, 28, [card.accent, '#FFD43B', '#FFFBEB'], 320, 7);
    juice.ring(width * 0.5, height * 0.46, 130, card.accent);
    juice.floatText(
      width * 0.5,
      height * 0.31,
      `✨ 已召唤【${card.title}】${rarity.shortTag}登台!`,
      card.accent,
      21
    );
  }

  function handleStageInteraction(pt, res) {
    const rarity = stage.getCurrentRarity();
    const mult = getTotalCoinMult() * getYellowTapMult();

    if (res.phase === 'shell' || res.phase === 'shell_to_aura') {
      const total = res.totalChunks || 12;
      const broken = total - (res.intactCount ?? 0);
      const crackedNow = res.extraCracked || res.cracked || 1;
      const gain = Math.round(88 * crackedNow * mult);
      coins += gain;
      progress.score = coins;

      const word = LUCKY_WORDS[luckyWordIdx % LUCKY_WORDS.length];
      luckyWordIdx++;

      // Musical rising pentatonic crack pitch + razor golden cross-sparks + directional recoil punch!
      const comboStep = Math.max(0, Math.min(9, broken - 1));
      audio.playCombo('crack', comboStep, 0.84);
      audio.play('coin', 0.68, Math.min(1.68, 0.96 + (broken / total) * 0.38));

      const dirX = (pt.x - width * 0.5) / Math.max(1, width * 0.5);
      const dirY = (pt.y - height * 0.46) / Math.max(1, height * 0.5);
      const slashAng = Math.atan2(dirY, dirX) + 0.38;
      juice.slash(
        pt.x,
        pt.y,
        slashAng,
        crackedNow >= 2 ? 112 : 86,
        crackedNow >= 2 ? '#FFFBEB' : rarity.textColor,
        crackedNow >= 2 ? 8.5 : 6.8,
        true
      );
      juice.punch(8, dirX, dirY || 1, 0.018);
      juice.burst(pt.x, pt.y, crackedNow >= 2 ? 20 : 15, rarity.fx2D, 265, 6.2);
      juice.ring(pt.x, pt.y, crackedNow >= 2 ? 86 : 70, rarity.borderColor);

      if (res.phase === 'shell_to_aura') {
        audio.play('boing', 0.84, 1.12);
        audio.play('combo', 0.80, 1.04);
        juice.hitStop(0.042);
        juice.flash('#FEF08A', 0.25, 0.10);
        juice.punch(12, 0, 1, 0.025);
        juice.ring(width * 0.5, height * 0.46, 138, '#38BDF8');
        const maxCritCap = unlockedSet.has('blue') ? 1108 : 888;
        juice.floatText(width * 0.5, height * 0.31, `🔮 宝壳全碎! 狂点灵丹飙${maxCritCap}%欧气!`, '#7DD3FC', 22);
      } else {
        const prefix = crackedNow >= 2 ? '💥重锤×2 ' : '✨ ';
        emitStaggeredEggCallout(`${prefix}${word}`, rarity.textColor, 22, false);
      }
      return;
    }

    if (res.phase === 'aura_charge') {
      const step = res.auraTaps || 1;
      const crit = getEffectiveCritPct(res.critPct || 168, step);
      const gain = Math.round((48 + step * 16) * mult);
      coins += gain;
      progress.score = coins;

      // Rising musical pentatonic combo chimes!
      audio.playCombo('combo', step - 1, 0.84);
      audio.playCombo('pop', step - 1, 0.68);
      juice.slash(pt.x, pt.y, step * 0.55, 76 + step * 5, step >= 5 ? '#F472B6' : '#7DD3FC', 6.5, true);
      juice.punch(6.5 + step * 0.6, 0, -1, 0.015 + step * 0.002);
      juice.burst(pt.x, pt.y, 16, ['#FFD43B', '#38BDF8', '#F472B6', '#FFFBEB'], 275, 6.5);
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
      startLayer3Ceremony(getEffectiveCritPct(res.critPct || 888, AURA_MAX_TAPS));
      return;
    }

    if (res.freeSquish) {
      const gain = Math.round(18 * getFinaleMult() * getYellowTapMult());
      coins += gain;
      progress.score = coins;
      audio.play('squish', 0.74, 0.92 + Math.random() * 0.28);
      if ((progress.squishes || 0) % 2 === 0) {
        audio.play('giggle', 0.56, 0.98 + Math.random() * 0.18);
      }
      juice.punch(4.5, 0, 1, 0.010);
      juice.ring(pt.x, pt.y, 58, '#FFF3BF');
      const word = LUCKY_WORDS[luckyWordIdx++ % LUCKY_WORDS.length];
      emitStaggeredEggCallout(`Q弹! ${word}`, '#FFF3BF', 21, false);
    }
  }

  function performEggHitWithPassives(ndcX, ndcY, isRub) {
    let res = stage.hitInteract(ndcX, ndcY, isRub);
    // red (爆竹破壳王): 重锤暴击! 每次敲击额外震碎相邻宝壳!
    if (res.hit && res.phase === 'shell' && unlockedSet.has('red') && stage.getIntactCount() > 0) {
      const adjX = Math.max(-0.52, Math.min(0.52, ndcX + (ndcX >= 0 ? -0.14 : 0.14)));
      const adjY = Math.max(-0.42, Math.min(0.42, ndcY + 0.08));
      const extra = stage.hitInteract(adjX, adjY, false);
      if (extra.hit) {
        res = {
          ...extra,
          extraCracked: (res.cracked || 1) + (extra.cracked || 1),
        };
      }
    }
    return res;
  }

  function drawAlbumModal(ctx, w, h, safe) {
    albumCardRects.length = 0;

    // Dark royal backdrop
    ctx.save();
    ctx.fillStyle = 'rgba(10, 3, 8, 0.84)';
    ctx.fillRect(0, 0, w, h);

    const mw = Math.min(w - 18, 364);
    const availH = safe.bottom - safe.top - 12;
    const mh = Math.min(availH, 524);
    const mx = (w - mw) * 0.5;
    const my = safe.top + Math.max(6, (availH - mh) * 0.5 + 4);
    albumPanelRect = { x: mx, y: my, w: mw, h: mh };

    // Palace modal body
    const pg = ctx.createLinearGradient(mx, my, mx, my + mh);
    pg.addColorStop(0, '#580814');
    pg.addColorStop(0.5, '#38050D');
    pg.addColorStop(1, '#1E0308');
    ctx.fillStyle = pg;
    roundRectPath(ctx, mx, my, mw, mh, 24);
    ctx.fill();

    ctx.strokeStyle = '#FFD43B';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 243, 191, 0.25)';
    ctx.lineWidth = 1.2;
    roundRectPath(ctx, mx + 5, my + 5, mw - 10, mh - 10, 20);
    ctx.stroke();

    // Header crown banner
    const headerW = Math.min(mw - 36, 268);
    ctx.fillStyle = '#FFD43B';
    roundRectPath(ctx, w * 0.5 - headerW * 0.5, my - 15, headerW, 34, 17);
    ctx.fill();
    ctx.strokeStyle = '#FFFBEB';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#4A040E';
    ctx.font = '900 15.5px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`🏮 六小只财神图鉴阁 (${unlockedSet.size}/6)`, w * 0.5, my + 2, headerW - 18);

    // Synergy status bar right under header
    const synY = my + 40;
    const synText = grandFinaleUnlocked
      ? '👑 六神合体已激活 · 全场福气永久×3 + 6大被动全开!'
      : `✨ 每解锁1只永久激活专属神力 · 集齐6/6全场福气×3!`;
    drawBadge(ctx, w * 0.5, synY, synText, {
      bg: grandFinaleUnlocked ? 'rgba(180, 83, 9, 0.92)' : 'rgba(24, 4, 10, 0.78)',
      color: '#FEF08A',
      border: grandFinaleUnlocked ? '#FFFBEB' : 'rgba(255, 212, 59, 0.55)',
      fontSize: 11.8,
      padX: 11,
      h: 25,
      maxWidth: mw - 20,
    });

    // 3 cols × 2 rows Caishen SSR Portrait Cards
    const padX = 11;
    const gapX = 8;
    const gapY = 9;
    const gridTop = my + 62;
    const gridBottom = my + mh - 62;
    const gridH = Math.max(240, gridBottom - gridTop);
    const cardW = (mw - padX * 2 - gapX * 2) / 3;
    const cardH = (gridH - gapY) / 2;

    for (let i = 0; i < CAISHEN_ALBUM_CARDS.length; i++) {
      const card = CAISHEN_ALBUM_CARDS[i];
      const col = i % 3;
      const row = Math.floor(i / 3);
      const cx = mx + padX + col * (cardW + gapX);
      const cy = gridTop + row * (cardH + gapY);
      const rect = { x: cx, y: cy, w: cardW, h: cardH };
      albumCardRects.push({ rect, card });

      const unlocked = unlockedSet.has(card.id);
      const isNew = newlyUnlockedIds.has(card.id);
      const isCurrentStage = stage.getCurrentPalette().id === card.id;

      ctx.save();
      const cg = ctx.createLinearGradient(cx, cy, cx, cy + cardH);
      if (unlocked) {
        cg.addColorStop(0, card.cardBgTop);
        cg.addColorStop(1, card.cardBgBot);
      } else {
        cg.addColorStop(0, 'rgba(30, 20, 28, 0.88)');
        cg.addColorStop(1, 'rgba(15, 10, 16, 0.94)');
      }
      ctx.fillStyle = cg;
      roundRectPath(ctx, cx, cy, cardW, cardH, 14);
      ctx.fill();

      ctx.strokeStyle = unlocked
        ? (isCurrentStage ? '#FFFFFF' : card.accent)
        : 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = unlocked ? (isCurrentStage ? 2.6 : 2.0) : 1.4;
      ctx.stroke();

      const midX = cx + cardW * 0.5;

      // Top status chip
      const statusText = isNew
        ? '✨ 新解锁!'
        : (unlocked ? (isCurrentStage ? '🌟 台上赐福' : '✅ 加持生效') : '🔒 待敲出');
      ctx.fillStyle = isNew
        ? '#DC2626'
        : (unlocked ? 'rgba(0, 0, 0, 0.42)' : 'rgba(51, 65, 85, 0.55)');
      roundRectPath(ctx, cx + 7, cy + 6, cardW - 14, 18, 9);
      ctx.fill();
      ctx.fillStyle = unlocked ? '#FEF08A' : '#94A3B8';
      ctx.font = '800 10px "PingFang SC", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(statusText, midX, cy + 15, cardW - 18);

      // Official Eggy Portrait + glowing aura pedestal
      const portY = cy + cardH * 0.39;
      const portR = Math.min(28, cardH * 0.17);
      ctx.fillStyle = unlocked ? 'rgba(255, 251, 235, 0.18)' : 'rgba(148, 163, 184, 0.08)';
      ctx.beginPath();
      ctx.arc(midX, portY, portR, 0, Math.PI * 2);
      ctx.fill();

      const spriteImg = assets.get('eggies', card.spriteSlug);
      const sprSize = Math.min(cardW - 22, cardH * 0.35);
      drawSprite(ctx, spriteImg, midX, portY + 1, sprSize, sprSize, {
        alpha: unlocked ? 1.0 : 0.32,
        rot: unlocked ? Math.sin(t * 3 + i) * 0.05 : 0,
      });

      if (!unlocked) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.68)';
        ctx.beginPath();
        ctx.arc(midX, portY + 2, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#E2E8F0';
        ctx.font = '900 12px "PingFang SC", system-ui, sans-serif';
        ctx.fillText('?', midX, portY + 2.5);
      }

      // Caishen Title
      const titleY = cy + cardH * 0.63;
      ctx.fillStyle = unlocked ? '#FFFBEB' : '#CBD5E1';
      ctx.font = '900 12.5px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      ctx.fillText(card.title, midX, titleY, cardW - 10);

      // 2-line Active Passive Buff
      ctx.fillStyle = unlocked ? card.accent : '#94A3B8';
      ctx.font = '800 10.5px "PingFang SC", system-ui, sans-serif';
      ctx.fillText(card.buffLines[0], midX, cy + cardH * 0.75, cardW - 8);
      ctx.fillText(card.buffLines[1], midX, cy + cardH * 0.84, cardW - 8);

      // Interactive tap-to-summon cue on unlocked cards
      if (unlocked) {
        ctx.fillStyle = 'rgba(255, 251, 235, 0.88)';
        ctx.font = '800 9.5px "PingFang SC", system-ui, sans-serif';
        ctx.fillText('👆 点击召唤登台', midX, cy + cardH - 9, cardW - 10);
      } else {
        ctx.fillStyle = 'rgba(148, 163, 184, 0.72)';
        ctx.font = '700 9.5px "PingFang SC", system-ui, sans-serif';
        ctx.fillText('敲金蛋解锁神力', midX, cy + cardH - 9, cardW - 10);
      }

      ctx.restore();
    }

    // Bottom close button
    const closeW = Math.min(mw - 40, 246);
    albumCloseBtnRect = {
      x: w * 0.5 - closeW * 0.5,
      y: my + mh - 51,
      w: closeW,
      h: 41,
    };
    drawPillButton(ctx, albumCloseBtnRect, '继续敲金蛋集图鉴', {
      bg: '#FFD43B',
      bgBottom: '#F59E0B',
      text: '#4A040E',
      border: '#FFFBEB',
      fontSize: 16,
      icon: '🔨',
      radius: 21,
    });

    ctx.restore();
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
      newlyUnlockedIds.clear();
      hasUnreadAlbumUnlock = false;
      showAlbum = false;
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
      const simDt = juice.consumeDt(dt);
      t += simDt;
      stage.update(simDt, false);
      juice.update(dt);

      if (fortunePop > 0) fortunePop = Math.max(0, fortunePop - simDt * 3.4);
      if (fishSwing > 0) fishSwing = Math.max(0, fishSwing - simDt * 3.2);

      // Update 0.65s Slot-Rolling Fortune Reel!
      if (rollTimer > 0) {
        rollTimer -= simDt;
        rollTickTimer -= simDt;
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

      // Update drifting clickable Blessing Pouches
      const maxPacketY = newEggBtn.y - 82;
      for (let i = redPackets.length - 1; i >= 0; i--) {
        const rp = redPackets[i];
        if (rp.delay > 0) {
          rp.delay -= simDt;
          continue;
        }
        rp.life -= simDt;
        rp.popIn = Math.min(1, rp.popIn + simDt * 4.5);
        rp.y += rp.vy * simDt;
        rp.x = rp.baseX + Math.sin(t * 2.8 + rp.phase) * rp.swayAmp;
        if (rp.life <= 0 || rp.y > maxPacketY) {
          redPackets.splice(i, 1);
        }
      }

      // Celebratory 6/6 Grand Finale background firework waves
      if (finaleFireworkWave > 0) {
        fireworkWaveTimer -= simDt;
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

        // Top-center Interactive 图鉴 X/6 ▾ button!
        if (albumBtnRect && hitRect(pt, albumBtnRect)) {
          showAlbum = !showAlbum;
          if (showAlbum) {
            hasUnreadAlbumUnlock = false;
          } else {
            newlyUnlockedIds.clear();
          }
          audio.play('click', 0.74, showAlbum ? 1.15 : 0.94);
          return;
        }

        // Handle interactions inside 《六小只财神图鉴阁》 Drawer Modal when open!
        if (showAlbum) {
          for (let i = 0; i < albumCardRects.length; i++) {
            const entry = albumCardRects[i];
            if (hitRect(pt, entry.rect)) {
              if (unlockedSet.has(entry.card.id)) {
                summonCaishenCard(entry.card);
              } else {
                audio.play('click', 0.62, 0.90);
                juice.floatText(
                  entry.rect.x + entry.rect.w * 0.5,
                  entry.rect.y + 24,
                  `🔒 敲开金蛋即可解锁【${entry.card.title}】!`,
                  '#FDE047',
                  18
                );
              }
              return;
            }
          }
          if ((albumCloseBtnRect && hitRect(pt, albumCloseBtnRect)) || (albumPanelRect && !hitRect(pt, albumPanelRect))) {
            showAlbum = false;
            newlyUnlockedIds.clear();
            audio.play('click', 0.68, 0.95);
          }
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

          juice.punch(7, 0, 1, 0.016);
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
          const hasBlackBuff = unlockedSet.has('black');
          const fishMult = hasBlackBuff ? 2 : 1;
          const gain = Math.round(128 * fishMult * getTotalCoinMult() * getYellowTapMult());
          coins += gain;
          progress.score = coins;

          let fishRes = stage.slapWithFish();
          // black (暗金咸鱼尊): 咸鱼送福威力翻倍 (double physical crack/aura power) + 必爆3枚金福袋!
          if (hasBlackBuff && fishRes.advancedTo !== 'aura_burst' && fishRes.advancedTo !== 'aura') {
            const secondSlap = stage.slapWithFish();
            if (secondSlap.advancedTo) fishRes = secondSlap;
          }
          if (hasBlackBuff) {
            spawnBonusGoldenFishPouches(3);
          }

          audio.play('fish_slap', 0.88, hasBlackBuff ? 1.08 : 1.0);
          audio.play('coin', 0.80, 1.16);
          juice.slash(width * 0.5, height * 0.45, -0.45, hasBlackBuff ? 142 : 108, '#FFFBEB', hasBlackBuff ? 9 : 7, true);
          juice.punch(hasBlackBuff ? 13 : 10, -1, 0.4, hasBlackBuff ? 0.025 : 0.018);
          juice.burst(width * 0.5, height * 0.46, hasBlackBuff ? 28 : 22, ['#FFD43B', '#4CC9F0', '#FFF3BF'], 320, 7);
          juice.ring(width * 0.5, height * 0.46, hasBlackBuff ? 140 : 120, '#FFD43B');

          if (fishRes.advancedTo === 'aura_burst') {
            startLayer3Ceremony(getEffectiveCritPct(fishRes.critPct || 888, AURA_MAX_TAPS));
          } else if (fishRes.advancedTo === 'aura') {
            juice.flash('#FEF08A', 0.25, 0.10);
            juice.floatText(
              width * 0.5,
              height * 0.32,
              hasBlackBuff ? '🐟 暗金咸鱼破壳+爆3金福袋!' : '🐟 咸鱼破壳! 进入灵丹聚气!',
              '#7DD3FC',
              22
            );
          } else if (fishRes.advancedTo === 'aura_charge') {
            const effCrit = getEffectiveCritPct(fishRes.critPct || 168, stage.getAuraTaps());
            juice.floatText(
              width * 0.5,
              height * 0.32,
              hasBlackBuff ? `🐟 双倍咸鱼+3金福袋! 欧气${effCrit}%!` : `🐟 咸鱼助威! 欧气飙至 ${effCrit}%!`,
              '#FDE047',
              21
            );
          } else {
            juice.floatText(
              width * 0.5,
              height * 0.32,
              hasBlackBuff ? `🐟 暗金咸鱼×2+爆3金福袋! +${gain}福气` : `🐟 咸鱼送福! +${gain}福气`,
              '#FFD43B',
              22
            );
          }
          return;
        }

        pointerDown = true;
        lastRubTime = t;
        progress.squishes = (progress.squishes || 0) + 1;
        let usedNdcX = pt.ndcX;
        let usedNdcY = pt.ndcY;
        let res = performEggHitWithPassives(usedNdcX, usedNdcY, false);
        if (!res.hit) {
          const safe = bridge.getSafeRect();
          if (
            pt.y > safe.top + 82 &&
            pt.y < newEggBtn.y - 16 &&
            Math.hypot(pt.x - width * 0.5, pt.y - height * 0.46) < 145
          ) {
            usedNdcX = Math.max(-0.48, Math.min(0.48, ((pt.x - width * 0.5) / Math.max(1, width * 0.5)) * 0.55));
            usedNdcY = Math.max(-0.42, Math.min(0.42, -((pt.y - height * 0.46) / Math.max(1, height * 0.5)) * 0.55));
            res = performEggHitWithPassives(usedNdcX, usedNdcY, false);
          }
        }
        if (res.hit) handleStageInteraction(pt, res);
      } else if (type === 'pointermove') {
        if (!pointerDown || showAlbum) return;
        // Swipe-pop falling blessing pouches effortlessly too!
        for (let i = redPackets.length - 1; i >= 0; i--) {
          const rp = redPackets[i];
          if (rp.delay > 0) continue;
          if (Math.abs(pt.x - rp.x) <= 28 && Math.abs(pt.y - rp.y) <= 32) {
            popRedPacketAt(i);
            return;
          }
        }
        // Rubbing across the 3D Eggy
        const rubInterval = stage.getLayerPhase() === 'opened' ? 0.14 : 0.24;
        if (t - lastRubTime >= rubInterval) {
          lastRubTime = t;
          const res = performEggHitWithPassives(pt.ndcX, pt.ndcY, true);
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
      const critPct = getEffectiveCritPct();
      const pal = stage.getCurrentPalette();
      const rarity = stage.getCurrentRarity();

      ctx.save();
      if (!showAlbum) {
        juice.applyShake(ctx, w, h);
      }

      // 1. ULTRA-SLIM TOP HUD (Row 1 at safe.top + 18, Row 2 at safe.top + 52)
      drawBadge(ctx, safe.left + 76, safe.top + 18, `✨ 福气 ${coins.toLocaleString()}`, {
        bg: 'rgba(58, 5, 11, 0.84)',
        color: '#FFD43B',
        border: '#FFD43B',
        fontSize: 14.5,
        padX: 11,
        h: 30,
      });

      const colLabel = grandFinaleUnlocked
        ? `👑 图鉴 6/6×3 ${showAlbum ? '▴' : '▾'}`
        : `🧧 图鉴 ${unlockedSet.size}/${EGGY_3D_PALETTE.length} ${showAlbum ? '▴' : '▾'}`;
      const rawAlbumRect = drawBadge(ctx, w * 0.5 + 26, safe.top + 18, colLabel, {
        bg: showAlbum
          ? 'rgba(217, 119, 6, 0.96)'
          : (grandFinaleUnlocked ? 'rgba(180, 83, 9, 0.92)' : 'rgba(127, 18, 28, 0.88)'),
        color: '#FFFBEB',
        border: hasUnreadAlbumUnlock || showAlbum ? '#FEF08A' : '#FFD43B',
        fontSize: 13.5,
        padX: 11,
        h: 30,
      });
      // Slightly padded touch target so tapping 图鉴 is effortless on mobile
      albumBtnRect = {
        x: rawAlbumRect.x - 6,
        y: rawAlbumRect.y - 5,
        w: rawAlbumRect.w + 12,
        h: rawAlbumRect.h + 10,
      };

      // Glowing Red/Gold NEW unlock dot pulse on 图鉴 button!
      if (hasUnreadAlbumUnlock && !showAlbum) {
        const dotX = rawAlbumRect.x + rawAlbumRect.w - 4;
        const dotY = rawAlbumRect.y + 3;
        const pulseR = 9 + Math.sin(t * 9) * 3.5;

        ctx.save();
        ctx.fillStyle = 'rgba(253, 224, 71, 0.45)';
        ctx.beginPath();
        ctx.arc(dotX, dotY, pulseR, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#EF233C';
        roundRectPath(ctx, dotX - 13, dotY - 7, 26, 14, 7);
        ctx.fill();
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.fillStyle = '#FFFBEB';
        ctx.font = '900 8.5px "PingFang SC", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('新!', dotX, dotY + 0.5);
        ctx.restore();
      }

      soundRect = drawSoundButton(ctx, safe.right - 22, safe.top + 18, audio.muted);

      // Row 2: Slim stage progress bar at safe.top + 52
      const barW = Math.min(safe.width - 12, 352);
      const barH = 24;
      const barX = (w - barW) * 0.5;
      const barY = safe.top + 40;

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
        const redHint = unlockedSet.has('red') ? ' · 重锤双破!' : '';
        stageText = `${rarity.shortTag} · 第1层敲宝壳 (${broken}/${total})${redHint}`;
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
        fillRatio = Math.min(1, redPackets.length / getRainPouchCapacity());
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
          ? '👑 六神合体 · 全场永久×3福气 + 点图鉴随时召唤!'
          : `✨ ${pal.name}送福中 · 已激活 ${unlockedSet.size}/6 项图鉴神力!`;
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
      ctx.font = '800 12.2px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(stageText, w * 0.5, barY + barH * 0.5 + 0.5, barW - 18);

      // 2. FALLING CLICKABLE BLESSING POUCHES
      for (let i = 0; i < redPackets.length; i++) {
        if (redPackets[i].delay > 0) continue;
        drawFloatingRedPacket(ctx, redPackets[i], t);
      }

      // 2b. FRAME-1 VISUAL TAP CUE ON 3D GOLDEN EGG
      if (!showAlbum && crackedEggs === 0 && coins === 0) {
        const eggCx = w * 0.5;
        const eggCy = h * 0.46;
        ctx.save();

        for (let k = 0; k < 2; k++) {
          const prog = (t * 1.35 + k * 0.5) % 1;
          const ripR = 18 + prog * 56;
          ctx.strokeStyle = `rgba(255, 212, 59, ${(1 - prog) * 0.88})`;
          ctx.lineWidth = 3.2 - prog * 1.8;
          ctx.beginPath();
          ctx.arc(eggCx, eggCy + 4, ripR, 0, Math.PI * 2);
          ctx.stroke();
        }

        const bullR = 20 + Math.sin(t * 9) * 3.5;
        ctx.fillStyle = 'rgba(255, 243, 191, 0.24)';
        ctx.beginPath();
        ctx.arc(eggCx, eggCy + 4, bullR, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFFBEB';
        ctx.lineWidth = 2.4;
        ctx.stroke();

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

      // 3. BOTTOM-DOCKED GOLDEN-CRIMSON FORTUNE SCROLL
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

      drawPillButton(ctx, fishBtn, unlockedSet.has('black') ? '暗金咸鱼×2' : '咸鱼送福', {
        bg: '#EF233C',
        bgBottom: '#9B0A1A',
        text: '#FFF3BF',
        border: '#FFD43B',
        fontSize: 16,
        icon: '🐟',
        radius: 25,
      });

      ctx.restore();

      // 6. Interactive 《六小只财神图鉴阁》 Drawer Modal (rendered cleanly above stage & buttons!)
      if (showAlbum) {
        drawAlbumModal(ctx, w, h, safe);
      }

      juice.draw(ctx);
    },
    cancel() {
      pointerDown = false;
    },
  };
}
