import { createAssetBank } from '../../../shared/assets.js';
import { createAudio } from '../../../shared/audio.js';
import {
  createJuice,
  drawBadge,
  drawPillButton,
  drawSprite,
  hitRect,
  roundRectPath,
} from '../../../shared/canvas-ui.js';

function drawMiniLantern(ctx, x, y, r, sway) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(sway);
  ctx.strokeStyle = '#FFD43B';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -r * 1.6);
  ctx.lineTo(0, -r * 0.9);
  ctx.stroke();

  const g = ctx.createRadialGradient(-r * 0.25, -r * 0.15, 2, 0, 0, r * 1.15);
  g.addColorStop(0, '#FF8787');
  g.addColorStop(0.55, '#E03131');
  g.addColorStop(1, '#8C0B17');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.05, r * 0.88, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,212,59,0.7)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#FFD43B';
  roundRectPath(ctx, -r * 0.45, -r * 0.96, r * 0.9, r * 0.22, 3);
  ctx.fill();
  roundRectPath(ctx, -r * 0.42, r * 0.74, r * 0.84, r * 0.2, 3);
  ctx.fill();
  ctx.strokeStyle = '#FFD43B';
  ctx.beginPath();
  ctx.moveTo(0, r * 0.94);
  ctx.lineTo(0, r * 1.55);
  ctx.stroke();
  ctx.restore();
}

function drawTowerLayer(ctx, cx, cy, w, h, kind, shimmer) {
  const x = cx - w / 2;
  const y = cy - h / 2;
  ctx.save();

  // Drop shadow
  ctx.fillStyle = 'rgba(30, 2, 8, 0.34)';
  roundRectPath(ctx, x + 3, y + 5, w, h, 8);
  ctx.fill();

  if (kind === 'redpacket') {
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, '#F03E3E');
    g.addColorStop(1, '#9B0A1A');
    ctx.fillStyle = g;
    roundRectPath(ctx, x, y, w, h, 8);
    ctx.fill();
    ctx.strokeStyle = '#FFD43B';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,212,59,0.7)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(x + 8, y + 4);
    ctx.lineTo(cx, y + h * 0.62);
    ctx.lineTo(x + w - 8, y + 4);
    ctx.stroke();

    ctx.fillStyle = '#FFD43B';
    ctx.beginPath();
    ctx.arc(cx, y + h * 0.56, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8C0B17';
    ctx.font = '900 10px "PingFang SC", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('福', cx, y + h * 0.56 + 0.5);
  } else if (kind === 'niangao') {
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, '#FFFBEB');
    g.addColorStop(0.55, '#FDE68A');
    g.addColorStop(1, '#D97706');
    ctx.fillStyle = g;
    roundRectPath(ctx, x, y, w, h, 9);
    ctx.fill();
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    roundRectPath(ctx, x + 8, y + 4, w - 16, h * 0.28, 4);
    ctx.fill();
  } else {
    // Gold ingot bullion brick
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, '#FFF3BF');
    g.addColorStop(0.35, '#FFD43B');
    g.addColorStop(1, '#B45309');
    ctx.fillStyle = g;
    roundRectPath(ctx, x, y, w, h, 8);
    ctx.fill();
    ctx.strokeStyle = '#FFF9DB';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Inner bevel
    ctx.strokeStyle = 'rgba(146,64,14,0.45)';
    ctx.lineWidth = 1.5;
    roundRectPath(ctx, x + 6, y + 5, w - 12, h - 10, 5);
    ctx.stroke();

    // Moving sheen highlight
    const sheenX = x + 16 + ((Math.sin(shimmer * 2.4) * 0.5 + 0.5) * Math.max(10, w - 52));
    ctx.fillStyle = 'rgba(255,255,255,0.38)';
    ctx.beginPath();
    ctx.moveTo(sheenX, y + 2);
    ctx.lineTo(sheenX + 16, y + 2);
    ctx.lineTo(sheenX + 6, y + h - 2);
    ctx.lineTo(sheenX - 10, y + h - 2);
    ctx.closePath();
    ctx.fill();

    // Medallion
    ctx.fillStyle = '#92400E';
    ctx.beginPath();
    ctx.arc(cx, cy, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFF3BF';
    ctx.font = '900 11px "PingFang SC", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('發', cx, cy + 0.5);
  }
  ctx.restore();
}

