import { createHeavenGateCore } from '../game-core.js?v=20261230q';

export function createDetail(progress, bridge) {
  const core = createHeavenGateCore({ isFeed: false });
  let lastLayout = null;
  core.audio.preload();

  return {
    playable() { return true; },
    layout() {},
    activate() {
      core.activate();
    },
    deactivate() {
      core.deactivate();
    },
    pause() {
      core.pause();
    },
    resume() {
      core.resume();
    },
    restart() {
      core.restartAll();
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
      lastLayout = core.draw(ctx, w, h, safe, {});
    },
    cancel() {
      core.pause();
    },
    destroy() {
      core.destroy();
    },
  };
}
