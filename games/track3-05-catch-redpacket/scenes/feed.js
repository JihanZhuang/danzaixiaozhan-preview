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

function drawCoin3D(ctx, x, y, r) {
  ctx.save();
  ctx.translate(x, y);
  // 3D rim thickness
  ctx.fillStyle = '#B45309';
  ctx.beginPath();
  ctx.ellipse(0, 4, r, r * 0.78, 0, 0, Math.PI * 2);
  ctx.fill();

  const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 2, 0, 0, r);
  g.addColorStop(0, '#FFF9DB');
  g.addColorStop(0.45, '#FFD43B');
  g.addColorStop(1, '#D97706');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(0, 0, r, r * 0.78, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FFF3BF';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Square inner coin hole
  ctx.strokeStyle = '#92400E';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(-r * 0.24, -r * 0.2, r * 0.48, r * 0.4);
  ctx.restore();
}

function drawPacketOnTable(ctx, x, y, w, h, rot) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = '#580610';
  roundRectPath(ctx, -w / 2, -h / 2 + 4, w, h, 6);
  ctx.fill();

  const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  g.addColorStop(0, '#FF4D6D');
  g.addColorStop(1, '#B91C1C');
  ctx.fillStyle = g;
  roundRectPath(ctx, -w / 2, -h / 2, w, h, 6);
  ctx.fill();
  ctx.strokeStyle = '#FFD43B';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#FFD43B';
  ctx.beginPath();
  ctx.arc(0, 0, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function createFeed(progress, bridge) {
  const assets = progress.assets || (progress.assets = createAssetBank());
  const audio = progress.audio || (progress.audio = createAudio());
  assets.preload([
    ['eggies', 'yellow_pose'],
    ['eggies', 'pink_pose'],
    ['eggies', 'red_cheer'],
    ['props', 'prop_fish'],
  ]);

  const juice = createJuice();
  let t = 0;
  let taps = 0;
  let ctaRect = { x: 0, y: 0, w: 236, h: 64 };
  const droppedCoins = [];

  const staticCoins = [
    [-68, 22, 16], [-32, 28, 16], [8, 24, 16], [48, 30, 16], [76, 20, 15],
    [-54, 48, 17], [-14, 54, 17], [30, 50, 17], [68, 46, 16],
    [-38, 72, 18], [4, 76, 18], [46, 70, 18],
  ];

  return {
    playable() { return true; },
    layout(w, h) {
      const safeW = bridge.getSymSafeWidth(h * 0.75, 22);
      const bw = Math.min(264, Math.max(172, safeW - 16));
      ctaRect = { x: w / 2 - bw / 2, y: h * 0.73, w: bw, h: 64 };
    },
    update(dt) {
      t += dt;
      for (let i = droppedCoins.length - 1; i >= 0; i--) {
        const c = droppedCoins[i];
        c.life -= dt;
        if (c.life <= 0) {
          droppedCoins.splice(i, 1);
          continue;
        }
        if (c.y < c.targetY) {
          c.vy += 1200 * dt;
          c.y = Math.min(c.targetY, c.y + c.vy * dt);
        }
      }
      juice.update(dt);
    },
    pointer(type, pt) {
      if (type !== 'pointerdown') return;
      audio.unlock();
      if (hitRect(pt, ctaRect)) {
        audio.play('coin', 0.82);
        audio.play('win', 0.68);
        bridge.enterDetail();
        return;
      }
      // Strictly independent single-tap preview coin drop & celebratory sparks
      taps++;
      progress.feedTaps = taps;
      const clampedX = Math.max(105, Math.min(285, pt.x));
      droppedCoins.push({
        x: clampedX,
        y: Math.min(pt.y - 50, 220),
        targetY: 340 + (taps % 3) * 14,
        vy: 140,
        life: 1.35,
      });
      if (droppedCoins.length > 6) droppedCoins.shift();

      audio.play('coin', 0.8, 1.08);
      audio.play('pop', 0.6, 1.0);
      juice.burst(pt.x, pt.y, 18, ['#FFD43B', '#FFF9DB', '#FF595E', '#FF922B'], 270, 7);
      juice.ring(pt.x, pt.y, 82, '#FFD43B');
      juice.floatText(pt.x, pt.y - 24, '🪙 投币暴富 +¥388!', '#FFD43B', 24);
    },
    draw(ctx, w, h) {
      // Casino-imperial crimson & gold radial backdrop
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#2E030A');
      grad.addColorStop(0.5, '#7A0918');
      grad.addColorStop(1, '#43040D');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Marquee arcade bulbs along sides
      ctx.save();
      for (let i = 0; i < 10; i++) {
        const by = 110 + i * ((h - 220) / 9);
        const lit = (Math.floor(t * 5) + i) % 2 === 0;
        for (const bx of [16, w - 16]) {
          ctx.fillStyle = lit ? '#FEF08A' : 'rgba(255, 212, 59, 0.25)';
          ctx.beginPath();
          ctx.arc(bx, by, lit ? 5 : 3.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();

      const safe = bridge.getSafeRect();
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 32px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      ctx.lineWidth = 7;
      ctx.strokeStyle = 'rgba(46,3,10,0.94)';
      ctx.strokeText('蛋仔新春推币机', w / 2, safe.top + 36);
      ctx.fillStyle = '#FFD43B';
      ctx.fillText('蛋仔新春推币机', w / 2, safe.top + 36);

      drawBadge(ctx, w / 2, safe.top + 80, '🎰 点按投金元宝 · 推落满台红包盲盒!', {
        bg: 'rgba(46,3,10,0.72)',
        color: '#FFF3BF',
        border: '#FFD43B',
        fontSize: 14,
        h: 32,
      });

      // 2.5D Perspective Gilded Dozer Table Showcase
      const cx = w * 0.5;
      const bedTop = h * 0.34;
      const bedBot = h * 0.60;
      const topHW = w * 0.31;
      const botHW = w * 0.42;

      // Red velvet bed trapezoid
      const bedG = ctx.createLinearGradient(0, bedTop, 0, bedBot);
      bedG.addColorStop(0, '#6B0714');
      bedG.addColorStop(1, '#B91C1C');
      ctx.fillStyle = bedG;
      ctx.beginPath();
      ctx.moveTo(cx - topHW, bedTop);
      ctx.lineTo(cx + topHW, bedTop);
      ctx.lineTo(cx + botHW, bedBot);
      ctx.lineTo(cx - botHW, bedBot);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 4.5;
      ctx.stroke();

      // Front golden jackpot waterfall lip
      const lipG = ctx.createLinearGradient(0, bedBot, 0, bedBot + 24);
      lipG.addColorStop(0, '#FFE066');
      lipG.addColorStop(1, '#B45309');
      ctx.fillStyle = lipG;
      ctx.fillRect(cx - botHW, bedBot, botHW * 2, 20);

      // Oscillating Golden Pusher Shelf (`推盘`)
      const pushOff = (0.5 + 0.5 * Math.sin(t * 2.4)) * 42;
      const shelfY = bedTop + 34 + pushOff;
      const shelfFrac = (shelfY - bedTop) / (bedBot - bedTop);
      const shelfHW = topHW + (botHW - topHW) * shelfFrac - 4;

      const sg = ctx.createLinearGradient(0, bedTop, 0, shelfY);
      sg.addColorStop(0, '#F59E0B');
      sg.addColorStop(1, '#FFE066');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.moveTo(cx - topHW + 4, bedTop + 3);
      ctx.lineTo(cx + topHW - 4, bedTop + 3);
      ctx.lineTo(cx + shelfHW, shelfY);
      ctx.lineTo(cx - shelfHW, shelfY);
      ctx.closePath();
      ctx.fill();

      // Pusher vertical 3D front face
      ctx.fillStyle = '#B45309';
      ctx.fillRect(cx - shelfHW, shelfY, shelfHW * 2, 14);
      ctx.strokeStyle = '#FFF9DB';
      ctx.lineWidth = 2;
      ctx.strokeRect(cx - shelfHW, shelfY, shelfHW * 2, 14);

      // Stacked coins, red packets & Eggy blind-box capsule riding near the front cliff!
      const pileShift = pushOff * 0.36;
      drawPacketOnTable(ctx, cx - 54, shelfY + 34 + pileShift * 0.4, 34, 42, -0.22);
      drawPacketOnTable(ctx, cx + 56, shelfY + 38 + pileShift * 0.4, 34, 42, 0.24);

      for (const [ox, oy, cr] of staticCoins) {
        drawCoin3D(ctx, cx + ox, Math.min(bedBot - 6, shelfY + oy + pileShift * 0.35), cr);
      }

      // Preview dropped coins from single-taps
      for (const dc of droppedCoins) {
        drawCoin3D(ctx, dc.x, dc.y, 16);
      }

      // Gleaming Golden Eggy Blind-Box Capsule poised right near the front jackpot edge!
      const capX = cx;
      const capY = Math.min(bedBot - 16, shelfY + 62 + pileShift * 0.45);
      const capR = 32;

      ctx.save();
      ctx.fillStyle = 'rgba(24, 2, 6, 0.38)';
      ctx.beginPath();
      ctx.ellipse(capX, capY + capR * 0.72, capR * 0.9, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      const cg = ctx.createRadialGradient(capX - 10, capY - 12, 4, capX, capY, capR);
      cg.addColorStop(0, 'rgba(255, 251, 235, 0.92)');
      cg.addColorStop(0.55, 'rgba(255, 212, 59, 0.52)');
      cg.addColorStop(1, 'rgba(217, 119, 6, 0.85)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(capX, capY, capR, 0, Math.PI * 2);
      ctx.fill();

      drawSprite(ctx, assets.getEggy('yellow', 'pose'), capX, capY + 2, 52, 52);

      ctx.strokeStyle = '#FFF9DB';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(capX, capY, capR, 0, Math.PI * 2);
      ctx.stroke();

      // Specular capsule highlight
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath();
      ctx.ellipse(capX - 11, capY - 13, 8, 4.5, -0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = '#FFF3BF';
      ctx.font = '700 14.5px "PingFang SC", system-ui, sans-serif';
      ctx.fillText('点一下台面试投金币 · 点下方推落满台盲盒!', w / 2, ctaRect.y - 20);

      const pulse = 1 + Math.sin(t * 5.2) * 0.032;
      ctx.translate(w / 2, ctaRect.y + ctaRect.h / 2);
      ctx.scale(pulse, pulse);
      ctx.translate(-w / 2, -(ctaRect.y + ctaRect.h / 2));
      drawPillButton(ctx, ctaRect, '投币开启暴富!', {
        bg: '#FFD43B',
        bgBottom: '#F59E0B',
        text: '#5A0812',
        border: '#FFF3BF',
        fontSize: 22,
        icon: '🎰',
      });
      ctx.restore();

      juice.draw(ctx);
    },
    cancel() {},
  };
}
