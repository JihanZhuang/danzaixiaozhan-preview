import {
  drawBadge, drawPillButton, drawSoundButton, hitRect, fillFittedText,
} from '../../../shared/canvas-ui.js';
import { createSoulmateCore } from '../game-core.js';

export function createDetail(progress, bridge) {
  const core = createSoulmateCore({ isFeed: false });
  core.audio.preload();

  let soundBtn = { x: 0, y: 0, w: 38, h: 38 };
  let actionBtn = { x: 0, y: 0, w: 272, h: 54 };
  let lastLayout = null;

  function computeRects(w, h) {
    const safe = bridge.getSafeRect();
    soundBtn = { x: safe.right - 42, y: safe.top + 4, w: 38, h: 38 };
    const bw = Math.min(282, w - 34);
    actionBtn = { x: (w - bw) * 0.5, y: safe.bottom - 58, w: bw, h: 52 };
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
        topContentY: safe.top + 52,
        bottomLimitY: actionBtn.y - 8,
      });

      const hudY = safe.top + 22;
      drawBadge(ctx, safe.left + 84, hudY, `🧧 领证图鉴 ${st.unlockedCount}/${st.totalCount}`, {
        bg: 'rgba(185, 28, 28, 0.92)',
        color: '#FEF08A',
        border: '#FACC15',
        fontSize: 12.2,
        h: 28,
        padX: 11,
      });
      drawSoundButton(ctx, soundBtn.x + 19, soundBtn.y + 19, core.audio.isMuted());

      if (st.phase === 'flash') {
        drawPillButton(ctx, actionBtn, '🧧 点一下 · 当场盖章领结婚证！', {
          bg1: '#DC2626',
          bg2: '#991B1B',
          border: '#FEF08A',
          color: '#FFFFFF',
          fontSize: 16.5,
        });
      } else if (st.phase === 'result' && st.phaseT >= 0.35) {
        drawPillButton(ctx, actionBtn, '⚡ 不服气？撕掉重领一张！', {
          bg1: '#F59E0B',
          bg2: '#EA580C',
          border: '#FEF08A',
          color: '#FFFFFF',
          fontSize: 16.5,
        });
      } else {
        fillFittedText(ctx, '📸 正在核验红线……打印红本结婚证！', w * 0.5, actionBtn.y + 26, w - 30, 14.5, {
          weight: 900,
          color: '#B91C1C',
        });
      }
    },
    restart() { core.reset(); },
    cancel() {},
  };
}
