import { drawPillButton, roundRectPath, hitRect } from '../../shared/canvas-ui.js';

const STORAGE_KEY = 'onetap_heaven_gate_v2';

// Exact 9:16 video reference dimensions & measured landmark coordinates from sky_idle.webp (720x1280)
const REF_W = 720;
const REF_H = 1280;
const STAR_NX = 0.5001;  // Dead-center solitary star-point X in sky_idle.webp & heaven_open.mp4
const STAR_NY = 0.2892;  // Exact star-point Y in swirling dark cloud vortex
const SWORD_PIVOT_NY = 0.616; // Hovers crisply above the white-robed swordsman's head (御剑凌空)

// Fast sword oscillation & razor single-point threshold ("只有一个点，剑晃动比较快，比较难一击命中")
const BASE_SWING_OMEGA = 4.10;  // rad/s -> blisteringly fast sweep (~0.76s side-to-side)
const HIT_THRESHOLD = 0.064;    // ~31ms crossing center single star-point!
const ZONE_BARRIER_MAX = 0.20;  // Zone 1: Golden Bagua celestial shield + hairline sky crack
const ZONE_THUNDER_MAX = 0.46;  // Zone 2: Violet-gold thunderstorm vortex burst
const ZONE_CRESCENT_MAX = 0.76; // Zone 3: Song-ink celadon crescent sword-wave (beyond = Zone 4 mist wave)

const OPEN_VIDEO_DURATION = 9.33; // seconds (trimmed from exact sword-eruption frame t=0.66s)

