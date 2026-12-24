import * as THREE from 'three';
import { createAudio } from '../../../shared/audio.js';
import { createJuice, drawBadge, drawPillButton, hitRect } from '../../../shared/canvas-ui.js';
import { createEggyStage } from '../eggy3d.js';

export function createFeed(progress, bridge) {
  const audio = progress.audio || (progress.audio = createAudio('../../shared/sfx/'));
  const stage = createEggyStage(progress.selectedEggy || 'yellow');
  const juice = createJuice();

  let w = 390, h = 844;
  let t = 0;
  let taps = 0;
  let ctaRect = { x: 0, y: 0, w: 220, h: 64 };

  return {
    layout(width, height) {
      w = width;
      h = height;
      stage.resize(w, h);
      const safeW = bridge.getSymSafeWidth(h * 0.78, 22);
      const bw = Math.min(256, Math.max(176, safeW - 18));
      ctaRect = { x: w / 2 - bw / 2, y: h * 0.74, w: bw, h: 64 };
    },
    update(dt) {
      t += dt;
      stage.update(dt);
      juice.update(dt);
    },
    render3D(renderer) {
      stage.render(renderer);
    },
    pointer(type, pt) {
      if (type !== 'pointerdown') return;
      audio.unlock();
      if (hitRect(pt, ctaRect)) {
        audio.play('win', 0.65);
        bridge.enterDetail();
        return;
      }
      // Single-tap direct 3D silicone poke in Feed!
      taps++;
      progress.squishes = (progress.squishes || 0) + 1;
      const res = stage.raycastBody(pt.ndcX, pt.ndcY);
      const localPt = res.hit ? res.localPt : new THREE.Vector3((pt.ndcX || 0) * 0.8, (pt.ndcY || 0) * 0.8, 1.0);
      stage.pokeAt(localPt, 0.44);
      audio.play(taps % 2 === 0 ? 'squish' : 'pop', 0.78, 0.94 + (taps % 5) * 0.06);
      juice.burst(pt.x, pt.y, 14, ['#FFD43B', '#FF7EB6', '#FFFFFF', '#4CC9F0']);
      juice.ring(pt.x, pt.y, 68, '#FFFFFF');
      const labels = ['好Q弹!', '咕叽~', '软乎乎!', '点下方狂捏!'];
      juice.floatText(pt.x, pt.y - 26, labels[Math.min(labels.length - 1, taps - 1)], '#FFF59D', 24);
    },
    drawHUD(ctx, width, height) {
      const safe = bridge.getSafeRect();
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      // Title
      ctx.font = '900 32px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      ctx.lineWidth = 7;
      ctx.strokeStyle = 'rgba(15,23,42,0.72)';
      ctx.strokeText('直接捏蛋仔 3D', width / 2, safe.top + 36);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText('直接捏蛋仔 3D', width / 2, safe.top + 36);

      drawBadge(ctx, width / 2, safe.top + 80, '真3D软弹 · 戳肚皮/压扁/敲脆皮', {
        bg: 'rgba(15,23,42,0.55)', color: '#FFD43B', fontSize: 15, h: 32,
      });

      // Subtle prompt above CTA
      ctx.fillStyle = 'rgba(15,23,42,0.68)';
      ctx.font = '800 15px "PingFang SC", system-ui, sans-serif';
      ctx.fillText('👆 点一下蛋仔试手感', width / 2, ctaRect.y - 20);

      const pulse = 1 + Math.sin(t * 5.2) * 0.035;
      ctx.translate(width / 2, ctaRect.y + ctaRect.h / 2);
      ctx.scale(pulse, pulse);
      ctx.translate(-width / 2, -(ctaRect.y + ctaRect.h / 2));
      drawPillButton(ctx, ctaRect, '捏爆它!', {
        icon: '🫧', bg: '#FFD43B', bgBottom: '#F59E0B', text: '#1E1B4B', fontSize: 24,
      });
      ctx.restore();

      juice.draw(ctx);
    },
    cancel() {},
  };
}
