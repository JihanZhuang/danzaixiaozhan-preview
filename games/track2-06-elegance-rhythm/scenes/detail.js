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
  ELEGANCE_BPM,
  ELEGANCE_BEAT_SEC,
  ELEGANCE_PHASE_T0,
  ELEGANCE_DURATION,
  ELEGANCE_ENERGY,
  ELEGANCE_BEATMAP,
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
const LEAD_SEC = 1.65;
const HALO_LEAD_SEC = 0.50;

// 1-Button Groove Judgment Windows (Zero lane-hunting, 100% musical timing focus!)
const PERFECT_WIN = 0.070;
const GREAT_WIN = 0.135;
const GOOD_WIN = 0.200;
const EARLY_GUARD_WIN = 0.260;

const MOVE_STYLES = {
  left: {
    icon: '💼',
    color: '#38BDF8',
    bright: '#E0F2FE',
    dark: '#0369A1',
    glow: 'rgba(56, 189, 248, 0.40)',
  },
  right: {
    icon: '💐',
    color: '#FB7185',
    bright: '#FFE4E6',
    dark: '#BE123C',
    glow: 'rgba(251, 113, 133, 0.40)',
  },
  spin: {
    icon: '🌹',
    color: '#FDE047',
    bright: '#FEF9C3',
    dark: '#B45309',
    glow: 'rgba(253, 224, 71, 0.46)',
  },
  glide: {
    icon: '🎩',
    color: '#FDE047',
    bright: '#FEF9C3',
    dark: '#B45309',
    glow: 'rgba(253, 224, 71, 0.46)',
  },
};

// 3 Selectable Gentleman Costume Props on Pre-Start (`phase === 'ready'`)
const COSTUME_PROPS = [
  { id: 'classic', label: '💼 经典公文包', bowtie: '#E11D48', topHat: false, fishMode: false },
  { id: 'tophat', label: '🎩 爵士高礼帽', bowtie: '#FDE047', topHat: true, fishMode: false },
  { id: 'goldfish', label: '🐟 黄金咸鱼包', bowtie: '#38BDF8', topHat: false, fishMode: true },
];

const ACT_INFO = {
  1: {
    label: '第1幕·雨夜初遇',
    skyTop: '#060A1C',
    skyMid: '#171236',
    skyRight: '#1E162B',
    leftSpot: [168, 85, 247],
    rightSpot: [253, 224, 71],
  },
  2: {
    label: '第2幕·双人斗舞',
    skyTop: '#0D0822',
    skyMid: '#261242',
    skyRight: '#2D1729',
    leftSpot: [56, 189, 248],
    rightSpot: [251, 191, 36],
  },
  3: {
    label: '🔥终章·优雅高潮',
    skyTop: '#180B1E',
    skyMid: '#371533',
    skyRight: '#422010',
    leftSpot: [244, 114, 182],
    rightSpot: [253, 224, 71],
  },
};

const ACCENT_CALLOUTS = [
  '✨ 优雅转身!',
  '🎩 优雅永不过时!',
  '🕶️ 灵魂重拍!',
  '🌹 绅士亮相!',
];

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

