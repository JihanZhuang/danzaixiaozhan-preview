import { drawPillButton, drawFeedFingerCue, fillFittedText, hitRect } from '../../../shared/canvas-ui.js';
import { createSupercarBrakeCore } from '../game-core.js';

export function createFeed(progress, bridge) {
  const core = createSupercarBrakeCore({ isFeed: true });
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
        targetRearY: safe.top + 248,
      });

      fillFittedText(ctx, '别撞豪车 0.1mm', cx, safe.top + 28, w - 32, 29, {
        weight: 900,
        color: '#FEF08A',
        strokeColor: '#7F1D1D',
        strokeWidth: 5,
      });

      if (st.phase === 'driving') {
        drawFeedFingerCue(ctx, cx, safe.bottom - 132, t, '点一下紧急踩死刹车!', {
          accent: '#EF4444',
        });
      }

      drawPillButton(ctx, ctaRect, st.phase === 'result' ? '🏎️ 挑战 0.1mm 极限急刹榜' : '🏎️ 开始 0.1mm 急刹挑战', {
        bg1: '#EF4444',
        bg2: '#B91C1C',
        border: '#FEF08A',
        color: '#FFFFFF',
        fontSize: 16,
      });
    },
    cancel() {},
  };
}
