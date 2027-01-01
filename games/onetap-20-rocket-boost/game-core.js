import {
  drawPillButton,
  drawBadge,
  fillFittedText,
  roundRectPath,
  hitRect,
  createJuice,
  setCtxLogicalSize,
} from '../../shared/canvas-ui.js';

const STORAGE_KEY = 'rocket_boost_ignition_v1';
const ASSET_VER = '20261231r1';

// Cosmic altitude milestones (in meters — scales seamlessly into km, 万公里, 亿公里, 光年!)
// 1 light-year ≈ 9.4607e15 meters
const LY_M = 9.4607e15;

const MILESTONES = [
  { alt: 0, name: '海岸发射台', badge: '发射就绪', col: '#BAE6FD', planet: null },
  { alt: 1.2e4, name: '突破万米平流层', badge: '冲破云霄', col: '#7DD3FC', planet: null },
  { alt: 1e5, name: '突破卡门线 · 进入太空', badge: '冲出大气层', col: '#38BDF8', planet: 'earth_curve' },
  { alt: 4e5, name: '掠过中国空间站轨道', badge: '近地轨道', col: '#67E8F9', planet: 'station' },
  { alt: 3.844e8, name: '飞抵月球轨道', badge: '登月先锋', col: '#FEF08A', planet: 'moon' },
  { alt: 2.25e11, name: '飞掠红色火星', badge: '火星远征', col: '#FB923C', planet: 'mars' },
  { alt: 1.43e12, name: '穿越金色土星光环', badge: '土星旅者', col: '#FDE047', planet: 'saturn' },
  { alt: 2.4e13, name: '冲出太阳系日球层', badge: '星际使者', col: '#C084FC', planet: 'heliopause' },
  { alt: 1.05e5 * LY_M, name: '横跨银河系悬臂', badge: '银河霸主', col: '#F472B6', planet: 'galaxy' },
  { alt: 9.3e10 * LY_M, name: '突破可观测宇宙边界', badge: '超维创世神', col: '#FB7185', planet: 'universe' },
];

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

// Crisp escalating altitude formatter: 米 -> 公里 -> 万公里 -> 亿公里 -> 光年 -> 万光年 -> 亿光年!
export function formatAltitude(meters) {
  if (!Number.isFinite(meters) || meters <= 0) return '0 m';
  if (meters < 1000) return `${Math.round(meters)} m`;
  const km = meters / 1000;
  if (km < 1000) return `${km.toFixed(km < 100 ? 1 : 0)} km`;
  if (km < 1e4) return `${(km / 1000).toFixed(2)} 千公里`;
  if (km < 1e8) return `${(km / 1e4).toFixed(km < 1e6 ? 2 : 1)} 万公里`;
  if (meters < 0.01 * LY_M) return `${(km / 1e8).toFixed(km < 1e10 ? 2 : 1)} 亿公里`;
  const ly = meters / LY_M;
  if (ly < 1) return `${ly.toFixed(3)} 光年`;
  if (ly < 1e4) return `${ly.toFixed(ly < 100 ? 2 : 1)} 光年`;
  if (ly < 1e8) return `${(ly / 1e4).toFixed(ly < 1e6 ? 2 : 1)} 万光年`;
  if (ly < 1e12) return `${(ly / 1e8).toFixed(ly < 1e10 ? 2 : 1)} 亿光年`;
  return `${(ly / 1e12).toFixed(2)} 兆光年`;
}

function getCurrentMilestone(alt) {
  let cur = MILESTONES[0];
  let next = MILESTONES[1];
  for (let i = 0; i < MILESTONES.length; i++) {
    if (alt >= MILESTONES[i].alt) {
      cur = MILESTONES[i];
      next = MILESTONES[i + 1] || null;
    }
  }
  return { cur, next };
}

function getBeatPercent(alt, stages) {
  if (alt <= 500) return '11.4%';
  const score = Math.log10(Math.max(100, alt)) * 5.2 + stages * 2.2;
  const pct = 100 - 88 * Math.exp(-(score - 14) * 0.048);
  return `${clamp(pct, 12.0, 99.99).toFixed(pct > 99.5 ? 2 : 1)}%`;
}

// Per-stage difficulty & thrust calibration:
// Stage 1: Safe guaranteed liftoff (outer zone still launches cleanly, center gold launches 3.5x higher!)
// Stage 2+: Escalating needle sweep speed + shrinking golden apex + growing crimson cutoff edges!
function getStageConfig(stageNum) {
  if (stageNum <= 1) {
    return {
      speed: 1.55,
      perfectHalf: 0.16,
      greatHalf: 0.44,
      goodHalf: 1.01, // Stage 1 never fails on tap!
      windowSec: 99,
      baseGain: 9500, // ~9.5 km base, ~24 km on PERFECT liftoff!
      label: '一级主引擎点火',
    };
  }
  const s = stageNum - 1; // 1 for stage 2, 2 for stage 3...
  const speed = Math.min(4.1, 1.80 + (s - 1) * 0.28);
  const perfectHalf = Math.max(0.068, 0.145 - (s - 1) * 0.011);
  const greatHalf = Math.max(0.20, 0.38 - (s - 1) * 0.026);
  const goodHalf = Math.max(0.38, 0.72 - (s - 1) * 0.045);
  const windowSec = Math.max(1.85, 3.4 - (s - 1) * 0.18);
  // Dramatic cosmic altitude progression per stage (multiplicative jump into Space -> Moon -> Mars -> Saturn -> Galaxy!)
  const stageBaseTable = [
    0,
    9.5e3,     // Stage 1: ~10–25 km (clouds/stratosphere)
    9.5e4,     // Stage 2: ~100–280 km (Kármán Line / Space!)
    2.4e6,     // Stage 3: ~2,400–8,000 km (High Earth Orbit)
    1.8e8,     // Stage 4: ~18–60 万公里 (Moon Flyby!)
    3.6e10,    // Stage 5: ~0.36–1.4 亿公里 (Deep Inner Solar System)
    2.4e11,    // Stage 6: ~2.4–9 亿公里 (Mars / Jupiter)
    1.5e12,    // Stage 7: ~15–60 亿公里 (Saturn Rings!)
    2.2e13,    // Stage 8: ~220–900 亿公里 (Beyond Solar System!)
    0.8 * LY_M, // Stage 9: Interstellar Light-Years!
  ];
  const baseGain =
    stageNum < stageBaseTable.length
      ? stageBaseTable[stageNum]
      : stageBaseTable[stageBaseTable.length - 1] * Math.pow(38, stageNum - (stageBaseTable.length - 1));

  const names = [
    '',
    '一级主引擎发射',
    '二级助推器点火',
    '三级逃逸级点火',
    '地月转移级点火',
    '深空离子级点火',
    '曲率超燃级点火',
    '反物质脉冲点火',
    '星门跃迁级点火',
  ];
  return {
    speed,
    perfectHalf,
    greatHalf,
    goodHalf,
    windowSec,
    baseGain,
    label: names[stageNum] || `第 ${stageNum} 级超维助燃`,
  };
}

function loadRecord() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      return {
        bestAlt: Number(p.bestAlt) || 0,
        bestStage: Number(p.bestStage) || 0,
        bestPerfect: Number(p.bestPerfect) || 0,
        launches: Number(p.launches) || 0,
      };
    }
  } catch (_) {}
  return { bestAlt: 0, bestStage: 0, bestPerfect: 0, launches: 0 };
}

function saveRecord(rec) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(rec));
  } catch (_) {}
}

// ---------- Image Cache ----------
const IMG_CACHE = new Map();
function loadBgImage(url, onReady) {
  const c = IMG_CACHE.get(url);
  if (c) {
    if (c.ready && onReady) onReady(c.img);
    else if (onReady) c.cbs.push(onReady);
    return c.img;
  }
  const img = new Image();
  const entry = { img, ready: false, cbs: onReady ? [onReady] : [] };
  IMG_CACHE.set(url, entry);
  img.onload = () => {
    entry.ready = true;
    const list = entry.cbs.splice(0);
    for (const fn of list) {
      try {
        fn(img);
      } catch (_) {}
    }
  };
  img.src = url;
  return img;
}

