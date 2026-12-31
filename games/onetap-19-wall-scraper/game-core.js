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
const STORAGE_KEY = 'wall_scraper_part_to_whole_v4';
const ASSET_VER = '20261231w4';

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
    stencil: '猜真假',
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
    stencil: '盲刮',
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
    stencil: '鉴宝',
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
    stencil: '暗藏',
    chipColor: '#D6C89E',
    chipBack: '#928052',
  },
  {
    name: '深层玄岩老灰墙',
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

// 6 Full-Wall Part-to-Whole Twin Pairs!
// Every pair shares the EXACT SAME dominant color & recessed masonry arch —
// players literally deduce the WHOLE object from scraped partial textures, curves, and silhouettes!
const TWIN_PAIRS = [
  {
    id: 'gold',
    label: '金黄系',
    accent: '#FDE047',
    reward: {
      name: '黄金元宝金砖山',
      img: `assets/gold_reward.jpg?v=${ASSET_VER}`,
      hint: '光滑倒角金条 + 元宝光泽',
    },
    trap: {
      id: 'hornet_nest',
      name: '巨型金黄马蜂窝',
      img: `assets/gold_trap.jpg?v=${ASSET_VER}`,
      badge: '🐝 捅破蜂窝',
      stamp: '竟是巨型马蜂窝 · 挑战结束！',
      sub: '金黄纹路竟是蜂巢纸壳，毒蜂倾巢而出！',
      vfxColor: '#FACC15',
    },
  },
  {
    id: 'emerald',
    label: '翠绿系',
    accent: '#34D399',
    reward: {
      name: '帝王绿翡翠玉白菜',
      img: `assets/emerald_reward.jpg?v=${ASSET_VER}`,
      hint: '透亮白玉菜叶 + 翡翠皇冠',
    },
    trap: {
      id: 'emerald_viper',
      name: '翡翠剧毒竹叶青',
      img: `assets/emerald_trap.jpg?v=${ASSET_VER}`,
      badge: '🐍 毒蛇惊现',
      stamp: '吵醒翡翠竹叶青 · 挑战结束！',
      sub: '绿得像帝王绿，其实是盘在墙洞的剧毒蛇！',
      vfxColor: '#10B981',
    },
  },
  {
    id: 'cobalt',
    label: '青花冰蓝系',
    accent: '#38BDF8',
    reward: {
      name: '元青花龙纹大瓷瓶',
      img: `assets/cobalt_reward.jpg?v=${ASSET_VER}`,
      hint: '青花云龙笔触 + 瓷釉弧面',
    },
    trap: {
      id: 'water_main',
      name: '冰蓝高压爆裂主水管',
      img: `assets/cobalt_trap.jpg?v=${ASSET_VER}`,
      badge: '💦 高压爆管',
      stamp: '铲爆高压主水管 · 挑战结束！',
      sub: '以为是青花釉面，一铲捅出高压喷泉！',
      vfxColor: '#38BDF8',
    },
  },
  {
    id: 'violet',
    label: '魅紫系',
    accent: '#C084FC',
    reward: {
      name: '紫水晶聚宝晶洞',
      img: `assets/violet_reward.jpg?v=${ASSET_VER}`,
      hint: '晶簇尖棱折射 + 金矿星芒',
    },
    trap: {
      id: 'tesla_box',
      name: '380V 紫弧高压电箱',
      img: `assets/violet_trap.jpg?v=${ASSET_VER}`,
      badge: '⚡ 紫弧触电',
      stamp: '触碰 380V 高压电箱 · 挑战结束！',
      sub: '紫光闪得像晶洞，其实是老楼裸露高压变电箱！',
      vfxColor: '#A855F7',
    },
  },
  {
    id: 'red',
    label: '朱红捆扎系',
    accent: '#FB7185',
    reward: {
      name: '墙洞百元厚钞山',
      img: `assets/red_reward.jpg?v=${ASSET_VER}`,
      hint: '方正纸钞边角 + 散落金币',
    },
    trap: {
      id: 'tnt_bundle',
      name: '捆绑定时炸药包',
      img: `assets/red_trap.jpg?v=${ASSET_VER}`,
      badge: '🧨 引爆炸药',
      stamp: '点爆墙内炸药包 · 挑战结束！',
      sub: '同样红底配白带，底下竟然是圆柱炸药管！',
      vfxColor: '#FB7185',
    },
  },
  {
    id: 'bronze',
    label: '古铜系',
    accent: '#FDBA74',
    reward: {
      name: '青铜古钱聚宝鼎',
      img: `assets/bronze_reward.jpg?v=${ASSET_VER}`,
      hint: '蟠龙铜纹鼎耳 + 满鼎方孔钱',
    },
    trap: {
      id: 'naval_mine',
      name: '古铜带角老水雷',
      img: `assets/bronze_trap.jpg?v=${ASSET_VER}`,
      badge: '💣 触发水雷',
      stamp: '铲中带角古铜水雷 · 挑战结束！',
      sub: '铆钉古铜球配尖角引信，差一点就误认聚宝鼎！',
      vfxColor: '#F59E0B',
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

// Monotonically increasing Trap probability EVERY SINGLE STAGE (0% -> 20% -> 27% -> ... -> 94%!)
export function getTrapProbability(stage) {
  const table = [0, 0, 0.20, 0.27, 0.34, 0.40, 0.46, 0.52, 0.57, 0.62, 0.66, 0.70, 0.74, 0.77, 0.80, 0.82];
  if (stage <= 1) return 0;
  if (stage < table.length) return table[stage];
  return clamp(0.82 + (stage - 15) * 0.02, 0.82, 0.94);
}

function getRewardProbability(stage) {
  return 1 - getTrapProbability(stage);
}

// Safe Inspection Limit (% of wall you can peel before auto-opening!) — tightens cleanly as stages deepen!
function getInspectLimit(stage) {
  if (stage <= 1) return 0.48;
  if (stage <= 3) return 0.42;
  if (stage <= 6) return 0.36;
  if (stage <= 10) return 0.30;
  if (stage <= 15) return 0.25;
  return 0.22;
}

// Risk-adjusted exponential additive reward: surviving deep high-trap walls pays HUGE!
function getStageBaseReward(stage) {
  const riskPremium = 1 / Math.max(0.14, getRewardProbability(stage));
  return 1000 * Math.pow(1.42, Math.max(0, stage - 1)) * Math.pow(riskPremium, 0.78);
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
  if (val >= 1e16) return { title: '宇宙鉴宝之神', col: '#FB7185' };
  if (val >= 1e12) return { title: '万兆盲刮至尊', col: '#F472B6' };
  if (val >= 1e8) return { title: '百亿火眼墙王', col: '#FDE047' };
  if (val >= 1e6) return { title: '百万摸金判官', col: '#F59E0B' };
  if (val >= 1e5) return { title: '慧眼识宝大师', col: '#38BDF8' };
  if (dodgeCount >= 3) return { title: '局部排雷神探', col: '#34D399' };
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

// ---------- Image Cache & Background Preloader ----------
const IMAGE_CACHE = new Map();

function loadArtwork(relUrl, onReady) {
  const cached = IMAGE_CACHE.get(relUrl);
  if (cached) {
    if (cached.ready && onReady) onReady(cached.img);
    else if (onReady) cached.callbacks.push(onReady);
    return cached.img;
  }
  const img = new Image();
  const entry = { img, ready: false, callbacks: onReady ? [onReady] : [] };
  IMAGE_CACHE.set(relUrl, entry);
  img.onload = () => {
    entry.ready = true;
    const cbs = entry.callbacks.splice(0);
    for (const fn of cbs) {
      try {
        fn(img);
      } catch (_) {}
    }
  };
  img.src = relUrl;
  return img;
}

function preloadAllArtworks() {
  // Stagger background preload gently so first stage loads in <40ms and subsequent stages are 0ms instant!
  for (const pair of TWIN_PAIRS) {
    loadArtwork(pair.reward.img);
    loadArtwork(pair.trap.img);
  }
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

  function playWarnTick() {
    const ac = ensure();
    if (!ac) return;
    try {
      const t = ac.currentTime;
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(420, t);
      o.frequency.exponentialRampToValueAtTime(580, t + 0.09);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.10, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      o.connect(g);
      g.connect(ac.destination);
      o.start(t);
      o.stop(t + 0.14);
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
      o.type = kind === 'tesla_box' || kind === 'hornet_nest' ? 'square' : 'sawtooth';
      o.frequency.setValueAtTime(kind === 'tesla_box' ? 320 : 185, t);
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
        bp.frequency.value = kind === 'water_main' ? 980 : 520;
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
    playWarnTick,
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
  g.font = theme.stencil.length >= 3 ? '900 32px "PingFang SC", sans-serif' : '900 44px "PingFang SC", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(theme.stencil, 0, 2);
  g.restore();

  const edgeG = g.createLinearGradient(0, 0, w, 0);
  edgeG.addColorStop(0, 'rgba(0,0,0,0.09)');
  edgeG.addColorStop(0.06, 'rgba(0,0,0,0)');
  edgeG.addColorStop(0.94, 'rgba(0,0,0,0)');
  edgeG.addColorStop(1, 'rgba(0,0,0,0.11)');
  g.fillStyle = edgeG;
  g.fillRect(0, 0, w, h);
}

function paintFallbackRecess(g, w, h, accent) {
  const bg = g.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#2B1D17');
  bg.addColorStop(1, '#150D0A');
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  const rg = g.createRadialGradient(w * 0.5, h * 0.5, 20, w * 0.5, h * 0.5, 160);
  rg.addColorStop(0, `${accent}44`);
  rg.addColorStop(1, `${accent}00`);
  g.fillStyle = rg;
  g.fillRect(0, 0, w, h);
}

function paintFullWallArtwork(g, w, h, img, transform) {
  if (!img || !img.complete || !(img.naturalWidth > 0)) return;
  g.save();
  g.clearRect(0, 0, w, h);
  const { flipX, zoom, panX, panY } = transform;
  const dw = w * zoom;
  const dh = h * zoom;
  const dx = (w - dw) * 0.5 + panX;
  const dy = (h - dh) * 0.5 + panY;

  if (flipX) {
    g.translate(w, 0);
    g.scale(-1, 1);
    g.drawImage(img, w - (dx + dw), dy, dw, dh);
  } else {
    g.drawImage(img, dx, dy, dw, dh);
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
  ctx.moveTo(-22, 5);
  ctx.lineTo(22, 5);
  ctx.lineTo(12, 36);
  ctx.lineTo(-12, 36);
  ctx.closePath();
  ctx.fill();

  const bladeG = ctx.createLinearGradient(-20, 0, 20, 32);
  bladeG.addColorStop(0, '#F8FAFC');
  bladeG.addColorStop(0.42, '#CBD5E1');
  bladeG.addColorStop(0.75, '#94A3B8');
  bladeG.addColorStop(1, '#E2E8F0');
  ctx.beginPath();
  ctx.moveTo(-22, 0);
  ctx.lineTo(22, 0);
  ctx.lineTo(11, 32);
  ctx.lineTo(-11, 32);
  ctx.closePath();
  ctx.fillStyle = bladeG;
  ctx.fill();
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-21, 1);
  ctx.lineTo(21, 1);
  ctx.stroke();

  ctx.fillStyle = '#D97706';
  roundRectPath(ctx, -10, 30, 20, 8, 3);
  ctx.fill();

  const woodG = ctx.createLinearGradient(-9, 38, 9, 38);
  woodG.addColorStop(0, '#7C2D12');
  woodG.addColorStop(0.45, '#B45309');
  woodG.addColorStop(1, '#5C1E0C');
  ctx.fillStyle = woodG;
  roundRectPath(ctx, -9, 37, 18, 44, 8);
  ctx.fill();
  ctx.strokeStyle = '#431407';
  ctx.lineWidth = 1.3;
  ctx.stroke();

  ctx.fillStyle = '#FDE68A';
  ctx.beginPath();
  ctx.arc(0, 50, 2.2, 0, Math.PI * 2);
  ctx.arc(0, 66, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// =========================================================================
// Main Core Factory — Part-to-Whole Visual Deduction Wall Scraper (v4)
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

  // Per-stage secret & artwork state
  let phase = 'scraping'; // 'scraping' | 'revealed_reward' | 'skip_reveal' | 'disaster_anim' | 'summary'
  let curTheme = WALL_THEMES[0];
  let curPair = TWIN_PAIRS[0];
  let curIsTrap = false;
  let curRelic = RELIC_TIERS[0];
  let curStageReward = 0;
  let curEagleBonus = 1.0;
  let curInspectLimit = 0.48;
  let curArtTransform = { flipX: false, zoom: 1.04, panX: 0, panY: 0 };
  let curStageToken = 0;
  let warnAlerted = false;
  let trapTriggerReason = 'over_scrape'; // 'over_scrape' | 'wrong_call'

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

  // Wall scrape coverage grid
  const grid = new Uint8Array(GRID_TOTAL);
  let scrapedCount = 0;
  let scrapePct = 0;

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
  let rectClaimBtn = null;
  let rectNextBtn = null;
  let rectCashOutBtn = null;
  let rectReplay = null;
  let rectPosterToggle = null;
  let rectSoundBtn = null;
  let rectFullscreenBtn = null;
  let lastPairId = null;

  function getComboMult() {
    return 1 + streak * 0.25 + dodgeCount * 0.30;
  }

  function computeEarlyCallBonus(pct) {
    if (pct <= 0.14) return 1.8;
    if (pct <= 0.24) return 1.4;
    return 1.0;
  }

  function setupStage(targetStage, forced = null) {
    stage = targetStage;
    curStageToken += 1;
    const myToken = curStageToken;

    phase = 'scraping';
    revealTimer = 0;
    skipTimer = 0;
    disasterTimer = 0;
    warnAlerted = false;
    curEagleBonus = 1.0;
    trapTriggerReason = 'over_scrape';
    autoSwoop = null;
    isDragging = false;
    knife.active = false;

    grid.fill(0);
    scrapedCount = 0;
    scrapePct = 0;
    hazardParticles.length = 0;

    curTheme = WALL_THEMES[(stage - 1) % WALL_THEMES.length];
    curInspectLimit = getInspectLimit(stage);

    // Monotonically rising Trap probability EVERY stage!
    const trapProb = getTrapProbability(stage);
    curIsTrap = forced && typeof forced.isTrap === 'boolean' ? forced.isTrap : Math.random() < trapProb;

    // Pick Twin Pair avoiding immediate back-to-back repeats
    if (forced && forced.pairId) {
      curPair = TWIN_PAIRS.find((p) => p.id === forced.pairId) || TWIN_PAIRS[0];
    } else {
      const pool = TWIN_PAIRS.filter((p) => p.id !== lastPairId);
      curPair = pool[Math.floor(Math.random() * pool.length)];
    }
    lastPairId = curPair.id;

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

    // Subtle zoom/pan/flip variation so partial scraping never stays memorized at identical pixel coords!
    const zoom = forced && forced.noJitter ? 1.02 : 1.04 + Math.random() * 0.10;
    const maxPanX = (WALL_W * (zoom - 1)) * 0.45;
    const maxPanY = (WALL_H * (zoom - 1)) * 0.45;
    curArtTransform = {
      flipX: forced && forced.noJitter ? false : Math.random() < 0.5,
      zoom,
      panX: forced && forced.noJitter ? 0 : (Math.random() * 2 - 1) * maxPanX,
      panY: forced && forced.noJitter ? 0 : (Math.random() * 2 - 1) * maxPanY,
    };

    // Paint fallback dark recess first, then draw the full-bleed crisp twin illustration as soon as ready!
    paintFallbackRecess(underCtx, WALL_W, WALL_H, curPair.accent);
    const artUrl = curIsTrap ? curPair.trap.img : curPair.reward.img;
    loadArtwork(artUrl, (img) => {
      if (myToken !== curStageToken) return;
      paintFullWallArtwork(underCtx, WALL_W, WALL_H, img, curArtTransform);
    });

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
    lastPairId = null;
    curls.length = 0;
    dust.length = 0;
    confetti.length = 0;
    hazardParticles.length = 0;
    popTexts.length = 0;
    juice.clear();
    setupStage(1);
    preloadAllArtworks();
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
    for (let i = popTexts.length - 1; i >= 0; i--) {
      if (Math.abs(popTexts[i].y - wy) < 36) popTexts.splice(i, 1);
    }
    popTexts.push({
      x: wx,
      y: wy,
      vy: -26,
      text,
      color,
      size,
      life: 1.05,
      maxLife: 1.05,
    });
  }

  // ---------- Surgical Plaster Carving & Safe Inspection Budget ----------
  function carvePlasterSegment(x0, y0, x1, y1, radius = 21) {
    if (phase !== 'scraping') return;
    const dx = x1 - x0;
    const dy = y1 - y0;
    const dist = Math.hypot(dx, dy);
    const steps = Math.max(1, Math.ceil(dist / 6));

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
      plasterEdgeCtx.arc(px, py, radius + 3.2, 0, Math.PI * 2);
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
    }

    plasterCtx.restore();
    plasterEdgeCtx.restore();

    scrapePct = scrapedCount / GRID_TOTAL;

    if (newlyCleared > 0) {
      const nx = dist > 0.1 ? dx / dist : 0;
      const ny = dist > 0.1 ? dy / dist : -1;
      spawnScrapeParticles(x1, y1, nx, ny, clamp(newlyCleared / 5, 0.7, 1.7));
      audio.playScrape(clamp(0.5 + newlyCleared * 0.08, 0.55, 1.0));
      juice.addShake(Math.min(4.5, 1.2 + newlyCleared * 0.20));
    }

    // Tension warning when approaching 75% of safe inspection budget
    const budgetRatio = scrapePct / curInspectLimit;
    if (!warnAlerted && budgetRatio >= 0.74 && budgetRatio < 1.0) {
      warnAlerted = true;
      audio.playWarnTick();
      juice.addShake(5);
      spawnPopText(WALL_W * 0.5, 72, '⚠ 快到警戒线！立即判断是奖还是雷！', '#FDA4AF', 16.5);
    }

    // Crossing the inspection limit automatically commits to opening the wall!
    if (scrapePct >= curInspectLimit) {
      commitOpenWall(false);
    }
  }

  function shatterAllPlaster() {
    plasterCtx.clearRect(0, 0, WALL_W, WALL_H);
    plasterEdgeCtx.clearRect(0, 0, WALL_W, WALL_H);
    grid.fill(1);
    scrapedCount = GRID_TOTAL;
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

  // Player taps "是奖 · 全刮开！" (isEarlyCall = true) OR scrapes past inspection limit (isEarlyCall = false)
  function commitOpenWall(isEarlyCall) {
    if (phase !== 'scraping') return;
    const pctAtCall = scrapePct;
    shatterAllPlaster();
    scrapePct = 1;

    if (curIsTrap) {
      phase = 'disaster_anim';
      disasterTimer = 0;
      endedByTrap = true;
      trapTriggerReason = isEarlyCall ? 'wrong_call' : 'over_scrape';
      audio.playDisaster(curPair.trap.id);
      juice.addShake(16);
      commitRecord();
      spawnPopText(
        WALL_W * 0.5,
        52,
        isEarlyCall ? '看走眼了！竟然是雷！' : '刮超警戒线！触发暗雷！',
        curPair.trap.vfxColor,
        20,
      );
    } else {
      phase = 'revealed_reward';
      revealTimer = 0;
      curEagleBonus = isEarlyCall ? computeEarlyCallBonus(pctAtCall) : 1.0;
      const finalGain = Math.round(curStageReward * curEagleBonus);
      curStageReward = finalGain;
      totalValue += finalGain;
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
      const isBig = curRelic.id === 'SR' || curRelic.id === 'SSR' || curRelic.id === 'UR' || curEagleBonus > 1;
      juice.addShake(isBig ? 12 : 6);
      if (isBig || stage === 1) spawnConfetti(curRelic.id === 'UR' ? 76 : 48);
      spawnPopText(
        WALL_W * 0.5,
        WALL_H * 0.54,
        curEagleBonus > 1 ? `慧眼 ×${curEagleBonus.toFixed(1)}！+${formatMoney(finalGain)}` : `+${formatMoney(finalGain)}`,
        curRelic.color,
        isBig ? 24 : 21,
      );
    }
  }

  function triggerSkipStage() {
    if (phase !== 'scraping') return;
    const pctAtSkip = scrapePct;
    skipWasTrap = curIsTrap;
    skipWasBlind = pctAtSkip < 0.04;
    shatterAllPlaster();
    scrapePct = 1;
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
    const ang = -0.35 + (Math.random() - 0.5) * 0.6;
    const halfLen = 38;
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
      dur: 0.14,
      prevX: sx,
      prevY: sy,
      radius: 21,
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
        inspectLimitPct: Math.round(curInspectLimit * 100),
        scrapePct: Math.round(scrapePct * 100),
        totalValue,
        clearedCount,
        dodgeCount,
        streak,
        comboMult: +getComboMult().toFixed(2),
        eagleBonus: curEagleBonus,
        isTrap: curIsTrap,
        pairId: curPair.id,
        itemName: curIsTrap ? curPair.trap.name : curPair.reward.name,
        isFeed,
        purePosterMode,
        skipBtnCenter: rectSkipBtn
          ? { x: Math.round(rectSkipBtn.x + rectSkipBtn.w * 0.5), y: Math.round(rectSkipBtn.y + rectSkipBtn.h * 0.5) }
          : null,
        claimBtnCenter: rectClaimBtn
          ? { x: Math.round(rectClaimBtn.x + rectClaimBtn.w * 0.5), y: Math.round(rectClaimBtn.y + rectClaimBtn.h * 0.5) }
          : null,
      }),
      // Async helper waiting for current stage artwork to finish loading onto underCanvas
      waitArtReady() {
        return new Promise((resolve) => {
          const url = curIsTrap ? curPair.trap.img : curPair.reward.img;
          loadArtwork(url, (img) => {
            paintFullWallArtwork(underCtx, WALL_W, WALL_H, img, curArtTransform);
            resolve(true);
          });
        });
      },
      // Demo: partial organic scraping strokes revealing parts of the full-wall object!
      demoPartialDeduction({ pairId = 'emerald', isTrap = true, stageNum = 8, baseTotal = 28500000, strokes = null } = {}) {
        totalValue = baseTotal;
        displayValue = baseTotal;
        clearedCount = Math.max(clearedCount, stageNum - 1);
        dodgeCount = Math.max(dodgeCount, 3);
        streak = Math.max(streak, 3);
        setupStage(stageNum, { pairId, isTrap, noJitter: true });
        const lines = strokes || [
          [110, 150, 225, 195, 22],
          [145, 260, 245, 315, 22],
        ];
        for (const [x0, y0, x1, y1, r] of lines) {
          carvePlasterSegment(x0, y0, x1, y1, r);
        }
      },
      demoClaimWin({ pairId = 'cobalt', tierId = 'SSR', stageNum = 10, baseTotal = 98000000 } = {}) {
        totalValue = baseTotal;
        displayValue = baseTotal;
        clearedCount = Math.max(clearedCount, stageNum - 1);
        dodgeCount = Math.max(dodgeCount, 4);
        streak = Math.max(streak, 4);
        setupStage(stageNum, { pairId, isTrap: false, tierId, noJitter: true });
        carvePlasterSegment(120, 170, 235, 215, 22);
        commitOpenWall(true);
      },
      demoSkipDodge({ pairId = 'gold', stageNum = 12, baseTotal = 245000000 } = {}) {
        totalValue = baseTotal;
        displayValue = baseTotal;
        clearedCount = Math.max(clearedCount, stageNum - 1);
        dodgeCount = Math.max(dodgeCount, 5);
        streak = Math.max(streak, 5);
        setupStage(stageNum, { pairId, isTrap: true, noJitter: true });
        carvePlasterSegment(115, 155, 230, 200, 22);
        triggerSkipStage();
      },
      demoTrapBoom({ pairId = 'red', stageNum = 15, baseTotal = 1860000000 } = {}) {
        totalValue = baseTotal;
        displayValue = baseTotal;
        clearedCount = Math.max(clearedCount, 10);
        dodgeCount = Math.max(dodgeCount, 6);
        rarestRelicThisRun = RELIC_TIERS[4];
        setupStage(stageNum, { pairId, isTrap: true, noJitter: true });
        carvePlasterSegment(120, 180, 240, 230, 22);
        commitOpenWall(true);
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
      preloadAllArtworks();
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
        if (skipTimer >= 1.45) setupStage(stage + 1);
      }

      if (phase === 'disaster_anim') {
        disasterTimer += dt;
        if (hazardParticles.length < 72) {
          for (let i = 0; i < 3; i++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = 110 + Math.random() * 230;
            hazardParticles.push({
              x: WALL_W * 0.5 + (Math.random() - 0.5) * 60,
              y: WALL_H * 0.5 + (Math.random() - 0.5) * 60,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd - 45,
              r: 4 + Math.random() * 7,
              color: i % 2 === 0 ? curPair.trap.vfxColor : '#FFFBEB',
              life: 0.48 + Math.random() * 0.36,
              maxLife: 0.84,
            });
          }
        }
        if (disasterTimer >= 1.45) openSummaryCard(true);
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
          if (rectClaimBtn && hitRect(pt, rectClaimBtn)) {
            if (scrapePct < 0.03) {
              // Helpful starter scrape if player hasn't scratched a single pixel yet!
              hasInteracted = true;
              launchTapSwoop(WALL_W * 0.5, WALL_H * 0.48);
            } else {
              commitOpenWall(true);
            }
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
            carvePlasterSegment(lastWallPt.x, lastWallPt.y, wp.x, wp.y, 21);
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
      const dockH = 90;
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

      const budgetRatio = clamp(scrapePct / curInspectLimit, 0, 1);
      const framePad = 8;
      roundRectPath(ctx, wallX - framePad, wallY - framePad, wallW + framePad * 2, wallH + framePad * 2, 18);
      ctx.fillStyle = '#2B2018';
      ctx.fill();
      const frameStroke =
        phase === 'revealed_reward'
          ? '#FDE047'
          : phase === 'disaster_anim'
            ? curPair.trap.vfxColor
            : phase === 'skip_reveal'
              ? skipWasTrap
                ? '#34D399'
                : '#F59E0B'
              : budgetRatio >= 0.74
                ? '#FB7185'
                : 'rgba(212, 175, 55, 0.44)';
      ctx.strokeStyle = frameStroke;
      ctx.lineWidth = phase === 'scraping' && budgetRatio < 0.74 ? 2 : 2.6;
      ctx.stroke();

      // Clipped logical wall interior
      ctx.save();
      roundRectPath(ctx, wallX, wallY, wallW, wallH, 12);
      ctx.clip();
      ctx.translate(wallX, wallY);
      ctx.scale(scale, scale);

      // Layer 0: FULL-WALL high-craft twin illustration (100% real visual clues everywhere!)
      ctx.drawImage(underCanvas, 0, 0);

      // Layer 1 & 2: Plaster topcoat + 3D torn edge shadow while scraping
      if (phase === 'scraping') {
        ctx.drawImage(plasterEdgeCanvas, 2, 3);
        ctx.drawImage(plasterCanvas, 0, 0);

        // Idle animated putty-knife tutorial on untouched Stage 1
        if (!hasInteracted && stage === 1 && scrapePct < 0.02) {
          const cycle = (totalTime * 0.92) % 1;
          const ease = cycle < 0.72 ? cycle / 0.72 : 1;
          const gx = 112 + ease * 136;
          const gy = 264 - ease * 84;
          ctx.save();
          ctx.strokeStyle = 'rgba(217, 119, 6, 0.76)';
          ctx.lineWidth = 4;
          ctx.setLineDash([8, 7]);
          ctx.beginPath();
          ctx.moveTo(112, 264);
          ctx.lineTo(gx, gy);
          ctx.stroke();
          ctx.setLineDash([]);
          drawPuttyKnife(ctx, gx, gy, Math.atan2(-84, 136) + Math.PI * 0.5, 0.92);
          ctx.restore();
        }
      } else {
        // Post-shatter full-artwork showcase pills (let the gorgeous full-bleed art shine cleanly!)
        if (phase === 'revealed_reward') {
          roundRectPath(ctx, 20, 14, WALL_W - 40, 34, 17);
          ctx.fillStyle = 'rgba(12, 10, 8, 0.88)';
          ctx.fill();
          ctx.strokeStyle = '#FDE047';
          ctx.lineWidth = 1.8;
          ctx.stroke();
          const bonusTxt = curEagleBonus > 1 ? ` · 慧眼×${curEagleBonus.toFixed(1)}` : '';
          fillFittedText(
            ctx,
            `${curRelic.rarity} 真宝${bonusTxt} · +${formatMoney(curStageReward)}`,
            WALL_W * 0.5,
            31,
            WALL_W - 60,
            13.5,
            { weight: 900, color: '#FDE047' },
          );

          roundRectPath(ctx, 32, WALL_H - 48, WALL_W - 64, 34, 17);
          ctx.fillStyle = 'rgba(12, 10, 8, 0.90)';
          ctx.fill();
          ctx.strokeStyle = curRelic.color;
          ctx.lineWidth = 1.6;
          ctx.stroke();
          fillFittedText(
            ctx,
            `${curPair.reward.name}（${curPair.label}真宝）`,
            WALL_W * 0.5,
            WALL_H - 31,
            WALL_W - 84,
            13.5,
            { weight: 900, color: curRelic.color },
          );
        } else {
          roundRectPath(ctx, 26, WALL_H - 48, WALL_W - 52, 34, 17);
          ctx.fillStyle = 'rgba(12, 10, 8, 0.90)';
          ctx.fill();
          ctx.strokeStyle = curIsTrap ? curPair.trap.vfxColor : curRelic.color;
          ctx.lineWidth = 1.8;
          ctx.stroke();
          const tagTxt = curIsTrap
            ? `${curPair.trap.badge} · ${curPair.trap.name}`
            : `${curRelic.rarity} 真宝 · ${curPair.reward.name}`;
          fillFittedText(ctx, tagTxt, WALL_W * 0.5, WALL_H - 31, WALL_W - 72, 13.5, {
            weight: 900,
            color: curIsTrap ? curPair.trap.vfxColor : curRelic.color,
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

      // Dust & curling plaster chips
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

      // Dramatic Skip-Reveal Stamp (placed cleanly at upper-middle so the revealed artwork stays recognizable!)
      if (phase === 'skip_reveal') {
        const stampScale = clamp(skipTimer * 6.5, 0.45, 1);
        ctx.save();
        ctx.translate(WALL_W * 0.5, WALL_H * 0.24);
        ctx.rotate(skipWasTrap ? -0.06 : 0.05);
        ctx.scale(stampScale, stampScale);
        roundRectPath(ctx, -150, -36, 300, 72, 14);
        ctx.fillStyle = skipWasTrap ? 'rgba(6, 95, 70, 0.94)' : 'rgba(180, 83, 9, 0.94)';
        ctx.fill();
        ctx.strokeStyle = skipWasTrap ? '#6EE7B7' : '#FEF08A';
        ctx.lineWidth = 2.8;
        ctx.stroke();
        if (skipWasTrap) {
          fillFittedText(
            ctx,
            skipWasBlind ? '运气躲雷！差点踩坑！' : '神预判！局部识破暗雷！',
            0,
            -9,
            274,
            21,
            { weight: 900, color: '#ECFDF5' },
          );
          fillFittedText(
            ctx,
            skipWasBlind
              ? `躲过「${curPair.trap.name}」 · 进入第 ${stage + 1} 关`
              : `躲过「${curPair.trap.name}」 · 连击倍率保住 +0.3×！`,
            0,
            17,
            274,
            12,
            { weight: 800, color: '#FDE047' },
          );
        } else {
          fillFittedText(
            ctx,
            `血亏！跳过 ${curRelic.rarity} 真宝！`,
            0,
            -9,
            274,
            21,
            { weight: 900, color: '#FFFBEB' },
          );
          fillFittedText(
            ctx,
            `错失「${curPair.reward.name}」 +${formatMoney(curStageReward)} · 连击归零`,
            0,
            17,
            274,
            12,
            { weight: 800, color: '#FEF08A' },
          );
        }
        ctx.restore();
      }

      // Dramatic Non-Red Color-Matched Trap Stamp (upper-middle so player clearly sees the full snake/hornet/pipe/tnt!)
      if (phase === 'disaster_anim') {
        const stampScale = clamp(disasterTimer * 5.8, 0.45, 1);
        ctx.save();
        ctx.translate(WALL_W * 0.5, WALL_H * 0.24);
        ctx.rotate(-0.08);
        ctx.scale(stampScale, stampScale);
        roundRectPath(ctx, -152, -36, 304, 72, 12);
        ctx.fillStyle = 'rgba(18, 13, 16, 0.94)';
        ctx.fill();
        ctx.strokeStyle = curPair.trap.vfxColor;
        ctx.lineWidth = 3;
        ctx.stroke();
        fillFittedText(ctx, curPair.trap.stamp, 0, -9, 280, 19.5, {
          weight: 900,
          color: curPair.trap.vfxColor,
        });
        fillFittedText(ctx, curPair.trap.sub, 0, 17, 276, 11.5, { weight: 800, color: '#FFFBEB' });
        ctx.restore();
      }

      // Fitted floating popups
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

      // Live Safe Inspection Budget Bar + Numeric Pill along top inner edge while scraping!
      if (phase === 'scraping') {
        const barW = wallW - 24;
        const barX = wallX + 12;
        const barY = wallY + 8;
        roundRectPath(ctx, barX, barY, barW, 6, 3);
        ctx.fillStyle = 'rgba(15, 12, 10, 0.50)';
        ctx.fill();
        if (budgetRatio > 0.01) {
          roundRectPath(ctx, barX, barY, Math.max(8, barW * budgetRatio), 6, 3);
          ctx.fillStyle = budgetRatio >= 0.74 ? '#FB7185' : '#F59E0B';
          ctx.fill();
        }

        // Compact live readout pill in top-right of wall ("探测 14% / 36%")
        const pctNow = Math.round(scrapePct * 100);
        const pctLim = Math.round(curInspectLimit * 100);
        const pillW = 104;
        const pillH = 22;
        const pillX = wallX + wallW - pillW - 10;
        const pillY = wallY + 19;
        roundRectPath(ctx, pillX, pillY, pillW, pillH, 11);
        ctx.fillStyle = budgetRatio >= 0.74 ? 'rgba(136, 19, 55, 0.88)' : 'rgba(18, 14, 12, 0.80)';
        ctx.fill();
        ctx.strokeStyle = budgetRatio >= 0.74 ? '#FDA4AF' : 'rgba(253, 224, 71, 0.45)';
        ctx.lineWidth = 1.1;
        ctx.stroke();
        fillFittedText(
          ctx,
          `探测 ${pctNow}% / ${pctLim}%`,
          pillX + pillW * 0.5,
          pillY + pillH * 0.5 + 0.5,
          pillW - 10,
          11,
          { weight: 800, color: budgetRatio >= 0.74 ? '#FFF1F2' : '#FEF3C7' },
        );
      }

      ctx.restore(); // end shake

      // 3. Bottom Decision Dock
      rectSkipBtn = null;
      rectClaimBtn = null;
      rectNextBtn = null;
      rectCashOutBtn = null;

      if (phase === 'scraping') {
        const tipY = safeBot - 72;
        const pctLim = Math.round(curInspectLimit * 100);
        let tipText;
        let tipColor = 'rgba(253, 230, 138, 0.90)';
        if (stage === 1) {
          tipText = '第 1 关必出奖 · 刮开局部猜出整体，认出真宝立刻全刮开！';
          tipColor = '#6EE7B7';
        } else if (budgetRatio >= 0.74) {
          tipText = `⚠ 超过 ${pctLim}% 警戒线将自动开墙！现在决定：跳过还是领奖？`;
          tipColor = '#FDA4AF';
        } else if (scrapePct >= 0.03) {
          const bonus = computeEarlyCallBonus(scrapePct);
          tipText =
            bonus > 1
              ? `现在认出真宝全刮开享 慧眼 ×${bonus.toFixed(1)} 加成 · 怀疑是雷快跳过！`
              : `从局部纹理辨真假 · 越过 ${pctLim}% 自动开墙，随时可跳！`;
          tipColor = bonus > 1 ? '#FDE047' : 'rgba(253, 230, 138, 0.90)';
        } else {
          tipText = `刮任意位置看局部线索（上限 ${pctLim}%）· 同色也有真宝和暗雷！`;
        }
        fillFittedText(ctx, tipText, contentCx, tipY, contentW - 4, 11.6, {
          weight: 800,
          color: tipColor,
        });

        const gap = 10;
        const btnH = 48;
        const btnY = safeBot - btnH - 6;
        const skipW = Math.round((contentW - gap) * 0.44);
        const claimW = contentW - gap - skipW;

        rectSkipBtn = { x: contentX, y: btnY, w: skipW, h: btnH };
        rectClaimBtn = { x: contentX + skipW + gap, y: btnY, w: claimW, h: btnH };

        drawPillButton(ctx, rectSkipBtn, `是雷 · 跳过 →`, {
          bg: budgetRatio >= 0.74 ? '#9F1239' : '#292524',
          bgBottom: budgetRatio >= 0.74 ? '#4C0519' : '#171412',
          text: budgetRatio >= 0.74 ? '#FFF1F2' : '#FDE68A',
          border: budgetRatio >= 0.74 ? 'rgba(253, 164, 175, 0.85)' : 'rgba(212, 175, 55, 0.50)',
          fontSize: 14.5,
          radius: 24,
        });

        const canCall = scrapePct >= 0.03;
        const claimBonus = computeEarlyCallBonus(scrapePct);
        const claimLabel = !canCall
          ? '点墙刮开局部寻线索'
          : claimBonus > 1
            ? `是奖 · 全刮开 (×${claimBonus.toFixed(1)})`
            : '是奖 · 全刮开领奖！';

        drawPillButton(ctx, rectClaimBtn, claimLabel, {
          bg: canCall ? '#D97706' : '#44403C',
          bgBottom: canCall ? '#9A3412' : '#292524',
          text: canCall ? '#FFFBEB' : '#D6D3D1',
          border: canCall ? 'rgba(254, 240, 138, 0.92)' : 'rgba(168, 162, 158, 0.40)',
          fontSize: 14.5,
          radius: 24,
          shimmer: canCall ? totalTime : null,
        });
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
              : trapPct >= 40
                ? 'rgba(245, 158, 11, 0.24)'
                : 'rgba(56, 189, 248, 0.18)',
        color:
          stage === 1
            ? '#6EE7B7'
            : trapPct >= 60
              ? '#FDA4AF'
              : trapPct >= 40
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

      const accent = endedByTrap ? curPair.trap.vfxColor : '#FDE047';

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

      const statusText = endedByTrap ? `${curPair.trap.badge} · 挑战止步` : '完胜套现 · 慧眼满载';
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
        { label: '识破躲雷', val: `${dodgeCount} 次`, col: '#6EE7B7' },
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
        ? `看走眼：${curPair.trap.name}（${curPair.label}）· 破墙 ${clearedCount} 堵`
        : rarestRelicThisRun
          ? `最高出货：${rarestRelicThisRun.rarity} 级真宝 · 破墙 ${clearedCount} 堵`
          : `成功破墙 ${clearedCount} 堵 · 历史纪录 ${formatMoney(record.bestValue)}`;
      fillFittedText(ctx, rareLine, cx, hookY, cardW - 32, 12.2, {
        weight: 800,
        color: '#E7E5E4',
      });

      const challengeLine = endedByTrap
        ? `我凭局部猜真假闯到 ${Math.round(getTrapProbability(stage) * 100)}% 雷率狂赚 ${heroVal}！`
        : `我盲刮 ${stage} 关稳收 ${heroVal}、局部识破 ${dodgeCount} 雷，你敢赌吗？`;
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
        fillFittedText(ctx, '一铲暴富：盲刮猜真假', cx, sigY + 4, cardW - 40, 14.5, {
          weight: 900,
          color: '#FDE047',
        });
        fillFittedText(ctx, '刮局部猜整体 · 雷率步步飙升 · 敢来破纪录吗？', cx, sigY + 24, cardW - 32, 11.2, {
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
