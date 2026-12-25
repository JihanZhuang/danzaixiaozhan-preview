import { createAudio } from '../../../shared/audio.js';
import {
  createJuice,
  drawBadge,
  drawCachedBg,
  drawFeedFingerCue,
  drawPillButton,
  fillFittedText,
  hitRect,
  roundRectPath,
} from '../../../shared/canvas-ui.js';

const UP_RED = '#FF2E4D';
const UP_RED_BRIGHT = '#FF758F';
const DOWN_GREEN = '#00E676';
const GOLD = '#FACC15';
const GOLD_LIGHT = '#FEF08A';

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function formatMoney(val) {
  const fixed = Math.max(0, val).toFixed(2);
  const parts = fixed.split('.');
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${parts[0]}.${parts[1]}`;
}

export function createFeed(progress, bridge) {
  const audio = progress.audio || (progress.audio = createAudio('../../shared/sfx/'));
  const juice = createJuice();

  let viewW = 390;
  let viewH = 844;
  let t = 0;
  let taps = 0;
  let entering = false;
  let ctaRect = { x: 65, y: 610, w: 260, h: 62 };

  const VISIBLE_COUNT = 26;
  const candles = [];
  let candleSeq = 0;
  let currentPrice = 18.60;
  let candleTimer = 0;
  const CANDLE_DUR = 0.20;
  let targetEquity = 1000.0;
  let displayEquity = 1000.0;

  function seedCandles() {
    candles.length = 0;
    currentPrice = 18.20;
    candleSeq = 0;
    const pattern = [
      0.14, -0.10, 0.22, 0.26, -0.15, -0.12, 0.11, 0.29,
      -0.09, 0.21, 0.30, -0.18, -0.11, 0.18, 0.27, -0.08,
    ];
    for (let i = 0; i < VISIBLE_COUNT + 4; i++) {
      const open = currentPrice;
      const delta = pattern[i % pattern.length] + (Math.random() - 0.48) * 0.14;
      const close = Math.max(5.0, open + delta);
      const high = Math.max(open, close) + 0.06 + Math.random() * 0.18;
      const low = Math.min(open, close) - 0.06 - Math.random() * 0.16;
      currentPrice = close;
      candles.push({
        seq: ++candleSeq,
        open,
        high,
        low,
        close,
        vol: 0.32 + Math.min(0.68, Math.abs(delta) * 1.9),
      });
    }
  }
  seedCandles();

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
    const metricY = safe.top + 68;
    const chartTop = metricY + 34;
    const chartBot = ctaRect.y - 26;
    return { safe, cx, titleY, metricY, chartTop, chartBot };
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
      displayEquity += (targetEquity - displayEquity) * (1 - Math.exp(-11 * dt));

      candleTimer += dt;
      const cur = candles[candles.length - 1];
      if (cur) {
        const wave = Math.sin(t * 2.8) * 0.30 + (Math.random() - 0.485) * 1.45;
        currentPrice = Math.max(6.0, cur.close + wave * dt * 1.45);
        cur.close = currentPrice;
        if (currentPrice > cur.high) cur.high = currentPrice;
        if (currentPrice < cur.low) cur.low = currentPrice;
        cur.vol = clamp(cur.vol + Math.abs(wave) * dt * 0.45, 0.22, 1.0);
      }

      if (candleTimer >= CANDLE_DUR) {
        candleTimer -= CANDLE_DUR;
        candles.push({
          seq: ++candleSeq,
          open: currentPrice,
          high: currentPrice + 0.03,
          low: Math.max(5.0, currentPrice - 0.03),
          close: currentPrice,
          vol: 0.28 + Math.random() * 0.26,
        });
        if (candles.length > VISIBLE_COUNT + 6) candles.shift();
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

      taps++;
      progress.feedTaps = taps;
      targetEquity += 268 + taps * 120;

      const cur = candles[candles.length - 1];
      if (cur) {
        currentPrice = cur.open + Math.max(0.55, (cur.close - cur.open) + 0.65);
        cur.close = currentPrice;
        cur.high = currentPrice + 0.14;
        cur.vol = 1.0;
      }

      audio.play('coin', 0.82, 1.06);
      juice.punch(7, 0, -1, 0.016);
      juice.ring(m.cx, (m.chartTop + m.chartBot) * 0.5, 76, UP_RED);
      juice.burst(m.cx, (m.chartTop + m.chartBot) * 0.5, 14, [UP_RED, GOLD, '#FFFFFF'], 230, 6);
      juice.floatText(m.cx, m.chartTop + 36, `📈 抓到大阳线 +¥${Math.round(targetEquity - 1000)}!`, GOLD_LIGHT, 20);
    },
    draw(ctx, w, h) {
      viewW = w;
      viewH = h;
      const m = getLayout(w, h);
      drawCachedBg(ctx, w, h, '#060913', '#0B1122', '#080D1B');

      ctx.save();
      juice.applyShake(ctx, w, h);

      // Clean Title & Live Profit Readout (no cluttered boxes or borders!)
      const headMaxW = bridge.getSymSafeWidth(m.titleY, 16);
      fillFittedText(ctx, '蛋仔炒股王：1000块闯大A', m.cx, m.titleY, headMaxW, 25, {
        weight: 900,
        color: '#F8FAFC',
        strokeColor: 'rgba(6, 9, 19, 0.92)',
        strokeWidth: 6,
        minSize: 17,
      });

      const gain = displayEquity - 1000.0;
      const pct = (gain / 1000.0) * 100;
      const metricStr = `¥${formatMoney(displayEquity)}   ${gain >= 0 ? '+' : ''}${pct.toFixed(1)}%`;
      drawBadge(ctx, m.cx, m.metricY, metricStr, {
        bg: 'rgba(15, 23, 42, 0.85)',
        color: gain > 0.5 ? UP_RED_BRIGHT : GOLD_LIGHT,
        border: gain > 0.5 ? UP_RED : 'rgba(250, 204, 21, 0.55)',
        fontSize: 16,
        padX: 16,
        h: 32,
        maxWidth: bridge.getSymSafeWidth(m.metricY, 16),
      });

      // Borderless Live K-Line inside safe symmetric band
      const plotSymW = bridge.getSymSafeWidth((m.chartTop + m.chartBot) * 0.5, 16);
      const plotL = Math.round(m.cx - plotSymW * 0.5) + 4;
      const plotR = Math.round(m.cx + plotSymW * 0.5) - 8;
      const volH = 26;
      const mainT = m.chartTop;
      const mainB = m.chartBot - volH - 6;
      const volB = m.chartBot;

      for (let g = 0; g <= 3; g++) {
        const gy = mainT + ((mainB - mainT) * g) / 3;
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.11)';
        ctx.lineWidth = 1;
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
      const span = Math.max(0.5, maxP - minP);
      const loP = minP - span * 0.16;
      const hiP = maxP + span * 0.16;
      const priceToY = (p) => clamp(mainB - ((p - loP) / (hiP - loP)) * (mainB - mainT), mainT + 2, mainB - 2);

      const lastCandle = candles[candles.length - 1];
      if (lastCandle) {
        const scrollFrac = clamp(candleTimer / CANDLE_DUR, 0, 1);
        const cometX = plotR - 8;
        const stepX = (cometX - (plotL + 6)) / (VISIBLE_COUNT - 1);
        const bodyW = clamp(stepX * 0.65, 3.6, 8.2);
        const seqToX = (seq) => cometX - ((lastCandle.seq - seq) + scrollFrac) * stepX;

        for (let i = startIdx; i < candles.length; i++) {
          const c = candles[i];
          const cxC = seqToX(c.seq);
          if (cxC < plotL || cxC > plotR) continue;
          const isUp = c.close >= c.open;
          const col = isUp ? UP_RED : DOWN_GREEN;
          const yHigh = priceToY(c.high);
          const yLow = priceToY(c.low);
          const yOpen = priceToY(c.open);
          const yClose = priceToY(c.close);
          const bTop = Math.min(yOpen, yClose);
          const bH = Math.max(2.2, Math.abs(yClose - yOpen));

          ctx.strokeStyle = col;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(cxC, yHigh);
          ctx.lineTo(cxC, yLow);
          ctx.stroke();

          ctx.fillStyle = col;
          ctx.fillRect(cxC - bodyW * 0.5, bTop, bodyW, bH);

          ctx.save();
          ctx.globalAlpha = 0.52;
          const vH = Math.max(2, volH * c.vol);
          ctx.fillRect(cxC - bodyW * 0.44, volB - vH, bodyW * 0.88, vH);
          ctx.restore();
        }

        // MA7 Golden Curve
        ctx.strokeStyle = GOLD;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        let started = false;
        for (let i = startIdx; i < candles.length; i++) {
          const cxC = seqToX(candles[i].seq);
          if (cxC < plotL || cxC > plotR) continue;
          let sum = 0;
          let cnt = 0;
          for (let k = Math.max(0, i - 6); k <= i; k++) {
            sum += candles[k].close;
            cnt++;
          }
          const my = priceToY(sum / cnt);
          if (!started) { ctx.moveTo(cxC, my); started = true; } else ctx.lineTo(cxC, my);
        }
        if (started) ctx.stroke();

        const yNow = priceToY(currentPrice);
        ctx.fillStyle = lastCandle.close >= lastCandle.open ? UP_RED : DOWN_GREEN;
        ctx.beginPath();
        ctx.arc(cometX, yNow, 4.5, 0, Math.PI * 2);
        ctx.fill();

        if (taps === 0) {
          drawFeedFingerCue(ctx, cometX - 42, yNow - 10, t, '点一下试抓大阳线');
        }
      }

      drawPillButton(ctx, ctaRect, '进入实盘开炒', {
        icon: '📈',
        bg: UP_RED,
        bgBottom: '#BE123C',
        border: GOLD_LIGHT,
        text: '#FFFFFF',
        fontSize: 20,
        shimmer: t,
      });

      juice.draw(ctx);
      ctx.restore();
    },
    cancel() {},
  };
}
