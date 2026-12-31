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

const WALL_W = 360;
const WALL_H = 440;
const GRID_COLS = 18;
const GRID_ROWS = 22;
const GRID_TOTAL = GRID_COLS * GRID_ROWS;
const CORE_SIZE = 94;
const CORE_GRID_N = 6;
const CORE_GRID_TOTAL = CORE_GRID_N * CORE_GRID_N;
const STORAGE_KEY = 'wall_scraper_blind_deduction_v2';

// 6 nostalgic plaster layers cycling across infinite stages
const WALL_THEMES = [
  {
    name: '80年代老宅白灰',
    plasterTop: '#EAE3D2',
    plasterMid: '#DDD4BE',
    plasterBot: '#CBC0A7',
    speckDark: 'rgba(92, 78, 56, 0.22)',
    speckLight: 'rgba(255, 253, 245, 0.55)',
    crackColor: 'rgba(110, 96, 76, 0.34)',
    dadoColor: null,
    stencil: '拆',
    chipColor: '#E8E0CE',
    chipBack: '#B8AD94',
  },
  {
    name: '筒子楼青灰腻子',
    plasterTop: '#CFD6D2',
    plasterMid: '#BBC4BF',
    plasterBot: '#A4B0AA',
    speckDark: 'rgba(54, 68, 62, 0.22)',
    speckLight: 'rgba(248, 252, 250, 0.5)',
    crackColor: 'rgba(65, 80, 74, 0.34)',
    dadoColor: 'rgba(72, 118, 92, 0.26)',
    stencil: '盲刮',
    chipColor: '#C5CFC9',
    chipBack: '#8E9C94',
  },
  {
    name: '红砖厂房老粉墙',
    plasterTop: '#E4CEBF',
    plasterMid: '#D4B9A6',
    plasterBot: '#BC9D87',
    speckDark: 'rgba(104, 58, 38, 0.24)',
    speckLight: 'rgba(255, 246, 238, 0.45)',
    crackColor: 'rgba(112, 62, 42, 0.35)',
    dadoColor: null,
    stencil: '暗格',
    chipColor: '#DFC6B5',
    chipBack: '#A7846C',
  },
  {
    name: '复古半墙绿漆面',
    plasterTop: '#E9E6DC',
    plasterMid: '#DEDAD0',
    plasterBot: '#CFC9BC',
    speckDark: 'rgba(60, 82, 68, 0.20)',
    speckLight: 'rgba(255, 255, 252, 0.5)',
    crackColor: 'rgba(76, 98, 84, 0.32)',
    dadoColor: 'rgba(46, 114, 78, 0.32)',
    stencil: '寻宝',
    chipColor: '#DCE2D8',
    chipBack: '#8FA896',
  },
  {
    name: '秘室金粉灰泥层',
    plasterTop: '#DCD1AF',
    plasterMid: '#C3B488',
    plasterBot: '#A29164',
    speckDark: 'rgba(84, 64, 24, 0.24)',
    speckLight: 'rgba(254, 243, 199, 0.55)',
    crackColor: 'rgba(92, 70, 22, 0.40)',
    dadoColor: null,
    stencil: '封泥',
    chipColor: '#D6C89E',
    chipBack: '#928052',
  },
  {
    name: '深层龙脉玄岩灰',
    plasterTop: '#BEC7D0',
    plasterMid: '#99A5B2',
    plasterBot: '#768392',
    speckDark: 'rgba(24, 34, 48, 0.26)',
    speckLight: 'rgba(253, 224, 71, 0.36)',
    crackColor: 'rgba(253, 224, 71, 0.30)',
    dadoColor: null,
    stencil: '深渊',
    chipColor: '#B2BCC6',
    chipBack: '#606D7B',
  },
];

// Ambiguous poker-face base patterns (shared identically by BOTH Reward & Trap walls!)
const BASE_PATTERNS = [
  { id: 'brick_vault', label: '红砖暗门' },
  { id: 'retro_paper', label: '旧报封墙' },
  { id: 'steel_box', label: '铁皮暗箱' },
  { id: 'stone_seal', label: '古石封壁' },
];

// 4 corner pockets + 4 edge pockets for unpredictable "最后一小角" suspense
const CORNER_SLOTS = [
  { id: 'TL', cx: 68, cy: 76, label: '左上角' },
  { id: 'TR', cx: 292, cy: 76, label: '右上角' },
  { id: 'BL', cx: 68, cy: 364, label: '左下角' },
  { id: 'BR', cx: 292, cy: 364, label: '右下角' },
];

const EDGE_SLOTS = [
  { id: 'ML', cx: 66, cy: 220, label: '左侧暗缝' },
  { id: 'MR', cx: 294, cy: 220, label: '右侧暗缝' },
  { id: 'TOP', cx: 180, cy: 78, label: '顶梁暗槽' },
  { id: 'BOT', cx: 180, cy: 362, label: '墙脚暗槽' },
];

// 5-tier transparent gacha rewards (sum = 100%)
const RELIC_TIERS = [
  {
    id: 'N',
    rarity: 'N',
    probText: '45%',
    weight: 45,
    name: '红砖缝旧钞',
    color: '#CBD5E1',
    glow: '#94A3B8',
    mult: 1.0,
    tag: '旧钞',
  },
  {
    id: 'R',
    rarity: 'R',
    probText: '30%',
    weight: 30,
    name: '墙洞私房钱',
    color: '#38BDF8',
    glow: '#0EA5E9',
    mult: 2.5,
    tag: '厚钞',
  },
  {
    id: 'SR',
    rarity: 'SR',
    probText: '15%',
    weight: 15,
    name: '民国大黄鱼金条',
    color: '#C084FC',
    glow: '#A855F7',
    mult: 6.5,
    tag: '足金',
  },
  {
    id: 'SSR',
    rarity: 'SSR',
    probText: '7.5%',
    weight: 7.5,
    name: '帝王绿翡翠金库',
    color: '#FDE047',
    glow: '#F59E0B',
    mult: 18.0,
    tag: '帝王绿',
  },
  {
    id: 'UR',
    rarity: 'UR',
    probText: '2.5%',
    weight: 2.5,
    name: '失落龙脉维度金库',
    color: '#FB7185',
    glow: '#F43F5E',
    mult: 55.0,
    tag: '龙脉',
  },
];

const TIER_RANK_ORDER = { N: 1, R: 2, SR: 3, SSR: 4, UR: 5 };

// 4 hilarious, instantly-recognizable hazard traps ("结束")
const TRAP_TYPES = [
  {
    id: 'bomb',
    name: '墙内定时暗雷',
    stamp: '刮中定时暗雷 · 挑战结束！',
    sub: '差点炸翻整栋楼，见好就跳才是王道！',
    badge: '💥 暗雷引爆',
    color: '#FB7185',
  },
  {
    id: 'pipe',
    name: '高压主水管爆点',
    stamp: '铲爆高压水管 · 挑战结束！',
    sub: '整栋楼停水，物业紧急拉闸封场！',
    badge: '💦 高压爆管',
    color: '#38BDF8',
  },
  {
    id: 'voltage',
    name: '380V 裸露电箱',
    stamp: '触碰高压电箱 · 挑战结束！',
    sub: '滋滋冒蓝火，全楼直接跳闸！',
    badge: '⚡ 380V 爆电',
    color: '#FDE047',
  },
  {
    id: 'rebar',
    name: '承重墙禁拆红印',
    stamp: '挖穿承重墙 · 挑战结束！',
    sub: '钢筋露头触发红牌，立刻停工！',
    badge: '🧱 承重红牌',
    color: '#F87171',
  },
];

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

// Stage reward probability (Stage 1 warm-up = 100% reward, gradually intensifies down to 52% reward / 48% trap)
function getRewardProbability(stage) {
  if (stage <= 1) return 1.0;
  if (stage === 2) return 0.76;
  if (stage === 3) return 0.70;
  if (stage === 4) return 0.65;
  if (stage <= 7) return 0.60;
  if (stage <= 12) return 0.55;
  return 0.52;
}

function getStageBaseReward(stage) {
  return 1000 * Math.pow(1.42, Math.max(0, stage - 1));
}

function pickWeightedTier(stage) {
  const luckBoost = Math.min(2.2, 1 + Math.max(0, stage - 1) * 0.09);
  const weights = RELIC_TIERS.map((t) => {
    if (t.id === 'SSR' || t.id === 'UR') return t.weight * luckBoost;
    if (t.id === 'SR') return t.weight * (1 + (luckBoost - 1) * 0.55);
    return t.weight;
  });
  const sum = weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * sum;
  for (let i = 0; i < RELIC_TIERS.length; i++) {
    r -= weights[i];
    if (r <= 0) return RELIC_TIERS[i];
  }
  return RELIC_TIERS[0];
}

// Infinite escalating ¥ formatter (¥ → 万 → 亿 → 兆 → 京 → 垓 → 科学计数)
export function formatMoney(val) {
  if (!Number.isFinite(val) || val <= 0) return '¥0';
  if (val < 1e4) return `¥${Math.round(val).toLocaleString('en-US')}`;
  if (val < 1e8) return `¥${(val / 1e4).toFixed(val < 1e5 ? 2 : 1)}万`;
  if (val < 1e12) return `¥${(val / 1e8).toFixed(val < 1e9 ? 2 : 1)}亿`;
  if (val < 1e16) return `¥${(val / 1e12).toFixed(val < 1e13 ? 2 : 1)}兆`;
  if (val < 1e20) return `¥${(val / 1e16).toFixed(val < 1e17 ? 2 : 1)}京`;
  if (val < 1e24) return `¥${(val / 1e20).toFixed(val < 1e21 ? 2 : 1)}垓`;
  const exp = Math.floor(Math.log10(val));
  const mant = val / Math.pow(10, exp);
  return `¥${mant.toFixed(2)}e${exp}`;
}

function getBeatPercent(val, stage) {
  const score = Math.max(0, Math.log10(Math.max(10, val)) * 12 + stage * 2.4);
  if (score <= 18) return '12.5%';
  const pct = 100 - 85 * Math.exp(-(score - 16) * 0.055);
  return `${clamp(pct, 12.5, 99.99).toFixed(pct > 99.5 ? 2 : 1)}%`;
}

function getTitleInfo(val, dodgeCount) {
  if (val >= 1e16) return { title: '宇宙拆迁之神', col: '#FB7185' };
  if (val >= 1e12) return { title: '万兆盲刮至尊', col: '#F472B6' };
  if (val >= 1e8) return { title: '百亿拆弹墙王', col: '#FDE047' };
  if (val >= 1e6) return { title: '百万摸金校尉', col: '#F59E0B' };
  if (val >= 1e5) return { title: '黄金老墙判官', col: '#38BDF8' };
  if (dodgeCount >= 3) return { title: '极限排雷神手', col: '#34D399' };
  if (val >= 1e4) return { title: '进阶刮灰猎人', col: '#A7F3D0' };
  return { title: '盲刮小学徒', col: '#E7E5E4' };
}

function loadRecord() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      return {
        bestValue: Number(p.bestValue) || 0,
        bestStage: Number(p.bestStage) || 0,
        bestDodge: Number(p.bestDodge) || 0,
      };
    }
  } catch (_) {}
  return { bestValue: 0, bestStage: 0, bestDodge: 0 };
}

function saveRecord(rec) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(rec));
  } catch (_) {}
}

