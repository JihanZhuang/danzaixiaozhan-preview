import { createAudio } from '../../../shared/audio.js';
import {
  createJuice,
  drawBadge,
  drawCachedBg,
  drawFeedFingerCue,
  drawFeedTrialBar,
  drawPillButton,
  hitRect,
} from '../../../shared/canvas-ui.js';
import { createFortuneEggyStage } from '../fortune-eggy-3d.js';

const FEED_LUCKY_WORDS = ['福气+88!', '水逆退散!', '欧气翻倍!', '逢考必过!', '桃花朵朵!', '鸿运×2!'];

export function createFeed(progress, bridge) {
  const audio = progress.audio || (progress.audio = createAudio());
  const stage = createFortuneEggyStage(0, { enableAuraLayer: true });
  const juice = createJuice();

  // Pre-crack half of the golden shell plates with stable 16ms substeps so the glittering red-gold shell & peeking Eggy look crisp!
  const targetCrack = Math.max(1, Math.floor(stage.getTotalChunks() * 0.45));
  for (let i = 0; i < targetCrack; i++) {
    const a = (i / targetCrack) * Math.PI * 2;
    stage.hitInteract(Math.cos(a) * 0.36, Math.sin(a) * 0.36, false);
    stage.update(0.016, false);
  }
  for (let s = 0; s < 60; s++) {
    stage.update(0.016, false);
  }

  let t = 0;
  let taps = 0;
  let ctaRect = { x: 75, y: 520, w: 240, h: 60 };
  let ctaHitRect = { x: 75, y: 506, w: 240, h: 88 };

  return {
    playable() { return true; },
    layout(w, h) {
      const safe = bridge.getSafeRect();
      const ctaY = Math.min(safe.bottom - 76, h * 0.735);
      const safeW = bridge.getSymSafeWidth(ctaY + 31, 20);
      const bw = Math.min(264, Math.max(180, safeW - 12));
      ctaRect = { x: w * 0.5 - bw * 0.5, y: ctaY, w: bw, h: 60 };
      ctaHitRect = { x: ctaRect.x, y: ctaRect.y - 14, w: ctaRect.w, h: 88 };

      stage.resize(w, h);
      stage.camera.position.z *= 1.18;
      stage.camera.position.y = 0.05;
      stage.camera.lookAt(0, -0.14, 0);
      stage.camera.updateProjectionMatrix();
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
      if (hitRect(pt, ctaHitRect)) {
        audio.play('firework', 0.75);
        bridge.enterDetail();
        return;
      }
      taps++;
      progress.feedTaps = taps;
      progress.squishes = (progress.squishes || 0) + 1;

      let res = stage.hitInteract(pt.ndcX, pt.ndcY, false);
      // Guarantee Tap 1 shatters the remaining golden shell plates in one satisfying smash!
      if (taps === 1 && stage.getLayerPhase() === 'shell') {
        let guard = 0;
        while (stage.getLayerPhase() === 'shell' && guard++ < 6) {
          res = stage.hitInteract(0, 0, false);
        }
      } else if (stage.getLayerPhase() === 'aura') {
        for (let k = 0; k < 3 && stage.getLayerPhase() === 'aura'; k++) {
          res = stage.hitInteract(pt.ndcX, pt.ndcY, false);
        }
      }

      const word = FEED_LUCKY_WORDS[taps % FEED_LUCKY_WORDS.length];
      if (res.phase === 'aura_burst') {
        audio.play('win', 0.8);
        audio.play('firework', 0.75);
        juice.ring(pt.x, pt.y, 92, '#FFD43B');
        juice.floatText(pt.x, pt.y - 30, '🎊 破丹开出上上吉签!', '#FFD43B', 25);
      } else if (res.phase === 'shell_to_aura') {
        audio.play('crack', 0.82, 1.04);
        audio.play('coin', 0.72, 1.08);
        juice.ring(pt.x, pt.y, 86, '#FFD43B');
        juice.floatText(pt.x, pt.y - 28, '🪙 一锤破壳! 灵丹现世!', '#FFD43B', 24);
      } else if (res.phase === 'aura_charge') {
        audio.play('combo', 0.78, 1.08);
        juice.ring(pt.x, pt.y, 80, '#38BDF8');
        juice.floatText(pt.x, pt.y - 26, '🔮 欧气聚丹暴击!', '#7DD3FC', 24);
      } else {
        if (stage.getLayerPhase() === 'opened' && taps > 5) {
          stage.wrapNewEgg();
          audio.play('pop', 0.74);
        } else {
          audio.play('squish', 0.76);
        }
        juice.ring(pt.x, pt.y, 70, '#FFF3BF');
        juice.floatText(pt.x, pt.y - 24, `✨ ${word}`, '#FFF3BF', 23);
      }
      juice.burst(pt.x, pt.y, 14, ['#FFD43B', '#FFF3BF', '#38BDF8', '#FF7EB6']);
    },
    drawHUD(ctx, w) {
      const safe = bridge.getSafeRect();
      const cx = w * 0.5;

      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      if (taps === 0) {
        const midY = (safe.top + 96 + ctaRect.y - 34) * 0.5;
        const cueX = Math.min(cx, bridge.getRightSafeX(midY, 44) - 22);
        drawFeedFingerCue(ctx, cueX, midY + 8, t, '点我一锤破壳');
      }

      ctx.font = '900 30px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      ctx.lineWidth = 7;
      ctx.strokeStyle = 'rgba(58, 5, 11, 0.92)';
      ctx.strokeText('敲财神金蛋 3D', cx, safe.top + 32, w - 24);
      ctx.fillStyle = '#FFD43B';
      ctx.fillText('敲财神金蛋 3D', cx, safe.top + 32, w - 24);

      drawBadge(ctx, cx, safe.top + 72, '🪙 差1锤敲碎赤金宝壳! 集齐六小只财神激活神力', {
        bg: 'rgba(58, 5, 11, 0.82)',
        color: '#FFF3BF',
        border: '#FFD43B',
        fontSize: 13.5,
        h: 31,
        maxWidth: bridge.getSymSafeWidth(safe.top + 72, 14),
      });

      drawFeedTrialBar(ctx, cx, ctaRect.y - 20, taps, 3, {
        idleText: '👆 点金蛋一锤敲碎赤金宝壳',
        progressPrefix: '🪙 破壳聚气',
        doneText: '🎊 财神真身已现! 点下方摇本命吉签',
        maxWidth: Math.min(268, bridge.getSymSafeWidth(ctaRect.y - 20, 16)),
      });

      const pulse = 1 + Math.sin(t * 5.2) * 0.028;
      ctx.translate(cx, ctaRect.y + ctaRect.h * 0.5);
      ctx.scale(pulse, pulse);
      ctx.translate(-cx, -(ctaRect.y + ctaRect.h * 0.5));
      drawPillButton(ctx, ctaRect, '一锤破壳摇神签 ▶', {
        bg: '#FFD43B',
        bgBottom: '#F59E0B',
        text: '#5A0812',
        border: '#FFF3BF',
        fontSize: 21,
        icon: '🪙',
        shimmer: t,
      });
      ctx.restore();

      juice.draw(ctx);
    },
    cancel() {},
  };
}
