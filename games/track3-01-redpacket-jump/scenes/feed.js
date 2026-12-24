import { createAssetBank, EGGY_IDS } from '../../../shared/assets.js';
import { createAudio } from '../../../shared/audio.js';
import {
  createJuice,
  drawBadge,
  drawPillButton,
  drawSprite,
  hitRect,
  roundRectPath,
} from '../../../shared/canvas-ui.js';

function drawMiniLantern(ctx, x, y, r, sway) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(sway);
  ctx.strokeStyle = '#FFD43B';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -r * 1.6);
  ctx.lineTo(0, -r * 0.9);
  ctx.stroke();

  const g = ctx.createRadialGradient(-r * 0.25, -r * 0.15, 2, 0, 0, r * 1.15);
  g.addColorStop(0, '#FF8787');
  g.addColorStop(0.55, '#E03131');
  g.addColorStop(1, '#8C0B17');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.05, r * 0.88, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,212,59,0.65)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#FFD43B';
  roundRectPath(ctx, -r * 0.45, -r * 0.96, r * 0.9, r * 0.22, 3);
  ctx.fill();
  roundRectPath(ctx, -r * 0.42, r * 0.74, r * 0.84, r * 0.2, 3);
  ctx.fill();
  ctx.strokeStyle = '#FFD43B';
  ctx.beginPath();
  ctx.moveTo(0, r * 0.94);
  ctx.lineTo(0, r * 1.55);
  ctx.stroke();
  ctx.restore();
}

function drawRedPacketPlatform(ctx, cx, cy, w, h) {
  ctx.save();
  const x = cx - w / 2;
  const y = cy - h / 2;
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, '#EF233C');
  grad.addColorStop(1, '#9B0A1A');
  ctx.fillStyle = grad;
  roundRectPath(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = '#FFD43B';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x + 4, y + 3);
  ctx.lineTo(cx, y + h * 0.62);
  ctx.lineTo(x + w - 4, y + 3);
  ctx.strokeStyle = 'rgba(255,212,59,0.75)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#FFD43B';
  ctx.beginPath();
  ctx.arc(cx, y + h * 0.56, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function createFeed(progress, bridge) {
  const assets = progress.assets || (progress.assets = createAssetBank());
  const audio = progress.audio || (progress.audio = createAudio());
  assets.preload([
    ['eggies', 'yellow_pose'],
    ['eggies', 'red_cheer'],
    ['eggies', 'pink_pose'],
    ['props', 'prop_fish'],
  ]);

  const juice = createJuice();
  let t = 0;
  let hopPhase = 0;
  let boost = 0;
  let taps = 0;
  let ctaRect = { x: 0, y: 0, w: 230, h: 64 };

  return {
    playable() { return true; },
    layout(w, h) {
      const safeW = bridge.getSymSafeWidth(h * 0.75, 22);
      const bw = Math.min(264, Math.max(170, safeW - 16));
      ctaRect = { x: w / 2 - bw / 2, y: h * 0.72, w: bw, h: 64 };
    },
    update(dt) {
      t += dt;
      hopPhase += dt * (2.9 + boost * 1.4);
      boost = Math.max(0, boost - dt * 2.2);
      juice.update(dt);
    },
    pointer(type, pt) {
      if (type !== 'pointerdown') return;
      audio.unlock();
      if (hitRect(pt, ctaRect)) {
        audio.play('firework', 0.7);
        bridge.enterDetail();
        return;
      }
      taps++;
      progress.feedTaps = taps;
      progress.selectedEggy = EGGY_IDS[taps % EGGY_IDS.length];
      boost = 1;
      hopPhase = 0.05;
      audio.play('firework', 0.65, 0.95 + (taps % 4) * 0.07);
      juice.burst(pt.x, pt.y, 18, ['#FFD43B', '#FF595E', '#FFF3BF', '#FF922B'], 280, 7);
      juice.ring(pt.x, pt.y, 82, '#FFD43B');
      juice.floatText(pt.x, pt.y - 24, taps >= 2 ? '点下方冲天!' : '步步高升!', '#FFD43B', 26);
    },
    draw(ctx, w, h) {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#36040C');
      grad.addColorStop(0.55, '#7F0A17');
      grad.addColorStop(1, '#B91C1C');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Golden clouds & rising embers
      ctx.save();
      for (let i = 0; i < 18; i++) {
        const sx = ((i * 67.3 + Math.sin(t + i) * 18) % (w + 30)) - 15;
        const sy = h - ((i * 93 + t * 38) % (h + 40));
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,212,59,0.28)' : 'rgba(255,243,191,0.18)';
        ctx.beginPath();
        ctx.arc(sx, sy, 2 + (i % 4), 0, Math.PI * 2);
        ctx.fill();
      }
      drawMiniLantern(ctx, 42, 74, 20, Math.sin(t * 2.1) * 0.14);
      drawMiniLantern(ctx, w - 42, 74, 20, Math.sin(t * 2.1 + 1.2) * 0.14);
      ctx.restore();

      const safe = bridge.getSafeRect();
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 32px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      ctx.lineWidth = 7;
      ctx.strokeStyle = 'rgba(66,5,13,0.9)';
      ctx.strokeText('蛋仔跳红包', w / 2, safe.top + 38);
      ctx.fillStyle = '#FFD43B';
      ctx.fillText('蛋仔跳红包', w / 2, safe.top + 38);

      drawBadge(ctx, w / 2, safe.top + 82, '🧧 新春步步高 · 踩红包冲云霄', {
        bg: 'rgba(66,5,13,0.6)',
        color: '#FFF3BF',
        border: '#FFD43B',
        fontSize: 15,
        h: 32,
      });

      const bounceArc = Math.abs(Math.sin(hopPhase));
      const platY = h * 0.56;
      drawRedPacketPlatform(ctx, w / 2, platY, 136, 26);

      // Decorative flanking mini platforms
      drawRedPacketPlatform(ctx, w * 0.22, platY - 70 + Math.sin(t * 2) * 8, 74, 18);
      drawRedPacketPlatform(ctx, w * 0.78, platY - 115 + Math.cos(t * 2.2) * 8, 74, 18);

      const eggyY = platY - 62 - bounceArc * (86 + boost * 36);
      const squash = bounceArc < 0.14 ? (0.14 - bounceArc) * 1.5 : 0;
      const eggyId = progress.selectedEggy || 'yellow';
      const img = assets.getEggy(eggyId, 'pose');

      // Golden festive halo
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.ellipse(w / 2, eggyY - 72, 26, 8, 0, 0, Math.PI * 2);
      ctx.stroke();

      drawSprite(ctx, img, w / 2, eggyY, 168, 168, {
        scaleX: 1 + squash,
        scaleY: 1 - squash * 0.75,
        rot: Math.sin(t * 3) * 0.08,
        shadow: false,
      });

      ctx.fillStyle = '#FFF3BF';
      ctx.font = '700 15px "PingFang SC", system-ui, sans-serif';
      ctx.fillText('轻点换蛋仔试跳 · 点下方正式冲天', w / 2, ctaRect.y - 22);

      const pulse = 1 + Math.sin(t * 5.2) * 0.032;
      ctx.translate(w / 2, ctaRect.y + ctaRect.h / 2);
      ctx.scale(pulse, pulse);
      ctx.translate(-w / 2, -(ctaRect.y + ctaRect.h / 2));
      drawPillButton(ctx, ctaRect, '跳红包步步高!', {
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
