import { drawPillButton, drawFeedFingerCue, fillFittedText, hitRect } from '../../../shared/canvas-ui.js';
import { createSupercarBrakeCore } from '../game-core.js';

export function createFeed(progress, bridge) {
  const core = createSupercarBrakeCore({ isFeed: true });
  let t = 0;
  let ctaRect = { x: 0, y: 0, w: 244, h: 52 };
  let lastLayout = null;
  setTimeout(() => core.audio.preload(), 180);

  return {
    playable() { return true; },
    layout(w, h) {
      const safe = bridge.getSafeRect();
      const ctaY = safe.bottom - 56;
      const bw = Math.min(264, bridge.getSymSafeWidth(ctaY + 26, 20));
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

      lastLayout = core.draw(ctx, w, h, safe);

      fillFittedText(ctx, '🛵 绝壁跷跷板急刹!', cx, safe.top + 28, w - 32, 28, {
        weight: 900,
        color: '#FEF08A',
        strokeColor: '#7F1D1D',
        strokeWidth: 5,
      });

      if (st.phase === 'driving' && lastLayout) {
        drawFeedFingerCue(ctx, cx, lastLayout.roadY + 78, t, '点一下踩死刹车别掉海里!', {
          accent: '#EF4444',
        });
      }

      drawPillButton(ctx, ctaRect, st.phase === 'result' ? '🎲 进全屏开 4 台离谱车冲悬崖!' : '🛵 挑战车身悬空 45% 绝命刹停', {
        bg1: '#EF4444',
        bg2: '#B91C1C',
        border: '#FEF08A',
        color: '#FFFFFF',
        fontSize: 15.5,
      });
    },
    cancel() {},
  };
}