// ---------- Procedural ASMR Audio Engine (Zero External Assets) ----------
function createScraperAudio() {
  let ctx = null;
  let noiseBuf = null;
  let muted = false;
  let lastScrapeAt = 0;

  function ensure() {
    if (muted) return null;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!ctx) ctx = new AC();
      if (ctx.state === 'suspended') ctx.resume();
      if (!noiseBuf && ctx) {
        const len = Math.floor(ctx.sampleRate * 0.45);
        noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
        const ch = noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) {
          ch[i] = (Math.random() * 2 - 1) * (0.65 + 0.35 * Math.sin(i * 0.09));
        }
      }
      return ctx;
    } catch (_) {
      return null;
    }
  }

  function playScrape(intensity = 0.8) {
    const nowMs = performance.now();
    if (nowMs - lastScrapeAt < 52) return;
    lastScrapeAt = nowMs;
    const ac = ensure();
    if (!ac || !noiseBuf) return;
    try {
      const t = ac.currentTime;
      const src = ac.createBufferSource();
      src.buffer = noiseBuf;
      src.playbackRate.value = 0.88 + Math.random() * 0.36;

      const bp = ac.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1250 + Math.random() * 750, t);
      bp.Q.value = 2.0;

      const hp = ac.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 520;

      const g = ac.createGain();
      const vol = clamp(intensity * 0.14, 0.04, 0.18);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.085);

      src.connect(bp);
      bp.connect(hp);
      hp.connect(g);
      g.connect(ac.destination);
      src.start(t, Math.random() * 0.15, 0.10);
    } catch (_) {}
  }

  function playPeekPulse() {
    const ac = ensure();
    if (!ac) return;
    try {
      const t = ac.currentTime;
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(340, t);
      o.frequency.exponentialRampToValueAtTime(480, t + 0.12);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      o.connect(g);
      g.connect(ac.destination);
      o.start(t);
      o.stop(t + 0.18);
    } catch (_) {}
  }

  function playReveal(tierId) {
    const ac = ensure();
    if (!ac) return;
    try {
      const t = ac.currentTime;
      const chords = {
        N: [523.25, 659.25],
        R: [587.33, 739.99, 880],
        SR: [523.25, 659.25, 783.99, 1046.5],
        SSR: [523.25, 659.25, 783.99, 1046.5, 1318.5],
        UR: [440, 554.37, 659.25, 880, 1108.73, 1318.5, 1760],
      };
      const notes = chords[tierId] || chords.N;
      notes.forEach((freq, idx) => {
        const o = ac.createOscillator();
        const g = ac.createGain();
        o.type = tierId === 'UR' || tierId === 'SSR' ? 'triangle' : 'sine';
        const st = t + idx * 0.045;
        o.frequency.setValueAtTime(freq, st);
        g.gain.setValueAtTime(0.001, st);
        g.gain.linearRampToValueAtTime(0.13, st + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, st + 0.44);
        o.connect(g);
        g.connect(ac.destination);
        o.start(st);
        o.stop(st + 0.46);
      });
    } catch (_) {}
  }

  function playDodgeWin() {
    const ac = ensure();
    if (!ac) return;
    try {
      const t = ac.currentTime;
      [659.25, 880, 1174.66].forEach((freq, idx) => {
        const o = ac.createOscillator();
        const g = ac.createGain();
        o.type = 'triangle';
        const st = t + idx * 0.055;
        o.frequency.setValueAtTime(freq, st);
        g.gain.setValueAtTime(0.001, st);
        g.gain.linearRampToValueAtTime(0.12, st + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, st + 0.32);
        o.connect(g);
        g.connect(ac.destination);
        o.start(st);
        o.stop(st + 0.34);
      });
    } catch (_) {}
  }

  function playMissedReward() {
    const ac = ensure();
    if (!ac) return;
    try {
      const t = ac.currentTime;
      [440, 349.23, 293.66].forEach((freq, idx) => {
        const o = ac.createOscillator();
        const g = ac.createGain();
        o.type = 'sawtooth';
        const st = t + idx * 0.07;
        o.frequency.setValueAtTime(freq, st);
        g.gain.setValueAtTime(0.001, st);
        g.gain.linearRampToValueAtTime(0.08, st + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, st + 0.25);
        o.connect(g);
        g.connect(ac.destination);
        o.start(st);
        o.stop(st + 0.27);
      });
    } catch (_) {}
  }

  function playDisaster(kind) {
    const ac = ensure();
    if (!ac) return;
    try {
      const t = ac.currentTime;
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = kind === 'voltage' ? 'square' : 'sawtooth';
      o.frequency.setValueAtTime(kind === 'voltage' ? 280 : 180, t);
      o.frequency.exponentialRampToValueAtTime(38, t + 0.55);
      g.gain.setValueAtTime(0.20, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.62);
      o.connect(g);
      g.connect(ac.destination);
      o.start(t);
      o.stop(t + 0.65);

      if (noiseBuf) {
        const src = ac.createBufferSource();
        src.buffer = noiseBuf;
        const bp = ac.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = kind === 'pipe' ? 960 : 520;
        const ng = ac.createGain();
        ng.gain.setValueAtTime(0.24, t);
        ng.gain.exponentialRampToValueAtTime(0.001, t + 0.58);
        src.connect(bp);
        bp.connect(ng);
        ng.connect(ac.destination);
        src.start(t, 0, 0.45);
      }
    } catch (_) {}
  }

  return {
    playScrape,
    playPeekPulse,
    playReveal,
    playDodgeWin,
    playMissedReward,
    playDisaster,
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
  };
}

// ---------- Offscreen Wall Painting Helpers ----------
function makeOffscreen(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { c, g: c.getContext('2d') };
}

function paintPlasterLayer(g, w, h, theme, stage) {
  g.clearRect(0, 0, w, h);

  // Base aged plaster gradient
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, theme.plasterTop);
  grad.addColorStop(0.55, theme.plasterMid);
  grad.addColorStop(1, theme.plasterBot);
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);

  // Optional retro green half-wall wainscot dado
  if (theme.dadoColor) {
    g.fillStyle = theme.dadoColor;
    g.fillRect(0, h * 0.56, w, h * 0.44);
    g.fillStyle = 'rgba(255,255,255,0.22)';
    g.fillRect(0, h * 0.56 - 2, w, 3);
  }

  // Deterministic pseudo-random specks, damp stains, and plaster pores
  let seed = stage * 7919 + 413;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 6; i++) {
    const sx = rnd() * w;
    const sy = rnd() * h;
    const sr = 38 + rnd() * 64;
    const rg = g.createRadialGradient(sx, sy, 4, sx, sy, sr);
    rg.addColorStop(0, 'rgba(90, 74, 52, 0.11)');
    rg.addColorStop(1, 'rgba(90, 74, 52, 0)');
    g.fillStyle = rg;
    g.beginPath();
    g.arc(sx, sy, sr, 0, Math.PI * 2);
    g.fill();
  }

  for (let i = 0; i < 240; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const r = 0.7 + rnd() * 1.9;
    g.fillStyle = i % 3 === 0 ? theme.speckLight : theme.speckDark;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }

  // Hairline plaster cracks
  g.strokeStyle = theme.crackColor;
  g.lineWidth = 1.15;
  for (let c = 0; c < 4; c++) {
    let cx = 36 + rnd() * (w - 72);
    let cy = 36 + rnd() * (h - 72);
    g.beginPath();
    g.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) {
      cx += (rnd() - 0.5) * 44;
      cy += 10 + rnd() * 26;
      g.lineTo(cx, cy);
    }
    g.stroke();
  }

  // Faint corner search brackets painted onto plaster (hinting "check the corners!")
  g.save();
  g.strokeStyle = 'rgba(120, 88, 56, 0.18)';
  g.lineWidth = 1.5;
  const pad = 22;
  const arm = 16;
  const corners = [
    [pad, pad, 1, 1],
    [w - pad, pad, -1, 1],
    [pad, h - pad, 1, -1],
    [w - pad, h - pad, -1, -1],
  ];
  for (const [x, y, dx, dy] of corners) {
    g.beginPath();
    g.moveTo(x + dx * arm, y);
    g.lineTo(x, y);
    g.lineTo(x, y + dy * arm);
    g.stroke();
  }
  g.restore();

  // Nostalgic faded red stencil stamp in center ("拆" / "盲刮" / etc.)
  g.save();
  g.translate(w * 0.5, h * 0.48);
  g.rotate(-0.06);
  g.strokeStyle = 'rgba(180, 44, 36, 0.25)';
  g.fillStyle = 'rgba(180, 44, 36, 0.22)';
  g.lineWidth = 4;
  g.beginPath();
  g.arc(0, 0, 56, 0, Math.PI * 2);
  g.stroke();
  g.font = '900 44px "PingFang SC", "Microsoft YaHei", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(theme.stencil, 0, 2);
  g.restore();

  // Subtle top bevel & side vignette
  const edgeG = g.createLinearGradient(0, 0, w, 0);
  edgeG.addColorStop(0, 'rgba(0,0,0,0.09)');
  edgeG.addColorStop(0.06, 'rgba(0,0,0,0)');
  edgeG.addColorStop(0.94, 'rgba(0,0,0,0)');
  edgeG.addColorStop(1, 'rgba(0,0,0,0.11)');
  g.fillStyle = edgeG;
  g.fillRect(0, 0, w, h);
}

// Poker-face ambiguous base masonry (IDENTICAL for Reward & Trap so player must deduce by scraping!)
function paintAmbiguousBaseLayer(g, w, h, pattern, stage) {
  g.clearRect(0, 0, w, h);

  // Warm dark masonry foundation
  const bg = g.createLinearGradient(0, 0, 0, h);
  if (pattern.id === 'steel_box') {
    bg.addColorStop(0, '#27272A');
    bg.addColorStop(1, '#18181B');
  } else if (pattern.id === 'stone_seal') {
    bg.addColorStop(0, '#292524');
    bg.addColorStop(1, '#161311');
  } else {
    bg.addColorStop(0, '#2D1C17');
    bg.addColorStop(1, '#190F0C');
  }
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);

  // Brick masonry rows
  const brickH = 26;
  const brickW = 54;
  for (let row = 0; row * brickH < h; row++) {
    const offset = (row % 2) * (brickW * 0.5);
    for (let col = -1; col * brickW < w + brickW; col++) {
      const bx = col * brickW + offset;
      const by = row * brickH;
      const shade = ((row * 17 + col * 31 + stage * 7) % 13) - 6;
      if (pattern.id === 'steel_box') {
        g.fillStyle = `rgb(${56 + shade}, ${60 + shade}, ${68 + shade})`;
      } else if (pattern.id === 'stone_seal') {
        g.fillStyle = `rgb(${68 + shade}, ${62 + shade}, ${54 + shade})`;
      } else {
        g.fillStyle = `rgb(${84 + shade * 2}, ${46 + shade}, ${36 + shade})`;
      }
      g.fillRect(bx + 2, by + 2, brickW - 4, brickH - 4);
    }
  }

  // Center ambiguous vault / decoy plaque (creates intense "is it treasure or trap?" suspense!)
  const cx = w * 0.5;
  const cy = h * 0.5;
  g.save();
  roundRectPath(g, cx - 82, cy - 64, 164, 128, 16);
  g.fillStyle = 'rgba(20, 16, 14, 0.72)';
  g.fill();
  g.strokeStyle = 'rgba(212, 175, 55, 0.34)';
  g.lineWidth = 2;
  g.stroke();

  // Four rivets on decoy vault plate
  const rv = [
    [-68, -50],
    [68, -50],
    [-68, 50],
    [68, 50],
  ];
  g.fillStyle = 'rgba(212, 175, 55, 0.45)';
  for (const [rx, ry] of rv) {
    g.beginPath();
    g.arc(cx + rx, cy + ry, 3.5, 0, Math.PI * 2);
    g.fill();
  }

  // Large mysterious "?" embossing
  g.fillStyle = 'rgba(253, 230, 138, 0.30)';
  g.font = '900 44px "PingFang SC", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('?', cx, cy - 8);

  g.fillStyle = 'rgba(231, 229, 228, 0.58)';
  g.font = '800 12px "PingFang SC", sans-serif';
  g.fillText('继续刮角落 · 找真相印记', cx, cy + 32);
  g.restore();

  // Subtle decorative wiring / seams running neutrally toward all 4 corners (keeps player guessing!)
  g.save();
  g.strokeStyle = 'rgba(214, 198, 168, 0.16)';
  g.lineWidth = 2;
  g.setLineDash([5, 5]);
  for (const slot of CORNER_SLOTS) {
    g.beginPath();
    g.moveTo(cx, cy);
    g.lineTo(slot.cx, slot.cy);
    g.stroke();
  }
  g.setLineDash([]);
  g.restore();

  // Inner masonry vignette
  const vig = g.createRadialGradient(cx, cy, 45, cx, cy, w * 0.72);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.44)');
  g.fillStyle = vig;
  g.fillRect(0, 0, w, h);
}

