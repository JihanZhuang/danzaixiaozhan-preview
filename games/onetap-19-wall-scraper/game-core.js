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
const OBJ_GRID_N = 8;
const OBJ_GRID_TOTAL = OBJ_GRID_N * OBJ_GRID_N;
const TELL_GRID_N = 5;
const TELL_GRID_TOTAL = TELL_GRID_N * TELL_GRID_N;
const STORAGE_KEY = 'wall_scraper_blind_deduction_v3';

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
    stencil: '真假',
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

// 6 varied under-wall masonry textures
const MASONRY_STYLES = [
  { id: 'red_brick', bgTop: '#2B1B16', bgBot: '#180E0B', r: 86, g: 46, b: 36, mode: 'brick' },
  { id: 'grey_block', bgTop: '#26292E', bgBot: '#15171A', r: 62, g: 68, b: 74, mode: 'block' },
  { id: 'mosaic_tile', bgTop: '#1A2729', bgBot: '#0F181A', r: 44, g: 76, b: 82, mode: 'tile' },
  { id: 'timber_wall', bgTop: '#2E2014', bgBot: '#1A110A', r: 92, g: 64, b: 40, mode: 'plank' },
  { id: 'ancient_stone', bgTop: '#28241E', bgBot: '#161310', r: 74, g: 68, b: 56, mode: 'stone' },
  { id: 'obsidian_slate', bgTop: '#1D1B29', bgBot: '#0F0D18', r: 52, g: 48, b: 74, mode: 'brick' },
];

// 9 full-wall anchor zones (center, upper, lower, sides, AND corners — NOT just corners!)
const WALL_ZONES = [
  { id: 'CENTER', cx: 180, cy: 220, label: '墙面正中' },
  { id: 'TOP_MID', cx: 180, cy: 145, label: '墙体中上部' },
  { id: 'BOT_MID', cx: 180, cy: 295, label: '墙体中下部' },
  { id: 'MID_LEFT', cx: 132, cy: 220, label: '墙体偏左' },
  { id: 'MID_RIGHT', cx: 228, cy: 220, label: '墙体偏右' },
  { id: 'TL', cx: 126, cy: 142, label: '左上区域' },
  { id: 'TR', cx: 234, cy: 142, label: '右上区域' },
  { id: 'BL', cx: 126, cy: 298, label: '左下区域' },
  { id: 'BR', cx: 234, cy: 298, label: '右下区域' },
];

// 5 sub-offsets INSIDE the large object where the decisive Tell hides!
const TELL_OFFSETS = [
  { id: 'TL', ox: -0.24, oy: -0.24, label: '暗物左上角' },
  { id: 'TR', ox: 0.24, oy: -0.24, label: '暗物右上角' },
  { id: 'BL', ox: -0.24, oy: 0.24, label: '暗物左下角' },
  { id: 'BR', ox: 0.24, oy: 0.24, label: '暗物右下角' },
  { id: 'MID', ox: 0.0, oy: 0.0, label: '暗物正核心' },
];

// 6 DECEPTIVE SHARED-COLOR FAMILIES:
// Both Reward & Trap share the EXACT SAME outer palette & material!
// Traps are Gold, Emerald Green, Ice Blue, Violet Purple, Bronze/Ivory, or Vermilion — NOT just red!
const COLOR_FAMILIES = [
  {
    id: 'gold',
    label: '鎏金系',
    accent: '#FDE047',
    shellColors: ['#FEF08A', '#D97706', '#92400E'],
    borderColor: '#FEF9C3',
    shape: 'chest', // wide ornate gilded metal box (224 x 186)
    w: 224,
    h: 186,
    rewardTierBias: ['SR', 'SSR', 'UR'],
    reward: {
      name: '民国鎏金大黄鱼匣',
      tellLabel: '足金 9999',
      icon: 'gold_bars',
    },
    trap: {
      id: 'gold_bomb',
      name: '鎏金壳定时炸弹',
      badge: '💣 鎏金暗雷',
      stamp: '竟是镀金定时雷 · 挑战结束！',
      sub: '金光闪闪的外壳下藏着倒计时引信！',
      vfxColor: '#FACC15',
      tellLabel: '00:01',
    },
  },
  {
    id: 'emerald',
    label: '翡翠绿系',
    accent: '#34D399',
    shellColors: ['#A7F3D0', '#059669', '#064E3B'],
    borderColor: '#6EE7B7',
    shape: 'crystal', // large octagonal jade/tank mass (206 x 216)
    w: 206,
    h: 216,
    rewardTierBias: ['SSR', 'SR', 'UR'],
    reward: {
      name: '皇室帝王绿原石',
      tellLabel: '帝王绿',
      icon: 'emerald_heart',
    },
    trap: {
      id: 'toxic_tank',
      name: '翠绿高压毒气罐',
      badge: '☣ 毒气泄漏',
      stamp: '戳破翡翠色毒气罐 · 挑战结束！',
      sub: '看着像帝王绿，其实是老厂埋墙毒气罐！',
      vfxColor: '#10B981',
      tellLabel: '☣ 剧毒',
    },
  },
  {
    id: 'cobalt',
    label: '青花冰蓝系',
    accent: '#38BDF8',
    shellColors: ['#BAE6FD', '#0284C7', '#0C4A6E'],
    borderColor: '#7DD3FC',
    shape: 'vase', // tall porcelain/cylinder silhouette (186 x 226)
    w: 186,
    h: 226,
    rewardTierBias: ['SR', 'R', 'SSR'],
    reward: {
      name: '青花官窑秘宝坛',
      tellLabel: '官窑珍品',
      icon: 'sapphire_crown',
    },
    trap: {
      id: 'water_main',
      name: '冰蓝高压主水管',
      badge: '💦 高压爆管',
      stamp: '铲爆冰蓝主水管 · 挑战结束！',
      sub: '以为是青花瓷，一铲干出十米喷泉！',
      vfxColor: '#38BDF8',
      tellLabel: '爆裂阀',
    },
  },
  {
    id: 'violet',
    label: '紫晶霓虹系',
    accent: '#C084FC',
    shellColors: ['#E9D5FF', '#7C3AED', '#3B0764'],
    borderColor: '#D8B4FE',
    shape: 'prism', // large diamond/hex energy slab (212 x 212)
    w: 212,
    h: 212,
    rewardTierBias: ['UR', 'SSR', 'SR'],
    reward: {
      name: '紫微星辰维度晶库',
      tellLabel: '龙脉紫晶',
      icon: 'cosmic_seal',
    },
    trap: {
      id: 'tesla_coil',
      name: '380V 紫弧高压电核',
      badge: '⚡ 紫弧爆电',
      stamp: '触碰紫弧高压电核 · 挑战结束！',
      sub: '紫光闪得像 UR，其实是老楼裸露 380V 变电核！',
      vfxColor: '#A855F7',
      tellLabel: '380V⚡',
    },
  },
  {
    id: 'bronze',
    label: '古铜象牙系',
    accent: '#FDBA74',
    shellColors: ['#FEF3C7', '#B45309', '#57361C'],
    borderColor: '#FDE68A',
    shape: 'jar', // big rounded antique bronze chamber (214 x 204)
    w: 214,
    h: 204,
    rewardTierBias: ['N', 'R', 'SR'],
    reward: {
      name: '百年青铜银元坛',
      tellLabel: '古币满坛',
      icon: 'silver_coins',
    },
    trap: {
      id: 'hornet_nest',
      name: '墙洞巨型虎头蜂巢',
      badge: '🐝 蜂巢炸窝',
      stamp: '捅穿巨型马蜂窝 · 挑战结束！',
      sub: '古铜纹路竟是蜂窝壳，满墙毒蜂追着蜇！',
      vfxColor: '#F59E0B',
      tellLabel: '🐝 蜂窝',
    },
  },
  {
    id: 'vermilion',
    label: '朱红漆盒系',
    accent: '#FB7185',
    shellColors: ['#FECDD3', '#BE123C', '#581022'],
    borderColor: '#FDA4AF',
    shape: 'parcel', // wide crimson lacquer box / paper bundle (222 x 186)
    w: 222,
    h: 186,
    rewardTierBias: ['R', 'N', 'SR'],
    reward: {
      name: '朱漆暗格私房厚钞',
      tellLabel: '¥100厚钞',
      icon: 'cash_bundle',
    },
    trap: {
      id: 'rebar_seal',
      name: '承重墙禁拆红印',
      badge: '🧱 承重红牌',
      stamp: '挖穿承重墙红印 · 挑战结束！',
      sub: '朱红封皮底下藏着承重钢筋，物业当场叫停！',
      vfxColor: '#FB7185',
      tellLabel: '严禁拆',
    },
  },
];

