import { createAudio } from '../../../shared/audio.js';
import { createAssetBank } from '../../../shared/assets.js';
import {
  roundRectPath,
  hitRect,
  drawSprite,
  drawFeedFingerCue,
  drawBadge,
  drawSoundButton,
  drawResultCard,
  createJuice,
} from '../../../shared/canvas-ui.js';
import {
  ELEGANCE_BEAT_SEC,
  ELEGANCE_PHASE_T0,
  ELEGANCE_DURATION,
  ELEGANCE_ENERGY,
  ELEGANCE_EASY_4K,
  ELEGANCE_MASTER_4K,
} from '../beatmap.js';

const ELEGANCE_AUDIO_FILES = {
  tap_clap: './assets/tap_clap.mp3',
  tap_snap: './assets/tap_snap.mp3',
  tap_flourish: './assets/tap_flourish.mp3',
  tap_brush: './assets/tap_brush.mp3',
  bgm: './assets/elegance_bgm.mp3',
};
const ELEGANCE_AUDIO_KEYS = ['tap_clap', 'tap_snap', 'tap_flourish', 'tap_brush', 'bgm'];

const BGM_GAIN = 0.92;
const LANE_COUNT = 4;

// Perspective camera depth constants (authentic 3D foreshortening: Z_far -> Z_near)
const Z_FAR = 2.75;
const Z_NEAR = 1.0;

// Difficulty presets: Default 'easy' (`🌱 轻松爽玩`) is ultra-forgiving & calm like《节奏大师》Easy/Normal!
const DIFF_PRESETS = {
  easy: {
    id: 'easy',
    label: '🌱 轻松爽玩',
    leadSec: 2.15,
    perfectWin: 0.125,
    greatWin: 0.220,
    goodWin: 0.300,
    missAfter: 0.270,
    goodKeepsCombo: true,
    chart: ELEGANCE_EASY_4K,
  },
  master: {
    id: 'master',
    label: '🔥 大师4键',
    leadSec: 1.72,
    perfectWin: 0.095,
    greatWin: 0.180,
    goodWin: 0.255,
    missAfter: 0.235,
    goodKeepsCombo: false,
    chart: ELEGANCE_MASTER_4K,
  },
};

const COSTUME_PROPS = [
  { id: 'classic', label: '💼 公文包', bowtie: '#E11D48', topHat: false, fishMode: false },
  { id: 'tophat', label: '🎩 爵士帽', bowtie: '#FDE047', topHat: true, fishMode: false },
  { id: 'goldfish', label: '🐟 咸鱼包', bowtie: '#38BDF8', topHat: false, fishMode: true },
];

const ACT_INFO = {
  1: {
    label: '第1幕·雨夜初遇',
    skyTop: '#04091A',
    skyMid: '#0D1B3E',
    leftSpot: [56, 189, 248],
    rightSpot: [253, 224, 71],
  },
  2: {
    label: '第2幕·双人斗舞',
    skyTop: '#070B24',
    skyMid: '#181A4A',
    leftSpot: [168, 85, 247],
    rightSpot: [56, 189, 248],
  },
  3: {
    label: '🔥终章·流金高潮',
    skyTop: '#120924',
    skyMid: '#2D1646',
    leftSpot: [244, 114, 182],
    rightSpot: [253, 224, 71],
  },
};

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

/**
 * Shared 0ms Eager Audio Pre-Decoder stored on `progress._eleganceAudio`.
 * Compensates WebAudio speaker output latency (`outputLatency + baseLatency`).
 */
function ensureEleganceAudio(progress, audio) {
  if (progress._eleganceAudio && progress._eleganceAudio._v2LatencySync) {
    progress._eleganceAudio.preloadAll();
    return progress._eleganceAudio;
  }

  const rawBytes = Object.create(null);
  const buffers = Object.create(null);
  const fetching = Object.create(null);
  const decoding = Object.create(null);
  const htmlPools = Object.create(null);
  const lastPlayedAt = Object.create(null);

  let bgmSource = null;
  let bgmGain = null;
  let bgmStartCtxTime = 0;
  let bgmHtml = null;
  let usingHtmlBgm = false;
  let bgmTargetGain = BGM_GAIN;

  function getAc() {
    return audio?.getContext?.() || null;
  }

  function warmHtmlFallback(key) {
    const srcUrl = ELEGANCE_AUDIO_FILES[key];
    if (typeof Audio === 'undefined' || !srcUrl) return;
    if (key === 'bgm') {
      if (bgmHtml) return;
      try {
        bgmHtml = new Audio(srcUrl);
      } catch (_) {}
      return;
    }
    if (htmlPools[key]) return;
    const list = [];
    for (let i = 0; i < 4; i++) {
      try {
        list.push(new Audio(srcUrl));
      } catch (_) {}
    }
    if (list.length > 0) htmlPools[key] = { list, idx: 0 };
  }

  function decodeKey(key, arr) {
    if (!arr || buffers[key] || decoding[key]) return;
    const ac = getAc();
    if (!ac) return;
    decoding[key] = true;
    ac.decodeAudioData(arr.slice(0))
      .then((buf) => {
        if (buf) buffers[key] = buf;
      })
      .catch(() => {})
      .finally(() => {
        decoding[key] = false;
      });
  }

  function prefetchKey(key) {
    if (buffers[key]) return;
    if (rawBytes[key]) {
      decodeKey(key, rawBytes[key]);
      return;
    }
    if (fetching[key] || typeof fetch !== 'function') return;
    const url = ELEGANCE_AUDIO_FILES[key];
    if (!url) return;
    fetching[key] = true;
    fetch(url)
      .then((res) => (res.ok ? res.arrayBuffer() : null))
      .then((arr) => {
        if (!arr) return;
        rawBytes[key] = arr;
        warmHtmlFallback(key);
        decodeKey(key, arr);
      })
      .catch(() => {})
      .finally(() => {
        fetching[key] = false;
      });
  }

  function preloadAll() {
    for (let i = 0; i < ELEGANCE_AUDIO_KEYS.length; i++) {
      prefetchKey(ELEGANCE_AUDIO_KEYS[i]);
    }
  }

  function playSfx(key, gainValue = 0.42, rate = 1.0, minGapMs = 10) {
    if (!audio || audio.muted || !audio.unlocked) return;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - (lastPlayedAt[key] || 0) < minGapMs) return;
    lastPlayedAt[key] = now;

    const vol = clamp(gainValue, 0, 1.0);
    const clampedRate = clamp(rate, 0.72, 1.45);
    const ac = getAc();

    if (ac) {
      if (ac.state === 'suspended') {
        try { ac.resume(); } catch (_) {}
      }
      const buf = buffers[key];
      if (buf) {
        try {
          const src = ac.createBufferSource();
          const gain = ac.createGain();
          src.buffer = buf;
          src.playbackRate.value = clampedRate;
          gain.gain.value = vol;
          src.connect(gain);
          gain.connect(ac.destination);
          src.start(0);
          return;
        } catch (_) {}
      } else {
        prefetchKey(key);
      }
    }

    warmHtmlFallback(key);
    const pool = htmlPools[key];
    if (!pool || pool.list.length === 0) return;
    const el = pool.list[pool.idx % pool.list.length];
    pool.idx = (pool.idx + 1) % pool.list.length;
    try {
      el.pause();
      el.currentTime = 0;
      el.volume = vol;
      if ('playbackRate' in el) el.playbackRate = clampedRate;
      const p = el.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch (_) {}
  }

  function stopBgm() {
    if (bgmSource) {
      try { bgmSource.stop(); } catch (_) {}
      try { bgmSource.disconnect(); } catch (_) {}
      bgmSource = null;
    }
    if (bgmGain) {
      try { bgmGain.disconnect(); } catch (_) {}
      bgmGain = null;
    }
    if (bgmHtml) {
      try { bgmHtml.pause(); } catch (_) {}
    }
    usingHtmlBgm = false;
  }

  function startBgm(offsetSec = 0) {
    stopBgm();
    if (!audio || !audio.unlocked) return false;
    const safeOffset = clamp(offsetSec, 0, ELEGANCE_DURATION - 0.05);
    const ac = getAc();
    if (ac && buffers.bgm) {
      try {
        if (ac.state === 'suspended') ac.resume();
        const src = ac.createBufferSource();
        const gain = ac.createGain();
        src.buffer = buffers.bgm;
        bgmTargetGain = BGM_GAIN;
        gain.gain.value = audio.muted ? 0 : bgmTargetGain;
        src.connect(gain);
        gain.connect(ac.destination);
        const startOffset = Math.min(safeOffset, Math.max(0, buffers.bgm.duration - 0.02));
        src.start(0, startOffset);
        bgmSource = src;
        bgmGain = gain;
        bgmStartCtxTime = ac.currentTime - startOffset;
        usingHtmlBgm = false;
        return true;
      } catch (_) {}
    }

    warmHtmlFallback('bgm');
    if (bgmHtml) {
      try {
        bgmHtml.loop = false;
        bgmHtml.currentTime = safeOffset;
        bgmHtml.volume = audio.muted ? 0 : BGM_GAIN;
        const p = bgmHtml.play();
        if (p && typeof p.catch === 'function') p.catch(() => {});
        usingHtmlBgm = true;
        return true;
      } catch (_) {}
    }
    prefetchKey('bgm');
    return false;
  }

  function syncMute() {
    const muted = !!(audio && audio.muted);
    if (bgmGain) {
      try { bgmGain.gain.value = muted ? 0 : bgmTargetGain; } catch (_) {}
    }
    if (bgmHtml && usingHtmlBgm) {
      try { bgmHtml.volume = muted ? 0 : BGM_GAIN; } catch (_) {}
    }
  }

  function isBgmReady() {
    return !!buffers.bgm;
  }

  function isBgmActive() {
    if (bgmSource) return true;
    if (usingHtmlBgm && bgmHtml && !bgmHtml.paused) return true;
    return false;
  }

  function getHardwareTime() {
    const ac = getAc();
    if (bgmSource && ac && ac.state === 'running') {
      const outLat = (typeof ac.outputLatency === 'number' ? ac.outputLatency : 0)
        + (typeof ac.baseLatency === 'number' ? ac.baseLatency : 0);
      return Math.max(0, ac.currentTime - bgmStartCtxTime - Math.min(0.12, outLat));
    }
    if (usingHtmlBgm && bgmHtml && !bgmHtml.paused && Number.isFinite(bgmHtml.currentTime)) {
      return bgmHtml.currentTime;
    }
    return -1;
  }

  preloadAll();

  const bank = {
    _v2LatencySync: true,
    preloadAll,
    playSfx,
    startBgm,
    stopBgm,
    syncMute,
    isBgmReady,
    isBgmActive,
    getHardwareTime,
  };
  progress._eleganceAudio = bank;
  return bank;
}

