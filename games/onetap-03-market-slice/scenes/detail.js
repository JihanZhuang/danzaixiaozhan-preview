import {
  drawBadge, drawPillButton, drawSoundButton, hitRect, fillFittedText,
} from '../../../shared/canvas-ui.js';
import { createMarketSliceCore } from '../game-core.js';

export function createDetail(progress, bridge) {
  const core = createMarketSliceCore({ isFeed: false });
  core.audio.preload();

  let soundBtn = { x: 0, y: 0, w: 38, h: 38 };
  let actionBtn = { x: 0, y: 0, w: 244, h: 52 };
  let lastLayout = null;

  function computeRects(w, h) {
    const safe = bridge.getSafeRect();
    soundBtn = { x: safe.right - 42, y: safe.top + 4, w: 38, h: 38 };
    const bw = Math.min(252, w - 44);
    actionBtn = { x: (w - bw) * 0.5, y: safe.bottom - 60, w: bw, h: 52 };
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
        scaleY: safe.top + 56,
        boardCy: safe.top + (safe.bottom - safe.top) * 0.54,
      });

      const hudY = safe.top + 22;
      drawBadge(ctx, safe.left + 74, hudY, st.bestErr !== null ? `🏆最准误差 ${st.bestErr}g` : `第 ${st.roundNum} 刀`, {
        bg: 'rgba(120, 53, 15, 0.92)',
        color: '#FEF08A',
        border: '#F59E0B',
        fontSize: 12,
        h: 28,
        padX: 10,
      });
      if (st.freeMeals > 0) {
        drawBadge(ctx, w * 0.5 + 24, hudY, `🥩 白嫖 ${st.freeMeals} 次`, {
          bg: 'rgba(6, 78, 59, 0.92)',
          color: '#A7F3D0',
          border: '#34D399',
          fontSize: 12,
          h: 28,
          padX: 10,
        });
      }
      drawSoundButton(ctx, soundBtn.x + 19, soundBtn.y + 19, core.audio.isMuted());

      if (st.phase === 'aim') {
        drawPillButton(ctx, actionBtn, '🔪 点一下 · 手起刀落！', {
          bg1: '#DC2626',
          bg2: '#991B1B',
          border: '#FEF08A',
          color: '#FFFFFF',
          fontSize: 17,
        });
      } else if (st.phase === 'result' && st.phaseT >= 0.42) {
        drawPillButton(ctx, actionBtn, '🥩 切下一道狠货！', {
          bg1: '#059669',
          bg2: '#047857',
          border: '#FEF08A',
          color: '#FFFFFF',
          fontSize: 16.5,
        });
      } else {
        fillFittedText(ctx, '⚖️ 电子秤跳字中……能不能正好一斤?!', w * 0.5, actionBtn.y + 26, w - 36, 14.5, {
          weight: 900,
          color: '#991B1B',
        });
      }
    },
    restart() { core.reset(); },
    cancel() {},
  };
}
