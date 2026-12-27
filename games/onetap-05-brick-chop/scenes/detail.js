import {
  drawBadge, drawPillButton, drawSoundButton, hitRect, fillFittedText,
} from '../../../shared/canvas-ui.js';
import { createBrickChopCore } from '../game-core.js';

export function createDetail(progress, bridge) {
  const core = createBrickChopCore({ isFeed: false });
  core.audio.preload();

  let soundBtn = { x: 0, y: 0, w: 38, h: 38 };
  let actionBtn = { x: 0, y: 0, w: 244, h: 52 };
  let lastLayout = null;

  function computeRects(w, h) {
    const safe = bridge.getSafeRect();
    soundBtn = { x: safe.right - 42, y: safe.top + 4, w: 38, h: 38 };
    const bw = Math.min(252, w - 44);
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
        baseY: safe.bottom - 146,
      });

      const hudY = safe.top + 22;
      drawBadge(ctx, safe.left + 74, hudY, `🏆最高 ${st.bestMountains} 座山`, {
        bg: 'rgba(15, 23, 42, 0.92)',
        color: '#FEF08A',
        border: '#F59E0B',
        fontSize: 12,
        h: 28,
        padX: 10,
      });
      if (st.heavenClears > 0) {
        drawBadge(ctx, w * 0.5 + 24, hudY, `⚡ 开天 ${st.heavenClears} 次`, {
          bg: 'rgba(120, 53, 15, 0.92)',
          color: '#FEF08A',
          border: '#FACC15',
          fontSize: 12,
          h: 28,
          padX: 10,
        });
      }
      drawSoundButton(ctx, soundBtn.x + 19, soundBtn.y + 19, core.audio.isMuted());

      if (st.phase === 'aim') {
        drawPillButton(ctx, actionBtn, '⚔️ 点一下 · 挥刀劈山！', {
          bg1: '#D97706',
          bg2: '#9A3412',
          border: '#FEF08A',
          color: '#FFFFFF',
          fontSize: 17,
        });
      } else if (st.phase === 'result' && st.phaseT >= 0.42) {
        drawPillButton(ctx, actionBtn, '🏔️ 再劈下一重仙山！', {
          bg1: '#059669',
          bg2: '#047857',
          border: '#FEF08A',
          color: '#FFFFFF',
          fontSize: 16.5,
        });
      } else {
        fillFittedText(ctx, '⚡ 剑气贯山裂谷中……', w * 0.5, actionBtn.y + 26, w - 36, 15, {
          weight: 900,
          color: '#FEF08A',
        });
      }
    },
    restart() { core.reset(); },
    cancel() {},
  };
}
