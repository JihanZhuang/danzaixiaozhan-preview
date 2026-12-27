import { drawPillButton, drawFeedFingerCue, fillFittedText, hitRect } from '../../../shared/canvas-ui.js';
import { createBlindWatchCore } from '../game-core.js';

export function createFeed(progress, bridge) {
  const core = createBlindWatchCore({ isFeed: true });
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
        dialCy: safe.top + (safe.bottom - safe.top) * 0.45,
      });

      fillFittedText(ctx, '隐身秒表：盲拍 5.00s', cx, safe.top + 30, w - 32, 26, {
        weight: 900,
        color: '#0F172A',
        strokeColor: '#FFFFFF',
        strokeWidth: 4,
      });

      if (st.phase === 'running' && lastLayout) {
        drawFeedFingerCue(ctx, cx, lastLayout.dialCy + lastLayout.dialR + 46, t, '默数到 5.00s 点一下拍停!', {
          accent: '#DC2626',
        });
      }

      drawPillButton(ctx, ctaRect, st.phase === 'result' ? '⏱️ 测测你的全网生物钟排名' : '⏱️ 开始 5.00 秒盲拍测试', {
        bg1: '#0F172A',
        bg2: '#334155',
        border: '#EF4444',
        color: '#FFFFFF',
        fontSize: 16,
      });
    },
    cancel() {},
  };
}
