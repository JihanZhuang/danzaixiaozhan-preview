import { createAudio } from '../../../shared/audio.js';
import { createAssetBank } from '../../../shared/assets.js';
import {
  drawCachedBg,
  roundRectPath,
  hitRect,
  drawSprite,
  drawPillButton,
  drawFeedFingerCue,
  drawBadge,
  drawCashOutChip,
  drawSoundButton,
  drawResultCard,
  drawZeigarnikBar,
  createEndlessGoal,
  createJuice,
} from '../../../shared/canvas-ui.js';
import {
  ELEGANCE_BEAT_SEC,
  ELEGANCE_HALF_BEAT_SEC,
  ELEGANCE_PHASE_T0,
  ELEGANCE_DURATION,
  ELEGANCE_ENERGY,
  ELEGANCE_EASY_2K,
  ELEGANCE_MASTER_2K,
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
const LANE_COUNT = 2; // Ergonomic One-Handed Portrait 2-Key: Lane 0 (`左拍 💼`) | Lane 1 (`右拍 🌹`)

// Perspective camera depth constants (authentic 3D foreshortening: Z_FAR -> Z_NEAR)
const Z_FAR = 2.70;
const Z_NEAR = 1.0;

// Difficulty presets tailored for single-thumb portrait play
const DIFF_PRESETS = {
  easy: {
    id: 'easy',
    label: '🌱 单手轻松',
    leadSec: 1.95,
    perfectWin: 0.135,
    greatWin: 0.230,
    goodWin: 0.310,
    missAfter: 0.310,
    goodKeepsCombo: true,
    chart: ELEGANCE_EASY_2K,
  },
  master: {
    id: 'master',
    label: '🔥 单手大师',
    leadSec: 1.58,
    perfectWin: 0.105,
    greatWin: 0.190,
    goodWin: 0.265,
    missAfter: 0.265,
    goodKeepsCombo: false,
    chart: ELEGANCE_MASTER_2K,
  },
};

const COSTUME_PROPS = [
  { id: 'classic', label: '💼 公文包', bowtie: '#E11D48', topHat: false, fishMode: false },
  { id: 'tophat', label: '🎩 爵士帽', bowtie: '#FDE047', topHat: true, fishMode: false },
  { id: 'goldfish', label: '🐟 咸鱼包', bowtie: '#38BDF8', topHat: false, fishMode: true },
];

const KEY_LABELS = ['左拍 💼', '右拍 🌹'];

const ACT_INFO = {
  1: {
    label: '第1幕·雨夜初遇',
    skyTop: '#04091A',
    skyMid: '#0D1B3E',
    leftSpot: [56, 189, 248],
    rightSpot: [244, 114, 182],
  },
  2: {
    label: '第2幕·双人斗舞',
    skyTop: '#070B24',
    skyMid: '#181A4A',
    leftSpot: [168, 85, 247],
    rightSpot: [251, 113, 133],
  },
  3: {
    label: '🔥终章·流金高潮',
    skyTop: '#120924',
    skyMid: '#2D1646',
    leftSpot: [253, 224, 71],
    rightSpot: [244, 114, 182],
  },
};

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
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

  function playSfx(key, gainValue = 0.48, rate = 1.0, minGapMs = 10) {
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

export function createDetail(progress, bridge) {
  const audio = progress.audio || (progress.audio = createAudio());
  const assets = progress._assets || (progress._assets = createAssetBank());
  // Preload Suit Black Eggy (`black`) + Rose Pink Eggy (`pink`) poses + Salted Fish prop
  assets.getEggy('black', 'std');
  assets.getEggy('black', 'pose');
  assets.getEggy('pink', 'std');
  assets.getEggy('pink', 'pose');
  assets.getProp('prop_fish');

  const eleganceAudio = ensureEleganceAudio(progress, audio);
  const juice = createJuice();
  const endlessGoal = createEndlessGoal(
    progress,
    't2_elegance',
    12000,
    ['🌱初登舞池', '🎩优雅琴师', '🔥安可舞王', '👑永不过时真神'],
    '分'
  );

  let viewW = 390;
  let viewH = 844;
  let layoutReady = false;

  // Difficulty & Costume Props
  let diffKey = progress.eleganceDiff === 'master' ? 'master' : 'easy';
  let propIdx = typeof progress.elegancePropIdx === 'number' ? clamp(progress.elegancePropIdx, 0, 2) : 0;

  // Phase: 'ready' -> 'playing' -> 'over' (voluntary curtain-call cash-out!)
  let phase = 'ready';
  let uiTime = 0;
  let songTime = 0;
  let encoreLap = 0;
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
  let feverGauge = 0; // 0..1 (7-8 hits fills FEVER!)
  let feverTimer = 0; // > 0 => 2X Golden Cyber-Ballroom FEVER!

  // Center-runway《节奏大师》Judgment Badge & Combo Pop
  let centerJudge = { text: '', sub: '', color: '#FDE047', border: '#FFFBEB', timer: 0, pop: 0 };
  let comboPop = 0;
  let stageBanner = { text: '', color: '#FDE047', timer: 0 };

  // Note states for current chart: 0 = pending, 1 = holding, 2 = hit/done, 3 = missed
  let activeChart = DIFF_PRESETS[diffKey].chart;
  let noteStates = new Uint8Array(activeChart.length);
  let holdTickTimers = new Float32Array(activeChart.length);
  let holdElapsed = new Float32Array(activeChart.length);

  // Per-lane (2 Ultra-Wide Lanes) visual & single-thumb pointer state
  const laneFlash = [0, 0];      // 0..1 laser column brightness
  const laneFlashGold = [false, false];
  const laneKeyPress = [0, 0];   // 0..1 3D key pad depression
  const laneHitPop = [0, 0];     // 0..1 receptor burst scale
  const activePointers = new Map(); // pointerId -> { lane, lastX, anchorX, lastDir }

  // Ballroom Stage Choreography State (Suit Black Eggy & Rose Pink Eggy)
  let dancerBounce = 0;
  let suitLeanX = 0;
  let roseLeanX = 0;
  let leftPoseTimer = 0;
  let rightPoseTimer = 0;
  let duetSpinTimer = 0; // > 0 => 360° gentleman & rose ballroom pirouette spin!
  let glassesGlint = 0;
  let briefcaseAngle = 0;
  let bouquetLift = 0;
  let stageFlash = 0;

  // Rose petals & Rain streaks
  const petals = [];
  const rainDrops = Array.from({ length: 18 }, (_, i) => ({
    x: (i * 59) % 390,
    y: (i * 73) % 300,
    len: 10 + (i % 4) * 4,
    spd: 140 + (i % 5) * 28,
  }));

  // UI Hitboxes
  let soundRect = { x: 340, y: 18, w: 44, h: 44 };
  let cashOutRect = null;
  let diffPillRects = [
    { x: 30, y: 80, w: 124, h: 30 },
    { x: 162, y: 80, w: 124, h: 30 },
  ];
  let propPillRects = [
    { x: 20, y: 116, w: 96, h: 26 },
    { x: 124, y: 116, w: 96, h: 26 },
    { x: 228, y: 116, w: 96, h: 26 },
  ];
  let startBtnRect = { x: 75, y: 520, w: 248, h: 56 };
  let resultBtnRect = null;
  let resultExtraBtnRect = null;

  function getPreset() {
    return DIFF_PRESETS[diffKey] || DIFF_PRESETS.easy;
  }

  function getHighwayMetrics() {
    const safe = bridge.getSafeRect();
    const cx = viewW * 0.5;
    const headerTop = safe.top + 66;
    const availH = Math.max(380, safe.bottom - headerTop);

    // Upper Ballroom Spotlight Stage + Tall 2-Key Ultra-Wide 3D《节奏大师》Runway
    const vanishY = Math.round(headerTop + clamp(availH * 0.24, 108, 150));
    const keyPadH = 58;
    const judgeY = Math.round(safe.bottom - keyPadH - 20);
    const keyBottomY = judgeY + keyPadH;

    // ~344..354px bottom highway width -> each of the 2 keys is ~172..177px wide!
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
   * 3D perspective projection from normalized time progress `norm`:
   * - `norm = 0` -> Stage Horizon (`vanishY`, `scale = Z_NEAR / Z_FAR ≈ 0.37`)
   * - `norm = 1` -> Judgment Line (`judgeY`, `scale = 1.0`)
   * - `norm > 1` -> Smoothly glides across the 2 large bottom key pads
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

  function spawnPetals(cx, cy, count = 10, goldFocus = false) {
    const cols = goldFocus
      ? ['#FDE047', '#FEF08A', '#FB7185', '#F59E0B', '#FFFBEB']
      : ['#FB7185', '#F43F5E', '#FDE047', '#F472B6', '#FFFBEB'];
    for (let i = 0; i < count; i++) {
      if (petals.length >= 48) petals.shift();
      const ang = -Math.PI * 0.90 + Math.random() * Math.PI * 0.80;
      const spd = 80 + Math.random() * 155;
      petals.push({
        x: cx + (Math.random() - 0.5) * 42,
        y: cy + (Math.random() - 0.5) * 18,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 34,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 7.5,
        size: 4.8 + Math.random() * 4.6,
        life: 0.78 + Math.random() * 0.45,
        col: cols[i % cols.length],
      });
    }
  }

  function triggerDancerMove(lane, isGoldSlide, isFever) {
    dancerBounce = 1.0;
    if (isGoldSlide) {
      // 360° gentleman & rose duet ballroom spin!
      duetSpinTimer = 0.56;
      leftPoseTimer = 0.62;
      rightPoseTimer = 0.62;
      glassesGlint = 1.0;
      bouquetLift = 1.0;
      briefcaseAngle = 0.55;
      stageFlash = 0.82;
      return;
    }
    if (lane === 0) {
      suitLeanX = -11;
      roseLeanX = -4;
      leftPoseTimer = 0.38;
      glassesGlint = 0.95;
      briefcaseAngle = -0.62;
    } else {
      roseLeanX = 11;
      suitLeanX = 4;
      rightPoseTimer = 0.38;
      bouquetLift = 1.0;
    }
    if (isFever) {
      glassesGlint = 1.0;
      bouquetLift = Math.max(bouquetLift, 0.75);
    }
  }

  function playHitSound(note, tier) {
    const pitchBoost = feverTimer > 0 ? 1.04 : 1.0;
    if (note.type === 'slide') {
      eleganceAudio.playSfx('tap_flourish', tier === 'PERFECT' ? 0.56 : 0.44, 1.02 * pitchBoost, 10);
    } else if (note.type === 'hold') {
      eleganceAudio.playSfx(note.lane === 0 ? 'tap_clap' : 'tap_snap', 0.50, 1.03 * pitchBoost, 10);
    } else if (note.lane === 0) {
      eleganceAudio.playSfx('tap_clap', tier === 'PERFECT' ? 0.52 : 0.40, 1.0 * pitchBoost, 10);
    } else {
      eleganceAudio.playSfx('tap_snap', tier === 'PERFECT' ? 0.54 : 0.42, 1.0 * pitchBoost, 10);
    }
  }

  function showCenterJudge(text, color, border, sub = '') {
    centerJudge = { text, color, border, sub, timer: 0.76, pop: 1.0 };
  }

  function awardHit(noteIdx, tier, m, isHoldTick = false, isGoldenSlide = false) {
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

    // Fill《节奏大师》FEVER bar (~7-8 hits -> 6.8s Golden Cyber-Ballroom FEVER ×2!)
    let justEnteredFever = false;
    if (feverTimer <= 0) {
      feverGauge = clamp(feverGauge + (isHoldTick ? 0.065 : (isGoldenSlide ? 0.18 : 0.135)), 0, 1);
      if (feverGauge >= 1) {
        feverGauge = 0;
        feverTimer = 6.8;
        justEnteredFever = true;
        stageFlash = 0.95;
        duetSpinTimer = 0.56;
        stageBanner = { text: '👑 FEVER ×2 · 流金双倍狂欢开启!', color: '#FDE047', timer: 1.65 };
        eleganceAudio.playSfx('tap_flourish', 0.56, 1.06, 8);
        juice.flash('#FDE047', 0.18, 0.11);
      }
    }

    const isFever = feverTimer > 0;
    const feverMult = isFever ? 2 : 1;
    const encoreMult = 1 + encoreLap * 0.35;
    const basePts = isHoldTick
      ? 160
      : (isGoldenSlide ? 380 : (tier === 'PERFECT' ? 320 : (tier === 'GREAT' ? 220 : 140)));
    score += Math.round((basePts + Math.min(combo, 80) * 14) * feverMult * encoreMult);
    const gRes = endlessGoal.updateScore(score);
    if (gRes.leveledUp && !justEnteredFever && !isHoldTick) {
      stageBanner = { text: `🎖️ 晋升 ${gRes.unlockedTitle}!`, color: '#FDE047', timer: 1.45 };
    }

    laneFlash[lane] = 1.0;
    laneFlashGold[lane] = isGoldenSlide || note.type === 'slide' || isFever || encoreLap > 0;
    laneHitPop[lane] = 1.0;

    const projJ = projectNorm(1.0, m);
    const edge = laneEdgesAt(lane, projJ, m);

    if (!isHoldTick) {
      const slideBoom = isGoldenSlide || note.type === 'slide';
      playHitSound(note, tier);
      triggerDancerMove(lane, slideBoom, isFever);

      if (slideBoom) {
        const dirSign = note.dir === 'left' ? -1 : 1;
        juice.slash(edge.cx, m.judgeY, dirSign * 0.10, 150, '#FEF08A', 9, true);
        juice.ring(edge.cx, m.judgeY, 76, '#FDE047');
        juice.burst(edge.cx, m.judgeY, 18, ['#FDE047', '#FFFBEB', '#F59E0B', '#FB7185'], 295, 7.5);
        juice.punch(6.5, dirSign, 0.35, 0.016);
        if (!justEnteredFever) juice.flash('#FDE047', 0.12, 0.08);
        spawnPetals(m.cx, m.vanishY - 34, 14, true);
      } else {
        if (tier === 'PERFECT') {
          juice.slash(edge.cx, m.judgeY, 0, 96, isFever ? '#FEF08A' : '#E0F2FE', 6, true);
          juice.punch(3.2, 0, 1, 0.007);
        }
        juice.ring(
          edge.cx,
          m.judgeY,
          note.type === 'hold' ? 58 : 52,
          note.type === 'hold' ? '#34D399' : (isFever ? '#FDE047' : '#00E5FF'),
        );
        juice.burst(
          edge.cx,
          m.judgeY,
          12,
          note.type === 'hold'
            ? ['#34D399', '#A7F3D0', '#FDE047', '#FFFFFF']
            : (isFever ? ['#FDE047', '#FEF08A', '#00E5FF', '#FFFFFF'] : ['#00E5FF', '#BAE6FD', '#FB7185', '#FFFFFF']),
          245,
          6.5,
        );
        if (lane === 1 || combo % 6 === 0) {
          spawnPetals(m.cx + (lane === 1 ? 42 : -42), m.vanishY - 30, combo % 10 === 0 ? 10 : 5, isFever || encoreLap > 0);
        }
      }

      if (combo > 0 && combo % 10 === 0 && !justEnteredFever && !gRes.leveledUp && !note.cue) {
        stageBanner = {
          text: combo >= 30 ? `🔥 ${combo} 连击 · 单手优雅主宰!` : `✨ ${combo} 连击 · 丝滑卡点!`,
          color: '#FEF08A',
          timer: 1.35,
        };
      }
    } else {
      eleganceAudio.playSfx('tap_brush', 0.32, 1.08, 36);
      juice.burst(edge.cx, m.judgeY, 6, ['#34D399', '#A7F3D0', '#FEF08A'], 190, 5.5);
    }

    const encoreTag = encoreLap > 0 ? `安可 ×${encoreMult.toFixed(2)}` : '';
    const slideSub = (isGoldenSlide || note.type === 'slide')
      ? (isFever ? '✨ 鎏金滑步 · FEVER ×2' : (encoreTag ? `✨ 鎏金滑步 · ${encoreTag}` : '✨ 鎏金滑步!'))
      : (isFever ? 'FEVER ×2' : encoreTag);

    if (tier === 'PERFECT') {
      showCenterJudge('PERFECT', '#FDE047', '#FFFBEB', slideSub);
    } else if (tier === 'GREAT') {
      showCenterJudge('GREAT', '#34D399', '#ECFDF5', slideSub);
    } else {
      showCenterJudge('GOOD', '#38BDF8', '#E0F2FE', '');
    }

    if (note.cue && !isHoldTick && encoreLap === 0) {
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
    encoreLap = 0;
    cashOutRect = null;
    endlessGoal.reset();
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
    feverTimer = 0;

    // Carry over Feed trial warmup energy on first round!
    if (progress.feedTaps > 0 && !progress._eleganceBonusApplied) {
      progress._eleganceBonusApplied = true;
      feverGauge = clamp(progress.feedTaps * 0.14, 0, 0.42);
    } else {
      feverGauge = 0;
    }

    centerJudge = { text: '', sub: '', color: '#FDE047', border: '#FFFBEB', timer: 0, pop: 0 };
    comboPop = 0;
    stageBanner = {
      text: '👍 单手大拇指 · 点左右大键轻松全连!',
      color: '#FEF08A',
      timer: 2.1,
    };
    activePointers.clear();
    petals.length = 0;
    duetSpinTimer = 0;
    leftPoseTimer = 0;
    rightPoseTimer = 0;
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

  function isLaneCurrentlyHeld(lane) {
    for (const info of activePointers.values()) {
      if (info.lane === lane) return true;
    }
    return false;
  }

  function isAnyFingerPressed() {
    return activePointers.size > 0;
  }

  /**
   * Single-thumb hit resolver for 2 Ultra-Wide Lanes (`Lane 0 左拍` | `Lane 1 右拍`).
   * - `mode === 'tap'`: triggered on `pointerdown`
   * - `mode === 'cross'`: triggered when active thumb crosses `viewW * 0.5`
   * - `mode === 'flick'`: triggered when active thumb moves `>= 14px` in `flickDir` ('left' | 'right')
   */
  function tryHitLane(targetLane, px, mode, flickDir, m) {
    const preset = getPreset();
    const isSwipe = mode === 'cross' || mode === 'flick';
    const maxWin = preset.goodWin;

    let bestIdx = -1;
    let bestAbs = Infinity;

    for (let i = 0; i < activeChart.length; i++) {
      if (noteStates[i] !== 0) continue;
      const n = activeChart[i];
      const diff = Math.abs(n.time - songTime);
      if (diff > maxWin) continue;

      if (mode === 'flick') {
        // Directional thumb flick (>=14px in arrow direction) triggers matching 'slide' brick anywhere on playfield!
        if (n.type !== 'slide') continue;
        if (n.dir && flickDir && n.dir !== flickDir) continue;
      } else if (mode === 'cross') {
        if (n.lane !== targetLane) continue;
        // Crossing center line triggers 'slide' across full goodWin, plus imminent tap/hold right inside sweet spot
        const allowCross = n.type === 'slide' || diff <= preset.perfectWin * 1.15;
        if (!allowCross) continue;
      } else {
        // mode === 'tap'
        if (n.lane !== targetLane) continue;
        // In Master mode, 'slide' also triggers on direct tap right inside sweet spot (while Easy mode accepts full goodWin!)
        if (n.type === 'slide' && diffKey !== 'easy' && diff > preset.greatWin * 0.85) continue;
      }

      if (diff < bestAbs) {
        bestAbs = diff;
        bestIdx = i;
      }
    }

    // Center-seam thumb forgiveness (<= 20px from `viewW * 0.5` when tapped side had no note)
    if (bestIdx < 0 && mode === 'tap' && Math.abs(px - viewW * 0.5) <= 20) {
      const otherLane = 1 - targetLane;
      for (let i = 0; i < activeChart.length; i++) {
        if (noteStates[i] !== 0) continue;
        const n = activeChart[i];
        if (n.lane !== otherLane) continue;
        if (n.type === 'slide' && diffKey !== 'easy') continue;
        const diff = Math.abs(n.time - songTime);
        if (diff <= preset.greatWin && diff < bestAbs) {
          bestAbs = diff;
          bestIdx = i;
        }
      }
    }

    if (bestIdx < 0) {
      if (!isSwipe) {
        laneFlash[targetLane] = 0.55;
        laneFlashGold[targetLane] = feverTimer > 0;
        eleganceAudio.playSfx('tap_brush', 0.18, 0.98 + targetLane * 0.08, 24);
      }
      return false;
    }

    const hitNote = activeChart[bestIdx];
    const isSlide = hitNote.type === 'slide';
    let tier = 'GOOD';
    if (bestAbs <= preset.perfectWin || (isSlide && (isSwipe || bestAbs <= preset.greatWin))) {
      tier = 'PERFECT';
    } else if (bestAbs <= preset.greatWin) {
      tier = 'GREAT';
    }

    if (hitNote.type === 'hold' && hitNote.dur > 0) {
      noteStates[bestIdx] = 1;
      holdElapsed[bestIdx] = 0;
      holdTickTimers[bestIdx] = 0;
      awardHit(bestIdx, tier, m, false, false);
    } else {
      noteStates[bestIdx] = 2;
      awardHit(bestIdx, tier, m, false, isSlide);
    }
    return true;
  }

  function layout(w, h) {
    viewW = w;
    viewH = h;
    layoutReady = true;
    const m = getHighwayMetrics();
    const { safe, cx } = m;

    const diffY = m.vanishY + 14;
    const diffW = 122;
    diffPillRects = [
      { x: Math.round(cx - diffW - 6), y: diffY, w: diffW, h: 30 },
      { x: Math.round(cx + 6), y: diffY, w: diffW, h: 30 },
    ];

    const propY = diffY + 36;
    const propGap = 6;
    const propW = Math.min(100, Math.floor((safe.width - 16 - propGap * 2) / 3));
    const totalPropW = propW * 3 + propGap * 2;
    const propStartX = Math.round(cx - totalPropW * 0.5);
    propPillRects = COSTUME_PROPS.map((_, idx) => ({
      x: propStartX + idx * (propW + propGap),
      y: propY,
      w: propW,
      h: 26,
    }));

    const btnW = Math.min(262, safe.width - 32);
    startBtnRect = {
      x: Math.round(cx - btnW * 0.5),
      y: Math.round(m.vanishY + m.runwayH * 0.55 - 26),
      w: btnW,
      h: 56,
    };
  }

  function pointer(type, pt) {
    if (!layoutReady) layout(viewW, viewH);
    const m = getHighwayMetrics();

    if (type === 'pointerdown') {
      audio.unlock();
      eleganceAudio.preloadAll();

      // Top-right sound mute button
      if (hitRect(pt, soundRect)) {
        audio.toggleMute();
        eleganceAudio.syncMute();
        return;
      }

      if (phase === 'over') {
        if (resultBtnRect && hitRect(pt, resultBtnRect)) {
          eleganceAudio.playSfx('tap_flourish', 0.50, 1.0, 10);
          resetShow(true);
          return;
        }
        if (resultExtraBtnRect && hitRect(pt, resultExtraBtnRect)) {
          diffKey = diffKey === 'easy' ? 'master' : 'easy';
          progress.eleganceDiff = diffKey;
          eleganceAudio.playSfx('tap_flourish', 0.52, 1.05, 10);
          resetShow(true);
          return;
        }
        return;
      }

      if (phase === 'ready') {
        for (let i = 0; i < 2; i++) {
          if (hitRect(pt, diffPillRects[i])) {
            diffKey = i === 0 ? 'easy' : 'master';
            progress.eleganceDiff = diffKey;
            eleganceAudio.playSfx('tap_snap', 0.45, 1.05, 10);
            resetShow(false);
            return;
          }
        }
        for (let i = 0; i < COSTUME_PROPS.length; i++) {
          if (hitRect(pt, propPillRects[i])) {
            propIdx = i;
            progress.elegancePropIdx = i;
            eleganceAudio.playSfx('tap_clap', 0.45, 1.06, 10);
            triggerDancerMove(0, true, false);
            return;
          }
        }
        // Tapping anywhere else on Ready screen starts the 2-Key《节奏大师》show!
        eleganceAudio.playSfx('tap_flourish', 0.50, 1.0, 10);
        resetShow(true);
        return;
      }

      // Voluntary Curtain-Call Cash-Out (`🏆谢幕结算`) during nonstop Encore play!
      if (cashOutRect && hitRect(pt, cashOutRect)) {
        phase = 'over';
        activePointers.clear();
        eleganceAudio.stopBgm();
        progress.bestEleganceScore = Math.max(progress.bestEleganceScore || 0, score);
        progress.score = Math.max(progress.score || 0, score);
        eleganceAudio.playSfx('tap_flourish', 0.58, 1.04, 8);
        return;
      }

      // `phase === 'playing'`: Clean full-half screen split (`pt.x < viewW * 0.5 ? 0 : 1`)!
      const lane = pt.x < viewW * 0.5 ? 0 : 1;
      activePointers.set(pt.id ?? 0, {
        lane,
        lastX: pt.x,
        anchorX: pt.x,
        lastDir: 0,
      });
      laneKeyPress[lane] = 1.0;
      tryHitLane(lane, pt.x, 'tap', '', m);
      return;
    }

    if (type === 'pointermove') {
      if (phase !== 'playing') return;
      const pid = pt.id ?? 0;
      const info = activePointers.get(pid);
      if (!info) return;

      const lane = pt.x < viewW * 0.5 ? 0 : 1;
      const stepDx = pt.x - info.lastX;
      if (Math.abs(stepDx) > 0.5) {
        const curDir = stepDx > 0 ? 1 : -1;
        if (info.lastDir !== 0 && curDir !== info.lastDir) {
          // Thumb reversed direction (pendulum swing!) -> reset directional anchor cleanly!
          info.anchorX = info.lastX;
        }
        info.lastDir = curDir;
      }
      info.lastX = pt.x;

      // 1. Cross-center sweep (`左 → 右` or `右 → 左` across `viewW * 0.5`)
      if (lane !== info.lane) {
        const crossDir = lane === 1 ? 'right' : 'left';
        info.lane = lane;
        info.anchorX = pt.x;
        laneKeyPress[lane] = 1.0;
        laneFlash[lane] = Math.max(laneFlash[lane], 0.80);
        laneFlashGold[lane] = true;
        if (!tryHitLane(lane, pt.x, 'cross', crossDir, m)) {
          tryHitLane(lane, pt.x, 'flick', crossDir, m);
        }
        return;
      }

      // 2. Cumulative >= 14px directional swipe in arrow direction
      const travelDx = pt.x - info.anchorX;
      if (Math.abs(travelDx) >= 14) {
        const flickDir = travelDx > 0 ? 'right' : 'left';
        if (tryHitLane(lane, pt.x, 'flick', flickDir, m)) {
          info.anchorX = pt.x;
        }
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

    // Decay ballroom dancer & HUD visual springs
    dancerBounce = Math.max(0, dancerBounce - dt * 3.4);
    suitLeanX *= Math.pow(0.05, dt);
    roseLeanX *= Math.pow(0.05, dt);
    if (leftPoseTimer > 0) leftPoseTimer = Math.max(0, leftPoseTimer - dt);
    if (rightPoseTimer > 0) rightPoseTimer = Math.max(0, rightPoseTimer - dt);
    if (duetSpinTimer > 0) duetSpinTimer = Math.max(0, duetSpinTimer - dt);
    glassesGlint = Math.max(0, glassesGlint - dt * 2.4);
    briefcaseAngle *= Math.pow(0.05, dt);
    bouquetLift = Math.max(0, bouquetLift - dt * 2.5);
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
      laneFlash[k] = held ? Math.max(laneFlash[k], 0.46) : Math.max(0, laneFlash[k] - dt * 4.2);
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
      p.vy += 165 * dt;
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

    // Update active holds, auto-trigger held/dragged slides, & detect misses
    for (let i = 0; i < activeChart.length; i++) {
      const st = noteStates[i];
      const n = activeChart[i];

      if (st === 1) {
        // Forgiving Single-Thumb Hold: stays alive as long as ANY finger remains pressed!
        const endT = n.time + n.dur;
        const keepAlive = isAnyFingerPressed();
        if (keepAlive) {
          holdElapsed[i] += dt;
          holdTickTimers[i] += dt;
          laneFlash[n.lane] = 0.90;
          laneFlashGold[n.lane] = feverTimer > 0;
          laneKeyPress[n.lane] = 1.0;
          if (holdTickTimers[i] >= ELEGANCE_HALF_BEAT_SEC && songTime < endT - 0.05) {
            holdTickTimers[i] -= ELEGANCE_HALF_BEAT_SEC;
            awardHit(i, 'PERFECT', m, true, false);
          }
        }
        if (songTime >= endT - 0.04) {
          noteStates[i] = 2;
          awardHit(i, 'PERFECT', m, false, false);
        } else if (!keepAlive) {
          // Generous release forgiveness: >= 50% held or within 0.30s of tail end -> auto PERFECT!
          if (holdElapsed[i] >= n.dur * 0.50 || endT - songTime <= 0.30) {
            noteStates[i] = 2;
            awardHit(i, 'PERFECT', m, false, false);
          } else if (songTime - n.time > 0.28) {
            noteStates[i] = 2;
          }
        }
      } else if (st === 0) {
        // Auto-catch 'slide' or 'hold' when active thumb is held/dragged inside that lane within hit window!
        const autoWin = n.type === 'slide' ? preset.perfectWin * 1.15 : preset.perfectWin * 0.85;
        if ((n.type === 'slide' || n.type === 'hold') && Math.abs(songTime - n.time) <= autoWin) {
          if (isLaneCurrentlyHeld(n.lane)) {
            if (n.type === 'hold' && n.dur > 0) {
              noteStates[i] = 1;
              holdElapsed[i] = 0;
              holdTickTimers[i] = 0;
              awardHit(i, 'PERFECT', m, false, false);
            } else {
              noteStates[i] = 2;
              awardHit(i, 'PERFECT', m, false, true);
            }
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

    // Zero-Endpoint Seamless Encore Loop! Preserve combo, maxCombo, score & perfectCount into Encore Lap N!
    if (songTime >= ELEGANCE_DURATION) {
      encoreLap++;
      songTime = 0;
      currentAct = 1;
      noteStates.fill(0);
      holdTickTimers.fill(0);
      holdElapsed.fill(0);
      bgmStarted = eleganceAudio.startBgm(0);
      progress.bestEleganceScore = Math.max(progress.bestEleganceScore || 0, score);
      progress.score = Math.max(progress.score || 0, score);

      // Ignite golden Encore stage lights & celebratory duet pirouette!
      feverTimer = Math.max(feverTimer, 5.2);
      stageFlash = 0.95;
      duetSpinTimer = 0.56;
      glassesGlint = 1.0;
      bouquetLift = 1.0;
      spawnPetals(m.cx, m.vanishY - 34, 18, true);
      const multStr = (1 + encoreLap * 0.35).toFixed(2);
      stageBanner = {
        text: `🔥 安可狂热第 ${encoreLap} 轮 (得分倍率 ×${multStr} · COMBO不断档!)`,
        color: '#FDE047',
        timer: 2.8,
      };
      eleganceAudio.playSfx('tap_flourish', 0.58, 1.06, 8);
      juice.flash('#FDE047', 0.18, 0.11);
    }
  }

  // ==================== ZERO-GHOSTING (`C2D-06` SAFE) STAGE & 2K HIGHWAY RENDERING ====================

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
    const roses = [[-5, -6, '#E11D48'], [5, -6, '#FB7185'], [0, -10, '#FDE047']];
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
    ctx.fillStyle = '#0F172A';
    roundRectPath(ctx, -12, -8, 24, 17, 3.5);
    ctx.fill();
    ctx.fillStyle = '#1E293B';
    roundRectPath(ctx, -11, -7, 22, 9, 2.5);
    ctx.fill();
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 1.6;
    roundRectPath(ctx, -12, -8, 24, 17, 3.5);
    ctx.stroke();
    ctx.fillStyle = '#FDE047';
    ctx.fillRect(-3, -1, 6, 3.5);
    ctx.restore();
  }

  function drawRoseCrown(ctx, hx, hy, r) {
    const cy = hy - r * 0.78;
    ctx.save();
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.moveTo(hx - 11, cy + 4);
    ctx.lineTo(hx - 8, cy - 6);
    ctx.lineTo(hx - 3, cy);
    ctx.lineTo(hx, cy - 9);
    ctx.lineTo(hx + 3, cy);
    ctx.lineTo(hx + 8, cy - 6);
    ctx.lineTo(hx + 11, cy + 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#F43F5E';
    ctx.beginPath();
    ctx.arc(hx, cy + 1, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawSunglassesAndProp(ctx, hx, hy, r, prop, glint, spinCos, spinSin) {
    const faceShift = spinSin * r * 0.45;
    const fx = hx + faceShift;

    ctx.save();
    if (prop.topHat) {
      const ty = hy - r * 0.80;
      ctx.fillStyle = '#0F172A';
      roundRectPath(ctx, hx - r * 0.56, ty, r * 1.12, 5.5, 2.5);
      ctx.fill();
      roundRectPath(ctx, hx - r * 0.36, ty - 19, r * 0.72, 20, 3);
      ctx.fill();
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#FDE047';
      ctx.fillRect(hx - r * 0.36, ty - 5.5, r * 0.72, 4);
    }

    // Hide front face accessories cleanly during back half of 360° ballroom pirouette!
    if (spinCos < -0.15) {
      ctx.restore();
      return;
    }

    const gw = r * 0.48;
    const gh = r * 0.27;
    const gap = r * 0.11;
    const gy = hy - r * 0.08;

    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(fx - gap, gy);
    ctx.lineTo(fx + gap, gy);
    ctx.stroke();

    for (let s = -1; s <= 1; s += 2) {
      const lx = s < 0 ? fx - gap - gw : fx + gap;
      ctx.fillStyle = '#090D16';
      roundRectPath(ctx, lx, gy - gh * 0.5, gw, gh, 3.5);
      ctx.fill();
      ctx.strokeStyle = glint > 0.2 ? '#FFFBEB' : '#FACC15';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.fillStyle = `rgba(255, 255, 255, ${0.34 + glint * 0.55})`;
      ctx.beginPath();
      ctx.moveTo(lx + 3, gy + gh * 0.3);
      ctx.lineTo(lx + gw * 0.48, gy - gh * 0.35);
      ctx.lineTo(lx + gw * 0.72, gy - gh * 0.35);
      ctx.lineTo(lx + 7, gy + gh * 0.3);
      ctx.closePath();
      ctx.fill();
    }

    // Suit Gentleman Bowtie & Crisp White Shirt V-Collar
    const by = hy + r * 0.35;
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.moveTo(fx - 7, by - 2);
    ctx.lineTo(fx + 7, by - 2);
    ctx.lineTo(fx, by + 11);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = prop.bowtie;
    ctx.beginPath();
    ctx.moveTo(fx, by);
    ctx.lineTo(fx - 8.5, by - 5);
    ctx.lineTo(fx - 8.5, by + 5);
    ctx.closePath();
    ctx.moveTo(fx, by);
    ctx.lineTo(fx + 8.5, by - 5);
    ctx.lineTo(fx + 8.5, by + 5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.arc(fx, by, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawSpotlightCone(ctx, topX, topY, floorY, r, g, b, alpha) {
    // Layered pure-rgba spotlight cones + floor puddle (zero CanvasGradient -> 100% immune to C2D-06!)
    fillQuad(ctx, topX - 18, topX + 18, topY, topX + 66, topX - 66, floorY, `rgba(${r}, ${g}, ${b}, ${alpha * 0.48})`);
    fillQuad(ctx, topX - 9, topX + 9, topY, topX + 38, topX - 38, floorY, `rgba(${r}, ${g}, ${b}, ${alpha * 0.68})`);
    ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${Math.min(0.45, alpha * 0.95)})`;
    ctx.beginPath();
    ctx.ellipse(topX, floorY - 1, 52, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawStageBackdropAndDancers(ctx, w, m, energy, beatFloat) {
    const actCfg = ACT_INFO[currentAct] || ACT_INFO[1];
    const isFever = feverTimer > 0;

    // 1. Subtle rain streaks in the upper ballroom night sky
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

    // 2. Twin Ballroom Spotlights aligned above Left Key (`black`) & Right Key (`pink`)!
    const stageFloorY = m.vanishY - 2;
    const suitBaseX = m.cx - Math.min(72, w * 0.188);
    const roseBaseX = m.cx + Math.min(72, w * 0.188);
    const isEncoreGold = isFever || encoreLap > 0;
    const spotAlpha = 0.22 + energy * 0.24 + (isEncoreGold ? 0.14 : 0);

    const [lr, lg, lb] = isEncoreGold ? [253, 224, 71] : actCfg.leftSpot;
    const [rr, rg, rb] = encoreLap > 0 ? [251, 146, 60] : actCfg.rightSpot;
    drawSpotlightCone(ctx, suitBaseX, m.safe.top, stageFloorY, lr, lg, lb, spotAlpha);
    drawSpotlightCone(ctx, roseBaseX, m.safe.top, stageFloorY, rr, rg, rb, spotAlpha + 0.04);

    // 3. Real 20Hz Audio RMS Equalizer Horizon behind the Eggy duet
    const eqCount = 16;
    const eqSpan = m.topHalfW * 2.6;
    const eqStep = eqSpan / eqCount;
    const eqStartX = m.cx - eqSpan * 0.5;
    for (let i = 0; i < eqCount; i++) {
      const wave = Math.abs(Math.sin(beatFloat * Math.PI + i * 0.52));
      const barH = 8 + (energy * 34 + wave * 15) * (isEncoreGold ? 1.32 : 1.0);
      const bx = eqStartX + i * eqStep + 1.5;
      const bw = Math.max(3, eqStep - 3);
      ctx.fillStyle = isEncoreGold ? '#B45309' : '#0369A1';
      ctx.fillRect(bx, stageFloorY - barH, bw, barH);
      ctx.fillStyle = isEncoreGold ? '#FDE047' : (i < 8 ? '#38BDF8' : '#F472B6');
      ctx.fillRect(bx, stageFloorY - barH, bw, Math.min(barH, 5));
    }

    // 360° Ballroom Spin math (`duetSpinTimer > 0`)
    const spinning = duetSpinTimer > 0;
    const spinProg = spinning ? (1 - duetSpinTimer / 0.56) : 0;
    const spinAng = spinProg * Math.PI * 2;
    const spinCos = spinning ? Math.cos(spinAng) : 1;
    const spinSin = spinning ? Math.sin(spinAng) : 0;
    const spinLeap = spinning ? Math.sin(spinProg * Math.PI) * 14 : 0;
    const spinSquashX = spinning ? (0.70 + 0.30 * Math.abs(spinCos)) : 1;

    const beatBob = Math.abs(Math.sin(beatFloat * Math.PI)) * 5.5 + dancerBounce * 6.5;
    const eggySize = clamp(m.vanishY - m.headerTop - 22, 68, 92);
    const prop = COSTUME_PROPS[propIdx] || COSTUME_PROPS[0];

    // 4. Left Stage Star: Suit Black Eggy (`black`) -> matches Left Key (`左拍 💼`)
    const suitPose = (leftPoseTimer > 0 || spinning || isFever) ? 'pose' : 'std';
    const suitImg = assets.getEggy('black', suitPose);
    const sx = suitBaseX + suitLeanX + (spinning ? spinSin * 10 : 0);
    const sy = stageFloorY - eggySize * 0.48 - beatBob - spinLeap;

    if (spinning) {
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.72)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(sx, sy + 6, eggySize * 0.56, 11, -0.14, 0, Math.PI * 2);
      ctx.stroke();
    }

    drawSprite(ctx, suitImg, sx, sy, eggySize, eggySize, {
      rot: Math.sin(beatFloat * Math.PI) * 0.05 + suitLeanX * 0.012,
      scaleX: spinSquashX * (1 + dancerBounce * 0.05),
      scaleY: 1 - dancerBounce * 0.03,
      shadow: true,
    });
    drawSunglassesAndProp(ctx, sx, sy, eggySize * 0.44, prop, glassesGlint, spinCos, spinSin);

    if (prop.fishMode) {
      drawSprite(
        ctx,
        assets.getProp('prop_fish'),
        sx - eggySize * 0.44 * spinCos,
        sy + 7,
        36,
        36,
        { rot: -0.5 + briefcaseAngle },
      );
    } else {
      drawBriefcase(ctx, sx - eggySize * 0.44 * spinCos, sy + 8, -0.16 + briefcaseAngle, 0.84);
    }

    // 5. Right Stage Star: Rose Pink Eggy (`pink`) -> matches Right Key (`右拍 🌹`)
    const rosePose = (rightPoseTimer > 0 || spinning || isFever) ? 'pose' : 'std';
    const roseImg = assets.getEggy('pink', rosePose);
    const rx = roseBaseX + roseLeanX - (spinning ? spinSin * 10 : 0);
    const ry = stageFloorY - eggySize * 0.48 - beatBob * 0.92 - spinLeap;

    if (spinning) {
      ctx.strokeStyle = 'rgba(251, 113, 133, 0.75)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(rx, ry + 6, eggySize * 0.56, 11, 0.14, 0, Math.PI * 2);
      ctx.stroke();
    }

    drawSprite(ctx, roseImg, rx, ry, eggySize, eggySize, {
      rot: -Math.sin(beatFloat * Math.PI) * 0.06 + roseLeanX * 0.012,
      scaleX: spinSquashX * (1 + dancerBounce * 0.05),
      scaleY: 1 - dancerBounce * 0.03,
      shadow: true,
    });
    drawRoseCrown(ctx, rx, ry, eggySize * 0.44);
    drawRoseBouquet(
      ctx,
      rx + eggySize * 0.42 * spinCos,
      ry + 4 - bouquetLift * 9,
      0.24 + bouquetLift * 0.28,
      0.86,
    );
  }

  function drawRhythmMasterHighway(ctx, m, beatFloat, clockT) {
    const isFever = feverTimer > 0;
    const preset = getPreset();
    const projTop = projectNorm(0, m);
    const projMid = projectNorm(0.62, m);
    const projFlare = projectNorm(0.86, m);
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
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(topL - 3, m.vanishY);
    ctx.lineTo(endL - 5, projEnd.y);
    ctx.moveTo(topR + 3, m.vanishY);
    ctx.lineTo(endR + 5, projEnd.y);
    ctx.stroke();

    // 2. Opaque Layered 3D Perspective Sapphire Highway Deck (100% immune to C2D-06!)
    fillQuad(
      ctx,
      topL, topR, m.vanishY,
      endR, endL, projEnd.y,
      isFever ? '#130D2E' : '#061028',
    );
    fillQuad(
      ctx,
      topL + 3, topR - 3, m.vanishY + 2,
      botR - 4, botL + 4, m.judgeY,
      isFever ? '#1E1446' : '#09193A',
    );

    // Subtle Left (Sapphire) & Right (Rose-Sapphire) lane tint + Layered Laser Columns on Hit!
    for (let k = 0; k < LANE_COUNT; k++) {
      const eTop = laneEdgesAt(k, projTop, m);
      const eMid = laneEdgesAt(k, projMid, m);
      const eFlr = laneEdgesAt(k, projFlare, m);
      const eBot = laneEdgesAt(k, projBot, m);

      fillQuad(
        ctx,
        eTop.x0, eTop.x1, m.vanishY,
        eBot.x1, eBot.x0, m.judgeY,
        k === 0 ? 'rgba(56, 189, 248, 0.045)' : 'rgba(244, 114, 182, 0.045)',
      );

      if (laneFlash[k] > 0.01) {
        const a = laneFlash[k];
        const gold = laneFlashGold[k] || isFever;
        const rgb = gold ? '253, 224, 71' : (k === 0 ? '0, 229, 255' : '244, 114, 182');
        fillQuad(ctx, eTop.x0, eTop.x1, m.vanishY, eBot.x1, eBot.x0, m.judgeY, `rgba(${rgb}, ${a * 0.13})`);
        fillQuad(ctx, eMid.x0, eMid.x1, projMid.y, eBot.x1, eBot.x0, m.judgeY, `rgba(${rgb}, ${a * 0.20})`);
        fillQuad(ctx, eFlr.x0, eFlr.x1, projFlare.y, eBot.x1, eBot.x0, m.judgeY, `rgba(${rgb}, ${a * 0.28})`);
      }
    }

    // 3. Scrolling Perspective Horizontal Beat Grid Lines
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
        : 'rgba(148, 163, 184, 0.12)';
      ctx.lineWidth = isBar ? 1.7 : 1.0;
      ctx.beginPath();
      ctx.moveTo(m.cx - pr.halfW, pr.y);
      ctx.lineTo(m.cx + pr.halfW, pr.y);
      ctx.stroke();
    }

    // 4. Prominent Center Lane Divider Beam (`左大键 | 右大键`) + Metallic Outer Rails
    ctx.strokeStyle = isFever ? 'rgba(253, 224, 71, 0.55)' : 'rgba(56, 189, 248, 0.52)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(m.cx, m.vanishY);
    ctx.lineTo(m.cx, projEnd.y);
    ctx.stroke();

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

    // 5. 2 Ultra-Wide Luminous 3D Key Pads below `judgeY` (`左拍 💼` | `右拍 🌹`)
    // Rendered with crisp layered opaque hex trapezoids (zero CanvasGradient!)
    for (let k = 0; k < LANE_COUNT; k++) {
      const eJ = laneEdgesAt(k, projBot, m);
      const eEnd = laneEdgesAt(k, projEnd, m);
      const press = laneKeyPress[k];
      const pressShift = press * 3.5;
      const active = press > 0.22;
      const goldActive = active && (isFever || laneFlashGold[k]);

      const padTopY = m.judgeY + 7 + pressShift;
      const padBotY = projEnd.y - 2 + pressShift;
      const padMidY = lerp(padTopY, padBotY, 0.72);
      const padSpecY = lerp(padTopY, padBotY, 0.24);

      const x0T = eJ.x0 + 3.5;
      const x1T = eJ.x1 - 3.5;
      const x0B = eEnd.x0 + 4.5;
      const x1B = eEnd.x1 - 4.5;
      const x0M = lerp(x0T, x0B, 0.72);
      const x1M = lerp(x1T, x1B, 0.72);
      const x0S = lerp(x0T, x0B, 0.24);
      const x1S = lerp(x1T, x1B, 0.24);

      const bevelHex = active ? (goldActive ? '#78350F' : '#075985') : '#050C1F';
      const faceHex = active ? (goldActive ? '#FDE047' : '#00E5FF') : (k === 0 ? '#142B59' : '#1A2957');
      const specHex = active ? (goldActive ? '#FEF9C3' : '#CFFAFE') : (k === 0 ? '#214485' : '#2C3F7D');

      // Dark 3D bevel base trapezoid
      fillQuad(ctx, x0T, x1T, padTopY + 3, x1B, x0B, padBotY + 3, bevelHex);
      // Main bright key face trapezoid
      fillQuad(ctx, x0T, x1T, padTopY, x1M, x0M, padMidY, faceHex);
      // Lower bevel facet
      fillQuad(
        ctx,
        x0M, x1M, padMidY,
        x1B, x0B, padBotY,
        active ? (goldActive ? '#D97706' : '#0284C7') : '#0D1D3E',
      );
      // Top specular highlight strip
      fillQuad(ctx, x0T + 3, x1T - 3, padTopY + 2, x1S - 3, x0S + 3, padSpecY, specHex);

      // Crisp Key Pad Border
      ctx.strokeStyle = active
        ? '#FFFFFF'
        : (isFever ? 'rgba(253, 224, 71, 0.60)' : (k === 0 ? 'rgba(56, 189, 248, 0.58)' : 'rgba(244, 114, 182, 0.55)'));
      ctx.lineWidth = active ? 2.4 : 1.6;
      ctx.beginPath();
      ctx.moveTo(x0T, padTopY);
      ctx.lineTo(x1T, padTopY);
      ctx.lineTo(x1B, padBotY);
      ctx.lineTo(x0B, padBotY);
      ctx.closePath();
      ctx.stroke();

      // Stylish Key Label (`左拍 💼` / `右拍 🌹`)
      const keyCx = (eJ.cx + eEnd.cx) * 0.5;
      const keyCy = (padTopY + padBotY) * 0.5 + 1;
      ctx.fillStyle = active ? '#041026' : '#E0F2FE';
      ctx.font = '900 16px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(KEY_LABELS[k], keyCx, keyCy);
    }

    // 6. Glowing Cyan/Gold Judgment Line & 2 Ultra-Wide Target Receptor Slots at `judgeY`!
    const imminentLane = [false, false];
    if (phase === 'playing') {
      for (let i = 0; i < activeChart.length; i++) {
        if (noteStates[i] !== 0) continue;
        const dtNote = activeChart[i].time - songTime;
        if (dtNote >= -0.08 && dtNote <= 0.36) {
          imminentLane[activeChart[i].lane] = true;
        }
      }
    }

    ctx.strokeStyle = isFever ? 'rgba(253, 224, 71, 0.55)' : 'rgba(0, 229, 255, 0.55)';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(botL - 2, m.judgeY);
    ctx.lineTo(botR + 2, m.judgeY);
    ctx.stroke();

    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(botL, m.judgeY);
    ctx.lineTo(botR, m.judgeY);
    ctx.stroke();

    for (let k = 0; k < LANE_COUNT; k++) {
      const eJ = laneEdgesAt(k, projBot, m);
      const pop = laneHitPop[k];
      const slotW = eJ.w * (0.88 + pop * 0.06);
      const slotH = 20 + pop * 6;

      ctx.save();
      ctx.translate(eJ.cx, m.judgeY);
      if (imminentLane[k] || pop > 0.1) {
        ctx.fillStyle = isFever ? 'rgba(253, 224, 71, 0.32)' : 'rgba(0, 229, 255, 0.32)';
        roundRectPath(ctx, -slotW * 0.5 - 4, -slotH * 0.5 - 4, slotW + 8, slotH + 8, 9);
        ctx.fill();
      }

      ctx.fillStyle = '#08142E';
      roundRectPath(ctx, -slotW * 0.5, -slotH * 0.5, slotW, slotH, 7);
      ctx.fill();

      ctx.strokeStyle = (pop > 0.15 || imminentLane[k])
        ? '#FFFBEB'
        : (isFever ? '#FDE047' : '#00E5FF');
      ctx.lineWidth = (pop > 0.15 || imminentLane[k]) ? 2.8 : 2.0;
      ctx.stroke();

      // Subtle inner target bar
      ctx.fillStyle = (pop > 0.15 || imminentLane[k]) ? '#FFFFFF' : 'rgba(103, 232, 249, 0.45)';
      roundRectPath(ctx, -slotW * 0.24, -2, slotW * 0.48, 4, 2);
      ctx.fill();
      ctx.restore();
    }

    // 7. Falling 3D Perspective《节奏大师》2-Key Bricks & Hold Ribbons!
    if (phase === 'ready') {
      drawHoldRibbon3D(ctx, 1, 0.24, 0.52, false, m);
      drawNoteBrick3D(ctx, 1, 0.52, 'hold', '', false, m);
      drawNoteBrick3D(ctx, 0, 0.72, 'tap', '', true, m);
      drawNoteBrick3D(ctx, 1, 0.88, 'slide', 'right', true, m);
      ctx.restore();
      return;
    }

    // Pass A: Emerald-Green Hold Ribbons first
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

    // Pass B: 3D Beveled Note Bricks (far -> near)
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

    const insetT = eTail.w * 0.18;
    const insetH = eHead.w * 0.18;

    ctx.save();
    // Layered translucent emerald ribbon + bright inner energy track (zero CanvasGradient!)
    fillQuad(
      ctx,
      eTail.x0 + insetT, eTail.x1 - insetT, pTail.y,
      eHead.x1 - insetH, eHead.x0 + insetH, pHead.y,
      isHeld ? 'rgba(16, 185, 129, 0.72)' : 'rgba(16, 185, 129, 0.46)',
    );
    const coreInsetT = eTail.w * 0.34;
    const coreInsetH = eHead.w * 0.34;
    fillQuad(
      ctx,
      eTail.x0 + coreInsetT, eTail.x1 - coreInsetT, pTail.y,
      eHead.x1 - coreInsetH, eHead.x0 + coreInsetH, pHead.y,
      isHeld ? 'rgba(254, 240, 138, 0.52)' : 'rgba(167, 243, 208, 0.34)',
    );

    // Emerald side rails
    ctx.strokeStyle = isHeld ? '#ECFDF5' : '#34D399';
    ctx.lineWidth = isHeld ? 2.8 : 2.0;
    ctx.beginPath();
    ctx.moveTo(eTail.x0 + insetT, pTail.y);
    ctx.lineTo(eHead.x0 + insetH, pHead.y);
    ctx.moveTo(eTail.x1 - insetT, pTail.y);
    ctx.lineTo(eHead.x1 - insetH, pHead.y);
    ctx.stroke();

    // Animated green-gold electric lightning spine when held!
    ctx.strokeStyle = isHeld ? '#FEF08A' : '#D1FAE5';
    ctx.lineWidth = Math.max(2.2, (isHeld ? 4.2 : 3.0) * pHead.scale);
    ctx.beginPath();
    if (isHeld) {
      const steps = 6;
      for (let s = 0; s <= steps; s++) {
        const f = s / steps;
        const lx = lerp(eTail.cx, eHead.cx, f);
        const ly = lerp(pTail.y, pHead.y, f);
        const jitter = (s === 0 || s === steps)
          ? 0
          : Math.sin(uiTime * 42 + s * 2.3) * (6 * lerp(pTail.scale, pHead.scale, f));
        if (s === 0) ctx.moveTo(lx, ly);
        else ctx.lineTo(lx + jitter, ly);
      }
    } else {
      ctx.moveTo(eTail.cx, pTail.y);
      ctx.lineTo(eHead.cx, pHead.y);
    }
    ctx.stroke();

    // 3D Beveled Emerald End Cap at `pTail`
    const capW = eTail.w - insetT * 2;
    const capH = Math.max(7, 13 * pTail.scale);
    const capX = eTail.x0 + insetT;
    const capY = pTail.y - capH * 0.5;
    ctx.fillStyle = '#064E3B';
    roundRectPath(ctx, capX, capY + 2.5, capW, capH, 4);
    ctx.fill();
    ctx.fillStyle = '#10B981';
    roundRectPath(ctx, capX, capY, capW, capH, 4);
    ctx.fill();
    ctx.fillStyle = '#D1FAE5';
    roundRectPath(ctx, capX + 4, capY + 1.5, Math.max(4, capW - 8), Math.max(2, capH * 0.34), 2);
    ctx.fill();
    ctx.restore();
  }

  /**
   * Draws an ultra-crisp 2-Key《节奏大师》3D Beveled Brick using layered opaque hex shapes
   * (zero per-frame `createLinearGradient` -> 60fps zero-GC & 100% immune to `C2D-06` ghosting!):
   * - `'tap'`: Ice-Blue 3D Brick (`#00E5FF`)
   * - `'hold'`: Emerald-Green 3D Brick (`#10B981`)
   * - `'slide'`: Golden Cross-Swipe Brick (`#FDE047` with `▶▶ 右划` / `◀◀ 左划`)
   */
  function drawNoteBrick3D(ctx, lane, norm, type, dir, inSweet, m) {
    const pr = projectNorm(norm, m);
    const edge = laneEdgesAt(lane, pr, m);
    const bw = edge.w * 0.88;
    const bh = Math.max(10, 27 * pr.scale);
    const x = edge.cx - bw * 0.5;
    const y = pr.y - bh * 0.5;
    const rad = Math.max(3.5, 7 * pr.scale);

    let specHex = '#CFFAFE';
    let faceHex = '#00E5FF';
    let shadeHex = '#0284C7';
    let bevelHex = '#075985';
    let glowCol = 'rgba(0, 229, 255, 0.34)';

    if (type === 'hold') {
      specHex = '#D1FAE5';
      faceHex = '#10B981';
      shadeHex = '#059669';
      bevelHex = '#064E3B';
      glowCol = 'rgba(52, 211, 153, 0.38)';
    } else if (type === 'slide') {
      specHex = '#FEF9C3';
      faceHex = '#FDE047';
      shadeHex = '#D97706';
      bevelHex = '#78350F';
      glowCol = 'rgba(253, 224, 71, 0.44)';
    }

    ctx.save();

    // Subtle cross-center golden sweep guide bridge on approaching 'slide' bricks
    if (type === 'slide' && norm > 0.32) {
      const bridgeH = Math.max(4, bh * 0.34);
      const bx0 = lane === 1 ? m.cx - 8 * pr.scale : x + bw * 0.5;
      const bx1 = lane === 1 ? x + bw * 0.5 : m.cx + 8 * pr.scale;
      ctx.fillStyle = 'rgba(253, 224, 71, 0.28)';
      roundRectPath(ctx, Math.min(bx0, bx1), pr.y - bridgeH * 0.5, Math.abs(bx1 - bx0), bridgeH, bridgeH * 0.5);
      ctx.fill();
    }

    // 1. Outer Neon Halo
    ctx.fillStyle = inSweet ? 'rgba(255, 255, 255, 0.46)' : glowCol;
    roundRectPath(ctx, x - 3.5, y - 3, bw + 7, bh + 7.5, rad + 2);
    ctx.fill();

    // 2. Dark 3D Extruded Bottom Bevel Base (Opaque Hex)
    const lipH = Math.max(2.5, 5 * pr.scale);
    ctx.fillStyle = bevelHex;
    roundRectPath(ctx, x, y + lipH, bw, bh, rad);
    ctx.fill();

    // 3. Lower Shaded Brick Body (Opaque Hex)
    ctx.fillStyle = shadeHex;
    roundRectPath(ctx, x, y, bw, bh, rad);
    ctx.fill();

    // 4. Main Bright Upper Brick Face (Opaque Hex)
    ctx.fillStyle = faceHex;
    roundRectPath(ctx, x, y, bw, Math.max(6, bh * 0.76), rad);
    ctx.fill();

    // 5. Crisp Top Specular White/Pastel Strip (Opaque Hex)
    const specPad = Math.max(4, 7 * pr.scale);
    if (bw > specPad * 2 + 4) {
      ctx.fillStyle = specHex;
      roundRectPath(
        ctx,
        x + specPad,
        y + Math.max(1.5, 2.2 * pr.scale),
        bw - specPad * 2,
        Math.max(2, bh * 0.22),
        Math.max(1.5, rad * 0.5),
      );
      ctx.fill();
    }

    // 6. Specular Rim Stroke
    ctx.strokeStyle = inSweet ? '#FFFFFF' : specHex;
    ctx.lineWidth = Math.max(1.4, 2.3 * pr.scale);
    roundRectPath(ctx, x, y, bw, bh, rad);
    ctx.stroke();

    // 7. Inner Emblem: Crystal Core Bar for Tap/Hold, or Bold `▶▶ 右划` / `◀◀ 左划` for Golden Slide!
    if (type === 'slide') {
      const slideLabel = dir === 'left'
        ? (pr.scale >= 0.56 ? '◀◀ 左划' : '◀◀')
        : (pr.scale >= 0.56 ? '▶▶ 右划' : '▶▶');
      const pillW = Math.min(bw * 0.76, Math.max(32, 92 * pr.scale));
      const pillH = Math.max(8, bh * 0.62);
      ctx.fillStyle = '#451A03';
      roundRectPath(ctx, edge.cx - pillW * 0.5, pr.y - pillH * 0.5, pillW, pillH, pillH * 0.5);
      ctx.fill();

      ctx.fillStyle = '#FEF9C3';
      ctx.font = `900 ${Math.max(9, Math.round(13.5 * pr.scale))}px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(slideLabel, edge.cx, pr.y + 0.5, pillW - 6);
    } else {
      const coreW = bw * 0.54;
      const coreH = Math.max(3, bh * 0.26);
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
    const soundX = Math.min(w - 30, safe.right - 22);

    // 1. Top-Left Score Badge
    drawBadge(ctx, safe.left + 52, hudY, `🎵 ${score.toLocaleString()}`, {
      bg: 'rgba(8, 15, 36, 0.92)',
      color: '#FDE047',
      border: '#00E5FF',
      fontSize: 13,
      h: 27,
      padX: 9,
      maxWidth: 102,
    });

    // 2. Voluntary Curtain-Call Cash-Out Chip (`🏆谢幕结算`) during active gameplay!
    if (phase === 'playing') {
      cashOutRect = drawCashOutChip(ctx, soundX - 75, hudY, '🏆谢幕结算', {
        w: 82,
        h: 27,
      });
    } else {
      cashOutRect = null;
    }

    // 3. Top-Center FEVER / Encore / Act Pill (cleanly fitted between Score and CashOut/Mute!)
    const centerLeft = safe.left + 106;
    const centerRight = cashOutRect ? (soundX - 75 - 46) : (soundX - 28);
    const centerPillX = (centerLeft + centerRight) * 0.5;
    const maxCenterW = Math.max(72, centerRight - centerLeft);
    let actLabel;
    if (isFever) {
      actLabel = encoreLap > 0
        ? `👑安可${encoreLap}·${Math.ceil(feverTimer)}s`
        : `👑FEVER×2·${Math.ceil(feverTimer)}s`;
    } else if (encoreLap > 0) {
      actLabel = `🔥安可${encoreLap}轮 ×${(1 + encoreLap * 0.35).toFixed(2)}`;
    } else {
      actLabel = (ACT_INFO[currentAct] || ACT_INFO[1]).label;
    }

    if (maxCenterW >= 74) {
      drawBadge(ctx, centerPillX, hudY, actLabel, {
        bg: (isFever || encoreLap > 0) ? 'rgba(180, 83, 9, 0.94)' : 'rgba(8, 15, 36, 0.90)',
        color: '#FFFBEB',
        border: (isFever || encoreLap > 0) ? '#FDE047' : 'rgba(56, 189, 248, 0.48)',
        fontSize: 11.5,
        h: 27,
        padX: 8,
        maxWidth: maxCenterW,
      });
    }

    // 4. Top-Right Mute Button
    soundRect = drawSoundButton(ctx, soundX, hudY, audio.muted);

    // 5. Opaque-Layered Song Progress + FEVER Mini-Bar (`safe.top + 35`, zero CanvasGradient!)
    const barW = Math.min(safe.width - 12, 346);
    const barX = (w - barW) * 0.5;
    const barY = safe.top + 35;
    const songProg = phase === 'playing' ? clamp(songTime / ELEGANCE_DURATION, 0, 1) : (phase === 'over' ? 1 : 0);

    ctx.fillStyle = '#0F1E3D';
    roundRectPath(ctx, barX, barY, barW, 4.5, 2.25);
    ctx.fill();
    if (songProg > 0) {
      const fillW = Math.max(6, barW * songProg);
      ctx.fillStyle = (isFever || encoreLap > 0) ? '#FDE047' : '#00E5FF';
      roundRectPath(ctx, barX, barY, fillW, 4.5, 2.25);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      roundRectPath(ctx, barX + 1, barY + 0.7, Math.max(4, fillW - 2), 1.4, 0.7);
      ctx.fill();
    }

    // FEVER Charge Gauge directly under progress bar during gameplay
    if (phase === 'playing') {
      const fProg = isFever ? clamp(feverTimer / 6.8, 0, 1) : feverGauge;
      if (fProg > 0.01) {
        const fy = barY + 6;
        ctx.fillStyle = '#141B33';
        roundRectPath(ctx, barX + 36, fy, barW - 72, 3, 1.5);
        ctx.fill();
        ctx.fillStyle = isFever ? '#FDE047' : '#34D399';
        roundRectPath(ctx, barX + 36, fy, Math.max(6, (barW - 72) * fProg), 3, 1.5);
        ctx.fill();
      }
    }

    // 5b. Compact Zeigarnik Endless Milestone Strip (`safe.top + 54`)
    drawZeigarnikBar(ctx, cx, safe.top + 54, endlessGoal, score, {
      w: Math.min(284, safe.width - 18),
      h: 19,
    });

    // 6. Ready Overlay: Difficulty Switch (`🌱 单手轻松` / `🔥 单手大师`), Costume Pills & Start Button!
    if (phase === 'ready') {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const diffs = [DIFF_PRESETS.easy, DIFF_PRESETS.master];
      for (let i = 0; i < 2; i++) {
        const r = diffPillRects[i];
        const active = diffKey === diffs[i].id;
        ctx.fillStyle = active ? (i === 0 ? '#00E5FF' : '#FDE047') : '#08122A';
        roundRectPath(ctx, r.x, r.y, r.w, r.h, 15);
        ctx.fill();
        ctx.strokeStyle = active ? '#FFFFFF' : 'rgba(56, 189, 248, 0.48)';
        ctx.lineWidth = active ? 2.2 : 1.2;
        ctx.stroke();
        ctx.fillStyle = active ? '#041026' : '#E0F2FE';
        ctx.font = '900 13px "PingFang SC", system-ui, sans-serif';
        ctx.fillText(diffs[i].label, r.x + r.w * 0.5, r.y + r.h * 0.5 + 0.5);
      }

      for (let i = 0; i < COSTUME_PROPS.length; i++) {
        const r = propPillRects[i];
        const active = propIdx === i;
        ctx.fillStyle = active ? '#FDE047' : '#08122A';
        roundRectPath(ctx, r.x, r.y, r.w, r.h, 13);
        ctx.fill();
        ctx.strokeStyle = active ? '#FFFBEB' : 'rgba(255, 255, 255, 0.28)';
        ctx.lineWidth = active ? 1.8 : 1.1;
        ctx.stroke();
        ctx.fillStyle = active ? '#1E1B4B' : '#CBD5E1';
        ctx.font = `${active ? '900' : '700'} 11.5px "PingFang SC", system-ui, sans-serif`;
        ctx.fillText(COSTUME_PROPS[i].label, r.x + r.w * 0.5, r.y + r.h * 0.5 + 0.5);
      }

      const legY = startBtnRect.y - 26;
      drawBadge(ctx, cx, legY, '👍 单手大拇指：无尽安可不断连 · 随时点谢幕结算!', {
        bg: '#071026',
        color: '#E0F2FE',
        border: '#00E5FF',
        fontSize: 11.5,
        h: 26,
        padX: 12,
        maxWidth: safe.width - 12,
      });

      const pulse = 1 + Math.sin(uiTime * 5.0) * 0.028;
      ctx.save();
      ctx.translate(cx, startBtnRect.y + startBtnRect.h * 0.5);
      ctx.scale(pulse, pulse);
      ctx.translate(-cx, -(startBtnRect.y + startBtnRect.h * 0.5));
      drawPillButton(ctx, startBtnRect, '单手开弹《优雅》 ▶', {
        icon: '🎹',
        bg: '#FDE047',
        bgBottom: '#F59E0B',
        text: '#1E1B4B',
        fontSize: 19,
        shimmer: uiTime,
      });
      ctx.restore();

      drawFeedFingerCue(ctx, cx, startBtnRect.y + startBtnRect.h + 26, uiTime, '单手点任意处立即开弹!');
      ctx.restore();
      return;
    }

    // 7. Playing State: Metallic PERFECT / GREAT × COMBO Center Bursts!
    const centerY = m.vanishY + m.runwayH * 0.34;
    if (combo >= 2) {
      const cScale = 1 + comboPop * 0.24;
      ctx.save();
      ctx.translate(cx, centerY - 26);
      ctx.scale(cScale, cScale);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      ctx.font = '900 13px "PingFang SC", system-ui, sans-serif';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#04091A';
      ctx.strokeText('COMBO', 0, -17);
      ctx.fillStyle = (isFever || encoreLap > 0) ? '#FDE047' : '#67E8F9';
      ctx.fillText('COMBO', 0, -17);

      ctx.font = '900 36px "Arial Black", "PingFang SC", system-ui, sans-serif';
      ctx.lineWidth = 7;
      ctx.strokeStyle = '#04091A';
      ctx.strokeText(`${combo}`, 0, 8);
      ctx.fillStyle = (isFever || encoreLap > 0) ? '#FEF08A' : '#FFFFFF';
      ctx.fillText(`${combo}`, 0, 8);
      ctx.restore();
    }

    if (centerJudge.timer > 0) {
      const jScale = 1 + Math.sin(centerJudge.pop * Math.PI) * 0.30;
      ctx.save();
      ctx.globalAlpha = Math.min(1, centerJudge.timer * 3.2);
      ctx.translate(cx, centerY + 18);
      ctx.scale(jScale, jScale);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      if (centerJudge.text === 'PERFECT') {
        drawFivePointStar(ctx, -68, -1, 7.5, 3.2, '#FDE047');
        drawFivePointStar(ctx, 68, -1, 7.5, 3.2, '#FDE047');
      }

      ctx.font = '900 27px "Arial Black", "PingFang SC", system-ui, sans-serif';
      ctx.lineWidth = 6.5;
      ctx.strokeStyle = '#04091A';
      ctx.strokeText(centerJudge.text, 0, 0);
      ctx.fillStyle = centerJudge.color;
      ctx.fillText(centerJudge.text, 0, 0);

      if (centerJudge.sub) {
        ctx.font = '900 12.5px "PingFang SC", system-ui, sans-serif';
        ctx.lineWidth = 4;
        ctx.strokeText(centerJudge.sub, 0, 21);
        ctx.fillStyle = '#FEF08A';
        ctx.fillText(centerJudge.sub, 0, 21);
      }
      ctx.restore();
    }

    if (stageBanner.timer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, stageBanner.timer * 2.5);
      drawBadge(ctx, cx, m.vanishY + 18, stageBanner.text, {
        bg: '#08122A',
        color: stageBanner.color,
        border: '#FDE047',
        fontSize: 12,
        h: 26,
        padX: 12,
        maxWidth: safe.width - 20,
      });
      ctx.restore();
    }
  }

  function computeGradeCard() {
    const totalJudged = Math.max(1, perfectCount + greatCount + goodCount + missCount);
    const hitRate = (perfectCount + greatCount + goodCount) / totalJudged;
    const suitImg = assets.getEggy('black', 'pose');
    const encoreNote = encoreLap > 0 ? `安可连弹 ${encoreLap + 1} 轮 · ` : '';

    if (missCount === 0 || hitRate >= 0.93) {
      return {
        title: '👑 SSS · 单手节奏大师!',
        badge: `最高 ${maxCombo} 连击 · ${encoreLap > 0 ? `安可×${encoreLap}轮全开` : 'FULL COMBO 级优雅'}!`,
        subtitle: `${encoreNote}PERFECT ${perfectCount} · GREAT ${greatCount} · 优雅永不过时`,
        img: suitImg,
        accent: '#FDE047',
      };
    }
    if (hitRate >= 0.76) {
      return {
        title: '🎩 SS · 灵魂单手琴师!',
        badge: `最高 ${maxCombo} 连击 · 命中率 ${Math.round(hitRate * 100)}%`,
        subtitle: `${encoreNote}PERFECT ${perfectCount} · GREAT ${greatCount} · 全场起立鼓掌`,
        img: suitImg,
        accent: '#38BDF8',
      };
    }
    return {
      title: '🌹 S · 优雅返场!',
      badge: `最高 ${maxCombo} 连击 · 命中率 ${Math.round(hitRate * 100)}%`,
      subtitle: `${encoreNote}PERFECT ${perfectCount} · GREAT ${greatCount} · 再弹一曲冲击SSS!`,
      img: suitImg,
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
    const actCfg = ACT_INFO[currentAct] || ACT_INFO[1];
    const isFever = feverTimer > 0;
    const actSkyTop = isFever ? '#160B2E' : actCfg.skyTop;
    const actSkyMid = isFever ? '#2D164E' : actCfg.skyMid;

    // 1. Offscreen-baked opaque background clear FIRST (100% immune to Douyin Native 2D C2D-06 ghosting!)
    drawCachedBg(ctx, w, h, actSkyTop, '#040714', actSkyMid);

    const m = getHighwayMetrics();
    const clockT = phase === 'playing' ? songTime : uiTime;
    const beatFloat = (clockT - ELEGANCE_PHASE_T0) / ELEGANCE_BEAT_SEC;
    const energy = phase === 'playing'
      ? sampleRealEnergy(songTime)
      : (0.36 + Math.abs(Math.sin(beatFloat * Math.PI)) * 0.25);

    ctx.save();
    juice.applyShake(ctx, w, h);
    drawStageBackdropAndDancers(ctx, w, m, energy, beatFloat);
    drawRhythmMasterHighway(ctx, m, beatFloat, clockT);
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
        extraBtnLabel: diffKey === 'easy' ? '🔥 挑战单手大师模式' : '🌱 切换单手轻松模式',
      });
      resultBtnRect = res.btnRect;
      resultExtraBtnRect = res.extraRect;
    } else {
      resultBtnRect = null;
      resultExtraBtnRect = null;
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
