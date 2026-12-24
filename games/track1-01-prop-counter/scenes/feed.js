import { createAudio } from '../../../shared/audio.js';
import { createAssetBank } from '../../../shared/assets.js';
import {
  hitRect,
  drawSprite,
  drawPillButton,
  drawBadge,
  createJuice,
} from '../../../shared/canvas-ui.js';

const HERO_IDS = ['yellow', 'red', 'pink', 'blue'];

export function createFeed(progress, bridge) {
  const audio = progress._audio || (progress._audio = createAudio());
  const assets = progress._assets || (progress._assets = createAssetBank());
  const juice = createJuice();

  assets.preload([
    ['eggies', 'yellow_pose'],
    ['eggies', 'red_cheer'],
    ['eggies', 'pink_pose'],
    ['eggies', 'blue_pose'],
    ['props', 'prop_fish'],
    ['props', 'prop_headphones'],
    ['hunters', 'clown'],
    ['hunters', 'catgirl'],
    ['survivors', 'doctor'],
    ['survivors', 'magician'],
  ]);

  let t = 0;
  let bounce = 0;
  let taps = 0;
  let ctaRect = { x: 0, y: 0, w: 244, h: 64 };
  let bgCacheKey = '';
  let bgGrad = null;

  const GEMS = [
    { a: 0.4, r: 124, gold: true },
    { a: 1.4, r: 136, gold: false },
    { a: 2.3, r: 120, gold: true },
    { a: 3.5, r: 132, gold: true },
    { a: 4.6, r: 128, gold: false },
    { a: 5.5, r: 138, gold: true },
  ];

  return {
    playable() { return true; },
    layout(w, h) {
      const safe = bridge.getSafeRect();
      const ctaY = Math.min(safe.bottom - 70, h * 0.75);
      const safeW = bridge.getSymSafeWidth(ctaY + 32, 22);
      const bw = Math.min(262, Math.max(176, safeW - 16));
      ctaRect = { x: w * 0.5 - bw * 0.5, y: ctaY, w: bw, h: 64 };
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
      progress.selectedEggy = HERO_IDS[taps % HERO_IDS.length];
      bounce = 1;
      audio.play('fish_slap', 0.75, 1.05);
      juice.burst(pt.x, pt.y, 14, ['#FFD43B', '#38BDF8', '#FF7EB6', '#FFFFFF']);
      juice.ring(pt.x, pt.y, 72, '#FFD43B');
      juice.floatText(pt.x, pt.y - 24, '啪! 爽割!', '#FFD43B', 24);
    },
    draw(ctx, w, h) {
      const safe = bridge.getSafeRect();
      const key = `${w}|${h}`;
      if (key !== bgCacheKey) {
        bgCacheKey = key;
        bgGrad = ctx.createLinearGradient(0, 0, 0, h);
        bgGrad.addColorStop(0, '#090718');
        bgGrad.addColorStop(0.52, '#171136');
        bgGrad.addColorStop(1, '#0b081d');
      }
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      // Subtle haunted cobblestone grid
      ctx.save();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
      ctx.lineWidth = 1.5;
      const step = 48;
      for (let x = 24; x < w; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 24; y < h; y += step) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      ctx.restore();

      const cx = w * 0.5;
      const cy = safe.top + 104 + (ctaRect.y - 36 - (safe.top + 104)) * 0.5;
      const orbitR = Math.min(92, w * 0.235);

      // Glowing golden mowing whirlwind track
      ctx.save();
      ctx.fillStyle = 'rgba(250, 204, 21, 0.09)';
      ctx.beginPath();
      ctx.arc(cx, cy, orbitR + 20, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 212, 59, 0.42)';
      ctx.lineWidth = 3;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.arc(cx, cy, orbitR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Scattered glowing XP gems being pulled in
      for (let i = 0; i < GEMS.length; i++) {
        const g = GEMS[i];
        const pulseR = g.r + Math.sin(t * 3.5 + i) * 7;
        const gx = cx + Math.cos(g.a + t * 0.35) * pulseR;
        const gy = cy + Math.sin(g.a + t * 0.35) * pulseR * 0.85;
        ctx.fillStyle = g.gold ? '#FFD43B' : '#38BDF8';
        ctx.beginPath();
        ctx.moveTo(gx, gy - 7);
        ctx.lineTo(gx + 6, gy);
        ctx.lineTo(gx, gy + 7);
        ctx.lineTo(gx - 6, gy);
        ctx.closePath();
        ctx.fill();
      }

      // Knocked-back Hunters at left & right edges of the Salted-Fish whirlwind!
      const knockL = Math.abs(Math.sin(t * 4.5)) * 16;
      const knockR = Math.abs(Math.cos(t * 4.5)) * 16;
      const leftHx = Math.max(46, cx - orbitR - 36 - knockL);
      const rightHx = Math.min(w - 46, cx + orbitR + 36 + knockR);
      drawSprite(ctx, assets.getHunter('clown'), leftHx, cy - 16, 78, 86, {
        rot: -0.22 - knockL * 0.012,
        shadow: true,
      });
      drawSprite(ctx, assets.getHunter('catgirl'), rightHx, cy + 14, 76, 84, {
        rot: 0.22 + knockR * 0.012,
        flipX: true,
        shadow: true,
      });

      // Hero Eggy in center
      const heroId = HERO_IDS[taps % HERO_IDS.length];
      const squash = bounce > 0 ? Math.sin(bounce * Math.PI) * 0.2 : 0;
      const bob = Math.sin(t * 4) * 6;
      drawSprite(ctx, assets.getEggy(heroId, 'pose'), cx, cy + bob, 108, 108, {
        scaleX: 1 + squash,
        scaleY: 1 - squash * 0.8,
        shadow: true,
      });

      // 3 Spinning Golden Salted-Fish Blades with fiery arc trails!
      const spinBase = t * 6.4;
      for (let k = 0; k < 3; k++) {
        const ang = spinBase + (k * Math.PI * 2) / 3;
        ctx.strokeStyle = 'rgba(255, 184, 0, 0.52)';
        ctx.lineWidth = 8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(cx, cy, orbitR, ang - 0.58, ang - 0.06);
        ctx.stroke();

        const fx = cx + Math.cos(ang) * orbitR;
        const fy = cy + Math.sin(ang) * orbitR;
        drawSprite(ctx, assets.getProp('prop_fish'), fx, fy, 58, 58, {
          rot: ang + Math.PI * 0.5,
        });
      }
      ctx.restore();

      // Top title & crispy 1-line visual badge
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 30px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      ctx.lineWidth = 7;
      ctx.strokeStyle = 'rgba(9, 7, 24, 0.9)';
      ctx.strokeText('惊魂夜：咸鱼旋风割草', cx, safe.top + 32, w - 28);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText('惊魂夜：咸鱼旋风割草', cx, safe.top + 32, w - 28);

      drawBadge(ctx, cx, safe.top + 74, '🐟 自动咸鱼大风车 · 一指走位爽割百怪!', {
        bg: 'rgba(15, 23, 42, 0.82)',
        color: '#FFD43B',
        border: 'rgba(255, 212, 59, 0.48)',
        fontSize: 14,
        h: 32,
      });

      ctx.fillStyle = 'rgba(255,255,255,0.82)';
      ctx.font = '700 14px "PingFang SC", system-ui, sans-serif';
      ctx.fillText('点屏幕换蛋试刀 · 点按钮开割', cx, ctaRect.y - 18);

      const pulse = 1 + Math.sin(t * 5.2) * 0.032;
      ctx.translate(cx, ctaRect.y + ctaRect.h * 0.5);
      ctx.scale(pulse, pulse);
      ctx.translate(-cx, -(ctaRect.y + ctaRect.h * 0.5));
      drawPillButton(ctx, ctaRect, '开转咸鱼风车!', {
        icon: '🌪️',
        bg: '#FFD43B',
        bgBottom: '#F59E0B',
        text: '#111827',
        fontSize: 22,
      });
      ctx.restore();

      juice.draw(ctx);
    },
    cancel() {},
  };
}
