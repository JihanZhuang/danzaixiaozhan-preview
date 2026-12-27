import { drawPillButton, drawFeedFingerCue, hitRect } from '../../../shared/canvas-ui.js';
import { createPourFullCore } from '../game-core.js';

export function createFeed(progress, bridge) {
  const core = createPourFullCore({ isFeed: true });
  let t = 0;
  let ctaRect = { x: 0, y: 0, w: 224, h: 50 };
  let lastLayout = null;
  setTimeout(() => core.audio.preload(), 180);

  return {
    playable() { return true; },
    layout(w, h) {
      const safe = bridge.getSafeRect();
      const ctaY = safe.bottom - 54;
      const bw = Math.min(228, bridge.getSymSafeWidth(ctaY + 25, 20));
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
      core.triggerTap();
    },
    draw(ctx, w, h) {
      const safe = bridge.getSafeRect();
      const st = core.getState();
      lastLayout = core.draw(ctx, w, h, safe, {
        glassBotY: safe.bottom - 102,
        btnCy: ctaRect.y - 16,
      });

      if (st.phase === 'pouring' && lastLayout) {
        drawFeedFingerCue(ctx, w * 0.5, lastLayout.rimY + 110, t, '停', { accent: '#DC2626' });
      }

      drawPillButton(ctx, ctaRect, '桌边冰可乐 · 猫爪捣乱', {
        bg1: '#DC2626',
        bg2: '#991B1B',
        border: 'rgba(255,255,255,0.85)',
        color: '#FFFFFF',
        fontSize: 16,
      });
    },
    cancel() {},
  };
}
