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

/**
 * 一铲暴富：刮墙灰 (Feed-Playable ASMR Wall Plaster Scraper + Probability + Infinite Valuation)
 * - Directly playable inside Feed AND full-screen Detail: tap OR drag to peel real curling wall plaster!
 * - Offscreen 3-layer wall architecture (underCanvas + plasterEdgeCanvas 3D shadow + plasterCanvas mask)
 *   for genuine torn-plaster thickness at silky 60fps with zero per-frame allocations.
 * - Transparent 5-tier gacha rarities (N / R / SR / SSR / UR) × escalating press-your-luck depth risk
 *   (0% on Layer 1 -> up to 42% cap) with infinite exponential ¥ valuation (万 -> 亿 -> 兆 -> 京 -> 10^N).
 */

const WALL_W = 320;
const WALL_H = 400;
const GRID_COLS = 16;
const GRID_ROWS = 20;
const GRID_TOTAL = GRID_COLS * GRID_ROWS;
const STORAGE_KEY = 'wall_scraper_records_v1';

// 6 nostalgic wall plaster themes that cycle as you excavate deeper
const WALL_THEMES = [
  {
    name: '80年代老宅白灰',
    plasterTop: '#ECE7DC',
    plasterMid: '#DDD5C5',
    plasterBot: '#C9BFA9',
    speckDark: 'rgba(92, 78, 60, 0.16)',
    speckLight: 'rgba(255, 253, 248, 0.55)',
    crackColor: 'rgba(72, 60, 48, 0.34)',
    dadoColor: null,
    stencil: '拆',
    chipColor: '#EAE4D7',
    chipBack: '#C4B8A2',
  },
  {
    name: '老供销社绿墙裙',
    plasterTop: '#E7E3D5',
    plasterMid: '#D8D2C0',
    plasterBot: '#8FAF94',
    speckDark: 'rgba(54, 72, 58, 0.18)',
    speckLight: 'rgba(255, 255, 248, 0.45)',
    crackColor: 'rgba(42, 64, 48, 0.36)',
    dadoColor: '#5F8B6D',
    stencil: '1986',
    chipColor: '#B5CEBA',
    chipBack: '#6E9178',
  },
  {
    name: '民国青灰老泥皮',
    plasterTop: '#D3D7D4',
    plasterMid: '#BFC6C2',
    plasterBot: '#A4AEAA',
    speckDark: 'rgba(48, 56, 58, 0.20)',
    speckLight: 'rgba(246, 250, 248, 0.42)',
    crackColor: 'rgba(40, 48, 52, 0.38)',
    dadoColor: null,
    stencil: '民国旧居',
    chipColor: '#C8CFCC',
    chipBack: '#8D9793',
  },
  {
    name: '深宅朱红古墙灰',
    plasterTop: '#D4A596',
    plasterMid: '#B87C6A',
    plasterBot: '#945646',
    speckDark: 'rgba(68, 28, 20, 0.22)',
    speckLight: 'rgba(252, 224, 210, 0.36)',
    crackColor: 'rgba(62, 24, 18, 0.40)',
    dadoColor: null,
    stencil: '百年老院',
    chipColor: '#CC9888',
    chipBack: '#8B4D3E',
  },
  {
    name: '秘室金粉灰泥层',
    plasterTop: '#D7CCA8',
    plasterMid: '#BBAE82',
    plasterBot: '#96875D',
    speckDark: 'rgba(82, 62, 24, 0.24)',
    speckLight: 'rgba(254, 243, 199, 0.55)',
    crackColor: 'rgba(92, 70, 22, 0.42)',
    dadoColor: null,
    stencil: '秘藏封泥',
    chipColor: '#D6C89E',
    chipBack: '#928052',
  },
  {
    name: '远古龙脉岩灰层',
    plasterTop: '#B7C0C8',
    plasterMid: '#8F9AA6',
    plasterBot: '#6B7785',
    speckDark: 'rgba(22, 32, 46, 0.26)',
    speckLight: 'rgba(253, 224, 71, 0.38)',
    crackColor: 'rgba(253, 224, 71, 0.32)',
    dadoColor: null,
    stencil: '深层秘脉',
    chipColor: '#A9B4BE',
    chipBack: '#5C6875',
  },
];

// Transparent 5-tier gacha table (weights sum to 100%)
const RELIC_TIERS = [
  {
    id: 'N',
    rarity: 'N',
    probText: '48%',
    weight: 48,
    name: '红砖缝旧钞',
    sub: '80年代糊墙报纸里夹着几张旧票',
    color: '#CBD5E1',
    glow: '#94A3B8',
    badgeBg: '#334155',
    baseMin: 680,
    baseMax: 1680,
    multMin: 1.45,
    multMax: 1.85,
  },
  {
    id: 'R',
    rarity: 'R',
    probText: '28%',
    weight: 28,
    name: '墙洞私房钱',
    sub: '红布包扎得严严实实的大叠老钞！',
    color: '#38BDF8',
    glow: '#0EA5E9',
    badgeBg: '#0C4A6E',
    baseMin: 2800,
    baseMax: 6800,
    multMin: 2.3,
    multMax: 3.3,
  },
  {
    id: 'SR',
    rarity: 'SR',
    probText: '15%',
    weight: 15,
    name: '民国大黄鱼金条',
    sub: '沉甸甸足金 9999，敲开灰泥金光刺眼！',
    color: '#C084FC',
    glow: '#A855F7',
    badgeBg: '#4C1D95',
    baseMin: 12000,
    baseMax: 28000,
    multMin: 4.5,
    multMax: 7.2,
  },
  {
    id: 'SSR',
    rarity: 'SSR',
    probText: '7%',
    weight: 7,
    name: '皇室翡翠金砖库',
    sub: '整面暗格藏满帝王绿原石与御用金砖！',
    color: '#FDE047',
    glow: '#F59E0B',
    badgeBg: '#78350F',
    baseMin: 58000,
    baseMax: 128000,
    multMin: 12.0,
    multMax: 24.0,
  },
  {
    id: 'UR',
    rarity: 'UR',
    probText: '2%',
    weight: 2,
    name: '失落龙脉 · 维度金库',
    sub: '传说 2% 神迹！一铲挖穿异界黄金龙脉！',
    color: '#FB7185',
    glow: '#F43F5E',
    badgeBg: '#881337',
    baseMin: 380000,
    baseMax: 880000,
    multMin: 50.0,
    multMax: 120.0,
  },
];

const TIER_RANK_ORDER = { N: 1, R: 2, SR: 3, SSR: 4, UR: 5 };

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function getSafeProbability(depth) {
  // Layer 1 is 100% safe warm-up; Layer 2+ climbs risk transparently, capped at 42% risk (58% safe) for infinite streaks!
  if (depth <= 1) return 1.0;
  if (depth === 2) return 0.86;
  if (depth === 3) return 0.78;
  if (depth === 4) return 0.70;
  if (depth === 5) return 0.63;
  return 0.58;
}

function getDepthBonus(depth) {
  // Exponential depth amplification so deep layers scale smoothly into 万 / 亿 / 兆 / 京!
  return 1 + Math.max(0, depth - 1) * 0.34;
}

function rollRelicTier(depth) {
  // Slightly warmer SSR/UR aura past depth 4 while remaining exciting and transparent
  const boost = depth >= 5 ? 1.25 : 1.0;
  const r = Math.random() * 100;
  let acc = 0;
  // Check rare-first with subtle depth luck
  const weights = [
    RELIC_TIERS[4].weight * boost,
    RELIC_TIERS[3].weight * boost,
    RELIC_TIERS[2].weight,
    RELIC_TIERS[1].weight,
    0,
  ];
  weights[4] = Math.max(10, 100 - (weights[0] + weights[1] + weights[2] + weights[3]));
  const ordered = [RELIC_TIERS[4], RELIC_TIERS[3], RELIC_TIERS[2], RELIC_TIERS[1], RELIC_TIERS[0]];
  for (let i = 0; i < ordered.length; i++) {
    acc += weights[i];
    if (r <= acc) return ordered[i];
  }
  return RELIC_TIERS[0];
}

export function formatMoney(val) {
  if (!Number.isFinite(val) || val <= 0) return '¥0';
  if (val < 1e4) return `¥${Math.round(val).toLocaleString('en-US')}`;
  if (val < 1e8) return `¥${(val / 1e4).toFixed(val < 1e6 ? 2 : 1)}万`;
  if (val < 1e12) return `¥${(val / 1e8).toFixed(val < 1e10 ? 2 : 1)}亿`;
  if (val < 1e16) return `¥${(val / 1e12).toFixed(val < 1e14 ? 2 : 1)}兆`;
  if (val < 1e20) return `¥${(val / 1e16).toFixed(val < 1e18 ? 2 : 1)}京`;
  const exp = Math.floor(Math.log10(val));
  const mant = val / Math.pow(10, exp);
  return `¥${mant.toFixed(2)}e${exp}`;
}

function computeBeatPct(val) {
  if (val <= 0) return 5.0;
  const lg = Math.log10(Math.max(10, val));
  // lg=3 (¥1k)->38%, lg=4 (¥1万)->64%, lg=6 (¥100万)->88%, lg=8 (¥1亿)->97.8%, lg=10+ ->99.9%+
  const p = 100 * (1 - Math.exp(-Math.pow(Math.max(0, lg - 1.6), 1.55) * 0.27));
  return clamp(p, 5.0, 99.99);
}

function getRankTitle(val) {
  if (val >= 1e12) return { title: '宇宙拆迁之神', color: '#FB7185' };
  if (val >= 1e8) return { title: '百亿铲墙大亨', color: '#FDE047' };
  if (val >= 1e6) return { title: '古玩鉴宝大师', color: '#F59E0B' };
  if (val >= 5e4) return { title: '拆迁暴发户', color: '#34D399' };
  if (val >= 5e3) return { title: '老墙寻宝手', color: '#38BDF8' };
  return { title: '刮灰小学徒', color: '#CBD5E1' };
}

function loadRecord() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      return {
        bestValue: Number(p.bestValue) || 0,
        bestDepth: Number(p.bestDepth) || 0,
        runs: Number(p.runs) || 0,
      };
    }
  } catch (_) {}
  return { bestValue: 0, bestDepth: 0, runs: 0 };
}

function saveRecord(rec) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(rec));
  } catch (_) {}
}

// ---------- Procedural ASMR Wall-Scraping & Reward Sound Engine ----------

