import { drawPillButton, roundRectPath, hitRect } from '../../shared/canvas-ui.js';

const STORAGE_KEY = 'onetap_heaven_gate_v1';

// Normalized doorway inner aperture on gate_frame.webp (864x1152 -> 648x864)
const GATE_ASPECT = 648 / 864; // 0.75
const INNER_X = 183 / 864;     // 0.2118
const INNER_Y = 233 / 1152;    // 0.2023
const INNER_W = 498 / 864;     // 0.5764
const INNER_H = 867 / 1152;    // 0.7526

// Fast sword oscillation & strict single-point threshold ("只有一个点，剑晃动比较快，比较难一击命中")
const BASE_SWING_OMEGA = 4.05;  // rad/s -> blisteringly crisp sweep (~0.77s side-to-side)
const HIT_THRESHOLD = 0.064;    // razor single-point bullseye window (~31.6ms crossing center!)
const CLOSE_MISS_LIMIT = 0.34;  // hits the colossal bronze door (sparks & scar); beyond cuts storm clouds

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
function easeOutQuint(t) {
  const k = 1 - clamp(t, 0, 1);
  return 1 - k * k * k * k * k;
}
function easeInOutQuart(t) {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 8 * x * x * x * x : 1 - Math.pow(-2 * x + 2, 4) / 2;
}

function loadImage(src) {
  const img = new Image();
  img.decoding = 'async';
  img.src = src;
  return img;
}

