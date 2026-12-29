import { drawPillButton, hitRect } from '../../../shared/canvas-ui.js';
import { createHeavenGateCore } from '../game-core.js';

export function createFeed(progress, bridge) {
  const core = createHeavenGateCore({ isFeed: true });
  let t = 0;
  let ctaRect = { x: 0, y: 0, w: 244, h: 50 };
  let lastLayout = null;
  setTimeout(() => core.audio.preload(), 150);

  return {
    playable() { return true; },
    layout(w, h) {
      const safe = bridge.getSafeRect();
      const ctaY = safe.bottom - 52;
      const bw = Math.min(246, bridge.getSymSafeWidth(ctaY + 25, 20));
      ctaRect = { x: (w - bw) * 0.5, y: ctaY, w: bw, h: 50 };
    },
    update(dt) {
      t += dt;
      core.update(dt, lastLayout);
    },
    pointer(type, pt) {
      if (type !== 'pointerdown') return;
      core.audio.unlock();
      if (hitRect(pt, ctaRect)) {
        core.audio.play('sword_slash', 0.72, 1.0);
        bridge.enterDetail();
        return;
      }
      bridge.enterDetail();
    },
    draw(ctx, w, h) {
      const safe = bridge.getSafeRect();
      lastLayout = core.draw(ctx, w, h, safe, { ctaTop: ctaRect.y });

      drawPillButton(ctx, ctaRect, '拔剑 · 一剑开天门 ⚔️', {
        bg: '#D97706',
        bgBottom: '#92400E',
        text: '#FFFBEB',
        border: 'rgba(254, 240, 138, 0.92)',
        fontSize: 16,
        shimmer: t,
      });
    },
    cancel() {},
  };
}
