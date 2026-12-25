import { createAudio } from '../../../shared/audio.js';
import { createAssetBank } from '../../../shared/assets.js';
import {
  drawCachedBg,
  roundRectPath,
  hitRect,
  drawSprite,
  drawPillButton,
  drawBadge,
  drawSoundButton,
  drawCashOutChip,
  drawResultCard,
  drawFeedFingerCue,
  createJuice,
} from '../../../shared/canvas-ui.js';

// Authentic Chinese A-Share Color System (红涨绿跌 — CRITICAL!)
const UP_RED = '#FF2E4D';
const UP_RED_ALT = '#FF4D4F';
const UP_RED_BRIGHT = '#FF758F';
const UP_RED_DARK = '#881337';
const DOWN_GREEN = '#00E676';
const DOWN_GREEN_ALT = '#10B981';
const DOWN_GREEN_BRIGHT = '#6EE7B7';
const DOWN_GREEN_DARK = '#064E3B';
const GOLD = '#FACC15';
const GOLD_LIGHT = '#FEF08A';

const INITIAL_CASH = 1000.0;
const BUST_THRESHOLD = 5.0;
const CANDLE_DURATION = 1 / 5.5; // ~5.5 glowing candlesticks per second
const VISIBLE_CANDLES = 38;
const MAX_CANDLES = 52;

// 4 Fictional Humorous Eggy Virtual Stocks (virtual fun simulation only)
const STOCKS = [
  {
    code: '600888',
    name: '蛋仔科技',
    tag: '稳健白马 · 趋势流畅',
    basePrice: 28.80,
    vol: 1.12,
    persistence: 1.30,
    spikeChance: 0.22,
    accent: '#38BDF8',
  },
  {
    code: '000666',
    name: '咸鱼重工',
    tag: '游资妖股 · 大起大落',
    basePrice: 16.66,
    vol: 1.58,
    persistence: 1.05,
    spikeChance: 0.34,
    accent: '#FB7185',
  },
  {
    code: '600519',
    name: '盲盒实业',
    tag: '消费龙头 · 主升浪强',
    basePrice: 188.00,
    vol: 1.26,
    persistence: 1.36,
    spikeChance: 0.28,
    accent: '#FACC15',
  },
  {
    code: '688999',
    name: '惊魂芯片',
    tag: '科创疯牛 · 暴拉暴砸!',
    basePrice: 68.80,
    vol: 2.18,
    persistence: 0.92,
    spikeChance: 0.45,
    accent: '#C084FC',
  },
];

// Infinite Wealth-Rank Ladder Milestones
const WEALTH_LADDER = [
  { min: 1000, title: '散户新蛋', icon: '🥚' },
  { min: 1500, title: '营业部大户', icon: '💼' },
  { min: 3000, title: '涨停敢死队', icon: '🔥' },
  { min: 6000, title: '私募一哥', icon: '🕶️' },
  { min: 15000, title: '游资总龙头', icon: '🐉' },
  { min: 50000, title: '大A巴菲蛋', icon: '👑' },
  { min: 100000, title: '宇宙财神皇', icon: '🌌' },
];

const AMBIENT_MOTES = [
  { rx: 0.12, ry: 0.25, sp: 14, sym: '▲', col: UP_RED },
  { rx: 0.86, ry: 0.32, sp: 18, sym: '¥', col: GOLD },
  { rx: 0.24, ry: 0.68, sp: 12, sym: '+', col: UP_RED },
  { rx: 0.77, ry: 0.74, sp: 16, sym: '▼', col: DOWN_GREEN },
  { rx: 0.52, ry: 0.19, sp: 15, sym: '¥', col: GOLD },
  { rx: 0.91, ry: 0.58, sp: 13, sym: '▲', col: UP_RED },
];

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function randn() {
  // Fast zero-branch approximate standard normal via sum of 3 uniforms
  return ((Math.random() + Math.random() + Math.random()) - 1.5) * 1.633;
}

