import {
  drawPillButton,
  drawBadge,
  fillFittedText,
  roundRectPath,
  hitRect,
  createJuice,
  setCtxLogicalSize,
} from '../../shared/canvas-ui.js';

const STORAGE_KEY = 'rocket_boost_earth_to_cosmos_v2';
const ASSET_VER = '20261231r2';
const LY_M = 9.4607e15;

// =========================================================================
// 14 Relatable Human -> Earth -> Orbital -> Cosmic Landmarks!
// Rocket climbs gradually past Eiffel Tower, Shanghai Tower, Burj Khalifa,
// Mt. Fuji, Mt. Everest, Airliner, Stratosphere, Kármán Line, Tiangong, Moon...
// =========================================================================
const LANDMARKS = [
  { alt: 0, id: 'pad', name: '滨海发射台', short: '发射台', badge: '发射就绪', col: '#BAE6FD', drawKind: null },
  { alt: 330, id: 'eiffel', name: '埃菲尔铁塔', short: '埃菲尔铁塔', badge: '超越铁塔', col: '#FDE68A', drawKind: 'eiffel' },
  { alt: 632, id: 'shanghai', name: '上海中心大厦', short: '上海中心', badge: '摩天之巅', col: '#7DD3FC', drawKind: 'shanghai' },
  { alt: 828, id: 'burj', name: '哈利法塔（世界最高楼）', short: '哈利法塔', badge: '超越最高楼', col: '#FDE047', drawKind: 'burj' },
  { alt: 3776, id: 'fuji', name: '富士山雪顶', short: '富士山', badge: '越过雪山', col: '#E0F2FE', drawKind: 'fuji' },
  { alt: 8849, id: 'everest', name: '珠穆朗玛峰（世界之巅）', short: '珠穆朗玛峰', badge: '登顶珠峰', col: '#FDE047', drawKind: 'everest' },
  { alt: 12000, id: 'jet', name: '民航客机巡航层', short: '民航客机', badge: '超越客机', col: '#93C5FD', drawKind: 'jet' },
  { alt: 39000, id: 'balloon', name: '平流层太空跳伞极限', short: '平流层极限', badge: '平流层霸主', col: '#A5B4FC', drawKind: 'balloon' },
  { alt: 100000, id: 'karman', name: '卡门线 · 冲出地球！', short: '卡门线', badge: '冲出地球', col: '#38BDF8', drawKind: 'karman' },
  { alt: 400000, id: 'tiangong', name: '中国天宫空间站', short: '天宫空间站', badge: '轨道宇航员', col: '#67E8F9', drawKind: 'station' },
  { alt: 3.5786e7, id: 'geo', name: '地球同步卫星轨道', short: '同步轨道', badge: '深空先锋', col: '#A7F3D0', drawKind: 'sat' },
  { alt: 3.844e8, id: 'moon', name: '飞抵月球轨道', short: '月球轨道', badge: '登月英雄', col: '#FEF08A', drawKind: 'moon' },
  { alt: 2.25e11, id: 'mars', name: '飞掠红色火星', short: '红色火星', badge: '火星远征', col: '#FB923C', drawKind: 'mars' },
  { alt: 1.43e12, id: 'saturn', name: '穿越金色土星光环', short: '土星光环', badge: '土星旅者', col: '#FDE047', drawKind: 'saturn' },
  { alt: 2.4e13, id: 'solar', name: '冲出太阳系边界', short: '太阳系外', badge: '星际使者', col: '#C084FC', drawKind: 'galaxy' },
  { alt: 1.05e5 * LY_M, id: 'milky', name: '横跨银河系', short: '银河系', badge: '银河传奇', col: '#F472B6', drawKind: 'galaxy' },
];

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

// Crisp altitude formatter: 0 m -> 828 m -> 8,849 m -> 39.2 km -> 400 km -> 38.4 万公里 -> 2.25 亿公里 -> 光年
export function formatAltitude(meters) {
  if (!Number.isFinite(meters) || meters <= 0) return '0 m';
  if (meters < 10000) return `${Math.round(meters).toLocaleString('en-US')} m`;
  const km = meters / 1000;
  if (km < 1000) return `${km.toFixed(km < 100 ? 1 : 0)} km`;
  if (km < 1e4) return `${(km / 1000).toFixed(2)} 千公里`;
  if (km < 1e8) return `${(km / 1e4).toFixed(km < 1e6 ? 2 : 1)} 万公里`;
  if (meters < 0.01 * LY_M) return `${(km / 1e8).toFixed(km < 1e10 ? 2 : 1)} 亿公里`;
  const ly = meters / LY_M;
  if (ly < 1) return `${ly.toFixed(3)} 光年`;
  if (ly < 1e4) return `${ly.toFixed(ly < 100 ? 2 : 1)} 光年`;
  if (ly < 1e8) return `${(ly / 1e4).toFixed(ly < 1e6 ? 2 : 1)} 万光年`;
  return `${(ly / 1e8).toFixed(1)} 亿光年`;
}

function formatVertSpeed(vy) {
  const abs = Math.abs(vy);
  const sign = vy >= 0 ? '↑ +' : '↓ -';
  if (abs < 1000) return `${sign}${Math.round(abs)} m/s`;
  const kms = abs / 1000;
  if (kms < 1000) return `${sign}${kms.toFixed(1)} km/s`;
  if (kms < 1e4) return `${sign}${(kms / 1000).toFixed(1)} 千km/s`;
  if (kms < 1e8) return `${sign}${(kms / 1e4).toFixed(1)} 万km/s`;
  return `${sign}${(kms / 3e5).toFixed(1)} c`;
}

function getLandmarkInfo(alt) {
  let cur = LANDMARKS[0];
  let next = LANDMARKS[1];
  let curIdx = 0;
  for (let i = 0; i < LANDMARKS.length; i++) {
    if (alt >= LANDMARKS[i].alt) {
      cur = LANDMARKS[i];
      curIdx = i;
      next = LANDMARKS[i + 1] || null;
    }
  }
  return { cur, next, curIdx };
}

function getBeatPercent(peakAlt, ignitions) {
  if (peakAlt <= 100) return '8.5%';
  const score = Math.log10(Math.max(50, peakAlt)) * 9.2 + ignitions * 1.6;
  const pct = 100 - 91 * Math.exp(-(score - 18) * 0.044);
  return `${clamp(pct, 10.0, 99.99).toFixed(pct > 99.5 ? 2 : 1)}%`;
}

// =========================================================================
// Scale-Adaptive Real Gravity + Thrust Physics!
// Gradual climb:
//   Boost 1 -> Eiffel (330m)
//   Boost 2 -> Shanghai Tower (632m) & Burj Khalifa (828m)
//   Boost 3-4 -> Mt. Fuji (3,776m)
//   Boost 5 -> Mt. Everest (8,849m)
//   Boost 6 -> Airliner (12km) -> Stratosphere (39km)
//   Boost 7-8 -> Kármán Line (100km, SPACE!) -> Tiangong Station (400km)
//   Boost 9+ -> GEO Satellite -> Moon -> Mars -> Saturn -> Galaxy!
// And if you miss, dynamic gravity pulls you smoothly back toward 0m in ~3.5-4.5s,
// giving you 2-4 frantic mid-air rescue chances before crashing at 0m!
// =========================================================================
function getFlightScale(alt) {
  // Returns { gravity, baseKick } calibrated cleanly to current altitude tier!
  if (alt < 750) return { gravity: 240, baseKick: 380 }; // Launchpad -> Eiffel (330m) -> Shanghai (632m)
  if (alt < 2200) return { gravity: 480, baseKick: 760 }; // Burj Khalifa (828m) -> Clouds (2km)
  if (alt < 7000) return { gravity: 1550, baseKick: 2450 }; // Mt. Fuji (3,776m) -> High Alps
  if (alt < 22000) return { gravity: 4400, baseKick: 6900 }; // Mt. Everest (8,849m) -> Airliner (12km)
  if (alt < 85000) return { gravity: 16500, baseKick: 26000 }; // Stratosphere (39km) -> Upper Atmosphere
  if (alt < 350000) return { gravity: 62000, baseKick: 98000 }; // Kármán Line (100km) -> Tiangong (400km)
  if (alt < 2.5e7) return { gravity: alt * 0.42, baseKick: alt * 1.15 }; // Low Orbit -> GEO Sat (3.58万 km)
  if (alt < 3.5e8) return { gravity: alt * 0.46, baseKick: alt * 1.35 }; // GEO -> Moon (38.4万 km)
  if (alt < 2e11) return { gravity: alt * 0.50, baseKick: alt * 1.95 }; // Moon -> Mars (2.25亿 km)
  return { gravity: alt * 0.52, baseKick: alt * 2.4 }; // Saturn -> Solar System -> Galaxy!
}

// Progressively harder Dashboard Difficulty per boost level!
// Increases needle sweep speed, shrinks valid & golden zones, and gently shifts sweet-spot offset at Lv.4+!
function getDifficultyConfig(level, sweetOffset = 0) {
  if (level <= 1) {
    return {
      speed: 1.25,
      perfectHalf: 0.17,
      greatHalf: 0.46,
      goodHalf: 1.01, // Launchpad tap 1 always lifts off!
      center: 0,
      speedLabel: '1.0×',
    };
  }
  const s = level - 1; // 1 for Lv.2, 2 for Lv.3...
  const speed = Math.min(4.3, 1.42 + (s - 1) * 0.24);
  const perfectHalf = Math.max(0.062, 0.155 - (s - 1) * 0.010);
  const greatHalf = Math.max(0.17, 0.40 - (s - 1) * 0.024);
  const goodHalf = Math.max(0.28, 0.78 - (s - 1) * 0.048);
  const maxOff = level < 4 ? 0 : Math.min(0.32, (level - 3) * 0.065);
  const center = clamp(sweetOffset, -maxOff, maxOff);
  return {
    speed,
    perfectHalf,
    greatHalf,
    goodHalf,
    center,
    speedLabel: `${(speed / 1.25).toFixed(1)}×`,
  };
}

function loadRecord() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      return {
        bestAlt: Number(p.bestAlt) || 0,
        bestBoosts: Number(p.bestBoosts) || 0,
        bestRescues: Number(p.bestRescues) || 0,
        launches: Number(p.launches) || 0,
      };
    }
  } catch (_) {}
  return { bestAlt: 0, bestBoosts: 0, bestRescues: 0, launches: 0 };
}

function saveRecord(rec) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(rec));
  } catch (_) {}
}

