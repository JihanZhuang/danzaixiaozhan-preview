import { createAudio } from '../../../shared/audio.js';
import { createAssetBank } from '../../../shared/assets.js';
import {
  roundRectPath, hitRect, drawSprite, drawPillButton,
  drawBadge, drawFeedFingerCue, drawFeedTrialBar, createJuice,
} from '../../../shared/canvas-ui.js';

const MERGE_TIERS = [
  { lv: 1, name: '蛋小黄', r: 28, ring: '#FACC15', cat: 'eggies', id: 'yellow_pose' },
  { lv: 2, name: '蛋小粉', r: 35, ring: '#F472B6', cat: 'eggies', id: 'pink_pose' },
  { lv: 3, name: '爆破大师', r: 43, ring: '#38BDF8', cat: 'survivors', id: 'bomber' },
  { lv: 4, name: '疯象王', r: 54, ring: '#C084FC', cat: 'hunters', id: 'elephant' },
];

function drawMergeOrb(ctx, img, x, y, r, ringColor, jiggle = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1 + jiggle, 1 - jiggle * 0.85);
  const g = ctx.createRadialGradient(-r * 0.3, -r * 0.35, 3, 0, 0, r);
  g.addColorStop(0, 'rgba(255, 255, 255, 0.52)');
  g.addColorStop(0.7, 'rgba(30, 27, 75, 0.45)');
  g.addColorStop(1, ringColor);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2.4; ctx.stroke();
  drawSprite(ctx, img, 0, 2, r * 1.58, r * 1.58);
  ctx.restore();
}

