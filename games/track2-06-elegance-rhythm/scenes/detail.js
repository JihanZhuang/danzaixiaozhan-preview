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
const LEAD_TIME = 1.45;
const HALO_LEAD_SEC = 0.55;

// Judgment windows & generous thumb forgiveness
const PERFECT_WIN = 0.072;
const GREAT_WIN = 0.140;
const GOOD_WIN = 0.210;
const HORIZ_FORGIVE_PX = 48;

// 3D Perspective scaling (0.42x at horizon -> 1.0x at judgeY)
const MIN_PERSP_SCALE = 0.42;
const Z_FAR = 1 / MIN_PERSP_SCALE; // ~2.38095
const Z_NEAR = 1.0;

const LANES = [
  {
    id: 0,
    icon: '💼',
    pedalLabel: '💼 左垫步',
    shortLabel: '左垫步',
    color: '#38BDF8',
    bright: '#E0F2FE',
    dark: '#0369A1',
    glow: 'rgba(56, 189, 248, 0.42)',
  },
  {
    id: 1,
    icon: '🌹',
    pedalLabel: '🌹 优雅重拍',
    shortLabel: '优雅重拍',
    color: '#FDE047',
    bright: '#FEF9C3',
    dark: '#B45309',
    glow: 'rgba(253, 224, 71, 0.48)',
  },
  {
    id: 2,
    icon: '💐',
    pedalLabel: '💐 右垫步',
    shortLabel: '右垫步',
    color: '#FB7185',
    bright: '#FFE4E6',
    dark: '#BE123C',
    glow: 'rgba(251, 113, 133, 0.42)',
  },
];

// 3 Selectable Gentleman Costume Props on Pre-Start (`phase === 'ready'`)
const COSTUME_PROPS = [
  { id: 'classic', label: '💼 经典公文包', bowtie: '#E11D48', topHat: false, fishMode: false },
  { id: 'tophat', label: '🎩 爵士高礼帽', bowtie: '#FDE047', topHat: true, fishMode: false },
  { id: 'goldfish', label: '🐟 黄金咸鱼包', bowtie: '#38BDF8', topHat: false, fishMode: true },
];

