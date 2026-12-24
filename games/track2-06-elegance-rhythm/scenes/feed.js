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

const BGM_URL = './assets/elegance_bgm.mp3';
const FEED_BPM = 116;
const LANE_COLORS = ['#38BDF8', '#FDE047', '#FB7185'];

function ensureBgmPrefetch(progress, audio) {
  if (progress._bgmPrefetch) return progress._bgmPrefetch;
  const store = {
    rawBytes: null,
    blobUrl: '',
    audioBuffer: null,
    promise: null,
  };
  progress._bgmPrefetch = store;
  if (typeof fetch !== 'function') return store;

  store.promise = fetch(BGM_URL)
    .then((res) => (res.ok ? res.arrayBuffer() : null))
    .then((arr) => {
      if (!arr) return null;
      store.rawBytes = arr;
      if (typeof Blob !== 'undefined' && typeof URL !== 'undefined' && URL.createObjectURL) {
        try {
          store.blobUrl = URL.createObjectURL(new Blob([arr], { type: 'audio/mpeg' }));
        } catch (_) {}
      }
      const ac = audio?.getContext?.();
      if (ac) {
        return ac.decodeAudioData(arr.slice(0))
          .then((buf) => {
            if (buf) store.audioBuffer = buf;
            return buf;
          })
          .catch(() => null);
      }
      return null;
    })
    .catch(() => null);

  return store;
}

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

  // Eagerly prefetch & silently decode BGM into RAM right from Frame 0!
  ensureBgmPrefetch(progress, audio);

  assets.preload([
    ['eggies', 'yellow_pose'],
    ['eggies', 'pink_pose'],
    ['eggies', 'blue_pose'],
    ['hunters', 'clown'],
    ['props', 'prop_fish'],
  ]);

  let t = 0;
  let stepBounce = 0;
  let heroLane = 1;
  let heroOffsetX = 0;
  let taps = 0;
  const laneFlash = [0, 0, 0];
  let ctaRect = { x: 0, y: 0, w: 248, h: 64 };
  let bgCacheKey = '';
  let bgGrad = null;

  return {
    playable() { return true; },
    layout(w, h) {
      const safe = bridge.getSafeRect();
      const ctaY = Math.min(safe.bottom - 68, h * 0.77);
      const safeW = bridge.getSymSafeWidth(ctaY + 32, 20);
      const bw = Math.min(268, Math.max(180, safeW - 14));
      ctaRect = { x: w * 0.5 - bw * 0.5, y: ctaY, w: bw, h: 64 };
    },
    update(dt) {
      t += dt;
      stepBounce = Math.max(0, stepBounce - dt * 4.2);
      const targetX = (heroLane - 1) * 44;
      heroOffsetX += (targetX - heroOffsetX) * Math.min(1, dt * 15);
      for (let i = 0; i < 3; i++) {
        laneFlash[i] = Math.max(0, laneFlash[i] - dt * 3.8);
      }
      juice.update(dt);
    },
    pointer(type, pt) {
      if (type !== 'pointerdown') return;
      audio.unlock();
      ensureBgmPrefetch(progress, audio);

      if (hitRect(pt, ctaRect)) {
        audio.play('win', 0.74);
        bridge.enterDetail();
        return;
      }

      const w = Math.max(320, ctaRect.x * 2 + ctaRect.w);
      const lane = pt.x < w * 0.36 ? 0 : (pt.x > w * 0.64 ? 2 : 1);
      heroLane = lane;
      laneFlash[lane] = 1.0;
      taps++;
      progress.feedTaps = taps;
      stepBounce = 1;

      audio.playCombo('combo', taps % 8, 0.78);
      audio.play('pop', 0.58, 1.08 + lane * 0.1);
      juice.punch(6, (lane - 1) * 0.6, 1, 0.015);
      juice.slash(pt.x, pt.y, (lane - 1) * 0.35 + 0.35, 68, LANE_COLORS[lane], 6);
      juice.burst(pt.x, pt.y, 16, ['#FDE047', '#FB7185', '#38BDF8', '#FFFFFF'], 250, 6);
      juice.ring(pt.x, pt.y, 76, LANE_COLORS[lane]);
      const callouts = ['◀ 左踏步 PERFECT!', '🌹 360°优雅回旋!', '右踏步 PERFECT! ▶'];
      juice.floatText(pt.x, pt.y - 24, callouts[lane], LANE_COLORS[lane], 22);
    },
    draw(ctx, w, h) {
      const safe = bridge.getSafeRect();
      const cx = w * 0.5;
      const key = `${w}|${h}`;
      if (key !== bgCacheKey) {
        bgCacheKey = key;
        bgGrad = ctx.createLinearGradient(0, 0, 0, h);
        bgGrad.addColorStop(0, '#080c20');
        bgGrad.addColorStop(0.46, '#1e1342');
        bgGrad.addColorStop(1, '#090e24');
      }
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      ctx.save();
      juice.applyShake(ctx, w, h);

      const stageY = Math.round(Math.min(h * 0.45, safe.top + 240));
      const hitY = Math.round(ctaRect.y - 46);

      // Warm golden & rose stage spotlight cone
      const cone = ctx.createRadialGradient(cx, safe.top + 82, 14, cx, stageY, w * 0.62);
      cone.addColorStop(0, 'rgba(253, 224, 71, 0.32)');
      cone.addColorStop(0.55, 'rgba(244, 114, 182, 0.14)');
      cone.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = cone;
      ctx.fillRect(0, 0, w, stageY + 40);

      // Beat pulse @ 116 BPM
      const beatVal = t * (FEED_BPM / 60);
      const beatPhase = beatVal % 1;
      const autoDemoLane = Math.floor(beatVal) % 3;
      const beatHop = Math.abs(Math.sin(beatPhase * Math.PI)) * 11 + Math.sin(stepBounce * Math.PI) * 18;
      const sway = Math.sin(beatVal * Math.PI) * 0.11 + (heroOffsetX / 44) * 0.14;

      // Co-star Joker/Clown dancing in sync on stage!
      drawSprite(
        ctx,
        assets.getHunter('clown'),
        cx + 78 - heroOffsetX * 0.32,
        stageY - 52 - beatHop * 0.78,
        82,
        90,
        { rot: -sway * 0.85, shadow: true },
      );

      // Hero Gentleman Yellow Eggy holding Briefcase + Rose Bouquet!
      const heroX = cx - 8 + heroOffsetX;
      const heroY = stageY - 38 - beatHop;
      drawSprite(ctx, assets.getEggy('yellow', 'pose'), heroX, heroY, 96, 96, {
        rot: sway,
        shadow: true,
      });
      drawSunglassesAndBowtie(ctx, heroX + sway * 16, heroY - 2, 0.92);
      drawBriefcase(ctx, heroX - 44, heroY + 11 + Math.sin(t * 6) * 4, sway - 0.16, 0.92);
      drawRoseBouquet(ctx, heroX + 45, heroY + 5 - Math.sin(t * 6) * 4, sway + 0.22, 0.94);

      // Unmistakable Mini 3-Lane Perspective Rhythm Highway Preview (stageY -> hitY)
      const topW = 138;
      const botW = Math.min(336, w - 26);
      ctx.save();
      ctx.fillStyle = 'rgba(7, 11, 28, 0.86)';
      ctx.beginPath();
      ctx.moveTo(cx - topW * 0.5, stageY);
      ctx.lineTo(cx + topW * 0.5, stageY);
      ctx.lineTo(cx + botW * 0.5, hitY + 18);
      ctx.lineTo(cx - botW * 0.5, hitY + 18);
      ctx.closePath();
      ctx.fill();

      // Lane flash beams + lane divider rails
      for (let lane = 0; lane < 3; lane++) {
        const tl0 = cx - topW * 0.5 + (topW / 3) * lane;
        const tl1 = tl0 + topW / 3;
        const bl0 = cx - botW * 0.5 + (botW / 3) * lane;
        const bl1 = bl0 + botW / 3;
        const flashA = Math.max(laneFlash[lane], autoDemoLane === lane && beatPhase < 0.22 ? (1 - beatPhase / 0.22) * 0.45 : 0);
        if (flashA > 0.01) {
          const lg = ctx.createLinearGradient(0, hitY, 0, stageY);
          lg.addColorStop(0, LANE_COLORS[lane]);
          lg.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.globalAlpha = flashA * 0.36;
          ctx.fillStyle = lg;
          ctx.beginPath();
          ctx.moveTo(tl0, stageY);
          ctx.lineTo(tl1, stageY);
          ctx.lineTo(bl1, hitY);
          ctx.lineTo(bl0, hitY);
          ctx.closePath();
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      }

      for (let rail = 0; rail <= 3; rail++) {
        const tx = cx - topW * 0.5 + (topW / 3) * rail;
        const bx = cx - botW * 0.5 + (botW / 3) * rail;
        ctx.strokeStyle = rail === 0 || rail === 3 ? 'rgba(253, 224, 71, 0.78)' : 'rgba(148, 163, 184, 0.38)';
        ctx.lineWidth = rail === 0 || rail === 3 ? 2.4 : 1.4;
        ctx.beginPath();
        ctx.moveTo(tx, stageY);
        ctx.lineTo(bx, hitY + 16);
        ctx.stroke();
      }

      // 3 Receptor Pads + 3 Gliding Preview Notes on the 3 Lanes!
      for (let lane = 0; lane < 3; lane++) {
        const padX = cx + (lane - 1) * (botW / 3);
        const padW = (botW / 3) * 0.82;
        const col = LANE_COLORS[lane];
        ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
        roundRectPath(ctx, padX - padW * 0.5, hitY - 12, padW, 24, 12);
        ctx.fill();
        ctx.strokeStyle = col;
        ctx.lineWidth = 2.6;
        ctx.stroke();

        // Falling demo note brick per lane
        const u = ((beatVal * 0.5 + lane * 0.33) % 1);
        const p = u * u * 0.35 + u * 0.65;
        const ny = stageY + p * (hitY - stageY);
        const curW = topW + p * (botW - topW);
        const nx = cx + (lane - 1) * (curW / 3);
        const nw = (curW / 3) * 0.76;
        const nh = 10 + p * 12;
        ctx.fillStyle = col;
        roundRectPath(ctx, nx - nw * 0.5, ny - nh * 0.5, nw, nh, 6);
        ctx.fill();
        ctx.strokeStyle = '#FFFBEB';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      ctx.restore();

      // Title, Badge & CTA
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 28px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      ctx.lineWidth = 7;
      ctx.strokeStyle = 'rgba(9, 13, 34, 0.94)';
      ctx.strokeText('蛋仔节奏秀：优雅永不过时', cx, safe.top + 30, w - 24);
      ctx.fillStyle = '#FDE047';
      ctx.fillText('蛋仔节奏秀：优雅永不过时', cx, safe.top + 30, w - 24);

      drawBadge(ctx, cx, safe.top + 70, '🎵 三轨踩拍下落音游 · 玫瑰回旋卡点秀', {
        bg: 'rgba(15, 23, 42, 0.88)',
        color: '#FFFBEB',
        border: 'rgba(253, 224, 71, 0.68)',
        fontSize: 13.5,
        h: 30,
      });

      ctx.fillStyle = 'rgba(255, 251, 235, 0.92)';
      ctx.font = '700 13px "PingFang SC", system-ui, sans-serif';
      ctx.fillText('点左/中/右轨道试拍 · 点下方开启116BPM三轨音游!', cx, ctaRect.y - 14, w - 24);

      const pulse = 1 + Math.sin(t * 5.8) * 0.032;
      ctx.save();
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

      ctx.restore();
      juice.draw(ctx);
    },
    cancel() {},
  };
}
