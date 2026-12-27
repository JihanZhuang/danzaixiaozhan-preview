import {
  drawBadge, drawPillButton, drawSoundButton, hitRect, fillFittedText,
} from '../../../shared/canvas-ui.js';
import { createSoulmateCore } from '../game-core.js';

export function createDetail(progress, bridge) {
  const core = createSoulmateCore({ isFeed: false });
  core.audio.preload();

  let soundBtn = { x: 0, y: 0, w: 38, h: 38 };
  let actionBtn = { x: 0, y: 0, w: 268, h: 54 };
  let lastLayout = null;

  function computeRects(w, h) {
    const safe = bridge.getSafeRect();
    soundBtn = { x: safe.right - 42, y: safe.top + 4, w: 38, h: 38 };
    const bw = Math.min(276, w - 36);
    actionBtn = { x: (w - bw) * 0.5, y: safe.bottom - 60, w: bw, h: 54 };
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
      const st = core.getState();

      lastLayout = core.draw(ctx, w, h, safe, {
        topContentY: safe.top + 56,
        bottomLimitY: actionBtn.y - 10,
      });

      // Clean Top HUD: 36-companion collection counter + sound button (pure mixed blind-box, no gender filter tabs!)
      const hudY = safe.top + 22;
      drawBadge(ctx, safe.left + 84, hudY, `💘 良缘图鉴 ${st.unlockedCount}/${st.totalCount}`, {
        bg: 'rgba(157, 23, 77, 0.92)',
        color: '#FFF1F2',
        border: '#F472B6',
        fontSize: 12.2,
        h: 28,
        padX: 11,
      });
      drawSoundButton(ctx, soundBtn.x + 19, soundBtn.y + 19, core.audio.isMuted());

      // Bottom 1-Tap Action Button
      if (st.phase === 'flash') {
        drawPillButton(ctx, actionBtn, '💘 点一下 · 锁定命中伴侣！', {
          bg1: '#EC4899',
          bg2: '#BE123C',
          border: '#FEF08A',
          color: '#FFFFFF',
          fontSize: 17.2,
        });
      } else if (st.phase === 'result' && st.phaseT >= 0.34) {
        drawPillButton(ctx, actionBtn, '⚡ 不服？再闪一次重抽！', {
          bg1: '#F59E0B',
          bg2: '#EA580C',
          border: '#FEF08A',
          color: '#FFFFFF',
          fontSize: 16.8,
        });
      } else {
        fillFittedText(ctx, '📸 咔嚓定格中……是神仙还是大白菜?!', w * 0.5, actionBtn.y + 27, w - 32, 14.5, {
          weight: 900,
          color: '#BE123C',
        });
      }
    },
    restart() { core.reset(); },
    cancel() {},
  };
}
