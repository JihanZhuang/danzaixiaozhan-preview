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

export function createFeed(progress, bridge) {
  const audio = progress.audio || (progress.audio = createAudio('../../shared/sfx/'));
  const assets = progress.assets || (progress.assets = createAssetBank('../../shared/assets/'));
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
      for (let i = 0; i < 3; i++) {
        popScale[i] = Math.max(0, popScale[i] - dt * 4.2);
      }
      juice.update(dt);
    },
    pointer(type, pt) {
      if (type !== 'pointerdown') return;
      audio.unlock();
      const m = getLayout(viewW, viewH);

      if (hitRect(pt, ctaRect)) {
        if (entering) return;
        entering = true;
        try { if (typeof dy !== 'undefined' && typeof dy.vibrateShort === 'function') dy.vibrateShort({}); } catch (_) {}
        audio.play('win', 0.74);
        bridge.enterDetail();
        setTimeout(() => { entering = false; }, 600);
        return;
      }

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
      popScale[targetIdx] = 1.0;

      const tierInfo = CHARM_TIERS[nextLv - 1];
      try { if (typeof dy !== 'undefined' && typeof dy.vibrateShort === 'function') dy.vibrateShort({}); } catch (_) {}
      audio.playCombo('combo', Math.min(9, taps), 0.78);
      audio.play('pop', 0.65, 1.16);

      const nailX = m.cx + (targetIdx - 1) * 76;
      const nailY = m.stageTop + (m.stageBot - m.stageTop) * 0.46;
      juice.punch(5.5, 0, -1, 0.012);
      juice.ring(nailX, nailY, 68, '#FDE047');
      juice.burst(nailX, nailY, 16, ['#FDE047', '#F472B6', '#67E8F9', '#FFFFFF'], 215, 5.5);
      juice.floatText(m.cx, nailY - 46, `✨ 合成进化 Lv.${nextLv}【${tierInfo.name}】!`, '#FEF08A', 16.5);
    },
    draw(ctx, w, h) {
      viewW = w;
      viewH = h;
      const m = getLayout(w, h);
      drawCachedBg(ctx, w, h, '#4A1942', '#2B0D2A', '#652056');

      // Dreamy Salon Sparkle Polka Grid
      ctx.save();
      ctx.fillStyle = 'rgba(253, 224, 71, 0.08)';
      for (let gy = 28; gy < h; gy += 44) {
        for (let gx = 24; gx < w; gx += 44) {
          ctx.beginPath();
          ctx.arc(gx + ((gy / 44) % 2) * 20, gy, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      juice.applyShake(ctx, w, h);

      const symW = bridge.getSymSafeWidth(m.titleY, 16);
      fillFittedText(ctx, '蛋仔美甲屋：盲盒饰品合合乐', m.cx, m.titleY, symW, 23.5, {
        weight: 900,
        color: '#FFF1F2',
        strokeColor: '#3B0764',
        strokeWidth: 6.5,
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
          : '🎁 从盲盒挑饰品贴美甲 · 同款合成进化16种华丽大钻!',
        {
          bg: 'rgba(131, 24, 67, 0.90)',
          color: '#FEF08A',
          border: '#F9A8D4',
          fontSize: 12.6,
          padX: 13,
          h: 30,
          maxWidth: bridge.getSymSafeWidth(m.badgeY, 14),
        },
      );

      const availH = Math.max(220, m.stageBot - m.stageTop);
      const stageW = Math.min(312, bridge.getSymSafeWidth(m.stageTop + availH * 0.5, 14) - 6);

      // 1. VIP Salon Customer: Pink Eggy (`蛋小粉`) cheering above velvet hand cushion!
      const eggyY = m.stageTop + 34 - Math.sin(eggyBounce * Math.PI) * 9;
      ctx.fillStyle = 'rgba(255, 245, 250, 0.40)';
      ctx.beginPath();
      ctx.arc(m.cx, eggyY + 2, 30, 0, Math.PI * 2);
      ctx.fill();
      drawSprite(
        ctx,
        assets.getEggy('pink', taps > 0 ? 'pose' : 'std'),
        m.cx,
        eggyY,
        64,
        64,
        { rot: Math.sin(t * 4) * 0.05, shadow: true },
      );
      drawBadge(ctx, m.cx + 68, eggyY - 12, taps > 0 ? '💖 太闪啦!' : '💅 帮我做美甲!', {
        bg: 'rgba(131, 24, 67, 0.94)',
        color: '#FFF1F2',
        border: '#FBCFE8',
        fontSize: 10.5,
        padX: 7,
        h: 20,
        maxWidth: 88,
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

      // 3. Open Sparkly 3-Slot Jewelry Blind Box below cushion
      const boxH = 74;
      const boxY = m.stageBot - boxH - 22;
      const boxW = Math.min(282, stageW);
      const boxX = Math.round(m.cx - boxW * 0.5);

      ctx.fillStyle = 'rgba(56, 16, 52, 0.92)';
      roundRectPath(ctx, boxX, boxY, boxW, boxH, 14);
      ctx.fill();
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      fillFittedText(ctx, '🎁 刷新饰品盲盒（点击挑出同款合成升级）', m.cx, boxY + 13, boxW - 16, 10.5, {
        weight: 900,
        color: '#FEF08A',
      });

      const slotW = (boxW - 28) / 3;
      for (let i = 0; i < 3; i++) {
        const sx = boxX + 10 + i * (slotW + 4);
        const sy = boxY + 24;
        const sh = boxH - 30;
        const isMatch = nailCharms.includes(boxCharms[i]);
        ctx.fillStyle = isMatch ? 'rgba(244, 114, 182, 0.24)' : 'rgba(255, 255, 255, 0.07)';
        roundRectPath(ctx, sx, sy, slotW, sh, 9);
        ctx.fill();
        ctx.strokeStyle = isMatch ? '#FDE047' : 'rgba(244, 114, 182, 0.35)';
        ctx.lineWidth = isMatch ? 1.8 : 1.1;
        ctx.stroke();

        drawNailCharm(ctx, sx + slotW * 0.5, sy + sh * 0.5, 16.5, boxCharms[i], t, assets, true);
      }

      if (taps === 0) {
        drawFeedFingerCue(ctx, m.cx, boxY + 34, t, '点饰品贴美甲合成!');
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
        text: '#FFFBEB',
        border: '#FDE047',
        fontSize: 19.5,
        shimmer: t,
      });
      ctx.restore();

      ctx.restore();
      juice.draw(ctx);
    },
    cancel() {},
  };
}
