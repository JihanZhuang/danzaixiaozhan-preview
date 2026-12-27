import {
  drawBadge, drawPillButton, drawSoundButton, hitRect, fillFittedText,
} from '../../../shared/canvas-ui.js';
import { createSupercarBrakeCore } from '../game-core.js';

export function createDetail(progress, bridge) {
  const core = createSupercarBrakeCore({ isFeed: false });
  core.audio.preload();

  let soundBtn = { x: 0, y: 0, w: 38, h: 38 };
  let actionBtn = { x: 0, y: 0, w: 256, h: 54 };
  let lastLayout = null;

  function computeRects(w, h) {
    const safe = bridge.getSafeRect();
    soundBtn = { x: safe.right - 42, y: safe.top + 4, w: 38, h: 38 };
    const bw = Math.min(266, w - 40);
    actionBtn = { x: (w - bw) * 0.5, y: safe.bottom - 62, w: bw, h: 54 };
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

      lastLayout = core.draw(ctx, w, h, safe);

      const hudY = safe.top + 22;
      drawBadge(
        ctx,
        safe.left + 82,
        hudY,
        st.bestOverhang !== null ? `🏆最大悬空 ${st.bestOverhang}%` : `第 ${st.roundNum} 趟盲盒车`,
        {
          bg: 'rgba(15, 23, 42, 0.90)',
          color: '#FEF08A',
          border: '#F59E0B',
          fontSize: 12,
          h: 28,
          padX: 10,
        },
      );
      if (st.streak > 0) {
        drawBadge(ctx, w * 0.5 + 32, hudY, `🔥 连稳 ${st.streak} 次`, {
          bg: 'rgba(6, 78, 59, 0.90)',
          color: '#A7F3D0',
          border: '#34D399',
          fontSize: 12,
          h: 28,
          padX: 10,
        });
      }
      drawSoundButton(ctx, soundBtn.x + 19, soundBtn.y + 19, core.audio.isMuted());

      if (st.phase === 'driving') {
        drawPillButton(ctx, actionBtn, '🛑 点一下 · 崖边踩死刹车！', {
          bg1: '#EF4444',
          bg2: '#B91C1C',
          border: '#FEF08A',
          color: '#FFFFFF',
          fontSize: 16.5,
        });
      } else if (st.phase === 'result' && st.phaseT >= 0.42) {
        drawPillButton(ctx, actionBtn, '🎲 换下一台离谱车冲悬崖！', {
          bg1: '#10B981',
          bg2: '#047857',
          border: '#FEF08A',
          color: '#FFFFFF',
          fontSize: 16,
        });
      } else {
        const msg = st.phase === 'teeter'
          ? '💓 嘎吱嘎吱……悬崖跷跷板摇晃中！稳住啊！'
          : st.phase === 'falling'
            ? '🪂 救命啊！！连人带货飞下万丈深渊啦！'
            : st.phase === 'result'
              ? '📏 正在结算悬空极限纪录……'
              : '🔥 轮胎冒烟抱死！重心疯狂往前冲！';
        fillFittedText(ctx, msg, w * 0.5, actionBtn.y + 27, w - 32, 14.2, {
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
