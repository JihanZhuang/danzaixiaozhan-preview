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

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function drawDormBed(ctx, cx, cy, w, h, sleeping, t) {
  const x = cx - w * 0.5;
  const y = cy - h * 0.5;
  ctx.save();
  // Drop shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
  roundRectPath(ctx, x + 2, y + 4, w, h, 8);
  ctx.fill();

  // Wooden bed frame (classic Haunted Dorm warm oak headboard)
  ctx.fillStyle = '#78350F';
  roundRectPath(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.fillStyle = '#B45309';
  roundRectPath(ctx, x + 2, y + 2, w - 4, 12, 5);
  ctx.fill();

  // Mattress
  ctx.fillStyle = '#E2E8F0';
  roundRectPath(ctx, x + 4, y + 13, w - 8, h - 17, 6);
  ctx.fill();

  // Pillow
  ctx.fillStyle = '#FFFFFF';
  roundRectPath(ctx, cx - (w - 18) * 0.5, y + 16, w - 18, 13, 5);
  ctx.fill();

  // Blue starry quilt
  const quiltTop = sleeping ? y + 32 : y + 38;
  ctx.fillStyle = sleeping ? '#2563EB' : '#3B82F6';
  roundRectPath(ctx, x + 4, quiltTop, w - 8, y + h - 4 - quiltTop, 6);
  ctx.fill();
  ctx.fillStyle = '#60A5FA';
  roundRectPath(ctx, x + 6, quiltTop + 2, w - 12, 6, 3);
  ctx.fill();

  // Gold target ring when awake
  if (!sleeping) {
    const pulse = 0.55 + Math.sin(t * 6) * 0.25;
    ctx.strokeStyle = `rgba(250, 204, 21, ${pulse})`;
    ctx.lineWidth = 2.2;
    roundRectPath(ctx, x - 3, y - 3, w + 6, h + 6, 10);
    ctx.stroke();
  }
  ctx.restore();
}

export function createFeed(progress, bridge) {
  const audio = progress.audio || (progress.audio = createAudio('../../shared/sfx/'));
  const assets = progress.assets || (progress.assets = createAssetBank('../../shared/assets/'));
  const juice = createJuice();

  assets.preload([
    ['eggies', 'yellow_walk'],
    ['eggies', 'red_run1'],
    ['eggies', 'green_sleep'],
    ['hunters', 'clown'],
    ['hunters', 'catgirl'],
  ]);

  let viewW = 390;
  let viewH = 844;
  let t = 0;
  let taps = 0;
  let entering = false;
  let ctaRect = { x: 65, y: 610, w: 260, h: 62 };

  // Feed interactive diorama state:
  // Tap once -> Eggy jumps into bed, iron door slams shut, fierce Clown scratches once & retreats!
  let sleepTimer = 0;
  let doorClosed = 0;
  let hunterPhase = 0; // loops stalking corridor
  let hunterRetreatTimer = 0;
  let scratchShake = 0;

  function getLayout(w, h) {
    const safe = bridge.getSafeRect();
    const cx = w * 0.5;
    const ctaH = 62;
    const idealCtaY = Math.round(h * 0.78 - ctaH * 0.5);
    const ctaY = Math.round(Math.min(safe.bottom - ctaH - 8, idealCtaY));
    const safeCtaW = bridge.getSymSafeWidth(ctaY + ctaH * 0.5, 16);
    const bw = Math.min(272, Math.max(188, safeCtaW - 8));
    ctaRect = { x: Math.round(cx - bw * 0.5), y: ctaY, w: bw, h: ctaH };

    const titleY = safe.top + 22;
    const badgeY = safe.top + 56;
    const stageTop = badgeY + 24;
    const stageBot = ctaRect.y - 18;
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
      if (sleepTimer > 0) {
        sleepTimer = Math.max(0, sleepTimer - dt);
        doorClosed += (1 - doorClosed) * (1 - Math.exp(-16 * dt));
      } else {
        doorClosed += (0 - doorClosed) * (1 - Math.exp(-8 * dt));
      }
      if (hunterRetreatTimer > 0) {
        hunterRetreatTimer = Math.max(0, hunterRetreatTimer - dt);
      } else {
        hunterPhase += dt * 1.15;
      }
      if (scratchShake > 0) scratchShake = Math.max(0, scratchShake - dt * 3.5);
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
        audio.play('win', 0.72);
        bridge.enterDetail();
        setTimeout(() => { entering = false; }, 600);
        return;
      }

      // Single-tap Feed interaction: Jump into dorm bed & fool the fierce ghost!
      taps++;
      progress.feedTaps = taps;
      sleepTimer = 2.6;
      hunterRetreatTimer = 2.2;
      scratchShake = 1.0;
      try { if (typeof dy !== 'undefined' && typeof dy.vibrateShort === 'function') dy.vibrateShort({}); } catch (_) {}
      audio.play('slam', 0.78, 1.05);
      audio.play('boing', 0.62, 1.12);
      const stageCy = (m.stageTop + m.stageBot) * 0.5;
      juice.punch(6, 0, -1, 0.015);
      juice.ring(m.cx - 46, stageCy + 18, 66, '#38BDF8');
      juice.burst(m.cx - 46, stageCy + 18, 12, ['#60A5FA', '#FACC15', '#FFFFFF'], 190, 5);
      juice.floatText(m.cx, stageCy - 2, '💤 上床装睡成功！猛鬼已放弃离开', '#FEF08A', 16.5);
    },
    draw(ctx, w, h) {
      viewW = w;
      viewH = h;
      const m = getLayout(w, h);
      drawCachedBg(ctx, w, h, '#080C1A', '#111930', '#0D1326');

      // Subtle full-bleed haunted dorm floor tile grid across entire viewport (zero black bars!)
      ctx.save();
      const tile = 36;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.07)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let gx = 0; gx < w; gx += tile) {
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
      }
      for (let gy = 0; gy < h; gy += tile) {
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
      }
      ctx.stroke();

      juice.applyShake(ctx, w, h);

      const symW = bridge.getSymSafeWidth(m.titleY, 16);
      fillFittedText(ctx, '蛋仔猛鬼宿舍：装睡逃出生天', m.cx, m.titleY, symW, 23.5, {
        weight: 900,
        color: '#F8FAFC',
        strokeColor: 'rgba(6, 9, 19, 0.94)',
        strokeWidth: 6,
        minSize: 16.5,
      });

      const isSleeping = sleepTimer > 0.05;
      const statusText = isSleeping
        ? `🔒 装睡骗过猛鬼 ×${taps} · 趁它走远冲向出口！`
        : '⚠️ 猛鬼巡楼中！有床快装睡 · 测测几秒逃出宿舍';
      drawBadge(ctx, m.cx, m.badgeY, statusText, {
        bg: isSleeping ? 'rgba(15, 23, 42, 0.92)' : 'rgba(69, 10, 10, 0.88)',
        color: isSleeping ? '#7DD3FC' : '#FECACA',
        border: isSleeping ? '#38BDF8' : '#EF4444',
        fontSize: 13.5,
        padX: 14,
        h: 30,
        maxWidth: bridge.getSymSafeWidth(m.badgeY, 14),
      });

      // === HAUNTED DORM CUTAWAY STAGE (Left: 201 有床房 & 202 无床空房 | Right: 惊魂走廊 + EXIT) ===
      const stageSymW = bridge.getSymSafeWidth((m.stageTop + m.stageBot) * 0.5, 16);
      const stW = Math.min(316, Math.max(236, stageSymW - 8));
      const stH = Math.max(220, m.stageBot - m.stageTop);
      const stL = Math.round(m.cx - stW * 0.5);
      const stT = m.stageTop;
      const corrL = stL + Math.round(stW * 0.56);
      const corrW = stL + stW - corrL;

      // Top Glowing EXIT Gate Banner at end of corridor
      const exitY = stT + 6;
      ctx.fillStyle = 'rgba(16, 185, 129, 0.22)';
      roundRectPath(ctx, corrL + 8, exitY, corrW - 16, 30, 8);
      ctx.fill();
      ctx.strokeStyle = '#34D399';
      ctx.lineWidth = 2;
      ctx.stroke();
      fillFittedText(ctx, 'EXIT 出口 ▲', corrL + corrW * 0.5, exitY + 15.5, corrW - 22, 12, {
        weight: 900,
        color: '#6EE7B7',
      });

      // Top Room (202 空房无床!)
      const r1T = stT + 6;
      const r1H = Math.round(stH * 0.37);
      const roomW = corrL - stL - 8;
      ctx.fillStyle = 'rgba(30, 41, 59, 0.72)';
      roundRectPath(ctx, stL, r1T, roomW, r1H, 10);
      ctx.fill();
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 4;
      roundRectPath(ctx, stL, r1T, roomW, r1H, 10);
      ctx.stroke();
      // Open doorway gap on right wall of 202
      ctx.fillStyle = '#111930';
      ctx.fillRect(stL + roomW - 4, r1T + r1H * 0.36, 8, 28);
      fillFittedText(ctx, '202室 · 无床空房!', stL + roomW * 0.5, r1T + 16, roomW - 16, 10.5, {
        weight: 800,
        color: '#F87171',
      });
      // Broken planks X icon inside empty room
      ctx.strokeStyle = 'rgba(248, 113, 113, 0.45)';
      ctx.lineWidth = 2.5;
      const exX = stL + roomW * 0.5;
      const exY = r1T + r1H * 0.60;
      ctx.beginPath();
      ctx.moveTo(exX - 14, exY - 10);
      ctx.lineTo(exX + 14, exY + 10);
      ctx.moveTo(exX + 14, exY - 10);
      ctx.lineTo(exX - 14, exY + 10);
      ctx.stroke();

      // Bottom Room (201 有床安全房 — Player + Dorm Bed + Slamming Iron Door!)
      const r2T = r1T + r1H + 12;
      const r2H = stT + stH - r2T - 4;
      ctx.fillStyle = isSleeping ? 'rgba(15, 29, 58, 0.90)' : 'rgba(38, 50, 78, 0.88)';
      roundRectPath(ctx, stL, r2T, roomW, r2H, 10);
      ctx.fill();
      ctx.strokeStyle = isSleeping ? '#38BDF8' : '#64748B';
      ctx.lineWidth = 4.5;
      roundRectPath(ctx, stL, r2T, roomW, r2H, 10);
      ctx.stroke();

      fillFittedText(ctx, isSleeping ? '201室 · 铁门已锁' : '201室 · 有床可睡', stL + roomW * 0.5, r2T + 15, roomW - 16, 10.8, {
        weight: 900,
        color: isSleeping ? '#7DD3FC' : '#FDE047',
      });

      // Doorway on right wall of 201 + animated Iron Door
      const doorY = r2T + r2H * 0.34;
      const doorH = 38;
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(stL + roomW - 4, doorY, 8, doorH);
      // Sliding iron door leaf
      const leafH = Math.max(5, doorH * doorClosed);
      ctx.fillStyle = isSleeping ? '#38BDF8' : '#94A3B8';
      ctx.fillRect(stL + roomW - 3, doorY, 6, leafH);

      // Bed inside 201
      const bedX = stL + roomW * 0.34;
      const bedY = r2T + r2H * 0.58;
      drawDormBed(ctx, bedX, bedY, 50, 68, isSleeping, t);

      // Eggy character (either panicking near doorway OR sleeping snugly in bed!)
      if (isSleeping) {
        drawSprite(ctx, assets.getEggy('green', 'sleep'), bedX, bedY - 4, 46, 46, { shadow: false });
        const zBob = (t * 24) % 18;
        fillFittedText(ctx, 'Zzz', bedX + 24, bedY - 22 - zBob * 0.4, 38, 12, {
          weight: 900,
          color: '#BAE6FD',
        });
      } else {
        const panicX = stL + roomW * 0.72 + Math.sin(t * 9) * 2.5;
        const panicY = r2T + r2H * 0.60 + Math.abs(Math.cos(t * 9)) * -4;
        drawSprite(ctx, assets.getEggy('red', 'walk'), panicX, panicY, 44, 44, { shadow: true });
      }

      // Fierce Ghost (惊魂小丑) stalking in the right corridor!
      const hX = corrL + corrW * 0.50 + (scratchShake > 0.2 ? Math.sin(t * 45) * 3 : 0);
      let hY;
      if (hunterRetreatTimer > 0) {
        const p = 1 - hunterRetreatTimer / 2.2;
        hY = clamp((doorY + 18) - Math.max(0, p - 0.32) * 145, stT + 54, stT + stH - 36);
      } else {
        hY = stT + 66 + ((Math.sin(hunterPhase) + 1) * 0.5) * (stH - 104);
      }

      // Crimson horror vision cone when not retreating
      if (hunterRetreatTimer <= 0.1) {
        ctx.save();
        ctx.fillStyle = 'rgba(239, 68, 68, 0.20)';
        ctx.beginPath();
        ctx.moveTo(hX, hY);
        ctx.lineTo(stL + roomW - 2, hY - 42);
        ctx.lineTo(stL + roomW - 2, hY + 42);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Red aura under Hunter
      ctx.save();
      ctx.fillStyle = hunterRetreatTimer > 0 ? 'rgba(148, 163, 184, 0.22)' : 'rgba(225, 29, 72, 0.28)';
      ctx.beginPath();
      ctx.arc(hX, hY + 16, 24 + Math.sin(t * 7) * 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      drawSprite(ctx, assets.getHunter('clown'), hX, hY, 74, 74, {
        shadow: true,
        flipX: hunterRetreatTimer <= 0,
      });

      const bubbleTxt = hunterRetreatTimer > 0
        ? (hunterRetreatTimer > 1.55 ? '哐! 锁门睡了?' : '切，走人了...')
        : '! 谁没睡觉?!';
      drawBadge(ctx, hX, hY - 42, bubbleTxt, {
        bg: hunterRetreatTimer > 0 ? 'rgba(15, 23, 42, 0.92)' : 'rgba(127, 29, 29, 0.94)',
        color: hunterRetreatTimer > 0 ? '#CBD5E1' : '#FECACA',
        border: hunterRetreatTimer > 0 ? '#64748B' : '#EF4444',
        fontSize: 9.8,
        padX: 7,
        h: 19,
        maxWidth: corrW + 16,
        noClamp: true,
      });

      if (!isSleeping && taps === 0) {
        drawFeedFingerCue(ctx, bedX + 12, bedY + 10, t, '点一下上床装睡');
      }

      drawPillButton(ctx, ctaRect, '进入宿舍逃生计时', {
        icon: '🚪',
        bg: '#FACC15',
        bgBottom: '#D97706',
        border: '#FEF9C3',
        text: '#111827',
        fontSize: 19.5,
        shimmer: t,
      });

      juice.draw(ctx);
      ctx.restore();
    },
    cancel() {},
  };
}
