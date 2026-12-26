import { createAudio } from '../../../shared/audio.js';
import { createAssetBank } from '../../../shared/assets.js';
import {
  createJuice,
  drawCachedBg,
  drawFeedFingerCue,
  drawPillButton,
  drawSprite,
  fillFittedText,
  hitRect,
  roundRectPath,
} from '../../../shared/canvas-ui.js';
import { ensureMarketAudio } from '../market-audio.js';

// High-Impact Daylight A-Share Palette (左红暴涨 · 右绿跳水 · 大字号一眼吸睛)
const UP_RED = '#E62E3D';
const UP_RED_DEEP = '#B91C1C';
const DOWN_GREEN = '#00A86B';
const DOWN_GREEN_DEEP = '#047857';
const GOLD = '#F59E0B';
const GOLD_DEEP = '#B45309';
const GOLD_LIGHT = '#FEF08A';
const INK_DARK = '#0F172A';
const SLATE_MUTED = '#475569';
const CARD_BORDER = '#CBD5E1';

const PREV_CLOSE = 24.20;
const DAY_MINUTES = 240; // 09:30 -> 15:00 single-day A-share session

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function formatMoney(val) {
  const fixed = Math.max(0, val).toFixed(0);
  return fixed.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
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

/**
 * Handcrafted dramatic 1-day intraday "A-Shape" (A字形):
 * - Left half (09:30 -> 11:30, 0..120m): Blazing RED surge from -0.8% straight up to +9.88% peak!
 * - Right half (13:00 -> 15:00, 120..240m): Dramatic GREEN waterfall plunge from +9.88% down to -7.65%!
 */
function buildSingleDayAShape() {
  // Keyframes: [minute, pctChange]
  const anchors = [
    [0, -0.80],
    [14, 0.45],
    [26, 2.35],
    [38, 1.55],
    [54, 4.60],
    [68, 3.85],
    [84, 7.15],
    [98, 6.40],
    [110, 8.95],
    [120, 9.88], // Iconic A-Shape Peak at 11:30!
    [130, 7.40],
    [142, 5.10],
    [152, 6.25], // Brief dead-cat bounce
    [168, 2.45],
    [182, -0.35],
    [194, 0.55],
    [210, -3.55],
    [224, -5.85],
    [232, -5.20],
    [240, -7.65], // Iconic Green Waterfall Close at 15:00!
  ];

  const samples = [];
  const stepMin = 2;
  let aIdx = 0;
  for (let m = 0; m <= DAY_MINUTES; m += stepMin) {
    while (aIdx < anchors.length - 2 && anchors[aIdx + 1][0] < m) aIdx++;
    const [m0, p0] = anchors[aIdx];
    const [m1, p1] = anchors[aIdx + 1];
    const f = m1 > m0 ? (m - m0) / (m1 - m0) : 0;
    const basePct = lerp(p0, p1, f);
    // Crisp realistic micro-tick jaggedness (zero on exact endpoints & apex)
    const micro = (m === 0 || m === 120 || m === 240)
      ? 0
      : Math.sin(m * 0.92) * 0.16 + Math.cos(m * 1.65) * 0.10;
    const pct = clamp(basePct + micro, -8.5, 9.95);
    const price = PREV_CLOSE * (1 + pct / 100);
    // Volume spikes strongly near breakout surge, apex top, and crash breakdown
    const apexBoost = Math.exp(-Math.pow((m - 120) / 26, 2)) * 0.52;
    const endBoost = m > 195 ? 0.32 : 0;
    const vol = clamp(0.24 + Math.abs(Math.sin(m * 0.27)) * 0.34 + apexBoost + endBoost, 0.18, 1.0);
    samples.push({
      min: m,
      pct,
      price,
      vol,
      side: m <= 120 ? 'red' : 'green',
    });
  }
  return samples;
}

export function createFeed(progress, bridge) {
  const audio = progress.audio || (progress.audio = createAudio('../../shared/sfx/', { feedSfx: [] }));
  const assets = progress.assets || (progress.assets = createAssetBank('../../shared/assets/'));
  const marketAudio = ensureMarketAudio(progress, audio);
  const juice = createJuice();

  const FEED_CRITICAL_SPRITES = [
    ['eggies', 'red_run1'],
    ['eggies', 'red_run2'],
  ];
  const FEED_EXTRA_SPRITES = [
    ['eggies', 'red_cheer'],
    ['eggies', 'green_happy'],
    ['eggies', 'pink_pose'],
  ];
  assets.preload(FEED_CRITICAL_SPRITES);
  if (typeof window !== 'undefined') {
    setTimeout(() => {
      assets.preload(FEED_EXTRA_SPRITES);
      marketAudio.ensureBgm(0.36);
    }, 260);
  }

  const curve = buildSingleDayAShape();
  const apexIdx = 60; // minute 120 (+9.88%)

  let viewW = 390;
  let viewH = 844;
  let t = 0;
  let taps = 0;
  let entering = false;
  let ctaRect = { x: 55, y: 610, w: 280, h: 64 };
  let cachedLayout = null;
  let cachedLayoutKey = '';

  // Start cursor right near the red surge top so first glance screams "冲板逃顶!"
  let cursorMin = 104;
  let eggyBounce = 0;
  let targetEquity = 1000;
  let displayEquity = 1000;
  const pins = [
    { min: 26, type: 'B', tag: '买点' },
    { min: 120, type: 'S', tag: '逃顶!' },
  ];

  function sampleAtMinute(m) {
    const clampedM = clamp(m, 0, DAY_MINUTES);
    const exact = clampedM / 2;
    const i0 = Math.floor(exact);
    const i1 = Math.min(curve.length - 1, i0 + 1);
    const f = exact - i0;
    const s0 = curve[i0];
    const s1 = curve[i1];
    return {
      min: clampedM,
      pct: lerp(s0.pct, s1.pct, f),
      price: lerp(s0.price, s1.price, f),
      side: clampedM <= 120 ? 'red' : 'green',
    };
  }

  function getLayout(w, h) {
    const safe = bridge.getSafeRect();
    const key = `${Math.round(w)}|${Math.round(h)}|${Math.round(safe.top)}|${Math.round(safe.bottom)}`;
    if (cachedLayout && cachedLayoutKey === key) return cachedLayout;
    const cx = w * 0.5;
    const ctaH = 64;
    const idealCtaY = Math.round(h * 0.80 - ctaH * 0.5);
    const ctaY = Math.round(Math.min(safe.bottom - ctaH - 8, idealCtaY));
    const safeCtaW = bridge.getSymSafeWidth(ctaY + ctaH * 0.5, 12);
    const bw = Math.min(286, Math.max(198, safeCtaW - 4));
    ctaRect = { x: Math.round(cx - bw * 0.5), y: ctaY, w: bw, h: ctaH };

    const titleY = safe.top + 26;
    const hookY = safe.top + 66;
    const cardTop = hookY + 24;
    const cardBot = ctaRect.y - 16;

    cachedLayoutKey = key;
    cachedLayout = { safe, cx, titleY, hookY, cardTop, cardBot };
    return cachedLayout;
  }

  return {
    playable() { return assets.allLoaded(FEED_CRITICAL_SPRITES); },
    layout(w, h) {
      viewW = w;
      viewH = h;
      cachedLayoutKey = '';
      getLayout(w, h);
    },
    update(dt) {
      t += dt;
      displayEquity += (targetEquity - displayEquity) * (1 - Math.exp(-9 * dt));
      if (eggyBounce > 0) eggyBounce = Math.max(0, eggyBounce - dt * 4.2);

      // Smoothly surf across the 1-day A-shape (slightly faster through slopes, dramatic pause near top)
      const nearApex = Math.abs(cursorMin - 120) < 14;
      const speed = nearApex ? 15.5 : 26.0;
      cursorMin += dt * speed;
      if (cursorMin > DAY_MINUTES) {
        cursorMin -= DAY_MINUTES;
      }

      juice.update(dt);
    },
    pointer(type, pt) {
      if (type !== 'pointerdown') return;
      audio.unlock();
      marketAudio.preloadFeed();
      const m = getLayout(viewW, viewH);

      if (hitRect(pt, ctaRect)) {
        if (entering) return;
        entering = true;
        try { if (typeof dy !== 'undefined' && typeof dy.vibrateShort === 'function') dy.vibrateShort({}); } catch (_) {}
        marketAudio.playSfx('win', 0.85, 1.06);
        bridge.enterDetail();
        setTimeout(() => { entering = false; }, 600);
        return;
      }

      marketAudio.ensureBgm(0.42);
      taps++;
      progress.feedTaps = taps;
      eggyBounce = 1.0;

      const live = sampleAtMinute(cursorMin);
      const isLeftRed = live.min <= 125;
      const deltaGain = isLeftRed ? (260 + taps * 95) : (180 + taps * 70);
      targetEquity += deltaGain;

      pins.push({
        min: live.min,
        type: isLeftRed ? 'S' : 'B',
        tag: isLeftRed ? `+¥${deltaGain}` : '抄底!',
      });
      if (pins.length > 5) pins.shift();

      try { if (typeof dy !== 'undefined' && typeof dy.vibrateShort === 'function') dy.vibrateShort({}); } catch (_) {}
      if (isLeftRed) {
        marketAudio.playSfx('win', 0.90, 1.06 + Math.min(0.22, taps * 0.04));
      } else {
        marketAudio.playSfx('buy', 0.88, 1.03 + Math.min(0.16, taps * 0.03));
      }

      const burstY = (m.cardTop + m.cardBot) * 0.45;
      juice.punch(6, 0, -1, 0.015);
      juice.ring(m.cx, burstY, 78, isLeftRed ? UP_RED : DOWN_GREEN);
      juice.burst(
        m.cx,
        burstY,
        16,
        isLeftRed ? [UP_RED, GOLD, '#FDE047', '#FFFFFF'] : [DOWN_GREEN, '#34D399', GOLD_LIGHT, '#FFFFFF'],
        235,
        6.0,
      );
      juice.floatText(
        m.cx,
        m.cardTop + (m.cardBot - m.cardTop) * 0.62,
        isLeftRed ? `💰 精准逃顶 +¥${deltaGain}!` : `🚀 低位抄底! 资产 ¥${formatMoney(targetEquity)}`,
        GOLD_LIGHT,
        19.5,
      );
    },
    draw(ctx, w, h) {
      viewW = w;
      viewH = h;
      const m = getLayout(w, h);
      // Clean Daylight Porcelain White Trading Stage
      drawCachedBg(ctx, w, h, '#F8FAFC', '#EDF2F7', '#E2E8F0');

      ctx.save();
      juice.applyShake(ctx, w, h);

      // 1) GIANT HIGH-IMPACT TITLE
      const headMaxW = bridge.getSymSafeWidth(m.titleY, 10);
      fillFittedText(ctx, '蛋仔炒股王', m.cx, m.titleY, headMaxW, 33, {
        weight: 900,
        color: INK_DARK,
        strokeColor: '#FFFFFF',
        strokeWidth: 7.5,
        minSize: 24,
      });

      // 2) GIANT EYE-CATCHING HOOK BANNER
      const profit = Math.round(targetEquity - 1000);
      const hookW = Math.min(286, bridge.getSymSafeWidth(m.hookY, 10));
      const hookH = 36;
      const hookX = Math.round(m.cx - hookW * 0.5);
      const hookY = Math.round(m.hookY - hookH * 0.5);

      ctx.fillStyle = taps > 0 ? '#FEF2F2' : '#FFF7ED';
      roundRectPath(ctx, hookX, hookY, hookW, hookH, 18);
      ctx.fill();
      ctx.strokeStyle = UP_RED;
      ctx.lineWidth = 2.2;
      ctx.stroke();

      fillFittedText(
        ctx,
        taps > 0
          ? `🔥 已落袋 +¥${formatMoney(profit)} · 总资产 ¥${formatMoney(displayEquity)}`
          : '1000元闯大A · 你能逃顶吗?',
        m.cx,
        m.hookY + 1,
        hookW - 18,
        18.5,
        {
          weight: 900,
          color: UP_RED_DEEP,
          minSize: 13.5,
        },
      );

      // 3) ONE SINGLE GIANT 1-DAY A-SHAPE K-LINE CARD (ZERO MULTI-DAY PANE!)
      const cardSymW = bridge.getSymSafeWidth((m.cardTop + m.cardBot) * 0.5, 10);
      const cardW = Math.max(210, cardSymW);
      const cardL = Math.round(m.cx - cardW * 0.5);
      const cardR = cardL + cardW;
      const cardH = Math.max(240, m.cardBot - m.cardTop);

      // Soft elevated card shadow
      ctx.fillStyle = 'rgba(15, 23, 42, 0.08)';
      roundRectPath(ctx, cardL + 2, m.cardTop + 5, cardW, cardH, 16);
      ctx.fill();

      // Pure crisp white brokerage card
      ctx.fillStyle = '#FFFFFF';
      roundRectPath(ctx, cardL, m.cardTop, cardW, cardH, 16);
      ctx.fill();
      ctx.strokeStyle = CARD_BORDER;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Card Top Ticker Row: Giant Stock Name "易中天" + Giant Live % Change
      const live = sampleAtMinute(cursorMin);
      const isUp = live.pct >= 0;
      const liveCol = isUp ? UP_RED : DOWN_GREEN;
      const liveDeep = isUp ? UP_RED_DEEP : DOWN_GREEN_DEEP;
      const hdrY = m.cardTop + 26;

      // Left: Stock Name + "今日分时" pill
      fillFittedText(ctx, '易中天', cardL + 14, hdrY, 84, 23, {
        align: 'left',
        weight: 900,
        color: INK_DARK,
        minSize: 17,
      });
      const tagX = cardL + 84;
      ctx.fillStyle = '#F1F5F9';
      roundRectPath(ctx, tagX, hdrY - 10.5, 58, 21, 6);
      ctx.fill();
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1;
      ctx.stroke();
      fillFittedText(ctx, '今日分时', tagX + 29, hdrY + 0.5, 52, 11.5, {
        weight: 800,
        color: SLATE_MUTED,
      });

      // Right: Giant Live Percentage (blazing RED or vivid GREEN!)
      const pctStr = `${live.pct >= 0 ? '+' : ''}${live.pct.toFixed(2)}%`;
      fillFittedText(ctx, pctStr, cardR - 12, hdrY, cardW - 156, 24, {
        align: 'right',
        weight: 900,
        color: liveCol,
        minSize: 16,
      });

      // Subtle divider beneath header
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(cardL + 10, m.cardTop + 47);
      ctx.lineTo(cardR - 10, m.cardTop + 47);
      ctx.stroke();

      // Plot Coordinate System (generous full-card height!)
      const plotL = cardL + 12;
      const plotR = cardR - 12;
      const plotW = plotR - plotL;
      const plotT = m.cardTop + 82; // room for giant Apex badge above the peak!
      const volH = 26;
      const plotB = m.cardBot - 24 - volH;
      const plotH = Math.max(120, plotB - plotT);
      const midX = plotL + plotW * 0.5;

      const minPct = -8.6;
      const maxPct = 10.6;
      const minToX = (minVal) => plotL + clamp(minVal / DAY_MINUTES, 0, 1) * plotW;
      const pctToY = (pctVal) => clamp(
        plotB - ((pctVal - minPct) / (maxPct - minPct)) * plotH,
        plotT,
        plotB,
      );
      const yZero = pctToY(0);

      // Left RED / Right GREEN Split Background Tints (instant visual A-shape duality!)
      ctx.fillStyle = 'rgba(230, 46, 61, 0.055)';
      ctx.fillRect(plotL, m.cardTop + 48, midX - plotL, plotB + volH - (m.cardTop + 48));
      ctx.fillStyle = 'rgba(0, 168, 107, 0.055)';
      ctx.fillRect(midX, m.cardTop + 48, plotR - midX, plotB + volH - (m.cardTop + 48));

      // Subtle horizontal grid + bold 0.00% prev-close reference line
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
      ctx.lineWidth = 1;
      for (const gPct of [5, -5]) {
        const gy = pctToY(gPct);
        ctx.beginPath();
        ctx.moveTo(plotL, gy);
        ctx.lineTo(plotR, gy);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(71, 85, 105, 0.45)';
      ctx.lineWidth = 1.3;
      drawDashedLine(ctx, plotL, yZero, plotR, yZero, 5, 4);

      // Vertical 11:30 Apex Meridian Line
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.42)';
      ctx.lineWidth = 1.3;
      drawDashedLine(ctx, midX, plotT - 6, midX, plotB + volH, 4, 4);

      // Intraday Volume Bars (Left RED bars, Right GREEN bars!)
      const volBaseY = plotB + volH;
      const barStep = plotW / curve.length;
      const barW = Math.max(1.5, barStep * 0.72);
      for (let i = 0; i < curve.length; i += 2) {
        const ptC = curve[i];
        const bx = minToX(ptC.min);
        const bh = Math.max(3, ptC.vol * (volH - 3));
        ctx.fillStyle = ptC.side === 'red' ? 'rgba(230, 46, 61, 0.34)' : 'rgba(0, 168, 107, 0.34)';
        ctx.fillRect(bx - barW * 0.5, volBaseY - bh, barW, bh);
      }

      // === LEFT HALF OF A-SHAPE: BLAZING RED SURGE (09:30 -> 11:30) ===
      ctx.save();
      ctx.fillStyle = 'rgba(230, 46, 61, 0.19)';
      ctx.beginPath();
      ctx.moveTo(minToX(curve[0].min), plotB);
      for (let i = 0; i <= apexIdx; i++) {
        ctx.lineTo(minToX(curve[i].min), pctToY(curve[i].pct));
      }
      ctx.lineTo(midX, plotB);
      ctx.closePath();
      ctx.fill();

      // Red Glow Under-Stroke
      ctx.strokeStyle = 'rgba(230, 46, 61, 0.28)';
      ctx.lineWidth = 9.5;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i <= apexIdx; i++) {
        const px = minToX(curve[i].min);
        const py = pctToY(curve[i].pct);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Crisp Bold Red A-Left Leg
      ctx.strokeStyle = UP_RED;
      ctx.lineWidth = 4.2;
      ctx.stroke();
      ctx.restore();

      // === RIGHT HALF OF A-SHAPE: VIVID GREEN WATERFALL PLUNGE (11:30 -> 15:00) ===
      ctx.save();
      ctx.fillStyle = 'rgba(0, 168, 107, 0.19)';
      ctx.beginPath();
      ctx.moveTo(midX, plotB);
      for (let i = apexIdx; i < curve.length; i++) {
        ctx.lineTo(minToX(curve[i].min), pctToY(curve[i].pct));
      }
      ctx.lineTo(plotR, plotB);
      ctx.closePath();
      ctx.fill();

      // Green Glow Under-Stroke
      ctx.strokeStyle = 'rgba(0, 168, 107, 0.26)';
      ctx.lineWidth = 9.5;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = apexIdx; i < curve.length; i++) {
        const px = minToX(curve[i].min);
        const py = pctToY(curve[i].pct);
        if (i === apexIdx) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Crisp Bold Green A-Right Leg
      ctx.strokeStyle = DOWN_GREEN;
      ctx.lineWidth = 4.2;
      ctx.stroke();
      ctx.restore();

      // === GIANT CALLOUT LABELS ON THE A-SHAPE ===
      const apexPt = curve[apexIdx];
      const apexX = minToX(apexPt.min);
      const apexY = pctToY(apexPt.pct);

      // Pulsing Apex Gold Ring + Giant "最高 +9.88% · 卖不卖?!" Pill
      const apexPulse = 1 + Math.sin(t * 6.2) * 0.16;
      ctx.fillStyle = 'rgba(245, 158, 11, 0.28)';
      ctx.beginPath();
      ctx.arc(apexX, apexY, 11 * apexPulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = GOLD;
      ctx.beginPath();
      ctx.arc(apexX, apexY, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.stroke();

      const apexBadgeW = Math.min(plotW - 8, 184);
      const apexBadgeY = m.cardTop + 63;
      ctx.fillStyle = '#FEF3C7';
      roundRectPath(ctx, apexX - apexBadgeW * 0.5, apexBadgeY - 12.5, apexBadgeW, 25, 12.5);
      ctx.fill();
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 1.8;
      ctx.stroke();
      fillFittedText(ctx, '⚡山顶 +9.88% · 卖不卖?!', apexX, apexBadgeY + 0.5, apexBadgeW - 14, 13.5, {
        weight: 900,
        color: GOLD_DEEP,
        minSize: 11,
      });

      // GIANT LEFT (RED) CALLOUT inside left quadrant
      const leftLabelX = plotL + plotW * 0.24;
      const leftLabelY = plotT + plotH * 0.24;
      fillFittedText(ctx, '暴涨', leftLabelX, leftLabelY, plotW * 0.42, 26, {
        weight: 900,
        color: UP_RED,
        strokeColor: '#FFFFFF',
        strokeWidth: 6.5,
        minSize: 19,
      });
      fillFittedText(ctx, '+9.88%', leftLabelX, leftLabelY + 24, plotW * 0.42, 18.5, {
        weight: 900,
        color: UP_RED_DEEP,
        strokeColor: '#FFFFFF',
        strokeWidth: 5.0,
        minSize: 14,
      });

      // GIANT RIGHT (GREEN) CALLOUT inside right quadrant
      const rightLabelX = plotL + plotW * 0.76;
      const rightLabelY = plotT + plotH * 0.24;
      fillFittedText(ctx, '跳水', rightLabelX, rightLabelY, plotW * 0.42, 26, {
        weight: 900,
        color: DOWN_GREEN,
        strokeColor: '#FFFFFF',
        strokeWidth: 6.5,
        minSize: 19,
      });
      fillFittedText(ctx, '-7.65%', rightLabelX, rightLabelY + 24, plotW * 0.42, 18.5, {
        weight: 900,
        color: DOWN_GREEN_DEEP,
        strokeColor: '#FFFFFF',
        strokeWidth: 5.0,
        minSize: 14,
      });

      // Trade Pins (B / S markers)
      for (let i = 0; i < pins.length; i++) {
        const pInfo = pins[i];
        const sPt = sampleAtMinute(pInfo.min);
        const px = minToX(sPt.min);
        const py = pctToY(sPt.pct);
        const isSell = pInfo.type === 'S';
        ctx.fillStyle = isSell ? '#D97706' : UP_RED;
        ctx.beginPath();
        ctx.arc(px, py, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.stroke();
        fillFittedText(ctx, isSell ? '卖' : '买', px, py + 0.5, 12, 9.5, { weight: 900, color: '#FFFFFF' });
      }

      // === LIVE CURVE-RIDING EGGY SURFING THE A-SHAPE ===
      const liveX = minToX(live.min);
      const liveY = pctToY(live.pct);
      const prevSample = sampleAtMinute(Math.max(0, live.min - 8));
      const prevX = minToX(prevSample.min);
      const prevY = pctToY(prevSample.pct);
      const slopeAng = Math.atan2(liveY - prevY, Math.max(4, liveX - prevX));

      // Verified facing so Eggy ALWAYS faces RIGHT while riding the stock curve (red_run1/2 & green_happy naturally face left)
      const eggVariants = [
        { img: assets.getEggy('red', Math.floor(t * 11) % 2 === 0 ? 'run1' : 'run2'), flipX: true },
        { img: assets.getEggy('red', 'cheer'), flipX: false },
        { img: assets.getEggy('green', 'happy'), flipX: true },
        { img: assets.getEggy('pink', 'pose'), flipX: false },
      ];
      const eggSpec = taps > 0 ? eggVariants[taps % eggVariants.length] : eggVariants[0];
      const bounceOff = 14 + Math.sin(t * 6.5) * 2.5 + Math.sin(eggyBounce * Math.PI) * 10;
      const ex = clamp(liveX, plotL + 22, plotR - 22);
      const ey = clamp(liveY - bounceOff, plotT + 8, plotB - 14);

      // Surfboard right on the K-line
      ctx.save();
      ctx.translate(liveX, liveY);
      ctx.rotate(clamp(slopeAng, -0.65, 0.65));
      ctx.fillStyle = live.side === 'red' ? GOLD : DOWN_GREEN;
      roundRectPath(ctx, -13, -3.5, 26, 7, 3.5);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();

      // Eggy glow & sprite (always facing RIGHT!)
      ctx.fillStyle = live.side === 'red' ? 'rgba(230, 46, 61, 0.22)' : 'rgba(0, 168, 107, 0.22)';
      ctx.beginPath();
      ctx.arc(ex, ey + 2, 20, 0, Math.PI * 2);
      ctx.fill();
      drawSprite(ctx, eggSpec.img, ex, ey, 42, 42, {
        shadow: true,
        flipX: eggSpec.flipX,
        rot: clamp(slopeAng * 0.55, -0.35, 0.35),
      });

      // Live Price Dot
      ctx.fillStyle = liveCol;
      ctx.globalAlpha = 0.28;
      ctx.beginPath();
      ctx.arc(liveX, liveY, 10 + Math.sin(t * 8) * 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(liveX, liveY, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(liveX, liveY, 2.2, 0, Math.PI * 2);
      ctx.fill();

      // Clear Bold Single-Day Time Axis at Bottom of Card
      const axisY = m.cardBot - 11;
      fillFittedText(ctx, '09:30 开盘', plotL, axisY, 68, 11.5, { align: 'left', color: UP_RED_DEEP, weight: 800 });
      fillFittedText(ctx, '11:30 逃顶', midX, axisY, 72, 11.5, { color: GOLD_DEEP, weight: 900 });
      fillFittedText(ctx, '15:00 收盘', plotR, axisY, 68, 11.5, { align: 'right', color: DOWN_GREEN_DEEP, weight: 800 });

      // Crisp Non-Blocking Tap Cue on Lower-Center of Plot before first tap
      if (taps === 0) {
        drawFeedFingerCue(ctx, m.cx, plotB - 66, t, '点一下试盘：高抛低吸!', {
          light: true,
          ringColor: '230, 46, 61',
          badgeBg: 'rgba(255, 255, 255, 0.96)',
          badgeColor: liveDeep,
          badgeBorder: liveCol,
        });
      }

      // 4) GIANT HIGH-CONVERSION CTA BUTTON WITH HEARTBEAT PULSE
      ctx.save();
      const ctaPulse = 1 + Math.sin(t * 5.2) * 0.025;
      ctx.translate(m.cx, ctaRect.y + ctaRect.h * 0.5);
      ctx.scale(ctaPulse, ctaPulse);
      ctx.translate(-m.cx, -(ctaRect.y + ctaRect.h * 0.5));
      drawPillButton(ctx, ctaRect, '立即买卖 · 1000元入场', {
        icon: '📈',
        bg: '#EF4444',
        bgBottom: UP_RED_DEEP,
        border: '#FDE68A',
        text: '#FFFFFF',
        fontSize: 21,
        shimmer: t,
      });
      ctx.restore();

      juice.draw(ctx);
      ctx.restore();
    },
    cancel() {
      marketAudio.stopBgm();
    },
  };
}
