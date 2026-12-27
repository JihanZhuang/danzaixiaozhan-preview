import { drawPillButton, drawFeedFingerCue, fillFittedText, hitRect } from '../../../shared/canvas-ui.js';
import { createBrickChopCore } from '../game-core.js';

export function createFeed(progress, bridge) {
  const core = createBrickChopCore({ isFeed: true });
  let t = 0;
  let ctaRect = { x: 0, y: 0, w: 224, h: 52 };
  let lastLayout = null;
  setTimeout(() => core.audio.preload(), 180);

  return {
    playable() { return true; },
    layout(w, h) {
      const safe = bridge.getSafeRect();
      const ctaY = safe.bottom - 56;
      const bw = Math.min(248, bridge.getSymSafeWidth(ctaY + 26, 20));
      ctaRect = { x: (w - bw) * 0.5, y: ctaY, w: bw, h: 52 };
    },
    update(dt) {
      t += dt;
      core.update(dt, lastLayout);
    },
    pointer(type, pt) {
      if (type !== 'pointerdown') return;
      core.audio.unlock();
      if (hitRect(pt, ctaRect)) {
        core.audio.play('base:click', 0.6, 1.1);
        bridge.enterDetail();
        return;
      }
      core.triggerTap();
    },
    draw(ctx, w, h) {
      const safe = bridge.getSafeRect();
      const cx = w * 0.5;
      const st = core.getState();

      lastLayout = core.draw(ctx, w, h, safe, {
        baseY: safe.bottom - 144,
      });

      fillFittedText(ctx, '一刀劈山：劈开几座?', cx, safe.top + 30, w - 32, 27, {
        weight: 900,
        color: '#FEF08A',
        strokeColor: '#0F172A',
        strokeWidth: 5,
      });

      if (st.phase === 'aim' && lastLayout) {
        drawFeedFingerCue(ctx, lastLayout.cx, lastLayout.baseY - 70, t, '蓄满剑气 · 点一下劈山!', {
          accent: '#F59E0B',
        });
      }

      drawPillButton(ctx, ctaRect, st.phase === 'result' ? '⚔️ 挑战一刀连劈 12 座神山' : '⚔️ 拔刀开劈！看劈几座山', {
        bg1: '#D97706',
        bg2: '#9A3412',
        border: '#FEF08A',
        color: '#FFFFFF',
        fontSize: 16,
      });
    },
    cancel() {},
  };
}
