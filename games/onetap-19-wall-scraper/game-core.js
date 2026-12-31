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
const GRID_COLS = 20;
const GRID_ROWS = 24;
const GRID_TOTAL = GRID_COLS * GRID_ROWS;
const STORAGE_KEY = 'wall_scraper_part_to_whole_v5';
const ASSET_VER = '20261231w5';

// 8 nostalgic & mysterious plaster finishes cycling across infinite stages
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
    speckLight: 'rgba(248, 252, 250, 0.50)',
    crackColor: 'rgba(65, 80, 74, 0.34)',
    dadoColor: 'rgba(72, 118, 92, 0.26)',
    stencil: '盲猜',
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
    stencil: '鉴真',
    chipColor: '#DFC6B5',
    chipBack: '#A7846C',
  },
  {
    name: '复古绿围裙墙面',
    plasterTop: '#E9E6DC',
    plasterMid: '#DEDAD0',
    plasterBot: '#CFC9BC',
    speckDark: 'rgba(60, 82, 68, 0.20)',
    speckLight: 'rgba(255, 255, 252, 0.50)',
    crackColor: 'rgba(76, 98, 84, 0.32)',
    dadoColor: 'rgba(46, 114, 78, 0.32)',
    stencil: '暗格',
    chipColor: '#DCE2D8',
    chipBack: '#8FA896',
  },
  {
    name: '老洋房暖杏灰泥',
    plasterTop: '#E6D6C2',
    plasterMid: '#D6BF9F',
    plasterBot: '#BE9F7A',
    speckDark: 'rgba(98, 68, 36, 0.24)',
    speckLight: 'rgba(255, 250, 240, 0.50)',
    crackColor: 'rgba(108, 76, 42, 0.36)',
    dadoColor: null,
    stencil: '秘藏',
    chipColor: '#DEC9AD',
    chipBack: '#9E7F58',
  },
  {
    name: '地窖青石老灰层',
    plasterTop: '#C4CCD4',
    plasterMid: '#A5B0BC',
    plasterBot: '#84919F',
    speckDark: 'rgba(30, 41, 59, 0.25)',
    speckLight: 'rgba(241, 245, 249, 0.44)',
    crackColor: 'rgba(51, 65, 85, 0.36)',
    dadoColor: null,
    stencil: '慎铲',
    chipColor: '#B8C2CC',
    chipBack: '#6E7C8A',
  },
  {
    name: '古董库房朱砂墙',
    plasterTop: '#DFC7C1',
    plasterMid: '#C9AAA2',
    plasterBot: '#AD8B82',
    speckDark: 'rgba(110, 42, 36, 0.24)',
    speckLight: 'rgba(255, 242, 238, 0.46)',
    crackColor: 'rgba(120, 48, 42, 0.36)',
    dadoColor: null,
    stencil: '封存',
    chipColor: '#D6B8B0',
    chipBack: '#916E66',
  },
  {
    name: '深渊玄岩金纹壁',
    plasterTop: '#C0C8D0',
    plasterMid: '#9AA6B2',
    plasterBot: '#778494',
    speckDark: 'rgba(24, 34, 48, 0.26)',
    speckLight: 'rgba(253, 224, 71, 0.36)',
    crackColor: 'rgba(253, 224, 71, 0.32)',
    dadoColor: null,
    stencil: '深渊',
    chipColor: '#B2BCC6',
    chipBack: '#606D7B',
  },
];

// Special Golden Bonus Wall plaster skin (3x reward stakes!)
const GOLD_BONUS_THEME = {
  name: '黄金暴击墙 · 奖×3',
  plasterTop: '#F3E3AE',
  plasterMid: '#DFC477',
  plasterBot: '#BC9A49',
  speckDark: 'rgba(114, 78, 12, 0.24)',
  speckLight: 'rgba(255, 251, 220, 0.72)',
  crackColor: 'rgba(161, 98, 7, 0.48)',
  dadoColor: null,
  stencil: '×3',
  chipColor: '#F2DC96',
  chipBack: '#A7812D',
};

// 16 Full-Wall Part-to-Whole Color-Matched Twin Pairs (32 Unique Artworks!)
// Zero repeats for 16 consecutive walls — wildly varied themes, humor, luxury, suspense & shock!
const TWIN_PAIRS = [
  {
    id: 'gold',
    label: '金黄系',
    accent: '#FDE047',
    reward: { id: 'gold_r', name: '黄金元宝金砖山', img: `assets/gold_reward.jpg?v=${ASSET_VER}` },
    trap: {
      id: 'gold_t',
      sfx: 'buzz',
      name: '巨型金黄马蜂窝',
      img: `assets/gold_trap.jpg?v=${ASSET_VER}`,
      badge: '🐝 捅破蜂窝',
      stamp: '竟是巨型马蜂窝！',
      sub: '金黄纹路竟是蜂巢纸壳，毒蜂倾巢而出！',
      vfxColor: '#FACC15',
    },
  },
  {
    id: 'emerald',
    label: '翠绿系',
    accent: '#34D399',
    reward: { id: 'emerald_r', name: '帝王绿翡翠玉白菜', img: `assets/emerald_reward.jpg?v=${ASSET_VER}` },
    trap: {
      id: 'emerald_t',
      sfx: 'hiss',
      name: '翡翠剧毒竹叶青',
      img: `assets/emerald_trap.jpg?v=${ASSET_VER}`,
      badge: '🐍 毒蛇惊现',
      stamp: '吵醒翡翠竹叶青！',
      sub: '翠绿得像帝王绿，其实是盘在墙洞的毒蛇！',
      vfxColor: '#10B981',
    },
  },
  {
    id: 'cobalt',
    label: '青花冰蓝系',
    accent: '#38BDF8',
    reward: { id: 'cobalt_r', name: '元青花龙纹大瓷瓶', img: `assets/cobalt_reward.jpg?v=${ASSET_VER}` },
    trap: {
      id: 'cobalt_t',
      sfx: 'water',
      name: '高压爆裂主水管',
      img: `assets/cobalt_trap.jpg?v=${ASSET_VER}`,
      badge: '💦 高压爆管',
      stamp: '铲爆高压主水管！',
      sub: '以为是青花釉面，一铲捅出高压喷泉！',
      vfxColor: '#38BDF8',
    },
  },
  {
    id: 'violet',
    label: '魅紫系',
    accent: '#C084FC',
    reward: { id: 'violet_r', name: '紫水晶聚宝晶洞', img: `assets/violet_reward.jpg?v=${ASSET_VER}` },
    trap: {
      id: 'violet_t',
      sfx: 'zap',
      name: '380V 紫弧高压电箱',
      img: `assets/violet_trap.jpg?v=${ASSET_VER}`,
      badge: '⚡ 紫弧触电',
      stamp: '捅到 380V 高压电箱！',
      sub: '紫光闪得像晶洞，其实是老楼裸露变电箱！',
      vfxColor: '#A855F7',
    },
  },
  {
    id: 'red',
    label: '朱红捆扎系',
    accent: '#FB7185',
    reward: { id: 'red_r', name: '墙洞百元厚钞山', img: `assets/red_reward.jpg?v=${ASSET_VER}` },
    trap: {
      id: 'red_t',
      sfx: 'boom',
      name: '捆绑定时炸药包',
      img: `assets/red_trap.jpg?v=${ASSET_VER}`,
      badge: '🧨 引爆炸药',
      stamp: '点爆墙内炸药包！',
      sub: '同样红底配白带，底下竟然是圆柱炸药管！',
      vfxColor: '#FB7185',
    },
  },
  {
    id: 'bronze',
    label: '古铜系',
    accent: '#FDBA74',
    reward: { id: 'bronze_r', name: '青铜古钱聚宝鼎', img: `assets/bronze_reward.jpg?v=${ASSET_VER}` },
    trap: {
      id: 'bronze_t',
      sfx: 'boom',
      name: '古铜带角老水雷',
      img: `assets/bronze_trap.jpg?v=${ASSET_VER}`,
      badge: '💣 触发水雷',
      stamp: '铲中带角古铜水雷！',
      sub: '铆钉古铜球配尖角引信，差点误认聚宝鼎！',
      vfxColor: '#F59E0B',
    },
  },
  {
    id: 'pearl',
    label: '象牙珠白系',
    accent: '#F5F5F4',
    reward: { id: 'pearl_r', name: '南洋夜明珠巨蚌', img: `assets/pearl_reward.jpg?v=${ASSET_VER}` },
    trap: {
      id: 'pearl_t',
      sfx: 'rattle',
      name: '惨白咧嘴骷髅头',
      img: `assets/pearl_trap.jpg?v=${ASSET_VER}`,
      badge: '💀 墙中骷髅',
      stamp: '刮出惨白咧嘴骷髅！',
      sub: '象牙白光泽以为是巨蚌珍珠，抬头对上骷髅眼！',
      vfxColor: '#E7E5E4',
    },
  },
  {
    id: 'orange',
    label: '暖橘纹路系',
    accent: '#FB923C',
    reward: { id: 'orange_r', name: '招财大橘抱金袋', img: `assets/orange_reward.jpg?v=${ASSET_VER}` },
    trap: {
      id: 'orange_t',
      sfx: 'hiss',
      name: '剧毒赤红大蜈蚣',
      img: `assets/orange_trap.jpg?v=${ASSET_VER}`,
      badge: '🐛 巨型蜈蚣',
      stamp: '惊动百足大蜈蚣！',
      sub: '以为是橘猫毛条纹，居然是油亮亮毒蜈蚣甲壳！',
      vfxColor: '#FB923C',
    },
  },
  {
    id: 'pink',
    label: '粉红魅光系',
    accent: '#F472B6',
    reward: { id: 'pink_r', name: '粉钻皇冠珠宝盒', img: `assets/pink_reward.jpg?v=${ASSET_VER}` },
    trap: {
      id: 'pink_t',
      sfx: 'water',
      name: '粘液粉红大章鱼',
      img: `assets/pink_trap.jpg?v=${ASSET_VER}`,
      badge: '🐙 深海章鱼',
      stamp: '缠上粘液大章鱼！',
      sub: '粉红丝带般的光泽，刮开全是吸盘大触手！',
      vfxColor: '#F472B6',
    },
  },
  {
    id: 'silver',
    label: '冷银精钢系',
    accent: '#CBD5E1',
    reward: { id: 'silver_r', name: '瑞士名表银条库', img: `assets/silver_reward.jpg?v=${ASSET_VER}` },
    trap: {
      id: 'silver_t',
      sfx: 'snap',
      name: '寒光锯齿捕兽夹',
      img: `assets/silver_trap.jpg?v=${ASSET_VER}`,
      badge: '⚙️ 铁齿兽夹',
      stamp: '触发锯齿捕兽夹！',
      sub: '以为是名表精钢表带，咔嚓一声咬住铁铲！',
      vfxColor: '#94A3B8',
    },
  },
  {
    id: 'amber',
    label: '蜜蜡金棕系',
    accent: '#F59E0B',
    reward: { id: 'amber_r', name: '亿年极品虫珀蜜蜡', img: `assets/amber_reward.jpg?v=${ASSET_VER}` },
    trap: {
      id: 'amber_t',
      sfx: 'hiss',
      name: '金棕巨腿捕鸟蛛',
      img: `assets/amber_trap.jpg?v=${ASSET_VER}`,
      badge: '🕷️ 巨型毒蛛',
      stamp: '捅进巨型捕鸟蛛巢！',
      sub: '金棕色以为是极品蜜蜡，结果是毛茸茸大毒蛛！',
      vfxColor: '#F59E0B',
    },
  },
  {
    id: 'obsidian',
    label: '黑金奢华系',
    accent: '#EAB308',
    reward: { id: 'obsidian_r', name: '黑金至尊黑卡箱', img: `assets/obsidian_reward.jpg?v=${ASSET_VER}` },
    trap: {
      id: 'obsidian_t',
      sfx: 'snap',
      name: '黑金剧毒帝王蝎',
      img: `assets/obsidian_trap.jpg?v=${ASSET_VER}`,
      badge: '🦂 帝王毒蝎',
      stamp: '撞见黑金帝王毒蝎！',
      sub: '黑底镶金边像黑卡金库，甩出一根剧毒金尾针！',
      vfxColor: '#EAB308',
    },
  },
  {
    id: 'mint',
    label: '复古青绿系',
    accent: '#2DD4BF',
    reward: { id: 'mint_r', name: '80年代翡翠珍宝盒', img: `assets/mint_reward.jpg?v=${ASSET_VER}` },
    trap: {
      id: 'mint_t',
      sfx: 'water',
      name: '锈蚀漏气毒烟罐',
      img: `assets/mint_trap.jpg?v=${ASSET_VER}`,
      badge: '☣️ 毒气泄漏',
      stamp: '铲裂高压毒烟罐！',
      sub: '同款复古青绿铁皮，里面竟是滋滋冒烟的毒气罐！',
      vfxColor: '#2DD4BF',
    },
  },
  {
    id: 'wood',
    label: '花梨木纹系',
    accent: '#D97706',
    reward: { id: 'wood_r', name: '黄花梨雕花百宝柜', img: `assets/wood_reward.jpg?v=${ASSET_VER}` },
    trap: {
      id: 'wood_t',
      sfx: 'rattle',
      name: '诡异提线旧木偶',
      img: `assets/wood_trap.jpg?v=${ASSET_VER}`,
      badge: '🪆 诡异木偶',
      stamp: '墙里藏着诡异木偶！',
      sub: '以为是黄花梨古董柜，掀开一对大眼直勾勾盯你！',
      vfxColor: '#F59E0B',
    },
  },
  {
    id: 'ice',
    label: '冰晶蔚蓝系',
    accent: '#67E8F9',
    reward: { id: 'ice_r', name: '海洋之心巨型蓝钻', img: `assets/ice_reward.jpg?v=${ASSET_VER}` },
    trap: {
      id: 'ice_t',
      sfx: 'snap',
      name: '冰封獠牙食人鱼',
      img: `assets/ice_trap.jpg?v=${ASSET_VER}`,
      badge: '🐟 冰晶巨兽',
      stamp: '放出冰封食人鱼！',
      sub: '剔透冰蓝棱角像极了蓝钻，其实是满口冰晶獠牙！',
      vfxColor: '#22D3EE',
    },
  },
  {
    id: 'fiery',
    label: '赤金流火系',
    accent: '#FB923C',
    reward: { id: 'fiery_r', name: '满堂红金鳞锦鲤缸', img: `assets/fiery_reward.jpg?v=${ASSET_VER}` },
    trap: {
      id: 'fiery_t',
      sfx: 'boom',
      name: '沸腾地心岩浆缝',
      img: `assets/fiery_trap.jpg?v=${ASSET_VER}`,
      badge: '🌋 岩浆喷涌',
      stamp: '凿穿地心岩浆缝！',
      sub: '火红流金以为是锦鲤水波，竟是滚烫沸腾岩浆！',
      vfxColor: '#F97316',
    },
  },
];