/**
 * Shared 0ms Eager Audio Pre-Decoder stored on `progress._eleganceAudio`.
 * - Primary playback: `fetch(url).then(r => r.arrayBuffer())` + `ac.decodeAudioData()` + `src.start(0)`.
 * - HTMLAudio fallback passes `./assets/...` file path strings directly.
 * - `getHardwareTime()` compensates for WebAudio speaker output latency (`outputLatency + baseLatency`).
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
    if (list.length > 0) {
      htmlPools[key] = { list, idx: 0 };
    }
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

  function playSfx(key, gainValue = 0.48, rate = 1.0, minGapMs = 8) {
    if (!audio || audio.muted || !audio.unlocked) return;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const prev = lastPlayedAt[key] || 0;
    if (now - prev < minGapMs) return;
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

  function stopBgm(resetOffset = false) {
    if (bgmSource) {
      try {
        bgmSource.onended = null;
        bgmSource.stop();
        bgmSource.disconnect();
      } catch (_) {}
      bgmSource = null;
    }
    if (bgmHtml) {
      try {
        bgmHtml.pause();
        if (resetOffset) bgmHtml.currentTime = 0;
      } catch (_) {}
    }
    if (resetOffset) {
      usingHtmlBgm = false;
    }
  }

  function syncMute(targetGain = bgmTargetGain) {
    bgmTargetGain = targetGain;
    const vol = audio?.muted ? 0 : bgmTargetGain;
    if (bgmGain) {
      try { bgmGain.gain.value = vol; } catch (_) {}
    }
    if (bgmHtml) {
      try { bgmHtml.volume = vol; } catch (_) {}
    }
  }

  function startBgm(fromOffset = 0, targetGain = BGM_GAIN) {
    bgmTargetGain = targetGain;
    stopBgm(false);
    const ac = getAc();
    if (ac && ac.state === 'suspended') {
      try { ac.resume(); } catch (_) {}
    }

    if (ac && buffers.bgm) {
      try {
        const src = ac.createBufferSource();
        const gain = ac.createGain();
        src.buffer = buffers.bgm;
        gain.gain.value = audio?.muted ? 0 : bgmTargetGain;
        src.connect(gain);
        gain.connect(ac.destination);
        const safeOffset = clamp(fromOffset, 0, Math.max(0, buffers.bgm.duration - 0.04));
        bgmStartCtxTime = ac.currentTime - safeOffset;
        src.start(0, safeOffset);
        bgmSource = src;
        bgmGain = gain;
        usingHtmlBgm = false;
        return;
      } catch (_) {}
    }

    prefetchKey('bgm');
    warmHtmlFallback('bgm');
    if (!bgmHtml && typeof Audio !== 'undefined') {
      try {
        bgmHtml = new Audio(ELEGANCE_AUDIO_FILES.bgm);
      } catch (_) {}
    }
    if (bgmHtml) {
      try {
        bgmHtml.currentTime = clamp(fromOffset, 0, ELEGANCE_DURATION);
        bgmHtml.volume = audio?.muted ? 0 : bgmTargetGain;
        usingHtmlBgm = true;
        const p = bgmHtml.play();
        if (p && typeof p.catch === 'function') {
          p.catch(() => { usingHtmlBgm = false; });
        }
      } catch (_) {
        usingHtmlBgm = false;
      }
    }
  }

  function getHardwareTime() {
    const ac = getAc();
    if (!usingHtmlBgm && bgmSource && ac && ac.state === 'running') {
      const rawElapsed = ac.currentTime - bgmStartCtxTime;
      if (rawElapsed <= 0) return -1;
      const outLat = Math.min(0.06, ((ac.outputLatency || 0) + (ac.baseLatency || 0)) || 0.024);
      return Math.max(0, rawElapsed - outLat);
    }
    if (usingHtmlBgm && bgmHtml && !bgmHtml.paused && bgmHtml.currentTime > 0) {
      return bgmHtml.currentTime;
    }
    return -1;
  }

  function ensureBgmActive(currentSec) {
    if (bgmSource || (usingHtmlBgm && bgmHtml && !bgmHtml.paused)) return;
    if (buffers.bgm && audio?.unlocked) {
      startBgm(currentSec, bgmTargetGain);
    }
  }

  preloadAll();

  const bank = {
    _v2LatencySync: true,
    buffers,
    preloadAll,
    playSfx,
    startBgm,
    stopBgm,
    syncMute,
    getHardwareTime,
    ensureBgmActive,
  };
  progress._eleganceAudio = bank;
  return bank;
}

function sampleRealEnergy(sec) {
  if (sec <= 0) return 0.25;
  const pos = clamp(sec, 0, ELEGANCE_DURATION) * 20;
  const idx = clamp(Math.floor(pos), 0, ELEGANCE_ENERGY.length - 1);
  const next = Math.min(ELEGANCE_ENERGY.length - 1, idx + 1);
  const frac = pos - idx;
  return (ELEGANCE_ENERGY[idx] * (1 - frac) + ELEGANCE_ENERGY[next] * frac) / 100;
}

function fillWithGradient(ctx, grad) {
  // Douyin native Canvas2D safe pattern: reset solid opaque fillStyle before assigning a CanvasGradient
  ctx.fillStyle = '#000000';
  ctx.fillStyle = grad;
  ctx.fill();
}

function fillRectWithGradient(ctx, grad, x, y, w, h) {
  ctx.fillStyle = '#000000';
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);
}

function drawFourPointStar(ctx, x, y, rOuter, rInner, rot = 0, color = '#FFFBEB') {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const ang = (i * Math.PI) / 4;
    const r = i % 2 === 0 ? rOuter : rInner;
    const px = Math.cos(ang) * r;
    const py = Math.sin(ang) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawFivePointStar(ctx, x, y, rOuter, rInner, color = '#78350F') {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const ang = -Math.PI * 0.5 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? rOuter : rInner;
    const px = Math.cos(ang) * r;
    const py = Math.sin(ang) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawBriefcase(ctx, x, y, tilt = 0, scale = 1, showFishTail = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(scale, scale);

  if (showFishTail) {
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.moveTo(7, -11);
    ctx.lineTo(18, -22);
    ctx.lineTo(13, -10);
    ctx.lineTo(21, -13);
    ctx.lineTo(11, -6);
    ctx.closePath();
    ctx.fill();
  }

  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, -12, 6.2, Math.PI, 0);
  ctx.stroke();

  ctx.fillStyle = '#0F172A';
  roundRectPath(ctx, -16, -12, 32, 23, 4.5);
  ctx.fill();
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 1.9;
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  roundRectPath(ctx, -13, -10, 26, 5, 2.5);
  ctx.fill();

  ctx.fillStyle = '#FDE047';
  roundRectPath(ctx, -4, -3, 8, 5, 2);
  ctx.fill();
  ctx.restore();
}

function drawRoseBouquet(ctx, x, y, tilt = 0, scale = 1, wrapColor = '#F9A8D4') {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(scale, scale);

  ctx.fillStyle = wrapColor;
  ctx.beginPath();
  ctx.moveTo(0, 17);
  ctx.lineTo(-14, -5);
  ctx.lineTo(14, -5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#FDF2F8';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.fillStyle = '#FDE047';
  ctx.beginPath();
  ctx.arc(0, 5.5, 3.4, 0, Math.PI * 2);
  ctx.fill();

  const roses = [
    [-7, -8.5, '#FB7185'],
    [7, -8.2, '#F43F5E'],
    [0, -13.2, '#E11D48'],
  ];
  for (let i = 0; i < roses.length; i++) {
    const [rx, ry, col] = roses[i];
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(rx, ry, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFE4E6';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.arc(rx, ry, 3.1, 0, Math.PI * 1.5);
    ctx.stroke();
  }
  ctx.restore();
}

function drawGentlemanAccessories(ctx, cx, cy, scale = 1, opts = {}) {
  const {
    bowColor = '#E11D48',
    topHat = false,
    glint = 0,
  } = opts;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Dark gentleman sunglasses
  ctx.fillStyle = '#090D16';
  roundRectPath(ctx, -22, -16, 19, 11, 3.2);
  ctx.fill();
  roundRectPath(ctx, 3, -16, 19, 11, 3.2);
  ctx.fill();

  ctx.strokeStyle = '#FDE047';
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.moveTo(-3, -12);
  ctx.lineTo(3, -12);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.58)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-18, -8);
  ctx.lineTo(-12, -14);
  ctx.moveTo(7, -8);
  ctx.lineTo(13, -14);
  ctx.stroke();

  // Gentleman Bowtie
  ctx.fillStyle = bowColor;
  ctx.beginPath();
  ctx.moveTo(0, 19);
  ctx.lineTo(-10, 13);
  ctx.lineTo(-10, 25);
  ctx.closePath();
  ctx.moveTo(0, 19);
  ctx.lineTo(10, 13);
  ctx.lineTo(10, 25);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#FDE047';
  ctx.beginPath();
  ctx.arc(0, 19, 3.2, 0, Math.PI * 2);
  ctx.fill();

  // Optional Velvet Jazz Top Hat
  if (topHat) {
    ctx.fillStyle = '#1E1B4B';
    roundRectPath(ctx, -26, -34, 52, 7, 3.5);
    ctx.fill();
    roundRectPath(ctx, -17, -58, 34, 26, 4);
    ctx.fill();
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#FDE047';
    ctx.fillRect(-16, -39, 32, 5);
  }

  if (glint > 0.02) {
    drawFourPointStar(ctx, 13, -11, 15 * glint, 4 * glint, glint * 1.1, '#FFFBEB');
  }
  ctx.restore();
}

export function createDetail(progress, bridge) {
  const audio = progress.audio || (progress.audio = createAudio());
  const assets = progress.assets || (progress.assets = createAssetBank());
  const eleganceAudio = ensureEleganceAudio(progress, audio);
  const juice = createJuice();

  assets.preload([
    ['eggies', 'yellow_pose'],
    ['eggies', 'yellow_sit'],
    ['eggies', 'pink_pose'],
    ['eggies', 'black_pose'],
    ['hunters', 'clown'],
    ['props', 'prop_fish'],
  ]);

  let W = 390;
  let H = 720;
  let layoutReady = false;
  let uiTime = 0;

  // Game phase: 'ready' | 'playing' | 'over'
  let phase = 'ready';
  let songTime = 0;
  let hwClockSynced = false;
  let lastHwSample = -1;
  let hwStallTimer = 0;
  let countInFired = false;
  let bgmPausedOffset = 0;
  let isInterrupted = false;
  let currentAct = 1;
  let propIdx = 0;

  // Score & judgment stats
  let score = 0;
  let combo = 0;
  let maxCombo = 0;
  let perfectCount = 0;
  let greatCount = 0;
  let goodCount = 0;
  let missCount = 0;
  let accentCalloutSeq = 0;

  // Note states: 0 = pending, 1 = active_hold, 2 = hit, 3 = missed
  const noteStates = new Uint8Array(ELEGANCE_BEATMAP.length);

  // Active hold state (`type === 'hold'`)
  let activeHoldIdx = -1;
  let activeHoldHeldTime = 0;
  let holdTickAccum = 0;
  const heldPointers = new Set();

  // Dual-spotlight dance choreography, stepping-stone beat tiles & 1-button vinyl pad state
  let stepOffsetX = 0;
  let targetStepX = 0;
  let poseTilt = 0;
  let targetTilt = 0;
  let stepHop = 0;
  let spinTimer = 0;          // 1.0 -> 0.0 for 360° gentleman spin
  let glidePoseTimer = 0;     // Moonwalk spotlight glide during 'hold'
  let briefcaseArcTimer = 0;  // Golden arc trail when swinging black briefcase left
  let roseThrustTimer = 0;    // Forward bouquet flourish when stepping right
  let lensGlintTimer = 0;     // Sunglasses star-glint on heavy accent / hold
  let spotlightFlare = 0;     // Golden pier spotlight flare
  let missRecoverTimer = 0;   // Gentle muted brush step recovery
  let comboPop = 0;
  let puddleRipple = 0;

  // 1-Button Groove Visual Feedback: Stepping-Stone Tiles (7 tiles), Target Drum Beam & Vinyl Pad
  const tileGlows = new Float32Array(7);
  const tileColors = ['#38BDF8', '#38BDF8', '#38BDF8', '#FDE047', '#FB7185', '#FB7185', '#FB7185'];
  let judgeDrumPop = 0;
  let judgeBeamAlpha = 0;
  let judgeBeamColor = '#FDE047';
  let vinylPadSpring = 0;
  let vinylSpinAngle = 0;

  const stageBanner = { text: '', sub: '', color: '#FDE047', timer: 0, pop: 0 };

  // Zero-alloc rain streaks & dynamic rose petals
  const raindrops = Array.from({ length: 28 }, (_, i) => ({
    x: (i * 59) % 390,
    y: (i * 43) % 420,
    len: 12 + (i % 4) * 3.8,
    spd: 280 + (i % 5) * 38,
  }));
  const petals = [];
  const afterimages = [];

  let soundRect = null;
  let resultBtnRect = null;
  const propPillRects = [
    { x: 0, y: 0, w: 104, h: 26 },
    { x: 0, y: 0, w: 104, h: 26 },
    { x: 0, y: 0, w: 104, h: 26 },
  ];

  let bgCacheKey = '';
  let skyGrad = null;

  function showStageBanner(text, color = '#FDE047', dur = 0.85, sub = '') {
    stageBanner.text = text;
    stageBanner.sub = sub;
    stageBanner.color = color;
    stageBanner.timer = dur;
    stageBanner.pop = 1.0;
  }

  function getStageMetrics() {
    const safe = bridge.getSafeRect();
    const cx = W * 0.5;

    // 4. Bottom Tactile Vinyl Stomp Pad (`padY ≈ min(safe.bottom - 54, h * 0.825)`)
    const padH = 74;
    const padW = Math.min(268, Math.max(220, safe.width - 28));
    const padY = Math.round(Math.min(safe.bottom - 50, H * 0.825));
    const padRect = {
      x: Math.round(cx - padW * 0.5),
      y: Math.round(padY - padH * 0.5),
      w: padW,
      h: padH,
    };

    // 3. High-Contrast Horizontal Taiko Groove Track (`trackY ≈ h * 0.63`, height = 74px)
    const trackH = 74;
    const trackY = Math.round(clamp(H * 0.63, safe.top + 306, padRect.y - 54));
    const trackLeft = 10;
    const trackRight = W - 10;
    const judgeX = Math.round(Math.max(76, W * 0.23));
    const judgeR = 30;
    const noteSpawnRight = trackRight - 14;

    // 2. Dual-Spotlight Wet-Cobblestone Stage (`y = safe.top + 54 .. h * 0.52`)
    const stageFloorY = Math.round(clamp(H * 0.465, safe.top + 206, trackY - 76));
    const clownX = Math.round(W * 0.27);
    const clownY = Math.round(stageFloorY - 45);
    const heroX = Math.round(W * 0.65);
    const heroY = Math.round(stageFloorY - 43);

    return {
      safe,
      cx,
      stageFloorY,
      clownX,
      clownY,
      heroX,
      heroY,
      trackY,
      trackH,
      trackLeft,
      trackRight,
      judgeX,
      judgeR,
      noteSpawnRight,
      padY,
      padRect,
    };
  }

  function noteTimeToTrackX(noteTime, clockT, m) {
    const spanX = m.noteSpawnRight - m.judgeX;
    return m.judgeX + ((noteTime - clockT) / LEAD_SEC) * spanX;
  }

  function updatePropPillsLayout() {
    const safe = bridge.getSafeRect();
    const gap = 8;
    const totalW = Math.min(safe.width - 12, 344);
    const pw = Math.floor((totalW - gap * 2) / 3);
    const startX = Math.round((W - (pw * 3 + gap * 2)) * 0.5);
    const py = Math.round(safe.top + 52);
    for (let i = 0; i < 3; i++) {
      propPillRects[i].x = startX + i * (pw + gap);
      propPillRects[i].y = py;
      propPillRects[i].w = pw;
      propPillRects[i].h = 26;
    }
  }

  function onInterruptBegin() {
    isInterrupted = true;
    heldPointers.clear();
    if (phase === 'playing') {
      bgmPausedOffset = songTime;
      eleganceAudio.stopBgm(false);
    }
  }

  function onInterruptEnd() {
    if (!isInterrupted) return;
    isInterrupted = false;
    if (phase === 'playing' && (!bridge.isDetailActive || bridge.isDetailActive())) {
      hwClockSynced = false;
      lastHwSample = -1;
      hwStallTimer = 0;
      eleganceAudio.startBgm(bgmPausedOffset, BGM_GAIN);
    }
  }

  if (typeof window !== 'undefined') {
    if (window.dy && typeof window.dy.onAudioInterruptionBegin === 'function') {
      try { window.dy.onAudioInterruptionBegin(onInterruptBegin); } catch (_) {}
    }
    if (window.dy && typeof window.dy.onAudioInterruptionEnd === 'function') {
      try { window.dy.onAudioInterruptionEnd(onInterruptEnd); } catch (_) {}
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) onInterruptBegin();
        else onInterruptEnd();
      });
    }
  }

  function spawnRosePetals(cx, cy, count = 8, spread = 30) {
    const cols = ['#E11D48', '#FB7185', '#F9A8D4', '#FDE047', '#FFF1F2'];
    for (let i = 0; i < count; i++) {
      if (petals.length >= 72) break;
      const ang = -Math.PI * 0.12 - Math.random() * Math.PI * 0.76;
      const sp = 95 + Math.random() * 195;
      petals.push({
        x: cx + (Math.random() - 0.5) * spread,
        y: cy + (Math.random() - 0.5) * 18,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp - 42,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 11,
        size: 4.8 + (i % 3) * 2.1,
        col: cols[i % cols.length],
        life: 0.75 + Math.random() * 0.35,
      });
    }
  }

  function pushHeroAfterimage(x, y, rot) {
    if (afterimages.length >= 4) afterimages.shift();
    afterimages.push({ x, y, rot, life: 0.22 });
  }

  function lightSteppingTiles(move) {
    if (move === 'left') {
      tileGlows[0] = 1.0;
      tileGlows[1] = 1.0;
      tileGlows[2] = 0.85;
      tileColors[0] = '#38BDF8';
      tileColors[1] = '#38BDF8';
      tileColors[2] = '#38BDF8';
    } else if (move === 'right') {
      tileGlows[4] = 0.85;
      tileGlows[5] = 1.0;
      tileGlows[6] = 1.0;
      tileColors[4] = '#FB7185';
      tileColors[5] = '#FB7185';
      tileColors[6] = '#FB7185';
    } else {
      for (let i = 0; i < 7; i++) {
        tileGlows[i] = 1.0;
        tileColors[i] = '#FDE047';
      }
    }
  }

  function getFeverMult() {
    if (combo >= 24) return 1.5;
    if (combo >= 12) return 1.25;
    return 1.0;
  }

  function resetShow(startNow = false) {
    eleganceAudio.stopBgm(true);
    noteStates.fill(0);
    tileGlows.fill(0);
    petals.length = 0;
    afterimages.length = 0;
    heldPointers.clear();
    juice.clear();

    songTime = 0;
    hwClockSynced = false;
    lastHwSample = -1;
    hwStallTimer = 0;
    countInFired = false;
    bgmPausedOffset = 0;
    currentAct = 1;
    score = 0;
    combo = 0;
    maxCombo = 0;
    perfectCount = 0;
    greatCount = 0;
    goodCount = 0;
    missCount = 0;
    accentCalloutSeq = 0;

    activeHoldIdx = -1;
    activeHoldHeldTime = 0;
    holdTickAccum = 0;

    stepOffsetX = 0;
    targetStepX = 0;
    poseTilt = 0;
    targetTilt = 0;
    stepHop = 0;
    spinTimer = 0;
    glidePoseTimer = 0;
    briefcaseArcTimer = 0;
    roseThrustTimer = 0;
    lensGlintTimer = 0;
    spotlightFlare = 0;
    missRecoverTimer = 0;
    comboPop = 0;
    puddleRipple = 0;
    judgeDrumPop = 0;
    judgeBeamAlpha = 0;
    vinylPadSpring = 0;
    stageBanner.timer = 0;
    stageBanner.pop = 0;
    bgCacheKey = '';

    if (startNow) {
      phase = 'playing';
      eleganceAudio.startBgm(0, BGM_GAIN);
      eleganceAudio.playSfx('tap_snap', 0.34, 1.0, 8);
      stepHop = 0.82;
      lensGlintTimer = 0.85;
      judgeDrumPop = 0.9;
      judgeBeamAlpha = 0.85;
      judgeBeamColor = '#FDE047';
      vinylPadSpring = 1.0;
      lightSteppingTiles('spin');
      const m = getStageMetrics();
      juice.ring(m.judgeX, m.trackY, 68, '#FDE047');
      juice.ring(m.cx, m.padY, 82, '#FDE047');
      showStageBanner('🎩 原曲开秀 · 盯准左环全屏点按!', '#FDE047', 0.95);
    } else {
      phase = 'ready';
      eleganceAudio.preloadAll();
    }
  }

  function triggerDanceChoreography(move, isAccentOrHold, isPerfect, m) {
    pushHeroAfterimage(m.heroX + stepOffsetX, m.heroY, poseTilt);
    missRecoverTimer = 0;
    puddleRipple = 1.0;
    lightSteppingTiles(move);

    if (move === 'left') {
      targetStepX = -19;
      targetTilt = -0.18;
      stepHop = 1.0;
      briefcaseArcTimer = 1.0;
    } else if (move === 'right') {
      targetStepX = 19;
      targetTilt = 0.18;
      stepHop = 1.0;
      roseThrustTimer = 1.0;
      spawnRosePetals(m.heroX + 44, m.heroY - 12, isPerfect ? 8 : 6, 26);
      spawnRosePetals(m.clownX + 26, m.clownY - 10, 4, 20);
    } else if (move === 'glide') {
      targetStepX = -14;
      targetTilt = -0.12;
      stepHop = 0.95;
      glidePoseTimer = 1.0;
      lensGlintTimer = 1.0;
      spotlightFlare = 0.85;
      spawnRosePetals(m.heroX, m.heroY - 18, 10, 46);
    } else {
      // 'spin' (Heavy Rose Accent 360° gentleman spin!)
      targetStepX = 0;
      targetTilt = 0;
      stepHop = 1.18;
      spinTimer = 1.0;
      lensGlintTimer = 1.0;
      spotlightFlare = 1.0;
      spawnRosePetals(m.heroX, m.heroY - 22, isAccentOrHold ? 14 : 9, 58);
      spawnRosePetals(m.clownX, m.clownY - 18, 6, 36);
    }
  }

  function awardNoteHit(noteIdx, absErr, tapPt) {
    const note = ELEGANCE_BEATMAP[noteIdx];
    const move = note.move || 'spin';
    const isHold = note.type === 'hold' && note.dur > 0;
    const isAccent = note.type === 'accent';
    const isFinale = noteIdx === ELEGANCE_BEATMAP.length - 1;
    const m = getStageMetrics();
    const jx = m.judgeX;
    const jy = m.trackY;
    const style = MOVE_STYLES[move] || MOVE_STYLES.spin;

    let tier = 'GOOD';
    let basePts = 65;
    if (absErr <= PERFECT_WIN) {
      tier = 'PERFECT';
      basePts = isAccent ? 180 : 150;
      perfectCount++;
    } else if (absErr <= GREAT_WIN) {
      tier = 'GREAT';
      basePts = isAccent ? 125 : 105;
      greatCount++;
    } else {
      goodCount++;
    }

    combo++;
    comboPop = 1.0;
    if (combo > maxCombo) maxCombo = combo;

    const feverMult = getFeverMult();
    const pts = Math.round(basePts * feverMult);
    score += pts;
    progress.score = score;

    judgeDrumPop = 1.0;
    judgeBeamAlpha = tier === 'PERFECT' ? 1.0 : 0.78;
    judgeBeamColor = (isAccent || isHold) ? '#FDE047' : style.color;
    vinylPadSpring = 1.0;

    // Instantaneous (<5ms) WebAudio percussion hit right on top of the song's drum transient!
    if (isAccent || isHold) {
      eleganceAudio.playSfx('tap_clap', 0.58, 1.0, 6);
    } else {
      const snapGain = tier === 'PERFECT' ? 0.50 : 0.38;
      const snapRate = move === 'left' ? 0.98 : 1.03;
      eleganceAudio.playSfx('tap_snap', snapGain, snapRate, 6);
    }

    // Combo milestones (12 / 24 / 36 / 50) or Finale Climax flourish!
    const isMilestone = combo === 12 || combo === 24 || combo === 36 || combo === 50;
    if (isMilestone || isFinale) {
      eleganceAudio.playSfx('tap_flourish', 0.55, 1.0, 10);
      spotlightFlare = 1.0;
      spawnRosePetals(m.cx, m.heroY - 34, 18, 120);
    }

    triggerDanceChoreography(move, isAccent || isHold, tier === 'PERFECT', m);

    // Subtle tap-point ripple wherever the player's finger touched
    if (tapPt) {
      juice.ring(tapPt.x, tapPt.y, 46, judgeBeamColor);
    }
    juice.ring(m.cx, m.padY, 76, judgeBeamColor);

    if (isHold) {
      noteStates[noteIdx] = 1; // active_hold
      activeHoldIdx = noteIdx;
      activeHoldHeldTime = 0;
      holdTickAccum = 0;
      juice.hitStop(0.020);
      juice.punch(5.5, 0, -1, 0.015);
      juice.ring(jx, jy, 92, '#FDE047');
      showStageBanner(note.cue || '🌹 长按优雅滑步!', '#FDE047', 0.95, '按住屏幕别松手 · 聚光滑步蓄金光!');
      return;
    }

    noteStates[noteIdx] = 2;

    if (isAccent) {
      juice.hitStop(0.024);
      juice.punch(7, 0, -1, 0.018);
      juice.slash(jx, jy, 0.35, tier === 'PERFECT' ? 112 : 82, '#FDE047', 7.5, true);
      juice.ring(jx, jy, tier === 'PERFECT' ? 104 : 78, '#FDE047');
      juice.burst(jx, jy, tier === 'PERFECT' ? 22 : 14, ['#FDE047', '#FFFBEB', '#FB7185'], 285, 6.8);

      const accentLabel = note.cue
        ? note.cue
        : ACCENT_CALLOUTS[(accentCalloutSeq++) % ACCENT_CALLOUTS.length];
      juice.floatText(m.heroX, m.heroY - 58, `${accentLabel} +${pts}`, '#FDE047', 22);
      showStageBanner(
        isMilestone ? `👑 ${combo}连击 FEVER! ×${feverMult.toFixed(2)}` : `${tier}! ${accentLabel}`,
        '#FDE047',
        0.84,
      );
    } else {
      const col = style.color;
      const dirX = move === 'left' ? -0.45 : 0.45;
      juice.punch(tier === 'PERFECT' ? 4.8 : 3.2, dirX, -1, tier === 'PERFECT' ? 0.012 : 0.007);
      if (tier === 'PERFECT') {
        juice.slash(jx, jy, dirX * 0.8 + 0.35, 78, col, 5.8, true);
      }
      juice.ring(jx, jy, tier === 'PERFECT' ? 82 : 58, tier === 'PERFECT' ? '#FDE047' : col);
      juice.burst(jx, jy, tier === 'PERFECT' ? 14 : 8, [col, '#FDE047', '#FFFFFF'], 235, 5.6);

      const tierColor = tier === 'PERFECT' ? '#FDE047' : (tier === 'GREAT' ? '#7DD3FC' : '#E2E8F0');
      const floatMsg = isMilestone
        ? `🔥 ${combo}连击墨镜男团助阵!`
        : `${tier} +${pts}`;
      juice.floatText(jx + 18, jy - 40, floatMsg, tierColor, tier === 'PERFECT' ? 21 : 18);

      if (note.cue || isMilestone) {
        showStageBanner(
          isMilestone ? `🔥 ${combo}连击达成 · 伴舞男团登场!` : note.cue,
          '#FDE047',
          0.84,
        );
      }
    }
  }

  function completeActiveHold(noteIdx, ratioHeld) {
    if (noteIdx < 0 || noteIdx >= ELEGANCE_BEATMAP.length) return;
    noteStates[noteIdx] = 2;
    activeHoldIdx = -1;
    glidePoseTimer = 0;

    const m = getStageMetrics();
    const jx = m.judgeX;
    const jy = m.trackY;
    const cleanBonus = ratioHeld >= 0.48;

    if (cleanBonus) {
      const bonus = Math.round((ratioHeld >= 0.85 ? 200 : 130) * getFeverMult());
      score += bonus;
      progress.score = score;
      eleganceAudio.playSfx('tap_flourish', 0.56, 1.0, 8);
      spotlightFlare = 0.95;
      lensGlintTimer = 1.0;
      spinTimer = 1.0;
      judgeDrumPop = 1.0;
      judgeBeamAlpha = 1.0;
      judgeBeamColor = '#FDE047';
      vinylPadSpring = 1.0;
      lightSteppingTiles('spin');
      spawnRosePetals(m.heroX, m.heroY - 24, 15, 68);
      juice.punch(6.5, 0, -1, 0.017);
      juice.ring(jx, jy, 106, '#FDE047');
      juice.burst(jx, jy, 18, ['#FDE047', '#FB7185', '#FFFBEB'], 270, 6.5);
      juice.floatText(m.heroX, m.heroY - 60, `🎩 滑步满分! +${bonus}`, '#FDE047', 22);
    }
  }

  function findNearestActiveNote() {
    let best = null;
    for (let i = 0; i < ELEGANCE_BEATMAP.length; i++) {
      if (noteStates[i] !== 0) continue;
      const n = ELEGANCE_BEATMAP[i];
      const err = n.time - songTime; // positive = player tapped early
      const absErr = Math.abs(err);
      if (!best || absErr < best.absErr) {
        best = { idx: i, absErr, err };
      }
      if (err > EARLY_GUARD_WIN + 0.05) break;
    }
    return best;
  }

  function handleGameplayTap(pt) {
    const m = getStageMetrics();
    const nearest = findNearestActiveNote();

    // 1. Hit within generous 1-button judgment window (`PERFECT <= 70ms`, `GREAT <= 135ms`, `GOOD <= 200ms`)
    if (nearest && nearest.absErr <= GOOD_WIN) {
      awardNoteHit(nearest.idx, nearest.absErr, pt);
      return true;
    }

    // 2. Tapped noticeably early right on top of an incoming note (`200ms < err <= 260ms`)
    if (nearest && nearest.err > GOOD_WIN && nearest.absErr <= EARLY_GUARD_WIN) {
      noteStates[nearest.idx] = 3;
      missCount++;
      combo = 0;
      missRecoverTimer = 0.65;
      vinylPadSpring = 0.72;
      judgeDrumPop = 0.45;
      eleganceAudio.playSfx('tap_brush', 0.22, 1.0, 20);
      juice.floatText(m.judgeX + 12, m.trackY - 38, '抢拍 MISS', '#94A3B8', 17);
      return false;
    }

    // 3. Freestyle groove tap between notes (> 0.26s from any note):
    // Soft 0.18-gain finger-snap + Eggy nods to the beat with ZERO unfair punishment!
    vinylPadSpring = 0.75;
    judgeDrumPop = 0.42;
    judgeBeamAlpha = Math.max(judgeBeamAlpha, 0.32);
    judgeBeamColor = '#38BDF8';
    stepHop = Math.max(stepHop, 0.36);
    eleganceAudio.playSfx('tap_snap', 0.18, 1.05, 24);
    juice.ring(m.cx, m.padY, 56, 'rgba(253, 224, 71, 0.48)');
    if (pt) {
      juice.ring(pt.x, pt.y, 34, 'rgba(56, 189, 248, 0.42)');
    }
    return false;
  }

  function computeGradeCard() {
    const total = ELEGANCE_BEATMAP.length;
    const hitTotal = perfectCount + greatCount + goodCount;
    const acc = Math.round((hitTotal / Math.max(1, total)) * 100);

    if ((acc >= 92 && perfectCount >= 32) || (missCount <= 1 && perfectCount >= 27)) {
      return {
        title: 'SSS 优雅本尊',
        badge: `🎩 最高 ${maxCombo} 连击 · PERFECT ×${perfectCount}`,
        subtitle: `命中率 ${acc}%! 单指踩爆原曲鼓点，惊魂小丑起立献花致敬!`,
        img: assets.getEggy('yellow', 'pose'),
        accent: '#FDE047',
      };
    }
    if (acc >= 78) {
      return {
        title: 'SS 灵魂舞王',
        badge: `🌹 最高 ${maxCombo} 连击 · PERFECT ×${perfectCount}`,
        subtitle: `命中率 ${acc}%! 雨夜河畔墨镜一戴，全场聚光灯为你闪烁!`,
        img: assets.getEggy('yellow', 'pose'),
        accent: '#FB7185',
      };
    }
    if (acc >= 58) {
      return {
        title: 'S 雨夜绅士',
        badge: `🕶️ 最高 ${maxCombo} 连击 · PERFECT ×${perfectCount}`,
        subtitle: `命中率 ${acc}%! 盯准左环缩圈重合瞬间点按，冲击SSS优雅本尊!`,
        img: assets.getHunter('clown'),
        accent: '#38BDF8',
      };
    }
    return {
      title: 'A 渐入佳境',
      badge: `🎵 最高 ${maxCombo} 连击 · PERFECT ×${perfectCount}`,
      subtitle: '只要我不尴尬尴尬的就是别人! 跟着节拍线锁准左环再战一曲!',
      img: assets.getEggy('yellow', 'sit'),
      accent: '#A78BFA',
    };
  }

  function layout(w, h) {
    W = w;
    H = h;
    bgCacheKey = '';
    updatePropPillsLayout();
    if (!layoutReady) {
      layoutReady = true;
      eleganceAudio.preloadAll();
    }
  }

  function update(dt) {
    if (!layoutReady) layout(W, H);
    uiTime += dt;

    // Visual-only hitstop consumption so `songTime` NEVER drifts by even 1ms from `elegance_bgm.mp3`!
    const visDt = juice.consumeDt(dt);

    stepHop = Math.max(0, stepHop - visDt * 3.9);
    briefcaseArcTimer = Math.max(0, briefcaseArcTimer - visDt * 3.4);
    roseThrustTimer = Math.max(0, roseThrustTimer - visDt * 3.2);
    lensGlintTimer = Math.max(0, lensGlintTimer - visDt * 2.6);
    spotlightFlare = Math.max(0, spotlightFlare - visDt * 2.8);
    missRecoverTimer = Math.max(0, missRecoverTimer - visDt * 2.8);
    comboPop = Math.max(0, comboPop - dt * 4.8);
    puddleRipple = Math.max(0, puddleRipple - visDt * 2.5);
    judgeDrumPop = Math.max(0, judgeDrumPop - dt * 5.2);
    vinylPadSpring = Math.max(0, vinylPadSpring - dt * 5.5);

    const spinSpeed = activeHoldIdx >= 0 ? 4.4 : (combo >= 12 ? 3.1 : 2.2);
    vinylSpinAngle = (vinylSpinAngle + visDt * spinSpeed) % (Math.PI * 2);

    for (let i = 0; i < 7; i++) {
      tileGlows[i] = Math.max(0, tileGlows[i] - visDt * 2.9);
    }

    const holdingNow = activeHoldIdx >= 0 && heldPointers.size > 0;
    judgeBeamAlpha = holdingNow ? Math.max(0.76, judgeBeamAlpha) : Math.max(0, judgeBeamAlpha - dt * 4.6);

    if (holdingNow) {
      glidePoseTimer = 1.0;
      targetStepX = Math.sin(uiTime * 8) * 18;
      targetTilt = -0.10;
      const activeTile = clamp(Math.floor(((Math.sin(uiTime * 8) + 1) * 0.5) * 7), 0, 6);
      tileGlows[activeTile] = 0.95;
      tileColors[activeTile] = '#FDE047';
    } else {
      glidePoseTimer = Math.max(0, glidePoseTimer - visDt * 3.0);
    }

    if (spinTimer > 0) {
      spinTimer = Math.max(0, spinTimer - visDt * 2.35);
    }

    stepOffsetX += (targetStepX - stepOffsetX) * Math.min(1, visDt * 16);
    poseTilt += (targetTilt - poseTilt) * Math.min(1, visDt * 15);
    if (!holdingNow) {
      targetStepX *= Math.max(0, 1 - visDt * 2.8);
      targetTilt *= Math.max(0, 1 - visDt * 2.8);
    }

    for (let i = afterimages.length - 1; i >= 0; i--) {
      afterimages[i].life -= dt;
      if (afterimages[i].life <= 0) afterimages.splice(i, 1);
    }

    if (stageBanner.timer > 0) stageBanner.timer = Math.max(0, stageBanner.timer - dt);
    if (stageBanner.pop > 0) stageBanner.pop = Math.max(0, stageBanner.pop - dt * 5.4);

    for (let i = 0; i < raindrops.length; i++) {
      const r = raindrops[i];
      r.y += r.spd * visDt;
      r.x -= 30 * visDt;
      if (r.y > H * 0.58) {
        r.y = -14;
        r.x = (r.x + W + 53) % Math.max(320, W);
      }
    }

    for (let i = petals.length - 1; i >= 0; i--) {
      const p = petals[i];
      p.life -= visDt;
      if (p.life <= 0) {
        petals[i] = petals[petals.length - 1];
        petals.pop();
        continue;
      }
      p.x += p.vx * visDt;
      p.y += p.vy * visDt;
      p.vy += 295 * visDt;
      p.rot += p.vrot * visDt;
    }

    juice.update(dt);

    if (phase !== 'playing' || isInterrupted) return;

    // Speaker-latency compensated hardware BGM PLL clock (0.0ms steady-state drift + stall-proof 60fps smoothness!)
    eleganceAudio.ensureBgmActive?.(songTime);
    const hwTime = eleganceAudio.getHardwareTime();
    if (hwTime >= 0) {
      if (Math.abs(hwTime - lastHwSample) > 1e-5) {
        lastHwSample = hwTime;
        hwStallTimer = 0;
        if (!hwClockSynced) {
          if (hwTime > 0) {
            hwClockSynced = true;
            songTime = hwTime;
          } else {
            songTime = Math.min(0.010, songTime + dt * 0.15);
          }
        } else if (Math.abs(hwTime - songTime) > 0.055) {
          songTime = hwTime;
        } else {
          const steered = songTime + dt + (hwTime - songTime) * Math.min(0.55, dt * 18);
          songTime = Math.max(songTime, steered);
        }
      } else {
        hwStallTimer += dt;
        if (!hwClockSynced && hwStallTimer <= 0.065) {
          songTime = Math.min(0.010, songTime + dt * 0.15);
        } else {
          songTime += dt;
        }
      }
    } else {
      songTime += dt;
    }

    // Beat 1 (`halfStep = 0`, `0.4562s`) Automatic Visual Spotlight Count-In Flash!
    if (!countInFired && songTime >= ELEGANCE_PHASE_T0) {
      countInFired = true;
      spotlightFlare = 0.72;
      puddleRipple = 0.9;
      lightSteppingTiles('spin');
      const m = getStageMetrics();
      juice.ring(m.judgeX, m.trackY, 64, '#FDE047');
      showStageBanner('🎵 鼓点锁定 · 第一拍准备!', '#FDE047', 0.68);
    }

    // Smooth 3-Act Stage Progression synced to `beatmap.js` Bars 5 & 9 (`11.80s` & `25.40s`)
    const targetAct = songTime >= 25.35 ? 3 : (songTime >= 11.78 ? 2 : 1);
    if (targetAct > currentAct) {
      currentAct = targetAct;
      bgCacheKey = '';
      spotlightFlare = 1.0;
      lightSteppingTiles('spin');
      const m = getStageMetrics();
      spawnRosePetals(m.cx, m.heroY - 34, 16, 110);
      showStageBanner(
        currentAct === 3 ? '🔥 终章沸腾 · 优雅永不过时!' : '🌹 第2幕 · 双人斗舞高潮!',
        '#FDE047',
        1.0,
      );
    }

    // Update active hold note (`type === 'hold'`, spotlight moonwalk glide!)
    if (activeHoldIdx >= 0) {
      const hn = ELEGANCE_BEATMAP[activeHoldIdx];
      const dur = Math.max(0.2, hn.dur);
      const endT = hn.time + dur;
      const isHolding = heldPointers.size > 0;

      if (isHolding) {
        activeHoldHeldTime += dt;
        holdTickAccum += dt;
        while (holdTickAccum >= 0.14) {
          holdTickAccum -= 0.14;
          const tickPts = Math.round(35 * getFeverMult());
          score += tickPts;
          progress.score = score;
          const m = getStageMetrics();
          spawnRosePetals(m.heroX + stepOffsetX, m.heroY - 16, 2, 34);
          pushHeroAfterimage(m.heroX + stepOffsetX, m.heroY, poseTilt);
        }
      }

      const ratioHeld = clamp(activeHoldHeldTime / dur, 0, 1);
      if (songTime >= endT) {
        completeActiveHold(activeHoldIdx, Math.max(ratioHeld, isHolding ? 1 : ratioHeld));
      } else if (!isHolding && songTime >= hn.time + 0.18) {
        completeActiveHold(activeHoldIdx, ratioHeld);
      }
    }

    // Auto-miss notes that scrolled past `judgeX` beyond `GOOD_WIN` (0.200s)
    for (let i = 0; i < ELEGANCE_BEATMAP.length; i++) {
      if (noteStates[i] !== 0) continue;
      const n = ELEGANCE_BEATMAP[i];
      if (songTime > n.time + GOOD_WIN) {
        noteStates[i] = 3;
        missCount++;
        combo = 0;
        missRecoverTimer = 0.72;
        eleganceAudio.playSfx('tap_brush', 0.22, 1.0, 28);
        const m = getStageMetrics();
        juice.floatText(m.judgeX, m.trackY - 36, 'MISS', '#94A3B8', 17);
      }
      if (n.time > songTime) break;
    }

    // Song completion -> Result Screen (`phase === 'over'`)
    if (songTime >= ELEGANCE_DURATION) {
      eleganceAudio.stopBgm(true);
      phase = 'over';
      progress.score = score;
      audio.play('win', 0.72);
    }
  }

  function pointer(type, pt) {
    const pid = pt.id ?? 0;
    if (type === 'pointerdown') {
      audio.unlock();
      eleganceAudio.preloadAll();

      if (soundRect && hitRect(pt, soundRect)) {
        audio.toggleMute();
        eleganceAudio.syncMute(BGM_GAIN);
        if (!audio.muted) {
          eleganceAudio.playSfx('tap_snap', 0.36, 1.0, 8);
        }
        return;
      }

      if (phase === 'over') {
        if (resultBtnRect && hitRect(pt, resultBtnRect)) {
          eleganceAudio.playSfx('tap_flourish', 0.52, 1.0, 8);
          resetShow(true);
        }
        return;
      }

      if (phase === 'ready') {
        for (let i = 0; i < propPillRects.length; i++) {
          if (hitRect(pt, propPillRects[i])) {
            propIdx = i;
            stepHop = 0.8;
            lensGlintTimer = 0.9;
            lightSteppingTiles(i === 0 ? 'left' : (i === 2 ? 'right' : 'spin'));
            eleganceAudio.playSfx('tap_snap', 0.42, 0.98 + i * 0.04, 8);
            const m = getStageMetrics();
            spawnRosePetals(m.heroX, m.heroY - 24, 6, 36);
            return;
          }
        }
        heldPointers.add(pid);
        resetShow(true);
        return;
      }

      if (phase === 'playing') {
        heldPointers.add(pid);
        handleGameplayTap(pt);
      }
    } else if (type === 'pointerup' || type === 'pointercancel') {
      heldPointers.delete(pid);
    }
  }

  function findNextUpcomingNote() {
    if (phase !== 'playing') return ELEGANCE_BEATMAP[0] || null;
    for (let i = 0; i < ELEGANCE_BEATMAP.length; i++) {
      if (noteStates[i] !== 0) continue;
      const dtNote = ELEGANCE_BEATMAP[i].time - songTime;
      if (dtNote >= -PERFECT_WIN && dtNote <= HALO_LEAD_SEC) return ELEGANCE_BEATMAP[i];
      if (dtNote > HALO_LEAD_SEC) break;
    }
    return null;
  }

  function drawSteppingStoneTiles(ctx, w, m, energy, beatFloat) {
    const { stageFloorY } = m;
    const tileCount = 7;
    const marginX = 14;
    const rowTopY = stageFloorY + 4;
    const rowBotY = stageFloorY + 28;
    const topSpan = w - marginX * 2 - 22;
    const botSpan = w - marginX * 2 + 6;
    const topLeft = (w - topSpan) * 0.5;
    const botLeft = (w - botSpan) * 0.5;

    // Beat phase wave pulsing every 83.84 BPM beat!
    const beatFrac = ((beatFloat % 1) + 1) % 1;
    const onBeatFlash = Math.pow(Math.max(0, 1 - beatFrac * 2.2), 2);
    const waveIdx = Math.floor((((beatFloat % 4) + 4) % 4) / 4 * tileCount);

    ctx.save();
    for (let i = 0; i < tileCount; i++) {
      const f0 = i / tileCount;
      const f1 = (i + 1) / tileCount;
      const gap = 2.2;
      const tx0 = topLeft + f0 * topSpan + gap;
      const tx1 = topLeft + f1 * topSpan - gap;
      const bx0 = botLeft + f0 * botSpan + gap;
      const bx1 = botLeft + f1 * botSpan - gap;

      const hitGlow = tileGlows[i];
      const isBeatTile = i === waveIdx || i === (tileCount - 1 - waveIdx);
      const basePulse = (isBeatTile ? onBeatFlash * 0.42 : onBeatFlash * 0.18) + energy * 0.14;
      const activeCol = hitGlow > 0.08 ? tileColors[i] : (i === 3 ? '#FDE047' : (i < 3 ? '#38BDF8' : '#FB7185'));
      const fillAlpha = clamp(0.10 + basePulse + hitGlow * 0.58, 0.10, 0.82);

      // Dark wet cobblestone base
      ctx.fillStyle = 'rgba(10, 15, 34, 0.84)';
      ctx.beginPath();
      ctx.moveTo(tx0, rowTopY);
      ctx.lineTo(tx1, rowTopY);
      ctx.lineTo(bx1, rowBotY);
      ctx.lineTo(bx0, rowBotY);
      ctx.closePath();
      ctx.fill();

      // Illuminated beat-tile surface
      ctx.save();
      ctx.globalAlpha = fillAlpha;
      ctx.fillStyle = activeCol;
      ctx.beginPath();
      ctx.moveTo(tx0, rowTopY);
      ctx.lineTo(tx1, rowTopY);
      ctx.lineTo(bx1, rowBotY);
      ctx.lineTo(bx0, rowBotY);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Crisp neon tile rim
      ctx.save();
      ctx.globalAlpha = clamp(0.28 + onBeatFlash * 0.35 + hitGlow * 0.72, 0.25, 1.0);
      ctx.strokeStyle = hitGlow > 0.35 ? '#FFFBEB' : activeCol;
      ctx.lineWidth = hitGlow > 0.2 ? 2.2 : 1.3;
      ctx.beginPath();
      ctx.moveTo(tx0, rowTopY);
      ctx.lineTo(tx1, rowTopY);
      ctx.lineTo(bx1, rowBotY);
      ctx.lineTo(bx0, rowBotY);
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawWorldAndDualStage(ctx, w, h, m, energy, beatFloat) {
    const actCfg = ACT_INFO[currentAct] || ACT_INFO[1];
    const key = `${w}|${h}|${currentAct}`;
    if (key !== bgCacheKey) {
      bgCacheKey = key;
      skyGrad = ctx.createLinearGradient(0, 0, w * 0.45, h);
      skyGrad.addColorStop(0, actCfg.skyTop);
      skyGrad.addColorStop(0.38, actCfg.skyMid);
      skyGrad.addColorStop(0.68, actCfg.skyRight);
      skyGrad.addColorStop(1, '#050814');
    }
    fillRectWithGradient(ctx, skyGrad, 0, 0, w, h);

    const { safe, clownX, clownY, heroX, heroY, stageFloorY } = m;
    const beatPulse = Math.abs(Math.sin(beatFloat * Math.PI));

    // 1. Cohesive Rainy Gotham Alley (Left) & Riverbank Sunset Pier Skyline (Right)
    ctx.save();
    ctx.fillStyle = 'rgba(8, 12, 28, 0.60)';
    ctx.fillRect(0, stageFloorY - 142, w * 0.48, 146);
    ctx.fillStyle = 'rgba(20, 15, 32, 0.50)';
    ctx.fillRect(w * 0.52, stageFloorY - 118, w * 0.48, 122);

    ctx.strokeStyle = `rgba(253, 224, 71, ${0.18 + energy * 0.22})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(w * 0.48, stageFloorY - 16);
    ctx.lineTo(w - 10, stageFloorY - 16);
    ctx.stroke();

    // Bass-Reactive Vintage Neon Marquee (`🎩 ELEGANCE CLUB`) + Mini 20Hz Equalizer Bars
    const signX = w * 0.47;
    const signY = Math.max(safe.top + 92, clownY - 88);
    ctx.save();
    ctx.globalAlpha = 0.52 + energy * 0.44;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.80)';
    roundRectPath(ctx, signX - 72, signY - 14, 144, 28, 9);
    ctx.fill();
    ctx.strokeStyle = currentAct === 3 ? '#FDE047' : '#C084FC';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.fillStyle = '#FEF08A';
    ctx.font = '900 12px "PingFang SC", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🎩 ELEGANCE 83.8', signX, signY + 0.5);
    ctx.restore();

    // 2. Dual Bass-Reactive Overhead Spotlights (`惊魂小丑` Violet-Cyan Left + `蛋小黄` Golden Pier Right)
    const [lr, lg, lb] = actCfg.leftSpot;
    const [rr, rg, rb] = actCfg.rightSpot;
    const leftBeamA = 0.20 + energy * 0.28;
    const rightBeamA = 0.28 + energy * 0.34 + spotlightFlare * 0.22;

    const leftCone = ctx.createRadialGradient(clownX, clownY - 58, 10, clownX, clownY + 26, 128 + energy * 24);
    leftCone.addColorStop(0, `rgba(${lr}, ${lg}, ${lb}, ${leftBeamA})`);
    leftCone.addColorStop(0.55, `rgba(56, 189, 248, ${leftBeamA * 0.52})`);
    leftCone.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.beginPath();
    ctx.moveTo(clownX - 18, safe.top + 42);
    ctx.lineTo(clownX + 18, safe.top + 42);
    ctx.lineTo(clownX + 94 + energy * 16, stageFloorY + 30);
    ctx.lineTo(clownX - 94 - energy * 16, stageFloorY + 30);
    ctx.closePath();
    fillWithGradient(ctx, leftCone);

    const rightCone = ctx.createRadialGradient(heroX, heroY - 64, 14, heroX, heroY + 30, 152 + energy * 28);
    rightCone.addColorStop(0, `rgba(${rr}, ${rg}, ${rb}, ${Math.min(0.76, rightBeamA)})`);
    rightCone.addColorStop(0.56, `rgba(251, 146, 60, ${rightBeamA * 0.45})`);
    rightCone.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.beginPath();
    ctx.moveTo(heroX - 24, safe.top + 42);
    ctx.lineTo(heroX + 24, safe.top + 42);
    ctx.lineTo(heroX + 118 + energy * 18, stageFloorY + 34);
    ctx.lineTo(heroX - 118 - energy * 18, stageFloorY + 34);
    ctx.closePath();
    fillWithGradient(ctx, rightCone);

    // Ambient Rain Streaks
    ctx.strokeStyle = `rgba(186, 230, 253, ${0.15 + energy * 0.18})`;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    for (let i = 0; i < raindrops.length; i++) {
      const r = raindrops[i];
      if (r.y < stageFloorY + 36) {
        ctx.moveTo(r.x, r.y);
        ctx.lineTo(r.x - 4, r.y + r.len);
      }
    }
    ctx.stroke();
    ctx.restore();

    // 3. Stepping-Stone Beat Tiles Under Both Dancers' Shoes!
    drawSteppingStoneTiles(ctx, w, m, energy, beatFloat);

    // Wet Puddle Reflections & Shockwave Ripples on Top of Tiles
    ctx.save();
    const clownFootY = stageFloorY + 12;
    const heroFootY = stageFloorY + 14;
    ctx.fillStyle = `rgba(56, 189, 248, ${0.16 + energy * 0.20})`;
    ctx.beginPath();
    ctx.ellipse(clownX + stepOffsetX * 0.72, clownFootY, 34 + energy * 10, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = `rgba(253, 224, 71, ${0.22 + energy * 0.26 + spotlightFlare * 0.18})`;
    ctx.beginPath();
    ctx.ellipse(heroX + stepOffsetX, heroFootY, 44 + energy * 14, 9.5, 0, 0, Math.PI * 2);
    ctx.fill();

    if (puddleRipple > 0.02) {
      const rp = 1 - puddleRipple;
      ctx.strokeStyle = `rgba(253, 224, 71, ${puddleRipple * 0.65})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(heroX + stepOffsetX, heroFootY, 32 + rp * 42, 6 + rp * 8, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // 4. V-Formation Backup Crew Evolution at 12+ and 24+ Combo (`pink` & `black` in Gentleman Sunglasses!)
    const spinAng = spinTimer > 0 ? (1 - spinTimer) * Math.PI * 2 : 0;
    const rawCos = spinTimer > 0 ? Math.cos(spinAng) : 1;
    const spinScaleX = Math.abs(rawCos) < 0.28 ? 0.28 : Math.abs(rawCos);
    const grooveBounce = (beatPulse * 6 + energy * 4.5) + Math.sin(Math.min(1, stepHop) * Math.PI) * 16;
    const bodyTilt = Math.sin(beatFloat * Math.PI) * 0.07 + poseTilt;

    const showPink = combo >= 12 || (currentAct === 3 && combo >= 6);
    const showBlack = combo >= 24 || (currentAct === 3 && combo >= 14);

    if (showPink) {
      const px = heroX - 64 + stepOffsetX * 0.6;
      const py = heroY - 24 - grooveBounce * 0.78;
      drawSprite(ctx, assets.getEggy('pink', 'pose'), px, py, 62, 62, {
        scaleX: spinScaleX,
        rot: bodyTilt * 0.9,
        shadow: true,
      });
      if (spinTimer <= 0 || rawCos > -0.25) {
        drawGentlemanAccessories(ctx, px + bodyTilt * 9, py - 1, 0.58, { bowColor: '#FDE047' });
      }
    }
    if (showBlack) {
      const bx = Math.min(w - 32, heroX + 56 + stepOffsetX * 0.6);
      const by = heroY - 26 - grooveBounce * 0.78;
      drawSprite(ctx, assets.getEggy('black', 'pose'), bx, by, 62, 62, {
        scaleX: spinScaleX,
        rot: bodyTilt * 0.9,
        shadow: true,
      });
      if (spinTimer <= 0 || rawCos > -0.25) {
        drawGentlemanAccessories(ctx, bx + bodyTilt * 9, by - 1, 0.58, { bowColor: '#FB7185' });
      }
    }

    // 5. Left Spotlight: `惊魂小丑` Lead Choreographer holding Roses!
    const nextNote = findNextUpcomingNote();
    const previewDir = nextNote && stepHop < 0.25
      ? (nextNote.move === 'left' ? -7 : (nextNote.move === 'right' ? 7 : 0))
      : 0;
    const jx = clownX + stepOffsetX * 0.82 + previewDir;
    const jy = clownY - grooveBounce * 0.85;
    const clownTilt = bodyTilt * 0.95 + previewDir * 0.01;

    drawSprite(ctx, assets.getHunter('clown'), jx, jy, 82, 90, {
      scaleX: spinScaleX,
      rot: clownTilt,
      shadow: true,
    });
    drawRoseBouquet(
      ctx,
      jx + 26,
      jy + 7 - roseThrustTimer * 10,
      clownTilt + 0.24 + roseThrustTimer * 0.28,
      0.85,
      '#FDA4AF',
    );

    // 6. Right-Center Golden Spotlight: Hero `蛋小黄绅士`!
    for (let i = 0; i < afterimages.length; i++) {
      const af = afterimages[i];
      drawSprite(ctx, assets.getEggy('yellow', 'pose'), af.x, af.y, 96, 96, {
        rot: af.rot,
        alpha: (af.life / 0.22) * 0.34,
      });
    }

    const propCfg = COSTUME_PROPS[propIdx] || COSTUME_PROPS[0];
    const hx = heroX + stepOffsetX;
    const hy = heroY - grooveBounce - glidePoseTimer * 6;
    const recoverWobble = missRecoverTimer > 0 ? Math.sin(missRecoverTimer * Math.PI * 3) * 0.14 : 0;
    const heroRot = bodyTilt + recoverWobble;

    // Golden Crescent Arc Trail when swinging Black Briefcase!
    if (briefcaseArcTimer > 0.02 || glidePoseTimer > 0.1) {
      const arcA = Math.max(briefcaseArcTimer, glidePoseTimer * 0.65);
      ctx.save();
      ctx.strokeStyle = `rgba(253, 224, 71, ${arcA * 0.82})`;
      ctx.lineWidth = 4.8 * arcA;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(hx - 14, hy - 4, 48, Math.PI * 0.72, Math.PI * 1.52);
      ctx.stroke();
      ctx.restore();
    }

    drawSprite(ctx, assets.getEggy('yellow', 'pose'), hx, hy, 100, 100, {
      scaleX: spinScaleX,
      scaleY: 1 + Math.sin(Math.min(1, stepHop) * Math.PI) * 0.07,
      rot: heroRot,
      shadow: true,
    });

    if (spinTimer <= 0 || rawCos > -0.25) {
      drawGentlemanAccessories(ctx, hx + heroRot * 15, hy - 2, 0.92, {
        bowColor: propCfg.bowtie,
        topHat: propCfg.topHat,
        glint: Math.max(lensGlintTimer, glidePoseTimer * 0.8),
      });
    }

    const caseLift = briefcaseArcTimer * 16 + (spinTimer > 0 ? 11 : 0) + glidePoseTimer * 10;
    const caseOut = briefcaseArcTimer * 7 + (spinTimer > 0 ? 9 : 0);
    drawBriefcase(
      ctx,
      hx - 42 - caseOut,
      hy + 10 - caseLift,
      heroRot - 0.22 - briefcaseArcTimer * 0.55,
      0.94,
      propCfg.fishMode,
    );

    const roseLift = roseThrustTimer * 15 + (spinTimer > 0 ? 11 : 0) + glidePoseTimer * 10;
    const roseOut = roseThrustTimer * 8 + (spinTimer > 0 ? 9 : 0);
    if (propCfg.fishMode && roseThrustTimer > 0.2) {
      drawSprite(
        ctx,
        assets.getProp('prop_fish'),
        hx + 44 + roseOut,
        hy + 4 - roseLift,
        45,
        45,
        { rot: heroRot + 0.45 },
      );
    } else {
      drawRoseBouquet(
        ctx,
        hx + 43 + roseOut,
        hy + 5 - roseLift,
        heroRot + 0.25 + roseThrustTimer * 0.35,
        0.95,
        '#F9A8D4',
      );
    }
  }

  function drawTaikoNoteToken(ctx, x, y, note, inSweetSpot) {
    const isAccent = note.type === 'accent';
    const isChain = note.type === 'chain';
    const isHold = note.type === 'hold';
    const style = MOVE_STYLES[note.move] || MOVE_STYLES.spin;
    const r = (isAccent || isHold) ? 28 : 21;

    ctx.save();
    ctx.translate(x, y);

    if (isAccent || isHold) {
      // Gleaming Double-Rim Royal-Gold Rose Drum (`r = 28px`)
      ctx.fillStyle = inSweetSpot ? 'rgba(255, 251, 235, 0.46)' : 'rgba(253, 224, 71, 0.28)';
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.28, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#92400E';
      ctx.beginPath();
      ctx.arc(0, 2.8, r, 0, Math.PI * 2);
      ctx.fill();

      const medalGrad = ctx.createRadialGradient(0, -r * 0.3, r * 0.1, 0, 0, r);
      medalGrad.addColorStop(0, '#FFFBEB');
      medalGrad.addColorStop(0.54, '#FDE047');
      medalGrad.addColorStop(1, '#D97706');
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      fillWithGradient(ctx, medalGrad);

      ctx.strokeStyle = '#FFFBEB';
      ctx.lineWidth = 3.0;
      ctx.stroke();

      ctx.strokeStyle = '#B45309';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.76, 0, Math.PI * 2);
      ctx.stroke();

      ctx.font = '900 18px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(isHold ? '🎩' : '🌹', -3, 1);
      drawFivePointStar(ctx, 9, -5, 5.2, 2.3, '#92400E');
      ctx.restore();

      if (isAccent) {
        drawBadge(ctx, x, y - r - 11, '👑 重拍', {
          bg: 'rgba(120, 53, 15, 0.95)',
          color: '#FEF08A',
          border: '#FDE047',
          fontSize: 10.5,
          h: 18,
          padX: 6,
        });
      }
      return;
    }

    // Crisp Neon-Cyan (`💼`) or Rose-Pink (`💐`) Beat Disc (`r = 21px`)
    ctx.fillStyle = inSweetSpot ? 'rgba(255, 255, 255, 0.42)' : style.glow;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.24, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = style.dark;
    ctx.beginPath();
    ctx.arc(0, 2.4, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = inSweetSpot ? '#FFFFFF' : style.color;
    ctx.lineWidth = isChain ? 3.0 : 2.6;
    ctx.stroke();

    if (isChain) {
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.80, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = style.color;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.58, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = '900 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(style.icon, 0, 1);
    ctx.restore();
  }

  function drawHoldHorizontalRibbon(ctx, xHead, xTail, y, isHeld) {
    const leftX = Math.min(xHead, xTail);
    const rightX = Math.max(xHead + 8, xTail);
    const rw = rightX - leftX;
    const rh = 38;
    const ry = y - rh * 0.5;

    ctx.save();
    // Outer golden aura
    ctx.fillStyle = isHeld ? 'rgba(253, 224, 71, 0.32)' : 'rgba(245, 158, 11, 0.20)';
    roundRectPath(ctx, leftX - 3, ry - 3, rw + 6, rh + 6, (rh + 6) * 0.5);
    ctx.fill();

    const grad = ctx.createLinearGradient(leftX, 0, rightX, 0);
    grad.addColorStop(0, '#FFFBEB');
    grad.addColorStop(0.35, isHeld ? '#FDE047' : '#FBBF24');
    grad.addColorStop(1, 'rgba(217, 119, 6, 0.88)');
    roundRectPath(ctx, leftX, ry, rw, rh, rh * 0.5);
    fillWithGradient(ctx, grad);

    ctx.strokeStyle = '#FFFBEB';
    ctx.lineWidth = isHeld ? 2.8 : 2.0;
    roundRectPath(ctx, leftX, ry, rw, rh, rh * 0.5);
    ctx.stroke();

    // End cap star token at tail
    ctx.fillStyle = '#FFFBEB';
    ctx.beginPath();
    ctx.arc(rightX - 10, y, 8, 0, Math.PI * 2);
    ctx.fill();
    drawFivePointStar(ctx, rightX - 10, y, 5.5, 2.4, '#B45309');

    if (rw >= 62) {
      ctx.fillStyle = '#78350F';
      ctx.font = '900 12px "PingFang SC", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(isHeld ? '✨ 优雅滑步中!' : '按住滑步 ▶', leftX + rw * 0.5 + 6, y + 0.5, rw - 38);
    }
    ctx.restore();
  }

  function drawTaikoGrooveTrack(ctx, w, m, energy, beatFloat, clockT) {
    const { trackY, trackH, trackLeft, trackRight, judgeX, judgeR, cx, padY } = m;
    const trackW = trackRight - trackLeft;
    const trackTop = trackY - trackH * 0.5;
    const beatPulse = Math.abs(Math.sin(beatFloat * Math.PI));
    const isFever = combo >= 12;

    ctx.save();

    // Vertical Light-Beam Conduit linking Vinyl Pad -> Target Judgment Drum -> Stage!
    if (judgeBeamAlpha > 0.01) {
      ctx.save();
      const beamGrad = ctx.createLinearGradient(0, padY, 0, m.stageFloorY);
      beamGrad.addColorStop(0, 'rgba(253, 224, 71, 0)');
      beamGrad.addColorStop(0.35, judgeBeamColor);
      beamGrad.addColorStop(0.65, '#FFFBEB');
      beamGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.globalAlpha = judgeBeamAlpha * 0.34;
      fillRectWithGradient(ctx, beamGrad, judgeX - 20, m.stageFloorY, 40, padY - m.stageFloorY);
      ctx.restore();
    }

    // 1. Dark-Velvet & Royal-Gold Trimmed Horizontal Taiko Musical Staff (`h = 74px`)
    ctx.fillStyle = 'rgba(4, 7, 20, 0.55)';
    roundRectPath(ctx, trackLeft, trackTop + 5, trackW, trackH, 22);
    ctx.fill();

    const staffGrad = ctx.createLinearGradient(0, trackTop, 0, trackTop + trackH);
    staffGrad.addColorStop(0, 'rgba(15, 23, 46, 0.96)');
    staffGrad.addColorStop(0.5, 'rgba(9, 13, 31, 0.97)');
    staffGrad.addColorStop(1, 'rgba(17, 24, 49, 0.96)');
    roundRectPath(ctx, trackLeft, trackTop, trackW, trackH, 22);
    fillWithGradient(ctx, staffGrad);

    // Subtle horizontal musical staff guide lines
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1;
    for (let s = -1; s <= 1; s++) {
      const sy = trackY + s * 17;
      ctx.beginPath();
      ctx.moveTo(judgeX, sy);
      ctx.lineTo(trackRight - 14, sy);
      ctx.stroke();
    }

    // Gold-trimmed outer staff border (glows intense gold in Fever!)
    ctx.strokeStyle = isFever ? '#FDE047' : 'rgba(253, 224, 71, 0.65)';
    ctx.lineWidth = isFever ? 2.8 : 2.0;
    roundRectPath(ctx, trackLeft, trackTop, trackW, trackH, 22);
    ctx.stroke();

    // 2. Scrolling Vertical Beat Grid Lines (`每拍一条节拍线`, every `0.71565s` locked to `ELEGANCE_PHASE_T0`)!
    const firstBeat = Math.max(0, Math.floor((clockT - ELEGANCE_PHASE_T0 - 0.15) / ELEGANCE_BEAT_SEC));
    const lastBeat = Math.ceil((clockT + LEAD_SEC - ELEGANCE_PHASE_T0) / ELEGANCE_BEAT_SEC);
    for (let b = firstBeat; b <= lastBeat; b++) {
      const bt = ELEGANCE_PHASE_T0 + b * ELEGANCE_BEAT_SEC;
      const bx = noteTimeToTrackX(bt, clockT, m);
      if (bx < trackLeft + 18 || bx > trackRight - 14) continue;
      const isBarDownbeat = b % 4 === 0;
      ctx.strokeStyle = isBarDownbeat
        ? 'rgba(253, 224, 71, 0.42)'
        : 'rgba(186, 230, 253, 0.19)';
      ctx.lineWidth = isBarDownbeat ? 2.0 : 1.2;
      ctx.beginPath();
      ctx.moveTo(bx, trackTop + 8);
      ctx.lineTo(bx, trackTop + trackH - 8);
      ctx.stroke();

      if (isBarDownbeat) {
        ctx.fillStyle = 'rgba(253, 224, 71, 0.65)';
        ctx.beginPath();
        ctx.arc(bx, trackTop + 7, 2.5, 0, Math.PI * 2);
        ctx.arc(bx, trackTop + trackH - 7, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 3. Glowing Double-Ring Target Judgment Drum at `(judgeX, trackY)` (`r = 30px`)!
    const drumScale = 1 + beatPulse * 0.045 + Math.sin(judgeDrumPop * Math.PI) * 0.14;
    ctx.save();
    ctx.translate(judgeX, trackY);
    ctx.scale(drumScale, drumScale);

    // Drum ambient aura
    ctx.fillStyle = judgeDrumPop > 0.2 ? 'rgba(253, 224, 71, 0.36)' : `rgba(253, 224, 71, ${0.14 + energy * 0.18})`;
    ctx.beginPath();
    ctx.arc(0, 0, judgeR + 7, 0, Math.PI * 2);
    ctx.fill();

    // Drum dark chamber
    ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
    ctx.beginPath();
    ctx.arc(0, 0, judgeR, 0, Math.PI * 2);
    ctx.fill();

    // Outer Royal-Gold Judgment Ring
    ctx.strokeStyle = judgeDrumPop > 0.25 ? '#FFFBEB' : '#FDE047';
    ctx.lineWidth = 3.4;
    ctx.stroke();

    // Inner Neon Target Ring
    ctx.strokeStyle = judgeDrumPop > 0.25 ? judgeBeamColor : 'rgba(254, 240, 138, 0.62)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, judgeR - 7, 0, Math.PI * 2);
    ctx.stroke();

    // Subtle target center crosshairs + '卡点' label
    ctx.fillStyle = 'rgba(254, 240, 138, 0.78)';
    ctx.font = '900 10.5px "PingFang SC", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('卡点', 0, 0.5);
    ctx.restore();

    // Active Hold Circular Progress Arc around `(judgeX, trackY)`!
    if (activeHoldIdx >= 0) {
      const hn = ELEGANCE_BEATMAP[activeHoldIdx];
      const prog = clamp(activeHoldHeldTime / Math.max(0.2, hn.dur), 0, 1);
      ctx.save();
      ctx.strokeStyle = '#FFFBEB';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(judgeX, trackY, judgeR + 5, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * prog);
      ctx.stroke();
      ctx.restore();
    }

    // 4. Pre-Start (`phase === 'ready'`): Poise Iconic Linked Phrase (`●━━●━━★`) + Shrinking Halo!
    if (phase === 'ready') {
      const haloRem = 1 - ((uiTime / ELEGANCE_BEAT_SEC) % 1);
      const haloR = judgeR + 26 * haloRem;
      ctx.save();
      ctx.strokeStyle = haloRem < 0.22 ? '#FFFBEB' : '#FDE047';
      ctx.globalAlpha = 0.35 + (1 - haloRem) * 0.62;
      ctx.lineWidth = haloRem < 0.22 ? 3.6 : 2.6;
      ctx.beginPath();
      ctx.arc(judgeX, trackY, haloR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Show a preview linked phrase on the track so the player understands sight-reading in 0.1s!
      const wobble = Math.sin(uiTime * 2.6) * 5;
      const p1x = judgeX + 68 + wobble;
      const p2x = judgeX + 126 + wobble;
      const p3x = judgeX + 190 + wobble;

      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.42)';
      ctx.lineWidth = 11;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p1x, trackY);
      ctx.lineTo(p3x, trackY);
      ctx.stroke();
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(p1x, trackY);
      ctx.lineTo(p3x, trackY);
      ctx.stroke();
      ctx.restore();

      drawTaikoNoteToken(ctx, p1x, trackY, { type: 'chain', move: 'left' }, false);
      drawTaikoNoteToken(ctx, p2x, trackY, { type: 'chain', move: 'right' }, false);
      drawTaikoNoteToken(ctx, p3x, trackY, { type: 'accent', move: 'spin' }, false);
      ctx.restore();
      return;
    }

    // 5. Shrinking Timing Halo (`缩圈卡点环`: r = 56px -> 30px as next note approaches within 0.50s!)
    let bestHaloRem = -1;
    let bestHaloColor = '#FDE047';
    for (let i = 0; i < ELEGANCE_BEATMAP.length; i++) {
      if (noteStates[i] !== 0) continue;
      const n = ELEGANCE_BEATMAP[i];
      const remSec = n.time - songTime;
      if (remSec >= -PERFECT_WIN && remSec <= HALO_LEAD_SEC) {
        bestHaloRem = clamp(remSec / HALO_LEAD_SEC, 0, 1);
        const st = MOVE_STYLES[n.move] || MOVE_STYLES.spin;
        bestHaloColor = (n.type === 'accent' || n.type === 'hold') ? '#FDE047' : st.color;
        break;
      }
      if (remSec > HALO_LEAD_SEC) break;
    }

    if (bestHaloRem >= 0) {
      const haloR = judgeR + 26 * bestHaloRem;
      const isLocked = bestHaloRem <= (PERFECT_WIN / HALO_LEAD_SEC + 0.04);
      ctx.save();
      ctx.strokeStyle = isLocked ? '#FFFBEB' : bestHaloColor;
      ctx.globalAlpha = 0.38 + (1 - bestHaloRem) * 0.62;
      ctx.lineWidth = isLocked ? 3.8 : 2.8;
      ctx.beginPath();
      ctx.arc(judgeX, trackY, haloR, 0, Math.PI * 2);
      ctx.stroke();

      for (let c = 0; c < 4; c++) {
        const ang = c * Math.PI * 0.5;
        ctx.beginPath();
        ctx.moveTo(judgeX + Math.cos(ang) * (haloR - 4), trackY + Math.sin(ang) * (haloR - 4));
        ctx.lineTo(judgeX + Math.cos(ang) * (haloR + 4), trackY + Math.sin(ang) * (haloR + 4));
        ctx.stroke();
      }
      ctx.restore();
    }

    // 6. Linked 8th-Note Groove Energy Bars (`●━━●━━★`) drawn behind note tokens!
    for (let i = 0; i < ELEGANCE_BEATMAP.length - 1; i++) {
      const n1 = ELEGANCE_BEATMAP[i];
      const n2 = ELEGANCE_BEATMAP[i + 1];
      if (n2.halfStep - n1.halfStep !== 1 && !(n1.chainGroup > 0 && n1.chainGroup === n2.chainGroup)) {
        continue;
      }
      const st1 = noteStates[i];
      const st2 = noteStates[i + 1];
      if ((st1 === 2 || st1 === 3) && (st2 === 2 || st2 === 3)) continue;
      if (n1.time - songTime > LEAD_SEC) break;
      if (n2.time - songTime < -GOOD_WIN) continue;

      const rawX1 = st1 === 2 ? judgeX : noteTimeToTrackX(n1.time, songTime, m);
      const rawX2 = noteTimeToTrackX(n2.time, songTime, m);
      const x1 = clamp(rawX1, trackLeft + 20, trackRight - 14);
      const x2 = clamp(rawX2, trackLeft + 20, trackRight - 14);
      if (x2 <= x1 + 3) continue;

      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.38)';
      ctx.lineWidth = 11;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x1, trackY);
      ctx.lineTo(x2, trackY);
      ctx.stroke();

      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(x1, trackY);
      ctx.lineTo(x2, trackY);
      ctx.stroke();
      ctx.restore();
    }

    // 7. Incoming Hold Ribbons & Beat Drum Tokens (Right -> Left so imminent notes render cleanly on top!)
    const visible = [];
    for (let i = 0; i < ELEGANCE_BEATMAP.length; i++) {
      const st = noteStates[i];
      if (st === 2 || st === 3) continue;
      const n = ELEGANCE_BEATMAP[i];
      const timeUntil = n.time - songTime;
      if (timeUntil > LEAD_SEC) break;

      const isHold = n.type === 'hold' && n.dur > 0;
      if (isHold) {
        const tailUntil = n.time + n.dur - songTime;
        if (tailUntil < -0.04) continue;
        const xHead = st === 1 ? judgeX : noteTimeToTrackX(n.time, songTime, m);
        const xTail = clamp(noteTimeToTrackX(n.time + n.dur, songTime, m), judgeX, trackRight - 12);
        if (xHead <= trackRight - 8) {
          visible.push({
            note: n,
            state: st,
            isHold: true,
            xHead: clamp(xHead, trackLeft + 24, trackRight - 12),
            xTail,
            inSweet: st === 1 || Math.abs(timeUntil) <= PERFECT_WIN,
          });
        }
      } else if (timeUntil >= -GOOD_WIN) {
        const nx = noteTimeToTrackX(n.time, songTime, m);
        if (nx >= trackLeft + 18 && nx <= trackRight - 10) {
          visible.push({
            note: n,
            state: st,
            isHold: false,
            xHead: nx,
            xTail: nx,
            inSweet: Math.abs(timeUntil) <= PERFECT_WIN,
          });
        }
      }
    }

    for (let k = visible.length - 1; k >= 0; k--) {
      const v = visible[k];
      if (v.isHold) {
        drawHoldHorizontalRibbon(ctx, v.xHead, v.xTail, trackY, v.state === 1);
      }
      drawTaikoNoteToken(ctx, v.xHead, trackY, v.note, v.inSweet);
    }

    ctx.restore();
  }

  function drawBottomVinylStompPad(ctx, m, energy, beatFloat) {
    const { padRect, padY, cx } = m;
    const beatPulse = Math.abs(Math.sin(beatFloat * Math.PI));
    const isHolding = activeHoldIdx >= 0 && heldPointers.size > 0;
    const isFever = combo >= 12;

    const sp = vinylPadSpring;
    const scaleX = sp > 0 ? 1 + Math.sin(sp * Math.PI) * 0.045 : 1 + beatPulse * 0.012;
    const scaleY = sp > 0 ? 1 - Math.sin(sp * Math.PI) * 0.075 : 1 + beatPulse * 0.012;
    const pressOffsetY = sp > 0 ? Math.sin(sp * Math.PI) * 3.5 : 0;

    ctx.save();
    ctx.translate(cx, padY + pressOffsetY);
    ctx.scale(scaleX, scaleY);

    const hw = padRect.w * 0.5;
    const hh = padRect.h * 0.5;

    // Outer Neon Bass Aura
    ctx.fillStyle = isHolding
      ? 'rgba(253, 224, 71, 0.36)'
      : `rgba(253, 224, 71, ${0.14 + energy * 0.20 + sp * 0.22})`;
    roundRectPath(ctx, -hw - 6, -hh - 6, padRect.w + 12, padRect.h + 12, hh + 6);
    ctx.fill();

    // 3D Bottom Lip Shadow
    ctx.fillStyle = '#78350F';
    roundRectPath(ctx, -hw, -hh + 4.5, padRect.w, padRect.h, hh);
    ctx.fill();

    // Velvet-Gold Ergonomic Stomp Pad Surface
    const padGrad = ctx.createLinearGradient(0, -hh, 0, hh);
    if (isHolding || sp > 0.35) {
      padGrad.addColorStop(0, '#FEF08A');
      padGrad.addColorStop(0.5, '#FACC15');
      padGrad.addColorStop(1, '#D97706');
    } else {
      padGrad.addColorStop(0, '#1E1B4B');
      padGrad.addColorStop(0.55, '#0F172A');
      padGrad.addColorStop(1, '#1E293B');
    }
    roundRectPath(ctx, -hw, -hh, padRect.w, padRect.h, hh);
    fillWithGradient(ctx, padGrad);

    // Top Specular Highlight Bevel
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    roundRectPath(ctx, -hw + 12, -hh + 4, padRect.w - 24, padRect.h * 0.34, hh * 0.4);
    ctx.fill();

    ctx.strokeStyle = (isHolding || isFever || sp > 0.25) ? '#FFFBEB' : '#FDE047';
    ctx.lineWidth = 2.8;
    roundRectPath(ctx, -hw, -hh, padRect.w, padRect.h, hh);
    ctx.stroke();

    // Spinning Golden-Neon Vinyl Disc on Left Side of the Pad!
    const discX = -hw + 42;
    const discR = 25;
    ctx.save();
    ctx.translate(discX, 0);
    ctx.rotate(vinylSpinAngle);

    ctx.fillStyle = '#090D16';
    ctx.beginPath();
    ctx.arc(0, 0, discR, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 2.0;
    ctx.stroke();

    // Vinyl grooves + rotating specular sheen arcs
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, discR * 0.72, 0.2, 1.35);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, discR * 0.72, 3.34, 4.49);
    ctx.stroke();

    ctx.fillStyle = '#E11D48';
    ctx.beginPath();
    ctx.arc(0, 0, discR * 0.40, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Crisp Pad Labels
    const lightBg = isHolding || sp > 0.35;
    const textX = 22;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = lightBg ? '#1E1B4B' : '#FEF08A';
    ctx.font = '900 15.5px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
    ctx.fillText(
      isHolding ? '✨ 按住滑步蓄力中!' : '🎩 全屏任意处点按踩点',
      textX,
      -8,
      padRect.w - 86,
    );

    ctx.fillStyle = lightBg ? '#78350F' : '#BAE6FD';
    ctx.font = '700 11px "PingFang SC", system-ui, sans-serif';
    ctx.fillText(
      phase === 'ready' ? '点击屏幕立即开启原曲卡点 ▶' : '盯准上方金环重合踩拍 · 长条按住',
      textX,
      11,
      padRect.w - 86,
    );

    ctx.restore();

    if (phase === 'ready') {
      drawFeedFingerCue(ctx, cx, padY - 12, uiTime, '点任意处开跳原曲!');
    }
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

  function drawTopHudAndOverlays(ctx, w, m) {
    const { safe, cx } = m;
    const hudY = safe.top + 20;

    // 1. Left Score Pill (`🎵 X,XXX`)
    drawBadge(ctx, safe.left + 58, hudY, `🎵 ${score.toLocaleString()}`, {
      bg: 'rgba(15, 23, 42, 0.88)',
      color: '#FDE047',
      border: '#FDE047',
      fontSize: 13.5,
      h: 28,
      padX: 10,
      maxWidth: 112,
    });

    // 2. Center Act & Combo Pill + Sleek Beat/Song Progress Bar
    const actLabel = (ACT_INFO[currentAct] || ACT_INFO[1]).label;
    const isFever = combo >= 12;
    const pillText = combo >= 3 ? `${actLabel} · ${isFever ? '👑' : '🔥'}${combo}连` : actLabel;
    const soundX = Math.min(w - 34, safe.right - 22);
    const centerPillX = (safe.left + 114 + (soundX - 28)) * 0.5;
    const maxCenterW = Math.max(128, (soundX - 32) - (safe.left + 118));

    ctx.save();
    const popSc = 1 + comboPop * 0.08;
    ctx.translate(centerPillX, hudY);
    ctx.scale(popSc, popSc);
    drawBadge(ctx, 0, 0, pillText, {
      bg: isFever ? 'rgba(180, 83, 9, 0.92)' : 'rgba(15, 23, 42, 0.86)',
      color: '#FFFBEB',
      border: isFever ? '#FDE047' : 'rgba(255, 255, 255, 0.28)',
      fontSize: 12,
      h: 28,
      padX: 10,
      maxWidth: maxCenterW,
    });
    ctx.restore();

    // Sleek Song Progress Bar with Act 2 (11.91s) & Act 3 (25.50s) Markers
    const barW = Math.min(safe.width - 12, 346);
    const barX = (w - barW) * 0.5;
    const barY = safe.top + 39;
    const prog = phase === 'playing' ? clamp(songTime / ELEGANCE_DURATION, 0, 1) : (phase === 'over' ? 1 : 0);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    roundRectPath(ctx, barX, barY, barW, 4.5, 2.25);
    ctx.fill();

    if (prog > 0) {
      const fillGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
      fillGrad.addColorStop(0, '#38BDF8');
      fillGrad.addColorStop(0.5, '#FB7185');
      fillGrad.addColorStop(1, '#FDE047');
      roundRectPath(ctx, barX, barY, Math.max(6, barW * prog), 4.5, 2.25);
      fillWithGradient(ctx, fillGrad);
    }

    const actTicks = [11.9066 / ELEGANCE_DURATION, 25.5039 / ELEGANCE_DURATION];
    ctx.fillStyle = 'rgba(253, 224, 71, 0.88)';
    for (let i = 0; i < actTicks.length; i++) {
      const tx = barX + barW * actTicks[i];
      ctx.beginPath();
      ctx.arc(tx, barY + 2.25, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Top-Right Sound Mute Toggle
    soundRect = drawSoundButton(ctx, soundX, hudY, audio.muted);

    // 4. Pre-Start Selectable Costume Props Bar (`phase === 'ready'`)
    if (phase === 'ready') {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < COSTUME_PROPS.length; i++) {
        const r = propPillRects[i];
        const active = propIdx === i;
        ctx.fillStyle = active ? 'rgba(253, 224, 71, 0.95)' : 'rgba(15, 23, 42, 0.84)';
        roundRectPath(ctx, r.x, r.y, r.w, r.h, 13);
        ctx.fill();
        ctx.strokeStyle = active ? '#FFFBEB' : 'rgba(255, 255, 255, 0.25)';
        ctx.lineWidth = active ? 2 : 1.2;
        ctx.stroke();

        ctx.fillStyle = active ? '#1E1B4B' : '#E2E8F0';
        ctx.font = `${active ? '900' : '700'} 11.5px "PingFang SC", system-ui, sans-serif`;
        ctx.fillText(COSTUME_PROPS[i].label, r.x + r.w * 0.5, r.y + r.h * 0.5 + 0.5, r.w - 8);
      }
      ctx.restore();
    }

    // 5. Floating Stage Callout Banner
    if (stageBanner.timer > 0 && phase === 'playing') {
      const by = safe.top + 64 - (1 - stageBanner.pop) * 4;
      const sc = 1 + Math.sin(stageBanner.pop * Math.PI) * 0.12;
      ctx.save();
      ctx.globalAlpha = Math.min(1, stageBanner.timer * 3.2);
      ctx.translate(cx, by);
      ctx.scale(sc, sc);
      ctx.font = '900 19.5px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 6;
      ctx.strokeStyle = 'rgba(7, 10, 26, 0.94)';
      ctx.strokeText(stageBanner.text, 0, 0, w - 28);
      ctx.fillStyle = stageBanner.color;
      ctx.fillText(stageBanner.text, 0, 0, w - 28);
      if (stageBanner.sub) {
        ctx.font = '800 12px "PingFang SC", system-ui, sans-serif';
        ctx.strokeText(stageBanner.sub, 0, 20, w - 36);
        ctx.fillStyle = '#FFFBEB';
        ctx.fillText(stageBanner.sub, 0, 20, w - 36);
      }
      ctx.restore();
    }
  }

  function draw(ctx, w, h) {
    if (!layoutReady) layout(w, h);
    const m = getStageMetrics();
    const clockT = phase === 'playing' ? songTime : uiTime;
    const beatFloat = (clockT - ELEGANCE_PHASE_T0) / ELEGANCE_BEAT_SEC;
    const energy = phase === 'playing'
      ? sampleRealEnergy(songTime)
      : (0.34 + Math.abs(Math.sin(beatFloat * Math.PI)) * 0.24);

    ctx.save();
    juice.applyShake(ctx, w, h);
    drawWorldAndDualStage(ctx, w, h, m, energy, beatFloat);
    drawTaikoGrooveTrack(ctx, w, m, energy, beatFloat, clockT);
    drawBottomVinylStompPad(ctx, m, energy, beatFloat);
    drawPetals(ctx);
    juice.draw(ctx);
    ctx.restore();

    if (spotlightFlare > 0.02) {
      ctx.fillStyle = `rgba(255, 251, 235, ${spotlightFlare * 0.13})`;
      ctx.fillRect(0, 0, w, h);
    }

    drawTopHudAndOverlays(ctx, w, m);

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
    heldPointers.clear();
    if (phase === 'playing') {
      bgmPausedOffset = songTime;
    }
    eleganceAudio.stopBgm(false);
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
