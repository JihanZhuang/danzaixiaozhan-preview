/**
 * Official Eggy Party asset registry + image preloader.
 * Uses only compressed RGBA .png assets (Douyin Xiaozhan strips .webp).
 */
export const EGGY_INFO = {
  yellow: {
    id: 'yellow', name: '蛋小黄', color: '#FFD43B', dark: '#C98A00', light: '#FFF3BF',
    poses: { std: 'yellow_std', pose: 'yellow_pose', sit: 'yellow_sit', look: 'yellow_look', walk: 'yellow_walk' },
  },
  black: {
    id: 'black', name: '蛋小黑', color: '#2F3640', dark: '#14171C', light: '#9CA3AF',
    poses: { std: 'black_std', pose: 'black_pose', sit: 'black_sit', look: 'black_look', walk: 'black_walk' },
  },
  pink: {
    id: 'pink', name: '蛋小粉', color: '#FF7EB6', dark: '#BE3475', light: '#FFD6E8',
    poses: { std: 'pink_std', pose: 'pink_pose', sit: 'pink_sit', look: 'pink_look', walk: 'pink_walk' },
  },
  blue: {
    id: 'blue', name: '蛋小蓝', color: '#4CC9F0', dark: '#0B7285', light: '#CCF2FF',
    poses: { std: 'blue_std', pose: 'blue_pose', sit: 'blue_sit', look: 'blue_look', walk: 'blue_walk' },
  },
  green: {
    id: 'green', name: '蛋小绿', color: '#8CE99A', dark: '#2F9E44', light: '#D3F9D8',
    poses: { std: 'green_tpose', pose: 'green_pose', sit: 'green_sit', look: 'green_butterfly', walk: 'green_happy', happy: 'green_happy', sleep: 'green_sleep' },
  },
  red: {
    id: 'red', name: '蛋小红', color: '#FF595E', dark: '#B91C1C', light: '#FFC9C9',
    poses: { std: 'red_std', pose: 'red_cheer', cheer: 'red_cheer', sit: 'red_sit', look: 'red_wink', walk: 'red_run1', run1: 'red_run1', happy: 'red_wave', angry: 'red_angry', run2: 'red_run2', run3: 'red_run3' },
  },
};

export const EGGY_IDS = ['yellow', 'pink', 'blue', 'green', 'red', 'black'];

export const HUNTERS = [
  { id: 'stella', name: '哑女·斯黛拉', short: '斯黛拉', color: '#38bdf8' },
  { id: 'eileen', name: '魔警·艾琳', short: '艾琳', color: '#60a5fa' },
  { id: 'catgirl', name: '影爪·梵蒂娅', short: '猫女', color: '#f43f5e' },
  { id: 'belinda', name: '画中女郎', short: '画中女郎', color: '#a855f7' },
  { id: 'dorothy', name: '桃乐丝', short: '桃乐丝', color: '#ef4444' },
  { id: 'heather', name: '丧心护士·海瑟', short: '海瑟', color: '#ec4899' },
  { id: 'peggy', name: '冥蛇·佩姬', short: '佩姬', color: '#10b981' },
  { id: 'shenzhao', name: '沈昭', short: '沈昭', color: '#f97316' },
  { id: 'clown', name: '惊魂小丑', short: '小丑', color: '#e11d48' },
  { id: 'elephant', name: '疯象·莫比', short: '疯象', color: '#94a3b8' },
  { id: 'liwen', name: '礼温', short: '礼温', color: '#dc2626' },
  { id: 'raymond', name: '雷蒙德', short: '雷蒙德', color: '#22d3ee' },
];