// ---------- Procedural Aerospace Rocket Audio Engine ----------
function createRocketAudio() {
  let ctx = null;
  let noiseBuf = null;
  let muted = false;

  function ensure() {
    if (muted) return null;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!ctx) ctx = new AC();
      if (ctx.state === 'suspended') ctx.resume();
      if (!noiseBuf && ctx) {
        const len = Math.floor(ctx.sampleRate * 0.8);
        noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
        const ch = noiseBuf.getChannelData(0);
        let last = 0;
        for (let i = 0; i < len; i++) {
          const w = Math.random() * 2 - 1;
          last = (last + 0.06 * w) / 1.06;
          ch[i] = clamp(last * 3.8 + w * 0.25, -1, 1);
        }
      }
      return ctx;
    } catch (_) {
      return null;
    }
  }

  function playIgnite(grade, streak) {
    const ac = ensure();
    if (!ac) return;
    try {
      const t = ac.currentTime;
      // Deep aerospace rocket roar!
      if (noiseBuf) {
        const src = ac.createBufferSource();
        src.buffer = noiseBuf;
        const lp = ac.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(grade === 'PERFECT' ? 1400 : 880, t);
        lp.frequency.exponentialRampToValueAtTime(320, t + 0.72);
        const g = ac.createGain();
        const peak = grade === 'PERFECT' ? 0.30 : grade === 'GREAT' ? 0.23 : 0.16;
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(peak, t + 0.04);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.76);
        src.connect(lp);
        lp.connect(g);
        g.connect(ac.destination);
        src.start(t, 0, 0.78);
      }

      // Sub-bass punch
      const sub = ac.createOscillator();
      const sg = ac.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(grade === 'PERFECT' ? 110 : 85, t);
      sub.frequency.exponentialRampToValueAtTime(32, t + 0.42);
      sg.gain.setValueAtTime(0.24, t);
      sg.gain.exponentialRampToValueAtTime(0.001, t + 0.46);
      sub.connect(sg);
      sg.connect(ac.destination);
      sub.start(t);
      sub.stop(t + 0.48);

      // Euphoric harmonic confirmation chime for PERFECT / GREAT
      if (grade === 'PERFECT' || grade === 'GREAT') {
        const boost = Math.min(1.5, 1 + Math.max(0, streak - 1) * 0.08);
        const notes = grade === 'PERFECT' ? [523.25 * boost, 783.99 * boost, 1046.5 * boost] : [440, 659.25];
        notes.forEach((f, idx) => {
          const o = ac.createOscillator();
          const og = ac.createGain();
          o.type = 'triangle';
          const st = t + idx * 0.045;
          o.frequency.setValueAtTime(f, st);
          og.gain.setValueAtTime(0.001, st);
          og.gain.linearRampToValueAtTime(0.13, st + 0.012);
          og.gain.exponentialRampToValueAtTime(0.001, st + 0.36);
          o.connect(og);
          og.connect(ac.destination);
          o.start(st);
          o.stop(st + 0.38);
        });
      }
    } catch (_) {}
  }

  function playStageSep() {
    const ac = ensure();
    if (!ac) return;
    try {
      const t = ac.currentTime;
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(920, t);
      o.frequency.exponentialRampToValueAtTime(240, t + 0.09);
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      o.connect(g);
      g.connect(ac.destination);
      o.start(t);
      o.stop(t + 0.12);
    } catch (_) {}
  }

  function playCutoff() {
    const ac = ensure();
    if (!ac) return;
    try {
      const t = ac.currentTime;
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(240, t);
      o.frequency.exponentialRampToValueAtTime(42, t + 0.58);
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.62);
      o.connect(g);
      g.connect(ac.destination);
      o.start(t);
      o.stop(t + 0.64);
    } catch (_) {}
  }

  function playApexTick() {
    const ac = ensure();
    if (!ac) return;
    try {
      const t = ac.currentTime;
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(1240, t);
      g.gain.setValueAtTime(0.032, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.035);
      o.connect(g);
      g.connect(ac.destination);
      o.start(t);
      o.stop(t + 0.04);
    } catch (_) {}
  }

  return {
    playIgnite,
    playStageSep,
    playCutoff,
    playApexTick,
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
  };
}

