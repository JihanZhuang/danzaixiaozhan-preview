import { drawPillButton, drawFeedFingerCue, fillFittedText, hitRect } from '../../../shared/canvas-ui.js';
import { createSoulmateCore } from '../game-core.js';

export function createFeed(progress, bridge) {
  const core = createSoulmateCore({ isFeed: true });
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
        topContentY: safe.top + 52,
        bottomLimitY: ctaRect.y - 10,
      });

      fillFittedText(ctx, '💘 一键定良缘！', cx, safe.top + 25, w - 32, 30, {
        weight: 900,
        color: '#BE123C',
        strokeColor: '#FFFFFF',
        strokeWidth: 5,
      });

      if (st.phase === 'flash' && lastLayout) {
        drawFeedFingerCue(ctx, cx, lastLayout.cardBottomY + 28, t, '点一下锁定伴侣!', {
          accent: '#EC4899',
        });
      }

      drawPillButton(
        ctx,
        ctaRect,
        st.phase === 'result' ? '💘 进全屏解锁 36 位抽象良缘!' : '💘 点进开盲盒 · 36位万物伴侣',
        {
          bg1: '#EC4899',
          bg2: '#BE123C',
          border: '#FEF08A',
          color: '#FFFFFF',
          fontSize: 15.5,
        },
      );
    },
    cancel() {},
  };
}
