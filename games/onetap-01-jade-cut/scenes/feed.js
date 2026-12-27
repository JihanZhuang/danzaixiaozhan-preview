import { drawPillButton, drawFeedFingerCue, fillFittedText, hitRect } from '../../../shared/canvas-ui.js';
import { createJadeCutCore } from '../game-core.js';

export function createFeed(progress, bridge) {
  const core = createJadeCutCore({ isFeed: true });
  let t = 0;
  let ctaRect = { x: 0, y: 0, w: 220, h: 52 };
  let lastLayout = null;
  setTimeout(() => core.audio.preload(), 180);

  return {
    playable() { return true; },
    layout(w, h) {
      const safe = bridge.getSafeRect();
      const ctaY = safe.bottom - 56;
      const bw = Math.min(244, bridge.getSymSafeWidth(ctaY + 26, 20));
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
      core.triggerTap(pt.x, pt.y);
    },
    draw(ctx, w, h) {
      const safe = bridge.getSafeRect();
      const cx = w * 0.5;
      const st = core.getState();

      lastLayout = core.draw(ctx, w, h, safe, {
        stoneCy: safe.top + (safe.bottom - safe.top) * 0.44,
      });

      // Top headline
      fillFittedText(ctx, '一刀穷一刀富', cx, safe.top + 32, w - 32, 30, {
        weight: 900,
        color: '#FEF08A',
        strokeColor: '#064E3B',
        strokeWidth: 5,
      });
      fillFittedText(ctx, '观察原石微光 · 点一下看是帝王绿还是砖头料!', cx, safe.top + 60, w - 32, 13, {
        weight: 800,
        color: '#A7F3D0',
      });

      if (st.phase === 'aim' && lastLayout) {
        drawFeedFingerCue(ctx, lastLayout.stoneCx, lastLayout.stoneCy + 10, t, '点一下直接切开!', {
          accent: '#34D399',
        });
      }

      drawPillButton(ctx, ctaRect, st.phase === 'reveal' ? '💎 进赌石坊连切亿万原石' : '💎 进入完整赌石坊', {
        bg1: '#10B981',
        bg2: '#047857',
        border: '#FEF08A',
        color: '#FFFFFF',
        fontSize: 16,
      });
    },
    cancel() {},
  };
}
