import { drawPillButton, roundRectPath, hitRect } from '../../shared/canvas-ui.js';
import {
  BLESSINGS,
  loadCollection,
  saveCollection,
  getBlessingById,
  computeBeatPercent,
  formatSerial,
  drawBlessing,
  drawBlessingOutcome,
  drawCollapsedFortuneRibbon,
  drawBlessingGalleryModal,
  hitTestGalleryModal,
} from './blessings.js';
import {
  ensureCalligraphyFont,
  isCalligraphyFontReady,
  onCalligraphyFontReady,
  getSkyStyleMeta,
  getNextSkyStyleId,
  getNextSkyFontId,
  extractSingleChar,
  pickRandomSkyWord,
  pickDefaultWordForBlessing,
  getSkySanctuaryRect,
  bakeSkyWordSprite,
  drawSkyWordLayer,
  createSkyWordModal,
} from './sky-word.js';

const STORAGE_KEY = 'onetap_heaven_gate_v2';

// Exact 9:16 video reference dimensions & calibrated landmarks from sky_idle.webp (720x1280)
const REF_W = 720;
const REF_H = 1280;
const STAR_NX = 0.5001;
const STAR_NY = 0.2892;
const SWORD_PIVOT_NY = 0.616;

// Fast sword oscillation & razor single-point threshold ("只有一个点，剑晃动比较快，比较难一击命中")
const BASE_SWING_OMEGA = 4.10;
const HIT_THRESHOLD = 0.064;
const ZONE_BARRIER_MAX = 0.20;
const ZONE_THUNDER_MAX = 0.46;
const ZONE_CRESCENT_MAX = 0.76;

const OPEN_VIDEO_DURATION = 19.625;

// Single-GPU-page (<=1024px, 4MB VRAM!) HD true-RGBA WebP VFX sprite sheets (5x4 = 20 frames each!)
const VFX_SHEETS = {
  resonance: { cols: 5, rows: 4, count: 20, tw: 200, th: 200 },
  barrier: { cols: 5, rows: 4, count: 20, tw: 200, th: 234 },
  thunder: { cols: 5, rows: 4, count: 20, tw: 200, th: 238 },
  crescent: { cols: 5, rows: 4, count: 20, tw: 200, th: 234 },
};

// 19 unique full-HD real-CGI ONE-HANDED glowing sword frames (1280x1280, 256x320 tiles, #162 golden blade at center 0°)
// Each tuple: [angleRad, hiltNormX, hiltNormY, tipNormX, tipNormY] in 720x1280 video space
const SWING_SHEET = {
  cropX: 180, cropY: 530, cropW: 420, cropH: 525,
  tileW: 256, tileH: 320, cols: 5, rows: 4, count: 19,
  frames: [
    [-0.7679, 0.5625, 0.6328, 0.4429, 0.5631],
    [-0.6894, 0.5500, 0.6227, 0.4546, 0.5576],
    [-0.5934, 0.5653, 0.6312, 0.4705, 0.5522],
    [-0.5149, 0.5681, 0.6320, 0.4832, 0.5477],
    [-0.4363, 0.5681, 0.6312, 0.4953, 0.5435],
    [-0.3403, 0.5667, 0.6273, 0.5129, 0.5419],
    [-0.2618, 0.5722, 0.6344, 0.5269, 0.5393],
    [-0.1745, 0.5750, 0.6344, 0.5446, 0.5374],
    [-0.0873, 0.5736, 0.6227, 0.5603, 0.5370],
    [ 0.0000, 0.5750, 0.6352, 0.5672, 0.5353],
    [ 0.1484, 0.5681, 0.6352, 0.5956, 0.5316],
    [ 0.1658, 0.5694, 0.6336, 0.5997, 0.5319],
    [ 0.2443, 0.5736, 0.6273, 0.6146, 0.5349],
    [ 0.3403, 0.5708, 0.6352, 0.6330, 0.5365],
    [ 0.4363, 0.5764, 0.6312, 0.6503, 0.5420],
    [ 0.5061, 0.5764, 0.6320, 0.6612, 0.5459],
    [ 0.5847, 0.5833, 0.6289, 0.6738, 0.5520],
    [ 0.6807, 0.5819, 0.6344, 0.6903, 0.5591],
    [ 0.7679, 0.5819, 0.6352, 0.7035, 0.5643],
  ],
};

function clamp(v, lo, hi) {
  return v < lo ? lo : (v > hi ? hi : v);
}
function lerp(a, b, t) {
  return a + (b - a) * t;
}
function easeOutCubic(t) {
  const k = 1 - clamp(t, 0, 1);
  return 1 - k * k * k;
}

function loadDecodedImage(src, onReady, makeBitmap = false) {
  const img = new Image();
  img.decoding = 'async';
  img.src = src;
  const finish = () => {
    const done = () => { if (onReady) onReady(img); };
    const afterDecode = () => {
      if (makeBitmap && typeof createImageBitmap === 'function' && img.naturalWidth > 0) {
        createImageBitmap(img).then((bmp) => {
          img._bitmap = bmp;
        }).catch(() => {}).finally(done);
      } else {
        done();
      }
    };
    if (typeof img.decode === 'function') {
      img.decode().catch(() => {}).finally(afterDecode);
    } else {
      afterDecode();
    }
  };
  if (img.complete && img.naturalWidth > 0) finish();
  else {
    img.onload = finish;
    img.onerror = () => { if (onReady) onReady(img); };
  }
  return img;
}

// Pre-bake tiny 64x64 offscreen radial glow sprites ONCE (eliminates ALL per-frame CanvasGradient & shadowBlur!)
function makeGlowSprite(stops, size = 64) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const gctx = c.getContext('2d');
  if (!gctx) return null;
  const half = size * 0.5;
  const g = gctx.createRadialGradient(half, half, 0.5, half, half, half);
  for (let i = 0; i < stops.length; i++) {
    g.addColorStop(stops[i][0], stops[i][1]);
  }
  gctx.fillStyle = g;
  gctx.fillRect(0, 0, size, size);
  return c;
}

function makeVerticalStrip(stops, h = 128) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = h;
  const gctx = c.getContext('2d');
  if (!gctx) return null;
  const g = gctx.createLinearGradient(0, 0, 0, h);
  for (let i = 0; i < stops.length; i++) {
    g.addColorStop(stops[i][0], stops[i][1]);
  }
  gctx.fillStyle = g;
  gctx.fillRect(0, 0, 4, h);
  return c;
}

function createAudioBank() {
  const sfxFiles = {
    sword_draw: './assets/sword_draw.mp3',
    sword_slash: './assets/sword_slash.mp3',
    gate_clang: './assets/gate_clang.mp3',
    cloud_cut: './assets/cloud_cut.mp3',
  };
  const allFiles = {
    ...sfxFiles,
    heaven_open_audio: './assets/heaven_open_audio.mp3',
  };
  let ctx = null;
  let unlocked = false;
  let sfxFetched = false;
  let sfxDecodedKickoff = false;
  const rawArrays = new Map();
  const fetching = new Map();
  const buffers = new Map();
  const decoding = new Map();
  const htmlFallback = new Map();
  let activeOpenSrc = null;

  function createCtxOnly() {
    if (!ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) ctx = new AC();
      } catch (_) {}
    }
    return ctx;
  }

  function ensureCtx() {
    const ac = createCtxOnly();
    if (ac && ac.state === 'suspended') {
      ac.resume().catch(() => {});
    }
    return ac;
  }

  function fetchRaw(key) {
    if (rawArrays.has(key) || buffers.has(key)) return Promise.resolve(rawArrays.get(key) || null);
    if (fetching.has(key)) return fetching.get(key);
    const url = allFiles[key];
    if (!url) return Promise.resolve(null);
    const p = fetch(url)
      .then((r) => (r.ok ? r.arrayBuffer() : null))
      .then((arr) => {
        if (arr) rawArrays.set(key, arr);
        return arr;
      })
      .catch(() => null)
      .finally(() => fetching.delete(key));
    fetching.set(key, p);
    return p;
  }

  function decodeOne(key, resumeNow = false) {
    if (buffers.has(key)) return Promise.resolve(buffers.get(key));
    if (decoding.has(key)) return decoding.get(key);
    const p = fetchRaw(key)
      .then((arr) => {
        if (!arr) return null;
        const ac = resumeNow ? ensureCtx() : createCtxOnly();
        if (!ac) return null;
        return ac.decodeAudioData(arr.slice(0));
      })
      .then((buf) => {
        if (buf) {
          buffers.set(key, buf);
          rawArrays.delete(key);
        }
        return buf || null;
      })
      .catch(() => null)
      .finally(() => decoding.delete(key));
    decoding.set(key, p);
    return p;
  }

  function prefetchSfxRaw() {
    if (sfxFetched) return;
    sfxFetched = true;
    // Create suspended AudioContext & decode tiny SFX (~85KB) during Stage 1 idle -> 0.2ms first-tap response!
    createCtxOnly();
    Object.keys(sfxFiles).forEach((k) => decodeOne(k, false));
  }

  function preload() {
    prefetchSfxRaw();
  }

  function preloadOpenAudio() {
    decodeOne('heaven_open_audio', false);
  }

  function unlock() {
    if (unlocked) {
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
      return;
    }
    unlocked = true;
    ensureCtx();
    if (!sfxFetched) {
      prefetchSfxRaw();
    } else if (!sfxDecodedKickoff) {
      sfxDecodedKickoff = true;
      Object.keys(sfxFiles).forEach((k) => {
        if (!buffers.has(k) && !decoding.has(k)) decodeOne(k, false);
      });
    }
  }

  function stopOpenAudio() {
    if (activeOpenSrc) {
      try { activeOpenSrc.stop(); } catch (_) {}
      activeOpenSrc = null;
    }
    const el = htmlFallback.get('heaven_open_audio');
    if (el) {
      try { el.pause(); el.currentTime = 0; } catch (_) {}
    }
  }

  function startBuffer(ac, key, buf, vol, rate) {
    try {
      if (key === 'heaven_open_audio') stopOpenAudio();
      const src = ac.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = rate;
      const g = ac.createGain();
      g.gain.value = vol;
      src.connect(g);
      g.connect(ac.destination);
      src.start(0);
      if (key === 'heaven_open_audio') {
        activeOpenSrc = src;
        src.onended = () => {
          if (activeOpenSrc === src) activeOpenSrc = null;
        };
      }
      return true;
    } catch (_) {
      return false;
    }
  }

  function play(key, vol = 0.88, rate = 1.0) {
    if (!unlocked) return;
    const ac = ensureCtx();
    const buf = buffers.get(key);
    if (ac && buf && startBuffer(ac, key, buf, vol, rate)) return;
    if (ac) {
      // Decode this single requested buffer asynchronously off-thread (never stall pointerdown with HTMLAudio!)
      decodeOne(key).then((decoded) => {
        if (decoded && ctx) startBuffer(ctx, key, decoded, vol, rate);
      });
      return;
    }
    try {
      let el = htmlFallback.get(key);
      if (!el) {
        el = new Audio(allFiles[key]);
        el.preload = 'auto';
        htmlFallback.set(key, el);
      }
      if (el.currentTime > 0.05) el.currentTime = 0;
      el.volume = clamp(vol, 0, 1);
      el.playbackRate = rate;
      el.play().catch(() => {});
    } catch (_) {}
  }

  function playInkSlash() {
    if (!unlocked) return;
    play('sword_slash', 0.56, 1.18);
    const ac = ensureCtx();
    if (!ac) return;
    try {
      const now = ac.currentTime;
      // 1. Deep resonant Chinese taiko/war-drum boom ("一笔震云海")
      const drumOsc = ac.createOscillator();
      const drumGain = ac.createGain();
      drumOsc.type = 'sine';
      drumOsc.frequency.setValueAtTime(108, now);
      drumOsc.frequency.exponentialRampToValueAtTime(38, now + 0.36);
      drumGain.gain.setValueAtTime(0.001, now);
      drumGain.gain.linearRampToValueAtTime(0.44, now + 0.012);
      drumGain.gain.exponentialRampToValueAtTime(0.001, now + 0.46);
      drumOsc.connect(drumGain);
      drumGain.connect(ac.destination);
      drumOsc.start(now);
      drumOsc.stop(now + 0.50);

      // 2. Brisk calligraphy brush-whip on Xuan paper air-whoosh
      const dur = 0.28;
      const sampleCount = Math.floor(ac.sampleRate * dur);
      const nBuf = ac.createBuffer(1, sampleCount, ac.sampleRate);
      const ch = nBuf.getChannelData(0);
      for (let i = 0; i < sampleCount; i++) {
        const t = i / sampleCount;
        ch[i] = (Math.random() * 2 - 1) * Math.sin(t * Math.PI) * Math.pow(1 - t, 0.8);
      }
      const nSrc = ac.createBufferSource();
      nSrc.buffer = nBuf;
      const bp = ac.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1900, now);
      bp.frequency.exponentialRampToValueAtTime(520, now + dur);
      bp.Q.value = 1.4;
      const nGain = ac.createGain();
      nGain.gain.setValueAtTime(0.24, now);
      nGain.gain.exponentialRampToValueAtTime(0.01, now + dur);
      nSrc.connect(bp);
      bp.connect(nGain);
      nGain.connect(ac.destination);
      nSrc.start(now);
    } catch (_) {}
  }

  return { preload, prefetchSfxRaw, preloadOpenAudio, unlock, play, playInkSlash, stopOpenAudio };
}

