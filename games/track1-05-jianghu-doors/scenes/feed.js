import { createAudio } from '../../../shared/audio.js';
import { createAssetBank } from '../../../shared/assets.js';
import {
  roundRectPath,
  hitRect,
  drawSprite,
  drawPillButton,
  drawBadge,
  createJuice,
} from '../../../shared/canvas-ui.js';

export function createFeed(progress, bridge) {
  const audio = progress._audio || (progress._audio = createAudio());
  const assets = progress._assets || (progress._assets = createAssetBank());
  const juice = createJuice();

  assets.preload([
    ['eggies', 'yellow_walk'],
    ['eggies', 'pink_walk'],
    ['eggies', 'blue_walk'],
    ['eggies', 'green_happy'],
    ['eggies', 'red_run1'],
    ['props', 'prop_fish'],
    ['hunters', 'elephant'],
  ]);

  let t = 0;
  let bounce = 0;
  let taps = 0;
  let ctaRect = { x: 0, y: 0, w: 236, h: 62 };

  const miniSquad = [
    { id: 'pink', ox: -54, oy: -18 },
    { id: 'blue', ox: 54, oy: -18 },
    { id: 'green', ox: -34, oy: 12 },
    { id: 'red', ox: 34, oy: 12 },
    { id: 'yellow', ox: 0, oy: 24 },
  ];

  return {
    playable() { return true; },
    layout(w, h) {
      const safeW = bridge.getSymSafeWidth(h * 0.74, 24);
      const bw = Math.min(256, Math.max(168, safeW - 20));
      ctaRect = { x: w / 2 - bw / 2, y: h * 0.73, w: bw, h: 62 };
    },
    update(dt) {
      t += dt;
      bounce = Math.max(0, bounce - dt * 3.8);
      juice.update(dt);
    },
    pointer(type, pt) {
      // Strictly independent single-tap only in Feed
      if (type !== 'pointerdown') return;
      audio.unlock();
      if (hitRect(pt, ctaRect)) {
        audio.play('win', 0.68);
        bridge.enterDetail();
        return;
      }
      taps++;
      progress.feedTaps = taps;
      bounce = 1;
      audio.play('pop', 0.75, 1.0);
      juice.burst(pt.x, pt.y, 14, ['#FFD43B', '#38BDF8', '#FFFFFF', '#FF7EB6']);
      juice.ring(pt.x, pt.y, 70, '#FFD43B');
      juice.floatText(pt.x, pt.y - 24, '蛋仔大军!', '#FFD43B', 23);
    },
    draw(ctx, w, h) {
      // Sunset Jianghu bridge sky
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#1e100b');
      grad.addColorStop(0.5, '#4d2213');
      grad.addColorStop(1, '#22120c');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Perspective bridge road
      ctx.save();
      const topY = h * 0.25;
      ctx.fillStyle = '#2d1e15';
      ctx.beginPath();
      ctx.moveTo(w * 0.24, topY);
      ctx.lineTo(w * 0.76, topY);
      ctx.lineTo(w * 1.12, h);
      ctx.lineTo(-w * 0.12, h);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 212, 59, 0.35)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(w * 0.24, topY);
      ctx.lineTo(-w * 0.10, h);
      ctx.moveTo(w * 0.76, topY);
      ctx.lineTo(w * 1.10, h);
      ctx.stroke();

      // Dual Multiplier Gate preview arches in middle distance
      const gy = h * 0.32;
      const gw = Math.min(134, w * 0.36);
      const gh = 86;
      // Left Positive Cyan/Gold Gate
      ctx.fillStyle = 'rgba(6, 182, 212, 0.38)';
      roundRectPath(ctx, w * 0.5 - gw - 8, gy, gw, gh, 14);
      ctx.fill();
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#FEF08A';
      ctx.font = '900 26px "PingFang SC", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('×2 分身', w * 0.5 - gw * 0.5 - 8, gy + gh * 0.52);

      // Right Crimson Trap Gate
      ctx.fillStyle = 'rgba(220, 38, 38, 0.36)';
      roundRectPath(ctx, w * 0.5 + 8, gy, gw, gh, 14);
      ctx.fill();
      ctx.strokeStyle = '#EF4444';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#FCA5A5';
      ctx.fillText('÷2 天雷', w * 0.5 + gw * 0.5 + 8, gy + gh * 0.52);

      // Bustling Mini Eggy Squad running forward!
      const baseX = w * 0.5;
      const baseY = h * 0.54 - (bounce > 0 ? Math.sin(bounce * Math.PI) * 18 : 0);
      for (let i = 0; i < miniSquad.length; i++) {
        const m = miniSquad[i];
        const hop = Math.abs(Math.sin(t * 9 + i * 1.1)) * 8;
        const size = i === miniSquad.length - 1 ? 104 : 82;
        drawSprite(ctx, assets.getEggy(m.id, 'walk'), baseX + m.ox, baseY + m.oy - hop, size, size, {
          shadow: true,
        });
      }

      drawBadge(ctx, baseX, baseY - 64, '🥚 ×24 蛋仔冲门团', {
        bg: 'rgba(15, 23, 42, 0.88)',
        color: '#FFD43B',
        border: '#FFD43B',
        fontSize: 15,
        h: 30,
      });

      const safe = bridge.getSafeRect();
      ctx.font = '900 30px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      ctx.lineWidth = 7;
      ctx.strokeStyle = 'rgba(20, 10, 6, 0.88)';
      ctx.strokeText('蛋仔江湖：分身冲门团', w / 2, safe.top + 36, w - 28);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText('蛋仔江湖：分身冲门团', w / 2, safe.top + 36, w - 28);

      drawBadge(ctx, w / 2, safe.top + 80, '⛩️ 滑屏选倍增门 · 率蛋仔大军撞飞追捕Boss!', {
        bg: 'rgba(20, 12, 8, 0.78)',
        color: '#FFD43B',
        border: 'rgba(255, 212, 59, 0.45)',
        fontSize: 14,
        h: 32,
      });

      ctx.fillStyle = 'rgba(255,255,255,0.82)';
      ctx.font = '700 14px "PingFang SC", system-ui, sans-serif';
      ctx.fillText('点一下蛋仔团助威 · 点按钮开冲', w / 2, ctaRect.y - 20);

      const pulse = 1 + Math.sin(t * 5) * 0.03;
      ctx.translate(w / 2, ctaRect.y + ctaRect.h / 2);
      ctx.scale(pulse, pulse);
      ctx.translate(-w / 2, -(ctaRect.y + ctaRect.h / 2));
      drawPillButton(ctx, ctaRect, '率军冲门!', {
        icon: '🥚',
        bg: '#FFD43B',
        bgBottom: '#F59E0B',
        text: '#111827',
        fontSize: 23,
      });
      ctx.restore();

      juice.draw(ctx);
    },
    cancel() {},
  };
}