function formatMoney(val) {
  const safeVal = Math.max(0, Number.isFinite(val) ? val : 0);
  if (safeVal >= 10000000) {
    return `${(safeVal / 10000).toFixed(1)}万`;
  }
  const fixed = safeVal.toFixed(2);
  const parts = fixed.split('.');
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${parts[0]}.${parts[1]}`;
}

function formatPrice(p) {
  if (p >= 100) return p.toFixed(2);
  if (p >= 10) return p.toFixed(2);
  return p.toFixed(3);
}

function formatSignedMoney(diff) {
  const sign = diff >= -0.004 ? '+' : '-';
  return `${sign}¥${formatMoney(Math.abs(diff))}`;
}

function formatSignedPct(pct) {
  const sign = pct >= -0.004 ? '+' : '';
  return `${sign}${pct.toFixed(2)}%`;
}

function getWealthSnapshot(equity) {
  if (equity < 1000) {
    const title = equity < 420 ? '天台排队蛋' : '被套小韭蛋';
    const icon = equity < 420 ? '🍜' : '🥬';
    const remain = Math.max(1, Math.ceil(1000 - equity));
    const ratio = clamp(equity / 1000, 0.05, 0.99);
    return {
      tier: -1,
      title,
      fullTitle: `${icon} ${title}`,
      nextTitle: '🥚 散户新蛋 (回本)',
      ratio,
      remain,
      barText: `${icon} ${title} · 差 ¥${remain} 回本解套 (¥1,000)`,
      isUnderwater: true,
    };
  }

  let idx = 0;
  while (idx + 1 < WEALTH_LADDER.length && equity >= WEALTH_LADDER[idx + 1].min) {
    idx++;
  }

  if (idx < WEALTH_LADDER.length - 1) {
    const cur = WEALTH_LADDER[idx];
    const nxt = WEALTH_LADDER[idx + 1];
    const span = nxt.min - cur.min;
    const ratio = clamp((equity - cur.min) / span, 0.05, 1);
    const remain = Math.max(1, Math.ceil(nxt.min - equity));
    return {
      tier: idx,
      title: cur.title,
      fullTitle: `${cur.icon} ${cur.title}`,
      nextTitle: `${nxt.icon} ${nxt.title}`,
      ratio,
      remain,
      barText: `${cur.icon} ${cur.title} → 差 ¥${formatMoney(remain).replace('.00', '')} 晋升【${nxt.title}】`,
      isUnderwater: false,
    };
  }

  // Infinite scaling beyond ¥100,000 ("去掉尽头")
  let star = 1;
  let floorVal = 100000;
  let ceilVal = 250000;
  while (equity >= ceilVal) {
    star++;
    floorVal = ceilVal;
    ceilVal = Math.round(ceilVal * 2.5);
  }
  const curTitle = star === 1 ? '宇宙财神皇' : `宇宙财神皇★${star}`;
  const nxtTitle = `宇宙财神皇★${star + 1}`;
  const ratio = clamp((equity - floorVal) / Math.max(1, ceilVal - floorVal), 0.06, 1);
  const remain = Math.max(1, Math.ceil(ceilVal - equity));
  return {
    tier: WEALTH_LADDER.length - 1 + (star - 1),
    title: curTitle,
    fullTitle: `🌌 ${curTitle}`,
    nextTitle: `🌌 ${nxtTitle}`,
    ratio,
    remain,
    barText: `🌌 ${curTitle} → 差 ¥${formatMoney(remain).replace('.00', '')} 突破【${nxtTitle}】`,
    isUnderwater: false,
  };
}

function drawDashedSegment(ctx, x0, y0, x1, y1, dash = 6, gap = 4) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.5) return;
  const ux = dx / dist;
  const uy = dy / dist;
  ctx.beginPath();
  for (let d = 0; d < dist; d += dash + gap) {
    const e = Math.min(dist, d + dash);
    ctx.moveTo(x0 + ux * d, y0 + uy * d);
    ctx.lineTo(x0 + ux * e, y0 + uy * e);
  }
  ctx.stroke();
}

function drawGoldenCrown(ctx, cx, cy, scale = 1) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.fillStyle = GOLD;
  ctx.strokeStyle = '#B45309';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-14, 7);
  ctx.lineTo(-17, -7);
  ctx.lineTo(-6, -1);
  ctx.lineTo(0, -12);
  ctx.lineTo(6, -1);
  ctx.lineTo(17, -7);
  ctx.lineTo(14, 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = UP_RED;
  ctx.beginPath();
  ctx.arc(0, 1.5, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = GOLD_LIGHT;
  ctx.beginPath();
  ctx.arc(-17, -8, 2.1, 0, Math.PI * 2);
  ctx.arc(0, -13, 2.5, 0, Math.PI * 2);
  ctx.arc(17, -8, 2.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCoolShades(ctx, cx, cy, scale = 1) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#090D16';
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 1.5;
  roundRectPath(ctx, -17, -4, 15, 9, 2.5);
  ctx.fill();
  ctx.stroke();
  roundRectPath(ctx, 2, -4, 15, 9, 2.5);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-2, -1);
  ctx.lineTo(2, -1);
  ctx.stroke();
  // Specular glint bars
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-13, 2);
  ctx.lineTo(-8, -2);
  ctx.moveTo(6, 2);
  ctx.lineTo(11, -2);
  ctx.stroke();
  ctx.restore();
}

function drawNoodleBowl(ctx, cx, cy, t) {
  ctx.save();
  ctx.translate(cx, cy);
  // Steam wisps
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.72)';
  ctx.lineWidth = 1.6;
  for (let i = -1; i <= 1; i++) {
    const sx = i * 5;
    const wob = Math.sin(t * 7 + i * 1.5) * 2.5;
    ctx.beginPath();
    ctx.moveTo(sx, -5);
    ctx.quadraticCurveTo(sx + wob, -11, sx - wob * 0.6, -17);
    ctx.stroke();
  }
  // Bowl
  ctx.fillStyle = DOWN_GREEN_ALT;
  ctx.beginPath();
  ctx.arc(0, -2, 11, 0, Math.PI);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#FEF08A';
  ctx.fillRect(-9, -4, 18, 2.5);
  ctx.restore();
}

export function createDetail(progress, bridge) {
  const audio = progress.audio || (progress.audio = createAudio('../../shared/sfx/'));
  const assets = progress.assets || (progress.assets = createAssetBank('../../shared/assets/'));
  const juice = createJuice();

  assets.preload([
    ['eggies', 'red_angry'],
    ['eggies', 'blue_look'],
    ['eggies', 'blue_pose'],
    ['eggies', 'black_pose'],
    ['eggies', 'yellow_pose'],
    ['props', 'prop_fish'],
    ['props', 'prop_headphones'],
  ]);

  let viewW = 390;
  let viewH = 780;
  let t = 0;

  // Portfolio & Trading State
  let stockIdx = 1; // Start on iconic 咸鱼重工 000666 (tap pill to cycle all 4!)
  let currentCash = INITIAL_CASH;
  let peakEquity = INITIAL_CASH;
  let highestUnlockedTier = 0;
  let isHolding = false;
  let activePointerId = null;
  let hasTradedOnce = false;

  let entryPrice = 16.66;
  let entrySeq = 0;
  let cashAtEntry = INITIAL_CASH;
  let holdTime = 0;
  let lastTickAnchorPrice = 16.66;
  let holdSfxCooldown = 0;

  let tradeCount = 0;
  let winCount = 0;
  let winStreak = 0;
  let dodgedCount = 0;

  // Modal State: 'none' | 'report' | 'bust'
  let modalMode = 'none';
  let resultBtns = null;

  // Market Simulation State
  const candles = [];
  const tradeMarkers = []; // { entrySeq, entryPrice, exitSeq, exitPrice, diff, pct }
  let candleSeq = 0;
  let candleTimer = 0;
  let currentPrice = 16.66;
  let dayOpenPrice = 16.66;
  let tickMomentum = 0;

  // Multi-Regime Engine State
  let regime = {
    id: 'CONSOLIDATE',
    name: '震荡蓄势',
    ticker: '📡 主力暗中试盘 · 盯紧红柱放量点火信号!',
    color: '#38BDF8',
    elapsed: 0,
    duration: 4.2,
    strength: 1.0,
  };

  // Tactical Flat-Position Crash Dodge Detector
  let flatPeakPrice = 16.66;
  let dodgeCooldown = 0;

  // Smooth Chart Camera Bounds & Visual Juice Trackers
  let displayMinP = 15.0;
  let displayMaxP = 18.0;
  let bullAura = 0;
  let bearAura = 0;
  let lastCometX = 310;
  let lastCometY = 360;
  let bannerText = '';
  let bannerColor = GOLD_LIGHT;
  let bannerBorder = GOLD;
  let bannerBg = 'rgba(15, 23, 42, 0.94)';
  let bannerTimer = 0;
  let assetPop = 0;

  // Interactive Hitboxes
  let soundRect = { x: 0, y: 0, w: 48, h: 48 };
  let cashOutRect = { x: 0, y: 0, w: 96, h: 44 };
  let stockChipRect = { x: 0, y: 0, w: 170, h: 44 };
  let holdBtnRect = { x: 0, y: 0, w: 280, h: 60 };

  function showCallout(text, color = GOLD_LIGHT, border = GOLD, bg = 'rgba(15, 23, 42, 0.94)', dur = 2.4) {
    bannerText = text;
    bannerColor = color;
    bannerBorder = border;
    bannerBg = bg;
    bannerTimer = dur;
  }

  function pickNextRegime(prevId) {
    const stock = STOCKS[stockIdx];
    const r = Math.random();
    const spike = stock.spikeChance;
    let nextId = 'CONSOLIDATE';

    if (prevId === 'WATERFALL_CRASH') {
      // After a steep crash, high chance of Deep-V bounce, consolidation, or bull wave
      if (r < 0.36) nextId = 'DEEP_V_REVERSAL';
      else if (r < 0.68) nextId = 'CONSOLIDATE';
      else nextId = 'BULL_WAVE';
    } else if (prevId === 'LIMIT_UP_RUSH') {
      // After an explosive rush, may wash out, consolidate, or plunge
      if (r < 0.34) nextId = 'WASH_OUT';
      else if (r < 0.62) nextId = 'WATERFALL_CRASH';
      else if (r < 0.86) nextId = 'CONSOLIDATE';
      else nextId = 'BULL_WAVE';
    } else {
      if (r < 0.22) nextId = 'CONSOLIDATE';
      else if (r < 0.48) nextId = 'BULL_WAVE';
      else if (r < 0.48 + spike * 0.55) nextId = 'LIMIT_UP_RUSH';
      else if (r < 0.72) nextId = 'WASH_OUT';
      else if (r < 0.88) nextId = 'WATERFALL_CRASH';
      else nextId = 'DEEP_V_REVERSAL';
    }

    const strength = (0.85 + Math.random() * 0.45) * stock.vol;
    const durScale = stock.persistence;

    switch (nextId) {
      case 'BULL_WAVE':
        return {
          id: 'BULL_WAVE',
          name: '主升浪拉升',
          ticker: `🔥 【${stock.name}】多头发力主升浪! 按住顺势吃肉!`,
          color: UP_RED,
          elapsed: 0,
          duration: (3.8 + Math.random() * 2.8) * durScale,
          strength,
        };
      case 'LIMIT_UP_RUSH':
        return {
          id: 'LIMIT_UP_RUSH',
          name: '游资封涨停!',
          ticker: `🚀 【异动抢筹】主力万手大单点火! ${stock.name}直线暴拉!`,
          color: GOLD,
          elapsed: 0,
          duration: (2.8 + Math.random() * 2.1) * durScale,
          strength,
        };
      case 'WASH_OUT':
        return {
          id: 'WASH_OUT',
          name: '庄家洗盘',
          ticker: `⚡ 【盘口震仓】庄家急跌暴力洗盘 · 留意企稳反抽!`,
          color: '#38BDF8',
          elapsed: 0,
          duration: 3.6 + Math.random() * 2.2,
          strength,
        };
      case 'WATERFALL_CRASH':
        return {
          id: 'WATERFALL_CRASH',
          name: '瀑布大跳水',
          ticker: `💚 【风险急报】${stock.name}突发跳水砸盘! 快松手避险!`,
          color: DOWN_GREEN,
          elapsed: 0,
          duration: 3.2 + Math.random() * 2.4,
          strength,
        };
      case 'DEEP_V_REVERSAL':
        return {
          id: 'DEEP_V_REVERSAL',
          name: '深V大反转',
          ticker: `🌪️ 【抄底异动】恐慌盘涌出后神秘资金进场 · 深V反转!`,
          color: GOLD,
          elapsed: 0,
          duration: 3.8 + Math.random() * 2.4,
          strength,
        };
      default:
        return {
          id: 'CONSOLIDATE',
          name: '震荡蓄势',
          ticker: `📡 【${stock.name} ${stock.code}】横盘震荡换手 · 酝酿变盘方向`,
          color: '#94A3B8',
          elapsed: 0,
          duration: 3.4 + Math.random() * 2.4,
          strength,
        };
    }
  }

  function computeRegimeDriftAndSigma() {
    const stock = STOCKS[stockIdx];
    const p = clamp(regime.elapsed / Math.max(0.1, regime.duration), 0, 1);
    let drift = 0;
    let sigma = 0.095 * stock.vol;
    let volMult = 1.0;

    switch (regime.id) {
      case 'BULL_WAVE': {
        // Strong upward trend with natural wave pullbacks
        const wave = Math.sin(p * Math.PI * 3.2) * 0.055;
        drift = (0.098 + wave) * regime.strength;
        sigma = 0.092 * stock.vol;
        volMult = 1.35;
        break;
      }
      case 'LIMIT_UP_RUSH': {
        drift = 0.215 * regime.strength;
        sigma = 0.115 * stock.vol;
        volMult = 2.45;
        break;
      }
      case 'WASH_OUT': {
        // Sharp fake-out dip first 44%, then strong V-recovery
        drift = (p < 0.44 ? -0.155 : 0.175) * regime.strength;
        sigma = 0.112 * stock.vol;
        volMult = p < 0.44 ? 1.4 : 1.85;
        break;
      }
      case 'WATERFALL_CRASH': {
        const bounce = Math.sin(p * Math.PI * 2.5) * 0.035;
        drift = (-0.192 + bounce) * regime.strength;
        sigma = 0.118 * stock.vol;
        volMult = 2.1;
        break;
      }
      case 'DEEP_V_REVERSAL': {
        drift = (p < 0.38 ? -0.215 : 0.245) * regime.strength;
        sigma = 0.125 * stock.vol;
        volMult = p < 0.38 ? 1.9 : 2.5;
        break;
      }
      default: {
        drift = Math.sin(p * Math.PI * 2.2) * 0.028 * regime.strength;
        sigma = 0.082 * stock.vol;
        volMult = 0.85;
        break;
      }
    }
    return { drift, sigma, volMult };
  }

  function stepMarketTick(dt, isWarmup = false) {
    regime.elapsed += dt;
    if (regime.elapsed >= regime.duration) {
      regime = pickNextRegime(regime.id);
    }

    const { drift, sigma, volMult } = computeRegimeDriftAndSigma();
    const noise = randn();
    // Ornstein-Uhlenbeck micro-momentum for organic candle wicks & bursts
    tickMomentum = tickMomentum * Math.exp(-5.2 * dt) + noise * 0.42 * Math.sqrt(dt);
    const dLog = (drift + tickMomentum * 0.28) * dt + sigma * noise * Math.sqrt(dt);

    const minAllowed = STOCKS[stockIdx].basePrice * 0.08;
    const maxAllowed = STOCKS[stockIdx].basePrice * 45.0;
    currentPrice = clamp(currentPrice * Math.exp(dLog), minAllowed, maxAllowed);

    const cur = candles[candles.length - 1];
    if (cur) {
      cur.close = currentPrice;
      if (currentPrice > cur.high) cur.high = currentPrice;
      if (currentPrice < cur.low) cur.low = currentPrice;
      const moveIntensity = Math.abs(dLog) / Math.max(0.001, Math.sqrt(dt));
      cur.volume += (0.85 + moveIntensity * 7.5) * volMult * dt;
    }

    candleTimer += dt;
    while (candleTimer >= CANDLE_DURATION) {
      candleTimer -= CANDLE_DURATION;
      candles.push({
        seq: ++candleSeq,
        open: currentPrice,
        high: currentPrice,
        low: currentPrice,
        close: currentPrice,
        volume: 0.12 + Math.random() * 0.14,
      });
      if (candles.length > MAX_CANDLES) {
        candles.shift();
      }
    }

    if (!isWarmup && !isHolding) {
      if (currentPrice > flatPeakPrice) {
        flatPeakPrice = currentPrice;
      } else if (dodgeCooldown <= 0 && (flatPeakPrice - currentPrice) / flatPeakPrice >= 0.075) {
        flatPeakPrice = currentPrice;
        dodgeCooldown = 5.2;
        dodgedCount++;
        audio.play('giggle', 0.62, 1.06);
        showCallout(
          '😎 神级空仓! 成功躲过瀑布暴跌!',
          DOWN_GREEN_BRIGHT,
          DOWN_GREEN,
          'rgba(6, 78, 59, 0.94)',
          2.3
        );
        juice.ring(lastCometX, lastCometY, 64, DOWN_GREEN);
      }
    }
  }

  function initStockChart(idx) {
    stockIdx = idx;
    const stock = STOCKS[stockIdx];
    candles.length = 0;
    tradeMarkers.length = 0;
    candleSeq = 0;
    candleTimer = 0;
    tickMomentum = 0;

    // Fresh random starting price around stock's basePrice
    currentPrice = stock.basePrice * (0.94 + Math.random() * 0.12);
    dayOpenPrice = currentPrice;

    candles.push({
      seq: ++candleSeq,
      open: currentPrice,
      high: currentPrice,
      low: currentPrice,
      close: currentPrice,
      volume: 0.18,
    });

    regime = pickNextRegime('CONSOLIDATE');

    // Warm up 46 realistic candles (~8.3s of simulated market history) so MA7 & Volume look full immediately
    const warmSteps = 46 * 5;
    const stepDt = CANDLE_DURATION / 5;
    for (let i = 0; i < warmSteps; i++) {
      stepMarketTick(stepDt, true);
    }
    flatPeakPrice = currentPrice;

    // Initialize smooth Y-axis bounds immediately
    let lo = Infinity;
    let hi = -Infinity;
    const start = Math.max(0, candles.length - VISIBLE_CANDLES);
    for (let i = start; i < candles.length; i++) {
      if (candles[i].low < lo) lo = candles[i].low;
      if (candles[i].high > hi) hi = candles[i].high;
    }
    const span = Math.max(currentPrice * 0.018, hi - lo);
    displayMinP = Math.max(0.01, lo - span * 0.16);
    displayMaxP = hi + span * 0.16;
  }

  function getLivePortfolio() {
    const equity = isHolding
      ? Math.max(0.01, cashAtEntry * (currentPrice / entryPrice))
      : currentCash;
    const tradeDiff = isHolding ? equity - cashAtEntry : 0;
    const tradePct = isHolding ? ((currentPrice / entryPrice) - 1) * 100 : 0;
    const netProfit = equity - INITIAL_CASH;
    const returnPct = ((equity - INITIAL_CASH) / INITIAL_CASH) * 100;
    return { equity, tradeDiff, tradePct, netProfit, returnPct };
  }

  function checkWealthMilestone(equity) {
    if (equity > peakEquity) {
      peakEquity = equity;
      progress.score = Math.round(peakEquity);
    }
    const snap = getWealthSnapshot(equity);
    if (snap.tier > highestUnlockedTier) {
      highestUnlockedTier = snap.tier;
      assetPop = 1.0;
      audio.play('firework', 0.72, 1.04);
      showCallout(
        `🏆 资产突破晋升! 解锁称号【${snap.title}】!`,
        GOLD_LIGHT,
        GOLD,
        'rgba(146, 64, 14, 0.95)',
        2.8
      );
      juice.burst(viewW * 0.5, 118, 22, [GOLD, UP_RED, GOLD_LIGHT, '#FFFFFF'], 260, 7);
    }
  }

  function stampTradeMarker(exitP, diff, pct) {
    const cur = candles[candles.length - 1];
    tradeMarkers.push({
      entrySeq,
      entryPrice,
      exitSeq: cur ? cur.seq : entrySeq,
      exitPrice: exitP,
      diff,
      pct,
    });
    if (tradeMarkers.length > 14) {
      tradeMarkers.shift();
    }
  }

  function triggerBust(finalEq) {
    const clampedCash = Math.max(1.0, finalEq);
    const diff = clampedCash - cashAtEntry;
    const pct = ((currentPrice / entryPrice) - 1) * 100;
    stampTradeMarker(currentPrice, diff, pct);

    currentCash = clampedCash;
    isHolding = false;
    activePointerId = null;
    tradeCount++;
    winStreak = 0;

    modalMode = 'bust';
    audio.play('alarm', 0.78, 1.0);
    audio.play('fail', 0.75, 0.95);
    juice.hitStop(0.055);
    juice.punch(16, 0, 1, 0.032);
    juice.flash(DOWN_GREEN, 0.28, 0.14);
  }

  function executeBuy(pointerId) {
    if (isHolding) return;
    const cur = candles[candles.length - 1];
    isHolding = true;
    activePointerId = pointerId;
    hasTradedOnce = true;
    entryPrice = currentPrice;
    entrySeq = cur ? cur.seq : candleSeq;
    cashAtEntry = currentCash;
    holdTime = 0;
    lastTickAnchorPrice = currentPrice;
    holdSfxCooldown = 0.08;

    audio.play('click', 0.80, 1.10);
    audio.play('jump', 0.54, 1.16);
    juice.punch(5, 0, -1, 0.012);
    juice.ring(lastCometX, lastCometY, 56, GOLD);
    juice.floatText(
      lastCometX - 24,
      lastCometY - 22,
      `⚡ 满仓买入 @${formatPrice(entryPrice)}`,
      GOLD_LIGHT,
      18
    );
  }

  function executeSell(silentModal = false) {
    if (!isHolding) return;
    const rawEquity = cashAtEntry * (currentPrice / entryPrice);
    if (rawEquity <= BUST_THRESHOLD) {
      triggerBust(rawEquity);
      return;
    }

    const finalEquity = Math.max(1.0, rawEquity);
    const tradeDiff = finalEquity - cashAtEntry;
    const tradePct = ((currentPrice / entryPrice) - 1) * 100;

    stampTradeMarker(currentPrice, tradeDiff, tradePct);

    currentCash = finalEquity;
    isHolding = false;
    activePointerId = null;
    flatPeakPrice = currentPrice;

    tradeCount++;
    if (tradeDiff >= -0.004) {
      winCount++;
      winStreak++;
    } else {
      winStreak = 0;
    }

    checkWealthMilestone(currentCash);

    if (silentModal) return;

    const absDiffStr = formatMoney(Math.abs(tradeDiff));
    const pctStr = `${tradePct >= 0 ? '+' : ''}${tradePct.toFixed(1)}%`;

    if (tradeDiff >= -0.004) {
      const isBigWin = tradePct >= 16 || tradeDiff >= 350;
      assetPop = isBigWin ? 1.0 : 0.65;
      bullAura = Math.min(1.0, bullAura + (isBigWin ? 0.85 : 0.5));
      juice.hitStop(isBigWin ? 0.045 : 0.032);
      juice.punch(isBigWin ? 12 : 8, 0, -1, isBigWin ? 0.026 : 0.018);
      juice.flash(UP_RED, isBigWin ? 0.20 : 0.11, 0.09);
      juice.slash(lastCometX, lastCometY, -0.46, isBigWin ? 98 : 76, GOLD_LIGHT, 7, true);
      juice.ring(lastCometX, lastCometY, isBigWin ? 104 : 76, UP_RED);
      juice.burst(
        lastCometX,
        lastCometY,
        isBigWin ? 26 : 16,
        [UP_RED, GOLD, GOLD_LIGHT, '#FFFFFF'],
        270,
        6.8
      );

      audio.play('coin', 0.86, 1.06);
      if (isBigWin) {
        audio.play('win', 0.74, 1.06);
        audio.play('rocket', 0.62, 1.08);
      } else {
        audio.playCombo('combo', Math.min(9, winStreak), 0.74);
      }

      const msg = isBigWin
        ? `🚀 抓到涨停大妖股! 爆赚 +¥${absDiffStr} (${pctStr})`
        : `🐂 落袋为安! 本笔净赚 +¥${absDiffStr} (${pctStr})`;
      showCallout(msg, GOLD_LIGHT, UP_RED, 'rgba(136, 19, 55, 0.95)', 2.5);
      juice.floatText(lastCometX - 20, lastCometY - 26, `+¥${absDiffStr} (${pctStr})`, GOLD_LIGHT, 23);
    } else {
      bearAura = Math.min(1.0, bearAura + 0.55);
      juice.punch(7, 0, 1, 0.015);
      juice.flash(DOWN_GREEN, 0.12, 0.08);
      juice.ring(lastCometX, lastCometY, 72, DOWN_GREEN);
      juice.burst(
        lastCometX,
        lastCometY,
        14,
        [DOWN_GREEN, DOWN_GREEN_ALT, DOWN_GREEN_BRIGHT, '#FFFFFF'],
        215,
        6
      );

      audio.play('crack', 0.76, 0.96);
      audio.play('boing', 0.56, 0.88);

      const lossMsg = tradePct <= -15
        ? `🍜 惨遭瀑布大面 -¥${absDiffStr} (${pctStr})! 关灯吃面!`
        : `🥬 含泪割肉 -¥${absDiffStr} (${pctStr})! 留得青山在!`;
      showCallout(lossMsg, DOWN_GREEN_BRIGHT, DOWN_GREEN, 'rgba(6, 78, 59, 0.95)', 2.5);
      juice.floatText(lastCometX - 20, lastCometY + 18, `-¥${absDiffStr} (${pctStr})`, DOWN_GREEN_BRIGHT, 22);
    }
  }

  function switchStock(nextIdx) {
    if (isHolding) {
      executeSell(true);
    }
    initStockChart(nextIdx);
    const st = STOCKS[stockIdx];
    audio.play('pop', 0.76, 1.12);
    showCallout(
      `🔄 切换股票：${st.name} ${st.code} (${st.tag})`,
      '#E0F2FE',
      st.accent,
      'rgba(15, 23, 42, 0.95)',
      2.2
    );
    juice.punch(5, 1, 0, 0.012);
  }

  function resetGame() {
    currentCash = INITIAL_CASH;
    peakEquity = INITIAL_CASH;
    highestUnlockedTier = 0;
    isHolding = false;
    activePointerId = null;
    hasTradedOnce = false;
    tradeCount = 0;
    winCount = 0;
    winStreak = 0;
    dodgedCount = 0;
    modalMode = 'none';
    resultBtns = null;
    bullAura = 0;
    bearAura = 0;
    assetPop = 0;
    bannerTimer = 0;
    juice.clear();
    initStockChart(stockIdx);
    showCallout('💰 1000块本金到账! 按住任意处满仓买入，松手即卖出!', GOLD_LIGHT, GOLD, 'rgba(15, 23, 42, 0.94)', 3.0);
  }

  // Boot initial market immediately
  initStockChart(stockIdx);
  showCallout('💰 1000块本金到账! 按住满仓买入 · 松手立即卖出!', GOLD_LIGHT, GOLD, 'rgba(15, 23, 42, 0.94)', 3.2);

  function getLayout(w, h) {
    const safe = bridge.getSafeRect();
    const cx = w * 0.5;
    const topY = safe.top + 20;

    const soundX = Math.min(safe.right - 22, bridge.getRightSafeX(topY, 10) - 18);
    const cashW = 88;
    const cashCx = soundX - 28 - cashW * 0.5 - 6;

    const stockLeft = safe.left;
    const stockRight = Math.max(stockLeft + 132, cashCx - cashW * 0.5 - 8);
    const stockW = stockRight - stockLeft;

    const panelX = safe.left;
    const panelY = topY + 23;
    const panelW = safe.width;
    const panelH = 114;

    const tickerY = panelY + panelH + 5;
    const tickerH = 23;

    // Bottom Action Button + Eggy Trader Cockpit respecting Douyin symmetric safe width
    const btnH = 56;
    const btnY = safe.bottom - btnH - 4;
    const btnSymW = bridge.getSymSafeWidth(btnY + btnH * 0.5, 48);
    const btnW = Math.min(284, Math.max(196, btnSymW));
    const btnX = Math.round(cx - btnW * 0.5);

    const cockpitH = 56;
    const cockpitY = btnY - cockpitH - 6;
    const cockpitSymW = bridge.getSymSafeWidth(cockpitY + cockpitH * 0.5, 12);
    const cockpitW = Math.min(safe.width, Math.max(216, cockpitSymW));
    const cockpitX = Math.round(cx - cockpitW * 0.5);

    const chartY = tickerY + tickerH + 6;
    const chartH = Math.max(190, cockpitY - 7 - chartY);

    const stockVisRect = { x: stockLeft, y: topY - 15, w: stockW, h: 30 };
    const btnRect = { x: btnX, y: btnY, w: btnW, h: btnH };
    stockChipRect = { x: stockVisRect.x - 4, y: stockVisRect.y - 7, w: stockVisRect.w + 8, h: 44 };
    cashOutRect = { x: cashCx - Math.max(46, cashW * 0.5 + 6), y: topY - 22, w: Math.max(92, cashW + 12), h: 44 };
    soundRect = { x: soundX - 28, y: topY - 28, w: 56, h: 56 };
    holdBtnRect = btnRect;

    return {
      safe,
      cx,
      topY,
      soundX,
      cashCx,
      cashW,
      stockVisRect,
      panelRect: { x: panelX, y: panelY, w: panelW, h: panelH },
      tickerRect: { x: panelX, y: tickerY, w: panelW, h: tickerH },
      chartRect: { x: panelX, y: chartY, w: panelW, h: chartH },
      cockpitRect: { x: cockpitX, y: cockpitY, w: cockpitW, h: cockpitH },
      btnRect,
    };
  }

  function update(dt) {
    t += dt;
    assetPop = Math.max(0, assetPop - dt * 2.8);
    bullAura = Math.max(0, bullAura - dt * 1.45);
    bearAura = Math.max(0, bearAura - dt * 1.45);
    if (bannerTimer > 0) bannerTimer = Math.max(0, bannerTimer - dt);
    if (holdSfxCooldown > 0) holdSfxCooldown = Math.max(0, holdSfxCooldown - dt);
    if (dodgeCooldown > 0) dodgeCooldown = Math.max(0, dodgeCooldown - dt);

    if (modalMode !== 'none') {
      juice.update(dt);
      return;
    }

    const simDt = juice.consumeDt(dt);
    stepMarketTick(simDt, false);

    // Smoothly auto-fit visible Y-axis price scale at 60fps so candles always fill ~75% height!
    const startIdx = Math.max(0, candles.length - VISIBLE_CANDLES);
    let rawMin = Infinity;
    let rawMax = -Infinity;
    for (let i = startIdx; i < candles.length; i++) {
      if (candles[i].low < rawMin) rawMin = candles[i].low;
      if (candles[i].high > rawMax) rawMax = candles[i].high;
    }
    if (isHolding) {
      // Keep entryPrice in view unless it drifted super far (> 1.45x span) so candles stay big & dramatic
      const candleSpan = Math.max(currentPrice * 0.015, rawMax - rawMin);
      const clampedEntryLo = Math.max(rawMin - candleSpan * 0.48, entryPrice);
      const clampedEntryHi = Math.min(rawMax + candleSpan * 0.48, entryPrice);
      rawMin = Math.min(rawMin, clampedEntryLo);
      rawMax = Math.max(rawMax, clampedEntryHi);
    }
    const minSpan = currentPrice * 0.016;
    if (rawMax - rawMin < minSpan) {
      const mid = (rawMax + rawMin) * 0.5;
      rawMin = mid - minSpan * 0.5;
      rawMax = mid + minSpan * 0.5;
    }
    const pad = (rawMax - rawMin) * 0.16;
    const targetMin = Math.max(0.01, rawMin - pad);
    const targetMax = Math.max(targetMin + 0.5, rawMax + pad);
    const lerpRate = 1 - Math.exp(-13 * dt);
    displayMinP += (targetMin - displayMinP) * lerpRate;
    displayMaxP += (targetMax - displayMaxP) * lerpRate;

    // Live Holding Feedback (sparks, musical ticks, heartbeat, wealth milestones, margin-call check)
    if (isHolding) {
      holdTime += simDt;
      const pf = getLivePortfolio();
      checkWealthMilestone(pf.equity);

      if (pf.equity <= BUST_THRESHOLD) {
        triggerBust(pf.equity);
        juice.update(dt);
        return;
      }

      const stepPct = ((currentPrice / lastTickAnchorPrice) - 1) * 100;
      if (stepPct >= 0.82 && holdSfxCooldown <= 0) {
        lastTickAnchorPrice = currentPrice;
        holdSfxCooldown = 0.11;
        const pitchIdx = clamp(Math.floor((pf.tradePct + 3) * 0.45), 0, 9);
        audio.playCombo('coin', pitchIdx, 0.52);
        bullAura = Math.min(1.0, bullAura + 0.32);
        juice.burst(lastCometX, lastCometY, 5, [UP_RED, GOLD, GOLD_LIGHT], 165, 4.8);
      } else if (stepPct <= -0.82 && holdSfxCooldown <= 0) {
        lastTickAnchorPrice = currentPrice;
        holdSfxCooldown = 0.15;
        const heartRate = clamp(1.0 + Math.abs(pf.tradePct) * 0.016, 0.96, 1.42);
        audio.play('heartbeat', 0.65, heartRate);
        if (pf.tradePct < -10) {
          audio.play('crack', 0.34, 1.18);
        }
        bearAura = Math.min(1.0, bearAura + 0.32);
        juice.burst(lastCometX, lastCometY, 4, [DOWN_GREEN, DOWN_GREEN_BRIGHT], 135, 4.4);
      }
    }

    juice.update(dt);
  }

  function pointer(type, pt) {
    if (type === 'pointerdown') {
      audio.unlock();
      const m = getLayout(viewW, viewH);

      // 1. Handle Modal Buttons (Closing Report or Bust Modal)
      if (modalMode !== 'none') {
        if (resultBtns && hitRect(pt, resultBtns.btnRect)) {
          audio.play('win', 0.72);
          if (modalMode === 'bust') {
            resetGame();
          } else {
            // Resume endless trading keeping currentCash!
            modalMode = 'none';
            resultBtns = null;
          }
          return;
        }
        if (modalMode === 'report' && resultBtns && resultBtns.extraRect && hitRect(pt, resultBtns.extraRect)) {
          audio.play('pop', 0.75);
          resetGame();
          return;
        }
        return;
      }

      // 2. Top HUD Interactive Controls
      if (hitRect(pt, soundRect)) {
        audio.toggleMute();
        audio.play('click', 0.55);
        return;
      }
      if (hitRect(pt, cashOutRect)) {
        if (isHolding) executeSell(true);
        modalMode = 'report';
        audio.play('click', 0.72);
        return;
      }
      if (hitRect(pt, stockChipRect)) {
        switchStock((stockIdx + 1) % STOCKS.length);
        return;
      }

      // 3. Anywhere Else in Playfield -> Press & Hold = Full-Position BUY!
      executeBuy(pt.id);
      return;
    }

    if (type === 'pointerup' || type === 'pointercancel') {
      if (isHolding && (activePointerId === null || pt.id === activePointerId)) {
        executeSell(false);
      }
    }
  }

  function drawBackdrop(ctx, w, h, pf) {
    // Perspective cyber-financial floor grid
    ctx.save();
    const horizonY = h * 0.70;
    ctx.strokeStyle = '#1D4ED8';
    ctx.globalAlpha = 0.18;
    ctx.lineWidth = 1;
    for (let i = -4; i <= 4; i++) {
      ctx.beginPath();
      ctx.moveTo(w * 0.5 + i * 24, horizonY);
      ctx.lineTo(w * 0.5 + i * 96, h);
      ctx.stroke();
    }
    const scroll = (t * 0.28) % 0.25;
    for (let r = 0; r < 4; r++) {
      const p = r * 0.25 + scroll;
      const gy = horizonY + p * p * (h - horizonY);
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(w, gy);
      ctx.stroke();
    }

    // Subtle rising financial motes
    ctx.font = '800 12px "Arial Black", system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (let i = 0; i < AMBIENT_MOTES.length; i++) {
      const am = AMBIENT_MOTES[i];
      const mx = am.rx * w;
      const my = ((am.ry * h - t * am.sp) % h + h) % h;
      ctx.globalAlpha = 0.10;
      ctx.fillStyle = am.col;
      ctx.fillText(am.sym, mx, my);
    }
    ctx.restore();

    // Dynamic Atmospheric Border Glow (Crimson Bull / Emerald Bear / Royal Gold Wealth Prestige!)
    // Zero CanvasGradient — layered opaque hex strips with globalAlpha!
    let edgeColor = '#1E3A8A';
    let edgeAlpha = 0.08;
    const pulse = 0.5 + 0.5 * Math.sin(t * 8.5);

    if (isHolding) {
      if (pf.tradeDiff >= -0.004) {
        edgeColor = pf.equity >= 10000 ? GOLD : UP_RED;
        edgeAlpha = 0.15 + pulse * 0.12 + clamp(pf.tradePct * 0.007, 0, 0.18);
      } else {
        edgeColor = DOWN_GREEN;
        edgeAlpha = 0.15 + pulse * 0.11 + clamp(-pf.tradePct * 0.007, 0, 0.18);
      }
    } else if (bullAura > 0.05 || bearAura > 0.05) {
      edgeColor = bullAura >= bearAura ? UP_RED : DOWN_GREEN;
      edgeAlpha = Math.max(bullAura, bearAura) * 0.24;
    } else if (pf.equity >= 2000) {
      edgeColor = GOLD;
      edgeAlpha = pf.equity >= 10000 ? 0.16 : 0.10;
    }

    ctx.save();
    ctx.fillStyle = edgeColor;
    ctx.globalAlpha = clamp(edgeAlpha, 0.04, 0.34);
    ctx.fillRect(0, 0, 5, h);
    ctx.fillRect(w - 5, 0, 5, h);
    ctx.fillRect(0, 0, w, 4);
    ctx.fillRect(0, h - 4, w, 4);

    ctx.globalAlpha = clamp(edgeAlpha * 0.48, 0.02, 0.18);
    ctx.fillRect(0, 0, 16, h);
    ctx.fillRect(w - 16, 0, 16, h);
    ctx.restore();
  }

  function drawTopBarAndScoreboard(ctx, m, pf) {
    const stock = STOCKS[stockIdx];

    // 1. Top Row: Stock-Switcher Pill + Voluntary Closing Report Chip (📊收盘晒单) + Sound Button
    const sr = m.stockVisRect;
    ctx.save();
    ctx.fillStyle = '#0F172A';
    roundRectPath(ctx, sr.x, sr.y, sr.w, sr.h, 15);
    ctx.fill();
    ctx.fillStyle = '#1E293B';
    roundRectPath(ctx, sr.x, sr.y, sr.w, sr.h - 3, 15);
    ctx.fill();
    ctx.strokeStyle = stock.accent;
    ctx.lineWidth = 1.8;
    roundRectPath(ctx, sr.x, sr.y, sr.w, sr.h, 15);
    ctx.stroke();

    ctx.fillStyle = '#F8FAFC';
    ctx.font = '800 12.5px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`📈 ${stock.name} ${stock.code} ⟳切换`, sr.x + sr.w * 0.5, sr.y + sr.h * 0.5 + 0.5, sr.w - 10);
    ctx.restore();
    stockChipRect = { x: sr.x - 4, y: sr.y - 7, w: sr.w + 8, h: 44 };

    cashOutRect = drawCashOutChip(ctx, m.cashCx, m.topY, '📊收盘晒单', {
      w: m.cashW,
      h: 30,
      bg: '#1E293B',
      bgBottom: '#0F172A',
      border: GOLD,
      text: GOLD_LIGHT,
    });

    soundRect = drawSoundButton(ctx, m.soundX, m.topY, audio.muted);

    // 2. Hero Wealth & Return Scoreboard Panel
    const pr = m.panelRect;
    const isTotalProfit = pf.netProfit >= -0.004;
    const prestigeGold = pf.equity >= 2000;

    ctx.save();
    ctx.fillStyle = '#080F24';
    roundRectPath(ctx, pr.x, pr.y, pr.w, pr.h, 18);
    ctx.fill();

    ctx.fillStyle = '#0E1938';
    roundRectPath(ctx, pr.x + 3, pr.y + 3, pr.w - 6, 56, 15);
    ctx.fill();

    const panelBorderCol = prestigeGold
      ? GOLD
      : (isTotalProfit ? UP_RED : DOWN_GREEN);
    ctx.strokeStyle = panelBorderCol;
    ctx.lineWidth = prestigeGold || isHolding ? 2.4 : 1.9;
    roundRectPath(ctx, pr.x, pr.y, pr.w, pr.h, 18);
    ctx.stroke();

    // Micro header + Position State Pill
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#94A3B8';
    ctx.font = '700 10.5px "PingFang SC", system-ui, sans-serif';
    ctx.fillText('当前总资产 (娱乐模拟 · 本金¥1,000)', pr.x + 12, pr.y + 14, pr.w - 110);

    const posTagW = 84;
    const posTagH = 18;
    const posTagX = pr.x + pr.w - posTagW - 10;
    const posTagY = pr.y + 6;
    ctx.fillStyle = isHolding ? UP_RED_DARK : '#1E293B';
    roundRectPath(ctx, posTagX, posTagY, posTagW, posTagH, 9);
    ctx.fill();
    ctx.strokeStyle = isHolding ? GOLD : '#475569';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = isHolding ? GOLD_LIGHT : '#CBD5E1';
    ctx.font = '800 10px "PingFang SC", system-ui, sans-serif';
    ctx.fillText(isHolding ? '🔥 满仓持仓中' : '👀 空仓观望中', posTagX + posTagW * 0.5, posTagY + posTagH * 0.5 + 0.5);

    // Giant Bold Hero Total Assets Number: ¥1,000.00
    const popScale = 1 + Math.sin(assetPop * Math.PI) * 0.08 + (isHolding ? Math.sin(t * 11) * 0.012 : 0);
    ctx.save();
    ctx.translate(pr.x + pr.w * 0.5, pr.y + 42);
    ctx.scale(popScale, popScale);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 31px "Arial Black", "PingFang SC", system-ui, sans-serif';
    ctx.fillStyle = prestigeGold ? GOLD_LIGHT : (isTotalProfit ? '#FFFFFF' : DOWN_GREEN_BRIGHT);
    ctx.fillText(`¥${formatMoney(pf.equity)}`, 0, 0, pr.w - 24);
    ctx.restore();

    // Two Prominent Side-by-Side Neon Capsules: 收益金额 & 总收益率 (红涨绿跌!)
    const capGap = 8;
    const capW = (pr.w - 20 - capGap) * 0.5;
    const capH = 24;
    const capY = pr.y + 64;
    const cap1X = pr.x + 10;
    const cap2X = cap1X + capW + capGap;

    const capBg = isTotalProfit ? 'rgba(136, 19, 55, 0.76)' : 'rgba(6, 78, 59, 0.80)';
    const capBorder = isTotalProfit ? '#FF3B5C' : DOWN_GREEN;
    const capValCol = isTotalProfit ? '#FF6B81' : DOWN_GREEN;
    const capPctCol = isTotalProfit ? '#FDE047' : DOWN_GREEN;

    // Capsule 1: 收益金额
    ctx.fillStyle = capBg;
    roundRectPath(ctx, cap1X, capY, capW, capH, 12);
    ctx.fill();
    ctx.strokeStyle = capBorder;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = capValCol;
    ctx.font = '800 12px "PingFang SC", "Arial Black", system-ui, sans-serif';
    ctx.fillText(`收益金额 ${formatSignedMoney(pf.netProfit)}`, cap1X + capW * 0.5, capY + capH * 0.5 + 0.5, capW - 8);

    // Capsule 2: 总收益率
    ctx.fillStyle = capBg;
    roundRectPath(ctx, cap2X, capY, capW, capH, 12);
    ctx.fill();
    ctx.strokeStyle = capBorder;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = capPctCol;
    ctx.font = '800 12px "PingFang SC", "Arial Black", system-ui, sans-serif';
    ctx.fillText(`总收益率 ${formatSignedPct(pf.returnPct)}`, cap2X + capW * 0.5, capY + capH * 0.5 + 0.5, capW - 8);

    // Zeigarnik Wealth-Rank Ladder Bar inside bottom of Scoreboard
    const snap = getWealthSnapshot(pf.equity);
    const zbX = pr.x + 10;
    const zbY = pr.y + 93;
    const zbW = pr.w - 20;
    const zbH = 15;

    ctx.fillStyle = '#050A18';
    roundRectPath(ctx, zbX, zbY, zbW, zbH, 7.5);
    ctx.fill();

    const fillW = Math.max(14, (zbW - 3) * snap.ratio);
    ctx.fillStyle = snap.isUnderwater ? DOWN_GREEN_ALT : (snap.ratio >= 0.78 ? UP_RED : GOLD);
    roundRectPath(ctx, zbX + 1.5, zbY + 1.5, fillW, zbH - 3, 6);
    ctx.fill();

    // Scrim for crisp high-contrast rank text
    ctx.fillStyle = 'rgba(8, 15, 36, 0.56)';
    roundRectPath(ctx, zbX + 2, zbY + 2, zbW - 4, zbH - 4, 6);
    ctx.fill();

    ctx.strokeStyle = snap.isUnderwater ? 'rgba(0, 230, 118, 0.45)' : 'rgba(250, 204, 21, 0.50)';
    ctx.lineWidth = 1;
    roundRectPath(ctx, zbX, zbY, zbW, zbH, 7.5);
    ctx.stroke();

    ctx.fillStyle = '#FFFBEB';
    ctx.font = '800 10px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(snap.barText, zbX + zbW * 0.5, zbY + zbH * 0.5 + 0.5, zbW - 12);

    ctx.restore();
  }

  function drawNewsTicker(ctx, m) {
    const tr = m.tickerRect;
    const showBanner = bannerTimer > 0 && bannerText;
    const bgCol = showBanner ? bannerBg : '#070E22';
    const borderCol = showBanner ? bannerBorder : regime.color;
    const textCol = showBanner ? bannerColor : '#E2E8F0';
    const msg = showBanner ? bannerText : regime.ticker;

    ctx.save();
    ctx.fillStyle = bgCol;
    roundRectPath(ctx, tr.x, tr.y, tr.w, tr.h, 11);
    ctx.fill();
    ctx.strokeStyle = borderCol;
    ctx.lineWidth = showBanner ? 1.8 : 1.3;
    ctx.stroke();

    ctx.fillStyle = textCol;
    ctx.font = '800 11.5px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(msg, tr.x + tr.w * 0.5, tr.y + tr.h * 0.5 + 0.5, tr.w - 16);
    ctx.restore();
  }

  function drawCandlestickTerminal(ctx, m, pf) {
    const cr = m.chartRect;
    const stock = STOCKS[stockIdx];

    ctx.save();
    // Terminal outer frame
    ctx.fillStyle = '#060B1D';
    roundRectPath(ctx, cr.x, cr.y, cr.w, cr.h, 16);
    ctx.fill();

    // Top instrument bar inside chart
    ctx.fillStyle = '#0C1530';
    roundRectPath(ctx, cr.x + 2, cr.y + 2, cr.w - 4, 24, 14);
    ctx.fill();

    const activeFrameBorder = isHolding
      ? (pf.tradeDiff >= -0.004 ? UP_RED : DOWN_GREEN)
      : '#1E293B';
    ctx.strokeStyle = activeFrameBorder;
    ctx.lineWidth = isHolding ? 2.4 : 1.8;
    roundRectPath(ctx, cr.x, cr.y, cr.w, cr.h, 16);
    ctx.stroke();

    // Instrument quote readout on top-left & MA7 legend on top-right
    const stockPct = ((currentPrice / dayOpenPrice) - 1) * 100;
    const stockIsUp = stockPct >= -0.004;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#CBD5E1';
    ctx.font = '800 11px "PingFang SC", system-ui, sans-serif';
    ctx.fillText(`${stock.name} · ${stock.tag}`, cr.x + 10, cr.y + 14, cr.w * 0.56);

    ctx.textAlign = 'right';
    ctx.fillStyle = GOLD;
    ctx.font = '800 10.5px "PingFang SC", system-ui, sans-serif';
    ctx.fillText(`━ MA7均线  [${regime.name}]`, cr.x + cr.w - 10, cr.y + 14, cr.w * 0.42);

    // Live Level-2 Order-Flow Tug-of-War Meter (多头买盘 vs 空头抛压)
    const { drift: curDrift } = computeRegimeDriftAndSigma();
    const bullRatio = clamp(0.5 + (curDrift + tickMomentum * 0.35) * 1.35 + Math.sin(t * 6.5) * 0.03, 0.14, 0.88);
    const l2X = cr.x + 10;
    const l2Y = cr.y + 26;
    const l2W = cr.w - 20;
    const l2H = 4.5;
    const bullW = Math.round(l2W * bullRatio);
    ctx.fillStyle = DOWN_GREEN;
    roundRectPath(ctx, l2X, l2Y, l2W, l2H, 2.2);
    ctx.fill();
    ctx.fillStyle = UP_RED;
    roundRectPath(ctx, l2X, l2Y, Math.max(6, bullW), l2H, 2.2);
    ctx.fill();
    ctx.fillStyle = GOLD_LIGHT;
    ctx.fillRect(l2X + bullW - 1.5, l2Y - 1, 3, l2H + 2);

    // Sub-regions: Main Candlestick Plot (top ~79%) + Volume Sub-Chart (bottom ~17%)
    const axisW = 54;
    const plotL = cr.x + 8;
    const plotR = cr.x + cr.w - axisW;
    const mainT = cr.y + 36;
    const volH = Math.max(36, Math.round((cr.h - 36) * 0.17));
    const volB = cr.y + cr.h - 7;
    const volT = volB - volH;
    const mainB = volT - 10;
    const mainH = Math.max(80, mainB - mainT);

    // Right Price Axis column separator
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(plotR, cr.y + 26);
    ctx.lineTo(plotR, cr.y + cr.h - 4);
    ctx.moveTo(cr.x + 4, volT - 4);
    ctx.lineTo(cr.x + cr.w - 4, volT - 4);
    ctx.stroke();

    const loP = displayMinP;
    const hiP = Math.max(loP + 0.01, displayMaxP);
    const priceToY = (p) => clamp(mainB - ((p - loP) / (hiP - loP)) * mainH, mainT + 2, mainB - 2);

    // Horizontal Grid Lines + Right-Axis Y Price Scale
    ctx.font = '700 9.5px "Arial", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const gridSteps = 4;
    for (let g = 0; g <= gridSteps; g++) {
      const frac = g / gridSteps;
      const gy = mainT + mainH * frac;
      const gp = hiP - (hiP - loP) * frac;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.13)';
      ctx.beginPath();
      ctx.moveTo(plotL, gy);
      ctx.lineTo(plotR, gy);
      ctx.stroke();

      ctx.fillStyle = '#64748B';
      ctx.fillText(formatPrice(gp), plotR + 4, gy, axisW - 6);
    }

    // Volume label
    ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
    ctx.font = '700 9px "PingFang SC", system-ui, sans-serif';
    ctx.fillText('VOL 主力资金量能', plotL + 2, volT + 7);
    ctx.fillText(`${stockIsUp ? '+' : ''}${stockPct.toFixed(1)}%`, plotR + 4, volT + 10, axisW - 6);

    const lastCandle = candles[candles.length - 1];
    if (!lastCandle) {
      ctx.restore();
      return;
    }

    const scrollFrac = clamp(candleTimer / CANDLE_DURATION, 0, 1);
    const cometX = plotR - 9;
    const stepX = (cometX - (plotL + 6)) / (VISIBLE_CANDLES - 1);
    const bodyW = clamp(stepX * 0.66, 3.6, 8.2);
    const seqToX = (seq) => cometX - ((lastCandle.seq - seq) + scrollFrac) * stepX;

    // Scrolling subtle vertical time-grid lines every 8 candles
    const startIdx = Math.max(0, candles.length - VISIBLE_CANDLES - 2);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.09)';
    ctx.lineWidth = 1;
    for (let i = startIdx; i < candles.length; i++) {
      const c = candles[i];
      if (c.seq % 8 === 0) {
        const gx = seqToX(c.seq);
        if (gx >= plotL && gx <= plotR) {
          ctx.beginPath();
          ctx.moveTo(gx, mainT);
          ctx.lineTo(gx, volB);
          ctx.stroke();
        }
      }
    }

    // Find max volume in visible window for auto-normalized volume bars
    let maxVol = 0.35;
    for (let i = startIdx; i < candles.length; i++) {
      if (candles[i].volume > maxVol) maxVol = candles[i].volume;
    }

    // 1. Translucent Price Mountain Ribbon under close curve (zero CanvasGradient!)
    const firstVis = candles[Math.max(0, candles.length - VISIBLE_CANDLES)];
    const windowBull = currentPrice >= (firstVis ? firstVis.open : dayOpenPrice);
    ctx.save();
    ctx.fillStyle = windowBull ? UP_RED : DOWN_GREEN;
    ctx.globalAlpha = 0.085;
    ctx.beginPath();
    let polyStarted = false;
    let firstPolyX = plotL;
    for (let i = startIdx; i < candles.length; i++) {
      const cxC = seqToX(candles[i].seq);
      if (cxC < plotL) continue;
      const cyC = priceToY(candles[i].close);
      if (!polyStarted) {
        firstPolyX = cxC;
        ctx.moveTo(cxC, cyC);
        polyStarted = true;
      } else {
        ctx.lineTo(cxC, cyC);
      }
    }
    const yNow = priceToY(currentPrice);
    if (polyStarted) {
      ctx.lineTo(cometX, yNow);
      ctx.lineTo(cometX, mainB);
      ctx.lineTo(firstPolyX, mainB);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // 2. While Holding: Shaded Live Profit/Loss Zone Rectangle & Buy Cost Line!
    if (isHolding) {
      const yEntry = priceToY(entryPrice);
      const winHold = currentPrice >= entryPrice;
      const zoneCol = winHold ? UP_RED : DOWN_GREEN;
      const xEntryRaw = seqToX(entrySeq);
      const xEntryClamped = clamp(xEntryRaw, plotL, cometX);
      const topZ = Math.min(yEntry, yNow);
      const hZ = Math.max(2, Math.abs(yNow - yEntry));

      // Full-width subtle band
      ctx.save();
      ctx.fillStyle = zoneCol;
      ctx.globalAlpha = 0.09;
      ctx.fillRect(plotL, topZ, plotR - plotL, hZ);

      // Active holding box between entry candle & live comet
      ctx.globalAlpha = 0.22;
      ctx.fillRect(xEntryClamped, topZ, Math.max(3, cometX - xEntryClamped), hZ);
      ctx.restore();

      // Locked horizontal Buy Cost Line (买入成本线 BUY @ XX.XX)
      ctx.save();
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 1.7;
      drawDashedSegment(ctx, plotL, yEntry, plotR, yEntry, 6, 4);

      // Entry B dot
      ctx.fillStyle = GOLD;
      ctx.beginPath();
      ctx.arc(xEntryClamped, yEntry, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Cost tag on left + right-axis cost tag
      const costLabelY = clamp(yEntry, mainT + 10, mainB - 10);
      drawBadge(ctx, plotL + 54, costLabelY, `买入成本 @${formatPrice(entryPrice)}`, {
        bg: 'rgba(15, 23, 42, 0.92)',
        color: GOLD_LIGHT,
        border: GOLD,
        fontSize: 10,
        padX: 7,
        h: 18,
        maxWidth: 106,
      });
    }

    // 3. Render 38 Glowing Japanese Candlesticks & Volume Bars (红涨绿跌!)
    for (let i = startIdx; i < candles.length; i++) {
      const c = candles[i];
      const cxC = seqToX(c.seq);
      if (cxC < plotL + bodyW * 0.45 || cxC > plotR - 1) continue;

      // Smooth fade near left edge without canvas clipping
      const edgeFade = clamp((cxC - plotL) / 16, 0.25, 1);
      const isUp = c.close >= c.open;
      const col = isUp ? UP_RED : DOWN_GREEN;
      const hiCol = isUp ? UP_RED_BRIGHT : DOWN_GREEN_BRIGHT;

      const yHigh = priceToY(c.high);
      const yLow = priceToY(c.low);
      const yOpen = priceToY(c.open);
      const yClose = priceToY(c.close);
      const bodyTop = Math.min(yOpen, yClose);
      const bodyH = Math.max(2.2, Math.abs(yClose - yOpen));

      ctx.save();
      ctx.globalAlpha = edgeFade;

      // Active rightmost candle neon aura
      if (i === candles.length - 1) {
        ctx.save();
        ctx.globalAlpha = 0.24;
        ctx.fillStyle = col;
        ctx.fillRect(cxC - bodyW * 0.9, bodyTop - 2, bodyW * 1.8, bodyH + 4);
        ctx.restore();
      }

      // Upper & lower wicks
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cxC, yHigh);
      ctx.lineTo(cxC, yLow);
      ctx.stroke();

      // Candle solid body
      ctx.fillStyle = col;
      ctx.fillRect(cxC - bodyW * 0.5, bodyTop, bodyW, bodyH);

      // Hot inner core highlight on strong momentum candles
      if (bodyH > 6.5) {
        ctx.fillStyle = hiCol;
        ctx.fillRect(cxC - bodyW * 0.24, bodyTop + 1.2, bodyW * 0.48, Math.max(2, bodyH - 2.4));
      }

      // Volume Sub-Chart Bar (主力资金量能柱)
      const normV = clamp(c.volume / maxVol, 0.08, 1);
      const barH = Math.max(2.5, (volH - 9) * normV);
      ctx.globalAlpha = edgeFade * 0.78;
      ctx.fillStyle = col;
      ctx.fillRect(cxC - bodyW * 0.46, volB - barH, bodyW * 0.92, barH);

      ctx.restore();
    }

    // 4. Smooth Golden MA7 Moving Average Curve
    ctx.save();
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    let maStarted = false;
    for (let i = startIdx; i < candles.length; i++) {
      const cxC = seqToX(candles[i].seq);
      if (cxC < plotL + 3 || cxC > plotR) continue;
      let sum = 0;
      let count = 0;
      for (let k = Math.max(0, i - 6); k <= i; k++) {
        sum += candles[k].close;
        count++;
      }
      const maY = priceToY(sum / count);
      if (!maStarted) {
        ctx.moveTo(cxC, maY);
        maStarted = true;
      } else {
        ctx.lineTo(cxC, maY);
      }
    }
    if (maStarted) ctx.stroke();
    ctx.restore();

    // 5. Permanent Scrolling 买 B -> 卖 S Trade Connectors & P&L Tags!
    for (let i = 0; i < tradeMarkers.length; i++) {
      const tm = tradeMarkers[i];
      const xExit = seqToX(tm.exitSeq);
      if (xExit < plotL + 10) continue; // Scrolled completely off left edge
      const xEntry = clamp(seqToX(tm.entrySeq), plotL + 6, plotR - 4);
      const yEntry = priceToY(tm.entryPrice);
      const yExit = priceToY(tm.exitPrice);
      const isWin = tm.diff >= -0.004;
      const tCol = isWin ? UP_RED_ALT : DOWN_GREEN;

      ctx.save();
      ctx.strokeStyle = isWin ? GOLD : DOWN_GREEN;
      ctx.lineWidth = 1.6;
      drawDashedSegment(ctx, xEntry, yEntry, xExit, yExit, 4, 3);

      // Entry 'B' badge
      if (seqToX(tm.entrySeq) >= plotL + 6) {
        ctx.fillStyle = '#1E293B';
        ctx.beginPath();
        ctx.arc(xEntry, yEntry, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = GOLD;
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.fillStyle = GOLD_LIGHT;
        ctx.font = '900 8.5px "Arial Black", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('B', xEntry, yEntry + 0.5);
      }

      // Exit 'S' badge
      ctx.fillStyle = isWin ? UP_RED_DARK : DOWN_GREEN_DARK;
      ctx.beginPath();
      ctx.arc(xExit, yExit, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isWin ? GOLD_LIGHT : DOWN_GREEN_BRIGHT;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '900 8.5px "Arial Black", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('S', xExit, yExit + 0.5);

      // Floating P&L pill tag (+¥245 or -¥118)
      const tagStr = `${isWin ? '+' : '-'}¥${Math.round(Math.abs(tm.diff))}`;
      const tagX = clamp(xExit, plotL + 28, plotR - 28);
      const tagY = yExit > mainT + 28 ? yExit - 16 : yExit + 16;
      ctx.fillStyle = isWin ? 'rgba(159, 18, 57, 0.92)' : 'rgba(6, 78, 59, 0.92)';
      roundRectPath(ctx, tagX - 24, tagY - 8, 48, 16, 8);
      ctx.fill();
      ctx.strokeStyle = tCol;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = isWin ? GOLD_LIGHT : DOWN_GREEN_BRIGHT;
      ctx.font = '800 9.5px "Arial Black", "PingFang SC", system-ui, sans-serif';
      ctx.fillText(tagStr, tagX, tagY + 0.5, 44);
      ctx.restore();
    }

    // 6. Blazing Laser Price Crosshair + Glowing Right-Axis Price Tag + Comet Head
    const activeUp = lastCandle.close >= lastCandle.open;
    const laserCol = activeUp ? UP_RED : DOWN_GREEN;
    const lastCx = seqToX(lastCandle.seq);

    ctx.save();
    ctx.strokeStyle = laserCol;
    ctx.globalAlpha = 0.72;
    ctx.lineWidth = 1.3;
    drawDashedSegment(ctx, plotL, yNow, plotR, yNow, 5, 4);

    // Seamless sub-candle live laser bridge from gliding active candle to pinned cometX
    if (cometX > lastCx) {
      ctx.globalAlpha = 1;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(lastCx, yNow);
      ctx.lineTo(cometX, yNow);
      ctx.stroke();
    }
    ctx.restore();

    // Multi-layered pulsing comet head (layered alpha rings)
    lastCometX = cometX;
    lastCometY = yNow;
    const pulseR = 8 + Math.sin(t * 10) * 2.8 + (isHolding ? 2.5 : 0);
    ctx.save();
    ctx.fillStyle = laserCol;
    ctx.globalAlpha = 0.24;
    ctx.beginPath();
    ctx.arc(cometX, yNow, pulseR + 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.62;
    ctx.beginPath();
    ctx.arc(cometX, yNow, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(cometX, yNow, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Right-axis glowing live price tag
    const tagY = clamp(yNow, mainT + 10, mainB - 10);
    ctx.save();
    ctx.fillStyle = laserCol;
    roundRectPath(ctx, plotR + 2, tagY - 9.5, axisW - 4, 19, 5);
    ctx.fill();
    ctx.fillStyle = activeUp ? '#FFFFFF' : '#042F2E';
    ctx.font = '900 10.5px "Arial Black", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(formatPrice(currentPrice), plotR + axisW * 0.5, tagY + 0.5, axisW - 6);
    ctx.restore();

    // 7. Giant Holographic Floating Holding P&L HUD right on Chart while Holding!
    if (isHolding) {
      const winHold = pf.tradeDiff >= -0.004;
      const hudY = yNow < mainT + mainH * 0.42 ? mainB - 24 : mainT + 22;
      const hudCx = plotL + (plotR - plotL) * 0.5;
      const hudLabel = `${winHold ? '🔥 持仓浮盈' : '💧 持仓浮亏'} ${formatSignedPct(pf.tradePct)} (${formatSignedMoney(pf.tradeDiff)})`;
      drawBadge(ctx, hudCx, hudY, hudLabel, {
        bg: winHold ? 'rgba(136, 19, 55, 0.92)' : 'rgba(6, 78, 59, 0.92)',
        color: winHold ? GOLD_LIGHT : DOWN_GREEN_BRIGHT,
        border: winHold ? GOLD : DOWN_GREEN,
        fontSize: 13.5,
        padX: 13,
        h: 28,
        maxWidth: plotR - plotL - 12,
      });
    }

    ctx.restore();
  }

  function getEggyMoodSpec(returnPct) {
    if (returnPct < -15) {
      return {
        eggyId: 'red',
        pose: 'angry',
        tier: 'panic',
        status: isHolding ? '🍜 深套死扛中... 求求主力拉一把!' : '🍜 关灯吃面中... 盯准大阳线翻盘!',
        border: DOWN_GREEN,
      };
    }
    if (returnPct < 15) {
      return {
        eggyId: 'blue',
        pose: isHolding ? 'pose' : 'look',
        tier: 'focus',
        status: isHolding ? '👀 满仓博弈中 · 赚钱松手即落袋!' : '👀 空仓盯盘中 · 看准红柱按住买!',
        border: '#38BDF8',
      };
    }
    if (returnPct < 100) {
      return {
        eggyId: 'black',
        pose: 'pose',
        tier: 'cool',
        status: isHolding ? '🕶️ 游资锁仓让利润奔跑!' : '🕶️ 游资操盘手 · 波段吃肉稳准狠!',
        border: UP_RED,
      };
    }
    return {
      eggyId: 'yellow',
      pose: 'pose',
      tier: 'king',
      status: '👑 大A股神资产翻倍! 剑指宇宙财神皇!',
      border: GOLD,
    };
  }

  function drawCockpitAndHoldDeck(ctx, m, pf) {
    const ckr = m.cockpitRect;
    const mood = getEggyMoodSpec(pf.returnPct);
    const winRate = tradeCount > 0 ? Math.round((winCount / tradeCount) * 100) : 0;

    // 1. Expressive Eggy Trader Cockpit Strip
    ctx.save();
    ctx.fillStyle = '#091128';
    roundRectPath(ctx, ckr.x, ckr.y, ckr.w, ckr.h, 15);
    ctx.fill();
    ctx.strokeStyle = mood.border;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    const eggyX = ckr.x + 32;
    const jitterX = mood.tier === 'panic' ? Math.sin(t * 36) * 1.6 : 0;
    const bobY = Math.sin(t * (isHolding ? 9 : 3.6)) * (isHolding ? 3.2 : 2.0);
    const eggyY = ckr.y + ckr.h * 0.52 + bobY;

    drawSprite(ctx, assets.getEggy(mood.eggyId, mood.pose), eggyX + jitterX, eggyY, 54, 52, {
      scaleX: isHolding ? 1.05 : 1.0,
      scaleY: isHolding ? 0.96 : 1.0,
      shadow: true,
    });

    // Mood-specific Eggy props & accessories
    if (mood.tier === 'panic') {
      drawNoodleBowl(ctx, eggyX + 22, eggyY + 12, t);
    } else if (mood.tier === 'focus') {
      drawSprite(ctx, assets.getProp('prop_headphones'), eggyX + jitterX, eggyY - 7, 46, 46);
    } else if (mood.tier === 'cool') {
      drawCoolShades(ctx, eggyX, eggyY - 6, 0.72);
    } else if (mood.tier === 'king') {
      drawGoldenCrown(ctx, eggyX, eggyY - 24, 0.78);
      drawSprite(ctx, assets.getProp('prop_fish'), eggyX + 24, eggyY - 2, 36, 36, {
        rot: -0.35 + Math.sin(t * 10) * 0.25,
      });
    }

    // Cockpit Trader Status & Win-Rate Stats
    const textLeft = ckr.x + 66;
    const textMaxW = Math.max(110, ckr.w - 74);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = mood.tier === 'king' ? GOLD_LIGHT : '#F8FAFC';
    ctx.font = '800 12px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
    ctx.fillText(mood.status, textLeft, ckr.y + 19, textMaxW);

    ctx.fillStyle = '#94A3B8';
    ctx.font = '700 10.5px "PingFang SC", system-ui, sans-serif';
    const dodgeNote = dodgedCount > 0 ? ` · 躲暴跌${dodgedCount}次` : '';
    ctx.fillText(
      `已交易 ${tradeCount} 笔 · 胜率 ${winRate}% · 最高 ¥${formatMoney(peakEquity)}${dodgeNote}`,
      textLeft,
      ckr.y + 39,
      textMaxW
    );
    ctx.restore();

    // 2. Giant Ergonomic Hold-to-Buy / Release-to-Sell 3D Action Pad
    holdBtnRect = m.btnRect;
    if (isHolding) {
      // Expanding electric pulse rings around button while holding!
      const ringPhase = (t * 2.2) % 1;
      ctx.save();
      ctx.strokeStyle = pf.tradeDiff >= -0.004 ? GOLD : DOWN_GREEN;
      ctx.globalAlpha = (1 - ringPhase) * 0.65;
      ctx.lineWidth = 2.5;
      const padExpand = ringPhase * 10;
      roundRectPath(
        ctx,
        holdBtnRect.x - padExpand,
        holdBtnRect.y - padExpand * 0.5,
        holdBtnRect.w + padExpand * 2,
        holdBtnRect.h + padExpand,
        30
      );
      ctx.stroke();
      ctx.restore();

      const holdWin = pf.tradeDiff >= -0.004;
      drawPillButton(ctx, holdBtnRect, '🔥 持仓狂飙中 · 松开立即卖出!', {
        bg: holdWin ? GOLD : DOWN_GREEN,
        bgBottom: holdWin ? '#D97706' : '#059669',
        border: '#FFFFFF',
        text: '#111827',
        fontSize: 18,
        pressed: true,
        subLabel: `本笔 ${formatSignedMoney(pf.tradeDiff)} (${formatSignedPct(pf.tradePct)}) · 松手落袋`,
      });
    } else {
      drawPillButton(ctx, holdBtnRect, '👇 按住不放 = 满仓买入', {
        bg: UP_RED,
        bgBottom: '#BE123C',
        border: GOLD_LIGHT,
        text: '#FFFFFF',
        fontSize: 19,
        shimmer: t,
        subLabel: '松手即卖出 · 不限时自由操盘 (全屏任意处可按住)',
      });

      if (!hasTradedOnce && modalMode === 'none') {
        drawFeedFingerCue(
          ctx,
          holdBtnRect.x + holdBtnRect.w * 0.78,
          holdBtnRect.y + 12,
          t,
          '按住买入 · 松开卖出!'
        );
      }
    }
  }

  function drawModalOverlay(ctx, w, h) {
    if (modalMode === 'none') {
      resultBtns = null;
      return;
    }

    const netProfit = currentCash - INITIAL_CASH;
    const returnPct = ((currentCash - INITIAL_CASH) / INITIAL_CASH) * 100;
    const winRate = tradeCount > 0 ? Math.round((winCount / tradeCount) * 100) : 0;
    const snap = getWealthSnapshot(currentCash);
    const mood = getEggyMoodSpec(returnPct);

    if (modalMode === 'bust') {
      resultBtns = drawResultCard(ctx, w, h, {
        title: '💥 爆仓天台见!',
        scoreText: `总资产 ¥${formatMoney(currentCash)}`,
        badge: `净收益 ${formatSignedMoney(netProfit)} (${formatSignedPct(returnPct)})`,
        subtitle: `交易 ${tradeCount} 笔 · 最高冲至 ¥${formatMoney(peakEquity)} · 大A专治各种不服!`,
        img: assets.getEggy('red', 'angry'),
        accent: DOWN_GREEN,
        btnLabel: '1000块东山再起',
      });
      return;
    }

    resultBtns = drawResultCard(ctx, w, h, {
      title: '大A操盘收益战报',
      scoreText: `总资产 ¥${formatMoney(currentCash)}`,
      badge: `净收益 ${formatSignedMoney(netProfit)} (${formatSignedPct(returnPct)})`,
      subtitle: `交易 ${tradeCount} 笔 · 胜率 ${winRate}% · 称号【${snap.title}】`,
      img: assets.getEggy(mood.eggyId, mood.pose),
      accent: netProfit >= -0.004 ? GOLD : DOWN_GREEN,
      btnLabel: '继续接着炒 (保留资金)',
      extraBtnLabel: '重置1000块新开局',
    });
  }

  function draw(ctx, w, h) {
    // Strictly start draw(ctx, w, h) with drawCachedBg!
    drawCachedBg(ctx, w, h, '#050816', '#0A1026', '#09152E');

    viewW = w;
    viewH = h;
    const m = getLayout(w, h);
    const pf = getLivePortfolio();

    // 1. Obsidian Cyber-Financial Grid & Dynamic Bull/Bear/Gold Aura
    drawBackdrop(ctx, w, h, pf);

    ctx.save();
    juice.applyShake(ctx, w, h);

    // 2. Top Controls & Hero Wealth / Return Scoreboard
    drawTopBarAndScoreboard(ctx, m, pf);

    // 3. Breaking A-Share Market Regime / Trade Callout Ticker
    drawNewsTicker(ctx, m);

    // 4. Centerpiece Full-Width 60fps Neon Candlestick Chart + MA7 + Volume
    drawCandlestickTerminal(ctx, m, pf);

    // 5. Eggy Trader Cockpit + Giant Tactile Hold-to-Buy Action Pad
    drawCockpitAndHoldDeck(ctx, m, pf);

    ctx.restore();

    // 6. Particles, Rings, Slashes & Floating Profit/Loss Callouts
    juice.draw(ctx);

    // 7. Voluntary Closing Report (📊收盘晒单) or Liquidation Modal (💥爆仓天台见)
    drawModalOverlay(ctx, w, h);
  }

  function cancel() {
    if (isHolding) {
      executeSell(false);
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
    cancel,
  };
}
