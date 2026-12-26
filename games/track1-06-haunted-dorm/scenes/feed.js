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

const FEED_WALL_H = 18;

function drawThinBrickWall(ctx, x1, y1, x2, y2, thick = 8.5) {
  const horiz = Math.abs(y2 - y1) < 1;
  const half = thick * 0.5;
  ctx.save();
  if (horiz) {
    const lx = Math.min(x1, x2) - half;
    const w = Math.abs(x2 - x1) + thick;
    const baseY = y1;
    const roofY = baseY - FEED_WALL_H;
    // South floor AO drop shadow
    ctx.fillStyle = 'rgba(6, 10, 22, 0.44)';
    ctx.fillRect(lx + 1, baseY, w, 6.5);
    // 18px Tall Front-Facing Vertical Brick Facade!
    ctx.fillStyle = '#334563';
    ctx.fillRect(lx, roofY + half, w, FEED_WALL_H);
    ctx.fillStyle = '#24324A';
    ctx.fillRect(lx, baseY - 4.5, w, 4.5);
    // Staggered brick mortar lines
    ctx.fillStyle = '#1D293E';
    ctx.fillRect(lx, roofY + half + 6, w, 1.1);
    ctx.fillRect(lx, roofY + half + 12, w, 1.1);
    for (let bx = lx + 12; bx < lx + w - 5; bx += 15) {
      ctx.fillRect(bx, roofY + half, 1.1, 6);
      ctx.fillRect(bx + 7, roofY + half + 6, 1.1, 6);
    }
    // Moonlit stone cornice cap on roof
    ctx.fillStyle = '#7E95B8';
    roundRectPath(ctx, lx, roofY - half, w, thick, 2.0);
    ctx.fill();
    ctx.fillStyle = '#AFC3E0';
    ctx.fillRect(lx + 1.5, roofY - half + 1, Math.max(2, w - 3), 1.8);
  } else {
    const yTop = Math.min(y1, y2);
    const yBot = Math.max(y1, y2);
    const spanY = Math.max(4, yBot - yTop);
    const lx = x1 - half;
    // Floor cast shadow on East side
    ctx.fillStyle = 'rgba(6, 10, 22, 0.34)';
    ctx.fillRect(lx + thick, yTop - 2, 5.5, spanY + 4);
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
    ctx.fillRect(lx + 1.2, yTop - FEED_WALL_H - half + 1.5, 1.8, Math.max(2, spanY + thick - 3));
  }
  ctx.restore();
}

function drawClawMarks(ctx, cx, cy, rot = -0.35) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, 0.80);
  ctx.rotate(rot);
  ctx.strokeStyle = 'rgba(239, 68, 68, 0.56)';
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

function drawDormBed(ctx, cx, cy, w, h, sleeping, t) {
  const flatH = Math.round(h * 0.74);
  const x = cx - w * 0.5;
  const topY = cy - flatH * 0.5 - 4;
  const botY = topY + flatH;
  ctx.save();
  ctx.fillStyle = 'rgba(8, 12, 22, 0.44)';
  roundRectPath(ctx, x + 2, topY + 10, w, flatH + 6, 7);
  ctx.fill();

  // Tall 3D Wooden Headboard
  ctx.fillStyle = '#5C2D0C';
  roundRectPath(ctx, x - 1, topY - 10, w + 2, 16, 5);
  ctx.fill();
  ctx.fillStyle = '#92400E';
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
  ctx.fillStyle = sleeping ? '#0284C7' : '#2563EB';
  roundRectPath(ctx, x + 3, quiltTop, w - 6, botY - quiltTop + 3, 4.5);
  ctx.fill();
  ctx.fillStyle = sleeping ? '#0369A1' : '#1D4ED8';
  roundRectPath(ctx, x + 3, botY - 2, w - 6, 6, 3);
  ctx.fill();
  ctx.fillStyle = '#7DD3FC';
  roundRectPath(ctx, x + 5, quiltTop + 1.5, w - 10, 4.5, 2);
  ctx.fill();

  if (!sleeping) {
    const pulse = 0.55 + Math.sin(t * 6) * 0.30;
    ctx.strokeStyle = `rgba(250, 204, 21, ${pulse})`;
    ctx.lineWidth = 2.2;
    roundRectPath(ctx, x - 3, topY - 12, w + 6, flatH + 22, 10);
    ctx.stroke();
  }
  ctx.restore();
}

