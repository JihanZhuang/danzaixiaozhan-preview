import { drawPillButton, hitRect } from '../../../shared/canvas-ui.js';
import { createPerfectHalfCore } from '../game-core.js';

export function createFeed(progress, bridge) {
  const core = createPerfectHalfCore({ isFeed: true });
  let t = 0;
  let ctaRect = { x: 0, y: 0, w: 236, h: 50 };
  let lastLayout = null;
  setTimeout(() => core.audio.preload(), 160);

  return {
    playable() { return true; },
    layout(w, h) {
      const safe = bridge.getSafeRect();
      const ctaY = safe.bottom - 52;
      const bw = Math.min(238, bridge.getSymSafeWidth(ctaY + 25, 20));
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
        core.audio.play('pop_next', 0.65, 1.05);
        bridge.enterDetail();
        return;
      }
      bridge.enterDetail();
    },
    draw(ctx, w, h) {
      const safe = bridge.getSafeRect();
      lastLayout = core.draw(ctx, w, h, safe, { ctaTop: ctaRect.y });

      drawPillButton(ctx, ctaRect, '一刀平分 · 50:50 挑战', {
        bg: '#D97706',
        bgBottom: '#B45309',
        text: '#FFFFFF',
        border: 'rgba(255,255,255,0.92)',
        fontSize: 15.5,
        shimmer: t,
      });
    },
    cancel() {},
  };
}
