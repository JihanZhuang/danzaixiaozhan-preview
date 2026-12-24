import { createAssetBank } from '../../../shared/assets.js';
import { createAudio } from '../../../shared/audio.js';
import {
  createJuice,
  drawBadge,
  drawPillButton,
  drawSprite,
  hitRect,
} from '../../../shared/canvas-ui.js';

const FEED_BLESSINGS = ['蛋愿暴富', '万事圆蛋', '逢考必过', '2027大吉'];

export function createFeed(progress, bridge) {
  const assets = progress.assets || (progress.assets = createAssetBank());
  const audio = progress.audio || (progress.audio = createAudio());
  assets.preload([
    ['eggies', 'red_cheer'],
    ['eggies', 'yellow_pose'],
    ['eggies', 'pink_pose'],
  ]);

  const juice = createJuice();
  let t = 0;
  let taps = 0;
  let ctaRect = { x: 0, y: 0, w: 230, h: 64 };
  let skyBanner = { text: '蛋愿暴富', life: 0, x: 195, y: 310 };
  let sparks = [];

  function triggerDemoBurst(x, y, text) {
    const colors = ['#FFD43B', '#FF595E', '#FFF3BF', '#4CC9F0', '#FF7EB6'];
    for (let i = 0; i < 32; i++) {
      const a = (Math.PI * 2 * i) / 32;
      const sp = 110 + Math.random() * 140;
      sparks.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        color: colors[i % colors.length],
        life: 0.95,
        maxLife: 0.95,
      });
    }
    skyBanner = { text, life: 1.25, x, y };
  }

  return {
    playable() { return true; },
    layout(w, h) {
      const safeW = bridge.getSymSafeWidth(h * 0.75, 22);
      const bw = Math.min(264, Math.max(170, safeW - 16));
      ctaRect = { x: w / 2 - bw / 2, y: h * 0.72, w: bw, h: 64 };
    },
    update(dt) {
      t += dt;
      juice.update(dt);
      if (skyBanner.life > 0) skyBanner.life = Math.max(0, skyBanner.life - dt);
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.life -= dt;
        if (s.life <= 0) { sparks.splice(i, 1); continue; }
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vy += 120 * dt;
        s.vx *= 0.96;
      }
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
      const slogan = FEED_BLESSINGS[taps % FEED_BLESSINGS.length];
      audio.play('slice', 0.65);
      audio.play('firework', 0.72, 0.95 + (taps % 3) * 0.08);
      triggerDemoBurst(pt.x, pt.y, slogan);
      juice.ring(pt.x, pt.y, 105, '#FFD43B');
    },
    draw(ctx, w, h) {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#12041E');
      grad.addColorStop(0.55, '#3E0820');
      grad.addColorStop(1, '#75101F');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Twinkling stars
      ctx.save();
      for (let i = 0; i < 24; i++) {
        const sx = (i * 79 + 19) % w;
        const sy = (i * 97 + 40) % (h * 0.65);
        ctx.fillStyle = `rgba(255,243,191,${0.25 + 0.5 * Math.abs(Math.sin(t * 2 + i))})`;
        ctx.beginPath();
        ctx.arc(sx, sy, 1.5 + (i % 2), 0, Math.PI * 2);
        ctx.fill();
      }

      // Rooftop silhouette at bottom
      const roofY = h * 0.66;
      ctx.fillStyle = '#2B040E';
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.lineTo(0, roofY + 12);
      ctx.quadraticCurveTo(w * 0.25, roofY - 14, w * 0.5, roofY + 10);
      ctx.quadraticCurveTo(w * 0.75, roofY - 14, w, roofY + 12);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,212,59,0.5)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Cheering Eggies on rooftop
      const bob = Math.abs(Math.sin(t * 4.5)) * 12;
      drawSprite(ctx, assets.getEggy('yellow', 'pose'), w * 0.24, roofY - 14 - bob * 0.7, 94, 94);
      drawSprite(ctx, assets.getEggy('red', 'pose'), w * 0.5, roofY - 22 - bob, 118, 118);
      drawSprite(ctx, assets.getEggy('pink', 'pose'), w * 0.76, roofY - 14 - bob * 0.8, 94, 94);

      // Hovering glowing firework shell target
      const orbY = h * 0.40 + Math.sin(t * 3.1) * 10;
      const og = ctx.createRadialGradient(w / 2 - 10, orbY - 10, 6, w / 2, orbY, 44);
      og.addColorStop(0, '#FFF3BF');
      og.addColorStop(0.5, '#FF595E');
      og.addColorStop(1, '#9B0A1A');
      ctx.fillStyle = og;
      ctx.beginPath();
      ctx.arc(w / 2, orbY, 42, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 3.5;
      ctx.stroke();
      ctx.fillStyle = '#FFD43B';
      ctx.font = '900 30px "PingFang SC", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('福', w / 2, orbY + 2);

      // Sparks & giant sky slogan
      for (const s of sparks) {
        ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (skyBanner.life > 0) {
        const a = Math.min(1, skyBanner.life * 1.4);
        ctx.globalAlpha = a;
        ctx.font = '900 36px "PingFang SC", system-ui, sans-serif';
        ctx.strokeStyle = '#B91C1C';
        ctx.lineWidth = 6;
        ctx.strokeText(skyBanner.text, skyBanner.x, skyBanner.y - (1.25 - skyBanner.life) * 28);
        ctx.fillStyle = '#FFD43B';
        ctx.fillText(skyBanner.text, skyBanner.x, skyBanner.y - (1.25 - skyBanner.life) * 28);
        ctx.globalAlpha = 1;
      }

      const safe = bridge.getSafeRect();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 32px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      ctx.lineWidth = 7;
      ctx.strokeStyle = 'rgba(20,5,31,0.9)';
      ctx.strokeText('切烟花放鞭炮', w / 2, safe.top + 36);
      ctx.fillStyle = '#FFD43B';
      ctx.fillText('切烟花放鞭炮', w / 2, safe.top + 36);

      drawBadge(ctx, w / 2, safe.top + 78, '🎆 爽切礼花炸祝福 · 别切臭咸鱼!', {
        bg: 'rgba(20,5,31,0.65)',
        color: '#FFF3BF',
        border: '#FFD43B',
        fontSize: 15,
        h: 32,
      });

      ctx.fillStyle = '#FFF3BF';
      ctx.font = '700 15px "PingFang SC", system-ui, sans-serif';
      ctx.fillText('点夜空先放一发烟花 · 点下方开切!', w / 2, ctaRect.y - 20);

      const pulse = 1 + Math.sin(t * 5.2) * 0.032;
      ctx.translate(w / 2, ctaRect.y + ctaRect.h / 2);
      ctx.scale(pulse, pulse);
      ctx.translate(-w / 2, -(ctaRect.y + ctaRect.h / 2));
      drawPillButton(ctx, ctaRect, '开切放鞭炮!', {
        bg: '#FFD43B',
        bgBottom: '#F59E0B',
        text: '#5A0812',
        border: '#FFF3BF',
        fontSize: 22,
        icon: '🎆',
      });
      ctx.restore();

      juice.draw(ctx);
    },
    cancel() {},
  };
}
