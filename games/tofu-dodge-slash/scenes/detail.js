import { drawSoundButton, hitRect } from '../../../shared/canvas-ui.js';
import { createTofuDodgeCore } from '../game-core.js';

export function createDetail(progress, bridge) {
  const core = createTofuDodgeCore({ isFeed: false });
  core.audio.preload();
  if (typeof window !== 'undefined') window.__tofuCore = core;

  let soundBtn = { x: 0, y: 0, w: 38, h: 38 };
  let lastLayout = null;
  let dragId = null;
  let lastX = 0;
  let totalDrag = 0;
  const keys = { left: false, right: false };

  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = true;
    });
    window.addEventListener('keyup', (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = false;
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
      if (keys.left && !keys.right) core.moveByDelta(-2.8 * dt);
      if (keys.right && !keys.left) core.moveByDelta(2.8 * dt);
      core.update(dt, lastLayout);
    },
    pointer(type, pt) {
      if (type === 'pointerdown') {
        core.audio.unlock();
        if (hitRect(pt, soundBtn)) {
          core.audio.toggleMute();
          return;
        }
        const st = core.getState();
        if (st.phase !== 'play') {
          core.triggerTap(pt, lastLayout);
          return;
        }
        core.triggerTap(pt, lastLayout);
        dragId = pt.id ?? 0;
        lastX = pt.x;
        totalDrag = 0;
        return;
      }
      if (type === 'pointermove' && dragId !== null && (pt.id ?? 0) === dragId) {
        const dx = pt.x - lastX;
        lastX = pt.x;
        totalDrag += Math.abs(dx);
        const halfW = lastLayout?.boardHW || 150;
        core.moveByDelta((dx / halfW) * 1.18);
        return;
      }
      if ((type === 'pointerup' || type === 'pointercancel') && dragId !== null && (pt.id ?? 0) === dragId) {
        // Quick tap without dragging smoothly shifts Tofu toward tapped lane!
        if (totalDrag < 8 && lastLayout && core.getState().phase === 'play') {
          const laneU = (pt.x - lastLayout.w * 0.5) / Math.max(80, lastLayout.boardHW);
          core.setTargetLane(laneU);
        }
        dragId = null;
      }
    },
    draw(ctx, w, h) {
      computeRects();
      const safe = bridge.getSafeRect();
      lastLayout = core.draw(ctx, w, h, safe, { btnCy: safe.bottom - 54 });
      drawSoundButton(ctx, soundBtn.x + 19, soundBtn.y + 19, core.audio.isMuted());
    },
    restart() { core.reset(); },
    cancel() { dragId = null; keys.left = false; keys.right = false; },
  };
}
