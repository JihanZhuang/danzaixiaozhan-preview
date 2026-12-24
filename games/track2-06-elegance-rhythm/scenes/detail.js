import { createAudio } from '../../../shared/audio.js';
import { createAssetBank } from '../../../shared/assets.js';
import {
  roundRectPath,
  hitRect,
  drawSprite,
  drawBadge,
  drawSoundButton,
  drawResultCard,
  createJuice,
} from '../../../shared/canvas-ui.js';
import {
  ELEGANCE_BPM,
  ELEGANCE_BEAT_SEC,
  ELEGANCE_DURATION,
  ELEGANCE_BEATMAP,
} from '../beatmap.js';

const BGM_URL = './assets/elegance_bgm.mp3';

// 3 Lane Visual Identities (Left Cyan, Center Gold, Right Rose)
const LANES = [
  {
    id: 0,
    label: '左踏步',
    shortIcon: '◀',
    color: '#38BDF8',
    bright: '#E0F2FE',
    dark: '#0369A1',
    glow: 'rgba(56, 189, 248, 0.44)',
  },
  {
    id: 1,
    label: '中旋舞',
    shortIcon: '★',
    color: '#FDE047',
    bright: '#FEF9C3',
    dark: '#B45309',
    glow: 'rgba(253, 224, 71, 0.46)',
  },
  {
    id: 2,
    label: '右踏步',
    shortIcon: '▶',
    color: '#FB7185',
    bright: '#FFE4E6',
    dark: '#BE123C',
    glow: 'rgba(251, 113, 133, 0.44)',
  },
];

// 3 Hot-Swappable Gentleman Swagger Prop Styles ("小选项")
const STYLE_OPTIONS = [
  { id: 'classic', label: '💐玫瑰公文包', accent: '#FB7185', fx: ['#FDE047', '#FB7185', '#F9A8D4', '#FFFFFF'] },
  { id: 'dual_fish', label: '🐟黄金双咸鱼', accent: '#38BDF8', fx: ['#38BDF8', '#FDE047', '#BAE6FD', '#FFFFFF'] },
  { id: 'top_hat', label: '🎩爵士礼帽秀', accent: '#FDE047', fx: ['#FDE047', '#C084FC', '#FEF08A', '#FFFFFF'] },
];

const STAGE_THEMES = [
  null,
  {
    name: '第一幕 · 晚风霓虹巷',
    bgTop: '#070b1e',
    bgMid: '#19143e',
    bgBot: '#070b1c',
    spot: 'rgba(56, 189, 248, 0.24)',
    stageRim: '#38BDF8',
    floorA: 'rgba(56, 189, 248, 0.22)',
    floorB: 'rgba(244, 114, 182, 0.14)',
  },
  {
    name: '第二幕 · 雨夜小丑同台',
    bgTop: '#130726',
    bgMid: '#2d114d',
    bgBot: '#09091f',
    spot: 'rgba(244, 114, 182, 0.28)',
    stageRim: '#F472B6',
    floorA: 'rgba(244, 114, 182, 0.25)',
    floorB: 'rgba(168, 85, 247, 0.18)',
  },
  {
    name: '第三幕 · 红毯墨镜男团',
    bgTop: '#1c0719',
    bgMid: '#3e0d2e',
    bgBot: '#0d071a',
    spot: 'rgba(251, 113, 133, 0.32)',
    stageRim: '#FB7185',
    floorA: 'rgba(251, 113, 133, 0.28)',
    floorB: 'rgba(56, 189, 248, 0.22)',
  },
  {
    name: '终幕高潮 · 金色维也纳殿堂',
    bgTop: '#211105',
    bgMid: '#4a2309',
    bgBot: '#120a19',
    spot: 'rgba(253, 224, 71, 0.38)',
    stageRim: '#FDE047',
    floorA: 'rgba(253, 224, 71, 0.34)',
    floorB: 'rgba(251, 113, 133, 0.24)',
  },
];

// Rhythm & Perspective Constants (116.0 BPM)
const APPROACH_SEC = 1.05; // Note travel duration from stageHorizonY -> hitLineY
const PERFECT_WIN = 0.118; // +-118ms golden PERFECT window
const GREAT_WIN = 0.215;   // +-215ms responsive GREAT window
const NEIGHBOR_FORGIVE_PX = 42; // Thumb drift forgiveness into adjacent active lane

// True 3D Projective Highway Depth Constants (so brick widths match trapezoid rails 100%)
const Z_FAR = 2.15;
const Z_NEAR = 1.0;
const INV_ZFAR = 1.0 / Z_FAR;
const INV_ZSPAN = 1.0 / Z_NEAR - INV_ZFAR;

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function projectProgress(u) {
  const z = Math.max(0.68, Z_FAR - (Z_FAR - Z_NEAR) * u);
  return (1.0 / z - INV_ZFAR) / INV_ZSPAN;
}

function drawStarIcon(ctx, cx, cy, outerR, innerR, fill) {
  ctx.save();
  ctx.fillStyle = fill;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const ang = -Math.PI * 0.5 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? outerR : innerR;
    const px = cx + Math.cos(ang) * r;
    const py = cy + Math.sin(ang) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawBriefcase(ctx, x, y, tilt = 0, scale = 1, slipFish = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(scale, scale);

  const popY = slipFish * 9;
  ctx.fillStyle = '#38BDF8';
  ctx.beginPath();
  ctx.moveTo(7, -11 - popY);
  ctx.lineTo(18, -22 - popY);
  ctx.lineTo(13, -10 - popY);
  ctx.lineTo(21, -13 - popY);
  ctx.lineTo(11, -6 - popY);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, -12, 6, Math.PI, 0);
  ctx.stroke();

  ctx.fillStyle = '#1E293B';
  roundRectPath(ctx, -15, -12, 30, 22, 5);
  ctx.fill();
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.fillStyle = '#FDE047';
  roundRectPath(ctx, -3.5, -3, 7, 4.5, 2);
  ctx.fill();
  ctx.restore();
}