// ---------- Image Cache ----------
const IMG_CACHE = new Map();
function loadImg(url, onReady) {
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

// ---------- Synthesized Aerospace Audio Engine ----------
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

  function playIgnite(grade, streak, isRescue) {
    const ac = ensure();
    if (!ac) return;
    try {
      const t = ac.currentTime;
      if (noiseBuf) {
        const src = ac.createBufferSource();
        src.buffer = noiseBuf;
        const lp = ac.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(grade === 'PERFECT' ? 1450 : 920, t);
        lp.frequency.exponentialRampToValueAtTime(300, t + 0.68);
        const g = ac.createGain();
        const peak = grade === 'PERFECT' ? 0.28 : grade === 'GREAT' ? 0.22 : 0.16;
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(peak, t + 0.035);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.72);
        src.connect(lp);
        lp.connect(g);
        g.connect(ac.destination);
        src.start(t, 0, 0.74);
      }

      const sub = ac.createOscillator();
      const sg = ac.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(grade === 'PERFECT' ? 115 : 85, t);
      sub.frequency.exponentialRampToValueAtTime(32, t + 0.38);
      sg.gain.setValueAtTime(0.22, t);
      sg.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      sub.connect(sg);
      sg.connect(ac.destination);
      sub.start(t);
      sub.stop(t + 0.44);

      if (grade === 'PERFECT' || grade === 'GREAT' || isRescue) {
        const boost = Math.min(1.5, 1 + Math.max(0, streak - 1) * 0.07);
        const notes = isRescue
          ? [440, 587.33, 880, 1174.66]
          : grade === 'PERFECT'
            ? [523.25 * boost, 783.99 * boost, 1046.5 * boost]
            : [440, 659.25];
        notes.forEach((f, idx) => {
          const o = ac.createOscillator();
          const og = ac.createGain();
          o.type = 'triangle';
          const st = t + idx * 0.042;
          o.frequency.setValueAtTime(f, st);
          og.gain.setValueAtTime(0.001, st);
          og.gain.linearRampToValueAtTime(0.12, st + 0.012);
          og.gain.exponentialRampToValueAtTime(0.001, st + 0.34);
          o.connect(og);
          og.connect(ac.destination);
          o.start(st);
          o.stop(st + 0.36);
        });
      }
    } catch (_) {}
  }

  function playMisfire() {
    const ac = ensure();
    if (!ac) return;
    try {
      const t = ac.currentTime;
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(190, t);
      o.frequency.exponentialRampToValueAtTime(58, t + 0.28);
      g.gain.setValueAtTime(0.16, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.30);
      o.connect(g);
      g.connect(ac.destination);
      o.start(t);
      o.stop(t + 0.32);
    } catch (_) {}
  }

  function playLandmarkChime() {
    const ac = ensure();
    if (!ac) return;
    try {
      const t = ac.currentTime;
      [659.25, 880, 1318.5].forEach((f, i) => {
        const o = ac.createOscillator();
        const g = ac.createGain();
        o.type = 'sine';
        const st = t + i * 0.05;
        o.frequency.setValueAtTime(f, st);
        g.gain.setValueAtTime(0.001, st);
        g.gain.linearRampToValueAtTime(0.10, st + 0.012);
        g.gain.exponentialRampToValueAtTime(0.001, st + 0.32);
        o.connect(g);
        g.connect(ac.destination);
        o.start(st);
        o.stop(st + 0.34);
      });
    } catch (_) {}
  }

  function playCrashBoom() {
    const ac = ensure();
    if (!ac) return;
    try {
      const t = ac.currentTime;
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(135, t);
      o.frequency.exponentialRampToValueAtTime(24, t + 0.72);
      g.gain.setValueAtTime(0.28, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.76);
      o.connect(g);
      g.connect(ac.destination);
      o.start(t);
      o.stop(t + 0.78);

      if (noiseBuf) {
        const src = ac.createBufferSource();
        src.buffer = noiseBuf;
        const lp = ac.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(780, t);
        lp.frequency.exponentialRampToValueAtTime(140, t + 0.70);
        const ng = ac.createGain();
        ng.gain.setValueAtTime(0.32, t);
        ng.gain.exponentialRampToValueAtTime(0.001, t + 0.75);
        src.connect(lp);
        lp.connect(ng);
        ng.connect(ac.destination);
        src.start(t, 0, 0.78);
      }
    } catch (_) {}
  }

  return {
    playIgnite,
    playMisfire,
    playLandmarkChime,
    playCrashBoom,
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
  };
}

