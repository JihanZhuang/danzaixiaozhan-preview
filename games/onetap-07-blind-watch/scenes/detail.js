import {
  drawBadge, drawPillButton, drawSoundButton, hitRect,
} from '../../../shared/canvas-ui.js';
import { createBlindWatchCore } from '../game-core.js';

export function createDetail(progress, bridge) {
  const core = createBlindWatchCore({ isFeed: false });
  core.audio.preload();

  let soundBtn = { x: 0, y: 0, w: 38, h: 38 };
  let actionBtn = { x: 0, y: 0, w: 244, h: 54 };
  let lastLayout = null;

  function computeRects(w, h) {
    const safe = bridge.getSafeRect();
    soundBtn = { x: safe.right - 42, y: safe.top + 4, w: 38, h: 38 };
    const bw = Math.min(252, w - 44);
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
        dialCy: safe.top + (safe.bottom - safe.top) * 0.42,
      });

      const hudY = safe.top + 22;
      drawBadge(ctx, safe.left + 80, hudY, st.bestErr !== null ? `🏆最准误差 ${st.bestErr.toFixed(2)}s` : `第 ${st.roundNum} 轮`, {
        bg: '#0F172A',
        color: '#FEF08A',
        border: '#334155',
        fontSize: 12,
        h: 28,
        padX: 10,
      });
      drawSoundButton(ctx, soundBtn.x + 19, soundBtn.y + 19, core.audio.isMuted());

      if (st.phase === 'running') {
        drawPillButton(ctx, actionBtn, `✋ 点一下 · 拍停在 ${st.challenge.target.toFixed(2)} 秒！`, {
          bg1: '#DC2626',
          bg2: '#991B1B',
          border: '#FEF08A',
          color: '#FFFFFF',
          fontSize: 16.5,
        });
      } else if (st.phase === 'result' && st.phaseT >= 0.38) {
        drawPillButton(ctx, actionBtn, '⏱️ 下一轮！挑战更高精度', {
          bg1: '#0F172A',
          bg2: '#1E293B',
          border: '#34D399',
          color: '#FFFFFF',
          fontSize: 16.5,
        });
      }
    },
    restart() { core.reset(); },
    cancel() {},
  };
}
