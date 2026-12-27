import { drawPillButton, drawFeedFingerCue, fillFittedText, hitRect } from '../../../shared/canvas-ui.js';
import { createPourFullCore } from '../game-core.js';

export function createFeed(progress, bridge) {
  const core = createPourFullCore({ isFeed: true });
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
        glassBotY: safe.bottom - 122,
      });

      fillFittedText(ctx, '一滴别撒 99.9%', cx, safe.top + 28, w - 32, 30, {
        weight: 900,
        color: '#9A3412',
        strokeColor: '#FFFFFF',
        strokeWidth: 5,
      });

      if (st.phase === 'pouring' && lastLayout) {
        drawFeedFingerCue(ctx, cx, lastLayout.rimY + 130, t, '点一下立刻关阀!', {
          accent: '#EA580C',
        });
      }

      drawPillButton(ctx, ctaRect, st.phase === 'result' ? '🍺 挑战 99.9% 满杯大师' : '🍺 挑战不洒一滴满杯', {
        bg1: '#EA580C',
        bg2: '#C2410C',
        border: '#FEF08A',
        color: '#FFFFFF',
        fontSize: 16,
      });
    },
    cancel() {},
  };
}