export function createFeed(progress, bridge) {
  const audio = progress.audio || (progress.audio = createAudio('../../shared/sfx/'));
  const horrorAudio = ensureHorrorAudio(progress, audio);
  const assets = progress.assets || (progress.assets = createAssetBank('../../shared/assets/'));
  const juice = createJuice();

  assets.preload([
    ['eggies', 'yellow_walk'],
    ['eggies', 'red_run1'],
    ['eggies', 'green_sleep'],
    ['hunters', 'clown'],
    ['hunters', 'catgirl'],
    ['props', 'prop_fish'],
  ]);

  // Attempt non-blocking container BGM playback when Feed becomes visible
  horrorAudio.ensureBgm(0.62);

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
  let clawEchoTimer = -1;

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
      juice.burst(m.cx - 56, stageCy + 36, 12, ['#38BDF8', '#FDE047', '#FFFFFF'], 185, 5);
      juice.floatText(m.cx, stageCy - 10, '🔒 铁门落锁装睡！猛鬼挠门后转身离开', '#FEF08A', 15.5);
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

      // 2. Top-Left Cold Empty Haunted Room (`202室 · 无床物产房`) — eerie cold teal-slate + prop fish!
      ctx.fillStyle = '#1B3140';
      ctx.fillRect(stL + 4, stT + 4, roomW - 4, roomH - 4);
      ctx.strokeStyle = 'rgba(12, 22, 34, 0.48)';
      for (let py = stT + 18; py < stT + roomH; py += 14) {
        ctx.beginPath();
        ctx.moveTo(stL + 5, py);
        ctx.lineTo(stL + roomW - 2, py);
        ctx.stroke();
      }
      drawClawMarks(ctx, stL + roomW * 0.48, stT + roomH * 0.48, -0.3);
      // Glowing Salted Fish prop + hazard ring inside 202
      const fishY = stT + roomH * 0.66 + Math.sin(t * 5) * 2.5;
      ctx.fillStyle = 'rgba(56, 189, 248, 0.24)';
      ctx.beginPath();
      ctx.arc(stL + roomW * 0.52, fishY, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(248, 113, 113, 0.55)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 3]);
      ctx.stroke();
      ctx.setLineDash([]);
      drawSprite(ctx, assets.getProp('prop_fish'), stL + roomW * 0.52, fishY, 28, 28);
      fillFittedText(ctx, '202室·无床捡道具', stL + roomW * 0.5, stT + 17, roomW - 14, 11, {
        weight: 900,
        color: '#FCA5A5',
        strokeColor: '#0F172A',
        strokeWidth: 3,
      });

      // 3. Bottom-Left WARM Honey-Oak Safe Bed Room (`101室 · 有床安全房`) — Cinema Warm-vs-Cold Contrast!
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
      // Warm tungsten bedside study-lamp glow pool bathing the safe room!
      ctx.fillStyle = isSleeping ? 'rgba(251, 191, 36, 0.16)' : 'rgba(251, 191, 36, 0.24)';
      ctx.beginPath();
      ctx.arc(stL + roomW * 0.48, rBotY + roomH * 0.58, roomW * 0.48, 0, Math.PI * 2);
      ctx.fill();
      // Cozy amber-terracotta dorm rug + warm study desk
      ctx.fillStyle = 'rgba(245, 158, 11, 0.26)';
      roundRectPath(ctx, stL + roomW * 0.52, rBotY + 46, 38, 52, 6);
      ctx.fill();
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.34)';
      ctx.lineWidth = 1.1;
      ctx.stroke();
      drawDormDeskMini(ctx, stL + 12, stB - 28);

      fillFittedText(
        ctx,
        isSleeping ? '🔒 101室·铁门锁死' : '🛏️ 101室·暖灯安全床',
        stL + roomW * 0.5,
        rBotY + 16,
        roomW - 14,
        11.2,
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
      fillFittedText(ctx, '🚪 EXIT 逃生出口 ▲', exitX + exitW * 0.5, stT + 25, exitW - 10, 11.8, {
        weight: 900,
        color: '#A7F3D0',
        strokeColor: '#064E3B',
        strokeWidth: 3,
      });

      // Winding S-curve escape guide dots through the thin-wall corridor
      const bafX1 = stL + roomW + 34;
      const bafX2 = stR - 4;
      const bafY = stT + Math.round(stSize * 0.36);
      ctx.save();
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.45)';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(stL + roomW + 20, rBotY + roomH * 0.46);
      ctx.lineTo(stR - 26, rBotY + roomH * 0.46);
      ctx.lineTo(stR - 26, bafY + 22);
      ctx.lineTo(stL + roomW + 18, bafY + 22);
      ctx.lineTo(stL + roomW + 18, stT + 44);
      ctx.lineTo(exitX + exitW * 0.5, stT + 44);
      ctx.stroke();
      ctx.restore();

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

      ctx.fillStyle = '#334155';
      ctx.fillRect(doorX - 3, doorY, 6, doorH);
      if (doorClosed <= 0.08) {
        ctx.fillStyle = '#475569';
        ctx.beginPath();
        ctx.moveTo(doorX - 1, doorY + 2);
        ctx.lineTo(doorX - 20, doorY + 12);
        ctx.lineTo(doorX - 20, doorY + 12 - FEED_WALL_H + 3);
        ctx.lineTo(doorX - 1, doorY + 2 - FEED_WALL_H + 3);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      } else {
        const curH = doorH * doorClosed;
        ctx.fillStyle = '#0369A1';
        ctx.fillRect(doorX - 4.5, doorY - FEED_WALL_H + 2, 9, curH + FEED_WALL_H - 2);
        ctx.fillStyle = '#38BDF8';
        roundRectPath(ctx, doorX - 3.8, doorY - FEED_WALL_H + 1, 7.6, curH + 2, 2.5);
        ctx.fill();
        ctx.strokeStyle = '#BAE6FD';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
      drawThinBrickWall(ctx, doorX, doorY + doorH, doorX, stB);
      drawClawMarks(ctx, doorX + 16, doorY + 21, -0.25);

      // Bed & Upright Eggy Protagonist inside 101室
      const bedCx = stL + roomW * 0.40;
      const bedCy = rBotY + roomH * 0.56;
      drawDormBed(ctx, bedCx, bedCy, 46, 60, isSleeping, t);

      const eggyX = isSleeping ? bedCx : stL + roomW * 0.74;
      const eggyY = isSleeping ? bedCy - 4 : bedCy + 6 + Math.sin(t * 7) * 2.2;
      ctx.fillStyle = isSleeping ? 'rgba(56, 189, 248, 0.22)' : 'rgba(253, 224, 71, 0.24)';
      ctx.beginPath();
      ctx.ellipse(eggyX, eggyY + 12, 24, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      const eggyImg = isSleeping ? assets.getEggy('green', 'sleep') : assets.getEggy('red', 'run1');
      drawSprite(ctx, eggyImg, eggyX, eggyY + 10, 44, 44, { anchorY: 0.78, shadow: true });

      if (isSleeping) {
        const zOff = (t * 20) % 16;
        fillFittedText(ctx, 'Zzz...', bedCx + 20, bedCy - 26 - zOff * 0.35, 56, 13, {
          weight: 900,
          color: '#BAE6FD',
          strokeColor: '#0F172A',
          strokeWidth: 3,
        });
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
        // Welding sparks flying off the locked iron door!
        ctx.save();
        ctx.strokeStyle = '#FDE047';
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
        ctx.fillStyle = 'rgba(239, 68, 68, 0.22)';
        ctx.beginPath();
        ctx.moveTo(hx, hy);
        ctx.lineTo(doorX + 3, doorY - 8);
        ctx.lineTo(doorX + 3, doorY + doorH + 10);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(220, 38, 38, 0.26)';
      ctx.beginPath();
      ctx.arc(hx, hy + 2, 30, 0, Math.PI * 2);
      ctx.fill();
      drawSprite(ctx, assets.getHunter('clown'), hx, hy, 64, 64, {
        flipX: true,
        rot: Math.sin(t * 6) * 0.06,
      });
      ctx.fillStyle = '#FF2E4D';
      ctx.beginPath();
      ctx.arc(hx - 7, hy - 10, 2.5, 0, Math.PI * 2);
      ctx.arc(hx - 1, hy - 10, 2.5, 0, Math.PI * 2);
      ctx.fill();

      drawBadge(
        ctx,
        hx,
        hy - 38,
        hunterRetreatTimer > 0 ? '…锁门在睡 · 离开' : '👁️ 猛鬼查房?!',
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
        drawFeedFingerCue(ctx, bedCx + 6, bedCy - 12, t, '点一下锁门装睡');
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
        ? `🔒 锁门装睡骗退猛鬼 ×${taps} · 趁它走远快闯向出口！`
        : '🌙 阴森宿舍迷宫！有床快锁门装睡 · 看你几秒逃出出口';
      drawBadge(ctx, m.cx, m.badgeY, statusText, {
        bg: isSleeping ? 'rgba(15, 23, 42, 0.94)' : 'rgba(88, 16, 24, 0.92)',
        color: isSleeping ? '#7DD3FC' : '#FECACA',
        border: isSleeping ? '#38BDF8' : '#EF4444',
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
