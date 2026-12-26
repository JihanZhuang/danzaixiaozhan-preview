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
} from '../rhythm-meta.js';

const LANE_COUNT = 3; // 3-Key Concert Grand Piano Highway: 左键 | 中键 | 右键
const KEY_LABELS = ['左键 ♪', '中键 ♫', '右键 ♬'];
const Z_FAR = 2.58;
const Z_NEAR = 1.0;

// Clean 96.000 BPM 4-beat groove demo motif (unmistakable 1-2-3-4 rhythm!)
const DEMO_NOTES = [
  { beat: 0.0, lane: 0, type: 'tap' },
  { beat: 1.0, lane: 1, type: 'tap' },
  { beat: 2.0, lane: 2, type: 'tap' },
  { beat: 3.0, lane: 1, type: 'gold' },
];

// Single rotating Eggy solo dancer roster on the runway!
const FEED_DANCERS = [
  { id: 'yellow', name: '蛋小黄', runFrames: ['walk', 'std'], dancePose: 'pose', aura: 'rgba(253, 224, 71, 0.46)', accent: '#F59E0B', beam: '253, 224, 71' },
  { id: 'pink',   name: '蛋小粉', runFrames: ['walk', 'std'], dancePose: 'pose', aura: 'rgba(244, 114, 182, 0.46)', accent: '#EC4899', beam: '244, 114, 182' },
  { id: 'blue',   name: '蛋小蓝', runFrames: ['walk', 'std'], dancePose: 'pose', aura: 'rgba(56, 189, 248, 0.46)', accent: '#0284C7', beam: '56, 189, 248' },
  { id: 'red',    name: '蛋小红', runFrames: ['run1', 'run2'], dancePose: 'cheer', aura: 'rgba(251, 113, 133, 0.48)', accent: '#E11D48', beam: '251, 113, 133' },
  { id: 'black',  name: '蛋小黑', runFrames: ['walk', 'std'], dancePose: 'pose', aura: 'rgba(192, 132, 252, 0.46)', accent: '#7C3AED', beam: '192, 132, 252' },
];