function drawRoseBouquet(ctx, x, y, tilt = 0, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(scale, scale);

  ctx.fillStyle = '#F9A8D4';
  ctx.beginPath();
  ctx.moveTo(0, 16);
  ctx.lineTo(-13, -5);
  ctx.lineTo(13, -5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#FDF2F8';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.fillStyle = '#FDE047';
  ctx.beginPath();
  ctx.arc(0, 5, 3.2, 0, Math.PI * 2);
  ctx.fill();

  const roses = [
    [-6.5, -8.5, '#FB7185'],
    [6.5, -8, '#F43F5E'],
    [0, -12.5, '#E11D48'],
  ];
  for (let i = 0; i < roses.length; i++) {
    const [rx, ry, col] = roses[i];
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(rx, ry, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFE4E6';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(rx, ry, 2.8, 0, Math.PI * 1.5);
    ctx.stroke();
  }
  ctx.restore();
}

function drawJazzCane(ctx, x, y, tilt = 0, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(scale, scale);

  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -10);
  ctx.lineTo(0, 24);
  ctx.stroke();

  ctx.strokeStyle = '#FDE047';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  ctx.fillStyle = '#FDE047';
  ctx.beginPath();
  ctx.arc(0, -12, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FFFBEB';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

function drawSingleRose(ctx, x, y, tilt = 0, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(scale, scale);

  ctx.strokeStyle = '#15803D';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, -4);
  ctx.lineTo(0, 14);
  ctx.stroke();

  ctx.fillStyle = '#E11D48';
  ctx.beginPath();
  ctx.arc(0, -7, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FFE4E6';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(0, -7, 3, 0, Math.PI * 1.5);
  ctx.stroke();
  ctx.restore();
}

function drawGentlemanWear(ctx, cx, cy, scale = 1, withTopHat = false, bowColor = '#E11D48') {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Dark gentleman sunglasses
  ctx.fillStyle = '#0F172A';
  roundRectPath(ctx, -21, -16, 18, 10.5, 3.2);
  ctx.fill();
  roundRectPath(ctx, 3, -16, 18, 10.5, 3.2);
  ctx.fill();
  ctx.strokeStyle = '#FDE047';
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.moveTo(-3, -12);
  ctx.lineTo(3, -12);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-17, -8);
  ctx.lineTo(-11.5, -13.5);
  ctx.moveTo(7, -8);
  ctx.lineTo(12.5, -13.5);
  ctx.stroke();

  // Bow-tie
  ctx.fillStyle = bowColor;
  ctx.beginPath();
  ctx.moveTo(0, 18);
  ctx.lineTo(-9.5, 12.5);
  ctx.lineTo(-9.5, 23.5);
  ctx.closePath();
  ctx.moveTo(0, 18);
  ctx.lineTo(9.5, 12.5);
  ctx.lineTo(9.5, 23.5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#FDE047';
  ctx.beginPath();
  ctx.arc(0, 18, 3, 0, Math.PI * 2);
  ctx.fill();

  if (withTopHat) {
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
  ctx.restore();
}

export function createDetail(progress, bridge) {
  const audio = progress.audio || (progress.audio = createAudio());
  const assets = progress.assets || (progress.assets = createAssetBank());
  const juice = createJuice();

  assets.preload([
    ['eggies', 'yellow_pose'], ['eggies', 'yellow_sit'],
    ['eggies', 'pink_pose'],
    ['eggies', 'blue_pose'],
    ['eggies', 'black_pose'],
    ['hunters', 'clown'],
    ['props', 'prop_fish'],
  ]);

  let W = 390;
  let H = 720;
  let layoutReady = false;
  let idleT = 0;

  // 0ms Eager BGM Pre-Decoding (Shares AudioContext with shared/audio.js + RAM Blob HTMLAudio backup)
  let bgmCtx = null;
  let bgmBuffer = null;
  let bgmRawBytes = null;
  let bgmBlobUrl = '';
  let bgmFetching = false;
  let bgmDecoding = false;
  let bgmSource = null;
  let bgmGain = null;
  let bgmStartCtxTime = 0;
  let bgmPausedOffset = 0;
  let bgmHtml = null;
  let usingHtmlFallback = false;
  let isInterrupted = false;

  function ensureBgmContext() {
    if (bgmCtx) return bgmCtx;
    const sharedAc = audio?.getContext?.();
    if (sharedAc) {
      bgmCtx = sharedAc;
      return bgmCtx;
    }
    const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!AC) return null;
    try {
      bgmCtx = new AC();
    } catch (_) {
      bgmCtx = null;
    }
    return bgmCtx;
  }

  function warmHtmlAudioFromBlob() {
    if (bgmHtml && bgmHtml._fromBlob) return;
    if (!bgmBlobUrl && typeof Audio === 'undefined') return;
    try {
      const src = bgmBlobUrl || BGM_URL;
      const el = new Audio(src);
      el.preload = 'auto';
      el._fromBlob = !!bgmBlobUrl;
      bgmHtml = el;
    } catch (_) {}
  }

  function decodeBgmBytes(arr) {
    if (!arr || bgmBuffer || bgmDecoding) return;
    const ac = ensureBgmContext();
    if (!ac) return;
    bgmDecoding = true;
    ac.decodeAudioData(arr.slice(0))
      .then((buf) => {
        if (buf) {
          bgmBuffer = buf;
          if (progress._bgmPrefetch) progress._bgmPrefetch.audioBuffer = buf;
        }
      })
      .catch(() => {})
      .finally(() => {
        bgmDecoding = false;
      });
  }

  function preloadBgmBuffer() {
    // 1. Adopt any pre-fetched/decoded BGM from Feed scene instantly!
    const pref = progress._bgmPrefetch;
    if (pref) {
      if (pref.blobUrl && !bgmBlobUrl) {
        bgmBlobUrl = pref.blobUrl;
        warmHtmlAudioFromBlob();
      }
      if (pref.audioBuffer && !bgmBuffer) {
        bgmBuffer = pref.audioBuffer;
        return;
      }
      if (pref.rawBytes && !bgmRawBytes) {
        bgmRawBytes = pref.rawBytes;
        decodeBgmBytes(bgmRawBytes);
        return;
      }
      if (pref.promise && !bgmFetching) {
        bgmFetching = true;
        pref.promise.finally(() => {
          bgmFetching = false;
          if (pref.blobUrl && !bgmBlobUrl) {
            bgmBlobUrl = pref.blobUrl;
            warmHtmlAudioFromBlob();
          }
          if (pref.audioBuffer) bgmBuffer = pref.audioBuffer;
          else if (pref.rawBytes) {
            bgmRawBytes = pref.rawBytes;
            decodeBgmBytes(bgmRawBytes);
          }
        });
        return;
      }
    }

    if (bgmBuffer) return;
    if (bgmRawBytes) {
      decodeBgmBytes(bgmRawBytes);
      return;
    }
    if (bgmFetching || typeof fetch !== 'function') return;

    bgmFetching = true;
    fetch(BGM_URL)
      .then((res) => (res.ok ? res.arrayBuffer() : null))
      .then((arr) => {
        if (!arr) return;
        bgmRawBytes = arr;
        if (!bgmBlobUrl && typeof Blob !== 'undefined' && typeof URL !== 'undefined' && URL.createObjectURL) {
          try {
            bgmBlobUrl = URL.createObjectURL(new Blob([arr], { type: 'audio/mpeg' }));
          } catch (_) {}
        }
        warmHtmlAudioFromBlob();
        decodeBgmBytes(arr);
      })
      .catch(() => {})
      .finally(() => {
        bgmFetching = false;
      });
  }

  // Trigger 0ms silent RAM fetch & decode IMMEDIATELY upon createDetail() initialization!
  preloadBgmBuffer();

  // Game Phase: 'ready' | 'playing' | 'result'
  let phase = 'ready';
  let songTime = 0;
  let lastHwSongTime = -1;
  let styleIdx = 0;
  let currentStage = 1;

  // Scoring & Rhythm Stats
  let score = 0;
  let combo = 0;
  let maxCombo = 0;
  let perfectCount = 0;
  let greatCount = 0;
  let missCount = 0;

  // 3-Lane Highway Interactive State
  const laneFlash = [0, 0, 0];    // 0..1 towering neon laser beam alpha
  const padSpring = [0, 0, 0];    // 0..1 receptor squash-and-stretch spring timer
  const heldPointers = new Map(); // pointerId -> lane (full multi-thumb support!)

  // Dance Choreography Animation State (synced to Lane 0 / 1 / 2!)
  let dancerLane = 1;      // Target lane pose: 0 (Left), 1 (Center), 2 (Right)
  let dancerXOffset = 0;   // Smooth spring offset in px (-74 .. 0 .. +74)
  let poseLean = 0;        // Stylish lean angle in rad
  let stepHop = 0;         // 0..1 snappy step bounce
  let spinActive = false;
  let spinNoteIdx = -1;
  let spinLane = 1;
  let spinAngle = 0;       // Continuous 360° wide-arm rose pirouette
  let spinTickAccum = 0;
  let bowPose = 0;         // Final gentleman bow on Beat 64.0 climax
  let slipTimer = 0;       // Gentle slapstick puddle slip on miss
  let stageFlash = 0;      // Camera flashbulb pop on stage transitions / gold hits
  let comboPop = 0;        // HUD combo pulse
  const afterimages = [];  // Golden motion-trail silhouettes on dashing PERFECT / GOLD hits

  // Top-Stage Crisp Judgment Banner (never blocks the 3-lane highway!)
  const judgeCallout = { text: '', sub: '', color: '#FDE047', timer: 0, pop: 0, size: 22 };
  const FIRST_SPIN_IDX = ELEGANCE_BEATMAP.findIndex((n) => n.type === 'spin');
  const FINAL_NOTE_IDX = ELEGANCE_BEATMAP.length - 1;
  let introCountFired = false;

  function showJudgeCallout(text, color = '#FDE047', size = 22, dur = 0.78, sub = '') {
    judgeCallout.text = text;
    judgeCallout.sub = sub;
    judgeCallout.color = color;
    judgeCallout.size = size;
    judgeCallout.timer = dur;
    judgeCallout.pop = 1.0;
  }

  // Per-note runtime status: 0 = pending, 1 = active_spin, 2 = hit, 3 = missed
  const noteStates = new Uint8Array(ELEGANCE_BEATMAP.length);

  // Zero-alloc rain drops / golden stardust & floating rose petals
  const raindrops = Array.from({ length: 24 }, (_, i) => ({
    x: (i * 67) % 390,
    y: (i * 53) % 360,
    len: 10 + (i % 4) * 3.5,
    spd: 290 + (i % 5) * 40,
  }));
  const petals = [];

  let soundRect = null;
  let resultBtnRect = null;
  const styleRects = [
    { x: 0, y: 0, w: 108, h: 28 },
    { x: 0, y: 0, w: 108, h: 28 },
    { x: 0, y: 0, w: 108, h: 28 },
  ];
  let bgCacheKey = '';
  let bgGrad = null;

  function getHighwayMetrics() {
    const safe = bridge.getSafeRect();
    const hitLineY = Math.round(safe.bottom - 94);
    const stageHorizonY = Math.round(clamp(H * 0.43, safe.top + 196, hitLineY - 236));
    const topW = 150;
    const botW = Math.min(354, W - 20);
    return {
      safe,
      cx: W * 0.5,
      stageHorizonY,
      stageFloorY: stageHorizonY - 10,
      hitLineY,
      topW,
      botW,
      laneBotW: botW / 3,
    };
  }

  function laneCenterXAt(p, lane, cx, topW, botW) {
    const curW = topW + p * (botW - topW);
    return cx + (lane - 1) * (curW / 3);
  }

  function updateStyleButtonsLayout() {
    const safe = bridge.getSafeRect();
    const gap = 8;
    const totalW = Math.min(safe.width - 8, 352);
    const pillW = Math.floor((totalW - gap * 2) / 3);
    const startX = (W - (pillW * 3 + gap * 2)) * 0.5;
    const pillH = 28;
    const pillY = Math.round(safe.bottom - 24 - pillH * 0.5);
    for (let i = 0; i < 3; i++) {
      styleRects[i].x = startX + i * (pillW + gap);
      styleRects[i].y = pillY;
      styleRects[i].w = pillW;
      styleRects[i].h = pillH;
    }
  }

  function stopBgmPlayback(resetOffset = false) {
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
      bgmPausedOffset = 0;
      usingHtmlFallback = false;
    }
  }

  function syncBgmMuteGain() {
    const vol = audio.muted ? 0 : 0.80;
    if (bgmGain && bgmCtx) {
      try { bgmGain.gain.value = vol; } catch (_) {}
    }
    if (bgmHtml) {
      try { bgmHtml.volume = vol; } catch (_) {}
    }
  }

  function startBgmPlayback(fromOffset = 0) {
    stopBgmPlayback(false);
    const ac = ensureBgmContext();
    if (ac && ac.state === 'suspended') {
      try { ac.resume(); } catch (_) {}
    }

    if (ac && bgmBuffer) {
      try {
        const src = ac.createBufferSource();
        const gain = ac.createGain();
        src.buffer = bgmBuffer;
        gain.gain.value = audio.muted ? 0 : 0.80;
        src.connect(gain);
        gain.connect(ac.destination);
        const safeOffset = clamp(fromOffset, 0, Math.max(0, bgmBuffer.duration - 0.05));
        bgmStartCtxTime = ac.currentTime - safeOffset;
        src.start(0, safeOffset);
        bgmSource = src;
        bgmGain = gain;
        usingHtmlFallback = false;
        return;
      } catch (_) {}
    }

    // Zero-network RAM Blob fallback if tapped within milliseconds of page load before PCM finish
    preloadBgmBuffer();
    warmHtmlAudioFromBlob();
    if (!bgmHtml) {
      bgmHtml = new Audio(bgmBlobUrl || BGM_URL);
      bgmHtml.preload = 'auto';
    }
    try {
      bgmHtml.currentTime = clamp(fromOffset, 0, ELEGANCE_DURATION);
      bgmHtml.volume = audio.muted ? 0 : 0.80;
      usingHtmlFallback = true;
      const p = bgmHtml.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          usingHtmlFallback = false;
        });
      }
    } catch (_) {
      usingHtmlFallback = false;
    }
  }

  function onInterruptBegin() {
    isInterrupted = true;
    heldPointers.clear();
    if (phase === 'playing') {
      bgmPausedOffset = songTime;
      stopBgmPlayback(false);
    }
  }

  function onInterruptEnd() {
    if (!isInterrupted) return;
    isInterrupted = false;
    if (phase === 'playing' && bridge.isDetailActive?.()) {
      startBgmPlayback(bgmPausedOffset);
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

  function spawnPetals(cx, cy, count = 10, spreadX = 36) {
    const pal = STYLE_OPTIONS[styleIdx].fx;
    for (let i = 0; i < count; i++) {
      if (petals.length >= 64) break;
      const ang = -Math.PI * 0.12 - Math.random() * Math.PI * 0.76;
      const sp = 85 + Math.random() * 195;
      petals.push({
        x: cx + (Math.random() - 0.5) * spreadX,
        y: cy + (Math.random() - 0.5) * 18,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp - 42,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 11,
        col: pal[i % pal.length],
        size: 4.5 + (i % 3) * 2,
        life: 0.72 + Math.random() * 0.36,
      });
    }
  }

  function pushAfterimage(x, y, lean, col) {
    if (afterimages.length >= 4) afterimages.shift();
    afterimages.push({ x, y, lean, col, life: 0.22 });
  }

  function resetShow(autoStart = false, startLane = 1) {
    stopBgmPlayback(true);
    noteStates.fill(0);
    petals.length = 0;
    afterimages.length = 0;
    heldPointers.clear();
    juice.clear();
    judgeCallout.timer = 0;
    judgeCallout.pop = 0;

    songTime = 0;
    lastHwSongTime = -1;
    bgmPausedOffset = 0;
    currentStage = 1;
    score = 0;
    combo = 0;
    maxCombo = 0;
    perfectCount = 0;
    greatCount = 0;
    missCount = 0;

    dancerLane = startLane;
    dancerXOffset = 0;
    poseLean = (startLane - 1) * 0.18;
    stepHop = 0;
    spinActive = false;
    spinNoteIdx = -1;
    spinLane = 1;
    spinAngle = 0;
    spinTickAccum = 0;
    bowPose = 0;
    slipTimer = 0;
    stageFlash = 0;
    comboPop = 0;
    introCountFired = false;
    bgCacheKey = '';
    laneFlash[0] = 0;
    laneFlash[1] = 0;
    laneFlash[2] = 0;
    padSpring[0] = 0;
    padSpring[1] = 0;
    padSpring[2] = 0;

    if (autoStart) {
      phase = 'playing';
      startBgmPlayback(0);
      stepHop = 0.9;
      laneFlash[startLane] = 0.95;
      padSpring[startLane] = 1.0;
      const m = getHighwayMetrics();
      const padX = m.cx + (startLane - 1) * m.laneBotW;
      audio.play('combo', 0.62, 1.12, 12);
      juice.ring(padX, m.hitLineY, 72, LANES[startLane].color);
      juice.punch(5, (startLane - 1) * 0.5, 1, 0.014);
      showJudgeCallout('🎩 116 BPM · 优雅开秀!', '#FDE047', 22, 0.8);
    } else {
      phase = 'ready';
      preloadBgmBuffer();
    }
  }

  function playNoteHitAudio(note, isPerfect, isGold) {
    const rate = note.pitchRate || 1.0;
    if (styleIdx === 1) {
      // 🐟 黄金双咸鱼: crisp comical pitched fish-slap + musical chime!
      audio.play('fish_slap', isGold ? 0.78 : 0.64, rate, 14);
      audio.play('combo', isPerfect ? 0.52 : 0.40, rate, 14);
    } else if (styleIdx === 2) {
      // 🎩 爵士礼帽秀: sparkling jazz cane chime + razor slice accent!
      audio.play('coin', isGold ? 0.72 : 0.56, rate, 14);
      audio.play(isPerfect ? 'combo' : 'pop', 0.50, rate, 14);
    } else {
      // 💐 玫瑰公文包: bright musical chord chime!
      audio.play(isPerfect ? 'combo' : 'pop', isGold ? 0.78 : (isPerfect ? 0.66 : 0.54), rate, 14);
      if (isPerfect) {
        audio.play('click', 0.34, clamp(rate * 1.15, 0.85, 1.65), 14);
      }
    }
    if (isGold) {
      audio.play('coin', 0.66, rate, 14);
      audio.play('slice', 0.48, clamp(rate * 1.06, 0.85, 1.65), 14);
    }
  }

  function triggerLanePressFeedback(lane) {
    laneFlash[lane] = 1.0;
    padSpring[lane] = 1.0;
  }

  function awardHit(noteIdx, absErr) {
    const note = ELEGANCE_BEATMAP[noteIdx];
    const lane = note.lane;
    const laneCfg = LANES[lane];
    const isGold = note.type === 'gold';
    const isSpin = note.type === 'spin';
    const isFinaleBow = noteIdx === FINAL_NOTE_IDX;
    const isPerfect = absErr <= PERFECT_WIN || isSpin;

    const m = getHighwayMetrics();
    const padX = m.cx + (lane - 1) * m.laneBotW;
    const padY = m.hitLineY;

    triggerLanePressFeedback(lane);

    combo++;
    comboPop = 1.0;
    if (combo > maxCombo) maxCombo = combo;
    if (isPerfect) perfectCount++;
    else greatCount++;

    const stageMult = 1 + (currentStage - 1) * 0.25;
    const basePts = (isPerfect ? 160 : 105) * (isGold ? 2.0 : 1.0);
    const pts = Math.round(basePts * stageMult + Math.min(150, combo * 7));
    score += pts;
    progress.score = score;

    // Choreograph Gentleman Eggy across the Upper Stage in sync with the hit lane!
    const prevHeroX = m.cx + dancerXOffset;
    if (isPerfect || isGold) {
      pushAfterimage(prevHeroX, m.stageFloorY - 38, poseLean, isGold ? '#FDE047' : laneCfg.color);
    }
    slipTimer = 0;
    dancerLane = lane;
    poseLean = (lane - 1) * (isGold ? 0.28 : 0.22);
    stepHop = isGold ? 1.15 : 1.0;

    if (isSpin) {
      noteStates[noteIdx] = 1; // active_spin
      spinActive = true;
      spinNoteIdx = noteIdx;
      spinLane = lane;
      spinAngle = 0;
      spinTickAccum = 0;

      audio.play('combo', 0.76, note.pitchRate || 1.25, 14);
      audio.play('coin', 0.52, note.pitchRate || 1.25, 14);
      juice.punch(7, (lane - 1) * 0.6, 1, 0.018);
      juice.slash(padX, padY, (lane - 1) * 0.35 + 0.4, 92, '#FB7185', 7, true);
      juice.ring(padX, padY, 96, '#FB7185');
      juice.burst(padX, padY - 6, 16, ['#FB7185', '#FDE047', '#F9A8D4', '#FFFFFF'], 250, 6.5);
      spawnPetals(m.cx + (lane - 1) * 66, m.stageFloorY - 42, 12, 46);
      showJudgeCallout(`🌹 ${note.cue || '按住连击 · 360°回旋!'}`, '#FDE047', 22, 0.95, '按住音轨别松手!');
      return;
    }

    noteStates[noteIdx] = 2;

    if (isFinaleBow) {
      bowPose = 1.0;
      stageFlash = 1.0;
      score += 420;
      progress.score = score;
      audio.play('win', 0.85, 1.08, 12);
      audio.play('firework', 0.80, 1.04, 12);
      juice.hitStop(0.036);
      juice.flash('#FEF08A', 0.26, 0.12);
      juice.punch(13, 0, 1, 0.030);
      juice.slash(padX, padY, 0.25, 136, '#FDE047', 9, true);
      juice.ring(padX, padY, 135, '#FDE047');
      juice.burst(padX, padY - 8, 28, ['#FDE047', '#FB7185', '#38BDF8', '#FFFFFF'], 340, 8);
      spawnPetals(m.cx, m.stageFloorY - 52, 28, 110);
      showJudgeCallout(`🎩 优雅谢幕 PERFECT! +${pts + 420}`, '#FDE047', 24, 1.2, `🔥 ${combo} 连击达成!`);
      return;
    }

    playNoteHitAudio(note, isPerfect, isGold);
    if (combo > 0 && combo % 15 === 0) {
      audio.play('firework', 0.50, 1.18, 20);
      stageFlash = Math.max(stageFlash, 0.65);
    }

    // Tactile Hitstop / Camera Punch / Cross-Slash / Burst at Receptor Pad!
    if (isGold) {
      stageFlash = Math.max(stageFlash, 0.80);
      juice.hitStop(0.026);
      juice.flash('#FEF08A', 0.17, 0.08);
    }
    juice.punch(
      isGold ? 11 : (isPerfect ? 6 : 3.8),
      (lane - 1) * 0.6,
      1,
      isGold ? 0.022 : (isPerfect ? 0.015 : 0.008),
    );
    juice.slash(
      padX,
      padY,
      (lane - 1) * 0.32 + 0.38,
      isGold ? 112 : (isPerfect ? 84 : 58),
      isGold ? '#FDE047' : laneCfg.color,
      isGold ? 8 : (isPerfect ? 6.2 : 4.5),
      isPerfect || isGold,
    );
    juice.ring(padX, padY, isGold ? 104 : (isPerfect ? 78 : 56), isGold ? '#FDE047' : laneCfg.color);
    juice.burst(
      padX,
      padY - 6,
      isGold ? 22 : (isPerfect ? 14 : 8),
      isGold ? ['#FDE047', '#FFFBEB', '#FB7185', '#F59E0B'] : [laneCfg.color, '#FFFBEB', '#FDE047'],
      isGold ? 305 : 235,
      isGold ? 7.2 : 5.6,
    );
    spawnPetals(m.cx + (lane - 1) * 68, m.stageFloorY - 34, isGold ? 12 : (isPerfect ? 6 : 3), 40);

    const headline = isGold
      ? `★ ${note.cue || '重拍暴击'} PERFECT! +${pts}`
      : (note.cue
        ? `✨ ${note.cue}! +${pts}`
        : (isPerfect
          ? (combo >= 4 ? `👑 PERFECT ×${combo}` : `👑 PERFECT +${pts}`)
          : (combo >= 4 ? `✨ GREAT ×${combo}` : `✨ GREAT +${pts}`)));
    showJudgeCallout(
      headline,
      isGold || isPerfect ? '#FDE047' : '#7DD3FC',
      isGold ? 23 : (isPerfect ? 21.5 : 19),
      0.72,
    );
  }

  function findBestNoteInLane(targetLane) {
    for (let i = 0; i < ELEGANCE_BEATMAP.length; i++) {
      if (noteStates[i] !== 0) continue;
      const note = ELEGANCE_BEATMAP[i];
      if (note.lane !== targetLane) continue;
      const delta = songTime - note.time; // negative = early, positive = late
      if (note.type === 'spin' && delta >= -GREAT_WIN && delta <= note.dur * 0.62) {
        return { idx: i, absErr: Math.max(0, Math.min(Math.abs(delta), PERFECT_WIN * 0.9)) };
      }
      if (Math.abs(delta) <= GREAT_WIN) {
        return { idx: i, absErr: Math.abs(delta) };
      }
      if (note.time - songTime > GREAT_WIN) {
        // Chronologically sorted: later notes in this lane are even further away
        break;
      }
    }
    return null;
  }

  function laneFromX(x) {
    const m = getHighwayMetrics();
    const leftSplit = m.cx - m.laneBotW * 0.5;
    const rightSplit = m.cx + m.laneBotW * 0.5;
    if (x < leftSplit) return 0;
    if (x > rightSplit) return 2;
    return 1;
  }

  function handleHighwayTap(pt) {
    const m = getHighwayMetrics();
    const primaryLane = laneFromX(pt.x);

    // 1. Direct check on tapped lane
    let match = findBestNoteInLane(primaryLane);

    // 2. Smart Neighbor Forgiveness (42px thumb tolerance into adjacent lane when tapped lane is empty!)
    if (!match) {
      const leftSplit = m.cx - m.laneBotW * 0.5;
      const rightSplit = m.cx + m.laneBotW * 0.5;
      const candidates = [];
      if (primaryLane === 0 && Math.abs(pt.x - leftSplit) <= NEIGHBOR_FORGIVE_PX) {
        candidates.push(1);
      } else if (primaryLane === 2 && Math.abs(pt.x - rightSplit) <= NEIGHBOR_FORGIVE_PX) {
        candidates.push(1);
      } else if (primaryLane === 1) {
        if (Math.abs(pt.x - leftSplit) <= NEIGHBOR_FORGIVE_PX) candidates.push(0);
        if (Math.abs(pt.x - rightSplit) <= NEIGHBOR_FORGIVE_PX) candidates.push(2);
      }
      let bestCand = null;
      for (let c = 0; c < candidates.length; c++) {
        const candMatch = findBestNoteInLane(candidates[c]);
        if (candMatch && (!bestCand || candMatch.absErr < bestCand.absErr)) {
          bestCand = candMatch;
        }
      }
      match = bestCand;
    }

    if (match) {
      awardHit(match.idx, match.absErr);
      return true;
    }

    // Tactile freestyle key-press between notes (lights up lane laser + receptor bounce, zero combo penalty!)
    triggerLanePressFeedback(primaryLane);
    dancerLane = primaryLane;
    stepHop = Math.max(stepHop, 0.48);
    poseLean = (primaryLane - 1) * 0.14;
    const padX = m.cx + (primaryLane - 1) * m.laneBotW;
    audio.play('click', 0.24, 1.12 + primaryLane * 0.08, 22);
    juice.ring(padX, m.hitLineY, 44, LANES[primaryLane].glow);
    return false;
  }

  function completeSpinHold(noteIdx, fullHold) {
    if (noteIdx < 0 || noteIdx >= ELEGANCE_BEATMAP.length) return;
    const sn = ELEGANCE_BEATMAP[noteIdx];
    const lane = sn.lane;
    noteStates[noteIdx] = 2;
    spinActive = false;
    spinNoteIdx = -1;

    const m = getHighwayMetrics();
    const padX = m.cx + (lane - 1) * m.laneBotW;
    const bonus = fullHold ? 260 : 120;
    score += bonus;
    progress.score = score;
    stageFlash = fullHold ? 0.85 : 0.45;
    stepHop = 1.0;
    triggerLanePressFeedback(lane);

    audio.play('win', fullHold ? 0.72 : 0.52, sn.pitchRate || 1.18, 14);
    juice.punch(fullHold ? 9.5 : 5, (lane - 1) * 0.5, 1, fullHold ? 0.020 : 0.010);
    juice.slash(padX, m.hitLineY, 0.35, fullHold ? 106 : 72, '#FDE047', 7.5, true);
    juice.ring(padX, m.hitLineY, fullHold ? 112 : 76, '#FDE047');
    juice.burst(padX, m.hitLineY - 6, fullHold ? 20 : 10, ['#FDE047', '#FB7185', '#FFFBEB'], 280, 6.8);
    spawnPetals(m.cx + (lane - 1) * 66, m.stageFloorY - 46, fullHold ? 18 : 8, 60);
    showJudgeCallout(
      fullHold ? `🌹 360°满分连击! +${bonus}` : `✨ 潇洒收旋 +${bonus}`,
      '#FDE047',
      22.5,
      0.8,
    );
  }

  function computeEnding() {
    const totalNotes = ELEGANCE_BEATMAP.length;
    const hitTotal = perfectCount + greatCount;
    const acc = Math.round((hitTotal / Math.max(1, totalNotes)) * 100);

    if (missCount <= 2 || (acc >= 92 && perfectCount >= 45)) {
      return {
        title: '👑 优雅之神 · 永不过时',
        badge: `🎩 命中率 ${acc}% · 最高 ${maxCombo} 连击 (${perfectCount} Perfect)`,
        subtitle: '三轨卡点行云流水，连惊魂小丑都被你的360°玫瑰回旋折服!',
        img: assets.getEggy('yellow', 'pose'),
        accent: '#FDE047',
      };
    }
    if (acc >= 70) {
      return {
        title: '🌹 红毯墨镜节奏大师',
        badge: `✨ 命中率 ${acc}% · 最高 ${maxCombo} 连击`,
        subtitle: '瞄准重拍金星暴击与玫瑰长条按住连击，即可冲刺全连SSS!',
        img: assets.getHunter('clown'),
        accent: '#FB7185',
      };
    }
    return {
      title: '🕶️ 只要我不尴尬绅士蛋',
      badge: `🎵 完成116BPM演出 · 最高 ${maxCombo} 连击`,
      subtitle: '看准左/中/右三轨音符落到底部发光按键时点击，爽感翻倍!',
      img: assets.getEggy('yellow', 'sit'),
      accent: '#38BDF8',
    };
  }

  function layout(w, h) {
    W = w;
    H = h;
    bgCacheKey = '';
    updateStyleButtonsLayout();
    if (!layoutReady) {
      layoutReady = true;
      preloadBgmBuffer();
    }
  }

  function update(dt) {
    if (!layoutReady) layout(W, H);
    idleT += dt;
    stepHop = Math.max(0, stepHop - dt * 3.8);
    slipTimer = Math.max(0, slipTimer - dt * 3.2);
    stageFlash = Math.max(0, stageFlash - dt * 3.2);
    comboPop = Math.max(0, comboPop - dt * 5.0);

    // Smooth lane-synced spring choreography across the Upper Dance Stage!
    const targetOffset = phase === 'ready'
      ? (Math.floor(idleT * (ELEGANCE_BPM / 60)) % 3 - 1) * 56
      : (dancerLane - 1) * 74;
    dancerXOffset += (targetOffset - dancerXOffset) * Math.min(1, dt * 17);
    poseLean += (((dancerLane - 1) * 0.12) - poseLean) * Math.min(1, dt * 9);

    for (let i = 0; i < 3; i++) {
      const keepBeam = spinActive && spinLane === i && heldPointers.size > 0;
      laneFlash[i] = keepBeam ? Math.max(0.75, laneFlash[i]) : Math.max(0, laneFlash[i] - dt * 5.2);
      padSpring[i] = Math.max(0, padSpring[i] - dt * 5.6);
    }

    for (let i = afterimages.length - 1; i >= 0; i--) {
      afterimages[i].life -= dt;
      if (afterimages[i].life <= 0) afterimages.splice(i, 1);
    }

    if (judgeCallout.timer > 0) judgeCallout.timer = Math.max(0, judgeCallout.timer - dt);
    if (judgeCallout.pop > 0) judgeCallout.pop = Math.max(0, judgeCallout.pop - dt * 5.5);
    if (bowPose > 0 && phase !== 'result') {
      bowPose = Math.max(0.45, bowPose - dt * 0.5);
    }
    juice.update(dt);

    // Update stage atmosphere particles & rose petals
    const m = getHighwayMetrics();
    for (let i = 0; i < raindrops.length; i++) {
      const r = raindrops[i];
      r.y += r.spd * dt;
      r.x -= 30 * dt;
      if (r.y > m.stageHorizonY + 12) {
        r.y = -12;
        r.x = (r.x + W + 47) % W;
      }
    }
    for (let i = petals.length - 1; i >= 0; i--) {
      const p = petals[i];
      p.life -= dt;
      if (p.life <= 0) {
        petals[i] = petals[petals.length - 1];
        petals.pop();
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 310 * dt;
      p.rot += p.vrot * dt;
    }

    if (phase !== 'playing' || isInterrupted) return;

    // Hybrid Sample-Accurate Musical Clock + 60fps Monotonic Fallback
    // (Never stutters between HTMLAudio ticks, never freezes if WebView suspends audio, zero hitstop drift!)
    let hwTime = -1;
    if (!usingHtmlFallback && bgmCtx && bgmSource && bgmCtx.state === 'running') {
      hwTime = bgmCtx.currentTime - bgmStartCtxTime;
    } else if (usingHtmlFallback && bgmHtml && !bgmHtml.paused) {
      hwTime = bgmHtml.currentTime;
    }
    if (hwTime > 0 && Math.abs(hwTime - lastHwSongTime) > 1e-5) {
      lastHwSongTime = hwTime;
      songTime = Math.abs(hwTime - songTime) > 0.045
        ? Math.max(songTime, hwTime)
        : Math.max(songTime, songTime + (hwTime - songTime) * 0.72);
    } else {
      songTime += dt;
    }

    if (!introCountFired && songTime >= ELEGANCE_BEAT_SEC * 0.95) {
      introCountFired = true;
      stepHop = Math.max(stepHop, 0.55);
      showJudgeCallout('🎵 看准三轨下落 · 踩拍点击!', '#FDE047', 20, 0.52);
    }

    // Check 4-Act Stage Transitions (Bars 0..3 = Stg 1, 4..7 = Stg 2, 8..11 = Stg 3, 12..15 = Stg 4)
    const nextStage = songTime >= 47.7 * ELEGANCE_BEAT_SEC
      ? 4
      : (songTime >= 31.7 * ELEGANCE_BEAT_SEC
        ? 3
        : (songTime >= 15.7 * ELEGANCE_BEAT_SEC ? 2 : 1));
    if (nextStage > currentStage) {
      currentStage = nextStage;
      bgCacheKey = '';
      stageFlash = 1.0;
      juice.flash('#FFFBEB', 0.16, 0.09);
      spawnPetals(m.cx, m.stageFloorY - 48, 18, 96);
    }

    const isHoldingAny = heldPointers.size > 0;

    // Active Rose-Gold Hold Ribbon (`type === 'spin'`) continuous 0.11s combo fountain!
    if (spinActive && spinNoteIdx >= 0) {
      const sn = ELEGANCE_BEATMAP[spinNoteIdx];
      const endT = sn.time + sn.dur;
      const padX = m.cx + (sn.lane - 1) * m.laneBotW;
      spinAngle += dt * Math.PI * 3.1;

      if (isHoldingAny) {
        spinTickAccum += dt;
        while (spinTickAccum >= 0.11) {
          spinTickAccum -= 0.11;
          combo++;
          comboPop = 0.85;
          if (combo > maxCombo) maxCombo = combo;
          const tickPts = 25 + (currentStage - 1) * 5;
          score += tickPts;
          progress.score = score;
          padSpring[sn.lane] = 0.55;
          audio.play('pop', 0.28, clamp((sn.pitchRate || 1.15) * (1 + (combo % 4) * 0.04), 0.88, 1.62), 65);
          juice.floatText(padX + (Math.random() - 0.5) * 18, m.hitLineY - 26, `+${tickPts}!`, '#FDE047', 19);
          spawnPetals(padX, m.hitLineY - 8, 2, 26);
          spawnPetals(m.cx + dancerXOffset, m.stageFloorY - 38, 2, 42);
        }
      }

      if (songTime >= endT) {
        completeSpinHold(spinNoteIdx, true);
      } else if (!isHoldingAny && songTime >= endT - 0.15) {
        // Tail release forgiveness inside final 150ms!
        completeSpinHold(spinNoteIdx, true);
      } else if (!isHoldingAny && songTime >= sn.time + 0.24) {
        completeSpinHold(spinNoteIdx, false);
      }
    }

    // Auto-catch incoming spin ribbon if player is already holding that lane (or adjacent) across head arrival!
    if (!spinActive && isHoldingAny) {
      for (let i = 0; i < ELEGANCE_BEATMAP.length; i++) {
        if (noteStates[i] !== 0) continue;
        const n = ELEGANCE_BEATMAP[i];
        if (n.type === 'spin' && Math.abs(songTime - n.time) <= PERFECT_WIN) {
          let laneHeld = false;
          for (const heldLane of heldPointers.values()) {
            if (Math.abs(heldLane - n.lane) <= 1) {
              laneHeld = true;
              break;
            }
          }
          if (laneHeld) {
            awardHit(i, 0.03);
            break;
          }
        }
      }
    }

    // Check missed notes (gentle slapstick recovery, never game over!)
    for (let i = 0; i < ELEGANCE_BEATMAP.length; i++) {
      if (noteStates[i] !== 0) continue;
      const n = ELEGANCE_BEATMAP[i];
      const lateLimit = n.type === 'spin' ? n.time + Math.min(0.42, n.dur * 0.5) : n.time + GREAT_WIN;
      if (songTime > lateLimit) {
        noteStates[i] = 3;
        missCount++;
        combo = 0;
        slipTimer = 0.95;
        dancerLane = n.lane;
        audio.play('boing', 0.32, 0.88, 40);
        showJudgeCallout('🕶️ 只要我不尴尬!', '#FDA4AF', 18.5, 0.58);
      }
    }

    // End of 116 BPM show -> Grand Result Card!
    if (songTime >= ELEGANCE_DURATION - 0.14) {
      stopBgmPlayback(true);
      phase = 'result';
      progress.score = score;
      audio.play('win', 0.85);
      audio.play('firework', 0.78);
    }
  }

  function pointer(type, pt) {
    const pid = pt.id ?? 0;
    if (type === 'pointerdown') {
      audio.unlock();
      preloadBgmBuffer();

      if (soundRect && hitRect(pt, soundRect)) {
        audio.toggleMute();
        syncBgmMuteGain();
        if (!audio.muted) audio.play('click', 0.6);
        return;
      }

      if (phase === 'result') {
        if (resultBtnRect && hitRect(pt, resultBtnRect)) {
          audio.play('click', 0.72, 1.1);
          resetShow(true, 1);
        }
        return;
      }

      // Check 3 bottom swagger prop style pills ("小选项")
      let switchedStyle = false;
      for (let i = 0; i < styleRects.length; i++) {
        if (hitRect(pt, styleRects[i])) {
          styleIdx = i;
          switchedStyle = true;
          audio.play('pop', 0.58, 1.10 + i * 0.12);
          const m = getHighwayMetrics();
          spawnPetals(m.cx + dancerXOffset, m.stageFloorY - 36, 8, 44);
          break;
        }
      }

      const tappedLane = laneFromX(pt.x);
      heldPointers.set(pid, tappedLane);

      if (phase === 'ready') {
        if (!switchedStyle) {
          resetShow(true, tappedLane);
        } else {
          dancerLane = iClampLane(styleIdx);
          stepHop = 0.85;
          triggerLanePressFeedback(dancerLane);
        }
        return;
      }

      if (phase === 'playing') {
        if (!switchedStyle) {
          handleHighwayTap(pt);
        } else {
          // Still protect combo if a note happens to be on the hitLine right as player swaps prop!
          const near = findBestNoteInLane(tappedLane) || findBestNoteInLane(1);
          if (near) awardHit(near.idx, near.absErr);
        }
      }
    } else if (type === 'pointermove') {
      if (heldPointers.has(pid)) {
        heldPointers.set(pid, laneFromX(pt.x));
      }
    } else if (type === 'pointerup' || type === 'pointercancel') {
      heldPointers.delete(pid);
    }
  }

  function iClampLane(v) {
    return v < 0 ? 0 : (v > 2 ? 2 : v);
  }

  function drawDancerProps(ctx, x, y, armSpread, sway, scale = 1, isSpinning = false) {
    const fishImg = assets.getProp('prop_fish');
    const slip = slipTimer;
    const laneStepSign = dancerLane === 0 ? -1 : (dancerLane === 2 ? 1 : 0);

    const lx = x - (37 + armSpread * 21) * scale;
    const rx = x + (38 + armSpread * 21) * scale;
    const hy = y + (7 - armSpread * 10) * scale;
    const spinWobble = isSpinning ? Math.sin(spinAngle * 2) * 0.28 : 0;

    if (styleIdx === 0) {
      drawBriefcase(ctx, lx, hy - laneStepSign * 4, sway - 0.16 - armSpread * 0.36 + spinWobble, 0.92 * scale, slip);
      drawRoseBouquet(ctx, rx, hy + laneStepSign * 4, sway + 0.22 + armSpread * 0.36 - spinWobble, 0.96 * scale);
    } else if (styleIdx === 1) {
      const rotL = isSpinning ? -spinAngle * 1.9 : sway - 0.55 - armSpread * 0.52;
      const rotR = isSpinning ? spinAngle * 1.9 : sway + 0.55 + armSpread * 0.52;
      drawSprite(ctx, fishImg, lx, hy, 46 * scale, 46 * scale, { rot: rotL });
      drawSprite(ctx, fishImg, rx, hy, 46 * scale, 46 * scale, { rot: rotR });
    } else {
      drawJazzCane(ctx, lx, hy + 4 * scale, sway - 0.2 - armSpread * 0.45, 0.92 * scale);
      drawSingleRose(ctx, rx, hy - 2 * scale, sway + 0.25 + armSpread * 0.36, 1.12 * scale);
    }
  }

  function drawUpperDanceStage(ctx, w, h, m) {
    const theme = STAGE_THEMES[currentStage] || STAGE_THEMES[1];
    const key = `${w}|${h}|${currentStage}`;
    if (key !== bgCacheKey) {
      bgCacheKey = key;
      bgGrad = ctx.createLinearGradient(0, 0, 0, h);
      bgGrad.addColorStop(0, theme.bgTop);
      bgGrad.addColorStop(0.45, theme.bgMid);
      bgGrad.addColorStop(1, theme.bgBot);
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    const { cx, stageHorizonY, stageFloorY } = m;
    const clockT = phase === 'playing' ? songTime : idleT;
    const beatFloat = clockT / ELEGANCE_BEAT_SEC;
    const beatPulse = Math.abs(Math.sin(beatFloat * Math.PI));

    // 1. Pulsing 116-BPM Overhead Stage Spotlights
    ctx.save();
    const beamCount = currentStage >= 3 ? 3 : 2;
    for (let b = 0; b < beamCount; b++) {
      const bx = cx + (b - (beamCount - 1) * 0.5) * 102;
      const swayX = Math.sin(clockT * 2.4 + b * 1.7) * 26 + dancerXOffset * 0.25;
      ctx.fillStyle = theme.spot;
      ctx.globalAlpha = 0.68 + beatPulse * 0.32;
      ctx.beginPath();
      ctx.moveTo(bx - 16, 0);
      ctx.lineTo(bx + 16, 0);
      ctx.lineTo(bx + swayX + 86, stageHorizonY);
      ctx.lineTo(bx + swayX - 86, stageHorizonY);
      ctx.closePath();
      ctx.fill();
    }

    // 2. Glamorous Disco / Cabaret Stage Deck Tiles (above stageHorizonY)
    const deckTopY = Math.max(82, stageHorizonY - 82);
    for (let col = -3; col < 3; col++) {
      const isLit = ((col + Math.floor(beatFloat)) & 1) === 0;
      ctx.fillStyle = isLit ? theme.floorA : theme.floorB;
      ctx.globalAlpha = isLit ? (0.55 + beatPulse * 0.45) : 0.45;
      const x0Top = cx + col * 36;
      const x1Top = cx + (col + 1) * 36;
      const x0Bot = cx + col * 66;
      const x1Bot = cx + (col + 1) * 66;
      ctx.beginPath();
      ctx.moveTo(x0Top, deckTopY);
      ctx.lineTo(x1Top, deckTopY);
      ctx.lineTo(x1Bot, stageHorizonY);
      ctx.lineTo(x0Bot, stageHorizonY);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 3. Evening Rain Streaks (Stages 1-2) or Golden Hall Stardust (Stages 3-4)
    if (currentStage <= 2) {
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.24)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      for (let i = 0; i < raindrops.length; i++) {
        const r = raindrops[i];
        if (r.y < stageHorizonY) {
          ctx.moveTo(r.x, r.y);
          ctx.lineTo(r.x - 4, r.y + r.len);
        }
      }
      ctx.stroke();
    } else {
      ctx.fillStyle = currentStage === 4 ? 'rgba(253, 224, 71, 0.55)' : 'rgba(249, 168, 212, 0.42)';
      for (let i = 0; i < raindrops.length; i++) {
        const r = raindrops[i];
        if (r.y < stageHorizonY) {
          ctx.beginPath();
          ctx.arc(r.x, r.y, 1.7 + (i % 2), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // 4. Stage Footlight Neon Horizon Bar (cleanly frames Upper Stage above 3-Lane Highway)
    const rimGrad = ctx.createLinearGradient(0, stageHorizonY - 3, w, stageHorizonY - 3);
    rimGrad.addColorStop(0, 'rgba(15,23,42,0)');
    rimGrad.addColorStop(0.18, theme.stageRim);
    rimGrad.addColorStop(0.5, '#FDE047');
    rimGrad.addColorStop(0.82, theme.stageRim);
    rimGrad.addColorStop(1, 'rgba(15,23,42,0)');
    ctx.strokeStyle = rimGrad;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(8, stageHorizonY);
    ctx.lineTo(w - 8, stageHorizonY);
    ctx.stroke();
    ctx.restore();

    // 5. Choreographed Cast on the Upper Dance Stage!
    const beatOsc = Math.sin(beatFloat * Math.PI);
    const grooveBounce = Math.abs(beatOsc) * 8 + Math.sin(Math.min(1, stepHop) * Math.PI) * 19;
    const armSpread = spinActive ? 1.0 : (bowPose > 0 ? 0.65 : Math.sin(Math.min(1, stepHop) * Math.PI) * 0.34);
    const spinScaleX = spinActive ? Math.cos(spinAngle) : 1;
    const slipRot = slipTimer > 0 ? Math.sin(slipTimer * Math.PI * 3) * 0.34 : 0;
    const bowRot = bowPose > 0 ? 0.24 * bowPose : 0;
    const bodySway = (spinActive ? Math.sin(spinAngle) * 0.15 : poseLean + beatOsc * 0.06) + slipRot + bowRot;

    // Stage 3+: V-Formation Sunglasses Eggy Boyband Backup Crew!
    if (currentStage >= 3) {
      const crew = [
        { id: 'pink', ox: -116, oy: -42 },
        { id: 'blue', ox: 116, oy: -42 },
        { id: 'black', ox: -62, oy: -66 },
      ];
      for (let i = 0; i < crew.length; i++) {
        const c = crew[i];
        const bx = cx + c.ox + dancerXOffset * 0.22;
        const by = stageFloorY + c.oy - grooveBounce * 0.72;
        drawSprite(ctx, assets.getEggy(c.id, 'pose'), bx, by, 62, 62, {
          scaleX: spinActive ? Math.max(0.28, Math.abs(spinScaleX)) : 1,
          rot: bodySway * 0.85,
          shadow: true,
        });
        if (!spinActive || spinScaleX > 0.15) {
          drawGentlemanWear(ctx, bx, by - 1, 0.58, styleIdx === 2, '#FDE047');
        }
      }
    }

    // Stage 2+ (or preview peek on ready): Co-Star `惊魂小丑` Counter-Stepping Partner!
    if (currentStage >= 2 || phase === 'ready') {
      const clownTargetX = cx + 68 - dancerXOffset * 0.72;
      const jy = stageFloorY - 48 - grooveBounce * 0.84;
      drawSprite(ctx, assets.getHunter('clown'), clownTargetX, jy, 80, 88, {
        scaleX: spinActive ? Math.max(0.3, Math.abs(spinScaleX)) : 1,
        rot: -bodySway * 0.85,
        alpha: phase === 'ready' ? 0.9 : 1,
        shadow: true,
      });
      drawSingleRose(ctx, clownTargetX + (25 + armSpread * 14), jy + 5, -bodySway + 0.28, 0.88);
    }

    // Golden Dash Afterimages behind Gentleman `蛋小黄`
    for (let i = 0; i < afterimages.length; i++) {
      const af = afterimages[i];
      drawSprite(ctx, assets.getEggy('yellow', 'pose'), af.x, af.y, 92, 92, {
        rot: af.lean,
        alpha: (af.life / 0.22) * 0.34,
      });
    }

    // Center / Lane-Dashing Hero: Gentleman `蛋小黄`!
    const heroX = cx + dancerXOffset;
    const heroY = stageFloorY - 36 - grooveBounce;
    const heroPose = slipTimer > 0.48 ? 'sit' : 'pose';
    const effScaleX = spinActive
      ? (Math.abs(spinScaleX) < 0.32 ? (spinScaleX >= 0 ? 0.32 : -0.32) : spinScaleX)
      : 1;

    // Floor spotlight halo directly beneath `蛋小黄` tracking his Left/Center/Right dance steps!
    const activeCol = LANES[dancerLane].color;
    ctx.save();
    ctx.fillStyle = activeCol;
    ctx.globalAlpha = 0.22 + beatPulse * 0.14;
    ctx.beginPath();
    ctx.ellipse(heroX, stageFloorY + 4, 42, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    drawSprite(ctx, assets.getEggy('yellow', heroPose), heroX, heroY, 94, 94, {
      scaleX: Math.abs(effScaleX),
      scaleY: 1 + Math.sin(Math.min(1, stepHop) * Math.PI) * 0.07,
      rot: bodySway,
      shadow: true,
    });

    if (!spinActive || Math.cos(spinAngle) > -0.25) {
      drawGentlemanWear(
        ctx,
        heroX + bodySway * 15,
        heroY - 2,
        0.90,
        styleIdx === 2,
        styleIdx === 1 ? '#0284C7' : '#E11D48',
      );
    }
    drawDancerProps(ctx, heroX, heroY, armSpread, bodySway, 0.94, spinActive);
  }

  function drawNoteBrick(ctx, x, y, laneW, scale, lane, kind, inPerfectZone, tagText = '') {
    const laneCfg = LANES[lane];
    const isGold = kind === 'gold';
    const isSpinHead = kind === 'spin';
    const bw = laneW * (isGold ? 0.88 : 0.83);
    const bh = clamp((isGold ? 32 : 27) * scale, 11, 35);
    const r = Math.min(10, bh * 0.42);
    const bx = x - bw * 0.5;
    const by = y - bh * 0.5;

    ctx.save();

    // Outer radiant halo when entering PERFECT window or Gold/Spin accent!
    if (inPerfectZone || isGold || isSpinHead) {
      ctx.fillStyle = isGold
        ? 'rgba(253, 224, 71, 0.34)'
        : (isSpinHead ? 'rgba(251, 113, 133, 0.34)' : 'rgba(255, 255, 255, 0.30)');
      roundRectPath(ctx, bx - 4, by - 4, bw + 8, bh + 10, r + 4);
      ctx.fill();
    }

    // 3D Bottom Bevel Lip
    ctx.fillStyle = isGold ? '#92400E' : (isSpinHead ? '#9F1239' : laneCfg.dark);
    roundRectPath(ctx, bx, by + 3.5 * scale, bw, bh, r);
    ctx.fill();

    // Main Glossy Note Body
    const bodyGrad = ctx.createLinearGradient(bx, by, bx, by + bh);
    if (isGold) {
      bodyGrad.addColorStop(0, '#FFFBEB');
      bodyGrad.addColorStop(0.38, '#FDE047');
      bodyGrad.addColorStop(1, '#F59E0B');
    } else if (isSpinHead) {
      bodyGrad.addColorStop(0, '#FFE4E6');
      bodyGrad.addColorStop(0.45, '#FB7185');
      bodyGrad.addColorStop(1, '#E11D48');
    } else {
      bodyGrad.addColorStop(0, laneCfg.bright);
      bodyGrad.addColorStop(0.42, laneCfg.color);
      bodyGrad.addColorStop(1, laneCfg.color);
    }
    ctx.fillStyle = bodyGrad;
    roundRectPath(ctx, bx, by, bw, bh, r);
    ctx.fill();

    // Top Specular Glass Strip
    ctx.fillStyle = 'rgba(255, 255, 255, 0.56)';
    roundRectPath(ctx, bx + 4, by + 2, Math.max(8, bw - 8), Math.max(3, bh * 0.32), r * 0.6);
    ctx.fill();

    // Crisp Neon / White-Gold Rim
    ctx.strokeStyle = inPerfectZone ? '#FFFFFF' : (isGold ? '#FEF08A' : '#FFFBEB');
    ctx.lineWidth = inPerfectZone || isGold ? 2.5 : 1.7;
    roundRectPath(ctx, bx, by, bw, bh, r);
    ctx.stroke();

    // Center Emblem (`★` for Gold, `🌹` / `↻` for Spin, `♪` for Tap)
    if (scale >= 0.46) {
      if (isGold) {
        drawStarIcon(ctx, x, y + 0.5, Math.max(5.5, 10.5 * scale), Math.max(2.6, 4.8 * scale), '#78350F');
      } else {
        ctx.fillStyle = isSpinHead ? '#FFFBEB' : '#0F172A';
        ctx.font = `900 ${Math.max(10, Math.round(14.5 * scale))}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(isSpinHead ? '🌹' : '♪', x, y + 0.5);
      }
    }

    // Optional Micro-Tag above key tutorial notes (e.g. first Spin ribbon `按住连击` or Gold `暴击!`)
    if (tagText && scale >= 0.56) {
      drawBadge(ctx, x, by - 13, tagText, {
        bg: isSpinHead ? 'rgba(190, 24, 93, 0.94)' : 'rgba(120, 53, 15, 0.94)',
        color: '#FEF08A',
        border: '#FDE047',
        fontSize: 11.5,
        h: 21,
        padX: 8,
      });
    }

    ctx.restore();
  }

  function drawHoldRibbon(ctx, m, lane, pHead, pTail, isActivelyHeld) {
    const { cx, stageHorizonY, hitLineY, topW, botW } = m;
    const spanY = hitLineY - stageHorizonY;
    const yHead = stageHorizonY + pHead * spanY;
    const yTail = stageHorizonY + pTail * spanY;
    if (yHead <= yTail + 2) return;

    const wAtHead = ((topW + pHead * (botW - topW)) / 3) * 0.56;
    const wAtTail = ((topW + pTail * (botW - topW)) / 3) * 0.56;
    const xHead = laneCenterXAt(pHead, lane, cx, topW, botW);
    const xTail = laneCenterXAt(pTail, lane, cx, topW, botW);

    ctx.save();

    // Glowing Rose-Gold Perspective Trapezoid Ribbon Strip
    const ribGrad = ctx.createLinearGradient(0, yTail, 0, yHead);
    ribGrad.addColorStop(0, 'rgba(244, 63, 94, 0.48)');
    ribGrad.addColorStop(0.55, isActivelyHeld ? 'rgba(251, 113, 133, 0.88)' : 'rgba(244, 63, 94, 0.72)');
    ribGrad.addColorStop(1, 'rgba(253, 224, 71, 0.92)');

    ctx.fillStyle = ribGrad;
    ctx.beginPath();
    ctx.moveTo(xTail - wAtTail * 0.5, yTail);
    ctx.lineTo(xTail + wAtTail * 0.5, yTail);
    ctx.lineTo(xHead + wAtHead * 0.5, yHead);
    ctx.lineTo(xHead - wAtHead * 0.5, yHead);
    ctx.closePath();
    ctx.fill();

    // Golden edges + central energy spine
    ctx.strokeStyle = isActivelyHeld ? '#FFFBEB' : '#FDE047';
    ctx.lineWidth = isActivelyHeld ? 2.8 : 2.0;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 251, 235, 0.75)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(xTail, yTail + 3);
    ctx.lineTo(xHead, yHead - 3);
    ctx.stroke();

    // Animated downward flow chevrons inside the hold ribbon
    const steps = 4;
    const flowShift = ((phase === 'playing' ? songTime : idleT) * 3.5) % 1;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.62)';
    ctx.lineWidth = 1.8;
    for (let s = 0; s < steps; s++) {
      const f = (s + flowShift) / steps;
      const py = yTail + f * (yHead - yTail);
      if (py < yTail + 8 || py > yHead - 10) continue;
      const px = xTail + f * (xHead - xTail);
      const pw = (wAtTail + f * (wAtHead - wAtTail)) * 0.28;
      ctx.beginPath();
      ctx.moveTo(px - pw, py - 4);
      ctx.lineTo(px, py + 2);
      ctx.lineTo(px + pw, py - 4);
      ctx.stroke();
    }

    // Rounded Golden Tail Release Cap
    const tailH = clamp(12 * (0.42 + pTail * 0.58), 6, 14);
    ctx.fillStyle = '#FDE047';
    roundRectPath(ctx, xTail - wAtTail * 0.56, yTail - tailH * 0.5, wAtTail * 1.12, tailH, tailH * 0.5);
    ctx.fill();
    ctx.strokeStyle = '#FFFBEB';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.restore();
  }

  function drawHighwayAndNotes(ctx, w, m) {
    const { cx, stageHorizonY, hitLineY, topW, botW, laneBotW } = m;
    const spanY = hitLineY - stageHorizonY;
    const botExtY = hitLineY + 26;
    const pExt = (botExtY - stageHorizonY) / spanY;
    const extW = topW + pExt * (botW - topW);
    const clockT = phase === 'playing' ? songTime : idleT;
    const beatFloat = clockT / ELEGANCE_BEAT_SEC;
    const beatPulse = Math.abs(Math.sin(beatFloat * Math.PI));
    const isFever = combo >= 15;

    ctx.save();

    // 1. High-Contrast Dark Velvet-Glass 3-Lane Highway Bed
    const bedGrad = ctx.createLinearGradient(0, stageHorizonY, 0, botExtY);
    bedGrad.addColorStop(0, 'rgba(6, 10, 26, 0.88)');
    bedGrad.addColorStop(0.75, 'rgba(10, 15, 38, 0.95)');
    bedGrad.addColorStop(1, 'rgba(15, 23, 52, 0.97)');
    ctx.fillStyle = bedGrad;
    ctx.beginPath();
    ctx.moveTo(cx - topW * 0.5, stageHorizonY);
    ctx.lineTo(cx + topW * 0.5, stageHorizonY);
    ctx.lineTo(cx + extW * 0.5, botExtY);
    ctx.lineTo(cx - extW * 0.5, botExtY);
    ctx.closePath();
    ctx.fill();

    // Subtle tinted lane floor stripes
    for (let lane = 0; lane < 3; lane++) {
      const tx0 = cx - topW * 0.5 + (topW / 3) * lane;
      const tx1 = tx0 + topW / 3;
      const bx0 = cx - extW * 0.5 + (extW / 3) * lane;
      const bx1 = bx0 + extW / 3;
      ctx.fillStyle = LANES[lane].color;
      ctx.globalAlpha = lane === 1 ? 0.055 : 0.038;
      ctx.beginPath();
      ctx.moveTo(tx0, stageHorizonY);
      ctx.lineTo(tx1, stageHorizonY);
      ctx.lineTo(bx1, botExtY);
      ctx.lineTo(bx0, botExtY);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 2. Scrolling 116-BPM Perspective Beat-Grid Lines (visual tempo flow!)
    const firstGridBeat = Math.floor(beatFloat);
    for (let gb = firstGridBeat; gb <= firstGridBeat + 3; gb++) {
      const tBeat = gb * ELEGANCE_BEAT_SEC;
      const timeUntil = tBeat - clockT;
      if (timeUntil < -0.08 || timeUntil > APPROACH_SEC) continue;
      const u = 1 - timeUntil / APPROACH_SEC;
      const p = projectProgress(u);
      const gy = stageHorizonY + p * spanY;
      const gw = topW + p * (botW - topW);
      const isBarDownbeat = gb % 4 === 0;
      ctx.strokeStyle = isBarDownbeat
        ? 'rgba(253, 224, 71, 0.28)'
        : 'rgba(148, 163, 184, 0.14)';
      ctx.lineWidth = isBarDownbeat ? 1.8 : 1.0;
      ctx.beginPath();
      ctx.moveTo(cx - gw * 0.5, gy);
      ctx.lineTo(cx + gw * 0.5, gy);
      ctx.stroke();
    }

    // 3. Towering Translucent Neon Laser Key-Beams on Pressed Lanes!
    const readyDemoCycle = (idleT * (ELEGANCE_BPM / 60));
    const readyActiveLane = Math.floor(readyDemoCycle) % 3;
    const readyBeatFrac = readyDemoCycle % 1;
    for (let lane = 0; lane < 3; lane++) {
      let beamAlpha = laneFlash[lane];
      if (phase === 'ready' && lane === readyActiveLane && readyBeatFrac < 0.26) {
        beamAlpha = Math.max(beamAlpha, (1 - readyBeatFrac / 0.26) * 0.72);
      }
      if (beamAlpha <= 0.01) continue;

      const tx0 = cx - topW * 0.5 + (topW / 3) * lane;
      const tx1 = tx0 + topW / 3;
      const bx0 = cx - botW * 0.5 + laneBotW * lane;
      const bx1 = bx0 + laneBotW;
      const beamGrad = ctx.createLinearGradient(0, hitLineY, 0, stageHorizonY);
      beamGrad.addColorStop(0, LANES[lane].color);
      beamGrad.addColorStop(0.55, LANES[lane].glow);
      beamGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.save();
      ctx.globalAlpha = beamAlpha * 0.48;
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(tx0, stageHorizonY);
      ctx.lineTo(tx1, stageHorizonY);
      ctx.lineTo(bx1, hitLineY + 6);
      ctx.lineTo(bx0, hitLineY + 6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 4. Outer Fever / Neon Borders & Inner Lane Divider Rails
    for (let rail = 0; rail <= 3; rail++) {
      const tx = cx - topW * 0.5 + (topW / 3) * rail;
      const bx = cx - extW * 0.5 + (extW / 3) * rail;
      const isOuter = rail === 0 || rail === 3;
      ctx.strokeStyle = isOuter
        ? (isFever ? '#FDE047' : 'rgba(56, 189, 248, 0.85)')
        : 'rgba(226, 232, 240, 0.30)';
      ctx.lineWidth = isOuter ? (isFever ? 3.4 : 2.6) : 1.5;
      ctx.beginPath();
      ctx.moveTo(tx, stageHorizonY);
      ctx.lineTo(bx, botExtY);
      ctx.stroke();
    }

    // Glowing Horizontal Judgment Hit-Line Bar at hitLineY
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.65)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(cx - botW * 0.5 - 4, hitLineY);
    ctx.lineTo(cx + botW * 0.5 + 4, hitLineY);
    ctx.stroke();

    // Determine which lanes currently have a live note inside PERFECT sweet-spot (resonates receptor!)
    const laneSweetSpot = [false, false, false];
    if (phase === 'playing') {
      for (let i = 0; i < ELEGANCE_BEATMAP.length; i++) {
        const st = noteStates[i];
        if (st === 2 || st === 3) continue;
        const n = ELEGANCE_BEATMAP[i];
        if (st === 1 || Math.abs(n.time - songTime) <= PERFECT_WIN) {
          laneSweetSpot[n.lane] = true;
        }
        if (n.time - songTime > APPROACH_SEC) break;
      }
    }

    // 5. 3 Big Glowing Pill/Circular Judgment Receptor Pads on hitLineY!
    for (let lane = 0; lane < 3; lane++) {
      const cfg = LANES[lane];
      const padX = cx + (lane - 1) * laneBotW;
      const sp = padSpring[lane];
      // Spring curve: frame-1 squash 0.84 -> overshoot 1.14 -> settle 1.0
      const springScale = sp > 0
        ? (sp > 0.65 ? 0.84 + (1 - sp) * 0.85 : 1.0 + Math.sin((sp / 0.65) * Math.PI) * 0.14)
        : (1 + beatPulse * 0.025);

      const padW = laneBotW * 0.86;
      const padH = 36;
      const isHot = laneSweetSpot[lane] || laneFlash[lane] > 0.35
        || (phase === 'ready' && lane === readyActiveLane && readyBeatFrac < 0.24);

      ctx.save();
      ctx.translate(padX, hitLineY);
      ctx.scale(springScale, springScale);

      // Outer beat-pulsing neon glow
      ctx.fillStyle = cfg.glow;
      ctx.globalAlpha = isHot ? 0.72 : (0.24 + beatPulse * 0.16);
      roundRectPath(ctx, -padW * 0.5 - 4, -padH * 0.5 - 4, padW + 8, padH + 8, 22);
      ctx.fill();
      ctx.globalAlpha = 1;

      // Dark metallic receptor housing
      ctx.fillStyle = isHot ? 'rgba(30, 41, 59, 0.96)' : 'rgba(11, 17, 36, 0.94)';
      roundRectPath(ctx, -padW * 0.5, -padH * 0.5, padW, padH, 18);
      ctx.fill();

      // Bold Lane-Colored Outer Ring
      ctx.strokeStyle = isHot ? '#FFFFFF' : cfg.color;
      ctx.lineWidth = isHot ? 3.4 : 2.6;
      ctx.stroke();

      // Crisp Inner Target Ring
      ctx.strokeStyle = cfg.color;
      ctx.globalAlpha = isHot ? 0.95 : 0.58;
      ctx.lineWidth = 1.5;
      roundRectPath(ctx, -padW * 0.5 + 5, -padH * 0.5 + 5, padW - 10, padH - 10, 13);
      ctx.stroke();
      ctx.globalAlpha = 1;

      // Crisp Receptor Label (`◀ 左踏步`, `★ 中旋舞`, `右踏步 ▶`)
      ctx.fillStyle = isHot ? '#FFFBEB' : cfg.bright;
      ctx.font = '900 12.5px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const txt = lane === 0
        ? `${cfg.shortIcon} ${cfg.label}`
        : (lane === 2 ? `${cfg.label} ${cfg.shortIcon}` : `↻ ${cfg.label}`);
      ctx.fillText(txt, 0, 0.5);

      ctx.restore();
    }

    // 6. Frame-1 Ready Screen: 3 Live Preview Notes Posed & Gliding Across Lanes 0, 1, 2 + Tapping 👆 Hand!
    if (phase === 'ready') {
      const demoSpecs = [
        { lane: 0, kind: 'tap', offset: 0 },
        { lane: 1, kind: 'gold', offset: 1 },
        { lane: 2, kind: 'tap', offset: 2 },
      ];
      // Sort far-to-near so nearer bricks render cleanly on top
      const rendered = demoSpecs.map((d) => {
        const u = ((readyDemoCycle + (3 - d.offset)) % 3) / 3;
        return { ...d, u, p: projectProgress(u) };
      }).sort((a, b) => a.p - b.p);

      for (let k = 0; k < rendered.length; k++) {
        const item = rendered[k];
        const ny = stageHorizonY + item.p * spanY;
        const curW = topW + item.p * (botW - topW);
        const nx = cx + (item.lane - 1) * (curW / 3);
        const scale = curW / botW;
        drawNoteBrick(
          ctx,
          nx,
          ny,
          curW / 3,
          scale,
          item.lane,
          item.kind,
          item.u > 0.88,
          item.kind === 'gold' ? '重拍暴击' : '',
        );
      }

      // Animated Hit Shockwave + Tapping 👆 Hand right on the currently landing bottom receptor pad!
      const tapPadX = cx + (readyActiveLane - 1) * laneBotW;
      if (readyBeatFrac < 0.35) {
        const rp = readyBeatFrac / 0.35;
        ctx.strokeStyle = LANES[readyActiveLane].color;
        ctx.globalAlpha = (1 - rp) * 0.9;
        ctx.lineWidth = 3.2 - rp * 1.6;
        roundRectPath(
          ctx,
          tapPadX - laneBotW * (0.43 + rp * 0.16),
          hitLineY - 18 - rp * 10,
          laneBotW * (0.86 + rp * 0.32),
          36 + rp * 20,
          20,
        );
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      const tapDip = readyBeatFrac < 0.25 ? (1 - readyBeatFrac / 0.25) * 10 : 0;
      ctx.font = '900 29px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('👆', tapPadX + 18, hitLineY + 14 - tapDip);

      ctx.restore();
      return;
    }

    // 7. Live Falling 3-Lane Notes & Rose-Gold Hold Ribbons (Painter's Order: Far -> Near!)
    const drawList = [];
    for (let i = 0; i < ELEGANCE_BEATMAP.length; i++) {
      const st = noteStates[i];
      if (st === 2 || st === 3) continue;
      const n = ELEGANCE_BEATMAP[i];
      const timeUntilHead = n.time - songTime;
      if (timeUntilHead > APPROACH_SEC) break;

      if (n.type === 'spin') {
        const timeUntilTail = (n.time + n.dur) - songTime;
        if (timeUntilTail < -0.05) continue;
        const uHead = st === 1 ? 1.0 : clamp(1 - timeUntilHead / APPROACH_SEC, 0, 1.22);
        const uTail = clamp(1 - timeUntilTail / APPROACH_SEC, 0, 1.05);
        drawList.push({
          idx: i,
          note: n,
          state: st,
          uHead,
          pHead: st === 1 ? 1.0 : projectProgress(uHead),
          pTail: projectProgress(uTail),
          inPerfect: st === 1 || Math.abs(timeUntilHead) <= PERFECT_WIN,
        });
      } else if (timeUntilHead >= -GREAT_WIN) {
        const u = clamp(1 - timeUntilHead / APPROACH_SEC, 0, 1.22);
        drawList.push({
          idx: i,
          note: n,
          state: st,
          uHead: u,
          pHead: projectProgress(u),
          pTail: 0,
          inPerfect: Math.abs(timeUntilHead) <= PERFECT_WIN,
        });
      }
    }

    // Draw hold ribbons first, then note head bricks from horizon down to hitLineY
    for (let k = 0; k < drawList.length; k++) {
      const d = drawList[k];
      if (d.note.type === 'spin') {
        drawHoldRibbon(ctx, m, d.note.lane, d.pHead, d.pTail, d.state === 1);
      }
    }

    for (let k = 0; k < drawList.length; k++) {
      const d = drawList[k];
      const { note, pHead, inPerfect, state: st, idx } = d;
      const ny = stageHorizonY + pHead * spanY;
      const curW = topW + pHead * (botW - topW);
      const nx = cx + (note.lane - 1) * (curW / 3);
      const scale = curW / botW;

      let microTag = '';
      if (note.type === 'spin' && st === 0 && idx === FIRST_SPIN_IDX) {
        microTag = '🌹 按住连击';
      } else if (idx === FINAL_NOTE_IDX) {
        microTag = '🎩 终极谢幕';
      }

      drawNoteBrick(ctx, nx, ny, curW / 3, scale, note.lane, note.type, inPerfect, microTag);

      // Active Hold Spinning Halo around the locked Receptor Pad!
      if (st === 1 && note.type === 'spin') {
        ctx.save();
        ctx.translate(nx, hitLineY);
        ctx.rotate(spinAngle * 1.4);
        ctx.strokeStyle = '#FDE047';
        ctx.lineWidth = 3.2;
        ctx.setLineDash([10, 7]);
        ctx.beginPath();
        ctx.arc(0, 0, 29, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
    }

    ctx.restore();
  }

  function drawPetalsLayer(ctx) {
    for (let i = 0; i < petals.length; i++) {
      const p = petals[i];
      ctx.save();
      ctx.globalAlpha = Math.min(1, p.life * 1.7);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.col;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size, p.size * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawHudAndControls(ctx, w, m) {
    const { safe, cx, stageHorizonY } = m;
    const topY = safe.top + 19;

    // Row 1: Score Badge (Left) + Stage / Fever Combo Badge (Center) + Sound Button (Right)
    drawBadge(ctx, safe.left + 62, topY, `🎵 ${score.toLocaleString()}`, {
      bg: 'rgba(15, 23, 42, 0.88)',
      color: '#FDE047',
      border: '#FDE047',
      fontSize: 14,
      h: 29,
      padX: 10,
    });

    const isFever = combo >= 15;
    const centerTag = combo >= 3
      ? `${isFever ? '👑 FEVER' : '🔥'} ${combo} 连击 · ×${(1 + (currentStage - 1) * 0.25).toFixed(2)}`
      : STAGE_THEMES[currentStage].name;
    ctx.save();
    const cScale = 1 + comboPop * 0.10;
    ctx.translate(cx + 14, topY);
    ctx.scale(cScale, cScale);
    drawBadge(ctx, 0, 0, centerTag, {
      bg: isFever ? 'rgba(180, 83, 9, 0.92)' : (combo >= 6 ? 'rgba(190, 24, 93, 0.88)' : 'rgba(15, 23, 42, 0.84)'),
      color: '#FFFBEB',
      border: combo >= 6 ? '#FDE047' : 'rgba(255, 255, 255, 0.28)',
      fontSize: 12.2,
      h: 29,
      padX: 10,
    });
    ctx.restore();

    soundRect = drawSoundButton(ctx, safe.right - 22, topY, audio.muted);

    // Slim Song Progress Bar with 4-Act Markers right below Row 1
    if (phase === 'playing') {
      const barW = Math.min(safe.width - 16, 346);
      const barX = (w - barW) * 0.5;
      const barY = safe.top + 39;
      const prog = clamp(songTime / ELEGANCE_DURATION, 0, 1);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
      roundRectPath(ctx, barX, barY, barW, 4.5, 2.25);
      ctx.fill();

      ctx.fillStyle = currentStage === 4 ? '#FDE047' : '#FB7185';
      roundRectPath(ctx, barX, barY, Math.max(6, barW * prog), 4.5, 2.25);
      ctx.fill();
    }

    // Crisp Judgment Callout at Top-Stage (NEVER obscures the 3-Lane Rhythm Highway!)
    if (judgeCallout.timer > 0 && phase === 'playing') {
      const jy = Math.min(stageHorizonY - 122, safe.top + 66) - (1 - judgeCallout.pop) * 5;
      const sc = 1 + Math.sin(judgeCallout.pop * Math.PI) * 0.15;
      ctx.save();
      ctx.globalAlpha = Math.min(1, judgeCallout.timer * 3.4);
      ctx.translate(cx, jy);
      ctx.scale(sc, sc);
      ctx.font = `900 ${judgeCallout.size}px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 6;
      ctx.strokeStyle = 'rgba(9, 13, 34, 0.94)';
      ctx.strokeText(judgeCallout.text, 0, 0, w - 28);
      ctx.fillStyle = judgeCallout.color;
      ctx.fillText(judgeCallout.text, 0, 0, w - 28);
      if (judgeCallout.sub) {
        ctx.font = '800 12.5px "PingFang SC", system-ui, sans-serif';
        ctx.strokeText(judgeCallout.sub, 0, 21, w - 40);
        ctx.fillStyle = '#FFFBEB';
        ctx.fillText(judgeCallout.sub, 0, 21, w - 40);
      }
      ctx.restore();
    }

    // Frame-1 Crystal-Clear Instruction Badge on Ready Screen!
    if (phase === 'ready') {
      const beatPulse = Math.abs(Math.sin((idleT * (ELEGANCE_BPM / 60)) * Math.PI));
      const sc = 1 + beatPulse * 0.036;
      ctx.save();
      ctx.translate(cx, stageHorizonY + 22);
      ctx.scale(sc, sc);
      drawBadge(ctx, 0, 0, '👆 音符落到底部按键时点击 · 点任意处开秀', {
        bg: 'rgba(15, 23, 42, 0.94)',
        color: '#FEF08A',
        border: '#FDE047',
        fontSize: 13.5,
        h: 32,
        padX: 14,
      });
      ctx.restore();
    } else if (spinActive) {
      drawBadge(ctx, cx, stageHorizonY + 20, '🌹 按住别松 · 玫瑰连击喷泉!', {
        bg: 'rgba(190, 24, 93, 0.92)',
        color: '#FEF08A',
        border: '#FDE047',
        fontSize: 13,
        h: 27,
        padX: 13,
      });
    }

    // Bottom 3 Compact Swagger Prop Pills ("小选项" docked cleanly below receptor pads at safe.bottom - 24, h = 28)
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < STYLE_OPTIONS.length; i++) {
      const opt = STYLE_OPTIONS[i];
      const r = styleRects[i];
      const active = styleIdx === i;

      ctx.fillStyle = active ? 'rgba(253, 224, 71, 0.95)' : 'rgba(15, 23, 42, 0.86)';
      roundRectPath(ctx, r.x, r.y, r.w, r.h, 14);
      ctx.fill();

      ctx.strokeStyle = active ? '#FFFBEB' : 'rgba(255, 255, 255, 0.24)';
      ctx.lineWidth = active ? 2.0 : 1.2;
      ctx.stroke();

      ctx.fillStyle = active ? '#1E1B4B' : '#E2E8F0';
      ctx.font = `${active ? '900' : '700'} 11.5px "PingFang SC", system-ui, sans-serif`;
      ctx.fillText(opt.label, r.x + r.w * 0.5, r.y + r.h * 0.5 + 0.5, r.w - 8);
    }
    ctx.restore();
  }

  function draw(ctx, w, h) {
    if (!layoutReady) layout(w, h);
    const m = getHighwayMetrics();

    ctx.save();
    juice.applyShake(ctx, w, h);
    drawUpperDanceStage(ctx, w, h, m);
    drawHighwayAndNotes(ctx, w, m);
    drawPetalsLayer(ctx);
    juice.draw(ctx);
    ctx.restore();

    if (stageFlash > 0.01) {
      ctx.fillStyle = `rgba(255, 251, 235, ${stageFlash * 0.20})`;
      ctx.fillRect(0, 0, w, h);
    }

    drawHudAndControls(ctx, w, m);

    if (phase === 'result') {
      const end = computeEnding();
      const res = drawResultCard(ctx, w, h, {
        title: end.title,
        scoreText: `${score.toLocaleString()} 分`,
        badge: end.badge,
        subtitle: end.subtitle,
        img: end.img,
        accent: end.accent,
        btnLabel: '再跳一曲优雅三轨秀!',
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
    stopBgmPlayback(false);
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
