import { drawSoundButton, hitRect } from '../../../shared/canvas-ui.js';
import { createLaserCorridorCore } from '../game-core.js';

export function createDetail(progress, bridge) {
  const core = createLaserCorridorCore({ isFeed: false });
  core.audio.preload();
  if (typeof window !== 'undefined') window.__laserCore = core;

  let soundBtn = { x: 0, y: 0, w: 38, h: 38 };
  let lastLayout = null;
  let activeId = null;

  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', (e) => {
      if (e.key === '1') core.applyQuickPose('crouch');
      if (e.key === '2') core.applyQuickPose('prone');
      if (e.key === '3') core.applyQuickPose('split');
      if (e.key === '4') core.applyQuickPose('wall');
      if (e.key === 'c' || e.key === 'C') core.cycleSkin();
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        core.triggerInstantSweep();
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
      if (type === 'pointerdown') {
        core.audio.unlock();
        if (hitRect(pt, soundBtn)) {
          core.audio.toggleMute();
          return;
        }
        activeId = pt.id ?? 0;
        core.onPointerDown(pt, lastLayout);
        return;
      }
      if (type === 'pointermove' && activeId !== null && (pt.id ?? 0) === activeId) {
        core.onPointerMove(pt, lastLayout);
        return;
      }
      if ((type === 'pointerup' || type === 'pointercancel') && activeId !== null && (pt.id ?? 0) === activeId) {
        activeId = null;
        core.onPointerUp();
      }
    },
    draw(ctx, w, h) {
      computeRects();
      const safe = bridge.getSafeRect();
      lastLayout = core.draw(ctx, w, h, safe, { btnCy: safe.bottom - 56 });
      drawSoundButton(ctx, soundBtn.x + 19, soundBtn.y + 19, core.audio.isMuted());
    },
    restart() { core.reset(); },
    cancel() { activeId = null; core.onPointerUp(); },
  };
}
