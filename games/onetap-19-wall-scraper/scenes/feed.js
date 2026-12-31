import { createWallScraperCore } from '../game-core.js?v=20261231w3';

/**
 * Feed 场景：直接可玩！
 * - 玩家无需跳转详情页，直接在 Feed 内轻点或横划即可实时刮墙灰、揭晓概率藏宝、无限叠加身价与见好就收晒战报。
 * - 同时在顶部安全区提供轻量化「全屏畅玩」入口，不打断主刮墙体验。
 */
export function createFeed(progress, bridge) {
  const core = createWallScraperCore({ isFeed: true });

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
