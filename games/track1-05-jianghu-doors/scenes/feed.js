import { createAudio } from '../../../shared/audio.js';
import { createAssetBank } from '../../../shared/assets.js';
import {
  roundRectPath,
  hitRect,
  drawSprite,
  drawPillButton,
  drawBadge,
  drawFeedFingerCue,
  drawFeedTrialBar,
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
    ['hunters', 'clown'],
  ]);

  let t = 0;
  let bounce = 0;
  let taps = 0;
  let armedFish = false;
  let armyCount = 24;
  let ctaRect = { x: 75, y: 520, w: 240, h: 60 };
  let bgCacheKey = '';
  let bgGrad = null;

  const miniSquad = [
    { id: 'pink', ox: -56, oy: -20 },
    { id: 'blue', ox: 56, oy: -20 },
    { id: 'green', ox: -34, oy: 8 },
    { id: 'red', ox: 34, oy: 8 },
    { id: 'blue', ox: -62, oy: 18 },
    { id: 'pink', ox: 62, oy: 18 },
    { id: 'yellow', ox: 0, oy: 22 },
  ];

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
      bounce = Math.max(0, bounce - dt * 3.8);
      juice.update(dt);
    },
    pointer(type, pt) {
      // Strictly independent single-tap only in Douyin Feed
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
      const stageRight = bridge.getRightSafeX(ctaRect.y * 0.5, 18);
      const stageCx = (18 + stageRight) * 0.5;
      if (pt.x > stageCx + 10) {
        armedFish = true;
        armyCount = Math.min(192, armyCount + 28);
        audio.play('fish_slap', 0.78, 1.08);
        audio.playCombo('combo', taps, 0.72);
        juice.floatText(pt.x, pt.y - 24, `🐟 全军佩咸鱼! ×${armyCount}蛋`, '#FFD43B', 23);
      } else {
        armyCount = Math.min(192, armyCount * 2);
        if (taps >= 2) armedFish = true;
        audio.play('pop', 0.78, 1.06);
        audio.playCombo('combo', taps, 0.74);
        juice.floatText(pt.x, pt.y - 24, `⛩️ ×2分身神功! ${armyCount}蛋大军!`, '#38BDF8', 23);
      }
      juice.punch(7, 0, -1, 0.018);
      juice.burst(pt.x, pt.y, 16, ['#FFD43B', '#38BDF8', '#FFFFFF', '#FB923C']);
      juice.ring(pt.x, pt.y, 78, '#FFD43B');
    },
    draw(ctx, w, h) {
      const safe = bridge.getSafeRect();
      const key = `${w}|${h}`;
      if (key !== bgCacheKey) {
        bgCacheKey = key;
        bgGrad = ctx.createLinearGradient(0, 0, 0, h);
        bgGrad.addColorStop(0, '#1e100b');
        bgGrad.addColorStop(0.5, '#4d2213');
        bgGrad.addColorStop(1, '#22120c');
      }
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      const cx = w * 0.5;
      const gy = safe.top + 168;
      const rightLimit = bridge.getRightSafeX(gy + 120, 18);
      const stageCx = Math.min(cx, (18 + rightLimit) * 0.5);

      ctx.save();
      juice.applyShake(ctx, w, h);

      // Perspective Jianghu bridge road centered on stageCx
      const topY = safe.top + 102;
      ctx.fillStyle = '#2d1e15';
      ctx.beginPath();
      ctx.moveTo(stageCx - 86, topY);
      ctx.lineTo(stageCx + 86, topY);
      ctx.lineTo(stageCx + 215, h);
      ctx.lineTo(stageCx - 215, h);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 212, 59, 0.36)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(stageCx - 86, topY);
      ctx.lineTo(stageCx - 210, h);
      ctx.moveTo(stageCx + 86, topY);
      ctx.lineTo(stageCx + 210, h);
      ctx.stroke();

      // Clown Boss trembling at top of bridge!
      const bossShake = bounce > 0 ? Math.sin(bounce * 20) * 6 : Math.sin(t * 5) * 3;
      drawSprite(ctx, assets.getHunter('clown'), stageCx + bossShake, gy - 32, 74, 82, { shadow: true });

      // Dual Tempting Jianghu Gates strictly inside [18, rightLimit]
      const availW = rightLimit - 18;
      const gw = Math.min(126, (availW - 14) * 0.5);
      const gh = 76;
      const leftGx = stageCx - gw - 6;
      const rightGx = stageCx + 6;

      // Left Gate: ×2 分身神功
      ctx.fillStyle = 'rgba(6, 182, 212, 0.42)';
      roundRectPath(ctx, leftGx, gy, gw, gh, 14);
      ctx.fill();
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#FEF08A';
      ctx.font = '900 22px "PingFang SC", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('×2 分身', leftGx + gw * 0.5, gy + gh * 0.38, gw - 10);
      ctx.fillStyle = '#BAE6FD';
      ctx.font = '800 12px "PingFang SC", system-ui, sans-serif';
      ctx.fillText('兵力直接翻倍', leftGx + gw * 0.5, gy + gh * 0.72, gw - 10);

      // Right Gate: 咸鱼神兵
      ctx.fillStyle = 'rgba(245, 158, 11, 0.42)';
      roundRectPath(ctx, rightGx, gy, gw, gh, 14);
      ctx.fill();
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#FFFBEB';
      ctx.font = '900 20px "PingFang SC", system-ui, sans-serif';
      ctx.fillText('🐟咸鱼神兵', rightGx + gw * 0.5, gy + gh * 0.38, gw - 10);
      ctx.fillStyle = '#FDE68A';
      ctx.font = '800 12px "PingFang SC", system-ui, sans-serif';
      ctx.fillText('全员战力暴涨', rightGx + gw * 0.5, gy + gh * 0.72, gw - 10);

      // Bustling Eggy Squad charging forward!
      const baseY = Math.min(ctaRect.y - 84, gy + gh + 108) - (bounce > 0 ? Math.sin(bounce * Math.PI) * 16 : 0);
      const visibleMembers = taps === 0 ? 5 : miniSquad.length;
      for (let i = 0; i < visibleMembers; i++) {
        const m = miniSquad[i];
        const hop = Math.abs(Math.sin(t * 9 + i * 1.1)) * 8;
        const isLead = i === miniSquad.length - 1 || (taps === 0 && i === 4);
        const size = isLead ? 96 : 74;
        const mx = Math.min(rightLimit - 28, Math.max(36, stageCx + m.ox));
        const my = baseY + m.oy - hop;
        drawSprite(ctx, assets.getEggy(m.id, 'walk'), mx, my, size, size, { shadow: true });
        if (armedFish && (isLead || i % 2 === 0)) {
          drawSprite(ctx, assets.getProp('prop_fish'), mx + 24, my - 10, 34, 34, {
            rot: -0.4 + Math.sin(t * 10 + i) * 0.25,
          });
        }
      }

      drawBadge(ctx, stageCx, baseY - 56, `🥚 ×${armyCount} ${armedFish ? '咸鱼神军' : '蛋仔冲门团'}`, {
        bg: 'rgba(15, 23, 42, 0.90)',
        color: '#FFD43B',
        border: '#FFD43B',
        fontSize: 14,
        h: 28,
      });

      if (taps === 0) {
        drawFeedFingerCue(ctx, leftGx + gw * 0.5, gy + gh * 0.52, t, '点神门翻倍大军');
      }
      ctx.restore();

      // Title, Viral Hook Badge, 3-Tap Awakening Bar & Shimmer CTA
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 30px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      ctx.lineWidth = 7;
      ctx.strokeStyle = 'rgba(20, 10, 6, 0.90)';
      ctx.strokeText('蛋仔江湖：分身冲门团', cx, safe.top + 32, w - 28);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText('蛋仔江湖：分身冲门团', cx, safe.top + 32, w - 28);

      drawBadge(ctx, cx, safe.top + 72, '⛩️ 选×2分身神功还是咸鱼神兵? 率百蛋撞飞小丑!', {
        bg: 'rgba(20, 12, 8, 0.84)',
        color: '#FFD43B',
        border: 'rgba(255, 212, 59, 0.55)',
        fontSize: 13.5,
        h: 31,
        maxWidth: bridge.getSymSafeWidth(safe.top + 72, 14),
      });

      drawFeedTrialBar(ctx, cx, ctaRect.y - 20, taps, 3, {
        idleText: '👆 点上方神门试选神功',
        progressPrefix: '🥚 大军集结',
        doneText: '🔥 百蛋神军就位! 点下方撞飞小丑',
        maxWidth: Math.min(268, bridge.getSymSafeWidth(ctaRect.y - 20, 16)),
      });

      const pulse = 1 + Math.sin(t * 5.2) * 0.028;
      ctx.translate(cx, ctaRect.y + ctaRect.h * 0.5);
      ctx.scale(pulse, pulse);
      ctx.translate(-cx, -(ctaRect.y + ctaRect.h * 0.5));
      drawPillButton(ctx, ctaRect, '率百蛋冲门开战 ▶', {
        icon: '⛩️',
        bg: '#FFD43B',
        bgBottom: '#F59E0B',
        text: '#111827',
        fontSize: 21,
        shimmer: t,
      });
      ctx.restore();

      juice.draw(ctx);
    },
    cancel() {},
  };
}
