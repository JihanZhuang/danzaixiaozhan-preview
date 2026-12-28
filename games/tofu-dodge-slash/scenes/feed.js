import { drawPillButton, drawFeedFingerCue, hitRect } from '../../../shared/canvas-ui.js';
import { createTofuDodgeCore } from '../game-core.js';

export function createFeed(progress, bridge) {
  const core = createTofuDodgeCore({ isFeed: true });
  let t = 0;
  let ctaRect = { x: 0, y: 0, w: 224, h: 50 };
  let lastLayout = null;
  setTimeout(() => core.audio.preload(), 180);

  return {
    playable() { return true; },
    layout(w, h) {
      const safe = bridge.getSafeRect();
      const ctaY = safe.bottom - 54;
      const bw = Math.min(230, bridge.getSymSafeWidth(ctaY + 25, 20));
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
        core.audio.play('base:click', 0.6, 1.1);
        bridge.enterDetail();
        return;
      }
      bridge.enterDetail();
    },
    draw(ctx, w, h) {
      const safe = bridge.getSafeRect();
      lastLayout = core.draw(ctx, w, h, safe, { btnCy: ctaRect.y - 16 });

      drawFeedFingerCue(ctx, w * 0.5 + Math.sin(t * 3.5) * 44, safe.bottom - 120, t, '滑动躲刀', { accent: '#EF4444' });

      drawPillButton(ctx, ctaRect, '严苛躲避 · 刀下留腐', {
        bg: '#EF4444',
        bgBottom: '#B91C1C',
        text: '#FFFFFF',
        border: 'rgba(255,255,255,0.90)',
        fontSize: 16,
        shimmer: t,
      });
    },
    cancel() {},
  };
}
