import {
  drawCachedBg,
  drawPillButton,
  drawBadge,
  fillFittedText,
  roundRectPath,
  hitRect,
  createJuice,
  setCtxLogicalSize,
} from '../../shared/canvas-ui.js';

const STORAGE_KEY = 'wall_slide_peel_v6';
const ASSET_VER = '20261231w6';

// =========================================================================
// Mathematically BFS-Solved 2-Stage "羊了个羊" Wall-Scraping Levels!
// Tile encoding:
//   'S' = Start position (already bare)
//   '1' = Single-coat 1980s whitewash plaster (1 pass -> bare mural!)
//   '2' = Double-coat thick putty (2 passes: thick green/ochre -> whitewash -> bare mural!)
//   'H' = Fragile hollow-brick plaster (1 pass -> bare mural with hairline crack; 2nd pass = COLLAPSE!)
//   '#' = Solid vintage wall bumper (old switch / iron pipe flange)
//   '/' = 45° Brass Ricochet Cleat (R<->U, L<->D) — bends knife 90° mid-stroke!
//   '\' = 45° Brass Ricochet Cleat (R<->D, L<->U) — bends knife 90° mid-stroke!
// =========================================================================
const STAGE_1_LEVEL = {
  id: 'stage1_warmup',
  stageNum: 1,
  name: '热身老白墙',
  muralTitle: '招财大橘金库',
  muralImg: `assets/orange_reward.jpg?v=${ASSET_VER}`,
  clearRateText: '93.8%',
  optMoves: 5,
  budget: 8,
  bfsSolution: 'DURDU',
  grid: [
    'S1111',
    '21\\#1',
    '1#1#1',
    '1#1#1',
    'H#11/',
  ],
};

// 3 BFS-verified Hell Maps for Stage 2 (1.2%–2.2% greedy clear rate, ~86% avg peel!)
const STAGE_2_MAPS = [
  {
    id: 'hell_1_dragon',
    stageNum: 2,
    name: '地狱千层危墙 · 金龙秘窟',
    shortName: '金龙秘窟',
    muralTitle: '传世金龙镇宅壁画',
    muralImg: `assets/mural_dragon_vault.jpg?v=${ASSET_VER}`,
    clearRateText: '0.28%',
    optMoves: 12,
    budget: 13,
    bfsSolution: 'DDRULLRDLDUR',
    grid: [
      '#/111S',
      '\\1##H1',
      '#1##H2',
      '12112/',
      '211111',
      '1#1H2H',
      'H1211#',
    ],
  },
  {
    id: 'hell_2_ice',
    stageNum: 2,
    name: '地狱千层危墙 · 冰晶密室',
    shortName: '冰晶密室',
    muralTitle: '海洋之心巨型蓝钻',
    muralImg: `assets/ice_reward.jpg?v=${ASSET_VER}`,
    clearRateText: '0.35%',
    optMoves: 14,
    budget: 15,
    bfsSolution: 'UDLULUURLDLLDL',
    grid: [
      '/21121',
      '1####1',
      '122111',
      '\\121#1',
      'H111#1',
      '/1###1',
      '21HHHS',
    ],
  },
  {
    id: 'hell_3_violet',
    stageNum: 2,
    name: '地狱千层危墙 · 紫晶迷窟',
    shortName: '紫晶迷窟',
    muralTitle: '紫水晶聚宝晶洞',
    muralImg: `assets/violet_reward.jpg?v=${ASSET_VER}`,
    clearRateText: '0.19%',
    optMoves: 15,
    budget: 16,
    bfsSolution: 'LUDULULDLRDRDDL',
    grid: [
      '111H1#',
      '2#1#11',
      '1#H\\H1',
      '2#H#12',
      '1#121/',
      '2111##',
      '\\1#2HS',
    ],
  },
];

const DIR_MAP = {
  U: { dr: -1, dc: 0, angle: 0 },
  D: { dr: 1, dc: 0, angle: Math.PI },
  L: { dr: 0, dc: -1, angle: -Math.PI * 0.5 },
  R: { dr: 0, dc: 1, angle: Math.PI * 0.5 },
};

function bounceDir(ch, dr, dc) {
  if (ch === '/') {
    if (dr === -1 && dc === 0) return [0, 1];
    if (dr === 0 && dc === 1) return [-1, 0];
    if (dr === 1 && dc === 0) return [0, -1];
    return [1, 0];
  }
  // '\'
  if (dr === -1 && dc === 0) return [0, -1];
  if (dr === 0 && dc === -1) return [-1, 0];
  if (dr === 1 && dc === 0) return [0, 1];
  return [1, 0];
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function loadRecord() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      return {
        attempts: Number(p.attempts) || 0,
        stage1Cleared: !!p.stage1Cleared,
        bestStage2Pct: Number(p.bestStage2Pct) || 0,
        clearedHellIds: Array.isArray(p.clearedHellIds) ? p.clearedHellIds : [],
      };
    }
  } catch (_) {}
  return { attempts: 0, stage1Cleared: false, bestStage2Pct: 0, clearedHellIds: [] };
}

function saveRecord(rec) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(rec));
  } catch (_) {}
}

// ---------- Image Cache ----------
const IMG_CACHE = new Map();
function loadMural(url, onReady) {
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

// ---------- Tactile ASMR & Metallic Ricochet Audio ----------
function createAudio() {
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
        const len = Math.floor(ctx.sampleRate * 0.35);
        noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
        const ch = noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * (0.65 + 0.35 * Math.sin(i * 0.08));
      }
      return ctx;
    } catch (_) {
      return null;
    }
  }

  function playPeelStep(stepIdx = 0, isDouble = false) {
    const ac = ensure();
    if (!ac || !noiseBuf) return;
    try {
      const t = ac.currentTime;
      const src = ac.createBufferSource();
      src.buffer = noiseBuf;
      src.playbackRate.value = 0.92 + Math.min(0.65, stepIdx * 0.06);
      const bp = ac.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime((isDouble ? 980 : 1380) + stepIdx * 95, t);
      bp.Q.value = 2.1;
      const g = ac.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.14, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
      src.connect(bp);
      bp.connect(g);
      g.connect(ac.destination);
      src.start(t, Math.random() * 0.12, 0.08);
    } catch (_) {}
  }

  function playRicochet() {
    const ac = ensure();
    if (!ac) return;
    try {
      const t = ac.currentTime;
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(1180, t);
      o.frequency.exponentialRampToValueAtTime(1760, t + 0.06);
      o.frequency.exponentialRampToValueAtTime(880, t + 0.18);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.15, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.19);
      o.connect(g);
      g.connect(ac.destination);
      o.start(t);
      o.stop(t + 0.21);
    } catch (_) {}
  }

  function playThud() {
    const ac = ensure();
    if (!ac) return;
    try {
      const t = ac.currentTime;
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(145, t);
      o.frequency.exponentialRampToValueAtTime(52, t + 0.09);
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.10);
      o.connect(g);
      g.connect(ac.destination);
      o.start(t);
      o.stop(t + 0.12);
    } catch (_) {}
  }

  function playCollapse() {
    const ac = ensure();
    if (!ac) return;
    try {
      const t = ac.currentTime;
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(170, t);
      o.frequency.exponentialRampToValueAtTime(34, t + 0.55);
      g.gain.setValueAtTime(0.22, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.58);
      o.connect(g);
      g.connect(ac.destination);
      o.start(t);
      o.stop(t + 0.60);
      if (noiseBuf) {
        const src = ac.createBufferSource();
        src.buffer = noiseBuf;
        const lp = ac.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 680;
        const ng = ac.createGain();
        ng.gain.setValueAtTime(0.25, t);
        ng.gain.exponentialRampToValueAtTime(0.001, t + 0.52);
        src.connect(lp);
        lp.connect(ng);
        ng.connect(ac.destination);
        src.start(t, 0, 0.35);
      }
    } catch (_) {}
  }

  function playFailOut() {
    const ac = ensure();
    if (!ac) return;
    try {
      const t = ac.currentTime;
      [392, 349.23, 293.66, 220].forEach((freq, i) => {
        const o = ac.createOscillator();
        const g = ac.createGain();
        o.type = 'triangle';
        const st = t + i * 0.08;
        o.frequency.setValueAtTime(freq, st);
        g.gain.setValueAtTime(0.001, st);
        g.gain.linearRampToValueAtTime(0.11, st + 0.012);
        g.gain.exponentialRampToValueAtTime(0.001, st + 0.25);
        o.connect(g);
        g.connect(ac.destination);
        o.start(st);
        o.stop(st + 0.27);
      });
    } catch (_) {}
  }

  function playWin(isHell) {
    const ac = ensure();
    if (!ac) return;
    try {
      const t = ac.currentTime;
      const notes = isHell
        ? [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98, 2093]
        : [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, i) => {
        const o = ac.createOscillator();
        const g = ac.createGain();
        o.type = 'triangle';
        const st = t + i * 0.055;
        o.frequency.setValueAtTime(freq, st);
        g.gain.setValueAtTime(0.001, st);
        g.gain.linearRampToValueAtTime(0.15, st + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, st + 0.48);
        o.connect(g);
        g.connect(ac.destination);
        o.start(st);
        o.stop(st + 0.50);
      });
    } catch (_) {}
  }

  function playTool() {
    const ac = ensure();
    if (!ac) return;
    try {
      const t = ac.currentTime;
      [660, 990].forEach((freq, i) => {
        const o = ac.createOscillator();
        const g = ac.createGain();
        o.type = 'sine';
        const st = t + i * 0.05;
        o.frequency.setValueAtTime(freq, st);
        g.gain.setValueAtTime(0.001, st);
        g.gain.linearRampToValueAtTime(0.12, st + 0.01);
        g.gain.exponentialRampToValueAtTime(0.001, st + 0.22);
        o.connect(g);
        g.connect(ac.destination);
        o.start(st);
        o.stop(st + 0.24);
      });
    } catch (_) {}
  }

  return {
    playPeelStep,
    playRicochet,
    playThud,
    playCollapse,
    playFailOut,
    playWin,
    playTool,
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
  };
}

