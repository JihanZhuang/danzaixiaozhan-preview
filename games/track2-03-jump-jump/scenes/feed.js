import { createAudio } from '../../../shared/audio.js';
import { createAssetBank } from '../../../shared/assets.js';
import {
  roundRectPath, hitRect, drawSprite, drawPillButton,
  drawBadge, drawFeedFingerCue, drawFeedTrialBar, createJuice,
} from '../../../shared/canvas-ui.js';

const BOX_PALETTES = [
  { top: '#FBCFE8', left: '#F472B6', right: '#DB2777', rib: '#FDE047' },
  { top: '#BAE6FD', left: '#38BDF8', right: '#0284C7', rib: '#FFFBEB' },
  { top: '#FEF08A', left: '#FACC15', right: '#CA8A04', rib: '#FB7185' },
  { top: '#DDD6FE', left: '#A78BFA', right: '#7C3AED', rib: '#FDE047' },
];

function drawIsoGiftBox(ctx, cx, cy, rx, ry, h, pal, lit) {
  ctx.save();
  if (lit) {
    ctx.fillStyle = 'rgba(253, 224, 71, 0.28)';
    ctx.beginPath(); ctx.ellipse(cx, cy + 4, rx * 1.18, ry * 1.28, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = pal.left;
  ctx.beginPath(); ctx.moveTo(cx - rx, cy); ctx.lineTo(cx, cy + ry); ctx.lineTo(cx, cy + ry + h); ctx.lineTo(cx - rx, cy + h); ctx.closePath(); ctx.fill();
  ctx.fillStyle = pal.right;
  ctx.beginPath(); ctx.moveTo(cx + rx, cy); ctx.lineTo(cx, cy + ry); ctx.lineTo(cx, cy + ry + h); ctx.lineTo(cx + rx, cy + h); ctx.closePath(); ctx.fill();
  ctx.fillStyle = pal.top;
  ctx.beginPath(); ctx.moveTo(cx, cy - ry); ctx.lineTo(cx + rx, cy); ctx.lineTo(cx, cy + ry); ctx.lineTo(cx - rx, cy); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 1.8; ctx.stroke();

  ctx.strokeStyle = pal.rib; ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx - rx * 0.5, cy - ry * 0.5); ctx.lineTo(cx + rx * 0.5, cy + ry * 0.5);
  ctx.moveTo(cx + rx * 0.5, cy - ry * 0.5); ctx.lineTo(cx - rx * 0.5, cy + ry * 0.5);
  ctx.stroke();

  ctx.strokeStyle = lit ? '#FEF08A' : 'rgba(239, 68, 68, 0.85)'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.ellipse(cx, cy, 17, 9.5, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#FACC15';
  ctx.beginPath(); ctx.ellipse(cx, cy, 7, 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function createFeed(progress, bridge) {
  const audio = progress.audio || (progress.audio = createAudio('../../shared/sfx/'));
  const assets = progress.assets || (progress.assets = createAssetBank('../../shared/assets/'));
  const juice = createJuice();
  assets.preload([['eggies', 'yellow_pose'], ['props', 'prop_headphones']]);

  let t = 0, taps = 0, stepIdx = 0, camStep = 0, jumpP = -1;
  let ctaRect = { x: 75, y: 520, w: 240, h: 60 };

  const boxCoords = (idx, stageCx, baseY, spanX) => ({
    x: stageCx + (idx % 2 === 0 ? -1 : 1) * spanX,
    y: baseY - (idx - camStep) * 74,
  });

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
      if (jumpP >= 0) {
        jumpP += dt * 2.4;
        if (jumpP >= 1) { jumpP = -1; stepIdx++; audio.playCombo('combo', taps, 0.80); }
      }
      camStep += ((stepIdx + (jumpP >= 0 ? jumpP : 0)) - camStep) * Math.min(1, dt * 8);
      juice.update(dt);
    },
    pointer(type, pt) {
      if (type !== 'pointerdown') return;
      audio.unlock();
      if (hitRect(pt, ctaRect)) { audio.play('win', 0.68); bridge.enterDetail(); return; }
      if (jumpP >= 0) { stepIdx++; jumpP = -1; }
      taps++;
      progress.feedTaps = taps;
      jumpP = 0;
      audio.play('jump', 0.80, 1.06);
      juice.punch(6, 0, -1, 0.016);
      juice.burst(pt.x, pt.y, 16, ['#FFD43B', '#FFFBEB', '#F472B6', '#38BDF8']);
      juice.ring(pt.x, pt.y, 78, '#FFD43B');
      const labels = ['🎯 正中靶心 +32!', '✨ 黄金空翻 +64!', '👑 三连靶心觉醒 +128!'];
      juice.floatText(pt.x, pt.y - 24, labels[(taps - 1) % labels.length], '#FEF08A', 23);
    },
    draw(ctx, w, h) {
      const safe = bridge.getSafeRect();
      const cx = w * 0.5;
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#1E1B4B'); grad.addColorStop(0.55, '#4338CA'); grad.addColorStop(1, '#312E81');
      ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);

      const baseY = Math.min(ctaRect.y - 92, safe.top + 318);
      const rightSafe = bridge.getRightSafeX(baseY - 70, 22);
      const stageCx = Math.min(cx, (22 + rightSafe) * 0.5);
      const spanX = Math.min(58, rightSafe - stageCx - 54);

      ctx.save();
      juice.applyShake(ctx, w, h);
      for (let i = stepIdx + 2; i >= Math.max(0, stepIdx - 1); i--) {
        const pos = boxCoords(i, stageCx, baseY, spanX);
        if (pos.y < safe.top + 106 || pos.y > ctaRect.y - 36) continue;
        const lit = i <= stepIdx && taps > 0;
        drawIsoGiftBox(ctx, pos.x, pos.y, 52, 26, 30, BOX_PALETTES[i % BOX_PALETTES.length], lit);
        if (i % 2 === 1) {
          drawSprite(ctx, assets.getProp('prop_headphones'), pos.x + 28, pos.y - 16, 34, 34, { rot: lit ? Math.sin(t * 9) * 0.25 : 0.1 });
        } else if (i > 0) {
          ctx.fillStyle = lit ? '#FEF08A' : '#F9A8D4';
          roundRectPath(ctx, pos.x - 42, pos.y - 22, 24, 16, 6); ctx.fill();
        }
      }

      const curPos = boxCoords(stepIdx, stageCx, baseY, spanX);
      const nextPos = boxCoords(stepIdx + 1, stageCx, baseY, spanX);
      let ex = curPos.x, ey = curPos.y - 34 - Math.abs(Math.sin(t * 4.5)) * 7, rot = 0;
      if (jumpP >= 0) {
        ex = curPos.x + (nextPos.x - curPos.x) * jumpP;
        ey = curPos.y + (nextPos.y - curPos.y) * jumpP - 34 - Math.sin(jumpP * Math.PI) * 86;
        rot = jumpP * Math.PI * 2;
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.75)'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(ex, ey, 38, rot - 1.8, rot); ctx.stroke();
      }
      drawSprite(ctx, assets.getEggy('yellow', 'pose'), ex, ey, 84, 84, { rot, shadow: jumpP < 0 });
      if (taps === 0) drawFeedFingerCue(ctx, nextPos.x, nextPos.y - 4, t, '点靶心黄金空翻');
      ctx.restore();

      ctx.save();
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '900 29px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(15, 23, 42, 0.90)';
      ctx.strokeText('蛋仔跳一跳：蹦上盲盒塔', cx, safe.top + 32, w - 24);
      ctx.fillStyle = '#FFFFFF'; ctx.fillText('蛋仔跳一跳：蹦上盲盒塔', cx, safe.top + 32, w - 24);

      drawBadge(ctx, cx, safe.top + 72, '🎯 连跳3次靶心触发黄金空翻! 试试手感?', {
        bg: 'rgba(15, 23, 42, 0.84)', color: '#FFD43B', border: 'rgba(255, 212, 59, 0.58)',
        fontSize: 13.5, h: 31, maxWidth: bridge.getSymSafeWidth(safe.top + 72, 14),
      });
      drawFeedTrialBar(ctx, cx, ctaRect.y - 20, taps, 3, {
        idleText: '👆 点盲盒靶心试跳360°空翻', progressPrefix: '🎯 靶心连击',
        doneText: '👑 黄金空翻已觉醒! 点下方冲高塔', maxWidth: Math.min(268, bridge.getSymSafeWidth(ctaRect.y - 20, 16)),
      });

      const pulse = 1 + Math.sin(t * 5.2) * 0.028;
      ctx.translate(cx, ctaRect.y + ctaRect.h * 0.5); ctx.scale(pulse, pulse); ctx.translate(-cx, -(ctaRect.y + ctaRect.h * 0.5));
      drawPillButton(ctx, ctaRect, '开蹦盲盒高塔 ▶', { bg: '#FFD43B', bgBottom: '#F59E0B', text: '#111827', fontSize: 21, shimmer: t });
      ctx.restore();
      juice.draw(ctx);
    },
    cancel() {},
  };
}
