import { createAssetBank } from '../../../shared/assets.js';
import { createAudio } from '../../../shared/audio.js';
import {
  createJuice,
  drawBadge,
  drawPillButton,
  drawSprite,
  hitRect,
} from '../../../shared/canvas-ui.js';

const TIER_PREVIEWS = [
  { label: '🔥 Lv.1 迎春红鞭炮!', colors: ['#EF233C', '#FFD43B', '#FFF3BF'] },
  { label: '🎆 Lv.2 孔雀七彩牡丹!', colors: ['#38BDF8', '#34D399', '#FFD43B', '#F472B6'] },
  { label: '🥚 Lv.3 呆毛蛋仔星座!', colors: ['#C084FC', '#FF7EB6', '#FFD43B', '#FFFFFF'] },
  { label: '🐉 Lv.4 盘龙连锁金雷!', colors: ['#FDE047', '#F59E0B', '#FFFBEB'] },
  { label: '👑 Lv.5 星河凤凰礼花皇!', colors: ['#F472B6', '#38BDF8', '#FDE047', '#6EE7B7', '#C084FC'] },
];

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
  let ctaRect = { x: 0, y: 0, w: 244, h: 64 };
  const sparks = [];

  function triggerDemoBloom(x, y, palette) {
    const allowed = Math.min(36, Math.max(8, 120 - sparks.length));
    for (let i = 0; i < allowed; i++) {
      const a = (Math.PI * 2 * i) / allowed;
      const ringSpd = (i % 2 === 0 ? 155 : 95) + Math.random() * 45;
      sparks.push({
        x,
        y,
        vx: Math.cos(a) * ringSpd,
        vy: Math.sin(a) * ringSpd,
        color: palette[i % palette.length],
        life: 0.95,
        maxLife: 0.95,
      });
    }
  }

  return {
    playable() { return true; },
    layout(w, h) {
      const safeW = bridge.getSymSafeWidth(h * 0.75, 22);
      const bw = Math.min(266, Math.max(174, safeW - 16));
      ctaRect = { x: w / 2 - bw / 2, y: h * 0.73, w: bw, h: 64 };
    },
    update(dt) {
      t += dt;
      juice.update(dt);
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.life -= dt;
        if (s.life <= 0) {
          sparks.splice(i, 1);
          continue;
        }
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vy += 110 * dt;
        s.vx *= 0.96;
      }
    },
    pointer(type, pt) {
      if (type !== 'pointerdown') return;
      audio.unlock();
      if (hitRect(pt, ctaRect)) {
        audio.play('firework', 0.76);
        bridge.enterDetail();
        return;
      }
      const tier = TIER_PREVIEWS[taps % TIER_PREVIEWS.length];
      taps++;
      audio.play('slice', 0.66);
      audio.play('firework', 0.74, 0.96 + (taps % 4) * 0.07);
      triggerDemoBloom(pt.x, Math.min(pt.y, ctaRect.y - 80), tier.colors);
      juice.ring(pt.x, pt.y, 98, tier.colors[0]);
      juice.floatText(pt.x, pt.y - 22, tier.label, '#FFD43B', 22);
    },
    draw(ctx, w, h) {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#120422');
      grad.addColorStop(0.52, '#3B0828');
      grad.addColorStop(1, '#75101F');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Subtle aurora glow + twinkling stars
      ctx.save();
      const aurora = ctx.createRadialGradient(w * 0.5, h * 0.28, 20, w * 0.5, h * 0.28, w * 0.65);
      aurora.addColorStop(0, 'rgba(192, 132, 252, 0.22)');
      aurora.addColorStop(0.55, 'rgba(56, 189, 248, 0.10)');
      aurora.addColorStop(1, 'rgba(20, 5, 31, 0)');
      ctx.fillStyle = aurora;
      ctx.fillRect(0, 0, w, h * 0.65);

      for (let i = 0; i < 24; i++) {
        const sx = (i * 79 + 19) % w;
        const sy = (i * 97 + 40) % (h * 0.65);
        ctx.fillStyle = `rgba(255,243,191,${0.25 + 0.5 * Math.abs(Math.sin(t * 2 + i))})`;
        ctx.beginPath();
        ctx.arc(sx, sy, 1.5 + (i % 2), 0, Math.PI * 2);
        ctx.fill();
      }

      // Rooftop silhouette at bottom
      const roofY = h * 0.65;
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
      const bob = Math.abs(Math.sin(t * 4.5)) * 11;
      drawSprite(ctx, assets.getEggy('yellow', 'pose'), w * 0.24, roofY - 14 - bob * 0.7, 92, 92);
      drawSprite(ctx, assets.getEggy('red', 'pose'), w * 0.5, roofY - 22 - bob, 114, 114);
      drawSprite(ctx, assets.getEggy('pink', 'pose'), w * 0.76, roofY - 14 - bob * 0.8, 92, 92);

      // 3 Staggered Preview Firework Targets (Peacock, Eggy Mortar, Dragon Gold Cannon)
      const midY = h * 0.41 + Math.sin(t * 3.0) * 8;
      // Left: Peacock cyan-gold shell
      ctx.fillStyle = '#0284C7';
      ctx.beginPath();
      ctx.arc(w * 0.23, midY + 12, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#6EE7B7';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Center: Phoenix Golden Eggy Shell
      const og = ctx.createRadialGradient(w / 2 - 10, midY - 12, 6, w / 2, midY - 4, 42);
      og.addColorStop(0, '#FFFDF0');
      og.addColorStop(0.45, '#FFD43B');
      og.addColorStop(1, '#B91C1C');
      ctx.fillStyle = og;
      ctx.beginPath();
      ctx.arc(w / 2, midY - 4, 40, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFF9DB';
      ctx.lineWidth = 3.5;
      ctx.stroke();
      ctx.fillStyle = '#7F0A17';
      ctx.font = '900 20px "PingFang SC", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('👑礼花', w / 2, midY - 3);

      // Right: Violet Eggy Mortar
      ctx.fillStyle = '#9333EA';
      ctx.beginPath();
      ctx.arc(w * 0.77, midY + 12, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FF7EB6';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Sky sparks
      for (const s of sparks) {
        ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 3.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      const safe = bridge.getSafeRect();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 30px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      ctx.lineWidth = 7;
      ctx.strokeStyle = 'rgba(20,5,31,0.9)';
      ctx.strokeText('切烟花：五阶进化秀', w / 2, safe.top + 34);
      ctx.fillStyle = '#FFD43B';
      ctx.fillText('切烟花：五阶进化秀', w / 2, safe.top + 34);

      drawBadge(ctx, w / 2, safe.top + 74, '🌈 分数越高刀光越炫 · 盘龙连锁引爆凤凰皇!', {
        bg: 'rgba(20,5,31,0.72)',
        color: '#FFF3BF',
        border: '#FFD43B',
        fontSize: 13.5,
        h: 30,
      });

      ctx.fillStyle = '#FFF3BF';
      ctx.font = '700 14px "PingFang SC", system-ui, sans-serif';
      ctx.fillText('点夜空试放五阶礼花 · 点按钮开切进化!', w / 2, ctaRect.y - 18);

      const pulse = 1 + Math.sin(t * 5.2) * 0.032;
      ctx.translate(w / 2, ctaRect.y + ctaRect.h / 2);
      ctx.scale(pulse, pulse);
      ctx.translate(-w / 2, -(ctaRect.y + ctaRect.h / 2));
      drawPillButton(ctx, ctaRect, '开切进化五阶烟花!', {
        bg: '#FFD43B',
        bgBottom: '#F59E0B',
        text: '#5A0812',
        border: '#FFF3BF',
        fontSize: 21,
        icon: '🎆',
      });
      ctx.restore();

      juice.draw(ctx);
    },
    cancel() {},
  };
}
