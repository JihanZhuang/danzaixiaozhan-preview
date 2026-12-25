import * as THREE from 'three';
import { createAudio } from '../../../shared/audio.js';
import {
  createJuice,
  drawBadge,
  drawFeedFingerCue,
  drawPillButton,
  hitRect,
} from '../../../shared/canvas-ui.js';
import { createEggyStage } from '../eggy3d.js';

// First 3 showcase taps highlight radically distinct 3D mutations (#019 -> #042 -> #108), then full 108 shuffle!
const FEED_SHOWCASE_IDS = [19, 42, 108];

export function createFeed(progress, bridge) {
  const audio = progress.audio || (progress.audio = createAudio('../../shared/sfx/'));
  const unlockedSet = progress.unlockedSet || (progress.unlockedSet = new Set([1]));

  const stage = createEggyStage(1);
  const juice = createJuice();
  const _hitVec = new THREE.Vector3(0, 0.1, 1.05);

  let w = 390;
  let h = 844;
  let t = 0;
  let taps = 0;
  let lastMut = stage.currentMutation;
  let badgePop = 0;

  let ctaDrawRect = { x: 65, y: 520, w: 260, h: 62 };
  let ctaHitRect = { x: 65, y: 507, w: 260, h: 88 };

  return {
    playable() { return true; },

    layout(width, height) {
      w = width;
      h = height;
      const safe = bridge.getSafeRect();
      // Ensure the >=88px CTA touch target stays strictly inside safe.bottom
      const ctaY = Math.min(safe.bottom - 76, h * 0.735);
      const safeW = bridge.getSymSafeWidth(ctaY + 31, 18);
      const bw = Math.min(272, Math.max(180, safeW - 12));
      ctaDrawRect = { x: w * 0.5 - bw * 0.5, y: ctaY, w: bw, h: 62 };
      ctaHitRect = { x: ctaDrawRect.x, y: ctaDrawRect.y - 13, w: ctaDrawRect.w, h: 88 };

      stage.resize(w, h, {
        topPx: safe.top + 96,
        bottomPx: Math.max(142, h - (ctaDrawRect.y - 44)),
      });
    },

    update(dt) {
      t += dt;
      if (badgePop > 0) badgePop = Math.max(0, badgePop - dt * 5.8);
      stage.update(dt);
      juice.update(dt);
    },

    render3D(renderer) {
      stage.render(renderer);
    },

    pointer(type, pt) {
      if (type !== 'pointerdown') return;
      audio.unlock();

      if (hitRect(pt, ctaHitRect)) {
        audio.play('win', 0.72);
        bridge.enterDetail();
        return;
      }

      // Independent single-tap 3D blind-box mutation preview!
      const res = stage.raycastBody(pt.ndcX, pt.ndcY);
      let hitLocal = res.hit ? res.localPt : null;
      if (!hitLocal) {
        _hitVec.set(
          Math.max(-0.75, Math.min(0.75, (pt.ndcX || 0) * 0.75)),
          Math.max(-0.75, Math.min(0.75, (pt.ndcY || 0) * 0.75)),
          1.0
        );
        hitLocal = _hitVec;
      }

      let mut;
      if (taps < FEED_SHOWCASE_IDS.length) {
        mut = stage.setMutationById(FEED_SHOWCASE_IDS[taps], { hitLocalPos: hitLocal });
      } else {
        mut = stage.triggerRandomMutationAndSquish(hitLocal, { unlockedSet });
      }

      taps++;
      badgePop = 1.0;
      lastMut = mut;
      unlockedSet.add(mut.id);
      progress.lastMutationId = mut.id;
      progress.feedTaps = taps;
      progress.squishes = (progress.squishes || 0) + 1;

      const sfx = taps % 3 === 1 ? 'boing' : taps % 3 === 2 ? 'squish' : 'giggle';
      audio.play(sfx, 0.84, mut.pitch);
      if (mut.acc.id === 'fish') {
        audio.play('fish_slap', 0.88, 1.02);
      } else if (mut.id === 108) {
        audio.play('coin', 0.78, 1.15);
      }

      const eg = stage.projectEggyScreen(w, h);
      const dx = pt.x - eg.x;
      const dy = pt.y - eg.y;
      const dist = Math.hypot(dx, dy);
      const clampD = Math.min(dist, eg.r * 0.84);
      const fxX = dist > 1 ? eg.x + (dx / dist) * clampD : eg.x;
      const fxY = dist > 1 ? eg.y + (dy / dist) * clampD : eg.y;

      juice.ring(fxX, fxY, 76, mut.accent);
      juice.slash(fxX, fxY, (taps * 0.7) % Math.PI, 64, mut.accent, 5.5, false);
      juice.burst(fxX, fxY, 9, [mut.accent, mut.bodyColor, '#FFD43B', '#FFFFFF'], 240, 6.2);
    },

    drawHUD(ctx, width) {
      const safe = bridge.getSafeRect();
      const cx = width * 0.5;

      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      // Initial tap finger cue on 3D Eggy
      if (taps === 0) {
        const stageMidY = (safe.top + 96 + ctaDrawRect.y - 44) * 0.5;
        const cueX = Math.min(cx, bridge.getRightSafeX(stageMidY, 44) - 24);
        drawFeedFingerCue(ctx, cueX, stageMidY + 10, t, '点我变身奇葩蛋');
      }

      // Hook Headline
      const headY = safe.top + 30;
      const headMaxW = bridge.getSymSafeWidth(headY, 14);
      ctx.font = '900 26px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      ctx.lineWidth = 7;
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.86)';
      ctx.strokeText('10秒你能捏出几种蛋仔？', cx, headY, headMaxW);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText('10秒你能捏出几种蛋仔？', cx, headY, headMaxW);

      // Sub-badge
      const subY = safe.top + 70;
      drawBadge(ctx, cx, subY, '点1下变1种 · 共108种奇葩3D形态!', {
        bg: 'rgba(15, 23, 42, 0.82)',
        color: '#FFD43B',
        border: 'rgba(255, 212, 59, 0.60)',
        fontSize: 13.5,
        h: 31,
        padX: 14,
        maxWidth: bridge.getSymSafeWidth(subY, 14),
      });

      // Trial Mutation Status Capsule (above >=88px CTA hit target)
      const trialY = ctaDrawRect.y - 31;
      const trialMaxW = Math.min(332, bridge.getSymSafeWidth(trialY, 14));
      const trialText = taps === 0
        ? '👆 点3D蛋仔试捏盲盒变身 (0/3)'
        : taps <= 3
          ? `已试捏 ${taps}/3 种：${lastMut.name}!`
          : `已试捏 ${taps} 种：${lastMut.name}!`;
      const tScale = 1 + Math.sin(badgePop * Math.PI) * 0.10;

      ctx.save();
      ctx.translate(cx, trialY);
      ctx.scale(tScale, tScale);
      ctx.translate(-cx, -trialY);
      drawBadge(ctx, cx, trialY, trialText, {
        bg: taps >= 3 ? 'rgba(180, 83, 9, 0.92)' : 'rgba(15, 23, 42, 0.86)',
        color: taps > 0 ? '#FEF08A' : '#FFFFFF',
        border: taps > 0 ? '#FFD43B' : 'rgba(255, 255, 255, 0.36)',
        fontSize: 13.5,
        h: 29,
        padX: 14,
        maxWidth: trialMaxW,
      });
      ctx.restore();

      // Big Centered CTA Button (62px draw height, >=88px touch target)
      const pulse = 1 + Math.sin(t * 5.2) * 0.026;
      ctx.save();
      ctx.translate(cx, ctaDrawRect.y + ctaDrawRect.h * 0.5);
      ctx.scale(pulse, pulse);
      ctx.translate(-cx, -(ctaDrawRect.y + ctaDrawRect.h * 0.5));
      drawPillButton(ctx, ctaDrawRect, '挑战10秒狂捏百变蛋', {
        icon: '🔥',
        bg: '#FFD43B',
        bgBottom: '#F59E0B',
        text: '#1E1B4B',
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
