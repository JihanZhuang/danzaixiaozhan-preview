import { createAssetBank } from '../../../shared/assets.js';
import { createAudio } from '../../../shared/audio.js';
import {
  createJuice,
  drawBadge,
  drawCachedBg,
  drawFeedFingerCue,
  drawFeedTrialBar,
  drawPillButton,
  drawSprite,
  hitRect,
} from '../../../shared/canvas-ui.js';

const TIER_PREVIEWS = [
  { label: '🎆 Lv.2 孔雀七彩牡丹!', colors: ['#38BDF8', '#34D399', '#FFD43B', '#F472B6'] },
  { label: '🐉 Lv.4 盘龙连锁金雷!', colors: ['#FDE047', '#F59E0B', '#FFFBEB'] },
  { label: '👑 Lv.5 万响凤凰礼花皇!', colors: ['#F472B6', '#38BDF8', '#FDE047', '#6EE7B7', '#C084FC'] },
  { label: '🥚 Lv.3 呆毛蛋仔星座!', colors: ['#C084FC', '#FF7EB6', '#FFD43B', '#FFFFFF'] },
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
  let shellBounce = 0;
  let ctaRect = { x: 75, y: 520, w: 240, h: 60 };
  const sparks = [];

  function triggerDemoBloom(x, y, palette) {
    const allowed = Math.min(40, Math.max(8, 128 - sparks.length));
    for (let i = 0; i < allowed; i++) {
      const a = (Math.PI * 2 * i) / allowed;
      const ringSpd = (i % 2 === 0 ? 168 : 98) + Math.random() * 44;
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
      const safe = bridge.getSafeRect();
      const ctaY = Math.min(safe.bottom - 68, h * 0.74);
      const safeW = bridge.getSymSafeWidth(ctaY + 31, 20);
      const bw = Math.min(264, Math.max(180, safeW - 12));
      ctaRect = { x: w * 0.5 - bw * 0.5, y: ctaY, w: bw, h: 60 };
    },
    update(dt) {
      t += dt;
      shellBounce = Math.max(0, shellBounce - dt * 3.8);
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
      progress.feedTaps = taps;
      shellBounce = 1;
      audio.play('slice', 0.72);
      audio.play('firework', 0.76, 0.96 + (taps % 4) * 0.07);
      const bloomY = Math.min(pt.y, ctaRect.y - 80);
      triggerDemoBloom(pt.x, bloomY, tier.colors);
      juice.punch(7, 0.3, -1, 0.018);
      juice.slash(pt.x, pt.y, -0.45, 108, '#FFFBEB', 8);
      juice.ring(pt.x, pt.y, 102, tier.colors[0]);
      juice.floatText(pt.x, pt.y - 24, tier.label, '#FFD43B', 22);
    },
    draw(ctx, w, h) {
      drawCachedBg(ctx, w, h, '#120422', '#75101F', '#3B0828');

      const safe = bridge.getSafeRect();
      const cx = w * 0.5;
      const roofY = Math.min(h * 0.65, ctaRect.y - 26);
      const midY = safe.top + 178 + Math.sin(t * 3.0) * 7;
      const rightSafe = bridge.getRightSafeX(midY + 40, 20);
      const stageCx = Math.min(cx, (20 + rightSafe) * 0.5);
      const sideSpan = Math.min(92, rightSafe - stageCx - 30);

      ctx.save();
      juice.applyShake(ctx, w, h);

      // Subtle aurora glow + twinkling stars (opaque hex + globalAlpha -> zero translucent CanvasGradient!)
      ctx.save();
      ctx.fillStyle = '#38BDF8';
      ctx.globalAlpha = 0.08;
      ctx.beginPath();
      ctx.ellipse(stageCx, h * 0.28, w * 0.58, h * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#C084FC';
      ctx.globalAlpha = 0.14;
      ctx.beginPath();
      ctx.ellipse(stageCx, h * 0.28, w * 0.36, h * 0.15, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FFF3BF';
      for (let i = 0; i < 22; i++) {
        const sx = (i * 79 + 19) % w;
        const sy = (i * 97 + 40) % (h * 0.62);
        ctx.globalAlpha = 0.25 + 0.5 * Math.abs(Math.sin(t * 2 + i));
        ctx.beginPath();
        ctx.arc(sx, sy, 1.5 + (i % 2), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Rooftop silhouette + Cheering Eggies (strictly clear of right social column!)
      ctx.fillStyle = '#2B040E';
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.lineTo(0, roofY + 12);
      ctx.quadraticCurveTo(stageCx * 0.5, roofY - 12, stageCx, roofY + 8);
      ctx.quadraticCurveTo(stageCx + (w - stageCx) * 0.5, roofY - 12, w, roofY + 12);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,212,59,0.5)';
      ctx.lineWidth = 2;
      ctx.stroke();

      const bob = Math.abs(Math.sin(t * 4.5)) * 10;
      const rightEggyX = Math.min(bridge.getRightSafeX(roofY - 22, 42), stageCx + sideSpan);
      drawSprite(ctx, assets.getEggy('yellow', 'pose'), Math.max(54, stageCx - sideSpan), roofY - 16 - bob * 0.7, 84, 84);
      drawSprite(ctx, assets.getEggy('red', 'pose'), stageCx, roofY - 24 - bob, 104, 104);
      drawSprite(ctx, assets.getEggy('pink', 'pose'), rightEggyX, roofY - 16 - bob * 0.8, 84, 84);

      // 3 Staggered Preview Firework Targets strictly inside safe stage!
      ctx.fillStyle = '#0284C7';
      ctx.beginPath();
      ctx.arc(Math.max(48, stageCx - sideSpan), midY + 14, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#6EE7B7';
      ctx.lineWidth = 3;
      ctx.stroke();

      const crownScale = 1 + (shellBounce > 0 ? Math.sin(shellBounce * Math.PI) * 0.18 : 0);
      ctx.save();
      ctx.translate(stageCx, midY - 4);
      ctx.scale(crownScale, crownScale);
      const og = ctx.createRadialGradient(-10, -10, 6, 0, 0, 42);
      og.addColorStop(0, '#FFFDF0');
      og.addColorStop(0.45, '#FFD43B');
      og.addColorStop(1, '#B91C1C');
      ctx.beginPath();
      ctx.arc(0, 0, 40, 0, Math.PI * 2);
      ctx.fillStyle = '#B91C1C';
      ctx.fill();
      ctx.fillStyle = og;
      ctx.fill();
      ctx.strokeStyle = '#FFF9DB';
      ctx.lineWidth = 3.5;
      ctx.stroke();
      ctx.fillStyle = '#7F0A17';
      ctx.font = '900 18px "PingFang SC", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('👑礼花皇', 0, 1);
      ctx.restore();

      ctx.fillStyle = '#9333EA';
      ctx.beginPath();
      ctx.arc(Math.min(rightSafe - 26, stageCx + sideSpan), midY + 14, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FF7EB6';
      ctx.lineWidth = 3;
      ctx.stroke();

      for (const s of sparks) {
        ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 3.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      if (taps === 0) {
        drawFeedFingerCue(ctx, stageCx + 4, midY + 6, t, '点礼花狂切引爆');
      }
      ctx.restore();

      // Title, Viral Hook Badge, 3-Tap Trial Bar & Shimmer CTA
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 30px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      ctx.lineWidth = 7;
      ctx.strokeStyle = 'rgba(20, 5, 31, 0.92)';
      ctx.strokeText('切烟花：五阶进化秀', cx, safe.top + 32, w - 24);
      ctx.fillStyle = '#FFD43B';
      ctx.fillText('切烟花：五阶进化秀', cx, safe.top + 32, w - 24);

      drawBadge(ctx, cx, safe.top + 72, '🎆 最后4.5秒压轴万响礼花皇! 无限狂切飙分超解压', {
        bg: 'rgba(20, 5, 31, 0.84)',
        color: '#FFF3BF',
        border: '#FFD43B',
        fontSize: 13.5,
        h: 31,
        maxWidth: bridge.getSymSafeWidth(safe.top + 72, 14),
      });

      drawFeedTrialBar(ctx, cx, ctaRect.y - 20, taps, 3, {
        idleText: '👆 点夜空礼花试切五阶绽放',
        progressPrefix: '🎆 礼花进化',
        doneText: '👑 万响礼花皇就绪! 点下方无限狂切',
        maxWidth: Math.min(268, bridge.getSymSafeWidth(ctaRect.y - 20, 16)),
      });

      const pulse = 1 + Math.sin(t * 5.2) * 0.028;
      ctx.translate(cx, ctaRect.y + ctaRect.h * 0.5);
      ctx.scale(pulse, pulse);
      ctx.translate(-cx, -(ctaRect.y + ctaRect.h * 0.5));
      drawPillButton(ctx, ctaRect, '进场狂切礼花 ▶', {
        bg: '#FFD43B',
        bgBottom: '#F59E0B',
        text: '#5A0812',
        border: '#FFF3BF',
        fontSize: 21,
        icon: '🎆',
        shimmer: t,
      });
      ctx.restore();

      juice.draw(ctx);
    },
    cancel() {},
  };
}
