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

const HERO_CYCLE = ['yellow', 'red', 'pink', 'blue'];

function drawPreviewWedge(ctx, cx, cy, rx, ry, irx, iry, a0, a1, depth, topColor, sideColor, isTrap) {
  if (Math.sin((a0 + a1) * 0.5) > -0.15) {
    ctx.fillStyle = sideColor;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, a0, a1, false);
    ctx.ellipse(cx, cy + depth, rx, ry, 0, a1, a0, true);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = topColor;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, a0, a1, false);
  ctx.ellipse(cx, cy, irx, iry, 0, a1, a0, true);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = isTrap ? '#EF4444' : 'rgba(255,255,255,0.42)';
  ctx.lineWidth = isTrap ? 2 : 1.4;
  ctx.stroke();
}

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
  ]);

  let t = 0;
  let slamAnim = 0;
  let floorDepth = 0;
  let taps = 0;
  let ctaRect = { x: 75, y: 520, w: 240, h: 60 };
  let bgCacheKey = '';
  let bgGrad = null;

  const RING_COLORS = [
    { top: '#38BDF8', side: '#0369A1' },
    { top: '#FACC15', side: '#B45309' },
    { top: '#F472B6', side: '#9D174D' },
    { top: '#FB923C', side: '#C2410C' },
    { top: '#34D399', side: '#047857' },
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
      slamAnim = Math.max(0, slamAnim - dt * 3.8);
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
      floorDepth += 2;
      progress.feedTaps = taps;
      progress.selectedEggy = HERO_CYCLE[taps % HERO_CYCLE.length];
      slamAnim = 1;
      audio.play('crack', 0.78, 1.12);
      audio.play('slam', 0.72, 1.04 + (taps % 3) * 0.06);
      juice.punch(9, 0, 1, 0.022);
      juice.slash(pt.x, pt.y, Math.PI * 0.5, 86, '#FDE047', 7);
      juice.burst(pt.x, pt.y, 18, ['#FFD43B', '#FB923C', '#38BDF8', '#FFFFFF']);
      juice.ring(pt.x, pt.y, 84, '#FB923C');
      const callouts = ['☄️ 连穿2层! 烈焰流星!', '💥 轰碎熔岩层 -4F!', '🔥 无敌陨石下坠!'];
      juice.floatText(pt.x, pt.y - 24, callouts[(taps - 1) % callouts.length], '#FFD43B', 24);
    },
    draw(ctx, w, h) {
      const safe = bridge.getSafeRect();
      const key = `${w}|${h}`;
      if (key !== bgCacheKey) {
        bgCacheKey = key;
        bgGrad = ctx.createLinearGradient(0, 0, 0, h);
        bgGrad.addColorStop(0, '#090d1f');
        bgGrad.addColorStop(0.5, '#1b1440');
        bgGrad.addColorStop(1, '#260d18');
      }
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      const cx = w * 0.5;
      const topRingY = safe.top + 236;
      const rightLimit = bridge.getRightSafeX(topRingY + 86, 22);
      const stageCx = Math.min(cx, (22 + rightLimit) * 0.5);
      const rx = Math.min(126, rightLimit - stageCx - 6, stageCx - 24);
      const ry = rx * 0.33;
      const colHalfW = 31;
      const irx = colHalfW + 3;
      const iry = irx * 0.33;
      const scrollLift = slamAnim > 0 ? (1 - slamAnim) * 0 - Math.sin(slamAnim * Math.PI) * 22 : 0;

      ctx.save();
      juice.applyShake(ctx, w, h);

      // Pass 1: Back wedges of 3 bold, well-spaced 2.5D rings
      for (let r = 2; r >= 0; r--) {
        const idx = r + floorDepth;
        const ryPos = topRingY + r * 82 + scrollLift;
        const rot = t * (idx % 2 === 0 ? 1.45 : -1.25) + idx * 0.8;
        const pal = RING_COLORS[idx % RING_COLORS.length];
        const n = 6;
        const step = (Math.PI * 2) / n;
        for (let k = 0; k < n; k++) {
          const a0 = rot + k * step + 0.03;
          const a1 = rot + (k + 1) * step - 0.03;
          if (Math.sin((a0 + a1) * 0.5) < 0) {
            const trap = k === 0 && r > 0;
            drawPreviewWedge(
              ctx, stageCx, ryPos, rx, ry, irx, iry, a0, a1, 16,
              trap ? '#1F0910' : pal.top,
              trap ? '#7F1D1D' : pal.side,
              trap,
            );
          }
        }
      }

      // Pass 2: Central Molten Castle Column
      const colTop = safe.top + 118;
      const colH = Math.max(120, ctaRect.y - 34 - colTop);
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(stageCx - colHalfW, colTop, colHalfW * 2, colH);
      ctx.fillStyle = '#334155';
      ctx.fillRect(stageCx - colHalfW + 5, colTop, 10, colH);
      ctx.strokeStyle = '#F97316';
      ctx.lineWidth = 2;
      ctx.strokeRect(stageCx - colHalfW, colTop, colHalfW * 2, colH);

      // Pass 3: Front wedges of 3 bold, well-spaced 2.5D rings
      for (let r = 2; r >= 0; r--) {
        const idx = r + floorDepth;
        const ryPos = topRingY + r * 82 + scrollLift;
        const rot = t * (idx % 2 === 0 ? 1.45 : -1.25) + idx * 0.8;
        const pal = RING_COLORS[idx % RING_COLORS.length];
        const n = 6;
        const step = (Math.PI * 2) / n;
        for (let k = 0; k < n; k++) {
          const a0 = rot + k * step + 0.03;
          const a1 = rot + (k + 1) * step - 0.03;
          if (Math.sin((a0 + a1) * 0.5) >= 0) {
            const trap = k === 0 && r > 0;
            drawPreviewWedge(
              ctx, stageCx, ryPos, rx, ry, irx, iry, a0, a1, 16,
              trap ? '#1F0910' : pal.top,
              trap ? '#991B1B' : pal.side,
              trap,
            );
          }
        }
      }

      // Flaming Meteor Eggy + Spinning Salted-Fish bouncing/slamming above top ring!
      const hop = slamAnim > 0
        ? -Math.sin(slamAnim * Math.PI) * 18
        : Math.abs(Math.sin(t * 5.4)) * 30;
      const ey = topRingY + ry * 0.65 - 30 - hop;
      const heroId = HERO_CYCLE[taps % HERO_CYCLE.length];

      // Blazing fiery meteor tail + golden aura
      const flameGrad = ctx.createLinearGradient(stageCx, ey - 74, stageCx, ey + 28);
      flameGrad.addColorStop(0, 'rgba(249, 115, 22, 0)');
      flameGrad.addColorStop(0.55, 'rgba(251, 146, 60, 0.36)');
      flameGrad.addColorStop(1, 'rgba(250, 204, 21, 0.58)');
      ctx.fillStyle = flameGrad;
      ctx.beginPath();
      ctx.moveTo(stageCx - 38, ey + 6);
      ctx.quadraticCurveTo(stageCx, ey - 86, stageCx + 38, ey + 6);
      ctx.arc(stageCx, ey + 4, 42, 0, Math.PI);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(stageCx, ey, 45 + Math.sin(t * 12) * 3, 0, Math.PI * 2);
      ctx.stroke();

      drawSprite(ctx, assets.getEggy(heroId, 'pose'), stageCx, ey, 86, 86, { shadow: true });
      drawSprite(
        ctx,
        assets.getProp('prop_fish'),
        stageCx + Math.cos(t * 11) * 44,
        ey + Math.sin(t * 11) * 18,
        44,
        44,
        { rot: t * 11 },
      );

      if (taps === 0) {
        drawFeedFingerCue(ctx, stageCx, topRingY + 8, t, '点我流星试砸');
      }
      ctx.restore();

      // Title, Viral Hook Badge, 3-Tap Awakening Bar & Shimmer CTA
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 29px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      ctx.lineWidth = 7;
      ctx.strokeStyle = 'rgba(9, 13, 31, 0.92)';
      ctx.strokeText('惊魂电梯：一指砸穿千层塔', cx, safe.top + 32, w - 24);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText('惊魂电梯：一指砸穿千层塔', cx, safe.top + 32, w - 24);

      drawBadge(ctx, cx, safe.top + 72, '☄️ 连穿2层化身烈焰流星! 一指轰碎千层熔岩塔', {
        bg: 'rgba(15, 23, 42, 0.86)',
        color: '#FFD43B',
        border: 'rgba(255, 212, 59, 0.55)',
        fontSize: 13.5,
        h: 31,
        maxWidth: bridge.getSymSafeWidth(safe.top + 72, 14),
      });

      drawFeedTrialBar(ctx, cx, ctaRect.y - 20, taps, 3, {
        idleText: '👆 点塔层试砸烈焰流星',
        progressPrefix: '☄️ 流星连穿',
        doneText: '🔥 陨石形态觉醒! 点下方轰穿千层',
        maxWidth: Math.min(268, bridge.getSymSafeWidth(ctaRect.y - 20, 16)),
      });

      const pulse = 1 + Math.sin(t * 5.2) * 0.028;
      ctx.translate(cx, ctaRect.y + ctaRect.h * 0.5);
      ctx.scale(pulse, pulse);
      ctx.translate(-cx, -(ctaRect.y + ctaRect.h * 0.5));
      drawPillButton(ctx, ctaRect, '一指砸穿千层 ▶', {
        icon: '☄️',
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
