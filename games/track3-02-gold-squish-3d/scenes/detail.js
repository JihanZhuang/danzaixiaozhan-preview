import { createAssetBank } from '../../../shared/assets.js';
import { createAudio } from '../../../shared/audio.js';
import {
  createEndlessGoal,
  createJuice,
  drawBadge,
  drawCashOutChip,
  drawPillButton,
  drawResultCard,
  drawSoundButton,
  drawSprite,
  drawZeigarnikBar,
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

const PINATA_DURATION = 4.5;
const MATRYOSHKA_ENDLESS_TITLES = [
  '💚 翡翠龙纹尊',
  '🌌 紫金星河王',
  '🌈 九彩鸿蒙皇',
  '👑 太极开宝仙',
  '🐉 万界财神帝',
];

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
    cardBgTop: '#92400E',
    cardBgBot: '#451A03',
    buffLines: ['敲击基础福气', '永久 +30%!'],
    shortBuff: '敲击福气+30%',
  },
  {
    id: 'pink',
    spriteSlug: 'pink_pose',
    title: '桃花福袋仙',
    accent: '#FF85B3',
    cardBgTop: '#9D174D',
    cardBgBot: '#4C0519',
    buffLines: ['破丹福袋雨', '数量+3 (共11个)'],
    shortBuff: '福袋雨+3个',
  },
  {
    id: 'blue',
    spriteSlug: 'blue_pose',
    title: '灵丹聚气官',
    accent: '#38BDF8',
    cardBgTop: '#0369A1',
    cardBgBot: '#0C2D48',
    buffLines: ['第2层灵丹暴击', '上限 +220%!'],
    shortBuff: '灵丹暴击+220%',
  },
  {
    id: 'green',
    spriteSlug: 'green_happy',
    title: '翡翠欧皇星',
    accent: '#34D399',
    cardBgTop: '#065F46',
    cardBgBot: '#042F24',
    buffLines: ['翡翠/七彩稀有', '金蛋概率翻倍!'],
    shortBuff: '稀有金蛋率翻倍',
  },
  {
    id: 'red',
    spriteSlug: 'red_cheer',
    title: '爆竹破壳王',
    accent: '#FF595E',
    cardBgTop: '#B91C1C',
    cardBgBot: '#4F0A17',
    buffLines: ['重锤暴击! 每次', '额外震碎相邻壳'],
    shortBuff: '重锤双倍破壳',
  },
  {
    id: 'black',
    spriteSlug: 'black_pose',
    title: '暗金咸鱼尊',
    accent: '#FDE047',
    cardBgTop: '#334155',
    cardBgBot: '#0F172A',
    buffLines: ['咸鱼威力翻倍', '+必爆3枚金福袋'],
    shortBuff: '咸鱼翻倍+3金福袋',
  },
].map((card) => ({
  ...card,
  paletteIdx: Math.max(0, EGGY_3D_PALETTE.findIndex((p) => p.id === card.id)),
}));

const ALBUM_BY_ID = Object.fromEntries(CAISHEN_ALBUM_CARDS.map((c) => [c.id, c]));