export function createFeed(progress, bridge) {
  const assets = progress.assets || (progress.assets = createAssetBank());
  const audio = progress.audio || (progress.audio = createAudio());
  assets.preload([
    ['eggies', 'yellow_pose'],
    ['eggies', 'red_cheer'],
    ['eggies', 'pink_pose'],
  ]);

  const juice = createJuice();
  let t = 0;
  let bounce = 0;
  let taps = 0;
  let ctaRect = { x: 0, y: 0, w: 236, h: 64 };
  const flyingCoins = [];

  function spawnCoinShower(cx, cy) {
    for (let i = 0; i < 12; i++) {
      const a = -Math.PI * (0.18 + Math.random() * 0.64);
      const sp = 180 + Math.random() * 210;
      flyingCoins.push({
        x: cx + (Math.random() - 0.5) * 44,
        y: cy,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 60,
        r: 8 + (i % 3) * 1.8,
        spin: Math.random() * Math.PI * 2,
        vspin: 8 + Math.random() * 7,
        life: 0.95,
      });
    }
  }

  return {
    playable() { return true; },
    layout(w, h) {
      const safeW = bridge.getSymSafeWidth(h * 0.75, 22);
      const bw = Math.min(264, Math.max(172, safeW - 16));
      ctaRect = { x: w / 2 - bw / 2, y: h * 0.73, w: bw, h: 64 };
    },
    update(dt) {
      t += dt;
      bounce = Math.max(0, bounce - dt * 3.4);
      for (let i = flyingCoins.length - 1; i >= 0; i--) {
        const c = flyingCoins[i];
        c.life -= dt;
        if (c.life <= 0) {
          flyingCoins.splice(i, 1);
          continue;
        }
        c.vy += 640 * dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.spin += c.vspin * dt;
      }
      juice.update(dt);
    },
    pointer(type, pt) {
      if (type !== 'pointerdown') return;
      audio.unlock();
      if (hitRect(pt, ctaRect)) {
        audio.play('win', 0.72);
        bridge.enterDetail();
        return;
      }
      // Strictly independent single-tap preview bounce & gold coin shower
      taps++;
      progress.feedTaps = taps;
      bounce = 1;
      audio.play('coin', 0.76, 1.02);
      audio.play('pop', 0.65, 1.0);
      spawnCoinShower(pt.x, pt.y - 12);
      juice.burst(pt.x, pt.y, 16, ['#FFD43B', '#FFF3BF', '#FF595E', '#FF922B'], 260, 6.5);
      juice.ring(pt.x, pt.y, 78, '#FFD43B');
      juice.floatText(pt.x, pt.y - 24, '🪙 暴富金砖!', '#FFD43B', 25);
    },
    draw(ctx, w, h) {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#33040B');
      grad.addColorStop(0.52, '#7F0A17');
      grad.addColorStop(1, '#B91C1C');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Warm golden palace glow behind tower
      const glow = ctx.createRadialGradient(w * 0.5, h * 0.48, 18, w * 0.5, h * 0.48, w * 0.56);
      glow.addColorStop(0, 'rgba(255, 212, 59, 0.32)');
      glow.addColorStop(1, 'rgba(255, 212, 59, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);

      // Rising festive sparkles & swaying lanterns
      ctx.save();
      for (let i = 0; i < 18; i++) {
        const sx = ((i * 67.3 + Math.sin(t + i) * 18) % (w + 30)) - 15;
        const sy = h - ((i * 93 + t * 34) % (h + 40));
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,212,59,0.28)' : 'rgba(255,243,191,0.18)';
        ctx.beginPath();
        ctx.arc(sx, sy, 2 + (i % 4), 0, Math.PI * 2);
        ctx.fill();
      }
      drawMiniLantern(ctx, 42, 74, 20, Math.sin(t * 2.1) * 0.14);
      drawMiniLantern(ctx, w - 42, 74, 20, Math.sin(t * 2.1 + 1.2) * 0.14);
      ctx.restore();

      const safe = bridge.getSafeRect();
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 32px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      ctx.lineWidth = 7;
      ctx.strokeStyle = 'rgba(66,5,13,0.92)';
      ctx.strokeText('新春金砖叠叠乐', w / 2, safe.top + 36);
      ctx.fillStyle = '#FFD43B';
      ctx.fillText('新春金砖叠叠乐', w / 2, safe.top + 36);

      drawBadge(ctx, w / 2, safe.top + 80, '🏯 单指点按堆金砖 · 完美贴合冲上天宫!', {
        bg: 'rgba(58,5,11,0.68)',
        color: '#FFF3BF',
        border: '#FFD43B',
        fontSize: 14,
        h: 32,
      });

      // Imperial pedestal + 3-layer stacked gold-ingot & red-packet tower
      const towerBounce = bounce > 0 ? Math.sin(bounce * Math.PI) * 10 : 0;
      const baseTopY = h * 0.61 + towerBounce * 0.35;
      const layerH = 32;

      // Imperial red-gold pedestal foundation
      ctx.fillStyle = '#580610';
      roundRectPath(ctx, w / 2 - 118, baseTopY, 236, 22, 8);
      ctx.fill();
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Layer 1: Festive Red Packet Block
      drawTowerLayer(ctx, w / 2, baseTopY - layerH * 0.5, 196, layerH, 'redpacket', t);
      // Layer 2: Crispy Glazed Niangao / Gold Bullion
      drawTowerLayer(ctx, w / 2, baseTopY - layerH * 1.5 - towerBounce * 0.25, 172, layerH, 'niangao', t + 1);
      // Layer 3: Gleaming Gold Ingot Bullion Brick
      drawTowerLayer(ctx, w / 2, baseTopY - layerH * 2.5 - towerBounce * 0.55, 150, layerH, 'gold', t + 2);

      // Smiling Official Eggy (`yellow_pose`) bouncing happily atop the 3-layer tower!
      const idleHop = Math.abs(Math.sin(t * 3.4)) * 10;
      const tapJump = bounce > 0 ? Math.sin(bounce * Math.PI) * 44 : 0;
      const squash = bounce > 0 ? Math.sin(bounce * Math.PI * 2) * 0.16 : 0;
      const eggyY = baseTopY - layerH * 3 - 56 - idleHop - tapJump;

      // Auspicious halo above Eggy
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(w / 2, eggyY - 64, 24, 7, 0, 0, Math.PI * 2);
      ctx.stroke();

      drawSprite(ctx, assets.getEggy('yellow', 'pose'), w / 2, eggyY, 148, 148, {
        scaleX: 1 + squash,
        scaleY: 1 - squash * 0.8,
        rot: Math.sin(t * 2.8) * 0.06,
        shadow: true,
      });

      // Flying showered gold coins
      for (const c of flyingCoins) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, c.life * 1.6));
        ctx.translate(c.x, c.y);
        ctx.scale(Math.max(0.22, Math.abs(Math.cos(c.spin))), 1);
        ctx.fillStyle = '#FFD43B';
        ctx.beginPath();
        ctx.arc(0, 0, c.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFF3BF';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#92400E';
        ctx.fillRect(-2.5, -2.5, 5, 5);
        ctx.restore();
      }

      ctx.fillStyle = '#FFF3BF';
      ctx.font = '700 14.5px "PingFang SC", system-ui, sans-serif';
      ctx.fillText('点一下蛋仔撒金币 · 点下方堆暴富金塔!', w / 2, ctaRect.y - 20);

      const pulse = 1 + Math.sin(t * 5.2) * 0.032;
      ctx.translate(w / 2, ctaRect.y + ctaRect.h / 2);
      ctx.scale(pulse, pulse);
      ctx.translate(-w / 2, -(ctaRect.y + ctaRect.h / 2));
      drawPillButton(ctx, ctaRect, '开堆暴富金塔!', {
        bg: '#FFD43B',
        bgBottom: '#F59E0B',
        text: '#5A0812',
        border: '#FFF3BF',
        fontSize: 22,
        icon: '🪙',
      });
      ctx.restore();

      juice.draw(ctx);
    },
    cancel() {},
  };
}
