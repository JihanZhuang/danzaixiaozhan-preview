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
  roundRectPath,
} from '../../../shared/canvas-ui.js';

const UP_RED = '#FF2E4D';
const UP_RED_BRIGHT = '#FF758F';
const DOWN_GREEN = '#00E676';
const DOWN_GREEN_BRIGHT = '#6EE7B7';
const GOLD = '#FACC15';
const GOLD_LIGHT = '#FEF08A';
const MA10_CYAN = '#38BDF8';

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
    ['eggies', 'yellow_look'],
    ['eggies', 'red_cheer'],
    ['eggies', 'red_run1'],
    ['eggies', 'red_run2'],
    ['eggies', 'green_happy'],
    ['eggies', 'pink_pose'],
  ]);

  let viewW = 390;
  let viewH = 844;
  let t = 0;
  let taps = 0;
  let entering = false;
  let ctaRect = { x: 65, y: 610, w: 260, h: 62 };

  // Historical Daily K-Line Series (displayed in lower pane, matching Detail!)
  const dailySeries = [
    { o: 20.6, h: 21.1, l: 20.3, c: 20.9, v: 0.45 },
    { o: 20.9, h: 21.5, l: 20.7, c: 21.4, v: 0.58 },
    { o: 21.4, h: 21.7, l: 20.9, c: 21.1, v: 0.40 },
    { o: 21.1, h: 21.8, l: 21.0, c: 21.6, v: 0.52 },
    { o: 21.6, h: 22.4, l: 21.5, c: 22.2, v: 0.72 },
    { o: 22.2, h: 22.6, l: 21.8, c: 21.9, v: 0.46 },
    { o: 21.9, h: 22.3, l: 21.5, c: 21.7, v: 0.38 },
    { o: 21.7, h: 22.6, l: 21.6, c: 22.5, v: 0.68 },
    { o: 22.5, h: 23.3, l: 22.4, c: 23.1, v: 0.82 },
    { o: 23.1, h: 23.6, l: 22.8, c: 23.4, v: 0.64 },
    { o: 23.4, h: 23.7, l: 22.9, c: 23.1, v: 0.44 },
    { o: 23.1, h: 24.0, l: 23.0, c: 23.8, v: 0.76 },
    { o: 23.8, h: 24.4, l: 23.6, c: 24.2, v: 0.84 },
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
  let vel = 0.0005;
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
      -0.0012, -0.0010, -0.0004, 0.0009, 0.0015, 0.0012, -0.0005, -0.0003,
      0.0012, 0.0016, 0.0009, -0.0004, 0.0011, 0.0013,
    ];
    for (let i = 1; i <= 88; i++) {
      dayMin = i;
      const wv = waveScript[Math.floor(i / 7) % waveScript.length];
      curPrice = clamp(curPrice * (1 + wv * 0.62), PREV_CLOSE * 0.93, PREV_CLOSE * 1.09);
      const vol = 1 + Math.abs(wv) * 420;
      cumV += vol;
      cumPV += curPrice * vol;
      curVwap = cumPV / cumV;
      points.push({ min: dayMin, price: curPrice, vwap: curVwap });
    }
    const dipPt = points[22];
    if (dipPt) pins.push({ min: dipPt.min, price: dipPt.price, type: 'B', tag: '' });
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

    const titleY = safe.top + 22;
    const assetY = safe.top + 56;
    const stockY = safe.top + 82;
    const chartTop = stockY + 18;
    const chartBot = ctaRect.y - 18;
    return { safe, cx, titleY, assetY, stockY, chartTop, chartBot };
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
      displayEquity += (targetEquity - displayEquity) * (1 - Math.exp(-9 * dt));
      if (eggyBounce > 0) eggyBounce = Math.max(0, eggyBounce - dt * 4);
      if (boostImpulse > 0) boostImpulse = Math.max(0, boostImpulse - dt * 2.2);

      // Lively ~9 min/sec intraday flow (~26.5s per full day, matching Detail!)
      const dMin = dt * 9.0;
      dayMin += dMin;
      if (dayMin >= DAY_MINUTES - 4) {
        seedIntraday();
      } else {
        const wave = Math.sin(t * 1.45) * 0.00075 + Math.cos(t * 0.8) * 0.0005 + boostImpulse * 0.0036;
        vel += (wave - vel) * (1 - Math.exp(-3.4 * dt));
        curPrice = clamp(curPrice * (1 + vel * dMin * 1.35), PREV_CLOSE * 0.92, PREV_CLOSE * 1.095);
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
        try { if (typeof dy !== 'undefined' && typeof dy.vibrateShort === 'function') dy.vibrateShort({}); } catch (_) {}
        audio.play('win', 0.72);
        bridge.enterDetail();
        setTimeout(() => { entering = false; }, 600);
        return;
      }

      taps++;
      progress.feedTaps = taps;
      const deltaGain = 188 + taps * 96;
      targetEquity += deltaGain;
      boostImpulse = 1.0;
      eggyBounce = 1.0;
      const isSellCash = taps % 2 === 0;
      pins.push({
        min: dayMin,
        price: curPrice,
        type: isSellCash ? 'S' : 'B',
        tag: isSellCash ? `+¥${deltaGain}` : '',
      });
      if (pins.length > 8) pins.shift();

      try { if (typeof dy !== 'undefined' && typeof dy.vibrateShort === 'function') dy.vibrateShort({}); } catch (_) {}
      audio.play(isSellCash ? 'win' : 'coin', 0.82, 1.08);
      juice.punch(6, 0, -1, 0.014);
      juice.ring(m.cx, (m.chartTop + m.chartBot) * 0.42, 72, isSellCash ? GOLD : UP_RED);
      juice.burst(m.cx, (m.chartTop + m.chartBot) * 0.42, 14, [UP_RED, GOLD, '#FFFFFF'], 220, 5.5);
      juice.floatText(
        m.cx,
        m.chartTop + 26,
        isSellCash ? `💰 卖出赚钱落袋 +¥${deltaGain}!` : `🚀 买入加仓易中天 · 正赚 +¥${Math.round(targetEquity - 1000)}!`,
        GOLD_LIGHT,
        17.5,
      );
    },
    draw(ctx, w, h) {
      viewW = w;
      viewH = h;
      const m = getLayout(w, h);
      drawCachedBg(ctx, w, h, '#060913', '#0B1122', '#080D1B');

      ctx.save();
      juice.applyShake(ctx, w, h);

      const headMaxW = bridge.getSymSafeWidth(m.titleY, 16);
      fillFittedText(ctx, '蛋仔炒股王：1000块闯大A', m.cx, m.titleY, headMaxW, 24, {
        weight: 900,
        color: '#F8FAFC',
        strokeColor: 'rgba(6, 9, 19, 0.92)',
        strokeWidth: 6,
        minSize: 17,
      });

      // Primary Hero Badge: Explicit 持仓 & 浮盈 (or 本金 ¥1,000 before first tap) — 1:1 with Detail!
      const profit = Math.round(targetEquity - 1000);
      const posVal = taps > 0 ? taps * 1000 + profit : 0;
      const assetStr = taps > 0
        ? `持仓 ¥${formatMoney(posVal)} · 浮盈 +¥${profit}`
        : '初始本金 ¥1,000 · 持仓 ¥0 (空仓)';
      drawBadge(ctx, m.cx, m.assetY, assetStr, {
        bg: 'rgba(15, 23, 42, 0.92)',
        color: taps > 0 ? GOLD_LIGHT : '#FFFFFF',
        border: taps > 0 ? UP_RED : GOLD,
        fontSize: 14.8,
        padX: 15,
        h: 31,
        maxWidth: bridge.getSymSafeWidth(m.assetY, 14),
      });

      // Secondary Line: Stock Name "易中天" + Price & Intraday %
      const dayPct = ((curPrice - PREV_CLOSE) / PREV_CLOSE) * 100;
      const isUp = curPrice >= PREV_CLOSE;
      const col = isUp ? UP_RED : DOWN_GREEN;
      const brightCol = isUp ? UP_RED_BRIGHT : DOWN_GREEN_BRIGHT;
      fillFittedText(
        ctx,
        `易中天  ${curPrice.toFixed(2)}  ${dayPct >= 0 ? '+' : ''}${dayPct.toFixed(2)}%`,
        m.cx,
        m.stockY,
        bridge.getSymSafeWidth(m.stockY, 16),
        12.8,
        { weight: 800, color: brightCol },
      );

      // Dual-Pane Preview: Upper = 今日分时图, Lower = 日K走势 (matches Detail tonal cards!)
      const plotSymW = bridge.getSymSafeWidth((m.chartTop + m.chartBot) * 0.5, 16);
      const plotL = Math.round(m.cx - plotSymW * 0.5) + 8;
      const plotR = Math.round(m.cx + plotSymW * 0.5) - 8;
      const plotW = Math.max(160, plotR - plotL);
      const totalH = Math.max(170, m.chartBot - m.chartTop);
      const splitY = m.chartTop + Math.round(totalH * 0.56);

      ctx.fillStyle = 'rgba(15, 23, 42, 0.40)';
      roundRectPath(ctx, plotL - 6, m.chartTop, plotW + 12, splitY - m.chartTop - 3, 10);
      ctx.fill();
      roundRectPath(ctx, plotL - 6, splitY + 3, plotW + 12, m.chartBot - splitY - 1, 10);
      ctx.fill();

      // === UPPER PANE: 今日分时图 ===
      const mainT = m.chartTop + 14;
      const mainB = splitY - 16;
      fillFittedText(ctx, '今日分时', plotL + 2, m.chartTop + 8, 52, 8.8, { align: 'left', color: '#94A3B8', weight: 800 });
      fillFittedText(ctx, `均价 ${curVwap.toFixed(2)}`, plotL + 48, m.chartTop + 8, 72, 8.5, { align: 'left', color: GOLD, weight: 700 });
      const spanPct = 0.085;
      const hiP = PREV_CLOSE * (1 + spanPct);
      const loP = PREV_CLOSE * (1 - spanPct);
      const priceToY = (p) => clamp(mainB - ((p - loP) / (hiP - loP)) * (mainB - mainT), mainT + 2, mainB - 2);
      const minToX = (min) => plotL + clamp(min / DAY_MINUTES, 0, 1) * plotW;
      const yZero = priceToY(PREV_CLOSE);

      ctx.strokeStyle = 'rgba(226, 232, 240, 0.28)';
      ctx.lineWidth = 1.1;
      drawDashedLine(ctx, plotL, yZero, plotR, yZero, 5, 4);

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
        ctx.lineWidth = 1.4;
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
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        for (let i = 0; i < points.length; i++) {
          const px = minToX(points[i].min);
          const py = priceToY(points[i].price);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.lineTo(liveX, liveY);
        ctx.stroke();

        for (let i = 0; i < pins.length; i++) {
          const px = minToX(pins[i].min);
          const py = priceToY(pins[i].price);
          const isSell = pins[i].type === 'S';
          ctx.fillStyle = isSell ? '#B45309' : UP_RED;
          ctx.beginPath();
          ctx.arc(px, py, 5.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = GOLD_LIGHT;
          ctx.lineWidth = 1.3;
          ctx.stroke();
          fillFittedText(ctx, isSell ? 'S' : 'B', px, py + 0.5, 9, 7.8, { weight: 900, color: '#FFFFFF' });
          if (pins[i].tag) {
            fillFittedText(ctx, pins[i].tag, px, py - 12, 48, 8.5, {
              weight: 900,
              color: GOLD_LIGHT,
              strokeColor: 'rgba(6, 9, 19, 0.94)',
              strokeWidth: 2.6,
            });
          }
        }

        // Compute trailing rider point 22px behind (liveX, liveY) right ON the curve!
        let riderX = liveX - 18;
        let riderY = liveY;
        if (points.length > 0) {
          let acc = 0;
          let px0 = liveX;
          let py0 = liveY;
          for (let i = points.length - 1; i >= 0; i--) {
            const vx = minToX(points[i].min);
            const vy = priceToY(points[i].price);
            const seg = Math.hypot(px0 - vx, py0 - vy);
            if (acc + seg >= 22 && seg > 0.001) {
              const f = (22 - acc) / seg;
              riderX = px0 + (vx - px0) * f;
              riderY = py0 + (vy - py0) * f;
              break;
            }
            acc += seg;
            px0 = vx;
            py0 = vy;
          }
        }
        if (riderX > liveX - 13) riderX = liveX - 13;
        const lineAng = Math.atan2(liveY - riderY, Math.max(5, liveX - riderX));

        const eggVariants = [
          assets.getEggy('red', Math.floor(t * 11) % 2 === 0 ? 'walk' : 'run2'),
          assets.getEggy('pink', 'pose'),
          assets.getEggy('green', 'happy'),
          assets.getEggy('red', 'cheer'),
        ];
        const eggImg = taps > 0 ? eggVariants[taps % eggVariants.length] : eggVariants[0];
        const normalOff = 6.5 + Math.sin(t * 5.6) * 1.5 + Math.sin(eggyBounce * Math.PI) * 8;
        const ex = clamp(riderX + Math.sin(lineAng) * normalOff, plotL + 16, plotR - 20);
        const ey = riderY - Math.cos(lineAng) * normalOff;

        // Speed streaks + Saddle gripping directly on the line!
        ctx.save();
        ctx.translate(riderX, riderY);
        ctx.rotate(lineAng);
        ctx.strokeStyle = GOLD_LIGHT;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-13, -3);
        ctx.lineTo(-23, -3);
        ctx.moveTo(-14, 2);
        ctx.lineTo(-25, 2);
        ctx.stroke();
        ctx.fillStyle = taps > 0 ? GOLD : col;
        roundRectPath(ctx, -10, -3, 20, 6, 3);
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = 'rgba(250, 204, 21, 0.28)';
        ctx.beginPath();
        ctx.arc(ex, ey + 1, 16, 0, Math.PI * 2);
        ctx.fill();

        drawSprite(ctx, eggImg, ex, ey, 35, 35, {
          shadow: true,
          rot: clamp(lineAng * 0.75, -0.45, 0.45),
        });

        // Leading Glowing Live Price Dot in front of Eggy!
        ctx.fillStyle = col;
        ctx.globalAlpha = 0.28;
        ctx.beginPath();
        ctx.arc(liveX, liveY, 7.5 + Math.sin(t * 7.5) * 1.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.arc(liveX, liveY, 4.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(liveX, liveY, 1.9, 0, Math.PI * 2);
        ctx.fill();

        drawBadge(ctx, clamp(ex - 4, plotL + 44, plotR - 44), Math.max(mainT + 14, ey - 22), taps > 0 ? `🔥追涨+${profit}!` : '🔥骑线追涨!', {
          bg: 'rgba(8, 13, 28, 0.90)',
          color: GOLD_LIGHT,
          border: GOLD,
          fontSize: 8.6,
          padX: 5.5,
          h: 15.5,
          maxWidth: 86,
          noClamp: true,
        });

        fillFittedText(ctx, '09:30', plotL, splitY - 4, 38, 8.8, { align: 'left', color: '#64748B', weight: 700 });
        fillFittedText(ctx, '11:30/13:00', (plotL + plotR) * 0.5, splitY - 4, 68, 8.8, { color: '#64748B', weight: 700 });
        fillFittedText(ctx, '15:00', plotR, splitY - 4, 38, 8.8, { align: 'right', color: '#64748B', weight: 700 });

        if (taps === 0) {
          drawFeedFingerCue(ctx, clamp(liveX + 18, plotL + 70, plotR - 64), liveY + 14, t, '点一下试买易中天');
        }
      }

      // === LOWER PANE: 过往+今日实时日K图 ===
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(plotL, splitY + 3);
      ctx.lineTo(plotR, splitY + 3);
      ctx.stroke();

      fillFittedText(ctx, '日K走势', plotL + 2, splitY + 12, 48, 8.8, { align: 'left', color: '#94A3B8', weight: 800 });
      fillFittedText(ctx, 'MA5', plotL + 48, splitY + 12, 30, 8.5, { align: 'left', color: GOLD, weight: 800 });
      fillFittedText(ctx, 'MA10', plotL + 76, splitY + 12, 34, 8.5, { align: 'left', color: MA10_CYAN, weight: 800 });

      const kTop = splitY + 20;
      const kBot = m.chartBot - 16;
      const vBot = m.chartBot - 2;
      const allDays = dailySeries.concat([{
        o: PREV_CLOSE * 0.992,
        h: Math.max(PREV_CLOSE * 1.01, curPrice),
        l: Math.min(PREV_CLOSE * 0.98, curPrice),
        c: curPrice,
        v: 0.78,
        live: true,
      }]);
      const stepK = plotW / allDays.length;
      const bodyW = clamp(stepK * 0.60, 4, 8.5);
      const mapKy = (p) => clamp(kBot - ((p - 20.1) / 5.4) * (kBot - kTop), kTop + 2, kBot - 2);

      for (let i = 0; i < allDays.length; i++) {
        const c = allDays[i];
        const kx = plotL + (i + 0.5) * stepK;
        const cCol = c.c >= c.o ? UP_RED : DOWN_GREEN;
        if (c.live) {
          ctx.save();
          ctx.fillStyle = cCol;
          ctx.globalAlpha = 0.15;
          ctx.fillRect(kx - bodyW, kTop, bodyW * 2, kBot - kTop);
          ctx.restore();
        }
        ctx.strokeStyle = cCol;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(kx, mapKy(c.h));
        ctx.lineTo(kx, mapKy(c.l));
        ctx.stroke();

        ctx.fillStyle = cCol;
        const topB = Math.min(mapKy(c.o), mapKy(c.c));
        ctx.fillRect(kx - bodyW * 0.5, topB, bodyW, Math.max(2, Math.abs(mapKy(c.c) - mapKy(c.o))));

        ctx.save();
        ctx.globalAlpha = c.live ? 0.80 : 0.45;
        const vh = Math.max(2, 11 * c.v);
        ctx.fillRect(kx - bodyW * 0.42, vBot - vh, bodyW * 0.84, vh);
        ctx.restore();
      }

      // MA5 on Lower Daily K
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      for (let i = 0; i < allDays.length; i++) {
        let s = 0;
        let cnt = 0;
        for (let k = Math.max(0, i - 4); k <= i; k++) { s += allDays[k].c; cnt++; }
        const kx = plotL + (i + 0.5) * stepK;
        const ky = mapKy(s / cnt);
        if (i === 0) ctx.moveTo(kx, ky);
        else ctx.lineTo(kx, ky);
      }
      ctx.stroke();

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
