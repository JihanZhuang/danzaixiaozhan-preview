import { createAudio } from '../../../shared/audio.js';
import { createAssetBank } from '../../../shared/assets.js';
import {
  createJuice,
  drawBadge,
  drawCachedBg,
  drawFeedFingerCue,
  drawPillButton,
  drawSprite,
  fillFittedText,
  hitRect,
} from '../../../shared/canvas-ui.js';

const UP_RED = '#FF2E4D';
const UP_RED_BRIGHT = '#FF758F';
const DOWN_GREEN = '#00E676';
const DOWN_GREEN_BRIGHT = '#6EE7B7';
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

function drawDashedLine(ctx, x0, y0, x1, y1, dash = 5, gap = 4) {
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

export function createFeed(progress, bridge) {
  const audio = progress.audio || (progress.audio = createAudio('../../shared/sfx/'));
  const assets = progress.assets || (progress.assets = createAssetBank('../../shared/assets/'));
  const juice = createJuice();

  assets.preload([
    ['eggies', 'yellow_pose'],
    ['eggies', 'red_cheer'],
    ['eggies', 'red_wave'],
  ]);

  let viewW = 390;
  let viewH = 844;
  let t = 0;
  let taps = 0;
  let entering = false;
  let ctaRect = { x: 65, y: 610, w: 260, h: 62 };

  // Pre-seeded calm mini history candles + smooth intraday curve for "易中天"
  const miniDays = [
    { o: 21.8, h: 22.3, l: 21.5, c: 22.1 },
    { o: 22.1, h: 22.7, l: 21.9, c: 22.5 },
    { o: 22.5, h: 22.8, l: 22.0, c: 22.1 },
    { o: 22.1, h: 22.4, l: 21.7, c: 21.9 },
    { o: 21.9, h: 22.6, l: 21.8, c: 22.5 },
    { o: 22.5, h: 23.4, l: 22.4, c: 23.2 },
    { o: 23.2, h: 23.8, l: 22.9, c: 23.6 },
    { o: 23.6, h: 24.0, l: 23.1, c: 23.3 },
    { o: 23.3, h: 24.1, l: 23.2, c: 23.9 },
    { o: 23.9, h: 24.4, l: 23.7, c: 24.2 },
  ];

  const PREV_CLOSE = 24.20;
  const DAY_MINUTES = 240;
  const points = [];
  const pins = [];
  let dayMin = 0;
  let curPrice = PREV_CLOSE;
  let curVwap = PREV_CLOSE;
  let cumPV = PREV_CLOSE;
  let cumV = 1;
  let vel = 0.0004;
  let boostImpulse = 0;
  let eggyBounce = 0;
  let targetEquity = 1000.0;
  let displayEquity = 1000.0;

  function seedIntraday() {
    points.length = 0;
    pins.length = 0;
    dayMin = 0;
    curPrice = PREV_CLOSE * 0.992;
    curVwap = curPrice;
    cumPV = curPrice;
    cumV = 1;
    points.push({ min: 0, price: curPrice, vwap: curVwap });

    const waveScript = [
      -0.0012, -0.0010, -0.0004, 0.0008, 0.0014, 0.0012, -0.0005, -0.0003,
      0.0011, 0.0015, 0.0009, -0.0004, 0.0010, 0.0012,
    ];
    for (let i = 1; i <= 96; i++) {
      dayMin = i;
      const wv = waveScript[Math.floor(i / 7) % waveScript.length];
      curPrice = clamp(curPrice * (1 + wv * 0.6), PREV_CLOSE * 0.93, PREV_CLOSE * 1.09);
      const vol = 1 + Math.abs(wv) * 420;
      cumV += vol;
      cumPV += curPrice * vol;
      curVwap = cumPV / cumV;
      points.push({ min: dayMin, price: curPrice, vwap: curVwap });
    }
    const dipPt = points[22];
    if (dipPt) pins.push({ min: dipPt.min, price: dipPt.price });
  }
  seedIntraday();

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
    const metricY = safe.top + 64;
    const chartTop = metricY + 28;
    const chartBot = ctaRect.y - 22;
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
      displayEquity += (targetEquity - displayEquity) * (1 - Math.exp(-8 * dt));
      if (eggyBounce > 0) eggyBounce = Math.max(0, eggyBounce - dt * 4);
      if (boostImpulse > 0) boostImpulse = Math.max(0, boostImpulse - dt * 2.2);

      // Calm readable Feed intraday flow (~3.2 min/sec)
      const dMin = dt * 3.2;
      dayMin += dMin;
      if (dayMin >= DAY_MINUTES - 4) {
        seedIntraday();
      } else {
        const wave = Math.sin(t * 0.95) * 0.0007 + Math.cos(t * 0.52) * 0.00045 + boostImpulse * 0.0038;
        vel += (wave - vel) * (1 - Math.exp(-3.0 * dt));
        curPrice = clamp(curPrice * (1 + vel * dMin * 1.6), PREV_CLOSE * 0.92, PREV_CLOSE * 1.095);
        const vol = (1 + Math.abs(vel) * 350) * dMin;
        cumV += vol;
        cumPV += curPrice * vol;
        curVwap = cumPV / cumV;
        const last = points[points.length - 1];
        if (!last || dayMin - last.min >= 1.2) {
          points.push({ min: dayMin, price: curPrice, vwap: curVwap });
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

      taps++;
      progress.feedTaps = taps;
      targetEquity += 1000;
      boostImpulse = 1.0;
      eggyBounce = 1.0;
      pins.push({ min: dayMin, price: curPrice });
      if (pins.length > 8) pins.shift();

      audio.play('coin', 0.82, 1.08);
      juice.punch(6, 0, -1, 0.014);
      juice.ring(m.cx, (m.chartTop + m.chartBot) * 0.5, 74, UP_RED);
      juice.burst(m.cx, (m.chartTop + m.chartBot) * 0.5, 14, [UP_RED, GOLD, '#FFFFFF'], 220, 5.5);
      juice.floatText(m.cx, m.chartTop + 34, '📈 易中天 买入+1k · 稳步拉升!', GOLD_LIGHT, 18.5);
    },
    draw(ctx, w, h) {
      viewW = w;
      viewH = h;
      const m = getLayout(w, h);
      drawCachedBg(ctx, w, h, '#060913', '#0B1122', '#080D1B');

      ctx.save();
      juice.applyShake(ctx, w, h);

      const headMaxW = bridge.getSymSafeWidth(m.titleY, 16);
      fillFittedText(ctx, '蛋仔炒股王：1000块闯大A', m.cx, m.titleY, headMaxW, 24.5, {
        weight: 900,
        color: '#F8FAFC',
        strokeColor: 'rgba(6, 9, 19, 0.92)',
        strokeWidth: 6,
        minSize: 17,
      });

      const dayPct = ((curPrice - PREV_CLOSE) / PREV_CLOSE) * 100;
      const metricStr = `易中天 ${curPrice.toFixed(2)} (${dayPct >= 0 ? '+' : ''}${dayPct.toFixed(2)}%) · ¥${formatMoney(displayEquity)}`;
      drawBadge(ctx, m.cx, m.metricY, metricStr, {
        bg: 'rgba(15, 23, 42, 0.88)',
        color: dayPct >= 0 ? UP_RED_BRIGHT : DOWN_GREEN_BRIGHT,
        border: dayPct >= 0 ? UP_RED : DOWN_GREEN,
        fontSize: 13.5,
        padX: 13,
        h: 30,
        maxWidth: bridge.getSymSafeWidth(m.metricY, 14),
      });

      // Borderless Mini Past-Days Strip + Smooth Intraday Curve inside symmetric safe band
      const plotSymW = bridge.getSymSafeWidth((m.chartTop + m.chartBot) * 0.5, 16);
      const plotL = Math.round(m.cx - plotSymW * 0.5) + 6;
      const plotR = Math.round(m.cx + plotSymW * 0.5) - 6;
      const plotW = Math.max(160, plotR - plotL);

      // Top Mini 10-Day History Strip (44px tall)
      const miniT = m.chartTop + 4;
      const miniH = 44;
      const miniB = miniT + miniH;
      const stepK = plotW / (miniDays.length + 1);
      for (let i = 0; i < miniDays.length; i++) {
        const c = miniDays[i];
        const kx = plotL + (i + 0.5) * stepK;
        const mapY = (p) => clamp(miniB - ((p - 21.2) / 3.6) * (miniH - 8) - 4, miniT + 2, miniB - 2);
        const col = c.c >= c.o ? UP_RED : DOWN_GREEN;
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(kx, mapY(c.h));
        ctx.lineTo(kx, mapY(c.l));
        ctx.stroke();
        ctx.fillStyle = col;
        const topB = Math.min(mapY(c.o), mapY(c.c));
        ctx.fillRect(kx - 4, topB, 8, Math.max(2, Math.abs(mapY(c.c) - mapY(c.o))));
      }
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(plotL, miniB + 2);
      ctx.lineTo(plotR, miniB + 2);
      ctx.stroke();

      // Main Intraday Curve below
      const volH = 20;
      const mainT = miniB + 12;
      const mainB = m.chartBot - volH - 14;
      const volB = m.chartBot - 11;

      const spanPct = 0.085;
      const hiP = PREV_CLOSE * (1 + spanPct);
      const loP = PREV_CLOSE * (1 - spanPct);
      const priceToY = (p) => clamp(mainB - ((p - loP) / (hiP - loP)) * (mainB - mainT), mainT + 2, mainB - 2);
      const minToX = (min) => plotL + clamp(min / DAY_MINUTES, 0, 1) * plotW;
      const yZero = priceToY(PREV_CLOSE);

      ctx.strokeStyle = 'rgba(226, 232, 240, 0.30)';
      ctx.lineWidth = 1.2;
      drawDashedLine(ctx, plotL, yZero, plotR, yZero, 5, 4);

      const isUp = curPrice >= PREV_CLOSE;
      const col = isUp ? UP_RED : DOWN_GREEN;
      const brightCol = isUp ? UP_RED_BRIGHT : DOWN_GREEN_BRIGHT;
      const liveX = minToX(dayMin);
      const liveY = priceToY(curPrice);

      if (points.length > 0) {
        ctx.save();
        ctx.fillStyle = col;
        ctx.globalAlpha = 0.12;
        ctx.beginPath();
        ctx.moveTo(minToX(points[0].min), yZero);
        for (let i = 0; i < points.length; i++) {
          ctx.lineTo(minToX(points[i].min), priceToY(points[i].price));
        }
        ctx.lineTo(liveX, liveY);
        ctx.lineTo(liveX, yZero);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        ctx.strokeStyle = GOLD;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let i = 0; i < points.length; i++) {
          const px = minToX(points[i].min);
          const py = priceToY(points[i].vwap);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.lineTo(liveX, priceToY(curVwap));
        ctx.stroke();

        ctx.strokeStyle = brightCol;
        ctx.lineWidth = 2.3;
        ctx.beginPath();
        for (let i = 0; i < points.length; i++) {
          const px = minToX(points[i].min);
          const py = priceToY(points[i].price);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.lineTo(liveX, liveY);
        ctx.stroke();

        const numBars = 26;
        const bStep = plotW / numBars;
        const activeBars = Math.floor((dayMin / DAY_MINUTES) * numBars);
        ctx.save();
        for (let b = 0; b <= activeBars; b++) {
          const bx = plotL + (b + 0.5) * bStep;
          const bh = Math.max(3, volH * (0.30 + 0.55 * Math.abs(Math.sin(b * 1.7 + 0.4))));
          ctx.fillStyle = b % 3 === 0 ? DOWN_GREEN : UP_RED;
          ctx.globalAlpha = 0.52;
          ctx.fillRect(bx - 2.2, volB - bh, 4.4, bh);
        }
        ctx.restore();

        for (let i = 0; i < pins.length; i++) {
          const px = minToX(pins[i].min);
          const py = priceToY(pins[i].price);
          ctx.fillStyle = UP_RED;
          ctx.beginPath();
          ctx.arc(px, py, 6.0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = GOLD_LIGHT;
          ctx.lineWidth = 1.4;
          ctx.stroke();
          fillFittedText(ctx, 'B', px, py + 0.5, 10, 8.2, { weight: 900, color: '#FFFFFF' });
        }

        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(liveX, liveY, 4.2, 0, Math.PI * 2);
        ctx.fill();

        const eggImg = taps > 0 ? assets.getEggy('red', 'cheer') : assets.getEggy('yellow', 'pose');
        const bob = Math.sin(t * 4.8) * 2.6 - Math.sin(eggyBounce * Math.PI) * 8;
        drawSprite(ctx, eggImg, clamp(liveX, plotL + 22, plotR - 22), liveY - 24 + bob, 40, 40, { shadow: true });

        fillFittedText(ctx, '09:30', plotL, m.chartBot, 40, 9.2, { align: 'left', color: '#64748B', weight: 700 });
        fillFittedText(ctx, '11:30/13:00', (plotL + plotR) * 0.5, m.chartBot, 72, 9.2, { color: '#64748B', weight: 700 });
        fillFittedText(ctx, '15:00', plotR, m.chartBot, 40, 9.2, { align: 'right', color: '#64748B', weight: 700 });

        if (taps === 0) {
          drawFeedFingerCue(ctx, clamp(liveX + 16, plotL + 70, plotR - 64), liveY + 16, t, '点一下试买易中天');
        }
      }

      drawPillButton(ctx, ctaRect, '进入易中天实盘', {
        icon: '📈',
        bg: UP_RED,
        bgBottom: '#BE123C',
        border: GOLD_LIGHT,
        text: '#FFFFFF',
        fontSize: 19.5,
        shimmer: t,
      });

      juice.draw(ctx);
      ctx.restore();
    },
    cancel() {},
  };
}
