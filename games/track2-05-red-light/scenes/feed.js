import { createAudio } from '../../../shared/audio.js';
import { createAssetBank } from '../../../shared/assets.js';
import {
  drawCachedBg, hitRect, drawSprite, drawPillButton, drawBadge,
  drawFeedFingerCue, drawFeedTrialBar, createJuice,
} from '../../../shared/canvas-ui.js';

export function createFeed(progress, bridge) {
  const audio = progress.audio || (progress.audio = createAudio('../../shared/sfx/'));
  const assets = progress.assets || (progress.assets = createAssetBank('../../shared/assets/'));
  const juice = createJuice();
  assets.preload([
    ['hunters', 'stella'], ['eggies', 'yellow_walk'],
    ['eggies', 'pink_walk'], ['eggies', 'red_run1'], ['eggies', 'green_sleep'],
  ]);

  let t = 0, taps = 0, dashPct = 0.22, targetPct = 0.22, freezeTimer = 0;
  let ctaRect = { x: 75, y: 520, w: 240, h: 60 };

  return {
    playable() { return true; },
    layout(w, h) {
      const safe = bridge.getSafeRect();
      const ctaY = Math.min(safe.bottom - 68, h * 0.74);
      const safeW = bridge.getSymSafeWidth(ctaY + 31, 20);
      const bw = Math.min(264, Math.max(180, safeW - 12));
      ctaRect = { x: w * 0.5 - bw * 0.5, y: ctaY, w: bw, h: 60 };
    },
    update(dt) {
      t += dt;
      freezeTimer = Math.max(0, freezeTimer - dt);
      dashPct += (targetPct - dashPct) * Math.min(1, dt * 8);
      juice.update(dt);
    },
    pointer(type, pt) {
      if (type !== 'pointerdown') return;
      audio.unlock();
      if (hitRect(pt, ctaRect)) { audio.play('win', 0.68); bridge.enterDetail(); return; }
      taps++;
      progress.feedTaps = taps;
      if (taps % 2 === 0) {
        freezeTimer = 1.25;
        audio.play('pop', 0.80, 1.15);
        audio.play('giggle', 0.76, 1.06);
        juice.punch(6, 0, 1, 0.016);
        juice.burst(pt.x, pt.y, 18, ['#FFFFFF', '#E2E8F0', '#FDE047', '#8CE99A'], 230, 8);
        juice.ring(pt.x, pt.y, 82, '#FFFFFF');
        juice.floatText(pt.x, pt.y - 26, '💨 极限急刹装睡! +88', '#8CE99A', 23);
      } else {
        freezeTimer = 0;
        targetPct = taps === 1 ? 0.52 : (taps === 3 ? 0.82 : 0.35 + (taps % 3) * 0.22);
        audio.play('jump', 0.78, 1.1);
        audio.playCombo('combo', taps, 0.75);
        juice.punch(7, 0, -1, 0.018);
        juice.burst(pt.x, pt.y, 15, ['#4ADE80', '#FFD43B', '#FFFFFF']);
        juice.ring(pt.x, pt.y, 76, '#4ADE80');
        juice.floatText(pt.x, pt.y - 26, `⚡ 冲刺 +30% 进度! (${Math.round(targetPct * 100)}%)`, '#FEF08A', 22);
      }
    },
    draw(ctx, w, h) {
      const safe = bridge.getSafeRect();
      const cx = w * 0.5;
      const isScan = freezeTimer > 0.2;
      drawCachedBg(ctx, w, h, isScan ? '#450A0A' : '#1E1B4B', '#064E3B', '#0F172A');

      const finishY = safe.top + 172, startY = ctaRect.y - 44;
      const rightSafe = bridge.getRightSafeX((finishY + startY) * 0.5, 16);
      const stageCx = Math.min(cx, (18 + rightSafe) * 0.5);
      const topHalf = 66, botHalf = Math.min(136, rightSafe - stageCx - 6);

      ctx.save();
      juice.applyShake(ctx, w, h);
      // Opaque layered perspective race track (zero CanvasGradient — C2D-06 safe!)
      ctx.fillStyle = '#065F46';
      ctx.beginPath();
      ctx.moveTo(stageCx - topHalf, finishY); ctx.lineTo(stageCx + topHalf, finishY);
      ctx.lineTo(stageCx + botHalf, startY); ctx.lineTo(stageCx - botHalf, startY);
      ctx.closePath(); ctx.fill();

      ctx.fillStyle = '#059669';
      ctx.beginPath();
      ctx.moveTo(stageCx - topHalf * 0.66, finishY); ctx.lineTo(stageCx + topHalf * 0.66, finishY);
      ctx.lineTo(stageCx + botHalf * 0.66, startY); ctx.lineTo(stageCx - botHalf * 0.66, startY);
      ctx.closePath(); ctx.fill();

      const bandFrac = 0.28;
      const bandY = finishY + (startY - finishY) * bandFrac;
      const bandHalf = topHalf + (botHalf - topHalf) * bandFrac;
      ctx.fillStyle = isScan ? '#991B1B' : '#D97706';
      ctx.beginPath();
      ctx.moveTo(stageCx - topHalf, finishY); ctx.lineTo(stageCx + topHalf, finishY);
      ctx.lineTo(stageCx + bandHalf, bandY); ctx.lineTo(stageCx - bandHalf, bandY);
      ctx.closePath(); ctx.fill();

      ctx.strokeStyle = '#FDE047'; ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(stageCx - topHalf, finishY); ctx.lineTo(stageCx + topHalf, finishY);
      ctx.lineTo(stageCx + botHalf, startY); ctx.lineTo(stageCx - botHalf, startY);
      ctx.closePath(); ctx.stroke();

      for (let k = 0; k < 8; k++) {
        ctx.fillStyle = k % 2 === 0 ? '#FFFFFF' : '#111827';
        ctx.fillRect(stageCx - topHalf + k * ((topHalf * 2) / 8), finishY - 5, (topHalf * 2) / 8, 10);
      }

      if (isScan) {
        ctx.fillStyle = 'rgba(239, 68, 68, 0.20)';
        ctx.beginPath();
        ctx.moveTo(stageCx, finishY - 18); ctx.lineTo(stageCx + botHalf, startY); ctx.lineTo(stageCx - botHalf, startY);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(239, 68, 68, 0.24)';
        ctx.beginPath();
        ctx.moveTo(stageCx, finishY - 18);
        ctx.lineTo(stageCx + botHalf * 0.56, finishY + (startY - finishY) * 0.56);
        ctx.lineTo(stageCx - botHalf * 0.56, finishY + (startY - finishY) * 0.56);
        ctx.closePath(); ctx.fill();
      }

      drawSprite(ctx, assets.getHunter('stella'), stageCx, finishY - 38, 86, 94, {
        flipX: !isScan && Math.sin(t * 2) > 0, shadow: true,
      });
      drawBadge(ctx, stageCx + 68, finishY - 54, isScan ? '🚨 回头扫视!' : '👀 准备回头!', {
        bg: isScan ? 'rgba(220,38,38,0.94)' : `rgba(217,119,6,${0.75 + Math.sin(t * 8) * 0.25})`,
        color: '#FFFBEB', border: '#FDE047', fontSize: 12, h: 24, padX: 9,
      });

      const runners = [
        { id: 'pink', lane: -0.58, pct: 0.34 },
        { id: 'red', lane: 0.58, pct: 0.44 },
        { id: 'yellow', lane: 0, pct: dashPct, hero: true },
      ];
      for (const r of runners) {
        const depth = 1 - r.pct;
        const ry = finishY + 26 + depth * (startY - finishY - 52);
        const rx = stageCx + r.lane * (topHalf + depth * (botHalf - topHalf));
        const sz = 58 + depth * 32;
        if (r.hero && freezeTimer > 0) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.26)';
          ctx.beginPath(); ctx.arc(rx, ry + 6, sz * 0.54, 0, Math.PI * 2); ctx.fill();
          drawSprite(ctx, assets.getEggy('green', 'sleep'), rx, ry, sz, sz, { shadow: true });
          drawBadge(ctx, rx, ry - sz * 0.52, '💤 装睡隐身', {
            bg: 'rgba(15,23,42,0.88)', color: '#8CE99A', border: '#8CE99A', fontSize: 11.5, h: 21, padX: 8,
          });
        } else {
          const hop = isScan ? 0 : Math.abs(Math.sin(t * 11 + r.lane * 2)) * 8;
          drawSprite(ctx, assets.getEggy(r.id, 'walk'), rx, ry - hop, sz, sz, { shadow: true });
        }
        if (r.hero && taps === 0) drawFeedFingerCue(ctx, rx + 4, ry + 4, t, '点我冲刺/急刹');
      }
      ctx.restore();

      ctx.save();
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '900 28px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(15, 23, 42, 0.92)';
      ctx.strokeText('123 木头人：追捕者别回头', cx, safe.top + 32, w - 24);
      ctx.fillStyle = '#FFFFFF'; ctx.fillText('123 木头人：追捕者别回头', cx, safe.top + 32, w - 24);

      drawBadge(ctx, cx, safe.top + 72, '🚦 追捕者回头瞬间急刹装睡! 敢来挑战心跳吗?', {
        bg: 'rgba(15, 23, 42, 0.86)', color: '#FFD43B', border: 'rgba(255, 212, 59, 0.58)',
        fontSize: 13.5, h: 31, maxWidth: bridge.getSymSafeWidth(safe.top + 72, 14),
      });
      drawFeedTrialBar(ctx, cx, ctaRect.y - 20, taps, 3, {
        idleText: '👆 点蛋仔试玩狂奔与极限装睡', progressPrefix: '🚦 心跳冲线',
        doneText: '🔥 急刹神技已掌握! 点下方30秒冲线', maxWidth: Math.min(268, bridge.getSymSafeWidth(ctaRect.y - 20, 16)),
      });

      const pulse = 1 + Math.sin(t * 5.2) * 0.028;
      ctx.translate(cx, ctaRect.y + ctaRect.h * 0.5); ctx.scale(pulse, pulse); ctx.translate(-cx, -(ctaRect.y + ctaRect.h * 0.5));
      drawPillButton(ctx, ctaRect, '挑战心跳冲线 ▶', { bg: '#FFD43B', bgBottom: '#F59E0B', text: '#111827', fontSize: 21, shimmer: t });
      ctx.restore();
      juice.draw(ctx);
    },
    cancel() {},
  };
}