// ---------- Drawing Primitives for Rich Tactile Wall Tiles ----------
function drawPuttyKnifeIcon(ctx, cx, cy, size, angle, glow = false) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);

  if (glow) {
    ctx.shadowColor = 'rgba(253, 224, 71, 0.72)';
    ctx.shadowBlur = 14;
  }

  const s = size / 52;
  ctx.scale(s, s);

  // Drop shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
  ctx.beginPath();
  ctx.moveTo(-20, -22);
  ctx.lineTo(20, -22);
  ctx.lineTo(10, 6);
  ctx.lineTo(-10, 6);
  ctx.closePath();
  ctx.fill();

  // Wide bevelled steel scraper blade pointing UP (-Y)
  const bg = ctx.createLinearGradient(-20, -24, 20, 4);
  bg.addColorStop(0, '#FFFFFF');
  bg.addColorStop(0.45, '#CBD5E1');
  bg.addColorStop(0.8, '#94A3B8');
  bg.addColorStop(1, '#F1F5F9');
  ctx.beginPath();
  ctx.moveTo(-21, -24);
  ctx.lineTo(21, -24);
  ctx.lineTo(10, 4);
  ctx.lineTo(-10, 4);
  ctx.closePath();
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Razor edge glint
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-20, -23);
  ctx.lineTo(20, -23);
  ctx.stroke();

  // Brass bolster
  ctx.fillStyle = '#F59E0B';
  roundRectPath(ctx, -9, 3, 18, 7, 2.5);
  ctx.fill();

  // Lacquered rosewood handle
  const hg = ctx.createLinearGradient(-8, 10, 8, 10);
  hg.addColorStop(0, '#7C2D12');
  hg.addColorStop(0.45, '#C2410C');
  hg.addColorStop(1, '#431407');
  ctx.fillStyle = hg;
  roundRectPath(ctx, -8, 10, 16, 17, 5);
  ctx.fill();
  ctx.strokeStyle = '#290C05';
  ctx.lineWidth = 1.3;
  ctx.stroke();

  ctx.fillStyle = '#FDE047';
  ctx.beginPath();
  ctx.arc(0, 18, 2.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawVintageBumper(ctx, x, y, size, seed) {
  ctx.save();
  const pad = Math.max(2, size * 0.05);
  const bx = x + pad;
  const by = y + pad;
  const bs = size - pad * 2;

  // Heavy recessed masonry block / vintage iron junction plate
  roundRectPath(ctx, bx, by, bs, bs, 7);
  const bg = ctx.createLinearGradient(bx, by, bx, by + bs);
  bg.addColorStop(0, '#3F3631');
  bg.addColorStop(1, '#231D1A');
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.strokeStyle = '#574B44';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const cx = x + size * 0.5;
  const cy = y + size * 0.5;
  if (seed % 2 === 0) {
    // Vintage 1980s bakelite wall socket plate
    const sw = bs * 0.64;
    roundRectPath(ctx, cx - sw * 0.5, cy - sw * 0.5, sw, sw, 5);
    ctx.fillStyle = '#D6CFC2';
    ctx.fill();
    ctx.strokeStyle = '#8C8375';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    // Socket slots
    ctx.fillStyle = '#1C1917';
    ctx.fillRect(cx - sw * 0.22, cy - sw * 0.16, sw * 0.12, sw * 0.30);
    ctx.fillRect(cx + sw * 0.10, cy - sw * 0.16, sw * 0.12, sw * 0.30);
  } else {
    // Cast-iron wall pipe flange with 4 bolts
    const r = bs * 0.34;
    const pg = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, 2, cx, cy, r);
    pg.addColorStop(0, '#78716C');
    pg.addColorStop(0.7, '#44403C');
    pg.addColorStop(1, '#1C1917');
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = pg;
    ctx.fill();
    ctx.strokeStyle = '#A8A29E';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.45, 0, Math.PI * 2);
    ctx.fillStyle = '#0C0A09';
    ctx.fill();
  }
  ctx.restore();
}

