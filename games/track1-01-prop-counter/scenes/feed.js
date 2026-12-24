import { createAudio } from '../../../shared/audio.js';
import { createAssetBank } from '../../../shared/assets.js';
import {
  hitRect,
  drawSprite,
  drawPillButton,
  drawBadge,
  drawFeedFingerCue,
  drawFeedTrialBar,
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
    ['hunters', 'clown'],
    ['hunters', 'catgirl'],
  ]);

  let t = 0;
  let bounce = 0;
  let taps = 0;
  let ctaRect = { x: 75, y: 520, w: 240, h: 60 };
  let bgCacheKey = '';
  let bgGrad = null;

  const GEMS = [
    { a: 0.4, r: 108, gold: true },
    { a: 1.4, r: 118, gold: false },
    { a: 2.3, r: 104, gold: true },
    { a: 3.5, r: 114, gold: true },
    { a: 4.6, r: 110, gold: false },
    { a: 5.5, r: 120, gold: true },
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
      progress.selectedEggy = HERO_IDS[taps % HERO_IDS.length];
      bounce = 1;
      audio.play('fish_slap', 0.78, 1.04 + (taps % 3) * 0.05);
      audio.playCombo('combo', taps, 0.65);
      juice.punch(7, 0, 1, 0.016);
      juice.slash(pt.x, pt.y, 0.45, 76, '#FFD43B', 6);
      juice.burst(pt.x, pt.y, 16, ['#FFD43B', '#FB923C', '#38BDF8', '#FFFFFF']);
      juice.ring(pt.x, pt.y, 88, '#FFD43B');
      const callouts = ['🌪️ 烈焰旋风 +188!', '🐟 击退小丑双杀!', '🔥 6把神兵觉醒!'];
      juice.floatText(pt.x, pt.y - 24, callouts[(taps - 1) % callouts.length], '#FFD43B', 24);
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
      const cy = safe.top + 104 + (ctaRect.y - 40 - (safe.top + 104)) * 0.5;
      // Keep interactive stage & right Hunter strictly clear of Douyin's right-side social column
      const rightLimit = bridge.getRightSafeX(cy, 22);
      const stageCx = Math.min(cx, (24 + rightLimit) * 0.5);
      const orbitR = Math.min(82, (rightLimit - 46) * 0.27);

      ctx.save();
      juice.applyShake(ctx, w, h);

      // Glowing golden mowing whirlwind track
      const surge = bounce > 0 ? Math.sin(bounce * Math.PI) * 14 : 0;
      ctx.fillStyle = 'rgba(251, 146, 60, 0.11)';
      ctx.beginPath();
      ctx.arc(stageCx, cy, orbitR + 20 + surge * 0.6, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 212, 59, 0.46)';
      ctx.lineWidth = 3;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.arc(stageCx, cy, orbitR + surge * 0.35, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Scattered glowing XP gems being pulled in
      for (let i = 0; i < GEMS.length; i++) {
        const g = GEMS[i];
        const pulseR = Math.min(g.r, orbitR + 26) + Math.sin(t * 3.5 + i) * 6;
        const gx = Math.min(rightLimit - 8, Math.max(16, stageCx + Math.cos(g.a + t * 0.4) * pulseR));
        const gy = cy + Math.sin(g.a + t * 0.4) * pulseR * 0.85;
        ctx.fillStyle = g.gold ? '#FFD43B' : '#38BDF8';
        ctx.beginPath();
        ctx.moveTo(gx, gy - 6.5);
        ctx.lineTo(gx + 5.5, gy);
        ctx.lineTo(gx, gy + 6.5);
        ctx.lineTo(gx - 5.5, gy);
        ctx.closePath();
        ctx.fill();
      }

      // Knocked-back Hunters at left & right edges (strictly avoiding right social column!)
      const knockL = Math.abs(Math.sin(t * 4.5)) * 12 + surge;
      const knockR = Math.abs(Math.cos(t * 4.5)) * 10 + surge;
      const leftHx = Math.max(44, stageCx - orbitR - 28 - knockL);
      const maxRightHx = bridge.getRightSafeX(cy + 14, 36);
      const rightHx = Math.min(maxRightHx, stageCx + orbitR + 26 + knockR);
      drawSprite(ctx, assets.getHunter('clown'), leftHx, cy - 16, 72, 80, {
        rot: -0.22 - knockL * 0.012,
        shadow: true,
      });
      drawSprite(ctx, assets.getHunter('catgirl'), rightHx, cy + 14, 70, 78, {
        rot: 0.22 + knockR * 0.012,
        flipX: true,
        shadow: true,
      });

      // Hero Eggy in center of whirlwind
      const heroId = HERO_IDS[taps % HERO_IDS.length];
      const squash = bounce > 0 ? Math.sin(bounce * Math.PI) * 0.2 : 0;
      const bob = Math.sin(t * 4) * 5;
      drawSprite(ctx, assets.getEggy(heroId, 'pose'), stageCx, cy + bob, 102, 102, {
        scaleX: 1 + squash,
        scaleY: 1 - squash * 0.8,
        shadow: true,
      });

      // 6 Spinning Flaming Golden Salted-Fish Blades (matches viral hook!)
      const spinBase = t * (6.6 + (bounce > 0 ? 3.2 : 0));
      const effR = orbitR + surge * 0.35;
      for (let k = 0; k < 6; k++) {
        const ang = spinBase + (k * Math.PI * 2) / 6;
        ctx.strokeStyle = k % 2 === 0 ? 'rgba(255, 184, 0, 0.58)' : 'rgba(249, 115, 22, 0.48)';
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(stageCx, cy, effR, ang - 0.42, ang - 0.05);
        ctx.stroke();

        const fx = stageCx + Math.cos(ang) * effR;
        const fy = cy + Math.sin(ang) * effR;
        drawSprite(ctx, assets.getProp('prop_fish'), fx, fy, 48, 48, {
          rot: ang + Math.PI * 0.5,
        });
      }

      if (taps === 0) {
        drawFeedFingerCue(ctx, stageCx, cy + 8, t, '点我旋风试割');
      }
      ctx.restore();

      // Top title, Viral Hook Badge, 3-Tap Awakening Bar & Shimmer CTA
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 30px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      ctx.lineWidth = 7;
      ctx.strokeStyle = 'rgba(9, 7, 24, 0.92)';
      ctx.strokeText('惊魂夜：咸鱼旋风割草', cx, safe.top + 32, w - 28);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText('惊魂夜：咸鱼旋风割草', cx, safe.top + 32, w - 28);

      drawBadge(ctx, cx, safe.top + 72, '🌪️ 6把烈焰咸鱼护体! 撑过小丑百怪围攻算你赢', {
        bg: 'rgba(15, 23, 42, 0.86)',
        color: '#FFD43B',
        border: 'rgba(255, 212, 59, 0.55)',
        fontSize: 13.5,
        h: 31,
        maxWidth: bridge.getSymSafeWidth(safe.top + 72, 14),
      });

      drawFeedTrialBar(ctx, cx, ctaRect.y - 20, taps, 3, {
        idleText: '👆 点屏幕试转咸鱼风车',
        progressPrefix: '🌪️ 旋风觉醒',
        doneText: '🔥 6把神兵已满! 点下方进全屏开割',
        maxWidth: Math.min(268, bridge.getSymSafeWidth(ctaRect.y - 20, 16)),
      });

      const pulse = 1 + Math.sin(t * 5.2) * 0.028;
      ctx.translate(cx, ctaRect.y + ctaRect.h * 0.5);
      ctx.scale(pulse, pulse);
      ctx.translate(-cx, -(ctaRect.y + ctaRect.h * 0.5));
      drawPillButton(ctx, ctaRect, '立即全屏开割 ▶', {
        icon: '🌪️',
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