// 5-tier transparent reward rarities
const RELIC_TIERS = [
  { id: 'N', rarity: 'N', probText: '45%', weight: 45, color: '#E2E8F0', mult: 1.0 },
  { id: 'R', rarity: 'R', probText: '30%', weight: 30, color: '#38BDF8', mult: 2.5 },
  { id: 'SR', rarity: 'SR', probText: '15%', weight: 15, color: '#C084FC', mult: 6.5 },
  { id: 'SSR', rarity: 'SSR', probText: '7.5%', weight: 7.5, color: '#FDE047', mult: 18.0 },
  { id: 'UR', rarity: 'UR', probText: '2.5%', weight: 2.5, color: '#FB7185', mult: 55.0 },
];

const TIER_RANK_ORDER = { N: 1, R: 2, SR: 3, SSR: 4, UR: 5 };

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

// Monotonically increasing Trap probability EVERY SINGLE STAGE (never flatlines early!)
// Stage 1: 0% (warm-up) -> 2: 18% -> 3: 25% -> 4: 32% -> 5: 38% -> 6: 44% -> 7: 50% -> 8: 55%
// -> 9: 60% -> 10: 64% -> 11: 68% -> 12: 72% -> 13: 75% -> 14: 78% -> 15: 80% -> climbs +2%/stage to 94%!
export function getTrapProbability(stage) {
  const table = [0, 0, 0.18, 0.25, 0.32, 0.38, 0.44, 0.50, 0.55, 0.60, 0.64, 0.68, 0.72, 0.75, 0.78, 0.80];
  if (stage <= 1) return 0;
  if (stage < table.length) return table[stage];
  return clamp(0.80 + (stage - 15) * 0.02, 0.80, 0.94);
}

function getRewardProbability(stage) {
  return 1 - getTrapProbability(stage);
}

// Risk-adjusted exponential additive reward: surviving a 75%+ trap wall pays MASSIVE dividends!
function getStageBaseReward(stage) {
  const riskPremium = 1 / Math.max(0.14, getRewardProbability(stage));
  return 1000 * Math.pow(1.40, Math.max(0, stage - 1)) * Math.pow(riskPremium, 0.75);
}

function pickWeightedTier(stage) {
  const luckBoost = Math.min(2.6, 1 + Math.max(0, stage - 1) * 0.10);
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
  const score = Math.max(0, Math.log10(Math.max(10, val)) * 12 + stage * 2.6);
  if (score <= 18) return '12.5%';
  const pct = 100 - 85 * Math.exp(-(score - 16) * 0.055);
  return `${clamp(pct, 12.5, 99.99).toFixed(pct > 99.5 ? 2 : 1)}%`;
}

function getTitleInfo(val, dodgeCount) {
  if (val >= 1e16) return { title: '宇宙拆迁之神', col: '#FB7185' };
  if (val >= 1e12) return { title: '万兆盲刮至尊', col: '#F472B6' };
  if (val >= 1e8) return { title: '百亿拆弹墙王', col: '#FDE047' };
  if (val >= 1e6) return { title: '百万摸金校尉', col: '#F59E0B' };
  if (val >= 1e5) return { title: '老墙鉴宝判官', col: '#38BDF8' };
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

// ---------- Procedural ASMR Audio Engine ----------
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
      o.frequency.exponentialRampToValueAtTime(490, t + 0.12);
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
      o.type = kind === 'tesla_coil' || kind === 'hornet_nest' ? 'square' : 'sawtooth';
      o.frequency.setValueAtTime(kind === 'tesla_coil' ? 320 : 185, t);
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
        bp.frequency.value = kind === 'water_main' || kind === 'toxic_tank' ? 980 : 520;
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

  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, theme.plasterTop);
  grad.addColorStop(0.55, theme.plasterMid);
  grad.addColorStop(1, theme.plasterBot);
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);

  if (theme.dadoColor) {
    g.fillStyle = theme.dadoColor;
    g.fillRect(0, h * 0.56, w, h * 0.44);
    g.fillStyle = 'rgba(255,255,255,0.22)';
    g.fillRect(0, h * 0.56 - 2, w, 3);
  }

  let seed = stage * 7919 + 413;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 6; i++) {
    const sx = rnd() * w;
    const sy = rnd() * h;
    const sr = 38 + rnd() * 68;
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

  // Organic hairline cracks
  g.strokeStyle = theme.crackColor;
  g.lineWidth = 1.15;
  for (let c = 0; c < 4; c++) {
    let cx = 32 + rnd() * (w - 64);
    let cy = 32 + rnd() * (h - 64);
    g.beginPath();
    g.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) {
      cx += (rnd() - 0.5) * 46;
      cy += 10 + rnd() * 26;
      g.lineTo(cx, cy);
    }
    g.stroke();
  }

  // Nostalgic faded red stencil stamp in center
  g.save();
  g.translate(w * 0.5, h * 0.48);
  g.rotate(-0.06);
  g.strokeStyle = 'rgba(180, 44, 36, 0.24)';
  g.fillStyle = 'rgba(180, 44, 36, 0.21)';
  g.lineWidth = 4;
  g.beginPath();
  g.arc(0, 0, 56, 0, Math.PI * 2);
  g.stroke();
  g.font = '900 44px "PingFang SC", "Microsoft YaHei", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(theme.stencil, 0, 2);
  g.restore();

  // Subtle side depth vignette
  const edgeG = g.createLinearGradient(0, 0, w, 0);
  edgeG.addColorStop(0, 'rgba(0,0,0,0.09)');
  edgeG.addColorStop(0.06, 'rgba(0,0,0,0)');
  edgeG.addColorStop(0.94, 'rgba(0,0,0,0)');
  edgeG.addColorStop(1, 'rgba(0,0,0,0.11)');
  g.fillStyle = edgeG;
  g.fillRect(0, 0, w, h);
}

// Clean textured under-wall masonry (6 varied styles: red brick, concrete block, tile, wood planks, stone, slate)
function paintMasonryBackdrop(g, w, h, style, stage) {
  g.clearRect(0, 0, w, h);
  const bg = g.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, style.bgTop);
  bg.addColorStop(1, style.bgBot);
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);

  if (style.mode === 'plank') {
    const plankH = 44;
    for (let row = 0; row * plankH < h; row++) {
      const shade = ((row * 19 + stage * 11) % 15) - 7;
      g.fillStyle = `rgb(${style.r + shade}, ${style.g + shade}, ${style.b + shade})`;
      g.fillRect(0, row * plankH + 2, w, plankH - 4);
      g.fillStyle = 'rgba(0,0,0,0.16)';
      g.fillRect(0, row * plankH + plankH * 0.5, w, 1.5);
    }
  } else if (style.mode === 'tile') {
    const sz = 36;
    for (let row = 0; row * sz < h; row++) {
      for (let col = 0; col * sz < w; col++) {
        const shade = ((row * 13 + col * 29 + stage * 5) % 14) - 7;
        g.fillStyle = `rgb(${style.r + shade}, ${style.g + shade}, ${style.b + shade})`;
        g.fillRect(col * sz + 2, row * sz + 2, sz - 4, sz - 4);
      }
    }
  } else {
    const brickH = style.mode === 'block' ? 34 : style.mode === 'stone' ? 32 : 26;
    const brickW = style.mode === 'block' ? 68 : style.mode === 'stone' ? 62 : 54;
    for (let row = 0; row * brickH < h; row++) {
      const offset = (row % 2) * (brickW * 0.5);
      for (let col = -1; col * brickW < w + brickW; col++) {
        const bx = col * brickW + offset;
        const by = row * brickH;
        const shade = ((row * 17 + col * 31 + stage * 7) % 15) - 7;
        g.fillStyle = `rgb(${style.r + shade * 1.5}, ${style.g + shade}, ${style.b + shade})`;
        g.fillRect(bx + 2, by + 2, brickW - 4, brickH - 4);
      }
    }
  }

  // Subtle recessed vignette
  const vig = g.createRadialGradient(w * 0.5, h * 0.5, 45, w * 0.5, h * 0.5, w * 0.78);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.42)');
  g.fillStyle = vig;
  g.fillRect(0, 0, w, h);
}