function createAudioBank() {
  const files = {
    sword_draw: './assets/sword_draw.mp3',
    sword_slash: './assets/sword_slash.mp3',
    gate_clang: './assets/gate_clang.mp3',
    cloud_cut: './assets/cloud_cut.mp3',
    heaven_open_epic: './assets/heaven_open_epic.mp3',
  };
  let ctx = null;
  let unlocked = false;
  const buffers = new Map();
  const loading = new Map();
  const htmlFallback = new Map();
  let activeEpicSrc = null;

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

  function stopEpic() {
    if (activeEpicSrc) {
      try { activeEpicSrc.stop(); } catch (_) {}
      activeEpicSrc = null;
    }
    const el = htmlFallback.get('heaven_open_epic');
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
        if (key === 'heaven_open_epic') stopEpic();
        const src = ac.createBufferSource();
        src.buffer = buf;
        src.playbackRate.value = rate;
        const g = ac.createGain();
        g.gain.value = vol;
        src.connect(g);
        g.connect(ac.destination);
        src.start(0);
        if (key === 'heaven_open_epic') {
          activeEpicSrc = src;
          src.onended = () => {
            if (activeEpicSrc === src) activeEpicSrc = null;
          };
        }
        return;
      } catch (_) {}
    }
    // Lightweight HTMLAudio fallback while WebAudio buffer decodes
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

  return { preload, unlock, play, stopEpic };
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

  // Bespoke painterly Xianxia artwork assets
  const imgs = {
    stormSky: loadImage('./assets/heaven_storm_sky.webp'),
    celestialRealm: loadImage('./assets/heaven_celestial_realm.webp'),
    gateFrame: loadImage('./assets/gate_frame.webp'),
    doorLeft: loadImage('./assets/gate_door_left.webp'),
    doorRight: loadImage('./assets/gate_door_right.webp'),
  };

  // Ambient deterministic drifting cloud puffs (wrap around gate pedestal base & cloud sea)
  const cloudBands = Array.from({ length: 14 }, (_, i) => ({
    xFrac: (i / 14) + ((i * 37) % 10) * 0.012,
    yOff: ((i % 3) - 1) * 18 + Math.sin(i * 1.9) * 10,
    rx: 64 + (i % 5) * 26,
    ry: 24 + (i % 4) * 10,
    speed: (i % 2 === 0 ? 1 : -1) * (0.012 + (i % 4) * 0.005),
    alpha: 0.34 + (i % 3) * 0.14,
  }));

  // Floating ambient sky dust & post-open golden heavenly motes
  const motes = Array.from({ length: 92 }, (_, i) => ({
    x: ((i * 97) % 1000) / 1000,
    y: ((i * 211) % 1000) / 1000,
    r: 1.0 + (i % 5) * 0.65,
    vy: 0.018 + (i % 7) * 0.008,
    vx: Math.sin(i * 2.1) * 0.012,
    phase: i * 0.77,
  }));

  // Soaring Spirit Cranes (仙鹤) visible once the Heavenly Gate opens
  const cranes = Array.from({ length: 9 }, (_, i) => ({
    x: 0.15 + ((i * 0.11) % 0.72),
    y: 0.16 + ((i * 0.067) % 0.36),
    vx: (i % 2 === 0 ? 1 : -1) * (0.022 + (i % 3) * 0.009),
    vy: -0.004 - (i % 3) * 0.002,
    scale: 0.65 + (i % 4) * 0.26,
    flapOffset: i * 1.4,
  }));

  // Core state
  let phase = 'aim'; // 'aim' | 'miss' | 'open'
  let time = 0;
  let phaseT = 0;
  let hitstopT = 0;

  let attempts = 0;          // Swords thrown in current attempt to open the gate
  let openStreak = 0;        // Consecutive Heavenly Gates opened
  let swingPhase = Math.random() * Math.PI * 2;
  let aimNorm = Math.sin(swingPhase); // [-1, 1]
  let swordAfterimages = [];

  // Strike result state
  let strikeNorm = 0;
  let strikeAngle = 0;
  let missKind = 'door';     // 'door' (close miss -> bronze sparks & scar) | 'cloud' (wide miss -> tears cloud)
  let missCun = 0;           // Distance off-center in poetic "寸" (0.0 - 15.0)
  let missSide = 0;          // -1 left, +1 right
  let swordScar = null;      // Persistent glowing scar on closed door during miss
  let cleanView = false;     // "净屏赏景" hides all bottom HUD so player admires pure opened Heavenly Gate

  // Visual FX state
  let shakeAmp = 0;
  let flashAlpha = 0;
  let flashColor = '#FFFDF5';
  let lightningTimer = 2.4;
  let lightningFlash = 0;
  let lightningSeed = 1;
  let particles = [];
  let spiritSwords = [];
  let shockwaves = [];
  let beamSlash = null;

  // Interactive button rects updated in draw()
  let retryBtnRect = null;
  let cleanBtnRect = null;

  // Feed auto-demo loop choreography
  let feedDemoStep = 0;      // 0 = miss demo, 1 = epic open demo
  let feedDemoTimer = 1.15;

  function getSwingOmega() {
    // Fast right out of the gate; even faster on consecutive gate openings
    return BASE_SWING_OMEGA + Math.min(1.15, openStreak * 0.28);
  }

  function resetToAim({ resetAttempts = false, playDraw = true } = {}) {
    phase = 'aim';
    phaseT = 0;
    hitstopT = 0;
    cleanView = false;
    swordScar = null;
    beamSlash = null;
    spiritSwords = [];
    shockwaves = [];
    particles = [];
    swordAfterimages = [];
    shakeAmp = 0;
    flashAlpha = 0;
    if (resetAttempts) {
      attempts = 0;
    }
    // Start swinging from an off-center angle so the player can't trivially mash frame-0
    const side = Math.random() < 0.5 ? -1 : 1;
    swingPhase = side * (0.85 + Math.random() * 0.55);
    aimNorm = Math.sin(swingPhase);
    audio.stopEpic();
    if (playDraw) {
      audio.play('sword_draw', 0.55, 1.0 + Math.random() * 0.06);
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

    const availH = (ctaTop ? ctaTop - 16 : botSafe - 16) - topSafe;
    const gateH = clamp(Math.min(availH * 0.62, (w * 0.84) / GATE_ASPECT), 235, 445);
    const gateW = gateH * GATE_ASPECT;
    const gateX = (w - gateW) * 0.5;
    const gateY = topSafe + Math.max(18, availH * (isFeed ? 0.045 : 0.065));

    const innerX = gateX + gateW * INNER_X;
    const innerY = gateY + gateH * INNER_Y;
    const innerW = gateW * INNER_W;
    const innerH = gateH * INNER_H;

    // The ONE SINGLE HIT POINT — dead center between the two carved dragon knockers on the vertical seam
    const pointX = gateX + gateW * 0.5;
    const pointY = innerY + innerH * 0.50;

    // Bottom sword altar & pivot (generous breathing room above bottom tap hint)
    const pivotX = w * 0.5;
    const pivotY = ctaTop ? ctaTop - 26 : botSafe - 58;
    const swordLen = clamp(Math.min(h * 0.172, (pivotY - pointY) * 0.43), 90, 134);

    // Exact swing angle span so the sword-intent ray sweeps briskly across the entire gate + storm clouds
    const dyToPoint = Math.max(140, pivotY - pointY);
    const maxSweepPx = Math.min(w * 0.465, gateW * 0.68);
    const maxAngle = clamp(Math.atan(maxSweepPx / dyToPoint), 0.36, 0.56);

    return {
      w, h, safe, topSafe, botSafe, ctaTop,
      gateX, gateY, gateW, gateH,
      innerX, innerY, innerW, innerH,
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
        r: lerp(cfg.minR ?? 1.5, cfg.maxR ?? 4.2, Math.random()),
        life: 0,
        maxLife: lerp(cfg.minLife ?? 0.35, cfg.maxLife ?? 0.95, Math.random()),
        gravity: cfg.gravity ?? 280,
        drag: cfg.drag ?? 0.965,
        color: cfg.colors[i % cfg.colors.length],
        glow: !!cfg.glow,
        streak: !!cfg.streak,
      });
    }
  }

  function triggerStrike(layout) {
    if (phase !== 'aim' || !layout) return;
    attempts += 1;
    strikeNorm = aimNorm;
    strikeAngle = strikeNorm * layout.maxAngle;

    const absErr = Math.abs(strikeNorm);
    const hitPointX = layout.pivotX + Math.tan(strikeAngle) * layout.dyToPoint;
    const hitPointY = layout.pointY;

    // Convert normalized error to poetic martial arts distance "寸" (0.0 - 12.0寸)
    missCun = Math.round(absErr * 14.5 * 10) / 10;
    missSide = strikeNorm < 0 ? -1 : 1;

    // Always play crisp flying-sword cry on release
    audio.play('sword_slash', 0.78, 0.98 + Math.random() * 0.06);

    if (absErr <= HIT_THRESHOLD) {
      // =====================================================
      // BULLSEYE ON THE SINGLE POINT -> 一剑开天门 (EPIC!!)
      // =====================================================
      phase = 'open';
      phaseT = 0;
      hitstopT = 0.16;
      openStreak += 1;
      cleanView = false;
      shakeAmp = 22;
      flashAlpha = 0.96;
      flashColor = '#FFFDF2';

      // Save personal records
      stats.totalOpens += 1;
      if (stats.bestAttempts === null || attempts < stats.bestAttempts) {
        stats.bestAttempts = attempts;
      }
      if (stats.bestCun === null || missCun < stats.bestCun) {
        stats.bestCun = missCun;
      }
      saveStats(stats);

      audio.play('heaven_open_epic', 0.96, 1.0);

      // Blinding vertical sword-beam piercing from bottom altar straight into infinite heaven
      beamSlash = {
        x0: layout.pivotX,
        y0: layout.pivotY,
        x1: layout.pointX,
        y1: -80,
        epic: true,
        life: 0,
        maxLife: 1.45,
      };

      // Concentric golden Bagua / celestial shockwaves bursting from the single point
      shockwaves.push(
        { x: layout.pointX, y: layout.pointY, r: 8, maxR: Math.max(layout.w, layout.h) * 0.92, life: 0, maxLife: 0.95, color: '#FEF08A', width: 6 },
        { x: layout.pointX, y: layout.pointY, r: 4, maxR: Math.max(layout.w, layout.h) * 0.72, life: -0.14, maxLife: 1.05, color: '#67E8F9', width: 4 },
        { x: layout.pointX, y: layout.pointY, r: 10, maxR: Math.max(layout.w, layout.h) * 1.15, life: -0.28, maxLife: 1.25, color: '#F59E0B', width: 3.5 }
      );

      // 26 Spirit Flying Swords (万剑朝宗) roaring skyward flanking both sides of the heavenly rift!
      spiritSwords = [];
      for (let i = 0; i < 26; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const lane = 26 + Math.floor(i / 2) * 15 + Math.random() * 14;
        spiritSwords.push({
          x: layout.pointX + side * lane,
          y: layout.h + 40 + (i * 28) + Math.random() * 80,
          vx: side * (16 + Math.random() * 38),
          vy: -(680 + Math.random() * 440),
          len: 34 + Math.random() * 28,
          delay: 0.14 + (i % 9) * 0.055,
          life: 0,
          hue: i % 3 === 0 ? '#67E8F9' : '#FDE68A',
        });
      }

      // Massive burst of shattered seal gold shards + celestial sparks
      spawnParticles(layout.pointX, layout.pointY, 72, {
        minSpd: 90, maxSpd: 520, minR: 1.8, maxR: 5.2,
        minLife: 0.55, maxLife: 1.75, gravity: 65, drag: 0.96,
        colors: ['#FFFFFF', '#FEF08A', '#F59E0B', '#67E8F9', '#FDE68A'],
        glow: true, streak: true, jitter: 8,
      });
    } else {
      // =====================================================
      // MISS -> 天门未开 (Close door scar vs Wide cloud cleave)
      // =====================================================
      phase = 'miss';
      phaseT = 0;
      hitstopT = 0.055;
      missKind = absErr <= CLOSE_MISS_LIMIT ? 'door' : 'cloud';
      shakeAmp = missKind === 'door' ? 11.5 : 6.0;
      flashAlpha = missKind === 'door' ? 0.34 : 0.22;
      flashColor = missKind === 'door' ? '#FDE68A' : '#BAE6FD';

      // Project slash line all the way through the target plane
      const dx = Math.sin(strikeAngle);
      const dy = -Math.cos(strikeAngle);
      const reach = missKind === 'door' ? layout.dyToPoint * 1.16 : layout.h * 1.15;
      beamSlash = {
        x0: layout.pivotX,
        y0: layout.pivotY,
        x1: layout.pivotX + dx * reach,
        y1: layout.pivotY + dy * reach,
        epic: false,
        life: 0,
        maxLife: 0.58,
      };

      if (missKind === 'door') {
        audio.play('gate_clang', 0.86, 0.97 + Math.random() * 0.06);
        // Glowing scorched sword scar etched onto the closed bronze door
        swordScar = {
          x: hitPointX,
          y: hitPointY,
          angle: strikeAngle,
          len: 54 + Math.random() * 24,
        };
        shockwaves.push({
          x: hitPointX, y: hitPointY, r: 4, maxR: 72,
          life: 0, maxLife: 0.42, color: '#FBBF24', width: 2.5,
        });
        spawnParticles(hitPointX, hitPointY, 34, {
          baseAng: Math.PI * 0.5 - strikeAngle * 0.5,
          spread: Math.PI * 1.5,
          minSpd: 90, maxSpd: 340, minR: 1.4, maxR: 3.4,
          minLife: 0.35, maxLife: 0.95, gravity: 460, drag: 0.97,
          colors: ['#FFFFFF', '#FDE047', '#FB923C', '#F59E0B'],
          glow: true, streak: true, jitter: 5,
        });
      } else {
        audio.play('cloud_cut', 0.82, 0.95 + Math.random() * 0.08);
        spawnParticles(hitPointX, hitPointY, 24, {
          baseAng: -Math.PI * 0.5 + strikeAngle,
          spread: 1.4,
          minSpd: 60, maxSpd: 240, minR: 2.0, maxR: 5.5,
          minLife: 0.45, maxLife: 1.0, gravity: 40, drag: 0.94,
          colors: ['#E0F2FE', '#7DD3FC', '#CBD5E1', '#FDE68A'],
          glow: true, streak: false, jitter: 16,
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
      // Snappy zero-friction tap anywhere after 0.34s to immediately draw the next sword!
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

    // Ambient distant storm lightning when gate is still closed
    if (phase !== 'open') {
      lightningTimer -= step;
      if (lightningTimer <= 0) {
        lightningFlash = 0.72 + Math.random() * 0.28;
        lightningSeed = Math.floor(Math.random() * 10000);
        lightningTimer = 2.6 + Math.random() * 3.8;
      }
      if (lightningFlash > 0) {
        lightningFlash = Math.max(0, lightningFlash - step * 3.6);
      }
    } else {
      lightningFlash = 0;
    }

    // Drift cloud bands & floating dust/gold motes
    for (const c of cloudBands) {
      c.xFrac = (c.xFrac + c.speed * step + 1.4) % 1.4;
    }
    const moteBoost = phase === 'open' ? 2.4 : 0.75;
    for (const m of motes) {
      m.y -= m.vy * moteBoost * step;
      m.x += Math.sin(time * 0.7 + m.phase) * m.vx * step;
      if (m.y < -0.04) {
        m.y = 1.04;
        m.x = (m.x + 0.37) % 1;
      }
    }
    if (phase === 'open') {
      for (const cr of cranes) {
        cr.x += cr.vx * step;
        cr.y += cr.vy * step;
        if (cr.x < -0.08) cr.x = 1.08;
        if (cr.x > 1.08) cr.x = -0.08;
        if (cr.y < 0.06) cr.y = 0.46;
      }
    }

    // Hitstop freeze for impact weight
    if (hitstopT > 0) {
      hitstopT = Math.max(0, hitstopT - step);
      return;
    }

    phaseT += step;
    if (shakeAmp > 0) shakeAmp = Math.max(0, shakeAmp - step * (phase === 'open' ? 14 : 26));
    if (flashAlpha > 0) flashAlpha = Math.max(0, flashAlpha - step * (phase === 'open' ? 1.55 : 2.6));

    // Fast swinging sword physics in aim phase
    if (phase === 'aim') {
      const omega = getSwingOmega();
      swingPhase += omega * step;
      aimNorm = Math.sin(swingPhase);

      // Keep crisp blade motion-trail afterimages to communicate blistering speed!
      swordAfterimages.push({ norm: aimNorm, alpha: 0.42 });
      if (swordAfterimages.length > 7) swordAfterimages.shift();
      for (const a of swordAfterimages) {
        a.alpha *= Math.pow(0.08, step);
      }

      // Feed auto-demo loop: dramatic close-miss -> then EPIC ONE SWORD OPENS HEAVENLY GATE!
      if (isFeed && layout) {
        feedDemoTimer -= step;
        if (feedDemoTimer <= 0) {
          if (feedDemoStep === 0) {
            // Wait until sword swings near a dramatic close miss (-0.18)
            if (Math.abs(aimNorm - (-0.18)) < 0.07) {
              aimNorm = -0.18;
              triggerStrike(layout);
              feedDemoStep = 1;
              feedDemoTimer = 1.55;
            }
          } else {
            // Wait until sword whips dead-center across the single point!
            if (Math.abs(aimNorm) < 0.055) {
              aimNorm = 0.008;
              triggerStrike(layout);
              feedDemoStep = 0;
              feedDemoTimer = 4.6;
            }
          }
        }
      }
    } else if (isFeed && layout) {
      feedDemoTimer -= step;
      if (feedDemoTimer <= 0) {
        resetToAim({ resetAttempts: phase === 'open', playDraw: false });
        feedDemoTimer = 0.72;
      }
    }

    // Update beam slash
    if (beamSlash) {
      beamSlash.life += step;
      if (beamSlash.life >= beamSlash.maxLife) beamSlash = null;
    }

    // Update shockwaves
    for (let i = shockwaves.length - 1; i >= 0; i--) {
      const sw = shockwaves[i];
      sw.life += step;
      if (sw.life >= sw.maxLife) shockwaves.splice(i, 1);
    }

    // Update Spirit Flying Swords (万剑朝宗)
    for (let i = spiritSwords.length - 1; i >= 0; i--) {
      const s = spiritSwords[i];
      s.life += step;
      if (s.life > s.delay) {
        s.x += s.vx * step;
        s.y += s.vy * step;
        if (s.y < -120) spiritSwords.splice(i, 1);
      }
    }

    // Update particles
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
  // Drawing Helpers
  // -------------------------------------------------------
  function drawCoverImage(ctx, img, x, y, w, h, zoom = 1.0, offsetY = 0) {
    if (!img || !img.complete || img.naturalWidth === 0) return false;
    const iw = img.naturalWidth;
    const ih = img.naturalHeight;
    const scale = Math.max(w / iw, h / ih) * zoom;
    const dw = iw * scale;
    const dh = ih * scale;
    ctx.drawImage(img, x + (w - dw) * 0.5, y + (h - dh) * 0.5 + offsetY, dw, dh);
    return true;
  }

  function drawVolumetricGodRays(ctx, originX, originY, w, h, intensity) {
    if (intensity <= 0.01) return;
    // Blazing peak during opening surge (0.3s..1.2s), then settles into filmic translucent sunbeams
    // so the floating golden palaces & heavenly stairway remain vivid and never blow out to white!
    const surge = Math.exp(-Math.max(0, phaseT - 0.35) * 1.95);
    const rayStrength = intensity * (0.42 + 0.58 * surge);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const rayCount = 11;
    for (let i = 0; i < rayCount; i++) {
      const baseAngle = Math.PI * 0.5 + ((i - (rayCount - 1) * 0.5) / (rayCount * 0.5)) * 1.02;
      const sway = Math.sin(time * (0.42 + (i % 4) * 0.13) + i * 1.7) * 0.04;
      const ang = baseAngle + sway;
      const halfSpread = (0.036 + (i % 3) * 0.018) * (0.78 + 0.28 * rayStrength);
      const len = Math.max(w, h) * 1.45;
      const pulse = 0.68 + 0.32 * Math.sin(time * 1.15 + i * 2.1);
      const a = rayStrength * pulse * (i % 2 === 0 ? 0.145 : 0.085);

      const x1 = originX + Math.cos(ang - halfSpread) * len;
      const y1 = originY + Math.sin(ang - halfSpread) * len;
      const x2 = originX + Math.cos(ang + halfSpread) * len;
      const y2 = originY + Math.sin(ang + halfSpread) * len;

      const grad = ctx.createRadialGradient(originX, originY, 16, originX, originY, len * 0.80);
      grad.addColorStop(0, `rgba(255, 250, 224, ${a * 1.15})`);
      grad.addColorStop(0.36, `rgba(253, 224, 120, ${a * 0.72})`);
      grad.addColorStop(0.74, `rgba(245, 158, 11, ${a * 0.22})`);
      grad.addColorStop(1, 'rgba(245, 158, 11, 0)');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(originX, originY);
      ctx.lineTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.closePath();
      ctx.fill();
    }

    // Subtle warm golden crown halo at top of opened portal (strong on burst, delicate after settling)
    const coreR = Math.max(w, h) * (0.20 + 0.16 * surge);
    const coreAlpha = intensity * (0.22 + 0.56 * surge);
    const coreG = ctx.createRadialGradient(originX, originY, 4, originX, originY, coreR);
    coreG.addColorStop(0, `rgba(255, 254, 240, ${coreAlpha})`);
    coreG.addColorStop(0.34, `rgba(254, 240, 138, ${coreAlpha * 0.55})`);
    coreG.addColorStop(0.70, `rgba(251, 191, 36, ${coreAlpha * 0.16})`);
    coreG.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = coreG;
    ctx.beginPath();
    ctx.arc(originX, originY, coreR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawCloudSea(ctx, w, baseY, goldenMix) {
    ctx.save();
    for (const c of cloudBands) {
      const cx = (c.xFrac - 0.2) * w;
      const cy = baseY + c.yOff;
      const r0 = Math.round(lerp(24, 255, goldenMix));
      const g0 = Math.round(lerp(33, 246, goldenMix));
      const b0 = Math.round(lerp(56, 224, goldenMix));
      const r1 = Math.round(lerp(13, 245, goldenMix));
      const g1 = Math.round(lerp(20, 200, goldenMix));
      const b1 = Math.round(lerp(38, 128, goldenMix));

      const grad = ctx.createRadialGradient(cx, cy - c.ry * 0.25, c.ry * 0.15, cx, cy, c.rx);
      grad.addColorStop(0, `rgba(${r0}, ${g0}, ${b0}, ${c.alpha * (0.95 - goldenMix * 0.22)})`);
      grad.addColorStop(0.58, `rgba(${r1}, ${g1}, ${b1}, ${c.alpha * 0.55})`);
      grad.addColorStop(1, `rgba(${r1}, ${g1}, ${b1}, 0)`);

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(cx, cy, c.rx, c.ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawSpiritCranes(ctx, w, h, alpha) {
    if (alpha <= 0.02) return;
    ctx.save();
    ctx.strokeStyle = `rgba(255, 253, 240, ${0.86 * alpha})`;
    ctx.shadowColor = 'rgba(254, 240, 138, 0.9)';
    ctx.shadowBlur = 8;
    ctx.lineCap = 'round';
    for (const cr of cranes) {
      const cx = cr.x * w;
      const cy = cr.y * h;
      const s = 9.5 * cr.scale;
      const flap = Math.sin(time * 4.2 + cr.flapOffset) * s * 0.52;
      const dir = cr.vx >= 0 ? 1 : -1;
      ctx.lineWidth = 1.8 * cr.scale;
      ctx.beginPath();
      // Left & right graceful crane wings
      ctx.moveTo(cx - s * 1.15, cy - flap * 0.9);
      ctx.quadraticCurveTo(cx - s * 0.45, cy - s * 0.48 - flap * 0.35, cx, cy);
      ctx.quadraticCurveTo(cx + s * 0.45, cy - s * 0.48 - flap * 0.35, cx + s * 1.15, cy - flap * 0.9);
      ctx.stroke();
      // Slender crane neck/tail glint
      ctx.lineWidth = 1.2 * cr.scale;
      ctx.beginPath();
      ctx.moveTo(cx - dir * s * 0.45, cy + s * 0.14);
      ctx.lineTo(cx + dir * s * 0.65, cy - s * 0.06);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawSingleCelestialPoint(ctx, px, py, lockedOn) {
    // STRICTLY ONE SINGLE POINT ("天门的命中点一定要只有一个点") — no extra rings or clutter!
    ctx.save();
    const pulse = 0.86 + 0.14 * Math.sin(time * 7.2);
    const haloR = lockedOn ? 24 : 15 * pulse;

    ctx.globalCompositeOperation = 'lighter';
    const halo = ctx.createRadialGradient(px, py, 0.5, px, py, haloR);
    if (lockedOn) {
      halo.addColorStop(0, 'rgba(255, 255, 255, 1)');
      halo.addColorStop(0.28, 'rgba(254, 240, 138, 0.95)');
      halo.addColorStop(0.65, 'rgba(245, 158, 11, 0.42)');
      halo.addColorStop(1, 'rgba(245, 158, 11, 0)');
    } else {
      halo.addColorStop(0, 'rgba(255, 252, 232, 0.96)');
      halo.addColorStop(0.32, 'rgba(251, 191, 36, 0.58)');
      halo.addColorStop(0.70, 'rgba(56, 189, 248, 0.18)');
      halo.addColorStop(1, 'rgba(56, 189, 248, 0)');
    }
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(px, py, haloR, 0, Math.PI * 2);
    ctx.fill();

    // Razor-crisp 4-point star glint strictly centered on the single point
    const arm = lockedOn ? 16 : 9.5 * pulse;
    const armV = lockedOn ? 22 : 12.5 * pulse;
    ctx.strokeStyle = lockedOn ? '#FFFFFF' : 'rgba(254, 243, 199, 0.92)';
    ctx.lineWidth = lockedOn ? 2.1 : 1.35;
    ctx.beginPath();
    ctx.moveTo(px - arm, py);
    ctx.lineTo(px + arm, py);
    ctx.moveTo(px, py - armV);
    ctx.lineTo(px, py + armV);
    ctx.stroke();

    // The ONE crisp tiny pinpoint core itself (3.8px radius)
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(px, py, lockedOn ? 4.8 : 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawImmortalSword(ctx, pivotX, pivotY, angle, len, alpha = 1.0, glowBoost = 0) {
    ctx.save();
    ctx.translate(pivotX, pivotY);
    ctx.rotate(angle);
    ctx.globalAlpha = alpha;

    // Blade runs upward from y = -18 to y = -(len + 18)
    const guardY = -20;
    const tipY = guardY - len;
    const hiltBotY = 18;

    // Luminous teal-gold sword-qi aura surrounding the blade
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const aura = ctx.createLinearGradient(0, guardY, 0, tipY - 18);
    aura.addColorStop(0, `rgba(56, 189, 248, ${0.28 + glowBoost * 0.45})`);
    aura.addColorStop(0.55, `rgba(186, 230, 253, ${0.38 + glowBoost * 0.5})`);
    aura.addColorStop(1, `rgba(254, 240, 138, ${0.46 + glowBoost * 0.5})`);
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.moveTo(0, tipY - 14);
    ctx.quadraticCurveTo(10 + glowBoost * 5, guardY - len * 0.45, 7, guardY);
    ctx.lineTo(-7, guardY);
    ctx.quadraticCurveTo(-(10 + glowBoost * 5), guardY - len * 0.45, 0, tipY - 14);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Steel blade right facet (bright silver-cyan gleam)
    const bladeRight = ctx.createLinearGradient(0, tipY, 5, guardY);
    bladeRight.addColorStop(0, '#FFFFFF');
    bladeRight.addColorStop(0.35, '#E0F2FE');
    bladeRight.addColorStop(1, '#7DD3FC');
    ctx.fillStyle = bladeRight;
    ctx.beginPath();
    ctx.moveTo(0, tipY);
    ctx.lineTo(5.6, tipY + 20);
    ctx.lineTo(4.8, guardY);
    ctx.lineTo(0, guardY);
    ctx.closePath();
    ctx.fill();

    // Steel blade left facet (cool forged steel shadow)
    const bladeLeft = ctx.createLinearGradient(-5, tipY, 0, guardY);
    bladeLeft.addColorStop(0, '#F8FAFC');
    bladeLeft.addColorStop(0.45, '#94A3B8');
    bladeLeft.addColorStop(1, '#334155');
    ctx.fillStyle = bladeLeft;
    ctx.beginPath();
    ctx.moveTo(0, tipY);
    ctx.lineTo(-5.6, tipY + 20);
    ctx.lineTo(-4.8, guardY);
    ctx.lineTo(0, guardY);
    ctx.closePath();
    ctx.fill();

    // Central golden ridge & mystic rune glow along the spine
    ctx.strokeStyle = glowBoost > 0.3 ? '#FEF08A' : 'rgba(253, 224, 71, 0.85)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(0, tipY + 10);
    ctx.lineTo(0, guardY);
    ctx.stroke();

    // Ornate Chinese winged bronze-gold crossguard (剑格)
    const guardG = ctx.createLinearGradient(-16, guardY - 4, 16, guardY + 5);
    guardG.addColorStop(0, '#92400E');
    guardG.addColorStop(0.5, '#FDE047');
    guardG.addColorStop(1, '#92400E');
    ctx.fillStyle = guardG;
    ctx.beginPath();
    ctx.moveTo(0, guardY - 8);
    ctx.lineTo(17, guardY - 2);
    ctx.lineTo(12, guardY + 5);
    ctx.lineTo(0, guardY + 3);
    ctx.lineTo(-12, guardY + 5);
    ctx.lineTo(-17, guardY - 2);
    ctx.closePath();
    ctx.fill();

    // Center jade jewel inlaid in guard
    ctx.fillStyle = glowBoost > 0.3 ? '#FFFFFF' : '#38BDF8';
    ctx.beginPath();
    ctx.arc(0, guardY - 1, 2.7, 0, Math.PI * 2);
    ctx.fill();

    // Wrapped dark-jade hilt (剑柄)
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(-3.1, guardY + 3, 6.2, hiltBotY - (guardY + 3));
    ctx.strokeStyle = '#D97706';
    ctx.lineWidth = 1.1;
    for (let y = guardY + 7; y < hiltBotY - 2; y += 5.5) {
      ctx.beginPath();
      ctx.moveTo(-3.1, y);
      ctx.lineTo(3.1, y + 2.2);
      ctx.stroke();
    }

    // Golden pommel & flowing crimson-gold sword tassel (剑穗)
    ctx.fillStyle = '#FBBF24';
    ctx.beginPath();
    ctx.arc(0, hiltBotY + 2, 4.4, 0, Math.PI * 2);
    ctx.fill();

    const tasselSway = -angle * 16 + Math.sin(time * 9.5) * 4;
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(0, hiltBotY + 6);
    ctx.quadraticCurveTo(tasselSway * 0.5, hiltBotY + 15, tasselSway, hiltBotY + 24);
    ctx.stroke();

    ctx.restore();
  }

  function drawSwordAltarBase(ctx, pivotX, pivotY, goldenMix) {
    ctx.save();
    // Subtle glowing ancient sword-formation ring beneath the pivoting hilt
    const r = 34;
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(pivotX, pivotY + 4, 2, pivotX, pivotY + 4, r * 1.45);
    if (goldenMix > 0.3) {
      g.addColorStop(0, `rgba(254, 240, 138, ${0.42 * (1 - goldenMix * 0.5)})`);
      g.addColorStop(1, 'rgba(245, 158, 11, 0)');
    } else {
      g.addColorStop(0, 'rgba(56, 189, 248, 0.34)');
      g.addColorStop(0.55, 'rgba(14, 165, 233, 0.14)');
      g.addColorStop(1, 'rgba(14, 165, 233, 0)');
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(pivotX, pivotY + 4, r * 1.45, r * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = goldenMix > 0.3
      ? `rgba(253, 224, 71, ${0.35 * (1 - goldenMix * 0.6)})`
      : 'rgba(125, 211, 252, 0.38)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(pivotX, pivotY + 4, r, r * 0.32, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function drawCalligraphyBanner(ctx, w, y, progress) {
    // Grand translucent Xianxia title shimmer during opening peak (0.55s .. 2.4s)
    if (progress <= 0 || progress >= 1) return;
    const fadeIn = easeOutCubic(Math.min(1, progress / 0.25));
    const fadeOut = progress > 0.72 ? 1 - easeOutCubic((progress - 0.72) / 0.28) : 1;
    const alpha = fadeIn * fadeOut;
    if (alpha <= 0.01) return;

    ctx.save();
    ctx.globalAlpha = alpha;
    const scale = lerp(1.22, 1.0, fadeIn);
    ctx.translate(w * 0.5, y);
    ctx.scale(scale, scale);

    // Warm golden aura strip behind text
    const bg = ctx.createRadialGradient(0, 0, 12, 0, 0, 160);
    bg.addColorStop(0, 'rgba(120, 53, 15, 0.52)');
    bg.addColorStop(0.65, 'rgba(120, 53, 15, 0.18)');
    bg.addColorStop(1, 'rgba(120, 53, 15, 0)');
    ctx.fillStyle = bg;
    ctx.fillRect(-170, -34, 340, 68);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 34px "Songti SC", "STSong", "Noto Serif SC", "PingFang SC", serif';
    ctx.shadowColor = 'rgba(245, 158, 11, 0.95)';
    ctx.shadowBlur = 22;

    const tg = ctx.createLinearGradient(0, -18, 0, 18);
    tg.addColorStop(0, '#FFFFFF');
    tg.addColorStop(0.45, '#FEF08A');
    tg.addColorStop(1, '#F59E0B');
    ctx.fillStyle = tg;
    ctx.fillText('一 剑 开 天 门', 0, 0);

    // Delicate flanking gold hairlines
    ctx.shadowBlur = 8;
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.75)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-132, 0);
    ctx.lineTo(-108, 0);
    ctx.moveTo(108, 0);
    ctx.lineTo(132, 0);
    ctx.stroke();

    ctx.restore();
  }

  function drawTopHud(ctx, layout) {
    if (cleanView) return;
    const { w, topSafe } = layout;
    // Keep the sky ultra-clean & unobstructed — just ONE tiny sleek status pill at top
    const pillH = 28;
    const y = topSafe + 4;
    ctx.save();
    ctx.font = '800 12.5px "PingFang SC", "Microsoft YaHei", sans-serif';
    let label = '';
    if (phase === 'open') {
      label = openStreak > 1
        ? `⚡ 连开 ${openStreak} 重天门 · 第 ${attempts} 剑成道`
        : `⚡ 第 ${attempts} 剑开天门`;
    } else if (attempts === 0) {
      label = stats.bestAttempts !== null
        ? `唯一阵眼 · 最佳 ${stats.bestAttempts} 剑开天门`
        : '锁定唯一阵眼 · 一剑开天门';
    } else {
      label = `第 ${attempts + (phase === 'aim' ? 1 : 0)} 剑` + (stats.bestAttempts !== null ? ` · 最佳 ${stats.bestAttempts} 剑` : ' · 天门未开');
    }

    const tw = ctx.measureText(label).width;
    const pw = tw + 26;
    const px = (w - pw) * 0.5;
    roundRectPath(ctx, px, y, pw, pillH, 999);
    ctx.fillStyle = phase === 'open' ? 'rgba(69, 26, 3, 0.56)' : 'rgba(10, 15, 30, 0.62)';
    ctx.fill();
    ctx.strokeStyle = phase === 'open' ? 'rgba(253, 224, 71, 0.68)' : 'rgba(148, 163, 184, 0.34)';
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
    const fade = easeOutCubic(clamp((phaseT - 0.16) / 0.24, 0, 1));
    if (fade <= 0.01) return;

    const { w, botSafe } = layout;
    const cardW = Math.min(w - 28, 338);
    const cardH = 112;
    const cardX = (w - cardW) * 0.5;
    const cardY = botSafe - cardH - 6 + (1 - fade) * 18;

    ctx.save();
    ctx.globalAlpha = fade;
    roundRectPath(ctx, cardX, cardY, cardW, cardH, 18);
    ctx.fillStyle = 'rgba(11, 17, 32, 0.86)';
    ctx.fill();
    ctx.strokeStyle = missKind === 'door' ? 'rgba(251, 191, 36, 0.55)' : 'rgba(125, 211, 252, 0.42)';
    ctx.lineWidth = 1.3;
    ctx.stroke();

    const sideTxt = missSide < 0 ? '偏左' : '偏右';
    const title = missKind === 'door'
      ? (missCun <= 1.6 ? '⚡ 仅差毫厘 · 剑痕震天门!' : '⚔️ 斩中青铜门 · 天门未开')
      : '🌩️ 剑气斩偏 · 劈开雷云';
    const sub = `第 ${attempts} 剑 · ${sideTxt} ${missCun.toFixed(1)} 寸 · 唯有正中红心点可开天门`;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 16px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillStyle = missKind === 'door' ? '#FDE68A' : '#E0F2FE';
    ctx.fillText(title, w * 0.5, cardY + 25);

    ctx.font = '600 11.5px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillStyle = '#94A3B8';
    ctx.fillText(sub, w * 0.5, cardY + 47);

    const bw = Math.min(cardW - 34, 224);
    retryBtnRect = { x: (w - bw) * 0.5, y: cardY + 62, w: bw, h: 40 };
    drawPillButton(ctx, retryBtnRect, '⚔️ 再出一剑', {
      bg: '#D97706',
      bgBottom: '#92400E',
      text: '#FFFBEB',
      border: 'rgba(254, 240, 138, 0.85)',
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
    // Wait until the glorious Heavenly Gate has swung wide open so player drinks in the full spectacle first!
    const fade = easeOutCubic(clamp((phaseT - 1.85) / 0.55, 0, 1));
    if (fade <= 0.01) {
      retryBtnRect = null;
      cleanBtnRect = null;
      return;
    }

    const { w, botSafe } = layout;
    const cardW = Math.min(w - 24, 348);
    const cardH = 122;
    const cardX = (w - cardW) * 0.5;
    const cardY = botSafe - cardH - 6 + (1 - fade) * 22;

    ctx.save();
    ctx.globalAlpha = fade;

    // Translucent imperial obsidian-gold glass plaque (leaves 76%+ of screen completely open!)
    roundRectPath(ctx, cardX, cardY, cardW, cardH, 18);
    const bg = ctx.createLinearGradient(cardX, cardY, cardX, cardY + cardH);
    bg.addColorStop(0, 'rgba(30, 18, 6, 0.78)');
    bg.addColorStop(1, 'rgba(15, 10, 4, 0.86)');
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.72)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    const rankTitle = attempts === 1
      ? '👑 一剑封神 · 天门洞开!'
      : attempts <= 3
        ? '⚡ 剑仙降世 · 一剑开天门!'
        : attempts <= 8
          ? '✨ 破境开天 · 仙途大开!'
          : '🔥 百折成剑 · 终开天门!';

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 17px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillStyle = '#FEF08A';
    ctx.fillText(rankTitle, w * 0.5, cardY + 25);

    const bestTxt = stats.bestAttempts !== null ? `最快 ${stats.bestAttempts} 剑` : `第 ${attempts} 剑`;
    const statLine = `第 ${attempts} 剑成道  ·  偏离 ${missCun.toFixed(1)} 寸  ·  ${bestTxt}`;
    ctx.font = '700 12px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillStyle = '#FDE68A';
    ctx.fillText(statLine, w * 0.5, cardY + 50);

    // Compact twin buttons: 净屏赏景 (admire unobstructed vista) + 再斩天门
    const gap = 10;
    const totalW = cardW - 28;
    const cleanW = Math.round(totalW * 0.42);
    const retryW = totalW - cleanW - gap;
    const btnY = cardY + 69;
    const btnH = 40;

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

    // Cinematic opening progress curves (0 when closed, 0->1 when opening!)
    const isOpen = phase === 'open';
    const openDoorT = isOpen ? easeInOutQuart(clamp((phaseT - 0.34) / 1.48, 0, 1)) : 0;
    const skySplitT = isOpen ? easeOutCubic(clamp((phaseT - 0.16) / 1.15, 0, 1)) : 0;
    const realmFullAlpha = isOpen ? easeOutCubic(clamp((phaseT - 0.42) / 1.25, 0, 1)) : 0;
    const godRayPower = isOpen ? easeOutCubic(clamp((phaseT - 0.28) / 1.10, 0, 1)) : 0;
    const camZoom = isOpen ? lerp(1.0, 1.15, easeOutQuint(clamp((phaseT - 0.35) / 1.85, 0, 1))) : 1.0;

    // Screen shake offset
    const sx = shakeAmp > 0.2 ? (Math.random() - 0.5) * shakeAmp * 2 : 0;
    const sy = shakeAmp > 0.2 ? (Math.random() - 0.5) * shakeAmp * 2 : 0;

    ctx.save();
    ctx.translate(sx, sy);

    // =========================================================
    // LAYER 1: RADIANT CELESTIAL REALM (九霄仙境) FULL SKY BASE
    // =========================================================
    ctx.fillStyle = '#070B14';
    ctx.fillRect(-20, -20, w + 40, h + 40);

    if (isOpen && realmFullAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = realmFullAlpha;
      const realmZoom = lerp(1.10, 1.02, easeOutCubic(clamp(phaseT / 3.2, 0, 1)));
      const driftY = Math.sin(time * 0.35) * 4;
      if (!drawCoverImage(ctx, imgs.celestialRealm, 0, 0, w, h, realmZoom, driftY)) {
        const rg = ctx.createLinearGradient(0, 0, 0, h);
        rg.addColorStop(0, '#FFFBEB');
        rg.addColorStop(0.5, '#FCD34D');
        rg.addColorStop(1, '#D97706');
        ctx.fillStyle = rg;
        ctx.fillRect(0, 0, w, h);
      }
      ctx.restore();
    }

    // =========================================================
    // LAYER 2: BROODING STORM SKY (Splits apart left & right on Open!)
    // =========================================================
    if (skySplitT < 0.995) {
      const splitPx = skySplitT * (w * 0.62);
      const stormAlpha = 1 - easeOutCubic(clamp((skySplitT - 0.18) / 0.82, 0, 1));
      const skyDriftY = Math.sin(time * 0.25) * 3;

      if (stormAlpha > 0.01) {
        // Left storm half sliding left
        ctx.save();
        ctx.globalAlpha = stormAlpha;
        ctx.beginPath();
        ctx.rect(-24, -24, w * 0.5 - splitPx + 26, h + 48);
        ctx.clip();
        ctx.translate(-splitPx * 0.72, 0);
        if (!drawCoverImage(ctx, imgs.stormSky, 0, 0, w, h, 1.04, skyDriftY)) {
          const sg = ctx.createLinearGradient(0, 0, 0, h);
          sg.addColorStop(0, '#090E1C');
          sg.addColorStop(1, '#1E293B');
          ctx.fillStyle = sg;
          ctx.fillRect(0, 0, w, h);
        }
        ctx.restore();

        // Right storm half sliding right
        ctx.save();
        ctx.globalAlpha = stormAlpha;
        ctx.beginPath();
        ctx.rect(w * 0.5 + splitPx - 2, -24, w * 0.5 - splitPx + 26, h + 48);
        ctx.clip();
        ctx.translate(splitPx * 0.72, 0);
        drawCoverImage(ctx, imgs.stormSky, 0, 0, w, h, 1.04, skyDriftY);
        ctx.restore();

        // Golden rim-glow along the tearing storm-cloud edges while splitting!
        if (isOpen && skySplitT > 0.01 && skySplitT < 0.88) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const edgeA = (1 - skySplitT) * 0.75;
          for (const side of [-1, 1]) {
            const ex = w * 0.5 + side * splitPx;
            const eg = ctx.createLinearGradient(ex - 26, 0, ex + 26, 0);
            eg.addColorStop(0, 'rgba(254, 240, 138, 0)');
            eg.addColorStop(0.5, `rgba(255, 250, 210, ${edgeA})`);
            eg.addColorStop(1, 'rgba(254, 240, 138, 0)');
            ctx.fillStyle = eg;
            ctx.fillRect(ex - 26, 0, 52, h);
          }
          ctx.restore();
        }
      }

      // Ambient brooding lightning flash behind closed storm clouds
      if (!isOpen && lightningFlash > 0.02) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const lx = w * (0.2 + ((lightningSeed % 60) / 100));
        const ly = h * 0.16;
        const lg = ctx.createRadialGradient(lx, ly, 4, lx, ly, w * 0.55);
        lg.addColorStop(0, `rgba(254, 240, 138, ${0.28 * lightningFlash})`);
        lg.addColorStop(0.5, `rgba(147, 197, 253, ${0.14 * lightningFlash})`);
        lg.addColorStop(1, 'rgba(147, 197, 253, 0)');
        ctx.fillStyle = lg;
        ctx.fillRect(0, 0, w, h * 0.65);
        ctx.restore();
      }
    }

    // =========================================================
    // LAYER 3: COLOSSAL HEAVENLY GATE (Archway + Parting Dragon Doors)
    // =========================================================
    // Apply monumental gentle push-in zoom anchored around the Heavenly Gate center when opening!
    ctx.save();
    const zoomCx = layout.pointX;
    const zoomCy = layout.innerY + layout.innerH * 0.42;
    ctx.translate(zoomCx, zoomCy);
    ctx.scale(camZoom, camZoom);
    ctx.translate(-zoomCx, -zoomCy);

    // Subtle heavy shudder when player hits the closed bronze door off-center
    const doorShudderX = (phase === 'miss' && missKind === 'door' && phaseT < 0.45)
      ? Math.sin(phaseT * 70) * (1 - phaseT / 0.45) * 4.5
      : 0;
    ctx.translate(doorShudderX, 0);

    // 3A. Inside the Heavenly Gate aperture: radiant Celestial Realm shines vividly as doors swing open!
    if (isOpen) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(layout.innerX, layout.innerY, layout.innerW, layout.innerH + 10);
      ctx.clip();
      const portalZoom = lerp(1.14, 1.02, openDoorT);
      drawCoverImage(ctx, imgs.celestialRealm, 0, 0, w, h, portalZoom, 14 * openDoorT);
      // Blazing crack glow as doors first burst open, fading cleanly so palaces stay razor-vivid!
      const crackA = Math.max(0, 1 - openDoorT * 1.12);
      if (crackA > 0.01) {
        const crackGlow = ctx.createRadialGradient(
          layout.pointX, layout.innerY + layout.innerH * 0.36, 6,
          layout.pointX, layout.innerY + layout.innerH * 0.45, layout.innerW * 0.78
        );
        crackGlow.addColorStop(0, `rgba(255, 255, 240, ${0.78 * crackA})`);
        crackGlow.addColorStop(0.5, `rgba(254, 240, 138, ${0.36 * crackA})`);
        crackGlow.addColorStop(1, 'rgba(245, 158, 11, 0)');
        ctx.fillStyle = crackGlow;
        ctx.fillRect(layout.innerX, layout.innerY, layout.innerW, layout.innerH + 10);
      }
      ctx.restore();
    } else {
      // Dark interior backing behind closed doors
      ctx.fillStyle = '#070A12';
      ctx.fillRect(layout.innerX, layout.innerY, layout.innerW, layout.innerH);
    }

    // 3B. Left & Right Bronze Dragon Doors (Swing wide open yet stay proudly visible framing the Celestial Realm!)
    const halfDoorW = layout.innerW * 0.5;
    const doorScaleX = lerp(1.0, 0.24, openDoorT);
    const doorWCur = halfDoorW * doorScaleX;
    const skewY = openDoorT * 0.068; // crisp 3D perspective swing depth!

    // Left door (hinged at layout.innerX)
    if (imgs.doorLeft.complete && imgs.doorLeft.naturalWidth > 0) {
      ctx.save();
      ctx.translate(layout.innerX, layout.innerY);
      ctx.transform(1, skewY, 0, 1, 0, 0);
      ctx.drawImage(imgs.doorLeft, 0, 0, doorWCur + 1, layout.innerH);
      // Warm imperial golden rimlight along the inner carved bronze door thickness!
      if (openDoorT > 0.02) {
        const edgeW = Math.max(2.5, 5.5 * openDoorT);
        const eg = ctx.createLinearGradient(doorWCur - edgeW, 0, doorWCur + 1, 0);
        eg.addColorStop(0, 'rgba(254, 240, 138, 0)');
        eg.addColorStop(0.62, `rgba(254, 240, 138, ${0.72 * openDoorT})`);
        eg.addColorStop(1, `rgba(255, 255, 240, ${0.88 * openDoorT})`);
        ctx.fillStyle = eg;
        ctx.fillRect(doorWCur - edgeW, 0, edgeW + 1, layout.innerH);
      }
      ctx.restore();
    }

    // Right door (hinged at layout.innerX + layout.innerW)
    if (imgs.doorRight.complete && imgs.doorRight.naturalWidth > 0) {
      ctx.save();
      ctx.translate(layout.innerX + layout.innerW, layout.innerY);
      ctx.transform(1, -skewY, 0, 1, 0, 0);
      ctx.drawImage(imgs.doorRight, -(doorWCur + 1), 0, doorWCur + 1, layout.innerH);
      if (openDoorT > 0.02) {
        const edgeW = Math.max(2.5, 5.5 * openDoorT);
        const eg = ctx.createLinearGradient(-(doorWCur + 1), 0, -doorWCur + edgeW, 0);
        eg.addColorStop(0, `rgba(255, 255, 240, ${0.88 * openDoorT})`);
        eg.addColorStop(0.38, `rgba(254, 240, 138, ${0.72 * openDoorT})`);
        eg.addColorStop(1, 'rgba(254, 240, 138, 0)');
        ctx.fillStyle = eg;
        ctx.fillRect(-(doorWCur + 1), 0, edgeW + 1, layout.innerH);
      }
      ctx.restore();
    }

    // Center hairline golden pulse on close miss (gate trembles & leaks a sliver of gold, then slams shut!)
    if (phase === 'miss' && missKind === 'door' && phaseT < 0.55) {
      const leakA = Math.sin((phaseT / 0.55) * Math.PI) * 0.72;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = `rgba(254, 240, 138, ${leakA})`;
      ctx.lineWidth = 2.4;
      ctx.shadowColor = '#F59E0B';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.moveTo(layout.pointX, layout.innerY + 8);
      ctx.lineTo(layout.pointX, layout.innerY + layout.innerH - 8);
      ctx.stroke();
      ctx.restore();
    }

    // 3C. Scorched blazing sword-scar on closed door (Close miss visual proof!)
    if (swordScar && phase === 'miss') {
      const heat = clamp(1 - phaseT * 0.42, 0.25, 1);
      ctx.save();
      ctx.translate(swordScar.x, swordScar.y);
      ctx.rotate(swordScar.angle);
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = `rgba(251, 146, 60, ${0.85 * heat})`;
      ctx.shadowColor = '#F59E0B';
      ctx.shadowBlur = 16;
      ctx.lineWidth = 4.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, -swordScar.len * 0.52);
      ctx.lineTo(0, swordScar.len * 0.52);
      ctx.stroke();
      ctx.strokeStyle = `rgba(255, 255, 240, ${0.95 * heat})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(0, -swordScar.len * 0.44);
      ctx.lineTo(0, swordScar.len * 0.44);
      ctx.stroke();
      ctx.restore();
    }

    // 3D. Monumental Carved Stone Archway Frame on top of doors
    if (imgs.gateFrame.complete && imgs.gateFrame.naturalWidth > 0) {
      ctx.save();
      if (isOpen) {
        // Warm golden halo glow around the outer archway once heaven opens!
        ctx.shadowColor = `rgba(253, 224, 71, ${0.55 * godRayPower})`;
        ctx.shadowBlur = 22 * godRayPower;
      }
      ctx.drawImage(imgs.gateFrame, layout.gateX, layout.gateY, layout.gateW, layout.gateH);
      ctx.restore();
    }

    // 3E. THE ONE SINGLE CELESTIAL HIT POINT (Only visible while gate is closed!)
    if (!isOpen) {
      const lockedOn = phase === 'aim' && Math.abs(aimNorm) <= HIT_THRESHOLD;
      drawSingleCelestialPoint(ctx, layout.pointX, layout.pointY, lockedOn);

      // Subtle hairline offset caliper on miss so player sees exact miss distance beside the single point!
      if (phase === 'miss') {
        const hitX = layout.pivotX + Math.tan(strikeAngle) * layout.dyToPoint;
        const clampedHitX = clamp(hitX, 24, w - 24);
        ctx.save();
        ctx.strokeStyle = 'rgba(254, 240, 138, 0.78)';
        ctx.lineWidth = 1.25;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(layout.pointX, layout.pointY);
        ctx.lineTo(clampedHitX, layout.pointY);
        ctx.stroke();
        ctx.setLineDash([]);

        // Tiny glowing X mark where the sword crossed the target plane
        ctx.strokeStyle = missKind === 'door' ? '#FBBF24' : '#7DD3FC';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(clampedHitX - 5, layout.pointY - 5);
        ctx.lineTo(clampedHitX + 5, layout.pointY + 5);
        ctx.moveTo(clampedHitX + 5, layout.pointY - 5);
        ctx.lineTo(clampedHitX - 5, layout.pointY + 5);
        ctx.stroke();
        ctx.restore();
      }
    }

    ctx.restore(); // End Heavenly Gate camera-zoom transform

    // =========================================================
    // LAYER 4: BILLOWING SEA OF CLOUDS (Seamlessly grounds zoomed gate pedestals!)
    // =========================================================
    const zoomedGateBot = zoomCy + (layout.gateY + layout.gateH - zoomCy) * camZoom;
    const cloudBaseY = zoomedGateBot - 6;
    drawCloudSea(ctx, w, cloudBaseY, realmFullAlpha);
    // Extra flanking auspicious mist puffs right around left & right pillar feet so pedestals blend seamlessly!
    if (realmFullAlpha > 0.05) {
      ctx.save();
      const leftFootX = zoomCx - (layout.gateW * 0.42) * camZoom;
      const rightFootX = zoomCx + (layout.gateW * 0.42) * camZoom;
      for (const fx of [leftFootX, rightFootX]) {
        const fg = ctx.createRadialGradient(fx, zoomedGateBot - 4, 8, fx, zoomedGateBot + 4, 92);
        fg.addColorStop(0, `rgba(255, 248, 232, ${0.86 * realmFullAlpha})`);
        fg.addColorStop(0.55, `rgba(253, 230, 178, ${0.46 * realmFullAlpha})`);
        fg.addColorStop(1, 'rgba(253, 230, 178, 0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.ellipse(fx, zoomedGateBot + 2, 92, 34, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // =========================================================
    // LAYER 5: EPIC VOLUMETRIC GOLDEN GOD-RAYS + SPIRIT CRANES + MOTES
    // =========================================================
    if (isOpen) {
      drawVolumetricGodRays(ctx, layout.pointX, layout.innerY + layout.innerH * 0.22, w, h, godRayPower);
      drawSpiritCranes(ctx, w, h, easeOutCubic(clamp((phaseT - 0.85) / 1.1, 0, 1)));
    }

    // Floating atmospheric mist / sunlit golden stardust motes
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const m of motes) {
      const mx = m.x * w;
      const my = m.y * h;
      const tw = 0.45 + 0.55 * Math.sin(time * 3.1 + m.phase);
      ctx.fillStyle = isOpen
        ? `rgba(254, 243, 199, ${0.72 * tw * Math.max(0.25, godRayPower)})`
        : `rgba(186, 230, 253, ${0.24 * tw})`;
      ctx.beginPath();
      ctx.arc(mx, my, m.r * (isOpen ? 1.25 : 0.85), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // =========================================================
    // LAYER 6: SPIRIT FLYING SWORDS (万剑朝宗) + SWORD BEAM + SHOCKWAVES
    // =========================================================
    if (spiritSwords.length > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const s of spiritSwords) {
        if (s.life < s.delay) continue;
        const ang = Math.atan2(s.vy, s.vx) + Math.PI * 0.5;
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(ang);
        const tg = ctx.createLinearGradient(0, -s.len * 0.5, 0, s.len * 2.2);
        tg.addColorStop(0, '#FFFFFF');
        tg.addColorStop(0.28, s.hue);
        tg.addColorStop(1, 'rgba(254, 240, 138, 0)');
        ctx.strokeStyle = tg;
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, -s.len * 0.5);
        ctx.lineTo(0, s.len * 2.1);
        ctx.stroke();
        // Tiny crossguard glint
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-4.5, s.len * 0.15);
        ctx.lineTo(4.5, s.len * 0.15);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }

    // Sword-Intent Pillar / Crescent Slash Beam
    if (beamSlash) {
      const p = clamp(beamSlash.life / beamSlash.maxLife, 0, 1);
      const a = beamSlash.epic ? Math.pow(1 - p, 1.35) : Math.pow(1 - p, 1.8);
      const bw = beamSlash.epic ? lerp(58, 12, easeOutCubic(p)) : lerp(18, 2, p);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';

      // Outer luminous aura
      ctx.strokeStyle = beamSlash.epic
        ? `rgba(254, 240, 138, ${0.78 * a})`
        : (missKind === 'door' ? `rgba(251, 191, 36, ${0.62 * a})` : `rgba(125, 211, 252, ${0.62 * a})`);
      ctx.lineWidth = bw;
      ctx.shadowColor = beamSlash.epic ? '#F59E0B' : '#38BDF8';
      ctx.shadowBlur = beamSlash.epic ? 36 : 18;
      ctx.beginPath();
      ctx.moveTo(beamSlash.x0, beamSlash.y0);
      ctx.lineTo(beamSlash.x1, beamSlash.y1);
      ctx.stroke();

      // Blinding incandescent white core
      ctx.strokeStyle = `rgba(255, 255, 255, ${0.96 * a})`;
      ctx.lineWidth = Math.max(2, bw * 0.34);
      ctx.beginPath();
      ctx.moveTo(beamSlash.x0, beamSlash.y0);
      ctx.lineTo(beamSlash.x1, beamSlash.y1);
      ctx.stroke();
      ctx.restore();
    }

    // Expanding Celestial Shockwave Rings
    for (const sw of shockwaves) {
      if (sw.life < 0) continue;
      const p = clamp(sw.life / sw.maxLife, 0, 1);
      const r = lerp(sw.r, sw.maxR, easeOutCubic(p));
      const a = Math.pow(1 - p, 1.4);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = sw.color;
      ctx.globalAlpha = a * 0.85;
      ctx.lineWidth = Math.max(1, sw.width * (1 - p * 0.65));
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Particles (sparks, shattered gold seal shards, storm mist)
    if (particles.length > 0) {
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

    // =========================================================
    // LAYER 7: FAST-SWINGING IMMORTAL FLYING SWORD & RAZOR SIGHTLINE
    // =========================================================
    const swordFadeOut = isOpen ? clamp(1 - (phaseT - 0.12) / 0.55, 0, 1) : 1;
    if (swordFadeOut > 0.01) {
      drawSwordAltarBase(ctx, layout.pivotX, layout.pivotY, realmFullAlpha);

      if (phase === 'aim') {
        const curAngle = aimNorm * layout.maxAngle;
        const lockedOn = Math.abs(aimNorm) <= HIT_THRESHOLD;
        const aimAtGateX = layout.pivotX + Math.tan(curAngle) * layout.dyToPoint;

        // Subtle curved sword-swing arc track near the blade tip
        ctx.save();
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(
          layout.pivotX, layout.pivotY,
          layout.swordLen + 24,
          -Math.PI * 0.5 - layout.maxAngle,
          -Math.PI * 0.5 + layout.maxAngle
        );
        ctx.stroke();

        // Crisp translucent sword-intent sightline projecting from blade tip toward the gate line
        const tipStartDist = layout.swordLen + 22;
        const sx0 = layout.pivotX + Math.sin(curAngle) * tipStartDist;
        const sy0 = layout.pivotY - Math.cos(curAngle) * tipStartDist;
        const rayG = ctx.createLinearGradient(sx0, sy0, aimAtGateX, layout.pointY - 36);
        if (lockedOn) {
          rayG.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
          rayG.addColorStop(0.65, 'rgba(254, 240, 138, 0.88)');
          rayG.addColorStop(1, 'rgba(245, 158, 11, 0)');
        } else {
          rayG.addColorStop(0, 'rgba(125, 211, 252, 0.45)');
          rayG.addColorStop(0.65, 'rgba(186, 230, 253, 0.24)');
          rayG.addColorStop(1, 'rgba(186, 230, 253, 0)');
        }
        ctx.strokeStyle = rayG;
        ctx.lineWidth = lockedOn ? 2.4 : 1.3;
        ctx.setLineDash(lockedOn ? [] : [5, 5]);
        ctx.beginPath();
        ctx.moveTo(sx0, sy0);
        ctx.lineTo(aimAtGateX + Math.sin(curAngle) * 32, layout.pointY - 32);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();

        // Fast-swing motion afterimages (communicates exhilarating speed!)
        for (const af of swordAfterimages) {
          if (af.alpha < 0.03) continue;
          drawImmortalSword(ctx, layout.pivotX, layout.pivotY, af.norm * layout.maxAngle, layout.swordLen, af.alpha * 0.42, 0);
        }

        // Main sharp Immortal Flying Sword
        drawImmortalSword(ctx, layout.pivotX, layout.pivotY, curAngle, layout.swordLen, 1.0, lockedOn ? 0.95 : 0.15);

        // Minimalist bottom tap cue (only before first strike in detail mode)
        if (!isFeed && attempts === 0) {
          const hintA = 0.55 + 0.35 * Math.sin(time * 4.5);
          ctx.save();
          ctx.globalAlpha = hintA;
          ctx.font = '700 12.5px "PingFang SC", "Microsoft YaHei", sans-serif';
          ctx.fillStyle = '#E2E8F0';
          ctx.textAlign = 'center';
          ctx.fillText('剑锋掠过中心一点时 · 轻点屏幕出剑', w * 0.5, layout.botSafe - 8);
          ctx.restore();
        }
      } else if (phase === 'miss') {
        // Recoiled sword lingering briefly along the strike angle
        const thrust = Math.sin(Math.min(1, phaseT / 0.18) * Math.PI) * 34;
        const dx = Math.sin(strikeAngle) * thrust;
        const dy = -Math.cos(strikeAngle) * thrust;
        drawImmortalSword(ctx, layout.pivotX + dx, layout.pivotY + dy, strikeAngle, layout.swordLen, 0.88, 0.35);
      } else if (phase === 'open') {
        // Sword shoots skyward straight into the opened Heavenly Gate!
        const ascendY = easeOutCubic(clamp(phaseT / 0.55, 0, 1)) * (layout.pivotY - layout.pointY + 40);
        drawImmortalSword(ctx, layout.pivotX, layout.pivotY - ascendY, 0, layout.swordLen * 1.12, swordFadeOut, 1.0);
      }
    }

    // =========================================================
    // LAYER 8: IMPACT FLASH + EPIC CALLIGRAPHY + MINIMAL HUD
    // =========================================================
    if (flashAlpha > 0.01) {
      ctx.save();
      ctx.fillStyle = flashColor;
      ctx.globalAlpha = flashAlpha;
      ctx.fillRect(-20, -20, w + 40, h + 40);
      ctx.restore();
    }

    ctx.restore(); // End screen shake

    // Grand "一 剑 开 天 门" calligraphy glow during opening crescendo (0.58s .. 2.35s)
    if (isOpen) {
      const bannerP = (phaseT - 0.55) / 1.85;
      drawCalligraphyBanner(ctx, w, layout.topSafe + 78, bannerP);
    }

    drawTopHud(ctx, layout);

    if (phase === 'miss') {
      drawMissBottomBar(ctx, layout);
    } else if (phase === 'open') {
      drawOpenVictoryPlaque(ctx, layout);
    }

    return layout;
  }

  // Deterministic QA test hooks for Playwright visual & state verification
  if (typeof window !== 'undefined') {
    window.__heavenGate = {
      getState: () => ({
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
        imagesReady: Object.values(imgs).every((im) => im.complete && im.naturalWidth > 0),
      }),
      _testSetAim: (norm) => {
        const clamped = clamp(norm, -0.999, 0.999);
        swingPhase = Math.asin(clamped);
        aimNorm = clamped;
      },
      _testStrike: (layoutOverride) => {
        const l = layoutOverride || computeLayout(window.innerWidth, window.innerHeight, { top: 44, bottom: window.innerHeight - 12 });
        triggerStrike(l);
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
  };
}
