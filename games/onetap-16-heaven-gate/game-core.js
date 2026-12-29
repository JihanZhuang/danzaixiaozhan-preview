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
const BARRIER_MISS_LIMIT = 0.44; // hits the celestial golden Bagua barrier; beyond slices dark storm clouds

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
  let swingTrail = []; // Smooth calligraphic ink-and-jade swing arc history

  // Strike & miss VFX state
  let strikeNorm = 0;
  let strikeAngle = 0;
  let missKind = 'barrier'; // 'barrier' (golden Bagua star-ring deflect) | 'cloud' (cuts dark storm cloud)
  let missCun = 0;
  let missSide = 0;
  let barrierRipple = null;
  let cloudGash = null;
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
    cloudGash = null;
    beamSlash = null;
    particles = [];
    swingTrail = [];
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

    // Subtle forged-steel edge gleam hugging the REAL CGI sword blade (flares bright gold right at center!)
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    const sheen = ctx.createLinearGradient(pose.hiltX, pose.hiltY, pose.tipX, pose.tipY);
    if (lockedOn) {
      sheen.addColorStop(0, 'rgba(254, 240, 138, 0.55)');
      sheen.addColorStop(0.55, 'rgba(255, 255, 255, 0.88)');
      sheen.addColorStop(1, 'rgba(254, 240, 138, 0.95)');
    } else {
      sheen.addColorStop(0, 'rgba(153, 246, 228, 0.08)');
      sheen.addColorStop(0.6, 'rgba(204, 251, 241, 0.24)');
      sheen.addColorStop(1, 'rgba(255, 255, 255, 0.42)');
    }
    ctx.strokeStyle = sheen;
    ctx.lineWidth = lockedOn ? 4.2 : 1.8;
    ctx.shadowColor = lockedOn ? '#FEF08A' : '#5EEAD4';
    ctx.shadowBlur = lockedOn ? 18 : 6;
    ctx.beginPath();
    ctx.moveTo(pose.hiltX, pose.hiltY);
    ctx.lineTo(pose.tipX, pose.tipY);
    ctx.stroke();

    // Pinpoint star glint right at the real steel sword tip
    ctx.fillStyle = lockedOn ? '#FFFFFF' : 'rgba(240, 253, 250, 0.72)';
    ctx.beginPath();
    ctx.arc(pose.tipX, pose.tipY, lockedOn ? 3.8 : 2.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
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
      // MISS -> 天穹结界反震 / 剑气斩云 (Matches Feed Hook Video Aesthetic!)
      // ================================================================
      phase = 'miss';
      phaseT = 0;
      impactFrameT = 0.04;
      missKind = absErr <= BARRIER_MISS_LIMIT ? 'barrier' : 'cloud';
      shakeAmp = missKind === 'barrier' ? 11.0 : 5.5;
      flashAlpha = missKind === 'barrier' ? 0.28 : 0.16;
      flashColor = missKind === 'barrier' ? '#FEF08A' : '#CCFBF1';

      const dx = Math.sin(strikeAngle);
      const dy = -Math.cos(strikeAngle);
      const distToStarPlane = Math.hypot(hitX - pose.tipX, hitY - pose.tipY);
      const reach = missKind === 'barrier' ? distToStarPlane * 1.04 : Math.max(distToStarPlane * 1.35, layout.h * 0.72);
      beamSlash = {
        x0: pose.tipX,
        y0: pose.tipY,
        x1: pose.tipX + dx * reach,
        y1: pose.tipY + dy * reach,
        epic: false,
        life: 0,
        maxLife: 0.56,
      };

      if (missKind === 'barrier') {
        audio.play('gate_clang', 0.86, 0.98 + Math.random() * 0.05);
        // Elliptical horizontal golden Bagua celestial star-barrier ripple (exact echo of feed_hook.mp4!)
        barrierRipple = {
          x: hitX,
          y: hitY,
          life: 0,
          maxLife: 1.25,
          rxMax: clamp(layout.w * 0.44, 130, 185),
          ryMax: clamp(layout.w * 0.16, 46, 68),
        };
        spawnParticles(hitX, hitY, 44, {
          baseAng: Math.PI * 0.5,
          spread: Math.PI * 1.65,
          minSpd: 70, maxSpd: 310, minR: 1.3, maxR: 3.4,
          minLife: 0.45, maxLife: 1.25, gravity: 320, drag: 0.968,
          colors: ['#FFFFFF', '#FEF08A', '#FBBF24', '#F59E0B', '#99F6E4'],
          glow: true, streak: true, jitter: 10,
        });
      } else {
        audio.play('cloud_cut', 0.82, 0.96 + Math.random() * 0.07);
        cloudGash = {
          x: clamp(hitX, 24, layout.w - 24),
          y: hitY,
          angle: strikeAngle,
          len: 95,
          life: 0,
          maxLife: 0.95,
        };
        spawnParticles(clamp(hitX, 24, layout.w - 24), hitY, 26, {
          baseAng: -Math.PI * 0.5 + strikeAngle,
          spread: 1.5,
          minSpd: 55, maxSpd: 220, minR: 2.0, maxR: 5.0,
          minLife: 0.42, maxLife: 0.95, gravity: 30, drag: 0.94,
          colors: ['#CCFBF1', '#99F6E4', '#CBD5E1', '#FEF08A'],
          glow: true, streak: false, jitter: 18,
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

    // Floating stardust / golden motes
    const moteBoost = phase === 'open' ? 1.85 : 0.65;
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

    // Fast swinging sword physics
    if (phase === 'aim') {
      const omega = getSwingOmega();
      swingPhase += omega * step;
      aimNorm = Math.sin(swingPhase);
      swingTrail.push({ norm: aimNorm, alpha: 0.58 });
      if (swingTrail.length > 10) swingTrail.shift();
      for (const s of swingTrail) {
        s.alpha *= Math.pow(0.05, step);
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
    if (cloudGash) {
      cloudGash.life += step;
      if (cloudGash.life >= cloudGash.maxLife) cloudGash = null;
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

  function drawSingleStarPoint(ctx, px, py, lockedOn) {
    // STRICTLY ONE SINGLE POINT ("天门的命中点一定要只有一个点") layered cleanly onto sky_idle's star!
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const pulse = 0.88 + 0.12 * Math.sin(time * 6.8);
    const haloR = lockedOn ? 34 : 18 * pulse;

    const halo = ctx.createRadialGradient(px, py, 0.5, px, py, haloR);
    if (lockedOn) {
      halo.addColorStop(0, 'rgba(255, 255, 255, 1)');
      halo.addColorStop(0.28, 'rgba(254, 240, 138, 0.96)');
      halo.addColorStop(0.62, 'rgba(94, 234, 212, 0.42)');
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

    // Razor cross-glint strictly centered on the single point
    const armH = lockedOn ? 24 : 12 * pulse;
    const armV = lockedOn ? 34 : 16 * pulse;
    ctx.strokeStyle = lockedOn ? '#FFFFFF' : 'rgba(254, 249, 195, 0.88)';
    ctx.lineWidth = lockedOn ? 2.2 : 1.25;
    ctx.beginPath();
    ctx.moveTo(px - armH, py);
    ctx.lineTo(px + armH, py);
    ctx.moveTo(px, py - armV);
    ctx.lineTo(px, py + armV);
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(px, py, lockedOn ? 5.2 : 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawCelestialBarrierRipple(ctx, br) {
    // Perspective horizontal Golden Bagua Celestial Star-Barrier (matches feed_hook.mp4!)
    const p = clamp(br.life / br.maxLife, 0, 1);
    const grow = easeOutCubic(Math.min(1, p / 0.35));
    const fade = p < 0.25 ? p / 0.25 : Math.pow(1 - (p - 0.25) / 0.75, 1.35);
    if (fade <= 0.01) return;

    const rx = lerp(16, br.rxMax, grow);
    const ry = lerp(6, br.ryMax, grow);

    ctx.save();
    ctx.translate(br.x, br.y);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = fade;

    // Warm glowing radial shield disc
    const disc = ctx.createRadialGradient(0, 0, 4, 0, 0, rx);
    disc.addColorStop(0, 'rgba(255, 253, 232, 0.65)');
    disc.addColorStop(0.42, 'rgba(254, 240, 138, 0.28)');
    disc.addColorStop(0.78, 'rgba(245, 158, 11, 0.14)');
    disc.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = disc;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    // Concentric golden arcane rings (Bagua / star-astrolabe aesthetic!)
    const rings = [1.0, 0.76, 0.48];
    for (let k = 0; k < rings.length; k++) {
      ctx.strokeStyle = k === 0 ? 'rgba(254, 240, 138, 0.92)' : 'rgba(251, 191, 36, 0.65)';
      ctx.lineWidth = k === 0 ? 2.1 : 1.2;
      ctx.shadowColor = '#F59E0B';
      ctx.shadowBlur = k === 0 ? 14 : 6;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx * rings[k], ry * rings[k], 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 16 rotating celestial rune ticks between outer & mid ring
    const rot = time * 1.4;
    ctx.strokeStyle = 'rgba(254, 243, 199, 0.78)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 16; i++) {
      const a = rot + (i / 16) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      ctx.beginPath();
      ctx.moveTo(ca * rx * 0.78, sa * ry * 0.78);
      ctx.lineTo(ca * rx * 0.98, sa * ry * 0.98);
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

    ctx.save();
    ctx.globalAlpha = fade;
    roundRectPath(ctx, cardX, cardY, cardW, cardH, 18);
    ctx.fillStyle = 'rgba(8, 13, 26, 0.84)';
    ctx.fill();
    ctx.strokeStyle = missKind === 'barrier' ? 'rgba(251, 191, 36, 0.58)' : 'rgba(153, 246, 228, 0.42)';
    ctx.lineWidth = 1.25;
    ctx.stroke();

    const sideTxt = missSide < 0 ? '偏左' : '偏右';
    const title = missKind === 'barrier'
      ? (missCun <= 1.8 ? '✨ 仅差毫厘 · 天穹结界反震!' : '⚡ 触动星纹结界 · 苍穹未开')
      : '🌩️ 剑气斩偏 · 划破墨云';
    const sub = `第 ${attempts} 剑 · ${sideTxt} ${missCun.toFixed(1)} 寸 · 唯破天心一点方可开天门`;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 15.5px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillStyle = missKind === 'barrier' ? '#FEF08A' : '#CCFBF1';
    ctx.fillText(title, w * 0.5, cardY + 24);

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
      ctx.globalCompositeOperation = 'lighter';
      for (const m of motes) {
        if (m.y < 0.42) continue; // keep rising mist embers around mountain peak & sword!
        const mx = m.x * w;
        const my = m.y * h;
        const tw = 0.4 + 0.6 * Math.sin(time * 3.0 + m.phase);
        ctx.fillStyle = `rgba(153, 246, 228, ${0.24 * tw})`;
        ctx.beginPath();
        ctx.arc(mx, my, m.r * 0.85, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 3. THE ONE SINGLE CELESTIAL STAR-POINT (天心一点)
      const lockedOn = phase === 'aim' && Math.abs(aimNorm) <= HIT_THRESHOLD;
      drawSingleStarPoint(ctx, layout.pointX, layout.pointY, lockedOn);

      // 4. Miss Effects: Golden Bagua Celestial Barrier Ripple OR Cloud Gash + Offset Caliper
      if (phase === 'miss') {
        if (barrierRipple) drawCelestialBarrierRipple(ctx, barrierRipple);
        if (cloudGash) {
          const gp = clamp(cloudGash.life / cloudGash.maxLife, 0, 1);
          const ga = Math.pow(1 - gp, 1.5);
          ctx.save();
          ctx.translate(cloudGash.x, cloudGash.y);
          ctx.rotate(cloudGash.angle);
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = `rgba(153, 246, 228, ${0.85 * ga})`;
          ctx.shadowColor = '#2DD4BF';
          ctx.shadowBlur = 18;
          ctx.lineWidth = lerp(5, 1.2, gp);
          ctx.beginPath();
          ctx.moveTo(0, -cloudGash.len * 0.5);
          ctx.lineTo(0, cloudGash.len * 0.5);
          ctx.stroke();
          ctx.restore();
        }

        // Hairline precision ruler showing exact offset beside the solitary star-point
        const missPose = sampleSwingPose(strikeNorm, layout);
        const hitX = clamp(missPose.hitAtStarX, 22, w - 22);
        ctx.save();
        ctx.strokeStyle = 'rgba(254, 240, 138, 0.78)';
        ctx.lineWidth = 1.2;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(layout.pointX, layout.pointY);
        ctx.lineTo(hitX, layout.pointY);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.strokeStyle = missKind === 'barrier' ? '#FEF08A' : '#99F6E4';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(hitX - 5, layout.pointY - 5);
        ctx.lineTo(hitX + 5, layout.pointY + 5);
        ctx.moveTo(hitX + 5, layout.pointY - 5);
        ctx.lineTo(hitX - 5, layout.pointY + 5);
        ctx.stroke();
        ctx.restore();
      }

      // 5. Real CGI White-Robed Swordsman Holding & Swinging Fixed-Length Forged Steel Sword!
      if (phase === 'aim') {
        const pose = sampleSwingPose(aimNorm, layout);

        // 5A. Real feathered CGI swordsman + raised hands + flowing sleeves + rigid steel sword
        drawRealCgiSwordsman(ctx, aimNorm, layout, lockedOn);

        // 5B. Ultra-delicate ethereal sword-tip mist ribbon conveying fast sweep without sharp lines
        if (swingTrail.length >= 3) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          for (let i = 1; i < swingTrail.length; i++) {
            if (Math.abs(swingTrail[i].norm - swingTrail[i - 1].norm) > 0.35) continue;
            const p0 = sampleSwingPose(swingTrail[i - 1].norm, layout);
            const p1 = sampleSwingPose(swingTrail[i].norm, layout);
            const tFrac = i / (swingTrail.length - 1);
            const a = swingTrail[i].alpha * tFrac * 0.34;
            if (a < 0.015) continue;
            ctx.strokeStyle = lockedOn
              ? `rgba(254, 240, 138, ${a})`
              : `rgba(204, 251, 241, ${a})`;
            ctx.lineWidth = lerp(0.8, 2.8, tFrac);
            ctx.beginPath();
            ctx.moveTo(p0.tipX, p0.tipY);
            ctx.lineTo(p1.tipX, p1.tipY);
            ctx.stroke();
          }
          ctx.restore();
        }

        // 5C. Razor sword-intent sightline projecting directly from the REAL CGI sword tip!
        ctx.save();
        const rayG = ctx.createLinearGradient(pose.tipX, pose.tipY, pose.hitAtStarX, layout.pointY - 26);
        if (lockedOn) {
          rayG.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
          rayG.addColorStop(0.65, 'rgba(254, 240, 138, 0.92)');
          rayG.addColorStop(1, 'rgba(245, 158, 11, 0)');
        } else {
          rayG.addColorStop(0, 'rgba(153, 246, 228, 0.46)');
          rayG.addColorStop(0.68, 'rgba(204, 251, 241, 0.20)');
          rayG.addColorStop(1, 'rgba(204, 251, 241, 0)');
        }
        ctx.strokeStyle = rayG;
        ctx.lineWidth = lockedOn ? 2.4 : 1.2;
        ctx.setLineDash(lockedOn ? [] : [5, 5]);
        ctx.beginPath();
        ctx.moveTo(pose.tipX, pose.tipY);
        ctx.lineTo(pose.hitAtStarX + Math.sin(pose.angle) * 26, layout.pointY - 26);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();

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
          ctx.fillText('剑锋掠过天心一点时 · 轻点屏幕出剑', w * 0.5, layout.botSafe - 12);
          ctx.restore();
        }
      } else if (phase === 'miss') {
        // Freeze the real CGI swordsman at the exact strike angle he released!
        drawRealCgiSwordsman(ctx, strikeNorm, layout, false);
      }
    }

    // Shared Sword-Beam Slash & Burst Particles
    if (beamSlash && impactFrameT <= 0) {
      const p = clamp(beamSlash.life / beamSlash.maxLife, 0, 1);
      const a = Math.pow(1 - p, 1.7);
      const bw = beamSlash.epic ? lerp(46, 8, easeOutCubic(p)) : lerp(16, 2, p);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      ctx.strokeStyle = beamSlash.epic
        ? `rgba(254, 240, 138, ${0.72 * a})`
        : (missKind === 'barrier' ? `rgba(254, 240, 138, ${0.64 * a})` : `rgba(153, 246, 228, ${0.64 * a})`);
      ctx.lineWidth = bw;
      ctx.shadowColor = beamSlash.epic ? '#F59E0B' : '#2DD4BF';
      ctx.shadowBlur = beamSlash.epic ? 30 : 16;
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
      _testReset: (resetAttempts = true) => resetToAim({ resetAttempts, playDraw: false }),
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
