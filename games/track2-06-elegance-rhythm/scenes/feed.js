import { createAudio } from '../../../shared/audio.js';
import { createAssetBank } from '../../../shared/assets.js';
import {
  hitRect,
  drawSprite,
  drawPillButton,
  drawBadge,
  roundRectPath,
  createJuice,
} from '../../../shared/canvas-ui.js';

function drawBriefcase(ctx, x, y, tilt = 0, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(scale, scale);

  // Peeking blue salted-fish tail from top corner!
  ctx.fillStyle = '#38BDF8';
  ctx.beginPath();
  ctx.moveTo(8, -11);
  ctx.lineTo(18, -21);
  ctx.lineTo(13, -10);
  ctx.lineTo(20, -13);
  ctx.lineTo(11, -6);
  ctx.closePath();
  ctx.fill();

  // Handle
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(0, -12, 6.5, Math.PI, 0);
  ctx.stroke();

  // Black leather case body
  ctx.fillStyle = '#1E293B';
  roundRectPath(ctx, -16, -12, 32, 23, 5);
  ctx.fill();
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Golden clasp
  ctx.fillStyle = '#FDE047';
  roundRectPath(ctx, -4, -3, 8, 5, 2);
  ctx.fill();
  ctx.restore();
}

function drawRoseBouquet(ctx, x, y, tilt = 0, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(scale, scale);

  // Pink wrapping cone
  ctx.fillStyle = '#F9A8D4';
  ctx.beginPath();
  ctx.moveTo(0, 17);
  ctx.lineTo(-14, -5);
  ctx.lineTo(14, -5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#FDF2F8';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Ribbon bow
  ctx.fillStyle = '#FDE047';
  ctx.beginPath();
  ctx.arc(0, 5, 3.5, 0, Math.PI * 2);
  ctx.fill();

  // 3 blooming roses
  const roses = [
    [-7, -9, '#FB7185'],
    [7, -8, '#F43F5E'],
    [0, -13, '#E11D48'],
  ];
  for (let i = 0; i < roses.length; i++) {
    const [rx, ry, col] = roses[i];
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(rx, ry, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFE4E6';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(rx, ry, 3.2, 0, Math.PI * 1.5);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSunglassesAndBowtie(ctx, cx, cy, scale = 1) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Cool dark gentleman sunglasses
  ctx.fillStyle = '#0F172A';
  roundRectPath(ctx, -22, -16, 19, 11, 3.5);
  ctx.fill();
  roundRectPath(ctx, 3, -16, 19, 11, 3.5);
  ctx.fill();
  ctx.strokeStyle = '#FDE047';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-3, -12);
  ctx.lineTo(3, -12);
  ctx.stroke();

  // Diagonal lens shine
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-18, -8);
  ctx.lineTo(-12, -14);
  ctx.moveTo(7, -8);
  ctx.lineTo(13, -14);
  ctx.stroke();

  // Crimson gentleman bow-tie
  ctx.fillStyle = '#E11D48';
  ctx.beginPath();
  ctx.moveTo(0, 19);
  ctx.lineTo(-10, 13);
  ctx.lineTo(-10, 25);
  ctx.closePath();
  ctx.moveTo(0, 19);
  ctx.lineTo(10, 13);
  ctx.lineTo(10, 25);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#FDE047';
  ctx.beginPath();
  ctx.arc(0, 19, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function createFeed(progress, bridge) {
  const audio = progress.audio || (progress.audio = createAudio());
  const assets = progress.assets || (progress.assets = createAssetBank());
  const juice = createJuice();

  assets.preload([
    ['eggies', 'yellow_pose'],
    ['eggies', 'pink_pose'],
    ['eggies', 'blue_pose'],
    ['hunters', 'clown'],
    ['props', 'prop_fish'],
  ]);

  let t = 0;
  let stepBounce = 0;
  let stepSide = 1;
  let taps = 0;
  let ctaRect = { x: 0, y: 0, w: 248, h: 64 };
  let bgCacheKey = '';
  let bgGrad = null;

  return {
    playable() { return true; },
    layout(w, h) {
      const safe = bridge.getSafeRect();
      const ctaY = Math.min(safe.bottom - 70, h * 0.76);
      const safeW = bridge.getSymSafeWidth(ctaY + 32, 20);
      const bw = Math.min(266, Math.max(180, safeW - 14));
      ctaRect = { x: w * 0.5 - bw * 0.5, y: ctaY, w: bw, h: 64 };
    },
    update(dt) {
      t += dt;
      stepBounce = Math.max(0, stepBounce - dt * 3.6);
      juice.update(dt);
    },
    pointer(type, pt) {
      if (type !== 'pointerdown') return;
      audio.unlock();
      if (hitRect(pt, ctaRect)) {
        audio.play('win', 0.74);
        bridge.enterDetail();
        return;
      }
      taps++;
      progress.feedTaps = taps;
      stepBounce = 1;
      stepSide = -stepSide;
      const notes = [1.0, 1.12, 1.26, 1.34, 1.5];
      audio.play('combo', 0.78, notes[taps % notes.length]);
      audio.play('pop', 0.62, 1.12);
      juice.burst(pt.x, pt.y, 16, ['#FDE047', '#FB7185', '#38BDF8', '#FFFFFF'], 240, 6);
      juice.ring(pt.x, pt.y, 76, '#FDE047');
      juice.floatText(pt.x, pt.y - 24, taps % 2 === 1 ? '🎩 优雅永不过时!' : '💐 踩拍360°转圈!', '#FDE047', 23);
    },
    draw(ctx, w, h) {
      const safe = bridge.getSafeRect();
      const cx = w * 0.5;
      const key = `${w}|${h}`;
      if (key !== bgCacheKey) {
        bgCacheKey = key;
        bgGrad = ctx.createLinearGradient(0, 0, 0, h);
        bgGrad.addColorStop(0, '#090d22');
        bgGrad.addColorStop(0.52, '#1d133d');
        bgGrad.addColorStop(1, '#0b1026');
      }
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      // Warm golden streetlamp spotlight cone
      const floorY = Math.min(ctaRect.y - 54, h * 0.62);
      const cone = ctx.createRadialGradient(cx, safe.top + 86, 14, cx, floorY, w * 0.65);
      cone.addColorStop(0, 'rgba(253, 224, 71, 0.30)');
      cone.addColorStop(0.55, 'rgba(244, 114, 182, 0.12)');
      cone.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = cone;
      ctx.fillRect(0, 0, w, h);

      // Neon Rain-Puddle Runway Perspective Floor
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
      ctx.lineWidth = 1.5;
      const horizonY = safe.top + 195;
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath();
        ctx.moveTo(cx + i * 24, horizonY);
        ctx.lineTo(cx + i * 95, ctaRect.y + 30);
        ctx.stroke();
      }
      for (let r = 0; r < 5; r++) {
        const py = horizonY + Math.pow((r + ((t * 0.7) % 1)) / 5, 1.5) * (ctaRect.y - horizonY + 10);
        ctx.beginPath();
        ctx.moveTo(24, py);
        ctx.lineTo(w - 24, py);
        ctx.stroke();
      }
      ctx.restore();

      // Beat pulse @ 84 BPM
      const beatPhase = (t * (84 / 60)) % 1;
      const beatHop = Math.abs(Math.sin(beatPhase * Math.PI)) * 11 + Math.sin(stepBounce * Math.PI) * 18;
      const sway = Math.sin(t * (84 / 60) * Math.PI) * 0.10 + stepSide * stepBounce * 0.12;

      // Co-star Joker/Clown dancing in sync at back-right!
      drawSprite(
        ctx,
        assets.getHunter('clown'),
        cx + 76,
        floorY - 58 - beatHop * 0.75,
        88,
        96,
        { rot: -sway * 0.8, shadow: true },
      );

      // Shrinking Golden Rhythm Halo around Hero Eggy's feet!
      const outerR = 34 + (1 - beatPhase) * 56;
      ctx.save();
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.ellipse(cx - 10, floorY + 6, 44, 17, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(244, 114, 182, 0.82)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(cx - 10, floorY + 6, outerR, outerR * 0.39, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Hero Gentleman Yellow Eggy holding Briefcase + Rose Bouquet!
      const heroX = cx - 10;
      const heroY = floorY - 38 - beatHop;
      drawSprite(ctx, assets.getEggy('yellow', 'pose'), heroX, heroY, 102, 102, {
        rot: sway,
        shadow: true,
      });
      drawSunglassesAndBowtie(ctx, heroX + sway * 18, heroY - 2, 0.96);
      drawBriefcase(ctx, heroX - 46, heroY + 12 + Math.sin(t * 5) * 4, sway - 0.15, 0.95);
      drawRoseBouquet(ctx, heroX + 47, heroY + 6 - Math.sin(t * 5) * 4, sway + 0.22, 0.98);

      // Title, Badge & CTA
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 29px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      ctx.lineWidth = 7;
      ctx.strokeStyle = 'rgba(9, 13, 34, 0.92)';
      ctx.strokeText('蛋仔节奏秀：优雅永不过时', cx, safe.top + 32, w - 24);
      ctx.fillStyle = '#FDE047';
      ctx.fillText('蛋仔节奏秀：优雅永不过时', cx, safe.top + 32, w - 24);

      drawBadge(ctx, cx, safe.top + 74, '🎵 纯享电钢琴八音盒卡点 · 展臂360°优雅转圈!', {
        bg: 'rgba(15, 23, 42, 0.84)',
        color: '#FFFBEB',
        border: 'rgba(253, 224, 71, 0.60)',
        fontSize: 13,
        h: 30,
      });

      ctx.fillStyle = 'rgba(255, 251, 235, 0.88)';
      ctx.font = '700 13.5px "PingFang SC", system-ui, sans-serif';
      ctx.fillText('点屏幕试跳优雅垫步 · 点下方开启纯享音乐舞台!', cx, ctaRect.y - 18);

      const pulse = 1 + Math.sin(t * 5.2) * 0.032;
      ctx.translate(cx, ctaRect.y + ctaRect.h * 0.5);
      ctx.scale(pulse, pulse);
      ctx.translate(-cx, -(ctaRect.y + ctaRect.h * 0.5));
      drawPillButton(ctx, ctaRect, '戴墨镜听歌开秀!', {
        icon: '🎩',
        bg: '#FDE047',
        bgBottom: '#F59E0B',
        text: '#1E1B4B',
        border: '#FFFBEB',
        fontSize: 21,
      });
      ctx.restore();

      juice.draw(ctx);
    },
    cancel() {},
  };
}
