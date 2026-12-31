import { createWallScraperCore } from '../game-core.js?v=20261231w4';

export function createDetail(progress, bridge) {
  const core = createWallScraperCore({ isFeed: false });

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
    restart() {
      core.restart();
    },
    update(dt) {
      core.update(dt);
    },
    pointer(type, pt) {
      core.pointer(type, pt, bridge);
    },
    draw(ctx, w, h) {
      const safe = bridge.getSafeRect();
      core.draw(ctx, w, h, safe, bridge);
    },
    destroy() {
      core.destroy();
    },
  };
}
