import {
  drawBadge, drawPillButton, drawSoundButton, hitRect, fillFittedText,
} from '../../../shared/canvas-ui.js';
import { createNeonPlinkoCore } from '../game-core.js';

export function createDetail(progress, bridge) {
  const core = createNeonPlinkoCore({ isFeed: false });
  core.audio.preload();

  let soundBtn = { x: 0, y: 0, w: 38, h: 38 };
  let actionBtn = { x: 0, y: 0, w: 244, h: 52 };

  function computeRects(w, h) {
    const safe = bridge.getSafeRect();
    soundBtn = { x: safe.right - 42, y: safe.top + 4, w: 38, h: 38 };
    const bw = Math.min(252, w - 44);
    actionBtn = { x: (w - bw) * 0.5, y: safe.bottom - 58, w: bw, h: 52 };
  }

  return {
    playable() { return true; },
    layout(w, h) { computeRects(w, h); },
    update(dt) { core.update(dt); },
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

      core.draw(ctx, w, h, safe, {
        boardTopY: safe.top + 48,
      });

      const hudY = safe.top + 20;
      drawBadge(ctx, safe.left + 76, hudY, `🪙筹码 ${st.totalCoins.toLocaleString('en-US')}`, {
        bg: 'rgba(15, 23, 42, 0.92)',
        color: '#FEF08A',
        border: '#F59E0B',
        fontSize: 12,
        h: 28,
        padX: 10,
      });
      if (st.bestHit > 0) {
        drawBadge(ctx, w * 0.5 + 24, hudY, `🏆最高 +${st.bestHit.toLocaleString('en-US')}`, {
          bg: 'rgba(88, 28, 135, 0.92)',
          color: '#F3E8FF',
          border: '#C084FC',
          fontSize: 11.8,
          h: 28,
          padX: 10,
        });
      }
      drawSoundButton(ctx, soundBtn.x + 19, soundBtn.y + 19, core.audio.isMuted());

      if (st.phase === 'aim') {
        drawPillButton(ctx, actionBtn, '⚡ 点一下 · 释放钢珠冲 1000x！', {
          bg1: '#7C3AED',
          bg2: '#4F46E5',
          border: '#FEF08A',
          color: '#FFFFFF',
          fontSize: 16,
        });
      } else if (st.phase === 'result' && st.phaseT >= 0.42) {
        drawPillButton(ctx, actionBtn, '🎱 再丢一颗！冲进中间王座', {
          bg1: '#059669',
          bg2: '#047857',
          border: '#FEF08A',
          color: '#FFFFFF',
          fontSize: 16.5,
        });
      } else {
        fillFittedText(ctx, '✨ 弹跳中……千万别拐进边角归零！', w * 0.5, actionBtn.y + 26, w - 36, 14.2, {
          weight: 900,
          color: '#67E8F9',
        });
      }
    },
    restart() { core.reset(); },
    cancel() {},
  };
}
