import { drawPillButton, drawFeedFingerCue, hitRect } from '../../../shared/canvas-ui.js';
import { createSoulmateCore } from '../game-core.js';

export function createFeed(progress, bridge) {
  const core = createSoulmateCore({ isFeed: true });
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
      core.triggerTap();
    },
    draw(ctx, w, h) {
      const safe = bridge.getSafeRect();
      const st = core.getState();
      lastLayout = core.draw(ctx, w, h, safe, { btnCy: ctaRect.y - 14 });

      if (st.phase === 'flash') {
        drawFeedFingerCue(ctx, w * 0.5, safe.bottom - 122, t, '接听', { accent: '#22C55E' });
      }

      drawPillButton(ctx, ctaRect, st.phase === 'result' ? '换下一个视频来电' : '接听视频相亲', {
        bg1: '#22C55E',
        bg2: '#16A34A',
        border: 'rgba(255,255,255,0.85)',
        color: '#FFFFFF',
        fontSize: 16,
      });
    },
    cancel() {},
  };
}
