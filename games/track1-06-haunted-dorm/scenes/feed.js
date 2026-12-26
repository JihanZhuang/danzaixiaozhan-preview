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
import { ensureHorrorAudio } from '../horror-audio.js';

const FEED_WALL_H = 14;

function drawThinBrickWall(ctx, x1, y1, x2, y2, thick = 7.5) {
  const horiz = Math.abs(y2 - y1) < 1;
  const half = thick * 0.5;
  ctx.save();
  if (horiz) {
    const lx = Math.min(x1, x2) - half;
    const w = Math.abs(x2 - x1) + thick;
    const baseY = y1;
    const roofY = baseY - FEED_WALL_H;
    // South floor AO drop shadow
    ctx.fillStyle = 'rgba(6, 10, 22, 0.40)';
    ctx.fillRect(lx + 1, baseY, w, 5.5);
    // 14px Tall Front-Facing Vertical Brick Facade!
    ctx.fillStyle = '#334563';
    ctx.fillRect(lx, roofY + half, w, FEED_WALL_H);
    ctx.fillStyle = '#24324A';
    ctx.fillRect(lx, baseY - 3.5, w, 3.5);
    // Staggered brick mortar lines
    ctx.fillStyle = '#1D293E';
    ctx.fillRect(lx, roofY + half + 5, w, 1.0);
    ctx.fillRect(lx, roofY + half + 10, w, 1.0);
    for (let bx = lx + 12; bx < lx + w - 5; bx += 15) {
      ctx.fillRect(bx, roofY + half, 1.0, 5);
      ctx.fillRect(bx + 7, roofY + half + 5, 1.0, 5);
    }
    // Moonlit stone cornice cap on roof
    ctx.fillStyle = '#7E95B8';
    roundRectPath(ctx, lx, roofY - half, w, thick, 2.0);
    ctx.fill();
    ctx.fillStyle = '#AFC3E0';
    ctx.fillRect(lx + 1.5, roofY - half + 1, Math.max(2, w - 3), 1.6);
  } else {
    const yTop = Math.min(y1, y2);
    const yBot = Math.max(y1, y2);
    const spanY = Math.max(4, yBot - yTop);
    const lx = x1 - half;
    // Floor cast shadow on East side
    ctx.fillStyle = 'rgba(6, 10, 22, 0.30)';
    ctx.fillRect(lx + thick, yTop - 2, 4.5, spanY + 4);
    // Vertical wall side extrusion + south brick end-cap
    ctx.fillStyle = '#2B3B56';
    ctx.fillRect(lx, yTop - FEED_WALL_H, thick, spanY + FEED_WALL_H);
    ctx.fillStyle = '#384C6C';
    ctx.fillRect(lx, yBot - FEED_WALL_H + half, thick, FEED_WALL_H);
    // Moonlit roof ridge cap
    ctx.fillStyle = '#7E95B8';
    roundRectPath(ctx, lx, yTop - FEED_WALL_H - half, thick, spanY + thick, 2.0);
    ctx.fill();
    ctx.fillStyle = '#B0C4E0';
    ctx.fillRect(lx + 1.2, yTop - FEED_WALL_H - half + 1.5, 1.6, Math.max(2, spanY + thick - 3));
  }
  ctx.restore();
}

