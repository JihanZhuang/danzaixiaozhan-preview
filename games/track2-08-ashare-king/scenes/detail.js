import { createAudio } from '../../../shared/audio.js';
import { createAssetBank } from '../../../shared/assets.js';
import {
  createJuice,
  drawBadge,
  drawCachedBg,
  drawPillButton,
  drawSprite,
  fillFittedText,
  hitRect,
  roundRectPath,
} from '../../../shared/canvas-ui.js';

// Authentic Chinese A-Share Color System (红涨绿跌)
const UP_RED = '#FF2E4D';
const UP_RED_BRIGHT = '#FF758F';
const UP_RED_DEEP = '#BE123C';
const DOWN_GREEN = '#00E676';
const DOWN_GREEN_BRIGHT = '#6EE7B7';
const DOWN_GREEN_DEEP = '#059669';
const GOLD = '#FACC15';
const GOLD_LIGHT = '#FEF08A';
const AMBER = '#FBBF24';
const MA10_CYAN = '#38BDF8';

const STOCK_NAME = '易中天';
const INITIAL_CAPITAL = 1000.0;
const LOT_AMOUNT = 1000.0;
const DAY_MINUTES = 240; // 09:30-11:30 (120m) + 13:00-15:00 (120m)
const TICK_MINUTES = 2; // 120 ticks per full trading day
// ~26.4s per full day at 1x, ~13.2s at 2x; discrete quote updates keep digits crisp without 60Hz rolling blur
const TICK_INTERVAL_1X = 0.22;
const TICK_INTERVAL_2X = 0.11;
const PRE_HISTORY_DAYS = 22;
const MAX_DAILY_CANDLES = 44;

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function randn() {
  return ((Math.random() + Math.random() + Math.random()) - 1.5) * 1.633;
}

function smoothstep(x) {
  const c = clamp(x, 0, 1);
  return c * c * (3 - 2 * c);
}

function vibrateLight() {
  try {
    if (typeof dy !== 'undefined' && typeof dy.vibrateShort === 'function') {
      dy.vibrateShort({});
    }
  } catch (_) {}
}

function formatAbsMoney(val) {
  const safeVal = Math.max(0, Number.isFinite(val) ? Math.abs(val) : 0);
  if (safeVal >= 10000000) {
    return `${(safeVal / 10000).toFixed(2)}万`;
  }
  const fixed = safeVal.toFixed(2);
  const parts = fixed.split('.');
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${parts[0]}.${parts[1]}`;
}

function formatAssetMoney(val) {
  const num = Number.isFinite(val) ? val : 0;
  return num < -0.004 ? `-¥${formatAbsMoney(num)}` : `¥${formatAbsMoney(num)}`;
}

function formatSignedMoney(diff) {
  const num = Number.isFinite(diff) ? diff : 0;
  const sign = num >= -0.004 ? '+' : '-';
  return `${sign}¥${formatAbsMoney(num)}`;
}

function formatCompactYuan(val) {
  const a = Math.abs(val);
  if (a >= 100000) return `${(val / 10000).toFixed(1)}万`;
  return Math.round(val).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function formatSignedCompactYuan(val) {
  const num = Number.isFinite(val) ? val : 0;
  const sign = num >= -0.49 ? '+' : '-';
  const abs = Math.abs(num);
  if (abs < 100) return `${sign}¥${abs.toFixed(1)}`;
  return `${sign}¥${formatCompactYuan(abs)}`;
}

function formatPrice(p) {
  return p >= 10 ? p.toFixed(2) : p.toFixed(3);
}

function formatSignedPct(pct) {
  const num = Number.isFinite(pct) ? pct : 0;
  const sign = num >= -0.004 ? '+' : '';
  return `${sign}${num.toFixed(2)}%`;
}

function minuteToClock(min) {
  const m = clamp(Math.floor(min), 0, DAY_MINUTES);
  if (m <= 120) {
    const total = 9 * 60 + 30 + m;
    return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
  }
  const total = 13 * 60 + (m - 120);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

function drawDashedSegment(ctx, x0, y0, x1, y1, dash = 5, gap = 4) {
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

// Draw a two-tone label + value inline (e.g. "总资产 " in slate + "¥1,024.50" in bold white/red/green)
function drawTwoToneMetric(ctx, label, value, x, y, maxWidth, fontSize, labelColor, valueColor, align = 'left') {
  const family = '"PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
  let sz = fontSize;
  let lw = 0;
  let vw = 0;
  while (sz > 8.2) {
    ctx.font = `700 ${sz}px ${family}`;
    lw = ctx.measureText(label).width;
    ctx.font = `900 ${sz}px "Arial Black", ${family}`;
    vw = ctx.measureText(value).width;
    if (maxWidth <= 0 || lw + vw <= maxWidth) break;
    sz -= 0.6;
  }
  const totalW = lw + vw;
  let startX = x;
  if (align === 'center') startX = x - totalW * 0.5;
  else if (align === 'right') startX = x - totalW;

  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${sz}px ${family}`;
  ctx.fillStyle = labelColor;
  ctx.fillText(label, startX, y);

  ctx.font = `900 ${sz}px "Arial Black", ${family}`;
  ctx.fillStyle = valueColor;
  ctx.fillText(value, startX + lw, y);
  ctx.restore();
}

function drawShareVectorIcon(ctx, cx, cy, size, color) {
  const s = size * 0.5;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.0;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.beginPath();
  ctx.moveTo(cx - s * 0.85, cy - s * 0.05);
  ctx.lineTo(cx - s * 0.85, cy + s * 0.72);
  ctx.quadraticCurveTo(cx - s * 0.85, cy + s, cx - s * 0.55, cy + s);
  ctx.lineTo(cx + s * 0.55, cy + s);
  ctx.quadraticCurveTo(cx + s * 0.85, cy + s, cx + s * 0.85, cy + s * 0.72);
  ctx.lineTo(cx + s * 0.85, cy - s * 0.05);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(cx, cy + s * 0.35);
  ctx.lineTo(cx, cy - s * 0.88);
  ctx.moveTo(cx - s * 0.44, cy - s * 0.42);
  ctx.lineTo(cx, cy - s * 0.88);
  ctx.lineTo(cx + s * 0.44, cy - s * 0.42);
  ctx.stroke();
  ctx.restore();
}

function drawTrendVectorIcon(ctx, cx, cy, size, color) {
  const s = size * 0.5;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.9, cy + s * 0.65);
  ctx.lineTo(cx - s * 0.25, cy + s * 0.05);
  ctx.lineTo(cx + s * 0.18, cy + s * 0.38);
  ctx.lineTo(cx + s * 0.88, cy - s * 0.58);
  ctx.moveTo(cx + s * 0.36, cy - s * 0.58);
  ctx.lineTo(cx + s * 0.88, cy - s * 0.58);
  ctx.lineTo(cx + s * 0.88, cy - s * 0.06);
  ctx.stroke();
  ctx.restore();
}

function drawMatteDisabledPill(ctx, rect, label, subLabel = '', fontSize = 17, radius = 22) {
  ctx.save();
  ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
  roundRectPath(ctx, rect.x, rect.y, rect.w, rect.h, radius);
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.24)';
  ctx.lineWidth = 1.4;
  roundRectPath(ctx, rect.x, rect.y, rect.w, rect.h, radius);
  ctx.stroke();

  const midX = rect.x + rect.w * 0.5;
  const maxW = Math.max(36, rect.w - 20);
  if (subLabel) {
    fillFittedText(ctx, label, midX, rect.y + rect.h * 0.38, maxW, fontSize, {
      weight: 800,
      color: '#94A3B8',
      minSize: 11,
    });
    fillFittedText(ctx, subLabel, midX, rect.y + rect.h * 0.73, maxW, Math.max(9.5, fontSize - 4.5), {
      weight: 700,
      color: '#64748B',
      minSize: 8.8,
    });
  } else {
    fillFittedText(ctx, label, midX, rect.y + rect.h * 0.51, maxW, fontSize, {
      weight: 800,
      color: '#94A3B8',
      minSize: 11,
    });
  }
  ctx.restore();
}

function getRankTitle(pf, opCount) {
  if (pf.equity < -0.004) return { label: '★ 负资产狠人 · 绝地融资王', bg: 'rgba(0, 230, 118, 0.16)', border: DOWN_GREEN, color: DOWN_GREEN_BRIGHT };
  if (opCount === 0) return { label: '● 佛系空仓观望蛋', bg: 'rgba(148, 163, 184, 0.18)', border: '#64748B', color: '#CBD5E1' };
  if (pf.returnPct >= 100) return { label: '★ 易中天翻倍股神', bg: 'rgba(250, 204, 21, 0.22)', border: GOLD, color: GOLD_LIGHT };
  if (pf.returnPct >= 30) return { label: '★ 大A短线战神', bg: 'rgba(255, 46, 77, 0.22)', border: UP_RED_BRIGHT, color: GOLD_LIGHT };
  if (pf.netProfit > 0.004) return { label: '▲ 易中天稳健赢家', bg: 'rgba(255, 46, 77, 0.16)', border: UP_RED, color: UP_RED_BRIGHT };
  if (pf.returnPct <= -30) return { label: '▼ 倔强满仓老股民', bg: 'rgba(0, 230, 118, 0.16)', border: DOWN_GREEN, color: DOWN_GREEN_BRIGHT };
  return { label: '◆ 大A实盘冲浪蛋', bg: 'rgba(56, 189, 248, 0.16)', border: MA10_CYAN, color: '#BAE6FD' };
}

