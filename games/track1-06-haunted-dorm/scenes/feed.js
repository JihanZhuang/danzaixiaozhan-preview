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

function drawCobweb(ctx, x, y, size, flipX = 1, flipY = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(flipX, flipY);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i <= 3; i++) {
    const a = (i / 3) * (Math.PI * 0.5);
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * size, Math.sin(a) * size);
  }
  for (const r of [size * 0.42, size * 0.78]) {
    ctx.moveTo(r, 0);
    ctx.quadraticCurveTo(r * 0.65, r * 0.65, 0, r);
  }
  ctx.stroke();
  ctx.restore();
}

function drawClawMarks(ctx, cx, cy) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.35);
  ctx.strokeStyle = 'rgba(220, 38, 38, 0.42)';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = -1; i <= 1; i++) {
    ctx.moveTo(-10, i * 4.5);
    ctx.lineTo(10, i * 4.5 + 1.5);
  }
  ctx.stroke();
  ctx.restore();
}

function drawDormBed(ctx, cx, cy, w, h, sleeping, t) {
  const x = cx - w * 0.5;
  const y = cy - h * 0.5;
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  roundRectPath(ctx, x + 2, y + 4, w, h, 8);
  ctx.fill();

  ctx.fillStyle = '#451A03';
  roundRectPath(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.fillStyle = '#78350F';
  roundRectPath(ctx, x + 2, y + 2, w - 4, 11, 5);
  ctx.fill();

  ctx.fillStyle = '#CBD5E1';
  roundRectPath(ctx, x + 4, y + 12, w - 8, h - 16, 5);
  ctx.fill();
  ctx.fillStyle = '#F1F5F9';
  roundRectPath(ctx, cx - (w - 16) * 0.5, y + 15, w - 16, 11, 4);
  ctx.fill();

  const quiltTop = sleeping ? y + 29 : y + 35;
  ctx.fillStyle = sleeping ? '#1E3A8A' : '#1D4ED8';
  roundRectPath(ctx, x + 4, quiltTop, w - 8, y + h - 4 - quiltTop, 5);
  ctx.fill();
  ctx.fillStyle = '#60A5FA';
  roundRectPath(ctx, x + 6, quiltTop + 2, w - 12, 5, 2.5);
  ctx.fill();

  if (!sleeping) {
    const pulse = 0.55 + Math.sin(t * 6) * 0.28;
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

  let sleepTimer = 0;
  let doorClosed = 0;
  let hunterPhase = 0;
  let hunterRetreatTimer = 0;
  let scratchShake = 0;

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
    const stageBot = ctaRect.y - 16;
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
        hunterPhase += dt * 1.12;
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

      taps++;
      progress.feedTaps = taps;
      sleepTimer = 2.6;
      hunterRetreatTimer = 2.2;
      scratchShake = 1.0;
      try { if (typeof dy !== 'undefined' && typeof dy.vibrateShort === 'function') dy.vibrateShort({}); } catch (_) {}
      audio.play('slam', 0.80, 0.95);
      audio.play('heartbeat', 0.65, 1.08);
      const stageCy = (m.stageTop + m.stageBot) * 0.5;
      juice.punch(6.5, 0, -1, 0.015);
      juice.ring(m.cx - 56, stageCy + 36, 64, '#38BDF8');
      juice.burst(m.cx - 56, stageCy + 36, 12, ['#60A5FA', '#FACC15', '#FFFFFF'], 185, 5);
      juice.floatText(m.cx, stageCy - 8, '🔒 锁门装睡成功！猛鬼挠门后已离开', '#FEF08A', 15.5);
    },
    draw(ctx, w, h) {
      viewW = w;
      viewH = h;
      const m = getLayout(w, h);
      // Pitch-black Fright-Night haunted blackout background
      drawCachedBg(ctx, w, h, '#04050B', '#080B14', '#060710');

      const flicker = (Math.sin(t * 17) > 0.92 || Math.sin(t * 7.3) < -0.94) ? 0.35 : 1.0;
      const isSleeping = sleepTimer > 0.05;

      // Eerie stone floor cracks & cold haunted grid
      ctx.save();
      const tile = 34;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.045)';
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

      // Pulsing blood-red horror edge vignette when awake
      const dreadPulse = isSleeping ? 0.08 : (0.18 + Math.abs(Math.sin(t * 3.6)) * 0.14);
      ctx.strokeStyle = `rgba(185, 28, 28, ${dreadPulse.toFixed(3)})`;
      ctx.lineWidth = 22;
      ctx.strokeRect(0, 0, w, h);

      juice.applyShake(ctx, w, h);

      // Square Mini-Labyrinth Diorama (`stSize × stSize`)!
      const stageSymW = bridge.getSymSafeWidth((m.stageTop + m.stageBot) * 0.5, 14);
      const availH = Math.max(220, m.stageBot - m.stageTop);
      const stSize = Math.min(308, Math.max(232, Math.min(stageSymW - 6, availH)));
      const stL = Math.round(m.cx - stSize * 0.5);
      const stT = Math.round(m.stageTop + (availH - stSize) * 0.5);

      // Outer square maze frame
      ctx.fillStyle = '#070A13';
      roundRectPath(ctx, stL, stT, stSize, stSize, 12);
      ctx.fill();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 3.5;
      ctx.stroke();

      // Inner maze corridor bends (L-corridors + central maze wall block + 2 rooms + top-right EXIT)
      const roomW = Math.round(stSize * 0.42);
      const roomH = Math.round(stSize * 0.41);

      // Top-Left Empty Trap Room (202室 · 无床暗室)
      const rTopX = stL + 8;
      const rTopY = stT + 8;
      ctx.fillStyle = '#110C16';
      roundRectPath(ctx, rTopX, rTopY, roomW, roomH, 8);
      ctx.fill();
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      drawCobweb(ctx, rTopX + 2, rTopY + 2, 20, 1, 1);
      drawClawMarks(ctx, rTopX + roomW * 0.5, rTopY + roomH * 0.56);
      fillFittedText(ctx, '202暗室·无床!', rTopX + roomW * 0.5, rTopY + 15, roomW - 10, 11.5, {
        weight: 900,
        color: '#F87171',
      });

      // Top-Right Maze EXIT Gate
      const exitW = stSize - roomW - 28;
      const exitX = rTopX + roomW + 12;
      ctx.fillStyle = 'rgba(6, 78, 59, 0.55)';
      roundRectPath(ctx, exitX, rTopY, exitW, 30, 8);
      ctx.fill();
      ctx.strokeStyle = `rgba(52, 211, 153, ${0.55 + 0.35 * flicker})`;
      ctx.lineWidth = 2;
      ctx.stroke();
      fillFittedText(ctx, '🚪 EXIT 迷宫出口 ▲', exitX + exitW * 0.5, rTopY + 15.5, exitW - 10, 11.5, {
        weight: 900,
        color: '#6EE7B7',
      });

      // Maze inner wall divider block creating a true winding square maze turn!
      const wallBlkX = exitX + 28;
      const wallBlkY = rTopY + 68;
      const wallBlkW = exitW - 32;
      const wallBlkH = 26;
      ctx.fillStyle = '#1E293B';
      roundRectPath(ctx, wallBlkX, wallBlkY, wallBlkW, wallBlkH, 5);
      ctx.fill();
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Winding eerie maze guide path dots from 101室 around the maze wall to EXIT
      ctx.save();
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.28)';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      ctx.moveTo(rTopX + roomW + 18, stT + stSize - 56);
      ctx.lineTo(stL + stSize - 24, stT + stSize - 56);
      ctx.lineTo(stL + stSize - 24, wallBlkY + wallBlkH + 16);
      ctx.lineTo(exitX + 14, wallBlkY + wallBlkH + 16);
      ctx.lineTo(exitX + 14, rTopY + 34);
      ctx.stroke();
      ctx.restore();

      // Bottom-Left Bed Safe Room (101室 · 有床可睡)
      const rBotX = stL + 8;
      const rBotY = stT + stSize - roomH - 8;
      ctx.fillStyle = isSleeping ? '#0B192C' : '#0F172A';
      roundRectPath(ctx, rBotX, rBotY, roomW, roomH, 8);
      ctx.fill();
      ctx.strokeStyle = isSleeping ? '#38BDF8' : '#64748B';
      ctx.lineWidth = 2.6;
      ctx.stroke();
      drawCobweb(ctx, rBotX + 2, rBotY + roomH - 2, 18, 1, -1);

      // Doorway & Heavy Locked Iron Door on right wall of 101室
      const doorX = rBotX + roomW - 3;
      const doorY = rBotY + roomH * 0.34;
      const doorH = 42;
      ctx.fillStyle = '#070A13';
      ctx.fillRect(doorX - 1, doorY, 8, doorH);
      if (doorClosed > 0.03) {
        const curH = doorH * doorClosed;
        ctx.fillStyle = '#38BDF8';
        roundRectPath(ctx, doorX - 2, doorY, 7, curH, 3);
        ctx.fill();
        ctx.strokeStyle = '#E0F2FE';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
      drawClawMarks(ctx, doorX + 14, doorY + 20);

      fillFittedText(ctx, isSleeping ? '🔒 101室·铁门已锁' : '🛏️ 101室·有床装睡', rBotX + roomW * 0.5, rBotY + 15, roomW - 10, 11.5, {
        weight: 900,
        color: isSleeping ? '#7DD3FC' : '#FDE047',
      });

      const bedCx = rBotX + roomW * 0.42;
      const bedCy = rBotY + roomH * 0.58;
      drawDormBed(ctx, bedCx, bedCy, 48, 64, isSleeping, t);

      // Eggy Protagonist (with crisp white/gold sticker outline + warm lantern halo)
      const eggyX = isSleeping ? bedCx : rBotX + roomW * 0.74;
      const eggyY = isSleeping ? bedCy - 2 : bedCy + 4 + Math.sin(t * 7) * 2.5;
      ctx.fillStyle = isSleeping ? 'rgba(56, 189, 248, 0.16)' : `rgba(253, 224, 71, ${(0.15 * flicker).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(eggyX, eggyY, 44, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
      ctx.beginPath();
      ctx.arc(eggyX, eggyY + 1, 20, 0, Math.PI * 2);
      ctx.fill();
      const eggyImg = isSleeping ? assets.getEggy('green', 'sleep') : assets.getEggy('red', 'walk');
      drawSprite(ctx, eggyImg, eggyX, eggyY, 44, 44, { shadow: true });

      if (isSleeping) {
        const zOff = (t * 20) % 16;
        fillFittedText(ctx, 'Zzz...', bedCx + 20, bedCy - 26 - zOff * 0.35, 56, 13, {
          weight: 900,
          color: '#BAE6FD',
          strokeColor: '#04050B',
          strokeWidth: 3,
        });
      }

      // Stalking Fierce Ghost turning corners in the Square Maze!
      const patrolSin = Math.sin(hunterPhase);
      let hx = exitX + 24 + (patrolSin + 1) * 0.5 * (exitW - 48);
      let hy = hunterRetreatTimer > 0
        ? wallBlkY - 16 - (2.2 - hunterRetreatTimer) * 14
        : (rBotY + 38 + Math.cos(hunterPhase * 0.8) * 26);
      if (scratchShake > 0.25 && isSleeping) {
        hx = doorX + 26 + Math.sin(t * 44) * 3;
        hy = doorY + 20;
      }

      // Blood-red vision cone & ominous dark aura
      if (hunterRetreatTimer <= 0) {
        ctx.fillStyle = 'rgba(220, 38, 38, 0.22)';
        ctx.beginPath();
        ctx.moveTo(hx, hy);
        ctx.lineTo(doorX + 2, doorY - 12);
        ctx.lineTo(doorX + 2, doorY + doorH + 14);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(220, 38, 38, 0.26)';
      ctx.beginPath();
      ctx.arc(hx, hy + 2, 32, 0, Math.PI * 2);
      ctx.fill();
      drawSprite(ctx, assets.getHunter('clown'), hx, hy, 66, 66, {
        flipX: true,
        rot: Math.sin(t * 6) * 0.06,
      });
      // Glowing red eyes piercing the gloom!
      ctx.fillStyle = '#FF2E4D';
      ctx.beginPath();
      ctx.arc(hx - 7, hy - 10, 2.4, 0, Math.PI * 2);
      ctx.arc(hx - 1, hy - 10, 2.4, 0, Math.PI * 2);
      ctx.fill();

      drawBadge(
        ctx,
        hx,
        hy - 39,
        hunterRetreatTimer > 0 ? '…锁门在睡 · 离开' : '👁️ 午夜查房?!',
        {
          bg: hunterRetreatTimer > 0 ? 'rgba(15, 23, 42, 0.94)' : 'rgba(127, 29, 29, 0.95)',
          color: hunterRetreatTimer > 0 ? '#94A3B8' : '#FECACA',
          border: hunterRetreatTimer > 0 ? '#475569' : '#EF4444',
          fontSize: 10.5,
          padX: 7,
          h: 20,
          maxWidth: 108,
        },
      );

      if (!isSleeping) {
        drawFeedFingerCue(ctx, bedCx + 6, bedCy + 6, t, '点一下锁门装睡');
      }

      // Title & Horror Status Badge
      const symW = bridge.getSymSafeWidth(m.titleY, 16);
      fillFittedText(ctx, '蛋仔猛鬼宿舍：装睡逃出生天', m.cx, m.titleY, symW, 23, {
        weight: 900,
        color: '#F8FAFC',
        strokeColor: '#04050B',
        strokeWidth: 6.5,
        minSize: 16.5,
      });

      const statusText = isSleeping
        ? `🔒 装睡骗走猛鬼 ×${taps} · 趁它转身快闯出迷宫！`
        : '🕯️ 午夜停电迷宫！有床快装睡 · 测测几秒逃出出口';
      drawBadge(ctx, m.cx, m.badgeY, statusText, {
        bg: isSleeping ? 'rgba(15, 23, 42, 0.94)' : 'rgba(69, 10, 10, 0.92)',
        color: isSleeping ? '#7DD3FC' : '#FECACA',
        border: isSleeping ? '#38BDF8' : '#DC2626',
        fontSize: 13,
        padX: 13,
        h: 30,
        maxWidth: bridge.getSymSafeWidth(m.badgeY, 14),
      });

      const pulse = 1 + Math.sin(t * 5.2) * 0.025;
      ctx.save();
      ctx.translate(m.cx, ctaRect.y + ctaRect.h * 0.5);
      ctx.scale(pulse, pulse);
      ctx.translate(-m.cx, -(ctaRect.y + ctaRect.h * 0.5));
      drawPillButton(ctx, ctaRect, '闯入惊魂迷宫逃生', {
        icon: '🕯️',
        bg: '#DC2626',
        bgBottom: '#7F1D1D',
        text: '#FEF08A',
        border: '#FACC15',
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