function drawDormDeskMini(ctx, x, y) {
  ctx.save();
  ctx.fillStyle = 'rgba(10, 14, 24, 0.36)';
  roundRectPath(ctx, x + 2, y + 6, 32, 10, 3);
  ctx.fill();
  // 3D front wood apron
  ctx.fillStyle = '#4E2E14';
  roundRectPath(ctx, x + 1, y, 30, 12, 2.5);
  ctx.fill();
  // Tabletop
  ctx.fillStyle = '#85532B';
  roundRectPath(ctx, x, y - 7, 32, 12, 3);
  ctx.fill();
  ctx.strokeStyle = '#B47B48';
  ctx.lineWidth = 1.1;
  ctx.stroke();
  // Standing 3D brass bedside lamp
  const lx = x + 23;
  const ly = y - 2;
  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(lx, ly);
  ctx.lineTo(lx, ly - 8);
  ctx.stroke();
  ctx.fillStyle = 'rgba(251, 191, 36, 0.24)';
  ctx.beginPath();
  ctx.arc(lx, ly - 9, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FDE68A';
  ctx.beginPath();
  ctx.moveTo(lx - 4, ly - 13);
  ctx.lineTo(lx + 4, ly - 13);
  ctx.lineTo(lx + 6, ly - 7);
  ctx.lineTo(lx - 6, ly - 7);
  ctx.closePath();
  ctx.fill();
  // Open notebook
  ctx.fillStyle = '#F1F5F9';
  ctx.fillRect(x + 4, y - 4, 10, 7);
  ctx.restore();
}

function drawDormBed(ctx, cx, cy, w, h, sleeping, t, isSingle = false) {
  const flatH = Math.round(h * 0.74);
  const x = cx - w * 0.5;
  const topY = cy - flatH * 0.5 - 4;
  const botY = topY + flatH;
  ctx.save();
  ctx.fillStyle = 'rgba(8, 12, 22, 0.44)';
  roundRectPath(ctx, x + 2, topY + 10, w, flatH + 6, 7);
  ctx.fill();

  // Tall 3D Wooden Headboard
  ctx.fillStyle = isSingle ? '#6B3410' : '#5C2D0C';
  roundRectPath(ctx, x - 1, topY - 10, w + 2, 16, 5);
  ctx.fill();
  ctx.fillStyle = isSingle ? '#B45309' : '#92400E';
  roundRectPath(ctx, x + 2, topY - 8, w - 4, 9, 3);
  ctx.fill();

  // 3D Bed Front Footboard / Vertical Side Edge
  ctx.fillStyle = '#4A240B';
  roundRectPath(ctx, x, botY - 4, w, 12, 5);
  ctx.fill();

  // Mattress Top Surface
  ctx.fillStyle = '#5C2D0C';
  roundRectPath(ctx, x, topY + 2, w, flatH - 2, 6);
  ctx.fill();
  ctx.fillStyle = '#F1F5F9';
  roundRectPath(ctx, x + 3, topY + 4, w - 6, flatH - 6, 4.5);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  roundRectPath(ctx, cx - (w - 16) * 0.5, topY + 6, w - 16, 9, 4);
  ctx.fill();

  const quiltTop = sleeping ? topY + 18 : topY + 20;
  ctx.fillStyle = isSingle
    ? (sleeping ? '#C2410C' : '#EA580C')
    : (sleeping ? '#0284C7' : '#2563EB');
  roundRectPath(ctx, x + 3, quiltTop, w - 6, botY - quiltTop + 3, 4.5);
  ctx.fill();
  ctx.fillStyle = isSingle
    ? (sleeping ? '#9A3412' : '#C2410C')
    : (sleeping ? '#0369A1' : '#1D4ED8');
  roundRectPath(ctx, x + 3, botY - 2, w - 6, 6, 3);
  ctx.fill();
  ctx.fillStyle = isSingle ? '#FED7AA' : '#7DD3FC';
  roundRectPath(ctx, x + 5, quiltTop + 1.5, w - 10, 4.5, 2);
  ctx.fill();

  if (!sleeping) {
    fillFittedText(ctx, isSingle ? '1次' : '∞', cx, quiltTop + 14, 28, isSingle ? 10.5 : 14, {
      weight: 900,
      color: isSingle ? '#FFF7ED' : '#FEF08A',
      strokeColor: isSingle ? '#7C2D12' : '#1E3A8A',
      strokeWidth: 2.6,
    });
    if (!isSingle) {
      const pulse = 0.55 + Math.sin(t * 6) * 0.30;
      ctx.strokeStyle = `rgba(250, 204, 21, ${pulse})`;
      ctx.lineWidth = 2.2;
      roundRectPath(ctx, x - 3, topY - 12, w + 6, flatH + 22, 10);
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function createFeed(progress, bridge) {
  const audio = progress.audio || (progress.audio = createAudio('../../shared/sfx/', { feedSfx: [] }));
  const horrorAudio = ensureHorrorAudio(progress, audio);
  const assets = progress.assets || (progress.assets = createAssetBank('../../shared/assets/'));
  const juice = createJuice();

  const FEED_CRITICAL_SPRITES = [
    ['eggies', 'red_run1'],
    ['eggies', 'green_sleep'],
    ['hunters', 'clown'],
  ];
  assets.preload(FEED_CRITICAL_SPRITES);

  // Non-blocking container BGM playback after first paint so Feed PNGs win network priority
  setTimeout(() => { horrorAudio.ensureBgm(0.62); }, 260);

  let viewW = 390;
  let viewH = 844;
  let t = 0;
  let taps = 0;
  let entering = false;
  let ctaRect = { x: 65, y: 610, w: 260, h: 62 };
  let cachedLayout = null;
  let cachedLayoutKey = '';

  let sleepTimer = 0;
  let doorClosed = 1;
  let feedDoorHp = 64;
  let hunterPhase = 0;
  let hunterRetreatTimer = 0;
  let scratchShake = 0;
  let clawEchoTimer = -1;

  function getLayout(w, h) {
    const safe = bridge.getSafeRect();
    const key = `${Math.round(w)}|${Math.round(h)}|${Math.round(safe.top)}|${Math.round(safe.bottom)}`;
    if (cachedLayout && cachedLayoutKey === key) return cachedLayout;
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
    cachedLayoutKey = key;
    cachedLayout = { safe, cx, titleY, badgeY, stageTop, stageBot };
    return cachedLayout;
  }

  return {
    playable() { return assets.allLoaded(FEED_CRITICAL_SPRITES); },
    layout(w, h) {
      viewW = w;
      viewH = h;
      cachedLayoutKey = '';
      getLayout(w, h);
    },
    update(dt) {
      t += dt;
      doorClosed = 1; // Auto-locked upon entering 101室!
      if (sleepTimer > 0) {
        sleepTimer = Math.max(0, sleepTimer - dt);
        feedDoorHp = Math.min(100, feedDoorHp + 28 * dt);
      } else {
        feedDoorHp = Math.max(58, feedDoorHp - 6 * dt);
      }
      if (clawEchoTimer > 0) {
        clawEchoTimer -= dt;
        if (clawEchoTimer <= 0) {
          clawEchoTimer = -1;
          horrorAudio.playSfx('claw', 0.84, 1.0);
        }
      }
      if (hunterRetreatTimer > 0) {
        hunterRetreatTimer = Math.max(0, hunterRetreatTimer - dt);
      } else {
        hunterPhase += dt * 1.15;
      }
      if (scratchShake > 0) scratchShake = Math.max(0, scratchShake - dt * 3.2);
      juice.update(dt);
    },
    pointer(type, pt) {
      if (type !== 'pointerdown') return;
      audio.unlock();
      horrorAudio.preloadFeed();
      horrorAudio.ensureBgm(0.68);
      const m = getLayout(viewW, viewH);

      if (hitRect(pt, ctaRect)) {
        if (entering) return;
        entering = true;
        try { if (typeof dy !== 'undefined' && typeof dy.vibrateShort === 'function') dy.vibrateShort({}); } catch (_) {}
        horrorAudio.playSfx('lock', 0.78, 1.06);
        bridge.enterDetail();
        setTimeout(() => { entering = false; }, 600);
        return;
      }

      taps++;
      progress.feedTaps = taps;
      sleepTimer = 2.7;
      hunterRetreatTimer = 2.3;
      scratchShake = 1.0;
      clawEchoTimer = 0.24;
      try { if (typeof dy !== 'undefined' && typeof dy.vibrateShort === 'function') dy.vibrateShort({}); } catch (_) {}
      horrorAudio.playSfx('lock', 0.90, 1.0);
      horrorAudio.playSfx('heart', 0.76, 1.04);
      const stageCy = (m.stageTop + m.stageBot) * 0.5;
      juice.punch(6.5, 0, -1, 0.015);
      juice.ring(m.cx - 56, stageCy + 36, 66, '#38BDF8');
      juice.burst(m.cx - 56, stageCy + 36, 12, ['#38BDF8', '#34D399', '#FDE047', '#FFFFFF'], 185, 5);
      juice.floatText(m.cx, stageCy - 10, '🛡️ 上床修门回血免伤！猛鬼砸门无效离开', '#BAE6FD', 15.0);
    },
    draw(ctx, w, h) {
      viewW = w;
      viewH = h;
      const m = getLayout(w, h);
      // Cold-moonlight slate dormitory night backdrop (readable & atmospheric, NOT pitch-black!)
      drawCachedBg(ctx, w, h, '#101829', '#162238', '#0E1525');

      const flicker = (Math.sin(t * 17) > 0.93 || Math.sin(t * 7.3) < -0.95) ? 0.55 : 1.0;
      const isSleeping = sleepTimer > 0.05;

      ctx.save();
      // Subtle cold-moonlight architectural grid in outer backdrop
      const bgTile = 36;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.07)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let gx = 0; gx < w; gx += bgTile) {
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
      }
      for (let gy = 0; gy < h; gy += bgTile) {
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
      }
      ctx.stroke();

      // Atmospheric crimson horror pulse along screen edge when ghost stalks
      const dreadPulse = isSleeping ? 0.06 : (0.16 + Math.abs(Math.sin(t * 3.6)) * 0.13);
      ctx.strokeStyle = `rgba(220, 38, 38, ${dreadPulse.toFixed(3)})`;
      ctx.lineWidth = 18;
      ctx.strokeRect(0, 0, w, h);

      juice.applyShake(ctx, w, h);

      // Authentic *猛鬼宿舍* Thin-Wall Square Dormitory Diorama (`stSize × stSize`)
      const stageSymW = bridge.getSymSafeWidth((m.stageTop + m.stageBot) * 0.5, 14);
      const availH = Math.max(224, m.stageBot - m.stageTop);
      const stSize = Math.min(312, Math.max(236, Math.min(stageSymW - 6, availH)));
      const stL = Math.round(m.cx - stSize * 0.5);
      const stT = Math.round(m.stageTop + (availH - stSize) * 0.5);
      const stR = stL + stSize;
      const stB = stT + stSize;

      // 1. Cold-Moonlit Dormitory Corridor Checkerboard Tile Floor + Diagonal Moonlight Shafts
      const cStep = Math.round(stSize / 6);
      for (let r = 0; r < 6; r++) {
        for (let c = 0; c < 6; c++) {
          const tx = stL + c * cStep;
          const ty = stT + r * cStep;
          const tw = c === 5 ? stR - tx : cStep;
          const th = r === 5 ? stB - ty : cStep;
          ctx.fillStyle = (r + c) % 2 === 0 ? '#24354F' : '#1E2D44';
          ctx.fillRect(tx, ty, tw, th);
          ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
          ctx.lineWidth = 1;
          ctx.strokeRect(tx, ty, tw, th);
        }
      }
      // Diagonal pale moonlight window shafts across the right corridor
      ctx.fillStyle = 'rgba(186, 230, 253, 0.11)';
      ctx.beginPath();
      ctx.moveTo(stR - 46, stT + 44);
      ctx.lineTo(stR - 8, stT + 44);
      ctx.lineTo(stR - 58, stT + 148);
      ctx.lineTo(stR - 98, stT + 148);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(stR - 36, stT + 158);
      ctx.lineTo(stR - 6, stT + 158);
      ctx.lineTo(stR - 52, stB - 14);
      ctx.lineTo(stR - 86, stB - 14);
      ctx.closePath();
      ctx.fill();

      const roomW = Math.round(stSize * 0.44);
      const roomH = Math.round(stSize * 0.43);

      // 2. Top-Left Single-Use Bed Room (`202室 · 一次性床`, orange 1次 cot — ZERO non-bed props!)
      ctx.fillStyle = '#4B3626';
      ctx.fillRect(stL + 4, stT + 4, roomW - 4, roomH - 4);
      ctx.strokeStyle = 'rgba(36, 20, 10, 0.42)';
      for (let py = stT + 18; py < stT + roomH; py += 14) {
        ctx.beginPath();
        ctx.moveTo(stL + 5, py);
        ctx.lineTo(stL + roomW - 2, py);
        ctx.stroke();
      }
      drawDormBed(ctx, stL + roomW * 0.50, stT + roomH * 0.62, 38, 48, false, t, true);
      fillFittedText(ctx, '🛏️ 202室·一次性床', stL + roomW * 0.5, stT + 17, roomW - 12, 11, {
        weight: 900,
        color: '#FDBA74',
        strokeColor: '#431407',
        strokeWidth: 3,
      });

      // 3. Bottom-Left WARM Honey-Oak Safe Bed Room (`101室 · 反复安全床`)
      const rBotY = stB - roomH;
      ctx.fillStyle = isSleeping ? '#4A3526' : '#573E2B';
      ctx.fillRect(stL + 4, rBotY, roomW - 4, roomH - 4);
      ctx.strokeStyle = 'rgba(42, 24, 12, 0.44)';
      for (let py = rBotY + 14; py < stB - 4; py += 14) {
        ctx.beginPath();
        ctx.moveTo(stL + 5, py);
        ctx.lineTo(stL + roomW - 2, py);
        ctx.stroke();
      }
      ctx.fillStyle = isSleeping ? 'rgba(251, 191, 36, 0.16)' : 'rgba(251, 191, 36, 0.24)';
      ctx.beginPath();
      ctx.arc(stL + roomW * 0.48, rBotY + roomH * 0.58, roomW * 0.48, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(245, 158, 11, 0.26)';
      roundRectPath(ctx, stL + roomW * 0.52, rBotY + 46, 38, 52, 6);
      ctx.fill();
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.34)';
      ctx.lineWidth = 1.1;
      ctx.stroke();
      drawDormDeskMini(ctx, stL + 12, stB - 28);

      fillFittedText(
        ctx,
        isSleeping ? '🛡️ 101室·回血免伤' : '🛏️ 101室·反复安全床',
        stL + roomW * 0.5,
        rBotY + 16,
        roomW - 10,
        11.0,
        {
          weight: 900,
          color: isSleeping ? '#7DD3FC' : '#FEF08A',
          strokeColor: '#2A180C',
          strokeWidth: 3,
        },
      );

      // 4. Top-Right Glowing Emergency EXIT Gate
      const exitX = stL + roomW + 14;
      const exitW = stR - exitX - 10;
      ctx.fillStyle = 'rgba(16, 185, 129, 0.24)';
      roundRectPath(ctx, exitX, stT + 10, exitW, 30, 8);
      ctx.fill();
      ctx.strokeStyle = `rgba(52, 211, 153, ${0.65 + 0.30 * flicker})`;
      ctx.lineWidth = 2.2;
      ctx.stroke();
      fillFittedText(ctx, '🚪 EXIT 逃生出口', exitX + exitW * 0.5, stT + 25, exitW - 10, 11.4, {
        weight: 900,
        color: '#A7F3D0',
        strokeColor: '#064E3B',
        strokeWidth: 3,
      });

      const bafX1 = stL + roomW + 34;
      const bafX2 = stR - 4;
      const bafY = stT + Math.round(stSize * 0.36);

      // 5. 30° Oblique 2.5D Extruded Brick Partition Walls (Back-to-Front Painter's Order!)
      drawThinBrickWall(ctx, stL, stT, stR, stT);
      drawThinBrickWall(ctx, stL, stT, stL, stB);
      drawThinBrickWall(ctx, stR, stT, stR, stB);

      drawThinBrickWall(ctx, stL + roomW, stT, stL + roomW, stT + roomH);
      drawThinBrickWall(ctx, stL, stT + roomH, stL + roomW * 0.52, stT + roomH);
      drawThinBrickWall(ctx, bafX1, bafY, bafX2, bafY);

      const doorX = stL + roomW;
      const doorY = rBotY + Math.round(roomH * 0.28);
      const doorH = 42;
      drawThinBrickWall(ctx, stL, rBotY, doorX, rBotY);
      drawThinBrickWall(ctx, doorX, rBotY, doorX, doorY);

      // Auto-Locked Iron Door with Live HP Bar!
      ctx.fillStyle = '#334155';
      ctx.fillRect(doorX - 3, doorY, 6, doorH);
      const curH = doorH * doorClosed;
      ctx.fillStyle = isSleeping ? '#0369A1' : '#334155';
      ctx.fillRect(doorX - 4, doorY - FEED_WALL_H + 2, 8, curH + FEED_WALL_H - 2);
      ctx.fillStyle = isSleeping ? '#38BDF8' : '#64748B';
      roundRectPath(ctx, doorX - 3.2, doorY - FEED_WALL_H + 1, 6.4, curH + 2, 2.2);
      ctx.fill();
      ctx.strokeStyle = isSleeping ? '#BAE6FD' : '#CBD5E1';
      ctx.lineWidth = 1.3;
      ctx.stroke();

      // Door HP Mini Bar right beside the auto-locked door
      const hpFrac = Math.max(0, Math.min(1, feedDoorHp / 100));
      const hbW = 42;
      const hbX = doorX - hbW * 0.5 + 18;
      const hbY = doorY - FEED_WALL_H - 9;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
      roundRectPath(ctx, hbX - 1.5, hbY - 1.5, hbW + 3, 9, 3.5);
      ctx.fill();
      ctx.fillStyle = isSleeping ? '#34D399' : (hpFrac > 0.55 ? '#22C55E' : '#F59E0B');
      roundRectPath(ctx, hbX, hbY, Math.max(4, hbW * hpFrac), 6, 2.5);
      ctx.fill();
      fillFittedText(ctx, isSleeping ? `🛡️+${Math.ceil(feedDoorHp)}` : `🔒门血${Math.ceil(feedDoorHp)}`, hbX + hbW * 0.5, hbY - 7, 58, 9.2, {
        weight: 900,
        color: isSleeping ? '#BAE6FD' : '#FEF08A',
        strokeColor: '#0F172A',
        strokeWidth: 2.6,
      });

      drawThinBrickWall(ctx, doorX, doorY + doorH, doorX, stB);

      // Bed & Eggy Protagonist inside 101室 (curled squarely ON the bed when sleeping!)
      const bedCx = stL + roomW * 0.40;
      const bedCy = rBotY + roomH * 0.56;
      drawDormBed(ctx, bedCx, bedCy, 42, 54, isSleeping, t, false);

      if (isSleeping) {
        const breath = Math.sin(t * 3.6);
        ctx.fillStyle = 'rgba(56, 189, 248, 0.24)';
        ctx.beginPath();
        ctx.ellipse(bedCx, bedCy - 2, 20, 12, 0, 0, Math.PI * 2);
        ctx.fill();
        drawSprite(ctx, assets.getEggy('green', 'sleep'), bedCx, bedCy - 3, 42, 42, {
          anchorY: 0.54,
          scaleX: 1 + breath * 0.035,
          scaleY: 1 - breath * 0.04,
        });
        const zOff = (t * 20) % 16;
        fillFittedText(ctx, 'Zzz...', bedCx + 18, bedCy - 26 - zOff * 0.35, 52, 12.5, {
          weight: 900,
          color: '#BAE6FD',
          strokeColor: '#0F172A',
          strokeWidth: 3,
        });
      } else {
        const eggyX = stL + roomW * 0.75;
        const eggyY = bedCy + 6 + Math.sin(t * 7) * 2.0;
        ctx.fillStyle = 'rgba(253, 224, 71, 0.24)';
        ctx.beginPath();
        ctx.ellipse(eggyX, eggyY + 10, 18, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        drawSprite(ctx, assets.getEggy('red', 'run1'), eggyX, eggyY + 8, 34, 34, { anchorY: 0.78, shadow: true });
      }

      // Foreground South Perimeter 3D Brick Wall
      drawThinBrickWall(ctx, stL, stB, stR, stB);

      // Stalking Fierce Ghost + Metallic Door-Claw Welding Sparks when scratching locked door!
      const patrolSin = Math.sin(hunterPhase);
      let hx = doorX + 42 + (patrolSin + 1) * 0.5 * Math.max(24, stR - doorX - 78);
      let hy = hunterRetreatTimer > 0
        ? bafY + 30 - (2.3 - hunterRetreatTimer) * 9
        : (doorY + 18 + Math.cos(hunterPhase * 0.85) * 24);
      if (scratchShake > 0.25 && isSleeping) {
        hx = doorX + 26 + Math.sin(t * 46) * 3.2;
        hy = doorY + 21;
        ctx.save();
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 2.0;
        for (let s = 0; s < 5; s++) {
          const sa = -1.1 + s * 0.52 + Math.sin(t * 40 + s) * 0.2;
          ctx.beginPath();
          ctx.moveTo(doorX + 3, doorY + 21);
          ctx.lineTo(doorX + 3 + Math.cos(sa) * 14, doorY + 21 + Math.sin(sa) * 14);
          ctx.stroke();
        }
        ctx.restore();
      }

      if (hunterRetreatTimer <= 0) {
        ctx.fillStyle = 'rgba(239, 68, 68, 0.20)';
        ctx.beginPath();
        ctx.moveTo(hx, hy);
        ctx.lineTo(doorX + 3, doorY - 8);
        ctx.lineTo(doorX + 3, doorY + doorH + 10);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(248, 113, 113, 0.42)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(220, 38, 38, 0.24)';
      ctx.beginPath();
      ctx.arc(hx, hy + 2, 24, 0, Math.PI * 2);
      ctx.fill();
      drawSprite(ctx, assets.getHunter('clown'), hx, hy, 54, 54, {
        flipX: false,
        rot: Math.sin(t * 6) * 0.06,
      });
      ctx.fillStyle = '#FF2E4D';
      ctx.beginPath();
      ctx.arc(hx - 6, hy - 8, 2.2, 0, Math.PI * 2);
      ctx.arc(hx - 1, hy - 8, 2.2, 0, Math.PI * 2);
      ctx.fill();

      drawBadge(
        ctx,
        hx,
        hy - 38,
        hunterRetreatTimer > 0 ? '…砸门无效 · 离开' : '💥 发现关门 · 试砸!',
        {
          bg: hunterRetreatTimer > 0 ? 'rgba(15, 23, 42, 0.94)' : 'rgba(127, 29, 29, 0.95)',
          color: hunterRetreatTimer > 0 ? '#94A3B8' : '#FECACA',
          border: hunterRetreatTimer > 0 ? '#475569' : '#EF4444',
          fontSize: 10.5,
          padX: 7,
          h: 20,
          maxWidth: 118,
        },
      );

      if (!isSleeping) {
        drawFeedFingerCue(ctx, bedCx + 6, bedCy - 12, t, '点一下上床修门防砸');
      }

      // Title & Horror Status Badge
      const symW = bridge.getSymSafeWidth(m.titleY, 16);
      fillFittedText(ctx, '蛋仔猛鬼宿舍：装睡逃出生天', m.cx, m.titleY, symW, 23, {
        weight: 900,
        color: '#F8FAFC',
        strokeColor: '#090D16',
        strokeWidth: 6.5,
        minSize: 16.5,
      });

      const statusText = isSleeping
        ? `🛡️ 上床修门免伤 ×${taps} · 趁猛鬼离开冲向出口！`
        : '🔒 进房自动锁门 · 一次床/反复床上床回血防砸！';
      drawBadge(ctx, m.cx, m.badgeY, statusText, {
        bg: isSleeping ? 'rgba(15, 23, 42, 0.94)' : 'rgba(88, 16, 24, 0.92)',
        color: isSleeping ? '#7DD3FC' : '#FECACA',
        border: isSleeping ? '#38BDF8' : '#EF4444',
        fontSize: 12.4,
        padX: 12,
        h: 30,
        maxWidth: bridge.getSymSafeWidth(m.badgeY, 14),
      });

      const pulse = 1 + Math.sin(t * 5.2) * 0.025;
      ctx.save();
      ctx.translate(m.cx, ctaRect.y + ctaRect.h * 0.5);
      ctx.scale(pulse, pulse);
      ctx.translate(-m.cx, -(ctaRect.y + ctaRect.h * 0.5));
      drawPillButton(ctx, ctaRect, '潜入猛鬼宿舍逃生', {
        icon: '🌙',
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
    cancel() {
      horrorAudio.stopBgm();
    },
  };
}