// ---------- Scenic Landmark Silhouettes Sweeping Past in Parallax! ----------
function drawPassingLandmark(ctx, lm, screenY, leftX, rightX, time, fadeAlpha = 1) {
  if (fadeAlpha <= 0.02) return;
  ctx.save();
  ctx.globalAlpha = clamp(fadeAlpha, 0, 1);
  const rx = rightX - 24; // landmark illustrated neatly on right flank of flight corridor!

  // Horizontal glowing altitude threshold line!
  ctx.setLineDash([5, 6]);
  ctx.strokeStyle = `${lm.col}88`;
  ctx.lineWidth = 1.35;
  ctx.beginPath();
  ctx.moveTo(leftX + 18, screenY);
  ctx.lineTo(rightX - 8, screenY);
  ctx.stroke();
  ctx.setLineDash([]);

  // Crisp pill tag sitting neatly on the left side of the altitude line
  const label = `${lm.short} · ${formatAltitude(lm.alt)}`;
  drawBadge(ctx, leftX + 86, screenY - 14, label, {
    bg: 'rgba(8, 15, 30, 0.88)',
    color: lm.col,
    border: `${lm.col}99`,
    fontSize: 10.6,
    h: 21,
    padX: 9,
    maxWidth: 146,
  });

  // Rich bespoke visual landmark silhouette right along the line!
  ctx.save();
  if (lm.drawKind === 'eiffel') {
    // Iconic Eiffel Tower with lattice truss & golden summit beacon!
    const bx = rx - 24;
    const baseY = screenY + 98;
    ctx.strokeStyle = '#FDE68A';
    ctx.fillStyle = 'rgba(28, 22, 18, 0.78)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(bx, screenY);
    ctx.quadraticCurveTo(bx - 5, screenY + 52, bx - 28, baseY);
    ctx.lineTo(bx - 13, baseY);
    ctx.quadraticCurveTo(bx, baseY - 22, bx + 13, baseY);
    ctx.lineTo(bx + 28, baseY);
    ctx.quadraticCurveTo(bx + 5, screenY + 52, bx, screenY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Criss-cross iron lattice detail
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(bx - 10, screenY + 42);
    ctx.lineTo(bx + 15, screenY + 68);
    ctx.moveTo(bx + 10, screenY + 42);
    ctx.lineTo(bx - 15, screenY + 68);
    ctx.stroke();
    // Illuminated observation decks + apex beacon
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(bx - 13, screenY + 40, 26, 3.5);
    ctx.fillRect(bx - 20, screenY + 68, 40, 4.5);
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(bx, screenY, 3.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (lm.drawKind === 'shanghai') {
    // Twisting sleek cyan-glass Shanghai Tower staggered slightly left so Burj never intersects!
    const bx = rx - 50;
    const baseY = screenY + 96;
    const sg = ctx.createLinearGradient(bx - 15, screenY, bx + 15, baseY);
    sg.addColorStop(0, '#E0F2FE');
    sg.addColorStop(0.42, '#0284C7');
    sg.addColorStop(1, '#0F172A');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(bx - 4, screenY);
    ctx.lineTo(bx + 7, screenY + 8);
    ctx.quadraticCurveTo(bx + 16, screenY + 48, bx + 17, baseY);
    ctx.lineTo(bx - 17, baseY);
    ctx.quadraticCurveTo(bx - 13, screenY + 48, bx - 4, screenY);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#7DD3FC';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    // Spiraling curtain-wall light band & illuminated glass floors
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.72)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(bx - 2, screenY + 6);
    ctx.quadraticCurveTo(bx + 10, screenY + 46, bx - 9, baseY - 4);
    ctx.stroke();
    ctx.fillStyle = 'rgba(186, 230, 253, 0.45)';
    for (let fy = screenY + 18; fy < baseY - 8; fy += 10) {
      ctx.fillRect(bx - 7, fy, 14, 1.8);
    }
  } else if (lm.drawKind === 'burj') {
    // Burj Khalifa stepped silver-gold spire positioned cleanly on far right!
    const bx = rx - 12;
    const baseY = screenY + 98;
    const bg = ctx.createLinearGradient(bx, screenY, bx, baseY);
    bg.addColorStop(0, '#F8FAFC');
    bg.addColorStop(0.5, '#94A3B8');
    bg.addColorStop(1, '#1E293B');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(bx, screenY);
    ctx.lineTo(bx + 2, screenY + 26);
    ctx.lineTo(bx + 6, screenY + 26);
    ctx.lineTo(bx + 6, screenY + 48);
    ctx.lineTo(bx + 12, screenY + 48);
    ctx.lineTo(bx + 12, screenY + 72);
    ctx.lineTo(bx + 18, screenY + 72);
    ctx.lineTo(bx + 18, baseY);
    ctx.lineTo(bx - 18, baseY);
    ctx.lineTo(bx - 18, screenY + 72);
    ctx.lineTo(bx - 12, screenY + 72);
    ctx.lineTo(bx - 12, screenY + 48);
    ctx.lineTo(bx - 6, screenY + 48);
    ctx.lineTo(bx - 6, screenY + 26);
    ctx.lineTo(bx - 2, screenY + 26);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.72)';
    ctx.lineWidth = 1.1;
    ctx.stroke();
    // Pulsing aviation warning beacon at the spire tip
    const blink = 0.55 + 0.45 * Math.sin(time * 8);
    ctx.fillStyle = `rgba(253, 224, 71, ${blink})`;
    ctx.beginPath();
    ctx.arc(bx, screenY, 3.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (lm.drawKind === 'fuji') {
    // Majestic snow-capped Mount Fuji with sunlit ice ridge & mist foot!
    const bx = rx - 46;
    const baseY = screenY + 106;
    const mg = ctx.createLinearGradient(bx, screenY, bx, baseY);
    mg.addColorStop(0, '#FFFFFF');
    mg.addColorStop(0.32, '#DBEAFE');
    mg.addColorStop(0.45, '#475569');
    mg.addColorStop(1, '#0F172A');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.moveTo(bx - 11, screenY + 2);
    ctx.lineTo(bx + 11, screenY + 2);
    ctx.quadraticCurveTo(bx + 34, screenY + 58, bx + 86, baseY);
    ctx.lineTo(bx - 86, baseY);
    ctx.quadraticCurveTo(bx - 34, screenY + 58, bx - 11, screenY + 2);
    ctx.closePath();
    ctx.fill();
    // Jagged snow cap overhang & shaded eastern slope
    ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
    ctx.beginPath();
    ctx.moveTo(bx + 2, screenY + 2);
    ctx.lineTo(bx + 11, screenY + 2);
    ctx.quadraticCurveTo(bx + 34, screenY + 58, bx + 86, baseY);
    ctx.lineTo(bx + 10, baseY);
    ctx.closePath();
    ctx.fill();
    // Soft alpine base mist blending cleanly instead of hard bottom line!
    const mistG = ctx.createLinearGradient(bx, baseY - 22, bx, baseY + 4);
    mistG.addColorStop(0, 'rgba(186, 230, 253, 0)');
    mistG.addColorStop(1, 'rgba(186, 230, 253, 0.35)');
    ctx.fillStyle = mistG;
    ctx.fillRect(bx - 88, baseY - 22, 176, 26);
  } else if (lm.drawKind === 'everest') {
    // Dramatic Himalayan Mount Everest with sunlit vs shadowed glacial facets & windblown snow plume!
    const bx = rx - 48;
    const baseY = screenY + 122;
    const eg = ctx.createLinearGradient(bx, screenY, bx, baseY);
    eg.addColorStop(0, '#FFFBEB');
    eg.addColorStop(0.28, '#E2E8F0');
    eg.addColorStop(0.60, '#334155');
    eg.addColorStop(1, '#0F172A');
    ctx.fillStyle = eg;
    ctx.beginPath();
    ctx.moveTo(bx, screenY);
    ctx.lineTo(bx + 32, screenY + 42);
    ctx.lineTo(bx + 50, screenY + 34);
    ctx.lineTo(bx + 88, baseY);
    ctx.lineTo(bx - 90, baseY);
    ctx.lineTo(bx - 48, screenY + 50);
    ctx.lineTo(bx - 24, screenY + 39);
    ctx.closePath();
    ctx.fill();
    // Shadowed glacial ridge facet for 3D alpine relief
    ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
    ctx.beginPath();
    ctx.moveTo(bx, screenY);
    ctx.lineTo(bx + 32, screenY + 42);
    ctx.lineTo(bx + 50, screenY + 34);
    ctx.lineTo(bx + 88, baseY);
    ctx.lineTo(bx + 6, baseY);
    ctx.lineTo(bx - 4, screenY + 58);
    ctx.closePath();
    ctx.fill();
    // Golden sunlit summit ridge highlight
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.85)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(bx - 48, screenY + 50);
    ctx.lineTo(bx - 24, screenY + 39);
    ctx.lineTo(bx, screenY);
    ctx.lineTo(bx + 32, screenY + 42);
    ctx.stroke();
    // Summit wind-blown snow plume
    ctx.fillStyle = 'rgba(248, 250, 252, 0.60)';
    ctx.beginPath();
    ctx.moveTo(bx, screenY);
    ctx.quadraticCurveTo(bx + 28, screenY - 10, bx + 56 + Math.sin(time * 4) * 6, screenY - 2);
    ctx.quadraticCurveTo(bx + 24, screenY + 7, bx, screenY + 4);
    ctx.closePath();
    ctx.fill();
  } else if (lm.drawKind === 'jet') {
    // Silver cruising passenger airliner + feathered twin contrails + wingtip beacon!
    const jx = rx - 28 + Math.sin(time * 1.2) * 10;
    const cg = ctx.createLinearGradient(jx + 14, screenY, rightX + 18, screenY);
    cg.addColorStop(0, 'rgba(248, 250, 252, 0.72)');
    cg.addColorStop(1, 'rgba(248, 250, 252, 0)');
    ctx.strokeStyle = cg;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(jx + 14, screenY - 4);
    ctx.lineTo(rightX + 18, screenY - 4);
    ctx.moveTo(jx + 14, screenY + 4);
    ctx.lineTo(rightX + 18, screenY + 4);
    ctx.stroke();
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.ellipse(jx, screenY, 20, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(jx - 2, screenY);
    ctx.lineTo(jx + 10, screenY - 14);
    ctx.lineTo(jx + 14, screenY - 14);
    ctx.lineTo(jx + 6, screenY);
    ctx.lineTo(jx + 14, screenY + 14);
    ctx.lineTo(jx + 10, screenY + 14);
    ctx.closePath();
    ctx.fill();
    // Red blinking nav light
    ctx.fillStyle = Math.sin(time * 9) > 0 ? '#FB7185' : '#38BDF8';
    ctx.beginPath();
    ctx.arc(jx + 12, screenY - 14, 2, 0, Math.PI * 2);
    ctx.fill();
  } else if (lm.drawKind === 'balloon') {
    // Stratospheric research helium balloon
    const bx = rx - 24;
    const bg = ctx.createRadialGradient(bx - 5, screenY - 8, 3, bx, screenY, 18);
    bg.addColorStop(0, '#FFFFFF');
    bg.addColorStop(0.7, '#CBD5E1');
    bg.addColorStop(1, '#64748B');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(bx, screenY - 4, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(bx, screenY + 12);
    ctx.lineTo(bx, screenY + 24);
    ctx.stroke();
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(bx - 4, screenY + 24, 8, 6);
  } else if (lm.drawKind === 'station') {
    // Detailed Tiangong Space Station with metallic modules, truss & gold photovoltaic grids!
    const sx = rx - 34;
    // Soft cyan orbital glow behind station
    const og = ctx.createRadialGradient(sx, screenY, 4, sx, screenY, 42);
    og.addColorStop(0, 'rgba(56, 189, 248, 0.35)');
    og.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = og;
    ctx.beginPath();
    ctx.arc(sx, screenY, 42, 0, Math.PI * 2);
    ctx.fill();
    // Main cross-truss
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx - 30, screenY);
    ctx.lineTo(sx + 30, screenY);
    ctx.stroke();
    // Four segmented golden solar wings
    const panels = [
      [sx - 30, screenY - 15],
      [sx + 10, screenY - 15],
      [sx - 30, screenY + 5],
      [sx + 10, screenY + 5],
    ];
    for (const [px, py] of panels) {
      const spg = ctx.createLinearGradient(px, py, px, py + 10);
      spg.addColorStop(0, '#FDE047');
      spg.addColorStop(1, '#D97706');
      ctx.fillStyle = spg;
      ctx.fillRect(px, py, 20, 10);
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
      ctx.lineWidth = 0.9;
      ctx.strokeRect(px, py, 20, 10);
      ctx.beginPath();
      ctx.moveTo(px + 10, py);
      ctx.lineTo(px + 10, py + 10);
      ctx.stroke();
    }
    // White pressurized T-shape lab modules
    ctx.fillStyle = '#F8FAFC';
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 1;
    roundRectPath(ctx, sx - 13, screenY - 4, 26, 8, 3);
    ctx.fill();
    ctx.stroke();
    roundRectPath(ctx, sx - 4, screenY - 18, 8, 36, 3);
    ctx.fill();
    ctx.stroke();
    // Cyan docking hub ring
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.arc(sx, screenY, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (lm.drawKind === 'moon' || lm.drawKind === 'mars' || lm.drawKind === 'saturn') {
    const px = rx - 28;
    const pr = lm.drawKind === 'saturn' ? 22 : 26;
    const pg = ctx.createRadialGradient(px - 8, screenY - 8, 4, px, screenY, pr);
    if (lm.drawKind === 'moon') {
      pg.addColorStop(0, '#FEF9C3');
      pg.addColorStop(0.7, '#CBD5E1');
      pg.addColorStop(1, '#475569');
    } else if (lm.drawKind === 'mars') {
      pg.addColorStop(0, '#FDBA74');
      pg.addColorStop(0.65, '#DC2626');
      pg.addColorStop(1, '#450A0A');
    } else {
      pg.addColorStop(0, '#FEF08A');
      pg.addColorStop(0.7, '#D97706');
      pg.addColorStop(1, '#78350F');
    }
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.arc(px, screenY, pr, 0, Math.PI * 2);
    ctx.fill();
    if (lm.drawKind === 'saturn') {
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.78)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(px, screenY, pr * 1.9, pr * 0.45, -0.25, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
  ctx.restore();
}

// =========================================================================
// Main Core Factory — 《点火升空：冲破宇宙》 v2
// Real Gravity Physics · 14 Earth-to-Cosmos Landmarks · Continuous Mid-Air
// Re-Ignition Until 0m Ground Crash · Progressive Difficulty · AAA Sprite!
// =========================================================================
export function createRocketBoostCore({ isFeed = false } = {}) {
  const audio = createRocketAudio();
  const juice = createJuice();

  const bgLaunchpad = loadImg(`assets/launchpad_bg.jpg?v=${ASSET_VER}`);
  const bgCosmos = loadImg(`assets/cosmos_bg.jpg?v=${ASSET_VER}`);
  const rocketSprite = loadImg(`assets/rocket_hero.png?v=${ASSET_VER}`);

  let record = loadRecord();

  // Phase: 'launchpad' | 'flying' | 'crashing' | 'summary'
  let phase = 'launchpad';
  let altitude = 0; // real continuous altitude (meters)
  let vy = 0; // vertical velocity (m/s, positive = rising, negative = falling!)
  let peakAltitude = 0; // highest altitude reached this flight
  let boostLevel = 1; // increases on every successful boost -> raises difficulty!
  let sweetOffset = 0; // shifts slightly on Lv.4+ so player actively reads the dial

  let ignitionsCount = 0;
  let perfectCount = 0;
  let perfectStreak = 0;
  let maxStreak = 0;
  let rescueCount = 0; // mid-air clutch saves while falling!
  let isNewRecord = false;

  // Dashboard needle & engine burn / jam state
  let needlePhase = -Math.PI * 0.35;
  let needlePos = Math.sin(needlePhase);
  let burnTimer = 0; // >0 while main engine is firing hot
  let jamTimer = 0; // >0 briefly after a misfire (0.58s), then immediately ready to try again!
  let lastGrade = null; // 'PERFECT' | 'GREAT' | 'GOOD' | 'MISS'
  let plasmaMode = false;
  let btnPressAnim = 0;

  // Visuals & milestones
  let totalTime = 0;
  let crashTimer = 0;
  let purePosterMode = false;
  let worldScroll = 0; // visual parallax distance synced to real altitude!
  let highestLmIdx = 0;
  let milestoneBanner = null;

  // Parallax layers & particle systems
  const stars = [];
  for (let i = 0; i < 72; i++) {
    stars.push({
      x: Math.random(),
      y: Math.random(),
      r: 0.7 + Math.random() * 1.9,
      spd: 0.35 + Math.random() * 1.15,
      twinkle: Math.random() * Math.PI * 2,
    });
  }
  const clouds = [];
  for (let i = 0; i < 8; i++) {
    clouds.push({
      x: Math.random() * 400,
      y: Math.random() * 750,
      w: 95 + Math.random() * 120,
      h: 26 + Math.random() * 28,
      alpha: 0.25 + Math.random() * 0.28,
    });
  }
  const exhaust = [];
  const debris = [];
  const shockwaves = [];
  const popTexts = [];
  const confetti = [];

  // Hit rects & layout
  let rectIgniteBtn = null;
  let rectSoundBtn = null;
  let rectFullscreenBtn = null;
  let rectReplayBtn = null;
  let rectPosterBtn = null;
  let lastLayout = { w: 390, h: 844, contentCx: 195, rocketX: 195, rocketY: 420 };

  function resetFlight() {
    phase = 'launchpad';
    altitude = 0;
    vy = 0;
    peakAltitude = 0;
    boostLevel = 1;
    sweetOffset = 0;
    ignitionsCount = 0;
    perfectCount = 0;
    perfectStreak = 0;
    maxStreak = 0;
    rescueCount = 0;
    isNewRecord = false;
    needlePhase = -Math.PI * 0.35;
    needlePos = Math.sin(needlePhase);
    burnTimer = 0;
    jamTimer = 0;
    lastGrade = null;
    plasmaMode = false;
    btnPressAnim = 0;
    crashTimer = 0;
    purePosterMode = false;
    worldScroll = 0;
    highestLmIdx = 0;
    milestoneBanner = null;
    exhaust.length = 0;
    debris.length = 0;
    shockwaves.length = 0;
    popTexts.length = 0;
    confetti.length = 0;
    juice.clear();
  }

  function spawnExhaust(x, y, power, isPlasma, isDarkSmoke = false, count = 4) {
    for (let i = 0; i < count; i++) {
      if (exhaust.length > 105) exhaust.shift();
      exhaust.push({
        x: x + (Math.random() - 0.5) * 18,
        y: y + Math.random() * 8,
        vx: (Math.random() - 0.5) * (24 + power * 24),
        vy: isDarkSmoke ? 50 + Math.random() * 70 : 150 + power * 180 + Math.random() * 110,
        r: (isDarkSmoke ? 7 : 4.5) + Math.random() * (6 + power * 4),
        color: isDarkSmoke
          ? i % 2 === 0
            ? 'rgba(71, 85, 105, 0.78)'
            : 'rgba(251, 146, 60, 0.65)'
          : isPlasma
            ? i % 2 === 0
              ? '#67E8F9'
              : '#E0F2FE'
            : i % 3 === 0
              ? '#FEF08A'
              : i % 3 === 1
                ? '#F97316'
                : '#F1F5F9',
        life: 0.30 + Math.random() * 0.28,
        maxLife: 0.58,
      });
    }
  }

  function spawnPop(x, y, text, color = '#FDE047', size = 21) {
    for (let i = popTexts.length - 1; i >= 0; i--) {
      if (Math.abs(popTexts[i].y - y) < 38) popTexts.splice(i, 1);
    }
    popTexts.push({ x, y, vy: -32, text, color, size, life: 1.05, maxLife: 1.05 });
  }

  function spawnConfetti(count = 64) {
    const cols = ['#FDE047', '#38BDF8', '#34D399', '#F472B6', '#FB923C', '#FFFFFF'];
    for (let i = 0; i < count; i++) {
      const ang = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.6;
      const spd = 200 + Math.random() * 300;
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
    const newBest = peakAltitude > record.bestAlt && peakAltitude > 0;
    isNewRecord = isNewRecord || newBest;
    record = {
      bestAlt: Math.max(record.bestAlt, peakAltitude),
      bestBoosts: Math.max(record.bestBoosts, ignitionsCount),
      bestRescues: Math.max(record.bestRescues, rescueCount),
      launches: record.launches,
    };
    saveRecord(record);
  }

  function triggerGroundCrash() {
    phase = 'crashing';
    crashTimer = 0;
    altitude = 0;
    vy = 0;
    burnTimer = 0;
    jamTimer = 0;
    plasmaMode = false;
    milestoneBanner = null;
    commitFlightRecord();
    audio.playCrashBoom();
    juice.addShake(22);

    const impactX = lastLayout.rocketX;
    const impactY = (lastLayout.padRocketY || lastLayout.rocketY) + 46;

    // Massive fiery crash shockwaves & incandescent flying debris!
    shockwaves.push({
      x: impactX,
      y: impactY,
      r: 14,
      maxR: 185,
      color: '#F97316',
      life: 0.68,
      maxLife: 0.68,
    });
    shockwaves.push({
      x: impactX,
      y: impactY,
      r: 10,
      maxR: 135,
      color: '#FEF08A',
      life: 0.45,
      maxLife: 0.45,
    });
    for (let i = 0; i < 36; i++) {
      const ang = -Math.PI * (0.06 + Math.random() * 0.88);
      const spd = 90 + Math.random() * 270;
      debris.push({
        x: impactX + (Math.random() - 0.5) * 36,
        y: impactY - 6,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 30,
        w: 4 + Math.random() * 9,
        h: 3 + Math.random() * 6,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 18,
        color: i % 4 === 0 ? '#FEF08A' : i % 4 === 1 ? '#FB923C' : i % 4 === 2 ? '#EF4444' : '#64748B',
        life: 0.85 + Math.random() * 0.65,
      });
    }
    spawnExhaust(impactX, impactY - 8, 2.1, false, true, 28);
    spawnPop(lastLayout.contentCx, impactY - 125, '💥 坠毁着陆！', '#FDA4AF', 26);
  }

  function pickNextSweetOffset(nextLevel) {
    if (nextLevel < 4) return 0;
    const maxOff = Math.min(0.32, (nextLevel - 3) * 0.065);
    return (Math.random() * 2 - 1) * maxOff;
  }

  // Trigger ignition! Works on Launchpad AND continuously mid-air (even while plummeting to rescue!)
  function triggerIgnition(forcedPos = null) {
    if (phase !== 'launchpad' && phase !== 'flying') return null;
    if (phase === 'flying' && (burnTimer > 0.10 || jamTimer > 0)) return null;

    btnPressAnim = 1.0;

    if (phase === 'launchpad') {
      record.launches += 1;
      saveRecord(record);
      phase = 'flying';
    }

    const cfg = getDifficultyConfig(boostLevel, sweetOffset);
    const pos = forcedPos !== null ? forcedPos : needlePos;
    const err = Math.abs(pos - cfg.center);
    const wasFalling = vy < -25;

    let grade = 'MISS';
    let kickMult = 0;
    if (err <= cfg.perfectHalf) {
      grade = 'PERFECT';
      perfectCount += 1;
      perfectStreak += 1;
      maxStreak = Math.max(maxStreak, perfectStreak);
      kickMult = 1.55 * (1 + Math.min(1.1, (perfectStreak - 1) * 0.18));
    } else if (err <= cfg.greatHalf) {
      grade = 'GREAT';
      perfectStreak = 0;
      kickMult = 1.08;
    } else if (err <= cfg.goodHalf) {
      grade = 'GOOD';
      perfectStreak = 0;
      kickMult = 0.72;
    } else {
      grade = 'MISS';
      perfectStreak = 0;
    }

    lastGrade = grade;

    if (grade === 'MISS') {
      // NO GAME OVER! Engine sputters & jams briefly (0.58s) while gravity pulls rocket down — keep trying!
      jamTimer = 0.58;
      burnTimer = 0;
      plasmaMode = false;
      audio.playMisfire();
      juice.addShake(7.5);
      spawnExhaust(lastLayout.rocketX, lastLayout.rocketY + 58, 0.8, false, true, 12);
      spawnPop(
        lastLayout.contentCx,
        lastLayout.rocketY - 96,
        '💥 哑火！重力下坠 · 快抓准重启！',
        '#FDA4AF',
        18.5,
      );
      return { grade, vy, altitude };
    }

    // Successful Boost (or Clutch Mid-Air Rescue!)
    ignitionsCount += 1;
    const phys = getFlightScale(altitude);
    const kick = phys.baseKick * kickMult;

    // Cancel any downward plunge and surge upward!
    if (wasFalling) {
      rescueCount += 1;
      vy = kick * (grade === 'PERFECT' ? 1.08 : grade === 'GREAT' ? 0.92 : 0.70);
    } else {
      vy = Math.max(vy * 0.32, 0) + kick;
    }

    burnTimer = grade === 'PERFECT' ? 0.68 : 0.54;
    plasmaMode = grade === 'PERFECT';
    boostLevel += 1;
    sweetOffset = pickNextSweetOffset(boostLevel);

    audio.playIgnite(grade, perfectStreak, wasFalling);
    juice.addShake(grade === 'PERFECT' || wasFalling ? 13 : grade === 'GREAT' ? 8 : 5);

    shockwaves.push({
      x: lastLayout.rocketX,
      y: lastLayout.rocketY + 42,
      r: 16,
      maxR: grade === 'PERFECT' || wasFalling ? 158 : 105,
      color: wasFalling ? '#FDE047' : grade === 'PERFECT' ? '#67E8F9' : '#FB923C',
      life: 0.42,
      maxLife: 0.42,
    });

    const popTitle = wasFalling
      ? grade === 'PERFECT'
        ? '🔥 绝境完美救火！满血反冲！'
        : '🔥 空中救火成功！'
      : grade === 'PERFECT'
        ? perfectStreak >= 2
          ? `⚡ 最佳燃点 ×${perfectStreak} 连击！`
          : '⚡ 最佳燃点 · 超强推力！'
        : grade === 'GREAT'
          ? '🔥 精准助燃！'
          : '助燃成功！';
    const popCol = wasFalling ? '#FDE047' : grade === 'PERFECT' ? '#67E8F9' : grade === 'GREAT' ? '#FDE047' : '#86EFAC';
    spawnPop(lastLayout.contentCx, lastLayout.rocketY - 98, popTitle, popCol, grade === 'PERFECT' || wasFalling ? 21 : 19);

    return { grade, vy, altitude, boostLevel, rescued: wasFalling };
  }

  function checkLandmarks(curAlt) {
    for (let i = highestLmIdx + 1; i < LANDMARKS.length; i++) {
      if (curAlt >= LANDMARKS[i].alt) {
        highestLmIdx = i;
        const lm = LANDMARKS[i];
        milestoneBanner = { name: `超越 ${lm.name}`, altText: formatAltitude(lm.alt), col: lm.col, timer: 2.3 };
        audio.playLandmarkChime();
      }
    }
  }

  // ---------- Deterministic QA Verification Hook ----------
  if (typeof window !== 'undefined') {
    window.__ROCKET_BOOST_TEST__ = {
      getState: () => ({
        phase,
        altitude: Math.round(altitude),
        peakAltitude: Math.round(peakAltitude),
        altitudeText: formatAltitude(altitude),
        peakText: formatAltitude(peakAltitude),
        vy: Math.round(vy),
        boostLevel,
        sweetOffset: +sweetOffset.toFixed(2),
        ignitionsCount,
        perfectCount,
        perfectStreak,
        rescueCount,
        burnTimer: +burnTimer.toFixed(2),
        jamTimer: +jamTimer.toFixed(2),
        lastGrade,
        landmark: getLandmarkInfo(peakAltitude).cur.name,
        isFeed,
        purePosterMode,
        igniteBtnCenter: rectIgniteBtn
          ? { x: Math.round(rectIgniteBtn.x + rectIgniteBtn.w * 0.5), y: Math.round(rectIgniteBtn.y + rectIgniteBtn.h * 0.5) }
          : null,
      }),
      waitAssetsReady() {
        return Promise.all([
          new Promise((res) => loadImg(`assets/launchpad_bg.jpg?v=${ASSET_VER}`, () => res(true))),
          new Promise((res) => loadImg(`assets/cosmos_bg.jpg?v=${ASSET_VER}`, () => res(true))),
          new Promise((res) => loadImg(`assets/rocket_hero.png?v=${ASSET_VER}`, () => res(true))),
        ]);
      },
      firePerfect() {
        burnTimer = 0;
        jamTimer = 0;
        const cfg = getDifficultyConfig(boostLevel, sweetOffset);
        return triggerIgnition(cfg.center);
      },
      fireMiss() {
        burnTimer = 0;
        jamTimer = 0;
        const cfg = getDifficultyConfig(boostLevel, sweetOffset);
        const badPos = cfg.center >= 0 ? -0.96 : 0.96;
        return triggerIgnition(badPos);
      },
      stepSim(sec = 0.8) {
        const steps = Math.ceil(sec / 0.02);
        for (let i = 0; i < steps; i++) {
          this._tick(0.02);
        }
        return this.getState();
      },
      setSceneState({ alt = 8800, peak = 8800, vel = 4200, lv = 6, off = 0.14, burn = 0, jam = 0, nPos = 0.14 } = {}) {
        phase = 'flying';
        altitude = alt;
        peakAltitude = Math.max(peak, alt);
        vy = vel;
        boostLevel = lv;
        sweetOffset = off;
        burnTimer = burn;
        jamTimer = jam;
        plasmaMode = burn > 0;
        needlePos = nPos;
        worldScroll = Math.log10(Math.max(1, alt + 1)) * 420;
        highestLmIdx = getLandmarkInfo(peakAltitude).curIdx;
      },
      setNeedle(pos) {
        needlePos = clamp(pos, -1, 1);
      },
      triggerCrashDemo() {
        peakAltitude = Math.max(peakAltitude, 9420);
        ignitionsCount = Math.max(ignitionsCount, 6);
        perfectCount = Math.max(perfectCount, 4);
        rescueCount = Math.max(rescueCount, 2);
        triggerGroundCrash();
      },
      openSummaryNow() {
        if (phase === 'crashing') {
          phase = 'summary';
          spawnConfetti(60);
        }
      },
      togglePurePoster() {
        if (phase === 'summary') purePosterMode = !purePosterMode;
      },
      reset() {
        resetFlight();
      },
      _tick: null,
    };
  }

  function stepUpdate(dtRaw) {
    const dt = Math.min(dtRaw, 0.05);
    totalTime += dt;
    juice.update(dt);
    btnPressAnim = Math.max(0, btnPressAnim - dt * 5);

    if (milestoneBanner) {
      milestoneBanner.timer -= dt;
      if (milestoneBanner.timer <= 0) milestoneBanner = null;
    }

    // 1. Needle always sweeps smoothly so timing stays continuous & hypnotic!
    if (phase === 'launchpad' || phase === 'flying') {
      const cfg = getDifficultyConfig(boostLevel, sweetOffset);
      needlePhase += dt * cfg.speed * 2.15;
      needlePos = Math.sin(needlePhase);
    }

    // 2. Launchpad idle steam
    if (phase === 'launchpad') {
      if (Math.random() < 0.38 && exhaust.length < 38) {
        exhaust.push({
          x: lastLayout.rocketX + (Math.random() - 0.5) * 48,
          y: lastLayout.rocketY + 62,
          vx: 20 + Math.random() * 28,
          vy: -5 - Math.random() * 14,
          r: 8 + Math.random() * 11,
          color: 'rgba(241, 245, 249, 0.40)',
          life: 0.78 + Math.random() * 0.42,
          maxLife: 1.2,
        });
      }
    }

    // 3. Real Continuous Gravity + Thrust Flight!
    if (phase === 'flying') {
      if (burnTimer > 0) burnTimer = Math.max(0, burnTimer - dt);
      if (jamTimer > 0) jamTimer = Math.max(0, jamTimer - dt);

      const phys = getFlightScale(altitude);
      // Reduced drag while burning hot; full gravity pull once coasting or falling!
      const gEff = burnTimer > 0 ? phys.gravity * 0.36 : vy < 0 ? phys.gravity * 1.15 : phys.gravity;
      vy -= gEff * dt;
      // Cap terminal downward velocity so player always gets ~3–4 thrilling seconds to rescue!
      const maxFall = Math.max(320, altitude * 0.62);
      if (vy < -maxFall) vy = -maxFall;

      const prevAlt = altitude;
      altitude += vy * dt;

      // Smooth visual scroll synced cleanly to log-altitude motion so sky & stars track climb/fall accurately!
      const logDelta = Math.log10(Math.max(10, altitude + 10)) - Math.log10(Math.max(10, prevAlt + 10));
      worldScroll = Math.max(0, worldScroll + logDelta * 760 + (vy > 0 ? Math.min(480, vy * 0.12) : Math.max(-420, vy * 0.12)) * dt);

      if (altitude > peakAltitude) {
        peakAltitude = altitude;
        checkLandmarks(peakAltitude);
      }

      // Dynamic exhaust / falling wind smoke
      if (burnTimer > 0) {
        spawnExhaust(lastLayout.rocketX, lastLayout.rocketY + 60, plasmaMode ? 1.5 : 1.0, plasmaMode, false, plasmaMode ? 5 : 3);
      } else if (vy < -30) {
        // Emergency dark smoke trail while plummeting!
        if (Math.random() < 0.65) {
          spawnExhaust(lastLayout.rocketX, lastLayout.rocketY + 56, 0.5, false, true, 1);
        }
      }

      // Cloud parallax motion
      const cloudVel = clamp(vy * 0.45, -480, 680);
      for (let i = 0; i < clouds.length; i++) {
        clouds[i].y += cloudVel * dt;
        if (clouds[i].y > lastLayout.h + 70) {
          clouds[i].y = -50;
          clouds[i].x = Math.random() * lastLayout.w;
        } else if (clouds[i].y < -70) {
          clouds[i].y = lastLayout.h + 50;
          clouds[i].x = Math.random() * lastLayout.w;
        }
      }

      // GROUND IMPACT CRASH AT 0 m!
      if (altitude <= 0 && vy < 0) {
        triggerGroundCrash();
      }
    }

    // 4. Crash Fireball Sequence -> Scorecard!
    if (phase === 'crashing') {
      crashTimer += dt;
      if (crashTimer < 0.45 && Math.random() < 0.7) {
        spawnExhaust(lastLayout.rocketX + (Math.random() - 0.5) * 40, lastLayout.rocketY + 34, 1.2, false, true, 2);
      }
      if (crashTimer >= 1.35) {
        phase = 'summary';
        if (peakAltitude >= 8849 || isNewRecord) spawnConfetti(68);
      }
    }

    // Update particles
    for (let i = exhaust.length - 1; i >= 0; i--) {
      const e = exhaust[i];
      e.life -= dt;
      if (e.life <= 0) {
        exhaust.splice(i, 1);
        continue;
      }
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.r += 15 * dt;
    }
    for (let i = debris.length - 1; i >= 0; i--) {
      const d = debris[i];
      d.life -= dt;
      if (d.life <= 0) {
        debris.splice(i, 1);
        continue;
      }
      d.vy += 460 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.rot += d.vrot * dt;
    }
    for (let i = shockwaves.length - 1; i >= 0; i--) {
      const s = shockwaves[i];
      s.life -= dt;
      if (s.life <= 0) {
        shockwaves.splice(i, 1);
        continue;
      }
      s.r = 16 + (s.maxR - 16) * (1 - s.life / s.maxLife);
    }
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
  }

  if (typeof window !== 'undefined' && window.__ROCKET_BOOST_TEST__) {
    window.__ROCKET_BOOST_TEST__._tick = stepUpdate;
  }

  resetFlight();

  return {
    isPlayable() {
      return true;
    },
    activate() {
      loadImg(`assets/launchpad_bg.jpg?v=${ASSET_VER}`);
      loadImg(`assets/cosmos_bg.jpg?v=${ASSET_VER}`);
      loadImg(`assets/rocket_hero.png?v=${ASSET_VER}`);
    },
    deactivate() {},
    pause() {},
    restart() {
      resetFlight();
    },
    destroy() {},

    update(dtRaw) {
      stepUpdate(dtRaw);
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

      if (phase === 'crashing') {
        if (crashTimer >= 0.45) {
          phase = 'summary';
          if (peakAltitude >= 8849 || isNewRecord) spawnConfetti(64);
        }
        return;
      }

      if (phase === 'launchpad' || phase === 'flying') {
        if ((rectIgniteBtn && hitRect(pt, rectIgniteBtn)) || pt.y > 96) {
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

      // Smooth continuous sky-to-space transition tied to REAL altitude (not instant jump!):
      // 0m..10km = Coastal Sky -> Alpine Blue; 10km..100km = Deep Stratosphere Indigo; 100km+ = Deep Cosmos!
      const stratT = clamp((altitude - 4500) / 36000, 0, 1);
      const spaceT = clamp((Math.log10(Math.max(1000, altitude)) - 4.3) / 1.15, 0, 1);

      // 1. Dynamic Seamless Atmosphere -> Stratosphere -> Deep Space Backdrop
      ctx.save();
      juice.applyShake(ctx, w, h);
      this.drawAtmosphereAndSpace(ctx, w, h, stratT, spaceT);

      // 2. Rocket & Flight Corridor Geometry
      const dashH = h < 700 ? 188 : 206;
      const flightTop = safeTop + 104;
      const flightBot = safeBot - dashH;
      const rocketScale = h < 700 ? 0.30 : 0.35; // maps 157x440 PNG cleanly to ~55x154 crisp logical px!
      const rocketH = 440 * rocketScale;
      const rocketW = 157 * rocketScale;

      const padRocketY = flightBot - rocketH * 0.5 - 18;
      const flightMidY = flightTop + (flightBot - flightTop) * 0.48;
      const liftBlend = phase === 'launchpad' ? 0 : clamp(altitude / 220, 0, 1);
      const rocketX = contentCx;
      let rocketY = padRocketY + (flightMidY - padRocketY) * liftBlend;
      if (phase === 'flying') {
        const velShift = clamp(vy / Math.max(300, getFlightScale(altitude).baseKick), -1, 1);
        rocketY -= velShift * 24;
      } else if (phase === 'crashing') {
        rocketY = padRocketY + 6;
      }
      lastLayout = { w, h, contentCx, rocketX, rocketY, padRocketY };

      // 3. Passing Iconic Landmarks strictly clipped inside flight corridor (zero HUD overlap!)
      if (altitude > 20 && phase !== 'crashing') {
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, flightTop + 2, w, Math.max(40, flightBot - flightTop - 2));
        ctx.clip();
        const curLog = Math.log10(Math.max(50, altitude));
        const topSafeY = flightTop + 48; // keep clear below top milestone / emergency warning chip!
        for (let i = 1; i < LANDMARKS.length; i++) {
          const lm = LANDMARKS[i];
          const lmLog = Math.log10(lm.alt);
          const diffLog = lmLog - curLog;
          // Show any landmark within ±0.35 decades smoothly gliding down past rocket!
          if (diffLog > -0.35 && diffLog < 0.35) {
            const lmY = rocketY - diffLog * 820;
            if (lmY > flightTop + 20 && lmY < flightBot + 65) {
              const topFade = clamp((lmY - (topSafeY - 18)) / 36, 0, 1);
              const botFade = clamp((flightBot + 36 - lmY) / 48, 0, 1);
              drawPassingLandmark(ctx, lm, lmY, contentX, contentX + contentW, totalTime, topFade * botFade);
            }
          }
        }
        ctx.restore();
      }

      // 4. Left Aerospace Vertical Altimeter Ruler
      this.drawAltimeterRuler(ctx, contentX, flightTop + 6, flightBot - 16);

      // 5. Metallic Hydraulic Launchpad Clamps (grounded cleanly at 0m, swing open on liftoff!)
      if (altitude < 260) {
        const standAlpha = clamp(1 - altitude / 220, 0, 1);
        const standY = padRocketY + rocketH * 0.5 + 2 + altitude * 1.1;
        ctx.save();
        ctx.globalAlpha = standAlpha;
        // Heavy dark-steel flame-trench base slab with hazard stripe accent
        const slabG = ctx.createLinearGradient(rocketX - 66, standY, rocketX - 66, standY + 14);
        slabG.addColorStop(0, '#475569');
        slabG.addColorStop(0.5, '#1E293B');
        slabG.addColorStop(1, '#0F172A');
        roundRectPath(ctx, rocketX - 66, standY, 132, 13, 4);
        ctx.fillStyle = slabG;
        ctx.fill();
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.72)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        // Metallic amber-steel hold-down gantry arms
        const openAng = clamp(altitude / 90, 0, 1) * 0.78;
        for (const side of [-1, 1]) {
          ctx.save();
          ctx.translate(rocketX + side * 43, standY + 1);
          ctx.rotate(side * openAng);
          const armG = ctx.createLinearGradient(-4, -36, 4, 0);
          armG.addColorStop(0, '#64748B');
          armG.addColorStop(1, '#1E293B');
          ctx.fillStyle = armG;
          roundRectPath(ctx, -4, -38, 8, 38, 2);
          ctx.fill();
          ctx.strokeStyle = '#94A3B8';
          ctx.lineWidth = 1;
          ctx.stroke();
          // Hydraulic clamp jaw gripping booster skirt
          ctx.fillStyle = '#334155';
          ctx.fillRect(side === -1 ? 2 : -14, -34, 12, 6);
          // Amber status LED on clamp top
          ctx.fillStyle = phase === 'launchpad' ? '#FBBF24' : '#38BDF8';
          ctx.beginPath();
          ctx.arc(0, -35, 2.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();
      }

      // 6. Exhaust Plume Particles, Shockwaves & Crash Debris
      for (let i = 0; i < exhaust.length; i++) {
        const e = exhaust[i];
        ctx.save();
        ctx.globalAlpha = clamp(e.life / e.maxLife, 0, 1) * 0.68;
        const eg = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, e.r);
        eg.addColorStop(0, e.color);
        eg.addColorStop(1, 'rgba(15, 23, 42, 0)');
        ctx.fillStyle = eg;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      for (let i = 0; i < shockwaves.length; i++) {
        const s = shockwaves[i];
        ctx.save();
        ctx.globalAlpha = clamp(s.life / s.maxLife, 0, 1) * 0.88;
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 3.8;
        ctx.beginPath();
        ctx.ellipse(s.x, s.y, s.r, s.r * 0.34, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 7. Hero AAA Heavy-Lift Rocket Sprite + Dynamic Multi-Engine Volumetric Plume!
      if (phase !== 'crashing') {
        const isFalling = phase === 'flying' && vy < -20;
        const tilt =
          burnTimer > 0
            ? Math.sin(totalTime * 44) * 0.022
            : isFalling
              ? Math.sin(totalTime * 9) * 0.14 + 0.08
              : 0;
        const flamePow = burnTimer > 0 ? (plasmaMode ? 1.55 : 1.10) : phase === 'flying' && vy > 0 ? 0.30 : 0;

        ctx.save();
        ctx.translate(rocketX, rocketY);
        ctx.rotate(tilt);

        // Soft feathered Supersonic Mach Vapor Cone on PERFECT super-boost!
        if (flamePow > 1.2) {
          const cg = ctx.createLinearGradient(0, -rocketH * 0.56, 0, rocketH * 0.08);
          cg.addColorStop(0, 'rgba(224, 242, 254, 0.38)');
          cg.addColorStop(0.55, 'rgba(186, 230, 253, 0.16)');
          cg.addColorStop(1, 'rgba(224, 242, 254, 0)');
          ctx.fillStyle = cg;
          ctx.beginPath();
          ctx.moveTo(0, -rocketH * 0.58);
          ctx.quadraticCurveTo(rocketW * 0.72, -rocketH * 0.22, rocketW * 1.05, rocketH * 0.08);
          ctx.lineTo(-rocketW * 1.05, rocketH * 0.08);
          ctx.quadraticCurveTo(-rocketW * 0.72, -rocketH * 0.22, 0, -rocketH * 0.58);
          ctx.closePath();
          ctx.fill();
        }

        // Dynamic Multi-Nozzle Volumetric Exhaust Plumes (center core + twin side boosters!)
        if (flamePow > 0.05) {
          const flick = 0.88 + 0.24 * Math.sin(totalTime * 50);
          const nozY = rocketH * 0.455;
          const fLen = (48 + flamePow * 84) * flick;
          const fW = (10 + flamePow * 9) * (0.94 + 0.12 * Math.cos(totalTime * 38));

          // Soft wide atmospheric plume bloom (no harsh oval cutoff!)
          const haloG = ctx.createRadialGradient(0, nozY + fLen * 0.32, 3, 0, nozY + fLen * 0.38, fLen * 0.82);
          if (plasmaMode) {
            haloG.addColorStop(0, 'rgba(125, 211, 252, 0.62)');
            haloG.addColorStop(0.42, 'rgba(56, 189, 248, 0.22)');
            haloG.addColorStop(1, 'rgba(56, 189, 248, 0)');
          } else {
            haloG.addColorStop(0, 'rgba(253, 186, 116, 0.60)');
            haloG.addColorStop(0.45, 'rgba(249, 115, 22, 0.20)');
            haloG.addColorStop(1, 'rgba(239, 68, 68, 0)');
          }
          ctx.fillStyle = haloG;
          ctx.beginPath();
          ctx.arc(0, nozY + fLen * 0.35, fLen * 0.82, 0, Math.PI * 2);
          ctx.fill();

          const fg = ctx.createLinearGradient(0, nozY, 0, nozY + fLen);
          if (plasmaMode) {
            fg.addColorStop(0, '#FFFFFF');
            fg.addColorStop(0.24, '#A5F3FC');
            fg.addColorStop(0.60, '#38BDF8');
            fg.addColorStop(1, 'rgba(99, 102, 241, 0)');
          } else {
            fg.addColorStop(0, '#FFFBEB');
            fg.addColorStop(0.24, '#FDE047');
            fg.addColorStop(0.60, '#F97316');
            fg.addColorStop(1, 'rgba(220, 38, 38, 0)');
          }
          ctx.fillStyle = fg;
          // Center core flame
          ctx.beginPath();
          ctx.moveTo(-fW * 0.72, nozY);
          ctx.bezierCurveTo(-fW * 0.92, nozY + fLen * 0.38, -fW * 0.42, nozY + fLen * 0.78, 0, nozY + fLen);
          ctx.bezierCurveTo(fW * 0.42, nozY + fLen * 0.78, fW * 0.92, nozY + fLen * 0.38, fW * 0.72, nozY);
          ctx.closePath();
          ctx.fill();
          // Twin side-booster plumes aligned precisely to booster nozzles!
          for (const side of [-1, 1]) {
            const sx = side * rocketW * 0.255;
            const sLen = fLen * 0.76;
            ctx.beginPath();
            ctx.moveTo(sx - fW * 0.38, nozY);
            ctx.bezierCurveTo(sx - fW * 0.42, nozY + sLen * 0.42, sx - fW * 0.18, nozY + sLen * 0.78, sx, nozY + sLen);
            ctx.bezierCurveTo(sx + fW * 0.18, nozY + sLen * 0.78, sx + fW * 0.42, nozY + sLen * 0.42, sx + fW * 0.38, nozY);
            ctx.closePath();
            ctx.fill();
          }
          // Bright inner white-hot combustion core + Mach shock diamonds!
          ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
          for (let d = 0; d < 3; d++) {
            const dy = nozY + 13 + d * (fLen * 0.20);
            const dw = fW * (0.34 - d * 0.08);
            ctx.beginPath();
            ctx.moveTo(0, dy - 5);
            ctx.lineTo(dw, dy);
            ctx.lineTo(0, dy + 7);
            ctx.lineTo(-dw, dy);
            ctx.closePath();
            ctx.fill();
          }
        }

        // Paint our crisp AAA studio rocket sprite!
        if (rocketSprite && rocketSprite.complete && rocketSprite.naturalWidth > 0) {
          ctx.drawImage(rocketSprite, -rocketW * 0.5, -rocketH * 0.5, rocketW, rocketH);
        }

        // Emergency red stall vignette glow when plunging downward!
        if (isFalling) {
          const warnA = 0.25 + 0.25 * Math.sin(totalTime * 16);
          ctx.strokeStyle = `rgba(251, 113, 133, ${warnA})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.ellipse(0, 0, rocketW * 0.68, rocketH * 0.55, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      } else {
        // Dramatic Multi-Layer Crash Fireball & Rising Billowing Blast Cloud at Launchpad!
        const fbP = clamp(crashTimer / 1.15, 0, 1);
        const blastY = padRocketY + rocketH * 0.35;
        const outerR = 46 + fbP * 118;
        const smokeG = ctx.createRadialGradient(rocketX, blastY - fbP * 32, 10, rocketX, blastY - fbP * 32, outerR);
        smokeG.addColorStop(0, `rgba(254, 240, 138, ${Math.max(0, 0.96 - fbP * 0.7)})`);
        smokeG.addColorStop(0.32, `rgba(249, 115, 22, ${Math.max(0, 0.88 - fbP * 0.55)})`);
        smokeG.addColorStop(0.66, `rgba(185, 28, 28, ${Math.max(0, 0.58 - fbP * 0.4)})`);
        smokeG.addColorStop(1, 'rgba(30, 41, 59, 0)');
        ctx.fillStyle = smokeG;
        ctx.beginPath();
        ctx.arc(rocketX, blastY - fbP * 32, outerR, 0, Math.PI * 2);
        ctx.fill();
        // Secondary side explosion lobes for volumetric mushroom blast
        for (const [ox, oy, sr] of [
          [-38 * fbP, -14 * fbP, 38 + fbP * 44],
          [40 * fbP, -18 * fbP, 36 + fbP * 42],
          [0, -48 * fbP, 34 + fbP * 52],
        ]) {
          const lobeG = ctx.createRadialGradient(rocketX + ox, blastY + oy, 4, rocketX + ox, blastY + oy, sr);
          lobeG.addColorStop(0, `rgba(255, 237, 213, ${Math.max(0, 0.85 - fbP * 0.8)})`);
          lobeG.addColorStop(0.45, `rgba(234, 88, 12, ${Math.max(0, 0.65 - fbP * 0.55)})`);
          lobeG.addColorStop(1, 'rgba(15, 23, 42, 0)');
          ctx.fillStyle = lobeG;
          ctx.beginPath();
          ctx.arc(rocketX + ox, blastY + oy, sr, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Flying crash debris
      for (let i = 0; i < debris.length; i++) {
        const d = debris[i];
        ctx.save();
        ctx.translate(d.x, d.y);
        ctx.rotate(d.rot);
        ctx.globalAlpha = clamp(d.life, 0, 1);
        ctx.fillStyle = d.color;
        ctx.fillRect(-d.w * 0.5, -d.h * 0.5, d.w, d.h);
        ctx.restore();
      }

      // 8. Milestone Banner & Emergency Fall Warning Chip!
      if (phase === 'flying' && vy < -30) {
        const pulse = 0.65 + 0.35 * Math.sin(totalTime * 14);
        ctx.save();
        ctx.globalAlpha = pulse;
        drawBadge(ctx, contentCx, flightTop + 16, '⚠️ 急坠警报！快抓准燃点救火重启！', {
          bg: 'rgba(136, 19, 55, 0.92)',
          color: '#FFE4E6',
          border: '#FB7185',
          fontSize: 12.2,
          h: 26,
          padX: 14,
          maxWidth: contentW - 14,
        });
        ctx.restore();
      } else if (milestoneBanner) {
        ctx.save();
        ctx.globalAlpha = clamp(milestoneBanner.timer * 2, 0, 1);
        drawBadge(ctx, contentCx, flightTop + 16, `★ ${milestoneBanner.name} (${milestoneBanner.altText}) ★`, {
          bg: 'rgba(10, 18, 36, 0.92)',
          color: milestoneBanner.col,
          border: milestoneBanner.col,
          fontSize: 12,
          h: 26,
          padX: 14,
          maxWidth: contentW - 14,
        });
        ctx.restore();
      }

      // Floating Feedback Popups
      for (let i = 0; i < popTexts.length; i++) {
        const p = popTexts[i];
        ctx.save();
        ctx.globalAlpha = clamp((p.life / p.maxLife) * 2.1, 0, 1);
        fillFittedText(ctx, p.text, p.x, p.y, contentW - 12, p.size, {
          weight: 900,
          color: p.color,
          strokeColor: 'rgba(6, 10, 20, 0.94)',
          strokeWidth: 4.5,
        });
        ctx.restore();
      }

      ctx.restore(); // end shake

      // 9. Top Hero Altitude Odometer HUD (Current Altitude + Peak Altitude + Next Landmark!)
      this.drawTopHud(ctx, contentX, safeTop + 2, contentW, 92);

      // 10. Bottom Aerospace Cockpit Thrust Dashboard & Push Button!
      rectIgniteBtn = null;
      if (phase !== 'summary') {
        this.drawCockpitDashboard(ctx, contentX, safeBot - dashH, contentW, dashH);
      }

      // Confetti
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

      // 11. Aerospace Mission Scorecard Modal
      rectReplayBtn = null;
      rectPosterBtn = null;
      if (phase === 'summary') {
        this.drawSummaryCard(ctx, w, h, safe);
      }
    },

    drawAtmosphereAndSpace(ctx, w, h, stratT, spaceT) {
      // Multi-band realistic sky color transition:
      // Sunny azure -> deep alpine sapphire -> indigo stratosphere -> obsidian deep space!
      const sg = ctx.createLinearGradient(0, 0, 0, h);
      if (spaceT > 0.7) {
        sg.addColorStop(0, '#020617');
        sg.addColorStop(0.55, '#070E24');
        sg.addColorStop(1, '#0C1633');
      } else if (stratT > 0.25) {
        sg.addColorStop(0, '#03081C');
        sg.addColorStop(0.5, '#0D2558');
        sg.addColorStop(1, '#1E4C8A');
      } else {
        sg.addColorStop(0, '#103A7A');
        sg.addColorStop(0.55, '#2A72B8');
        sg.addColorStop(1, '#7CC4EE');
      }
      ctx.fillStyle = sg;
      ctx.fillRect(0, 0, w, h);

      // Seamless mirrored Deep Cosmos nebula above 30km!
      if (spaceT > 0.04 && bgCosmos && bgCosmos.complete && bgCosmos.naturalWidth > 0) {
        ctx.save();
        ctx.globalAlpha = clamp(spaceT * 0.95, 0, 0.92);
        const period = h * 2;
        const shift = ((worldScroll * 0.045) % period + period) % period;
        for (let k = -1; k <= 1; k++) {
          const yBase = shift + k * period;
          if (yBase < h && yBase + h > 0) ctx.drawImage(bgCosmos, 0, yBase, w, h);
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

      // Twinkling stars & directional speed lines (flip upward when plummeting!)
      const starVis = clamp(stratT * 0.65 + spaceT * 0.75, 0, 1);
      if (starVis > 0.08) {
        const streakLen =
          phase === 'flying'
            ? burnTimer > 0
              ? plasmaMode
                ? 34
                : 20
              : vy < -50
                ? -24
                : 4
            : 0;
        ctx.save();
        for (let i = 0; i < stars.length; i++) {
          const st = stars[i];
          const sx = st.x * w;
          const sy = (((st.y * h + worldScroll * st.spd * 0.48) % (h + 40)) + (h + 40)) % (h + 40) - 20;
          const tw = 0.5 + 0.5 * Math.sin(totalTime * 3.4 + st.twinkle);
          ctx.globalAlpha = starVis * tw;
          if (Math.abs(streakLen) > 3) {
            ctx.strokeStyle = streakLen < 0 ? '#FDA4AF' : plasmaMode ? '#BAE6FD' : '#F8FAFC';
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

      // Glowing Curved Azure Earth Horizon Arc visible between 50 km and 500,000 km!
      if (altitude >= 45000 && altitude < 5e8) {
        const arcP = clamp((Math.log10(altitude) - 4.65) / 3.8, 0, 1);
        const earthR = w * 1.48;
        const earthY = h * 0.62 + earthR + arcP * 240;
        ctx.save();
        ctx.globalAlpha = clamp(1 - arcP * 0.82, 0, 0.94);
        const eg = ctx.createRadialGradient(w * 0.5, earthY, earthR - 24, w * 0.5, earthY, earthR + 42);
        eg.addColorStop(0, '#0C4A6E');
        eg.addColorStop(0.52, '#38BDF8');
        eg.addColorStop(0.70, 'rgba(186, 230, 253, 0.55)');
        eg.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = eg;
        ctx.beginPath();
        ctx.arc(w * 0.5, earthY, earthR + 42, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Coastal Spaceport Launchpad scrolls away smoothly as altitude climbs 0m -> 900m (and returns if you fall back!)
      if (altitude < 1100 && bgLaunchpad && bgLaunchpad.complete && bgLaunchpad.naturalWidth > 0) {
        ctx.save();
        const padAlpha = clamp(1 - altitude / 950, 0, 1);
        ctx.globalAlpha = padAlpha;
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
        ctx.drawImage(bgLaunchpad, dx, dy + altitude * 0.95, dw, dh);
        ctx.restore();
      }

      // Soft multi-puff volumetric cumulus clouds (visible below 18 km!)
      if (altitude < 22000 && altitude > 80) {
        const cVis = clamp(1 - (altitude - 10000) / 12000, 0, 1) * clamp(altitude / 320, 0, 1);
        for (let i = 0; i < clouds.length; i++) {
          const c = clouds[i];
          const cy = c.y + c.h * 0.5;
          ctx.save();
          ctx.globalAlpha = c.alpha * cVis * 0.85;
          const puffs = [
            [-c.w * 0.28, 3, c.w * 0.28, c.h * 0.52],
            [0, -4, c.w * 0.36, c.h * 0.68],
            [c.w * 0.28, 2, c.w * 0.26, c.h * 0.48],
          ];
          for (const [ox, oy, rxP, ryP] of puffs) {
            const rMax = Math.max(rxP, ryP);
            const cg = ctx.createRadialGradient(c.x + ox, cy + oy - ryP * 0.25, 2, c.x + ox, cy + oy, rMax);
            cg.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
            cg.addColorStop(0.55, 'rgba(224, 242, 254, 0.55)');
            cg.addColorStop(1, 'rgba(186, 230, 253, 0)');
            ctx.fillStyle = cg;
            ctx.beginPath();
            ctx.ellipse(c.x + ox, cy + oy, rxP, ryP, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
      }
    },

    drawAltimeterRuler(ctx, x, topY, botY) {
      if (botY - topY < 90) return;
      ctx.save();
      const rx = x + 4;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.34)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(rx, topY);
      ctx.lineTo(rx, botY);
      ctx.stroke();

      const spacing = 22;
      const offset = ((worldScroll * 0.42) % spacing + spacing) % spacing;
      for (let y = topY + offset; y <= botY; y += spacing) {
        const idx = Math.round((y - offset - topY) / spacing);
        const major = idx % 3 === 0;
        ctx.strokeStyle = major ? 'rgba(103, 232, 249, 0.65)' : 'rgba(148, 163, 184, 0.30)';
        ctx.beginPath();
        ctx.moveTo(rx, y);
        ctx.lineTo(rx + (major ? 12 : 6), y);
        ctx.stroke();
      }

      const midY = (topY + botY) * 0.5;
      ctx.fillStyle = vy < -25 ? '#FB7185' : '#FDE047';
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
      const isFalling = phase === 'flying' && vy < -25;
      const isCrashing = phase === 'crashing';
      roundRectPath(ctx, x, y, w, h, 18);
      ctx.fillStyle = 'rgba(8, 14, 28, 0.86)';
      ctx.fill();
      ctx.strokeStyle =
        isFalling || isCrashing
          ? 'rgba(251, 113, 133, 0.82)'
          : plasmaMode
            ? 'rgba(103, 232, 249, 0.72)'
            : 'rgba(56, 189, 248, 0.45)';
      ctx.lineWidth = isFalling || isCrashing ? 2.0 : 1.4;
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

      // Flush-left Stage & Speed / Streak badge
      const cfg = getDifficultyConfig(boostLevel, sweetOffset);
      const badgeTxt =
        phase === 'launchpad'
          ? '发射台就绪 · Lv.1'
          : isCrashing
            ? `💥 坠毁着陆 · 最高 ${formatAltitude(peakAltitude)}`
            : isFalling
              ? `⚠️ 坠落中 · 最高 ${formatAltitude(peakAltitude)}`
              : perfectStreak >= 2
                ? `Lv.${boostLevel} · 完美 ×${perfectStreak}`
                : `Lv.${boostLevel} · 摆速 ${cfg.speedLabel}`;
      const availBadgeW = Math.max(108, rightEdge - (x + 12));
      const badgeW = Math.min(182, availBadgeW);
      drawBadge(ctx, x + 10 + badgeW * 0.5, r1Y, badgeTxt, {
        bg:
          isFalling || isCrashing
            ? 'rgba(225, 29, 72, 0.32)'
            : perfectStreak >= 2
              ? 'rgba(6, 182, 212, 0.28)'
              : 'rgba(56, 189, 248, 0.20)',
        color: isFalling || isCrashing ? '#FDA4AF' : perfectStreak >= 2 ? '#67E8F9' : '#BAE6FD',
        border: isFalling || isCrashing ? 'rgba(251, 113, 133, 0.72)' : 'rgba(56, 189, 248, 0.48)',
        fontSize: 11,
        h: 23,
        padX: 10,
        maxWidth: badgeW,
      });

      // Row 2: Live Hero Altitude Odometer + Next Landmark Target!
      const r2Y = y + 58;
      fillFittedText(ctx, formatAltitude(altitude), x + 14, r2Y, Math.max(104, w * 0.52 - 16), 30, {
        weight: 900,
        color: isFalling || isCrashing ? '#FDA4AF' : altitude > 0 ? '#FDE047' : '#F8FAFC',
        align: 'left',
      });

      const { cur, next } = getLandmarkInfo(peakAltitude);
      const rightColW = Math.max(104, w * 0.46 - 12);
      fillFittedText(ctx, cur.badge, x + w - 12, r2Y - 10, rightColW, 13, {
        weight: 900,
        color: cur.col,
        align: 'right',
      });

      const subRight = next
        ? `目标 ${next.short} ${formatAltitude(next.alt)}`
        : `个人纪录 ${formatAltitude(Math.max(peakAltitude, record.bestAlt))}`;
      fillFittedText(ctx, subRight, x + w - 12, r2Y + 12, rightColW, 10.8, {
        weight: 700,
        color: '#94A3B8',
        align: 'right',
      });

      ctx.restore();
    },

    drawCockpitDashboard(ctx, x, y, w, h) {
      ctx.save();
      const cx = x + w * 0.5;
      const cfg = getDifficultyConfig(boostLevel, sweetOffset);
      const canPress =
        phase === 'launchpad' || (phase === 'flying' && burnTimer <= 0.10 && jamTimer <= 0);
      const isFalling = phase === 'flying' && vy < -25;
      const onPerfect = canPress && Math.abs(needlePos - cfg.center) <= cfg.perfectHalf;

      // Brushed Metallic Aerospace Cockpit Console
      roundRectPath(ctx, x, y, w, h, 24);
      const pg = ctx.createLinearGradient(x, y, x, y + h);
      pg.addColorStop(0, 'rgba(20, 30, 52, 0.94)');
      pg.addColorStop(0.5, 'rgba(11, 18, 34, 0.96)');
      pg.addColorStop(1, 'rgba(6, 10, 22, 0.98)');
      ctx.fillStyle = pg;
      ctx.fill();
      ctx.strokeStyle = onPerfect
        ? 'rgba(103, 232, 249, 0.95)'
        : isFalling
          ? 'rgba(251, 113, 133, 0.85)'
          : 'rgba(125, 211, 252, 0.42)';
      ctx.lineWidth = onPerfect || isFalling ? 2.4 : 1.5;
      ctx.stroke();

      // Subtle cockpit specular top bezel line & corner rivets
      ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
      roundRectPath(ctx, x + 24, y + 2, w - 48, 2, 1);
      ctx.fill();
      ctx.fillStyle = 'rgba(148, 163, 184, 0.35)';
      for (const [rx, ry] of [
        [x + 14, y + 14],
        [x + w - 14, y + 14],
        [x + 14, y + h - 14],
        [x + w - 14, y + h - 14],
      ]) {
        ctx.beginPath();
        ctx.arc(rx, ry, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Live Telemetry Micro-Chips inside top-left & top-right of dashboard
      if (phase === 'flying') {
        fillFittedText(ctx, formatVertSpeed(vy), x + 22, y + 18, 90, 10.6, {
          weight: 800,
          color: vy >= 0 ? '#6EE7B7' : '#FDA4AF',
          align: 'left',
        });
        fillFittedText(ctx, `速度 ${cfg.speedLabel}`, x + w - 22, y + 18, 72, 10.6, {
          weight: 800,
          color: '#BAE6FD',
          align: 'right',
        });
      }

      // Bottom-up Gauge Geometry (guaranteed crisp air gap above footer text on ALL screen heights!)
      const footY = y + h - 13;
      const btnR = clamp(Math.min(w * 0.142, (h - 58) * 0.28), 33, 41);
      const btnCy = footY - 16 - (btnR + 7);
      const arcCy = btnCy + 6;
      const arcR = Math.min(w * 0.39, arcCy - (y + 32), 108);
      const startAng = Math.PI * 1.12;
      const endAng = Math.PI * 1.88;
      const span = endAng - startAng;
      const midAng = (startAng + endAng) * 0.5;
      const halfSpan = span * 0.5;
      const arcW = 15;

      const posToAng = (p) => midAng + clamp(p, -1, 1) * halfSpan;

      // 1. Base outer Crimson `哑火` Zone (safe blue-slate on Stage 1!)
      ctx.lineCap = 'butt';
      ctx.lineWidth = arcW;
      ctx.strokeStyle = boostLevel === 1 ? 'rgba(56, 189, 248, 0.42)' : 'rgba(225, 29, 72, 0.80)';
      ctx.beginPath();
      ctx.arc(cx, arcCy, arcR, startAng, endAng);
      ctx.stroke();

      // 2. Valid GOOD zone (amber, centered at shifting cfg.center!)
      ctx.strokeStyle = '#F59E0B';
      ctx.beginPath();
      ctx.arc(cx, arcCy, arcR, posToAng(cfg.center - cfg.goodHalf), posToAng(cfg.center + cfg.goodHalf));
      ctx.stroke();

      // 3. GREAT zone (emerald)
      ctx.strokeStyle = '#10B981';
      ctx.beginPath();
      ctx.arc(cx, arcCy, arcR, posToAng(cfg.center - cfg.greatHalf), posToAng(cfg.center + cfg.greatHalf));
      ctx.stroke();

      // 4. PERFECT GOLDEN SWEET SPOT (`★ 最佳燃点`)
      const sweetAng = posToAng(cfg.center);
      ctx.save();
      ctx.shadowColor = '#67E8F9';
      ctx.shadowBlur = onPerfect ? 18 : 10;
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = arcW + 3;
      ctx.beginPath();
      ctx.arc(cx, arcCy, arcR, posToAng(cfg.center - cfg.perfectHalf), posToAng(cfg.center + cfg.perfectHalf));
      ctx.stroke();
      ctx.restore();

      // Dial tick marks
      for (let t = 0; t <= 14; t++) {
        const a = startAng + (span * t) / 14;
        const inner = arcR - arcW * 0.5 - 2;
        const outer = arcR + arcW * 0.5 + 3;
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.36)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * inner, arcCy + Math.sin(a) * inner);
        ctx.lineTo(cx + Math.cos(a) * outer, arcCy + Math.sin(a) * outer);
        ctx.stroke();
      }

      // Crisp marker right above the shifting golden sweet spot!
      const starX = cx + Math.cos(sweetAng) * (arcR + 18);
      const starY = arcCy + Math.sin(sweetAng) * (arcR + 18);
      fillFittedText(ctx, '★ 最佳', starX, starY, 64, 10.8, {
        weight: 900,
        color: onPerfect ? '#67E8F9' : '#FDE047',
      });
      if (boostLevel >= 2) {
        fillFittedText(ctx, '哑火', cx - arcR - 5, arcCy - 18, 34, 9.8, { weight: 800, color: '#FDA4AF' });
        fillFittedText(ctx, '哑火', cx + arcR + 5, arcCy - 18, 34, 9.8, { weight: 800, color: '#FDA4AF' });
      }

      // Sweeping Laser Needle
      const needleAng = posToAng(needlePos);
      ctx.save();
      ctx.translate(cx, arcCy);
      ctx.rotate(needleAng);
      ctx.shadowColor = onPerfect ? '#67E8F9' : '#FDE047';
      ctx.shadowBlur = onPerfect ? 16 : 8;
      ctx.strokeStyle = onPerfect ? '#FFFFFF' : '#FDE047';
      ctx.lineWidth = 3.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(arcR * 0.48, 0);
      ctx.lineTo(arcR + 8, 0);
      ctx.stroke();
      ctx.fillStyle = onPerfect ? '#67E8F9' : '#FFFFFF';
      ctx.beginPath();
      ctx.arc(arcR + 4, 0, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Center 3D Backlit Aerospace Push Button!
      const scalePress = 1 - btnPressAnim * 0.08;
      const drawR = btnR * scalePress;
      rectIgniteBtn = { x: cx - btnR - 16, y: btnCy - btnR - 12, w: (btnR + 16) * 2, h: (btnR + 12) * 2 };

      // Recharge / Jam Ring around button when cooling down
      if (phase === 'flying' && (jamTimer > 0 || burnTimer > 0.10)) {
        const frac = jamTimer > 0 ? 1 - jamTimer / 0.58 : 1 - (burnTimer - 0.10) / 0.58;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.arc(cx, btnCy, btnR + 6, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = jamTimer > 0 ? '#FB7185' : '#38BDF8';
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(cx, btnCy, btnR + 6, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * clamp(frac, 0, 1));
        ctx.stroke();
      } else if (canPress && isFalling) {
        const pulseR = btnR + 6 + Math.sin(totalTime * 14) * 2.5;
        ctx.strokeStyle = 'rgba(251, 113, 133, 0.85)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cx, btnCy, pulseR, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Metallic rim + backlit dome
      ctx.beginPath();
      ctx.arc(cx, btnCy, drawR + 2.5, 0, Math.PI * 2);
      ctx.fillStyle = onPerfect ? '#67E8F9' : canPress ? '#94A3B8' : '#334155';
      ctx.fill();

      const btnG = ctx.createRadialGradient(cx - drawR * 0.28, btnCy - drawR * 0.32, 4, cx, btnCy, drawR);
      if (phase === 'crashing') {
        btnG.addColorStop(0, '#450A0A');
        btnG.addColorStop(1, '#1C0A0A');
      } else if (!canPress) {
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
      ctx.arc(cx, btnCy, drawR, 0, Math.PI * 2);
      ctx.fillStyle = btnG;
      ctx.fill();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.beginPath();
      ctx.ellipse(cx, btnCy - drawR * 0.36, drawR * 0.54, drawR * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();

      const mainLbl =
        phase === 'launchpad'
          ? '点火'
          : phase === 'crashing'
            ? '坠毁'
            : jamTimer > 0
              ? '重启中'
              : burnTimer > 0.10
                ? '推进中'
                : isFalling
                  ? '救火!'
                  : '助燃!';
      const subLbl =
        phase === 'launchpad'
          ? '发射升空'
          : phase === 'crashing'
            ? '已触地'
            : jamTimer > 0
              ? '引擎冷却'
              : burnTimer > 0.10
                ? '全速爬升'
                : isFalling
                  ? '防坠重启'
                  : `Lv.${boostLevel}`;

      fillFittedText(ctx, mainLbl, cx, btnCy - 5, drawR * 1.68, 17.5, {
        weight: 900,
        color: canPress ? '#FFFFFF' : '#94A3B8',
      });
      fillFittedText(ctx, subLbl, cx, btnCy + 14, drawR * 1.6, 10.5, {
        weight: 800,
        color: onPerfect ? '#451A03' : canPress ? '#FFE4E6' : '#64748B',
      });

      // Bottom micro-prompt
      const footText =
        phase === 'launchpad'
          ? '指针扫过「★ 最佳」按点火 · 从建筑、珠峰一路冲向宇宙！'
          : phase === 'crashing'
            ? '火箭触地坠毁 · 正在生成本局最高飞升战报…'
            : jamTimer > 0
              ? '哑火不会直接结束！冷却完成马上重新点火拉起火箭！'
              : isFalling
                ? '正在坠落！趁还没落地抓准绿/金区助燃即可空中绝境救火！'
                : '越往高处指针越快、有效区越窄 · 落地坠毁前可无限次助燃！';
      fillFittedText(ctx, footText, cx, footY, w - 20, 10.5, {
        weight: 800,
        color: isFalling ? '#FDA4AF' : '#CBD5E1',
      });

      ctx.restore();
    },

    drawSummaryCard(ctx, w, h, safe) {
      ctx.save();
      ctx.fillStyle = 'rgba(4, 8, 18, 0.85)';
      ctx.fillRect(0, 0, w, h);

      const safeTop = Math.max(16, safe ? safe.top : 18);
      const safeBot = Math.min(h - 16, safe ? safe.bottom : h - 18);
      const availH = safeBot - safeTop;
      const cardW = Math.min(w - 30, 344);
      const cardH = Math.min(availH - 12, purePosterMode ? 392 : 458);
      const cardX = (w - cardW) * 0.5;
      const cardY = safeTop + (availH - cardH) * 0.5;
      const cx = cardX + cardW * 0.5;

      const { cur } = getLandmarkInfo(peakAltitude);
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

      drawBadge(ctx, cx, cardY + 34, `🚀 已超越 ${cur.name}`, {
        bg: `${accent}26`,
        color: accent,
        border: `${accent}88`,
        fontSize: 12.8,
        h: 28,
        padX: 14,
        maxWidth: cardW - 28,
      });

      fillFittedText(ctx, '坠毁前最高飞升海拔', cx, cardY + 68, cardW - 40, 12.5, {
        weight: 700,
        color: '#94A3B8',
      });

      const heroAlt = formatAltitude(peakAltitude);
      fillFittedText(ctx, heroAlt, cx, cardY + 112, cardW - 24, 42, {
        weight: 900,
        color: '#FDE047',
      });

      const beat = getBeatPercent(peakAltitude, ignitionsCount);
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
        { label: '有效助燃', val: `${ignitionsCount} 次`, col: '#F8FAFC' },
        { label: '最佳燃点', val: `${perfectCount} 次`, col: '#67E8F9' },
        { label: '绝境救火', val: `${rescueCount} 次`, col: '#FDE047' },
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
        `我连续助燃 ${ignitionsCount} 次飞越「${cur.short}」直冲 ${heroAlt}，你敢来破纪录吗？`,
        cx,
        statY + 98,
        cardW - 28,
        12.2,
        { weight: 800, color: '#FEF08A' },
      );

      if (!purePosterMode) {
        const btnW = cardW - 36;
        rectReplayBtn = { x: cardX + 18, y: cardY + cardH - 108, w: btnW, h: 46 };
        drawPillButton(ctx, rectReplayBtn, '🚀 换枚新火箭 · 再冲更高', {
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
        fillFittedText(ctx, '从建筑、珠峰冲向深空 · 落地前都能空中救火！', cx, cardY + cardH - 32, cardW - 32, 11.2, {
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
