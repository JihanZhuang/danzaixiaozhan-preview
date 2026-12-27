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
        stackBotY: safe.bottom - 128,
      });

      const hudY = safe.top + 22;
      drawBadge(ctx, safe.left + 74, hudY, `🏆最高 ${st.bestBroken} 块`, {
        bg: 'rgba(153, 27, 27, 0.92)',
        color: '#FEF08A',
        border: '#F59E0B',
        fontSize: 12,
        h: 28,
        padX: 10,
      });
      if (st.fullClears > 0) {
        drawBadge(ctx, w * 0.5 + 24, hudY, `⚡ 全穿 ${st.fullClears} 次`, {
          bg: 'rgba(15, 23, 42, 0.92)',
          color: '#FEF08A',
          border: '#FACC15',
          fontSize: 12,
          h: 28,
          padX: 10,
        });
      }
      drawSoundButton(ctx, soundBtn.x + 19, soundBtn.y + 19, core.audio.isMuted());

      if (st.phase === 'aim') {
        drawPillButton(ctx, actionBtn, '💥 点一下 · 全力一掌劈下！', {
          bg1: '#DC2626',
          bg2: '#991B1B',
          border: '#FEF08A',
          color: '#FFFFFF',
          fontSize: 16.5,
        });
      } else if (st.phase === 'result' && st.phaseT >= 0.42) {
        drawPillButton(ctx, actionBtn, '🧱 换一摞更硬的再来！', {
          bg1: '#059669',
          bg2: '#047857',
          border: '#FEF08A',
          color: '#FFFFFF',
          fontSize: 16.5,
        });
      } else {
        fillFittedText(ctx, '💥 掌风贯透中……', w * 0.5, actionBtn.y + 26, w - 36, 15, {
          weight: 900,
          color: '#991B1B',
        });
      }
    },
    restart() { core.reset(); },
    cancel() {},
  };
}
