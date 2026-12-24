import { createAudio } from '../../../shared/audio.js';
import { createAssetBank } from '../../../shared/assets.js';
import {
  roundRectPath, hitRect, drawSprite, drawPillButton,
  drawBadge, drawFeedFingerCue, drawFeedTrialBar, createJuice,
} from '../../../shared/canvas-ui.js';

const ALT_STEPS = [28, 88, 188, 388, 588];

export function createFeed(progress, bridge) {
  const audio = progress.audio || (progress.audio = createAudio('../../shared/sfx/'));
  const assets = progress.assets || (progress.assets = createAssetBank('../../shared/assets/'));
  const juice = createJuice();
  assets.preload([['eggies', 'yellow_pose'], ['eggies', 'pink_pose'], ['props', 'prop_fish']]);

  let t = 0, taps = 0, boost = 0;
  let alt = ALT_STEPS[0], targetAlt = ALT_STEPS[0];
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
      boost = Math.max(0, boost - dt * 2.1);
      alt += (targetAlt - alt) * Math.min(1, dt * 6.5);
      juice.update(dt);
    },
    pointer(type, pt) {
      if (type !== 'pointerdown') return;
      audio.unlock();
      if (hitRect(pt, ctaRect)) { audio.play('win', 0.68); bridge.enterDetail(); return; }
      taps++;
      progress.feedTaps = taps;
      boost = 1;
      targetAlt = taps >= ALT_STEPS.length ? 388 + (taps - 3) * 160 : ALT_STEPS[Math.min(ALT_STEPS.length - 1, taps)];
      audio.play('boing', 0.80, 1.08);
      audio.play('rocket', 0.72, 1.0 + Math.min(0.35, taps * 0.08));
      juice.punch(8, 0, 1, 0.02);
      juice.burst(pt.x, pt.y, 18, ['#FFD43B', '#FFFBEB', '#FF7EB6', '#38BDF8'], 280, 7);
      juice.ring(pt.x, pt.y, 82, '#FFD43B');
      const tag = targetAlt >= 300 ? `🌌 冲上 ${targetAlt}m 太空层!` : `🚀 冲上 ${targetAlt}m!`;
      juice.floatText(pt.x, pt.y - 26, tag, '#FEF08A', 24);
    },
    draw(ctx, w, h) {
      const safe = bridge.getSafeRect();
      const cx = w * 0.5;
      const inSpace = alt > 230;
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, inSpace ? '#0F172A' : '#0284C7');
      grad.addColorStop(0.55, inSpace ? '#1E3A8A' : '#38BDF8');
      grad.addColorStop(1, '#BAE6FD');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      ctx.save();
      juice.applyShake(ctx, w, h);
      const scrollPx = (alt * 2.4) % 36;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.lineWidth = 1;
      for (let gx = 18; gx < w; gx += 36) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, h); ctx.stroke(); }
      for (let gy = scrollPx; gy < h; gy += 36) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke(); }

      const padY = Math.min(ctaRect.y - 76, safe.top + 332);
      const rightSafe = bridge.getRightSafeX(padY - 70, 24);
      const stageCx = Math.min(cx, (24 + rightSafe) * 0.5);

      for (let i = 0; i < 3; i++) {
        const clX = 52 + ((i * 108) % Math.max(120, rightSafe - 74));
        const clY = safe.top + 126 + ((i * 88 + alt * 1.6) % Math.max(160, padY - safe.top - 70));
        ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.beginPath();
        ctx.arc(clX, clY, 18, 0, Math.PI * 2);
        ctx.arc(clX + 16, clY - 5, 22, 0, Math.PI * 2);
        ctx.arc(clX + 34, clY, 16, 0, Math.PI * 2);
        ctx.fill();
      }

      const spaceLineY = safe.top + 138;
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.78)';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.moveTo(20, spaceLineY); ctx.lineTo(rightSafe, spaceLineY); ctx.stroke();
      ctx.setLineDash([]);
      drawBadge(ctx, Math.max(88, stageCx - 64), spaceLineY - 13, `📏 高度 ${Math.round(alt)}m`, {
        bg: 'rgba(15, 23, 42, 0.82)', color: '#FDE047', border: '#FDE047', fontSize: 12, h: 23, padX: 10,
      });

      // Side Doodle Platform + Party Cannon Barrel
      const canX = Math.min(rightSafe - 36, stageCx + 76);
      const canY = padY - 76 + ((alt * 0.6) % 24);
      ctx.fillStyle = '#4ADE80';
      roundRectPath(ctx, canX - 34, canY + 16, 68, 14, 7);
      ctx.fill(); ctx.strokeStyle = '#14532D'; ctx.lineWidth = 2; ctx.stroke();
      ctx.save();
      ctx.translate(canX, canY + 4);
      ctx.rotate(-0.48 + Math.sin(t * 4) * 0.08);
      ctx.fillStyle = '#EF4444';
      roundRectPath(ctx, -13, -24, 26, 34, 7);
      ctx.fill(); ctx.strokeStyle = '#FDE047'; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = '#1E293B'; ctx.fillRect(-10, -26, 20, 6);
      ctx.restore();

      // Main Doodle Platform + Pink Spring Pad
      const springX = stageCx - 16;
      ctx.fillStyle = '#22C55E';
      roundRectPath(ctx, springX - 54, padY, 108, 18, 9);
      ctx.fill(); ctx.strokeStyle = '#14532D'; ctx.lineWidth = 2.5; ctx.stroke();

      const comp = boost > 0.7 ? (boost - 0.7) * 28 : Math.max(0, -Math.sin(t * 5.2)) * 7;
      const spTop = padY - 22 + comp;
      ctx.strokeStyle = '#CBD5E1'; ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(springX - 14, padY); ctx.lineTo(springX + 14, padY - 7 + comp * 0.3);
      ctx.lineTo(springX - 14, padY - 14 + comp * 0.6); ctx.lineTo(springX + 14, spTop + 4);
      ctx.stroke();
      ctx.fillStyle = '#EC4899';
      roundRectPath(ctx, springX - 24, spTop - 6, 48, 11, 5);
      ctx.fill(); ctx.strokeStyle = '#FCE7F3'; ctx.lineWidth = 2; ctx.stroke();

      // Eggy Yellow + Spring Rocket Boost Flame
      const eggyY = spTop - 44 - Math.max(Math.abs(Math.sin(t * 5.2)) * 38, boost > 0 ? Math.sin(boost * Math.PI) * 124 : 0);
      if (boost > 0) {
        const fg = ctx.createLinearGradient(springX, eggyY + 24, springX, eggyY + 96);
        fg.addColorStop(0, '#FEF08A'); fg.addColorStop(0.5, '#F97316'); fg.addColorStop(1, 'rgba(239,68,68,0)');
        ctx.fillStyle = fg;
        ctx.beginPath(); ctx.moveTo(springX - 20, eggyY + 26); ctx.lineTo(springX + 20, eggyY + 26); ctx.lineTo(springX, eggyY + 98); ctx.closePath(); ctx.fill();
      }
      drawSprite(ctx, assets.getEggy('yellow', 'pose'), springX, eggyY, 96, 96, {
        scaleX: boost > 0 ? 0.9 : 1, scaleY: boost > 0 ? 1.14 : 1,
      });
      if (taps === 0) drawFeedFingerCue(ctx, springX + 6, spTop - 8, t, '点我弹簧冲天');
      ctx.restore();

      ctx.save();
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '900 30px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.strokeText('蛋仔涂鸦往上跳', cx, safe.top + 32, w - 24);
      ctx.fillStyle = '#FFFFFF'; ctx.fillText('蛋仔涂鸦往上跳', cx, safe.top + 32, w - 24);

      drawBadge(ctx, cx, safe.top + 72, '🚀 95%的人跳不上300米太空层! 你能冲多高?', {
        bg: 'rgba(15, 23, 42, 0.84)', color: '#FFD43B', border: 'rgba(255, 212, 59, 0.58)',
        fontSize: 13.5, h: 31, maxWidth: bridge.getSymSafeWidth(safe.top + 72, 14),
      });
      drawFeedTrialBar(ctx, cx, ctaRect.y - 20, taps, 3, {
        idleText: '👆 点弹簧发射蛋小黄冲天', progressPrefix: '🚀 喷射冲高',
        doneText: '🌌 太空层已解锁! 点下方挑战极限', maxWidth: Math.min(268, bridge.getSymSafeWidth(ctaRect.y - 20, 16)),
      });

      const pulse = 1 + Math.sin(t * 5.2) * 0.028;
      ctx.translate(cx, ctaRect.y + ctaRect.h * 0.5); ctx.scale(pulse, pulse); ctx.translate(-cx, -(ctaRect.y + ctaRect.h * 0.5));
      drawPillButton(ctx, ctaRect, '立即冲天开跳 ▶', { bg: '#FFD43B', bgBottom: '#F59E0B', text: '#111827', fontSize: 21, shimmer: t });
      ctx.restore();
      juice.draw(ctx);
    },
    cancel() {},
  };
}
