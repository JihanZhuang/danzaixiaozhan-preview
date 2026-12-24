import * as THREE from 'three';
import { createAudio } from '../../../shared/audio.js';
import {
  createJuice,
  drawBadge,
  drawFeedFingerCue,
  drawFeedTrialBar,
  drawPillButton,
  hitRect,
} from '../../../shared/canvas-ui.js';
import { createEggyStage } from '../eggy3d.js';

const PREVIEW_EVO_SEQ = [5, 6, 4, 2, 3, 6];

export function createFeed(progress, bridge) {
  const audio = progress.audio || (progress.audio = createAudio('../../shared/sfx/'));
  const stage = createEggyStage(progress.selectedEggy || 'yellow');
  stage.setEvoStage(3);
  const juice = createJuice();

  let w = 390;
  let h = 844;
  let t = 0;
  let taps = 0;
  let ctaRect = { x: 75, y: 520, w: 240, h: 60 };

  return {
    playable() { return true; },
    layout(width, height) {
      w = width;
      h = height;
      const safe = bridge.getSafeRect();
      const ctaY = Math.min(safe.bottom - 68, h * 0.74);
      const safeW = bridge.getSymSafeWidth(ctaY + 31, 20);
      const bw = Math.min(264, Math.max(180, safeW - 12));
      ctaRect = { x: w * 0.5 - bw * 0.5, y: ctaY, w: bw, h: 60 };
      stage.resize(w, h, {
        topPx: safe.top + 96,
        bottomPx: Math.max(138, h - ctaRect.y + 34),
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
        audio.play('win', 0.68);
        bridge.enterDetail();
        return;
      }
      // Single-tap direct 3D silicone poke + 2-tap fast-track to Lv.6 Giant King!
      const nextStage = PREVIEW_EVO_SEQ[taps % PREVIEW_EVO_SEQ.length];
      taps++;
      progress.feedTaps = taps;
      progress.squishes = (progress.squishes || 0) + 1;
      const spec = stage.setEvoStage(nextStage);
      const res = stage.raycastBody(pt.ndcX, pt.ndcY);
      const localPt = res.hit ? res.localPt : new THREE.Vector3((pt.ndcX || 0) * 0.7, (pt.ndcY || 0) * 0.7, 1.0);
      stage.pokeAt(localPt, 0.46);
      audio.play(taps % 2 === 0 ? 'giggle' : 'squish', 0.82, stage.voicePitch);
      if (nextStage === 6) {
        audio.play('coin', 0.72, 1.15);
        audio.play('combo', 0.68, 1.12);
      }
      juice.burst(pt.x, pt.y, 16, [spec.accent, '#FFD43B', '#FFFFFF', '#4CC9F0']);
      juice.ring(pt.x, pt.y, 78, spec.accent);
      const label = nextStage === 6
        ? '👑 进化巨无霸皇! Q弹暴击!'
        : `${spec.icon} Lv.${spec.stage} ${spec.name}!`;
      juice.floatText(pt.x, pt.y - 28, label, '#FFF59D', 22);
    },
    drawHUD(ctx, width) {
      const safe = bridge.getSafeRect();
      const cx = width * 0.5;
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      if (taps === 0) {
        const stageMidY = (safe.top + 96 + ctaRect.y - 34) * 0.5;
        const cueX = Math.min(cx, bridge.getRightSafeX(stageMidY, 44) - 24);
        drawFeedFingerCue(ctx, cueX, stageMidY + 12, t, '点我狂捏进化');
      }

      // Title
      ctx.font = '900 26px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      ctx.lineWidth = 7;
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.82)';
      ctx.strokeText('直接捏蛋仔 3D：从小捏到巨无霸', cx, safe.top + 32, width - 24);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText('直接捏蛋仔 3D：从小捏到巨无霸', cx, safe.top + 32, width - 24);

      drawBadge(ctx, cx, safe.top + 72, '🫧 再点2下直接进化巨无霸! 6阶Q弹形态随便捏', {
        bg: 'rgba(15, 23, 42, 0.80)',
        color: '#FFD43B',
        border: 'rgba(255, 212, 59, 0.55)',
        fontSize: 13.5,
        h: 31,
        maxWidth: bridge.getSymSafeWidth(safe.top + 72, 14),
      });

      drawFeedTrialBar(ctx, cx, ctaRect.y - 20, taps, 3, {
        idleText: '👆 点3D蛋仔试捏进化',
        progressPrefix: '🫧 Q弹进化',
        doneText: '👑 巨无霸已觉醒! 点下方解锁全形态',
        maxWidth: Math.min(268, bridge.getSymSafeWidth(ctaRect.y - 20, 16)),
      });

      const pulse = 1 + Math.sin(t * 5.2) * 0.028;
      ctx.translate(cx, ctaRect.y + ctaRect.h * 0.5);
      ctx.scale(pulse, pulse);
      ctx.translate(-cx, -(ctaRect.y + ctaRect.h * 0.5));
      drawPillButton(ctx, ctaRect, '开捏6阶巨无霸 ▶', {
        icon: '🫧',
        bg: '#FFD43B',
        bgBottom: '#F59E0B',
        text: '#1E1B4B',
        fontSize: 21,
        shimmer: t,
      });
      ctx.restore();

      juice.draw(ctx);
    },
    cancel() {},
  };
}
