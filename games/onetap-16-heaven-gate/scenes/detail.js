import { createHeavenGateCore } from '../game-core.js';

export function createDetail(progress, bridge) {
  const core = createHeavenGateCore({ isFeed: false });
  let lastLayout = null;
  let lastSafe = null;
  core.audio.preload();

  const onMessage = (ev) => {
    if (ev?.data?.type === 'restart-game') {
      core.restartAll();
    }
  };
  window.addEventListener('message', onMessage);

  return {
    playable() { return true; },
    layout(w, h) {
      lastSafe = bridge.getSafeRect();
    },
    update(dt) {
      core.update(dt, lastLayout);
    },
    pointer(type, pt) {
      if (type !== 'pointerdown') return;
      core.onPointerDown(pt, lastLayout);
    },
    draw(ctx, w, h) {
      const safe = bridge.getSafeRect();
      lastSafe = safe;
      lastLayout = core.draw(ctx, w, h, safe, {});
    },
    cancel() {
      window.removeEventListener('message', onMessage);
    },
  };
}
