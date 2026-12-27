import {
  drawBadge, drawPillButton, drawSoundButton, hitRect, fillFittedText,
} from '../../../shared/canvas-ui.js';
import { createJadeCutCore, formatYuan } from '../game-core.js';

export function createDetail(progress, bridge) {
  const core = createJadeCutCore({ isFeed: false });
  core.audio.preload();

  let soundBtn = { x: 0, y: 0, w: 38, h: 38 };
  let nextBtn = { x: 0, y: 0, w: 236, h: 52 };
  let lastLayout = null;

  function computeRects(w, h) {
    const safe = bridge.getSafeRect();
    soundBtn = { x: safe.right - 42, y: safe.top + 4, w: 38, h: 38 };
    const bw = Math.min(248, w - 44);
    nextBtn = { x: (w - bw) * 0.5, y: safe.bottom - 62, w: bw, h: 52 };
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
      core.triggerTap(pt.x, pt.y);
    },
    draw(ctx, w, h) {
      computeRects(w, h);
      const safe = bridge.getSafeRect();
      const st = core.getState();

      lastLayout = core.draw(ctx, w, h, safe, {
        stoneCy: safe.top + (safe.bottom - safe.top) * 0.44,
      });

      // Top HUD: Net Worth + Best Single Cut
      const hudY = safe.top + 22;
      drawBadge(ctx, safe.left + 74, hudY, `💰身家 ${formatYuan(st.netWorth)}`, {
        bg: 'rgba(15, 23, 42, 0.90)',
        color: st.netWorth >= 100000 ? '#FEF08A' : '#FCA5A5',
        border: st.netWorth >= 100000 ? '#F59E0B' : '#EF4444',
        fontSize: 12.2,
        h: 28,
        padX: 10,
      });
      if (st.bestVal > 0) {
        drawBadge(ctx, w * 0.5 + 24, hudY, `🏆最高 ${formatYuan(st.bestVal)}`, {
          bg: 'rgba(6, 78, 59, 0.90)',
          color: '#A7F3D0',
          border: '#34D399',
          fontSize: 11.8,
          h: 28,
          padX: 10,
        });
      } else {
        drawBadge(ctx, w * 0.5 + 24, hudY, `第 ${st.roundNum} 块毛料`, {
          bg: 'rgba(28, 25, 23, 0.88)',
          color: '#E7E5E4',
          border: 'rgba(255,255,255,0.2)',
          fontSize: 11.8,
          h: 28,
          padX: 10,
        });
      }
      drawSoundButton(ctx, soundBtn.x + 19, soundBtn.y + 19, core.audio.isMuted());

      // Bottom action button (1-tap cut OR instant next stone!)
      if (st.phase === 'aim') {
        drawPillButton(ctx, nextBtn, '⚡ 点一下 · 立刻下刀切开！', {
          bg1: '#EF4444',
          bg2: '#B91C1C',
          border: '#FEF08A',
          color: '#FFFFFF',
          fontSize: 16.5,
        });
      } else if (st.phase === 'reveal' && st.phaseT >= 0.45) {
        drawPillButton(ctx, nextBtn, '🪨 再切下一块毛料！', {
          bg1: '#10B981',
          bg2: '#047857',
          border: '#FEF08A',
          color: '#FFFFFF',
          fontSize: 16.5,
        });
      } else {
        fillFittedText(ctx, st.phase === 'cutting' ? '锯片高速切割中…' : '正在掰开原石…', w * 0.5, nextBtn.y + 26, w - 40, 15, {
          weight: 900,
          color: '#FDE68A',
        });
      }
    },
    restart() { core.reset(); },
    cancel() {},
  };
}