function sampleRealEnergy(sec) {
  const idx = clamp(Math.round(sec * 20), 0, ELEGANCE_ENERGY.length - 1);
  return (ELEGANCE_ENERGY[idx] || 0) / 100;
}

function drawFivePointStar(ctx, cx, cy, outerR, innerR, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = -Math.PI * 0.5 + (i * Math.PI) / 5;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

export function createDetail(progress, bridge) {
  const audio = progress.audio || (progress.audio = createAudio());
  const assets = progress._assets || (progress._assets = createAssetBank());
  assets.getEggy('yellow');
  assets.getHunter('clown');
  assets.getProp('fish');
  const eleganceAudio = ensureEleganceAudio(progress, audio);
  const juice = createJuice();

  let viewW = 390;
  let viewH = 844;
  let layoutReady = false;

  // Difficulty & Costume Props
  let diffKey = progress.eleganceDiff === 'master' ? 'master' : 'easy';
  let propIdx = typeof progress.elegancePropIdx === 'number' ? clamp(progress.elegancePropIdx, 0, 2) : 0;

  // Phase: 'ready' -> 'playing' -> 'over'
  let phase = 'ready';
  let uiTime = 0;
  let songTime = 0;
  let bgmStarted = false;
  let bgmPausedOffset = 0;
  let currentAct = 1;

  // Score, Combo &《节奏大师》FEVER System
  let score = 0;
  let combo = 0;
  let maxCombo = 0;
  let perfectCount = 0;
  let greatCount = 0;
  let goodCount = 0;
  let missCount = 0;
  let feverGauge = 0; // 0..1 (8 hits fills FEVER!)
  let feverTimer = 0; // > 0 => 4X Golden Cyber-Stage FEVER!

  // Center-runway《节奏大师》Judgment Badge & Combo Pop
  let centerJudge = { text: '', sub: '', color: '#FDE047', border: '#FFFBEB', timer: 0, pop: 0 };
  let comboPop = 0;
  let stageBanner = { text: '', color: '#FDE047', timer: 0 };

  // Note states for current chart: 0 = pending, 1 = holding, 2 = hit/done, 3 = missed
  let activeChart = DIFF_PRESETS[diffKey].chart;
  let noteStates = new Uint8Array(activeChart.length);
  let holdTickTimers = new Float32Array(activeChart.length);
  let holdElapsed = new Float32Array(activeChart.length);

  // Per-lane visual & multi-touch state
  const laneFlash = [0, 0, 0, 0];      // 0..1 laser column brightness
  const laneFlashGold = [false, false, false, false];
  const laneKeyPress = [0, 0, 0, 0];   // 0..1 3D piano key depression
  const laneHitPop = [0, 0, 0, 0];     // 0..1 receptor burst scale
  const activePointers = new Map();    // pointerId -> { lane, lastX, startX }

  // Top Stage Choreography State (Clown & Gentleman Eggy)
  let dancerBounce = 0;
  let heroLeanX = 0;
  let heroSpinTimer = 0;
  let glassesGlint = 0;
  let briefcaseAngle = 0;
  let bouquetLift = 0;
  let stageFlash = 0;

  // Rose petals & Cyber-sparks
  const petals = [];
  const rainDrops = Array.from({ length: 18 }, (_, i) => ({
    x: (i * 59) % 390,
    y: (i * 73) % 300,
    len: 10 + (i % 4) * 4,
    spd: 140 + (i % 5) * 28,
  }));

  // UI Hitboxes
  let soundRect = { x: 340, y: 18, w: 36, h: 36 };
  let diffPillRects = [
    { x: 30, y: 80, w: 120, h: 28 },
    { x: 160, y: 80, w: 120, h: 28 },
  ];
  let propPillRects = [
    { x: 20, y: 112, w: 96, h: 25 },
    { x: 124, y: 112, w: 96, h: 25 },
    { x: 228, y: 112, w: 96, h: 25 },
  ];
  let startBtnRect = { x: 75, y: 520, w: 240, h: 56 };
  let resultBtnRect = null;

  function getPreset() {
    return DIFF_PRESETS[diffKey] || DIFF_PRESETS.easy;
  }

  function getHighwayMetrics() {
    const safe = bridge.getSafeRect();
    const cx = viewW * 0.5;
    const headerTop = safe.top + 44;
    const availH = Math.max(400, safe.bottom - headerTop);

    // Compact stage header on top + Tall 3D《节奏大师》Perspective Runway
    const vanishY = Math.round(headerTop + clamp(availH * 0.24, 112, 152));
    const keyPadH = 54;
    const judgeY = Math.round(safe.bottom - keyPadH - 22);
    const keyBottomY = judgeY + keyPadH;

    const botHalfW = Math.min(viewW * 0.455, safe.width * 0.482);
    const topHalfW = botHalfW * (Z_NEAR / Z_FAR);

    return {
      safe,
      cx,
      headerTop,
      vanishY,
      judgeY,
      keyPadH,
      keyBottomY,
      topHalfW,
      botHalfW,
      runwayH: Math.max(200, judgeY - vanishY),
    };
  }

  /**
   * Exact 3D perspective projection from normalized time progress `norm`:
   * - `norm = 0` -> Horizon (`vanishY`, `scale = Z_NEAR / Z_FAR ≈ 0.364`)
   * - `norm = 1` -> Judgment Line (`judgeY`, `scale = 1.0`)
   * - `norm > 1` -> Smoothly passes over the 3D piano keys below `judgeY`
   */
  function projectNorm(norm, m) {
    const clampedNorm = clamp(norm, -0.05, 1.16);
    const z = Math.max(0.72, Z_FAR + (Z_NEAR - Z_FAR) * clampedNorm);
    const invFar = 1 / Z_FAR;
    const invNear = 1 / Z_NEAR;
    const p = ((1 / z) - invFar) / (invNear - invFar);
    const y = m.vanishY + m.runwayH * p;
    const halfW = m.topHalfW + (m.botHalfW - m.topHalfW) * p;
    const scale = halfW / m.botHalfW;
    return { p, y, halfW, scale };
  }

  function laneEdgesAt(lane, proj, m) {
    const leftEdge = m.cx - proj.halfW;
    const laneW = (proj.halfW * 2) / LANE_COUNT;
    const x0 = leftEdge + lane * laneW;
    const x1 = x0 + laneW;
    return { x0, x1, cx: (x0 + x1) * 0.5, w: laneW };
  }

  /**
   * Maps any screen tap/drag `(px, py)` to a continuous lane coordinate `floatLane ∈ [0, 4)`
   * and discrete `lane ∈ {0, 1, 2, 3}` following the 3D trapezoid perspective!
   */
  function pointToLane(px, py, m) {
    const p = clamp((py - m.vanishY) / Math.max(1, m.runwayH), 0.25, 1.12);
    const halfW = m.topHalfW + (m.botHalfW - m.topHalfW) * p;
    const rel = (px - (m.cx - halfW)) / Math.max(1, halfW * 2);
    const floatLane = rel * LANE_COUNT;
    const lane = clamp(Math.floor(floatLane), 0, LANE_COUNT - 1);
    return { lane, floatLane };
  }

  function spawnPetals(cx, cy, count = 8) {
    const cols = ['#FB7185', '#FDE047', '#38BDF8', '#F43F5E', '#FFFBEB'];
    for (let i = 0; i < count; i++) {
      if (petals.length >= 44) petals.shift();
      const ang = -Math.PI * 0.88 + Math.random() * Math.PI * 0.76;
      const spd = 75 + Math.random() * 145;
      petals.push({
        x: cx + (Math.random() - 0.5) * 32,
        y: cy + (Math.random() - 0.5) * 16,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 30,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 7,
        size: 4.5 + Math.random() * 4.5,
        life: 0.75 + Math.random() * 0.45,
        col: cols[i % cols.length],
      });
    }
  }

  function triggerDancerMove(lane, isGold) {
    dancerBounce = 1.0;
    if (isGold) {
      heroSpinTimer = 0.52;
      glassesGlint = 1.0;
      bouquetLift = 1.0;
      stageFlash = 0.75;
      return;
    }
    if (lane === 0) {
      heroLeanX = -13;
      briefcaseAngle = -0.58;
    } else if (lane === 1) {
      heroLeanX = -5;
      glassesGlint = 0.95;
    } else if (lane === 2) {
      heroLeanX = 6;
      bouquetLift = 0.95;
    } else {
      heroLeanX = 13;
      briefcaseAngle = 0.45;
      bouquetLift = 0.75;
    }
  }

  function playHitSound(note, tier) {
    if (note.type === 'slide') {
      eleganceAudio.playSfx('tap_flourish', tier === 'PERFECT' ? 0.46 : 0.36, 1.02, 10);
    } else if (note.type === 'hold') {
      eleganceAudio.playSfx('tap_snap', 0.42, 1.04, 10);
    } else if (note.lane === 0 || note.lane === 3) {
      eleganceAudio.playSfx('tap_snap', tier === 'PERFECT' ? 0.42 : 0.32, 1.0, 10);
    } else {
      eleganceAudio.playSfx('tap_clap', tier === 'PERFECT' ? 0.40 : 0.30, 1.0, 10);
    }
  }

  function showCenterJudge(text, color, border, sub = '') {
    centerJudge = { text, color, border, sub, timer: 0.72, pop: 1.0 };
  }

  function awardHit(noteIdx, tier, m, isHoldTick = false) {
    const note = activeChart[noteIdx];
    const lane = note.lane;
    const preset = getPreset();

    if (tier === 'PERFECT') perfectCount++;
    else if (tier === 'GREAT') greatCount++;
    else goodCount++;

    if (tier !== 'GOOD' || preset.goodKeepsCombo) {
      combo++;
      if (combo > maxCombo) maxCombo = combo;
      comboPop = 1.0;
    } else {
      combo = 0;
    }

    // Fill《节奏大师》FEVER bar (8 hits -> 6.5s Golden Cyber-Stage FEVER!)
    if (feverTimer <= 0) {
      feverGauge = clamp(feverGauge + (isHoldTick ? 0.06 : 0.13), 0, 1);
      if (feverGauge >= 1) {
        feverGauge = 0;
        feverTimer = 6.8;
        stageFlash = 0.9;
        stageBanner = { text: '👑 FEVER ×2 流金爆气开启!', color: '#FDE047', timer: 1.6 };
        eleganceAudio.playSfx('tap_flourish', 0.48, 1.06, 8);
      }
    }

    const feverMult = feverTimer > 0 ? 2 : 1;
    const basePts = isHoldTick ? 160 : (tier === 'PERFECT' ? 320 : (tier === 'GREAT' ? 220 : 140));
    score += (basePts + Math.min(combo, 50) * 12) * feverMult;

    laneFlash[lane] = 1.0;
    laneFlashGold[lane] = note.type === 'slide' || feverTimer > 0;
    laneHitPop[lane] = 1.0;

    const projJ = projectNorm(1.0, m);
    const edge = laneEdgesAt(lane, projJ, m);

    if (!isHoldTick) {
      playHitSound(note, tier);
      triggerDancerMove(lane, note.type === 'slide' || feverTimer > 0);
      juice.ring(edge.cx, m.judgeY, note.type === 'slide' ? 56 : 44, note.type === 'slide' ? '#FDE047' : '#00E5FF');
      juice.burst(
        edge.cx,
        m.judgeY,
        note.type === 'slide' ? 14 : 9,
        note.type === 'slide'
          ? ['#FDE047', '#FFFBEB', '#F59E0B']
          : (note.type === 'hold' ? ['#34D399', '#A7F3D0', '#FDE047'] : ['#00E5FF', '#E0F2FE', '#38BDF8']),
      );
      if (note.type === 'slide' || combo % 8 === 0) {
        spawnPetals(m.cx, m.vanishY - 36, note.type === 'slide' ? 9 : 6);
      }
    } else {
      eleganceAudio.playSfx('tap_brush', 0.28, 1.08, 40);
      juice.burst(edge.cx, m.judgeY, 5, ['#34D399', '#A7F3D0', '#FDE047']);
    }

    if (tier === 'PERFECT') {
      showCenterJudge('PERFECT', '#FDE047', '#FFFBEB', feverTimer > 0 ? 'FEVER ×2' : '');
    } else if (tier === 'GREAT') {
      showCenterJudge('GREAT', '#34D399', '#ECFDF5', '');
    } else {
      showCenterJudge('GOOD', '#38BDF8', '#E0F2FE', '');
    }

    if (note.cue && !isHoldTick) {
      stageBanner = { text: note.cue, color: '#FEF08A', timer: 1.55 };
    }
  }

  function resetShow(autoStart = false) {
    eleganceAudio.stopBgm();
    activeChart = getPreset().chart;
    noteStates = new Uint8Array(activeChart.length);
    holdTickTimers = new Float32Array(activeChart.length);
    holdElapsed = new Float32Array(activeChart.length);

    songTime = 0;
    bgmStarted = false;
    bgmPausedOffset = 0;
    currentAct = 1;
    score = 0;
    combo = 0;
    maxCombo = 0;
    perfectCount = 0;
    greatCount = 0;
    goodCount = 0;
    missCount = 0;
    feverGauge = 0;
    feverTimer = 0;

    centerJudge = { text: '', sub: '', color: '#FDE047', border: '#FFFBEB', timer: 0, pop: 0 };
    comboPop = 0;
    stageBanner = { text: '🎹 音符落到发光线 点对应琴键!', color: '#FEF08A', timer: 2.0 };
    activePointers.clear();
    petals.length = 0;
    for (let k = 0; k < LANE_COUNT; k++) {
      laneFlash[k] = 0;
      laneKeyPress[k] = 0;
      laneHitPop[k] = 0;
    }

    if (autoStart && audio.unlocked) {
      phase = 'playing';
      bgmStarted = eleganceAudio.startBgm(0);
    } else {
      phase = 'ready';
    }
  }

  // Carry over Feed warmup score bonus if user just tried Feed!
  if (progress.feedTaps > 0 && !progress._eleganceBonusApplied) {
    progress._eleganceBonusApplied = true;
  }

  function isLaneCurrentlyHeld(lane) {
    for (const info of activePointers.values()) {
      if (info.lane === lane) return true;
    }
    return false;
  }

  /**
   * Attempts to hit the best note in `targetLane` (or adjacent lane via Smart Neighbor-Lane Magnet!).
   * `isSwipe` = true when triggered by sliding thumb across lanes (`pointermove`).
   */
  function tryHitLane(targetLane, floatLane, isSwipe, m) {
    const preset = getPreset();
    const maxWin = isSwipe ? preset.greatWin : preset.goodWin;

    let bestIdx = -1;
    let bestAbs = Infinity;

    // 1. Primary search in `targetLane`
    for (let i = 0; i < activeChart.length; i++) {
      if (noteStates[i] !== 0) continue;
      const n = activeChart[i];
      if (n.lane !== targetLane) continue;
      // On swipe-across, trigger 'slide' bricks + imminent 'tap'/'hold' bricks right inside the sweet spot!
      const allowOnSwipe = n.type === 'slide' || Math.abs(n.time - songTime) <= preset.perfectWin * 1.15;
      if (isSwipe && !allowOnSwipe) continue;
      const diff = Math.abs(n.time - songTime);
      if (diff <= maxWin && diff < bestAbs) {
        bestAbs = diff;
        bestIdx = i;
      }
    }

    // 2. Smart Neighbor-Lane Forgiveness Magnet (only on direct tap when tapped lane had NO note!)
    if (bestIdx < 0 && !isSwipe) {
      for (let i = 0; i < activeChart.length; i++) {
        if (noteStates[i] !== 0) continue;
        const n = activeChart[i];
        if (Math.abs(n.lane - targetLane) !== 1) continue;
        // Check finger proximity to that adjacent lane center (<= 1.35 lanes away)
        const laneCenter = n.lane + 0.5;
        if (Math.abs(floatLane - laneCenter) > 1.32) continue;
        const diff = Math.abs(n.time - songTime);
        if (diff <= preset.greatWin && diff < bestAbs) {
          bestAbs = diff;
          bestIdx = i;
        }
      }
    }

    if (bestIdx < 0) {
      // Tactile empty-key feedback without punishing combo!
      if (!isSwipe) {
        laneFlash[targetLane] = 0.55;
        laneFlashGold[targetLane] = feverTimer > 0;
        eleganceAudio.playSfx('tap_brush', 0.16, 1.0 + targetLane * 0.04, 25);
      }
      return false;
    }

    const hitNote = activeChart[bestIdx];
    let tier = 'GOOD';
    // Slide bricks hit via swipe or within greatWin feel effortless -> award PERFECT generously!
    if (bestAbs <= preset.perfectWin || (hitNote.type === 'slide' && bestAbs <= preset.greatWin)) {
      tier = 'PERFECT';
    } else if (bestAbs <= preset.greatWin) {
      tier = 'GREAT';
    }

    if (hitNote.type === 'hold' && hitNote.dur > 0) {
      noteStates[bestIdx] = 1; // holding!
      holdElapsed[bestIdx] = 0;
      holdTickTimers[bestIdx] = 0;
      awardHit(bestIdx, tier, m, false);
    } else {
      noteStates[bestIdx] = 2; // completed!
      awardHit(bestIdx, tier, m, false);
    }
    return true;
  }

  function layout(w, h) {
    viewW = w;
    viewH = h;
    layoutReady = true;
    const m = getHighwayMetrics();
    const { safe, cx } = m;

    // Ready-screen difficulty pills & costume pills sit cleanly on upper runway below dancers!
    const diffY = m.vanishY + 14;
    const diffW = 116;
    diffPillRects = [
      { x: Math.round(cx - diffW - 6), y: diffY, w: diffW, h: 28 },
      { x: Math.round(cx + 6), y: diffY, w: diffW, h: 28 },
    ];

    const propY = diffY + 34;
    const propGap = 6;
    const propW = Math.min(98, Math.floor((safe.width - 16 - propGap * 2) / 3));
    const totalPropW = propW * 3 + propGap * 2;
    const propStartX = Math.round(cx - totalPropW * 0.5);
    propPillRects = COSTUME_PROPS.map((_, idx) => ({
      x: propStartX + idx * (propW + propGap),
      y: propY,
      w: propW,
      h: 25,
    }));

    const btnW = Math.min(256, safe.width - 36);
    startBtnRect = {
      x: Math.round(cx - btnW * 0.5),
      y: Math.round(m.vanishY + m.runwayH * 0.54 - 26),
      w: btnW,
      h: 54,
    };
  }

  function pointer(type, pt) {
    if (!layoutReady) layout(viewW, viewH);
    const m = getHighwayMetrics();

    if (type === 'pointerdown') {
      audio.unlock();
      eleganceAudio.preloadAll();

      // Sound mute button
      if (hitRect(pt, soundRect)) {
        audio.toggleMute();
        eleganceAudio.syncMute();
        return;
      }

      if (phase === 'over') {
        if (resultBtnRect && hitRect(pt, resultBtnRect)) {
          eleganceAudio.playSfx('tap_flourish', 0.45, 1.0, 10);
          resetShow(true);
        }
        return;
      }

      if (phase === 'ready') {
        for (let i = 0; i < 2; i++) {
          if (hitRect(pt, diffPillRects[i])) {
            diffKey = i === 0 ? 'easy' : 'master';
            progress.eleganceDiff = diffKey;
            eleganceAudio.playSfx('tap_snap', 0.40, 1.05, 10);
            resetShow(false);
            return;
          }
        }
        for (let i = 0; i < COSTUME_PROPS.length; i++) {
          if (hitRect(pt, propPillRects[i])) {
            propIdx = i;
            progress.elegancePropIdx = i;
            eleganceAudio.playSfx('tap_clap', 0.40, 1.06, 10);
            triggerDancerMove(i, true);
            return;
          }
        }
        // Tapping anywhere else on Ready screen immediately starts the《节奏大师》show!
        eleganceAudio.playSfx('tap_flourish', 0.45, 1.0, 10);
        resetShow(true);
        return;
      }

      // `phase === 'playing'`
      const { lane, floatLane } = pointToLane(pt.x, pt.y, m);
      activePointers.set(pt.id ?? 0, { lane, lastX: pt.x, startX: pt.x });
      laneKeyPress[lane] = 1.0;
      tryHitLane(lane, floatLane, false, m);
      return;
    }

    if (type === 'pointermove') {
      if (phase !== 'playing') return;
      const pid = pt.id ?? 0;
      const info = activePointers.get(pid);
      if (!info) return;

      const { lane, floatLane } = pointToLane(pt.x, pt.y, m);
      const dx = pt.x - info.lastX;
      info.lastX = pt.x;

      if (lane !== info.lane) {
        info.lane = lane;
        laneKeyPress[lane] = 1.0;
        laneFlash[lane] = Math.max(laneFlash[lane], 0.72);
        laneFlashGold[lane] = true;
        // Classic《节奏大师》Key-Sweep! Sliding into a lane triggers its note immediately!
        tryHitLane(lane, floatLane, true, m);
      } else if (Math.abs(dx) >= 14) {
        // Intra-lane directional flick also triggers a 'slide' note in the current lane!
        tryHitLane(lane, floatLane, true, m);
      }
      return;
    }

    if (type === 'pointerup' || type === 'pointercancel') {
      activePointers.delete(pt.id ?? 0);
    }
  }

  function update(dt) {
    uiTime += dt;
    juice.update(dt);

    // Decay visual springs
    dancerBounce = Math.max(0, dancerBounce - dt * 3.4);
    heroLeanX *= Math.pow(0.06, dt);
    if (heroSpinTimer > 0) heroSpinTimer = Math.max(0, heroSpinTimer - dt);
    glassesGlint = Math.max(0, glassesGlint - dt * 2.4);
    briefcaseAngle *= Math.pow(0.05, dt);
    bouquetLift = Math.max(0, bouquetLift - dt * 2.6);
    stageFlash = Math.max(0, stageFlash - dt * 2.8);
    comboPop = Math.max(0, comboPop - dt * 4.5);

    if (centerJudge.timer > 0) {
      centerJudge.timer = Math.max(0, centerJudge.timer - dt);
      centerJudge.pop = Math.max(0, centerJudge.pop - dt * 5.2);
    }
    if (stageBanner.timer > 0) {
      stageBanner.timer = Math.max(0, stageBanner.timer - dt);
    }

    for (let k = 0; k < LANE_COUNT; k++) {
      const held = isLaneCurrentlyHeld(k);
      laneFlash[k] = held ? Math.max(laneFlash[k], 0.45) : Math.max(0, laneFlash[k] - dt * 4.2);
      laneKeyPress[k] = held ? 1.0 : Math.max(0, laneKeyPress[k] - dt * 6.5);
      laneHitPop[k] = Math.max(0, laneHitPop[k] - dt * 5.0);
    }

    for (let i = 0; i < rainDrops.length; i++) {
      const r = rainDrops[i];
      r.y += r.spd * dt;
      r.x -= 18 * dt;
      if (r.y > 260) {
        r.y = -15;
        r.x = Math.random() * (viewW + 40);
      }
    }

    for (let i = petals.length - 1; i >= 0; i--) {
      const p = petals[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 170 * dt;
      p.rot += p.vrot * dt;
      p.life -= dt;
      if (p.life <= 0) petals.splice(i, 1);
    }

    if (phase !== 'playing') return;

    // Retry BGM start once buffer finishes decoding if needed
    if (!bgmStarted && audio.unlocked && eleganceAudio.isBgmReady()) {
      bgmStarted = eleganceAudio.startBgm(songTime);
    }

    const hwT = eleganceAudio.getHardwareTime();
    if (hwT >= 0 && eleganceAudio.isBgmActive()) {
      // Smooth clock lock to hardware speaker playback
      const drift = hwT - songTime;
      if (Math.abs(drift) > 0.12) songTime = hwT;
      else songTime += dt + drift * 0.25;
    } else {
      songTime += dt;
    }

    if (feverTimer > 0) {
      feverTimer = Math.max(0, feverTimer - dt);
    }

    if (songTime >= 24.85) currentAct = 3;
    else if (songTime >= 11.75) currentAct = 2;
    else currentAct = 1;

    const m = getHighwayMetrics();
    const preset = getPreset();

    // Update active holds & detect misses
    for (let i = 0; i < activeChart.length; i++) {
      const st = noteStates[i];
      const n = activeChart[i];

      if (st === 1) {
        // Currently holding green ribbon!
        const endT = n.time + n.dur;
        const laneHeld = isLaneCurrentlyHeld(n.lane);
        if (laneHeld) {
          holdElapsed[i] += dt;
          holdTickTimers[i] += dt;
          laneFlash[n.lane] = 0.88;
          laneFlashGold[n.lane] = false;
          if (holdTickTimers[i] >= 0.24 && songTime < endT - 0.05) {
            holdTickTimers[i] -= 0.24;
            awardHit(i, 'PERFECT', m, true);
          }
        }
        if (songTime >= endT - 0.04) {
          noteStates[i] = 2;
          awardHit(i, 'PERFECT', m, false);
        } else if (!laneHeld) {
          // Ultra-forgiving green bar release: >= 52% held or within 0.28s of end -> auto PERFECT!
          if (holdElapsed[i] >= n.dur * 0.52 || endT - songTime <= 0.28) {
            noteStates[i] = 2;
            awardHit(i, 'PERFECT', m, false);
          } else if (songTime - n.time > 0.26) {
            noteStates[i] = 2; // Release early without harsh MISS penalty
          }
        }
      } else if (st === 0) {
        // Auto-catch hold or slide if thumb is already resting/sliding in that lane right on beat!
        if ((n.type === 'slide' || n.type === 'hold') && Math.abs(songTime - n.time) <= preset.perfectWin * 0.85) {
          if (isLaneCurrentlyHeld(n.lane)) {
            if (n.type === 'hold' && n.dur > 0) {
              noteStates[i] = 1;
              holdElapsed[i] = 0;
              holdTickTimers[i] = 0;
            } else {
              noteStates[i] = 2;
            }
            awardHit(i, 'PERFECT', m, false);
            continue;
          }
        }

        if (songTime - n.time > preset.missAfter) {
          noteStates[i] = 3;
          missCount++;
          combo = 0;
          showCenterJudge('MISS', '#94A3B8', '#475569', '');
        }
      }
    }

    if (songTime >= ELEGANCE_DURATION) {
      phase = 'over';
      eleganceAudio.stopBgm();
      progress.bestEleganceScore = Math.max(progress.bestEleganceScore || 0, score);
      eleganceAudio.playSfx('tap_flourish', 0.5, 1.0, 10);
    }
  }

  // ==================== DRAWING: STAGE HEADER + 《节奏大师》3D 4K HIGHWAY ====================

  function drawRoseBouquet(ctx, x, y, angle, scale = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(scale, scale);
    ctx.fillStyle = '#FDF2F8';
    ctx.beginPath();
    ctx.moveTo(0, 15);
    ctx.lineTo(-11, -4);
    ctx.lineTo(11, -4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#F472B6';
    ctx.beginPath();
    ctx.moveTo(0, 15);
    ctx.lineTo(-7, -2);
    ctx.lineTo(7, -2);
    ctx.closePath();
    ctx.fill();
    const roses = [[-5, -6, '#E11D48'], [5, -6, '#FB7185'], [0, -10, '#F43F5E']];
    for (let i = 0; i < roses.length; i++) {
      ctx.fillStyle = roses[i][2];
      ctx.beginPath();
      ctx.arc(roses[i][0], roses[i][1], 4.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawBriefcase(ctx, x, y, angle, scale = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(scale, scale);
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, -9, 4.5, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = '#1E293B';
    roundRectPath(ctx, -12, -8, 24, 17, 3.5);
    ctx.fill();
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#FDE047';
    ctx.fillRect(-3, -1, 6, 3.5);
    ctx.restore();
  }

  function drawSunglassesAndProp(ctx, hx, hy, r, prop, glint) {
    const gw = r * 0.48;
    const gh = r * 0.27;
    const gap = r * 0.11;
    const gy = hy - r * 0.08;

    ctx.save();
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(hx - gap, gy);
    ctx.lineTo(hx + gap, gy);
    ctx.stroke();

    for (let s = -1; s <= 1; s += 2) {
      const lx = s < 0 ? hx - gap - gw : hx + gap;
      ctx.fillStyle = '#090D16';
      roundRectPath(ctx, lx, gy - gh * 0.5, gw, gh, 3.5);
      ctx.fill();
      ctx.strokeStyle = glint > 0.2 ? '#FFFBEB' : '#FACC15';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = `rgba(255, 255, 255, ${0.32 + glint * 0.55})`;
      ctx.beginPath();
      ctx.moveTo(lx + 3, gy + gh * 0.3);
      ctx.lineTo(lx + gw * 0.48, gy - gh * 0.35);
      ctx.lineTo(lx + gw * 0.72, gy - gh * 0.35);
      ctx.lineTo(lx + 7, gy + gh * 0.3);
      ctx.closePath();
      ctx.fill();
    }

    // Gentleman Bowtie
    const by = hy + r * 0.34;
    ctx.fillStyle = prop.bowtie;
    ctx.beginPath();
    ctx.moveTo(hx, by);
    ctx.lineTo(hx - 8, by - 5);
    ctx.lineTo(hx - 8, by + 5);
    ctx.closePath();
    ctx.moveTo(hx, by);
    ctx.lineTo(hx + 8, by - 5);
    ctx.lineTo(hx + 8, by + 5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.arc(hx, by, 2.5, 0, Math.PI * 2);
    ctx.fill();

    if (prop.topHat) {
      const ty = hy - r * 0.78;
      ctx.fillStyle = '#0F172A';
      roundRectPath(ctx, hx - r * 0.56, ty, r * 1.12, 5.5, 2.5);
      ctx.fill();
      roundRectPath(ctx, hx - r * 0.36, ty - 19, r * 0.72, 20, 3);
      ctx.fill();
      ctx.fillStyle = '#FDE047';
      ctx.fillRect(hx - r * 0.36, ty - 5.5, r * 0.72, 4);
    }
    ctx.restore();
  }

  function drawStageBackdropAndDancers(ctx, w, h, m, energy, beatFloat) {
    const actCfg = ACT_INFO[currentAct] || ACT_INFO[1];
    const isFever = feverTimer > 0;

    // 1. Deep Cyber-Stage Night Sky
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, actCfg.skyTop);
    sky.addColorStop(0.38, isFever ? '#2A1748' : actCfg.skyMid);
    sky.addColorStop(1, '#030714');
    ctx.fillStyle = '#04091A';
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Subtle rain streaks in the upper stage sky
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.14)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    for (let i = 0; i < rainDrops.length; i++) {
      const r = rainDrops[i];
      if (r.y > m.vanishY) continue;
      ctx.moveTo(r.x, r.y);
      ctx.lineTo(r.x - 3, r.y + r.len);
    }
    ctx.stroke();

    // 2. Twin Spotlights converging onto the Stage Horizon right above the 4K Highway!
    const stageFloorY = m.vanishY - 2;
    const clownX = m.cx - Math.min(76, w * 0.20);
    const heroX = m.cx + Math.min(68, w * 0.18);
    const spotAlpha = 0.18 + energy * 0.20 + (isFever ? 0.12 : 0);

    const [lr, lg, lb] = actCfg.leftSpot;
    const leftCone = ctx.createLinearGradient(clownX, m.safe.top, clownX, stageFloorY);
    leftCone.addColorStop(0, `rgba(${lr}, ${lg}, ${lb}, ${spotAlpha})`);
    leftCone.addColorStop(1, `rgba(${lr}, ${lg}, ${lb}, 0.03)`);
    ctx.beginPath();
    ctx.moveTo(clownX - 18, m.safe.top);
    ctx.lineTo(clownX + 18, m.safe.top);
    ctx.lineTo(clownX + 62, stageFloorY);
    ctx.lineTo(clownX - 62, stageFloorY);
    ctx.closePath();
    fillWithGradient(ctx, leftCone);

    const [rr, rg, rb] = actCfg.rightSpot;
    const rightCone = ctx.createLinearGradient(heroX, m.safe.top, heroX, stageFloorY);
    rightCone.addColorStop(0, `rgba(${rr}, ${rg}, ${rb}, ${spotAlpha + 0.05})`);
    rightCone.addColorStop(1, `rgba(${rr}, ${rg}, ${rb}, 0.04)`);
    ctx.beginPath();
    ctx.moveTo(heroX - 20, m.safe.top);
    ctx.lineTo(heroX + 20, m.safe.top);
    ctx.lineTo(heroX + 68, stageFloorY);
    ctx.lineTo(heroX - 68, stageFloorY);
    ctx.closePath();
    fillWithGradient(ctx, rightCone);

    // Horizon Neon Equalizer Bars behind dancers (reacting to real 20Hz song energy!)
    const eqCount = 16;
    const eqSpan = m.topHalfW * 2.5;
    const eqStep = eqSpan / eqCount;
    const eqStartX = m.cx - eqSpan * 0.5;
    for (let i = 0; i < eqCount; i++) {
      const wave = Math.abs(Math.sin(beatFloat * Math.PI + i * 0.55));
      const barH = 8 + (energy * 32 + wave * 16) * (isFever ? 1.35 : 1.0);
      ctx.fillStyle = isFever
        ? `rgba(253, 224, 71, ${0.22 + wave * 0.25})`
        : `rgba(56, 189, 248, ${0.18 + wave * 0.22})`;
      ctx.fillRect(eqStartX + i * eqStep + 1, stageFloorY - barH, Math.max(3, eqStep - 3), barH);
    }

    // 3. Left Dancer: Phantom Clown (`hunters.clown`) + Rose Bouquet
    const beatBob = Math.abs(Math.sin(beatFloat * Math.PI)) * 5 + dancerBounce * 6;
    const clownImg = assets.getHunter('clown');
    const clownH = clamp(m.vanishY - m.headerTop - 16, 72, 102);
    const cy = stageFloorY - clownH * 0.48 - beatBob * 0.85;
    const cxPos = clownX - heroLeanX * 0.45;
    drawSprite(ctx, clownImg, cxPos, cy, clownH * 0.92, clownH, {
      rot: Math.sin(beatFloat * Math.PI) * 0.06,
    });
    drawRoseBouquet(ctx, cxPos + clownH * 0.28, cy + clownH * 0.05, 0.24, 0.76);

    // 4. Right Lead Star: Sunglasses Gentleman Yellow Eggy (`eggies.yellow`)!
    const prop = COSTUME_PROPS[propIdx] || COSTUME_PROPS[0];
    const eggyImg = assets.getEggy('yellow');
    const eggySize = clamp(clownH * 0.86, 66, 90);
    const spinSpin = heroSpinTimer > 0 ? Math.sin((1 - heroSpinTimer / 0.52) * Math.PI * 2) * 0.22 : 0;
    const hx = heroX + heroLeanX;
    const hy = stageFloorY - eggySize * 0.48 - beatBob;

    drawSprite(ctx, eggyImg, hx, hy, eggySize, eggySize, {
      rot: spinSpin + heroLeanX * 0.012,
      scaleX: 1 + dancerBounce * 0.06,
      scaleY: 1 - dancerBounce * 0.04,
    });
    drawSunglassesAndProp(ctx, hx, hy, eggySize * 0.44, prop, glassesGlint);

    if (prop.fishMode) {
      const fishImg = assets.getProp('fish');
      drawSprite(ctx, fishImg, hx - eggySize * 0.46, hy + 6, 36, 36, { rot: -0.5 + briefcaseAngle });
    } else {
      drawBriefcase(ctx, hx - eggySize * 0.46, hy + 8, -0.15 + briefcaseAngle, 0.82);
    }
    drawRoseBouquet(ctx, hx + eggySize * 0.46, hy + 3 - bouquetLift * 8, 0.25 + bouquetLift * 0.25, 0.82);
  }

  function drawRhythmMasterHighway(ctx, m, energy, beatFloat, clockT) {
    const isFever = feverTimer > 0;
    const preset = getPreset();
    const projTop = projectNorm(0, m);
    const projBot = projectNorm(1, m);
    const pEndLinear = (m.keyBottomY - m.vanishY) / Math.max(1, m.runwayH);
    const endHalfW = m.topHalfW + (m.botHalfW - m.topHalfW) * pEndLinear;
    const projEnd = { p: pEndLinear, y: m.keyBottomY, halfW: endHalfW, scale: endHalfW / m.botHalfW };

    const topL = m.cx - projTop.halfW;
    const topR = m.cx + projTop.halfW;
    const botL = m.cx - projBot.halfW;
    const botR = m.cx + projBot.halfW;
    const endL = m.cx - projEnd.halfW;
    const endR = m.cx + projEnd.halfW;

    ctx.save();

    // 1. Outer Neon Glow Wings around the 3D Trapezoid Highway
    const railColor = isFever ? '#FDE047' : '#00E5FF';
    const railGlow = isFever ? 'rgba(253, 224, 71, 0.26)' : 'rgba(0, 229, 255, 0.22)';
    ctx.strokeStyle = railGlow;
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(topL - 3, m.vanishY);
    ctx.lineTo(endL - 5, projEnd.y);
    ctx.moveTo(topR + 3, m.vanishY);
    ctx.lineTo(endR + 5, projEnd.y);
    ctx.stroke();

    // 2. Main 3D Perspective Sapphire-Glass Highway Deck
    const deckGrad = ctx.createLinearGradient(0, m.vanishY, 0, projEnd.y);
    deckGrad.addColorStop(0, 'rgba(7, 16, 38, 0.92)');
    deckGrad.addColorStop(0.55, isFever ? 'rgba(28, 22, 58, 0.95)' : 'rgba(9, 25, 56, 0.95)');
    deckGrad.addColorStop(1, 'rgba(5, 13, 32, 0.98)');
    ctx.beginPath();
    ctx.moveTo(topL, m.vanishY);
    ctx.lineTo(topR, m.vanishY);
    ctx.lineTo(endR, projEnd.y);
    ctx.lineTo(endL, projEnd.y);
    ctx.closePath();
    fillWithGradient(ctx, deckGrad);

    // Alternating subtle lane shading + Active Key-Press Laser Columns (`按键激光光柱`)!
    for (let k = 0; k < LANE_COUNT; k++) {
      const eTop = laneEdgesAt(k, projTop, m);
      const eBot = laneEdgesAt(k, projBot, m);

      if (k % 2 === 1) {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.045)';
        ctx.beginPath();
        ctx.moveTo(eTop.x0, m.vanishY);
        ctx.lineTo(eTop.x1, m.vanishY);
        ctx.lineTo(eBot.x1, m.judgeY);
        ctx.lineTo(eBot.x0, m.judgeY);
        ctx.closePath();
        ctx.fill();
      }

      if (laneFlash[k] > 0.01) {
        const a = laneFlash[k];
        const gold = laneFlashGold[k] || isFever;
        const beamGrad = ctx.createLinearGradient(0, m.judgeY, 0, m.vanishY);
        beamGrad.addColorStop(0, gold ? `rgba(253, 224, 71, ${a * 0.52})` : `rgba(0, 229, 255, ${a * 0.48})`);
        beamGrad.addColorStop(0.55, gold ? `rgba(251, 191, 36, ${a * 0.20})` : `rgba(56, 189, 248, ${a * 0.18})`);
        beamGrad.addColorStop(1, 'rgba(0, 229, 255, 0)');
        ctx.beginPath();
        ctx.moveTo(eTop.x0, m.vanishY);
        ctx.lineTo(eTop.x1, m.vanishY);
        ctx.lineTo(eBot.x1, m.judgeY);
        ctx.lineTo(eBot.x0, m.judgeY);
        ctx.closePath();
        fillWithGradient(ctx, beamGrad);
      }
    }

    // 3. Scrolling Perspective Horizontal Beat Grid Lines (`3D透视节拍线`)
    const firstBeat = Math.max(0, Math.floor((clockT - ELEGANCE_PHASE_T0) / ELEGANCE_BEAT_SEC));
    const lastBeat = Math.ceil((clockT + preset.leadSec - ELEGANCE_PHASE_T0) / ELEGANCE_BEAT_SEC);
    for (let b = firstBeat; b <= lastBeat; b++) {
      const bt = ELEGANCE_PHASE_T0 + b * ELEGANCE_BEAT_SEC;
      const norm = 1 - (bt - clockT) / preset.leadSec;
      if (norm < 0.02 || norm > 1.02) continue;
      const pr = projectNorm(norm, m);
      const isBar = b % 2 === 0;
      ctx.strokeStyle = isBar
        ? (isFever ? 'rgba(253, 224, 71, 0.30)' : 'rgba(125, 211, 252, 0.26)')
        : 'rgba(148, 163, 184, 0.11)';
      ctx.lineWidth = isBar ? 1.6 : 1.0;
      ctx.beginPath();
      ctx.moveTo(m.cx - pr.halfW, pr.y);
      ctx.lineTo(m.cx + pr.halfW, pr.y);
      ctx.stroke();
    }

    // 4. Inner Cyan Lane Divider Beams (3 perspective lines) + Metallic Outer Rails
    for (let d = 1; d < LANE_COUNT; d++) {
      const frac = d / LANE_COUNT;
      const tx = lerp(topL, topR, frac);
      const bx = lerp(endL, endR, frac);
      ctx.strokeStyle = isFever ? 'rgba(253, 224, 71, 0.36)' : 'rgba(56, 189, 248, 0.38)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(tx, m.vanishY);
      ctx.lineTo(bx, projEnd.y);
      ctx.stroke();
    }

    // Horizon glowing portal bar at `vanishY`
    ctx.strokeStyle = railColor;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(topL - 2, m.vanishY);
    ctx.lineTo(topR + 2, m.vanishY);
    ctx.stroke();

    // Bold Metallic Outer Side Rails
    ctx.strokeStyle = railColor;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(topL, m.vanishY);
    ctx.lineTo(endL, projEnd.y);
    ctx.moveTo(topR, m.vanishY);
    ctx.lineTo(endR, projEnd.y);
    ctx.stroke();

    // 5. 4 Chunky 3D Synth-Piano Key Pads below `judgeY` (`底部四键立体琴键底座`)
    for (let k = 0; k < LANE_COUNT; k++) {
      const eJ = laneEdgesAt(k, projBot, m);
      const eEnd = laneEdgesAt(k, projEnd, m);
      const press = laneKeyPress[k];
      const pressShift = press * 3.5;

      const padGrad = ctx.createLinearGradient(0, m.judgeY, 0, projEnd.y);
      if (press > 0.25) {
        padGrad.addColorStop(0, isFever ? '#FEF08A' : '#67E8F9');
        padGrad.addColorStop(0.5, isFever ? '#F59E0B' : '#0284C7');
        padGrad.addColorStop(1, '#0F172A');
      } else {
        padGrad.addColorStop(0, '#162B56');
        padGrad.addColorStop(0.55, '#0C1938');
        padGrad.addColorStop(1, '#060D20');
      }

      ctx.beginPath();
      ctx.moveTo(eJ.x0 + 2, m.judgeY + 8 + pressShift);
      ctx.lineTo(eJ.x1 - 2, m.judgeY + 8 + pressShift);
      ctx.lineTo(eEnd.x1 - 3, projEnd.y - 2 + pressShift);
      ctx.lineTo(eEnd.x0 + 3, projEnd.y - 2 + pressShift);
      ctx.closePath();
      fillWithGradient(ctx, padGrad);

      ctx.strokeStyle = press > 0.25 ? '#FFFFFF' : (isFever ? 'rgba(253, 224, 71, 0.55)' : 'rgba(56, 189, 248, 0.50)');
      ctx.lineWidth = press > 0.25 ? 2.2 : 1.4;
      ctx.stroke();

      // Crystal key diamond emblem on each key cap
      const keyCy = (m.judgeY + 10 + projEnd.y) * 0.5 + pressShift;
      const keyCx = (eJ.cx + eEnd.cx) * 0.5;
      ctx.fillStyle = press > 0.25 ? '#FFFBEB' : 'rgba(125, 211, 252, 0.45)';
      ctx.beginPath();
      ctx.moveTo(keyCx, keyCy - 6);
      ctx.lineTo(keyCx + 8, keyCy);
      ctx.lineTo(keyCx, keyCy + 6);
      ctx.lineTo(keyCx - 8, keyCy);
      ctx.closePath();
      ctx.fill();
    }

    // 6. Glowing Horizontal《节奏大师》Judgment Line & 4 Target Receptor Slots at `judgeY`!
    // Pre-detect which lanes have an approaching note within 0.35s so the target slot pre-glows!
    const imminentLane = [false, false, false, false];
    if (phase === 'playing') {
      for (let i = 0; i < activeChart.length; i++) {
        if (noteStates[i] !== 0) continue;
        const dtNote = activeChart[i].time - songTime;
        if (dtNote >= -0.08 && dtNote <= 0.36) {
          imminentLane[activeChart[i].lane] = true;
        }
      }
    }

    // Neon horizontal laser bar across `judgeY`
    ctx.strokeStyle = isFever ? 'rgba(253, 224, 71, 0.55)' : 'rgba(0, 229, 255, 0.55)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(botL - 2, m.judgeY);
    ctx.lineTo(botR + 2, m.judgeY);
    ctx.stroke();

    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(botL, m.judgeY);
    ctx.lineTo(botR, m.judgeY);
    ctx.stroke();

    for (let k = 0; k < LANE_COUNT; k++) {
      const eJ = laneEdgesAt(k, projBot, m);
      const pop = laneHitPop[k];
      const slotW = eJ.w * (0.84 + pop * 0.08);
      const slotH = 18 + pop * 5;

      ctx.save();
      ctx.translate(eJ.cx, m.judgeY);
      if (imminentLane[k] || pop > 0.1) {
        ctx.fillStyle = isFever ? 'rgba(253, 224, 71, 0.30)' : 'rgba(0, 229, 255, 0.30)';
        roundRectPath(ctx, -slotW * 0.5 - 4, -slotH * 0.5 - 4, slotW + 8, slotH + 8, 8);
        ctx.fill();
      }

      ctx.fillStyle = 'rgba(8, 20, 46, 0.88)';
      roundRectPath(ctx, -slotW * 0.5, -slotH * 0.5, slotW, slotH, 6);
      ctx.fill();

      ctx.strokeStyle = (pop > 0.15 || imminentLane[k])
        ? '#FFFBEB'
        : (isFever ? '#FDE047' : '#00E5FF');
      ctx.lineWidth = (pop > 0.15 || imminentLane[k]) ? 2.6 : 1.8;
      ctx.stroke();
      ctx.restore();
    }

    // 7. Falling 3D Perspective《节奏大师》Note Bricks & Hold Ribbons!
    if (phase === 'ready') {
      // Static enticing preview of the 3 classic《节奏大师》bricks on the 3D runway!
      drawHoldRibbon3D(ctx, 2, 0.36, 0.66, false, m);
      drawNoteBrick3D(ctx, 2, 0.66, 'hold', '', false, m);
      drawNoteBrick3D(ctx, 1, 0.84, 'tap', '', true, m);
      drawNoteBrick3D(ctx, 3, 0.52, 'slide', 'right', false, m);
      ctx.restore();
      return;
    }

    // Draw far-to-near (ascending `norm`) so foreground bricks cleanly overlap background bricks!
    // Pass A: Green Hold Ribbons first
    for (let i = 0; i < activeChart.length; i++) {
      const st = noteStates[i];
      if (st === 2 || st === 3) continue;
      const n = activeChart[i];
      if (n.type !== 'hold' || !(n.dur > 0)) continue;

      const headNormRaw = 1 - (n.time - songTime) / preset.leadSec;
      const tailNormRaw = 1 - (n.time + n.dur - songTime) / preset.leadSec;
      if (headNormRaw < 0 || tailNormRaw > 1.12) continue;

      const headNorm = st === 1 ? 1.0 : clamp(headNormRaw, 0, 1.12);
      const tailNorm = clamp(tailNormRaw, 0, 1.0);
      if (headNorm > tailNorm + 0.01) {
        drawHoldRibbon3D(ctx, n.lane, tailNorm, headNorm, st === 1, m);
      }
    }

    // Pass B: Note Head Bricks (far -> near: reverse iterate or sort by time descending)
    for (let i = activeChart.length - 1; i >= 0; i--) {
      const st = noteStates[i];
      if (st === 2 || st === 3) continue;
      const n = activeChart[i];
      const rawNorm = 1 - (n.time - songTime) / preset.leadSec;
      if (st !== 1 && (rawNorm < 0.01 || rawNorm > 1.13)) continue;

      const drawNorm = st === 1 ? 1.0 : rawNorm;
      const inSweet = st === 1 || Math.abs(n.time - songTime) <= preset.perfectWin;
      drawNoteBrick3D(ctx, n.lane, drawNorm, n.type, n.dir, inSweet, m);
    }

    ctx.restore();
  }

  function drawHoldRibbon3D(ctx, lane, tailNorm, headNorm, isHeld, m) {
    const pTail = projectNorm(tailNorm, m);
    const pHead = projectNorm(headNorm, m);
    const eTail = laneEdgesAt(lane, pTail, m);
    const eHead = laneEdgesAt(lane, pHead, m);

    const insetT = eTail.w * 0.16;
    const insetH = eHead.w * 0.16;

    ctx.save();
    // Translucent emerald-neon perspective ribbon body
    const ribGrad = ctx.createLinearGradient(0, pTail.y, 0, pHead.y);
    ribGrad.addColorStop(0, isHeld ? 'rgba(52, 211, 153, 0.45)' : 'rgba(16, 185, 129, 0.34)');
    ribGrad.addColorStop(1, isHeld ? 'rgba(110, 231, 183, 0.85)' : 'rgba(16, 185, 129, 0.72)');

    ctx.beginPath();
    ctx.moveTo(eTail.x0 + insetT, pTail.y);
    ctx.lineTo(eTail.x1 - insetT, pTail.y);
    ctx.lineTo(eHead.x1 - insetH, pHead.y);
    ctx.lineTo(eHead.x0 + insetH, pHead.y);
    ctx.closePath();
    fillWithGradient(ctx, ribGrad);

    // Bright emerald side rails
    ctx.strokeStyle = isHeld ? '#ECFDF5' : '#34D399';
    ctx.lineWidth = isHeld ? 2.6 : 1.8;
    ctx.stroke();

    // Glowing center energy spine
    ctx.strokeStyle = isHeld ? '#FEF08A' : 'rgba(209, 250, 229, 0.75)';
    ctx.lineWidth = Math.max(2, 4 * pHead.scale);
    ctx.beginPath();
    ctx.moveTo(eTail.cx, pTail.y);
    ctx.lineTo(eHead.cx, pHead.y);
    ctx.stroke();

    // Tail cap bar
    const tailCapH = Math.max(5, 10 * pTail.scale);
    ctx.fillStyle = '#6EE7B7';
    roundRectPath(
      ctx,
      eTail.x0 + insetT,
      pTail.y - tailCapH * 0.5,
      eTail.w - insetT * 2,
      tailCapH,
      3,
    );
    ctx.fill();
    ctx.restore();
  }

  /**
   * Draws an authentic《节奏大师》3D bevelled note brick at `(lane, norm)`:
   * - `tap`: Electric Ice-Blue 3D Brick (`#00E5FF`)
   * - `hold`: Emerald-Neon 3D Brick (`#10B981`)
   * - `slide`: Gleaming Gold Arrow Brick (`#FDE047` with `◀◀` / `▶▶`)
   */
  function drawNoteBrick3D(ctx, lane, norm, type, dir, inSweet, m) {
    const pr = projectNorm(norm, m);
    const edge = laneEdgesAt(lane, pr, m);
    const bw = edge.w * 0.86;
    const bh = Math.max(8, 25 * pr.scale);
    const x = edge.cx - bw * 0.5;
    const y = pr.y - bh * 0.5;
    const rad = Math.max(3, 6 * pr.scale);

    let topCol = '#67E8F9';
    let midCol = '#00E5FF';
    let botCol = '#0284C7';
    let lipCol = '#075985';
    let glowCol = 'rgba(0, 229, 255, 0.36)';

    if (type === 'hold') {
      topCol = '#A7F3D0';
      midCol = '#34D399';
      botCol = '#059669';
      lipCol = '#064E3B';
      glowCol = 'rgba(52, 211, 153, 0.38)';
    } else if (type === 'slide') {
      topCol = '#FEF9C3';
      midCol = '#FDE047';
      botCol = '#D97706';
      lipCol = '#78350F';
      glowCol = 'rgba(253, 224, 71, 0.44)';
    }

    ctx.save();
    // Outer neon halo
    ctx.fillStyle = inSweet ? 'rgba(255, 255, 255, 0.44)' : glowCol;
    roundRectPath(ctx, x - 3, y - 3, bw + 6, bh + 7, rad + 2);
    ctx.fill();

    // 3D Bottom Lip
    const lipH = Math.max(2, 4.5 * pr.scale);
    ctx.fillStyle = lipCol;
    roundRectPath(ctx, x, y + lipH, bw, bh, rad);
    ctx.fill();

    // Glossy 3D Brick Face
    const faceGrad = ctx.createLinearGradient(0, y, 0, y + bh);
    faceGrad.addColorStop(0, topCol);
    faceGrad.addColorStop(0.45, midCol);
    faceGrad.addColorStop(1, botCol);
    roundRectPath(ctx, x, y, bw, bh, rad);
    fillWithGradient(ctx, faceGrad);

    // Crisp Specular Rim
    ctx.strokeStyle = inSweet ? '#FFFFFF' : topCol;
    ctx.lineWidth = Math.max(1.2, 2.2 * pr.scale);
    ctx.stroke();

    // Inner Emblem: White light bar for Tap/Hold, bold `◀◀` / `▶▶` chevrons for Golden Slide!
    if (type === 'slide') {
      const arrowTxt = dir === 'left' ? '◀◀' : '▶▶';
      ctx.fillStyle = '#78350F';
      ctx.font = `900 ${Math.max(9, Math.round(14 * pr.scale))}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(arrowTxt, edge.cx, pr.y + 0.5);
    } else {
      const coreW = bw * 0.56;
      const coreH = Math.max(2.5, bh * 0.26);
      ctx.fillStyle = '#FFFFFF';
      roundRectPath(ctx, edge.cx - coreW * 0.5, pr.y - coreH * 0.5, coreW, coreH, coreH * 0.5);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawCenterJudgmentAndHud(ctx, w, m) {
    const { safe, cx } = m;
    const hudY = safe.top + 18;
    const isFever = feverTimer > 0;

    // 1. Top-Left Score Badge
    drawBadge(ctx, safe.left + 58, hudY, `🎵 ${score.toLocaleString()}`, {
      bg: 'rgba(8, 15, 36, 0.90)',
      color: '#FDE047',
      border: '#00E5FF',
      fontSize: 13.5,
      h: 27,
      padX: 10,
      maxWidth: 112,
    });

    // 2. Top-Center FEVER / Act Pill
    const soundX = Math.min(w - 34, safe.right - 22);
    const centerPillX = (safe.left + 116 + (soundX - 26)) * 0.5;
    const maxCenterW = Math.max(124, (soundX - 30) - (safe.left + 118));
    const actLabel = isFever
      ? `👑 FEVER ×2 · ${Math.ceil(feverTimer)}s`
      : (ACT_INFO[currentAct] || ACT_INFO[1]).label;

    drawBadge(ctx, centerPillX, hudY, actLabel, {
      bg: isFever ? 'rgba(180, 83, 9, 0.94)' : 'rgba(8, 15, 36, 0.88)',
      color: '#FFFBEB',
      border: isFever ? '#FDE047' : 'rgba(56, 189, 248, 0.45)',
      fontSize: 12,
      h: 27,
      padX: 10,
      maxWidth: maxCenterW,
    });

    // 3. Top-Right Mute Button
    soundRect = drawSoundButton(ctx, soundX, hudY, audio.muted);

    // 4. Song Progress & FEVER Energy Dual Bar (`safe.top + 36`)
    const barW = Math.min(safe.width - 12, 346);
    const barX = (w - barW) * 0.5;
    const barY = safe.top + 36;
    const songProg = phase === 'playing' ? clamp(songTime / ELEGANCE_DURATION, 0, 1) : (phase === 'over' ? 1 : 0);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
    roundRectPath(ctx, barX, barY, barW, 4.5, 2.25);
    ctx.fill();
    if (songProg > 0) {
      const pGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
      pGrad.addColorStop(0, '#00E5FF');
      pGrad.addColorStop(0.55, '#34D399');
      pGrad.addColorStop(1, '#FDE047');
      roundRectPath(ctx, barX, barY, Math.max(6, barW * songProg), 4.5, 2.25);
      fillWithGradient(ctx, pGrad);
    }

    // 5. Ready Overlay: Difficulty Switch (`🌱 轻松爽玩` / `🔥 大师4键`), Costume Pills & Start Button!
    if (phase === 'ready') {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const diffs = [DIFF_PRESETS.easy, DIFF_PRESETS.master];
      for (let i = 0; i < 2; i++) {
        const r = diffPillRects[i];
        const active = diffKey === diffs[i].id;
        ctx.fillStyle = active ? '#00E5FF' : 'rgba(8, 18, 42, 0.88)';
        roundRectPath(ctx, r.x, r.y, r.w, r.h, 14);
        ctx.fill();
        ctx.strokeStyle = active ? '#FFFFFF' : 'rgba(56, 189, 248, 0.45)';
        ctx.lineWidth = active ? 2.2 : 1.2;
        ctx.stroke();
        ctx.fillStyle = active ? '#041026' : '#E0F2FE';
        ctx.font = `900 12.5px "PingFang SC", system-ui, sans-serif`;
        ctx.fillText(diffs[i].label, r.x + r.w * 0.5, r.y + r.h * 0.5 + 0.5);
      }

      for (let i = 0; i < COSTUME_PROPS.length; i++) {
        const r = propPillRects[i];
        const active = propIdx === i;
        ctx.fillStyle = active ? '#FDE047' : 'rgba(8, 18, 42, 0.84)';
        roundRectPath(ctx, r.x, r.y, r.w, r.h, 12.5);
        ctx.fill();
        ctx.strokeStyle = active ? '#FFFBEB' : 'rgba(255, 255, 255, 0.25)';
        ctx.lineWidth = active ? 1.8 : 1.1;
        ctx.stroke();
        ctx.fillStyle = active ? '#1E1B4B' : '#CBD5E1';
        ctx.font = `${active ? '900' : '700'} 11.5px "PingFang SC", system-ui, sans-serif`;
        ctx.fillText(COSTUME_PROPS[i].label, r.x + r.w * 0.5, r.y + r.h * 0.5 + 0.5);
      }

      // Legend pill explaining the 3 classic《节奏大师》bricks in 1 glance
      const legY = startBtnRect.y - 26;
      drawBadge(ctx, cx, legY, '💙蓝块单点 · 💚绿条长按 · 💛金箭头横划或点按', {
        bg: 'rgba(7, 16, 38, 0.92)',
        color: '#E0F2FE',
        border: 'rgba(0, 229, 255, 0.55)',
        fontSize: 11.5,
        h: 26,
        padX: 12,
        maxWidth: safe.width - 14,
      });

      // Glowing《节奏大师》Start Button
      const pulse = 1 + Math.sin(uiTime * 5.0) * 0.03;
      ctx.save();
      ctx.translate(cx, startBtnRect.y + startBtnRect.h * 0.5);
      ctx.scale(pulse, pulse);
      const hw = startBtnRect.w * 0.5;
      const hh = startBtnRect.h * 0.5;
      ctx.fillStyle = '#B45309';
      roundRectPath(ctx, -hw, -hh + 4, startBtnRect.w, startBtnRect.h, hh);
      ctx.fill();
      const bGrad = ctx.createLinearGradient(0, -hh, 0, hh);
      bGrad.addColorStop(0, '#FEF08A');
      bGrad.addColorStop(0.5, '#FACC15');
      bGrad.addColorStop(1, '#F59E0B');
      roundRectPath(ctx, -hw, -hh, startBtnRect.w, startBtnRect.h, hh);
      fillWithGradient(ctx, bGrad);
      ctx.strokeStyle = '#FFFBEB';
      ctx.lineWidth = 2.6;
      ctx.stroke();

      ctx.fillStyle = '#1E1B4B';
      ctx.font = '900 18.5px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      ctx.fillText('🎹 开始演奏《优雅》 ▶', 0, 1);
      ctx.restore();

      drawFeedFingerCue(ctx, cx, startBtnRect.y + startBtnRect.h + 26, uiTime, '点击任意处立即开弹!');
      ctx.restore();
      return;
    }

    // 6. Playing State: Classic《节奏大师》Center-Runway PERFECT + Big Bouncy COMBO!
    const centerY = m.vanishY + m.runwayH * 0.34;
    if (combo >= 2) {
      const cScale = 1 + comboPop * 0.22;
      ctx.save();
      ctx.translate(cx, centerY - 26);
      ctx.scale(cScale, cScale);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      ctx.font = '900 13px "PingFang SC", system-ui, sans-serif';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(4, 9, 26, 0.92)';
      ctx.strokeText('COMBO', 0, -16);
      ctx.fillStyle = isFever ? '#FDE047' : '#67E8F9';
      ctx.fillText('COMBO', 0, -16);

      ctx.font = '900 34px "Arial Black", "PingFang SC", system-ui, sans-serif';
      ctx.lineWidth = 6.5;
      ctx.strokeStyle = 'rgba(4, 9, 26, 0.94)';
      ctx.strokeText(`${combo}`, 0, 8);
      ctx.fillStyle = isFever ? '#FEF08A' : '#FFFFFF';
      ctx.fillText(`${combo}`, 0, 8);
      ctx.restore();
    }

    if (centerJudge.timer > 0) {
      const jScale = 1 + Math.sin(centerJudge.pop * Math.PI) * 0.28;
      ctx.save();
      ctx.globalAlpha = Math.min(1, centerJudge.timer * 3.2);
      ctx.translate(cx, centerY + 18);
      ctx.scale(jScale, jScale);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      if (centerJudge.text === 'PERFECT') {
        drawFivePointStar(ctx, -64, -1, 7, 3, '#FDE047');
        drawFivePointStar(ctx, 64, -1, 7, 3, '#FDE047');
      }

      ctx.font = '900 26px "Arial Black", "PingFang SC", system-ui, sans-serif';
      ctx.lineWidth = 6;
      ctx.strokeStyle = 'rgba(4, 9, 26, 0.95)';
      ctx.strokeText(centerJudge.text, 0, 0);
      ctx.fillStyle = centerJudge.color;
      ctx.fillText(centerJudge.text, 0, 0);

      if (centerJudge.sub) {
        ctx.font = '900 12px "PingFang SC", system-ui, sans-serif';
        ctx.lineWidth = 3.5;
        ctx.strokeText(centerJudge.sub, 0, 20);
        ctx.fillStyle = '#FEF08A';
        ctx.fillText(centerJudge.sub, 0, 20);
      }
      ctx.restore();
    }

    if (stageBanner.timer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, stageBanner.timer * 2.5);
      drawBadge(ctx, cx, m.vanishY + 18, stageBanner.text, {
        bg: 'rgba(8, 18, 42, 0.90)',
        color: stageBanner.color,
        border: '#FDE047',
        fontSize: 12,
        h: 25,
        padX: 12,
        maxWidth: safe.width - 20,
      });
      ctx.restore();
    }
  }

  function computeGradeCard() {
    const totalJudged = Math.max(1, perfectCount + greatCount + goodCount + missCount);
    const hitRate = (perfectCount + greatCount + goodCount) / totalJudged;
    const eggyImg = assets.getEggy('yellow');

    if (missCount === 0 || hitRate >= 0.93) {
      return {
        title: '👑 SSS · 节奏大师!',
        badge: `最高 ${maxCombo} 连击 · FULL COMBO 级优雅!`,
        subtitle: `PERFECT ${perfectCount} · GREAT ${greatCount} · 优雅永不过时`,
        img: eggyImg,
        accent: '#FDE047',
      };
    }
    if (hitRate >= 0.76) {
      return {
        title: '🎩 SS · 灵魂琴师!',
        badge: `最高 ${maxCombo} 连击 · 命中率 ${Math.round(hitRate * 100)}%`,
        subtitle: `PERFECT ${perfectCount} · GREAT ${greatCount} · 全场起立鼓掌`,
        img: eggyImg,
        accent: '#38BDF8',
      };
    }
    return {
      title: '🌹 S · 优雅返场!',
      badge: `最高 ${maxCombo} 连击 · 命中率 ${Math.round(hitRate * 100)}%`,
      subtitle: `PERFECT ${perfectCount} · GREAT ${greatCount} · 再弹一曲冲击SSS!`,
      img: eggyImg,
      accent: '#34D399',
    };
  }

  function drawPetals(ctx) {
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
  }

  function draw(ctx, w, h) {
    if (!layoutReady) layout(w, h);
    const m = getHighwayMetrics();
    const clockT = phase === 'playing' ? songTime : uiTime;
    const beatFloat = (clockT - ELEGANCE_PHASE_T0) / ELEGANCE_BEAT_SEC;
    const energy = phase === 'playing'
      ? sampleRealEnergy(songTime)
      : (0.35 + Math.abs(Math.sin(beatFloat * Math.PI)) * 0.25);

    ctx.save();
    juice.applyShake(ctx, w, h);
    drawStageBackdropAndDancers(ctx, w, h, m, energy, beatFloat);
    drawRhythmMasterHighway(ctx, m, energy, beatFloat, clockT);
    drawPetals(ctx);
    juice.draw(ctx);
    ctx.restore();

    if (stageFlash > 0.02) {
      ctx.fillStyle = `rgba(255, 251, 235, ${stageFlash * 0.14})`;
      ctx.fillRect(0, 0, w, h);
    }

    drawCenterJudgmentAndHud(ctx, w, m);

    if (phase === 'over') {
      const grade = computeGradeCard();
      const res = drawResultCard(ctx, w, h, {
        title: grade.title,
        scoreText: `${score.toLocaleString()} 分`,
        badge: grade.badge,
        subtitle: grade.subtitle,
        img: grade.img,
        accent: grade.accent,
        btnLabel: '再来一曲!',
      });
      resultBtnRect = res.btnRect;
    } else {
      resultBtnRect = null;
    }
  }

  function restart() {
    resetShow(audio.unlocked);
  }

  function cancel() {
    activePointers.clear();
    if (phase === 'playing') bgmPausedOffset = songTime;
    eleganceAudio.stopBgm();
  }

  return {
    playable() { return true; },
    layout,
    update,
    pointer,
    draw,
    restart,
    cancel,
  };
}
