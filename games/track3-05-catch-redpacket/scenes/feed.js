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
  ctx.beginPath();
  ctx.arc(0, 3, 24, Math.PI, 0);
  ctx.closePath();
  ctx.fillStyle = '#9B0A1A';
  ctx.fill();
  ctx.fillStyle = g;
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

  ctx.strokeStyle = '#4ADE80';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, 0, r + 4.5, 0, Math.PI * 2);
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
      ctx.arc(k * r * 0.32 - 2, -k * r * 0.32 - 2, 2.0, 0, Math.PI * 2);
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
    // Sweet glutinous Tangyuan (汤圆) with sesame-gold dot!
    ctx.fillStyle = '#FFFBEB';
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.68, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.arc(2, -2, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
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
  ]);

  const juice = createJuice();
  let t = 0;
  let bounce = 0;
  let taps = 0;
  let ctaRect = { x: 75, y: 520, w: 240, h: 60 };
  const flyingSnacks = [];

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
      bounce = Math.max(0, bounce - dt * 3.2);
      juice.update(dt);

      for (let i = flyingSnacks.length - 1; i >= 0; i--) {
        const s = flyingSnacks[i];
        s.prog += dt * 3.4;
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

      taps++;
      progress.feedTaps = taps;
      bounce = 1;
      audio.play('squish', 0.80, 1.04);
      audio.playCombo('combo', taps, 0.78);
      const kinds = ['tangyuan', 'tanghulu', 'dumpling'];
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI * 2 * i) / 6 + t;
        flyingSnacks.push({
          sx: pt.x + Math.cos(a) * 88,
          sy: pt.y + Math.sin(a) * 88,
          kind: kinds[i % 3],
          prog: 0,
        });
      }
      juice.punch(7, 0, 1, 0.018);
      juice.ring(pt.x, pt.y, 106, '#4ADE80');
      juice.burst(pt.x, pt.y, 16, ['#FFD43B', '#4ADE80', '#FFF3BF'], 260, 6.5);
      const callouts = ['🍡 狂吃汤圆! 体型+35%', '🦁 进化醒狮巨神!', '🔥 战力碾压! 反吞追捕者!'];
      juice.floatText(pt.x, pt.y - 26, callouts[(taps - 1) % callouts.length], '#FFD43B', 24);
    },
    draw(ctx, w, h) {
      // Offscreen-baked full-bleed background clear (-28..w+28, -28..h+28) -> 100% immune to C2D-06 & shake seams!
      drawCachedBg(ctx, w, h, '#3B050C', '#290308', '#6B0B17');

      const safe = bridge.getSafeRect();
      const cx = w * 0.5;
      const centerY = safe.top + 104 + (ctaRect.y - 38 - (safe.top + 104)) * 0.52;
      const rightSafe = bridge.getRightSafeX(centerY, 20);
      const stageCx = Math.min(cx, (20 + rightSafe) * 0.5);

      ctx.save();
      juice.applyShake(ctx, w, h);

      // Warm imperial plaza spotlight glow (opaque hex + globalAlpha -> zero CanvasGradient!)
      ctx.save();
      ctx.fillStyle = '#991B1B';
      ctx.globalAlpha = 0.34;
      ctx.beginPath();
      ctx.arc(stageCx, centerY, h * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#B91C1C';
      ctx.globalAlpha = 0.24;
      ctx.beginPath();
      ctx.arc(stageCx, centerY, h * 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Temple plaza courtyard grid tiles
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

      // Giant pulsing Green-Gold Vacuum Ring expanding as Eggy grows!
      const growthStep = Math.min(3, taps);
      const orbitRx = Math.min(96 + growthStep * 4, rightSafe - stageCx - 22);
      const ringR = orbitRx + Math.sin(t * 4) * 5 + (bounce > 0 ? Math.sin(bounce * Math.PI) * 12 : 0);
      ctx.strokeStyle = 'rgba(74, 222, 128, 0.75)';
      ctx.lineWidth = 4;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.arc(stageCx, centerY + 10, ringR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Orbiting snacks getting sucked in
      const kinds = ['tangyuan', 'tanghulu', 'dumpling'];
      for (let i = 0; i < 6; i++) {
        const a = t * 1.15 + (i * Math.PI * 2) / 6;
        const ox = stageCx + Math.cos(a) * (orbitRx - 4);
        const oy = centerY + 10 + Math.sin(a) * 78;
        drawSnackIcon(ctx, kinds[i % 3], ox, oy, 14);
      }

      for (let i = 0; i < flyingSnacks.length; i++) {
        const fs = flyingSnacks[i];
        const x = fs.sx + (stageCx - fs.sx) * fs.prog;
        const y = fs.sy + (centerY - fs.sy) * fs.prog;
        drawSnackIcon(ctx, fs.kind, x, y, Math.max(4, 14 * (1 - fs.prog * 0.7)));
      }

      // Tiny panicking fleeing Hunters strictly clamped away from right social column!
      const rightHunterX = Math.min(bridge.getRightSafeX(centerY - 76, 38), stageCx + 98);
      for (const hSpec of [
        { id: 'clown', x: Math.max(48, stageCx - 98), y: centerY - 80 },
        { id: 'elephant', x: rightHunterX, y: centerY - 76 },
      ]) {
        const wobble = Math.sin(t * 14 + hSpec.x) * 3;
        ctx.strokeStyle = '#FFD43B';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(hSpec.x + wobble, hSpec.y, 26, 0, Math.PI * 2);
        ctx.stroke();
        drawSprite(ctx, assets.getHunter(hSpec.id), hSpec.x + wobble, hSpec.y, 44, 44);
        drawBadge(ctx, hSpec.x, hSpec.y - 32, '🔥可反吞!', {
          bg: 'rgba(180, 83, 9, 0.92)',
          color: '#FEF08A',
          border: '#FFD43B',
          fontSize: 10.5,
          padX: 6,
          h: 18,
        });
      }

      // Spinning Rainbow Divine Halo behind Growing Titan Eggy!
      const sq = bounce > 0 ? Math.sin(bounce * Math.PI) * 0.18 : 0;
      const heroSize = 128 + growthStep * 14;
      const haloR = heroSize * 0.5 + 8;
      const rainbow = ['#F472B6', '#FDE047', '#4ADE80', '#38BDF8', '#C084FC'];
      for (let k = 0; k < 5; k++) {
        ctx.strokeStyle = rainbow[k];
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(stageCx, centerY + 4, haloR + k * 3.2, t * 2 + k * 1.2, t * 2 + k * 1.2 + 1.0);
        ctx.stroke();
      }

      const bob = Math.sin(t * 3.4) * 5;
      drawSprite(ctx, assets.getEggy('yellow', 'pose'), stageCx, centerY + 6 + bob, heroSize, heroSize, {
        scaleX: 1 + sq,
        scaleY: 1 - sq * 0.85,
        shadow: true,
      });
      drawCaishenWingedCrown(ctx, stageCx, centerY + 6 - heroSize * 0.39 + bob, 0.82 + growthStep * 0.07);

      if (taps === 0) {
        drawFeedFingerCue(ctx, stageCx + 4, centerY + 14, t, '点我狂吃变巨神');
      }
      ctx.restore();

      // Title, Viral Hook Badge, 3-Tap Trial Bar & Shimmer CTA
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 30px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      ctx.lineWidth = 7;
      ctx.strokeStyle = 'rgba(38, 3, 8, 0.92)';
      ctx.strokeText('庙会吞吞乐：巨无霸财神', cx, safe.top + 32, w - 24);
      ctx.fillStyle = '#FFD43B';
      ctx.fillText('庙会吞吞乐：巨无霸财神', cx, safe.top + 32, w - 24);

      drawBadge(ctx, cx, safe.top + 72, '🦁 从汤圆小蛋一路狂吃变醒狮巨神! 反吞全场追捕者', {
        bg: 'rgba(38, 3, 8, 0.84)',
        color: '#FFF3BF',
        border: '#FFD43B',
        fontSize: 13.5,
        h: 31,
        maxWidth: bridge.getSymSafeWidth(safe.top + 72, 14),
      });

      drawFeedTrialBar(ctx, cx, ctaRect.y - 20, taps, 3, {
        idleText: '👆 点蛋仔试吞庙会美食变大',
        progressPrefix: '🦁 狂吃进化',
        doneText: '👑 醒狮巨神觉醒! 点下方反吞全场',
        maxWidth: Math.min(268, bridge.getSymSafeWidth(ctaRect.y - 20, 16)),
      });

      const pulse = 1 + Math.sin(t * 5.2) * 0.028;
      ctx.translate(cx, ctaRect.y + ctaRect.h * 0.5);
      ctx.scale(pulse, pulse);
      ctx.translate(-cx, -(ctaRect.y + ctaRect.h * 0.5));
      drawPillButton(ctx, ctaRect, '进场狂吃进化 ▶', {
        bg: '#FFD43B',
        bgBottom: '#F59E0B',
        text: '#5A0812',
        border: '#FFF3BF',
        fontSize: 21,
        icon: '🦁',
        shimmer: t,
      });
      ctx.restore();

      juice.draw(ctx);
    },
    cancel() {},
  };
}
