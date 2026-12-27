import { drawPillButton, drawFeedFingerCue, fillFittedText, hitRect } from '../../../shared/canvas-ui.js';
import { createSoulmateCore } from '../game-core.js';

export function createFeed(progress, bridge) {
  const core = createSoulmateCore({ isFeed: true });
  let t = 0;
  let ctaRect = { x: 0, y: 0, w: 248, h: 52 };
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
        core.audio.play('base:click', 0.65, 1.12);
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
        topContentY: safe.top + 50,
        bottomLimitY: ctaRect.y - 8,
      });

      fillFittedText(ctx, '🧧 宇宙民政局 · 一键领证!', cx, safe.top + 24, w - 28, 27, {
        weight: 900,
        color: '#B91C1C',
        strokeColor: '#FFFFFF',
        strokeWidth: 5,
      });

      if (st.phase === 'flash' && lastLayout) {
        drawFeedFingerCue(ctx, cx, lastLayout.cardBottomY + 26, t, '点一下领结婚证!', {
          accent: '#DC2626',
        });
      }

      drawPillButton(
        ctx,
        ctaRect,
        st.phase === 'result' ? '🧧 进民政局解锁 36 位抽象伴侣!' : '🧧 点进领结婚证 · 36位万物盲盒',
        {
          bg1: '#DC2626',
          bg2: '#991B1B',
          border: '#FEF08A',
          color: '#FFFFFF',
          fontSize: 15.2,
        },
      );
    },
    cancel() {},
  };
}
