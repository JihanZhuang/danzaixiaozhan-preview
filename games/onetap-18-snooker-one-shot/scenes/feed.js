import { drawPillButton } from '../../../shared/canvas-ui.js';
import { createSnookerCore } from '../game-core.js?v=20261231s2';

export function createFeed(progress, bridge) {
  const core = createSnookerCore({ isFeed: true });
  let t = 0;

  return {
    playable: () => core.isPlayable(),
    activate() {
      core.activate();
    },
    deactivate() {
      core.deactivate();
    },
    pause() {
      core.pause();
    },
    update(dt) {
      t += dt;
      core.update(dt);
    },
    pointer(type) {
      if (type !== 'pointerdown') return;
      core.unlockAudio();
      core.playFeedPreviewClick();
      bridge.enterDetail();
    },
    draw(ctx, w, h) {
      const safe = bridge.getSafeRect();
      core.draw(ctx, w, h, safe, bridge);

      const cy = Math.round(safe.bottom - 48);
      const symW = bridge.getSymSafeWidth ? bridge.getSymSafeWidth(cy, 18) : (w - 40);
      const btnW = Math.min(242, Math.max(186, symW - 14));
      const btnH = 52;
      const ctaRect = {
        x: Math.round((w - btnW) * 0.5),
        y: Math.round(cy - btnH * 0.5),
        w: btnW,
        h: btnH,
      };

      const pulse = 1 + Math.sin(t * 4.4) * 0.028;
      ctx.save();
      ctx.translate(w * 0.5, cy);
      ctx.scale(pulse, pulse);
      ctx.translate(-w * 0.5, -cy);
      drawPillButton(ctx, ctaRect, '🎱 一杆定胜负 · 开球', {
        bg: '#D97706',
        text: '#FFFBEB',
        border: 'rgba(254, 240, 138, 0.96)',
        fontSize: 16.5,
        radius: 26,
        shimmer: t,
      });
      ctx.restore();
    },
    destroy() {
      core.destroy();
    },
  };
}