export function createDetail(progress, bridge) {
  const audio = progress.audio || (progress.audio = createAudio('../../shared/sfx/'));
  const assets = progress.assets || (progress.assets = createAssetBank('../../shared/assets/'));
  const juice = createJuice();

  assets.preload([
    ['eggies', 'yellow_pose'],
    ['eggies', 'yellow_look'],
    ['eggies', 'yellow_walk'],
    ['eggies', 'red_cheer'],
    ['eggies', 'red_wave'],
    ['eggies', 'red_angry'],
    ['eggies', 'red_run1'],
    ['eggies', 'red_run2'],
    ['eggies', 'red_run3'],
    ['eggies', 'blue_sit'],
    ['eggies', 'blue_look'],
    ['eggies', 'green_sleep'],
    ['eggies', 'green_happy'],
    ['eggies', 'pink_pose'],
    ['eggies', 'pink_look'],
    ['eggies', 'black_sit'],
  ]);

  let viewW = 390;
  let viewH = 844;
  let t = 0;
  let lastLayout = null;

  let speedMult = 1; // 1x (~26.4s/day) | 2x (~13.2s/day)

  // Portfolio & Session Stats
  let cash = INITIAL_CAPITAL;
  let shares = 0;
  let costBasisTotal = 0;
  let opCount = 0;
  let playedDays = 1;
  let shareOpen = false;
  let posPop = 0; // Pop animation on 持仓市值 when buying/selling
  let pnlPop = 0; // Pop animation on 持仓浮盈 / 总盈亏 when closing position
  let eggyBounce = 0;
  let shockTimer = 0;
  let tickFlash = 0;
  let edgePulse = { color: UP_RED, alpha: 0 };
  let bestMilestone = 0;
  let hitLimitUpToday = false;
  let hitLimitDownToday = false;

  // Dynamic Curve-Surfing Eggy Action State
  let curveAction = { mode: 'idle', timer: 0, maxTimer: 1.0, text: '', color: GOLD_LIGHT };

  // Real press-hold button states
  let heldBtn = null;
  const btnPress = { buy1k: 0, sell1k: 0, buyAll: 0, sellAll: 0, share: 0 };

  // Non-blocking Chart Banner Toast (renders cleanly inside upper Intraday chart — NEVER hides header metrics!)
  let chartBanner = { text: '', color: GOLD_LIGHT, bg: 'rgba(15, 23, 42, 0.90)', border: GOLD, timer: 0, maxTimer: 1.7 };
  const chartPopups = [];

  // Interactive Chart Scrubbing (Detail safe-zone touch & drag)
  const scrub = { active: false, pane: null, x: 0, pointerId: -1 };

  // Historical Daily Candlesticks
  const dailyCandles = [];

  // Live Trading Day Intraday State
  let dayMinute = 0;
  let closeHoldTimer = 0;
  let prevClose = 24.0;
  let limitUp = 26.4;
  let limitDown = 21.6;
  let todayOpen = 24.0;
  let todayHigh = 24.0;
  let todayLow = 24.0;
  let todayVol = 0;
  let todayHasBuy = false;
  let todayHasSell = false;

  let prevQuotePrice = 24.0;
  let quotePrice = 24.0;
  let animPrice = 24.0;
  let prevQuoteMin = 0;
  let quoteMin = 0;
  let animMin = 0;
  let currentVwap = 24.0;
  let cumPV = 0;
  let cumVol = 0;
  let tickTimer = 0;

  // Macro Multi-Day Trend + Intraday Wave Regime
  let macroBias = 0;
  let macroDaysLeft = 0;
  let waveDrift = 0;
  let waveVol = 0.0020;
  let waveTicksLeft = 0;
  let tickVel = 0;

  const todayPoints = [];
  const todayVolBuckets = [];
  const todayPins = [];

  let displaySpanPct = 0.036;
  let liveHeadX = 200;
  let liveHeadY = 300;
  let liveSlope = 0;

  // Interactive Hitboxes
  let shareBtnRect = { x: 312, y: 710, w: 64, h: 48 };
  let speedBtnRect = { x: 332, y: 160, w: 44, h: 21 };
  let buy1kRect = { x: 14, y: 710, w: 141, h: 48 };
  let sell1kRect = { x: 163, y: 710, w: 141, h: 48 };
  let buyAllRect = { x: 14, y: 766, w: 141, h: 42 };
  let sellAllRect = { x: 163, y: 766, w: 141, h: 42 };
  let modalCardRect = null;
  let modalContinueRect = null;
  let modalResetRect = null;

  function makeEmptyVolBuckets(baseP) {
    const arr = [];
    for (let i = 0; i < 60; i++) {
      arr.push({ vol: 0, openP: baseP, closeP: baseP });
    }
    return arr;
  }

  function rollMacroTrend() {
    const r = Math.random();
    if (r < 0.34) {
      macroBias = 0.00055 + Math.random() * 0.00062;
      macroDaysLeft = 3 + Math.floor(Math.random() * 4);
    } else if (r < 0.62) {
      macroBias = -(0.00050 + Math.random() * 0.00058);
      macroDaysLeft = 2 + Math.floor(Math.random() * 4);
    } else {
      macroBias = (Math.random() - 0.5) * 0.00042;
      macroDaysLeft = 2 + Math.floor(Math.random() * 3);
    }
  }

  function rollIntradayWave() {
    const devPct = (quotePrice - prevClose) / prevClose;
    const pull = -devPct * 0.016;
    const r = Math.random();

    if (r < 0.28) {
      waveDrift = 0.0011 + Math.random() * 0.0014 + macroBias + pull;
      waveVol = 0.0015;
      waveTicksLeft = 9 + Math.floor(Math.random() * 11);
    } else if (r < 0.56) {
      waveDrift = -(0.0011 + Math.random() * 0.0013) + macroBias + pull;
      waveVol = 0.0016;
      waveTicksLeft = 9 + Math.floor(Math.random() * 11);
    } else if (r < 0.75) {
      const dir = Math.random() < (0.51 - devPct * 2.0) ? 1 : -1;
      waveDrift = dir * (0.0024 + Math.random() * 0.0019);
      waveVol = 0.0023;
      waveTicksLeft = 5 + Math.floor(Math.random() * 7);
    } else {
      const toVwap = (currentVwap - quotePrice) / prevClose;
      waveDrift = toVwap * 0.08 + (Math.random() - 0.5) * 0.0006;
      waveVol = 0.0010;
      waveTicksLeft = 10 + Math.floor(Math.random() * 10);
    }
  }

  function showChartBanner(text, color = GOLD_LIGHT, border = GOLD, duration = 1.65) {
    chartBanner = {
      text,
      color,
      bg: 'rgba(13, 20, 40, 0.92)',
      border,
      timer: duration,
      maxTimer: duration,
    };
  }

  function spawnChartPopup(text, color, x = liveHeadX, y = liveHeadY) {
    const m = lastLayout;
    const nearTop = m && y < m.intradayTop + 56;
    const startY = nearTop ? y + 26 : y - 18;
    const dir = nearTop ? 1 : -1;
    for (let i = 0; i < chartPopups.length; i++) {
      chartPopups[i].y += dir * 17;
    }
    chartPopups.push({
      text,
      color,
      x,
      y: startY,
      dir,
      life: 0.92,
      maxLife: 0.92,
    });
    if (chartPopups.length > 4) chartPopups.shift();
  }

  function stepOneQuoteTick(silent = false) {
    if (dayMinute >= DAY_MINUTES) return;

    prevQuotePrice = quotePrice;
    prevQuoteMin = dayMinute;
    dayMinute = Math.min(DAY_MINUTES, dayMinute + TICK_MINUTES);
    quoteMin = dayMinute;

    waveTicksLeft--;
    if (waveTicksLeft <= 0) {
      rollIntradayWave();
    }

    tickVel = tickVel * 0.62 + waveDrift * 0.38 + randn() * waveVol * 0.30;
    tickVel = clamp(tickVel, -0.0088, 0.0088);
    const stepPct = clamp(tickVel + randn() * waveVol * 0.55, -0.0115, 0.0115);

    const rawNext = quotePrice * (1 + stepPct);
    const nextRounded = +clamp(rawNext, limitDown, limitUp).toFixed(2);
    quotePrice = Math.max(0.50, nextRounded);
    liveSlope = clamp((quotePrice - prevQuotePrice) / Math.max(0.01, prevClose) * 45, -0.24, 0.24);

    if (quotePrice >= limitUp - 0.005 && tickVel > 0) tickVel *= 0.2;
    if (quotePrice <= limitDown + 0.005 && tickVel < 0) tickVel *= 0.2;

    if (quotePrice > todayHigh) todayHigh = quotePrice;
    if (quotePrice < todayLow) todayLow = quotePrice;

    const moveRatio = Math.abs(quotePrice - prevQuotePrice) / Math.max(0.01, prevClose);
    const sessionBoost = (dayMinute <= 26 || dayMinute >= 214) ? 1.55 : 1.0;
    const tickV = (0.45 + moveRatio * 290) * sessionBoost * (0.8 + Math.random() * 0.4);
    cumVol += tickV;
    cumPV += quotePrice * tickV;
    todayVol += tickV;
    currentVwap = cumVol > 0 ? cumPV / cumVol : quotePrice;

    const bIdx = clamp(Math.floor((dayMinute - 0.01) / 4), 0, 59);
    const bucket = todayVolBuckets[bIdx];
    if (bucket) {
      if (bucket.vol === 0) bucket.openP = prevQuotePrice;
      bucket.vol += tickV;
      bucket.closeP = quotePrice;
    }

    todayPoints.push({
      min: dayMinute,
      price: quotePrice,
      vwap: currentVwap,
    });

    if (!silent) {
      if (quotePrice > prevQuotePrice + 0.001) tickFlash = 1.0;
      else if (quotePrice < prevQuotePrice - 0.001) tickFlash = -1.0;

      if (!hitLimitUpToday && quotePrice >= limitUp - 0.005) {
        hitLimitUpToday = true;
        audio.play('win', 0.72, 1.12);
        vibrateLight();
        edgePulse = { color: UP_RED, alpha: 0.42 };
        juice.ring(liveHeadX, liveHeadY, 72, GOLD);
        showChartBanner(`★ ${STOCK_NAME}强势涨停 +10.00%！封板冲锋`, GOLD_LIGHT, UP_RED_BRIGHT, 2.3);
      } else if (!hitLimitDownToday && quotePrice <= limitDown + 0.005) {
        hitLimitDownToday = true;
        audio.play('crack', 0.56, 0.92);
        vibrateLight();
        edgePulse = { color: DOWN_GREEN, alpha: 0.34 };
        showChartBanner(`▼ ${STOCK_NAME}触及跌停 -10.00%！抄底还是避险`, DOWN_GREEN_BRIGHT, DOWN_GREEN, 2.3);
      }
    } else {
      animPrice = quotePrice;
      animMin = dayMinute;
    }
  }

  function archiveCompletedDay(pDayLabel) {
    dailyCandles.push({
      playedDay: pDayLabel,
      prevClose,
      open: todayOpen,
      high: todayHigh,
      low: todayLow,
      close: quotePrice,
      volume: todayVol,
      hasBuy: todayHasBuy,
      hasSell: todayHasSell,
    });
    if (dailyCandles.length > MAX_DAILY_CANDLES) {
      dailyCandles.shift();
    }
  }

  function beginNewTradingDay(basePrevClose, prefillTicks, silentSeed = false) {
    macroDaysLeft--;
    if (macroDaysLeft <= 0) rollMacroTrend();

    prevClose = +Math.max(4.0, basePrevClose).toFixed(2);
    limitUp = +(prevClose * 1.10).toFixed(2);
    limitDown = Math.max(0.50, +(prevClose * 0.90).toFixed(2));

    const openGap = clamp(macroBias * 14 + (Math.random() - 0.49) * 0.022, -0.028, 0.028);
    todayOpen = +clamp(prevClose * (1 + openGap), limitDown, limitUp).toFixed(2);
    quotePrice = todayOpen;
    prevQuotePrice = todayOpen;
    animPrice = todayOpen;
    todayHigh = todayOpen;
    todayLow = todayOpen;
    todayVol = 1.5;
    todayHasBuy = false;
    todayHasSell = false;
    hitLimitUpToday = false;
    hitLimitDownToday = false;
    liveSlope = 0;

    dayMinute = 0;
    prevQuoteMin = 0;
    quoteMin = 0;
    animMin = 0;
    tickTimer = 0;
    closeHoldTimer = 0;
    tickVel = 0;

    cumVol = 1.5;
    cumPV = todayOpen * cumVol;
    currentVwap = todayOpen;

    todayPoints.length = 0;
    todayPins.length = 0;
    todayVolBuckets.length = 0;
    const emptyB = makeEmptyVolBuckets(todayOpen);
    for (let i = 0; i < emptyB.length; i++) todayVolBuckets.push(emptyB[i]);
    todayVolBuckets[0].vol = 1.5;
    todayVolBuckets[0].openP = prevClose;
    todayVolBuckets[0].closeP = todayOpen;

    todayPoints.push({ min: 0, price: todayOpen, vwap: currentVwap });
    rollIntradayWave();

    for (let k = 0; k < prefillTicks; k++) {
      stepOneQuoteTick(true);
    }

    if (!silentSeed) {
      let maxAbsDev = 0.024;
      for (let i = 0; i < todayPoints.length; i++) {
        const d = Math.abs(todayPoints[i].price - prevClose) / prevClose;
        if (d > maxAbsDev) maxAbsDev = d;
      }
      displaySpanPct = clamp(maxAbsDev * 1.35, 0.032, 0.106);
    }
  }

  function seedHistoryAndStartLive() {
    dailyCandles.length = 0;
    macroDaysLeft = 0;
    playedDays = 1;
    rollMacroTrend();

    let runningClose = +(20.0 + Math.random() * 14.0).toFixed(2);
    for (let d = 0; d < PRE_HISTORY_DAYS; d++) {
      beginNewTradingDay(runningClose, 120, true);
      archiveCompletedDay(d - PRE_HISTORY_DAYS + 1);
      runningClose = quotePrice;
    }

    playedDays = 1;
    beginNewTradingDay(runningClose, 30, false);
  }

  function resetGame() {
    cash = INITIAL_CAPITAL;
    shares = 0;
    costBasisTotal = 0;
    opCount = 0;
    playedDays = 1;
    shareOpen = false;
    posPop = 0;
    pnlPop = 0;
    eggyBounce = 0;
    shockTimer = 0;
    tickFlash = 0;
    bestMilestone = 0;
    edgePulse = { color: UP_RED, alpha: 0 };
    curveAction = { mode: 'idle', timer: 0, maxTimer: 1.0, text: '', color: GOLD_LIGHT };
    chartBanner = { text: '', color: GOLD_LIGHT, bg: 'rgba(13,20,40,0.92)', border: GOLD, timer: 0, maxTimer: 1.6 };
    chartPopups.length = 0;
    scrub.active = false;
    juice.clear();
    seedHistoryAndStartLive();
  }

  // Exact discrete portfolio values synced strictly to quotePrice (ZERO 60fps rolling decimal blur!)
  function getPortfolio() {
    const hasShares = shares > 0.00001;
    const posValue = hasShares ? shares * quotePrice : 0;
    const avgCost = hasShares ? costBasisTotal / shares : 0;
    const equity = cash + posValue; // Total net asset (can be negative!)
    const holdDiff = hasShares ? posValue - costBasisTotal : 0;
    const holdPct = (hasShares && costBasisTotal > 0) ? (holdDiff / costBasisTotal) * 100 : 0;
    const netProfit = equity - INITIAL_CAPITAL;
    const returnPct = (netProfit / INITIAL_CAPITAL) * 100;
    const dayPct = prevClose > 0 ? ((quotePrice - prevClose) / prevClose) * 100 : 0;
    return {
      hasShares,
      posValue,
      avgCost,
      equity,
      holdDiff,
      holdPct,
      netProfit,
      returnPct,
      dayPct,
    };
  }

  function checkProfitMilestone(pf) {
    const milestones = [20, 50, 100, 200, 500];
    for (let i = milestones.length - 1; i >= 0; i--) {
      const mVal = milestones[i];
      if (pf.returnPct >= mVal && bestMilestone < mVal) {
        bestMilestone = mVal;
        audio.play('win', 0.78, 1.15);
        juice.burst(viewW * 0.5, 130, 16, [UP_RED, GOLD, GOLD_LIGHT, '#FFFFFF'], 220, 5.5);
        showChartBanner(`★ 总收益率突破 +${mVal}%！点右下角【分享】晒战绩`, GOLD_LIGHT, GOLD, 2.5);
        return true;
      }
    }
    return false;
  }

  function executeBuy(amount, isAllInBtn) {
    const pfBefore = getPortfolio();
    const buyAmt = Math.max(1, amount);
    const fillPrice = quotePrice;
    shares += buyAmt / fillPrice;
    costBasisTotal += buyAmt;
    cash -= buyAmt;
    opCount++;
    todayHasBuy = true;
    eggyBounce = 1.0;
    posPop = 1.0;

    const pfAfter = getPortfolio();
    const isMargin = cash < -0.5;

    todayPins.push({
      min: dayMinute,
      price: fillPrice,
      type: isAllInBtn && buyAmt > LOT_AMOUNT + 1 ? 'BB' : 'B',
      tag: '',
    });
    if (todayPins.length > 26) todayPins.shift();

    vibrateLight();
    audio.play('click', 0.80, isAllInBtn ? 1.18 : 1.08);
    audio.play('jump', 0.52, isAllInBtn ? 1.22 : 1.12);
    juice.punch(isAllInBtn ? 6 : 4, 0, -1, 0.012);
    juice.ring(liveHeadX, liveHeadY, isAllInBtn ? 62 : 46, UP_RED);
    edgePulse = { color: UP_RED, alpha: isAllInBtn ? 0.24 : 0.14 };

    if (!pfBefore.hasShares) {
      curveAction = { mode: 'buy_leap', timer: 1.0, maxTimer: 1.0, text: '🚀建仓上车!', color: GOLD_LIGHT };
      spawnChartPopup(`🚀 建仓 +¥${formatCompactYuan(buyAmt)} · 成本${formatPrice(pfAfter.avgCost)}`, GOLD_LIGHT);
      showChartBanner(
        `🚀 建仓买入 ¥${formatCompactYuan(buyAmt)} (@${formatPrice(fillPrice)}) · 价格高于成本线即赚钱!`,
        GOLD_LIGHT,
        UP_RED_BRIGHT,
        1.9,
      );
    } else if (pfBefore.holdDiff >= 0.5) {
      curveAction = { mode: 'buy_leap', timer: 1.0, maxTimer: 1.0, text: '🔥赚钱加仓!', color: GOLD_LIGHT };
      spawnChartPopup(`🔥 正赚 ${formatSignedCompactYuan(pfBefore.holdDiff)} · 顺势加仓!`, UP_RED_BRIGHT);
      showChartBanner(
        `🔥 赚钱顺势加仓 +¥${formatCompactYuan(buyAmt)}！当前持仓正赚 ${formatSignedMoney(pfBefore.holdDiff)}`,
        GOLD_LIGHT,
        UP_RED_BRIGHT,
        1.95,
      );
    } else if (pfBefore.holdDiff <= -0.5) {
      curveAction = { mode: 'buy_leap', timer: 1.0, maxTimer: 1.0, text: '🛡️抄底补仓!', color: '#7DD3FC' };
      spawnChartPopup(`🛡️ 浮亏 ${formatSignedCompactYuan(pfBefore.holdDiff)} · 补仓摊薄!`, '#7DD3FC');
      showChartBanner(
        `🛡️ 逢低补仓 +¥${formatCompactYuan(buyAmt)}！当前浮亏 ${formatSignedMoney(pfBefore.holdDiff)} · 新成本 ${formatPrice(pfAfter.avgCost)}`,
        '#BAE6FD',
        MA10_CYAN,
        1.95,
      );
    } else {
      const tag = isMargin ? '融资加仓' : '加仓买入';
      curveAction = { mode: 'buy_leap', timer: 0.95, maxTimer: 0.95, text: `▲${tag}!`, color: GOLD_LIGHT };
      spawnChartPopup(`▲ ${tag} +¥${formatCompactYuan(buyAmt)}`, GOLD_LIGHT);
      showChartBanner(`▲ ${tag} +¥${formatCompactYuan(buyAmt)} · 新成本 ${formatPrice(pfAfter.avgCost)}`, GOLD_LIGHT, UP_RED_BRIGHT, 1.75);
    }
  }

  function handleBuy1k() {
    btnPress.buy1k = 1.0;
    executeBuy(LOT_AMOUNT, false);
  }

  function handleBuyAll() {
    btnPress.buyAll = 1.0;
    const pf = getPortfolio();
    const buyAmt = (pf.equity > 0 && cash > 1.0) ? cash : LOT_AMOUNT;
    executeBuy(buyAmt, true);
  }

  function executeSell(amount, isSellAll) {
    const fillPrice = quotePrice;
    const posValue = shares * fillPrice;
    if (shares <= 0.00001 || posValue < 0.5) {
      audio.play('click', 0.42, 0.82);
      showChartBanner('当前空仓无股可卖 · 点左下角【买入 1k】建仓', '#CBD5E1', 'rgba(148, 163, 184, 0.45)', 1.5);
      return;
    }

    const sellAllNow = isSellAll || posValue <= amount + 0.5;
    const sellAmt = sellAllNow ? posValue : amount;
    const frac = clamp(sellAmt / posValue, 0, 1);
    const soldCost = costBasisTotal * frac;
    const realizedDiff = sellAmt - soldCost;
    const realizedPct = soldCost > 0.01 ? (realizedDiff / soldCost) * 100 : 0;

    if (sellAllNow) {
      shares = 0;
      costBasisTotal = 0;
    } else {
      shares = Math.max(0, shares * (1 - frac));
      costBasisTotal = Math.max(0, costBasisTotal - soldCost);
    }
    cash += sellAmt;
    opCount++;
    todayHasSell = true;
    eggyBounce = 1.0;
    posPop = 0.85;
    pnlPop = 1.0;

    const pfAfter = getPortfolio();
    progress.score = Math.max(progress.score || 0, Math.round(pfAfter.equity));

    todayPins.push({
      min: dayMinute,
      price: fillPrice,
      type: sellAllNow ? 'SS' : 'S',
      tag: Math.abs(realizedDiff) >= 0.1 ? formatSignedCompactYuan(realizedDiff) : '平',
      win: realizedDiff >= -0.01,
    });
    if (todayPins.length > 26) todayPins.shift();

    vibrateLight();
    if (realizedDiff >= 0.05) {
      audio.play('coin', 0.88, sellAllNow ? 1.15 : 1.07);
      if (sellAllNow && realizedDiff >= 60) audio.play('win', 0.74, 1.08);
      juice.punch(sellAllNow ? 7.5 : 5, 0, -1, 0.014);
      juice.ring(liveHeadX, liveHeadY, sellAllNow ? 76 : 54, GOLD);
      juice.burst(liveHeadX, liveHeadY, sellAllNow ? 18 : 11, [UP_RED, GOLD, GOLD_LIGHT, '#FFFFFF'], 220, 5.6);
      edgePulse = { color: GOLD, alpha: sellAllNow ? 0.34 : 0.22 };

      curveAction = {
        mode: 'sell_win',
        timer: 1.35,
        maxTimer: 1.35,
        text: `🎉赚${formatSignedCompactYuan(realizedDiff)}!`,
        color: GOLD_LIGHT,
      };
      spawnChartPopup(`💰 赚钱落袋 ${formatSignedMoney(realizedDiff)} (${formatSignedPct(realizedPct)})`, GOLD_LIGHT);

      if (!checkProfitMilestone(pfAfter)) {
        const act = sellAllNow ? '清仓止盈赚钱' : '卖出止盈赚钱';
        showChartBanner(
          `💰 ${act}！本笔净赚 ${formatSignedMoney(realizedDiff)} (${formatSignedPct(realizedPct)})`,
          GOLD_LIGHT,
          GOLD,
          2.2,
        );
      }
    } else if (realizedDiff <= -0.05) {
      shockTimer = 1.25;
      audio.play('crack', 0.65, 1.02);
      audio.play('fail', 0.42, 1.12);
      juice.punch(6.5, 0, 1, 0.014);
      juice.ring(liveHeadX, liveHeadY, 56, DOWN_GREEN);
      juice.burst(liveHeadX, liveHeadY, 10, [DOWN_GREEN, DOWN_GREEN_BRIGHT, '#94A3B8'], 185, 5.0);
      edgePulse = { color: DOWN_GREEN, alpha: 0.28 };

      curveAction = {
        mode: 'sell_loss',
        timer: 1.35,
        maxTimer: 1.35,
        text: `😭亏${formatSignedCompactYuan(realizedDiff)}!`,
        color: DOWN_GREEN_BRIGHT,
      };
      spawnChartPopup(`💸 割肉亏钱 ${formatSignedMoney(realizedDiff)} (${formatSignedPct(realizedPct)})`, DOWN_GREEN_BRIGHT);

      const act = sellAllNow ? '清仓割肉亏钱' : '卖出止损亏钱';
      showChartBanner(
        `💸 ${act}！本笔亏损 ${formatSignedMoney(realizedDiff)} (${formatSignedPct(realizedPct)})`,
        DOWN_GREEN_BRIGHT,
        DOWN_GREEN,
        2.2,
      );
    } else {
      audio.play('pop', 0.60, 1.05);
      curveAction = { mode: 'buy_leap', timer: 0.95, maxTimer: 0.95, text: '⚖️保本平出!', color: '#E2E8F0' };
      spawnChartPopup('⚖️ 保本平出 ¥0.00 (不赚不亏)', '#E2E8F0');
      showChartBanner('⚖️ 保本卖出平仓 · 本笔不赚不亏 ¥0.00', '#E2E8F0', '#94A3B8', 1.85);
    }
  }

  function handleSell1k() {
    btnPress.sell1k = 1.0;
    executeSell(LOT_AMOUNT, false);
  }

  function handleSellAll() {
    btnPress.sellAll = 1.0;
    executeSell(Infinity, true);
  }

  function computeLayout(w, h) {
    viewW = w;
    viewH = h;
    const safe = bridge.getSafeRect();
    const cx = w * 0.5;

    // === ZONE A: 2x2 EQUAL-AREA 4-METRIC GRID (总资产 | 总盈亏 / 持仓市值 | 持仓盈亏) + TALLER QUOTE BAR ===
    const gridTop = safe.top + 6;
    const gridX = 12;
    const gridW = w - 24;
    const gridGapX = 8;
    const gridGapY = 6;
    const cellW = (gridW - gridGapX) * 0.5;
    const cellH = 44;
    const gridTotalH = cellH * 2 + gridGapY;

    const quoteBarTop = gridTop + gridTotalH + 7;
    const quoteBarH = 38;
    const quoteRowY = quoteBarTop + quoteBarH * 0.5;

    const speedW = 48;
    const speedH = 26;
    speedBtnRect = {
      x: Math.round(w - 12 - speedW - 8),
      y: Math.round(quoteRowY - speedH * 0.5),
      w: speedW,
      h: speedH,
    };

    // === ZONE D: ERGONOMIC BOTTOM DOCK ===
    // Row 1: [买入 1k]  [卖出 1k]  [↗ 分享]
    // Row 2: [全仓买入] [全仓卖出]   (🔊)
    const row1H = 48;
    const row2H = 42;
    const gapY = 8;
    const padH = row1H + gapY + row2H;
    const padTop = Math.round(safe.bottom - padH - 6);

    const padL = Math.max(12, Math.round(safe.left + 2));
    const rightLimit = Math.min(w - 12, Math.round(bridge.getRightSafeX(padTop + row1H * 0.5, 6)));
    const availW = Math.max(240, rightLimit - padL);
    const shareW = clamp(Math.round(availW * 0.175), 56, 66);
    const gapShare = 9;
    const gapTrade = 8;
    const tradeAvailW = Math.max(170, availW - shareW - gapShare);
    const singleW = Math.floor((tradeAvailW - gapTrade) * 0.5);

    buy1kRect = { x: padL, y: padTop, w: singleW, h: row1H };
    sell1kRect = { x: padL + singleW + gapTrade, y: padTop, w: singleW, h: row1H };
    shareBtnRect = { x: padL + singleW * 2 + gapTrade + gapShare, y: padTop, w: shareW, h: row1H };
    buyAllRect = { x: padL, y: padTop + row1H + gapY, w: singleW, h: row2H };
    sellAllRect = { x: padL + singleW + gapTrade, y: padTop + row1H + gapY, w: singleW, h: row2H };

    // === ZONE C: LAYERED DUAL-PANE CHARTS (Upper 今日分时 ~52%, Lower 日K走势 ~48%) ===
    const chartTop = quoteBarTop + quoteBarH + 8;
    const chartBot = padTop - 10;
    const paneGap = 8;
    const totalChartH = Math.max(200, chartBot - chartTop - paneGap);
    const intradayH = Math.round(totalChartH * 0.52);
    const intradayTop = chartTop;
    const intradayBot = intradayTop + intradayH;
    const dailyTop = intradayBot + paneGap;
    const dailyBot = chartBot;

    lastLayout = {
      safe,
      cx,
      gridTop,
      gridX,
      gridW,
      gridGapX,
      gridGapY,
      cellW,
      cellH,
      quoteBarTop,
      quoteBarH,
      quoteRowY,
      intradayTop,
      intradayBot,
      dailyTop,
      dailyBot,
      padTop,
    };
    return lastLayout;
  }

  function update(dt) {
    t += dt;
    if (eggyBounce > 0) eggyBounce = Math.max(0, eggyBounce - dt * 4.2);
    if (posPop > 0) posPop = Math.max(0, posPop - dt * 5.5);
    if (pnlPop > 0) pnlPop = Math.max(0, pnlPop - dt * 5.5);
    if (shockTimer > 0) shockTimer = Math.max(0, shockTimer - dt * 1.4);
    if (curveAction.timer > 0) {
      curveAction.timer = Math.max(0, curveAction.timer - dt);
      if (curveAction.timer === 0) curveAction.mode = 'idle';
    }
    if (Math.abs(tickFlash) > 0.01) tickFlash *= Math.exp(-8.5 * dt);
    else tickFlash = 0;
    if (edgePulse.alpha > 0.005) edgePulse.alpha *= Math.exp(-5.0 * dt);
    else edgePulse.alpha = 0;
    if (chartBanner.timer > 0) chartBanner.timer = Math.max(0, chartBanner.timer - dt);

    btnPress.buy1k = heldBtn === 'buy1k' ? 1 : Math.max(0, btnPress.buy1k - dt * 7.5);
    btnPress.sell1k = heldBtn === 'sell1k' ? 1 : Math.max(0, btnPress.sell1k - dt * 7.5);
    btnPress.buyAll = heldBtn === 'buyAll' ? 1 : Math.max(0, btnPress.buyAll - dt * 7.5);
    btnPress.sellAll = heldBtn === 'sellAll' ? 1 : Math.max(0, btnPress.sellAll - dt * 7.5);
    btnPress.share = heldBtn === 'share' ? 1 : Math.max(0, btnPress.share - dt * 7.5);

    for (let i = chartPopups.length - 1; i >= 0; i--) {
      const p = chartPopups[i];
      p.life -= dt;
      p.y += (p.dir || -1) * dt * 22;
      if (p.life <= 0) chartPopups.splice(i, 1);
    }

    const tickInterval = speedMult === 2 ? TICK_INTERVAL_2X : TICK_INTERVAL_1X;

    if (dayMinute >= DAY_MINUTES) {
      animPrice = quotePrice;
      animMin = DAY_MINUTES;
      closeHoldTimer += dt;
      if (closeHoldTimer >= 0.58) {
        const closedPct = prevClose > 0 ? ((quotePrice - prevClose) / prevClose) * 100 : 0;
        const finishedDay = playedDays;
        archiveCompletedDay(finishedDay);
        playedDays++;
        beginNewTradingDay(quotePrice, 3, false);
        const openGapPct = prevClose > 0 ? ((todayOpen - prevClose) / prevClose) * 100 : 0;
        const gapNote = shares > 0.00001
          ? ` · 隔夜${openGapPct >= 0 ? '高开' : '低开'} ${formatSignedPct(openGapPct)}`
          : ` · 收盘 ${formatSignedPct(closedPct)}`;
        showChartBanner(
          `● 进入第 ${playedDays} 天实盘${gapNote}`,
          openGapPct >= 0 ? GOLD_LIGHT : DOWN_GREEN_BRIGHT,
          openGapPct >= 0 ? 'rgba(250, 204, 21, 0.45)' : 'rgba(110, 231, 183, 0.45)',
          1.9,
        );
      }
    } else {
      tickTimer += dt;
      while (tickTimer >= tickInterval && dayMinute < DAY_MINUTES) {
        tickTimer -= tickInterval;
        stepOneQuoteTick(false);
      }
      const ease = smoothstep(clamp(tickTimer / tickInterval, 0, 1));
      animPrice = prevQuotePrice + (quotePrice - prevQuotePrice) * ease;
      animMin = prevQuoteMin + (quoteMin - prevQuoteMin) * ease;
    }

    let maxAbsDev = 0.025;
    for (let i = 0; i < todayPoints.length; i++) {
      const d = Math.abs(todayPoints[i].price - prevClose) / prevClose;
      if (d > maxAbsDev) maxAbsDev = d;
    }
    const targetSpan = clamp(maxAbsDev * 1.32, 0.032, 0.106);
    displaySpanPct += (targetSpan - displaySpanPct) * (1 - Math.exp(-5.5 * dt));

    juice.update(dt);
  }

  function pickHeaderEggy(pf) {
    if (pf.equity < -0.004) {
      return shockTimer > 0.2 ? assets.getEggy('red', 'angry') : assets.getEggy('green', 'sleep');
    }
    if (shockTimer > 0.2) return assets.getEggy('red', 'angry');
    if (pf.returnPct >= 20 || (pf.hasShares && pf.holdPct >= 3.5)) {
      return assets.getEggy('red', 'cheer');
    }
    if ((pf.hasShares && pf.holdDiff < -40) || pf.netProfit < -60) {
      return assets.getEggy('blue', 'sit');
    }
    return assets.getEggy('yellow', 'pose');
  }

  function drawEqualMetricCard(ctx, x, y, w, h, label, valueStr, valueCol, tagText, tagCol, tagBg, tagBorder, popScale = 1) {
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    roundRectPath(ctx, x, y, w, h, 9);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 1;
    ctx.stroke();

    fillFittedText(ctx, label, x + 10, y + 12, 64, 10.4, {
      weight: 800,
      align: 'left',
      color: '#94A3B8',
    });

    if (tagText) {
      drawBadge(ctx, x + w - 8, y + 12, tagText, {
        bg: tagBg || 'rgba(30, 41, 59, 0.9)',
        color: tagCol || '#CBD5E1',
        border: tagBorder || 'rgba(148, 163, 184, 0.25)',
        fontSize: 8.6,
        padX: 5,
        h: 14,
        align: 'right',
        noClamp: true,
      });
    }

    if (popScale > 1.002) {
      ctx.translate(x + 10, y + 31);
      ctx.scale(popScale, popScale);
      ctx.translate(-(x + 10), -(y + 31));
    }
    fillFittedText(ctx, valueStr, x + 10, y + 31, w - 18, 18.5, {
      weight: 900,
      family: '"Arial Black", "PingFang SC", system-ui, sans-serif',
      align: 'left',
      color: valueCol,
      minSize: 13,
    });
    ctx.restore();
  }

  function drawAccountDashboardHeader(ctx, m, pf) {
    const {
      gridTop,
      gridX,
      gridW,
      gridGapX,
      gridGapY,
      cellW,
      cellH,
      quoteBarTop,
      quoteBarH,
      quoteRowY,
    } = m;
    const isAssetNeg = pf.equity < -0.004;
    const isDayUp = pf.dayPct >= -0.004;
    const dayCol = isDayUp ? UP_RED : DOWN_GREEN;

    const c0X = gridX;
    const c1X = gridX + cellW + gridGapX;
    const r0Y = gridTop;
    const r1Y = gridTop + cellH + gridGapY;

    // 1. 2x2 EQUAL-AREA 4-METRIC DASHBOARD (总资产 | 总盈亏 / 持仓市值 | 持仓盈亏 — 四个面积严格平分!)
    // Card (0, 0): 总资产
    const assetCol = isAssetNeg ? DOWN_GREEN : '#FFFFFF';
    drawEqualMetricCard(
      ctx,
      c0X,
      r0Y,
      cellW,
      cellH,
      '总资产',
      formatAssetMoney(pf.equity),
      assetCol,
      '',
    );

    // Card (0, 1): 总盈亏
    const isNetFlat = Math.abs(pf.netProfit) < 0.005;
    const isNetWin = pf.netProfit >= -0.004;
    const netCol = isNetFlat ? '#E2E8F0' : (isNetWin ? UP_RED : DOWN_GREEN);
    const netPctCol = isNetFlat ? '#CBD5E1' : (isNetWin ? UP_RED_BRIGHT : DOWN_GREEN_BRIGHT);
    const netPctStr = `${pf.returnPct >= -0.004 ? '+' : ''}${pf.returnPct.toFixed(2)}%`;
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    roundRectPath(ctx, c1X, r0Y, cellW, cellH, 9);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 1;
    ctx.stroke();
    fillFittedText(ctx, '总盈亏', c1X + 10, r0Y + 12, 56, 10.4, { weight: 800, align: 'left', color: '#94A3B8' });
    fillFittedText(ctx, netPctStr, c1X + cellW - 10, r0Y + 12, 72, 9.6, { weight: 800, align: 'right', color: netPctCol });
    fillFittedText(ctx, formatSignedMoney(pf.netProfit), c1X + 10, r0Y + 31, cellW - 18, 18.5, {
      weight: 900,
      family: '"Arial Black", "PingFang SC", system-ui, sans-serif',
      align: 'left',
      color: netCol,
      minSize: 13,
    });
    ctx.restore();

    // Card (1, 0): 持仓市值
    const posStr = pf.hasShares ? `¥${formatAbsMoney(pf.posValue)}` : '¥0.00';
    const posScale = 1 + Math.sin(posPop * Math.PI) * 0.055;
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    roundRectPath(ctx, c0X, r1Y, cellW, cellH, 9);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 1;
    ctx.stroke();
    fillFittedText(ctx, '持仓市值', c0X + 10, r1Y + 12, 64, 10.4, { weight: 800, align: 'left', color: '#94A3B8' });
    if (!pf.hasShares) {
      fillFittedText(ctx, '空仓', c0X + cellW - 10, r1Y + 12, 42, 9.4, { weight: 800, align: 'right', color: '#64748B' });
    }
    if (posScale > 1.002) {
      ctx.translate(c0X + 10, r1Y + 31);
      ctx.scale(posScale, posScale);
      ctx.translate(-(c0X + 10), -(r1Y + 31));
    }
    fillFittedText(ctx, posStr, c0X + 10, r1Y + 31, cellW - 18, 18.5, {
      weight: 900,
      family: '"Arial Black", "PingFang SC", system-ui, sans-serif',
      align: 'left',
      color: pf.hasShares ? '#FFFFFF' : '#64748B',
      minSize: 13,
    });
    ctx.restore();

    // Card (1, 1): 持仓盈亏
    const isHoldProfit = pf.holdDiff >= -0.004;
    const holdColor = !pf.hasShares ? '#64748B' : (isHoldProfit ? UP_RED : DOWN_GREEN);
    const holdPctColor = !pf.hasShares ? '#64748B' : (isHoldProfit ? UP_RED_BRIGHT : DOWN_GREEN_BRIGHT);
    const holdValStr = pf.hasShares ? formatSignedMoney(pf.holdDiff) : '+¥0.00';
    const holdPctStr = pf.hasShares ? formatSignedPct(pf.holdPct) : '0.00%';
    const pnlScale = 1 + Math.sin(pnlPop * Math.PI) * 0.055;
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    roundRectPath(ctx, c1X, r1Y, cellW, cellH, 9);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 1;
    ctx.stroke();
    fillFittedText(ctx, '持仓盈亏', c1X + 10, r1Y + 12, 64, 10.4, { weight: 800, align: 'left', color: '#94A3B8' });
    fillFittedText(ctx, holdPctStr, c1X + cellW - 10, r1Y + 12, 72, 9.6, { weight: 800, align: 'right', color: holdPctColor });
    if (pnlScale > 1.002) {
      ctx.translate(c1X + 10, r1Y + 31);
      ctx.scale(pnlScale, pnlScale);
      ctx.translate(-(c1X + 10), -(r1Y + 31));
    }
    fillFittedText(ctx, holdValStr, c1X + 10, r1Y + 31, cellW - 18, 18.5, {
      weight: 900,
      family: '"Arial Black", "PingFang SC", system-ui, sans-serif',
      align: 'left',
      color: holdColor,
      minSize: 13,
    });
    ctx.restore();

    // 2. TALLER, ROOMIER STOCK QUOTE BAR (38px height): 易中天 + Live Price + Intraday % + Day/Clock + 1x/2x
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.68)';
    roundRectPath(ctx, gridX, quoteBarTop, gridW, quoteBarH, 10);
    ctx.fill();
    ctx.strokeStyle = isDayUp ? 'rgba(255, 46, 77, 0.24)' : 'rgba(0, 230, 118, 0.22)';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    const stockLeftX = gridX + 12;
    fillFittedText(ctx, STOCK_NAME, stockLeftX, quoteRowY + 0.5, 58, 16.5, {
      weight: 900,
      align: 'left',
      color: '#F8FAFC',
      minSize: 13,
    });

    const quoteX = stockLeftX + 56;
    const quoteStr = `${formatPrice(quotePrice)}  ${formatSignedPct(pf.dayPct)}`;
    if (Math.abs(tickFlash) > 0.10) {
      ctx.save();
      ctx.fillStyle = tickFlash > 0 ? UP_RED : DOWN_GREEN;
      ctx.globalAlpha = Math.abs(tickFlash) * 0.22;
      roundRectPath(ctx, quoteX - 5, quoteRowY - 12, 128, 24, 6);
      ctx.fill();
      ctx.restore();
    }
    fillFittedText(ctx, quoteStr, quoteX, quoteRowY + 0.5, 132, 16.2, {
      weight: 900,
      family: '"Arial Black", "PingFang SC", system-ui, sans-serif',
      align: 'left',
      color: dayCol,
      minSize: 12,
    });

    if (quotePrice >= limitUp - 0.005 || quotePrice <= limitDown + 0.005) {
      const isUpLim = quotePrice >= limitUp - 0.005;
      drawBadge(ctx, quoteX + 138, quoteRowY, isUpLim ? '涨停' : '跌停', {
        bg: isUpLim ? UP_RED : DOWN_GREEN_DEEP,
        color: '#FFFFFF',
        border: isUpLim ? GOLD_LIGHT : DOWN_GREEN_BRIGHT,
        fontSize: 9.2,
        padX: 5,
        h: 17,
        noClamp: true,
      });
    }

    const dayClockStr = `第${playedDays}天 · ${minuteToClock(dayMinute)}`;
    fillFittedText(ctx, dayClockStr, speedBtnRect.x - 8, quoteRowY + 0.5, 96, 11.2, {
      weight: 700,
      align: 'right',
      color: '#94A3B8',
      minSize: 9,
    });

    ctx.fillStyle = speedMult === 2 ? 'rgba(255, 46, 77, 0.30)' : 'rgba(30, 41, 59, 0.92)';
    roundRectPath(ctx, speedBtnRect.x, speedBtnRect.y, speedBtnRect.w, speedBtnRect.h, 13);
    ctx.fill();
    ctx.strokeStyle = speedMult === 2 ? GOLD : 'rgba(148, 163, 184, 0.38)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    fillFittedText(ctx, speedMult === 2 ? '2x▶' : '1x', speedBtnRect.x + speedBtnRect.w * 0.5, speedBtnRect.y + speedBtnRect.h * 0.5 + 0.5, 40, 11.2, {
      weight: 900,
      color: speedMult === 2 ? GOLD_LIGHT : '#CBD5E1',
    });
    ctx.restore();
  }

  function drawUpperIntradayPane(ctx, w, topY, botY, pf) {
    // Borderless tonal surface card (no stroke border — clean visual grouping!)
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.38)';
    roundRectPath(ctx, 8, topY, w - 16, botY - topY, 12);
    ctx.fill();

    const axisW = 52;
    const plotL = 14;
    const plotR = w - axisW;
    const plotW = Math.max(160, plotR - plotL);
    const paneH = Math.max(120, botY - topY);
    const timeH = 14;
    const volH = Math.max(18, Math.round(paneH * 0.13));
    const volB = botY - timeH;
    const volT = volB - volH;
    const mainT = topY + 8;
    const mainB = volT - 6;
    const mainH = Math.max(78, mainB - mainT);

    const spanPct = displaySpanPct;
    const hiP = prevClose * (1 + spanPct);
    const loP = Math.max(0.05, prevClose * (1 - spanPct));
    const priceToY = (p) => clamp(mainB - ((p - loP) / (hiP - loP)) * mainH, mainT + 2, mainB - 2);
    const minToX = (min) => plotL + clamp(min / DAY_MINUTES, 0, 1) * plotW;
    const yPrevClose = priceToY(prevClose);

    // Top-Left Pane Title
    fillFittedText(ctx, '今日分时', plotL + 2, mainT + 5, 56, 9.5, {
      weight: 800,
      align: 'left',
      color: '#94A3B8',
    });
    fillFittedText(ctx, `均价 ${formatPrice(currentVwap)}`, plotL + 50, mainT + 5, 84, 9.2, {
      weight: 700,
      align: 'left',
      color: 'rgba(250, 204, 21, 0.88)',
    });

    // Horizontal Reference Lines
    for (let g = 0; g <= 4; g++) {
      const frac = g / 4;
      const gy = mainT + mainH * frac;
      const pctVal = (1 - frac * 2) * spanPct * 100;

      if (g === 2) {
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.28)';
        ctx.lineWidth = 1.1;
        drawDashedSegment(ctx, plotL, gy, plotR, gy, 5, 4);
      } else {
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.07)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(plotL, gy);
        ctx.lineTo(plotR, gy);
        ctx.stroke();
      }

      if (g === 0 || g === 2 || g === 4) {
        const labelCol = g === 0 ? 'rgba(255, 117, 143, 0.85)' : (g === 4 ? 'rgba(110, 231, 183, 0.85)' : '#94A3B8');
        const labelTxt = g === 2 ? '0.00%' : `${pctVal > 0 ? '+' : ''}${pctVal.toFixed(1)}%`;
        const labelY = g === 0 ? gy + 4 : (g === 4 ? gy - 3 : gy);
        fillFittedText(ctx, labelTxt, plotR + 4, labelY, axisW - 8, 8.6, {
          weight: 700,
          family: '"Arial", system-ui, sans-serif',
          align: 'left',
          color: labelCol,
          minSize: 7.4,
        });
      }
    }

    // Midday Vertical Divider & Time Labels
    const midDayX = minToX(120);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(midDayX, mainT);
    ctx.lineTo(midDayX, volB);
    ctx.stroke();

    const timeY = botY - 5;
    fillFittedText(ctx, '09:30', plotL + 2, timeY, 42, 8.8, { weight: 700, align: 'left', color: '#64748B' });
    fillFittedText(ctx, '11:30/13:00', midDayX, timeY, 70, 8.8, { weight: 700, color: '#64748B' });
    fillFittedText(ctx, '15:00', plotR - 2, timeY, 42, 8.8, { weight: 700, align: 'right', color: '#64748B' });

    if (todayPoints.length === 0) {
      ctx.restore();
      return;
    }

    const isDayUp = animPrice >= prevClose;
    const curveCol = isDayUp ? UP_RED : DOWN_GREEN;
    const curveBright = isDayUp ? UP_RED_BRIGHT : DOWN_GREEN_BRIGHT;
    const liveX = minToX(animMin);
    const liveY = priceToY(animPrice);
    liveHeadX = liveX;
    liveHeadY = liveY;

    // Soft Intraday Mountain Fill
    ctx.save();
    ctx.fillStyle = curveCol;
    ctx.globalAlpha = 0.11;
    ctx.beginPath();
    ctx.moveTo(minToX(todayPoints[0].min), yPrevClose);
    for (let i = 0; i < todayPoints.length; i++) {
      ctx.lineTo(minToX(todayPoints[i].min), priceToY(todayPoints[i].price));
    }
    ctx.lineTo(liveX, liveY);
    ctx.lineTo(liveX, yPrevClose);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Holding Cost Line + Profit/Loss Shaded Gap + Live Cost/P&L Badge
    if (pf.hasShares && pf.avgCost > 0) {
      const rawCostY = mainB - ((pf.avgCost - loP) / (hiP - loP)) * mainH;
      const costY = clamp(rawCostY, mainT + 16, mainB - 10);
      const winHold = pf.holdDiff >= -0.004;
      const bandCol = winHold ? UP_RED : DOWN_GREEN;
      const badgeBorder = winHold ? UP_RED_BRIGHT : DOWN_GREEN;
      const badgeTextCol = winHold ? GOLD_LIGHT : DOWN_GREEN_BRIGHT;

      ctx.save();
      ctx.fillStyle = bandCol;
      ctx.globalAlpha = 0.11;
      ctx.fillRect(plotL, Math.min(costY, liveY), Math.max(4, liveX - plotL), Math.max(2, Math.abs(liveY - costY)));
      ctx.strokeStyle = winHold ? GOLD : DOWN_GREEN_BRIGHT;
      ctx.lineWidth = 1.3;
      drawDashedSegment(ctx, plotL, costY, plotR, costY, 6, 4);
      ctx.restore();

      const arrow = rawCostY < mainT + 6 ? '▲' : (rawCostY > mainB - 6 ? '▼' : '');
      const costBadgeX = liveX < plotL + plotW * 0.52 ? plotR - 62 : plotL + 62;
      const costLabel = `${arrow}成本 ${formatPrice(pf.avgCost)} · ${winHold ? '盈' : '亏'}${formatSignedCompactYuan(pf.holdDiff)}`;
      drawBadge(ctx, costBadgeX, costY, costLabel, {
        bg: 'rgba(13, 20, 40, 0.93)',
        color: badgeTextCol,
        border: badgeBorder,
        fontSize: 8.8,
        padX: 6,
        h: 17,
        maxWidth: 118,
        noClamp: true,
      });
    }

    // Intraday Volume Bars
    let maxBucketVol = 1.0;
    for (let i = 0; i < todayVolBuckets.length; i++) {
      if (todayVolBuckets[i].vol > maxBucketVol) maxBucketVol = todayVolBuckets[i].vol;
    }
    const barSlotW = plotW / 60;
    const barW = Math.max(1.8, barSlotW * 0.66);
    const activeBucketLimit = Math.min(59, Math.floor(dayMinute / 4));
    ctx.save();
    for (let i = 0; i <= activeBucketLimit; i++) {
      const b = todayVolBuckets[i];
      if (b.vol <= 0.001) continue;
      const bx = plotL + (i + 0.5) * barSlotW;
      const normV = clamp(b.vol / maxBucketVol, 0.10, 1);
      const bh = Math.max(2, (volH - 2) * normV);
      ctx.fillStyle = b.closeP >= b.openP ? UP_RED : DOWN_GREEN;
      ctx.globalAlpha = i === activeBucketLimit ? 0.85 : 0.46;
      ctx.fillRect(bx - barW * 0.5, volB - bh, barW, bh);
    }
    ctx.restore();

    // Golden VWAP Line
    ctx.save();
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 1.45;
    ctx.globalAlpha = 0.88;
    ctx.beginPath();
    for (let i = 0; i < todayPoints.length; i++) {
      const px = minToX(todayPoints[i].min);
      const py = priceToY(todayPoints[i].vwap);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.lineTo(liveX, priceToY(currentVwap));
    ctx.stroke();
    ctx.restore();

    // Smooth Intraday Price Curve
    ctx.save();
    ctx.strokeStyle = curveBright;
    ctx.lineWidth = 2.25;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < todayPoints.length; i++) {
      const px = minToX(todayPoints[i].min);
      const py = priceToY(todayPoints[i].price);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.lineTo(liveX, liveY);
    ctx.stroke();
    ctx.restore();

    // Today's B / S Pins (with realized +¥/-¥ tag on S pins!)
    for (let i = 0; i < todayPins.length; i++) {
      const pin = todayPins[i];
      const px = minToX(pin.min);
      const py = priceToY(pin.price);
      const isBuy = pin.type === 'B' || pin.type === 'BB';
      const isBig = pin.type === 'BB' || pin.type === 'SS';
      const r = isBig ? 6.8 : 5.6;

      ctx.save();
      ctx.fillStyle = isBuy ? UP_RED : (pin.win === false ? DOWN_GREEN_DEEP : '#B45309');
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isBig ? GOLD_LIGHT : '#FFFFFF';
      ctx.lineWidth = isBig ? 1.6 : 1.2;
      ctx.stroke();
      fillFittedText(ctx, isBuy ? 'B' : 'S', px, py + 0.5, 10, isBig ? 8.4 : 7.4, {
        weight: 900,
        color: '#FFFFFF',
      });
      if (!isBuy && pin.tag) {
        const tagOffY = py < mainT + 26 ? 13 : -12;
        fillFittedText(ctx, pin.tag, px, py + tagOffY, 52, 8.6, {
          weight: 900,
          color: pin.win === false ? DOWN_GREEN_BRIGHT : GOLD_LIGHT,
          strokeColor: 'rgba(6, 9, 19, 0.94)',
          strokeWidth: 2.8,
        });
      }
      ctx.restore();
    }

    // Live Horizontal Price Dashed Guide
    ctx.save();
    ctx.strokeStyle = curveCol;
    ctx.globalAlpha = 0.48;
    ctx.lineWidth = 1.05;
    drawDashedSegment(ctx, plotL, liveY, plotR, liveY, 4, 4);
    ctx.restore();

    // === EGGY RIDING DIRECTLY ON THE CURVE BEHIND THE LIVE DOT ("一直在线的点后面，骑在线上，追涨杀跌") ===
    const TRAIL_DIST = 23;
    let riderX = liveX - 18;
    let riderY = liveY;
    if (todayPoints.length > 0) {
      let acc = 0;
      let prevX = liveX;
      let prevY = liveY;
      let found = false;
      for (let i = todayPoints.length - 1; i >= 0; i--) {
        const vx = minToX(todayPoints[i].min);
        const vy = priceToY(todayPoints[i].price);
        const seg = Math.hypot(prevX - vx, prevY - vy);
        if (acc + seg >= TRAIL_DIST && seg > 0.001) {
          const frac = (TRAIL_DIST - acc) / seg;
          riderX = prevX + (vx - prevX) * frac;
          riderY = prevY + (vy - prevY) * frac;
          found = true;
          break;
        }
        acc += seg;
        prevX = vx;
        prevY = vy;
      }
      if (!found) {
        // Very start of 09:30 session: extend slightly left along initial tangent so Eggy stays behind the dot!
        const dx0 = liveX - prevX;
        const dy0 = liveY - prevY;
        const d0 = Math.hypot(dx0, dy0);
        if (d0 > 1.5) {
          riderX = liveX - (dx0 / d0) * 18;
          riderY = clamp(liveY - (dy0 / d0) * 18, mainT + 10, mainB - 10);
        } else {
          riderX = liveX - 18;
          riderY = liveY;
        }
      }
    }
    if (riderX > liveX - 13) riderX = liveX - 13;
    riderX = Math.max(plotL - 4, riderX);

    const lineAng = Math.atan2(liveY - riderY, Math.max(5, liveX - riderX));
    const isClimbing = lineAng < -0.09 || liveSlope > 0.045;
    const isPlunging = lineAng > 0.09 || liveSlope < -0.045;

    let surferImg;
    let eggyTilt = clamp(lineAng * 0.78, -0.56, 0.56);
    let actionJumpN = 0;
    let actionWobbleX = 0;
    let eggyStatusBubble = '';
    let eggyBubbleCol = GOLD_LIGHT;
    let saddleColor = isDayUp ? UP_RED : DOWN_GREEN;

    const actProg = curveAction.timer > 0 ? (1 - curveAction.timer / Math.max(0.1, curveAction.maxTimer)) : 0;
    if (curveAction.mode === 'buy_leap' && curveAction.timer > 0) {
      surferImg = assets.getEggy('red', 'cheer');
      actionJumpN = -Math.sin(actProg * Math.PI) * 13;
      eggyTilt = clamp(lineAng * 0.7 - 0.18, -0.62, 0.45);
      eggyStatusBubble = curveAction.text || '🚀追涨杀入!';
      eggyBubbleCol = GOLD_LIGHT;
      saddleColor = GOLD;
    } else if (curveAction.mode === 'sell_win' && curveAction.timer > 0) {
      surferImg = (Math.floor(t * 8) % 2 === 0) ? assets.getEggy('green', 'happy') : assets.getEggy('red', 'cheer');
      actionJumpN = -Math.abs(Math.sin(actProg * Math.PI * 2)) * 12;
      eggyStatusBubble = curveAction.text;
      eggyBubbleCol = GOLD_LIGHT;
      saddleColor = GOLD;
    } else if (curveAction.mode === 'sell_loss' && curveAction.timer > 0) {
      surferImg = actProg < 0.6 ? assets.getEggy('red', 'angry') : assets.getEggy('blue', 'sit');
      actionWobbleX = Math.sin(t * 36) * 2.8;
      eggyTilt = clamp(lineAng * 0.8 + 0.22, -0.35, 0.65);
      eggyStatusBubble = curveAction.text || '💸杀跌割肉!';
      eggyBubbleCol = DOWN_GREEN_BRIGHT;
      saddleColor = DOWN_GREEN;
    } else if (isClimbing) {
      // 追涨! Leaning uphill straddling the rising line behind the soaring dot!
      const runKey = ['walk', 'run2', 'run3'][Math.floor(t * 13) % 3];
      surferImg = assets.getEggy('red', runKey);
      actionJumpN = -Math.abs(Math.sin(t * 13)) * 3.0;
      saddleColor = UP_RED;
      eggyStatusBubble = pf.hasShares
        ? (pf.holdDiff >= 0 ? `🔥追涨 +¥${formatCompactYuan(pf.holdDiff)}` : '🔥骑线反弹!')
        : '🔥骑线追涨!';
      eggyBubbleCol = pf.hasShares && pf.holdDiff >= 0 ? GOLD_LIGHT : UP_RED_BRIGHT;
    } else if (isPlunging) {
      // 杀跌! Pitching downhill sliding down the falling green line behind the diving dot!
      surferImg = pf.hasShares ? assets.getEggy('red', 'angry') : assets.getEggy('blue', 'sit');
      actionWobbleX = Math.sin(t * 24) * 1.5;
      saddleColor = DOWN_GREEN;
      eggyStatusBubble = pf.hasShares
        ? `💨杀跌 ${formatSignedCompactYuan(pf.holdDiff)}`
        : '💨杀跌滑坡!';
      eggyBubbleCol = DOWN_GREEN_BRIGHT;
    } else if (pf.hasShares && pf.holdPct <= -5.5) {
      surferImg = assets.getEggy('green', 'sleep');
      eggyStatusBubble = `躺平 ${pf.holdPct.toFixed(1)}%`;
      eggyBubbleCol = DOWN_GREEN_BRIGHT;
      saddleColor = DOWN_GREEN;
    } else if (pf.hasShares) {
      if (pf.holdDiff >= 0.5) {
        surferImg = (Math.floor(t * 2.5) % 2 === 0) ? assets.getEggy('pink', 'pose') : assets.getEggy('green', 'happy');
        eggyStatusBubble = `骑线赚+${formatCompactYuan(pf.holdDiff)}`;
        eggyBubbleCol = GOLD_LIGHT;
        saddleColor = UP_RED;
      } else if (pf.holdDiff <= -0.5) {
        surferImg = assets.getEggy('blue', 'sit');
        eggyStatusBubble = `骑线亏${formatSignedCompactYuan(pf.holdDiff)}`;
        eggyBubbleCol = DOWN_GREEN_BRIGHT;
        saddleColor = DOWN_GREEN;
      } else {
        surferImg = assets.getEggy('yellow', 'walk');
        eggyStatusBubble = '骑线盯盘';
        eggyBubbleCol = '#E2E8F0';
      }
    } else {
      surferImg = (Math.floor(t * 1.4) % 2 === 0) ? assets.getEggy('yellow', 'walk') : assets.getEggy('pink', 'look');
      eggyStatusBubble = opCount === 0 ? '骑线蹲买点' : '空仓跟线';
      eggyBubbleCol = '#CBD5E1';
    }

    // Center Eggy straddling directly ON the curve at (riderX, riderY)!
    const normalOff = 6.5 - actionJumpN + Math.sin(t * 6.2) * 1.4 + Math.sin(eggyBounce * Math.PI) * 5.0;
    const eggX = riderX + Math.sin(lineAng) * normalOff + actionWobbleX;
    const eggY = clamp(riderY - Math.cos(lineAng) * normalOff, mainT + 14, mainB - 10);

    // Speed streaks / flame wake behind Eggy along the curve tangent when 追涨 or 杀跌!
    if (isClimbing || isPlunging || curveAction.timer > 0) {
      ctx.save();
      ctx.translate(riderX, riderY);
      ctx.rotate(lineAng);
      ctx.strokeStyle = isPlunging ? DOWN_GREEN_BRIGHT : (isClimbing ? GOLD_LIGHT : saddleColor);
      ctx.lineWidth = 1.8;
      ctx.lineCap = 'round';
      ctx.globalAlpha = 0.78;
      const dashShift = (t * 36) % 8;
      ctx.beginPath();
      ctx.moveTo(-14 - dashShift, -5);
      ctx.lineTo(-25 - dashShift, -5);
      ctx.moveTo(-16 - dashShift * 0.7, 0);
      ctx.lineTo(-29 - dashShift * 0.7, 0);
      ctx.moveTo(-14 - dashShift, 5);
      ctx.lineTo(-24 - dashShift, 5);
      ctx.stroke();
      ctx.restore();
    }

    // Curve-Straddling Saddle gripping directly onto (riderX, riderY)
    ctx.save();
    ctx.translate(riderX, riderY);
    ctx.rotate(lineAng);
    ctx.fillStyle = saddleColor;
    roundRectPath(ctx, -10, -3.2, 20, 6.4, 3.2);
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();

    // Sticker Rim Halo (`包边二创`) + Eggy riding astride the line!
    ctx.save();
    ctx.fillStyle = isPlunging
      ? 'rgba(0, 230, 118, 0.26)'
      : (isClimbing || (pf.hasShares && pf.holdDiff >= 0) ? 'rgba(250, 204, 21, 0.30)' : 'rgba(255, 255, 255, 0.24)');
    ctx.beginPath();
    ctx.arc(eggX, eggY + 1, 15.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    drawSprite(ctx, surferImg, eggX, eggY, 33, 33, {
      shadow: true,
      rot: eggyTilt,
    });

    // Sweat drops when 杀跌 / losing, or golden sparks when 追涨 / profiting
    if (curveAction.mode === 'sell_loss' || isPlunging || (pf.hasShares && pf.holdDiff < -25)) {
      ctx.fillStyle = '#38BDF8';
      const dropOff = (t * 24) % 8;
      ctx.beginPath();
      ctx.arc(eggX - 14, eggY - 8 + dropOff, 2.1, 0, Math.PI * 2);
      ctx.arc(eggX + 13, eggY - 6 + dropOff * 0.8, 1.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (curveAction.mode === 'sell_win' || isClimbing || (pf.hasShares && pf.holdDiff > 20)) {
      ctx.fillStyle = GOLD;
      ctx.beginPath();
      ctx.arc(eggX - 15, eggY - 10 - Math.sin(t * 9) * 2.5, 2.3, 0, Math.PI * 2);
      ctx.arc(eggX + 14, eggY - 8 + Math.cos(t * 9) * 2.5, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Draw the Leading Live Price Dot ON TOP in front of Eggy so Eggy visibly chases the dot!
    const pulseR = 5.8 + Math.sin(t * 8.0) * 1.9;
    ctx.save();
    ctx.fillStyle = curveCol;
    ctx.globalAlpha = 0.28;
    ctx.beginPath();
    ctx.arc(liveX, liveY, pulseR + 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(liveX, liveY, 4.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(liveX, liveY, 2.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (eggyStatusBubble && !scrub.active && chartPopups.length === 0) {
      const placeBelow = eggY < mainT + 44;
      const bubY = placeBelow ? eggY + 23 : eggY - 22;
      const clampedBubX = clamp(eggX - 4, plotL + 44, plotR - 44);
      const clampedBubY = clamp(bubY, mainT + 36, mainB - 10);
      drawBadge(ctx, clampedBubX, clampedBubY, eggyStatusBubble, {
        bg: 'rgba(8, 13, 28, 0.90)',
        color: eggyBubbleCol,
        border: saddleColor,
        fontSize: 8.6,
        padX: 5.5,
        h: 15.5,
        maxWidth: 88,
        noClamp: true,
      });
    }

    // Interactive Crosshair Scrub Overlay (Upper Intraday)
    if (scrub.active && scrub.pane === 'intraday' && todayPoints.length > 0) {
      const targetMin = clamp(((scrub.x - plotL) / plotW) * DAY_MINUTES, 0, dayMinute);
      let best = todayPoints[todayPoints.length - 1];
      let bestDist = Infinity;
      for (let i = 0; i < todayPoints.length; i++) {
        const d = Math.abs(todayPoints[i].min - targetMin);
        if (d < bestDist) {
          bestDist = d;
          best = todayPoints[i];
        }
      }
      const sx = minToX(best.min);
      const sy = priceToY(best.price);
      const spPct = prevClose > 0 ? ((best.price - prevClose) / prevClose) * 100 : 0;

      ctx.save();
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.55)';
      ctx.lineWidth = 1;
      drawDashedSegment(ctx, sx, mainT, sx, volB, 3, 3);
      drawDashedSegment(ctx, plotL, sy, plotR, sy, 3, 3);
      ctx.fillStyle = GOLD_LIGHT;
      ctx.beginPath();
      ctx.arc(sx, sy, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      drawBadge(
        ctx,
        plotL + plotW * 0.5,
        mainT + 22,
        `${minuteToClock(best.min)} · ${formatPrice(best.price)} (${formatSignedPct(spPct)}) · 均${formatPrice(best.vwap)}`,
        {
          bg: 'rgba(15, 23, 42, 0.95)',
          color: spPct >= 0 ? UP_RED_BRIGHT : DOWN_GREEN_BRIGHT,
          border: 'rgba(148, 163, 184, 0.45)',
          fontSize: 9.6,
          padX: 8,
          h: 19,
          maxWidth: plotW - 12,
          noClamp: true,
        },
      );
    } else if (chartBanner.timer > 0 && chartBanner.text) {
      const fade = clamp(chartBanner.timer / 0.30, 0, 1);
      ctx.save();
      ctx.globalAlpha = fade;
      drawBadge(ctx, plotL + plotW * 0.5, mainT + 22, chartBanner.text, {
        bg: chartBanner.bg,
        color: chartBanner.color,
        border: chartBanner.border,
        fontSize: 10.6,
        padX: 10,
        h: 21,
        maxWidth: plotW - 8,
        noClamp: true,
      });
      ctx.restore();
    }

    // Chart-scoped Prominent Floating Profit/Loss Popups
    for (let i = 0; i < chartPopups.length; i++) {
      const p = chartPopups[i];
      const alpha = clamp(p.life / 0.28, 0, 1);
      const px = clamp(p.x, plotL + 84, plotR - 84);
      const py = clamp(p.y, mainT + 42, mainB - 16);
      ctx.save();
      ctx.globalAlpha = alpha;
      fillFittedText(ctx, p.text, px, py, 176, 13.5, {
        weight: 900,
        color: p.color,
        strokeColor: 'rgba(6, 9, 19, 0.96)',
        strokeWidth: 4.5,
      });
      ctx.restore();
    }

    // Right Y-Axis Live Price + % Pill
    const tagY = clamp(liveY, mainT + 14, mainB - 12);
    ctx.fillStyle = curveCol;
    roundRectPath(ctx, plotR + 2, tagY - 11.5, axisW - 8, 23, 5);
    ctx.fill();
    fillFittedText(ctx, formatPrice(quotePrice), plotR + (axisW - 4) * 0.5, tagY - 3.5, axisW - 10, 9.4, {
      weight: 900,
      family: '"Arial Black", system-ui, sans-serif',
      color: isDayUp ? '#FFFFFF' : '#042F2E',
      minSize: 7.5,
    });
    fillFittedText(ctx, formatSignedPct(pf.dayPct), plotR + (axisW - 4) * 0.5, tagY + 6, axisW - 10, 7.9, {
      weight: 800,
      color: isDayUp ? GOLD_LIGHT : '#064E3B',
      minSize: 6.8,
    });

    ctx.restore();
  }

  function getAllDailyCandlesWithLive() {
    const list = dailyCandles.slice();
    list.push({
      playedDay: playedDays,
      prevClose,
      open: todayOpen,
      high: Math.max(todayHigh, animPrice),
      low: Math.min(todayLow, animPrice),
      close: animPrice,
      volume: todayVol,
      hasBuy: todayHasBuy,
      hasSell: todayHasSell,
      isLive: true,
    });
    return list;
  }

  function drawLowerDailyKPane(ctx, w, topY, botY, pf) {
    // Borderless tonal surface card matching Upper Intraday
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.38)';
    roundRectPath(ctx, 8, topY, w - 16, botY - topY, 12);
    ctx.fill();

    const axisW = 52;
    const plotL = 14;
    const plotR = w - axisW;
    const plotW = Math.max(160, plotR - plotL);
    const paneH = Math.max(110, botY - topY);
    const timeH = 14;
    const volH = Math.max(18, Math.round(paneH * 0.16));
    const volB = botY - timeH;
    const volT = volB - volH;
    const mainT = topY + 20;
    const mainB = volT - 6;
    const mainH = Math.max(68, mainB - mainT);

    const all = getAllDailyCandlesWithLive();
    const maxVis = 24;
    const vis = all.slice(Math.max(0, all.length - maxVis));
    if (vis.length === 0) {
      ctx.restore();
      return;
    }

    let lo = Infinity;
    let hi = -Infinity;
    let maxVol = 1.0;
    for (let i = 0; i < vis.length; i++) {
      if (vis[i].low < lo) lo = vis[i].low;
      if (vis[i].high > hi) hi = vis[i].high;
      if (vis[i].volume > maxVol) maxVol = vis[i].volume;
    }
    if (pf.hasShares && pf.avgCost > 0) {
      lo = Math.min(lo, pf.avgCost);
      hi = Math.max(hi, pf.avgCost);
    }
    const span = Math.max(prevClose * 0.06, hi - lo);
    const loP = Math.max(0.1, lo - span * 0.14);
    const hiP = hi + span * 0.14;
    const priceToY = (p) => clamp(mainB - ((p - loP) / (hiP - loP)) * mainH, mainT + 2, mainB - 2);

    // Lower Pane Sub-Header
    fillFittedText(ctx, '日K走势', plotL + 2, topY + 11, 54, 9.5, { weight: 800, align: 'left', color: '#94A3B8' });
    fillFittedText(ctx, 'MA5', plotL + 52, topY + 11, 34, 9, { weight: 800, align: 'left', color: GOLD });
    fillFittedText(ctx, 'MA10', plotL + 82, topY + 11, 38, 9, { weight: 800, align: 'left', color: MA10_CYAN });

    // Horizontal Price Grid
    for (let g = 0; g <= 2; g++) {
      const frac = g / 2;
      const gy = mainT + mainH * frac;
      const gp = hiP - (hiP - loP) * frac;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.07)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(plotL, gy);
      ctx.lineTo(plotR, gy);
      ctx.stroke();

      fillFittedText(ctx, formatPrice(gp), plotR + 4, gy, axisW - 8, 8.6, {
        weight: 700,
        align: 'left',
        color: '#64748B',
        minSize: 7.4,
      });
    }

    // Holding Cost Dashed Line on Daily K
    if (pf.hasShares && pf.avgCost > 0) {
      const cy = priceToY(pf.avgCost);
      ctx.save();
      ctx.strokeStyle = GOLD;
      ctx.globalAlpha = 0.65;
      ctx.lineWidth = 1.1;
      drawDashedSegment(ctx, plotL, cy, plotR, cy, 5, 4);
      ctx.restore();
    }

    const slotCount = Math.max(vis.length, 22);
    const stepX = plotW / slotCount;
    const bodyW = clamp(stepX * 0.64, 4.0, 9.0);
    const xStart = plotL + (slotCount - vis.length) * stepX;

    for (let i = 0; i < vis.length; i++) {
      const c = vis[i];
      const cxC = xStart + (i + 0.5) * stepX;
      const isUp = c.close >= c.open;
      const col = isUp ? UP_RED : DOWN_GREEN;
      const yH = priceToY(c.high);
      const yL = priceToY(c.low);
      const yO = priceToY(c.open);
      const yC = priceToY(c.close);
      const bTop = Math.min(yO, yC);
      const bH = Math.max(2.0, Math.abs(yC - yO));

      if (c.isLive) {
        ctx.save();
        ctx.fillStyle = col;
        ctx.globalAlpha = 0.14;
        ctx.fillRect(cxC - bodyW * 0.95, mainT, bodyW * 1.9, mainB - mainT);
        ctx.restore();
      }

      ctx.strokeStyle = col;
      ctx.lineWidth = 1.35;
      ctx.beginPath();
      ctx.moveTo(cxC, yH);
      ctx.lineTo(cxC, yL);
      ctx.stroke();

      ctx.fillStyle = col;
      ctx.fillRect(cxC - bodyW * 0.5, bTop, bodyW, bH);

      const vh = Math.max(2, (volH - 2) * clamp(c.volume / maxVol, 0.08, 1));
      ctx.save();
      ctx.globalAlpha = c.isLive ? 0.85 : 0.46;
      ctx.fillStyle = col;
      ctx.fillRect(cxC - bodyW * 0.44, volB - vh, bodyW * 0.88, vh);
      ctx.restore();

      if (c.hasBuy) {
        fillFittedText(ctx, 'B', cxC, Math.min(mainB - 3, yL + 8), 11, 8, { weight: 900, color: UP_RED_BRIGHT });
      }
      if (c.hasSell) {
        fillFittedText(ctx, 'S', cxC, Math.max(mainT + 5, yH - 8), 11, 8, { weight: 900, color: DOWN_GREEN_BRIGHT });
      }
    }

    // MA5 (Gold) & MA10 (Cyan)
    const drawMA = (period, color) => {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.35;
      ctx.beginPath();
      const baseIdx = all.length - vis.length;
      for (let i = 0; i < vis.length; i++) {
        const gi = baseIdx + i;
        let sum = 0;
        let cnt = 0;
        for (let k = Math.max(0, gi - period + 1); k <= gi; k++) {
          sum += all[k].close;
          cnt++;
        }
        const mx = xStart + (i + 0.5) * stepX;
        const my = priceToY(sum / cnt);
        if (i === 0) ctx.moveTo(mx, my);
        else ctx.lineTo(mx, my);
      }
      ctx.stroke();
      ctx.restore();
    };
    drawMA(5, GOLD);
    drawMA(10, MA10_CYAN);

    // Subtle Live Price Sync Hairline
    const isDayUp = pf.dayPct >= -0.004;
    const tagCol = isDayUp ? UP_RED : DOWN_GREEN;
    const ly = priceToY(animPrice);
    ctx.save();
    ctx.strokeStyle = tagCol;
    ctx.globalAlpha = 0.30;
    ctx.lineWidth = 1;
    drawDashedSegment(ctx, plotL, ly, plotR, ly, 4, 4);
    ctx.restore();

    // Interactive Crosshair Scrub Overlay (Lower Daily K)
    if (scrub.active && scrub.pane === 'daily' && vis.length > 0) {
      const idx = clamp(Math.floor((scrub.x - xStart) / stepX), 0, vis.length - 1);
      const c = vis[idx];
      const sx = xStart + (idx + 0.5) * stepX;
      const sy = priceToY(c.close);
      const pct = c.prevClose > 0 ? ((c.close - c.prevClose) / c.prevClose) * 100 : 0;
      const dayLabel = c.isLive
        ? `今日(第${playedDays}天)`
        : (c.playedDay > 0 ? `第${c.playedDay}天` : `历史${Math.abs(c.playedDay) + 1}日前`);

      ctx.save();
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.55)';
      ctx.lineWidth = 1;
      drawDashedSegment(ctx, sx, mainT, sx, volB, 3, 3);
      drawDashedSegment(ctx, plotL, sy, plotR, sy, 3, 3);
      ctx.fillStyle = GOLD_LIGHT;
      ctx.beginPath();
      ctx.arc(sx, sy, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      drawBadge(
        ctx,
        plotL + plotW * 0.5,
        mainT + 13,
        `${dayLabel} · 开${formatPrice(c.open)} 收${formatPrice(c.close)} (${formatSignedPct(pct)})`,
        {
          bg: 'rgba(15, 23, 42, 0.95)',
          color: pct >= 0 ? UP_RED_BRIGHT : DOWN_GREEN_BRIGHT,
          border: 'rgba(148, 163, 184, 0.45)',
          fontSize: 9.4,
          padX: 8,
          h: 18,
          maxWidth: plotW - 12,
          noClamp: true,
        },
      );
    }

    const timeY = botY - 5;
    fillFittedText(ctx, '过往历史日K (按住查价)', plotL + 2, timeY, 130, 8.6, { weight: 700, align: 'left', color: '#64748B' });
    fillFittedText(ctx, `今日 (第${playedDays}天)`, plotR - 2, timeY, 86, 8.8, { weight: 800, align: 'right', color: GOLD_LIGHT });

    // Right Axis Live Price Pill
    const tagY = clamp(ly, mainT + 10, mainB - 10);
    ctx.fillStyle = tagCol;
    roundRectPath(ctx, plotR + 2, tagY - 9, axisW - 8, 18, 4);
    ctx.fill();
    fillFittedText(ctx, formatPrice(quotePrice), plotR + (axisW - 4) * 0.5, tagY + 0.5, axisW - 10, 9.0, {
      weight: 900,
      color: isDayUp ? '#FFFFFF' : '#042F2E',
      minSize: 7.4,
    });

    ctx.restore();
  }

  function drawBottomDock(ctx, pf) {
    const hasShares = pf.hasShares && pf.posValue >= 0.5;
    const isNegOrNoCash = pf.equity <= 0 || cash <= 1.0;

    const drawActionPill = (rect, label, opts, pressVal) => {
      const s = 1 - pressVal * 0.035;
      const cxB = rect.x + rect.w * 0.5;
      const cyB = rect.y + rect.h * 0.5;
      ctx.save();
      if (pressVal > 0.01) {
        ctx.translate(cxB, cyB);
        ctx.scale(s, s);
        ctx.translate(-cxB, -cyB);
      }
      drawPillButton(ctx, rect, label, { ...opts, pressed: pressVal > 0.45 });
      ctx.restore();
    };

    // 1. 买入 1k (always active; shows 融资 +¥1,000 when cash <= 0)
    drawActionPill(
      buy1kRect,
      '买入 1k',
      {
        bg: UP_RED,
        bgBottom: UP_RED_DEEP,
        border: GOLD_LIGHT,
        text: '#FFFFFF',
        fontSize: cash < 1.0 ? 16.5 : 18.5,
        subLabel: cash < 1.0 ? '融资 +¥1,000' : '',
        radius: 22,
        shimmer: t,
      },
      btnPress.buy1k,
    );

    // 2. 卖出 1k (crisp matte dark-slate when empty -> bright emerald when holding!)
    if (hasShares) {
      const isClear = pf.posValue <= LOT_AMOUNT + 0.5;
      drawActionPill(
        sell1kRect,
        '卖出 1k',
        {
          bg: DOWN_GREEN,
          bgBottom: DOWN_GREEN_DEEP,
          border: '#FFFFFF',
          text: '#042F2E',
          fontSize: isClear ? 16.5 : 18.5,
          subLabel: isClear ? `清仓 ¥${formatCompactYuan(pf.posValue)}` : '',
          radius: 22,
          shimmer: t + 0.6,
        },
        btnPress.sell1k,
      );
    } else {
      drawMatteDisabledPill(ctx, sell1kRect, '卖出 1k', '', 17.5, 22);
    }

    // 3. Bottom-Right Ergonomic 分享 Button (Row 1 right slot — right above Douyin's native 🔊!)
    {
      const r = shareBtnRect;
      const pressVal = btnPress.share;
      const s = 1 - pressVal * 0.04;
      const cxB = r.x + r.w * 0.5;
      const cyB = r.y + r.h * 0.5;
      const dyOff = pressVal > 0.45 ? 3 : 0;
      const glowActive = pf.returnPct >= 15 || opCount >= 3;

      ctx.save();
      if (pressVal > 0.01) {
        ctx.translate(cxB, cyB);
        ctx.scale(s, s);
        ctx.translate(-cxB, -cyB);
      }

      if (!dyOff) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
        roundRectPath(ctx, r.x, r.y + 4, r.w, r.h, 16);
        ctx.fill();
      }
      ctx.fillStyle = '#0F172A';
      roundRectPath(ctx, r.x, r.y + dyOff, r.w, r.h, 16);
      ctx.fill();
      ctx.fillStyle = glowActive ? '#263452' : '#1E293B';
      roundRectPath(ctx, r.x, r.y + dyOff, r.w, r.h - 4, 16);
      ctx.fill();

      ctx.strokeStyle = glowActive ? GOLD_LIGHT : GOLD;
      ctx.lineWidth = glowActive ? 2.2 : 1.7;
      roundRectPath(ctx, r.x, r.y + dyOff, r.w, r.h, 16);
      ctx.stroke();

      drawShareVectorIcon(ctx, cxB, r.y + dyOff + 16.5, 13.5, GOLD_LIGHT);
      fillFittedText(ctx, '分享', cxB, r.y + dyOff + 35.5, r.w - 8, 11.8, {
        weight: 900,
        color: GOLD_LIGHT,
        minSize: 10,
      });
      ctx.restore();
    }

    // 4. 全仓买入
    drawActionPill(
      buyAllRect,
      '全仓买入',
      {
        bg: '#881337',
        bgBottom: '#4C0519',
        border: GOLD,
        text: GOLD_LIGHT,
        fontSize: 14.5,
        subLabel: isNegOrNoCash ? '融资 +¥1,000' : `买入 ¥${formatCompactYuan(cash)}`,
        radius: 19,
      },
      btnPress.buyAll,
    );

    // 5. 全仓卖出 (shows exact total sell amount & profit/loss!)
    if (hasShares) {
      const sellAllSub = `全部 ¥${formatCompactYuan(pf.posValue)} · ${pf.holdDiff >= -0.004 ? '盈' : '亏'}${formatSignedCompactYuan(pf.holdDiff)}`;
      drawActionPill(
        sellAllRect,
        '全仓卖出',
        {
          bg: '#065F46',
          bgBottom: '#064E3B',
          border: DOWN_GREEN_BRIGHT,
          text: '#ECFDF5',
          fontSize: 14.5,
          subLabel: sellAllSub,
          radius: 19,
        },
        btnPress.sellAll,
      );
    } else {
      drawMatteDisabledPill(ctx, sellAllRect, '全仓卖出', '当前空仓', 14.0, 19);
    }
  }

  function drawEdgePulse(ctx, w, h) {
    if (edgePulse.alpha <= 0.008) return;
    ctx.save();
    ctx.strokeStyle = edgePulse.color;
    ctx.globalAlpha = edgePulse.alpha;
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    ctx.restore();
  }

  function drawShareCardModal(ctx, w, h, pf) {
    if (!shareOpen) {
      modalCardRect = null;
      modalContinueRect = null;
      modalResetRect = null;
      return;
    }

    ctx.save();
    ctx.fillStyle = 'rgba(5, 8, 18, 0.88)';
    ctx.fillRect(0, 0, w, h);

    const topSafe = Math.max(70, Math.round(h * 0.105));
    const botSafe = Math.max(26, Math.round(h * 0.04));
    const availH = Math.max(330, h - topSafe - botSafe);

    const cw = Math.min(w - 28, 342);
    const ch = Math.min(availH, 468);
    const midX = Math.round(w * 0.5);
    const cx = Math.round(midX - cw * 0.5);
    const cy = Math.round(topSafe + Math.max(0, (availH - ch) * 0.5));
    const k = clamp(ch / 468, 0.78, 1.0);
    modalCardRect = { x: cx, y: cy, w: cw, h: ch };

    const isProfit = pf.netProfit >= -0.004;
    const accent = isProfit ? UP_RED : DOWN_GREEN;
    const rank = getRankTitle(pf, opCount);

    ctx.fillStyle = '#0D1428';
    roundRectPath(ctx, cx, cy, cw, ch, 24);
    ctx.fill();
    ctx.strokeStyle = isProfit ? GOLD : DOWN_GREEN;
    ctx.lineWidth = 3;
    roundRectPath(ctx, cx, cy, cw, ch, 24);
    ctx.stroke();

    let curY = cy + Math.round(16 * k);
    const titleStr = `${STOCK_NAME} · 蛋仔炒股战绩单`;
    const titleSz = Math.round(18 * k);
    ctx.font = `900 ${titleSz}px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif`;
    const titleW = Math.min(cw - 56, ctx.measureText(titleStr).width);
    const iconSz = Math.round(15 * k);
    const groupW = iconSz + 8 + titleW;
    const groupStartX = midX - groupW * 0.5;
    drawTrendVectorIcon(ctx, groupStartX + iconSz * 0.5, curY + 12, iconSz, isProfit ? UP_RED_BRIGHT : DOWN_GREEN_BRIGHT);
    fillFittedText(ctx, titleStr, groupStartX + iconSz + 8 + titleW * 0.5, curY + 12, cw - 56, titleSz, {
      weight: 900,
      color: GOLD_LIGHT,
      minSize: 13,
    });
    curY += Math.round(30 * k);

    const eggImg = pf.equity < 0
      ? assets.getEggy('green', 'sleep')
      : (pf.returnPct >= 20
        ? assets.getEggy('red', 'cheer')
        : (isProfit ? assets.getEggy('yellow', 'pose') : assets.getEggy('blue', 'sit')));
    const imgH = Math.round(68 * k);
    drawSprite(ctx, eggImg, midX, curY + imgH * 0.5, imgH, imgH, { shadow: true });
    curY += imgH + Math.round(4 * k);

    drawBadge(ctx, midX, curY + Math.round(11 * k), rank.label, {
      bg: rank.bg,
      color: rank.color,
      border: rank.border,
      fontSize: Math.round(11.5 * k),
      padX: 12,
      h: Math.round(22 * k),
      noClamp: true,
    });
    curY += Math.round(28 * k);

    // 4 Core Share Metrics Box: 收益金额 (总资产 + 当前持仓) + 实盘天数 / 收益率 / 操作次数
    const boxW = cw - 28;
    const boxH = Math.round(154 * k);
    const boxX = Math.round(midX - boxW * 0.5);
    ctx.fillStyle = '#141E38';
    roundRectPath(ctx, boxX, curY, boxW, boxH, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const subInfo = pf.hasShares
      ? `总资产 ${formatAssetMoney(pf.equity)} · 持仓 ¥${formatCompactYuan(pf.posValue)}`
      : `当前总资产 ${formatAssetMoney(pf.equity)} (本金 ¥1,000)`;
    fillFittedText(
      ctx,
      `收益金额 (${subInfo})`,
      midX,
      curY + Math.round(21 * k),
      boxW - 18,
      Math.round(11.2 * k),
      { weight: 700, color: '#94A3B8', minSize: 8.8 },
    );
    fillFittedText(ctx, formatSignedMoney(pf.netProfit), midX, curY + Math.round(54 * k), boxW - 22, Math.round(31 * k), {
      weight: 900,
      family: '"Arial Black", "PingFang SC", system-ui, sans-serif',
      color: accent,
      minSize: 18,
    });

    const divY = curY + Math.round(84 * k);
    const colW = boxW / 3;
    const col1X = Math.round(boxX + colW * 0.5);
    const col2X = Math.round(boxX + colW * 1.5);
    const col3X = Math.round(boxX + colW * 2.5);

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(boxX + 12, divY);
    ctx.lineTo(boxX + boxW - 12, divY);
    ctx.moveTo(Math.round(boxX + colW), divY + 8);
    ctx.lineTo(Math.round(boxX + colW), curY + boxH - 8);
    ctx.moveTo(Math.round(boxX + colW * 2), divY + 8);
    ctx.lineTo(Math.round(boxX + colW * 2), curY + boxH - 8);
    ctx.stroke();

    fillFittedText(ctx, '实盘天数', col1X, divY + Math.round(18 * k), colW - 10, Math.round(11 * k), { weight: 700, color: '#94A3B8', minSize: 9 });
    fillFittedText(ctx, `${playedDays} 天`, col1X, divY + Math.round(43 * k), colW - 10, Math.round(18 * k), { weight: 900, color: GOLD_LIGHT, minSize: 12 });

    fillFittedText(ctx, '收益率', col2X, divY + Math.round(18 * k), colW - 8, Math.round(11 * k), { weight: 700, color: '#94A3B8', minSize: 9 });
    fillFittedText(ctx, formatSignedPct(pf.returnPct), col2X, divY + Math.round(43 * k), colW - 8, Math.round(17.5 * k), {
      weight: 900,
      family: '"Arial Black", "PingFang SC", system-ui, sans-serif',
      color: accent,
      minSize: 11,
    });

    fillFittedText(ctx, '操作次数', col3X, divY + Math.round(18 * k), colW - 10, Math.round(11 * k), { weight: 700, color: '#94A3B8', minSize: 9 });
    fillFittedText(ctx, `${opCount} 次`, col3X, divY + Math.round(43 * k), colW - 10, Math.round(18 * k), { weight: 900, color: '#F8FAFC', minSize: 12 });

    curY += boxH + Math.round(11 * k);
    fillFittedText(ctx, '✦ 战绩海报已生成 · 直接截图即可分享晒单 ✦', midX, curY + Math.round(8 * k), cw - 24, Math.round(11.5 * k), {
      weight: 700,
      color: GOLD_LIGHT,
    });
    curY += Math.round(23 * k);

    const btnW = cw - 38;
    const btnX = Math.round(midX - btnW * 0.5);
    const btn1H = Math.max(40, Math.round(44 * k));
    modalContinueRect = { x: btnX, y: curY, w: btnW, h: btn1H };
    drawPillButton(ctx, modalContinueRect, '返回继续盯盘', {
      bg: GOLD,
      bgBottom: '#D97706',
      text: '#111827',
      fontSize: Math.round(17 * k),
    });

    curY += btn1H + Math.round(8 * k);
    const btn2H = Math.max(35, Math.round(37 * k));
    modalResetRect = { x: btnX, y: curY, w: btnW, h: btn2H };
    drawPillButton(ctx, modalResetRect, '重置 ¥1,000 新开局', {
      bg: '#1E293B',
      bgBottom: '#0F172A',
      border: 'rgba(148, 163, 184, 0.35)',
      text: '#CBD5E1',
      fontSize: Math.round(13.5 * k),
    });

    ctx.restore();
  }

  function pointer(type, pt) {
    if (type === 'pointerup' || type === 'pointercancel') {
      heldBtn = null;
      if (scrub.active) scrub.active = false;
      return;
    }

    if (type === 'pointermove') {
      if (scrub.active && !shareOpen) {
        scrub.x = pt.x;
      }
      return;
    }

    if (type !== 'pointerdown') return;
    audio.unlock();

    if (shareOpen) {
      if (modalContinueRect && hitRect(pt, modalContinueRect)) {
        audio.play('click', 0.65);
        vibrateLight();
        shareOpen = false;
        return;
      }
      if (modalResetRect && hitRect(pt, modalResetRect)) {
        audio.play('boing', 0.72);
        vibrateLight();
        resetGame();
        return;
      }
      if (modalCardRect && !hitRect(pt, modalCardRect)) {
        audio.play('click', 0.55);
        shareOpen = false;
      }
      return;
    }

    if (hitRect(pt, shareBtnRect)) {
      heldBtn = 'share';
      btnPress.share = 1.0;
      vibrateLight();
      audio.play('win', 0.68);
      shareOpen = true;
      return;
    }

    if (hitRect(pt, speedBtnRect)) {
      speedMult = speedMult === 1 ? 2 : 1;
      vibrateLight();
      audio.play('click', 0.62, speedMult === 2 ? 1.24 : 0.96);
      showChartBanner(
        speedMult === 2 ? '▶▶ 已开启 2x 极速跑盘' : '▶ 已切回 1x 标准实盘速度',
        GOLD_LIGHT,
        'rgba(250, 204, 21, 0.45)',
        1.4,
      );
      return;
    }

    if (hitRect(pt, buy1kRect)) {
      heldBtn = 'buy1k';
      handleBuy1k();
      return;
    }
    if (hitRect(pt, sell1kRect)) {
      heldBtn = 'sell1k';
      handleSell1k();
      return;
    }
    if (hitRect(pt, buyAllRect)) {
      heldBtn = 'buyAll';
      handleBuyAll();
      return;
    }
    if (hitRect(pt, sellAllRect)) {
      heldBtn = 'sellAll';
      handleSellAll();
      return;
    }

    // Safe-zone chart crosshair inspection (excludes left return edge & right 44pt back-swipe edge!)
    const m = lastLayout || computeLayout(viewW, viewH);
    if (pt.x > 26 && pt.x < viewW - 50) {
      if (pt.y >= m.intradayTop && pt.y <= m.intradayBot) {
        scrub.active = true;
        scrub.pane = 'intraday';
        scrub.x = pt.x;
        scrub.pointerId = pt.id ?? 0;
      } else if (pt.y >= m.dailyTop && pt.y <= m.dailyBot) {
        scrub.active = true;
        scrub.pane = 'daily';
        scrub.x = pt.x;
        scrub.pointerId = pt.id ?? 0;
      }
    }
  }

  function draw(ctx, w, h) {
    drawCachedBg(ctx, w, h, '#060913', '#0B1122', '#080D1B');
    const m = computeLayout(w, h);
    const pf = getPortfolio();

    ctx.save();
    juice.applyShake(ctx, w, h);
    drawAccountDashboardHeader(ctx, m, pf);
    drawUpperIntradayPane(ctx, w, m.intradayTop, m.intradayBot, pf);
    drawLowerDailyKPane(ctx, w, m.dailyTop, m.dailyBot, pf);
    drawBottomDock(ctx, pf);
    ctx.restore();

    drawEdgePulse(ctx, w, h);
    juice.draw(ctx);
    drawShareCardModal(ctx, w, h, pf);
  }

  seedHistoryAndStartLive();

  return {
    playable() { return true; },
    layout(w, h) { computeLayout(w, h); },
    update,
    pointer,
    draw,
    restart() { resetGame(); },
    cancel() {
      heldBtn = null;
      scrub.active = false;
    },
  };
}