// ---------- PHASE 1 OF OBJECT PAINTING: LARGE DECEPTIVE OUTER SHELL ----------
// 100% IDENTICAL for both the Reward and the Trap in the same color family!
// Scraping just a small corner/edge of this giant ~210x200 object reveals gorgeous gold/emerald/blue/violet/bronze/red
// — making it genuinely suspenseful and IMPOSSIBLE to guess from a tiny peek!
function paintDeceptiveOuterShell(g, objBox, family) {
  const { cx, cy, w, h, rot } = objBox;
  const hw = w * 0.5;
  const hh = h * 0.5;

  g.save();
  g.translate(cx, cy);
  g.rotate(rot);

  // Recessed shadow pocket carved into masonry
  roundRectPath(g, -hw - 8, -hh - 8, w + 16, h + 16, 22);
  g.fillStyle = 'rgba(0, 0, 0, 0.52)';
  g.fill();

  // Subtle luminous family aura
  const aura = g.createRadialGradient(0, 0, 20, 0, 0, Math.max(hw, hh) + 26);
  aura.addColorStop(0, `${family.accent}44`);
  aura.addColorStop(1, `${family.accent}00`);
  g.fillStyle = aura;
  g.beginPath();
  g.arc(0, 0, Math.max(hw, hh) + 26, 0, Math.PI * 2);
  g.fill();

  // Shape silhouette & rich shared metallic/mineral/lacquer fill
  const grad = g.createLinearGradient(-hw, -hh, hw, hh);
  grad.addColorStop(0, family.shellColors[0]);
  grad.addColorStop(0.42, family.shellColors[1]);
  grad.addColorStop(0.82, family.shellColors[2]);
  grad.addColorStop(1, family.shellColors[1]);

  if (family.shape === 'crystal') {
    // Giant faceted emerald-green mineral / sealed cylinder chamber
    g.beginPath();
    g.moveTo(0, -hh);
    g.lineTo(hw * 0.84, -hh * 0.58);
    g.lineTo(hw, hh * 0.34);
    g.lineTo(hw * 0.56, hh);
    g.lineTo(-hw * 0.56, hh);
    g.lineTo(-hw, hh * 0.34);
    g.lineTo(-hw * 0.84, -hh * 0.58);
    g.closePath();
    g.fillStyle = grad;
    g.fill();
    g.strokeStyle = family.borderColor;
    g.lineWidth = 3.5;
    g.stroke();

    // Inner facet lines (shared identically by Emerald Gem & Emerald Toxic Tank!)
    g.strokeStyle = 'rgba(255,255,255,0.28)';
    g.lineWidth = 1.8;
    g.beginPath();
    g.moveTo(0, -hh);
    g.lineTo(0, hh);
    g.moveTo(-hw, hh * 0.34);
    g.lineTo(hw, hh * 0.34);
    g.moveTo(-hw * 0.84, -hh * 0.58);
    g.lineTo(hw * 0.84, -hh * 0.58);
    g.stroke();
  } else if (family.shape === 'prism') {
    // Large glowing amethyst/violet hexagonal energy vault
    g.beginPath();
    g.moveTo(0, -hh);
    g.lineTo(hw, -hh * 0.42);
    g.lineTo(hw, hh * 0.42);
    g.lineTo(0, hh);
    g.lineTo(-hw, hh * 0.42);
    g.lineTo(-hw, -hh * 0.42);
    g.closePath();
    g.fillStyle = grad;
    g.fill();
    g.strokeStyle = family.borderColor;
    g.lineWidth = 3.5;
    g.stroke();

    // Decorative arcane/circuit concentric ring (ambiguous: looks like BOTH cosmic rune & Tesla insulator!)
    g.strokeStyle = 'rgba(255,255,255,0.34)';
    g.lineWidth = 2;
    g.setLineDash([7, 6]);
    g.beginPath();
    g.arc(0, 0, Math.min(hw, hh) * 0.72, 0, Math.PI * 2);
    g.stroke();
    g.setLineDash([]);
  } else if (family.shape === 'vase') {
    // Tall cobalt-blue & silver porcelain / pressurized cylinder body
    roundRectPath(g, -hw, -hh, w, h, 38);
    g.fillStyle = grad;
    g.fill();
    g.strokeStyle = family.borderColor;
    g.lineWidth = 3.4;
    g.stroke();

    // Horizontal silver-white ornamental bands (looks like porcelain glaze bands OR iron pipe collars!)
    g.fillStyle = 'rgba(224, 242, 254, 0.32)';
    g.fillRect(-hw + 4, -hh + 34, w - 8, 14);
    g.fillRect(-hw + 4, hh - 48, w - 8, 14);
    // Specular sheen bar
    g.fillStyle = 'rgba(255, 255, 255, 0.22)';
    roundRectPath(g, -hw + 18, -hh + 18, 22, h - 36, 10);
    g.fill();
  } else if (family.shape === 'jar') {
    // Big rounded antique bronze/ivory vessel or hive shell
    roundRectPath(g, -hw, -hh, w, h, 56);
    g.fillStyle = grad;
    g.fill();
    g.strokeStyle = family.borderColor;
    g.lineWidth = 3.2;
    g.stroke();

    // Subtle organic hexagonal/bronze-lattice texture (ambiguous: ancient coin pattern OR honeycomb!)
    g.strokeStyle = 'rgba(254, 243, 199, 0.24)';
    g.lineWidth = 1.6;
    for (let ry = -hh + 34; ry < hh - 20; ry += 32) {
      for (let rx = -hw + 32; rx < hw - 20; rx += 34) {
        g.beginPath();
        g.arc(rx + ((Math.round(ry / 32) % 2) * 14), ry, 11, 0, Math.PI * 2);
        g.stroke();
      }
    }
  } else {
    // Wide ornate Gold Chest or Vermilion Lacquer Box
    roundRectPath(g, -hw, -hh, w, h, 20);
    g.fillStyle = grad;
    g.fill();
    g.strokeStyle = family.borderColor;
    g.lineWidth = 3.4;
    g.stroke();

    // Decorative outer molding & metal corner brackets + rivets
    roundRectPath(g, -hw + 12, -hh + 12, w - 24, h - 24, 13);
    g.strokeStyle = 'rgba(255, 251, 235, 0.36)';
    g.lineWidth = 2;
    g.stroke();

    // Cross strap / metal band
    g.fillStyle = family.id === 'vermilion' ? 'rgba(254, 243, 199, 0.30)' : 'rgba(120, 53, 15, 0.34)';
    g.fillRect(-hw + 4, -12, w - 8, 24);
    g.fillRect(-14, -hh + 4, 28, h - 8);

    // 4 corner brass rivets
    g.fillStyle = '#FEF9C3';
    for (const [rx, ry] of [
      [-hw + 22, -hh + 22],
      [hw - 22, -hh + 22],
      [-hw + 22, hh - 22],
      [hw - 22, hh - 22],
    ]) {
      g.beginPath();
      g.arc(rx, ry, 4.5, 0, Math.PI * 2);
      g.fill();
    }
  }

  // Glossy diagonal specular shine across the big outer shell
  g.save();
  g.globalAlpha = 0.18;
  g.fillStyle = '#FFFFFF';
  g.beginPath();
  g.moveTo(-hw * 0.72, -hh + 8);
  g.lineTo(-hw * 0.28, -hh + 8);
  g.lineTo(-hw * 0.85, hh * 0.15);
  g.lineTo(-hw + 10, -hh * 0.32);
  g.closePath();
  g.fill();
  g.restore();

  g.restore();
}

