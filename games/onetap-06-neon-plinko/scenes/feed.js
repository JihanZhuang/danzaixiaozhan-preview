import { drawPillButton, drawFeedFingerCue, fillFittedText, hitRect } from '../../../shared/canvas-ui.js';
import { createNeonPlinkoCore } from '../game-core.js';

export function createFeed(progress, bridge) {
  const core = createNeonPlinkoCore({ isFeed: true });
  let t = 0;
  let ctaRect = { x: 0, y: 0, w: 224, h: 52 };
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
      core.update(dt);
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

      const bd = core.draw(ctx, w, h, safe, {
        boardTopY: safe.top + 62,
      });

      fillFittedText(ctx, '一球翻千倍！', cx, safe.top + 30, w - 32, 30, {
        weight: 900,
        color: '#FEF08A',
        strokeColor: '#312E81',
        strokeWidth: 5,
      });

      if (st.phase === 'aim' && bd) {
        drawFeedFingerCue(ctx, cx, bd.topY + 120, t, '点一下松手落球!', {
          accent: '#22D3EE',
        });
      }

      drawPillButton(ctx, ctaRect, st.phase === 'result' ? '⚡ 进弹珠台连冲 1000 倍!' : '⚡ 开玩赛博物理弹珠台', {
        bg1: '#7C3AED',
        bg2: '#4F46E5',
        border: '#FEF08A',
        color: '#FFFFFF',
        fontSize: 16,
      });
    },
    cancel() {},
  };
}