function drawFloatingRedPacket(ctx, rp, t) {
  ctx.save();
  ctx.translate(rp.x, rp.y);
  ctx.rotate(Math.sin(t * 3.6 + rp.phase) * 0.14);
  const pulse = 1 + Math.sin(t * 7 + rp.phase) * 0.045;
  ctx.scale(pulse * rp.popIn, pulse * rp.popIn);

  const isGold = !!rp.isGoldenFishPouch;

  // Soft golden aura (opaque hex + globalAlpha -> never pollutes Native 2D fillStyle alpha!)
  ctx.save();
  ctx.globalAlpha = isGold ? 0.42 : 0.28;
  ctx.fillStyle = isGold ? '#FDE047' : '#FFD43B';
  ctx.beginPath();
  ctx.arc(0, 0, isGold ? 32 : 29, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Layered opaque 3D envelope body (zero cross-frame CanvasGradient -> 100% immune to C2D-06!)
  ctx.fillStyle = isGold ? '#B45309' : '#8C0B17';
  roundRectPath(ctx, -19, -24, 38, 48, 8);
  ctx.fill();

  ctx.fillStyle = isGold ? '#FACC15' : '#DC2626';
  roundRectPath(ctx, -19, -24, 38, 42, 8);
  ctx.fill();

  ctx.fillStyle = isGold ? '#FEF08A' : '#FF595E';
  roundRectPath(ctx, -17, -22, 34, 15, 6);
  ctx.fill();

  ctx.strokeStyle = isGold ? '#FFFBEB' : '#FFD43B';
  ctx.lineWidth = 2.4;
  roundRectPath(ctx, -19, -24, 38, 48, 8);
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
  const endlessGoal = createEndlessGoal(progress, 't3_02_matryoshka_egg', 900, MATRYOSHKA_ENDLESS_TITLES, '福气');

  let width = 390;
  let height = 720;
  let t = 0;

  let phase = 'play'; // 'play' | 'over'
  let coins = 0;
  let eggNumber = 1;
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

  // 0.65s Slot-Rolling Fortune Reel + 4.5s Golden Lucky-Bag Rain Pinata -> Auto-Hatch Next Divine Egg!
  let rollTimer = 0;
  let rollTickTimer = 0;
  let rollSlotIdx = 0;
  let pinataTimer = 0;
  let pendingFortune = null;
  let pendingCritPct = 100;
  let activeFortune = null;
  let bestFortune = null;
  let bestCritPct = 100;
  let activeCritPct = 100;
  let fortunePop = 0;

  // Drifting Blessing Pouches (8 base -> 11 with pink 桃花福袋仙, +3 gold pouches with black 暗金咸鱼尊!)
  const redPackets = [];

  let pointerDown = false;
  let lastRubTime = 0;
  let fishSwing = 0;

  let soundRect = null;
  let cashOutRect = null;
  let hudRow1Y = 29;
  let hudRow2Y = 58;
  let resultBtns = { btnRect: null, extraRect: null };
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
    hudRow1Y = safe.top + 17;
    hudRow2Y = safe.top + 46;
    const gap = 10;
    const btnY = safe.bottom - 56;
    const symW = bridge.getSymSafeWidth ? bridge.getSymSafeWidth(btnY + 26, 48) : (safe.width - 64);
    const totalW = Math.min(288, Math.max(230, symW));
    const leftW = Math.round(totalW * 0.56);
    const rightW = totalW - leftW - gap;
    const startX = (w - totalW) / 2;
    newEggBtn = { x: startX, y: btnY, w: leftW, h: 52 };
    fishBtn = { x: startX + leftW + gap, y: btnY, w: rightW, h: 52 };
  }

  // --- MATRYOSHKA STACKING CRIT MULTIPLIER & RARITY LADDER ---
  function getMatryoshkaCritMult(num = eggNumber) {
    if (num <= 1) return 1.0;
    if (num === 2) return 1.5;
    if (num === 3) return 2.2;
    if (num === 4) return 3.5;
    return +(3.5 + (num - 4) * 1.3).toFixed(1);
  }

  function getMatryoshkaEggSpec(num = eggNumber) {
    const stackMult = getMatryoshkaCritMult(num);
    if (num <= 1) {
      return { rarityId: 'gold', title: '第1颗·赤金招财金蛋', shortTitle: '赤金招财蛋', stackMult };
    }
    if (num === 2) {
      const rid = unlockedSet.has('green') && Math.random() < 0.45 ? 'prismatic' : 'jade';
      return { rarityId: rid, title: '第2颗·翡翠龙纹神蛋', shortTitle: '翡翠龙纹蛋', stackMult };
    }
    if (num === 3) {
      const rid = unlockedSet.has('green') && Math.random() < 0.45 ? 'prismatic' : 'amethyst';
      return { rarityId: rid, title: '第3颗·紫金星河神蛋', shortTitle: '紫金星河蛋', stackMult };
    }
    if (num === 4) {
      return { rarityId: 'prismatic', title: '第4颗·九彩鸿蒙皇蛋', shortTitle: '九彩鸿蒙皇蛋', stackMult };
    }
    const highCycle = unlockedSet.has('green')
      ? ['celestial', 'prismatic', 'celestial', 'amethyst']
      : ['celestial', 'prismatic', 'amethyst', 'jade'];
    const rid = highCycle[(num - 5) % highCycle.length];
    const rSpec = SHELL_RARITIES[rid] || SHELL_RARITIES.prismatic;
    return {
      rarityId: rid,
      title: `第${num}颗·${rSpec.name}`,
      shortTitle: rSpec.name,
      stackMult,
    };
  }

  function addCoins(amount) {
    coins += amount;
    progress.score = coins;
    const gRes = endlessGoal.updateScore(coins);
    if (gRes.justBrokeBest) {
      juice.floatText(width * 0.5, height * 0.22, '🏆 打破历史最高福气纪录!', '#FEF08A', 20);
    }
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
    return rarity.mult * getFinaleMult() * getMatryoshkaCritMult();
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
      if (uncollected.length > 0 && (dupStreak >= 1 || Math.random() < 0.85)) {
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
    const startTop = safe.top + 102;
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
      const speed = Math.max(54, (travelDist + 40) / 4.0);
      const isGoldPinata = eggNumber >= 2 ? (i % 2 === 0) : (i % 3 === 0);
      redPackets.push({
        baseX: Math.max(minX, Math.min(maxX, laneX)),
        x: Math.max(minX, Math.min(maxX, laneX)),
        y: initY,
        vy: speed * (0.92 + (i % 3) * 0.08),
        swayAmp: 11 + (i % 3) * 4,
        phase: i * 1.15,
        delay: row * 0.62 + (col % 2) * 0.12,
        life: 4.5,
        popIn: 0.05,
        isGoldenFishPouch: isGoldPinata,
      });
    }
  }

  function spawnBonusGoldenFishPouches(count = 3) {
    // black (暗金咸鱼尊): 咸鱼送福必爆 3 枚金福袋!
    const safe = bridge.getSafeRect();
    const minX = safe.left + 38;
    const maxX = safe.right - 38;
    const spanX = Math.max(100, maxX - minX);
    const startY = safe.top + 108;
    const maxBottom = Math.max(startY + 190, newEggBtn.y - 88);
    const speed = Math.max(54, (maxBottom - startY) / 3.8);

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
        life: 4.2,
        popIn: 0.12,
        isGoldenFishPouch: true,
      });
    }
  }

  function triggerGrandFinale() {
    grandFinaleUnlocked = true;
    finaleFireworkWave = 4;
    fireworkWaveTimer = 0.30;
    addCoins(3888);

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

  function hatchNextMatryoshkaEgg() {
    // Auto-sweep any remaining Golden Pinata pouches into your treasury before hatching Egg N+1!
    if (redPackets.length > 0) {
      let sweepBonus = 0;
      for (let i = 0; i < redPackets.length; i++) {
        const rp = redPackets[i];
        sweepBonus += Math.round((rp.isGoldenFishPouch ? 138 : 98) * getFinaleMult() * getYellowTapMult() * getMatryoshkaCritMult());
        if (rp.delay <= 0) {
          juice.burst(rp.x, rp.y, 8, ['#FFD43B', '#FFF3BF'], 210, 5);
        }
      }
      redPackets.length = 0;
      if (sweepBonus > 0) {
        addCoins(sweepBonus);
      }
    }

    pinataTimer = 0;
    rollTimer = 0;
    pendingFortune = null;
    activeFortune = null;

    eggNumber++;
    wrapCount++;
    const spec = getMatryoshkaEggSpec(eggNumber);
    const nextIdx = pickNextEggyIndex();
    stage.wrapNewEgg(nextIdx, spec.rarityId, { skyDrop: true, eggNumber });
    const rarity = SHELL_RARITIES[spec.rarityId] || SHELL_RARITIES.jade;

    audio.play('win', 0.86, 1.06 + Math.min(0.24, eggNumber * 0.03));
    audio.play('boing', 0.84, 1.12);
    audio.play('firework', 0.82, 1.04);

    juice.flash('#FEF08A', 0.24, 0.10);
    juice.punch(12, 0, 1, 0.025);
    juice.slash(width * 0.5, height * 0.44, 0.36, 136, rarity.borderColor, 8, true);
    juice.burst(width * 0.5, height * 0.44, 30, rarity.fx2D, 340, 7.5);
    juice.ring(width * 0.5, height * 0.46, 148, rarity.borderColor);
    juice.floatText(
      width * 0.5,
      height * 0.30,
      `🥚 套娃降临【${spec.title}】· 永久暴击×${spec.stackMult}!`,
      rarity.textColor,
      20.5
    );
  }

  function startLayer3Ceremony(critPct = 888) {
    crackedEggs++;
    const rarity = stage.getCurrentRarity();
    const isSSR =
      rarity.id === 'prismatic' ||
      rarity.id === 'celestial' ||
      rarity.id === 'amethyst' ||
      (critPct >= 888 && (crackedEggs % 2 === 0 || rarity.id === 'jade'));
    pendingFortune = isSSR
      ? SSR_FORTUNE_SLIP
      : FORTUNE_SLIPS[(crackedEggs - 1) % FORTUNE_SLIPS.length];
    pendingCritPct = critPct;
    activeFortune = null;

    // 0.65s Rapid Slot-Rolling Fortune Reel + 4.5s Golden Lucky-Bag Rain Pinata!
    rollTimer = 0.65;
    rollTickTimer = 0.055;
    rollSlotIdx = 0;
    pinataTimer = PINATA_DURATION;

    spawnRedPacketRain();

    audio.play('slam', 0.86, 1.04);
    audio.play('firework', 0.86);
    juice.hitStop(0.055);
    juice.flash('#FEF08A', 0.25, 0.10);
    juice.punch(14, 0, 1, 0.030);
    juice.slash(width * 0.5, height * 0.45, 0.42, 148, '#FFFBEB', 9, true);
    juice.burst(width * 0.5, height * 0.45, 34, rarity.fx2D.concat(['#FF595E', '#38BDF8']), 360, 8);
    juice.ring(width * 0.5, height * 0.46, 155, '#FFD43B');
    const rainNote = unlockedSet.has('pink') ? '11连金福袋雨' : '4.5s金福袋雨';
    juice.floatText(width * 0.5, height * 0.30, `💥 灵丹破境! 摇神签+${rainNote}!`, '#FFD43B', 22.5);
  }

  function lockInRolledFortune() {
    activeFortune = pendingFortune || FORTUNE_SLIPS[0];
    activeCritPct = pendingCritPct;
    pendingFortune = null;
    fortunePop = 1.0;

    if (!bestFortune || activeFortune.ssr || activeCritPct >= bestCritPct) {
      bestFortune = activeFortune;
      bestCritPct = Math.max(bestCritPct, activeCritPct);
    }

    const mult = getTotalCoinMult() * getYellowTapMult();
    const critMult = activeCritPct / 100;
    const jackpot = Math.round(168 * mult * critMult);
    addCoins(jackpot);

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
        `🎰 开出【${activeFortune.rank}】+${jackpot.toLocaleString()}福气!`,
        '#FDE047',
        21.5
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
    const gain = Math.round(baseVal * getFinaleMult() * getYellowTapMult() * getMatryoshkaCritMult());
    addCoins(gain);

    audio.playCombo('pop', Math.min(9, 8 - Math.min(8, redPackets.length)), 0.82);
    audio.play('coin', 0.82, 1.20);
    juice.slash(rp.x, rp.y, 0.5, 58, '#FFFBEB', 5.5, false);
    juice.punch(4.5, 0, -1, 0.010);
    juice.burst(rp.x, rp.y, 18, ['#FFD43B', '#FF595E', '#FFF3BF'], 260, 6.5);
    juice.ring(rp.x, rp.y, 68, '#FFD43B');
    juice.floatText(rp.x, rp.y - 18, `🧧 +${gain.toLocaleString()}福气!`, '#FFD43B', 22);
  }

  function emitStaggeredEggCallout(text, color, fontSize = 22, force = false) {
    if (!force && t - lastLuckyFloatTime < 0.13) return;
    lastLuckyFloatTime = t;
    const off = CALLOUT_RADIAL_OFFSETS[calloutOffsetIdx % CALLOUT_RADIAL_OFFSETS.length];
    calloutOffsetIdx++;
    const safe = bridge.getSafeRect();
    const cx = Math.max(72, Math.min(width - 72, width * 0.5 + off.dx));
    const cy = Math.max(safe.top + 96, height * 0.46 + off.dy);
    juice.floatText(cx, cy, text, color, fontSize);
  }

  function summonCaishenCard(card) {
    showAlbum = false;
    newlyUnlockedIds.clear();
    pinataTimer = 0;
    rollTimer = 0;
    pendingFortune = null;
    activeFortune = null;
    redPackets.length = 0;

    // Summon chosen Caishen Eggy onto the 3D stage wrapped in current Matryoshka rare shell!
    const spec = getMatryoshkaEggSpec(Math.max(2, eggNumber));
    const rarityId = grandFinaleUnlocked ? 'celestial' : spec.rarityId;
    stage.wrapNewEgg(card.paletteIdx, rarityId, { skyDrop: true, eggNumber });
    const rarity = SHELL_RARITIES[rarityId] || SHELL_RARITIES.prismatic;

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
    const stackMult = getMatryoshkaCritMult();

    if (res.phase === 'shell' || res.phase === 'shell_to_aura') {
      const total = res.totalChunks || 12;
      const broken = total - (res.intactCount ?? 0);
      const crackedNow = res.extraCracked || res.cracked || 1;
      const gain = Math.round(88 * crackedNow * mult);
      addCoins(gain);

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
        const prefix = stackMult > 1
          ? `💥×${stackMult} +${gain} `
          : (crackedNow >= 2 ? `💥重锤 +${gain} ` : `✨ +${gain} `);
        emitStaggeredEggCallout(`${prefix}${word}`, rarity.textColor, 21.5, false);
      }
      return;
    }

    if (res.phase === 'aura_charge') {
      const step = res.auraTaps || 1;
      const crit = getEffectiveCritPct(res.critPct || 168, step);
      const gain = Math.round((48 + step * 16) * mult);
      addCoins(gain);

      // Rising musical pentatonic combo chimes!
      audio.playCombo('combo', step - 1, 0.84);
      audio.playCombo('pop', step - 1, 0.68);
      juice.slash(pt.x, pt.y, step * 0.55, 76 + step * 5, step >= 5 ? '#F472B6' : '#7DD3FC', 6.5, true);
      juice.punch(6.5 + step * 0.6, 0, -1, 0.015 + step * 0.002);
      juice.burst(pt.x, pt.y, 16, ['#FFD43B', '#38BDF8', '#F472B6', '#FFFBEB'], 275, 6.5);
      juice.ring(pt.x, pt.y, 78 + step * 5, step >= 5 ? '#F472B6' : '#38BDF8');
      const firePrefix = crit >= 500 ? '🔥' : '🔮';
      emitStaggeredEggCallout(
        `${firePrefix} 欧气 ${crit}% (+${gain})!`,
        crit >= 500 ? '#FDE047' : '#7DD3FC',
        22.5,
        step === 1 || step >= AURA_MAX_TAPS - 1
      );
      return;
    }

    if (res.phase === 'aura_burst') {
      startLayer3Ceremony(getEffectiveCritPct(res.critPct || 888, AURA_MAX_TAPS));
      return;
    }

    if (res.freeSquish) {
      const gain = Math.round(26 * getFinaleMult() * getYellowTapMult() * stackMult);
      addCoins(gain);
      audio.play('squish', 0.74, 0.92 + Math.random() * 0.28);
      if ((progress.squishes || 0) % 2 === 0) {
        audio.play('giggle', 0.56, 0.98 + Math.random() * 0.18);
      }
      juice.punch(4.5, 0, 1, 0.010);
      juice.ring(pt.x, pt.y, 58, '#FFF3BF');
      emitStaggeredEggCallout(`Q弹狂欢 +${gain}!`, '#FFF3BF', 21, false);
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

    // Palace modal body (layered opaque hex fills -> 100% C2D-06 immune!)
    ctx.fillStyle = '#240309';
    roundRectPath(ctx, mx, my, mw, mh, 24);
    ctx.fill();
    ctx.fillStyle = '#4A0611';
    roundRectPath(ctx, mx + 3, my + 3, mw - 6, Math.round(mh * 0.54), 21);
    ctx.fill();

    ctx.strokeStyle = '#FFD43B';
    ctx.lineWidth = 3;
    roundRectPath(ctx, mx, my, mw, mh, 24);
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
      ctx.fillStyle = unlocked ? card.cardBgBot : '#110C14';
      roundRectPath(ctx, cx, cy, cardW, cardH, 14);
      ctx.fill();
      ctx.fillStyle = unlocked ? card.cardBgTop : '#1F1622';
      roundRectPath(ctx, cx + 1.5, cy + 1.5, cardW - 3, Math.round(cardH * 0.58), 12.5);
      ctx.fill();

      ctx.strokeStyle = unlocked
        ? (isCurrentStage ? '#FFFFFF' : card.accent)
        : 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = unlocked ? (isCurrentStage ? 2.6 : 2.0) : 1.4;
      roundRectPath(ctx, cx, cy, cardW, cardH, 14);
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

  function resetRun() {
    phase = 'play';
    coins = 0;
    eggNumber = 1;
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
    pinataTimer = 0;
    pendingFortune = null;
    activeFortune = null;
    bestFortune = null;
    bestCritPct = 100;
    redPackets.length = 0;
    endlessGoal.reset();
    stage.wrapNewEgg(0, 'gold', { skyDrop: false, eggNumber: 1 });
    juice.clear();
  }

  return {
    fastHud: true,
    playable() { return true; },
    layout(w, h) {
      updateLayout(w, h);
    },
    restart() {
      resetRun();
    },
    update(dt) {
      const simDt = juice.consumeDt(dt);
      t += simDt;
      stage.update(simDt, phase === 'over');
      juice.update(dt);

      if (fortunePop > 0) fortunePop = Math.max(0, fortunePop - simDt * 3.4);
      if (fishSwing > 0) fishSwing = Math.max(0, fishSwing - simDt * 3.2);

      if (phase !== 'play') return;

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

      // 4.5s Golden Lucky-Bag Rain Pinata -> Automatically hatch & drop Egg N+1 onto 3D stage!
      if (pinataTimer > 0 && !showAlbum) {
        pinataTimer -= simDt;
        if (pinataTimer <= 0) {
          hatchNextMatryoshkaEgg();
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
        const hitSound = soundRect && hitRect(pt, soundRect);
        const hitCashOut = phase === 'play' && !showAlbum && cashOutRect && hitRect(pt, cashOutRect);
        if (hitSound && (!hitCashOut || Math.abs(pt.y - hudRow1Y) <= Math.abs(pt.y - hudRow2Y))) {
          audio.toggleMute();
          audio.play('click', 0.6);
          return;
        }

        if (phase === 'over') {
          if (resultBtns.btnRect && hitRect(pt, resultBtns.btnRect)) {
            audio.play('click', 0.72);
            resetRun();
            return;
          }
          if (resultBtns.extraRect && hitRect(pt, resultBtns.extraRect)) {
            audio.play('win', 0.72, 1.08);
            phase = 'play';
            return;
          }
          return;
        }

        if (hitCashOut) {
          pointerDown = false;
          if (rollTimer > 0 && pendingFortune) {
            rollTimer = 0;
            lockInRolledFortune();
          }
          endlessGoal.updateScore(coins);
          phase = 'over';
          audio.play('win', 0.88, 1.06);
          audio.play('firework', 0.80);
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
          if (stage.getLayerPhase() === 'opened' || pinataTimer > 0) {
            if (rollTimer > 0 && pendingFortune) {
              rollTimer = 0;
              lockInRolledFortune();
            }
            hatchNextMatryoshkaEgg();
          } else {
            // Heavy golden hammer smash right on the current nested egg!
            progress.squishes = (progress.squishes || 0) + 1;
            const jx = (Math.random() - 0.5) * 0.28;
            const jy = (Math.random() - 0.5) * 0.22;
            const res = performEggHitWithPassives(jx, jy, false);
            if (res.hit) {
              handleStageInteraction({ x: width * 0.5 + jx * 110, y: height * 0.46 - jy * 110 }, res);
            }
          }
          return;
        }

        if (hitRect(pt, fishBtn)) {
          fishSwing = 1;
          const hasBlackBuff = unlockedSet.has('black');
          const fishMult = hasBlackBuff ? 2 : 1;
          const gain = Math.round(128 * fishMult * getTotalCoinMult() * getYellowTapMult());
          addCoins(gain);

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
              hasBlackBuff ? `🐟 暗金咸鱼×2+爆3金福袋! +${gain.toLocaleString()}福气` : `🐟 咸鱼送福! +${gain.toLocaleString()}福气`,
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
            pt.y > safe.top + 92 &&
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
        if (!pointerDown || showAlbum || phase !== 'play') return;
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
      const stackMult = getMatryoshkaCritMult();
      const eggSpec = getMatryoshkaEggSpec(eggNumber);

      ctx.save();
      if (!showAlbum && phase === 'play') {
        juice.applyShake(ctx, w, h);
      }

      // 1. CAPSULE-SAFE 3-STRIP ENDLESS MATRYOSHKA TOP HUD
      const row1Y = safe.top + 17;
      const row2Y = safe.top + 46;
      hudRow1Y = row1Y;
      hudRow2Y = row2Y;
      const row1Right = Math.min(safe.right, bridge.getRightSafeX(row1Y, 6));
      const row2Right = Math.min(safe.right, bridge.getRightSafeX(row2Y, 6));

      soundRect = drawSoundButton(ctx, row1Right - 20, row1Y, audio.muted);

      const availRow1W = Math.max(180, (row1Right - 46) - safe.left);
      const coinMaxW = Math.min(144, Math.floor(availRow1W * 0.50));
      const albumMaxW = Math.max(96, availRow1W - coinMaxW - 6);

      drawBadge(ctx, safe.left + coinMaxW * 0.5, row1Y, `✨ 福气 ${coins.toLocaleString()}`, {
        bg: 'rgba(58, 5, 11, 0.86)',
        color: '#FFD43B',
        border: '#FFD43B',
        fontSize: 14,
        padX: 10,
        h: 28,
        maxWidth: coinMaxW,
      });

      const colLabel = grandFinaleUnlocked
        ? `👑 图鉴 6/6×3 ${showAlbum ? '▴' : '▾'}`
        : `🧧 图鉴 ${unlockedSet.size}/${EGGY_3D_PALETTE.length} ${showAlbum ? '▴' : '▾'}`;
      const rawAlbumRect = drawBadge(ctx, safe.left + coinMaxW + 6 + albumMaxW * 0.5, row1Y, colLabel, {
        bg: showAlbum
          ? 'rgba(217, 119, 6, 0.96)'
          : (grandFinaleUnlocked ? 'rgba(180, 83, 9, 0.92)' : 'rgba(127, 18, 28, 0.88)'),
        color: '#FFFBEB',
        border: hasUnreadAlbumUnlock || showAlbum ? '#FEF08A' : '#FFD43B',
        fontSize: 13,
        padX: 10,
        h: 28,
        maxWidth: albumMaxW,
      });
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

      // Row 2: Zeigarnik Endless Goal Bar + Voluntary Cash-Out (`🏆收宝看签`)
      const row2Span = Math.max(210, row2Right - safe.left);
      const cashW = 88;
      const gap = 8;
      const zW = Math.max(118, Math.min(264, row2Span - cashW - gap));
      const row2StartX = safe.left + (row2Span - (zW + gap + cashW)) * 0.5;
      drawZeigarnikBar(ctx, row2StartX + zW * 0.5, row2Y, endlessGoal, coins, {
        w: zW,
        h: 21,
        fill: '#FACC15',
        fillHot: '#FB7185',
        bg: 'rgba(38, 4, 10, 0.88)',
      });
      cashOutRect = drawCashOutChip(ctx, row2StartX + zW + gap + cashW * 0.5, row2Y, '🏆收宝看签', {
        w: cashW,
        h: 24,
        bg: '#6B1220',
        bgBottom: '#3D0710',
        border: '#FDE047',
        text: '#FEF08A',
      });

      // Row 3: Slim Matryoshka Egg Layer & Stacking Crit Bar at safe.top + 63
      const barY = safe.top + 63;
      const barH = 22;
      const barRight = Math.min(safe.right, bridge.getRightSafeX(barY + barH * 0.5, 6));
      const barW = Math.min(barRight - safe.left, 354);
      const barX = safe.left + ((barRight - safe.left) - barW) * 0.5;

      ctx.fillStyle = 'rgba(38, 4, 10, 0.84)';
      roundRectPath(ctx, barX, barY, barW, barH, 11);
      ctx.fill();

      let fillRatio = 0;
      let fillStart = rarity.barStart;
      let fillEnd = rarity.barEnd;
      let barBorder = rarity.borderColor;
      let stageText = '';
      const multTag = stackMult > 1 ? ` · 永久暴击×${stackMult}` : '';

      if (layerPhase === 'shell') {
        fillRatio = broken / total;
        const redHint = unlockedSet.has('red') ? '·双破' : '';
        stageText = `🥚 第${eggNumber}颗·${eggSpec.shortTitle}${multTag} · 宝壳 ${broken}/${total}${redHint}`;
      } else if (layerPhase === 'aura') {
        fillRatio = auraTaps / AURA_MAX_TAPS;
        fillStart = '#38BDF8';
        fillEnd = '#F472B6';
        barBorder = '#7DD3FC';
        stageText = `🔮 第${eggNumber}颗·聚灵丹 (${auraTaps}/${AURA_MAX_TAPS}) · 欧气 ${critPct}%${multTag}!`;
      } else if (rollTimer > 0) {
        fillRatio = 1;
        fillStart = '#F59E0B';
        fillEnd = '#FDE047';
        barBorder = '#FFFBEB';
        stageText = `🎰 破丹摇神签中... (暴击 ${pendingCritPct}%${multTag})`;
      } else if (pinataTimer > 0) {
        fillRatio = Math.max(0.05, pinataTimer / PINATA_DURATION);
        fillStart = '#DC2626';
        fillEnd = '#F59E0B';
        barBorder = '#FFD43B';
        const nextMult = getMatryoshkaCritMult(eggNumber + 1);
        stageText = `🧧 福袋雨狂欢 ${pinataTimer.toFixed(1)}s → 即将孵化第${eggNumber + 1}颗神蛋(×${nextMult})!`;
      } else {
        fillRatio = unlockedSet.size / EGGY_3D_PALETTE.length;
        fillStart = '#D97706';
        fillEnd = '#FFD43B';
        barBorder = '#FFD43B';
        stageText = `✨ 第${eggNumber}颗·${pal.name}赐福${multTag}`;
      }

      if (fillRatio > 0.02) {
        const fw = Math.max(16, (barW - 4) * Math.min(1, fillRatio));
        ctx.save();
        ctx.globalAlpha = 0.44;
        ctx.fillStyle = fillStart;
        roundRectPath(ctx, barX + 2, barY + 2, fw, barH - 4, 9);
        ctx.fill();
        ctx.fillStyle = fillEnd;
        roundRectPath(ctx, barX + 2, barY + 2, fw, Math.max(8, (barH - 4) * 0.56), 7);
        ctx.fill();
        ctx.restore();
      }

      ctx.strokeStyle = barBorder;
      ctx.lineWidth = 1.6;
      roundRectPath(ctx, barX, barY, barW, barH, 11);
      ctx.stroke();

      ctx.fillStyle = '#FFFBEB';
      ctx.font = '800 11.5px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(stageText, barX + barW * 0.5, barY + barH * 0.5 + 0.5, barW - 14);

      // 2. FALLING CLICKABLE BLESSING POUCHES
      for (let i = 0; i < redPackets.length; i++) {
        if (redPackets[i].delay > 0) continue;
        drawFloatingRedPacket(ctx, redPackets[i], t);
      }

      // 2b. FRAME-1 VISUAL TAP CUE ON 3D GOLDEN EGG
      if (!showAlbum && phase === 'play' && crackedEggs === 0 && coins === 0) {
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
        drawBadge(ctx, 0, 0, '👆 连点敲碎套娃金蛋', {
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
        ctx.fillStyle = isSSR ? '#581C87' : '#690814';
        roundRectPath(ctx, sx, sy, scrollW, scrollH, 14);
        ctx.fill();
        ctx.fillStyle = isSSR ? '#9D174D' : '#B91C1C';
        roundRectPath(ctx, sx + 2, sy + 2, scrollW - 4, Math.round(scrollH * 0.58), 12);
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
          const critBadge = ` · 套娃×${stackMult}`;
          ctx.fillStyle = '#FDE047';
          ctx.font = '900 16px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
          ctx.fillText(
            `${titlePrefix}【${activeFortune.rank}】${activeFortune.pun}`,
            w * 0.5,
            sy + 22,
            scrollW - 24
          );

          ctx.fillStyle = '#FFF3BF';
          ctx.font = '700 12px "PingFang SC", system-ui, sans-serif';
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
      const inPinata = layerPhase === 'opened' || pinataTimer > 0;
      const leftBtnLabel = inPinata
        ? `秒孵第${eggNumber + 1}颗神蛋`
        : `重锤敲蛋 ×${stackMult}`;
      drawPillButton(ctx, newEggBtn, leftBtnLabel, {
        bg: '#FFD43B',
        bgBottom: '#F59E0B',
        text: '#5A0812',
        border: '#FFF3BF',
        fontSize: 16.5,
        icon: inPinata ? '🥚' : '🔨',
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
      if (showAlbum && phase === 'play') {
        drawAlbumModal(ctx, w, h, safe);
      }

      // 7. Voluntary Cash-Out SSR Fortune Scroll & Total Wealth Report Card (`🏆收宝看签`)
      if (phase === 'over') {
        const displaySlip = bestFortune || activeFortune || (coins >= 888 || crackedEggs >= 1 ? SSR_FORTUNE_SLIP : FORTUNE_SLIPS[0]);
        const heroCard = ALBUM_BY_ID[pal.id] || CAISHEN_ALBUM_CARDS[0];
        const snap = endlessGoal.getSnapshot(coins);
        resultBtns = drawResultCard(ctx, w, h, {
          title: '无尽套娃财神蛋 · 纳福神签总览',
          scoreText: `${coins.toLocaleString()} 福气`,
          badge: `${displaySlip.ssr ? '🌟' : '🧧'}【${displaySlip.rank}】${displaySlip.pun}`,
          subtitle: `${displaySlip.sub} · 连开${crackedEggs}颗(暴击×${stackMult}) · 纪录${snap.best.toLocaleString()}`,
          img: assets.get('eggies', heroCard.spriteSlug),
          accent: '#FFD43B',
          btnLabel: '再开一局套娃神蛋!',
          extraBtnLabel: `返回继续敲第 ${eggNumber} 颗稀世神蛋 ▶`,
        });
      }

      juice.draw(ctx);
    },
    cancel() {
      pointerDown = false;
    },
  };
}
