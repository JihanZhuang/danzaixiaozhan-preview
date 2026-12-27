import {
  drawBadge, drawPillButton, drawSoundButton, hitRect, fillFittedText,
} from '../../../shared/canvas-ui.js';
import { createBrickChopCore } from '../game-core.js';

export function createDetail(progress, bridge) {
  const core = createBrickChopCore({ isFeed: false });
  core.audio.preload();

  let soundBtn = { x: 0, y: 0, w: 38, h: 38 };
  let actionBtn = { x: 0, y: 0, w: 264, h: 54 };
  let lastLayout = null;

  function computeRects(w, h) {
    const safe = bridge.getSafeRect();
    soundBtn = { x: safe.right - 42, y: safe.top + 4, w: 38, h: 38 };
    const bw = Math.min(272, w - 38);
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
        baseY: safe.bottom - 148,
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
      if (st.moonSplits > 0) {
        drawBadge(ctx, w * 0.5 + 24, hudY, `🌙 劈月 ${st.moonSplits} 次`, {
          bg: 'rgba(67, 56, 202, 0.92)',
          color: '#FEF08A',
          border: '#FACC15',
          fontSize: 12,
          h: 28,
          padX: 10,
        });
      }
      drawSoundButton(ctx, soundBtn.x + 19, soundBtn.y + 19, core.audio.isMuted());

      if (st.phase === 'aim') {
        drawPillButton(ctx, actionBtn, '⚔️ 金环重合 · 一刀劈山海！', {
          bg1: '#F59E0B',
          bg2: '#B45309',
          border: '#FEF08A',
          color: '#FFFFFF',
          fontSize: 16.5,
        });
      } else if (st.phase === 'result' && st.phaseT >= 0.45) {
        drawPillButton(ctx, actionBtn, '🌙 再劈一刀！冲 12 座劈月球！', {
          bg1: '#059669',
          bg2: '#047857',
          border: '#FEF08A',
          color: '#FFFFFF',
          fontSize: 16,
        });
      } else {
        fillFittedText(ctx, '⚡ 剑气贯破云海！山腹藏着什么奇观?!', w * 0.5, actionBtn.y + 26, w - 32, 14.5, {
          weight: 900,
          color: '#FEF08A',
          strokeColor: '#0F172A',
          strokeWidth: 3.5,
        });
      }
    },
    restart() { core.reset(); },
    cancel() {},
  };
}