const FEED_SFX_URLS = {
  tap_clap: './assets/tap_clap.mp3',
  tap_snap: './assets/tap_snap.mp3',
  tap_brush: './assets/tap_brush.mp3',
  tap_flourish: './assets/tap_flourish.mp3',
};
const FEED_PREVIEW_BGM_URL = './assets/feed_preview_bgm.mp3';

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
  const audio = progress.audio || (progress.audio = createAudio('../../shared/sfx/', { feedSfx: [] }));
  const assets = progress._assets || (progress._assets = createAssetBank());
  const FEED_CRITICAL_SPRITES = [
    ['eggies', 'yellow_walk'],
    ['eggies', 'yellow_std'],
    ['eggies', 'yellow_pose'],
  ];
  // Frame-0 critical path: ONLY load Dancer 0 (3 tiny PNGs); defer Dancers 1–4 + tap SFX until after first paint!
  assets.preload(FEED_CRITICAL_SPRITES);
  const juice = createJuice();

  const sfxRawBytes = Object.create(null);
  const sfxBuffers = Object.create(null);
  const sfxHtml = Object.create(null);
  let sfxFetchStarted = false;
  let extraDancersPreloaded = false;

  function preloadExtraDancers() {
    if (extraDancersPreloaded) return;
    extraDancersPreloaded = true;
    for (let i = 1; i < FEED_DANCERS.length; i++) {
      const d = FEED_DANCERS[i];
      for (let f = 0; f < d.runFrames.length; f++) assets.getEggy(d.id, d.runFrames[f]);
      assets.getEggy(d.id, d.dancePose);
    }
  }

  function decodeLoadedFeedSfx() {
    if (!audio?.unlocked) return;
    const ac = audio?.getContext?.();
    if (!ac || typeof ac.decodeAudioData !== 'function') return;
    for (const key of Object.keys(FEED_SFX_URLS)) {
      if (sfxBuffers[key] || !sfxRawBytes[key]) continue;
      ac.decodeAudioData(sfxRawBytes[key].slice(0)).then((buf) => {
        if (buf) sfxBuffers[key] = buf;
      }).catch(() => {});
    }
  }

  function warmupFeedSfx() {
    if (!sfxFetchStarted && typeof fetch === 'function') {
      sfxFetchStarted = true;
      for (const [key, url] of Object.entries(FEED_SFX_URLS)) {
        fetch(url)
          .then((r) => (r.ok ? r.arrayBuffer() : null))
          .then((arr) => {
            if (!arr) return;
            sfxRawBytes[key] = arr;
            if (audio?.unlocked) decodeLoadedFeedSfx();
          })
          .catch(() => {});
      }
    }
    if (audio?.unlocked) decodeLoadedFeedSfx();
  }

  if (typeof window !== 'undefined') {
    setTimeout(() => {
      preloadExtraDancers();
      warmupFeedSfx();
      tryStartFeedPreviewBgm(0.56);
    }, 260);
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

  // Solo rotating stage dancer on Upper Spotlight Turntable (zero key/note occlusion!)
  let dancerIdx = 0;
  let runnerLane = 1;
  let runnerPosLane = 1.0;
  let runnerVelLane = 0;
  let runnerJump = 0;
  let runnerPoseTimer = 0;
  let runnerSpinTimer = 0;
  let swapAnim = 0;
  let swapBeamTimer = 0;
  let lastAutoBeatIdx = -1;
  const runnerTrails = [];
  const stageOrbs = []; // Rising keypress energy orbs shooting from bottom piano key -> Eggy turntable!

  const sparks = [];
  let ctaRect = { x: 75, y: 585, w: 248, h: 60 };
  let cachedMetrics = null;
  let cachedMetricsKey = '';

  function getFeedMetrics() {
    const safe = bridge.getSafeRect();
    const key = `${Math.round(viewW)}|${Math.round(viewH)}|${Math.round(safe.top)}|${Math.round(safe.bottom)}`;
    if (cachedMetrics && cachedMetricsKey === key) return cachedMetrics;
    const cx = viewW * 0.5;
    const ctaH = 60;
    const ctaY = Math.round(Math.min(safe.bottom - ctaH - 8, viewH * 0.765));
    const symW = bridge.getSymSafeWidth(ctaY + ctaH * 0.5, 16);
    const bw = Math.min(272, Math.max(192, symW - 8));
    ctaRect = { x: Math.round(cx - bw * 0.5), y: ctaY, w: bw, h: ctaH };

    const trialBarY = ctaRect.y - 24;
    const titleY = safe.top + 26;
    const subY = safe.top + 61;

    const midRunwayY = (subY + 95 + trialBarY - 22) * 0.5;
    const runwaySafeW = bridge.getSymSafeWidth(midRunwayY, 12);

    // Upper Solo Spotlight Turntable directly above vanishY -> 100% ZERO occlusion on keys & falling notes!
    const vanishY = Math.round(subY + clamp((trialBarY - subY) * 0.255, 86, 108));
    const keyPadH = 56;
    const judgeY = Math.round(trialBarY - 18 - keyPadH);
    const botHalfW = clamp(runwaySafeW * 0.485, 118, 166);
    const topHalfW = botHalfW * (Z_NEAR / Z_FAR);

    cachedMetricsKey = key;
    cachedMetrics = {
      safe,
      cx,
      titleY,
      subY,
      vanishY,
      judgeY,
      keyPadH,
      topHalfW,
      botHalfW,
      runwayH: Math.max(142, judgeY - vanishY),
      trialBarY,
    };
    return cachedMetrics;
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

  function runnerXAt(laneFloat, m) {
    const stageSpan = Math.min(68, m.topHalfW * 0.92);
    return m.cx + (laneFloat - 1.0) * stageSpan;
  }

  let feedPreviewBgm = null;
  function stopFeedPreviewBgm() {
    if (feedPreviewBgm) {
      try { feedPreviewBgm.pause(); } catch (_) {}
    }
  }

  function tryStartFeedPreviewBgm(vol = 0.72) {
    if (audio.muted || typeof Audio === 'undefined') return;
    try {
      if (!feedPreviewBgm) {
        feedPreviewBgm = new Audio(FEED_PREVIEW_BGM_URL);
        feedPreviewBgm.loop = true;
      }
      if (feedPreviewBgm.paused) {
        feedPreviewBgm.volume = vol;
        const p = feedPreviewBgm.play();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      }
    } catch (_) {}
  }

  function playFeedPianoSfx(lane, isGold, startPreview = true) {
    if (audio.muted) return;
    warmupFeedSfx();
    if (startPreview) {
      tryStartFeedPreviewBgm(0.72);
    }
    const key = isGold ? 'tap_flourish' : (lane === 0 ? 'tap_clap' : (lane === 1 ? 'tap_snap' : 'tap_brush'));
    const ac = audio?.unlocked ? audio?.getContext?.() : null;
    if (ac && sfxBuffers[key]) {
      try {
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
    if (!sfxHtml[key] && typeof Audio !== 'undefined' && FEED_SFX_URLS[key]) {
      try { sfxHtml[key] = new Audio(FEED_SFX_URLS[key]); } catch (_) {}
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
    cachedMetricsKey = '';
    getFeedMetrics();
  }

  function update(dt) {
    t += dt;
    juice.update(dt);

    // During idle preview (before first tap), solo dancer automatically hops along the 96 BPM 4-beat demo groove!
    const beatFloat = (t - CROATIAN_PHASE_T0) / CROATIAN_BEAT_SEC;
    const beatIdx = Math.floor(beatFloat);
    if (taps === 0 && beatIdx !== lastAutoBeatIdx) {
      lastAutoBeatIdx = beatIdx;
      const dn = DEMO_NOTES[((beatIdx % DEMO_NOTES.length) + DEMO_NOTES.length) % DEMO_NOTES.length];
      if (dn.lane !== runnerLane) {
        runnerTrails.push({ lanePos: runnerPosLane, dancerIdx, alpha: 0.45 });
        while (runnerTrails.length > 4) runnerTrails.shift();
      }
      runnerLane = dn.lane;
      runnerJump = 0.55;
      if (beatIdx > 0 && beatIdx % 8 === 0) {
        preloadExtraDancers();
        dancerIdx = (dancerIdx + 1) % FEED_DANCERS.length;
        swapAnim = 0.9;
        swapBeamTimer = 0.75;
      }
    }

    const prevPos = runnerPosLane;
    runnerPosLane += (runnerLane - runnerPosLane) * (1 - Math.exp(-20 * dt));
    runnerVelLane = dt > 0.0001 ? (runnerPosLane - prevPos) / dt : 0;
    runnerJump = Math.max(0, runnerJump - dt * 4.2);
    if (runnerPoseTimer > 0) runnerPoseTimer = Math.max(0, runnerPoseTimer - dt);
    if (runnerSpinTimer > 0) runnerSpinTimer = Math.max(0, runnerSpinTimer - dt);
    if (swapAnim > 0) swapAnim = Math.max(0, swapAnim - dt * 1.9);
    if (swapBeamTimer > 0) swapBeamTimer = Math.max(0, swapBeamTimer - dt);

    for (let i = runnerTrails.length - 1; i >= 0; i--) {
      runnerTrails[i].alpha -= dt * 2.8;
      if (runnerTrails[i].alpha <= 0) runnerTrails.splice(i, 1);
    }

    for (let i = stageOrbs.length - 1; i >= 0; i--) {
      stageOrbs[i].p += dt * 5.8;
      if (stageOrbs[i].p >= 1) stageOrbs.splice(i, 1);
    }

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
    preloadExtraDancers();
    warmupFeedSfx();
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
    const didSwap = taps % 2 === 0;
    const isGold = didSwap || activeNote.type === 'gold';

    if (Math.abs(tappedLane - runnerPosLane) > 0.25) {
      runnerTrails.push({ lanePos: runnerPosLane, dancerIdx, alpha: 0.55 });
      while (runnerTrails.length > 4) runnerTrails.shift();
    }
    runnerLane = tappedLane;
    runnerJump = 1.0;
    runnerPoseTimer = 0.48;

    // Launch glowing keypress energy orb up the tapped lane straight into the Eggy stage turntable!
    stageOrbs.push({ lane: tappedLane, p: 0, gold: isGold });
    while (stageOrbs.length > 10) stageOrbs.shift();

    if (didSwap) {
      dancerIdx = (dancerIdx + 1) % FEED_DANCERS.length;
      swapAnim = 1.0;
      swapBeamTimer = 0.85;
      runnerSpinTimer = 0.52;
      for (let k = 0; k < LANE_COUNT; k++) {
        laneFlash[k] = Math.max(laneFlash[k], 0.65);
        laneFlashGold[k] = true;
      }
    }

    laneFlash[tappedLane] = 1.0;
    laneFlashGold[tappedLane] = isGold;
    laneKeyPress[tappedLane] = 1.0;

    playFeedPianoSfx(tappedLane, isGold);
    const curDancer = FEED_DANCERS[dancerIdx % FEED_DANCERS.length];
    judgePop = {
      text: didSwap ? `✨ ${curDancer.name}登场!` : 'PERFECT!',
      sub: didSwap ? '舞台炫酷换人接棒领舞!' : '🎵 按键光束直连舞台热舞!',
      timer: 0.95,
      pop: 1.0,
    };

    const projJ = projectNorm(1.0, m);
    const edge = laneEdgesAt(tappedLane, projJ, m);
    const stageX = runnerXAt(tappedLane, m);
    const stageY = m.vanishY - 14;
    juice.slash(edge.cx, m.judgeY, 0, isGold ? 132 : 90, isGold ? '#FEF08A' : '#FFFFFF', isGold ? 8 : 6, true);
    juice.ring(edge.cx, m.judgeY, isGold ? 66 : 48, isGold ? '#FDE047' : curDancer.accent);
    juice.ring(stageX, stageY, isGold ? 54 : 38, isGold ? '#FDE047' : curDancer.accent);
    juice.burst(
      edge.cx,
      m.judgeY,
      isGold ? 14 : 9,
      isGold ? ['#FDE047', '#FFFBEB', curDancer.accent, '#38BDF8'] : ['#38BDF8', '#BAE6FD', '#F472B6', '#FFFFFF'],
    );
    spawnNoteSparks(stageX, stageY - 12, isGold ? 9 : 4);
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

  function drawAdriaticColonnadeFeed(ctx, w, topY, floorY, beatPulse) {
    ctx.save();
    ctx.fillStyle = 'rgba(255, 251, 235, 0.54)';
    ctx.beginPath();
    ctx.arc(w * 0.5, floorY - 22, 46 + beatPulse * 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(253, 224, 71, 0.24)';
    ctx.beginPath();
    ctx.arc(w * 0.5, floorY - 22, 72 + beatPulse * 12, 0, Math.PI * 2);
    ctx.fill();

    const archCount = 5;
    const archSpan = Math.min(w - 24, 340);
    const startX = (w - archSpan) * 0.5;
    const colStep = archSpan / archCount;
    const colH = Math.max(46, floorY - topY - 4);
    const archTopY = floorY - colH;

    ctx.fillStyle = 'rgba(255, 250, 240, 0.50)';
    ctx.strokeStyle = 'rgba(217, 119, 6, 0.26)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i <= archCount; i++) {
      const px = startX + i * colStep;
      ctx.fillRect(px - 4.5, archTopY + 10, 9, colH - 10);
      ctx.fillRect(px - 7, archTopY + 7, 14, 4);
      ctx.fillRect(px - 7, floorY - 4, 14, 4);
      if (i < archCount) {
        const midX = px + colStep * 0.5;
        ctx.beginPath();
        ctx.arc(midX, archTopY + 18, colStep * 0.40, Math.PI, 0);
        ctx.stroke();
      }
    }
    ctx.fillStyle = 'rgba(255, 251, 235, 0.58)';
    ctx.fillRect(startX - 8, archTopY + 3, archSpan + 16, 5);
    ctx.restore();
  }

  /**
   * Zero-Occlusion Upper Golden Concert Spotlight Turntable (Single Rotating Eggy)!
   * Sits cleanly ABOVE the runway horizon (`m.vanishY`) and lights up in 1:1 sync with the 3 bottom piano keys!
   */
  function drawUpperStageDancerFeed(ctx, m, beatFloat) {
    const dancer = FEED_DANCERS[dancerIdx % FEED_DANCERS.length];
    const stageFloorY = m.vanishY - 6;
    const podiumRx = Math.min(106, m.topHalfW * 1.48);
    const podiumRy = 13;
    const rx = runnerXAt(runnerPosLane, m);

    const beatFrac = ((beatFloat % 1) + 1) % 1;
    const beatBounce = Math.sin(beatFrac * Math.PI);
    const runStep = Math.floor(Math.abs(beatFloat * 2)) % dancer.runFrames.length;
    const sway = Math.sin(beatFloat * Math.PI) * 0.085;
    const jumpLift = Math.sin(clamp(runnerJump, 0, 1) * Math.PI) * 16;
    const swapLift = swapAnim > 0 ? Math.sin(swapAnim * Math.PI) * 20 : 0;
    const totalLift = beatBounce * 5.0 + jumpLift + swapLift;

    const eggySz = 68;
    const drawY = stageFloorY - totalLift;

    ctx.save();

    // 1. 3D Golden Concert Spotlight Turntable Podium
    ctx.fillStyle = '#3B1827';
    ctx.beginPath();
    ctx.ellipse(m.cx, stageFloorY + 4, podiumRx + 2, podiumRy + 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5B213A';
    ctx.beginPath();
    ctx.ellipse(m.cx, stageFloorY, podiumRx, podiumRy, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2.0;
    ctx.stroke();

    // 3 Key-Coupled Stage LED Pads directly mirroring Left/Center/Right piano keys!
    const keyHex = ['#00E5FF', '#F472B6', '#C084FC'];
    for (let k = 0; k < LANE_COUNT; k++) {
      const sx = runnerXAt(k, m);
      const act = Math.max(laneFlash[k], laneKeyPress[k]);
      const col = laneFlashGold[k] ? '#FDE047' : keyHex[k];
      ctx.fillStyle = act > 0.12 ? col : 'rgba(255, 251, 235, 0.14)';
      ctx.beginPath();
      ctx.ellipse(sx, stageFloorY + 1, 22 + act * 6, 5.5 + act * 2, 0, 0, Math.PI * 2);
      ctx.fill();
      if (act > 0.12) {
        fillQuad(
          ctx,
          sx - 12, sx + 12, m.subY + 14,
          sx + 26, sx - 26, stageFloorY + 2,
          laneFlashGold[k]
            ? `rgba(253, 224, 71, ${(act * 0.28).toFixed(3)})`
            : `rgba(${k === 0 ? '0, 229, 255' : (k === 1 ? '244, 114, 182' : '192, 132, 252')}, ${(act * 0.24).toFixed(3)})`,
        );
      }
    }

    // 2. Vertical Character-Swap Spotlight Pillar
    if (swapBeamTimer > 0.01) {
      const bAlpha = Math.min(1, swapBeamTimer / 0.55);
      const beamHalfW = 24 + (1 - bAlpha) * 18;
      fillQuad(
        ctx,
        rx - beamHalfW * 0.55, rx + beamHalfW * 0.55, m.subY + 12,
        rx + beamHalfW, rx - beamHalfW, stageFloorY + 4,
        `rgba(${dancer.beam}, ${(bAlpha * 0.36).toFixed(3)})`,
      );
      fillQuad(
        ctx,
        rx - beamHalfW * 0.24, rx + beamHalfW * 0.24, m.subY + 12,
        rx + beamHalfW * 0.42, rx - beamHalfW * 0.42, stageFloorY + 2,
        `rgba(255, 251, 235, ${(bAlpha * 0.48).toFixed(3)})`,
      );
    }

    // 3. Soft contact shadow + dancing afterimages on the podium
    const shScale = Math.max(0.56, 1 - totalLift * 0.012);
    ctx.fillStyle = 'rgba(15, 6, 12, 0.46)';
    ctx.beginPath();
    ctx.ellipse(rx, stageFloorY + 1, 20 * shScale, 6 * shScale, 0, 0, Math.PI * 2);
    ctx.fill();

    for (let i = 0; i < runnerTrails.length; i++) {
      const tr = runnerTrails[i];
      const td = FEED_DANCERS[tr.dancerIdx % FEED_DANCERS.length];
      const tx = runnerXAt(tr.lanePos, m);
      ctx.save();
      ctx.globalAlpha = clamp(tr.alpha * 0.45, 0, 0.45);
      drawSprite(ctx, assets.getEggy(td.id, td.dancePose), tx, stageFloorY - 2, eggySz * 0.88, eggySz * 0.88, { anchorY: 0.88 });
      ctx.restore();
    }

    const poseKey = (runnerPoseTimer > 0.02 || runnerSpinTimer > 0.02 || swapAnim > 0.1)
      ? dancer.dancePose
      : dancer.runFrames[runStep];
    const heroImg = assets.getEggy(dancer.id, poseKey);
    const dashLean = clamp(runnerVelLane * 0.042, -0.26, 0.26);
    const spinRot = runnerSpinTimer > 0.01 ? (1 - runnerSpinTimer / 0.52) * Math.PI * 2 : 0;
    const swapPop = swapAnim > 0.01 ? Math.sin(swapAnim * Math.PI) * 0.28 : 0;

    ctx.fillStyle = swapAnim > 0.15 ? 'rgba(254, 240, 138, 0.52)' : 'rgba(255, 251, 235, 0.34)';
    ctx.beginPath();
    ctx.arc(rx, drawY - eggySz * 0.44, eggySz * 0.40, 0, Math.PI * 2);
    ctx.fill();

    drawSprite(ctx, heroImg, rx, drawY + 2, eggySz, eggySz, {
      anchorY: 0.90,
      rot: spinRot + dashLean + sway,
      scaleX: 1 + (1 - beatBounce) * 0.05 + swapPop,
      scaleY: 1 - (1 - beatBounce) * 0.04 + swapPop * 0.75,
      flipX: runnerVelLane < -1.2,
    });

    if (swapAnim > 0.05) {
      const rRing = 20 + (1 - swapAnim) * 46;
      ctx.strokeStyle = `rgba(254, 240, 138, ${(swapAnim * 0.90).toFixed(3)})`;
      ctx.lineWidth = 3.0 * swapAnim + 1;
      ctx.beginPath();
      ctx.arc(rx, drawY - eggySz * 0.44, rRing, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function draw(ctx, w, h) {
    viewW = w;
    viewH = h;

    drawCachedBg(ctx, w, h, '#FFF7E8', '#E9C38F', '#FDE2B6');

    const m = getFeedMetrics();
    const beatFloat = (t - CROATIAN_PHASE_T0) / CROATIAN_BEAT_SEC;
    const beatPulse = Math.pow(Math.abs(Math.cos(beatFloat * Math.PI)), 2.2);

    const stageFloorY = m.vanishY - 6;
    const leftX = m.cx - Math.min(82, m.botHalfW * 0.58);
    const rightX = m.cx + Math.min(82, m.botHalfW * 0.58);

    // Sunlit Adriatic Marble Colonnade + Equalizer + Upper Solo Spotlight Turntable!
    drawAdriaticColonnadeFeed(ctx, w, m.subY + 10, stageFloorY, beatPulse);
    fillQuad(ctx, m.cx - 18, m.cx + 18, m.subY + 10, m.cx + 72, m.cx - 72, stageFloorY, 'rgba(255, 251, 235, 0.28)');
    fillQuad(ctx, leftX - 12, leftX + 12, m.subY + 14, leftX + 40, leftX - 40, stageFloorY, 'rgba(251, 146, 60, 0.14)');
    fillQuad(ctx, rightX - 12, rightX + 12, m.subY + 14, rightX + 40, rightX - 40, stageFloorY, 'rgba(244, 114, 182, 0.14)');

    const eqCount = 15;
    const eqSpan = m.topHalfW * 2.6;
    const eqStep = eqSpan / eqCount;
    const eqStartX = m.cx - eqSpan * 0.5;
    for (let i = 0; i < eqCount; i++) {
      const wave = Math.abs(Math.sin(beatFloat * Math.PI + i * 0.55));
      const barH = 5 + beatPulse * 14 + wave * 10;
      const bx = eqStartX + i * eqStep + 1.5;
      const bw = Math.max(3, eqStep - 3);
      ctx.fillStyle = 'rgba(159, 18, 57, 0.26)';
      ctx.fillRect(bx, stageFloorY - barH, bw, barH);
      ctx.fillStyle = i % 3 === 0 ? '#D97706' : (i % 2 === 0 ? '#E11D48' : '#F59E0B');
      ctx.fillRect(bx, stageFloorY - barH, bw, Math.min(barH, 3.5));
    }

    drawUpperStageDancerFeed(ctx, m, beatFloat);

    // 3-Key Perspective Mahogany-Velvet Piano Runway + 24K Gold Rails (100% Unobstructed!)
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

    ctx.strokeStyle = 'rgba(180, 83, 9, 0.34)';
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(topL - 2, m.vanishY);
    ctx.lineTo(endL - 4, projEnd.y);
    ctx.moveTo(topR + 2, m.vanishY);
    ctx.lineTo(endR + 4, projEnd.y);
    ctx.stroke();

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
        fillQuad(ctx, eTop.x0, eTop.x1, m.vanishY, eBot.x1, eBot.x0, m.judgeY, `rgba(${rgb}, ${a * 0.22})`);
        fillQuad(ctx, eMid.x0, eMid.x1, projMid.y, eBot.x1, eBot.x0, m.judgeY, `rgba(${rgb}, ${a * 0.34})`);
        // Luminous center energy conduit beam connecting pressed key directly up to the Eggy turntable!
        ctx.strokeStyle = `rgba(${rgb}, ${(a * 0.85).toFixed(3)})`;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(eBot.cx, m.judgeY);
        ctx.lineTo(eTop.cx, m.vanishY - 4);
        ctx.stroke();
      }
    }

    // Crisp 96 BPM Quarter-Note Beat Grid Lines
    const gridOffset = ((beatFloat % 1) + 1) % 1;
    for (let g = 0; g < 3; g++) {
      const gNorm = (g + gridOffset) / 2.65;
      if (gNorm < 0.04 || gNorm > 0.98) continue;
      const pr = projectNorm(gNorm, m);
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.28)';
      ctx.lineWidth = 1.4;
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

    // 3 Unobstructed Grand Piano Keys below `judgeY`
    for (let k = 0; k < LANE_COUNT; k++) {
      const eJ = laneEdgesAt(k, projBot, m);
      const eE = laneEdgesAt(k, projEnd, m);
      const press = laneKeyPress[k];
      const active = press > 0.2;
      const goldActive = active && laneFlashGold[k];
      const shift = press * 4.5;

      const yT = m.judgeY + 6 + shift;
      const yB = projEnd.y - 2 + shift;
      const yM = lerp(yT, yB, 0.76);
      const x0T = eJ.x0 + 2.5;
      const x1T = eJ.x1 - 2.5;
      const x0B = eE.x0 + 3.5;
      const x1B = eE.x1 - 3.5;

      fillQuad(ctx, x0T, x1T, yT + 2.5, x1B, x0B, yB + 2.5, '#1F0B14');
      fillQuad(
        ctx, x0T, x1T, yT, lerp(x1T, x1B, 0.76), lerp(x0T, x0B, 0.76), yM,
        active ? (goldActive ? '#FDE047' : (k === 0 ? '#00E5FF' : (k === 1 ? '#F472B6' : '#C084FC'))) : (k === 1 ? '#291522' : '#FFFDF9'),
      );
      fillQuad(
        ctx, lerp(x0T, x0B, 0.76), lerp(x1T, x1B, 0.76), yM, x1B, x0B, yB,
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
      const kCy = lerp(yT, yM, 0.54);
      ctx.fillStyle = active ? '#2B111C' : (k === 1 ? '#FEF08A' : '#451A03');
      ctx.font = '900 13px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(KEY_LABELS[k], kCx, kCy);
    }

    // Beat-Pulsing Golden Judgment Bar + 3 Receptor Slots
    ctx.strokeStyle = `rgba(253, 224, 71, ${(0.48 + beatPulse * 0.30).toFixed(3)})`;
    ctx.lineWidth = 6.5 + beatPulse * 2.5;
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

    // Rising Keypress Energy Orbs zipping straight from Piano Key -> Upper Eggy Stage!
    for (let i = 0; i < stageOrbs.length; i++) {
      const orb = stageOrbs[i];
      const norm = 1.0 - orb.p;
      const pr = projectNorm(clamp(norm, 0, 1), m);
      const ed = laneEdgesAt(orb.lane, pr, m);
      const col = orb.gold ? '#FDE047' : (orb.lane === 0 ? '#00E5FF' : (orb.lane === 1 ? '#F472B6' : '#C084FC'));
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(ed.cx, pr.y, Math.max(4, 9.5 * pr.scale), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ed.cx, pr.y, Math.max(2, 4.5 * pr.scale), 0, Math.PI * 2);
      ctx.fill();
    }

    // Showcase 3D Folded Snake Ribbon Preview (0 -> 1 bend) flowing down the Feed runway!
    {
      const loopPos = ((beatFloat % 4) + 4) % 4;
      const headDelta = 0.25 - loopPos;
      const snakeDelta = headDelta < -1.1 ? headDelta + 4 : headDelta;
      const headNorm = clamp(1 - snakeDelta / 2.65, 0, 1.02);
      const tailNorm = clamp(1 - (snakeDelta + 1.15) / 2.65, 0, 1.0);
      if (headNorm > tailNorm + 0.06 && headNorm > 0.08 && tailNorm < 0.96) {
        const slices = 8;
        const ptsL = [];
        const ptsR = [];
        for (let s = 0; s <= slices; s++) {
          const f = s / slices;
          const nrm = lerp(tailNorm, headNorm, f);
          const u = clamp(1 - f, 0, 1); // 0 at head (lane 0), 1 at tail (lane 1)
          const lnF = u < 0.28 ? 0 : (u < 0.72 ? (u - 0.28) / 0.44 : 1);
          const pr = projectNorm(nrm, m);
          const leftEdge = m.cx - pr.halfW;
          const lw = (pr.halfW * 2) / LANE_COUNT;
          const x0 = leftEdge + lnF * lw + lw * 0.18;
          const x1 = leftEdge + (lnF + 1) * lw - lw * 0.18;
          ptsL.push({ x: x0, y: pr.y });
          ptsR.push({ x: x1, y: pr.y });
        }
        ctx.fillStyle = 'rgba(6, 182, 212, 0.52)';
        ctx.beginPath();
        ctx.moveTo(ptsL[0].x, ptsL[0].y);
        for (let s = 1; s <= slices; s++) ctx.lineTo(ptsL[s].x, ptsL[s].y);
        for (let s = slices; s >= 0; s--) ctx.lineTo(ptsR[s].x, ptsR[s].y);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = '#67E8F9';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        for (let s = 0; s <= slices; s++) {
          if (s === 0) ctx.moveTo(ptsL[s].x, ptsL[s].y);
          else ctx.lineTo(ptsL[s].x, ptsL[s].y);
        }
        for (let s = 0; s <= slices; s++) {
          if (s === 0) ctx.moveTo(ptsR[s].x, ptsR[s].y);
          else ctx.lineTo(ptsR[s].x, ptsR[s].y);
        }
        ctx.stroke();
      }
    }

    // Relaxed Slower Falling 96 BPM 4-Beat Groove Demo Notes (`leadBeats = 2.65`!)
    const loopPos = ((beatFloat % 4) + 4) % 4;
    for (let i = 0; i < DEMO_NOTES.length; i++) {
      const dn = DEMO_NOTES[i];
      let delta = dn.beat - loopPos;
      if (delta < -0.18) delta += 4;
      const norm = 1 - delta / 2.65;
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

    const centerY = m.vanishY + m.runwayH * 0.40;
    if (taps > 0) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 24px "Arial Black", "PingFang SC", system-ui, sans-serif';
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#2B111C';
      ctx.strokeText(`COMBO ×${taps}`, m.cx, centerY - 12);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(`COMBO ×${taps}`, m.cx, centerY - 12);
      if (judgePop.timer > 0) {
        const jScale = 1 + Math.sin(judgePop.pop * Math.PI) * 0.24;
        ctx.save();
        ctx.translate(m.cx, centerY + 15);
        ctx.scale(jScale, jScale);
        ctx.font = '900 21px "Arial Black", "PingFang SC", system-ui, sans-serif';
        ctx.lineWidth = 5.5;
        ctx.strokeStyle = '#2B111C';
        ctx.strokeText(judgePop.text, 0, 0);
        ctx.fillStyle = '#FDE047';
        ctx.fillText(judgePop.text, 0, 0);
        if (judgePop.sub) {
          ctx.font = '900 11.5px "PingFang SC", system-ui, sans-serif';
          ctx.lineWidth = 3.5;
          ctx.strokeText(judgePop.sub, 0, 18);
          ctx.fillStyle = '#FEF08A';
          ctx.fillText(judgePop.sub, 0, 18);
        }
        ctx.restore();
      }
      ctx.restore();
    } else {
      drawFeedFingerCue(ctx, m.cx, m.judgeY - 46, t, '点按/轻滑/画折线 · 点亮聚光舞台!', {
        light: true,
        ringColor: '253, 224, 71',
        badgeBg: 'rgba(255, 251, 235, 0.96)',
        badgeColor: '#78350F',
        badgeBorder: '#D97706',
      });
    }

    // Headline + Sub-badge + Trial Bar + Royal Amber CTA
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

    drawBadge(ctx, m.cx, m.subY, '🎵 96 BPM 精准卡点 · 左右轻滑 · 长按画折线 · 双键和弦!', {
      bg: 'rgba(255, 251, 235, 0.95)',
      color: '#92400E',
      border: '#D97706',
      fontSize: 11.5,
      h: 28,
      maxWidth: bridge.getSymSafeWidth(m.subY, 14),
    });

    drawFeedTrialBar(ctx, m.cx, m.trialBarY, taps, 3, {
      idleText: '👆 点三键打亮舞台聚光灯 · 挑战折线滑条与连打星键',
      progressPrefix: '🎵 舞台连击',
      doneText: '👑 舞感拉满! 点下方挑战完整曲目通关',
      maxWidth: Math.min(282, bridge.getSymSafeWidth(m.trialBarY, 16)),
      light: true,
      border: '#D97706',
    });

    const pulse = 1 + Math.sin(t * 5.0) * 0.026;
    ctx.translate(m.cx, ctaRect.y + ctaRect.h * 0.5);
    ctx.scale(pulse, pulse);
    ctx.translate(-m.cx, -(ctaRect.y + ctaRect.h * 0.5));
    drawPillButton(ctx, ctaRect, '开跳《克罗地亚狂想曲》', {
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
    playable() { return assets.allLoaded(FEED_CRITICAL_SPRITES); },
    layout,
    update,
    pointer,
    draw,
    cancel,
    pause: stopFeedPreviewBgm,
    destroy: stopFeedPreviewBgm,
  };
}
