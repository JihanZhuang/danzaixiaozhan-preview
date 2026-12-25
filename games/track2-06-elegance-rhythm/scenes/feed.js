import { createAudio } from '../../../shared/audio.js';
import { createAssetBank } from '../../../shared/assets.js';
import {
  drawCachedBg,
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

const LANE_COUNT = 2; // 2-Key Ultra-Wide Highway: Lane 0 (`左拍 💼`) | Lane 1 (`右拍 🌹`)
const KEY_LABELS = ['左拍 💼', '右拍 🌹'];
const Z_FAR = 2.55;
const Z_NEAR = 1.0;

// 4-beat《节奏大师》2-Key demo loop auto-synced to 83.84 BPM (1 note per beat, crystal clear!)
const DEMO_NOTES = [
  { beat: 0.0, lane: 0, type: 'tap', dir: '' },
  { beat: 1.0, lane: 1, type: 'tap', dir: '' },
  { beat: 2.0, lane: 0, type: 'tap', dir: '' },
  { beat: 3.0, lane: 1, type: 'gold', dir: 'right' },
];

const FEED_SFX_URLS = {
  tap_clap: './assets/tap_clap.mp3',
  tap_snap: './assets/tap_snap.mp3',
  tap_flourish: './assets/tap_flourish.mp3',
};

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function fillQuad(ctx, x0Top, x1Top, yTop, x1Bot, x0Bot, yBot, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x0Top, yTop);
  ctx.lineTo(x1Top, yTop);
  ctx.lineTo(x1Bot, yBot);
  ctx.lineTo(x0Bot, yBot);
  ctx.closePath();
  ctx.fill();
}

