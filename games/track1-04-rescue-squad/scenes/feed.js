import { createAudio } from '../../../shared/audio.js';
import { createAssetBank } from '../../../shared/assets.js';
import {
  roundRectPath,
  hitRect,
  drawSprite,
  drawPillButton,
  drawBadge,
  createJuice,
} from '../../../shared/canvas-ui.js';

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
    ['hunters', 'clown'],
    ['props', 'prop_fish'],
  ]);

  let t = 0;
  let hop = 0;
  let taps = 0;
  let ctaRect = { x: 0, y: 0, w: 236, h: 62 };

  const squadIds = ['doctor', 'bomber', 'magician'];

  return {
    playable() { return true; },
    layout(w, h) {
      const safeW = bridge.getSymSafeWidth(h * 0.74, 24);
      const bw = Math.min(258, Math.max(168, safeW - 20));
      ctaRect = { x: w / 2 - bw / 2, y: h * 0.73, w: bw, h: 62 };
    },
    update(dt) {
      t += dt;
      hop = Math.max(0, hop - dt * 3.6);
      juice.update(dt);
    },
    pointer(type, pt) {
      // Strictly independent single-tap only in Feed (no drag, no hold, no combo escalation)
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
      audio.play('pop', 0.75, 1.0);
      juice.burst(pt.x, pt.y, 14, ['#FFD43B', '#38BDF8', '#FFFFFF', '#FF7EB6']);
      juice.ring(pt.x, pt.y, 72, '#FFD43B');
      juice.floatText(pt.x, pt.y - 24, '排好队冲!', '#FFD43B', 23);
    },
    draw(ctx, w, h) {
      // Atmospheric dark-blue/purple haunted manor courtyard backdrop
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#090d24');
      grad.addColorStop(0.55, '#1b143b');
      grad.addColorStop(1, '#100a26');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Subtle haunted courtyard cobblestone grid
      ctx.save();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
      ctx.lineWidth = 1.5;
      const tileSize = 48;
      for (let x = (w % tileSize) * 0.5; x < w; x += tileSize) {
        ctx.beginPath();
        ctx.moveTo(x, h * 0.22);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = h * 0.24; y < h; y += tileSize) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // Shadowy Clown lurking at upper-left with faint crimson vision cone
      const hx = w * 0.22;
      const hy = h * 0.29 + Math.sin(t * 2.4) * 5;
      const redCone = ctx.createLinearGradient(hx, hy, hx + 95, hy + 80);
      redCone.addColorStop(0, 'rgba(239, 68, 68, 0.32)');
      redCone.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = redCone;
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(hx + 115, hy + 42);
      ctx.lineTo(hx + 62, hy + 108);
      ctx.closePath();
      ctx.fill();
      drawSprite(ctx, assets.getHunter('clown'), hx, hy, 104, 114, { alpha: 0.78, shadow: true });

      // Golden Escape Archway glowing at upper-right
      const gx = w * 0.77;
      const gy = h * 0.27;
      ctx.fillStyle = 'rgba(250, 204, 21, 0.18)';
      roundRectPath(ctx, gx - 42, gy - 24, 84, 48, 22);
      ctx.fill();
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = '#FEF08A';
      ctx.font = '900 14px "PingFang SC", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('⛩️大门', gx, gy);

      // Hero Yellow Eggy + Warm Golden Flashlight Cone + 3 Q-Chibi Survivors in Snake Line!
      const heroX = w * 0.58 + Math.sin(t * 2.1) * 14;
      const heroY = h * 0.45 + Math.cos(t * 2.1) * 8 - (hop > 0 ? Math.sin(hop * Math.PI) * 18 : 0);
      const beamAng = -0.58 + Math.sin(t * 2.6) * 0.22;

      // Warm golden forward spotlight cone
      ctx.save();
      ctx.translate(heroX, heroY - 4);
      ctx.rotate(beamAng);
      const coneGrad = ctx.createLinearGradient(0, 0, 165, 0);
      coneGrad.addColorStop(0, 'rgba(254, 240, 138, 0.62)');
      coneGrad.addColorStop(0.6, 'rgba(250, 204, 21, 0.22)');
      coneGrad.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = coneGrad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(168, -64);
      ctx.lineTo(168, 64);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Ambient warm lantern halo around Hero Eggy
      const halo = ctx.createRadialGradient(heroX, heroY, 10, heroX, heroY, 82);
      halo.addColorStop(0, 'rgba(255, 212, 59, 0.30)');
      halo.addColorStop(1, 'rgba(255, 212, 59, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(heroX, heroY, 82, 0, Math.PI * 2);
      ctx.fill();

      // 3 Cute Following Q-Chibi Survivors curving behind Hero Eggy (drawn back-to-front)
      for (let i = squadIds.length - 1; i >= 0; i--) {
        const lag = (i + 1) * 0.55;
        const sx = heroX - (i + 1) * 44 - Math.sin(t * 2.8 - lag) * 8;
        const sy = heroY + (i + 1) * 26 + Math.cos(t * 3.4 - lag) * 7 - (hop > 0 ? Math.sin(Math.max(0, hop - i * 0.12) * Math.PI) * 16 : 0);
        ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
        ctx.beginPath();
        ctx.arc(sx, sy + 4, 28, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 2;
        ctx.stroke();
        drawSprite(ctx, assets.getSurvivor(squadIds[i]), sx, sy, 62, 62, { shadow: true });
      }

      // Hero Yellow Eggy leading the squad!
      const squash = hop > 0 ? Math.sin(hop * Math.PI) * 0.18 : 0;
      const heroPose = taps % 2 === 1 && hop > 0.2 ? 'pose' : 'walk';
      drawSprite(ctx, assets.getEggy('yellow', heroPose), heroX, heroY, 122, 122, {
        scaleX: 1 + squash,
        scaleY: 1 - squash * 0.8,
        shadow: true,
      });

      const safe = bridge.getSafeRect();
      // Title & Tagline
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 30px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      ctx.lineWidth = 7;
      ctx.strokeStyle = 'rgba(9, 13, 36, 0.88)';
      ctx.strokeText('惊魂夜：贪吃蛇救蛋队', w / 2, safe.top + 36, w - 28);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText('惊魂夜：贪吃蛇救蛋队', w / 2, safe.top + 36, w - 28);

      drawBadge(ctx, w / 2, safe.top + 80, '🔦 打手电救逃生者 · 排长队冲出大门!', {
        bg: 'rgba(15, 23, 42, 0.72)',
        color: '#FFD43B',
        border: 'rgba(255, 212, 59, 0.45)',
        fontSize: 15,
        h: 32,
      });

      ctx.fillStyle = 'rgba(255,255,255,0.82)';
      ctx.font = '700 14px "PingFang SC", system-ui, sans-serif';
      ctx.fillText('点一下小队打招呼 · 点按钮进庄园救人', w / 2, ctaRect.y - 20);

      const pulse = 1 + Math.sin(t * 5) * 0.03;
      ctx.translate(w / 2, ctaRect.y + ctaRect.h / 2);
      ctx.scale(pulse, pulse);
      ctx.translate(-w / 2, -(ctaRect.y + ctaRect.h / 2));
      drawPillButton(ctx, ctaRect, '打手电进庄园!', {
        icon: '🔦',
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
