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

const INITIAL_CAPITAL = 1000.0;
const LOT_AMOUNT = 1000.0;
const DAY_MINUTES = 240; // 09:30 -> 11:30 (120m) + 13:00 -> 15:00 (120m)
const MINUTES_PER_SEC = 7.5; // ~32s per full trading day — smooth, unhurried intraday feel!
const SAMPLE_STEP_MIN = 0.5; // 480 smooth sample points across a trading day

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function randn() {
  return ((Math.random() + Math.random() + Math.random()) - 1.5) * 1.633;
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
    const hh = String(Math.floor(total / 60)).padStart(2, '0');
    const mm = String(total % 60).padStart(2, '0');
    return `${hh}:${mm}`;
  }
  const total = 13 * 60 + (m - 120);
  const hh = String(Math.floor(total / 60)).padStart(2, '0');
  const mm = String(total % 60).padStart(2, '0');
  return `${hh}:${mm}`;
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

  // Portfolio State:
  // - Starts with ¥1,000.00 cash, 0 shares
  // - 买入 1k can ALWAYS be tapped repeatedly (cash goes negative = margin debt; if stock drops, netEquity goes negative!)
  // - 全仓买入 invests all positive cash > 1, or if netEquity <= 0 / cash <= 1, buys +¥1,000 ("如果资产为负，全仓买入就是只能再多买1k")
  // - 卖出 1k sells ¥1,000 of held position; 全仓卖出 liquidates entire held position
  let cash = INITIAL_CAPITAL;
  let shares = 0;
  let costBasisTotal = 0;
  let opCount = 0;
  let shareOpen = false;
  let eggyBounce = 0;
  let shockTimer = 0;

  // Intraday Time-Sharing Market State (分时走势)
  let dayIndex = 1;
  let dayMinute = 0; // 0 .. 240
  let closeHoldTimer = 0;
  let prevClose = 20.0;
  let limitUp = 22.0;
  let limitDown = 18.0;
  let currentPrice = 20.0;
  let currentVwap = 20.0;
  let cumPV = 0;
  let cumVol = 0;

  // Smooth intraday order-flow generator (no frantic candle-jumping!)
  let flowVel = 0; // % return per trading minute
  let regimeTargetVel = 0;
  let regimeNoise = 0.0011;
  let regimeMinutesLeft = 0;
  let sampleAccumMin = 0;
  let displaySpanPct = 0.035; // Symmetric +/- % around prevClose

  // Intraday series for current day
  // points: [{ min, price, vwap }]
  const intradayPoints = [];
  // 60 volume buckets (4 minutes each) -> { vol, up }
  const volBuckets = [];
  // Today's stamped B / S markers -> { min, price, type: 'B'|'BB'|'S'|'SS' }
  const dayPins = [];

  let liveHeadX = 220;
  let liveHeadY = 380;

  // Interactive Hitboxes
  let buy1kRect = { x: 50, y: 700, w: 138, h: 45 };
  let sell1kRect = { x: 202, y: 700, w: 138, h: 45 };
  let buyAllRect = { x: 50, y: 753, w: 138, h: 40 };
  let sellAllRect = { x: 202, y: 753, w: 138, h: 40 };
  let shareBtnRect = { x: 290, y: 118, w: 72, h: 32 };
  let modalContinueRect = null;
  let modalResetRect = null;

  function resetVolBuckets() {
    volBuckets.length = 0;
    for (let i = 0; i < 60; i++) {
      volBuckets.push({ vol: 0, openP: currentPrice, closeP: currentPrice });
    }
  }

  function rollIntradayRegime() {
    const devPct = (currentPrice - prevClose) / prevClose;
    const r = Math.random();
    // Natural intraday mean-reversion + wave rhythm so price forms readable peaks & dips before occasional +/-10% limit runs
    const pull = -devPct * 0.24;

    if (r < 0.25) {
      // Smooth institutional accumulation / steady rally (主力推升波)
      regimeTargetVel = 0.00055 + Math.random() * 0.00075 + pull * 0.006;
      regimeNoise = 0.00072;
      regimeMinutesLeft = 18 + Math.random() * 24;
    } else if (r < 0.50) {
      // Smooth intraday pullback / sell wave (日内回踩/杀跌波)
      regimeTargetVel = -(0.00055 + Math.random() * 0.00075) + pull * 0.006;
      regimeNoise = 0.00076;
      regimeMinutesLeft = 18 + Math.random() * 24;
    } else if (r < 0.70) {
      // Ignition breakout or waterfall dive (分时点火拉升 / 急跌跳水)
      const dir = Math.random() < (0.51 - devPct * 1.8) ? 1 : -1;
      regimeTargetVel = dir * (0.0013 + Math.random() * 0.0011);
      regimeNoise = 0.00105;
      regimeMinutesLeft = 9 + Math.random() * 13;
    } else {
      // Gentle VWAP consolidation / sideways breathing (围绕均价黄线蓄势)
      const toVwap = (currentVwap - currentPrice) / prevClose;
      regimeTargetVel = toVwap * 0.035 + (Math.random() - 0.5) * 0.00045;
      regimeNoise = 0.00058;
      regimeMinutesLeft = 18 + Math.random() * 24;
    }
  }

  function advanceIntradayMinutes(dMin) {
    if (dMin <= 0 || dayMinute >= DAY_MINUTES) return;
    const prevP = currentPrice;
    const nextMin = Math.min(DAY_MINUTES, dayMinute + dMin);
    const actualDMin = nextMin - dayMinute;
    dayMinute = nextMin;

    regimeMinutesLeft -= actualDMin;
    if (regimeMinutesLeft <= 0) {
      rollIntradayRegime();
    }

    // Smooth 2nd-order velocity damping -> organic curves, zero teleporting!
    const alpha = 1 - Math.exp(-0.24 * actualDMin);
    flowVel += (regimeTargetVel - flowVel) * alpha + randn() * regimeNoise * Math.sqrt(actualDMin) * 0.28;
    flowVel = clamp(flowVel, -0.0034, 0.0034);

    const micro = randn() * regimeNoise * Math.sqrt(actualDMin) * 0.34;
    const rawNext = currentPrice * (1 + flowVel * actualDMin + micro);
    currentPrice = clamp(rawNext, limitDown, limitUp);

    // Bounce gently or pin briefly at +/-10% A-share daily limits
    if (currentPrice >= limitUp - 0.0005 && flowVel > 0) {
      flowVel *= 0.22;
    } else if (currentPrice <= limitDown + 0.0005 && flowVel < 0) {
      flowVel *= 0.22;
    }

    // Intraday volume & VWAP update
    const moveMag = Math.abs(currentPrice - prevP) / Math.max(0.01, prevClose);
    const openCloseBoost = (dayMinute < 24 || dayMinute > 215) ? 1.45 : 1.0;
    const tickVol = (0.35 + moveMag * 340) * actualDMin * openCloseBoost;
    cumVol += tickVol;
    cumPV += currentPrice * tickVol;
    currentVwap = cumVol > 0 ? cumPV / cumVol : currentPrice;

    const bIdx = clamp(Math.floor((dayMinute - 0.001) / 4), 0, 59);
    const bucket = volBuckets[bIdx];
    if (bucket) {
      if (bucket.vol === 0) bucket.openP = prevP;
      bucket.vol += tickVol;
      bucket.closeP = currentPrice;
    }

    sampleAccumMin += actualDMin;
    if (sampleAccumMin >= SAMPLE_STEP_MIN || dayMinute >= DAY_MINUTES) {
      sampleAccumMin = 0;
      intradayPoints.push({
        min: dayMinute,
        price: currentPrice,
        vwap: currentVwap,
      });
    }
  }

  function startTradingDay(isFirstDay, prefillMinutes) {
    if (isFirstDay) {
      dayIndex = 1;
      prevClose = +(16.0 + Math.random() * 14.0).toFixed(2);
    } else {
      dayIndex++;
      prevClose = +currentPrice.toFixed(2);
    }

    limitUp = +(prevClose * 1.10).toFixed(2);
    limitDown = Math.max(0.50, +(prevClose * 0.90).toFixed(2));

    // Realistic overnight opening auction gap (-1.2% .. +1.2%)
    const gapPct = isFirstDay ? (Math.random() - 0.5) * 0.010 : (Math.random() - 0.48) * 0.020;
    currentPrice = clamp(prevClose * (1 + gapPct), limitDown, limitUp);
    currentVwap = currentPrice;
    cumVol = 1.2;
    cumPV = currentPrice * cumVol;
    dayMinute = 0;
    closeHoldTimer = 0;
    flowVel = 0;
    sampleAccumMin = 0;

    intradayPoints.length = 0;
    dayPins.length = 0;
    resetVolBuckets();
    volBuckets[0].vol = 1.2;
    volBuckets[0].openP = prevClose;
    volBuckets[0].closeP = currentPrice;

    intradayPoints.push({
      min: 0,
      price: currentPrice,
      vwap: currentVwap,
    });

    rollIntradayRegime();
    const steps = Math.round(prefillMinutes / 0.25);
    for (let i = 0; i < steps; i++) {
      advanceIntradayMinutes(0.25);
    }

    let maxAbsDev = 0.024;
    for (let i = 0; i < intradayPoints.length; i++) {
      const d = Math.abs(intradayPoints[i].price - prevClose) / prevClose;
      if (d > maxAbsDev) maxAbsDev = d;
    }
    displaySpanPct = clamp(maxAbsDev * 1.35, 0.030, 0.106);
  }

  function resetGame() {
    cash = INITIAL_CAPITAL;
    shares = 0;
    costBasisTotal = 0;
    opCount = 0;
    shareOpen = false;
    eggyBounce = 0;
    shockTimer = 0;
    juice.clear();
    startTradingDay(true, 72); // Start Day 1 at 10:42 (~30% across day) with a clear multi-wave morning trend!
  }

  function getPortfolio() {
    const posValue = shares > 0 ? shares * currentPrice : 0;
    const avgCost = shares > 0 ? costBasisTotal / shares : 0;
    const equity = cash + posValue; // CAN BE NEGATIVE when leveraged position drops!
    const holdDiff = shares > 0 ? posValue - costBasisTotal : 0;
    const holdPct = costBasisTotal > 0 ? (holdDiff / costBasisTotal) * 100 : 0;
    const netProfit = equity - INITIAL_CAPITAL;
    const returnPct = (netProfit / INITIAL_CAPITAL) * 100;
    const dayPct = prevClose > 0 ? ((currentPrice - prevClose) / prevClose) * 100 : 0;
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

  function safeChartToastY() {
    const minY = Math.max(190, viewH * 0.25);
    const maxY = Math.min(viewH - 180, viewH * 0.72);
    return clamp(liveHeadY - 30, minY, maxY);
  }

  function executeBuy(amount, isAllInBtn) {
    const buyAmt = Math.max(1, amount);
    const addedShares = buyAmt / currentPrice;
    shares += addedShares;
    costBasisTotal += buyAmt;
    cash -= buyAmt;
    opCount++;
    eggyBounce = 1.0;

    dayPins.push({
      min: dayMinute,
      price: currentPrice,
      type: isAllInBtn && buyAmt > LOT_AMOUNT + 1 ? 'BB' : 'B',
    });
    if (dayPins.length > 26) dayPins.shift();

    const isMargin = cash < -0.5;
    audio.play('click', 0.80, isAllInBtn ? 1.18 : 1.10);
    audio.play('jump', 0.52, isAllInBtn ? 1.22 : 1.12);
    juice.punch(isAllInBtn ? 7 : 4.5, 0, -1, 0.013);
    juice.ring(liveHeadX, liveHeadY, isAllInBtn ? 68 : 50, UP_RED);
    const label = isAllInBtn && buyAmt > LOT_AMOUNT + 1
      ? `🔥 全仓买 ¥${formatCompactYuan(buyAmt)}`
      : (isMargin ? `💳 融资买 +¥1,000` : `买入 +¥${formatCompactYuan(buyAmt)}`);
    juice.floatText(viewW * 0.5, safeChartToastY(), label, GOLD_LIGHT, 16.5);
  }

  function handleBuy1k() {
    executeBuy(LOT_AMOUNT, false);
  }

  function handleBuyAll() {
    const pf = getPortfolio();
    // Per user spec:
    // - If total assets are negative (pf.equity <= 0) or available positive cash <= 1, 全仓买入 can only buy +1k ("如果资产为负，全仓买入就是只能再多买1k")
    // - Otherwise invests all available positive cash!
    const buyAmt = (pf.equity > 0 && cash > 1.0) ? cash : LOT_AMOUNT;
    executeBuy(buyAmt, true);
  }

  function executeSell(amount, isSellAll) {
    const posValue = shares * currentPrice;
    if (shares <= 0.00001 || posValue < 0.5) {
      audio.play('click', 0.45, 0.88);
      juice.floatText(viewW * 0.5, safeChartToastY(), '当前空仓，先买入建仓', '#94A3B8', 15);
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
    eggyBounce = 1.0;

    const newEq = cash + shares * currentPrice;
    progress.score = Math.max(progress.score || 0, Math.round(newEq));

    dayPins.push({
      min: dayMinute,
      price: currentPrice,
      type: sellAllNow ? 'SS' : 'S',
    });
    if (dayPins.length > 26) dayPins.shift();

    if (realizedDiff >= -0.004) {
      audio.play('coin', 0.85, sellAllNow ? 1.14 : 1.06);
      if (sellAllNow && realizedDiff >= 300) audio.play('win', 0.70, 1.06);
      juice.punch(sellAllNow ? 8.5 : 5.5, 0, -1, 0.015);
      juice.ring(liveHeadX, liveHeadY, sellAllNow ? 78 : 56, UP_RED);
      juice.burst(liveHeadX, liveHeadY, sellAllNow ? 16 : 9, [UP_RED, GOLD, GOLD_LIGHT, '#FFFFFF'], 220, 5.5);
      const tag = sellAllNow ? `清仓 ${formatSignedMoney(realizedDiff)}` : `卖1k ${formatSignedMoney(realizedDiff)}`;
      juice.floatText(viewW * 0.5, safeChartToastY(), tag, GOLD_LIGHT, 17);
    } else {
      shockTimer = 1.1;
      audio.play('crack', 0.65, 1.02);
      juice.punch(6.5, 0, 1, 0.014);
      juice.ring(liveHeadX, liveHeadY, 58, DOWN_GREEN);
      const tag = sellAllNow ? `清仓 ${formatSignedMoney(realizedDiff)}` : `卖1k ${formatSignedMoney(realizedDiff)}`;
      juice.floatText(viewW * 0.5, safeChartToastY(), tag, DOWN_GREEN_BRIGHT, 16.5);
    }
  }

  function handleSell1k() {
    executeSell(LOT_AMOUNT, false);
  }

  function handleSellAll() {
    executeSell(Infinity, true);
  }

  function computeLayout(w, h) {
    viewW = w;
    viewH = h;
    const safe = bridge.getSafeRect();
    const cx = w * 0.5;

    // Top row: Eggy Trader + Total Asset on left, Share button on right (strictly clear of Douyin top-right capsule)
    const topY = safe.top + 26;
    const rightSafe = bridge.getRightSafeX(topY, 12);
    const shareW = 70;
    const shareH = 32;
    const shareX = Math.min(w - shareW - 14, rightSafe - shareW);
    shareBtnRect = { x: Math.round(shareX), y: Math.round(topY - shareH * 0.5), w: shareW, h: shareH };

    // Bottom 2x2 Trading Pad (买入1k / 卖出1k + 全仓买入 / 全仓卖出), 100% clear of bottom-right native audio icon!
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

    const chartTop = safe.top + 68;
    const chartBot = padTop - 12;
    return { safe, cx, topY, chartTop, chartBot };
  }

  function update(dt) {
    t += dt;
    if (eggyBounce > 0) eggyBounce = Math.max(0, eggyBounce - dt * 4.2);
    if (shockTimer > 0) shockTimer = Math.max(0, shockTimer - dt * 1.4);

    // Smooth continuous intraday progression (day rolls seamlessly into Day N+1 at 15:00!)
    if (dayMinute >= DAY_MINUTES) {
      closeHoldTimer += dt;
      if (closeHoldTimer >= 0.78) {
        const closedPct = prevClose > 0 ? ((currentPrice - prevClose) / prevClose) * 100 : 0;
        startTradingDay(false, 8);
        juice.floatText(
          viewW * 0.5,
          viewH * 0.24,
          `🔔 第${dayIndex - 1}天收盘 ${formatSignedPct(closedPct)} · 第${dayIndex}天开盘`,
          closedPct >= 0 ? GOLD_LIGHT : DOWN_GREEN_BRIGHT,
          15,
        );
      }
    } else {
      const totalDMin = dt * MINUTES_PER_SEC;
      const subSteps = Math.max(1, Math.ceil(totalDMin / 0.25));
      const stepMin = totalDMin / subSteps;
      for (let s = 0; s < subSteps; s++) {
        advanceIntradayMinutes(stepMin);
      }
    }

    // Smoothly adapt symmetric intraday +/- % span around prevClose
    let maxAbsDev = 0.026;
    for (let i = 0; i < intradayPoints.length; i++) {
      const d = Math.abs(intradayPoints[i].price - prevClose) / prevClose;
      if (d > maxAbsDev) maxAbsDev = d;
    }
    const liveDev = Math.abs(currentPrice - prevClose) / prevClose;
    if (liveDev > maxAbsDev) maxAbsDev = liveDev;
    const targetSpan = clamp(maxAbsDev * 1.28, 0.028, 0.106);
    displaySpanPct += (targetSpan - displaySpanPct) * (1 - Math.exp(-5.5 * dt));

    juice.update(dt);
  }

  function pickHeaderEggy(pf) {
    if (pf.equity < -0.004) {
      return shockTimer > 0.2 ? assets.getEggy('red', 'angry') : assets.getEggy('green', 'sleep');
    }
    if (shockTimer > 0.2) return assets.getEggy('red', 'angry');
    if (pf.returnPct >= 25 || (pf.posValue > 0 && pf.holdPct >= 6)) {
      return assets.getEggy('red', 'cheer');
    }
    if (pf.netProfit < -60) {
      return assets.getEggy('blue', 'sit');
    }
    return assets.getEggy('yellow', 'pose');
  }

  function drawMinimalTopHeader(ctx, m, pf) {
    const { safe, topY } = m;
    const isAssetNeg = pf.equity < -0.004;
    const isProfit = pf.netProfit >= -0.004;
    const pnlCol = isProfit ? UP_RED : DOWN_GREEN;

    // Expressive Eggy Trader Avatar on Top-Left (brings lively Eggy charm with zero border clutter!)
    const eggX = safe.left + 26;
    const bob = Math.sin(t * 4.5) * 2.2 - Math.sin(eggyBounce * Math.PI) * 7;
    const eggScale = 1 + Math.sin(eggyBounce * Math.PI) * 0.15;
    const shakeX = isAssetNeg ? Math.sin(t * 26) * 1.2 : 0;
    const eggImg = pickHeaderEggy(pf);
    drawSprite(ctx, eggImg, eggX + shakeX, topY + 5 + bob, 44 * eggScale, 44 * eggScale, { shadow: true });

    const textLeftX = safe.left + 52;
    const maxLeftW = Math.max(110, shareBtnRect.x - textLeftX - 8);

    // Big Live Total Asset Balance (Turns green with minus sign when negative!)
    fillFittedText(ctx, formatAssetMoney(pf.equity), textLeftX, topY - 7, maxLeftW, 25, {
      weight: 900,
      family: '"Arial Black", "PingFang SC", system-ui, sans-serif',
      align: 'left',
      color: isAssetNeg ? DOWN_GREEN : '#F8FAFC',
      minSize: 16,
    });

    // Single Ultra-Clean Sub-Line: 收益(收益率) · 持仓 · 操作次数
    const posStr = pf.posValue >= 0.5 ? `持仓¥${formatCompactYuan(pf.posValue)}` : '空仓';
    const subStr = `${formatSignedMoney(pf.netProfit)} (${formatSignedPct(pf.returnPct)}) · ${posStr} · ${opCount}次`;
    fillFittedText(ctx, subStr, textLeftX, topY + 17, maxLeftW, 11.5, {
      weight: 800,
      align: 'left',
      color: pnlCol,
      minSize: 9,
    });

    // Clean Share Button on top-right safe area
    drawPillButton(ctx, shareBtnRect, '分享', {
      icon: '📤',
      bg: '#1E293B',
      bgBottom: '#0F172A',
      border: GOLD,
      text: GOLD_LIGHT,
      fontSize: 13,
      radius: 16,
    });
  }

  function drawBorderlessIntradayChart(ctx, w, m, pf) {
    const axisW = 54;
    const plotL = 10;
    const plotR = w - axisW;
    const plotW = Math.max(160, plotR - plotL);
    const chartH = Math.max(180, m.chartBot - m.chartTop);
    const timeH = 14;
    const volH = Math.max(28, Math.round(chartH * 0.13));
    const volB = m.chartBot - timeH;
    const volT = volB - volH;
    const mainT = m.chartTop;
    const mainB = volT - 8;
    const mainH = Math.max(110, mainB - mainT);

    const spanPct = displaySpanPct;
    const hiP = prevClose * (1 + spanPct);
    const loP = Math.max(0.05, prevClose * (1 - spanPct));
    const priceToY = (p) => clamp(mainB - ((p - loP) / (hiP - loP)) * mainH, mainT + 2, mainB - 2);
    const minToX = (min) => plotL + clamp(min / DAY_MINUTES, 0, 1) * plotW;
    const yPrevClose = priceToY(prevClose);

    ctx.save();

    // 1. Minimalist Borderless Horizontal Reference Lines (+span%, +half%, 0.00% 昨收, -half%, -span%)
    for (let g = 0; g <= 4; g++) {
      const frac = g / 4;
      const gy = mainT + mainH * frac;
      const pctVal = (1 - frac * 2) * spanPct * 100;

      if (g === 2) {
        // 昨收 0.00% Baseline (Signature A-share Intraday Center Dashed Line!)
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.34)';
        ctx.lineWidth = 1.2;
        drawDashedSegment(ctx, plotL, gy, plotR, gy, 5, 4);
      } else {
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.09)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(plotL, gy);
        ctx.lineTo(plotR, gy);
        ctx.stroke();
      }

      const labelCol = g < 2 ? 'rgba(255, 117, 143, 0.85)' : (g > 2 ? 'rgba(110, 231, 183, 0.85)' : '#94A3B8');
      const labelTxt = g === 2 ? '0.00%' : `${pctVal > 0 ? '+' : ''}${pctVal.toFixed(1)}%`;
      fillFittedText(ctx, labelTxt, plotR + 5, gy, axisW - 8, 9.5, {
        weight: 700,
        family: '"Arial", system-ui, sans-serif',
        align: 'left',
        color: labelCol,
        minSize: 8,
      });
    }

    // Subtle 11:30/13:00 Midday Vertical Divider + Minimal Time Stamps
    const midDayX = minToX(120);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.09)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(midDayX, mainT);
    ctx.lineTo(midDayX, volB);
    ctx.stroke();

    const timeY = m.chartBot - 4;
    fillFittedText(ctx, `09:30 · 第${dayIndex}天`, plotL + 2, timeY, 82, 9.5, {
      weight: 700,
      align: 'left',
      color: '#64748B',
      minSize: 8,
    });
    fillFittedText(ctx, '11:30/13:00', midDayX, timeY, 74, 9.5, {
      weight: 700,
      color: '#64748B',
      minSize: 8,
    });
    fillFittedText(ctx, minuteToClock(dayMinute), plotR - 2, timeY, 52, 9.5, {
      weight: 800,
      align: 'right',
      color: '#94A3B8',
      minSize: 8,
    });

    if (intradayPoints.length === 0) {
      ctx.restore();
      return;
    }

    const isDayUp = currentPrice >= prevClose;
    const curveCol = isDayUp ? UP_RED : DOWN_GREEN;
    const curveBright = isDayUp ? UP_RED_BRIGHT : DOWN_GREEN_BRIGHT;
    const liveX = minToX(dayMinute);
    const liveY = priceToY(currentPrice);
    liveHeadX = liveX;
    liveHeadY = liveY;

    // 2. Soft Intraday Mountain Glow Relative to 昨收 Baseline
    ctx.save();
    ctx.fillStyle = curveCol;
    ctx.globalAlpha = 0.11;
    ctx.beginPath();
    ctx.moveTo(minToX(intradayPoints[0].min), yPrevClose);
    for (let i = 0; i < intradayPoints.length; i++) {
      ctx.lineTo(minToX(intradayPoints[i].min), priceToY(intradayPoints[i].price));
    }
    ctx.lineTo(liveX, liveY);
    ctx.lineTo(liveX, yPrevClose);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 3. Active Position Average Cost Dashed Line (持仓均价线)
    if (shares > 0.00001 && pf.avgCost > 0) {
      const rawCostY = mainB - ((pf.avgCost - loP) / (hiP - loP)) * mainH;
      const costY = clamp(rawCostY, mainT + 10, mainB - 10);
      const winHold = currentPrice >= pf.avgCost;
      const bandCol = winHold ? UP_RED : DOWN_GREEN;

      ctx.save();
      ctx.fillStyle = bandCol;
      ctx.globalAlpha = 0.10;
      ctx.fillRect(plotL, Math.min(costY, liveY), Math.max(4, liveX - plotL), Math.max(2, Math.abs(liveY - costY)));
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 1.4;
      drawDashedSegment(ctx, plotL, costY, plotR, costY, 6, 4);
      ctx.restore();

      const arrow = rawCostY < mainT + 6 ? '▲' : (rawCostY > mainB - 6 ? '▼' : '');
      const costBadgeX = liveX < plotL + plotW * 0.52 ? plotR - 54 : plotL + 54;
      drawBadge(ctx, costBadgeX, costY, `${arrow}成本 @${formatPrice(pf.avgCost)}`, {
        bg: 'rgba(15, 23, 42, 0.90)',
        color: GOLD_LIGHT,
        border: GOLD,
        fontSize: 10,
        padX: 7,
        h: 19,
        maxWidth: 102,
        noClamp: true,
      });
    }

    // 4. Bottom Intraday Volume Bars (60 buckets across 240m)
    let maxBucketVol = 0.8;
    for (let i = 0; i < volBuckets.length; i++) {
      if (volBuckets[i].vol > maxBucketVol) maxBucketVol = volBuckets[i].vol;
    }
    const barSlotW = plotW / 60;
    const barW = Math.max(1.8, barSlotW * 0.66);
    const activeBucketLimit = Math.min(59, Math.floor(dayMinute / 4));
    ctx.save();
    for (let i = 0; i <= activeBucketLimit; i++) {
      const b = volBuckets[i];
      if (b.vol <= 0.001) continue;
      const bx = plotL + (i + 0.5) * barSlotW;
      const normV = clamp(b.vol / maxBucketVol, 0.10, 1);
      const bh = Math.max(2, (volH - 3) * normV);
      ctx.fillStyle = b.closeP >= b.openP ? UP_RED : DOWN_GREEN;
      ctx.globalAlpha = i === activeBucketLimit ? 0.85 : 0.48;
      ctx.fillRect(bx - barW * 0.5, volB - bh, barW, bh);
    }
    ctx.restore();

    // 5. Golden Intraday VWAP Average Price Line (分时均价黄线)
    ctx.save();
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 1.6;
    ctx.globalAlpha = 0.90;
    ctx.beginPath();
    for (let i = 0; i < intradayPoints.length; i++) {
      const px = minToX(intradayPoints[i].min);
      const py = priceToY(intradayPoints[i].vwap);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.lineTo(liveX, priceToY(currentVwap));
    ctx.stroke();
    ctx.restore();

    // 6. Crisp Smooth Intraday Price Curve (分时白/亮色主线)
    ctx.save();
    ctx.strokeStyle = curveBright;
    ctx.lineWidth = 2.3;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < intradayPoints.length; i++) {
      const px = minToX(intradayPoints[i].min);
      const py = priceToY(intradayPoints[i].price);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.lineTo(liveX, liveY);
    ctx.stroke();
    ctx.restore();

    // 7. Today's B / S Trade Pins Stamped on the Intraday Curve
    for (let i = 0; i < dayPins.length; i++) {
      const pin = dayPins[i];
      const px = minToX(pin.min);
      const py = priceToY(pin.price);
      const isBuy = pin.type === 'B' || pin.type === 'BB';
      const isBig = pin.type === 'BB' || pin.type === 'SS';
      const r = isBig ? 7.2 : 5.8;

      ctx.save();
      ctx.fillStyle = isBuy ? UP_RED : DOWN_GREEN_DEEP;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isBig ? GOLD_LIGHT : '#FFFFFF';
      ctx.lineWidth = isBig ? 1.8 : 1.3;
      ctx.stroke();
      fillFittedText(ctx, isBuy ? 'B' : 'S', px, py + 0.5, 11, isBig ? 9 : 8, {
        weight: 900,
        color: '#FFFFFF',
        minSize: 7,
      });
      ctx.restore();
    }

    // 8. Live Price Laser Crosshair + Breathing Dot + Surfing Mini Eggy!
    ctx.save();
    ctx.strokeStyle = curveCol;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 1.1;
    drawDashedSegment(ctx, plotL, liveY, plotR, liveY, 4, 4);
    ctx.restore();

    const pulseR = 6.5 + Math.sin(t * 8.5) * 2.2;
    ctx.save();
    ctx.fillStyle = curveCol;
    ctx.globalAlpha = 0.26;
    ctx.beginPath();
    ctx.arc(liveX, liveY, pulseR + 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(liveX, liveY, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(liveX, liveY, 1.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Mini Eggy Surfing the Intraday Wave Tip!
    const surferImg = isDayUp
      ? (pf.dayPct >= 4.5 ? assets.getEggy('red', 'cheer') : assets.getEggy('red', 'wave'))
      : assets.getEggy('yellow', 'look');
    const surfBob = Math.sin(t * 6.2) * 2.2 - Math.sin(eggyBounce * Math.PI) * 8;
    const surfY = liveY < mainT + 34 ? liveY + 21 : liveY - 20;
    drawSprite(ctx, surferImg, clamp(liveX, plotL + 14, plotR - 14), surfY + surfBob, 28, 28, { shadow: true });

    // Right Y-Axis Live Price + Intraday % Pill
    const tagY = clamp(liveY, mainT + 14, mainB - 14);
    ctx.save();
    ctx.fillStyle = curveCol;
    roundRectPath(ctx, plotR + 2, tagY - 13, axisW - 4, 26, 6);
    ctx.fill();
    fillFittedText(ctx, formatPrice(currentPrice), plotR + axisW * 0.5, tagY - 4.5, axisW - 6, 10, {
      weight: 900,
      family: '"Arial Black", system-ui, sans-serif',
      color: isDayUp ? '#FFFFFF' : '#042F2E',
      minSize: 8,
    });
    fillFittedText(ctx, formatSignedPct(pf.dayPct), plotR + axisW * 0.5, tagY + 6.5, axisW - 6, 8.5, {
      weight: 800,
      color: isDayUp ? GOLD_LIGHT : '#064E3B',
      minSize: 7.5,
    });
    ctx.restore();

    // Floating Live Holding P&L Pill (only when holding shares)
    if (shares > 0.00001) {
      const winHold = pf.holdDiff >= -0.004;
      const pillY = liveY < mainT + 66 ? Math.min(mainB - 16, liveY + 44) : Math.max(mainT + 16, liveY - 44);
      const pillX = clamp(liveX - 64, plotL + 76, plotR - 76);
      drawBadge(
        ctx,
        pillX,
        pillY,
        `${formatSignedMoney(pf.holdDiff)} (${formatSignedPct(pf.holdPct)})`,
        {
          bg: winHold ? 'rgba(136, 19, 55, 0.92)' : 'rgba(6, 78, 59, 0.92)',
          color: winHold ? GOLD_LIGHT : DOWN_GREEN_BRIGHT,
          border: winHold ? GOLD : DOWN_GREEN,
          fontSize: 11.5,
          padX: 9,
          h: 22,
          maxWidth: 152,
          noClamp: true,
        },
      );
    }

    ctx.restore();
  }

  function drawFourTradingButtons(ctx, pf) {
    const hasShares = shares > 0.00001 && pf.posValue >= 0.5;
    const isNegOrNoCash = pf.equity <= 0 || cash <= 1.0;

    // 1. Top-Left: 买入 1k (Always enabled — allows endless 1k stacking & margin!)
    drawPillButton(ctx, buy1kRect, '买入 1k', {
      bg: UP_RED,
      bgBottom: UP_RED_DEEP,
      border: GOLD_LIGHT,
      text: '#FFFFFF',
      fontSize: 18,
      radius: 23,
      shimmer: t,
    });

    // 2. Top-Right: 卖出 1k (Bright when holding shares, dimmed when empty)
    ctx.save();
    ctx.globalAlpha = hasShares ? 1.0 : 0.38;
    drawPillButton(ctx, sell1kRect, '卖出 1k', {
      bg: DOWN_GREEN,
      bgBottom: DOWN_GREEN_DEEP,
      border: hasShares ? '#FFFFFF' : 'rgba(255,255,255,0.3)',
      text: '#042F2E',
      fontSize: 18,
      radius: 23,
      shimmer: hasShares ? t + 0.6 : null,
    });
    ctx.restore();

    // 3. Bottom-Left: 全仓买入 (If asset is negative / cash <= 1, shows 全仓买 (+1k) cleanly!)
    const buyAllText = isNegOrNoCash ? '全仓买 (+1k)' : '全仓买入';
    drawPillButton(ctx, buyAllRect, buyAllText, {
      bg: '#881337',
      bgBottom: '#4C0519',
      border: GOLD,
      text: GOLD_LIGHT,
      fontSize: 14.5,
      radius: 20,
    });

    // 4. Bottom-Right: 全仓卖出
    ctx.save();
    ctx.globalAlpha = hasShares ? 1.0 : 0.38;
    drawPillButton(ctx, sellAllRect, '全仓卖出', {
      bg: '#065F46',
      bgBottom: '#064E3B',
      border: hasShares ? DOWN_GREEN_BRIGHT : 'rgba(255,255,255,0.25)',
      text: '#ECFDF5',
      fontSize: 14.5,
      radius: 20,
    });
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

    const cw = Math.min(w - 32, 336);
    const ch = Math.min(availH, 434);
    const midX = Math.round(w * 0.5);
    const cx = Math.round(midX - cw * 0.5);
    const cy = Math.round(topSafe + Math.max(0, (availH - ch) * 0.5));
    const k = clamp(ch / 434, 0.78, 1.0);

    const isProfit = pf.netProfit >= -0.004;
    const accent = isProfit ? UP_RED : DOWN_GREEN;

    // Poster Card Frame
    ctx.fillStyle = '#0D1428';
    roundRectPath(ctx, cx, cy, cw, ch, 24);
    ctx.fill();
    ctx.strokeStyle = isProfit ? GOLD : DOWN_GREEN;
    ctx.lineWidth = 3;
    roundRectPath(ctx, cx, cy, cw, ch, 24);
    ctx.stroke();

    let curY = cy + Math.round(18 * k);

    fillFittedText(ctx, '📈 蛋仔炒股王 · 实盘战绩单', midX, curY + 12, cw - 32, Math.round(18 * k), {
      weight: 900,
      color: GOLD_LIGHT,
      minSize: 13,
    });
    curY += Math.round(32 * k);

    const eggImg = pf.equity < 0
      ? assets.getEggy('green', 'sleep')
      : (pf.returnPct >= 25
        ? assets.getEggy('red', 'cheer')
        : (isProfit ? assets.getEggy('yellow', 'pose') : assets.getEggy('blue', 'sit')));
    const imgH = Math.round(74 * k);
    drawSprite(ctx, eggImg, midX, curY + imgH * 0.5, imgH, imgH, { shadow: true });
    curY += imgH + Math.round(8 * k);

    // 3 Core Share Metrics Box: 收益金额 / 收益率 / 操作次数
    const boxW = cw - 32;
    const boxH = Math.round(150 * k);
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
      boxW - 20,
      Math.round(11.5 * k),
      {
        weight: 700,
        color: '#94A3B8',
        minSize: 9,
      },
    );
    fillFittedText(ctx, formatSignedMoney(pf.netProfit), midX, curY + Math.round(55 * k), boxW - 24, Math.round(31 * k), {
      weight: 900,
      family: '"Arial Black", "PingFang SC", system-ui, sans-serif',
      color: accent,
      minSize: 18,
    });

    const divY = curY + Math.round(84 * k);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(boxX + 14, divY);
    ctx.lineTo(boxX + boxW - 14, divY);
    ctx.moveTo(midX, divY + 8);
    ctx.lineTo(midX, curY + boxH - 8);
    ctx.stroke();

    const leftColX = Math.round(boxX + boxW * 0.27);
    const rightColX = Math.round(boxX + boxW * 0.73);

    fillFittedText(ctx, '收益率', leftColX, divY + Math.round(18 * k), boxW * 0.44, Math.round(11.5 * k), {
      weight: 700,
      color: '#94A3B8',
      minSize: 9.5,
    });
    fillFittedText(ctx, formatSignedPct(pf.returnPct), leftColX, divY + Math.round(43 * k), boxW * 0.44, Math.round(19.5 * k), {
      weight: 900,
      family: '"Arial Black", "PingFang SC", system-ui, sans-serif',
      color: accent,
      minSize: 13,
    });

    fillFittedText(ctx, '操作次数', rightColX, divY + Math.round(18 * k), boxW * 0.44, Math.round(11.5 * k), {
      weight: 700,
      color: '#94A3B8',
      minSize: 9.5,
    });
    fillFittedText(ctx, `${opCount} 次`, rightColX, divY + Math.round(43 * k), boxW * 0.44, Math.round(19.5 * k), {
      weight: 900,
      color: '#F8FAFC',
      minSize: 13,
    });

    curY += boxH + Math.round(12 * k);

    fillFittedText(ctx, '📸 战绩海报已生成 · 直接截图即可分享晒单', midX, curY + Math.round(8 * k), cw - 28, Math.round(11.5 * k), {
      weight: 700,
      color: GOLD_LIGHT,
      minSize: 9.5,
    });
    curY += Math.round(24 * k);

    const btnW = cw - 40;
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
    drawMinimalTopHeader(ctx, m, pf);
    drawBorderlessIntradayChart(ctx, w, m, pf);
    drawFourTradingButtons(ctx, pf);
    ctx.restore();

    juice.draw(ctx);
    drawShareCardModal(ctx, w, h, pf);
  }

  startTradingDay(true, 72);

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
