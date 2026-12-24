import { createAudio } from '../../../shared/audio.js';
import { createAssetBank } from '../../../shared/assets.js';
import {
  roundRectPath,
  hitRect,
  drawSprite,
  drawPillButton,
  drawFeedFingerCue,
  drawFeedTrialBar,
  drawBadge,
  createJuice,
} from '../../../shared/canvas-ui.js';
import {
  ELEGANCE_BEAT_SEC,
  ELEGANCE_PHASE_T0,
} from '../beatmap.js';

const LANE_COUNT = 4;
const Z_FAR = 2.55;
const Z_NEAR = 1.0;

// Calm 4-beat《节奏大师》demo loop on Feed (1 note per beat, zero visual clutter!)
const DEMO_NOTES = [
  { beat: 0.0, lane: 1, type: 'tap' },
  { beat: 1.0, lane: 2, type: 'tap' },
  { beat: 2.0, lane: 0, type: 'tap' },
  { beat: 3.0, lane: 3, type: 'gold' },
];

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function fillWithGradient(ctx, grad) {
  ctx.fillStyle = '#000000';
  ctx.fillStyle = grad;
  ctx.fill();
}

export function createFeed(progress, bridge) {
  const audio = progress.audio || (progress.audio = createAudio());
  const assets = progress._assets || (progress._assets = createAssetBank());
  assets.getEggy('yellow');
  assets.getHunter('clown');
  const juice = createJuice();

  // Warm custom percussion MP3s for crisp instant Feed tap response
  let snapEl = null;
  let flourishEl = null;
  if (typeof Audio !== 'undefined') {
    try {
      snapEl = new Audio('./assets/tap_snap.mp3');
      flourishEl = new Audio('./assets/tap_flourish.mp3');
    } catch (_) {}
  }

  let viewW = 390;
  let viewH = 761;
  let t = 0;
  let taps = 0;
  let entering = false;

  const laneFlash = [0, 0, 0, 0];
  const laneKeyPress = [0, 0, 0, 0];
  let judgePop = { text: '', timer: 0, pop: 0 };
  let dancerBounce = 0;
  let heroSpin = 0;

  let ctaRect = { x: 75, y: 585, w: 240, h: 58 };

  function getFeedMetrics() {
    const safe = bridge.getSafeRect();
    const cx = viewW * 0.5;
    const ctaH = 58;
    const ctaY = Math.round(Math.min(safe.bottom - ctaH - 8, viewH * 0.765));
    const symW = bridge.getSymSafeWidth(ctaY + ctaH * 0.5, 18);
    const bw = Math.min(264, Math.max(180, symW - 10));
    ctaRect = { x: Math.round(cx - bw * 0.5), y: ctaY, w: bw, h: ctaH };

    const trialBarY = ctaRect.y - 22;
    const titleY = safe.top + 28;
    const subY = safe.top + 66;

    // Symmetrical safe width for the 4K perspective highway (cleanly avoids right-side Douyin avatar/hearts!)
    const midRunwayY = (subY + 110 + trialBarY - 26) * 0.5;
    const runwaySafeW = bridge.getSymSafeWidth(midRunwayY, 16);

    const vanishY = Math.round(subY + clamp((trialBarY - subY) * 0.30, 96, 134));
    const keyPadH = 38;
    const judgeY = Math.round(trialBarY - 22 - keyPadH);
    const botHalfW = clamp(runwaySafeW * 0.47, 108, 156);
    const topHalfW = botHalfW * (Z_NEAR / Z_FAR);

    return {
      safe,
      cx,
      titleY,
      subY,
      vanishY,
      judgeY,
      keyPadH,
      topHalfW,
      botHalfW,
      runwayH: Math.max(130, judgeY - vanishY),
      trialBarY,
    };
  }

  function projectNorm(norm, m) {
    const cNorm = clamp(norm, 0, 1.12);
    const z = Math.max(0.75, Z_FAR + (Z_NEAR - Z_FAR) * cNorm);
    const p = ((1 / z) - (1 / Z_FAR)) / ((1 / Z_NEAR) - (1 / Z_FAR));
    const y = m.vanishY + m.runwayH * p;
    const halfW = m.topHalfW + (m.botHalfW - m.topHalfW) * p;
    return { p, y, halfW, scale: halfW / m.botHalfW };
  }

  function laneEdgesAt(lane, proj, m) {
    const left = m.cx - proj.halfW;
    const lw = (proj.halfW * 2) / LANE_COUNT;
    const x0 = left + lane * lw;
    return { x0, x1: x0 + lw, cx: x0 + lw * 0.5, w: lw };
  }

  function playFeedHitSfx(isGold) {
    if (audio.muted) return;
    const el = isGold ? flourishEl : snapEl;
    if (el) {
      try {
        el.pause();
        el.currentTime = 0;
        el.volume = 0.55;
        const p = el.play();
        if (p && typeof p.catch === 'function') p.catch(() => {});
        return;
      } catch (_) {}
    }
    audio.play(isGold ? 'combo' : 'pop', 0.65);
  }

  function layout(w, h) {
    viewW = w;
    viewH = h;
    getFeedMetrics();
  }

  function update(dt) {
    t += dt;
    juice.update(dt);
    dancerBounce = Math.max(0, dancerBounce - dt * 3.4);
    heroSpin = Math.max(0, heroSpin - dt * 2.2);
    if (judgePop.timer > 0) {
      judgePop.timer = Math.max(0, judgePop.timer - dt);
      judgePop.pop = Math.max(0, judgePop.pop - dt * 5.0);
    }
    for (let k = 0; k < LANE_COUNT; k++) {
      laneFlash[k] = Math.max(0, laneFlash[k] - dt * 3.8);
      laneKeyPress[k] = Math.max(0, laneKeyPress[k] - dt * 5.5);
    }
  }

  function pointer(type, pt) {
    if (type !== 'pointerdown') return;
    audio.unlock();
    const m = getFeedMetrics();

    if (hitRect(pt, ctaRect)) {
      if (entering) return;
      entering = true;
      audio.play('win', 0.68);
      bridge.enterDetail();
      setTimeout(() => { entering = false; }, 600);
      return;
    }

    // Single-tap Feed trial: hit whichever lane is currently nearest the judgment bar (or tapped lane)!
    const loopBeat = ((t - ELEGANCE_PHASE_T0) / ELEGANCE_BEAT_SEC) % 4;
    const activeNote = DEMO_NOTES[Math.round(loopBeat) % DEMO_NOTES.length];
    const rel = (pt.x - (m.cx - m.botHalfW)) / Math.max(1, m.botHalfW * 2);
    const tappedLane = (pt.y >= m.vanishY && rel >= -0.05 && rel <= 1.05)
      ? clamp(Math.floor(rel * LANE_COUNT), 0, LANE_COUNT - 1)
      : activeNote.lane;

    taps++;
    progress.feedTaps = taps;
    laneFlash[tappedLane] = 1.0;
    laneKeyPress[tappedLane] = 1.0;
    dancerBounce = 1.0;
    if (taps >= 3 || tappedLane === 3) heroSpin = 1.0;

    playFeedHitSfx(taps % 3 === 0);
    judgePop = { text: 'PERFECT', timer: 0.85, pop: 1.0 };

    const projJ = projectNorm(1.0, m);
    const edge = laneEdgesAt(tappedLane, projJ, m);
    juice.ring(edge.cx, m.judgeY, 48, taps % 3 === 0 ? '#FDE047' : '#00E5FF');
    juice.burst(edge.cx, m.judgeY, 12, ['#00E5FF', '#FDE047', '#FFFFFF']);
  }

  function drawNoteBrickFeed(ctx, lane, norm, isGold, m) {
    const pr = projectNorm(norm, m);
    const edge = laneEdgesAt(lane, pr, m);
    const bw = edge.w * 0.86;
    const bh = Math.max(8, 22 * pr.scale);
    const x = edge.cx - bw * 0.5;
    const y = pr.y - bh * 0.5;
    const rad = Math.max(3, 5.5 * pr.scale);

    ctx.save();
    ctx.fillStyle = isGold ? 'rgba(253, 224, 71, 0.36)' : 'rgba(0, 229, 255, 0.34)';
    roundRectPath(ctx, x - 2.5, y - 2.5, bw + 5, bh + 6, rad + 2);
    ctx.fill();

    ctx.fillStyle = isGold ? '#78350F' : '#075985';
    roundRectPath(ctx, x, y + Math.max(2, 4 * pr.scale), bw, bh, rad);
    ctx.fill();

    const g = ctx.createLinearGradient(0, y, 0, y + bh);
    if (isGold) {
      g.addColorStop(0, '#FEF9C3');
      g.addColorStop(0.5, '#FDE047');
      g.addColorStop(1, '#D97706');
    } else {
      g.addColorStop(0, '#A5F3FC');
      g.addColorStop(0.5, '#00E5FF');
      g.addColorStop(1, '#0284C7');
    }
    roundRectPath(ctx, x, y, bw, bh, rad);
    fillWithGradient(ctx, g);

    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = Math.max(1.2, 2 * pr.scale);
    ctx.stroke();

    const coreW = bw * 0.54;
    const coreH = Math.max(2.5, bh * 0.25);
    ctx.fillStyle = isGold ? '#78350F' : '#FFFFFF';
    roundRectPath(ctx, edge.cx - coreW * 0.5, pr.y - coreH * 0.5, coreW, coreH, coreH * 0.5);
    ctx.fill();
    ctx.restore();
  }

  function draw(ctx, w, h) {
    viewW = w;
    viewH = h;
    const m = getFeedMetrics();
    const beatFloat = (t - ELEGANCE_PHASE_T0) / ELEGANCE_BEAT_SEC;
    const beatPulse = Math.abs(Math.sin(beatFloat * Math.PI));

    // 1. Classic《节奏大师》Deep Cyber-Stage Sky
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#04091A');
    sky.addColorStop(0.45, '#0D1E45');
    sky.addColorStop(1, '#030714');
    ctx.fillStyle = '#04091A';
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // 2. Twin Spotlights & Dancing Clown + Gentleman Eggy at the Runway Horizon!
    const stageFloorY = m.vanishY - 2;
    const clownX = m.cx - Math.min(62, m.botHalfW * 0.44);
    const heroX = m.cx + Math.min(58, m.botHalfW * 0.42);

    const leftCone = ctx.createLinearGradient(clownX, m.subY + 14, clownX, stageFloorY);
    leftCone.addColorStop(0, 'rgba(56, 189, 248, 0.26)');
    leftCone.addColorStop(1, 'rgba(56, 189, 248, 0.03)');
    ctx.beginPath();
    ctx.moveTo(clownX - 14, m.subY + 14);
    ctx.lineTo(clownX + 14, m.subY + 14);
    ctx.lineTo(clownX + 48, stageFloorY);
    ctx.lineTo(clownX - 48, stageFloorY);
    ctx.closePath();
    fillWithGradient(ctx, leftCone);

    const rightCone = ctx.createLinearGradient(heroX, m.subY + 14, heroX, stageFloorY);
    rightCone.addColorStop(0, 'rgba(253, 224, 71, 0.30)');
    rightCone.addColorStop(1, 'rgba(253, 224, 71, 0.04)');
    ctx.beginPath();
    ctx.moveTo(heroX - 16, m.subY + 14);
    ctx.lineTo(heroX + 16, m.subY + 14);
    ctx.lineTo(heroX + 52, stageFloorY);
    ctx.lineTo(heroX - 52, stageFloorY);
    ctx.closePath();
    fillWithGradient(ctx, rightCone);

    const bob = beatPulse * 4 + dancerBounce * 6;
    const charH = clamp(m.vanishY - (m.subY + 18), 64, 88);
    drawSprite(ctx, assets.getHunter('clown'), clownX, stageFloorY - charH * 0.48 - bob * 0.8, charH * 0.9, charH, {
      rot: Math.sin(beatFloat * Math.PI) * 0.06,
    });

    const eggySz = charH * 0.84;
    const hy = stageFloorY - eggySz * 0.48 - bob;
    drawSprite(ctx, assets.getEggy('yellow'), heroX, hy, eggySz, eggySz, {
      rot: heroSpin > 0 ? Math.sin(heroSpin * Math.PI * 2) * 0.2 : 0,
    });
    // Cool Gentleman Twin-Lens Sunglasses & Red Bowtie on Eggy
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(heroX - 3, hy - 3);
    ctx.lineTo(heroX + 3, hy - 3);
    ctx.stroke();
    for (let s = -1; s <= 1; s += 2) {
      const lx = s < 0 ? heroX - 16 : heroX + 3;
      ctx.fillStyle = '#090D16';
      roundRectPath(ctx, lx, hy - 7, 13, 8, 2.5);
      ctx.fill();
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.fillStyle = '#E11D48';
    ctx.beginPath();
    ctx.moveTo(heroX, hy + 11);
    ctx.lineTo(heroX - 6, hy + 7);
    ctx.lineTo(heroX - 6, hy + 15);
    ctx.closePath();
    ctx.moveTo(heroX, hy + 11);
    ctx.lineTo(heroX + 6, hy + 7);
    ctx.lineTo(heroX + 6, hy + 15);
    ctx.closePath();
    ctx.fill();

    // 3. Classic《节奏大师》3D Perspective 4-Key Highway!
    const projTop = projectNorm(0, m);
    const projBot = projectNorm(1, m);
    const keyEndY = m.judgeY + m.keyPadH;
    const pEndLinear = (keyEndY - m.vanishY) / Math.max(1, m.runwayH);
    const endHalfW = m.topHalfW + (m.botHalfW - m.topHalfW) * pEndLinear;
    const projEnd = { p: pEndLinear, y: keyEndY, halfW: endHalfW, scale: endHalfW / m.botHalfW };
    const topL = m.cx - projTop.halfW;
    const topR = m.cx + projTop.halfW;
    const botL = m.cx - projBot.halfW;
    const botR = m.cx + projBot.halfW;
    const endL = m.cx - projEnd.halfW;
    const endR = m.cx + projEnd.halfW;

    const deckGrad = ctx.createLinearGradient(0, m.vanishY, 0, projEnd.y);
    deckGrad.addColorStop(0, 'rgba(7, 16, 38, 0.94)');
    deckGrad.addColorStop(0.6, 'rgba(10, 27, 62, 0.96)');
    deckGrad.addColorStop(1, 'rgba(5, 13, 32, 0.98)');
    ctx.beginPath();
    ctx.moveTo(topL, m.vanishY);
    ctx.lineTo(topR, m.vanishY);
    ctx.lineTo(endR, projEnd.y);
    ctx.lineTo(endL, projEnd.y);
    ctx.closePath();
    fillWithGradient(ctx, deckGrad);

    // Lane Press Laser Beams
    for (let k = 0; k < LANE_COUNT; k++) {
      const eTop = laneEdgesAt(k, projTop, m);
      const eBot = laneEdgesAt(k, projBot, m);
      if (laneFlash[k] > 0.01) {
        const bg = ctx.createLinearGradient(0, m.judgeY, 0, m.vanishY);
        bg.addColorStop(0, `rgba(0, 229, 255, ${laneFlash[k] * 0.52})`);
        bg.addColorStop(1, 'rgba(0, 229, 255, 0)');
        ctx.beginPath();
        ctx.moveTo(eTop.x0, m.vanishY);
        ctx.lineTo(eTop.x1, m.vanishY);
        ctx.lineTo(eBot.x1, m.judgeY);
        ctx.lineTo(eBot.x0, m.judgeY);
        ctx.closePath();
        fillWithGradient(ctx, bg);
      }
    }

    // Perspective horizontal grid lines + 3 lane dividers + neon outer rails
    for (let g = 1; g <= 3; g++) {
      const pr = projectNorm(((g * 0.28 + (beatFloat % 1) * 0.28) % 1), m);
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.18)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(m.cx - pr.halfW, pr.y);
      ctx.lineTo(m.cx + pr.halfW, pr.y);
      ctx.stroke();
    }

    for (let d = 1; d < LANE_COUNT; d++) {
      const f = d / LANE_COUNT;
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.40)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(lerp(topL, topR, f), m.vanishY);
      ctx.lineTo(lerp(endL, endR, f), projEnd.y);
      ctx.stroke();
    }

    ctx.strokeStyle = '#00E5FF';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(topL, m.vanishY);
    ctx.lineTo(topR, m.vanishY);
    ctx.moveTo(topL, m.vanishY);
    ctx.lineTo(endL, projEnd.y);
    ctx.moveTo(topR, m.vanishY);
    ctx.lineTo(endR, projEnd.y);
    ctx.stroke();

    // 4 Bottom 3D Piano Keys + Crystal Diamonds + Judgment Bar
    for (let k = 0; k < LANE_COUNT; k++) {
      const eJ = laneEdgesAt(k, projBot, m);
      const eE = laneEdgesAt(k, projEnd, m);
      const pr = laneKeyPress[k];
      ctx.fillStyle = pr > 0.2 ? '#00E5FF' : '#12264E';
      ctx.beginPath();
      ctx.moveTo(eJ.x0 + 2, m.judgeY + 6);
      ctx.lineTo(eJ.x1 - 2, m.judgeY + 6);
      ctx.lineTo(eE.x1 - 3, projEnd.y - 2);
      ctx.lineTo(eE.x0 + 3, projEnd.y - 2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
      ctx.lineWidth = 1.3;
      ctx.stroke();

      const kCx = (eJ.cx + eE.cx) * 0.5;
      const kCy = (m.judgeY + 6 + projEnd.y - 2) * 0.5;
      ctx.fillStyle = pr > 0.2 ? '#FFFBEB' : 'rgba(125, 211, 252, 0.45)';
      ctx.beginPath();
      ctx.moveTo(kCx, kCy - 4.5);
      ctx.lineTo(kCx + 6, kCy);
      ctx.lineTo(kCx, kCy + 4.5);
      ctx.lineTo(kCx - 6, kCy);
      ctx.closePath();
      ctx.fill();
    }

    ctx.strokeStyle = 'rgba(0, 229, 255, 0.55)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(botL, m.judgeY);
    ctx.lineTo(botR, m.judgeY);
    ctx.stroke();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Demo Falling《节奏大师》Bricks (calm 1-per-beat loop!)
    const loopPos = ((t * 0.85) % 4);
    let cueLaneX = m.cx;
    for (let i = 0; i < DEMO_NOTES.length; i++) {
      const dn = DEMO_NOTES[i];
      let delta = dn.beat - loopPos;
      if (delta < -0.15) delta += 4;
      const norm = 1 - delta / 2.6;
      if (norm >= 0.04 && norm <= 1.05) {
        drawNoteBrickFeed(ctx, dn.lane, norm, dn.type === 'gold', m);
        if (norm > 0.68) {
          cueLaneX = laneEdgesAt(dn.lane, projBot, m).cx;
        }
      }
    }

    // Center PERFECT + COMBO Pop
    const centerY = m.vanishY + m.runwayH * 0.36;
    if (taps > 0) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 26px "Arial Black", "PingFang SC", system-ui, sans-serif';
      ctx.lineWidth = 6;
      ctx.strokeStyle = 'rgba(4, 9, 26, 0.94)';
      ctx.strokeText(`COMBO ×${taps}`, m.cx, centerY - 12);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(`COMBO ×${taps}`, m.cx, centerY - 12);
      if (judgePop.timer > 0) {
        ctx.font = '900 23px "Arial Black", "PingFang SC", system-ui, sans-serif';
        ctx.strokeText('PERFECT', m.cx, centerY + 16);
        ctx.fillStyle = '#FDE047';
        ctx.fillText('PERFECT', m.cx, centerY + 16);
      }
      ctx.restore();
    } else {
      drawFeedFingerCue(ctx, cueLaneX, m.judgeY - 8, t, '点琴键试弹卡点!');
    }

    // 4. Top Title + Subtitle + Trial Bar + Golden CTA Button
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 26px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
    ctx.lineWidth = 7;
    ctx.strokeStyle = 'rgba(4, 9, 26, 0.92)';
    ctx.strokeText('蛋仔节奏秀：优雅永不过时', m.cx, m.titleY, w - 24);
    ctx.fillStyle = '#FEF08A';
    ctx.fillText('蛋仔节奏秀：优雅永不过时', m.cx, m.titleY, w - 24);

    drawBadge(ctx, m.cx, m.subY, '🎹 经典《节奏大师》4键下落! 轻松爽弹【优雅】原曲', {
      bg: 'rgba(7, 16, 38, 0.88)',
      color: '#67E8F9',
      border: '#00E5FF',
      fontSize: 13,
      h: 30,
      maxWidth: bridge.getSymSafeWidth(m.subY, 14),
    });

    drawFeedTrialBar(ctx, m.cx, m.trialBarY, taps, 3, {
      idleText: '👆 点下方4键音轨试弹《节奏大师》手感',
      progressPrefix: '🎹 完美卡点',
      doneText: '👑 手感拉满! 点下方弹奏完整原曲',
      maxWidth: Math.min(272, bridge.getSymSafeWidth(m.trialBarY, 16)),
    });

    const pulse = 1 + Math.sin(t * 5.0) * 0.026;
    ctx.translate(m.cx, ctaRect.y + ctaRect.h * 0.5);
    ctx.scale(pulse, pulse);
    ctx.translate(-m.cx, -(ctaRect.y + ctaRect.h * 0.5));
    drawPillButton(ctx, ctaRect, '开弹4键原曲 ▶', {
      icon: '🎹',
      bg: '#FDE047',
      bgBottom: '#F59E0B',
      text: '#1E1B4B',
      fontSize: 21,
      shimmer: t,
    });
    ctx.restore();

    juice.draw(ctx);
  }

  function cancel() {}

  return {
    playable() { return true; },
    layout,
    update,
    pointer,
    draw,
    cancel,
  };
}
