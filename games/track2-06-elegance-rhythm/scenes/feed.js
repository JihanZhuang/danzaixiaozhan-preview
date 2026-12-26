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
  CROATIAN_BEAT_SEC,
  CROATIAN_PHASE_T0,
} from '../beatmap.js';

const LANE_COUNT = 3; // 3-Key Concert Grand Piano Highway: 左键 C | 中键 E♭ | 右键 G
const KEY_LABELS = ['左琴键 ♪', '中琴键 ♫', '右琴键 ♬'];
const Z_FAR = 2.58;
const Z_NEAR = 1.0;

// Energetic 8-note Croatian Rhapsody 8th-note piano motif (matching real ~96 BPM staccato ostinato!)
const DEMO_NOTES = [
  { beat: 0.0, lane: 2, type: 'tap' },
  { beat: 0.5, lane: 1, type: 'tap' },
  { beat: 1.0, lane: 2, type: 'tap' },
  { beat: 1.5, lane: 1, type: 'tap' },
  { beat: 2.0, lane: 0, type: 'tap' },
  { beat: 2.5, lane: 1, type: 'tap' },
  { beat: 3.0, lane: 2, type: 'tap' },
  { beat: 3.5, lane: 1, type: 'gold' },
];

const FEED_SFX_URLS = {
  tap_clap: './assets/tap_clap.mp3',       // Steinway C5
  tap_snap: './assets/tap_snap.mp3',       // Steinway Eb5
  tap_brush: './assets/tap_brush.mp3',     // Steinway G5
  tap_flourish: './assets/tap_flourish.mp3', // Steinway Cm->C6 arpeggio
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

function drawConcertGrandPianoMini(ctx, cx, cy, scale = 1, keyFlash = 0) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Concert grand body shadow & glossy wing
  ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
  ctx.beginPath();
  ctx.ellipse(0, 14, 46, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Raised lid with crimson velvet inner lining
  ctx.fillStyle = '#7F1D1D';
  ctx.beginPath();
  ctx.moveTo(-36, -6);
  ctx.lineTo(28, -28);
  ctx.lineTo(34, -4);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#0B1120';
  ctx.strokeStyle = '#FDE047';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-38, -5);
  ctx.lineTo(26, -30);
  ctx.lineTo(30, -25);
  ctx.lineTo(-34, -2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Gold lid prop stick
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(20, -22);
  ctx.lineTo(26, -2);
  ctx.stroke();

  // Glossy black piano body
  ctx.fillStyle = '#0F172A';
  roundRectPath(ctx, -40, -4, 80, 18, 5);
  ctx.fill();
  ctx.strokeStyle = '#FDE047';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // 88-key ivory & ebony strip
  ctx.fillStyle = keyFlash > 0.2 ? '#FEF08A' : '#F8FAFC';
  roundRectPath(ctx, -33, 2, 66, 8, 2);
  ctx.fill();
  ctx.fillStyle = '#090D16';
  for (let i = -28; i <= 26; i += 6) {
    if ((i + 30) % 18 === 12) continue;
    ctx.fillRect(i, 2, 3, 4.8);
  }
  ctx.restore();
}

export function createFeed(progress, bridge) {
  const audio = progress.audio || (progress.audio = createAudio());
  const assets = progress._assets || (progress._assets = createAssetBank());
  assets.getEggy('black', 'std');
  assets.getEggy('black', 'pose');
  assets.getEggy('pink', 'std');
  assets.getEggy('pink', 'pose');
  assets.getEggy('yellow', 'std');
  assets.getEggy('yellow', 'pose');
  const juice = createJuice();

  const sfxBuffers = Object.create(null);
  const sfxHtml = Object.create(null);
  for (const [key, url] of Object.entries(FEED_SFX_URLS)) {
    if (typeof Audio !== 'undefined') {
      try { sfxHtml[key] = new Audio(url); } catch (_) {}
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

  const laneFlash = [0, 0, 0];
  const laneFlashGold = [false, false, false];
  const laneKeyPress = [0, 0, 0];
  let judgePop = { text: '', sub: '', timer: 0, pop: 0 };
  let pianistBounce = 0;
  let grandSpin = 0;
  const sparks = [];

  let ctaRect = { x: 75, y: 585, w: 248, h: 60 };

  function getFeedMetrics() {
    const safe = bridge.getSafeRect();
    const cx = viewW * 0.5;
    const ctaH = 60;
    const ctaY = Math.round(Math.min(safe.bottom - ctaH - 8, viewH * 0.762));
    const symW = bridge.getSymSafeWidth(ctaY + ctaH * 0.5, 16);
    const bw = Math.min(272, Math.max(192, symW - 8));
    ctaRect = { x: Math.round(cx - bw * 0.5), y: ctaY, w: bw, h: ctaH };

    const trialBarY = ctaRect.y - 24;
    const titleY = safe.top + 28;
    const subY = safe.top + 65;

    const midRunwayY = (subY + 112 + trialBarY - 26) * 0.5;
    const runwaySafeW = bridge.getSymSafeWidth(midRunwayY, 12);

    const vanishY = Math.round(subY + clamp((trialBarY - subY) * 0.31, 98, 138));
    const keyPadH = 44;
    const judgeY = Math.round(trialBarY - 22 - keyPadH);
    const botHalfW = clamp(runwaySafeW * 0.485, 118, 166);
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

  let feedPreviewBgm = null;
  function stopFeedPreviewBgm() {
    if (feedPreviewBgm) {
      try { feedPreviewBgm.pause(); } catch (_) {}
    }
  }

  function playFeedPianoSfx(lane, isGold, startPreview = true) {
    if (audio.muted) return;
    if (startPreview && typeof Audio !== 'undefined') {
      try {
        if (!feedPreviewBgm) {
          feedPreviewBgm = new Audio('./assets/elegance_bgm.mp3');
          feedPreviewBgm.loop = true;
        }
        if (feedPreviewBgm.paused) {
          feedPreviewBgm.currentTime = 31.25;
          feedPreviewBgm.volume = 0.72;
          const p = feedPreviewBgm.play();
          if (p && typeof p.catch === 'function') p.catch(() => {});
        }
      } catch (_) {}
    }
    const key = isGold ? 'tap_flourish' : (lane === 0 ? 'tap_clap' : (lane === 1 ? 'tap_snap' : 'tap_brush'));
    const ac = audio?.getContext?.();
    if (ac && sfxBuffers[key]) {
      try {
        try { ac.resume(); } catch (_) {}
        const src = ac.createBufferSource();
        const gain = ac.createGain();
        src.buffer = sfxBuffers[key];
        gain.gain.value = isGold ? 0.42 : 0.36;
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
        el.volume = isGold ? 0.42 : 0.36;
        const p = el.play();
        if (p && typeof p.catch === 'function') p.catch(() => {});
        return;
      } catch (_) {}
    }
    audio.play(isGold ? 'combo' : 'pop', 0.45);
  }

  function spawnNoteSparks(cx, cy, count = 8) {
    const cols = ['#FDE047', '#38BDF8', '#F472B6', '#C084FC', '#FFFBEB'];
    const glyphs = ['♪', '♫', '♬', '✦'];
    for (let i = 0; i < count; i++) {
      if (sparks.length >= 26) sparks.shift();
      const ang = -Math.PI * 0.88 + Math.random() * Math.PI * 0.76;
      const spd = 72 + Math.random() * 130;
      sparks.push({
        x: cx + (Math.random() - 0.5) * 34,
        y: cy + (Math.random() - 0.5) * 12,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 32,
        size: 11 + Math.random() * 5,
        life: 0.72 + Math.random() * 0.34,
        col: cols[i % cols.length],
        glyph: glyphs[i % glyphs.length],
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
    pianistBounce = Math.max(0, pianistBounce - dt * 3.6);
    grandSpin = Math.max(0, grandSpin - dt * 2.1);
    if (judgePop.timer > 0) {
      judgePop.timer = Math.max(0, judgePop.timer - dt);
      judgePop.pop = Math.max(0, judgePop.pop - dt * 5.0);
    }
    for (let k = 0; k < LANE_COUNT; k++) {
      laneFlash[k] = Math.max(0, laneFlash[k] - dt * 3.8);
      laneKeyPress[k] = Math.max(0, laneKeyPress[k] - dt * 5.8);
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 140 * dt;
      p.life -= dt;
      if (p.life <= 0) sparks.splice(i, 1);
    }
  }

  function pointer(type, pt) {
    if (type !== 'pointerdown') return;
    audio.unlock();
    const m = getFeedMetrics();

    if (hitRect(pt, ctaRect)) {
      if (entering) return;
      entering = true;
      stopFeedPreviewBgm();
      playFeedPianoSfx(2, true, false);
      bridge.enterDetail();
      setTimeout(() => { entering = false; }, 600);
      return;
    }

    const beatPos = (((t - CROATIAN_PHASE_T0) / CROATIAN_BEAT_SEC) % 4 + 4) % 4;
    const activeNote = DEMO_NOTES[Math.floor((beatPos + 0.5) % 4)];
    let tappedLane = activeNote.lane;
    if (pt.y >= m.vanishY - 12) {
      const rel = (pt.x - (m.cx - m.botHalfW)) / Math.max(1, m.botHalfW * 2);
      tappedLane = clamp(Math.floor(rel * LANE_COUNT), 0, LANE_COUNT - 1);
    }

    taps++;
    progress.feedTaps = taps;
    const isGold = taps % 3 === 0 || activeNote.type === 'gold';

    laneFlash[tappedLane] = 1.0;
    laneFlashGold[tappedLane] = isGold;
    laneKeyPress[tappedLane] = 1.0;
    pianistBounce = 1.0;
    if (isGold) {
      grandSpin = 1.0;
      for (let k = 0; k < LANE_COUNT; k++) {
        laneFlash[k] = Math.max(laneFlash[k], 0.65);
        laneFlashGold[k] = true;
      }
    }

    playFeedPianoSfx(tappedLane, isGold);
    const noteNames = ['♪ C5 低音键!', '♫ E♭5 中音键!', '♬ G5 高音键!'];
    judgePop = {
      text: 'PERFECT!',
      sub: isGold ? '✨ 克罗地亚黄金琶音!' : noteNames[tappedLane],
      timer: 0.90,
      pop: 1.0,
    };

    const projJ = projectNorm(1.0, m);
    const edge = laneEdgesAt(tappedLane, projJ, m);
    juice.slash(edge.cx, m.judgeY, 0, isGold ? 132 : 90, isGold ? '#FEF08A' : '#FFFFFF', isGold ? 8 : 6, true);
    juice.ring(edge.cx, m.judgeY, isGold ? 66 : 50, isGold ? '#FDE047' : '#38BDF8');
    juice.burst(
      edge.cx,
      m.judgeY,
      isGold ? 16 : 11,
      isGold ? ['#FDE047', '#FFFBEB', '#F472B6', '#F59E0B'] : ['#38BDF8', '#BAE6FD', '#F472B6', '#FFFFFF'],
    );
    spawnNoteSparks(edge.cx, m.judgeY - 12, isGold ? 9 : 5);
  }

  function drawNoteBrickFeed(ctx, lane, norm, isGold, m) {
    const pr = projectNorm(norm, m);
    const edge = laneEdgesAt(lane, pr, m);
    const bw = edge.w * 0.88;
    const bh = Math.max(9, 23 * pr.scale);
    const x = edge.cx - bw * 0.5;
    const y = pr.y - bh * 0.5;
    const rad = Math.max(3, 6 * pr.scale);

    const laneTheme = [
      { spec: '#CFFAFE', face: '#00E5FF', shade: '#0284C7', bevel: '#075985' },
      { spec: '#FCE7F3', face: '#F472B6', shade: '#DB2777', bevel: '#831843' },
      { spec: '#F3E8FF', face: '#A855F7', shade: '#7E22CE', bevel: '#4C1D95' },
    ][lane];
    const specHex = isGold ? '#FEF9C3' : laneTheme.spec;
    const faceHex = isGold ? '#FDE047' : laneTheme.face;
    const shadeHex = isGold ? '#D97706' : laneTheme.shade;
    const bevelHex = isGold ? '#78350F' : laneTheme.bevel;

    ctx.save();
    ctx.fillStyle = isGold ? 'rgba(253, 224, 71, 0.38)' : 'rgba(56, 189, 248, 0.30)';
    roundRectPath(ctx, x - 2.5, y - 2, bw + 5, bh + 5.5, rad + 2);
    ctx.fill();

    ctx.fillStyle = bevelHex;
    roundRectPath(ctx, x, y + Math.max(2, 4 * pr.scale), bw, bh, rad);
    ctx.fill();
    ctx.fillStyle = shadeHex;
    roundRectPath(ctx, x, y, bw, bh, rad);
    ctx.fill();
    ctx.fillStyle = faceHex;
    roundRectPath(ctx, x, y, bw, Math.max(5, bh * 0.76), rad);
    ctx.fill();

    const specPad = Math.max(3.5, 5.5 * pr.scale);
    if (bw > specPad * 2 + 4) {
      ctx.fillStyle = specHex;
      roundRectPath(ctx, x + specPad, y + 1.6, bw - specPad * 2, Math.max(2, bh * 0.22), Math.max(1.2, rad * 0.5));
      ctx.fill();
    }

    ctx.strokeStyle = norm > 0.80 ? '#FFFFFF' : specHex;
    ctx.lineWidth = Math.max(1.3, 2.0 * pr.scale);
    roundRectPath(ctx, x, y, bw, bh, rad);
    ctx.stroke();

    const coreW = bw * 0.52;
    const coreH = Math.max(2.6, bh * 0.26);
    ctx.fillStyle = isGold ? '#451A03' : '#FFFFFF';
    roundRectPath(ctx, edge.cx - coreW * 0.5, pr.y - coreH * 0.5, coreW, coreH, coreH * 0.5);
    ctx.fill();
    ctx.restore();
  }

  function drawOutlinedEggy(ctx, img, x, y, size, rimColor, opts = {}) {
    ctx.save();
    ctx.fillStyle = rimColor;
    ctx.beginPath();
    ctx.arc(x, y + 2, size * 0.43, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    drawSprite(ctx, img, x, y, size, size, opts);
  }

  function drawAdriaticColonnadeFeed(ctx, w, topY, floorY, beatPulse) {
    ctx.save();
    // Warm sunlit Adriatic sun halo behind the Eggy Orchestra
    ctx.fillStyle = 'rgba(255, 251, 235, 0.56)';
    ctx.beginPath();
    ctx.arc(w * 0.5, floorY - 26, 62 + beatPulse * 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(253, 224, 71, 0.24)';
    ctx.beginPath();
    ctx.arc(w * 0.5, floorY - 26, 88 + beatPulse * 8, 0, Math.PI * 2);
    ctx.fill();

    // Classical Mediterranean Marble Arches & Fluted Columns
    const archCount = 5;
    const archSpan = Math.min(w - 24, 340);
    const startX = (w - archSpan) * 0.5;
    const colStep = archSpan / archCount;
    const colH = Math.max(54, floorY - topY - 10);
    const archTopY = floorY - colH;

    ctx.fillStyle = 'rgba(255, 250, 240, 0.52)';
    ctx.strokeStyle = 'rgba(217, 119, 6, 0.28)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i <= archCount; i++) {
      const px = startX + i * colStep;
      // Fluted marble pillar
      ctx.fillRect(px - 5, archTopY + 14, 10, colH - 14);
      ctx.fillRect(px - 8, archTopY + 10, 16, 5);
      ctx.fillRect(px - 8, floorY - 5, 16, 5);
      if (i < archCount) {
        const midX = px + colStep * 0.5;
        ctx.beginPath();
        ctx.arc(midX, archTopY + 24, colStep * 0.42, Math.PI, 0);
        ctx.stroke();
      }
    }
    // Marble entablature beam
    ctx.fillStyle = 'rgba(255, 251, 235, 0.60)';
    ctx.fillRect(startX - 10, archTopY + 4, archSpan + 20, 6);
    ctx.restore();
  }

  function draw(ctx, w, h) {
    viewW = w;
    viewH = h;

    // Warm Golden Adriatic Sunset Sky & Champagne Marble Concert Hall!
    drawCachedBg(ctx, w, h, '#FFF7E8', '#E9C38F', '#FDE2B6');

    const m = getFeedMetrics();
    const beatFloat = (t - CROATIAN_PHASE_T0) / CROATIAN_BEAT_SEC;
    const beatPulse = Math.abs(Math.sin(beatFloat * Math.PI));

    const stageFloorY = m.vanishY - 2;
    const leftX = m.cx - Math.min(82, m.botHalfW * 0.58);
    const rightX = m.cx + Math.min(82, m.botHalfW * 0.58);

    // Mediterranean Marble Colonnade + Warm Golden Sunbeams
    drawAdriaticColonnadeFeed(ctx, w, m.subY + 12, stageFloorY, beatPulse);
    fillQuad(ctx, m.cx - 20, m.cx + 20, m.subY + 10, m.cx + 76, m.cx - 76, stageFloorY, 'rgba(255, 251, 235, 0.34)');
    fillQuad(ctx, leftX - 14, leftX + 14, m.subY + 14, leftX + 44, leftX - 44, stageFloorY, 'rgba(251, 146, 60, 0.16)');
    fillQuad(ctx, rightX - 14, rightX + 14, m.subY + 14, rightX + 44, rightX - 44, stageFloorY, 'rgba(244, 114, 182, 0.16)');

    // Warm Amber-Crimson Concert Equalizer Bars
    const eqCount = 15;
    const eqSpan = m.topHalfW * 2.6;
    const eqStep = eqSpan / eqCount;
    const eqStartX = m.cx - eqSpan * 0.5;
    for (let i = 0; i < eqCount; i++) {
      const wave = Math.abs(Math.sin(beatFloat * Math.PI + i * 0.55));
      const barH = 6 + beatPulse * 15 + wave * 13;
      const bx = eqStartX + i * eqStep + 1.5;
      const bw = Math.max(3, eqStep - 3);
      ctx.fillStyle = 'rgba(159, 18, 57, 0.34)';
      ctx.fillRect(bx, stageFloorY - barH, bw, barH);
      ctx.fillStyle = i % 3 === 0 ? '#D97706' : (i % 2 === 0 ? '#E11D48' : '#F59E0B');
      ctx.fillRect(bx, stageFloorY - barH, bw, Math.min(barH, 4));
    }

    const bob = beatPulse * 4.5 + pianistBounce * 6.5;
    const eggySz = clamp(m.vanishY - (m.subY + 22), 56, 76);
    const poseKey = (pianistBounce > 0.25 || grandSpin > 0) ? 'pose' : 'std';

    // Left Accompanist: Yellow Eggy (`蛋小黄`)
    drawOutlinedEggy(
      ctx,
      assets.getEggy('yellow', poseKey),
      leftX,
      stageFloorY - eggySz * 0.46 - bob * 0.85,
      eggySz * 0.86,
      'rgba(255, 255, 255, 0.65)',
      { rot: -Math.sin(beatFloat * Math.PI) * 0.06, shadow: true },
    );

    // Right Accompanist: Pink Eggy (`蛋小粉`)
    drawOutlinedEggy(
      ctx,
      assets.getEggy('pink', poseKey),
      rightX,
      stageFloorY - eggySz * 0.46 - bob * 0.85,
      eggySz * 0.86,
      'rgba(255, 255, 255, 0.65)',
      { rot: Math.sin(beatFloat * Math.PI) * 0.06, shadow: true },
    );

    // Center Virtuoso Pianist: Tuxedo Black Eggy (`蛋小黑`) + Concert Grand Piano
    const py = stageFloorY - eggySz * 0.56 - bob;
    drawOutlinedEggy(
      ctx,
      assets.getEggy('black', poseKey),
      m.cx,
      py,
      eggySz,
      'rgba(255, 251, 235, 0.78)',
      { rot: Math.sin(beatFloat * Math.PI * 2) * 0.05, shadow: true },
    );
    ctx.fillStyle = '#E11D48';
    ctx.beginPath();
    ctx.moveTo(m.cx, py + 9);
    ctx.lineTo(m.cx - 6, py + 5);
    ctx.lineTo(m.cx - 6, py + 13);
    ctx.closePath();
    ctx.moveTo(m.cx, py + 9);
    ctx.lineTo(m.cx + 6, py + 5);
    ctx.lineTo(m.cx + 6, py + 13);
    ctx.closePath();
    ctx.fill();

    drawConcertGrandPianoMini(ctx, m.cx, stageFloorY - 9, 0.92, pianistBounce);

    // 3-Key Perspective Mahogany-Velvet Piano Highway + 24K Gold Rails (Ultra-high note contrast!)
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

    // Soft warm golden outer rim shadow
    ctx.strokeStyle = 'rgba(180, 83, 9, 0.34)';
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(topL - 2, m.vanishY);
    ctx.lineTo(endL - 4, projEnd.y);
    ctx.moveTo(topR + 2, m.vanishY);
    ctx.lineTo(endR + 4, projEnd.y);
    ctx.stroke();

    // Rich Espresso-Mahogany Velvet Stage Bed
    fillQuad(ctx, topL, topR, m.vanishY, endR, endL, projEnd.y, '#2B111C');
    fillQuad(ctx, topL + 3, topR - 3, m.vanishY + 2, botR - 3, botL + 3, m.judgeY, '#421A2B');

    const laneCols = ['0, 229, 255', '244, 114, 182', '192, 132, 252'];
    for (let k = 0; k < LANE_COUNT; k++) {
      const eTop = laneEdgesAt(k, projTop, m);
      const eMid = laneEdgesAt(k, projMid, m);
      const eBot = laneEdgesAt(k, projBot, m);

      fillQuad(ctx, eTop.x0, eTop.x1, m.vanishY, eBot.x1, eBot.x0, m.judgeY, `rgba(${laneCols[k]}, 0.05)`);

      if (laneFlash[k] > 0.01) {
        const a = laneFlash[k];
        const rgb = laneFlashGold[k] ? '253, 224, 71' : laneCols[k];
        fillQuad(ctx, eTop.x0, eTop.x1, m.vanishY, eBot.x1, eBot.x0, m.judgeY, `rgba(${rgb}, ${a * 0.16})`);
        fillQuad(ctx, eMid.x0, eMid.x1, projMid.y, eBot.x1, eBot.x0, m.judgeY, `rgba(${rgb}, ${a * 0.28})`);
      }
    }

    // Warm Golden Beat Grid Lines & 2 Inner Lane Dividers
    const gridOffset = ((beatFloat % 1) + 1) % 1;
    for (let g = 0; g < 3; g++) {
      const gNorm = (g + gridOffset) / 3;
      if (gNorm < 0.04 || gNorm > 0.98) continue;
      const pr = projectNorm(gNorm, m);
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.22)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(m.cx - pr.halfW, pr.y);
      ctx.lineTo(m.cx + pr.halfW, pr.y);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(253, 224, 71, 0.42)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (let d = 1; d < LANE_COUNT; d++) {
      const eT = laneEdgesAt(d, projTop, m);
      const eE = laneEdgesAt(d, projEnd, m);
      ctx.moveTo(eT.x0, m.vanishY);
      ctx.lineTo(eE.x0, projEnd.y);
    }
    ctx.stroke();

    // Brushed 24K Gold Highway Rails
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(topL, m.vanishY);
    ctx.lineTo(topR, m.vanishY);
    ctx.moveTo(topL, m.vanishY);
    ctx.lineTo(endL, projEnd.y);
    ctx.moveTo(topR, m.vanishY);
    ctx.lineTo(endR, projEnd.y);
    ctx.stroke();

    // 3 Concert Grand Piano Key Pads below `judgeY` with crisp 5px tactile depression
    for (let k = 0; k < LANE_COUNT; k++) {
      const eJ = laneEdgesAt(k, projBot, m);
      const eE = laneEdgesAt(k, projEnd, m);
      const press = laneKeyPress[k];
      const active = press > 0.2;
      const goldActive = active && laneFlashGold[k];
      const shift = press * 5.0;

      const yT = m.judgeY + 6 + shift;
      const yB = projEnd.y - 2 + shift;
      const yM = lerp(yT, yB, 0.74);
      const x0T = eJ.x0 + 2.5;
      const x1T = eJ.x1 - 2.5;
      const x0B = eE.x0 + 3.5;
      const x1B = eE.x1 - 3.5;

      fillQuad(ctx, x0T, x1T, yT + 2.5, x1B, x0B, yB + 2.5, '#1F0B14');
      fillQuad(
        ctx, x0T, x1T, yT, lerp(x1T, x1B, 0.74), lerp(x0T, x0B, 0.74), yM,
        active ? (goldActive ? '#FDE047' : '#38BDF8') : (k === 1 ? '#291522' : '#FFFDF9'),
      );
      fillQuad(
        ctx, lerp(x0T, x0B, 0.74), lerp(x1T, x1B, 0.74), yM, x1B, x0B, yB,
        active ? (goldActive ? '#D97706' : '#0284C7') : (k === 1 ? '#180B13' : '#E7D8C5'),
      );

      ctx.strokeStyle = active ? '#FFFFFF' : '#F59E0B';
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
      ctx.fillStyle = active ? '#2B111C' : (k === 1 ? '#FEF08A' : '#451A03');
      ctx.font = '900 12.5px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(KEY_LABELS[k], kCx, kCy);
    }

    // Golden Judgment Bar + 3 Receptor Slots
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.62)';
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
      const sw = eJ.w * 0.86;
      ctx.fillStyle = '#2B111C';
      roundRectPath(ctx, eJ.cx - sw * 0.5, m.judgeY - 7, sw, 14, 5);
      ctx.fill();
      ctx.strokeStyle = laneKeyPress[k] > 0.2 ? '#FFFBEB' : '#FDE047';
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }

    // Falling Croatian Rhapsody 3-Key Demo Notes (snappy 8th-note cadence!)
    const loopPos = ((beatFloat % 4) + 4) % 4;
    for (let i = 0; i < DEMO_NOTES.length; i++) {
      const dn = DEMO_NOTES[i];
      let delta = dn.beat - loopPos;
      if (delta < -0.16) delta += 4;
      const norm = 1 - delta / 1.85;
      if (norm >= 0.04 && norm <= 1.06) {
        drawNoteBrickFeed(ctx, dn.lane, norm, dn.type === 'gold', m);
      }
    }

    // Floating Musical Note Sparks
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < sparks.length; i++) {
      const p = sparks[i];
      ctx.globalAlpha = Math.min(1, p.life * 1.8);
      ctx.font = `900 ${Math.round(p.size)}px system-ui, sans-serif`;
      ctx.fillStyle = p.col;
      ctx.fillText(p.glyph, p.x, p.y);
    }
    ctx.restore();

    const centerY = m.vanishY + m.runwayH * 0.36;
    if (taps > 0) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 25px "Arial Black", "PingFang SC", system-ui, sans-serif';
      ctx.lineWidth = 6.5;
      ctx.strokeStyle = '#2B111C';
      ctx.strokeText(`COMBO ×${taps}`, m.cx, centerY - 13);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(`COMBO ×${taps}`, m.cx, centerY - 13);
      if (judgePop.timer > 0) {
        const jScale = 1 + Math.sin(judgePop.pop * Math.PI) * 0.25;
        ctx.save();
        ctx.translate(m.cx, centerY + 15);
        ctx.scale(jScale, jScale);
        ctx.font = '900 23px "Arial Black", "PingFang SC", system-ui, sans-serif';
        ctx.lineWidth = 6;
        ctx.strokeStyle = '#2B111C';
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
      // Positioned cleanly above the 3 keys (`judgeY - 78`) centered at `m.cx` so ALL 3 piano keys remain 100% unobstructed!
      drawFeedFingerCue(ctx, m.cx, m.judgeY - 78, t, '点琴键试弹《克罗地亚狂想曲》!', {
        light: true,
        ringColor: '253, 224, 71',
        badgeBg: 'rgba(255, 251, 235, 0.96)',
        badgeColor: '#78350F',
        badgeBorder: '#D97706',
      });
    }

    // Warm Golden Concert Headline + Champagne-Ivory Sub-badge + Trial Bar + Royal Amber CTA
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const titleMaxW = bridge.getSymSafeWidth(m.titleY, 14);
    ctx.font = '900 23px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#FFFFFF';
    ctx.strokeText('蛋仔节奏秀：克罗地亚狂想曲', m.cx, m.titleY, titleMaxW);
    ctx.fillStyle = '#7C2D12';
    ctx.fillText('蛋仔节奏秀：克罗地亚狂想曲', m.cx, m.titleY, titleMaxW);

    drawBadge(ctx, m.cx, m.subY, '🎹 三键钢琴神曲 · 马克西姆原声全曲冲SSS!', {
      bg: 'rgba(255, 251, 235, 0.95)',
      color: '#92400E',
      border: '#D97706',
      fontSize: 12.5,
      h: 29,
      maxWidth: bridge.getSymSafeWidth(m.subY, 14),
    });

    drawFeedTrialBar(ctx, m.cx, m.trialBarY, taps, 3, {
      idleText: '👆 点击三轨钢琴键试弹狂想曲主旋律',
      progressPrefix: '🎹 钢琴卡点',
      doneText: '👑 琴感拉满! 点下方挑战完整曲目通关',
      maxWidth: Math.min(278, bridge.getSymSafeWidth(m.trialBarY, 16)),
      light: true,
      border: '#D97706',
    });

    const pulse = 1 + Math.sin(t * 5.0) * 0.026;
    ctx.translate(m.cx, ctaRect.y + ctaRect.h * 0.5);
    ctx.scale(pulse, pulse);
    ctx.translate(-m.cx, -(ctaRect.y + ctaRect.h * 0.5));
    drawPillButton(ctx, ctaRect, '奏响《克罗地亚狂想曲》', {
      icon: '🎹',
      bg: '#D97706',
      bgBottom: '#9A3412',
      text: '#FFFBEB',
      border: '#FDE68A',
      fontSize: 19,
      shimmer: t,
    });
    ctx.restore();

    juice.draw(ctx);
  }

  function cancel() {
    stopFeedPreviewBgm();
  }

  return {
    playable() { return true; },
    layout,
    update,
    pointer,
    draw,
    cancel,
    pause: stopFeedPreviewBgm,
    destroy: stopFeedPreviewBgm,
  };
}
