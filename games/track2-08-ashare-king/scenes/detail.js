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
const UP_RED_DARK = '#4C0519';
const DOWN_GREEN = '#00E676';
const DOWN_GREEN_BRIGHT = '#6EE7B7';
const DOWN_GREEN_DARK = '#064E3B';
const GOLD = '#FACC15';
const GOLD_LIGHT = '#FEF08A';

const INITIAL_CASH = 1000.0;
const BUST_THRESHOLD = 1.0;
const CANDLE_DURATION = 1 / 5.2; // Continuous smooth random K-line (~5.2 candles/sec)
const VISIBLE_CANDLES = 38;
const MAX_CANDLES = 56;

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function randn() {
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
  return p >= 10 ? p.toFixed(2) : p.toFixed(3);
}

function formatSignedMoney(diff) {
  const sign = diff >= -0.004 ? '+' : '-';
  return `${sign}¥${formatMoney(Math.abs(diff))}`;
}

function formatSignedPct(pct) {
  const sign = pct >= -0.004 ? '+' : '';
  return `${sign}${pct.toFixed(2)}%`;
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
    ['eggies', 'red_angry'],
    ['eggies', 'blue_look'],
    ['eggies', 'yellow_pose'],
  ]);

  let viewW = 390;
  let viewH = 844;
  let t = 0;

  // Trading & Portfolio State (Initial ¥1,000, unlimited time, positive or negative profit)
  let currentCash = INITIAL_CASH;
  let isHolding = false;
  let entryPrice = 20.0;
  let entrySeq = 0;
  let cashAtEntry = INITIAL_CASH;
  let opCount = 0; // 操作次数 (each valid Buy or Sell increments by 1)
  let shareOpen = false;
  let busted = false;

  // Live Random Candlestick Market State
  const candles = [];
  const tradeMarkers = []; // { entrySeq, entryPrice, exitSeq, exitPrice, diff }
  let candleSeq = 0;
  let candleTimer = 0;
  let currentPrice = 20.0;
  let tickMomentum = 0;
  let waveDrift = 0;
  let waveVol = 0.13;
  let waveTimer = 0;

  let displayMinP = 18.0;
  let displayMaxP = 22.0;
  let lastCometX = 300;
  let lastCometY = 380;

  // Interactive Hitboxes
  let buyBtnRect = { x: 20, y: 730, w: 165, h: 58 };
  let sellBtnRect = { x: 205, y: 730, w: 165, h: 58 };
  let shareBtnRect = { x: 220, y: 118, w: 74, h: 32 };
  let modalContinueRect = null;
  let modalResetRect = null;

  function rollNextMarketWave() {
    // Purely random organic market waves: surges, dips, consolidations, V-bounces
    const r = Math.random();
    if (r < 0.24) {
      // Strong bull rally
      waveDrift = 0.14 + Math.random() * 0.16;
      waveVol = 0.13 + Math.random() * 0.05;
      waveTimer = 2.4 + Math.random() * 2.8;
    } else if (r < 0.48) {
      // Sharp bear drop
      waveDrift = -(0.14 + Math.random() * 0.16);
      waveVol = 0.13 + Math.random() * 0.06;
      waveTimer = 2.2 + Math.random() * 2.6;
    } else if (r < 0.64) {
      // Fast breakout spike (up or down)
      const dir = Math.random() < 0.52 ? 1 : -1;
      waveDrift = dir * (0.28 + Math.random() * 0.14);
      waveVol = 0.17 + Math.random() * 0.06;
      waveTimer = 1.4 + Math.random() * 1.5;
    } else {
      // Choppy sideways oscillation
      waveDrift = (Math.random() - 0.5) * 0.08;
      waveVol = 0.10 + Math.random() * 0.04;
      waveTimer = 2.5 + Math.random() * 2.5;
    }
  }

  function stepMarketTick(dt) {
    waveTimer -= dt;
    if (waveTimer <= 0) {
      rollNextMarketWave();
    }

    const noise = randn();
    tickMomentum = tickMomentum * Math.exp(-5.0 * dt) + noise * 0.44 * Math.sqrt(dt);
    const dLog = (waveDrift + tickMomentum * 0.30) * dt + waveVol * noise * Math.sqrt(dt);
    currentPrice = clamp(currentPrice * Math.exp(dLog), 1.50, 999.0);

    const cur = candles[candles.length - 1];
    if (cur) {
      cur.close = currentPrice;
      if (currentPrice > cur.high) cur.high = currentPrice;
      if (currentPrice < cur.low) cur.low = currentPrice;
      const moveIntensity = Math.abs(dLog) / Math.max(0.001, Math.sqrt(dt));
      cur.volume += (0.8 + moveIntensity * 7.2) * dt;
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
  }

  function initMarket() {
    candles.length = 0;
    tradeMarkers.length = 0;
    candleSeq = 0;
    candleTimer = 0;
    tickMomentum = 0;
    currentPrice = 18.0 + Math.random() * 12.0;

    candles.push({
      seq: ++candleSeq,
      open: currentPrice,
      high: currentPrice,
      low: currentPrice,
      close: currentPrice,
      volume: 0.18,
    });

    rollNextMarketWave();
    const warmSteps = 44 * 5;
    const stepDt = CANDLE_DURATION / 5;
    for (let i = 0; i < warmSteps; i++) {
      stepMarketTick(stepDt);
    }

    let lo = Infinity;
    let hi = -Infinity;
    const start = Math.max(0, candles.length - VISIBLE_CANDLES);
    for (let i = start; i < candles.length; i++) {
      if (candles[i].low < lo) lo = candles[i].low;
      if (candles[i].high > hi) hi = candles[i].high;
    }
    const span = Math.max(currentPrice * 0.02, hi - lo);
    displayMinP = Math.max(0.05, lo - span * 0.18);
    displayMaxP = hi + span * 0.18;
  }

  function resetGame() {
    currentCash = INITIAL_CASH;
    isHolding = false;
    entryPrice = 20.0;
    entrySeq = 0;
    cashAtEntry = INITIAL_CASH;
    opCount = 0;
    shareOpen = false;
    busted = false;
    juice.clear();
    initMarket();
  }

  function getPortfolio() {
    const equity = isHolding
      ? Math.max(0.01, cashAtEntry * (currentPrice / entryPrice))
      : currentCash;
    const tradeDiff = isHolding ? equity - cashAtEntry : 0;
    const tradePct = isHolding ? ((currentPrice / entryPrice) - 1) * 100 : 0;
    const netProfit = equity - INITIAL_CASH;
    const returnPct = ((equity - INITIAL_CASH) / INITIAL_CASH) * 100;
    return { equity, tradeDiff, tradePct, netProfit, returnPct };
  }

  function handleBuy() {
    if (isHolding) {
      audio.play('click', 0.45, 0.9);
      juice.floatText(lastCometX - 20, lastCometY - 24, '当前已买入持仓', '#94A3B8', 15);
      return;
    }
    const cur = candles[candles.length - 1];
    isHolding = true;
    entryPrice = currentPrice;
    entrySeq = cur ? cur.seq : candleSeq;
    cashAtEntry = currentCash;
    opCount++;

    audio.play('click', 0.78, 1.12);
    audio.play('jump', 0.50, 1.15);
    juice.punch(5, 0, -1, 0.012);
    juice.ring(lastCometX, lastCometY, 54, UP_RED);
    juice.floatText(lastCometX - 24, lastCometY - 20, `买入 @${formatPrice(entryPrice)}`, GOLD_LIGHT, 17);
  }

  function handleSell() {
    if (!isHolding) {
      audio.play('click', 0.45, 0.9);
      juice.floatText(lastCometX - 20, lastCometY - 24, '请先点买入建仓', '#94A3B8', 15);
      return;
    }
    const rawEquity = Math.max(0.01, cashAtEntry * (currentPrice / entryPrice));
    const tradeDiff = rawEquity - cashAtEntry;
    const cur = candles[candles.length - 1];

    tradeMarkers.push({
      entrySeq,
      entryPrice,
      exitSeq: cur ? cur.seq : entrySeq,
      exitPrice: currentPrice,
      diff: tradeDiff,
    });
    if (tradeMarkers.length > 14) tradeMarkers.shift();

    currentCash = rawEquity;
    isHolding = false;
    opCount++;
    progress.score = Math.max(progress.score || 0, Math.round(currentCash));

    if (currentCash <= BUST_THRESHOLD) {
      busted = true;
      shareOpen = true;
      audio.play('fail', 0.75);
      juice.punch(12, 0, 1, 0.025);
      return;
    }

    if (tradeDiff >= -0.004) {
      audio.play('coin', 0.85, 1.08);
      juice.punch(8, 0, -1, 0.016);
      juice.ring(lastCometX, lastCometY, 76, UP_RED);
      juice.burst(lastCometX, lastCometY, 16, [UP_RED, GOLD, GOLD_LIGHT, '#FFFFFF'], 240, 6);
      juice.floatText(lastCometX - 24, lastCometY - 22, `卖出 ${formatSignedMoney(tradeDiff)}`, GOLD_LIGHT, 19);
    } else {
      audio.play('crack', 0.65, 1.02);
      juice.punch(7, 0, 1, 0.014);
      juice.ring(lastCometX, lastCometY, 64, DOWN_GREEN);
      juice.floatText(lastCometX - 24, lastCometY - 22, `卖出 ${formatSignedMoney(tradeDiff)}`, DOWN_GREEN_BRIGHT, 18);
    }
  }

  function computeLayout(w, h) {
    viewW = w;
    viewH = h;
    const safe = bridge.getSafeRect();
    const cx = w * 0.5;

    // Top row: total profit/return on left, Share pill on right (strictly clear of Douyin top-right capsule!)
    const topY = safe.top + 26;
    const rightSafe = bridge.getRightSafeX(topY, 12);
    const shareW = 74;
    const shareH = 32;
    const shareX = Math.min(w - shareW - 14, rightSafe - shareW);
    shareBtnRect = { x: Math.round(shareX), y: Math.round(topY - shareH * 0.5), w: shareW, h: shareH };

    // Bottom Buy / Sell buttons (symmetrically centered, 100% clear of bottom-right native audio icon!)
    const btnH = 54;
    const btnY = safe.bottom - btnH - 8;
    const symW = bridge.getSymSafeWidth(btnY + btnH * 0.5, 48);
    const totalBtnW = Math.min(288, Math.max(216, symW));
    const gap = 12;
    const singleW = Math.floor((totalBtnW - gap) * 0.5);
    const startX = Math.round(cx - totalBtnW * 0.5);

    buyBtnRect = { x: startX, y: btnY, w: singleW, h: btnH };
    sellBtnRect = { x: startX + singleW + gap, y: btnY, w: singleW, h: btnH };

    const chartTop = safe.top + 76;
    const chartBot = btnY - 18;
    return { safe, cx, topY, chartTop, chartBot };
  }

  function update(dt) {
    t += dt;
    // K-line ALWAYS keeps running randomly in real time!
    if (!busted) {
      stepMarketTick(dt);
    }

    // Smooth camera Y-bounds tracking visible candlesticks
    if (candles.length > 0) {
      let lo = Infinity;
      let hi = -Infinity;
      const start = Math.max(0, candles.length - VISIBLE_CANDLES);
      for (let i = start; i < candles.length; i++) {
        if (candles[i].low < lo) lo = candles[i].low;
        if (candles[i].high > hi) hi = candles[i].high;
      }
      if (isHolding) {
        lo = Math.min(lo, entryPrice);
        hi = Math.max(hi, entryPrice);
      }
      const span = Math.max(currentPrice * 0.016, hi - lo);
      const targetMin = Math.max(0.05, lo - span * 0.18);
      const targetMax = hi + span * 0.18;
      const lerp = 1 - Math.exp(-8.5 * dt);
      displayMinP += (targetMin - displayMinP) * lerp;
      displayMaxP += (targetMax - displayMaxP) * lerp;
    }

    // Live bankruptcy check while holding
    if (isHolding && !busted) {
      const liveEq = cashAtEntry * (currentPrice / entryPrice);
      if (liveEq <= BUST_THRESHOLD) {
        handleSell();
      }
    }

    juice.update(dt);
  }

  function drawMinimalTopHeader(ctx, m, pf) {
    const { safe, topY } = m;
    const isUp = pf.netProfit >= -0.004;
    const pnlCol = isUp ? UP_RED : DOWN_GREEN;

    const leftX = safe.left + 14;
    const maxLeftW = Math.max(120, shareBtnRect.x - leftX - 10);

    // Total Balance (crisp bold white)
    fillFittedText(ctx, `¥${formatMoney(pf.equity)}`, leftX, topY - 8, maxLeftW, 27, {
      weight: 900,
      family: '"Arial Black", "PingFang SC", system-ui, sans-serif',
      align: 'left',
      color: '#F8FAFC',
      minSize: 18,
    });

    // Single compact sub-line: 收益 + 收益率 + 操作次数
    const subStr = `${formatSignedMoney(pf.netProfit)} (${formatSignedPct(pf.returnPct)})  ·  操作 ${opCount} 次`;
    fillFittedText(ctx, subStr, leftX, topY + 18, maxLeftW, 12.5, {
      weight: 800,
      align: 'left',
      color: pnlCol,
      minSize: 10,
    });

    // Clean Share Button on top-right safe area
    drawPillButton(ctx, shareBtnRect, '分享', {
      icon: '📤',
      bg: '#1E293B',
      bgBottom: '#0F172A',
      border: GOLD,
      text: GOLD_LIGHT,
      fontSize: 13.5,
      radius: 16,
    });
  }

  function drawBorderlessKLine(ctx, w, m, pf) {
    const axisW = 54;
    const plotL = 8;
    const plotR = w - axisW;
    const chartH = Math.max(180, m.chartBot - m.chartTop);
    const volH = Math.max(34, Math.round(chartH * 0.14));
    const volB = m.chartBot;
    const volT = volB - volH;
    const mainT = m.chartTop;
    const mainB = volT - 10;
    const mainH = Math.max(110, mainB - mainT);

    const loP = displayMinP;
    const hiP = Math.max(loP + 0.01, displayMaxP);
    const priceToY = (p) => clamp(mainB - ((p - loP) / (hiP - loP)) * mainH, mainT + 2, mainB - 2);

    ctx.save();

    // Ultra-clean faint horizontal grid lines + right Y-axis prices (NO outer frame border!)
    for (let g = 0; g <= 4; g++) {
      const frac = g / 4;
      const gy = mainT + mainH * frac;
      const gp = hiP - (hiP - loP) * frac;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.10)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(plotR, gy);
      ctx.stroke();

      fillFittedText(ctx, formatPrice(gp), plotR + 5, gy, axisW - 8, 10, {
        weight: 700,
        family: '"Arial", system-ui, sans-serif',
        align: 'left',
        color: '#64748B',
        minSize: 8.5,
      });
    }

    const lastCandle = candles[candles.length - 1];
    if (!lastCandle) {
      ctx.restore();
      return;
    }

    const scrollFrac = clamp(candleTimer / CANDLE_DURATION, 0, 1);
    const cometX = plotR - 10;
    const stepX = (cometX - (plotL + 6)) / (VISIBLE_CANDLES - 1);
    const bodyW = clamp(stepX * 0.66, 3.6, 8.4);
    const seqToX = (seq) => cometX - ((lastCandle.seq - seq) + scrollFrac) * stepX;
    const startIdx = Math.max(0, candles.length - VISIBLE_CANDLES - 2);

    let maxVol = 0.35;
    for (let i = startIdx; i < candles.length; i++) {
      if (candles[i].volume > maxVol) maxVol = candles[i].volume;
    }

    const yNow = priceToY(currentPrice);

    // Subtle mountain glow under price curve
    const firstVis = candles[Math.max(0, candles.length - VISIBLE_CANDLES)];
    const windowBull = currentPrice >= (firstVis ? firstVis.open : currentPrice);
    ctx.save();
    ctx.fillStyle = windowBull ? UP_RED : DOWN_GREEN;
    ctx.globalAlpha = 0.07;
    ctx.beginPath();
    let polyStarted = false;
    let firstX = plotL;
    for (let i = startIdx; i < candles.length; i++) {
      const cxC = seqToX(candles[i].seq);
      if (cxC < 0) continue;
      const cyC = priceToY(candles[i].close);
      if (!polyStarted) {
        firstX = cxC;
        ctx.moveTo(cxC, cyC);
        polyStarted = true;
      } else {
        ctx.lineTo(cxC, cyC);
      }
    }
    if (polyStarted) {
      ctx.lineTo(cometX, yNow);
      ctx.lineTo(cometX, mainB);
      ctx.lineTo(firstX, mainB);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Active Holding Cost Line & Shaded P&L Band
    if (isHolding) {
      const yEntry = priceToY(entryPrice);
      const winHold = currentPrice >= entryPrice;
      const zoneCol = winHold ? UP_RED : DOWN_GREEN;
      const xEntry = clamp(seqToX(entrySeq), 0, cometX);
      const topZ = Math.min(yEntry, yNow);
      const hZ = Math.max(2, Math.abs(yNow - yEntry));

      ctx.save();
      ctx.fillStyle = zoneCol;
      ctx.globalAlpha = 0.16;
      ctx.fillRect(xEntry, topZ, Math.max(3, cometX - xEntry), hZ);
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 1.6;
      drawDashedSegment(ctx, 0, yEntry, plotR, yEntry, 6, 4);
      ctx.fillStyle = GOLD;
      ctx.beginPath();
      ctx.arc(xEntry, yEntry, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      const tagY = clamp(yEntry, mainT + 12, mainB - 12);
      drawBadge(ctx, 56, tagY, `买 @${formatPrice(entryPrice)}`, {
        bg: 'rgba(15, 23, 42, 0.90)',
        color: GOLD_LIGHT,
        border: GOLD,
        fontSize: 10.5,
        padX: 8,
        h: 20,
        maxWidth: 96,
        noClamp: true,
      });
    }

    // Candlesticks + Bottom Volume Bars (红涨绿跌)
    for (let i = startIdx; i < candles.length; i++) {
      const c = candles[i];
      const cxC = seqToX(c.seq);
      if (cxC < -bodyW || cxC > plotR) continue;

      const edgeFade = clamp(cxC / 18, 0.2, 1);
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

      if (i === candles.length - 1) {
        ctx.save();
        ctx.globalAlpha = 0.24;
        ctx.fillStyle = col;
        ctx.fillRect(cxC - bodyW * 0.9, bodyTop - 2, bodyW * 1.8, bodyH + 4);
        ctx.restore();
      }

      ctx.strokeStyle = col;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cxC, yHigh);
      ctx.lineTo(cxC, yLow);
      ctx.stroke();

      ctx.fillStyle = col;
      ctx.fillRect(cxC - bodyW * 0.5, bodyTop, bodyW, bodyH);

      if (bodyH > 6.5) {
        ctx.fillStyle = hiCol;
        ctx.fillRect(cxC - bodyW * 0.24, bodyTop + 1.2, bodyW * 0.48, Math.max(2, bodyH - 2.4));
      }

      const normV = clamp(c.volume / maxVol, 0.08, 1);
      const barH = Math.max(2, (volH - 4) * normV);
      ctx.globalAlpha = edgeFade * 0.55;
      ctx.fillStyle = col;
      ctx.fillRect(cxC - bodyW * 0.44, volB - barH, bodyW * 0.88, barH);
      ctx.restore();
    }

    // Smooth Golden MA7 Moving Average Line
    ctx.save();
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    let maStarted = false;
    for (let i = startIdx; i < candles.length; i++) {
      const cxC = seqToX(candles[i].seq);
      if (cxC < 0 || cxC > plotR) continue;
      let sum = 0;
      let cnt = 0;
      for (let k = Math.max(0, i - 6); k <= i; k++) {
        sum += candles[k].close;
        cnt++;
      }
      const maY = priceToY(sum / cnt);
      if (!maStarted) {
        ctx.moveTo(cxC, maY);
        maStarted = true;
      } else {
        ctx.lineTo(cxC, maY);
      }
    }
    if (maStarted) ctx.stroke();
    ctx.restore();

    // Past B -> S Trade Dots
    for (let i = 0; i < tradeMarkers.length; i++) {
      const tm = tradeMarkers[i];
      const xExit = seqToX(tm.exitSeq);
      if (xExit < 8) continue;
      const xEntry = clamp(seqToX(tm.entrySeq), 4, plotR - 4);
      const yEntry = priceToY(tm.entryPrice);
      const yExit = priceToY(tm.exitPrice);
      const isWin = tm.diff >= -0.004;

      ctx.save();
      ctx.strokeStyle = isWin ? GOLD : DOWN_GREEN;
      ctx.lineWidth = 1.4;
      drawDashedSegment(ctx, xEntry, yEntry, xExit, yExit, 4, 3);

      ctx.fillStyle = isWin ? UP_RED_DARK : DOWN_GREEN_DARK;
      ctx.beginPath();
      ctx.arc(xExit, yExit, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isWin ? GOLD_LIGHT : DOWN_GREEN_BRIGHT;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      fillFittedText(ctx, 'S', xExit, yExit + 0.5, 10, 8.5, {
        weight: 900,
        color: '#FFFFFF',
        minSize: 7,
      });
      ctx.restore();
    }

    // Live Price Laser Crosshair + Comet Pulse + Right Price Pill
    const activeUp = lastCandle.close >= lastCandle.open;
    const laserCol = activeUp ? UP_RED : DOWN_GREEN;
    const lastCx = seqToX(lastCandle.seq);

    ctx.save();
    ctx.strokeStyle = laserCol;
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 1.2;
    drawDashedSegment(ctx, 0, yNow, plotR, yNow, 5, 4);
    if (cometX > lastCx) {
      ctx.globalAlpha = 1;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(lastCx, yNow);
      ctx.lineTo(cometX, yNow);
      ctx.stroke();
    }
    ctx.restore();

    lastCometX = cometX;
    lastCometY = yNow;
    const pulseR = 7 + Math.sin(t * 9) * 2.5;
    ctx.save();
    ctx.fillStyle = laserCol;
    ctx.globalAlpha = 0.25;
    ctx.beginPath();
    ctx.arc(cometX, yNow, pulseR + 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(cometX, yNow, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(cometX, yNow, 2.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const tagY = clamp(yNow, mainT + 10, mainB - 10);
    ctx.save();
    ctx.fillStyle = laserCol;
    roundRectPath(ctx, plotR + 2, tagY - 9.5, axisW - 4, 19, 5);
    ctx.fill();
    fillFittedText(ctx, formatPrice(currentPrice), plotR + axisW * 0.5, tagY + 0.5, axisW - 8, 10.5, {
      weight: 900,
      family: '"Arial Black", system-ui, sans-serif',
      color: activeUp ? '#FFFFFF' : '#042F2E',
      minSize: 8.5,
    });
    ctx.restore();

    // Compact live floating P&L tag while holding position
    if (isHolding) {
      const winHold = pf.tradeDiff >= -0.004;
      const pillY = yNow < mainT + 46 ? yNow + 24 : yNow - 24;
      drawBadge(
        ctx,
        clamp(cometX - 72, 74, plotR - 74),
        pillY,
        `${formatSignedMoney(pf.tradeDiff)} (${formatSignedPct(pf.tradePct)})`,
        {
          bg: winHold ? 'rgba(136, 19, 55, 0.92)' : 'rgba(6, 78, 59, 0.92)',
          color: winHold ? GOLD_LIGHT : DOWN_GREEN_BRIGHT,
          border: winHold ? GOLD : DOWN_GREEN,
          fontSize: 12,
          padX: 10,
          h: 24,
          maxWidth: 168,
          noClamp: true,
        },
      );
    }

    ctx.restore();
  }

  function drawBuySellButtons(ctx) {
    // Left: 买入 (Vibrant Red when flat, dimmed when already holding)
    ctx.save();
    ctx.globalAlpha = isHolding ? 0.42 : 1.0;
    drawPillButton(ctx, buyBtnRect, '买入', {
      bg: UP_RED,
      bgBottom: '#BE123C',
      border: isHolding ? 'rgba(255,255,255,0.35)' : GOLD_LIGHT,
      text: '#FFFFFF',
      fontSize: 21,
      radius: 28,
      shimmer: isHolding ? null : t,
    });
    ctx.restore();

    // Right: 卖出 (Vibrant Green when holding, dimmed when flat)
    ctx.save();
    ctx.globalAlpha = isHolding ? 1.0 : 0.42;
    drawPillButton(ctx, sellBtnRect, '卖出', {
      bg: DOWN_GREEN,
      bgBottom: '#059669',
      border: isHolding ? '#FFFFFF' : 'rgba(255,255,255,0.35)',
      text: '#042F2E',
      fontSize: 21,
      radius: 28,
      shimmer: isHolding ? t : null,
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
    ctx.fillStyle = 'rgba(5, 8, 18, 0.86)';
    ctx.fillRect(0, 0, w, h);

    const topSafe = Math.max(74, Math.round(h * 0.115));
    const botSafe = Math.max(28, Math.round(h * 0.045));
    const availH = Math.max(320, h - topSafe - botSafe);

    const cw = Math.min(w - 32, 336);
    const ch = Math.min(availH, 428);
    const midX = Math.round(w * 0.5);
    const cx = Math.round(midX - cw * 0.5);
    const cy = Math.round(topSafe + Math.max(0, (availH - ch) * 0.5));
    const k = clamp(ch / 428, 0.78, 1.0);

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

    // Header Title + Cute Eggy Avatar
    const headerStr = busted ? '💥 破产清算 · 实盘战绩单' : '📈 蛋仔炒股王 · 实盘战绩单';
    fillFittedText(ctx, headerStr, midX, curY + 12, cw - 32, Math.round(18 * k), {
      weight: 900,
      color: GOLD_LIGHT,
      minSize: 13,
    });
    curY += Math.round(32 * k);

    const eggImg = pf.returnPct >= 20
      ? assets.getEggy('yellow', 'pose')
      : (isProfit ? assets.getEggy('blue', 'look') : assets.getEggy('red', 'angry'));
    const imgH = Math.round(74 * k);
    drawSprite(ctx, eggImg, midX, curY + imgH * 0.5, imgH, imgH, { shadow: true });
    curY += imgH + Math.round(10 * k);

    // 3 Core Share Metrics Box: 收益金额 / 收益率 / 操作次数
    const boxW = cw - 32;
    const boxH = Math.round(146 * k);
    const boxX = Math.round(midX - boxW * 0.5);
    ctx.fillStyle = '#141E38';
    roundRectPath(ctx, boxX, curY, boxW, boxH, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Big Metric 1: 收益金额
    fillFittedText(ctx, '收益金额 (初始本金 ¥1,000.00)', midX, curY + Math.round(22 * k), boxW - 20, Math.round(11.5 * k), {
      weight: 700,
      color: '#94A3B8',
      minSize: 9.5,
    });
    fillFittedText(ctx, formatSignedMoney(pf.netProfit), midX, curY + Math.round(54 * k), boxW - 24, Math.round(32 * k), {
      weight: 900,
      family: '"Arial Black", "PingFang SC", system-ui, sans-serif',
      color: accent,
      minSize: 18,
    });

    // Divider inside metrics box
    const divY = curY + Math.round(82 * k);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(boxX + 14, divY);
    ctx.lineTo(boxX + boxW - 14, divY);
    ctx.stroke();

    // Side-by-side Metric 2 (收益率) & Metric 3 (操作次数)
    const leftColX = Math.round(boxX + boxW * 0.27);
    const rightColX = Math.round(boxX + boxW * 0.73);
    ctx.beginPath();
    ctx.moveTo(midX, divY + 8);
    ctx.lineTo(midX, curY + boxH - 8);
    ctx.stroke();

    fillFittedText(ctx, '收益率', leftColX, divY + Math.round(18 * k), boxW * 0.44, Math.round(11.5 * k), {
      weight: 700,
      color: '#94A3B8',
      minSize: 9.5,
    });
    fillFittedText(ctx, formatSignedPct(pf.returnPct), leftColX, divY + Math.round(42 * k), boxW * 0.44, Math.round(20 * k), {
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
    fillFittedText(ctx, `${opCount} 次`, rightColX, divY + Math.round(42 * k), boxW * 0.44, Math.round(20 * k), {
      weight: 900,
      color: '#F8FAFC',
      minSize: 13,
    });

    curY += boxH + Math.round(12 * k);

    // Screenshot Share Prompt
    fillFittedText(ctx, '📸 战绩海报已生成 · 直接截图即可分享晒单', midX, curY + Math.round(8 * k), cw - 28, Math.round(12 * k), {
      weight: 700,
      color: GOLD_LIGHT,
      minSize: 9.5,
    });
    curY += Math.round(24 * k);

    // Modal Buttons
    const btnW = cw - 40;
    const btnX = Math.round(midX - btnW * 0.5);
    const btn1H = Math.max(42, Math.round(46 * k));

    if (busted) {
      modalContinueRect = null;
      modalResetRect = { x: btnX, y: curY, w: btnW, h: btn1H };
      drawPillButton(ctx, modalResetRect, '重置 ¥1,000 再战大A', {
        bg: GOLD,
        bgBottom: '#D97706',
        text: '#111827',
        fontSize: Math.round(17.5 * k),
      });
    } else {
      modalContinueRect = { x: btnX, y: curY, w: btnW, h: btn1H };
      drawPillButton(ctx, modalContinueRect, '返回继续盯盘', {
        bg: GOLD,
        bgBottom: '#D97706',
        text: '#111827',
        fontSize: Math.round(17.5 * k),
      });
      curY += btn1H + Math.round(8 * k);
      const btn2H = Math.max(36, Math.round(38 * k));
      modalResetRect = { x: btnX, y: curY, w: btnW, h: btn2H };
      drawPillButton(ctx, modalResetRect, '重置 ¥1,000 新开局', {
        bg: '#1E293B',
        bgBottom: '#0F172A',
        border: 'rgba(148, 163, 184, 0.35)',
        text: '#CBD5E1',
        fontSize: Math.round(14 * k),
      });
    }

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

    if (hitRect(pt, buyBtnRect)) {
      handleBuy();
      return;
    }

    if (hitRect(pt, sellBtnRect)) {
      handleSell();
    }
  }

  function draw(ctx, w, h) {
    drawCachedBg(ctx, w, h, '#060913', '#0B1122', '#080D1B');
    const m = computeLayout(w, h);
    const pf = getPortfolio();

    ctx.save();
    juice.applyShake(ctx, w, h);
    drawMinimalTopHeader(ctx, m, pf);
    drawBorderlessKLine(ctx, w, m, pf);
    drawBuySellButtons(ctx);
    ctx.restore();

    juice.draw(ctx);
    drawShareCardModal(ctx, w, h, pf);
  }

  initMarket();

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
