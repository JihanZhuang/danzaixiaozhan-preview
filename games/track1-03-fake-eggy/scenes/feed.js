import { createAudio } from '../../../shared/audio.js';
import { createAssetBank } from '../../../shared/assets.js';
import {
  hitRect,
  drawSprite,
  drawPillButton,
  drawBadge,
  createJuice,
} from '../../../shared/canvas-ui.js';

const HERO_CYCLE = ['yellow', 'red', 'pink', 'blue'];

function drawPreviewWedge(ctx, cx, cy, rx, ry, irx, iry, a0, a1, depth, topColor, sideColor, isTrap) {
  // 3D extruded outer lip when facing front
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
    ['hunters', 'clown'],
  ]);

  let t = 0;
  let bounce = 0;
  let taps = 0;
  let ctaRect = { x: 0, y: 0, w: 244, h: 64 };
  let bgCacheKey = '';
  let bgGrad = null;

  const RING_COLORS = [
    { top: '#38BDF8', side: '#0369A1' },
    { top: '#FACC15', side: '#B45309' },
    { top: '#F472B6', side: '#9D174D' },
    { top: '#34D399', side: '#047857' },
  ];

  return {
    playable() { return true; },
    layout(w, h) {
      const safe = bridge.getSafeRect();
      const ctaY = Math.min(safe.bottom - 70, h * 0.76);
      const safeW = bridge.getSymSafeWidth(ctaY + 32, 22);
      const bw = Math.min(262, Math.max(176, safeW - 16));
      ctaRect = { x: w * 0.5 - bw * 0.5, y: ctaY, w: bw, h: 64 };
    },
    update(dt) {
      t += dt;
      bounce = Math.max(0, bounce - dt * 4);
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
      progress.selectedEggy = HERO_CYCLE[taps % HERO_CYCLE.length];
      bounce = 1;
      audio.play('crack', 0.75, 1.15);
      juice.burst(pt.x, pt.y, 14, ['#FFD43B', '#38BDF8', '#F472B6', '#FFFFFF']);
      juice.ring(pt.x, pt.y, 72, '#FFD43B');
      juice.floatText(pt.x, pt.y - 24, '咔嚓! 爽砸!', '#FFD43B', 24);
    },
    draw(ctx, w, h) {
      const safe = bridge.getSafeRect();
      const key = `${w}|${h}`;
      if (key !== bgCacheKey) {
        bgCacheKey = key;
        bgGrad = ctx.createLinearGradient(0, 0, 0, h);
        bgGrad.addColorStop(0, '#090d1f');
        bgGrad.addColorStop(0.5, '#1b1440');
        bgGrad.addColorStop(1, '#0b0f24');
      }
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      const cx = w * 0.5;
      const topRingY = safe.top + 250;
      const rx = Math.min(144, w * 0.37);
      const ry = rx * 0.33;
      const colHalfW = 34;
      const irx = colHalfW + 3;
      const iry = irx * 0.33;

      // Pass 1: Back wedges of 3 bold, well-spaced 2.5D rings
      for (let r = 2; r >= 0; r--) {
        const ryPos = topRingY + r * 86;
        const rot = t * (r % 2 === 0 ? 1.4 : -1.2) + r * 0.8;
        const pal = RING_COLORS[r % RING_COLORS.length];
        const n = 6;
        const step = (Math.PI * 2) / n;
        for (let k = 0; k < n; k++) {
          const a0 = rot + k * step + 0.03;
          const a1 = rot + (k + 1) * step - 0.03;
          if (Math.sin((a0 + a1) * 0.5) < 0) {
            const trap = k === 0 && r > 0;
            drawPreviewWedge(
              ctx, cx, ryPos, rx, ry, irx, iry, a0, a1, 16,
              trap ? '#1F0910' : pal.top,
              trap ? '#7F1D1D' : pal.side,
              trap,
            );
          }
        }
      }

      // Pass 2: Central Haunted Castle Column
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(cx - colHalfW, safe.top + 125, colHalfW * 2, ctaRect.y - safe.top - 125);
      ctx.fillStyle = '#334155';
      ctx.fillRect(cx - colHalfW + 5, safe.top + 125, 10, ctaRect.y - safe.top - 125);
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 2;
      ctx.strokeRect(cx - colHalfW, safe.top + 125, colHalfW * 2, ctaRect.y - safe.top - 125);

      // Pass 3: Front wedges of 3 bold, well-spaced 2.5D rings
      for (let r = 2; r >= 0; r--) {
        const ryPos = topRingY + r * 86;
        const rot = t * (r % 2 === 0 ? 1.4 : -1.2) + r * 0.8;
        const pal = RING_COLORS[r % RING_COLORS.length];
        const n = 6;
        const step = (Math.PI * 2) / n;
        for (let k = 0; k < n; k++) {
          const a0 = rot + k * step + 0.03;
          const a1 = rot + (k + 1) * step - 0.03;
          if (Math.sin((a0 + a1) * 0.5) >= 0) {
            const trap = k === 0 && r > 0;
            drawPreviewWedge(
              ctx, cx, ryPos, rx, ry, irx, iry, a0, a1, 16,
              trap ? '#1F0910' : pal.top,
              trap ? '#991B1B' : pal.side,
              trap,
            );
          }
        }
      }

      // Flaming Golden Eggy + Spinning Salted-Fish Meteor bouncing above top ring!
      const hop = Math.abs(Math.sin(t * 5.2)) * 34 + (bounce > 0 ? Math.sin(bounce * Math.PI) * 18 : 0);
      const ey = topRingY + ry * 0.65 - 32 - hop;
      const heroId = HERO_CYCLE[taps % HERO_CYCLE.length];

      // Blazing golden meteor aura
      ctx.save();
      ctx.fillStyle = 'rgba(250, 204, 21, 0.25)';
      ctx.beginPath();
      ctx.arc(cx, ey, 48 + Math.sin(t * 12) * 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();

      drawSprite(ctx, assets.getEggy(heroId, 'pose'), cx, ey, 88, 88, { shadow: true });
      drawSprite(
        ctx,
        assets.getProp('prop_fish'),
        cx + Math.cos(t * 11) * 46,
        ey + Math.sin(t * 11) * 20,
        46,
        46,
        { rot: t * 11 },
      );

      // Title, Badge & CTA
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 29px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      ctx.lineWidth = 7;
      ctx.strokeStyle = 'rgba(9, 13, 31, 0.92)';
      ctx.strokeText('惊魂电梯：一指砸穿千层塔', cx, safe.top + 32, w - 24);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText('惊魂电梯：一指砸穿千层塔', cx, safe.top + 32, w - 24);

      drawBadge(ctx, cx, safe.top + 74, '🔥 滑屏转塔躲尖刺 · 按住变陨石砸飞Boss!', {
        bg: 'rgba(15, 23, 42, 0.84)',
        color: '#FFD43B',
        border: 'rgba(255, 212, 59, 0.48)',
        fontSize: 13.5,
        h: 32,
      });

      ctx.fillStyle = 'rgba(255,255,255,0.82)';
      ctx.font = '700 14px "PingFang SC", system-ui, sans-serif';
      ctx.fillText('点一下换蛋试砸 · 点按钮开砸', cx, ctaRect.y - 18);

      const pulse = 1 + Math.sin(t * 5.2) * 0.032;
      ctx.translate(cx, ctaRect.y + ctaRect.h * 0.5);
      ctx.scale(pulse, pulse);
      ctx.translate(-cx, -(ctaRect.y + ctaRect.h * 0.5));
      drawPillButton(ctx, ctaRect, '按住一砸到底!', {
        icon: '☄️',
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