const TOTAL_COLLECTION = TWIN_PAIRS.length * 2; // 32 unique wall secrets!

// 5-tier transparent reward rarities
const RELIC_TIERS = [
  { id: 'N', rarity: 'N', weight: 42, color: '#E2E8F0', mult: 1.0 },
  { id: 'R', rarity: 'R', weight: 30, color: '#38BDF8', mult: 2.5 },
  { id: 'SR', rarity: 'SR', weight: 16, color: '#C084FC', mult: 6.5 },
  { id: 'SSR', rarity: 'SSR', weight: 8.5, color: '#FDE047', mult: 18.0 },
  { id: 'UR', rarity: 'UR', weight: 3.5, color: '#FB7185', mult: 55.0 },
];

const TIER_RANK_ORDER = { N: 1, R: 2, SR: 3, SSR: 4, UR: 5 };
const SHIELD_STREAK_REQ = 4; // 4 consecutive right calls grant 1 blast shield!

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

// Monotonically rising Trap probability EVERY SINGLE STAGE (0% -> 25% -> 33% -> ... -> 94%)
export function getTrapProbability(stage) {
  const table = [0, 0, 0.25, 0.33, 0.41, 0.48, 0.55, 0.61, 0.67, 0.72, 0.77, 0.81, 0.84, 0.87, 0.90, 0.92];
  if (stage <= 1) return 0;
  if (stage < table.length) return table[stage];
  return clamp(0.92 + (stage - 15) * 0.01, 0.92, 0.94);
}

function getRewardProbability(stage) {
  return 1 - getTrapProbability(stage);
}

// Risk-adjusted exponential additive reward: surviving deep high-trap walls pays HUGE!
function getStageBaseReward(stage) {
  const riskPremium = 1 / Math.max(0.12, getRewardProbability(stage));
  return 1500 * Math.pow(1.44, Math.max(0, stage - 1)) * Math.pow(riskPremium, 0.80);
}

function pickWeightedTier(stage, isGoldWall) {
  const luckBoost = Math.min(3.2, (1 + Math.max(0, stage - 1) * 0.12) * (isGoldWall ? 1.45 : 1));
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
  const score = Math.max(0, Math.log10(Math.max(10, val)) * 12 + stage * 2.8);
  if (score <= 18) return '12.5%';
  const pct = 100 - 85 * Math.exp(-(score - 16) * 0.055);
  return `${clamp(pct, 12.5, 99.99).toFixed(pct > 99.5 ? 2 : 1)}%`;
}

function getTitleInfo(val, dodgeCount, instantCount) {
  if (val >= 1e16) return { title: '宇宙鉴宝之神', col: '#FB7185' };
  if (val >= 1e12) return { title: '万兆盲刮至尊', col: '#F472B6' };
  if (val >= 1e8) return { title: '百亿火眼墙王', col: '#FDE047' };
  if (val >= 1e6) return { title: '百万摸金判官', col: '#F59E0B' };
  if (instantCount >= 3) return { title: '一眼看穿怪才', col: '#67E8F9' };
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
        discovered: Array.isArray(p.discovered) ? p.discovered : [],
      };
    }
  } catch (_) {}
  return { bestValue: 0, bestStage: 0, bestDodge: 0, discovered: [] };
}

function saveRecord(rec) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(rec));
  } catch (_) {}
}

// ---------- Image Cache & Smart Ahead-of-Time Preloader ----------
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

