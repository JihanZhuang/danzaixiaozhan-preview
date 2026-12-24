import { createAudio } from '../../../shared/audio.js';
import { createAssetBank } from '../../../shared/assets.js';
import {
  roundRectPath,
  hitRect,
  drawSprite,
  drawPillButton,
  drawBadge,
  drawFeedFingerCue,
  drawFeedTrialBar,
  createJuice,
} from '../../../shared/canvas-ui.js';

const ALL_SURVIVORS = ['doctor', 'bomber', 'magician', 'dancer', 'captain'];

export function createFeed(progress, bridge) {
  const audio = progress._audio || (progress._audio = createAudio());
  const assets = progress._assets || (progress._assets = createAssetBank());
  const juice = createJuice();

  assets.preload([
    ['eggies', 'yellow_walk'],
    ['eggies', 'yellow_pose'],
    ['survivors', 'doctor'],
    ['survivors', 'bomber'],
    ['survivors', 'magician'],
    ['survivors', 'dancer'],
    ['survivors', 'captain'],
    ['hunters', 'clown'],
  ]);

  let t = 0;
  let hop = 0;
  let taps = 0;
  let ctaRect = { x: 75, y: 520, w: 240, h: 60 };
  let bgCacheKey = '';
  let bgGrad = null;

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
      hop = Math.max(0, hop - dt * 3.6);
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
      hop = 1;
      audio.play('pop', 0.78, 1.04);
      audio.playCombo('combo', taps, 0.72);
      juice.punch(6, 0.4, -0.8, 0.016);
      juice.burst(pt.x, pt.y, 15, ['#FFD43B', '#38BDF8', '#FFFFFF', '#4ADE80']);
      juice.ring(pt.x, pt.y, 76, '#38BDF8');
      const count = Math.min(ALL_SURVIVORS.length, 2 + taps);
      juice.floatText(pt.x, pt.y - 24, `🔦 救起逃生者! 蛇队×${count}`, '#FFD43B', 22);
    },
    draw(ctx, w, h) {
      const safe = bridge.getSafeRect();
      const key = `${w}|${h}`;
      if (key !== bgCacheKey) {
        bgCacheKey = key;
        bgGrad = ctx.createLinearGradient(0, 0, 0, h);
        bgGrad.addColorStop(0, '#090d24');
        bgGrad.addColorStop(0.55, '#1b143b');
        bgGrad.addColorStop(1, '#100a26');
      }
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      ctx.save();
      juice.applyShake(ctx, w, h);

      // Subtle haunted courtyard cobblestone grid
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
      ctx.lineWidth = 1.5;
      const tileSize = 48;
      for (let x = (w % tileSize) * 0.5; x < w; x += tileSize) {
        ctx.beginPath();
        ctx.moveTo(x, safe.top + 88);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = safe.top + 96; y < h; y += tileSize) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // Shadowy Clown lurking at upper-left with crimson vision cone
      const hx = Math.max(54, w * 0.21);
      const hy = safe.top + 148 + Math.sin(t * 2.4) * 5;
      const redCone = ctx.createLinearGradient(hx, hy, hx + 92, hy + 76);
      redCone.addColorStop(0, 'rgba(239, 68, 68, 0.34)');
      redCone.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = redCone;
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(hx + 108, hy + 38);
      ctx.lineTo(hx + 56, hy + 102);
      ctx.closePath();
      ctx.fill();
      drawSprite(ctx, assets.getHunter('clown'), hx, hy, 92, 100, { alpha: 0.84, shadow: true });

      // Golden Escape Archway glowing at upper-right (strictly avoiding right social column!)
      const gy = safe.top + 136;
      const gx = Math.min(w * 0.72, bridge.getRightSafeX(gy, 46));
      ctx.fillStyle = 'rgba(250, 204, 21, 0.20)';
      roundRectPath(ctx, gx - 42, gy - 22, 84, 44, 20);
      ctx.fill();
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = '#FEF08A';
      ctx.font = '900 13.5px "PingFang SC", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('⛩️逃生门', gx, gy);

      // Hero Yellow Eggy + Warm Golden Flashlight Cone + Growing Snake Squad!
      const maxHeroX = bridge.getRightSafeX(h * 0.44, 52);
      const heroX = Math.min(maxHeroX, w * 0.54 + Math.sin(t * 2.1) * 12);
      const heroY = safe.top + 238 + Math.cos(t * 2.1) * 7 - (hop > 0 ? Math.sin(hop * Math.PI) * 16 : 0);
      const beamAng = Math.atan2(gy - heroY, gx - heroX) + Math.sin(t * 2.6) * 0.16;

      ctx.save();
      ctx.translate(heroX, heroY - 4);
      ctx.rotate(beamAng);
      const coneGrad = ctx.createLinearGradient(0, 0, 148, 0);
      coneGrad.addColorStop(0, 'rgba(254, 240, 138, 0.64)');
      coneGrad.addColorStop(0.6, 'rgba(250, 204, 21, 0.22)');
      coneGrad.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = coneGrad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(150, -54);
      ctx.lineTo(150, 54);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      const halo = ctx.createRadialGradient(heroX, heroY, 10, heroX, heroY, 76);
      halo.addColorStop(0, 'rgba(255, 212, 59, 0.30)');
      halo.addColorStop(1, 'rgba(255, 212, 59, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(heroX, heroY, 76, 0, Math.PI * 2);
      ctx.fill();

      // Active rescued Q-Chibi Survivors curving in a snake queue behind Hero Eggy!
      const rescuedCount = Math.min(ALL_SURVIVORS.length, 2 + taps);
      for (let i = rescuedCount - 1; i >= 0; i--) {
        const lag = (i + 1) * 0.55;
        const sx = Math.max(38, heroX - (i + 1) * 35 - Math.sin(t * 2.8 - lag) * 8);
        const sy = Math.min(ctaRect.y - 54, heroY + (i + 1) * 23 + Math.cos(t * 3.4 - lag) * 6)
          - (hop > 0 ? Math.sin(Math.max(0, hop - i * 0.1) * Math.PI) * 14 : 0);
        ctx.fillStyle = 'rgba(56, 189, 248, 0.24)';
        ctx.beginPath();
        ctx.arc(sx, sy + 4, 25, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 2;
        ctx.stroke();
        drawSprite(ctx, assets.getSurvivor(ALL_SURVIVORS[i]), sx, sy, 56, 56, { shadow: true });
      }

      const squash = hop > 0 ? Math.sin(hop * Math.PI) * 0.18 : 0;
      const heroPose = hop > 0.2 ? 'pose' : 'walk';
      drawSprite(ctx, assets.getEggy('yellow', heroPose), heroX, heroY, 112, 112, {
        scaleX: 1 + squash,
        scaleY: 1 - squash * 0.8,
        shadow: true,
      });

      if (taps === 0) {
        drawFeedFingerCue(ctx, heroX - 10, heroY + 14, t, '点我打灯救队友');
      }
      ctx.restore();

      // Title, Viral Hook Badge, 3-Tap Awakening Bar & Shimmer CTA
      const cx = w * 0.5;
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 30px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      ctx.lineWidth = 7;
      ctx.strokeStyle = 'rgba(9, 13, 36, 0.90)';
      ctx.strokeText('惊魂夜：贪吃蛇救蛋队', cx, safe.top + 32, w - 28);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText('惊魂夜：贪吃蛇救蛋队', cx, safe.top + 32, w - 28);

      drawBadge(ctx, cx, safe.top + 72, '🔦 潜入暗夜庄园! 救齐逃生者排成贪吃蛇冲大门', {
        bg: 'rgba(15, 23, 42, 0.84)',
        color: '#FFD43B',
        border: 'rgba(255, 212, 59, 0.55)',
        fontSize: 13.5,
        h: 31,
        maxWidth: bridge.getSymSafeWidth(safe.top + 72, 14),
      });

      drawFeedTrialBar(ctx, cx, ctaRect.y - 20, taps, 3, {
        idleText: '👆 点画面打手电救队友',
        progressPrefix: '🔦 蛇队集结',
        doneText: '🔥 贪吃蛇满编! 点下方冲出庄园',
        maxWidth: Math.min(268, bridge.getSymSafeWidth(ctaRect.y - 20, 16)),
      });

      const pulse = 1 + Math.sin(t * 5.2) * 0.028;
      ctx.translate(cx, ctaRect.y + ctaRect.h * 0.5);
      ctx.scale(pulse, pulse);
      ctx.translate(-cx, -(ctaRect.y + ctaRect.h * 0.5));
      drawPillButton(ctx, ctaRect, '潜入庄园救人 ▶', {
        icon: '🔦',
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