// 19 unique real-CGI swordsman+hand+sword frames extracted from gemini_generated_video_ac1f9df1.mp4
// Each tuple: [angleRad, hiltNormX, hiltNormY, tipNormX, tipNormY] in 720x1280 video space
const SWING_SHEET = {
  cropX: 190, cropY: 610, cropW: 340, cropH: 440,
  tileW: 272, tileH: 352, cols: 5, rows: 4, count: 19,
  frames: [
    [-0.6266, 0.4953, 0.6502, 0.3828, 0.5628],
    [-0.5529, 0.4974, 0.6502, 0.3931, 0.5551],
    [-0.4720, 0.4990, 0.6501, 0.4062, 0.5478],
    [-0.4304, 0.4997, 0.6501, 0.4140, 0.5450],
    [-0.3374, 0.4990, 0.6500, 0.4301, 0.5395],
    [-0.2907, 0.4994, 0.6500, 0.4394, 0.5372],
    [-0.2081, 0.4996, 0.6499, 0.4553, 0.5319],
    [-0.1302, 0.4994, 0.6498, 0.4715, 0.5298],
    [-0.0724, 0.5001, 0.6497, 0.4844, 0.5274],
    [ 0.0000, 0.5012, 0.6496, 0.5014, 0.5250],
    [ 0.0672, 0.5001, 0.6497, 0.5147, 0.5281],
    [ 0.1296, 0.5003, 0.6497, 0.5283, 0.5287],
    [ 0.1964, 0.5000, 0.6496, 0.5425, 0.5298],
    [ 0.2603, 0.5014, 0.6499, 0.5567, 0.5334],
    [ 0.3411, 0.5003, 0.6498, 0.5714, 0.5372],
    [ 0.4133, 0.5012, 0.6498, 0.5864, 0.5406],
    [ 0.4936, 0.4999, 0.6498, 0.6008, 0.5441],
    [ 0.5594, 0.5018, 0.6498, 0.6142, 0.5488],
    [ 0.6361, 0.5007, 0.6497, 0.6275, 0.5530],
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
function loadImage(src) {
  const img = new Image();
  img.decoding = 'async';
  img.src = src;
  return img;
}

function createHiddenVideo(src, { loop = false } = {}) {
  if (typeof document === 'undefined') return null;
  const v = document.createElement('video');
  v.src = src;
  v.muted = true;
  v.defaultMuted = true;
  v.loop = loop;
  v.playsInline = true;
  v.preload = 'auto';
  v.setAttribute('muted', '');
  v.setAttribute('playsinline', '');
  v.setAttribute('webkit-playsinline', '');
  v.setAttribute('x5-playsinline', '');
  v.style.cssText = 'position:fixed;left:-9999px;top:-9999px;width:1px;height:1px;opacity:0.001;pointer-events:none;';
  document.body.appendChild(v);
  try { v.load(); } catch (_) {}
  return v;
}

function createAudioBank() {
  const files = {
    sword_draw: './assets/sword_draw.mp3',
    sword_slash: './assets/sword_slash.mp3',
    gate_clang: './assets/gate_clang.mp3',
    cloud_cut: './assets/cloud_cut.mp3',
    heaven_open_audio: './assets/heaven_open_audio.mp3',
  };
  let ctx = null;
  let unlocked = false;
  const buffers = new Map();
  const loading = new Map();
  const htmlFallback = new Map();
  let activeOpenSrc = null;

  function ensureCtx() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function loadOne(key) {
    if (buffers.has(key) || loading.has(key)) return loading.get(key);
    const url = files[key];
    if (!url) return Promise.resolve();
    const p = fetch(url)
      .then((r) => (r.ok ? r.arrayBuffer() : null))
      .then((arr) => {
        if (!arr) return null;
        const ac = ensureCtx();
        if (!ac) return null;
        return ac.decodeAudioData(arr.slice(0));
      })
      .then((buf) => {
        if (buf) buffers.set(key, buf);
      })
      .catch(() => {})
      .finally(() => loading.delete(key));
    loading.set(key, p);
    return p;
  }

  function preload() {
    Object.keys(files).forEach((k) => loadOne(k));
  }

  function unlock() {
    unlocked = true;
    ensureCtx();
    preload();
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

  function play(key, vol = 0.88, rate = 1.0) {
    if (!unlocked) return;
    const ac = ensureCtx();
    const buf = buffers.get(key);
    if (ac && buf) {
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
        return;
      } catch (_) {}
    }
    try {
      let el = htmlFallback.get(key);
      if (!el) {
        el = new Audio(files[key]);
        el.preload = 'auto';
        htmlFallback.set(key, el);
      }
      el.currentTime = 0;
      el.volume = clamp(vol, 0, 1);
      el.playbackRate = rate;
      el.play().catch(() => {});
    } catch (_) {}
  }

  return { preload, unlock, play, stopOpenAudio };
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

  // Museum-grade stills + seamless cinema videos ("无门之门 · 苍穹即天门")
  const imgs = {
    skyIdle: loadImage('./assets/sky_idle.webp'),
    skyFinale: loadImage('./assets/sky_open_finale.webp'),
    feedPoster: loadImage('./assets/feed_poster.webp'),
    swingSheet: loadImage('./assets/sword_swing_sheet.webp'),
  };

  const openVideo = isFeed ? null : createHiddenVideo('./assets/heaven_open.mp4', { loop: false });
  const feedVideo = isFeed ? createHiddenVideo('./assets/feed_hook.mp4', { loop: true }) : null;

  if (feedVideo) {
    feedVideo.play().catch(() => {});
  }

  // Ambient rain streaks & golden celestial stardust motes
  const rainDrops = Array.from({ length: 42 }, (_, i) => ({
    x: ((i * 73) % 1000) / 1000,
    y: ((i * 191) % 1000) / 1000,
    len: 14 + (i % 5) * 7,
    spd: 0.42 + (i % 4) * 0.14,
    alpha: 0.08 + (i % 4) * 0.035,
  }));

  const motes = Array.from({ length: 76 }, (_, i) => ({
    x: ((i * 97) % 1000) / 1000,
    y: ((i * 211) % 1000) / 1000,
    r: 1.0 + (i % 5) * 0.55,
    vy: 0.016 + (i % 7) * 0.007,
    vx: Math.sin(i * 2.1) * 0.010,
    phase: i * 0.77,
  }));

  // Core state
  let phase = 'aim'; // 'aim' | 'miss' | 'open'
  let time = 0;
  let phaseT = 0;
  let impactFrameT = 0; // 0.14s Song-ink black & white impact frame!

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
  let missKind = 'barrier'; // 'barrier' | 'thunder' | 'crescent' | 'mist'
  let missCun = 0;
  let missSide = 0;
  let barrierRipple = null;
  let thunderBurst = null;
  let inkCrescent = null;
  let mistWave = null;
  let cleanView = false;
  let openVideoEnded = false;
  let openVideoStarted = false;
  let openShatterShook = false;

  // Screen & particle FX
  let shakeAmp = 0;
  let flashAlpha = 0;
  let flashColor = '#FFFDF5';
  let lightningTimer = 1.9;
  let lightningFlash = 0;
  let lightningBolts = [];
  let particles = [];
  let beamSlash = null;

  // Interactive UI rects
  let retryBtnRect = null;
  let cleanBtnRect = null;

  if (openVideo) {
    openVideo.addEventListener('ended', () => {
      openVideoEnded = true;
    });
  }

  function getSwingOmega() {
    return BASE_SWING_OMEGA + Math.min(1.15, openStreak * 0.28);
  }

  function generateLightningBolts(w, h, starX, starY) {
    const bolts = [];
    const count = 2 + (Math.random() < 0.45 ? 1 : 0);
    for (let b = 0; b < count; b++) {
      const side = b % 2 === 0 ? -1 : 1;
      const pts = [];
      let cx = starX + side * (22 + Math.random() * 44);
      let cy = starY + (Math.random() - 0.5) * 34;
      pts.push({ x: cx, y: cy });
      const segs = 7;
      for (let s = 0; s < segs; s++) {
        cx += side * (16 + Math.random() * 28);
        cy += (Math.random() - 0.45) * 38;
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

    if (openVideo) {
      try {
        openVideo.pause();
        openVideo.currentTime = 0;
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

    // Exact shared cover rect so sky_idle.webp, heaven_open.mp4, and sky_open_finale.webp align to 0.0px!
    const scale = Math.max(w / REF_W, h / REF_H);
    const dw = REF_W * scale;
    const dh = REF_H * scale;
    const dx = (w - dw) * 0.5;
    const dy = (h - dh) * 0.5;

    const pointX = dx + STAR_NX * dw;
    const pointY = dy + STAR_NY * dh;

    // Sword pivot hovers cleanly right above the white-robed swordsman's shoulders
    const pivotX = dx + 0.500 * dw;
    const rawPivotY = dy + SWORD_PIVOT_NY * dh;
    const pivotY = ctaTop ? Math.min(rawPivotY, ctaTop - 28) : rawPivotY;

    const dyToPoint = Math.max(150, pivotY - pointY);
    const swordLen = clamp(dyToPoint * 0.39, 86, 126);

    // Wide dramatic sweep spanning the entire swirling cloud vortex left-to-right
    const maxSweepPx = Math.min(w * 0.455, dw * 0.42);
    const maxAngle = clamp(Math.atan(maxSweepPx / dyToPoint), 0.38, 0.58);

    return {
      w, h, safe, topSafe, botSafe, ctaTop,
      dx, dy, dw, dh,
      pointX, pointY,
      pivotX, pivotY, swordLen, dyToPoint, maxAngle, maxSweepPx,
    };
  }

  function spawnParticles(x, y, count, cfg) {
    for (let i = 0; i < count; i++) {
      const ang = (cfg.baseAng ?? -Math.PI * 0.5) + (Math.random() - 0.5) * (cfg.spread ?? Math.PI * 2);
      const spd = lerp(cfg.minSpd ?? 60, cfg.maxSpd ?? 300, Math.random());
      particles.push({
        x: x + (Math.random() - 0.5) * (cfg.jitter ?? 6),
        y: y + (Math.random() - 0.5) * (cfg.jitter ?? 6),
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        r: lerp(cfg.minR ?? 1.4, cfg.maxR ?? 3.8, Math.random()),
        life: 0,
        maxLife: lerp(cfg.minLife ?? 0.38, cfg.maxLife ?? 1.05, Math.random()),
        gravity: cfg.gravity ?? 260,
        drag: cfg.drag ?? 0.965,
        color: cfg.colors[i % cfg.colors.length],
        glow: !!cfg.glow,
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
    const hitAtStarX = tx + Math.tan(angle) * dyToStar;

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

  function drawRealCgiSwordsman(ctx, norm, layout, lockedOn) {
    const pose = sampleSwingPose(norm, layout);
    const sh = imgs.swingSheet;
    if (sh && sh.complete && sh.naturalWidth > 0) {
      const col = pose.frameIdx % SWING_SHEET.cols;
      const row = Math.floor(pose.frameIdx / SWING_SHEET.cols);
      const sx = col * SWING_SHEET.tileW;
      const sy = row * SWING_SHEET.tileH;
      const dstX = layout.dx + (SWING_SHEET.cropX / REF_W) * layout.dw;
      const dstY = layout.dy + (SWING_SHEET.cropY / REF_H) * layout.dh;
      const dstW = (SWING_SHEET.cropW / REF_W) * layout.dw;
      const dstH = (SWING_SHEET.cropH / REF_H) * layout.dh;
      ctx.drawImage(sh, sx, sy, SWING_SHEET.tileW, SWING_SHEET.tileH, dstX, dstY, dstW, dstH);
    } else {
      // Brief fallback before 98KB sprite sheet decodes
      drawCeladonSpiritSword(ctx, layout.pivotX, layout.pivotY, pose.angle, layout.swordLen, 0.9, lockedOn ? 0.9 : 0.15);
    }
    return pose;
  }

  function buildCrackPolyline() {
    const main = [];
    let cx = 0;
    let cy = -82;
    main.push({ x: cx, y: cy });
    for (let i = 1; i <= 14; i++) {
      cx += (Math.random() - 0.5) * 14;
      cy += 11.8;
      main.push({ x: cx, y: cy });
    }
    // 2 jagged splinter forks echoing the sky-shatter cracks in heaven_open.mp4
    const forks = [];
    for (const idx of [4, 9]) {
      const origin = main[idx];
      const side = idx === 4 ? -1 : 1;
      const fPts = [{ x: origin.x, y: origin.y }];
      let fx = origin.x;
      let fy = origin.y;
      for (let k = 1; k <= 5; k++) {
        fx += side * (8 + Math.random() * 8);
        fy += (idx === 4 ? -1 : 1) * (4 + Math.random() * 6);
        fPts.push({ x: fx, y: fy });
      }
      forks.push(fPts);
    }
    return { main, forks };
  }

  function buildThunderBolts(count = 6) {
    const bolts = [];
    for (let b = 0; b < count; b++) {
      const baseA = (b / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.36;
      const len = 84 + Math.random() * 64;
      const main = [{ x: 0, y: 0 }];
      const segs = 14;
      let drift = 0;
      const perp = baseA + Math.PI * 0.5;
      for (let s = 1; s <= segs; s++) {
        const frac = s / segs;
        const env = Math.sin(frac * Math.PI);
        drift = drift * 0.52 + (Math.random() - 0.5) * (24 * env + 6);
        main.push({
          x: Math.cos(baseA) * len * frac + Math.cos(perp) * drift,
          y: Math.sin(baseA) * len * frac + Math.sin(perp) * drift,
        });
      }
      // Secondary fork branching out halfway
      const origin = main[6];
      const forkA = baseA + (b % 2 === 0 ? 0.55 : -0.55);
      const forkLen = len * 0.48;
      const fork = [{ x: origin.x, y: origin.y }];
      const fPerp = forkA + Math.PI * 0.5;
      let fDrift = 0;
      for (let k = 1; k <= 7; k++) {
        const frac = k / 7;
        fDrift = fDrift * 0.5 + (Math.random() - 0.5) * 14;
        fork.push({
          x: origin.x + Math.cos(forkA) * forkLen * frac + Math.cos(fPerp) * fDrift,
          y: origin.y + Math.sin(forkA) * forkLen * frac + Math.sin(fPerp) * fDrift,
        });
      }
      bolts.push({ main, fork });
    }
    return bolts;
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
      // BULLSEYE ON THE SOLITARY STAR-POINT -> 一剑开天门 (SEAMLESS VIDEO!)
      // ================================================================
      phase = 'open';
      phaseT = 0;
      impactFrameT = 0.14; // 140ms Song-ink black/white impact frame hides decoder startup cleanly!
      openStreak += 1;
      cleanView = false;
      openVideoEnded = false;
      openVideoStarted = false;
      openShatterShook = false;
      shakeAmp = 18;
      flashAlpha = 0.95;
      flashColor = '#FFFDF5';

      stats.totalOpens += 1;
      if (stats.bestAttempts === null || attempts < stats.bestAttempts) {
        stats.bestAttempts = attempts;
      }
      if (stats.bestCun === null || missCun < stats.bestCun) {
        stats.bestCun = missCun;
      }
      saveStats(stats);

      // Start muted inline video synchronously inside user gesture + synced WebAudio stereo soundtrack!
      if (openVideo) {
        try {
          openVideo.currentTime = 0;
          const pr = openVideo.play();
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
        maxLife: 0.62,
      };

      spawnParticles(layout.pointX, layout.pointY, 48, {
        minSpd: 90, maxSpd: 480, minR: 1.5, maxR: 4.5,
        minLife: 0.45, maxLife: 1.35, gravity: 45, drag: 0.955,
        colors: ['#FFFFFF', '#FEF08A', '#99F6E4', '#F59E0B'],
        glow: true, streak: true, jitter: 6,
      });
    } else {
      // ================================================================
      // 4-ZONE SPATIAL MISS VFX (Distinct feedback by impact distance!)
      // ================================================================
      phase = 'miss';
      phaseT = 0;
      impactFrameT = absErr <= ZONE_BARRIER_MAX ? 0.05 : 0.03;

      if (absErr <= ZONE_BARRIER_MAX) {
        missKind = 'barrier';
      } else if (absErr <= ZONE_THUNDER_MAX) {
        missKind = 'thunder';
      } else if (absErr <= ZONE_CRESCENT_MAX) {
        missKind = 'crescent';
      } else {
        missKind = 'mist';
      }

      const clampedHitX = clamp(hitX, 26, layout.w - 26);
      const dx = Math.sin(strikeAngle);
      const dy = -Math.cos(strikeAngle);
      const distToStarPlane = Math.hypot(hitX - pose.tipX, hitY - pose.tipY);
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
        maxLife: 0.50,
      };

      if (missKind === 'barrier') {
        // Zone 1: Golden Bagua Celestial Shield + Jagged Molten-Gold Sky Fracture!
        shakeAmp = 12.0;
        flashAlpha = 0.30;
        flashColor = '#FEF08A';
        audio.play('gate_clang', 0.88, 1.02 + Math.random() * 0.05);
        barrierRipple = {
          x: clampedHitX,
          y: hitY,
          life: 0,
          maxLife: 1.32,
          rxMax: clamp(layout.w * 0.44, 132, 188),
          ryMax: clamp(layout.w * 0.16, 48, 70),
          crack: buildCrackPolyline(),
        };
        spawnParticles(clampedHitX, hitY, 48, {
          baseAng: Math.PI * 0.5,
          spread: Math.PI * 1.7,
          minSpd: 75, maxSpd: 325, minR: 1.3, maxR: 3.5,
          minLife: 0.48, maxLife: 1.28, gravity: 310, drag: 0.968,
          colors: ['#FFFFFF', '#FEF08A', '#FBBF24', '#F59E0B', '#99F6E4'],
          glow: true, streak: true, jitter: 10,
        });
      } else if (missKind === 'thunder') {
        // Zone 2: Volumetric Violet-Gold Thunderstorm Vortex Lightning Burst!
        shakeAmp = 9.5;
        flashAlpha = 0.24;
        flashColor = '#DDD6FE';
        audio.play('cloud_cut', 0.82, 1.06 + Math.random() * 0.06);
        audio.play('gate_clang', 0.34, 1.34 + Math.random() * 0.06);
        thunderBurst = {
          x: clampedHitX,
          y: hitY + 12,
          life: 0,
          maxLife: 1.22,
          maxR: clamp(layout.w * 0.34, 102, 146),
          bolts: buildThunderBolts(6),
        };
        spawnParticles(clampedHitX, hitY + 12, 42, {
          baseAng: -Math.PI * 0.5,
          spread: Math.PI * 2,
          minSpd: 90, maxSpd: 360, minR: 1.2, maxR: 3.0,
          minLife: 0.38, maxLife: 1.05, gravity: 110, drag: 0.955,
          colors: ['#FFFFFF', '#DDD6FE', '#A78BFA', '#FEF08A', '#7C3AED'],
          glow: true, streak: true, jitter: 12,
        });
      } else if (missKind === 'crescent') {
        // Zone 3: Calligraphic Song-Ink Celadon Crescent Sword-Wave (framed cleanly inside mobile viewport!)
        shakeAmp = 6.2;
        flashAlpha = 0.16;
        flashColor = '#CCFBF1';
        audio.play('cloud_cut', 0.78, 0.94 + Math.random() * 0.06);
        const cX = clamp(lerp(pose.tipX, hitX, 0.56), 96, layout.w - 96);
        const cY = lerp(pose.tipY, hitY, 0.62);
        inkCrescent = {
          x: cX,
          y: cY,
          angle: strikeAngle,
          life: 0,
          maxLife: 1.12,
        };
        spawnParticles(cX, cY, 34, {
          baseAng: -Math.PI * 0.5 + strikeAngle,
          spread: 1.3,
          minSpd: 75, maxSpd: 265, minR: 1.3, maxR: 2.8,
          minLife: 0.45, maxLife: 1.05, gravity: 24, drag: 0.945,
          colors: ['#F0FDFA', '#5EEAD4', '#2DD4BF', '#FEF08A'],
          glow: true, streak: true, jitter: 18,
        });
      } else {
        // Zone 4: Wide Horizon Billowing Mountain-Sea Cloud Mist & Wind Gusts!
        shakeAmp = 4.2;
        flashAlpha = 0.11;
        flashColor = '#BAE6FD';
        audio.play('cloud_cut', 0.72, 0.76 + Math.random() * 0.05);
        const mX = clamp(lerp(pose.tipX, hitX, 0.64), 88, layout.w - 88);
        const mY = lerp(pose.tipY, hitY, 0.64);
        mistWave = {
          x: mX,
          y: mY,
          life: 0,
          maxLife: 1.22,
          maxRx: clamp(layout.w * 0.34, 108, 146),
          puffs: [
            { dx: 0, dy: 0, r0: 24, r1: 86, a: 1.0 },
            { dx: -52, dy: -12, r0: 18, r1: 68, a: 0.82 },
            { dx: 56, dy: 10, r0: 18, r1: 72, a: 0.80 },
            { dx: -28, dy: 18, r0: 14, r1: 58, a: 0.68 },
            { dx: 34, dy: -18, r0: 14, r1: 56, a: 0.66 },
          ],
        };
        spawnParticles(mX, mY, 26, {
          baseAng: strikeAngle < 0 ? Math.PI : 0,
          spread: 1.1,
          minSpd: 60, maxSpd: 210, minR: 1.0, maxR: 2.2,
          minLife: 0.45, maxLife: 1.05, gravity: -12, drag: 0.945,
          colors: ['#E0F2FE', '#93C5FD', '#CBD5E1', '#5EEAD4'],
          glow: true, streak: true, jitter: 24,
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
      if (cleanView) {
        cleanView = false;
        return;
      }
      if (cleanBtnRect && hitRect(pt, cleanBtnRect)) {
        cleanView = true;
        return;
      }
      if (retryBtnRect && hitRect(pt, retryBtnRect)) {
        resetToAim({ resetAttempts: true, playDraw: true });
      }
    }
  }

  function update(dt, layout) {
    const step = Math.min(dt, 0.05);
    time += step;

    if (isFeed) {
      if (feedVideo && feedVideo.paused) {
        feedVideo.play().catch(() => {});
      }
      return;
    }

    // Ambient golden lightning & slanting storm rain while sky is closed
    if (phase !== 'open') {
      lightningTimer -= step;
      if (lightningTimer <= 0 && layout) {
        lightningFlash = 0.85;
        lightningBolts = generateLightningBolts(layout.w, layout.h, layout.pointX, layout.pointY);
        lightningTimer = 2.4 + Math.random() * 3.4;
      }
      if (lightningFlash > 0) {
        lightningFlash = Math.max(0, lightningFlash - step * 3.8);
      }
      for (const r of rainDrops) {
        r.y += r.spd * step;
        r.x -= r.spd * 0.14 * step;
        if (r.y > 1.05) { r.y = -0.05; r.x = (r.x + 0.37) % 1; }
        if (r.x < -0.05) r.x += 1.1;
      }
    } else {
      lightningFlash = 0;
    }

    // Floating stardust / golden motes (accelerate gently during 天人感应!)
    const moteBoost = phase === 'open' ? 1.85 : (0.65 + lockFlash * 1.1);
    for (const m of motes) {
      m.y -= m.vy * moteBoost * step;
      m.x += Math.sin(time * 0.7 + m.phase) * m.vx * step;
      if (m.y < -0.04) {
        m.y = 1.04;
        m.x = (m.x + 0.37) % 1;
      }
    }

    if (impactFrameT > 0) {
      impactFrameT = Math.max(0, impactFrameT - step);
    }

    phaseT += step;

    // Trigger subtle resonant screen rumble right when the sky shatters into golden cracks (~0.62s into heaven_open.mp4!)
    if (phase === 'open' && !openShatterShook && phaseT >= 0.56) {
      openShatterShook = true;
      shakeAmp = Math.max(shakeAmp, 14);
    }

    if (shakeAmp > 0) shakeAmp = Math.max(0, shakeAmp - step * (phase === 'open' ? 16 : 24));
    if (flashAlpha > 0) flashAlpha = Math.max(0, flashAlpha - step * (phase === 'open' ? 2.4 : 2.6));
    if (lockFlash > 0 && !testFreezeAim) {
      lockFlash = Math.max(0, lockFlash - step * 4.4);
    }

    // Fast swinging sword physics + 天人感应 center-crossing resonance trigger
    if (phase === 'aim') {
      if (!testFreezeAim) {
        const omega = getSwingOmega();
        swingPhase += omega * step;
        aimNorm = Math.sin(swingPhase);
      }
      const nowLocked = Math.abs(aimNorm) <= HIT_THRESHOLD;
      if (nowLocked && !wasLockedOn) {
        lockFlash = 1.0;
        if (layout) {
          resonanceRings.push({
            x: layout.pointX,
            y: layout.pointY,
            life: 0,
            maxLife: 0.44,
            maxR: 98,
          });
        }
        audio.play('sword_draw', 0.14, 1.78);
      }
      wasLockedOn = nowLocked;
    } else {
      wasLockedOn = false;
    }

    for (let i = resonanceRings.length - 1; i >= 0; i--) {
      resonanceRings[i].life += step;
      if (resonanceRings[i].life >= resonanceRings[i].maxLife) {
        resonanceRings.splice(i, 1);
      }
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
        particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * step;
      p.vx *= Math.pow(p.drag, step * 60);
      p.vy *= Math.pow(p.drag, step * 60);
      p.x += p.vx * step;
      p.y += p.vy * step;
    }
  }

  // -------------------------------------------------------
  // Visual Renderers
  // -------------------------------------------------------
  function drawMediaCover(ctx, media, layout) {
    if (!media) return false;
    const isVid = media.tagName === 'VIDEO';
    if (isVid) {
      if (media.readyState < 2 || !media.videoWidth) return false;
    } else {
      if (!media.complete || !media.naturalWidth) return false;
    }
    ctx.drawImage(media, layout.dx, layout.dy, layout.dw, layout.dh);
    return true;
  }

  function drawResonanceAtmosphere(ctx, layout, resBoost, lockedOn) {
    // Pure atmospheric Heaven-Earth spirit luminescence (ZERO lines touching sword or swordsman!)
    const rPow = resBoost * resBoost;
    const alpha = clamp(rPow * (lockedOn ? 0.56 : 0.38), 0, 0.58);
    if (alpha <= 0.01) return;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // 1. Soft golden cloud-crown glow blooming wide behind the swirling storm vortex
    const skyR = clamp(layout.w * 0.52, 160, 240) * (0.82 + 0.25 * resBoost);
    const skyGlow = ctx.createRadialGradient(layout.pointX, layout.pointY, 6, layout.pointX, layout.pointY, skyR);
    skyGlow.addColorStop(0, `rgba(254, 240, 138, ${alpha * 0.75})`);
    skyGlow.addColorStop(0.38, `rgba(245, 158, 11, ${alpha * 0.34})`);
    skyGlow.addColorStop(0.72, `rgba(94, 234, 212, ${alpha * 0.14})`);
    skyGlow.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = skyGlow;
    ctx.beginPath();
    ctx.arc(layout.pointX, layout.pointY, skyR, 0, Math.PI * 2);
    ctx.fill();

    // 2. Subtle warm golden cliff-mist breath rising softly behind the mountain peak base
    const baseX = layout.dx + 0.50 * layout.dw;
    const baseY = layout.dy + 0.78 * layout.dh;
    const baseRx = layout.w * 0.42;
    const baseRy = layout.h * 0.13;
    const mistG = ctx.createRadialGradient(baseX, baseY, 8, baseX, baseY, baseRx);
    mistG.addColorStop(0, `rgba(254, 240, 138, ${alpha * 0.34})`);
    mistG.addColorStop(0.55, `rgba(94, 234, 212, ${alpha * 0.16})`);
    mistG.addColorStop(1, 'rgba(94, 234, 212, 0)');
    ctx.save();
    ctx.translate(baseX, baseY);
    ctx.scale(1, baseRy / Math.max(1, baseRx));
    ctx.fillStyle = mistG;
    ctx.beginPath();
    ctx.arc(0, 0, baseRx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }

  function drawResonanceRing(ctx, rr) {
    const p = clamp(rr.life / rr.maxLife, 0, 1);
    const fade = Math.pow(1 - p, 1.55);
    if (fade <= 0.01) return;
    const r = lerp(14, rr.maxR, easeOutCubic(p));
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = fade;
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.88)';
    ctx.shadowColor = '#F59E0B';
    ctx.shadowBlur = 16;
    ctx.lineWidth = lerp(2.8, 0.7, p);
    ctx.beginPath();
    ctx.arc(rr.x, rr.y, r, 0, Math.PI * 2);
    ctx.stroke();

    // Subtle celadon echo ring slightly trailing behind
    ctx.strokeStyle = 'rgba(94, 234, 212, 0.52)';
    ctx.lineWidth = lerp(1.5, 0.5, p);
    ctx.beginPath();
    ctx.arc(rr.x, rr.y, r * 0.84, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function drawTaperedBolt(ctx, pts, maxPts, widthBase, outerColor, shadowColor, alpha) {
    if (!pts || pts.length < 2 || maxPts < 2 || alpha <= 0.01) return;
    const count = Math.min(pts.length, maxPts);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.globalAlpha = alpha;
    ctx.shadowColor = shadowColor;
    ctx.shadowBlur = 14;
    for (let i = 1; i < count; i++) {
      const frac = i / (pts.length - 1);
      const w = Math.max(0.55, widthBase * (1 - frac * 0.78));
      ctx.strokeStyle = outerColor;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(pts[i - 1].x, pts[i - 1].y);
      ctx.lineTo(pts[i].x, pts[i].y);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.lineWidth = Math.max(0.35, w * 0.36);
      ctx.stroke();
    }
    ctx.restore();
  }

  function buildProceduralBolt(dirA, totalLen, seed, segs = 12) {
    const pts = [{ x: 0, y: 0 }];
    const perp = dirA + Math.PI * 0.5;
    let drift = 0;
    for (let s = 1; s <= segs; s++) {
      const frac = s / segs;
      const env = Math.sin(frac * Math.PI); // pin both root & tip slightly, wilder in middle
      const h = Math.sin(seed * 12.9898 + s * 78.233) * 43758.5453;
      const rnd = (h - Math.floor(h)) * 2 - 1;
      drift = drift * 0.55 + rnd * (15 * env + 4);
      pts.push({
        x: Math.cos(dirA) * totalLen * frac + Math.cos(perp) * drift,
        y: Math.sin(dirA) * totalLen * frac + Math.sin(perp) * drift,
      });
    }
    return pts;
  }

  function drawSingleStarPoint(ctx, px, py, resBoost, lockedOn) {
    // STRICTLY ONE SINGLE POINT ("天门的命中点一定要只有一个点") + 天人感应 · 剑心共鸣 FX!
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const pulse = 0.88 + 0.12 * Math.sin(time * 6.8);
    const resEase = easeOutCubic(resBoost);
    const haloR = lerp(18 * pulse, lockedOn ? 52 : 42, resEase);

    // 1. 天人感应 · Rotating Ancient Celestial Star-Astrolabe Ghost (fades in smoothly when blade approaches center!)
    if (resBoost > 0.06) {
      const ringAlpha = clamp(Math.pow(resBoost, 1.15) * (lockedOn ? 0.94 : 0.74), 0, 0.96);
      const rOuter = lerp(22, lockedOn ? 62 : 52, resEase);
      const rInner = rOuter * 0.64;
      const rotOuter = time * 1.65;
      const rotInner = -time * 2.35;

      ctx.save();
      ctx.translate(px, py);
      ctx.globalAlpha = ringAlpha;

      // Outer filigree golden circle (hairline starlight etched feel)
      ctx.strokeStyle = lockedOn ? 'rgba(254, 240, 138, 0.92)' : 'rgba(251, 191, 36, 0.72)';
      ctx.lineWidth = lockedOn ? 1.55 : 1.15;
      ctx.shadowColor = '#F59E0B';
      ctx.shadowBlur = lockedOn ? 18 : 10;
      ctx.beginPath();
      ctx.arc(0, 0, rOuter, 0, Math.PI * 2);
      ctx.stroke();

      // Delicate dashed celestial outer halo
      ctx.strokeStyle = 'rgba(94, 234, 212, 0.58)';
      ctx.lineWidth = 0.95;
      ctx.setLineDash([4, 7]);
      ctx.beginPath();
      ctx.arc(0, 0, rOuter + 7, rotOuter, rotOuter + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Inner counter-rotating celestial ring
      ctx.strokeStyle = 'rgba(254, 249, 195, 0.72)';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.arc(0, 0, rInner, 0, Math.PI * 2);
      ctx.stroke();

      // Rotating 8-point ancient star octagram (two offset squares)
      ctx.save();
      ctx.rotate(rotInner);
      ctx.strokeStyle = lockedOn ? 'rgba(255, 251, 235, 0.68)' : 'rgba(254, 240, 138, 0.42)';
      ctx.lineWidth = 0.9;
      for (let sq = 0; sq < 2; sq++) {
        ctx.beginPath();
        for (let c = 0; c < 4; c++) {
          const a = sq * (Math.PI * 0.25) + c * (Math.PI * 0.5);
          const vx = Math.cos(a) * rInner;
          const vy = Math.sin(a) * rInner;
          if (c === 0) ctx.moveTo(vx, vy);
          else ctx.lineTo(vx, vy);
        }
        ctx.closePath();
        ctx.stroke();
      }
      ctx.restore();

      // 12 constellation meridian needle ticks + 4 cardinal star pearls
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.82)';
      ctx.lineWidth = 1.1;
      for (let i = 0; i < 12; i++) {
        const a = rotOuter + (i / 12) * Math.PI * 2;
        const isCard = i % 3 === 0;
        const r0 = isCard ? rInner * 0.94 : rOuter * 0.85;
        const r1 = isCard ? rOuter * 1.15 : rOuter * 1.02;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
        ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
        ctx.stroke();
        if (isCard) {
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(Math.cos(a) * rOuter, Math.sin(a) * rOuter, lockedOn ? 2.4 : 1.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 2. Organic Multi-Segment Fractal Golden Sky-Lightning Arcs snapping into the storm vortex!
      if (resBoost > 0.36 || lockedOn) {
        const boltAlpha = clamp((resBoost - 0.30) / 0.70, 0.38, 1.0) * ringAlpha;
        const tick = Math.floor(time * 20);
        const boltCount = lockedOn ? 5 : 2;
        const baseAngles = [-0.26, Math.PI + 0.24, -2.55, 0.58, -1.05];
        for (let b = 0; b < boltCount; b++) {
          const seed = tick * 19 + b * 41;
          const dirA = baseAngles[b] + Math.sin(seed * 1.17) * 0.22;
          const totalLen = lerp(48, lockedOn ? 116 : 82, resEase) * (b < 2 ? 1.0 : 0.76);
          const pts = buildProceduralBolt(dirA, totalLen, seed, 12);
          const isJade = b === 4;
          drawTaperedBolt(
            ctx,
            pts,
            pts.length,
            b < 2 ? 2.6 : 1.8,
            isJade ? 'rgba(153, 246, 228, 0.92)' : 'rgba(254, 240, 138, 0.94)',
            isJade ? '#2DD4BF' : '#F59E0B',
            boltAlpha
          );
          // Delicate forked side-branch halfway along the main arc
          if (pts.length > 6 && b < 3) {
            const origin = pts[5];
            const forkA = dirA + (b % 2 === 0 ? 0.52 : -0.52);
            const forkPts = buildProceduralBolt(forkA, totalLen * 0.42, seed + 99, 6)
              .map((pt) => ({ x: pt.x + origin.x, y: pt.y + origin.y }));
            drawTaperedBolt(ctx, forkPts, forkPts.length, 1.35, 'rgba(254, 240, 138, 0.85)', '#F59E0B', boltAlpha * 0.78);
          }
        }
      }

      ctx.restore();
    }

    // 3. Central solitary star-point radial luminescence
    const halo = ctx.createRadialGradient(px, py, 0.5, px, py, haloR);
    if (resBoost > 0.45 || lockedOn) {
      halo.addColorStop(0, 'rgba(255, 255, 255, 1)');
      halo.addColorStop(0.26, 'rgba(254, 240, 138, 0.96)');
      halo.addColorStop(0.58, 'rgba(94, 234, 212, 0.45)');
      halo.addColorStop(1, 'rgba(245, 158, 11, 0)');
    } else {
      halo.addColorStop(0, 'rgba(255, 253, 240, 0.92)');
      halo.addColorStop(0.35, 'rgba(254, 240, 138, 0.45)');
      halo.addColorStop(1, 'rgba(245, 158, 11, 0)');
    }
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(px, py, haloR, 0, Math.PI * 2);
    ctx.fill();

    // Razor cross-glint strictly centered on the solitary star-point
    const armH = lerp(12 * pulse, lockedOn ? 34 : 24, resEase);
    const armV = lerp(16 * pulse, lockedOn ? 46 : 32, resEase);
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

  function drawCelestialBarrierRipple(ctx, br) {
    // Zone 1 (absErr <= 0.20): 3D Golden Bagua Celestial Star-Shield + Jagged Molten-Gold Sky Fracture!
    const p = clamp(br.life / br.maxLife, 0, 1);
    const grow = easeOutCubic(Math.min(1, p / 0.32));
    const fade = p < 0.22 ? p / 0.22 : Math.pow(1 - (p - 0.22) / 0.78, 1.35);
    if (fade <= 0.01) return;

    const rx = lerp(18, br.rxMax, grow);
    const ry = lerp(7, br.ryMax, grow);

    ctx.save();
    ctx.translate(br.x, br.y);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = fade;

    // Warm glowing radial shield disc
    const disc = ctx.createRadialGradient(0, 0, 4, 0, 0, rx);
    disc.addColorStop(0, 'rgba(255, 253, 232, 0.72)');
    disc.addColorStop(0.42, 'rgba(254, 240, 138, 0.34)');
    disc.addColorStop(0.78, 'rgba(245, 158, 11, 0.16)');
    disc.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = disc;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    // Concentric golden arcane rings (Bagua / star-astrolabe aesthetic!)
    const rings = [1.0, 0.76, 0.48];
    for (let k = 0; k < rings.length; k++) {
      ctx.strokeStyle = k === 0 ? 'rgba(254, 240, 138, 0.94)' : 'rgba(251, 191, 36, 0.65)';
      ctx.lineWidth = k === 0 ? 2.1 : 1.15;
      ctx.shadowColor = '#F59E0B';
      ctx.shadowBlur = k === 0 ? 18 : 8;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx * rings[k], ry * rings[k], 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 16 rotating celestial rune ticks
    const rot = time * 1.45;
    ctx.strokeStyle = 'rgba(254, 243, 199, 0.85)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 16; i++) {
      const a = rot + (i / 16) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      ctx.beginPath();
      ctx.moveTo(ca * rx * 0.78, sa * ry * 0.78);
      ctx.lineTo(ca * rx * 0.99, sa * ry * 0.99);
      ctx.stroke();
    }

    // Jagged molten-gold sky-fracture crack + branching splinters (echoes heaven_open.mp4!)
    if (br.crack && br.crack.main && br.crack.main.length > 1) {
      const crackA = p < 0.14 ? p / 0.14 : Math.pow(Math.max(0, 1 - (p - 0.14) / 0.65), 1.4);
      if (crackA > 0.02) {
        drawTaperedBolt(ctx, br.crack.main, br.crack.main.length, lerp(4.0, 1.0, p), 'rgba(254, 240, 138, 0.96)', '#F59E0B', crackA);
        for (const fk of br.crack.forks) {
          drawTaperedBolt(ctx, fk, fk.length, lerp(2.2, 0.6, p), 'rgba(254, 240, 138, 0.9)', '#F59E0B', crackA * 0.85);
        }
      }
    }
    ctx.restore();
  }

  function drawThunderBurstVfx(ctx, tb) {
    // Zone 2 (0.20 < absErr <= 0.46): Volumetric Violet-Indigo Storm Flash + Fractal Forked Lightning!
    const p = clamp(tb.life / tb.maxLife, 0, 1);
    const fade = p < 0.12 ? p / 0.12 : Math.pow(1 - (p - 0.12) / 0.88, 1.42);
    if (fade <= 0.01) return;

    ctx.save();
    ctx.translate(tb.x, tb.y);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = fade;

    // 1. Multi-lobe volumetric storm-cloud flash (lights up dark clouds organically — NO flat vector circles!)
    const lobes = [
      { ox: 0, oy: 0, r: lerp(34, 136, easeOutCubic(Math.min(1, p * 1.6))), a: 0.95 },
      { ox: -44, oy: -20, r: lerp(24, 92, easeOutCubic(p)), a: 0.52 },
      { ox: 48, oy: 18, r: lerp(22, 86, easeOutCubic(p)), a: 0.48 },
    ];
    for (const lb of lobes) {
      const g = ctx.createRadialGradient(lb.ox, lb.oy, 2, lb.ox, lb.oy, lb.r);
      g.addColorStop(0, `rgba(255, 255, 255, ${0.88 * lb.a})`);
      g.addColorStop(0.24, `rgba(221, 214, 254, ${0.68 * lb.a})`);
      g.addColorStop(0.56, `rgba(139, 92, 246, ${0.38 * lb.a})`);
      g.addColorStop(1, 'rgba(76, 29, 149, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(lb.ox, lb.oy, lb.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. High-detail 14-segment fractal branching violet-white & gold lightning whips + sub-forks!
    const grow = easeOutCubic(Math.min(1, p / 0.22));
    for (let b = 0; b < tb.bolts.length; b++) {
      const bolt = tb.bolts[b];
      const maxIdx = Math.max(2, Math.ceil(bolt.main.length * grow));
      const isGold = b % 3 === 1;
      const col = isGold ? 'rgba(254, 240, 138, 0.95)' : 'rgba(196, 181, 253, 0.96)';
      const sh = isGold ? '#F59E0B' : '#A78BFA';
      drawTaperedBolt(ctx, bolt.main, maxIdx, lerp(3.4, 1.0, p), col, sh, fade);
      if (grow > 0.52 && bolt.fork && bolt.fork.length > 1) {
        const fMax = Math.max(2, Math.ceil(bolt.fork.length * clamp((grow - 0.45) / 0.55, 0, 1)));
        drawTaperedBolt(ctx, bolt.fork, fMax, lerp(1.9, 0.55, p), col, sh, fade * 0.82);
      }
    }
    ctx.restore();
  }

  function drawInkCrescentVfx(ctx, ic) {
    // Zone 3 (0.46 < absErr <= 0.76): Calligraphic Song-Ink Celadon Crescent Sword-Wave!
    const p = clamp(ic.life / ic.maxLife, 0, 1);
    const travel = easeOutCubic(p);
    const fade = p < 0.14 ? p / 0.14 : Math.pow(1 - (p - 0.14) / 0.86, 1.35);
    if (fade <= 0.01) return;

    const dist = travel * 64;
    const cx = ic.x + Math.sin(ic.angle) * dist;
    const cy = ic.y - Math.cos(ic.angle) * dist;
    const span = lerp(52, 102, travel);
    const thickness = lerp(26, 10, p);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ic.angle);

    // 1. Soft atmospheric teal-jade bloom behind the crescent
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const glowG = ctx.createRadialGradient(0, -6, 6, 0, -6, span * 0.95);
    glowG.addColorStop(0, `rgba(94, 234, 212, ${0.34 * fade})`);
    glowG.addColorStop(0.55, `rgba(20, 184, 166, ${0.14 * fade})`);
    glowG.addColorStop(1, 'rgba(20, 184, 166, 0)');
    ctx.scale(1, 0.55);
    ctx.fillStyle = glowG;
    ctx.beginPath();
    ctx.arc(0, 0, span * 0.95, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 2. Dark Song-ink wash cloud wake trailing behind the crescent
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = fade * 0.55;
    ctx.fillStyle = '#042F2E';
    ctx.beginPath();
    ctx.moveTo(-span, 26);
    ctx.quadraticCurveTo(0, -16, span, 26);
    ctx.quadraticCurveTo(0, 14 + thickness * 1.15, -span, 26);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 3. Luminous celadon-jade crescent sword-wave arc
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = fade;
    const grad = ctx.createLinearGradient(-span, 0, span, 0);
    grad.addColorStop(0, 'rgba(94, 234, 212, 0)');
    grad.addColorStop(0.20, 'rgba(45, 212, 191, 0.88)');
    grad.addColorStop(0.5, 'rgba(240, 253, 250, 1)');
    grad.addColorStop(0.80, 'rgba(45, 212, 191, 0.88)');
    grad.addColorStop(1, 'rgba(94, 234, 212, 0)');

    ctx.fillStyle = grad;
    ctx.shadowColor = '#2DD4BF';
    ctx.shadowBlur = 24;
    ctx.beginPath();
    ctx.moveTo(-span, 18);
    ctx.quadraticCurveTo(0, -30, span, 18);
    ctx.quadraticCurveTo(0, -30 + thickness, -span, 18);
    ctx.closePath();
    ctx.fill();

    // 4. Razor silver-white crescent crest + secondary trailing silk aura
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)';
    ctx.lineWidth = lerp(2.8, 0.9, p);
    ctx.beginPath();
    ctx.moveTo(-span * 0.88, 12);
    ctx.quadraticCurveTo(0, -28, span * 0.88, 12);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(254, 240, 138, 0.62)';
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.moveTo(-span * 0.72, 20);
    ctx.quadraticCurveTo(0, -10, span * 0.72, 20);
    ctx.stroke();

    ctx.restore();
  }

  function drawMountainMistVfx(ctx, mw) {
    // Zone 4 (absErr > 0.76): Billowing Mountain-Sea Cloud Swirls + Sweeping Wind-Gust Ribbons!
    const p = clamp(mw.life / mw.maxLife, 0, 1);
    const spread = easeOutCubic(p);
    const fade = p < 0.14 ? p / 0.14 : Math.pow(1 - (p - 0.14) / 0.86, 1.25);
    if (fade <= 0.01) return;

    ctx.save();
    ctx.translate(mw.x, mw.y);
    ctx.globalCompositeOperation = 'lighter';

    // 1. 5 billowing soft cold-azure & silver cloud-mist puffs parting horizontally!
    for (const pf of mw.puffs) {
      const px = pf.dx * spread;
      const py = pf.dy * spread;
      const r = lerp(pf.r0, pf.r1, spread);
      const g = ctx.createRadialGradient(px, py, 2, px, py, r);
      g.addColorStop(0, `rgba(224, 242, 254, ${0.42 * pf.a * fade})`);
      g.addColorStop(0.48, `rgba(147, 197, 253, ${0.22 * pf.a * fade})`);
      g.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.save();
      ctx.translate(px, py);
      ctx.scale(1.45, 0.62);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 2. Twin tapered calligraphic wind-gust ribbons curling across the horizon clouds
    const span = lerp(32, mw.maxRx, spread);
    for (let k = 0; k < 2; k++) {
      const sign = k === 0 ? -1 : 1;
      const yOff = k === 0 ? -10 : 12;
      const grad = ctx.createLinearGradient(-span, 0, span, 0);
      grad.addColorStop(0, 'rgba(186, 230, 253, 0)');
      grad.addColorStop(0.32, `rgba(186, 230, 253, ${0.72 * fade})`);
      grad.addColorStop(0.55, `rgba(240, 249, 255, ${0.88 * fade})`);
      grad.addColorStop(1, 'rgba(147, 197, 253, 0)');

      ctx.strokeStyle = grad;
      ctx.shadowColor = '#38BDF8';
      ctx.shadowBlur = 12;
      ctx.lineWidth = lerp(2.8, 0.8, p);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-span, yOff + sign * 8);
      ctx.bezierCurveTo(
        -span * 0.35, yOff - sign * 24,
        span * 0.35, yOff + sign * 22,
        span, yOff - sign * 10
      );
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawCeladonSpiritSword(ctx, pivotX, pivotY, angle, len, alpha = 1.0, glowBoost = 0) {
    // Exquisite Song-dynasty celadon-jade & liquid-silver spirit sword matching heaven_open.mp4!
    ctx.save();
    ctx.translate(pivotX, pivotY);
    ctx.rotate(angle);
    ctx.globalAlpha = alpha;

    const guardY = -12;
    const tipY = guardY - len;
    const hiltBotY = 18;

    // Swirling translucent celadon-gold aura veil
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const aura = ctx.createLinearGradient(0, guardY, 0, tipY - 22);
    aura.addColorStop(0, `rgba(94, 234, 212, ${0.26 + glowBoost * 0.45})`);
    aura.addColorStop(0.55, `rgba(204, 251, 241, ${0.42 + glowBoost * 0.45})`);
    aura.addColorStop(1, `rgba(254, 240, 138, ${0.52 + glowBoost * 0.48})`);
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.moveTo(0, tipY - 18);
    ctx.quadraticCurveTo(10 + glowBoost * 6, guardY - len * 0.48, 6.5, guardY);
    ctx.lineTo(-6.5, guardY);
    ctx.quadraticCurveTo(-(10 + glowBoost * 6), guardY - len * 0.48, 0, tipY - 18);
    ctx.closePath();
    ctx.fill();

    // Delicate ethereal white-ink silk aura ribbon spiraling around the blade (echoes video 0.875s!)
    if (alpha > 0.7) {
      ctx.strokeStyle = `rgba(240, 253, 250, ${0.42 + glowBoost * 0.35})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      const ph = time * 8.5;
      for (let i = 0; i <= 14; i++) {
        const f = i / 14;
        const yy = lerp(guardY - 6, tipY + 14, f);
        const xx = Math.sin(f * Math.PI * 2.2 - ph) * (8.5 * (1 - f * 0.65));
        if (i === 0) ctx.moveTo(xx, yy);
        else ctx.lineTo(xx, yy);
      }
      ctx.stroke();
    }
    ctx.restore();

    // Slender translucent jade-silver blade right facet
    const br = ctx.createLinearGradient(0, tipY, 5, guardY);
    br.addColorStop(0, '#FFFFFF');
    br.addColorStop(0.32, '#CCFBF1');
    br.addColorStop(1, '#5EEAD4');
    ctx.fillStyle = br;
    ctx.beginPath();
    ctx.moveTo(0, tipY);
    ctx.lineTo(4.6, tipY + 18);
    ctx.lineTo(4.0, guardY);
    ctx.lineTo(0, guardY);
    ctx.closePath();
    ctx.fill();

    // Blade left facet (cool forged celadon shadow)
    const bl = ctx.createLinearGradient(-4.5, tipY, 0, guardY);
    bl.addColorStop(0, '#F0FDFA');
    bl.addColorStop(0.45, '#5EEAD4');
    bl.addColorStop(1, '#115E59');
    ctx.fillStyle = bl;
    ctx.beginPath();
    ctx.moveTo(0, tipY);
    ctx.lineTo(-4.6, tipY + 18);
    ctx.lineTo(-4.0, guardY);
    ctx.lineTo(0, guardY);
    ctx.closePath();
    ctx.fill();

    // Molten gold central spine ridge
    ctx.strokeStyle = glowBoost > 0.3 ? '#FFFFFF' : 'rgba(254, 240, 138, 0.9)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(0, tipY + 8);
    ctx.lineTo(0, guardY);
    ctx.stroke();

    // Ornate filigree gold crossguard (云纹金格)
    const gg = ctx.createLinearGradient(-15, guardY - 4, 15, guardY + 5);
    gg.addColorStop(0, '#B45309');
    gg.addColorStop(0.5, '#FEF08A');
    gg.addColorStop(1, '#B45309');
    ctx.fillStyle = gg;
    ctx.beginPath();
    ctx.moveTo(0, guardY - 7);
    ctx.lineTo(15, guardY - 2);
    ctx.lineTo(10, guardY + 4);
    ctx.lineTo(0, guardY + 2);
    ctx.lineTo(-10, guardY + 4);
    ctx.lineTo(-15, guardY - 2);
    ctx.closePath();
    ctx.fill();

    // Center celadon gem
    ctx.fillStyle = glowBoost > 0.3 ? '#FFFFFF' : '#99F6E4';
    ctx.beginPath();
    ctx.arc(0, guardY - 1, 2.3, 0, Math.PI * 2);
    ctx.fill();

    // Slender gold-wrapped jade hilt & glowing pommel
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(-2.4, guardY + 2, 4.8, hiltBotY - (guardY + 2));
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 1.0;
    for (let y = guardY + 6; y < hiltBotY - 1; y += 4.8) {
      ctx.beginPath();
      ctx.moveTo(-2.4, y);
      ctx.lineTo(2.4, y + 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.arc(0, hiltBotY + 1, 3.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawInkImpactFrame(ctx, layout) {
    // 0.14s Song-Dynasty High-Contrast Black & White Ink Impact Frame (黑白水墨冲击帧!)
    const p = clamp(1 - impactFrameT / 0.14, 0, 1);
    ctx.save();
    if (p < 0.52) {
      // Phase A: Stark sumi-e ink black void with blinding white-gold sky-cleaving calligraphy slash!
      ctx.fillStyle = '#04060C';
      ctx.fillRect(-20, -20, layout.w + 40, layout.h + 40);

      // Blinding pure-white vertical cleft tearing straight through the star-point
      ctx.strokeStyle = '#FFFFFF';
      ctx.shadowColor = '#FEF08A';
      ctx.shadowBlur = 32;
      ctx.lineWidth = lerp(22, 64, p / 0.52);
      ctx.beginPath();
      ctx.moveTo(layout.pivotX, layout.h + 20);
      ctx.lineTo(layout.pointX, -40);
      ctx.stroke();

      // Stark jagged white-gold glass fracture rays exploding from the solitary star-point
      ctx.lineWidth = 3.2;
      const dirs = [-2.6, -2.0, -1.2, -0.5, 0.35, 0.95, 1.85, 2.55];
      for (const ang of dirs) {
        ctx.beginPath();
        ctx.moveTo(layout.pointX, layout.pointY);
        const mx = layout.pointX + Math.cos(ang) * 95 + Math.sin(ang * 3) * 18;
        const my = layout.pointY + Math.sin(ang) * 95;
        ctx.lineTo(mx, my);
        ctx.lineTo(layout.pointX + Math.cos(ang) * 280, layout.pointY + Math.sin(ang) * 280);
        ctx.stroke();
      }
    } else {
      // Phase B: Brief pure-white blinding peak dissolving smoothly into Frame 0 of heaven_open.mp4!
      const fade = 1 - (p - 0.52) / 0.48;
      ctx.fillStyle = `rgba(255, 253, 244, ${fade * 0.92})`;
      ctx.fillRect(-20, -20, layout.w + 40, layout.h + 40);
    }
    ctx.restore();
  }

  function drawCalligraphyBanner(ctx, w, y, progress) {
    if (progress <= 0 || progress >= 1) return;
    const fadeIn = easeOutCubic(Math.min(1, progress / 0.24));
    const fadeOut = progress > 0.72 ? 1 - easeOutCubic((progress - 0.72) / 0.28) : 1;
    const alpha = fadeIn * fadeOut;
    if (alpha <= 0.01) return;

    ctx.save();
    ctx.globalAlpha = alpha;
    const sc = lerp(1.18, 1.0, fadeIn);
    ctx.translate(w * 0.5, y);
    ctx.scale(sc, sc);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 32px "Songti SC", "STSong", "Noto Serif SC", "PingFang SC", serif';
    ctx.shadowColor = 'rgba(180, 83, 9, 0.92)';
    ctx.shadowBlur = 22;

    const tg = ctx.createLinearGradient(0, -16, 0, 16);
    tg.addColorStop(0, '#FFFFFF');
    tg.addColorStop(0.5, '#FEF08A');
    tg.addColorStop(1, '#F59E0B');
    ctx.fillStyle = tg;
    ctx.fillText('一 剑 开 天 门', 0, 0);

    ctx.shadowBlur = 8;
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.72)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-128, 0);
    ctx.lineTo(-104, 0);
    ctx.moveTo(104, 0);
    ctx.lineTo(128, 0);
    ctx.stroke();
    ctx.restore();
  }

  function drawTopHud(ctx, layout) {
    if (cleanView) return;
    const { w, topSafe } = layout;
    const pillH = 28;
    const y = topSafe + 4;
    ctx.save();
    ctx.font = '800 12.5px "PingFang SC", "Microsoft YaHei", sans-serif';

    let label = '';
    if (isFeed) {
      label = '苍穹唯有一点 · 你几剑能开天门？';
    } else if (phase === 'open') {
      label = openStreak > 1
        ? `⚡ 连开 ${openStreak} 重天门 · 第 ${attempts} 剑成道`
        : `⚡ 第 ${attempts} 剑开天门`;
    } else if (attempts === 0) {
      label = stats.bestAttempts !== null
        ? `天心唯有一点 · 最佳 ${stats.bestAttempts} 剑`
        : '锁定天心一点 · 一剑开天门';
    } else {
      label = `第 ${attempts + (phase === 'aim' ? 1 : 0)} 剑` + (stats.bestAttempts !== null ? ` · 最佳 ${stats.bestAttempts} 剑` : ' · 苍穹未开');
    }

    const tw = ctx.measureText(label).width;
    const pw = tw + 26;
    const px = (w - pw) * 0.5;
    roundRectPath(ctx, px, y, pw, pillH, 999);
    ctx.fillStyle = phase === 'open' ? 'rgba(69, 26, 3, 0.52)' : 'rgba(8, 13, 28, 0.56)';
    ctx.fill();
    ctx.strokeStyle = phase === 'open' ? 'rgba(253, 224, 71, 0.65)' : 'rgba(148, 163, 184, 0.34)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = phase === 'open' ? '#FEF08A' : '#E2E8F0';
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
    ctx.fillStyle = 'rgba(8, 13, 26, 0.84)';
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
      return;
    }
    // Let the player drink in the full breathtaking sky-splitting & golden dragon emergence first!
    const revealAt = 6.2;
    const fade = easeOutCubic(clamp((phaseT - revealAt) / 0.65, 0, 1));
    if (fade <= 0.01) {
      retryBtnRect = null;
      cleanBtnRect = null;
      return;
    }

    const { w, botSafe } = layout;
    const cardW = Math.min(w - 24, 348);
    const cardH = 118;
    const cardX = (w - cardW) * 0.5;
    const cardY = botSafe - cardH - 6 + (1 - fade) * 20;

    ctx.save();
    ctx.globalAlpha = fade;
    roundRectPath(ctx, cardX, cardY, cardW, cardH, 18);
    const bg = ctx.createLinearGradient(cardX, cardY, cardX, cardY + cardH);
    bg.addColorStop(0, 'rgba(30, 18, 6, 0.72)');
    bg.addColorStop(1, 'rgba(15, 10, 4, 0.84)');
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.72)';
    ctx.lineWidth = 1.35;
    ctx.stroke();

    const rankTitle = attempts === 1
      ? '👑 一剑封神 · 苍穹洞开!'
      : attempts <= 3
        ? '⚡ 剑仙降世 · 一剑开天门!'
        : attempts <= 8
          ? '✨ 破境开天 · 仙途大开!'
          : '🔥 百折成剑 · 终开天门!';

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 16.5px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillStyle = '#FEF08A';
    ctx.fillText(rankTitle, w * 0.5, cardY + 24);

    const bestTxt = stats.bestAttempts !== null ? `最快 ${stats.bestAttempts} 剑` : `第 ${attempts} 剑`;
    ctx.font = '700 12px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillStyle = '#FDE68A';
    ctx.fillText(`第 ${attempts} 剑成道  ·  偏离 ${missCun.toFixed(1)} 寸  ·  ${bestTxt}`, w * 0.5, cardY + 47);

    const gap = 10;
    const totalW = cardW - 28;
    const cleanW = Math.round(totalW * 0.42);
    const retryW = totalW - cleanW - gap;
    const btnY = cardY + 66;
    const btnH = 39;

    cleanBtnRect = { x: cardX + 14, y: btnY, w: cleanW, h: btnH };
    retryBtnRect = { x: cardX + 14 + cleanW + gap, y: btnY, w: retryW, h: btnH };

    drawPillButton(ctx, cleanBtnRect, '🖼️ 净屏赏景', {
      bg: 'rgba(255, 251, 235, 0.14)',
      bgBottom: 'rgba(255, 251, 235, 0.08)',
      text: '#FEF3C7',
      border: 'rgba(253, 224, 71, 0.55)',
      fontSize: 13.5,
    });
    drawPillButton(ctx, retryBtnRect, '⚔️ 再斩天门', {
      bg: '#D97706',
      bgBottom: '#92400E',
      text: '#FFFBEB',
      border: 'rgba(254, 240, 138, 0.92)',
      fontSize: 14.5,
      shimmer: time,
    });
    ctx.restore();
  }

  function draw(ctx, w, h, safe, opts = {}) {
    const layout = computeLayout(w, h, safe, opts);
    retryBtnRect = null;
    cleanBtnRect = null;

    // =========================================================
    // FEED MODE: Cinema Hook Video (feed_hook.mp4) + 0ms Poster!
    // =========================================================
    if (isFeed) {
      ctx.fillStyle = '#070B14';
      ctx.fillRect(0, 0, w, h);
      const drewVid = drawMediaCover(ctx, feedVideo, layout);
      if (!drewVid) {
        drawMediaCover(ctx, imgs.feedPoster, layout);
      }
      // Subtle bottom dark mirror-water vignette so the Feed CTA button pops with museum contrast
      const vig = ctx.createLinearGradient(0, h * 0.72, 0, h);
      vig.addColorStop(0, 'rgba(6, 10, 20, 0)');
      vig.addColorStop(1, 'rgba(6, 10, 20, 0.72)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, h * 0.72, w, h * 0.28);

      drawTopHud(ctx, layout);
      return layout;
    }

    // =========================================================
    // DETAIL MODE: Seamless Hybrid Interactive Canvas + Cinema Video
    // =========================================================
    const sx = shakeAmp > 0.2 ? (Math.random() - 0.5) * shakeAmp * 2 : 0;
    const sy = shakeAmp > 0.2 ? (Math.random() - 0.5) * shakeAmp * 2 : 0;

    ctx.save();
    ctx.translate(sx, sy);
    ctx.fillStyle = '#070B14';
    ctx.fillRect(-20, -20, w + 40, h + 40);

    if (phase === 'open') {
      // 1. Background: Seamless heaven_open.mp4 -> holds gracefully on sky_open_finale.webp when finished!
      let drewVideo = false;
      if (openVideo && !openVideoEnded && openVideo.readyState >= 2 && (openVideoStarted || openVideo.currentTime > 0)) {
        drewVideo = drawMediaCover(ctx, openVideo, layout);
      }
      if (!drewVideo) {
        drawMediaCover(ctx, openVideoEnded || phaseT > 1.2 ? imgs.skyFinale : imgs.skyIdle, layout);
      }

      // Subtle living sunlit golden motes floating upward over the opened paradise
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const moteA = easeOutCubic(clamp((phaseT - 1.5) / 1.5, 0, 1));
      for (const m of motes) {
        const mx = m.x * w;
        const my = m.y * h;
        const tw = 0.45 + 0.55 * Math.sin(time * 2.8 + m.phase);
        ctx.fillStyle = `rgba(254, 249, 195, ${0.55 * tw * moteA})`;
        ctx.beginPath();
        ctx.arc(mx, my, m.r * 1.15, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Song-ink Black & White Impact Frame (first 0.14s hides decoder startup & multiplies strike awe!)
      if (impactFrameT > 0) {
        drawInkImpactFrame(ctx, layout);
      }
    } else {
      // 1. Exact Frame 0 Still (sky_idle.webp) — 100% pixel-identical to heaven_open.mp4!
      drawMediaCover(ctx, imgs.skyIdle, layout);

      // 2. Living Storm Atmosphere: subtle golden lightning bolts + delicate slanting rain streaks
      if (lightningFlash > 0.02 && lightningBolts.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        // Soft radial lightning illumination in upper storm vortex
        const lg = ctx.createRadialGradient(layout.pointX, layout.pointY, 10, layout.pointX, layout.pointY, w * 0.62);
        lg.addColorStop(0, `rgba(254, 240, 138, ${0.22 * lightningFlash})`);
        lg.addColorStop(0.6, `rgba(147, 197, 253, ${0.09 * lightningFlash})`);
        lg.addColorStop(1, 'rgba(147, 197, 253, 0)');
        ctx.fillStyle = lg;
        ctx.fillRect(0, 0, w, h * 0.6);

        ctx.strokeStyle = `rgba(254, 243, 199, ${0.72 * lightningFlash})`;
        ctx.shadowColor = '#F59E0B';
        ctx.shadowBlur = 12;
        ctx.lineWidth = 1.6;
        for (const bolt of lightningBolts) {
          ctx.beginPath();
          bolt.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
          ctx.stroke();
        }
        ctx.restore();
      }

      // Delicate slanting storm mist rain & floating embers
      ctx.save();
      ctx.strokeStyle = 'rgba(203, 213, 225, 0.14)';
      ctx.lineWidth = 0.9;
      for (const r of rainDrops) {
        const rx = r.x * w;
        const ry = r.y * h;
        ctx.globalAlpha = r.alpha;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - r.len * 0.18, ry + r.len);
        ctx.stroke();
      }
      ctx.restore();

      ctx.save();
      const lockedOn = phase === 'aim' && Math.abs(aimNorm) <= HIT_THRESHOLD;
      const resonance = phase === 'aim' ? clamp(1 - Math.abs(aimNorm) / 0.16, 0, 1) : 0;
      const resBoost = Math.max(resonance, lockFlash * 0.85);

      ctx.globalCompositeOperation = 'lighter';
      for (const m of motes) {
        if (m.y < 0.36) continue; // keep rising mist embers around mountain peak & cliff!
        const mx = m.x * w;
        const my = m.y * h;
        const tw = 0.4 + 0.6 * Math.sin(time * 3.0 + m.phase);
        if (resBoost > 0.15) {
          ctx.fillStyle = `rgba(254, 240, 138, ${(0.24 + resBoost * 0.42) * tw})`;
        } else {
          ctx.fillStyle = `rgba(153, 246, 228, ${0.24 * tw})`;
        }
        ctx.beginPath();
        ctx.arc(mx, my, m.r * (0.85 + resBoost * 0.45), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 2B. Atmospheric Cliff-Peak Spirit Aura during 天人感应 (no lines on person/sword!)
      if (resBoost > 0.04) {
        drawResonanceAtmosphere(ctx, layout, resBoost, lockedOn);
      }

      // 3. THE ONE SINGLE CELESTIAL STAR-POINT + 天人感应 · 剑心共鸣 (Astrolabe Ring + Sky Lightning)
      drawSingleStarPoint(ctx, layout.pointX, layout.pointY, resBoost, lockedOn);

      // 3B. Expanding Golden Resonance Ripple Rings triggered when blade crosses dead-center
      for (const rr of resonanceRings) {
        drawResonanceRing(ctx, rr);
      }

      // 4. 4-Zone Spatial Miss Impact VFX (zero dashed helper lines!)
      if (phase === 'miss') {
        if (barrierRipple) drawCelestialBarrierRipple(ctx, barrierRipple);
        if (thunderBurst) drawThunderBurstVfx(ctx, thunderBurst);
        if (inkCrescent) drawInkCrescentVfx(ctx, inkCrescent);
        if (mistWave) drawMountainMistVfx(ctx, mistWave);
      }

      // 5. Real CGI White-Robed Swordsman Holding & Swinging Fixed-Length Forged Steel Sword (100% pure, ZERO helper lines!)
      if (phase === 'aim') {
        drawRealCgiSwordsman(ctx, aimNorm, layout, lockedOn);

        // Minimalist bottom tap hint resting cleanly over the dark mirror-sea
        if (attempts === 0) {
          const hintA = 0.56 + 0.34 * Math.sin(time * 4.5);
          ctx.save();
          ctx.globalAlpha = hintA;
          ctx.font = '700 12.5px "PingFang SC", "Microsoft YaHei", sans-serif';
          ctx.fillStyle = '#E2E8F0';
          ctx.textAlign = 'center';
          ctx.shadowColor = 'rgba(0,0,0,0.85)';
          ctx.shadowBlur = 8;
          ctx.fillText('剑锋感应天心一点时 · 轻点屏幕出剑', w * 0.5, layout.botSafe - 12);
          ctx.restore();
        }
      } else if (phase === 'miss') {
        // Freeze the real CGI swordsman at the exact strike angle he released!
        drawRealCgiSwordsman(ctx, strikeNorm, layout, false);
      }
    }

    // Shared Sword-Beam Slash & Burst Particles (only during active strike, never while aiming!)
    if (beamSlash && impactFrameT <= 0) {
      const p = clamp(beamSlash.life / beamSlash.maxLife, 0, 1);
      const a = Math.pow(1 - p, 1.75);
      const bw = beamSlash.epic ? lerp(46, 8, easeOutCubic(p)) : lerp(15, 2, p);
      const beamPalette = beamSlash.epic
        ? { outer: `rgba(254, 240, 138, ${0.72 * a})`, shadow: '#F59E0B' }
        : missKind === 'barrier'
          ? { outer: `rgba(254, 240, 138, ${0.68 * a})`, shadow: '#F59E0B' }
          : missKind === 'thunder'
            ? { outer: `rgba(196, 181, 253, ${0.72 * a})`, shadow: '#8B5CF6' }
            : missKind === 'crescent'
              ? { outer: `rgba(94, 234, 212, ${0.68 * a})`, shadow: '#14B8A6' }
              : { outer: `rgba(147, 197, 253, ${0.58 * a})`, shadow: '#38BDF8' };

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      ctx.strokeStyle = beamPalette.outer;
      ctx.lineWidth = bw;
      ctx.shadowColor = beamPalette.shadow;
      ctx.shadowBlur = beamSlash.epic ? 30 : 18;
      ctx.beginPath();
      ctx.moveTo(beamSlash.x0, beamSlash.y0);
      ctx.lineTo(beamSlash.x1, beamSlash.y1);
      ctx.stroke();

      ctx.strokeStyle = `rgba(255, 255, 255, ${0.95 * a})`;
      ctx.lineWidth = Math.max(2, bw * 0.34);
      ctx.beginPath();
      ctx.moveTo(beamSlash.x0, beamSlash.y0);
      ctx.lineTo(beamSlash.x1, beamSlash.y1);
      ctx.stroke();
      ctx.restore();
    }

    if (particles.length > 0 && impactFrameT <= 0) {
      ctx.save();
      for (const p of particles) {
        const a = clamp(1 - p.life / p.maxLife, 0, 1);
        ctx.globalCompositeOperation = p.glow ? 'lighter' : 'source-over';
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        if (p.streak) {
          ctx.strokeStyle = p.color;
          ctx.lineWidth = p.r * 0.85;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - p.vx * 0.032, p.y - p.vy * 0.032);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // Impact Flash
    if (flashAlpha > 0.01 && impactFrameT <= 0) {
      ctx.save();
      ctx.fillStyle = flashColor;
      ctx.globalAlpha = flashAlpha;
      ctx.fillRect(-20, -20, w + 40, h + 40);
      ctx.restore();
    }

    ctx.restore(); // End screen shake

    // Grand golden calligraphy crest floating gracefully as the clouds part & star-ring glows (1.6s..4.3s)
    if (phase === 'open') {
      const bannerP = (phaseT - 1.65) / 2.65;
      drawCalligraphyBanner(ctx, w, layout.topSafe + 68, bannerP);
    }

    // Detail mode keeps the entire sky clean with zero top banner clutter!
    if (phase === 'miss') {
      drawMissBottomBar(ctx, layout);
    } else if (phase === 'open') {
      drawOpenVictoryPlaque(ctx, layout);
    }

    return layout;
  }

  function destroy() {
    audio.stopOpenAudio();
    for (const v of [openVideo, feedVideo]) {
      if (v) {
        try { v.pause(); v.removeAttribute('src'); v.load(); v.remove(); } catch (_) {}
      }
    }
  }

  // Deterministic QA test hooks for Playwright verification
  if (typeof window !== 'undefined') {
    window.__heavenGate = {
      getState: () => ({
        isFeed,
        phase,
        phaseT: Number(phaseT.toFixed(3)),
        attempts,
        openStreak,
        aimNorm: Number(aimNorm.toFixed(4)),
        strikeNorm: Number(strikeNorm.toFixed(4)),
        missKind,
        missCun,
        cleanView,
        swingOmega: getSwingOmega(),
        hitThreshold: HIT_THRESHOLD,
        openVideoReady: openVideo ? openVideo.readyState : -1,
        openVideoTime: openVideo ? Number(openVideo.currentTime.toFixed(2)) : -1,
        openVideoEnded,
        feedVideoReady: feedVideo ? feedVideo.readyState : -1,
        feedVideoTime: feedVideo ? Number(feedVideo.currentTime.toFixed(2)) : -1,
        imagesReady: isFeed
          ? (imgs.feedPoster.complete && imgs.feedPoster.naturalWidth > 0)
          : (imgs.skyIdle.complete && imgs.skyIdle.naturalWidth > 0
            && imgs.skyFinale.complete && imgs.skyFinale.naturalWidth > 0
            && imgs.swingSheet.complete && imgs.swingSheet.naturalWidth > 0),
      }),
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
          if (Math.abs(c) <= HIT_THRESHOLD) {
            lockFlash = 1.0;
          }
        }
      },
      _testStrike: () => {
        const l = computeLayout(window.innerWidth, window.innerHeight, { top: 44, bottom: window.innerHeight - 12 });
        triggerStrike(l);
      },
      _testSeekOpen: (sec) => {
        if (openVideo) {
          openVideo.currentTime = clamp(sec, 0, OPEN_VIDEO_DURATION - 0.05);
          openVideoStarted = true;
          openVideoEnded = sec >= OPEN_VIDEO_DURATION - 0.08;
        }
        phaseT = sec;
        impactFrameT = 0;
        flashAlpha = 0;
      },
      _testSeekFeed: (sec) => {
        if (feedVideo) {
          feedVideo.currentTime = clamp(sec, 0, 9.8);
        }
      },
      _testReset: (resetAttempts = true) => {
        testFreezeAim = false;
        resetToAim({ resetAttempts, playDraw: false });
      },
      _testToggleCleanView: (val) => { cleanView = typeof val === 'boolean' ? val : !cleanView; },
    };
  }

  return {
    audio,
    update,
    draw,
    onPointerDown,
    restartAll,
    destroy,
  };
}
