import { drawPillButton, drawFeedFingerCue, fillFittedText, hitRect } from '../../../shared/canvas-ui.js';
import { createBrickChopCore } from '../game-core.js';

export function createFeed(progress, bridge) {
  const core = createBrickChopCore({ isFeed: true });
  let t = 0;
  let ctaRect = { x: 0, y: 0, w: 224, h: 52 };
  let lastLayout = null;
  setTimeout(() => core.audio.preload(), 180);

  return {
    playable() { return true; },
    layout(w, h) {
      const safe = bridge.getSafeRect();
      const ctaY = safe.bottom - 56;
      const bw = Math.min(248, bridge.getSymSafeWidth(ctaY + 26, 20));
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
        stackBotY: safe.bottom - 124,
      });

      fillFittedText(ctx, '一掌劈穿 20 块砖', cx, safe.top + 30, w - 32, 28, {
        weight: 900,
        color: '#991B1B',
        strokeColor: '#FFFFFF',
        strokeWidth: 5,
      });

      if (st.phase === 'aim' && lastLayout) {
        drawFeedFingerCue(ctx, lastLayout.stackCx, lastLayout.stackTopY + 100, t, '看准 MAX 点一下劈下!', {
          accent: '#DC2626',
        });
      }

      drawPillButton(ctx, ctaRect, st.phase === 'result' ? '🥋 进武馆挑战全穿宗师' : '🥋 开劈！挑战 20 块全穿', {
        bg1: '#DC2626',
        bg2: '#991B1B',
        border: '#FEF08A',
        color: '#FFFFFF',
        fontSize: 16,
      });
    },
    cancel() {},
  };
}
