import { createAudio } from '../../../shared/audio.js';
import { createAssetBank } from '../../../shared/assets.js';
import {
  drawCachedBg, roundRectPath, hitRect, drawSprite, drawPillButton,
  drawBadge, drawFeedFingerCue, drawFeedTrialBar, createJuice,
} from '../../../shared/canvas-ui.js';

const MERGE_TIERS = [
  { lv: 1, name: '蛋小黄', r: 27, fill: '#FFF3BF', rim: '#FACC15', cat: 'eggies', id: 'yellow_pose' },
  { lv: 2, name: '蛋小粉', r: 34, fill: '#FFD6E8', rim: '#F472B6', cat: 'eggies', id: 'pink_pose' },
  { lv: 3, name: '爆破大师', r: 42, fill: '#BAE6FD', rim: '#38BDF8', cat: 'survivors', id: 'bomber' },
  { lv: 4, name: '巨型疯象王', r: 52, fill: '#FDE68A', rim: '#EAB308', cat: 'hunters', id: 'elephant' },
];

const NEIGHBOR_SPECS = [
  { key: 'doc', r: 20, fill: '#A7F3D0', rim: '#10B981', cat: 'survivors', id: 'doctor' },
  { key: 'blue', r: 26, fill: '#CCF2FF', rim: '#0284C7', cat: 'eggies', id: 'blue_pose' },
  { key: 'mag', r: 25, fill: '#E9D5FF', rim: '#A855F7', cat: 'survivors', id: 'magician' },
  { key: 'green', r: 21, fill: '#D3F9D8', rim: '#40C057', cat: 'eggies', id: 'green_happy' },
];

