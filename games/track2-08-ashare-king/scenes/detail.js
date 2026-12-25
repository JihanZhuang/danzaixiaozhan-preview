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
const MA10_CYAN = '#38BDF8';

const STOCK_NAME = '易中天';
const INITIAL_CAPITAL = 1000.0;
const LOT_AMOUNT = 1000.0;
const DAY_MINUTES = 240; // 09:30-11:30 (120m) + 13:00-15:00 (120m)
const TICK_MINUTES = 2; // 120 ticks per full trading day
// ~2.9x faster than previous 78s/day -> ~26.4s per full day at 1x, ~13.2s at 2x,
// while discrete quote updates every 0.22s keep digits crisp without 60Hz blur!
const TICK_INTERVAL_1X = 0.22;
const TICK_INTERVAL_2X = 0.11;
const PRE_HISTORY_DAYS = 22; // Pre-entry historical daily K-lines so past trend is visible from second 0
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

export function createDetail(progress, bridge) {
  const audio = progress.audio || (progress.audio = createAudio('../../shared/sfx/'));
  const assets = progress.assets || (progress.assets = createAssetBank('../../shared/assets/'));
  const juice = createJuice();

  assets.preload([
    ['eggies', 'yellow_pose'],
    ['eggies', 'yellow_look'],
    ['eggies', 'red_cheer'],
    ['eggies', 'red_wave'],
    ['eggies', 'red_angry'],
    ['eggies', 'blue_sit'],
    ['eggies', 'green_sleep'],
    ['eggies', 'green_happy'],
  ]);

  let viewW = 390;
  let viewH = 844;
  let t = 0;

  let speedMult = 1; // 1x (~26.4s/day brisk & readable) | 2x (~13.2s/day turbo)

  // Portfolio & Session Stats
  let cash = INITIAL_CAPITAL;
  let shares = 0;
  let costBasisTotal = 0;
  let opCount = 0;
  let playedDays = 1; // Actual days played by the user! Starts at Day 1, increments each day!
  let shareOpen = false;
  let eggyBounce = 0;
  let shockTimer = 0;
  let tickFlash = 0;
  let btnPress = { buy1k: 0, sell1k: 0, buyAll: 0, sellAll: 0 };
  let orderToast = { text: '', color: GOLD_LIGHT, timer: 0 };

  // Historical Daily Candlesticks (pre-entry history + user's played days)
  // { playedDay: <=0 for pre-history, >=1 for player's days, open, high, low, close, volume, hasBuy, hasSell }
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

  const todayPoints = []; // [{ min, price, vwap }]
  const todayVolBuckets = []; // 60 buckets (4 min each)
  const todayPins = []; // [{ min, price, type: 'B'|'BB'|'S'|'SS' }]

  let displaySpanPct = 0.036;
  let liveHeadX = 200;
  let liveHeadY = 300;

  // Interactive Hitboxes
  let shareBtnRect = { x: 290, y: 114, w: 68, h: 30 };
  let speedBtnRect = { x: 332, y: 160, w: 42, h: 21 };
  let buy1kRect = { x: 50, y: 714, w: 138, h: 46 };
  let sell1kRect = { x: 202, y: 714, w: 138, h: 46 };
  let buyAllRect = { x: 50, y: 768, w: 138, h: 40 };
  let sellAllRect = { x: 202, y: 768, w: 138, h: 40 };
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
    if (r < 0.32) {
      macroBias = 0.00055 + Math.random() * 0.00060;
      macroDaysLeft = 3 + Math.floor(Math.random() * 4);
    } else if (r < 0.60) {
      macroBias = -(0.00050 + Math.random() * 0.00058);
      macroDaysLeft = 2 + Math.floor(Math.random() * 4);
    } else {
      macroBias = (Math.random() - 0.5) * 0.00042;
      macroDaysLeft = 2 + Math.floor(Math.random() * 3);
    }
  }

  function rollIntradayWave() {
    const devPct = (quotePrice - prevClose) / prevClose;
    const pull = -devPct * 0.017;
    const r = Math.random();

    if (r < 0.28) {
      waveDrift = 0.0011 + Math.random() * 0.0013 + macroBias + pull;
      waveVol = 0.0015;
      waveTicksLeft = 9 + Math.floor(Math.random() * 11);
    } else if (r < 0.56) {
      waveDrift = -(0.0011 + Math.random() * 0.0013) + macroBias + pull;
      waveVol = 0.0016;
      waveTicksLeft = 9 + Math.floor(Math.random() * 11);
    } else if (r < 0.74) {
      const dir = Math.random() < (0.51 - devPct * 2.1) ? 1 : -1;
      waveDrift = dir * (0.0023 + Math.random() * 0.0018);
      waveVol = 0.0022;
      waveTicksLeft = 5 + Math.floor(Math.random() * 7);
    } else {
      const toVwap = (currentVwap - quotePrice) / prevClose;
      waveDrift = toVwap * 0.08 + (Math.random() - 0.5) * 0.0006;
      waveVol = 0.0010;
      waveTicksLeft = 10 + Math.floor(Math.random() * 10);
    }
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
    tickVel = clamp(tickVel, -0.0085, 0.0085);
    const stepPct = clamp(tickVel + randn() * waveVol * 0.55, -0.011, 0.011);

    const rawNext = quotePrice * (1 + stepPct);
    const nextRounded = +clamp(rawNext, limitDown, limitUp).toFixed(2);
    quotePrice = Math.max(0.50, nextRounded);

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

    // Pre-generate 22 historical days (playedDay = -21 .. 0) so the bottom 日K chart looks rich immediately,
    // while player's actual playedDays starts cleanly at Day 1!
    let runningClose = +(20.0 + Math.random() * 14.0).toFixed(2);
    for (let d = 0; d < PRE_HISTORY_DAYS; d++) {
      beginNewTradingDay(runningClose, 120, true);
      archiveCompletedDay(d - PRE_HISTORY_DAYS + 1); // -21 .. 0
      runningClose = quotePrice;
    }

    // Start player's Day 1 at 10:30 (30 ticks = 60 mins already formed)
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
    eggyBounce = 0;
    shockTimer = 0;
    tickFlash = 0;
    orderToast = { text: '', color: GOLD_LIGHT, timer: 0 };
    juice.clear();
    seedHistoryAndStartLive();
  }

  function getPortfolio() {
    const posValue = shares > 0 ? shares * quotePrice : 0;
    const avgCost = shares > 0 ? costBasisTotal / shares : 0;
    const equity = cash + posValue; // CAN BE NEGATIVE!
    const holdDiff = shares > 0 ? posValue - costBasisTotal : 0;
    const holdPct = costBasisTotal > 0 ? (holdDiff / costBasisTotal) * 100 : 0;
    const netProfit = equity - INITIAL_CAPITAL;
    const returnPct = (netProfit / INITIAL_CAPITAL) * 100;
    const dayPct = prevClose > 0 ? ((quotePrice - prevClose) / prevClose) * 100 : 0;
    return {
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

  function setOrderToast(text, color) {
    orderToast = { text, color, timer: 2.0 };
  }

  function executeBuy(amount, isAllInBtn) {
    const buyAmt = Math.max(1, amount);
    const fillPrice = quotePrice;
    shares += buyAmt / fillPrice;
    costBasisTotal += buyAmt;
    cash -= buyAmt;
    opCount++;
    todayHasBuy = true;
    eggyBounce = 1.0;

    todayPins.push({
      min: dayMinute,
      price: fillPrice,
      type: isAllInBtn && buyAmt > LOT_AMOUNT + 1 ? 'BB' : 'B',
    });
    if (todayPins.length > 26) todayPins.shift();

    const isMargin = cash < -0.5;
    audio.play('click', 0.78, isAllInBtn ? 1.18 : 1.08);
    audio.play('jump', 0.48, isAllInBtn ? 1.20 : 1.10);
    juice.punch(isAllInBtn ? 6 : 4, 0, -1, 0.012);
    juice.ring(liveHeadX, liveHeadY, isAllInBtn ? 60 : 44, UP_RED);

    const msg = isAllInBtn && buyAmt > LOT_AMOUNT + 1
      ? `🔥 全仓买入 ¥${formatCompactYuan(buyAmt)} · @${formatPrice(fillPrice)}`
      : (isMargin
        ? `💳 融资买 +¥1,000 · @${formatPrice(fillPrice)}`
        : `✅ 买入 +¥${formatCompactYuan(buyAmt)} · @${formatPrice(fillPrice)}`);
    setOrderToast(msg, GOLD_LIGHT);
  }

  function handleBuy1k() {
    btnPress.buy1k = 1.0;
    executeBuy(LOT_AMOUNT, false);
  }

  function handleBuyAll() {
    btnPress.buyAll = 1.0;
    const pf = getPortfolio();
    // If total assets are negative (equity <= 0) or positive cash <= 1, 全仓买入 buys +1k only
    const buyAmt = (pf.equity > 0 && cash > 1.0) ? cash : LOT_AMOUNT;
    executeBuy(buyAmt, true);
  }

  function executeSell(amount, isSellAll) {
    const fillPrice = quotePrice;
    const posValue = shares * fillPrice;
    if (shares <= 0.00001 || posValue < 0.5) {
      audio.play('click', 0.45, 0.88);
      setOrderToast('当前空仓 · 请先点【买入 1k】建仓', '#94A3B8');
      return;
    }

    const sellAllNow = isSellAll || posValue <= amount + 0.5;
    const sellAmt = sellAllNow ? posValue : amount;
    const frac = clamp(sellAmt / posValue, 0, 1);
    const soldCost = costBasisTotal * frac;
    const realizedDiff = sellAmt - soldCost;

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

    const newEq = cash + shares * fillPrice;
    progress.score = Math.max(progress.score || 0, Math.round(newEq));

    todayPins.push({
      min: dayMinute,
      price: fillPrice,
      type: sellAllNow ? 'SS' : 'S',
    });
    if (todayPins.length > 26) todayPins.shift();

    if (realizedDiff >= -0.004) {
      audio.play('coin', 0.84, sellAllNow ? 1.14 : 1.06);
      if (sellAllNow && realizedDiff >= 150) audio.play('win', 0.72, 1.06);
      juice.punch(sellAllNow ? 7.5 : 5, 0, -1, 0.014);
      juice.ring(liveHeadX, liveHeadY, sellAllNow ? 70 : 50, UP_RED);
      juice.burst(liveHeadX, liveHeadY, sellAllNow ? 14 : 8, [UP_RED, GOLD, GOLD_LIGHT, '#FFFFFF'], 210, 5.5);
      const act = sellAllNow ? '全仓卖' : '卖1k';
      setOrderToast(`💰 ${act} @${formatPrice(fillPrice)} · 落袋 ${formatSignedMoney(realizedDiff)}`, GOLD_LIGHT);
    } else {
      shockTimer = 1.1;
      audio.play('crack', 0.62, 1.02);
      juice.punch(6, 0, 1, 0.013);
      juice.ring(liveHeadX, liveHeadY, 52, DOWN_GREEN);
      const act = sellAllNow ? '全仓卖' : '卖1k';
      setOrderToast(`📉 ${act} @${formatPrice(fillPrice)} · 止损 ${formatSignedMoney(realizedDiff)}`, DOWN_GREEN_BRIGHT);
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

    // Hierarchy:
    // Row 1 (HERO): Own Total Asset (¥1,000.00) + Eggy on left, Share Pill on right
    // Row 2 (OWN P&L): Cumulative Profit, Return %, Position / Toast
    // Row 3 (STOCK): 易中天 + Stock Price + Intraday % on left, Day/Clock + 1x/2x on right
    const row1Y = safe.top + 17;
    const row2Y = safe.top + 41;
    const row3Y = safe.top + 63;

    const rightSafe = bridge.getRightSafeX(row1Y, 12);
    const shareW = 68;
    const shareH = 30;
    shareBtnRect = {
      x: Math.round(Math.min(w - shareW - 14, rightSafe - shareW)),
      y: Math.round(row1Y - shareH * 0.5 + 2),
      w: shareW,
      h: shareH,
    };

    const speedW = 42;
    const speedH = 20;
    speedBtnRect = {
      x: Math.round(w - speedW - 14),
      y: Math.round(row3Y - speedH * 0.5),
      w: speedW,
      h: speedH,
    };

    // Bottom 2x2 Trading Pad (strictly clear of bottom-right native audio icon!)
    const row1H = 46;
    const row2H = 40;
    const gapY = 8;
    const padH = row1H + gapY + row2H;
    const padTop = safe.bottom - padH - 6;
    const symW = bridge.getSymSafeWidth(padTop + padH * 0.5, 48);
    const totalBtnW = Math.min(288, Math.max(218, symW));
    const gapX = 10;
    const singleW = Math.floor((totalBtnW - gapX) * 0.5);
    const startX = Math.round(cx - totalBtnW * 0.5);

    buy1kRect = { x: startX, y: padTop, w: singleW, h: row1H };
    sell1kRect = { x: startX + singleW + gapX, y: padTop, w: singleW, h: row1H };
    buyAllRect = { x: startX, y: padTop + row1H + gapY, w: singleW, h: row2H };
    sellAllRect = { x: startX + singleW + gapX, y: padTop + row1H + gapY, w: singleW, h: row2H };

    // Dual-Pane Chart Area: Top = 今日分时图 (~53%), Bottom = 日K走势 (~47%)
    const chartTop = row3Y + 16;
    const chartBot = padTop - 8;
    const totalChartH = Math.max(240, chartBot - chartTop);
    const intradayH = Math.round(totalChartH * 0.53);
    const intradayTop = chartTop;
    const intradayBot = intradayTop + intradayH;
    const dailyTop = intradayBot + 6;
    const dailyBot = chartBot;

    return {
      safe,
      cx,
      row1Y,
      row2Y,
      row3Y,
      intradayTop,
      intradayBot,
      dailyTop,
      dailyBot,
    };
  }

  function update(dt) {
    t += dt;
    if (eggyBounce > 0) eggyBounce = Math.max(0, eggyBounce - dt * 4.2);
    if (shockTimer > 0) shockTimer = Math.max(0, shockTimer - dt * 1.4);
    if (Math.abs(tickFlash) > 0.01) tickFlash *= Math.exp(-8.5 * dt);
    else tickFlash = 0;
    if (orderToast.timer > 0) orderToast.timer = Math.max(0, orderToast.timer - dt);
    btnPress.buy1k = Math.max(0, btnPress.buy1k - dt * 6.5);
    btnPress.sell1k = Math.max(0, btnPress.sell1k - dt * 6.5);
    btnPress.buyAll = Math.max(0, btnPress.buyAll - dt * 6.5);
    btnPress.sellAll = Math.max(0, btnPress.sellAll - dt * 6.5);

    const tickInterval = speedMult === 2 ? TICK_INTERVAL_2X : TICK_INTERVAL_1X;

    if (dayMinute >= DAY_MINUTES) {
      animPrice = quotePrice;
      animMin = DAY_MINUTES;
      closeHoldTimer += dt;
      if (closeHoldTimer >= 0.65) {
        const closedPct = prevClose > 0 ? ((quotePrice - prevClose) / prevClose) * 100 : 0;
        const finishedDay = playedDays;
        archiveCompletedDay(finishedDay);
        playedDays++;
        beginNewTradingDay(quotePrice, 3, false);
        setOrderToast(
          `🔔 第${finishedDay}天收盘 ${formatSignedPct(closedPct)} · 进入第${playedDays}天`,
          closedPct >= 0 ? GOLD_LIGHT : DOWN_GREEN_BRIGHT,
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
    if (pf.returnPct >= 20 || (pf.posValue > 0 && pf.holdPct >= 4.5)) {
      return assets.getEggy('red', 'cheer');
    }
    if (pf.netProfit < -60) {
      return assets.getEggy('blue', 'sit');
    }
    return assets.getEggy('yellow', 'pose');
  }

  function drawMoneyFirstHeader(ctx, m, pf) {
    const { safe, row1Y, row2Y, row3Y } = m;
    const isAssetNeg = pf.equity < -0.004;
    const isProfit = pf.netProfit >= -0.004;
    const pnlCol = isProfit ? UP_RED : DOWN_GREEN;
    const isDayUp = pf.dayPct >= -0.004;
    const dayCol = isDayUp ? UP_RED : DOWN_GREEN;

    // Top-Left Reactive Trader Eggy
    const eggX = safe.left + 21;
    const bob = Math.sin(t * 4.2) * 2.0 - Math.sin(eggyBounce * Math.PI) * 6.5;
    const eggScale = 1 + Math.sin(eggyBounce * Math.PI) * 0.14;
    const shakeX = isAssetNeg ? Math.sin(t * 24) * 1.1 : 0;
    drawSprite(ctx, pickHeaderEggy(pf), eggX + shakeX, row1Y + 13 + bob, 45 * eggScale, 45 * eggScale, { shadow: true });

    const leftX = safe.left + 48;
    const row1MaxW = Math.max(120, shareBtnRect.x - leftX - 8);

    // === ROW 1 (PRIMARY HERO): YOUR OWN TOTAL ASSET ===
    fillFittedText(ctx, formatAssetMoney(pf.equity), leftX, row1Y + 2, row1MaxW, 27, {
      weight: 900,
      family: '"Arial Black", "PingFang SC", system-ui, sans-serif',
      align: 'left',
      color: isAssetNeg ? DOWN_GREEN : '#FFFFFF',
      minSize: 17,
    });

    // Top-Right Share Pill
    drawPillButton(ctx, shareBtnRect, '分享', {
      icon: '📤',
      bg: '#1E293B',
      bgBottom: '#0F172A',
      border: GOLD,
      text: GOLD_LIGHT,
      fontSize: 12.8,
      radius: 15,
    });

    // === ROW 2 (YOUR PROFIT / POSITION / ORDER TOAST) ===
    const row2MaxW = Math.max(160, viewW - leftX - 14);
    if (orderToast.timer > 0 && orderToast.text) {
      fillFittedText(ctx, orderToast.text, leftX, row2Y, row2MaxW, 12, {
        weight: 900,
        align: 'left',
        color: orderToast.color,
        minSize: 9.5,
      });
    } else {
      const posTag = pf.posValue >= 0.5
        ? `持仓 ¥${formatCompactYuan(pf.posValue)}`
        : (cash < -0.5 ? `负债 ${formatAssetMoney(cash)}` : '空仓');
      const pnlLine = `收益 ${formatSignedMoney(pf.netProfit)} (${formatSignedPct(pf.returnPct)})  ·  ${posTag}  ·  ${opCount}次`;
      fillFittedText(ctx, pnlLine, leftX, row2Y, row2MaxW, 12, {
        weight: 800,
        align: 'left',
        color: pnlCol,
        minSize: 9.2,
      });
    }

    // === ROW 3 (SECONDARY): STOCK NAME "易中天" + PRICE & CHANGE + PLAYED DAYS + SPEED ===
    const stockLeftX = safe.left + 8;
    fillFittedText(ctx, STOCK_NAME, stockLeftX, row3Y, 56, 13.5, {
      weight: 900,
      align: 'left',
      color: '#CBD5E1',
      minSize: 11,
    });

    const quoteX = stockLeftX + 48;
    const quoteStr = `${formatPrice(quotePrice)}  ${formatSignedPct(pf.dayPct)}`;
    if (Math.abs(tickFlash) > 0.12) {
      ctx.save();
      ctx.fillStyle = tickFlash > 0 ? UP_RED : DOWN_GREEN;
      ctx.globalAlpha = Math.abs(tickFlash) * 0.18;
      roundRectPath(ctx, quoteX - 3, row3Y - 9, 108, 18, 5);
      ctx.fill();
      ctx.restore();
    }
    fillFittedText(ctx, quoteStr, quoteX, row3Y + 0.5, 120, 13, {
      weight: 900,
      family: '"Arial Black", "PingFang SC", system-ui, sans-serif',
      align: 'left',
      color: dayCol,
      minSize: 10.5,
    });

    const dayClockStr = `已玩${playedDays}天 · ${minuteToClock(dayMinute)}`;
    fillFittedText(ctx, dayClockStr, speedBtnRect.x - 6, row3Y, 114, 10.5, {
      weight: 700,
      align: 'right',
      color: '#94A3B8',
      minSize: 8.5,
    });

    ctx.save();
    ctx.fillStyle = speedMult === 2 ? 'rgba(255, 46, 77, 0.25)' : 'rgba(30, 41, 59, 0.85)';
    roundRectPath(ctx, speedBtnRect.x, speedBtnRect.y, speedBtnRect.w, speedBtnRect.h, 10);
    ctx.fill();
    ctx.strokeStyle = speedMult === 2 ? UP_RED_BRIGHT : 'rgba(148, 163, 184, 0.32)';
    ctx.lineWidth = 1.1;
    ctx.stroke();
    fillFittedText(ctx, `${speedMult}x`, speedBtnRect.x + speedBtnRect.w * 0.5, speedBtnRect.y + speedBtnRect.h * 0.5 + 0.5, 34, 10.2, {
      weight: 900,
      color: speedMult === 2 ? GOLD_LIGHT : '#CBD5E1',
    });
    ctx.restore();
  }

  function drawUpperIntradayPane(ctx, w, topY, botY, pf) {
    const axisW = 52;
    const plotL = 10;
    const plotR = w - axisW;
    const plotW = Math.max(160, plotR - plotL);
    const paneH = Math.max(130, botY - topY);
    const timeH = 13;
    const volH = Math.max(20, Math.round(paneH * 0.13));
    const volB = botY - timeH;
    const volT = volB - volH;
    const mainT = topY + 4;
    const mainB = volT - 6;
    const mainH = Math.max(84, mainB - mainT);

    const spanPct = displaySpanPct;
    const hiP = prevClose * (1 + spanPct);
    const loP = Math.max(0.05, prevClose * (1 - spanPct));
    const priceToY = (p) => clamp(mainB - ((p - loP) / (hiP - loP)) * mainH, mainT + 2, mainB - 2);
    const minToX = (min) => plotL + clamp(min / DAY_MINUTES, 0, 1) * plotW;
    const yPrevClose = priceToY(prevClose);

    ctx.save();

    // Subtle Pane Label on Top-Left
    fillFittedText(ctx, '今日分时', plotL + 2, mainT + 6, 60, 9.5, {
      weight: 800,
      align: 'left',
      color: '#64748B',
    });
    fillFittedText(ctx, `均价 ${formatPrice(currentVwap)}`, plotL + 50, mainT + 6, 84, 9.2, {
      weight: 700,
      align: 'left',
      color: 'rgba(250, 204, 21, 0.85)',
    });

    // Horizontal Reference Lines (+span%, 0.00% 昨收, -span%)
    for (let g = 0; g <= 4; g++) {
      const frac = g / 4;
      const gy = mainT + mainH * frac;
      const pctVal = (1 - frac * 2) * spanPct * 100;

      if (g === 2) {
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.32)';
        ctx.lineWidth = 1.15;
        drawDashedSegment(ctx, plotL, gy, plotR, gy, 5, 4);
      } else {
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(plotL, gy);
        ctx.lineTo(plotR, gy);
        ctx.stroke();
      }

      if (g === 0 || g === 2 || g === 4) {
        const labelCol = g === 0 ? 'rgba(255, 117, 143, 0.85)' : (g === 4 ? 'rgba(110, 231, 183, 0.85)' : '#94A3B8');
        const labelTxt = g === 2 ? '0.00%' : `${pctVal > 0 ? '+' : ''}${pctVal.toFixed(1)}%`;
        fillFittedText(ctx, labelTxt, plotR + 5, gy, axisW - 7, 9, {
          weight: 700,
          family: '"Arial", system-ui, sans-serif',
          align: 'left',
          color: labelCol,
          minSize: 7.5,
        });
      }
    }

    // 11:30/13:00 Midday Vertical Divider & Time Stamps
    const midDayX = minToX(120);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(midDayX, mainT);
    ctx.lineTo(midDayX, volB);
    ctx.stroke();

    const timeY = botY - 3;
    fillFittedText(ctx, '09:30', plotL + 2, timeY, 42, 9, { weight: 700, align: 'left', color: '#64748B' });
    fillFittedText(ctx, '11:30/13:00', midDayX, timeY, 70, 9, { weight: 700, color: '#64748B' });
    fillFittedText(ctx, '15:00', plotR - 2, timeY, 42, 9, { weight: 700, align: 'right', color: '#64748B' });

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

    // Soft Intraday Mountain Fill to 昨收 0.00%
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

    // Holding Cost Dashed Line + Opposite-Side Cost Badge
    if (shares > 0.00001 && pf.avgCost > 0) {
      const rawCostY = mainB - ((pf.avgCost - loP) / (hiP - loP)) * mainH;
      const costY = clamp(rawCostY, mainT + 10, mainB - 10);
      const winHold = quotePrice >= pf.avgCost;
      const bandCol = winHold ? UP_RED : DOWN_GREEN;

      ctx.save();
      ctx.fillStyle = bandCol;
      ctx.globalAlpha = 0.09;
      ctx.fillRect(plotL, Math.min(costY, liveY), Math.max(4, liveX - plotL), Math.max(2, Math.abs(liveY - costY)));
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 1.3;
      drawDashedSegment(ctx, plotL, costY, plotR, costY, 6, 4);
      ctx.restore();

      const arrow = rawCostY < mainT + 6 ? '▲' : (rawCostY > mainB - 6 ? '▼' : '');
      const costBadgeX = liveX < plotL + plotW * 0.52 ? plotR - 52 : plotL + 52;
      drawBadge(ctx, costBadgeX, costY, `${arrow}成本 @${formatPrice(pf.avgCost)}`, {
        bg: 'rgba(15, 23, 42, 0.90)',
        color: GOLD_LIGHT,
        border: GOLD,
        fontSize: 9.5,
        padX: 6,
        h: 17,
        maxWidth: 96,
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

    // Golden Intraday VWAP Line
    ctx.save();
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 1.5;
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

    // Crisp Smooth Intraday Price Curve
    ctx.save();
    ctx.strokeStyle = curveBright;
    ctx.lineWidth = 2.2;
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

    // Today's B / S Pins
    for (let i = 0; i < todayPins.length; i++) {
      const pin = todayPins[i];
      const px = minToX(pin.min);
      const py = priceToY(pin.price);
      const isBuy = pin.type === 'B' || pin.type === 'BB';
      const isBig = pin.type === 'BB' || pin.type === 'SS';
      const r = isBig ? 6.6 : 5.4;

      ctx.save();
      ctx.fillStyle = isBuy ? UP_RED : DOWN_GREEN_DEEP;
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
      ctx.restore();
    }

    // Live Crosshair + Breathing Dot + Surfing Mini Eggy
    ctx.save();
    ctx.strokeStyle = curveCol;
    ctx.globalAlpha = 0.50;
    ctx.lineWidth = 1.05;
    drawDashedSegment(ctx, plotL, liveY, plotR, liveY, 4, 4);
    ctx.restore();

    const pulseR = 5.5 + Math.sin(t * 7.5) * 1.8;
    ctx.save();
    ctx.fillStyle = curveCol;
    ctx.globalAlpha = 0.24;
    ctx.beginPath();
    ctx.arc(liveX, liveY, pulseR + 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(liveX, liveY, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(liveX, liveY, 1.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const surferImg = isDayUp
      ? (pf.dayPct >= 4.0 ? assets.getEggy('red', 'cheer') : assets.getEggy('red', 'wave'))
      : assets.getEggy('yellow', 'look');
    const surfBob = Math.sin(t * 5.2) * 1.8 - Math.sin(eggyBounce * Math.PI) * 6;
    const surfY = liveY < mainT + 30 ? liveY + 19 : liveY - 18;
    drawSprite(ctx, surferImg, clamp(liveX, plotL + 15, plotR - 15), surfY + surfBob, 25, 25, { shadow: true });

    // Right Y-Axis Live Price + % Pill
    const tagY = clamp(liveY, mainT + 12, mainB - 12);
    ctx.fillStyle = curveCol;
    roundRectPath(ctx, plotR + 2, tagY - 11.5, axisW - 4, 23, 5);
    ctx.fill();
    fillFittedText(ctx, formatPrice(quotePrice), plotR + axisW * 0.5, tagY - 3.5, axisW - 6, 9.5, {
      weight: 900,
      family: '"Arial Black", system-ui, sans-serif',
      color: isDayUp ? '#FFFFFF' : '#042F2E',
      minSize: 7.8,
    });
    fillFittedText(ctx, formatSignedPct(pf.dayPct), plotR + axisW * 0.5, tagY + 6, axisW - 6, 8, {
      weight: 800,
      color: isDayUp ? GOLD_LIGHT : '#064E3B',
      minSize: 7,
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
    const axisW = 52;
    const plotL = 10;
    const plotR = w - axisW;
    const plotW = Math.max(160, plotR - plotL);
    const paneH = Math.max(120, botY - topY);
    const timeH = 13;
    const volH = Math.max(22, Math.round(paneH * 0.16));
    const volB = botY - timeH;
    const volT = volB - volH;
    const mainT = topY + 18;
    const mainB = volT - 6;
    const mainH = Math.max(76, mainB - mainT);

    const all = getAllDailyCandlesWithLive();
    const maxVis = 24;
    const vis = all.slice(Math.max(0, all.length - maxVis));
    if (vis.length === 0) return;

    let lo = Infinity;
    let hi = -Infinity;
    let maxVol = 1.0;
    for (let i = 0; i < vis.length; i++) {
      if (vis[i].low < lo) lo = vis[i].low;
      if (vis[i].high > hi) hi = vis[i].high;
      if (vis[i].volume > maxVol) maxVol = vis[i].volume;
    }
    if (shares > 0.00001 && pf.avgCost > 0) {
      lo = Math.min(lo, pf.avgCost);
      hi = Math.max(hi, pf.avgCost);
    }
    const span = Math.max(prevClose * 0.06, hi - lo);
    const loP = Math.max(0.1, lo - span * 0.14);
    const hiP = hi + span * 0.14;
    const priceToY = (p) => clamp(mainB - ((p - loP) / (hiP - loP)) * mainH, mainT + 2, mainB - 2);

    ctx.save();

    // Subtle Hairline Divider Between Upper 分时 & Lower 日K (NO box border!)
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.15)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(plotL, topY);
    ctx.lineTo(w - 10, topY);
    ctx.stroke();

    // Clean Lower Pane Sub-Header: 日K走势 + MA5 / MA10
    fillFittedText(ctx, '日K走势', plotL + 2, topY + 9, 54, 9.5, {
      weight: 800,
      align: 'left',
      color: '#94A3B8',
    });
    fillFittedText(ctx, 'MA5', plotL + 52, topY + 9, 34, 9, {
      weight: 800,
      align: 'left',
      color: GOLD,
    });
    fillFittedText(ctx, 'MA10', plotL + 82, topY + 9, 38, 9, {
      weight: 800,
      align: 'left',
      color: MA10_CYAN,
    });

    // Horizontal Price Grid (3 lines: top, mid, bottom)
    for (let g = 0; g <= 2; g++) {
      const frac = g / 2;
      const gy = mainT + mainH * frac;
      const gp = hiP - (hiP - loP) * frac;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(plotL, gy);
      ctx.lineTo(plotR, gy);
      ctx.stroke();

      fillFittedText(ctx, formatPrice(gp), plotR + 5, gy, axisW - 7, 9, {
        weight: 700,
        align: 'left',
        color: '#64748B',
        minSize: 7.5,
      });
    }

    // Holding Cost Hairline on Daily K
    if (shares > 0.00001 && pf.avgCost > 0) {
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
    const bodyW = clamp(stepX * 0.64, 4.0, 9.2);
    const xStart = plotL + (slotCount - vis.length) * stepX;

    // Candlesticks + Volume Bars + B/S Trade Markers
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

    // MA5 (Gold) & MA10 (Cyan) Moving Averages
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

    // Bottom Axis Labels: 过往走势 -> 实盘第X天(今日)
    const timeY = botY - 3;
    fillFittedText(ctx, '过往历史走势', plotL + 2, timeY, 80, 9, { weight: 700, align: 'left', color: '#64748B' });
    fillFittedText(ctx, `今日 (第${playedDays}天)`, plotR - 2, timeY, 86, 9, { weight: 800, align: 'right', color: GOLD_LIGHT });

    // Live Price Pill on Lower Daily K Right Axis
    const isDayUp = pf.dayPct >= -0.004;
    const tagCol = isDayUp ? UP_RED : DOWN_GREEN;
    const ly = priceToY(animPrice);
    const tagY = clamp(ly, mainT + 10, mainB - 10);
    ctx.fillStyle = tagCol;
    roundRectPath(ctx, plotR + 2, tagY - 9, axisW - 4, 18, 4);
    ctx.fill();
    fillFittedText(ctx, formatPrice(quotePrice), plotR + axisW * 0.5, tagY + 0.5, axisW - 6, 9.2, {
      weight: 900,
      color: isDayUp ? '#FFFFFF' : '#042F2E',
      minSize: 7.5,
    });

    ctx.restore();
  }

  function drawFourTradingButtons(ctx, pf) {
    const hasShares = shares > 0.00001 && pf.posValue >= 0.5;
    const isNegOrNoCash = pf.equity <= 0 || cash <= 1.0;

    const drawPressedPill = (rect, label, opts, pressVal) => {
      const s = 1 - pressVal * 0.04;
      const cxB = rect.x + rect.w * 0.5;
      const cyB = rect.y + rect.h * 0.5;
      ctx.save();
      if (pressVal > 0.01) {
        ctx.translate(cxB, cyB);
        ctx.scale(s, s);
        ctx.translate(-cxB, -cyB);
      }
      drawPillButton(ctx, rect, label, opts);
      ctx.restore();
    };

    drawPressedPill(
      buy1kRect,
      '买入 1k',
      {
        bg: UP_RED,
        bgBottom: UP_RED_DEEP,
        border: GOLD_LIGHT,
        text: '#FFFFFF',
        fontSize: 18,
        radius: 23,
        shimmer: t,
      },
      btnPress.buy1k,
    );

    ctx.save();
    ctx.globalAlpha = hasShares ? 1.0 : 0.38;
    drawPressedPill(
      sell1kRect,
      '卖出 1k',
      {
        bg: DOWN_GREEN,
        bgBottom: DOWN_GREEN_DEEP,
        border: hasShares ? '#FFFFFF' : 'rgba(255,255,255,0.3)',
        text: '#042F2E',
        fontSize: 18,
        radius: 23,
        shimmer: hasShares ? t + 0.6 : null,
      },
      btnPress.sell1k,
    );
    ctx.restore();

    const buyAllText = isNegOrNoCash
      ? '全仓买 (+1k)'
      : (cash > LOT_AMOUNT + 50 ? `全仓买 ¥${formatCompactYuan(cash)}` : '全仓买入');
    drawPressedPill(
      buyAllRect,
      buyAllText,
      {
        bg: '#881337',
        bgBottom: '#4C0519',
        border: GOLD,
        text: GOLD_LIGHT,
        fontSize: 13.8,
        radius: 20,
      },
      btnPress.buyAll,
    );

    ctx.save();
    ctx.globalAlpha = hasShares ? 1.0 : 0.38;
    const sellAllText = hasShares ? `全仓卖 ¥${formatCompactYuan(pf.posValue)}` : '全仓卖出';
    drawPressedPill(
      sellAllRect,
      sellAllText,
      {
        bg: '#065F46',
        bgBottom: '#064E3B',
        border: hasShares ? DOWN_GREEN_BRIGHT : 'rgba(255,255,255,0.25)',
        text: '#ECFDF5',
        fontSize: 13.8,
        radius: 20,
      },
      btnPress.sellAll,
    );
    ctx.restore();
  }

  function drawShareCardModal(ctx, w, h, pf) {
    if (!shareOpen) {
      modalContinueRect = null;
      modalResetRect = null;
      return;
    }

    ctx.save();
    ctx.fillStyle = 'rgba(5, 8, 18, 0.88)';
    ctx.fillRect(0, 0, w, h);

    const topSafe = Math.max(74, Math.round(h * 0.115));
    const botSafe = Math.max(28, Math.round(h * 0.045));
    const availH = Math.max(320, h - topSafe - botSafe);

    const cw = Math.min(w - 28, 340);
    const ch = Math.min(availH, 440);
    const midX = Math.round(w * 0.5);
    const cx = Math.round(midX - cw * 0.5);
    const cy = Math.round(topSafe + Math.max(0, (availH - ch) * 0.5));
    const k = clamp(ch / 440, 0.78, 1.0);

    const isProfit = pf.netProfit >= -0.004;
    const accent = isProfit ? UP_RED : DOWN_GREEN;

    ctx.fillStyle = '#0D1428';
    roundRectPath(ctx, cx, cy, cw, ch, 24);
    ctx.fill();
    ctx.strokeStyle = isProfit ? GOLD : DOWN_GREEN;
    ctx.lineWidth = 3;
    roundRectPath(ctx, cx, cy, cw, ch, 24);
    ctx.stroke();

    let curY = cy + Math.round(18 * k);
    fillFittedText(ctx, `📈 ${STOCK_NAME} · 蛋仔炒股战绩单`, midX, curY + 12, cw - 30, Math.round(18 * k), {
      weight: 900,
      color: GOLD_LIGHT,
      minSize: 13,
    });
    curY += Math.round(32 * k);

    const eggImg = pf.equity < 0
      ? assets.getEggy('green', 'sleep')
      : (pf.returnPct >= 20
        ? assets.getEggy('red', 'cheer')
        : (isProfit ? assets.getEggy('yellow', 'pose') : assets.getEggy('blue', 'sit')));
    const imgH = Math.round(72 * k);
    drawSprite(ctx, eggImg, midX, curY + imgH * 0.5, imgH, imgH, { shadow: true });
    curY += imgH + Math.round(8 * k);

    // 4 Core Share Metrics Box:
    // Top Hero: 收益金额 (总资产 ¥X,XXX.XX)
    // Bottom 3-Column Grid: 实盘天数 (玩了多少天) | 收益率 | 操作次数
    const boxW = cw - 28;
    const boxH = Math.round(156 * k);
    const boxX = Math.round(midX - boxW * 0.5);
    ctx.fillStyle = '#141E38';
    roundRectPath(ctx, boxX, curY, boxW, boxH, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    fillFittedText(
      ctx,
      `收益金额 (当前总资产 ${formatAssetMoney(pf.equity)})`,
      midX,
      curY + Math.round(22 * k),
      boxW - 18,
      Math.round(11.5 * k),
      { weight: 700, color: '#94A3B8', minSize: 9 },
    );
    fillFittedText(ctx, formatSignedMoney(pf.netProfit), midX, curY + Math.round(56 * k), boxW - 22, Math.round(31 * k), {
      weight: 900,
      family: '"Arial Black", "PingFang SC", system-ui, sans-serif',
      color: accent,
      minSize: 18,
    });

    const divY = curY + Math.round(86 * k);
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

    // Col 1: 实盘天数 (玩了多少天)
    fillFittedText(ctx, '实盘天数', col1X, divY + Math.round(18 * k), colW - 10, Math.round(11 * k), {
      weight: 700,
      color: '#94A3B8',
      minSize: 9,
    });
    fillFittedText(ctx, `${playedDays} 天`, col1X, divY + Math.round(44 * k), colW - 10, Math.round(18 * k), {
      weight: 900,
      color: GOLD_LIGHT,
      minSize: 12,
    });

    // Col 2: 收益率
    fillFittedText(ctx, '收益率', col2X, divY + Math.round(18 * k), colW - 8, Math.round(11 * k), {
      weight: 700,
      color: '#94A3B8',
      minSize: 9,
    });
    fillFittedText(ctx, formatSignedPct(pf.returnPct), col2X, divY + Math.round(44 * k), colW - 8, Math.round(17.5 * k), {
      weight: 900,
      family: '"Arial Black", "PingFang SC", system-ui, sans-serif',
      color: accent,
      minSize: 11,
    });

    // Col 3: 操作次数
    fillFittedText(ctx, '操作次数', col3X, divY + Math.round(18 * k), colW - 10, Math.round(11 * k), {
      weight: 700,
      color: '#94A3B8',
      minSize: 9,
    });
    fillFittedText(ctx, `${opCount} 次`, col3X, divY + Math.round(44 * k), colW - 10, Math.round(18 * k), {
      weight: 900,
      color: '#F8FAFC',
      minSize: 12,
    });

    curY += boxH + Math.round(12 * k);
    fillFittedText(ctx, '📸 战绩海报已生成 · 直接截图即可分享晒单', midX, curY + Math.round(8 * k), cw - 24, Math.round(11.5 * k), {
      weight: 700,
      color: GOLD_LIGHT,
    });
    curY += Math.round(24 * k);

    const btnW = cw - 38;
    const btnX = Math.round(midX - btnW * 0.5);
    const btn1H = Math.max(42, Math.round(45 * k));
    modalContinueRect = { x: btnX, y: curY, w: btnW, h: btn1H };
    drawPillButton(ctx, modalContinueRect, '返回继续盯盘', {
      bg: GOLD,
      bgBottom: '#D97706',
      text: '#111827',
      fontSize: Math.round(17 * k),
    });

    curY += btn1H + Math.round(8 * k);
    const btn2H = Math.max(36, Math.round(38 * k));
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
    if (type !== 'pointerdown') return;
    audio.unlock();

    if (shareOpen) {
      if (modalContinueRect && hitRect(pt, modalContinueRect)) {
        audio.play('click', 0.65);
        shareOpen = false;
        return;
      }
      if (modalResetRect && hitRect(pt, modalResetRect)) {
        audio.play('boing', 0.72);
        resetGame();
        return;
      }
      return;
    }

    if (hitRect(pt, shareBtnRect)) {
      audio.play('win', 0.68);
      shareOpen = true;
      return;
    }

    if (hitRect(pt, speedBtnRect)) {
      speedMult = speedMult === 1 ? 2 : 1;
      audio.play('click', 0.62, speedMult === 2 ? 1.24 : 0.96);
      setOrderToast(speedMult === 2 ? '⚡ 已开启 2x 极速跑盘' : '📈 已切回 1x 标准实盘速度', GOLD_LIGHT);
      return;
    }

    if (hitRect(pt, buy1kRect)) {
      handleBuy1k();
      return;
    }
    if (hitRect(pt, sell1kRect)) {
      handleSell1k();
      return;
    }
    if (hitRect(pt, buyAllRect)) {
      handleBuyAll();
      return;
    }
    if (hitRect(pt, sellAllRect)) {
      handleSellAll();
    }
  }

  function draw(ctx, w, h) {
    drawCachedBg(ctx, w, h, '#060913', '#0B1122', '#080D1B');
    const m = computeLayout(w, h);
    const pf = getPortfolio();

    ctx.save();
    juice.applyShake(ctx, w, h);
    drawMoneyFirstHeader(ctx, m, pf);
    drawUpperIntradayPane(ctx, w, m.intradayTop, m.intradayBot, pf);
    drawLowerDailyKPane(ctx, w, m.dailyTop, m.dailyBot, pf);
    drawFourTradingButtons(ctx, pf);
    ctx.restore();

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
    restart: resetGame,
    cancel() {},
  };
}
