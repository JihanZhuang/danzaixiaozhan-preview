import { createAudio } from '../../../shared/audio.js';
import {
  createJuice,
  drawBadge,
  drawPillButton,
  hitRect,
} from '../../../shared/canvas-ui.js';
import { createFortuneEggyStage } from '../fortune-eggy-3d.js';

export function createFeed(progress, bridge) {
  const audio = progress.audio || (progress.audio = createAudio());
  const stage = createFortuneEggyStage(0);
  const juice = createJuice();

  let t = 0;
  let taps = 0;
  let ctaRect = { x: 0, y: 0, w: 240, h: 64 };

  return {
    playable() { return true; },
    layout(w, h) {
      stage.resize(w, h);
      const safeW = bridge.getSymSafeWidth(h * 0.76, 20);
      const bw = Math.min(266, Math.max(176, safeW - 14));
      ctaRect = { x: w / 2 - bw / 2, y: h * 0.73, w: bw, h: 64 };
    },
    update(dt) {
      t += dt;
      stage.update(dt, true);
      juice.update(dt);
    },
    render3D(renderer) {
      renderer.render(stage.scene, stage.camera);
    },
    pointer(type, pt) {
      if (type !== 'pointerdown') return;
      audio.unlock();
      if (hitRect(pt, ctaRect)) {
        audio.play('firework', 0.75);
        bridge.enterDetail();
        return;
      }
      taps++;
      progress.squishes = (progress.squishes || 0) + 1;
      const res = stage.hitInteract(pt.ndcX, pt.ndcY, false);
      if (res.shatteredAll) {
        audio.play('win', 0.8);
        audio.play('firework', 0.75);
        juice.floatText(pt.x, pt.y - 36, '🎊 爆出财神蛋!', '#FFD43B', 28);
        // After a brief beat in feed, auto re-wrap if user taps again
      } else if (res.cracked > 0) {
        audio.play('crack', 0.78, 0.95 + (taps % 5) * 0.08);
        audio.play('coin', 0.6, 1.05);
        juice.ring(pt.x, pt.y, 76, '#FFD43B');
        juice.floatText(pt.x, pt.y - 26, '咔嚓! 🪙', '#FFD43B', 25);
      } else {
        if (stage.getIntactCount() === 0 && taps > 3) {
          stage.wrapNewEgg();
          audio.play('pop', 0.72);
        } else {
          audio.play('squish', 0.75);
        }
        juice.ring(pt.x, pt.y, 68, '#FFF3BF');
        juice.floatText(pt.x, pt.y - 24, '超Q弹!', '#FFF3BF', 24);
      }
    },
    drawHUD(ctx, w, h) {
      const safe = bridge.getSafeRect();

      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 31px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      ctx.lineWidth = 7;
      ctx.strokeStyle = 'rgba(58,5,11,0.92)';
      ctx.strokeText('敲财神蛋仔 3D', w / 2, safe.top + 34);
      ctx.fillStyle = '#FFD43B';
      ctx.fillText('敲财神蛋仔 3D', w / 2, safe.top + 34);

      drawBadge(ctx, w / 2, safe.top + 76, '🪙 3D脆皮金壳 · 咔嚓爆金币领好运签', {
        bg: 'rgba(58,5,11,0.62)',
        color: '#FFF3BF',
        border: '#FFD43B',
        fontSize: 14,
        h: 30,
      });

      ctx.fillStyle = '#FFF3BF';
      ctx.font = '800 15px "PingFang SC", system-ui, sans-serif';
      ctx.fillText('👆 点一下金蛋试敲一块脆皮金壳!', w / 2, ctaRect.y - 20);

      const pulse = 1 + Math.sin(t * 5.2) * 0.032;
      ctx.translate(w / 2, ctaRect.y + ctaRect.h / 2);
      ctx.scale(pulse, pulse);
      ctx.translate(-w / 2, -(ctaRect.y + ctaRect.h / 2));
      drawPillButton(ctx, ctaRect, '敲开金蛋领好运!', {
        bg: '#FFD43B',
        bgBottom: '#F59E0B',
        text: '#5A0812',
        border: '#FFF3BF',
        fontSize: 22,
        icon: '🧧',
      });
      ctx.restore();

      juice.draw(ctx);
    },
    cancel() {},
  };
}