export function createFeed(progress, bridge) {
  const audio = progress.audio || (progress.audio = createAudio('../../shared/sfx/'));
  const assets = progress.assets || (progress.assets = createAssetBank('../../shared/assets/'));
  const juice = createJuice();

  assets.preload([
    ...MERGE_TIERS.map((m) => [m.cat, m.id]),
    ...NEIGHBOR_SPECS.map((n) => [n.cat, n.id]),
  ]);

  // Offscreen hex-primed orb cache (100% immune to C2D-06 gradient alpha bleed!)
  const orbCache = new Map();

  function ensureOrbSprite(key, spec, isCrown = false) {
    let entry = orbCache.get(key);
    if (!entry) {
      const size = 144;
      const cx = size * 0.5;
      const cy = size * 0.5;
      const R = size * 0.44;
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      const octx = c.getContext('2d');
      if (octx) {
        // Prime opaque hex fill first (C2D-06 safe!)
        octx.fillStyle = spec.fill;
        octx.beginPath();
        octx.arc(cx, cy, R, 0, Math.PI * 2);
        octx.fill();

        const g = octx.createRadialGradient(cx - R * 0.28, cy - R * 0.28, R * 0.08, cx, cy, R);
        g.addColorStop(0, '#FFFFFF');
        g.addColorStop(0.32, spec.fill);
        g.addColorStop(1, spec.rim);
        octx.fillStyle = g;
        octx.beginPath();
        octx.arc(cx, cy, R, 0, Math.PI * 2);
        octx.fill();

        octx.strokeStyle = spec.rim;
        octx.lineWidth = 4.5;
        octx.beginPath();
        octx.arc(cx, cy, R - 2, 0, Math.PI * 2);
        octx.stroke();

        octx.fillStyle = 'rgba(255, 255, 255, 0.48)';
        octx.beginPath();
        octx.ellipse(cx - R * 0.34, cy - R * 0.36, R * 0.24, R * 0.13, -Math.PI * 0.22, 0, Math.PI * 2);
        octx.fill();
      }
      entry = { size, R, baseCanvas: c, fullCanvas: null, isCrown };
      orbCache.set(key, entry);
    }

    if (!entry.fullCanvas) {
      const img = assets.get(spec.cat, spec.id);
      if (img && img.complete && img.naturalWidth > 0) {
        const { size, R } = entry;
        const cx = size * 0.5;
        const cy = size * 0.5;
        const fc = document.createElement('canvas');
        fc.width = size;
        fc.height = size;
        const fctx = fc.getContext('2d');
        if (fctx) {
          fctx.drawImage(entry.baseCanvas, 0, 0);
          drawSprite(fctx, img, cx, cy + 2, R * 1.56, R * 1.56);
          fctx.strokeStyle = '#FFFFFF';
          fctx.lineWidth = 2.4;
          fctx.beginPath();
          fctx.arc(cx, cy, R - 1.5, 0, Math.PI * 2);
          fctx.stroke();
          if (entry.isCrown) {
            fctx.font = `900 ${Math.round(R * 0.42)}px system-ui, sans-serif`;
            fctx.textAlign = 'center';
            fctx.textBaseline = 'middle';
            fctx.fillText('👑', cx, cy - R * 0.72);
          }
          entry.fullCanvas = fc;
        }
      }
    }
    return entry;
  }

  function drawFeedOrb(ctx, key, spec, x, y, r, jiggle = 0, isCrown = false) {
    const entry = ensureOrbSprite(key, spec, isCrown);
    const src = entry.fullCanvas || entry.baseCanvas;
    const diam = r / 0.44;
    const half = diam * 0.5;
    ctx.save();
    ctx.translate(x, y);
    if (Math.abs(jiggle) > 0.002) {
      ctx.scale(1 + jiggle, 1 - jiggle * 0.82);
    }
    ctx.drawImage(src, -half, -half, diam, diam);
    ctx.restore();
  }

  let t = 0;
  let taps = 0;
  let tierIdx = 0;
  let shotP = -1;
  let shotTierIdx = 0;
  let jiggle = 0;
  let turretRecoil = 0;
  let ceilingFlash = 0;
  let ctaRect = { x: 75, y: 520, w: 244, h: 60 };

  function resolveShotImpact(stageCx, targetY) {
    const prevIdx = shotTierIdx;
    const nextIdx = prevIdx >= MERGE_TIERS.length - 1 ? 1 : prevIdx + 1;
    tierIdx = nextIdx;
    const evolved = MERGE_TIERS[tierIdx];
    jiggle = 0.28;
    ceilingFlash = 1;
    audio.playCombo('pop', taps, 0.86);
    audio.playCombo('combo', taps, 0.82);
    if (evolved.lv === 4) audio.play('firework', 0.82);

    juice.hitStop(0.026);
    juice.punch(9, 0, -1, 0.02);
    juice.slash(stageCx, targetY, -0.35, 78, '#FFFBEB', 6.5);
    juice.ring(stageCx, targetY, evolved.r * 2.1, evolved.rim);
    juice.burst(stageCx, targetY, 20, [evolved.rim, evolved.fill, '#FFD43B', '#FFFFFF'], 250, 6.5);
    const callout = evolved.lv === 4
      ? '👑 Q弹升阶! 巨型疯象王!'
      : `⚡ Q弹升阶! ${evolved.name}`;
    juice.floatText(stageCx, targetY + evolved.r * 0.25, callout, '#FEF08A', 23);
  }

  let lastStageCx = 195;
  let lastTargetY = 230;

  return {
    playable() { return true; },
    layout(w, h) {
      const safe = bridge.getSafeRect();
      const ctaY = Math.min(safe.bottom - 68, h * 0.74);
      const safeW = bridge.getSymSafeWidth(ctaY + 30, 18);
      const bw = Math.min(268, Math.max(184, safeW - 12));
      ctaRect = { x: w * 0.5 - bw * 0.5, y: ctaY, w: bw, h: 60 };
    },
    update(dt) {
      t += dt;
      jiggle = Math.max(0, jiggle - dt * 3.4);
      turretRecoil = Math.max(0, turretRecoil - dt * 6.5);
      ceilingFlash = Math.max(0, ceilingFlash - dt * 4.2);

      if (shotP >= 0) {
        shotP += dt * 7.2;
        if (shotP >= 1) {
          shotP = -1;
          resolveShotImpact(lastStageCx, lastTargetY);
        }
      }
      juice.update(dt);
    },
    pointer(type, pt) {
      if (type !== 'pointerdown') return;
      audio.unlock();
      if (hitRect(pt, ctaRect)) {
        audio.play('win', 0.72);
        bridge.enterDetail();
        return;
      }
      // If a previous shot was mid-air, complete its evolution first so rapid taps stay crisp
      if (shotP >= 0) {
        shotP = -1;
        resolveShotImpact(lastStageCx, lastTargetY);
      }
      taps++;
      progress.feedTaps = taps;
      shotTierIdx = tierIdx;
      shotP = 0;
      turretRecoil = 1;
      audio.play('boing', 0.78, 1.16);
      juice.burst(lastStageCx, ctaRect.y - 84, 10, ['#FFD43B', '#38BDF8', '#FFFFFF'], 170, 4.5);
    },
    draw(ctx, w, h) {
      // 1. VERY FIRST draw call: offscreen-baked background (zero C2D-06 ghosting!)
      drawCachedBg(ctx, w, h, '#0B1026', '#1A113A', '#131B42');

      const safe = bridge.getSafeRect();
      const cx = w * 0.5;

      const boxTop = safe.top + 104;
      const boxBot = ctaRect.y - 44;
      const boxH = Math.max(210, boxBot - boxTop);
      const rightSafe = bridge.getRightSafeX((boxTop + boxBot) * 0.5, 16);
      const stageCx = Math.min(cx, (20 + rightSafe) * 0.5);
      const boxW = Math.min(264, rightSafe - 24);
      const boxX = stageCx - boxW * 0.5;

      const cur = MERGE_TIERS[tierIdx];
      const topCeilY = boxTop + 10;
      const targetY = topCeilY + cur.r + 4;
      const launcherY = boxTop + boxH - 28;
      lastStageCx = stageCx;
      lastTargetY = targetY;

      ctx.save();
      juice.applyShake(ctx, w, h);

      // 2. Bouncy Upper Merge Chamber
      ctx.fillStyle = 'rgba(13, 20, 48, 0.72)';
      roundRectPath(ctx, boxX, boxTop, boxW, boxH, 22);
      ctx.fill();

      // Top Arched Ceiling Bumper Bar
      ctx.fillStyle = ceilingFlash > 0
        ? `rgba(253, 224, 71, ${0.35 + ceilingFlash * 0.5})`
        : 'rgba(56, 189, 248, 0.28)';
      roundRectPath(ctx, boxX + 8, boxTop + 4, boxW - 16, 10, 5);
      ctx.fill();

      // Left & Right Neon Side Bumpers
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.78)';
      ctx.lineWidth = 3.2;
      roundRectPath(ctx, boxX, boxTop, boxW, boxH, 22);
      ctx.stroke();

      // Bottom Danger Line above turret
      const dangerY = launcherY - 46;
      ctx.save();
      ctx.strokeStyle = 'rgba(251, 113, 133, 0.45)';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([7, 6]);
      ctx.beginPath();
      ctx.moveTo(boxX + 12, dangerY);
      ctx.lineTo(boxX + boxW - 12, dangerY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // 3. Upper Eggy Cluster Hugging the Top Ceiling!
      const jig = Math.sin(jiggle * Math.PI * 3) * jiggle + Math.sin(t * 4.4) * 0.028;
      const n0 = NEIGHBOR_SPECS[0];
      const n1 = NEIGHBOR_SPECS[1];
      const n2 = NEIGHBOR_SPECS[2];
      const n3 = NEIGHBOR_SPECS[3];
      drawFeedOrb(ctx, n0.key, n0, boxX + 28, topCeilY + n0.r + 34, n0.r, -jig * 0.5);
      drawFeedOrb(ctx, n3.key, n3, boxX + boxW - 28, topCeilY + n3.r + 34, n3.r, -jig * 0.5);
      drawFeedOrb(ctx, n1.key, n1, stageCx - cur.r - n1.r + 4, topCeilY + n1.r + 3, n1.r, -jig * 0.65);
      drawFeedOrb(ctx, n2.key, n2, stageCx + cur.r + n2.r - 4, topCeilY + n2.r + 3, n2.r, -jig * 0.65);

      // Pulsing golden match halo around the center target Eggy orb
      const haloPulse = 0.55 + 0.35 * Math.sin(t * 7.5);
      const haloR = cur.r + 5 + Math.sin(t * 7.5) * 2.2;
      ctx.strokeStyle = `rgba(255, 212, 59, ${haloPulse})`;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(stageCx, targetY, haloR, 0, Math.PI * 2);
      ctx.stroke();

      drawFeedOrb(ctx, `tier_${tierIdx}`, cur, stageCx, targetY, cur.r, jig, cur.lv === 4);

      // Mini '⚡可合!' tag on matching top orb
      drawBadge(ctx, stageCx, targetY - cur.r - 8, '⚡同款可合!', {
        bg: 'rgba(245, 158, 11, 0.94)',
        color: '#111827',
        border: '#FFFBEB',
        fontSize: 11.5,
        h: 20,
        padX: 8,
      });

      // 4. Dotted Golden Laser Trajectory Line Aiming UPWARD from Bottom Cannon
      const swayAngle = shotP >= 0 ? 0 : Math.sin(t * 2.6) * 0.07;
      const aimStartX = stageCx + Math.sin(swayAngle) * 18;
      const aimStartY = launcherY - 20;
      const aimEndX = stageCx;
      const aimEndY = targetY + cur.r + 4;
      const segDx = aimEndX - aimStartX;
      const segDy = aimEndY - aimStartY;
      const segLen = Math.hypot(segDx, segDy);

      if (segLen > 14) {
        const step = 16;
        const phase = (t * 96) % step;
        for (let d = phase; d < segLen - 6; d += step) {
          const u = d / segLen;
          const px = aimStartX + segDx * u;
          const py = aimStartY + segDy * u;
          const dotAlpha = 0.45 + 0.5 * (1 - Math.abs(u - 0.5));
          ctx.fillStyle = `rgba(255, 212, 59, ${dotAlpha})`;
          ctx.beginPath();
          ctx.arc(px, py, 3.1, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 5. Bottom Party Slingshot / Neon Cannon Turret Aiming UPWARD
      const recoilY = turretRecoil * 7;
      ctx.save();
      ctx.translate(stageCx, launcherY + recoilY);
      // Neon base pedestal
      ctx.fillStyle = '#1E293B';
      roundRectPath(ctx, -34, 4, 68, 16, 8);
      ctx.fill();
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Rotating upward cannon barrel
      ctx.save();
      ctx.rotate(swayAngle);
      ctx.fillStyle = '#334155';
      roundRectPath(ctx, -20, -28, 40, 32, 10);
      ctx.fill();
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 2.8;
      ctx.stroke();

      // Upward chevron accent on barrel
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-8, -18);
      ctx.lineTo(0, -25);
      ctx.lineTo(8, -18);
      ctx.stroke();
      ctx.restore();
      ctx.restore();

      // 6. Loaded Orb inside Turret OR Flying Shot Orb Rocketing UPWARD!
      if (shotP >= 0) {
        const shotSpec = MERGE_TIERS[shotTierIdx];
        const ease = 1 - (1 - shotP) * (1 - shotP);
        const sy = launcherY - 8 + (targetY - (launcherY - 8)) * ease;
        const shotR = Math.min(24, shotSpec.r * 0.78);
        // Upward speed trail
        ctx.fillStyle = 'rgba(255, 212, 59, 0.28)';
        ctx.beginPath();
        ctx.ellipse(stageCx, sy + shotR * 0.9, shotR * 0.55, shotR * 1.15, 0, 0, Math.PI * 2);
        ctx.fill();
        drawFeedOrb(ctx, `tier_${shotTierIdx}`, shotSpec, stageCx, sy, shotR, -0.14, shotSpec.lv === 4);
      } else {
        const loadR = Math.min(22, cur.r * 0.74);
        drawFeedOrb(ctx, `tier_${tierIdx}`, cur, stageCx, launcherY - 4 + recoilY, loadR, 0, cur.lv === 4);
      }

      if (taps === 0) {
        drawFeedFingerCue(ctx, stageCx, launcherY - 14, t, '点一下往上发射合成!');
      }
      ctx.restore();

      // 7. Headline, Sub-badge, Trial Progress Bar & CTA Button
      ctx.save();
      const headMaxW = bridge.getSymSafeWidth(safe.top + 30, 14);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 26px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      ctx.lineWidth = 7;
      ctx.strokeStyle = 'rgba(11, 16, 38, 0.92)';
      ctx.strokeText('往上发射 · Q弹合出巨无霸!', cx, safe.top + 30, headMaxW);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText('往上发射 · Q弹合出巨无霸!', cx, safe.top + 30, headMaxW);

      drawBadge(ctx, cx, safe.top + 68, '🎯 弹射冲顶连环爆 · 一发爽合24蛋仔', {
        bg: 'rgba(15, 23, 42, 0.86)',
        color: '#FFD43B',
        border: 'rgba(255, 212, 59, 0.62)',
        fontSize: 13.5,
        h: 30,
        maxWidth: bridge.getSymSafeWidth(safe.top + 68, 14),
      });

      drawFeedTrialBar(ctx, cx, ctaRect.y - 20, taps, 3, {
        idleText: '👆 点画面往上发射试合成',
        progressPrefix: '🚀 Q弹升阶',
        doneText: '👑 巨无霸已觉醒! 点下方全屏爽射',
        maxWidth: Math.min(274, bridge.getSymSafeWidth(ctaRect.y - 20, 16)),
      });

      const pulse = 1 + Math.sin(t * 5.2) * 0.028;
      ctx.translate(cx, ctaRect.y + ctaRect.h * 0.5);
      ctx.scale(pulse, pulse);
      ctx.translate(-cx, -(ctaRect.y + ctaRect.h * 0.5));
      drawPillButton(ctx, ctaRect, '进全屏爽射合合乐', {
        bg: '#FFD43B',
        bgBottom: '#F59E0B',
        text: '#111827',
        fontSize: 20,
        shimmer: t,
      });
      ctx.restore();

      juice.draw(ctx);
    },
    cancel() {},
  };
}