function createAsmrAudio() {
  let ctx = null;
  let noiseBuf = null;
  let muted = false;
  let lastScrapeMs = 0;

  function ensure() {
    if (muted) return null;
    if (!ctx && typeof window !== 'undefined') {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        try { ctx = new AC(); } catch (_) { return null; }
      }
    }
    if (ctx && ctx.state === 'suspended') {
      try { ctx.resume(); } catch (_) {}
    }
    if (ctx && !noiseBuf) {
      const len = Math.floor(ctx.sampleRate * 0.6);
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      // Crackle-rich gritty plaster noise
      for (let i = 0; i < len; i++) {
        const crackle = Math.random() < 0.04 ? (Math.random() * 2 - 1) * 1.4 : (Math.random() * 2 - 1) * 0.55;
        data[i] = clamp(crackle, -1, 1);
      }
    }
    return ctx;
  }

  function playScrape(intensity = 0.8, duration = 0.13) {
    const nowMs = performance.now();
    if (nowMs - lastScrapeMs < 46) return;
    lastScrapeMs = nowMs;
    const ac = ensure();
    if (!ac || !noiseBuf) return;
    try {
      const t = ac.currentTime;
      const src = ac.createBufferSource();
      src.buffer = noiseBuf;
      src.playbackRate.value = 0.88 + Math.random() * 0.32;

      const bp = ac.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1650 + Math.random() * 650, t);
      bp.frequency.exponentialRampToValueAtTime(2450, t + duration);
      bp.Q.value = 1.6;

      const hp = ac.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 620;

      const g = ac.createGain();
      const peak = clamp(0.16 * intensity, 0.05, 0.24);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(peak, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + duration);

      src.connect(bp);
      bp.connect(hp);
      hp.connect(g);
      g.connect(ac.destination);
      src.start(t, Math.random() * 0.25, duration + 0.02);
    } catch (_) {}
  }

  function playReveal(rarityId) {
    const ac = ensure();
    if (!ac) return;
    try {
      const t = ac.currentTime;
      const chords = {
        N: [523.25, 659.25],
        R: [523.25, 659.25, 783.99],
        SR: [587.33, 739.99, 880, 1174.66],
        SSR: [523.25, 659.25, 783.99, 1046.5, 1318.5],
        UR: [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98, 2093],
      };
      const notes = chords[rarityId] || chords.N;
      notes.forEach((freq, idx) => {
        const osc = ac.createOscillator();
        const g = ac.createGain();
        osc.type = rarityId === 'UR' || rarityId === 'SSR' ? 'triangle' : 'sine';
        const st = t + idx * 0.055;
        osc.frequency.setValueAtTime(freq, st);
        g.gain.setValueAtTime(0.001, st);
        g.gain.linearRampToValueAtTime(0.11, st + 0.018);
        g.gain.exponentialRampToValueAtTime(0.001, st + 0.42);
        osc.connect(g);
        g.connect(ac.destination);
        osc.start(st);
        osc.stop(st + 0.44);
      });
    } catch (_) {}
  }

  function playDisaster(kind) {
    const ac = ensure();
    if (!ac || !noiseBuf) return;
    try {
      const t = ac.currentTime;
      // Low impact thud
      const osc = ac.createOscillator();
      const og = ac.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(160, t);
      osc.frequency.exponentialRampToValueAtTime(38, t + 0.38);
      og.gain.setValueAtTime(0.22, t);
      og.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      osc.connect(og);
      og.connect(ac.destination);
      osc.start(t);
      osc.stop(t + 0.44);

      // Pressurized spray or crumbling rubble noise
      const src = ac.createBufferSource();
      src.buffer = noiseBuf;
      const flt = ac.createBiquadFilter();
      flt.type = kind === 'pipe' ? 'bandpass' : 'lowpass';
      flt.frequency.setValueAtTime(kind === 'pipe' ? 2800 : 480, t);
      flt.Q.value = kind === 'pipe' ? 0.9 : 1.0;
      const ng = ac.createGain();
      ng.gain.setValueAtTime(0.24, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      src.connect(flt);
      flt.connect(ng);
      ng.connect(ac.destination);
      src.start(t, 0, 0.58);
    } catch (_) {}
  }

  function playClick() {
    const ac = ensure();
    if (!ac) return;
    try {
      const t = ac.currentTime;
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(760, t);
      osc.frequency.exponentialRampToValueAtTime(420, t + 0.05);
      g.gain.setValueAtTime(0.08, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
      osc.connect(g);
      g.connect(ac.destination);
      osc.start(t);
      osc.stop(t + 0.06);
    } catch (_) {}
  }

  return {
    get muted() { return muted; },
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    playScrape,
    playReveal,
    playDisaster,
    playClick,
    destroy() {
      if (ctx) {
        try { ctx.close(); } catch (_) {}
        ctx = null;
        noiseBuf = null;
      }
    },
  };
}

// ---------- Offscreen Wall & Relic Painters (Baked Once Per Layer!) ----------

function makeOffscreen(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function paintBrickBackdrop(g, w, h, tierOrDisaster) {
  // Deep mortar base
  g.fillStyle = '#2A1B14';
  g.fillRect(0, 0, w, h);

  const brickH = 26;
  const brickW = 62;
  const mortar = 4;
  const isRare = tierOrDisaster && (tierOrDisaster.id === 'SSR' || tierOrDisaster.id === 'UR');
  const isDisaster = tierOrDisaster && tierOrDisaster.disaster;

  for (let row = 0; row * brickH < h + brickH; row++) {
    const offset = (row % 2) * (brickW * 0.5);
    for (let col = -1; col * brickW < w + brickW; col++) {
      const x = col * brickW + offset;
      const y = row * brickH;
      const hash = ((row * 37 + col * 17) & 15) / 15;
      if (isRare) {
        g.fillStyle = hash > 0.5 ? '#423120' : '#352618';
      } else if (isDisaster) {
        g.fillStyle = hash > 0.5 ? '#47332C' : '#392822';
      } else {
        const r = Math.round(118 + hash * 34);
        const gr = Math.round(58 + hash * 20);
        const b = Math.round(42 + hash * 14);
        g.fillStyle = `rgb(${r},${gr},${b})`;
      }
      g.fillRect(x + mortar * 0.5, y + mortar * 0.5, brickW - mortar, brickH - mortar);
      // Top bevel highlight
      g.fillStyle = 'rgba(255, 224, 194, 0.08)';
      g.fillRect(x + mortar * 0.5, y + mortar * 0.5, brickW - mortar, 2.5);
      // Bottom shade
      g.fillStyle = 'rgba(0, 0, 0, 0.24)';
      g.fillRect(x + mortar * 0.5, y + brickH - mortar * 0.5 - 3, brickW - mortar, 3);
    }
  }

  // Hollowed dark masonry alcove behind the treasure
  const cx = w * 0.5;
  const cy = h * 0.5;
  const alcove = g.createRadialGradient(cx, cy, 24, cx, cy, 175);
  alcove.addColorStop(0, 'rgba(10, 8, 6, 0.72)');
  alcove.addColorStop(0.62, 'rgba(14, 10, 8, 0.42)');
  alcove.addColorStop(1, 'rgba(0, 0, 0, 0.65)');
  g.fillStyle = alcove;
  g.fillRect(0, 0, w, h);
}

function paintRelicIllustration(g, w, h, tier) {
  const cx = w * 0.5;
  const cy = h * 0.5;

  // Radiant spotlight halo tuned to tier color
  const halo = g.createRadialGradient(cx, cy, 12, cx, cy, 148);
  halo.addColorStop(0, tier.glow);
  halo.addColorStop(0.45, `${tier.glow}44`);
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  g.save();
  g.globalAlpha = tier.id === 'N' ? 0.28 : 0.62;
  g.fillStyle = halo;
  g.fillRect(0, 0, w, h);
  g.restore();

  // Sunburst rays for SR / SSR / UR
  if (tier.id === 'SR' || tier.id === 'SSR' || tier.id === 'UR') {
    g.save();
    g.translate(cx, cy);
    const rays = tier.id === 'UR' ? 16 : 12;
    for (let i = 0; i < rays; i++) {
      g.rotate((Math.PI * 2) / rays);
      g.fillStyle = tier.id === 'UR' ? 'rgba(251, 113, 133, 0.16)' : 'rgba(253, 224, 71, 0.15)';
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(-12, -165);
      g.lineTo(12, -165);
      g.closePath();
      g.fill();
    }
    g.restore();
  }

  g.save();
  g.translate(cx, cy);

  if (tier.id === 'N') {
    // Folded vintage yellowed newspaper + retro green bill peeking out of brick gap
    g.rotate(-0.12);
    roundRectPath(g, -82, -52, 164, 108, 6);
    g.fillStyle = '#E6D6B0';
    g.fill();
    g.strokeStyle = '#9C8354';
    g.lineWidth = 2;
    g.stroke();
    // Newspaper columns
    g.fillStyle = 'rgba(72, 56, 36, 0.45)';
    g.fillRect(-68, -38, 136, 12);
    for (let i = 0; i < 4; i++) {
      g.fillRect(-68, -16 + i * 14, 56, 6);
      g.fillRect(6, -16 + i * 14, 60, 6);
    }
    // Retro green banknote tucked out
    g.rotate(0.26);
    roundRectPath(g, -54, -22, 122, 58, 5);
    g.fillStyle = '#2F6F4E';
    g.fill();
    g.strokeStyle = '#A7F3D0';
    g.lineWidth = 2;
    g.stroke();
    g.fillStyle = '#ECFDF5';
    g.font = '900 22px "PingFang SC", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('拾 圆', 6, 8);
  } else if (tier.id === 'R') {
    // Stacked red-cloth wrapped vintage cash bundles
    for (let stack = -1; stack <= 1; stack++) {
      g.save();
      g.translate(stack * 22, stack * 12);
      g.rotate(stack * 0.14);
      roundRectPath(g, -74, -36, 148, 72, 7);
      g.fillStyle = '#B91C1C';
      g.fill();
      g.strokeStyle = '#FCA5A5';
      g.lineWidth = 2.2;
      g.stroke();
      // Paper band
      g.fillStyle = '#FEF3C7';
      g.fillRect(-16, -36, 32, 72);
      g.fillStyle = '#991B1B';
      g.font = '900 18px "PingFang SC", sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('¥100', 0, 2);
      g.restore();
    }
  } else if (tier.id === 'SR') {
    // Gleaming 24K Gold Bullion Stack ("大黄鱼足金 9999")
    const bars = [
      { x: -46, y: 24, rot: -0.06 },
      { x: 46, y: 26, rot: 0.08 },
      { x: 0, y: -22, rot: -0.02 },
    ];
    for (const bar of bars) {
      g.save();
      g.translate(bar.x, bar.y);
      g.rotate(bar.rot);
      // Base trapezoid
      g.beginPath();
      g.moveTo(-58, 26);
      g.lineTo(58, 26);
      g.lineTo(44, -22);
      g.lineTo(-44, -22);
      g.closePath();
      const gg = g.createLinearGradient(-50, -24, 50, 28);
      gg.addColorStop(0, '#FEF08A');
      gg.addColorStop(0.42, '#F59E0B');
      gg.addColorStop(0.75, '#B45309');
      gg.addColorStop(1, '#FDE047');
      g.fillStyle = gg;
      g.fill();
      g.strokeStyle = '#FEF9C3';
      g.lineWidth = 2;
      g.stroke();
      // Top inner face
      g.fillStyle = 'rgba(255, 251, 235, 0.35)';
      g.fillRect(-34, -14, 68, 26);
      g.fillStyle = '#78350F';
      g.font = '900 15px "PingFang SC", sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('足金 9999', 0, 1);
      g.restore();
    }
  } else if (tier.id === 'SSR') {
    // Imperial Emerald Jade Vault + Stacked 24K Gold Ingots
    const ingotOffsets = [
      { x: -64, y: 42, rot: -0.09 },
      { x: 64, y: 42, rot: 0.09 },
      { x: 0, y: 54, rot: 0 },
    ];
    for (const ig of ingotOffsets) {
      g.save();
      g.translate(ig.x, ig.y);
      g.rotate(ig.rot);
      const igGrad = g.createLinearGradient(-34, -18, 34, 18);
      igGrad.addColorStop(0, '#FEF08A');
      igGrad.addColorStop(0.5, '#F59E0B');
      igGrad.addColorStop(1, '#B45309');
      g.fillStyle = igGrad;
      roundRectPath(g, -34, -16, 68, 32, 9);
      g.fill();
      g.strokeStyle = '#FEF9C3';
      g.lineWidth = 2;
      g.stroke();
      g.fillStyle = 'rgba(120, 53, 15, 0.55)';
      g.fillRect(-16, -6, 32, 12);
      g.restore();
    }
    // Ornate golden bezel halo behind emerald
    g.strokeStyle = 'rgba(253, 224, 71, 0.65)';
    g.lineWidth = 2.5;
    g.beginPath();
    g.arc(0, -8, 84, 0, Math.PI * 2);
    g.stroke();

    // Center Imperial Green Octagonal Faceted Emerald
    g.beginPath();
    g.moveTo(0, -90);
    g.lineTo(62, -46);
    g.lineTo(68, 22);
    g.lineTo(36, 64);
    g.lineTo(-36, 64);
    g.lineTo(-68, 22);
    g.lineTo(-62, -46);
    g.closePath();
    const eg = g.createLinearGradient(-56, -86, 56, 66);
    eg.addColorStop(0, '#D1FAE5');
    eg.addColorStop(0.28, '#10B981');
    eg.addColorStop(0.68, '#047857');
    eg.addColorStop(1, '#34D399');
    g.fillStyle = eg;
    g.fill();
    g.strokeStyle = '#FDE047';
    g.lineWidth = 3.6;
    g.stroke();

    // Inner crown table facet
    g.beginPath();
    g.moveTo(0, -64);
    g.lineTo(38, -32);
    g.lineTo(40, 14);
    g.lineTo(20, 42);
    g.lineTo(-20, 42);
    g.lineTo(-40, 14);
    g.lineTo(-38, -32);
    g.closePath();
    g.fillStyle = 'rgba(167, 243, 208, 0.28)';
    g.fill();
    g.strokeStyle = 'rgba(255, 255, 255, 0.42)';
    g.lineWidth = 1.4;
    g.stroke();

    // Top-left crisp specular glint + 4-point star sparkle
    g.fillStyle = 'rgba(255, 255, 255, 0.48)';
    g.beginPath();
    g.moveTo(0, -86);
    g.lineTo(24, -46);
    g.lineTo(-24, -46);
    g.closePath();
    g.fill();

    // 4-point gem sparkle
    g.save();
    g.translate(-26, -54);
    g.fillStyle = '#FFFFFF';
    g.beginPath();
    for (let s = 0; s < 8; s++) {
      const a = (s * Math.PI) / 4;
      const rad = s % 2 === 0 ? 15 : 3.5;
      if (s === 0) g.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else g.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    g.closePath();
    g.fill();
    g.restore();

    g.fillStyle = '#FFFBEB';
    g.font = '900 22px "PingFang SC", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.strokeStyle = 'rgba(6, 78, 59, 0.78)';
    g.lineWidth = 4;
    g.strokeText('帝王绿', 0, 4);
    g.fillText('帝王绿', 0, 4);
  } else {
    // UR: Cosmic Golden Dragon Vein Dimensional Vault
    const vortex = g.createRadialGradient(0, 0, 10, 0, 0, 118);
    vortex.addColorStop(0, '#FFFBEB');
    vortex.addColorStop(0.24, '#FDE047');
    vortex.addColorStop(0.52, '#F43F5E');
    vortex.addColorStop(0.80, '#7C3AED');
    vortex.addColorStop(1, 'rgba(124, 58, 237, 0)');
    g.fillStyle = vortex;
    g.beginPath();
    g.arc(0, 0, 118, 0, Math.PI * 2);
    g.fill();

    // Double celestial dragon-seal rings + 8 compass star nodes
    g.strokeStyle = '#FEF08A';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(0, 0, 76, 0, Math.PI * 2);
    g.stroke();

    g.strokeStyle = 'rgba(255, 251, 235, 0.58)';
    g.lineWidth = 1.6;
    g.setLineDash([6, 6]);
    g.beginPath();
    g.arc(0, 0, 92, 0, Math.PI * 2);
    g.stroke();
    g.setLineDash([]);

    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      const sx = Math.cos(a) * 76;
      const sy = Math.sin(a) * 76;
      g.fillStyle = k % 2 === 0 ? '#FFFBEB' : '#FDE047';
      g.beginPath();
      g.arc(sx, sy, k % 2 === 0 ? 5.5 : 3.5, 0, Math.PI * 2);
      g.fill();
    }

    // 8-pointed imperial star prism behind core
    g.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8 - Math.PI / 2;
      const r = i % 2 === 0 ? 64 : 38;
      if (i === 0) g.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    g.closePath();
    const starG = g.createLinearGradient(-56, -56, 56, 56);
    starG.addColorStop(0, '#FFFBEB');
    starG.addColorStop(0.45, '#FDE047');
    starG.addColorStop(1, '#FB7185');
    g.fillStyle = starG;
    g.fill();
    g.strokeStyle = '#FFFBEB';
    g.lineWidth = 2.6;
    g.stroke();

    // Inner crimson imperial seal core
    g.beginPath();
    g.arc(0, 0, 34, 0, Math.PI * 2);
    g.fillStyle = '#881337';
    g.fill();
    g.strokeStyle = '#FEF08A';
    g.lineWidth = 2.8;
    g.stroke();

    g.fillStyle = '#FEF08A';
    g.font = '900 23px "PingFang SC", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('龙脉', 0, 1);
  }

  g.restore();

  // Subtle embossed rarity label at bottom of masonry cavity
  g.save();
  roundRectPath(g, cx - 96, h - 54, 192, 34, 17);
  g.fillStyle = 'rgba(10, 8, 6, 0.76)';
  g.fill();
  g.strokeStyle = tier.color;
  g.lineWidth = 1.6;
  g.stroke();
  g.fillStyle = tier.color;
  g.font = '900 15px "PingFang SC", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(`${tier.rarity} · ${tier.name}`, cx, h - 37);
  g.restore();
}

function paintDisasterIllustration(g, w, h, kind) {
  const cx = w * 0.5;
  const cy = h * 0.5;

  g.save();
  if (kind === 'pipe') {
    // Rusty cast-iron water main running vertically through brick cavity with cracked burst collar
    const pipeGrad = g.createLinearGradient(cx - 26, 0, cx + 26, 0);
    pipeGrad.addColorStop(0, '#3F2A22');
    pipeGrad.addColorStop(0.35, '#8A5A44');
    pipeGrad.addColorStop(0.65, '#593A2E');
    pipeGrad.addColorStop(1, '#261813');
    g.fillStyle = pipeGrad;
    g.fillRect(cx - 24, 0, 48, h);

    // Pipe flange joints
    g.fillStyle = '#6B4638';
    g.fillRect(cx - 32, cy - 88, 64, 18);
    g.fillRect(cx - 32, cy + 70, 64, 18);

    // Jagged burst hole spraying foaming blue water
    g.fillStyle = '#0F172A';
    g.beginPath();
    g.ellipse(cx, cy, 18, 12, -0.2, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#38BDF8';
    g.lineWidth = 3;
    g.stroke();

    // Twin foam spray cones baked beneath
    const spray = g.createRadialGradient(cx, cy, 6, cx, cy, 130);
    spray.addColorStop(0, 'rgba(224, 242, 254, 0.92)');
    spray.addColorStop(0.45, 'rgba(56, 189, 248, 0.55)');
    spray.addColorStop(1, 'rgba(14, 165, 233, 0)');
    g.fillStyle = spray;
    g.beginPath();
    g.arc(cx, cy, 130, 0, Math.PI * 2);
    g.fill();
  } else {
    // Exposed load-bearing rebar cage & deep structural crack
    g.fillStyle = '#1C1917';
    g.beginPath();
    g.moveTo(cx - 88, cy - 92);
    g.lineTo(cx + 80, cy - 70);
    g.lineTo(cx + 96, cy + 84);
    g.lineTo(cx - 76, cy + 96);
    g.closePath();
    g.fill();

    // Crossed steel rebars
    g.strokeStyle = '#A8A29E';
    g.lineWidth = 8;
    for (let i = -1; i <= 1; i++) {
      g.beginPath();
      g.moveTo(cx + i * 38, cy - 110);
      g.lineTo(cx + i * 38, cy + 110);
      g.stroke();
      g.beginPath();
      g.moveTo(cx - 104, cy + i * 42);
      g.lineTo(cx + 104, cy + i * 42);
      g.stroke();
    }
    // Red warning cracks
    g.strokeStyle = '#FB7185';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(cx - 115, cy - 135);
    g.lineTo(cx - 24, cy - 18);
    g.lineTo(cx + 30, cy + 14);
    g.lineTo(cx + 120, cy + 140);
    g.stroke();
  }

  // Danger label
  roundRectPath(g, cx - 106, h - 54, 212, 34, 17);
  g.fillStyle = 'rgba(136, 19, 55, 0.88)';
  g.fill();
  g.strokeStyle = '#FDA4AF';
  g.lineWidth = 1.8;
  g.stroke();
  g.fillStyle = '#FFF1F2';
  g.font = '900 15px "PingFang SC", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(kind === 'pipe' ? '高压主水管 · 漏水爆裂！' : '承重墙钢筋 · 紧急封场！', cx, h - 37);
  g.restore();
}

function paintPlasterCoat(g, w, h, theme, depth) {
  g.clearRect(0, 0, w, h);
  g.globalCompositeOperation = 'source-over';

  // Primary aged plaster gradient
  const pg = g.createLinearGradient(0, 0, w * 0.25, h);
  pg.addColorStop(0, theme.plasterTop);
  pg.addColorStop(0.55, theme.plasterMid);
  pg.addColorStop(1, theme.plasterBot);
  g.fillStyle = pg;
  g.fillRect(0, 0, w, h);

  // Nostalgic lower green dado stripe for theme 2
  if (theme.dadoColor) {
    g.fillStyle = theme.dadoColor;
    g.fillRect(0, h * 0.56, w, h * 0.44);
    g.fillStyle = '#3B5E46';
    g.fillRect(0, h * 0.56 - 4, w, 6);
  }

  // Damp vintage corner blotches
  const stains = [
    { x: 38, y: 44, r: 78 },
    { x: w - 34, y: h - 56, r: 92 },
    { x: w * 0.72, y: 66, r: 64 },
  ];
  for (const s of stains) {
    const sg = g.createRadialGradient(s.x, s.y, 4, s.x, s.y, s.r);
    sg.addColorStop(0, 'rgba(90, 74, 52, 0.14)');
    sg.addColorStop(1, 'rgba(90, 74, 52, 0)');
    g.fillStyle = sg;
    g.fillRect(s.x - s.r, s.y - s.r, s.r * 2, s.r * 2);
  }

  // Fine chalky plaster grain speckles (deterministic pseudo-random for crisp consistent texture)
  let seed = depth * 9173 + 1337;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 420; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const r = 0.8 + rnd() * 2.2;
    g.fillStyle = i % 2 === 0 ? theme.speckDark : theme.speckLight;
    g.fillRect(x, y, r, r);
  }

  // Natural weathered hairline wall cracks
  g.strokeStyle = theme.crackColor;
  g.lineWidth = 1.3;
  for (let c = 0; c < 4; c++) {
    let cx = 30 + rnd() * (w - 60);
    let cy = 30 + rnd() * (h - 60);
    g.beginPath();
    g.moveTo(cx, cy);
    for (let seg = 0; seg < 6; seg++) {
      cx += (rnd() - 0.5) * 36;
      cy += 10 + rnd() * 24;
      g.lineTo(cx, cy);
    }
    g.stroke();
  }

  // Iconic vintage stencil ("拆" circle on Layer 1, or layer stamp on deeper walls)
  g.save();
  g.translate(w * 0.5, h * 0.46);
  if (depth === 1) {
    g.globalAlpha = 0.24;
    g.strokeStyle = '#991B1B';
    g.lineWidth = 5;
    g.beginPath();
    g.arc(0, 0, 56, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = '#991B1B';
    g.font = '900 58px "PingFang SC", "Microsoft YaHei", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('拆', 0, 3);
  } else {
    g.globalAlpha = 0.20;
    g.strokeStyle = '#473B2E';
    g.lineWidth = 2.5;
    roundRectPath(g, -82, -26, 164, 52, 8);
    g.stroke();
    g.fillStyle = '#473B2E';
    g.font = '900 22px "PingFang SC", "Microsoft YaHei", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(`老墙 第 ${depth} 层`, 0, 1);
  }
  g.restore();

  // Subtle top-left bevel highlight & bottom-right wall frame shadow
  g.strokeStyle = 'rgba(255, 255, 255, 0.32)';
  g.lineWidth = 3;
  g.strokeRect(1.5, 1.5, w - 3, h - 3);
}

// ---------- Putty Knife (腻子铲刀) Renderer ----------

function drawPuttyKnife(ctx, x, y, angleRad, pressScale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angleRad);
  ctx.scale(pressScale, pressScale);

  // Drop shadow on wall
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.beginPath();
  ctx.moveTo(-26, 5);
  ctx.lineTo(26, 5);
  ctx.lineTo(14, 48);
  ctx.lineTo(-14, 48);
  ctx.closePath();
  ctx.fill();

  // Beveled stainless-steel trapezoidal scraper blade
  ctx.beginPath();
  ctx.moveTo(-27, 0);
  ctx.lineTo(27, 0);
  ctx.lineTo(12, 42);
  ctx.lineTo(-12, 42);
  ctx.closePath();
  ctx.fillStyle = '#CBD5E1';
  ctx.fill();
  // Razor metallic shine edge at blade tip
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(-27, 0, 54, 4.5);
  ctx.fillStyle = '#94A3B8';
  ctx.beginPath();
  ctx.moveTo(4, 4);
  ctx.lineTo(26, 4);
  ctx.lineTo(12, 42);
  ctx.lineTo(2, 42);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-27, 0);
  ctx.lineTo(27, 0);
  ctx.lineTo(12, 42);
  ctx.lineTo(-12, 42);
  ctx.closePath();
  ctx.stroke();

  // Brass bolster collar
  ctx.fillStyle = '#D97706';
  roundRectPath(ctx, -11, 39, 22, 9, 3);
  ctx.fill();
  ctx.fillStyle = '#FDE68A';
  ctx.fillRect(-9, 41, 18, 2.5);

  // Warm varnished hardwood ergonomic handle
  ctx.fillStyle = '#7C2D12';
  roundRectPath(ctx, -9.5, 47, 19, 54, 8);
  ctx.fill();
  ctx.fillStyle = '#B45309';
  roundRectPath(ctx, -6.5, 49, 8, 49, 4);
  ctx.fill();
  // Rivets
  ctx.fillStyle = '#FDE68A';
  ctx.beginPath();
  ctx.arc(0, 62, 2.5, 0, Math.PI * 2);
  ctx.arc(0, 82, 2.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

// ---------- Core Engine Factory ----------

export function createWallScraperCore({ isFeed = false } = {}) {
  const audio = createAsmrAudio();
  const juice = createJuice();

  // Offscreen canvases for genuine 3D torn plaster mask
  const underCanvas = makeOffscreen(WALL_W, WALL_H);
  const underCtx = underCanvas.getContext('2d');
  const plasterEdgeCanvas = makeOffscreen(WALL_W, WALL_H);
  const plasterEdgeCtx = plasterEdgeCanvas.getContext('2d');
  const plasterCanvas = makeOffscreen(WALL_W, WALL_H);
  const plasterCtx = plasterCanvas.getContext('2d');
  const grid = new Uint8Array(GRID_TOTAL);

  let totalTime = 0;
  let record = loadRecord();

  // Run state
  // phase: 'scraping' | 'revealed' | 'disaster_anim' | 'summary'
  let phase = 'scraping';
  let depth = 1;
  let totalValue = 0;
  let displayValue = 0;
  let peakValue = 0;
  let peakDepth = 0;
  let bestMultThisRun = 1;
  let rarestRelicThisRun = null;
  let curTheme = WALL_THEMES[0];
  let curRelic = RELIC_TIERS[0];
  let curLayerMult = 1;
  let curLayerGain = 0;
  let curLayerIsDisaster = false;
  let curDisasterKind = 'pipe'; // 'pipe' | 'rebar'
  let disasterReason = '';
  let cashedOutSafely = false;
  let isNewRecord = false;
  let purePosterMode = false;

  // Scrape tracking
  let scrapedCount = 0;
  let scrapePct = 0;
  let hasInteracted = false;
  let warningEmitted = false;
  let revealTimer = 0;
  let disasterTimer = 0;

  // Putty knife state (supports BOTH tap-swoop AND continuous drag!)
  let knife = {
    active: false,
    x: WALL_W * 0.5,
    y: WALL_H * 0.5,
    angle: -0.45,
    press: 1,
  };
  let autoSwoop = null; // { sx, sy, ex, ey, t, dur, lastX, lastY }
  let isDragging = false;
  let dragStartPt = null;
  let lastWallPt = null;

  // Dynamic particles
  let curls = [];       // Curling plaster ribbons & chips
  let dust = [];        // Fine powdery chalk mist
  let waterJets = [];   // Pressurized spray on pipe burst
  let popTexts = [];    // Floating multipliers & cries
  let confetti = [];    // Celebration bursts

  // Dynamic layout & button hitboxes
  let lastLayout = { w: 390, h: 780, wallX: 35, wallY: 165, wallW: 320, wallH: 400, scale: 1 };
  let rectDeepDig = null;
  let rectCashOut = null;
  let rectReplay = null;
  let rectPosterToggle = null;
  let rectSoundBtn = null;
  let rectFullscreenBtn = null;

  function setupLayer(nextDepth, forcedOutcome = null) {
    depth = nextDepth;
    phase = 'scraping';
    scrapedCount = 0;
    scrapePct = 0;
    warningEmitted = false;
    revealTimer = 0;
    disasterTimer = 0;
    autoSwoop = null;
    waterJets = [];
    grid.fill(0);

    curTheme = WALL_THEMES[(depth - 1) % WALL_THEMES.length];

    // Roll survival probability transparently
    const safeProb = getSafeProbability(depth);
    if (forcedOutcome && typeof forcedOutcome.disaster === 'boolean') {
      curLayerIsDisaster = forcedOutcome.disaster;
      curDisasterKind = forcedOutcome.disasterKind || 'pipe';
    } else {
      curLayerIsDisaster = depth > 1 && Math.random() > safeProb;
      curDisasterKind = Math.random() < 0.58 ? 'pipe' : 'rebar';
    }

    if (curLayerIsDisaster) {
      curRelic = null;
      curLayerMult = 0.25;
      disasterReason =
        curDisasterKind === 'pipe'
          ? '铲爆大爷家高压主水管！赔付维修费折损 75%'
          : '一铲挖穿承重墙钢筋！物业连夜封场罚扣 75%';
    } else {
      if (forcedOutcome && forcedOutcome.tierId) {
        curRelic = RELIC_TIERS.find((t) => t.id === forcedOutcome.tierId) || RELIC_TIERS[0];
      } else {
        curRelic = rollRelicTier(depth);
      }
      if (depth === 1) {
        const rawBase = curRelic.baseMin + Math.random() * (curRelic.baseMax - curRelic.baseMin);
        curLayerGain = Math.round(rawBase / 10) * 10;
        curLayerMult = 1;
      } else {
        const rawMult = curRelic.multMin + Math.random() * (curRelic.multMax - curRelic.multMin);
        curLayerMult = Math.round(rawMult * getDepthBonus(depth) * 10) / 10;
        curLayerGain = Math.max(500, Math.round(totalValue * (curLayerMult - 1)));
      }
    }

    // Bake underCanvas (bricks + treasure OR disaster pipe/rebar)
    paintBrickBackdrop(underCtx, WALL_W, WALL_H, curLayerIsDisaster ? { disaster: true } : curRelic);
    if (curLayerIsDisaster) {
      paintDisasterIllustration(underCtx, WALL_W, WALL_H, curDisasterKind);
    } else {
      paintRelicIllustration(underCtx, WALL_W, WALL_H, curRelic);
    }

    // Bake plasterEdgeCanvas (3D drop-shadow silhouette) & plasterCanvas
    plasterEdgeCtx.globalCompositeOperation = 'source-over';
    plasterEdgeCtx.clearRect(0, 0, WALL_W, WALL_H);
    plasterEdgeCtx.fillStyle = '#1A120C';
    plasterEdgeCtx.fillRect(0, 0, WALL_W, WALL_H);

    paintPlasterCoat(plasterCtx, WALL_W, WALL_H, curTheme, depth);
  }

  function resetRun() {
    totalValue = 0;
    displayValue = 0;
    peakValue = 0;
    peakDepth = 0;
    bestMultThisRun = 1;
    rarestRelicThisRun = null;
    cashedOutSafely = false;
    isNewRecord = false;
    purePosterMode = false;
    curls = [];
    dust = [];
    waterJets = [];
    popTexts = [];
    confetti = [];
    juice.clear();
    setupLayer(1);
  }

  function spawnScrapeParticles(wx, wy, vxDir, vyDir, burstScale = 1) {
    // Curling plaster ribbons & chips
    const curlCount = Math.round((3 + Math.random() * 3) * burstScale);
    for (let i = 0; i < curlCount; i++) {
      if (curls.length > 90) curls.shift();
      const spread = (Math.random() - 0.5) * 1.4;
      const spd = 45 + Math.random() * 125;
      curls.push({
        x: wx + (Math.random() - 0.5) * 28,
        y: wy + (Math.random() - 0.5) * 18,
        vx: vxDir * 40 + Math.cos(spread - Math.PI * 0.5) * spd,
        vy: vyDir * 20 - 40 - Math.random() * 90,
        w: 9 + Math.random() * 14,
        h: 5 + Math.random() * 8,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 14,
        color: i % 3 === 0 ? curTheme.chipBack : curTheme.chipColor,
        life: 0.65 + Math.random() * 0.45,
        maxLife: 1.1,
      });
    }

    // Powdery chalk dust mist
    const dustCount = Math.round((6 + Math.random() * 5) * burstScale);
    for (let i = 0; i < dustCount; i++) {
      if (dust.length > 130) dust.shift();
      dust.push({
        x: wx + (Math.random() - 0.5) * 34,
        y: wy + (Math.random() - 0.5) * 22,
        vx: (Math.random() - 0.5) * 60,
        vy: 15 + Math.random() * 55,
        r: 2 + Math.random() * 4.5,
        color: curTheme.chipColor,
        life: 0.45 + Math.random() * 0.4,
        maxLife: 0.85,
      });
    }
  }

  function spawnPopText(wx, wy, text, color = '#FEF08A', size = 20) {
    popTexts.push({ x: wx, y: wy, vy: -58, text, color, size, life: 1.15, maxLife: 1.15 });
  }

  function spawnConfetti(count = 48) {
    const colors = ['#FDE047', '#F59E0B', '#34D399', '#38BDF8', '#FB7185', '#FFFBEB'];
    for (let i = 0; i < count; i++) {
      confetti.push({
        x: lastLayout.w * 0.5 + (Math.random() - 0.5) * 180,
        y: lastLayout.wallY + lastLayout.wallH * 0.35,
        vx: (Math.random() - 0.5) * 260,
        vy: -140 - Math.random() * 210,
        w: 6 + Math.random() * 6,
        h: 3.5 + Math.random() * 4,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 11,
        color: colors[i % colors.length],
        life: 1.8 + Math.random() * 1.1,
      });
    }
  }

  function carvePlasterSegment(x0, y0, x1, y1, bladeHalfW = 28) {
    if (phase !== 'scraping') return;

    const dx = x1 - x0;
    const dy = y1 - y0;
    const dist = Math.hypot(dx, dy);
    const steps = Math.max(1, Math.ceil(dist / 7));

    plasterCtx.save();
    plasterCtx.globalCompositeOperation = 'destination-out';
    plasterEdgeCtx.save();
    plasterEdgeCtx.globalCompositeOperation = 'destination-out';

    let newlyCleared = 0;

    for (let s = 0; s <= steps; s++) {
      const f = s / steps;
      const cx = x0 + dx * f;
      const cy = y0 + dy * f;
      // Slightly organic serrated putty-knife cut
      const jitterR = bladeHalfW * (0.92 + Math.random() * 0.16);

      plasterCtx.beginPath();
      plasterCtx.arc(cx, cy, jitterR, 0, Math.PI * 2);
      plasterCtx.fill();

      plasterEdgeCtx.beginPath();
      plasterEdgeCtx.arc(cx, cy, jitterR, 0, Math.PI * 2);
      plasterEdgeCtx.fill();

      // Update fast 16x20 progress grid
      const cMin = Math.max(0, Math.floor(((cx - jitterR * 0.85) / WALL_W) * GRID_COLS));
      const cMax = Math.min(GRID_COLS - 1, Math.floor(((cx + jitterR * 0.85) / WALL_W) * GRID_COLS));
      const rMin = Math.max(0, Math.floor(((cy - jitterR * 0.85) / WALL_H) * GRID_ROWS));
      const rMax = Math.min(GRID_ROWS - 1, Math.floor(((cy + jitterR * 0.85) / WALL_H) * GRID_ROWS));
      for (let rr = rMin; rr <= rMax; rr++) {
        const rowOff = rr * GRID_COLS;
        for (let cc = cMin; cc <= cMax; cc++) {
          const idx = rowOff + cc;
          if (grid[idx] === 0) {
            grid[idx] = 1;
            scrapedCount += 1;
            newlyCleared += 1;
          }
        }
      }
    }

    plasterCtx.restore();
    plasterEdgeCtx.restore();

    scrapePct = scrapedCount / GRID_TOTAL;

    if (newlyCleared > 0) {
      const nx = dist > 0.1 ? dx / dist : 0;
      const ny = dist > 0.1 ? dy / dist : -1;
      spawnScrapeParticles(x1, y1, nx, ny, clamp(newlyCleared / 6, 0.7, 2.0));
      audio.playScrape(clamp(0.5 + newlyCleared * 0.08, 0.55, 1.0));
      juice.addShake(Math.min(5.5, 1.5 + newlyCleared * 0.25));
    }

    // Heart-pounding early leak hint if this deeper layer is a disaster!
    if (curLayerIsDisaster && !warningEmitted && scrapePct >= 0.34) {
      warningEmitted = true;
      spawnPopText(
        WALL_W * 0.5,
        WALL_H * 0.38,
        curDisasterKind === 'pipe' ? '⚠ 好像听见水声…' : '⚠ 墙体发抖了！',
        '#FDA4AF',
        18,
      );
      juice.addShake(7.5);
    }

    // Auto-complete burst once enough plaster is peeled open
    const threshold = curLayerIsDisaster ? 0.56 : 0.64;
    if (scrapePct >= threshold) {
      finishLayerReveal();
    }
  }

  function finishLayerReveal() {
    // Shatter remaining plaster cleanly so the hidden layer shines 100% clear!
    plasterCtx.clearRect(0, 0, WALL_W, WALL_H);
    plasterEdgeCtx.clearRect(0, 0, WALL_W, WALL_H);
    grid.fill(1);
    scrapedCount = GRID_TOTAL;
    scrapePct = 1;
    autoSwoop = null;
    isDragging = false;
    knife.active = false;

    // Big burst of leftover plaster flakes
    for (let i = 0; i < 6; i++) {
      spawnScrapeParticles(
        40 + Math.random() * (WALL_W - 80),
        40 + Math.random() * (WALL_H - 80),
        (Math.random() - 0.5) * 2,
        -1,
        1.1,
      );
    }

    if (curLayerIsDisaster) {
      phase = 'disaster_anim';
      disasterTimer = 0;
      audio.playDisaster(curDisasterKind);
      juice.addShake(16);
      // Keep peak record before applying 75% repair compensation penalty
      const salvaged = Math.round(totalValue * 0.25);
      totalValue = salvaged;
      cashedOutSafely = false;
      commitRunRecord();
      spawnPopText(
        WALL_W * 0.5,
        WALL_H * 0.34,
        curDisasterKind === 'pipe' ? '💦 铲爆高压水管！-75%' : '🧱 挖穿承重墙！-75%',
        '#FDA4AF',
        21,
      );
    } else {
      phase = 'revealed';
      revealTimer = 0;
      if (depth === 1) {
        totalValue = curLayerGain;
      } else {
        totalValue = Math.round(totalValue * curLayerMult);
        bestMultThisRun = Math.max(bestMultThisRun, curLayerMult);
      }
      if (totalValue > peakValue) peakValue = totalValue;
      if (depth > peakDepth) peakDepth = depth;
      if (
        !rarestRelicThisRun ||
        (TIER_RANK_ORDER[curRelic.id] || 0) >= (TIER_RANK_ORDER[rarestRelicThisRun.id] || 0)
      ) {
        rarestRelicThisRun = curRelic;
      }

      audio.playReveal(curRelic.id);
      const isBig = curRelic.id === 'SR' || curRelic.id === 'SSR' || curRelic.id === 'UR';
      juice.addShake(isBig ? 12 : 6);
      if (isBig) spawnConfetti(curRelic.id === 'UR' ? 75 : 45);

      const popMsg =
        depth === 1
          ? `+${formatMoney(curLayerGain)}`
          : `×${curLayerMult.toFixed(1)} 暴击！`;
      spawnPopText(WALL_W * 0.5, WALL_H * 0.34, popMsg, curRelic.color, isBig ? 26 : 22);
    }
  }

  function commitRunRecord() {
    const finalScore = Math.max(peakValue, totalValue);
    isNewRecord = finalScore > record.bestValue && finalScore > 0;
    record = {
      bestValue: Math.max(record.bestValue, finalScore),
      bestDepth: Math.max(record.bestDepth, peakDepth),
      runs: record.runs + 1,
    };
    saveRecord(record);
  }

  function triggerCashOut() {
    if (phase !== 'revealed') return;
    audio.playReveal('SSR');
    cashedOutSafely = true;
    commitRunRecord();
    spawnConfetti(54);
    phase = 'summary';
    purePosterMode = false;
  }

  function findBestUnscrapedNear(wx, wy) {
    // Pick nearest unscraped grid cell so every single tap ALWAYS strips juicy fresh plaster!
    let bestD = Infinity;
    let bx = wx;
    let by = wy;
    for (let r = 1; r < GRID_ROWS - 1; r++) {
      for (let c = 1; c < GRID_COLS - 1; c++) {
        if (grid[r * GRID_COLS + c] === 0) {
          const cx = ((c + 0.5) / GRID_COLS) * WALL_W;
          const cy = ((r + 0.5) / GRID_ROWS) * WALL_H;
          const d = (cx - wx) * (cx - wx) + (cy - wy) * (cy - wy);
          if (d < bestD) {
            bestD = d;
            bx = cx;
            by = cy;
          }
        }
      }
    }
    return { x: bx, y: by };
  }

  function launchTapSwoop(wx, wy) {
    if (phase !== 'scraping') return;
    hasInteracted = true;
    const target = findBestUnscrapedNear(wx, wy);
    // Slash across a generous angled strip through target
    const dirX = target.x < WALL_W * 0.5 ? 1 : -1;
    const sx = clamp(target.x - dirX * 92, 18, WALL_W - 18);
    const sy = clamp(target.y + 42, 22, WALL_H - 22);
    const ex = clamp(target.x + dirX * 98, 18, WALL_W - 18);
    const ey = clamp(target.y - 46, 22, WALL_H - 22);
    autoSwoop = { sx, sy, ex, ey, t: 0, dur: 0.19, lastX: sx, lastY: sy };
    knife.active = true;
    knife.x = sx;
    knife.y = sy;
    knife.angle = Math.atan2(ey - sy, ex - sx) + Math.PI * 0.5;
    knife.press = 1.06;
    carvePlasterSegment(sx, sy, sx + (ex - sx) * 0.08, sy + (ey - sy) * 0.08, 32);
  }

  function screenToWall(pt) {
    return {
      x: (pt.x - lastLayout.wallX) / lastLayout.scale,
      y: (pt.y - lastLayout.wallY) / lastLayout.scale,
    };
  }

  function isInsideWall(pt) {
    return (
      pt.x >= lastLayout.wallX - 10 &&
      pt.x <= lastLayout.wallX + lastLayout.wallW + 10 &&
      pt.y >= lastLayout.wallY - 10 &&
      pt.y <= lastLayout.wallY + lastLayout.wallH + 10
    );
  }

  // Initialize Layer 1 immediately on boot
  resetRun();

  // Deterministic QA test hook for Playwright multi-state screenshot verification
  if (typeof window !== 'undefined') {
    window.__WALL_SCRAPER_TEST__ = {
      getState: () => ({
        phase,
        depth,
        totalValue,
        peakValue,
        peakDepth,
        scrapePct: Math.round(scrapePct * 100),
        rarity: curRelic ? curRelic.id : 'DISASTER',
        isFeed,
        purePosterMode,
      }),
      tapWall(nx = 0.5, ny = 0.5) {
        launchTapSwoop(nx * WALL_W, ny * WALL_H);
      },
      forceReveal(tierId = 'SSR', targetDepth = 4, baseVal = 685000) {
        totalValue = baseVal;
        displayValue = baseVal;
        peakValue = Math.max(peakValue, baseVal);
        peakDepth = Math.max(peakDepth, targetDepth - 1);
        setupLayer(targetDepth, { disaster: false, tierId });
        finishLayerReveal();
      },
      forceDisaster(kind = 'pipe', targetDepth = 6, baseVal = 24800000) {
        totalValue = baseVal;
        displayValue = baseVal;
        peakValue = baseVal;
        peakDepth = targetDepth - 1;
        bestMultThisRun = 18.6;
        rarestRelicThisRun = RELIC_TIERS[3];
        setupLayer(targetDepth, { disaster: true, disasterKind: kind });
        finishLayerReveal();
      },
      openCashOutCard() {
        if (phase === 'revealed') triggerCashOut();
      },
      togglePurePoster() {
        if (phase === 'summary') purePosterMode = !purePosterMode;
      },
      reset() {
        resetRun();
      },
    };
  }

  // ---------- Scene Lifecycle Methods ----------

  return {
    isPlayable: () => true,
    activate() {
      // Keep run alive cleanly when returning to focus
    },
    deactivate() {
      isDragging = false;
      autoSwoop = null;
    },
    pause() {
      isDragging = false;
    },
    restart() {
      resetRun();
    },
    destroy() {
      audio.destroy();
    },

    update(dtRaw) {
      const dt = clamp(dtRaw || 0.016, 0.001, 0.05);
      totalTime += dt;
      juice.update(dt);

      // Smooth odometer animation for infinite valuation
      if (Math.abs(displayValue - totalValue) > 0.5) {
        displayValue += (totalValue - displayValue) * Math.min(1, dt * 11);
      } else {
        displayValue = totalValue;
      }

      // Advance tap-swoop knife stroke
      if (autoSwoop && phase === 'scraping') {
        autoSwoop.t += dt;
        const p = clamp(autoSwoop.t / autoSwoop.dur, 0, 1);
        const ease = 1 - Math.pow(1 - p, 2.2);
        const nx = autoSwoop.sx + (autoSwoop.ex - autoSwoop.sx) * ease;
        const ny = autoSwoop.sy + (autoSwoop.ey - autoSwoop.sy) * ease;
        knife.x = nx;
        knife.y = ny;
        knife.active = true;
        carvePlasterSegment(autoSwoop.lastX, autoSwoop.lastY, nx, ny, 33);
        if (autoSwoop) {
          autoSwoop.lastX = nx;
          autoSwoop.lastY = ny;
          if (p >= 1) {
            autoSwoop = null;
            if (!isDragging) knife.active = false;
          }
        }
      }

      if (phase === 'revealed') {
        revealTimer += dt;
      }

      // Disaster animation: pressurized water spray / tumbling rubble then auto-open scorecard
      if (phase === 'disaster_anim') {
        disasterTimer += dt;
        if (curDisasterKind === 'pipe') {
          for (let i = 0; i < 4; i++) {
            const ang = (Math.random() - 0.5) * 2.4 - Math.PI * 0.5;
            const spd = 140 + Math.random() * 200;
            waterJets.push({
              x: WALL_W * 0.5 + (Math.random() - 0.5) * 18,
              y: WALL_H * 0.5 + (Math.random() - 0.5) * 14,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd,
              r: 3 + Math.random() * 5,
              life: 0.65,
              maxLife: 0.65,
            });
          }
        } else if (Math.random() < 0.55) {
          curls.push({
            x: 40 + Math.random() * (WALL_W - 80),
            y: 20 + Math.random() * 140,
            vx: (Math.random() - 0.5) * 90,
            vy: -20 + Math.random() * 60,
            w: 14 + Math.random() * 14,
            h: 10 + Math.random() * 10,
            rot: Math.random() * Math.PI,
            vrot: (Math.random() - 0.5) * 10,
            color: '#9A3412',
            life: 0.9,
            maxLife: 0.9,
          });
        }
        if (disasterTimer >= 1.25) {
          phase = 'summary';
          purePosterMode = false;
        }
      }

      // Update curling plaster chips
      for (let i = curls.length - 1; i >= 0; i--) {
        const c = curls[i];
        c.life -= dt;
        if (c.life <= 0) { curls.splice(i, 1); continue; }
        c.vy += 460 * dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.rot += c.vrot * dt;
      }

      // Update dust motes
      for (let i = dust.length - 1; i >= 0; i--) {
        const d = dust[i];
        d.life -= dt;
        if (d.life <= 0) { dust.splice(i, 1); continue; }
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.vx *= 0.95;
        d.r += dt * 4.5;
      }

      // Update water jets
      for (let i = waterJets.length - 1; i >= 0; i--) {
        const wj = waterJets[i];
        wj.life -= dt;
        if (wj.life <= 0) { waterJets.splice(i, 1); continue; }
        wj.vy += 520 * dt;
        wj.x += wj.vx * dt;
        wj.y += wj.vy * dt;
      }

      // Update floating score pops
      for (let i = popTexts.length - 1; i >= 0; i--) {
        const p = popTexts[i];
        p.life -= dt;
        if (p.life <= 0) { popTexts.splice(i, 1); continue; }
        p.y += p.vy * dt;
        p.vy *= 0.94;
      }

      // Update confetti
      for (let i = confetti.length - 1; i >= 0; i--) {
        const c = confetti[i];
        c.life -= dt;
        if (c.life <= 0) { confetti.splice(i, 1); continue; }
        c.vy += 380 * dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.rot += c.vrot * dt;
      }
    },

    pointer(type, pt, bridge) {
      if (!pt) return;

      if (type === 'pointerdown') {
        audio.unlock();

        // Pure poster exit on any tap
        if (phase === 'summary' && purePosterMode) {
          audio.playClick();
          purePosterMode = false;
          return;
        }

        // Top controls
        if (rectSoundBtn && hitRect(pt, rectSoundBtn)) {
          audio.toggleMute();
          if (!audio.muted) audio.playClick();
          return;
        }
        if (isFeed && rectFullscreenBtn && hitRect(pt, rectFullscreenBtn)) {
          audio.playClick();
          if (bridge && typeof bridge.enterDetail === 'function') bridge.enterDetail();
          return;
        }

        // Summary scorecard buttons
        if (phase === 'summary') {
          if (rectReplay && hitRect(pt, rectReplay)) {
            audio.playClick();
            resetRun();
            return;
          }
          if (rectPosterToggle && hitRect(pt, rectPosterToggle)) {
            audio.playClick();
            purePosterMode = true;
            return;
          }
          return;
        }

        // Revealed layer decision buttons (Press Your Luck vs Cash Out!)
        if (phase === 'revealed') {
          if (rectDeepDig && hitRect(pt, rectDeepDig)) {
            audio.playClick();
            setupLayer(depth + 1);
            return;
          }
          if (rectCashOut && hitRect(pt, rectCashOut)) {
            triggerCashOut();
            return;
          }
          // Tapping wall directly while revealed also advances straight to deeper layer after 0.35s for fluid momentum!
          if (revealTimer > 0.35 && isInsideWall(pt)) {
            audio.playClick();
            setupLayer(depth + 1);
          }
          return;
        }

        // Scraping phase: start drag OR prepare tap-swoop!
        if (phase === 'scraping' && isInsideWall(pt)) {
          hasInteracted = true;
          isDragging = true;
          dragStartPt = { x: pt.x, y: pt.y, moved: false };
          const wp = screenToWall(pt);
          lastWallPt = wp;
          knife.active = true;
          knife.x = wp.x;
          knife.y = wp.y;
          knife.press = 1.05;
        }
      } else if (type === 'pointermove') {
        if (!isDragging || phase !== 'scraping') return;
        const dxScreen = pt.x - dragStartPt.x;
        const dyScreen = pt.y - dragStartPt.y;
        // In Feed mode, protect vertical feed swiping if player drags steeply up/down without horizontal intent
        if (isFeed && !dragStartPt.moved && Math.abs(dyScreen) > 22 && Math.abs(dyScreen) > Math.abs(dxScreen) * 1.8) {
          isDragging = false;
          knife.active = false;
          return;
        }
        if (Math.hypot(dxScreen, dyScreen) > 8) {
          dragStartPt.moved = true;
          autoSwoop = null;
        }
        const wp = screenToWall(pt);
        if (wp.x >= -18 && wp.x <= WALL_W + 18 && wp.y >= -18 && wp.y <= WALL_H + 18) {
          const ddx = wp.x - lastWallPt.x;
          const ddy = wp.y - lastWallPt.y;
          if (Math.hypot(ddx, ddy) >= 3) {
            knife.angle = Math.atan2(ddy, ddx) + Math.PI * 0.5;
            knife.x = wp.x;
            knife.y = wp.y;
            knife.active = true;
            carvePlasterSegment(lastWallPt.x, lastWallPt.y, wp.x, wp.y, 26);
            lastWallPt = wp;
          }
        }
      } else if (type === 'pointerup' || type === 'pointercancel') {
        if (isDragging && phase === 'scraping' && dragStartPt && !dragStartPt.moved) {
          // Crisp single tap -> launch wide satisfying putty-knife swoop!
          const wp = screenToWall(pt);
          launchTapSwoop(wp.x, wp.y);
        }
        isDragging = false;
        if (!autoSwoop) knife.active = false;
      }
    },

    draw(ctx, w, h, safe, bridge) {
      setCtxLogicalSize(ctx, w, h);

      // 1. Warm dark workshop backdrop
      drawCachedBg(ctx, w, h, '#1C1612', '#0D0A08', '#15100D');

      const safeTop = Math.max(12, safe ? safe.top : 14);
      const safeBot = Math.min(h - 14, safe ? safe.bottom : h - 18);
      const rightSafe = isFeed
        ? Math.min(
            w - 64,
            bridge && bridge.getRightSafeX
              ? Math.min(
                  bridge.getRightSafeX(h * 0.55, 10),
                  bridge.getRightSafeX(h * 0.72, 10),
                )
              : w - 64,
          )
        : w - 14;
      const contentW = isFeed ? Math.max(220, Math.min(w - 28, rightSafe - 14)) : w - 28;
      const contentX = isFeed ? 14 : (w - contentW) * 0.5;
      const contentCx = contentX + contentW * 0.5;

      // Layout vertical budget
      const hudY = safeTop + 2;
      const hudH = 92;
      const dockH = phase === 'revealed' ? 98 : 74;
      const wallTopLimit = hudY + hudH + 14;
      const wallBotLimit = safeBot - dockH - 14;
      const availH = Math.max(210, wallBotLimit - wallTopLimit);
      const availW = Math.max(200, contentW - 16);

      const scale = Math.min(availW / WALL_W, availH / WALL_H);
      const wallW = WALL_W * scale;
      const wallH = WALL_H * scale;
      const wallX = contentCx - wallW * 0.5;
      const wallY = wallTopLimit + (availH - wallH) * 0.5;

      lastLayout = { w, h, wallX, wallY, wallW, wallH, scale };

      // 2. Top Competitive Valuation HUD
      this.drawHud(ctx, contentX, hudY, contentW, hudH);

      // 3. The Physical Wall Frame + Offscreen Layered Canvas + Putty Knife + Particles
      ctx.save();
      juice.applyShake(ctx, w, h);

      // Vintage dark-timber wall moulding frame
      const framePad = 8;
      roundRectPath(ctx, wallX - framePad, wallY - framePad, wallW + framePad * 2, wallH + framePad * 2, 18);
      ctx.fillStyle = '#2B2018';
      ctx.fill();
      ctx.strokeStyle =
        phase === 'revealed' && curRelic && (curRelic.id === 'SSR' || curRelic.id === 'UR')
          ? '#FDE047'
          : 'rgba(212, 175, 55, 0.44)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Clip interior wall cavity
      ctx.save();
      roundRectPath(ctx, wallX, wallY, wallW, wallH, 12);
      ctx.clip();

      ctx.translate(wallX, wallY);
      ctx.scale(scale, scale);

      // Layer A: Exposed brick masonry & hidden relic (or disaster pipe/rebar)
      ctx.drawImage(underCanvas, 0, 0);

      // Layer B: 3D plaster edge thickness drop shadow
      if (phase === 'scraping') {
        ctx.save();
        ctx.globalAlpha = 0.36;
        ctx.drawImage(plasterEdgeCanvas, 2.5, 3.5);
        ctx.restore();

        // Layer C: Top aged plaster coat with real carved holes
        ctx.drawImage(plasterCanvas, 0, 0);

        // Idle animated putty-knife scrape guidance before first stroke
        if (!hasInteracted && depth === 1) {
          const cyc = (totalTime % 1.9) / 1.9;
          const ease = cyc < 0.7 ? cyc / 0.7 : 1;
          const gx = 78 + ease * 165;
          const gy = 258 - ease * 116;
          ctx.save();
          ctx.globalAlpha = cyc < 0.75 ? 0.88 : Math.max(0, (1 - cyc) * 3.5);
          ctx.strokeStyle = 'rgba(217, 119, 6, 0.72)';
          ctx.lineWidth = 3.5;
          ctx.setLineDash([8, 6]);
          ctx.beginPath();
          ctx.moveTo(78, 258);
          ctx.lineTo(gx, gy);
          ctx.stroke();
          ctx.setLineDash([]);
          drawPuttyKnife(ctx, gx, gy, Math.atan2(-116, 165) + Math.PI * 0.5, 0.92);
          ctx.restore();
        }
      }

      // Live pressurized water spray on pipe burst
      for (let i = 0; i < waterJets.length; i++) {
        const wj = waterJets[i];
        ctx.save();
        ctx.globalAlpha = clamp(wj.life / wj.maxLife, 0, 1) * 0.9;
        ctx.fillStyle = i % 2 === 0 ? '#E0F2FE' : '#38BDF8';
        ctx.beginPath();
        ctx.arc(wj.x, wj.y, wj.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Chalk dust mist
      for (let i = 0; i < dust.length; i++) {
        const d = dust[i];
        ctx.save();
        ctx.globalAlpha = clamp(d.life / d.maxLife, 0, 1) * 0.55;
        ctx.fillStyle = d.color;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Curling plaster ribbons & chips
      for (let i = 0; i < curls.length; i++) {
        const c = curls[i];
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rot);
        ctx.globalAlpha = clamp(c.life / c.maxLife, 0, 1);
        ctx.fillStyle = c.color;
        roundRectPath(ctx, -c.w * 0.5, -c.h * 0.5, c.w, c.h, 3);
        ctx.fill();
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.16)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
      }

      // Active stainless-steel putty scraper blade
      if (knife.active && phase === 'scraping') {
        drawPuttyKnife(ctx, knife.x, knife.y, knife.angle, knife.press);
      }

      // Disaster crimson tape banner stamp
      if (phase === 'disaster_anim') {
        const stampScale = clamp(disasterTimer * 5.5, 0.4, 1);
        ctx.save();
        ctx.translate(WALL_W * 0.5, WALL_H * 0.5);
        ctx.rotate(-0.18);
        ctx.scale(stampScale, stampScale);
        roundRectPath(ctx, -138, -32, 276, 64, 10);
        ctx.fillStyle = 'rgba(185, 28, 28, 0.94)';
        ctx.fill();
        ctx.strokeStyle = '#FECDD3';
        ctx.lineWidth = 3;
        ctx.stroke();
        fillFittedText(ctx, '物业紧急封场！', 0, -4, 244, 26, { weight: 900, color: '#FFF1F2' });
        fillFittedText(ctx, '赔付修墙费 · 身价折损 75%', 0, 19, 244, 12.5, { weight: 800, color: '#FDE047' });
        ctx.restore();
      }

      // Floating multiplier & status popups
      for (let i = 0; i < popTexts.length; i++) {
        const p = popTexts[i];
        ctx.save();
        ctx.globalAlpha = clamp((p.life / p.maxLife) * 2.1, 0, 1);
        ctx.font = `900 ${p.size}px "PingFang SC", "Microsoft YaHei", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 5;
        ctx.strokeStyle = 'rgba(10, 8, 6, 0.92)';
        ctx.strokeText(p.text, p.x, p.y);
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, p.x, p.y);
        ctx.restore();
      }

      // Crisp revealed probability & multiplier pill at top of exposed vault
      if (phase === 'revealed' && curRelic) {
        const pillText =
          depth === 1
            ? `${curRelic.rarity}（概率 ${curRelic.probText}）· 开门红 +${formatMoney(curLayerGain)}`
            : `${curRelic.rarity}（概率 ${curRelic.probText}）· ×${curLayerMult.toFixed(1)} 暴击翻倍！`;
        const bW = Math.min(WALL_W - 28, 286);
        const bH = 30;
        const bX = WALL_W * 0.5 - bW * 0.5;
        const bY = 16;
        roundRectPath(ctx, bX, bY, bW, bH, 15);
        ctx.fillStyle = 'rgba(12, 10, 8, 0.86)';
        ctx.fill();
        ctx.strokeStyle = curRelic.color;
        ctx.lineWidth = 1.6;
        ctx.stroke();
        fillFittedText(ctx, pillText, WALL_W * 0.5, bY + bH * 0.5, bW - 18, 13, {
          weight: 900,
          color: curRelic.color,
        });
      }

      ctx.restore(); // end wall clip

      // Subtle scrape progress bar along top inner edge of wall while scraping
      if (phase === 'scraping') {
        const barW = wallW - 24;
        const barX = wallX + 12;
        const barY = wallY + 8;
        roundRectPath(ctx, barX, barY, barW, 5, 2.5);
        ctx.fillStyle = 'rgba(15, 12, 10, 0.42)';
        ctx.fill();
        const fillRatio = clamp(scrapePct / (curLayerIsDisaster ? 0.56 : 0.64), 0, 1);
        if (fillRatio > 0.01) {
          roundRectPath(ctx, barX, barY, Math.max(8, barW * fillRatio), 5, 2.5);
          ctx.fillStyle = curLayerIsDisaster && warningEmitted ? '#FB7185' : '#F59E0B';
          ctx.fill();
        }
      }

      ctx.restore(); // end shake

      // 4. Bottom Action Dock (Scraping Prompt OR Press-Your-Luck Dual Buttons!)
      rectDeepDig = null;
      rectCashOut = null;
      if (phase === 'scraping') {
        // Transparent gacha probability strip right above the action pill
        fillFittedText(
          ctx,
          '出货率：N 48% · R 28% · SR 15% · SSR 7% · UR 2%',
          contentCx,
          safeBot - 60,
          contentW - 6,
          11,
          { weight: 700, color: 'rgba(253, 230, 138, 0.84)' },
        );

        const pillW = Math.min(contentW - 8, 300);
        const pillH = 42;
        const pillX = contentCx - pillW * 0.5;
        const pillY = safeBot - pillH - 4;
        roundRectPath(ctx, pillX, pillY, pillW, pillH, 21);
        ctx.fillStyle = 'rgba(20, 16, 13, 0.90)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(212, 175, 55, 0.46)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        const promptText =
          depth === 1
            ? '轻点或划动墙面 · 刮开老墙灰寻宝'
            : `第 ${depth} 层 · 安全率 ${Math.round(getSafeProbability(depth) * 100)}% · 刮开见分晓！`;
        fillFittedText(ctx, promptText, contentCx, pillY + pillH * 0.5, pillW - 22, 13.5, {
          weight: 800,
          color: '#FEF3C7',
        });
      } else if (phase === 'revealed') {
        const nextSafePct = Math.round(getSafeProbability(depth + 1) * 100);
        const nextEstMin = Math.round(totalValue * 1.45 * getDepthBonus(depth + 1));
        const nextMaxMult = Math.round(120 * getDepthBonus(depth + 1));
        const infoY = safeBot - 82;

        // Probability & upside hook banner
        fillFittedText(
          ctx,
          `下一层安全率 ${nextSafePct}% · 稳过保底冲 ${formatMoney(nextEstMin)}+（UR 最高 ×${nextMaxMult}）`,
          contentCx,
          infoY,
          contentW - 6,
          12.5,
          { weight: 800, color: '#FDE68A' },
        );

        const gap = 10;
        const btnH = 48;
        const btnY = safeBot - btnH - 6;
        const cashW = Math.round((contentW - gap) * 0.40);
        const digW = contentW - gap - cashW;

        rectCashOut = { x: contentX, y: btnY, w: cashW, h: btnH };
        rectDeepDig = { x: contentX + cashW + gap, y: btnY, w: digW, h: btnH };

        drawPillButton(ctx, rectCashOut, '见好就收', {
          bg: '#065F46',
          bgBottom: '#043F2E',
          text: '#FFFBEB',
          border: 'rgba(110, 231, 183, 0.58)',
          fontSize: 15,
          radius: 24,
        });

        const pulse = 1 + Math.sin(totalTime * 5) * 0.02;
        ctx.save();
        ctx.translate(rectDeepDig.x + rectDeepDig.w * 0.5, rectDeepDig.y + rectDeepDig.h * 0.5);
        ctx.scale(pulse, pulse);
        ctx.translate(-(rectDeepDig.x + rectDeepDig.w * 0.5), -(rectDeepDig.y + rectDeepDig.h * 0.5));
        drawPillButton(ctx, rectDeepDig, `深铲第 ${depth + 1} 层 · 赌翻倍`, {
          bg: '#D97706',
          bgBottom: '#9A3412',
          text: '#FFFBEB',
          border: 'rgba(254, 240, 138, 0.92)',
          fontSize: 15.5,
          radius: 24,
          shimmer: totalTime,
        });
        ctx.restore();
      }

      // 5. Confetti overlay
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

      // 6. Shareable Museum-Grade Scorecard Modal
      rectReplay = null;
      rectPosterToggle = null;
      if (phase === 'summary') {
        this.drawSummaryCard(ctx, w, h, safe);
      }
    },

    drawHud(ctx, x, y, w, h) {
      ctx.save();
      roundRectPath(ctx, x, y, w, h, 18);
      ctx.fillStyle = 'rgba(22, 17, 14, 0.90)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(212, 175, 55, 0.42)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Row 1: Layer & risk badge (left) + Record & controls (right)
      const r1Y = y + 21;
      const safePct = Math.round(getSafeProbability(depth) * 100);
      const layerLabel =
        depth === 1 ? `第 1 层 · 热身稳赚` : `第 ${depth} 层 · 安全 ${safePct}%`;
      drawBadge(ctx, x + 76, r1Y, layerLabel, {
        bg: depth === 1 ? 'rgba(16, 185, 129, 0.18)' : safePct <= 65 ? 'rgba(244, 63, 94, 0.20)' : 'rgba(245, 158, 11, 0.18)',
        color: depth === 1 ? '#6EE7B7' : safePct <= 65 ? '#FDA4AF' : '#FDE68A',
        border: depth === 1 ? 'rgba(52, 211, 153, 0.42)' : 'rgba(253, 224, 71, 0.42)',
        fontSize: 11.5,
        h: 24,
        padX: 10,
        maxWidth: 142,
      });

      // Mute button (far right of Row 1)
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

      // Optional Fullscreen entry pill when playing directly inside Feed
      let rightEdgeForRec = rectSoundBtn.x - 8;
      if (isFeed) {
        const fsW = 46;
        rectFullscreenBtn = { x: rectSoundBtn.x - fsW - 6, y: r1Y - 12, w: fsW, h: 24 };
        roundRectPath(ctx, rectFullscreenBtn.x, rectFullscreenBtn.y, fsW, 24, 12);
        ctx.fillStyle = 'rgba(217, 119, 6, 0.24)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.5)';
        ctx.lineWidth = 1;
        ctx.stroke();
        fillFittedText(ctx, '全屏', rectFullscreenBtn.x + fsW * 0.5, r1Y + 0.5, 38, 11, {
          weight: 800,
          color: '#FEF3C7',
        });
        rightEdgeForRec = rectFullscreenBtn.x - 8;
      } else {
        rectFullscreenBtn = null;
      }

      if (record.bestValue > 0) {
        fillFittedText(ctx, `纪录 ${formatMoney(record.bestValue)}`, rightEdgeForRec, r1Y + 0.5, 112, 11.5, {
          align: 'right',
          weight: 700,
          color: '#A8A29E',
        });
      }

      // Row 2: Giant Infinite Valuation + Live Rank & Beat-Rate
      const r2Y = y + 58;
      const valText = formatMoney(displayValue);
      fillFittedText(ctx, valText, x + 16, r2Y, w * 0.54, 28, {
        align: 'left',
        weight: 900,
        color: displayValue >= 1e6 ? '#FDE047' : '#FFFBEB',
      });

      const rank = getRankTitle(displayValue);
      const beat = computeBeatPct(displayValue);
      fillFittedText(ctx, rank.title, x + w - 14, r2Y - 8, w * 0.42, 13, {
        align: 'right',
        weight: 900,
        color: rank.color,
      });
      const subRight =
        displayValue > 0
          ? `超越 ${beat.toFixed(1)}% 铲墙人`
          : curTheme.name;
      fillFittedText(ctx, subRight, x + w - 14, r2Y + 11, w * 0.44, 11, {
        align: 'right',
        weight: 700,
        color: '#A8A29E',
      });

      ctx.restore();
    },

    drawSummaryCard(ctx, w, h, safe) {
      ctx.save();
      ctx.fillStyle = 'rgba(6, 5, 4, 0.80)';
      ctx.fillRect(0, 0, w, h);

      const safeTop = Math.max(20, safe ? safe.top : 24);
      const safeBot = Math.min(h - 20, safe ? safe.bottom : h - 24);
      const availH = safeBot - safeTop;
      const cardW = Math.min(340, w - 34);
      const cardH = Math.min(purePosterMode ? 430 : 482, availH - 16);
      const cardX = (w - cardW) * 0.5;
      const cardY = safeTop + (availH - cardH) * 0.5;
      const cx = cardX + cardW * 0.5;

      // Card body
      roundRectPath(ctx, cardX, cardY, cardW, cardH, 26);
      ctx.fillStyle = '#120E0B';
      ctx.fill();
      ctx.strokeStyle = cashedOutSafely ? '#FDE047' : 'rgba(251, 113, 133, 0.82)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Top gold accent gleam
      ctx.fillStyle = cashedOutSafely ? '#FDE047' : '#FB7185';
      roundRectPath(ctx, cx - 72, cardY + 2, 144, 3.5, 2);
      ctx.fill();

      // 1. Status stamp pill
      const statusText = cashedOutSafely
        ? '安全套现 · 满载而归'
        : curDisasterKind === 'pipe'
          ? '铲爆老水管 · 物业封场'
          : '挖穿承重墙 · 物业封场';
      drawBadge(ctx, cx, cardY + 34, statusText, {
        bg: cashedOutSafely ? 'rgba(250, 204, 21, 0.16)' : 'rgba(244, 63, 94, 0.18)',
        color: cashedOutSafely ? '#FDE047' : '#FDA4AF',
        border: cashedOutSafely ? 'rgba(253, 224, 71, 0.55)' : 'rgba(251, 113, 133, 0.55)',
        fontSize: 12.5,
        h: 28,
        padX: 14,
      });

      // 2. Giant Hero Valuation
      const headlineVal = cashedOutSafely ? totalValue : peakValue;
      const rank = getRankTitle(headlineVal);
      const beat = computeBeatPct(headlineVal);

      fillFittedText(ctx, cashedOutSafely ? '最终到手身价' : '本轮巅峰最高身价', cx, cardY + 68, cardW - 40, 12.5, {
        weight: 700,
        color: '#A8A29E',
      });
      fillFittedText(ctx, formatMoney(headlineVal), cx, cardY + 112, cardW - 36, 44, {
        weight: 900,
        color: cashedOutSafely ? '#FDE047' : '#FFFBEB',
      });
      fillFittedText(
        ctx,
        `${rank.title} · 超越全网 ${beat.toFixed(1)}% 铲墙人`,
        cx,
        cardY + 150,
        cardW - 36,
        13.5,
        { weight: 800, color: rank.color },
      );

      if (!cashedOutSafely) {
        fillFittedText(
          ctx,
          `赔付修墙费后实留 ${formatMoney(totalValue)}`,
          cx,
          cardY + 172,
          cardW - 40,
          12,
          { weight: 700, color: '#FDA4AF' },
        );
      } else if (isNewRecord) {
        drawBadge(ctx, cx, cardY + 174, '★ 刷新个人最高身价纪录！', {
          bg: 'rgba(16, 185, 129, 0.20)',
          color: '#6EE7B7',
          border: 'rgba(52, 211, 153, 0.48)',
          fontSize: 11.5,
          h: 22,
        });
      }

      // 3. Clean 3-Column Trophy Stats Strip
      const statY = cardY + 200;
      const statH = 74;
      const statX = cardX + 18;
      const statW = cardW - 36;
      roundRectPath(ctx, statX, statY, statW, statH, 16);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(212, 175, 55, 0.22)';
      ctx.lineWidth = 1;
      ctx.stroke();

      const cols = [
        { label: '掘进深度', val: `第 ${Math.max(1, peakDepth)} 层`, col: '#FEF3C7' },
        { label: '最高暴击', val: `×${bestMultThisRun.toFixed(1)}`, col: '#FDE047' },
        {
          label: '最稀出货',
          val: rarestRelicThisRun ? `${rarestRelicThisRun.rarity} 级` : 'N 级',
          col: rarestRelicThisRun ? rarestRelicThisRun.color : '#CBD5E1',
        },
      ];
      const cw = statW / 3;
      for (let i = 0; i < 3; i++) {
        const colCx = statX + cw * (i + 0.5);
        fillFittedText(ctx, cols[i].label, colCx, statY + 22, cw - 10, 11.5, {
          weight: 700,
          color: '#A8A29E',
        });
        fillFittedText(ctx, cols[i].val, colCx, statY + 49, cw - 10, 18, {
          weight: 900,
          color: cols[i].col,
        });
        if (i < 2) {
          ctx.fillStyle = 'rgba(212, 175, 55, 0.20)';
          ctx.fillRect(statX + cw * (i + 1), statY + 16, 1, statH - 32);
        }
      }

      // 4. Rarest Discovery + Viral Challenge Hook
      const hookY = statY + statH + 24;
      const rareLine = rarestRelicThisRun
        ? `核心战利品：${rarestRelicThisRun.name}（概率 ${rarestRelicThisRun.probText}）`
        : disasterReason;
      fillFittedText(ctx, rareLine, cx, hookY, cardW - 36, 12.5, {
        weight: 800,
        color: '#E7E5E4',
      });

      const challengeLine = cashedOutSafely
        ? `我连铲 ${Math.max(1, peakDepth)} 层老墙狂赚 ${formatMoney(totalValue)}，你敢铲到第几层？`
        : `差一步封神却${curDisasterKind === 'pipe' ? '铲爆老水管' : '挖穿承重墙'}，谁来替我雪耻！`;
      fillFittedText(ctx, challengeLine, cx, hookY + 24, cardW - 32, 13, {
        weight: 800,
        color: '#FDE68A',
      });

      // 5. Actions OR Pure Screenshot Poster Signature
      if (!purePosterMode) {
        const btnY = cardY + cardH - 106;
        const btnW = cardW - 36;
        const btnH = 46;
        rectReplay = { x: cardX + 18, y: btnY, w: btnW, h: btnH };
        drawPillButton(ctx, rectReplay, '换堵老墙 · 再铲一轮', {
          bg: '#D97706',
          text: '#FFFBEB',
          border: 'rgba(254, 240, 138, 0.92)',
          fontSize: 16,
          radius: 23,
          shimmer: totalTime,
        });

        rectPosterToggle = { x: cardX + 36, y: btnY + 56, w: cardW - 72, h: 34 };
        roundRectPath(ctx, rectPosterToggle.x, rectPosterToggle.y, rectPosterToggle.w, rectPosterToggle.h, 17);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.26)';
        ctx.lineWidth = 1;
        ctx.stroke();
        fillFittedText(ctx, '隐藏按钮 · 生成纯净战报截图', cx, rectPosterToggle.y + 17, rectPosterToggle.w - 20, 12.5, {
          weight: 700,
          color: '#FDE68A',
        });
      } else {
        const sigY = cardY + cardH - 58;
        ctx.fillStyle = 'rgba(212, 175, 55, 0.28)';
        ctx.fillRect(cardX + 28, sigY - 18, cardW - 56, 1);
        fillFittedText(ctx, '一铲暴富：刮墙灰', cx, sigY + 4, cardW - 40, 14.5, {
          weight: 900,
          color: '#FDE047',
        });
        fillFittedText(ctx, '直接开刮 · 概率翻倍无限身价 · 敢来破纪录吗？', cx, sigY + 24, cardW - 36, 11.5, {
          weight: 700,
          color: '#A8A29E',
        });
        fillFittedText(ctx, '轻触任意处返回按钮', cx, cardY + cardH + 18, w - 40, 11.5, {
          weight: 600,
          color: 'rgba(168, 162, 158, 0.78)',
        });
      }

      ctx.restore();
    },
  };
}