// ---------- Procedural ASMR & Tailored Trap Audio Engine ----------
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

  function playCrackPop() {
    const ac = ensure();
    if (!ac || !noiseBuf) return;
    try {
      const t = ac.currentTime;
      const src = ac.createBufferSource();
      src.buffer = noiseBuf;
      const bp = ac.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1600, t);
      bp.Q.value = 1.6;
      const g = ac.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.095);
      src.connect(bp);
      bp.connect(g);
      g.connect(ac.destination);
      src.start(t, 0.05, 0.11);
    } catch (_) {}
  }

  function playScrape(intensity = 0.85) {
    const nowMs = performance.now();
    if (nowMs - lastScrapeAt < 48) return;
    lastScrapeAt = nowMs;
    const ac = ensure();
    if (!ac || !noiseBuf) return;
    try {
      const t = ac.currentTime;
      const src = ac.createBufferSource();
      src.buffer = noiseBuf;
      src.playbackRate.value = 0.86 + Math.random() * 0.38;

      const bp = ac.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1200 + Math.random() * 780, t);
      bp.Q.value = 1.9;

      const hp = ac.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 500;

      const g = ac.createGain();
      const vol = clamp(intensity * 0.15, 0.04, 0.19);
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

  function playPeekDone() {
    const ac = ensure();
    if (!ac) return;
    try {
      const t = ac.currentTime;
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(660, t);
      o.frequency.exponentialRampToValueAtTime(880, t + 0.08);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.10, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      o.connect(g);
      g.connect(ac.destination);
      o.start(t);
      o.stop(t + 0.13);
    } catch (_) {}
  }

  function playReveal(tierId, isInstantEagle) {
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
      const baseNotes = chords[tierId] || chords.N;
      const notes = isInstantEagle ? [...baseNotes, baseNotes[baseNotes.length - 1] * 1.25] : baseNotes;
      notes.forEach((freq, idx) => {
        const o = ac.createOscillator();
        const g = ac.createGain();
        o.type = isInstantEagle || tierId === 'UR' || tierId === 'SSR' ? 'triangle' : 'sine';
        const st = t + idx * 0.04;
        o.frequency.setValueAtTime(freq, st);
        g.gain.setValueAtTime(0.001, st);
        g.gain.linearRampToValueAtTime(0.13, st + 0.012);
        g.gain.exponentialRampToValueAtTime(0.001, st + 0.40);
        o.connect(g);
        g.connect(ac.destination);
        o.start(st);
        o.stop(st + 0.42);
      });
    } catch (_) {}
  }

  function playDodgeWin(comboLevel = 1) {
    const ac = ensure();
    if (!ac) return;
    try {
      const t = ac.currentTime;
      const pitch = Math.min(1.38, 1 + (comboLevel - 1) * 0.05);
      [659.25 * pitch, 880 * pitch, 1174.66 * pitch].forEach((freq, idx) => {
        const o = ac.createOscillator();
        const g = ac.createGain();
        o.type = 'triangle';
        const st = t + idx * 0.048;
        o.frequency.setValueAtTime(freq, st);
        g.gain.setValueAtTime(0.001, st);
        g.gain.linearRampToValueAtTime(0.12, st + 0.012);
        g.gain.exponentialRampToValueAtTime(0.001, st + 0.28);
        o.connect(g);
        g.connect(ac.destination);
        o.start(st);
        o.stop(st + 0.30);
      });
    } catch (_) {}
  }

  function playShieldSave() {
    const ac = ensure();
    if (!ac) return;
    try {
      const t = ac.currentTime;
      [330, 523.25, 783.99, 1046.5].forEach((freq, idx) => {
        const o = ac.createOscillator();
        const g = ac.createGain();
        o.type = 'sawtooth';
        const lp = ac.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 2200;
        const st = t + idx * 0.04;
        o.frequency.setValueAtTime(freq, st);
        g.gain.setValueAtTime(0.001, st);
        g.gain.linearRampToValueAtTime(0.14, st + 0.01);
        g.gain.exponentialRampToValueAtTime(0.001, st + 0.36);
        o.connect(lp);
        lp.connect(g);
        g.connect(ac.destination);
        o.start(st);
        o.stop(st + 0.38);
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
        const st = t + idx * 0.06;
        o.frequency.setValueAtTime(freq, st);
        g.gain.setValueAtTime(0.001, st);
        g.gain.linearRampToValueAtTime(0.08, st + 0.012);
        g.gain.exponentialRampToValueAtTime(0.001, st + 0.22);
        o.connect(g);
        g.connect(ac.destination);
        o.start(st);
        o.stop(st + 0.24);
      });
    } catch (_) {}
  }

  function playDisaster(sfxType) {
    const ac = ensure();
    if (!ac) return;
    try {
      const t = ac.currentTime;
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = sfxType === 'zap' || sfxType === 'buzz' ? 'square' : sfxType === 'snap' ? 'triangle' : 'sawtooth';
      const startF = sfxType === 'zap' ? 380 : sfxType === 'snap' ? 620 : sfxType === 'rattle' ? 280 : 190;
      const endF = sfxType === 'snap' ? 95 : 36;
      o.frequency.setValueAtTime(startF, t);
      o.frequency.exponentialRampToValueAtTime(endF, t + (sfxType === 'snap' ? 0.18 : 0.52));
      g.gain.setValueAtTime(0.20, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.58);
      o.connect(g);
      g.connect(ac.destination);
      o.start(t);
      o.stop(t + 0.60);

      if (noiseBuf) {
        const src = ac.createBufferSource();
        src.buffer = noiseBuf;
        const bp = ac.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = sfxType === 'hiss' ? 2600 : sfxType === 'water' ? 1150 : 540;
        const ng = ac.createGain();
        ng.gain.setValueAtTime(0.24, t);
        ng.gain.exponentialRampToValueAtTime(0.001, t + 0.52);
        src.connect(bp);
        bp.connect(ng);
        ng.connect(ac.destination);
        src.start(t, 0, 0.44);
      }
    } catch (_) {}
  }

  return {
    playCrackPop,
    playScrape,
    playPeekDone,
    playReveal,
    playDodgeWin,
    playShieldSave,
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

function paintPlasterLayer(g, w, h, theme, stage, isGoldWall) {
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
    rg.addColorStop(0, isGoldWall ? 'rgba(217, 119, 6, 0.14)' : 'rgba(90, 74, 52, 0.11)');
    rg.addColorStop(1, 'rgba(90, 74, 52, 0)');
    g.fillStyle = rg;
    g.beginPath();
    g.arc(sx, sy, sr, 0, Math.PI * 2);
    g.fill();
  }

  for (let i = 0; i < 230; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const r = 0.7 + rnd() * 1.9;
    g.fillStyle = i % 3 === 0 ? theme.speckLight : theme.speckDark;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }

  g.strokeStyle = theme.crackColor;
  g.lineWidth = isGoldWall ? 1.5 : 1.15;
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

  // Nostalgic faded stencil stamp in center
  g.save();
  g.translate(w * 0.5, h * 0.49);
  g.rotate(-0.06);
  g.strokeStyle = isGoldWall ? 'rgba(180, 83, 9, 0.30)' : 'rgba(180, 44, 36, 0.22)';
  g.fillStyle = isGoldWall ? 'rgba(180, 83, 9, 0.26)' : 'rgba(180, 44, 36, 0.19)';
  g.lineWidth = 4;
  g.beginPath();
  g.arc(0, 0, 54, 0, Math.PI * 2);
  g.stroke();
  g.font = theme.stencil.length >= 3 ? '900 30px "PingFang SC", sans-serif' : '900 42px "PingFang SC", sans-serif';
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
  ctx.moveTo(-26, 6);
  ctx.lineTo(26, 6);
  ctx.lineTo(13, 38);
  ctx.lineTo(-13, 38);
  ctx.closePath();
  ctx.fill();

  const bladeG = ctx.createLinearGradient(-24, 0, 24, 34);
  bladeG.addColorStop(0, '#F8FAFC');
  bladeG.addColorStop(0.42, '#CBD5E1');
  bladeG.addColorStop(0.75, '#94A3B8');
  bladeG.addColorStop(1, '#E2E8F0');
  ctx.beginPath();
  ctx.moveTo(-26, 0);
  ctx.lineTo(26, 0);
  ctx.lineTo(12, 34);
  ctx.lineTo(-12, 34);
  ctx.closePath();
  ctx.fillStyle = bladeG;
  ctx.fill();
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-25, 1);
  ctx.lineTo(25, 1);
  ctx.stroke();

  ctx.fillStyle = '#D97706';
  roundRectPath(ctx, -11, 32, 22, 8, 3);
  ctx.fill();

  const woodG = ctx.createLinearGradient(-9, 40, 9, 40);
  woodG.addColorStop(0, '#7C2D12');
  woodG.addColorStop(0.45, '#B45309');
  woodG.addColorStop(1, '#5C1E0C');
  ctx.fillStyle = woodG;
  roundRectPath(ctx, -9, 39, 18, 44, 8);
  ctx.fill();
  ctx.strokeStyle = '#431407';
  ctx.lineWidth = 1.3;
  ctx.stroke();

  ctx.fillStyle = '#FDE68A';
  ctx.beginPath();
  ctx.arc(0, 52, 2.2, 0, Math.PI * 2);
  ctx.arc(0, 68, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// =========================================================================
// Main Core Factory — Ultra-Snappy 1-Tap / 1-Flick Part-to-Whole Scraper (v5)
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

  // Persistent record & 32-item collection tracker
  let record = loadRecord();
  const discoveredSet = new Set(record.discovered || []);
  let newlyUnlockedThisRun = 0;

  // Run state
  let stage = 1;
  let totalValue = 0;
  let displayValue = 0;
  let clearedCount = 0;
  let dodgeCount = 0;
  let instantCount = 0;
  let streak = 0;
  let shieldCharge = 0; // 0..SHIELD_STREAK_REQ
  let hasShield = false;
  let rarestRelicThisRun = null;
  let isNewRecord = false;
  let endedByTrap = false;

  // Zero-repeat shuffled 16-pair deck + recent history guard
  let pairDeck = [];
  let recentPairIds = [];

  // Per-stage secret & artwork state
  // phase: 'scraping' | 'revealed_reward' | 'skip_reveal' | 'shield_save' | 'disaster_anim' | 'summary'
  let phase = 'scraping';
  let curTheme = WALL_THEMES[0];
  let curPair = TWIN_PAIRS[0];
  let curIsTrap = false;
  let curIsGoldWall = false;
  let curRelic = RELIC_TIERS[0];
  let curStageReward = 0;
  let curEagleBonus = 2.5;
  let curIsNewDiscovery = false;
  let curArtTransform = { flipX: false, zoom: 1.04, panX: 0, panY: 0 };
  let curStageToken = 0;
  let entranceTimer = 0; // snappy slide-in animation

  // Auto-peel window + single wide extra-peek budget (never explodes accidentally!)
  const grid = new Uint8Array(GRID_TOTAL);
  let scrapedCount = 0;
  let initialFlakeCount = 0;
  let extraBudgetCells = 72; // ~15–19% extra area in 1 crisp wide flick!
  let extraUsedCells = 0;
  let usedExtraPeek = false;
  let peekExhausted = false;

  // Reveal timers (all auto-advance smoothly, AND tap anywhere snaps immediately to next wall!)
  let revealTimer = 0;
  let skipTimer = 0;
  let skipWasTrap = false;
  let shieldSaveTimer = 0;
  let disasterTimer = 0;
  let totalTime = 0;
  let purePosterMode = false;

  // Putty knife & drag/swoop state
  let isDragging = false;
  let dragStartPt = null;
  let lastWallPt = null;
  let autoSwoop = null;
  const knife = { x: WALL_W * 0.5, y: WALL_H * 0.5, angle: -0.45, active: false, press: 1 };

  // Particles & popups
  const curls = [];
  const dust = [];
  const confetti = [];
  const hazardParticles = [];
  const popTexts = [];

  // Cached layout & hit rects
  let lastLayout = { w: 390, h: 844, wallX: 15, wallY: 130, wallW: 360, wallH: 440, scale: 1 };
  let rectSkipBtn = null;
  let rectClaimBtn = null;
  let rectReplay = null;
  let rectPosterToggle = null;
  let rectSoundBtn = null;
  let rectFullscreenBtn = null;
  let rectCashOutHudBtn = null;

  function refillDeck() {
    const arr = TWIN_PAIRS.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    // Keep the first 4 drawn pairs strictly distinct from the last 4 seen pairs across reshuffles!
    const safeHead = arr.filter((p) => !recentPairIds.includes(p.id));
    const tail = arr.filter((p) => recentPairIds.includes(p.id));
    pairDeck = [...safeHead, ...tail];
  }

  function drawNextPairFromDeck() {
    if (pairDeck.length === 0) refillDeck();
    const pair = pairDeck.shift();
    recentPairIds.push(pair.id);
    if (recentPairIds.length > 5) recentPairIds.shift();
    // Smart ahead-of-time prefetch for the next 3 upcoming pairs so stage swaps are 0ms instant!
    for (let i = 0; i < Math.min(3, pairDeck.length); i++) {
      loadArtwork(pairDeck[i].reward.img);
      loadArtwork(pairDeck[i].trap.img);
    }
    return pair;
  }

  function getComboMult() {
    return 1 + streak * 0.25 + dodgeCount * 0.35;
  }

  function getCurrentCallBonus() {
    // 0 extra scrapes (deduced purely from the initial cracked window!) = HUGE ×2.5 bonus!
    // Used the 1 free wide extra peek = ×1.5 bonus!
    return usedExtraPeek ? 1.5 : 2.5;
  }

  function recordDiscovery(itemId) {
    if (discoveredSet.has(itemId)) return false;
    discoveredSet.add(itemId);
    newlyUnlockedThisRun += 1;
    record.discovered = Array.from(discoveredSet);
    saveRecord(record);
    return true;
  }

  function commitRecord() {
    const newBest = totalValue > record.bestValue && totalValue > 0;
    isNewRecord = isNewRecord || newBest;
    record = {
      bestValue: Math.max(record.bestValue, totalValue),
      bestStage: Math.max(record.bestStage, stage),
      bestDodge: Math.max(record.bestDodge, dodgeCount),
      discovered: Array.from(discoveredSet),
    };
    saveRecord(record);
  }

  function awardCorrectCallCharge() {
    if (hasShield) return false;
    shieldCharge += 1;
    if (shieldCharge >= SHIELD_STREAK_REQ) {
      shieldCharge = 0;
      hasShield = true;
      return true;
    }
    return false;
  }

  // Raw plaster carving primitive (used both for the automatic entry flake AND player's 1 wide extra peek!)
  function rawCarveSegment(x0, y0, x1, y1, radius, jitterEdge = false) {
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
      const jx = jitterEdge ? Math.sin(s * 2.1 + stage) * 4.5 : 0;
      const jy = jitterEdge ? Math.cos(s * 1.7 + stage) * 4.5 : 0;
      const px = x0 + dx * t + jx;
      const py = y0 + dy * t + jy;
      const rNow = jitterEdge ? radius * (0.86 + 0.24 * Math.abs(Math.sin(s * 1.3 + stage))) : radius;

      plasterCtx.beginPath();
      plasterCtx.arc(px, py, rNow, 0, Math.PI * 2);
      plasterCtx.fill();

      plasterEdgeCtx.beginPath();
      plasterEdgeCtx.arc(px, py, rNow + 3.4, 0, Math.PI * 2);
      plasterEdgeCtx.fill();

      const cMin = clamp(Math.floor(((px - rNow) / WALL_W) * GRID_COLS), 0, GRID_COLS - 1);
      const cMax = clamp(Math.floor(((px + rNow) / WALL_W) * GRID_COLS), 0, GRID_COLS - 1);
      const rMin = clamp(Math.floor(((py - rNow) / WALL_H) * GRID_ROWS), 0, GRID_ROWS - 1);
      const rMax = clamp(Math.floor(((py + rNow) / WALL_H) * GRID_ROWS), 0, GRID_ROWS - 1);
      const rSq = rNow * rNow;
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
    return newlyCleared;
  }

  // Carves 1 organic, intriguing plaster flake automatically on stage start (~12–16% area)
  // so players can deduce immediately in 1 single tap, OR use their 1 wide extra peek!
  function carveInitialPeelWindow(stageNum, forcedPattern = null) {
    const pattern = forcedPattern !== null ? forcedPattern % 6 : Math.floor(Math.random() * 6);
    const tightScale = stageNum >= 10 ? 0.88 : stageNum >= 5 ? 0.94 : 1.0;
    const rad = Math.round(40 * tightScale);
    const rx = (Math.random() - 0.5) * 24;
    const ry = (Math.random() - 0.5) * 26;

    let x0, y0, x1, y1;
    if (pattern === 0) {
      // Upper-mid diagonal flake
      x0 = 96 + rx;
      y0 = 140 + ry;
      x1 = 248 + rx;
      y1 = 204 + ry;
    } else if (pattern === 1) {
      // Lower-mid reverse diagonal flake
      x0 = 258 + rx;
      y0 = 236 + ry;
      x1 = 104 + rx;
      y1 = 312 + ry;
    } else if (pattern === 2) {
      // Right-center vertical chisel peel
      x0 = 210 + rx;
      y0 = 136 + ry;
      x1 = 232 + rx;
      y1 = 304 + ry;
    } else if (pattern === 3) {
      // Left-center curved rib peel
      x0 = 128 + rx;
      y0 = 146 + ry;
      x1 = 154 + rx;
      y1 = 312 + ry;
    } else if (pattern === 4) {
      // Center-upper horizontal crack strip
      x0 = 94 + rx;
      y0 = 186 + ry;
      x1 = 260 + rx;
      y1 = 174 + ry;
    } else {
      // Center-lower broad crescent flake
      x0 = 100 + rx;
      y0 = 272 + ry;
      x1 = 262 + rx;
      y1 = 252 + ry;
    }

    rawCarveSegment(x0, y0, x1, y1, rad, true);
    initialFlakeCount = scrapedCount;
    // Burst realistic falling plaster flakes right out of the auto-peel crack!
    const mx = (x0 + x1) * 0.5;
    const my = (y0 + y1) * 0.5;
    spawnScrapeParticles(mx, my, 0, 1, 1.6);
  }

  function setupStage(targetStage, forced = null) {
    stage = targetStage;
    curStageToken += 1;
    const myToken = curStageToken;

    phase = 'scraping';
    entranceTimer = 0;
    revealTimer = 0;
    skipTimer = 0;
    shieldSaveTimer = 0;
    disasterTimer = 0;
    curIsNewDiscovery = false;
    autoSwoop = null;
    isDragging = false;
    knife.active = false;

    grid.fill(0);
    scrapedCount = 0;
    initialFlakeCount = 0;
    extraUsedCells = 0;
    usedExtraPeek = false;
    peekExhausted = false;
    // Generous 1-flick wide extra peek budget (~19–22% extra wall area; slightly tighter past Stage 10)
    extraBudgetCells = stage >= 10 ? 92 : stage >= 5 ? 104 : 114;
    hazardParticles.length = 0;

    // Special Golden ×3 Bonus Wall appears cleanly every ~4th wall starting Stage 3!
    curIsGoldWall =
      forced && typeof forced.isGoldWall === 'boolean'
        ? forced.isGoldWall
        : stage >= 3 && (stage % 4 === 3 || (stage > 6 && Math.random() < 0.22));
    curTheme = curIsGoldWall ? GOLD_BONUS_THEME : WALL_THEMES[(stage - 1) % WALL_THEMES.length];

    // Monotonically rising Trap probability EVERY stage!
    const trapProb = getTrapProbability(stage);
    curIsTrap = forced && typeof forced.isTrap === 'boolean' ? forced.isTrap : Math.random() < trapProb;

    // Pick from zero-repeat 16-pair deck!
    if (forced && forced.pairId) {
      curPair = TWIN_PAIRS.find((p) => p.id === forced.pairId) || TWIN_PAIRS[0];
    } else {
      curPair = drawNextPairFromDeck();
    }

    if (curIsTrap) {
      curRelic = RELIC_TIERS[0];
      curStageReward = 0;
    } else {
      curRelic =
        forced && forced.tierId
          ? RELIC_TIERS.find((t) => t.id === forced.tierId) || RELIC_TIERS[0]
          : pickWeightedTier(stage, curIsGoldWall);
      const base = getStageBaseReward(stage) * (curIsGoldWall ? 3.0 : 1.0);
      const jitter = 0.94 + Math.random() * 0.16;
      curStageReward = Math.max(200, Math.round(base * curRelic.mult * getComboMult() * jitter));
    }
    curEagleBonus = 2.5;

    // Subtle flip/zoom/pan so memorizing pixel positions never works
    const zoom = forced && forced.noJitter ? 1.02 : 1.04 + Math.random() * 0.10;
    const maxPanX = WALL_W * (zoom - 1) * 0.44;
    const maxPanY = WALL_H * (zoom - 1) * 0.44;
    curArtTransform = {
      flipX: forced && forced.noJitter ? false : Math.random() < 0.5,
      zoom,
      panX: forced && forced.noJitter ? 0 : (Math.random() * 2 - 1) * maxPanX,
      panY: forced && forced.noJitter ? 0 : (Math.random() * 2 - 1) * maxPanY,
    };

    // Paint dark brick recess fallback then crisp full-wall artwork
    paintFallbackRecess(underCtx, WALL_W, WALL_H, curPair.accent);
    const artUrl = curIsTrap ? curPair.trap.img : curPair.reward.img;
    loadArtwork(artUrl, (img) => {
      if (myToken !== curStageToken) return;
      paintFullWallArtwork(underCtx, WALL_W, WALL_H, img, curArtTransform);
    });

    // Paint plaster topcoat + 3D torn edge layer, then IMMEDIATELY flake open 1 crisp clue window!
    paintPlasterLayer(plasterCtx, WALL_W, WALL_H, curTheme, stage, curIsGoldWall);
    plasterEdgeCtx.clearRect(0, 0, WALL_W, WALL_H);
    plasterEdgeCtx.fillStyle = 'rgba(18, 12, 8, 0.56)';
    plasterEdgeCtx.fillRect(0, 0, WALL_W, WALL_H);

    carveInitialPeelWindow(stage, forced && typeof forced.pattern === 'number' ? forced.pattern : null);
    if (stage > 1) audio.playCrackPop();
  }

  function resetRun() {
    totalValue = 0;
    displayValue = 0;
    clearedCount = 0;
    dodgeCount = 0;
    instantCount = 0;
    streak = 0;
    shieldCharge = 0;
    hasShield = false;
    newlyUnlockedThisRun = 0;
    rarestRelicThisRun = null;
    isNewRecord = false;
    endedByTrap = false;
    purePosterMode = false;
    pairDeck = [];
    refillDeck();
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
    const numCurls = Math.max(1, Math.round(2.4 * countScale));
    for (let i = 0; i < numCurls; i++) {
      if (curls.length > 76) curls.shift();
      const perpX = -dirY;
      const perpY = dirX;
      const side = Math.random() < 0.5 ? -1 : 1;
      curls.push({
        x: wx + (Math.random() - 0.5) * 16,
        y: wy + (Math.random() - 0.5) * 16,
        vx: (dirX * 38 + perpX * side * (45 + Math.random() * 76)) * (0.7 + Math.random() * 0.5),
        vy: dirY * 38 + perpY * side * 38 - (60 + Math.random() * 76),
        w: 8 + Math.random() * 12,
        h: 4.5 + Math.random() * 6.5,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 14,
        color: Math.random() < 0.35 ? curTheme.chipBack : curTheme.chipColor,
        life: 0.42 + Math.random() * 0.34,
        maxLife: 0.76,
      });
    }
    const numDust = Math.max(2, Math.round(3 * countScale));
    for (let i = 0; i < numDust; i++) {
      if (dust.length > 64) dust.shift();
      dust.push({
        x: wx + (Math.random() - 0.5) * 18,
        y: wy + (Math.random() - 0.5) * 18,
        vx: (Math.random() - 0.5) * 44,
        vy: -16 - Math.random() * 34,
        r: 3.5 + Math.random() * 7,
        color: curTheme.plasterTop,
        life: 0.32 + Math.random() * 0.26,
        maxLife: 0.58,
      });
    }
  }

  function spawnConfetti(count = 46) {
    const colors = ['#FDE047', '#F59E0B', '#34D399', '#38BDF8', '#C084FC', '#FFFFFF'];
    for (let i = 0; i < count; i++) {
      if (confetti.length > 110) confetti.shift();
      const ang = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.45;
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
        life: 0.85 + Math.random() * 0.7,
      });
    }
  }

  function spawnPopText(wx, wy, text, color = '#FDE047', size = 20) {
    for (let i = popTexts.length - 1; i >= 0; i--) {
      if (Math.abs(popTexts[i].y - wy) < 38) popTexts.splice(i, 1);
    }
    popTexts.push({
      x: wx,
      y: wy,
      vy: -24,
      text,
      color,
      size,
      life: 1.0,
      maxLife: 1.0,
    });
  }

  // Player's 1 Wide Free Extra Peek (never explodes accidentally — caps cleanly at 100%!)
  function playerCarveSegment(x0, y0, x1, y1, radius = 32) {
    if (phase !== 'scraping' || peekExhausted) return;
    const newly = rawCarveSegment(x0, y0, x1, y1, radius, false);
    if (newly <= 0) return;

    usedExtraPeek = true;
    extraUsedCells += newly;

    const dx = x1 - x0;
    const dy = y1 - y0;
    const dist = Math.hypot(dx, dy);
    const nx = dist > 0.1 ? dx / dist : 0;
    const ny = dist > 0.1 ? dy / dist : -1;
    spawnScrapeParticles(x1, y1, nx, ny, clamp(newly / 5, 0.8, 1.8));
    audio.playScrape(clamp(0.55 + newly * 0.08, 0.6, 1.0));
    juice.addShake(Math.min(4.2, 1.3 + newly * 0.18));

    if (extraUsedCells >= extraBudgetCells) {
      peekExhausted = true;
      autoSwoop = null;
      isDragging = false;
      knife.active = false;
      audio.playPeekDone();
      juice.addShake(4.5);
      spawnPopText(WALL_W * 0.5, 66, '补铲完成！现在二选一定真假！', '#FEF08A', 17.5);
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
    for (let i = 0; i < 7; i++) {
      spawnScrapeParticles(
        40 + Math.random() * (WALL_W - 80),
        40 + Math.random() * (WALL_H - 80),
        (Math.random() - 0.5) * 2,
        -1,
        1.15,
      );
    }
  }

  // Player taps "是奖 · 全开！" — 1 single decisive verdict!
  function commitOpenWall() {
    if (phase !== 'scraping') return;
    const isInstantEagle = !usedExtraPeek;
    curEagleBonus = getCurrentCallBonus();
    shatterAllPlaster();

    if (curIsTrap) {
      curIsNewDiscovery = recordDiscovery(curPair.trap.id);
      if (hasShield) {
        // CLUTCH SHIELD SAVE!! Shatters shield, preserves ¥ fortune, pushes to next stage!
        hasShield = false;
        shieldCharge = 0;
        streak = 0;
        phase = 'shield_save';
        shieldSaveTimer = 0;
        audio.playShieldSave();
        juice.addShake(15);
        spawnConfetti(32);
        spawnPopText(WALL_W * 0.5, 52, '🛡️ 防爆铁铲盾挡住暗雷！', '#67E8F9', 20);
        return;
      }

      phase = 'disaster_anim';
      disasterTimer = 0;
      endedByTrap = true;
      audio.playDisaster(curPair.trap.sfx);
      juice.addShake(16);
      commitRecord();
      spawnPopText(WALL_W * 0.5, 52, '看走眼了！竟然是暗雷！', curPair.trap.vfxColor, 20);
    } else {
      curIsNewDiscovery = recordDiscovery(curPair.reward.id);
      phase = 'revealed_reward';
      revealTimer = 0;

      const finalGain = Math.round(curStageReward * curEagleBonus);
      curStageReward = finalGain;
      totalValue += finalGain;
      clearedCount += 1;
      streak += 1;
      if (isInstantEagle) instantCount += 1;

      const justEarnedShield = awardCorrectCallCharge();

      if (
        !rarestRelicThisRun ||
        (TIER_RANK_ORDER[curRelic.id] || 0) >= (TIER_RANK_ORDER[rarestRelicThisRun.id] || 0)
      ) {
        rarestRelicThisRun = curRelic;
      }
      commitRecord();
      audio.playReveal(curRelic.id, isInstantEagle);

      const isBig = isInstantEagle || curIsGoldWall || curRelic.id === 'SSR' || curRelic.id === 'UR';
      juice.addShake(isBig ? 12 : 6);
      spawnConfetti(isBig ? 64 : 34);

      const popLabel = isInstantEagle
        ? `⚡ 一眼看穿 ×2.5！+${formatMoney(finalGain)}`
        : `一铲定音 ×1.5！+${formatMoney(finalGain)}`;
      spawnPopText(WALL_W * 0.5, WALL_H * 0.52, popLabel, isInstantEagle ? '#67E8F9' : '#FDE047', 22);
      if (justEarnedShield) {
        spawnPopText(WALL_W * 0.5, WALL_H * 0.36, '🛡️ 4连对解锁·防爆铁铲盾！', '#34D399', 18);
      }
    }
  }

  // Player taps "是雷 · 跳过 →" — reveals truth & auto-advances!
  function triggerSkipStage() {
    if (phase !== 'scraping') return;
    skipWasTrap = curIsTrap;
    curIsNewDiscovery = recordDiscovery(curIsTrap ? curPair.trap.id : curPair.reward.id);
    shatterAllPlaster();
    phase = 'skip_reveal';
    skipTimer = 0;

    if (curIsTrap) {
      dodgeCount += 1;
      streak += 1;
      const justEarnedShield = awardCorrectCallCharge();
      commitRecord();
      audio.playDodgeWin(streak);
      juice.addShake(8);
      spawnConfetti(32);
      if (justEarnedShield) {
        spawnPopText(WALL_W * 0.5, 52, '🛡️ 4连对解锁·防爆铁铲盾！', '#67E8F9', 18.5);
      }
    } else {
      streak = 0;
      shieldCharge = 0;
      audio.playMissedReward();
      juice.addShake(6);
    }
  }

  function openSummaryCard(byTrap = false) {
    endedByTrap = byTrap;
    commitRecord();
    phase = 'summary';
    purePosterMode = false;
    if (!byTrap) spawnConfetti(54);
  }

  // Single tap on wall launches ONE wide satisfying chisel swoop (~15% revealed in 1 tap!)
  function launchWidePeekSwoop(wx, wy) {
    if (phase !== 'scraping' || peekExhausted) return;
    const tx = clamp(wx, 34, WALL_W - 34);
    const ty = clamp(wy, 34, WALL_H - 34);
    const ang = -0.32 + (Math.random() - 0.5) * 0.55;
    const halfLen = 62;
    const sx = clamp(tx - Math.cos(ang) * halfLen, 20, WALL_W - 20);
    const sy = clamp(ty - Math.sin(ang) * halfLen, 20, WALL_H - 20);
    const ex = clamp(tx + Math.cos(ang) * halfLen, 20, WALL_W - 20);
    const ey = clamp(ty + Math.sin(ang) * halfLen, 20, WALL_H - 20);
    autoSwoop = {
      sx,
      sy,
      ex,
      ey,
      t: 0,
      dur: 0.14,
      prevX: sx,
      prevY: sy,
      radius: 32,
    };
    knife.active = true;
    knife.x = sx;
    knife.y = sy;
    knife.angle = Math.atan2(ey - sy, ex - sx) + Math.PI * 0.5;
    knife.press = 1.08;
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
        isGoldWall: curIsGoldWall,
        hasShield,
        shieldCharge,
        usedExtraPeek,
        peekExhausted,
        extraRemainPct: Math.max(0, Math.round((1 - extraUsedCells / Math.max(1, extraBudgetCells)) * 100)),
        scrapedPct: Math.round((scrapedCount / GRID_TOTAL) * 100),
        totalValue,
        clearedCount,
        dodgeCount,
        instantCount,
        streak,
        comboMult: +getComboMult().toFixed(2),
        eagleBonus: curEagleBonus,
        discoveredCount: discoveredSet.size,
        totalCollection: TOTAL_COLLECTION,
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
      waitArtReady() {
        return new Promise((resolve) => {
          const url = curIsTrap ? curPair.trap.img : curPair.reward.img;
          loadArtwork(url, (img) => {
            paintFullWallArtwork(underCtx, WALL_W, WALL_H, img, curArtTransform);
            resolve(true);
          });
        });
      },
      // Demo: fresh wall with auto-peel clue window ready for 1-tap ×2.5 call!
      demoFreshAutoPeel({
        pairId = 'wood',
        isTrap = true,
        stageNum = 7,
        isGoldWall = false,
        baseTotal = 28500000,
        pattern = 0,
        shield = false,
        charge = 2,
      } = {}) {
        totalValue = baseTotal;
        displayValue = baseTotal;
        clearedCount = Math.max(clearedCount, stageNum - 1);
        dodgeCount = 3;
        instantCount = 2;
        streak = 3;
        hasShield = shield;
        shieldCharge = charge;
        setupStage(stageNum, { pairId, isTrap, isGoldWall, noJitter: true, pattern });
        entranceTimer = 1;
      },
      // Demo: after 1 crisp wide extra peek swipe
      demoAfterOneFlick({ pairId = 'ice', isTrap = false, stageNum = 11, isGoldWall = true, baseTotal = 165000000 } = {}) {
        totalValue = baseTotal;
        displayValue = baseTotal;
        clearedCount = 7;
        dodgeCount = 4;
        instantCount = 3;
        streak = 4;
        hasShield = true;
        shieldCharge = 0;
        setupStage(stageNum, { pairId, isTrap, isGoldWall, noJitter: true, pattern: 0 });
        entranceTimer = 1;
        playerCarveSegment(105, 290, 265, 250, 32);
      },
      // Demo: instant 1-tap ×2.5 eagle-eye win!
      demoInstantWin({ pairId = 'orange', tierId = 'SSR', stageNum = 9, baseTotal = 88000000, isGoldWall = false } = {}) {
        totalValue = baseTotal;
        displayValue = baseTotal;
        clearedCount = 6;
        dodgeCount = 3;
        instantCount = 2;
        streak = 3;
        hasShield = false;
        shieldCharge = 3;
        setupStage(stageNum, { pairId, isTrap: false, tierId, isGoldWall, noJitter: true, pattern: 1 });
        entranceTimer = 1;
        commitOpenWall();
      },
      // Demo: clutch shield save blocking a scary trap!
      demoShieldSave({ pairId = 'pearl', stageNum = 12, baseTotal = 420000000 } = {}) {
        totalValue = baseTotal;
        displayValue = baseTotal;
        clearedCount = 8;
        dodgeCount = 4;
        streak = 4;
        hasShield = true;
        shieldCharge = 0;
        setupStage(stageNum, { pairId, isTrap: true, noJitter: true, pattern: 2 });
        entranceTimer = 1;
        commitOpenWall();
      },
      // Demo: skip dodge revealing trap
      demoSkipDodge({ pairId = 'pink', stageNum = 13, baseTotal = 680000000 } = {}) {
        totalValue = baseTotal;
        displayValue = baseTotal;
        clearedCount = 8;
        dodgeCount = 5;
        streak = 4;
        hasShield = true;
        setupStage(stageNum, { pairId, isTrap: true, noJitter: true, pattern: 3 });
        entranceTimer = 1;
        triggerSkipStage();
      },
      // Demo: trap explosion + summary scorecard
      demoTrapBoom({ pairId = 'silver', stageNum = 16, baseTotal = 2480000000 } = {}) {
        totalValue = baseTotal;
        displayValue = baseTotal;
        clearedCount = 11;
        dodgeCount = 6;
        instantCount = 5;
        hasShield = false;
        rarestRelicThisRun = RELIC_TIERS[4];
        setupStage(stageNum, { pairId, isTrap: true, noJitter: true, pattern: 4 });
        entranceTimer = 1;
        commitOpenWall();
      },
      openSummaryNow() {
        openSummaryCard(endedByTrap);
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
      // Prefetch upcoming 3 pairs only — fast startup!
      for (let i = 0; i < Math.min(3, pairDeck.length); i++) {
        loadArtwork(pairDeck[i].reward.img);
        loadArtwork(pairDeck[i].trap.img);
      }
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
      entranceTimer = Math.min(1, entranceTimer + dt * 5.2);
      juice.update(dt);

      if (Math.abs(displayValue - totalValue) > 0.5) {
        const diff = totalValue - displayValue;
        displayValue += diff * Math.min(1, dt * 12);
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
        playerCarveSegment(autoSwoop.prevX, autoSwoop.prevY, nx, ny, autoSwoop.radius);
        if (autoSwoop) {
          autoSwoop.prevX = nx;
          autoSwoop.prevY = ny;
          if (p >= 1) {
            autoSwoop = null;
            if (!isDragging) knife.active = false;
          }
        }
      }

      // Snappy auto-flow transitions (NO forced "Next Stage" button click!)
      if (phase === 'revealed_reward') {
        revealTimer += dt;
        if (revealTimer >= 1.15) setupStage(stage + 1);
      }

      if (phase === 'skip_reveal') {
        skipTimer += dt;
        if (skipTimer >= 1.05) setupStage(stage + 1);
      }

      if (phase === 'shield_save') {
        shieldSaveTimer += dt;
        if (shieldSaveTimer >= 1.35) setupStage(stage + 1);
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
        if (disasterTimer >= 1.35) openSummaryCard(true);
      }

      for (let i = curls.length - 1; i >= 0; i--) {
        const c = curls[i];
        c.life -= dt;
        if (c.life <= 0) {
          curls.splice(i, 1);
          continue;
        }
        c.vy += 430 * dt;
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
        if (phase !== 'summary' && rectCashOutHudBtn && hitRect(pt, rectCashOutHudBtn)) {
          openSummaryCard(false);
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

        // Instant tap-to-skip reveal animations for lightning-fast flow!
        if (phase === 'disaster_anim') {
          if (disasterTimer >= 0.35) openSummaryCard(true);
          return;
        }
        if (phase === 'revealed_reward') {
          if (revealTimer >= 0.18) setupStage(stage + 1);
          return;
        }
        if (phase === 'skip_reveal') {
          if (skipTimer >= 0.18) setupStage(stage + 1);
          return;
        }
        if (phase === 'shield_save') {
          if (shieldSaveTimer >= 0.28) setupStage(stage + 1);
          return;
        }

        if (phase === 'scraping') {
          if (rectSkipBtn && hitRect(pt, rectSkipBtn)) {
            triggerSkipStage();
            return;
          }
          if (rectClaimBtn && hitRect(pt, rectClaimBtn)) {
            commitOpenWall();
            return;
          }
          if (isPointInWall(pt)) {
            if (peekExhausted) {
              // Gentle tactile nudge telling player to tap one of the 2 decision buttons
              juice.addShake(3);
              audio.playPeekDone();
              return;
            }
            isDragging = true;
            dragStartPt = { x: pt.x, y: pt.y, moved: false };
            const wp = screenToWall(pt);
            lastWallPt = wp;
            knife.active = true;
            knife.x = wp.x;
            knife.y = wp.y;
            knife.press = 1.06;
          }
        }
      } else if (type === 'pointermove') {
        if (!isDragging || phase !== 'scraping' || peekExhausted) return;
        const dxScreen = pt.x - dragStartPt.x;
        const dyScreen = pt.y - dragStartPt.y;
        // Preserve vertical Douyin Feed swipe-to-scroll when user swipes purely up/down
        if (isFeed && !dragStartPt.moved && Math.abs(dyScreen) > 22 && Math.abs(dyScreen) > Math.abs(dxScreen) * 1.8) {
          isDragging = false;
          knife.active = false;
          return;
        }
        if (Math.hypot(dxScreen, dyScreen) > 7) {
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
            playerCarveSegment(lastWallPt.x, lastWallPt.y, wp.x, wp.y, 32);
            lastWallPt = wp;
          }
        }
      } else if (type === 'pointerup' || type === 'pointercancel') {
        if (isDragging && phase === 'scraping' && !peekExhausted && dragStartPt && !dragStartPt.moved) {
          const wp = screenToWall(pt);
          launchWidePeekSwoop(wp.x, wp.y);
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
              ? Math.min(bridge.getRightSafeX(h * 0.55, 10), bridge.getRightSafeX(h * 0.72, 10))
              : w - 64,
          )
        : w - 14;
      const contentW = isFeed ? Math.max(220, Math.min(w - 28, rightSafe - 14)) : w - 28;
      const contentX = isFeed ? 14 : (w - contentW) * 0.5;
      const contentCx = contentX + contentW * 0.5;

      const hudY = safeTop + 2;
      const hudH = 92;
      const dockH = 90;
      const wallTopLimit = hudY + hudH + 12;
      const wallBotLimit = safeBot - dockH - 12;
      const availH = Math.max(200, wallBotLimit - wallTopLimit);
      const availW = Math.max(200, contentW - 14);

      const scale = Math.min(availW / WALL_W, availH / WALL_H);
      const wallW = WALL_W * scale;
      const wallH = WALL_H * scale;
      const wallX = contentCx - wallW * 0.5;
      const wallY = wallTopLimit + (availH - wallH) * 0.5;

      lastLayout = { w, h, wallX, wallY, wallW, wallH, scale };

      // 1. Top HUD
      this.drawHud(ctx, contentX, hudY, contentW, hudH);

      // 2. Physical Wall Stage with snappy slide-in entrance
      ctx.save();
      juice.applyShake(ctx, w, h);

      const slideEase = 1 - Math.pow(1 - clamp(entranceTimer, 0, 1), 3);
      const slideOffsetX = (1 - slideEase) * 44;
      ctx.translate(slideOffsetX, 0);

      const remainRatio = clamp(1 - extraUsedCells / Math.max(1, extraBudgetCells), 0, 1);
      const framePad = 8;
      roundRectPath(ctx, wallX - framePad, wallY - framePad, wallW + framePad * 2, wallH + framePad * 2, 18);
      ctx.fillStyle = curIsGoldWall ? '#3B2A12' : '#2B2018';
      ctx.fill();
      const frameStroke =
        phase === 'revealed_reward'
          ? '#FDE047'
          : phase === 'shield_save'
            ? '#67E8F9'
            : phase === 'disaster_anim'
              ? curPair.trap.vfxColor
              : phase === 'skip_reveal'
                ? skipWasTrap
                  ? '#34D399'
                  : '#F59E0B'
                : curIsGoldWall
                  ? '#FDE047'
                  : peekExhausted
                    ? '#F59E0B'
                    : 'rgba(212, 175, 55, 0.44)';
      ctx.strokeStyle = frameStroke;
      ctx.lineWidth = curIsGoldWall || phase !== 'scraping' ? 2.8 : 2;
      ctx.stroke();

      // Clipped logical wall interior
      ctx.save();
      roundRectPath(ctx, wallX, wallY, wallW, wallH, 12);
      ctx.clip();
      ctx.translate(wallX, wallY);
      ctx.scale(scale, scale);

      // Layer 0: FULL-WALL high-craft twin illustration
      ctx.drawImage(underCanvas, 0, 0);

      // Layer 1 & 2: Plaster topcoat + 3D torn edge shadow while scraping
      if (phase === 'scraping') {
        ctx.drawImage(plasterEdgeCanvas, 2, 3);
        ctx.drawImage(plasterCanvas, 0, 0);
      } else {
        // Post-shatter full-artwork showcase pills (unobstructed!)
        if (phase === 'revealed_reward') {
          roundRectPath(ctx, 18, 14, WALL_W - 36, 34, 17);
          ctx.fillStyle = 'rgba(12, 10, 8, 0.90)';
          ctx.fill();
          ctx.strokeStyle = curEagleBonus >= 2.5 ? '#67E8F9' : '#FDE047';
          ctx.lineWidth = 1.8;
          ctx.stroke();
          const multTag = curEagleBonus >= 2.5 ? '⚡一眼×2.5' : '一铲×1.5';
          const goldTag = curIsGoldWall ? ' · 金墙×3' : '';
          fillFittedText(
            ctx,
            `${curRelic.rarity} ${multTag}${goldTag} · +${formatMoney(curStageReward)}`,
            WALL_W * 0.5,
            31,
            WALL_W - 56,
            13.2,
            { weight: 900, color: curEagleBonus >= 2.5 ? '#67E8F9' : '#FDE047' },
          );
        }

        // Bottom item nameplate + NEW discovery tag
        roundRectPath(ctx, 22, WALL_H - 48, WALL_W - 44, 34, 17);
        ctx.fillStyle = 'rgba(12, 10, 8, 0.90)';
        ctx.fill();
        const tagCol = curIsTrap ? curPair.trap.vfxColor : curRelic.color;
        ctx.strokeStyle = tagCol;
        ctx.lineWidth = 1.8;
        ctx.stroke();
        const newTag = curIsNewDiscovery ? 'NEW · ' : '';
        const nameTxt = curIsTrap
          ? `${newTag}${curPair.trap.badge} · ${curPair.trap.name}`
          : `${newTag}${curRelic.rarity} 真宝 · ${curPair.reward.name}`;
        fillFittedText(ctx, nameTxt, WALL_W * 0.5, WALL_H - 31, WALL_W - 64, 13.2, {
          weight: 900,
          color: tagCol,
        });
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

      // Skip-Reveal Stamp (upper-middle so artwork stays unobstructed!)
      if (phase === 'skip_reveal') {
        const stampScale = clamp(skipTimer * 7.2, 0.45, 1);
        ctx.save();
        ctx.translate(WALL_W * 0.5, WALL_H * 0.24);
        ctx.rotate(skipWasTrap ? -0.05 : 0.05);
        ctx.scale(stampScale, stampScale);
        roundRectPath(ctx, -150, -35, 300, 70, 14);
        ctx.fillStyle = skipWasTrap ? 'rgba(6, 95, 70, 0.94)' : 'rgba(180, 83, 9, 0.94)';
        ctx.fill();
        ctx.strokeStyle = skipWasTrap ? '#6EE7B7' : '#FEF08A';
        ctx.lineWidth = 2.6;
        ctx.stroke();
        if (skipWasTrap) {
          fillFittedText(ctx, '神预判！局部识破暗雷！', 0, -9, 276, 20.5, { weight: 900, color: '#ECFDF5' });
          fillFittedText(ctx, `躲过「${curPair.trap.name}」 · 倍率 +0.35×！`, 0, 16, 276, 12.2, {
            weight: 800,
            color: '#FDE047',
          });
        } else {
          fillFittedText(ctx, `哎呀！跳过 ${curRelic.rarity} 真宝！`, 0, -9, 276, 20.5, {
            weight: 900,
            color: '#FFFBEB',
          });
          fillFittedText(ctx, `错失「${curPair.reward.name}」 +${formatMoney(curStageReward)}`, 0, 16, 276, 12.2, {
            weight: 800,
            color: '#FEF08A',
          });
        }
        ctx.restore();
      }

      // Shield-Save Clutch Stamp!
      if (phase === 'shield_save') {
        const stampScale = clamp(shieldSaveTimer * 7.2, 0.45, 1);
        ctx.save();
        ctx.translate(WALL_W * 0.5, WALL_H * 0.24);
        ctx.rotate(-0.04);
        ctx.scale(stampScale, stampScale);
        roundRectPath(ctx, -154, -36, 308, 72, 14);
        ctx.fillStyle = 'rgba(8, 51, 68, 0.95)';
        ctx.fill();
        ctx.strokeStyle = '#67E8F9';
        ctx.lineWidth = 2.8;
        ctx.stroke();
        fillFittedText(ctx, '🛡️ 铁铲盾碎裂 · 保命成功！', 0, -9, 282, 19.5, { weight: 900, color: '#CFFAFE' });
        fillFittedText(ctx, `挡下「${curPair.trap.name}」 · 身价完好进入下一关！`, 0, 16, 282, 11.8, {
          weight: 800,
          color: '#FDE047',
        });
        ctx.restore();
      }

      // Trap Explosion Stamp!
      if (phase === 'disaster_anim') {
        const stampScale = clamp(disasterTimer * 6.5, 0.45, 1);
        ctx.save();
        ctx.translate(WALL_W * 0.5, WALL_H * 0.24);
        ctx.rotate(-0.07);
        ctx.scale(stampScale, stampScale);
        roundRectPath(ctx, -152, -36, 304, 72, 12);
        ctx.fillStyle = 'rgba(18, 13, 16, 0.94)';
        ctx.fill();
        ctx.strokeStyle = curPair.trap.vfxColor;
        ctx.lineWidth = 3;
        ctx.stroke();
        fillFittedText(ctx, curPair.trap.stamp, 0, -9, 280, 20, { weight: 900, color: curPair.trap.vfxColor });
        fillFittedText(ctx, curPair.trap.sub, 0, 17, 278, 11.5, { weight: 800, color: '#FFFBEB' });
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

      // Top inner wall overlay badges while scraping (Extra Peek Bar + Gold ×3 Pill)
      if (phase === 'scraping') {
        const barW = wallW - 24;
        const barX = wallX + 12;
        const barY = wallY + 8;
        roundRectPath(ctx, barX, barY, barW, 5, 2.5);
        ctx.fillStyle = 'rgba(15, 12, 10, 0.45)';
        ctx.fill();
        if (remainRatio > 0.01) {
          roundRectPath(ctx, barX, barY, Math.max(8, barW * remainRatio), 5, 2.5);
          ctx.fillStyle = usedExtraPeek ? '#F59E0B' : '#38BDF8';
          ctx.fill();
        }

        // Top-left Gold ×3 bonus wall tag
        if (curIsGoldWall) {
          const gw = 104;
          const gh = 22;
          roundRectPath(ctx, wallX + 10, wallY + 18, gw, gh, 11);
          ctx.fillStyle = 'rgba(120, 53, 15, 0.90)';
          ctx.fill();
          ctx.strokeStyle = '#FDE047';
          ctx.lineWidth = 1.3;
          ctx.stroke();
          fillFittedText(ctx, '✨ 黄金墙 · 奖×3', wallX + 10 + gw * 0.5, wallY + 29.5, gw - 10, 11, {
            weight: 900,
            color: '#FEF08A',
          });
        }

        // Top-right crisp 1-peek status pill
        const pillText = peekExhausted
          ? '线索已足 · 请二选一'
          : usedExtraPeek
            ? `补铲余 ${Math.round(remainRatio * 100)}%`
            : '免费补 1 铲 · 现开×2.5';
        const pillW = peekExhausted ? 124 : usedExtraPeek ? 92 : 138;
        const pillH = 22;
        const pillX = wallX + wallW - pillW - 10;
        const pillY = wallY + 18;
        roundRectPath(ctx, pillX, pillY, pillW, pillH, 11);
        ctx.fillStyle = peekExhausted ? 'rgba(180, 83, 9, 0.90)' : 'rgba(18, 14, 12, 0.82)';
        ctx.fill();
        ctx.strokeStyle = peekExhausted ? '#FDE047' : usedExtraPeek ? 'rgba(245, 158, 11, 0.6)' : 'rgba(103, 232, 249, 0.62)';
        ctx.lineWidth = 1.15;
        ctx.stroke();
        fillFittedText(ctx, pillText, pillX + pillW * 0.5, pillY + pillH * 0.5 + 0.5, pillW - 10, 10.8, {
          weight: 800,
          color: peekExhausted ? '#FFFBEB' : usedExtraPeek ? '#FDE68A' : '#CFFAFE',
        });
      }

      ctx.restore(); // end shake + slide

      // 3. Bottom Ultra-Clean 2-Button Decision Dock (NO extra "Next Stage" chores!)
      rectSkipBtn = null;
      rectClaimBtn = null;

      if (phase === 'scraping') {
        const tipY = safeBot - 72;
        let tipText;
        let tipColor = 'rgba(253, 230, 138, 0.92)';
        if (stage === 1) {
          tipText = '第 1 关必出奖 · 裂口已露真身，直接点「全开」狂揽 ×2.5！';
          tipColor = '#6EE7B7';
        } else if (peekExhausted) {
          tipText = '局部线索已展开！是真宝全开领奖，还是暗雷马上跳过？';
          tipColor = '#FDE047';
        } else if (usedExtraPeek) {
          tipText = '宽铲已展开第二窗口 · 认出真假一键定胜负（答对自动下一关）';
          tipColor = '#FDE68A';
        } else {
          tipText = '一眼认出直接选享 ×2.5 · 拿不准就点/划墙面免费补 1 铲！';
          tipColor = '#BAE6FD';
        }
        fillFittedText(ctx, tipText, contentCx, tipY, contentW - 4, 11.6, { weight: 800, color: tipColor });

        const gap = 10;
        const btnH = 50;
        const btnY = safeBot - btnH - 6;
        const skipW = Math.round((contentW - gap) * 0.44);
        const claimW = contentW - gap - skipW;

        rectSkipBtn = { x: contentX, y: btnY, w: skipW, h: btnH };
        rectClaimBtn = { x: contentX + skipW + gap, y: btnY, w: claimW, h: btnH };

        drawPillButton(ctx, rectSkipBtn, '是雷 · 跳过 →', {
          bg: peekExhausted ? '#3F2E28' : '#292524',
          bgBottom: '#171412',
          text: '#FDE68A',
          border: peekExhausted ? 'rgba(253, 224, 71, 0.72)' : 'rgba(212, 175, 55, 0.48)',
          fontSize: 15,
          radius: 25,
        });

        const bonusNow = getCurrentCallBonus();
        const claimLabel =
          bonusNow >= 2.5
            ? curIsGoldWall
              ? '是奖 · 全开 (×2.5·金×3)'
              : '是奖 · 全开 (×2.5)'
            : curIsGoldWall
              ? '是奖 · 全开 (×1.5·金×3)'
              : '是奖 · 全开 (×1.5)';

        const pulse = peekExhausted ? 1 + Math.sin(totalTime * 6.5) * 0.022 : 1;
        ctx.save();
        ctx.translate(rectClaimBtn.x + rectClaimBtn.w * 0.5, rectClaimBtn.y + rectClaimBtn.h * 0.5);
        ctx.scale(pulse, pulse);
        ctx.translate(-(rectClaimBtn.x + rectClaimBtn.w * 0.5), -(rectClaimBtn.y + rectClaimBtn.h * 0.5));
        drawPillButton(ctx, rectClaimBtn, claimLabel, {
          bg: curIsGoldWall ? '#EA580C' : '#D97706',
          bgBottom: '#9A3412',
          text: '#FFFBEB',
          border: 'rgba(254, 240, 138, 0.94)',
          fontSize: 15,
          radius: 25,
          shimmer: totalTime,
        });
        ctx.restore();
      } else if (phase === 'revealed_reward' || phase === 'skip_reveal' || phase === 'shield_save') {
        const nextTrapPct = Math.round(getTrapProbability(stage + 1) * 100);
        const msg =
          phase === 'revealed_reward'
            ? `即将切入第 ${stage + 1} 关（雷率 ${nextTrapPct}%）· 轻触屏幕秒进下一关 →`
            : phase === 'shield_save'
              ? `护盾保住全额身价！轻触立即挑战第 ${stage + 1} 关 →`
              : `即将进入第 ${stage + 1} 关（雷率 ${nextTrapPct}%）· 轻触屏幕秒进 →`;
        fillFittedText(ctx, msg, contentCx, safeBot - 32, contentW - 6, 12.2, {
          weight: 800,
          color: phase === 'shield_save' ? '#67E8F9' : '#E7E5E4',
        });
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
      ctx.fillStyle = 'rgba(22, 17, 14, 0.92)';
      ctx.fill();
      ctx.strokeStyle = hasShield ? 'rgba(103, 232, 249, 0.56)' : 'rgba(212, 175, 55, 0.42)';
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

      // Anytime cash-out / share war-report pill once player has earned ¥
      if (totalValue > 0 && phase !== 'summary') {
        const cw = 46;
        rectCashOutHudBtn = { x: rightEdge - cw, y: r1Y - 12, w: cw, h: 24 };
        roundRectPath(ctx, rectCashOutHudBtn.x, rectCashOutHudBtn.y, cw, 24, 12);
        ctx.fillStyle = 'rgba(6, 95, 70, 0.55)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(110, 231, 183, 0.62)';
        ctx.lineWidth = 1;
        ctx.stroke();
        fillFittedText(ctx, '战报', rectCashOutHudBtn.x + cw * 0.5, r1Y + 0.5, cw - 8, 11.2, {
          weight: 800,
          color: '#A7F3D0',
        });
        rightEdge = rectCashOutHudBtn.x - 6;
      } else {
        rectCashOutHudBtn = null;
      }

      const trapPct = Math.round(getTrapProbability(stage) * 100);
      const rewPct = 100 - trapPct;
      const stageBadgeText =
        stage === 1 ? '第 1 关 · 必出奖' : `第 ${stage} 关 · 雷${trapPct}% 奖${rewPct}%`;
      const availBadgeW = Math.max(106, rightEdge - (x + 12));
      const badgeMaxW = stage === 1 ? Math.min(118, availBadgeW) : Math.min(158, availBadgeW);
      drawBadge(ctx, x + 10 + badgeMaxW * 0.5, r1Y, stageBadgeText, {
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
        fontSize: 11.2,
        h: 24,
        padX: 10,
        maxWidth: badgeMaxW,
      });

      const r2Y = y + 60;
      const valText = formatMoney(displayValue);
      fillFittedText(ctx, valText, x + 12, r2Y, Math.max(88, w * 0.43 - 14), 28, {
        weight: 900,
        color: displayValue > 0 ? '#FDE047' : '#FAFAF9',
        align: 'left',
      });

      const rightColW = Math.max(110, w * 0.51 - 16);
      const titleInfo = getTitleInfo(displayValue, dodgeCount, instantCount);
      fillFittedText(
        ctx,
        `${titleInfo.title} · 图鉴 ${discoveredSet.size}/${TOTAL_COLLECTION}`,
        x + w - 12,
        r2Y - 10,
        rightColW,
        12,
        {
          weight: 900,
          color: titleInfo.col,
          align: 'right',
        },
      );

      const combo = getComboMult();
      let subRight;
      let subColor;
      if (hasShield) {
        subRight = `🛡️ 防爆盾就绪 · 倍率 ×${combo.toFixed(1)}`;
        subColor = '#67E8F9';
      } else {
        const dots = '●'.repeat(shieldCharge) + '○'.repeat(Math.max(0, SHIELD_STREAK_REQ - shieldCharge));
        subRight = `护盾 ${dots} · 倍率 ×${combo.toFixed(1)}`;
        subColor = combo > 1.05 ? '#FDE68A' : '#A8A29E';
      }
      fillFittedText(ctx, subRight, x + w - 12, r2Y + 12, rightColW, 11.2, {
        weight: 800,
        color: subColor,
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

      const titleInfo = getTitleInfo(totalValue, dodgeCount, instantCount);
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
        { label: '一眼/躲雷', val: `${instantCount} / ${dodgeCount}`, col: '#67E8F9' },
        { label: '秘墙图鉴', val: `${discoveredSet.size}/${TOTAL_COLLECTION}`, col: accent },
      ];
      const cw = statW / 3;
      for (let i = 0; i < 3; i++) {
        const colCx = statX + cw * (i + 0.5);
        fillFittedText(ctx, cols[i].label, colCx, statY + 22, cw - 10, 11.5, {
          weight: 700,
          color: '#A8A29E',
        });
        fillFittedText(ctx, cols[i].val, colCx, statY + 49, cw - 10, 17.5, {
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
          ? `最高出货：${rarestRelicThisRun.rarity} 真宝 · 本局新解锁 ${newlyUnlockedThisRun} 图鉴`
          : `成功破墙 ${clearedCount} 堵 · 历史纪录 ${formatMoney(record.bestValue)}`;
      fillFittedText(ctx, rareLine, cx, hookY, cardW - 32, 12.2, {
        weight: 800,
        color: '#E7E5E4',
      });

      const challengeLine = endedByTrap
        ? `我一眼猜真假闯到 ${Math.round(getTrapProbability(stage) * 100)}% 雷率狂赚 ${heroVal}！`
        : `我靠局部盲猜闯过 ${stage} 关稳收 ${heroVal}，解锁 ${discoveredSet.size}/${TOTAL_COLLECTION} 图鉴！`;
      fillFittedText(ctx, challengeLine, cx, hookY + 24, cardW - 28, 12.6, {
        weight: 800,
        color: '#FDE68A',
      });

      if (!purePosterMode) {
        const btnW = cardW - 36;
        const btnX = cardX + 18;
        const btn1Y = cardY + cardH - 110;
        rectReplay = { x: btnX, y: btn1Y, w: btnW, h: 46 };
        drawPillButton(ctx, rectReplay, '换堵老墙 · 再战无限局', {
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
        fillFittedText(ctx, '32种秘墙真假大物 · 1键秒判 · 敢来破纪录吗？', cx, sigY + 24, cardW - 32, 11.2, {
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
