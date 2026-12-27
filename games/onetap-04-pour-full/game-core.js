/**
 * Shared fluid-inertia & surface-tension engine for 《一滴别撒：99.9% 冰可乐满杯》.
 * 100% Ice Cola ONLY: crystal ice cubes, condensation droplets, ruby-caramel cola & fizzy delayed foam!
 */
import {
  drawCachedBg, roundRectPath, fillFittedText, drawBadge, createJuice,
} from '../../shared/canvas-ui.js';
import { createOneTapAudio } from '../../shared/onetap-audio.js';

const COLA_MODES = [
  {
    name: '🥤 经典冰爽可乐',
    pourRate: 0.37,
    foamLag: 0.145,
    tip: '关阀后可乐气泡还会猛涨一截，提前预判！',
  },
  {
    name: '🧊 加冰双倍气可乐',
    pourRate: 0.43,
    foamLag: 0.175,
    tip: '刚摇过的高气可乐！滞后泡沫冲顶超猛！',
  },
  {
    name: '⚡ 极速喷射冰可乐',
    pourRate: 0.49,
    foamLag: 0.165,
    tip: '龙头开最大！看准时机一指刹停冲 99.9%！',
  },
];

export function createPourFullCore({ isFeed = false } = {}) {
  const audio = createOneTapAudio([
    'pour_fizz', 'splash_spill', 'jade_jackpot', 'slowmo_whoosh', 'ouch_bonk', 'base:click',
  ]);
  const juice = createJuice();

  let t = 0;
  let roundNum = 0;
  let mode = COLA_MODES[0];
  let phase = 'pouring'; // 'pouring' | 'settling' | 'result'
  let phaseT = 0;

  let liquidLevel = 0.08;
  let foamThickness = 0.04;
  let residualSurge = 0;
  let streamTop = 0.0;
  let fizzTimer = 0;

  let bestPct = 0;
  let perfectStreak = 0;
  let outcome = null;

  const bubbles = [];
  const spills = [];
  const iceCubes = [
    { u: -0.34, rot: -0.25, sz: 22 },
    { u: 0.06, rot: 0.18, sz: 24 },
    { u: 0.36, rot: -0.14, sz: 20 },
  ];

  function startRound() {
    roundNum++;
    mode = COLA_MODES[(roundNum - 1) % COLA_MODES.length];
    phase = 'pouring';
    phaseT = 0;
    liquidLevel = 0.06;
    foamThickness = 0.035;
    residualSurge = 0;
    streamTop = 0;
    fizzTimer = 0;
    outcome = null;
    bubbles.length = 0;
    spills.length = 0;
  }

  function emitSpillDrops(cx, rimY, rimHalfW, count = 6) {
    for (let i = 0; i < count; i++) {
      if (spills.length >= 42) break;
      const side = i % 2 === 0 ? -1 : 1;
      spills.push({
        x: cx + side * (rimHalfW + 1 + Math.random() * 6),
        y: rimY + Math.random() * 6,
        vx: side * (16 + Math.random() * 48),
        vy: -12 + Math.random() * 35,
        r: 3.5 + Math.random() * 4.5,
        col: Math.random() < 0.55 ? '#FDE68A' : '#7C2D12',
        life: 0.95 + Math.random() * 0.45,
      });
    }
  }

  function finalizeResult(spilled) {
    phase = 'result';
    phaseT = 0;
    const totalPct = Number(((liquidLevel + foamThickness) * 100).toFixed(1));

    if (spilled) {
      perfectStreak = 0;
      audio.play('splash_spill', 0.88, 1.0);
      juice.punch(7.5, 1, 0, 0);
      outcome = {
        kind: 'spill',
        pct: totalPct,
        headline: '💦 哗啦！可乐泡沫溢满桌子！',
        bigValue: `溢出 +${Math.max(0.2, (totalPct - 100)).toFixed(1)}%`,
        sub: '关阀太晚啦！可乐气太足顶爆了表面张力！',
        bg: 'rgba(153, 27, 27, 0.95)',
        border: '#F87171',
        valCol: '#FEF08A',
      };
      return;
    }

    if (!isFeed && totalPct > bestPct) bestPct = totalPct;

    if (totalPct >= 97.5) {
      perfectStreak++;
      audio.play('jade_jackpot', 0.90, 1.08);
      outcome = {
        kind: 'god',
        pct: totalPct,
        headline: '👑 可乐张力之神 · 滴水未洒！',
        bigValue: `${totalPct.toFixed(1)}% 满杯`,
        sub: '冰可乐泡沫鼓出杯口却一滴不漏！极度舒适！',
        bg: 'rgba(6, 78, 59, 0.95)',
        border: '#34D399',
        valCol: '#FEF08A',
      };
    } else if (totalPct >= 90.0) {
      perfectStreak++;
      audio.play('jade_jackpot', 0.72, 0.96);
      outcome = {
        kind: 'great',
        pct: totalPct,
        headline: '✨ 完美九分满冰可乐！',
        bigValue: `${totalPct.toFixed(1)}%`,
        sub: `离 100% 满杯只差 ${(100 - totalPct).toFixed(1)}%，再来冲 99.9%！`,
        bg: 'rgba(12, 74, 110, 0.95)',
        border: '#38BDF8',
        valCol: '#BAE6FD',
      };
    } else {
      perfectStreak = 0;
      audio.play('ouch_bonk', 0.76, 1.0);
      outcome = {
        kind: 'short',
        pct: totalPct,
        headline: '😅 倒太少啦！冰块都没泡透',
        bigValue: `${totalPct.toFixed(1)}%`,
        sub: '胆子再大一点，冲着 99.9% 满杯红线去！',
        bg: 'rgba(120, 53, 15, 0.94)',
        border: '#F59E0B',
        valCol: '#FDE68A',
      };
    }
  }

  function triggerTap() {
    audio.unlock();
    if (phase === 'pouring') {
      phase = 'settling';
      phaseT = 0;
      streamTop = 0;
      residualSurge = mode.foamLag * (0.88 + Math.random() * 0.24);
      audio.play('base:click', 0.72, 0.92);
      if (liquidLevel + foamThickness > 0.72) {
        audio.play('slowmo_whoosh', 0.65, 1.05);
      }
      return true;
    }
    if (phase === 'result' && phaseT >= 0.42) {
      audio.play('base:click', 0.55, 1.12);
      startRound();
      return true;
    }
    return false;
  }

  function update(dt, layout) {
    t += dt;
    juice.update(dt);

    if (Math.random() < (phase === 'pouring' ? 0.92 : 0.52) && bubbles.length < 36) {
      bubbles.push({
        u: (Math.random() - 0.5) * 0.78,
        v: 0.02 + Math.random() * Math.max(0.05, liquidLevel - 0.04),
        spd: 0.26 + Math.random() * 0.40,
        r: 1.8 + Math.random() * 3.0,
      });
    }
    for (let i = bubbles.length - 1; i >= 0; i--) {
      const b = bubbles[i];
      b.v += b.spd * dt;
      if (b.v >= liquidLevel) bubbles.splice(i, 1);
    }

    for (let i = spills.length - 1; i >= 0; i--) {
      const s = spills[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 420 * dt;
      s.life -= dt;
      if (s.life <= 0) spills.splice(i, 1);
    }

    if (phase === 'pouring') {
      const speedMul = isFeed ? 0.85 : Math.min(1.36, 1.0 + (roundNum - 1) * 0.05);
      liquidLevel += mode.pourRate * speedMul * dt;
      foamThickness = Math.min(0.18, foamThickness + mode.pourRate * 0.25 * dt);
      fizzTimer -= dt;
      if (fizzTimer <= 0) {
        fizzTimer = 0.54;
        audio.play('pour_fizz', 0.46, 0.98 + Math.random() * 0.10);
      }
      if (isFeed && liquidLevel + foamThickness >= 0.90) {
        liquidLevel = 0.08;
        foamThickness = 0.035;
      } else if (!isFeed && liquidLevel + foamThickness > 1.005) {
        if (layout) emitSpillDrops(layout.cx, layout.rimY, layout.topHalfW, 18);
        finalizeResult(true);
      }
    } else if (phase === 'settling') {
      phaseT += dt;
      streamTop = Math.min(1, phaseT / 0.26);
      const chunk = residualSurge * Math.min(1, dt * 3.1);
      residualSurge -= chunk;
      liquidLevel += chunk * 0.32;
      foamThickness += chunk * 0.68;

      const total = liquidLevel + foamThickness;
      if (total > 1.002) {
        if (layout) emitSpillDrops(layout.cx, layout.rimY, layout.topHalfW, 16);
        finalizeResult(true);
      } else if (phaseT >= 1.22 || residualSurge < 0.0015) {
        if (layout && total >= 0.96) {
          juice.burst(layout.cx, layout.rimY, 26, ['#FACC15', '#34D399', '#FFFFFF', '#DC2626'], 210, 4.8);
        }
        finalizeResult(false);
      }
    } else if (phase === 'result') {
      phaseT += dt;
      if (outcome && outcome.kind === 'spill' && phaseT < 0.65 && layout && Math.random() < 0.55) {
        emitSpillDrops(layout.cx, layout.rimY, layout.topHalfW, 2);
      }
    }
  }

  function draw(ctx, w, h, safe, opts = {}) {
    const cx = w * 0.5;
    const glassBotY = opts.glassBotY ?? (safe.bottom - 148);
    const glassH = 266;
    const rimY = glassBotY - glassH;
    const topHalfW = 78;
    const botHalfW = 54;
    const spoutY = rimY - 76;
    const layout = { cx, rimY, glassBotY, topHalfW };

    // Crisp bright diner cream-rose backdrop matching iconic red-cola vibe!
    drawCachedBg(ctx, w, h, '#FFF1F2', '#FFE4E6', '#FFF7ED');

    // Warm diner counter & red cola coaster
    ctx.fillStyle = '#7F1D1D';
    ctx.fillRect(0, glassBotY + 8, w, h - (glassBotY + 8));
    ctx.fillStyle = '#DC2626';
    ctx.fillRect(0, glassBotY + 8, w, 7);
    ctx.fillStyle = '#991B1B';
    ctx.beginPath();
    ctx.ellipse(cx, glassBotY + 12, botHalfW + 18, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    juice.applyShake(ctx, w, h);

    // 1. Iconic Red Cola Fountain Dispenser Nozzle!
    ctx.fillStyle = '#DC2626';
    roundRectPath(ctx, cx - 26, spoutY - 48, 52, 34, 8);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(cx - 22, spoutY - 34, 44, 4);
    ctx.fillStyle = '#CBD5E1';
    roundRectPath(ctx, cx - 12, spoutY - 16, 24, 20, 4);
    ctx.fill();
    // Shutoff handle
    ctx.save();
    ctx.translate(cx + 24, spoutY - 30);
    ctx.rotate(phase === 'pouring' ? -0.55 : 0.45);
    ctx.fillStyle = phase === 'pouring' ? '#EF4444' : '#10B981';
    roundRectPath(ctx, 0, -5, 34, 10, 5);
    ctx.fill();
    ctx.restore();

    // 2. Dark Caramel Cola Stream
    const totalFill = Math.min(1.03, liquidLevel + foamThickness);
    const surfaceY = glassBotY - totalFill * glassH;
    if (phase === 'pouring' || (phase === 'settling' && streamTop < 0.99)) {
      const sy0 = spoutY + 4 + streamTop * Math.max(10, surfaceY - (spoutY + 4));
      const sy1 = Math.max(sy0, surfaceY + 6);
      const sw = 10 + Math.sin(t * 28) * 1.4;
      ctx.fillStyle = '#7C2D12';
      ctx.fillRect(cx - sw * 0.5, sy0, sw, sy1 - sy0);
      ctx.fillStyle = '#D97706';
      ctx.fillRect(cx - sw * 0.25, sy0, sw * 0.35, sy1 - sy0);
    }

    // 3. Crystal Glass with Rich Caramel-Ruby Cola + Floating Ice Cubes + Fizzy Foam!
    const traceGlass = () => {
      ctx.beginPath();
      ctx.moveTo(cx - topHalfW, rimY);
      ctx.lineTo(cx + topHalfW, rimY);
      ctx.lineTo(cx + botHalfW, glassBotY);
      ctx.lineTo(cx - botHalfW, glassBotY);
      ctx.closePath();
    };

    traceGlass();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.52)';
    ctx.fill();

    ctx.save();
    traceGlass();
    ctx.clip();

    // Rich caramel-ruby translucent cola gradient
    const liqTopY = glassBotY - Math.min(1.0, liquidLevel) * glassH;
    const lg = ctx.createLinearGradient(cx - topHalfW, liqTopY, cx + topHalfW, glassBotY);
    lg.addColorStop(0, '#9A3412');
    lg.addColorStop(0.45, '#451A03');
    lg.addColorStop(1, '#1C0A00');
    ctx.fillStyle = lg;
    ctx.fillRect(cx - topHalfW - 4, liqTopY, topHalfW * 2 + 8, glassBotY - liqTopY + 4);

    // Floating Translucent Ice Cubes bobbing right beneath the cola surface!
    const iceBaseY = Math.min(glassBotY - 22, liqTopY + 18);
    for (let i = 0; i < iceCubes.length; i++) {
      const ic = iceCubes[i];
      const bob = Math.sin(t * 4.2 + i * 2.1) * 3.5;
      const hw = botHalfW + (topHalfW - botHalfW) * Math.min(1, liquidLevel);
      ctx.save();
      ctx.translate(cx + ic.u * hw, iceBaseY + bob);
      ctx.rotate(ic.rot + Math.sin(t * 2.5 + i) * 0.08);
      ctx.fillStyle = 'rgba(224, 242, 254, 0.42)';
      roundRectPath(ctx, -ic.sz * 0.5, -ic.sz * 0.5, ic.sz, ic.sz, 5);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();
    }

    // Lively rising fizzy carbonation bubbles
    ctx.fillStyle = 'rgba(254, 243, 199, 0.65)';
    for (let i = 0; i < bubbles.length; i++) {
      const b = bubbles[i];
      const by = glassBotY - b.v * glassH;
      const hw = botHalfW + (topHalfW - botHalfW) * b.v;
      ctx.beginPath();
      ctx.arc(cx + b.u * hw, by, b.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Creamy fizzy caramel-tan cola foam head!
    const foamTopY = glassBotY - Math.min(1.0, liquidLevel + foamThickness) * glassH;
    ctx.fillStyle = '#FEF3C7';
    ctx.fillRect(cx - topHalfW - 4, foamTopY, topHalfW * 2 + 8, Math.max(4, liqTopY - foamTopY + 4));
    ctx.fillStyle = '#D97706';
    ctx.fillRect(cx - topHalfW - 4, liqTopY - 4, topHalfW * 2 + 8, 5);
    ctx.restore();

    // Convex surface-tension cola foam dome over rim when >= 94%!
    const rawTotal = liquidLevel + foamThickness;
    if (rawTotal >= 0.94 && (!outcome || outcome.kind !== 'spill')) {
      const bulgeH = Math.min(16, (rawTotal - 0.94) * 240);
      ctx.fillStyle = '#FEF3C7';
      ctx.beginPath();
      ctx.moveTo(cx - topHalfW + 3, rimY + 2);
      ctx.quadraticCurveTo(cx, rimY - bulgeH * 1.4, cx + topHalfW - 3, rimY + 2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Overflow cascade when spilled
    if (outcome && outcome.kind === 'spill') {
      const runLen = Math.min(glassH * 0.72, phaseT * 260);
      ctx.fillStyle = '#FEF3C7';
      roundRectPath(ctx, cx - topHalfW - 6, rimY - 4, 14, runLen, 7);
      ctx.fill();
      roundRectPath(ctx, cx + topHalfW - 8, rimY - 4, 14, runLen * 0.88, 7);
      ctx.fill();
      ctx.fillStyle = '#451A03';
      ctx.globalAlpha = 0.78;
      ctx.beginPath();
      ctx.ellipse(cx, glassBotY + 14, botHalfW + 38, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // Glass rim + specular highlight + subtle icy condensation droplets
    traceGlass();
    ctx.strokeStyle = 'rgba(100, 116, 139, 0.75)';
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx - topHalfW + 13, rimY + 14);
    ctx.lineTo(cx - botHalfW + 11, glassBotY - 14);
    ctx.stroke();

    // Ticks
    for (const [frac, lbl, danger] of [[0.5, '50%', false], [0.8, '80%', false], [1.0, '100% 满!', true]]) {
      const ty = glassBotY - frac * glassH;
      const hw = botHalfW + (topHalfW - botHalfW) * frac;
      ctx.strokeStyle = danger ? '#DC2626' : 'rgba(71, 85, 105, 0.55)';
      ctx.lineWidth = danger ? 2.6 : 1.5;
      ctx.setLineDash(danger ? [6, 4] : []);
      ctx.beginPath();
      ctx.moveTo(danger ? cx - hw - 10 : cx + hw - 14, ty);
      ctx.lineTo(cx + hw + 12, ty);
      ctx.stroke();
      ctx.setLineDash([]);
      fillFittedText(ctx, lbl, cx + hw + 38, ty, 54, danger ? 12.2 : 10.5, {
        weight: 900,
        color: danger ? '#DC2626' : '#64748B',
      });
    }

    const livePct = Math.min(115, (liquidLevel + foamThickness) * 100);
    fillFittedText(ctx, `${livePct.toFixed(1)}%`, cx, rimY + glassH * 0.56, 110, 28, {
      weight: 900,
      color: livePct > 100 ? '#FEF08A' : '#FFFFFF',
      strokeColor: 'rgba(15, 23, 42, 0.85)',
      strokeWidth: 4.5,
    });

    for (let i = 0; i < spills.length; i++) {
      const s = spills[i];
      ctx.fillStyle = s.col;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    juice.draw(ctx);
    ctx.restore();

    drawBadge(ctx, cx, glassBotY + 38, `${mode.name} · ${mode.tip}`, {
      bg: 'rgba(127, 29, 29, 0.90)',
      color: '#FEF3C7',
      border: '#F87171',
      fontSize: 11.6,
      h: 26,
      padX: 11,
    });

    if (phase === 'result' && outcome) {
      const cardW = Math.min(w - 30, 336);
      const cardY = safe.top + 52;
      ctx.fillStyle = outcome.bg;
      roundRectPath(ctx, cx - cardW * 0.5, cardY, cardW, 110, 16);
      ctx.fill();
      ctx.strokeStyle = outcome.border;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      fillFittedText(ctx, outcome.headline, cx, cardY + 25, cardW - 22, 15.5, {
        weight: 900,
        color: '#FFFFFF',
      });
      fillFittedText(ctx, outcome.bigValue, cx, cardY + 60, cardW - 22, 29, {
        weight: 900,
        color: outcome.valCol,
        strokeColor: '#0F172A',
        strokeWidth: 4,
      });
      fillFittedText(ctx, outcome.sub, cx, cardY + 91, cardW - 22, 12.2, {
        weight: 800,
        color: '#F8FAFC',
      });
    }

    return layout;
  }

  startRound();

  return {
    audio,
    getState: () => ({ phase, phaseT, roundNum, bestPct, perfectStreak, outcome }),
    triggerTap,
    update,
    draw,
    reset: () => {
      roundNum = 0;
      bestPct = 0;
      perfectStreak = 0;
      startRound();
    },
  };
}
