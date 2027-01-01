import { createRocketBoostCore } from '../game-core.js?v=20261231r6';

export function createFeed(progress, bridge) {
  const core = createRocketBoostCore({ isFeed: true });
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
