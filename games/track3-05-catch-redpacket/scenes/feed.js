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

function drawMiniEnvelope(ctx, x, y, w, h, rot) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  g.addColorStop(0, '#FF4D6D');
  g.addColorStop(1, '#B91C1C');
  ctx.fillStyle = g;
  roundRectPath(ctx, -w / 2, -h / 2, w, h, 7);
  ctx.fill();
  ctx.strokeStyle = '#FFD43B';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#FFD43B';
  ctx.beginPath();
  ctx.arc(0, -2, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function createFeed(progress, bridge) {
  const assets = progress.assets || (progress.assets = createAssetBank());
  const audio = progress.audio || (progress.audio = createAudio());
  assets.preload([
    ['eggies', 'yellow_walk'],
    ['eggies', 'yellow_pose'],
    ['eggies', 'red_cheer'],
    ['eggies', 'pink_pose'],
    ['props', 'prop_fish'],
  ]);

  const juice = createJuice();
  let t = 0;
  let taps = 0;
  let squash = 0;
  let ctaRect = { x: 0, y: 0, w: 230, h: 64 };
  const drops = Array.from({ length: 9 }, (_, i) => ({
    xFrac: 0.12 + (i % 5) * 0.19,
    y: (i * 110) % 700,
    speed: 110 + (i % 3) * 35,
    rot: (i % 2 === 0 ? 1 : -1) * 0.25,
  }));

  return {
    playable() { return true; },
    layout(w, h) {
      const safeW = bridge.getSymSafeWidth(h * 0.75, 22);
      const bw = Math.min(264, Math.max(170, safeW - 16));
      ctaRect = { x: w / 2 - bw / 2, y: h * 0.72, w: bw, h: 64 };
    },
    update(dt) {
      t += dt;
      squash = Math.max(0, squash - dt * 3.8);
      for (const d of drops) {
        d.y += d.speed * dt;
        if (d.y > 760) d.y = -40;
      }
      juice.update(dt);
    },
    pointer(type, pt) {
      if (type !== 'pointerdown') return;
      audio.unlock();
      if (hitRect(pt, ctaRect)) {
        audio.play('coin', 0.8);
        bridge.enterDetail();
        return;
      }
      taps++;
      progress.selectedEggy = EGGY_IDS[taps % EGGY_IDS.length];
      squash = 1;
      audio.play('coin', 0.78, 0.96 + (taps % 4) * 0.08);
      juice.burst(pt.x, pt.y, 18, ['#FFD43B', '#FF595E', '#FFF3BF'], 270, 7);
      juice.ring(pt.x, pt.y, 78, '#FFD43B');
      juice.floatText(pt.x, pt.y - 24, '+¥388 🧧', '#FFD43B', 26);
    },
    draw(ctx, w, h) {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#5A0712');
      grad.addColorStop(0.58, '#B91C1C');
      grad.addColorStop(1, '#D97706');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Falling festive red packets background
      for (const d of drops) {
        drawMiniEnvelope(ctx, d.xFrac * w, (d.y / 760) * h, 28, 36, d.rot + Math.sin(t * 2 + d.xFrac * 9) * 0.18);
      }

      const safe = bridge.getSafeRect();
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 32px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      ctx.lineWidth = 7;
      ctx.strokeStyle = 'rgba(66,5,13,0.9)';
      ctx.strokeText('蛋仔接红包', w / 2, safe.top + 36);
      ctx.fillStyle = '#FFD43B';
      ctx.fillText('蛋仔接红包', w / 2, safe.top + 36);

      drawBadge(ctx, w / 2, safe.top + 78, '🧧 30秒狂接元宝 · 躲开臭咸鱼!', {
        bg: 'rgba(66,5,13,0.62)',
        color: '#FFF3BF',
        border: '#FFD43B',
        fontSize: 15,
        h: 32,
      });

      // Running happy Eggy gliding left-right across festive lane
      const runX = w / 2 + Math.sin(t * 2.2) * Math.min(92, w * 0.24);
      const dir = Math.cos(t * 2.2) >= 0 ? 1 : -1;
      const stride = Math.abs(Math.sin(t * 10)) * 10;
      const sq = Math.sin(squash * Math.PI) * 0.24;
      const eggyId = progress.selectedEggy || 'yellow';
      const pose = Math.floor(t * 6) % 2 === 0 ? 'walk' : 'pose';

      drawSprite(ctx, assets.getEggy(eggyId, pose), runX, h * 0.53 - stride, 168, 168, {
        scaleX: 1 + sq,
        scaleY: 1 - sq * 0.8,
        flipX: dir < 0,
        shadow: true,
      });

      ctx.fillStyle = '#FFF3BF';
      ctx.font = '700 15px "PingFang SC", system-ui, sans-serif';
      ctx.fillText('点一下换蛋仔撒金币 · 点下方狂接红包!', w / 2, ctaRect.y - 20);

      const pulse = 1 + Math.sin(t * 5.2) * 0.032;
      ctx.translate(w / 2, ctaRect.y + ctaRect.h / 2);
      ctx.scale(pulse, pulse);
      ctx.translate(-w / 2, -(ctaRect.y + ctaRect.h / 2));
      drawPillButton(ctx, ctaRect, '接红包领压岁钱!', {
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
