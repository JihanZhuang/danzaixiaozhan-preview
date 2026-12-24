import { createAudio } from '../../../shared/audio.js';
import {
  createJuice,
  drawBadge,
  drawPillButton,
  hitRect,
} from '../../../shared/canvas-ui.js';
import { createFortuneEggyStage } from '../fortune-eggy-3d.js';

const FEED_LUCKY_WORDS = ['福气+88!', '水逆退散!', '欧气翻倍!', '逢考必过!', '桃花朵朵!', '暴击×2!'];

export function createFeed(progress, bridge) {
  const audio = progress.audio || (progress.audio = createAudio());
  const stage = createFortuneEggyStage(0, { enableAuraLayer: true });
  const juice = createJuice();

  let t = 0;
  let taps = 0;
  let ctaRect = { x: 0, y: 0, w: 244, h: 64 };

  return {
    playable() { return true; },
    layout(w, h) {
      stage.resize(w, h);
      const safeW = bridge.getSymSafeWidth(h * 0.78, 20);
      const bw = Math.min(268, Math.max(176, safeW - 14));
      ctaRect = { x: w / 2 - bw / 2, y: h * 0.77, w: bw, h: 64 };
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
      const word = FEED_LUCKY_WORDS[taps % FEED_LUCKY_WORDS.length];

      if (res.phase === 'aura_burst') {
        audio.play('win', 0.8);
        audio.play('firework', 0.75);
        juice.floatText(pt.x, pt.y - 32, '🎊 破丹开出上上签!', '#FFD43B', 26);
      } else if (res.phase === 'shell_to_aura' || res.phase === 'aura_charge') {
        audio.play('combo', 0.75, 1.05);
        juice.ring(pt.x, pt.y, 78, '#38BDF8');
        juice.floatText(pt.x, pt.y - 26, '🔮 欧气聚丹暴击!', '#7DD3FC', 24);
      } else if (res.cracked > 0) {
        audio.play('crack', 0.78, 1.0);
        audio.play('coin', 0.62, 1.05);
        juice.ring(pt.x, pt.y, 76, '#FFD43B');
        juice.floatText(pt.x, pt.y - 26, `🪙 ${word}`, '#FFD43B', 24);
      } else {
        if (stage.getLayerPhase() === 'opened' && taps > 6) {
          stage.wrapNewEgg();
          audio.play('pop', 0.72);
        } else {
          audio.play('squish', 0.75);
        }
        juice.ring(pt.x, pt.y, 68, '#FFF3BF');
        juice.floatText(pt.x, pt.y - 24, `✨ ${word}`, '#FFF3BF', 23);
      }
    },
    drawHUD(ctx, w, h) {
      const safe = bridge.getSafeRect();

      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 30px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      ctx.lineWidth = 7;
      ctx.strokeStyle = 'rgba(58,5,11,0.92)';
      ctx.strokeText('敲财神金蛋 3D', w / 2, safe.top + 30);
      ctx.fillStyle = '#FFD43B';
      ctx.fillText('敲财神金蛋 3D', w / 2, safe.top + 30);

      drawBadge(ctx, w / 2, safe.top + 68, '🔮 三层破壳聚欧气 · 摇神签接福袋雨!', {
        bg: 'rgba(58,5,11,0.68)',
        color: '#FFF3BF',
        border: '#FFD43B',
        fontSize: 13.5,
        h: 28,
      });

      drawBadge(ctx, w / 2, ctaRect.y - 22, '👆 点金蛋试敲宝壳 · 进完整版摇本命神签!', {
        bg: 'rgba(58,5,11,0.78)',
        color: '#FFF3BF',
        border: 'rgba(255,212,59,0.55)',
        fontSize: 13,
        h: 26,
      });

      const pulse = 1 + Math.sin(t * 5.2) * 0.032;
      ctx.translate(w / 2, ctaRect.y + ctaRect.h / 2);
      ctx.scale(pulse, pulse);
      ctx.translate(-w / 2, -(ctaRect.y + ctaRect.h / 2));
      drawPillButton(ctx, ctaRect, '敲金蛋摇本命神签!', {
        bg: '#FFD43B',
        bgBottom: '#F59E0B',
        text: '#5A0812',
        border: '#FFF3BF',
        fontSize: 21,
        icon: '🧧',
      });
      ctx.restore();

      juice.draw(ctx);
    },
    cancel() {},
  };
}