// Paint a razor-distinct 94x94 Truth Core at (cx, cy) so even a 25% peek tells attentive players Gold vs Danger!
function paintTruthCore(g, slot, isTrap, tier, trap) {
  const cx = slot.cx;
  const cy = slot.cy;
  const half = CORE_SIZE * 0.5;

  g.save();
  g.translate(cx, cy);

  if (!isTrap) {
    // --- REWARD TRUTH CORE: Warm Golden Glow + Jewel/Gold Emblem ---
    const halo = g.createRadialGradient(0, 0, 8, 0, 0, half + 18);
    halo.addColorStop(0, tier.color);
    halo.addColorStop(0.55, 'rgba(250, 204, 21, 0.34)');
    halo.addColorStop(1, 'rgba(250, 204, 21, 0)');
    g.fillStyle = halo;
    g.beginPath();
    g.arc(0, 0, half + 18, 0, Math.PI * 2);
    g.fill();

    // Ornate golden treasure plaque border (unmistakably REWARD when peeking!)
    roundRectPath(g, -half, -half, CORE_SIZE, CORE_SIZE, 16);
    const bg = g.createLinearGradient(-half, -half, half, half);
    bg.addColorStop(0, '#422006');
    bg.addColorStop(0.5, '#78350F');
    bg.addColorStop(1, '#291506');
    g.fillStyle = bg;
    g.fill();
    g.strokeStyle = '#FDE047';
    g.lineWidth = 3.2;
    g.stroke();

    // Inner bright gold shimmer ring
    roundRectPath(g, -half + 5, -half + 5, CORE_SIZE - 10, CORE_SIZE - 10, 12);
    g.strokeStyle = tier.color;
    g.lineWidth = 1.6;
    g.stroke();

    // Mini icon art by tier
    if (tier.id === 'N' || tier.id === 'R') {
      roundRectPath(g, -28, -22, 56, 30, 5);
      g.fillStyle = tier.id === 'R' ? '#DC2626' : '#059669';
      g.fill();
      g.strokeStyle = '#FEF08A';
      g.lineWidth = 1.8;
      g.stroke();
      g.fillStyle = '#FEF3C7';
      g.fillRect(-8, -22, 16, 30);
      g.fillStyle = '#7F1D1D';
      g.font = '900 13px "PingFang SC", sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('¥', 0, -7);
    } else if (tier.id === 'SR') {
      // Gold bullion trapezoid
      g.beginPath();
      g.moveTo(-30, 10);
      g.lineTo(30, 10);
      g.lineTo(22, -18);
      g.lineTo(-22, -18);
      g.closePath();
      const gg = g.createLinearGradient(-26, -18, 26, 12);
      gg.addColorStop(0, '#FEF08A');
      gg.addColorStop(0.5, '#F59E0B');
      gg.addColorStop(1, '#FDE047');
      g.fillStyle = gg;
      g.fill();
      g.strokeStyle = '#FFFBEB';
      g.lineWidth = 1.8;
      g.stroke();
      g.fillStyle = '#78350F';
      g.font = '900 11px "PingFang SC", sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('足金', 0, -4);
    } else if (tier.id === 'SSR') {
      // Faceted Imperial Emerald
      g.beginPath();
      g.moveTo(0, -28);
      g.lineTo(24, -10);
      g.lineTo(18, 16);
      g.lineTo(-18, 16);
      g.lineTo(-24, -10);
      g.closePath();
      const eg = g.createLinearGradient(-20, -28, 20, 18);
      eg.addColorStop(0, '#D1FAE5');
      eg.addColorStop(0.4, '#10B981');
      eg.addColorStop(1, '#047857');
      g.fillStyle = eg;
      g.fill();
      g.strokeStyle = '#FDE047';
      g.lineWidth = 2.2;
      g.stroke();
    } else {
      // UR Cosmic Star Seal
      g.beginPath();
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6;
        const r = i % 2 === 0 ? 25 : 13;
        if (i === 0) g.moveTo(Math.cos(a) * r, Math.sin(a) * r - 4);
        else g.lineTo(Math.cos(a) * r, Math.sin(a) * r - 4);
      }
      g.closePath();
      g.fillStyle = '#FDE047';
      g.fill();
      g.strokeStyle = '#FB7185';
      g.lineWidth = 2;
      g.stroke();
    }

    // Bottom crisp "奖 · SSR" pill
    g.fillStyle = 'rgba(12, 10, 8, 0.84)';
    roundRectPath(g, -36, 18, 72, 20, 10);
    g.fill();
    g.fillStyle = tier.color;
    g.font = '900 12px "PingFang SC", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(`奖 · ${tier.rarity}`, 0, 28);
  } else {
    // --- TRAP TRUTH CORE: High-Contrast Hazard Stripes + Distinct Danger Emblem ---
    const halo = g.createRadialGradient(0, 0, 8, 0, 0, half + 16);
    halo.addColorStop(0, 'rgba(244, 63, 94, 0.65)');
    halo.addColorStop(1, 'rgba(244, 63, 94, 0)');
    g.fillStyle = halo;
    g.beginPath();
    g.arc(0, 0, half + 16, 0, Math.PI * 2);
    g.fill();

    // Hazard diagonal black-yellow warning frame (unmistakably DANGER if you peek even 25%!)
    roundRectPath(g, -half, -half, CORE_SIZE, CORE_SIZE, 16);
    g.save();
    g.clip();
    g.fillStyle = '#18181B';
    g.fillRect(-half, -half, CORE_SIZE, CORE_SIZE);
    g.strokeStyle = '#FACC15';
    g.lineWidth = 9;
    for (let s = -CORE_SIZE; s < CORE_SIZE * 2; s += 22) {
      g.beginPath();
      g.moveTo(-half + s, -half);
      g.lineTo(-half + s - CORE_SIZE, half);
      g.stroke();
    }
    g.restore();

    // Inner crimson danger core box
    roundRectPath(g, -half + 9, -half + 9, CORE_SIZE - 18, CORE_SIZE - 18, 11);
    g.fillStyle = '#7F1D1D';
    g.fill();
    g.strokeStyle = '#FCA5A5';
    g.lineWidth = 2;
    g.stroke();

    // Distinct hazard glyph
    if (trap.id === 'bomb') {
      // Classic cartoon red-lit bomb + glowing spark
      g.fillStyle = '#111827';
      g.beginPath();
      g.arc(0, -3, 18, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#F87171';
      g.lineWidth = 2;
      g.stroke();
      // Fuse + spark
      g.strokeStyle = '#FDE047';
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(8, -18);
      g.quadraticCurveTo(18, -28, 22, -22);
      g.stroke();
      g.fillStyle = '#FEF08A';
      g.beginPath();
      g.arc(22, -22, 5, 0, Math.PI * 2);
      g.fill();
    } else if (trap.id === 'pipe') {
      // Cracked blue-spouting pipe valve
      g.fillStyle = '#7C2D12';
      g.fillRect(-10, -28, 20, 44);
      g.fillStyle = '#38BDF8';
      g.beginPath();
      g.arc(0, -6, 12, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#E0F2FE';
      g.beginPath();
      g.arc(-4, -9, 4, 0, Math.PI * 2);
      g.fill();
    } else if (trap.id === 'voltage') {
      // High-voltage lightning bolt
      g.beginPath();
      g.moveTo(6, -26);
      g.lineTo(-14, -2);
      g.lineTo(0, -2);
      g.lineTo(-8, 18);
      g.lineTo(15, -8);
      g.lineTo(1, -8);
      g.closePath();
      g.fillStyle = '#FDE047';
      g.fill();
      g.strokeStyle = '#FFFBEB';
      g.lineWidth = 1.6;
      g.stroke();
    } else {
      // Crimson rebar cross-mark
      g.strokeStyle = '#E5E7EB';
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(-18, -22);
      g.lineTo(18, 12);
      g.moveTo(18, -22);
      g.lineTo(-18, 12);
      g.stroke();
    }

    // Bottom crisp "雷 · 结束" pill
    g.fillStyle = 'rgba(12, 10, 8, 0.90)';
    roundRectPath(g, -34, 16, 68, 20, 10);
    g.fill();
    g.fillStyle = '#FDA4AF';
    g.font = '900 12px "PingFang SC", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('危 · 结束', 0, 26);

    roundRectPath(g, -half, -half, CORE_SIZE, CORE_SIZE, 16);
    g.strokeStyle = '#FB7185';
    g.lineWidth = 2.6;
    g.stroke();
  }

  g.restore();
}

// Full-wall centerpiece art drawn AFTER the plaster shatters on Reward Reveal or Trap Explosion!
function drawFullRevealCenterpiece(ctx, w, h, isTrap, tier, trap, rewardAmt, totalTime) {
  const cx = w * 0.5;
  const cy = h * 0.43;
  ctx.save();

  // Darken backdrop cleanly so centerpiece shines
  ctx.fillStyle = isTrap ? 'rgba(28, 6, 10, 0.72)' : 'rgba(16, 12, 8, 0.68)';
  ctx.fillRect(0, 0, w, h);

  // Rotating sunburst beams
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(totalTime * (isTrap ? -0.45 : 0.32));
  const rayCount = isTrap ? 10 : 12;
  ctx.fillStyle = isTrap ? 'rgba(244, 63, 94, 0.14)' : 'rgba(253, 224, 71, 0.14)';
  for (let i = 0; i < rayCount; i++) {
    ctx.rotate((Math.PI * 2) / rayCount);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-14, -220);
    ctx.lineTo(14, -220);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  ctx.translate(cx, cy);

  if (!isTrap) {
    // Rich Reward Showcase
    if (tier.id === 'N' || tier.id === 'R') {
      const bills = tier.id === 'R' ? 3 : 2;
      for (let i = 0; i < bills; i++) {
        ctx.save();
        ctx.translate((i - (bills - 1) * 0.5) * 18, (i - (bills - 1) * 0.5) * 14);
        ctx.rotate((i - 0.5) * 0.12);
        roundRectPath(ctx, -74, -36, 148, 72, 8);
        ctx.fillStyle = tier.id === 'R' ? '#B91C1C' : '#047857';
        ctx.fill();
        ctx.strokeStyle = tier.id === 'R' ? '#FCA5A5' : '#6EE7B7';
        ctx.lineWidth = 2.4;
        ctx.stroke();
        ctx.fillStyle = '#FEF3C7';
        ctx.fillRect(-16, -36, 32, 72);
        ctx.fillStyle = tier.id === 'R' ? '#991B1B' : '#065F46';
        ctx.font = '900 18px "PingFang SC", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('¥100', 0, 1);
        ctx.restore();
      }
    } else if (tier.id === 'SR') {
      const bars = [
        { x: -46, y: 26, rot: -0.06 },
        { x: 46, y: 26, rot: 0.08 },
        { x: 0, y: -22, rot: -0.02 },
      ];
      for (const bar of bars) {
        ctx.save();
        ctx.translate(bar.x, bar.y);
        ctx.rotate(bar.rot);
        ctx.beginPath();
        ctx.moveTo(-58, 26);
        ctx.lineTo(58, 26);
        ctx.lineTo(44, -22);
        ctx.lineTo(-44, -22);
        ctx.closePath();
        const gg = ctx.createLinearGradient(-50, -24, 50, 28);
        gg.addColorStop(0, '#FEF08A');
        gg.addColorStop(0.45, '#F59E0B');
        gg.addColorStop(0.8, '#B45309');
        gg.addColorStop(1, '#FDE047');
        ctx.fillStyle = gg;
        ctx.fill();
        ctx.strokeStyle = '#FEF9C3';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#78350F';
        ctx.font = '900 15px "PingFang SC", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('足金 9999', 0, 2);
        ctx.restore();
      }
    } else if (tier.id === 'SSR') {
      const ingots = [
        { x: -62, y: 38, rot: -0.09 },
        { x: 62, y: 38, rot: 0.09 },
      ];
      for (const ig of ingots) {
        ctx.save();
        ctx.translate(ig.x, ig.y);
        ctx.rotate(ig.rot);
        roundRectPath(ctx, -34, -16, 68, 32, 9);
        ctx.fillStyle = '#F59E0B';
        ctx.fill();
        ctx.strokeStyle = '#FEF9C3';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      }
      ctx.beginPath();
      ctx.moveTo(0, -80);
      ctx.lineTo(56, -40);
      ctx.lineTo(62, 18);
      ctx.lineTo(32, 56);
      ctx.lineTo(-32, 56);
      ctx.lineTo(-62, 18);
      ctx.lineTo(-56, -40);
      ctx.closePath();
      const eg = ctx.createLinearGradient(-52, -80, 52, 60);
      eg.addColorStop(0, '#D1FAE5');
      eg.addColorStop(0.3, '#10B981');
      eg.addColorStop(0.7, '#047857');
      eg.addColorStop(1, '#34D399');
      ctx.fillStyle = eg;
      ctx.fill();
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 3.5;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.42)';
      ctx.beginPath();
      ctx.moveTo(0, -76);
      ctx.lineTo(22, -40);
      ctx.lineTo(-22, -40);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FFFBEB';
      ctx.font = '900 22px "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('帝王绿', 0, 2);
    } else {
      const vortex = ctx.createRadialGradient(0, 0, 10, 0, 0, 108);
      vortex.addColorStop(0, '#FFFBEB');
      vortex.addColorStop(0.28, '#FDE047');
      vortex.addColorStop(0.56, '#F43F5E');
      vortex.addColorStop(0.84, '#7C3AED');
      vortex.addColorStop(1, 'rgba(124,58,237,0)');
      ctx.fillStyle = vortex;
      ctx.beginPath();
      ctx.arc(0, 0, 108, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 70, 0, Math.PI * 2);
      ctx.stroke();

      ctx.beginPath();
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI) / 8 - Math.PI / 2;
        const r = i % 2 === 0 ? 58 : 34;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fillStyle = '#FDE047';
      ctx.fill();
      ctx.strokeStyle = '#FFFBEB';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, 30, 0, Math.PI * 2);
      ctx.fillStyle = '#881337';
      ctx.fill();
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 2.6;
      ctx.stroke();

      ctx.fillStyle = '#FEF08A';
      ctx.font = '900 22px "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('龙脉', 0, 1);
    }

    // Bottom loot nameplate positioned cleanly ABOVE bottom corners (wallY ≈ 286)
    roundRectPath(ctx, -110, 82, 220, 32, 16);
    ctx.fillStyle = 'rgba(12, 10, 8, 0.90)';
    ctx.fill();
    ctx.strokeStyle = tier.color;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    fillFittedText(ctx, `${tier.rarity} · ${tier.name}`, 0, 98, 202, 14, {
      weight: 900,
      color: tier.color,
    });

    // Big +¥ additive badge cleanly near top (wallY ≈ 36)
    if (rewardAmt > 0) {
      roundRectPath(ctx, -126, -168, 252, 32, 16);
      ctx.fillStyle = 'rgba(12, 10, 8, 0.90)';
      ctx.fill();
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      fillFittedText(
        ctx,
        `${tier.rarity}（${tier.probText}）· 身价 +${formatMoney(rewardAmt)}`,
        0,
        -152,
        234,
        13.5,
        { weight: 900, color: '#FDE047' },
      );
    }
  } else {
    // Dramatic Trap Showcase
    if (trap.id === 'bomb') {
      const blast = ctx.createRadialGradient(0, 0, 12, 0, 0, 110);
      blast.addColorStop(0, '#FFFBEB');
      blast.addColorStop(0.32, '#F97316');
      blast.addColorStop(0.68, '#DC2626');
      blast.addColorStop(1, 'rgba(220,38,38,0)');
      ctx.fillStyle = blast;
      ctx.beginPath();
      ctx.arc(0, 0, 110, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#18181B';
      ctx.beginPath();
      ctx.arc(0, 6, 44, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FCA5A5';
      ctx.lineWidth = 3;
      ctx.stroke();
      fillFittedText(ctx, 'BOOM', 0, 8, 72, 19, { weight: 900, color: '#FEF08A' });
    } else if (trap.id === 'pipe') {
      ctx.fillStyle = '#6B4638';
      ctx.fillRect(-24, -155, 48, 310);
      const spray = ctx.createRadialGradient(0, 0, 8, 0, 0, 112);
      spray.addColorStop(0, 'rgba(224,242,254,0.95)');
      spray.addColorStop(0.45, 'rgba(56,189,248,0.65)');
      spray.addColorStop(1, 'rgba(14,165,233,0)');
      ctx.fillStyle = spray;
      ctx.beginPath();
      ctx.arc(0, 0, 112, 0, Math.PI * 2);
      ctx.fill();
    } else if (trap.id === 'voltage') {
      const zap = ctx.createRadialGradient(0, 0, 10, 0, 0, 106);
      zap.addColorStop(0, '#FEF9C3');
      zap.addColorStop(0.45, '#FACC15');
      zap.addColorStop(1, 'rgba(59,130,246,0)');
      ctx.fillStyle = zap;
      ctx.beginPath();
      ctx.arc(0, 0, 106, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(14, -72);
      ctx.lineTo(-32, -4);
      ctx.lineTo(2, -4);
      ctx.lineTo(-16, 66);
      ctx.lineTo(36, -14);
      ctx.lineTo(2, -14);
      ctx.closePath();
      ctx.fillStyle = '#FEF08A';
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3;
      ctx.stroke();
    } else {
      ctx.strokeStyle = '#D6D3D1';
      ctx.lineWidth = 9;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(i * 36, -86);
        ctx.lineTo(i * 36, 86);
        ctx.moveTo(-86, i * 36);
        ctx.lineTo(86, i * 36);
        ctx.stroke();
      }
    }

    roundRectPath(ctx, -110, 82, 220, 32, 16);
    ctx.fillStyle = 'rgba(136, 19, 55, 0.92)';
    ctx.fill();
    ctx.strokeStyle = '#FDA4AF';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    fillFittedText(ctx, `${trap.badge} · ${trap.name}`, 0, 98, 202, 14, {
      weight: 900,
      color: '#FFF1F2',
    });
  }

  ctx.restore();
}

function drawPuttyKnife(ctx, x, y, angle, press = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(press, press);

  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.beginPath();
  ctx.moveTo(-24, 5);
  ctx.lineTo(24, 5);
  ctx.lineTo(13, 38);
  ctx.lineTo(-13, 38);
  ctx.closePath();
  ctx.fill();

  const bladeG = ctx.createLinearGradient(-22, 0, 22, 34);
  bladeG.addColorStop(0, '#F8FAFC');
  bladeG.addColorStop(0.42, '#CBD5E1');
  bladeG.addColorStop(0.75, '#94A3B8');
  bladeG.addColorStop(1, '#E2E8F0');
  ctx.beginPath();
  ctx.moveTo(-24, 0);
  ctx.lineTo(24, 0);
  ctx.lineTo(12, 34);
  ctx.lineTo(-12, 34);
  ctx.closePath();
  ctx.fillStyle = bladeG;
  ctx.fill();
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-23, 1);
  ctx.lineTo(23, 1);
  ctx.stroke();

  ctx.fillStyle = '#D97706';
  roundRectPath(ctx, -11, 32, 22, 8, 3);
  ctx.fill();

  const woodG = ctx.createLinearGradient(-10, 40, 10, 40);
  woodG.addColorStop(0, '#7C2D12');
  woodG.addColorStop(0.45, '#B45309');
  woodG.addColorStop(1, '#5C1E0C');
  ctx.fillStyle = woodG;
  roundRectPath(ctx, -10, 39, 20, 46, 9);
  ctx.fill();
  ctx.strokeStyle = '#431407';
  ctx.lineWidth = 1.3;
  ctx.stroke();

  ctx.fillStyle = '#FDE68A';
  ctx.beginPath();
  ctx.arc(0, 52, 2.3, 0, Math.PI * 2);
  ctx.arc(0, 68, 2.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// =========================================================================
// Main Core Factory (Directly Playable in BOTH Feed & Detail!)
// =========================================================================
export function createWallScraperCore({ isFeed = false } = {}) {
  const audio = createScraperAudio();
  const juice = createJuice();

  const underBuf = makeOffscreen(WALL_W, WALL_H);
  const edgeBuf = makeOffscreen(WALL_W, WALL_H);
  const plasterBuf = makeOffscreen(WALL_W, WALL_H);
  const underCanvas = underBuf.c;
  const underCtx = underBuf.g;
  const plasterEdgeCanvas = edgeBuf.c;
  const plasterEdgeCtx = edgeBuf.g;
  const plasterCanvas = plasterBuf.c;
  const plasterCtx = plasterBuf.g;

  // Game run state
  let record = loadRecord();
  let stage = 1;
  let totalValue = 0;
  let displayValue = 0;
  let clearedCount = 0;
  let dodgeCount = 0;
  let streak = 0;
  let rarestRelicThisRun = null;
  let isNewRecord = false;
  let endedByTrap = false;

  // Per-stage secret & deduction state
  let phase = 'scraping'; // 'scraping' | 'revealed_reward' | 'skip_reveal' | 'disaster_anim' | 'summary'
  let curTheme = WALL_THEMES[0];
  let curPattern = BASE_PATTERNS[0];
  let curIsTrap = false;
  let curRelic = RELIC_TIERS[0];
  let curTrap = TRAP_TYPES[0];
  let curStageReward = 0;
  let isLastCornerWall = false;
  let truthLocked = false;
  let truthSlot = CORNER_SLOTS[3];
  let peekNotified = false;
  let lastCornerWhispered = false;

  // Skip-reveal flash state
  let skipTimer = 0;
  let skipWasTrap = false;
  let skipWasBlind = false;

  // Timers & UI flags
  let disasterTimer = 0;
  let revealTimer = 0;
  let totalTime = 0;
  let purePosterMode = false;
  let hasInteracted = false;

  // Scraping grids
  const grid = new Uint8Array(GRID_TOTAL);
  let scrapedCount = 0;
  let scrapePct = 0;
  const coreGrid = new Uint8Array(CORE_GRID_TOTAL);
  let coreScrapedCount = 0;
  let corePct = 0;

  // Putty knife & drag/swoop state
  let isDragging = false;
  let dragStartPt = null;
  let lastWallPt = null;
  let autoSwoop = null;
  const knife = { x: WALL_W * 0.5, y: WALL_H * 0.5, angle: -0.45, active: false, press: 1 };

  // Particles
  const curls = [];
  const dust = [];
  const confetti = [];
  const waterJets = [];
  const popTexts = [];

  // Cached hit rects
  let lastLayout = { w: 390, h: 844, wallX: 15, wallY: 130, wallW: 360, wallH: 440, scale: 1 };
  let rectSkipBtn = null;
  let rectNextBtn = null;
  let rectCashOutBtn = null;
  let rectReplay = null;
  let rectPosterToggle = null;
  let rectSoundBtn = null;
  let rectFullscreenBtn = null;

  function getComboMult() {
    return 1 + streak * 0.25 + dodgeCount * 0.30;
  }

  function computeCornerCoverage(slot) {
    // Check average scraped ratio inside a 110x120 corner quadrant around slot
    const halfW = 58;
    const halfH = 62;
    const c0 = clamp(Math.floor(((slot.cx - halfW) / WALL_W) * GRID_COLS), 0, GRID_COLS - 1);
    const c1 = clamp(Math.floor(((slot.cx + halfW) / WALL_W) * GRID_COLS), 0, GRID_COLS - 1);
    const r0 = clamp(Math.floor(((slot.cy - halfH) / WALL_H) * GRID_ROWS), 0, GRID_ROWS - 1);
    const r1 = clamp(Math.floor(((slot.cy + halfH) / WALL_H) * GRID_ROWS), 0, GRID_ROWS - 1);
    let total = 0;
    let cleared = 0;
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        total++;
        if (grid[r * GRID_COLS + c]) cleared++;
      }
    }
    return total > 0 ? cleared / total : 0;
  }

  function lockTruthAtSlot(slot) {
    if (truthLocked) return;
    truthLocked = true;
    truthSlot = slot;
    coreGrid.fill(0);
    coreScrapedCount = 0;
    corePct = 0;
    // Paint crisp 94x94 Truth Core directly beneath the intact plaster!
    paintTruthCore(underCtx, truthSlot, curIsTrap, curRelic, curTrap);
  }

  function checkLastCornerLock() {
    if (truthLocked || !isLastCornerWall) return;
    const covs = CORNER_SLOTS.map((s) => ({ slot: s, cov: computeCornerCoverage(s) }));
    const openedCount = covs.filter((item) => item.cov >= 0.30).length;
    if (openedCount >= 3 || scrapePct >= 0.50) {
      // Pick the corner with the MOST intact plaster remaining!
      covs.sort((a, b) => a.cov - b.cov);
      const best = covs[0];
      lockTruthAtSlot(best.slot);
      if (!lastCornerWhispered) {
        lastCornerWhispered = true;
        spawnPopText(
          WALL_W * 0.5,
          WALL_H * 0.44,
          `只剩${best.slot.label}！刮还是跳？`,
          '#FDE047',
          19,
        );
      }
    }
  }

  function setupStage(targetStage, forced = null) {
    stage = targetStage;
    phase = 'scraping';
    revealTimer = 0;
    skipTimer = 0;
    disasterTimer = 0;
    peekNotified = false;
    lastCornerWhispered = false;
    autoSwoop = null;
    isDragging = false;
    knife.active = false;

    grid.fill(0);
    scrapedCount = 0;
    scrapePct = 0;
    coreGrid.fill(0);
    coreScrapedCount = 0;
    corePct = 0;
    waterJets.length = 0;

    curTheme = WALL_THEMES[(stage - 1) % WALL_THEMES.length];
    curPattern = BASE_PATTERNS[(stage - 1 + Math.floor(Math.random() * 2)) % BASE_PATTERNS.length];

    // Fairly pre-roll Reward vs Trap
    const rewardProb = getRewardProbability(stage);
    curIsTrap = forced && typeof forced.isTrap === 'boolean' ? forced.isTrap : Math.random() > rewardProb;

    if (curIsTrap) {
      curTrap =
        forced && forced.trapKind
          ? TRAP_TYPES.find((t) => t.id === forced.trapKind) || TRAP_TYPES[0]
          : TRAP_TYPES[Math.floor(Math.random() * TRAP_TYPES.length)];
      curRelic = RELIC_TIERS[0];
      curStageReward = 0;
    } else {
      curRelic =
        forced && forced.tierId
          ? RELIC_TIERS.find((t) => t.id === forced.tierId) || RELIC_TIERS[0]
          : pickWeightedTier(stage);
      const base = getStageBaseReward(stage);
      const jitter = 0.92 + Math.random() * 0.22;
      curStageReward = Math.max(100, Math.round(base * curRelic.mult * getComboMult() * jitter));
    }

    // Decide whether this wall uses Dynamic Last-Corner Suspense (55% from Stage 2+) or Fixed Corner/Edge
    if (forced && typeof forced.lastCorner === 'boolean') {
      isLastCornerWall = forced.lastCorner;
    } else {
      isLastCornerWall = stage >= 2 && Math.random() < 0.56;
    }

    // Paint poker-face base masonry first
    paintAmbiguousBaseLayer(underCtx, WALL_W, WALL_H, curPattern, stage);

    truthLocked = false;
    if (!isLastCornerWall) {
      let slot;
      if (forced && typeof forced.cornerIdx === 'number') {
        slot = CORNER_SLOTS[forced.cornerIdx % CORNER_SLOTS.length];
      } else if (stage === 1) {
        slot = CORNER_SLOTS[3]; // Bottom-right warm-up corner
      } else {
        const pool = Math.random() < 0.72 ? CORNER_SLOTS : EDGE_SLOTS;
        slot = pool[Math.floor(Math.random() * pool.length)];
      }
      lockTruthAtSlot(slot);
    }

    // Paint outer plaster + 3D edge shadow mask
    paintPlasterLayer(plasterCtx, WALL_W, WALL_H, curTheme, stage);
    plasterEdgeCtx.clearRect(0, 0, WALL_W, WALL_H);
    plasterEdgeCtx.fillStyle = 'rgba(20, 14, 10, 0.52)';
    plasterEdgeCtx.fillRect(0, 0, WALL_W, WALL_H);
  }

  function resetRun() {
    totalValue = 0;
    displayValue = 0;
    clearedCount = 0;
    dodgeCount = 0;
    streak = 0;
    rarestRelicThisRun = null;
    isNewRecord = false;
    endedByTrap = false;
    purePosterMode = false;
    curls.length = 0;
    dust.length = 0;
    confetti.length = 0;
    waterJets.length = 0;
    popTexts.length = 0;
    juice.clear();
    setupStage(1);
  }

  // ---------- Particles & Popups ----------
  function spawnScrapeParticles(wx, wy, dirX, dirY, countScale = 1) {
    const numCurls = Math.max(1, Math.round(2 * countScale));
    for (let i = 0; i < numCurls; i++) {
      if (curls.length > 72) curls.shift();
      const perpX = -dirY;
      const perpY = dirX;
      const side = Math.random() < 0.5 ? -1 : 1;
      curls.push({
        x: wx + (Math.random() - 0.5) * 12,
        y: wy + (Math.random() - 0.5) * 12,
        vx: (dirX * 38 + perpX * side * (45 + Math.random() * 72)) * (0.7 + Math.random() * 0.5),
        vy: dirY * 38 + perpY * side * 38 - (58 + Math.random() * 75),
        w: 7 + Math.random() * 11,
        h: 4 + Math.random() * 6,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 14,
        color: Math.random() < 0.35 ? curTheme.chipBack : curTheme.chipColor,
        life: 0.44 + Math.random() * 0.36,
        maxLife: 0.80,
      });
    }
    const numDust = Math.max(2, Math.round(3 * countScale));
    for (let i = 0; i < numDust; i++) {
      if (dust.length > 64) dust.shift();
      dust.push({
        x: wx + (Math.random() - 0.5) * 16,
        y: wy + (Math.random() - 0.5) * 16,
        vx: (Math.random() - 0.5) * 42,
        vy: -16 - Math.random() * 34,
        r: 3 + Math.random() * 7,
        color: curTheme.plasterTop,
        life: 0.34 + Math.random() * 0.28,
        maxLife: 0.62,
      });
    }
  }

  function spawnConfetti(count = 50) {
    const colors = ['#FDE047', '#F59E0B', '#34D399', '#38BDF8', '#FB7185', '#FFFFFF'];
    for (let i = 0; i < count; i++) {
      if (confetti.length > 120) confetti.shift();
      const ang = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.4;
      const spd = 190 + Math.random() * 290;
      confetti.push({
        x: lastLayout.wallX + lastLayout.wallW * (0.25 + Math.random() * 0.5),
        y: lastLayout.wallY + lastLayout.wallH * 0.42,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 65,
        w: 5 + Math.random() * 6,
        h: 3 + Math.random() * 4,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 12,
        color: colors[i % colors.length],
        life: 0.9 + Math.random() * 0.8,
      });
    }
  }

  function spawnPopText(wx, wy, text, color = '#FDE047', size = 22) {
    popTexts.push({
      x: wx,
      y: wy,
      vy: -36,
      text,
      color,
      size,
      life: 1.05,
      maxLife: 1.05,
    });
  }

  // ---------- Plaster Carving & Core Coverage Tracker ----------
  function markCoreCircle(cx, cy, rad) {
    if (!truthLocked) return;
    const x0 = truthSlot.cx - CORE_SIZE * 0.5;
    const y0 = truthSlot.cy - CORE_SIZE * 0.5;
    const cellSz = CORE_SIZE / CORE_GRID_N;
    const cMin = clamp(Math.floor((cx - rad - x0) / cellSz), 0, CORE_GRID_N - 1);
    const cMax = clamp(Math.floor((cx + rad - x0) / cellSz), 0, CORE_GRID_N - 1);
    const rMin = clamp(Math.floor((cy - rad - y0) / cellSz), 0, CORE_GRID_N - 1);
    const rMax = clamp(Math.floor((cy + rad - y0) / cellSz), 0, CORE_GRID_N - 1);
    if (cx + rad < x0 || cx - rad > x0 + CORE_SIZE || cy + rad < y0 || cy - rad > y0 + CORE_SIZE) return;

    const rSq = rad * rad;
    for (let r = rMin; r <= rMax; r++) {
      for (let c = cMin; c <= cMax; c++) {
        const idx = r * CORE_GRID_N + c;
        if (coreGrid[idx]) continue;
        const gx = x0 + (c + 0.5) * cellSz;
        const gy = y0 + (r + 0.5) * cellSz;
        const dx = gx - cx;
        const dy = gy - cy;
        if (dx * dx + dy * dy <= rSq) {
          coreGrid[idx] = 1;
          coreScrapedCount++;
        }
      }
    }
    corePct = coreScrapedCount / CORE_GRID_TOTAL;
  }

  function carvePlasterSegment(x0, y0, x1, y1, radius = 24) {
    if (phase !== 'scraping') return;
    const dx = x1 - x0;
    const dy = y1 - y0;
    const dist = Math.hypot(dx, dy);
    const steps = Math.max(1, Math.ceil(dist / 7));

    plasterCtx.save();
    plasterCtx.globalCompositeOperation = 'destination-out';
    plasterCtx.fillStyle = '#000000';
    plasterEdgeCtx.save();
    plasterEdgeCtx.globalCompositeOperation = 'destination-out';
    plasterEdgeCtx.fillStyle = '#000000';

    let newlyCleared = 0;
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const px = x0 + dx * t;
      const py = y0 + dy * t;

      plasterCtx.beginPath();
      plasterCtx.arc(px, py, radius, 0, Math.PI * 2);
      plasterCtx.fill();

      plasterEdgeCtx.beginPath();
      plasterEdgeCtx.arc(px, py, radius + 3.5, 0, Math.PI * 2);
      plasterEdgeCtx.fill();

      const cMin = clamp(Math.floor(((px - radius) / WALL_W) * GRID_COLS), 0, GRID_COLS - 1);
      const cMax = clamp(Math.floor(((px + radius) / WALL_W) * GRID_COLS), 0, GRID_COLS - 1);
      const rMin = clamp(Math.floor(((py - radius) / WALL_H) * GRID_ROWS), 0, GRID_ROWS - 1);
      const rMax = clamp(Math.floor(((py + radius) / WALL_H) * GRID_ROWS), 0, GRID_ROWS - 1);
      const rSq = radius * radius;
      for (let r = rMin; r <= rMax; r++) {
        for (let c = cMin; c <= cMax; c++) {
          const idx = r * GRID_COLS + c;
          if (grid[idx]) continue;
          const gx = ((c + 0.5) / GRID_COLS) * WALL_W;
          const gy = ((r + 0.5) / GRID_ROWS) * WALL_H;
          const ddx = gx - px;
          const ddy = gy - py;
          if (ddx * ddx + ddy * ddy <= rSq) {
            grid[idx] = 1;
            scrapedCount++;
            newlyCleared++;
          }
        }
      }

      if (truthLocked) {
        markCoreCircle(px, py, radius * 0.94);
      }
    }

    plasterCtx.restore();
    plasterEdgeCtx.restore();

    scrapePct = scrapedCount / GRID_TOTAL;

    if (newlyCleared > 0) {
      const nx = dist > 0.1 ? dx / dist : 0;
      const ny = dist > 0.1 ? dy / dist : -1;
      spawnScrapeParticles(x1, y1, nx, ny, clamp(newlyCleared / 5, 0.7, 1.8));
      audio.playScrape(clamp(0.5 + newlyCleared * 0.08, 0.55, 1.0));
      juice.addShake(Math.min(4.8, 1.3 + newlyCleared * 0.22));
    }

    // Lock in Dynamic Last-Corner Truth Core once 3 quadrants are opened!
    checkLastCornerLock();

    // Peek-Before-Trigger Suspense Cue (16% ~ 49% of Truth Core exposed!)
    if (truthLocked && !peekNotified && corePct >= 0.16 && corePct < 0.50) {
      peekNotified = true;
      audio.playPeekPulse();
      juice.addShake(5.5);
      spawnPopText(
        WALL_W * 0.5,
        clamp(truthSlot.cy - 62, 54, WALL_H - 54),
        '⚠ 露出一角！看清是奖还是雷！',
        '#FDE047',
        17,
      );
    }

    // Verdict triggers once ≥ 50% of Truth Core is uncovered (or ≥ 86% of entire wall)
    if ((truthLocked && corePct >= 0.50) || scrapePct >= 0.86) {
      if (!truthLocked) {
        lockTruthAtSlot(CORNER_SLOTS[3]);
      }
      resolveUncoveredTruth();
    }
  }

  function shatterAllPlaster() {
    plasterCtx.clearRect(0, 0, WALL_W, WALL_H);
    plasterEdgeCtx.clearRect(0, 0, WALL_W, WALL_H);
    grid.fill(1);
    scrapedCount = GRID_TOTAL;
    scrapePct = 1;
    autoSwoop = null;
    isDragging = false;
    knife.active = false;
    for (let i = 0; i < 6; i++) {
      spawnScrapeParticles(
        40 + Math.random() * (WALL_W - 80),
        40 + Math.random() * (WALL_H - 80),
        (Math.random() - 0.5) * 2,
        -1,
        1.1,
      );
    }
  }

  function commitRecord() {
    const newBest = totalValue > record.bestValue && totalValue > 0;
    isNewRecord = isNewRecord || newBest;
    record = {
      bestValue: Math.max(record.bestValue, totalValue),
      bestStage: Math.max(record.bestStage, stage),
      bestDodge: Math.max(record.bestDodge, dodgeCount),
    };
    saveRecord(record);
  }

  function resolveUncoveredTruth() {
    shatterAllPlaster();
    if (curIsTrap) {
      phase = 'disaster_anim';
      disasterTimer = 0;
      endedByTrap = true;
      audio.playDisaster(curTrap.id);
      juice.addShake(16);
      commitRecord();
      spawnPopText(WALL_W * 0.5, WALL_H * 0.30, `${curTrap.badge}！`, '#FDA4AF', 23);
    } else {
      phase = 'revealed_reward';
      revealTimer = 0;
      totalValue += curStageReward;
      clearedCount += 1;
      streak += 1;
      if (
        !rarestRelicThisRun ||
        (TIER_RANK_ORDER[curRelic.id] || 0) >= (TIER_RANK_ORDER[rarestRelicThisRun.id] || 0)
      ) {
        rarestRelicThisRun = curRelic;
      }
      commitRecord();
      audio.playReveal(curRelic.id);
      const isBig = curRelic.id === 'SR' || curRelic.id === 'SSR' || curRelic.id === 'UR';
      juice.addShake(isBig ? 12 : 6);
      if (isBig || stage === 1) spawnConfetti(curRelic.id === 'UR' ? 76 : 44);
      spawnPopText(
        WALL_W * 0.5,
        WALL_H * 0.32,
        `+${formatMoney(curStageReward)}`,
        curRelic.color,
        isBig ? 26 : 22,
      );
    }
  }

  function triggerSkipStage() {
    if (phase !== 'scraping') return;
    if (!truthLocked) {
      const covs = CORNER_SLOTS.map((s) => ({ slot: s, cov: computeCornerCoverage(s) }));
      covs.sort((a, b) => a.cov - b.cov);
      lockTruthAtSlot(covs[0].slot);
    }
    skipWasTrap = curIsTrap;
    skipWasBlind = scrapePct < 0.06 && corePct < 0.06;
    shatterAllPlaster();
    phase = 'skip_reveal';
    skipTimer = 0;

    if (curIsTrap) {
      dodgeCount += 1;
      if (!skipWasBlind) {
        streak += 1;
      }
      commitRecord();
      audio.playDodgeWin();
      juice.addShake(8);
      spawnConfetti(36);
    } else {
      streak = 0; // Skipped a genuine reward -> combo resets!
      audio.playMissedReward();
      juice.addShake(6);
    }
  }

  function openSummaryCard(byTrap = false) {
    endedByTrap = byTrap;
    commitRecord();
    phase = 'summary';
    purePosterMode = false;
    if (!byTrap) spawnConfetti(58);
  }

  // Localized precision tap-swoop (~86px) so tapping in Feed lets players inspect specific corners!
  function launchTapSwoop(wx, wy) {
    if (phase !== 'scraping') return;
    const tx = clamp(wx, 24, WALL_W - 24);
    const ty = clamp(wy, 24, WALL_H - 24);
    const ang = -0.35 + (Math.random() - 0.5) * 0.5;
    const halfLen = 46;
    const sx = clamp(tx - Math.cos(ang) * halfLen, 16, WALL_W - 16);
    const sy = clamp(ty - Math.sin(ang) * halfLen, 16, WALL_H - 16);
    const ex = clamp(tx + Math.cos(ang) * halfLen, 16, WALL_W - 16);
    const ey = clamp(ty + Math.sin(ang) * halfLen, 16, WALL_H - 16);
    autoSwoop = {
      sx,
      sy,
      ex,
      ey,
      t: 0,
      dur: 0.15,
      prevX: sx,
      prevY: sy,
      radius: 24,
    };
    knife.active = true;
    knife.x = sx;
    knife.y = sy;
    knife.angle = Math.atan2(ey - sy, ex - sx) + Math.PI * 0.5;
    knife.press = 1.06;
  }

  function screenToWall(pt) {
    const s = lastLayout.scale || 1;
    return {
      x: (pt.x - lastLayout.wallX) / s,
      y: (pt.y - lastLayout.wallY) / s,
    };
  }

  function isPointInWall(pt) {
    return (
      pt.x >= lastLayout.wallX - 10 &&
      pt.x <= lastLayout.wallX + lastLayout.wallW + 10 &&
      pt.y >= lastLayout.wallY - 10 &&
      pt.y <= lastLayout.wallY + lastLayout.wallH + 10
    );
  }

  // ---------- Deterministic QA Verification Hook ----------
  if (typeof window !== 'undefined') {
    window.__WALL_SCRAPER_TEST__ = {
      getState: () => ({
        phase,
        stage,
        totalValue,
        clearedCount,
        dodgeCount,
        streak,
        comboMult: +getComboMult().toFixed(2),
        scrapePct: Math.round(scrapePct * 100),
        corePct: Math.round(corePct * 100),
        isTrap: curIsTrap,
        truthLocked,
        truthSpot: truthLocked ? truthSlot.id : 'PENDING',
        rarity: curIsTrap ? 'TRAP' : curRelic.id,
        trapKind: curIsTrap ? curTrap.id : null,
        isFeed,
        purePosterMode,
        skipBtnCenter: rectSkipBtn
          ? { x: Math.round(rectSkipBtn.x + rectSkipBtn.w * 0.5), y: Math.round(rectSkipBtn.y + rectSkipBtn.h * 0.5) }
          : null,
      }),
      tapWall(nx = 0.5, ny = 0.5) {
        launchTapSwoop(nx * WALL_W, ny * WALL_H);
      },
      scrapeLine(x0, y0, x1, y1, radius = 26) {
        carvePlasterSegment(x0, y0, x1, y1, radius);
      },
      setupCustomStage(opts = {}) {
        if (typeof opts.baseTotal === 'number') {
          totalValue = opts.baseTotal;
          displayValue = opts.baseTotal;
        }
        if (typeof opts.dodgeCount === 'number') dodgeCount = opts.dodgeCount;
        if (typeof opts.streak === 'number') streak = opts.streak;
        setupStage(opts.stage || 3, opts);
      },
      triggerLastCornerPeek({ isTrap = true, tierId = 'SSR', trapKind = 'bomb', stageNum = 5, baseTotal = 1850000 } = {}) {
        totalValue = baseTotal;
        displayValue = baseTotal;
        clearedCount = Math.max(clearedCount, stageNum - 1);
        dodgeCount = Math.max(dodgeCount, 2);
        streak = Math.max(streak, 3);
        setupStage(stageNum, { isTrap, tierId, trapKind, lastCorner: true });
        // Scrape 3 corners (TL, TR, BL) + center cleanly so Truth Core locks into BR!
        carvePlasterSegment(28, 42, 120, 114, 34);
        carvePlasterSegment(244, 42, 334, 114, 34);
        carvePlasterSegment(28, 326, 120, 398, 34);
        carvePlasterSegment(112, 196, 248, 244, 34);
        // Carefully peel upper-left edge of BR corner (~28% of coreGrid -> heart-pounding PEEK window!)
        carvePlasterSegment(242, 316, 274, 348, 24);
      },
      triggerRewardWin(tierId = 'SSR', stageNum = 6, baseTotal = 4200000) {
        totalValue = baseTotal;
        displayValue = baseTotal;
        clearedCount = Math.max(clearedCount, stageNum - 1);
        dodgeCount = Math.max(dodgeCount, 2);
        streak = Math.max(streak, 3);
        setupStage(stageNum, { isTrap: false, tierId, lastCorner: false, cornerIdx: 3 });
        resolveUncoveredTruth();
      },
      triggerSkipResult({ wasTrap = true, tierId = 'UR', trapKind = 'bomb', stageNum = 7, baseTotal = 12800000 } = {}) {
        totalValue = baseTotal;
        displayValue = baseTotal;
        clearedCount = Math.max(clearedCount, stageNum - 1);
        dodgeCount = Math.max(dodgeCount, 2);
        streak = Math.max(streak, 3);
        setupStage(stageNum, { isTrap: wasTrap, tierId, trapKind, lastCorner: false, cornerIdx: 3 });
        // Scrape a portion first so it counts as genuine deduction (not blind skip)
        carvePlasterSegment(40, 60, 180, 180, 32);
        triggerSkipStage();
      },
      triggerTrapGameOver(trapKind = 'bomb', stageNum = 9, baseTotal = 386000000) {
        totalValue = baseTotal;
        displayValue = baseTotal;
        clearedCount = Math.max(clearedCount, 7);
        dodgeCount = Math.max(dodgeCount, 3);
        rarestRelicThisRun = RELIC_TIERS[3];
        setupStage(stageNum, { isTrap: true, trapKind, lastCorner: false, cornerIdx: 3 });
        resolveUncoveredTruth();
      },
      openSummary() {
        openSummaryCard(false);
      },
      togglePurePoster() {
        if (phase === 'summary') purePosterMode = !purePosterMode;
      },
      nextStage() {
        setupStage(stage + 1);
      },
      reset() {
        resetRun();
      },
    };
  }

  // ---------- Scene Lifecycle ----------
  resetRun();

  return {
    isPlayable() {
      return true;
    },
    activate() {
      hasInteracted = false;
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
      isDragging = false;
      autoSwoop = null;
    },

    update(dtRaw) {
      const dt = Math.min(dtRaw, 0.05);
      totalTime += dt;
      juice.update(dt);

      // Smooth rolling odometer
      if (Math.abs(displayValue - totalValue) > 0.5) {
        const diff = totalValue - displayValue;
        displayValue += diff * Math.min(1, dt * 11);
        if (Math.abs(totalValue - displayValue) < Math.max(1, totalValue * 0.002)) {
          displayValue = totalValue;
        }
      } else {
        displayValue = totalValue;
      }

      // Auto tap-swoop playback
      if (autoSwoop && phase === 'scraping') {
        autoSwoop.t += dt;
        const p = clamp(autoSwoop.t / autoSwoop.dur, 0, 1);
        const eased = 1 - Math.pow(1 - p, 2.2);
        const nx = autoSwoop.sx + (autoSwoop.ex - autoSwoop.sx) * eased;
        const ny = autoSwoop.sy + (autoSwoop.ey - autoSwoop.sy) * eased;
        knife.active = true;
        knife.x = nx;
        knife.y = ny;
        knife.press = 1.0 + Math.sin(p * Math.PI) * 0.10;
        carvePlasterSegment(autoSwoop.prevX, autoSwoop.prevY, nx, ny, autoSwoop.radius);
        autoSwoop.prevX = nx;
        autoSwoop.prevY = ny;
        if (p >= 1) {
          autoSwoop = null;
          if (!isDragging) knife.active = false;
        }
      }

      if (phase === 'revealed_reward') {
        revealTimer += dt;
      }

      // Skip-reveal auto-advance after 1.35s
      if (phase === 'skip_reveal') {
        skipTimer += dt;
        if (skipTimer >= 1.35) {
          setupStage(stage + 1);
        }
      }

      // Disaster animation -> Scorecard after 1.35s
      if (phase === 'disaster_anim') {
        disasterTimer += dt;
        if (curTrap.id === 'pipe' && waterJets.length < 70) {
          for (let i = 0; i < 3; i++) {
            const ang = (Math.random() - 0.5) * Math.PI * 1.45 - Math.PI * 0.5;
            const spd = 160 + Math.random() * 240;
            waterJets.push({
              x: WALL_W * 0.5 + (Math.random() - 0.5) * 14,
              y: WALL_H * 0.5 + (Math.random() - 0.5) * 14,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd,
              r: 4 + Math.random() * 7,
              life: 0.55 + Math.random() * 0.35,
              maxLife: 0.9,
            });
          }
        }
        if (disasterTimer >= 1.35) {
          openSummaryCard(true);
        }
      }

      // Update particles
      for (let i = curls.length - 1; i >= 0; i--) {
        const c = curls[i];
        c.life -= dt;
        if (c.life <= 0) {
          curls.splice(i, 1);
          continue;
        }
        c.vy += 420 * dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.rot += c.vrot * dt;
      }

      for (let i = dust.length - 1; i >= 0; i--) {
        const d = dust[i];
        d.life -= dt;
        if (d.life <= 0) {
          dust.splice(i, 1);
          continue;
        }
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.r += 7 * dt;
      }

      for (let i = waterJets.length - 1; i >= 0; i--) {
        const wj = waterJets[i];
        wj.life -= dt;
        if (wj.life <= 0) {
          waterJets.splice(i, 1);
          continue;
        }
        wj.vy += 520 * dt;
        wj.x += wj.vx * dt;
        wj.y += wj.vy * dt;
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

        if (phase === 'summary') {
          if (purePosterMode) {
            purePosterMode = false;
            return;
          }
          if (rectReplay && hitRect(pt, rectReplay)) {
            resetRun();
            return;
          }
          if (rectPosterToggle && hitRect(pt, rectPosterToggle)) {
            purePosterMode = true;
            return;
          }
          return;
        }

        if (phase === 'disaster_anim') {
          if (disasterTimer >= 0.45) openSummaryCard(true);
          return;
        }

        if (phase === 'skip_reveal') {
          if (skipTimer >= 0.25) setupStage(stage + 1);
          return;
        }

        if (phase === 'revealed_reward') {
          if (rectNextBtn && hitRect(pt, rectNextBtn)) {
            setupStage(stage + 1);
            return;
          }
          if (rectCashOutBtn && hitRect(pt, rectCashOutBtn)) {
            openSummaryCard(false);
            return;
          }
          // Tapping the cleared wall after 0.35s also conveniently advances!
          if (revealTimer >= 0.35 && isPointInWall(pt)) {
            setupStage(stage + 1);
            return;
          }
          return;
        }

        if (phase === 'scraping') {
          if (rectSkipBtn && hitRect(pt, rectSkipBtn)) {
            triggerSkipStage();
            return;
          }
          if (isPointInWall(pt)) {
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
        }
      } else if (type === 'pointermove') {
        if (!isDragging || phase !== 'scraping') return;
        const dxScreen = pt.x - dragStartPt.x;
        const dyScreen = pt.y - dragStartPt.y;
        // Protect Douyin vertical feed swiping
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
            carvePlasterSegment(lastWallPt.x, lastWallPt.y, wp.x, wp.y, 24);
            lastWallPt = wp;
          }
        }
      } else if (type === 'pointerup' || type === 'pointercancel') {
        if (isDragging && phase === 'scraping' && dragStartPt && !dragStartPt.moved) {
          const wp = screenToWall(pt);
          launchTapSwoop(wp.x, wp.y);
        }
        isDragging = false;
        if (!autoSwoop) knife.active = false;
      }
    },

    draw(ctx, w, h, safe, bridge) {
      setCtxLogicalSize(ctx, w, h);

      // 1. Warm vintage workshop backdrop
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
      const dockH = 88;
      const wallTopLimit = hudY + hudH + 14;
      const wallBotLimit = safeBot - dockH - 14;
      const availH = Math.max(200, wallBotLimit - wallTopLimit);
      const availW = Math.max(200, contentW - 16);

      const scale = Math.min(availW / WALL_W, availH / WALL_H);
      const wallW = WALL_W * scale;
      const wallH = WALL_H * scale;
      const wallX = contentCx - wallW * 0.5;
      const wallY = wallTopLimit + (availH - wallH) * 0.5;

      lastLayout = { w, h, wallX, wallY, wallW, wallH, scale };

      // 2. Top Competitive HUD
      this.drawHud(ctx, contentX, hudY, contentW, hudH);

      // 3. Physical Wall Stage
      ctx.save();
      juice.applyShake(ctx, w, h);

      const framePad = 8;
      roundRectPath(ctx, wallX - framePad, wallY - framePad, wallW + framePad * 2, wallH + framePad * 2, 18);
      ctx.fillStyle = '#2B2018';
      ctx.fill();
      const frameStroke =
        phase === 'revealed_reward'
          ? '#FDE047'
          : phase === 'disaster_anim'
            ? '#FB7185'
            : phase === 'skip_reveal'
              ? skipWasTrap
                ? '#34D399'
                : '#F59E0B'
              : peekNotified
                ? '#FACC15'
                : 'rgba(212, 175, 55, 0.44)';
      ctx.strokeStyle = frameStroke;
      ctx.lineWidth = phase === 'scraping' && !peekNotified ? 2 : 2.6;
      ctx.stroke();

      // Clipped logical wall interior
      ctx.save();
      roundRectPath(ctx, wallX, wallY, wallW, wallH, 12);
      ctx.clip();
      ctx.translate(wallX, wallY);
      ctx.scale(scale, scale);

      // Layer 0: Ambiguous base masonry + (once locked) 94x94 Truth Core
      ctx.drawImage(underCanvas, 0, 0);

      // Layer 1 & 2: 3D torn plaster bevel shadow + aged plaster topcoat (only while scraping!)
      if (phase === 'scraping') {
        ctx.drawImage(plasterEdgeCanvas, 2, 3);
        ctx.drawImage(plasterCanvas, 0, 0);

        // Subtle tension highlight ring around peeking Truth Core (neutral amber pulse!)
        if (truthLocked && corePct >= 0.16 && corePct < 0.50) {
          const pulse = 0.55 + Math.sin(totalTime * 11) * 0.4;
          ctx.save();
          ctx.strokeStyle = `rgba(253, 224, 71, ${pulse})`;
          ctx.lineWidth = 3;
          ctx.setLineDash([6, 4]);
          roundRectPath(
            ctx,
            truthSlot.cx - CORE_SIZE * 0.5 - 4,
            truthSlot.cy - CORE_SIZE * 0.5 - 4,
            CORE_SIZE + 8,
            CORE_SIZE + 8,
            18,
          );
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }

        // Idle animated putty-knife tutorial on untouched Stage 1
        if (!hasInteracted && stage === 1 && scrapePct < 0.02) {
          const cycle = (totalTime * 0.92) % 1;
          const ease = cycle < 0.72 ? cycle / 0.72 : 1;
          const gx = 190 + ease * 112;
          const gy = 278 + ease * 96;
          ctx.save();
          ctx.strokeStyle = 'rgba(217, 119, 6, 0.72)';
          ctx.lineWidth = 4;
          ctx.setLineDash([8, 7]);
          ctx.beginPath();
          ctx.moveTo(190, 278);
          ctx.lineTo(gx, gy);
          ctx.stroke();
          ctx.setLineDash([]);
          drawPuttyKnife(ctx, gx, gy, Math.atan2(96, 112) + Math.PI * 0.5, 0.92);
          ctx.restore();
        }
      } else {
        // Full dramatic reveal centerpiece once plaster shatters (Reward / Trap / Skip Truth!)
        drawFullRevealCenterpiece(
          ctx,
          WALL_W,
          WALL_H,
          curIsTrap,
          curRelic,
          curTrap,
          phase === 'revealed_reward' ? curStageReward : 0,
          totalTime,
        );

        // Highlight where the Truth Core was actually hiding on the wall!
        if (truthLocked) {
          ctx.save();
          ctx.strokeStyle = curIsTrap ? 'rgba(251, 113, 133, 0.82)' : 'rgba(253, 224, 71, 0.78)';
          ctx.lineWidth = 2.4;
          ctx.setLineDash([6, 4]);
          roundRectPath(
            ctx,
            truthSlot.cx - CORE_SIZE * 0.5,
            truthSlot.cy - CORE_SIZE * 0.5,
            CORE_SIZE,
            CORE_SIZE,
            16,
          );
          ctx.stroke();
          ctx.setLineDash([]);
          fillFittedText(
            ctx,
            `藏在${truthSlot.label}`,
            truthSlot.cx,
            truthSlot.cy < WALL_H * 0.5
              ? truthSlot.cy + CORE_SIZE * 0.5 + 14
              : truthSlot.cy + CORE_SIZE * 0.5 + 14,
            96,
            11.5,
            { weight: 900, color: curIsTrap ? '#FDA4AF' : '#FEF08A' },
          );
          ctx.restore();
        }
      }

      // Live water jets on pipe burst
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

      // Chalk dust & curling plaster flakes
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

      for (let i = 0; i < curls.length; i++) {
        const c = curls[i];
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rot);
        ctx.globalAlpha = clamp(c.life / c.maxLife, 0, 1);
        ctx.fillStyle = c.color;
        roundRectPath(ctx, -c.w * 0.5, -c.h * 0.5, c.w, c.h, 3);
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.16)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
      }

      // Active stainless putty scraper
      if (knife.active && phase === 'scraping') {
        drawPuttyKnife(ctx, knife.x, knife.y, knife.angle, knife.press);
      }

      // Dramatic Skip-Reveal Stamp ("神预判！极限躲雷！" vs "血亏！错过大奖！")
      if (phase === 'skip_reveal') {
        const stampScale = clamp(skipTimer * 6.5, 0.45, 1);
        ctx.save();
        ctx.translate(WALL_W * 0.5, WALL_H * 0.5);
        ctx.rotate(skipWasTrap ? -0.10 : 0.08);
        ctx.scale(stampScale, stampScale);
        roundRectPath(ctx, -148, -40, 296, 80, 14);
        ctx.fillStyle = skipWasTrap ? 'rgba(6, 95, 70, 0.96)' : 'rgba(180, 83, 9, 0.96)';
        ctx.fill();
        ctx.strokeStyle = skipWasTrap ? '#6EE7B7' : '#FEF08A';
        ctx.lineWidth = 3;
        ctx.stroke();
        if (skipWasTrap) {
          fillFittedText(
            ctx,
            skipWasBlind ? '运气躲雷！差点踩坑！' : '神预判！极限躲雷！',
            0,
            -11,
            270,
            24,
            { weight: 900, color: '#ECFDF5' },
          );
          fillFittedText(
            ctx,
            skipWasBlind
              ? `躲过「${curTrap.name}」 · 进入第 ${stage + 1} 关`
              : `躲过「${curTrap.name}」 · 连击倍率保住 +0.3×！`,
            0,
            19,
            270,
            12.5,
            { weight: 800, color: '#FDE047' },
          );
        } else {
          fillFittedText(
            ctx,
            `血亏！错过 ${curRelic.rarity} 大奖！`,
            0,
            -11,
            270,
            24,
            { weight: 900, color: '#FFFBEB' },
          );
          fillFittedText(
            ctx,
            `擦肩「${curRelic.name}」 +${formatMoney(curStageReward)} · 连击归零`,
            0,
            19,
            270,
            12.5,
            { weight: 800, color: '#FEF08A' },
          );
        }
        ctx.restore();
      }

      // Dramatic Trap Game-Over Stamp
      if (phase === 'disaster_anim') {
        const stampScale = clamp(disasterTimer * 5.8, 0.45, 1);
        ctx.save();
        ctx.translate(WALL_W * 0.5, WALL_H * 0.5);
        ctx.rotate(-0.14);
        ctx.scale(stampScale, stampScale);
        roundRectPath(ctx, -148, -38, 296, 76, 12);
        ctx.fillStyle = 'rgba(185, 28, 28, 0.95)';
        ctx.fill();
        ctx.strokeStyle = '#FECDD3';
        ctx.lineWidth = 3;
        ctx.stroke();
        fillFittedText(ctx, curTrap.stamp, 0, -9, 272, 22, { weight: 900, color: '#FFF1F2' });
        fillFittedText(ctx, curTrap.sub, 0, 19, 268, 12, { weight: 800, color: '#FDE047' });
        ctx.restore();
      }

      // Floating popups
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

      ctx.restore(); // end wall clip

      // Subtle scraped-coverage progress bar along inner top of wall
      if (phase === 'scraping') {
        const barW = wallW - 24;
        const barX = wallX + 12;
        const barY = wallY + 8;
        roundRectPath(ctx, barX, barY, barW, 5, 2.5);
        ctx.fillStyle = 'rgba(15, 12, 10, 0.42)';
        ctx.fill();
        const fillRatio = clamp(scrapePct / 0.86, 0, 1);
        if (fillRatio > 0.01) {
          roundRectPath(ctx, barX, barY, Math.max(8, barW * fillRatio), 5, 2.5);
          ctx.fillStyle = peekNotified ? '#FB7185' : '#F59E0B';
          ctx.fill();
        }
      }

      ctx.restore(); // end shake

      // 4. Bottom Action Dock
      rectSkipBtn = null;
      rectNextBtn = null;
      rectCashOutBtn = null;

      if (phase === 'scraping') {
        const tipY = safeBot - 68;
        let tipText;
        let tipColor = 'rgba(253, 230, 138, 0.88)';
        if (stage === 1) {
          tipText = '第 1 关热身必出奖 · 轻点或划动刮开角落寻宝！';
          tipColor = '#6EE7B7';
        } else if (peekNotified) {
          tipText = '⚠ 角落已露出一角！看清是【奖】还是【危】再决定！';
          tipColor = '#FDA4AF';
        } else if (lastCornerWhispered && truthLocked) {
          tipText = `只剩${truthSlot.label}未刮 · 敢博大奖还是立刻跳关？`;
          tipColor = '#FDE047';
        } else {
          tipText = `刮开角落判凶吉（已刮 ${Math.round(scrapePct * 100)}%）· 不对劲随时跳关`;
        }
        fillFittedText(ctx, tipText, contentCx, tipY, contentW - 4, 12, {
          weight: 800,
          color: tipColor,
        });

        const btnH = 46;
        const btnY = safeBot - btnH - 6;
        rectSkipBtn = { x: contentX, y: btnY, w: contentW, h: btnH };

        const urgent = peekNotified || lastCornerWhispered;
        drawPillButton(
          ctx,
          rectSkipBtn,
          stage === 1 ? '跳过热身 → 直接挑战第 2 关' : `跳过此关 → 直接进第 ${stage + 1} 关`,
          {
            bg: urgent ? '#B45309' : '#292524',
            bgBottom: urgent ? '#7C2D12' : '#171412',
            text: urgent ? '#FFFBEB' : '#FDE68A',
            border: urgent ? 'rgba(254, 240, 138, 0.90)' : 'rgba(212, 175, 55, 0.52)',
            fontSize: 15,
            radius: 23,
            shimmer: urgent ? totalTime : null,
          },
        );
      } else if (phase === 'revealed_reward') {
        const nextRewPct = Math.round(getRewardProbability(stage + 1) * 100);
        const nextEst = Math.round(getStageBaseReward(stage + 1) * 2.5 * getComboMult());
        fillFittedText(
          ctx,
          `第 ${stage + 1} 关：奖励 ${nextRewPct}% / 暗雷 ${100 - nextRewPct}% · 预计再加 ${formatMoney(nextEst)}+`,
          contentCx,
          safeBot - 72,
          contentW - 6,
          12,
          { weight: 800, color: '#FDE68A' },
        );

        const gap = 10;
        const btnH = 48;
        const btnY = safeBot - btnH - 6;
        const cashW = Math.round((contentW - gap) * 0.36);
        const nextW = contentW - gap - cashW;

        rectCashOutBtn = { x: contentX, y: btnY, w: cashW, h: btnH };
        rectNextBtn = { x: contentX + cashW + gap, y: btnY, w: nextW, h: btnH };

        drawPillButton(ctx, rectCashOutBtn, '结算晒图', {
          bg: '#065F46',
          bgBottom: '#043F2E',
          text: '#FFFBEB',
          border: 'rgba(110, 231, 183, 0.58)',
          fontSize: 14.5,
          radius: 24,
        });

        const pulse = 1 + Math.sin(totalTime * 5) * 0.02;
        ctx.save();
        ctx.translate(rectNextBtn.x + rectNextBtn.w * 0.5, rectNextBtn.y + rectNextBtn.h * 0.5);
        ctx.scale(pulse, pulse);
        ctx.translate(-(rectNextBtn.x + rectNextBtn.w * 0.5), -(rectNextBtn.y + rectNextBtn.h * 0.5));
        drawPillButton(ctx, rectNextBtn, `刮第 ${stage + 1} 关 · 无限累加 →`, {
          bg: '#D97706',
          bgBottom: '#9A3412',
          text: '#FFFBEB',
          border: 'rgba(254, 240, 138, 0.92)',
          fontSize: 15.5,
          radius: 24,
          shimmer: totalTime,
        });
        ctx.restore();
      } else if (phase === 'skip_reveal') {
        fillFittedText(
          ctx,
          `即将进入第 ${stage + 1} 关…（轻触任意处立即开刮）`,
          contentCx,
          safeBot - 32,
          contentW - 8,
          13,
          { weight: 800, color: '#D6D3D1' },
        );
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

      const r1Y = y + 22;
      const rewPct = Math.round(getRewardProbability(stage) * 100);
      const trapPct = 100 - rewPct;
      const stageBadgeText =
        stage === 1 ? '第 1 关 · 必出奖' : `第 ${stage} 关 · 奖${rewPct}% 雷${trapPct}%`;
      drawBadge(ctx, x + 86, r1Y, stageBadgeText, {
        bg:
          stage === 1
            ? 'rgba(16, 185, 129, 0.18)'
            : trapPct >= 40
              ? 'rgba(244, 63, 94, 0.22)'
              : 'rgba(245, 158, 11, 0.20)',
        color: stage === 1 ? '#6EE7B7' : trapPct >= 40 ? '#FDA4AF' : '#FDE68A',
        border: stage === 1 ? 'rgba(52, 211, 153, 0.44)' : 'rgba(253, 224, 71, 0.42)',
        fontSize: 11.5,
        h: 24,
        padX: 10,
        maxWidth: 162,
      });

      // Mute button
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

      // Optional Fullscreen entry pill in Feed
      let rightEdge = rectSoundBtn.x - 8;
      if (isFeed) {
        const fsW = 46;
        rectFullscreenBtn = { x: rectSoundBtn.x - fsW - 6, y: r1Y - 12, w: fsW, h: 24 };
        roundRectPath(ctx, rectFullscreenBtn.x, rectFullscreenBtn.y, fsW, 24, 12);
        ctx.fillStyle = 'rgba(217, 119, 6, 0.24)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.50)';
        ctx.lineWidth = 1;
        ctx.stroke();
        fillFittedText(ctx, '全屏', rectFullscreenBtn.x + fsW * 0.5, r1Y + 0.5, fsW - 8, 11.5, {
          weight: 800,
          color: '#FEF08A',
        });
        rightEdge = rectFullscreenBtn.x - 8;
      } else {
        rectFullscreenBtn = null;
      }

      // Personal best inline caption if room permits
      if (record.bestValue > 0 && rightEdge - (x + 174) > 58) {
        fillFittedText(
          ctx,
          `纪录 ${formatMoney(record.bestValue)}`,
          rightEdge,
          r1Y + 0.5,
          rightEdge - (x + 174),
          11,
          { weight: 700, color: '#A8A29E', align: 'right' },
        );
      }

      // Row 2: Giant Infinite Additive ¥ Counter + Right Title & Combo/Dodge Stats
      const r2Y = y + 60;
      const valText = formatMoney(displayValue);
      fillFittedText(ctx, valText, x + 14, r2Y, w * 0.56, 30, {
        weight: 900,
        color: displayValue > 0 ? '#FDE047' : '#FAFAF9',
        align: 'left',
      });

      const titleInfo = getTitleInfo(displayValue, dodgeCount);
      fillFittedText(ctx, titleInfo.title, x + w - 12, r2Y - 10, w * 0.42, 13.5, {
        weight: 900,
        color: titleInfo.col,
        align: 'right',
      });

      const combo = getComboMult();
      const subRight =
        combo > 1.05 || dodgeCount > 0
          ? `倍率 ×${combo.toFixed(1)} · 躲雷 ${dodgeCount} 次`
          : curTheme.name;
      fillFittedText(ctx, subRight, x + w - 12, r2Y + 12, w * 0.46, 11.5, {
        weight: 700,
        color: combo > 1.05 ? '#FDE68A' : '#A8A29E',
        align: 'right',
      });

      ctx.restore();
    },

    drawSummaryCard(ctx, w, h, safe) {
      ctx.save();
      ctx.fillStyle = 'rgba(8, 6, 5, 0.86)';
      ctx.fillRect(0, 0, w, h);

      const safeTop = Math.max(16, safe ? safe.top : 18);
      const safeBot = Math.min(h - 16, safe ? safe.bottom : h - 18);
      const availH = safeBot - safeTop;
      const cardW = Math.min(w - 30, 344);
      const cardH = Math.min(availH - 12, purePosterMode ? 446 : 494);
      const cardX = (w - cardW) * 0.5;
      const cardY = safeTop + (availH - cardH) * 0.5;
      const cx = cardX + cardW * 0.5;

      // Museum-grade dark obsidian & gold plaque
      roundRectPath(ctx, cardX, cardY, cardW, cardH, 24);
      const cg = ctx.createLinearGradient(cardX, cardY, cardX, cardY + cardH);
      cg.addColorStop(0, '#221B16');
      cg.addColorStop(0.5, '#15100D');
      cg.addColorStop(1, '#100C0A');
      ctx.fillStyle = cg;
      ctx.fill();
      ctx.strokeStyle = endedByTrap ? '#FB7185' : '#FDE047';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // Top decorative gold rule
      ctx.fillStyle = endedByTrap ? '#FB7185' : '#FDE047';
      roundRectPath(ctx, cx - 54, cardY + 3, 108, 3.5, 2);
      ctx.fill();

      // 1. Outcome Status Pill
      const statusText = endedByTrap ? `${curTrap.badge} · 挑战止步` : '完胜套现 · 全身而退';
      drawBadge(ctx, cx, cardY + 34, statusText, {
        bg: endedByTrap ? 'rgba(185, 28, 28, 0.34)' : 'rgba(217, 119, 6, 0.28)',
        color: endedByTrap ? '#FDA4AF' : '#FEF08A',
        border: endedByTrap ? 'rgba(253, 164, 175, 0.55)' : 'rgba(253, 224, 71, 0.60)',
        fontSize: 13,
        h: 28,
        padX: 16,
      });

      // 2. Hero Cumulative Valuation
      fillFittedText(ctx, '本局无限累加总身价', cx, cardY + 68, cardW - 40, 12.5, {
        weight: 700,
        color: '#A8A29E',
      });

      const heroVal = formatMoney(totalValue);
      fillFittedText(ctx, heroVal, cx, cardY + 114, cardW - 28, 46, {
        weight: 900,
        color: endedByTrap ? '#FAFAF9' : '#FDE047',
      });

      const titleInfo = getTitleInfo(totalValue, dodgeCount);
      const beatPct = getBeatPercent(totalValue, stage);
      fillFittedText(ctx, `${titleInfo.title} · 超越全网 ${beatPct} 盲刮玩家`, cx, cardY + 150, cardW - 28, 13.5, {
        weight: 800,
        color: titleInfo.col,
      });

      if (isNewRecord) {
        drawBadge(ctx, cx, cardY + 178, '★ 刷新个人历史最高身价！', {
          bg: 'rgba(16, 185, 129, 0.22)',
          color: '#6EE7B7',
          border: 'rgba(52, 211, 153, 0.5)',
          fontSize: 11.5,
          h: 23,
          padX: 12,
        });
      }

      // 3. Clean 3-Column Metrics Strip
      const statY = cardY + (isNewRecord ? 202 : 186);
      const statH = 74;
      const statX = cardX + 16;
      const statW = cardW - 32;
      roundRectPath(ctx, statX, statY, statW, statH, 16);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(212, 175, 55, 0.22)';
      ctx.lineWidth = 1;
      ctx.stroke();

      const cols = [
        { label: '闯关深度', val: `第 ${stage} 关`, col: '#FEF3C7' },
        { label: '神预判躲雷', val: `${dodgeCount} 次`, col: '#6EE7B7' },
        {
          label: '最稀出货',
          val: rarestRelicThisRun ? `${rarestRelicThisRun.rarity} 级` : '未开奖',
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

      // 4. Discovery & Viral Challenge Copy
      const hookY = statY + statH + 24;
      const rareLine = rarestRelicThisRun
        ? `最高出货：${rarestRelicThisRun.name}（概率 ${rarestRelicThisRun.probText}）· 破墙 ${clearedCount} 堵`
        : endedByTrap
          ? `死因：${curTrap.name}（第 ${stage} 关）`
          : `成功破墙 ${clearedCount} 堵 · 历史纪录 ${formatMoney(record.bestValue)}`;
      fillFittedText(ctx, rareLine, cx, hookY, cardW - 32, 12.2, {
        weight: 800,
        color: '#E7E5E4',
      });

      const challengeLine = endedByTrap
        ? `我连闯 ${stage} 关攒下 ${heroVal}、躲过 ${dodgeCount} 雷，谁敢来破纪录？`
        : `我盲刮 ${stage} 关稳收 ${heroVal}、神躲 ${dodgeCount} 雷，你敢赌到第几关？`;
      fillFittedText(ctx, challengeLine, cx, hookY + 24, cardW - 28, 12.8, {
        weight: 800,
        color: '#FDE68A',
      });

      // 5. Action Buttons OR Pure Poster Signature
      if (!purePosterMode) {
        const btnW = cardW - 36;
        const btnX = cardX + 18;
        const btn1Y = cardY + cardH - 110;
        rectReplay = { x: btnX, y: btn1Y, w: btnW, h: 46 };
        drawPillButton(ctx, rectReplay, '换堵老墙 · 重开无限局', {
          bg: '#D97706',
          bgBottom: '#9A3412',
          text: '#FFFBEB',
          border: 'rgba(254, 240, 138, 0.90)',
          fontSize: 15.5,
          radius: 23,
          shimmer: totalTime,
        });

        const btn2Y = btn1Y + 56;
        rectPosterToggle = { x: btnX + 16, y: btn2Y, w: btnW - 32, h: 36 };
        roundRectPath(ctx, rectPosterToggle.x, rectPosterToggle.y, rectPosterToggle.w, rectPosterToggle.h, 18);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(212, 175, 55, 0.36)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        fillFittedText(
          ctx,
          '隐藏按钮 · 生成纯净战报截图',
          cx,
          rectPosterToggle.y + rectPosterToggle.h * 0.5,
          rectPosterToggle.w - 16,
          12.5,
          { weight: 800, color: '#FDE68A' },
        );
      } else {
        const sigY = cardY + cardH - 58;
        ctx.fillStyle = 'rgba(212, 175, 55, 0.28)';
        ctx.fillRect(cardX + 28, sigY - 18, cardW - 56, 1);
        fillFittedText(ctx, '一铲暴富：盲刮拆雷', cx, sigY + 4, cardW - 40, 14.5, {
          weight: 900,
          color: '#FDE047',
        });
        fillFittedText(ctx, '盲刮角落判凶吉 · 随时跳关无限累加 · 敢来破纪录吗？', cx, sigY + 24, cardW - 32, 11.2, {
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
