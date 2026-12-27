import { drawSoundButton, hitRect } from '../../../shared/canvas-ui.js';
import { createPourFullCore } from '../game-core.js';

export function createDetail(progress, bridge) {
  const core = createPourFullCore({ isFeed: false });
  core.audio.preload();

  let soundBtn = { x: 0, y: 0, w: 38, h: 38 };
  let lastLayout = null;

  function computeRects(w, h) {
    const safe = bridge.getSafeRect();
    soundBtn = { x: safe.right - 42, y: safe.top + 4, w: 38, h: 38 };
  }

  return {
    playable() { return true; },
    layout(w, h) { computeRects(w, h); },
    update(dt) { core.update(dt, lastLayout); },
    pointer(type, pt) {
      if (type !== 'pointerdown') return;
      core.audio.unlock();
      if (hitRect(pt, soundBtn)) {
        core.audio.toggleMute();
        return;
      }
      core.triggerTap();
    },
    draw(ctx, w, h) {
      computeRects(w, h);
      const safe = bridge.getSafeRect();
      lastLayout = core.draw(ctx, w, h, safe, {
        glassBotY: safe.bottom - 114,
        btnCy: safe.bottom - 52,
      });
      drawSoundButton(ctx, soundBtn.x + 19, soundBtn.y + 19, core.audio.isMuted());
    },
    restart() { core.reset(); },
    cancel() {},
  };
}