export const SURVIVORS = [
  { id: 'doctor', name: '医生', icon: '💉' },
  { id: 'bomber', name: '爆破师', icon: '💣' },
  { id: 'magician', name: '魔术师', icon: '🎩' },
  { id: 'soldier', name: '士兵', icon: '🎖️' },
  { id: 'newsboy', name: '报童', icon: '📰' },
  { id: 'waterghost', name: '水鬼', icon: '🦈' },
  { id: 'medium', name: '灵媒', icon: '🔮' },
  { id: 'hunter_s', name: '猎人', icon: '🔫' },
  { id: 'miner', name: '矿工', icon: '⛏️' },
  { id: 'scientist', name: '科学家', icon: '🧪' },
  { id: 'butler', name: '管家', icon: '🫖' },
  { id: 'dancer', name: '舞女', icon: '💃' },
  { id: 'captain', name: '船长', icon: '⚓' },
  { id: 'noble', name: '贵族', icon: '👑' },
  { id: 'tamer', name: '驯兽师', icon: '🦁' },
  { id: 'boxer', name: '黑拳', icon: '🥊' },
  { id: 'beggar', name: '乞丐', icon: '🎒' },
  { id: 'singer', name: '歌女', icon: '🎤' },
  { id: 'gambler', name: '赌徒', icon: '🪙' },
  { id: 'coachman', name: '车夫', icon: '🏮' },
  { id: 'yila', name: '伊拉拉', icon: '🎀' },
  { id: 'binus', name: '比努斯', icon: '⛓️' },
  { id: 'lanci', name: '蓝慈', icon: '🌙' },
  { id: 'alchemist', name: '炼金师', icon: '⚗️' },
];

// Populated automatically by export_douyin_pkg.py in Douyin builds so Detail-only
// sprites live in the `detail/` subpackage while Feed sprites stay in the main package.
const DETAIL_ASSET_MAP = {};

export function assetUrl(category, id, basePath = '../../shared/assets/') {
  const key = `${category}/${id}`;
  if (DETAIL_ASSET_MAP[key]) return DETAIL_ASSET_MAP[key];
  return `${basePath}${category}/${id}.png`;
}

export function createAssetBank(basePath = '../../shared/assets/') {
  const cache = new Map();
  const loadedSet = new WeakSet();

  function get(category, id) {
    const key = `${category}/${id}`;
    if (cache.has(key)) return cache.get(key);
    const img = new Image();
    img.onload = () => { loadedSet.add(img); };
    img.src = assetUrl(category, id, basePath);
    cache.set(key, img);
    return img;
  }

  function isLoaded(category, id) {
    const img = cache.get(`${category}/${id}`);
    if (!img) return false;
    if (loadedSet.has(img)) return true;
    if (img.complete && img.naturalWidth > 0) {
      loadedSet.add(img);
      return true;
    }
    return false;
  }

  function allLoaded(specs) {
    if (!Array.isArray(specs) || specs.length === 0) return true;
    for (let i = 0; i < specs.length; i++) {
      if (!isLoaded(specs[i][0], specs[i][1])) return false;
    }
    return true;
  }

  function preload(specs) {
    return Promise.all(specs.map(([cat, id]) => new Promise((resolve) => {
      const img = get(cat, id);
      if (loadedSet.has(img) || (img.complete && img.naturalWidth > 0)) {
        loadedSet.add(img);
        resolve(img);
        return;
      }
      const done = () => {
        if (img.naturalWidth > 0) loadedSet.add(img);
        resolve(img);
      };
      img.addEventListener('load', done, { once: true });
      img.addEventListener('error', done, { once: true });
    })));
  }

  function getEggy(eggyId, pose = 'std') {
    const info = EGGY_INFO[eggyId] || EGGY_INFO.yellow;
    const slug = info.poses[pose] || info.poses.std;
    return get('eggies', slug);
  }

  function getHunter(hunterId) {
    return get('hunters', hunterId);
  }

  function getSurvivor(survivorId) {
    return get('survivors', survivorId);
  }

  function getProp(propId) {
    return get('props', propId);
  }

  return { get, isLoaded, allLoaded, preload, getEggy, getHunter, getSurvivor, getProp };
}