function loadStats() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    return {
      bestAttempts: Number.isFinite(raw.bestAttempts) ? raw.bestAttempts : null,
      totalOpens: Number.isFinite(raw.totalOpens) ? raw.totalOpens : 0,
      bestCun: Number.isFinite(raw.bestCun) ? raw.bestCun : null,
    };
  } catch (_) {
    return { bestAttempts: null, totalOpens: 0, bestCun: null };
  }
}

function saveStats(stats) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
  } catch (_) {}
}

export function createHeavenGateCore({ isFeed = false } = {}) {
  const audio = createAudioBank();
  const stats = loadStats();

  // Hardware-composited native DOM layers behind the transparent FX canvas (0.0ms bg/video Canvas blit!)
  const stageEl = typeof document !== 'undefined' ? document.getElementById('stage') : null;
  const bgEl = typeof document !== 'undefined' ? document.getElementById('bgLayer') : null;
  const vidEl = typeof document !== 'undefined' ? document.getElementById('vidLayer') : null;
  const useDomStage = !!(stageEl && bgEl && vidEl);

  // Pre-baked tiny glow sprites (zero per-frame gradient allocations, zero ctx.shadowBlur!)
  const sprGold = makeGlowSprite([
    [0, 'rgba(255, 255, 255, 0.95)'],
    [0.25, 'rgba(254, 240, 138, 0.78)'],
    [0.58, 'rgba(245, 158, 11, 0.28)'],
    [1, 'rgba(245, 158, 11, 0)'],
  ], 64);
  const sprCyan = makeGlowSprite([
    [0, 'rgba(240, 253, 250, 0.95)'],
    [0.32, 'rgba(153, 246, 228, 0.65)'],
    [0.68, 'rgba(45, 212, 191, 0.20)'],
    [1, 'rgba(45, 212, 191, 0)'],
  ], 64);
  const sprBlue = makeGlowSprite([
    [0, 'rgba(224, 242, 254, 0.80)'],
    [0.45, 'rgba(147, 197, 253, 0.36)'],
    [1, 'rgba(56, 189, 248, 0)'],
  ], 64);
  const sprStar = makeGlowSprite([
    [0, 'rgba(255, 255, 255, 1)'],
    [0.26, 'rgba(254, 240, 138, 0.92)'],
    [0.56, 'rgba(94, 234, 212, 0.36)'],
    [1, 'rgba(245, 158, 11, 0)'],
  ], 64);
  const sprFeedVig = makeVerticalStrip([
    [0, 'rgba(6, 10, 20, 0)'],
    [1, 'rgba(6, 10, 20, 0.72)'],
  ], 128);

  // Staged Asset Loading (Stage 0: <98KB instant playable -> Stage 1: 4 VFX atlases -> Stage 2: 2.9MB video!)
  let destroyed = false;
  let stage1Started = false;
  let stage2Started = false;
  let stage1Timer = null;
  let stage2Timer = null;
  let openVideoAttached = false;

  const imgs = {
    skyIdle: null,
    skyFinale: null,
    feedPoster: null,
    swingSheet: null,
    vfxResonance: null,
    vfxBarrier: null,
    vfxThunder: null,
    vfxCrescent: null,
  };

  function startStage1Assets() {
    if (destroyed || isFeed || stage1Started) return;
    stage1Started = true;
    let remaining = 5;
    const onOneDone = () => {
      remaining -= 1;
      if (remaining <= 0 && !destroyed && !stage2Started) {
        // Warm the 720p open video after initial swings settle (or immediately on bullseye)!
        stage2Timer = setTimeout(startStage2Media, 2400);
      }
    };
    // Stagger 4 RGBA VFX ImageBitmap decodes cleanly so weak phones never hit a multi-image CPU burst!
    imgs.vfxResonance = loadDecodedImage('./assets/vfx_resonance.webp', onOneDone, true);
    imgs.skyFinale = loadDecodedImage('./assets/ink_cloud_scroll.webp', onOneDone, false);
    setTimeout(() => {
      if (!destroyed) imgs.vfxBarrier = loadDecodedImage('./assets/vfx_barrier.webp', onOneDone, true);
    }, 90);
    setTimeout(() => {
      if (!destroyed) imgs.vfxThunder = loadDecodedImage('./assets/vfx_thunder.webp', onOneDone, true);
    }, 180);
    setTimeout(() => {
      if (!destroyed) imgs.vfxCrescent = loadDecodedImage('./assets/vfx_crescent.webp', onOneDone, true);
    }, 270);
    // Warm suspended AudioContext + 4 tiny gameplay SFX (~85KB) 340ms after Stage 1 -> fast boot + <2ms first tap!
    setTimeout(() => {
      if (!destroyed) audio.prefetchSfxRaw();
    }, 340);
  }

  function ensureOpenVideoAttached() {
    if (destroyed || isFeed || !isActive || !vidEl) return;
    const curSrc = vidEl.getAttribute('src') || '';
    if (openVideoAttached && curSrc.includes('heaven_open.mp4')) return;
    openVideoAttached = true;
    vidEl.loop = false;
    vidEl.muted = true;
    vidEl.defaultMuted = true;
    vidEl.preload = 'auto';
    if (!curSrc.includes('heaven_open.mp4')) {
      vidEl.src = './assets/heaven_open.mp4';
      try { vidEl.load(); } catch (_) {}
    }
  }

  function startStage2Media() {
    if (destroyed || isFeed || !isActive || stage2Started) return;
    stage2Started = true;
    ensureOpenVideoAttached();
    audio.preloadOpenAudio();
    ensureCalligraphyFont();
  }

  // Always compare against ACTUAL DOM state (shared #bgLayer/#vidLayer across Feed & Detail instances!)
  let isActive = true;

  function setDomBg(url) {
    if (!useDomStage) return;
    if (bgEl.getAttribute('src') !== url) {
      bgEl.src = url;
    }
  }

  function setDomVidOpacity(op) {
    if (!useDomStage) return;
    const s = String(op);
    if (vidEl.style.opacity !== s) {
      vidEl.style.opacity = s;
    }
  }

  function setDomShake(sx, sy) {
    if (!useDomStage) return;
    const cx = Math.round(clamp(sx, -6, 6) * 2) * 0.5;
    const cy = Math.round(clamp(sy, -6, 6) * 2) * 0.5;
    const tr = (Math.abs(cx) >= 0.5 || Math.abs(cy) >= 0.5)
      ? `translate3d(${cx}px,${cy}px,0)`
      : 'translate3d(0,0,0)';
    if (stageEl.style.transform !== tr) {
      stageEl.style.transform = tr;
    }
  }

  function claimFeedDomStage() {
    if (destroyed || !isFeed) return;
    setDomShake(0, 0);
    setDomVidOpacity(0);
    setDomBg('./assets/feed_poster.webp');
    if (vidEl) {
      const curSrc = vidEl.getAttribute('src') || '';
      vidEl.loop = true;
      vidEl.muted = true;
      vidEl.defaultMuted = true;
      vidEl.preload = 'auto';
      if (!curSrc.includes('feed_hook.mp4')) {
        vidEl.src = './assets/feed_hook.mp4';
        try { vidEl.load(); } catch (_) {}
      } else {
        try { vidEl.currentTime = 0; } catch (_) {}
      }
      vidEl.play().then(() => {
        if (!destroyed && isActive && (vidEl.getAttribute('src') || '').includes('feed_hook.mp4')) {
          setDomVidOpacity(1);
        }
      }).catch(() => {});
    }
  }

  if (isFeed) {
    imgs.feedPoster = loadDecodedImage('./assets/feed_poster.webp');
    claimFeedDomStage();
  } else {
    setDomShake(0, 0);
    setDomVidOpacity(0);
    setDomBg('./assets/sky_idle.webp');
    if (vidEl) {
      try { vidEl.pause(); } catch (_) {}
      vidEl.loop = false;
      if ((vidEl.getAttribute('src') || '').includes('feed_hook.mp4')) {
        vidEl.removeAttribute('src');
        try { vidEl.load(); } catch (_) {}
      }
    }
    // Stage 0 critical assets (~98KB total!): reuse DOM #bgLayer directly (no duplicate sky decode!)
    let stage0Left = 2;
    const onStage0Done = () => {
      stage0Left -= 1;
      if (stage0Left <= 0 && !destroyed && isActive && !stage1Started) {
        requestAnimationFrame(() => {
          if (!destroyed && isActive) startStage1Assets();
        });
      }
    };
    if (useDomStage && bgEl) {
      imgs.skyIdle = bgEl;
      if (bgEl.complete && bgEl.naturalWidth > 0) {
        onStage0Done();
      } else {
        const doneBg = () => {
          bgEl.removeEventListener('load', doneBg);
          bgEl.removeEventListener('error', doneBg);
          onStage0Done();
        };
        bgEl.addEventListener('load', doneBg);
        bgEl.addEventListener('error', doneBg);
      }
    } else {
      imgs.skyIdle = loadDecodedImage('./assets/sky_idle.webp', onStage0Done);
    }
    imgs.swingSheet = loadDecodedImage('./assets/sword_swing_sheet.webp', onStage0Done, true);
    stage1Timer = setTimeout(() => {
      if (!destroyed && isActive) startStage1Assets();
    }, 2500);
  }

  // Lightweight ambient rain (16 batched strokes) & soft glow motes (14 sprites)
  const rainDrops = Array.from({ length: 16 }, (_, i) => ({
    x: ((i * 73) % 1000) / 1000,
    y: ((i * 191) % 1000) / 1000,
    len: 14 + (i % 4) * 7,
    spd: 0.44 + (i % 4) * 0.14,
  }));

  const motes = Array.from({ length: 14 }, (_, i) => ({
    x: ((i * 97) % 1000) / 1000,
    y: ((i * 211) % 1000) / 1000,
    r: 3.0 + (i % 4) * 1.4,
    vy: 0.018 + (i % 5) * 0.008,
    vx: Math.sin(i * 2.1) * 0.010,
    phase: i * 0.77,
  }));

  // Core state
  let phase = 'aim'; // 'aim' | 'miss' | 'open'
  let time = 0;
  let phaseT = 0;
  let impactFrameT = 0;

  let attempts = 0;
  let openStreak = 0;
  let swingPhase = Math.random() * Math.PI * 2;
  let aimNorm = Math.sin(swingPhase);
  let wasLockedOn = false;
  let lockFlash = 0;
  let resonanceRings = [];
  let testFreezeAim = false;

  // Strike & 4-zone spatial miss VFX state
  let strikeNorm = 0;
  let strikeAngle = 0;
  let missKind = 'barrier';
  let missCun = 0;
  let missSide = 0;
  let barrierRipple = null;
  let thunderBurst = null;
  let inkCrescent = null;
  let mistWave = null;
  let cleanView = false;
  let posterMode = false;
  let galleryOpen = false;
  const collection = loadCollection();
  let activeOutcome = null;
  let openVideoEnded = false;
  let openVideoStarted = false;
  let openShatterShook = false;
  let openWarpShook = false;
  let openEclipseShook = false;
  let openBgSwapped = false;
  let canvasWasNonEmpty = true;

  // Screen & particle FX
  let shakeAmp = 0;
  let flashAlpha = 0;
  let flashColor = '#FFFDF5';
  let lightningTimer = 2.1;
  let lightningFlash = 0;
  let lightningBolts = [];
  let particles = [];
  let beamSlash = null;

  // Interactive UI rects
  let retryBtnRect = null;
  let cleanBtnRect = null;
  let outcomeRects = null;
  let galleryRects = null;

  // Finale Chinese Ink-Wash Cloud Scroll ("以天为纸 · 泼墨裂云") state & cached Retina sprite
  let cardExpanded = false;
  let skyWord = '';
  let skyWordStyleId = 'inkgold';
  let skyWordFontId = 'xingkai';
  let skyWordSprite = null;
  let skyWordCacheKey = '';
  let skyWordEngraveT = 1.0;
  let skyWordRevealed = false;
  let openThroneFlashed = false;
  let skyWordRects = null;
  let lastDrawLayout = null;

  function ensureSkyWordSprite() {
    if (!skyWord) {
      skyWordSprite = null;
      skyWordCacheKey = '';
      return null;
    }
    const key = `${skyWord}|${skyWordStyleId}|${skyWordFontId}|${isCalligraphyFontReady(skyWordFontId) ? 1 : 0}`;
    if (skyWordSprite && skyWordCacheKey === key) return skyWordSprite;
    skyWordSprite = bakeSkyWordSprite(skyWord, skyWordStyleId, skyWordFontId);
    skyWordCacheKey = key;
    return skyWordSprite;
  }

  function spawnSkyWordSparks(layoutRef) {
    const l = layoutRef || lastDrawLayout;
    if (!l) return;
    const cardTop = (cardExpanded || posterMode) && outcomeRects && outcomeRects.cardRect ? outcomeRects.cardRect.y : null;
    const sc = getSkySanctuaryRect(l.w, l.h, l.topSafe, cleanView ? null : cardTop);
    const st = getSkyStyleMeta(skyWordStyleId);
    spawnParticles(sc.cx, sc.cy, 24, {
      minSpd: 85, maxSpd: 320, minR: 1.4, maxR: 3.2,
      minLife: 0.42, maxLife: 0.96, gravity: 38, drag: 0.94,
      colors: st.sparkColors,
      streak: true, jitter: 24,
    });
  }

  function setSkyWord(rawChar, { withFx = true, styleId = null, fontId = null, layout = null } = {}) {
    if (styleId) skyWordStyleId = styleId;
    if (fontId) skyWordFontId = fontId;
    const ch = extractSingleChar(rawChar);
    skyWord = ch;
    skyWordCacheKey = '';
    canvasWasNonEmpty = true;
    if (ch) {
      ensureCalligraphyFont(skyWordFontId);
      ensureSkyWordSprite();
      if (withFx) {
        skyWordEngraveT = 0;
        shakeAmp = Math.max(shakeAmp, 7.5);
        spawnSkyWordSparks(layout);
        audio.playInkSlash();
      } else {
        skyWordEngraveT = 1.0;
      }
    } else {
      skyWordSprite = null;
      skyWordEngraveT = 1.0;
    }
  }

  const offCalligraphyFontReady = isFeed
    ? () => {}
    : onCalligraphyFontReady(() => {
      skyWordCacheKey = '';
      canvasWasNonEmpty = true;
    });

  const skyWordModal = isFeed
    ? null
    : createSkyWordModal({
      onConfirm: (payload) => {
        if (payload && typeof payload === 'object') {
          setSkyWord(payload.char, { withFx: true, styleId: payload.styleId, fontId: payload.fontId });
        } else {
          setSkyWord(payload, { withFx: true });
        }
      },
      onRandom: (cur) => pickRandomSkyWord(cur),
      onClear: () => setSkyWord('', { withFx: false }),
      onClose: () => { canvasWasNonEmpty = true; },
      getScrollImage: () => imgs.skyFinale,
    });

  const onVidEnded = () => {
    if (destroyed || !isActive) return;
    const curSrc = vidEl ? (vidEl.getAttribute('src') || '') : '';
    if (!isFeed && phase === 'open' && curSrc.includes('heaven_open.mp4')) {
      openVideoEnded = true;
      setDomBg('./assets/ink_cloud_scroll.webp');
      setDomVidOpacity(0);
    }
  };
  const onVidPlaying = () => {
    if (destroyed || !isActive) return;
    const curSrc = vidEl ? (vidEl.getAttribute('src') || '') : '';
    if (isFeed && curSrc.includes('feed_hook.mp4')) {
      setDomVidOpacity(1);
    } else if (!isFeed && phase === 'open' && curSrc.includes('heaven_open.mp4')) {
      openVideoStarted = true;
      if (phaseT < 17.95) setDomVidOpacity(1);
    }
  };
  if (vidEl) {
    vidEl.addEventListener('ended', onVidEnded);
    vidEl.addEventListener('playing', onVidPlaying);
  }

  function getSwingOmega() {
    return BASE_SWING_OMEGA + Math.min(1.15, openStreak * 0.28);
  }

  function generateLightningBolts(w, h, starX, starY) {
    const bolts = [];
    const count = 2;
    for (let b = 0; b < count; b++) {
      const side = b === 0 ? -1 : 1;
      const pts = [];
      let cx = starX + side * (24 + Math.random() * 40);
      let cy = starY + (Math.random() - 0.5) * 30;
      pts.push({ x: cx, y: cy });
      for (let s = 0; s < 6; s++) {
        cx += side * (18 + Math.random() * 26);
        cy += (Math.random() - 0.45) * 34;
        pts.push({ x: cx, y: cy });
      }
      bolts.push(pts);
    }
    return bolts;
  }

  function resetToAim({ resetAttempts = false, playDraw = true } = {}) {
    phase = 'aim';
    phaseT = 0;
    impactFrameT = 0;
    cleanView = false;
    posterMode = false;
    galleryOpen = false;
    cardExpanded = false;
    if (skyWordModal) skyWordModal.close();
    skyWord = '';
    skyWordSprite = null;
    skyWordCacheKey = '';
    skyWordEngraveT = 1.0;
    skyWordRevealed = false;
    openThroneFlashed = false;
    skyWordRects = null;
    outcomeRects = null;
    galleryRects = null;
    barrierRipple = null;
    thunderBurst = null;
    inkCrescent = null;
    mistWave = null;
    beamSlash = null;
    particles = [];
    resonanceRings = [];
    wasLockedOn = false;
    lockFlash = 0;
    shakeAmp = 0;
    flashAlpha = 0;
    openVideoEnded = false;
    openVideoStarted = false;
    openShatterShook = false;
    openWarpShook = false;
    openEclipseShook = false;
    openBgSwapped = false;
    canvasWasNonEmpty = true;

    setDomBg('./assets/sky_idle.webp');
    setDomVidOpacity(0);
    setDomShake(0, 0);

    if (vidEl && !isFeed) {
      try {
        vidEl.pause();
        if (vidEl.currentTime > 0.05) vidEl.currentTime = 0;
      } catch (_) {}
    }
    audio.stopOpenAudio();

    if (resetAttempts) attempts = 0;
    const side = Math.random() < 0.5 ? -1 : 1;
    swingPhase = side * (0.85 + Math.random() * 0.55);
    aimNorm = Math.sin(swingPhase);

    if (playDraw) {
      audio.play('sword_draw', 0.55, 1.0 + Math.random() * 0.05);
    }
  }

  function restartAll() {
    openStreak = 0;
    resetToAim({ resetAttempts: true, playDraw: true });
  }

  function computeLayout(w, h, safe, opts = {}) {
    const topSafe = safe?.top ?? 40;
    const botSafe = safe?.bottom ?? (h - 14);
    const ctaTop = opts.ctaTop || null;

    const scale = Math.max(w / REF_W, h / REF_H);
    const dw = REF_W * scale;
    const dh = REF_H * scale;
    const dx = (w - dw) * 0.5;
    const dy = (h - dh) * 0.5;

    const pointX = dx + STAR_NX * dw;
    const pointY = dy + STAR_NY * dh;

    const pivotX = dx + 0.500 * dw;
    const rawPivotY = dy + SWORD_PIVOT_NY * dh;
    const pivotY = ctaTop ? Math.min(rawPivotY, ctaTop - 28) : rawPivotY;

    const dyToPoint = Math.max(150, pivotY - pointY);
    const swordLen = clamp(dyToPoint * 0.39, 86, 126);

    return {
      w, h, safe, topSafe, botSafe, ctaTop,
      dx, dy, dw, dh,
      pointX, pointY,
      pivotX, pivotY, swordLen, dyToPoint,
    };
  }

  function spawnParticles(x, y, count, cfg) {
    const cap = Math.min(count, 28);
    for (let i = 0; i < cap; i++) {
      const ang = (cfg.baseAng ?? -Math.PI * 0.5) + (Math.random() - 0.5) * (cfg.spread ?? Math.PI * 2);
      const spd = lerp(cfg.minSpd ?? 60, cfg.maxSpd ?? 290, Math.random());
      particles.push({
        x: x + (Math.random() - 0.5) * (cfg.jitter ?? 6),
        y: y + (Math.random() - 0.5) * (cfg.jitter ?? 6),
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        r: lerp(cfg.minR ?? 1.4, cfg.maxR ?? 3.4, Math.random()),
        life: 0,
        maxLife: lerp(cfg.minLife ?? 0.38, cfg.maxLife ?? 1.0, Math.random()),
        gravity: cfg.gravity ?? 250,
        drag: cfg.drag ?? 0.965,
        color: cfg.colors[i % cfg.colors.length],
        streak: !!cfg.streak,
      });
    }
  }

  function sampleSwingPose(norm, layout) {
    const u = clamp((norm + 1) * 0.5, 0, 1);
    const fFloat = u * (SWING_SHEET.count - 1);
    const i0 = Math.floor(fFloat);
    const i1 = Math.min(SWING_SHEET.count - 1, i0 + 1);
    const frac = fFloat - i0;
    const a = SWING_SHEET.frames[i0];
    const b = SWING_SHEET.frames[i1];

    const angle = lerp(a[0], b[0], frac);
    const hx = layout.dx + lerp(a[1], b[1], frac) * layout.dw;
    const hy = layout.dy + lerp(a[2], b[2], frac) * layout.dh;
    const tx = layout.dx + lerp(a[3], b[3], frac) * layout.dw;
    const ty = layout.dy + lerp(a[4], b[4], frac) * layout.dh;
    const dyToStar = Math.max(40, ty - layout.pointY);
    const hitAtStarX = layout.pointX + Math.tan(angle) * dyToStar;

    return {
      frameIdx: Math.round(fFloat),
      angle,
      hiltX: hx,
      hiltY: hy,
      tipX: tx,
      tipY: ty,
      hitAtStarX,
    };
  }

  function drawRealCgiSwordsman(ctx, norm, layout) {
    const pose = sampleSwingPose(norm, layout);
    const sh = imgs.swingSheet;
    const src = sh && (sh._bitmap || (sh.complete && sh.naturalWidth > 0 ? sh : null));
    if (src) {
      const col = pose.frameIdx % SWING_SHEET.cols;
      const row = Math.floor(pose.frameIdx / SWING_SHEET.cols);
      const sx = col * SWING_SHEET.tileW;
      const sy = row * SWING_SHEET.tileH;
      const dstX = Math.round(layout.dx + (SWING_SHEET.cropX / REF_W) * layout.dw);
      const dstY = Math.round(layout.dy + (SWING_SHEET.cropY / REF_H) * layout.dh);
      const dstW = Math.round((SWING_SHEET.cropW / REF_W) * layout.dw);
      const dstH = Math.round((SWING_SHEET.cropH / REF_H) * layout.dh);
      ctx.drawImage(src, sx, sy, SWING_SHEET.tileW, SWING_SHEET.tileH, dstX, dstY, dstW, dstH);
    }
    return pose;
  }

  function triggerStrike(layout) {
    if (phase !== 'aim' || !layout) return;
    attempts += 1;
    strikeNorm = aimNorm;
    const pose = sampleSwingPose(strikeNorm, layout);
    strikeAngle = pose.angle;

    const absErr = Math.abs(strikeNorm);
    const hitX = pose.hitAtStarX;
    const hitY = layout.pointY;

    missCun = Math.round(absErr * 14.5 * 10) / 10;
    missSide = strikeNorm < 0 ? -1 : 1;

    audio.play('sword_slash', 0.72, 0.99 + Math.random() * 0.04);

    if (absErr <= HIT_THRESHOLD) {
      // ================================================================
      // BULLSEYE -> 一剑开三重天 (Hardware-Composited Native <video>!)
      // ================================================================
      phase = 'open';
      phaseT = 0;
      impactFrameT = 0.14;
      openStreak += 1;
      cleanView = false;
      posterMode = false;
      galleryOpen = false;
      openVideoEnded = false;
      openVideoStarted = false;
      openShatterShook = false;
      openWarpShook = false;
      openEclipseShook = false;
      openBgSwapped = false;
      canvasWasNonEmpty = true;
      shakeAmp = 14;
      flashAlpha = 0.92;
      flashColor = '#FFFDF5';

      stats.totalOpens += 1;
      if (stats.bestAttempts === null || attempts < stats.bestAttempts) stats.bestAttempts = attempts;
      if (stats.bestCun === null || missCun < stats.bestCun) stats.bestCun = missCun;
      saveStats(stats);

      // Draw a tiered collectible Heaven-Gate blessing (with skill & Easter-egg hidden triggers!)
      activeOutcome = drawBlessing({
        attempts,
        missCun,
        totalOpens: stats.totalOpens,
        collection,
      });
      ensureCalligraphyFont(skyWordFontId);
      skyWord = pickDefaultWordForBlessing(activeOutcome.blessing);
      skyWordCacheKey = '';
      skyWordRevealed = false;
      openThroneFlashed = false;
      skyWordEngraveT = 0;

      ensureOpenVideoAttached();
      if (vidEl) {
        try {
          if (vidEl.currentTime > 0.05) vidEl.currentTime = 0;
          setDomVidOpacity(1);
          const pr = vidEl.play();
          if (pr && typeof pr.then === 'function') {
            pr.then(() => { openVideoStarted = true; }).catch(() => {});
          } else {
            openVideoStarted = true;
          }
        } catch (_) {}
      }
      audio.play('heaven_open_audio', 0.96, 1.0);

      beamSlash = {
        x0: pose.hiltX,
        y0: pose.hiltY,
        x1: layout.pointX,
        y1: -60,
        epic: true,
        life: 0,
        maxLife: 0.56,
      };

      spawnParticles(layout.pointX, layout.pointY, 26, {
        minSpd: 100, maxSpd: 450, minR: 1.5, maxR: 4.0,
        minLife: 0.42, maxLife: 1.15, gravity: 45, drag: 0.955,
        colors: ['#FFFFFF', '#FEF08A', '#99F6E4', '#F59E0B'],
        streak: true, jitter: 6,
      });
    } else {
      // ================================================================
      // 4-ZONE SPATIAL MISS VFX (Real-CGI Additive WebP Sprite Sheets!)
      // ================================================================
      phase = 'miss';
      phaseT = 0;
      impactFrameT = absErr <= ZONE_BARRIER_MAX ? 0.045 : 0.025;
      canvasWasNonEmpty = true;

      if (absErr <= ZONE_BARRIER_MAX) missKind = 'barrier';
      else if (absErr <= ZONE_THUNDER_MAX) missKind = 'thunder';
      else if (absErr <= ZONE_CRESCENT_MAX) missKind = 'crescent';
      else missKind = 'mist';

      const clampedHitX = clamp(hitX, 26, layout.w - 26);
      const bvx = clampedHitX - pose.tipX;
      const bvy = hitY - pose.tipY;
      const distToStarPlane = Math.max(40, Math.hypot(bvx, bvy));
      const dx = bvx / distToStarPlane;
      const dy = bvy / distToStarPlane;
      const reach = missKind === 'barrier'
        ? distToStarPlane * 1.03
        : missKind === 'thunder'
          ? distToStarPlane * 1.15
          : Math.max(distToStarPlane * 1.32, layout.h * 0.68);

      beamSlash = {
        x0: pose.tipX,
        y0: pose.tipY,
        x1: pose.tipX + dx * reach,
        y1: pose.tipY + dy * reach,
        epic: false,
        life: 0,
        maxLife: 0.46,
      };

      if (missKind === 'barrier') {
        shakeAmp = 10.5;
        flashAlpha = 0.26;
        flashColor = '#FEF08A';
        audio.play('gate_clang', 0.88, 1.02 + Math.random() * 0.05);
        barrierRipple = { x: clampedHitX, y: hitY, life: 0, maxLife: 1.32 };
        spawnParticles(clampedHitX, hitY, 22, {
          baseAng: Math.PI * 0.5, spread: Math.PI * 1.6,
          minSpd: 75, maxSpd: 310, minR: 1.4, maxR: 3.2,
          minLife: 0.45, maxLife: 1.15, gravity: 310, drag: 0.968,
          colors: ['#FFFFFF', '#FEF08A', '#FBBF24', '#F59E0B'],
          streak: true, jitter: 10,
        });
      } else if (missKind === 'thunder') {
        shakeAmp = 8.5;
        flashAlpha = 0.22;
        flashColor = '#DDD6FE';
        audio.play('cloud_cut', 0.82, 1.06 + Math.random() * 0.06);
        audio.play('gate_clang', 0.34, 1.34 + Math.random() * 0.06);
        thunderBurst = { x: clampedHitX, y: hitY + 12, life: 0, maxLife: 1.22 };
        spawnParticles(clampedHitX, hitY + 12, 22, {
          baseAng: -Math.PI * 0.5, spread: Math.PI * 2,
          minSpd: 90, maxSpd: 340, minR: 1.2, maxR: 2.8,
          minLife: 0.36, maxLife: 0.98, gravity: 110, drag: 0.955,
          colors: ['#FFFFFF', '#DDD6FE', '#A78BFA', '#FEF08A'],
          streak: true, jitter: 12,
        });
      } else if (missKind === 'crescent') {
        shakeAmp = 5.5;
        flashAlpha = 0.14;
        flashColor = '#CCFBF1';
        audio.play('cloud_cut', 0.78, 0.94 + Math.random() * 0.06);
        const cX = clamp(lerp(pose.tipX, hitX, 0.56), 96, layout.w - 96);
        const cY = lerp(pose.tipY, hitY, 0.62);
        inkCrescent = { x: cX, y: cY, angle: strikeAngle, life: 0, maxLife: 1.22 };
        spawnParticles(cX, cY, 18, {
          baseAng: -Math.PI * 0.5 + strikeAngle, spread: 1.3,
          minSpd: 75, maxSpd: 250, minR: 1.3, maxR: 2.6,
          minLife: 0.42, maxLife: 0.96, gravity: 24, drag: 0.945,
          colors: ['#F0FDFA', '#5EEAD4', '#2DD4BF', '#FEF08A'],
          streak: true, jitter: 18,
        });
      } else {
        shakeAmp = 3.8;
        flashAlpha = 0.10;
        flashColor = '#BAE6FD';
        audio.play('cloud_cut', 0.72, 0.76 + Math.random() * 0.05);
        const mX = clamp(lerp(pose.tipX, hitX, 0.64), 88, layout.w - 88);
        const mY = lerp(pose.tipY, hitY, 0.64);
        mistWave = {
          x: mX, y: mY, life: 0, maxLife: 1.20,
          maxRx: clamp(layout.w * 0.34, 108, 146),
          puffs: [
            { dx: 0, dy: 0, r0: 26, r1: 86, a: 0.95 },
            { dx: -52, dy: -10, r0: 18, r1: 68, a: 0.78 },
            { dx: 54, dy: 10, r0: 18, r1: 70, a: 0.76 },
            { dx: -26, dy: 18, r0: 14, r1: 56, a: 0.64 },
          ],
        };
        spawnParticles(mX, mY, 16, {
          baseAng: strikeAngle < 0 ? Math.PI : 0, spread: 1.1,
          minSpd: 60, maxSpd: 200, minR: 1.0, maxR: 2.0,
          minLife: 0.44, maxLife: 0.98, gravity: -12, drag: 0.945,
          colors: ['#E0F2FE', '#93C5FD', '#CBD5E1', '#5EEAD4'],
          streak: true, jitter: 22,
        });
      }
    }
  }

  function onPointerDown(pt, layout) {
    audio.unlock();
    if (!layout) return;

    if (phase === 'aim') {
      triggerStrike(layout);
      return;
    }

    if (phase === 'miss') {
      if (retryBtnRect && hitRect(pt, retryBtnRect)) {
        resetToAim({ resetAttempts: false, playDraw: true });
        return;
      }
      if (phaseT >= 0.34) {
        resetToAim({ resetAttempts: false, playDraw: true });
      }
      return;
    }

    if (phase === 'open') {
      if (skyWordModal && skyWordModal.isOpen()) return;
      if (galleryOpen) {
        const res = hitTestGalleryModal(pt, galleryRects);
        if (res.action === 'select' && res.blessing) {
          activeOutcome = {
            blessing: res.blessing,
            isNew: false,
            serial: formatSerial(Math.max(1, collection.drawCount), res.blessing),
            beatPct: computeBeatPercent(attempts, missCun),
          };
          galleryOpen = false;
          canvasWasNonEmpty = true;
          audio.play('sword_draw', 0.35, 1.35);
          return;
        }
        if (res.action === 'close') {
          galleryOpen = false;
          canvasWasNonEmpty = true;
          return;
        }
        return;
      }
      if (posterMode) {
        posterMode = false;
        canvasWasNonEmpty = true;
        return;
      }
      if (cleanView) {
        cleanView = false;
        canvasWasNonEmpty = true;
        return;
      }
      // Ink-Scroll Calligraphy Toolbar / Compact Bottom Dock ("🎲 随机 | ✍️ 写字 | 墨金 | 行楷" + "⚔️ 再斩")
      if (skyWordRects) {
        if (skyWordRects.dockRetryBtn && hitRect(pt, skyWordRects.dockRetryBtn)) {
          resetToAim({ resetAttempts: true, playDraw: true });
          return;
        }
        if (skyWordRects.randomBtn && hitRect(pt, skyWordRects.randomBtn)) {
          setSkyWord(pickRandomSkyWord(skyWord), { withFx: true, layout });
          return;
        }
        if (skyWordRects.customBtn && hitRect(pt, skyWordRects.customBtn)) {
          if (skyWordModal) skyWordModal.open({ char: skyWord, fontId: skyWordFontId, styleId: skyWordStyleId });
          return;
        }
        if (skyWordRects.styleBtn && hitRect(pt, skyWordRects.styleBtn)) {
          setSkyWord(skyWord || '猛', { withFx: true, styleId: getNextSkyStyleId(skyWordStyleId), layout });
          return;
        }
        if (skyWordRects.fontBtn && hitRect(pt, skyWordRects.fontBtn)) {
          setSkyWord(skyWord || '猛', { withFx: true, fontId: getNextSkyFontId(skyWordFontId), layout });
          return;
        }
        // Tapping directly on the colossal calligraphy character opens the Xuan-paper custom word sheet!
        if (skyWordRects.eclipse) {
          const ec = skyWordRects.eclipse;
          if (Math.hypot(pt.x - ec.cx, pt.y - ec.cy) <= ec.spriteSize * 0.34) {
            if (skyWordModal) skyWordModal.open({ char: skyWord, fontId: skyWordFontId, styleId: skyWordStyleId });
            return;
          }
        }
      }
      if (outcomeRects) {
        if (outcomeRects.ribbonRect && hitRect(pt, outcomeRects.ribbonRect)) {
          cardExpanded = true;
          canvasWasNonEmpty = true;
          audio.play('sword_draw', 0.30, 1.32);
          return;
        }
        if (outcomeRects.galleryBtn && hitRect(pt, outcomeRects.galleryBtn)) {
          galleryOpen = true;
          canvasWasNonEmpty = true;
          audio.play('sword_draw', 0.32, 1.25);
          return;
        }
        if (outcomeRects.shareBtn && hitRect(pt, outcomeRects.shareBtn)) {
          posterMode = true;
          canvasWasNonEmpty = true;
          audio.play('sword_draw', 0.38, 1.48);
          return;
        }
        if (outcomeRects.retryBtn && hitRect(pt, outcomeRects.retryBtn)) {
          resetToAim({ resetAttempts: true, playDraw: true });
          return;
        }
        // Tapping the open misty sky collapses an expanded card OR toggles 100% pure zero-UI wallpaper mode!
        if (cardExpanded && outcomeRects.cardRect && pt.y < outcomeRects.cardRect.y - 10) {
          cardExpanded = false;
          canvasWasNonEmpty = true;
          return;
        }
        if (!cardExpanded && outcomeRects.ribbonRect && pt.y < outcomeRects.ribbonRect.y - 10) {
          cleanView = true;
          canvasWasNonEmpty = true;
          return;
        }
      }
      if (cleanBtnRect && hitRect(pt, cleanBtnRect)) {
        cleanView = true;
        canvasWasNonEmpty = true;
        return;
      }
      if (retryBtnRect && hitRect(pt, retryBtnRect)) {
        resetToAim({ resetAttempts: true, playDraw: true });
      }
    }
  }

  function update(dt, layout) {
    if (!isActive || destroyed) return;
    const step = Math.min(dt, 0.05);
    time += step;

    if (isFeed) {
      if (vidEl) {
        const curSrc = vidEl.getAttribute('src') || '';
        if (!curSrc.includes('feed_hook.mp4')) {
          claimFeedDomStage();
        } else if (vidEl.paused) {
          vidEl.play().then(() => {
            if (!destroyed && isActive && (vidEl.getAttribute('src') || '').includes('feed_hook.mp4')) {
              setDomVidOpacity(1);
            }
          }).catch(() => {});
        }
      }
      return;
    }

    // Ambient storm rain & distant golden lightning while sky is closed
    if (phase !== 'open') {
      lightningTimer -= step;
      if (lightningTimer <= 0 && layout) {
        lightningFlash = 0.85;
        lightningBolts = generateLightningBolts(layout.w, layout.h, layout.pointX, layout.pointY);
        lightningTimer = 2.6 + Math.random() * 3.4;
      }
      if (lightningFlash > 0) lightningFlash = Math.max(0, lightningFlash - step * 4.0);

      for (let i = 0; i < rainDrops.length; i++) {
        const r = rainDrops[i];
        r.y += r.spd * step;
        r.x -= r.spd * 0.14 * step;
        if (r.y > 1.05) { r.y = -0.05; r.x = (r.x + 0.37) % 1; }
        if (r.x < -0.05) r.x += 1.1;
      }

      const moteBoost = 0.65 + lockFlash * 1.1;
      for (let i = 0; i < motes.length; i++) {
        const m = motes[i];
        m.y -= m.vy * moteBoost * step;
        m.x += Math.sin(time * 0.7 + m.phase) * m.vx * step;
        if (m.y < -0.04) { m.y = 1.04; m.x = (m.x + 0.37) % 1; }
      }
    } else {
      lightningFlash = 0;
      // Swap hidden underlying bg cleanly to the Ink-Wash Dawn-Rift Cloud Scroll once video starts!
      if (!openBgSwapped && phaseT > 1.4) {
        openBgSwapped = true;
        setDomBg('./assets/ink_cloud_scroll.webp');
      }
    }

    if (impactFrameT > 0) impactFrameT = Math.max(0, impactFrameT - step);
    phaseT += step;

    if (phase === 'open') {
      // Keep phaseT synced with real video clock during active playback so slow-network buffering
      // never reveals the scroll & calligraphy before the golden eclipse climax arrives!
      if (!openVideoEnded && vidEl && openVideoStarted && !vidEl.paused && vidEl.readyState >= 2) {
        const curSrc = vidEl.getAttribute('src') || '';
        if (curSrc.includes('heaven_open.mp4') && vidEl.currentTime > 0.25 && phaseT > vidEl.currentTime + 0.35) {
          phaseT = vidEl.currentTime + 0.12;
        }
      }
      if (!openShatterShook && phaseT >= 0.56) {
        openShatterShook = true;
        shakeAmp = Math.max(shakeAmp, 12);
      }
      if (!openWarpShook && phaseT >= 10.15) {
        openWarpShook = true;
        shakeAmp = Math.max(shakeAmp, 8);
      }
      if (!openEclipseShook && phaseT >= 17.35) {
        openEclipseShook = true;
        shakeAmp = Math.max(shakeAmp, 6);
      }
      // Seamless pale-parchment golden-mist crossfade from eclipse climax into the Ink-Wash Cloud Scroll!
      if (phaseT >= 17.92) {
        setDomBg('./assets/ink_cloud_scroll.webp');
        if (!openThroneFlashed) {
          openThroneFlashed = true;
          flashAlpha = Math.max(flashAlpha, 0.52);
          flashColor = '#F7F3E8';
        }
        const vidFade = clamp(1 - (phaseT - 17.92) / 0.58, 0, 1);
        setDomVidOpacity(openVideoEnded ? 0 : Number(vidFade.toFixed(3)));
      }
      if (phaseT >= 18.2) {
        if (!skyWordRevealed) {
          skyWordRevealed = true;
          skyWordEngraveT = 0;
          if (!skyWord) {
            skyWord = pickDefaultWordForBlessing(activeOutcome ? activeOutcome.blessing : null);
            skyWordCacheKey = '';
          }
          ensureCalligraphyFont(skyWordFontId);
          ensureSkyWordSprite();
          shakeAmp = Math.max(shakeAmp, 7.5);
          if (skyWord) spawnSkyWordSparks(layout);
          audio.playInkSlash();
        } else if (skyWordEngraveT < 1.2) {
          skyWordEngraveT += step;
        }
      }
    }

    if (shakeAmp > 0) {
      shakeAmp = Math.max(0, shakeAmp - step * (phase === 'open' ? 16 : 24));
      if (shakeAmp > 0.2) {
        setDomShake((Math.random() - 0.5) * shakeAmp * 1.6, (Math.random() - 0.5) * shakeAmp * 1.6);
      } else {
        setDomShake(0, 0);
      }
    }

    if (flashAlpha > 0) flashAlpha = Math.max(0, flashAlpha - step * (phase === 'open' ? 2.6 : 2.8));
    if (lockFlash > 0 && !testFreezeAim) lockFlash = Math.max(0, lockFlash - step * 4.4);

    if (phase === 'aim') {
      if (!testFreezeAim) {
        swingPhase += getSwingOmega() * step;
        aimNorm = Math.sin(swingPhase);
      }
      const nowLocked = Math.abs(aimNorm) <= HIT_THRESHOLD;
      if (nowLocked && !wasLockedOn) {
        lockFlash = 1.0;
        if (layout) {
          resonanceRings.push({ x: layout.pointX, y: layout.pointY, life: 0, maxLife: 0.42, maxR: 94 });
        }
        audio.play('sword_draw', 0.14, 1.78);
      }
      wasLockedOn = nowLocked;
    } else {
      wasLockedOn = false;
    }

    for (let i = resonanceRings.length - 1; i >= 0; i--) {
      resonanceRings[i].life += step;
      if (resonanceRings[i].life >= resonanceRings[i].maxLife) resonanceRings.splice(i, 1);
    }

    if (beamSlash) {
      beamSlash.life += step;
      if (beamSlash.life >= beamSlash.maxLife) beamSlash = null;
    }
    if (barrierRipple) {
      barrierRipple.life += step;
      if (barrierRipple.life >= barrierRipple.maxLife) barrierRipple = null;
    }
    if (thunderBurst) {
      thunderBurst.life += step;
      if (thunderBurst.life >= thunderBurst.maxLife) thunderBurst = null;
    }
    if (inkCrescent) {
      inkCrescent.life += step;
      if (inkCrescent.life >= inkCrescent.maxLife) inkCrescent = null;
    }
    if (mistWave) {
      mistWave.life += step;
      if (mistWave.life >= mistWave.maxLife) mistWave = null;
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life += step;
      if (p.life >= p.maxLife) {
        particles[i] = particles[particles.length - 1];
        particles.pop();
        continue;
      }
      p.vy += p.gravity * step;
      const damp = Math.pow(p.drag, step * 60);
      p.vx *= damp;
      p.vy *= damp;
      p.x += p.vx * step;
      p.y += p.vy * step;
    }
  }

  // -------------------------------------------------------
  // Ultra-Fast Zero-ShadowBlur, Zero-Gradient Renderers
  // -------------------------------------------------------
  function drawGlow(ctx, spr, cx, cy, rx, ry, alpha) {
    if (!spr || alpha <= 0.01) return;
    ctx.globalAlpha = alpha;
    ctx.drawImage(spr, cx - rx, cy - ry, rx * 2, ry * 2);
  }

  function drawVfxSheetTile(ctx, img, cfg, frameIdx, cx, cy, drawW, drawH, alpha = 1, rot = 0, flipX = false) {
    const src = img && (img._bitmap || (img.complete && img.naturalWidth > 0 ? img : null));
    if (!src || alpha <= 0.01) return false;
    const idx = clamp(Math.floor(frameIdx), 0, cfg.count - 1);
    const col = idx % cfg.cols;
    const row = Math.floor(idx / cfg.cols);
    const sx = col * cfg.tw;
    const sy = row * cfg.th;

    // True-RGBA WebP atlases composite seamlessly over the DOM #bgLayer with zero black box & faster source-over!
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = clamp(alpha, 0, 1);
    if (!rot && !flipX) {
      const rw = Math.round(drawW);
      const rh = Math.round(drawH);
      ctx.drawImage(src, sx, sy, cfg.tw, cfg.th, Math.round(cx - rw * 0.5), Math.round(cy - rh * 0.5), rw, rh);
    } else {
      ctx.translate(cx, cy);
      if (rot) ctx.rotate(rot);
      if (flipX) ctx.scale(-1, 1);
      ctx.drawImage(src, sx, sy, cfg.tw, cfg.th, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
    }
    ctx.restore();
    return true;
  }

  function drawResonanceAtmosphere(ctx, layout, resBoost, lockedOn) {
    const rPow = resBoost * resBoost;
    const alpha = clamp(rPow * (lockedOn ? 0.50 : 0.32), 0, 0.52);
    if (alpha <= 0.01) return;
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    const skyR = clamp(layout.w * 0.38, 120, 168) * (0.84 + 0.20 * resBoost);
    drawGlow(ctx, sprGold, layout.pointX, layout.pointY, skyR, skyR, alpha * 0.72);
    const baseX = layout.dx + 0.50 * layout.dw;
    const baseY = layout.dy + 0.78 * layout.dh;
    drawGlow(ctx, sprCyan, baseX, baseY, layout.w * 0.34, layout.h * 0.09, alpha * 0.34);
    ctx.restore();
  }

  function drawResonanceRing(ctx, rr) {
    const p = clamp(rr.life / rr.maxLife, 0, 1);
    const fade = Math.pow(1 - p, 1.55);
    if (fade <= 0.01) return;
    const r = lerp(14, rr.maxR, easeOutCubic(p));
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // 2-pass concentric translucent ring (replaces expensive shadowBlur!)
    ctx.globalAlpha = fade * 0.32;
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = lerp(7.0, 2.0, p);
    ctx.beginPath();
    ctx.arc(rr.x, rr.y, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.globalAlpha = fade * 0.90;
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = lerp(2.2, 0.7, p);
    ctx.stroke();

    ctx.globalAlpha = fade * 0.45;
    ctx.strokeStyle = '#5EEAD4';
    ctx.lineWidth = lerp(1.4, 0.5, p);
    ctx.beginPath();
    ctx.arc(rr.x, rr.y, r * 0.84, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function drawSingleStarPoint(ctx, px, py, resBoost, lockedOn, layout) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const pulse = 0.88 + 0.12 * Math.sin(time * 6.8);
    const resEase = easeOutCubic(resBoost);
    const haloR = lerp(20 * pulse, lockedOn ? 54 : 44, resEase);

    // 1. REAL-CGI Additive Sprite Sequence: Golden Bagua Celestial Ring + Celadon Vortex + Lightning!
    if (resBoost > 0.05) {
      const wRef = layout ? layout.w : 390;
      const vfxAlpha = clamp(Math.pow(resBoost, 1.05) * (lockedOn ? 1.0 : 0.88), 0, 1);
      const vfxSize = lerp(wRef * 0.42, lockedOn ? wRef * 0.86 : wRef * 0.72, resEase);
      const fIdx = Math.floor(time * 13.5) % VFX_SHEETS.resonance.count;
      const drewReal = drawVfxSheetTile(ctx, imgs.vfxResonance, VFX_SHEETS.resonance, fIdx, px, py, vfxSize, vfxSize, vfxAlpha);
      if (!drewReal) {
        const rOuter = lerp(22, lockedOn ? 58 : 48, resEase);
        ctx.globalAlpha = vfxAlpha * 0.85;
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(px, py, rOuter, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // 2. Central solitary star-point pre-baked glow sprite (0.02ms, zero gradient!)
    drawGlow(ctx, (resBoost > 0.45 || lockedOn) ? sprStar : sprGold, px, py, haloR, haloR, 1);

    // Razor cross-glint strictly centered on the solitary star-point
    const armH = lerp(12 * pulse, lockedOn ? 34 : 24, resEase);
    const armV = lerp(16 * pulse, lockedOn ? 46 : 32, resEase);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = lockedOn ? '#FFFFFF' : 'rgba(254, 249, 195, 0.88)';
    ctx.lineWidth = lockedOn ? 2.4 : lerp(1.25, 2.0, resEase);
    ctx.beginPath();
    ctx.moveTo(px - armH, py);
    ctx.lineTo(px + armH, py);
    ctx.moveTo(px, py - armV);
    ctx.lineTo(px, py + armV);
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(px, py, lerp(3.4, lockedOn ? 6.0 : 4.8, resEase), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawCelestialBarrierRipple(ctx, br, layout) {
    const p = clamp(br.life / br.maxLife, 0, 1);
    const fade = p < 0.08 ? p / 0.08 : (p > 0.82 ? Math.pow(1 - (p - 0.82) / 0.18, 1.4) : 1.0);
    if (fade <= 0.01) return;
    const wRef = layout ? layout.w : 390;
    const drawW = clamp(wRef * 0.96, 300, 385);
    const drawH = drawW * (VFX_SHEETS.barrier.th / VFX_SHEETS.barrier.tw);
    const fIdx = Math.min(VFX_SHEETS.barrier.count - 1, Math.floor(p * VFX_SHEETS.barrier.count));
    if (drawVfxSheetTile(ctx, imgs.vfxBarrier, VFX_SHEETS.barrier, fIdx, br.x, br.y + drawH * 0.08, drawW, drawH, fade)) return;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, sprGold, br.x, br.y, 120 * easeOutCubic(p), 44 * easeOutCubic(p), fade);
    ctx.restore();
  }

  function drawThunderBurstVfx(ctx, tb, layout) {
    const p = clamp(tb.life / tb.maxLife, 0, 1);
    const fade = p < 0.06 ? p / 0.06 : (p > 0.82 ? Math.pow(1 - (p - 0.82) / 0.18, 1.35) : 1.0);
    if (fade <= 0.01) return;
    const wRef = layout ? layout.w : 390;
    const drawW = clamp(wRef * 0.90, 285, 360);
    const drawH = drawW * (VFX_SHEETS.thunder.th / VFX_SHEETS.thunder.tw);
    const fIdx = Math.min(VFX_SHEETS.thunder.count - 1, Math.floor(p * VFX_SHEETS.thunder.count));
    if (drawVfxSheetTile(ctx, imgs.vfxThunder, VFX_SHEETS.thunder, fIdx, tb.x, tb.y, drawW, drawH, fade)) return;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, sprBlue, tb.x, tb.y, 110 * easeOutCubic(p), 110 * easeOutCubic(p), fade);
    ctx.restore();
  }

  function drawInkCrescentVfx(ctx, ic, layout) {
    const p = clamp(ic.life / ic.maxLife, 0, 1);
    const travel = easeOutCubic(p);
    const fade = p < 0.08 ? p / 0.08 : (p > 0.84 ? Math.pow(1 - (p - 0.84) / 0.16, 1.4) : 1.0);
    if (fade <= 0.01) return;
    const dist = travel * 42;
    const cx = ic.x + Math.sin(ic.angle) * dist;
    const cy = ic.y - Math.cos(ic.angle) * dist;
    const wRef = layout ? layout.w : 390;
    const drawW = clamp(wRef * 0.82, 260, 330);
    const drawH = drawW * (VFX_SHEETS.crescent.th / VFX_SHEETS.crescent.tw);
    const fIdx = Math.min(VFX_SHEETS.crescent.count - 1, Math.floor(p * VFX_SHEETS.crescent.count));
    if (drawVfxSheetTile(ctx, imgs.vfxCrescent, VFX_SHEETS.crescent, fIdx, cx, cy, drawW, drawH, fade, ic.angle * 0.36, ic.angle > 0)) return;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, sprCyan, cx, cy, 85, 36, fade);
    ctx.restore();
  }

  function drawMountainMistVfx(ctx, mw) {
    const p = clamp(mw.life / mw.maxLife, 0, 1);
    const spread = easeOutCubic(p);
    const fade = p < 0.14 ? p / 0.14 : Math.pow(1 - (p - 0.14) / 0.86, 1.25);
    if (fade <= 0.01) return;

    ctx.save();
    ctx.translate(mw.x, mw.y);
    ctx.globalCompositeOperation = 'lighter';

    // Pre-baked soft radial mist puffs (0 gradient allocations!)
    for (let i = 0; i < mw.puffs.length; i++) {
      const pf = mw.puffs[i];
      const r = lerp(pf.r0, pf.r1, spread);
      drawGlow(ctx, sprBlue, pf.dx * spread, pf.dy * spread, r * 1.45, r * 0.62, pf.a * fade * 0.65);
    }

    // Twin calligraphic wind-gust ribbons (2-pass stroke, zero shadowBlur!)
    const span = lerp(32, mw.maxRx, spread);
    ctx.lineCap = 'round';
    for (let k = 0; k < 2; k++) {
      const sign = k === 0 ? -1 : 1;
      const yOff = k === 0 ? -10 : 12;
      ctx.beginPath();
      ctx.moveTo(-span, yOff + sign * 8);
      ctx.bezierCurveTo(-span * 0.35, yOff - sign * 24, span * 0.35, yOff + sign * 22, span, yOff - sign * 10);

      ctx.globalAlpha = fade * 0.30;
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = lerp(7.5, 2.5, p);
      ctx.stroke();

      ctx.globalAlpha = fade * 0.85;
      ctx.strokeStyle = '#E0F2FE';
      ctx.lineWidth = lerp(2.2, 0.7, p);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawInkImpactFrame(ctx, layout) {
    const p = clamp(1 - impactFrameT / 0.14, 0, 1);
    ctx.save();
    if (p < 0.52) {
      ctx.fillStyle = '#04060C';
      ctx.fillRect(0, 0, layout.w, layout.h);

      const bw = lerp(22, 60, p / 0.52);
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.42)';
      ctx.lineWidth = bw * 1.75;
      ctx.beginPath();
      ctx.moveTo(layout.pivotX, layout.h + 20);
      ctx.lineTo(layout.pointX, -40);
      ctx.stroke();

      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = bw;
      ctx.stroke();

      ctx.lineWidth = 3.0;
      const dirs = [-2.6, -2.0, -1.2, -0.5, 0.35, 0.95, 1.85, 2.55];
      ctx.beginPath();
      for (let i = 0; i < dirs.length; i++) {
        const ang = dirs[i];
        ctx.moveTo(layout.pointX, layout.pointY);
        ctx.lineTo(layout.pointX + Math.cos(ang) * 95 + Math.sin(ang * 3) * 18, layout.pointY + Math.sin(ang) * 95);
        ctx.lineTo(layout.pointX + Math.cos(ang) * 280, layout.pointY + Math.sin(ang) * 280);
      }
      ctx.stroke();
    } else {
      const fade = 1 - (p - 0.52) / 0.48;
      ctx.fillStyle = `rgba(255, 253, 244, ${fade * 0.92})`;
      ctx.fillRect(0, 0, layout.w, layout.h);
    }
    ctx.restore();
  }

  function drawCalligraphyBanner(ctx, w, y, progress) {
    if (progress <= 0 || progress >= 1) return false;
    const fadeIn = easeOutCubic(Math.min(1, progress / 0.24));
    const fadeOut = progress > 0.72 ? 1 - easeOutCubic((progress - 0.72) / 0.28) : 1;
    const alpha = fadeIn * fadeOut;
    if (alpha <= 0.01) return false;

    ctx.save();
    ctx.globalAlpha = alpha;
    const sc = lerp(1.16, 1.0, fadeIn);
    ctx.translate(w * 0.5, y);
    ctx.scale(sc, sc);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 32px "Songti SC", "STSong", "Noto Serif SC", "PingFang SC", serif';

    // Crisp drop-contour instead of expensive shadowBlur!
    ctx.strokeStyle = 'rgba(120, 53, 15, 0.85)';
    ctx.lineWidth = 4.5;
    ctx.strokeText('一 剑 开 天 门', 0, 1);
    ctx.fillStyle = '#FEF08A';
    ctx.fillText('一 剑 开 天 门', 0, 0);

    ctx.strokeStyle = 'rgba(254, 240, 138, 0.72)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-128, 0);
    ctx.lineTo(-104, 0);
    ctx.moveTo(104, 0);
    ctx.lineTo(128, 0);
    ctx.stroke();
    ctx.restore();
    return true;
  }

  function drawTopHud(ctx, layout) {
    if (cleanView) return;
    const { w, topSafe } = layout;
    const pillH = 28;
    const y = topSafe + 4;
    const label = '苍穹唯有一点 · 你几剑能开天门？';

    ctx.save();
    ctx.font = '800 12.5px "PingFang SC", "Microsoft YaHei", sans-serif';
    const pw = 232;
    const px = (w - pw) * 0.5;
    roundRectPath(ctx, px, y, pw, pillH, 999);
    ctx.fillStyle = 'rgba(8, 13, 28, 0.58)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.36)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#E2E8F0';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, w * 0.5, y + pillH * 0.5 + 0.5);
    ctx.restore();
  }

  function drawMissBottomBar(ctx, layout) {
    if (isFeed) return;
    const fade = easeOutCubic(clamp((phaseT - 0.14) / 0.24, 0, 1));
    if (fade <= 0.01) return;

    const { w, botSafe } = layout;
    const cardW = Math.min(w - 28, 336);
    const cardH = 108;
    const cardX = (w - cardW) * 0.5;
    const cardY = botSafe - cardH - 6 + (1 - fade) * 18;

    const zoneTheme = missKind === 'barrier'
      ? { border: 'rgba(251, 191, 36, 0.68)', titleColor: '#FEF08A', title: '✨ 仅差毫厘 · 九霄金盾反震!' }
      : missKind === 'thunder'
        ? { border: 'rgba(196, 181, 253, 0.62)', titleColor: '#DDD6FE', title: '⚡ 剑劈雷海 · 紫金天雷暴裂!' }
        : missKind === 'crescent'
          ? { border: 'rgba(94, 234, 212, 0.55)', titleColor: '#99F6E4', title: '🌙 墨云斩月 · 青锋划破夜空' }
          : { border: 'rgba(147, 197, 253, 0.48)', titleColor: '#BFDBFE', title: '🌊 剑落山海 · 惊起寒山云涛' };

    ctx.save();
    ctx.globalAlpha = fade;
    roundRectPath(ctx, cardX, cardY, cardW, cardH, 18);
    ctx.fillStyle = 'rgba(8, 13, 26, 0.86)';
    ctx.fill();
    ctx.strokeStyle = zoneTheme.border;
    ctx.lineWidth = 1.25;
    ctx.stroke();

    const sideTxt = missSide < 0 ? '偏左' : '偏右';
    const sub = `第 ${attempts} 剑 · ${sideTxt} ${missCun.toFixed(1)} 寸 · 唯破天心一点方可开天门`;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 15.5px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillStyle = zoneTheme.titleColor;
    ctx.fillText(zoneTheme.title, w * 0.5, cardY + 24);

    ctx.font = '600 11.5px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillStyle = '#94A3B8';
    ctx.fillText(sub, w * 0.5, cardY + 45);

    const bw = Math.min(cardW - 34, 220);
    retryBtnRect = { x: (w - bw) * 0.5, y: cardY + 60, w: bw, h: 38 };
    drawPillButton(ctx, retryBtnRect, '⚔️ 再出一剑', {
      bg: '#D97706',
      bgBottom: '#92400E',
      text: '#FFFBEB',
      border: 'rgba(254, 240, 138, 0.88)',
      fontSize: 15,
      shimmer: time,
    });
    ctx.restore();
  }

  function drawOpenVictoryPlaque(ctx, layout) {
    if (isFeed || cleanView) {
      retryBtnRect = null;
      cleanBtnRect = null;
      outcomeRects = null;
      return false;
    }
    const revealAt = 18.2;
    const fade = easeOutCubic(clamp((phaseT - revealAt) / 0.72, 0, 1));
    if (fade <= 0.01) {
      retryBtnRect = null;
      cleanBtnRect = null;
      outcomeRects = null;
      return false;
    }

    if (!activeOutcome) {
      activeOutcome = drawBlessing({
        attempts: Math.max(1, attempts),
        missCun,
        totalOpens: Math.max(1, stats.totalOpens),
        collection,
      });
    }

    if (cardExpanded || posterMode) {
      outcomeRects = drawBlessingOutcome(ctx, layout, {
        blessing: activeOutcome.blessing,
        isNew: activeOutcome.isNew,
        serial: activeOutcome.serial,
        beatPct: activeOutcome.beatPct,
        attempts: Math.max(1, attempts),
        missCun,
        bestAttempts: stats.bestAttempts,
        unlockedCount: collection.unlocked.length,
        totalCount: BLESSINGS.length,
        fade,
        time,
        posterMode,
      });
      retryBtnRect = outcomeRects ? outcomeRects.retryBtn : null;
    } else {
      outcomeRects = drawCollapsedFortuneRibbon(ctx, layout, {
        blessing: activeOutcome.blessing,
        isNew: activeOutcome.isNew,
        unlockedCount: collection.unlocked.length,
        totalCount: BLESSINGS.length,
        fade,
      });
      retryBtnRect = null;
    }
    return true;
  }

  function draw(ctx, w, h, safe, opts = {}) {
    const layout = computeLayout(w, h, safe, opts);
    lastDrawLayout = layout;
    retryBtnRect = null;
    cleanBtnRect = null;
    outcomeRects = null;
    galleryRects = null;
    skyWordRects = null;

    // =========================================================
    // FEED MODE: Hardware Native <video> behind Transparent Canvas!
    // =========================================================
    if (isFeed) {
      ctx.clearRect(0, 0, w, h);
      if (sprFeedVig) {
        ctx.drawImage(sprFeedVig, 0, h * 0.70, w, h * 0.30);
      }
      return layout;
    }

    // =========================================================
    // DETAIL OPEN MODE: Hardware Native <video> + Zero-Work Idle Skip!
    // =========================================================
    if (phase === 'open') {
      const bannerP = (phaseT - 1.65) / 2.65;
      const hasBanner = bannerP > 0 && bannerP < 1;
      const hasSkyWord = phaseT >= 18.2;
      const hasPlaque = (!cleanView && phaseT >= 18.2) || galleryOpen;
      const hasFx = impactFrameT > 0 || !!beamSlash || particles.length > 0 || flashAlpha > 0.01;

      // During pure video playback (4.3s..18.2s), skip redrawing canvas completely (0.00ms/frame!)
      if (!hasFx && !hasBanner && !hasPlaque && !hasSkyWord) {
        if (canvasWasNonEmpty) {
          ctx.clearRect(0, 0, w, h);
          canvasWasNonEmpty = false;
        }
        return layout;
      }

      ctx.clearRect(0, 0, w, h);
      canvasWasNonEmpty = true;

      if (impactFrameT > 0) {
        drawInkImpactFrame(ctx, layout);
      }
      if (hasBanner) drawCalligraphyBanner(ctx, w, layout.topSafe + 68, bannerP);
      if (hasPlaque && !cleanView) drawOpenVictoryPlaque(ctx, layout);
      if (hasSkyWord) {
        const skyFade = easeOutCubic(clamp((phaseT - 18.2) / 0.65, 0, 1));
        const expandedCardTop = (cardExpanded || posterMode) && outcomeRects && outcomeRects.cardRect
          ? outcomeRects.cardRect.y
          : null;
        skyWordRects = drawSkyWordLayer(ctx, layout, {
          char: skyWord,
          sprite: ensureSkyWordSprite(),
          styleId: skyWordStyleId,
          fontId: skyWordFontId,
          fade: skyFade,
          time,
          engraveT: skyWordEngraveT,
          showToolbar: !cleanView && !posterMode && !galleryOpen,
          compactDock: !cardExpanded && !posterMode,
          cleanView,
          cardTopY: expandedCardTop,
        });
      }
      if (impactFrameT <= 0) {
        drawBeamAndParticles(ctx, w, h);
      }
      if (galleryOpen && activeOutcome) {
        galleryRects = drawBlessingGalleryModal(ctx, layout, collection, activeOutcome.blessing.id);
      }
      return layout;
    }

    // =========================================================
    // DETAIL AIM / MISS MODE: Native Retina <img> bg + Ultra-Light FX Canvas!
    // =========================================================
    ctx.clearRect(0, 0, w, h);
    canvasWasNonEmpty = true;

    // 1. Occasional distant storm lightning (zero shadowBlur!)
    if (lightningFlash > 0.02 && lightningBolts.length > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, sprGold, layout.pointX, layout.pointY, w * 0.55, w * 0.45, lightningFlash * 0.16);
      ctx.strokeStyle = `rgba(254, 243, 199, ${lightningFlash * 0.65})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let b = 0; b < lightningBolts.length; b++) {
        const bolt = lightningBolts[b];
        for (let i = 0; i < bolt.length; i++) {
          if (i === 0) ctx.moveTo(bolt[i].x, bolt[i].y);
          else ctx.lineTo(bolt[i].x, bolt[i].y);
        }
      }
      ctx.stroke();
      ctx.restore();
    }

    // 2. Single-call batched rain streaks (24 drops -> 1 stroke()!)
    ctx.strokeStyle = 'rgba(203, 213, 225, 0.13)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    for (let i = 0; i < rainDrops.length; i++) {
      const r = rainDrops[i];
      const rx = r.x * w;
      const ry = r.y * h;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - r.len * 0.18, ry + r.len);
    }
    ctx.stroke();

    // 3. Soft glowing rising motes using pre-baked 64x64 sprite (zero arc() tessellations!)
    const lockedOn = phase === 'aim' && Math.abs(aimNorm) <= HIT_THRESHOLD;
    const resonance = phase === 'aim' ? clamp(1 - Math.abs(aimNorm) / 0.17, 0, 1) : 0;
    const resBoost = Math.max(resonance, lockFlash * 0.88);
    const moteSpr = resBoost > 0.18 ? sprGold : sprCyan;
    const moteScale = 1 + resBoost * 0.42;

    ctx.save();
    for (let i = 0; i < motes.length; i++) {
      const m = motes[i];
      if (m.y < 0.36) continue;
      const mx = m.x * w;
      const my = m.y * h;
      const r = m.r * moteScale;
      const a = (0.30 + resBoost * 0.44) * (0.5 + 0.5 * Math.sin(time * 3.0 + m.phase));
      ctx.globalAlpha = a;
      ctx.drawImage(moteSpr, mx - r, my - r, r * 2, r * 2);
    }
    ctx.restore();

    // 4. 天人感应 Atmosphere + Real-CGI Resonance Sprite + Shock Rings
    if (resBoost > 0.04) drawResonanceAtmosphere(ctx, layout, resBoost, lockedOn);
    drawSingleStarPoint(ctx, layout.pointX, layout.pointY, resBoost, lockedOn, layout);
    for (let i = 0; i < resonanceRings.length; i++) drawResonanceRing(ctx, resonanceRings[i]);

    // 5. 4-Zone Spatial Miss Impact VFX (REAL-CGI Additive Sprite Sheets + Mist Billows!)
    if (phase === 'miss') {
      if (barrierRipple) drawCelestialBarrierRipple(ctx, barrierRipple, layout);
      if (thunderBurst) drawThunderBurstVfx(ctx, thunderBurst, layout);
      if (inkCrescent) drawInkCrescentVfx(ctx, inkCrescent, layout);
      if (mistWave) drawMountainMistVfx(ctx, mistWave);
    }

    // 6. Real CGI Swordsman + Forged Steel Sword (100% pure, ZERO helper lines!)
    if (phase === 'aim') {
      drawRealCgiSwordsman(ctx, aimNorm, layout);

      if (attempts === 0) {
        const hintA = 0.56 + 0.34 * Math.sin(time * 4.5);
        ctx.save();
        ctx.globalAlpha = hintA;
        ctx.font = '700 12.5px "PingFang SC", "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(0, 0, 0, 0.78)';
        ctx.fillText('剑锋感应天心一点时 · 轻点屏幕出剑', w * 0.5, layout.botSafe - 11);
        ctx.fillStyle = '#E2E8F0';
        ctx.fillText('剑锋感应天心一点时 · 轻点屏幕出剑', w * 0.5, layout.botSafe - 12);
        ctx.restore();
      }
    } else if (phase === 'miss') {
      drawRealCgiSwordsman(ctx, strikeNorm, layout);
    }

    drawBeamAndParticles(ctx, w, h);

    if (phase === 'miss') drawMissBottomBar(ctx, layout);

    return layout;
  }

  function drawBeamAndParticles(ctx, w, h) {
    if (beamSlash && impactFrameT <= 0) {
      const p = clamp(beamSlash.life / beamSlash.maxLife, 0, 1);
      const a = Math.pow(1 - p, 1.75);
      const bw = beamSlash.epic ? lerp(42, 8, easeOutCubic(p)) : lerp(14, 2, p);
      const outerCol = beamSlash.epic || missKind === 'barrier'
        ? '#F59E0B'
        : missKind === 'thunder'
          ? '#8B5CF6'
          : missKind === 'crescent'
            ? '#14B8A6'
            : '#38BDF8';

      // Zero-shadowBlur 3-layer luminous beam!
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(beamSlash.x0, beamSlash.y0);
      ctx.lineTo(beamSlash.x1, beamSlash.y1);

      ctx.globalAlpha = a * 0.30;
      ctx.strokeStyle = outerCol;
      ctx.lineWidth = bw * 2.1;
      ctx.stroke();

      ctx.globalAlpha = a * 0.68;
      ctx.lineWidth = bw;
      ctx.stroke();

      ctx.globalAlpha = a * 0.95;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = Math.max(2, bw * 0.34);
      ctx.stroke();
      ctx.restore();
    }

    if (particles.length > 0 && impactFrameT <= 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (let i = 0; i < particles.length; i++) {
        const pt = particles[i];
        const a = clamp(1 - pt.life / pt.maxLife, 0, 1);
        ctx.globalAlpha = a;
        if (pt.streak) {
          ctx.strokeStyle = pt.color;
          ctx.lineWidth = pt.r * 0.85;
          ctx.beginPath();
          ctx.moveTo(pt.x, pt.y);
          ctx.lineTo(pt.x - pt.vx * 0.032, pt.y - pt.vy * 0.032);
          ctx.stroke();
        } else {
          ctx.fillStyle = pt.color;
          ctx.fillRect(pt.x - pt.r, pt.y - pt.r, pt.r * 2, pt.r * 2);
        }
      }
      ctx.restore();
    }

    if (flashAlpha > 0.01 && impactFrameT <= 0) {
      ctx.save();
      ctx.fillStyle = flashColor;
      ctx.globalAlpha = flashAlpha;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
  }

  let qaApi = null;

  function deactivate() {
    if (destroyed) return;
    isActive = false;
    audio.stopOpenAudio();
    if (skyWordModal) skyWordModal.close();
    setDomShake(0, 0);
    setDomVidOpacity(0);
    if (vidEl) {
      vidEl.removeEventListener('ended', onVidEnded);
      vidEl.removeEventListener('playing', onVidPlaying);
      try { vidEl.pause(); } catch (_) {}
    }
    openVideoAttached = false;
  }

  function activate() {
    if (destroyed) return;
    isActive = true;
    if (typeof window !== 'undefined' && qaApi) {
      window.__heavenGate = qaApi;
    }
    if (vidEl) {
      vidEl.removeEventListener('ended', onVidEnded);
      vidEl.removeEventListener('playing', onVidPlaying);
      vidEl.addEventListener('ended', onVidEnded);
      vidEl.addEventListener('playing', onVidPlaying);
    }
    if (isFeed) {
      claimFeedDomStage();
    } else {
      // Reclaim DOM stage cleanly from Feed: pause & hide Feed video, reset to fresh Aim stage!
      setDomShake(0, 0);
      setDomVidOpacity(0);
      if (vidEl) {
        try { vidEl.pause(); } catch (_) {}
        vidEl.loop = false;
        if ((vidEl.getAttribute('src') || '').includes('feed_hook.mp4')) {
          vidEl.removeAttribute('src');
          try { vidEl.load(); } catch (_) {}
        }
      }
      openVideoAttached = false;
      resetToAim({ resetAttempts: true, playDraw: false });
      if (!stage1Started) startStage1Assets();
      else if (stage2Started) ensureOpenVideoAttached();
    }
  }

  function pause() {
    if (destroyed) return;
    audio.stopOpenAudio();
    if (vidEl) {
      try { vidEl.pause(); } catch (_) {}
    }
  }

  function resume() {
    if (destroyed || !isActive) return;
    if (isFeed) {
      if (vidEl) {
        const curSrc = vidEl.getAttribute('src') || '';
        if (!curSrc.includes('feed_hook.mp4')) {
          claimFeedDomStage();
        } else {
          vidEl.play().then(() => {
            if (!destroyed && isActive && (vidEl.getAttribute('src') || '').includes('feed_hook.mp4')) {
              setDomVidOpacity(1);
            }
          }).catch(() => {});
        }
      }
    } else if (phase === 'open' && !openVideoEnded && vidEl) {
      const curSrc = vidEl.getAttribute('src') || '';
      if (curSrc.includes('heaven_open.mp4')) {
        vidEl.play().catch(() => {});
      }
    }
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    isActive = false;
    if (stage1Timer) clearTimeout(stage1Timer);
    if (stage2Timer) clearTimeout(stage2Timer);
    offCalligraphyFontReady();
    if (skyWordModal) skyWordModal.destroy();
    audio.stopOpenAudio();
    setDomShake(0, 0);
    setDomVidOpacity(0);
    Object.keys(imgs).forEach((k) => {
      const im = imgs[k];
      if (im && im._bitmap && typeof im._bitmap.close === 'function') {
        try { im._bitmap.close(); } catch (_) {}
        im._bitmap = null;
      }
    });
    if (vidEl) {
      vidEl.removeEventListener('ended', onVidEnded);
      vidEl.removeEventListener('playing', onVidPlaying);
      try { vidEl.pause(); } catch (_) {}
    }
  }

  // Deterministic QA test hooks
  if (typeof window !== 'undefined') {
    qaApi = {
      getState: () => {
        const playableReady = isFeed
          ? !!(imgs.feedPoster && imgs.feedPoster.complete && imgs.feedPoster.naturalWidth > 0)
          : !!(imgs.skyIdle && imgs.skyIdle.complete && imgs.skyIdle.naturalWidth > 0
            && imgs.swingSheet && imgs.swingSheet.complete && imgs.swingSheet.naturalWidth > 0);
        const imagesReady = isFeed
          ? playableReady
          : (playableReady
            && !!(imgs.skyFinale && imgs.skyFinale.complete && imgs.skyFinale.naturalWidth > 0)
            && !!(imgs.vfxResonance && imgs.vfxResonance.complete && imgs.vfxResonance.naturalWidth > 0)
            && !!(imgs.vfxBarrier && imgs.vfxBarrier.complete && imgs.vfxBarrier.naturalWidth > 0)
            && !!(imgs.vfxThunder && imgs.vfxThunder.complete && imgs.vfxThunder.naturalWidth > 0)
            && !!(imgs.vfxCrescent && imgs.vfxCrescent.complete && imgs.vfxCrescent.naturalWidth > 0));
        return {
          isFeed,
          isActive,
          destroyed,
          bgSrc: bgEl ? (bgEl.getAttribute('src') || '') : '',
          vidSrc: vidEl ? (vidEl.getAttribute('src') || '') : '',
          vidOpacity: vidEl ? vidEl.style.opacity : '',
          phase,
          phaseT: Number(phaseT.toFixed(3)),
          attempts,
          openStreak,
          aimNorm: Number(aimNorm.toFixed(4)),
          strikeNorm: Number(strikeNorm.toFixed(4)),
          missKind,
          missCun,
          cleanView,
          posterMode,
          galleryOpen,
          skyWord,
          skyWordStyleId,
          skyWordFontId,
          skyWordModalOpen: skyWordModal ? skyWordModal.isOpen() : false,
          calligraphyFontReady: isCalligraphyFontReady(skyWordFontId),
          bothFontsReady: isCalligraphyFontReady('xingkai') && isCalligraphyFontReady('jiancao'),
          blessingId: activeOutcome ? activeOutcome.blessing.id : null,
          blessingTier: activeOutcome ? activeOutcome.blessing.tier : null,
          unlockedCount: collection.unlocked.length,
          totalBlessings: BLESSINGS.length,
          swingOmega: getSwingOmega(),
          hitThreshold: HIT_THRESHOLD,
          openVideoReady: vidEl && !isFeed ? vidEl.readyState : -1,
          openVideoTime: vidEl && !isFeed ? Number(vidEl.currentTime.toFixed(2)) : -1,
          openVideoEnded,
          feedVideoReady: vidEl && isFeed ? vidEl.readyState : -1,
          feedVideoTime: vidEl && isFeed ? Number(vidEl.currentTime.toFixed(2)) : -1,
          playableReady,
          imagesReady,
        };
      },
      _testSetAim: (norm) => {
        const c = clamp(norm, -0.999, 0.999);
        swingPhase = Math.asin(c);
        aimNorm = c;
      },
      _testFreezeAim: (freeze, norm) => {
        testFreezeAim = !!freeze;
        if (typeof norm === 'number') {
          const c = clamp(norm, -0.999, 0.999);
          swingPhase = Math.asin(c);
          aimNorm = c;
          if (Math.abs(c) <= HIT_THRESHOLD) lockFlash = 1.0;
        }
      },
      _testStrike: () => {
        const l = computeLayout(window.innerWidth, window.innerHeight, { top: 44, bottom: window.innerHeight - 12 });
        triggerStrike(l);
      },
      _testSeekOpen: (sec) => {
        ensureOpenVideoAttached();
        ensureCalligraphyFont(skyWordFontId);
        if (vidEl && !isFeed) {
          vidEl.currentTime = clamp(sec, 0, OPEN_VIDEO_DURATION - 0.05);
          openVideoStarted = true;
          openVideoEnded = sec >= OPEN_VIDEO_DURATION - 0.08;
          setDomBg(sec > 1.2 ? './assets/ink_cloud_scroll.webp' : './assets/sky_idle.webp');
          setDomVidOpacity(sec >= 18.2 || openVideoEnded ? 0 : 1);
        }
        phaseT = sec;
        openThroneFlashed = sec >= 18.2;
        impactFrameT = 0;
        flashAlpha = 0;
        canvasWasNonEmpty = true;
      },
      _testSeekFeed: (sec) => {
        if (vidEl && isFeed) {
          vidEl.currentTime = clamp(sec, 0, 6.8);
          setDomVidOpacity(1);
        }
      },
      _testReset: (resetAttempts = true) => {
        testFreezeAim = false;
        resetToAim({ resetAttempts, playDraw: false });
      },
      _testToggleCleanView: (val) => {
        cleanView = typeof val === 'boolean' ? val : !cleanView;
        canvasWasNonEmpty = true;
      },
      _testSetCardExpanded: (val) => {
        cardExpanded = !!val;
        posterMode = false;
        cleanView = false;
        canvasWasNonEmpty = true;
      },
      _testPickBlessing: (id, isNew = true, fakeAttempts = null) => {
        const b = getBlessingById(id);
        if (typeof fakeAttempts === 'number') attempts = fakeAttempts;
        if (!collection.unlocked.includes(b.id)) {
          collection.unlocked.push(b.id);
          saveCollection(collection);
        }
        activeOutcome = {
          blessing: b,
          isNew: !!isNew,
          serial: formatSerial(Math.max(1, collection.drawCount + 1), b),
          beatPct: computeBeatPercent(Math.max(1, attempts), missCun),
        };
        canvasWasNonEmpty = true;
      },
      _testSetPosterMode: (val) => {
        posterMode = !!val;
        galleryOpen = false;
        cleanView = false;
        canvasWasNonEmpty = true;
      },
      _testSetGalleryOpen: (val) => {
        galleryOpen = !!val;
        posterMode = false;
        cleanView = false;
        canvasWasNonEmpty = true;
      },
      _testSetSkyWord: (ch, withFx = true, styleId = null, fontId = null) => {
        setSkyWord(ch, { withFx, styleId, fontId });
      },
      _testSetSkyStyle: (styleId, withFx = true) => {
        setSkyWord(skyWord || '猛', { withFx, styleId });
      },
      _testSetSkyFont: (fontId, withFx = true) => {
        setSkyWord(skyWord || '猛', { withFx, fontId });
      },
      _testRandomSkyWord: () => {
        setSkyWord(pickRandomSkyWord(skyWord), { withFx: true });
      },
      _testOpenWordModal: (open = true) => {
        if (!skyWordModal) return;
        if (open) skyWordModal.open({ char: skyWord, fontId: skyWordFontId, styleId: skyWordStyleId });
        else skyWordModal.close();
      },
    };
    window.__heavenGate = qaApi;
  }

  return {
    audio,
    update,
    draw,
    onPointerDown,
    restartAll,
    activate,
    deactivate,
    pause,
    resume,
    destroy,
  };
}
