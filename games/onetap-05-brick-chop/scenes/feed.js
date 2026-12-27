import { drawPillButton, drawFeedFingerCue, fillFittedText, hitRect } from '../../../shared/canvas-ui.js';
import { createBrickChopCore } from '../game-core.js';

export function createFeed(progress, bridge) {
  const core = createBrickChopCore({ isFeed: true });
  let t = 0;
  let ctaRect = { x: 0, y: 0, w: 244, h: 52 };
  let lastLayout = null;
  setTimeout(() => core.audio.preload(), 180);

  return {
    playable() { return true; },
    layout(w, h) {
      const safe = bridge.getSafeRect();
      const ctaY = safe.bottom - 56;
      const bw = Math.min(266, bridge.getSymSafeWidth(ctaY + 26, 20));
      ctaRect = { x: (w - bw) * 0.5, y: ctaY, w: bw, h: 52 };
    },
    update(dt) {
      t += dt;
      core.update(dt, lastLayout);
    },
    pointer(type, pt) {
      if (type !== 'pointerdown') return;
      core.audio.unlock();
      if (hitRect(pt, ctaRect)) {
        core.audio.play('base:click', 0.6, 1.1);
        bridge.enterDetail();
        return;
      }
      core.triggerTap();
    },
    draw(ctx, w, h) {
      const safe = bridge.getSafeRect();
      const cx = w * 0.5;
      const st = core.getState();

      lastLayout = core.draw(ctx, w, h, safe, {
        baseY: safe.bottom - 138,
      });

      fillFittedText(ctx, '⚔️ 一刀劈开山海奇观!', cx, safe.top + 28, w - 28, 28, {
        weight: 900,
        color: '#FEF08A',
        strokeColor: '#0F172A',
        strokeWidth: 5,
      });

      if (st.phase === 'aim' && lastLayout) {
        drawFeedFingerCue(ctx, cx, lastLayout.baseY - 46, t, '金环重合点一下劈山!', {
          accent: '#F59E0B',
        });
      }

      drawPillButton(ctx, ctaRect, st.phase === 'result' ? '🌙 进全屏挑战 12 连劈月球!' : '⚔️ 看看你能劈出什么山海奇观', {
        bg1: '#F59E0B',
        bg2: '#B45309',
        border: '#FEF08A',
        color: '#FFFFFF',
        fontSize: 15.5,
      });
    },
    cancel() {},
  };
}
