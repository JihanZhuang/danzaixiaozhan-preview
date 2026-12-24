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

function drawCaishenWingedCrown(ctx, cx, cy, scale = 1) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  for (const s of [-1, 1]) {
    ctx.fillStyle = '#FFD43B';
    roundRectPath(ctx, s > 0 ? 18 : -46, -4, 28, 7, 3.5);
    ctx.fill();
    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.ellipse(s * 44, -1, 13, 7.5, s * -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFD43B';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  const g = ctx.createLinearGradient(0, -24, 0, 8);
  g.addColorStop(0, '#FF595E');
  g.addColorStop(1, '#9B0A1A');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 3, 24, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#FFD43B';
  ctx.lineWidth = 2.6;
  ctx.stroke();

  ctx.fillStyle = '#FFD43B';
  ctx.beginPath();
  ctx.ellipse(0, -3, 12, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFBEB';
  ctx.beginPath();
  ctx.arc(0, -7, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSnackIcon(ctx, kind, x, y, r) {
  ctx.save();
  ctx.translate(x, y);

  // Pulsing green edible ring!
  ctx.strokeStyle = '#4ADE80';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, r + 5, 0, Math.PI * 2);
  ctx.stroke();

  if (kind === 'tanghulu') {
    ctx.strokeStyle = '#D97706';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-r * 0.6, r * 0.7);
    ctx.lineTo(r * 0.6, -r * 0.7);
    ctx.stroke();
    for (let k = -1; k <= 1; k++) {
      ctx.fillStyle = '#EF233C';
      ctx.beginPath();
      ctx.arc(k * r * 0.32, -k * r * 0.32, r * 0.32, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath();
      ctx.arc(k * r * 0.32 - 2, -k * r * 0.32 - 2, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'dumpling') {
    ctx.fillStyle = '#FDE68A';
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, r * 0.15, r * 0.72, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // Red packet
    ctx.fillStyle = '#DC2626';
    roundRectPath(ctx, -r * 0.58, -r * 0.72, r * 1.16, r * 1.44, 4);
    ctx.fill();
    ctx.strokeStyle = '#FFD43B';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
}

export function createFeed(progress, bridge) {
  const assets = progress.assets || (progress.assets = createAssetBank());
  const audio = progress.audio || (progress.audio = createAudio());
  assets.preload([
    ['eggies', 'yellow_pose'],
    ['hunters', 'clown'],
    ['hunters', 'elephant'],
    ['props', 'prop_fish'],
  ]);

  const juice = createJuice();
  let t = 0;
  let bounce = 0;
  let ctaRect = { x: 0, y: 0, w: 244, h: 64 };
  const flyingSnacks = [];

  return {
    playable() { return true; },
    layout(w, h) {
      const safeW = bridge.getSymSafeWidth(h * 0.76, 22);
      const bw = Math.min(266, Math.max(176, safeW - 16));
      ctaRect = { x: w / 2 - bw / 2, y: h * 0.75, w: bw, h: 64 };
    },
    update(dt) {
      t += dt;
      bounce = Math.max(0, bounce - dt * 3.2);
      juice.update(dt);

      for (let i = flyingSnacks.length - 1; i >= 0; i--) {
        const s = flyingSnacks[i];
        s.prog += dt * 3.2;
        if (s.prog >= 1) {
          flyingSnacks.splice(i, 1);
        }
      }
    },
    pointer(type, pt) {
      if (type !== 'pointerdown') return;
      audio.unlock();
      if (hitRect(pt, ctaRect)) {
        audio.play('win', 0.76);
        bridge.enterDetail();
        return;
      }

      // Independent single-tap vacuum preview!
      bounce = 1;
      audio.play('squish', 0.78, 1.04);
      audio.play('coin', 0.74, 1.14);
      const kinds = ['tanghulu', 'dumpling', 'redpacket'];
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI * 2 * i) / 6 + t;
        flyingSnacks.push({
          sx: pt.x + Math.cos(a) * 95,
          sy: pt.y + Math.sin(a) * 95,
          kind: kinds[i % 3],
          prog: 0,
        });
      }
      juice.ring(pt.x, pt.y, 110, '#4ADE80');
      juice.burst(pt.x, pt.y, 16, ['#FFD43B', '#4ADE80', '#FFF3BF'], 260, 6.5);
      juice.floatText(pt.x, pt.y - 26, '👑 狂吞进化 +688!', '#FFD43B', 25);
    },
    draw(ctx, w, h) {
      const safe = bridge.getSafeRect();
      const centerX = w * 0.5;
      const centerY = h * 0.46;

      // Festive Temple Fair Plaza floor background
      const bg = ctx.createRadialGradient(centerX, centerY, 24, centerX, centerY, h * 0.7);
      bg.addColorStop(0, '#8F111E');
      bg.addColorStop(0.58, '#540812');
      bg.addColorStop(1, '#290308');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Temple plaza courtyard grid tiles
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 212, 59, 0.12)';
      ctx.lineWidth = 1.5;
      for (let gx = 15; gx < w; gx += 48) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
        ctx.stroke();
      }
      for (let gy = 20; gy < h; gy += 48) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
        ctx.stroke();
      }

      // Giant pulsing Green-Gold Vacuum Ring around Titan Eggy!
      const ringR = 112 + Math.sin(t * 4) * 6 + (bounce > 0 ? Math.sin(bounce * Math.PI) * 14 : 0);
      ctx.strokeStyle = 'rgba(74, 222, 128, 0.72)';
      ctx.lineWidth = 4;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.arc(centerX, centerY + 12, ringR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Orbiting snacks getting sucked in
      const kinds = ['tanghulu', 'dumpling', 'redpacket'];
      for (let i = 0; i < 6; i++) {
        const a = t * 1.1 + (i * Math.PI * 2) / 6;
        const ox = centerX + Math.cos(a) * 108;
        const oy = centerY + 12 + Math.sin(a) * 86;
        drawSnackIcon(ctx, kinds[i % 3], ox, oy, 15);
      }

      for (let i = 0; i < flyingSnacks.length; i++) {
        const fs = flyingSnacks[i];
        const x = fs.sx + (centerX - fs.sx) * fs.prog;
        const y = fs.sy + (centerY - fs.sy) * fs.prog;
        drawSnackIcon(ctx, fs.kind, x, y, Math.max(4, 15 * (1 - fs.prog * 0.7)));
      }

      // Tiny panicking fleeing Nian-Hunters at outer corners with blazing gold 🔥 可反吞! rings!
      for (const hSpec of [
        { id: 'clown', x: w * 0.16, y: centerY - 82 },
        { id: 'elephant', x: w * 0.84, y: centerY - 78 },
      ]) {
        const wobble = Math.sin(t * 14 + hSpec.x) * 3;
        ctx.strokeStyle = '#FFD43B';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(hSpec.x + wobble, hSpec.y, 28, 0, Math.PI * 2);
        ctx.stroke();
        drawSprite(ctx, assets.getHunter(hSpec.id), hSpec.x + wobble, hSpec.y, 48, 48);
        drawBadge(ctx, hSpec.x, hSpec.y - 34, '🔥可反吞!', {
          bg: 'rgba(180, 83, 9, 0.92)',
          color: '#FEF08A',
          border: '#FFD43B',
          fontSize: 10.5,
          padX: 6,
          h: 18,
        });
      }

      // Spinning Rainbow Divine Halo behind Giant Crowned Eggy
      const sq = bounce > 0 ? Math.sin(bounce * Math.PI) * 0.18 : 0;
      const rainbow = ['#F472B6', '#FDE047', '#4ADE80', '#38BDF8', '#C084FC'];
      for (let k = 0; k < 5; k++) {
        ctx.strokeStyle = rainbow[k];
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(
          centerX,
          centerY + 4,
          84 + k * 3.5,
          t * 2 + k * 1.2,
          t * 2 + k * 1.2 + 1.0
        );
        ctx.stroke();
      }

      const bob = Math.sin(t * 3.4) * 6;
      drawSprite(ctx, assets.getEggy('yellow', 'pose'), centerX, centerY + 6 + bob, 164, 164, {
        scaleX: 1 + sq,
        scaleY: 1 - sq * 0.85,
        shadow: true,
      });
      drawCaishenWingedCrown(ctx, centerX, centerY - 64 + bob, 0.98);

      // Title & Tagline
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 30px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      ctx.lineWidth = 7;
      ctx.strokeStyle = 'rgba(38,3,8,0.92)';
      ctx.strokeText('庙会吞吞乐：巨无霸财神', w / 2, safe.top + 34, w - 24);
      ctx.fillStyle = '#FFD43B';
      ctx.fillText('庙会吞吞乐：巨无霸财神', w / 2, safe.top + 34, w - 24);

      drawBadge(ctx, w / 2, safe.top + 74, '🟢 吞美食越吃越大 · 进化财神反吞年兽王!', {
        bg: 'rgba(38,3,8,0.76)',
        color: '#FFF3BF',
        border: '#FFD43B',
        fontSize: 13.5,
        h: 30,
      });

      ctx.fillStyle = '#FFF3BF';
      ctx.font = '700 13.5px "PingFang SC", system-ui, sans-serif';
      ctx.fillText('点一下试吞美食 · 点下方进庙会狂吃进化!', w / 2, ctaRect.y - 16);

      const pulse = 1 + Math.sin(t * 5.2) * 0.032;
      ctx.translate(w / 2, ctaRect.y + ctaRect.h / 2);
      ctx.scale(pulse, pulse);
      ctx.translate(-w / 2, -(ctaRect.y + ctaRect.h / 2));
      drawPillButton(ctx, ctaRect, '开吃进化巨无霸!', {
        bg: '#FFD43B',
        bgBottom: '#F59E0B',
        text: '#5A0812',
        border: '#FFF3BF',
        fontSize: 22,
        icon: '👑',
      });
      ctx.restore();

      juice.draw(ctx);
    },
    cancel() {},
  };
}
