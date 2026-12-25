import { createAudio } from '../../../shared/audio.js';
import { createAssetBank } from '../../../shared/assets.js';
import {
  createJuice,
  drawBadge,
  drawCachedBg,
  drawFeedFingerCue,
  drawPillButton,
  drawSprite,
  fillFittedText,
  hitRect,
  roundRectPath,
} from '../../../shared/canvas-ui.js';
import {
  CHARM_TIERS,
  SALON_CUSTOMERS,
  drawFeedCloseUpHand,
  drawNailCharm,
} from '../nail-art.js';
import { ensureSalonAudio } from '../salon-audio.js';

export function createFeed(progress, bridge) {
  const audio = progress.audio || (progress.audio = createAudio('../../shared/sfx/'));
  const assets = progress.assets || (progress.assets = createAssetBank('../../shared/assets/'));
  const salonAudio = ensureSalonAudio(progress, audio);
  const juice = createJuice();

  assets.preload([
    ['eggies', 'pink_pose'],
    ['eggies', 'pink_std'],
    ['eggies', 'yellow_pose'],
    ['eggies', 'red_cheer'],
  ]);

  let viewW = 390;
  let viewH = 844;
  let t = 0;
  let taps = 0;
  let entering = false;
  let ctaRect = { x: 60, y: 610, w: 270, h: 62 };

  // 3 Showcase Nails in Feed + 3 Blind-Box Tray Charms
  let nailCharms = [4, 5, 3];
  let boxCharms = [5, 4, 6];
  let eggyBounce = 0;
  let uvGlow = 0;
  let popScale = [0, 0, 0];

  function getLayout(w, h) {
    const safe = bridge.getSafeRect();
    const cx = w * 0.5;
    const ctaH = 62;
    const idealCtaY = Math.round(h * 0.78 - ctaH * 0.5);
    const ctaY = Math.round(Math.min(safe.bottom - ctaH - 8, idealCtaY));
    const safeCtaW = bridge.getSymSafeWidth(ctaY + ctaH * 0.5, 16);
    const bw = Math.min(274, Math.max(190, safeCtaW - 8));
    ctaRect = { x: Math.round(cx - bw * 0.5), y: ctaY, w: bw, h: ctaH };

    const titleY = safe.top + 22;
    const badgeY = safe.top + 56;
    const stageTop = badgeY + 22;
    const stageBot = ctaRect.y - 14;
    return { safe, cx, titleY, badgeY, stageTop, stageBot };
  }

  return {
    playable() { return true; },
    layout(w, h) {
      viewW = w;
      viewH = h;
      getLayout(w, h);
    },
    update(dt) {
      t += dt;
      eggyBounce = Math.max(0, eggyBounce - dt * 3.8);
      uvGlow = Math.max(0, uvGlow - dt * 2.4);
      for (let i = 0; i < 3; i++) {
        popScale[i] = Math.max(0, popScale[i] - dt * 4.2);
      }
      juice.update(dt);
    },
    pointer(type, pt) {
      if (type !== 'pointerdown') return;
      audio.unlock();
      salonAudio.preloadAll();
      const m = getLayout(viewW, viewH);

      if (hitRect(pt, ctaRect)) {
        if (entering) return;
        entering = true;
        try { if (typeof dy !== 'undefined' && typeof dy.vibrateShort === 'function') dy.vibrateShort({}); } catch (_) {}
        salonAudio.playSfx('evolve', 0.84, 1.06);
        audio.play('win', 0.64);
        bridge.enterDetail();
        setTimeout(() => { entering = false; }, 600);
        return;
      }

      salonAudio.ensureBgm(0.46);
      // Single-tap Feed trial: Pick matching charm from box & evolve center/side nail charm!
      taps++;
      progress.feedTaps = taps;
      const targetIdx = taps % 3 === 1 ? 1 : (taps % 3 === 2 ? 0 : 2);
      const nextLv = Math.min(16, nailCharms[targetIdx] + 2);
      nailCharms[targetIdx] = nextLv;
      boxCharms = [
        Math.min(15, 4 + ((taps + 1) % 8)),
        nailCharms[(targetIdx + 1) % 3],
        Math.min(16, 6 + ((taps * 2) % 9)),
      ];
      eggyBounce = 1.0;
      uvGlow = 1.0;
      popScale[targetIdx] = 1.0;

      const tierInfo = CHARM_TIERS[nextLv - 1];
      try { if (typeof dy !== 'undefined' && typeof dy.vibrateShort === 'function') dy.vibrateShort({}); } catch (_) {}
      salonAudio.playSfx('evolve', 0.85, 1.0 + Math.min(0.32, taps * 0.06));
      salonAudio.playSfx('chime', 0.72, 1.08 + Math.min(0.24, taps * 0.05));

      const nailX = m.cx + (targetIdx - 1) * 68;
      const nailY = m.stageTop + (m.stageBot - m.stageTop) * 0.44;
      juice.punch(5.5, 0, -1, 0.012);
      juice.ring(nailX, nailY, 68, '#EC4899');
      juice.burst(nailX, nailY, 16, ['#EC4899', '#F59E0B', '#38BDF8', '#FFFFFF'], 215, 5.5);
      juice.floatText(m.cx, nailY - 46, `✨ 合成进化 Lv.${nextLv}【${tierInfo.name}】!`, '#FEF08A', 16.5);
    },
    draw(ctx, w, h) {
      viewW = w;
      viewH = h;
      const m = getLayout(w, h);
      // High-key sunlit sakura-cream K-Beauty daylight backdrop!
      drawCachedBg(ctx, w, h, '#FFF5F8', '#FFE4EE', '#FCE7F3');

      ctx.save();
      // Soft diagonal sunlit salon window shafts (zero CanvasGradient!)
      ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
      ctx.beginPath();
      ctx.moveTo(w * 0.08, 0);
      ctx.lineTo(w * 0.36, 0);
      ctx.lineTo(w * 0.06, h * 0.56);
      ctx.lineTo(-w * 0.14, h * 0.46);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(w * 0.64, 0);
      ctx.lineTo(w * 0.88, 0);
      ctx.lineTo(w * 0.52, h * 0.68);
      ctx.lineTo(w * 0.30, h * 0.60);
      ctx.closePath();
      ctx.fill();

      // Delicate floating pearl bokeh & golden star dust
      for (let gy = 30; gy < h; gy += 48) {
        for (let gx = 24; gx < w; gx += 48) {
          const px = gx + ((gy / 48) % 2) * 20;
          ctx.fillStyle = (gx + gy) % 3 === 0 ? 'rgba(244, 114, 182, 0.16)' : 'rgba(255, 255, 255, 0.72)';
          ctx.beginPath();
          ctx.arc(px, gy, (gx + gy) % 3 === 0 ? 2.6 : 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      juice.applyShake(ctx, w, h);

      const symW = bridge.getSymSafeWidth(m.titleY, 16);
      fillFittedText(ctx, '蛋仔美甲屋：盲盒饰品合合乐', m.cx, m.titleY, symW, 23.5, {
        weight: 900,
        color: '#9D174D',
        strokeColor: '#FFFFFF',
        strokeWidth: 7.0,
        minSize: 16.5,
      });

      const maxLv = Math.max(...nailCharms);
      const topName = CHARM_TIERS[maxLv - 1].name;
      drawBadge(
        ctx,
        m.cx,
        m.badgeY,
        taps > 0
          ? `💅 已合成 Lv.${maxLv}【${topName}】· 16阶百变饰品等你解锁!`
          : '🎁 挑盲盒饰品贴美甲 · 同款合成16种高定大钻!',
        {
          bg: 'rgba(255, 255, 255, 0.94)',
          color: '#9D174D',
          border: '#F472B6',
          fontSize: 12.6,
          padX: 13,
          h: 30,
          maxWidth: bridge.getSymSafeWidth(m.badgeY, 14),
        },
      );

      const availH = Math.max(220, m.stageBot - m.stageTop);
      const stageW = Math.min(312, bridge.getSymSafeWidth(m.stageTop + availH * 0.5, 14) - 6);

      // 1. VIP Salon Customer: Pink Eggy (`蛋小粉`) cheering above silk hand cushion!
      const eggyY = m.stageTop + 34 - Math.sin(eggyBounce * Math.PI) * 9;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.beginPath();
      ctx.arc(m.cx, eggyY + 2, 31, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#F9A8D4';
      ctx.lineWidth = 2.0;
      ctx.stroke();
      drawSprite(
        ctx,
        assets.getEggy('pink', taps > 0 ? 'pose' : 'std'),
        m.cx,
        eggyY,
        62,
        62,
        { rot: Math.sin(t * 4) * 0.05, shadow: true },
      );
      drawBadge(ctx, m.cx + 72, eggyY - 12, taps > 0 ? '💖 太闪啦!' : '💅 帮我做美甲!', {
        bg: '#FFFFFF',
        color: '#BE185D',
        border: '#F472B6',
        fontSize: 10.6,
        padX: 8,
        h: 21,
        maxWidth: 92,
      });

      // 2. K-Beauty Close-Up Porcelain Hand + 3 Sleek Almond Gel Nails on Silk Hand-Pillow
      const matW = Math.min(276, stageW * 0.94);
      const matH = 152;
      const matY = Math.round(m.stageTop + availH * 0.42 - matH * 0.5);
      const nailY = matY + 50;
      const theme = SALON_CUSTOMERS[0];
      const nailSpecs = [0, 1, 2].map((i) => ({
        cx: m.cx + (i - 1) * 68,
        cy: nailY + (i === 1 ? -6 : 6),
        w: 38,
        h: 78,
      }));
      drawFeedCloseUpHand(ctx, m.cx, matY, matW, matH, nailSpecs, theme, nailCharms, t);

      // UV Nail Lamp Shimmer Flash on evolve
      if (uvGlow > 0.02) {
        ctx.save();
        ctx.globalAlpha = uvGlow * 0.26;
        ctx.fillStyle = '#F472B6';
        roundRectPath(ctx, m.cx - matW * 0.5, matY, matW, matH, 24);
        ctx.fill();
        ctx.restore();
      }

      for (let i = 0; i < 3; i++) {
        const ns = nailSpecs[i];
        const lv = nailCharms[i];
        const sc = 1 + Math.sin(popScale[i] * Math.PI) * 0.32;
        ctx.save();
        ctx.translate(ns.cx, ns.cy - 2);
        ctx.scale(sc, sc);
        drawNailCharm(ctx, 0, 0, 19.5, lv, t, assets, true);
        ctx.restore();
      }

      // 3. Porcelain-Pearl Open 3-Slot Jewelry Blind Box below cushion
      const boxH = 74;
      const boxY = m.stageBot - boxH - 22;
      const boxW = Math.min(282, stageW);
      const boxX = Math.round(m.cx - boxW * 0.5);

      ctx.fillStyle = 'rgba(190, 24, 93, 0.10)';
      roundRectPath(ctx, boxX + 2, boxY + 4, boxW, boxH, 15);
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      roundRectPath(ctx, boxX, boxY, boxW, boxH, 15);
      ctx.fill();
      ctx.strokeStyle = '#F472B6';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      fillFittedText(ctx, '🎁 刷新饰品盲盒（点击挑出同款合成升级）', m.cx, boxY + 13, boxW - 16, 10.6, {
        weight: 900,
        color: '#9D174D',
      });

      const slotW = (boxW - 28) / 3;
      for (let i = 0; i < 3; i++) {
        const sx = boxX + 10 + i * (slotW + 4);
        const sy = boxY + 24;
        const sh = boxH - 30;
        const isMatch = nailCharms.includes(boxCharms[i]);
        ctx.fillStyle = isMatch ? '#FFF1F2' : '#FFF8FB';
        roundRectPath(ctx, sx, sy, slotW, sh, 10);
        ctx.fill();
        ctx.strokeStyle = isMatch ? '#F59E0B' : '#FBCFE8';
        ctx.lineWidth = isMatch ? 2.0 : 1.2;
        ctx.stroke();

        drawNailCharm(ctx, sx + slotW * 0.5, sy + sh * 0.5, 16.5, boxCharms[i], t, assets, true);
      }

      if (taps === 0) {
        drawFeedFingerCue(ctx, m.cx, boxY + 34, t, '点饰品贴美甲合成!', { light: true });
      }

      // Custom CTA Button
      const pulse = 1 + Math.sin(t * 5.0) * 0.025;
      ctx.save();
      ctx.translate(m.cx, ctaRect.y + ctaRect.h * 0.5);
      ctx.scale(pulse, pulse);
      ctx.translate(-m.cx, -(ctaRect.y + ctaRect.h * 0.5));
      drawPillButton(ctx, ctaRect, '进入美甲屋自由DIY', {
        icon: '💅',
        bg: '#EC4899',
        bgBottom: '#BE185D',
        text: '#FFFFFF',
        border: '#FDE68A',
        fontSize: 19.5,
        shimmer: t,
      });
      ctx.restore();

      ctx.restore();
      juice.draw(ctx);
    },
    cancel() {
      salonAudio.stopBgm();
    },
  };
}
