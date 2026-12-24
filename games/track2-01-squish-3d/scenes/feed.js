import * as THREE from 'three';
import { createAudio } from '../../../shared/audio.js';
import { createJuice, drawBadge, drawPillButton, hitRect } from '../../../shared/canvas-ui.js';
import { createEggyStage, EVO_FORMS } from '../eggy3d.js';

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
      const safe = bridge.getSafeRect();
      const safeW = bridge.getSymSafeWidth(h * 0.78, 22);
      const bw = Math.min(262, Math.max(182, safeW - 18));
      ctaRect = { x: w / 2 - bw / 2, y: h * 0.74, w: bw, h: 62 };
      stage.resize(w, h, {
        topPx: safe.top + 98,
        bottomPx: Math.max(130, h - ctaRect.y + 28),
      });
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
      // Single-tap direct 3D silicone poke + preview step through 6 evolution forms!
      taps++;
      progress.squishes = (progress.squishes || 0) + 1;
      const nextStage = (taps % EVO_FORMS.length) + 1;
      const spec = stage.setEvoStage(nextStage);
      const res = stage.raycastBody(pt.ndcX, pt.ndcY);
      const localPt = res.hit ? res.localPt : new THREE.Vector3((pt.ndcX || 0) * 0.7, (pt.ndcY || 0) * 0.7, 1.0);
      stage.pokeAt(localPt, 0.44);
      audio.play(taps % 2 === 0 ? 'giggle' : 'squish', 0.80, stage.voicePitch);
      if (nextStage === 6) audio.play('coin', 0.65, 1.15);
      juice.burst(pt.x, pt.y, 16, [spec.accent, '#FFD43B', '#FFFFFF', '#4CC9F0']);
      juice.ring(pt.x, pt.y, 74, spec.accent);
      juice.floatText(pt.x, pt.y - 28, `${spec.icon} Lv.${spec.stage} ${spec.name}!`, '#FFF59D', 22);
    },
    drawHUD(ctx, width, height) {
      const safe = bridge.getSafeRect();
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      // Title
      ctx.font = '900 26px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      ctx.lineWidth = 7;
      ctx.strokeStyle = 'rgba(15,23,42,0.75)';
      ctx.strokeText('直接捏蛋仔 3D：从小捏到巨无霸', width / 2, safe.top + 34, width - 28);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText('直接捏蛋仔 3D：从小捏到巨无霸', width / 2, safe.top + 34, width - 28);

      drawBadge(ctx, width / 2, safe.top + 76, '从小蛋一路狂捏进化6阶巨无霸!', {
        bg: 'rgba(15,23,42,0.62)', color: '#FFD43B', fontSize: 14.5, h: 31, padX: 14,
      });

      // Subtle prompt above CTA
      const curForm = stage.currentForm;
      ctx.fillStyle = 'rgba(15,23,42,0.72)';
      ctx.font = '800 14.5px "PingFang SC", system-ui, sans-serif';
      ctx.fillText(`👆 点蛋仔试捏 (${curForm.icon} Lv.${curForm.stage}) · 进小站解锁全形态`, width / 2, ctaRect.y - 20, width - 28);

      const pulse = 1 + Math.sin(t * 5.2) * 0.035;
      ctx.translate(width / 2, ctaRect.y + ctaRect.h / 2);
      ctx.scale(pulse, pulse);
      ctx.translate(-width / 2, -(ctaRect.y + ctaRect.h / 2));
      drawPillButton(ctx, ctaRect, '开捏进化!', {
        icon: '🫧', bg: '#FFD43B', bgBottom: '#F59E0B', text: '#1E1B4B', fontSize: 23,
      });
      ctx.restore();

      juice.draw(ctx);
    },
    cancel() {},
  };
}
