import { drawSoundButton, hitRect } from '../../../shared/canvas-ui.js';
import { createFireworksBloomCore } from '../game-core.js';

export function createDetail(progress, bridge) {
  const core = createFireworksBloomCore({ isFeed: false });
  core.audio.preload();
  if (typeof window !== 'undefined') window.__fireworkCore = core;

  let soundBtn = { x: 0, y: 0, w: 38, h: 38 };
  let lastLayout = null;

  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        core.triggerTap(null, lastLayout);
      }
    });
  }

  function computeRects() {
    const safe = bridge.getSafeRect();
    soundBtn = { x: safe.right - 42, y: safe.top + 4, w: 38, h: 38 };
  }

  return {
    playable() { return true; },
    layout() { computeRects(); },
    update(dt) {
      core.update(dt, lastLayout);
    },
    pointer(type, pt) {
      if (type !== 'pointerdown') return;
      core.audio.unlock();
      const st = core.getState();
      if (!st.posterMode && !st.galleryOpen && hitRect(pt, soundBtn)) {
        core.audio.toggleMute();
        return;
      }
      core.triggerTap(pt, lastLayout);
    },
    draw(ctx, w, h) {
      computeRects();
      const safe = bridge.getSafeRect();
      lastLayout = core.draw(ctx, w, h, safe, { btnCy: safe.bottom - 38 });
      const st = core.getState();
      if (!st.posterMode && !st.galleryOpen) {
        drawSoundButton(ctx, soundBtn.x + 19, soundBtn.y + 19, core.audio.isMuted());
      }
    },
    restart() { core.reset(); },
    cancel() {},
  };
}
