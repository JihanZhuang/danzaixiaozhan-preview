import {
  drawBadge, drawPillButton, drawSoundButton, hitRect, fillFittedText, roundRectPath,
} from '../../../shared/canvas-ui.js';
import { createSoulmateCore, FILTER_MODES } from '../game-core.js';

export function createDetail(progress, bridge) {
  const core = createSoulmateCore({ isFeed: false });
  core.audio.preload();

  let soundBtn = { x: 0, y: 0, w: 38, h: 38 };
  let actionBtn = { x: 0, y: 0, w: 256, h: 52 };
  let filterRects = [];
  let lastLayout = null;

  function computeRects(w, h) {
    const safe = bridge.getSafeRect();
    soundBtn = { x: safe.right - 42, y: safe.top + 4, w: 38, h: 38 };
    const bw = Math.min(268, w - 40);
    actionBtn = { x: (w - bw) * 0.5, y: safe.bottom - 58, w: bw, h: 52 };

    // 3 gender filter pills neatly across a single row below HUD
    const rowW = Math.min(344, w - 28);
    const gap = 8;
    const pillW = (rowW - gap * 2) / 3;
    const pillY = safe.top + 44;
    const startX = (w - rowW) * 0.5;
    filterRects = FILTER_MODES.map((m, idx) => ({
      id: m.id,
      label: m.label,
      x: startX + idx * (pillW + gap),
      y: pillY,
      w: pillW,
      h: 32,
    }));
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
      for (const fr of filterRects) {
        if (hitRect(pt, fr)) {
          core.setMode(fr.id);
          return;
        }
      }
      core.triggerTap(lastLayout);
    },
    draw(ctx, w, h) {
      computeRects(w, h);
      const safe = bridge.getSafeRect();
      const st = core.getState();

      lastLayout = core.draw(ctx, w, h, safe, {
        topContentY: safe.top + 92,
        bottomLimitY: actionBtn.y - 10,
      });

      // Top HUD: collection progress + sound button
      const hudY = safe.top + 22;
      drawBadge(ctx, safe.left + 80, hudY, `💘 良缘图鉴 ${st.unlockedCount}/${st.totalCount}`, {
        bg: 'rgba(157, 23, 77, 0.90)',
        color: '#FFF1F2',
        border: '#F472B6',
        fontSize: 12,
        h: 28,
        padX: 11,
      });
      drawSoundButton(ctx, soundBtn.x + 19, soundBtn.y + 19, core.audio.isMuted());

      // Gender filter pills
      for (const fr of filterRects) {
        const active = st.mode === fr.id;
        ctx.save();
        roundRectPath(ctx, fr.x, fr.y, fr.w, fr.h, 16);
        if (active) {
          const g = ctx.createLinearGradient(fr.x, fr.y, fr.x + fr.w, fr.y + fr.h);
          g.addColorStop(0, '#EC4899');
          g.addColorStop(1, '#E11D48');
          ctx.fillStyle = g;
          ctx.fill();
          ctx.strokeStyle = '#FEF08A';
          ctx.lineWidth = 1.8;
          ctx.stroke();
        } else {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(244, 114, 182, 0.45)';
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }
        fillFittedText(ctx, fr.label, fr.x + fr.w * 0.5, fr.y + fr.h * 0.5, fr.w - 10, 12, {
          weight: 900,
          color: active ? '#FFFFFF' : '#9D174D',
        });
        ctx.restore();
      }

      // Bottom action button
      if (st.phase === 'flash') {
        drawPillButton(ctx, actionBtn, '💘 点一下 · 锁定命中伴侣！', {
          bg1: '#EC4899',
          bg2: '#BE123C',
          border: '#FEF08A',
          color: '#FFFFFF',
          fontSize: 17,
        });
      } else if (st.phase === 'result' && st.phaseT >= 0.35) {
        drawPillButton(ctx, actionBtn, '⚡ 不服？再闪一次重选！', {
          bg1: '#F59E0B',
          bg2: '#EA580C',
          border: '#FEF08A',
          color: '#FFFFFF',
          fontSize: 16.5,
        });
      } else {
        fillFittedText(ctx, '📸 咔嚓定格中……命中注定是谁?!', w * 0.5, actionBtn.y + 26, w - 36, 14.5, {
          weight: 900,
          color: '#BE123C',
        });
      }
    },
    restart() { core.reset(); },
    cancel() {},
  };
}