// ---------- High-Craft Multi-Stage Aerospace Rocket Renderer ----------
function drawRocket(ctx, cx, cy, scale, opts) {
  const {
    stageNum,
    flamePower, // 0..1.6
    plasmaMode, // true on PERFECT super-afterburner!
    readyGlow, // 0..1 pulse on stage separation ring when ignition window open
    tilt = 0,
    time = 0,
    coasting = false,
  } = opts;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tilt);
  ctx.scale(scale, scale);

  // Rocket sleekness evolves slightly as lower heavy boosters shed off!
  const hasSideBoosters = stageNum <= 2;
  const hasHeavyCore = stageNum <= 4;
  const bodyW = hasHeavyCore ? 34 : 28;
  const bodyH = hasHeavyCore ? 114 : 96;
  const topY = -bodyH * 0.55;
  const botY = bodyH * 0.45;

  // 1. Dynamic Mach Vapor Cone on super-boost!
  if (flamePower > 1.05) {
    ctx.save();
    const coneAlpha = clamp((flamePower - 1.05) * 1.1, 0, 0.55);
    const cg = ctx.createLinearGradient(0, topY - 12, 0, topY + 62);
    cg.addColorStop(0, `rgba(224, 242, 254, ${coneAlpha})`);
    cg.addColorStop(1, 'rgba(224, 242, 254, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.moveTo(0, topY - 22);
    ctx.lineTo(bodyW * 1.9, topY + 64);
    ctx.lineTo(-bodyW * 1.9, topY + 64);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // 2. Engine Exhaust Plume!
  if (flamePower > 0.04) {
    const flick = 0.88 + 0.24 * Math.sin(time * 48);
    const fLen = (52 + flamePower * 95) * flick;
    const fW = (13 + flamePower * 12) * (0.94 + 0.12 * Math.cos(time * 37));

    // Outer radiant halo
    const haloG = ctx.createRadialGradient(0, botY + 18, 4, 0, botY + fLen * 0.45, fLen * 0.9);
    if (plasmaMode) {
      haloG.addColorStop(0, 'rgba(103, 232, 249, 0.65)');
      haloG.addColorStop(0.5, 'rgba(56, 189, 248, 0.22)');
      haloG.addColorStop(1, 'rgba(56, 189, 248, 0)');
    } else {
      haloG.addColorStop(0, 'rgba(251, 146, 60, 0.62)');
      haloG.addColorStop(0.5, 'rgba(239, 68, 68, 0.20)');
      haloG.addColorStop(1, 'rgba(239, 68, 68, 0)');
    }
    ctx.fillStyle = haloG;
    ctx.beginPath();
    ctx.ellipse(0, botY + fLen * 0.42, fW * 2.2, fLen * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();

    // Main outer flame tongue
    const fg = ctx.createLinearGradient(0, botY + 4, 0, botY + fLen);
    if (plasmaMode) {
      fg.addColorStop(0, '#FFFFFF');
      fg.addColorStop(0.28, '#67E8F9');
      fg.addColorStop(0.68, '#3B82F6');
      fg.addColorStop(1, 'rgba(139, 92, 246, 0)');
    } else {
      fg.addColorStop(0, '#FFFBEB');
      fg.addColorStop(0.25, '#FDE047');
      fg.addColorStop(0.62, '#F97316');
      fg.addColorStop(1, 'rgba(220, 38, 38, 0)');
    }
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-fW, botY + 6);
    ctx.quadraticCurveTo(-fW * 0.7, botY + fLen * 0.62, 0, botY + fLen);
    ctx.quadraticCurveTo(fW * 0.7, botY + fLen * 0.62, fW, botY + 6);
    ctx.closePath();
    ctx.fill();

    // Mach shock diamonds inside plume!
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    for (let d = 0; d < 3; d++) {
      const dy = botY + 18 + d * (fLen * 0.21);
      const dw = fW * (0.44 - d * 0.10);
      ctx.beginPath();
      ctx.moveTo(0, dy - 7);
      ctx.lineTo(dw, dy);
      ctx.lineTo(0, dy + 9);
      ctx.lineTo(-dw, dy);
      ctx.closePath();
      ctx.fill();
    }

    // Side booster plumes on Stages 1-2
    if (hasSideBoosters) {
      for (const side of [-1, 1]) {
        const sx = side * (bodyW * 0.78);
        const sLen = fLen * 0.68;
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.moveTo(sx - 6, botY + 4);
        ctx.quadraticCurveTo(sx - 4, botY + sLen * 0.6, sx, botY + sLen);
        ctx.quadraticCurveTo(sx + 4, botY + sLen * 0.6, sx + 6, botY + 4);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  // 3. Side Heavy Boosters (Stages 1-2)
  if (hasSideBoosters) {
    for (const side of [-1, 1]) {
      const bx = side * (bodyW * 0.78);
      const bw = 13;
      const bh = 62;
      const by = botY - bh + 2;
      const bg = ctx.createLinearGradient(bx - bw * 0.5, 0, bx + bw * 0.5, 0);
      bg.addColorStop(0, '#CBD5E1');
      bg.addColorStop(0.42, '#F8FAFC');
      bg.addColorStop(1, '#64748B');
      ctx.fillStyle = bg;
      roundRectPath(ctx, bx - bw * 0.5, by, bw, bh, 4);
      ctx.fill();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Nosecone tip on side booster
      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.moveTo(bx - bw * 0.5, by + 4);
      ctx.quadraticCurveTo(bx, by - 14, bx + bw * 0.5, by + 4);
      ctx.closePath();
      ctx.fill();

      // Booster nozzle
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.moveTo(bx - 4, botY);
      ctx.lineTo(bx + 4, botY);
      ctx.lineTo(bx + 5.5, botY + 7);
      ctx.lineTo(bx - 5.5, botY + 7);
      ctx.closePath();
      ctx.fill();
    }
  }

  // 4. Swept Aerospace Tail Fins
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * (bodyW * 0.46), botY - 26);
    ctx.lineTo(side * (bodyW * 0.46 + (hasSideBoosters ? 22 : 16)), botY + 4);
    ctx.lineTo(side * (bodyW * 0.46), botY - 2);
    ctx.closePath();
    ctx.fillStyle = '#DC2626';
    ctx.fill();
    ctx.strokeStyle = '#7F1D1D';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  // 5. Main Engine Nozzle Bell
  const nozG = ctx.createLinearGradient(-12, botY, 12, botY);
  nozG.addColorStop(0, '#334155');
  nozG.addColorStop(0.5, '#94A3B8');
  nozG.addColorStop(1, '#0F172A');
  ctx.fillStyle = nozG;
  ctx.beginPath();
  ctx.moveTo(-9, botY - 2);
  ctx.lineTo(9, botY - 2);
  ctx.lineTo(13, botY + 11);
  ctx.lineTo(-13, botY + 11);
  ctx.closePath();
  ctx.fill();

  // 6. Main Cylindrical Fuselage (Brushed Aerospace Titanium-White Gradient)
  const hullG = ctx.createLinearGradient(-bodyW * 0.5, 0, bodyW * 0.5, 0);
  hullG.addColorStop(0, '#94A3B8');
  hullG.addColorStop(0.28, '#FFFFFF');
  hullG.addColorStop(0.58, '#F1F5F9');
  hullG.addColorStop(1, '#475569');
  ctx.fillStyle = hullG;
  roundRectPath(ctx, -bodyW * 0.5, topY + 26, bodyW, bodyH - 26, 4);
  ctx.fill();
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Ogive Payload Fairing Nosecone
  ctx.beginPath();
  ctx.moveTo(-bodyW * 0.5, topY + 28);
  ctx.quadraticCurveTo(-bodyW * 0.48, topY - 4, 0, topY - 26);
  ctx.quadraticCurveTo(bodyW * 0.48, topY - 4, bodyW * 0.5, topY + 28);
  ctx.closePath();
  ctx.fillStyle = hullG;
  ctx.fill();
  ctx.stroke();

  // Crimson aerospace nose tip + mission stripes
  ctx.save();
  ctx.clip();
  ctx.fillStyle = '#DC2626';
  ctx.fillRect(-bodyW, topY - 28, bodyW * 2, 18);
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(-bodyW, topY + 22, bodyW * 2, 5);
  ctx.restore();

  // Dark interstage ring (pulses golden-cyan when ready to separate & boost!)
  const ringY = botY - 30;
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(-bodyW * 0.5, ringY, bodyW, 10);
  if (readyGlow > 0) {
    ctx.save();
    ctx.shadowColor = '#FDE047';
    ctx.shadowBlur = 14 * readyGlow;
    ctx.fillStyle = `rgba(253, 224, 71, ${0.45 + 0.55 * readyGlow})`;
    ctx.fillRect(-bodyW * 0.5 - 2, ringY + 2.5, bodyW + 4, 5);
    ctx.restore();
  }

  // Crew / Avionics Porthole Window
  const winY = topY + 46;
  ctx.beginPath();
  ctx.arc(0, winY, 7.2, 0, Math.PI * 2);
  ctx.fillStyle = '#1E293B';
  ctx.fill();
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  const wg = ctx.createRadialGradient(-2, winY - 2, 1, 0, winY, 6);
  wg.addColorStop(0, '#E0F2FE');
  wg.addColorStop(0.55, '#0284C7');
  wg.addColorStop(1, '#082F49');
  ctx.beginPath();
  ctx.arc(0, winY, 5.2, 0, Math.PI * 2);
  ctx.fillStyle = wg;
  ctx.fill();

  // Subtle vertical China-aerospace red accent bar on fuselage
  ctx.fillStyle = '#DC2626';
  ctx.fillRect(-2.5, winY + 13, 5, 18);

  // Subtle engine ember glow when coasting to apogee
  if (coasting) {
    ctx.fillStyle = 'rgba(251, 146, 60, 0.55)';
    ctx.beginPath();
    ctx.arc(0, botY + 10, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

// =========================================================================
// Main Core Factory — 《点火升空：冲破宇宙》(Multi-Stage Rocket Boost v1)
// =========================================================================
export function createRocketBoostCore({ isFeed = false } = {}) {
  const audio = createRocketAudio();
  const juice = createJuice();

  const bgLaunchpad = loadBgImage(`assets/launchpad_bg.jpg?v=${ASSET_VER}`);
  const bgCosmos = loadBgImage(`assets/cosmos_bg.jpg?v=${ASSET_VER}`);

  let record = loadRecord();

  // Flight state machine:
  // 'launchpad' -> 'boost_climb' -> 'ignition_window' -> (repeat!) -> 'coasting' -> 'summary'
  let phase = 'launchpad';
  let stageNum = 1; // 1 = launchpad ignition, 2 = 2nd stage boost, etc.
  let altitude = 0; // true altitude in meters
  let displayAlt = 0; // smooth rolling odometer value
  let altStartOfClimb = 0;
  let altTargetOfClimb = 0;

  let perfectCount = 0;
  let perfectStreak = 0;
  let maxStreak = 0;
  let isNewRecord = false;
  let cutoffReason = 'overheat'; // 'overheat' | 'timeout'

  // Dashboard needle & fuel window state
  let needlePhase = 0; // radians
  let needlePos = 0; // -1..1 (0 = dead-center PERFECT!)
  let prevNeedleSign = 0;
  let windowRemain = 3.0;
  let windowTotal = 3.0;
  let lastGrade = null; // 'PERFECT' | 'GREAT' | 'GOOD' | 'FAIL'
  let lastGainAlt = 0;

  // Timers & camera scroll
  let climbTimer = 0;
  let climbDur = 1.05;
  let coastTimer = 0;
  let totalTime = 0;
  let purePosterMode = false;
  let flamePower = 0;
  let plasmaMode = false;
  let worldScroll = 0; // cumulative visual climb distance for parallax sky/stars
  let visualSpeed = 0;
  let highestMilestoneIdx = 0;
  let milestoneBanner = null; // { name, badge, col, timer }

  // Visual entities
  const stars = [];
  for (let i = 0; i < 65; i++) {
    stars.push({
      x: Math.random(),
      y: Math.random(),
      r: 0.7 + Math.random() * 1.8,
      spd: 0.35 + Math.random() * 1.15,
      twinkle: Math.random() * Math.PI * 2,
    });
  }
  const clouds = [];
  const exhaust = [];
  const detachedStages = []; // physically falling spent boosters!
  const shockwaves = [];
  const popTexts = [];
  const confetti = [];

  // Hit rects
  let rectIgniteBtn = null;
  let rectSoundBtn = null;
  let rectFullscreenBtn = null;
  let rectReplayBtn = null;
  let rectPosterBtn = null;
  let lastLayout = { w: 390, h: 844, contentCx: 195, rocketX: 195, rocketY: 420 };

  function resetFlight() {
    phase = 'launchpad';
    stageNum = 1;
    altitude = 0;
    displayAlt = 0;
    altStartOfClimb = 0;
    altTargetOfClimb = 0;
    perfectCount = 0;
    perfectStreak = 0;
    maxStreak = 0;
    isNewRecord = false;
    cutoffReason = 'overheat';
    needlePhase = -Math.PI * 0.35;
    needlePos = Math.sin(needlePhase);
    prevNeedleSign = Math.sign(needlePos);
    windowRemain = 99;
    windowTotal = 99;
    lastGrade = null;
    lastGainAlt = 0;
    climbTimer = 0;
    coastTimer = 0;
    purePosterMode = false;
    flamePower = 0;
    plasmaMode = false;
    worldScroll = 0;
    visualSpeed = 0;
    highestMilestoneIdx = 0;
    milestoneBanner = null;
    clouds.length = 0;
    exhaust.length = 0;
    detachedStages.length = 0;
    shockwaves.length = 0;
    popTexts.length = 0;
    confetti.length = 0;
    juice.clear();
  }

  function spawnExhaustParticles(x, y, power, isPlasma, count = 4) {
    for (let i = 0; i < count; i++) {
      if (exhaust.length > 90) exhaust.shift();
      const spread = 16 + power * 18;
      exhaust.push({
        x: x + (Math.random() - 0.5) * 14,
        y: y + Math.random() * 8,
        vx: (Math.random() - 0.5) * spread,
        vy: 150 + power * 180 + Math.random() * 110,
        r: 4 + Math.random() * (6 + power * 4),
        color: isPlasma
          ? i % 2 === 0
            ? '#67E8F9'
            : '#E0F2FE'
          : i % 3 === 0
            ? '#FEF08A'
            : i % 3 === 1
              ? '#FB923C'
              : '#E7E5E4',
        life: 0.28 + Math.random() * 0.26,
        maxLife: 0.54,
      });
    }
  }

  function spawnDetachedBooster(rx, ry, oldStage) {
    const isSidePair = oldStage === 2;
    if (isSidePair) {
      for (const side of [-1, 1]) {
        detachedStages.push({
          x: rx + side * 26,
          y: ry + 20,
          vx: side * (58 + Math.random() * 24),
          vy: 140,
          rot: side * 0.12,
          vrot: side * (1.8 + Math.random() * 0.9),
          w: 13,
          h: 56,
          life: 1.6,
        });
      }
    } else {
      detachedStages.push({
        x: rx,
        y: ry + 42,
        vx: (Math.random() - 0.5) * 28,
        vy: 185,
        rot: 0,
        vrot: (Math.random() < 0.5 ? -1 : 1) * 1.4,
        w: 30,
        h: 44,
        life: 1.6,
      });
    }
  }

  function spawnPop(x, y, text, color = '#FDE047', size = 22) {
    for (let i = popTexts.length - 1; i >= 0; i--) {
      if (Math.abs(popTexts[i].y - y) < 38) popTexts.splice(i, 1);
    }
    popTexts.push({ x, y, vy: -34, text, color, size, life: 1.05, maxLife: 1.05 });
  }

  function spawnConfetti(count = 66) {
    const cols = ['#FDE047', '#38BDF8', '#34D399', '#F472B6', '#FB923C', '#FFFFFF'];
    for (let i = 0; i < count; i++) {
      const ang = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.6;
      const spd = 210 + Math.random() * 310;
      confetti.push({
        x: lastLayout.contentCx + (Math.random() - 0.5) * 120,
        y: lastLayout.h * 0.34,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 60,
        w: 6 + Math.random() * 6,
        h: 3.5 + Math.random() * 4,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 12,
        color: cols[i % cols.length],
        life: 1.0 + Math.random() * 0.8,
      });
    }
  }

  function commitFlightRecord() {
    const newBest = altitude > record.bestAlt && altitude > 0;
    isNewRecord = isNewRecord || newBest;
    record = {
      bestAlt: Math.max(record.bestAlt, altitude),
      bestStage: Math.max(record.bestStage, stageNum),
      bestPerfect: Math.max(record.bestPerfect, perfectCount),
      launches: record.launches,
    };
    saveRecord(record);
  }

  function enterCoasting(reason) {
    cutoffReason = reason;
    phase = 'coasting';
    coastTimer = 0;
    flamePower = 0;
    plasmaMode = false;
    altStartOfClimb = altitude;
    // Graceful weightless coast adds a small 8% inertia drift to the exact Apogee peak!
    altTargetOfClimb = altitude + Math.max(180, altitude * 0.08);
    audio.playCutoff();
    juice.addShake(11);
    spawnPop(
      lastLayout.contentCx,
      lastLayout.rocketY + 88,
      reason === 'timeout' ? '⛽ 燃料耗尽 · 引擎熄火！' : '💥 偏离燃区 · 过载熄火！',
      '#FDA4AF',
      19,
    );
  }

  function triggerIgnition(forcedPos = null) {
    if (phase !== 'launchpad' && phase !== 'ignition_window') return null;

    if (phase === 'launchpad') {
      record.launches += 1;
      saveRecord(record);
    }

    const cfg = getStageConfig(stageNum);
    const pos = forcedPos !== null ? forcedPos : needlePos;
    const err = Math.abs(pos);

    let grade = 'FAIL';
    let mult = 0;
    if (err <= cfg.perfectHalf) {
      grade = 'PERFECT';
      perfectCount += 1;
      perfectStreak += 1;
      maxStreak = Math.max(maxStreak, perfectStreak);
      mult = 2.6 * (1 + (perfectStreak - 1) * 0.48);
    } else if (err <= cfg.greatHalf) {
      grade = 'GREAT';
      perfectStreak = 0;
      mult = 1.45;
    } else if (err <= cfg.goodHalf) {
      grade = 'GOOD';
      perfectStreak = 0;
      mult = 0.85;
    } else {
      grade = 'FAIL';
      perfectStreak = 0;
    }

    lastGrade = grade;

    if (grade === 'FAIL') {
      enterCoasting('overheat');
      return { grade, altitude };
    }

    // Successful Ignition!!
    if (stageNum >= 2) {
      spawnDetachedBooster(lastLayout.rocketX, lastLayout.rocketY, stageNum);
      audio.playStageSep();
    }

    const gain = Math.round(cfg.baseGain * mult * (0.96 + Math.random() * 0.08));
    lastGainAlt = gain;
    altStartOfClimb = altitude;
    altTargetOfClimb = altitude + gain;

    phase = 'boost_climb';
    climbTimer = 0;
    climbDur = grade === 'PERFECT' ? 1.15 : 0.96;
    plasmaMode = grade === 'PERFECT';
    flamePower = grade === 'PERFECT' ? 1.55 : grade === 'GREAT' ? 1.18 : 0.88;
    visualSpeed = grade === 'PERFECT' ? 1450 : grade === 'GREAT' ? 1050 : 720;

    audio.playIgnite(grade, perfectStreak);
    juice.addShake(grade === 'PERFECT' ? 14 : grade === 'GREAT' ? 9 : 5);

    shockwaves.push({
      x: lastLayout.rocketX,
      y: lastLayout.rocketY + 34,
      r: 18,
      maxR: grade === 'PERFECT' ? 165 : 110,
      color: grade === 'PERFECT' ? '#67E8F9' : '#FDE047',
      life: 0.42,
      maxLife: 0.42,
    });

    const popTitle =
      grade === 'PERFECT'
        ? perfectStreak >= 2
          ? `⚡ 完美燃点 ×${perfectStreak} 连击！`
          : '⚡ 最佳燃点 · 超级推力！'
        : grade === 'GREAT'
          ? '🔥 精准助燃！'
          : '点火成功！';
    const popCol = grade === 'PERFECT' ? '#67E8F9' : grade === 'GREAT' ? '#FDE047' : '#86EFAC';
    spawnPop(lastLayout.contentCx, lastLayout.rocketY - 102, popTitle, popCol, grade === 'PERFECT' ? 23 : 20);
    spawnPop(
      lastLayout.contentCx,
      lastLayout.rocketY - 70,
      `+${formatAltitude(gain)}`,
      '#FFFBEB',
      17,
    );

    return { grade, gain, targetAlt: altTargetOfClimb };
  }

  function openNextIgnitionWindow() {
    stageNum += 1;
    const cfg = getStageConfig(stageNum);
    phase = 'ignition_window';
    windowTotal = cfg.windowSec;
    windowRemain = cfg.windowSec;
    // Start needle sweeping from one side smoothly so player can read its speed cleanly!
    needlePhase = (Math.random() < 0.5 ? -1 : 1) * (Math.PI * 0.44);
    needlePos = Math.sin(needlePhase);
    prevNeedleSign = Math.sign(needlePos);
    flamePower = 0.55;
    plasmaMode = false;
  }

  function checkMilestoneCrossed(curAlt) {
    for (let i = highestMilestoneIdx + 1; i < MILESTONES.length; i++) {
      if (curAlt >= MILESTONES[i].alt) {
        highestMilestoneIdx = i;
        const m = MILESTONES[i];
        milestoneBanner = { name: m.name, badge: m.badge, col: m.col, timer: 2.1 };
      }
    }
  }

  // ---------- Deterministic QA Verification Hook ----------
  if (typeof window !== 'undefined') {
    window.__ROCKET_BOOST_TEST__ = {
      getState: () => ({
        phase,
        stageNum,
        altitude,
        displayAlt,
        altitudeText: formatAltitude(displayAlt),
        perfectCount,
        perfectStreak,
        maxStreak,
        needlePos: +needlePos.toFixed(3),
        windowRemain: +windowRemain.toFixed(2),
        lastGrade,
        cutoffReason,
        milestone: getCurrentMilestone(displayAlt).cur.name,
        isFeed,
        purePosterMode,
        igniteBtnCenter: rectIgniteBtn
          ? { x: Math.round(rectIgniteBtn.x + rectIgniteBtn.w * 0.5), y: Math.round(rectIgniteBtn.y + rectIgniteBtn.h * 0.5) }
          : null,
      }),
      waitAssetsReady() {
        return Promise.all([
          new Promise((res) => loadBgImage(`assets/launchpad_bg.jpg?v=${ASSET_VER}`, () => res(true))),
          new Promise((res) => loadBgImage(`assets/cosmos_bg.jpg?v=${ASSET_VER}`, () => res(true))),
        ]);
      },
      fireAt(pos = 0) {
        return triggerIgnition(pos);
      },
      // Fast-forward climb straight into next ignition window for deterministic visual testing
      fastForwardToWindow() {
        if (phase === 'boost_climb') {
          altitude = altTargetOfClimb;
          displayAlt = altitude;
          worldScroll += 900;
          checkMilestoneCrossed(altitude);
          openNextIgnitionWindow();
        }
      },
      fastForwardToSummary() {
        if (phase === 'coasting') {
          altitude = altTargetOfClimb;
          displayAlt = altitude;
          checkMilestoneCrossed(altitude);
          commitFlightRecord();
          phase = 'summary';
          spawnConfetti(60);
        }
      },
      setNeedle(pos) {
        needlePos = clamp(pos, -1, 1);
      },
      togglePurePoster() {
        if (phase === 'summary') purePosterMode = !purePosterMode;
      },
      reset() {
        resetFlight();
      },
    };
  }

  resetFlight();

  return {
    isPlayable() {
      return true;
    },
    activate() {
      loadBgImage(`assets/launchpad_bg.jpg?v=${ASSET_VER}`);
      loadBgImage(`assets/cosmos_bg.jpg?v=${ASSET_VER}`);
    },
    deactivate() {},
    pause() {},
    restart() {
      resetFlight();
    },
    destroy() {},

    update(dtRaw) {
      const dt = Math.min(dtRaw, 0.05);
      totalTime += dt;
      juice.update(dt);

      if (milestoneBanner) {
        milestoneBanner.timer -= dt;
        if (milestoneBanner.timer <= 0) milestoneBanner = null;
      }

      // 1. Needle sweep during Launchpad & Mid-Flight Ignition Window
      if (phase === 'launchpad' || phase === 'ignition_window') {
        const cfg = getStageConfig(stageNum);
        needlePhase += dt * cfg.speed * 2.15;
        needlePos = Math.sin(needlePhase);
        const curSign = Math.sign(needlePos);
        if (phase === 'ignition_window' && prevNeedleSign !== 0 && curSign !== prevNeedleSign) {
          audio.playApexTick();
        }
        prevNeedleSign = curSign;

        if (phase === 'ignition_window') {
          windowRemain -= dt;
          // Rocket continues steady flight upward while waiting for tap!
          worldScroll += dt * 440;
          altitude += Math.max(8, altitude * 0.015) * dt;
          displayAlt = altitude;
          spawnExhaustParticles(lastLayout.rocketX, lastLayout.rocketY + 50, 0.55, false, 2);
          if (windowRemain <= 0) {
            windowRemain = 0;
            enterCoasting('timeout');
          }
        } else {
          // Gentle pre-launch cryogenic steam drifting at launchpad base
          if (Math.random() < 0.35 && exhaust.length < 36) {
            exhaust.push({
              x: lastLayout.rocketX + (Math.random() - 0.5) * 44,
              y: lastLayout.rocketY + 56,
              vx: 22 + Math.random() * 28,
              vy: -6 - Math.random() * 14,
              r: 8 + Math.random() * 11,
              color: 'rgba(241, 245, 249, 0.42)',
              life: 0.75 + Math.random() * 0.45,
              maxLife: 1.2,
            });
          }
        }
      }

      // 2. Roaring Boost Climb phase
      if (phase === 'boost_climb') {
        climbTimer += dt;
        const p = clamp(climbTimer / climbDur, 0, 1);
        const eased = 1 - Math.pow(1 - p, 2.3);
        altitude = altStartOfClimb + (altTargetOfClimb - altStartOfClimb) * eased;
        displayAlt = altitude;
        checkMilestoneCrossed(altitude);

        const curSpd = visualSpeed * (1.15 - p * 0.45);
        worldScroll += curSpd * dt;
        spawnExhaustParticles(lastLayout.rocketX, lastLayout.rocketY + 52, flamePower, plasmaMode, plasmaMode ? 5 : 3);

        // Passing clouds below 60km
        if (altitude < 8e4 && Math.random() < 0.25 && clouds.length < 14) {
          clouds.push({
            x: Math.random() * lastLayout.w,
            y: -60,
            w: 80 + Math.random() * 110,
            h: 26 + Math.random() * 28,
            spd: 420 + Math.random() * 380,
            alpha: 0.30 + Math.random() * 0.32,
          });
        }

        if (p >= 1) {
          altitude = altTargetOfClimb;
          displayAlt = altitude;
          openNextIgnitionWindow();
        }
      }

      // 3. Weightless Coasting Arc to Exact Peak Apogee!
      if (phase === 'coasting') {
        coastTimer += dt;
        const p = clamp(coastTimer / 1.25, 0, 1);
        const eased = 1 - Math.pow(1 - p, 3);
        altitude = altStartOfClimb + (altTargetOfClimb - altStartOfClimb) * eased;
        displayAlt = altitude;
        checkMilestoneCrossed(altitude);
        worldScroll += Math.max(20, (1 - p) * 360) * dt;

        if (p < 0.5 && Math.random() < 0.5) {
          exhaust.push({
            x: lastLayout.rocketX + (Math.random() - 0.5) * 14,
            y: lastLayout.rocketY + 54,
            vx: (Math.random() - 0.5) * 28,
            vy: 60 + Math.random() * 50,
            r: 6 + Math.random() * 8,
            color: 'rgba(148, 163, 184, 0.5)',
            life: 0.55,
            maxLife: 0.55,
          });
        }

        if (p >= 1) {
          altitude = altTargetOfClimb;
          displayAlt = altitude;
          commitFlightRecord();
          phase = 'summary';
          if (altitude >= 1e5 || isNewRecord) spawnConfetti(68);
        }
      }

      // Update clouds
      for (let i = clouds.length - 1; i >= 0; i--) {
        clouds[i].y += clouds[i].spd * dt;
        if (clouds[i].y > lastLayout.h + 80) clouds.splice(i, 1);
      }

      // Update exhaust / steam
      for (let i = exhaust.length - 1; i >= 0; i--) {
        const e = exhaust[i];
        e.life -= dt;
        if (e.life <= 0) {
          exhaust.splice(i, 1);
          continue;
        }
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        e.r += 14 * dt;
      }

      // Update physically tumbling detached booster stages!
      for (let i = detachedStages.length - 1; i >= 0; i--) {
        const b = detachedStages[i];
        b.life -= dt;
        if (b.life <= 0) {
          detachedStages.splice(i, 1);
          continue;
        }
        b.vy += 320 * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.rot += b.vrot * dt;
      }

      // Update Mach shockwaves
      for (let i = shockwaves.length - 1; i >= 0; i--) {
        const s = shockwaves[i];
        s.life -= dt;
        if (s.life <= 0) {
          shockwaves.splice(i, 1);
          continue;
        }
        const t = 1 - s.life / s.maxLife;
        s.r = 18 + (s.maxR - 18) * t;
      }

      // Update floating popups & confetti
      for (let i = popTexts.length - 1; i >= 0; i--) {
        const p = popTexts[i];
        p.life -= dt;
        if (p.life <= 0) {
          popTexts.splice(i, 1);
          continue;
        }
        p.y += p.vy * dt;
      }
      for (let i = confetti.length - 1; i >= 0; i--) {
        const c = confetti[i];
        c.life -= dt;
        if (c.life <= 0) {
          confetti.splice(i, 1);
          continue;
        }
        c.vy += 380 * dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.rot += c.vrot * dt;
      }
    },

    pointer(type, pt, bridge) {
      if (!pt || type !== 'pointerdown') return;

      if (rectSoundBtn && hitRect(pt, rectSoundBtn)) {
        audio.toggleMute();
        return;
      }
      if (isFeed && rectFullscreenBtn && hitRect(pt, rectFullscreenBtn)) {
        if (bridge && bridge.enterDetail) bridge.enterDetail();
        return;
      }

      if (phase === 'summary') {
        if (purePosterMode) {
          purePosterMode = false;
          return;
        }
        if (rectReplayBtn && hitRect(pt, rectReplayBtn)) {
          resetFlight();
          return;
        }
        if (rectPosterBtn && hitRect(pt, rectPosterBtn)) {
          purePosterMode = true;
          return;
        }
        return;
      }

      if (phase === 'coasting') {
        if (coastTimer >= 0.4) {
          altitude = altTargetOfClimb;
          displayAlt = altitude;
          commitFlightRecord();
          phase = 'summary';
          if (altitude >= 1e5 || isNewRecord) spawnConfetti(60);
        }
        return;
      }

      if (phase === 'launchpad' || phase === 'ignition_window') {
        // Clicking the big Dashboard Button OR tapping anywhere on the flight stage fires ignition!
        if ((rectIgniteBtn && hitRect(pt, rectIgniteBtn)) || pt.y > 90) {
          triggerIgnition();
        }
      }
    },

    draw(ctx, w, h, safe, bridge) {
      setCtxLogicalSize(ctx, w, h);

      const safeTop = Math.max(12, safe ? safe.top : 14);
      const safeBot = Math.min(h - 14, safe ? safe.bottom : h - 18);
      const rightSafe = isFeed
        ? Math.min(
            w - 64,
            bridge && bridge.getRightSafeX
              ? Math.min(bridge.getRightSafeX(h * 0.55, 10), bridge.getRightSafeX(h * 0.72, 10))
              : w - 64,
          )
        : w - 14;
      const contentW = isFeed ? Math.max(220, Math.min(w - 28, rightSafe - 14)) : w - 28;
      const contentX = isFeed ? 14 : (w - contentW) * 0.5;
      const contentCx = contentX + contentW * 0.5;

      // Space transition factor: 0 (sunny launchpad) -> 1 (deep space cosmos!)
      const spaceT = clamp(Math.log10(Math.max(1, displayAlt / 4500)) / 1.85, 0, 1);

      // 1. Dynamic Seamless Sky -> Stratosphere -> Deep Cosmos Backdrop
      ctx.save();
      juice.applyShake(ctx, w, h);
      this.drawSkyAndCosmos(ctx, w, h, spaceT);

      // 2. Left Aerospace Vertical Altimeter Ruler
      this.drawAltimeterRuler(ctx, contentX, safeTop + 108, safeBot - 220);

      // 3. Rocket Positioning (grounded on retractable launchpad stand cleanly above dashboard!)
      const dashH = h < 700 ? 186 : 204;
      const flightTop = safeTop + 104;
      const flightBot = safeBot - dashH;
      const rocketScale = h < 700 ? 0.86 : 1.02;
      const flightMidY = flightTop + (flightBot - flightTop) * 0.48;
      const padRocketY = flightBot - 82 * rocketScale;
      const launchBlend = phase === 'launchpad' ? 0 : clamp(worldScroll / 260, 0, 1);
      const rocketX = contentCx;
      let rocketY = padRocketY + (flightMidY - padRocketY) * launchBlend;
      if (phase === 'boost_climb') {
        rocketY -= Math.sin(clamp(climbTimer / climbDur, 0, 1) * Math.PI) * 26;
      } else if (phase === 'coasting') {
        rocketY -= Math.sin(clamp(coastTimer / 1.25, 0, 1) * Math.PI * 0.5) * 32;
      }
      lastLayout = { w, h, contentCx, rocketX, rocketY };

      // Launchpad steel clamp base right under rocket before liftoff (scrolls away cleanly!)
      if (worldScroll < 240) {
        const standAlpha = clamp(1 - worldScroll / 210, 0, 1);
        const standY = padRocketY + 60 * rocketScale + worldScroll * 0.85;
        ctx.save();
        ctx.globalAlpha = standAlpha;
        // Heavy steel flame-trench platform deck
        roundRectPath(ctx, rocketX - 58 * rocketScale, standY, 116 * rocketScale, 12 * rocketScale, 4);
        ctx.fillStyle = '#334155';
        ctx.fill();
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        // Twin hold-down umbilical arms (swing outward on liftoff!)
        const openAng = clamp(worldScroll / 120, 0, 1) * 0.72;
        for (const side of [-1, 1]) {
          ctx.save();
          ctx.translate(rocketX + side * 40 * rocketScale, standY);
          ctx.rotate(side * openAng);
          ctx.fillStyle = '#DC2626';
          ctx.fillRect(-3 * rocketScale, -34 * rocketScale, 6 * rocketScale, 34 * rocketScale);
          ctx.fillStyle = '#FDE047';
          ctx.fillRect(side === -1 ? 0 : -12 * rocketScale, -32 * rocketScale, 12 * rocketScale, 5 * rocketScale);
          ctx.restore();
        }
        ctx.restore();
      }

      // 4. Exhaust Plume Particles, Shockwaves & Tumbling Detached Boosters
      for (let i = 0; i < exhaust.length; i++) {
        const e = exhaust[i];
        ctx.save();
        ctx.globalAlpha = clamp(e.life / e.maxLife, 0, 1) * 0.72;
        ctx.fillStyle = e.color;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      for (let i = 0; i < detachedStages.length; i++) {
        const b = detachedStages[i];
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(b.rot);
        ctx.globalAlpha = clamp(b.life, 0, 1);
        const bg = ctx.createLinearGradient(-b.w * 0.5, 0, b.w * 0.5, 0);
        bg.addColorStop(0, '#64748B');
        bg.addColorStop(0.5, '#E2E8F0');
        bg.addColorStop(1, '#334155');
        ctx.fillStyle = bg;
        roundRectPath(ctx, -b.w * 0.5, -b.h * 0.5, b.w, b.h, 3);
        ctx.fill();
        ctx.fillStyle = '#F97316';
        ctx.fillRect(-b.w * 0.5, -b.h * 0.5, b.w, 6);
        ctx.restore();
      }

      for (let i = 0; i < shockwaves.length; i++) {
        const s = shockwaves[i];
        ctx.save();
        ctx.globalAlpha = clamp(s.life / s.maxLife, 0, 1) * 0.85;
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.ellipse(s.x, s.y, s.r, s.r * 0.34, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 5. The Hero Multi-Stage Rocket!
      const wobble =
        phase === 'boost_climb'
          ? Math.sin(totalTime * 42) * 0.025
          : phase === 'coasting'
            ? Math.sin(totalTime * 4) * 0.06
            : 0;
      const readyGlow = phase === 'ignition_window' ? 0.5 + 0.5 * Math.sin(totalTime * 12) : 0;
      drawRocket(ctx, rocketX, rocketY, rocketScale, {
        stageNum,
        flamePower,
        plasmaMode,
        readyGlow,
        tilt: wobble,
        time: totalTime,
        coasting: phase === 'coasting',
      });

      // Apogee Peak Altitude Line during coasting freeze!
      if (phase === 'coasting') {
        const lineY = rocketY - 76 * rocketScale;
        ctx.save();
        ctx.setLineDash([6, 5]);
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.88)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(contentX + 18, lineY);
        ctx.lineTo(contentX + contentW - 18, lineY);
        ctx.stroke();
        ctx.setLineDash([]);
        drawBadge(ctx, contentCx, lineY - 16, `▲ 最高海拔 ${formatAltitude(displayAlt)}`, {
          bg: 'rgba(15, 23, 42, 0.90)',
          color: '#FDE047',
          border: 'rgba(253, 224, 71, 0.85)',
          fontSize: 12.5,
          h: 25,
          padX: 12,
        });
        ctx.restore();
      }

      // 6. Milestone Celebration Banner & Floating Popups
      if (milestoneBanner) {
        const alpha = clamp(milestoneBanner.timer * 2, 0, 1);
        ctx.save();
        ctx.globalAlpha = alpha;
        drawBadge(ctx, contentCx, flightTop + 18, `★ ${milestoneBanner.name} ★`, {
          bg: 'rgba(15, 23, 42, 0.90)',
          color: milestoneBanner.col,
          border: milestoneBanner.col,
          fontSize: 12.5,
          h: 26,
          padX: 14,
          maxWidth: contentW - 16,
        });
        ctx.restore();
      }

      for (let i = 0; i < popTexts.length; i++) {
        const p = popTexts[i];
        ctx.save();
        ctx.globalAlpha = clamp((p.life / p.maxLife) * 2.1, 0, 1);
        fillFittedText(ctx, p.text, p.x, p.y, contentW - 12, p.size, {
          weight: 900,
          color: p.color,
          strokeColor: 'rgba(6, 10, 20, 0.92)',
          strokeWidth: 4.5,
        });
        ctx.restore();
      }

      ctx.restore(); // end shake

      // 7. Top Hero Altitude Odometer HUD
      this.drawTopHud(ctx, contentX, safeTop + 2, contentW, 92);

      // 8. Bottom Semicircular Aerospace Thrust Dashboard & Push Button!
      rectIgniteBtn = null;
      if (phase !== 'summary') {
        this.drawThrustDashboard(ctx, contentX, safeBot - dashH, contentW, dashH);
      }

      // 9. Confetti
      for (let i = 0; i < confetti.length; i++) {
        const c = confetti[i];
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rot);
        ctx.globalAlpha = clamp(c.life, 0, 1);
        ctx.fillStyle = c.color;
        ctx.fillRect(-c.w * 0.5, -c.h * 0.5, c.w, c.h);
        ctx.restore();
      }

      // 10. Aerospace Flight Log Scorecard Modal
      rectReplayBtn = null;
      rectPosterBtn = null;
      if (phase === 'summary') {
        this.drawSummaryCard(ctx, w, h, safe);
      }
    },

    drawSkyAndCosmos(ctx, w, h, spaceT) {
      // Base deep space gradient
      const sg = ctx.createLinearGradient(0, 0, 0, h);
      sg.addColorStop(0, '#020617');
      sg.addColorStop(0.5, spaceT > 0.5 ? '#070D24' : '#0F2A56');
      sg.addColorStop(1, spaceT > 0.6 ? '#0A1026' : '#1E4E8C');
      ctx.fillStyle = sg;
      ctx.fillRect(0, 0, w, h);

      // Deep cosmos nebula backdrop fades in smoothly above 15 km with 100% seamless mirrored scrolling!
      if (spaceT > 0.05 && bgCosmos && bgCosmos.complete && bgCosmos.naturalWidth > 0) {
        ctx.save();
        ctx.globalAlpha = clamp((spaceT - 0.05) * 1.12, 0, 0.92);
        const period = h * 2;
        const shift = (worldScroll * 0.04) % period;
        for (let k = -1; k <= 1; k++) {
          const yBase = shift + k * period;
          // Tile A (normal upright)
          if (yBase < h && yBase + h > 0) {
            ctx.drawImage(bgCosmos, 0, yBase, w, h);
          }
          // Tile B (vertically mirrored right above Tile A -> zero seam!)
          const yMir = yBase - h;
          if (yMir < h && yMir + h > 0) {
            ctx.save();
            ctx.translate(0, yMir + h);
            ctx.scale(1, -1);
            ctx.drawImage(bgCosmos, 0, 0, w, h);
            ctx.restore();
          }
        }
        ctx.restore();
      }

      // Parallax twinkling starfield & hyperspeed star streaks!
      if (spaceT > 0.08) {
        const starAlpha = clamp((spaceT - 0.08) * 1.25, 0, 1);
        const streakLen = phase === 'boost_climb' ? (plasmaMode ? 36 : 22) : phase === 'ignition_window' ? 8 : 0;
        ctx.save();
        for (let i = 0; i < stars.length; i++) {
          const st = stars[i];
          const sx = st.x * w;
          const sy = ((st.y * h + worldScroll * st.spd * 0.45) % (h + 40)) - 20;
          const tw = 0.55 + 0.45 * Math.sin(totalTime * 3.5 + st.twinkle);
          ctx.globalAlpha = starAlpha * tw;
          if (streakLen > 2) {
            ctx.strokeStyle = plasmaMode ? '#BAE6FD' : '#F8FAFC';
            ctx.lineWidth = st.r * 0.9;
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.lineTo(sx, sy + streakLen * st.spd);
            ctx.stroke();
          } else {
            ctx.fillStyle = '#F8FAFC';
            ctx.beginPath();
            ctx.arc(sx, sy, st.r, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }

      // Curved glowing azure Earth horizon arc visible right after crossing Kármán Line (~100 km - 10,000 km)
      if (displayAlt >= 3e4 && displayAlt < 5e8) {
        const arcP = clamp((Math.log10(displayAlt) - 4.5) / 3.8, 0, 1);
        const earthR = w * 1.55;
        const earthY = h * 0.72 + earthR + arcP * 260;
        ctx.save();
        ctx.globalAlpha = clamp(1 - arcP * 0.85, 0, 0.9);
        const eg = ctx.createRadialGradient(w * 0.5, earthY, earthR - 22, w * 0.5, earthY, earthR + 36);
        eg.addColorStop(0, '#0C4A6E');
        eg.addColorStop(0.55, '#38BDF8');
        eg.addColorStop(0.72, 'rgba(125, 211, 252, 0.45)');
        eg.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = eg;
        ctx.beginPath();
        ctx.arc(w * 0.5, earthY, earthR + 36, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Sunlit Coastal Spaceport Launchpad scrolls downward cleanly as rocket blasts off!
      if (worldScroll < h * 1.6 && bgLaunchpad && bgLaunchpad.complete && bgLaunchpad.naturalWidth > 0) {
        ctx.save();
        const padAlpha = clamp(1 - worldScroll / (h * 1.35), 0, 1);
        ctx.globalAlpha = padAlpha;
        // Cover-fit launchpad image and scroll downward smoothly
        const ir = bgLaunchpad.naturalWidth / bgLaunchpad.naturalHeight;
        const cr = w / h;
        let dw = w,
          dh = h,
          dx = 0,
          dy = 0;
        if (cr > ir) {
          dw = w;
          dh = w / ir;
          dy = h - dh;
        } else {
          dh = h;
          dw = h * ir;
          dx = (w - dw) * 0.5;
        }
        ctx.drawImage(bgLaunchpad, dx, dy + worldScroll * 0.85, dw, dh);
        ctx.restore();
      }

      // Passing troposphere clouds
      for (let i = 0; i < clouds.length; i++) {
        const c = clouds[i];
        ctx.save();
        ctx.globalAlpha = c.alpha * (1 - spaceT);
        ctx.fillStyle = '#F8FAFC';
        roundRectPath(ctx, c.x - c.w * 0.5, c.y, c.w, c.h, c.h * 0.5);
        ctx.fill();
        ctx.restore();
      }
    },

    drawAltimeterRuler(ctx, x, topY, botY) {
      if (botY - topY < 100) return;
      ctx.save();
      const rx = x + 4;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(rx, topY);
      ctx.lineTo(rx, botY);
      ctx.stroke();

      const spacing = 22;
      const offset = (worldScroll * 0.38) % spacing;
      for (let y = topY + offset; y <= botY; y += spacing) {
        const idx = Math.round((y - offset - topY) / spacing);
        const major = idx % 3 === 0;
        ctx.strokeStyle = major ? 'rgba(103, 232, 249, 0.65)' : 'rgba(148, 163, 184, 0.32)';
        ctx.beginPath();
        ctx.moveTo(rx, y);
        ctx.lineTo(rx + (major ? 12 : 6), y);
        ctx.stroke();
      }

      // Live altitude pointer caret on ruler
      const midY = (topY + botY) * 0.5;
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.moveTo(rx + 15, midY - 4);
      ctx.lineTo(rx + 7, midY);
      ctx.lineTo(rx + 15, midY + 4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    },

    drawTopHud(ctx, x, y, w, h) {
      ctx.save();
      roundRectPath(ctx, x, y, w, h, 18);
      ctx.fillStyle = 'rgba(8, 14, 28, 0.84)';
      ctx.fill();
      ctx.strokeStyle = plasmaMode ? 'rgba(103, 232, 249, 0.65)' : 'rgba(56, 189, 248, 0.42)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      const r1Y = y + 21;
      const btnSz = 26;
      rectSoundBtn = { x: x + w - btnSz - 10, y: r1Y - btnSz * 0.5, w: btnSz, h: btnSz };
      roundRectPath(ctx, rectSoundBtn.x, rectSoundBtn.y, btnSz, btnSz, 13);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.42)';
      ctx.lineWidth = 1;
      ctx.stroke();
      fillFittedText(ctx, audio.muted ? '静' : '音', rectSoundBtn.x + btnSz * 0.5, r1Y + 0.5, 20, 11.5, {
        weight: 800,
        color: audio.muted ? '#94A3B8' : '#FDE047',
      });

      let rightEdge = rectSoundBtn.x - 6;
      if (isFeed) {
        const fsW = 42;
        rectFullscreenBtn = { x: rightEdge - fsW, y: r1Y - 12, w: fsW, h: 24 };
        roundRectPath(ctx, rectFullscreenBtn.x, rectFullscreenBtn.y, fsW, 24, 12);
        ctx.fillStyle = 'rgba(2, 132, 199, 0.34)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.62)';
        ctx.lineWidth = 1;
        ctx.stroke();
        fillFittedText(ctx, '全屏', rectFullscreenBtn.x + fsW * 0.5, r1Y + 0.5, fsW - 8, 11.2, {
          weight: 800,
          color: '#E0F2FE',
        });
        rightEdge = rectFullscreenBtn.x - 6;
      } else {
        rectFullscreenBtn = null;
      }

      // Stage & Streak pill flush-left
      const stageTxt =
        phase === 'launchpad'
          ? '发射就绪 · 第 1 级'
          : perfectStreak >= 2
            ? `第 ${stageNum} 级 · 完美 ×${perfectStreak}`
            : `第 ${stageNum} 级推进`;
      const availBadgeW = Math.max(104, rightEdge - (x + 12));
      const badgeW = Math.min(148, availBadgeW);
      drawBadge(ctx, x + 10 + badgeW * 0.5, r1Y, stageTxt, {
        bg: perfectStreak >= 2 ? 'rgba(6, 182, 212, 0.28)' : 'rgba(56, 189, 248, 0.20)',
        color: perfectStreak >= 2 ? '#67E8F9' : '#BAE6FD',
        border: perfectStreak >= 2 ? 'rgba(103, 232, 249, 0.72)' : 'rgba(56, 189, 248, 0.48)',
        fontSize: 11.2,
        h: 23,
        padX: 10,
        maxWidth: badgeW,
      });

      // Row 2: Giant Live Altitude Odometer + Cosmic Milestone Sub-label!
      const r2Y = y + 58;
      const altText = formatAltitude(displayAlt);
      fillFittedText(ctx, altText, x + 14, r2Y, Math.max(100, w * 0.54 - 16), 30, {
        weight: 900,
        color: displayAlt > 0 ? '#FDE047' : '#F8FAFC',
        align: 'left',
      });

      const { cur, next } = getCurrentMilestone(displayAlt);
      const rightColW = Math.max(100, w * 0.44 - 12);
      fillFittedText(ctx, cur.badge, x + w - 12, r2Y - 10, rightColW, 13, {
        weight: 900,
        color: cur.col,
        align: 'right',
      });

      const subRight = next
        ? `距${next.badge} ${formatAltitude(Math.max(0, next.alt - displayAlt))}`
        : `最高纪录 ${formatAltitude(Math.max(displayAlt, record.bestAlt))}`;
      fillFittedText(ctx, subRight, x + w - 12, r2Y + 12, rightColW, 10.8, {
        weight: 700,
        color: '#94A3B8',
        align: 'right',
      });

      ctx.restore();
    },

    drawThrustDashboard(ctx, x, y, w, h) {
      ctx.save();
      const cx = x + w * 0.5;
      const isInteractive = phase === 'launchpad' || phase === 'ignition_window';
      const cfg = getStageConfig(stageNum);

      // Cockpit Instrument Pod Panel
      roundRectPath(ctx, x, y, w, h, 24);
      const pg = ctx.createLinearGradient(x, y, x, y + h);
      pg.addColorStop(0, 'rgba(15, 23, 42, 0.92)');
      pg.addColorStop(1, 'rgba(6, 10, 22, 0.96)');
      ctx.fillStyle = pg;
      ctx.fill();
      ctx.strokeStyle = isInteractive
        ? Math.abs(needlePos) <= cfg.perfectHalf
          ? 'rgba(103, 232, 249, 0.92)'
          : 'rgba(253, 224, 71, 0.58)'
        : 'rgba(56, 189, 248, 0.28)';
      ctx.lineWidth = isInteractive && Math.abs(needlePos) <= cfg.perfectHalf ? 2.4 : 1.5;
      ctx.stroke();

      // Bottom-up Thrust Gauge Geometry (guarantees 14px crisp gap between countdown ring & bottom caption on all screens!)
      const footY = y + h - 13;
      const btnR = clamp(Math.min(w * 0.145, (h - 58) * 0.28), 33, 41);
      const btnCy = footY - 16 - (btnR + 7);
      const arcCy = btnCy + 6;
      const arcR = Math.min(w * 0.40, arcCy - (y + 32), 108);
      const startAng = Math.PI * 1.12; // left (-158 deg)
      const endAng = Math.PI * 1.88; // right (-22 deg)
      const span = endAng - startAng;
      const midAng = (startAng + endAng) * 0.5; // -90 deg (top center apex!)
      const halfSpan = span * 0.5;

      const arcW = 15;

      // Base crimson cutoff outer track (Stage 2+; blue-slate safe track on Stage 1!)
      ctx.lineCap = 'butt';
      ctx.lineWidth = arcW;
      ctx.strokeStyle = stageNum === 1 ? 'rgba(56, 189, 248, 0.42)' : 'rgba(225, 29, 72, 0.78)';
      ctx.beginPath();
      ctx.arc(cx, arcCy, arcR, startAng, endAng);
      ctx.stroke();

      // GOOD zone (warm amber)
      const goodSpan = Math.min(1, cfg.goodHalf) * halfSpan;
      ctx.strokeStyle = '#F59E0B';
      ctx.beginPath();
      ctx.arc(cx, arcCy, arcR, midAng - goodSpan, midAng + goodSpan);
      ctx.stroke();

      // GREAT zone (vibrant emerald)
      const greatSpan = cfg.greatHalf * halfSpan;
      ctx.strokeStyle = '#10B981';
      ctx.beginPath();
      ctx.arc(cx, arcCy, arcR, midAng - greatSpan, midAng + greatSpan);
      ctx.stroke();

      // PERFECT GOLDEN APEX SWEET SPOT (`最佳燃点 ★`)
      const perfSpan = cfg.perfectHalf * halfSpan;
      ctx.save();
      ctx.shadowColor = '#67E8F9';
      ctx.shadowBlur = 12;
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = arcW + 3;
      ctx.beginPath();
      ctx.arc(cx, arcCy, arcR, midAng - perfSpan, midAng + perfSpan);
      ctx.stroke();
      ctx.restore();

      // Crisp aerospace dial tick marks along outer rim
      for (let t = 0; t <= 12; t++) {
        const a = startAng + (span * t) / 12;
        const inner = arcR - arcW * 0.5 - 3;
        const outer = arcR + arcW * 0.5 + (t === 6 ? 6 : 3);
        ctx.strokeStyle = t === 6 ? '#FFFFFF' : 'rgba(226, 232, 240, 0.42)';
        ctx.lineWidth = t === 6 ? 2.4 : 1.1;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * inner, arcCy + Math.sin(a) * inner);
        ctx.lineTo(cx + Math.cos(a) * outer, arcCy + Math.sin(a) * outer);
        ctx.stroke();
      }

      // Apex Star Label right above gauge top!
      fillFittedText(ctx, '★ 最佳燃点', cx, arcCy - arcR - 16, 92, 11.2, {
        weight: 900,
        color: isInteractive && Math.abs(needlePos) <= cfg.perfectHalf ? '#67E8F9' : '#FDE047',
      });
      if (stageNum >= 2) {
        fillFittedText(ctx, '熄火', cx - arcR - 6, arcCy - 18, 36, 10, { weight: 800, color: '#FDA4AF' });
        fillFittedText(ctx, '熄火', cx + arcR + 6, arcCy - 18, 36, 10, { weight: 800, color: '#FDA4AF' });
      }

      // Sweeping Neon Aerospace Needle (`指针`)
      const needleAng = midAng + needlePos * halfSpan;
      const onPerfect = isInteractive && Math.abs(needlePos) <= cfg.perfectHalf;
      ctx.save();
      ctx.translate(cx, arcCy);
      ctx.rotate(needleAng);
      ctx.shadowColor = onPerfect ? '#67E8F9' : '#FDE047';
      ctx.shadowBlur = onPerfect ? 16 : 8;
      ctx.strokeStyle = onPerfect ? '#FFFFFF' : '#FDE047';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(arcR * 0.48, 0);
      ctx.lineTo(arcR + 8, 0);
      ctx.stroke();
      // Glowing needle tip diamond
      ctx.fillStyle = onPerfect ? '#67E8F9' : '#FFFFFF';
      ctx.beginPath();
      ctx.arc(arcR + 4, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Center Big 3D Backlit Aerospace Push Button (`点火发射` / `助燃点火`)!
      rectIgniteBtn = { x: cx - btnR - 14, y: btnCy - btnR - 10, w: (btnR + 14) * 2, h: (btnR + 10) * 2 };

      // Live Fuel Countdown Ring hugging the button during Stage 2+ ignition windows!
      if (phase === 'ignition_window') {
        const frac = clamp(windowRemain / Math.max(0.1, windowTotal), 0, 1);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(cx, btnCy, btnR + 7, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = frac < 0.32 ? '#FB7185' : '#38BDF8';
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(cx, btnCy, btnR + 7, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * frac);
        ctx.stroke();
      }

      // Metallic bezel around push button
      ctx.beginPath();
      ctx.arc(cx, btnCy, btnR + 2.5, 0, Math.PI * 2);
      ctx.fillStyle = onPerfect ? '#67E8F9' : '#475569';
      ctx.fill();

      // Glossy 3D dome button surface
      const btnG = ctx.createRadialGradient(cx - btnR * 0.28, btnCy - btnR * 0.32, 4, cx, btnCy, btnR);
      if (!isInteractive) {
        btnG.addColorStop(0, '#334155');
        btnG.addColorStop(1, '#0F172A');
      } else if (onPerfect) {
        btnG.addColorStop(0, '#FEF08A');
        btnG.addColorStop(0.45, '#F59E0B');
        btnG.addColorStop(1, '#B45309');
      } else {
        btnG.addColorStop(0, '#FB7185');
        btnG.addColorStop(0.5, '#E11D48');
        btnG.addColorStop(1, '#881337');
      }
      ctx.beginPath();
      ctx.arc(cx, btnCy, btnR, 0, Math.PI * 2);
      ctx.fillStyle = btnG;
      ctx.fill();

      // Gloss highlight crescent
      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.beginPath();
      ctx.ellipse(cx, btnCy - btnR * 0.36, btnR * 0.56, btnR * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();

      // Button text
      const mainLbl =
        phase === 'launchpad'
          ? '点火'
          : phase === 'ignition_window'
            ? '助燃!'
            : phase === 'boost_climb'
              ? '推进中'
              : '滑行中';
      const subLbl =
        phase === 'launchpad'
          ? '发射升空'
          : phase === 'ignition_window'
            ? `第 ${stageNum} 级`
            : phase === 'boost_climb'
              ? lastGrade === 'PERFECT'
                ? '超燃!'
                : '爬升'
              : '冲向最高点';

      fillFittedText(ctx, mainLbl, cx, btnCy - 5, btnR * 1.65, 19, {
        weight: 900,
        color: isInteractive ? '#FFFFFF' : '#94A3B8',
      });
      fillFittedText(ctx, subLbl, cx, btnCy + 15, btnR * 1.6, 11, {
        weight: 800,
        color: onPerfect ? '#451A03' : isInteractive ? '#FFE4E6' : '#64748B',
      });

      // Bottom status micro-prompt inside dashboard pod
      const footText =
        phase === 'launchpad'
          ? '指针指向「★ 最佳燃点」时按下点火，推力飙升 3 倍！'
          : phase === 'ignition_window'
            ? `${cfg.label} · 抓准中间金区点击助燃（切勿误触红区熄火！）`
            : phase === 'boost_climb'
              ? '主引擎全功率喷射中 · 准备迎接下一级点火！'
              : '主引擎已关机 · 正在冲刺本局最终最高海拔…';
      fillFittedText(ctx, footText, cx, y + h - 13, w - 20, 10.8, {
        weight: 800,
        color: isInteractive ? '#E2E8F0' : '#94A3B8',
      });

      ctx.restore();
    },

    drawSummaryCard(ctx, w, h, safe) {
      ctx.save();
      ctx.fillStyle = 'rgba(4, 8, 18, 0.84)';
      ctx.fillRect(0, 0, w, h);

      const safeTop = Math.max(16, safe ? safe.top : 18);
      const safeBot = Math.min(h - 16, safe ? safe.bottom : h - 18);
      const availH = safeBot - safeTop;
      const cardW = Math.min(w - 30, 344);
      const cardH = Math.min(availH - 12, purePosterMode ? 390 : 458);
      const cardX = (w - cardW) * 0.5;
      const cardY = safeTop + (availH - cardH) * 0.5;
      const cx = cardX + cardW * 0.5;

      const { cur } = getCurrentMilestone(altitude);
      const accent = cur.col || '#38BDF8';

      roundRectPath(ctx, cardX, cardY, cardW, cardH, 24);
      const cg = ctx.createLinearGradient(cardX, cardY, cardX, cardY + cardH);
      cg.addColorStop(0, '#121E38');
      cg.addColorStop(0.55, '#0B1224');
      cg.addColorStop(1, '#070B16');
      ctx.fillStyle = cg;
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.4;
      ctx.stroke();

      ctx.fillStyle = accent;
      roundRectPath(ctx, cx - 54, cardY + 3, 108, 3.5, 2);
      ctx.fill();

      drawBadge(ctx, cx, cardY + 34, `🚀 ${cur.name}`, {
        bg: `${accent}26`,
        color: accent,
        border: `${accent}88`,
        fontSize: 13,
        h: 28,
        padX: 14,
        maxWidth: cardW - 28,
      });

      fillFittedText(ctx, '本次火箭最高飞行海拔', cx, cardY + 68, cardW - 40, 12.5, {
        weight: 700,
        color: '#94A3B8',
      });

      const heroAlt = formatAltitude(altitude);
      fillFittedText(ctx, heroAlt, cx, cardY + 112, cardW - 24, 42, {
        weight: 900,
        color: '#FDE047',
      });

      const beat = getBeatPercent(altitude, stageNum);
      fillFittedText(ctx, `${cur.badge} · 超越全网 ${beat} 航天发射员`, cx, cardY + 148, cardW - 28, 13.2, {
        weight: 800,
        color: '#E0F2FE',
      });

      if (isNewRecord) {
        drawBadge(ctx, cx, cardY + 174, '★ 刷新个人历史最高飞行高度！', {
          bg: 'rgba(16, 185, 129, 0.22)',
          color: '#6EE7B7',
          border: 'rgba(52, 211, 153, 0.55)',
          fontSize: 11.5,
          h: 22,
          padX: 12,
        });
      }

      const statY = cardY + (isNewRecord ? 196 : 178);
      const statX = cardX + 16;
      const statW = cardW - 32;
      roundRectPath(ctx, statX, statY, statW, 72, 16);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
      ctx.lineWidth = 1;
      ctx.stroke();

      const cols = [
        { label: '点火级数', val: `第 ${stageNum} 级`, col: '#F8FAFC' },
        { label: '最佳燃点', val: `${perfectCount} 次`, col: '#67E8F9' },
        { label: '最高连击', val: `${maxStreak} 连`, col: '#FDE047' },
      ];
      const cw = statW / 3;
      for (let i = 0; i < 3; i++) {
        const colCx = statX + cw * (i + 0.5);
        fillFittedText(ctx, cols[i].label, colCx, statY + 21, cw - 10, 11.5, { weight: 700, color: '#94A3B8' });
        fillFittedText(ctx, cols[i].val, colCx, statY + 48, cw - 10, 18, { weight: 900, color: cols[i].col });
        if (i < 2) {
          ctx.fillStyle = 'rgba(56, 189, 248, 0.20)';
          ctx.fillRect(statX + cw * (i + 1), statY + 15, 1, 42);
        }
      }

      fillFittedText(
        ctx,
        `我连点 ${stageNum} 级助燃把火箭送上 ${heroAlt}，你敢来破纪录吗？`,
        cx,
        statY + 98,
        cardW - 28,
        12.4,
        { weight: 800, color: '#FEF08A' },
      );

      if (!purePosterMode) {
        const btnW = cardW - 36;
        rectReplayBtn = { x: cardX + 18, y: cardY + cardH - 108, w: btnW, h: 46 };
        drawPillButton(ctx, rectReplayBtn, '🚀 重返发射台 · 再飞更高', {
          bg: '#E11D48',
          bgBottom: '#881337',
          text: '#FFF1F2',
          border: 'rgba(253, 224, 71, 0.92)',
          fontSize: 15.5,
          radius: 23,
          shimmer: totalTime,
        });

        rectPosterBtn = { x: cardX + 34, y: cardY + cardH - 52, w: btnW - 32, h: 36 };
        roundRectPath(ctx, rectPosterBtn.x, rectPosterBtn.y, rectPosterBtn.w, rectPosterBtn.h, 18);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(103, 232, 249, 0.42)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        fillFittedText(ctx, '隐藏按钮 · 生成纯净飞行战报', cx, rectPosterBtn.y + 18, rectPosterBtn.w - 14, 12.5, {
          weight: 800,
          color: '#BAE6FD',
        });
      } else {
        fillFittedText(ctx, '点火升空：冲破宇宙', cx, cardY + cardH - 54, cardW - 40, 15, {
          weight: 900,
          color: '#FDE047',
        });
        fillFittedText(ctx, '抓准仪表盘最佳燃点 · 逐级助燃冲出银河系', cx, cardY + cardH - 32, cardW - 32, 11.5, {
          weight: 700,
          color: '#94A3B8',
        });
        fillFittedText(ctx, '轻触任意处返回按钮', cx, cardY + cardH + 18, w - 40, 11.5, {
          weight: 600,
          color: 'rgba(148, 163, 184, 0.78)',
        });
      }

      ctx.restore();
    },
  };
}