// ---------- PHASE 2 OF OBJECT PAINTING: DECISIVE HIDDEN "TELL" CORE ----------
// Painted inside ONE unpredictable sub-region (76x76) of the giant ~210x200 object!
// Only when the player scrapes into THIS sub-region do they see the unmistakable true identity!
function paintDecisiveTell(g, tellBox, isTrap, family, tier) {
  const { cx, cy, sz } = tellBox;
  const half = sz * 0.5;

  g.save();
  g.translate(cx, cy);

  // Dark carved inset medallion so the Tell pops crisply inside the large object
  roundRectPath(g, -half, -half, sz, sz, 14);
  g.fillStyle = 'rgba(14, 11, 9, 0.86)';
  g.fill();
  g.strokeStyle = isTrap ? family.trap.vfxColor : '#FDE047';
  g.lineWidth = 2.6;
  g.stroke();

  if (!isTrap) {
    // --- REWARD TELL ARTWORK (matched to family, gleaming treasure proof!) ---
    if (family.id === 'gold') {
      // Genuine 24K Gold Bullion Bar
      g.beginPath();
      g.moveTo(-26, 8);
      g.lineTo(26, 8);
      g.lineTo(19, -16);
      g.lineTo(-19, -16);
      g.closePath();
      const gg = g.createLinearGradient(-24, -16, 24, 10);
      gg.addColorStop(0, '#FEF9C3');
      gg.addColorStop(0.5, '#F59E0B');
      gg.addColorStop(1, '#FDE047');
      g.fillStyle = gg;
      g.fill();
      g.strokeStyle = '#FFFBEB';
      g.lineWidth = 1.6;
      g.stroke();
      g.fillStyle = '#78350F';
      g.font = '900 10.5px "PingFang SC", sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('9999', 0, -3);
    } else if (family.id === 'emerald') {
      // Luminous Imperial Jade Gem Facet
      g.beginPath();
      g.moveTo(0, -25);
      g.lineTo(20, -8);
      g.lineTo(14, 14);
      g.lineTo(-14, 14);
      g.lineTo(-20, -8);
      g.closePath();
      g.fillStyle = '#10B981';
      g.fill();
      g.strokeStyle = '#FEF08A';
      g.lineWidth = 2;
      g.stroke();
      g.fillStyle = 'rgba(255,255,255,0.55)';
      g.beginPath();
      g.moveTo(0, -22);
      g.lineTo(9, -8);
      g.lineTo(-9, -8);
      g.closePath();
      g.fill();
    } else if (family.id === 'cobalt') {
      // Imperial Blue-and-White Porcelain Crown / Sapphire
      g.beginPath();
      g.arc(0, -4, 19, 0, Math.PI * 2);
      g.fillStyle = '#0284C7';
      g.fill();
      g.strokeStyle = '#FEF08A';
      g.lineWidth = 2.2;
      g.stroke();
      g.fillStyle = '#E0F2FE';
      g.font = '900 14px "PingFang SC", sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('御赐', 0, -4);
    } else if (family.id === 'violet') {
      // Cosmic Dragon Star Core
      g.beginPath();
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6;
        const r = i % 2 === 0 ? 22 : 11;
        if (i === 0) g.moveTo(Math.cos(a) * r, Math.sin(a) * r - 4);
        else g.lineTo(Math.cos(a) * r, Math.sin(a) * r - 4);
      }
      g.closePath();
      g.fillStyle = '#FDE047';
      g.fill();
      g.strokeStyle = '#E879F9';
      g.lineWidth = 1.8;
      g.stroke();
    } else if (family.id === 'bronze') {
      // Stack of Antique Silver Coins
      for (let i = -1; i <= 1; i++) {
        g.beginPath();
        g.arc(i * 10, -4 + Math.abs(i) * 3, 13, 0, Math.PI * 2);
        g.fillStyle = '#FDE68A';
        g.fill();
        g.strokeStyle = '#92400E';
        g.lineWidth = 1.6;
        g.stroke();
      }
      g.fillStyle = '#78350F';
      g.font = '900 12px "PingFang SC", sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('宝', 0, -3);
    } else {
      // Crisp Bundled Cash
      roundRectPath(g, -24, -18, 48, 26, 4);
      g.fillStyle = '#DC2626';
      g.fill();
      g.strokeStyle = '#FEF08A';
      g.lineWidth = 1.6;
      g.stroke();
      g.fillStyle = '#FEF3C7';
      g.fillRect(-7, -18, 14, 26);
      g.fillStyle = '#7F1D1D';
      g.font = '900 13px "PingFang SC", sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('¥', 0, -5);
    }

    // Crisp Reward Tell Stamp ("真宝 · SSR")
    roundRectPath(g, -32, 16, 64, 18, 9);
    g.fillStyle = 'rgba(250, 204, 21, 0.22)';
    g.fill();
    g.fillStyle = '#FEF08A';
    g.font = '900 11px "PingFang SC", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(`真宝 ${tier.rarity}`, 0, 25);
  } else {
    // --- NON-RED / VARIED-COLOR TRAP TELL ARTWORK! ---
    const tid = family.trap.id;
    if (tid === 'gold_bomb') {
      // Digital LED Countdown Timer + Detonator Wire inside Gold Casing!
      roundRectPath(g, -26, -20, 52, 24, 5);
      g.fillStyle = '#09090B';
      g.fill();
      g.strokeStyle = '#FACC15';
      g.lineWidth = 1.8;
      g.stroke();
      g.fillStyle = '#FDE047';
      g.font = '900 13px monospace';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('00:01', 0, -8);
      // Sparking fuse wire
      g.strokeStyle = '#F59E0B';
      g.lineWidth = 2.2;
      g.beginPath();
      g.moveTo(16, -20);
      g.quadraticCurveTo(26, -32, 20, -28);
      g.stroke();
      g.fillStyle = '#FFFFFF';
      g.beginPath();
      g.arc(20, -28, 4, 0, Math.PI * 2);
      g.fill();
    } else if (tid === 'toxic_tank') {
      // Emerald-Green Toxic Biohazard Valve + Skull-like Gas Gauge!
      g.beginPath();
      g.arc(0, -6, 18, 0, Math.PI * 2);
      g.fillStyle = '#064E3B';
      g.fill();
      g.strokeStyle = '#34D399';
      g.lineWidth = 2.4;
      g.stroke();
      // Biohazard trefoil circles
      g.fillStyle = '#A7F3D0';
      for (let k = 0; k < 3; k++) {
        const a = (k * Math.PI * 2) / 3 - Math.PI / 2;
        g.beginPath();
        g.arc(Math.cos(a) * 8, -6 + Math.sin(a) * 8, 5, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = '#064E3B';
      g.beginPath();
      g.arc(0, -6, 4.5, 0, Math.PI * 2);
      g.fill();
    } else if (tid === 'water_main') {
      // Pressurized Blue Burst Valve + Spray Crack!
      g.strokeStyle = '#7DD3FC';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(0, -6, 17, 0, Math.PI * 2);
      g.stroke();
      g.beginPath();
      g.moveTo(-17, -6);
      g.lineTo(17, -6);
      g.moveTo(0, -23);
      g.lineTo(0, 11);
      g.stroke();
      g.fillStyle = '#E0F2FE';
      g.beginPath();
      g.arc(0, -6, 6, 0, Math.PI * 2);
      g.fill();
    } else if (tid === 'tesla_coil') {
      // Violet Electric Arc Lightning Core!
      g.beginPath();
      g.moveTo(5, -24);
      g.lineTo(-14, -4);
      g.lineTo(-1, -4);
      g.lineTo(-9, 13);
      g.lineTo(14, -9);
      g.lineTo(1, -9);
      g.closePath();
      g.fillStyle = '#E9D5FF';
      g.fill();
      g.strokeStyle = '#C084FC';
      g.lineWidth = 2;
      g.stroke();
    } else if (tid === 'hornet_nest') {
      // Angry Golden Hornet + Dark Hive Hole!
      g.fillStyle = '#1C1917';
      g.beginPath();
      g.ellipse(0, -5, 19, 14, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#F59E0B';
      g.lineWidth = 2;
      g.stroke();
      // Striped hornet silhouette
      g.fillStyle = '#FACC15';
      g.beginPath();
      g.ellipse(0, -5, 11, 6, -0.25, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#18181B';
      g.fillRect(-4, -10, 3, 10);
      g.fillRect(3, -10, 3, 10);
      // Translucent wings
      g.fillStyle = 'rgba(255,255,255,0.68)';
      g.beginPath();
      g.ellipse(-3, -13, 8, 4, -0.5, 0, Math.PI * 2);
      g.fill();
    } else {
      // Exposed Rebar Cross + Prohibition Mark
      g.strokeStyle = '#D6D3D1';
      g.lineWidth = 4.5;
      g.beginPath();
      g.moveTo(-16, -20);
      g.lineTo(16, 8);
      g.moveTo(16, -20);
      g.lineTo(-16, 8);
      g.stroke();
    }

    // Crisp Trap Tell Stamp (uses the trap's OWN family color — NOT always red!)
    roundRectPath(g, -32, 16, 64, 18, 9);
    g.fillStyle = `${family.trap.vfxColor}33`;
    g.fill();
    g.fillStyle = family.trap.vfxColor;
    g.font = '900 11px "PingFang SC", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(family.trap.tellLabel, 0, 25);
  }

  g.restore();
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

  // Per-stage secret & large-object deduction state
  let phase = 'scraping'; // 'scraping' | 'revealed_reward' | 'skip_reveal' | 'disaster_anim' | 'summary'
  let curTheme = WALL_THEMES[0];
  let curMasonry = MASONRY_STYLES[0];
  let curFamily = COLOR_FAMILIES[0];
  let curZone = WALL_ZONES[0];
  let curIsTrap = false;
  let curRelic = RELIC_TIERS[0];
  let curStageReward = 0;

  // Big object bounding box & asymmetric hidden Tell sub-zone
  let objBox = { cx: 180, cy: 220, w: 214, h: 196, rot: 0 };
  let tellBox = { cx: 220, cy: 260, sz: 76, label: '暗物右下角' };
  let isDynamicLastTell = false;
  let tellLocked = false;
  let shellSpotted = false;
  let peekNotified = false;
  let lastPartWhispered = false;

  // Skip-reveal flash state
  let skipTimer = 0;
  let skipWasTrap = false;
  let skipWasBlind = false;

  // Timers & flags
  let disasterTimer = 0;
  let revealTimer = 0;
  let totalTime = 0;
  let purePosterMode = false;
  let hasInteracted = false;

  // Fast scraping progress grids
  const grid = new Uint8Array(GRID_TOTAL);
  let scrapedCount = 0;
  let scrapePct = 0;

  const objGrid = new Uint8Array(OBJ_GRID_TOTAL);
  let objScrapedCount = 0;
  let objPct = 0;

  const tellGrid = new Uint8Array(TELL_GRID_TOTAL);
  let tellScrapedCount = 0;
  let tellPct = 0;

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
  const hazardParticles = [];
  const popTexts = [];

  // Cached layout & hit rects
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

  function makeTellBoxFromOffset(off) {
    const sz = 76;
    const cx = clamp(objBox.cx + off.ox * objBox.w, objBox.cx - objBox.w * 0.5 + sz * 0.5 + 8, objBox.cx + objBox.w * 0.5 - sz * 0.5 - 8);
    const cy = clamp(objBox.cy + off.oy * objBox.h, objBox.cy - objBox.h * 0.5 + sz * 0.5 + 8, objBox.cy + objBox.h * 0.5 - sz * 0.5 - 8);
    return { cx, cy, sz, label: off.label, id: off.id };
  }

  function computeSubRegionCoverage(tb) {
    const x0 = tb.cx - tb.sz * 0.5;
    const y0 = tb.cy - tb.sz * 0.5;
    const c0 = clamp(Math.floor((x0 / WALL_W) * GRID_COLS), 0, GRID_COLS - 1);
    const c1 = clamp(Math.floor(((x0 + tb.sz) / WALL_W) * GRID_COLS), 0, GRID_COLS - 1);
    const r0 = clamp(Math.floor((y0 / WALL_H) * GRID_ROWS), 0, GRID_ROWS - 1);
    const r1 = clamp(Math.floor(((y0 + tb.sz) / WALL_H) * GRID_ROWS), 0, GRID_ROWS - 1);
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

  function lockTellAt(tb) {
    if (tellLocked) return;
    tellLocked = true;
    tellBox = tb;
    tellGrid.fill(0);
    tellScrapedCount = 0;
    tellPct = 0;
    paintDecisiveTell(underCtx, tellBox, curIsTrap, curFamily, curRelic);
  }

  function checkDynamicTellLock() {
    if (tellLocked || !isDynamicLastTell) return;
    const candidates = TELL_OFFSETS.slice(0, 4).map((off) => {
      const tb = makeTellBoxFromOffset(off);
      return { tb, cov: computeSubRegionCoverage(tb) };
    });
    const opened = candidates.filter((c) => c.cov >= 0.34).length;
    if (opened >= 3 || objPct >= 0.42) {
      candidates.sort((a, b) => a.cov - b.cov);
      lockTellAt(candidates[0].tb);
      if (!lastPartWhispered) {
        lastPartWhispered = true;
        spawnPopText(
          WALL_W * 0.5,
          clamp(objBox.cy - objBox.h * 0.5 - 16, 42, WALL_H - 42),
          `核心藏在${tellBox.label}！刮还是跳？`,
          '#FDE047',
          16.5,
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
    shellSpotted = false;
    peekNotified = false;
    lastPartWhispered = false;
    autoSwoop = null;
    isDragging = false;
    knife.active = false;

    grid.fill(0);
    scrapedCount = 0;
    scrapePct = 0;
    objGrid.fill(0);
    objScrapedCount = 0;
    objPct = 0;
    tellGrid.fill(0);
    tellScrapedCount = 0;
    tellPct = 0;
    hazardParticles.length = 0;

    curTheme = WALL_THEMES[(stage - 1) % WALL_THEMES.length];
    curMasonry = MASONRY_STYLES[(stage - 1 + Math.floor(Math.random() * 2)) % MASONRY_STYLES.length];

    // Monotonically rising Trap probability EVERY stage!
    const trapProb = getTrapProbability(stage);
    curIsTrap = forced && typeof forced.isTrap === 'boolean' ? forced.isTrap : Math.random() < trapProb;

    // Pick diverse deceptive color family (NOT always red!)
    if (forced && forced.familyId) {
      curFamily = COLOR_FAMILIES.find((f) => f.id === forced.familyId) || COLOR_FAMILIES[0];
    } else {
      curFamily = COLOR_FAMILIES[Math.floor(Math.random() * COLOR_FAMILIES.length)];
    }

    if (curIsTrap) {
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

    // Pick ANY of the 9 wall zones (center, upper, lower, sides, corners) + organic jitter!
    if (forced && typeof forced.zoneIdx === 'number') {
      curZone = WALL_ZONES[forced.zoneIdx % WALL_ZONES.length];
    } else if (stage === 1) {
      curZone = WALL_ZONES[0]; // Stage 1 right in the center so Feed players hit the giant object immediately!
    } else {
      curZone = WALL_ZONES[Math.floor(Math.random() * WALL_ZONES.length)];
    }

    const jitterX = forced && forced.noJitter ? 0 : (Math.random() - 0.5) * 28;
    const jitterY = forced && forced.noJitter ? 0 : (Math.random() - 0.5) * 32;
    const ow = curFamily.w;
    const oh = curFamily.h;
    const cx = clamp(curZone.cx + jitterX, ow * 0.5 + 18, WALL_W - ow * 0.5 - 18);
    const cy = clamp(curZone.cy + jitterY, oh * 0.5 + 24, WALL_H - oh * 0.5 - 22);
    const rot = forced && forced.noJitter ? 0 : (Math.random() - 0.5) * 0.16;
    objBox = { cx, cy, w: ow, h: oh, rot };

    // Decide whether the decisive Tell locks into the LAST scraped section of the big object (50% on Stage 2+)
    if (forced && typeof forced.dynamicLastTell === 'boolean') {
      isDynamicLastTell = forced.dynamicLastTell;
    } else {
      isDynamicLastTell = stage >= 2 && Math.random() < 0.52;
    }

    // Paint clean varied masonry + BIG deceptive outer shell!
    paintMasonryBackdrop(underCtx, WALL_W, WALL_H, curMasonry, stage);
    paintDeceptiveOuterShell(underCtx, objBox, curFamily);

    tellLocked = false;
    if (!isDynamicLastTell) {
      const offIdx =
        forced && typeof forced.tellIdx === 'number'
          ? forced.tellIdx % TELL_OFFSETS.length
          : stage === 1
            ? 4 // center tell on warm-up stage 1
            : Math.floor(Math.random() * TELL_OFFSETS.length);
      lockTellAt(makeTellBoxFromOffset(TELL_OFFSETS[offIdx]));
    }

    // Paint aged plaster topcoat + 3D torn edge mask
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
    hazardParticles.length = 0;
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
    const colors = ['#FDE047', '#F59E0B', '#34D399', '#38BDF8', '#C084FC', '#FFFFFF'];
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

  function spawnPopText(wx, wy, text, color = '#FDE047', size = 20) {
    // Keep at most 1 active status banner so two popups never collide vertically
    for (let i = popTexts.length - 1; i >= 0; i--) {
      if (Math.abs(popTexts[i].y - wy) < 34) {
        popTexts.splice(i, 1);
      }
    }
    popTexts.push({
      x: wx,
      y: wy,
      vy: -28,
      text,
      color,
      size,
      life: 1.05,
      maxLife: 1.05,
    });
  }

  // ---------- Coverage Trackers (Wall, Big Object, and Hidden Tell Core) ----------
  function markBoxGrid(px, py, rad, bx, by, bw, bh, gn, arr, countRef) {
    const x0 = bx - bw * 0.5;
    const y0 = by - bh * 0.5;
    if (px + rad < x0 || px - rad > x0 + bw || py + rad < y0 || py - rad > y0 + bh) return countRef;
    const cellW = bw / gn;
    const cellH = bh / gn;
    const cMin = clamp(Math.floor((px - rad - x0) / cellW), 0, gn - 1);
    const cMax = clamp(Math.floor((px + rad - x0) / cellW), 0, gn - 1);
    const rMin = clamp(Math.floor((py - rad - y0) / cellH), 0, gn - 1);
    const rMax = clamp(Math.floor((py + rad - y0) / cellH), 0, gn - 1);
    const rSq = rad * rad;
    let cnt = countRef;
    for (let r = rMin; r <= rMax; r++) {
      for (let c = cMin; c <= cMax; c++) {
        const idx = r * gn + c;
        if (arr[idx]) continue;
        const gx = x0 + (c + 0.5) * cellW;
        const gy = y0 + (r + 0.5) * cellH;
        const dx = gx - px;
        const dy = gy - py;
        if (dx * dx + dy * dy <= rSq) {
          arr[idx] = 1;
          cnt++;
        }
      }
    }
    return cnt;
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

      objScrapedCount = markBoxGrid(
        px,
        py,
        radius * 0.95,
        objBox.cx,
        objBox.cy,
        objBox.w,
        objBox.h,
        OBJ_GRID_N,
        objGrid,
        objScrapedCount,
      );

      if (tellLocked) {
        tellScrapedCount = markBoxGrid(
          px,
          py,
          radius * 0.92,
          tellBox.cx,
          tellBox.cy,
          tellBox.sz,
          tellBox.sz,
          TELL_GRID_N,
          tellGrid,
          tellScrapedCount,
        );
      }
    }

    plasterCtx.restore();
    plasterEdgeCtx.restore();

    scrapePct = scrapedCount / GRID_TOTAL;
    objPct = objScrapedCount / OBJ_GRID_TOTAL;
    tellPct = tellLocked ? tellScrapedCount / TELL_GRID_TOTAL : 0;

    if (newlyCleared > 0) {
      const nx = dist > 0.1 ? dx / dist : 0;
      const ny = dist > 0.1 ? dy / dist : -1;
      spawnScrapeParticles(x1, y1, nx, ny, clamp(newlyCleared / 5, 0.7, 1.8));
      audio.playScrape(clamp(0.5 + newlyCleared * 0.08, 0.55, 1.0));
      juice.addShake(Math.min(4.8, 1.3 + newlyCleared * 0.22));
    }

    // First hit on the large mysterious outer shell -> suspense cue (still ambiguous!)
    if (!shellSpotted && objPct >= 0.12 && (!tellLocked || tellPct < 0.16)) {
      shellSpotted = true;
      spawnPopText(
        WALL_W * 0.5,
        clamp(objBox.cy - objBox.h * 0.5 - 12, 46, WALL_H - 46),
        `挖出${curFamily.label}大件！真宝还是陷阱？`,
        curFamily.accent,
        16,
      );
    }

    // Lock in Dynamic Last-Section Tell once 3 corners of the big object are peeled!
    checkDynamicTellLock();

    // Peek-Before-Trigger Window (18% ~ 59% of decisive Tell uncovered!)
    if (tellLocked && !peekNotified && tellPct >= 0.18 && tellPct < 0.60) {
      peekNotified = true;
      audio.playPeekPulse();
      juice.addShake(5.5);
      spawnPopText(
        WALL_W * 0.5,
        clamp(tellBox.cy - 56, 48, WALL_H - 48),
        '⚠ 核心露出一角！看清真假再决定！',
        '#FDE047',
        16.5,
      );
    }

    // Verdict triggers once ≥ 60% of the decisive Tell OR ≥ 66% of the entire big object OR ≥ 86% of wall is scraped!
    if ((tellLocked && tellPct >= 0.60) || objPct >= 0.66 || scrapePct >= 0.86) {
      if (!tellLocked) {
        const candidates = TELL_OFFSETS.slice(0, 4).map((off) => {
          const tb = makeTellBoxFromOffset(off);
          return { tb, cov: computeSubRegionCoverage(tb) };
        });
        candidates.sort((a, b) => a.cov - b.cov);
        lockTellAt(candidates[0].tb);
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
      audio.playDisaster(curFamily.trap.id);
      juice.addShake(16);
      commitRecord();
      spawnPopText(WALL_W * 0.5, 48, `${curFamily.trap.badge}！`, curFamily.trap.vfxColor, 22);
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
      if (isBig || stage === 1) spawnConfetti(curRelic.id === 'UR' ? 76 : 46);
      spawnPopText(
        WALL_W * 0.5,
        Math.max(138, Math.min(WALL_H - 96, objBox.cy + 46)),
        `+${formatMoney(curStageReward)}`,
        curRelic.color,
        isBig ? 26 : 22,
      );
    }
  }

  function triggerSkipStage() {
    if (phase !== 'scraping') return;
    if (!tellLocked) {
      const candidates = TELL_OFFSETS.slice(0, 4).map((off) => {
        const tb = makeTellBoxFromOffset(off);
        return { tb, cov: computeSubRegionCoverage(tb) };
      });
      candidates.sort((a, b) => a.cov - b.cov);
      lockTellAt(candidates[0].tb);
    }
    skipWasTrap = curIsTrap;
    skipWasBlind = scrapePct < 0.06 && objPct < 0.06;
    shatterAllPlaster();
    phase = 'skip_reveal';
    skipTimer = 0;

    if (curIsTrap) {
      dodgeCount += 1;
      if (!skipWasBlind) streak += 1;
      commitRecord();
      audio.playDodgeWin();
      juice.addShake(8);
      spawnConfetti(36);
    } else {
      streak = 0;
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
        trapProbPct: Math.round(getTrapProbability(stage) * 100),
        totalValue,
        clearedCount,
        dodgeCount,
        streak,
        comboMult: +getComboMult().toFixed(2),
        scrapePct: Math.round(scrapePct * 100),
        objPct: Math.round(objPct * 100),
        tellPct: Math.round(tellPct * 100),
        isTrap: curIsTrap,
        family: curFamily.id,
        zone: curZone.id,
        tellLocked,
        tellSpot: tellLocked ? tellBox.id : 'PENDING',
        rarity: curIsTrap ? 'TRAP' : curRelic.id,
        trapId: curIsTrap ? curFamily.trap.id : null,
        isFeed,
        purePosterMode,
        skipBtnCenter: rectSkipBtn
          ? { x: Math.round(rectSkipBtn.x + rectSkipBtn.w * 0.5), y: Math.round(rectSkipBtn.y + rectSkipBtn.h * 0.5) }
          : null,
      }),
      tapWall(nx = 0.5, ny = 0.5) {
        launchTapSwoop(nx * WALL_W, ny * WALL_H);
      },
      // Demo: peel ONLY the ambiguous outer shell (looks gleaming gold/emerald/blue — hard to guess!)
      demoShellAmbiguous({ familyId = 'gold', isTrap = true, zoneIdx = 0, stageNum = 6, baseTotal = 4200000 } = {}) {
        totalValue = baseTotal;
        displayValue = baseTotal;
        clearedCount = Math.max(clearedCount, stageNum - 1);
        dodgeCount = Math.max(dodgeCount, 2);
        streak = Math.max(streak, 2);
        setupStage(stageNum, { familyId, isTrap, zoneIdx, dynamicLastTell: false, tellIdx: 3, noJitter: true });
        // Peel upper-left & top of the large object (outer gold/emerald shell ONLY, avoiding BR Tell!)
        carvePlasterSegment(objBox.cx - 75, objBox.cy - 68, objBox.cx + 64, objBox.cy - 54, 30);
        carvePlasterSegment(objBox.cx - 82, objBox.cy - 20, objBox.cx - 48, objBox.cy + 58, 28);
      },
      // Demo: peel outer shell + peek ~30% of the decisive Tell (e.g. Emerald Toxic Tank or Gold Bomb or Violet Arc)
      demoTellPeek({ familyId = 'emerald', isTrap = true, zoneIdx = 2, stageNum = 10, baseTotal = 58200000 } = {}) {
        totalValue = baseTotal;
        displayValue = baseTotal;
        clearedCount = Math.max(clearedCount, stageNum - 1);
        dodgeCount = Math.max(dodgeCount, 3);
        streak = Math.max(streak, 4);
        setupStage(stageNum, { familyId, isTrap, zoneIdx, dynamicLastTell: false, tellIdx: 1, noJitter: true });
        // Peel left + bottom of big object + carefully graze TR Tell (~30%!)
        carvePlasterSegment(objBox.cx - 72, objBox.cy - 55, objBox.cx - 52, objBox.cy + 65, 30);
        carvePlasterSegment(objBox.cx - 40, objBox.cy + 56, objBox.cx + 66, objBox.cy + 52, 28);
        carvePlasterSegment(tellBox.cx - 34, tellBox.cy + 10, tellBox.cx - 8, tellBox.cy - 10, 22);
      },
      demoRewardWin({ familyId = 'cobalt', tierId = 'SSR', zoneIdx = 1, stageNum = 12, baseTotal = 165000000 } = {}) {
        totalValue = baseTotal;
        displayValue = baseTotal;
        clearedCount = Math.max(clearedCount, stageNum - 1);
        dodgeCount = Math.max(dodgeCount, 4);
        streak = Math.max(streak, 5);
        setupStage(stageNum, { familyId, isTrap: false, tierId, zoneIdx, dynamicLastTell: false, tellIdx: 4, noJitter: true });
        resolveUncoveredTruth();
      },
      demoSkipDodge({ familyId = 'violet', stageNum = 14, baseTotal = 860000000 } = {}) {
        totalValue = baseTotal;
        displayValue = baseTotal;
        clearedCount = Math.max(clearedCount, stageNum - 1);
        dodgeCount = Math.max(dodgeCount, 5);
        streak = Math.max(streak, 5);
        setupStage(stageNum, { familyId, isTrap: true, zoneIdx: 3, dynamicLastTell: false, tellIdx: 0, noJitter: true });
        // Scrape lower-right outer shell (avoiding TL Tell) then skip cleanly!
        carvePlasterSegment(objBox.cx + 22, objBox.cy + 18, objBox.cx + 70, objBox.cy + 68, 28);
        triggerSkipStage();
      },
      demoTrapGameOver({ familyId = 'bronze', stageNum = 16, baseTotal = 3420000000 } = {}) {
        totalValue = baseTotal;
        displayValue = baseTotal;
        clearedCount = Math.max(clearedCount, 10);
        dodgeCount = Math.max(dodgeCount, 6);
        rarestRelicThisRun = RELIC_TIERS[4];
        setupStage(stageNum, { familyId, isTrap: true, zoneIdx: 0, dynamicLastTell: false, tellIdx: 2, noJitter: true });
        resolveUncoveredTruth();
      },
      togglePurePoster() {
        if (phase === 'summary') purePosterMode = !purePosterMode;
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

      if (Math.abs(displayValue - totalValue) > 0.5) {
        const diff = totalValue - displayValue;
        displayValue += diff * Math.min(1, dt * 11);
        if (Math.abs(totalValue - displayValue) < Math.max(1, totalValue * 0.002)) {
          displayValue = totalValue;
        }
      } else {
        displayValue = totalValue;
      }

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
        // carvePlasterSegment may complete the wall and null out autoSwoop!
        if (autoSwoop) {
          autoSwoop.prevX = nx;
          autoSwoop.prevY = ny;
          if (p >= 1) {
            autoSwoop = null;
            if (!isDragging) knife.active = false;
          }
        }
      }

      if (phase === 'revealed_reward') revealTimer += dt;

      if (phase === 'skip_reveal') {
        skipTimer += dt;
        if (skipTimer >= 1.35) setupStage(stage + 1);
      }

      if (phase === 'disaster_anim') {
        disasterTimer += dt;
        if (hazardParticles.length < 72) {
          for (let i = 0; i < 3; i++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = 110 + Math.random() * 230;
            hazardParticles.push({
              x: objBox.cx + (Math.random() - 0.5) * 36,
              y: objBox.cy + (Math.random() - 0.5) * 36,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd - 45,
              r: 4 + Math.random() * 7,
              color: i % 2 === 0 ? curFamily.trap.vfxColor : '#FFFBEB',
              life: 0.48 + Math.random() * 0.36,
              maxLife: 0.84,
            });
          }
        }
        if (disasterTimer >= 1.35) openSummaryCard(true);
      }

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

      for (let i = hazardParticles.length - 1; i >= 0; i--) {
        const hp = hazardParticles[i];
        hp.life -= dt;
        if (hp.life <= 0) {
          hazardParticles.splice(i, 1);
          continue;
        }
        hp.vy += 320 * dt;
        hp.x += hp.vx * dt;
        hp.y += hp.vy * dt;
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

      // 1. Top HUD
      this.drawHud(ctx, contentX, hudY, contentW, hudH);

      // 2. Physical Wall Stage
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
            ? curFamily.trap.vfxColor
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

      // Layer 0: Varied masonry + LARGE deceptive outer object + (once locked) asymmetric decisive Tell
      ctx.drawImage(underCanvas, 0, 0);

      // Layer 1 & 2: Plaster topcoat + 3D torn edge shadow
      if (phase === 'scraping') {
        ctx.drawImage(plasterEdgeCanvas, 2, 3);
        ctx.drawImage(plasterCanvas, 0, 0);

        // Neutral pulsing focus ring ONLY when player actually starts uncovering the decisive Tell
        if (tellLocked && tellPct >= 0.18 && tellPct < 0.60) {
          const pulse = 0.55 + Math.sin(totalTime * 11) * 0.4;
          ctx.save();
          ctx.strokeStyle = `rgba(253, 224, 71, ${pulse})`;
          ctx.lineWidth = 2.8;
          ctx.setLineDash([6, 4]);
          roundRectPath(
            ctx,
            tellBox.cx - tellBox.sz * 0.5 - 3,
            tellBox.cy - tellBox.sz * 0.5 - 3,
            tellBox.sz + 6,
            tellBox.sz + 6,
            15,
          );
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }

        // Idle animated scraper hint on untouched Stage 1
        if (!hasInteracted && stage === 1 && scrapePct < 0.02) {
          const cycle = (totalTime * 0.92) % 1;
          const ease = cycle < 0.72 ? cycle / 0.72 : 1;
          const gx = 112 + ease * 136;
          const gy = 266 - ease * 88;
          ctx.save();
          ctx.strokeStyle = 'rgba(217, 119, 6, 0.72)';
          ctx.lineWidth = 4;
          ctx.setLineDash([8, 7]);
          ctx.beginPath();
          ctx.moveTo(112, 266);
          ctx.lineTo(gx, gy);
          ctx.stroke();
          ctx.setLineDash([]);
          drawPuttyKnife(ctx, gx, gy, Math.atan2(-88, 136) + Math.PI * 0.5, 0.92);
          ctx.restore();
        }
      } else {
        // Post-shatter full-truth illumination over the ACTUAL unearthed large object right where it sat!
        ctx.save();
        ctx.translate(objBox.cx, objBox.cy);
        ctx.rotate(totalTime * (curIsTrap ? -0.45 : 0.30));
        ctx.fillStyle = curIsTrap ? `${curFamily.trap.vfxColor}22` : 'rgba(253, 224, 71, 0.16)';
        for (let i = 0; i < 10; i++) {
          ctx.rotate((Math.PI * 2) / 10);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(-14, -220);
          ctx.lineTo(14, -220);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();

        // Highlight the decisive Tell ring so the player immediately sees the truth spot!
        if (tellLocked) {
          ctx.save();
          ctx.strokeStyle = curIsTrap ? curFamily.trap.vfxColor : '#FDE047';
          ctx.lineWidth = 2.8;
          ctx.setLineDash([6, 4]);
          roundRectPath(
            ctx,
            tellBox.cx - tellBox.sz * 0.5 - 3,
            tellBox.cy - tellBox.sz * 0.5 - 3,
            tellBox.sz + 6,
            tellBox.sz + 6,
            15,
          );
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }

        // Top & Bottom crisp truth pills inside wall (never overlapping the center stamp!)
        if (phase === 'revealed_reward') {
          roundRectPath(ctx, 26, 14, WALL_W - 52, 34, 17);
          ctx.fillStyle = 'rgba(12, 10, 8, 0.92)';
          ctx.fill();
          ctx.strokeStyle = '#FDE047';
          ctx.lineWidth = 1.8;
          ctx.stroke();
          fillFittedText(
            ctx,
            `${curRelic.rarity} 真宝（${curRelic.probText}）· 身价 +${formatMoney(curStageReward)}`,
            WALL_W * 0.5,
            31,
            WALL_W - 72,
            13.5,
            { weight: 900, color: '#FDE047' },
          );

          roundRectPath(ctx, 36, WALL_H - 48, WALL_W - 72, 34, 17);
          ctx.fillStyle = 'rgba(12, 10, 8, 0.92)';
          ctx.fill();
          ctx.strokeStyle = curRelic.color;
          ctx.lineWidth = 1.6;
          ctx.stroke();
          fillFittedText(
            ctx,
            `${curFamily.reward.name} · 藏在${curZone.label}`,
            WALL_W * 0.5,
            WALL_H - 31,
            WALL_W - 92,
            13.5,
            { weight: 900, color: curRelic.color },
          );
        } else {
          // Bottom identity tag during Skip-Reveal or Trap Disaster
          roundRectPath(ctx, 32, WALL_H - 48, WALL_W - 64, 34, 17);
          ctx.fillStyle = 'rgba(12, 10, 8, 0.92)';
          ctx.fill();
          ctx.strokeStyle = curIsTrap ? curFamily.trap.vfxColor : curRelic.color;
          ctx.lineWidth = 1.8;
          ctx.stroke();
          const tagTxt = curIsTrap
            ? `${curFamily.trap.badge} · ${curFamily.trap.name}（${curFamily.label}）`
            : `${curRelic.rarity} · ${curFamily.reward.name}（${curFamily.label}）`;
          fillFittedText(ctx, tagTxt, WALL_W * 0.5, WALL_H - 31, WALL_W - 84, 13.5, {
            weight: 900,
            color: curIsTrap ? curFamily.trap.vfxColor : curRelic.color,
          });
        }
      }

      // Color-matched hazard particles on trap trigger
      for (let i = 0; i < hazardParticles.length; i++) {
        const hp = hazardParticles[i];
        ctx.save();
        ctx.globalAlpha = clamp(hp.life / hp.maxLife, 0, 1) * 0.92;
        ctx.fillStyle = hp.color;
        ctx.beginPath();
        ctx.arc(hp.x, hp.y, hp.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Dust & plaster chips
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

      if (knife.active && phase === 'scraping') {
        drawPuttyKnife(ctx, knife.x, knife.y, knife.angle, knife.press);
      }

      // Dramatic Skip-Reveal Stamp
      if (phase === 'skip_reveal') {
        const stampScale = clamp(skipTimer * 6.5, 0.45, 1);
        ctx.save();
        ctx.translate(WALL_W * 0.5, WALL_H * 0.44);
        ctx.rotate(skipWasTrap ? -0.09 : 0.08);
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
              ? `躲过「${curFamily.trap.name}」 · 进入第 ${stage + 1} 关`
              : `躲过「${curFamily.trap.name}」 · 连击倍率保住 +0.3×！`,
            0,
            19,
            270,
            12.2,
            { weight: 800, color: '#FDE047' },
          );
        } else {
          fillFittedText(
            ctx,
            `血亏！错过 ${curRelic.rarity} 真宝！`,
            0,
            -11,
            270,
            24,
            { weight: 900, color: '#FFFBEB' },
          );
          fillFittedText(
            ctx,
            `擦肩「${curFamily.reward.name}」 +${formatMoney(curStageReward)} · 连击归零`,
            0,
            19,
            270,
            12.2,
            { weight: 800, color: '#FEF08A' },
          );
        }
        ctx.restore();
      }

      // Dramatic Non-Red Color-Matched Trap Stamp
      if (phase === 'disaster_anim') {
        const stampScale = clamp(disasterTimer * 5.8, 0.45, 1);
        ctx.save();
        ctx.translate(WALL_W * 0.5, WALL_H * 0.44);
        ctx.rotate(-0.12);
        ctx.scale(stampScale, stampScale);
        roundRectPath(ctx, -150, -38, 300, 76, 12);
        ctx.fillStyle = 'rgba(20, 14, 18, 0.95)';
        ctx.fill();
        ctx.strokeStyle = curFamily.trap.vfxColor;
        ctx.lineWidth = 3.2;
        ctx.stroke();
        fillFittedText(ctx, curFamily.trap.stamp, 0, -9, 276, 20.5, {
          weight: 900,
          color: curFamily.trap.vfxColor,
        });
        fillFittedText(ctx, curFamily.trap.sub, 0, 19, 274, 11.8, { weight: 800, color: '#FFFBEB' });
        ctx.restore();
      }

      // Floating popups (fitted so zero edge clipping ever happens!)
      for (let i = 0; i < popTexts.length; i++) {
        const p = popTexts[i];
        ctx.save();
        ctx.globalAlpha = clamp((p.life / p.maxLife) * 2.1, 0, 1);
        fillFittedText(ctx, p.text, p.x, p.y, WALL_W - 26, p.size, {
          weight: 900,
          color: p.color,
          strokeColor: 'rgba(10, 8, 6, 0.94)',
          strokeWidth: 5,
        });
        ctx.restore();
      }

      ctx.restore(); // end wall clip

      // Subtle scrape progress bar along inner top of wall
      if (phase === 'scraping') {
        const barW = wallW - 24;
        const barX = wallX + 12;
        const barY = wallY + 8;
        roundRectPath(ctx, barX, barY, barW, 5, 2.5);
        ctx.fillStyle = 'rgba(15, 12, 10, 0.42)';
        ctx.fill();
        const fillRatio = clamp(Math.max(objPct / 0.66, scrapePct / 0.86), 0, 1);
        if (fillRatio > 0.01) {
          roundRectPath(ctx, barX, barY, Math.max(8, barW * fillRatio), 5, 2.5);
          ctx.fillStyle = peekNotified ? '#FB7185' : curFamily.accent;
          ctx.fill();
        }
      }

      ctx.restore(); // end shake

      // 3. Bottom Action Dock
      rectSkipBtn = null;
      rectNextBtn = null;
      rectCashOutBtn = null;

      if (phase === 'scraping') {
        const tipY = safeBot - 68;
        let tipText;
        let tipColor = 'rgba(253, 230, 138, 0.88)';
        if (stage === 1) {
          tipText = '第 1 关热身必出奖 · 轻点或划动刮开大件暗物！';
          tipColor = '#6EE7B7';
        } else if (peekNotified) {
          tipText = '⚠ 核心已露一角！莫被外色迷惑，看清真假再决定！';
          tipColor = '#FDA4AF';
        } else if (shellSpotted) {
          tipText = `已挖出${curFamily.label}大件（外壳真假同色）· 挖核心还是跳关？`;
          tipColor = curFamily.accent;
        } else {
          tipText = `大件藏在墙面任意位置 · 越往后雷率越高，随时可跳！`;
        }
        fillFittedText(ctx, tipText, contentCx, tipY, contentW - 4, 11.8, {
          weight: 800,
          color: tipColor,
        });

        const btnH = 46;
        const btnY = safeBot - btnH - 6;
        rectSkipBtn = { x: contentX, y: btnY, w: contentW, h: btnH };

        const urgent = peekNotified || lastPartWhispered;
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
        const nextTrapPct = Math.round(getTrapProbability(stage + 1) * 100);
        const nextRewPct = 100 - nextTrapPct;
        const nextEst = Math.round(getStageBaseReward(stage + 1) * 2.5 * getComboMult());
        fillFittedText(
          ctx,
          `第 ${stage + 1} 关：雷率飙至 ${nextTrapPct}%（奖 ${nextRewPct}%）· 预计再加 ${formatMoney(nextEst)}+`,
          contentCx,
          safeBot - 72,
          contentW - 6,
          11.8,
          { weight: 800, color: nextTrapPct >= 60 ? '#FDA4AF' : '#FDE68A' },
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
          `即将进入第 ${stage + 1} 关（雷率 ${Math.round(getTrapProbability(stage + 1) * 100)}%）…轻触立即开刮`,
          contentCx,
          safeBot - 32,
          contentW - 8,
          12.5,
          { weight: 800, color: '#D6D3D1' },
        );
      }

      // 4. Confetti overlay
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

      // 5. Museum-grade Scorecard Modal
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
      const trapPct = Math.round(getTrapProbability(stage) * 100);
      const rewPct = 100 - trapPct;
      const stageBadgeText =
        stage === 1 ? '第 1 关 · 必出奖' : `第 ${stage} 关 · 雷${trapPct}% 奖${rewPct}%`;
      drawBadge(ctx, x + 86, r1Y, stageBadgeText, {
        bg:
          stage === 1
            ? 'rgba(16, 185, 129, 0.18)'
            : trapPct >= 60
              ? 'rgba(244, 63, 94, 0.28)'
              : trapPct >= 38
                ? 'rgba(245, 158, 11, 0.24)'
                : 'rgba(56, 189, 248, 0.18)',
        color:
          stage === 1
            ? '#6EE7B7'
            : trapPct >= 60
              ? '#FDA4AF'
              : trapPct >= 38
                ? '#FDE68A'
                : '#BAE6FD',
        border:
          stage === 1
            ? 'rgba(52, 211, 153, 0.44)'
            : trapPct >= 60
              ? 'rgba(251, 113, 133, 0.56)'
              : 'rgba(253, 224, 71, 0.42)',
        fontSize: 11.5,
        h: 24,
        padX: 10,
        maxWidth: 164,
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

      const accent = endedByTrap ? curFamily.trap.vfxColor : '#FDE047';

      roundRectPath(ctx, cardX, cardY, cardW, cardH, 24);
      const cg = ctx.createLinearGradient(cardX, cardY, cardX, cardY + cardH);
      cg.addColorStop(0, '#221B16');
      cg.addColorStop(0.5, '#15100D');
      cg.addColorStop(1, '#100C0A');
      ctx.fillStyle = cg;
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.4;
      ctx.stroke();

      ctx.fillStyle = accent;
      roundRectPath(ctx, cx - 54, cardY + 3, 108, 3.5, 2);
      ctx.fill();

      const statusText = endedByTrap ? `${curFamily.trap.badge} · 挑战止步` : '完胜套现 · 全身而退';
      drawBadge(ctx, cx, cardY + 34, statusText, {
        bg: endedByTrap ? `${accent}2E` : 'rgba(217, 119, 6, 0.28)',
        color: endedByTrap ? accent : '#FEF08A',
        border: `${accent}88`,
        fontSize: 13,
        h: 28,
        padX: 16,
      });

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
          label: '终局雷率',
          val: `${Math.round(getTrapProbability(stage) * 100)}%`,
          col: accent,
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

      const hookY = statY + statH + 24;
      const rareLine = endedByTrap
        ? `中招：${curFamily.trap.name}（${curFamily.label}）· 破墙 ${clearedCount} 堵`
        : rarestRelicThisRun
          ? `最高出货：${rarestRelicThisRun.rarity} 级真宝 · 破墙 ${clearedCount} 堵`
          : `成功破墙 ${clearedCount} 堵 · 历史纪录 ${formatMoney(record.bestValue)}`;
      fillFittedText(ctx, rareLine, cx, hookY, cardW - 32, 12.2, {
        weight: 800,
        color: '#E7E5E4',
      });

      const challengeLine = endedByTrap
        ? `我闯到 ${Math.round(getTrapProbability(stage) * 100)}% 雷率第 ${stage} 关狂赚 ${heroVal}，谁敢破纪录？`
        : `我盲刮 ${stage} 关稳收 ${heroVal}、神躲 ${dodgeCount} 雷，你敢赌到第几关？`;
      fillFittedText(ctx, challengeLine, cx, hookY + 24, cardW - 28, 12.8, {
        weight: 800,
        color: '#FDE68A',
      });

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
        fillFittedText(ctx, '同色真假盲刮 · 雷率步步飙升 · 敢来破纪录吗？', cx, sigY + 24, cardW - 32, 11.2, {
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