const ACT_INFO = {
  1: {
    label: '第1幕·雨夜登场',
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

const POSE_CALLOUTS = [
  '✨ 优雅转身!',
  '🎩 优雅永不过时!',
  '🕶️ 灵魂重拍!',
  '🌹 绅士亮相!',
];

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function projectNoteScale(u) {
  const cu = clamp(u, -0.08, 1.18);
  const z = Math.max(0.76, Z_FAR - (Z_FAR - Z_NEAR) * cu);
  return 1 / z; // 0.42 -> 1.0 at u=1
}

function scaleToProgress(scale) {
  return (scale - MIN_PERSP_SCALE) / (1 - MIN_PERSP_SCALE);
}

/**
 * Shared 0ms Eager Audio Pre-Decoder stored on `progress._eleganceAudio`.
 * Reuses already-decoded buffers from `feed.js` or eagerly decodes on cold-start Frame 0.
 */
function ensureEleganceAudio(progress, audio) {
  if (progress._eleganceAudio) {
    progress._eleganceAudio.preloadAll();
    return progress._eleganceAudio;
  }

  const rawBytes = Object.create(null);
  const blobUrls = Object.create(null);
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
    const srcUrl = blobUrls[key] || ELEGANCE_AUDIO_FILES[key];
    if (typeof Audio === 'undefined' || !srcUrl) return;
    if (key === 'bgm') {
      if (bgmHtml && (bgmHtml._fromBlob || !blobUrls.bgm)) return;
      try {
        const el = new Audio(srcUrl);
        el.preload = 'auto';
        el._fromBlob = !!blobUrls.bgm;
        bgmHtml = el;
      } catch (_) {}
      return;
    }
    const existing = htmlPools[key];
    if (existing && (existing.fromBlob || !blobUrls[key])) return;
    const list = [];
    for (let i = 0; i < 4; i++) {
      try {
        const el = new Audio(srcUrl);
        el.preload = 'auto';
        if ('preservesPitch' in el) el.preservesPitch = false;
        if ('webkitPreservesPitch' in el) el.webkitPreservesPitch = false;
        list.push(el);
      } catch (_) {}
    }
    if (list.length > 0) {
      htmlPools[key] = { list, idx: 0, fromBlob: !!blobUrls[key] };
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
        if (!blobUrls[key] && typeof Blob !== 'undefined' && typeof URL !== 'undefined' && URL.createObjectURL) {
          try {
            blobUrls[key] = URL.createObjectURL(new Blob([arr], { type: 'audio/mpeg' }));
          } catch (_) {}
        }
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

  function playSfx(key, gainValue = 0.48, rate = 1.0, minGapMs = 14) {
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
        bgmHtml = new Audio(blobUrls.bgm || ELEGANCE_AUDIO_FILES.bgm);
        bgmHtml.preload = 'auto';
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
      return ac.currentTime - bgmStartCtxTime;
    }
    if (usingHtmlBgm && bgmHtml && !bgmHtml.paused) {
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
    buffers,
    blobUrls,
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

  // Brass handle
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, -12, 6.2, Math.PI, 0);
  ctx.stroke();

  // Iconic black leather briefcase body
  ctx.fillStyle = '#0F172A';
  roundRectPath(ctx, -16, -12, 32, 23, 4.5);
  ctx.fill();
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 1.9;
  ctx.stroke();

  // Top leather bevel + golden clasp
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

  // Wrapping cone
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

  // Golden ribbon bow
  ctx.fillStyle = '#FDE047';
  ctx.beginPath();
  ctx.arc(0, 5.5, 3.4, 0, Math.PI * 2);
  ctx.fill();

  // 3 blooming crimson/pink roses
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

  // Cool dark gentleman sunglasses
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

  // Specular lens diagonal shine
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

  // Star lens glint on center `pose` / `hold` downbeats!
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
  let lastHwTime = -1;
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
  let poseCalloutSeq = 0;

  // Note states: 0 = pending, 1 = active_hold, 2 = hit, 3 = missed
  const noteStates = new Uint8Array(ELEGANCE_BEATMAP.length);

  // Active hold state (`type === 'hold'`)
  let activeHoldIdx = -1;
  let activeHoldHeldTime = 0;
  let holdTickAccum = 0;
  const heldPointers = new Map(); // pointerId -> lane

  // Dual-spotlight dance choreography & juice state
  let stepOffsetX = 0;
  let targetStepX = 0;
  let poseTilt = 0;
  let targetTilt = 0;
  let stepHop = 0;
  let spinTimer = 0;         // 1.0 -> 0.0 for 360° gentleman spin
  let briefcaseArcTimer = 0; // Golden arc trail when swinging black briefcase left
  let roseThrustTimer = 0;   // Forward bouquet flourish when stepping right
  let lensGlintTimer = 0;    // Sunglasses star-glint on center pose/hold
  let spotlightFlare = 0;    // Golden pier spotlight flare
  let missRecoverTimer = 0;  // Gentle muted brush step recovery
  let comboPop = 0;
  let puddleRipple = 0;

  const laneBeamAlpha = [0, 0, 0];
  const pedalSpring = [0, 0, 0];
  const stageBanner = { text: '', sub: '', color: '#FDE047', timer: 0, pop: 0 };

  // Zero-alloc rain streaks & dynamic rose petals
  const raindrops = Array.from({ length: 28 }, (_, i) => ({
    x: (i * 59) % 390,
    y: (i * 43) % 480,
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

  function showStageBanner(text, color = '#FDE047', dur = 0.82, sub = '') {
    stageBanner.text = text;
    stageBanner.sub = sub;
    stageBanner.color = color;
    stageBanner.timer = dur;
    stageBanner.pop = 1.0;
  }

  function getStageMetrics() {
    const safe = bridge.getSafeRect();
    const judgeY = Math.round(Math.min(safe.bottom - 58, H * 0.83));
    const runwayTopY = Math.round(clamp(H * 0.49, safe.top + 210, judgeY - 185));
    const cx = W * 0.5;
    const topW = Math.min(176, W * 0.45);
    const botW = Math.min(354, W - 18);
    const laneSpacing = botW / 3;
    const pedalX = [cx - laneSpacing, cx, cx + laneSpacing];
    const pedalR = [35, 40, 35];

    // Iconic Dual-Spotlight Positions (`惊魂小丑` left alley + `蛋小黄绅士` right-center pier)
    const clownX = Math.round(W * 0.28);
    const clownY = Math.round(clamp(H * 0.39, safe.top + 135, runwayTopY - 30));
    const heroX = Math.round(W * 0.65);
    const heroY = Math.round(clamp(H * 0.41, safe.top + 146, runwayTopY - 22));

    return {
      safe,
      cx,
      runwayTopY,
      judgeY,
      topW,
      botW,
      laneSpacing,
      pedalX,
      pedalR,
      clownX,
      clownY,
      heroX,
      heroY,
    };
  }

  function updatePropPillsLayout() {
    const safe = bridge.getSafeRect();
    const gap = 8;
    const totalW = Math.min(safe.width - 12, 344);
    const pw = Math.floor((totalW - gap * 2) / 3);
    const startX = Math.round((W - (pw * 3 + gap * 2)) * 0.5);
    const py = Math.round(safe.top + 54);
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

  function getFeverMult() {
    if (combo >= 30) return 1.5;
    if (combo >= 15) return 1.25;
    return 1.0;
  }

  function resetShow(startNow = false, tapLane = 1) {
    eleganceAudio.stopBgm(true);
    noteStates.fill(0);
    petals.length = 0;
    afterimages.length = 0;
    heldPointers.clear();
    juice.clear();

    songTime = 0;
    lastHwTime = -1;
    bgmPausedOffset = 0;
    currentAct = 1;
    score = 0;
    combo = 0;
    maxCombo = 0;
    perfectCount = 0;
    greatCount = 0;
    goodCount = 0;
    missCount = 0;
    poseCalloutSeq = 0;

    activeHoldIdx = -1;
    activeHoldHeldTime = 0;
    holdTickAccum = 0;

    stepOffsetX = 0;
    targetStepX = 0;
    poseTilt = 0;
    targetTilt = 0;
    stepHop = 0;
    spinTimer = 0;
    briefcaseArcTimer = 0;
    roseThrustTimer = 0;
    lensGlintTimer = 0;
    spotlightFlare = 0;
    missRecoverTimer = 0;
    comboPop = 0;
    puddleRipple = 0;
    stageBanner.timer = 0;
    stageBanner.pop = 0;
    bgCacheKey = '';

    for (let i = 0; i < 3; i++) {
      laneBeamAlpha[i] = 0;
      pedalSpring[i] = 0;
    }

    if (startNow) {
      phase = 'playing';
      eleganceAudio.startBgm(0, BGM_GAIN);
      eleganceAudio.playSfx('tap_snap', 0.36, 1.0, 10);
      stepHop = 0.85;
      lensGlintTimer = 0.85;
      laneBeamAlpha[tapLane] = 0.85;
      pedalSpring[tapLane] = 1.0;
      const m = getStageMetrics();
      juice.ring(m.pedalX[tapLane], m.judgeY, 68, LANES[tapLane].color);
      showStageBanner('🎩 原曲开秀 · 缩圈重合踩踏板!', '#FDE047', 0.95);
    } else {
      phase = 'ready';
      eleganceAudio.preloadAll();
    }
  }

  function triggerDanceChoreography(lane, isPoseOrHold, isPerfect, m) {
    pushHeroAfterimage(m.heroX + stepOffsetX, m.heroY, poseTilt);
    missRecoverTimer = 0;
    puddleRipple = 1.0;

    if (lane === 0) {
      // Hit Lane 0 (💼 左垫步): Snap-step left (-18px), tilt -0.18 rad, swing Black Briefcase high with golden arc!
      targetStepX = -18;
      targetTilt = -0.18;
      stepHop = 1.0;
      briefcaseArcTimer = 1.0;
    } else if (lane === 2) {
      // Hit Lane 2 (💐 右垫步): Snap-step right (+18px), tilt +0.18 rad, thrust Rose Bouquet with 6+ crimson/pink petals!
      targetStepX = 18;
      targetTilt = 0.18;
      stepHop = 1.0;
      roseThrustTimer = 1.0;
      spawnRosePetals(m.heroX + 44, m.heroY - 12, isPerfect ? 8 : 6, 26);
      spawnRosePetals(m.clownX + 26, m.clownY - 10, 4, 20);
    } else {
      // Hit Lane 1 (🌹 优雅转身 / hold): 360° gentleman spin, sunglasses lens star-glint, golden spotlight flare!
      targetStepX = 0;
      targetTilt = 0;
      stepHop = 1.15;
      spinTimer = 1.0;
      lensGlintTimer = 1.0;
      spotlightFlare = 1.0;
      spawnRosePetals(m.heroX, m.heroY - 22, isPoseOrHold ? 12 : 8, 54);
      spawnRosePetals(m.clownX, m.clownY - 18, 6, 36);
    }
  }

  function awardNoteHit(noteIdx, absErr) {
    const note = ELEGANCE_BEATMAP[noteIdx];
    const lane = note.lane;
    const isHold = note.type === 'hold' && note.dur > 0;
    const isPose = lane === 1 || note.type === 'pose' || isHold;
    const isFinale = noteIdx === ELEGANCE_BEATMAP.length - 1;
    const m = getStageMetrics();
    const px = m.pedalX[lane];
    const py = m.judgeY;

    let tier = 'GOOD';
    let basePts = 65;
    if (absErr <= PERFECT_WIN) {
      tier = 'PERFECT';
      basePts = 150;
      perfectCount++;
    } else if (absErr <= GREAT_WIN) {
      tier = 'GREAT';
      basePts = 105;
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

    laneBeamAlpha[lane] = tier === 'PERFECT' ? 1.0 : 0.72;
    pedalSpring[lane] = 1.0;

    // Studio-Mastered Unpitched Acoustic Percussion SFX Locked to the Groove!
    if (isPose) {
      eleganceAudio.playSfx('tap_clap', 0.56, 1.0, 12);
    } else {
      const snapGain = tier === 'PERFECT' ? 0.48 : 0.36;
      const snapRate = lane === 0 ? 0.98 : 1.03;
      eleganceAudio.playSfx('tap_snap', snapGain, snapRate, 12);
    }

    // Combo milestones (15 / 30 / 45 / 60) or Finale Climax flourish!
    const isMilestone = combo === 15 || combo === 30 || combo === 45 || combo === 60;
    if (isMilestone || isFinale) {
      eleganceAudio.playSfx('tap_flourish', 0.54, 1.0, 14);
      spotlightFlare = 1.0;
      spawnRosePetals(m.cx, m.heroY - 36, 18, 120);
    }

    triggerDanceChoreography(lane, isPose, tier === 'PERFECT', m);

    if (isHold) {
      noteStates[noteIdx] = 1; // active_hold
      activeHoldIdx = noteIdx;
      activeHoldHeldTime = 0;
      holdTickAccum = 0;
      juice.hitStop(0.022);
      juice.punch(6, 0, -1, 0.016);
      juice.ring(px, py, 92, '#FDE047');
      showStageBanner(`🌹 ${note.cue || '按住定格 · 优雅旋转!'}`, '#FDE047', 0.95, '按住踏板蓄满金光!');
      return;
    }

    noteStates[noteIdx] = 2;

    if (isPose) {
      juice.hitStop(0.022);
      juice.punch(6, 0, -1, 0.016);
      juice.slash(px, py, 0.35, tier === 'PERFECT' ? 108 : 78, '#FDE047', 7.5, true);
      juice.ring(px, py, tier === 'PERFECT' ? 102 : 76, '#FDE047');
      juice.burst(px, py - 6, tier === 'PERFECT' ? 20 : 12, ['#FDE047', '#FFFBEB', '#FB7185'], 285, 6.8);

      const poseLabel = note.cue
        ? `🎩 ${note.cue}`
        : POSE_CALLOUTS[(poseCalloutSeq++) % POSE_CALLOUTS.length];
      juice.floatText(m.heroX, m.heroY - 64, `${poseLabel} +${pts}`, '#FDE047', 23);
      showStageBanner(
        isMilestone ? `👑 ${combo}连击 FEVER! ×${feverMult.toFixed(2)}` : `${tier}! ${poseLabel}`,
        '#FDE047',
        0.82,
      );
    } else {
      const col = LANES[lane].color;
      juice.punch(tier === 'PERFECT' ? 4.8 : 3.2, (lane - 1) * 0.45, -1, tier === 'PERFECT' ? 0.012 : 0.007);
      if (tier === 'PERFECT') {
        juice.slash(px, py, (lane - 1) * 0.35 + 0.35, 80, col, 6, true);
      }
      juice.ring(px, py, tier === 'PERFECT' ? 80 : 58, tier === 'PERFECT' ? '#FDE047' : col);
      juice.burst(px, py - 4, tier === 'PERFECT' ? 14 : 8, [col, '#FDE047', '#FFFFFF'], 235, 5.6);

      const tierColor = tier === 'PERFECT' ? '#FDE047' : (tier === 'GREAT' ? '#7DD3FC' : '#E2E8F0');
      const floatMsg = isMilestone
        ? `🔥 ${combo}连击解锁伴舞!`
        : `${tier} +${pts}`;
      juice.floatText(px, py - 46, floatMsg, tierColor, tier === 'PERFECT' ? 22 : 19);

      if (note.cue || isMilestone) {
        showStageBanner(
          isMilestone ? `🔥 ${combo}连击达成 · 墨镜男团助阵!` : `✨ ${note.cue}`,
          '#FDE047',
          0.82,
        );
      }
    }
  }

  function completeActiveHold(noteIdx, ratioHeld) {
    if (noteIdx < 0 || noteIdx >= ELEGANCE_BEATMAP.length) return;
    const note = ELEGANCE_BEATMAP[noteIdx];
    noteStates[noteIdx] = 2;
    activeHoldIdx = -1;

    const m = getStageMetrics();
    const px = m.pedalX[note.lane];
    const py = m.judgeY;
    const cleanBonus = ratioHeld >= 0.5;

    if (cleanBonus) {
      const bonus = Math.round((ratioHeld >= 0.88 ? 190 : 120) * getFeverMult());
      score += bonus;
      progress.score = score;
      eleganceAudio.playSfx('tap_flourish', 0.54, 1.0, 12);
      spotlightFlare = 0.9;
      lensGlintTimer = 1.0;
      pedalSpring[note.lane] = 1.0;
      laneBeamAlpha[note.lane] = 1.0;
      spawnRosePetals(m.heroX, m.heroY - 26, 14, 68);
      juice.punch(6, 0, -1, 0.016);
      juice.ring(px, py, 106, '#FDE047');
      juice.burst(px, py - 6, 18, ['#FDE047', '#FB7185', '#FFFBEB'], 270, 6.5);
      juice.floatText(m.heroX, m.heroY - 64, `🎩 定格满分! +${bonus}`, '#FDE047', 23);
    }
  }

  function findBestNoteInLane(targetLane) {
    let best = null;
    for (let i = 0; i < ELEGANCE_BEATMAP.length; i++) {
      if (noteStates[i] !== 0) continue;
      const n = ELEGANCE_BEATMAP[i];
      if (n.lane !== targetLane) continue;
      const absErr = Math.abs(songTime - n.time);
      if (absErr <= GOOD_WIN) {
        if (!best || absErr < best.absErr) {
          best = { idx: i, absErr };
        }
      }
      if (n.time - songTime > GOOD_WIN) break;
    }
    return best;
  }

  function laneFromX(x, m) {
    const leftSplit = m.cx - m.laneSpacing * 0.5;
    const rightSplit = m.cx + m.laneSpacing * 0.5;
    if (x < leftSplit) return 0;
    if (x > rightSplit) return 2;
    return 1;
  }

  function handleGameplayTap(pt) {
    const m = getStageMetrics();
    const primaryLane = laneFromX(pt.x, m);

    // 1. Primary lane match within GOOD_WIN (<= 0.210s)
    let match = findBestNoteInLane(primaryLane);

    // 2. Generous 48px horizontal forgiveness toward nearest active note within 0.210s!
    if (!match) {
      const leftSplit = m.cx - m.laneSpacing * 0.5;
      const rightSplit = m.cx + m.laneSpacing * 0.5;
      const neighborLanes = [];
      if (primaryLane === 0 && Math.abs(pt.x - leftSplit) <= HORIZ_FORGIVE_PX) {
        neighborLanes.push(1);
      } else if (primaryLane === 2 && Math.abs(pt.x - rightSplit) <= HORIZ_FORGIVE_PX) {
        neighborLanes.push(1);
      } else if (primaryLane === 1) {
        if (Math.abs(pt.x - leftSplit) <= HORIZ_FORGIVE_PX) neighborLanes.push(0);
        if (Math.abs(pt.x - rightSplit) <= HORIZ_FORGIVE_PX) neighborLanes.push(2);
      }

      for (let k = 0; k < neighborLanes.length; k++) {
        const cand = findBestNoteInLane(neighborLanes[k]);
        if (cand && (!match || cand.absErr < match.absErr)) {
          match = cand;
        }
      }
    }

    if (match) {
      awardNoteHit(match.idx, match.absErr);
      return true;
    }

    // Freestyle tap between notes: subtle pedal bounce + muted acoustic brush (never ruins combo or song!)
    pedalSpring[primaryLane] = 0.7;
    laneBeamAlpha[primaryLane] = Math.max(laneBeamAlpha[primaryLane], 0.36);
    stepHop = Math.max(stepHop, 0.38);
    targetStepX = (primaryLane - 1) * 9;
    eleganceAudio.playSfx('tap_brush', 0.14, 1.08, 28);
    juice.ring(m.pedalX[primaryLane], m.judgeY, 44, LANES[primaryLane].glow);
    return false;
  }

  function computeGradeCard() {
    const total = ELEGANCE_BEATMAP.length;
    const hitTotal = perfectCount + greatCount + goodCount;
    const acc = Math.round((hitTotal / Math.max(1, total)) * 100);

    if ((acc >= 92 && perfectCount >= 38) || (missCount <= 1 && perfectCount >= 32)) {
      return {
        title: 'SSS 优雅本尊',
        badge: `🎩 最高 ${maxCombo} 连击 · PERFECT ×${perfectCount}`,
        subtitle: `命中率 ${acc}%! 公文包甩出残影，惊魂小丑起立献花致敬!`,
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
        subtitle: `命中率 ${acc}%! 盯准踏板外圈缩圈重合瞬间踩下，冲击SSS!`,
        img: assets.getHunter('clown'),
        accent: '#38BDF8',
      };
    }
    return {
      title: 'A 渐入佳境',
      badge: `🎵 最高 ${maxCombo} 连击 · PERFECT ×${perfectCount}`,
      subtitle: '只要我不尴尬尴尬的就是别人! 看准圆盘落入踏板缩圈再战一曲!',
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

    if (spinTimer > 0) {
      const spinRate = activeHoldIdx >= 0 ? 1.8 : 2.35;
      spinTimer = Math.max(0, spinTimer - visDt * spinRate);
      if (activeHoldIdx >= 0 && spinTimer <= 0.05 && heldPointers.size > 0) {
        spinTimer = 1.0;
      }
    }

    stepOffsetX += (targetStepX - stepOffsetX) * Math.min(1, visDt * 16);
    poseTilt += (targetTilt - poseTilt) * Math.min(1, visDt * 15);
    targetStepX *= Math.max(0, 1 - visDt * 2.8);
    targetTilt *= Math.max(0, 1 - visDt * 2.8);

    for (let i = 0; i < 3; i++) {
      const keepLit = activeHoldIdx >= 0 && ELEGANCE_BEATMAP[activeHoldIdx].lane === i && heldPointers.size > 0;
      laneBeamAlpha[i] = keepLit ? Math.max(0.75, laneBeamAlpha[i]) : Math.max(0, laneBeamAlpha[i] - dt * 4.6);
      pedalSpring[i] = Math.max(0, pedalSpring[i] - dt * 5.4);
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
      if (r.y > H * 0.62) {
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

    // Sample-accurate hardware BGM sync + smooth 60fps monotonic clock
    eleganceAudio.ensureBgmActive?.(songTime);
    const hwTime = eleganceAudio.getHardwareTime();
    if (hwTime > 0 && Math.abs(hwTime - lastHwTime) > 1e-5) {
      lastHwTime = hwTime;
      songTime = Math.abs(hwTime - songTime) > 0.045
        ? Math.max(songTime, hwTime)
        : Math.max(songTime, songTime + (hwTime - songTime) * 0.72);
    } else {
      songTime += dt;
    }

    // Smooth 3-Act Stage Progression synced to `beatmap.js` acts (11.83s & 24.90s)
    const targetAct = songTime >= 24.82 ? 3 : (songTime >= 11.75 ? 2 : 1);
    if (targetAct > currentAct) {
      currentAct = targetAct;
      bgCacheKey = '';
      spotlightFlare = 1.0;
      const m = getStageMetrics();
      spawnRosePetals(m.cx, m.heroY - 36, 16, 110);
      showStageBanner(
        currentAct === 3 ? '🔥 终章高潮 · 优雅永不过时!' : '🌹 第2幕 · 雨夜双人斗舞!',
        '#FDE047',
        1.0,
      );
    }

    // Update active hold note (`type === 'hold'`)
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
          const tickPts = Math.round(30 * getFeverMult());
          score += tickPts;
          progress.score = score;
          const m = getStageMetrics();
          spawnRosePetals(m.heroX, m.heroY - 18, 2, 34);
        }
      }

      const ratioHeld = clamp(activeHoldHeldTime / dur, 0, 1);
      if (songTime >= endT) {
        completeActiveHold(activeHoldIdx, Math.max(ratioHeld, isHolding ? 1 : ratioHeld));
      } else if (!isHolding && songTime >= hn.time + 0.16) {
        completeActiveHold(activeHoldIdx, ratioHeld);
      }
    }

    // Check missed notes -> soft muted vinyl brush (`tap_brush` @ 0.24), NEVER jars or interrupts BGM!
    for (let i = 0; i < ELEGANCE_BEATMAP.length; i++) {
      if (noteStates[i] !== 0) continue;
      const n = ELEGANCE_BEATMAP[i];
      if (songTime > n.time + GOOD_WIN) {
        noteStates[i] = 3;
        missCount++;
        combo = 0;
        missRecoverTimer = 0.75;
        eleganceAudio.playSfx('tap_brush', 0.24, 1.0, 32);
        const m = getStageMetrics();
        juice.floatText(m.pedalX[n.lane], m.judgeY - 40, 'MISS', '#94A3B8', 17);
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
          eleganceAudio.playSfx('tap_snap', 0.36, 1.0, 10);
        }
        return;
      }

      if (phase === 'over') {
        if (resultBtnRect && hitRect(pt, resultBtnRect)) {
          eleganceAudio.playSfx('tap_flourish', 0.50, 1.0, 10);
          resetShow(true, 1);
        }
        return;
      }

      if (phase === 'ready') {
        for (let i = 0; i < propPillRects.length; i++) {
          if (hitRect(pt, propPillRects[i])) {
            propIdx = i;
            stepHop = 0.8;
            lensGlintTimer = 0.9;
            eleganceAudio.playSfx('tap_snap', 0.42, 0.98 + i * 0.04, 10);
            const m = getStageMetrics();
            spawnRosePetals(m.heroX, m.heroY - 24, 6, 36);
            return;
          }
        }
        const m = getStageMetrics();
        const startLane = laneFromX(pt.x, m);
        heldPointers.set(pid, startLane);
        resetShow(true, startLane);
        return;
      }

      if (phase === 'playing') {
        const m = getStageMetrics();
        const tappedLane = laneFromX(pt.x, m);
        heldPointers.set(pid, tappedLane);
        handleGameplayTap(pt);
      }
    } else if (type === 'pointermove') {
      if (heldPointers.has(pid)) {
        const m = getStageMetrics();
        heldPointers.set(pid, laneFromX(pt.x, m));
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
      if (dtNote >= -0.05 && dtNote <= 0.55) return ELEGANCE_BEATMAP[i];
      if (dtNote > 0.55) break;
    }
    return null;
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
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h);

    const { safe, clownX, clownY, heroX, heroY, runwayTopY } = m;
    const beatPulse = Math.abs(Math.sin(beatFloat * Math.PI));

    // 1. Cohesive Rainy Gotham Alley (Left) & Riverbank Sunset Pier Skyline (Right) — NO harsh divider wall!
    ctx.save();
    ctx.fillStyle = 'rgba(8, 12, 28, 0.62)';
    ctx.fillRect(0, runwayTopY - 148, w * 0.48, 152);
    ctx.fillStyle = 'rgba(20, 15, 32, 0.52)';
    ctx.fillRect(w * 0.52, runwayTopY - 122, w * 0.48, 126);

    // Warm pier balustrade & vintage river lamp posts on right
    ctx.strokeStyle = `rgba(253, 224, 71, ${0.18 + energy * 0.22})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(w * 0.48, runwayTopY - 18);
    ctx.lineTo(w - 10, runwayTopY - 18);
    ctx.stroke();

    // Bass-Reactive Vintage Neon Marquee (`🎩 ELEGANCE`) + Mini 20Hz Waveform Bars
    const signX = w * 0.46;
    const signY = Math.max(safe.top + 96, clownY - 94);
    const neonAlpha = 0.46 + energy * 0.48;
    ctx.save();
    ctx.globalAlpha = neonAlpha;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    roundRectPath(ctx, signX - 66, signY - 15, 132, 30, 9);
    ctx.fill();
    ctx.strokeStyle = currentAct === 3 ? '#FDE047' : '#C084FC';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.fillStyle = '#FEF08A';
    ctx.font = '900 12.5px "PingFang SC", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🎩 ELEGANCE', signX, signY + 0.5);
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
    ctx.fillStyle = leftCone;
    ctx.beginPath();
    ctx.moveTo(clownX - 18, safe.top + 42);
    ctx.lineTo(clownX + 18, safe.top + 42);
    ctx.lineTo(clownX + 94 + energy * 16, runwayTopY + 34);
    ctx.lineTo(clownX - 94 - energy * 16, runwayTopY + 34);
    ctx.closePath();
    ctx.fill();

    const rightCone = ctx.createRadialGradient(heroX, heroY - 64, 14, heroX, heroY + 30, 152 + energy * 28);
    rightCone.addColorStop(0, `rgba(${rr}, ${rg}, ${rb}, ${Math.min(0.75, rightBeamA)})`);
    rightCone.addColorStop(0.56, `rgba(251, 146, 60, ${rightBeamA * 0.45})`);
    rightCone.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = rightCone;
    ctx.beginPath();
    ctx.moveTo(heroX - 24, safe.top + 42);
    ctx.lineTo(heroX + 24, safe.top + 42);
    ctx.lineTo(heroX + 118 + energy * 18, runwayTopY + 42);
    ctx.lineTo(heroX - 118 - energy * 18, runwayTopY + 42);
    ctx.closePath();
    ctx.fill();

    // Ambient Rain Streaks shimmering with 20Hz audio energy
    ctx.strokeStyle = `rgba(186, 230, 253, ${0.15 + energy * 0.18})`;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    for (let i = 0; i < raindrops.length; i++) {
      const r = raindrops[i];
      if (r.y < runwayTopY + 55) {
        ctx.moveTo(r.x, r.y);
        ctx.lineTo(r.x - 4, r.y + r.len);
      }
    }
    ctx.stroke();

    // 3. Wet Cobblestone Puddle Reflections & Bass Ripples Under Both Dancers' Shoes
    const clownFootY = clownY + 42;
    const heroFootY = heroY + 47;

    ctx.fillStyle = `rgba(56, 189, 248, ${0.18 + energy * 0.24})`;
    ctx.beginPath();
    ctx.ellipse(clownX + stepOffsetX * 0.72, clownFootY, 36 + energy * 12, 9 + energy * 2.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = `rgba(253, 224, 71, ${0.22 + energy * 0.28 + spotlightFlare * 0.18})`;
    ctx.beginPath();
    ctx.ellipse(heroX + stepOffsetX, heroFootY, 48 + energy * 15, 11.5 + energy * 3, 0, 0, Math.PI * 2);
    ctx.fill();

    if (puddleRipple > 0.02) {
      const rp = 1 - puddleRipple;
      ctx.strokeStyle = `rgba(253, 224, 71, ${puddleRipple * 0.62})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(heroX + stepOffsetX, heroFootY, 34 + rp * 38, 7 + rp * 9, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // 4. V-Formation Backup Crew Evolution at 15 / 30 Combo (`pink` & `black` in Gentleman Sunglasses!)
    const spinAng = spinTimer > 0 ? (1 - spinTimer) * Math.PI * 2 : 0;
    const rawCos = spinTimer > 0 ? Math.cos(spinAng) : 1;
    const spinScaleX = Math.abs(rawCos) < 0.28 ? 0.28 : Math.abs(rawCos);
    const grooveBounce = (beatPulse * 6 + energy * 5) + Math.sin(Math.min(1, stepHop) * Math.PI) * 17;
    const bodyTilt = Math.sin(beatFloat * Math.PI) * 0.07 + poseTilt;

    const showPink = combo >= 15 || (currentAct === 3 && combo >= 8);
    const showBlack = combo >= 30 || (currentAct === 3 && combo >= 18);

    if (showPink) {
      const px = heroX - 66 + stepOffsetX * 0.6;
      const py = heroY - 26 - grooveBounce * 0.78;
      drawSprite(ctx, assets.getEggy('pink', 'pose'), px, py, 64, 64, {
        scaleX: spinScaleX,
        rot: bodyTilt * 0.9,
        shadow: true,
      });
      if (spinTimer <= 0 || rawCos > -0.25) {
        drawGentlemanAccessories(ctx, px + bodyTilt * 9, py - 1, 0.60, { bowColor: '#FDE047' });
      }
    }
    if (showBlack) {
      const bx = Math.min(w - 34, heroX + 58 + stepOffsetX * 0.6);
      const by = heroY - 28 - grooveBounce * 0.78;
      drawSprite(ctx, assets.getEggy('black', 'pose'), bx, by, 64, 64, {
        scaleX: spinScaleX,
        rot: bodyTilt * 0.9,
        shadow: true,
      });
      if (spinTimer <= 0 || rawCos > -0.25) {
        drawGentlemanAccessories(ctx, bx + bodyTilt * 9, by - 1, 0.60, { bowColor: '#FB7185' });
      }
    }

    // 5. Left Spotlight: `惊魂小丑` Lead Choreographer (previews upcoming note lane & mirrors hits!)
    const nextNote = findNextUpcomingNote();
    const previewShift = nextNote && stepHop < 0.25 ? (nextNote.lane - 1) * 8 : 0;
    const jx = clownX + stepOffsetX * 0.85 + previewShift;
    const jy = clownY - grooveBounce * 0.86;
    const clownTilt = bodyTilt * 0.95 + (previewShift * 0.01);

    drawSprite(ctx, assets.getHunter('clown'), jx, jy, 84, 92, {
      scaleX: spinScaleX,
      rot: clownTilt,
      shadow: true,
    });
    drawRoseBouquet(
      ctx,
      jx + 27,
      jy + 7 - roseThrustTimer * 10,
      clownTilt + 0.24 + roseThrustTimer * 0.28,
      0.86,
      '#FDA4AF',
    );

    // 6. Right-Center Golden Spotlight: Hero `蛋小黄绅士` (Sunglasses + Red Bowtie + Black Briefcase + Roses!)
    for (let i = 0; i < afterimages.length; i++) {
      const af = afterimages[i];
      drawSprite(ctx, assets.getEggy('yellow', 'pose'), af.x, af.y, 98, 98, {
        rot: af.rot,
        alpha: (af.life / 0.22) * 0.32,
      });
    }

    const propCfg = COSTUME_PROPS[propIdx] || COSTUME_PROPS[0];
    const hx = heroX + stepOffsetX;
    const hy = heroY - grooveBounce;
    const recoverWobble = missRecoverTimer > 0 ? Math.sin(missRecoverTimer * Math.PI * 3) * 0.14 : 0;
    const heroRot = bodyTilt + recoverWobble;

    // Golden Crescent Arc Trail when swinging Black Leather Briefcase on Left Step (`lane 0`)!
    if (briefcaseArcTimer > 0.02) {
      ctx.save();
      ctx.strokeStyle = `rgba(253, 224, 71, ${briefcaseArcTimer * 0.82})`;
      ctx.lineWidth = 5 * briefcaseArcTimer;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(hx - 14, hy - 4, 50, Math.PI * 0.72, Math.PI * 1.52);
      ctx.stroke();
      ctx.restore();
    }

    drawSprite(ctx, assets.getEggy('yellow', 'pose'), hx, hy, 102, 102, {
      scaleX: spinScaleX,
      scaleY: 1 + Math.sin(Math.min(1, stepHop) * Math.PI) * 0.07,
      rot: heroRot,
      shadow: true,
    });

    if (spinTimer <= 0 || rawCos > -0.25) {
      drawGentlemanAccessories(ctx, hx + heroRot * 15, hy - 2, 0.94, {
        bowColor: propCfg.bowtie,
        topHat: propCfg.topHat,
        glint: lensGlintTimer,
      });
    }

    // Left Hand: Black Leather Briefcase (swings high on Lane 0 / Spin!)
    const caseLift = briefcaseArcTimer * 16 + (spinTimer > 0 ? 11 : 0);
    const caseOut = briefcaseArcTimer * 7 + (spinTimer > 0 ? 9 : 0);
    drawBriefcase(
      ctx,
      hx - 43 - caseOut,
      hy + 10 - caseLift,
      heroRot - 0.22 - briefcaseArcTimer * 0.55,
      0.95,
      propCfg.fishMode,
    );

    // Right Hand: Pink-Wrapped Rose Bouquet (or Golden Fish + Roses, thrusts forward on Lane 2 / Spin!)
    const roseLift = roseThrustTimer * 15 + (spinTimer > 0 ? 11 : 0);
    const roseOut = roseThrustTimer * 8 + (spinTimer > 0 ? 9 : 0);
    if (propCfg.fishMode && roseThrustTimer > 0.2) {
      drawSprite(
        ctx,
        assets.getProp('prop_fish'),
        hx + 45 + roseOut,
        hy + 4 - roseLift,
        46,
        46,
        { rot: heroRot + 0.45 },
      );
    } else {
      drawRoseBouquet(
        ctx,
        hx + 44 + roseOut,
        hy + 5 - roseLift,
        heroRot + 0.25 + roseThrustTimer * 0.35,
        0.96,
        '#F9A8D4',
      );
    }
  }

  function drawHoldSilkRibbon(ctx, m, lane, scaleHead, scaleTail, isHeld) {
    const { cx, runwayTopY, judgeY, topW, pedalX } = m;
    const pHead = scaleToProgress(scaleHead);
    const pTail = scaleToProgress(scaleTail);
    const yHead = runwayTopY + pHead * (judgeY - runwayTopY);
    const yTail = runwayTopY + pTail * (judgeY - runwayTopY);
    if (yHead <= yTail + 2) return;

    const topLaneX = cx + (lane - 1) * (topW / 3);
    const xHead = topLaneX + pHead * (pedalX[lane] - topLaneX);
    const xTail = topLaneX + pTail * (pedalX[lane] - topLaneX);
    const wHead = 38 * scaleHead;
    const wTail = 38 * scaleTail;

    ctx.save();
    const grad = ctx.createLinearGradient(0, yTail, 0, yHead);
    grad.addColorStop(0, 'rgba(251, 191, 36, 0.32)');
    grad.addColorStop(0.55, isHeld ? 'rgba(253, 224, 71, 0.85)' : 'rgba(245, 158, 11, 0.68)');
    grad.addColorStop(1, 'rgba(255, 251, 235, 0.92)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(xTail - wTail * 0.5, yTail);
    ctx.lineTo(xTail + wTail * 0.5, yTail);
    ctx.lineTo(xHead + wHead * 0.5, yHead);
    ctx.lineTo(xHead - wHead * 0.5, yHead);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = isHeld ? 2.6 : 1.8;
    ctx.stroke();
    ctx.restore();
  }

  function drawBeatToken(ctx, x, y, scale, lane, isHold, inSweetSpot, tagText) {
    const cfg = LANES[lane];
    const baseR = lane === 1 ? 30 : 25;
    const r = baseR * scale;

    ctx.save();
    ctx.translate(x, y);

    if (lane === 1) {
      // Gleaming Double-Rim Royal Gold Medal with 🌹★
      ctx.fillStyle = inSweetSpot ? 'rgba(255, 251, 235, 0.44)' : 'rgba(253, 224, 71, 0.28)';
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.28, 0, Math.PI * 2);
      ctx.fill();

      // 3D Coin Thickness Lip
      ctx.fillStyle = '#92400E';
      ctx.beginPath();
      ctx.arc(0, 2.8 * scale, r, 0, Math.PI * 2);
      ctx.fill();

      const medalGrad = ctx.createRadialGradient(0, -r * 0.3, r * 0.1, 0, 0, r);
      medalGrad.addColorStop(0, '#FFFBEB');
      medalGrad.addColorStop(0.52, '#FDE047');
      medalGrad.addColorStop(1, '#D97706');
      ctx.fillStyle = medalGrad;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      // Outer + Inner Royal Gold Double Rim
      ctx.strokeStyle = '#FFFBEB';
      ctx.lineWidth = Math.max(1.8, 2.8 * scale);
      ctx.stroke();

      ctx.strokeStyle = '#B45309';
      ctx.lineWidth = Math.max(1.2, 1.8 * scale);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.76, 0, Math.PI * 2);
      ctx.stroke();

      if (scale >= 0.44) {
        ctx.font = `900 ${Math.max(11, Math.round(18 * scale))}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🌹', -3 * scale, 1);
        drawFivePointStar(ctx, 9 * scale, -5 * scale, 5.2 * scale, 2.3 * scale, '#92400E');
      }
    } else {
      // Glowing Cyan (💼) or Rose-Pink (💐) Vinyl Beat Disc
      ctx.fillStyle = inSweetSpot ? 'rgba(255, 255, 255, 0.38)' : cfg.glow;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.24, 0, Math.PI * 2);
      ctx.fill();

      // 3D Disc Rim Shadow
      ctx.fillStyle = cfg.dark;
      ctx.beginPath();
      ctx.arc(0, 2.4 * scale, r, 0, Math.PI * 2);
      ctx.fill();

      // Dark Vinyl Platter
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      // Neon Outer Ring + Vinyl Groove Ring
      ctx.strokeStyle = inSweetSpot ? '#FFFFFF' : cfg.color;
      ctx.lineWidth = Math.max(1.8, 2.8 * scale);
      ctx.stroke();

      ctx.strokeStyle = cfg.color;
      ctx.globalAlpha = 0.48;
      ctx.lineWidth = Math.max(1, 1.3 * scale);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.76, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;

      // Glowing Center Vinyl Label + Icon (`💼` or `💐`)
      ctx.fillStyle = cfg.color;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2);
      ctx.fill();

      if (scale >= 0.44) {
        ctx.font = `900 ${Math.max(10, Math.round(16 * scale))}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(cfg.icon, 0, 1);
      }
    }

    if (tagText && scale >= 0.56) {
      ctx.restore();
      drawBadge(ctx, x, y - r - 11, tagText, {
        bg: isHold ? 'rgba(190, 24, 93, 0.94)' : 'rgba(120, 53, 15, 0.94)',
        color: '#FEF08A',
        border: '#FDE047',
        fontSize: 11,
        h: 19,
        padX: 7,
      });
      return;
    }

    ctx.restore();
  }

  function drawRunwayPedalsAndNotes(ctx, w, m, energy, beatFloat) {
    const { cx, runwayTopY, judgeY, topW, botW, pedalX, pedalR } = m;
    const spanY = judgeY - runwayTopY;
    const beatPulse = Math.abs(Math.sin(beatFloat * Math.PI));
    const isFever = combo >= 15;

    ctx.save();

    // 1. Seamless Feathered Wet-Cobblestone Perspective Runway (melts from stage floor -> judgeY!)
    const botExtY = judgeY + 38;
    const pExt = (botExtY - runwayTopY) / spanY;
    const extW = topW + pExt * (botW - topW);

    const floorGrad = ctx.createLinearGradient(0, runwayTopY - 16, 0, botExtY);
    floorGrad.addColorStop(0, 'rgba(8, 12, 30, 0)');
    floorGrad.addColorStop(0.18, 'rgba(8, 13, 32, 0.66)');
    floorGrad.addColorStop(0.75, 'rgba(9, 15, 38, 0.88)');
    floorGrad.addColorStop(1, 'rgba(7, 11, 28, 0.95)');
    ctx.fillStyle = floorGrad;
    ctx.beginPath();
    ctx.moveTo(cx - topW * 0.5, runwayTopY - 12);
    ctx.lineTo(cx + topW * 0.5, runwayTopY - 12);
    ctx.lineTo(cx + extW * 0.5, botExtY);
    ctx.lineTo(cx - extW * 0.5, botExtY);
    ctx.closePath();
    ctx.fill();

    // 3 Perspective Neon-Inlaid Wet Cobblestone Lanes + Hit Laser Beams
    for (let lane = 0; lane < 3; lane++) {
      const tx0 = cx - topW * 0.5 + (topW / 3) * lane;
      const tx1 = tx0 + topW / 3;
      const bx0 = cx - extW * 0.5 + (extW / 3) * lane;
      const bx1 = bx0 + extW / 3;

      ctx.fillStyle = LANES[lane].color;
      ctx.globalAlpha = (lane === 1 ? 0.065 : 0.045) + energy * 0.04;
      ctx.beginPath();
      ctx.moveTo(tx0, runwayTopY);
      ctx.lineTo(tx1, runwayTopY);
      ctx.lineTo(bx1, botExtY);
      ctx.lineTo(bx0, botExtY);
      ctx.closePath();
      ctx.fill();

      if (laneBeamAlpha[lane] > 0.01) {
        const beamGrad = ctx.createLinearGradient(0, judgeY, 0, runwayTopY);
        beamGrad.addColorStop(0, LANES[lane].color);
        beamGrad.addColorStop(0.55, LANES[lane].glow);
        beamGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.globalAlpha = laneBeamAlpha[lane] * 0.44;
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(tx0, runwayTopY);
        ctx.lineTo(tx1, runwayTopY);
        ctx.lineTo(pedalX[lane] + botW / 6, judgeY + 8);
        ctx.lineTo(pedalX[lane] - botW / 6, judgeY + 8);
        ctx.closePath();
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // Scrolling Perspective Beat-Grid Cobblestone Courses
    const clockT = phase === 'playing' ? songTime : uiTime;
    const baseBeat = Math.floor(clockT / ELEGANCE_BEAT_SEC);
    for (let gb = baseBeat; gb <= baseBeat + 3; gb++) {
      const timeUntil = gb * ELEGANCE_BEAT_SEC - clockT;
      if (timeUntil < -0.05 || timeUntil > LEAD_TIME) continue;
      const u = 1 - timeUntil / LEAD_TIME;
      const sc = projectNoteScale(u);
      const p = scaleToProgress(sc);
      const gy = runwayTopY + p * spanY;
      const gw = topW + p * (botW - topW);
      const isStrong = gb % 2 === 0;
      ctx.strokeStyle = isStrong ? 'rgba(253, 224, 71, 0.22)' : 'rgba(148, 163, 184, 0.12)';
      ctx.lineWidth = isStrong ? 1.5 : 1.0;
      ctx.beginPath();
      ctx.moveTo(cx - gw * 0.5, gy);
      ctx.lineTo(cx + gw * 0.5, gy);
      ctx.stroke();
    }

    // Perspective Lane Rails (feathered top fade so there is NO harsh wall)
    for (let rail = 0; rail <= 3; rail++) {
      const tx = cx - topW * 0.5 + (topW / 3) * rail;
      const bx = cx - extW * 0.5 + (extW / 3) * rail;
      const isOuter = rail === 0 || rail === 3;
      const railGrad = ctx.createLinearGradient(0, runwayTopY, 0, botExtY);
      railGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
      railGrad.addColorStop(
        0.25,
        isOuter
          ? (isFever ? 'rgba(253, 224, 71, 0.85)' : 'rgba(56, 189, 248, 0.65)')
          : 'rgba(226, 232, 240, 0.24)',
      );
      railGrad.addColorStop(
        1,
        isOuter
          ? (isFever ? '#FDE047' : 'rgba(253, 224, 71, 0.82)')
          : 'rgba(226, 232, 240, 0.34)',
      );
      ctx.strokeStyle = railGrad;
      ctx.lineWidth = isOuter ? (isFever ? 3.2 : 2.4) : 1.4;
      ctx.beginPath();
      ctx.moveTo(tx, runwayTopY);
      ctx.lineTo(bx, botExtY);
      ctx.stroke();
    }

    // Subtle Judgment Arc connecting the 3 Footstep Pedals
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.38)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(pedalX[0] - pedalR[0] - 8, judgeY);
    ctx.lineTo(pedalX[2] + pedalR[2] + 8, judgeY);
    ctx.stroke();

    // Collect active converging halos (`<= 0.55s`) for the 3 pedals
    const convergingRem = [-1, -1, -1];
    if (phase === 'playing') {
      for (let i = 0; i < ELEGANCE_BEATMAP.length; i++) {
        if (noteStates[i] !== 0) continue;
        const n = ELEGANCE_BEATMAP[i];
        const remSec = n.time - songTime;
        if (remSec >= -PERFECT_WIN && remSec <= HALO_LEAD_SEC) {
          const norm = clamp(remSec / HALO_LEAD_SEC, 0, 1);
          if (convergingRem[n.lane] < 0 || norm < convergingRem[n.lane]) {
            convergingRem[n.lane] = norm;
          }
        }
        if (remSec > HALO_LEAD_SEC) break;
      }
    } else if (phase === 'ready') {
      // Animated Converging Ring on Center Pedal during Pre-Start!
      convergingRem[1] = 1 - ((uiTime / ELEGANCE_BEAT_SEC) % 1);
    }

    // 2. 3 Large Glowing Circular Footstep Pedals at `judgeY` + Converging Timing Halos!
    for (let lane = 0; lane < 3; lane++) {
      const cfg = LANES[lane];
      const px = pedalX[lane];
      const r = pedalR[lane];
      const sp = pedalSpring[lane];
      const springSc = sp > 0
        ? (sp > 0.65 ? 0.86 + (1 - sp) * 0.72 : 1 + Math.sin((sp / 0.65) * Math.PI) * 0.14)
        : (1 + (lane === 1 ? beatPulse * 0.03 : beatPulse * 0.015));
      const inSweet = convergingRem[lane] >= 0 && convergingRem[lane] <= (PERFECT_WIN / HALO_LEAD_SEC + 0.05);
      const isHot = inSweet || laneBeamAlpha[lane] > 0.35;

      ctx.save();
      ctx.translate(px, judgeY);
      ctx.scale(springSc, springSc);

      // Ambient Bass-Reactive Pedal Aura
      ctx.fillStyle = cfg.glow;
      ctx.globalAlpha = isHot ? 0.72 : (0.22 + energy * 0.22);
      ctx.beginPath();
      ctx.arc(0, 0, r + 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      // Dark Velvet-Metal Pedal Base
      ctx.fillStyle = isHot ? 'rgba(30, 41, 59, 0.96)' : 'rgba(10, 15, 34, 0.94)';
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      // Bold Outer Rim (Royal Gold Double-Rim on Center Pedal!)
      ctx.strokeStyle = isHot ? '#FFFBEB' : cfg.color;
      ctx.lineWidth = lane === 1 ? 3.6 : 2.8;
      ctx.stroke();

      ctx.strokeStyle = cfg.color;
      ctx.globalAlpha = isHot ? 0.95 : 0.56;
      ctx.lineWidth = lane === 1 ? 1.8 : 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, r - 6.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;

      // Center Icon + Ergonomic Pedal Caption (`💼 左垫步`, `🌹 优雅重拍`, `💐 右垫步`)
      ctx.font = `900 ${lane === 1 ? 21 : 18}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.globalAlpha = isHot ? 1 : 0.82;
      ctx.fillText(cfg.icon, 0, -5);
      ctx.globalAlpha = 1;

      ctx.fillStyle = isHot ? '#FFFBEB' : cfg.bright;
      ctx.font = `900 ${lane === 1 ? 11.5 : 10.5}px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif`;
      ctx.fillText(cfg.shortLabel, 0, 14);
      ctx.restore();

      // Converging Timing Halo (`缩圈提示`: 1.75x -> 1.0x pedal radius!)
      const rem = convergingRem[lane];
      if (rem >= 0) {
        const haloR = r * (1.0 + 0.75 * rem);
        const haloAlpha = 0.36 + (1 - rem) * 0.64;
        const isLocked = rem <= 0.16;
        ctx.save();
        ctx.strokeStyle = isLocked ? '#FFFBEB' : cfg.color;
        ctx.globalAlpha = haloAlpha;
        ctx.lineWidth = isLocked ? 3.8 : 2.8;
        ctx.beginPath();
        ctx.arc(px, judgeY, haloR, 0, Math.PI * 2);
        ctx.stroke();

        // 4 Cardinal Timing Crosshair Ticks on the Converging Ring
        for (let c = 0; c < 4; c++) {
          const ang = (c * Math.PI) * 0.5;
          ctx.beginPath();
          ctx.moveTo(px + Math.cos(ang) * (haloR - 4), judgeY + Math.sin(ang) * (haloR - 4));
          ctx.lineTo(px + Math.cos(ang) * (haloR + 4), judgeY + Math.sin(ang) * (haloR + 4));
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // Active Hold Golden Spotlight Progress Arc around Pedal!
    if (activeHoldIdx >= 0) {
      const hn = ELEGANCE_BEATMAP[activeHoldIdx];
      const prog = clamp(activeHoldHeldTime / Math.max(0.2, hn.dur), 0, 1);
      const px = pedalX[hn.lane];
      const r = pedalR[hn.lane] + 6;
      ctx.save();
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(px, judgeY, r, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * prog);
      ctx.stroke();
      ctx.restore();
    }

    // 3. Pre-Start (`phase === 'ready'`): Poise First 2 Real Notes on Runway + Finger Cue!
    if (phase === 'ready') {
      const previewClock = 0.55 + Math.sin(uiTime * 2.5) * 0.035;
      for (let i = 1; i >= 0; i--) {
        const n = ELEGANCE_BEATMAP[i];
        if (!n) continue;
        const timeUntil = n.time - previewClock;
        const u = clamp(1 - timeUntil / LEAD_TIME, 0, 1);
        const sc = projectNoteScale(u);
        const p = scaleToProgress(sc);
        const topLaneX = cx + (n.lane - 1) * (topW / 3);
        const nx = topLaneX + p * (pedalX[n.lane] - topLaneX);
        const ny = runwayTopY + p * spanY;
        drawBeatToken(ctx, nx, ny, sc, n.lane, false, i === 0, i === 0 ? '重拍' : '');
      }

      drawFeedFingerCue(ctx, pedalX[1], judgeY - 6, uiTime, '点踏板开跳原曲!');
      ctx.restore();
      return;
    }

    // 4. Live Falling Beat Tokens & Hold Ribbons (Painter's Order: Far -> Near)
    const visibleNotes = [];
    for (let i = 0; i < ELEGANCE_BEATMAP.length; i++) {
      const st = noteStates[i];
      if (st === 2 || st === 3) continue;
      const n = ELEGANCE_BEATMAP[i];
      const timeUntil = n.time - songTime;
      if (timeUntil > LEAD_TIME) break;

      const isHold = n.type === 'hold' && n.dur > 0;
      if (isHold) {
        const tailUntil = n.time + n.dur - songTime;
        if (tailUntil < -0.05) continue;
        const uHead = st === 1 ? 1.0 : clamp(1 - timeUntil / LEAD_TIME, 0, 1.15);
        const uTail = clamp(1 - tailUntil / LEAD_TIME, 0, 1.0);
        visibleNotes.push({
          idx: i,
          note: n,
          state: st,
          isHold: true,
          scHead: st === 1 ? 1.0 : projectNoteScale(uHead),
          scTail: projectNoteScale(uTail),
          inSweet: st === 1 || Math.abs(timeUntil) <= PERFECT_WIN,
        });
      } else if (timeUntil >= -GOOD_WIN) {
        const u = clamp(1 - timeUntil / LEAD_TIME, 0, 1.15);
        visibleNotes.push({
          idx: i,
          note: n,
          state: st,
          isHold: false,
          scHead: projectNoteScale(u),
          scTail: MIN_PERSP_SCALE,
          inSweet: Math.abs(timeUntil) <= PERFECT_WIN,
        });
      }
    }

    // Draw hold silk ribbons first
    for (let k = 0; k < visibleNotes.length; k++) {
      const v = visibleNotes[k];
      if (v.isHold) {
        drawHoldSilkRibbon(ctx, m, v.note.lane, v.scHead, v.scTail, v.state === 1);
      }
    }

    // Draw beat discs / royal gold medals far -> near
    for (let k = visibleNotes.length - 1; k >= 0; k--) {
      const v = visibleNotes[k];
      const n = v.note;
      const p = scaleToProgress(v.scHead);
      const topLaneX = cx + (n.lane - 1) * (topW / 3);
      const nx = topLaneX + p * (pedalX[n.lane] - topLaneX);
      const ny = runwayTopY + p * spanY;
      let tag = '';
      if (v.isHold && v.state === 0) tag = '按住定格';
      else if (n.lane === 1 && (n.cue || v.idx === 0)) tag = '重拍';
      drawBeatToken(ctx, nx, ny, v.scHead, n.lane, v.isHold, v.inSweet, tag);
    }

    ctx.restore();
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
    const hudY = safe.top + 22;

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

    // 2. Center Act & Combo Pill + Sleek Song Progress Bar
    const actLabel = (ACT_INFO[currentAct] || ACT_INFO[1]).label;
    const isFever = combo >= 15;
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

    // Sleek Song Progress Bar with Act 2 & Act 3 Markers
    const barW = Math.min(safe.width - 12, 346);
    const barX = (w - barW) * 0.5;
    const barY = safe.top + 41;
    const prog = phase === 'playing' ? clamp(songTime / ELEGANCE_DURATION, 0, 1) : (phase === 'over' ? 1 : 0);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    roundRectPath(ctx, barX, barY, barW, 4.5, 2.25);
    ctx.fill();

    if (prog > 0) {
      const fillGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
      fillGrad.addColorStop(0, '#38BDF8');
      fillGrad.addColorStop(0.5, '#FB7185');
      fillGrad.addColorStop(1, '#FDE047');
      ctx.fillStyle = fillGrad;
      roundRectPath(ctx, barX, barY, Math.max(6, barW * prog), 4.5, 2.25);
      ctx.fill();
    }

    // Act 2 (11.83s) & Act 3 (24.90s) subtle ticks on the progress bar
    const actTicks = [11.83 / ELEGANCE_DURATION, 24.90 / ELEGANCE_DURATION];
    ctx.fillStyle = 'rgba(253, 224, 71, 0.85)';
    for (let i = 0; i < actTicks.length; i++) {
      const tx = barX + barW * actTicks[i];
      ctx.beginPath();
      ctx.arc(tx, barY + 2.25, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Top-Right Sound Mute Toggle (`w - 34`, `safe.top + 22`)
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

    // 5. Floating Stage Callout Banner (positioned cleanly above dancers, never blocking runway!)
    if (stageBanner.timer > 0 && phase === 'playing') {
      const by = safe.top + 66 - (1 - stageBanner.pop) * 4;
      const sc = 1 + Math.sin(stageBanner.pop * Math.PI) * 0.12;
      ctx.save();
      ctx.globalAlpha = Math.min(1, stageBanner.timer * 3.2);
      ctx.translate(cx, by);
      ctx.scale(sc, sc);
      ctx.font = '900 20px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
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
    const beatFloat = clockT / ELEGANCE_BEAT_SEC;
    const energy = phase === 'playing'
      ? sampleRealEnergy(songTime)
      : (0.32 + Math.abs(Math.sin(beatFloat * Math.PI)) * 0.24);

    ctx.save();
    juice.applyShake(ctx, w, h);
    drawWorldAndDualStage(ctx, w, h, m, energy, beatFloat);
    drawRunwayPedalsAndNotes(ctx, w, m, energy, beatFloat);
    drawPetals(ctx);
    juice.draw(ctx);
    ctx.restore();

    if (spotlightFlare > 0.02) {
      ctx.fillStyle = `rgba(255, 251, 235, ${spotlightFlare * 0.14})`;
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
    resetShow(audio.unlocked, 1);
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
