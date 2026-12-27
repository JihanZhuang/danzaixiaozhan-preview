/**
 * Shared Swiss-chronograph blind-timing engine for 《隐身秒表：盲拍 5.00 秒》.
 * Starts automatically, snaps an obsidian blackout shutter mid-count, and reveals human-clock percentile on 1 tap!
 */
import {
  drawCachedBg, roundRectPath, fillFittedText, drawBadge, createJuice,
} from '../../shared/canvas-ui.js';
import { createOneTapAudio } from '../../shared/onetap-audio.js';

const CHALLENGES = [
  { target: 5.00, hideAt: 2.40, label: '经典 5.00 秒挑战' },
  { target: 7.00, hideAt: 3.00, label: '进阶 7.00 秒盲数' },
  { target: 3.00, hideAt: 1.20, label: '极速 3.00 秒快拍' },
  { target: 10.00, hideAt: 3.50, label: '大师 10.00 秒长距' },
];

export function createBlindWatchCore({ isFeed = false } = {}) {
  const audio = createOneTapAudio([
    'clock_tick', 'jade_jackpot', 'ouch_bonk', 'slowmo_whoosh', 'base:click',
  ]);
  const juice = createJuice();

  let t = 0;
  let roundNum = 0;
  let challenge = CHALLENGES[0];
  let phase = 'running'; // 'running' | 'result'
  let phaseT = 0;

  let elapsed = 0;
  let shutter = 0; // 0=open, 1=closed matte-obsidian blackout
  let lastTickHalf = -1;
  let hidePlayed = false;

  let bestErr = null;
  const history = []; // last 5 signed errors in seconds
  let outcome = null;

  function startRound() {
    roundNum++;
    challenge = isFeed ? CHALLENGES[0] : CHALLENGES[(roundNum - 1) % CHALLENGES.length];
    phase = 'running';
    phaseT = 0;
    elapsed = 0;
    shutter = 0;
    lastTickHalf = -1;
    hidePlayed = false;
    outcome = null;
  }

  function computePercentile(absErr) {
    if (absErr <= 0.005) return 99.99;
    if (absErr <= 0.02) return 99.7;
    if (absErr <= 0.05) return 98.4;
    if (absErr <= 0.12) return 94.2;
    if (absErr <= 0.25) return 83.5;
    if (absErr <= 0.50) return 64.0;
    if (absErr <= 1.00) return 38.0;
    return Math.max(5.0, Number((35 - absErr * 10).toFixed(1)));
  }

  function triggerTap() {
    audio.unlock();
    if (phase === 'running' && elapsed >= 0.35) {
      phase = 'result';
      phaseT = 0;
      const signed = elapsed - challenge.target;
      const absErr = Math.abs(signed);
      const pct = computePercentile(absErr);

      if (!isFeed) {
        if (bestErr === null || absErr < bestErr) bestErr = absErr;
        history.push(signed);
        if (history.length > 5) history.shift();
      }

      const signStr = signed >= 0 ? `+${signed.toFixed(2)}s` : `${signed.toFixed(2)}s`;
      if (absErr <= 0.025) {
        audio.play('jade_jackpot', 0.92, 1.12);
        juice.punch(6, 0, -1, 0);
        outcome = {
          kind: 'god',
          absErr,
          signed,
          pct,
          headline: '👑 人形原子钟 · 逆天神级生物钟！',
          bigValue: `${elapsed.toFixed(2)} 秒（${signStr}）`,
          sub: `击败全网 ${pct}% 人类！瑞士钟表厂连夜挖你！`,
          bg: 'rgba(6, 78, 59, 0.96)',
          border: '#34D399',
          valCol: '#FEF08A',
        };
      } else if (absErr <= 0.15) {
        audio.play('jade_jackpot', 0.76, 1.0);
        outcome = {
          kind: 'great',
          absErr,
          signed,
          pct,
          headline: '⚡ 惊人准度 · 差一眨眼就满分！',
          bigValue: `${elapsed.toFixed(2)} 秒（${signStr}）`,
          sub: `击败全网 ${pct}% 人类！再微调 ${absErr.toFixed(2)} 秒封神！`,
          bg: 'rgba(12, 74, 110, 0.95)',
          border: '#38BDF8',
          valCol: '#BAE6FD',
        };
      } else if (absErr <= 0.45) {
        audio.play('base:click', 0.70, 1.0);
        outcome = {
          kind: 'ok',
          absErr,
          signed,
          pct,
          headline: signed < 0 ? '⏱️ 手快了一丢丢！' : '⏱️ 稍慢了半拍！',
          bigValue: `${elapsed.toFixed(2)} 秒（${signStr}）`,
          sub: `击败全网 ${pct}% 人类 · 心里默念节拍再来一把！`,
          bg: 'rgba(30, 41, 59, 0.95)',
          border: '#94A3B8',
          valCol: '#F8FAFC',
        };
      } else {
        audio.play('ouch_bonk', 0.78, 1.0);
        juice.punch(5, 1, 0, 0);
        outcome = {
          kind: 'miss',
          absErr,
          signed,
          pct,
          headline: signed < 0 ? '😂 太心急啦！秒表还没走热呢' : '🤣 睡着了吗？时间早溜走啦！',
          bigValue: `${elapsed.toFixed(2)} 秒（${signStr}）`,
          sub: `目标 ${challenge.target.toFixed(2)} 秒 · 击败 ${pct}% 人类`,
          bg: 'rgba(153, 27, 27, 0.95)',
          border: '#F87171',
          valCol: '#FECACA',
        };
      }
      return true;
    }
    if (phase === 'result' && phaseT >= 0.38) {
      audio.play('base:click', 0.55, 1.12);
      startRound();
      return true;
    }
    return false;
  }

  function update(dt, layout) {
    t += dt;
    juice.update(dt);

    if (phase === 'running') {
      elapsed += dt;
      const isHidden = elapsed >= challenge.hideAt;

      if (!isHidden) {
        const halfIdx = Math.floor(elapsed * 2);
        if (halfIdx !== lastTickHalf) {
          lastTickHalf = halfIdx;
          audio.play('clock_tick', 0.45, halfIdx % 2 === 0 ? 1.05 : 0.92);
        }
        shutter = Math.max(0, shutter - dt * 6);
      } else {
        if (!hidePlayed) {
          hidePlayed = true;
          audio.play('slowmo_whoosh', 0.55, 1.25);
        }
        shutter = Math.min(1, shutter + dt * 5.2);
      }

      // Loop gently in Feed idle if untouched past target + 2.4s
      if (isFeed && elapsed > challenge.target + 2.4) {
        elapsed = 0;
        shutter = 0;
        lastTickHalf = -1;
        hidePlayed = false;
      }
    } else if (phase === 'result') {
      phaseT += dt;
      shutter = Math.max(0, shutter - dt * 7.5);
      if (phaseT < 0.05 && outcome && outcome.kind === 'god' && layout) {
        juice.burst(layout.cx, layout.dialCy, 32, ['#34D399', '#FACC15', '#38BDF8', '#FFFFFF'], 240, 5.2);
      }
    }
  }

  function draw(ctx, w, h, safe, opts = {}) {
    const cx = w * 0.5;
    const dialCy = opts.dialCy ?? (safe.top + (safe.bottom - safe.top) * 0.44);
    const dialR = Math.min(134, (w - 64) * 0.5);
    const layout = { cx, dialCy, dialR };

    // Sleek Alabaster Studio Backdrop
    drawCachedBg(ctx, w, h, '#F8FAFC', '#E2E8F0', '#F1F5F9');

    ctx.save();
    juice.applyShake(ctx, w, h);

    // 1. Target Callout Badge positioned cleanly above the top mechanical crown button
    drawBadge(ctx, cx, dialCy - dialR - 50, `🎯 ${challenge.label} · ${challenge.hideAt.toFixed(1)}s 后表盘隐身`, {
      bg: '#0F172A',
      color: '#FEF08A',
      border: '#334155',
      fontSize: 12.2,
      h: 28,
      padX: 14,
    });

    // 2. Swiss Precision Chronograph Case (Brushed Titanium Bezel + Soft Studio Shadow)
    ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
    ctx.beginPath();
    ctx.arc(cx, dialCy + 12, dialR + 12, 0, Math.PI * 2);
    ctx.fill();

    // Top mechanical crown button
    ctx.fillStyle = '#64748B';
    roundRectPath(ctx, cx - 16, dialCy - dialR - 22, 32, 16, 5);
    ctx.fill();
    ctx.fillStyle = '#EF4444';
    roundRectPath(ctx, cx - 22, dialCy - dialR - 28, 44, 10, 5);
    ctx.fill();

    // Outer metallic titanium bezel
    const bez = ctx.createLinearGradient(cx - dialR, dialCy - dialR, cx + dialR, dialCy + dialR);
    bez.addColorStop(0, '#FFFFFF');
    bez.addColorStop(0.5, '#CBD5E1');
    bez.addColorStop(1, '#64748B');
    ctx.fillStyle = bez;
    ctx.beginPath();
    ctx.arc(cx, dialCy, dialR + 10, 0, Math.PI * 2);
    ctx.fill();

    // Crisp bright ivory/white dial face
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(cx, dialCy, dialR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // 60 Precision dial ticks + crimson target marker!
    const totalArcSec = challenge.target;
    for (let i = 0; i < 60; i++) {
      const a = -Math.PI * 0.5 + (i / 60) * Math.PI * 2;
      const major = i % 5 === 0;
      const r0 = dialR - (major ? 16 : 9);
      const r1 = dialR - 3;
      ctx.strokeStyle = i === 0 ? '#DC2626' : (major ? '#1E293B' : '#94A3B8');
      ctx.lineWidth = i === 0 ? 3.5 : (major ? 2.2 : 1.1);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r0, dialCy + Math.sin(a) * r0);
      ctx.lineTo(cx + Math.cos(a) * r1, dialCy + Math.sin(a) * r1);
      ctx.stroke();
    }

    // Sweeping Crimson Chronograph Hand (1 full revolution = target seconds!)
    const handAngle = -Math.PI * 0.5 + (elapsed / totalArcSec) * Math.PI * 2;
    ctx.strokeStyle = '#DC2626';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - Math.cos(handAngle) * 20, dialCy - Math.sin(handAngle) * 20);
    ctx.lineTo(cx + Math.cos(handAngle) * (dialR - 18), dialCy + Math.sin(handAngle) * (dialR - 18));
    ctx.stroke();

    // Giant Crisp Digital Readout inside Dial
    fillFittedText(ctx, `${elapsed.toFixed(2)}`, cx, dialCy + 2, dialR * 1.48, 48, {
      weight: 900,
      color: phase === 'result' && outcome && outcome.absErr <= 0.05 ? '#059669' : '#0F172A',
    });
    fillFittedText(ctx, `目标 ${challenge.target.toFixed(2)} 秒`, cx, dialCy + 42, dialR * 1.2, 13.5, {
      weight: 800,
      color: '#64748B',
    });

    // Center cap pin
    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.arc(cx, dialCy, 6, 0, Math.PI * 2);
    ctx.fill();

    // 3. Mechanical Matte-Obsidian Blackout Shutter (snaps over the entire dial face!)
    if (shutter > 0.01) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, dialCy, dialR + 1, 0, Math.PI * 2);
      ctx.clip();

      const hHalf = (dialR + 2) * shutter;
      ctx.fillStyle = '#0B1120';
      ctx.fillRect(cx - dialR - 2, dialCy - dialR - 2, dialR * 2 + 4, hHalf);
      ctx.fillRect(cx - dialR - 2, dialCy + dialR + 2 - hHalf, dialR * 2 + 4, hHalf);

      // Subtle glowing pulse ring while blind-counting!
      if (shutter >= 0.92) {
        const pulse = 0.5 + Math.sin(t * 6.28) * 0.5;
        ctx.strokeStyle = `rgba(239, 68, 68, ${(0.25 + pulse * 0.45).toFixed(2)})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cx, dialCy, dialR * (0.58 + pulse * 0.06), 0, Math.PI * 2);
        ctx.stroke();

        fillFittedText(ctx, '？.？？', cx, dialCy - 4, dialR * 1.3, 46, {
          weight: 900,
          color: '#F8FAFC',
        });
        fillFittedText(ctx, `🤫 表盘已隐身 · 默数到 ${challenge.target.toFixed(2)}s 拍停！`, cx, dialCy + 38, dialR * 1.65, 12.2, {
          weight: 800,
          color: '#FCA5A5',
        });
      }
      ctx.restore();
    }

    // 4. Precision Error History Ruler below the Watch (Detail Mode!)
    if (!isFeed && history.length > 0) {
      const ry = dialCy + dialR + 30;
      const rw = Math.min(w - 64, 280);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.08)';
      roundRectPath(ctx, cx - rw * 0.5, ry - 12, rw, 24, 12);
      ctx.fill();
      ctx.strokeStyle = '#059669';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(cx, ry - 10);
      ctx.lineTo(cx, ry + 10);
      ctx.stroke();
      for (let i = 0; i < history.length; i++) {
        const err = Math.max(-1.0, Math.min(1.0, history[i]));
        const dx = cx + err * (rw * 0.44);
        ctx.fillStyle = Math.abs(history[i]) <= 0.05 ? '#10B981' : (i === history.length - 1 ? '#DC2626' : '#64748B');
        ctx.beginPath();
        ctx.arc(dx, ry, i === history.length - 1 ? 6 : 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    juice.draw(ctx);
    ctx.restore();

    // Result Banner
    if (phase === 'result' && outcome) {
      const cardW = Math.min(w - 30, 336);
      const cardY = dialCy + dialR + (history.length > 0 && !isFeed ? 52 : 24);
      ctx.fillStyle = outcome.bg;
      roundRectPath(ctx, cx - cardW * 0.5, cardY, cardW, 108, 16);
      ctx.fill();
      ctx.strokeStyle = outcome.border;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      fillFittedText(ctx, outcome.headline, cx, cardY + 24, cardW - 22, 15.2, {
        weight: 900,
        color: '#FFFFFF',
      });
      fillFittedText(ctx, outcome.bigValue, cx, cardY + 58, cardW - 22, 26, {
        weight: 900,
        color: outcome.valCol,
        strokeColor: '#0F172A',
        strokeWidth: 3.5,
      });
      fillFittedText(ctx, outcome.sub, cx, cardY + 89, cardW - 22, 12.2, {
        weight: 800,
        color: '#F8FAFC',
      });
    }

    return layout;
  }

  startRound();

  return {
    audio,
    getState: () => ({ phase, phaseT, roundNum, bestErr, outcome, elapsed, challenge }),
    triggerTap,
    update,
    draw,
    reset: () => {
      roundNum = 0;
      bestErr = null;
      history.length = 0;
      startRound();
    },
  };
}