export function createFeed(progress, bridge) {
  const audio = progress.audio || (progress.audio = createAudio());
  const assets = progress._assets || (progress._assets = createAssetBank());
  assets.getEggy('black', 'std');
  assets.getEggy('black', 'pose');
  assets.getEggy('pink', 'std');
  assets.getEggy('pink', 'pose');
  const juice = createJuice();

  // Eagerly warm real percussion MP3s (`tap_clap`, `tap_snap`, `tap_flourish`) for instant Feed tap response
  const sfxBuffers = Object.create(null);
  const sfxHtml = Object.create(null);
  for (const [key, url] of Object.entries(FEED_SFX_URLS)) {
    if (typeof Audio !== 'undefined') {
      try {
        sfxHtml[key] = new Audio(url);
      } catch (_) {}
    }
    if (typeof fetch === 'function') {
      fetch(url)
        .then((r) => (r.ok ? r.arrayBuffer() : null))
        .then((arr) => {
          const ac = audio?.getContext?.();
          if (arr && ac) {
            ac.decodeAudioData(arr.slice(0)).then((buf) => {
              if (buf) sfxBuffers[key] = buf;
            }).catch(() => {});
          }
        })
        .catch(() => {});
    }
  }

  let viewW = 390;
  let viewH = 761;
  let t = 0;
  let taps = 0;
  let entering = false;

  const laneFlash = [0, 0];
  const laneFlashGold = [false, false];
  const laneKeyPress = [0, 0];
  let judgePop = { text: '', sub: '', timer: 0, pop: 0 };
  let dancerBounce = 0;
  let duetSpin = 0;
  const petals = [];

  let ctaRect = { x: 75, y: 585, w: 248, h: 60 };

  function getFeedMetrics() {
    const safe = bridge.getSafeRect();
    const cx = viewW * 0.5;
    const ctaH = 60;
    const ctaY = Math.round(Math.min(safe.bottom - ctaH - 8, viewH * 0.762));
    const symW = bridge.getSymSafeWidth(ctaY + ctaH * 0.5, 16);
    const bw = Math.min(268, Math.max(188, symW - 8));
    ctaRect = { x: Math.round(cx - bw * 0.5), y: ctaY, w: bw, h: ctaH };

    const trialBarY = ctaRect.y - 24;
    const titleY = safe.top + 28;
    const subY = safe.top + 66;

    // Symmetrical safe width for the 2-Key perspective highway (cleanly avoids right-side Douyin Feed icons!)
    const midRunwayY = (subY + 110 + trialBarY - 26) * 0.5;
    const runwaySafeW = bridge.getSymSafeWidth(midRunwayY, 14);

    const vanishY = Math.round(subY + clamp((trialBarY - subY) * 0.31, 96, 136));
    const keyPadH = 44;
    const judgeY = Math.round(trialBarY - 22 - keyPadH);
    const botHalfW = clamp(runwaySafeW * 0.48, 114, 164);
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

  function playFeedHitSfx(lane, isGold) {
    if (audio.muted) return;
    const key = isGold ? 'tap_flourish' : (lane === 0 ? 'tap_clap' : 'tap_snap');
    const ac = audio?.getContext?.();
    if (ac && sfxBuffers[key]) {
      try {
        if (ac.state === 'suspended') ac.resume();
        const src = ac.createBufferSource();
        const gain = ac.createGain();
        src.buffer = sfxBuffers[key];
        gain.gain.value = isGold ? 0.56 : 0.52;
        src.connect(gain);
        gain.connect(ac.destination);
        src.start(0);
        return;
      } catch (_) {}
    }
    const el = sfxHtml[key];
    if (el) {
      try {
        el.pause();
        el.currentTime = 0;
        el.volume = isGold ? 0.58 : 0.54;
        const p = el.play();
        if (p && typeof p.catch === 'function') p.catch(() => {});
        return;
      } catch (_) {}
    }
    audio.play(isGold ? 'combo' : 'pop', 0.65);
  }

  function spawnFeedPetals(cx, cy, count = 8) {
    const cols = ['#FDE047', '#FB7185', '#00E5FF', '#F43F5E', '#FFFBEB'];
    for (let i = 0; i < count; i++) {
      if (petals.length >= 28) petals.shift();
      const ang = -Math.PI * 0.88 + Math.random() * Math.PI * 0.76;
      const spd = 75 + Math.random() * 135;
      petals.push({
        x: cx + (Math.random() - 0.5) * 36,
        y: cy + (Math.random() - 0.5) * 14,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 28,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 7,
        size: 4.5 + Math.random() * 4,
        life: 0.72 + Math.random() * 0.35,
        col: cols[i % cols.length],
      });
    }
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
    duetSpin = Math.max(0, duetSpin - dt * 2.0);
    if (judgePop.timer > 0) {
      judgePop.timer = Math.max(0, judgePop.timer - dt);
      judgePop.pop = Math.max(0, judgePop.pop - dt * 5.0);
    }
    for (let k = 0; k < LANE_COUNT; k++) {
      laneFlash[k] = Math.max(0, laneFlash[k] - dt * 3.8);
      laneKeyPress[k] = Math.max(0, laneKeyPress[k] - dt * 5.8);
    }
    for (let i = petals.length - 1; i >= 0; i--) {
      const p = petals[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 160 * dt;
      p.rot += p.vrot * dt;
      p.life -= dt;
      if (p.life <= 0) petals.splice(i, 1);
    }
  }

  function pointer(type, pt) {
    if (type !== 'pointerdown') return;
    audio.unlock();
    const m = getFeedMetrics();

    if (hitRect(pt, ctaRect)) {
      if (entering) return;
      entering = true;
      playFeedHitSfx(1, true);
      bridge.enterDetail();
      setTimeout(() => { entering = false; }, 600);
      return;
    }

    // Single-tap anywhere in Feed triggers an instant PERFECT! brick explosion on the tapped half (or active beat lane)!
    const beatPos = (((t - ELEGANCE_PHASE_T0) / ELEGANCE_BEAT_SEC) % 4 + 4) % 4;
    const activeNote = DEMO_NOTES[Math.floor((beatPos + 0.5) % 4)];
    const tappedLane = pt.y >= m.vanishY - 12
      ? (pt.x < viewW * 0.5 ? 0 : 1)
      : activeNote.lane;

    taps++;
    progress.feedTaps = taps;
    const isGold = taps % 3 === 0 || activeNote.type === 'gold';

    laneFlash[tappedLane] = 1.0;
    laneFlashGold[tappedLane] = isGold;
    laneKeyPress[tappedLane] = 1.0;
    dancerBounce = 1.0;
    if (isGold) duetSpin = 1.0;

    playFeedHitSfx(tappedLane, isGold);
    judgePop = {
      text: 'PERFECT!',
      sub: isGold ? '✨ 鎏金卡点!' : (tappedLane === 0 ? '💼 绅士左拍!' : '🌹 玫瑰右拍!'),
      timer: 0.90,
      pop: 1.0,
    };

    const projJ = projectNorm(1.0, m);
    const edge = laneEdgesAt(tappedLane, projJ, m);
    juice.slash(edge.cx, m.judgeY, 0, isGold ? 124 : 92, isGold ? '#FEF08A' : '#FFFFFF', isGold ? 8 : 6, true);
    juice.ring(edge.cx, m.judgeY, isGold ? 64 : 52, isGold ? '#FDE047' : '#00E5FF');
    juice.burst(
      edge.cx,
      m.judgeY,
      isGold ? 16 : 12,
      isGold ? ['#FDE047', '#FFFBEB', '#FB7185', '#F59E0B'] : ['#00E5FF', '#BAE6FD', '#FB7185', '#FFFFFF'],
    );
    spawnFeedPetals(m.cx, m.vanishY - 26, isGold ? 10 : 6);
  }

  function drawBriefcaseMini(ctx, x, y, angle) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -8, 4, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = '#0F172A';
    roundRectPath(ctx, -10, -7, 20, 14, 3);
    ctx.fill();
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#FDE047';
    ctx.fillRect(-2.5, -1, 5, 3);
    ctx.restore();
  }

  function drawRoseBouquetMini(ctx, x, y, angle) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = '#FDF2F8';
    ctx.beginPath();
    ctx.moveTo(0, 12);
    ctx.lineTo(-9, -3);
    ctx.lineTo(9, -3);
    ctx.closePath();
    ctx.fill();
    const roses = [[-4, -5, '#E11D48'], [4, -5, '#FB7185'], [0, -8, '#FDE047']];
    for (let i = 0; i < roses.length; i++) {
      ctx.fillStyle = roses[i][2];
      ctx.beginPath();
      ctx.arc(roses[i][0], roses[i][1], 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /**
   * Crisp layered opaque-hex 3D Beveled Brick for Feed (zero CanvasGradient -> 100% immune to C2D-06!)
   */
  function drawNoteBrickFeed(ctx, lane, norm, isGold, dir, m) {
    const pr = projectNorm(norm, m);
    const edge = laneEdgesAt(lane, pr, m);
    const bw = edge.w * 0.88;
    const bh = Math.max(9, 24 * pr.scale);
    const x = edge.cx - bw * 0.5;
    const y = pr.y - bh * 0.5;
    const rad = Math.max(3, 6 * pr.scale);

    const specHex = isGold ? '#FEF9C3' : '#CFFAFE';
    const faceHex = isGold ? '#FDE047' : '#00E5FF';
    const shadeHex = isGold ? '#D97706' : '#0284C7';
    const bevelHex = isGold ? '#78350F' : '#075985';

    ctx.save();
    ctx.fillStyle = isGold ? 'rgba(253, 224, 71, 0.36)' : 'rgba(0, 229, 255, 0.34)';
    roundRectPath(ctx, x - 3, y - 2.5, bw + 6, bh + 6.5, rad + 2);
    ctx.fill();

    // 3D Bottom Bevel Base
    ctx.fillStyle = bevelHex;
    roundRectPath(ctx, x, y + Math.max(2, 4.2 * pr.scale), bw, bh, rad);
    ctx.fill();

    // Shaded Lower Body
    ctx.fillStyle = shadeHex;
    roundRectPath(ctx, x, y, bw, bh, rad);
    ctx.fill();

    // Bright Upper Face
    ctx.fillStyle = faceHex;
    roundRectPath(ctx, x, y, bw, Math.max(5, bh * 0.76), rad);
    ctx.fill();

    // Top Specular White/Pastel Strip
    const specPad = Math.max(4, 6 * pr.scale);
    if (bw > specPad * 2 + 4) {
      ctx.fillStyle = specHex;
      roundRectPath(ctx, x + specPad, y + 1.8, bw - specPad * 2, Math.max(2, bh * 0.22), Math.max(1.2, rad * 0.5));
      ctx.fill();
    }

    ctx.strokeStyle = norm > 0.80 ? '#FFFFFF' : specHex;
    ctx.lineWidth = Math.max(1.3, 2.1 * pr.scale);
    roundRectPath(ctx, x, y, bw, bh, rad);
    ctx.stroke();

    if (isGold) {
      const label = dir === 'left'
        ? (pr.scale >= 0.58 ? '◀◀ 左划' : '◀◀')
        : (pr.scale >= 0.58 ? '▶▶ 右划' : '▶▶');
      const pw = Math.min(bw * 0.76, Math.max(28, 84 * pr.scale));
      const ph = Math.max(7, bh * 0.62);
      ctx.fillStyle = '#451A03';
      roundRectPath(ctx, edge.cx - pw * 0.5, pr.y - ph * 0.5, pw, ph, ph * 0.5);
      ctx.fill();
      ctx.fillStyle = '#FEF9C3';
      ctx.font = `900 ${Math.max(8, Math.round(12.5 * pr.scale))}px "PingFang SC", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, edge.cx, pr.y + 0.5, pw - 4);
    } else {
      const coreW = bw * 0.54;
      const coreH = Math.max(2.6, bh * 0.26);
      ctx.fillStyle = '#FFFFFF';
      roundRectPath(ctx, edge.cx - coreW * 0.5, pr.y - coreH * 0.5, coreW, coreH, coreH * 0.5);
      ctx.fill();
    }
    ctx.restore();
  }

  function draw(ctx, w, h) {
    viewW = w;
    viewH = h;

    // 1. Offscreen-baked opaque background clear FIRST (100% immune to Douyin Native 2D C2D-06 ghosting!)
    drawCachedBg(ctx, w, h, '#04091A', '#040714', '#0D1E45');

    const m = getFeedMetrics();
    const beatFloat = (t - ELEGANCE_PHASE_T0) / ELEGANCE_BEAT_SEC;
    const beatPulse = Math.abs(Math.sin(beatFloat * Math.PI));

    // 2. Ballroom Spotlight Stage with Suit Black Eggy (`black`) + Rose Pink Eggy (`pink`)!
    const stageFloorY = m.vanishY - 2;
    const suitX = m.cx - Math.min(62, m.botHalfW * 0.45);
    const roseX = m.cx + Math.min(62, m.botHalfW * 0.45);

    // Layered pure-rgba spotlights (zero CanvasGradient!)
    fillQuad(ctx, suitX - 15, suitX + 15, m.subY + 14, suitX + 52, suitX - 52, stageFloorY, 'rgba(56, 189, 248, 0.14)');
    fillQuad(ctx, suitX - 8, suitX + 8, m.subY + 14, suitX + 28, suitX - 28, stageFloorY, 'rgba(56, 189, 248, 0.18)');
    fillQuad(ctx, roseX - 15, roseX + 15, m.subY + 14, roseX + 52, roseX - 52, stageFloorY, 'rgba(244, 114, 182, 0.15)');
    fillQuad(ctx, roseX - 8, roseX + 8, m.subY + 14, roseX + 28, roseX - 28, stageFloorY, 'rgba(253, 224, 71, 0.18)');

    // Horizon 83.84 BPM Equalizer Bars behind dancers
    const eqCount = 12;
    const eqSpan = m.topHalfW * 2.4;
    const eqStep = eqSpan / eqCount;
    const eqStartX = m.cx - eqSpan * 0.5;
    for (let i = 0; i < eqCount; i++) {
      const wave = Math.abs(Math.sin(beatFloat * Math.PI + i * 0.6));
      const barH = 6 + beatPulse * 14 + wave * 12;
      const bx = eqStartX + i * eqStep + 1.5;
      const bw = Math.max(3, eqStep - 3);
      ctx.fillStyle = '#0369A1';
      ctx.fillRect(bx, stageFloorY - barH, bw, barH);
      ctx.fillStyle = i < 6 ? '#38BDF8' : '#F472B6';
      ctx.fillRect(bx, stageFloorY - barH, bw, Math.min(barH, 4));
    }

    const bob = beatPulse * 4.5 + dancerBounce * 6;
    const eggySz = clamp(m.vanishY - (m.subY + 20), 62, 84);
    const spinAng = duetSpin > 0 ? (1 - duetSpin) * Math.PI * 2 : 0;
    const spinCos = duetSpin > 0 ? Math.cos(spinAng) : 1;
    const spinSquash = duetSpin > 0 ? (0.72 + 0.28 * Math.abs(spinCos)) : 1;
    const poseKey = (dancerBounce > 0.25 || duetSpin > 0) ? 'pose' : 'std';

    // Left Stage Star: Suit Black Eggy (`black`)
    const sy = stageFloorY - eggySz * 0.48 - bob;
    drawSprite(ctx, assets.getEggy('black', poseKey), suitX, sy, eggySz, eggySz, {
      rot: Math.sin(beatFloat * Math.PI) * 0.06,
      scaleX: spinSquash,
      shadow: true,
    });
    if (spinCos >= -0.15) {
      // Gentleman Twin-Lens Sunglasses & Red Bowtie on Suit Black Eggy
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(suitX - 3, sy - 3);
      ctx.lineTo(suitX + 3, sy - 3);
      ctx.stroke();
      for (let s = -1; s <= 1; s += 2) {
        const lx = s < 0 ? suitX - 15 : suitX + 3;
        ctx.fillStyle = '#090D16';
        roundRectPath(ctx, lx, sy - 7, 12, 7.5, 2.5);
        ctx.fill();
        ctx.strokeStyle = '#FDE047';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
      ctx.fillStyle = '#E11D48';
      ctx.beginPath();
      ctx.moveTo(suitX, sy + 11);
      ctx.lineTo(suitX - 6, sy + 7);
      ctx.lineTo(suitX - 6, sy + 15);
      ctx.closePath();
      ctx.moveTo(suitX, sy + 11);
      ctx.lineTo(suitX + 6, sy + 7);
      ctx.lineTo(suitX + 6, sy + 15);
      ctx.closePath();
      ctx.fill();
    }
    drawBriefcaseMini(ctx, suitX - eggySz * 0.44 * spinCos, sy + 7, -0.2);

    // Right Stage Star: Rose Pink Eggy (`pink`)
    const ry = stageFloorY - eggySz * 0.48 - bob * 0.9;
    drawSprite(ctx, assets.getEggy('pink', poseKey), roseX, ry, eggySz, eggySz, {
      rot: -Math.sin(beatFloat * Math.PI) * 0.06,
      scaleX: spinSquash,
      shadow: true,
    });
    // Golden Rose Tiara & Rose Bouquet on Rose Pink Eggy
    const crownY = ry - eggySz * 0.35;
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.moveTo(roseX - 9, crownY + 3);
    ctx.lineTo(roseX - 6, crownY - 5);
    ctx.lineTo(roseX, crownY - 1);
    ctx.lineTo(roseX, crownY - 7);
    ctx.lineTo(roseX + 6, crownY - 5);
    ctx.lineTo(roseX + 9, crownY + 3);
    ctx.closePath();
    ctx.fill();
    drawRoseBouquetMini(ctx, roseX + eggySz * 0.42 * spinCos, ry + 4, 0.25);

    // 3. 2-Key Ultra-Wide 3D Perspective《节奏大师》Highway (`左大键 | 右大键`)!
    const projTop = projectNorm(0, m);
    const projMid = projectNorm(0.62, m);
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

    // Outer neon aura + Opaque layered highway deck (zero CanvasGradient!)
    ctx.strokeStyle = 'rgba(0, 229, 255, 0.22)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(topL - 2, m.vanishY);
    ctx.lineTo(endL - 4, projEnd.y);
    ctx.moveTo(topR + 2, m.vanishY);
    ctx.lineTo(endR + 4, projEnd.y);
    ctx.stroke();

    fillQuad(ctx, topL, topR, m.vanishY, endR, endL, projEnd.y, '#061028');
    fillQuad(ctx, topL + 3, topR - 3, m.vanishY + 2, botR - 3, botL + 3, m.judgeY, '#09193A');

    // Subtle 2-Lane Tints + Layered Laser Columns
    for (let k = 0; k < LANE_COUNT; k++) {
      const eTop = laneEdgesAt(k, projTop, m);
      const eMid = laneEdgesAt(k, projMid, m);
      const eBot = laneEdgesAt(k, projBot, m);

      fillQuad(
        ctx,
        eTop.x0, eTop.x1, m.vanishY,
        eBot.x1, eBot.x0, m.judgeY,
        k === 0 ? 'rgba(56, 189, 248, 0.045)' : 'rgba(244, 114, 182, 0.045)',
      );

      if (laneFlash[k] > 0.01) {
        const a = laneFlash[k];
        const rgb = laneFlashGold[k] ? '253, 224, 71' : (k === 0 ? '0, 229, 255' : '244, 114, 182');
        fillQuad(ctx, eTop.x0, eTop.x1, m.vanishY, eBot.x1, eBot.x0, m.judgeY, `rgba(${rgb}, ${a * 0.16})`);
        fillQuad(ctx, eMid.x0, eMid.x1, projMid.y, eBot.x1, eBot.x0, m.judgeY, `rgba(${rgb}, ${a * 0.28})`);
      }
    }

    // Perspective Horizontal Beat Grid Lines + Center Divider (`左大键 | 右大键`) + Neon Outer Rails
    const gridOffset = ((beatFloat % 1) + 1) % 1;
    for (let g = 0; g < 3; g++) {
      const gNorm = (g + gridOffset) / 3;
      if (gNorm < 0.04 || gNorm > 0.98) continue;
      const pr = projectNorm(gNorm, m);
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.22)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(m.cx - pr.halfW, pr.y);
      ctx.lineTo(m.cx + pr.halfW, pr.y);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(m.cx, m.vanishY);
    ctx.lineTo(m.cx, projEnd.y);
    ctx.stroke();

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

    // 2 Large Luminous 3D Key Pads below `judgeY` (`左拍 💼` | `右拍 🌹`, layered opaque hex!)
    for (let k = 0; k < LANE_COUNT; k++) {
      const eJ = laneEdgesAt(k, projBot, m);
      const eE = laneEdgesAt(k, projEnd, m);
      const press = laneKeyPress[k];
      const active = press > 0.2;
      const goldActive = active && laneFlashGold[k];
      const shift = press * 2.5;

      const yT = m.judgeY + 6 + shift;
      const yB = projEnd.y - 2 + shift;
      const yM = lerp(yT, yB, 0.72);
      const yS = lerp(yT, yB, 0.25);
      const x0T = eJ.x0 + 3;
      const x1T = eJ.x1 - 3;
      const x0B = eE.x0 + 4;
      const x1B = eE.x1 - 4;

      fillQuad(ctx, x0T, x1T, yT + 2.5, x1B, x0B, yB + 2.5, active ? (goldActive ? '#78350F' : '#075985') : '#050C1F');
      fillQuad(ctx, x0T, x1T, yT, lerp(x1T, x1B, 0.72), lerp(x0T, x0B, 0.72), yM, active ? (goldActive ? '#FDE047' : '#00E5FF') : (k === 0 ? '#142B59' : '#1A2957'));
      fillQuad(ctx, lerp(x0T, x0B, 0.72), lerp(x1T, x1B, 0.72), yM, x1B, x0B, yB, active ? (goldActive ? '#D97706' : '#0284C7') : '#0D1D3E');
      fillQuad(ctx, x0T + 3, x1T - 3, yT + 1.5, lerp(x1T, x1B, 0.25) - 3, lerp(x0T, x0B, 0.25) + 3, yS, active ? (goldActive ? '#FEF9C3' : '#CFFAFE') : (k === 0 ? '#214485' : '#2C3F7D'));

      ctx.strokeStyle = active ? '#FFFFFF' : (k === 0 ? 'rgba(56, 189, 248, 0.58)' : 'rgba(244, 114, 182, 0.55)');
      ctx.lineWidth = active ? 2.2 : 1.5;
      ctx.beginPath();
      ctx.moveTo(x0T, yT);
      ctx.lineTo(x1T, yT);
      ctx.lineTo(x1B, yB);
      ctx.lineTo(x0B, yB);
      ctx.closePath();
      ctx.stroke();

      const kCx = (eJ.cx + eE.cx) * 0.5;
      const kCy = (yT + yB) * 0.5 + 0.5;
      ctx.fillStyle = active ? '#041026' : '#E0F2FE';
      ctx.font = '900 14.5px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(KEY_LABELS[k], kCx, kCy);
    }

    // Glowing Cyan Judgment Receptor Bar + 2 Target Slots
    ctx.strokeStyle = 'rgba(0, 229, 255, 0.55)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(botL, m.judgeY);
    ctx.lineTo(botR, m.judgeY);
    ctx.stroke();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    for (let k = 0; k < LANE_COUNT; k++) {
      const eJ = laneEdgesAt(k, projBot, m);
      const sw = eJ.w * 0.88;
      ctx.fillStyle = '#08142E';
      roundRectPath(ctx, eJ.cx - sw * 0.5, m.judgeY - 8, sw, 16, 6);
      ctx.fill();
      ctx.strokeStyle = laneKeyPress[k] > 0.2 ? '#FFFBEB' : '#00E5FF';
      ctx.lineWidth = 1.9;
      ctx.stroke();
    }

    // Falling 2-Key Bricks auto-synced to exact 83.84 BPM pulse!
    const loopPos = ((beatFloat % 4) + 4) % 4;
    let cueLaneX = m.cx;
    let bestNorm = -1;
    for (let i = 0; i < DEMO_NOTES.length; i++) {
      const dn = DEMO_NOTES[i];
      let delta = dn.beat - loopPos;
      if (delta < -0.18) delta += 4;
      const norm = 1 - delta / 2.5;
      if (norm >= 0.04 && norm <= 1.06) {
        drawNoteBrickFeed(ctx, dn.lane, norm, dn.type === 'gold', dn.dir, m);
        if (norm > bestNorm) {
          bestNorm = norm;
          cueLaneX = laneEdgesAt(dn.lane, projBot, m).cx;
        }
      }
    }

    // Rose Petals
    for (let i = 0; i < petals.length; i++) {
      const p = petals[i];
      ctx.save();
      ctx.globalAlpha = Math.min(1, p.life * 1.8);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.col;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size, p.size * 0.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Center PERFECT! + COMBO Pop (or Single-Thumb Finger Cue before first tap)
    const centerY = m.vanishY + m.runwayH * 0.36;
    if (taps > 0) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 26px "Arial Black", "PingFang SC", system-ui, sans-serif';
      ctx.lineWidth = 6.5;
      ctx.strokeStyle = '#04091A';
      ctx.strokeText(`COMBO ×${taps}`, m.cx, centerY - 13);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(`COMBO ×${taps}`, m.cx, centerY - 13);
      if (judgePop.timer > 0) {
        const jScale = 1 + Math.sin(judgePop.pop * Math.PI) * 0.25;
        ctx.save();
        ctx.translate(m.cx, centerY + 15);
        ctx.scale(jScale, jScale);
        ctx.font = '900 24px "Arial Black", "PingFang SC", system-ui, sans-serif';
        ctx.lineWidth = 6;
        ctx.strokeStyle = '#04091A';
        ctx.strokeText(judgePop.text, 0, 0);
        ctx.fillStyle = '#FDE047';
        ctx.fillText(judgePop.text, 0, 0);
        if (judgePop.sub) {
          ctx.font = '900 12px "PingFang SC", system-ui, sans-serif';
          ctx.lineWidth = 3.5;
          ctx.strokeText(judgePop.sub, 0, 19);
          ctx.fillStyle = '#FEF08A';
          ctx.fillText(judgePop.sub, 0, 19);
        }
        ctx.restore();
      }
      ctx.restore();
    } else {
      drawFeedFingerCue(ctx, cueLaneX, m.judgeY - 10, t, '单手点大键试弹卡点!');
    }

    // 4. Headline + Sub-badge + Trial Bar + Golden CTA Button (`进入全屏单手开弹`)
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const titleMaxW = bridge.getSymSafeWidth(m.titleY, 14);
    ctx.font = '900 24px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#04091A';
    ctx.strokeText('单手双键 · 卡点优雅永不过时', m.cx, m.titleY, titleMaxW);
    ctx.fillStyle = '#FEF08A';
    ctx.fillText('单手双键 · 卡点优雅永不过时', m.cx, m.titleY, titleMaxW);

    drawBadge(ctx, m.cx, m.subY, '经典下落式音游 · 单手拇指轻松全连!', {
      bg: '#071026',
      color: '#67E8F9',
      border: '#00E5FF',
      fontSize: 13,
      h: 30,
      maxWidth: bridge.getSymSafeWidth(m.subY, 14),
    });

    drawFeedTrialBar(ctx, m.cx, m.trialBarY, taps, 3, {
      idleText: '👆 单手点左右大键试弹《优雅》卡点',
      progressPrefix: '🎹 完美卡点',
      doneText: '👑 单手手感拉满! 点下方开弹原曲',
      maxWidth: Math.min(276, bridge.getSymSafeWidth(m.trialBarY, 16)),
    });

    const pulse = 1 + Math.sin(t * 5.0) * 0.026;
    ctx.translate(m.cx, ctaRect.y + ctaRect.h * 0.5);
    ctx.scale(pulse, pulse);
    ctx.translate(-m.cx, -(ctaRect.y + ctaRect.h * 0.5));
    drawPillButton(ctx, ctaRect, '进入全屏单手开弹', {
      icon: '🎹',
      bg: '#FDE047',
      bgBottom: '#F59E0B',
      text: '#1E1B4B',
      fontSize: 20,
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