export function createFeed(progress, bridge) {
  const audio = progress.audio || (progress.audio = createAudio('../../shared/sfx/'));
  const assets = progress.assets || (progress.assets = createAssetBank('../../shared/assets/'));
  const juice = createJuice();
  assets.preload([
    ['eggies', 'yellow_pose'], ['eggies', 'pink_pose'], ['eggies', 'blue_pose'],
    ['survivors', 'doctor'], ['survivors', 'bomber'], ['hunters', 'elephant'],
  ]);

  let t = 0, taps = 0, tierIdx = 0, dropP = -1, jiggle = 0;
  let ctaRect = { x: 75, y: 520, w: 240, h: 60 };

  return {
    playable() { return true; },
    layout(w, h) {
      const safe = bridge.getSafeRect();
      const ctaY = Math.min(safe.bottom - 68, h * 0.74);
      const safeW = bridge.getSymSafeWidth(ctaY + 31, 20);
      const bw = Math.min(264, Math.max(180, safeW - 12));
      ctaRect = { x: w * 0.5 - bw * 0.5, y: ctaY, w: bw, h: 60 };
    },
    update(dt) {
      t += dt;
      jiggle = Math.max(0, jiggle - dt * 3.6);
      if (dropP >= 0) {
        dropP += dt * 5.8;
        if (dropP >= 1) {
          dropP = -1;
          tierIdx = taps > 3 ? (taps % 3) + 1 : Math.min(MERGE_TIERS.length - 1, tierIdx + 1);
          jiggle = 0.24;
          audio.playCombo('combo', taps, 0.82);
          if (MERGE_TIERS[tierIdx].lv === 4) audio.play('coin', 0.72, 1.12);
        }
      }
      juice.update(dt);
    },
    pointer(type, pt) {
      if (type !== 'pointerdown') return;
      audio.unlock();
      if (hitRect(pt, ctaRect)) { audio.play('win', 0.68); bridge.enterDetail(); return; }
      if (dropP >= 0) tierIdx = Math.min(MERGE_TIERS.length - 1, tierIdx + 1);
      taps++;
      progress.feedTaps = taps;
      dropP = 0;
      const nextLv = Math.min(4, taps <= 3 ? taps + 1 : (taps % 3) + 2);
      const nextSpec = MERGE_TIERS[nextLv - 1];
      audio.play('pop', 0.80, 1.06);
      juice.punch(7, 0, 1, 0.018);
      juice.burst(pt.x, pt.y, 16, [nextSpec.ring, '#FFD43B', '#FFFFFF', '#38BDF8']);
      juice.ring(pt.x, pt.y, 86, nextSpec.ring);
      const msg = nextLv === 4 ? '🍉 合出巨型疯象王 Lv.MAX!' : `✨ 合成进阶 Lv.${nextLv} ${nextSpec.name}!`;
      juice.floatText(pt.x, pt.y - 24, msg, '#FEF08A', 23);
    },
    draw(ctx, w, h) {
      const safe = bridge.getSafeRect();
      const cx = w * 0.5;
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#0F172A'); grad.addColorStop(0.55, '#1E1B4B'); grad.addColorStop(1, '#171136');
      ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);

      const boxTop = safe.top + 128, boxBot = ctaRect.y - 46;
      const rightSafe = bridge.getRightSafeX((boxTop + boxBot) * 0.5, 16);
      const stageCx = Math.min(cx, (20 + rightSafe) * 0.5);
      const boxW = Math.min(252, rightSafe - 24), boxX = stageCx - boxW * 0.5;

      ctx.save();
      juice.applyShake(ctx, w, h);
      ctx.fillStyle = 'rgba(30, 41, 59, 0.52)';
      roundRectPath(ctx, boxX, boxTop, boxW, Math.max(190, boxBot - boxTop), 20);
      ctx.fill(); ctx.strokeStyle = 'rgba(125, 211, 252, 0.72)'; ctx.lineWidth = 3; ctx.stroke();

      ctx.strokeStyle = 'rgba(251, 113, 133, 0.55)'; ctx.lineWidth = 1.8; ctx.setLineDash([7, 6]);
      ctx.beginPath(); ctx.moveTo(boxX + 12, boxTop + 44); ctx.lineTo(boxX + boxW - 12, boxTop + 44); ctx.stroke();
      ctx.setLineDash([]);

      const cur = MERGE_TIERS[tierIdx];
      const previewX = stageCx + Math.sin(t * 2.4) * 14, previewY = boxTop + 20;
      const targetY = boxBot - cur.r - 10;

      ctx.strokeStyle = 'rgba(253, 224, 71, 0.45)'; ctx.lineWidth = 2; ctx.setLineDash([5, 5]);
      ctx.beginPath(); ctx.moveTo(previewX, previewY + 18); ctx.lineTo(previewX, targetY - cur.r); ctx.stroke();
      ctx.setLineDash([]);

      const dropY = dropP >= 0 ? previewY + (targetY - previewY) * dropP : previewY;
      const dropX = dropP >= 0 ? previewX + (stageCx - previewX) * dropP : previewX;
      drawMergeOrb(ctx, assets.get(cur.cat, cur.id), dropX, dropY, Math.min(26, cur.r * 0.82), cur.ring, 0);

      const jig = Math.sin(jiggle * Math.PI * 3) * jiggle + Math.sin(t * 4.2) * 0.03;
      drawMergeOrb(ctx, assets.get('eggies', 'blue_pose'), boxX + 42, boxBot - 34, 27, '#38BDF8', -jig * 0.6);
      drawMergeOrb(ctx, assets.get('survivors', 'doctor'), boxX + boxW - 42, boxBot - 36, 29, '#34D399', -jig * 0.6);
      drawMergeOrb(ctx, assets.get(cur.cat, cur.id), stageCx, targetY, cur.r, cur.ring, jig);
      if (taps === 0) drawFeedFingerCue(ctx, stageCx, targetY - 6, t, '点一下落球合成');
      ctx.restore();

      ctx.save();
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '900 28px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(15, 23, 42, 0.90)';
      ctx.strokeText('惊魂夜 24 蛋：Q弹合合乐', cx, safe.top + 32, w - 24);
      ctx.fillStyle = '#FFFFFF'; ctx.fillText('惊魂夜 24 蛋：Q弹合合乐', cx, safe.top + 32, w - 24);

      drawBadge(ctx, cx, safe.top + 72, '🍉 一路合出巨型疯象王! 点一下试合大蛋仔', {
        bg: 'rgba(15, 23, 42, 0.84)', color: '#FFD43B', border: 'rgba(255, 212, 59, 0.58)',
        fontSize: 13.5, h: 31, maxWidth: bridge.getSymSafeWidth(safe.top + 72, 14),
      });
      drawFeedTrialBar(ctx, cx, ctaRect.y - 20, taps, 3, {
        idleText: '👆 点玻璃罐落球试合成', progressPrefix: '🍉 合成进阶',
        doneText: '👑 疯象王已解锁! 点下方爽合24角色', maxWidth: Math.min(268, bridge.getSymSafeWidth(ctaRect.y - 20, 16)),
      });

      const pulse = 1 + Math.sin(t * 5.2) * 0.028;
      ctx.translate(cx, ctaRect.y + ctaRect.h * 0.5); ctx.scale(pulse, pulse); ctx.translate(-cx, -(ctaRect.y + ctaRect.h * 0.5));
      drawPillButton(ctx, ctaRect, '进场爽合大蛋 ▶', { bg: '#FFD43B', bgBottom: '#F59E0B', text: '#111827', fontSize: 21, shimmer: t });
      ctx.restore();
      juice.draw(ctx);
    },
    cancel() {},
  };
}
