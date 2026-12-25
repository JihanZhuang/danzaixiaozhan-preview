import { createAudio } from '../../../shared/audio.js';
import { createAssetBank } from '../../../shared/assets.js';
import {
  drawCachedBg,
  roundRectPath,
  hitRect,
  drawSprite,
  drawPillButton,
  drawBadge,
  drawFeedFingerCue,
  drawFeedTrialBar,
  createJuice,
} from '../../../shared/canvas-ui.js';

const UP_RED = '#FF2E4D';
const UP_RED_BRIGHT = '#FF6B81';
const DOWN_GREEN = '#00E676';
const GOLD = '#FACC15';
const GOLD_LIGHT = '#FEF08A';

const DEMO_STEPS = [
  { equity: 1288.0, gain: 288.0, pct: 28.8, msg: '🐂 抓到大阳线! 净赚 +¥288!' },
  { equity: 1688.0, gain: 688.0, pct: 68.8, msg: '🚀 二连板涨停! 净赚 +¥688!' },
  { equity: 2388.0, gain: 1388.0, pct: 138.8, msg: '👑 游资封板翻倍! 净赚 +¥1,388!' },
];

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function formatMoney(val) {
  const fixed = Math.max(0, val).toFixed(2);
  const parts = fixed.split('.');
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${parts[0]}.${parts[1]}`;
}

function drawDashedHLine(ctx, x0, x1, y, dash = 5, gap = 4) {
  ctx.beginPath();
  for (let x = x0; x < x1; x += dash + gap) {
    ctx.moveTo(x, y);
    ctx.lineTo(Math.min(x1, x + dash), y);
  }
  ctx.stroke();
}

function drawGoldenCrown(ctx, cx, cy, scale = 1) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#FACC15';
  ctx.strokeStyle = '#B45309';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-15, 7);
  ctx.lineTo(-18, -8);
  ctx.lineTo(-7, -1);
  ctx.lineTo(0, -13);
  ctx.lineTo(7, -1);
  ctx.lineTo(18, -8);
  ctx.lineTo(15, 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FF2E4D';
  ctx.beginPath();
  ctx.arc(0, 1, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FEF08A';
  ctx.beginPath();
  ctx.arc(-18, -9, 2.2, 0, Math.PI * 2);
  ctx.arc(0, -14, 2.6, 0, Math.PI * 2);
  ctx.arc(18, -9, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function createFeed(progress, bridge) {
  const audio = progress.audio || (progress.audio = createAudio('../../shared/sfx/'));
  const assets = progress.assets || (progress.assets = createAssetBank('../../shared/assets/'));
  const juice = createJuice();

  assets.preload([
    ['eggies', 'blue_look'],
    ['eggies', 'black_pose'],
    ['eggies', 'yellow_pose'],
    ['props', 'prop_fish'],
  ]);

  let viewW = 390;
  let viewH = 760;
  let t = 0;
  let taps = 0;
  let entering = false;
  let eggyBounce = 0;
  let surgeFlash = 0;
  let ctaRect = { x: 65, y: 560, w: 260, h: 62 };

  // Live simulated mini K-line chart state (A-Share 红涨绿跌)
  const VISIBLE_COUNT = 18;
  const candles = [];
  let candleSeq = 0;
  let currentPrice = 16.66;
  let candleTimer = 0;
  const CANDLE_DUR = 0.22;
  let targetEquity = 1000.0;
  let displayEquity = 1000.0;
  let lastTradeTag = null; // { seq, price, text }

  function seedMiniCandles() {
    candles.length = 0;
    currentPrice = 16.20;
    candleSeq = 0;
    // Generate an authentic wave of red & green candles leading up to live edge
    const pattern = [
      0.14, -0.09, 0.18, 0.22, -0.15, -0.12, 0.08, 0.25,
      -0.08, 0.19, 0.28, -0.16, -0.11, 0.16, 0.24, -0.07, 0.21, 0.15,
    ];
    for (let i = 0; i < VISIBLE_COUNT + 5; i++) {
      const open = currentPrice;
      const delta = pattern[i % pattern.length] + (Math.random() - 0.48) * 0.12;
      const close = Math.max(5.0, open + delta);
      const high = Math.max(open, close) + 0.05 + Math.random() * 0.16;
      const low = Math.min(open, close) - 0.05 - Math.random() * 0.15;
      currentPrice = close;
      candles.push({
        seq: ++candleSeq,
        open,
        high,
        low,
        close,
        vol: 0.38 + Math.min(0.62, Math.abs(delta) * 1.9),
      });
    }
  }
  seedMiniCandles();

  function getLayout(w, h) {
    const safe = bridge.getSafeRect();
    const cx = w * 0.5;
    const ctaH = 62;
    const idealCtaY = Math.round(h * 0.78 - ctaH * 0.5);
    const ctaY = Math.round(Math.min(safe.bottom - ctaH - 8, idealCtaY));
    const safeCtaW = bridge.getSymSafeWidth(ctaY + ctaH * 0.5, 16);
    const bw = Math.min(268, Math.max(184, safeCtaW - 8));
    ctaRect = { x: Math.round(cx - bw * 0.5), y: ctaY, w: bw, h: ctaH };

    const titleY = safe.top + 24;
    const subY = safe.top + 59;
    const trialY = ctaRect.y - 22;

    const arenaTop = subY + 22;
    const arenaBot = trialY - 18;
    const arenaH = Math.max(210, arenaBot - arenaTop);
    const arenaMidY = arenaTop + arenaH * 0.46;
    const arenaSymW = bridge.getSymSafeWidth(arenaMidY, 16);

    const cardW = Math.min(284, Math.max(204, arenaSymW - 6));
    const cardH = Math.min(238, Math.max(156, Math.round(arenaH * 0.74)));
    const cardX = Math.round(cx - cardW * 0.5);
    const cardY = Math.round(arenaTop + 2);

    const deskY = Math.min(arenaBot - 16, cardY + cardH + Math.max(26, (arenaH - cardH) * 0.52));

    return {
      safe,
      cx,
      titleY,
      subY,
      trialY,
      cardRect: { x: cardX, y: cardY, w: cardW, h: cardH },
      deskY,
    };
  }

  return {
    playable() { return true; },
    layout(w, h) {
      viewW = w;
      viewH = h;
      getLayout(w, h);
    },
    update(dt) {
      t += dt;
      eggyBounce = Math.max(0, eggyBounce - dt * 3.4);
      surgeFlash = Math.max(0, surgeFlash - dt * 2.8);
      displayEquity += (targetEquity - displayEquity) * (1 - Math.exp(-12 * dt));

      // Live 60fps intra-candle ticking
      candleTimer += dt;
      const cur = candles[candles.length - 1];
      if (cur) {
        const wave = Math.sin(t * 3.1) * 0.32 + (Math.random() - 0.485) * 1.35;
        currentPrice = Math.max(6.0, cur.close + wave * dt * 1.45);
        cur.close = currentPrice;
        if (currentPrice > cur.high) cur.high = currentPrice;
        if (currentPrice < cur.low) cur.low = currentPrice;
        cur.vol = clamp(cur.vol + Math.abs(wave) * dt * 0.45, 0.25, 1.0);
      }

      if (candleTimer >= CANDLE_DUR) {
        candleTimer -= CANDLE_DUR;
        candles.push({
          seq: ++candleSeq,
          open: currentPrice,
          high: currentPrice + 0.03,
          low: Math.max(5.0, currentPrice - 0.03),
          close: currentPrice,
          vol: 0.32 + Math.random() * 0.25,
        });
        if (candles.length > VISIBLE_COUNT + 8) {
          candles.shift();
        }
      }

      juice.update(dt);
    },
    pointer(type, pt) {
      if (type !== 'pointerdown') return;
      audio.unlock();
      const m = getLayout(viewW, viewH);

      if (hitRect(pt, ctaRect)) {
        if (entering) return;
        entering = true;
        audio.play('win', 0.72);
        bridge.enterDetail();
        setTimeout(() => { entering = false; }, 600);
        return;
      }

      // Single-tap demo: catch an explosive Limit-Up Big Red Candle (涨停大阳线)!
      const stepIdx = Math.min(DEMO_STEPS.length - 1, taps);
      const spec = DEMO_STEPS[stepIdx];
      taps++;
      progress.feedTaps = taps;
      eggyBounce = 1.0;
      surgeFlash = 1.0;

      if (taps <= DEMO_STEPS.length) {
        targetEquity = spec.equity;
      } else {
        targetEquity += 666.0;
      }

      // Inject blazing crimson bull surge onto active candle
      const cur = candles[candles.length - 1];
      if (cur) {
        const jump = 0.75 + Math.random() * 0.32;
        currentPrice = cur.open + Math.max(0.65, (cur.close - cur.open) + jump);
        cur.close = currentPrice;
        cur.high = currentPrice + 0.14;
        cur.vol = 1.0;
        lastTradeTag = {
          seq: cur.seq,
          price: currentPrice,
          text: taps <= DEMO_STEPS.length
            ? `+¥${Math.round(spec.gain)}`
            : `+¥${Math.round(targetEquity - 1000)}`,
        };
      }

      audio.play('coin', 0.84, 1.06);
      audio.playCombo('combo', Math.min(8, taps + 1), 0.76);
      if (taps >= 2) audio.play('rocket', 0.55, 1.12);

      const hitX = clamp(pt.x, m.cardRect.x + 28, m.cardRect.x + m.cardRect.w - 28);
      const hitY = clamp(pt.y, m.cardRect.y + 34, m.cardRect.y + m.cardRect.h - 20);
      juice.punch(8, 0, -1, 0.018);
      juice.slash(hitX, hitY, -0.48, 86, GOLD_LIGHT, 7, true);
      juice.ring(hitX, hitY, 80, UP_RED);
      juice.burst(hitX, hitY, 18, [UP_RED, GOLD, GOLD_LIGHT, '#FFFFFF'], 250, 6.5);
      const msg = taps <= DEMO_STEPS.length
        ? spec.msg
        : `🚀 ${taps}连板封神! 总资产 ¥${formatMoney(targetEquity)}!`;
      juice.floatText(m.cx, m.cardRect.y + 42, msg, GOLD_LIGHT, 19);
    },
    draw(ctx, w, h) {
      viewW = w;
      viewH = h;
      const m = getLayout(w, h);

      // 1. Cyber-Financial Obsidian Backdrop (strictly starts with drawCachedBg)
      drawCachedBg(ctx, w, h, '#050816', '#0A1026', '#09152E');

      // Dynamic crimson-gold edge aura (layered opaque hex + globalAlpha — zero CanvasGradient!)
      const auraPulse = 0.10 + 0.06 * Math.sin(t * 4.2) + surgeFlash * 0.18;
      ctx.save();
      ctx.fillStyle = taps >= 2 ? GOLD : UP_RED;
      ctx.globalAlpha = clamp(auraPulse, 0.06, 0.30);
      ctx.fillRect(0, 0, 7, h);
      ctx.fillRect(w - 7, 0, 7, h);
      ctx.globalAlpha = clamp(auraPulse * 0.52, 0.03, 0.16);
      ctx.fillRect(0, 0, 18, h);
      ctx.fillRect(w - 18, 0, 18, h);
      ctx.restore();

      // Subtle perspective cyber floor lines
      ctx.save();
      ctx.strokeStyle = '#1E3A8A';
      ctx.globalAlpha = 0.22;
      ctx.lineWidth = 1;
      const horizonY = h * 0.68;
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath();
        ctx.moveTo(m.cx + i * 26, horizonY);
        ctx.lineTo(m.cx + i * 94, h);
        ctx.stroke();
      }
      for (let r = 0; r < 4; r++) {
        const gy = horizonY + ((r * 0.25 + (t * 0.22) % 0.25)) * (h - horizonY);
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
        ctx.stroke();
      }
      ctx.restore();

      ctx.save();
      juice.applyShake(ctx, w, h);

      // 2. Centerpiece Mini Cyber-Candlestick Trading Terminal
      const cr = m.cardRect;
      ctx.fillStyle = '#080E24';
      roundRectPath(ctx, cr.x, cr.y, cr.w, cr.h, 18);
      ctx.fill();

      ctx.fillStyle = '#0E1736';
      roundRectPath(ctx, cr.x + 3, cr.y + 3, cr.w - 6, 56, 15);
      ctx.fill();

      ctx.strokeStyle = surgeFlash > 0.1 ? GOLD : (taps > 0 ? UP_RED : '#38BDF8');
      ctx.lineWidth = 2.6;
      roundRectPath(ctx, cr.x, cr.y, cr.w, cr.h, 18);
      ctx.stroke();

      // Terminal Wealth Header: ¥1,000 -> ¥1,688 (+68.8%)
      const netGain = displayEquity - 1000.0;
      const pctGain = (netGain / 1000.0) * 100;
      const isProfit = netGain >= -0.01;

      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#94A3B8';
      ctx.font = '700 10.5px "PingFang SC", system-ui, sans-serif';
      ctx.fillText('📈 咸鱼重工 000666 · 模拟实盘', cr.x + 12, cr.y + 16, cr.w - 24);

      ctx.fillStyle = '#FFFBEB';
      ctx.font = '900 22px "Arial Black", "PingFang SC", system-ui, sans-serif';
      ctx.fillText(`¥${formatMoney(displayEquity)}`, cr.x + 12, cr.y + 40, cr.w * 0.56);

      // Live Return % Neon Pill on top-right of terminal
      const pctText = `${isProfit ? '+' : ''}${pctGain.toFixed(1)}%`;
      const pillW = 74;
      const pillH = 25;
      const pillX = cr.x + cr.w - pillW - 10;
      const pillY = cr.y + 26;
      ctx.fillStyle = taps > 0 ? '#9F1239' : '#1E293B';
      roundRectPath(ctx, pillX, pillY, pillW, pillH, 12);
      ctx.fill();
      ctx.strokeStyle = taps > 0 ? UP_RED : '#475569';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillStyle = taps > 0 ? GOLD_LIGHT : '#E2E8F0';
      ctx.font = '900 13px "Arial Black", system-ui, sans-serif';
      ctx.fillText(pctText, pillX + pillW * 0.5, pillY + pillH * 0.5 + 0.5, pillW - 8);

      // K-Line Plot Area inside Terminal Card
      const plotL = cr.x + 12;
      const plotR = cr.x + cr.w - 14;
      const plotT = cr.y + 66;
      const plotB = cr.y + cr.h - 28;
      const volT = plotB + 4;
      const volB = cr.y + cr.h - 9;

      // Subtle horizontal grid lines
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
      ctx.lineWidth = 1;
      for (let g = 0; g <= 2; g++) {
        const gy = plotT + ((plotB - plotT) * g) / 2;
        ctx.beginPath();
        ctx.moveTo(plotL, gy);
        ctx.lineTo(plotR, gy);
        ctx.stroke();
      }

      const startIdx = Math.max(0, candles.length - VISIBLE_COUNT);
      let minP = Infinity;
      let maxP = -Infinity;
      for (let i = startIdx; i < candles.length; i++) {
        if (candles[i].low < minP) minP = candles[i].low;
        if (candles[i].high > maxP) maxP = candles[i].high;
      }
      const spanP = Math.max(0.45, maxP - minP);
      const padP = spanP * 0.16;
      const loP = minP - padP;
      const hiP = maxP + padP;
      const priceToY = (p) => plotB - ((p - loP) / (hiP - loP)) * (plotB - plotT);

      const scrollFrac = clamp(candleTimer / CANDLE_DUR, 0, 1);
      const cometX = plotR - 8;
      const stepX = (cometX - (plotL + 6)) / (VISIBLE_COUNT - 1);
      const bodyW = Math.max(4, Math.min(8.5, stepX * 0.66));
      const lastCandle = candles[candles.length - 1];
      const seqToX = (seq) => cometX - ((lastCandle.seq - seq) + scrollFrac) * stepX;

      // Translucent price mountain ribbon
      ctx.save();
      ctx.fillStyle = UP_RED;
      ctx.globalAlpha = 0.10;
      ctx.beginPath();
      let startedPoly = false;
      let firstX = plotL;
      for (let i = startIdx; i < candles.length; i++) {
        const cxCandle = seqToX(candles[i].seq);
        if (cxCandle < plotL) continue;
        const cyClose = priceToY(candles[i].close);
        if (!startedPoly) {
          firstX = cxCandle;
          ctx.moveTo(cxCandle, cyClose);
          startedPoly = true;
        } else {
          ctx.lineTo(cxCandle, cyClose);
        }
      }
      if (startedPoly) {
        const yNow = priceToY(currentPrice);
        ctx.lineTo(cometX, yNow);
        ctx.lineTo(cometX, plotB);
        ctx.lineTo(firstX, plotB);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Candlesticks + Volume Bars (红涨绿跌!)
      for (let i = startIdx; i < candles.length; i++) {
        const c = candles[i];
        const cxCandle = seqToX(c.seq);
        if (cxCandle < plotL + bodyW * 0.4 || cxCandle > plotR) continue;
        const isUp = c.close >= c.open;
        const col = isUp ? UP_RED : DOWN_GREEN;

        const yHigh = priceToY(c.high);
        const yLow = priceToY(c.low);
        const yOpen = priceToY(c.open);
        const yClose = priceToY(c.close);
        const topY = Math.min(yOpen, yClose);
        const bh = Math.max(2.4, Math.abs(yClose - yOpen));

        ctx.strokeStyle = col;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(cxCandle, yHigh);
        ctx.lineTo(cxCandle, yLow);
        ctx.stroke();

        ctx.fillStyle = col;
        ctx.fillRect(cxCandle - bodyW * 0.5, topY, bodyW, bh);

        if (isUp && bh > 6) {
          ctx.fillStyle = UP_RED_BRIGHT;
          ctx.fillRect(cxCandle - bodyW * 0.26, topY + 1, bodyW * 0.52, Math.max(2, bh - 2));
        }

        // Volume bar
        const vh = Math.max(2, (volB - volT) * c.vol);
        ctx.save();
        ctx.globalAlpha = 0.72;
        ctx.fillStyle = col;
        ctx.fillRect(cxCandle - bodyW * 0.45, volB - vh, bodyW * 0.9, vh);
        ctx.restore();
      }

      // Golden MA5 Moving Average Line
      ctx.save();
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 2;
      ctx.beginPath();
      let maStarted = false;
      for (let i = startIdx; i < candles.length; i++) {
        const cxCandle = seqToX(candles[i].seq);
        if (cxCandle < plotL + 2) continue;
        let sum = 0;
        let cnt = 0;
        for (let k = Math.max(0, i - 4); k <= i; k++) {
          sum += candles[k].close;
          cnt++;
        }
        const maY = priceToY(sum / cnt);
        if (!maStarted) {
          ctx.moveTo(cxCandle, maY);
          maStarted = true;
        } else {
          ctx.lineTo(cxCandle, maY);
        }
      }
      if (maStarted) ctx.stroke();
      ctx.restore();

      // Blazing Laser Crosshair & Live Comet Head
      const yCur = priceToY(currentPrice);
      const lastUp = lastCandle ? lastCandle.close >= lastCandle.open : true;
      const laserCol = lastUp ? UP_RED : DOWN_GREEN;

      ctx.save();
      ctx.strokeStyle = laserCol;
      ctx.globalAlpha = 0.65;
      ctx.lineWidth = 1.4;
      drawDashedHLine(ctx, plotL, cometX, yCur, 5, 4);
      ctx.restore();

      const pulseR = 7 + Math.sin(t * 9) * 2.5;
      ctx.save();
      ctx.fillStyle = laserCol;
      ctx.globalAlpha = 0.26;
      ctx.beginPath();
      ctx.arc(cometX, yCur, pulseR + 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.65;
      ctx.beginPath();
      ctx.arc(cometX, yCur, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(cometX, yCur, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Stamped Demo Profit Tag scrolling on K-line
      if (lastTradeTag) {
        const tx = clamp(seqToX(lastTradeTag.seq), plotL + 36, cometX - 18);
        const ty = clamp(priceToY(lastTradeTag.price) - 18, plotT + 12, plotB - 14);
        drawBadge(ctx, tx, ty, `🐂 ${lastTradeTag.text}`, {
          bg: 'rgba(159, 18, 57, 0.94)',
          color: GOLD_LIGHT,
          border: GOLD,
          fontSize: 11.5,
          padX: 8,
          h: 21,
          maxWidth: 108,
        });
      }

      // 3. Eggy Trader Cockpit Mascot beside/below Terminal
      const squish = Math.sin(eggyBounce * Math.PI);
      const bob = Math.sin(t * 3.8) * 3.5;
      const eggyX = m.cx - Math.min(72, cr.w * 0.27);
      const eggyY = m.deskY + bob - squish * 8;
      const eggySkin = taps >= 2 ? ['yellow', 'pose'] : (taps === 1 ? ['black', 'pose'] : ['blue', 'look']);

      drawSprite(ctx, assets.getEggy(eggySkin[0], eggySkin[1]), eggyX, eggyY, 74, 74, {
        scaleX: 1 + squish * 0.14,
        scaleY: 1 - squish * 0.11,
        shadow: true,
      });

      if (taps >= 2) {
        drawGoldenCrown(ctx, eggyX, eggyY - 34, 0.92);
        drawSprite(ctx, assets.getProp('prop_fish'), eggyX + 32, eggyY - 4, 46, 46, {
          rot: -0.4 + Math.sin(t * 9) * 0.25,
        });
      }

      // Trader Status Speech Chip next to Eggy
      const chipText = taps === 0
        ? '👀 1000块本金已就位!'
        : (taps === 1 ? '🕶️ 游资点火吃大肉!' : '👑 连抓涨停大妖股!');
      drawBadge(ctx, m.cx + Math.min(44, cr.w * 0.16), m.deskY + 2, chipText, {
        bg: taps >= 2 ? 'rgba(159, 18, 57, 0.92)' : 'rgba(15, 23, 42, 0.90)',
        color: taps >= 1 ? GOLD_LIGHT : '#E2E8F0',
        border: taps >= 1 ? GOLD : '#38BDF8',
        fontSize: 12.5,
        padX: 11,
        h: 27,
        maxWidth: Math.max(132, cr.w - 92),
      });

      if (taps === 0) {
        drawFeedFingerCue(ctx, cometX - 24, yCur + 4, t, '点一下试抓涨停大阳线!');
      }

      ctx.restore();

      // 4. Headline, Sub-badge, Trial Bar & Centered CTA Button
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const headMaxW = bridge.getSymSafeWidth(m.titleY, 14);
      ctx.font = '900 25px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      ctx.lineWidth = 7;
      ctx.strokeStyle = 'rgba(5, 8, 22, 0.95)';
      ctx.strokeText('给你1000块闯大A，能赚多少？', m.cx, m.titleY, headMaxW);
      ctx.fillStyle = GOLD_LIGHT;
      ctx.fillText('给你1000块闯大A，能赚多少？', m.cx, m.titleY, headMaxW);

      drawBadge(ctx, m.cx, m.subY, '红涨绿跌实时K线 · 按住买入松手卖出!', {
        bg: 'rgba(15, 23, 42, 0.90)',
        color: '#FFE4E6',
        border: UP_RED,
        fontSize: 12.8,
        h: 29,
        maxWidth: bridge.getSymSafeWidth(m.subY, 14),
      });

      drawFeedTrialBar(ctx, m.cx, m.trialY, taps, 3, {
        idleText: '👆 点一下试抓涨停大阳线',
        progressPrefix: '🚀 涨停连板',
        doneText: '👑 股神手感觉醒! 点下方领1000块实盘',
        accent: GOLD_LIGHT,
        maxWidth: Math.min(278, bridge.getSymSafeWidth(m.trialY, 16)),
      });

      const ctaPulse = 1 + Math.sin(t * 5.2) * 0.028;
      ctx.translate(m.cx, ctaRect.y + ctaRect.h * 0.5);
      ctx.scale(ctaPulse, ctaPulse);
      ctx.translate(-m.cx, -(ctaRect.y + ctaRect.h * 0.5));
      drawPillButton(ctx, ctaRect, '领1000块进场操盘', {
        icon: '📈',
        bg: UP_RED,
        bgBottom: '#BE123C',
        border: GOLD_LIGHT,
        text: '#FFFFFF',
        fontSize: 20,
        shimmer: t,
      });
      ctx.restore();

      juice.draw(ctx);
    },
    cancel() {},
  };
}