function drawBrassCleat(ctx, x, y, size, ch, flash = 0) {
  ctx.save();
  const cx = x + size * 0.5;
  const cy = y + size * 0.5;

  // Subtle recessed mounting plate
  roundRectPath(ctx, x + 2, y + 2, size - 4, size - 4, 7);
  ctx.fillStyle = flash > 0 ? 'rgba(253, 224, 71, 0.28)' : 'rgba(24, 19, 15, 0.72)';
  ctx.fill();
  ctx.strokeStyle = flash > 0 ? '#FEF08A' : 'rgba(245, 158, 11, 0.45)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Heavy beveled 45-degree brass ricochet bar ('/' or '\')
  ctx.translate(cx, cy);
  ctx.rotate(ch === '/' ? -Math.PI * 0.25 : Math.PI * 0.25);

  const barLen = size * 0.86;
  const barH = Math.max(10, size * 0.24);
  if (flash > 0) {
    ctx.shadowColor = '#FDE047';
    ctx.shadowBlur = 16;
  }
  const mg = ctx.createLinearGradient(0, -barH * 0.5, 0, barH * 0.5);
  mg.addColorStop(0, '#FEF08A');
  mg.addColorStop(0.45, '#F59E0B');
  mg.addColorStop(0.85, '#B45309');
  mg.addColorStop(1, '#FDE68A');
  roundRectPath(ctx, -barLen * 0.5, -barH * 0.5, barLen, barH, barH * 0.45);
  ctx.fillStyle = mg;
  ctx.fill();
  ctx.strokeStyle = '#FFFBEB';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Center brass rivet + specular highlight
  ctx.fillStyle = '#FFFBEB';
  ctx.beginPath();
  ctx.arc(-barLen * 0.28, 0, 2.2, 0, Math.PI * 2);
  ctx.arc(barLen * 0.28, 0, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPlasterCell(ctx, x, y, size, stateVal, r, c, bombMode, time) {
  ctx.save();
  const pad = 1.0;
  const px = x + pad;
  const py = y + pad;
  const ps = size - pad * 2;
  const seed = (r * 31 + c * 17) % 11;

  if (stateVal === 1) {
    // Layer 1: Warm 1980s whitewash plaster
    roundRectPath(ctx, px, py, ps, ps, 5);
    const g = ctx.createLinearGradient(px, py, px, py + ps);
    g.addColorStop(0, '#EAE2CF');
    g.addColorStop(1, '#D3C7AE');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(120, 104, 80, 0.42)';
    ctx.lineWidth = 1;
    ctx.stroke();
    // Top-left bevel highlight
    ctx.strokeStyle = 'rgba(255, 253, 245, 0.65)';
    ctx.beginPath();
    ctx.moveTo(px + 4, py + 1.5);
    ctx.lineTo(px + ps - 4, py + 1.5);
    ctx.stroke();
    // Subtle plaster speckles
    ctx.fillStyle = 'rgba(110, 95, 72, 0.22)';
    ctx.fillRect(px + (seed * 3) % (ps - 8) + 4, py + (seed * 5) % (ps - 8) + 4, 2, 2);
  } else if (stateVal === 2) {
    // Layer 2: Thick double-coat vintage green dado putty ('×2')
    roundRectPath(ctx, px, py, ps, ps, 6);
    const g = ctx.createLinearGradient(px, py, px, py + ps);
    g.addColorStop(0, '#7AA38B');
    g.addColorStop(0.55, '#5D876E');
    g.addColorStop(1, '#446A54');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = '#A7D7B8';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Inner raised plaster bevel slab
    roundRectPath(ctx, px + 4, py + 4, ps - 8, ps - 8, 4);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Crisp ×2 double-coat badge
    fillFittedText(ctx, '×2', x + size * 0.5, y + size * 0.5 + 1, ps - 8, Math.max(12, size * 0.34), {
      weight: 900,
      color: '#ECFDF5',
      strokeColor: 'rgba(15, 38, 25, 0.72)',
      strokeWidth: 3,
    });
  } else if (stateVal === 4) {
    // Fragile hollow-brick plaster ('H'): cracked terracotta bulge!
    roundRectPath(ctx, px, py, ps, ps, 5);
    const g = ctx.createLinearGradient(px, py, px, py + ps);
    g.addColorStop(0, '#E6B8A2');
    g.addColorStop(1, '#C58A70');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = '#FB7185';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Spiderweb fracture lines
    ctx.strokeStyle = 'rgba(127, 29, 29, 0.72)';
    ctx.lineWidth = 1.3;
    const cx = x + size * 0.5;
    const cy = y + size * 0.5;
    ctx.beginPath();
    ctx.moveTo(cx - ps * 0.34, cy - ps * 0.24);
    ctx.lineTo(cx, cy - 2);
    ctx.lineTo(cx + ps * 0.32, cy - ps * 0.30);
    ctx.moveTo(cx, cy - 2);
    ctx.lineTo(cx - ps * 0.16, cy + ps * 0.34);
    ctx.moveTo(cx, cy - 2);
    ctx.lineTo(cx + ps * 0.26, cy + ps * 0.24);
    ctx.stroke();

    fillFittedText(ctx, '脆', cx, cy + 1, ps - 8, Math.max(12, size * 0.34), {
      weight: 900,
      color: '#FFF1F2',
      strokeColor: 'rgba(136, 19, 55, 0.90)',
      strokeWidth: 3.5,
    });
  } else if (stateVal === 3) {
    // Exposed fragile brick ('F'): mural is visible underneath, with crisp warning hairline border!
    // Never cross a second time!
    roundRectPath(ctx, px + 1, py + 1, ps - 2, ps - 2, 5);
    ctx.fillStyle = 'rgba(244, 63, 94, 0.14)';
    ctx.fill();
    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = 'rgba(251, 113, 133, 0.88)';
    ctx.lineWidth = 1.7;
    ctx.stroke();
    ctx.setLineDash([]);

    // Small warning diamond in corner so the gorgeous mural shines cleanly!
    const badgeR = Math.max(6, size * 0.14);
    const bx = x + size - badgeR - 3;
    const by = y + badgeR + 3;
    ctx.beginPath();
    ctx.arc(bx, by, badgeR, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(159, 18, 57, 0.92)';
    ctx.fill();
    fillFittedText(ctx, '!', bx, by + 0.5, badgeR * 1.6, Math.max(9, badgeR * 1.35), {
      weight: 900,
      color: '#FFE4E6',
    });
  }

  // Pulsing golden target reticle when Bomb Tool is armed
  if (bombMode && (stateVal === 1 || stateVal === 2 || stateVal === 4)) {
    const pulse = 0.65 + 0.35 * Math.sin(time * 8);
    roundRectPath(ctx, px + 1, py + 1, ps - 2, ps - 2, 5);
    ctx.strokeStyle = `rgba(253, 224, 71, ${pulse})`;
    ctx.lineWidth = 2.4;
    ctx.stroke();
  }

  ctx.restore();
}

// =========================================================================
// Main Core Factory — 《一铲剥光：千层老危墙》(v6 · 2-Stage 羊了个羊 Edition)
// =========================================================================
export function createWallScraperCore({ isFeed = false } = {}) {
  const audio = createAudio();
  const juice = createJuice();

  let record = loadRecord();
  let curStageNum = 1; // 1 or 2
  let hellMapIdx = 0;
  let level = STAGE_1_LEVEL;

  // Board dimensions & parsed data
  let R = 5;
  let C = 5;
  let staticGrid = [];
  let cells = []; // 0=bare, 1=whitewash, 2=thick x2, 3=exposed fragile 'F', 4=hollow 'H'
  let totalPeelUnits = 1; // total peelable cells (counting each cell that needs clearing)
  let knifeR = 0;
  let knifeC = 0;
  let knifeAngle = 0;

  // Moves, undo stack, and 3 tactical tools (Stage 2)
  let movesLeft = 8;
  let movesUsed = 0;
  let history = [];
  let toolUndoLeft = 1;
  let toolExtraLeft = 1;
  let toolBombLeft = 1;
  let bombMode = false;

  // Phase: 'playing' | 'stage1_win' | 'stage2_win' | 'failed'
  let phase = 'playing';
  let failReason = 'out_of_moves'; // 'out_of_moves' | 'collapsed'
  let collapseCell = null;
  let purePosterMode = false;
  let totalTime = 0;
  let phaseTimer = 0;

  // Real-time animated slide state
  let slideAnim = null; // { steps: [{r,c,action,dirAngle}], idx, t, stepDur, fromR, fromC, curX, curY }
  let queuedDir = null;
  const cleatFlashes = new Map(); // "r,c" -> timer

  // Drag / Tap tracking
  let pointerDownPt = null;
  let dragConsumed = false;

  // Particles
  const curls = [];
  const sparks = [];
  const confetti = [];
  const popTexts = [];

  // Cached layout & hit rects
  let boardRect = { x: 20, y: 130, w: 350, h: 350, cellSize: 70 };
  let rectSoundBtn = null;
  let rectFullscreenBtn = null;
  let rectRestartHudBtn = null;
  let rectToolUndo = null;
  let rectToolExtra = null;
  let rectToolBomb = null;
  let rectModalPrimary = null;
  let rectModalSecondary = null;
  let rectModalPoster = null;

  // Mural image handle
  let curMuralImg = null;

  function loadLevel(stageNum, mapIdx = hellMapIdx, countAttempt = false) {
    curStageNum = stageNum;
    if (stageNum === 2) {
      hellMapIdx = ((mapIdx % STAGE_2_MAPS.length) + STAGE_2_MAPS.length) % STAGE_2_MAPS.length;
      level = STAGE_2_MAPS[hellMapIdx];
      if (countAttempt) {
        record.attempts += 1;
        saveRecord(record);
      }
    } else {
      level = STAGE_1_LEVEL;
    }

    R = level.grid.length;
    C = level.grid[0].length;
    staticGrid = [];
    cells = new Array(R * C).fill(0);
    totalPeelUnits = 0;

    for (let r = 0; r < R; r++) {
      const sRow = [];
      for (let c = 0; c < C; c++) {
        const ch = level.grid[r][c];
        if (ch === 'S') {
          knifeR = r;
          knifeC = c;
          sRow.push('.');
          cells[r * C + c] = 0;
        } else if (ch === '#' || ch === '/' || ch === '\\') {
          sRow.push(ch);
          cells[r * C + c] = 0;
        } else if (ch === '1') {
          sRow.push('.');
          cells[r * C + c] = 1;
          totalPeelUnits += 1;
        } else if (ch === '2') {
          sRow.push('.');
          cells[r * C + c] = 2;
          totalPeelUnits += 1;
        } else if (ch === 'H') {
          sRow.push('.');
          cells[r * C + c] = 4;
          totalPeelUnits += 1;
        } else {
          sRow.push('.');
          cells[r * C + c] = 0;
        }
      }
      staticGrid.push(sRow);
    }

    knifeAngle = curStageNum === 1 ? Math.PI : 0;
    movesLeft = level.budget;
    movesUsed = 0;
    history = [];
    toolUndoLeft = curStageNum === 2 ? 1 : 0;
    toolExtraLeft = curStageNum === 2 ? 1 : 0;
    toolBombLeft = curStageNum === 2 ? 1 : 0;
    bombMode = false;
    phase = 'playing';
    failReason = 'out_of_moves';
    collapseCell = null;
    purePosterMode = false;
    phaseTimer = 0;
    slideAnim = null;
    queuedDir = null;
    cleatFlashes.clear();
    curls.length = 0;
    sparks.length = 0;
    confetti.length = 0;
    popTexts.length = 0;

    curMuralImg = loadMural(level.muralImg);
    // Preload Stage 2 primary dragon mural in background during Stage 1!
    if (curStageNum === 1) loadMural(STAGE_2_MAPS[0].muralImg);
  }

  function countRemainingTiles() {
    let rem = 0;
    for (let i = 0; i < cells.length; i++) {
      const v = cells[i];
      if (v === 1 || v === 2 || v === 4) rem++;
    }
    return rem;
  }

  function getClearedPct() {
    const rem = countRemainingTiles();
    return Math.round(((totalPeelUnits - rem) / Math.max(1, totalPeelUnits)) * 100);
  }

  function traceMove(r, c, dirKey) {
    const { dr: initDr, dc: initDc } = DIR_MAP[dirKey];
    let cr = r;
    let cc = c;
    let dr = initDr;
    let dc = initDc;
    const steps = [];
    const seenBounce = new Set();
    let guard = 0;

    while (guard < 60) {
      const nr = cr + dr;
      const nc = cc + dc;
      if (nr < 0 || nr >= R || nc < 0 || nc >= C) break;
      const st = staticGrid[nr][nc];
      if (st === '#') break;
      cr = nr;
      cc = nc;
      guard++;

      const angle = Math.atan2(dc, -dr); // blade faces travel direction
      if (st === '/' || st === '\\') {
        const key = `${cr},${cc},${dr},${dc}`;
        if (seenBounce.has(key)) return null;
        seenBounce.add(key);
        const [ndr, ndc] = bounceDir(st, dr, dc);
        steps.push({ r: cr, c: cc, kind: 'bounce', cleat: st, angle, nextAngle: Math.atan2(ndc, -ndr) });
        dr = ndr;
        dc = ndc;
        continue;
      }

      const idx = cr * C + cc;
      const v = cells[idx];
      if (v === 3) {
        // Collapses exposed fragile hollow tile!
        steps.push({ r: cr, c: cc, kind: 'collapse', angle });
        return { steps, collapsed: true, endR: cr, endC: cc };
      }
      steps.push({ r: cr, c: cc, kind: 'cell', angle });
    }

    if (steps.length === 0) return null;
    if (staticGrid[cr][cc] === '/' || staticGrid[cr][cc] === '\\') return null;
    return { steps, collapsed: false, endR: cr, endC: cc };
  }

  function getValidDirections() {
    const out = {};
    for (const k of ['U', 'D', 'L', 'R']) {
      const tr = traceMove(knifeR, knifeC, k);
      out[k] = tr ? { ok: true, willCollapse: tr.collapsed } : { ok: false, willCollapse: false };
    }
    return out;
  }

  function spawnPlasterBurst(r, c, colorTop, colorBot, count = 7) {
    const cx = boardRect.x + (c + 0.5) * boardRect.cellSize;
    const cy = boardRect.y + (r + 0.5) * boardRect.cellSize;
    for (let i = 0; i < count; i++) {
      if (curls.length > 90) curls.shift();
      const ang = Math.random() * Math.PI * 2;
      const spd = 55 + Math.random() * 115;
      curls.push({
        x: cx + (Math.random() - 0.5) * 14,
        y: cy + (Math.random() - 0.5) * 14,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 60,
        w: 6 + Math.random() * 9,
        h: 4 + Math.random() * 5,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 14,
        color: i % 2 === 0 ? colorTop : colorBot,
        life: 0.42 + Math.random() * 0.30,
        maxLife: 0.72,
      });
    }
  }

  function spawnSparks(r, c, color = '#FDE047', count = 12) {
    const cx = boardRect.x + (c + 0.5) * boardRect.cellSize;
    const cy = boardRect.y + (r + 0.5) * boardRect.cellSize;
    for (let i = 0; i < count; i++) {
      if (sparks.length > 80) sparks.shift();
      const ang = Math.random() * Math.PI * 2;
      const spd = 90 + Math.random() * 190;
      sparks.push({
        x: cx,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 35,
        r: 2.2 + Math.random() * 3.5,
        color: i % 3 === 0 ? '#FFFFFF' : color,
        life: 0.28 + Math.random() * 0.24,
        maxLife: 0.52,
      });
    }
  }

  function spawnConfetti(count = 72) {
    const cols = ['#FDE047', '#F59E0B', '#34D399', '#38BDF8', '#FB7185', '#FFFFFF'];
    for (let i = 0; i < count; i++) {
      const ang = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.6;
      const spd = 210 + Math.random() * 310;
      confetti.push({
        x: boardRect.x + boardRect.w * (0.2 + Math.random() * 0.6),
        y: boardRect.y + boardRect.h * 0.35,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 80,
        w: 6 + Math.random() * 6,
        h: 3.5 + Math.random() * 4,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 12,
        color: cols[i % cols.length],
        life: 1.0 + Math.random() * 0.8,
      });
    }
  }

  function spawnPop(x, y, text, color = '#FDE047', size = 18) {
    popTexts.push({ x, y, vy: -26, text, color, size, life: 0.95, maxLife: 0.95 });
  }

  function pushHistorySnapshot() {
    history.push({
      cells: cells.slice(),
      knifeR,
      knifeC,
      knifeAngle,
      movesLeft,
      movesUsed,
    });
    if (history.length > 30) history.shift();
  }

  function startMove(dirKey) {
    if (phase !== 'playing') return false;
    if (bombMode) {
      bombMode = false;
      return false;
    }
    if (slideAnim) {
      queuedDir = dirKey;
      return true;
    }
    const tr = traceMove(knifeR, knifeC, dirKey);
    if (!tr) {
      audio.playThud();
      juice.addShake(3.5);
      return false;
    }
    pushHistorySnapshot();
    movesLeft = Math.max(0, movesLeft - 1);
    movesUsed += 1;
    slideAnim = {
      steps: tr.steps,
      idx: 0,
      t: 0,
      stepDur: 0.044,
      fromR: knifeR,
      fromC: knifeC,
      curR: knifeR,
      curC: knifeC,
      peelCountInStroke: 0,
      bounced: false,
    };
    knifeAngle = tr.steps[0].angle;
    return true;
  }

  function finishMoveCheck(collapsed, colR, colC) {
    slideAnim = null;
    if (collapsed) {
      queuedDir = null;
      collapseCell = { r: colR, c: colC };
      failReason = 'collapsed';
      phase = 'failed';
      phaseTimer = 0;
      const pct = getClearedPct();
      if (curStageNum === 2 && pct > record.bestStage2Pct) {
        record.bestStage2Pct = pct;
        saveRecord(record);
      }
      audio.playCollapse();
      juice.addShake(16);
      spawnPlasterBurst(colR, colC, '#FB7185', '#7F1D1D', 18);
      spawnSparks(colR, colC, '#FB7185', 16);
      return;
    }

    const rem = countRemainingTiles();
    if (rem === 0) {
      queuedDir = null;
      phaseTimer = 0;
      if (curStageNum === 1) {
        phase = 'stage1_win';
        record.stage1Cleared = true;
        saveRecord(record);
        audio.playWin(false);
        juice.addShake(10);
        spawnConfetti(64);
      } else {
        phase = 'stage2_win';
        record.bestStage2Pct = 100;
        if (!record.clearedHellIds.includes(level.id)) {
          record.clearedHellIds.push(level.id);
        }
        saveRecord(record);
        audio.playWin(true);
        juice.addShake(14);
        spawnConfetti(105);
      }
      return;
    }

    // Check out of scrapes!
    if (movesLeft <= 0) {
      queuedDir = null;
      failReason = 'out_of_moves';
      phase = 'failed';
      phaseTimer = 0;
      const pct = getClearedPct();
      if (curStageNum === 2 && pct > record.bestStage2Pct) {
        record.bestStage2Pct = pct;
        saveRecord(record);
      }
      audio.playFailOut();
      juice.addShake(9);
      return;
    }

    // Execute queued next tap smoothly!
    if (queuedDir) {
      const next = queuedDir;
      queuedDir = null;
      startMove(next);
    }
  }

  function applyStepEffect(step, anim) {
    knifeR = step.r;
    knifeC = step.c;
    if (step.kind === 'bounce') {
      anim.bounced = true;
      knifeAngle = step.nextAngle;
      cleatFlashes.set(`${step.r},${step.c}`, 0.35);
      audio.playRicochet();
      juice.addShake(5.5);
      spawnSparks(step.r, step.c, '#FDE047', 12);
      return false;
    }
    if (step.kind === 'collapse') {
      return true;
    }
    const idx = step.r * C + step.c;
    const v = cells[idx];
    if (v === 2) {
      cells[idx] = 1;
      anim.peelCountInStroke += 1;
      audio.playPeelStep(anim.peelCountInStroke, true);
      spawnPlasterBurst(step.r, step.c, '#7AA38B', '#446A54', 7);
      juice.addShake(2.2);
    } else if (v === 1) {
      cells[idx] = 0;
      anim.peelCountInStroke += 1;
      audio.playPeelStep(anim.peelCountInStroke, false);
      spawnPlasterBurst(step.r, step.c, '#EAE2CF', '#BFA882', 6);
      juice.addShake(1.6);
    } else if (v === 4) {
      cells[idx] = 3; // exposed fragile!
      anim.peelCountInStroke += 1;
      audio.playPeelStep(anim.peelCountInStroke, false);
      spawnPlasterBurst(step.r, step.c, '#E6B8A2', '#B91C1C', 7);
      juice.addShake(2.8);
    }
    return false;
  }

  // ---------- Stage 2 Tactical Tools ----------
  function useUndoTool() {
    if (phase !== 'playing' || slideAnim || toolUndoLeft <= 0 || history.length === 0) return;
    const snap = history.pop();
    cells = snap.cells;
    knifeR = snap.knifeR;
    knifeC = snap.knifeC;
    knifeAngle = snap.knifeAngle;
    movesLeft = snap.movesLeft;
    movesUsed = snap.movesUsed;
    toolUndoLeft -= 1;
    bombMode = false;
    audio.playTool();
    spawnPop(boardRect.x + boardRect.w * 0.5, boardRect.y + 42, '↩️ 已撤回上一铲！', '#67E8F9', 17);
  }

  function useExtraMovesTool() {
    if (phase !== 'playing' || slideAnim || toolExtraLeft <= 0) return;
    movesLeft += 2;
    toolExtraLeft -= 1;
    bombMode = false;
    audio.playTool();
    juice.addShake(4);
    spawnPop(boardRect.x + boardRect.w * 0.5, boardRect.y + 42, '🔨 续命成功！剩余 +2 铲！', '#FDE047', 17.5);
  }

  function toggleBombTool() {
    if (phase !== 'playing' || slideAnim || toolBombLeft <= 0) return;
    bombMode = !bombMode;
    audio.playTool();
  }

  function triggerBombOnCell(r, c) {
    const idx = r * C + c;
    const v = cells[idx];
    if (v !== 1 && v !== 2 && v !== 4) return false;
    pushHistorySnapshot();
    cells[idx] = 0; // blasts any plaster (even x2 or fragile H) straight to clean bare mural!
    toolBombLeft -= 1;
    bombMode = false;
    audio.playRicochet();
    juice.addShake(8);
    spawnPlasterBurst(r, c, '#FDE047', '#D97706', 14);
    spawnSparks(r, c, '#FDE047', 14);
    if (countRemainingTiles() === 0) {
      finishMoveCheck(false, r, c);
    }
    return true;
  }

  // ---------- Deterministic QA Verification Hook ----------
  if (typeof window !== 'undefined') {
    window.__WALL_SCRAPER_TEST__ = {
      getState: () => ({
        phase,
        stageNum: curStageNum,
        levelId: level.id,
        hellMapIdx,
        movesLeft,
        movesUsed,
        remainingTiles: countRemainingTiles(),
        clearedPct: getClearedPct(),
        knifeR,
        knifeC,
        failReason,
        bombMode,
        tools: { undo: toolUndoLeft, extra: toolExtraLeft, bomb: toolBombLeft },
        bfsSolution: level.bfsSolution,
        isFeed,
        purePosterMode,
        boardRect,
      }),
      waitMuralReady() {
        return new Promise((resolve) => {
          loadMural(level.muralImg, (img) => {
            curMuralImg = img;
            resolve(true);
          });
        });
      },
      // Instant move execution (for deterministic BFS playback tests)
      playMoveInstant(dirKey) {
        if (!startMove(dirKey)) return false;
        while (slideAnim) {
          const step = slideAnim.steps[slideAnim.idx];
          const col = applyStepEffect(step, slideAnim);
          if (col) {
            finishMoveCheck(true, step.r, step.c);
            return true;
          }
          slideAnim.idx += 1;
          if (slideAnim.idx >= slideAnim.steps.length) {
            finishMoveCheck(false, step.r, step.c);
          }
        }
        return true;
      },
      playSequenceInstant(seq) {
        for (const ch of seq) {
          if (phase !== 'playing') break;
          this.playMoveInstant(ch);
        }
        return this.getState();
      },
      goStage(num, mapIdx = 0) {
        loadLevel(num, mapIdx, false);
      },
      useTool(name) {
        if (name === 'undo') useUndoTool();
        else if (name === 'extra') useExtraMovesTool();
        else if (name === 'bomb') toggleBombTool();
      },
      togglePurePoster() {
        if (phase === 'failed' || phase === 'stage2_win') purePosterMode = !purePosterMode;
      },
    };
  }

  // Always start on Stage 1 on fresh session (or jump straight to Stage 2 if retrying Stage 2!)
  loadLevel(1, 0, false);

  return {
    isPlayable() {
      return true;
    },
    activate() {
      loadMural(level.muralImg);
      loadMural(STAGE_2_MAPS[0].muralImg);
    },
    deactivate() {
      pointerDownPt = null;
    },
    pause() {
      pointerDownPt = null;
    },
    restart() {
      loadLevel(curStageNum, hellMapIdx, curStageNum === 2);
    },
    destroy() {
      pointerDownPt = null;
    },

    update(dtRaw) {
      const dt = Math.min(dtRaw, 0.05);
      totalTime += dt;
      juice.update(dt);
      if (phase !== 'playing') phaseTimer += dt;

      // Update brass cleat flash timers
      for (const [k, v] of cleatFlashes.entries()) {
        const nv = v - dt;
        if (nv <= 0) cleatFlashes.delete(k);
        else cleatFlashes.set(k, nv);
      }

      // Advance high-speed sliding putty knife!
      if (slideAnim && phase === 'playing') {
        slideAnim.t += dt;
        while (slideAnim && slideAnim.t >= slideAnim.stepDur) {
          slideAnim.t -= slideAnim.stepDur;
          const step = slideAnim.steps[slideAnim.idx];
          slideAnim.fromR = knifeR;
          slideAnim.fromC = knifeC;
          const col = applyStepEffect(step, slideAnim);
          if (col) {
            finishMoveCheck(true, step.r, step.c);
            break;
          }
          slideAnim.idx += 1;
          if (slideAnim.idx >= slideAnim.steps.length) {
            if (!slideAnim.bounced) audio.playThud();
            finishMoveCheck(false, step.r, step.c);
            break;
          }
        }
        if (slideAnim) {
          const nextStep = slideAnim.steps[slideAnim.idx];
          const p = clamp(slideAnim.t / slideAnim.stepDur, 0, 1);
          slideAnim.curR = knifeR + (nextStep.r - knifeR) * p;
          slideAnim.curC = knifeC + (nextStep.c - knifeC) * p;
        }
      }

      // Update particles
      for (let i = curls.length - 1; i >= 0; i--) {
        const p = curls[i];
        p.life -= dt;
        if (p.life <= 0) {
          curls.splice(i, 1);
          continue;
        }
        p.vy += 420 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vrot * dt;
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const p = sparks[i];
        p.life -= dt;
        if (p.life <= 0) {
          sparks.splice(i, 1);
          continue;
        }
        p.vy += 260 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
      for (let i = confetti.length - 1; i >= 0; i--) {
        const p = confetti[i];
        p.life -= dt;
        if (p.life <= 0) {
          confetti.splice(i, 1);
          continue;
        }
        p.vy += 380 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vrot * dt;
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
    },

    pointer(type, pt, bridge) {
      if (!pt) return;

      if (type === 'pointerdown') {
        if (rectSoundBtn && hitRect(pt, rectSoundBtn)) {
          audio.toggleMute();
          return;
        }
        if (isFeed && rectFullscreenBtn && hitRect(pt, rectFullscreenBtn)) {
          if (bridge && bridge.enterDetail) bridge.enterDetail();
          return;
        }
        if (phase === 'playing' && rectRestartHudBtn && hitRect(pt, rectRestartHudBtn)) {
          loadLevel(curStageNum, hellMapIdx, curStageNum === 2);
          return;
        }

        // Modal overlays (Stage 1 Clear / Stage 2 Win / Stage 2 Fail)
        if (phase !== 'playing') {
          if (purePosterMode) {
            purePosterMode = false;
            return;
          }
          if (rectModalPrimary && hitRect(pt, rectModalPrimary)) {
            if (phase === 'stage1_win') {
              loadLevel(2, 0, true);
            } else if (phase === 'stage2_win') {
              loadLevel(2, hellMapIdx + 1, true);
            } else {
              // Retry same stage directly (never forces Stage 1 replay!)
              loadLevel(curStageNum, hellMapIdx, curStageNum === 2);
            }
            return;
          }
          if (rectModalSecondary && hitRect(pt, rectModalSecondary)) {
            if (phase === 'failed' && curStageNum === 2) {
              loadLevel(2, hellMapIdx + 1, true);
            } else {
              loadLevel(1, 0, false);
            }
            return;
          }
          if (rectModalPoster && hitRect(pt, rectModalPoster)) {
            purePosterMode = true;
            return;
          }
          return;
        }

        // Stage 2 tactical tool bar
        if (rectToolUndo && hitRect(pt, rectToolUndo)) {
          useUndoTool();
          return;
        }
        if (rectToolExtra && hitRect(pt, rectToolExtra)) {
          useExtraMovesTool();
          return;
        }
        if (rectToolBomb && hitRect(pt, rectToolBomb)) {
          toggleBombTool();
          return;
        }

        // Inside wall board
        if (
          pt.x >= boardRect.x - 8 &&
          pt.x <= boardRect.x + boardRect.w + 8 &&
          pt.y >= boardRect.y - 8 &&
          pt.y <= boardRect.y + boardRect.h + 8
        ) {
          if (bombMode) {
            const c = clamp(Math.floor((pt.x - boardRect.x) / boardRect.cellSize), 0, C - 1);
            const r = clamp(Math.floor((pt.y - boardRect.y) / boardRect.cellSize), 0, R - 1);
            triggerBombOnCell(r, c);
            return;
          }
          pointerDownPt = { x: pt.x, y: pt.y };
          dragConsumed = false;
        }
      } else if (type === 'pointermove') {
        if (!pointerDownPt || dragConsumed || phase !== 'playing') return;
        const dx = pt.x - pointerDownPt.x;
        const dy = pt.y - pointerDownPt.y;
        const dist = Math.hypot(dx, dy);
        if (dist >= 18) {
          // In Feed mode, allow gentle vertical scroll if swipe started far outside or strongly vertical?
          // Inside the wall board, players expect swiping up/down/left/right to shoot the knife immediately!
          dragConsumed = true;
          if (Math.abs(dx) >= Math.abs(dy)) {
            startMove(dx > 0 ? 'R' : 'L');
          } else {
            startMove(dy > 0 ? 'D' : 'U');
          }
        }
      } else if (type === 'pointerup' || type === 'pointercancel') {
        // Effortless 1-TAP DIRECTIONAL CONTROL ("点哪往哪铲" — zero drag needed, zero Feed conflict!)
        if (pointerDownPt && !dragConsumed && phase === 'playing') {
          const kcx = boardRect.x + (knifeC + 0.5) * boardRect.cellSize;
          const kcy = boardRect.y + (knifeR + 0.5) * boardRect.cellSize;
          const dx = pt.x - kcx;
          const dy = pt.y - kcy;
          if (Math.hypot(dx, dy) >= boardRect.cellSize * 0.28) {
            if (Math.abs(dx) >= Math.abs(dy)) {
              startMove(dx > 0 ? 'R' : 'L');
            } else {
              startMove(dy > 0 ? 'D' : 'U');
            }
          }
        }
        pointerDownPt = null;
        dragConsumed = false;
      }
    },

    draw(ctx, w, h, safe, bridge) {
      setCtxLogicalSize(ctx, w, h);
      drawCachedBg(ctx, w, h, '#1C1612', '#0D0A08', '#15100D');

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

      const hudY = safeTop + 2;
      const hudH = 92;
      const dockH = curStageNum === 2 ? 96 : 56;
      const wallTopLimit = hudY + hudH + 12;
      const wallBotLimit = safeBot - dockH - 12;
      const availH = Math.max(180, wallBotLimit - wallTopLimit);
      const availW = Math.max(180, contentW - 14);

      const cellSize = Math.floor(Math.min(availW / C, availH / R));
      const bw = cellSize * C;
      const bh = cellSize * R;
      const bx = Math.round(contentCx - bw * 0.5);
      const by = Math.round(wallTopLimit + (availH - bh) * 0.5);
      boardRect = { x: bx, y: by, w: bw, h: bh, cellSize };

      // 1. Top HUD
      this.drawHud(ctx, contentX, hudY, contentW, hudH);

      // 2. Physical Wall Frame + Revealed Hidden Masterpiece Mural + Layered Plaster Tiles!
      ctx.save();
      juice.applyShake(ctx, w, h);

      const framePad = 8;
      roundRectPath(ctx, bx - framePad, by - framePad, bw + framePad * 2, bh + framePad * 2, 18);
      ctx.fillStyle = '#2A1F18';
      ctx.fill();
      ctx.strokeStyle =
        phase === 'stage2_win' || phase === 'stage1_win'
          ? '#FDE047'
          : phase === 'failed'
            ? '#FB7185'
            : bombMode
              ? '#FDE047'
              : curStageNum === 2
                ? 'rgba(251, 113, 133, 0.56)'
                : 'rgba(110, 231, 183, 0.52)';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // Clip interior wall
      ctx.save();
      roundRectPath(ctx, bx, by, bw, bh, 11);
      ctx.clip();

      // Layer 0: Gorgeous Full-Wall Hidden Masterpiece Mural underneath!
      if (curMuralImg && curMuralImg.complete && curMuralImg.naturalWidth > 0) {
        const iw = curMuralImg.naturalWidth;
        const ih = curMuralImg.naturalHeight;
        const sr = iw / ih;
        const tr = bw / bh;
        let sx = 0,
          sy = 0,
          sw = iw,
          sh = ih;
        if (sr > tr) {
          sw = ih * tr;
          sx = (iw - sw) * 0.5;
        } else {
          sh = iw / tr;
          sy = (ih - sh) * 0.5;
        }
        ctx.drawImage(curMuralImg, sx, sy, sw, sh, bx, by, bw, bh);
      } else {
        const rg = ctx.createLinearGradient(bx, by, bx, by + bh);
        rg.addColorStop(0, '#451A03');
        rg.addColorStop(1, '#1C0D06');
        ctx.fillStyle = rg;
        ctx.fillRect(bx, by, bw, bh);
      }

      // Subtle dark inner vignette along unscraped tile borders so exposed mural pops with 3D depth!
      for (let r = 0; r < R; r++) {
        for (let c = 0; c < C; c++) {
          const tx = bx + c * cellSize;
          const ty = by + r * cellSize;
          const st = staticGrid[r][c];
          if (st === '#') {
            drawVintageBumper(ctx, tx, ty, cellSize, r * 7 + c * 3);
            continue;
          }
          if (st === '/' || st === '\\') {
            const flash = cleatFlashes.get(`${r},${c}`) || 0;
            drawBrassCleat(ctx, tx, ty, cellSize, st, flash);
            continue;
          }
          const v = cells[r * C + c];
          if (v !== 0) {
            drawPlasterCell(ctx, tx, ty, cellSize, v, r, c, bombMode, totalTime);
          } else {
            // Subtle crisp reveal grid shimmer so cleared cells feel cleanly scraped
            ctx.strokeStyle = 'rgba(255, 248, 220, 0.08)';
            ctx.lineWidth = 0.8;
            ctx.strokeRect(tx + 0.5, ty + 0.5, cellSize - 1, cellSize - 1);
          }
        }
      }

      // Highlight collapsed hollow tile dramatically on collapse fail
      if (phase === 'failed' && failReason === 'collapsed' && collapseCell) {
        const cx = bx + (collapseCell.c + 0.5) * cellSize;
        const cy = by + (collapseCell.r + 0.5) * cellSize;
        ctx.fillStyle = 'rgba(136, 19, 55, 0.72)';
        ctx.beginPath();
        ctx.arc(cx, cy, cellSize * 0.48, 0, Math.PI * 2);
        ctx.fill();
        fillFittedText(ctx, '塌方!', cx, cy, cellSize * 0.82, 14, { weight: 900, color: '#FFE4E6' });
      }

      // Valid direction glowing chevrons around knife (zero-text affordance for 1-tap play!)
      if (phase === 'playing' && !slideAnim && !bombMode) {
        const valid = getValidDirections();
        const kcx = bx + (knifeC + 0.5) * cellSize;
        const kcy = by + (knifeR + 0.5) * cellSize;
        const bob = Math.sin(totalTime * 6.5) * 3;
        const arrows = [
          { k: 'U', dx: 0, dy: -1, rot: 0 },
          { k: 'D', dx: 0, dy: 1, rot: Math.PI },
          { k: 'L', dx: -1, dy: 0, rot: -Math.PI * 0.5 },
          { k: 'R', dx: 1, dy: 0, rot: Math.PI * 0.5 },
        ];
        for (const a of arrows) {
          if (!valid[a.k].ok) continue;
          const ax = kcx + a.dx * (cellSize * 0.64 + bob);
          const ay = kcy + a.dy * (cellSize * 0.64 + bob);
          ctx.save();
          ctx.translate(ax, ay);
          ctx.rotate(a.rot);
          ctx.beginPath();
          ctx.moveTo(0, -7);
          ctx.lineTo(7, 5);
          ctx.lineTo(-7, 5);
          ctx.closePath();
          ctx.fillStyle = valid[a.k].willCollapse ? 'rgba(251, 113, 133, 0.88)' : 'rgba(253, 224, 71, 0.94)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(15, 10, 6, 0.85)';
          ctx.lineWidth = 1.6;
          ctx.stroke();
          ctx.restore();
        }
      }

      // Draw Steel Putty Knife right on the board (hide cleanly on full win so mural shines!)
      if (phase === 'playing' || phase === 'failed') {
        const drawR = slideAnim ? slideAnim.curR : knifeR;
        const drawC = slideAnim ? slideAnim.curC : knifeC;
        const kx = bx + (drawC + 0.5) * cellSize;
        const ky = by + (drawR + 0.5) * cellSize;

        // Subtle glowing ring beneath knife so player NEVER loses sight of it!
        ctx.beginPath();
        ctx.arc(kx, ky, cellSize * 0.40, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(12, 10, 8, 0.46)';
        ctx.fill();
        ctx.strokeStyle = '#FDE047';
        ctx.lineWidth = 2;
        ctx.stroke();

        drawPuttyKnifeIcon(ctx, kx, ky, cellSize * 0.88, knifeAngle, !slideAnim);
      }

      ctx.restore(); // end wall clip
      ctx.restore(); // end shake

      // Particles & floating texts
      for (let i = 0; i < curls.length; i++) {
        const p = curls[i];
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        ctx.fillStyle = p.color;
        roundRectPath(ctx, -p.w * 0.5, -p.h * 0.5, p.w, p.h, 2.5);
        ctx.fill();
        ctx.restore();
      }
      for (let i = 0; i < sparks.length; i++) {
        const p = sparks[i];
        ctx.save();
        ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      for (let i = 0; i < confetti.length; i++) {
        const p = confetti[i];
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = clamp(p.life, 0, 1);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w * 0.5, -p.h * 0.5, p.w, p.h);
        ctx.restore();
      }
      for (let i = 0; i < popTexts.length; i++) {
        const p = popTexts[i];
        ctx.save();
        ctx.globalAlpha = clamp((p.life / p.maxLife) * 2.1, 0, 1);
        fillFittedText(ctx, p.text, p.x, p.y, contentW - 12, p.size, {
          weight: 900,
          color: p.color,
          strokeColor: 'rgba(10, 8, 6, 0.94)',
          strokeWidth: 4.5,
        });
        ctx.restore();
      }

      // 3. Bottom Dock (Stage 1 clean hint / Stage 2 compact legend + 3 iconic lifelines!)
      rectToolUndo = null;
      rectToolExtra = null;
      rectToolBomb = null;

      if (phase === 'playing') {
        if (curStageNum === 1) {
          fillFittedText(
            ctx,
            '点铁铲上下左右方向（或轻划）一铲滑到底，撞铜楔自动 90° 拐弯！',
            contentCx,
            safeBot - 34,
            contentW - 4,
            12,
            { weight: 800, color: '#6EE7B7' },
          );
          fillFittedText(
            ctx,
            '×2 厚灰刮两次 · 脆墙仅限滑过一次 · 剥光墙灰揭开藏宝壁画！',
            contentCx,
            safeBot - 14,
            contentW - 4,
            11,
            { weight: 700, color: '#D6D3D1' },
          );
        } else {
          // Ultra-clean 1-line icon legend above the 3 tactical tools
          const legText = bombMode
            ? '💥 爆破模式已就绪 · 点击任意残灰块直接炸碎！（再点按钮取消）'
            : '绿砖×2刮两次 · 脆墙仅限过1次 · 铜楔90°拐弯 · 点方向或轻划即铲';
          fillFittedText(ctx, legText, contentCx, safeBot - 76, contentW - 4, 11.2, {
            weight: 800,
            color: bombMode ? '#FDE047' : '#D6D3D1',
          });

          const gap = 8;
          const btnH = 48;
          const btnY = safeBot - btnH - 8;
          const bw3 = Math.floor((contentW - gap * 2) / 3);

          rectToolUndo = { x: contentX, y: btnY, w: bw3, h: btnH };
          rectToolExtra = { x: contentX + bw3 + gap, y: btnY, w: bw3, h: btnH };
          rectToolBomb = { x: contentX + (bw3 + gap) * 2, y: btnY, w: contentW - (bw3 + gap) * 2, h: btnH };

          const canUndo = toolUndoLeft > 0 && history.length > 0;
          drawPillButton(ctx, rectToolUndo, `↩️ 撤回 (${toolUndoLeft})`, {
            bg: canUndo ? '#1E3A5F' : '#262220',
            bgBottom: canUndo ? '#0F1F36' : '#171412',
            text: canUndo ? '#E0F2FE' : '#78716C',
            border: canUndo ? 'rgba(56, 189, 248, 0.65)' : 'rgba(120, 113, 108, 0.30)',
            fontSize: 13.2,
            radius: 24,
          });

          const canExtra = toolExtraLeft > 0;
          drawPillButton(ctx, rectToolExtra, `🔨 +2铲 (${toolExtraLeft})`, {
            bg: canExtra ? '#92400E' : '#262220',
            bgBottom: canExtra ? '#451A03' : '#171412',
            text: canExtra ? '#FEF3C7' : '#78716C',
            border: canExtra ? 'rgba(253, 224, 71, 0.65)' : 'rgba(120, 113, 108, 0.30)',
            fontSize: 13.2,
            radius: 24,
          });

          const canBomb = toolBombLeft > 0;
          drawPillButton(ctx, rectToolBomb, bombMode ? '取消爆破' : `💥 炸1块 (${toolBombLeft})`, {
            bg: bombMode ? '#DC2626' : canBomb ? '#7F1D1D' : '#262220',
            bgBottom: bombMode ? '#991B1B' : canBomb ? '#450A0A' : '#171412',
            text: canBomb || bombMode ? '#FFE4E6' : '#78716C',
            border: bombMode ? '#FDE047' : canBomb ? 'rgba(251, 113, 133, 0.72)' : 'rgba(120, 113, 108, 0.30)',
            fontSize: 13.2,
            radius: 24,
            shimmer: bombMode ? totalTime : null,
          });
        }
      }

      // 4. Viral 羊了个羊 Modals (Stage 1 Clear / Stage 2 Fail / Stage 2 Clear)
      rectModalPrimary = null;
      rectModalSecondary = null;
      rectModalPoster = null;
      const modalDelay = phase === 'failed' ? 0.55 : 1.05;
      if (phase !== 'playing' && phaseTimer >= modalDelay) {
        this.drawResultModal(ctx, w, h, safe);
      }
    },

    drawHud(ctx, x, y, w, h) {
      ctx.save();
      roundRectPath(ctx, x, y, w, h, 18);
      ctx.fillStyle = 'rgba(22, 17, 14, 0.92)';
      ctx.fill();
      ctx.strokeStyle = curStageNum === 2 ? 'rgba(251, 113, 133, 0.48)' : 'rgba(52, 211, 153, 0.46)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      const r1Y = y + 22;
      const btnSz = 26;
      rectSoundBtn = { x: x + w - btnSz - 10, y: r1Y - btnSz * 0.5, w: btnSz, h: btnSz };
      roundRectPath(ctx, rectSoundBtn.x, rectSoundBtn.y, btnSz, btnSz, 13);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(212, 175, 55, 0.36)';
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
        ctx.fillStyle = 'rgba(217, 119, 6, 0.24)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.50)';
        ctx.lineWidth = 1;
        ctx.stroke();
        fillFittedText(ctx, '全屏', rectFullscreenBtn.x + fsW * 0.5, r1Y + 0.5, fsW - 8, 11.2, {
          weight: 800,
          color: '#FEF08A',
        });
        rightEdge = rectFullscreenBtn.x - 6;
      } else {
        rectFullscreenBtn = null;
      }

      // Instant 1-tap restart button in HUD
      const rw = 42;
      rectRestartHudBtn = { x: rightEdge - rw, y: r1Y - 12, w: rw, h: 24 };
      roundRectPath(ctx, rectRestartHudBtn.x, rectRestartHudBtn.y, rw, 24, 12);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(212, 175, 55, 0.36)';
      ctx.lineWidth = 1;
      ctx.stroke();
      fillFittedText(ctx, '重铲', rectRestartHudBtn.x + rw * 0.5, r1Y + 0.5, rw - 8, 11.2, {
        weight: 800,
        color: '#E7E5E4',
      });
      rightEdge = rectRestartHudBtn.x - 6;

      // Stage Badge (flush-left!)
      const badgeTxt =
        curStageNum === 1 ? '第 1/2 关 · 热身白墙' : `第 2/2 关 · 通关率 ${level.clearRateText}`;
      const availBadgeW = Math.max(110, rightEdge - (x + 12));
      const badgeMaxW = Math.min(170, availBadgeW);
      drawBadge(ctx, x + 10 + badgeMaxW * 0.5, r1Y, badgeTxt, {
        bg: curStageNum === 1 ? 'rgba(16, 185, 129, 0.20)' : 'rgba(244, 63, 94, 0.28)',
        color: curStageNum === 1 ? '#6EE7B7' : '#FDA4AF',
        border: curStageNum === 1 ? 'rgba(52, 211, 153, 0.48)' : 'rgba(251, 113, 133, 0.58)',
        fontSize: 11.2,
        h: 24,
        padX: 10,
        maxWidth: badgeMaxW,
      });

      // Row 2: Live Peel Progress % + Remaining Scrapes!
      const r2Y = y + 58;
      const pct = getClearedPct();
      const rem = countRemainingTiles();

      // Left: Big crisp remaining scrapes counter
      const lowMoves = movesLeft <= 3 && phase === 'playing';
      const movesCol = lowMoves ? '#FB7185' : '#FDE047';
      fillFittedText(ctx, `剩 ${movesLeft} 铲`, x + 12, r2Y, Math.max(82, w * 0.36), 27, {
        weight: 900,
        color: movesCol,
        align: 'left',
      });

      // Right: Peel progress bar + exact remaining tile count
      const barW = Math.max(110, w * 0.52);
      const barX = x + w - barW - 12;
      fillFittedText(
        ctx,
        rem === 0 ? '已剥离 100% · 全清！' : `已剥离 ${pct}% · 仅剩 ${rem} 块`,
        x + w - 12,
        r2Y - 10,
        barW,
        12,
        { weight: 900, color: pct >= 85 ? '#FDE047' : '#E7E5E4', align: 'right' },
      );

      roundRectPath(ctx, barX, r2Y + 4, barW, 10, 5);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
      ctx.fill();
      if (pct > 0) {
        roundRectPath(ctx, barX, r2Y + 4, Math.max(10, (barW * pct) / 100), 10, 5);
        const pg = ctx.createLinearGradient(barX, 0, barX + barW, 0);
        pg.addColorStop(0, curStageNum === 1 ? '#34D399' : '#F59E0B');
        pg.addColorStop(1, '#FDE047');
        ctx.fillStyle = pg;
        ctx.fill();
      }

      ctx.restore();
    },

    drawResultModal(ctx, w, h, safe) {
      ctx.save();
      ctx.fillStyle = 'rgba(8, 6, 5, 0.84)';
      ctx.fillRect(0, 0, w, h);

      const safeTop = Math.max(16, safe ? safe.top : 18);
      const safeBot = Math.min(h - 16, safe ? safe.bottom : h - 18);
      const availH = safeBot - safeTop;
      const cardW = Math.min(w - 30, 344);
      const isS1 = phase === 'stage1_win';
      const isS2Win = phase === 'stage2_win';
      const cardH = Math.min(availH - 12, isS1 ? 392 : purePosterMode ? 356 : 412);
      const cardX = (w - cardW) * 0.5;
      const cardY = safeTop + (availH - cardH) * 0.5;
      const cx = cardX + cardW * 0.5;

      const accent = isS1 ? '#34D399' : isS2Win ? '#FDE047' : '#FB7185';
      roundRectPath(ctx, cardX, cardY, cardW, cardH, 24);
      const cg = ctx.createLinearGradient(cardX, cardY, cardX, cardY + cardH);
      cg.addColorStop(0, '#231C17');
      cg.addColorStop(0.55, '#15100D');
      cg.addColorStop(1, '#0F0B09');
      ctx.fillStyle = cg;
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.4;
      ctx.stroke();

      ctx.fillStyle = accent;
      roundRectPath(ctx, cx - 54, cardY + 3, 108, 3.5, 2);
      ctx.fill();

      if (isS1) {
        // STAGE 1 CLEAR -> ICONIC 羊了个羊 TAUNT INTO STAGE 2!
        drawBadge(ctx, cx, cardY + 34, '🎉 第 1 关轻松秒过！', {
          bg: 'rgba(16, 185, 129, 0.22)',
          color: '#6EE7B7',
          border: 'rgba(52, 211, 153, 0.60)',
          fontSize: 13.5,
          h: 28,
          padX: 16,
        });

        fillFittedText(ctx, `仅用 ${movesUsed} 铲剥光老白墙！`, cx, cardY + 86, cardW - 28, 28, {
          weight: 900,
          color: '#FDE047',
        });
        fillFittedText(ctx, `成功揭开【${level.muralTitle}】`, cx, cardY + 118, cardW - 30, 14, {
          weight: 800,
          color: '#E7E5E4',
        });

        // Dramatic Stage 2 warning box
        const bx = cardX + 18;
        const by = cardY + 144;
        const bw = cardW - 36;
        roundRectPath(ctx, bx, by, bw, 118, 16);
        ctx.fillStyle = 'rgba(244, 63, 94, 0.12)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(251, 113, 133, 0.45)';
        ctx.lineWidth = 1.3;
        ctx.stroke();

        fillFittedText(ctx, '🔥 下一关：第 2 关 · 地狱千层危墙', cx, by + 26, bw - 16, 15, {
          weight: 900,
          color: '#FDA4AF',
        });
        fillFittedText(ctx, '今日全网通关率仅 0.28%', cx, by + 56, bw - 16, 20, {
          weight: 900,
          color: '#FDE047',
        });
        fillFittedText(ctx, '双层厚灰 + 脆墙空鼓 + 90°铜楔连环转弯', cx, by + 84, bw - 16, 12, {
          weight: 700,
          color: '#E7E5E4',
        });
        fillFittedText(ctx, '99% 的人都倒在最后 3 块残灰，你敢试吗？', cx, by + 104, bw - 16, 11.5, {
          weight: 700,
          color: '#FDA4AF',
        });

        const btnW = cardW - 36;
        rectModalPrimary = { x: cardX + 18, y: cardY + cardH - 104, w: btnW, h: 48 };
        drawPillButton(ctx, rectModalPrimary, '不服！挑战第 2 关地狱墙 →', {
          bg: '#E11D48',
          bgBottom: '#881337',
          text: '#FFF1F2',
          border: 'rgba(253, 224, 71, 0.90)',
          fontSize: 15.5,
          radius: 24,
          shimmer: totalTime,
        });

        rectModalSecondary = { x: cardX + 46, y: cardY + cardH - 46, w: btnW - 56, h: 32 };
        fillFittedText(ctx, '再玩一次第 1 关热身', cx, rectModalSecondary.y + 16, rectModalSecondary.w, 12, {
          weight: 700,
          color: '#A8A29E',
        });
      } else if (isS2Win) {
        // STAGE 2 MIRACLE CLEAR (0.28% HALL OF FAME!)
        drawBadge(ctx, cx, cardY + 34, `🏆 通关第 2 关 · 跻身 ${level.clearRateText} 封神榜！`, {
          bg: 'rgba(217, 119, 6, 0.30)',
          color: '#FEF08A',
          border: 'rgba(253, 224, 71, 0.85)',
          fontSize: 12.5,
          h: 28,
          padX: 14,
          maxWidth: cardW - 28,
        });

        fillFittedText(ctx, '100% 完美剥光！', cx, cardY + 90, cardW - 28, 36, {
          weight: 900,
          color: '#FDE047',
        });
        fillFittedText(ctx, `亲手揭开【${level.muralTitle}】`, cx, cardY + 126, cardW - 28, 14.5, {
          weight: 800,
          color: '#6EE7B7',
        });

        const statY = cardY + 150;
        const statX = cardX + 16;
        const statW = cardW - 32;
        roundRectPath(ctx, statX, statY, statW, 76, 16);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.28)';
        ctx.lineWidth = 1;
        ctx.stroke();

        const cols = [
          { label: '通关步数', val: `${movesUsed} 铲`, col: '#FDE047' },
          { label: '今日尝试', val: `第 ${Math.max(1, record.attempts)} 次`, col: '#67E8F9' },
          { label: '地狱通关', val: `${record.clearedHellIds.length}/${STAGE_2_MAPS.length} 图`, col: '#6EE7B7' },
        ];
        const cw = statW / 3;
        for (let i = 0; i < 3; i++) {
          const colCx = statX + cw * (i + 0.5);
          fillFittedText(ctx, cols[i].label, colCx, statY + 23, cw - 10, 11.5, { weight: 700, color: '#A8A29E' });
          fillFittedText(ctx, cols[i].val, colCx, statY + 51, cw - 10, 18, { weight: 900, color: cols[i].col });
          if (i < 2) {
            ctx.fillStyle = 'rgba(253, 224, 71, 0.20)';
            ctx.fillRect(statX + cw * (i + 1), statY + 16, 1, 44);
          }
        }

        fillFittedText(
          ctx,
          `我是全网 ${level.clearRateText} 通关【${level.shortName}】的绝世铲墙神仙！`,
          cx,
          statY + 104,
          cardW - 28,
          13,
          { weight: 800, color: '#FEF08A' },
        );

        if (!purePosterMode) {
          const btnW = cardW - 36;
          rectModalPrimary = { x: cardX + 18, y: cardY + cardH - 112, w: btnW, h: 46 };
          drawPillButton(ctx, rectModalPrimary, '挑战下一张地狱秘墙 →', {
            bg: '#D97706',
            bgBottom: '#9A3412',
            text: '#FFFBEB',
            border: 'rgba(254, 240, 138, 0.92)',
            fontSize: 15,
            radius: 23,
            shimmer: totalTime,
          });
          rectModalPoster = { x: cardX + 34, y: cardY + cardH - 56, w: btnW - 32, h: 36 };
          roundRectPath(ctx, rectModalPoster.x, rectModalPoster.y, rectModalPoster.w, rectModalPoster.h, 18);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(253, 224, 71, 0.42)';
          ctx.lineWidth = 1.2;
          ctx.stroke();
          fillFittedText(ctx, '隐藏按钮 · 生成封神通关战报', cx, rectModalPoster.y + 18, rectModalPoster.w - 14, 12.5, {
            weight: 800,
            color: '#FDE68A',
          });
        } else {
          fillFittedText(ctx, '一铲剥光：千层老危墙', cx, cardY + cardH - 56, cardW - 40, 15, {
            weight: 900,
            color: '#FDE047',
          });
          fillFittedText(ctx, '仅 2 关 · 全网 0.28% 通关率 · 你能铲穿吗？', cx, cardY + cardH - 34, cardW - 32, 11.5, {
            weight: 700,
            color: '#A8A29E',
          });
          fillFittedText(ctx, '轻触任意处返回按钮', cx, cardY + cardH + 18, w - 40, 11.5, {
            weight: 600,
            color: 'rgba(168, 162, 158, 0.78)',
          });
        }
      } else {
        // STAGE 2 (OR STAGE 1) FAIL — PURE 羊了个羊 "仅差 3 块!!" HEARTBREAK!
        const pct = getClearedPct();
        const rem = countRemainingTiles();
        const beatPct = clamp(pct * 0.96 + (rem <= 3 ? 3.5 : 0), 10, 99.6).toFixed(1);

        drawBadge(
          ctx,
          cx,
          cardY + 34,
          failReason === 'collapsed' ? '💥 踩穿空鼓脆墙 · 墙体塌方！' : '😤 铲数耗尽 · 差一点就剥光了！',
          {
            bg: 'rgba(244, 63, 94, 0.24)',
            color: '#FDA4AF',
            border: 'rgba(251, 113, 133, 0.60)',
            fontSize: 12.8,
            h: 28,
            padX: 14,
            maxWidth: cardW - 28,
          },
        );

        fillFittedText(ctx, `仅差 ${rem} 块残灰！`, cx, cardY + 86, cardW - 28, 36, {
          weight: 900,
          color: '#FAFAF9',
        });
        fillFittedText(ctx, `本局已剥离 ${pct}% · 击败全国 ${beatPct}% 铲墙手`, cx, cardY + 124, cardW - 28, 13.5, {
          weight: 800,
          color: '#FDE047',
        });

        const statY = cardY + 148;
        const statX = cardX + 16;
        const statW = cardW - 32;
        roundRectPath(ctx, statX, statY, statW, 76, 16);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(251, 113, 133, 0.28)';
        ctx.lineWidth = 1;
        ctx.stroke();

        const cols = [
          { label: '当前关卡', val: curStageNum === 2 ? level.shortName : '第 1 关', col: '#FEF3C7' },
          { label: '已挑战', val: `第 ${Math.max(1, record.attempts)} 次`, col: '#67E8F9' },
          { label: '最高进度', val: `${Math.max(pct, record.bestStage2Pct)}%`, col: '#FDA4AF' },
        ];
        const cw = statW / 3;
        for (let i = 0; i < 3; i++) {
          const colCx = statX + cw * (i + 0.5);
          fillFittedText(ctx, cols[i].label, colCx, statY + 23, cw - 10, 11.5, { weight: 700, color: '#A8A29E' });
          fillFittedText(ctx, cols[i].val, colCx, statY + 51, cw - 10, 17.5, { weight: 900, color: cols[i].col });
          if (i < 2) {
            ctx.fillStyle = 'rgba(251, 113, 133, 0.20)';
            ctx.fillRect(statX + cw * (i + 1), statY + 16, 1, 44);
          }
        }

        const tease =
          failReason === 'collapsed'
            ? '提示：红色「脆」墙只能滑过一次，绕开或用炸弹清掉！'
            : rem <= 4
              ? `太可惜！善用底部的「撤回 / +2铲 / 炸1块」就能通关！`
              : `今日通关率仅 ${level.clearRateText} · 先借 45° 铜楔拐弯能省一半步数！`;
        fillFittedText(ctx, tease, cx, statY + 102, cardW - 28, 12.2, { weight: 800, color: '#FDE68A' });

        if (!purePosterMode) {
          const btnW = cardW - 36;
          rectModalPrimary = { x: cardX + 18, y: cardY + cardH - 132, w: btnW, h: 46 };
          drawPillButton(ctx, rectModalPrimary, curStageNum === 2 ? '不服！秒开再铲第 2 关' : '再试一次第 1 关', {
            bg: '#E11D48',
            bgBottom: '#881337',
            text: '#FFF1F2',
            border: 'rgba(253, 224, 71, 0.90)',
            fontSize: 15.5,
            radius: 23,
            shimmer: totalTime,
          });

          const subGap = 10;
          const halfW = Math.floor((btnW - subGap) * 0.5);
          rectModalSecondary = { x: cardX + 18, y: cardY + cardH - 74, w: halfW, h: 36 };
          rectModalPoster = { x: cardX + 18 + halfW + subGap, y: cardY + cardH - 74, w: btnW - halfW - subGap, h: 36 };

          roundRectPath(ctx, rectModalSecondary.x, rectModalSecondary.y, rectModalSecondary.w, 36, 18);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(212, 175, 55, 0.36)';
          ctx.lineWidth = 1.2;
          ctx.stroke();
          fillFittedText(
            ctx,
            curStageNum === 2 ? '换张地狱图' : '回第 1 关',
            rectModalSecondary.x + rectModalSecondary.w * 0.5,
            rectModalSecondary.y + 18,
            rectModalSecondary.w - 12,
            12.2,
            { weight: 800, color: '#E7E5E4' },
          );

          roundRectPath(ctx, rectModalPoster.x, rectModalPoster.y, rectModalPoster.w, 36, 18);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(253, 224, 71, 0.45)';
          ctx.lineWidth = 1.2;
          ctx.stroke();
          fillFittedText(
            ctx,
            '纯净晒进度图',
            rectModalPoster.x + rectModalPoster.w * 0.5,
            rectModalPoster.y + 18,
            rectModalPoster.w - 12,
            12.2,
            { weight: 800, color: '#FDE68A' },
          );
        } else {
          fillFittedText(ctx, '一铲剥光：千层老危墙', cx, cardY + cardH - 56, cardW - 40, 15, {
            weight: 900,
            color: '#FDE047',
          });
          fillFittedText(ctx, `我差 ${rem} 块就通关第 2 关（${pct}%）！你敢来挑战吗？`, cx, cardY + cardH - 34, cardW - 30, 11.5, {
            weight: 700,
            color: '#FDA4AF',
          });
          fillFittedText(ctx, '轻触任意处返回按钮', cx, cardY + cardH + 18, w - 40, 11.5, {
            weight: 600,
            color: 'rgba(168, 162, 158, 0.78)',
          });
        }
      }

      ctx.restore();
    },
  };
}
