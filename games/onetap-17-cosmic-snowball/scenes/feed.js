import { drawPillButton, hitRect } from '../../../shared/canvas-ui.js';
import { createCosmicSnowballCore } from '../game-core.js?v=20261231b';

export function createFeed(progress, bridge) {
  const core = createCosmicSnowballCore({ isFeed: true });
  let ctaRect = { x: 0, y: 0, w: 220, h: 52 };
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
    pointer(type, pt) {
      if (type !== 'pointerdown') return;
      core.unlockAudio();
      core.playStrikePreview();
      bridge.enterDetail();
    },
    draw(ctx, w, h) {
      const safe = bridge.getSafeRect();
      core.draw(ctx, w, h, safe, bridge);

      const cy = Math.round(safe.bottom - 50);
      const symW = bridge.getSymSafeWidth ? bridge.getSymSafeWidth(cy, 18) : (w - 40);
      const btnW = Math.min(238, Math.max(180, symW - 14));
      const btnH = 52;
      ctaRect = {
        x: Math.round((w - btnW) * 0.5),
        y: Math.round(cy - btnH * 0.5),
        w: btnW,
        h: btnH,
      };

      const pulse = 1 + Math.sin(t * 4.2) * 0.028;
      ctx.save();
      ctx.translate(w * 0.5, cy);
      ctx.scale(pulse, pulse);
      ctx.translate(-w * 0.5, -cy);
      drawPillButton(ctx, ctaRect, '⛏️ 一镐触发山崩', {
        bg: '#0EA5E9',
        text: '#FFFFFF',
        border: 'rgba(224, 242, 254, 0.95)',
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
